/* Touch equivalents for the existing mouse/keyboard commands. No geometry
   engine or permission rule is bypassed: actions reuse the desktop handlers. */
(function(root){
'use strict';if(root.GeoMineTouchWorkspace)return;
const nav=root.navigator||{},ipad=/iPad|iPhone|iPod/i.test(nav.userAgent||'')||/Mac/i.test(nav.platform||'')&&nav.maxTouchPoints>1;
let enabled=ipad||/Android/i.test(nav.userAgent||'')||!!root.matchMedia?.('(pointer:coarse)').matches;
let additive=false,boxSelection=false,pan3D=false,hold=null,tap=null,lastSurface=null,lastPoint=null,consumed=null,frame=0;
/* CANETA SEM PRESSÃO (Apple Pencil USB-C) E BOTÃO DIREITO NA TELA
   O botão direito não depende de pressão: segurar o dedo ou a caneta parados
   por meio segundo já vale como botão direito. Para quem prefere não esperar,
   o botão ◨ da barra arma o "botão direito": o próximo toque (dedo ou caneta)
   numa feição do mapa ou numa linha da árvore abre as propriedades ou o menu,
   e o botão se desarma sozinho. Com a caneta em contato, a palma apoiada na
   tela não conta como segundo toque nem cancela o "segurar". */
let secondary=false,sec=null,pen=null,penSeen=0;
const penActive=()=>pen!=null&&Date.now()-penSeen<1500;
const SECONDARY_ICON='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="3" width="12" height="18" rx="6"/><path d="M12 3v7M6 10h12"/><path d="M12.9 3.9a5.2 5.2 0 0 1 4.3 5.2H12.9z" fill="currentColor" stroke="none"/></svg>';
const contacts=new Set(),installed=new WeakSet();
const mapElement=()=>typeof map!=='undefined'?map?.getContainer?.():null;
const $=id=>document.getElementById(id),input=t=>t?.closest?.('input,textarea,select,[contenteditable="true"],button,a,.leaflet-control,.gm-touch-actions,.modal-bg,.modal,.feat-menu,.a3-float-menu');
const vertex=t=>!t?.closest?.('.gm-dimension-label')&&t?.closest?.('.gm-vtx-hit,.vtx,.vtx-mid,.vtx-mover,.leaflet-marker-icon');
function cancelHold(){if(hold)clearTimeout(hold.timer);hold=null;}
function enable(){enabled=true;document.body.classList.add('gm-touch-ui');mount();sync();}
function key(value,modifiers={}){
 const target=lastSurface?.isConnected?lastSurface:mapElement()||$('main')||document.body;
 const active=target.ownerDocument?.activeElement;if(active&&/INPUT|TEXTAREA|SELECT/.test(active.tagName))active.blur();
 return !target.dispatchEvent(new KeyboardEvent('keydown',{key:value,code:value,bubbles:true,cancelable:true,...modifiers}));
}
function finish(){
 const draft=['line','poly'].includes(S.tool)&&S.drawBuf?.length;
 if(draft){completeDrawing();sync();return;}
 const active=!['select','pan','vertex'].includes(S.tool)||typeof cmdEmAndamento==='function'&&cmdEmAndamento()||typeof S._pickPonto==='function'||typeof S._pickLimite==='function'||typeof ED!=='undefined'&&(ED.pend||ED.drag);
 if(active){if(!key('Enter'))key('Escape');sync();return;}
 if(typeof ED!=='undefined'&&ED.on&&typeof edLigar==='function')edLigar(false,true);
 if(typeof mselClear==='function')mselClear(true);S.selFeat=null;S.selRaster=null;
 if(typeof clearVertices==='function')clearVertices();if(typeof highlightSel==='function')highlightSel();
 setTool('select');refreshUI();sync();
}
function actions(){
 if(!['select','pan','vertex'].includes(S.tool))return key('Enter');
 const q=S.selFeat,L=q&&(q.layer||S.layers.find(l=>l.id===q.layerId)),f=L?.features[q.idx];
 if(L&&f){
  let ll=lastPoint?.project===S.projectId?lastPoint.ll:null;
  if(!ll){let g=f.geom;while(Array.isArray(g?.[0]?.[0]))g=g[0];const p=Array.isArray(g?.[0])?g[0]:g;
   if(p){const w=toWGS(L.crs,p[0],p[1]);ll=L2.latLng(w[1],w[0]);}}
  if(ll){showFeatureProperties();openFeatMenu(L,q.idx,ll);return true;}
 }
 if(S.msel?.items?.length){const it=S.msel.items[0],l=S.layers.find(l=>l.id===it.layerId),f=l?.features[it.idx];
  if(l&&f){let g=f.geom;while(Array.isArray(g?.[0]?.[0]))g=g[0];const p=Array.isArray(g?.[0])?g[0]:g,w=toWGS(l.crs,p[0],p[1]);openFeatMenu(l,it.idx,L2.latLng(w[1],w[0]));return true;}}
 toast('Toque em uma feição ou mantenha o dedo parado sobre ela para abrir as ações.');return false;
}
function suppressTap(e){return !!consumed&&Date.now()<consumed.until&&Math.hypot((e.clientX??consumed.x)-consumed.x,(e.clientY??consumed.y)-consumed.y)<28;}
const nativeSurface='#map,#sheetWrap,#cava2Workspace,#v3d,#ribbonPop,#propDock,#propBox,#edBox,#selBox,#measBox,#right,.feat-menu,.a3-float-menu,.ribmini,.gm-touch-actions,canvas';
const nativeEditor=t=>{
 const e=t?.nodeType===1?t:t?.parentElement;
 if(!e)return false;if(e.closest?.('input,textarea,select'))return true;
 const boundary=e.closest?.('[contenteditable]');return boundary?String(boundary.getAttribute('contenteditable')).toLowerCase()!=='false':!!e.isContentEditable;
};
function clearNativeEditing(doc=document){
 const active=doc.activeElement;
 if(active?.tagName==='IFRAME'){
  try{if(active.contentDocument)clearNativeEditing(active.contentDocument);}catch(_){}
  active.blur();
 }else if(nativeEditor(active))active.blur();
 // A seleção colapsada é o cursor de texto. Tirar o foco não basta: o WebKit conserva
 // o cursor de um contenteditable quando o clique cai em área sem seleção de texto, e
 // com ele o iPad continua oferecendo Colar / Selecionar / Formatar.
 const selection=doc.defaultView?.getSelection?.();if(selection?.rangeCount)selection.removeAllRanges();
 // Chamado de dentro de um quadro (aba Cava): a página de fora também solta a edição.
 try{const view=doc.defaultView,up=view?.parent;if(up&&up!==view){
  const outer=up.document;if(nativeEditor(outer.activeElement))outer.activeElement.blur();
  const outerSelection=up.getSelection?.();if(outerSelection?.rangeCount)outerSelection.removeAllRanges();
 }}catch(_){}
}
function installNativeContextGuard(doc){
 const scope=t=>{const e=t?.nodeType===1?t:t?.parentElement;return !!e?.closest?.(nativeSurface)&&!nativeEditor(e)&&!e.matches('#propDock img.pr-miniatura');};
 const clearEditing=()=>clearNativeEditing(doc);
 const style=doc.createElement('style');style.id='gmNativeContextGuard';
 style.textContent=`:where(${nativeSurface}),:where(${nativeSurface}) *{-webkit-touch-callout:none!important;-webkit-user-select:none!important;user-select:none!important}
 :where(${nativeSurface}) :is(input,textarea,[contenteditable]:not([contenteditable="false"])),:where(${nativeSurface}) :is(input,textarea,[contenteditable]:not([contenteditable="false"])) *{-webkit-touch-callout:default!important;-webkit-user-select:text!important;user-select:text!important}
 .feat-menu{touch-action:none;-webkit-user-drag:none}.feat-menu .fm-it:focus-visible,.feat-menu .fm-x:focus-visible{outline:2px solid var(--amber,#f5a524);outline-offset:-3px}`;
 (doc.head||doc.documentElement).appendChild(style);
 // O clique direito continua chegando ao menu do GeoMine. Apenas a ação
 // nativa de texto do navegador é cancelada, inclusive em mouse no iPad.
 // O menu de texto do aparelho (Colar / Selecionar / Selecionar Tudo / Ferramentas
 // de Escrita / Formatar) não depende do contextmenu: o iPad o monta a partir do
 // cursor ou da seleção que estiver viva na página, e o mostra por cima dos
 // comandos do GeoMine. Print de 19/11/2026: uma célula da tabela de atributos
 // tinha ficado com o cursor. Por isso todo clique secundário fora de um campo
 // encerra o que estava em edição, em qualquer ponto da tela.
 const releaseStaleEditing=e=>{
  const t=e.target;if(nativeEditor(t))return;
  if(scope(t)){clearEditing();return;}
  const active=doc.activeElement;if(nativeEditor(active))active.blur();
  const s=doc.defaultView?.getSelection?.();if(!s||!s.rangeCount)return;
  // Texto comum selecionado sob o ponteiro (histórico de comandos, relatório)
  // continua selecionado: ali o Copiar do navegador é o que a pessoa quer.
  let own=false;try{own=!s.isCollapsed&&!nativeEditor(s.anchorNode)&&t?.nodeType===1&&s.containsNode(t,true);}catch(_){}
  if(!own)s.removeAllRanges();
 };
 doc.addEventListener('pointerdown',e=>{if(e.button===2)releaseStaleEditing(e);},{capture:true,passive:true});
 doc.addEventListener('mousedown',e=>{if(e.button===2)releaseStaleEditing(e);},{capture:true,passive:true});
 doc.addEventListener('contextmenu',e=>{releaseStaleEditing(e);if(scope(e.target))e.preventDefault();},{capture:true,passive:false});
 // Um campo que perde o foco de verdade não deixa cursor nem seleção para trás.
 // Com a janela em segundo plano o campo continua sendo o elemento ativo, e o
 // cursor espera a volta; indo o foco para outro campo, ele cuida da própria seleção.
 doc.addEventListener('focusout',e=>{
  const t=e.target;if(!nativeEditor(t)||doc.activeElement===t||nativeEditor(e.relatedTarget))return;
  const s=doc.defaultView?.getSelection?.();if(!s||!s.rangeCount)return;
  const root=t.closest?.('[contenteditable]:not([contenteditable="false"])')||t;
  if(s.isCollapsed||root.contains(s.anchorNode))s.removeAllRanges();
 },{capture:true,passive:true});
 doc.addEventListener('selectstart',e=>{if(scope(e.target))e.preventDefault();},{capture:true,passive:false});
 doc.addEventListener('pointerdown',e=>{if(scope(e.target))clearEditing();},{capture:true,passive:true});
 doc.addEventListener('selectionchange',()=>{const s=doc.defaultView?.getSelection?.();if(s&&!s.isCollapsed&&(scope(s.anchorNode)||scope(s.focusNode)))s.removeAllRanges();});
 // WebKit can show its writing/paste bar without emitting contextmenu.
 // Command rows therefore use an explicit tap; no editable text gesture is
 // started. A drag scrolls this menu and never activates a command.
 let menuPointer=null,compatibility=null;
 const commandMenu=t=>{const e=t?.nodeType===1?t:t?.parentElement;return !nativeEditor(e)?e?.closest?.('.feat-menu'):null;};
 doc.addEventListener('touchstart',e=>{if(commandMenu(e.target)&&e.cancelable)e.preventDefault();},{capture:true,passive:false});
 doc.addEventListener('pointerdown',e=>{
  compatibility=null;const menu=commandMenu(e.target);if(!menu)return;
  if(e.pointerType==='touch'&&penActive()){if(e.cancelable)e.preventDefault();return;}
  if(e.isPrimary===false||e.button!==0){menuPointer=null;clearEditing();if(e.cancelable)e.preventDefault();return;}
  const action=e.target.closest?.('.fm-it,.fm-x');menuPointer={id:e.pointerId,menu,action,x:e.clientX,y:e.clientY,top:menu.scrollTop,at:Date.now(),project:S.projectId,moved:false,pointerType:e.pointerType};
  clearEditing();if(e.cancelable)e.preventDefault();
 },{capture:true,passive:false});
 doc.addEventListener('pointermove',e=>{const q=menuPointer;if(!q||q.id!==e.pointerId)return;
  if(Math.hypot(e.clientX-q.x,e.clientY-q.y)>10)q.moved=true;
  if(q.moved)q.menu.scrollTop=q.top+q.y-e.clientY;if(e.cancelable)e.preventDefault();
 },{capture:true,passive:false});
 doc.addEventListener('pointerup',e=>{const q=menuPointer;if(!q||q.id!==e.pointerId)return;menuPointer=null;if(e.cancelable)e.preventDefault();
  compatibility={x:e.clientX,y:e.clientY,until:Date.now()+500};
  if(q.moved||(q.pointerType!=='mouse'&&Date.now()-q.at>650)||S.projectId!==q.project||!q.action?.isConnected||q.action.disabled)return;
  const r=q.action.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)return;
  clearEditing();q.action.click();
 },{capture:true,passive:false});
 doc.addEventListener('pointercancel',e=>{if(menuPointer?.id===e.pointerId)menuPointer=null;},{capture:true,passive:true});
 doc.addEventListener('click',e=>{const c=compatibility;if(c&&e.isTrusted&&Date.now()<c.until&&Math.hypot(e.clientX-c.x,e.clientY-c.y)<4){compatibility=null;e.preventDefault();e.stopImmediatePropagation();}},{capture:true});
 doc.defaultView?.addEventListener('blur',()=>{menuPointer=null;compatibility=null;});
}
function install(doc){
 if(!doc||installed.has(doc))return;installed.add(doc);
 installNativeContextGuard(doc);
 doc.addEventListener('pointerdown',e=>{
  if(!contacts.size)consumed=null;
  if(e.pointerType!=='touch'&&e.pointerType!=='pen')return;enable();
  // Caneta em contato: a palma apoiada na tela é ignorada.
  if(e.pointerType==='touch'&&penActive())return;
  if(e.pointerType==='pen'){pen=e.pointerId;penSeen=Date.now();contacts.clear();}
  contacts.add(e.pointerId);cancelHold();
  const t=e.target,container=doc===document?mapElement():t.closest?.('canvas')||doc.body;
  const row=t.closest?.('.layer,.clsrow,.ghead,.grp'),inMap=container?.contains(t);
  tap=contacts.size===1&&e.pointerType==='touch'&&doc===document&&inMap&&!input(t)&&!vertex(t)&&['point','line','poly','barragemProjeto','diqueProjeto'].includes(S.tool)?
    {id:e.pointerId,x:e.clientX,y:e.clientY,at:Date.now(),project:S.projectId,tool:S.tool}:null;
  if(inMap){lastSurface=container;
   if(doc===document){const r=container.getBoundingClientRect();lastPoint={project:S.projectId,ll:map.containerPointToLatLng([e.clientX-r.left,e.clientY-r.top])};}}
  if(contacts.size!==1||e.isPrimary===false||input(t)||vertex(t)||row&&t.closest('.drag')||!row&&!inMap)return;
  // Botão direito armado: este toque vale como botão direito ao soltar.
  const actionTarget=t.closest?.('.gm-dimension-label,.gm-dimension-part')||row||container;
  if(secondary){tap=null;sec={id:e.pointerId,x:e.clientX,y:e.clientY,target:actionTarget,project:S.projectId};return;}
  const q=hold={id:e.pointerId,x:e.clientX,y:e.clientY,target:actionTarget,project:S.projectId,timer:0,pen:e.pointerType==='pen',distance:row?TREE_DRAG_DISTANCE:10};
  q.timer=setTimeout(()=>{
   if(hold!==q||contacts.size!==1||S.projectId!==q.project||!q.target.isConnected)return;
   hold=null;tap=null;consumed={x:q.x,y:q.y,until:Date.now()+900,secondary:true,id:q.id};
   q.target.dispatchEvent(Object.assign(new MouseEvent('contextmenu',{clientX:q.x,clientY:q.y,button:2,buttons:0,bubbles:true,cancelable:true,view:doc.defaultView}),{gmLongPress:true}));
  },550);
 },{capture:true,passive:true});
 doc.addEventListener('pointermove',e=>{
  if(e.pointerType==='pen'&&e.pointerId===pen)penSeen=Date.now();
  // O movimento da palma não cancela o "segurar" da caneta.
  if(hold&&(e.pointerId!==hold.id?!(hold.pen&&e.pointerType==='touch'):Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>=hold.distance))cancelHold();
  if(sec&&e.pointerId===sec.id&&Math.hypot(e.clientX-sec.x,e.clientY-sec.y)>12)sec=null;   // arrastou: é navegação, não toque
  if(tap&&(tap.id!==e.pointerId||Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>10))tap=null;},{capture:true,passive:true});
 doc.addEventListener('pointerup',e=>{
  const q=sec;if(!q||q.id!==e.pointerId)return;sec=null;
  if(!secondary||S.projectId!==q.project||!q.target.isConnected||Math.hypot(e.clientX-q.x,e.clientY-q.y)>12)return;
  secondary=false;consumed={x:q.x,y:q.y,until:Date.now()+900,secondary:true,id:q.id};sync();
  q.target.dispatchEvent(Object.assign(new MouseEvent('contextmenu',{clientX:q.x,clientY:q.y,button:2,buttons:0,bubbles:true,cancelable:true,view:doc.defaultView}),{gmLongPress:true}));
 },{capture:true,passive:true});
 doc.addEventListener('contextmenu',e=>{
  if(e.gmLongPress||doc!==document||!mapElement()?.contains(e.target)||input(e.target))return;
  if(consumed?.secondary&&(suppressTap(e)||contacts.has(consumed.id)&&Math.hypot(e.clientX-consumed.x,e.clientY-consumed.y)<28)){e.preventDefault();e.stopImmediatePropagation();return;}
  const q=hold||sec;
  if(!q||!contacts.has(q.id))return;
  cancelHold();if(sec){sec=null;secondary=false;sync();}tap=null;
  consumed={x:e.clientX,y:e.clientY,until:Date.now()+900,secondary:true,id:q.id};
 },true);
 const finish=e=>{if(consumed?.secondary&&consumed.id===e.pointerId)consumed.until=Date.now()+900;contacts.delete(e.pointerId);if(hold?.id===e.pointerId)cancelHold();if(pen===e.pointerId)pen=null;if(e.type==='pointercancel'&&sec?.id===e.pointerId)sec=null;};
 doc.addEventListener('pointerup',finish,{capture:true,passive:true});doc.addEventListener('pointercancel',finish,{capture:true,passive:true});
 doc.addEventListener('pointercancel',()=>{tap=null;},{capture:true,passive:true});
 // Leaflet may discard the first compatibility click after a touch box/pan.
 // CAD taps have one explicit entry point; cancel only the synthetic mouse
 // click, while allowing every touchend/pointerup cleanup handler to finish.
 doc.addEventListener('touchend',e=>{const q=tap;tap=null;
  if(!q||e.touches.length||Date.now()-q.at>600||S.projectId!==q.project||S.tool!==q.tool)return;
  if(e.cancelable)e.preventDefault();consumed={x:q.x,y:q.y,until:Date.now()+900};
  const container=mapElement(),r=container?.getBoundingClientRect();if(!r)return;
  const ll=map.containerPointToLatLng([q.x-r.left,q.y-r.top]);
  const entregar=()=>{if(S.projectId===q.project&&S.tool===q.tool)onMapClick({latlng:ll,originalEvent:e});};
  if(q.tool==='diqueProjeto')root.GeoMinePainelDique.adiarToque(entregar);
  else setTimeout(entregar,0);
 },{capture:true,passive:false});
 // Allow pointerup/touchend cleanup to reach the editor. Only the subsequent
 // compatibility click is consumed; swallowing release events strands drags.
 doc.addEventListener('click',e=>{if(suppressTap(e)){e.preventDefault();e.stopImmediatePropagation();}},{capture:true});
 doc.addEventListener('scroll',cancelHold,{capture:true,passive:true});
}
function more(anchor){
 const cb=root.GeoMineClipboard;
 ribMiniMenu(anchor,'Comandos por toque',[
  {nome:secondary?'Cancelar o botão direito':'Botão direito no próximo toque',run:()=>{secondary=!secondary;sec=null;sync();}},
  ...(root.GeoMineFreehand?[{nome:root.GeoMineFreehand.on?'Desligar a mão livre':'Desenho à mão livre',run:()=>{root.GeoMineFreehand.toggle();sync();}}]:[]),
  ...(root.GeoMinePen?[{nome:root.GeoMinePen.asMouse?'Caneta: voltar a arrastar o mapa':'Caneta: fazer o papel do mouse',run:()=>root.GeoMinePen.toggle()}]:[]),
  {nome:'Ações da feição',run:actions},{nome:'Concluir comando',run:()=>key('Enter')},{nome:'Cancelar comando',run:()=>key('Escape')},
  {nome:'Desfazer',run:()=>doUndo()},
  {nome:additive?'Desativar seleção aditiva':'Somar à seleção',run:()=>{additive=!additive;sync();}},
  {nome:boxSelection?'Arrastar para navegar':'Selecionar por caixa',run:()=>{boxSelection=!boxSelection;if(boxSelection)setTool('select');sync();}},
  {nome:'Copiar seleção',run:()=>cb?.copy()},
  {nome:'Colar',run:()=>cb?.paste()},
  {nome:'Apagar seleção',run:()=>{if(S.tool==='vertex'&&typeof ED!=='undefined'&&ED.on)edApagarVertice();else key('Delete');}},
  {nome:'Salvar projeto',run:()=>root.saveProject(false)},
  ...(root.GeoMineImportRecovery?.available()?[{nome:'Recuperar projeto anterior ao TIFF',run:()=>root.GeoMineImportRecovery.recover({manual:true})}]:[]),
  {sep:true},{nome:pan3D?'3D: arrastar para orbitar':'3D: arrastar para deslocar',run:()=>{pan3D=!pan3D;sync();}},
  {nome:'Ajuda dos gestos',run:()=>toast('Dedo ou caneta — Toque: selecionar · Dois toques na camada: propriedades · Segurar meio segundo: botão direito (menu, propriedades ou concluir comando) · Botão ◨: o próximo toque vale como botão direito · Caneta no papel do mouse: arrastar seleciona por caixa, move a feição selecionada ou mira o ponto (entra ao levantar); os dedos movem o mapa · Mãozinha ao lado do ✓: desenho à mão livre · 3D: um dedo gira; dois dedos deslocam e fazem zoom.')}]);
 const menu=[...document.querySelectorAll('.ribmini')].at(-1);if(menu){const r=menu.getBoundingClientRect(),a=anchor.getBoundingClientRect();if(r.bottom>innerHeight-6)menu.style.top=Math.max(6,a.top-r.height-3)+'px';}
}
const OVERLAY_KEY='geomine.touch.caixaSobreMapa';let overlayBox=true;try{overlayBox=localStorage.getItem(OVERLAY_KEY)!=='0';}catch(_){}
function mount(){
 if(!$('gmTouchFinish')){
 const done=document.createElement('button');done.id='gmTouchFinish';done.type='button';done.className='gm-touch-finish';done.textContent='✓';done.title='Finalizar comando · sem comando, limpar seleção';done.setAttribute('aria-label','Finalizar comando ou limpar seleção');done.onclick=finish;$('main')?.append(done);
 }
 /* Mão livre (freehand-drawing.js): a mãozinha ao lado do ✓ liga e desliga o
    desenho arrastando a caneta. */
 if(!$('gmTouchFreehand')&&root.GeoMineFreehand){
 const hand=document.createElement('button');hand.id='gmTouchFreehand';hand.type='button';hand.className='gm-touch-freehand';
 hand.innerHTML='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 11.5V5a1.5 1.5 0 0 1 3 0v6"/><path d="M12.5 10V6.5a1.5 1.5 0 0 1 3 0V11"/><path d="M15.5 10.500V8.500a1.500 1.500 0 0 1 3 0V14a6 6 0 0 1-6 6h-1.200a5 5 0 0 1-3.900-1.900L4.700 14.700a1.500 1.500 0 0 1 2.300-1.900l2.500 2.400V11.500"/></svg>';
 hand.title='Desenho à mão livre: arraste a caneta para traçar (os dedos movem o mapa)';hand.setAttribute('aria-label','Desenho à mão livre');hand.setAttribute('aria-pressed','false');
 hand.onclick=()=>{root.GeoMineFreehand.toggle();sync();};$('main')?.append(hand);
 }
 if($('gmTouchActions'))return;
 const bar=document.createElement('nav');bar.id='gmTouchActions';bar.className='gm-touch-actions';bar.setAttribute('aria-label','Comandos de toque');
 /* CAIXA DO ✓ E DA MÃO LIVRE OPCIONAL (pedido de 01/12/2026): o botão "caixa" fica na barra de
    baixo, junto do snap, e liga/desliga os dois botões que ficam sobre o mapa. A escolha fica
    guardada no aparelho; o padrão continua ligado. */
 const BOX_ICON='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m7.500 12.500 2.500 2.500 5-6"/></svg>';
 const defs=[['overlay',BOX_ICON,'Mostrar ou ocultar os botões ✓ e mão livre sobre o mapa'],['secondary',SECONDARY_ICON,'Botão direito: o próximo toque encerra o comando ativo ou abre as propriedades da feição'],['more','•••','Comandos por toque']];
 bar.innerHTML=defs.map(([id,icon,title])=>'<button type="button" data-touch-action="'+id+'" title="'+title+'" aria-label="'+title+'"'+(['add','box','secondary','overlay'].includes(id)?' aria-pressed="false"':'')+'>'+icon+'</button>').join('');
 ($('mapTools')||$('main'))?.append(bar);
 bar.addEventListener('click',e=>{
  const b=e.target.closest('[data-touch-action]');if(!b)return;
  switch(b.dataset.touchAction){
   case 'actions':actions();break;case 'finish':key('Enter');break;case 'cancel':key('Escape');break;case 'undo':if(typeof doUndo==='function')doUndo();break;
   case 'secondary':secondary=!secondary;sec=null;if(secondary)toast('Botão direito armado: toque na feição ou na camada.');break;
   case 'overlay':overlayBox=!overlayBox;try{localStorage.setItem(OVERLAY_KEY,overlayBox?'1':'0');}catch(_){}
    if(!overlayBox&&root.GeoMineFreehand?.on)root.GeoMineFreehand.toggle();
    toast(overlayBox?'Botões ✓ e mão livre visíveis sobre o mapa.':'Botões ✓ e mão livre ocultos. Toque de novo neste botão para mostrar.');break;
   case 'add':additive=!additive;break;
   case 'box':boxSelection=!boxSelection;if(boxSelection)setTool('select');break;
   case 'more':more(b);break;
  }sync();
 });
}
let layerTrack=null,layerScroller=null,scrollDrag=null;
function layerScroll(){
 if(!enabled)return;const list=$('layerList'),panel=$('right');if(!list||!panel)return;
 let target=list;while(target&&target!==panel.parentElement){const css=getComputedStyle(target);if(target.scrollHeight>target.clientHeight+2&&/auto|scroll/.test(css.overflowY))break;target=target.parentElement;}
 if(!target||target===panel.parentElement||panel.getBoundingClientRect().width===0){if(layerTrack)layerTrack.hidden=true;return;}
 if(!layerTrack){layerTrack=document.createElement('div');layerTrack.className='gm-layer-scroll';layerTrack.id='gmLayerScroll';layerTrack.setAttribute('role','scrollbar');layerTrack.setAttribute('aria-label','Rolar camadas');layerTrack.setAttribute('aria-orientation','vertical');layerTrack.tabIndex=0;layerTrack.innerHTML='<div class="gm-layer-scroll-thumb"></div>';document.body.append(layerTrack);
  layerTrack.addEventListener('pointerdown',e=>{const r=layerTrack.getBoundingClientRect(),thumb=layerTrack.firstChild.getBoundingClientRect();scrollDrag={id:e.pointerId,y:e.clientY,top:layerScroller.scrollTop,scale:(layerScroller.scrollHeight-layerScroller.clientHeight)/Math.max(1,r.height-thumb.height)};if(e.target===layerTrack){layerScroller.scrollTop=(e.clientY-r.top-thumb.height/2)*scrollDrag.scale;scrollDrag.top=layerScroller.scrollTop;}layerTrack.setPointerCapture(e.pointerId);e.preventDefault();});
  layerTrack.addEventListener('pointermove',e=>{if(scrollDrag?.id!==e.pointerId)return;layerScroller.scrollTop=scrollDrag.top+(e.clientY-scrollDrag.y)*scrollDrag.scale;layerScroll();});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])layerTrack.addEventListener(type,()=>{scrollDrag=null;});
  layerTrack.addEventListener('keydown',e=>{if(['ArrowDown','ArrowUp','PageDown','PageUp','Home','End'].includes(e.key)){e.preventDefault();const step=e.key.startsWith('Page')?layerScroller.clientHeight*.8:27;layerScroller.scrollTop=e.key==='Home'?0:e.key==='End'?layerScroller.scrollHeight:layerScroller.scrollTop+(['ArrowUp','PageUp'].includes(e.key)?-step:step);layerScroll();}});
 }
 layerScroller=target;
 const r=target.getBoundingClientRect(),p=panel.getBoundingClientRect(),view=root.visualViewport;
 const top=Math.max(r.top,p.top,view?.offsetTop||0)+4;
 const bottom=Math.min(r.bottom,p.bottom,(view?.offsetTop||0)+(view?.height||innerHeight))-4;
 const height=bottom-top,range=target.scrollHeight-target.clientHeight;
 if(height<28||range<=1){layerTrack.hidden=true;return;}
 const thumb=Math.min(height,Math.max(28,height*target.clientHeight/target.scrollHeight));
 layerTrack.hidden=false;
 layerTrack.style.top=top+'px';
 layerTrack.style.left=(Math.min(r.right,p.right)-12)+'px';
 layerTrack.style.height=height+'px';
 layerTrack.firstChild.style.height=thumb+'px';
 layerTrack.firstChild.style.top=((height-thumb)*target.scrollTop/range)+'px';
 layerTrack.setAttribute('aria-controls',target.id);
 layerTrack.setAttribute('aria-valuenow',String(Math.round(target.scrollTop)));
 layerTrack.setAttribute('aria-valuemin','0');layerTrack.setAttribute('aria-valuemax',String(range));
}
function sync(){
 if(frame)return;frame=requestAnimationFrame(()=>{frame=0;mount();const bar=$('gmTouchActions');if(!bar)return;
  // Hydrology, Geology and Profiles share the same 2D map. Use the map's
  // own visibility rule, including when its view is restored from a project.
  const mapView=mapaVista2D();
  const visible=enabled&&(mapView||['v3d','layout','cava2'].includes(S._view));bar.hidden=!visible;
  const done=$('gmTouchFinish');
  const cx=mapView&&overlayBox;
  if(done){done.hidden=!cx;done.style.display=cx?'flex':'none';}
  const hand=$('gmTouchFreehand');
  if(hand){const ligado=!!root.GeoMineFreehand?.on;hand.hidden=!cx;hand.style.display=cx?'flex':'none';hand.classList.toggle('on',ligado);hand.setAttribute('aria-pressed',String(ligado));}
  bar.dataset.additive=String(additive);bar.dataset.box=String(boxSelection);
  const ob=bar.querySelector('[data-touch-action="overlay"]');if(ob){ob.setAttribute('aria-pressed',String(overlayBox));ob.classList.toggle('on',overlayBox);ob.hidden=!mapView;ob.style.display=mapView?'':'none';}
  const sb=bar.querySelector('[data-touch-action="secondary"]');if(sb){sb.setAttribute('aria-pressed',String(secondary));sb.classList.toggle('on',secondary);}
  layerScroll();
 });
}
function boot(){
 install(document);mount();if(enabled)enable();else sync();
 const editable=t=>nativeEditor(t)||t?.closest?.('#cmdLog');
 const grips='.gm-panel-resizer,.command-resize-grip,.gm-layer-hscroll,.gm-layer-scroll,.modal-h,.drag,#cmdGrip,#cmdBar';
 document.addEventListener('selectstart',e=>{if(!editable(e.target)&&(enabled||e.target.closest?.(grips)))e.preventDefault();});
 document.addEventListener('pointerdown',e=>{if(!editable(e.target)&&e.target.closest?.(grips)){const s=root.getSelection?.();if(s&&!s.isCollapsed)s.removeAllRanges();}},{capture:true,passive:true});
 document.addEventListener('scroll',()=>{if(enabled)requestAnimationFrame(layerScroll);},{capture:true,passive:true});
 root.addEventListener('resize',sync);
 root.visualViewport?.addEventListener('resize',sync);
 root.visualViewport?.addEventListener('scroll',sync);
 if(root.ResizeObserver){
  const observer=new ResizeObserver(sync);
  for(const el of [$('right'),$('layerList'),$('main'),$('ribbon')])if(el)observer.observe(el);
 }
 for(const name of ['setTool','switchView','refreshUI']){const base=root[name];if(typeof base==='function')root[name]=function(){const out=base.apply(this,arguments);sync();return out;};}
 const load=root.loadProject;if(typeof load==='function')root.loadProject=function(){cancelHold();contacts.clear();consumed=null;lastPoint=null;additive=false;boxSelection=false;secondary=false;sec=null;pen=null;const out=load.apply(this,arguments);sync();return out;};
 const attach=f=>{try{if(f.contentDocument)install(f.contentDocument);}catch(_){}};
 document.querySelectorAll('iframe').forEach(f=>{attach(f);f.addEventListener('load',()=>attach(f));});
 root.addEventListener('blur',()=>{cancelHold();tap=null;sec=null;pen=null;contacts.clear();});root.addEventListener('pagehide',()=>{cancelHold();tap=null;});
}
/* release: outro módulo assumiu o gesto em andamento (o traço à mão livre);
   o "segurar" e o toque pendentes deixam de valer. */
function release(){cancelHold();tap=null;sec=null;}
root.GeoMineTouchWorkspace={get enabled(){return enabled;},get additive(){return additive;},get boxSelection(){return boxSelection;},get pan3D(){return pan3D;},get secondaryArmed(){return secondary;},actions,key,finish,sync,suppressTap,install,release,clearNativeEditing};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})(window);
