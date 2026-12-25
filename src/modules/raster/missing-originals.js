// Apresentação de originais e de superfícies do perfil. A seleção continua no campo do projeto.
(function(root){
 'use strict';
 const ordem=new Intl.Collator('pt-BR',{numeric:true,sensitivity:'base'});
 const normalizar=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();
 function bate(texto,busca){
   const alvo=normalizar(texto);
   return normalizar(busca).split(/\s+/).every(parte=>alvo.includes(parte));
 }
 function elemento(tag,classe,texto){
   const el=document.createElement(tag);if(classe)el.className=classe;if(texto)el.textContent=texto;return el;
 }
 function arquivo(item){
   const original=item.originalSource;
   const caminho=String(original?.relativePath||original?.name||item.projectFile||item.src?.file||item.srcName||'');
   const partes=caminho.split(/[\\/]/),nome=partes.pop()||'';
   return {nome,pasta:partes.join('/'),caminho};
 }
 function grupo(item){
   return item.groupId==null?'':groupPath(item.groupId).map(g=>g.name).join(' › ');
 }
 function grupoLista(lista,titulo){
   const sec=elemento('section','gm-tiff-group'),cab=elemento('h3','gm-tiff-heading',titulo),ul=elemento('ul','gm-tiff-rows');
   sec.append(cab,ul);lista.append(sec);return ul;
 }
 function atualizarOriginais(dialog,rows,localizar){
   const lista=dialog.querySelector('[data-missing-list]'),q=dialog.querySelector('[data-missing-search]').value;
   const foco=document.activeElement,top=lista.scrollTop;
   const visiveis=rows.filter(({item})=>bate([item.name,arquivo(item).caminho,grupo(item)].join(' '),q));
   const contagem=dialog.querySelector('[data-missing-count]');
   contagem.textContent=(q.trim()?visiveis.length+' de '+rows.length:rows.length)+' '+(rows.length===1?'camada pendente':'camadas pendentes');
   const cache=lista._originais||(lista._originais=new WeakMap());
   const fragmento=document.createDocumentFragment();
   for(const [tipo,titulo] of [['raster','Superfícies raster'],['ortho','Ortofoto']]){
     const linhas=visiveis.filter(r=>r.kind===tipo).sort((a,b)=>ordem.compare(a.item.name||'',b.item.name||''));
     if(!linhas.length)continue;
     const ul=grupoLista(fragmento,titulo);
     for(const {item,kind} of linhas){
       let linha=cache.get(item);
       if(!linha){
         const li=elemento('li','gm-tiff-row'),dados=elemento('div','gm-tiff-info'),nome=elemento('strong','gm-tiff-name'),
          fonte=elemento('span','gm-tiff-file'),pasta=elemento('span','gm-tiff-path'),aviso=elemento('span','gm-tiff-error');
         aviso.setAttribute('role','status');dados.append(nome,fonte,pasta,aviso);
         const botao=elemento('button','tbtn gm-tiff-locate','Localizar');botao.type='button';
         botao.onclick=()=>localizar(item,kind,botao,aviso);
         li.append(dados,botao);linha={li,nome,fonte,pasta,botao};cache.set(item,linha);
       }
       const f=arquivo(item),nome=item.name||(kind==='ortho'?'Ortofoto':'Raster');
       linha.nome.textContent=nome;linha.fonte.textContent=f.nome||'Arquivo original não informado';
       linha.pasta.textContent=f.pasta;linha.botao.setAttribute('aria-label','Localizar TIFF de '+nome);
       ul.append(linha.li);
     }
   }
   if(!visiveis.length)fragmento.append(elemento('p','gm-tiff-empty',rows.length?'Nenhuma camada corresponde à busca.':'Nenhum TIFF pendente.'));
   lista.replaceChildren(fragmento);lista.scrollTop=top;
   if(foco?.isConnected&&lista.contains(foco))foco.focus({preventScroll:true});
 }
 function posicionar(pop,ancora,largura){
   const win=pop.ownerDocument.defaultView,vv=win.visualViewport,ox=vv?.offsetLeft||0,oy=vv?.offsetTop||0;
   const w=vv?.width||win.innerWidth,h=vv?.height||win.innerHeight,m=8,a=ancora.getBoundingClientRect();
   pop.style.width=Math.max(1,Math.min(largura,w-2*m))+'px';
   pop.style.maxHeight=Math.max(1,h-2*m)+'px';
   const r=pop.getBoundingClientRect();
   let x=a.right+m,y=a.top;
   if(x+r.width>ox+w-m){
     if(a.left-r.width-m>=ox+m)x=a.left-r.width-m;
     else{x=a.left;y=a.bottom+m;if(y+r.height>oy+h-m&&a.top-r.height-m>=oy+m)y=a.top-r.height-m;}
   }
   pop.style.left=Math.max(ox+m,Math.min(x,ox+w-r.width-m))+'px';
   pop.style.top=Math.max(oy+m,Math.min(y,oy+h-r.height-m))+'px';
 }
 const documentos=new WeakSet();let ativo=null;
 function tituloCampo(s){
   const texto=id=>s.ownerDocument.getElementById(id)?.textContent;
   const aria=(s.getAttribute('aria-labelledby')||'').split(/\s+/).map(texto).filter(Boolean).join(' ')||s.getAttribute('aria-label');
   if(aria)return aria.trim();
   const label=s.labels?.[0]||(s.previousElementSibling?.matches('label,.field')?s.previousElementSibling:null);
   if(label){const c=label.cloneNode(true);c.querySelectorAll('select,button,input,textarea,small').forEach(e=>e.remove());if(c.textContent.trim())return c.textContent.trim();}
   return s.title||'Escolher opção';
 }
 /* A lista de várias linhas (calculadora de campos) fica à mostra na página. No iPad o Safari a transforma num campo que abre a
    lista dele, e a escolha ali não dá o clique que o comando espera: lá ela abre aqui, e o clique vem depois da escolha (25/12/2026). */
 const umCampo=s=>!s.multiple&&(s.size<=1||!!root.GeoMineFileSource?.ios?.());
 function elegivel(el){return el?.localName==='select'&&!controles.has(el)&&!el.disabled&&umCampo(el)&&el.id!=='prRasterSel'&&!el.closest('[inert],[hidden]')&&el.getClientRects().length>0;}
 function fecharEscolha(foco=false){
   const a=ativo;if(!a)return;ativo=null;a.observer.disconnect();a.resize.disconnect();a.painel.ownerDocument.defaultView.clearInterval(a.timer);
   a.painel.remove();a.ancora.setAttribute('aria-expanded','false');a.ancora.removeAttribute('aria-controls');
   if(foco&&a.ancora.isConnected&&a.ancora.getClientRects().length)a.ancora.focus({preventScroll:true});
 }
 function abrirEscolha(s,ancora=s,config={},teclado=false){
   if(!s?.isConnected||s.matches(':disabled')||!ancora.getClientRects().length)return;
   if(ativo?.s===s)return;
   fecharEscolha();const d=s.ownerDocument,win=d.defaultView,perfil=s.id==='prRasterSel';
   const painel=d.createElement('div');painel.className='gm-tiff-picker';painel.id=perfil?'gmProfileRasterPicker':'gmSelectPicker';
   const titulo=config.titulo||tituloCampo(s),campoBusca=perfil?'Buscar camada ou arquivo':'Buscar opção';
   painel.setAttribute('role','dialog');painel.setAttribute('aria-labelledby','gmCurrentSelectTitle');
   const cab=elemento('header','gm-tiff-title'),h=elemento('h2','',titulo);h.id='gmCurrentSelectTitle';
   const sair=elemento('button','tbtn gm-tiff-x','×');sair.type='button';sair.setAttribute('aria-label','Fechar');cab.append(h,sair);
   const ferramentas=elemento('div','gm-tiff-tools'),busca=d.createElement('input');busca.type='search';busca.autocomplete='off';busca.placeholder=campoBusca;busca.setAttribute('aria-label',campoBusca);ferramentas.append(busca);
   const lista=elemento('div','gm-tiff-scroll');lista.setAttribute('role','group');lista.setAttribute('aria-label',perfil?'Superfícies do projeto':titulo);painel.append(cab,ferramentas,lista);
   const tema=(d===document?win.getComputedStyle(ancora):root.getComputedStyle(document.body));
   for(const [dest,orig] of [['ink','ink'],['bright','ink-bright'],['dim','ink-dim'],['line','line'],['panel','panel'],['panel2','panel2']]){const cor=tema.getPropertyValue('--'+orig).trim();if(cor)painel.style.setProperty('--gm-select-'+dest,cor);}
   const projeto=S.projectId;
   function posicao(){
     if(ativo?.painel!==painel)return;
     if(!s.isConnected||!ancora.getClientRects().length||s.matches(':disabled')||projeto!==S.projectId||!painel.isConnected){fecharEscolha();return;}
     posicionar(painel,ancora,440);
   }
   const selecionavel=o=>o&&o.parentElement&&!o.hidden&&!o.disabled&&!o.closest('optgroup[disabled],optgroup[hidden]');
   const paginaGuias=s.id==='dqGuia'?100:Infinity;
   let limiteGuias=paginaGuias,selecionado=s.selectedIndex;
   function montar(){
     const focado=lista.contains(d.activeElement)?d.activeElement._gmOpcao:null,top=lista.scrollTop;
     const opt=[...s.options],frag=d.createDocumentFragment(),grupos=new Map(),direto=[];
     const rasterCampo=perfil||/\b(mdt|mde|raster)\b|modelo (digital|de eleva)/i.test(titulo);
     const rasters=rasterCampo?new Map((S.rasters||[]).map(r=>[String(r.id),r])):null;
     for(const o of opt){
       if(o.hidden||o.closest('optgroup[hidden]'))continue;
       const raster=rasters?.get(o.value),nome=perfil&&!o.value?'Nenhuma':o.label||o.textContent;
       const g=o.closest('optgroup'),chave=g||(raster?grupo(raster)||'Superfícies do projeto':null);
       const fonte=raster?arquivo(raster):null,detalhe=fonte?.nome||o.title||'';
       if(!bate([nome,g?.label||chave||'',detalhe,fonte?.caminho||''].join(' '),busca.value))continue;
       const item={o,nome,detalhe};if(!chave){direto.push(item);continue;}
       if(!grupos.has(chave))grupos.set(chave,[]);grupos.get(chave).push(item);
     }
     let total=0,restantes=0,recuperar=null;selecionado=s.selectedIndex;
     function linha(ul,item){
       if(total>=limiteGuias){restantes++;return;}
       const {o,nome,detalhe}=item,b=elemento('button','gm-tiff-option');b.type='button';b._gmOpcao=o;b.dataset.index=String(o.index);if(perfil)b.dataset.raster=o.value;
       b.disabled=!selecionavel(o);b.setAttribute('aria-pressed',String(o.selected));
       if(config.amostra)config.amostra(b,o);
       const info=elemento('span','gm-tiff-info');info.append(elemento('span','gm-tiff-name',nome));
       if(detalhe&&detalhe!==nome)info.append(elemento('span','gm-tiff-file',detalhe));
       const marca=elemento('span','gm-tiff-check',o.selected?'✓':'');marca.setAttribute('aria-hidden','true');b.append(info,marca);
       const li=elemento('li');li.append(b);ul.append(li);total++;if(o===focado)recuperar=b;
     }
     if(direto.length){const ul=elemento('ul','gm-tiff-rows');frag.append(ul);direto.forEach(x=>linha(ul,x));}
     const ordemGrupos=[...grupos];if(perfil)ordemGrupos.sort((a,b)=>ordem.compare(String(a[0]),String(b[0])));
     for(const [g,items] of ordemGrupos){const ul=grupoLista(frag,g.label||g);if(perfil)items.sort((a,b)=>ordem.compare(a.nome,b.nome));items.forEach(x=>linha(ul,x));}
     if(restantes){
       const mais=elemento('button','mini','Mostrar mais guias');mais.type='button';
       mais.onclick=()=>{limiteGuias+=paginaGuias;montar();lista.querySelectorAll('.gm-tiff-option')[total]?.focus({preventScroll:true});};
       frag.append(mais);
     }
     if(!total)frag.append(elemento('p','gm-tiff-empty',perfil?'Nenhuma superfície corresponde à busca.':'Nenhuma opção corresponde à busca.'));
     lista.replaceChildren(frag);lista.scrollTop=top;if(focado)(recuperar||busca).focus({preventScroll:true});posicao();
   }
   busca.oninput=()=>{limiteGuias=paginaGuias;lista.scrollTop=0;montar();};sair.onclick=()=>fecharEscolha(true);
   lista.onclick=e=>{
     const o=e.target.closest('button')?._gmOpcao;if(!o)return;
     if(projeto!==S.projectId||!s.isConnected){fecharEscolha();return;}
     if(!selecionavel(o)||s.options[o.index]!==o){montar();return;}
     const mudou=!o.selected;s.selectedIndex=o.index;fecharEscolha(true);
     if(mudou||perfil){s.dispatchEvent(new win.Event('input',{bubbles:true}));s.dispatchEvent(new win.Event('change',{bubbles:true}));}
     if(s.size>1)s.dispatchEvent(new win.MouseEvent('click',{bubbles:true,cancelable:true}));
   };
   painel.addEventListener('keydown',e=>{
     if(e.key==='Escape'){e.preventDefault();e.stopPropagation();fecharEscolha(true);return;}
     const opcoes=[...lista.querySelectorAll('button:enabled')],i=opcoes.indexOf(e.target);
     if(e.key==='Enter'&&e.target===busca&&opcoes.length){e.preventDefault();opcoes[0].click();return;}
     if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)&&opcoes.length){
       if(e.target===busca&&(e.key==='Home'||e.key==='End'))return;
       const idx=e.key==='Home'?0:e.key==='End'?opcoes.length-1:i<0?(e.key==='ArrowDown'?0:opcoes.length-1):Math.max(0,Math.min(opcoes.length-1,i+(e.key==='ArrowDown'?1:-1)));
       e.preventDefault();opcoes[idx].focus();
     }
   });
   // Mantém o seletor associado ao painel que o abriu, inclusive em dialogs modais.
   const usaTopo=typeof painel.showPopover==='function';
   const dono=ancora.closest('dialog[open],.modal,[role="dialog"],#ribbonPop')||d.body;
   if(usaTopo)painel.setAttribute('popover','manual');(usaTopo?dono:(ancora.closest('dialog[open]')||d.body)).append(painel);
   if(usaTopo)painel.showPopover();
   const observer=new win.MutationObserver(montar),resize=new win.ResizeObserver(posicao);
   const timer=win.setInterval(()=>{posicao();if(ativo?.painel===painel&&selecionado!==s.selectedIndex)montar();},200);
   ativo={s,ancora,painel,observer,resize,timer,busca};observer.observe(s,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['disabled','hidden','selected','label','value','title']});resize.observe(ancora);
   ancora.setAttribute('aria-haspopup','dialog');ancora.setAttribute('aria-expanded','true');ancora.setAttribute('aria-controls',painel.id);
   montar();const marcada=lista.querySelector('[aria-pressed=true]');if(marcada)lista.scrollTop+=marcada.getBoundingClientRect().top-lista.getBoundingClientRect().top-lista.clientHeight/2;
   (teclado?busca:sair).focus({preventScroll:true});
 }
 const controles=new WeakMap();
 function protegerCampos(d){
   const w=d.defaultView;
   function aplicar(s){
     if(controles.has(s)||s.id==='prRasterSel'||s.id==='drenTipo'||s.dataset.alagisLithoVisual||!umCampo(s)||s.closest('[inert],[hidden]')||!s.getClientRects().length)return;
     const estilo=w.getComputedStyle(s),r=s.getBoundingClientRect();if(estilo.visibility==='hidden'||r.width<4||r.height<4)return;
     const pai=s.parentElement;if(!pai)return;
     const titulo=tituloCampo(s),wrap=d.createElement('span'),b=d.createElement('button'),tab=s.tabIndex;
     wrap.className='gm-escolha-campo';wrap.style.display=estilo.display==='block'?'grid':'inline-grid';
     const pw=pai.clientWidth-parseFloat(w.getComputedStyle(pai).paddingLeft||0)-parseFloat(w.getComputedStyle(pai).paddingRight||0);
     if(s.style.width)wrap.style.width=s.style.width;else if(estilo.display==='block'||Math.abs(pw-r.width)<4)wrap.style.width='100%';
     for(const k of ['flex','alignSelf','justifySelf','gridArea','order','verticalAlign'])wrap.style[k]=estilo[k];
     if(estilo.minWidth!=='auto')wrap.style.minWidth=estilo.minWidth;
     b.type='button';b.className='gm-escolha-abrir';b.dataset.gmAbrir=s.id||'';b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-expanded','false');b.tabIndex=tab;
     controles.set(s,b);s.dataset.gmProtegido='1';s.tabIndex=-1;s.setAttribute('aria-hidden','true');
     pai.insertBefore(wrap,s);wrap.append(s,b);
     const sync=()=>{b.disabled=s.matches(':disabled');b.setAttribute('aria-label',titulo+' · '+(s.selectedOptions[0]?.label||'Escolher opção'));};
     const abrir=(teclado=false)=>{if(!s.isConnected||s.matches(':disabled'))return;sync();abrirEscolha(s,b,{titulo},teclado);};
     b.onpointerdown=()=>{if(!s.matches(':disabled'))s.dispatchEvent(new w.Event('pointerdown'));};
     b.onfocus=()=>{s.dispatchEvent(new w.Event('focus'));sync();};
     b.onclick=e=>{e.preventDefault();e.stopPropagation();abrir(e.detail===0);};
     b.ondblclick=e=>{e.preventDefault();e.stopPropagation();abrir();};
     b.onkeydown=e=>{if(['ArrowDown','ArrowUp','F4'].includes(e.key)){e.preventDefault();abrir(true);}else if(e.key.length===1&&e.key!==' '&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();abrir(true);if(ativo){ativo.busca.value=e.key;ativo.busca.dispatchEvent(new w.Event('input'));}}};
     s.addEventListener('change',sync);new w.MutationObserver(sync).observe(s,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['disabled','selected','label']});sync();
   }
   function scan(el){if(el?.nodeType!==1&&el!==d)return;if(el.localName==='select')aplicar(el);else el.querySelectorAll('select:not([data-gm-protegido])').forEach(aplicar);}
   let agendado=0;const fila=new Set();
   const observer=new w.MutationObserver(lista=>{
     for(const m of lista){if(m.type==='childList')for(const e of m.addedNodes){if(e.nodeType===1&&!e.closest('.gm-tiff-picker,.gm-escolha-campo'))fila.add(e);}
       else if(!m.target.closest('.gm-tiff-picker,.gm-escolha-campo'))fila.add(m.target);}
     if(fila.size&&!agendado)agendado=w.requestAnimationFrame(()=>{agendado=0;const alvos=[...fila];fila.clear();for(const el of alvos)if(el.isConnected)scan(el);});
   });
   observer.observe(d.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','style','hidden','open']});scan(d);
   // Fechamento de <details> e criação de controles durante uma atualização são síncronos.
   d.addEventListener('toggle',e=>{if(e.target.open)scan(e.target);},true);
   d.addEventListener('click',e=>{
     const label=e.target.closest?.('label'),s=label?.control,b=s&&controles.get(s);
     if(!b||e.target.closest('input,select,button,a,textarea')||b.disabled)return;
     e.preventDefault();b.click();
   },true);
 }

 function conectarListas(d){
   if(!d||documentos.has(d))return;documentos.add(d);const win=d.defaultView;
   if(d!==document&&!d.getElementById('gm-listas-tiff-e-paleta')){
     const css=document.getElementById('gm-listas-tiff-e-paleta');if(css&&d.head)d.head.append(css.cloneNode(true));
   }
   protegerCampos(d);
   let toque=null;
   function fora(e){if(ativo&&!e.composedPath().includes(ativo.painel)&&!e.composedPath().includes(ativo.ancora))fecharEscolha();}
   d.addEventListener('pointerdown',e=>{
     fora(e);const s=e.target;if(e.button!==0||!elegivel(s))return;
     if(e.pointerType==='touch'){toque={s,id:e.pointerId,x:e.clientX,y:e.clientY};return;}
     e.preventDefault();s.focus({preventScroll:true});abrirEscolha(s);
   },true);
   d.addEventListener('pointercancel',()=>{toque=null;},true);
   d.addEventListener('pointerup',e=>{const t=toque;toque=null;if(!t||t.id!==e.pointerId||e.target!==t.s||Math.hypot(e.clientX-t.x,e.clientY-t.y)>9||!elegivel(t.s))return;e.preventDefault();abrirEscolha(t.s);},true);
   d.addEventListener('mousedown',e=>{if(e.button===0&&elegivel(e.target)){e.preventDefault();abrirEscolha(e.target);}},true);
   d.addEventListener('click',e=>{if(elegivel(e.target)){e.preventDefault();abrirEscolha(e.target,e.target,{},e.detail===0);}},true);
   d.addEventListener('keydown',e=>{
     const s=e.target;if(!elegivel(s)||e.ctrlKey||e.metaKey)return;
     if(['ArrowDown','ArrowUp','Enter',' ','F4'].includes(e.key)){e.preventDefault();e.stopPropagation();abrirEscolha(s,s,{},true);}
     else if(e.key.length===1&&!e.altKey){e.preventDefault();abrirEscolha(s,s,{},true);if(ativo){ativo.busca.value=e.key;ativo.busca.dispatchEvent(new win.Event('input'));}}
   },true);
   d.addEventListener('focusin',e=>{if(elegivel(e.target))e.target.setAttribute('aria-haspopup','dialog');fora(e);});
   d.addEventListener('scroll',e=>{if(ativo&&!ativo.painel.contains(e.target)&&ativo.ancora.ownerDocument===d)win.requestAnimationFrame(()=>{if(ativo&&ativo.painel.ownerDocument===d)posicionar(ativo.painel,ativo.ancora,440);});},true);
   function frame(f){try{const filho=f.contentDocument;if(filho?.documentElement&&(f.hasAttribute('srcdoc')||f.contentWindow.location.origin===win.location.origin))conectarListas(filho);}catch{ /* Documento de outro serviço. */ }}
   d.addEventListener('load',e=>{if(e.target.localName==='iframe')frame(e.target);},true);d.querySelectorAll('iframe').forEach(frame);
 }
 function iniciarPerfil(){
   conectarListas(document);const s=document.getElementById('prRasterSel'),b=document.getElementById('gmPrRasterOpen');if(!s||!b)return;
   const label=document.querySelector('label[for="prRasterSel"]');if(label)label.htmlFor=b.id;
   const nome=()=>b.setAttribute('aria-label','Escolher superfície raster · '+(s.selectedOptions[0]?.textContent||'Nenhuma'));
   s.setAttribute('aria-hidden','true');s.tabIndex=-1;b.hidden=false;b.onclick=e=>abrirEscolha(s,b,{titulo:'Superfície do perfil'},e.detail===0);
   b.onkeydown=e=>{if(e.key==='ArrowDown'){e.preventDefault();abrirEscolha(s,b,{titulo:'Superfície do perfil'},true);}};
   b.onfocus=nome;nome();s.addEventListener('change',nome);new MutationObserver(nome).observe(s,{childList:true,subtree:true,characterData:true});
 }
 root.GeoMineTiffLists={atualizarOriginais,posicionar,abrir:abrirEscolha};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',iniciarPerfil,{once:true});else iniciarPerfil();
})(window);
/* Opening a project never forces a TIFF locator over its saved contents.
   Automatic restoration may leave a small dismissible notice; the explicit
   Locate action opens the dialog and supplies the native file-picker gesture. */
(function(root){
'use strict';
let dialog=null,notice=null,context=null,timer=null;
let storageNotice=null,storageOwner=null,storageTimer=null,storagePainted=0;
const generation=()=>root.GeoMineSessionAutosave?.state?.generation;
function close(){if(timer)clearInterval(timer);timer=null;dialog?.remove();notice?.remove();dialog=null;notice=null;context=null;}
function current(){return !!(dialog||notice)&&context?.project===S.projectId&&context.gen===generation();}
function closeStorage(){if(storageTimer)clearInterval(storageTimer);storageTimer=null;storageNotice?.remove();storageNotice=null;storageOwner=null;}
function storageProgress(item,kind,value){
 if(value.state!=='saving'){
  if(storageOwner?.item===item&&value.state!=='queued')closeStorage();return;
 }
 const stamp=Date.now();
 if(storageOwner?.item===item&&value.loaded<value.total&&stamp-storagePainted<150)return;
 storagePainted=stamp;
 if(!storageNotice){
  storageNotice=document.createElement('div');storageNotice.id='gmOriginalSaveProgress';storageNotice.setAttribute('role','status');
  storageNotice.style.cssText='position:fixed;bottom:10px;left:50%;transform:translateX(-50%);z-index:1250;max-width:92vw;box-sizing:border-box;padding:8px 12px;border:1px solid var(--line,#888);border-radius:7px;background:var(--panel,#fff);color:var(--ink,#222);box-shadow:0 2px 10px #0003;font-size:12px;pointer-events:none;';
  document.body.appendChild(storageNotice);
  storageTimer=setInterval(()=>{const saved=storageOwner;if(!saved||saved.project!==S.projectId||saved.gen!==generation()||
   saved.account!==root.GeoMineCloudProvider?.user?.uid||!(saved.kind==='ortho'?S.img===saved.item:(S.rasters||[]).includes(saved.item)))closeStorage();},500);
 }
 storageOwner={item,kind,project:S.projectId,gen:generation(),account:root.GeoMineCloudProvider?.user?.uid};
 const percent=value.total>0?Math.min(100,Math.floor(100*value.loaded/value.total)):0;
 if(geoMineAndroidRasterBrowser()&&kind==='ortho'&&!item._img0){
  storageNotice.textContent=orthoDownloadStatus(item.name,value);
 }else storageNotice.textContent='Guardando '+(item.name||'original')+' neste aparelho · '+percent+'%';
}
function needsOrtho(I){
 if(!I?.url||(I._img0&&I._tiff))return false;
 const decision=root.GeoMineOriginalSources?.needsOrtho?.(I);if(decision!=null)return !!decision;
 const name=I.src?.file||I.srcName||I.name||'',tiff=/\.(?:tif|tiff)$/i,
  native=I.projectFile||I.projectNativeSource||tiff.test(I.originalSource?.name||'')||tiff.test(I.originalSource?.relativePath||'');
 // Full imported PNG/JPEG/WebP images do not depend on an absent GeoTIFF.
 return !!native||!(/\.(?:png|jpe?g|webp)$/i.test(name));
}
function missing(){const rows=(S.rasters||[]).filter(r=>r?.d&&!r.tinPuro&&!projectRasterReady(r)).map(r=>({item:r,kind:'raster'}));const I=S.img;if(needsOrtho(I))rows.push({item:I,kind:'ortho'});return rows;}
async function pickOrtho(I){
 const project=S.projectId,gen=generation(),owner=dialog,
  valid=()=>dialog===owner&&current()&&S.projectId===project&&generation()===gen&&S.img===I;
 let file,handle=null;
 if(root.showOpenFilePicker&&typeof fsApiOK==='function'&&fsApiOK()){
  const handles=await root.showOpenFilePicker({id:'geomine-missing-ortho',multiple:false,types:[{description:'GeoTIFF original',accept:{'image/tiff':['.tif','.tiff']}}]});
  if(!handles?.[0]||!valid())return false;handle=handles[0];file=await handle.getFile();
 }else file=await new Promise(resolve=>{const input=document.createElement('input');input.type='file';input.accept='.tif,.tiff';input.style.display='none';document.body.appendChild(input);const finish=f=>{input.remove();resolve(f)};input.onchange=()=>finish(input.files?.[0]||null);input.addEventListener('cancel',()=>finish(null),{once:true});abrirSeletorGeoTIFF(input);});
 if(!file||!valid())return false;
 const ok=await ortoReligarTIFF(file,{restoreNative:true,isCurrent:valid});
 if(ok&&valid()){
  const sources=root.GeoMineOriginalSources;
  if(handle&&typeof sources?.remember==='function')await sources.remember(I,'ortho',handle,file);
  else if(typeof sources?.rememberFile==='function')await sources.rememberFile(I,'ortho',file);
  if(!valid())return false;
  S.orthoHD=true;S.orthoDispFull=true;syncOrthoTiles();await projectAutoSaveOrtho(false);
 }return ok&&valid();
}
function render(){
 if(!current()){close();return;}
 const rows=missing(),auth=root.GeoMineDriveOriginals?.pendingReconnect();if(!rows.length&&!auth){close();return;}
 if(notice){const drive=notice.querySelector('[data-missing-drive]');
  if(drive&&!drive.dataset.working){drive.disabled=!!auth?.busy;drive.textContent=auth?(auth.busy?'Autorizando…':'Reconectar ao Drive'):'Buscar no Google Drive';}
  notice.querySelector('[data-missing-notice]').textContent=auth?'Autorize o Google Drive para abrir “'+(auth.item.name||'Ortofoto')+'” em resolução original.': 
  rows.length===1?'Projeto aberto com a prévia salva. Um original ainda não está disponível neste aparelho.':
  'Projeto aberto com as prévias salvas. '+rows.length+' originais ainda não estão disponíveis neste aparelho.';return;}
 const authButton=dialog.querySelector('[data-ortho-auth]');
 authButton.hidden=!auth;authButton.style.display=auth?'':'none';authButton.disabled=!!auth?.busy;
 root.GeoMineTiffLists.atualizarOriginais(dialog,rows,localizarOriginal);
}
async function localizarOriginal(item,kind,button,aviso){
 const owner=dialog;
 const vigente=()=>dialog===owner&&current();
 if(!vigente()||button.disabled||!missing().some(r=>r.item===item))return;
 button.disabled=true;aviso.textContent='';
 try{
   const ok=kind==='raster'?await rasEscolherNativoAgora(item,{isCurrent:vigente}):await pickOrtho(item);
   if(!vigente())return;
   if(ok){
     if(kind==='raster')await projectAutoSaveRaster(item,false);
     if(vigente())render();
   }else aviso.textContent='Vínculo pendente. Você pode tentar novamente.';
 }catch(e){if(vigente())aviso.textContent=e.name==='AbortError'?'Seleção cancelada.':e.message;}
 finally{if(vigente())button.disabled=false;}
}
function request(options={}){
 if(options.automatic&&current()){render();return true;}
 close();if(!missing().length&&!root.GeoMineDriveOriginals?.pendingReconnect())return false;context={project:S.projectId,gen:generation()};
 if(options.automatic){
  notice=document.createElement('div');notice.id='gmMissingOriginalsNotice';notice.setAttribute('role','status');
  notice.style.cssText='position:fixed;bottom:44px;left:50%;transform:translateX(-50%);z-index:2450;display:flex;flex-wrap:wrap;align-items:center;gap:8px;width:min(700px,94vw);box-sizing:border-box;padding:9px 12px;border:1px solid var(--line,#888);border-radius:8px;background:var(--panel,#fff);color:var(--ink,#222);box-shadow:0 2px 10px #0003;font-size:12px;';
  notice.innerHTML='<span data-missing-notice style="flex:1"></span><button class="tbtn" type="button" data-missing-drive style="display:none">Buscar no Google Drive</button><button class="tbtn" type="button" data-missing-open>Localizar originais</button><button class="tbtn" type="button" data-missing-close aria-label="Fechar aviso dos originais">×</button>';
  document.body.appendChild(notice);
  notice.querySelector('[data-missing-open]').onclick=()=>{if(current())request();};
  // Procura pelo nome no Google Drive, baixa e vincula, sem a pessoa abrir pastas.
  { const drive=notice.querySelector('[data-missing-drive]'),api=root.GeoMineDriveOriginals;
    if(drive&&api?.available()){drive.style.display='';drive.onclick=async()=>{
      if(!current())return;
      if(api.pendingReconnect()){await api.reconnect();if(current())render();return;}
      drive.disabled=true;drive.dataset.working='1';drive.textContent='Buscando no Drive…';
      try{const result=await api.restore({interactive:true});
        if(!result.linked&&!result.needsSession)toast('Nenhum original foi vinculado pelo Google Drive. Veja o motivo na caixa de comandos ou use Localizar originais.');}
      catch(e){if(e?.name!=='AbortError')toast('Google Drive: '+(e?.message||e));}
      finally{if(drive.isConnected){delete drive.dataset.working;drive.disabled=false;render();}}
    };} }
  notice.querySelector('[data-missing-close]').onclick=()=>{root.GeoMineDriveOriginals?.dismissReconnect();close();};
  render();timer=setInterval(()=>{if(!current())close();else render();},500);return true;
 }
 dialog=document.createElement('div');dialog.className='modal-bg on';dialog.id='gmMissingOriginals';
 dialog.innerHTML='<div class="modal" role="dialog" aria-labelledby="gmMissingTitle"><div class="modal-h"><div><h2 id="gmMissingTitle" tabindex="-1">Localizar TIFFs originais</h2><p data-missing-count aria-live="polite"></p></div><button type="button" class="tbtn gm-tiff-x" data-missing-dismiss aria-label="Fechar">×</button></div>'+
   '<div class="modal-b"><div class="gm-tiff-tools"><input type="search" data-missing-search placeholder="Buscar camada ou arquivo" aria-label="Buscar camada ou arquivo" autocomplete="off"></div>'+
   '<div class="gm-tiff-scroll" data-missing-list></div><div data-missing-status role="status"></div></div>'+
   '<footer class="gm-tiff-footer"><button type="button" class="tbtn" data-missing-folder>Localizar pasta</button><button class="tbtn" type="button" data-ortho-auth hidden>Reconectar ao Drive</button><button type="button" class="tbtn" data-missing-close>Continuar com as prévias</button></footer></div>';
 document.body.appendChild(dialog);
 dialog.querySelector('[data-missing-search]').oninput=()=>{dialog.querySelector('[data-missing-list]').scrollTop=0;render();};
 dialog.querySelector('[data-ortho-auth]').onclick=async()=>{await root.GeoMineDriveOriginals?.reconnect();if(current())render();};
 const encerrar=()=>{root.GeoMineDriveOriginals?.dismissReconnect();close();};
 dialog.querySelector('[data-missing-close]').onclick=dialog.querySelector('[data-missing-dismiss]').onclick=encerrar;
 dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();encerrar();}});
 dialog.querySelector('#gmMissingTitle').focus({preventScroll:true});
 const folder=dialog.querySelector('[data-missing-folder]');folder.hidden=typeof root.GeoMineOriginalSources?.chooseFolder!=='function'||typeof root.showDirectoryPicker!=='function'||(typeof fsApiOK==='function'&&!fsApiOK());folder.style.display=folder.hidden?'none':'';
 folder.onclick=async()=>{
  if(!current()||folder.hidden||typeof root.GeoMineOriginalSources?.chooseFolder!=='function')return;
  const owner=dialog,status=dialog.querySelector('[data-missing-status]');folder.disabled=true;status.textContent='Selecione a pasta que contém os TIFFs originais.';
  try{
   // The API opens the picker immediately, within this deliberate click.
   await root.GeoMineOriginalSources.chooseFolder();
   if(dialog!==owner||!current())return;
   render();if(dialog===owner&&current())status.textContent='Confira os arquivos que ainda precisam ser localizados na lista.';
  }catch(e){if(dialog===owner&&current())status.textContent=e.name==='AbortError'?'Seleção cancelada.':e.message;}
  finally{if(dialog===owner&&current())folder.disabled=false;}
 };
 render();timer=setInterval(()=>{
  if(!current()){close();return;}
  const authButton=dialog?.querySelector('[data-ortho-auth]'),auth=root.GeoMineDriveOriginals?.pendingReconnect();
  if(authButton){authButton.style.display=auth?'':'none';authButton.hidden=!auth;authButton.disabled=!!auth?.busy;}
  const sources=root.GeoMineOriginalSources;
  if(typeof sources?.persistence!=='function')return;
  const pending=[...(S.rasters||[]).map(item=>({item,kind:'raster'})),...(S.img?[{item:S.img,kind:'ortho'}]:[])]
   .map(row=>({...row,storage:sources.persistence(row.item,row.kind)})).find(row=>row.storage?.state==='saving');
  if(pending){const status=dialog?.querySelector('[data-missing-status]');if(status){const p=pending.storage,
   percent=p.total>0?Math.min(100,Math.floor(100*p.loaded/p.total)):0;
   status.textContent='Guardando '+(pending.item.name||'original')+' neste aparelho para reabrir automaticamente: '+percent+'%';}}
 },500);return true;
}
root.GeoMineMissingOriginals={request,close,missing,storageProgress};
})(window);
