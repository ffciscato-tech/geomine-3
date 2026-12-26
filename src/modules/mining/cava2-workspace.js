/* Área 2D — motor v0.9 encapsulado, com desenhos independentes e camadas 3D. */
(function(){
'use strict';

const CAVA2_V106_SOURCE=__GEOMINE_CAVA_V106_SOURCE__;
const STORAGE_KEY='ccmgis2DMotorV10';
const REGISTRY_KEY='ccmgis2DDesignRegistryV2';
const IDS_VALORES=['cava_H','cava_banco','cava_nb','cava_face','cava_berma','cava_rampa_larg','cava_rampa_grad','cava_rampa_raio',
  'pilha_H','pilha_banco','pilha_nb','pilha_face','pilha_berma','pilha_rampa_larg','pilha_rampa_grad','pilha_rampa_raio'];
const estado={frame:null,ready:false,crs:null,baseZ:0,fonte:null,alvo:'cava',syncTimer:0,
  projetoPendente:undefined,restaurando:false,desenhos:[],desenhoId:null,seq:0,
  painelFechado:true,mostrarGrade:true,fundoMapa:null,cutHashes:{},mdtTrabalhoId:null,nomeSeq:{cava:0,pilha:0},recorteSeq:{}};
// Chaves (_cava2Key) que cada camada gerada recebeu na última publicação. Ver publicaDesenho.
const cava2Publicadas=new WeakMap();

function fontePreparada(){
  return String(CAVA2_V106_SOURCE||'')
    .replaceAll('cavaPilhaV02',STORAGE_KEY)
    .replace('<title>Cava &amp; Pilha por Strings — v10.6</title>',
      '<title>CCMGIS — Área 2D</title>')
    .replace('font-family:"Segoe UI",system-ui,Arial,sans-serif',
      'font-family:"Signika",system-ui,sans-serif')
    .replace('<h1>Cava &amp; Pilha por Strings</h1>',
      '<h1>CCMGIS — Cava e DCE em 2D</h1>');
}

function workspace(){return document.getElementById('cava2Workspace');}
function api(){try{return estado.frame&&estado.frame.contentWindow&&estado.frame.contentWindow.__api;}catch(e){return null;}}
function doc2D(){try{return estado.frame&&estado.frame.contentDocument;}catch(e){return null;}}
function n(v,padrao){v=Number(v);return Number.isFinite(v)?v:(padrao||0);}
function clone(v){return v==null?v:JSON.parse(JSON.stringify(v));}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function status(msg,erro){
  const el=document.getElementById('cava2BridgeStatus');
  if(el){el.textContent=msg||'';el.style.color=erro?'var(--sel)':'var(--ink-dim)';}
}
function atualizaCursorGlobal(ev){
  const q=ev&&ev.detail;if(!q)return;
  const fmt=v=>n(v).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
  const coord=document.getElementById('roCoord2'),legado=document.getElementById('roCoord');
  const txt=`E ${fmt(q.x)}  N ${fmt(q.y)}`;
  if(coord)coord.textContent=txt;if(legado)legado.textContent=txt;
  const z=document.getElementById('roZ');if(z)z.textContent=`Z ${fmt(estado.baseZ+n(q.z))}`;
}
function tipoNome(tipo){return tipo==='pilha'?'DCE':'Cava';}
function desenhoAtual(){return estado.desenhos.find(d=>d.id===estado.desenhoId)||null;}
function alvoAtual(){return desenhoAtual()?.tipo||document.getElementById('cava2Target')?.value||estado.alvo||'cava';}
function nomeCamada(d){return `${d.nome} — Bruta`;}
function novoId(){estado.seq++;return `cava2-${Date.now().toString(36)}-${estado.seq.toString(36)}`;}
function nomeUnico(base,ignorarId){
  base=String(base||'').trim()||'Desenho 2D';
  let nome=base,i=2;
  while(estado.desenhos.some(d=>d.id!==ignorarId&&d.nome.toLowerCase()===nome.toLowerCase()))nome=`${base} ${i++}`;
  return nome;
}
function proximoNome(tipo){
  tipo=tipo==='pilha'?'pilha':'cava';
  const base=tipoNome(tipo),rx=new RegExp('^'+base+'\\s*(\\d+)(?:\\b|$)','i');
  estado.nomeSeq=estado.nomeSeq||{cava:0,pilha:0};
  let maior=n(estado.nomeSeq[tipo]);
  const nomes=[...estado.desenhos.filter(d=>d.tipo===tipo).map(d=>d.nome),
    ...(S.layers||[]).map(L=>L.name),...(S.rasters||[]).map(R=>R.name)];
  for(const nome of nomes){const m=String(nome||'').match(rx);if(m)maior=Math.max(maior,n(m[1]));}
  estado.nomeSeq[tipo]=maior+1;return `${base} ${maior+1}`;
}
function novoRegistro(tipo,nome){
  tipo=tipo==='pilha'?'pilha':'cava';
  return {id:novoId(),nome:nomeUnico(nome||proximoNome(tipo)),tipo,engine:null,baseZ:0,
    crs:(typeof S!=='undefined'&&S.workCRS)||null,fonte:null,mdtId:estado.mdtTrabalhoId||null,cutMdt:false,variante:'bruta',resultadoCorte:null,
    intersecaoRevista:true,criadoEm:new Date().toISOString()};
}

function instalaMenuDaRampa(){
  const frame=estado.frame,D=doc2D(),A=api(),cv=D?.getElementById('cv');
  if(!cv||!A||cv.dataset.menuRampa)return;
  cv.dataset.menuRampa='1';cv.tabIndex=-1;
  const win=D.defaultView,vida=new AbortController(),opts={signal:vida.signal};
  const menu=document.createElement('div'),dialogo=document.createElement('dialog');
  menu.className='cava2-rampa-pop cava2-rampa-menu';menu.hidden=true;menu.setAttribute('role','menu');
  menu.innerHTML='<button type="button" role="menuitem">Alterar inclinação e largura</button>';
  const comando=menu.firstElementChild,icone=D.querySelector('#t_rampa svg')?.cloneNode(true);
  if(icone){icone.setAttribute('aria-hidden','true');comando.prepend(icone);}
  dialogo.className='cava2-rampa-pop cava2-rampa-dialog';dialogo.setAttribute('aria-labelledby','cava2RampaTitulo');
  dialogo.innerHTML=`<h2 id="cava2RampaTitulo"></h2>
    <form novalidate><table><thead><tr><th scope="col">Parâmetro</th><th scope="col">Projeto atual</th><th scope="col">Novo valor</th></tr></thead>
    <tbody><tr><th scope="row"><label for="cava2NovaInclinacao">Inclinação (%)</label></th><td data-atual="rampaG"></td><td><input id="cava2NovaInclinacao" name="rampaG" inputmode="decimal" autocomplete="off" aria-label="Nova inclinação (%)"></td></tr>
    <tr><th scope="row"><label for="cava2NovaLargura">Largura (m)</label></th><td data-atual="rampaL"></td><td><input id="cava2NovaLargura" name="rampaL" inputmode="decimal" autocomplete="off" aria-label="Nova largura (m)"></td></tr></tbody></table>
    <p role="alert" id="cava2RampaErro"></p><footer><button type="button">Cancelar</button><button type="submit">Aplicar</button></footer></form>`;
  document.body.append(menu,dialogo);
  const form=dialogo.querySelector('form'),erro=dialogo.querySelector('[role=alert]');
  let alvo=null;
  function fecha(devolveFoco=false){
    if(!alvo)return;
    alvo=null;menu.hidden=true;
    if(dialogo.open)dialogo.close();
    if(devolveFoco&&S._view==='cava2')cv.focus({preventScroll:true});
  }
  function editavel(){
    const d=desenhoAtual();return S._view==='cava2'&&d&&d.variante!=='recortada'&&!d.somenteRecortada&&!estado.busyCut;
  }
  function vigente(){return alvo&&editavel()&&desenhoAtual()===alvo.desenho&&A.objs[alvo.k]?.design===alvo.modelo;}
  function posiciona(el){
    const b=frame.getBoundingClientRect(),view=window.visualViewport;
    const vx=view?.offsetLeft??0,vy=view?.offsetTop??0;
    const x=Math.max(vx+4,Math.min(alvo.x+5,Math.min(b.right,vx+(view?.width??innerWidth))-el.offsetWidth-4));
    const y=Math.max(vy+4,Math.min(alvo.y+5,Math.min(b.bottom,vy+(view?.height??innerHeight))-el.offsetHeight-4));
    el.style.left=x+'px';el.style.top=y+'px';
  }
  function abreEditor(){
    if(!vigente()){fecha();return;}
    menu.hidden=true;
    dialogo.querySelector('h2').textContent='Rampa R'+alvo.id;
    for(const td of dialogo.querySelectorAll('[data-atual]')){
      const nome=td.dataset.atual,valor=String(alvo[nome]).replace('.',',');
      const campo=form.elements[nome];td.textContent=valor;campo.value=valor;
      campo.removeAttribute('aria-invalid');campo.removeAttribute('aria-describedby');
    }
    erro.textContent='';dialogo.showModal();posiciona(dialogo);
    form.elements.rampaG.focus({preventScroll:true});form.elements.rampaG.select();
  }
  function noCanvas(e){
    const b=cv.getBoundingClientRect();
    return A.rampaParaEditar((e.clientX-b.left)*cv.clientWidth/b.width,(e.clientY-b.top)*cv.clientHeight/b.height,9);
  }
  cv.addEventListener('contextmenu',e=>{
    fecha();
    if(!editavel()||e.gmLongPress&&!['mover','editar'].includes(A.view.ferramenta))return;
    const pista=noCanvas(e);if(!pista)return;
    e.preventDefault();e.stopPropagation();
    win.GeoMineCavaTouch?.cancel();
    const b=frame.getBoundingClientRect();
    alvo={...pista,desenho:desenhoAtual(),modelo:A.objs[pista.k].design,
      x:b.left+e.clientX*b.width/frame.clientWidth,y:b.top+e.clientY*b.height/frame.clientHeight};
    menu.setAttribute('aria-label','Rampa R'+alvo.id);menu.hidden=false;posiciona(menu);
    comando.focus({preventScroll:true});
  });
  // On a tablet the armed secondary tap must reach the general touch handler,
  // while the Cava tool must not interpret its down event as a primary edit.
  D.addEventListener('pointerdown',e=>{
    if(e.target===cv&&e.button===0&&editavel()&&
        (window.GeoMineTouchWorkspace?.secondaryArmed&&['touch','pen'].includes(e.pointerType)||
         e.ctrlKey&&/Mac|iPad/i.test(win.navigator.platform))&&noCanvas(e)){
      e.stopPropagation();return;
    }
    fecha();
  },true);
  comando.addEventListener('click',abreEditor);
  comando.addEventListener('keydown',e=>{
    if(e.key==='Escape'||e.key==='Tab'){fecha(e.key==='Escape');if(e.key==='Escape')e.preventDefault();}
    else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();}
  });
  dialogo.addEventListener('cancel',e=>{e.preventDefault();fecha(true);});
  form.querySelector('button[type=button]').addEventListener('click',()=>fecha(true));
  form.addEventListener('input',e=>{e.target.removeAttribute('aria-invalid');e.target.removeAttribute('aria-describedby');erro.textContent='';});
  form.addEventListener('submit',e=>{
    e.preventDefault();if(!vigente()){fecha();return;}
    const novos={};
    for(const [nome,min,rotulo] of [['rampaG',.5,'Informe uma inclinação de pelo menos 0,5%.'],['rampaL',2,'Informe uma largura de pelo menos 2 m.']]){
      const campo=form.elements[nome],v=campo.value.trim().replace(',','.');
      const n=/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(v)?Number(v):NaN;
      if(!Number.isFinite(n)||n<min){
        campo.setAttribute('aria-invalid','true');campo.setAttribute('aria-describedby',erro.id);
        erro.textContent=rotulo;campo.focus();return;
      }
      novos[nome]=n;
    }
    try{A.alteraInclinacaoELargura(alvo.k,alvo.id,novos.rampaG,novos.rampaL);}
    catch(err){erro.textContent=err.message;posiciona(dialogo);return;}
    fecha();cv.focus({preventScroll:true});
  });
  document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target)&&!dialogo.contains(e.target))fecha();},{capture:true,...opts});
  const reposiciona=()=>{if(alvo)posiciona(dialogo.open?dialogo:menu);};
  window.addEventListener('resize',reposiciona,opts);
  window.visualViewport?.addEventListener('resize',reposiciona,opts);
  window.visualViewport?.addEventListener('scroll',reposiciona,opts);
  win.addEventListener('cava2:changed',()=>fecha());
  win.addEventListener('pagehide',e=>{if(!e.persisted){fecha();vida.abort();dialogo.remove();menu.remove();}});
}

function criaInterface(){
  const host=workspace();if(!host||host.dataset.ready)return;
  host.dataset.ready='1';
  host.innerHTML=`<nav class="cava2-design-nav" aria-label="Cavas e DCEs">
    <select id="cava2NewDesign" aria-label="Criar cava ou DCE" title="Criar cava ou DCE" disabled>
      <option value="">＋ Nova</option><option value="cava">Nova cava</option><option value="pilha">Nova DCE</option>
      <option value="cava:feicao">Nova cava da linha selecionada no 2D</option><option value="pilha:feicao">Nova DCE da linha selecionada no 2D</option>
      <option value="copia">Copiar linha de outro desenho…</option>
    </select>
    <button id="cava2TabsPrev" type="button" aria-label="Rolar abas para a esquerda" title="Abas anteriores" disabled>‹</button>
    <div class="cava2-design-tabs" id="cava2DesignTabs" role="tablist" aria-label="Desenhos da cava"></div>
    <button id="cava2TabsNext" type="button" aria-label="Rolar abas para a direita" title="Próximas abas" disabled>›</button>
    <select id="cava2DesignList" aria-label="Ir para cava ou DCE" title="Todas as cavas e DCEs" disabled></select>
    <button id="cava2RestoreDeleted" type="button" hidden></button>
  </nav>
  <iframe id="cava2Frame" title="Área 2D — cava e DCE" sandbox="allow-scripts allow-same-origin allow-downloads"></iframe>`;
  estado.frame=document.getElementById('cava2Frame');
  const abas=document.getElementById('cava2DesignTabs'),novo=document.getElementById('cava2NewDesign'),listaAbas=document.getElementById('cava2DesignList');
  novo.onchange=()=>{const v=novo.value;novo.value='';if(!v)return;const [tipo,de]=v.split(':');if(v==='copia')abreCopiaDeLinha();else if(de==='feicao')novoDesenhoDaFeicao(tipo);else criaNovoDesenho(tipo);};
  document.getElementById('cava2RestoreDeleted').onclick=restauraApagadas;
  listaAbas.onchange=()=>{const opt=listaAbas.selectedOptions[0];if(opt?.dataset.designId)trocaDesenho(opt.dataset.designId,opt.dataset.variant,true);};
  for(const [id,sentido] of [['cava2TabsPrev',-1],['cava2TabsNext',1]])document.getElementById(id).onclick=()=>{
    abas.scrollBy({left:sentido*Math.max(80,abas.clientWidth*.8),behavior:'auto'});
  };
  abas.addEventListener('scroll',()=>atualizaNavegacaoAbas(false),{passive:true});
  abas.addEventListener('keydown',ev=>{
    const bs=[...abas.querySelectorAll('[role="tab"]')],i=bs.indexOf(ev.target);if(i<0)return;
    const dest=({ArrowLeft:bs[(i+bs.length-1)%bs.length],ArrowRight:bs[(i+1)%bs.length],Home:bs[0],End:bs.at(-1)})[ev.key];
    if(dest){ev.preventDefault();dest.click();abas.querySelector('[aria-selected="true"]')?.focus({preventScroll:true});}
  });
  let resizeFrame=0;
  const ajustaAbas=()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>atualizaNavegacaoAbas(true));};
  if(typeof ResizeObserver==='function')new ResizeObserver(ajustaAbas).observe(abas);
  else window.addEventListener('resize',ajustaAbas);
  /* A barra de ponte com o mapa GIS foi removida: tipo, nome, cota-base, MDT,
     criação de cava/DCE, importação da seleção, sincronização manual e retorno
     ao mapa clássico continuam disponíveis pela API pública do módulo. */
  /* A árvore permanece sendo a fonte única de visibilidade. Qualquer troca
     feita enquanto o editor está aberto é refletida no canvas de referência. */
  const lista=document.getElementById('layerList');
  if(lista&&!lista.dataset.cava2Context){
    lista.dataset.cava2Context='1';
    const atualiza=()=>{if(S._view==='cava2')agendaContexto();};
    lista.addEventListener('click',atualiza,true);lista.addEventListener('change',atualiza,true);
  }
  estado.frame.addEventListener('load',()=>{
    estado.frame.contentWindow.cavaCutHistory={nextOrder:undoNextOrder,available:podeDesfazerRecorte,
      undo:()=>desfazExclusaoDaCava(S.undo.pop())};
    estado.ready=true;montaMenuFundoCava();instalaMenuDaRampa();
    aplicaTemaNoMotor();aplicaPainel();
    try{window.GeoMineTouchWorkspace?.install(estado.frame.contentDocument);}catch(_){}
    try{estado.frame.contentWindow.addEventListener('cava2:changed',()=>{
      if(!estado.restaurando)agendarSincronizacao();
    });}catch(e){console.warn('Área 2D: evento de alteração',e);}
    try{estado.frame.contentWindow.addEventListener('cava2:cleared',()=>{
      if(!estado.restaurando)limpaCamadasDoDesenho();
    });}catch(e){console.warn('Área 2D: limpeza das camadas',e);}
    // Limite redesenhado: é outro desenho, as feições apagadas do anterior não valem para ele.
    try{estado.frame.contentWindow.addEventListener('cava2:base-drawn',()=>{
      cava2ReiniciaFeicoes(null,true);
    });}catch(e){}
    estado.frame.contentWindow.addEventListener('cava2:bancadas-acrescentadas',e=>cava2ReiniciaFeicoes(e.detail.alvo,true));
    try{estado.frame.contentWindow.addEventListener('cava2:grid-changed',e=>{estado.mostrarGrade=e.detail?.visible!==false;salvaRegistroLocal();window.GeoMineSessionAutosave?.markDirty('quadrícula da cava');});}catch(e){}
    // ímã e ORTO da barra de baixo valem também no desenho da cava (lidos pelo motor a cada toque)
    try{api()?.setSnapSource?.(opcoesDoImaParaACava);}catch(e){console.warn('Área 2D: ímã',e);}
    try{estado.frame.contentWindow.addEventListener('cava2:toggle-ortho',()=>{try{window.GeoMineOrtho?.set(!S.orthoOn);}catch(_){}});}catch(e){}
    try{estado.frame.contentWindow.addEventListener('cava2:cursor',atualizaCursorGlobal);}catch(e){}
    try{estado.frame.contentWindow.addEventListener('cava2:drawing-blocked',exigeMdt);}catch(e){}
    try{estado.frame.contentWindow.addEventListener('cava2:tool-changed',e=>{
      const mapa={selpoly:'selpoly',editar:'vertex',rampa:'point',cava:'poly',pilha:'poly',medir:'measure'};
      marcaFerramentaGlobalCava(mapa[e.detail?.tool]||null);
      // outra ferramenta escolhida (aqui ou na barra do próprio desenho): a régua da Cava se encerra
      if(estado.regua&&e.detail?.tool!=='medir'){encerraReguaDaCava(false);try{clearMeas();}catch(_){}}
    });}catch(e){}
    estado.frame.contentWindow.addEventListener('cava2:identificar-bloco',e=>{
      const hits=GeoMineBlockInfo.atXY(e.detail.x,e.detail.y,estado.crs||S.workCRS,{cava:true});
      GeoMineBlockInfo.open(workspace(),hits);
      if(hits.length||desenhoAtual()?.variante==='recortada')e.preventDefault();
    });
    try{estado.frame.contentWindow.addEventListener('cava2:measure-changed',e=>recebeMedicaoDaCava(e.detail?.pts));}catch(e){}
    try{estado.frame.contentWindow.addEventListener('cava2:selection-changed',e=>{
      const total=+e.detail?.count||0;status(total?`${total} string(s) selecionada(s) por polígono.`:'Nenhuma string encontrada dentro do polígono.',!total);
    });}catch(e){}
    try{estado.frame.contentWindow.addEventListener('cava2:panel-toggle',()=>{
      estado.painelFechado=!estado.painelFechado;aplicaPainel();salvaRegistroLocal();
    });}catch(e){}
    if(estado.projetoPendente!==undefined)aplicaEstadoProjeto(estado.projetoPendente);
    else{
      const local=leRegistroLocal();
      if(Array.isArray(local?.designs))aplicaEstadoProjeto(local);
      else{
        const legado=leEstadoMotor();
        if(legado?.bases?.cava||legado?.bases?.pilha){
          aplicaEstadoProjeto({version:1,engine:legado,baseZ:0,crs:S.workCRS,fonte:null});
        }else{
          if(!estado.desenhos.length){const d=novoRegistro('cava');estado.desenhos.push(d);estado.desenhoId=d.id;}
          aplicaDesenho(desenhoAtual(),false);renderAbas();salvaRegistroLocal();
        }
      }
    }
    api()?.setGridVisible?.(estado.mostrarGrade);
    estado.frame.contentWindow.addEventListener('cava2:view-changed',agendaFundoCava);
    estado.frame.contentWindow.addEventListener('cava2:basemap-status',statusFundoCava);
    fundoCavaKey='';agendaFundoCava();
    populaMdts();configuraMdtNoMotor();
    if(rasterDoDesenho(desenhoAtual()))status('MDT de trabalho pronto · a categoria Interseção da Bruta será atualizada automaticamente.');
    else status('Escolha primeiro o MDT de trabalho para liberar o desenho da cava/DCE.',true);
  },{once:true});
  estado.frame.srcdoc=fontePreparada();
  ligaFerramentasGlobais();
}

/* RÉGUA NA ABA CAVA (print IMG_0266, 23/11/2026: "essa ferramenta de medição no modo cava está
   como perfil, tem que ser medição nos dois modos"). A régua da barra de baixo abre aqui o MESMO
   painel "Régua" do modo 2D, em "Distância por pontos": os pontos são marcados no desenho da
   cava (o motor os guarda e desenha) e o painel calcula como sempre — distância horizontal e 3D,
   cotas, desnível e declividade. Ponto encaixado numa linha do projeto leva a cota dela; ponto
   solto usa a fonte de cota do painel, que aqui começa no MDT de trabalho do desenho. */
function abreReguaDaCava(){
  const box=document.getElementById('measBox'),mm=document.getElementById('mbMeasureMode');if(!box)return false;
  if(!estado.regua)estado.regua={modo:mm?mm.value:null};
  if(mm){mm.value='points';mm.disabled=true;mm.title='Na aba Cava a régua mede por pontos';}
  if(S.meas)S.meas.mode='points';
  box.classList.add('on');
  try{refreshMeasPanel();}catch(e){}
  const R=rasterDoDesenho(desenhoAtual()),sel=document.getElementById('mbRaster');
  if(R&&sel&&[...sel.options].some(o=>o.value==='R:'+R.id))sel.value='R:'+R.id;
  try{clearMeas();}catch(e){}
  api()?.setMeasureSnap?.(!!document.getElementById('mbSnap')?.checked);
  return true;
}
// devolve o painel ao estado do modo 2D; quem chama decide se ele continua aberto
function encerraReguaDaCava(mantemPainel){
  const r=estado.regua;if(!r)return;estado.regua=null;
  const mm=document.getElementById('mbMeasureMode');
  if(mm){mm.disabled=false;mm.title='';if(r.modo){mm.value=r.modo;if(S.meas)S.meas.mode=r.modo;}}
  api()?.setMeasureCount?.(0);
  if(!mantemPainel)document.getElementById('measBox')?.classList.remove('on');
  try{refreshMeasPanel();}catch(e){}
}
// o motor avisa a cada ponto marcado, desfeito ou limpo: o painel recalcula
function recebeMedicaoDaCava(pts){
  if(!estado.regua||!Array.isArray(pts)||typeof S==='undefined'||!S.meas)return;
  const crs=estado.crs||S.workCRS;
  try{
    S.meas.buf=pts.map(p=>{const ll=toWGS(crs,+p.x,+p.y);return [ll[1],ll[0]];});
    S.meas.pointRefs=pts.map(p=>Number.isFinite(p.z)?{z:+p.z,source:p.fonte||'Desenho da cava'}:null);
    S.meas.pointResult=null;
    redrawMeas();void updateMeas();
  }catch(e){console.warn('Área 2D: régua',e);}
}
// o painel desfez ou limpou pontos (↺, Esc, ✕): o desenho da cava acompanha pela contagem
function sincronizaReguaDaCava(){
  if(!estado.regua)return;
  api()?.setMeasureCount?.((S.meas?.buf||[]).length);
}
// o ✕ do painel fechou a régua: a aba Cava volta para a seleção
function reguaDaCavaFechada(){
  if(!estado.regua)return;
  encerraReguaDaCava(false);
  try{if(api()?.activateExternalTool?.('select',alvoAtual())!==false)marcaFerramentaGlobalCava('vertex');}catch(e){}
}
function instrucaoDaReguaNaCava(){
  return estado.regua?'Toque nos pontos do desenho para medir.\nCom "Grudar" ligado, o ponto encaixa nas linhas do projeto e usa a cota delas; solto, usa a fonte de cota escolhida acima.\n↺ desfaz o último · Esc limpa · ✕ fecha.':null;
}

/* ÍMÃ NA ABA CAVA (29/11/2026, print IMG_0316: "snap tem que funcionar no modo Cava também").
   As opções da janela "Snap e desenho ortogonal" valiam só no mapa 2D. O motor da cava passa a
   pedi-las aqui a cada toque: assim o que está marcado na janela é sempre o que vale, sem
   sincronização. "Só a camada ativa": a camada ativa da árvore; quando ela é o próprio desenho
   (ou não há nenhuma), o desenho da cava é o alvo. */
function opcoesDoImaParaACava(){
  const ativa=typeof activeLayer==='function'?activeLayer():null,d=desenhoAtual(),
    doDesenho=!ativa||(!!d&&[ativa._cava2DesignId,ativa._cava2CutOf,ativa._cava2CutFillOf,ativa._cava2CutSnapshotOf].includes(d.id));
  return {on:!!S.snapOn,vertice:S.snapVtxOn!==false,meio:!!S.snapMidOn,extremo:!!S.snapEndOn,linha:!!S.snapNearOn,
    centro:!!S.snapCenterOn,escopo:S.snapEscopo==='ativa'?'ativa':'todas',camadaAtiva:ativa?ativa.id:null,
    desenhoAtivo:doDesenho,orto:!!S.orthoOn};
}

/* A barra CAD continua visível na Área 2D, mas controla o canvas encapsulado. */
function comandoGlobalDaCava(tool){
  return ({select:'select',selpoly:'selpoly',vertex:'vertex',point:'point',poly:'poly',
    del:'clear',measure:'measure',info:'info'})[tool]||null;
}
function marcaFerramentaGlobalCava(tool){
  const box=document.getElementById('mapTools');if(!box)return;
  box.querySelectorAll('.mtool[data-tool]').forEach(x=>x.classList.toggle('on',x.dataset.tool===tool));
  const limpar=document.getElementById('btnCavaClear');if(limpar)limpar.classList.toggle('on',tool==='clear');
}
function atualizaBarraGlobalCava(ativa){
  const box=document.getElementById('mapTools');if(!box)return;
  const titulos={select:'Selecionar string',selpoly:'Selecionar strings por polígono',vertex:'Editar vértices',
    point:'Definir início da rampa',poly:'Desenhar limite da cava/DCE',
    del:'Limpar tudo da cava/DCE',measure:'Régua — medir distância',info:'Identificar bloco ou string'},
    cores={select:'#087bb5',selpoly:'#007f7b',vertex:'#7447c6',point:'#c61f70',
      poly:'#bd5c00',del:'#c92d35',measure:'#087c51',info:'#3b61b5'};
  for(const b of box.querySelectorAll('.mtool[data-tool]')){
    if(!b.dataset.cava2Title)b.dataset.cava2Title=b.title||'';
    if(b.dataset.cava2Color==null)b.dataset.cava2Color=b.style.color||'';
    if(titulos[b.dataset.tool])b.title=ativa?titulos[b.dataset.tool]:b.dataset.cava2Title;
    if(cores[b.dataset.tool])b.style.color=ativa?cores[b.dataset.tool]:b.dataset.cava2Color;
  }
  let limpar=document.getElementById('btnCavaClear');
  if(!limpar){
    limpar=document.createElement('button');limpar.type='button';limpar.id='btnCavaClear';limpar.className='mtool';
    limpar.title='Limpar tudo da cava/DCE';limpar.setAttribute('aria-label',limpar.title);limpar.style.color='#c92d35';
    limpar.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M9 7V4h6v3m-8 0 1 14h8l1-14M10 11v6m4-6v6"/><path d="m18 3 .7 1.7L20.5 5l-1.8.7L18 7.5l-.7-1.8L15.5 5l1.8-.3Z" class="soft"/></svg>';
    const base=document.getElementById('btnBaseToggle');box.insertBefore(limpar,base||null);
  }
  limpar.hidden=!ativa;limpar.style.display=ativa?'flex':'none';
  if(!ativa)marcaFerramentaGlobalCava(null);
}
function ligaFerramentasGlobais(){
  const box=document.getElementById('mapTools');if(!box||box.dataset.cava2Bridge)return;
  box.dataset.cava2Bridge='1';
  box.addEventListener('click',e=>{
    if(S._view!=='cava2')return;
    const b=e.target.closest('.mtool');if(!b)return;
    const dedicado=b.id==='btnCavaClear',tool=dedicado?'clear':b.dataset.tool,cmd=comandoGlobalDaCava(tool);
    if(tool==='line'){e.preventDefault();e.stopImmediatePropagation();return;}
    if(!cmd)return;
    if(tool==='poly'){
      e.preventDefault();e.stopImmediatePropagation();
      if(iniciaDesenho(alvoAtual())!==false)marcaFerramentaGlobalCava(tool);return;
    }
    if(tool!=='info'&&desenhoAtual()?.variante==='recortada'){
      e.preventDefault();e.stopImmediatePropagation();status('Abra a aba Bruta para editar a cava.');return;
    }
    if(tool==='point'&&!rasterDoDesenho(desenhoAtual())){
      e.preventDefault();e.stopImmediatePropagation();exigeMdt();return;
    }
    const A=api();if(!A||typeof A.activateExternalTool!=='function')return;
    e.preventDefault();e.stopImmediatePropagation();
    if(A.activateExternalTool(cmd,alvoAtual())!==false){
      marcaFerramentaGlobalCava(tool);
      if(tool==='measure')abreReguaDaCava();
    }
  },true);
  // "Grudar em vértices e linhas" do painel Régua vale também para o desenho da cava
  document.addEventListener('change',e=>{
    if(e.target&&e.target.id==='mbSnap'&&estado.regua)api()?.setMeasureSnap?.(!!e.target.checked);
  });
}

function abre(){
  criaInterface();const host=workspace();if(host)host.classList.add('on');
  requestAnimationFrame(()=>atualizaNavegacaoAbas(true));
  aplicaTemaNoMotor();aplicaPainel();atualizaBarraGlobalCava(true);
  if(estado.ready)atualizaContexto();
  // a régua já estava armada no modo 2D: continua armada aqui, medindo no desenho da cava
  if(estado.ready&&typeof S!=='undefined'&&S.tool==='measure'&&desenhoAtual()?.variante!=='recortada'){
    try{if(api()?.activateExternalTool?.('measure',alvoAtual())!==false){marcaFerramentaGlobalCava('measure');abreReguaDaCava();}}catch(e){}
  }
}
// saindo da aba Cava com a régua aberta: o painel só continua se a régua do modo 2D estiver armada
function reguaAoSairDaCava(){
  if(!estado.regua)return;
  const noMapa=typeof S!=='undefined'&&S.tool==='measure';
  encerraReguaDaCava(noMapa);try{clearMeas();}catch(e){}
  try{api()?.activateExternalTool?.('select',alvoAtual());}catch(e){}
}
function fecha(){
  reguaAoSairDaCava();menuFundoCava?.close();
  const host=workspace();if(host)host.classList.remove('on');atualizaBarraGlobalCava(false);
}
function aplicaTemaNoMotor(){
  const D=doc2D();if(!D)return false;
  const cor=getComputedStyle(document.documentElement).getPropertyValue('--map-bg').trim();
  const branco=document.body.classList.contains('light')||/^#(?:fff|ffffff)$/i.test(cor)||
    /^rgba?\(\s*255\s*,\s*255\s*,\s*255/i.test(cor);
  D.body.classList.toggle('ccmgis-claro',branco);
  const fundo=D.getElementById('cava2MapaLateral');
  if(fundo){
    const ajustes=getComputedStyle(document.body);
    for(const prop of ['--gm-project-mapControl','--gm-project-mapGap']){
      fundo.style.setProperty(prop,ajustes.getPropertyValue(prop));
    }
  }
  menuFundoCava?.position();return branco;
}
/* A faixa Mineração e a aba 2D são duas entradas para a MESMA instância.
   Esta função apenas reapresenta o workspace e a árvore global; nunca cria
   desenho, iframe ou camada adicional. */
function abreModoCava(){
  abre();renderAbas();atualizaContexto();
  if(typeof refreshUI==='function')refreshUI();
  return desenhoAtual();
}
function aplicaPainel(){
  const D=doc2D(),b=D&&D.getElementById('ccmgisPainelCorner');
  if(D)D.body.classList.toggle('ccmgis-painel-fechado',estado.painelFechado);
  if(b){
    b.textContent=estado.painelFechado?'›':'‹';
    b.disabled=false;b.title=estado.painelFechado?'Abrir os parâmetros da cava':'Encolher os parâmetros da cava';
    b.setAttribute('aria-label',b.title);b.setAttribute('aria-expanded',String(!estado.painelFechado));
  }
}
function aplicaTipoNoMotor(tipo){
  const D=doc2D();if(!D)return;
  D.body.dataset.ccmgisTarget=tipo;
  const tc=D.getElementById('t_cava'),tp=D.getElementById('t_pilha');
  if(tc)tc.hidden=false;if(tp)tp.hidden=false;
}
function caminhosDaGeometria(g,out){
  out=out||[];if(!Array.isArray(g)||!g.length)return out;
  if(typeof g[0]==='number'){out.push([g]);return out;}
  if(typeof g[0]?.[0]==='number'){out.push(g);return out;}
  g.forEach(x=>caminhosDaGeometria(x,out));return out;
}
function pontoNoTrabalho(L,p){
  let x=n(p?.[0]),y=n(p?.[1]);
  if(L.crs&&S.workCRS&&L.crs!==S.workCRS&&typeof toWGS==='function'&&typeof fromWGS==='function'){
    try{const ll=toWGS(L.crs,x,y),q=fromWGS(S.workCRS,ll[0],ll[1]);x=q[0];y=q[1];}catch(e){}
  }
  return {x,y};
}
/* Douglas–Peucker progressivo: em vez de saltar um vértice a cada N, divide
   primeiro o trecho que possui o maior erro geométrico. Assim, quinas,
   reentrâncias, anéis e ilhas permanecem reconhecíveis mesmo em camadas
   oficiais muito densas (por exemplo, os limites da ANM). */
function reduzCaminhoPreservandoForma(P,alvo,fechado){
  const N=P?.length||0;if(N<=2||N<=alvo)return (P||[]).slice();
  alvo=Math.max(fechado?4:2,Math.min(N,Math.floor(alvo)||2));
  if(N<=alvo)return P.slice();
  const igual=(a,b)=>a&&b&&Math.abs(a[0]-b[0])<1e-12&&Math.abs(a[1]-b[1])<1e-12,
    anel=!!fechado||igual(P[0],P[N-1]),Q=anel&&igual(P[0],P[N-1])?P.slice(0,-1):P.slice();
  if(Q.length<=alvo)return Q;
  let R=Q,virtual=false,selecionados,contagem;
  if(anel){
    /* Começar num extremo estável e partir o anel pelo vértice oposto evita
       a corda artificial entre o primeiro e o último ponto de um polígono. */
    let a0=0;for(let i=1;i<Q.length;i++)if(Q[i][0]<Q[a0][0]||
      (Q[i][0]===Q[a0][0]&&Q[i][1]<Q[a0][1]))a0=i;
    R=Q.slice(a0).concat(Q.slice(0,a0));
    let op=1,dm=-1;for(let i=1;i<R.length;i++){
      const dx=R[i][0]-R[0][0],dy=R[i][1]-R[0][1],d=dx*dx+dy*dy;
      if(d>dm){dm=d;op=i;}
    }
    R=R.concat([R[0]]);virtual=true;selecionados=new Set([0,op,R.length-1]);contagem=2;
  }else{selecionados=new Set([0,R.length-1]);contagem=2;}
  const heap=[],distSeg=(q,a,b)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1],den=dx*dx+dy*dy,
      t=den?Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dy)/den)):0,
      ex=q[0]-(a[0]+dx*t),ey=q[1]-(a[1]+dy*t);return ex*ex+ey*ey;
  },segmento=(a,b)=>{
    if(b<=a+1)return null;let idx=-1,erro=-1;
    for(let i=a+1;i<b;i++){const e=distSeg(R[i],R[a],R[b]);if(e>erro){erro=e;idx=i;}}
    return idx<0?null:{a,b,idx,erro};
  },sobe=s=>{if(!s)return;heap.push(s);let i=heap.length-1;
    while(i){const p=(i-1)>>1;if(heap[p].erro>=heap[i].erro)break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p;}
  },desce=()=>{if(!heap.length)return null;const top=heap[0],fim=heap.pop();if(heap.length){heap[0]=fim;let i=0;
    for(;;){let m=i,l=i*2+1,r=l+1;if(l<heap.length&&heap[l].erro>heap[m].erro)m=l;
      if(r<heap.length&&heap[r].erro>heap[m].erro)m=r;if(m===i)break;
      [heap[i],heap[m]]=[heap[m],heap[i]];i=m;}}return top;};
  const bases=[...selecionados].sort((a,b)=>a-b);for(let i=1;i<bases.length;i++)sobe(segmento(bases[i-1],bases[i]));
  while(contagem<alvo&&heap.length){const s=desce();selecionados.add(s.idx);contagem++;
    sobe(segmento(s.a,s.idx));sobe(segmento(s.idx,s.b));
  }
  return [...selecionados].filter(i=>!virtual||i<R.length-1).sort((a,b)=>a-b).map(i=>R[i]);
}
function georreferenciaMercatorDaImagem(llBounds,divisoes){
  try{
    const sw=Array.isArray(llBounds)?llBounds[0]:null,ne=Array.isArray(llBounds)?llBounds[1]:null;
    if(!sw||!ne)return null;
    const oeste=+sw[1],sul=+sw[0],leste=+ne[1],norte=+ne[0];
    if(![oeste,sul,leste,norte].every(Number.isFinite)||leste<=oeste||norte<=sul)return null;
    const a=reproj('EPSG:4326','EPSG:3857',oeste,sul),z=reproj('EPSG:4326','EPSG:3857',leste,norte),
      cols=Math.max(1,Math.min(16,Math.round(+divisoes||8))),rows=cols,points=[];
    let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
    for(let r=0;r<=rows;r++)for(let c=0;c<=cols;c++){
      const X=a[0]+(z[0]-a[0])*c/cols,Y=z[1]+(a[1]-z[1])*r/rows,
        q=S.workCRS==='EPSG:3857'?[X,Y]:reproj('EPSG:3857',S.workCRS,X,Y),x=+q[0],y=+q[1];
      if(!Number.isFinite(x)||!Number.isFinite(y))return null;
      points.push({x,y});if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
    }
    return {bounds:[x0,y0,x1,y1],mesh:{cols,rows,points}};
  }catch(e){return null;}
}
function georreferenciaDoOverlay(ov){
  try{
    const b=ov&&ov.getBounds&&ov.getBounds();if(!b)return null;
    return georreferenciaMercatorDaImagem([[b.getSouth(),b.getWest()],[b.getNorth(),b.getEast()]],8);
  }catch(e){return null;}
}
function limitesDoOverlay(ov){const g=georreferenciaDoOverlay(ov);return g&&g.bounds;}
/* Same providers as the 2D map. Only provider identity is persisted; tiles
   remain a bounded display cache in the iframe, under all project layers
   (vectors and, since 22/11/2026, the visible surfaces/MDT as well). */
// Both views render the Leaflet control in the main document so typography, radios, icon,
// shadow and project appearance settings have a single source of styles.
let menuFundoCava=null;
function montaMenuFundoCava(){
  const host=workspace(),frame=estado.frame,D=doc2D(),anchor=D.getElementById('cava2MapaLateral');
  const source=document.querySelector('#map .leaflet-control-layers');
  if(!source||!anchor)return;
  menuFundoCava?.destroy();
  const wrap=document.createElement('div');wrap.id='cava2FundoUI';
  wrap.className=['leaflet-container',...['leaflet-touch','leaflet-retina'].filter(c=>map.getContainer().classList.contains(c))].join(' ');
  const control=source.cloneNode(true),toggle=control.querySelector('.leaflet-control-layers-toggle'),form=control.querySelector('.leaflet-control-layers-list'),base=form.querySelector('.leaflet-control-layers-base');
  control.classList.remove('leaflet-control-layers-expanded');control.removeAttribute('aria-expanded');
  toggle.id='cava2Basemap';toggle.title='Mapa de fundo';toggle.setAttribute('aria-label','Mapa de fundo da vista Cava');toggle.setAttribute('role','button');toggle.setAttribute('aria-controls','cava2OpcoesFundo');
  form.id='cava2OpcoesFundo';base.setAttribute('role','radiogroup');base.setAttribute('aria-label','Mapa de fundo');base.replaceChildren();
  form.querySelector('.leaflet-control-layers-overlays')?.replaceChildren();
  form.querySelector('.leaflet-control-layers-separator')?.setAttribute('hidden','');
  wrap.append(control);host.append(wrap);anchor.hidden=false;
  function position(){
    if(!host.clientWidth)return;
    const h=host.getBoundingClientRect(),f=frame.getBoundingClientRect(),a=anchor.getBoundingClientRect(),sx=h.width/host.offsetWidth||1,sy=h.height/host.offsetHeight||1;
    const fx=f.width/(frame.offsetWidth||1),fy=f.height/(frame.offsetHeight||1);
    wrap.style.top=(f.top-h.top+a.top*fy)/sy+'px';wrap.style.right=(h.right-f.left-a.right*fx)/sx+'px';
    form.style.maxHeight=Math.max(48,(f.bottom-f.top-a.top*fy)/sy-20)+'px';
  }
  let signature='',expanded=false;
  function sync(options,value){
    const key=JSON.stringify(options);
    if(key!==signature){
      base.replaceChildren();
      for(const [v,name] of options){
        const label=document.createElement('label'),row=document.createElement('span'),radio=document.createElement('input'),text=document.createElement('span');
        radio.type='radio';radio.name='cava2-base';radio.value=v;radio.className='leaflet-control-layers-selector';
        text.textContent=' '+name;row.append(radio,text);label.append(row);
        gmDecoraOpcaoDeFundo(label,v);base.append(label);
      }
      signature=key;
    }
    for(const r of base.querySelectorAll('input'))r.checked=r.value===value;
  }
  function show(on,focus=false){
    expanded=on;control.classList.toggle('leaflet-control-layers-expanded',on);toggle.setAttribute('aria-expanded',String(on));
    if(on){atualizaOpcoesFundoCava();position();if(focus)(base.querySelector('input:checked')||base.querySelector('input'))?.focus({preventScroll:true});}
    else if(focus)toggle.focus({preventScroll:true});
  }
  toggle.onclick=e=>{e.preventDefault();show(!expanded,e.detail===0);};
  toggle.onkeydown=e=>{if(e.key===' '){e.preventDefault();show(true,true);}};
  control.onpointerenter=e=>{if(e.pointerType==='mouse')show(true);};
  control.onpointerleave=e=>{if(e.pointerType==='mouse'&&!control.contains(document.activeElement))show(false);};
  base.onchange=e=>{if(e.target.matches('input[type=radio]'))selecionaFundoCava(e.target.value);};
  base.onclick=e=>{if(e.detail>0&&e.target.matches('input[type=radio]'))show(false);};
  control.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();show(false,true);}};
  control.onfocusout=e=>{if(e.relatedTarget&&!control.contains(e.relatedTarget))show(false);};
  const away=e=>{if(expanded&&!control.contains(e.target))show(false);};
  const outer=new AbortController(),inner=new D.defaultView.AbortController();
  document.addEventListener('pointerdown',away,{capture:true,signal:outer.signal});D.addEventListener('pointerdown',away,{capture:true,signal:inner.signal});
  const ro=new ResizeObserver(position);for(const node of [host,frame,anchor,D.getElementById('wrap')])if(node)ro.observe(node);
  window.addEventListener('resize',position,{signal:outer.signal});
  menuFundoCava={sync,close:()=>show(false),toggle,position,destroy(){outer.abort();inner.abort();ro.disconnect();wrap.remove();}};
  show(false);position();atualizaOpcoesFundoCava();
}

const FUNDOS_CAVA=gmNomesDeFundos();
const ZOOM_FUNDO_CAVA={'Satélite (Google)':22,'Híbrido (Google)':22,'Satélite (Esri)':19,'Ruas (OSM)':19,'Topográfico (OpenTopo)':17};
let fundoCavaTimer=0,fundoCavaKey='',fundoCavaOrtoState=[];
const ORTO_FUNDO_CAVA='ortofoto:';
function fontesOrtoCava(){return typeof cnOrtoSources==='function'?cnOrtoSources():[];}
function nomeFundoCavaValido(name){return typeof name==='string'&&(FUNDOS_CAVA.includes(name)||name.startsWith(ORTO_FUNDO_CAVA));}
function atualizaOpcoesFundoCava(){
 if(!menuFundoCava)return;
 const fontes=fontesOrtoCava(),value=fundoCava(),opts=FUNDOS_CAVA.filter(n=>baseLayers[n]).map(n=>[n,n]);
 for(const {id,o} of fontes){
   const nome=String(o.name||'Ortofoto').trim();
   // O provedor já tem ícone. A cópia local continua sendo uma camada do projeto.
   if(nome.localeCompare('Satélite (Google)','pt-BR',{sensitivity:'base'})===0)continue;
   opts.push([ORTO_FUNDO_CAVA+id,'Ortofoto · '+nome]);
 }
 if(value.startsWith(ORTO_FUNDO_CAVA)&&!fontes.some(q=>ORTO_FUNDO_CAVA+q.id===value))opts.push([value,'Ortofoto indisponível']);
 menuFundoCava.sync(opts,value);
}
function opacidadeOrtoCava(source){
 return source===S.img?orthoOpacidade():Math.max(0,Math.min(1,n(source?.opacity??1,1)));
}
function sincronizaOpacidadeOrtoCava(valor){
 if(S._view!=='cava2'||!S.img?.url||S.img.visible===false)return;
 const nome=fundoCava();
 if(nome===ORTO_FUNDO_CAVA+S.img._ortoId){
   estado.frame?.contentWindow?.GeoMineCavaBasemap?.setOrthoOpacity(nome,valor);
 }else if(!estado.fundoMapa&&!nome.startsWith(ORTO_FUNDO_CAVA)){
   agendaContexto();
 }
}
function planoOrtoFundoCava(source,crs){
 const info=typeof v3OrthoTextureInfo==='function'?v3OrthoTextureInfo(source,crs):null;if(!info)return [];
 const b=info.b,cols=8,rows=8,points=[];
 for(let row=0;row<=rows;row++)for(let col=0;col<=cols;col++){
  const x=b[0]+(b[2]-b[0])*col/cols,y=b[3]-(b[3]-b[1])*row/rows,
   q=info.crs===crs?[x,y]:reproj(info.crs,crs,x,y);
  if(!q?.every(Number.isFinite))return [];points.push({x:q[0],y:q[1]});
 }
 return [{kind:'ortho',url:info.url,opacity:opacidadeOrtoCava(source),mesh:{cols,rows,points}}];
}
function fundoCava(){
 if(nomeFundoCavaValido(estado.fundoMapa))return estado.fundoMapa;
 const main=S.img?.visible!==false&&S.img?.url?fontesOrtoCava().find(q=>q.o===S.img):null;
 if(main)return ORTO_FUNDO_CAVA+main.id;
 return FUNDOS_CAVA.includes(S.getBase?.()||S._base)?(S.getBase?.()||S._base):'Satélite (Google)';
}
function planoFundoCava(view,width,height,crs,name){
 if(name==='Sem fundo'||!TILE_URLS[name]||!view||!(view.escala>0)||width<2||height<2)return [];
 const s=view.escala,x0=-view.ox/s,x1=(width-view.ox)/s,y0=(view.oy-height)/s,y1=view.oy/s;
 const ll=[];
 for(const x of [x0,(x0+x1)/2,x1])for(const y of [y0,(y0+y1)/2,y1]){
  const q=toWGS(crs,x,y);if(!q?.every(Number.isFinite)||Math.abs(q[0])>180||Math.abs(q[1])>85)return [];
  ll.push(q);
 }
 const W=Math.min(...ll.map(p=>p[0])),E=Math.max(...ll.map(p=>p[0])),south=Math.min(...ll.map(p=>p[1])),north=Math.max(...ll.map(p=>p[1]));
 if(E-W>180)return [];
 const a=lonlat2tile(W,north,0),b=lonlat2tile(E,south,0),dx=b[0]-a[0],dy=b[1]-a[1];
 if(!(dx>0&&dy>0))return [];
 let z=Math.max(0,Math.min(ZOOM_FUNDO_CAVA[name],Math.floor(Math.log2(Math.max(width/(dx*256),height/(dy*256)))))),range;
 for(;z>=0;z--){
  const n=2**z,p=lonlat2tile(W,north,z),q=lonlat2tile(E,south,z);
  range={x0:Math.max(0,Math.floor(p[0])-1),x1:Math.min(n-1,Math.floor(q[0])+1),y0:Math.max(0,Math.floor(p[1])-1),y1:Math.min(n-1,Math.floor(q[1])+1)};
  if((range.x1-range.x0+1)*(range.y1-range.y0+1)<=64)break;
 }
 if(z<0||!range)return [];
 const out=[],cols=2,rows=2;
 for(let x=range.x0;x<=range.x1;x++)for(let y=range.y0;y<=range.y1;y++){
  const points=[];
  for(let row=0;row<=rows;row++)for(let col=0;col<=cols;col++){
   const ll=tile2lonlat(x+col/cols,y+row/rows,z),p=fromWGS(crs,ll[0],ll[1]);
   if(!p?.every(Number.isFinite))return [];points.push({x:p[0],y:p[1]});
  }
  out.push({x,y,z,url:TILE_URLS[name](z).replace('{x}',x).replace('{y}',y),mesh:{cols,rows,points}});
 }
 return out;
}
function atualizaFundoCava(){
 clearTimeout(fundoCavaTimer);fundoCavaTimer=0;
 const A=api(),renderer=estado.frame?.contentWindow?.GeoMineCavaBasemap,D=doc2D(),cv=D?.getElementById('cv');
 if(!A||!renderer||!cv)return false;
 atualizaOpcoesFundoCava();const name=fundoCava();
 if(S._view!=='cava2'||!workspace()?.classList.contains('on'))return false;
 const view=A.getView(),crs=estado.crs||S.workCRS,isOrtho=name.startsWith(ORTO_FUNDO_CAVA),
  ortho=isOrtho?fontesOrtoCava().find(q=>ORTO_FUNDO_CAVA+q.id===name)?.o:null;
 const imageState=[ortho,ortho?._workPreviewURL,ortho?.url,ortho?._crsFixo,ortho?._sourceCRS,...(ortho?.b||[]),ortho?._warpWM,...(ortho?._llbounds?.flat()||[])];
 if(imageState.length!==fundoCavaOrtoState.length||imageState.some((v,i)=>v!==fundoCavaOrtoState[i])){fundoCavaKey='';fundoCavaOrtoState=imageState;}
 /* O OLHO DA ÁRVORE MANDA TAMBÉM NO FUNDO (01/12/2026: "eu desligo a ortofoto … a ortofoto volta
    a aparecer"). A ortofoto escolhida como fundo era pintada mesmo desligada na árvore; agora,
    desligada, ela não é desenhada — e volta ao ligar o olho. */
 const oculta=isOrtho&&!!ortho&&ortho.visible===false;
 const key=[S.projectId,crs,name,oculta?'oculta':'',...(isOrtho?[]:[view.escala,view.ox,view.oy,cv.clientWidth,cv.clientHeight])].join('|');
 if(key===fundoCavaKey){
   if(ortho)renderer.setOrthoOpacity(name,opacidadeOrtoCava(ortho));
   return true;
 }
 fundoCavaKey=key;
 let tiles=[];try{tiles=oculta?[]:isOrtho?planoOrtoFundoCava(ortho,crs):planoFundoCava(view,cv.clientWidth,cv.clientHeight,crs,name);}catch(e){console.warn('Fundo da cava:',e.message);}

 renderer.setTiles(tiles,name);return true;
}
function agendaFundoCava(){clearTimeout(fundoCavaTimer);fundoCavaTimer=setTimeout(atualizaFundoCava,70);}
function selecionaFundoCava(name){
 if(!FUNDOS_CAVA.includes(name)&&!fontesOrtoCava().some(q=>ORTO_FUNDO_CAVA+q.id===name))return false;
 estado.fundoMapa=name;fundoCavaKey='';atualizaContexto();atualizaFundoCava();salvaRegistroLocal();
 window.GeoMineSessionAutosave?.markDirty('fundo da cava');return true;
}
function statusFundoCava(e){
 const q=e.detail,el=menuFundoCava?.toggle;if(!el||q?.provider!==fundoCava())return;
 const text=q.loading?'Carregando fundo…':q.total&&q.failed===q.total?'Fundo indisponível. Escolha outra opção.':q.provider.startsWith(ORTO_FUNDO_CAVA)&&!q.total?'Ortofoto indisponível neste projeto.':'Fundo da cava';
 el.title=text;el.setAttribute('aria-busy',String(!!q.loading));
}

function feicaoIntersecaoEmPrimeiroPlano(L,f){
  if(L?.gtype!=='line')return false;
  const labels=[f?.props?.ELEMENTO,f?.props?.TIPO,f?.props?.CLASSE].map(v=>
    String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase());
  return labels.some(v=>v==='intersecao'||v.startsWith('intersecao ')||v==='daylight'||v==='rb31-inter');
}
/* MDT marcado como visível mas ainda sem desenho: o projeto abre adiando o
   desenho das camadas ocultas (o MDT de origem fica oculto enquanto a variante
   Recortada está ativa) e a troca de variante religava só a marca "visível".
   Resultado: olho ligado na árvore e nada no Mapa 2D nem na aba Cava. */
function cava2GaranteDesenhoDoRaster(r){
  if(!r||r.visible===false)return false;
  try{
    if(r._projectDrawDeferred&&typeof renderRaster==='function'){
      const d=desenhoAtual(),previaAtual=d?.mdtId===r.id&&estado.cutHashes[d.id]===hashCorteMdt(d,r,false);
      renderRaster(r);
      // A primeira pintura do MDT só atualiza a revisão de exibição.
      if(previaAtual)estado.cutHashes[d.id]=hashCorteMdt(d,r,false);
      return true;
    }
    if(r.overlay&&typeof map!=='undefined'&&map&&!map.hasLayer(r.overlay)&&!(typeof demTilesAtivo==='function'&&demTilesAtivo(r))){
      r.overlay.addTo(map);if(typeof zApply==='function')zApply();return true;
    }
  }catch(e){console.warn('Cava2: MDT visível sem desenho',e);}
  return false;
}
function contextoDasCamadas(){
  const atual=desenhoAtual(),temDesign=!!designRuntime(atual),out=[],candidatos=[];
  const limite=240000,camadas=[...(S.layers||[])].sort((a,b)=>(b._cava2Managed?1:0)-(a._cava2Managed?1:0));
  for(const L of camadas){
    if(L.visible===false||!['line','polygon','point'].includes(L.gtype))continue;
    const dono=L._cava2DesignId||L._cava2CutOf||L._cava2CutFillOf||L._cava2CutSnapshotOf;
    if(dono){
      if(dono!==atual?.id)continue;
      if(atual.variante==='recortada'){
        if(L._cava2CutSnapshotId!==atual.resultadoCorte?.id)continue;
      }else if(L._cava2CutSnapshotOf||L._cava2CutFillOf)continue;
    }
    /* Quando a aba ativa tem receita paramétrica, sua versão editável será
       desenhada pelo motor. Sem receita, a camada continua como referência
       para nunca abrir um canvas aparentemente vazio. */
    const editavel=temDesign&&L._cava2DesignId===atual?.id;
    const plano=window.GeoMineGeology?.boreholePlan,sondagem=plano?.isLayer(L);
    if(sondagem&&treeGroupHidden(L))continue;
    for(const [idx,f] of (L.features||[]).entries()){
      if(editavel&&!cava2EhContato(f))continue;
      if(!f?.geom||(typeof featureVisible==='function'&&!featureVisible(L,f)))continue;
      let st={stroke:L.color||'#687786',color:L.color||'#687786',weight:L.weight||1,fill:L.fill||0,dash:''};
      try{if(typeof featureStyle==='function')st={...st,...featureStyle(L,f)};}catch(e){}
      let label='';
      if(sondagem){
        const linha=plano.style(L,st),traco=linha&&plano.plan(L,f);
        if(traco&&!traco.vertical)candidatos.push({L,f,P0:traco.points,st:{...st,stroke:linha.color,
          weight:linha.weight,dash:linha.dash.join(' ')},borehole:true});
        if(labelCfg(L).onMap!==false&&labelAtivo(L))label=labelText(L,f,idx)||'';
      }
      for(const P0 of caminhosDaGeometria(f.geom))if(P0?.length)candidatos.push({L,f,P0,st,borehole:sondagem,label,
        closed:L.gtype==='polygon',point:L.gtype==='point'});
    }
  }
  /* Todas as feições recebem amostragem proporcional dentro do orçamento.
     O redutor preserva quinas em vez de pegar “um vértice a cada N”, que
     deformava limites oficiais. */
  const baseTotal=candidatos.reduce((s,c)=>s+Math.min(c.P0.length,4000),0),
    fator=baseTotal>limite?limite/baseTotal:1;
  const gruposPoligonos=new Map();
  for(const c of candidatos){
    const minimo=c.point?1:(c.closed?4:2),alvo=Math.max(minimo,Math.floor(Math.min(c.P0.length,4000)*fator)),
      reduzido=reduzCaminhoPreservandoForma(c.P0,alvo,c.closed),P=reduzido.map(p=>{
        if(!c.borehole)return pontoNoTrabalho(c.L,p);
        const xy=reproj(c.L.crs||S.workCRS,atual?.crs||S.workCRS,p[0],p[1]);
        return {x:xy[0],y:xy[1]};
      });
    if(!P.length)continue;
    if(c.closed&&gruposPoligonos.has(c.f)){gruposPoligonos.get(c.f).paths.push(P);continue;}
    const item={paths:[P],layerId:c.L.id,borehole:!!c.borehole,label:c.label,contactHalo:c.st.contactHalo,contactLabel:c.st.contactHalo?cava2NomeContato(atual?.tipo):null,foreground:!!c.borehole||feicaoIntersecaoEmPrimeiroPlano(c.L,c.f),
      /* contato publicado deste desenho: no arrasto o motor o troca pela linha ao vivo (cava-slice.js) */
      contato:temDesign&&c.L._cava2DesignId===atual?.id&&cava2EhContato(c.f),color:c.st.stroke||c.st.color||c.L.color||'#687786',
      fillColor:c.st.color||c.st.stroke||c.L.color||'#687786',
      weight:Number.isFinite(+c.st.weight)?+c.st.weight:1,dash:c.st.dash||'',opacity:Number.isFinite(+c.st.opacity)?+c.st.opacity:1,
      /* Mesma regra do Mapa 2D: hatch=none significa contorno sem qualquer
         preenchimento, mesmo quando um valor antigo de fill ainda existe. */
      fill:c.closed&&c.st.hatch!=='none'?(+c.st.fill||0):0,
      fillOpacity:c.closed&&c.st.hatch!=='none'?(+c.st.fill||0):0,
      hatch:c.closed?(c.st.hatch||'solid'):'none',hatchScale:n(c.st.hatchScale,1),
      closed:c.closed,point:c.point};out.push(item);if(c.closed)gruposPoligonos.set(c.f,item);
  }
  /* As superfícies e a ortofoto pertencem à mesma árvore visual do 2D.
     Reaproveitar o PNG já renderizado evita recalcular MDTs grandes e mantém
     exatamente a simbologia e a opacidade escolhidas no projeto. */
  /* A árvore manda também na ordem (22/11/2026 — print com o DEM ligado e a
     nota "não aparece aqui"): as imagens seguem de baixo para cima da pilha e
     ficam SOBRE o fundo de satélite, como no Mapa 2D. Quando o fundo é a
     ortofoto principal do projeto, o que a árvore põe abaixo dela continua
     por baixo (belowBasemap). */
  const pilha=S.stack||[],posicao=k=>pilha.indexOf(k),imagens=[];
  for(const L of camadas){
    const item=window.GeoMineGeology?.blockViews?.cavaLayer(L,atual?.crs||S.workCRS);
    if(item)imagens.push({pos:posicao('L:'+L.id),item});
  }
  for(const r of (S.rasters||[])){
    if(r.visible===false)continue;
    if(cava2RasterGerado(r) && r.id!==atual?.mdtId &&
        (atual?.variante!=='recortada'||r.src.designId!==atual.id))continue;
    cava2GaranteDesenhoDoRaster(r);
    const geo=r._url?georreferenciaDoOverlay(r.overlay):null;
    if(geo)imagens.push({pos:posicao('R:'+r.id),item:{imageUrl:r._url,bounds:geo.bounds,mesh:geo.mesh,
      opacity:n(r.style?.opacity,.8),name:r.name||'Raster'}});
  }
  const I=S.img,fundo=fundoCava(),
    ortoFundo=fundo.startsWith(ORTO_FUNDO_CAVA)?fontesOrtoCava().find(q=>ORTO_FUNDO_CAVA+q.id===fundo)?.o:null;
  // A ortofoto usada como fundo já é desenhada na posição dela na pilha.
  if(!estado.fundoMapa&&I?.visible!==false&&I?.url&&I!==ortoFundo){
    const op=orthoOpacidade();
    /* I.url é a prévia fixa integral. Nunca usamos os bounds atuais do overlay:
       durante o modo HD ele pode conter apenas a janela visível, o que antes
       esticava a ortofoto inteira para dentro dessa janela. */
    const geo=I._warpWM&&I._llbounds?georreferenciaMercatorDaImagem(I._llbounds,8):
      (Array.isArray(I.b)&&I.b.length===4?{bounds:I.b.slice(),mesh:null}:georreferenciaDoOverlay(I.overlay));
    if(geo)imagens.push({pos:posicao('I:0'),item:{imageUrl:I.url,bounds:geo.bounds,mesh:geo.mesh,opacity:op,name:I.name||'Ortofoto'}});
  }
  {
    const posOrto=ortoFundo&&ortoFundo===I?posicao('I:0'):-1;
    imagens.sort((a,b)=>b.pos-a.pos);                      // índice 0 é o topo da árvore: o maior vai primeiro (por baixo)
    for(const q of imagens){
      if(posOrto>=0&&q.pos>posOrto)q.item.belowBasemap=true;
      out.push(q.item);
    }
  }
  // A new/empty Cava must fit the selected ortho too. Background images are
  // not vector geometry, so provide only their extent to the editor's fit.
  if(!temDesign&&fundoCava().startsWith(ORTO_FUNDO_CAVA)){
    const source=fontesOrtoCava().find(q=>ORTO_FUNDO_CAVA+q.id===fundoCava())?.o,
      info=typeof v3OrthoTextureInfo==='function'?v3OrthoTextureInfo(source,estado.crs||S.workCRS):null;
    if(info)out.push({bounds:info.workBounds.slice(),paths:[],name:source.name||'Ortofoto'});
  }
  return out;
}
function visibilidadeDoDesenho(d){
  if(!d)return {on:false,crista:false,pe:false,rampa:false};
  if(d.variante==='recortada')return {on:false,crista:false,pe:false,rampa:false};
  const bruta=camadaDoDesenho(d.id),corte=camadaCorteDoDesenho(d.id),
    L=d.cutMdt&&corte?corte:bruta;
  if(d.cutMdt&&corte?._cava2CutFinalized)return {on:false,crista:false,pe:false,rampa:false};
  if(!L)return {on:true,crista:true,pe:true,rampa:true};
  const cats=L.sym?.mode==='cat'?(L.sym.cats||[]):[],vis=nome=>{
    const c=cats.find(q=>String(q.value)===nome);return !c||c.vis!==false;
  };
  return {on:L.visible!==false,crista:vis('Crista'),pe:vis('Pé'),rampa:vis('Rampa')};
}
function aplicaVisibilidadeDesenho(redraw=true){
  const A=api(),d=desenhoAtual();
  if(!A||!d||typeof A.setObjectVisibility!=='function')return false;
  A.setObjectVisibility(d.tipo,visibilidadeDoDesenho(d),redraw);return true;
}
function estilosDoDesenho(d){
  const bruta=camadaDoDesenho(d?.id),corte=camadaCorteDoDesenho(d?.id),
    L=d?.cutMdt&&corte?corte:bruta;
  if(!L)return null;
  const s=L.sym||{},cats=s.mode==='cat'?(s.cats||[]):[],item=nome=>{
    const c=cats.find(q=>String(q.value)===nome)||{};
    return {color:c.stroke||c.color||s.stroke||s.color||L.color||'#111111',
      weight:n(c.weight??s.weight??L.weight,1.5),dash:c.dash??s.dash??'',
      opacity:Math.max(0,Math.min(1,n(c.opacity??s.opacity,1))),
      fill:Math.max(0,Math.min(1,n(c.fill??s.fill,0)))};
  };
  return {crista:item('Crista'),pe:item('Pé'),rampa:item('Rampa'),intersecao:item('Interseção')};
}
function aplicaEstiloDesenho(redraw=true){
  const A=api(),d=desenhoAtual(),e=d&&estilosDoDesenho(d);
  if(!A||!d||!e||typeof A.setObjectStyle!=='function')return false;
  A.setObjectStyle(d.tipo,e,redraw);return true;
}
/* Publicar várias camadas dispara uma notificação de estilo por camada.
   A reconstrução continua exata, mas ocorre só uma vez no próximo frame. */
/* Cada drawLayer feito com a aba Cava aberta pedia a reconstrução de todo o contexto (todas as
   camadas e imagens) e um redesenho completo. A camada Bruta do desenho ativo não entra no
   contexto — o motor desenha a versão editável —, então redesenhá-la a cada edição não precisa
   reconstruir nada: era trabalho repetido a cada vértice movido, e a imagem de fundo "tremia". */
function sincronizaEstilosDaCamada(L){
  const d=desenhoAtual();
  if(L&&d&&L._cava2DesignId===d.id&&d.variante!=='recortada'&&designRuntime(d)&&!L.features.some(cava2EhContato))return false;
  agendaContexto();return true;
}
function agendaContexto(){
  if(!api()||estado.contextFrame)return;
  estado.contextFrame=requestAnimationFrame(()=>{estado.contextFrame=0;atualizaContexto();});
}
function atualizaContexto(){
  if(estado.contextFrame){cancelAnimationFrame(estado.contextFrame);estado.contextFrame=0;}
  const A=api();if(!A||typeof A.setContextLayers!=='function')return false;
  aplicaVarianteCava(desenhoAtual());
  A.setContextLayers(contextoDasCamadas(),false);aplicaVisibilidadeDesenho(false);aplicaEstiloDesenho(false);
  const d=desenhoAtual();A.setVolumeSummary?.(d?{name:d.nome,type:d.tipo,swelling:d.empolamento??null,
    cut:d.variante==='recortada'?d.resultadoCorte?.volumes:null}:null);window.GeoMineCavaSlice?.sync();A.redesenha();agendaFundoCava();return true;
}
function atualizaNavegacaoAbas(revelaAtiva){
  const box=document.getElementById('cava2DesignTabs');if(!box||!box.clientWidth)return;
  const ativa=box.querySelector('.on');
  if(revelaAtiva&&ativa){
    const b=box.getBoundingClientRect(),a=ativa.getBoundingClientRect();
    if(a.left<b.left)box.scrollLeft-=b.left-a.left;
    else if(a.right>b.right)box.scrollLeft+=a.right-b.right;
  }
  const prev=document.getElementById('cava2TabsPrev'),next=document.getElementById('cava2TabsNext');
  if(prev)prev.disabled=box.scrollLeft<=1;
  if(next)next.disabled=box.scrollLeft+box.clientWidth>=box.scrollWidth-1;
}
function pedeNomeDaAba(d){
  if(estado.busyCut || d.id!==estado.desenhoId)return;
  const nome=window.prompt('Nome do desenho',d.nome)?.trim();
  if(nome && nome!==d.nome)renomeiaAtual(nome);
}
function renderAbas(){
  const box=document.getElementById('cava2DesignTabs');if(!box)return;
  box.innerHTML='';
  const lista=document.getElementById('cava2DesignList'),novo=document.getElementById('cava2NewDesign');
  if(novo)novo.disabled=!estado.ready;
  if(lista){lista.replaceChildren(new Option('▾',''));lista.disabled=!estado.desenhos.length;}
  estado.desenhos.forEach(d=>{
   /* a subaba Recortada existe enquanto o resultado existe: apagadas as linhas e o MDT recortado
      (pela lixeira da subaba ou pela árvore), ela sai — antes ficava uma aba que não abria nada.
      O Desfazer e um novo Recortar a trazem de volta. */
   for(const variante of d.somenteRecortada?['recortada']:['bruta',...(resultadoCavaDisponivel(d)?['recortada']:[])]){
    const b=document.createElement('button');b.type='button';b.className='cava2-design-tab';
    b.classList.toggle('on',d.id===estado.desenhoId&&(d.variante||'bruta')===variante);b.dataset.designId=d.id;b.dataset.variant=variante;
    const versao=variante==='bruta'?'Bruta':'Recortada';
    b.innerHTML=`<span class="cava2-tab-kind">${esc(versao)}</span><span class="cava2-tab-name">${esc(d.nome)}</span>`;
    b.title=`${d.nome} — ${versao}`;b.setAttribute('aria-label',b.title);
    b.setAttribute('role','tab');b.setAttribute('aria-selected',String(b.classList.contains('on')));b.tabIndex=b.classList.contains('on')?0:-1;
    b.onclick=()=>trocaDesenho(d.id,variante,true);box.appendChild(b);
    if(b.classList.contains('on')){
      const editar=document.createElement('button');
      editar.type='button';editar.className='cava2-tab-rename';editar.textContent='✎';
      editar.title='Renomear desenho';editar.setAttribute('aria-label',editar.title);
      editar.disabled=estado.busyCut;editar.onclick=()=>pedeNomeDaAba(d);
      box.appendChild(editar);
      // ✕ da aba ativa: exclui ESTA aba (ver excluiAbaAtual)
      const excluir=document.createElement('button');
      excluir.type='button';excluir.className='cava2-tab-rename cava2-tab-delete';excluir.textContent='✕';
      excluir.title=variante==='bruta'?'Excluir esta aba: a Bruta deste desenho':'Excluir esta aba: a Recortada e seus produtos';
      excluir.setAttribute('aria-label',excluir.title);excluir.dataset.variant=variante;
      excluir.disabled=estado.busyCut||(!!d.somenteRecortada&&!d.brutaExcluida);excluir.onclick=()=>excluiAbaAtual();
      box.appendChild(excluir);
      b.ondblclick=e=>{e.preventDefault();pedeNomeDaAba(d);};
      b.onkeydown=e=>{if(e.key==='F2'){e.preventDefault();e.stopPropagation();pedeNomeDaAba(d);}};
    }
    if(lista){const o=new Option(b.title,`${d.id}/${variante}`);o.dataset.designId=d.id;o.dataset.variant=variante;lista.add(o);}
   }
  });
  if(!estado.desenhos.length){const vazio=document.createElement('span');vazio.className='cava2-tabs-empty';vazio.textContent='Crie uma cava ou DCE em ＋ Nova';box.appendChild(vazio);}
  cava2AtualizaBotaoApagadas();
  requestAnimationFrame(()=>atualizaNavegacaoAbas(true));
}
function atualizaCampos(d){
  if(!d)return;
  estado.alvo=d.tipo;estado.baseZ=n(d.baseZ);estado.crs=d.crs||S.workCRS;estado.fonte=clone(d.fonte)||null;
  const t=document.getElementById('cava2Target'),nm=document.getElementById('cava2Name'),z=document.getElementById('cava2BaseZ');
  if(t)t.value=d.tipo;if(nm)nm.value=d.nome;if(z)z.value=String(estado.baseZ);
  const swelling=doc2D()?.getElementById('ccmgisEmpolamento');if(swelling)swelling.value=d.empolamento??'';
  populaMdts(d);
  aplicaTipoNoMotor(d.tipo);
}
function criaNovoDesenho(tipo){
  if(!estado.ready||estado.busyCut)return null;
  salvaAtual(true);
  const d=novoRegistro(tipo);estado.desenhos.push(d);estado.desenhoId=d.id;
  aplicaDesenho(d,false);renderAbas();salvaRegistroLocal();
  status(rasterDoDesenho(d)?`${tipoNome(d.tipo)} “${d.nome}” criada · desenhe o limite; a Interseção será dinâmica.`:
    `${tipoNome(d.tipo)} “${d.nome}” criada · escolha primeiro o MDT de trabalho.`,!rasterDoDesenho(d));
  window.GeoMineWorkspaceResume?.request();return d;
}
function iniciaDesenho(tipo){
  if(!estado.ready||estado.busyCut)return false;
  tipo=tipo==='pilha'?'pilha':'cava';
  const d=desenhoAtual(),A=api(),temBase=Object.values(A?.objs||{}).some(o=>o?.base?.length);
  let retomar=false;
  if(d && !d.somenteRecortada && d.tipo===tipo && temBase){
    cava2ReconciliaApagadas(d,camadaDoDesenho(d.id));
    retomar=!!d.apagadas?.length || Object.entries(A.objs).some(([k,o])=>
      A.tipoDe(k)===tipo && o.base?.length && (o.retomarPartida || o.design?.nBancos===0));
  }
  if(!d || d.somenteRecortada || (temBase && !retomar) || d.tipo!==tipo)criaNovoDesenho(tipo);
  if(!rasterDoDesenho(desenhoAtual())){exigeMdt();return false;}
  return api()?.beginDrawing?.(tipo);
}
/* TROCAR DE ABA NÃO MEXE NO ZOOM (20/12/2026, print do iPad com as abas Bruta/Recortada das DCEs
   1 A, 1 B e 1 C: "toda vez que mudo de aba na cava ele muda o zoom"). Aplicar o desenho da outra
   aba acionava o "Ajustar vista ao desenho", e o enquadramento em que a pessoa comparava as abas
   se perdia a cada toque. Pelas abas e pela lista de desenhos (manterVista) a vista que está na
   tela é conservada; se o desenho da aba nova ficou todo fora dela, um aviso lembra o botão
   Ajustar. Quem pede para abrir um desenho ("Abrir Bruta na Cava", na árvore) continua
   recebendo o desenho enquadrado. */
function trocaDesenho(id,variante,manterVista){
  if(estado.busyCut){status('Aguarde o recorte terminar para trocar de aba.');return false;}
  const d=estado.desenhos.find(x=>x.id===id);if(!d)return;
  if(d.somenteRecortada)variante='recortada';
  if(id===estado.desenhoId&&(!variante||variante===d.variante))return;
  const vista=manterVista?vistaDaCava():null;
  salvaAtual(true);
  if(variante)d.variante=variante==='recortada'&&resultadoCavaDisponivel(d)?'recortada':'bruta';
  estado.desenhoId=id;aplicaDesenho(d,false,vista);renderAbas();salvaRegistroLocal();
  if(typeof refreshUI==='function')refreshUI();
  status(`${tipoNome(d.tipo)} “${d.nome}” ativa.`);
  if(vista&&desenhoForaDaVista()&&typeof toast==='function')toast(`“${d.nome}” está fora da vista. Toque em Ajustar vista ao desenho para enquadrar.`);
}
function renomeiaAtual(nome){
  const d=desenhoAtual();if(!d)return;
  d.nome=nomeUnico(nome||proximoNome(d.tipo),d.id);
  const e=document.getElementById('cava2Name');if(e)e.value=d.nome;
  const L=camadaDoDesenho(d.id);if(L){L.name=nomeCamada(d);if(typeof refreshUI==='function')refreshUI();}
  const C=camadaCorteDoDesenho(d.id);if(C)C.name=nomeCorteMdt(d,rasterDoDesenho(d));
  renderAbas();salvaRegistroLocal();status(`Desenho renomeado para “${d.nome}”.`);
}
function mudaTipoAtual(tipo){
  const d=desenhoAtual();if(!d)return;tipo=tipo==='pilha'?'pilha':'cava';
  salvaAtual(false);d.tipo=tipo;estado.alvo=tipo;aplicaTipoNoMotor(tipo);
  if(/^Cava \d+$|^DCE \d+$/i.test(d.nome))d.nome=nomeUnico(proximoNome(tipo),d.id);
  atualizaCampos(d);renderAbas();sincronizaCamadas(false);salvaRegistroLocal();
}

function feicaoSelecionada(){
  const sf=S&&S.selFeat,L=sf&&sf.layer;
  if(L&&Number.isInteger(sf.idx)&&L.features?.[sf.idx])return {L,f:L.features[sf.idx]};
  const A=typeof activeLayer==='function'?activeLayer():null;
  if(A&&A.features?.length===1)return {L:A,f:A.features[0]};
  return null;
}
function anelDaFeicao(f){
  if(!f)return null;let g=f.geom;
  if(f.multi&&Array.isArray(g?.[0]?.[0]))g=g[0];
  if(!Array.isArray(g)||g.length<3)return null;
  const out=g.map(p=>({x:n(p[0]),y:n(p[1])}));
  if(out.length>3&&Math.hypot(out[0].x-out.at(-1).x,out[0].y-out.at(-1).y)<1e-8)out.pop();
  return out.length>=3?out:null;
}
function zDaFeicao(f){
  const z=Array.isArray(f?.zg)&&Array.isArray(f.zg[0])?f.zg[0][0]:Array.isArray(f?.zg)?f.zg[0]:f?.zg;
  return Number.isFinite(+z)?+z:null;
}
/* DESENHO NOVO A PARTIR DE UMA LINHA QUE JÁ EXISTE NO 2D (pedido de 28/11/2026: "eu devo poder
   selecionar qual linha eu quero usar … não consigo começar uma cava nova com as linhas que tem
   ali"). A importação da feição selecionada existia sem botão nenhum. No "＋ Nova" há agora as
   duas opções "da linha selecionada no 2D": a feição selecionada na aba 2D (linha ou polígono —
   inclusive uma linha da Recortada) vira o limite de um desenho novo, na cota dela. Nada é
   apagado nos outros desenhos. Sem feição selecionada, ou sem MDT, avisa e não cria aba vazia. */
function novoDesenhoDaFeicao(tipo){
  if(!estado.ready||estado.busyCut)return null;
  const it=feicaoSelecionada(),P=it&&anelDaFeicao(it.f);
  if(!it||!P){status('Selecione antes, na aba 2D, a linha ou o polígono que vai ser o limite (toque nela com a seta de selecionar) e volte aqui.',true);
    if(typeof toast==='function')toast('Selecione no 2D a linha que vai ser o limite');return null;}
  const d=criaNovoDesenho(tipo==='pilha'?'pilha':'cava');if(!d)return null;
  if(!rasterDoDesenho(d)){exigeMdt();return d;}
  importaSelecionada();
  return d;
}
/* COPIAR LINHA DE OUTRO DESENHO (pedido de 01/12/2026: "quando eu criei o DCE 2, eu devo poder
   copiar as linhas do DCE 1, ou pelo menos uma linha, para usar lá como linha base … do outro
   DCE ou outra versão do mesmo DCE"). No "＋ Nova" a opção abre uma janela em cards: 1) o desenho
   de origem; 2) a linha, escolhida tocando na figura ou na lista (pé/crista e cota), ou "todas
   as linhas" (duplica o desenho inteiro, com rampas e ajustes); 3) o destino — o desenho atual
   quando ele ainda está vazio, ou uma DCE/cava nova. A linha copiada vira o limite, na cota
   dela. O desenho de origem não é alterado. */
function linhasDoDesenho(d){
  const A=api(),atual=desenhoAtual();if(!A||!d||d.somenteRecortada)return [];
  const mesmo=!!atual&&atual.id===d.id;
  if(!mesmo){if(!d.engine)return [];salvaAtual(false);if(!carregaMotor(d)){if(atual)carregaMotor(atual);return [];}}
  const out=[];
  try{
    const ordem=k=>k===d.tipo?-1:n(String(k).split('#')[1],0);
    Object.keys(A.objs||{}).filter(k=>k===d.tipo||k.startsWith(d.tipo+'#')).sort((a,b)=>ordem(a)-ordem(b)).forEach(k=>{
      const aneis=A.objs[k]?.design?.aneis||[];
      for(const a of aneis){
        const P=(a.P||[]).map(q=>({x:+n(q.x).toFixed(3),y:+n(q.y).toFixed(3)}));
        if(P.length>3&&Math.hypot(P[0].x-P.at(-1).x,P[0].y-P.at(-1).y)<1e-6)P.pop();
        // a linha desenhada do primeiro bloco é o limite do desenho: copiá-la é copiar o desenho
        if(P.length>=3)out.push({P,z:n(d.baseZ)+n(a.z),tp:classe(a.tp),limite:k===d.tipo&&a===aneis.at(-1)});
      }
    });
  }finally{
    if(!mesmo&&atual){estado.desenhoId=atual.id;carregaMotor(atual);configuraMdtNoMotor();}
  }
  return out;
}
function desenhoAtualVazio(){
  const A=api(),d=desenhoAtual();if(!A||!d||d.somenteRecortada)return false;
  return !Object.keys(A.objs||{}).some(k=>(k===d.tipo||k.startsWith(d.tipo+'#'))&&A.objs[k]?.base?.length);
}
function aplicaLinhaCopiada(linha,origem,destino){
  if(!estado.ready||estado.busyCut)return false;
  if(destino!=='atual'){if(!criaNovoDesenho(destino==='cava'?'cava':'pilha'))return false;}
  const d=desenhoAtual(),A=api();if(!d||!A)return false;
  if(!rasterDoDesenho(d)){exigeMdt();return false;}
  const alvo=d.tipo,P=linha.P.map(q=>({x:q.x,y:q.y}));
  estado.baseZ=linha.z;d.baseZ=linha.z;const el=document.getElementById('cava2BaseZ');if(el)el.value=String(linha.z);
  estado.crs=origem.crs||S.workCRS;estado.fonte=null;d.crs=estado.crs;d.fonte=null;
  if(typeof A.limpaCadeia==='function')A.limpaCadeia();
  A.objs[alvo].base=P;A.objs[alvo].anc=null;A.objs[alvo].bermas={};A.objs[alvo].prm=null;A.objs[alvo].z0=0;A.blocoAtivo=alvo;cava2ReiniciaFeicoes();A.regen();
  salvaAtual(true);try{doc2D()?.getElementById('b_ajustar')?.click();}catch(e){}
  status(`${linha.tp} da cota ${formataCota(linha.z)} de “${origem.nome}” copiada como limite de “${d.nome}”.`);
  if(typeof toast==='function')toast('Linha copiada para “'+d.nome+'”');
  return true;
}
/* CÓPIA TAL E QUAL (pedido de 20/12/2026: "quando eu copio, ele devia copiar tal e qual está no
   arquivo. Só que ele copia sem os retornos da rampa"). Copiar a linha de LIMITE de um desenho
   para outro do mesmo tipo é copiar o desenho: vão junto as rampas, os retornos, as linhas
   congeladas e os ajustes. Só a cópia de uma linha de dentro (pé ou crista de outra cota), ou
   para outro tipo, começa um desenho novo com os parâmetros do painel. */
function duplicaDesenho(origem,noAtual=false){
  if(!estado.ready||estado.busyCut||!origem?.engine)return false;
  if(desenhoAtual()?.id===origem.id)salvaAtual(false);
  const d=noAtual?desenhoAtual():criaNovoDesenho(origem.tipo);if(!d||d.tipo!==origem.tipo)return false;
  d.engine=clone(origem.engine);d.baseZ=n(origem.baseZ);d.crs=origem.crs||d.crs;d.fonte=null;d.mdtId=origem.mdtId||d.mdtId;
  aplicaDesenho(d,true);salvaAtual(true);renderAbas();
  status(`Todas as linhas de “${origem.nome}” copiadas para “${d.nome}”.`);
  if(typeof toast==='function')toast('“'+origem.nome+'” duplicado em “'+d.nome+'”');
  return true;
}
function abreCopiaDeLinha(){
  if(!estado.ready||estado.busyCut)return;
  document.getElementById('cava2CopiaLinha')?.remove();
  salvaAtual(false);
  const atual=desenhoAtual(),vazio=desenhoAtualVazio();
  // só desenhos que têm linhas: os publicados no 2D e o atual, se já tiver limite
  const origens=estado.desenhos.filter(d=>!d.somenteRecortada&&d.engine&&(atual&&d.id===atual.id?!vazio:!!camadaDoDesenho(d.id)?.features?.length));
  if(!origens.length){status('Ainda não há desenho com linhas para copiar. Desenhe o limite de uma cava ou DCE primeiro.',true);
    if(typeof toast==='function')toast('Nenhum desenho com linhas para copiar');return;}
  const bg=document.createElement('div');bg.id='cava2CopiaLinha';bg.setAttribute('role','dialog');bg.setAttribute('aria-modal','true');bg.setAttribute('aria-label','Copiar linha de outro desenho');
  bg.innerHTML=`<div class="c2cp-box">
    <header><strong>Copiar linha de outro desenho</strong><button type="button" class="c2cp-x" aria-label="Fechar">×</button></header>
    <div class="c2cp-body">
      <section class="gm-work-card"><h4><span class="c2cp-n">1</span>Desenho de origem</h4>
        <select class="c2cp-origem" aria-label="Desenho de origem">${origens.map(d=>`<option value="${esc(d.id)}">${esc(d.nome)}${atual&&d.id===atual.id?' (atual)':''}</option>`).join('')}</select></section>
      <section class="gm-work-card"><h4><span class="c2cp-n">2</span>Linha a copiar</h4>
        <p class="c2cp-dica">Toque na linha da figura ou escolha na lista. Ela vira o limite do desenho de destino, na cota dela.</p>
        <svg class="c2cp-fig" viewBox="0 0 320 200" role="img" aria-label="Linhas do desenho de origem"></svg>
        <div class="c2cp-lista" role="listbox" aria-label="Linhas do desenho de origem"></div></section>
      <section class="gm-work-card"><h4><span class="c2cp-n">3</span>Destino</h4>
        <select class="c2cp-destino" aria-label="Destino da cópia"></select></section>
    </div>
    <footer><span class="c2cp-msg" role="status"></span><button type="button" class="tbtn c2cp-cancela">Cancelar</button><button type="button" class="tbtn primary c2cp-ok" disabled>Copiar</button></footer></div>`;
  document.body.appendChild(bg);
  const $=q=>bg.querySelector(q),selO=$('.c2cp-origem'),selD=$('.c2cp-destino'),fig=$('.c2cp-fig'),lista=$('.c2cp-lista'),ok=$('.c2cp-ok'),msg=$('.c2cp-msg');
  let linhas=[],escolha=-1,T=null;
  const origem=()=>origens.find(d=>d.id===selO.value);
  const fecha=()=>{bg.remove();document.removeEventListener('keydown',tecla,true);};
  const tecla=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();fecha();}};
  const destinos=()=>{
    const o=origem(),ops=[];
    if(escolha===-2)ops.push(['dup',`${tipoNome(o.tipo)} nova, cópia completa de “${o.nome}”`]);
    else{
      if(vazio&&atual&&atual.id!==o.id)ops.push(['atual',`No desenho atual, “${atual.nome}”`]);
      ops.push(['pilha','Em uma DCE nova'],['cava','Em uma cava nova']);
    }
    const antes=selD.value;selD.innerHTML=ops.map(([v,t])=>`<option value="${v}">${esc(t)}</option>`).join('');
    if(ops.some(([v])=>v===antes))selD.value=antes;
  };
  const marca=i=>{
    escolha=i;ok.disabled=!(i>=0||i===-2);
    fig.querySelectorAll('polygon[data-i]').forEach(pl=>pl.classList.toggle('sel',i===-2||+pl.dataset.i===i));
    lista.querySelectorAll('button').forEach(b=>{const s=+b.dataset.i===i;b.classList.toggle('sel',s);b.setAttribute('aria-selected',String(s));});
    destinos();
    msg.textContent=i===-2?'Copia o desenho inteiro, com rampas, retornos e ajustes.':i>=0?`${linhas[i].tp} · cota ${formataCota(linhas[i].z)}`+(linhas[i].limite?' · é o limite: no mesmo tipo de desenho copia tal e qual, com rampas e retornos':''):'';
  };
  const monta=()=>{
    const o=origem();linhas=linhasDoDesenho(o);escolha=-1;ok.disabled=true;
    if(!linhas.length){fig.innerHTML='';lista.innerHTML='<p class="c2cp-dica">Este desenho ainda não tem linhas.</p>';destinos();msg.textContent='';return;}
    let x0=1/0,y0=1/0,x1=-1/0,y1=-1/0;for(const l of linhas)for(const q of l.P){x0=Math.min(x0,q.x);x1=Math.max(x1,q.x);y0=Math.min(y0,q.y);y1=Math.max(y1,q.y);}
    const k=Math.min(304/Math.max(1e-6,x1-x0),184/Math.max(1e-6,y1-y0)),ox=(320-(x1-x0)*k)/2,oy=(200-(y1-y0)*k)/2;
    T=q=>[ox+(q.x-x0)*k,200-oy-(q.y-y0)*k];
    fig.innerHTML=linhas.map((l,i)=>`<polygon data-i="${i}" class="${l.tp==='Pé'?'pe':'crista'}" points="${l.P.map(q=>T(q).map(v=>v.toFixed(1)).join(',')).join(' ')}"/>`).join('');
    lista.innerHTML=`<button type="button" role="option" data-i="-2" aria-selected="false"><b>Todas as linhas</b><span>cópia tal e qual, com rampas e retornos</span></button>`+
      linhas.map((l,i)=>`<button type="button" role="option" data-i="${i}" aria-selected="false"><b>${l.tp}${l.limite?' (limite)':''}</b><span>cota ${esc(formataCota(l.z))}</span></button>`).join('');
    destinos();msg.textContent='';
  };
  const dSeg=(p,a,b)=>{const vx=b[0]-a[0],vy=b[1]-a[1],L=vx*vx+vy*vy,t=L?Math.max(0,Math.min(1,((p[0]-a[0])*vx+(p[1]-a[1])*vy)/L)):0;return Math.hypot(p[0]-a[0]-t*vx,p[1]-a[1]-t*vy);};
  fig.addEventListener('pointerdown',e=>{
    if(!linhas.length||!T)return;const r=fig.getBoundingClientRect(),sx=320/r.width,sy=200/r.height,esc2=Math.max(sx,sy);
    const fx=Math.min(r.width/320,r.height/200),px=(e.clientX-r.left-(r.width-320*fx)/2)/fx,py=(e.clientY-r.top-(r.height-200*fx)/2)/fx;
    let melhor=-1,dm=1/0;linhas.forEach((l,i)=>{const Q=l.P.map(T);for(let j=0;j<Q.length;j++){const d=dSeg([px,py],Q[j],Q[(j+1)%Q.length]);if(d<dm){dm=d;melhor=i;}}});
    if(melhor>=0&&dm<=18*esc2){marca(melhor);lista.querySelector(`button[data-i="${melhor}"]`)?.scrollIntoView({block:'nearest'});}
  });
  lista.addEventListener('click',e=>{const b=e.target.closest('button[data-i]');if(b)marca(+b.dataset.i);});
  selO.onchange=monta;
  ok.onclick=()=>{
    const o=origem(),dest=selD.value;let feito=false;
    const inteiro=escolha>=0&&linhas[escolha].limite&&(dest===o.tipo||dest==='atual'&&atual?.tipo===o.tipo);
    if(escolha===-2)feito=duplicaDesenho(o);else if(inteiro)feito=duplicaDesenho(o,dest==='atual');
    else if(escolha>=0)feito=aplicaLinhaCopiada(linhas[escolha],o,dest);
    if(feito||!rasterDoDesenho(desenhoAtual()))fecha();
  };
  $('.c2cp-x').onclick=$('.c2cp-cancela').onclick=fecha;
  bg.addEventListener('pointerdown',e=>{if(e.target===bg)fecha();});
  document.addEventListener('keydown',tecla,true);
  const pref=origens.find(d=>!atual||d.id!==atual.id)||origens[0];selO.value=vazio?pref.id:(atual&&origens.some(d=>d.id===atual.id)?atual.id:pref.id);
  monta();selO.focus();
}
function importaSelecionada(){
  if(!rasterDoDesenho(desenhoAtual()))return exigeMdt();
  const it=feicaoSelecionada();
  if(!it){status('Selecione uma linha ou polígono fechado no mapa GIS clássico.',true);return;}
  const P=anelDaFeicao(it.f);if(!P){status('A feição selecionada precisa ter pelo menos três vértices.',true);return;}
  const A=api();if(!A){status('Aguarde a inicialização da área 2D.',true);return;}
  const d=desenhoAtual(),alvo=d?.tipo||alvoAtual(),z=zDaFeicao(it.f);
  if(z!=null){estado.baseZ=z;if(d)d.baseZ=z;const el=document.getElementById('cava2BaseZ');if(el)el.value=String(z);}
  estado.crs=it.L.crs||S.workCRS;estado.fonte={layerId:it.L.id,featureIndex:it.L.features.indexOf(it.f)};
  if(d){d.crs=estado.crs;d.fonte=clone(estado.fonte);}
  if(typeof A.limpaCadeia==='function')A.limpaCadeia();
  A.objs[alvo].base=P;A.objs[alvo].anc=null;A.objs[alvo].bermas={};A.objs[alvo].prm=null;A.objs[alvo].z0=0;A.blocoAtivo=alvo;cava2ReiniciaFeicoes();A.regen();
  status(`${tipoNome(alvo)} importada de “${it.L.name}” · camada 3D atualizada.`);
}

function classe(tp){return String(tp||'').toLowerCase()==='pe'?'Pé':'Crista';}
function limpaPontos(P){
  return (P||[]).map(p=>[n(p.x,p[0]),n(p.y,p[1])]).filter(p=>Number.isFinite(p[0])&&Number.isFinite(p[1]));
}
function fechaAnel(g){
  if(g.length>2&&Math.hypot(g[0][0]-g.at(-1)[0],g[0][1]-g.at(-1)[1])>1e-8)g.push(g[0].slice());
  return g;
}
function feicoesDoDesign(design,baseZ,meta){
  if(!design)return [];
  meta=meta||{};const out=[];let fid=1;
  const A=api(),rampPolys=(design.corredores||[]).map(c=>c.poly).filter(P=>Array.isArray(P)&&P.length>=3);
  (design.aneis||[]).forEach((a,i)=>{
    const recorte=A&&typeof A.recortaLinhaForaRampas==='function'
      ?A.recortaLinhaForaRampas(a.P,rampPolys,a.cortesRampa):{partes:[a.P],cortado:false};
    (a.partesEntrada||recorte.partes||[]).forEach((parte,j)=>{
      let geom=limpaPontos(parte);
      if(!recorte.cortado)geom=fechaAnel(geom);
      if(geom.length<(recorte.cortado?2:4))return;
      const z=n(baseZ)+n(a.z),elemento=classe(a.tp),ordem=(i+1)*100+j;
      out.push({geom,multi:false,zg:geom.map(()=>z),props:{FID:fid++,DESENHO:meta.nome||'Desenho 2D',
        DESIGN_ID:meta.id||'',PROJETO:tipoNome(meta.tipo),ELEMENTO:elemento,COTA:z,ORDEM:ordem,
        BANCO:Math.floor(i/2)+1,ORIGEM:'Área 2D · Cava2'}});
    });
  });
  (design.corredores||[]).forEach((c,i)=>{
    [['borda1','Borda esquerda'],['centro','Eixo'],['borda2','Borda direita']].forEach(([chave,papel],j)=>{
      const P=c[chave]||[],geom=limpaPontos(P);if(geom.length<2)return;
      const zg=P.map(p=>n(baseZ)+n(p.z));
      out.push({geom,multi:false,zg,props:{FID:fid++,DESENHO:meta.nome||'Desenho 2D',DESIGN_ID:meta.id||'',
        PROJETO:tipoNome(meta.tipo),ELEMENTO:'Rampa',COTA:zg[0],ORDEM:i*3+j+1,BANCO:i+1,
        ORIGEM:`Área 2D · Cava2 · ${papel}`}});
    });
  });
  return out;
}
function mdtValido(R){
  const g=R?.d;
  return !!(g&&g.z&&Number.isFinite(+g.nc)&&+g.nc>1&&Number.isFinite(+g.nr)&&+g.nr>1&&
    Number.isFinite(+g.cs)&&+g.cs>0);
}
function listaMdtsValidos(){return typeof S==='undefined'?[]:(S.rasters||[]).filter(mdtValido);}
function limitesMdt(R){
  if(!R)return null;
  try{
    const st=R._st||(typeof rasterStats==='function'?(R._st=rasterStats(R.d)):null),mn=+(st?.mnAbs??st?.mn),mx=+(st?.mxAbs??st?.mx);
    if(Number.isFinite(mn)&&Number.isFinite(mx)&&mx>=mn)return {min:mn,max:mx};
  }catch(e){}
  const z=R.d?.z||[];let min=Infinity,max=-Infinity;
  const le=v=>{v=+v;if(Number.isFinite(v)&&Math.abs(v)<1e30){if(v<min)min=v;if(v>max)max=v;}};
  for(const linha of z){if(Array.isArray(linha)||ArrayBuffer.isView(linha))for(const v of linha)le(v);else le(linha);}
  return Number.isFinite(min)&&Number.isFinite(max)&&max>=min?{min,max}:null;
}
function formataCota(v){
  if(!Number.isFinite(+v))return '—';const a=Math.abs(+v-Math.round(+v))<1e-7?0:1;
  return (+v).toLocaleString('pt-BR',{minimumFractionDigits:a,maximumFractionDigits:a});
}
function cotaRedonda5(v,sentido){
  v=+v;if(!Number.isFinite(v))return NaN;
  let piso,teto;
  if(typeof cavaArredondaCota==='function'){
    piso=cavaArredondaCota(v,5,'min');teto=cavaArredondaCota(v,5,'max');
  }else{piso=Math.floor((v+1e-8)/5)*5;teto=Math.ceil((v-1e-8)/5)*5;}
  if(sentido==='baixo')return piso;if(sentido==='cima')return teto;
  return Math.abs(v-piso)<=Math.abs(teto-v)?piso:teto;
}
function limitesCotaRedonda(R){
  const bruto=limitesMdt(R);if(!bruto)return null;
  const min=cotaRedonda5(bruto.min,'cima'),max=cotaRedonda5(bruto.max,'baixo');
  if(Number.isFinite(min)&&Number.isFinite(max)&&max>=min)return {min,max,bruto};
  const unico=cotaRedonda5((bruto.min+bruto.max)/2);return {min:unico,max:unico,bruto};
}
function normalizaCotaDesenho(d,R){
  const lim=limitesCotaRedonda(R);if(!d||!lim)return null;
  let z=+d.baseZ;
  /* Ligar o MDT não muda a cota de um desenho pronto (24/12/2026): só ganha cota quem ainda não tem — o desenho novo, que
     nasce em 0 fora do terreno. A cota que a pessoa deu fica como está, mesmo quebrada ou fora do MDT; quem muda é a barra. */
  if(!Number.isFinite(z)||z===0&&(z<lim.min||z>lim.max)){z=d.tipo==='pilha'?lim.min:lim.max;d.baseZ=z;}
  estado.baseZ=z;
  return {...lim,value:z};
}
/* O MDT DO DESENHO QUE SAIU DO PROJETO (24/12/2026, IMG_1184: "não vi mais a barra onde podia alterar o z… e a interseção ir
   se ajustando"). O desenho guarda o número do MDT; quando o MDT era importado de novo, o número antigo não existia mais: a
   barra da cota sumia, a interseção parava e escolher o mesmo MDT de trabalho não religava (só religava quem estava sem
   número nenhum). Agora ele passa para o MDT de trabalho — ou para o que os outros desenhos usam, ou para o único que cobre
   o desenho —, com a cota que tinha. Se o MDT só foi apagado, o número fica guardado e o Desfazer traz a ligação de volta. */
function leitorDoMdt(d,R){
  const g=R.d,origem=d.crs||S.workCRS,destino=R.crs||g.crs||S.workCRS;
  return (x,y)=>{
    try{
      let px=+x,py=+y;
      if(origem&&destino&&String(origem)!==String(destino)){const w=toWGS(origem,px,py),q=fromWGS(destino,w[0],w[1]);px=q[0];py=q[1];}
      return Number.isFinite(px)&&Number.isFinite(py)?sampleZbil(g,px,py):NaN;
    }catch(_){return NaN;}
  };
}
function mdtCobreDesenho(d,R){
  const P=(camadaDoDesenho(d.id)?.features||[]).flatMap(f=>f.multi?[]:f.geom||[]);if(!P.length)return true;
  const le=leitorDoMdt(d,R),passo=Math.max(1,Math.floor(P.length/60));
  for(let i=0;i<P.length;i+=passo)if(Number.isFinite(le(P[i][0],P[i][1])))return true;
  return false;
}
function religaMdtPerdido(d){
  if(!d||d.mdtId==null||typeof S==='undefined'||(S.rasters||[]).some(r=>String(r.id)===String(d.mdtId)))return null;
  const validos=listaMdtsValidos(),acha=id=>id==null?null:validos.find(r=>String(r.id)===String(id)),serve=R=>R&&mdtCobreDesenho(d,R)?R:null;
  const originais=validos.filter(r=>!cava2RasterGerado(r)&&mdtCobreDesenho(d,r));
  const R=serve(acha(estado.mdtTrabalhoId))||estado.desenhos.map(x=>acha(x.mdtId)).find(serve)||(originais.length===1?originais[0]:null);
  if(!R)return null;
  d.mdtId=R.id;estado.cutHashes[d.id]=null;if(acha(estado.mdtTrabalhoId)==null)estado.mdtTrabalhoId=R.id;
  salvaRegistroLocal();
  const aviso=`${d.nome}: o MDT que ele usava saiu do projeto; ligado a “${R.name||R.id}”, com a mesma cota (${formataCota(d.baseZ)} m).`;
  status(aviso);if(typeof toast==='function')toast(aviso);
  return R;
}
function configuraCotaTrabalho(d,R){
  const D=doc2D(),box=D&&D.getElementById('ccmgisCotaCommand'),range=D&&D.getElementById('ccmgis_cota_trabalho'),
    minEl=D&&D.getElementById('ccmgis_cota_min'),maxEl=D&&D.getElementById('ccmgis_cota_max'),out=D&&D.getElementById('ccmgis_cota_valor');
  if(!box||!range||!minEl||!maxEl||!out)return false;
  d=d||desenhoAtual();R=R||rasterDoDesenho(d);const c=normalizaCotaDesenho(d,R);
  // sem MDT a barra continua no lugar, apagada: ela diz o que falta e abre a escolha
  const sem=!c&&!!d&&!d.somenteRecortada;
  box.hidden=!c&&!sem;range.disabled=!c;box.classList.toggle('sem-mdt',sem);
  const menos=D.getElementById('ccmgis_cota_menos'),mais=D.getElementById('ccmgis_cota_mais');
  if(menos)menos.disabled=!c||c.value<=c.min;
  if(mais)mais.disabled=!c||c.value>=c.max;
  if(!c){
    minEl.textContent=maxEl.textContent='';out.textContent=sem?'Escolher MDT':'—';
    box.title=sem?'Sem MDT ligado, a cota não muda e a interseção não é calculada. Toque para escolher o MDT.':'Cota de trabalho';return false;
  }
  const passo=1;
  range.min=String(c.min);range.max=String(c.max);range.step=String(passo);range.value=String(c.value);
  minEl.textContent=formataCota(c.min);maxEl.textContent=formataCota(c.max);out.value=out.textContent=formataCota(c.value);
  const fora=c.value<c.min||c.value>c.max;
  box.title=`Cota de trabalho · mínima ${formataCota(c.min)} m · máxima ${formataCota(c.max)} m`+(fora?` · a cota do desenho (${formataCota(c.value)} m) está fora do MDT`:'');
  const externo=document.getElementById('cava2BaseZ');if(externo)externo.value=String(c.value);return true;
}
function sincronizaSuperficieTrabalhoNoMotor(d,R,redraw=true,forcar=false){
  const A=api();if(!A||typeof A.setWorkSurface!=='function')return false;
  d=d||desenhoAtual();R=R||rasterDoDesenho(d);
  const anterior=estado.workSurfaceState,igual=key=>!forcar&&anterior?.length===key.length&&key.every((v,i)=>Object.is(v,anterior[i]));
  if(!d||!R){const key=[A,S.projectId,null];if(!igual(key)){A.setWorkSurface(null,redraw);estado.workSurfaceState=key;}return false;}
  const origem=d.crs||S.workCRS,g=R.d,destino=R.crs||g.crs||S.workCRS;
  /* Identidades e revisões independentes: reimportar uma grade com o mesmo
     nome/tamanho, religar o original ou trocar CRS invalida a amostragem.
     Uma sincronização manual também força a invalidação para integrações
     antigas que alteram a matriz no lugar, sem incrementar revisão. */
  const key=[A,S.projectId,d.id,R,R.id,R.name,g,g.z,g.tin,g._img0,g._full,g._full?.z,
    R._projectNativeBinding,R._projectSourceRaw,R._dataRev,R._rev,g._rev,
    S.workCRS,origem,destino,g.crs,g.srcCRS,g.nc,g.nr,g.cs,g.csy,g.xll,g.yll,g.x0,g.y0,
    g.native,g.resampled,+d.baseZ,R.style?.opacity,R.opacity];
  if(igual(key))return true;
  const sampleZ=(x,y)=>{
    let px=+x,py=+y;if(!Number.isFinite(px)||!Number.isFinite(py))return NaN;
    try{
      if(origem&&destino&&String(origem)!==String(destino)){
        const w=toWGS(origem,px,py),q=fromWGS(destino,w[0],w[1]);px=q[0];py=q[1];
      }
      return sampleZbil(g,px,py);
    }catch(e){return NaN;}
  };
  const result=A.setWorkSurface({id:R.id,name:R.name||String(R.id),designId:d.id,
    revision:R._dataRev??g._rev??R._rev??0,workZ:+d.baseZ,cellSize:+g.cs||1,tolerance:.1,
    opacity:R.style?.opacity??R.opacity??1,sampleZ},redraw);
  estado.workSurfaceState=key;return result;
}
function defineCotaTrabalho(valor,silencioso){
  const d=desenhoAtual(),R=rasterDoDesenho(d),lim=limitesCotaRedonda(R);if(!d||!R||!lim)return false;
  let z=+valor;if(!Number.isFinite(z))return false;
  z=Math.round(Math.max(lim.min,Math.min(lim.max,z)));
  z=Math.max(lim.min,Math.min(lim.max,z));
  d.baseZ=z;estado.baseZ=z;estado.cutHashes[d.id]=null;
  configuraCotaTrabalho(d,R);try{api()?.setWorkElevation?.(z);}catch(e){}
  salvaRegistroLocal();
  agendarSincronizacao();
  if(!silencioso)status(`Cota de trabalho: ${formataCota(z)} m · toda a ${tipoNome(d.tipo)} foi deslocada verticalmente · comparação com “${R.name||R.id}” atualizada.`);
  return true;
}
function populaMdts(d){
  /* O seletor externo deixou de existir com a barra de ponte; quando ele não
     estiver presente, o seletor do próprio motor continua sendo alimentado. */
  const el=document.getElementById('cava2Mdt');
  d=d||desenhoAtual();const rasters=listaMdtsValidos(),valor=String(d?.mdtId??estado.mdtTrabalhoId??el?.value??'');
  if(el){
    el.innerHTML='<option value="">— escolha a superfície —</option>'+rasters.map(r=>
      `<option value="${esc(r.id)}">${esc(r.name||`MDT ${r.id}`)}</option>`).join('');
    if(valor&&rasters.some(r=>String(r.id)===valor))el.value=valor;else el.value='';
  }
  sincronizaSeletorMdtMotor(d,rasters);return rasters;
}
function sincronizaSeletorMdtMotor(d,rasters,options={}){
  const D=doc2D(),el=D&&D.getElementById('ccmgis_mdt');if(!el)return false;
  d=d||desenhoAtual();rasters=rasters||listaMdtsValidos();
  const religado=religaMdtPerdido(d);
  const valor=String(d?.mdtId??estado.mdtTrabalhoId??'');
  el.innerHTML='<option value="">Escolher MDT de trabalho</option>'+rasters.map(r=>
    `<option value="${esc(r.id)}">${esc(r.name||`MDT ${r.id}`)}</option>`).join('');
  if(valor&&rasters.some(r=>String(r.id)===valor))el.value=valor;else el.value='';
  const ok=!!el.value,cmd=D.getElementById('ccmgisMdtCommand'),cut=D.getElementById('ccmgis_cortar_cava');
  D.body.dataset.ccmgisMdtId=ok?el.value:'';
  cmd?.classList.toggle('tem-mdt',ok);cmd?.classList.toggle('sem-mdt',!ok);
  const R=rasters.find(r=>String(r.id)===el.value);
  cmd?.setAttribute('data-tooltip',ok?`MDT: ${R?.name||el.value}`:'Escolher MDT de trabalho');
  configuraCotaTrabalho(d,R||null);
  sincronizaSuperficieTrabalhoNoMotor(d,R||null,options.redraw!==false,!!options.force);
  if(cut){cut.disabled=!ok;cut.classList.toggle('corte-finalizado',!!d?.cutMdt);}
  for(const id of ['t_cava','t_pilha','b_escolher']){
    const b=D.getElementById(id);if(!b)continue;
    const disponivel=ok || (id==='b_escolher' && temLinhaParaContinuar(d));
    b.classList.toggle('aguarda-mdt',!disponivel);b.setAttribute('aria-disabled',String(!disponivel));
  }
  try{api()?.setDrawingEnabled?.(ok,el.value);}catch(e){}
  const externo=document.getElementById('cava2Mdt');if(externo)externo.value=ok?el.value:'';
  if(religado)agendarSincronizacao();
  return ok;
}
function temLinhaParaContinuar(d){
  const A=api();
  return !!d && !d.somenteRecortada && d.variante!=='recortada' && !!A?.alvos().some(k=>
    A.tipoDe(k)===d.tipo && A.objs[k]?.design?.aneis?.length);
}
function exigeMdt(){
  status('Escolha primeiro o MDT de trabalho; depois o desenho da cava/DCE será liberado.',true);
  const D=doc2D(),cmd=D&&D.getElementById('ccmgisMdtCommand'),el=D&&D.getElementById('ccmgis_mdt');
  cmd?.classList.remove('mdt-alerta');void cmd?.offsetWidth;cmd?.classList.add('mdt-alerta');
  setTimeout(()=>cmd?.classList.remove('mdt-alerta'),900);abreSeletorMdt();return false;
}
/* Lista explícita: um select transparente sobre o ícone não dava retorno
   quando não havia MDT, e dependia do popup nativo dentro do iframe. */
function abreSeletorMdt(){
  const D=doc2D(),button=D?.getElementById('ccmgisMdtOpen');if(!D||!button)return;
  const anterior=D.getElementById('ccmgisMdtPicker');
  if(anterior){anterior._close?.();return;}
  const rasters=populaMdts(),current=D.getElementById('ccmgis_mdt').value;
  const panel=D.createElement('div');panel.id='ccmgisMdtPicker';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','MDT de trabalho');
  panel.style.cssText='position:fixed;z-index:10000;box-sizing:border-box;width:min(360px,calc(100vw - 16px));max-height:70vh;overflow:auto;padding:14px;border:1px solid #627c90;border-radius:8px;background:var(--painel,#152532);color:var(--texto,#edf4fa);box-shadow:0 8px 28px #0008;font:13px Signika, sans-serif';
  panel.innerHTML='<strong>Escolher MDT de trabalho</strong><p style="line-height:1.5">'+(rasters.length?'Selecione uma superfície de elevação carregada no projeto.':'Nenhum MDT disponível. Importe um raster de elevação no mapa 2D e volte ao modo Cava para selecioná-lo.')+'</p>';
  const close=(focus=true)=>{panel.remove();button.setAttribute('aria-expanded','false');D.removeEventListener('pointerdown',outside,true);if(focus)button.focus();};
  const outside=e=>{if(!panel.contains(e.target)&&!button.contains(e.target))close(false);};
  panel._close=close;
  const choice=(label,id)=>{
    const b=D.createElement('button');b.type='button';b.textContent=label;b.dataset.mdtId=id;
    b.style.cssText='display:block;width:100%;box-sizing:border-box;text-align:left;padding:10px;margin:5px 0;border:1px solid #627c90;border-radius:5px;background:transparent;color:inherit;cursor:pointer;white-space:normal;overflow-wrap:anywhere';
    if(String(id)===current)b.setAttribute('aria-current','true');
    b.onclick=()=>{selecionaMdtTrabalho(id);close();};panel.appendChild(b);
  };
  rasters.forEach(r=>choice((String(r.id)===current?'✓ ':'')+(r.name||'MDT '+r.id),String(r.id)));
  if(current)choice('Remover MDT de trabalho','');
  const cancel=D.createElement('button');cancel.type='button';cancel.textContent='Fechar';cancel.style.cssText='margin-top:8px;padding:7px 12px;cursor:pointer';cancel.onclick=()=>close();panel.appendChild(cancel);
  panel.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}
    if(e.key==='Tab'){const bs=[...panel.querySelectorAll('button')],first=bs[0],last=bs.at(-1);if(e.shiftKey&&D.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&D.activeElement===last){e.preventDefault();first.focus();}}
  });
  D.body.appendChild(panel);const r=button.getBoundingClientRect();panel.style.left=Math.max(8,Math.min(r.left,D.documentElement.clientWidth-panel.offsetWidth-8))+'px';panel.style.top=Math.max(8,Math.min(r.bottom+6,D.documentElement.clientHeight-panel.offsetHeight-8))+'px';
  button.setAttribute('aria-expanded','true');panel.querySelector('button').focus();D.addEventListener('pointerdown',outside,true);
}
function selecionaMdtTrabalho(id){
  id=String(id||'');const R=listaMdtsValidos().find(r=>String(r.id)===id)||null;
  const anterior=String(estado.mdtTrabalhoId??''),proximo=String(R?.id??'');estado.mdtTrabalhoId=R?R.id:null;
  if(anterior!==proximo){
    for(const d of estado.desenhos){
      d.mdtId=R?R.id:null;d.cutMdt=false;estado.cutHashes[d.id]=null;
      if(R)normalizaCotaDesenho(d,R);
      const C=camadaCorteDoDesenho(d.id),CF=camadaPreenchimentoCorteDoDesenho(d.id);if(C)removeCamadaGerada(C);if(CF)removeCamadaGerada(CF);
      cava2DefineContatos(camadaDoDesenho(d.id),[],null);mostraBrutaSemCorte(d);
    }
  }else for(const d of estado.desenhos)if(!rasterDoDesenho(d)){d.mdtId=R?.id??null;estado.cutHashes[d.id]=null;}
  // escolher o MDT de trabalho (mesmo o que já estava) é pedir a interseção: a camada apagada volta
  if(R)for(const d of estado.desenhos)if(cava2SoltaIntersecao(d))estado.cutHashes[d.id]=null;
  cava2AtualizaBotaoApagadas();
  sincronizaSeletorMdtMotor(desenhoAtual());salvaRegistroLocal();
  if(typeof refreshUI==='function')refreshUI();atualizaContexto();
  if(!R){status('Nenhum MDT de trabalho selecionado; o desenho da cava/DCE está bloqueado.',true);return false;}
  const d=desenhoAtual(),design=designRuntime(d);
  status(`MDT de trabalho “${R.name||R.id}” selecionado · a categoria Interseção da Bruta será atualizada automaticamente.`);
  if(design)sincronizaCamadas(false);return true;
}
function configuraMdtNoMotor(){
  const D=doc2D(),el=D&&D.getElementById('ccmgis_mdt'),cut=D&&D.getElementById('ccmgis_cortar_cava'),
    cota=D&&D.getElementById('ccmgis_cota_trabalho');
  if(!D||!el||!cut||!cota)return false;
  if(!el.dataset.ccmgisBound){
    el.dataset.ccmgisBound='1';
    D.getElementById('ccmgisMdtOpen')?.addEventListener('click',abreSeletorMdt);
    el.addEventListener('change',()=>selecionaMdtTrabalho(el.value));
    cota.addEventListener('input',()=>defineCotaTrabalho(cota.value,true));
    cota.addEventListener('change',()=>defineCotaTrabalho(cota.value,false));
    D.getElementById('ccmgisCotaCommand')?.addEventListener('click',e=>{if(e.currentTarget.classList.contains('sem-mdt'))abreSeletorMdt();});
    D.getElementById('ccmgis_cota_menos')?.addEventListener('click',()=>defineCotaTrabalho(Number(cota.value)-1,false));
    D.getElementById('ccmgis_cota_mais')?.addEventListener('click',()=>defineCotaTrabalho(Number(cota.value)+1,false));
    cut.addEventListener('click',()=>rasterDoDesenho(desenhoAtual())?cortaMdtAtual(true):exigeMdt());
    const swelling=D.getElementById('ccmgisEmpolamento');
    swelling?.addEventListener('input',()=>{
      const d=desenhoAtual();if(!d)return;
      d.empolamento=swelling.value.trim()!==''&&Number.isFinite(swelling.valueAsNumber)&&swelling.valueAsNumber>=0?swelling.valueAsNumber:null;
      salvaRegistroLocal();atualizaContexto();window.GeoMineWorkspaceResume?.request();
    });
  }
  if(cut){
    cut.title='Recortar pelo MDT e gerar sólido';cut.setAttribute('aria-label',cut.title);cut.dataset.tooltip=cut.title;
  }
  if(!D.documentElement.dataset.ccmgisMdtGuard){
    D.documentElement.dataset.ccmgisMdtGuard='1';
    D.addEventListener('click',ev=>{
      const b=ev.target?.closest?.('#t_cava,#t_pilha,#b_escolher,#b_novo_lim');
      if(!b)return;
      if(b.id==='t_cava'||b.id==='t_pilha'){
        ev.preventDefault();ev.stopImmediatePropagation();iniciaDesenho(b.id==='t_pilha'?'pilha':'cava');return;
      }
      if(b.id==='b_escolher' && temLinhaParaContinuar(desenhoAtual()))return;
      if(!desenhoAtual())criaNovoDesenho(alvoAtual());
      if(!rasterDoDesenho(desenhoAtual())){ev.preventDefault();ev.stopImmediatePropagation();exigeMdt();}
    },true);
  }
  sincronizaSeletorMdtMotor(desenhoAtual());return true;
}
function rasterDoDesenho(d){
  if(!d||d.mdtId==null||typeof S==='undefined')return null;
  return (S.rasters||[]).find(r=>String(r.id)===String(d.mdtId)&&mdtValido(r))||null;
}
function camadaCorteDoDesenho(id){
  return (S.layers||[]).find(L=>String(L._cava2CutOf||'')===String(id||''))||null;
}
function nomeCorteMdt(d,R){
  return `Interseção — ${d?.nome||tipoNome(d?.tipo)}`;
}
function feicoesCompativeisCorte(feats){
  return clone(feats||[]).map(f=>{
    const elemento=String(f.props?.ELEMENTO||''),banco=n(f.props?.BANCO);
    const tipo=elemento==='Crista'?`Crista banco ${banco}`:
      elemento==='Pé'?`Pé banco ${banco}`:`Rampa banco ${banco}`;
    const classe=elemento==='Crista'?'rb31-crista':elemento==='Pé'?'rb31-pe':'rb31-rampa';
    f.props={...(f.props||{}),TIPO:tipo,CLASSE:classe};
    return f;
  });
}
function normalizaCorteMdt(feats,d,R){
  let fid=1;
  return (feats||[]).filter(f=>Array.isArray(f?.geom)&&f.geom.length>1).map(f=>{
    const p=f.props||{},tipo=String(p.TIPO||''),classeAntiga=String(p.CLASSE||'');
    let elemento=String(p.ELEMENTO||'');
    if(tipo==='Interseção cava × terreno'||['daylight','rb31-inter'].includes(classeAntiga))
      elemento='Interseção';
    else if(!['Crista','Pé','Rampa'].includes(elemento))
      elemento=/crista/i.test(tipo)?'Crista':/p[eé]/i.test(tipo)?'Pé':'Rampa';
    const classe=elemento==='Crista'?'rb31-crista':elemento==='Pé'?'rb31-pe':
      elemento==='Interseção'?'rb31-inter':'rb31-rampa';
    return {...f,multi:false,props:{...p,FID:fid++,DESENHO:d.nome,DESIGN_ID:d.id,
      PROJETO:tipoNome(d.tipo),ELEMENTO:elemento,MDT:R.name||'MDT',CLASSE:classe,
      ORIGEM:'Área 2D · Cava2 · interseção MDT'}};
  });
}
function categorias(feats,tipo){
  const defs=tipo==='pilha'?
    [['Crista','#333c48','',1.8,.35],['Pé','#8a93a0','6 4',1.1,.18],['Rampa','#2c3e70','',1.2,.28],
      ['Interseção',CAVA2_CONTATO.color,CAVA2_CONTATO.dash,CAVA2_CONTATO.weight,0]]:
    [['Crista','#8a4b1e','',1.8,.35],['Pé','#c08a52','6 4',1.1,.18],['Rampa','#b3541e','',1.2,.32],
      ['Interseção',CAVA2_CONTATO.color,CAVA2_CONTATO.dash,CAVA2_CONTATO.weight,0]];
  return defs.map(([value,color,dash,weight,fill])=>({value,label:value,color,stroke:color,weight,dash,
    opacity:1,fill,visible:true,vis:true,count:feats.filter(f=>f.props?.ELEMENTO===value).length}));
}
function estiloCamada(L,feats){
  const antiga=new Map((L.sym?.cats||[]).map(c=>[String(c.value),c])),
    cats=categorias(feats,L._cava2Kind);
  cats.forEach(c=>{const a=antiga.get(String(c.value));if(a)Object.assign(c,a,
    {value:c.value,label:c.label,count:c.count});});
  L.color='#111111';L.weight=1.5;L.fill=0;
  L.fields=['FID','DESENHO','DESIGN_ID','PROJETO','ELEMENTO','COTA','ORDEM','BANCO','MDT','ORIGEM'];
  L.sym={mode:'cat',color:'#111111',stroke:'#111111',hatch:'solid',hatchScale:1,weight:1.5,fill:0,dash:'',
    field:'ELEMENTO',classes:[],cats,ramp:'amber'};
  L.clsOpen=true;L._cava2Managed=true;
}
function camadaDoDesenho(id){return S.layers.find(L=>L._cava2DesignId===id);}
function idDesenhoDaCamada(L){return L?._cava2DesignId||L?._cava2CutOf||L?._cava2CutFillOf||null;}
// Ausência de uma saída excluída pelo usuário não é falha de sincronização.
// As marcas pertencem à receita, para sobreviver a salvar/reabrir o projeto.
const PAPEIS_SAIDA_RECORTE=new Set(['intersection','cutFill','cutLine','cutSnapshotFill','cutSurface']);
/* A INTERSEÇÃO APAGADA VOLTA QUANDO O LIMITE MUDA (29/11/2026: "agora não está aparecendo a linha
   de interseção … redesenhei o DCE todo"). Apagar a camada "Interseção — …" marca a saída como
   excluída pelo usuário, e a marca ficava para sempre na receita do desenho: nem redesenhando o
   limite a interseção voltava, na aba Cava ou no 2D. A marca passa a valer para o limite que
   existia quando a camada foi apagada (chave das linhas desenhadas dos blocos): enquanto ele não
   muda, a interseção continua apagada; desenhado outro limite — ou movido um vértice dele —, a
   interseção é dinâmica de novo. Marca antiga, sem chave, é solta na primeira conferência. */
function cava2ChaveLimite(d){
  try{
    const A=api();if(!A||!d||d.id!==estado.desenhoId)return null;
    const blocos=Object.keys(A.objs||{}).sort().map(k=>[k,(A.objs[k]?.base||[]).map(p=>[Math.round(p.x*100),Math.round(p.y*100)])]).filter(q=>q[1].length);
    return blocos.length?JSON.stringify(blocos):'';
  }catch(e){return null;}
}
function cava2SoltaIntersecao(d){
  if(!d?.suppressedOutputs?.intersection)return false;
  delete d.suppressedOutputs.intersection;delete d.suppressedOutputs.cutFill;delete d.suppressedLimitKey;
  if(!Object.keys(d.suppressedOutputs).length)delete d.suppressedOutputs;
  return true;
}
function cava2SoltaIntersecaoSeLimiteMudou(d){
  if(!d?.suppressedOutputs?.intersection)return false;
  const chave=cava2ChaveLimite(d);if(chave==null)return false;
  if(d.suppressedLimitKey==='pendente'){d.suppressedLimitKey=chave;return false;}
  if(d.suppressedLimitKey===chave)return false;
  cava2SoltaIntersecao(d);cava2AtualizaBotaoApagadas();
  return true;
}
/* A INTERSEÇÃO NÃO É PRODUTO DO RECORTE (29/11/2026, prints IMG_0317 e IMG_0320: "a linha ainda
   não está aparecendo … ainda sem a linha de interseção", com o MDT de trabalho escolhido).
   A migração abaixo, feita para projetos que guardavam a receita de um Recortar sem os produtos
   dele, marcava como excluídas pelo usuário TODAS as saídas — a interseção dinâmica junto — e
   fazia isso a cada abertura do projeto, sempre com a chave do limite daquele momento. Um DCE
   que já tinha sido recortado e teve a Recortada apagada ficava sem interseção para sempre: a
   marca antiga era solta e a migração a punha de novo, na aba Cava e no 2D. Agora:
   · a migração marca só os produtos do Recortar; a interseção fica de fora;
   · uma vez por desenho (intersecaoRevista) a marca de interseção excluída é solta, venha de
     onde vier — até aqui ela não era confiável; daqui em diante vale a regra de sempre (camada
     "Interseção" apagada continua apagada enquanto o limite não muda);
   · quem apagou a camada tem dois caminhos à vista para trazê-la de volta sem mexer no limite:
     escolher o MDT de trabalho (mesmo que seja o mesmo) e o botão ↺ da barra dos desenhos. */
function cava2RevisaMarcaDeIntersecao(d){
  if(!d||d.intersecaoRevista)return false;
  d.intersecaoRevista=true;
  return cava2SoltaIntersecao(d);
}
function saidaSuprimida(d,papel){
  return !!d?.suppressedOutputs?.[papel]&&!(estado.regenerandoSaidasId===d?.id&&PAPEIS_SAIDA_RECORTE.has(papel));
}
function confirmaSaidasRegeneradas(d){
  if(!d?.suppressedOutputs||estado.regenerandoSaidasId!==d.id)return;
  const presentes=new Set((S.layers||[]).map(saidaDaCamada).filter(q=>q?.id===d.id).map(q=>q.role));
  if(camadaDoDesenho(d.id)?._cava2MdtId!=null)presentes.add('intersection');
  if((S.rasters||[]).some(R=>R.id===d.resultadoCorte?.surfaceId))presentes.add('cutSurface');
  for(const papel of presentes)if(PAPEIS_SAIDA_RECORTE.has(papel))delete d.suppressedOutputs[papel];
  if(!Object.keys(d.suppressedOutputs).length)delete d.suppressedOutputs;
}
function saidaDaCamada(L){
  if(L?._cava2CutSnapshotOf)return {id:L._cava2CutSnapshotOf,role:L._cava2SnapshotRole==='fill'?'cutSnapshotFill':'cutLine'};
  if(L?._cava2CutFillOf)return {id:L._cava2CutFillOf,role:'cutFill'};
  if(L?._cava2CutOf)return {id:L._cava2CutOf,role:'intersection'};
  if(L?._cava2DesignId&&L.gtype==='polygon')return {id:L._cava2DesignId,role:'rawFill'};
  return null;
}
function resultadoCavaDisponivel(d){
  if(!d?.resultadoCorte)return false;
  const {layers,rasters}=produtosDoRecorte(d);return !!(layers.length||rasters.length);
}
function registrosDeRecorte(){
  return !estado.ready&&Array.isArray(estado.projetoPendente?.designs)?estado.projetoPendente.designs:estado.desenhos;
}
function produtosDoRecorte(d){
  const r=d.resultadoCorte,id=r?.id;
  const layers=(S.layers||[]).filter(l=>l._cava2CutSnapshotOf===d.id||(!l._cava2CutSnapshotOf&&id&&l._cava2CutSnapshotId===id));
  const rasters=(S.rasters||[]).filter(o=>cava2RasterGerado(o)?o.src.designId===d.id:
    !o.src?.kind&&r?.surfaceId!=null&&String(o.id)===String(r.surfaceId));
  return {layers,rasters};
}
function recorteCompletoParaVersao(d){
  if(!d.resultadoCorte||d.resultadoCorte.volumes?.validCells===0)return false;
  const {layers,rasters}=produtosDoRecorte(d);
  return layers.some(l=>l.gtype==='line'&&l.features?.length)&&rasters.some(r=>r.d?.z?.length);
}
function desenhoDaSaidaRecortada(o){
  const owner=o?._cava2CutSnapshotOf||(cava2RasterGerado(o)&&o.src.designId);
  return owner?registrosDeRecorte().find(d=>(!d.somenteRecortada||d.brutaExcluida)&&d.id===owner):null;
}
function podeDesfazerRecorte(ordemLocal){
  const a=S.undo?.at(-1),d=desenhoAtual();
  if(!a||a.project!==S.projectId||estado.busyCut||!(a._undoOrd>ordemLocal)||gmUndoProdutoPendente())return false;
  // aba excluída pelo ✕: o desenho ativo já é outro (ou nenhum), e o ↶ da Cava a traz de volta
  if(a.t==='cava2RawDeleted')return true;
  if(a.t!=='cava2CutDeleted')return false;
  return a.design?!estado.desenhos.some(o=>o.id===a.id):!!(d?.id===a.id&&!d.resultadoCorte);
}
function desfazExclusaoDaCava(a){
  return a?.t==='cava2RawDeleted'?desfazExclusaoBruta(a):desfazExclusaoRecorte(a);
}
// Remove the saved cut identity only when its products have gone. Source strings, contact edits
// and independent solids remain owned by the Bruta and the cubage commands.
function encerraRegistroDoRecorte(d){
  const g=cava2GrupoPorId(d.grupos?.recortada);
  const saved={cut:d.resultadoCorte,generated:d.recorteGerado,suppressed:{...d.suppressedOutputs},
    variant:d.variante,groupId:d.grupos?.recortada,group:g&&cava2GrupoVazio(g)?g:null,
    assigned:{rec:d.grupos?.feito?.rec,recFill:d.grupos?.feito?.recFill}};
  if(saved.group){S.groups=S.groups.filter(x=>x!==g);S.stack=(S.stack||[]).filter(k=>k!=='G:'+g.id);}
  if(d.grupos){
    if(!g||saved.group)delete d.grupos.recortada;
    if(d.grupos.feito){delete d.grupos.feito.rec;delete d.grupos.feito.recFill;}
  }
  d.resultadoCorte=null;delete d.recorteGerado;d.cutMdt=false;d.variante='bruta';
  for(const role of ['cutSurface','cutLine','cutFill','cutSnapshotFill'])if(d.suppressedOutputs)delete d.suppressedOutputs[role];
  if(d.suppressedOutputs&&!Object.keys(d.suppressedOutputs).length)delete d.suppressedOutputs;
  delete estado.cutHashes[d.id];estado.outputKey=null;return saved;
}
function restauraRegistroDoRecorte(d,s){
  if(!s||d.resultadoCorte)return;
  d.resultadoCorte=s.cut;if(s.generated)d.recorteGerado=true;
  if(s.group&&!cava2GrupoPorId(s.group.id))S.groups.push(s.group);
  if(s.groupId!=null){d.grupos=d.grupos||{};d.grupos.recortada=s.groupId;d.grupos.feito=d.grupos.feito||{};
    for(const [k,v] of Object.entries(s.assigned))if(v!=null)d.grupos.feito[k]=v;
  }
  for(const [k,v] of Object.entries(s.suppressed))if(!d.suppressedOutputs?.[k])d.suppressedOutputs={...d.suppressedOutputs,[k]:v};
  d.variante=s.variant;
}
function migraSaidasRecortadasAusentes(d){
  if(!d||d.somenteRecortada)return false;
  const {layers,rasters}=produtosDoRecorte(d);
  for(const r of rasters){
    if(r.src?.kind==='cava2-clipped'&&r.name===d.nome+' — MDT recortado · 0,20 m')
      r.name=d.nome+' — Superfície de projeto recortada · 0,20 m';
  }
  if(!layers.length&&!rasters.length){
    if(!(d.resultadoCorte||d.recorteGerado||d.grupos?.recortada))return false;
    encerraRegistroDoRecorte(d);return true;
  }
  const saved=d.resultadoCorte,line=layers.find(l=>l._cava2SnapshotRole==='line')||layers[0],
    raster=rasters.find(r=>r.src?.kind!=='cava2-clipped-terrain'&&(r.id===saved?.surfaceId||r.src?.kind==='cava2-clipped'));
  if(saved&&(!line||saved.id===line._cava2CutSnapshotId)&&saved.surfaceId===(raster?.id??null))return false;
  // Older projects can have the output without the link that opens its tab.
  d.resultadoCorte={...saved,id:line?._cava2CutSnapshotId||saved?.id||('cava2-cut-'+d.id),
    cota:saved?.cota??line?._cava2CutZ??d.baseZ,mdtId:saved?.mdtId??raster?.src?.sourceRasterId??d.mdtId,
    mdtNome:saved?.mdtNome??raster?.src?.sourceName,surfaceId:raster?.id??null,
    volumes:saved?.volumes??raster?.src?.volumes??raster?.d?.cutVolume};
  return true;
}
function desenhoDoGrupoRecortado(g){
  if(!g)return null;return registrosDeRecorte().find(d=>(!d.somenteRecortada||d.brutaExcluida)&&d.grupos?.recortada!=null&&String(d.grupos.recortada)===String(g.id))||null;
}
function apagaConjuntoRecortado(d){
  /* pacote que só tem a Recortada (sem a receita do desenho): a exclusão segue sendo pela árvore.
     Desenho cuja Bruta a pessoa excluiu pelo ✕ da aba (brutaExcluida): a Recortada pode sair
     por aqui, e como não há Bruta para onde voltar a aba — o registro — sai junto. */
  if(!d||estado.busyCut||(d.somenteRecortada&&!d.brutaExcluida))return false;
  const semBruta=!!d.somenteRecortada,indice=estado.desenhos.indexOf(d);
  const {layers,rasters}=produtosDoRecorte(d);
  const presa=layers.find(l=>typeof canEditLayer==='function'&&!canEditLayer(l,false));
  if(presa){canEditLayer(presa,true);return false;}
  if(!confirm('Excluir a Recortada de “'+d.nome+'” e suas camadas geradas?'+(semBruta?'\n\nA Bruta deste desenho já foi excluída: a aba sai junto.':'')))return false;
  const solid=(S.solidos||[]).find(s=>s.id===d.resultadoCorte?.solidId);
  const keys=new Set([...layers.map(l=>'L:'+l.id),...rasters.map(r=>'R:'+r.id),'G:'+d.grupos?.recortada]);
  if(solid)keys.add('S:'+solid.id);
  const action={t:'cava2CutDeleted',project:S.projectId,id:d.id,variant:d.variante,active:S.activeId,
    selected:S.selRaster,visibility:[camadaDoDesenho(d.id),rasterDoDesenho(d),...layers,...rasters].filter(Boolean)
      .map(o=>({o,visible:o.visible!==false})),stack:(S.stack||[]).map((key,i)=>({key,i})).filter(o=>keys.has(o.key)),
    layers:layers.map(o=>({o,i:S.layers.indexOf(o)})),rasters:rasters.map(o=>({o,i:S.rasters.indexOf(o),hd:o.demHD}))};
  clearTimeout(estado.syncTimer);estado.syncTimer=0;
  if(!semBruta){d.variante='bruta';if(d.id===estado.desenhoId)aplicaVarianteCava(d);}
  // Global delete functions handle selections, raster tile layers and dependent panels.
  for(const l of layers)deleteVectorLayer(l,{groupedCut:true});
  for(const r of rasters)deleteRaster(r,{groupedCut:true});
  if(rasters.includes(S.selRaster))S.selRaster=null;
  if(solid){action.solid={o:solid,i:S.solidos.indexOf(solid)};solApaga(solid);}
  action.record=encerraRegistroDoRecorte(d);action.record.variant=action.variant;
  if(semBruta&&indice>=0){
    // sem Bruta e sem Recortada não sobra nada do desenho: o registro sai (o Desfazer o repõe)
    action.design=clone(d);action.index=indice;action.activeDesign=estado.desenhoId;
    estado.desenhos.splice(indice,1);delete estado.cutHashes[d.id];
    if(estado.desenhoId===d.id){
      const proximo=estado.desenhos[Math.min(indice,estado.desenhos.length-1)]||null;
      estado.desenhoId=proximo?.id||null;estado.outputKey=null;
      if(proximo)aplicaDesenho(proximo,false);else{limpaMotorSemDesenho();atualizaContexto();}
    }
  }
  const raw=camadaDoDesenho(d.id);
  if(action.variant==='recortada'&&raw&&treeCanShowAutomatically(raw)&&
      (d.id===estado.desenhoId||action.visibility.some(v=>v.visible&&(layers.includes(v.o)||rasters.includes(v.o)))))
    nodeSetVis({t:'L',id:raw.id,o:raw},true);
  // Generated solids and any unrelated layers manually placed in the subgroup retain their positions.
  if(d.id===estado.desenhoId)S.activeId=camadaDoDesenho(d.id)?.id??S.activeId;
  undoPush(action);renderAbas();if(estado.ready)salvaRegistroLocal();atualizaContexto();api()?.atualizaBotoesHist();refreshUI();zApply();
  window.GeoMineSessionAutosave?.markDirty('exclusão da Recortada');
  toast(d.nome+' · Recortada excluída');return true;
}
function desfazExclusaoRecorte(a){
  let d=registrosDeRecorte().find(o=>o.id===a.id);
  if(!d&&a.design&&S.projectId===a.project&&!estado.busyCut){
    // a aba tinha saído junto (desenho sem Bruta): o registro volta para o lugar dele
    d=clone(a.design);estado.desenhos.splice(Math.min(a.index??estado.desenhos.length,estado.desenhos.length),0,d);
  }
  if(!d||S.projectId!==a.project||d.resultadoCorte||estado.busyCut){toast('O desenho já possui outro estado de recorte.');return;}
  restauraRegistroDoRecorte(d,a.record);
  for(const v of a.visibility||[]){
    const tipo=S.layers.includes(v.o)?'L':S.rasters.includes(v.o)?'R':null;
    if(tipo)nodeSetVis({t:tipo,id:v.o.id,o:v.o},v.visible);
    else v.o.visible=v.visible&&treeCanShowAutomatically(v.o);
  }
  for(const {o,i} of a.layers)if(!S.layers.some(l=>l.id===o.id)){S.layers.splice(Math.min(i,S.layers.length),0,o);drawLayer(o);}
  for(const {o,i,hd} of a.rasters)if(!S.rasters.some(r=>r.id===o.id)){S.rasters.splice(Math.min(i,S.rasters.length),0,o);o.demHD=hd;renderRaster(o);}
  if(a.solid&&!S.solidos.some(s=>s.id===a.solid.o.id)){
    S.solidos.splice(Math.min(a.solid.i,S.solidos.length),0,a.solid.o);solGarantaGrupo(a.solid.o);
  }
  const keys=new Set(a.stack.map(o=>o.key));
  S.stack=S.stack.filter(k=>!keys.has(k));for(const {key,i} of a.stack)S.stack.splice(Math.min(i,S.stack.length),0,key);
  if(a.design&&estado.ready&&a.activeDesign===d.id){estado.desenhoId=d.id;estado.outputKey=null;aplicaDesenho(d,false);}
  if(d.id===estado.desenhoId){S.activeId=a.active;if(a.selected&&S.rasters.includes(a.selected))S.selRaster=a.selected;}
  estado.outputKey=null;renderAbas();atualizaContexto();if(estado.ready)salvaRegistroLocal();refreshUI();zApply();
  window.GeoMineSessionAutosave?.markDirty('restauração da Recortada');toast(d.nome+' · Recortada restaurada');
}
/* EXCLUIR A ABA PELO ✕ (20/12/2026, print IMG_1059 com as abas "Bruta DCE 1 A", "Bruta FINAL",
   "Recortada FINAL", "Bruta FASE 1", "Recortada FASE 1": "e também de poder apagar as abas das
   feições brutas geradas"). Cada Recortar de um desenho que já tem recorte gera uma revisão, com a
   sua aba Bruta; a Recortada saía pela lixeira, mas a Bruta só saía limpando o desenho e tocando de
   novo na lixeira — e, com Recortada, não saía de jeito nenhum (ou saía pela árvore de camadas,
   levando a aba da Recortada junto). A aba ativa ganhou um ✕, ao lado do ✎:
     • na Recortada, é a lixeira da subaba (apagaConjuntoRecortado);
     • na Bruta, exclui a Bruta: o desenho editável sai da barra de abas e as camadas da Bruta saem
       da árvore. A Recortada, o MDT recortado e o sólido NÃO são tocados: o registro vira "só
       Recortada" (somenteRecortada + brutaExcluida; a receita fica guardada nele) e a aba dela
       continua. Sem Recortada, o registro sai inteiro.
   Pergunta antes, e um único Desfazer (o do app ou o ↶ da Cava) repõe aba, camadas e grupo. */
function excluiAbaAtual(){
  const d=desenhoAtual();if(!d||estado.busyCut)return false;
  if(d.somenteRecortada||d.variante==='recortada')return apagaConjuntoRecortado(d);
  return excluiBruta(d);
}
function excluiBruta(d){
  const idx=estado.desenhos.indexOf(d);
  if(idx<0||d.somenteRecortada||estado.busyCut||!estado.ready)return false;
  if(desenhoSemNada(d))return removeDesenhoVazio(d);
  const ativo=d.id===estado.desenhoId;
  if(ativo&&d.variante!=='recortada')salvaAtual(false);          // a receita guardada é a que está na tela
  const camadas=(S.layers||[]).filter(q=>q._cava2DesignId===d.id||q._cava2CutOf===d.id||q._cava2CutFillOf===d.id);
  const presa=camadas.find(l=>typeof canEditLayer==='function'&&!canEditLayer(l,false));
  if(presa){canEditLayer(presa,true);return false;}
  const fica=resultadoCavaDisponivel(d);
  if(!confirm('Excluir a Bruta de “'+d.nome+'”?\n\nO desenho editável (limite, bancadas, rampa e edições) sai da aba Cava e as camadas da Bruta saem da árvore.'+
      (fica?'\n\nA Recortada, o MDT recortado e o sólido continuam.':'')+'\n\nO Desfazer traz de volta; depois de salvar e recarregar, não.'))return false;
  clearTimeout(estado.syncTimer);estado.syncTimer=0;
  const chaves=new Set(camadas.map(l=>'L:'+l.id)),grupo=cava2GrupoPorId(d.grupos?.bruta);
  if(grupo)chaves.add('G:'+grupo.id);
  const action={t:'cava2RawDeleted',project:S.projectId,id:d.id,index:idx,design:clone(d),kept:fica,
    cutHash:estado.cutHashes[d.id]??null,activeDesign:estado.desenhoId,active:S.activeId,
    layers:camadas.map(o=>({o,i:S.layers.indexOf(o),g:o.groupId??null})),
    stack:(S.stack||[]).map((key,i)=>({key,i})).filter(o=>chaves.has(o.key))};
  for(const q of camadas)removeCamadaGerada(q);
  if(grupo&&cava2GrupoVazio(grupo)){S.groups=S.groups.filter(x=>x!==grupo);action.group=grupo;}
  else chaves.delete('G:'+(grupo?.id));
  S.stack=(S.stack||[]).filter(k=>!chaves.has(k));action.stack=action.stack.filter(o=>chaves.has(o.key));
  delete estado.cutHashes[d.id];estado.outputKey=null;
  if(fica){
    d.somenteRecortada=true;d.brutaExcluida=true;d.variante='recortada';
    if(d.grupos&&action.group)delete d.grupos.bruta;
    if(ativo)aplicaDesenho(d,false,vistaDaCava());
  }else{
    action.groups=cava2RemoveGruposVazios(d);
    estado.desenhos.splice(idx,1);
    if(ativo){
      const proximo=estado.desenhos[Math.min(idx,estado.desenhos.length-1)]||null;
      estado.desenhoId=proximo?.id||null;
      if(proximo)aplicaDesenho(proximo,false);else{limpaMotorSemDesenho();atualizaContexto();}
    }
  }
  undoPush(action);renderAbas();salvaRegistroLocal();atualizaContexto();api()?.atualizaBotoesHist?.();
  if(typeof refreshUI==='function')refreshUI();if(typeof zApply==='function')zApply();
  try{window.GeoMineSessionAutosave?.markDirty('exclusão da Bruta');}catch(e){}
  try{window.GeoMineWorkspaceResume?.request();}catch(e){}
  try{if(S._view==='v3d'&&typeof v3Auto==='function')v3Auto();}catch(e){}
  const msg=d.nome+' · Bruta excluída'+(fica?' (a Recortada continua)':'')+'. O Desfazer traz de volta.';
  status(msg);if(typeof toast==='function')toast(msg);
  return true;
}
function desfazExclusaoBruta(a){
  if(!a||a.t!=='cava2RawDeleted')return false;
  const atual=estado.desenhos.find(o=>o.id===a.id);
  if(S.projectId!==a.project||estado.busyCut||!estado.ready||(atual&&!atual.brutaExcluida)){
    if(typeof toast==='function')toast('O desenho já possui outro estado: a Bruta não foi restaurada.');return false;}
  if(desenhoAtual())salvaAtual(false);
  for(const g of [a.group,...(a.groups||[])])if(g&&!cava2GrupoPorId(g.id)&&(g.parentId==null||cava2GrupoPorId(g.parentId)))S.groups.push(g);
  for(const {o,i,g} of a.layers.slice().sort((x,y)=>x.i-y.i)){
    if((S.layers||[]).some(q=>q===o||q.id===o.id))continue;
    if(g!=null&&cava2GrupoPorId(g))o.groupId=g;
    S.layers.splice(Math.min(i,S.layers.length),0,o);
    try{if(o.visible&&o.llayer&&typeof map!=='undefined')o.llayer.addTo(map);}catch(e){}
    try{if(typeof drawLayer==='function')drawLayer(o);}catch(e){}
  }
  const chaves=new Set(a.stack.map(o=>o.key));
  S.stack=(S.stack||[]).filter(k=>!chaves.has(k));for(const {key,i} of a.stack)S.stack.splice(Math.min(i,S.stack.length),0,key);
  let d=atual;
  if(d){
    // o registro tinha ficado como "só Recortada": volta a ter a Bruta, com o recorte como está agora
    delete d.somenteRecortada;delete d.brutaExcluida;d.engine=clone(a.design.engine);
    d.grupos={...clone(a.design.grupos),...d.grupos,...(a.design.grupos?.bruta!=null?{bruta:a.design.grupos.bruta}:{})};
  }else{
    d=clone(a.design);
    estado.desenhos.splice(Math.min(a.index??estado.desenhos.length,estado.desenhos.length),0,d);
  }
  d.variante='bruta';estado.cutHashes[d.id]=a.cutHash;estado.outputKey=null;
  estado.desenhoId=d.id;aplicaDesenho(d,false);
  if(a.active!=null&&(S.layers||[]).some(l=>l.id===a.active))S.activeId=a.active;
  renderAbas();salvaRegistroLocal();atualizaContexto();api()?.atualizaBotoesHist?.();
  if(typeof refreshUI==='function')refreshUI();if(typeof zApply==='function')zApply();
  try{window.GeoMineSessionAutosave?.markDirty('restauração da Bruta');}catch(e){}
  try{window.GeoMineWorkspaceResume?.request();}catch(e){}
  const msg=d.nome+' · Bruta restaurada';status(msg);if(typeof toast==='function')toast(msg);
  return true;
}

function preparaExclusaoSaida(saida){
  const d=estado.desenhos.find(d=>d.id===saida?.id);if(!d)return null;
  if(d.id===estado.desenhoId)salvaAtual(false);
  return {kind:'output',id:d.id,role:saida.role,previousSuppressed:!!d.suppressedOutputs?.[saida.role],previousVariant:d.variante};
}
function registraExclusaoSaida(snapshot){
  const d=estado.desenhos.find(d=>d.id===snapshot?.id);if(!d||snapshot.kind!=='output')return false;
  clearTimeout(estado.syncTimer);estado.syncTimer=0;
  d.suppressedOutputs={...d.suppressedOutputs,[snapshot.role]:true};
  if(snapshot.role==='intersection')d.suppressedLimitKey=cava2ChaveLimite(d)??'pendente';
  if(d.resultadoCorte&&!d.somenteRecortada&&!resultadoCavaDisponivel(d))snapshot.finishedCut=encerraRegistroDoRecorte(d);
  estado.outputKey=null;renderAbas();salvaRegistroLocal();atualizaContexto();
  window.GeoMineWorkspaceResume?.request();return true;
}
function restauraExclusaoSaida(snapshot){
  const d=estado.desenhos.find(d=>d.id===snapshot?.id);if(!d||snapshot.kind!=='output')return false;
  if(snapshot.finishedCut)restauraRegistroDoRecorte(d,snapshot.finishedCut);
  if(snapshot.previousSuppressed)d.suppressedOutputs={...d.suppressedOutputs,[snapshot.role]:true};
  else if(d.suppressedOutputs){delete d.suppressedOutputs[snapshot.role];if(!Object.keys(d.suppressedOutputs).length)delete d.suppressedOutputs;}
  if(snapshot.previousVariant==='recortada'&&resultadoCavaDisponivel(d))d.variante='recortada';
  estado.outputKey=null;renderAbas();salvaRegistroLocal();atualizaContexto();
  window.GeoMineWorkspaceResume?.request();return true;
}
function preparaExclusaoRaster(R){
  const id=cava2RasterGerado(R)?R.src.designId:estado.desenhos.find(d=>d.resultadoCorte?.surfaceId===R?.id)?.id;
  return id?preparaExclusaoSaida({id,role:'cutSurface'}):null;
}
function limpaSaidasSuprimidasDaTentativa(d,antes){
  if(!d||!antes)return;
  for(const L of [...(S.layers||[])]){
    const q=saidaDaCamada(L);
    if(q?.id===d.id&&antes.suppressed[q.role]&&!antes.layers.has(L.id))removeCamadaGerada(L);
  }
  for(const R of [...(S.rasters||[])])if(antes.suppressed.cutSurface&&cava2RasterGerado(R)&&R.src.designId===d.id&&!antes.rasters.has(R.id)){
    try{if(R.overlay&&typeof map!=='undefined')map.removeLayer(R.overlay);}catch(e){}
    S.rasters=S.rasters.filter(q=>q!==R);S.stack=(S.stack||[]).filter(k=>k!==`R:${R.id}`);
  }
}
/* Chamado ANTES da exclusão geral da camada. Guarda a entidade lógica inteira
   para que um único Ctrl+Z possa restaurar camada, aba e receita sem duplicar. */
function preparaExclusaoCamada(L){
  const saida=saidaDaCamada(L);if(saida)return preparaExclusaoSaida(saida);
  const id=idDesenhoDaCamada(L),idx=estado.desenhos.findIndex(d=>d.id===id);
  if(!id||idx<0)return null;
  if(id===estado.desenhoId)salvaAtual(false);
  return {id,index:idx,activeId:estado.desenhoId,design:clone(estado.desenhos[idx]),
    cutHash:estado.cutHashes[id]??null,
    companions:(S.layers||[]).map((q,i)=>({L:q,idx:i})).filter(x=>x.L!==L&&
      (x.L._cava2DesignId===id||x.L._cava2CutOf===id||x.L._cava2CutFillOf===id))};
}
function limpaMotorSemDesenho(){
  const A=api();if(!A)return false;estado.restaurando=true;
  try{
    if(typeof A.limpaCadeia==='function')A.limpaCadeia();
    else for(const k of ['cava','pilha']){A.objs[k].base=null;A.objs[k].anc=null;A.objs[k].design=null;}
    if(typeof A.saneiaPainel==='function')A.saneiaPainel();
    try{estado.frame.contentWindow.localStorage.removeItem(STORAGE_KEY);}catch(e){}
    A.regen();
  }finally{estado.restaurando=false;}
  const nm=document.getElementById('cava2Name');if(nm)nm.value='';
  return true;
}
/* Chamado DEPOIS que a camada clicada saiu de S.layers. Remove somente o
   desenho que possui o mesmo DESIGN_ID, suas camadas derivadas e sua aba. */
function removeDesenhoDaCamada(L,snapshot){
  if(snapshot?.kind==='output')return registraExclusaoSaida(snapshot);
  snapshot=snapshot||preparaExclusaoCamada(L);const id=snapshot?.id||idDesenhoDaCamada(L);
  const idx=estado.desenhos.findIndex(d=>d.id===id);if(!id||idx<0)return false;
  clearTimeout(estado.syncTimer);estado.syncTimer=0;
  const eraAtivo=estado.desenhoId===id;
  // a árvore pode ser refeita entre a exclusão e o Ctrl+Z: guarda de que grupo cada camada saiu
  const gruposDe=[L,...(S.layers||[]).filter(q=>q._cava2DesignId===id||q._cava2CutOf===id||q._cava2CutFillOf===id)]
    .filter(Boolean).map(q=>[q,q.groupId??null]);
  for(const q of [...(S.layers||[])])if(q._cava2DesignId===id||q._cava2CutOf===id||q._cava2CutFillOf===id)removeCamadaGerada(q);
  const gruposFora=cava2RemoveGruposVazios(estado.desenhos[idx]);
  if(snapshot&&gruposFora.length){snapshot.grupos=gruposFora;snapshot.gruposDe=gruposDe;}
  estado.desenhos.splice(idx,1);delete estado.cutHashes[id];
  if(eraAtivo){
    const proximo=estado.desenhos[Math.min(idx,estado.desenhos.length-1)]||null;
    estado.desenhoId=proximo?.id||null;
    if(proximo)aplicaDesenho(proximo,false);else{limpaMotorSemDesenho();atualizaContexto();}
  }else atualizaContexto();
  renderAbas();salvaRegistroLocal();
  status(`${snapshot?.design?.nome||L?.name||'Desenho'} removido junto com sua camada.`);
  try{if(S._view==='v3d'&&typeof v3Auto==='function')v3Auto();}catch(e){}
  return true;
}
function restauraExclusaoCamada(snapshot,Lrestaurada){
  if(snapshot?.kind==='output')return restauraExclusaoSaida(snapshot);
  if(!snapshot?.id||!snapshot.design)return false;
  if(!estado.desenhos.some(d=>d.id===snapshot.id))
    estado.desenhos.splice(Math.min(snapshot.index??estado.desenhos.length,estado.desenhos.length),0,clone(snapshot.design));
  for(const g of snapshot.grupos||[])if(!cava2GrupoPorId(g.id)&&(g.parentId==null||cava2GrupoPorId(g.parentId)))S.groups.push(g);
  for(const [q,g] of snapshot.gruposDe||[])if(q&&g!=null&&cava2GrupoPorId(g))q.groupId=g;
  for(const x of (snapshot.companions||[]).slice().sort((a,b)=>a.idx-b.idx)){
    if((S.layers||[]).some(q=>q===x.L||q.id===x.L.id))continue;
    S.layers.splice(Math.min(x.idx??S.layers.length,S.layers.length),0,x.L);
    try{if(x.L.visible&&x.L.llayer&&typeof map!=='undefined')x.L.llayer.addTo(map);}catch(e){}
    try{if(typeof drawLayer==='function')drawLayer(x.L);}catch(e){}
  }
  // as camadas voltam sem posição na pilha: a linha fica de novo por cima do preenchimento
  if(snapshot.grupos?.length)cava2OrdenaLinhaSobrePreenchimento(camadaDoDesenho(snapshot.id),camadaPreenchimentoDoDesenho(snapshot.id));
  estado.cutHashes[snapshot.id]=snapshot.cutHash;
  estado.desenhoId=estado.desenhos.some(d=>d.id===snapshot.activeId)?snapshot.activeId:
    (estado.desenhoId||snapshot.id);
  const ativo=desenhoAtual();if(ativo)aplicaDesenho(ativo,false);
  renderAbas();salvaRegistroLocal();atualizaContexto();
  status(`${snapshot.design.nome}: desenho, aba e camada restaurados.`);
  return true;
}
function removeCamadaGerada(L){
  if(!L)return false;
  try{if(L.llayer&&typeof map!=='undefined')map.removeLayer(L.llayer);}catch(e){}
  const i=(S.layers||[]).indexOf(L);if(i>=0)S.layers.splice(i,1);
  if(S.activeId===L.id)S.activeId=null;
  return true;
}
function limpaCamadasDoDesenho(){
  clearTimeout(estado.syncTimer);estado.syncTimer=0;
  const d=desenhoAtual();if(!d)return false;
  d.engine=leEstadoMotor();estado.cutHashes[d.id]=null;
  const removidas=[camadaDoDesenho(d.id),camadaCorteDoDesenho(d.id)].filter(Boolean);
  removidas.forEach(removeCamadaGerada);
  salvaRegistroLocal();if(typeof refreshUI==='function')refreshUI();atualizaContexto();
  status(`${d.nome}: desenho e ${removidas.length} camada(s) gerada(s) removidos.`);
  try{if(S._view==='v3d'&&typeof v3Auto==='function')v3Auto();}catch(e){}
  return true;
}
function publicaDesenho(d,design,silencioso){
  if(!d)return null;
  const feats=feicoesDoDesign(design,n(d.baseZ),d),ativo=S.activeId;
  let L=camadaDoDesenho(d.id);
  if(!L&&!feats.length)return null;
  if(!L){
    L=addLayer({name:nomeCamada(d),gtype:'line',features:feats,
      fields:['FID','DESENHO','DESIGN_ID','PROJETO','ELEMENTO','COTA','ORDEM','BANCO','ORIGEM'],
      crs:d.crs||S.workCRS,color:'#111111',src:'Área 2D · Cava2'});
    L._cava2DesignId=d.id;
  }else{
    L.features=feats;L.crs=d.crs||L.crs||S.workCRS;L.src='Área 2D · Cava2';L.name=nomeCamada(d);
  }
  L._cava2Kind=d.tipo;L._cava2Engine=clone(d.engine);estiloCamada(L,feats);
  if(typeof drawLayer==='function')drawLayer(L);
  if(ativo!=null&&S.layers.some(x=>x.id===ativo))S.activeId=ativo;
  if(!silencioso&&typeof refreshUI==='function')refreshUI();
  return L;
}
function assinaturaMdt(R,incluirExibicao=true){
  const g=R?.d||{},z=g.z||[],nc=Math.max(0,Math.floor(n(g.nc))),nr=Math.max(0,Math.floor(n(g.nr)));
  const valor=(i,j)=>{try{return Array.isArray(z[0])||ArrayBuffer.isView(z[0])?z[i]?.[j]:z[i*nc+j];}catch(e){return null;}};
  return JSON.stringify([R?.id,R?._dataRev??g._rev??(incluirExibicao?R?._rev:0)??0,nc,nr,n(g.cs),n(g.csy,g.cs),n(g.xll??g.x0),n(g.yll??g.y0),
    valor(0,0),valor(0,Math.max(0,nc-1)),valor(Math.floor(nr/2),Math.floor(nc/2)),valor(Math.max(0,nr-1),Math.max(0,nc-1))]);
}
function hashCorteMdt(d,R,finalizado){
  return `contato-mdt-4|${assinaturaMdt(R)}|${finalizado?'corte':'preview'}|${d.tipo}|${n(d.baseZ)}|${JSON.stringify(d.engine||{})}|${(d.contatosApagados||[]).map(r=>r.k).join(',')}`;
}
function mostraBrutaSemCorte(d,mensagem,erro){
  const L=camadaDoDesenho(d?.id),C=camadaCorteDoDesenho(d?.id);
  if(L){L.visible=treeCanShowAutomatically(L);if(typeof drawLayer==='function')drawLayer(L);}
  if(C){C.visible=false;if(typeof drawLayer==='function')drawLayer(C);}
  if(mensagem)status(mensagem,erro);return null;
}
function publicaCorteMdt(d,design,silencioso,forcar,finalizar){
  const finalizado=!!(finalizar||d?.cutMdt),R=rasterDoDesenho(d),g=R?.d;
  if(!d||!g)return mostraBrutaSemCorte(d,'Escolha um MDT válido para calcular a interseção.',true);
  if(typeof cavaRecortaAneisFechadosNoMdt!=='function')
    return mostraBrutaSemCorte(d,'O algoritmo de interseção da cava não está disponível.',true);
  const hash=hashCorteMdt(d,R,finalizado),existente=camadaCorteDoDesenho(d.id);
  if(!forcar&&existente&&estado.cutHashes[d.id]===hash){
    const bruta=camadaDoDesenho(d.id);if(bruta){bruta.visible=!finalizado;drawLayer(bruta);}
    existente.visible=true;drawLayer(existente);return existente;
  }
  const src=feicoesDoDesign(design,n(d.baseZ),d);
  if(!src.length){
    if(existente)removeCamadaGerada(existente);estado.cutHashes[d.id]=null;
    return mostraBrutaSemCorte(d,silencioso?'':`${d.nome}: desenhe primeiro um limite fechado.`,!silencioso);
  }
  const passo=Math.max(.2,Math.min(.75,n(g.cs,.5)));let q;
  try{q=cavaRecortaAneisFechadosNoMdt(feicoesCompativeisCorte(src),g,d.tipo==='pilha',passo);}
  catch(e){console.error('Interseção Área 2D × MDT',e);return mostraBrutaSemCorte(d,
    `Falha ao calcular a interseção com “${R.name}”: ${e.message||e}`,true);}
  const todas=normalizaCorteMdt(q?.feats,d,R),inter=todas.filter(f=>f.props?.ELEMENTO==='Interseção');
  if(!inter.length){
    if(existente)removeCamadaGerada(existente);estado.cutHashes[d.id]=null;
    return mostraBrutaSemCorte(d,`${d.nome}: nenhuma interseção encontrada com “${R.name}”; mantida a camada editável.`,!silencioso);
  }
  const feats=finalizado?todas:inter,ativo=S.activeId;let C=existente;
  if(!C){
    C=addLayer({sourceLayer:camadaDoDesenho(d.id)||R,name:nomeCorteMdt(d,R),gtype:'line',features:feats,
      fields:['FID','DESENHO','DESIGN_ID','PROJETO','ELEMENTO','COTA','ORDEM','BANCO','MDT','ORIGEM'],
      crs:d.crs||S.workCRS,color:'#0d9488',src:'Área 2D · Cava2 · interseção dinâmica'});
    C._cava2CutOf=d.id;
  }else{
    C.features=feats;C.crs=d.crs||C.crs||S.workCRS;C.name=nomeCorteMdt(d,R);
    C.src=finalizado?'Área 2D · Cava2 · cava cortada':'Área 2D · Cava2 · interseção dinâmica';
  }
  C._cava2MdtId=R.id;C._cava2Kind=d.tipo;C._cava2Managed=true;
  C._cava2CutFinalized=finalizado;C._cava2IntersectionPreview=!finalizado;C.visible=true;estiloCamada(C,feats);
  const L=camadaDoDesenho(d.id);if(L){L.visible=!finalizado;drawLayer(L);}drawLayer(C);
  if(ativo!=null&&S.layers.some(x=>x.id===ativo))S.activeId=ativo;
  estado.cutHashes[d.id]=hash;if(!silencioso&&typeof refreshUI==='function')refreshUI();return C;
}
/* Cada desenho tem sua própria sequência de recortes: DCE 1, DCE 1 A, DCE 1 B… */
function letrasDaRevisao(numero){
  let letras='';
  for(let n=Math.max(1,Math.floor(numero));n>0;n=Math.floor((n-1)/26))
    letras=String.fromCharCode(65+(n-1)%26)+letras;
  return letras;
}
function numeroDaRevisao(letras){
  let numero=0;
  for(const c of String(letras).toUpperCase()){
    if(c<'A'||c>'Z')return 0;
    numero=numero*26+c.charCodeAt(0)-64;
    if(!Number.isSafeInteger(numero))return 0;
  }
  return numero;
}
function proximaRevisaoDeRecorte(origem){
  const familia=origem.recorteFamilia||origem.id,
    base=String(origem.recorteNomeBase||origem.nome).trim(),prefixo=base.toLocaleLowerCase()+' ';
  estado.recorteSeq=estado.recorteSeq||{};
  let maior=Math.max(0,Math.floor(n(estado.recorteSeq[familia])));
  for(const d of estado.desenhos)if(d.recorteFamilia===familia)
    maior=Math.max(maior,Math.floor(n(d.recorteRevisao)));
  // Reaberturas de arquivos antigos também reconhecem letras presentes nos produtos.
  const nomes=[...estado.desenhos.map(d=>d.nome),...(S.layers||[]).map(L=>L.name),...(S.rasters||[]).map(R=>R.name)];
  for(const nome of nomes){
    const texto=String(nome||'').trim();
    if(!texto.toLocaleLowerCase().startsWith(prefixo))continue;
    const m=texto.slice(prefixo.length).match(/^([A-Z]+)(?:\s*(?:[—–·-]|$))/i);
    if(m)maior=Math.max(maior,numeroDaRevisao(m[1]));
  }
  const revisao=maior+1;
  estado.recorteSeq[familia]=revisao;
  return {familia,base,revisao,nome:`${base} ${letrasDaRevisao(revisao)}`};
}
function novoRegistroDeRecorte(origem){
  // Incorporar as exclusões recentes sem republicar o resultado já salvo.
  for(const L of [camadaDoDesenho(origem.id),camadaPreenchimentoDoDesenho(origem.id)])
    if(cava2ReconciliaApagadas(origem,L))cava2RegistraPublicadas(L,L.features||[]);
  cava2ReconciliaContatosDoDesenho(origem);
  const versao=proximaRevisaoDeRecorte(origem),d=novoRegistro(origem.tipo,versao.nome);
  for(const campo of ['engine','baseZ','crs','fonte','mdtId','empolamento','contatosApagados','apagadas','aneisInteiros'])
    if(origem[campo]!==undefined)d[campo]=clone(origem[campo]);
  d.recorteDe=origem.id;d.recorteFamilia=versao.familia;d.recorteNomeBase=versao.base;
  d.recorteRevisao=versao.revisao;d.intersecaoRevista=true;
  return d;
}

function limpaProdutosDaTentativaDeRecorte(d,antes){
  const companion=(S.solidos||[]).find(s=>s.id===d.resultadoCorte?.solidId&&!antes.solids.has(s.id));
  if(companion)solApaga(companion);
  for(const L of [...(S.layers||[])])if(!antes.layers.has(L.id)&&
      [L._cava2DesignId,L._cava2CutOf,L._cava2CutFillOf,L._cava2CutSnapshotOf].includes(d.id)){
    removeCamadaGerada(L);S.stack=(S.stack||[]).filter(k=>k!==`L:${L.id}`);
  }
  for(const R of [...(S.rasters||[])])if(!antes.rasters.has(R.id)&&cava2RasterGerado(R)&&R.src.designId===d.id){
    try{if(R.overlay&&typeof map!=='undefined')map.removeLayer(R.overlay);}catch(e){}
    S.rasters=S.rasters.filter(q=>q!==R);S.stack=(S.stack||[]).filter(k=>k!==`R:${R.id}`);
  }
}
async function cortaMdtAtual(forcar){
  if(estado.busyCut)return false;
  const origem=desenhoAtual(),project=S.projectId,variant=origem?.variante,treeDestination=destinoNaArvore();
  if(!origem)return false;
  migraSaidasRecortadasAusentes(origem);
  let d=origem,novo=null;
  const anteriores=produtosDoRecorte(origem);
  const produtosAnteriores=[
    ...anteriores.layers.map(o=>({o,estado:{...o,sym:clone(o.sym)},raster:false})),
    ...anteriores.rasters.map(o=>({o,estado:{...o},raster:true}))
  ];
  const contadorAntes=clone(estado.nomeSeq),revisoesAntes=clone(estado.recorteSeq),ativoAntes=S.activeId,
    antes={layers:new Set((S.layers||[]).map(L=>L.id)),rasters:new Set((S.rasters||[]).map(R=>R.id)),solids:new Set((S.solidos||[]).map(o=>o.id)),
      suppressed:{...d.suppressedOutputs},resultadoCorte:clone(d.resultadoCorte)};
  let concluido=false;
  estado.busyCut=true;showLoad('Recortando a cava no MDT…');
  try{
    await new Promise(resolve=>setTimeout(resolve,30));
    if(S.projectId!==project||desenhoAtual()?.id!==origem.id)return false;
    if(origem.somenteRecortada)return await executaCorteMdtAtual(forcar,null,treeDestination);
    const pronto=origem.resultadoCorte?.versaoMdt===2&&origem.resultadoCorte?.solidId;
    const criarRevisao=recorteCompletoParaVersao(origem)&&!!pronto;
    estado.regenerandoSaidasId=origem.id;
    concluido=await executaCorteMdtAtual(forcar,criarRevisao?()=>{
      novo=d=novoRegistroDeRecorte(origem);
      antes.suppressed={...d.suppressedOutputs};antes.resultadoCorte=null;
      estado.desenhos.push(d);estado.desenhoId=d.id;estado.outputKey=null;
      estado.regenerandoSaidasId=d.id;atualizaCampos(d);
      return d;
    }:null,treeDestination);
    if(concluido){d.recorteGerado=true;salvaRegistroLocal();}
    return concluido;
  }catch(error){
    console.error('Recorte da cava',error);
    if(S.projectId===project&&desenhoAtual()?.id===d.id){
      const temporaryLine=camadaCorteDoDesenho(d.id),temporaryFill=camadaPreenchimentoCorteDoDesenho(d.id);
      if(temporaryLine?._cava2CutFinalized)removeCamadaGerada(temporaryLine);
      if(temporaryFill)removeCamadaGerada(temporaryFill);
      d.cutMdt=false;d.variante='bruta';estado.cutHashes[d.id]=null;estado.outputKey=null;
      const message=`Não foi possível concluir o recorte: ${error.message||error}. A cava bruta e os recortes anteriores foram preservados.`;
      status(message,true);if(typeof toast==='function')toast(message);
    }
    return false;
  }finally{
    estado.regenerandoSaidasId=null;estado.busyCut=false;
    if(S.projectId===project){
      // as abas foram desenhadas com o recorte em curso: o ✎ e o ✕ da aba ativa nasceram desligados
      if(concluido)renderAbas();
      if(!concluido){
        limpaProdutosDaTentativaDeRecorte(d,antes);
        if(novo){
          estado.desenhos=estado.desenhos.filter(q=>q!==novo);delete estado.cutHashes[novo.id];
          cava2RemoveGruposVazios(novo);estado.nomeSeq=contadorAntes||{cava:0,pilha:0};estado.recorteSeq=revisoesAntes||{};
          estado.desenhoId=origem.id;d=origem;
          atualizaCampos(origem);carregaMotor(origem);
          if(ativoAntes!=null&&(S.layers||[]).some(L=>L.id===ativoAntes))S.activeId=ativoAntes;
        }else{
          for(const copia of produtosAnteriores){
            const o=copia.o,salvo=copia.estado;
            if(copia.raster?o.d===salvo.d:o.features===salvo.features)continue;
            Object.assign(o,salvo);
            if(copia.raster){o._dataRev=(o._dataRev||0)+1;renderRaster(o);}
            else drawLayer(o);
          }
          limpaSaidasSuprimidasDaTentativa(d,antes);
          if(Object.keys(antes.suppressed).length)d.suppressedOutputs={...d.suppressedOutputs,...antes.suppressed};
          d.resultadoCorte=antes.resultadoCorte;
        }
        d.variante=variant==='recortada'&&resultadoCavaDisponivel(d)?'recortada':'bruta';
        estado.outputKey=null;salvaRegistroLocal();renderAbas();atualizaContexto();if(typeof refreshUI==='function')refreshUI();
      }
      hideLoad();
    }
  }
}
// Build a closed shell on the retained native cells. Coarse interior tiles share all
// edge vertices with finer boundary tiles. The volume is integrated on the 0.20 m grid.
/* `cura` é a máscara das interseções apagadas (cava2RecortaSuperficieNoMdt): ali a superfície
   recortada conserva a cota do desenho — sem buraco — mas a célula não entra no sólido, porque o
   desenho está do lado de dentro do terreno e não há material. */
async function preparaSolidoDoRecorte(d, R, grid, C, current, cura=null){
  const {nc,nr,cs,xll,yll,z}=grid, sy=grid.csy||cs, pile=d.tipo==='pilha';
  const presentes=C.features.filter(cava2EhContato).map(f=>f.geom);
  const retiradas=C._cava2ContatosRetirados||[];
  if(!presentes.length)throw Error('Nenhuma linha de interseção delimita material para este recorte.');
  const area=cs*sy,mask=cubMascaraDeContatos({d:grid},{presentes,retiradas,fonte:R,tipo:d.tipo,
    originais:presentes.concat(retiradas),assinatura:'novo-recorte'}); 
  const count=(x,y,w,h)=>mask.contagem(x,y,w,h);
  const kept=(x,y)=>x>=0&&x<nc&&y>=0&&y<nr&&count(x,y,1,1)>0;
  const terrainZ=new Float32Array(z.length).fill(NaN);
  let volume=0,cells=0,zmin=Infinity,zmax=-Infinity,tick=performance.now();
  async function breathe(){
    await new Promise(resolve=>setTimeout(resolve,0));tick=performance.now();
    if(!current())throw Error('O projeto mudou durante a geração do sólido.');
  }
  for(let j=0;j<nr;j++){
    const y=yll+(j+.5)*sy,row=(nr-1-j)*nc;
    for(let i=0;i<nc;i++){
      const k=row+i;
      if(!Number.isFinite(z[k]))continue;
      if(!kept(i,j)){if(!(cura&&mask.permiteRestauro(i,j)&&cura.at(xll+(i+.5)*cs,y)>0))z[k]=NaN;continue;}
      const bottom=cava2CotaMdt(R.d,xll+(i+.5)*cs,y),v=z[k];
      terrainZ[k]=bottom;
      volume+=Math.abs(v-bottom)*area;cells++;zmin=Math.min(zmin,v,bottom);zmax=Math.max(zmax,v,bottom);
    }
    if(performance.now()-tick>35)await breathe();
  }
  if(!cells||!(volume>0))throw Error('As interseções conservadas não delimitam material entre o projeto e o MDT.');
  Object.assign(grid.cutVolume,{volume,validCells:cells,area:cells*area});
  const tiles=[],rows=new Map(),cols=new Map(),width=nc+1,vertices=new Map(),positions=[],indices=[];
  const worldX=x=>xll+x*cs,worldY=y=>yll+y*sy;
  function atCorner(x,y,insideX,insideY){
    const id=y*width+x;
    const quadrant=(insideX>x?1:0)+(insideY>y?2:0);
    const old=vertices.get(id);if(old)return old.islands?old.islands[quadrant]:old;
    let top=0,base=0,npts=0,bits=0,last=0,lastTop=0,lastBase=0;
    for(let j=y-1;j<=y;j++)for(let i=x-1;i<=x;i++){
      if(i<0||j<0||i>=nc||j>=nr)continue;
      const v=z[(nr-1-j)*nc+i];if(!Number.isFinite(v))continue;
      const t=terrainZ[(nr-1-j)*nc+i];if(!Number.isFinite(t))continue;   // célula só da superfície (interseção apagada)
      const k=i-x+1+2*(j-y+1);
      const upper=pile?v:t,lower=pile?t:v;
      bits|=1<<k;last=k;lastTop=upper;lastBase=lower;
      top+=upper;base+=lower;npts++;
    }
    if(!npts)return null;
    // A diagonal point-contact belongs to two separate shells.
    if(bits===6||bits===9){
      const islands=[];islands[last]={top:lastTop,base:lastBase};
      islands[3-last]={top:top-lastTop,base:base-lastBase};vertices.set(id,{islands});return islands[quadrant];
    }
    const result={top:top/npts,base:base/npts};vertices.set(id,result);return result;
  }
  function mark(line,key,value){
    let s=line.get(key);if(!s){s=new Set();line.set(key,s);}s.add(value);
  }
  function tile(x,y,w,h){
    const n=count(x,y,w,h);if(!n)return;
    let split=n<w*h;
    if(!split&&w>2&&h>2){
      const sample=(i,j)=>atCorner(i,j,x+w/2,y+h/2);
      const a=sample(x,y),b=sample(x+w,y),c=sample(x+w,y+h),e=sample(x,y+h);
      for(const [u,v] of [[.5,.5],[.25,.25],[.75,.25],[.25,.75],[.75,.75]]){
        const i=Math.floor(u*w),j=Math.floor(v*h),r=(i+.5)/w,s=(j+.5)/h;
        const actual=z[(nr-1-y-j)*nc+x+i],terrain=terrainZ[(nr-1-y-j)*nc+x+i];
        const interp=k=>(1-s)*((1-r)*a[k]+r*b[k])+s*((1-r)*e[k]+r*c[k]);
        if(Math.max(Math.abs(actual-interp(pile?'top':'base')),Math.abs(terrain-interp(pile?'base':'top')))>.12){split=true;break;}
      }
    }
    if(split&&(w>1||h>1)){
      const hw=Math.ceil(w/2),hh=Math.ceil(h/2);
      tile(x,y,hw,hh);if(w>hw)tile(x+hw,y,w-hw,hh);
      if(h>hh){tile(x,y+hh,hw,h-hh);if(w>hw)tile(x+hw,y+hh,w-hw,h-hh);}return;
    }
    tiles.push([x,y,w,h]);
    for(const i of [x,x+w])for(const j of [y,y+h]){mark(rows,j,i);mark(cols,i,j);}
  }
  for(let j=0;j<nr;j+=32){
    for(let i=0;i<nc;i+=32)tile(i,j,Math.min(32,nc-i),Math.min(32,nr-j));
    if(performance.now()-tick>35)await breathe();
  }
  for(const m of [rows,cols])for(const [k,s] of m)m.set(k,[...s].sort((a,b)=>a-b));
  function within(values,lo,hi){
    let a=0,b=values.length;
    while(a<b){const mid=(a+b)>>1;if(values[mid]<lo)a=mid+1;else b=mid;}
    const part=[];for(let i=a;i<values.length&&values[i]<=hi;i++)part.push(values[i]);return part;
  }
  function pair(x,y,top,base){const id=positions.length/3;positions.push(worldX(x),worldY(y),top,worldX(x),worldY(y),base);return id;}
  function corner(x,y,cx,cy){
    const p=atCorner(x,y,cx,cy);if(p.index==null)p.index=pair(x,y,p.top,p.base);return p.index;
  }
  for(const [x,y,w,h] of tiles){
    const cx=x+w/2,cy=y+h/2;
    const ring=[],edge=(points,inside)=>{for(let i=1;i<points.length;i++){
      const [ax,ay]=points[i-1],[bx,by]=points[i],a=corner(ax,ay,cx,cy),b=corner(bx,by,cx,cy);
      ring.push(a);
      if(!inside(Math.floor((ax+bx)/2),Math.floor((ay+by)/2)))indices.push(a,a+1,b+1,a,b+1,b);
    }};
    edge(within(rows.get(y),x,x+w).map(i=>[i,y]),i=>kept(i,y-1));
    edge(within(cols.get(x+w),y,y+h).map(j=>[x+w,j]),(_,j)=>kept(x+w,j));
    edge(within(rows.get(y+h),x,x+w).reverse().map(i=>[i,y+h]),i=>kept(i,y+h));
    edge(within(cols.get(x),y,y+h).reverse().map(j=>[x,j]),(_,j)=>kept(x-1,j));
    const midZ=sampleZbil(grid,worldX(cx),worldY(cy)),
      midBase=cava2CotaMdt(R.d,worldX(cx),worldY(cy));
    const fallback=k=>ring.reduce((sum,i)=>sum+positions[3*(i+k)+2],0)/ring.length;
    const hi=Math.max(midZ,midBase),lo=Math.min(midZ,midBase);
    const center=pair(cx,cy,Number.isFinite(hi)?hi:fallback(0),Number.isFinite(lo)?lo:fallback(1));
    for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];indices.push(center,a,b,center+1,b+1,a+1);}
    if(performance.now()-tick>35)await breathe();
  }
  const mesh={positions:Float64Array.from(positions),indices:Uint32Array.from(indices),closed:true};
  return {mesh,mask,volume,area:area*cells,zmin,zmax};
}

// Intersect the strings with the same cell domain used by the solid. Segment endpoints
// at cell boundaries interpolate their original Z. A deleted island leaves a real gap.
function linhasDoSolido(C,grid,mask){
  const out=[],{xll,yll,cs,nc,nr}=grid,dy=grid.csy||cs;
  for(const f of C.features){
    if(cava2EhContato(f)){out.push(f);continue;}
    const line=f.geom||[];let part=[],heights=[];
    function flush(){if(part.length>1)out.push({...f,geom:part,zg:heights});part=[];heights=[];}
    for(let k=1;k<line.length;k++){
      const a=line[k-1],b=line[k],dx=b[0]-a[0],vy=b[1]-a[1],ts=[0,1];
      function cross(v,d,o,step,limit){
        if(Math.abs(d)<1e-10)return;
        const first=Math.max(0,Math.ceil((Math.min(v,v+d)-o)/step)),last=Math.min(limit,Math.floor((Math.max(v,v+d)-o)/step));
        for(let i=first;i<=last;i++){const t=(o+i*step-v)/d;if(t>1e-8&&t<1-1e-8)ts.push(t);}
      }
      cross(a[0],dx,xll,cs,nc);cross(a[1],vy,yll,dy,nr);ts.sort((u,v)=>u-v);
      const za=f.zg?.[k-1]??a[2]??f.props.COTA,zb=f.zg?.[k]??b[2]??f.props.COTA;
      function add(t){const pt=[a[0]+dx*t,a[1]+vy*t];part.push(pt);heights.push(za+(zb-za)*t);}
      let begin=null;
      for(let n=1;n<ts.length;n++){
        if(ts[n]-ts[n-1]<1e-10)continue;
        const mid=(ts[n]+ts[n-1])/2,x=a[0]+dx*mid,y=a[1]+vy*mid;
        const keep=mask.cobre(x,y)||mask.cobre(x+1e-6,y+1e-6)||mask.cobre(x-1e-6,y-1e-6);
        if(keep){if(begin===null)begin=ts[n-1];}
        else{if(begin!==null){if(!part.length)add(begin);add(ts[n-1]);begin=null;}flush();}
      }
      if(begin!==null){if(!part.length)add(begin);add(1);}
    }
    flush();
  }
  return out;
}

async function executaCorteMdtAtual(forcar,novaRevisao,treeDestination){
  let d=desenhoAtual();if(!d)return false;
  if(d.somenteRecortada){status(d.brutaExcluida?'A Bruta deste desenho foi excluída: não há desenho para recortar de novo (o Desfazer a traz de volta).':
    'Abra o projeto de origem para alterar e recortar esta cava.',true);return false;}
  const def=typeof proj4==='function'?proj4.defs(d.crs||S.workCRS):null;
  if(!def||def.projName==='longlat'||def.units&&def.units!=='m')throw new Error('Use um CRS projetado em metros para gerar o MDT de 0,20 m.');
  salvaAtual(false);
  let R=rasterDoDesenho(d)||S.rasters.find(r=>r.id===estado.mdtTrabalhoId&&mdtValido(r));
  // A superfície gerada pela própria aba não pode ser o levantamento de origem.
  if(cava2RasterGerado(R)&&R.src.designId===d.id)
    R=S.rasters.find(r=>String(r.id)===String(R.src.sourceRasterId)&&mdtValido(r));
  if(!R||cava2RasterGerado(R)&&R.src.designId===d.id)return exigeMdt();
  d.mdtId=R.id;
  clearTimeout(estado.syncTimer);estado.syncTimer=0;
  publicaDesenho(d,designRuntime(d),true);
  const design=designRuntime(d),C=publicaCorteMdt(d,design,false,!!forcar,true);
  if(!C){d.cutMdt=false;mostraBrutaSemCorte(d);sincronizaSeletorMdtMotor(d);salvaRegistroLocal();return false;}
  const project=S.projectId,engine=d.engine,
    current=()=>S.projectId===project&&desenhoAtual()===d&&d.engine===engine;
  const grid=await GeoMineCavaTerrain.rasterize(C._cava2CutSurface,{cellSize:.2,crs:d.crs||S.workCRS,
    terrain:R.d,keepAbove:d.tipo==='pilha',isCurrent:current,graze:cava2Raspao(R.d),
    onProgress:percent=>showLoad(`Superfície de projeto recortada · 0,20 m · ${percent}%`)});
  if(!current())throw Object.assign(new Error('O projeto mudou durante o recorte.'),{name:'AbortError'});
  if(!(grid.cutVolume?.validCells>0)||!C.features.some(f=>['Interseção','Crista','Pé','Rampa','Retorno'].includes(f.props?.ELEMENTO)))
    throw Error('O recorte precisa de células do MDT e linhas do desenho na mesma área.');
  showLoad('Formando o sólido entre as interseções…');
  const cura=C._cava2CutSurface?.mask||null;
  const produto=await preparaSolidoDoRecorte(d,R,grid,C,current,cura);
  if(!current())throw Error('O desenho mudou durante o recorte.');
  // onde a interseção foi apagada as cristas, pés e rampas passam inteiros, como a superfície
  C.features=linhasDoSolido(C,grid,cura?{cobre(x,y){
    const i=Math.floor((x-grid.xll)/grid.cs),j=Math.floor((y-grid.yll)/(grid.csy||grid.cs));
    return i>=0&&j>=0&&i<grid.nc&&j<grid.nr&&Number.isFinite(grid.z[(grid.nr-1-j)*grid.nc+i]);
  }}:produto.mask);
  if(!C.features.length)throw Error('Nenhuma linha na área de interseção.');
  // A save while the grid is being calculated sees the last completed design.
  if(novaRevisao){
    d=novaRevisao();publicaDesenho(d,design,true);
    for(const f of C.features){f.props.DESIGN_ID=d.id;f.props.DESENHO=d.nome;}
  }
  const congelado=cava2CongelaCorte(d,R,C,treeDestination);
  if(!congelado?.line)throw Error('A camada de linhas do recorte não foi criada.');
  const superficie=cava2PublicaSuperficieDoCorte(d,R,grid,congelado.line);
  delete C._cava2CutSurface;
  if(congelado?.line){cava2RegistraContatos(congelado.line);conservaContatosDoRecorte(superficie,d,congelado.line);}
  if(!congelado){d.cutMdt=false;mostraBrutaSemCorte(d);sincronizaSeletorMdtMotor(d);return false;}
  d.resultadoCorte={id:congelado.id,criadoEm:new Date().toISOString(),mdtId:R.id,
    mdtNome:R.name,cota:n(d.baseZ),engine:clone(d.engine),versaoMdt:2,surfaceId:superficie.id,
    volumes:grid.cutVolume,sourceVisible:d.resultadoCorte?.sourceVisible??(R.visible!==false)};
  const aba=solIdentificaAba(d,true),regras=[{tipo:'entre',a:d.tipo==='pilha'?superficie.id:R.id,b:d.tipo==='pilha'?R.id:superficie.id}];
  const sol=solRegistra(null,{treeDestination:nodeKey('L',congelado.line.id),nome:aba.nome,origem:'cubagem',modo:'liso',modelo:{},abaCava:aba,regras,
    volume:produto.volume,zmin:produto.zmin,zmax:produto.zmax,res:grid.cs,fontes:'raster',
    dom:{x0:grid.xll,y0:grid.yll,x1:grid.xll+grid.nc*grid.cs,y1:grid.yll+grid.nr*grid.csy}});
  d.resultadoCorte.solidId=sol.id;
  Object.assign(sol,{mesh:produto.mesh,fechado:true,areaXY:produto.area});
  if(typeof solGarantaGrupo==='function')solGarantaGrupo(sol);
  d.variante='recortada';estado.outputKey=null;
  d.cutMdt=false;estado.cutHashes[d.id]=null;
  const bruta=camadaDoDesenho(d.id);
  if(cava2BrutaMantida(d,bruta)&&bruta._cava2MdtId===R.id&&bruta._cava2BaseContato===cava2BaseDoContato(d,R))
    estado.cutHashes[d.id]=hashCorteMdt(d,R,false);
  else publicaCorteMdt(d,design,true,true,false);
  confirmaSaidasRegeneradas(d);
  const temporario=camadaPreenchimentoCorteDoDesenho(d.id);if(temporario)removeCamadaGerada(temporario);
  sincronizaSeletorMdtMotor(d);renderAbas();salvaRegistroLocal();atualizaContexto();if(typeof refreshUI==='function')refreshUI();
  try{if(typeof layoutSeVisivel==='function')layoutSeVisivel();}catch(e){}
  if(S._view==='cava2'){
    const bounds=layerBounds(congelado.line);
    if(bounds.isValid())enquadraCamadaNaCava(bounds);
  }
  const ni=congelado.line.features.filter(f=>f.props?.ELEMENTO==='Interseção').length;
  status(sol.nome+' · sólido gerado · '+sol.volume.toLocaleString('pt-BR',{maximumFractionDigits:2})+' m³ · '+ni+' interseção(ões)');
  window.GeoMineSessionAutosave?.markDirty?.('recorte e sólido da cava');
  window.GeoMineWorkspaceResume?.request();
  try{if(S._view==='v3d'&&typeof v3Auto==='function')v3Auto();}catch(e){}return true;
}
function removeCorteMdt(){
  const d=desenhoAtual();if(!d)return false;
  d.variante='bruta';
  d.cutMdt=false;estado.cutHashes[d.id]=null;mostraBrutaSemCorte(d);salvaRegistroLocal();
  sincronizaCamadas(false);sincronizaSeletorMdtMotor(d);
  status(`${d.nome}: Bruta aberta; a versão Recortada permanece salva.`);return true;
}
function designRuntime(d){
  const A=api();if(!d||!A)return null;
  const ordem=k=>k===d.tipo?-1:n(String(k).split('#')[1],0);
  const blocos=Object.keys(A.objs||{}).filter(k=>k===d.tipo||k.startsWith(d.tipo+'#'))
    .sort((a,b)=>ordem(a)-ordem(b)).map(k=>A.objs[k]?.design).filter(Boolean);
  if(!blocos.length)return null;if(blocos.length===1)return blocos[0];
  return {aneis:blocos.flatMap(x=>x.aneis||[]),corredores:blocos.flatMap(x=>x.corredores||[]),
    avisos:blocos.flatMap(x=>x.avisos||[]),nBancos:blocos.reduce((s,x)=>s+n(x.nBancos),0),
    areaBase:n(blocos[0]?.areaBase),areaFinal:n(blocos.at(-1)?.areaFinal),
    vol:blocos.reduce((s,x)=>s+n(x.vol),0),rampaDesenv:blocos.reduce((s,x)=>s+n(x.rampaDesenv),0)};
}
function salvaAtual(publicar){
  const d=desenhoAtual();if(!d||!estado.ready)return d;
  if(d.somenteRecortada||d.variante==='recortada')return d;
  const l=camadaDoDesenho(d.id),motor=leEstadoMotor(),ref=l&&cava2BrutasCarregadas.get(l);
  if(!ref||ref.motor!==cava2TextoReceita(motor)){
    d.engine=motor;
    if(ref)cava2BrutasCarregadas.delete(l);
  }
  d.baseZ=n(document.getElementById('cava2BaseZ')?.value,estado.baseZ);
  d.crs=estado.crs||d.crs||S.workCRS;d.fonte=clone(estado.fonte)||d.fonte||null;
  if(publicar)publicaDesenho(d,designRuntime(d),true);
  salvaRegistroLocal();
  return d;
}
function sincronizaCamadas(manual){
  clearTimeout(estado.syncTimer);estado.syncTimer=0;
  const A=api(),d=desenhoAtual();
  if(!A||!d){if(manual)status('A área 2D ainda está carregando.',true);return false;}
  salvaAtual(false);const R=rasterDoDesenho(d);
  if(R)normalizaCotaDesenho(d,R);
  const design=designRuntime(d),L=publicaDesenho(d,design,true),
    C=R?publicaCorteMdt(d,design,true,false,!!d.cutMdt):null;
  if(manual)reconstroiCamadasAusentes();if(typeof refreshUI==='function')refreshUI();
  try{if(typeof layoutSeVisivel==='function')layoutSeVisivel();}catch(e){}
  try{if(S._view==='v3d'&&typeof v3Auto==='function')v3Auto();}catch(e){}
  const total=L?.features?.length||0,ni=C?.features?.filter(f=>f.props?.ELEMENTO==='Interseção').length||0;
  atualizaContexto();salvaRegistroLocal();sincronizaSeletorMdtMotor(d);
  status(total?`${d.nome}: ${total} string(s) 3D · ${ni} interseção(ões) dinâmica(s)${d.cutMdt?' · corte final ativo':''}.`:
    `${d.nome}: desenhe um limite fechado para criar a camada.`,manual&&!total);return true;
}
function agendarSincronizacao(){
  clearTimeout(estado.syncTimer);estado.syncTimer=setTimeout(()=>{
    try{sincronizaCamadas(false);}catch(e){console.error('Publicação Área 2D',e);status(`Falha ao publicar a camada: ${e.message||e}`,true);}
  },80);
}

function leEstadoMotor(){
  const A=api();
  try{if(A&&typeof A.estadoAtual==='function')return A.estadoAtual();}catch(e){}
  try{return JSON.parse(estado.frame.contentWindow.localStorage.getItem(STORAGE_KEY)||'null');}catch(e){return null;}
}
function dadosRegistro(){
  return {version:2,activeId:estado.desenhoId,seq:estado.seq,nomeSeq:clone(estado.nomeSeq),recorteSeq:clone(estado.recorteSeq),painelFechado:estado.painelFechado,
    mdtTrabalhoId:estado.mdtTrabalhoId||null,mostrarGrade:estado.mostrarGrade!==false,fundoMapa:estado.fundoMapa,designs:clone(estado.desenhos)};
}
function salvaRegistroLocal(){
  try{localStorage.setItem(REGISTRY_KEY,JSON.stringify(dadosRegistro()));return true;}catch(e){return false;}
}
function leRegistroLocal(){
  try{return JSON.parse(localStorage.getItem(REGISTRY_KEY)||'null');}catch(e){return null;}
}
function carregaMotor(d){
  const A=api(),D=doc2D();if(!A||!D||!d)return false;
  const e=d.engine;estado.restaurando=true;
  try{
    A.usaHistoricoDoDesenho(d);
    estado.baseZ=n(d.baseZ);estado.crs=d.crs||S.workCRS;estado.fonte=clone(d.fonte)||null;
    if(typeof A.limpaCadeia==='function')A.limpaCadeia(e?.s??e?.sec);
    if(!e){
      if(typeof A.saneiaPainel==='function')A.saneiaPainel();
      A.blocoAtivo=d.tipo;
      try{estado.frame.contentWindow.localStorage.removeItem(STORAGE_KEY);}catch(x){}
    }else if(typeof A.aplicaEstado==='function'&&(typeof e==='string'||e?.bl||e?.c||e?.p)){
      A.aplicaEstado(typeof e==='string'?e:JSON.stringify(e));
    }else{
      /* Compatibilidade com os instantâneos do motor anterior. */
      A.objs.cava.base=clone(e.bases?.cava)||null;A.objs.pilha.base=clone(e.bases?.pilha)||null;
      A.objs.cava.anc=clone(e.ancs?.cava)||null;A.objs.pilha.anc=clone(e.ancs?.pilha)||null;
      A.objs.cava.bermas=clone(e.ovs?.cava)||{};A.objs.pilha.bermas=clone(e.ovs?.pilha)||{};
      IDS_VALORES.forEach(id=>{if(D.getElementById(id)&&e.vals?.[id]!=null)D.getElementById(id).value=e.vals[id];});
      for(const id of ['cava_rampa_raio','pilha_rampa_raio'])if(D.getElementById(id)&&e.vals?.[id]==null)D.getElementById(id).value=20;
      if(e.chks){D.getElementById('cava_rampa_on').checked=!!e.chks.c;D.getElementById('pilha_rampa_on').checked=!!e.chks.p;}
      if(e.dirs){D.getElementById('cava_rampa_dir').value=e.dirs.c||'ah';D.getElementById('pilha_rampa_dir').value=e.dirs.p||'ah';}
      A.blocoAtivo=d.tipo;
    }
    atualizaCampos(d);A.regen();
  }finally{estado.restaurando=false;}
  return true;
}
/* A vista (zoom e posição) que está na tela da Cava, quando há uma para conservar: com a área 2D
   fora da tela o motor ainda não tem enquadramento que valha a pena guardar. */
function vistaDaCava(){
  const A=api(),cv=doc2D()?.getElementById('cv');
  if(!A||typeof A.getView!=='function'||typeof A.setView!=='function'||!cv?.clientWidth||!cv.clientHeight)return null;
  const v=A.getView();
  return v&&v.escala>0&&[v.escala,v.ox,v.oy].every(Number.isFinite)?{escala:v.escala,ox:v.ox,oy:v.oy}:null;
}
/* O desenho ativo tem linhas e nenhuma delas alcança a área visível? */
function desenhoForaDaVista(){
  const A=api(),cv=doc2D()?.getElementById('cv');
  if(!A||typeof A.worldToScreen!=='function'||!cv?.clientWidth||!cv.clientHeight)return false;
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
  for(const o of Object.values(A.objs||{})){
    const aneis=o?.design?.aneis?.length?o.design.aneis.map(a=>a.P):[o?.base];
    for(const P of aneis)for(const q of P||[]){
      const [x,y]=A.worldToScreen(q.x,q.y);
      if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
    }
  }
  return x0<=x1&&(x1<0||x0>cv.clientWidth||y1<0||y0>cv.clientHeight);
}
function aplicaDesenho(d,publicar,vista){
  if(!d)return false;atualizaCampos(d);if(!carregaMotor(d))return false;
  if(publicar)publicaDesenho(d,designRuntime(d),false);
  const zSalvo=d.baseZ;
  atualizaContexto();configuraMdtNoMotor();
  const L=camadaDoDesenho(d.id),R=rasterDoDesenho(d);
  if(L&&cava2PreviasSalvas.has(L)){
    if(R&&d.baseZ===zSalvo&&cava2PreviasSalvas.get(L)===hashCorteMdt(d,R,false))
      estado.cutHashes[d.id]=hashCorteMdt(d,R,false);
    cava2PreviasSalvas.delete(L);
  }
  cava2RegistraMotorDaBruta(d);
  if(d.mdtId&&d.engine&&d.variante!=='recortada')agendarSincronizacao();
  // Com uma vista a conservar (troca de aba), ela volta como estava; sem ela, o desenho é enquadrado.
  if(vista){try{api().setView({...vista,vistaManual:true});agendaFundoCava();}catch(e){}}
  else try{doc2D()?.getElementById('b_ajustar')?.click();}catch(e){}
  return true;
}
function reconstroiCamadasAusentes(){
  const ativoId=estado.desenhoId,ativo=desenhoAtual();
  for(const d of estado.desenhos){
    const faltaBruta=!camadaDoDesenho(d.id),faltaIntersecao=!!d.mdtId&&!camadaCorteDoDesenho(d.id);
    if((!faltaBruta&&!faltaIntersecao)||!d.engine)continue;
    carregaMotor(d);const design=designRuntime(d);if(faltaBruta)publicaDesenho(d,design,true);
    if(d.mdtId)publicaCorteMdt(d,design,true,true,!!d.cutMdt);
  }
  estado.desenhoId=ativoId;if(ativo)carregaMotor(ativo);configuraMdtNoMotor();
}
function snapshot(){
  if(!estado.ready&&estado.projetoPendente!==undefined){
    for(const d of estado.projetoPendente?.designs||[])cava2ReconciliaContatosDoDesenho(d);
    return clone(estado.projetoPendente);
  }
  /* FOTOGRAFAR NÃO É EDITAR (21/12/2026, "O comando abrir no iPad nao esta abrindo nada"). A fotografia do
     projeto republica o desenho atual, e o redesenho da camada contava como edição: a cópia de retomada, que
     fotografa o projeto, via o projeto "mudar", recomeçava e fotografava de novo, sem parar; e o Abrir do
     Google Drive, que desiste quando o projeto muda durante a escolha do arquivo, nunca abria nada. Aqui a
     republicação só conta como edição se a camada publicada saiu diferente da que estava. */
  const sessao=window.GeoMineSessionAutosave?.state,d0=desenhoAtual(),
    assina=()=>{try{const L=d0&&camadaDoDesenho(d0.id);return L?L.id+'|'+JSON.stringify(L.features):'';}catch(_){return null;}};
  const antes=sessao?assina():null;
  if(sessao)sessao.suspend++;
  try{salvaAtual(true);cava2ReconciliaInativos();for(const d of estado.desenhos)cava2ReconciliaContatosDoDesenho(d);}
  finally{if(sessao)sessao.suspend=Math.max(0,sessao.suspend-1);}
  if(sessao&&antes!==null){const depois=assina();if(depois!==null&&depois!==antes)window.GeoMineSessionAutosave.markDirty('desenho da cava publicado');}
  return dadosRegistro();
}
function migraEstado(st){
  if(st?.version===2&&Array.isArray(st.designs))return clone(st);
  if(!st&&typeof S!=='undefined'){
    const layers=(S.layers||[]).filter(L=>L._cava2DesignId);
    if(layers.length){
      const designs=layers.map(L=>({id:L._cava2DesignId,
        nome:String(L.name||'Desenho 2D').replace(/^(Cava|DCE)\s+—\s+/i,''),
        tipo:L._cava2Kind==='pilha'?'pilha':'cava',engine:clone(L._cava2Engine)||null,
        baseZ:0,crs:L.crs||S.workCRS,fonte:null,criadoEm:new Date().toISOString()}));
      return {version:2,activeId:designs[0].id,seq:estado.seq,painelFechado:true,designs};
    }
  }
  const designs=[],e=clone(st?.engine)||null;
  if(e?.bases?.cava)designs.push({...novoRegistro('cava','Cava 1'),engine:clone(e),baseZ:n(st?.baseZ),crs:st?.crs||S.workCRS,fonte:clone(st?.fonte)||null});
  if(e?.bases?.pilha)designs.push({...novoRegistro('pilha','DCE 1'),engine:clone(e),baseZ:n(st?.baseZ),crs:st?.crs||S.workCRS,fonte:clone(st?.fonte)||null});
  if(!designs.length)designs.push(novoRegistro('cava','Cava 1'));
  return {version:2,activeId:designs[0].id,seq:estado.seq,painelFechado:true,designs};
}
function migraCamadasAntigas(){
  for(const L of S.layers){
    if(L._cava2DesignId||!L._cava2Target)continue;
    const d=estado.desenhos.find(x=>x.tipo===L._cava2Target&&!camadaDoDesenho(x.id));
    if(d){L._cava2DesignId=d.id;L._cava2Kind=d.tipo;L.name=nomeCamada(d);estiloCamada(L,L.features||[]);}
  }
}
// Restore the index from the authored Bruta layer. A clipped line or raster
// cannot supply an editable ramp or the original bench geometry.
function registrosComBrutas(st){
  const raw=(S.layers||[]).filter(l=>l._cava2DesignId&&l.gtype==='line'&&!l._cava2CutSnapshotOf);
  if(!raw.length&&!st?.designs?.length)return st;
  if(st&&!Array.isArray(st.designs))return st;
  const designs=(st?.designs||[]).map(d=>({...d}));
  const byId=new Map(designs.map(d=>[d.id,d]));
  function receitaSalva(valor){
    try{return typeof valor==='string'?JSON.parse(valor):valor;}catch{return null;}
  }
  function contemLimite(e,tipo){
    if(!e)return false;
    return Object.entries(e.bl||{}).some(([k,v])=>(k===tipo||k.startsWith(tipo+'#'))&&v?.b?.length>=3)||
      (e.bases?.[tipo]?.length||e[tipo==='pilha'?'p':'c']?.b?.length||0)>=3;
  }
  for(const l of raw){
    const tipo=l._cava2Kind==='pilha'?'pilha':'cava',id=l._cava2DesignId;
    const receita=receitaSalva(l._cava2Engine);
    if(!contemLimite(receita,tipo))continue;
    let d=byId.get(id);
    if(!d){
      const linha=(S.layers||[]).find(o=>o._cava2CutSnapshotOf===id&&o._cava2SnapshotRole==='line');
      const grupo=cava2GrupoPorId(l.groupId),contato=receitaSalva(l._cava2BaseContato);
      const nome=l.features?.find(f=>f.props?.DESENHO)?.props.DESENHO||l.name.replace(/\s*—\s*Bruta$/i,'');
      const limite=l.features?.find(f=>f.props?.ELEMENTO==='Limite exterior');
      const zRel=receita.bl?.[tipo]?.z;
      // Both the contact signature and the frozen strings store absolute survey levels.
      const baseZ=contato?.[2]??linha?._cava2CutZ??(limite&&Number.isFinite(zRel)?Number(limite.props.COTA)-zRel:undefined);
      if(!Number.isFinite(baseZ))continue;
      d={id,nome,tipo,baseZ,crs:l.crs||S.workCRS,mdtId:l._cava2MdtId??linha?._cava2MdtId??null,
        variante:'bruta',engine:l._cava2Engine,intersecaoRevista:true,brutaPublicadaRecuperada:true,
        grupos:{feito:{line:1},...(grupo?.name===nome+' — Bruta'?{bruta:grupo.id,raiz:grupo.parentId}:{}),
          ...(linha&&cava2GrupoPorId(linha.groupId)?.name===nome+' — Recortada'?{recortada:linha.groupId}:{})}};
      designs.push(d);byId.set(id,d);
    }else if(!contemLimite(receitaSalva(d.engine),tipo)&&l.features?.length){
      d.engine=l._cava2Engine;
    }
    if(d.somenteRecortada)d.somenteRecortada=false;
  }
  for(const d of designs){
    // A deliberately cleared design has its own saved (empty) engine state.
    if(!d.somenteRecortada&&!d.engine&&contemLimite(receitaSalva(d.resultadoCorte?.engine),d.tipo))
      d.engine=d.resultadoCorte.engine;
  }
  if(!st&&!designs.length)return st;
  return {...st,version:2,activeId:st?.activeId??designs[0]?.id,designs};
}
function desenhoBrutoDoGrupo(g){
  if(!g)return null;
  return registrosDeRecorte().find(d=>!d.somenteRecortada&&[d.grupos?.bruta,d.grupos?.recortada]
    .some(id=>id!=null&&String(id)===String(g.id)))||null;
}
function abreBrutaNaCava(id){
  if(estado.busyCut)return false;
  const project=S.projectId;
  if(!registrosDeRecorte().some(d=>d.id===id&&!d.somenteRecortada))return false;
  switchView('cava2');
  const abrir=()=>{
    if(project!==S.projectId||S._view!=='cava2'||estado.busyCut)return;
    const d=estado.desenhos.find(v=>v.id===id);
    if(!d||d.somenteRecortada)return;
    trocaDesenho(id,'bruta');
    const l=camadaDoDesenho(id);
    if(l){
      const grupo=cava2GrupoPorId(l.groupId);
      treeSetDisplayVisibility({t:'L',id:l.id,o:l},true);
      if(grupo&&grupo.id===d.grupos?.bruta)grupo.collapsed=false;
      S.activeId=l.id;S.selRaster=null;
    }
    estado.outputKey=null;atualizaContexto();renderAbas();refreshUI();
  };
  if(estado.ready)abrir();else estado.frame.addEventListener('load',abrir,{once:true});
  return true;
}

function aplicaEstadoProjeto(st){
  st=registrosComBrutas(st);
  /* projeto gravado antes de 28/11/2026: as camadas de preenchimento saem já na abertura,
     sem esperar a aba Cava ser carregada */
  let migrou=false;
  for(const C of [...(S.layers||[])]){
    if(!C._cava2CutOf||C._cava2CutSnapshotOf)continue;
    const d=st?.designs?.find(q=>q.id===C._cava2CutOf);
    if(cava2MigraIntersecao(camadaDoDesenho(C._cava2CutOf),C,d))migrou=true;
  }
  for(const L of S.layers||[])if((L._cava2DesignId||L._cava2CutSnapshotOf)&&L.gtype==='line'&&!cava2Contatos.has(L)&&cava2ContatosComChave(L))cava2RegistraContatos(L);
  const retirou=cava2RetiraPreenchimentos(),pretas=cava2LinhasPretas();   // idem: linhas da Cava/DCE em preto já no 2D
  if((retirou||pretas||migrou)&&typeof refreshUI==='function')setTimeout(()=>{try{refreshUI();}catch(_){}} ,0);
  if(!estado.ready){
    estado.projetoPendente=clone(st);
    for(const d of estado.projetoPendente?.designs||[])if(migraSaidasRecortadasAusentes(d))migrou=true;
    if(migrou&&typeof refreshUI==='function')refreshUI();
    return false;
  }
  estado.outputKey=null;
  estado.fundoMapa=nomeFundoCavaValido(st?.fundoMapa)?st.fundoMapa:null;fundoCavaKey='';fundoCavaOrtoState=[];
  atualizaOpcoesFundoCava();
  estado.frame?.contentWindow?.GeoMineCavaBasemap?.setTiles([],fundoCava());
  estado.mostrarGrade=st?.mostrarGrade!==false;api()?.setGridVisible?.(estado.mostrarGrade);
  estado.projetoPendente=undefined;const m=migraEstado(st);
  estado.nomeSeq={cava:n(m?.nomeSeq?.cava),pilha:n(m?.nomeSeq?.pilha)};
  estado.recorteSeq=clone(m?.recorteSeq)||{};
  estado.mdtTrabalhoId=m?.mdtTrabalhoId??m?.designs?.find(q=>q?.mdtId)?.mdtId??null;
  const usados=new Set();
  estado.desenhos=(m.designs||[]).map(d=>{
    const tipo=d.tipo==='pilha'?'pilha':'cava',id=d.id||novoId(),base=String(d.nome||proximoNome(tipo)).trim()||tipoNome(tipo);
    let nome=base,i=2;while(usados.has(nome.toLowerCase()))nome=`${base} ${i++}`;usados.add(nome.toLowerCase());
    return {...d,id,nome,tipo,baseZ:n(d.baseZ),crs:d.crs||S.workCRS,
      mdtId:d.mdtId??estado.mdtTrabalhoId??null,cutMdt:!!d.cutMdt,
      variante:d.variante==='recortada'&&d.resultadoCorte?'recortada':'bruta'};
  });
  // Projetos antigos podem guardar a receita do corte sem seus produtos.
  // Isso não autoriza ocultar o MDT de origem nem bloquear o editor na Recortada.
  for(const d of estado.desenhos){
    cava2RevisaMarcaDeIntersecao(d);
    migraSaidasRecortadasAusentes(d);
    if(d.variante==='recortada'&&!resultadoCavaDisponivel(d))d.variante='bruta';
  }
  estado.seq=Math.max(n(m.seq),estado.seq);estado.painelFechado=m.painelFechado!==false;
  estado.desenhoId=estado.desenhos.some(d=>d.id===m.activeId)?m.activeId:estado.desenhos[0]?.id||null;
  migraCamadasAntigas();
  for(const d of estado.desenhos){const L=camadaDoDesenho(d.id);if(!d.engine&&L?._cava2Engine)d.engine=clone(L._cava2Engine);}
  cava2RegistraBaseDasCamadas();
  estado.cutHashes={};
  for(const d of estado.desenhos){
    cava2AgrupaCamadas(d);
    const L=camadaDoDesenho(d.id),R=rasterDoDesenho(d);
    if(R&&L?._cava2MdtId===R.id&&L._cava2Engine===d.engine&&L._cava2BaseContato===cava2BaseDoContato(d,R))
      cava2PreviasSalvas.set(L,hashCorteMdt(d,R,false));
  }
  aplicaPainel();if(desenhoAtual())aplicaDesenho(desenhoAtual(),false);else limpaMotorSemDesenho();reconstroiCamadasAusentes();
  renderAbas();atualizaContexto();salvaRegistroLocal();if(typeof refreshUI==='function')refreshUI();return true;
}

/* Publicação cartográfica do motor Cava2.
   O mesmo conjunto de estilos alimenta o Mapa 2D, a legenda e o Layout. */
function cava2BlocosDoDesign(design){
  if(Array.isArray(design?._blocos)&&design._blocos.length)return design._blocos;
  return design?[{key:'',index:0,z0:0,base:null,design}]:[];
}
function cava2Props(meta,extra){
  return {DESENHO:meta?.nome||'Desenho 2D',DESIGN_ID:meta?.id||'',
    PROJETO:tipoNome(meta?.tipo),ORIGEM:'Área 2D · Cava2',...(extra||{})};
}
function cava2NomeBloco(meta,indice){
  const raiz=meta?.tipo==='pilha'?'DCE':'CAVA';
  return indice>0?`${raiz} ${indice+1}`:raiz;
}
function cava2GeomFechada(P){
  const g=limpaPontos(P);return g.length>=3?fechaAnel(g):[];
}
function cava2MetaCorredor(c,corredores,i){
  const retorno=!!c?.gancho,banco=retorno?null:(c?.bancoOriginalRampa??(corredores||[]).slice(0,i+1).filter(q=>!q?.gancho).length);
  return {retorno,banco,elemento:retorno?'Retorno':'Rampa',
    classe:retorno?'rb31-retorno':'rb31-rampa'};
}

/* Produto analítico fechado, reservado ao cálculo Área 2D × MDT. A versão
   anterior entregava ao algoritmo os pedaços abertos pelas rampas; cada pedaço
   era então fechado por uma corda artificial e a curva de interseção podia
   desaparecer. Aqui cada crista/pé chega como o anel original completo. */
function feicoesFechadasParaIntersecao(design,baseZ,meta){
  if(!design)return [];
  const out=[];let fid=1;
  (design.aneis||[]).forEach((a,i)=>{
    const geom=cava2GeomFechada(a.P);if(geom.length<4)return;
    const z=n(baseZ)+n(a.z),elemento=classe(a.tp);
    out.push({geom,multi:false,zg:geom.map(()=>z),props:{FID:fid++,...cava2Props(meta,{
      ELEMENTO:elemento,COTA:z,ORDEM:(i+1)*100,BANCO:Math.floor(i/2)+1,
      TIPO:`${elemento} banco ${Math.floor(i/2)+1}`,
      CLASSE:elemento==='Crista'?'rb31-crista':'rb31-pe'})}});
  });
  const corredores=design.corredores||[];
  corredores.forEach((c,i)=>{
    const cm=cava2MetaCorredor(c,corredores,i);
    [['borda1','Borda esquerda'],['centro','Eixo'],['borda2','Borda direita']].forEach(([chave,papel],j)=>{
      const P=c[chave]||[],geom=limpaPontos(P);if(geom.length<2)return;
      const zg=P.map(p=>n(baseZ)+n(p.z));
      out.push({geom,multi:false,zg,props:{FID:fid++,...cava2Props(meta,{ELEMENTO:cm.elemento,
        COTA:zg[0],ORDEM:i*3+j+1,BANCO:cm.banco,TIPO:cm.retorno?'Retorno da rampa':`Rampa banco ${cm.banco}`,
        CLASSE:cm.classe,ORIGEM:`Área 2D · Cava2 · ${papel}`})}});
    });
  });
  for(const t of cava2ArestasDeRampa(design)){
    const zg=t.P.map(p=>n(baseZ)+n(p.z));
    out.push({geom:t.P.map(p=>[p.x,p.y]),multi:false,zg,props:{FID:fid++,...cava2Props(meta,{ELEMENTO:'Rampa',
      COTA:zg[0],ORDEM:50000+t.trecho*2+(t.ponta==='fim'?1:0),BANCO:t.banco,TIPO:`Rampa banco ${t.banco}`,
      CLASSE:'rb31-rampa',ORIGEM:`Área 2D · Cava2 · ${t.ponta==='fim'?'Fim':'Início'} do trecho`})}});
  }
  return out;
}

/* Arestas transversais da rampa (print de 23/11/2026, desenho recortado: "ainda saindo sem
   essa aresta"). Cada trecho de rampa é uma faixa inclinada entre duas bermas; nas duas pontas
   há uma quebra de inclinação. A ponta em que o trecho CHEGA numa berma coincide com a crista
   (ou o pé) daquele nível, e o anel fechado já a desenha no corte. A ponta em que o trecho SAI
   da berma — o patamar entre um trecho e o seguinte — não é borda de anel nenhum e o desenho
   recortado saía sem ela: a rampa parecia começar no meio da berma, sem aresta.
   Devolve só as pontas que nenhum anel cobre: [{P:[b1,b2], trecho, banco, ponta}].
   O gancho (retorno plano) não tem quebra de inclinação e fica de fora. */
function cava2ArestasDeRampa(design){
  const out=[],corredores=design?.corredores||[],aneis=(design?.aneis||[]).filter(a=>(a.P||[]).length>=3);
  const distSeg=(q,a,b)=>{const vx=b.x-a.x,vy=b.y-a.y,L2=vx*vx+vy*vy,
    t=L2>0?Math.max(0,Math.min(1,((q.x-a.x)*vx+(q.y-a.y)*vy)/L2)):0;return Math.hypot(q.x-a.x-vx*t,q.y-a.y-vy*t);};
  const noAnel=(q,z)=>aneis.some(a=>{
    if(Math.abs(n(a.z)-z)>.05)return false;
    for(let k=0,m=a.P.length;k<m;k++)if(distSeg(q,a.P[k],a.P[(k+1)%m])<=.3)return true;
    return false;});
  // As duas travessas terminais pertencem à pista, inclusive quando uma
  // bancada da mesma cota passa ali. Cada bloco tem seu próprio ponto R.
  const extremos={inicio:new Set(),fim:new Set()},ultimoPorBloco=new Map();
  for(const c of corredores){
    if(!c || c.gancho || !(c.borda1?.length>=2 && c.borda2?.length>=2))continue;
    const k=JSON.stringify([c._bloco||'',c.idPartida||0]),anterior=ultimoPorBloco.get(k);
    if(!anterior || c.aposTrechoApagado){
      extremos.inicio.add(c);
      if(anterior)extremos.fim.add(anterior);
    }
    ultimoPorBloco.set(k,c);
  }
  for(const c of ultimoPorBloco.values())extremos.fim.add(c);
  corredores.forEach((c,i)=>{
    if(c?.gancho)return;
    const b1=c.borda1||[],b2=c.borda2||[];if(b1.length<2||b2.length<2)return;
    const banco=cava2MetaCorredor(c,corredores,i).banco;
    for(const [ponta,a,b] of [['inicio',b1[0],b2[0]],['fim',b1.at(-1),b2.at(-1)]]){
      if(![a,b].every(q=>q&&Number.isFinite(+q.x)&&Number.isFinite(+q.y)))continue;
      if(Math.hypot(b.x-a.x,b.y-a.y)<(extremos[ponta].has(c)?1e-6:.5))continue;                       /* trecho que afina até fechar */
      const z=(n(a.z)+n(b.z))/2,em=t=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
      if(!extremos[ponta].has(c) && [.15,.5,.85].every(t=>noAnel(em(t),z)))continue;              /* a crista ou o pé já passa aqui */
      out.push({P:[{x:+a.x,y:+a.y,z:n(a.z)},{x:+b.x,y:+b.y,z:n(b.z)}],trecho:i,banco,ponta});
    }
  });
  return out;
}

/* Linhas cartográficas: as MESMAS linhas que a aba Cava desenha — anéis, rampa e, por último, o
   limite exterior preto sobre todas as demais.
   29/11/2026 (print IMG_0312, "linhas não aparecem — somente no modo 2D; no modo Cava elas
   aparecem"): até aqui cada crista e cada pé chegava ao 2D cortado onde passava por dentro de um
   trecho de rampa, e da rampa só vinham as duas bordas e o eixo. A aba Cava traça o anel inteiro
   e o contorno fechado de cada trecho; no 2D faltavam os pedaços do anel dentro da pista e as
   travessas do começo e do fim de cada trecho (a rampa parecia começar no ar, no meio da berma).
   Agora: o anel sai inteiro e fechado (só o de fora de cada bloco é aberto na boca da entrada
   externa, exatamente como na aba Cava), e cada trecho ganha as travessas que nenhum anel já
   desenha (cava2ArestasDeRampa — as mesmas da camada Recortada). */
function feicoesCartograficasDoDesign(design,baseZ,meta){
  if(!design)return [];
  meta=meta||{};const out=[];let fid=1;
  const corredores=design.corredores||[],A=api(),
    blocos=new Map(cava2BlocosDoDesign(design).map(q=>[q.key||'',q.design])),
    rotulados=new Set(),chaveDoTrecho=[];
  /* _cava2Key identifica a MESMA linha entre uma publicação e outra (ver
     "feições apagadas pelo usuário", adiante). Os anéis são contados de FORA
     para dentro dentro do seu bloco, como o motor faz com as bermas editadas:
     mudar o número de bancadas acrescenta ou tira anéis no lado de dentro e a
     chave continua apontando para a mesma crista ou pé. */
  const aneisPorBloco=new Map(),aneisVistos=new Map(),rampasVistas=new Map();
  (design.aneis||[]).forEach(a=>{const b=a?._bloco||'';aneisPorBloco.set(b,(aneisPorBloco.get(b)||0)+1);});
  (design.aneis||[]).forEach((a,i)=>{
    const bloco=a._bloco||'',posicao=aneisVistos.get(bloco)||0,deFora=aneisPorBloco.get(bloco)-1-posicao;
    aneisVistos.set(bloco,posicao+1);
    // só o anel de fora do bloco é aberto, e só na boca da entrada externa — como na aba Cava
    const dB=blocos.get(bloco)||design,
      entrada=deFora===0&&dB?.contornoExterior?(dB.corredores||[]).find(c=>c?.entradaExterna):null,
      abertura=A?.partesDaBancada?.(a),
      recorte=abertura?{partes:abertura,cortado:true}:entrada?.poly?.length>=3&&A&&typeof A.recortaLinhaForaRampas==='function'
        ?A.recortaLinhaForaRampas(a.P,[entrada.poly]):null,
      cortado=!!recorte?.cortado;
    (cortado?recorte.partes:[a.P]).forEach((parte,j)=>{
      let geom=limpaPontos(parte);if(!cortado)geom=fechaAnel(geom);
      if(geom.length<(cortado?2:4))return;
      const z=n(baseZ)+n(a.z),elemento=classe(a.tp),ordem=(i+1)*100+j,
        deveRotular=(a.tp==='crista'||i===0)&&!rotulados.has(i);
      if(deveRotular)rotulados.add(i);
      out.push({geom,multi:false,zg:geom.map(()=>z),_cava2Key:`L|anel|${bloco}|${deFora}|${j}`,props:{FID:fid++,...cava2Props(meta,{
        ELEMENTO:elemento,COTA:z,ROTULO:deveRotular?formataCota(z):'',ORDEM:ordem,
        BANCO:Math.floor(i/2)+1,CLASSE:elemento==='Crista'?'rb31-crista':'rb31-pe'})}});
    });
  });
  corredores.forEach((c,i)=>{
    const cm=cava2MetaCorredor(c,corredores,i),bloco=c._bloco||'',trecho=c.ordemOriginalRampa??(rampasVistas.get(bloco)||0);
    if(!c.idPartida)rampasVistas.set(bloco,trecho+1);
    chaveDoTrecho[i]=c.idPartida?`${bloco}|R${c.idPartida}.${trecho}`:`${bloco}|${trecho}`;
    [['borda1','Borda esquerda'],['centro','Eixo'],['borda2','Borda direita']].forEach(([chave,papel],j)=>{
      const P=c[chave]||[],geom=limpaPontos(P);if(geom.length<2)return;
      const zg=P.map(p=>n(baseZ)+n(p.z)),grad=n(c.gradEfetivo??design.gradEfetivo,NaN);
      out.push({geom,multi:false,zg,_cava2Key:`L|rampa|${chaveDoTrecho[i]}|${chave}`,props:{FID:fid++,...cava2Props(meta,{ELEMENTO:cm.elemento,
        COTA:zg[0],ROTULO:papel==='Eixo'&&!cm.retorno&&(c.idPartida?trecho===0:cm.banco===1)?`R${c.idPartida||c.numeroRampa||''}${Number.isFinite(grad)?` · ${formataCota(grad)}%`:''}`:'',
        ORDEM:i*3+j+1,BANCO:cm.banco,CLASSE:cm.classe,ORIGEM:`Área 2D · Cava2 · ${papel}`})}});
    });
  });
  // travessas do começo e do fim de cada trecho (as que nenhum anel já desenha)
  for(const t of cava2ArestasDeRampa(design)){
    const zg=t.P.map(p=>n(baseZ)+n(p.z)),fim=t.ponta==='fim';
    out.push({geom:t.P.map(p=>[p.x,p.y]),multi:false,zg,_cava2Key:`L|rampa|${chaveDoTrecho[t.trecho]??`|${t.trecho}`}|${fim?'fim':'inicio'}`,
      props:{FID:fid++,...cava2Props(meta,{ELEMENTO:'Rampa',COTA:zg[0],ROTULO:'',ORDEM:50000+t.trecho*2+(fim?1:0),
        BANCO:t.banco,CLASSE:'rb31-rampa',ORIGEM:`Área 2D · Cava2 · ${fim?'Fim':'Início'} do trecho`})}});
  }
  (design.limites||[]).forEach((lim,i)=>{
    if(lim.solto)return; // O anel deste bloco já é publicado na categoria Pé ou Crista.
    const aberta=lim.aberta===true,P=lim.P||[],geom=aberta?limpaPontos(P):cava2GeomFechada(P);
    if(geom.length<(aberta?2:4))return;
    // As partes da união já carregam o deslocamento do bloco em cada Z.
    // Não fechar a parte nem ligar alturas diferentes por uma corda artificial.
    const zg=aberta?P.map(p=>n(baseZ)+n(p.z,lim.z0)):geom.map(()=>n(baseZ)+n(lim.z0));
    out.push({geom,multi:false,zg,_cava2Key:`L|limite|${i}`,props:{FID:fid++,...cava2Props(meta,{
      ELEMENTO:'Limite exterior',COTA:zg[0],ROTULO:'',ORDEM:900000+i,BANCO:null,
      CLASSE:'rb31-limite',ORIGEM:'Área 2D · Cava2 · limite exterior'})}});
  });
  return out;
}
/* FEIÇÕES APAGADAS ANTES DE O ANEL SAIR INTEIRO (29/11/2026). Até aqui um anel cortado pelas rampas
   chegava ao 2D em pedaços (chaves L|anel|bloco|n|0, |1, |2…) e a pessoa podia ter apagado só um
   deles. Agora o anel é uma feição só, com a chave do antigo pedaço 0. Sem cuidado, quem apagou o
   pedaço 0 e deixou os outros veria o anel inteiro sumir. Na primeira publicação de cada desenho
   depois da mudança o registro é convertido: o anel continua apagado só se TODOS os pedaços que
   ele tinha estavam apagados; se sobrava algum, o anel volta inteiro (nada do que estava à vista
   some — a pessoa apaga de novo se quiser). Devolve true se o registro mudou. */
function cava2ConverteApagadasDeAnel(d,design){
  if(!d||d.aneisInteiros)return false;
  d.aneisInteiros=true;
  if(!Array.isArray(d.apagadas)||!d.apagadas.some(k=>String(k).startsWith('L|anel|')))return false;
  const A=api();if(!A||typeof A.recortaLinhaForaRampas!=='function')return false;
  const rampPolys=(design?.corredores||[]).filter(c=>!c?.gancho).map(c=>c.poly).filter(P=>Array.isArray(P)&&P.length>=3),
    apagadas=new Set(d.apagadas),porBloco=new Map(),vistos=new Map();let mudou=false;
  (design?.aneis||[]).forEach(a=>{const b=a?._bloco||'';porBloco.set(b,(porBloco.get(b)||0)+1);});
  (design?.aneis||[]).forEach(a=>{
    const bloco=a._bloco||'',posicao=vistos.get(bloco)||0,deFora=porBloco.get(bloco)-1-posicao;vistos.set(bloco,posicao+1);
    const antes=Math.max(1,(A.recortaLinhaForaRampas(a.P,rampPolys).partes||[]).length),
      chaves=Array.from({length:antes},(_,j)=>`L|anel|${bloco}|${deFora}|${j}`),
      todas=chaves.every(k=>apagadas.has(k));
    for(const k of [...apagadas])if(k.startsWith(`L|anel|${bloco}|${deFora}|`)&&!(todas&&k===chaves[0])){apagadas.delete(k);mudou=true;}
  });
  if(mudou)d.apagadas=[...apagadas];
  return mudou;
}

/* Mantém a API histórica usada por exportação/testes, agora com o produto
   cartográfico completo. O cálculo da interseção usa a função fechada acima. */
function feicoesDoDesign(design,baseZ,meta){
  return feicoesCartograficasDoDesign(design,baseZ,meta);
}

/* A pintura não pode existir numa camada line: Leaflet e o SVG do Layout só
   preenchem gtype=polygon. Esta camada companheira reproduz área, fundo/topo e
   pista da rampa sem regras paralelas de CSS. */
function feicoesPreenchimentoDoDesign(design,baseZ,meta){
  if(!design)return [];
  const out=[];let fid=1;
  cava2BlocosDoDesign(design).forEach((b,bi)=>{
    const d=b.design,aneis=d?.aneis||[];if(!aneis.length)return;
    const exterior=aneis.at(-1),interior=aneis[0],gExt=cava2GeomFechada(exterior.P),
      gInt=cava2GeomFechada(interior.P);
    if(gExt.length>=4){const z=n(baseZ)+n(exterior.z);out.push({geom:gExt,multi:false,zg:gExt.map(()=>z),_cava2Key:`F|area|${bi}`,
      props:{FID:fid++,...cava2Props(meta,{ELEMENTO:'Área projetada',COTA:z,ROTULO:'',ORDEM:bi*10000+1,
        BANCO:null,CLASSE:'rb31-area'})}});}
    if(gInt.length>=4&&!b.hasContinuation){const z=n(baseZ)+n(interior.z);out.push({geom:gInt,multi:false,zg:gInt.map(()=>z),_cava2Key:`F|fundo|${bi}`,
      props:{FID:fid++,...cava2Props(meta,{ELEMENTO:meta?.tipo==='pilha'?'Topo':'Fundo',COTA:z,
        ROTULO:cava2NomeBloco(meta,bi),ORDEM:bi*10000+2,BANCO:0,CLASSE:'rb31-fundo'})}});}
    const corredores=d.corredores||[];
    corredores.forEach((c,i)=>{
      const cm=cava2MetaCorredor(c,corredores,i);
      const geom=cava2GeomFechada(c.poly);if(geom.length<4)return;
      const src=c.poly||[],fallback=n(baseZ)+n(c.zIni),zg=geom.map((_,j)=>n(baseZ)+n(src[Math.min(j,src.length-1)]?.z,fallback-n(baseZ)));
      out.push({geom,multi:false,zg,_cava2Key:`F|rampa|${bi}|${c.ordemOriginalRampa??i}`,props:{FID:fid++,...cava2Props(meta,{ELEMENTO:cm.elemento,COTA:zg[0],
        ROTULO:'',ORDEM:bi*10000+100+i,BANCO:cm.banco,CLASSE:cm.retorno?'rb31-retorno-area':'rb31-rampa-area'})}});
    });
  });
  return out;
}

/* LINHAS PRETAS, NO 2D COMO NA ABA CAVA (28/11/2026: "a representação no 2D também deve ser
   preta, nada de linha de outras cores; a mesma que eu vejo no modo Cava tem que ser no modo
   2D"). A aba Cava já desenhava em preto tudo o que fica abaixo do MDT e usava as cores das
   categorias no resto; no 2D saía crista em cinza-azulado, pé cinza, rampa azul (pilha) ou tudo
   em marrom (cava). Agora todas as categorias são pretas nos dois modos — o estilo da aba Cava
   vem destas mesmas categorias (estilosDoDesenho). O que distingue as linhas é o traço:
   limite exterior grosso, crista cheia, pé tracejado e fino, rampa fina. */
const CAVA2_PRETO='#000000';
const CAVA2_CONTATO=Object.freeze({color:'#12843a',weight:3,dash:'',halo:'rgba(255,255,255,.7)',label:'Interseção cava × terreno'});
function cava2NomeContato(tipo){return tipo==='pilha'?'Interseção pilha × terreno':CAVA2_CONTATO.label;}
function cava2ContatoNoMapa(L,f){
  return cava2EhLinhaDaCava(L)&&cava2EhContato(f);
}
/* cores que as versões anteriores gravavam nas camadas: ao abrir um projeto, viram preto */
const CAVA2_CORES_ANTIGAS=new Set(['#101010','#111111','#333c48','#8a93a0','#2c3e70','#1f6fb2',
  '#8a4b1e','#c08a52','#b3541e','#d06b24']);
function cava2DefinicoesLinha(tipo){
  return tipo==='pilha'?
    [['Limite exterior',CAVA2_PRETO,'',2.6,0],['Crista',CAVA2_PRETO,'',1.8,.35],
      ['Pé',CAVA2_PRETO,'6 4',1.1,.18],['Rampa',CAVA2_PRETO,'',1.2,.28],['Retorno',CAVA2_PRETO,'',1.4,.36],
      ['Interseção',CAVA2_CONTATO.color,CAVA2_CONTATO.dash,CAVA2_CONTATO.weight,0]]:
    [['Limite exterior',CAVA2_PRETO,'',2.6,0],['Crista',CAVA2_PRETO,'',1.8,.35],
      ['Pé',CAVA2_PRETO,'6 4',1.1,.18],['Rampa',CAVA2_PRETO,'',1.2,.32],['Retorno',CAVA2_PRETO,'',1.4,.4],
      ['Interseção',CAVA2_CONTATO.color,CAVA2_CONTATO.dash,CAVA2_CONTATO.weight,0]];
}
/* Camadas de linha da Cava/DCE já gravadas no projeto (Bruta, Interseção e Recortada): as cores
   antigas das categorias e dos rótulos passam a preto. Só troca cor que era padrão de versão
   anterior — uma cor que a pessoa tenha escolhido de propósito fica. Devolve quantas camadas
   mudaram. */
function cava2EhLinhaDaCava(L){
  return !!L&&L.gtype==='line'&&!!(L._cava2DesignId||L._cava2CutOf||L._cava2CutSnapshotOf);
}
function cava2LinhasPretas(){
  if(typeof S==='undefined'||!Array.isArray(S.layers))return 0;
  const antiga=c=>typeof c==='string'&&CAVA2_CORES_ANTIGAS.has(c.trim().toLowerCase());
  let mudou=0;
  for(const L of S.layers){
    if(!cava2EhLinhaDaCava(L))continue;
    let m=false;
    const troca=(o,k)=>{if(o&&antiga(o[k])){o[k]=CAVA2_PRETO;m=true;}};
    troca(L,'color');troca(L.sym,'color');troca(L.sym,'stroke');troca(L.lbl,'color');
    for(const c of L.sym?.cats||[]){
      if(L.sym.field==='ELEMENTO'&&c.value==='Interseção'){
        if(c.terrainContactVersion!==1){
          const colors=[c.color,c.stroke].filter(Boolean).map(v=>String(v).toLowerCase());
          const previous=colors.length&&colors.every(v=>['#000000','#101010','#111111','#0d9488'].includes(v));
          if(previous&&['','10 4'].includes(String(c.dash||''))&&[1.2,1.8].includes(Number(c.weight))){
            Object.assign(c,{color:CAVA2_CONTATO.color,stroke:CAVA2_CONTATO.color,weight:CAVA2_CONTATO.weight,dash:CAVA2_CONTATO.dash});m=true;
          }
          c.terrainContactVersion=1;
        }
      }else{troca(c,'color');troca(c,'stroke');}
    }
    for(const c of L.sym?.classes||[]){troca(c,'color');troca(c,'stroke');}
    if(m){mudou++;try{if(typeof drawLayer==='function')drawLayer(L);}catch(_){}}
  }
  return mudou;
}
function categorias(feats,tipo){
  return cava2DefinicoesLinha(tipo).map(([value,color,dash,weight,fill])=>({value,label:value,
    color,stroke:color,weight,dash,opacity:1,fill,visible:true,vis:true,...(value==='Interseção'?{terrainContactVersion:1}:{}),
    count:(feats||[]).filter(f=>f.props?.ELEMENTO===value).length}));
}
function cava2MesclaVisibilidade(cats,antigas){
  const mapa=new Map((antigas||[]).map(c=>[String(c.value),c]));
  cats.forEach(c=>{const a=mapa.get(String(c.value));if(a){
    if(a.vis===false)c.vis=false;if(a.visible===false)c.visible=false;
  }});return cats;
}
function estiloCamada(L,feats){
  const atuais=categorias(feats,L._cava2Kind);
  if(L._cava2StyleVersion===3 && L.sym){
    // Regenerar a geometria não redefine a simbologia escolhida na camada.
    if(L.sym.mode==='cat' && L.sym.field==='ELEMENTO'){
      const contagens=new Map(atuais.map(c=>[c.value,c.count]));
      for(const c of L.sym.cats||[])c.count=contagens.get(c.value)||0;
    }
    return;
  }
  const cats=cava2MesclaVisibilidade(atuais,L.sym?.cats);
  L.color=CAVA2_PRETO;L.weight=1.5;L.fill=0;
  L.fields=['FID','DESENHO','DESIGN_ID','PROJETO','ELEMENTO','COTA','ROTULO','ORDEM','BANCO','MDT','ORIGEM'];
  L.sym={mode:'cat',color:CAVA2_PRETO,stroke:CAVA2_PRETO,hatch:'solid',hatchScale:1,weight:1.5,
    fill:0,dash:'',field:'ELEMENTO',classes:[],cats,ramp:'amber'};
  L.labelField='ROTULO';L.lbl={...(L.lbl||defaultLabelCfg()),font:'Signika, sans-serif',style:'normal',
    size:9.5,color:CAVA2_PRETO,halo:'#f6f4ee',haloW:1.4,
    place:'curva',anchor:'middle',onMap:true,unique:false,rep:0};
  L.clsOpen=true;L._cava2Managed=true;L._cava2StyleVersion=3;
}
function estiloCamadaPreenchimento(L,feats){
  const pilha=L._cava2Kind==='pilha',defs=pilha?
    [['Área projetada','#9aa0a8','#9aa0a8',0,.35],['Topo','#c9ced6','#c9ced6',0,1],
      ['Rampa','#2c3e70','#2c3e70',1.2,.28],['Retorno','#1f6fb2','#1f6fb2',1.4,.36]]:
    [['Área projetada','#c9b18a','#c9b18a',0,.35],['Fundo','#efe6d2','#efe6d2',0,1],
      ['Rampa','#b3541e','#b3541e',1.2,.32],['Retorno','#d06b24','#d06b24',1.4,.4]],
    cats=cava2MesclaVisibilidade(defs.map(([value,color,stroke,weight,fill])=>({value,label:value,color,
      stroke,weight,dash:'',opacity:1,fill,hatch:'solid',hatchScale:1,visible:true,vis:true,
      count:(feats||[]).filter(f=>f.props?.ELEMENTO===value).length})),L.sym?.cats);
  L.color=pilha?'#9aa0a8':'#c9b18a';L.weight=0;L.fill=.35;
  L.fields=['FID','DESENHO','DESIGN_ID','PROJETO','ELEMENTO','COTA','ROTULO','ORDEM','BANCO','ORIGEM'];
  L.sym={mode:'cat',color:L.color,stroke:L.color,hatch:'solid',hatchScale:1,weight:0,fill:.35,
    dash:'',field:'ELEMENTO',classes:[],cats,ramp:'amber'};
  L.labelField='ROTULO';L.lbl={...(L.lbl||defaultLabelCfg()),font:'Signika, sans-serif',style:'normal',
    size:13,color:pilha?'#333c48':'#8a4b1e',halo:'#f6f4ee',haloW:1.6,place:'center',anchor:'middle',
    onMap:true,unique:true,rep:0};
  L.clsOpen=true;L._cava2Managed=true;L._cava2StyleVersion=2;
}

function camadaDoDesenho(id){
  return (S.layers||[]).find(L=>String(L._cava2DesignId||'')===String(id||'')&&L.gtype==='line')||null;
}
function camadaPreenchimentoDoDesenho(id){
  return (S.layers||[]).find(L=>String(L._cava2DesignId||'')===String(id||'')&&L.gtype==='polygon')||null;
}
function camadaPreenchimentoCorteDoDesenho(id){
  return (S.layers||[]).find(L=>String(L._cava2CutFillOf||'')===String(id||''))||null;
}
function nomeCamadaPreenchimento(d){return `${nomeCamada(d)} · preenchimento e rampas`;}
function nomeCamadaPreenchimentoCorte(d){return `${nomeCamada(d)} · preenchimento cortado pelo MDT`;}
function cava2OrdenaLinhaSobrePreenchimento(L,F){
  if(!L||!F)return;
  const li=(S.layers||[]).indexOf(L),fi=(S.layers||[]).indexOf(F),pos=Math.max(0,Math.min(li<0?1e9:li,fi<0?1e9:fi));
  S.layers=(S.layers||[]).filter(q=>q!==L&&q!==F);S.layers.splice(Math.min(pos,S.layers.length),0,L,F);
  const kl=`L:${L.id}`,kf=`L:${F.id}`,st=(S.stack||[]),idx=Math.max(0,st.indexOf(kl)>=0?st.indexOf(kl):(st.indexOf(kf)>=0?st.indexOf(kf):0));
  S.stack=st.filter(k=>k!==kl&&k!==kf);S.stack.splice(Math.min(idx,S.stack.length),0,kl,kf);
  if(typeof zApply==='function')zApply();
}

/* A versão Recortada só muda por um novo recorte explícito. A camada
   `_cava2CutOf` continua reservada para a interseção dinâmica da Bruta. */
function cava2CopiaAparencia(origem,destino){
  if(!origem||!destino)return destino;
  destino.color=origem.color;destino.weight=origem.weight;destino.fill=origem.fill;
  destino.sym=clone(origem.sym);destino.lbl=clone(origem.lbl);
  destino.labelField=origem.labelField||'';
  destino.labelFields=Array.isArray(origem.labelFields)?origem.labelFields.slice():null;
  destino.clsOpen=!!origem.clsOpen;destino.attrFilter=clone(origem.attrFilter)||null;
  return destino;
}
/* GRUPOS NA ÁRVORE (22/11/2026 — "quando for gerar a Cava, já gera em um grupo, Cava ou PDE,
   DCE1 bruto e DCE1 cortado, já em grupos"). Cada desenho tem dois subgrupos — "<nome> — Bruta"
   (linhas e interseção com o MDT; o preenchimento saiu em 28/11/2026) e "<nome> — Recortada" (o corte
   congelado) — dentro do grupo do tipo: "Cava" para cavas, "PDE" para pilhas. Um grupo que a
   pessoa já tenha criado com esse nome é aproveitado.
   Cada camada é agrupada UMA vez, quando nasce (ou, em projeto anterior, na primeira vez em que
   o desenho é carregado, e só se ela estiver solta na raiz). Depois disso a árvore é de quem
   usa: camada arrastada para outro lugar não é puxada de volta. Os ids dos grupos ficam no
   registro do desenho (d.grupos), que vai para o projeto. Grupo novo não ganha chave própria na
   pilha: ele aparece onde estão as camadas, e a ordem de desenho do mapa não muda.
   O MDT recortado continua junto do MDT de origem — a ordem da árvore é a ordem de desenho, e
   um raster no alto da árvore cobriria as camadas de baixo. */
const CAVA2_GRUPO_RAIZ={cava:'Cava',pilha:'PDE'};
function cava2GrupoPorId(id){return id==null?null:(S.groups||[]).find(g=>String(g.id)===String(id))||null;}
function cava2GrupoVazio(g){
  return !(S.groups||[]).some(x=>x.parentId===g.id)&&
    ![...(S.layers||[]),...(S.rasters||[]),...(S.solidos||[])].some(o=>o.groupId===g.id)&&!(S.img&&S.img.groupId===g.id);
}
function cava2GrupoRaiz(d){
  const nome=CAVA2_GRUPO_RAIZ[d.tipo]||tipoNome(d.tipo),igual=g=>String(g.name||'').trim().toLowerCase()===nome.toLowerCase();
  let g=cava2GrupoPorId(d.grupos?.raiz);
  if(!g)for(const q of estado.desenhos){if(q!==d&&q.tipo===d.tipo&&(g=cava2GrupoPorId(q.grupos?.raiz)))break;}
  if(!g)g=(S.groups||[]).find(x=>x.parentId==null&&igual(x))||(S.groups||[]).find(igual)||null;
  if(!g){g={id:gid++,name:nome,parentId:null,collapsed:false};S.groups.push(g);}
  // grupo vazio da pessoa: passa a ficar onde as camadas estão, em vez de levá-las para onde ele estava
  else if(cava2GrupoVazio(g))S.stack=(S.stack||[]).filter(k=>k!==`G:${g.id}`);
  return g;
}
function cava2NomeGrupo(d,variante){return variante==='recortada'?`${d.nome} — Recortada`:nomeCamada(d);}
/* O SUBGRUPO DO DESENHO NÃO SEGUE A SELEÇÃO DA ÁRVORE (20/12/2026, print IMG_1051: "a aba DCE 13
   aparece nas camadas como DCE 1 C recortada"). Os resultados dos outros comandos entram acima da
   camada ou do grupo selecionado; na aba Cava essa "seleção" é quase sempre a camada do desenho
   anterior — a última criada —, e o desenho novo nascia DENTRO do grupo dele: a Bruta do segundo
   desenho ia para o "— Recortada" do primeiro, e o grupo "— Recortada" nascia dentro do "— Bruta".
   Aqui vale a regra de 22/11: os dois subgrupos de cada desenho nascem no grupo do tipo (PDE / Cava).
   Quem quiser o desenho em outro lugar arrasta o grupo depois — ele não é puxado de volta. */
function cava2GrupoVariante(d,variante){
  d.grupos=d.grupos||{};
  let g=cava2GrupoPorId(d.grupos[variante]);
  if(!g){
    g={id:gid++,name:cava2NomeGrupo(d,variante),parentId:null,collapsed:false};
    S.groups.push(g);d.grupos[variante]=g.id;
    const raiz=cava2GrupoRaiz(d);d.grupos.raiz=raiz.id;g.parentId=raiz.id;
  }
  return g;
}
/* A camada deste papel acabou de ser criada: volta a ter direito ao seu grupo. */
function cava2CamadaNova(d,papel){if(d?.grupos?.feito)delete d.grupos.feito[papel];}
function cava2AgrupaCamadas(d,dadas){
  if(!d||typeof S==='undefined'||!Array.isArray(S.groups))return false;
  // `dadas`: camadas que o chamador acabou de criar e que o registro do desenho ainda não aponta
  const res=camadasResultadoCava(d),papeis=[
    ['line',camadaDoDesenho(d.id),'bruta'],['fill',camadaPreenchimentoDoDesenho(d.id),'bruta'],
    ['cut',camadaCorteDoDesenho(d.id),'bruta'],['cutFill',camadaPreenchimentoCorteDoDesenho(d.id),'bruta'],
    ['rec',dadas?.rec||res.line,'recortada'],['recFill',dadas?.recFill||res.fill,'recortada']];
  let mudou=false;
  for(const [papel,L,variante] of papeis){
    if(!L||d.grupos?.feito?.[papel])continue;
    d.grupos=d.grupos||{};(d.grupos.feito=d.grupos.feito||{})[papel]=1;
    if(treePlacedAtSelection.has(L)||L.groupId!=null&&cava2GrupoPorId(L.groupId))continue;            // já está num grupo: fica onde está
    L.groupId=cava2GrupoVariante(d,variante).id;mudou=true;
  }
  if(mudou){
    try{if(typeof stackSync==='function')stackSync();}catch(e){}
    try{if(typeof zApply==='function')zApply();}catch(e){}
  }
  return mudou;
}
/* Desenho renomeado: os subgrupos acompanham, se ainda têm o nome que o GeoMine deu. */
function cava2RenomeiaGrupos(d,antes){
  for(const variante of ['bruta','recortada']){
    const g=cava2GrupoPorId(d.grupos?.[variante]);
    if(g&&g.name===antes[variante])g.name=cava2NomeGrupo(d,variante);
  }
}
/* Desenho excluído: os subgrupos dele que ficaram vazios saem junto (o grupo do tipo fica). */
function cava2RemoveGruposVazios(d){
  const fora=[];
  for(const variante of ['bruta','recortada']){
    const g=cava2GrupoPorId(d?.grupos?.[variante]);
    if(!g||!cava2GrupoVazio(g))continue;
    S.groups=S.groups.filter(x=>x!==g);S.stack=(S.stack||[]).filter(k=>k!==`G:${g.id}`);fora.push(g);
  }
  return fora;
}
function cava2RasterGerado(r){
  return r?.src?.kind==='cava2-clipped'||r?.src?.kind==='cava2-clipped-terrain';
}
function cava2PublicaSuperficieDoCorte(d,source,grid,line){
  let r=produtosDoRecorte(d).rasters.find(v=>v.src?.kind==='cava2-clipped');
  const novo=!r;
  if(novo)r={id:rid++,overlay:null,groupId:line.groupId,style:{mode:'hipso_hs',opacity:1}};
  Object.assign(r,{name:d.nome+' — Superfície de projeto recortada · 0,20 m',d:grid,crs:d.crs||S.workCRS,
    quantity:'elevation',unit:'m',visible:treeCanShowAutomatically(r),
    src:{kind:'cava2-clipped',terrainOperation:d.tipo==='pilha'?'max':'min',designId:d.id,sourceRasterId:source.id,sourceName:source.name,
      sourceCellSize:source.d.cs,cellSize:grid.cs,generatedAt:new Date().toISOString(),
      volumes:grid.cutVolume},
    _v3:{...r._v3,papel:d.tipo==='pilha'?'dce':'cava',cor:d.tipo==='pilha'?'#a6a3a0':'#b99262'}});
  if(novo)addProjectRaster(r,line,nodeKey('L',line.id));
  for(const key of ['_st','_stFull','_geomInfo','_geomInfoKey','_url','_urlHi','_hiKey'])delete r[key];
  r._dataRev=(r._dataRev||0)+1;
  renderRaster(r);
  return r;
}
function cava2CongelaCorte(d,R,C,treeDestination){
  if(!d||!C||(C.features||[]).length===0)return null;
  if(saidaSuprimida(d,'cutLine'))return null;
  const anterior=camadasResultadoCava(d),original=camadaDoDesenho(d.id),nome=`${d.nome} — Recortada`,
    corteId=d.resultadoCorte?.id||`cava2-cut-${Date.now().toString(36)}-${(++estado.seq).toString(36)}`,
    comum={crs:d.crs||C.crs||S.workCRS,fields:clone(C.fields||[]),features:clone(C.features||[])
      .filter(f=>['Interseção','Crista','Pé','Rampa','Retorno'].includes(f.props?.ELEMENTO))
      .map((f,i)=>({...f,props:{...f.props,FID:i+1,ELEMENTO:f.props.ELEMENTO==='Retorno'?'Rampa':f.props.ELEMENTO}}))};
  const grupo=anterior.line?null:cava2GrupoVariante(d,'recortada');           // (treeDestination não vale para o subgrupo: ver cava2GrupoVariante)
  const L=anterior.line||addLayer({treeDestination:'G:'+grupo.id,name:nome,gtype:'line',...comum,color:C.color||'#111111',
    src:'Área 2D · Cava2 · corte congelado'});
  Object.assign(L,comum,{name:nome});
  delete L._cava2DesignId;delete L._cava2CutOf;delete L._cava2CutFillOf;
  if(!anterior.line)cava2CamadaNova(d,'rec');
  cava2CopiaAparencia(C,L);L.visible=treeCanShowAutomatically(L);L._cava2Kind=d.tipo;
  L.sym.cats=L.sym.cats.filter(c=>['Interseção','Crista','Pé','Rampa'].includes(c.value));
  for(const c of L.sym.cats)c.count=L.features.filter(f=>f.props.ELEMENTO===c.value).length;
  L._cava2CutSnapshotOf=d.id;L._cava2CutSnapshotId=corteId;L._cava2CutZ=n(d.baseZ);
  L._cava2SnapshotRole='line';L._cava2MdtId=R?.id??null;L._cava2Managed=false;
  if(anterior.fill)removeCamadaGerada(anterior.fill);
  if(typeof drawLayer==='function')drawLayer(L);
  cava2AgrupaCamadas(d,{rec:L});S.activeId=L.id;
  return {line:L,fill:null,id:corteId,name:nome};
}

/* FEIÇÕES APAGADAS PELO USUÁRIO (19/11/2026 — "quando eu selecionar várias
   feições e apagá-las todas devem ser apagadas"). As camadas Bruta e de
   preenchimento são reescritas por inteiro a cada publicação, e o salvamento
   automático publica meio segundo depois de qualquer alteração: tudo o que a
   pessoa apagava no Mapa 2D voltava sozinho. Agora cada publicação compara a
   camada com o que ela mesma recebeu da última vez:
     - chave que saiu da camada → a pessoa apagou (tecla Delete, lixeira, menu,
       Excluir feição, mover para outra camada): entra em d.apagadas;
     - chave apagada que reapareceu na camada → a pessoa desfez (Ctrl+Z): sai.
   d.apagadas faz parte do registro do desenho e vai junto para o projeto e
   para a sessão. O que está nela deixa de ser redesenhado no Mapa 2D, no
   Layout e no 3D. O motor da aba Cava, os volumes e a camada Recortada seguem
   usando o desenho paramétrico inteiro. "Limpar desenho" e um limite novo
   zeram a lista; o botão ↺ da barra de desenhos traz tudo de volta. */
function cava2ReconciliaApagadas(d,L){
  const publicadas=L&&cava2Publicadas.get(L);if(!publicadas)return false;
  const atuais=new Set();
  // Feição sem chave no meio da camada (colada, explodida, redesenhada): não dá para saber o que
  // foi apagado, então nada é concluído nesta rodada — é melhor redesenhar do que omitir por engano.
  for(const f of L.features||[]){
    if(cava2EhContato(f))continue;
    if(!f||!f._cava2Key)return false;
    atuais.add(f._cava2Key);
  }
  const apagadas=new Set(Array.isArray(d.apagadas)?d.apagadas:[]);let mudou=false;
  for(const k of publicadas)if(!atuais.has(k)&&!apagadas.has(k)){apagadas.add(k);mudou=true;}
  for(const k of atuais)if(apagadas.delete(k))mudou=true;
  if(mudou)d.apagadas=[...apagadas];
  return mudou;
}
function cava2RegistraPublicadas(L,feats){
  if(L)cava2Publicadas.set(L,new Set(feats.filter(f=>!cava2EhContato(f)).map(f=>f._cava2Key).filter(Boolean)));
}
/* As feições gravadas no projeto trazem a chave. Ao abrir, o conteúdo de cada
   camada vira a referência da "última publicação", para que apagar logo depois
   de abrir — ou num desenho que não é o da aba ativa — também seja percebido.
   Camadas gravadas por versões anteriores não têm chave e ficam sem referência:
   são redesenhadas inteiras na primeira publicação, como antes. */
function cava2RegistraBaseDasCamadas(){
  for(const d of estado.desenhos){
    for(const L of [camadaDoDesenho(d.id),camadaPreenchimentoDoDesenho(d.id)]){
      if(!L||cava2Publicadas.has(L)||!(L.features||[]).length||L.features.some(f=>!cava2EhContato(f)&&!f?._cava2Key))continue;
      cava2RegistraPublicadas(L,L.features);
    }
    const recortada=camadasResultadoCava(d).line;
    for(const L of [camadaDoDesenho(d.id),recortada]){
      if(!L||cava2Contatos.has(L))continue;
      const contatos=(L.features||[]).filter(cava2EhContato);
      if(contatos.length){
        const semChave=contatos.filter(f=>!String(f._cava2Key||'').startsWith('I|'));
        if(semChave.length)cava2ChavesContato(semChave);
        cava2RegistraContatos(L);
      }
    }
    const raster=S.rasters.find(r=>r.id===d.resultadoCorte?.surfaceId);
    conservaContatosDoRecorte(raster,d,recortada);
  }
}
/* O salvamento publica só o desenho da aba ativa. Os outros não são reescritos,
   mas o que foi apagado neles precisa entrar no registro que vai para o projeto. */
function cava2ReconciliaInativos(){
  for(const d of estado.desenhos){
    if(d.id===estado.desenhoId||d.somenteRecortada)continue;
    for(const L of [camadaDoDesenho(d.id),camadaPreenchimentoDoDesenho(d.id)])
      if(cava2ReconciliaApagadas(d,L))cava2RegistraPublicadas(L,L.features);
  }
}
/* INTERSEÇÃO APAGADA (22/11/2026 — print IMG_0237: "essas pequenas
   intersecções, se eu apagá-las, o desenho bruto deve ser mantido"). Cada
   linha de contato publicada (camada "Interseção — …" e a Recortada) ganha a
   chave I|… e a camada guarda, da última publicação, uma amostra de 24 pontos
   e o comprimento de cada linha. A linha que some da camada vira um registro
   em d.contatosApagados (vai para o projeto); a que volta (Ctrl+Z) sai dele.
   A linha casada com um registro não é redesenhada, nem na prévia nem na
   Recortada. No Cortar, o motor (GeoMineCavaTerrain.faces/heal) faz a região
   cortada vizinha seguir o desenho bruto. Nunca se retira desenho: quando o
   lado mantido é uma ilha pequena (menor que a vizinha e que 10% de tudo o
   que fica), nada muda ali — a primeira versão retirava a ilha e as linhas
   dela sumiam do corte (print IMG_0240, "quando cortei essas linhas
   sumiram"). Linha sem dois lados claros também não muda o corte. O casamento é geométrico: comprimento entre 0,5× e 2× e 80% dos pontos
   a menos de max(0,5 m; ¼ da célula; 2% do comprimento) da linha nova. */
const cava2Contatos=new WeakMap();let cava2SeqContato=0;
function cava2AmostraLinha(geom,nPts=24){
  const P=(geom||[]).filter(q=>Array.isArray(q)&&Number.isFinite(+q[0])&&Number.isFinite(+q[1]));
  const acc=[0];let L=0;for(let i=1;i<P.length;i++){L+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);acc.push(L);}
  if(P.length<2||!(L>0))return {p:[],len:0};
  const out=[];let j=1;
  for(let k=0;k<nPts;k++){
    const s=L*k/(nPts-1);while(j<P.length-1&&acc[j]<s)j++;
    const a=P[j-1],b=P[j],t=acc[j]>acc[j-1]?Math.min(1,Math.max(0,(s-acc[j-1])/(acc[j]-acc[j-1]))):0;
    out.push([+(+a[0]+(b[0]-a[0])*t).toFixed(3),+(+a[1]+(b[1]-a[1])*t).toFixed(3)]);
  }
  return {p:out,len:+L.toFixed(3)};
}
const cava2EhContato=f=>f&&f.props?.ELEMENTO==='Interseção';
function cava2ContatosComChave(L){const C=(L?.features||[]).filter(cava2EhContato);return C.length>0&&C.every(f=>String(f._cava2Key||'').startsWith('I|'));}
function cava2ChavesContato(feats,anteriores=[]){
  const porForma=new Map();
  const forma=f=>JSON.stringify([f.geom,f.zg??null]);
  for(const f of anteriores){
    if(!String(f._cava2Key||'').startsWith('I|'))continue;
    const k=forma(f),lista=porForma.get(k);
    if(lista)lista.push(f._cava2Key);else porForma.set(k,[f._cava2Key]);
  }
  const seq=(++cava2SeqContato).toString(36)+Date.now().toString(36).slice(-4);
  (feats||[]).forEach((f,i)=>{
    if(cava2EhContato(f))f._cava2Key=(porForma.size&&porForma.get(forma(f))?.pop())||`I|${seq}|${i}`;
  });
}
// A interseção com o MDT pertence à linha Bruta. Cada componente mantém sua geometria e suas cotas.
const cava2PreviasSalvas=new WeakMap(),cava2BrutasCarregadas=new WeakMap();
function cava2TextoReceita(e){return typeof e==='string'?e:JSON.stringify(e);}
function cava2RegistraMotorDaBruta(d){
  const l=camadaDoDesenho(d.id);
  if(!l?.features?.length||!d.engine||!l._cava2Engine||d.somenteRecortada||
      cava2TextoReceita(l._cava2Engine)!==cava2TextoReceita(d.engine))return;
  // The current engine can supply defaults absent from an older saved recipe.
  // Remember its actual state after opening, while retaining the authored lines.
  cava2BrutasCarregadas.set(l,{motor:cava2TextoReceita(leEstadoMotor()),receita:cava2TextoReceita(d.engine),
    cota:d.baseZ,apagadas:JSON.stringify(d.apagadas||[])});
}
function cava2BrutaMantida(d,l){
  const ref=l&&cava2BrutasCarregadas.get(l);
  return !!ref&&ref.receita===cava2TextoReceita(d.engine)&&ref.cota===d.baseZ&&ref.apagadas===JSON.stringify(d.apagadas||[]);
}
function cava2BaseDoContato(d,R){
  return JSON.stringify([assinaturaMdt(R,false),d.tipo,n(d.baseZ),(d.contatosApagados||[]).map(r=>r.k)]);
}
function cava2JuntaLinhas(linhas,contatos){
  const ids=new Set();let maior=0;
  for(const f of linhas){
    const id=Number(f.props?.FID);ids.add(id);
    if(Number.isSafeInteger(id)&&id>maior)maior=id;
  }
  for(const f of contatos){
    let id=Number(f.props?.FID);
    if(!Number.isSafeInteger(id)||id<=0||ids.has(id)){id=++maior;f.props.FID=id;}
    ids.add(id);maior=Math.max(maior,id);
  }
  return linhas.concat(contatos);
}
function cava2DefineContatos(L,contatos,mdtId,baseContato=null){
  if(!L)return;
  L.features=cava2JuntaLinhas(L.features.filter(f=>!cava2EhContato(f)),contatos);
  L._cava2MdtId=mdtId??null;
  L._cava2BaseContato=baseContato;
  if(contatos.length&&!L.fields.includes('MDT'))L.fields.push('MDT');
  estiloCamada(L,L.features);cava2RegistraContatos(L);
  if(typeof drawLayer==='function')drawLayer(L);
}
function cava2MigraIntersecao(L,legada,d){
  if(!L||!legada||legada._cava2CutSnapshotOf||legada.gtype!=='line')return false;
  const contatos=L.features.filter(cava2EhContato),jaClassificadas=contatos.length,antigas=legada.features.filter(cava2EhContato);
  // Uma versão antiga também podia guardar um corte completo nesse papel.
  // Se era o único exemplar, conservar todas as linhas como Recortada independente.
  const guardarCorte=legada._cava2CutFinalized&&legada.features.length>antigas.length&&!camadasResultadoCava(d).line;
  if(guardarCorte&&!d)return false;
  const chaves=new Map(contatos.filter(f=>f._cava2Key).map(f=>[f._cava2Key,f]));
  const assinatura=f=>JSON.stringify([f.geom,f.zg??null,!!f.multi]);
  const geometrias=new Map(),destinos=new Map(),usadas=new Set();
  for(const f of contatos){
    const k=assinatura(f);if(!geometrias.has(k))geometrias.set(k,[]);
    geometrias.get(k).push(f);
  }
  for(const velha of antigas){
    let f=chaves.get(velha._cava2Key);
    if(!f||usadas.has(f))f=geometrias.size?geometrias.get(assinatura(velha))?.find(q=>!usadas.has(q)):null;
    if(f)usadas.add(f);
    if(!f){
      f=guardarCorte?clone(velha):velha;
      if(!String(f._cava2Key||'').startsWith('I|'))cava2ChavesContato([f]);
      contatos.push(f);
    }
    destinos.set(velha,f);
  }
  const classe=(layer)=>layer.sym?.field==='ELEMENTO'?layer.sym.cats?.find(c=>c.value==='Interseção'):null;
  // Simbologias categorizadas anteriores à gravação da versão de estilo.
  if(L.sym?.field==='ELEMENTO'&&cava2DefinicoesLinha(L._cava2Kind).every(([v])=>L.sym.cats?.some(c=>c.value===v)))
    L._cava2StyleVersion=3;
  estiloCamada(L,L.features);
  const de=classe(legada),para=classe(L);
  if(para&&!jaClassificadas){
    const mostrar=para.vis!==false&&de?.vis!==false&&de?.visible!==false&&(L.visible===false||legada.visible!==false);
    if(de){Object.assign(para,de);if(de.terrainContactVersion!==1)delete para.terrainContactVersion;}
    para.vis=mostrar;para.visible=mostrar;
  }
  cava2DefineContatos(L,contatos,legada._cava2MdtId??L._cava2MdtId);
  const terreno=rasterDoDesenho(d);
  if(terreno&&L._cava2MdtId===terreno.id&&d.engine===L._cava2Engine)
    L._cava2BaseContato=cava2BaseDoContato(d,terreno);
  L.fields=[...new Set([...L.fields,...(legada.fields||[])])];
  if(guardarCorte){
    const salvo=d.resultadoCorte||{},id=salvo.id||('cava2-cut-'+crypto.randomUUID());
    d.resultadoCorte={...salvo,id,mdtId:salvo.mdtId??legada._cava2MdtId,cota:salvo.cota??n(d.baseZ)};
    d.variante=d.cutMdt?'recortada':(d.variante||'bruta');d.cutMdt=false;
    legada._cava2CutSnapshotOf=d.id;legada._cava2CutSnapshotId=id;legada._cava2SnapshotRole='line';
    delete legada._cava2CutOf;delete legada._cava2CutFinalized;delete legada._cava2IntersectionPreview;
    legada._cava2Managed=false;legada.name=d.nome+' — Recortada';
    if(legada.groupId===d.grupos?.bruta)legada.groupId=null;
    cava2CamadaNova(d,'rec');return true;
  }
  const extras=legada.features.filter(f=>!cava2EhContato(f));
  const indices=new Map(L.features.map((f,i)=>[f,i]));
  function transfere(item){
    if(!item||(item.layerId??item.layer?.id)!==legada.id)return item;
    const idx=indices.get(destinos.get(legada.features[item.idx]));
    if(idx==null){
      const restante=extras.indexOf(legada.features[item.idx]);
      return !legada._cava2CutFinalized&&restante>=0?{...item,idx:restante}:null;
    }
    return {...item,layerId:L.id,...(item.layer?{layer:L}:{}),idx};
  }
  S.selFeat=transfere(S.selFeat);
  if(S.msel?.items)S.msel.items=S.msel.items.map(transfere).filter(Boolean);
  // Feições de outra classe acrescentadas pelo usuário à antiga prévia continuam em sua camada.
  if(extras.length&&!legada._cava2CutFinalized){
    legada.features=extras;estiloCamada(legada,extras);delete legada._cava2CutOf;delete legada._cava2IntersectionPreview;
    legada._cava2Managed=false;legada._cava2MdtId=null;drawLayer(legada);
    if(S.selFeat?.layerId===L.id)S.activeId=L.id;
    return true;
  }
  const ativa=S.activeId===legada.id;removeCamadaGerada(legada);
  S.stack=(S.stack||[]).filter(k=>k!=='L:'+legada.id);
  if(ativa)S.activeId=L.id;
  return true;
}
function cava2RegistraContatos(L){
  if(!L)return;const m=new Map();
  for(const f of L.features||[])if(cava2EhContato(f)&&String(f._cava2Key||'').startsWith('I|'))m.set(f._cava2Key,{...cava2AmostraLinha(f.geom),geom:f.geom.map(p=>p.slice(0,2))});
  cava2Contatos.set(L,m);
}
/* Compara a camada com a última publicação: devolve quantos registros novos entraram
   (−1 se só saíram registros, 0 se nada mudou). */
function cava2ReconciliaContatos(d,L,origem){
  const ref=L&&cava2Contatos.get(L);if(!d||!ref)return 0;
  const atuais=new Set();
  for(const f of L.features||[]){if(!cava2EhContato(f))continue;
    if(String(f?._cava2Key||'').startsWith('I|'))atuais.add(f._cava2Key);}
  const reg=Array.isArray(d.contatosApagados)?d.contatosApagados:[];let novos=0,saiu=0;
  for(const [k,v] of ref)if(!atuais.has(k)&&v.len>0&&!reg.some(r=>r.k===k)){reg.push({k,p:v.p,geom:v.geom,len:v.len,em:origem||''});novos++;}
  for(let i=reg.length-1;i>=0;i--)if(atuais.has(reg[i].k)&&!ref.has(reg[i].k)){reg.splice(i,1);saiu++;}
  if(novos||saiu)d.contatosApagados=reg;
  return novos||(saiu?-1:0);
}
function cava2ReconciliaContatosDoDesenho(d){
  if(!d)return 0;let mudou=false,novosPrevia=0,novosRecortada=0;
  for(const [L,origem] of [[camadaDoDesenho(d.id),'previa'],[camadasResultadoCava(d).line,'recortada']]){
    const r=cava2ReconciliaContatos(d,L,origem);if(!r)continue;
    mudou=true;cava2RegistraContatos(L);if(r>0){if(origem==='previa')novosPrevia+=r;else novosRecortada+=r;}
  }
  if(!mudou)return 0;
  estado.cutHashes[d.id]=null;cava2AtualizaBotaoApagadas();
  try{window.GeoMineSessionAutosave?.markDirty('interseção apagada da cava/DCE');}catch(e){}
  if(typeof toast==='function'){
    // o que a pessoa precisa saber: o buraco só fecha no próximo Recortar (o corte não é refeito sozinho)
    if(novosRecortada)toast(`${d.nome}: interseção apagada na Recortada. Toque em Recortar: o desenho passa inteiro ali, sem buraco, e o sólido é calculado pelas interseções que ficaram.`);
    else if(novosPrevia)toast(`${d.nome}: interseção apagada. No próximo Recortar o desenho passa inteiro ali, sem buraco, e o sólido é calculado pelas interseções que ficaram.`);
  }
  return novosPrevia+novosRecortada;
}
function cava2DistLinha(P,x,y){
  let best=Infinity;
  for(let i=0;i<P.length-1;i++){
    const a=P[i],b=P[i+1],dx=b[0]-a[0],dy=b[1]-a[1],d2=dx*dx+dy*dy,
      t=d2?Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/d2)):0,ex=a[0]+t*dx-x,ey=a[1]+t*dy-y,q=ex*ex+ey*ey;
    if(q<best)best=q;
  }
  return Math.sqrt(best);
}
/* Componentes do contato que correspondem a uma linha apagada: Map(componente → registro). */
function cava2CasaContatos(inter,reg,g){
  const casados=new Map();if(!reg?.length||!inter?.length)return casados;
  const cel=Math.max(1e-3,Math.min(Math.abs(n(g?.cs,1))||1,Math.abs(n(g?.csy,g?.cs))||1));
  const info=inter.map(f=>{let L=0,x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;const P=f.geom||[];
    for(let i=0;i<P.length;i++){const q=P[i];if(q[0]<x0)x0=q[0];if(q[0]>x1)x1=q[0];if(q[1]<y0)y0=q[1];if(q[1]>y1)y1=q[1];
      if(i)L+=Math.hypot(q[0]-P[i-1][0],q[1]-P[i-1][1]);}return {L,x0,y0,x1,y1};});
  // Resolver primeiro as geometrias idênticas, inclusive se a ordem da lista mudou.
  // O casamento por tolerância fica para contatos recalculados e projetos antigos.
  const exatos=new Set();
  for(const r of reg){
    const P=r?.geom;if(!Array.isArray(P)||P.length<2)continue;
    const f=inter.find(f=>!casados.has(f)&&f.geom.length===P.length&&
      P.every((p,i)=>p[0]===f.geom[i][0]&&p[1]===f.geom[i][1]));
    if(f){casados.set(f,r);exatos.add(r);}
  }
  for(const r of reg){
    if(exatos.has(r))continue;
    if(!(r?.len>0)||!Array.isArray(r.p)||!r.p.length)continue;
    const tol=Math.max(.5,.25*cel,.02*r.len);let melhor=null,fm=0,menorErro=Infinity;
    inter.forEach((f,i)=>{
      const I=info[i];if(casados.has(f)||I.L<.5*r.len||I.L>2*r.len)return;
      if(r.p.every(q=>q[0]<I.x0-tol||q[0]>I.x1+tol||q[1]<I.y0-tol||q[1]>I.y1+tol))return;
      let ok=0,erro=0;for(const q of r.p){const dist=cava2DistLinha(f.geom,q[0],q[1]);if(dist<=tol)ok++;erro+=dist;}
      const fr=ok/r.p.length;erro=erro/r.p.length+Math.abs(I.L-r.len)/r.len*tol;
      if(fr>=.8&&(fr>fm||fr===fm&&erro<menorErro)){fm=fr;menorErro=erro;melhor=f;}
    });
    if(melhor)casados.set(melhor,r);
  }
  return casados;
}
// A cubagem consulta a edição atual antes de amostrar o MDT já recortado.
function conservaContatosDoRecorte(r,d,linha){
  if(!linha||r?.src?.kind!=='cava2-clipped'||r.src.contatosOriginais)return;
  const referencia=cava2Contatos.get(linha),copias=[];
  for(const f of linha.features||[])if(cava2EhContato(f)){
    if(f.multi){for(const parte of f.geom)copias.push(parte.map(p=>p.slice(0,2)));}
    else copias.push(referencia?.get(f._cava2Key)?.geom||f.geom.map(p=>p.slice(0,2)));
  }
  if(copias.length||d?.contatosApagados?.length)
    r.src.contatosOriginais=copias.concat((d?.contatosApagados||[]).map(c=>c.geom||c.p).filter(l=>l?.length>1));
}
function contatosParaCubagem(raster){
  if(['cava2-clipped-terrain','cava2-terrain-reference'].includes(raster.src?.kind))return null;
  const id=raster.src?.designId;
  const d=registrosDeRecorte().find(d=>id?d.id===id:String(d.resultadoCorte?.surfaceId)===String(raster.id));
  if(!d)return raster.src?.kind==='cava2-clipped'?{presentes:[],retiradas:[],assinatura:String(id)+'/sem-contatos'}:null;
  cava2ReconciliaContatosDoDesenho(d);
  const linha=camadasResultadoCava(d).line||camadaDoDesenho(d.id);
  conservaContatosDoRecorte(raster,d,linha);
  const apagadas=d.contatosApagados||[], suprimida=saidaSuprimida(d,'intersection')||saidaSuprimida(d,'cutLine');

  const candidatas=suprimida?[]:(linha?.features||[]).filter(cava2EhContato).flatMap(f=>f.multi?f.geom.map(geom=>({...f,geom,multi:false})):[f]);
  const chaves=new Set(apagadas.map(r=>r.k)), casadas=cava2CasaContatos(candidatas,apagadas,raster.d);
  const presentes=candidatas.filter(f=>!chaves.has(f._cava2Key)&&!casadas.has(f)).map(f=>f.geom);
  const retiradas=apagadas.map(r=>r.geom||r.p).filter(l=>l?.length>1);
  const fonte=S.rasters.find(r=>String(r.id)===String(raster.src?.sourceRasterId??d.resultadoCorte?.mdtId??d.mdtId));
  let hash=2166136261;
  const inclui=n=>{hash=Math.imul(hash^n,16777619);};
  for(const grupo of [presentes,retiradas]){
    inclui(grupo.length);
    for(const linha of grupo){inclui(linha.length);for(const q of linha){inclui(Math.round(q[0]*1000));inclui(Math.round(q[1]*1000));}}
  }
  return {presentes,retiradas,originais:raster.src?.contatosOriginais,fonte,tipo:d.tipo,assinatura:[d.id,d.tipo,raster.src?.generatedAt,hash>>>0].join('/')};
}
let cava2AvisouApagadas=false;
function cava2AtualizaBotaoApagadas(){
  const b=document.getElementById('cava2RestoreDeleted');if(!b)return;
  const d=desenhoAtual(),inter=saidaSuprimida(d,'intersection')?1:0,total=(d?.apagadas?.length||0)+(d?.contatosApagados?.length||0)+inter;
  b.hidden=!total;b.textContent='↺ '+total;
  b.title=!total?'':inter&&total===1?`Trazer de volta as linhas de interseção apagadas de “${d.nome}”`:
    `Trazer de volta ${total} feição(ões) apagada(s) de “${d.nome}”`+(inter?' (incluindo a interseção)':'');
  b.setAttribute('aria-label',b.title||'Feições apagadas');
}
function cava2ReiniciaFeicoes(bloco=null,comHistorico=false){
  const d=desenhoAtual();if(!d || d.somenteRecortada || estado.restaurando)return;
  const L=camadaDoDesenho(d.id);
  // Uma exclusão no GIS pode ainda aguardar a primeira sincronização.
  cava2ReconciliaApagadas(d,L);
  if(L)cava2RegistraPublicadas(L,L.features||[]);
  const anteriores=d.apagadas||[],contatos=bloco?[]:(d.contatosApagados||[]).slice();
  if(bloco){
    if(d.apagadas?.length)d.apagadas=d.apagadas.filter(key=>{
      const [tipo,componente,origem]=String(key).split('|');
      return tipo!=='L' || !['anel','rampa'].includes(componente) || origem!==bloco;
    });
  }else{
    d.apagadas=[];d.contatosApagados=[];
    if(L)cava2Contatos.delete(L);
    cava2SoltaIntersecao(d);
  }
  const atuais=new Set(d.apagadas||[]),liberadas=anteriores.filter(chave=>!atuais.has(chave));
  if(comHistorico && (liberadas.length || contatos.length))api()?.registraEfeitoNoHistorico?.(refazer=>{
    if(desenhoAtual()?.id!==d.id)return;
    const chaves=new Set(d.apagadas||[]),pontos=new Map((d.contatosApagados||[]).map(r=>[r.k,r]));
    for(const chave of liberadas)if(refazer)chaves.delete(chave);else chaves.add(chave);
    for(const r of contatos)if(refazer)pontos.delete(r.k);else pontos.set(r.k,r);
    d.apagadas=[...chaves];d.contatosApagados=[...pontos.values()];
    const linha=camadaDoDesenho(d.id);
    if(linha){cava2Publicadas.delete(linha);cava2Contatos.delete(linha);}
    estado.cutHashes[d.id]=null;cava2AtualizaBotaoApagadas();
  });
  estado.cutHashes[d.id]=null;cava2AtualizaBotaoApagadas();
}
function restauraApagadas(){
  const d=desenhoAtual(),inter=saidaSuprimida(d,'intersection')?1:0,total=(d?.apagadas?.length||0)+(d?.contatosApagados?.length||0)+inter;if(!total)return false;
  cava2ReiniciaFeicoes();
  estado.cutHashes[d.id]=null;sincronizaCamadas(true);cava2AtualizaBotaoApagadas();
  window.GeoMineSessionAutosave?.markDirty('feições apagadas da cava/DCE');
  if(typeof toast==='function')toast(inter&&total===1?`${d.nome}: as linhas de interseção voltaram.`:
    `${d.nome}: ${total} feição(ões) apagada(s) voltaram ao desenho`+(inter?', incluindo a interseção.':'.'));
  return true;
}
/* PREENCHIMENTOS RETIRADOS (28/11/2026, print IMG_0297: "estes preenchimentos são
   desnecessários"). A camada companheira "… — Bruta · preenchimento e rampas" (Área projetada,
   Topo/Fundo, Rampa, Retorno) não é mais gerada, e a que veio de um projeto anterior é retirada
   ao abrir o projeto e ao publicar o desenho — junto com o "preenchimento cortado pelo MDT",
   que já não era gerado. As linhas (Limite, Crista, Pé, Rampa, Interseção) seguem nas camadas
   Bruta e Recortada. feicoesPreenchimentoDoDesign continua existindo: é dela que saem as pistas
   de rampa do corte pelo MDT. O preenchimento de um corte congelado ("Recortada") de projeto
   antigo não é tocado: é produto da pessoa, não saída reescrita pelo motor. */
function cava2EhPreenchimentoGerado(L){
  return !!L&&L.gtype==='polygon'&&!L._cava2CutSnapshotOf&&!!(L._cava2DesignId||L._cava2CutFillOf);
}
function cava2RetiraPreenchimentos(id){
  if(typeof S==='undefined'||!Array.isArray(S.layers))return 0;
  const fora=S.layers.filter(L=>cava2EhPreenchimentoGerado(L)&&
    (id==null||String(L._cava2DesignId||L._cava2CutFillOf)===String(id)));
  fora.forEach(removeCamadaGerada);
  return fora.length;
}
function publicaDesenho(d,design,silencioso){
  if(!d||d.somenteRecortada)return null;
  let feats=feicoesCartograficasDoDesign(design,n(d.baseZ),d);
  const retirou=cava2RetiraPreenchimentos(d.id);
  const ativo=S.activeId;let L=camadaDoDesenho(d.id);
  if(d.brutaPublicadaRecuperada&&feats.length&&L?.features?.length){
    const publicadas=new Set(L.features.map(f=>f._cava2Key).filter(Boolean));
    if(publicadas.size){
      const ausentes=feats.filter(f=>f._cava2Key&&!publicadas.has(f._cava2Key)).map(f=>f._cava2Key);
      d.apagadas=[...new Set([...(d.apagadas||[]),...ausentes])];
    }
    delete d.brutaPublicadaRecuperada;
  }
  if(cava2BrutaMantida(d,L)){
    if(cava2ReconciliaApagadas(d,L)){
      cava2RegistraPublicadas(L,L.features);cava2BrutasCarregadas.get(L).apagadas=JSON.stringify(d.apagadas||[]);
    }
    return L;
  }
  if(L)cava2BrutasCarregadas.delete(L);
  // primeiro o que a pessoa apagou na camada como ela está; depois a conversão das chaves antigas
  const antes=d.apagadas?.length||0,mudouL=cava2ReconciliaApagadas(d,L);
  if(cava2ConverteApagadasDeAnel(d,design))cava2AtualizaBotaoApagadas();
  if(d.apagadas?.length){
    const fora=new Set(d.apagadas);feats=feats.filter(f=>!fora.has(f._cava2Key));
  }
  if(mudouL){
    cava2AtualizaBotaoApagadas();
    if(silencioso)setTimeout(()=>{try{if(typeof refreshUI==='function')refreshUI();}catch(_){}} ,0);
    if((d.apagadas?.length||0)>antes&&!cava2AvisouApagadas&&typeof toast==='function'){
      cava2AvisouApagadas=true;
      toast(`${d.nome}: o que você apagou não será redesenhado. Ctrl+Z desfaz; o botão ↺ da aba Cava traz tudo de volta.`);
    }
  }
  if(L){
    if(L._cava2Engine!==d.engine)L._cava2BaseContato=null;
    feats=cava2JuntaLinhas(feats,L.features.filter(cava2EhContato));
  }
  if(!L&&!feats.length){
    cava2AgrupaCamadas(d);
    if(retirou&&typeof refreshUI==='function')setTimeout(()=>{try{refreshUI();}catch(_){}} ,0);
    return null;
  }
  if(!L){
    // treeDestination:null — a Bruta nasce no subgrupo do próprio desenho (cava2AgrupaCamadas), e não ao
    // lado da camada ativa ou da última criada (20/12/2026, print IMG_1051; ver GRUPOS NA ÁRVORE)
    L=addLayer({treeDestination:null,name:nomeCamada(d),gtype:'line',features:feats,
      fields:['FID','DESENHO','DESIGN_ID','PROJETO','ELEMENTO','COTA','ROTULO','ORDEM','BANCO','ORIGEM'],
      crs:d.crs||S.workCRS,color:'#111111',src:'Área 2D · Cava2'});
    L._cava2DesignId=d.id;L._cava2Role='line';cava2CamadaNova(d,'line');
    if(d.id===estado.desenhoId)estado.outputKey=null;
  }else{L.features=feats;L.crs=d.crs||L.crs||S.workCRS;L.src='Área 2D · Cava2';L.name=nomeCamada(d);}
  L._cava2Kind=d.tipo;L._cava2Engine=clone(d.engine);estiloCamada(L,feats);cava2RegistraPublicadas(L,feats);
  const legada=camadaCorteDoDesenho(d.id);if(legada)cava2MigraIntersecao(L,legada,d);
  const agrupou=cava2AgrupaCamadas(d);
  if(typeof drawLayer==='function')drawLayer(L);
  if(ativo!=null&&S.layers.some(x=>x.id===ativo))S.activeId=ativo;
  if(!silencioso&&typeof refreshUI==='function')refreshUI();
  else if(agrupou||retirou)setTimeout(()=>{try{if(typeof refreshUI==='function')refreshUI();}catch(_){}} ,0);
  return L;
}

function designRuntime(d){
  const A=api();if(!d||!A)return null;
  const entradas=(typeof A.alvos==='function'?A.alvos():Object.keys(A.objs||{}))
    .filter(k=>k===d.tipo||k.startsWith(d.tipo+'#'))
    .map((key,index)=>({key,index,o:A.objs[key],design:A.objs[key]?.design})).filter(q=>q.design);
  if(!entradas.length)return null;
  const primeiro=entradas[0].design,ultimo=entradas.at(-1).design,
    raios=entradas.map(q=>+q.design.raioMinReal).filter(Number.isFinite);
  return {...primeiro,
    aneis:entradas.flatMap(q=>(q.design.aneis||[]).map(a=>({...a,_bloco:q.key,_blocoIndice:q.index}))),
    corredores:entradas.flatMap(q=>(q.design.corredores||[]).map(c=>({...c,_bloco:q.key,_blocoIndice:q.index}))),
    limites:entradas.flatMap(q=>{
      const solto=!!(q.o.solto && q.o.paiDe && A.objs[q.o.paiDe]?.base?.length);
      const partes=q.design.contornoExterior?.partes;
      if(Array.isArray(partes)&&partes.length)return partes.filter(P=>Array.isArray(P)&&P.length>=2)
        .map((P,parte)=>({key:q.key,index:q.index,parte,P,aberta:true,solto,z0:n(q.o?.z0)}));
      const P=q.o?.base;return Array.isArray(P)&&P.length>=3?[{key:q.key,index:q.index,P,solto,z0:n(q.o?.z0)}]:[];
    }),
    _blocos:entradas.map(q=>({key:q.key,index:q.index,z0:n(q.o?.z0),base:q.o?.base||null,design:q.design,
      hasContinuation:entradas.some(c=>c.o?.paiDe===q.key)})),
    avisos:entradas.flatMap(q=>q.design.avisos||[]),
    curvasAgudas:entradas.flatMap(q=>q.design.curvasAgudas||[]),
    raioMinReal:raios.length?Math.min(...raios):null,
    nBancos:entradas.reduce((s,q)=>s+n(q.design.nBancos),0),
    areaBase:n(primeiro?.areaBase),areaFinal:n(ultimo?.areaFinal),
    vol:entradas.reduce((s,q)=>s+n(q.design.vol),0),
    rampaDesenv:entradas.reduce((s,q)=>s+n(q.design.rampaDesenv),0)};
}

function mostraBrutaSemCorte(d,mensagem,erro){
  const L=camadaDoDesenho(d?.id),F=camadaPreenchimentoDoDesenho(d?.id),C=camadaCorteDoDesenho(d?.id),
    CF=camadaPreenchimentoCorteDoDesenho(d?.id);
  if(L){L.visible=treeCanShowAutomatically(L);if(typeof drawLayer==='function')drawLayer(L);}
  if(F){F.visible=treeCanShowAutomatically(F);if(typeof drawLayer==='function')drawLayer(F);}
  if(C){C.visible=false;if(typeof drawLayer==='function')drawLayer(C);}
  if(CF){CF.visible=false;if(typeof drawLayer==='function')drawLayer(CF);}
  if(mensagem)status(mensagem,erro);return null;
}

/* Rampas do projeto para o cálculo do contato: bordas de fora e de dentro de
   cada trecho, na ordem de viagem, com a cota absoluta. Sem elas a faixa de
   cada bancada era tratada como um talude único entre o pé e a crista e a
   linha de interseção não acompanhava a pista. */
function cava2RampasParaIntersecao(design,baseZ){
  const linha=P=>(Array.isArray(P)?P:[]).map(p=>[+p.x,+p.y,n(baseZ)+n(p.z)]);
  return (design?.corredores||[]).map((c,i,cs)=>({b1:linha(c?.borda1),b2:linha(c?.borda2),flat:!!c?.gancho,
    aposTrechoApagado:!!c?.aposTrechoApagado || (i>0 && (c.idPartida!==cs[i-1].idPartida || c._bloco!==cs[i-1]._bloco && (c.idPartida || cs[i-1].idPartida)))}));
}

/* Publica somente o contato calculado entre a superfície de projeto e o
   MDT. Componentes abertas permanecem abertas, inclusive junto a NoData. */
/* RASPÃO (22/11/2026, print IMG_0244: "ainda não aparece a linha, ela continua sendo apagada").
   O contato do projeto com o MDT é medido numa malha de ¾ de célula do MDT (9 m num MDT de
   12,5 m); as cristas, pés e rampas eram cortados ponto a ponto, a cada 0,75 m, e o MDT recortado,
   a cada 0,20 m. Onde o terreno só raspa por cima do pé de uma bancada, o contato não via nada
   (ou via uma lente de 1 m no meio do trecho) e mesmo assim a linha sumia por vários metros e a
   grade abria um furo — sem nenhuma linha de interseção que explicasse, e portanto sem nada que
   a pessoa pudesse apagar para o desenho bruto voltar. Agora o contato manda: onde ele deu a
   superfície como mantida, a linha e a célula ficam enquanto o terreno as cobrir por até esta
   altura. Bolsão mais fundo que isso continua cortando como antes. */
function cava2Raspao(g){
  const cel=Math.max(1e-3,Math.min(Math.abs(n(g?.cs,1))||1,Math.abs(n(g?.csy,g?.cs))||1));
  return Math.min(1.25,Math.max(.3,.1*cel));
}
function cava2RecortaSuperficieNoMdt(src,g,modoUp,passo,guardarAreas,rampas,apagados,pistas,cartografia,contatosDaBruta=null){
  const linhas=[],desenho=[];
  for(const f of src||[]){
    const e=String(f.props?.ELEMENTO||''),ring=cava2GeomFechada((f.geom||[]).map(p=>({x:p[0],y:p[1]})));
    if(['Crista','Pé'].includes(e)&&ring.length>=4){
      ring.pop();linhas.push({ring,z:+f.props.COTA});
    }
    if(f.geom?.length>1)desenho.push(f);
  }
  const area=r=>{const o=r[0];let a=0;for(let i=1;i<r.length-1;i++)
    a+=(r[i][0]-o[0])*(r[i+1][1]-o[1])-(r[i][1]-o[1])*(r[i+1][0]-o[0]);return Math.abs(a);};
  linhas.sort((a,b)=>(modoUp?a.z-b.z:b.z-a.z)||area(b.ring)-area(a.ring));
  const stats={},poligonos={surface:[],floor:[]};
  let inter=GeoMineCavaTerrain.intersect(linhas,g,{stats,keepAbove:modoUp,ramps:rampas,
    onPolygon:guardarAreas?(p,t)=>poligonos[t].push(p):null}).map(f=>({geom:f.geom,zg:f.zg,multi:false,
    props:{TIPO:'Interseção cava × terreno',BANCO:null,COTA:null,CLASSE:'daylight',
      METODO:'superfície de projeto × MDT — amostragem por célula',
      TOPOLOGIA:Math.hypot(f.geom[0][0]-f.geom.at(-1)[0],f.geom[0][1]-f.geom.at(-1)[1])<1e-6?'fechada':'aberta'}}));
  const apagadasNoMdt=cava2CasaContatos(inter,apagados,g);
  const retiradas=[...apagadasNoMdt.keys()].map(f=>f.geom);
  inter=contatosDaBruta??inter.filter(f=>!apagadasNoMdt.has(f));
  // a pista também é projeto, inclusive o trecho que sai do anel de fora (o início da rampa)
  const fill=(pistas||[]).filter(P=>P?.length>=3);let pistasMantidas=null;
  const mantidasDaPista=()=>pistasMantidas||(pistasMantidas=fill.flatMap(P=>GeoMineCavaTerrain.clipPolygon(P,g,{keepAbove:modoUp})));
  /* INTERSEÇÃO APAGADA NÃO DEIXA BURACO (20/12/2026, print IMG_1059 com dois furos na Recortada:
     "esses buracos que ficaram no meio da feição do DCE foi porque eu apaguei a interseção. Quando
     eu apagar a interseção, é sinal que eu não quero que ela apareça. Então não pode fazer nada ali,
     não pode deixar um buraco, tem que deixar como se fosse normal"). É o requisito de 22/11 ("se eu
     apagá-las o desenho bruto deve ser mantido"): GeoMineCavaTerrain.faces/heal dizem onde o desenho
     volta a valer. A chamada tinha saído do Recortar na versão de 08/12 — a linha apagada só deixava
     de ser desenhada e o furo ficava, agora sem linha nenhuma em volta. Onde a máscara vale: as
     faces do outro lado do contato entram na superfície (o MDT recortado de 0,20 m tem cota ali),
     as cristas, pés e rampas não são cortados, e a linha de contato que deixou de separar dois
     lados sai. O sólido não muda: ali o desenho está do lado de dentro do terreno, sem material. */
  let mask=null;
  if(retiradas.length&&guardarAreas){
    let cura=null;
    try{
      // sem a pista nas regiões, o trecho da rampa que sai do anel de fora ficava sem cura
      const F=GeoMineCavaTerrain.faces(poligonos.surface.concat(poligonos.floor,mantidasDaPista()),
        linhas.concat(fill.map(P=>({ring:P.map(q=>[q[0],q[1]])}))),g);
      cura=F?GeoMineCavaTerrain.heal(F,retiradas,{retained:inter.map(f=>f.geom)}):null;
    }catch(e){console.warn('Cava2: interseção apagada não pôde ser resolvida',e);}
    if(cura?.mask){
      mask=cura.mask;
      const lado=p=>{let x=0,y=0;for(const q of p){x+=q[0];y+=q[1];}return mask.at(x/p.length,y/p.length);};
      // o outro lado do contato: o projeto onde o MDT o cortava, só nas regiões em que o desenho volta a valer
      GeoMineCavaTerrain.intersect(linhas,g,{keepAbove:!modoUp,ramps:rampas,onPolygon:(p,t)=>{if(lado(p)>0)poligonos[t].push(p);}});
      // Os contatos conservados continuam sendo os limites do recorte.
    }
  }
  const feats=[],orig=typeof window!=='undefined'?window.sampleZbil:null,raspa=cava2Raspao(g),folga=.05;
  let cobertura=null;
  if(guardarAreas&&typeof GeoMineCavaTerrain.cover==='function'){
    try{cobertura=GeoMineCavaTerrain.cover(poligonos.surface.concat(poligonos.floor,mantidasDaPista()));}
    catch(e){console.warn('Cava2: cobertura das faces mantidas indisponível',e);}
  }
  const usaMascara=!!((mask||cobertura?.size)&&typeof orig==='function');
  if(usaMascara)window.sampleZbil=(gg,x,y)=>{
    if(gg!==g)return orig(gg,x,y);
    if(mask&&mask.at(x,y)>0)return modoUp?-1e9:1e9;      // interseção apagada: ali a linha do desenho não é cortada
    const t=orig(gg,x,y);
    if(cobertura?.size&&Number.isFinite(t)){
      const zs=cobertura.at(x,y);
      if(Number.isFinite(zs)&&(modoUp?t>zs-folga&&t-zs<=raspa:t<zs+folga&&zs-t<=raspa))return modoUp?zs-folga:zs+folga;
    }
    return t;};
  try{for(const f of cartografia||desenho)feats.push(...(cavaRecortaFeicaoNoMdt(f,g,modoUp,passo)||[]));}
  finally{if(usaMascara)window.sampleZbil=orig;}
  return {feats:feats.concat(inter),stats,poligonos,retiradas,raspa,mask};
}
function cava2RecortaLimitesNoMdt(design,d,R,g,modoUp,passo){
  if(typeof cavaRecortaFeicaoNoMdt!=='function')return [];
  const src=feicoesCartograficasDoDesign(design,n(d.baseZ),d)
    .filter(f=>f.props?.ELEMENTO==='Limite exterior');let fid=900001;
  return src.flatMap(f=>(cavaRecortaFeicaoNoMdt(f,g,modoUp,passo)||[]).map(q=>({...q,
    props:{...(f.props||{}),...(q.props||{}),FID:fid++,DESENHO:d.nome,DESIGN_ID:d.id,
      PROJETO:tipoNome(d.tipo),ELEMENTO:'Limite exterior',CLASSE:'rb31-limite',MDT:R.name||'MDT',
      ORIGEM:'Área 2D · Cava2 · limite exterior cortado pelo MDT'}})));
}
function cava2AreasCortadasNoMdt(design,d,R,g,modoUp,passo,poligonos){
  const out=[];let fid=1;
  const adiciona=(partes,props)=>{
    const validas=GeoMineCavaTerrain.mergePolygons(partes,g);if(!validas.length)return;
    out.push({geom:validas.map(p=>p.map(q=>q.slice(0,2)).concat([p[0].slice(0,2)])),
      zg:validas.map(p=>p.map(q=>q[2]).concat([p[0][2]])),multi:true,
      props:{...cava2Props(d,{COTA:null,ROTULO:'',ORDEM:1,BANCO:null,MDT:R.name||'MDT',
        ORIGEM:'Área 2D · Cava2 · superfície recortada pelo MDT',...props}),FID:fid++}});
  };
  adiciona(poligonos?.surface||[],{ELEMENTO:'Área projetada',CLASSE:'rb31-area'});
  adiciona(poligonos?.floor||[],{ELEMENTO:modoUp?'Topo':'Fundo',CLASSE:modoUp?'rb31-topo':'rb31-fundo'});
  for(const f of feicoesPreenchimentoDoDesign(design,n(d.baseZ),d).filter(f=>f.props?.ELEMENTO==='Rampa')){
    const points=f.geom.map((p,i)=>[p[0],p[1],f.zg?.[i]??f.props.COTA]);
    adiciona(GeoMineCavaTerrain.clipPolygon(points,g,{keepAbove:modoUp}),{...f.props,ORDEM:3});
  }
  return out;
}
function cava2PublicaPreenchimentoCortado(d,R,areas){
  if(saidaSuprimida(d,'cutFill'))return null;
  let F=camadaPreenchimentoCorteDoDesenho(d.id);
  if(!areas.length){if(F)removeCamadaGerada(F);return null;}
  if(!F){
    F=addLayer({sourceLayer:camadaPreenchimentoDoDesenho(d.id)||camadaDoDesenho(d.id)||R,name:nomeCamadaPreenchimentoCorte(d),gtype:'polygon',features:areas,
      fields:['FID','DESENHO','DESIGN_ID','PROJETO','ELEMENTO','COTA','ROTULO','ORDEM','BANCO','MDT','ORIGEM'],
      crs:d.crs||S.workCRS,color:d.tipo==='pilha'?'#9aa0a8':'#c9b18a',
      src:'Área 2D · Cava2 · preenchimento cortado pelo MDT'});
    F._cava2CutFillOf=d.id;F._cava2Role='cut-fill';cava2CamadaNova(d,'cutFill');
  }else{F.features=areas;F.crs=d.crs||F.crs||S.workCRS;F.name=nomeCamadaPreenchimentoCorte(d);}
  F._cava2MdtId=R.id;F._cava2Kind=d.tipo;F._cava2Managed=true;F.visible=treeCanShowAutomatically(F);
  estiloCamadaPreenchimento(F,areas);
  for(const c of F.sym.cats)c.weight=0;
  return F;
}
function publicaCorteMdt(d,design,silencioso,forcar,finalizar){
  const finalizado=!!(finalizar||d?.cutMdt),R=rasterDoDesenho(d),g=R?.d;
  if(!d||!g)return mostraBrutaSemCorte(d,'Escolha um MDT válido para calcular a interseção.',true);
  if(typeof GeoMineCavaTerrain?.intersect!=='function')
    return mostraBrutaSemCorte(d,'O algoritmo de interseção da cava não está disponível.',true);
  cava2SoltaIntersecaoSeLimiteMudou(d);
  if(saidaSuprimida(d,'intersection'))return null;
  cava2ReconciliaContatosDoDesenho(d);
  const L=camadaDoDesenho(d.id);if(!L)return null;
  const hash=hashCorteMdt(d,R,finalizado);
  if(!finalizado&&!forcar&&estado.cutHashes[d.id]===hash&&L._cava2MdtId===R.id){
    L._cava2BaseContato=cava2BaseDoContato(d,R);return L;
  }
  const src=feicoesFechadasParaIntersecao(design,n(d.baseZ),d);
  if(!src.length){
    cava2DefineContatos(L,[],null);estado.cutHashes[d.id]=null;
    if(!silencioso)status(d.nome+': desenhe primeiro um limite fechado.',true);
    return null;
  }
  const passo=Math.min(.75,Math.abs(n(g.cs,.5))*.5,Math.abs(n(g.csy,g.cs))*.5),modoUp=d.tipo==='pilha';let q;
  // Uma prévia deste mesmo projeto, cota e MDT já contém a escolha do usuário.
  // Se alguma exclusão veio da Recortada, ela ainda precisa ser conciliada com a Bruta.
  let contatosDaBruta=null;
  if(finalizado&&L._cava2MdtId===R.id&&L._cava2BaseContato&&
      (d.contatosApagados||[]).every(r=>r.em==='previa')){
    let ref=null;
    try{ref=JSON.parse(L._cava2BaseContato);}catch(_){}
    if(ref?.[0]===assinaturaMdt(R,false)&&ref[1]===d.tipo&&ref[2]===n(d.baseZ)&&
        cava2TextoReceita(L._cava2Engine)===cava2TextoReceita(d.engine)){
      const linhasBrutas=L.features.filter(cava2EhContato);
      if(linhasBrutas.every(f=>!f.multi))contatosDaBruta=linhasBrutas.map(f=>clone(f));
    }
  }
  const pistas=finalizado?feicoesPreenchimentoDoDesign(design,n(d.baseZ),d).filter(f=>['Rampa','Retorno'].includes(f.props?.ELEMENTO))
    .map(f=>f.geom.map((p,i)=>[p[0],p[1],f.zg?.[i]??f.props.COTA])):[];
  try{q=cava2RecortaSuperficieNoMdt(feicoesCompativeisCorte(src),g,modoUp,passo,finalizado,cava2RampasParaIntersecao(design,n(d.baseZ)),d.contatosApagados,pistas,finalizado?feicoesCartograficasDoDesign(design,n(d.baseZ),d).filter(f=>['Pé','Crista','Rampa','Retorno'].includes(f.props?.ELEMENTO)&&!(d.apagadas||[]).includes(f._cava2Key)):null,contatosDaBruta);}
  catch(e){console.error('Interseção Área 2D × MDT',e);return mostraBrutaSemCorte(d,
    `Falha ao calcular a interseção com “${R.name}”: ${e.message||e}`,true);}
  const normalizadas=normalizaCorteMdt(q?.feats,d,R);
  const inter=normalizadas.filter(cava2EhContato);
  cava2ChavesContato(inter,finalizado?[]:L.features.filter(cava2EhContato));
  if(!inter.length&&!q?.retiradas?.length&&(!finalizado||!normalizadas.length)){
    cava2DefineContatos(L,[],R.id,cava2BaseDoContato(d,R));estado.cutHashes[d.id]=hash;
    if(!silencioso)status(d.nome+': a superfície desenhada não encontra cotas válidas de “'+R.name+'” nesta extensão.',true);
    return null;
  }
  if(!finalizado){
    cava2DefineContatos(L,inter,R.id,cava2BaseDoContato(d,R));estado.cutHashes[d.id]=hash;
    if(!silencioso&&typeof refreshUI==='function')refreshUI();
    return L;
  }
  // O corte completo alimenta a Recortada e o MDT sem criar uma camada temporária na árvore.
  const todas=normalizadas.filter(f=>!cava2EhContato(f)).concat(inter);
  const C={features:todas,crs:L.crs,groupId:L.groupId,_cava2Kind:d.tipo,_cava2ContatosRetirados:q.retiradas};
  estiloCamada(C,todas);
  if(L.sym?.mode==='cat'&&L.sym.field==='ELEMENTO')cava2CopiaAparencia(L,C);
  const ramps=pistas.flatMap(P=>GeoMineCavaTerrain.clipPolygon(P,g,{keepAbove:modoUp}));
  // mask: onde a pessoa apagou a interseção o desenho segue valendo (ver cava2RecortaSuperficieNoMdt)
  C._cava2CutSurface={surface:q.poligonos.surface,floor:q.poligonos.floor,ramps,mask:q.mask||null};
  return C;
}

function limpaCamadasDoDesenho(){
  clearTimeout(estado.syncTimer);estado.syncTimer=0;const d=desenhoAtual();if(!d)return false;
  d.engine=leEstadoMotor();estado.cutHashes[d.id]=null;d.apagadas=[];d.contatosApagados=[];cava2AtualizaBotaoApagadas();
  const removidas=[camadaDoDesenho(d.id),camadaPreenchimentoDoDesenho(d.id),camadaCorteDoDesenho(d.id),
    camadaPreenchimentoCorteDoDesenho(d.id)].filter(Boolean);
  removidas.forEach(removeCamadaGerada);salvaRegistroLocal();if(typeof refreshUI==='function')refreshUI();atualizaContexto();
  status(`${d.nome}: desenho e ${removidas.length} camada(s) gerada(s) removidos.`+(desenhoSemNada(d)?' A aba ficou vazia: toque de novo na lixeira para excluí-la.':''));
  try{if(S._view==='v3d'&&typeof v3Auto==='function')v3Auto();}catch(e){}return true;
}
function renomeiaAtual(nome){
  const d=desenhoAtual();if(!d)return;
  const nomeAntes=d.nome;
  const gruposAntes={bruta:cava2NomeGrupo(d,'bruta'),recortada:cava2NomeGrupo(d,'recortada')};
  d.nome=nomeUnico(nome||proximoNome(d.tipo),d.id);cava2RenomeiaGrupos(d,gruposAntes);
  const e=document.getElementById('cava2Name');if(e)e.value=d.nome;
  const L=camadaDoDesenho(d.id),F=camadaPreenchimentoDoDesenho(d.id),C=camadaCorteDoDesenho(d.id),
    CF=camadaPreenchimentoCorteDoDesenho(d.id);
  if(L)L.name=nomeCamada(d);if(F)F.name=nomeCamadaPreenchimento(d);if(C)C.name=nomeCorteMdt(d,rasterDoDesenho(d));
  if(CF)CF.name=nomeCamadaPreenchimentoCorte(d);
  const resultado=camadasResultadoCava(d);if(resultado.line)resultado.line.name=`${d.nome} — Recortada`;
  if(resultado.fill)resultado.fill.name=`${d.nome} — Recortada · áreas`;
  for(const camada of [L,F,C,CF,resultado.line,resultado.fill]){
    for(const f of camada?.features||[])if(f.props?.DESENHO===nomeAntes)f.props.DESENHO=d.nome;
  }
  for(const r of produtosDoRecorte(d).rasters){
    if(r.name.startsWith(nomeAntes+' — '))r.name=d.nome+r.name.slice(nomeAntes.length);
  }
  if(typeof refreshUI==='function')refreshUI();
  renderAbas();salvaRegistroLocal();atualizaContexto();
  window.GeoMineSessionAutosave?.markDirty?.('nome do desenho da cava');
  window.GeoMineWorkspaceResume?.request();
  status(`Desenho renomeado para “${d.nome}”.`);
}
function sincronizaCamadas(manual){
  clearTimeout(estado.syncTimer);estado.syncTimer=0;const A=api(),d=desenhoAtual();
  if(!A||!d){if(manual)status('A área 2D ainda está carregando.',true);return false;}
  if(d.somenteRecortada||d.variante==='recortada'){atualizaContexto();return true;}
  salvaAtual(false);const R=rasterDoDesenho(d);
  if(R)normalizaCotaDesenho(d,R);
  const design=designRuntime(d),L=publicaDesenho(d,design,true),
    C=R?publicaCorteMdt(d,design,true,false,!!d.cutMdt):null;
  if(manual)reconstroiCamadasAusentes();if(typeof refreshUI==='function')refreshUI();
  try{if(typeof layoutSeVisivel==='function')layoutSeVisivel();}catch(e){}
  try{if(S._view==='v3d'&&typeof v3Auto==='function')v3Auto();}catch(e){}
  const total=L?.features?.length||0,ni=(C||L)?.features?.filter(cava2EhContato).length||0;
  salvaRegistroLocal();sincronizaSeletorMdtMotor(d,null,{redraw:false,force:!!manual});
  atualizaContexto();
  status(total?`${d.nome}: estilo da aba Cava publicado no Mapa 2D/Layout · ${ni} interseção(ões) dinâmica(s)${d.cutMdt?' · corte final ativo':''}.`:
    `${d.nome}: desenhe um limite fechado para criar a camada.`,manual&&!total);return true;
}
function reconstroiCamadasAusentes(){
  const ativoId=estado.desenhoId,ativo=desenhoAtual();
  let recarregou=false;
  for(const d of estado.desenhos){
    /* as camadas de preenchimento não são mais geradas: a falta delas não é falta de sincronização */
    const bruta=camadaDoDesenho(d.id),faltaBruta=!bruta,
      faltaIntersecao=!saidaSuprimida(d,'intersection')&&!!rasterDoDesenho(d)&&bruta?._cava2MdtId!==d.mdtId;
    if((!faltaBruta&&!faltaIntersecao)||!d.engine)continue;
    recarregou=true;carregaMotor(d);const design=designRuntime(d);if(faltaBruta)publicaDesenho(d,design,true);
    if(d.mdtId)publicaCorteMdt(d,design,true,true,!!d.cutMdt);
  }
  estado.desenhoId=ativoId;if(recarregou&&ativo)carregaMotor(ativo);configuraMdtNoMotor();
}
function migraEstado(st){
  if(st?.version===2&&Array.isArray(st.designs))return clone(st);
  if(!st&&typeof S!=='undefined'){
    const layers=(S.layers||[]).filter(L=>L._cava2DesignId&&L.gtype==='line');
    if(layers.length){
      const designs=layers.map(L=>({id:L._cava2DesignId,nome:String(L.name||'Desenho 2D').replace(/^(Cava|DCE)\s+—\s+/i,''),
        tipo:L._cava2Kind==='pilha'?'pilha':'cava',engine:clone(L._cava2Engine)||null,baseZ:0,
        crs:L.crs||S.workCRS,fonte:null,criadoEm:new Date().toISOString()}));
      return {version:2,activeId:designs[0].id,seq:estado.seq,painelFechado:true,designs};
    }
  }
  const designs=[],e=clone(st?.engine)||null;
  if(e?.bases?.cava)designs.push({...novoRegistro('cava','Cava 1'),engine:clone(e),baseZ:n(st?.baseZ),crs:st?.crs||S.workCRS,fonte:clone(st?.fonte)||null});
  if(e?.bases?.pilha)designs.push({...novoRegistro('pilha','DCE 1'),engine:clone(e),baseZ:n(st?.baseZ),crs:st?.crs||S.workCRS,fonte:clone(st?.fonte)||null});
  if(!designs.length)designs.push(novoRegistro('cava','Cava 1'));
  return {version:2,activeId:designs[0].id,seq:estado.seq,painelFechado:true,designs};
}


function camadasResultadoCava(d){
  const id=d?.resultadoCorte?.id,ls=id?(S.layers||[]).filter(L=>L._cava2CutSnapshotId===id&&(!L._cava2CutSnapshotOf||L._cava2CutSnapshotOf===d.id)):[];
  return {line:ls.find(L=>L._cava2SnapshotRole==='line'),fill:ls.find(L=>L._cava2SnapshotRole==='fill')};
}
function aplicaVarianteCava(d){
  const A=api(),D=doc2D();if(!d||!A||!D)return;
  const cut=d.variante==='recortada'&&resultadoCavaDisponivel(d),key=`${d.id}/${cut}/${d.resultadoCorte?.id||''}`;
  if(S._view==='cava2'&&estado.outputKey!==key){
    estado.outputKey=key;
    for(const L of S.layers||[]){
      let show;
      if(L._cava2DesignId===d.id||L._cava2CutOf===d.id)show=!cut;
      if(L._cava2CutFillOf===d.id)show=false;
      if(L._cava2CutSnapshotOf===d.id)show=cut&&L._cava2CutSnapshotId===d.resultadoCorte?.id;
      if(show)show=treeCanShowAutomatically(L);
      if(show!==undefined&&L.visible!==show){L.visible=show;if(typeof drawLayer==='function')drawLayer(L);}
    }
    const {rasters}=produtosDoRecorte(d),source=rasterDoDesenho(d);
    const superficie=rasters.find(r=>r.src?.kind!=='cava2-clipped-terrain'&&String(r.id)===String(d.resultadoCorte?.surfaceId))
      ||rasters.find(r=>r.src?.kind==='cava2-clipped');
    for(const r of rasters){
      const visible=cut&&r===superficie&&treeCanShowAutomatically(r);
      r.visible=visible;if(visible)cava2GaranteDesenhoDoRaster(r);
      if(r.overlay)r.overlay.setOpacity(visible?(r.style?.opacity??1):0);
      if(typeof syncDemTiles==='function')syncDemTiles(r);
    }
    if(source&&!rasters.includes(source)&&d.resultadoCorte){source.visible=!cut&&d.resultadoCorte.sourceVisible!==false&&treeCanShowAutomatically(source);
      cava2GaranteDesenhoDoRaster(source);
      if(source.overlay)source.overlay.setOpacity(source.visible?(source.style?.opacity??1):0);
      if(typeof syncDemTiles==='function')syncDemTiles(source);}
    if(cut){A.sel=null;A.setTool('mover');S.activeId=camadasResultadoCava(d).line?.id??S.activeId;}
  }
  D.body.classList.toggle('ccmgis-cut-preview',cut);
  /* a lixeira fica ligada nas duas subabas: na Bruta limpa o desenho, na Recortada apaga a Recortada */
  const lixeira=D.getElementById('b_limpar');
  if(lixeira){
    const texto=cut?'Excluir a Recortada e seus produtos':desenhoSemNada(d)?'Excluir este desenho vazio':'Limpar desenho';
    lixeira.title=texto;lixeira.setAttribute('aria-label',texto);lixeira.dataset.tooltip=texto;
    if((!d.somenteRecortada||d.brutaExcluida)&&lixeira.dataset.cutDisabled!=null){lixeira.disabled=lixeira.dataset.cutDisabled==='1';delete lixeira.dataset.cutDisabled;}
  }
  // projeto que só tem a Recortada (pacote exportado do desenho): não há Bruta para onde voltar,
  // então ali a lixeira continua desligada e a exclusão segue sendo pela árvore de camadas.
  // Bruta excluída pelo ✕ da aba (brutaExcluida): a lixeira apaga a Recortada e a aba sai junto;
  // o Recortar fica desligado, porque não há desenho para recortar de novo.
  // Bruta recém-excluída pelo ✕: a aba que sobra é a Recortada, onde o motor fica travado — o ↶ da
  // barra continua ligado enquanto essa exclusão for a última ação, para a pessoa poder voltar atrás.
  const ultima=S.undo?.at(-1),voltaBruta=cut&&ultima?.t==='cava2RawDeleted'&&ultima.project===S.projectId;
  const liberados=new Set(['ccmgis_fatia','ccmgis_mais','t_mover','t_cava','t_pilha','b_ajustar','b_grade','b_png','b_dxf','ccmgisPainelCorner','ccmgisEmpolamento','cava2Basemap',
    ...(!d.somenteRecortada?['ccmgis_cortar_cava','b_limpar']:d.brutaExcluida?['b_limpar']:[]),...(voltaBruta?['b_desfazer']:[])]);
  if(voltaBruta){const u=D.getElementById('b_desfazer');if(u){delete u.dataset.cutDisabled;u.disabled=false;}}
  for(const el of D.querySelectorAll('button,input,select,textarea')){
    if(liberados.has(el.id)||el.closest('.cava-number')?.querySelector('#ccmgisEmpolamento'))continue;
    if(cut){if(el.dataset.cutDisabled==null)el.dataset.cutDisabled=el.disabled?'1':'0';el.disabled=true;}
    else if(el.dataset.cutDisabled!=null){el.disabled=el.dataset.cutDisabled==='1';delete el.dataset.cutDisabled;}
  }
  if(!D.documentElement.dataset.cutGuard){
    D.documentElement.dataset.cutGuard='1';
    D.addEventListener('keydown',e=>{
      if(desenhoAtual()?.variante!=='recortada')return;
      if(e.target.id==='cava2Basemap' || e.target.closest?.('.cava-number')?.querySelector('#ccmgisEmpolamento'))return;
      if((e.ctrlKey||e.metaKey)&&!['z','y'].includes(e.key.toLowerCase()))return;
      if(e.key!=='Tab'){e.preventDefault();e.stopImmediatePropagation();}
    },true);
    D.addEventListener('click',e=>{
      const atual=desenhoAtual();
      if(atual?.variante!=='recortada'){
        // Bruta sem nada desenhado: não há o que limpar — a lixeira exclui o próprio desenho (a aba)
        if(atual&&e.target.closest('#b_limpar')&&desenhoSemNada(atual)){e.preventDefault();e.stopImmediatePropagation();removeDesenhoVazio(atual);}
        return;
      }
      if(e.target.closest('#b_dxf')){e.preventDefault();e.stopImmediatePropagation();exportaDxfRecortado();}
      // o "Limpar desenho" do motor apagaria a Bruta: nesta subaba a lixeira apaga só a Recortada
      else if(e.target.closest('#b_limpar')){e.preventDefault();e.stopImmediatePropagation();apagaRecortadaAtual();}
    },true);
  }
}
/* LIXEIRA NA RECORTADA (28/11/2026, print IMG_0300, com a lixeira desligada circulada: "botão não
   está apto, tenho que poder apagar aqui também quando quiser"). Na Recortada o motor fica
   travado — o corte é um resultado congelado — e a lixeira ia junto com os demais botões. Agora
   ela fica ligada e apaga a Recortada deste desenho: as linhas recortadas e o MDT recortado,
   pelo mesmo caminho da árvore de camadas (deleteVectorLayer/deleteRaster), para o Desfazer do
   app trazer tudo de volta. O desenho Bruta não é tocado: o "Limpar desenho" do motor, que
   apagaria a Bruta, nunca roda nesta subaba (o clique é interceptado em aplicaVarianteCava). */
function apagaRecortadaAtual(){
  const d=desenhoAtual();return d?.variante==='recortada'&&apagaConjuntoRecortado(d);
}
/* LIXEIRA NUM DESENHO VAZIO (28/11/2026, print IMG_0301, subaba "Bruta DCE 2" com a dica "Limpar
   desenho" à vista: "e aqui não está funcionando"). Um desenho sem limite não tem o que limpar, e
   como também não tem camada na árvore não havia por onde excluí-lo: a aba vazia ficava para
   sempre. Agora, com o desenho já vazio, a lixeira exclui o próprio desenho (a aba). Com limite
   ou bancadas ela continua limpando o desenho, como sempre — um segundo toque exclui a aba.
   "Vazio" é sem nada mesmo: sem limite no motor, sem limite sendo desenhado, sem camada gerada e
   sem Recortada. */
function desenhoSemNada(d){
  const A=api();if(!d||!A||d.somenteRecortada||estado.busyCut||d.id!==estado.desenhoId)return false;
  if(Object.values(A.objs||{}).some(o=>o?.base?.length)||A.drawingInProgress)return false;
  return !(camadaDoDesenho(d.id)||camadaCorteDoDesenho(d.id)||resultadoCavaDisponivel(d));
}
function removeDesenhoVazio(d){
  const idx=estado.desenhos.indexOf(d);if(idx<0||!desenhoSemNada(d))return false;
  clearTimeout(estado.syncTimer);estado.syncTimer=0;
  const nome=d.nome;
  cava2RemoveGruposVazios(d);
  estado.desenhos.splice(idx,1);delete estado.cutHashes[d.id];
  const proximo=estado.desenhos[Math.min(idx,estado.desenhos.length-1)]||null;
  estado.desenhoId=proximo?.id||null;estado.outputKey=null;
  if(proximo)aplicaDesenho(proximo,false);else{limpaMotorSemDesenho();atualizaContexto();}
  renderAbas();salvaRegistroLocal();if(typeof refreshUI==='function')refreshUI();
  try{window.GeoMineSessionAutosave?.markDirty('desenho vazio excluído');}catch(e){}
  try{window.GeoMineWorkspaceResume?.request();}catch(e){}
  const msg=`Desenho “${nome}” excluído: estava vazio.`+(proximo?'':' Crie outro em ＋ Nova.');
  status(msg);if(typeof toast==='function')toast(msg);
  return true;
}
function arquivoCava(d){return String(d.nome||'Cava').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_')+'.ccmgis';}
function comandoVetorialCava(command){
  if(S._view!=='cava2')return false;
  if(['simplif','densif','suaviz'].includes(command))return editaGeometriaCava(command);
  const d=desenhoAtual(),A=api();
  if(!d||!A)return true;
  if(d.variante==='recortada'){toast('Abra a subaba Bruta para editar o desenho da cava/DCE.');return true;}
  if(command==='undo'||command==='redo'){A[command]();return true;}
  if(['sel','vadd','vdel','vmove'].includes(command)){
    A.activateExternalTool('vertex',d.tipo);
    toast(command==='vadd'?'Toque no + de um segmento para inserir um vértice.':
      command==='vdel'?'Toque duas vezes no vértice para apagá-lo.':'Selecione a linha e arraste seus vértices.');
  }
  return true;
}
function editaGeometriaCava(command){
  const d=desenhoAtual(),A=api();
  if(!d||!A){toast('Aguarde o carregamento da Cava.');return true;}
  if(d.variante==='recortada'){toast('Abra a subaba Bruta para editar o desenho da cava/DCE.');return true;}
  const names={simplif:'Simplificar',densif:'Densificar',suaviz:'Suavizar'},name=names[command];
  if(!name)return false;
  let target;
  try{
    target=A.vectorEditTarget();
    const projection=proj4(d.crs||S.workCRS).oProj;
    if(projection.projName==='longlat'||Math.abs((projection.to_meter||1)-1)>1e-9)
      throw Error('A Cava precisa de um CRS projetado em metros para editar as linhas.');
  }catch(e){toast(e.message);return true;}
  let bg=document.getElementById('cavaVectorModal');
  if(!bg){
    bg=document.createElement('div');bg.id='cavaVectorModal';bg.className='modal-bg';
    bg.innerHTML=`<div class="modal" style="width:min(420px,94vw)">
      <div class="modal-h"><b id="cavaVectorTitle"></b><div style="flex:1"></div><button class="tbtn" id="cavaVectorClose">Fechar</button></div>
      <div class="modal-b"><div id="cavaVectorTarget" class="hout"></div>
      <label class="field" for="cavaVectorValue" id="cavaVectorLabel"></label><input type="number" id="cavaVectorValue">
      <div class="hint">Linha-base e bancadas vinculadas do bloco selecionado.</div>
      <div id="cavaVectorResult" role="status"></div>
      <button class="tbtn" id="cavaVectorApply" style="width:100%;justify-content:center;margin-top:12px;background:var(--amber);color:#1a1206"></button></div></div>`;
    document.body.appendChild(bg);
    document.getElementById('cavaVectorClose').onclick=()=>bg.classList.remove('on');
  }
  const value=document.getElementById('cavaVectorValue'),result=document.getElementById('cavaVectorResult'),
    button=document.getElementById('cavaVectorApply'),before=A.estadoAtual(),block=target.alvo.split('#')[1];
  document.getElementById('cavaVectorTitle').textContent=`${name} · ${d.nome}`;
  document.getElementById('cavaVectorTarget').textContent=`${block?'Bloco '+(+block+1):'Bloco inicial'} · ${target.points.length} vértices`;
  document.getElementById('cavaVectorLabel').textContent=command==='simplif'?'Tolerância (m)':command==='densif'?'Distância máxima entre vértices (m)':'Iterações';
  value.value=command==='densif'?5:command==='simplif'?.5:1;
  value.min=command==='suaviz'?1:.001;value.max=command==='suaviz'?5:'';value.step=command==='suaviz'?1:.1;
  result.textContent='';button.textContent=name;button.disabled=false;
  button.onclick=async()=>{
    button.disabled=true;result.textContent='Atualizando o desenho…';
    try{
      const amount=Number(value.value.replace(',','.'));
      if(!Number.isFinite(amount)||amount<=0||(command==='suaviz'&&(!Number.isInteger(amount)||amount>5)))throw Error('Informe um valor válido.');
      await new Promise(resolve=>setTimeout(resolve,20));
      if(S._view!=='cava2'||desenhoAtual()!==d||api()!==A||A.estadoAtual()!==before)throw Error('O desenho mudou. Feche e abra o comando novamente.');
      const points=target.points,layer={gtype:'polygon',crs:d.crs||S.workCRS},feature={geom:points.map(p=>[p.x,p.y]),props:{}};
      let output;
      if(command==='simplif')output=GeoMineSimplify.simplifyFeature(layer,feature,amount).feature.geom;
      else if(command==='suaviz'){
        if(points.length*2**amount>20000)throw Error('Reduza as iterações: a linha-base ultrapassaria 20 mil vértices.');
        output=GeoMineSmooth.smoothFeature(layer,feature,amount).feature.geom;
      }else{
        const counts=points.map((p,i)=>{const q=points[(i+1)%points.length];return Math.max(1,Math.ceil(Math.hypot(q.x-p.x,q.y-p.y)/amount));});
        if(counts.reduce((s,n)=>s+n,0)>20000)throw Error('Aumente a distância: a linha-base ultrapassaria 20 mil vértices.');
        output=[];points.forEach((p,i)=>{const q=points[(i+1)%points.length],n=counts[i];
          for(let j=0;j<n;j++)output.push([p.x+(q.x-p.x)*j/n,p.y+(q.y-p.y)*j/n]);});
      }
      const change=A.replaceBasePoints(target.alvo,output.map(p=>({x:p[0],y:p[1]})));
      salvaAtual(false);window.GeoMineWorkspaceResume?.request();
      const message=`${d.nome} · ${name}: ${change.before} → ${change.after} vértices${change.changed?' · bancadas atualizadas':''}.`;
      toast(message);cmdLog(message,'info');bg.classList.remove('on');estado.frame.focus();
    }catch(e){result.textContent=e.message||String(e);}
    finally{button.disabled=false;}
  };
  bg.classList.add('on');value.focus();value.select();return true;
}
function projetoDaCava(d){
  salvaAtual(false);
  d.exportProjectId=d.exportProjectId||`cava-${crypto.randomUUID()}`;
  const bruta=camadaDoDesenho(d.id),linha=camadasResultadoCava(d).line;
  const layers=[bruta,linha].filter(Boolean),surfaceId=d.resultadoCorte?.surfaceId;
  const source=S.rasters.find(r=>r.id===surfaceId)?.src?.sourceRasterId??d.resultadoCorte?.mdtId;
  const terrainId=source!=null&&String(source)!==String(surfaceId)?source:null;
  const all=projectData({borrowGeometry:true,layerIds:layers.map(l=>l.id),rasterIds:[surfaceId,terrainId].filter(id=>id!=null)});
  const savedDesign={...clone(d),mdtId:terrainId,variante:'recortada'};
  delete savedDesign.grupos;
  const solidos=(all.solidos||[]).filter(s=>s.id===d.resultadoCorte?.solidId).map(s=>({...s,visible:false,groupId:null}));
  const data={app:'ALAGIS',v:1,savedAt:new Date().toISOString(),projectId:d.exportProjectId,
    projectFileName:arquivoCava(d),projectMeta:{name:d.nome},workCRS:d.crs||S.workCRS,
    screen:all.screen,groups:[],layers:all.layers.map(l=>({...l,groupId:null,visible:l.id===linha?.id,treeEyeOff:false})),
    rasters:all.rasters.map(r=>({...r,groupId:null,visible:r.rid===surfaceId,treeEyeOff:false})),solidos,
    img:null,wms:[],plates:[],cava2:{version:2,activeId:d.id,seq:estado.seq,
      painelFechado:estado.painelFechado,nomeSeq:clone(estado.nomeSeq),recorteSeq:clone(estado.recorteSeq),mdtTrabalhoId:terrainId,designs:[savedDesign]}};
  data.stack=[...data.layers.map(l=>'L:'+l.id),...data.rasters.map(r=>'R:'+r.rid),...solidos.map(s=>'S:'+s.id)];
  return data;
}
function exportaDxfRecortado(){
  const d=desenhoAtual(),L=camadasResultadoCava(d).line;if(!L)return;
  const lines=['0','SECTION','2','HEADER','9','$INSUNITS','70','6','0','ENDSEC','0','SECTION','2','ENTITIES'];
  for(const f of L.features||[]){
    const parts=f.multi?f.geom:[f.geom],zs=f.multi?f.zg:[f.zg],layer=String(f.props?.ELEMENTO||'Cava').replace(/[^a-zA-Z0-9_]/g,'_');
    parts.forEach((pts,j)=>{
      lines.push('0','POLYLINE','8',layer,'66','1','70','8');
      pts.forEach((p,i)=>lines.push('0','VERTEX','8',layer,'10',String(p[0]),'20',String(p[1]),'30',String(zs[j]?.[i]??f.props?.COTA??0),'70','32'));
      lines.push('0','SEQEND');
    });
  }
  lines.push('0','ENDSEC','0','EOF');download(new Blob([lines.join('\r\n')],{type:'application/dxf'}),`${d.nome} — Recortada.dxf`);
}

function enquadraCamadaNaCava(bounds){
  const A=api(),cv=doc2D()?.getElementById('cv');
  if(!A || !cv?.clientWidth || !cv.clientHeight)return false;
  const crs=estado.crs||S.workCRS;
  const cantos=[bounds.getNorthWest(),bounds.getNorthEast(),bounds.getSouthWest(),bounds.getSouthEast()]
    .map(q=>fromWGS(crs,q.lng,q.lat));
  if(!cantos.every(q=>q.every(Number.isFinite)))return false;
  const x=cantos.map(q=>q[0]), y=cantos.map(q=>q[1]);
  const oeste=Math.min(...x),leste=Math.max(...x),sul=Math.min(...y),norte=Math.max(...y);
  const w=cv.clientWidth,h=cv.clientHeight,dx=leste-oeste,dy=norte-sul;
  // Para um ponto isolado, enquadrar a vizinhança em vez de ampliar até o limite.
  const ponto=dx<1e-8&&dy<1e-8, vizinhanca=crs==='EPSG:4326' ? .0003 : 30;
  const escala=Math.min(1e4,.88*Math.min(w/(ponto?vizinhanca:dx),h/(ponto?vizinhanca:dy)));
  if(!(escala>0&&Number.isFinite(escala)))return false;
  A.setView({escala,ox:w/2-(oeste+leste)*escala/2,oy:h/2+(sul+norte)*escala/2,vistaManual:true});
  agendaFundoCava();return true;
}
// O desenho e a faixa de comandos vivem em documentos diferentes.
window.addEventListener('keydown',e=>{
  if(S._view==='cava2' && desenhoAtual()?.variante==='bruta' &&
     !e.target?.closest?.('dialog,[role="dialog"],.modal-bg,.modal-backdrop'))
    api()?.atalhoHistoricoCava(e);
},true);
// Read the same calculated objects used by the Cava results panel. An inactive design is
// regenerated in a disposable copy of the engine so its selection, history and terrain stay intact.
function presentationDesigns(){
  if(estado.ready)return estado.desenhos;
  if(Array.isArray(estado.projetoPendente?.designs))return estado.projetoPendente.designs;
  // A legacy project can store the recipe on its published drawing layer.
  return (S.layers||[]).filter(l=>l._cava2DesignId&&l._cava2Engine&&l.gtype==='line').map(l=>({
    id:l._cava2DesignId,nome:(l.features?.[0]?.props?.DESENHO||l.name).replace(/ — Bruta$/i,''),
    engine:l._cava2Engine,tipo:l._cava2Kind==='pilha'?'pilha':'cava',crs:l.crs
  }));
}
async function presentationBenchResults(d,includeSurface=false){
  function read(A){
    return A.alvos().filter(k=>A.tipoDe(k)===d.tipo&&A.objs[k]?.base?.length).map(k=>{
      const o=A.objs[k],a=o.design,p=A.parametrosDe(k);
      return {key:k,surface:includeSurface&&a?GeoMineCavaTerrain.presentationFaces(a,n(d.baseZ)):null,volume:a?.vol,banks:a?.nBancos,strings:a?.aneis?.length,base:a?.areaBase,limit:a?.areaFinal,
        rampLength:a?.rampaDesenv,grade:a?.gradEfetivo,radius:a?.raioMinReal,error:o.erro,
        bench:p?.banco,berm:p?.berma,angle:p?.face,road:p?.rampaOn?p.rampaL:null};
    });
  }
  if(estado.ready&&estado.desenhoId===d.id&&d.variante!=='recortada'&&api())return read(api());
  if(!d.engine)return [];
  const frame=document.createElement('iframe');frame.hidden=true;frame.dataset.gmPresentationEngine='';frame.title='Cálculo da apresentação';
  try{
    await new Promise((resolve,reject)=>{
      const t=setTimeout(()=>reject(Error('O motor de bancadas demorou para carregar.')),12000);
      frame.onload=()=>{clearTimeout(t);resolve();};
      frame.srcdoc=fontePreparada().replace(/<link\b[^>]*>/gi,'');
      document.body.append(frame);
    });
    const A=frame.contentWindow.__api;
    if(!A)throw Error('O motor da cava não carregou.');
    const saved=typeof d.engine==='string'?JSON.parse(d.engine):d.engine;
    const state=saved.bases?{c:{b:saved.bases.cava,a:saved.ancs?.cava,o:saved.ovs?.cava},p:{b:saved.bases.pilha,a:saved.ancs?.pilha,o:saved.ovs?.pilha},v:saved.vals,k:saved.chks,d:saved.dirs,s:saved.sec}:saved;
    A.limpaCadeia();A.aplicaEstado(JSON.stringify(state));A.regen();
    return read(A);
  }finally{frame.remove();}
}

window.CCMGISCava2={open:abre,close:fecha,importSelected:importaSelecionada,presentationDesigns,presentationBenchResults,fitBounds:enquadraCamadaNaCava,
  exportToMap:()=>sincronizaCamadas(true),syncLayers:()=>sincronizaCamadas(true),snapshot,
  restoreProjectState:aplicaEstadoProjeto,frame:()=>estado.frame,state:estado,
  setBasemap:selecionaFundoCava,getBasemap:fundoCava,refreshBasemap:atualizaFundoCava,syncOrthoOpacity:sincronizaOpacidadeOrtoCava,_basemapPlan:planoFundoCava,
  openMiningMode:abreModoCava,newDesign:criaNovoDesenho,selectDesign:trocaDesenho,
  selectVariant:variante=>trocaDesenho(estado.desenhoId,variante),cutProject:()=>projetoDaCava(desenhoAtual()),
  lineLayer:d=>camadaDoDesenho(d?.id),outputRemoved:saidaSuprimida,
  syncTheme:aplicaTemaNoMotor,syncStyles:sincronizaEstilosDaCamada,
  rulerActive:()=>!!estado.regua,rulerSync:sincronizaReguaDaCava,rulerClosed:reguaDaCavaFechada,rulerHint:instrucaoDaReguaNaCava,rulerLeave:reguaAoSairDaCava,
  editGeometry:editaGeometriaCava,vectorCommand:comandoVetorialCava,
  openRaw:abreBrutaNaCava,rawForGroup:desenhoBrutoDoGrupo,contactsForVolume:contatosParaCubagem,cutForGroup:desenhoDoGrupoRecortado,cutForOutput:desenhoDaSaidaRecortada,deleteCut:id=>apagaConjuntoRecortado(registrosDeRecorte().find(d=>d.id===id)),undoCutDeletion:desfazExclusaoRecorte,deleteCutResult:apagaRecortadaAtual,deleteEmptyDesign:()=>removeDesenhoVazio(desenhoAtual()),isEmptyDesign:()=>desenhoSemNada(desenhoAtual()),
  deleteTab:excluiAbaAtual,deleteRaw:()=>excluiBruta(desenhoAtual()),undoRawDeletion:desfazExclusaoBruta,
  beforeLayerDelete:preparaExclusaoCamada,onLayerDeleted:removeDesenhoDaCamada,
  restoreLayerDeletion:restauraExclusaoCamada,chooseWorkMdt:selecionaMdtTrabalho,
  beforeRasterDelete:preparaExclusaoRaster,onRasterDeleted:(R,snapshot)=>registraExclusaoSaida(snapshot),
  restoreRasterDeletion:(snapshot,R)=>restauraExclusaoSaida(snapshot),
  canDraw:()=>!!rasterDoDesenho(desenhoAtual()),
  startDrawing:iniciaDesenho,
  cutCurrent:()=>cortaMdtAtual(true),clearActiveCut:removeCorteMdt,requireWorkMdt:exigeMdt,
  blackLines:cava2LinhasPretas,lineDefinitions:cava2DefinicoesLinha,terrainContactStyle:CAVA2_CONTATO,terrainContactLabel:cava2NomeContato,isTerrainContact:cava2ContatoNoMapa,
  _featuresFromDesign:feicoesDoDesign,_fillFeaturesFromDesign:feicoesPreenchimentoDoDesign,_intersectionFeaturesFromDesign:feicoesFechadasParaIntersecao,getFillLayer:id=>camadaPreenchimentoDoDesenho(id),getCutFillLayer:id=>camadaPreenchimentoCorteDoDesenho(id),_reduceContextPath:reduzCaminhoPreservandoForma};
})();
