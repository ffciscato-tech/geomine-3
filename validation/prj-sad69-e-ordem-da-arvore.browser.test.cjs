/* Correções de 24/12/2026 na página montada: sistema de coordenadas do shapefile em SAD69 e
   Córrego Alegre, e lugar na árvore de camadas de quem volta com o Ctrl+Z.
   Só formas sintéticas.
     node --test validation/prj-sad69-e-ordem-da-arvore.browser.test.cjs */
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium}=require('playwright');
const DIST=path.resolve(__dirname,'../dist/GeoMine.html');
let servidor,browser,page;
const erros=[];
test.before(async()=>{
  servidor=http.createServer((q,r)=>{r.setHeader('content-type','text/html; charset=utf-8');fs.createReadStream(DIST).pipe(r);});
  await new Promise(ok=>servidor.listen(0,'127.0.0.1',ok));
  browser=await chromium.launch();page=await browser.newPage({viewport:{width:1194,height:834}});
  page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept().catch(()=>{}));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());
  await page.goto('http://127.0.0.1:'+servidor.address().port+'/');
  await page.waitForFunction(()=>window.GeoMineSessionAutosave?.state?.booted,null,{timeout:120000});
  await page.evaluate(()=>{
    GeoMineSessionAutosave.cancelRestore?.('teste');S.workCRS='EPSG:31983';S.setBase('Sem fundo');
    window.lin=nome=>addLayer({name:nome,gtype:'line',crs:S.workCRS,fields:[],features:[{geom:[[610000,7780000],[610100,7780100]],props:{}}]});
    window.sup=(nome,grupo)=>{const r={id:rid++,name:nome,crs:S.workCRS,d:{nc:10,nr:10,cs:5,csy:5,xll:610000,yll:7780000,z:new Float32Array(100).fill(800),crs:S.workCRS,native:true,resampled:1,srcDims:[10,10]},
      visible:true,overlay:null,dispFull:true,style:{mode:'hipso',opacity:1}};addProjectRaster(r);if(grupo!=null){r.groupId=grupo;stackSync();}return r;};
    window.ordem=()=>{stackSync();return S.stack.map(k=>{const id=k.slice(2),o=(k[0]==='R'?S.rasters:k[0]==='L'?S.layers:k[0]==='G'?S.groups:S.solidos||[]).find(q=>String(q.id)===id);return k[0]+':'+(o?.name||o?.nome);});};
  });
});
test.after(async()=>{await browser?.close();servidor?.close();});
const na=(fn,arg)=>page.evaluate(fn,arg);

test('.prj: SAD69 e Córrego Alegre saem no próprio sistema, e o texto põe o ponto no mesmo lugar',async()=>{
  const r=await na(()=>{
    const cods=['EPSG:4618','EPSG:29101'];for(let z=18;z<=25;z++)cods.push('EPSG:'+(29170+z),'EPSG:'+(22500+z));
    return cods.map(c=>{const w=prjText(c),geo=c==='EPSG:4618',p=geo?[-45.2,-20.1]:c==='EPSG:29101'?[5900000,7700000]:[610000,7780000],a=toWGS(c,...p),b=proj4(w,'EPSG:4326',p);
      return {c,rotulo:/^\w+\["([^"]+)"/.exec(w)[1],dif:Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]))*111320,srs:qgsSrs(c).includes(w.slice(0,10))};});
  });
  assert.equal(r.length,18);
  for(const q of r){assert.ok(q.dif<0.01,q.c+' desloca '+q.dif+' m');assert.ok(q.srs);
    const n=+q.c.slice(5),z=n%100+(n>29000?30:0);
    assert.equal(q.rotulo,n===4618?'SAD69':n===29101?'SAD69 / Brazil Polyconic':n>29000?`SAD69 / UTM zone ${n-29170}S`:`Corrego Alegre 1970-72 / UTM zone ${n-22500}S`,z+'');}
  // os que já estavam certos não mudam
  const iguais=await na(()=>['EPSG:4326','EPSG:4674','EPSG:31983','EPSG:32724'].map(c=>/^\w+\["([^"]+)"/.exec(prjText(c))[1]));
  assert.deepEqual(iguais,['WGS 84','SIRGAS 2000','SIRGAS 2000 / UTM zone 23S','WGS 84 / UTM zone 24S']);
});

test('shapefile exportado em SAD69 e em Córrego Alegre volta ao mesmo lugar quando importado',async()=>{
  for(const crs of ['EPSG:29193','EPSG:22523']){
    const {b64,antes}=await na(async crs=>{
      const L=lin('volta');L.features[0].geom=[[610000,7780000],[611000,7781000]];let blob=null;const d0=window.download;window.download=async b=>{blob=b;};
      try{await exportLayer(L,crs);}finally{window.download=d0;}
      const antes=toWGS(L.crs,610000,7780000);deleteVectorLayer(L,{semPergunta:true});S.undo.length=0;
      const u=new Uint8Array(await blob.arrayBuffer());let s='';for(const x of u)s+=String.fromCharCode(x);return {b64:btoa(s),antes};
    },crs);
    const n=await na(()=>S.layers.length);
    await page.setInputFiles('#fileIn',{name:'volta.zip',mimeType:'application/zip',buffer:Buffer.from(b64,'base64')});
    await page.waitForFunction(n=>S.layers.length>n,n,{timeout:30000});await page.waitForTimeout(300);
    const r=await na(()=>{const L=S.layers.find(l=>/volta/.test(l.name)),g=L.features[0].geom,p=Array.isArray(g[0][0])?g[0][0]:g[0],w=toWGS(L.crs,p[0],p[1]);deleteVectorLayer(L,{semPergunta:true});return {crs:L.crs,w};});
    const dif=Math.hypot(r.w[0]-antes[0],r.w[1]-antes[1])*111320;
    assert.ok(dif<0.05,`${crs}: voltou a ${dif.toFixed(2)} m (${r.crs})`);
  }
});

test('Ctrl+Z devolve superfície e camada ao lugar em que estavam na árvore',async()=>{
  const r=await na(()=>{
    S.layers.slice().forEach(L=>deleteVectorLayer(L,{semPergunta:true}));S.undo.length=0;
    const g={id:gid++,name:'Terreno',collapsed:false},h={id:gid++,name:'Dentro',collapsed:false,parentId:g.id};S.groups.push(g,h);S.stack.unshift('G:'+g.id);
    lin('V1');sup('S1',g.id);const v=lin('V2');v.groupId=g.id;sup('S2',h.id);lin('V3');sup('S3');sup('S4',g.id);stackSync();
    // ordem misturada de propósito: superfície no alto, no meio e no fim
    const chave=n=>{const q=S.rasters.find(o=>o.name===n);return q?'R:'+q.id:'L:'+S.layers.find(o=>o.name===n).id;};
    S.stack=[chave('S3'),chave('V3'),'G:'+g.id,chave('S4'),chave('V2'),'G:'+h.id,chave('S2'),chave('S1'),chave('V1')];refreshUI();zApply();
    const o={ini:ordem(),um:[],todos:null},tira=n=>{const q=S.rasters.find(x=>x.name===n);if(q)deleteRaster(q);else deleteVectorLayer(S.layers.find(x=>x.name===n),{semPergunta:true});},nomes=['S1','S2','S3','S4','V1','V2','V3'];
    for(const n of nomes){tira(n);const fora=!ordem().some(k=>k.endsWith(':'+n));doUndo();o.um.push([n,fora,ordem().join()===o.ini.join()]);}
    // várias, uma atrás da outra, e a volta de todas
    for(const n of ['S4','V2','S2','S1','S3'])tira(n);while(S.undo.length)doUndo();o.todos=ordem();
    // árvore mexida entre a exclusão e o Ctrl+Z: volta para junto do vizinho, sem desfazer a arrumação
    tira('V2');const k=chave('V1');S.stack=[k,...S.stack.filter(q=>q!==k)];refreshUI();doUndo();o.mexida=ordem();
    return o;
  });
  for(const [n,fora,igual] of r.um){assert.ok(fora,n+' saiu');assert.ok(igual,n+' volta ao lugar');}
  assert.deepEqual(r.todos,r.ini);
  assert.deepEqual(r.mexida,['L:V1',...r.ini.filter(k=>k!=='L:V1')]);
  // a ordem de desenho no mapa acompanha a da árvore, também para a superfície redesenhada
  await na(()=>{for(const n of ['S4','S3'])deleteRaster(S.rasters.find(q=>q.name===n));doUndo();doUndo();});await page.waitForTimeout(800);
  const z=await na(()=>S.stack.filter(k=>/^[LR]:/.test(k)).map(k=>+map.getPane(panelDaCamada(k.replace(':','')))?.style.zIndex));
  assert.equal(z.length,7);assert.ok(z.every((v,i)=>v>400&&(!i||v<z[i-1])),'ordem de desenho '+z);
});

test('Cava/DCE: o desenho excluído volta com as camadas e os grupos no mesmo lugar da árvore',async()=>{
  await na(()=>{
    S.layers.slice().forEach(L=>deleteVectorLayer(L,{semPergunta:true}));S.rasters.slice().forEach(q=>deleteRaster(q));S.groups=[];S.stack=[];S.undo.length=0;
    const nc=130,nr=60,cs=5,z=new Float32Array(nc*nr);for(let i=0;i<nr;i++)for(let j=0;j<nc;j++)z[i*nc+j]=100+0.03*j*cs+0.02*i*cs;
    S.rasters.push({id:901,name:'MDT de teste',crs:S.workCRS,visible:true,d:{nc,nr,cs,xll:900,yll:1900,nd:-9999,z}});stackSync();refreshUI();switchView('cava2');
  });
  await page.waitForFunction(()=>window.CCMGISCava2?.state?.ready&&CCMGISCava2.frame()?.contentWindow?.__api,null,{timeout:60000});
  await page.waitForTimeout(500);await na(()=>CCMGISCava2.chooseWorkMdt(901));
  for(const dx of [0,250]){
    await na(async dx=>{const C=CCMGISCava2,A=()=>C.frame().contentWindow.__api,pausa=ms=>new Promise(r=>setTimeout(r,ms));
      C.newDesign('pilha');await pausa(300);const o=A().objs.pilha;o.base=[{x:1000+dx,y:2000},{x:1120+dx,y:2000},{x:1120+dx,y:2100},{x:1000+dx,y:2100}];o.anc=null;
      A().blocoAtivo='pilha';A().regen();await pausa(200);C.syncLayers();await pausa(900);},dx);
    assert.equal(await na(()=>CCMGISCava2.cutCurrent()),true);await page.waitForTimeout(1200);
  }
  const nomes=await na(()=>{lin('Acima');lin('Divisa');S.stack=[...S.stack.filter(k=>k!=='L:'+S.layers.find(l=>l.name==='Divisa').id),'L:'+S.layers.find(l=>l.name==='Divisa').id];refreshUI();return ordem();});
  assert.ok(nomes.length>=10,nomes.join());
  for(const n of ['DCE 1 — Bruta','DCE 2 — Bruta','DCE 1 — Recortada','DCE 2 — Recortada']){
    const r=await na(async n=>{const pausa=ms=>new Promise(r=>setTimeout(r,ms));S.undo.length=0;
      deleteVectorLayer(S.layers.find(l=>l.name===n),{semPergunta:true});await pausa(500);const saiu=ordem().length;doUndo();await pausa(700);return {saiu,volta:ordem()};},n);
    assert.ok(r.saiu<nomes.length,n+' saiu');assert.deepEqual(r.volta,nomes,n);
  }
  assert.deepEqual(erros,[],'sem erro de página');
});
