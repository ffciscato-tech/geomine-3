
/* ============================================================================
   SALVAR POR PARTES — sem montar o projeto inteiro como um texto só

   O que travava: saveProject fazia

       txt = JSON.stringify(projectData())

   e daí em diante tudo dependia dessa string única. Isso impõe dois limites.
   O duro é do motor: JSON.stringify não devolve string acima de 536.870.888
   caracteres (512 MiB) — passou disso, lança "Invalid string length" e não há
   destino que salve. O outro é de memória: mesmo abaixo do teto, a string, a
   cópia do autosave e o Blob coexistem, e a aba morre antes de gravar. Foi o
   que aconteceu aqui ao serializar o projeto de 510 MB: o renderizador caiu.

   Por causa disso o código recusava qualquer projeto acima de 380 MB — margem
   conservadora contra um limite que ele não conseguia medir. Só que o projeto
   Titan recortado tem 255 MB e, publicando um raster por critério, chega a
   ~460 MB: seria recusado sem necessidade.

   Aqui o JSON é emitido em PEDAÇOS — o cabeçalho, depois uma camada por vez,
   depois um raster por vez — e cada pedaço vai direto para o arquivo pelo
   fluxo de escrita da File System Access API. O maior objeto vivo passa a ser
   uma camada (~91 MB no Titan), não o projeto inteiro. O arquivo que sai é UM
   só, byte a byte no mesmo formato de antes.

   O teto de 512 MB continua valendo para REABRIR, porque JSON.parse também
   precisa de uma string única — por isso o aviso permanece, agora no limite
   real e não em 380 MB.

   Bloco ADITIVO. As originais ficam em window.saveProjectOriginal e
   window.autosaveNowOriginal.
   ========================================================================== */
(function(){
'use strict';
if(window.ALAGIS130){ console.info('[130] já instalado'); return; }
if(typeof window.saveProject!=='function' || typeof window.projectData!=='function'){
  console.warn('[130] saveProject/projectData ausentes — bloco ignorado'); return; }
window.ALAGIS130=1;
window.saveProjectOriginal=window.saveProject;
window.autosaveNowOriginal=window.autosaveNow;

const TETO=536870888;                 /* limite de string do motor */
const GRANDES=['layers','rasters','solidos'];   /* as listas que pesam (sólidos levam a geometria) */
const TETO_IDB=200*1048576;           /* acima disto, sem cópia no navegador */
const draftKey=(projectId,branch)=>typeof autosaveStorageKey==='function'
  ?autosaveStorageKey(projectId,branch):'autosave';
const HANDLE_WRITE_QUEUES=new WeakMap();

/* Gerador dos pedaços. Cada `yield` é um texto pequeno o bastante para
   existir sozinho; nenhum deles é o projeto inteiro. */
function* projectPedacos(d){
  const leve={};
  Object.keys(d).forEach(k=>{ if(GRANDES.indexOf(k)<0) leve[k]=d[k]; });
  const cab=JSON.stringify(leve);
  yield cab.slice(0,-1);                       /* tira o '}' final */
  let primeiro=(cab==='{}');                   /* nada saiu ainda: sem vírgula */
  for(const k of GRANDES){
    if(d[k]===undefined) continue;
    yield (primeiro?'':',')+'"'+k+'":[';
    primeiro=false;
    const arr=d[k]||[];
    for(let i=0;i<arr.length;i++){
      if(i) yield ',';
      yield JSON.stringify(arr[i]);
    }
    yield ']';
  }
  yield '}';
}

/* Escreve os pedaços direto no arquivo e confere o tamanho gravado, do mesmo
   jeito que fileHandleWriteVerified faz — mas sem nunca ter o todo em mãos. */
async function gravaPorPartesDireto(handle,d,rotulo,aoAndar,somenteNovo){
  const enc=new TextEncoder();
  let w=null, bytes=0, n=0,phase='open';
  try{
    w=await (somenteNovo?handle.createWritable({mode:'exclusive'}):handle.createWritable());
    if(somenteNovo)await verificaArquivoNovo(handle,null);
    phase='write';
    for(const p of projectPedacos(d)){
      const u=enc.encode(p);
      await w.write(u);
      bytes+=u.length;
      if((++n & 63)===0 && aoAndar) aoAndar(bytes);
    }
    phase='close';await w.close(); w=null;phase='verify';
    if(typeof projectVerifyFileBytes!=='function')throw new Error('verificação do conteúdo do projeto indisponível');
    let salvo;
    if(window.GeoMineSaveVerification)salvo=await GeoMineSaveVerification.verify(handle,bytes,()=>projectPedacos(d),rotulo);
    else{
      salvo=await handle.getFile();
      if(salvo.size!==bytes)throw new Error('gravado '+salvo.size+' bytes; esperado '+bytes+(rotulo?' em '+rotulo:''));
      await projectVerifyFileBytes(salvo,projectPedacos(d),rotulo);
    }
    return {file:salvo, bytes};
  }catch(e){
    if(w&&typeof w.abort==='function'){ try{ await w.abort(); }catch(_){} }
    throw window.GeoMineSaveVerification?GeoMineSaveVerification.failure(e,phase):e;
  }
}

/* Cliques sucessivos em Salvar usam uma fila por FileSystemFileHandle. Isso
   evita dois createWritable concorrentes sem atrasar a abertura do seletor. */
async function gravaPorPartes(handle,d,rotulo,aoAndar,somenteNovo=false){
  const anterior=HANDLE_WRITE_QUEUES.get(handle)||Promise.resolve();
  let atual;
  atual=anterior.catch(()=>{}).then(()=>gravaPorPartesDireto(handle,d,rotulo,aoAndar,somenteNovo));
  HANDLE_WRITE_QUEUES.set(handle,atual);
  try{return await atual;}
  finally{if(HANDLE_WRITE_QUEUES.get(handle)===atual)HANDLE_WRITE_QUEUES.delete(handle);}
}

/* Sem seletor de pasta (Firefox/Safari/file://) resta o download, que precisa
   de um Blob. O Blob aceita mais que uma string, e é montado a partir dos
   mesmos pedaços — o texto único continua não existindo. */
function projectBlob(d){
  const ch=[];
  for(const p of projectPedacos(d)) ch.push(p);
  return new Blob(ch,{type:'application/octet-stream'});
}
window.projectPedacos=projectPedacos;
window.projectBlobPorPartes=projectBlob;

/* Cópia de uma ação explícita de Salvar, inclusive se o destino falhar ou
   for apenas um download não confirmado. O snapshot já é independente do
   estado vivo; arquivo e recuperação representam exatamente a mesma versão. */
async function guardaCopiaManual(d,key,ownerUid,name,knownBytes,blob){
  if(knownBytes>TETO_IDB)return false;
  try{
    if(!blob){
      const parts=[],enc=new TextEncoder();let size=0;
      for(const part of projectPedacos(d)){
        size+=enc.encode(part).byteLength;
        if(size>TETO_IDB)return false;
        parts.push(part);
      }
      blob=new Blob(parts,{type:'application/octet-stream'});
    }
    if(blob.size>TETO_IDB)return false;
    // IndexedDB can persist the immutable Blob directly. Turning a large
    // vector project into another JS string duplicates it and blocks the UI.
    await idbSet(key,{projectId:d.projectId||null,ownerUid,name,at:new Date().toISOString(),blob});
    const button=document.getElementById('btnRestore');if(button)button.style.display='';
    return true;
  }catch(error){
    if(typeof cmdLog==='function')cmdLog('cópia de recuperação não gravada: '+(error.message||error),'avisa');
    return false;
  }
}

/* Resolução das superfícies escolhida uma vez por projeto neste aparelho, para
   o Salvar no Drive não repetir a pergunta a cada gravação. */
const CHAVE_RESOLUCAO='geomine.salvar.resolucao.v1:';
function resolucaoLembrada(projectId){
  try{
    const v=localStorage.getItem(CHAVE_RESOLUCAO+(projectId||''));
    if(v==='nativa')return {cell:null};
    const n=Number(v);return v&&n>0?{cell:n}:null;
  }catch(_){return null;}
}
function lembraResolucao(projectId,cell){
  try{localStorage.setItem(CHAVE_RESOLUCAO+(projectId||''),cell==null?'nativa':String(cell));}catch(_){}
}

function nomeLocalDaCopia(name){
  const stem=String(name).replace(/\.(ccmgis|geocampo|alagis)$/i,'')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').trim()||'Projeto';
  return stem+' - cópia.ccmgis';
}
async function verificaArquivoNovo(handle,origem){
  if(handle===origem||(origem&&await handle.isSameEntry?.(origem)))
    throw Error('Este é o arquivo original. Escolha um nome novo para a cópia.');
  if((await handle.getFile()).size>0)
    throw Error('Esse arquivo já existe. Escolha um nome novo para a cópia.');
}
/* SALVAR COMO: PRIMEIRO O DESTINO (25/12/2026: "a opção de salvar como tem que ter a opção também de salvar no computador ou
   no iPad"). Com a conta do Google ligada, o Salvar Como ia direto para o Drive, e no iPad a cópia local só existia na busca
   de comandos. Agora ele pergunta na mesma janela das imagens: Google Drive ou neste aparelho.
   - Computador: a caixa do sistema escolhe a pasta e o nome, e os próximos Salvar gravam nesse arquivo.
   - iPad e navegador sem essa caixa: não dá para regravar um arquivo local. O GeoMine prepara a cópia e a entrega (folha do
     sistema, "Salvar em Arquivos", ou Downloads); o projeto em tela continua ligado ao arquivo de onde veio, e a cópia leva
     outro `projectFileBranch`, para o Salvar dela nunca cair em cima do original. */
function nomeDoAparelho(){
  const ua=navigator.userAgent||'';
  if(/iPhone|iPod/.test(ua))return 'iPhone';
  if(/iPad/.test(ua)||/Mac/i.test(ua+' '+(navigator.platform||''))&&navigator.maxTouchPoints>1)return 'iPad';
  return typeof geoMineTabletBrowser==='function'&&geoMineTabletBrowser()?'aparelho':'computador';
}
function escolheDestinoDoProjeto(nome,comSeletor){
  const aparelho=nomeDoAparelho();
  return window.GeoMineProjectOpenSource.open({imagem:{titulo:'Salvar como',nome,aparelho:'Neste '+aparelho,
    aparelhoInfo:comSeletor?'Escolher a pasta no '+aparelho:'Guardar uma cópia no '+aparelho,
    drive:()=>'drive',device:()=>'aparelho',cancelar:()=>null}});
}
/* A cópia pronta espera um toque: o sistema só abre a folha de salvar (ou o download) num toque recente, e montar um projeto
   grande leva mais do que isso. Resolve com {como,nome}, ou null se a pessoa desistir. */
function entregaNoAparelho(blob,nome){
  const aparelho=nomeDoAparelho(),ext=/\.(ccmgis|geocampo|alagis)$/i;
  const arquivo=n=>new File([blob],n,{type:'application/octet-stream'});
  // (no Android a folha de compartilhar troca o nome e o tipo do projeto; ver download())
  let escolhe=false;
  try{escolhe=/^iP/.test(aparelho)&&typeof navigator.share==='function'&&navigator.canShare?.({files:[arquivo('projeto.ccmgis')]})===true;}catch(_){}
  return new Promise(resolve=>{
    const bg=document.createElement('div');bg.id='gmProjetoNoAparelho';bg.className='modal-bg on';bg.setAttribute('data-gm-no-dirty','');
    bg.innerHTML='<div class="modal" role="dialog" aria-modal="true" aria-labelledby="gmProjetoNoAparelhoTitulo">'+
      '<div class="modal-h"><b id="gmProjetoNoAparelhoTitulo"></b><div style="flex:1"></div><button type="button" class="tbtn" data-cancela aria-label="Fechar">✕</button></div>'+
      '<div class="modal-b"><label><span>Nome da cópia</span><span class="gm-nome"><input type="text" autocomplete="off" autocapitalize="off" spellcheck="false"><span>.ccmgis</span></span></label>'+
      '<p class="gm-erro" role="alert" hidden></p>'+
      '<button type="button" class="tbtn gm-principal" data-como="pasta">Escolher a pasta…</button>'+
      '<button type="button" class="tbtn" data-como="downloads">Guardar em Downloads</button>'+
      '<p class="hint"></p></div></div>';
    const $=s=>bg.querySelector(s),campo=$('input'),erro=$('.gm-erro'),pasta=$('[data-como="pasta"]'),baixa=$('[data-como="downloads"]');
    $('#gmProjetoNoAparelhoTitulo').textContent='Guardar no '+aparelho;
    campo.value=nome.replace(ext,'');
    $('.hint').textContent='Cópia pronta: '+(blob.size<1048576?Math.max(1,Math.round(blob.size/1024))+' KB':(blob.size/1048576).toFixed(1).replace('.',',')+' MB')+'.'+
      (escolhe?' Em “Escolher a pasta”, toque em “Salvar em Arquivos” e indique o lugar.':'');
    if(!escolhe){pasta.remove();baixa.classList.add('gm-principal');}
    let feito=false,ocupado=false;
    const fim=valor=>{if(feito)return;feito=true;document.removeEventListener('keydown',teclas,true);bg.remove();resolve(valor);};
    const avisa=texto=>{erro.textContent=texto;erro.hidden=!texto;};
    const teclas=e=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();fim(null);}};
    const nomeCerto=()=>{
      const n=campo.value.trim().replace(ext,'').trim();
      if(n&&!/[<>:"/\\|?*\x00-\x1f]/.test(n)){avisa('');return n+'.ccmgis';}
      avisa(n?'O nome não pode ter < > : " / \\ | ? *':'Escreva um nome para a cópia.');campo.focus();return '';
    };
    pasta.onclick=async()=>{
      const n=nomeCerto();if(!n||ocupado)return;
      ocupado=true;
      try{await navigator.share({files:[arquivo(n)]});fim({como:'pasta',nome:n});}
      catch(e){if(e?.name!=='AbortError')avisa('Não foi possível abrir a escolha da pasta. Use “Guardar em Downloads”.');}
      finally{ocupado=false;}
    };
    baixa.onclick=async()=>{
      const n=nomeCerto();if(!n||ocupado)return;
      ocupado=true;
      try{await download(blob,n,{reportResult:true,skipPicker:true});fim({como:'downloads',nome:n});}
      catch(e){avisa('Não foi possível guardar a cópia: '+(e?.message||e));}
      finally{ocupado=false;}
    };
    campo.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();(escolhe?pasta:baixa).click();}});
    $('[data-cancela]').onclick=()=>fim(null);
    document.addEventListener('keydown',teclas,true);
    document.body.append(bg);(escolhe?pasta:baixa).focus({preventScroll:true});
  });
}
window.saveProject=async function(salvarComo,opcoes){
  /* opcoes.copiaLocal: comando explícito "Baixar cópia do projeto" — a única
     forma de o projeto sair por download onde o Salvar grava no Google Drive. */
  const copiaLocal=!!(opcoes&&opcoes.copiaLocal===true);let driveExplicito=opcoes?.drive===true;
  if(driveExplicito&&!window.GeoMineDriveSave?.available()){toast('Entre com sua conta Google para salvar o projeto no Drive.');return false;}
  const saveTarget=window.GeoMineProjectSaveTarget;
  const seletorDeGravacao=saveTarget?saveTarget.available():!!(window.showSaveFilePicker&&(typeof fsApiOK!=='function'||fsApiOK()));
  let noAparelho=false;      // Salvar Como › Neste computador / Neste iPad
  if(salvarComo===true&&!copiaLocal&&!driveExplicito&&window.GeoMineDriveSave?.available()&&window.GeoMineProjectOpenSource){
    const nome=(S.auto&&S.auto.name)||S.currentProjectName||(S.projectMeta&&S.projectMeta.name)||'Projeto';
    const destino=await escolheDestinoDoProjeto(typeof projectNameDisplay==='function'?projectNameDisplay(nome)||nome:nome,seletorDeGravacao);
    if(destino==='drive')driveExplicito=true;else if(destino==='aparelho')noAparelho=true;
    else{toast('Salvamento cancelado');return false;}
  }
  const entrega=noAparelho&&!seletorDeGravacao;
  if(copiaLocal)salvarComo=true;
  /* TEMPO DE CADA ETAPA NO PAINEL COMANDOS (29/11/2026: "mais de 10 minutos para um arquivo de
     200 MB"). Só mede e escreve; não muda o arquivo nem a ordem do Salvar. */
  const etapas=[];let marcaT=performance.now();
  const etapa=(nome,extra)=>{const agora=performance.now();etapas.push([nome,agora-marcaT,extra||'']);marcaT=agora;};
  const seg=ms=>ms>=60000?Math.floor(ms/60000)+' min '+Math.round(ms%60000/1000)+' s':(ms/1000).toFixed(1).replace('.',',')+' s';
  const relataEtapas=ok=>{try{
    if(typeof cmdLog!=='function'||!etapas.length)return;
    const total=etapas.reduce((t,e)=>t+e[1],0);
    cmdLog('Salvar — tempo de cada etapa ('+(ok?'gravado':'não gravado')+', total '+seg(total)+'): '+
      etapas.map(e=>e[0]+' '+seg(e[1])+(e[2]?' ('+e[2]+')':'')).join(' · '),'info');
  }catch(_){}};
  /* Navegador sem seletor de arquivos para escrita (iPad, Safari, Firefox):
     não há como vincular o arquivo escolhido pelo seletor do aparelho. O Salvar
     grava direto no Google Drive (abaixo); o aviso de vínculo só vale onde o
     navegador tem seletor de arquivos para escrita. */
  // A reabertura do original usa o seletor de leitura do desktop. Ao abrir
  // pelo Android, Salvar segue para o destino de escrita suportado pelo aparelho.
  if(!driveExplicito&&!copiaLocal&&salvarComo!==true&&window.GeoMineProjectFile?.needsReconnect()&&
      fsApiOK()&&fsHandlesOK()&&typeof window.showOpenFilePicker==='function'){
    try{await GeoMineProjectFile.reconnect();}
    catch(error){toast(error.name==='AbortError'?'Vinculação cancelada; alterações mantidas em tela.':error.message);return false;}
  }
  const handleAtual=driveExplicito||copiaLocal?null:(window.GeoMineProjectFile?.currentHandle()||(S.auto&&S.auto.handle));
  const pediuSalvarComo=salvarComo===true;
  salvarComo = (salvarComo===true)||!handleAtual;
  const projectIdAtual=S.projectId||null,
    geracaoAtual=window.GeoMineSessionAutosave?.state?.generation;
  const donoCopia=typeof autosaveOwnerUid==='function'?autosaveOwnerUid():null;
  const copiaNomeada=pediuSalvarComo&&!copiaLocal&&!entrega;
  const ramoAtual=S.projectFileBranch||null;
  const ramoDoArquivo=copiaNomeada||entrega?crypto.randomUUID():ramoAtual;
  const chaveCopia=draftKey(projectIdAtual,ramoDoArquivo);
  const mesmoProjeto=()=> (S.projectId||null)===projectIdAtual&&
    window.GeoMineSessionAutosave?.state?.generation===geracaoAtual&&
    (typeof autosaveOwnerUid!=='function'||autosaveOwnerUid()===donoCopia);
  // Vínculo com o destino escolhido. Um download não confirmado fica sem handle.
  const vincularDestino=(nome,handle,origem)=>{
    if(!mesmoProjeto())return;
    S.projectFileBranch=ramoDoArquivo;
    startAutosave(nome,handle,origem);
  };
  const base=(S.auto&&S.auto.name)||S.currentProjectName||(S.projectMeta&&S.projectMeta.name)||'projeto';
  let fname=salvarComo
      ? String(base).replace(/[^\w.\-]/g,'_').replace(/\.(ccmgis|geocampo|alagis)$/i,'')+'.ccmgis'
      : ((handleAtual&&handleAtual.name)||(S.auto&&S.auto.name)||'projeto.ccmgis');

  /* Abrir o seletor ainda no gesto do usuário, antes de sincronizações e
     serializações demoradas. Uma falha na escrita do destino escolhido não
     deve ser disfarçada como sucesso de um download em outra pasta. */
  let destinoNovo=null;
  if(!salvarComo&&!await ensureRW(handleAtual,true)){
    toast('Sem permissão para atualizar '+fname+'. Autorize a escrita ou use Salvar Como.');return false;
  }
  if(copiaNomeada||entrega)fname=nomeLocalDaCopia(base);
  /* GRAVAÇÃO DIRETA NO GOOGLE DRIVE (drive-project-save.js)
     Sem seletor de arquivos para escrita (iPad) ou com o projeto vinculado ao
     Drive, Salvar grava em cima do arquivo original e Salvar Como cria o
     arquivo na pasta escolhida do Drive. A autorização e a escolha acontecem
     aqui, ainda dentro do toque. Nunca vira download: o usuário definiu que
     salvar é gravar no arquivo, como em qualquer programa de mesa. Se o Drive
     falhar, o Salvar avisa o motivo e as alterações continuam em tela. */
  let planoDrive=null,vinculoDrive=false;
  try{vinculoDrive=!!window.GeoMineDriveProject?.isSource(window.GeoMineProjectTabSession?.bindingFor?.(projectIdAtual)?.source);}catch(_){}
  if(!copiaLocal&&!noAparelho&&!handleAtual&&window.GeoMineDriveSave?.available()&&(driveExplicito||!seletorDeGravacao||vinculoDrive||(!pediuSalvarComo&&S.projectMeta?.driveFolder?.id))){
    try{
      /* No Drive o nome não precisa ser "limpo": vale o nome do projeto como a pessoa o vê. */
      planoDrive=await GeoMineDriveSave.prepare({saveAs:pediuSalvarComo||(driveExplicito&&!vinculoDrive),copyOnly:copiaNomeada,name:String(base).replace(/\.(ccmgis|geocampo|alagis)$/i,'')+'.ccmgis',projectId:projectIdAtual,branch:ramoAtual,newProjectFolder:(S.projectMeta&&S.projectMeta.driveFolder)||null});
      fname=planoDrive.name||fname;
    }catch(error){
      if(error&&error.name==='AbortError'){toast('Salvamento cancelado');return false;}
      console.warn('[130] Google Drive:',error);
      const motivo=String(error&&error.message||error).replace(/\s+$/,'');
      toast('Não foi possível gravar no Google Drive: '+motivo+(/[.!?]$/.test(motivo)?'':'.')+' O projeto não foi salvo; as alterações continuam em tela. Toque em Salvar para tentar de novo.');
      if(typeof cmdLog==='function')cmdLog('Salvar no Google Drive falhou: '+motivo+' — nada foi alterado no Drive. Se a falha persistir, o comando “Baixar cópia do projeto” (busca de comandos) guarda o trabalho neste aparelho.','avisa');
      return false;
    }
    if(!mesmoProjeto()){toast('O projeto mudou; salvamento cancelado.');return false;}
    etapa('preparar o Drive');
  }
  if(!planoDrive&&salvarComo&&seletorDeGravacao){
    const opt={suggestedName:fname,excludeAcceptAllOption:true,
      types:[{description:'Projeto CCMGIS',accept:{'application/x-ccmgis':['.ccmgis']}}]};
    if(handleAtual)opt.startIn=handleAtual;else if(S._lastSaved)opt.startIn=S._lastSaved;
    try{
      destinoNovo=await (saveTarget?saveTarget.pick(opt):pickSaveFile(opt));
      if(copiaNomeada)await verificaArquivoNovo(destinoNovo,handleAtual);
      fname=destinoNovo.name||fname;
    }catch(error){
      if(error&&error.name==='AbortError'){toast('Salvamento cancelado');return false;}
      if(copiaNomeada){toast('Salvar como: '+(error?.message||error));return false;}
      console.warn('[130] seletor indisponível',error);
    }
  }else if(!planoDrive&&copiaNomeada){
    const ext=/\.(ccmgis|geocampo|alagis)$/i;
    const resposta=window.prompt('Nome da cópia para baixar (.ccmgis)',fname.replace(ext,''));
    if(resposta===null)return false;
    const nome=resposta.trim().replace(ext,'').trim();
    if(!nome||/[<>:"/\\|?*\x00-\x1f]/.test(nome)||nome.localeCompare(String(base).replace(ext,''),'pt-BR',{sensitivity:'accent'})===0){
      toast('Escolha um nome de arquivo válido e diferente do original.');return false;
    }
    fname=nome+'.ccmgis';
  }
  if(!mesmoProjeto()){toast('O projeto mudou; salvamento cancelado.');return false;}

  if((S.rasters||[]).some(r=>r&&r.d&&!r.tinPuro)||S.img){
    showLoad('Verificando vínculos dos rasters; reutilizando os arquivos existentes…');
    try{
      /* No Drive não existe "pasta de projeto" local: não pede pasta nem avisa
         da cópia nativa pendente — o TIFF original continua onde está. */
      // (o projeto que veio do Drive e a cópia entregue no iPad também não têm: os originais seguem onde estão)
      const semPastaLocal=!!planoDrive||copiaLocal||entrega||noAparelho&&vinculoDrive,pedePasta=!!salvarComo&&!semPastaLocal;
      const sync=typeof projectSyncNativeSources==='function'
        ?await projectSyncNativeSources(pedePasta):await projectSyncNativeRasters(pedePasta);
      if(sync&&!sync.ok&&!semPastaLocal)
        toast('Projeto será salvo com a prévia interna; a cópia GeoTIFF nativa aguarda uma pasta de projeto.');
    }catch(e){ console.warn('[130] sync nativo',e); }
    etapa('conferir os rasters');
  }
  if(!mesmoProjeto()){hideLoad();toast('O projeto mudou; salvamento cancelado.');return false;}

  S._saveTargetCell=null;
  const semPasta = (typeof fsApiOK==='function') ? !fsApiOK() : !window.showSaveFilePicker;
  /* RESOLUÇÃO DAS SUPERFÍCIES: O SALVAR SÓ PERGUNTA QUANDO PRECISA
     Regra do usuário: as superfícies vão sempre na resolução nativa; e salvar
     não deve abrir outra janela (22/11/2026). A janela "Resolução das
     superfícies ao salvar" aparecia no primeiro Salvar de todo projeto acima
     de 60 MB no tablet (180 MB no computador) e em todo Salvar Como, mesmo com
     a resolução nativa cabendo com folga — e ela já vinha marcada.
     Agora a resolução nativa é gravada sem perguntar enquanto o projeto couber
     com folga: até 250 MB no tablet e no celular, até 380 MB no computador.
     A janela continua existindo em dois casos:
     - o projeto passa desse peso (a nativa pode não caber ou não ser segura):
       pergunta UMA vez por projeto no Drive e reutiliza a resposta; Salvar
       Como pergunta de novo;
     - a pessoa já escolheu uma resolução reduzida para este projeto neste
       aparelho: o Salvar continua usando essa escolha e o Salvar Como
       pergunta, para ela poder voltar à nativa. */
  const limiar = semPasta ? (planoDrive ? 60 : 25) : 180;
  const semPergunta = semPasta ? 250 : 380;
  const pesoNativo = (S.rasters||[]).length ? estimaPesoMB(null) : 0;
  const lembrada = planoDrive ? resolucaoLembrada(projectIdAtual) : null;
  const reduzida = !!lembrada && lembrada.cell!=null;
  if(pesoNativo > limiar && lembrada && !pediuSalvarComo && estimaPesoMB(lembrada.cell) <= 380){
    S._saveTargetCell=lembrada.cell;
  }else if(pesoNativo > limiar && (pesoNativo > semPergunta || reduzida)){
    const alvo=await escolheResolucaoSalvar(semPasta);
    if(!mesmoProjeto()){hideLoad();toast('O projeto mudou; salvamento cancelado.');return false;}
    if(alvo===false){S._saveTargetCell=null;hideLoad();return false;}
    if(planoDrive)lembraResolucao(projectIdAtual,alvo);
    S._saveTargetCell=alvo;
  }

  showLoad('Gravando projeto por partes…');
  await new Promise(r=>setTimeout(r,30));

  let d,snapshotContext,snapshotBlob=null,driveSnapshot=null;
  try{
    /* As escolhas de raster e de destino podem ceder a execução. Se nesse
       intervalo outro projeto foi aberto, nunca serializamos o novo conteúdo
       para o handle capturado do projeto anterior. */
    if(!mesmoProjeto())throw new Error('o projeto mudou durante a preparação; salvamento cancelado');
    const imagensPerfil=await profImagensParaGravar();
    if(!mesmoProjeto())throw new Error('O projeto mudou durante a preparação das imagens.');
    d=projectData({borrowGeometry:!!planoDrive||entrega,imagensPerfil});d.projectFileName=fname;d.projectFileBranch=ramoDoArquivo;
    if(planoDrive||entrega){      // (a cópia do iPad é montada do mesmo jeito: um item de cada vez, sem duplicar o projeto na memória)
      // Capture AND serialize in the same synchronous turn. No event/await
      // can edit borrowed geometry before it becomes an immutable Blob.
      // The uploader/recovery use only this Blob, never those live features.
      const captura=GeoMineDriveParts.capture(d);snapshotBlob=captura.blob;if(planoDrive)driveSnapshot=captura;
      d={projectId:d.projectId,workCRS:d.workCRS,rasters:d.rasters.map(q=>({
        rid:q.rid,d:{nc:q.d?.nc,nr:q.d?.nr,cs:q.d?.cs,csy:q.d?.csy,xll:q.d?.xll,yll:q.d?.yll}
      }))};
    }
    snapshotContext={project:projectIdAtual,generation:geracaoAtual,
      version:window.GeoMineSessionAutosave?.state?.version,owner:donoCopia};
    etapa('montar o arquivo',snapshotBlob?(snapshotBlob.size/1048576).toFixed(0)+' MB':'');
  }
  catch(e){
    hideLoad();if(mesmoProjeto())S._saveTargetCell=null;
    toast('Falha ao preparar o projeto — '+(e&&e.message||e));
    return false;
  }

  const andar=b=>showLoad('Gravando… '+(b/1048576).toFixed(0)+' MB');
  let bytes=snapshotBlob?.size||0,salvo=false,entregue=false;
  try{
    if(!salvarComo){
      if(!await ensureRW(handleAtual,true)) throw new Error('permissão de escrita recusada para '+fname);
      const r=await gravaPorPartes(handleAtual,d,fname,andar);
      bytes=r.bytes;
      if(mesmoProjeto())startAutosave((handleAtual.name||fname),handleAtual);
      toast('Projeto atualizado em '+(handleAtual.name||fname)+' ('+(bytes/1048576).toFixed(1)+' MB)');
    } else if(planoDrive){
      bytes=snapshotBlob.size;
      const origem=await GeoMineDriveSave.commitProject(planoDrive,driveSnapshot,
        (feito,total)=>showLoad('Gravando no Google Drive… '+Math.round(100*feito/Math.max(1,total))+'% de '+(total/1048576).toFixed(1)+' MB'),
        ()=>{if(!mesmoProjeto())throw Error('O projeto mudou durante a gravação.');},titulo=>showLoad(titulo));
      { const ms=performance.now()-marcaT,st=origem.stats||{},enviados=st.uploaded??bytes;
        etapa('enviar ao Google Drive',(enviados/1048576).toFixed(2)+' MB de '+(bytes/1048576).toFixed(1)+' MB do projeto'+
          (st.full?' · arquivo completo para preservar o acesso':(' · '+st.reused+' blocos reutilizados'))+' a '+(enviados*8/1e6/Math.max(ms/1000,0.001)).toFixed(1).replace('.',',')+' Mbps'+
          (st.partes?', '+st.partes+' partes':'')+(st.retomadas?', '+st.retomadas+' retomada(s) por falha de rede':'')+(st.maisLenta?', parte mais lenta '+seg(st.maisLenta):''));
        delete origem.stats; }
      vincularDestino(origem.name||fname,null,origem);
      toast((planoDrive.mode==='create'?'Projeto salvo no Google Drive como ':'Projeto atualizado no Google Drive: ')+(origem.name||fname)+' ('+(bytes/1048576).toFixed(1)+' MB)');
    } else if(destinoNovo&&await (async()=>{
      /* navegador que mostra o seletor mas recusa gravar no arquivo escolhido
         (painel do app Claude, outros Electron): cai no download logo abaixo */
      const h=destinoNovo;let r;
      try{r=await gravaPorPartes(h,d,fname,andar,copiaNomeada);}
      catch(e){if(typeof fsMarcaRecusa==='function'&&fsMarcaRecusa(e)&&!copiaNomeada)return false;throw e;}
      bytes=r.bytes;
      lembraLocal(h);
      vincularDestino(h.name||fname,h);
      toast('Projeto salvo como '+h.name+' ('+(bytes/1048576).toFixed(1)+' MB)');
      return true;
    })()){
      /* gravado no destino escolhido */
    } else if(entrega){
      hideLoad();
      const copia=await entregaNoAparelho(snapshotBlob,fname);
      if(!copia){toast('Salvamento cancelado');return false;}
      entregue=true;
      toast((copia.como==='pasta'?'Cópia entregue para guardar no ':'Cópia enviada para Downloads, no ')+nomeDoAparelho()+': '+copia.nome+'. '+
        (vinculoDrive?'O projeto em tela continua no arquivo do Google Drive: é nele que o Salvar grava.':'O projeto em tela continua o mesmo: use Salvar para gravar as alterações dele.'));
      return false;      // a cópia saiu, mas as alterações do projeto em tela continuam por gravar
    } else {
      snapshotBlob=projectBlob(d);bytes=snapshotBlob.size;
      const outcome=await download(snapshotBlob,fname,{reportResult:true,skipPicker:true});
      if(outcome===false||outcome?.status==='canceled'){toast('Salvamento cancelado');return false;}
      if(outcome?.status==='written'&&outcome.handle){
        vincularDestino(outcome.name||fname,outcome.handle);
      }else{
        if(copiaNomeada){
          if(mesmoProjeto()){
            vincularDestino(fname,null);
            window.GeoMineProjectFile?.downloadRequested(fname);
          }
          toast('Download solicitado: '+fname+'. Abra a cópia baixada para continuar trabalhando nela.');return false;
        }
        if(mesmoProjeto())window.GeoMineProjectFile?.downloadRequested(fname);
        toast('Download iniciado: '+fname+'. Confira o novo arquivo em Downloads. O arquivo original não foi alterado; a gravação ainda não está confirmada.');
        return false;
      }
    }
    salvo=true;
    /* The Drive/download Blob already contains this immutable snapshot.
       Reuse it for session continuity rather than serializing every feature
       and raster a second time after the destination has confirmed writing. */
    if(snapshotBlob&&mesmoProjeto())try{
      window.GeoMineWorkspaceResume?.offerSavedSnapshot(d,snapshotBlob,snapshotContext);
    }catch(error){console.warn('retomada do projeto:',error);}
    if(mesmoProjeto())S._saveTargetCell=null;

    if(bytes>TETO_IDB&&typeof cmdLog==='function'){
      cmdLog('projeto com '+(bytes/1048576).toFixed(0)+' MB — cópia de recuperação no navegador foi pulada; '+
             'confira o arquivo gravado antes de fechar o projeto','info');
    }

    if(bytes>TETO*0.97 && typeof cmdLog==='function'){
      cmdLog('ATENÇÃO: '+(bytes/1048576).toFixed(0)+' MB. O arquivo foi gravado, mas ao REABRIR o '+
             'navegador precisa de um texto único, e o limite é '+(TETO/1048576).toFixed(0)+
             ' MB. Reduza a resolução gravada ou recorte as camadas antes do próximo salvamento.','avisa');
      toast('Gravado, mas acima de '+(TETO/1048576).toFixed(0)+' MB — pode não reabrir. Veja a barra de comandos.');
    }
  }catch(e){
    if(mesmoProjeto())S._saveTargetCell=null;
    if(e && e.name==='AbortError'){ toast('Salvamento cancelado'); }
    else if(planoDrive){
      console.warn('[130] gravar no Google Drive:',e);
      toast('Não foi possível gravar no Google Drive: '+(e&&e.message||e)+' As alterações continuam em tela; toque em Salvar para tentar de novo.');
    }
    else if(!salvarComo){
      console.warn('[130] sobrescrever projeto:',e);
      toast('Não foi possível sobrescrever o arquivo aberto: '+(e&&e.message||e)+'. Use “Salvar Como” se a permissão mudou.');
    } else {
      console.warn('[130] salvar projeto:',e);
      toast('Não foi possível gravar '+fname+': '+(e&&e.message||e)+'. As alterações continuam não salvas.');
    }
  }finally{
    if(mesmoProjeto())S._saveTargetCell=null;
    if(!entrega){
      if(etapas.length&&etapas[etapas.length-1][0]!=='enviar ao Google Drive')etapa('gravar o arquivo');else marcaT=performance.now();
      const copiou=await guardaCopiaManual(d,chaveCopia,donoCopia,fname,bytes,snapshotBlob);
      etapa('cópia de recuperação no aparelho',copiou?'':'não feita');
    }
    relataEtapas(salvo||entregue);
    hideLoad();
  }
  return salvo;
};

/* API legada mantida sem efeitos: o projeto só é gravado por Salvar. */
if(typeof window.autosaveNow==='function'){
  window.autosaveNow=async function(silent){
    return false;
  };
}
console.info('[130] gravação por partes ativa — sem string única do projeto');
})();
