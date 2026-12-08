/* Individual .ccmgis files selected by the user in the Google Drive picker. */
(function(root){
'use strict';
const drive = () => root.GeoMineCloudProvider;
const PROJECT_NAME=/\.(ccmgis|alagis|geocampo)$/i;
const abort = () => new DOMException('Seleção cancelada.', 'AbortError');
let pickerLibrary;
function pickerReady(){
  if(root.google?.picker?.PickerBuilder)return Promise.resolve();
  if(pickerLibrary)return pickerLibrary;
  pickerLibrary=new Promise((resolve,reject)=>{
    let script;
    const fail=()=>{clearTimeout(timer);script?.remove();reject(Error('Não foi possível abrir o seletor do Google Drive.'));};
    const timer=setTimeout(fail,25000);
    const load=()=>root.gapi.load('picker',{callback:()=>{clearTimeout(timer);resolve();},onerror:fail});
    if(root.gapi?.load){load();return;}
    script=document.createElement('script');script.src='https://apis.google.com/js/api.js';
    script.onload=load;script.onerror=fail;document.head.append(script);
  }).catch(error=>{pickerLibrary=null;throw error;});
  return pickerLibrary;
}
function isSource(s){
  return s?.kind==='drive' && typeof s.id==='string' && /^[\w-]{1,200}$/.test(s.id);
}
/* O seletor abre na pasta do último projeto aberto pelo Drive (ou na pasta
   indicada por quem chama), em vez de começar sempre na raiz. */
const FOLDER_KEY='geomine.drive.pasta.v1';
function lastFolder(){try{const id=localStorage.getItem(FOLDER_KEY)||'';return /^[\w-]{1,200}$/.test(id)?id:'';}catch(_){return '';}}
function rememberFolder(id){if(id&&/^[\w-]{1,200}$/.test(id))try{localStorage.setItem(FOLDER_KEY,id);}catch(_){}}
async function pick(options={}){
  const provider=drive(),token=await provider.driveAccess(true);
  /* iPad e celular: a janela Abrir do próprio GeoMine (drive-folder-browser.js),
     organizada e que volta na última pasta. O seletor do Google fica para o
     computador (pedido do usuário em 22/11/2026: "para PC não precisa") e
     para quando a pessoa o pede no rodapé da janela. */
  const own=root.GeoMineDriveFolderBrowser;
  if(own&&typeof own.pick==='function'&&typeof root.fsApiOK==='function'&&(!root.fsApiOK()||options.files==='import')){
    try{
      const chosen=await own.pick({title:options.title||'Abrir projeto',parent:options.parent||lastFolder(),files:options.files,memoryKey:options.memoryKey,multiple:options.multiple});
      const list=(Array.isArray(chosen)?chosen:[chosen]).map(f=>({kind:'drive',id:f?.id,resourceKey:f?.resourceKey||''}));
      if(!list.length||list.some(f=>!isSource(f)))throw Error('O Google Drive não identificou o arquivo escolhido.');
      return options.multiple?list:list[0];
    }catch(error){if(error?.name!=='GeoMineGooglePicker')throw error;}
  }
  await pickerReady();
  const {appId,key}=provider.drivePickerConfig;
  return new Promise((resolve,reject)=>{
    const api=google.picker;
    const view=new api.DocsView().setIncludeFolders(true).setSelectFolderEnabled(false);
    const parent=options.parent||lastFolder();
    if(parent&&/^[\w-]{1,200}$/.test(parent)&&typeof view.setParent==='function')view.setParent(parent);
    const builder=new api.PickerBuilder().setAppId(appId).setDeveloperKey(key).setOAuthToken(token)
      .setOrigin(location.origin).setLocale('pt-BR').setTitle(options.title||'Abrir projeto GeoMine').addView(view);
    if(api.Feature.SUPPORT_DRIVES)builder.enableFeature(api.Feature.SUPPORT_DRIVES);
    if(options.multiple&&api.Feature.MULTISELECT_ENABLED)builder.enableFeature(api.Feature.MULTISELECT_ENABLED);
    const picker=builder.setCallback(data=>{
      if(data.action===api.Action.CANCEL){picker.dispose();reject(abort());}
      if(data.action!==api.Action.PICKED)return;
      picker.dispose();
      const list=(data.docs||[]).map(f=>({kind:'drive',id:f?.id,resourceKey:f?.resourceKey||''}));
      if(!list.length||list.some(f=>!isSource(f)))reject(Error('O Google Drive não identificou o arquivo escolhido.'));
      else resolve(options.multiple?list:list[0]);
    }).build();
    picker.setVisible(true);
  });
}
async function request(source,query,signal,extraHeaders){
  if(!isSource(source))throw Error('Vínculo do projeto com o Drive inválido.');
  const provider=drive(),token=await provider.driveAccess(false);
  const url=new URL('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(source.id));
  url.search=new URLSearchParams({...query,supportsAllDrives:'true'});
  const headers={Authorization:'Bearer '+token,...(extraHeaders||{})};
  if(source.resourceKey && /^[\w-]+$/.test(source.resourceKey))headers['X-Goog-Drive-Resource-Keys']=source.id+'/'+source.resourceKey;
  const response=await fetch(url,{headers,signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
  if(response.status===401){provider.clearDriveAccess();throw Object.assign(Error('A autorização do Google Drive expirou.'),{code:'drive/authorization-needed'});}
  if(!response.ok)throw Error(response.status===404?'O arquivo vinculado não está disponível para esta conta no Drive.':'O Google Drive não pôde ler o arquivo (HTTP '+response.status+').');
  return response;
}
async function metadata(source,signal){
  const response=await request(source,{fields:'id,name,version,modifiedTime,size,trashed,resourceKey,parents'},signal);
  const file=await response.json();
  if(file.trashed||file.id!==source.id||!file.version)throw Error('O projeto vinculado está indisponível no Drive.');
  if(PROJECT_NAME.test(file.name||''))rememberFolder(file.parents?.[0]);
  return {kind:'drive',id:file.id,resourceKey:file.resourceKey||source.resourceKey||'',name:file.name,parents:file.parents||[],
    version:String(file.version),lastModified:Date.parse(file.modifiedTime)||0,size:Number(file.size)||0};
}
async function read(source,signal){
  for(let attempt=0;attempt<2;attempt++){
    const response=await request(source,{alt:'media'},signal);
    const content=await response.blob();
    const checked=await metadata(source,signal);
    if(checked.version===source.version && checked.size===content.size)
      return {source:checked,file:new File([content],checked.name,{lastModified:checked.lastModified})};
    source=checked;
  }
  throw Error('O projeto mudou durante a leitura. Atualize novamente para abrir a versão completa.');
}
/* Project JSON can be decoded as it arrives. Avoid materializing a complete
   response Blob and reading it again through Android's document provider.
   The original read() API remains available to callers that need a File. */
async function readText(source,signal,onProgress){
  for(let attempt=1;attempt<=2;attempt++){
    const control=new AbortController(),started=performance.now();
    let timer,reader,finished=false,stalled=false,loaded=0,lastReport=0;
    const cancel=()=>control.abort();
    const arm=()=>{clearTimeout(timer);timer=setTimeout(()=>{stalled=true;control.abort();},90000);};
    const notify=force=>{
      const now=performance.now();if(!force&&now-lastReport<200)return;lastReport=now;
      onProgress?.({loaded,total:Number(source.size)||0,elapsedMs:now-started,attempt,phase:'download'});
    };
    if(signal?.aborted)throw abort();
    signal?.addEventListener('abort',cancel,{once:true});
    try{
      arm();notify(true);
      const response=await request(source,{alt:'media'},control.signal);
      const decoder=new TextDecoder('utf-8',{fatal:true}),parts=[];
      reader=response.body?.getReader?.();
      if(reader){
        while(true){
          const part=await reader.read();
          if(part.done)break;
          if(!part.value?.byteLength)continue;
          loaded+=part.value.byteLength;arm();
          parts.push(decoder.decode(part.value,{stream:true}));notify(false);
        }
        parts.push(decoder.decode());
      }else{
        const bytes=await response.arrayBuffer();loaded=bytes.byteLength;arm();
        parts.push(decoder.decode(bytes));
      }
      const elapsedMs=performance.now()-started;notify(true);
      if(control.signal.aborted)throw abort();
      const checked=await metadata(source,control.signal);
      if(checked.version===source.version&&checked.size===loaded&&loaded>0){
        finished=true;
        return {source:checked,name:checked.name,text:parts.join(''),stats:{bytes:loaded,elapsedMs,attempts:attempt}};
      }
      /* A changed revision needs a fresh, complete stream. Never concatenate
         bytes from different versions or mount an incomplete project. */
      if(checked.version===source.version)throw Error('O download do projeto ficou incompleto. Tente abrir novamente; o projeto atual foi mantido.');
      source=checked;
    }catch(error){
      if(stalled)throw Error('O download do Drive ficou 90 segundos sem receber dados. Tente abrir novamente; o projeto atual foi mantido.');
      if(signal?.aborted)throw abort();
      throw error;
    }finally{
      clearTimeout(timer);signal?.removeEventListener('abort',cancel);
      if(reader){if(!finished)try{await reader.cancel();}catch(_){}try{reader.releaseLock();}catch(_){}}
    }
  }
  throw Error('O projeto mudou durante o download. Abra novamente para receber uma única versão completa.');
}

/* Uma atualização feita fora do GeoMine chega ao Drive como um ARQUIVO NOVO na
   mesma pasta, com outro id, e não como nova revisão do arquivo vinculado.
   latest() procura nessa pasta o arquivo de projeto mais recente que tenha o
   mesmo projectId. Lê só o começo de cada candidato, onde o projectId fica, e
   devolve null quando não há nada mais novo ou quando a conta não autorizou a
   leitura da pasta (o chamador continua com o arquivo vinculado). */
const PROJECT_FILE=/\.(ccmgis|alagis|geocampo)$/i, DRIVE_ID=/^[\w-]{1,200}$/;
async function listFolder(parent,driveId,signal){
  const provider=drive(),token=await provider.driveAccess(false);
  const query={q:"'"+parent+"' in parents and trashed = false",orderBy:'modifiedTime desc',pageSize:'100',
    fields:'files(id,name,version,modifiedTime,size,resourceKey)',supportsAllDrives:'true',includeItemsFromAllDrives:'true'};
  if(driveId&&DRIVE_ID.test(driveId)){query.corpora='drive';query.driveId=driveId;}
  const url=new URL('https://www.googleapis.com/drive/v3/files');url.search=new URLSearchParams(query);
  const response=await fetch(url,{headers:{Authorization:'Bearer '+token},signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
  if(response.status===401){provider.clearDriveAccess();throw Error('Toque em ↻ ao lado do nome do projeto para reconectar ao Drive.');}
  if(!response.ok)throw Error('O Google Drive não listou a pasta do projeto (HTTP '+response.status+').');
  return (await response.json()).files||[];
}
async function head(source,bytes,signal){
  const response=await request(source,{alt:'media'},signal,{Range:'bytes=0-'+(bytes-1)});
  const reader=response.body?.getReader?.();
  if(!reader)return (await response.text()).slice(0,bytes);
  const decoder=new TextDecoder();let text='',size=0;
  // Se o servidor ignorar o Range, para de ler assim que tiver o começo.
  try{while(size<bytes){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;text+=decoder.decode(part.value,{stream:true});}}
  finally{try{await reader.cancel();}catch(_){}}
  return text;
}
async function latest(source,projectId,signal){
  if(!isSource(source)||typeof projectId!=='string'||!projectId)return null;
  const info=await (await request(source,{fields:'id,parents,driveId,modifiedTime'},signal)).json();
  const parent=info.parents?.[0];
  if(!parent||!DRIVE_ID.test(parent))return null;
  const base=Date.parse(info.modifiedTime)||0,time=f=>Date.parse(f.modifiedTime)||0;
  const newer=(await listFolder(parent,info.driveId,signal))
    .filter(f=>f.id!==source.id&&PROJECT_FILE.test(f.name||'')&&time(f)>base)
    .sort((a,b)=>time(b)-time(a)).slice(0,8);
  for(const file of newer){
    const candidate={kind:'drive',id:file.id,resourceKey:file.resourceKey||''};
    if(!isSource(candidate))continue;
    let text='';
    try{text=await head(candidate,4096,signal);}catch(error){if(error.name==='AbortError')throw error;continue;}
    const found=/"projectId"\s*:\s*"([^"\\]{1,200})"/.exec(text);
    if(found&&found[1]===projectId)
      return {...candidate,name:file.name,version:String(file.version||''),lastModified:time(file),size:Number(file.size)||0};
  }
  return null;
}
/* Leitura automática de um projeto aberto pelo seletor do aparelho: aceita
   somente nome e projectId iguais, sem escolher arbitrariamente entre cópias. */
async function find(hint,signal){
  if(!hint?.name||!hint.projectId)return null;
  const token=await drive().driveAccess(false),url=new URL('https://www.googleapis.com/drive/v3/files');
  url.search=new URLSearchParams({q:"name = '"+String(hint.name).replace(/\\/g,'\\\\').replace(/'/g,"\\'")+"' and trashed = false",
    pageSize:'25',fields:'files(id,name,version,modifiedTime,size,resourceKey)',supportsAllDrives:'true',includeItemsFromAllDrives:'true',corpora:'allDrives'});
  const response=await fetch(url,{headers:{Authorization:'Bearer '+token},signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
  if(!response.ok)throw Error('Não foi possível localizar o projeto no Google Drive (HTTP '+response.status+').');
  const matches=[];
  for(const file of (await response.json()).files||[]){
    const source={kind:'drive',id:file.id,resourceKey:file.resourceKey||''};if(!isSource(source))continue;
    const text=await head(source,4096,signal),id=/"projectId"\s*:\s*"([^"\\]{1,200})"/.exec(text)?.[1];
    if(id===hint.projectId)matches.push({...source,name:file.name,version:String(file.version||''),size:Number(file.size)||0});
  }
  return matches.length===1?matches[0]:null;
}
function rasterRanges(source){
  const size=Number(source.size),version=String(source.version||''),owner=root.GeoMineCloudProvider?.user?.uid;
  if(!owner||!isSource(source)||!version||!Number.isSafeInteger(size)||size<1)throw Error('Original do Drive sem identificação de tamanho ou versão.');
  const driveRef=Object.freeze({kind:'drive',id:source.id,resourceKey:source.resourceKey||'',version});
  const account=()=>{if(root.GeoMineCloudProvider?.user?.uid!==owner)throw abort();};
  let etag='',stale=false;
  function changed(){stale=true;return Object.assign(Error('A ortofoto mudou no Google Drive. Reabra o projeto para ler a versão atual.'),{code:'drive/original-changed'});}
  function checkAccess(){account();if(stale)throw changed();}
  async function readRange(start,end,signal){
    checkAccess();
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<=start||end>size||end-start>4*1048576)throw RangeError('Intervalo da ortofoto inválido.');
    if(signal?.aborted)throw abort();
    const controller=new AbortController(),cancel=()=>controller.abort(),count=end-start;
    let reader,complete=false,expired=false;
    const timer=setTimeout(()=>{expired=true;cancel();},45000);
    signal?.addEventListener('abort',cancel,{once:true});
    try{
      const r=await request(driveRef,{alt:'media'},controller.signal,{Range:'bytes='+start+'-'+(end-1)});
      const range=r.headers.get('Content-Range'),length=r.headers.get('Content-Length'),tag=r.headers.get('ETag');
      // Some browsers expose only the CORS-safelisted response headers. A 200
      // for a partial request is never consumed, even when Content-Length is hidden.
      if((r.status!==206&&!(r.status===200&&start===0&&end===size))||
        (range&&range.toLowerCase()!=='bytes '+start+'-'+(end-1)+'/'+size)||(length!==null&&Number(length)!==count))
        throw Error('O Google Drive não devolveu o intervalo solicitado da ortofoto.');
      if(etag&&tag&&etag!==tag)throw changed();
      reader=r.body?.getReader();
      if(!reader)throw Error('O navegador não abriu o trecho da ortofoto.');
      const bytes=new Uint8Array(count);let pos=0;
      for(;;){
        const part=await reader.read();if(part.done)break;
        if(pos+part.value.byteLength>count)throw Error('Intervalo da ortofoto maior que o solicitado.');
        bytes.set(part.value,pos);pos+=part.value.byteLength;
      }
      if(pos!==count)throw Error('Leitura incompleta da ortofoto no Google Drive.');
      // Pin the first strong entity tag to the selected Drive version. If CORS
      // hides it, authenticate the version after each read instead.
      if(!etag||!tag||tag.startsWith('W/')){
        const checked=await metadata(driveRef,controller.signal);
        if(checked.version!==version||checked.size!==size||(etag&&tag&&etag!==tag))throw changed();
        if(tag&&!tag.startsWith('W/'))etag=tag;
      }
      account();if(stale)throw changed();if(controller.signal.aborted)throw abort();
      complete=true;return bytes.buffer;
    }catch(error){if(expired)throw Error('O Google Drive demorou a responder à leitura da ortofoto.');throw error;}
    finally{
      clearTimeout(timer);signal?.removeEventListener('abort',cancel);
      if(!complete){cancel();if(reader)try{await reader.cancel();}catch(_){}}
      if(reader)reader.releaseLock();
    }
  }
  async function originalFile(signal){
    checkAccess();
    const result=await read({...driveRef,size},signal);account();
    if(result.source.version!==version||result.file.size!==size)throw changed();
    return result.file;
  }
  return Object.freeze({driveRef,checkAccess,name:source.name,size,lastModified:source.lastModified||Date.parse(source.modifiedTime)||0,readRange,originalFile});
}
root.GeoMineDriveProject={pick,isSource,metadata,read,readText,rasterRanges,latest,find,rememberFolder,lastFolder};
})(window);

