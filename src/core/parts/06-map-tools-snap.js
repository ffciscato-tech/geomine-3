/* ============================================================================
   MAPA
   ========================================================================== */
// Os seis desenhos da paleta do Layout também identificam os mesmos provedores nas outras vistas.
function gmModeloDeFundo(nome){
  return document.querySelector('#layoutBasemapControl [data-lo-basemap="'+CSS.escape(nome)+'"]');
}
function gmNomesDeFundos(){
  return Array.from(document.querySelectorAll('#layoutBasemapControl [data-lo-basemap]'),b=>b.dataset.loBasemap);
}
function gmDecoraOpcaoDeFundo(label,nome){
  const modelo=gmModeloDeFundo(nome),icone=modelo?.querySelector('svg');
  if(!icone)return; // As ortofotos do projeto continuam identificadas pelo nome próprio.
  const radio=label.querySelector('input[type=radio]');
  radio.setAttribute('aria-label',nome);
  label.classList.add('gm-base-option','lo-compacto');
  label.dataset.fundo=nome;
  label.dataset.tooltip=nome;
  radio.nextElementSibling.replaceWith(icone.cloneNode(true));
}

function initMap(){
  const _rz=(()=>{ try{ return +prefsGet().rodaZoom||160; }catch(e){ return 160; } })();
  map=L2.map('map',{zoomControl:false,attributionControl:false,maxZoom:24,
    /* Passo de meio nível e roda menos sensível: cada clique aproxima pouco,
       em vez de saltar um nível inteiro (ou dois num giro rápido). */
    wheelPxPerZoomLevel:_rz, wheelDebounceTime:40,
    zoomSnap:(_rz>=120?0.5:1), zoomDelta:(_rz>=120?0.5:1)
  }).setView([-12.24,-43.11],13);
  // Renderer Canvas compartilhado: camadas com muitas feições são desenhadas em
  // canvas (uma ordem de grandeza mais rápido que SVG). Camadas pequenas seguem
  // em SVG para manter as hachuras (padrões SVG não existem no canvas).
  S._canvasR=L2.canvas({padding:0.3});

  // Fundo neutro sempre presente (funciona sem internet nenhuma).
  // PIXEL TRANSPARENTE em data-URI, e não URL vazia: <img src=""> dispara
  // ERRO em cada tile, e os erros acionavam o fallback automático — que
  // "trocava" para o próprio Sem fundo num laço, removendo qualquer base
  // que o usuário escolhesse em seguida (Híbrido etc.).
  const PIXEL='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  const blank=L2.tileLayer(PIXEL,{maxZoom:22});

  // Provedores online (a 1a carga precisa de internet) — crossOrigin p/ captura no layout
  const XO={crossOrigin:'anonymous'};
  /* maxNativeZoom é o último nível REALMENTE baixado; acima dele o Leaflet só
     amplia o tile anterior (o borrão ao inspecionar caixas de decantação e
     detalhes de obra). O Google serve imagem própria até z22 em boa parte do
     Brasil — medido nesta região: o tile z21 tem ~11× mais detalhe que o z20
     ampliado, e o z22 ~30×. Onde a cobertura não chega a esse nível, o próprio
     provedor devolve o nível anterior, sem tela em branco.                   */
  baseLayers['Satélite (Google)']=L2.tileLayer('https://{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}',
    Object.assign({subdomains:['mt0','mt1','mt2','mt3'],maxZoom:24,maxNativeZoom:22},XO));
  baseLayers['Satélite (Esri)']=L2.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    Object.assign({maxZoom:24,maxNativeZoom:19},XO));
  baseLayers['Híbrido (Google)']=L2.tileLayer('https://{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
    Object.assign({subdomains:['mt0','mt1','mt2','mt3'],maxZoom:24,maxNativeZoom:22},XO));
  /* Ruas e topográfico não têm níveis tão fundos: seguem ampliando o último
     tile real, mas sem travar o zoom do mapa (e das camadas do projeto). */
  baseLayers['Ruas (OSM)']=L2.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    Object.assign({maxZoom:24,maxNativeZoom:19},XO));
  baseLayers['Topográfico (OpenTopo)']=L2.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    Object.assign({subdomains:['a','b','c'],maxZoom:24,maxNativeZoom:17},XO));
  baseLayers['Sem fundo']=blank;

  // aliases usados no restante do código
  baseLayers.sat=baseLayers['Satélite (Google)'];
  baseLayers.osm=baseLayers['Ruas (OSM)'];

  // Fallback: se um satélite falhar em carregar tiles, avisa e cai para o próximo
  const fallbackChain=['Satélite (Google)','Satélite (Esri)','Ruas (OSM)','Sem fundo'];
  let curBaseName='Satélite (Google)';
  function setBase(name){
    if(!baseLayers[name]) name='Sem fundo';      // nome inválido nunca derruba o mapa
    Object.values(baseLayers).forEach(l=>{ if(map.hasLayer(l)) map.removeLayer(l); });
    baseLayers[name].addTo(map); baseLayers[name].bringToBack();
    curBaseName=name; S._base=name;
  }
  S.setBase=setBase;
  S.getBase=()=>curBaseName;
  // conta erros de tile e faz fallback automático uma vez
  let errCount=0, autoFellBack=false;
  function watch(name){
    baseLayers[name].on('tileerror',()=>{
      if(name!==curBaseName) return;
      errCount++;
      if(errCount>=6 && !autoFellBack){
        autoFellBack=true; const idx=fallbackChain.indexOf(name);
        const next=fallbackChain[idx+1]||'Sem fundo';
        toast('Satélite indisponível — trocando para "'+next+'"');
        setBase(next); pickBaseUI(next); errCount=0; autoFellBack=false;
      }
    });
    baseLayers[name].on('load',()=>{errCount=0;});
  }
  // sem os APELIDOS (sat/osm — dobravam a contagem no mesmo layer) e sem o
  // "Sem fundo" (falha ali é por desenho, não por indisponibilidade)
  Object.keys(baseLayers).forEach(n=>{
    if(n==='sat'||n==='osm'||n==='Sem fundo') return; watch(n); });

  setBase(curBaseName);

  // Controle de camada base (Leaflet) — só os fundos, sem os apelidos internos
  const ctlBases={};
  const provedores=Object.keys(baseLayers).filter(n=>n!=='sat'&&n!=='osm');
  for(const n of new Set([...gmNomesDeFundos(),...provedores])){
    if(baseLayers[n])ctlBases[n]=baseLayers[n];
  }
  const ControleDeFundos=L2.Control.Layers.extend({
    _addItem(item){
      const label=L2.Control.Layers.prototype._addItem.call(this,item);
      if(!item.overlay)gmDecoraOpcaoDeFundo(label,item.name);
      return label;
    }
  });
  const controleDeFundos=new ControleDeFundos(ctlBases,null,{position:'topright',collapsed:true}).addTo(map);
  const listaDeFundos=controleDeFundos.getContainer();
  // O WebKit também envia mouseenter/mouseleave simulados após o toque.
  // Mudar a altura do painel nesse instante deslocaria o alvo do clique.
  L2.DomEvent.off(listaDeFundos,'mouseenter',controleDeFundos._expandSafely,controleDeFundos);
  L2.DomEvent.off(listaDeFundos,'mouseleave',controleDeFundos.collapse,controleDeFundos);
  listaDeFundos.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')controleDeFundos.expand();});
  listaDeFundos.addEventListener('pointerleave',e=>{
    if(e.pointerType==='mouse'&&!listaDeFundos.contains(document.activeElement))controleDeFundos.collapse();
  });
  /* Mantém os controles direitos numa pilha real do Leaflet. Dessa forma a
     rosa dos ventos sempre começa depois do seletor de mapas-base, inclusive
     com zoom do navegador, telas menores ou o seletor temporariamente aberto. */
  const a3RightCorner=map.getContainer().querySelector('.leaflet-top.leaflet-right');
  const a3CompassControl=document.getElementById('a3Compass');
  const a3MapNavControl=document.getElementById('a3MapNav');
  if(a3RightCorner){
    if(a3CompassControl) a3RightCorner.appendChild(a3CompassControl);
    if(a3MapNavControl) a3RightCorner.appendChild(a3MapNavControl);
  }
  // sincroniza nossa lógica quando o usuário troca pelo controle
  map.on('baselayerchange',e=>{ curBaseName=e.name; S._base=e.name; errCount=0; autoFellBack=false; });
  function pickBaseUI(name){ /* garante seleção visual no controle */ }

  L2.control.zoom({position:'bottomright'}).addTo(map);
  /* Traçado em andamento e realce de seleção precisam de pane próprio: as
     camadas ocupam z-index a partir de 410 (zApply) e o overlayPane padrão
     fica em 400, de modo que o desenho sumiria sob qualquer raster ligado.  */
  if(!map.getPane('alagis_desenho')){
    const pd=map.createPane('alagis_desenho');
    pd.style.zIndex=685;
    pd.style.pointerEvents='none';
  }
  S.drawLayer=L2.layerGroup([],{pane:'alagis_desenho'}).addTo(map);
  S.vtxLayer=L2.layerGroup().addTo(map);
  /* A régua precisa de pane próprio: as camadas recebem panes a partir de
     z-index 410 (zApply), enquanto o overlayPane padrão fica em 400 — sem
     isto o traçado desaparece sob qualquer raster ligado depois.            */
  if(!map.getPane('alagis_regua')){
    const pm=map.createPane('alagis_regua');
    pm.style.zIndex=690;                 // acima de camadas, marcadores e tooltips
    pm.style.pointerEvents='none';       // não rouba clique do mapa
  }
  S.measLayer=L2.layerGroup([],{pane:'alagis_regua'}).addTo(map);

  let hoverErr='',hoverErrAt=0;
  const hoverSafe=(nome,fn)=>{
    try{fn();}catch(err){
      const msg=nome+': '+((err&&err.message)||err);
      /* Movimento do mouse dispara dezenas de vezes por segundo. Registra o
         erro real uma vez, mas nunca deixa o cursor/mapa entrar em cascata. */
      if(msg!==hoverErr || Date.now()-hoverErrAt>5000){
        hoverErr=msg;hoverErrAt=Date.now();
        try{cmdLog('erro no visor — '+msg,'erro');}catch(_){}
        try{console.error(err);}catch(_){}
      }
    }
  };
  let hoverFrame=0,hoverPoint=null;
  map.on('mousemove',e=>{hoverPoint=e.latlng;if(hoverFrame)return;hoverFrame=requestAnimationFrame(()=>{hoverFrame=0;const ll=hoverPoint;
    hoverSafe('coordenadas',()=>updateReadout(ll));
    if(typeof atualizaCursorSnap==='function')hoverSafe('snap',()=>atualizaCursorSnap(ll));
    if(S.tool==='forma'&&FORMA.tipo&&FORMA.dim)hoverSafe('forma',()=>formaPreview(ll));
  });});
  map.on('mouseout',()=>{if(hoverFrame){cancelAnimationFrame(hoverFrame);hoverFrame=0;} try{ map.getContainer().classList.remove('cursor-snap'); limpaCursorSnap(); GeoMineOrtho.clearPreview(); }catch(e){} });
  map.on('zoomend moveend',()=>{updateReadout(map.getCenter());updateScale();
    clearTimeout(S._hdT); S._hdT=setTimeout(()=>{ try{orthoHDRefresh();}catch(e){} }, 220);});
  map.on('click',onMapClick);
  // Reforço p/ tablet: alguns toques não viram 'click' no Leaflet. Nos modos que
  // pedem um ponto (inundação, bacia), converte o touchend em latlng e despacha.
  try{
    const cont=map.getContainer();
    /* Só o TOQUE vale como clique. Arrastar o mapa com um dedo e a pinça de dois
       dedos também terminam em "touchend": sem este filtro, navegar com a
       ferramenta armada deixava um ponto solto (ou disparava o cálculo) onde o
       dedo saía da tela. O início do gesto é lido na janela, antes de qualquer
       módulo, para nunca ficar com dados de um gesto anterior. */
    let gesto=null;
    window.addEventListener('touchstart',ev=>{
      if(ev.touches.length===1){ const t=ev.touches[0]; gesto={id:t.identifier,x:t.clientX,y:t.clientY,varios:false}; }
      else if(gesto) gesto.varios=true;
    },{capture:true,passive:true});
    window.addEventListener('touchcancel',()=>{ gesto=null; },{capture:true,passive:true});
    cont.addEventListener('touchend',ev=>{
      if(S.tool!=='inund' && S.tool!=='basin' && S.tool!=='barr' && S.tool!=='lamina' && S.tool!=='dren') return;
      if(!ev.changedTouches || !ev.changedTouches.length) return;
      const t=ev.changedTouches[0];
      const g=gesto;
      if(g && (g.varios || ev.touches.length || t.identifier!==g.id || Math.hypot(t.clientX-g.x,t.clientY-g.y)>12)) return;   // navegação, não toque
      const r=cont.getBoundingClientRect();
      const pt=L.point(t.clientX-r.left, t.clientY-r.top);
      let ll; try{ ll=map.containerPointToLatLng(pt); }catch(e){ return; }
      ev.preventDefault();
      onMapClick({latlng:ll});
    }, {passive:false});
  }catch(e){}
  if(typeof mselBind==='function') try{ mselBind(); }catch(e){}
  if(typeof bindMiddlePan==='function') try{ bindMiddlePan(); }catch(e){}
  if(typeof bindRightSelect==='function') try{ bindRightSelect(); }catch(e){}
  // Garante que a abertura sempre comece em Seleção, inclusive após projetos
  // gravados por versões que usavam a mão/pan como estado de repouso.
  try{ setTool('select'); }catch(e){ S.tool='select'; }
  updateScale();
}
/* Pan sem trocar de ferramenta: segure a roda/botão central e arraste.
   O Leaflet normalmente reserva o arraste ao botão esquerdo; aqui desativamos
   esse gesto no desktop para que seleção/edição permaneça sempre pronta. */
function bindMiddlePan(){
  if(typeof map==='undefined'||!map||!map.getContainer) return false;
  const el=map.getContainer(); if(el._alagisMiddlePan) return true; el._alagisMiddlePan=true;
  let st=null;
  el.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse' && e.button===1){
      st={id:e.pointerId,x:e.clientX,y:e.clientY};
      try{ el.setPointerCapture(e.pointerId); }catch(_){}
      el.classList.add('cursor-panning');
      e.preventDefault(); e.stopPropagation();
    }
  },true);
  el.addEventListener('pointermove',e=>{
    if(!st||e.pointerId!==st.id) return;
    const dx=e.clientX-st.x,dy=e.clientY-st.y; st.x=e.clientX;st.y=e.clientY;
    if(dx||dy) map.panBy([-dx,-dy],{animate:false});
    e.preventDefault(); e.stopPropagation();
  },true);
  const fim=e=>{
    if(!st||e.pointerId!==st.id) return;
    st=null; try{ el.releasePointerCapture(e.pointerId); }catch(_){}
    el.classList.remove('cursor-panning');
    e.preventDefault(); e.stopPropagation();
  };
  el.addEventListener('pointerup',fim,true);
  el.addEventListener('pointercancel',fim,true);
  el.addEventListener('auxclick',e=>{if(e.button===1){e.preventDefault();e.stopPropagation();}},true);
  return true;
}
/* A ordem de seleção é a mesma pilha que desenha o mapa e a árvore. Não se
   restringe à camada ativa nem depende da ordem dos paths SVG/canvas. */
function camadasNaOrdemDeSelecao(){
  let ordem=S.layers;
  try{ if(typeof stackSync==='function') ordem=stackSync().filter(n=>n.t==='L'&&n.o).map(n=>n.o); }catch(e){}
  return ordem||[];
}
/* Consulta no interior de um polígono, longe da borda. Par-ímpar sobre os anéis
   (furos e multipartes inclusos). A camada opcional evita varrer a pilha de
   novo quando a consulta unificada já está percorrendo cada nível. */
function poligonoSobPonto(ll,camada,{includeTransparent=false}={}){
  const ordem=camada?[camada]:camadasNaOrdemDeSelecao();
  for(const L of ordem){
    if(L.gtype!=='polygon'||L.visible===false||!L.features||!L.features.length)continue;
    let p;try{p=fromWGS(L.crs,ll.lng,ll.lat);}catch(e){continue;}
    for(let i=L.features.length-1;i>=0;i--){
      const f=L.features[i];if(!f||!f.geom||!featureVisible(L,f))continue;
      if(!includeTransparent&&!polygonFillVisible(featureStyle(L,f)))continue;
      const aneis=[];(function junta(g){if(!Array.isArray(g)||!g.length)return;if(Array.isArray(g[0])&&typeof g[0][0]==='number'){aneis.push(g);return;}g.forEach(junta);})(f.geom);
      let dentro=false;
      for(const a of aneis)for(let j=0,k=a.length-1;j<a.length;k=j++){
        const xi=a[j][0],yi=a[j][1],xk=a[k][0],yk=a[k][1];
        if((yi>p[1])!==(yk>p[1])&&p[0]<(xk-xi)*(p[1]-yi)/(yk-yi)+xi)dentro=!dentro;
      }
      if(dentro)return {L,idx:i,f};
    }
  }
  return null;
}
/* Primeiro testa a camada superior por inteiro: traço/ponto no alcance ou
   interior de polígono. Só procura abaixo quando não existe feição elegível
   nesse nível. Separar "linha mais próxima" e "polígono sob o ponto" fazia
   uma borda de quadrante inferior ganhar de uma drenagem na camada superior. */
function feicaoSobPonto(ll,tolerancia){
  if(!map||!ll)return null;
  const ativa=activeLayer();
  const editaVertices=S.tool==='vertex';
  // Com uma camada ativa, os vértices pertencem a ela. Sem camada, o primeiro toque escolhe a feição.
  const ordem=editaVertices&&ativa?[ativa]:
    (S.tool==='select'&&ativa?[ativa,...camadasNaOrdemDeSelecao().filter(L=>L!==ativa)]:camadasNaOrdemDeSelecao());
  for(const L of ordem){
    if(!L||L.visible===false||!L.features?.length)continue;
    if(editaVertices&&(treeGroupHidden(L)||!canEditLayer(L,false)))continue;
    const texto=window.GeoMineDimensions?.labelHit?.(L,ll,tolerancia);
    if(texto)return texto;
    const traco=feicaoMaisProximaPx(ll,tolerancia,false,[L]);
    if(traco)return traco;
    if(L.gtype==='polygon'){
      const dentro=poligonoSobPonto(ll,L);
      if(dentro)return {...dentro,latlng:ll,snapped:false,kind:'interior'};
    }
  }
  return null;
}
// Os resultados que ficaram visíveis no mapa não são um comando armado.
function comandoDeMapaAtivo(){
  return !!(S.tool&&!['select','pan'].includes(S.tool)||
    S._pickPonto||S._pickLimite||S._pickCadHatch||S._pickCavaFreeze||
    typeof ED!=='undefined'&&(ED.pend||ED.drag));
}
function concluirMedicaoNoMapa(){
  setTool('select');
  document.getElementById('measBox')?.classList.add('on');
}
function encerrarComandoNoMapa(el){
  const tool=S.tool;
  if(tool==='diqueProjeto'){window.GeoMinePainelDique?.encerrar();return;}
  if(tool==='barragemProjeto'){window.GeoMinePainelBarragem?.encerrar();return;}
  if(tool==='cad-dimension'){GeoMineDimensions.cancel();return;}
  if(tool==='line'||tool==='poly'){completeDrawing({quick:true,endIncomplete:true});return;}
  if(tool==='measure'){concluirMedicaoNoMapa();return;}
  if(tool==='selpoly'){
    if(S.msel.buf.length>=3)mselFinish();
    setTool('select');return;
  }
  if(tool==='contBusca'){
    if(S._tinContBusca?.pts?.length>=3)tinContBuscaFinaliza();else tinContBuscaLimpa();
    return;
  }
  // Um comando com confirmação própria decide se o seu traçado está pronto.
  // Se ele recusar a conclusão (por exemplo, depois de validar a geometria),
  // mantenha o rascunho para que o usuário possa corrigi-lo.
  const enter=new KeyboardEvent('keydown',{key:'Enter',code:'Enter',bubbles:true,cancelable:true});
  if(!el.dispatchEvent(enter)||S.tool!==tool)return;
  if(tool==='cotado'&&S.cot?.ativo){cotToggle();return;}
  if(tool==='barr')S._barrBuf=null;
  if(typeof S._pickCancel==='function')S._pickCancel();
  S._pickPonto=S._pickLimite=S._pickCavaFreeze=null;
  encerrarEdicaoPendente();
  // A troca de ferramenta aciona a limpeza de cada modo e finaliza um
  // traçado válido de drenagem pelo mesmo caminho usado na barra.
  setTool('select');
}
/* Botão direito encerra o comando ativo; sem comando, abre o menu da
   feição. O botão central continua exclusivo do pan. */
function bindRightSelect(){
  if(typeof map==='undefined'||!map||!map.getContainer)return false;
  const el=map.getContainer();if(el._alagisRightSelect)return true;el._alagisRightSelect=true;
  const editing=t=>!!(t?.isContentEditable||t?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])'));
  let st=null,last=null;
  const ctrlMouse=e=>e.button===0&&e.ctrlKey&&(!e.pointerType||e.pointerType==='mouse');
  const now=()=>typeof performance==='object'&&typeof performance.now==='function'?performance.now():Date.now();
  const view=()=>{const c=map.getCenter();return [map.getZoom(),c.lat,c.lng].join('/');};
  const repeated=(x,y,e)=>{
    if(!last||last.events.has(e.type)||last.project!==S.projectId||last.view!==view()||
       now()-last.at>=700||Math.hypot(x-last.x,y-last.y)>12)return false;
    last.events.add(e.type);return true;
  };
  /* Chrome/Safari no iPad com mouse ou trackpad podem emitir apenas
     contextmenu (button 0) e omitir o pointerup secundário. Centralizar a
     ação aqui dá ao iPad exatamente o mesmo resultado do botão direito no
     Windows: selecionar a feição e revelar Propriedades. */
  const secondaryAt=e=>{
    const x=Number(e.clientX)||0,y=Number(e.clientY)||0;
    // contextmenu pode vir no aperto, na soltura ou sem eventos de ponteiro.
    if(st?.handled){if(last){last.events.add(e.type);last.at=now();}return true;}
    if(repeated(x,y,e))return true;
    const mark=(x,y)=>{
      if(st)st.handled=true;
      last={x,y,at:now(),events:new Set([e.type]),view:view(),project:S.projectId,ctrl:!!st?.ctrl};
    };
    if(comandoDeMapaAtivo()){mark(x,y);encerrarComandoNoMapa(el);return true;}
    const r=el.getBoundingClientRect(),ll=map.containerPointToLatLng([x-r.left,y-r.top]);
    const hit=profDonoDaMarca(e)||window.GeoMineDimensions?.componentOwner?.(e)||feicaoSobPonto(ll,S.touch?Math.round(SNAP_PX*1.6):SNAP_PX);
    if(hit){
      S.selRaster=null;
      if(typeof ED!=='undefined'&&ED.on&&typeof edSelecionar==='function')
        edSelecionar({L:hit.L,idx:hit.idx,f:hit.f||hit.L.features[hit.idx]},true);
      pickFeature(hit.L,hit.idx,ll,{partIdx:hit.ringIndex,properties:true,originalEvent:e});
    }else toast('Nenhuma feição no alcance da seleção');
    mark(x,y);return true;
  };
  const consume=e=>{e.preventDefault();e.stopImmediatePropagation();};
  const ultimoCtrl=e=>last?.ctrl&&now()-last.at<700&&Math.hypot(e.clientX-last.x,e.clientY-last.y)<=12;
  el.addEventListener('pointerdown',e=>{
    if(editing(e.target))return;
    const ctrl=ctrlMouse(e)&&comandoDeMapaAtivo();
    if(e.button!==2&&!ctrl){if(last)last.ctrl=false;return;}
    last=null;st={id:e.pointerId,x:e.clientX,y:e.clientY,ctrl,handled:false};
    consume(e);
  },true);
  const secondaryUp=e=>{
    if(editing(e.target)||e.button!==2&&!(ctrlMouse(e)&&(st?.ctrl||ultimoCtrl(e))))return;
    if(e.type==='pointerup'&&st&&e.pointerId!==st.id)return;
    if(!st||st.handled||Math.hypot(e.clientX-st.x,e.clientY-st.y)<=8)secondaryAt(e);
    else last={x:e.clientX,y:e.clientY,at:now(),events:new Set([e.type]),view:view(),project:S.projectId};
    st=null;consume(e);
  };
  el.addEventListener('pointerup',secondaryUp,true);
  el.addEventListener('mouseup',secondaryUp,true);
  el.addEventListener('pointercancel',()=>{st=null;},true);
  el.addEventListener('click',e=>{
    if(ultimoCtrl(e)&&ctrlMouse(e))consume(e);
  },true);
  el.addEventListener('contextmenu',e=>{
    if(editing(e.target))return;
    consume(e);
    // Ctrl+clique no Mac soma à seleção só quando o gesto começou em repouso.
    if(ctrlMouse(e)&&!st?.ctrl&&!ultimoCtrl(e)&&S.tool==='select'&&!comandoDeMapaAtivo()){
      const r=el.getBoundingClientRect(),ll=map.containerPointToLatLng([e.clientX-r.left,e.clientY-r.top]);
      const hit=profDonoDaMarca(e)||window.GeoMineDimensions?.componentOwner?.(e)||feicaoSobPonto(ll,S.touch?Math.round(SNAP_PX*1.6):SNAP_PX);
      if(hit&&typeof pickFeature==='function')pickFeature(hit.L,hit.idx,ll,{partIdx:hit.ringIndex,originalEvent:e});
      return;
    }
    secondaryAt(e);
  },true);
  return true;
}

/* Z DO CURSOR
   Antes lia a célula da grade de tela — média de blocos de 15 × 15 m no
   mosaico de 1 m de Braço do Norte, com metros de diferença para o arquivo.
   Agora a grade só diz QUAL MDT está sob o cursor; a cota vem da célula do
   arquivo carregado: na hora, quando a grade em memória já é a nativa (ou o
   TIN), e pelo bloco do original (rasterZNativo, parte 07) quando o MDT foi
   reduzido para a tela. Uma leitura por vez, valendo a última posição; sem o
   TIFF original acessível mostra “—”, nunca o valor da tela.               */
const _roZ={seq:0, sync:0, prox:null, ocupado:false, falha:new WeakMap()};
const roZTexto=z=>(z!=null&&isFinite(z))?
  'Z: '+z.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})+' m' : 'Z: —';
function roZAtualiza(zEl,c){
  const seq=++_roZ.seq; let R=null;
  try{
    for(const X of (S.rasters||[])){
      const d=X.d; if(X.visible===false||!d||!d.z||!d.nc) continue;
      if(typeof infoEhCota==='function'&&!infoEhCota(X)) continue;
      const cc=Math.floor((c[0]-d.xll)/d.cs), rr=(d.nr-1)-Math.floor((c[1]-d.yll)/(d.csy||d.cs));
      if(topoMultirres(X)&&cc>=0&&cc<d.nc&&rr>=0&&rr<d.nr){R=X;break;}
      if(cc>=0&&cc<d.nc&&rr>=0&&rr<d.nr){ const v=d.z[rr*d.nc+cc]; if(v!=null&&isFinite(v)){ R=X; break; } }
    }
  }catch(e){}
  const agora=t=>{ _roZ.sync=seq; _roZ.prox=null; zEl.textContent=t; };
  if(!R) return agora('Z: —');
  const d=R.d;
  if(!topoMultirres(R)&&(d.tin||(!(d.resampled>1)&&!precisaFonte(d)))){
    let z=NaN;
    try{ if(d.tin) z=sampleZbil(d,c[0],c[1]);
      else{ const cc=Math.floor((c[0]-d.xll)/d.cs), rr=(d.nr-1)-Math.floor((c[1]-d.yll)/(d.csy||d.cs)); z=d.z[rr*d.nc+cc]; } }catch(e){}
    return agora(roZTexto(z));
  }
  const f=_roZ.falha.get(R);
  if(f&&f.d===R.d&&Date.now()-f.t<15000) return agora(f.txt);
  if(typeof rasterZNativo!=='function') return agora('Z: —');
  _roZ.prox={R,x:c[0],y:c[1],zEl,seq};
  if(!_roZ.ocupado) roZLer();
}
async function roZLer(){
  _roZ.ocupado=true;
  try{
    while(_roZ.prox){
      const q=_roZ.prox; _roZ.prox=null;
      let txt;
      try{ txt=roZTexto(await rasterZNativo(q.R,q.x,q.y)); }
      catch(e){
        const falta=e&&e.code==='CHANNEL_NATIVE_MISSING';
        txt='Z: —'+(falta?' (sem o TIFF original)':'');
        _roZ.falha.set(q.R,{d:q.R.d,t:Date.now(),txt});
      }
      if(q.seq>_roZ.sync) q.zEl.textContent=txt;
    }
  }finally{ _roZ.ocupado=false; }
}
function updateReadout(ll){
  const c=fromWGS(S.workCRS, ll.lng, ll.lat);
  const isGeo=/4326|4674|4618/.test(S.workCRS);
  const co=document.getElementById('roCoord');
  if(co) co.textContent = isGeo ? `${c[1].toFixed(6)}, ${c[0].toFixed(6)}` : `E ${c[0].toFixed(1)}  N ${c[1].toFixed(1)}`;
  const co2=document.getElementById('roCoord2');
  if(co2) co2.textContent = isGeo ? `${c[1].toFixed(6)}, ${c[0].toFixed(6)}` : `E: ${c[0].toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})}   N: ${c[1].toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})}`;
  // cota Z: primeiro MDT visível sob o cursor, SEMPRE na resolução do arquivo carregado
  const zEl=document.getElementById('roZ');
  if(zEl) roZAtualiza(zEl,c);
  const cr=document.getElementById('roCRS'); if(cr) cr.textContent = S.workCRS;
  const zo=document.getElementById('roZoom'); if(zo) zo.textContent = map.getZoom().toFixed(1);
}
function updateScale(){
  const y=map.getSize().y/2, p1=map.containerPointToLatLng([0,y]), p2=map.containerPointToLatLng([100,y]);
  const m=map.distance(p1,p2); let nice=[1,2,5].map(v=>v*Math.pow(10,Math.floor(Math.log10(m))))
    .reduce((a,b)=>Math.abs(b-m)<Math.abs(a-m)?b:a);
  const w=100*nice/m; const sb=document.getElementById('scaleBar'); if(sb) sb.style.width=w+'px';
  const st=document.getElementById('scaleTxt'); if(st) st.textContent = nice>=1000?(nice/1000)+' km':nice+' m';
  // escala aproximada 1:N (usa ~96 dpi)
  const re=document.getElementById('roEscala');
  if(re){ const mppx=m/100; const escala=Math.round(mppx*96/0.0254);
    re.textContent = escala>0? '1:'+escala.toLocaleString('pt-BR') : '—'; }
}

/* ---------- Ferramentas ---------- */
/* Hidrologia, Geologia e Perfis também usam o mapa 2D. A categoria da faixa
   não deve bloquear seleção ou edição enquanto esse mapa está visível. */
function mapaVista2D(v=S._view){
  return !['layout','v3d','mina','cub','cava2','licenses','geomec','escada','sections'].includes(v);
}
/* Pan do mapa pela regra de setTool. Quem desliga o arraste durante um gesto
   (vértice, aresta) volta por aqui: ligá-lo direto deixava o botão esquerdo
   do desktop movendo o mapa, e o retângulo de seleção da seta sumia. */
function mapaPanPadrao(){
  try{ if(S.tool==='selpoly' || !S.touch) map.dragging.disable(); else map.dragging.enable(); }catch(e){}
}
function setTool(t){
  if(t!=='info'){const panel=document.getElementById('v3dBlockInfo');if(panel){panel.hidden=true;panel.replaceChildren();}}
  if(t!=='cad-hatch')window.GeoMineCadHatch?.cancel();
  if(t!=='feature-style-brush')window.GeoMineFeatureStyleBrush?.cancel(false);
  window.GeoMineMouseRotation?.cancel();
  window.GeoMineDragMove?.cancel();
  if(t!=='cad-dimension')window.GeoMineDimensions?.cancel(false);
  if(t!=='cad-polysplit')window.GeoMinePolygonSplit?.cancel(false);
  window.GeoMinePolygonEdgeDrag?.clear();
  if(S.tool==='diqueProjeto'&&t!=='diqueProjeto')window.GeoMinePainelDique?.sairDoGesto();
  if(S.tool==='barragemProjeto'&&t!=='barragemProjeto')window.GeoMinePainelBarragem?.sairDoGesto();
  if(S.tool==='riverChannelAxis'&&t!=='riverChannelAxis')window.GeoMineChannelExtraction?.endDrawing();
  if(S.tool==='thalwegRegion'&&t!=='thalwegRegion')window.GeoMineThalweg?.endDrawing();
  if(S.tool==='geomecSecao'&&t!=='geomecSecao')window.GeoMineGeomec?.fimDesenho();
  // A ferramenta de repouso é sempre SELEÇÃO. Chamadas antigas que voltavam
  // ao "pan" agora retornam para seleção; mover o mapa é feito segurando a
  // roda/botão central, sem trocar de ferramenta.
  if(t==='pan') t='select';
  const trava=activeLayer();
  const edicaoBloqueada=!!(trava&&typeof canEditLayer==='function'&&!canEditLayer(trava,false));
  if(trava && (trava.locked || edicaoBloqueada) &&
     ['point','line','poly','vertex','forma','dren','bacia','baciaRampa','baciaExt'].includes(t)){
    if(edicaoBloqueada)canEditLayer(trava,true);
    else toast('A camada "'+trava.name+'" está bloqueada. Desbloqueie-a na aba GIS.');
    t='select';
  }
  if(t!=='baciaRampa'&&typeof BACIA_RAMPA!=='undefined'&&BACIA_RAMPA)
    baciaDesarmaEstado(t);
  if(['baciaExt','bacia','baciaRampa'].includes(t)||document.body.classList.contains('br-placing'))rainPlacementHint(t);
  // se estávamos desenhando drenagem e há traçado válido, SALVA antes de trocar
  // (evita perder a feição ao clicar num raster / mudar de ferramenta)
  if(!S._drenFinalizando && S.tool==='dren' && t!=='dren' && S._drenBuf && S._drenBuf.length>=2){
    S._drenProximaFerramenta=t;
    void drenFinaliza();
    return;
  } else if(!S._drenFinalizando && S.tool==='dren' && t!=='dren' && (!S._drenBuf || S._drenBuf.length<2)){
    // traçado incompleto (<2 pontos): descarta o temporário sem erro
    if(S._drenTmp){ try{ map.removeLayer(S._drenTmp); }catch(e){} S._drenTmp=null; }
    S._drenBuf=null; S._drenCont=null; S._drenNome=null;
  }
  if(S.tool==='profile'&&t!=='profile'){
    profLimpaPrevia();
    if(S.prof.buf.length<2)profMarcaModoEixo(null);
  }
  if(S.tool==='geoSection'&&t!=='geoSection'){
    const geology=window.GeoMineGeology;
    if(geology&&typeof geology.sectionEndPreview==='function')geology.sectionEndPreview();
  }
  S.tool=t; document.querySelectorAll('.mtool').forEach(b=>{ if(b.id==='btnSnap'||b.id==='btnVertexGuides') return; b.classList.toggle('on',b.dataset.tool===t); });
  if(t==='geoSection'||document.body.classList.contains('gsec-drawing')){
    document.body.classList.toggle('gsec-drawing',t==='geoSection');
    const magnet=document.getElementById('btnSnap');
    if(magnet)magnet.title=t==='geoSection'?'Encaixe automático nas bocas dos furos':'Opções de snap';
  }
  if(t==='profile')profMarcaModoEixo('draw');
  if(typeof inundPointButtonUI==='function')inundPointButtonUI(t==='inund');
  if(t!=='forma' && typeof formaLimpaPrev==='function'){ formaLimpaPrev(); if(typeof FORMA==='object'){ FORMA.tipo=null; FORMA.dim=null; } if(typeof formaArrastoFim==='function') formaArrastoFim(); }
  clearDraw(); clearVertices();
  {
    const mc=map.getContainer();
    mc.style.cursor='';
    mc.classList.toggle('cursor-select',t==='select');
    mc.classList.toggle('cursor-tool',t!=='select');
    mc.classList.remove('cursor-snap','cursor-snap-locked','cursor-panning');
    if(typeof limpaCursorSnap==='function') limpaCursorSnap();
  }
  const mb=document.getElementById('measBox');
  if(mb){ mb.classList.toggle('on', t==='measure'); if(t==='measure') refreshMeasPanel(); }
  // ferramentas que desenham/clicam NO MAPA: feições ficam transparentes ao ponteiro
  map.getContainer().classList.toggle('drawing',
    ['point','line','poly','profile','geoSection','geomecSecao','barragemProjeto','diqueProjeto','riverChannelAxis','thalwegRegion','basin','measure','info','selpoly','inund','barr','lamina','dren','forma','bacia','baciaRampa','baciaExt','contBusca'].includes(t));
  // No desktop, o botão esquerdo pertence à ferramenta ativa; o mapa só se
  // move com a roda pressionada (bindMiddlePan). Em telas de toque preserva-se
  // o arraste nativo, exceto na seleção múltipla, que usa o gesto para a caixa.
  {
    const selOn = t==='selpoly';
    if(typeof mselPanel==='function') mselPanel(selOn);
    try{
      mapaPanPadrao();
      if(selOn) map.doubleClickZoom.disable();
      else{
        map.doubleClickZoom.enable();
        /* Sair da ferramenta cancela somente o traçado ainda aberto. A
           seleção já confirmada continua válida para Delete, painel e
           realce; antes ela desaparecia ao pressionar Esc ou trocar para
           seleção simples. */
        if(typeof mselClearSketch==='function') mselClearSketch();
      }
    }catch(e){}
  }
  if(t!=='info' && typeof infoFecha==='function') infoFecha();
  if(t==='attr'){
    openSelectedAttr(); S.tool='select';
    const bs=document.querySelector('[data-tool="select"]'), ba=document.querySelector('[data-tool="attr"]');
    if(bs) bs.classList.add('on'); if(ba) ba.classList.remove('on');
  }
  if(t==='vertex')ativarVerticesDaCamada(activeLayer());
  window.GeoMineVertexHandles?.toolChanged();
  // instrução de USO na barra de comandos (estilo linha de comando do CAD)
  if(typeof TOOL_INSTR!=='undefined' && TOOL_INSTR[t]) cmdLog('▸ '+TOOL_INSTR[t], 'cmd');
}
/* instruções de "como fazer" por ferramenta — aparecem na barra de comandos ao
   armar cada modo, como a linha de comando do AutoCAD. */
const TOOL_INSTR={
  pan:'Navegação: pressione a roda do mouse e arraste para mover; gire a roda para zoom.',
  select:'Seleção ligada: toque numa feição para selecionar/editar. Pressione a roda e arraste para mover o mapa.',
  point:'Desenhar PONTO: toque no mapa para criar cada ponto. Esc encerra.',
  line:'Marque os vértices da linha. Ctrl+Z desfaz o último vértice. Para concluir, pressione Enter ou Esc ou dê um toque duplo.',
  poly:'Marque os vértices do polígono. Ctrl+Z desfaz o último vértice. Para fechar o polígono, pressione Enter ou Esc ou dê um toque duplo.',
  profile:'PERFIL: toque nos pontos da linha de perfil; toque duplo conclui e gera o gráfico. Esc cancela.',
  basin:'BACIA: toque no ponto de saída (exutório) sobre o MDT para delimitar a área de contribuição.',
  measure:'MEDIR: marque dois pontos sobre uma ou duas linhas para obter ΔZ, distância 3D, inclinação e azimute. Esc limpa a medição sem sair da ferramenta.',
  selpoly:'SELEÇÃO por polígono: arraste para desenhar a área; toque duplo conclui e seleciona o que estiver dentro.',
  info:'INFORMAÇÕES: toque no bloco para ver posição, dimensões e teores. No mapa, consulte também o MDT e as feições.',
  inund:'INUNDAÇÃO: toque no ponto onde a água começa a encher (semente). Defina cota e incremento no painel.',
  barr:'BARRAMENTO: toque para traçar o eixo da barragem; toque duplo conclui. A água não atravessa a linha.',
  lamina:'LÂMINA pela chuva: toque no ponto de saída da bacia para calcular a lâmina do evento de projeto.',
  dren:'DRENAGEM: toque para traçar a feição sobre o MDT; Ctrl+Z desfaz; Esc conclui e amostra cotas/declividade.',
  del:'APAGAR: toque na feição que deseja remover — ou, fora das feições, num pedaço solto de um raster gerado (MDT recortado).',
  vertex:'EDITAR VÉRTICES: arraste um vértice. Se os vértices ainda não apareceram, toque na feição desejada. O ponto médio insere um vértice. Um duplo toque no vértice o remove.',
  select:'SELECIONAR: toque numa feição para selecioná-la e editá-la.'
};
/* ---------------- SNAP ----------------
   Atrai o clique para o vértice visível mais próximo (tolerância em PIXELS,
   estável em qualquer zoom). Cache de vértices por camada em WGS, construído
   sob demanda e invalidado quando a camada é redesenhada.                  */
S.snapOn=true;
// O uso mais comum é encostar em uma linha fina (régua, desenho e edição),
// portanto o snap ao traço já nasce ativo; vértices continuam tendo precedência.
S.snapVtxOn=true; S.snapMidOn=false; S.snapEndOn=false; S.snapNearOn=true; S.snapCenterOn=true; S.snapEscopo='todas';
const SNAP_PX=15;
/* Same legacy shape policy as featToLatLngs: a nested non-multipart
   geometry draws only its largest ring. Never mutate source arrays or Z. */
function snapRingPartsOf(L,f){
  const g=f?.geom;if(!Array.isArray(g)||!g.length)return [];
  if(L.gtype==='point')return [{ring:typeof pointGeomCoords==='function'?pointGeomCoords(g):g,sourceRingIndex:0}];
  if(f.multi&&Array.isArray(g[0]?.[0]))return g.map((ring,sourceRingIndex)=>({ring,sourceRingIndex}));
  if(Array.isArray(g[0]?.[0])){
    let index=0;for(let i=1;i<g.length;i++)if(Array.isArray(g[i])&&g[i].length>g[index].length)index=i;
    return [{ring:g[index],sourceRingIndex:index}];
  }
  return [{ring:g,sourceRingIndex:0}];
}
function snapRingsOf(L,f){return snapRingPartsOf(L,f).map(p=>p.ring);}
function snapWGSPoint(L,p){
  if(!Array.isArray(p)||!Number.isFinite(p[0])||!Number.isFinite(p[1]))return null;
  const w=toWGS(L.crs,p[0],p[1]);
  return Array.isArray(w)&&Number.isFinite(w[0])&&Number.isFinite(w[1])?w:null;
}
function endpointsOf(L){
  if(L._endCache)return L._endCache;
  const out=[];
  if(L.gtype!=='point')for(const f of L.features||[])for(const ring of snapRingsOf(L,f)){
    if(!Array.isArray(ring)||!ring.length)continue;
    for(const p of [ring[0],ring.at(-1)]){const w=snapWGSPoint(L,p);if(w)out.push(w[1],w[0]);}
  }
  return (L._endCache=out);
}
/* CENTRO DA FEIÇÃO (snap "centro"), no CRS da camada: polígono = centroide de
   área (furos descontados pela paridade de contenção); linha = ponto na metade
   do comprimento, sobre a própria linha; ponto = o próprio ponto. Serve para
   mover de centro a centro. */
function snapCentroFeicao(L,f){
  const g=f&&f.geom; if(!Array.isArray(g)||!g.length) return [];
  const fin=p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]);
  if(L.gtype==='point'){
    const pts=(Array.isArray(g[0])&&Array.isArray(g[0][0]))?g.flat():(Array.isArray(g[0])?g:[g]);
    return pts.filter(fin).map(p=>[+p[0],+p[1]]);
  }
  const rings=snapRingsOf(L,f).filter(r=>Array.isArray(r)&&r.length&&r.every(fin));
  if(!rings.length) return [];
  if(L.gtype==='line'){
    const out=[];
    for(const r of rings){
      let tot=0; for(let i=1;i<r.length;i++) tot+=Math.hypot(r[i][0]-r[i-1][0],r[i][1]-r[i-1][1]);
      if(!(tot>0)){ if(fin(r[0])) out.push([+r[0][0],+r[0][1]]); continue; }
      let falta=tot/2;
      for(let i=1;i<r.length;i++){
        const a=r[i-1],b=r[i],s=Math.hypot(b[0]-a[0],b[1]-a[1]);
        if(s>=falta||i===r.length-1){ const t=s>0?Math.min(1,falta/s):0; out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]); break; }
        falta-=s;
      }
    }
    return out;
  }
  /* polígono: soma assinada por anel, com coordenadas transladadas (precisão em UTM) */
  const o=rings[0][0]; let W=0,X=0,Y=0;
  const dentro=(p,r)=>{ let d=false; for(let i=0,j=r.length-1;i<r.length;j=i++){
    const a=r[i],b=r[j]; if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/((b[1]-a[1])||1e-20)+a[0]) d=!d; } return d; };
  const an=rings.map(r=>{
    if(r.length<3) return null;
    let cr=0,cx=0,cy=0;
    for(let i=0,j=r.length-1;i<r.length;j=i++){
      const ax=r[j][0]-o[0],ay=r[j][1]-o[1],bx=r[i][0]-o[0],by=r[i][1]-o[1],c=ax*by-bx*ay;
      cr+=c; cx+=(ax+bx)*c; cy+=(ay+by)*c;
    }
    return Math.abs(cr)<1e-12? null : {r,cr,c:[cx/(3*cr),cy/(3*cr)]};
  });
  an.forEach((a,k)=>{
    if(!a) return;
    const prof=an.reduce((n,b,m)=>n+(m!==k&&b&&Math.abs(b.cr)>Math.abs(a.cr)&&
      (dentro(a.r[0],b.r)||dentro(a.r[Math.floor(a.r.length/2)],b.r))?1:0),0);
    const w=Math.abs(a.cr)*(prof%2?-1:1);
    W+=w; X+=a.c[0]*w; Y+=a.c[1]*w;
  });
  return Math.abs(W)>1e-12? [[o[0]+X/W,o[1]+Y/W]] : [];
}
function snapCacheOf(L){
  if(L._snapCache) return L._snapCache;
  const pts=[], mids=[], segs=[], refs=[], cens=[], censF=[]; let n=0;
  for(let fi=0;fi<(L.features||[]).length;fi++){
    const f=L.features[fi];
    if(!f.geom) continue;
    const parts=snapRingPartsOf(L,f),rings=parts.map(p=>p.ring);
    for(let ri=0;ri<rings.length;ri++){
      const r=rings[ri];
      if(!r||!r.length) continue;
      const pointStart=pts.length,midStart=mids.length,segmentStart=segs.length;
      const ll=new Float64Array(r.length*2);ll.fill(NaN);let valid=0;
      let minLat=Infinity,minLng=Infinity,maxLat=-Infinity,maxLng=-Infinity;
      for(let i=0;i<r.length;i++){
        const pt=r[i],w=snapWGSPoint(L,pt);if(!w)continue;
        const la=w[1],lo=w[0];ll[2*i]=la;ll[2*i+1]=lo;pts.push(la,lo);valid++;
        if(la<minLat)minLat=la;if(la>maxLat)maxLat=la;
        if(lo<minLng)minLng=lo;if(lo>maxLng)maxLng=lo;
        if(L.gtype!=='point'&&i<r.length-1){
          const q=r[i+1],wq=snapWGSPoint(L,q);
          if(wq){
            const wm=snapWGSPoint(L,[(pt[0]+q[0])/2,(pt[1]+q[1])/2]);if(wm)mids.push(wm[1],wm[0]);
            segs.push(la,lo,wq[1],wq[0]);
          }
        }
        n++;
      }
      if(!valid)continue;
      // Alguns arquivos trazem anéis de polígono sem repetir o primeiro
      // vértice no final. Inclui também essa face de fechamento no snap.
      if(L.gtype==='polygon'&&r.length>2){
        const a=r[0],b=r.at(-1),wa=snapWGSPoint(L,a),wb=snapWGSPoint(L,b);
        if(wa&&wb&&(a[0]!==b[0]||a[1]!==b[1])){
          segs.push(wb[1],wb[0],wa[1],wa[0]);
          const wm=snapWGSPoint(L,[(a[0]+b[0])/2,(a[1]+b[1])/2]);if(wm)mids.push(wm[1],wm[0]);
        }
      }
      // Ranges share the existing flat caches: queries can skip distant rings
      // without allocating or rebuilding their midpoints/segments on each drag.
      // A native-CRS midpoint is not necessarily the mean of WGS endpoints.
      for(let i=midStart;i<mids.length;i+=2){
        const la=mids[i],lo=mids[i+1];
        if(la<minLat)minLat=la;if(la>maxLat)maxLat=la;
        if(lo<minLng)minLng=lo;if(lo>maxLng)maxLng=lo;
      }
      refs.push({idx:fi,f,ringIndex:ri,sourceRing:r,sourceRingIndex:parts[ri].sourceRingIndex,ll,minLat,minLng,maxLat,maxLng,polygon:L.gtype==='polygon',
        pointStart,pointEnd:pts.length,midStart,midEnd:mids.length,segmentStart,segmentEnd:segs.length});
    }
  }
  if(S.snapCenterOn){
    for(const f of (L.features||[])){
      let cs=[]; try{ cs=snapCentroFeicao(L,f); }catch(_){}
      for(const c of cs){ const w=toWGS(L.crs,c[0],c[1]);
        if(Number.isFinite(w[0])&&Number.isFinite(w[1])){ cens.push(w[1],w[0]); censF.push(f); } }
    }
  }
  return (L._snapCache={pts,mids,segs,refs,cens,censF,refRanges:true,partial:false,count:n,
    sourceFeatures:L.features,featureRefs:(L.features||[]).slice(),
    geometryRefs:(L.features||[]).map(f=>f.geom),multiFlags:(L.features||[]).map(f=>f.multi),
    sourceCRS:L.crs,sourceGtype:L.gtype,centerMode:!!S.snapCenterOn});
}
/* Refresh only the excluded feature when its gesture ends. This is a
   private gesture snapshot: drawLayer or an edit of another feature must
   invalidate it. Topology/range uncertainty falls back to a normal rebuild.
   Validate the entire write plan before touching any shared cache array. */
function snapRefreshFeatureCache(L,c,f){
  if(!L||!c||!f||L._vertexSnapCache!==c||L._vertexEditedFeature!==f||
     c.refRanges!==true||c.sourceFeatures!==L.features||c.sourceCRS!==L.crs||
     c.sourceGtype!==L.gtype||c.centerMode!==!!S.snapCenterOn)return null;
  const features=L.features,arrays=['pts','mids','segs','refs','cens','censF','featureRefs','geometryRefs','multiFlags'];
  if(!Array.isArray(features)||arrays.some(k=>!Array.isArray(c[k])))return null;
  if(c.featureRefs.length!==features.length||c.geometryRefs.length!==features.length||c.multiFlags.length!==features.length||
     c.pts.length%2||c.mids.length%2||c.segs.length%4||c.cens.length!==c.censF.length*2)return null;
  let featureIndex=-1;
  for(let i=0;i<features.length;i++){
    const source=features[i];if(c.featureRefs[i]!==source)return null;
    if(source===f){if(featureIndex!==-1)return null;featureIndex=i;}
    else if(c.geometryRefs[i]!==source.geom||c.multiFlags[i]!==source.multi)return null;
  }
  if(featureIndex<0||c.multiFlags[featureIndex]!==f.multi)return null;
  const oldRefs=[];let pointEnd=0,midEnd=0,segmentEnd=0;
  for(let i=0;i<c.refs.length;i++){
    const r=c.refs[i];
    if(!r||!r.f||!Number.isInteger(r.idx)||r.idx<0||features[r.idx]!==r.f||!r.ll||!Number.isInteger(r.ll.length)||r.ll.length%2||
       !Number.isInteger(r.ringIndex)||r.ringIndex<0||!Number.isInteger(r.sourceRingIndex)||r.sourceRingIndex<0||
       r.pointStart!==pointEnd||r.midStart!==midEnd||r.segmentStart!==segmentEnd)return null;
    for(const [end,start,len,stride] of [[r.pointEnd,r.pointStart,c.pts.length,2],[r.midEnd,r.midStart,c.mids.length,2],[r.segmentEnd,r.segmentStart,c.segs.length,4]])
      if(!Number.isInteger(end)||end<start||end>len||(end-start)%stride)return null;
    pointEnd=r.pointEnd;midEnd=r.midEnd;segmentEnd=r.segmentEnd;
    if(r.f===f)oldRefs.push(r);
  }
  if(pointEnd!==c.pts.length||midEnd!==c.mids.length||segmentEnd!==c.segs.length)return null;
  const oldCenters=[],knownFeatures=new Set(c.featureRefs);
  for(let i=0;i<c.censF.length;i++){
    if(!knownFeatures.has(c.censF[i]))return null;
    if(c.censF[i]===f)oldCenters.push(i);
  }
  let fresh;
  try{fresh=snapCacheOf({crs:L.crs,gtype:L.gtype,features:[f],_snapCache:null});}catch(_){return null;}
  if(fresh.refs.length!==oldRefs.length||fresh.censF.length!==oldCenters.length)return null;
  const writes=[];
  for(let i=0;i<oldRefs.length;i++){
    const old=oldRefs[i],next=fresh.refs[i];
    if(old.ringIndex!==next.ringIndex||old.sourceRingIndex!==next.sourceRingIndex||old.ll.length!==next.ll.length||old.polygon!==next.polygon)return null;
    for(const [array,start,end] of [['pts','pointStart','pointEnd'],['mids','midStart','midEnd'],['segs','segmentStart','segmentEnd']]){
      if(old[end]-old[start]!==next[end]-next[start])return null;
      writes.push({array,to:old[start],from:next[start],end:next[end]});
    }
  }
  // All checks passed. The arrays and refs of every other feature stay intact.
  for(const write of writes)for(let from=write.from,to=write.to;from<write.end;from++,to++)c[write.array][to]=fresh[write.array][from];
  for(let i=0;i<oldRefs.length;i++){
    const old=oldRefs[i],next=fresh.refs[i];
    for(const key of ['ll','sourceRing','minLat','minLng','maxLat','maxLng'])old[key]=next[key];
  }
  for(let i=0;i<oldCenters.length;i++){
    c.cens[oldCenters[i]*2]=fresh.cens[i*2];c.cens[oldCenters[i]*2+1]=fresh.cens[i*2+1];
  }
  c.geometryRefs[featureIndex]=f.geom;c.multiFlags[featureIndex]=f.multi;
  return c;
}
function snapLatLng(latlng, ignoraL, op){
  if(!S.snapOn&&!op?.force) return {latlng, snapped:false};
  const p0=map.latLngToContainerPoint(latlng);
  const raio=op?.tolerance??SNAP_PX,preferir=!!op?.moveAnchor;
  let best=null,bestKind='',bd=raio*raio,vertice=null,distVertice=bd,referencia=null;
  // margem geográfica p/ filtro grosso (evita projetar tudo p/ pixel)
  const p1=map.containerPointToLatLng([p0.x+raio,p0.y+raio]);
  const dLat=Math.abs(p1.lat-latlng.lat)*1.6, dLng=Math.abs(p1.lng-latlng.lng)*1.6;
  const scan=(pts,kind,start=0,end=pts.length,ref=null,layer=null)=>{
    for(let i=start;i<end;i+=2){
      const la=pts[i], lo=pts[i+1];
      if(!Number.isFinite(la)||!Number.isFinite(lo))continue;
      if(Math.abs(la-latlng.lat)>dLat || Math.abs(lo-latlng.lng)>dLng) continue;
      if(op?.accept&&!op.accept([la,lo]))continue;
      const pp=map.latLngToContainerPoint([la,lo]);
      const d=(pp.x-p0.x)**2+(pp.y-p0.y)**2;
      if(preferir&&kind==='vértice'&&d<distVertice){
        vertice=[la,lo];distVertice=d;
        const xy=ref?.sourceRing?.[i/2];
        referencia=xy?{xy,crs:layer.crs}:null;
      }
      if(d<bd){ bd=d; best=[la,lo]; bestKind=kind; }
    }
  };
  // Projeta o cursor perpendicularmente sobre cada segmento e usa o pé da
  // perpendicular como alvo. A tolerância continua em pixels, portanto o
  // comportamento é estável em qualquer escala/zoom do mapa.
  let near=null,nearKind='',nearDistance=raio*raio;
  const scanSegments=(segs,kind,start=0,end=segs.length)=>{
    for(let i=start;i<end;i+=4){
      const la1=segs[i], lo1=segs[i+1], la2=segs[i+2], lo2=segs[i+3];
      if(!Number.isFinite(la1)||!Number.isFinite(lo1)||!Number.isFinite(la2)||!Number.isFinite(lo2))continue;
      if(Math.max(la1,la2)<latlng.lat-dLat || Math.min(la1,la2)>latlng.lat+dLat ||
         Math.max(lo1,lo2)<latlng.lng-dLng || Math.min(lo1,lo2)>latlng.lng+dLng) continue;
      if(op?.segmentPoint){
        const hit=op.segmentPoint(la1,lo1,la2,lo2);if(!Array.isArray(hit)||!Number.isFinite(hit[0])||!Number.isFinite(hit[1]))continue;
        const pp=map.latLngToContainerPoint(hit),d=(pp.x-p0.x)**2+(pp.y-p0.y)**2;
        if(d<nearDistance){nearDistance=d;near=hit;nearKind=kind;}
        continue;
      }
      const a=map.latLngToContainerPoint([la1,lo1]);
      const b=map.latLngToContainerPoint([la2,lo2]);
      const dx=b.x-a.x, dy=b.y-a.y, den=dx*dx+dy*dy;
      let t=den?((p0.x-a.x)*dx+(p0.y-a.y)*dy)/den:0;
      t=Math.max(0,Math.min(1,t));
      const qx=a.x+t*dx, qy=a.y+t*dy;
      const d=(qx-p0.x)**2+(qy-p0.y)**2;
      if(d<nearDistance){ nearDistance=d; near=[la1+t*(la2-la1),lo1+t*(lo2-lo1)]; nearKind=kind; }
    }
  };
  /* Every layer uses ring bounds, including layers other than the edited one.
     Keep target-kind order unchanged: all vertices, then midpoints/endpoints,
     with segment projections used only when no discrete target wins. */
  const exc=(op&&op.exclude instanceof Set&&op.exclude.size)?op.exclude:null;
  const scanRangeRefs=(L,c)=>{
    const nearby=[];
    for(const r of c.refs){
      if(exc?.has(r.f))continue;
      if(r.maxLat<latlng.lat-dLat||r.minLat>latlng.lat+dLat||r.maxLng<latlng.lng-dLng||r.minLng>latlng.lng+dLng)continue;
      if(!preferir||featureVisible(L,r.f))nearby.push(r);
    }
    if(preferir)for(const r of nearby)scan(r.ll,'vértice',0,r.ll.length,r,L);
    else if(op?.verticesOnly||S.snapVtxOn!==false)for(const r of nearby)scan(c.pts,'vértice',r.pointStart,r.pointEnd);
    if(op?.verticesOnly||L.gtype==='point')return;
    if(S.snapMidOn)for(const r of nearby)scan(c.mids,'ponto médio',r.midStart,r.midEnd);
    if(S.snapEndOn&&L.gtype==='line')for(const r of nearby){
      scan(r.ll,'extremidade',0,2);
      if(r.ll.length>2)scan(r.ll,'extremidade',r.ll.length-2,r.ll.length);
    }
    if(S.snapNearOn)for(const r of nearby)scanSegments(c.segs,'linha',r.segmentStart,r.segmentEnd);
  };
  // Accept caches made by older code too; validation and finite guards remain.
  const scanRefs=(L,c)=>{
    const vtx=preferir||op?.verticesOnly||S.snapVtxOn!==false, so=!!op?.verticesOnly;
    for(const r of c.refs){
      if(exc?.has(r.f)||(preferir&&!featureVisible(L,r.f))) continue;
      const ll=r.ll, n=ll.length;
      if(r.maxLat<latlng.lat-dLat||r.minLat>latlng.lat+dLat||r.maxLng<latlng.lng-dLng||r.minLng>latlng.lng+dLng) continue;
      if(vtx) scan(ll,'vértice',0,ll.length,r,L);
      if(so||L.gtype==='point'||n<4) continue;
      const fecha=r.polygon&&n>4&&(ll[0]!==ll[n-2]||ll[1]!==ll[n-1]);
      if(S.snapMidOn){ const m=[]; for(let i=0;i+3<n;i+=2) m.push((ll[i]+ll[i+2])/2,(ll[i+1]+ll[i+3])/2);
        if(fecha) m.push((ll[n-2]+ll[0])/2,(ll[n-1]+ll[1])/2); scan(m,'ponto médio'); }
      if(S.snapEndOn&&L.gtype==='line') scan([ll[0],ll[1],ll[n-2],ll[n-1]],'extremidade');
      if(S.snapNearOn){ const sg=[]; for(let i=0;i+3<n;i+=2) sg.push(ll[i],ll[i+1],ll[i+2],ll[i+3]);
        if(fecha) sg.push(ll[n-2],ll[n-1],ll[0],ll[1]); scanSegments(sg,'linha'); }
    }
  };
  const scanCentros=(c,L)=>{
    if(!c.cens||!c.cens.length) return;
    if(!exc&&!preferir){ scan(c.cens,'centro'); return; }
    const m=[]; for(let i=0;i<c.cens.length;i+=2) if(!exc?.has(c.censF[i/2])&&(!preferir||featureVisible(L,c.censF[i/2]))) m.push(c.cens[i],c.cens[i+1]);
    scan(m,'centro');
  };
  const ativa=(!op?.allLayers && S.snapEscopo==='ativa' && typeof activeLayer==='function')? activeLayer() : null;
  S.layers.forEach(L=>{ if(!L || L.visible===false || !L.features) return;
    /* cotas são anotação: suas linhas passam rente aos cantos da figura e
       puxariam o vértice arrastado para fora do lugar */
    if(window.GeoMineDimensions?.isLayer?.(L)) return;
    // Na edição, "ignoraL" identifica a camada da feição manipulada. Excluir
    // a camada inteira impedia o snap em todas as outras linhas dela. Só há
    // exclusão total quando uma chamada pedir isso explicitamente.
    if(op&&op.ignoreLayer&&ignoraL&&L===ignoraL) return;
    if(preferir&&treeGroupHidden(L))return;
    if(ativa && L!==ativa) return;                    // escopo "só camada ativa"
    // While this feature is excluded, its old coordinates cannot attract the
    // pointer. Reuse the gesture's snapshot for every other unchanged feature
    // rather than rebuilding the entire layer after the first pointer move.
    const c=L._vertexSnapCache&&exc?.has(L._vertexEditedFeature)?L._vertexSnapCache:snapCacheOf(L);
    if(!op?.verticesOnly && S.snapCenterOn) scanCentros(c,L);
    if(c.refRanges){scanRangeRefs(L,c);return;}
    if(preferir||(exc && c.refs.some(r=>exc.has(r.f)))){ scanRefs(L,c); return; }
    if(op?.verticesOnly||S.snapVtxOn!==false) scan(c.pts,'vértice');
    if(!op?.verticesOnly && S.snapMidOn && c.mids) scan(c.mids,'ponto médio');
    if(!op?.verticesOnly && S.snapEndOn) scan(endpointsOf(L),'extremidade');
    if(!op?.verticesOnly && S.snapNearOn && c.segs) scanSegments(c.segs,'linha'); }); // qualquer ponto do segmento
  // vértices do próprio traçado em andamento (fechar polígono no 1º ponto)
  if(S.drawBuf&&S.drawBuf.length) scan(S.drawBuf.flatMap(q=>[q[0],q[1]]),'vértice do desenho');
  if(vertice){best=vertice;bestKind='vértice';}
  if(!best&&near){best=near;bestKind=nearKind;}
  if(best){
    // indicador visual momentâneo
    if(!op || op.flash!==false){
      const mk=L2.circleMarker(best,{radius:9,color:'#37c0aa',weight:2.5,fill:false,interactive:false}).addTo(map);
      setTimeout(()=>{ try{map.removeLayer(mk);}catch(e){} },450);
    }
    return {latlng:L2.latLng(best[0],best[1]),snapped:true,kind:bestKind,...(referencia?{native:referencia}:{})};
  }
  return {latlng, snapped:false};
}

/* Feição selecionável mais próxima em pixels. Diferentemente do snap de
   desenho (que respeita vértice/meio/extremidade), esta busca considera todo
   o traço: serve para avisar com a cruz e permite selecionar sem precisar
   acertar exatamente uma linha fina. */
const REGUA_EMPATE_PX=1e-5;
function feicaoMaisProximaPx(latlng, tolerancia, soLinha, camadas, regua=false, aceitarParte=null){
  if(!map || !latlng) return null;
  const centro=map.latLngToContainerPoint(latlng);
  // A régua usa pixels contínuos para encaixar nos dois lados de taludes estreitos.
  const projetar=regua ? q=>map.project(L2.latLng(q)) : q=>map.latLngToContainerPoint(q);
  const p0=regua?projetar(latlng):centro;
  const tol=tolerancia||SNAP_PX;
  let melhor=null, dMelhor=tol*tol;
  const p1=map.containerPointToLatLng([centro.x+tol,centro.y+tol]);
  const dLat=Math.abs(p1.lat-latlng.lat)*1.8,dLng=Math.abs(p1.lng-latlng.lng)*1.8;
  /* O escopo "só a camada ativa" pertence ao ÍMÃ (snapLatLng), não à
     SELEÇÃO: com ele aplicado aqui, um clique em qualquer linha devolvia
     sempre a feição da camada ativa (ex.: o limite DCE) e nada mais era
     selecionável. A seleção enxerga todas as camadas visíveis. */
  const ativa=null;
  const testaPonto=(q,L,idx,f,ringIndex,vertexIndex,sourceRing,sourceRingIndex)=>{
    if(!Number.isFinite(q[0])||!Number.isFinite(q[1]))return;
    const p=map.latLngToContainerPoint(q);
    const d=(p.x-p0.x)**2+(p.y-p0.y)**2;
    if(d<=dMelhor){ dMelhor=d; melhor={d:Math.sqrt(d),L,idx,f,
      ringIndex,vertexIndex,sourceRing,sourceRingIndex,latlng:L2.latLng(q),snapped:true,kind:'vértice'}; }
  };
  const testaSegmento=(aLL,bLL,L,idx,f,ringIndex,segIndex,sourceRing,sourceRingIndex)=>{
    if(![...aLL,...bLL].every(Number.isFinite))return;
    const a=projetar(aLL), b=projetar(bLL);
    const dx=b.x-a.x,dy=b.y-a.y,den=dx*dx+dy*dy;
    let t=den?((p0.x-a.x)*dx+(p0.y-a.y)*dy)/den:0;
    t=Math.max(0,Math.min(1,t));
    const qx=a.x+t*dx,qy=a.y+t*dy,d=(qx-p0.x)**2+(qy-p0.y)**2;
    if(d>(regua?tol*tol:dMelhor))return;
    const dist=Math.sqrt(d);
    if(regua&&melhor&&dist>melhor.d+REGUA_EMPATE_PX)return;
    const candidato={d:dist,L,idx,f,ringIndex,segIndex,sourceRing,sourceRingIndex,t,
      latlng:regua?map.unproject([qx,qy]):map.containerPointToLatLng([qx,qy]),snapped:true,kind:'feição'};
    if(regua&&!GeoMineRuler.prefereEncaixe(candidato,melhor))return;
    melhor=candidato;dMelhor=d;
  };
  for(const L of (camadas||S.layers)){
    if(!L || L.visible===false || !L.features || (ativa && L!==ativa)) continue;
    if(soLinha && !['line','polygon'].includes(L.gtype)) continue;
    const refs=snapCacheOf(L).refs||[];
    for(const e of refs){
      const f=e.f,idx=e.idx,ringIndex=e.ringIndex,ll=e.ll;
      if(!f || (typeof featureVisible==='function' && !featureVisible(L,f))) continue;
      // Rejeição espacial barata: somente feições cuja caixa toca a pequena
      // janela da mira chegam à projeção em pixels. Não há mais corte por
      // quantidade; linhas no fim de camadas grandes continuam elegíveis.
      if(e.maxLat<latlng.lat-dLat||e.minLat>latlng.lat+dLat||
         e.maxLng<latlng.lng-dLng||e.minLng>latlng.lng+dLng) continue;
      if(aceitarParte&&!aceitarParte(L,e.sourceRing))continue;
      if(L.gtype==='point'){
        for(let i=0;i<ll.length;i+=2)testaPonto([ll[i],ll[i+1]],L,idx,f,ringIndex,i/2,e.sourceRing,e.sourceRingIndex);
        continue;
      }
      for(let i=0;i<ll.length-2;i+=2)
        testaSegmento([ll[i],ll[i+1]],[ll[i+2],ll[i+3]],L,idx,f,ringIndex,i/2,e.sourceRing,e.sourceRingIndex);
      if(L.gtype==='polygon'&&ll.length>4)
        testaSegmento([ll[ll.length-2],ll[ll.length-1]],[ll[0],ll[1]],L,idx,f,ringIndex,ll.length/2-1,e.sourceRing,e.sourceRingIndex);
    }
  }
  return melhor;
}

let _cursorSnapTempo=0;
function cursorSnapEl(){
  const mc=map&&map.getContainer?map.getContainer():null;
  if(!mc) return null;
  let el=mc.querySelector('.snap-lock-target');
  if(!el){
    el=document.createElement('div'); el.className='snap-lock-target';
    el.innerHTML='<span></span>'; mc.appendChild(el);
  }
  return el;
}
function limpaCursorSnap(){
  const mc=map&&map.getContainer?map.getContainer():null;
  if(mc) mc.classList.remove('cursor-snap-locked');
  const el=mc&&mc.querySelector('.snap-lock-target');
  if(el) el.style.display='none';
  S._cursorSnapLL=null;
}
function mostraCursorSnap(hit){
  const mc=map&&map.getContainer?map.getContainer():null, el=cursorSnapEl();
  if(!mc||!el||!hit||!hit.snapped){ limpaCursorSnap(); return; }
  const p=map.latLngToContainerPoint(hit.latlng);
  el.style.left=p.x+'px'; el.style.top=p.y+'px'; el.style.display='block';
  let z=Number(hit.z);
  if(!Number.isFinite(z) && S.tool==='measure' && typeof measHitZ==='function'){
    try{ z=Number(measHitZ(hit)); }catch(_){ z=NaN; }
  }
  const tx=el.querySelector('span'); if(tx) tx.textContent=(hit.kind||'snap')+
    (Number.isFinite(z)?` · Z ${z.toFixed(2)} m`:'');
  mc.classList.add('cursor-snap-locked');
  S._cursorSnapLL=hit.latlng;
}
function atualizaCursorSnap(latlng){
  const el=map&&map.getContainer?map.getContainer():null;
  if(!el) return;
  // The active vertex gesture already resolves its own snap with the edited
  // feature excluded. Hover must not repeat that query or rebuild its cache.
  if(S._vtxDragging||(typeof ED!=='undefined'&&ED.drag)){
    el.classList.remove('cursor-snap');S._cursorSnapHit=null;limpaCursorSnap();return;
  }
  if(['line','poly'].includes(S.tool)&&S.drawBuf?.length){
    const now=typeof performance!=='undefined'?performance.now():Date.now();
    _cursorSnapTempo=now;
    const hit=GeoMineOrtho.drawing(latlng);GeoMineOrtho.preview(hit);
    S._cursorSnapHit=hit;if(hit.snapped||hit.orthogonal||hit.guided)mostraCursorSnap({...hit,snapped:true});else limpaCursorSnap();return;
  }
  GeoMineOrtho.clearPreview();
  if(S.tool==='measure'&&measMode()==='points'&&window.GeoMineRuler){
    const now=performance.now();if(now-_cursorSnapTempo<45)return;_cursorSnapTempo=now;
    const hit=GeoMineRuler.snap(latlng);S._cursorSnapHit=hit;
    el.classList.remove('cursor-snap');
    if(hit)mostraCursorSnap(hit);else limpaCursorSnap();return;
  }
  if(!S.snapOn){
    el.classList.remove('cursor-snap'); S._cursorSnapHit=null; limpaCursorSnap(); return;
  }
  const agora=(typeof performance!=='undefined'?performance.now():Date.now());
  if(agora-_cursorSnapTempo<45) return;
  _cursorSnapTempo=agora;
  if(S.tool==='measure' && typeof measMode==='function' && measMode()==='lines'){
    const hit=GeoMineRuler.encaixeLinha(latlng);
    S._cursorSnapHit=hit||null;
    el.classList.remove('cursor-snap');
    if(S._cursorSnapHit){
      mostraCursorSnap({...S._cursorSnapHit,kind:(S.meas.lineRefs||[]).length?'PONTO 2':'PONTO 1'});
    }else limpaCursorSnap();
    return;
  }
  if(S.tool==='measure' && typeof measMode==='function' && measMode()==='points'
     && !(document.getElementById('mbSnap')||{}).checked){
    S._cursorSnapHit=null; el.classList.remove('cursor-snap'); limpaCursorSnap(); return;
  }
  if(['point','line','poly','forma','measure'].includes(S.tool)){
    const alvo=snapLatLng(latlng,null,{flash:false});
    S._cursorSnapHit=alvo.snapped?alvo:null;
    el.classList.remove('cursor-snap');
    if(alvo.snapped) mostraCursorSnap(alvo); else limpaCursorSnap();
    return;
  }
  /* Área contribuinte: com a marcação armada, a mira mostra a linha de fluxo
     em que o ponto vai grudar (a mesma busca que o toque usa). Sem isto o ímã
     parecia desligado nesta ferramenta, embora o toque grudasse. */
  if(S.tool==='lamina'&&window.GeoMineOriginalD8){
    const picked=GeoMineOriginalD8.snap(latlng);S._cursorSnapHit=null;el.classList.remove('cursor-snap');
    if(picked.snap)mostraCursorSnap({latlng:picked.latlng,snapped:true,kind:'linha de drenagem'});else limpaCursorSnap();
    return;
  }
  if(S.tool==='basin'&&window.GeoMinePointCatchment?.snapPreview){
    const alvo=GeoMinePointCatchment.snapPreview(latlng);
    S._cursorSnapHit=null; el.classList.remove('cursor-snap');
    if(alvo) mostraCursorSnap(alvo); else limpaCursorSnap();
    return;
  }
  limpaCursorSnap();
  if(S.tool!=='select'){
    el.classList.remove('cursor-snap'); S._cursorSnapHit=null; return;
  }
  const hit=feicaoSobPonto(latlng,SNAP_PX);
  S._cursorSnapHit=hit;
  el.classList.remove('cursor-snap');
  if(hit) mostraCursorSnap(hit); else limpaCursorSnap();
}
(function snapUI(){
  const btn=document.getElementById('btnSnap');
  const menu=document.getElementById('snapMenu');
  if(!btn||!menu) return;
  const g=id=>document.getElementById(id);
  const sync=()=>{
    btn.classList.toggle('on', S.snapOn||S.orthoOn);
    g('snEnable').checked=S.snapOn;
    g('snVtx').checked=(S.snapVtxOn!==false);
    g('snMid').checked=!!S.snapMidOn;
    g('snEnd').checked=!!S.snapEndOn;
    g('snNear').checked=!!S.snapNearOn;
    if(g('snCen')) g('snCen').checked=!!S.snapCenterOn;
    g('snEscAtiva').checked=(S.snapEscopo==='ativa');
    g('snEscTodas').checked=(S.snapEscopo!=='ativa');
    // reflete no CAD (fonte compartilhada)
    const cv=g('cadSnapV'), cm=g('cadSnapM');
    if(cv) cv.checked=(S.snapVtxOn!==false); if(cm) cm.checked=!!S.snapMidOn;
    const dica = S.snapOn ? ('Snap: '+[S.snapVtxOn!==false?'vértice':'', S.snapMidOn?'meio':'',
        S.snapEndOn?'pontas':'', S.snapNearOn?'linha mais próxima':'', S.snapCenterOn?'centro':'']
        .filter(Boolean).join('+')+' · '+(S.snapEscopo==='ativa'?'camada ativa':'todas')) : 'Snap desligado';
    btn.title=dica+' · ORTO '+(S.orthoOn?'ligado':'desligado')+' · F8 (clique para opções)';
  };
  const abrir=()=>{
    sync();
    // posiciona o menu ao lado direito do botão do ímã (segue a barra de ferramentas)
    const r=btn.getBoundingClientRect();
    menu.classList.add('on');
    popupFitViewport(menu,r.right+8,r.top,8);
  };
  const fechar=()=>menu.classList.remove('on');
  btn.onclick=(e)=>{ e.stopPropagation(); menu.classList.contains('on')?fechar():abrir(); };
  document.addEventListener('click',e=>{ if(!menu.contains(e.target) && e.target!==btn) fechar(); });
  /* Esc fecha o menu do snap como qualquer outro comando */
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&menu.classList.contains('on')){
      e.preventDefault(); e.stopImmediatePropagation(); fechar();
    }
  },true);

  g('snEnable').onchange=e=>{ S.snapOn=e.target.checked;
    if(!S.snapOn){ try{ map.getContainer().classList.remove('cursor-snap'); }catch(_){} S._cursorSnapHit=null; }
    sync();
    toast('Snap '+(S.snapOn?'ligado':'desligado')); };
  g('snVtx').onchange=e=>{ S.snapVtxOn=e.target.checked; if(S.snapVtxOn||S.snapMidOn||S.snapEndOn||S.snapNearOn||S.snapCenterOn){S.snapOn=true;} sync(); };
  if(g('snCen')) g('snCen').onchange=e=>{ S.snapCenterOn=e.target.checked; S.layers.forEach(l=>l._snapCache=null);
    if(S.snapCenterOn){S.snapOn=true;} sync(); };
  g('snMid').onchange=e=>{ S.snapMidOn=e.target.checked; S.layers.forEach(l=>l._snapCache=null);
    if(S.snapMidOn){S.snapOn=true;} sync(); };
  g('snEnd').onchange=e=>{ S.snapEndOn=e.target.checked; S.layers.forEach(l=>l._endCache=null);
    if(S.snapEndOn){S.snapOn=true;} sync(); };
  g('snNear').onchange=e=>{ S.snapNearOn=e.target.checked; S.layers.forEach(l=>l._snapCache=null);
    if(S.snapNearOn){S.snapOn=true;} sync(); };
  g('snEscAtiva').onchange=()=>{ S.snapEscopo='ativa'; sync(); };
  g('snEscTodas').onchange=()=>{ S.snapEscopo='todas'; sync(); };
  window.GeoMineSnapSync=sync;
  GeoMineOrtho.bind();
  sync();
})();

/* ---- informa\u00e7\u00f5es da fei\u00e7\u00e3o mais pr\u00f3xima ------------------------------------
   Percorre as camadas vis\u00edveis e mede a dist\u00e2ncia do toque a cada fei\u00e7\u00e3o \u2014 a
   pontos, aos v\u00e9rtices e aos SEGMENTOS, porque numa linha o ponto mais pr\u00f3ximo
   quase nunca \u00e9 um v\u00e9rtice. Assim n\u00e3o \u00e9 preciso acertar o tra\u00e7ado.          */
let infoPop=null;
function infoFecha(){ if(infoPop){ try{
  // O Leaflet conserva o balão fechado no DOM durante a animação. O próximo toque já pertence ao mapa.
  const card=infoPop.getElement();if(card?.classList.contains('gm-block-popup'))card.inert=true;
  map.closePopup(infoPop); }catch(e){} infoPop=null; } }

function distPtSeg(p,a,b){
  const vx=b[0]-a[0], vy=b[1]-a[1], L2s=vx*vx+vy*vy;
  if(L2s<1e-12) return Math.hypot(p[0]-a[0], p[1]-a[1]);
  let t=((p[0]-a[0])*vx+(p[1]-a[1])*vy)/L2s;
  t=Math.max(0,Math.min(1,t));
  return Math.hypot(p[0]-(a[0]+t*vx), p[1]-(a[1]+t*vy));
}
