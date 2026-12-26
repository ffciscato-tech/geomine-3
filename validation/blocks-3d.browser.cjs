#!/usr/bin/env node
/* Modelo de blocos com casca grande na Visão 3D (desenho pela placa de vídeo), guardando só os
   blocos do corpo: enquadramento, cores, toque sobre os blocos e fundo branco nos dois temas.
     NODE_PATH=$(npm root -g) node validation/blocks-3d.browser.cjs [claro] [ipad] */
'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium,devices}=require('playwright'),light=process.argv.includes('claro'),ipad=process.argv.includes('ipad');
const file=path.resolve(__dirname,'../dist/GeoMine.html'),{defaultBrowserType,...tablet}=devices['iPad Pro 11 landscape'];
(async()=>{
const server=http.createServer((q,a)=>{if(q.url.split('?')[0]!=='/GeoMine.html'){a.writeHead(404);return a.end();}a.writeHead(200,{'content-type':'text/html; charset=utf-8'});fs.createReadStream(file).pipe(a);});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await (await browser.newContext(ipad?tablet:{viewport:{width:1366,height:900}})).newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));p.setDefaultTimeout(20000);
try{
 await p.goto('http://127.0.0.1:'+server.address().port+'/GeoMine.html',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.GeoMineCommandCatalog?.editorGroups&&window.GeoMineModeling);await p.waitForTimeout(800);
 const made=await p.evaluate(light=>{
  applyTheme(light?'light':'dark');S.workCRS='EPSG:31983';
  // Grade de 3,6 milhões de células, acima do limite antigo; só o elipsoide (com falhas, para a casca passar de 130 mil faces) é guardado.
  const B=GeoMineBlockModel,n=[160,160,140],m=B.create({id:'BM1',name:'Blocos',crs:S.workCRS,ox:600000,oy:7700000,oz:100,dx:5,dy:5,dz:5,nx:n[0],ny:n[1],nz:n[2]},true),ids=[];
  for(let k=0,l=0;k<n[2];k++)for(let j=0;j<n[1];j++)for(let i=0;i<n[0];i++,l++){const a=(i+.5)/n[0]*2-1,b=(j+.5)/n[1]*2-1,c=(k+.5)/n[2]*2-1;if(a*a+b*b+c*c<1&&l*7919%97>8)ids.push(l);}
  B.activate(m,Int32Array.from(ids));const v=new Float32Array(B.size(m));for(let q=0;q<v.length;q++){const c=B.cellAt(m,q);v[q]=1+(c%n[0])/60+Math.floor(c/(n[0]*n[1]))/100;}
  m.vals.au=v;m.attrs.push({name:'au',type:'num'});m.colorBy='au';
  GeoMineModeling.state().blocks.push(m);const L=GeoMineModeling.sync(m,true);S.activeId=L.id;switchView('v3d');mina3DAuto(true);
  return {grid:B.total(m),stored:B.size(m),ids:ids.length};
 },light);
 assert.equal(made.grid,3584000);assert.equal(made.stored,made.ids);assert.ok(made.stored>1.5e6&&made.stored<2e6);
 await p.waitForFunction(()=>{let q=0;V3.scene?.traverse(o=>{if(o.userData?.blockModelId!=null&&o.geometry?.isInstancedBufferGeometry)q++;});return q>0;},null,{timeout:40000});await p.waitForTimeout(2500);
 const seen=await p.evaluate(()=>{
  const B=GeoMineBlockModel,m=GeoMineModeling.state().blocks[0],at=B.locator(m),on=[];V3.scene.traverse(o=>{if(o.userData?.blockModelId!=null&&o.isMesh)on.push(o);});
  V3.scene.updateMatrixWorld(true);V3.cam.updateMatrixWorld(true);V3.ren.render(V3.scene,V3.cam);
  const g=V3.ren.getContext(),w=g.drawingBufferWidth,h=g.drawingBufferHeight,x=new Uint8Array(w*h*4);g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,x);
  let color=0;const hues=new Set();for(let q=0;q<x.length;q+=4)if(Math.max(x[q],x[q+1],x[q+2])-Math.min(x[q],x[q+1],x[q+2])>30){color++;hues.add((x[q]>>6)+'-'+(x[q+1]>>6)+'-'+(x[q+2]>>6));}
  const corner=[0,(w-1)*4,(w*h-1)*4].map(q=>[x[q],x[q+1],x[q+2]].join()),ray=new THREE.Raycaster();let hits=0,bad=0;
  for(let q=0;q<80;q++){ray.setFromCamera(new THREE.Vector2(Math.sin(q*1.7)*.3,Math.cos(q*2.3)*.3),V3.cam);const r=ray.intersectObjects(on,true)[0];if(!r)continue;hits++;
   // Um milímetro para dentro do toque tem de haver um bloco guardado; um milímetro para fora, não.
   const cell=d=>{const u=r.point.clone().addScaledVector(ray.ray.direction,d),i=Math.floor((u.x+V3.OX-m.ox)/m.dx),j=Math.floor((V3.OY-u.z-m.oy)/m.dy),k=Math.floor((u.y/V3.VE+V3.z0-m.oz)/m.dz);return i<0||j<0||k<0||i>=m.nx||j>=m.ny||k>=m.nz?-1:at(i+m.nx*(j+m.ny*k));};
   if(cell(.001)<0||cell(-.001)>=0)bad++;}
  const box=on[0].geometry.boundingBox;return {share:color/(w*h),hues:hues.size,corner,hits,bad,size:box.max.clone().sub(box.min).toArray(),bg:V3.scene.background?.getHexString?.()};
 });
 assert.ok(seen.share>.08&&seen.share<.7,'o modelo ocupa a tela sem estourar: '+seen.share);assert.ok(seen.hues>4,'faixas de cor: '+seen.hues);
 assert.deepEqual(seen.corner,['255,255,255','255,255,255','255,255,255'],'fundo branco');
 assert.ok(seen.hits>30,'toques: '+seen.hits);assert.equal(seen.bad,0,'toque fora do bloco');seen.size.forEach((v,a)=>assert.ok(Math.abs(v-[800,700,800][a])<11,'caixa '+seen.size));
 assert.deepEqual(errs,[]);console.log('Blocos no 3D: tudo certo ('+(ipad?'ipad':'desktop')+(light?', claro':', escuro')+'; '+made.stored.toLocaleString('pt-BR')+' de '+made.grid.toLocaleString('pt-BR')+').');
}catch(e){console.error(e.message);process.exitCode=1;}
finally{await browser.close();server.close();}
})();
