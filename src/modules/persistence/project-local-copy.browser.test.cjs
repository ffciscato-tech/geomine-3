// A cópia do projeto do Drive neste aparelho (25/12/2026: "quando o arquivo é maior que 500 MB ele faz o download do Google
// Drive toda vez, não tem como ficar temporário no iPad"). Só formas sintéticas. O tamanho mínimo e as faixas são reduzidos
// para um projeto de poucos MB exercitar o caminho dos grandes. Roda sobre dist/GeoMine.html (python3 -I -X utf8 tools/build.py).
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),http=require('http'),crypto=require('crypto');
const {chromium}=require('playwright');
const troca=(s,a,b)=>{assert.equal(s.split(a).length,2,a);return s.replace(a,b);};
let HTML=fs.readFileSync(path.join(__dirname,'../../../dist/GeoMine.html'),'utf8');
HTML=troca(HTML,'PARTE=8*1048576,MINIMO=16*1048576,FOLGA=256*1048576','PARTE=262144,MINIMO=65536,FOLGA=1048576');
HTML=troca(HTML,'at+n-f.at>8*MiB','at+n-f.at>262144');
const IPAD={viewport:{width:1376,height:946},hasTouch:true,isMobile:true,locale:'pt-BR',
  userAgent:'Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'};
const projeto=(cota=0)=>JSON.stringify({app:'ALAGIS',v:1,savedAt:'2026-12-25T09:00:00.000Z',projectId:'gm_sintetico_copia',projectFileName:'Cópia.ccmgis',workCRS:'EPSG:31983',groups:[],
  rasters:[{rid:11,name:'Superfície',visible:false,src:{kind:'geostatistics'},quantity:'elevation',unit:'m',style:{mode:'hipso_hs',opacity:.8},
    d:{nc:900,nr:400,cs:1,xll:500000,yll:7500000,resampled:1,native:true,crs:'EPSG:31983',z:Buffer.from(Float32Array.from({length:360000},(_,i)=>300+Math.sin(i/9)*20).buffer).toString('base64')}}],
  layers:[{id:100,name:'Curva ç',gtype:'line',crs:'EPSG:31983',visible:true,color:'#8a5',weight:1,fill:false,features:Array.from({length:50},(_,i)=>({geom:[[500000+i,7500000],[500010+i,7500000]],multi:null,props:{COTA:i+cota}}))}]});
const hash=q=>crypto.createHash('sha256').update(q).digest('hex');
// pasta de dados com blocos de 64 KB; os que já estão em `antes` ficam nos pacotes dele, o resto vai para um pacote novo
function pasta(texto,antes,id){
  const B=Buffer.from(texto),blocks=[],order=[],novos=[],velho=new Map((antes?.indice.blocks||[]).map(b=>[b[0],b])),packs=[...(antes?.indice.packs||[])],pos=new Map();let at=0;
  for(let i=0;i<B.length;i+=65536){const q=B.subarray(i,i+65536),h=hash(q);
    if(!pos.has(h)){pos.set(h,blocks.length);if(velho.has(h))blocks.push(velho.get(h));else{blocks.push([h,packs.length,at,q.length]);at+=q.length;novos.push(q);}}
    order.push(pos.get(h));}
  const pacotes={...(antes?.pacotes||{})};if(novos.length){packs.push({id,bytes:at});pacotes[id]=Buffer.concat(novos);}
  return {pacotes,novo:at,indice:{geoMineDrive:1,projectId:'gm_sintetico_copia',folder:{id:'dados'},bytes:B.length,packs,blocks,order}};
}
const V1=pasta(projeto(0),null,'pacoteA'),V2=pasta(projeto(7),V1,'pacoteB');
let srv,b;const DRIVE={};
before(async()=>{srv=http.createServer((q,r)=>{
    const u=new URL(q.url,'http://x'),id=u.pathname.slice(1);
    if(id==='pagina'){r.writeHead(200,{'content-type':'text/html; charset=utf-8'});return r.end(HTML);}
    const corpo=id==='proj'?DRIVE.arquivo:DRIVE.pacotes?.[id];if(!corpo){r.writeHead(404);return r.end();}
    const f=/bytes=(\d+)-(\d+)/.exec(q.headers.range||''),parte=f?corpo.subarray(+f[1],+f[2]+1):corpo;
    if(id!=='proj'||corpo.length>65536*4)DRIVE.baixados+=parte.length;
    if(DRIVE.corta&&DRIVE.baixados>DRIVE.corta){r.writeHead(503);return r.end();}
    r.writeHead(f?206:200);r.end(parte);});
  await new Promise(o=>srv.listen(0,'127.0.0.1',o));b=await chromium.launch();});
after(async()=>{await b?.close();srv?.close();});
const usa=(v,versao)=>{Object.assign(DRIVE,{arquivo:Buffer.from(typeof v==='string'?v:JSON.stringify(v.indice)),pacotes:v.pacotes||{},versao:String(versao),baixados:0,corta:0});};
const contexto=async()=>{const c=await b.newContext(IPAD);await c.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());return c;};
async function pagina(c,antes){
  const p=await c.newPage(),erros=[];p.on('pageerror',e=>erros.push(e.message));p.on('dialog',d=>d.accept().catch(()=>{}));if(antes)await p.addInitScript(antes);
  await p.goto('http://127.0.0.1:'+srv.address().port+'/pagina');
  await p.waitForFunction(()=>window.GeoMineSessionAutosave?.state?.booted&&window.GeoMineWorkspaceResume?.state?.ready,null,{timeout:90000});
  p.erros=erros;return p;
}
// abre pelo mesmo caminho do ↻ e da recarga; espera a cópia assentar
const abre=(p,espera=true)=>p.evaluate(async({espera,D})=>{
  const g=window.__g||(window.__g=window.fetch),ficha=o=>Promise.resolve(new Response(JSON.stringify(o)));window.__info=0;
  window.GeoMineCloudProvider={user:{uid:'u'},driveAccess:async()=>'t',clearDriveAccess(){}};
  window.fetch=(u,o)=>{u=String(u);if(!u.includes('googleapis.com/drive'))return g(u,o);const id=new URL(u).pathname.split('/').pop();
    if(!u.includes('alt=media')){if(id!=='proj')window.__info++;return ficha(id==='proj'?{id,name:'Cópia.ccmgis',version:D.versao,size:String(D.tamanho),parents:['pasta']}:{id,name:'p',size:String(D.pacotes[id]),parents:['dados'],appProperties:{geoMinePack:'1'}});}
    return g('/'+id,{headers:o.headers?.Range?{Range:o.headers.Range}:{},signal:o.signal});};
  const C=GeoMineProjectCopy,abre0=window.__abre||(window.__abre=C.abre);let fim=null;
  C.abre=async q=>{const c=await abre0(q);if(!c)return c;const f=c.fim;return {...c,fim:ok=>fim=f(ok)};};
  const o=GeoMineProjectOpenProgress.begin({}),passos=[];
  try{const d=await o.wait(GeoMineDriveProject.readText({kind:'drive',id:'proj',version:D.versao,size:D.tamanho,name:'Cópia.ccmgis'},o.signal,p=>passos.push([p.loaded,p.local||0]),{project:true}));
    await o.commit(await o.parse(d.data||d.text),()=>startAutosave(d.name,null));if(espera)await fim;
    let s=0;for(const v of S.rasters[0].d.z)s+=v;
    return {soma:Math.round(s),cota:S.layers[0].features[3].props.COTA,local:d.stats.local,total:d.stats.total,info:window.__info,ultimo:passos.at(-1)};
  }catch(e){await fim;return {erro:e.message};}finally{o.finish();}
},{espera,D:{versao:DRIVE.versao,tamanho:DRIVE.arquivo.length,pacotes:Object.fromEntries(Object.entries(DRIVE.pacotes).map(([k,v])=>[k,v.length]))}});
const guardados=p=>p.evaluate(async()=>{const out={};try{let d=await (await navigator.storage.getDirectory()).getDirectoryHandle('geomine-projetos-v1');
  for await(const [,e] of d.entries())for await(const [n,q] of e.entries()){let s=0;for await(const [,h] of q.entries())s+=(await h.getFile()).size;out[n]=s;}}catch(_){}return out;});
const SOMA=(()=>{let s=0;for(let i=0;i<360000;i++)s+=Math.fround(300+Math.sin(i/9)*20);return Math.round(s);})();
const certo=(r,cota)=>{assert.equal(r.erro,undefined,r.erro);assert.deepEqual([r.soma,r.cota],[SOMA,cota]);};

test('Projeto da pasta de dados: baixa uma vez; depois só o índice, e de uma versão nova só o pacote novo',async()=>{
  const c=await contexto();
  usa(V1,1);let p=await pagina(c),r=await abre(p);certo(r,3);
  assert.equal(r.local,0);assert.equal(DRIVE.baixados,V1.novo,'a primeira abertura baixa tudo');
  assert.deepEqual(await guardados(p),{'p-pacoteA':V1.novo});await p.close();
  usa(V1,1);p=await pagina(c);r=await abre(p);certo(r,3);
  assert.equal(DRIVE.baixados,0,'nada é baixado de novo');assert.equal(r.info,0,'nem a ficha dos pacotes');assert.equal(r.local,V1.novo);assert.deepEqual(r.ultimo,[V1.novo,V1.novo]);
  usa(V2,2);r=await abre(p);certo(r,10);
  assert.equal(DRIVE.baixados,V2.novo,'só o que mudou');assert.ok(V2.novo<V1.novo/4);assert.ok(r.local>0&&r.local<r.total);
  assert.deepEqual(await guardados(p),{'p-pacoteA':V1.novo,'p-pacoteB':V2.novo});
  // um pedaço estragado no aparelho é percebido, sai e volta do Drive
  await p.evaluate(async()=>{const d=await (await navigator.storage.getDirectory()).getDirectoryHandle('geomine-projetos-v1');
    for await(const e of d.values()){const q=await e.getDirectoryHandle('p-pacoteA');for await(const h of q.values()){const n=(await h.getFile()).size,w=await h.createWritable();await w.write(new Uint8Array(n));await w.close();break;}}});
  usa(V2,2);r=await abre(p);certo(r,10);
  assert.ok(DRIVE.baixados>0&&DRIVE.baixados<=2*262144,'só a faixa estragada: '+DRIVE.baixados);
  usa(V2,2);r=await abre(p);certo(r,10);assert.equal(DRIVE.baixados,0);
  assert.deepEqual(p.erros,[]);await c.close();
});
test('Depois de um Salvar o pacote enviado já fica no aparelho; passados 7 dias sem abrir, a cópia sai',async()=>{
  const c=await contexto();usa(V1,1);const p=await pagina(c);certo(await abre(p),3);
  await p.evaluate(async([m,q])=>{window.__ok=await GeoMineProjectCopy.salvou(m,'Cópia.ccmgis',m.packs.at(-1),new Blob([Uint8Array.from(atob(q),x=>x.charCodeAt(0))]));},[V2.indice,V2.pacotes.pacoteB.toString('base64')]);
  assert.equal(await p.evaluate(()=>window.__ok),true);
  usa(V2,2);certo(await abre(p),10);assert.equal(DRIVE.baixados,0,'o que acabou de ser salvo não é baixado');
  assert.equal(await p.evaluate(()=>GeoMineProjectCopy.existe('Cópia.ccmgis')),true);
  const envelhece=dias=>p.evaluate(async dias=>{const db=await idb();await new Promise(ok=>{const t=db.transaction('kv','readwrite'),s=t.objectStore('kv'),q=s.openCursor(IDBKeyRange.bound('projetoLocal:v1:','projetoLocal:v1:\uffff'));
    q.onsuccess=()=>{const c=q.result;if(!c)return;c.update({...c.value,usado:Date.now()-dias*864e5});c.continue();};t.oncomplete=ok;});await GeoMineProjectCopy.limpa();},dias);
  await envelhece(6.9);assert.equal(Object.keys(await guardados(p)).length,2,'com 6 dias continua');
  await envelhece(7.1);assert.deepEqual(await guardados(p),{});assert.equal(await p.evaluate(()=>GeoMineProjectCopy.existe('Cópia.ccmgis')),false);
  usa(V2,2);certo(await abre(p),10);assert.equal(DRIVE.baixados,V1.pacotes.pacoteA.length+V2.novo-0-(V1.pacotes.pacoteA.length-V2.indice.blocks.filter(b=>b[1]===0).reduce((n,b)=>n+b[3],0)),'volta a vir do Drive');
  assert.deepEqual(p.erros,[]);await c.close();
});
test('Projeto grande num arquivo só: guarda por versão, e a versão nova substitui a antiga',async()=>{
  const c=await contexto(),T1=projeto(0),T2=projeto(5);usa(T1,1);let p=await pagina(c),r=await abre(p);certo(r,3);
  assert.equal(DRIVE.baixados,Buffer.byteLength(T1));await p.close();
  usa(T1,1);p=await pagina(c);r=await abre(p);certo(r,3);assert.equal(DRIVE.baixados,0);assert.equal(r.local,Buffer.byteLength(T1));
  usa(T2,2);r=await abre(p);certo(r,8);assert.equal(DRIVE.baixados,Buffer.byteLength(T2));
  assert.deepEqual(await guardados(p),{'a-proj-2':Buffer.byteLength(T2)});
  await p.evaluate(async()=>{const d=await (await navigator.storage.getDirectory()).getDirectoryHandle('geomine-projetos-v1');
    for await(const e of d.values())for await(const q of e.values()){let k=0;for await(const h of q.values())if(++k===3){const n=(await h.getFile()).size,w=await h.createWritable();await w.write(new Uint8Array(n));await w.close();}}});
  usa(T2,2);r=await abre(p);certo(r,8);assert.equal(DRIVE.baixados,Buffer.byteLength(T2),'estragado: vem inteiro');
  usa(T2,2);r=await abre(p);certo(r,8);assert.equal(DRIVE.baixados,0);
  assert.deepEqual(p.erros,[]);await c.close();
});
test('Download interrompido continua de onde parou; sem espaço ou sem armazenamento, abre pelo Drive como antes',async()=>{
  let c=await contexto();usa(V1,1);DRIVE.corta=V1.novo/2;let p=await pagina(c),r=await abre(p);
  assert.ok(r.erro,'a queda aparece');const parte=Object.values(await guardados(p))[0];assert.ok(parte>0&&parte<V1.novo,'o que chegou ficou: '+parte);
  usa(V1,1);r=await abre(p);certo(r,3);assert.equal(DRIVE.baixados,V1.novo-parte,'só o que faltava');await c.close();
  c=await contexto();usa(V1,1);p=await pagina(c,()=>{navigator.storage.estimate=async()=>({quota:1e6,usage:9e5});});
  r=await abre(p);certo(r,3);assert.deepEqual(await guardados(p),{},'sem espaço nada fica');usa(V1,1);certo(await abre(p),3);assert.equal(DRIVE.baixados,V1.novo);assert.deepEqual(p.erros,[]);await c.close();
  c=await contexto();usa(V1,1);p=await pagina(c,()=>{Object.defineProperty(StorageManager.prototype,'getDirectory',{value:()=>Promise.reject(new DOMException('não','SecurityError'))});});
  certo(await abre(p),3);assert.equal(DRIVE.baixados,V1.novo);assert.deepEqual(p.erros,[]);await c.close();
});
