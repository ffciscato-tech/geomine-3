// Abrir um projeto grande no iPad (24/12/2026: "quando tento abrir, dá um aviso e a página é atualizada"): o texto inteiro do
// projeto nunca é montado. Arquivo do aparelho, pasta de dados do Drive e retomada abrem por partes e chegam ao mesmo projeto.
// O limiar e o teto da retomada são reduzidos para um projeto sintético de poucos MB exercitar o caminho dos grandes.
// Roda sobre dist/GeoMine.html (python3 -I -X utf8 tools/build.py).
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),http=require('http'),crypto=require('crypto');
const {chromium}=require('playwright');
const troca=(s,a,b)=>{assert.equal(s.split(a).length,2,a);return s.replace(a,b);};
const HTML=troca(fs.readFileSync(path.join(__dirname,'../../../dist/GeoMine.html'),'utf8'),'GRANDE:32*1048576','GRANDE:65536');
const PAGINAS={'/normal':HTML,'/nao-cabe':troca(HTML,'MAX=400*1048576','MAX=1048576')};
const IPAD={viewport:{width:1376,height:946},hasTouch:true,isMobile:true,locale:'pt-BR',
  userAgent:'Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'};
const b64=a=>Buffer.from(a.buffer).toString('base64');
const grade=(nc,nr,k)=>Float32Array.from({length:nc*nr},(_,i)=>k===2?NaN:300+k+Math.sin(i/9)*20);
const raster=(rid,nc,nr,k)=>({rid,name:'Superfície — '+rid,visible:false,src:{kind:'geostatistics'},quantity:'elevation',unit:'m',style:{mode:'hipso_hs',opacity:.8},
  d:{nc,nr,cs:1,xll:500000,yll:7500000,resampled:1,native:true,crs:'EPSG:31983',z:b64(grade(nc,nr,k))}});
// a segunda e a terceira superfícies são iguais (só células sem dado): blocos repetidos na pasta do Drive
const PROJETO={app:'ALAGIS',v:1,savedAt:'2026-12-24T19:29:30.318Z',projectId:'gm_sintetico_partes',projectFileName:'Sintético — partes.ccmgis',workCRS:'EPSG:31983',groups:[],
  rasters:[raster(11,500,400,1),raster(12,500,400,2),raster(13,500,400,2),raster(14,60,40,3)],
  layers:Array.from({length:3},(_,l)=>({id:100+l,name:'Curvas “'+l+'” ç',gtype:'line',crs:'EPSG:31983',visible:l===0,color:'#8a5',weight:1,fill:false,
    features:Array.from({length:400},(_,i)=>({geom:Array.from({length:60},(_,k)=>[500000+i+k/4,7500000+l*50+k/8]),multi:null,props:{COTA:i,nome:'nível — '+i}}))}))};
const TEXTO=JSON.stringify(PROJETO),SOMA=PROJETO.rasters.map(r=>{let s=0;for(const v of new Float32Array(Buffer.from(r.d.z,'base64').buffer.slice(0)))if(Number.isFinite(v))s+=v;return Math.round(s);});
// pasta de dados: blocos de 64 KB, repetidos guardados uma vez; "espalhado" embaralha a ordem dentro do pacote
function pasta(espalhado){
  const B=Buffer.from(TEXTO),order=[],vistos=new Map();
  for(let i=0;i<B.length;i+=65536){const q=B.subarray(i,i+65536),h=crypto.createHash('sha256').update(q).digest('hex');if(!vistos.has(h))vistos.set(h,{q,i:vistos.size,h});order.push(vistos.get(h).i);}
  const L=[...vistos.values()],fila=espalhado?[...L].reverse():L,blocks=[];let at=0;
  for(const x of fila){blocks[x.i]=[x.h,0,at,x.q.length];at+=x.q.length;}
  return {repetidos:order.length-L.length,pacote:Buffer.concat(fila.map(x=>x.q)),indice:JSON.stringify({geoMineDrive:1,projectId:PROJETO.projectId,folder:{id:'pasta'},bytes:B.length,packs:[{id:'pacote',bytes:at}],blocks,order})};
}
let srv,b;const DRIVE={};
before(async()=>{srv=http.createServer((q,r)=>{
    const u=q.url.split('?')[0],h=PAGINAS[u];if(h){r.writeHead(200,{'content-type':'text/html; charset=utf-8'});return r.end(h);}
    if(u==='/projeto'){r.writeHead(200);return r.end(TEXTO);}
    if(u==='/indice'){r.writeHead(200);return r.end(DRIVE.indice);}
    if(u==='/pacote'){const f=/bytes=(\d+)-(\d+)/.exec(q.headers.range||'');DRIVE.pedidos++;
      if(!f||DRIVE.semFaixa){r.writeHead(200);return r.end(DRIVE.pacote);}r.writeHead(206);return r.end(DRIVE.pacote.subarray(+f[1],+f[2]+1));}
    r.writeHead(404);r.end();});
  await new Promise(o=>srv.listen(0,'127.0.0.1',o));b=await chromium.launch();});
after(async()=>{await b?.close();srv?.close();});
async function abre(pagina){
  const c=await b.newContext(IPAD),p=await c.newPage(),erros=[];p.on('pageerror',e=>erros.push(e.message));p.on('dialog',d=>d.accept().catch(()=>{}));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());await p.goto('http://127.0.0.1:'+srv.address().port+pagina);await pronto(p);
  await p.evaluate(()=>{
    // o maior texto que alguém mandou interpretar de uma vez, e os avisos dados
    window.MAIOR=0;const j=JSON.parse;JSON.parse=function(t){if(typeof t==='string'&&t.length>window.MAIOR)window.MAIOR=t.length;return j.apply(this,arguments);};
    window.AVISOS=[];const t=window.toast;window.toast=function(m){window.AVISOS.push(String(m));return t.apply(this,arguments);};
    const g=window.fetch,ficha=o=>Promise.resolve(new Response(JSON.stringify(o)));
    window.simulaDrive=tamanho=>{window.GeoMineCloudProvider={user:{uid:'u'},driveAccess:async()=>'t',clearDriveAccess(){}};
      window.fetch=(u,o)=>{u=String(u);if(!u.includes('googleapis.com/drive'))return g(u,o);const id=new URL(u).pathname.split('/').pop();
        if(!u.includes('alt=media'))return ficha(id==='proj'?{id,name:'Sintético.ccmgis',version:'7',size:String(tamanho.indice),parents:['pasta']}:{id,name:'p',size:String(tamanho.pacote),parents:['pasta'],appProperties:{geoMinePack:'1'}});
        return g(id==='proj'?'/indice':'/pacote',{headers:o.headers?.Range?{Range:o.headers.Range}:{},signal:o.signal});};};
    window.doDrive=async tamanho=>{simulaDrive(tamanho);const o=GeoMineProjectOpenProgress.begin({});
      try{const d=await o.wait(GeoMineDriveProject.readText({kind:'drive',id:'proj',version:'7',size:tamanho.indice,name:'x'},o.signal,()=>{},{project:true}));
        await o.commit(await o.parse(d.data||d.text),()=>startAutosave(d.name,null));return d.stats.bytes;}finally{o.finish();window.fetch=g;}};
  });
  return {c,p,erros};
}
const pronto=p=>p.waitForFunction(()=>window.GeoMineSessionAutosave?.state?.booted&&window.GeoMineWorkspaceResume?.state?.ready,null,{timeout:90000});
const retrato=p=>p.evaluate(()=>({id:S.projectId,nomes:S.rasters.map(r=>r.name),soma:S.rasters.map(r=>{let s=0;for(const v of r.d.z)if(Number.isFinite(v))s+=v;return Math.round(s);}),
  tipo:S.rasters.every(r=>r.d.z instanceof Float32Array),camadas:S.layers.map(l=>[l.name,l.features.length,l.features[399].geom[59].slice(0,2),l.features[399].props.nome]),maior:window.MAIOR}));
function confere(m){
  assert.deepEqual([m.id,m.nomes,m.soma,m.tipo],[PROJETO.projectId,PROJETO.rasters.map(r=>r.name),SOMA,true]);
  assert.deepEqual(m.camadas,PROJETO.layers.map(l=>[l.name,400,l.features[399].geom[59],l.features[399].props.nome]));
}
const tamanho=()=>({indice:Buffer.byteLength(DRIVE.indice),pacote:DRIVE.pacote.length});

test('arquivo do aparelho: abre igual, sem interpretar o texto inteiro',{timeout:90000},async()=>{
  const t=await abre('/normal');
  await t.p.evaluate(async()=>{await handleFiles([new File([await (await fetch('/projeto')).blob()],'Sintético.ccmgis')]);});
  const m=await retrato(t.p);confere(m);assert.ok(m.maior<TEXTO.length/2,m.maior+' de '+TEXTO.length);assert.deepEqual(t.erros,[]);await t.c.close();
});
test('pasta de dados do Drive: em ordem, espalhada e sem faixas; bloco repetido baixa uma vez',{timeout:120000},async()=>{
  for(const [espalhado,semFaixa] of [[false,false],[true,false],[false,true]]){
    const q=pasta(espalhado);assert.ok(q.repetidos>10);Object.assign(DRIVE,q,{semFaixa,pedidos:0});
    const t=await abre('/normal'),bytes=await t.p.evaluate(x=>doDrive(x),tamanho());
    assert.equal(bytes,Buffer.byteLength(TEXTO));const m=await retrato(t.p);confere(m);assert.ok(m.maior<TEXTO.length/2);
    if(!espalhado&&!semFaixa)assert.equal(DRIVE.pedidos,Math.ceil(DRIVE.pacote.length/8388608),'um pedido por faixa de 8 MB');
    assert.deepEqual(t.erros,[]);await t.c.close();
  }
});
test('bloco do Drive diferente do salvo: recusa e mantém o projeto que estava aberto',{timeout:90000},async()=>{
  const q=pasta(false),pacote=Buffer.from(q.pacote);pacote[pacote.length-300]^=1;Object.assign(DRIVE,q,{pacote,semFaixa:false,pedidos:0});
  const t=await abre('/normal');await t.p.evaluate(()=>{S.workCRS='EPSG:31983';addLayer({name:'Minha camada',gtype:'line',crs:S.workCRS,visible:true,features:[{geom:[[500000,7500000],[500010,7500000]],props:{}}]});});
  assert.match(await t.p.evaluate(x=>doDrive(x).then(()=>'abriu',e=>e.message),tamanho()),/conteúdo diferente do que foi salvo/);
  assert.deepEqual(await t.p.evaluate(()=>[S.layers.map(l=>l.name),S.rasters.length]),[['Minha camada'],0]);await t.c.close();
});
test('retomada: volta igual depois de recarregar, também lida por partes',{timeout:90000},async()=>{
  const t=await abre('/normal');
  await t.p.evaluate(async()=>{await handleFiles([new File([await (await fetch('/projeto')).blob()],'Sintético.ccmgis')]);S.layers[2].name='Editada';GeoMineSessionAutosave.markDirty('teste');});
  await t.p.waitForFunction(()=>GeoMineWorkspaceResume.protects(),null,{timeout:30000});
  await t.p.addInitScript(()=>{window.MAIOR=0;const j=JSON.parse;JSON.parse=function(x){if(typeof x==='string'&&x.length>window.MAIOR)window.MAIOR=x.length;return j.apply(this,arguments);};});
  await t.p.reload();await pronto(t.p);const m=await retrato(t.p);
  assert.equal(m.camadas[2][0],'Editada');m.camadas[2][0]=PROJETO.layers[2].name;confere(m);assert.ok(m.maior<TEXTO.length/2);
  assert.equal(await t.p.evaluate(()=>GeoMineSessionAutosave.state.dirty),true);await t.c.close();
});
test('projeto que não cabe na retomada: avisa sem serializar; reduzido, volta a ser guardado',{timeout:90000},async()=>{
  const t=await abre('/nao-cabe');
  await t.p.evaluate(()=>{window.LIDO=0;const era=window.projectData;window.projectData=function(){window.LIDO++;return era.apply(this,arguments);};});
  await t.p.evaluate(async()=>{await handleFiles([new File([await (await fetch('/projeto')).blob()],'Sintético.ccmgis')]);});
  await t.p.waitForFunction(()=>GeoMineWorkspaceResume.state.tooLarge&&!GeoMineWorkspaceResume.state.busy);
  assert.deepEqual(await t.p.evaluate(()=>[window.LIDO,window.AVISOS.filter(a=>/passa do limite/.test(a)).length]),[0,1]);
  // sem as superfícies grandes e com uma camada só, cabe: a tentativa seguinte grava
  await t.p.evaluate(()=>{S.rasters.length=0;S.layers.length=1;GeoMineSessionAutosave.markDirty('menor');const d=Date.now;Date.now=()=>d()+130000;});
  assert.equal(await t.p.evaluate(async()=>{GeoMineWorkspaceResume.request();await GeoMineWorkspaceResume.flush();return GeoMineWorkspaceResume.protects();}),true);
  await t.c.close();
});
