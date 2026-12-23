#!/usr/bin/env node
/* Aba Cava › interseções ao vivo (23/12/2026: "sempre que arrastar a intersecção deve ser atualizada com o MDT e com
   o corpo de minério/modelo de blocos"). Numa cava com blocos e corpo e num DCE, arrasta um vértice do limite sem
   soltar e confere: o contato com o terreno pintado é o do desenho da prévia (igual ao que é publicado depois de
   soltar), a linha publicada velha não aparece, e a linha cava × minério separa minério de estéril na cota da
   própria cava.
     NODE_PATH=$(npm root -g) node validation/cava-live.browser.cjs [desktop|ipad] [claro] [--fotos PASTA] */
'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium,devices}=require('playwright'),D=require('./modeling/campaign.cjs'),B=require('./cava-slice.browser.cjs');
const args=process.argv.slice(2),light=args.includes('claro'),ipad=args.includes('ipad'),photos=args.includes('--fotos')?args[args.indexOf('--fotos')+1]:null,page=path.resolve(__dirname,'../dist/GeoMine.html');
/* Dentro da página: arrasta o vértice j do limite e devolve o que está pintado durante e depois. */
async function drag({kind,j,dx,dy}){
  const w=CCMGISCava2.frame().contentWindow,A=w.__api,cv=w.document.getElementById('cv'),wait=t=>new Promise(r=>setTimeout(r,t)),o=()=>A.objs[kind];
  cv.setPointerCapture=()=>{};const ev=(t,x,y,b)=>cv.dispatchEvent(new w.PointerEvent(t,{bubbles:true,cancelable:true,pointerId:7,isPrimary:true,pointerType:'mouse',button:t==='pointermove'?-1:0,buttons:b,clientX:x,clientY:y}));
  A.sel=null;A.setTool('editar');A.setView(A.getView());await wait(400);
  const pub=()=>S.layers.find(L=>L._cava2DesignId===CCMGISCava2.state.desenhoId&&L.gtype==='line').features.filter(f=>f.props.ELEMENTO==='Interseção').map(f=>f.geom.map(p=>({x:p[0],y:p[1]}))),
    copy=l=>(l||[]).map(e=>e.points.map(p=>({x:p.x,y:p.y})));
  const rest={pub:pub(),ore:copy(GeoMineCavaSlice.live?.ore)},q=o().base[j],s=A.worldToScreen(q.x,q.y),b=cv.getBoundingClientRect(),e=A.getView().escala,X=b.left+s[0],Y=b.top+s[1];
  ev('pointerdown',X,Y,1);const steps=[];
  for(const t of [.25,.5,.75,1]){ev('pointermove',X+dx*e*t,Y-dy*e*t,1);await wait(60);w.redesenha();steps.push({meet:copy(GeoMineCavaSlice.live?.meet),ore:copy(GeoMineCavaSlice.live?.ore)});}
  // com o dedo parado a malha fina entra e a linha tem de ser a do desenho que vai ficar
  await wait(350);w.redesenha();const held={meet:copy(GeoMineCavaSlice.live?.meet),ore:copy(GeoMineCavaSlice.live?.ore)};window.__held=true;
  return {rest,steps,held,up:[X+dx*e,Y-dy*e],px:1/e};
}
async function drop({up,kind}){
  const w=CCMGISCava2.frame().contentWindow,A=w.__api,cv=w.document.getElementById('cv');
  cv.dispatchEvent(new w.PointerEvent('pointerup',{bubbles:true,cancelable:true,pointerId:7,isPrimary:true,pointerType:'mouse',button:0,buttons:0,clientX:up[0],clientY:up[1]}));
  await new Promise(r=>setTimeout(r,900));w.redesenha();
  const pub=S.layers.find(L=>L._cava2DesignId===CCMGISCava2.state.desenhoId&&L.gtype==='line').features.filter(f=>f.props.ELEMENTO==='Interseção').map(f=>f.geom.map(p=>({x:p[0],y:p[1]})));
  // minério dos dois lados da linha, na cota da própria cava, lido direto no modelo de blocos
  const ore=(GeoMineCavaSlice.live?.ore||[]).map(e=>e.points.map(p=>({x:p.x,y:p.y}))),K=GeoMineCavaSliceCore,m=GeoMineModeling.state().blocks[0],check={sides:0,right:0};
  if(kind==='cava'&&ore.length){const ds=[A.objs.cava.design],d=CCMGISCava2.state.desenhos.find(d=>d.id===CCMGISCava2.state.desenhoId),z=(x,y)=>K.surface(ds,{x0:x-.5,y0:y-.5,sx:1,sy:1,nx:1,ny:1},+d.baseZ)[0],
      is=(x,y)=>{const i=Math.floor((x-m.ox)/m.dx),j=Math.floor((y-m.oy)/m.dy),k=Math.floor((z(x,y)-m.oz)/m.dz-1e-6);return i>=0&&j>=0&&k>=0&&i<m.nx&&j<m.ny&&k<m.nz&&Number.isFinite(m.vals.ok_au[i+j*m.nx+k*m.nx*m.ny]);};
    for(const P of ore)for(let i=2;i<P.length-2;i+=7){const a=P[i-2],b=P[i+2],l=Math.hypot(b.x-a.x,b.y-a.y);if(l<1)continue;const n=[(b.y-a.y)/l*4,-(b.x-a.x)/l*4],q=P[i];check.sides++;if(is(q.x+n[0],q.y+n[1])!==is(q.x-n[0],q.y-n[1]))check.right++;}}
  return {pub,ore,check};
}
const far=(P,Q)=>{const d=(p,L)=>{let m=Infinity;for(const l of L)for(let i=1;i<l.length;i++){const a=l[i-1],b=l[i],u=b.x-a.x,v=b.y-a.y,s=u*u+v*v,t=s?Math.max(0,Math.min(1,((p.x-a.x)*u+(p.y-a.y)*v)/s)):0;m=Math.min(m,Math.hypot(p.x-a.x-t*u,p.y-a.y-t*v));}return m;};
  const v=P.flat().map(p=>d(p,Q)).sort((a,b)=>a-b);return v.length?{p95:v[Math.floor(v.length*.95)],max:v.at(-1)}:{p95:Infinity,max:Infinity};};
(async()=>{
const server=http.createServer((q,a)=>{if(q.url.split('?')[0]!=='/GeoMine.html'){a.writeHead(404);return a.end();}a.writeHead(200,{'content-type':'text/html; charset=utf-8'});fs.createReadStream(page).pipe(a);});await new Promise(r=>server.listen(0,r));
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),dev=()=>{const {defaultBrowserType,...d}=devices['iPad Pro 11 landscape'];return d;};
const p=await (await browser.newContext(ipad?dev():{viewport:{width:1366,height:900}})).newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(/Cava: /.test(m.text()))errs.push(m.text());});p.setDefaultTimeout(20000);
const shot=async n=>{if(photos){fs.mkdirSync(photos,{recursive:true});await p.screenshot({path:path.join(photos,'vivo_'+(ipad?'ipad':'desktop')+(light?'_claro_':'_')+n+'.png')});}};
try{
 await p.goto('http://localhost:'+server.address().port+'/GeoMine.html',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.GeoMineCommandCatalog?.editorGroups&&window.GeoMineModeling&&window.GeoMineCavaSlice);await p.waitForTimeout(700);
 await p.evaluate(B.scene,{...B.data(),light});await p.evaluate(()=>{document.querySelector('[data-view="cava2"]').click();CCMGISCava2.openMiningMode();});await p.waitForFunction(()=>CCMGISCava2.state.ready&&CCMGISCava2.frame().contentWindow.__api);
 await p.evaluate(()=>CCMGISCava2.chooseWorkMdt(S.rasters.find(r=>r.name==='MDT').id));await p.waitForTimeout(300);
 const log=[];
 for(const kind of ['cava','pilha']){
  if(kind==='cava')await p.evaluate(B.drawPit,{X0:D.X0,Y0:D.Y0,ramp:true,n:12});
  else await p.evaluate(({X0,Y0})=>{CCMGISCava2.newDesign('pilha');},{X0:D.X0,Y0:D.Y0}),await p.waitForTimeout(500),await p.evaluate(({X0,Y0})=>{CCMGISCava2.chooseWorkMdt(S.rasters.find(r=>r.name==='MDT').id);const A=CCMGISCava2.frame().contentWindow.__api;
    A.limpaCadeia();A.objs.pilha.base=Array.from({length:10},(_,i)=>({x:X0+240+190*Math.cos(2*Math.PI*i/10),y:Y0+200+160*Math.sin(2*Math.PI*i/10)}));A.painelParaBloco?.();A.regen();CCMGISCava2.syncLayers();},{X0:D.X0,Y0:D.Y0});
  await p.waitForTimeout(900);const z0=await p.evaluate(()=>{const d=CCMGISCava2.state.desenhos.find(d=>d.id===CCMGISCava2.state.desenhoId);return d.baseZ;});
  if(kind==='pilha'){await p.evaluate(()=>{const d=CCMGISCava2.state.desenhos.find(d=>d.id===CCMGISCava2.state.desenhoId);d.baseZ=890;CCMGISCava2.syncLayers();});await p.waitForTimeout(700);}
  const r=await p.evaluate(drag,{kind,j:5,dx:-14,dy:6});await shot(kind+'_arrasto');const f=await p.evaluate(drop,{up:r.up,kind});await p.waitForTimeout(300);await shot(kind+'_solto');
  const px=r.px,held=far(r.held.meet,f.pub),old=far(r.held.meet,r.rest.pub),back=far(f.pub,r.held.meet);
  log.push(kind+' z '+z0+' contato: prévia × publicado '+held.p95.toFixed(2)+' (máx '+held.max.toFixed(2)+'), × antigo máx '+old.max.toFixed(1)+', px '+px.toFixed(2)+(kind==='cava'?' | minério certo '+f.check.right+'/'+f.check.sides:''));
  assert.ok(r.held.meet.length>0,kind+': sem contato no arrasto');assert.ok(r.steps.every(s=>s.meet.length>0),kind+': contato sumiu num quadro');
  // a prévia é calculada em células de 4 pixels: até uma célula de diferença
  assert.ok(held.p95<=4*px&&back.p95<=4*px,kind+': contato do arrasto longe do publicado: '+JSON.stringify([held,back,px]));
  assert.ok(old.max>5,kind+': o contato não andou no arrasto');
  if(kind==='cava'){assert.ok(r.rest.ore.length>0&&r.held.ore.length>0,'sem linha cava × minério');assert.ok(f.check.sides>20&&f.check.right>=.9*f.check.sides,'linha cava × minério fora do limite: '+JSON.stringify(f.check));
    assert.ok(far(r.held.ore,f.ore).p95<=3*px,'a linha do minério mudou ao soltar');
    // minério escondido na árvore: a linha some
    await p.evaluate(()=>{for(const L of S.layers)if(/Modelo de blocos|Minério/.test(L.name))L.visible=false;for(const m of GeoMineGeology.meshes.list())m.visible=false;GeoMineCavaSlice.sync(true);});await p.waitForTimeout(300);
    assert.equal(await p.evaluate(()=>GeoMineCavaSlice.live?.ore?.length||0),0,'linha do minério com o minério escondido');
    await p.evaluate(()=>{for(const L of S.layers)if(/Modelo de blocos|Minério/.test(L.name))L.visible=true;for(const m of GeoMineGeology.meshes.list())m.visible=true;GeoMineCavaSlice.sync(true);});}
  else assert.equal(f.ore.length,0,'DCE não tem linha de minério');
 }
 assert.deepEqual(errs.filter(e=>!/tile|Failed to load/i.test(e)),[]);console.log('ok',ipad?'ipad':'desktop',light?'claro':'escuro','\n  '+log.join('\n  '));
}catch(e){await shot('falha').catch(()=>{});console.error('FALHA',e.message,errs);process.exitCode=1;}
await browser.close();server.close();
})();
