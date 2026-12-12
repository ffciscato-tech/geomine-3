/* ORIGINAIS NO GOOGLE DRIVE
   O projeto guarda só a prévia dos rasters. Os arquivos originais (TIFF do MDT
   e da ortofoto) ficam no Drive, e a pessoa tinha de procurá-los à mão a cada
   aparelho novo. Com a leitura do Drive autorizada, este módulo:
     · ao abrir o projeto, procura no Drive cada original que falta, pelo nome
       e pelo tamanho em bytes que o projeto gravou;
     · no Android, lê a ortofoto por intervalos do original no Drive; nos demais fluxos usa a cópia do aparelho;
     · entrega o arquivo ao mesmo caminho de conferência e vínculo usado quando
       a pessoa escolhe o arquivo à mão (nada aqui decide que um arquivo "serve").
   Nada é gravado, movido ou apagado no Drive. */
(function(root){
'use strict';
if(root.GeoMineDriveOriginals)return;
const API='https://www.googleapis.com/drive/v3/files',TEMP='geomine-originais-do-drive',FOLDER_KEY='geomine.drive.pasta.originais.v1';
const ID=/^[\w-]{1,200}$/,TIFF=/\.tiff?$/i,MiB=1048576,BLOCK=4*MiB;
/* Sem a pessoa pedir, não se baixa um arquivo enorme: acima disto, o original
   só vem do Drive quando ela toca em Buscar no Google Drive. */
const AUTO_LIMIT=1536*MiB;
const provider=()=>root.GeoMineCloudProvider,generation=()=>root.GeoMineSessionAutosave?.state?.generation;
const log=(message,type)=>{try{cmdLog(message,type);}catch(_){}} ,say=message=>{try{toast(message);}catch(_){}};
const megabytes=bytes=>(bytes/MiB).toLocaleString('pt-BR',{maximumFractionDigits:bytes<100*MiB?1:0})+' MB';
let running=null,runningContext=null,cleaned=false;
const choosingOrtho=new WeakMap();
// Only the current image in this account and project can resume the operation.
// The Google authorization request starts synchronously in the button's click.
let pendingAccess=null;
function authRequired(error){
  return error?.code==='drive/authorization-needed'||error?.code==='drive-session';
}
function orthoContext(item){
  const project=S.projectId,gen=generation(),uid=provider()?.user?.uid,choice=item._nativeSourceChoice;
  return ()=>!!uid&&uid===provider()?.user?.uid&&S.projectId===project&&generation()===gen&&S.img===item&&item._nativeSourceChoice===choice;
}
function finishAccess(state,authorized){
  if(pendingAccess!==state)return;
  pendingAccess=null;
  for(const settle of state.waiters)settle(authorized);
  root.GeoMineProjectTabSession?.updateSourceButton?.();
}
function pendingReconnect(){
  if(pendingAccess&&!pendingAccess.valid())finishAccess(pendingAccess,false);
  return pendingAccess;
}
function offerReconnect(item,retry){
  if(!item||S.img!==item||!provider()?.user?.uid)return null;
  let state=pendingReconnect();
  if(state)return state;
  const current=orthoContext(item),raw=item._sourceRaw,request=item._nativeRelinkRequest||0;
  state=pendingAccess={item,valid:()=>current()&&item._sourceRaw===raw&&(item._nativeRelinkRequest||0)===request,
    retry:retry||(()=>restore({item,kind:'ortho'})),busy:false,waiters:new Set()};
  root.GeoMineProjectTabSession?.updateSourceButton?.();
  root.GeoMineMissingOriginals?.request({automatic:true});
  log('A ortofoto aguarda autorização do Google Drive. Toque em Reconectar ao Drive para continuar.','avisa');
  return state;
}
async function resumeAccess(state){
  if(pendingReconnect()!==state)return false;
  const paused=state.waiters.size>0;
  finishAccess(state,true);
  if(!paused)await state.retry();
  return true;
}
async function reconnect(){
  const state=pendingReconnect();if(!state||state.busy)return false;
  state.busy=true;
  try{await token(true);return await resumeAccess(state);}
  catch(e){if(pendingReconnect()===state)say(e.message||'A autorização do Google Drive foi interrompida.');return false;}
  finally{state.busy=false;}
}
function dismissReconnect(){
  if(pendingAccess)finishAccess(pendingAccess,false);
}
function waitForAccess(item,signal){
  const state=offerReconnect(item);
  if(!state||signal.aborted)return Promise.reject(new DOMException('Leitura cancelada.','AbortError'));
  return new Promise((resolve,reject)=>{
    const settle=ok=>{
      state.waiters.delete(settle);signal.removeEventListener('abort',abort);
      if(ok)resolve();else reject(new DOMException('Leitura cancelada.','AbortError'));
    };
    const abort=()=>{settle(false);if(!state.waiters.size&&pendingAccess===state)finishAccess(state,false);};
    state.waiters.add(settle);signal.addEventListener('abort',abort,{once:true});
  });
}
async function accessChanged(){
  const state=pendingReconnect();if(!state||state.busy)return;
  try{await token(false);}catch(_){return;}
  if(!state.busy)await resumeAccess(state);
}
root.addEventListener('geomine:drive-authorized',()=>{void accessChanged().catch(e=>log(e.message,'avisa'));});
root.addEventListener('storage',e=>{
  if(e.key==='geomine.drive.access.v2'&&e.newValue)void accessChanged().catch(e=>log(e.message,'avisa'));
});
async function recoverOrthoAccess(item,options,error,current){
  const label=item.name||'Ortofoto',request=item._nativeRelinkRequest||0;
  const owns=()=>current()&&S.img===item&&(item._nativeRelinkRequest||0)===request&&!options.signal?.aborted;
  const stored=await root.GeoMineOriginalSources.deviceDriveOriginal(item,owns,error?.orthoSource||options.file);
  if(!owns())return {status:'stale',label};
  if(stored){
    // Local recovery is bound to the saved revision. A newly selected Drive
    // file or a revision already observed on the server must agree as well.
    const verifyImage=item.originalSource||item.projectNativeSource?null:image=>!!legacyOrthoPreviewForImport(item,stored,image);
    const ok=await ortoReligarTIFF(stored,{restoreNative:true,throwOnError:true,handoffRequest:request,isCurrent:owns,verifyImage,signal:options.signal});
    if(ok&&current()&&item._sourceRaw===stored)return {status:'device',label,name:stored.name};
    return {status:'stale',label};
  }
  offerReconnect(item,()=>restore({item,kind:'ortho',file:options.file,interactive:false}));
  return {status:'drive-session',label};
}


function available(){return !!provider()?.driveAccess&&typeof fetch==='function';}
async function token(interactive){return provider().driveAccess(!!interactive);}
async function call(url,options={}){
  const access=await token(false);
  const response=await fetch(url,{headers:{Authorization:'Bearer '+access,...(options.headers||{})},signal:options.signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
  if(response.status===401){provider().clearDriveAccess?.(access);throw Object.assign(Error('A sessão do Google Drive expirou.'),{code:'drive-session'});}
  if(response.status===403)throw Object.assign(Error('Esta conta não autorizou a leitura dos arquivos do Google Drive.'),{code:'drive-permission'});
  if(!response.ok)throw Error('O Google Drive respondeu HTTP '+response.status+'.');
  return response;
}
/* Nomes sob os quais o original pode estar no Drive e o tamanho que o projeto
   gravou. Sem tamanho gravado, só um resultado único é aceito como candidato. */
function names(item){
  const base=value=>String(value||'').split(/[\\/]/).pop().trim();
  return [...new Set([item.originalSource?.name,item.src?.file,item.srcName,item.src?.path,item.name&&item.name+'.tif',item.name&&item.name+'.tiff']
    .map(base).filter(name=>name&&TIFF.test(name)))];
}
const expectedSize=item=>Number(item.originalSource?.size)||Number(item.src?.size)||0;
async function search(name,signal){
  const query=new URLSearchParams({q:"name = '"+name.replace(/\\/g,'\\\\').replace(/'/g,"\\'")+"' and trashed = false",pageSize:'50',
    fields:'files(id,name,size,parents,modifiedTime,resourceKey,driveId,version)',supportsAllDrives:'true',includeItemsFromAllDrives:'true',corpora:'allDrives'});
  return (await (await call(API+'?'+query,{signal})).json()).files||[];
}
async function find(item,signal,largest){
  const size=expectedSize(item),folder=projectFolder();let found=[];
  for(const name of names(item)){
    const files=(await search(name,signal)).filter(f=>ID.test(f.id||'')&&Number(f.size)>0&&(!size||Number(f.size)===size));
    found=found.concat(files);if(files.length&&size)break;
  }
  const unique=[...new Map(found.map(f=>[f.id,f])).values()];
  if(!unique.length)return {status:'not-found'};
  // Com o tamanho gravado, qualquer cópia de mesmo nome e mesmos bytes serve;
  // prefere a que está na pasta do projeto. Sem tamanho, só aceita candidato único.
  // Quando é a pessoa que pede a busca (largest), várias cópias de mesmo nome
  // não param a busca: a maior é a de resolução nativa (as menores são cópias
  // reduzidas, como as de ALAGIS/rasters) e cópias de mesmo tamanho são o
  // mesmo arquivo. Na busca automática, ao abrir o projeto, continua sem
  // baixar nada quando há dúvida.
  if(!size&&unique.length>1){
    if(!largest)return {status:'ambiguous',count:unique.length};
    const biggest=Math.max(...unique.map(f=>Number(f.size)));
    unique.splice(0,unique.length,...unique.filter(f=>Number(f.size)===biggest));
  }
  unique.sort((a,b)=>Number((b.parents||[]).includes(folder))-Number((a.parents||[]).includes(folder))||Date.parse(b.modifiedTime||0)-Date.parse(a.modifiedTime||0));
  return {status:'found',file:unique[0]};
}
function projectFolder(){try{return localStorage.getItem('geomine.drive.pasta.v1')||'';}catch(_){return '';}}
function rememberFolder(id){if(id&&ID.test(id))try{localStorage.setItem(FOLDER_KEY,id);}catch(_){}}
function lastFolder(){try{return localStorage.getItem(FOLDER_KEY)||projectFolder();}catch(_){return '';}}

/* Gravação no armazenamento do aparelho. createWritable onde existe; no
   iPad (WebKit) a escrita síncrona só existe dentro de um Worker. */
function writerWorker(){
  let access=null;
  self.onmessage=async({data:q})=>{
    try{
      if(q.type==='open')access=await q.handle.createSyncAccessHandle();
      else if(q.type==='write'){const bytes=new Uint8Array(q.bytes);let done=0;
        while(done<bytes.length){const n=access.write(bytes.subarray(done),{at:q.offset+done});if(!(n>0))throw new Error('Falha ao gravar o original neste aparelho.');done+=n;}}
      else if(q.type==='close'){access.truncate(q.size);access.flush();access.close();access=null;}
      else if(q.type==='abort'){if(access)access.close();access=null;}
      self.postMessage({id:q.id,ok:true});
    }catch(e){if(access)try{access.close();}catch(_){}access=null;self.postMessage({id:q.id,ok:false,message:e?.message||String(e)});}
  };
}
async function openWriter(handle){
  if(typeof handle.createWritable==='function'){
    try{const stream=await handle.createWritable();
      return {write:(bytes,offset)=>stream.write({type:'write',position:offset,data:bytes}),close:()=>stream.close(),abort:()=>stream.abort().catch(()=>{})};
    }catch(_){/* cai para o Worker */}
  }
  const url=URL.createObjectURL(new Blob(['('+writerWorker.toString()+')()'],{type:'text/javascript'})),worker=new Worker(url),pending=new Map();let sequence=0;
  const request=(type,data={},transfer=[])=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});worker.postMessage({id,type,...data},transfer);});
  worker.onmessage=({data:q})=>{const p=pending.get(q.id);if(!p)return;pending.delete(q.id);q.ok?p.resolve():p.reject(Error(q.message));};
  worker.onerror=event=>{for(const p of pending.values())p.reject(Error(event.message||'Falha na gravação local.'));pending.clear();};
  const stop=()=>{try{worker.terminate();}catch(_){}URL.revokeObjectURL(url);};
  try{await request('open',{handle});}catch(e){stop();throw e;}
  return {write:(bytes,offset)=>request('write',{bytes:bytes.buffer,offset},[bytes.buffer]),
    close:async size=>{try{await request('close',{size});}finally{stop();}},abort:async()=>{try{await request('abort');}catch(_){}finally{stop();}}};
}
async function tempDirectory(){
  if(!navigator.storage?.getDirectory)return null;
  const rootDirectory=await navigator.storage.getDirectory(),directory=await rootDirectory.getDirectoryHandle(TEMP,{create:true});
  // Sobras de sessões anteriores: o que foi vinculado já tem cópia própria no aparelho.
  if(!cleaned){cleaned=true;try{for await(const name of directory.keys())await directory.removeEntry(name).catch(()=>{});}catch(_){}}
  return directory;
}
async function download(file,{signal,onProgress}={}){
  const size=Number(file.size)||0,source={kind:'drive',id:file.id,resourceKey:file.resourceKey||''};
  try{const estimate=await navigator.storage?.estimate?.();
    // O vínculo guarda uma segunda cópia para reabrir sozinho: precisa caber duas vezes.
    if(estimate?.quota&&size&&estimate.quota-(estimate.usage||0)<size*2.1)
      throw Object.assign(Error('Não há espaço neste aparelho para baixar “'+file.name+'” ('+megabytes(size)+').'),{code:'storage'});
  }catch(e){if(e.code==='storage')throw e;}
  const headers={};if(source.resourceKey&&/^[\w-]+$/.test(source.resourceKey))headers['X-Goog-Drive-Resource-Keys']=source.id+'/'+source.resourceKey;
  const response=await call(API+'/'+encodeURIComponent(file.id)+'?alt=media&supportsAllDrives=true',{signal,headers});
  const directory=await tempDirectory().catch(()=>null),reader=directory?response.body?.getReader?.():null;
  if(!reader){
    const blob=await response.blob();if(size&&blob.size!==size)throw Error('O Google Drive enviou um original incompleto.');
    return new File([blob],file.name,{lastModified:Date.parse(file.modifiedTime)||Date.now()});
  }
  const safe=String(file.name).replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_'),handle=await directory.getFileHandle(safe,{create:true}),writer=await openWriter(handle);
  let offset=0,buffer=new Uint8Array(BLOCK),filled=0,last=0;
  const flush=async()=>{if(!filled)return;const part=buffer.slice(0,filled);await writer.write(part,offset);offset+=filled;filled=0;
    if(Date.now()-last>250){last=Date.now();onProgress?.(offset,size);}};
  try{
    for(;;){
      const {done,value}=await reader.read();if(done)break;
      if(signal?.aborted)throw Object.assign(Error('Download cancelado.'),{name:'AbortError'});
      for(let read=0;read<value.byteLength;){const n=Math.min(BLOCK-filled,value.byteLength-read);buffer.set(value.subarray(read,read+n),filled);filled+=n;read+=n;if(filled===BLOCK)await flush();}
    }
    await flush();await writer.close(offset);
  }catch(e){await writer.abort();try{await directory.removeEntry(safe);}catch(_){}throw e;}
  if(size&&offset!==size)throw Error('O download de “'+file.name+'” veio incompleto ('+megabytes(offset)+' de '+megabytes(size)+').');
  onProgress?.(offset,size||offset);
  return handle.getFile();
}
/* O arquivo baixado passa pela MESMA conferência de quem escolhe à mão. */
async function attach(item,kind,file,preserveCommand){
  if(kind==='raster')return typeof rasEscolherNativoAgora==='function'?!!(await rasEscolherNativoAgora(item,{file,preserveCommand})):false;
  if(kind==='ortho'&&S.img===item&&typeof ortoReligarTIFF==='function'){
    const ok=!!(await ortoReligarTIFF(file));
    if(ok)try{await root.GeoMineOriginalSources?.rememberFile?.(item,'ortho',file);}catch(_){}
    return ok;
  }
  return false;
}
function missing(){
  try{return (root.GeoMineOriginalSources?.missing?.()||[]).filter(row=>row?.item&&(row.kind==='raster'||row.kind==='ortho'));}catch(_){return [];}
}
async function one(item,kind,options={}){
  const label=item.name||'original',project=S.projectId,gen=generation(),owner=provider()?.user?.uid,
    choice=item._nativeSourceChoice,request=item._nativeRelinkRequest||0,
    current=()=>S.projectId===project&&generation()===gen&&provider()?.user?.uid===owner&&
      item._nativeSourceChoice===choice&&(kind==='ortho'?S.img===item:(S.rasters||[]).includes(item));
  const stream=kind==='ortho'&&geoMineAndroidRasterBrowser(),drive=root.GeoMineDriveProject;
  if(stream&&!options.file&&choosingOrtho.has(item))return {status:'pending',label};
  const descriptor=item.originalSource||item.projectNativeSource;
  if(!options.file&&!names(item).length)return {status:'no-name',label};
  let located=options.file?{status:'found',file:options.file}:null;
  const known=stream?await root.GeoMineOriginalSources.driveRefFor(item):null;
  if(!current())return {status:'stale',label};
  if(!located&&stream&&drive.isSource(known))located={status:'found',file:await drive.metadata(known,options.signal)};
  if(!located)located=await find(item,options.signal,!!options.interactive&&kind==='raster');
  if(!current())return {status:'stale',label};
  if(located.status!=='found')return {...located,label};
  const file=located.file;
  if(stream){
    const ref={kind:'drive',id:file.id,resourceKey:file.resourceKey||''};
    const meta=file.version?{...file,...ref}:await drive.metadata(ref,options.signal);
    try{
      const source=await root.GeoMineOriginalSources.restoreDriveCache(drive.rasterRanges(meta),options.signal);
      const revised=known?.id===meta.id&&!!known.version&&String(known.version)!==String(meta.version);
      const bound=projectNativePreview(item,'ortho');
      const expected=descriptor?.v===1&&!descriptor.invalidated&&descriptor.preview===bound&&descriptor.fingerprint?descriptor:null;
      const matches=!revised&&expected&&source.size===expected.size&&await projectNativeFingerprint(source,options.signal)===expected.fingerprint;
      if(!current()||(item._nativeRelinkRequest||0)!==request||((!options.item||options.automatic)&&item._img0))return {status:'stale',label};
      if(!options.file&&descriptor&&!matches&&!revised)return {status:'refused',label,name:file.name};
      const keepPreview=!revised&&(!!matches||(!options.file&&!descriptor));
      const ownsChoice=()=>current()&&(item._nativeRelinkRequest||0)===request;
      await root.GeoMineOriginalSources.prepareDriveCopy(item,source,ownsChoice,options.signal,true,sig=>waitForAccess(item,sig));
      if(!ownsChoice())return {status:'stale',label};
      const ok=await ortoReligarTIFF(source,{restoreNative:keepPreview,throwOnError:true,isCurrent:current,signal:options.signal,
        verifyImage:revised?image=>{
          const keys=image.getGeoKeys(),code=Number(keys.ProjectedCSTypeGeoKey||keys.GeographicTypeGeoKey),
            crs=Number(String(item._crsFixo||item._sourceCRS||S.workCRS).replace(/^EPSG:/i,'')),
            b=image.getBoundingBox(),px=Math.abs(b[2]-b[0])/image.getWidth(),py=Math.abs(b[3]-b[1])/image.getHeight();
          return code===crs&&item.b.every((n,i)=>Math.abs(n-b[i])<=(i%2?py:px));
        }:keepPreview&&!matches?image=>!!legacyOrthoPreviewForImport(item,source,image):null});
      if(!ok||!current()||item._sourceRaw!==source)return {status:'stale',label};
      if(keepPreview)await root.GeoMineOriginalSources.rememberFile(item,'ortho',source);
      if(!current()||item._sourceRaw!==source)return {status:'stale',label};
      rememberFolder((file.parents||[])[0]);return {status:'linked',label,name:file.name};
    }catch(e){
      if(!current())return {status:'stale',label};
      if(e.code==='ortho/source-mismatch')return {status:'refused',label,name:file.name,message:e.message};
      if(authRequired(e))e.orthoSource={id:meta.id,version:meta.version};
      throw e;
    }
  }
  if(!options.interactive&&!options.file&&Number(file.size)>AUTO_LIMIT)return {status:'large',label,name:file.name,size:Number(file.size)};
  log('Baixando do Google Drive: '+file.name+' ('+megabytes(Number(file.size)||0)+')…','etapa');
  let shown=-1;
  const local=await download(file,{signal:options.signal,onProgress:(loaded,total)=>{
    const percent=total?Math.floor(100*loaded/total):0;if(percent===shown)return;shown=percent;
    try{root.GeoMineLoadProgress?.show('Baixando '+file.name+' do Google Drive — '+percent+'%');}catch(_){}
  }});
  try{root.GeoMineLoadProgress?.end();}catch(_){}
  if(!current())return {status:'stale',label};
  rememberFolder((file.parents||[])[0]);
  const keepBox=!options.file&&!options.interactive&&document.querySelector('#ribbonPop.on #secBacia[data-work-mode]');
  const ok=await attach(item,kind,local,options.preserveCommand||!!keepBox);
  if(ok&&kind==='raster'&&item?.d)for(const L of S.layers){
    if(L.tinSurface?.kind!=='bacia-rampa-v1'||String(L.tinSurface.rasterId)!==String(item.id))continue;
    try{if(boxWorks.repair(L,item.d))drawLayer(L);}catch(e){console.warn('Concordância dos taludes:',e.message);}
  }
  return {status:ok?'linked':'refused',label,name:file.name};
}
/* Procura, baixa e vincula todos os originais que faltam. interactive:true só
   quando a pessoa tocou num botão: aí pode abrir a autorização do Google. */
const autoOrthoJobs=new WeakMap();
function restore(options={}){
  const context=[S.projectId,generation(),provider()?.user?.uid],current=()=>S.projectId===context[0]&&generation()===context[1]&&provider()?.user?.uid===context[2];
  const ownJob=options.item&&(options.file||options.kind==='ortho');
  if(!ownJob&&running&&context.every((v,i)=>v===runningContext[i]))return running;
  const job=(async()=>{
    const rows=options.item?[{item:options.item,kind:options.kind}]:missing().filter(row=>row.item!==options.skipOrtho);
    if(geoMineAndroidRasterBrowser())rows.sort((a,b)=>Number(b.kind==='ortho')-Number(a.kind==='ortho'));
    if(!rows.length||!available())return {linked:0,rows:[]};
    const escolhas=new Map(rows.map(({item})=>[item,item._nativeSourceChoice]));
    const image=rows.find(r=>r.kind==='ortho')?.item;
    const validImage=image&&orthoContext(image);
    let accessError=null;
    try{await token(!!options.interactive);}
    catch(e){
      if(options.interactive)throw e;
      if(!image||!geoMineAndroidRasterBrowser()||!authRequired(e))return {linked:0,rows:[],needsSession:true};
      accessError=e;
    }
    const results=[];
    for(const {item,kind} of rows){
      if(!current())break;
      if(kind==='raster'&&item._nativeSourceChoice!==escolhas.get(item))continue;
      try{
        if(accessError&&kind!=='ortho')continue;
        const read=async()=>{
          try{if(accessError)throw accessError;return await one(item,kind,options);}
          catch(e){
            if(kind==='ortho'&&geoMineAndroidRasterBrowser()&&authRequired(e)){
              if(!validImage()||(!options.item||options.automatic)&&item._img0)return {status:'stale',label:item.name};
              return recoverOrthoAccess(item,options,e,validImage);
            }
            throw e;
          }
        };
        const shared=kind==='ortho'&&!options.file&&!options.interactive&&!options.signal;
        results.push(await (shared?shareOrthoJob(autoOrthoJobs,item,read):read()));
      }
      catch(e){
        try{root.GeoMineLoadProgress?.end();}catch(_){}
        if(e.code==='drive-session'||e.code==='drive-permission'){results.push({status:e.code,label:item.name,message:e.message});break;}
        results.push({status:'error',label:item.name,message:e.message||String(e)});
      }
    }
    if(!current())return {linked:0,rows:[]};
    const linked=results.filter(r=>r.status==='linked'),device=results.filter(r=>r.status==='device');
    for(const r of results){
      if(r.status==='linked')continue;   // o aviso abaixo já registra
      if(r.status==='not-found')log('Original de “'+r.label+'” não encontrado no Google Drive pelo nome'+(options.interactive?'.':' gravado no projeto.'),'avisa');
      else if(r.status==='ambiguous')log('Há '+r.count+' arquivos com o nome do original de “'+r.label+'” no Drive e o projeto não gravou o tamanho: escolha o arquivo.','avisa');
      else if(r.status==='large')log('O original “'+r.name+'” tem '+megabytes(r.size)+': não foi baixado sozinho. Toque em Buscar no Google Drive para baixá-lo.','avisa');
      else if(r.status==='refused')log('“'+r.name+'” no Drive não passou na conferência com “'+r.label+'”.','avisa');
      else if(r.message)log('Original de “'+r.label+'”: '+r.message,'avisa');
    }
    if(linked.length)say(linked.length===1?'Original vinculado a partir do Google Drive: '+linked[0].name:linked.length+' originais vinculados a partir do Google Drive');
    if(device.length)log('Ortofoto em resolução original a partir da cópia verificada neste aparelho.','ok');
    return {linked:linked.length+device.length,rows:results,needsSession:results.some(r=>r.status==='drive-session')};
  })();
  if(ownJob)return job;
  runningContext=context;
  running=job.finally(()=>{if(running===wrapped)running=null;});
  const wrapped=running;return wrapped;
}
/* Escolha manual, já na pasta onde o último original foi encontrado. */
async function choose(item,kind,options={}){
  if(!root.GeoMineDriveProject?.pick)throw Error('Seletor do Google Drive indisponível.');
  const project=S.projectId,gen=generation(),owner=provider()?.user?.uid;
  const ticket=item._nativeSourceChoice=(item._nativeSourceChoice||0)+1;
  const current=()=>S.projectId===project&&generation()===gen&&provider()?.user?.uid===owner&&
    item._nativeSourceChoice===ticket&&(kind==='ortho'?S.img===item:(S.rasters||[]).includes(item));
  if(kind==='ortho')choosingOrtho.set(item,ticket);
  try{
    // No iPad a janela do GeoMine lista só as pastas e os TIFF e guarda a última pasta visitada para os originais.
    const picked=await root.GeoMineDriveProject.pick({title:'Escolher o arquivo original',parent:lastFolder(),files:'tiff',memoryKey:'geomine.drive.navegacao.originais.v1'});
    if(!current())return {linked:0,rows:[]};
    const checked=await root.GeoMineDriveProject.metadata(picked);
    if(!current())return {linked:0,rows:[]};
    const meta={...checked,modifiedTime:checked.lastModified?new Date(checked.lastModified).toISOString():''};
    return await restore({item,kind,preserveCommand:options.preserveCommand,interactive:false,file:{...meta,resourceKey:meta.resourceKey||picked.resourceKey||''}});
  }finally{if(kind==='ortho'&&choosingOrtho.get(item)===ticket)choosingOrtho.delete(item);}
}
/* Ao abrir ou retomar um projeto, depois da procura no próprio aparelho. */
function install(){
  const sources=root.GeoMineOriginalSources;
  if(!sources||typeof sources.restoreAll!=='function'||sources.restoreAll._drive)return !!sources;
  const base=sources.restoreAll;
  sources.restoreAll=async function(){
    const project=S.projectId,gen=generation(),uid=provider()?.user?.uid;
    const current=()=>S.projectId===project&&generation()===gen&&provider()?.user?.uid===uid;
    let early=null;
    const report=e=>{if(current()&&e?.name!=='AbortError')log('Originais no Google Drive: '+(e.message||e),'avisa');};
    const result=await base.call(this,{onMissingOrtho(item){
      if(!current()||S.img!==item)return;
      early=item;void restore({item,kind:'ortho',automatic:true,interactive:false}).catch(report);
    }});
    if(current())setTimeout(()=>{if(current())void restore({interactive:false,skipOrtho:early}).catch(report);},600);
    return result;
  };
  sources.restoreAll._drive=true;return true;
}
if(!install())document.addEventListener('DOMContentLoaded',install,{once:true});
root.GeoMineDriveOriginals={restore,choose,available,missing,pendingReconnect,reconnect,dismissReconnect,offerReconnect,authRequired};
})(window);
