#!/usr/bin/env node
/* Modelo de blocos compacto, casos da revisão de 26/12/2026, com a campanha sintética:
   mexer na cor ou cancelar durante a estimativa, mudar a restrição durante a conta, trocar o corpo que
   saiu do projeto numa grade grande, corpo que não fecha e projeto antigo gravado com o fundo do tema.
     NODE_PATH=$(npm root -g) node validation/modeling/blocks-review.browser.cjs [claro] */
'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),D=require('./campaign.cjs'),light=process.argv.includes('claro'),file=path.resolve(__dirname,'../../dist/GeoMine.html');
(async()=>{
const server=http.createServer((q,a)=>{if(q.url.split('?')[0]!=='/GeoMine.html'){a.writeHead(404);return a.end();}a.writeHead(200,{'content-type':'text/html; charset=utf-8'});fs.createReadStream(file).pipe(a);});await new Promise(r=>server.listen(0,r));
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await (await browser.newContext({viewport:{width:1366,height:900}})).newPage(),errs=[];
p.on('pageerror',e=>errs.push(e.message));let answer=true;const asked=[];p.on('dialog',d=>{asked.push(d.message());answer?d.accept():d.dismiss();});p.setDefaultTimeout(25000);
const tab=async t=>{await p.click('#gmModel [data-tab='+t+']');await p.waitForTimeout(120);},note=()=>p.textContent('#gmModelNote'),
 set=(o)=>p.evaluate(o=>{for(const [k,v] of Object.entries(o)){const e=document.getElementById(k);if(typeof v==='boolean')e.checked=v;else e.value=String(v);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}},o),
 restr=async(k,m)=>{await p.selectOption('#gmbSrc',{label:k});await p.selectOption('#gmbMode',m);await p.click('#gmbAdd');await p.waitForTimeout(200);return note();},
 grid=async(x,y,z)=>{await tab('blocks');if(await p.$('#gmbNew')){await p.click('#gmbNew');await p.waitForTimeout(100);}for(const [k,v] of [['Dx',x],['Dy',y],['Dz',z]])await p.fill('#gmb'+k,String(v));},
 state=()=>p.evaluate(()=>{const s=GeoMineModeling.state(),m=s.blocks.find(m=>m.id===s.activeBlock)||s.blocks[0],B=GeoMineBlockModel;return {size:B.size(m),active:B.activeCount(m),total:B.total(m),n:Object.fromEntries(m.attrs.map(a=>{let n=0;for(const v of m.vals[a.name])if(Number.isFinite(v))n++;return [a.name,n];}))};}),
 done=async()=>{await p.waitForFunction(()=>document.getElementById('kgCancel').hidden);await p.waitForTimeout(200);return p.textContent('#kgMsg');},
 opacity=v=>p.evaluate(v=>{const L=S.layers.find(l=>l._geology?.kind==='block-model'&&l._geology.modelId===GeoMineModeling.state().activeBlock);GeoMineModeling.graphics.set(L,{opacity:v});},v),
 constrain=o=>p.evaluate(o=>{const L=S.layers.find(l=>l._geology?.kind==='block-model'&&l._geology.modelId===GeoMineModeling.state().activeBlock);GeoMineModeling.graphics.constraints.apply(L,o);},o);
try{
 await p.goto('http://localhost:'+server.address().port+'/GeoMine.html',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.GeoMineCommandCatalog?.editorGroups&&window.GeoMineModeling);await p.waitForTimeout(800);
 const txt=k=>D.text(k);
 await p.evaluate(({light,c,s,a,X0,Y0})=>{
  applyTheme(light?'light':'dark');S.workCRS='EPSG:31983';const R=GeoMineBoreholeReader,C=R.parseCSV(c),V=R.parseCSV(s),A=R.parseCSV(a),n=v=>+String(v).replace(',','.');
  const by=t=>{const m={};t.rows.forEach(r=>(m[r[0]]=m[r[0]]||[]).push(r));return m;},v=by(V),as=by(A);
  const features=C.rows.map(r=>{const col=[n(r[1]),n(r[2]),n(r[3])],d=n(r[4]);return {geom:[[col[0],col[1]]],zg:[col[2]],props:{ID_FURO:r[0],PROF_M:d},boreholeTrace:R.desurvey(v[r[0]].map(q=>({md:n(q[1]),az:n(q[2]),dip:n(q[3])})),d,col),boreholeTables:[{name:'assay.csv',role:'assay',columns:A.columns,rows:as[r[0]],map:{id:'HOLEID',from:'FROM',to:'TO'}}]};});
  const B=addLayer({name:'Sondagens',gtype:'point',crs:S.workCRS,features,fields:[{name:'ID_FURO',type:'C'}],color:'#478c77'});B._geology={kind:'sondagem',importedBoreholes:true};
  // elipsoide inclinado; `holed` tira parte do teto, mas a malha segue marcada como fechada
  window.__body=(name,dx,holed)=>{const N=28,vv=[],ff=[],t=25*Math.PI/180;for(let i=0;i<=N;i++)for(let j=0;j<N;j++){const q=Math.PI*i/N,h=2*Math.PI*j/N,u=175*Math.sin(q)*Math.cos(h),b=135*Math.sin(q)*Math.sin(h),w=42*Math.cos(q);vv.push([X0+250+dx+u*Math.cos(t)+w*Math.sin(t),Y0+200+b,820-u*Math.sin(t)+w*Math.cos(t)]);}
   for(let i=0;i<N;i++)for(let j=0;j<N;j++){const a=i*N+j,b=i*N+(j+1)%N;if(i&&!(holed&&i<6&&j<9))ff.push([a,b,a+N]);if(i<N-1&&!(holed&&i<6&&j<9))ff.push([b,b+N,a+N]);}
   GeoMineGeology.meshes.__test.commitParsed({meshes:[{name,vertices:vv,faces:ff,topology:{closedSolid:true},source:{}}]},{crs:S.workCRS,unitsConfirmed:true,name,color:'#c9772c'});};
  __body('Minério',0);refreshUI();
 },{light,c:txt('collar'),s:txt('survey'),a:txt('assay'),X0:D.X0,Y0:D.Y0});
 await p.evaluate(()=>GeoMineModeling.open());await p.click('#gmcRun');await tab('vario');await p.selectOption('#gsVar',{label:'AU'});await p.waitForTimeout(300);await p.click('#gsAutoBtn');await p.waitForFunction(()=>GeoMineModeling.geostat.hasModel());

 // 1) regra de teor + nova estimativa do mesmo atributo, mexendo na opacidade durante a conta
 await grid(10,10,5);if(await p.$('#gmbKeep'))await p.selectOption('#gmbKeep','');await p.click('#gmbCreate');await p.waitForTimeout(200);await restr('Sólido · Minério','in');
 await tab('est');await set({kgMethod:'ok',kgR1:60,kgR2:50,kgR3:20});await p.click('#kgRun');await done();const first=(await state()).n.ok_au,inside=(await state()).active;assert.ok(first>1000&&first<inside,'a 1ª estimativa deixa blocos sem teor');
 await constrain({rules:[{attribute:'ok_au',op:'>=',value:'0,8'}]});await tab('est');const ruled=await state();assert.ok(ruled.active<first);
 await set({kgR1:120,kgR2:100,kgR3:40});await p.click('#kgRun');await p.waitForTimeout(120);assert.equal(await p.evaluate(()=>document.getElementById('kgCancel').hidden),false,'a conta ainda roda');await opacity(.5);await p.waitForTimeout(60);await opacity(1);
 assert.match(await done(),/blocos estimados/);assert.equal((await state()).n.ok_au,inside,'todos os blocos do corpo recebem teor');
 // o mesmo logo depois de reabrir o projeto com a regra de teor
 await p.evaluate(async()=>{GeoMineModeling.close();loadProject(JSON.parse(JSON.stringify(projectData())));await new Promise(r=>setTimeout(r,1500));GeoMineModeling.open('est');});await p.selectOption('#gsVar',{label:'AU'});await p.waitForTimeout(200);const opened=await state();assert.ok(opened.active<inside&&opened.n.ok_au===inside);
 await set({kgMethod:'ok',kgR1:120,kgR2:100,kgR3:40});await p.click('#kgRun');await p.waitForTimeout(120);await opacity(.5);await p.waitForTimeout(60);await opacity(1);assert.match(await done(),/blocos estimados/,'reaberto: '+await note());

 // 2) cancelar não mexe no que o modelo guarda; restrição trocada durante a conta descarta o resultado
 const before=await state();await set({kgOut:'x',kgUseRestr:false});await p.click('#kgRun');await p.waitForTimeout(120);assert.deepEqual(await state(),before,'durante a conta');await p.click('#kgCancel');await done();assert.deepEqual(await state(),before,'depois de cancelar');
 await set({kgUseRestr:true,kgOut:'y'});await p.click('#kgRun');await p.waitForTimeout(120);await constrain({});await done();assert.match(await p.evaluate(()=>document.getElementById('gmModelNote').textContent),/restrições mudaram durante o cálculo/);assert.equal((await state()).n.y,undefined);
 // fora das restrições: o lugar é aberto só na gravação
 await set({kgMethod:'nn',kgOut:'z',kgUseRestr:false,kgR1:60,kgR2:60,kgR3:30});await p.click('#kgRun');await done();const all=await state();assert.equal(all.size,all.total);assert.ok(all.n.z>0);assert.equal(all.active,inside);assert.equal(all.n.ok_au,inside,'os teores de antes continuam');

 // 3) grade grande com o corpo fora do projeto: o corpo novo entra no lugar
 await grid(3,3,1);await p.selectOption('#gmbFrom',{label:'Malha · Minério'});await p.click('#gmbCreate');await p.waitForTimeout(400);const big=await state();assert.ok(big.total>2e6&&big.size<1e6);assert.match(await note(),/blocos dentro de “Minério”/);
 await p.evaluate(()=>{const m=S.geology.meshes[0];for(const l of GeoMineGeology.meshes.views(m).slice()){l.locked=false;deleteVectorLayer(l);}__body('Minério v2',3);GeoMineModeling.open('blocks');});
 await p.click('#gmbAgain');await p.waitForTimeout(150);assert.match(await note(),/A restrição “Minério” não está mais no projeto.*aplique o novo no lugar dele/);
 await p.click('[data-drop="0"]');await p.waitForTimeout(150);assert.match(await note(),/aplique outro no lugar dele/);
 // sem confirmar, nada é trocado: o sólido escolhido pode ser só mais um limite
 answer=false;asked.length=0;assert.match(await restr('Sólido · Minério v2','in'),/não está mais no projeto/);assert.deepEqual(asked,['O corpo “Minério”, que limita este modelo, não está mais no projeto. Colocar “Minério v2” no lugar dele?']);assert.equal((await state()).size,big.size);answer=true;
 assert.match(await restr('Sólido · Minério v2','in'),/“Minério v2” entrou no lugar de “Minério”/);const swapped=await state();asked.length=0;await restr('Sólido · Minério v2','in');assert.deepEqual(asked,[],'corpo que está no projeto não é trocado');assert.ok(Math.abs(swapped.size-big.size)<big.size*.01);

 // 4) corpo que não fecha: o aviso fica na tela
 await p.evaluate(()=>{__body('Furado',0,true);GeoMineModeling.show('blocks');});await grid(10,10,5);await p.selectOption('#gmbFrom',{label:'Malha · Furado'});await p.click('#gmbCreate');await p.waitForTimeout(300);assert.match(await note(),/confira se o sólido é fechado/);

 // 5) projeto antigo com o fundo do tema escuro, num aparelho com fundo personalizado
 const bg=await p.evaluate(async()=>{const out=[];GeoMineModeling.close();for(const [mode,color] of [['theme','#0a0e14'],['custom','#336699']]){
   document.getElementById('v3dBg').value='custom';document.getElementById('v3dBgC').value='#dfe8f0';const d=JSON.parse(JSON.stringify(projectData()));d.screen.controls.v3dBg=mode;d.screen.controls.v3dBgC=color;d.screen.view='map';loadProject(d);await new Promise(r=>setTimeout(r,1300));switchView('v3d');mina3DAuto(true);await new Promise(r=>setTimeout(r,1500));out.push(V3.scene.background.getHexString());}return out;});
 assert.deepEqual(bg,['ffffff','336699']);
 assert.deepEqual(errs,[]);console.log('Blocos, revisão: tudo certo ('+(light?'claro':'escuro')+') · '+first+' → '+inside+' blocos com teor · corpo trocado numa grade de '+big.total.toLocaleString('pt-BR')+' células.');
}catch(e){console.error(e.stack,errs,await p.evaluate(()=>[document.getElementById('gmModelNote')?.textContent,document.getElementById('kgMsg')?.textContent]).catch(()=>''));process.exitCode=1;}
finally{await browser.close();server.close();}
})();
