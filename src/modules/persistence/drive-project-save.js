/* Índice .ccmgis no Drive. Os pacotes confirmados são imutáveis para que
   leitores, gravações concorrentes e revisões anteriores possam coexistir. */
(function(root){
'use strict';
const prefix='{"geoMineDrive":1,',ID=/^[\w-]{1,200}$/,HASH=/^[0-9a-f]{64}$/;
const FILES='https://www.googleapis.com/drive/v3/files',UPLOAD='https://www.googleapis.com/upload/drive/v3/files';
const FOLDER='application/vnd.google-apps.folder',MiB=1048576,enc=new TextEncoder();
const arrays=new Set(['layers','rasters','solidos','plates','figures']);
const size=n=>Number.isSafeInteger(n)&&n>=0;
const refOk=p=>p&&ID.test(p.id||'')&&(!p.resourceKey||ID.test(p.resourceKey));
const fail=()=>Error('O índice incremental do projeto está incompleto ou inválido.');
const conflict=()=>Error('O projeto mudou no Google Drive durante a gravação. Reabra a versão atual antes de salvar novamente.');
const ref=p=>({id:p.id,...(p.resourceKey?{resourceKey:p.resourceKey}:{})});
function capture(d){
  const parts=[];let literal='',first=true,stampPart=-1;
  function flush(){if(literal){parts.push(literal);literal='';}}
  function bytes(text){flush();parts.push(new Blob([text]));}
  function body(value,inArray=false){
    const text=JSON.stringify(value)??(inArray?'null':undefined);
    if(text===undefined)throw Error('Não foi possível serializar um item do projeto.');
    if((value===null||typeof value!=='object')&&text.length<=128){literal+=text;return;}
    bytes(text);
  }
  // Style and labels have their own bytes. An opacity edit cannot send any
  // feature coordinates, raster cells or triangulations from the same layer.
  function item(value,key){
    if(!value||typeof value!=='object'||Array.isArray(value)){body(value,true);return;}
    const heavy=key==='layers'?['features','tinSurface','cavaDesign']:key==='rasters'?['d','tin']:['mesh'];
    const metadata=Object.fromEntries(Object.entries(value).filter(([k])=>!heavy.includes(k)));
    const head=JSON.stringify(metadata).slice(1,-1);literal+='{';
    if(head)bytes(head);
    let comma=!!head;
    for(const field of heavy)if(value[field]!==undefined){
      literal+=(comma?',':'')+JSON.stringify(field)+':';body(value[field]);comma=true;
    }
    literal+='}';
  }
  literal='{';
  for(const [key,value] of Object.entries(d)){
    if(value===undefined||typeof value==='function'||typeof value==='symbol')continue;
    literal+=(first?'':',')+JSON.stringify(key)+':';first=false;
    if(arrays.has(key)&&Array.isArray(value)){
      literal+='[';
      for(let i=0;i<value.length;i++){if(i)literal+=',';item(value[i],key);}
      literal+=']';
    }else if(key==='savedAt'&&typeof value==='string'){
      flush();stampPart=parts.length;parts.push(JSON.stringify(value));
    }else body(value);
  }
  parts.push(literal+'}');
  return {parts,stampPart,projectId:d.projectId??null,projectFileBranch:d.projectFileBranch||null,blob:new Blob(parts,{type:'application/octet-stream'})};
}
// Content-defined boundaries re-synchronize after insertions in large vector
// layers or encoded rasters. SHA-256 identifies and verifies the actual bytes.
const gear=new Uint32Array(256);
let seed=0x45d9f3b;
for(let i=0;i<256;i++){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;gear[i]=seed>>>0;}
const minBlock=64*1024,maxBlock=512*1024;
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
async function digest(blob){return hex(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()));}
async function* blocks(blob){
  if(blob.size<=maxBlock){yield blob;return;}
  let start=0,h=0;
  for(let base=0;base<blob.size;base+=2*MiB){
    const buf=new Uint8Array(await blob.slice(base,base+2*MiB).arrayBuffer());
    for(let i=0;i<buf.length;i++){
      const end=base+i+1,len=end-start;
      h=((h<<1)+gear[buf[i]])>>>0;
      if(len>=minBlock&&((h&0x1ffff)===0||len>=maxBlock)){yield blob.slice(start,end);start=end;h=0;}
    }
  }
  if(start<blob.size)yield blob.slice(start);
}
async function inspect(snapshot,check){
  const order=[],unique=new Map();let count=0,stamp=-1;
  for(const [i,part] of snapshot.parts.entries()){
    if(i===snapshot.stampPart)stamp=order.length;
    check();
    if(typeof part==='string'){order.push(part);continue;}
    for await(const blob of blocks(part)){
      const hash=await digest(blob);
      if(!unique.has(hash))unique.set(hash,{blob,index:unique.size,hash});
      order.push(unique.get(hash).index);
      if((++count%32)===0){await new Promise(resolve=>setTimeout(resolve,0));check();}
    }
  }
  return {order,unique,stamp};
}
function validate(m){
  if(m?.geoMineDrive!==1||(m.projectId!==null&&typeof m.projectId!=='string')||!refOk(m.folder)||!size(m.bytes)||
     !Array.isArray(m.packs)||!Array.isArray(m.blocks)||!Array.isArray(m.order))throw fail();
  for(const p of m.packs)if(!refOk(p)||!size(p.bytes)||p.bytes===0)throw fail();
  for(const v of m.blocks){
    if(!Array.isArray(v)||v.length!==4)throw fail();
    const [hash,p,at,n]=v;
    if(!HASH.test(hash)||!size(p)||!m.packs[p]||!size(at)||!size(n)||!n||n>maxBlock||at+n>m.packs[p].bytes)throw fail();
  }
  let total=0;const used=new Set();
  for(const code of m.order){
    if(typeof code==='string')total+=enc.encode(code).length;
    else if(size(code)&&m.blocks[code]){total+=m.blocks[code][3];used.add(code);}
    else throw fail();
    if(total>m.bytes)throw fail();
  }
  if(total!==m.bytes||used.size!==m.blocks.length)throw fail();
  return m;
}
function headers(token,p,extra={}){
  const h={Authorization:'Bearer '+token,...extra};
  if(p?.resourceKey&&refOk(p))h['X-Goog-Drive-Resource-Keys']=p.id+'/'+p.resourceKey;
  return h;
}
async function req(token,p,params,options={}){
  const url=FILES+(p?'/'+encodeURIComponent(p.id):'')+'?'+new URLSearchParams({supportsAllDrives:'true',...params});
  return fetch(url,{...options,headers:headers(token,p,options.headers),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
}
async function must(r){
  if(r.status===412||r.status===409)throw conflict();
  if(!r.ok)throw Error('O Drive não confirmou a operação (HTTP '+r.status+'). Confira a conexão e o acesso à pasta de dados.');
  return r;
}
const fields='id,name,size,modifiedTime,version,resourceKey,parents,trashed,appProperties,shared,permissionIds,driveId,hasAugmentedPermissions,inheritedPermissionsDisabled,capabilities(canAddChildren)';
async function info(token,p,signal){
  const r=await req(token,p,{fields},{signal});
  if(r.status===404)return null;
  await must(r);
  const f=await r.json();
  if(f.trashed)return null;
  if(f.id!==p.id&&p.id!=='root')throw fail();
  return {...f,resourceKey:f.resourceKey||p.resourceKey||'',tag:r.headers.get('ETag')||''};
}
async function previous(token,target,signal){
  // A large legacy project needs only a tiny prefix to recognize its format.
  const range=await req(token,target,{alt:'media'},{signal,headers:{Range:'bytes=0-63'}});
  await must(range);
  const stream=range.body?.getReader();let head='';
  if(stream){
    const decoder=new TextDecoder();
    try{while(head.length<prefix.length){const x=await stream.read();if(x.done)break;head+=decoder.decode(x.value.subarray(0,64),{stream:true});}}
    finally{await stream.cancel().catch(()=>{});}
  }else head=await range.text();
  if(!head.startsWith(prefix))return null;
  return validate(await (await must(await req(token,target,{alt:'media'},{signal}))).json());
}
async function newFolder(token,plan,parent,signal){
  const r=await must(await req(token,null,{fields:'id,resourceKey'},{method:'POST',signal,
    headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Dados — '+plan.name,mimeType:FOLDER,
      parents:[parent.id],appProperties:{geoMineParts:'1'}})}));
  const f=await r.json();if(!refOk(f))throw fail();return ref(f);
}
function sameAccess(a,b,parent){
  if(a.driveId||b.driveId){
    if(a.driveId!==b.driveId)return false;
    // shared is absent in Shared Drives. Only reuse sibling packages when
    // both inherit the common folder, or Drive explicitly lists equal access.
    const inherited=f=>f.hasAugmentedPermissions===false&&f.inheritedPermissionsDisabled!==true;
    if(inherited(a)&&(b.id===parent.id||inherited(b)))return true;
    if(a.hasAugmentedPermissions||a.inheritedPermissionsDisabled||
       b.id!==parent.id&&(b.hasAugmentedPermissions||b.inheritedPermissionsDisabled))return false;
  }else if(!a.shared&&!b.shared&&!a.inheritedPermissionsDisabled&&!b.inheritedPermissionsDisabled)return true;
  const ids=f=>[...(f.permissionIds||[])].sort().join(',');
  return !!ids(a)&&ids(a)===ids(b);
}
async function loadBlob(m,signal,onProgress,nome){
  validate(m);
  const provider=root.GeoMineCloudProvider,owner=provider?.user?.uid;
  if(!provider?.driveAccess)throw Error('Conecte a conta do Google Drive que tem acesso à pasta de dados deste projeto.');
  const token=await provider.driveAccess(false);
  const check=()=>{if(signal?.aborted||provider.user?.uid!==owner)throw new DOMException('Abertura cancelada','AbortError');};
  const started=performance.now(),values=new Array(m.blocks.length),groups=m.packs.map(()=>[]);
  m.blocks.forEach(([hash,p,at,n],i)=>groups[p].push({hash,at,n,i}));
  let loaded=0,doAparelho=0;
  const total=m.blocks.reduce((n,b)=>n+b[3],0),copia=await copiaDe(m,total,nome);let inteira=false;
  try{
  if(copia){let n=0;for(const b of m.blocks)if(!await copia.tem(copia.pacote(b[1]),b[2],b[2]+b[3]))n+=b[3];copia.falta(n);}
  for(let p=0;p<groups.length;p++){
    const group=groups[p].sort((a,b)=>a.at-b.at);if(!group.length)continue;
    check();
    const pack=m.packs[p],conferePacote=async()=>{
      const meta=await info(token,pack,signal);conferePacote.feito=true;
      if(meta?.appProperties?.geoMinePack!=='1'||!meta.parents?.includes(m.folder.id)||Number(meta.size)!==pack.bytes)
        throw Error('Falta um pacote na pasta de dados do projeto. Restaure o pacote no Drive ou abra uma cópia completa.');
    };
    let entire=null;
    for(let j=0;j<group.length;){
      const start=group[j].at;let end=start,k=j;
      while(k<group.length&&group[k].at===end&&end-start<8*MiB){end+=group[k].n;k++;}
      let blob=entire,local=null;
      if(!blob&&copia){
        local=await copia.le(copia.pacote(p),start,end);
        // um bloco que não confere não vale a cópia: a faixa inteira vem do Drive
        if(local)for(let x=j;x<k;x++)if(hex(await crypto.subtle.digest('SHA-256',local.subarray(group[x].at-start,group[x].at-start+group[x].n)))!==group[x].hash){
          await copia.estraga(copia.pacote(p),start,end);local=null;break;}
        if(local)blob=new Blob([local]);
      }
      if(!blob){
        if(!conferePacote.feito)await conferePacote();
        const response=await must(await req(token,pack,{alt:'media'},{signal,headers:{Range:'bytes='+start+'-'+(end-1)}}));
        blob=await response.blob();
        if(response.status===200&&blob.size===pack.bytes)entire=blob;
        else if(response.status!==206||blob.size!==end-start)throw fail();
      }
      const de=j;
      for(;j<k;j++){
        check();
        const v=group[j],a=entire?v.at:v.at-start,part=blob.slice(a,a+v.n);
        if(!local&&await digest(part)!==v.hash)throw Error('Um bloco no Drive tem conteúdo diferente do que foi salvo. Confira a pasta de dados ou restaure uma versão anterior.');
        values[v.i]=part;loaded+=part.size;
      }
      if(local)doAparelho+=end-start;
      else if(copia&&j>de)await copia.guarda(copia.pacote(p),start,new Uint8Array(await (entire?entire.slice(start,end):blob).arrayBuffer()));
      onProgress?.({loaded,total,local:doAparelho,elapsedMs:performance.now()-started,phase:'download'});
    }
  }
  inteira=true;
  }finally{void copia?.fim(inteira);}
  check();return new Blob(m.order.map(x=>typeof x==='string'?x:values[x]),{type:'application/octet-stream'});
}
/* Os bytes do projeto na ordem do índice, com cada bloco conferido, sem guardar o que já foi entregue. Faixas seguidas do
   mesmo pacote saem num pedido só (até 8 MiB) e as duas próximas já vêm baixando. Um bloco repetido no projeto (áreas sem
   dado, superfícies iguais) baixa uma vez e fica guardado até o último uso. */
async function* stream(m,signal,onProgress,nome){
  validate(m);
  const provider=root.GeoMineCloudProvider,owner=provider?.user?.uid;
  if(!provider?.driveAccess)throw Error('Conecte a conta do Google Drive que tem acesso à pasta de dados deste projeto.');
  const token=await provider.driveAccess(false),started=performance.now(),enc=new TextEncoder();
  const check=()=>{if(signal?.aborted||provider.user?.uid!==owner)throw new DOMException('Abertura cancelada','AbortError');};
  const total=m.blocks.reduce((n,b)=>n+b[3],0),faixas=faixasDe(m),inteiros=new Map(),filas=[],usos=new Uint32Array(m.blocks.length),repetidos=new Map();let loaded=0,proxima=0,doAparelho=0,inteira=false;
  // o que já está guardado neste aparelho não é baixado de novo (project-local-copy.js)
  const copia=await copiaDe(m,total,nome),locais=new Set();
  try{
  if(copia)for(const f of faixas)if(await copia.tem(copia.pacote(f.p),f.at,f.fim))locais.add(f);
  copia?.falta(faixas.reduce((n,f)=>n+(locais.has(f)?0:f.fim-f.at),0));
  const conferidos=new Map();
  const conferePacote=p=>{if(!conferidos.has(p))conferidos.set(p,(async()=>{
    check();const meta=await info(token,m.packs[p],signal);
    if(meta?.appProperties?.geoMinePack!=='1'||!meta.parents?.includes(m.folder.id)||Number(meta.size)!==m.packs[p].bytes)
      throw Error('Falta um pacote na pasta de dados do projeto. Restaure o pacote no Drive ou abra uma cópia completa.');
  })());return conferidos.get(p);};
  // um pacote que falte aparece antes de baixar qualquer parte
  for(const p of new Set(faixas.filter(f=>!locais.has(f)).map(f=>f.p)))await conferePacote(p);
  async function busca(f){
    if(locais.has(f)){const q=await copia.le(copia.pacote(f.p),f.at,f.fim).catch(()=>null);if(q)return q;locais.delete(f);}
    await conferePacote(f.p);
    const q=await baixa(f);await copia?.guarda(copia.pacote(f.p),f.at,q);return q;
  }
  async function baixa(f){
    const pack=m.packs[f.p];let inteiro=inteiros.get(f.p);
    if(!inteiro){
      const r=await must(await req(token,pack,{alt:'media'},{signal,headers:{Range:'bytes='+f.at+'-'+(f.fim-1)}}));
      if(r.status===200){inteiro=await r.blob();if(inteiro.size!==pack.bytes)throw fail();inteiros.set(f.p,inteiro);}
      else{const a=r.status===206?await r.arrayBuffer():null;if(a?.byteLength!==f.fim-f.at)throw fail();return new Uint8Array(a);}
    }
    return new Uint8Array(await inteiro.slice(f.at,f.fim).arrayBuffer());
  }
  for(const x of m.order)if(typeof x!=='string')usos[x]++;
  let bytes=null,atual=null,k=0;
  for(const x of m.order){
    if(typeof x==='string'){if(x)yield enc.encode(x);continue;}
    const guardado=repetidos.get(x);usos[x]--;
    if(guardado){if(!usos[x])repetidos.delete(x);yield guardado;continue;}
    if(!atual||k===atual.itens.length){
      while(filas.length<3&&proxima<faixas.length){const q=busca(faixas[proxima++]);q.catch(()=>{});filas.push(q);}
      atual=faixas[proxima-filas.length];bytes=await filas.shift();k=0;check();
    }
    const [hash,,at,n]=m.blocks[x];let parte=bytes.subarray(at-atual.at,at-atual.at+n);
    const confere=async()=>hex(await crypto.subtle.digest('SHA-256',parte))===hash;
    if(!await confere()){
      // a cópia do aparelho estragou: sai, e a faixa vem do Drive
      if(locais.has(atual)){locais.delete(atual);await copia.estraga(copia.pacote(atual.p),atual.at,atual.fim);bytes=await busca(atual);parte=bytes.subarray(at-atual.at,at-atual.at+n);}
      else copia&&void copia.estraga(copia.pacote(atual.p),atual.at,atual.fim);
      if(!await confere())throw Error('Um bloco no Drive tem conteúdo diferente do que foi salvo. Confira a pasta de dados ou restaure uma versão anterior.');
    }
    k++;if(usos[x])repetidos.set(x,parte.slice());
    check();loaded+=n;if(locais.has(atual))doAparelho+=n;onProgress?.({loaded,total,local:doAparelho,elapsedMs:performance.now()-started,phase:'download'});
    yield parte;
  }
  check();inteira=true;
  }finally{void copia?.fim(inteira);}
}
async function copiaDe(m,total,nome){
  const L=root.GeoMineProjectCopy;if(!L)return null;
  try{const c=await L.abre({chave:m.folder.id,nome,pacotes:m.packs.map(p=>L.daPasta(p.id)),total});
    return c&&{...c,pacote:p=>L.daPasta(m.packs[p].id)};}catch(_){return null;}
}
function faixasDe(m){
  const out=[],vistos=new Set();let f=null;
  for(const x of m.order){
    if(typeof x==='string'||vistos.has(x))continue;
    vistos.add(x);
    const [,p,at,n]=m.blocks[x];
    if(!f||f.p!==p||f.fim!==at||at+n-f.at>8*MiB)out.push(f={p,at,fim:at,itens:[]});
    f.itens.push(x);f.fim+=n;
  }
  return out;
}
/* Projeto da pasta de dados já interpretado. Depois de muitos salvamentos os blocos podem estar espalhados: se a leitura em
   ordem pedisse faixas demais, baixa pacote a pacote (loadBlob) e interpreta por partes do mesmo jeito. */
async function loadProject(m,signal,onProgress,nome){
  validate(m);const partes=root.GeoMineProjectStream;
  if(!partes)return JSON.parse(await (await loadBlob(m,signal,onProgress,nome)).text());
  const total=m.blocks.reduce((n,b)=>n+b[3],0),emOrdem=faixasDe(m).length<=40+3*Math.ceil(total/(8*MiB));
  return partes.parse(emOrdem?stream(m,signal,onProgress,nome):await loadBlob(m,signal,onProgress,nome),{signal});
}
async function commit(plan,snapshot,send,onProgress,check,phase){
  const provider=root.GeoMineCloudProvider,owner=provider.user?.uid;
  const token=await provider.driveAccess(false,{write:true});
  const guard=()=>{check();if(provider.user?.uid!==owner)throw Error('A conta do Drive mudou durante a gravação.');};
  guard();
  const target=plan.mode==='update'?await info(token,plan.target):null;
  if(plan.mode==='update'&&(!target||String(target.version)!==String(plan.target.version)))throw conflict();
  const old=target?await previous(token,target):null;
  const parentId=target?.parents?.[0]||plan.folder?.id;
  const parent=parentId?await info(token,{id:parentId}):null;
  const sameProject=!!old&&old.projectId===snapshot.projectId;
  let dir=sameProject?await info(token,old.folder):null;
  if(dir&&(!dir.parents?.includes(parent?.id)||dir.appProperties?.geoMineParts!=='1'))dir=null;
  // An individually shared file can have different readers from its parent.
  // Preserve its existing access with a self-contained file. Never copy ACLs.
  if(!parent||parent.capabilities?.canAddChildren===false&&!dir||target&&!sameAccess(target,dir||parent,parent)){
    guard();const saved=await send(token,plan,snapshot.blob,onProgress,undefined,'Tente salvar novamente.');
    return {...saved,stats:{...saved.stats,uploaded:snapshot.blob.size,full:true}};
  }
  phase?.('Comparando as alterações do projeto…');
  const {order,unique,stamp:time}=await inspect(snapshot,guard);
  const entries=[...unique.values()],packs=[],packIds=new Map(),records=new Array(entries.length);
  const prior=new Map(),used=new Set();
  if(dir&&sameProject){
    for(const [hash,p,at,n] of old.blocks)if(unique.get(hash)?.blob.size===n){prior.set(hash,[p,at,n]);used.add(p);}
  }
  const available=new Set();
  for(const p of used){
    guard();const pack=old.packs[p],f=await info(token,pack);
    if(f?.parents?.includes(dir.id)&&f.appProperties?.geoMinePack==='1'&&Number(f.size)===pack.bytes&&String(f.version)===pack.version)available.add(p);
  }
  const fresh=[];let payload=0;
  for(const node of entries){
    const oldRef=prior.get(node.hash);
    if(oldRef&&available.has(oldRef[0])){
      const [p,at,n]=oldRef;
      if(!packIds.has(p)){packIds.set(p,packs.length);packs.push(old.packs[p]);}
      records[node.index]=[node.hash,packIds.get(p),at,n];
    }else{fresh.push(node);payload+=node.blob.size;}
  }
  guard();
  if(!fresh.length&&dir&&sameProject&&old.order.length===order.length&&order.every((item,i)=>{
    const prev=old.order[i];
    if(typeof item==='number')return typeof prev==='number'&&old.blocks[prev][0]===entries[item].hash;
    return item===prev||i===time&&i===old.time&&typeof prev==='string';
  })){
    const now=await info(token,target);guard();
    if(!now||String(now.version)!==String(target.version))throw conflict();
    return {...plan.target,kind:'drive',stats:{uploaded:0,reused:entries.length,changed:0,indexBytes:0}};
  }
  const folder=dir?ref(dir):await newFolder(token,plan,parent);
  let staged=null,headAttempted=false;
  try{
  const newIndex=packs.length,stamp=crypto.randomUUID();
  let network=0,stats={partes:0,retomadas:0},packet=null;
  if(fresh.length){
    let at=0;
    packet=new Blob(fresh.map(node=>{
      records[node.index]=[node.hash,newIndex,at,node.blob.size];at+=node.blob.size;return node.blob;
    }));
    phase?.('Enviando blocos alterados ao Google Drive…');
    const pack=await send(token,{mode:'create',name:stamp+'.gmpart',folder,appProperties:{geoMinePack:'1'}},packet,onProgress,undefined,'Tente salvar novamente.');
    staged=pack;
    if(pack.size!==payload||!refOk(pack)||!pack.version)throw fail();
    packs.push({...ref(pack),bytes:pack.size,version:pack.version});network=payload;stats=pack.stats;
  }
  guard();
  const manifest={geoMineDrive:1,projectId:snapshot.projectId,projectFileBranch:snapshot.projectFileBranch||null,folder,bytes:snapshot.blob.size,packs,blocks:records,order,time,commit:stamp};
  validate(manifest);
  const index=new Blob([JSON.stringify(manifest)],{type:'application/octet-stream'});
  phase?.('Confirmando o índice do projeto no Google Drive…');
  let saved;
  if(target){
    const now=await info(token,target);guard();
    if(!now||String(now.version)!==String(target.version))throw conflict();
    const url=UPLOAD+'/'+encodeURIComponent(target.id)+'?'+new URLSearchParams({uploadType:'media',supportsAllDrives:'true',fields});
    let f;headAttempted=true;
    try{
      const res=await fetch(url,{method:'PATCH',headers:headers(token,target,{'Content-Type':'application/octet-stream',...(now.tag?{'If-Match':now.tag}:{})}),
        body:index,credentials:'omit',referrerPolicy:'no-referrer'});
      if([400,401,403,404,409,412].includes(res.status))headAttempted=false;
      await must(res);f=await res.json();
    }catch(error){
      if(!headAttempted)throw error;
      // A lost acknowledgement can follow a successful atomic replacement.
      const probe=await info(token,target),head=probe&&await previous(token,probe);
      if(head?.commit!==stamp)throw error;
      f=probe;
    }
    saved={...ref(f),version:String(f.version),size:Number(f.size),name:f.name,parent:f.parents?.[0],lastModified:Date.parse(f.modifiedTime)||0};
  }else{
    headAttempted=true;saved=await send(token,plan,index,null,undefined,'Tente salvar novamente.');
  }
  if(!refOk(saved)||saved.size!==index.size)throw Error('O Drive não confirmou o índice completo do projeto.');
  // a cópia deste aparelho acompanha o que acabou de ser salvo, sem segurar o Salvar
  void Promise.resolve().then(()=>root.GeoMineProjectCopy?.salvou(manifest,saved.name,packs.at(-1),packet)).catch(()=>{});
  return {...saved,kind:'drive',stats:{...stats,uploaded:network+index.size,changed:fresh.length,reused:entries.length-fresh.length,indexBytes:index.size}};
  }catch(error){
    // Never remove a package that an acknowledged or ambiguous commit may use.
    const orphan=!dir?folder:staged;
    if(!headAttempted&&refOk(orphan))await req(token,orphan,{fields:'id'},{method:'PATCH',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({trashed:true})}).catch(()=>{});
    throw error;
  }
}
root.GeoMineDriveParts={prefix,capture,commit,loadBlob,loadProject,stream,validate};
})(window);

/* SALVAR O PROJETO DIRETO NO GOOGLE DRIVE
   No iPad (e em qualquer navegador sem seletor de arquivos para escrita) o
   site não consegue regravar um arquivo escolhido pelo seletor do aparelho.
   O usuário definiu (14/11/2026): Salvar grava sozinho EM CIMA do arquivo que
   estava aberto, sem download; Salvar Como mostra todas as pastas do Drive.

   - prepare() roda dentro do toque em Salvar: pede a autorização de gravação
     (janela do Google, quando a anterior venceu), acha o arquivo original e
     confere conflitos. Devolve o plano da gravação.
   - commit() envia o arquivo em partes (upload retomável), com andamento e
     nova tentativa em falha de rede, e confere o tamanho gravado.
   O arquivo original é achado pelo vínculo da aba (projeto aberto pelo Drive)
   ou, para projeto aberto pelo seletor do aparelho, pelo nome e pelo projectId
   gravado no começo do arquivo. O Drive guarda as versões anteriores de cada
   arquivo regravado (Gerenciar versões).

   EXPORTAÇÕES (22/11/2026: "quando vou salvar um projeto ele abre outra
   janela", com o print da prancha em PDF no iPad). Sem seletor de arquivos
   para escrita, toda exportação virava download e o Chrome do iPad abria a
   barra "Salvar…" e a caixa "Salvar em…" (Arquivos / Drive), para o arquivo
   ainda cair fora da pasta do projeto. saveExport() grava o arquivo exportado
   direto na pasta do projeto no Drive, sem janela do navegador:
   - a pasta é a do arquivo do projeto vinculado ao Drive (aberto pelo Drive ou
     já salvo nele). Projeto ainda sem vínculo com o Drive segue pelo caminho
     do navegador, como antes, e não pede autorização do Google à toa;
   - exportar de novo com o mesmo nome regrava o arquivo que o próprio GeoMine
     criou para ESTE projeto (marcas appProperties.geomineExport e
     geomineProject; o Drive guarda as versões). Um arquivo de mesmo nome que
     veio de outro lugar, ou de outro projeto, nunca é trocado: o novo sai com
     " (2)", " (3)"…;
   - a autorização é a mesma do Salvar. Se ela venceu e o toque já passou (a
     geração do PDF demora mais que o toque vale), o navegador bloquearia a
     janela do Google: uma caixa pede um toque para renovar. prepareExport()
     deixa quem exporta pedir a autorização antes, ainda dentro do toque. */
(function(root){
'use strict';if(root.GeoMineDriveSave)return;
const FILES='https://www.googleapis.com/drive/v3/files',UPLOAD='https://www.googleapis.com/upload/drive/v3/files',
  ID=/^[\w-]{1,200}$/,CHUNK=8*1048576,FIELDS='id,name,version,modifiedTime,size,resourceKey,parents,driveId,trashed,capabilities(canEdit,canModifyContent)',
  PROJECT=/\.(ccmgis|alagis|geocampo)$/i;
const provider=()=>root.GeoMineCloudProvider||null;
const abort=()=>new DOMException('Salvamento cancelado','AbortError');
function available(){const p=provider();return !!(p&&typeof p.driveAccess==='function'&&p.drivePickerConfig?.key&&root.GeoMineDriveProject);}
const quote=text=>String(text).replace(/\\/g,'\\\\').replace(/'/g,"\\'");
const when=t=>{try{return new Date(t).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});}catch(_){return '';}};
const megas=b=>(b/1048576).toFixed(b<10485760?1:0)+' MB';
async function failure(response,what,leitura=false){
  if(leitura){
    if(response.status===401){
      provider()?.clearDriveAccess?.();
      return Object.assign(Error('Toque em Baixar PNG para reconectar ao Drive.'),{code:'drive/authorization-needed'});
    }
    if(response.status===403)return Error('Esta conta não tem acesso de leitura ao PNG do projeto.');
    return Error('O Google Drive não concluiu a leitura (HTTP '+response.status+').');
  }
  let detail='';try{detail=(await response.json())?.error?.message||'';}catch(_){}
  if(response.status===401){provider()?.clearDriveAccess?.();return Error('A autorização do Google Drive venceu. Toque em Salvar de novo.');}
  if(response.status===403)return Error(/storage|quota/i.test(detail)?'O Google Drive está sem espaço para gravar o projeto.':
    'O Google Drive recusou a gravação: sua conta não tem permissão de edição '+what+'.');
  if(response.status===404)return Error('O arquivo não está mais disponível no Google Drive para esta conta.');
  return Error('O Google Drive não concluiu a operação (HTTP '+response.status+(detail?': '+detail.slice(0,140):'')+').');
}
function headers(token,file,extra){
  const h={Authorization:'Bearer '+token,...(extra||{})};
  if(file?.id&&file.resourceKey&&/^[\w-]+$/.test(file.resourceKey))h['X-Goog-Drive-Resource-Keys']=file.id+'/'+file.resourceKey;
  return h;
}
const normal=f=>({kind:'drive',id:f.id,resourceKey:f.resourceKey||'',name:f.name,version:String(f.version||''),
  lastModified:Date.parse(f.modifiedTime)||0,size:Number(f.size)||0,parent:f.parents?.[0]||'',
  driveId:f.driveId||'',editable:f.capabilities?.canModifyContent!==false&&f.capabilities?.canEdit!==false,
  exported:f.appProperties?.geomineExport==='1',exportedProject:String(f.appProperties?.geomineProject||'')});
async function metadata(token,file,signal,leitura=false){
  const url=new URL(FILES+'/'+encodeURIComponent(file.id));url.search=new URLSearchParams({fields:FIELDS,supportsAllDrives:'true'});
  const r=await fetch(url,{headers:headers(token,file),signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
  if(r.status===404)return null;
  if(!r.ok)throw await failure(r,'neste arquivo',leitura);
  const f=await r.json();return f.trashed?null:normal(f);
}
async function list(token,q,signal,size=25,fields=FIELDS,corpus){
  const url=new URL(FILES);
  url.search=new URLSearchParams({q,orderBy:'modifiedTime desc',pageSize:String(size),
    fields:'nextPageToken,incompleteSearch,files('+fields+')',supportsAllDrives:'true',includeItemsFromAllDrives:'true',
    ...(corpus||{corpora:'allDrives'})});
  const files=[];
  for(;;){
    const r=await fetch(url,{headers:headers(token),signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
    if(!r.ok)throw await failure(r,'nesta pasta',!!corpus);
    const page=await r.json();
    if(corpus&&page.incompleteSearch)throw Error('A busca no Drive ficou incompleta. Tente novamente ou escolha o PNG exportado.');
    files.push(...(page.files||[]).filter(f=>f&&ID.test(f.id||'')&&!f.trashed).map(normal));
    if(!corpus||!page.nextPageToken)return files;
    url.searchParams.set('pageToken',page.nextPageToken);
  }
}

// Lê só o começo do arquivo, onde fica o projectId.
async function projectFileIdentity(token,file,signal){
  const url=new URL(FILES+'/'+encodeURIComponent(file.id));url.search=new URLSearchParams({alt:'media',supportsAllDrives:'true'});
  const r=await fetch(url,{headers:headers(token,file,{Range:'bytes=0-4095'}),signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
  if(!r.ok)return null;
  const reader=r.body?.getReader?.();let text='';
  if(!reader)text=(await r.text()).slice(0,4096);
  else{const decoder=new TextDecoder();let size=0;
    try{while(size<4096){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;text+=decoder.decode(part.value,{stream:true});}}
    finally{try{await reader.cancel();}catch(_){}}}
  return projectFileHeader(text);
}
async function folderName(token,id,signal){
  if(!ID.test(id||''))return '';
  try{const url=new URL(FILES+'/'+encodeURIComponent(id));url.search=new URLSearchParams({fields:'name',supportsAllDrives:'true'});
    const r=await fetch(url,{headers:headers(token),signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
    return r.ok?String((await r.json()).name||''):'';}catch(_){return '';}
}
/* Acha no Drive o arquivo que a pessoa abriu pelo seletor do aparelho: mesmo
   nome e mesmo projectId. Vários iguais (cópias em outras pastas): vale o de
   mesmo tamanho do arquivo aberto; persistindo a dúvida, a pessoa escolhe. */
async function locate(token,hint,signal){
  const name=String(hint.name||'');if(!name||!hint.projectId)return {found:[]};
  const same=[];
  for(const file of await list(token,"name = '"+quote(name)+"' and trashed = false",signal)){
    const fileId=await projectFileIdentity(token,file,signal);
    if(fileId?.project===hint.projectId&&fileId.branch===(hint.branch||null))same.push(file);
    if(same.length>=8)break;
  }
  if(same.length<=1)return {found:same};
  const exact=hint.size>0?same.filter(f=>f.size===hint.size):[];
  return exact.length===1?{found:exact}:{found:same,ambiguous:true};
}
function choose(token,files,signal){
  return new Promise(async(resolve,reject)=>{
    const names=await Promise.all(files.map(f=>folderName(token,f.parent,signal)));
    const box=document.createElement('dialog');box.id='gmDriveSaveChoose';box.setAttribute('aria-label','Qual arquivo regravar');
    box.style.cssText='max-width:min(460px,92vw);padding:16px;background:var(--panel);color:var(--ink);border:1px solid var(--line);border-radius:10px';
    const title=document.createElement('strong'),text=document.createElement('p'),listBox=document.createElement('div'),cancel=document.createElement('button');
    title.textContent='Há mais de uma cópia deste projeto no Drive';
    text.textContent='Escolha em qual delas o Salvar deve gravar. A escolha fica guardada para os próximos salvamentos.';
    text.style.cssText='margin:8px 0 10px;font-size:12px;color:var(--ink-dim)';
    listBox.style.cssText='display:flex;flex-direction:column;gap:6px;margin-bottom:10px';
    let done=false;const finish=value=>{if(done)return;done=true;box.close();value?resolve(value):reject(abort());};
    files.forEach((f,i)=>{const b=document.createElement('button');b.type='button';b.className='tbtn';b.style.cssText='justify-content:flex-start;text-align:left;height:auto;padding:6px 10px;white-space:normal';
      b.textContent='Pasta “'+(names[i]||'sem nome')+'” · alterado em '+when(f.lastModified)+' · '+megas(f.size);b.onclick=()=>finish(f);listBox.append(b);});
    cancel.type='button';cancel.className='tbtn';cancel.textContent='Cancelar';cancel.onclick=()=>finish(null);
    box.append(title,text,listBox,cancel);box.addEventListener('close',()=>{box.remove();if(!done){done=true;reject(abort());}},{once:true});
    document.body.append(box);try{box.showModal();}catch(_){box.setAttribute('open','');}
  });
}
function binding(projectId){
  try{const record=root.GeoMineProjectTabSession?.state?.().record;return record&&record.projectId===projectId?record:null;}catch(_){return null;}
}
/* Salvar Como: a janela do GeoMine (drive-folder-browser.js) abre na pasta do
   projeto, navega pelas pastas do Drive e pede o nome no mesmo lugar. */
async function planSaveAs(token,name,signal,locateFolder,copyOnly=false){
  const existingFile=async(folder,filename)=>(await list(token,"name = '"+quote(filename)+"' and '"+quote(folder.id)+"' in parents and trashed = false",signal,5))[0];
  const picked=await root.GeoMineDriveFolderBrowser.open({
    name:copyOnly?name.replace(PROJECT,'')+' - cópia.ccmgis':name,
    locate:locateFolder,fallbackFolder:root.GeoMineDriveProject.lastFolder?.()||'',
    copyOnly,existingFile:copyOnly?existingFile:null
  });
  const folder=picked.folder,chosen=picked.name;
  if(copyOnly)return {mode:'create',folder,name:chosen};
  const existing=await existingFile(folder,chosen);
  if(existing){
    if(!confirm('Já existe “'+chosen+'” na pasta “'+folder.name+'”. Gravar por cima dele?'))throw abort();
    if(!existing.editable)throw Error('Sua conta não tem permissão para alterar “'+chosen+'” nessa pasta.');
    return {mode:'update',target:existing,name:chosen,folder};
  }
  return {mode:'create',folder,name:chosen};
}
async function prepare(options){
  const p=provider();if(!available())throw Error('A gravação no Google Drive precisa do login no site oficial do GeoMine.');
  const token=await p.driveAccess(true,{write:true}),signal=options.signal,projectId=options.projectId||null;
  const record=binding(projectId),drive=root.GeoMineDriveProject;
  /* Pasta do projeto, para a janela do Salvar Como começar nela: a do arquivo
     vinculado ou, para projeto aberto pelo seletor do aparelho, a do original
     achado pelo nome e pelo projectId. */
  const projectFolder=async()=>{
    if(drive.isSource(record?.source))return (await metadata(token,record.source,signal))?.parent||'';
    if(!record)return '';
    const r=await locate(token,{name:record.name||options.name,projectId,branch:options.branch,size:Number(record.source?.size)||0},signal);
    return r.found[0]?.parent||'';
  };
  if(options.saveAs===true)return planSaveAs(token,options.name,signal,projectFolder,options.copyOnly===true);
  /* Projeto novo, que nunca veio de um arquivo. Se a pasta de trabalho foi escolhida no Google
     Drive ao criar o projeto (janela Novo projeto, 01/12/2026), o primeiro Salvar grava nela sem
     perguntar de novo; só pergunta se já houver um arquivo com o mesmo nome. Sem pasta escolhida,
     ou se ela não existir mais, a pessoa indica onde gravar. */
  if(!record){
    const alvo=options.newProjectFolder;
    if(alvo&&ID.test(alvo.id||'')){
      try{
        const existing=(await list(token,"name = '"+quote(options.name)+"' and '"+alvo.id+"' in parents and trashed = false",signal,5))[0];
        if(!existing)return {mode:'create',folder:{id:alvo.id,name:alvo.name||''},name:options.name};
      }catch(error){if(error&&error.name==='AbortError')throw error;}
      return planSaveAs(token,options.name,signal,async()=>alvo.id);
    }
    return planSaveAs(token,options.name,signal,null);
  }
  let target=null,base=0;
  if(drive.isSource(record?.source)){
    target=await metadata(token,record.source,signal);
    base=Number(record.source.lastModified)||0;
  }
  if(!target){
    const hint={name:record?.name||options.name,projectId,branch:options.branch,size:Number(record?.source?.size)||0};
    const r=await locate(token,hint,signal);
    target=r.ambiguous?await choose(token,r.found,signal):r.found[0]||null;
    base=Number(record?.source?.lastModified)||0;
    if(!target){
      toast('Não achei “'+hint.name+'” no Google Drive com este projeto. Escolha a pasta para gravar.');
      return planSaveAs(token,options.name,signal,null);
    }
  }
  if(!target.editable)throw Error('Sua conta não tem permissão para alterar “'+target.name+'” no Google Drive. Use Salvar Como para gravar em outra pasta.');
  // Alguém regravou o arquivo depois da versão que está aberta aqui.
  if((base>0&&target.lastModified>base+2000||drive.isSource(record?.source)&&record.source.id===target.id&&record.source.version&&record.source.version!==target.version)&&
    !confirm('“'+target.name+'” foi alterado no Google Drive em '+when(target.lastModified)+', depois da versão aberta aqui. Gravar por cima mesmo assim?\n\n(O Drive guarda a versão anterior em “Gerenciar versões”.)'))throw abort();
  return {mode:'update',target,name:target.name};
}
async function openSession(token,plan,blob,signal){
  const fields=plan.convertTo?FIELDS+',mimeType':FIELDS;
  const query='uploadType=resumable&supportsAllDrives=true&fields='+encodeURIComponent(fields),update=plan.mode==='update';
  const url=update?UPLOAD+'/'+encodeURIComponent(plan.target.id)+'?'+query:UPLOAD+'?'+query;
  const type=plan.mimeType||'application/octet-stream';
  const body=update?{}:{name:plan.name,parents:[plan.folder.id],mimeType:plan.convertTo||type,...(plan.appProperties?{appProperties:plan.appProperties}:{})};
  const r=await fetch(url,{method:update?'PATCH':'POST',signal,credentials:'omit',referrerPolicy:'no-referrer',
    headers:headers(token,update?plan.target:null,{'Content-Type':'application/json; charset=UTF-8','X-Upload-Content-Type':type,'X-Upload-Content-Length':String(blob.size)}),
    body:JSON.stringify(body)});
  if(!r.ok)throw await failure(r,update?'neste arquivo':'nesta pasta');
  const location=r.headers.get('Location'),uploadId=r.headers.get('X-GUploader-UploadID');
  if(location)return location;
  if(uploadId)return url+'&upload_id='+encodeURIComponent(uploadId);
  throw Error('O Google Drive não abriu a gravação do arquivo.');
}
// Quanto do arquivo o Drive já recebeu (para retomar depois de uma falha de rede).
async function received(session,total,signal){
  const r=await fetch(session,{method:'PUT',signal,credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Range':'bytes */'+total}});
  if(r.ok)return {done:await r.json()};
  if(r.status!==308)throw await failure(r,'neste arquivo');
  const m=/-(\d+)$/.exec(r.headers.get('Range')||'');return {offset:m?Number(m[1])+1:0};
}
// Envio retomável em partes; devolve o arquivo como o Drive o confirmou.
async function send(token,plan,blob,onProgress,signal,again){
  const session=await openSession(token,plan,blob,signal);
  let offset=0,file=null,failures=0;
  const stats={partes:0,retomadas:0,maisLenta:0};      // só para o relatório de tempo do Salvar
  onProgress?.(0,blob.size);
  while(!file){
    const end=Math.min(blob.size,offset+CHUNK),t0=performance.now();
    try{
      const r=await fetch(session,{method:'PUT',signal,credentials:'omit',referrerPolicy:'no-referrer',
        headers:{'Content-Range':'bytes '+offset+'-'+(end-1)+'/'+blob.size},body:blob.slice(offset,end)});
      if(r.status===308){const m=/-(\d+)$/.exec(r.headers.get('Range')||'');offset=m?Number(m[1])+1:end;}
      else if(r.ok){file=await r.json();offset=blob.size;}
      else if(r.status>=500&&failures<4)throw new TypeError('HTTP '+r.status);
      else throw await failure(r,plan.mode==='update'?'neste arquivo':'nesta pasta');
      failures=0;onProgress?.(offset,blob.size);
      stats.partes++;stats.maisLenta=Math.max(stats.maisLenta,performance.now()-t0);
    }catch(error){
      stats.retomadas++;
      if(error?.name==='AbortError'||!(error instanceof TypeError)||++failures>4)throw error instanceof TypeError
        ?Error('A conexão caiu durante a gravação no Google Drive. O arquivo que estava no Drive não foi trocado.'):error;
      await new Promise(r=>setTimeout(r,1200*failures));
      const state=await received(session,blob.size,signal).catch(()=>null);
      if(state?.done)file=state.done;else if(state)offset=state.offset;
    }
  }
  const confirmado=plan.convertTo?file.mimeType===plan.convertTo:Number(file.size)===blob.size;
  if(!ID.test(file.id||'')||!confirmado)throw Error('O Google Drive não confirmou o arquivo inteiro. '+again);
  return Object.assign(normal(file),{stats});
}
async function commit(plan,blob,onProgress,signal){
  const p=provider(),token=await p.driveAccess(false,{write:true});
  if(!(blob instanceof Blob)||!blob.size)throw Error('O projeto ficou vazio; nada foi gravado.');
  const saved=await send(token,plan,blob,onProgress,signal,'Salve de novo.');
  try{root.GeoMineDriveProject.rememberFolder?.(saved.parent);}catch(_){}
  return {kind:'drive',id:saved.id,resourceKey:saved.resourceKey,name:saved.name,version:saved.version,lastModified:saved.lastModified,size:saved.size,stats:saved.stats};
}
/* ---- Exportações direto na pasta do projeto (ver o cabeçalho) ---- */
const EXPORT_TYPES={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',svg:'image/svg+xml',zip:'application/zip',
  csv:'text/csv',txt:'text/plain',json:'application/json',geojson:'application/geo+json',kml:'application/vnd.google-earth.kml+xml',
  kmz:'application/vnd.google-earth.kmz',dxf:'application/dxf',html:'text/html',xml:'application/xml',gpx:'application/gpx+xml',
  tif:'image/tiff',tiff:'image/tiff',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'};
let exportFolder=null;
// Só onde exportar vira download com janela do navegador: aparelho móvel sem seletor de arquivos para escrita (iPad, iPhone).
function exportAvailable(){
  return available()&&typeof root.showSaveFilePicker!=='function'&&typeof root.fsApiOK==='function'&&!root.fsApiOK()&&!!root.GeoMineProjectTabSession;
}
// O arquivo do projeto no Drive, quando a aba está vinculada a ele; senão, null.
function linkedProject(projectId){
  const record=binding(projectId);
  return record&&root.GeoMineDriveProject.isSource(record.source)?record.source:null;
}
async function projectFolder(token,source,signal){
  if(exportFolder?.key===source.id)return exportFolder.folder;
  const parent=(await metadata(token,source,signal))?.parent||'';
  if(!ID.test(parent))return null;
  const folder={id:parent,name:await folderName(token,parent,signal)};
  exportFolder={key:source.id,folder};
  return folder;
}
// A autorização venceu e o toque já passou: um toque aqui devolve ao navegador o direito de abrir a janela do Google.
function askExportAccess(name){
  return new Promise((resolve,reject)=>{
    const bg=document.createElement('div');bg.id='gmDriveExportAccess';bg.className='modal-bg on';
    bg.innerHTML='<div class="modal" role="dialog" aria-modal="true" aria-labelledby="gmDriveExportTitle" style="width:min(400px,100%)">'+
      '<div class="modal-h"><b id="gmDriveExportTitle">Gravar no Google Drive</b></div>'+
      '<div class="modal-b"><div class="hint" data-text style="margin-bottom:12px"></div>'+
      '<div style="display:flex;gap:8px;flex-wrap:wrap">'+
      '<button type="button" class="tbtn" data-choice="cancel" style="flex:1;justify-content:center">Cancelar</button>'+
      '<button type="button" class="tbtn" data-choice="browser" style="flex:1;justify-content:center">Baixar pelo navegador</button>'+
      '<button type="button" class="tbtn" data-choice="drive" style="flex:1 1 100%;justify-content:center;background:var(--amber);color:#1a1206;font-weight:600">Autorizar e gravar no Drive</button>'+
      '</div></div></div>';
    bg.querySelector('[data-text]').textContent='A autorização do Google Drive venceu (o Google a limita a uma hora). Toque para renová-la e gravar “'+name+'” na pasta do projeto.';
    let done=false;
    const finish=choice=>{
      if(done)return;done=true;bg.remove();
      if(choice==='drive')resolve();
      else if(choice==='browser')reject(Object.assign(Error('download pelo navegador'),{name:'GeoMineBrowserDownload'}));
      else reject(new DOMException('Exportação cancelada','AbortError'));
    };
    bg.querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>finish(b.dataset.choice));
    bg.addEventListener('click',e=>{if(e.target===bg)finish('cancel');});
    document.body.append(bg);
  });
}
async function imageDestination(projectId,name){
  const p=provider(),uid=p?.user?.uid;
  if(!available())throw Error('Entre no GeoMine com sua conta do Google para salvar no Drive.');
  function conferir(){
    if((S.projectId||null)!==projectId||provider()?.user?.uid!==uid)throw Error('O projeto ou a conta mudou. Exporte a imagem novamente para salvar no Drive.');
  }
  conferir();
  const token=await p.driveAccess(true,{write:true});
  conferir();
  const source=linkedProject(projectId);
  const pastaDeTrabalho=S.projectMeta?.driveFolder?.id;
  const localizar=async()=>{
    if(source){
      const folder=await projectFolder(token,source);
      if(folder?.id)return folder.id;
    }
    return pastaDeTrabalho;
  };
  const escolhida=await root.GeoMineDriveFolderBrowser.open({folderOnly:!name,imageName:name,title:'Salvar imagem no Google Drive',
    okLabel:'Salvar nesta pasta',locate:localizar,fallbackFolder:root.GeoMineDriveProject.lastFolder?.()||''});
  conferir();
  return {folder:escolhida.folder,name:escolhida.name,projectId,uid};
}

async function exportAccess(name){
  const p=provider();
  try{return await p.driveAccess(false,{write:true});}
  catch(error){if(error?.code!=='drive/authorization-needed')throw error;}
  if(root.navigator.userActivation&&!root.navigator.userActivation.isActive)await askExportAccess(name);
  return p.driveAccess(true,{write:true});
}
// Chamado no começo de uma exportação demorada, ainda dentro do toque: se a autorização venceu, a janela do Google abre agora.
async function prepareExport(projectId){
  if(!exportAvailable()||!linkedProject(projectId||null))return false;
  // Fora do toque o navegador bloquearia a janela; saveExport pede o toque depois, se precisar.
  if(root.navigator.userActivation&&!root.navigator.userActivation.isActive)return false;
  await provider().driveAccess(true,{write:true});
  return true;
}
/* Onde gravar: o primeiro nome — o pedido, depois " (2)", " (3)"… — que esteja
   livre na pasta ou que já seja uma exportação deste projeto (essa é regravada). */
async function exportPlan(token,folder,name,project,mimeType,signal){
  const dot=name.lastIndexOf('.'),base=dot>0?name.slice(0,dot):name,ext=dot>0?name.slice(dot):'';
  const fresh=candidate=>({mode:'create',folder,name:candidate,mimeType,appProperties:{geomineExport:'1',geomineProject:project}});
  for(let n=1;n<=40;n++){
    const candidate=n===1?name:base+' ('+n+')'+ext;
    const same=await list(token,"name = '"+quote(candidate)+"' and '"+folder.id+"' in parents and trashed = false",signal,10,FIELDS+',appProperties');
    const own=project&&same.find(f=>f.exported&&f.exportedProject===project&&f.editable);
    if(own)return {mode:'update',target:own,name:candidate};
    if(!same.length)return fresh(candidate);
  }
  return fresh(base+' '+Date.now()+ext);
}
/* Devolve null quando a exportação não é para o Drive (navegador com seletor,
   projeto sem vínculo com o Drive): quem chama segue pelo caminho de sempre. */
async function saveExport(blob,name,options={}){
  const signal=options.signal,destino=options.destinoImagem;
  const source=!destino&&exportAvailable()?linkedProject(options.projectId||null):null;
  if(!destino&&!source)return null;
  function conferirDestino(){
    if(destino&&((S.projectId||null)!==destino.projectId||provider()?.user?.uid!==destino.uid))throw abort();
  }
  conferirDestino();
  if(!(blob instanceof Blob)||!blob.size)throw Error('O arquivo exportado ficou vazio; nada foi gravado.');
  name=String(name||'').replace(/[\\/\u0000-\u001f]/g,'_').trim()||'exportado';
  const token=await exportAccess(name);
  const folder=destino?destino.folder:await projectFolder(token,source,signal);
  if(!folder)return null;
  conferirDestino();
  const ext=(name.split('.').pop()||'').toLowerCase();
  const mimeType=blob.type&&blob.type!=='application/octet-stream'?blob.type.split(';')[0]:EXPORT_TYPES[ext]||'application/octet-stream';
  const plan=await exportPlan(token,folder,name,String(options.projectId||'').slice(0,100),mimeType,signal);
  conferirDestino();
  const saved=await send(token,plan,blob,options.onProgress,signal,'Exporte de novo.');
  return {id:saved.id,name:saved.name,folder,replaced:plan.mode==='update',size:saved.size};
}
// Lê o PNG que o próprio exportador gravou. Usa a pasta do projeto desta aba
// e as mesmas marcas de origem usadas por exportPlan para nomes repetidos.
async function readProfileExport(projectId,name,interactive=false){
  if(!available()||!projectId||typeof name!=='string'||!name.endsWith('.png'))return null;
  const project=String(projectId).slice(0,100),source=linkedProject(projectId);
  const token=await provider().driveAccess(interactive);
  const meta=source?await metadata(token,source,undefined,true):null;
  const folder=meta?.parent,corpus=meta?.driveId?{corpora:'drive',driveId:meta.driveId}:{corpora:folder?'user':'allDrives'};
  const scope=folder?"'"+quote(folder)+"' in parents":
    "appProperties has { key='geomineProject' and value='"+quote(project)+"' } and appProperties has { key='geomineExport' and value='1' }";
  const base=name.slice(0,-4),query="trashed = false and "+scope+" and (name = '"+quote(name)+"' or name contains '"+quote(base+' (')+"')";
  const files=await list(token,query,undefined,100,FIELDS+',appProperties',corpus);
  const porNome=files.filter(f=>f.size>0&&(f.name===name||f.name.startsWith(base+' (')&&/^ \(\d+\)\.png$/.test(f.name.slice(base.length))));
  const marcados=porNome.filter(f=>f.exported&&f.exportedProject===project);
  if(marcados.length>1)throw Error('Há várias exportações deste perfil na pasta. Escolha o PNG que deseja baixar.');
  let arquivo=marcados[0];
  if(!arquivo&&folder){
    // Exportadores antigos podiam deixar o arquivo sem marca. Um PNG assim
    // só identifica o eixo quando o nome e o projeto são únicos nessa pasta.
    const antigos=porNome.filter(f=>!f.exported&&!f.exportedProject&&f.name===name);
    if(antigos.length!==1)return null;
    const itens=await list(token,"trashed = false and '"+quote(folder)+"' in parents and mimeType != 'application/vnd.google-apps.folder'",undefined,100,FIELDS,corpus);
    const projetos=itens.filter(item=>PROJECT.test(item.name));
    if(projetos.length!==1||projetos[0].id!==source.id)return null;
    arquivo=antigos[0];
  }
  return arquivo?(await root.GeoMineDriveProject.read(arquivo)).file:null;
}

async function createReportDocument(build){
  const p=provider();
  if(typeof p?.driveAccess!=='function')throw Error('Entre com sua conta Google no GeoMine para gerar o relatório no Google Docs.');
  const owner=p.user?.uid,project=S.projectId||null;
  const source=root.GeoMineDriveProject?linkedProject(project):null;
  const workFolder=S.projectMeta?.driveFolder?.id;
  function check(){
    if((S.projectId||null)!==project||provider()?.user?.uid!==owner)
      throw Error('A conta ou o projeto mudou. Abra o relatório desejado e gere o documento novamente.');
  }
  // A autorização começa no clique. O conteúdo vem da mesma revisão exibida no relatório.
  const access=p.driveAccess(true,{write:true});
  const [token,doc]=await Promise.all([access,Promise.resolve().then(build)]);
  check();
  let parent=ID.test(workFolder||'')?workFolder:'root';
  if(source){
    const record=await metadata(token,source);
    if(record?.parent)parent=record.parent;
  }
  check();
  const plan={mode:'create',name:doc.name,folder:{id:parent},mimeType:doc.blob.type,
    convertTo:'application/vnd.google-apps.document'};
  const saved=await send(token,plan,doc.blob,undefined,undefined,'Verifique os arquivos recentes no Google Drive.');
  return {id:saved.id,name:saved.name,url:'https://docs.google.com/document/d/'+encodeURIComponent(saved.id)+'/edit'};
}
const commitProject=(plan,snapshot,progress,check,phase)=>root.GeoMineDriveParts.commit(plan,snapshot,send,progress,check,phase);
root.GeoMineDriveSave={available,prepare,commit,commitProject,exportAvailable,prepareExport,imageDestination,saveExport,readProfileExport,createReportDocument};
})(window);
