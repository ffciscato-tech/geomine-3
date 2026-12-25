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
  const provider=drive(),opening=options.openProject===true;
  const token=await provider.driveAccess(true,opening?{openProject:true}:undefined);
  /* iPad e celular: a janela Abrir do próprio GeoMine (drive-folder-browser.js),
     organizada e que volta na última pasta. O seletor do Google fica para o
     computador (pedido do usuário em 22/11/2026: "para PC não precisa") e
     para quando a pessoa o pede no rodapé da janela. */
  const own=root.GeoMineDriveFolderBrowser;
  if(own&&typeof own.pick==='function'&&((typeof root.fsApiOK==='function'&&!root.fsApiOK())||
    options.files==='import'||(opening&&root.GeoMineProjectTabSession?.androidDriveBrowser()))){
    try{
      const chosen=await own.pick({title:options.title||'Abrir projeto',parent:options.parent||lastFolder(),files:options.files,memoryKey:options.memoryKey,multiple:options.multiple,accept:options.accept});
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
async function request(source,query,signal,extraHeaders,priority='auto'){
  if(!isSource(source))throw Error('Vínculo do projeto com o Drive inválido.');
  const provider=drive(),token=await provider.driveAccess(false);
  const url=new URL('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(source.id));
  url.search=new URLSearchParams({...query,supportsAllDrives:'true'});
  const headers={Authorization:'Bearer '+token,...(extraHeaders||{})};
  if(source.resourceKey && /^[\w-]+$/.test(source.resourceKey))headers['X-Goog-Drive-Resource-Keys']=source.id+'/'+source.resourceKey;
  const response=await fetch(url,{headers,signal,priority,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
  if(response.status===401){provider.clearDriveAccess(token);throw Object.assign(Error('A autorização do Google Drive expirou.'),{code:'drive/authorization-needed'});}
  if(!response.ok){
    const retry=response.headers.get('Retry-After'),seconds=retry==null?NaN:Number(retry);
    const retryAfterMs=Number.isFinite(seconds)?Math.max(0,seconds*1000):Math.max(0,(Date.parse(retry)||0)-Date.now());
    throw Object.assign(Error(response.status===404?'O arquivo vinculado não está disponível para esta conta no Drive.':'O Google Drive não pôde ler o arquivo (HTTP '+response.status+').'),
      {retryable:response.status===429||response.status===408||response.status>=500,retryAfterMs});
  }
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
    if(checked.version===source.version && checked.size===content.size){
      let blob=content;
      if(PROJECT_NAME.test(checked.name)&&((await content.slice(0,48).text()).startsWith(root.GeoMineDriveParts.prefix))){
        blob=await root.GeoMineDriveParts.loadBlob(JSON.parse(await content.text()),signal);
      }
      return {source:checked,file:new File([blob],checked.name,{lastModified:checked.lastModified})};
    }
    source=checked;
  }
  throw Error('O projeto mudou durante a leitura. Atualize novamente para abrir a versão completa.');
}
/* Project JSON can be decoded as it arrives. Avoid materializing a complete
   response Blob and reading it again through Android's document provider.
   The original read() API remains available to callers that need a File. */
async function readText(source,signal,onProgress,options={}){
  // options.project: devolve o projeto já interpretado (data), sem montar o texto inteiro (project-stream.js)
  const partes=options.project?root.GeoMineProjectStream:null;
  for(let attempt=1;attempt<=2;attempt++){
    const control=new AbortController(),started=performance.now();
    let timer,reader,finished=false,stalled=false,loaded=0,lastReport=0,sink=null,copia=null,doAparelho=0;
    const cancel=()=>control.abort();
    const arm=()=>{clearTimeout(timer);timer=setTimeout(()=>{stalled=true;control.abort();},90000);};
    const notify=force=>{
      const now=performance.now();if(!force&&now-lastReport<200)return;lastReport=now;
      onProgress?.({loaded,total:Number(source.size)||0,local:doAparelho,elapsedMs:now-started,attempt,phase:'download'});
    };
    if(signal?.aborted)throw abort();
    signal?.addEventListener('abort',cancel,{once:true});
    try{
      arm();notify(true);
      const decoder=new TextDecoder('utf-8',{fatal:true}),parts=[];
      sink=partes?.sink({signal:control.signal})||null;
      const recebe=async bytes=>{if(sink)await sink.push(bytes);else parts.push(decoder.decode(bytes,{stream:true}));};
      /* Projeto grande num arquivo só: esta mesma versão pode já estar neste aparelho (project-local-copy.js). */
      const L=sink&&source.version?root.GeoMineProjectCopy:null,tamanho=Number(source.size)||0;
      const pacote=L&&L.doArquivo(source.id,source.version);
      if(L)copia=await L.abre({chave:source.id,nome:source.name,pacotes:[pacote],total:tamanho}).catch(()=>null);
      if(copia&&await copia.tem(pacote,0,tamanho)){
        for(let at=0;at<tamanho;at+=L.PARTE){
          const q=await copia.le(pacote,at,Math.min(tamanho,at+L.PARTE));if(!q)break;
          arm();await recebe(q);loaded+=q.length;doAparelho=loaded;notify(false);
        }
        // um pedaço estragado no meio: o que já entrou é descartado e o arquivo vem inteiro do Drive
        if(loaded!==tamanho){sink.abort();sink=partes.sink({signal:control.signal});loaded=doAparelho=0;}
      }
      const guardado=doAparelho>0;
      const response=guardado?null:await request(source,{alt:'media'},control.signal);
      let monte=copia&&!guardado?new Uint8Array(L.PARTE):null,cheio=0,posto=0;
      const guarda=async bytes=>{for(let i=0;monte&&i<bytes.length;){
        const n=Math.min(monte.length-cheio,bytes.length-i);monte.set(bytes.subarray(i,i+n),cheio);cheio+=n;i+=n;
        if(cheio===monte.length){await copia.guarda(pacote,posto,monte,{conferido:false});posto+=cheio;cheio=0;}
      }};
      reader=response?.body?.getReader?.();
      if(guardado){/* já lido do aparelho */}
      else if(reader){
        while(true){
          const part=await reader.read();
          if(part.done)break;
          if(!part.value?.byteLength)continue;
          loaded+=part.value.byteLength;arm();
          await recebe(part.value);await guarda(part.value);notify(false);
        }
      }else{
        const bytes=await response.arrayBuffer();loaded=bytes.byteLength;arm();
        await recebe(new Uint8Array(bytes));await guarda(new Uint8Array(bytes));
      }
      if(cheio)await copia.guarda(pacote,posto,monte.subarray(0,cheio),{conferido:false});
      monte=null;
      if(!sink)parts.push(decoder.decode());
      const elapsedMs=performance.now()-started;notify(true);
      if(control.signal.aborted)throw abort();
      const checked=await metadata(source,control.signal);
      if(checked.version===source.version&&checked.size===loaded&&loaded>0){
        finished=true;
        if(sink){
          let data=await sink.end();
          if(data?.geoMineDrive===1){
            const id=data.projectId??null;clearTimeout(timer);
            data=await root.GeoMineDriveParts.loadProject(data,signal,p=>{loaded=p.total;doAparelho=p.local||0;onProgress?.(p);},checked.name);
            if((data?.projectId??null)!==id)throw Error('A pasta de dados pertence a outro projeto.');
          }
          return {source:checked,name:checked.name,data,stats:{bytes:partes.bytes(data)||loaded,local:doAparelho,total:loaded,elapsedMs:performance.now()-started,attempts:attempt}};
        }
        let text=parts.join('');parts.length=0;
        if(text.startsWith(root.GeoMineDriveParts.prefix)){
          clearTimeout(timer);
          const blob=await root.GeoMineDriveParts.loadBlob(JSON.parse(text),signal,onProgress);
          text=await blob.text();loaded=blob.size;
        }
        return {source:checked,name:checked.name,text,stats:{bytes:loaded,elapsedMs:performance.now()-started,attempts:attempt}};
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
      clearTimeout(timer);signal?.removeEventListener('abort',cancel);if(!finished)sink?.abort();void copia?.fim(finished);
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
  if(response.status===401){provider.clearDriveAccess(token);throw Object.assign(Error('Toque em ↻ ao lado do nome do projeto para reconectar ao Drive.'),{code:'drive/authorization-needed'});}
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
  if(!newer.length)return null;
  const original=projectFileHeader(await head(source,4096,signal));
  if(original.project!==projectId)return null;
  for(const file of newer){
    const candidate={kind:'drive',id:file.id,resourceKey:file.resourceKey||''};
    if(!isSource(candidate))continue;
    let text='';
    try{text=await head(candidate,4096,signal);}catch(error){if(error.name==='AbortError')throw error;continue;}
    const candidateHeader=projectFileHeader(text);
    if(candidateHeader.project===projectId&&candidateHeader.branch===original.branch)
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
  let etag='',stale=false,local=null;
  function changed(){stale=true;return Object.assign(Error('A ortofoto mudou no Google Drive. Reabra o projeto para ler a versão atual.'),{code:'drive/original-changed'});}
  function checkAccess(){account();if(stale)throw changed();}
  function rangeTag(response,start,end){
    const range=response.headers.get('Content-Range'),length=response.headers.get('Content-Length'),tag=response.headers.get('ETag');
    const full=start===0&&end===size;
    if((response.status!==206&&!(response.status===200&&full))||
      (range&&range.toLowerCase()!=='bytes '+start+'-'+(end-1)+'/'+size)||
      (length!==null&&Number(length)!==end-start))throw Error('O Google Drive não devolveu o intervalo solicitado da ortofoto.');
    if(etag&&tag&&etag!==tag)throw changed();
    return tag;
  }
  async function confirmRange(tag,signal){
    // If CORS hides the entity tag, authenticate the Drive revision separately.
    if(!etag||!tag||tag.startsWith('W/')){
      await verifyRevision(signal);
      if(etag&&tag&&etag!==tag)throw changed();
      if(tag&&!tag.startsWith('W/'))etag=tag;
    }
    checked(signal);
  }
  function retryDelay(ms,signal){
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{signal?.removeEventListener('abort',stop);resolve();},ms);
      function stop(){clearTimeout(timer);reject(abort());}
      if(signal?.aborted)stop();
      else signal?.addEventListener('abort',stop,{once:true});
    });
  }
  async function copyToDevice(write,signal,resumeAccess){
    // A single HTTP response feeds bounded writes. Only the prefix accepted by
    // the writer can be reused if the transport breaks. The file stays private
    // and unpublished until its fingerprint and Drive revision pass verification.
    const blockSize=2*1024*1024;
    let saved=0;
    for(let attempt=0;;attempt++){
      checked(signal);
      const controller=new AbortController(),cancel=()=>controller.abort(),start=saved;
      let reader,complete=false,stalled=false,writing=false,writeError=null,delay=0,needsAccess=false;
      let buffer=new Uint8Array(Math.min(blockSize,size-saved)),used=0,lastActivity=performance.now();
      const watchdog=setInterval(()=>{
        if(!writing&&performance.now()-lastActivity>45000){stalled=true;cancel();}
      },2000);
      signal?.addEventListener('abort',cancel,{once:true});
      const flush=async()=>{
        checked(controller.signal);
        const count=used;
        writing=true;
        try{await write(buffer.buffer,saved);}
        catch(error){writeError=error;throw error;}
        finally{writing=false;lastActivity=performance.now();}
        saved+=count;used=0;
        // Worker-backed writers may transfer and detach the supplied buffer.
        const next=Math.min(blockSize,size-saved);
        if(next&&buffer.byteLength!==next)buffer=new Uint8Array(next);
      };
      try{
        const response=await request(driveRef,{alt:'media'},controller.signal,{Range:'bytes='+start+'-'+(size-1)},'high');
        const tag=rangeTag(response,start,size);
        reader=response.body?.getReader();
        if(!reader)throw Error('O navegador não abriu o fluxo da ortofoto.');
        lastActivity=performance.now();
        for(;;){
          const part=await reader.read();
          checked(controller.signal);
          if(part.done)break;
          if(!part.value.byteLength)continue;
          lastActivity=performance.now();
          if(part.value.byteLength>size-saved-used)throw Error('O Drive devolveu bytes além do tamanho da ortofoto.');
          let pos=0;
          while(pos<part.value.length){
            const n=Math.min(buffer.byteLength-used,part.value.length-pos);
            buffer.set(part.value.subarray(pos,pos+n),used);used+=n;pos+=n;
            if(used===buffer.byteLength&&saved+used<size)await flush();
          }
        }
        if(saved+used!==size)throw Object.assign(Error('O download da ortofoto foi interrompido.'),{retryable:true});
        await confirmRange(tag,controller.signal);
        await flush();
        checked(controller.signal);complete=true;return;
      }catch(error){
        checked(signal);
        if(writeError)throw writeError;
        const failure=stalled?Object.assign(Error('O Drive deixou de enviar a ortofoto.'),{retryable:true}):error;
        if(saved>0&&resumeAccess&&root.GeoMineDriveOriginals?.authRequired(failure))needsAccess=true;
        else{
          if(attempt>=2||!(failure.retryable||failure.name==='TypeError'))throw failure;
          delay=Math.max(300*(attempt+1),failure.retryAfterMs||0);
        }
      }finally{
        clearInterval(watchdog);signal?.removeEventListener('abort',cancel);
        if(!complete){cancel();if(reader)try{await reader.cancel();}catch(_){}}
        reader?.releaseLock();
      }
      if(needsAccess){await resumeAccess(signal);attempt--;}
      else await retryDelay(delay,signal);
    }
  }
  async function remoteRange(start,end,signal,priority){
    checkAccess();
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<=start||end>size||end-start>4*1048576)throw RangeError('Intervalo da ortofoto inválido.');
    if(signal?.aborted)throw abort();
    const controller=new AbortController(),cancel=()=>controller.abort(),count=end-start;
    let reader,complete=false,expired=false;
    const timer=setTimeout(()=>{expired=true;cancel();},45000);
    signal?.addEventListener('abort',cancel,{once:true});
    try{
      const r=await request(driveRef,{alt:'media'},controller.signal,{Range:'bytes='+start+'-'+(end-1)},priority);
      const tag=rangeTag(r,start,end);
      reader=r.body?.getReader();
      if(!reader)throw Error('O navegador não abriu o trecho da ortofoto.');
      const bytes=new Uint8Array(count);let pos=0;
      for(;;){
        const part=await reader.read();if(part.done)break;
        if(pos+part.value.byteLength>count)throw Error('Intervalo da ortofoto maior que o solicitado.');
        bytes.set(part.value,pos);pos+=part.value.byteLength;
      }
      if(pos!==count)throw Error('Leitura incompleta da ortofoto no Google Drive.');
      await confirmRange(tag,controller.signal);
      complete=true;return bytes.buffer;
    }catch(error){if(expired)throw Object.assign(Error('O Google Drive demorou a responder à leitura da ortofoto.'),{retryable:true});throw error;}
    finally{
      clearTimeout(timer);signal?.removeEventListener('abort',cancel);
      if(!complete){cancel();if(reader)try{await reader.cancel();}catch(_){}}
      if(reader)reader.releaseLock();
    }
  }
  function checked(signal){checkAccess();if(signal?.aborted)throw abort();}
  function useLocal(file){
    checkAccess();
    if(file?.size!==size||typeof file.slice!=='function')throw Error('A cópia local da ortofoto está incompleta.');
    local=file;
    if(S.img?._sourceRaw?.driveRef===driveRef)queueMicrotask(()=>orthoLocalPyramid.prepare(S.img));
  }
  async function verifyRevision(signal){
    checked(signal);
    const meta=await metadata(driveRef,signal);checked(signal);
    if(meta.version!==version||meta.size!==size)throw changed();
  }
  async function readRange(start,end,signal){
    checked(signal);
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<=start||end>size||end-start>4*1048576)throw RangeError('Intervalo da ortofoto inválido.');
    const saved=local;
    if(saved)try{
      const part=await root.GeoMineRasterSource.read(saved.slice(start,end),{signal,timeoutMs:45000});
      checked(signal);
      if(part.byteLength===end-start)return part;
      throw Object.assign(Error('A cópia local está incompleta.'),{name:'NotReadableError'});
    }catch(e){
      checked(signal);
      if(!['NotFoundError','NotReadableError','TimeoutError'].includes(e?.name))throw e;
      if(local===saved)local=null;
    }
    return remoteRange(start,end,signal,'high');
  }
  async function readBackground(start,end,signal,foreground=false){
    const grid=()=>typeof _orthoGrid!=='undefined'&&S.img?._sourceRaw?.driveRef?.id===driveRef.id?_orthoGrid:null;
    for(let failures=0;;){
      checked(signal);
      while(!foreground&&(root.GeoMineRasterImport?.stats().pendingBlocks||grid()?.isLoading?.()||grid()?._orthoRetryTiles?.size)){
        await new Promise(resolve=>setTimeout(resolve,100));checked(signal);
      }
      const activeGrid=foreground?null:grid(),part=new AbortController(),pause=()=>part.abort();
      // A pan or zoom needs bandwidth immediately, even halfway through a
      // low-priority copy chunk. Resume from its last complete chunk.
      activeGrid?.on('loading',pause);
      signal?.addEventListener('abort',pause,{once:true});
      try{return await remoteRange(start,end,part.signal,foreground?'high':'low');}
      catch(e){
        checked(signal);
        if(part.signal.aborted)continue;
        if(++failures>2||!(e.retryable||e.name==='TypeError'))throw e;
        await retryDelay(Math.max(300*failures,e.retryAfterMs||0),signal);
      }finally{activeGrid?.off('loading',pause);signal?.removeEventListener('abort',pause);}
    }
  }
  async function originalFile(signal){
    checked(signal);
    if(local){
      // Validate that the OPFS snapshot can still be opened for export.
      await readRange(0,1,signal);checked(signal);
      if(local)return local;
    }
    const result=await read({...driveRef,size},signal);account();
    if(result.source.version!==version||result.file.size!==size)throw changed();
    return result.file;
  }
  return Object.freeze({driveRef,checkAccess,name:source.name,size,lastModified:source.lastModified||Date.parse(source.modifiedTime)||0,readRange,readBackground,copyToDevice,verifyRevision,useLocal,get local(){return !!local;},get localFile(){checkAccess();return local;},originalFile});
}
root.GeoMineDriveProject={pick,isSource,metadata,read,readText,rasterRanges,latest,find,rememberFolder,lastFolder};
})(window);

