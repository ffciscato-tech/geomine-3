// Importar um GeoTIFF no tablet com alterações não salvas (24/12/2026: "não consigo importar o MDT").
// O projeto inteiro era copiado antes de cada TIFF e, acima de 200 MB, a importação era recusada sempre. Regras:
//   · a retomada desta aba, estando em dia, já é a proteção: o projeto não é lido de novo;
//   · com alteração mais nova, é a retomada que se atualiza, e a alteração fica guardada nela;
//   · projeto que não cabe em cópia nenhuma, ou aparelho sem espaço: importa do mesmo jeito, com um aviso para salvar;
//   · nenhuma pergunta e nenhum teto de tamanho; projeto salvo, ou fora do tablet: nem cópia, nem aviso.
// Só dados sintéticos. Roda sobre dist/GeoMine.html (python3 -I -X utf8 tools/build.py).
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),http=require('http');
const {chromium}=require('playwright');
const HTML=fs.readFileSync(path.join(__dirname,'../../../dist/GeoMine.html'),'utf8');
const troca=(s,a,b)=>{assert.equal(s.split(a).length,2,a);return s.replace(a,b);};
// o teto da retomada, reduzido para um projeto de poucos KB passar dele
const PAGINAS={'/normal':HTML,'/nao-cabe':troca(HTML,'MAX=400*1048576','MAX=2048')};
const IPAD={viewport:{width:1376,height:946},hasTouch:true,isMobile:true,locale:'pt-BR',
  userAgent:'Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'};
let srv,b;
before(async()=>{srv=http.createServer((q,r)=>{const h=PAGINAS[q.url.split('?')[0]];r.writeHead(h?200:404,{'content-type':'text/html; charset=utf-8'});r.end(h||'');});
  await new Promise(o=>srv.listen(0,'127.0.0.1',o));b=await chromium.launch();});
after(async()=>{await b?.close();srv?.close();});
// GeoTIFF Float32 de uma banda, 40 × 30 células de 1 m, SIRGAS 2000 / UTM 23S
function geotiff(nc=40,nr=30){
  const z=new Float32Array(nc*nr).map((_,i)=>800+(i%nc)*.1+Math.floor(i/nc)*.2),T=[],extra=[];let livre=0;
  const E=[[256,3,[nc]],[257,3,[nr]],[258,3,[32]],[259,3,[1]],[262,3,[1]],[273,4,[0]],[277,3,[1]],[278,4,[nr]],[279,4,[z.byteLength]],[339,3,[3]],
    [33550,12,[1,1,0]],[33922,12,[0,0,0,500000,7500000,0]],[34735,3,[1,1,0,3,1024,0,1,1,1025,0,1,1,3072,0,1,31983]]];
  const dir=8,fim=dir+2+E.length*12+4;livre=fim;
  for(const [tag,tipo,v] of E){const w={3:2,4:4,12:8}[tipo],n=v.length*w;T.push({tag,tipo,v,w,fora:n>4?livre:0});if(n>4)livre+=n+(n%2);}
  const dados=livre+(8-livre%8)%8,B=new ArrayBuffer(dados+z.byteLength),d=new DataView(B),poe=(o,tipo,x)=>tipo===3?d.setUint16(o,x,true):tipo===4?d.setUint32(o,x,true):d.setFloat64(o,x,true);
  d.setUint16(0,0x4949);d.setUint16(2,42,true);d.setUint32(4,dir,true);d.setUint16(dir,E.length,true);
  T.find(t=>t.tag===273).v=[dados];
  T.forEach((t,i)=>{const o=dir+2+i*12;d.setUint16(o,t.tag,true);d.setUint16(o+2,t.tipo,true);d.setUint32(o+4,t.v.length,true);if(t.fora)d.setUint32(o+8,t.fora,true);t.v.forEach((x,j)=>poe((t.fora||o+8)+j*t.w,t.tipo,x));});
  new Float32Array(B,dados).set(z);return Buffer.from(B).toString('base64');
}
const TIF=geotiff();
async function abre(pagina,{tablet=true,sujo=true}={}){
  const c=await b.newContext(tablet?IPAD:{viewport:{width:1376,height:900},locale:'pt-BR'}),p=await c.newPage(),perguntas=[],erros=[];
  p.on('dialog',d=>{perguntas.push(d.message());d.dismiss().catch(()=>{});});p.on('pageerror',e=>erros.push(e.message));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());await p.goto('http://127.0.0.1:'+srv.address().port+pagina);
  await p.waitForFunction(()=>window.GeoMineSessionAutosave?.state?.booted&&window.GeoMineWorkspaceResume?.state?.ready,null,{timeout:90000});
  await p.evaluate(sujo=>{S.workCRS='EPSG:31983';
    addLayer({name:'Estudo',gtype:'polygon',crs:S.workCRS,color:'#2c7fb8',weight:1,fill:false,visible:true,features:[]});
    S.layers[0].features=Array.from({length:60},(_,i)=>({geom:[[500000+i,7500000],[500010+i,7500000],[500010+i,7500010]],props:{N:i}}));
    if(sujo)GeoMineSessionAutosave.markDirty('teste');else GeoMineSessionAutosave.state.dirty=false;
    window.LIDO=0;const era=window.projectData;window.projectData=function(){window.LIDO++;return era.apply(this,arguments);};
    window.AVISOS=[];const t=window.toast;window.toast=function(m){window.AVISOS.push(String(m));return t.apply(this,arguments);};},sujo);
  const importa=(nome,sujaDepois=0)=>p.evaluate(async([b64,nome,tira])=>{const u=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    if(tira){S.layers[0].features.splice(-tira);GeoMineSessionAutosave.markDirty('outra');}
    window.AVISOS.length=0;await handleFiles([new File([u],nome,{type:'image/tiff'})],{elevationOnly:true});
    return {rasters:S.rasters.map(r=>r.name),camadas:S.layers.map(l=>[l.name,l.features.length]),sujo:GeoMineSessionAutosave.state.dirty,preso:!!S._rasterImportController,
      avisos:window.AVISOS.filter(a=>/não coube|recuperação|interrompida|200 MB/.test(a))};},[TIF,nome,sujaDepois]);
  return {p,importa,perguntas,erros,fecha:()=>c.close()};
}
const emDia=p=>p.waitForFunction(()=>GeoMineWorkspaceResume.protects(),null,{timeout:20000});
const antesDoTiff=p=>p.evaluate(async()=>{const n=window.LIDO;await GeoMineImportRecovery.before();return window.LIDO-n;});

test('a retomada em dia é a proteção: importa sem ler o projeto de novo e sem perguntar',{timeout:60000},async()=>{
  const t=await abre('/normal');await emDia(t.p);
  assert.equal(await antesDoTiff(t.p),0,'o projeto não é lido de novo');
  const m=await t.importa('Terreno.tif');
  assert.deepEqual([m.rasters.length,m.camadas,m.avisos,t.perguntas,t.erros],[1,[['Estudo',60]],[],[],[]],JSON.stringify(m));
  await t.fecha();
});
test('com alteração feita agora, a retomada se atualiza e guarda a alteração',{timeout:60000},async()=>{
  const t=await abre('/normal');await emDia(t.p);
  const r=await t.p.evaluate(async()=>{S.layers[0].features.pop();GeoMineSessionAutosave.markDirty('outra');const antes=GeoMineWorkspaceResume.protects();
    await GeoMineImportRecovery.before();const p=GeoMineWorkspaceResume.state.pointer,partes=[];
    for(let i=0;i<p.count;i++)partes.push((await idbGet(p.key+':'+i)).bytes);
    return {antes,depois:GeoMineWorkspaceResume.protects(),n:JSON.parse(await new Blob(partes).text()).layers[0].features.length};});
  assert.deepEqual(r,{antes:false,depois:true,n:59});
  const m=await t.importa('Terreno.tif',1);
  assert.deepEqual([m.rasters.length,m.camadas,m.avisos,t.perguntas,t.erros],[1,[['Estudo',58]],[],[],[]],JSON.stringify(m));
  await t.fecha();
});
test('projeto que não cabe em cópia nenhuma importa do mesmo jeito, com um aviso só para salvar',{timeout:60000},async()=>{
  const t=await abre('/nao-cabe');await t.p.waitForFunction(()=>GeoMineWorkspaceResume.state.tooLarge,null,{timeout:20000});
  assert.equal(await t.p.evaluate(()=>GeoMineWorkspaceResume.protects()),false);
  let m=await t.importa('Terreno.tif');
  assert.deepEqual([m.rasters.length,m.camadas,m.sujo,m.preso,t.perguntas],[1,[['Estudo',60]],true,false,[]],JSON.stringify(m));
  assert.equal(m.avisos.length,1);assert.match(m.avisos[0],/A importação continua: salve o projeto/);
  const lidas=await antesDoTiff(t.p);assert.equal(lidas,0,'sem reler o projeto grande a cada TIFF');
  m=await t.importa('Terreno 2.tif');
  assert.deepEqual([m.rasters.length,m.avisos,t.erros],[2,[],[]],JSON.stringify(m));
  await t.fecha();
});
test('aparelho sem espaço para a cópia: a importação não é recusada',{timeout:60000},async()=>{
  const t=await abre('/normal');await emDia(t.p);
  await t.p.evaluate(()=>{const era=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(v,k){if(/^(workspaceResume|tiffImportRecovery):/.test(String(k)))throw new DOMException('cheio','QuotaExceededError');return era.apply(this,arguments);};});
  const m=await t.importa('Terreno.tif',1);
  assert.deepEqual([m.rasters.length,m.camadas,m.avisos.length,t.perguntas,t.erros],[1,[['Estudo',59]],1,[],[]],JSON.stringify(m));
  await t.fecha();
});
test('retomada ocupada: vale a cópia própria, e ela devolve o projeto de antes do TIFF',{timeout:60000},async()=>{
  const t=await abre('/normal');await emDia(t.p);
  const r=await t.p.evaluate(async()=>{GeoMineWorkspaceResume.protects=()=>false;GeoMineWorkspaceResume.flush=async()=>false;
    S.layers[0].features.pop();GeoMineSessionAutosave.markDirty('outra');
    const meta=await GeoMineImportRecovery.before(),ha=GeoMineImportRecovery.available();S.layers[0].features.length=5;
    const ok=await GeoMineImportRecovery.recover({manual:true});
    return {blocos:meta.count>0,ha,ok,n:S.layers.map(l=>l.features.length),sujo:GeoMineSessionAutosave.state.dirty};});
  assert.deepEqual([r,t.perguntas,t.erros],[{blocos:true,ha:true,ok:true,n:[59],sujo:true},[],[]]);
  await t.fecha();
});
test('projeto salvo no tablet e projeto no computador: nem cópia, nem aviso',{timeout:90000},async()=>{
  for(const o of [{sujo:false},{tablet:false}]){
    const t=await abre('/nao-cabe',o),m=await t.importa('Terreno.tif');
    assert.deepEqual([m.rasters.length,m.avisos,t.perguntas,t.erros],[1,[],[],[]],JSON.stringify([o,m]));await t.fecha();
  }
});
