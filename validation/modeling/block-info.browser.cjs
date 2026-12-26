#!/usr/bin/env node
/* Ferramenta "Identificar bloco" no modelo que guarda só os blocos do corpo: o bloco informado tem de ser
   o tocado, no 3D (casca em faces e casca pela placa de vídeo), na planta e com o modelo em outra projeção.
     NODE_PATH=$(npm root -g) node validation/modeling/block-info.browser.cjs [claro] [ipad] */
'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium,devices}=require('playwright'),light=process.argv.includes('claro'),ipad=process.argv.includes('ipad');
const file=path.resolve(__dirname,'../../dist/GeoMine.html'),{defaultBrowserType,...tablet}=devices['iPad Pro 11 landscape'];
(async()=>{
const server=http.createServer((q,a)=>{if(q.url.split('?')[0]!=='/GeoMine.html'){a.writeHead(404);return a.end();}a.writeHead(200,{'content-type':'text/html; charset=utf-8'});fs.createReadStream(file).pipe(a);});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await (await browser.newContext(ipad?tablet:{viewport:{width:1366,height:900}})).newPage(),errs=[],log=[];p.on('pageerror',e=>errs.push(e.message));p.setDefaultTimeout(20000);
try{
 await p.goto('http://127.0.0.1:'+server.address().port+'/GeoMine.html',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.GeoMineCommandCatalog?.editorGroups&&window.GeoMineModeling);await p.waitForTimeout(800);
 await p.evaluate(light=>applyTheme(light?'light':'dark'),light);
 for(const [name,n,crs] of [['faces',[30,26,22],'EPSG:31983'],['placa',[90,90,80],'EPSG:31983'],['placa, outra projeção',[90,90,80],'EPSG:4326']]){
  const made=await p.evaluate(({n,crs})=>{
   S.workCRS='EPSG:31983';const B=GeoMineBlockModel,s=GeoMineModeling.state();for(const m of s.blocks.splice(0))S.layers=S.layers.filter(l=>l._geology?.modelId!==m.id);
   // Em graus, blocos de ~10 m: as quinas viram um quadrilátero torto na cena.
   const geo=crs==='EPSG:4326',[lon,lat]=reproj('EPSG:31983','EPSG:4326',600000,7700000),m=B.create({id:'BM'+n[0]+geo,name:'Blocos',crs,ox:geo?lon:600000,oy:geo?lat:7700000,oz:100,dx:geo?1e-4:10,dy:geo?9e-5:10,dz:10,nx:n[0],ny:n[1],nz:n[2]},true),ids=[];
   for(let k=0,l=0;k<n[2];k++)for(let j=0;j<n[1];j++)for(let i=0;i<n[0];i++,l++){const a=(i+.5)/n[0]*2-1,b=(j+.5)/n[1]*2-1,c=(k+.5)/n[2]*2-1;if(a*a+b*b+c*c<1&&l*7919%97>8)ids.push(l);}
   B.activate(m,Int32Array.from(ids));const v=new Float32Array(B.size(m));for(let q=0;q<v.length;q++)v[q]=B.cellAt(m,q)/8;
   m.vals.au=v;m.attrs.push({name:'au',type:'num'});m.colorBy='au';s.blocks.push(m);s.activeBlock=m.id;const L=GeoMineModeling.sync(m,true);S.activeId=L.id;switchView('v3d');mina3DAuto(true);
   return {id:m.id,total:B.total(m),size:B.size(m)};
  },{n,crs});assert.ok(made.size<made.total*.6);
  await p.waitForFunction(id=>{let q=0;V3.scene?.traverse(o=>{if(o.userData?.blockModelId===id&&o.isMesh)q++;});return q>0&&!V3.focoGeologicoPendente;},made.id,{timeout:40000});await p.waitForTimeout(1500);await p.evaluate(id=>v3ZoomCamadaAtiva(S.layers.find(l=>l._geology?.modelId===id),true),made.id);
  const r=await p.evaluate(({id})=>{
   setTool('info');const B=GeoMineBlockModel,m=GeoMineModeling.state().blocks[0],L=S.layers.find(l=>l._geology?.modelId===id),box=v3CaixaObjeto(L,'layerId'),at=B.locator(m),out={seen:0,bad:[],gpu:false};
   V3.scene.traverse(o=>{if(o.userData?.blockModelId===id&&o.geometry?.isInstancedBufferGeometry)out.gpu=true;});
   const rect=V3.ren.domElement.getBoundingClientRect(),host=document.getElementById('v3dBlockInfo'),objects=V3.vecGroup.children.filter(o=>o.userData.blockModelId===id&&o.isMesh),ray=new THREE.Raycaster(),c=box.getCenter(new THREE.Vector3()).project(V3.cam);
   for(let q=0;q<60;q++){
    const a=c.x+Math.sin(q*1.7)*.35,b=c.y+Math.cos(q*2.3)*.35,x=rect.left+(a+1)/2*rect.width,y=rect.top+(1-b)/2*rect.height,ok=v3IdentificarBloco(x,y);
    ray.setFromCamera(new THREE.Vector2(a,b),V3.cam);const hit=ray.intersectObjects(objects,false)[0];
    if(!hit){if(ok)out.bad.push('informou sem bloco');continue;}if(!ok){out.bad.push('não informou');continue;}
    out.seen++;const u=hit.point.clone().addScaledVector(ray.ray.direction,.01),[X,Y]=m.crs===S.workCRS?[u.x+V3.OX,V3.OY-u.z]:reproj(S.workCRS,m.crs,u.x+V3.OX,V3.OY-u.z);
    const i=Math.floor((X-m.ox)/m.dx),j=Math.floor((Y-m.oy)/m.dy),k=Math.floor((u.y/V3.VE+V3.z0-m.oz)/m.dz),cell=i+m.nx*(j+m.ny*k),text=host.textContent;
    if(at(cell)<0||!text.includes('Bloco '+(cell+1))||!text.includes([i+1,j+1,k+1].join(', '))||!text.includes(new Intl.NumberFormat('pt-BR',{maximumFractionDigits:6}).format(Math.fround(cell/8))))out.bad.push([i,j,k,cell,at(cell),text.slice(0,160)].join(' '));
   }
   // Planta: o bloco de cima de cada coluna.
   out.plan=0;for(let q=0;q<200;q++){const i=q*37%m.nx,j=q*53%m.ny,X=m.ox+(i+.3)*m.dx,Y=m.oy+(j+.6)*m.dy,hits=GeoMineBlockInfo.atXY(X,Y,m.crs);let k=m.nz-1;while(k>=0&&at(i+m.nx*(j+m.ny*k))<0)k--;
    if(k<0){if(hits.length)out.bad.push('planta: coluna vazia');continue;}out.plan++;if(hits.length!==1||hits[0].ijk.join()!==[i+1,j+1,k+1].join()||hits[0].attrs.find(a=>a.label==='au')?.value!==Math.fround((i+m.nx*(j+m.ny*k))/8))out.bad.push('planta '+[i,j,k]+' → '+JSON.stringify(hits).slice(0,160));}
   setTool('info');return out;
  },made);
  assert.deepEqual(r.bad,[],name);assert.ok(r.seen>25&&r.plan>80,name+': '+r.seen+' toques, '+r.plan+' colunas');assert.equal(r.gpu,name!=='faces',name);log.push(name+' '+r.seen);
 }
 // o toque de verdade na tela abre o cartão; o × fecha
 const q=await p.evaluate(()=>{const c=v3CaixaObjeto(S.layers.find(l=>l._geology?.kind==='block-model'),'layerId').getCenter(new THREE.Vector3()).project(V3.cam),r=V3.ren.domElement.getBoundingClientRect();return [r.left+(c.x+1)/2*r.width,r.top+(1-c.y)/2*r.height];});
 await p.mouse.click(...q);await p.waitForSelector('#v3dBlockInfo .gm-block-info');if(process.env.FOTO)await p.screenshot({path:process.env.FOTO});await p.click('#v3dBlockInfo button');assert.equal(await p.locator('#v3dBlockInfo .gm-block-info').count(),0);
 assert.deepEqual(errs,[]);console.log('Identificar bloco: tudo certo ('+(ipad?'ipad':'desktop')+(light?', claro':', escuro')+') · toques no 3D: '+log.join(', ')+'.');
}catch(e){console.error(e.message.slice(0,1500),errs);process.exitCode=1;}
finally{await browser.close();server.close();}
})();
