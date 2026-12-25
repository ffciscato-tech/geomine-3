/* CÓPIA DO PROJETO NESTE APARELHO (25/12/2026: "quando o arquivo é maior que 500 MB ele faz o download do Google Drive
   toda vez, não tem como ficar temporário no iPad, e depois de alguns dias sem abrir ele volta pro Drive").
   O que vem do Drive fica guardado em pedaços de até 8 MB no armazenamento privado do navegador. Ao abrir de novo, só o
   índice do projeto (cerca de 200 KB) e a versão dele vêm do Drive; os bytes que já estão aqui não são baixados outra
   vez. Os pacotes da pasta de dados nunca mudam: depois de um Salvar só o pacote novo falta.
     · quem decide a versão é sempre o Drive: a cópia nunca abre um projeto antigo;
     · cada bloco continua conferido pelo SHA-256 do índice; o pedaço que não conferir é apagado e baixado de novo;
     · DIAS sem abrir e a cópia é apagada; se faltar espaço, sai antes a que está há mais tempo sem uso;
     · nada daqui pode impedir uma abertura: qualquer falha volta ao download de sempre.
   No WebKit a gravação só existe num Worker, com acesso síncrono; o mesmo caminho serve ao Chrome e ao Edge. */
(function(root){
'use strict';if(root.GeoMineProjectCopy)return;
const PASTA='geomine-projetos-v1',META='projetoLocal:v1:',DIAS=7,PARTE=8*1048576,MINIMO=16*1048576,FOLGA=256*1048576,ESPERA=30000;
const NOME=/^(\d+)-(\d+)(?:-([0-9a-f]{64}))?$/,ID=/^[\w-]{1,200}$/;
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
const soma=async b=>hex(await crypto.subtle.digest('SHA-256',b));
const dono=()=>root.GeoMineCloudProvider?.user?.uid||null;
const suportado=()=>typeof navigator!=='undefined'&&typeof navigator.storage?.getDirectory==='function'&&typeof Worker==='function'&&!!root.crypto?.subtle&&typeof idb==='function';
const registra=(t,tipo='info')=>{try{cmdLog(t,tipo);}catch(_){}};
const mb=n=>Math.round(n/1e6).toLocaleString('pt-BR')+' MB';
// um armazenamento que não responde não pode segurar a abertura
function prazo(p,ms=ESPERA){let t;return Promise.race([p,new Promise((_,nao)=>{t=setTimeout(()=>nao(Error('O armazenamento do aparelho não respondeu.')),ms);})]).finally(()=>clearTimeout(t));}
let escopos=new Map();
async function escopo(uid=dono()){
  if(!uid)return null;
  if(!escopos.has(uid))escopos.set(uid,await soma(new TextEncoder().encode('geomine-projeto:'+uid)));
  return escopos.get(uid);
}
async function pasta(nomes,create=false){let d=await navigator.storage.getDirectory();for(const n of [PASTA,...nomes])d=await d.getDirectoryHandle(n,{create});return d;}
/* ---- registro de cada projeto guardado: {pacotes, usado, nome, bytes} ---- */
async function metas(prefixo=META){
  const db=await idb(),faixa=IDBKeyRange.bound(prefixo,prefixo+'\uffff');
  const pede=f=>new Promise((ok,nao)=>{const r=f(db.transaction('kv','readonly').objectStore('kv'));r.onsuccess=()=>ok(r.result||[]);r.onerror=()=>nao(r.error);});
  const chaves=await pede(s=>s.getAllKeys(faixa)),valores=await pede(s=>s.getAll(faixa));
  return chaves.map((k,i)=>({k:String(k),v:valores[i]})).filter(m=>m.v&&Array.isArray(m.v.pacotes));
}
async function apagaMeta(k){const db=await idb();await new Promise((ok,nao)=>{const t=db.transaction('kv','readwrite');t.objectStore('kv').delete(k);t.oncomplete=ok;t.onerror=t.onabort=()=>nao(t.error);});}
/* Apaga o que ninguém mais usa: projetos com mais de DIAS sem abrir e pacotes que nenhum projeto guardado cita. */
let emUso=new Set();
async function limpa({fora=null,alem=0}={}){
  if(!suportado())return 0;
  let n=0;const lista=await metas(),corte=Date.now()-DIAS*864e5,vivos=new Set();
  for(const m of lista){
    if(!(m.v.usado>=corte)&&m.k!==fora){await apagaMeta(m.k);n++;registra('A cópia de “'+(m.v.nome||'projeto')+'” neste aparelho passou de '+DIAS+' dias sem uso e foi apagada. O projeto continua no Google Drive.');}
    else for(const p of m.v.pacotes)vivos.add(m.v.escopo+'/'+p);
  }
  let base;try{base=await pasta([]);}catch(_){return n;}
  for await(const [e,d] of base.entries()){
    if(d.kind!=='directory')continue;
    for await(const nome of d.keys())if(!vivos.has(e+'/'+nome)&&!emUso.has(e+'/'+nome))await d.removeEntry(nome,{recursive:true}).catch(()=>{});
  }
  return n;
}
// libera `falta` bytes tirando os outros projetos guardados, do que está há mais tempo sem abrir para o mais recente
async function abreEspaco(k,precisa){
  const livre=async()=>{const q=await navigator.storage.estimate?.();return q?.quota>0?q.quota-(q.usage||0):Infinity;};
  await limpa({fora:k});
  if(await livre()>=precisa)return true;
  for(const m of (await metas()).filter(m=>m.k!==k).sort((a,b)=>a.v.usado-b.v.usado)){
    await apagaMeta(m.k);await limpa({fora:k});if(await livre()>=precisa)return true;
  }
  return false;
}
/* ---- gravação ---- */
function gravador(){
  self.onmessage=async({data:q})=>{
    let d,s;
    try{
      d=await navigator.storage.getDirectory();for(const n of q.pasta)d=await d.getDirectoryHandle(n,{create:true});
      s=await (await d.getFileHandle(q.nome,{create:true})).createSyncAccessHandle();
      const b=new Uint8Array(q.bytes);let at=0;
      while(at<b.length){const n=await s.write(b.subarray(at),{at});if(!(n>0))throw Object.assign(Error('sem espaço'),{name:'QuotaExceededError'});at+=n;}
      await s.truncate(b.length);await s.flush();await s.close();s=null;
      self.postMessage({id:q.id,ok:true});
    }catch(e){
      // outra aba gravando o mesmo pedaço: ele fica com ela
      const ocupado=!s&&e?.name==='NoModificationAllowedError';
      if(s){try{await s.close();}catch(_){}try{await d.removeEntry(q.nome);}catch(_){}}
      self.postMessage({id:q.id,ok:false,ocupado,name:e?.name||'Error',message:e?.message||String(e)});
    }
  };
}
let operario=null,ordem=0;const esperando=new Map();
function solta(erro){try{operario?.terminate();}catch(_){}operario=null;for(const p of esperando.values())p.nao(erro);esperando.clear();}
function grava(caminho,nome,bytes){
  if(!operario){
    const url=URL.createObjectURL(new Blob(['('+gravador.toString()+')()'],{type:'text/javascript'}));
    operario=new Worker(url);setTimeout(()=>URL.revokeObjectURL(url),60000);
    operario.onmessage=({data:q})=>{const p=esperando.get(q.id);if(!p)return;esperando.delete(q.id);
      if(q.ok||q.ocupado)p.ok(!!q.ok);else p.nao(Object.assign(Error(q.message),{name:q.name}));};
    operario.onerror=e=>solta(Error(e.message||'Falha na gravação local.'));
  }
  const id=++ordem;
  return prazo(new Promise((ok,nao)=>{esperando.set(id,{ok,nao});operario.postMessage({id,pasta:[PASTA,...caminho],nome,bytes},[bytes]);})).catch(e=>{esperando.delete(id);throw e;});
}
/* ---- uma abertura ---- */
const daPasta=id=>'p-'+id,doArquivo=(id,versao)=>'a-'+id+'-'+versao;
/* q: {chave, nome, pacotes:[nomes de pasta], total}. Devolve null quando o aparelho não guarda ou o projeto é pequeno. */
async function abre(q){
  if(!suportado()||!(q.total>=MINIMO)||!ID.test(q.chave||'')||!q.pacotes.every(p=>/^[ap]-[\w-]{1,260}$/.test(p)))return null;
  const e=await escopo();if(!e)return null;
  const k=META+e+':'+q.chave,listas=new Map(),pendentes=new Set(),marcas=q.pacotes.map(p=>e+'/'+p);
  let guarda=true,preparada=null,faltam=q.total,cheio=false;
  marcas.forEach(m=>emUso.add(m));
  const antes=await prazo(idbGet(k)).catch(()=>null);
  const anota=pacotes=>idbSet(k,{v:1,escopo:e,nome:String(q.nome||antes?.nome||''),bytes:q.total,pacotes,usado:Date.now()});
  // registrado antes de gravar qualquer pedaço: a limpeza de outra aba não apaga o que está chegando
  await prazo(anota([...new Set([...(antes?.pacotes||[]),...q.pacotes])])).catch(()=>{guarda=false;});
  function lista(p){
    if(!listas.has(p))listas.set(p,(async()=>{
      const out=[];
      try{const d=await prazo(pasta([e,p]));
        await prazo((async()=>{for await(const [nome,h] of d.entries()){const m=NOME.exec(nome);if(m&&+m[2]>+m[1])out.push({at:+m[1],fim:+m[2],sha:m[3]||'',nome,h,d});}})());
      }catch(_){}
      return out.sort((a,b)=>a.at-b.at||b.fim-a.fim);
    })());
    return listas.get(p);
  }
  const acha=(L,x)=>{let m=null;for(const q of L){if(q.at>x)break;if(q.fim>x&&(!m||q.fim>m.fim))m=q;}return m;};
  function perde(L,q){const i=L.indexOf(q);if(i>=0)L.splice(i,1);q.d.removeEntry(q.nome).catch(()=>{});}
  // bytes a..b do pacote, ou null se falta algum
  async function le(p,a,b){
    const L=await lista(p),partes=[];let x=a;
    while(x<b){
      const q=acha(L,x);if(!q)return null;
      const f=Math.min(b,q.fim);let bytes=null;
      try{
        const arq=await prazo(q.h.getFile());
        if(arq.size===q.fim-q.at){
          // o pedaço que traz a própria soma é lido inteiro e conferido
          const de=q.sha?0:x-q.at,ate=q.sha?arq.size:f-q.at,buf=await prazo(arq.slice(de,ate).arrayBuffer());
          if(buf.byteLength===ate-de&&(!q.sha||await soma(buf)===q.sha))bytes=new Uint8Array(buf).subarray(q.sha?x-q.at:0,q.sha?f-q.at:ate-de);
        }
      }catch(_){}
      if(!bytes){perde(L,q);continue;}
      partes.push(bytes);x=f;
    }
    if(partes.length===1)return partes[0];
    const out=new Uint8Array(b-a);let o=0;for(const q of partes){out.set(q,o);o+=q.length;}return out;
  }
  async function tem(p,a,b){const L=await lista(p);let x=a;while(x<b){const q=acha(L,x);if(!q)return false;x=q.fim;}return true;}
  async function estraga(p,a,b){const L=await lista(p);for(const q of L.filter(q=>q.at<b&&q.fim>a))perde(L,q);}
  function desiste(e,gravando){
    if(!guarda)return;guarda=false;cheio=gravando===true&&e?.name==='QuotaExceededError';
    registra('Este projeto não pôde ser guardado neste aparelho ('+(e?.name==='QuotaExceededError'?'não há espaço livre':e?.message||e)+'). Na próxima abertura ele será baixado do Google Drive outra vez.','avisa');
  }
  /* Guarda uma cópia dos bytes sem segurar quem os baixou, a não ser que a gravação fique dois pedaços para trás. */
  async function guardaBytes(p,at,bytes,{conferido=true}={}){
    if(!guarda||!bytes?.byteLength)return;
    preparada=preparada||(async()=>{
      if(!await abreEspaco(k,faltam+FOLGA))throw Object.assign(Error('sem espaço'),{name:'QuotaExceededError'});
      // pede ao navegador para não descartar a cópia sozinho (o Firefox perguntaria à pessoa)
      if(!/firefox/i.test(navigator.userAgent))void navigator.storage.persist?.()?.catch?.(()=>{});
    })();
    try{await prazo(preparada,60000);}catch(e){desiste(e);return;}
    while(guarda&&pendentes.size>=2)await Promise.race(pendentes);
    if(!guarda)return;
    const copia=bytes.slice().buffer,fim=at+bytes.byteLength;
    const t=(async()=>{const sha=conferido?'':'-'+await soma(copia);await grava([e,p],at+'-'+fim+sha,copia);})()
      .catch(e=>desiste(e,true)).finally(()=>pendentes.delete(t));
    pendentes.add(t);
  }
  /* A abertura terminou (ok) ou foi interrompida. Só com tudo guardado os pacotes antigos deixam de valer. */
  async function fim(ok=true){
    try{
      await Promise.allSettled([...pendentes]);
      // sem espaço no meio da gravação, a cópia sai inteira: o que falta ao aparelho é espaço para o próprio GeoMine
      if(cheio||!guarda&&!antes){await apagaMeta(k);marcas.forEach(m=>emUso.delete(m));await limpa();return false;}
      if(ok&&guarda){await prazo(anota(q.pacotes));marcas.forEach(m=>emUso.delete(m));if(antes?.pacotes?.some(p=>!q.pacotes.includes(p)))await limpa();}
      return ok&&guarda;
    }catch(_){return false;}
    finally{marcas.forEach(m=>emUso.delete(m));if(!esperando.size){try{operario?.terminate();}catch(_){}operario=null;}}
  }
  return {le,tem,estraga,guarda:guardaBytes,fim,falta(n){faltam=n;},guardando:()=>guarda};
}
/* Depois de um Salvar em partes: o índice novo passa a valer e o pacote que acabou de subir já fica aqui. */
async function salvou(m,nome,pacote,blob){
  const total=m.blocks.reduce((n,b)=>n+b[3],0),c=await abre({chave:m.folder.id,nome,pacotes:m.packs.map(p=>daPasta(p.id)),total});
  if(!c)return false;
  c.falta(blob?.size||0);
  for(let at=0;blob&&at<blob.size&&c.guardando();at+=PARTE)await c.guarda(daPasta(pacote.id),at,new Uint8Array(await blob.slice(at,at+PARTE).arrayBuffer()));
  return c.fim(true);
}
// há cópia deste projeto (chave = pasta de dados ou arquivo do Drive)? Só para os textos da tela.
async function existe(nome){
  try{const e=await escopo();if(!e||!suportado())return false;const corte=Date.now()-DIAS*864e5;
    return (await metas(META+e+':')).some(m=>m.v.nome===nome&&m.v.usado>=corte);}catch(_){return false;}
}
root.GeoMineProjectCopy={abre,salvou,existe,limpa,daPasta,doArquivo,PARTE,MINIMO,DIAS,mb};
if(typeof document!=='undefined'){
  // a faxina espera a página ficar parada: a abertura do projeto vem primeiro
  const depois=()=>setTimeout(()=>void limpa().catch(()=>{}),30000);
  if(document.readyState==='complete')depois();else root.addEventListener('load',depois,{once:true});
}
})(typeof window==='undefined'?globalThis:window);
