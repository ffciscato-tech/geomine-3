/* GeoMine — Modelagem geológica: compósitos dos furos do projeto, estatística e variografia,
   modelo de blocos, estimativa, validação, recursos e relatório em uma janela só.
   Dados do projeto em S.geology.modeling (compósitos, modelos de blocos e parâmetros). */
(function(root){
'use strict';
const C=root.GeoMineCompositing,B=root.GeoMineBlockModel,geo=()=>root.GeoMineGeology,$=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(v,d=0)=>v==null||!Number.isFinite(+v)?'—':(+v).toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
const num=v=>C.number(v),uid=p=>p+'-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const TABS=[['comp','Compósitos'],['stat','Estatística'],['hist','Histograma'],['scat','Dispersão'],['matrix','Correlação'],['vario','Variograma'],['body','Corpo por litologia'],['blocks','Modelo de blocos'],['est','Estimativa'],['cv','Validação'],['swath','Swath'],['res','Recursos'],['report','Relatório']];
let panel=null,resources=null,returnFocus=null,ui={};
function state(){
  S.geology=S.geology&&typeof S.geology==='object'?S.geology:{sections:[],settings:{}};
  const m=S.geology.modeling=S.geology.modeling&&typeof S.geology.modeling==='object'?S.geology.modeling:{};
  if(!Array.isArray(m.composites))m.composites=[];if(!Array.isArray(m.blocks))m.blocks=[];return m;
}
const active=()=>{const s=state();return s.blocks.find(m=>m.id===s.activeBlock)||s.blocks[0]||null;};
const dirty=()=>root.GeoMineSessionAutosave?.markDirty('modelagem geológica');
function note(msg,kind){const e=$('gmModelNote');if(panel?.classList.contains('on')&&e){e.textContent=msg;e.dataset.kind=kind||'';}else toast(msg);}
function attempt(fn){try{return fn();}catch(e){console.warn('Modelagem:',e);note(e.message||String(e),'warn');}}
function download(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);}
const text=(t,name)=>{download(new Blob([t],{type:'text/csv;charset=utf-8'}),name);note('Arquivo gerado: '+name,'ok');};
const slug=t=>String(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'')||'geomine';
const geostat=root.GeoMineModelGeostat({
  panel:ensure,note,download,changed:dirty,slug:()=>slug(S.currentProjectName||S.projectMeta?.name||'geomine'),
  tab(tab){
    body.sai();
    $('gmModelPark').append($('gmModelEst'));const ctl=$('gsCtl'),view=$('gsView');ctl.onclick=ctl.oninput=null;ctl.replaceChildren();view.replaceChildren();ctl.scrollTop=view.scrollTop=0;
    panel.querySelectorAll('[data-tab]').forEach(b=>{const on=b.dataset.tab===tab;b.setAttribute('aria-selected',on);if(on)b.scrollIntoView({block:'nearest',inline:'nearest'});});
    panel.dataset.tab=tab;$('gmModelPick').hidden=['comp','body','blocks','res'].includes(tab);note('');geostat.setModel(active());
  },
  empty(ctl,view){view.innerHTML='<div class="gmm-empty"><b>Nenhum compósito ainda.</b><p>Regularize as análises dos furos na aba Compósitos. A estatística, o variograma e a estimativa partem dele.</p><button class="btn" id="gmModelGoComp">Ir para Compósitos</button></div>';$('gmModelGoComp').onclick=()=>show('comp');},
  estimated(m,k){m.colorBy=k.out;delete m.palette[k.out];ensurePalette(m);sync(m,true);dirty();if(panel?.dataset.tab==='est')estimateView($('gsView'));},
  resources:()=>resources&&resources.model===active()?.id?resources:null,
  tabs:{comp:tabComposites,body:(ctl,view)=>body.painel(ctl,view),blocks:tabBlocks,est:tabEstimate,res:tabResources}
});
/* Corpo por litologia (implicit-body.js): painel próprio dentro desta janela. */
const body=root.GeoMineImplicitBody({state,esc,fmt,num,note,attempt,show,open,close,changed:dirty,terrains:()=>terrains(),holesOf:L=>holesOf(L),
  field:(l,h)=>field(l,h),input:(i,v,m)=>input(i,v,m),option:(v,t,s)=>option(v,t,s),mobile:()=>matchMedia('(pointer:coarse)').matches});
/* ---------------------------------------------------------------- janela -- */
function ensure(){
  if(panel?.isConnected)return panel;
  panel=document.createElement('div');panel.id='gmModel';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','Modelagem geológica');panel.tabIndex=-1;
  panel.innerHTML='<div class="gmm-box"><header><strong>Modelagem geológica</strong><div id="gmModelPick"><label>Compósito <select id="gsComp"></select></label><label>Variável <select id="gsVar"></select></label><label class="row"><input type="checkbox" id="gsNoNeg" checked> Ignorar negativos</label><button class="ghost" id="gmModelRename" title="Renomear variáveis do compósito">Renomear</button></div><button class="ghost gmm-close" id="gmModelClose" title="Fechar (Esc)" aria-label="Fechar">✕</button></header>'+
    '<nav role="tablist" aria-label="Etapas da modelagem">'+TABS.map(t=>'<button role="tab" data-tab="'+t[0]+'">'+t[1]+'</button>').join('')+'</nav><main><aside id="gsCtl"></aside><section id="gsView"></section></main><footer id="gmModelNote" role="status" aria-live="polite"></footer></div><div id="gmModelPark" hidden>'+estimateForm()+'</div>';
  document.body.append(panel);
  panel.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>show(b.dataset.tab));
  $('gmModelClose').onclick=close;$('gmModelRename').onclick=()=>geostat.rename();
  panel.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){const o=$('gsRenOv');if(o&&o.style.display!=='none')o.style.display='none';else close();}});
  $('gsComp').onchange=()=>{geostat.refreshVars();show(panel.dataset.tab);};$('gsVar').onchange=()=>show(panel.dataset.tab);$('gsNoNeg').onchange=()=>show(panel.dataset.tab);
  bindEstimate();geostat.restoreForm();return panel;
}
function show(tab){attempt(()=>{ensure();geostat.setComposites(state().composites);geostat.show(tab||'comp');});}
function open(tab,options={}){
  const s=state();if(options.modelId)s.activeBlock=options.modelId;
  returnFocus=document.activeElement;ensure();geostat.setComposites(s.composites);geostat.setModel(active());geostat.refresh();panel.classList.add('on');document.body.classList.add('gm-modeling-open');
  show(tab||(s.composites.length?'stat':'comp'));panel.focus({preventScroll:true});
}
function close(){body.sai();panel?.classList.remove('on');document.body.classList.remove('gm-modeling-open');returnFocus?.focus?.({preventScroll:true});}
const option=(v,t,sel)=>'<option value="'+esc(v)+'"'+(String(v)===String(sel)?' selected':'')+'>'+esc(t)+'</option>';
const field=(label,html)=>'<label class="field"><span>'+label+'</span>'+html+'</label>';
const input=(id,v,more='')=>'<input id="'+id+'" type="text" inputmode="decimal" value="'+esc(v)+'" '+more+'>';
/* ------------------------------------------------------------ compósitos -- */
const holeName=(f,i)=>String(f.props?.ID_FURO||f.props?.FURO||'Furo '+(i+1));
const boreholeLayers=()=>(S.layers||[]).filter(L=>L.features?.some(f=>f.boreholeTables?.length));
function holesOf(layers){
  return layers.flatMap(L=>L.features.map((f,i)=>({id:holeName(f,i),tables:f.boreholeTables||[],geologyLog:f.geologyLog||[],trace:(f.boreholeTrace||[]).map(p=>{const q=reproj(L.crs||S.workCRS,S.workCRS,p.x,p.y);return {x:q[0],y:q[1],z:p.z,md:p.md};})})));
}
function pointTable(L){
  const names=(L.fields||[]).map(f=>f.name||f),zField=names.find(n=>/^(z|cota|elev|elevacao|altitude)/i.test(String(n).normalize('NFD').replace(/[\u0300-\u036f]/g,''))),rows=[];let noZ=0;
  L.features.forEach(f=>(f.geom||[]).forEach((p,i)=>{if(!Array.isArray(p))return;const q=reproj(L.crs||S.workCRS,S.workCRS,p[0],p[1]);let z=num(f.zg?.[i]);if(!Number.isFinite(z)&&zField)z=num(f.props?.[zField]);if(!Number.isFinite(z)){noZ++;z=0;}rows.push([q[0],q[1],z,...names.map(n=>f.props?.[n]??'')]);}));
  return {columns:['X','Y','Z',...names.map(n=>['X','Y','Z'].includes(n)?n+'_ATRIBUTO':n)],rows,noZ};
}
function addComposite(c,name){
  const s=state();C.measure(c);c.id=uid('CP');let n=name.trim()||'Compósito',i=2;while(s.composites.some(x=>x.name===n))n=(name.trim()||'Compósito')+' ('+i+++')';c.name=n;c.crs=S.workCRS;s.composites.push(c);
  geostat.setComposites(s.composites);geostat.refresh();$('gsComp').value=c.id;geostat.refreshVars();dirty();return c;
}
function tabComposites(ctl,view){
  const layers=boreholeLayers(),points=(S.layers||[]).filter(L=>L.gtype==='point'&&L.features?.length&&!layers.includes(L)),src=ui.source||(layers.length?'B:'+(layers.length>1?'*':layers[0].id):points.length?'P:'+points[0].id:'csv');
  ctl.innerHTML='<h4>Origem das amostras</h4>'+field('Fonte','<select id="gmcSource">'+(layers.length>1?option('B:*','Todos os furos do projeto',src):'')+layers.map(L=>option('B:'+L.id,'Furos · '+L.name,src)).join('')+points.map(L=>option('P:'+L.id,'Pontos · '+L.name,src)).join('')+option('csv','Arquivo CSV de compósitos ou pontos',src)+'</select>')+'<div id="gmcBody"></div>';
  $('gmcSource').onchange=e=>{ui.source=e.target.value;show('comp');};
  const kind=$('gmcSource').value,body=$('gmcBody');
  if(kind[0]==='B')boreholeForm(body,kind==='B:*'?layers:layers.filter(L=>'B:'+L.id===kind));
  else if(kind[0]==='P')tableForm(body,pointTable(points.find(L=>'P:'+L.id===kind)),points.find(L=>'P:'+L.id===kind).name,true);
  else{body.innerHTML=(layers.length?'':'<div class="note">O projeto ainda não tem furos com tabela de análises. Importe collar, survey e análises em <b>Furos · CSV</b> ou use aqui um CSV já composto.</div>')+field('Arquivo CSV','<input type="file" id="gmcFile" accept=".csv,.txt,.dat">')+'<div id="gmcCsv"></div>';
    $('gmcFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>60e6)throw new Error('Arquivo maior que 60 MB; divida a tabela.');const t=root.GeoMineBoreholeReader.parseCSV(await f.text());tableForm($('gmcCsv'),t,f.name.replace(/\.[^.]+$/,''),false);}catch(x){note(x.message,'warn');}};}
  listComposites(view);
}
function boreholeForm(body,layers){
  const holes=holesOf(layers),tables=C.tables(holes).filter(t=>t.numeric.length).sort((a,b)=>(b.role==='assay')-(a.role==='assay')),lith=C.lithologies(holes);
  if(!tables.length){body.innerHTML='<div class="note">Estes furos não têm tabela com valores numéricos por intervalo. Reimporte-os incluindo a tabela de análises.</div>';return;}
  const t=tables.find(t=>t.name===ui.table)||tables[0];
  body.innerHTML=field('Tabela de análises','<select id="gmcTable">'+tables.map(q=>option(q.name,q.name+' · '+fmt(q.rows)+' intervalos em '+fmt(q.holes)+' furos',t.name)).join('')+'</select>')+
    '<h4>Teores</h4><div class="gmm-checks">'+t.numeric.map(c=>'<label class="row"><input type="checkbox" class="gmcCol" value="'+esc(c.name)+'" checked> <b>'+esc(c.name)+'</b><small>'+fmt(c.n)+' valores'+(c.text?' · '+fmt(c.text)+' não numéricos':'')+'</small></label>').join('')+'</div>'+
    '<h4>Regularização</h4><div class="params2">'+field('Comprimento (m)',input('gmcLen',ui.length??'2'))+field('Cobertura mín. (%)',input('gmcCover',ui.cover??'50'))+'</div><div class="note">Comprimento 0 mantém os intervalos originais. Trecho sem análise não vira zero: só reduz a cobertura.</div>'+
    '<label class="row"><input type="checkbox" id="gmcNeg" checked> Ignorar valores negativos (códigos de laboratório)</label>'+
    (lith.length?'<details><summary>Limitar à litologia</summary><div class="gmm-checks">'+lith.map(l=>'<label class="row"><input type="checkbox" class="gmcLith" value="'+esc(l.name)+'"> '+esc(l.name)+'<small>'+fmt(l.length,1)+' m</small></label>').join('')+'</div></details>':'')+
    field('Nome','<input type="text" id="gmcName" maxlength="80" placeholder="Compósito 2 m">')+'<button class="btn" id="gmcRun">Gerar compósito</button>';
  $('gmcTable').onchange=e=>{ui.table=e.target.value;boreholeForm(body,layers);};
  $('gmcRun').onclick=()=>attempt(()=>{
    const length=num($('gmcLen').value),cover=num($('gmcCover').value),pick=q=>[...body.querySelectorAll(q+':checked')].map(e=>e.value);
    if(!Number.isFinite(length)||!(cover>=0&&cover<=100))throw new Error('Informe o comprimento em metros e a cobertura entre 0 e 100 %.');
    ui.length=$('gmcLen').value;ui.cover=$('gmcCover').value;const lithology=pick('.gmcLith'),c=C.composite(holes,{table:t.name,columns:pick('.gmcCol'),length,coverage:cover/100,ignoreNegative:$('gmcNeg').checked,lithology});
    if(!c.rows.length)throw new Error('Nenhum compósito atingiu a cobertura mínima. Reduza a cobertura ou o comprimento.');
    c.source={kind:'boreholes',layers:layers.map(L=>L.name),table:t.name,length,coverage:cover,lithology};
    addComposite(c,$('gmcName').value||(length?'Compósito '+fmt(length,length%1?2:0)+' m':'Intervalos originais')+(lithology.length?' · '+lithology.join(', '):''));listComposites($('gsView'));
    note(fmt(c.n)+' compósitos de '+fmt(c.info.holes)+' furos'+(c.info.empty?' · '+fmt(c.info.empty)+' furos sem amostra com valor suficiente':'')+(c.info.dropped?' · '+fmt(c.info.dropped)+' trechos abaixo da cobertura ficaram de fora':'')+(c.info.text?' · '+fmt(c.info.text)+' valores não numéricos ignorados':'')+(c.info.negative?' · '+fmt(c.info.negative)+' negativos ignorados':'')+(c.info.skipped.length?' · sem trajetória: '+c.info.skipped.join(', '):''),'ok');
  });
}
function tableForm(body,table,name,ready){
  const g=ready?{hole:C.guess(table.columns.slice(3)).hole,x:0,y:1,z:2}:C.guess(table.columns);if(ready&&g.hole>=0)g.hole+=3;
  const sel=(k,label,none)=>field(label,'<select id="gmcMap_'+k+'">'+(none?option(-1,'(sem coluna)',g[k]):'')+table.columns.map((c,i)=>option(i,c,g[k])).join('')+'</select>');
  body.innerHTML='<div class="note">'+fmt(table.rows.length)+' amostras.'+(table.noZ?' '+fmt(table.noZ)+' pontos sem cota entram com Z = 0.':'')+(ready?'':' X e Y no CRS de trabalho ('+esc(S.workCRS)+'), Z em metros.')+'</div>'+(ready?'':'<div class="params2">'+sel('x','X (leste)')+sel('y','Y (norte)')+sel('z','Z (cota)')+'</div>')+sel('hole','Furo (opcional)',true)+field('Nome','<input type="text" id="gmcName" maxlength="80" value="'+esc(name)+'">')+'<button class="btn" id="gmcRun">Usar como compósito</button>';
  $('gmcRun').onclick=()=>attempt(()=>{const at=k=>$('gmcMap_'+k)?+$('gmcMap_'+k).value:g[k],c=C.fromTable(table,{hole:at('hole'),x:at('x'),y:at('y'),z:at('z')});if(c.map.grade<0)throw new Error('A tabela não tem coluna numérica além das coordenadas.');
    c.source={kind:ready?'points':'csv',name};addComposite(c,$('gmcName').value);listComposites($('gsView'));note(fmt(c.n)+' amostras carregadas'+(c.info.invalid?' · '+fmt(c.info.invalid)+' linhas sem coordenada ignoradas':'')+'.','ok');});
}
function listComposites(view){
  const list=state().composites;
  view.innerHTML=!list.length?'<div class="gmm-empty"><b>Do furo ao recurso</b><ol><li>Regularize as análises dos furos em compósitos de mesmo comprimento.</li><li>Confira a estatística e ajuste o variograma de cada teor.</li><li>Crie o modelo de blocos e limite-o pela topografia, pela cava ou pelo sólido do minério.</li><li>Estime por krigagem, ID² ou vizinho mais próximo, valide e tire tonelagem e teor.</li></ol></div>':
    list.slice().reverse().map(c=>{const b=c.bounds,i=c.info,holes=c.map.hole>=0?new Set(c.rows.map(r=>r[c.map.hole])).size:0;return '<article class="gmm-card" data-id="'+esc(c.id)+'"><header><b>'+esc(c.name)+'</b><small>'+fmt(c.n)+' amostras'+(holes?' · '+fmt(holes)+' furos':'')+'</small></header>'+
      '<div class="note">X '+fmt(b.minX,1)+' a '+fmt(b.maxX,1)+' · Y '+fmt(b.minY,1)+' a '+fmt(b.maxY,1)+' · Z '+fmt(b.minZ,1)+' a '+fmt(b.maxZ,1)+'</div>'+
      (i?.columns?'<table><tr><th>Teor</th><th>Média original</th><th>Média dos compósitos</th><th>Metros analisados</th></tr>'+i.columns.map(q=>'<tr><td>'+esc(q.name)+'</td><td>'+fmt(q.original,4)+'</td><td>'+fmt(q.composite,4)+'</td><td>'+fmt(q.length,1)+'</td></tr>').join('')+'</table>':'')+
      '<div class="gmm-actions"><button class="ghost" data-do="stat">Estatística</button><button class="ghost" data-do="points">Criar camada de pontos</button><button class="ghost" data-do="csv">CSV</button><button class="ghost" data-do="delete">Excluir</button></div></article>';}).join('');
  view.onclick=e=>{const b=e.target.closest('[data-do]');if(!b||b.closest('#gsView')!==view)return;const c=list.find(c=>c.id===b.closest('[data-id]')?.dataset.id);if(!c)return;attempt(()=>{
    if(b.dataset.do==='stat'){$('gsComp').value=c.id;geostat.refreshVars();show('stat');}
    else if(b.dataset.do==='csv')text(C.csv(c),slug(c.name)+'.csv');
    else if(b.dataset.do==='points')compositeLayer(c);
    else if(confirm('Excluir o compósito “'+c.name+'” e os variogramas ajustados sobre ele?')){const s=state();s.composites.splice(s.composites.indexOf(c),1);geostat.forget(c.id);geostat.refresh();dirty();listComposites(view);}
  });};
}
function groupId(){return geo()?.ensureGroup?.().id;}
function compositeLayer(c){
  const skip=[c.map.x,c.map.y],numeric=new Set(geostat.numericCols(c).concat(c.aux||[],c.map.z)),keep=c.cols.map((n,i)=>i).filter(i=>!skip.includes(i));
  const L=addLayer({name:c.name,gtype:'point',crs:S.workCRS,color:'#d9822b',fields:keep.map(i=>numeric.has(i)?{name:c.cols[i],type:'N',length:20,decimal:4}:{name:c.cols[i],type:'C',length:120}),
    features:c.rows.map(r=>({geom:[[+r[c.map.x],+r[c.map.y]]],zg:[+r[c.map.z]],props:Object.fromEntries(keep.map(i=>[c.cols[i],r[i]===''?null:r[i]]))})),src:{name:'Modelagem geológica'}});
  L.groupId=groupId();drawLayer(L);refreshUI();dirty();note('Camada “'+L.name+'” criada na árvore, com '+fmt(c.n)+' pontos.','ok');
}
/* ------------------------------------------------------- modelo de blocos -- */
const layerOf=m=>(S.layers||[]).find(L=>L._geology?.kind==='block-model'&&L._geology.modelId===m.id)||null;
function ensurePalette(m){if(m.colorBy&&m.vals[m.colorBy]&&!m.palette[m.colorBy])m.palette[m.colorBy]=B.palette(m,m.colorBy);}
/* Leva cores, faixas e nome para a camada da árvore; create cria a camada que faltar. */
function sync(m,create){
  ensurePalette(m);geo().blockViews.touch(m);let L=layerOf(m);
  if(!L){if(!create)return null;L=addLayer({name:m.name,gtype:'polygon',crs:m.crs,color:B.DEFAULT,fields:[],features:[],src:{name:'Modelagem geológica'}});L._geology={schemaVersion:2,kind:'block-model',family:'modelo',modelId:m.id};L.locked=true;L.groupId=groupId();}
  const p=m.vals[m.colorBy]&&m.palette[m.colorBy],s=L.sym=L.sym||{},old=s.field===m.colorBy?(s.mode==='cat'?s.cats:s.classes)||[]:[],seen=i=>old[i]?.vis===false?{vis:false}:{};
  s.opacity=Number.isFinite(+s.opacity)?+s.opacity:1;s.fill=1;s.field=p?m.colorBy:'';s.cats=[];s.classes=[];s.mode='single';L.fields=p?[{name:m.colorBy,type:'N',length:20,decimal:4}]:[];
  if(p?.mode==='cat'){s.mode='cat';s.cats=p.items.map((c,i)=>({value:c.value,label:c.label,color:c.color,...seen(i)}));}
  else if(p){s.mode='grad';s.classes=p.colors.map((color,i)=>({min:p.breaks[i],max:p.breaks[i+1],color,...seen(i)}));}
  drawLayer(L);refreshUI();if(typeof mina3DAuto==='function')mina3DAuto(false);return L;
}
const closedMeshes=()=>(S.geology?.meshes||[]).filter(m=>(m.topology?.closedSolid??m.topology?.closed)===true&&geo().meshes.views?.(m)?.length!==0);
const openMeshes=()=>{const closed=closedMeshes();return (S.geology?.meshes||[]).filter(m=>!closed.includes(m)&&geo().meshes.views?.(m)?.length!==0);};      // malha tirada das camadas não aparece nas listas
const terrains=()=>(S.rasters||[]).filter(r=>r.d&&root.GeoMineChannelDEM?.isElevation(r));
/* Sólidos da Cubagem, das extrações e da Cava/DCE que têm geometria (solid-attributes.js). */
const solids=()=>(S.solidos||[]).filter(s=>root.GeoMineSolidAttributes?.usable(s));
const polygons=()=>(S.layers||[]).filter(L=>L.gtype==='polygon'&&L.features?.length&&!L._geology?.meshRole);
function sources(){return [...terrains().map(r=>({key:'R:'+r.id,type:'surface',name:r.name})),...openMeshes().map(m=>({key:'M:'+m.id,type:'surface',name:m.name})),...closedMeshes().map(m=>({key:'M:'+m.id,type:'solid',name:m.name})),...solids().map(s=>({key:'V:'+s.id,type:'solid',name:s.nome})),...polygons().map(L=>({key:'L:'+L.id,type:'polygon',name:L.name}))];}
const MODES={surface:[['below','abaixo da superfície'],['above','acima da superfície']],solid:[['in','dentro do sólido'],['out','fora do sólido']],polygon:[['in','dentro do polígono'],['out','fora do polígono']]};
function polygonRings(L){
  const conv=p=>{const q=reproj(L.crs||S.workCRS,S.workCRS,p[0],p[1]);return [q[0],q[1]];};
  return L.features.map(f=>{const rings=[];(function walk(g){if(!Array.isArray(g)||!g.length)return;if(Array.isArray(g[0])&&typeof g[0][0]==='number')rings.push(g.map(conv));else g.forEach(walk);})(f.geom);return rings.filter(r=>r.length>2);}).filter(r=>r.length);
}
function resolve(r){
  const id=r.key.slice(2),gone=()=>{throw new Error('A restrição “'+r.name+'” não está mais no projeto. Retire-a da lista ou traga a camada de volta.');};
  if(r.key[0]==='R'){const t=terrains().find(t=>String(t.id)===id)||gone();return {...r,z:(x,y)=>sampleZbil(t.d,x,y)};}
  if(r.key[0]==='M'){if(!(S.geology?.meshes||[]).some(m=>m.id===id))gone();return {...r,mesh:geo().meshes.getWorkMesh(id)};}
  if(r.key[0]==='V'){const s=solids().find(s=>String(s.id)===id)||gone(),mesh=root.GeoMineSolidAttributes.restriction(s);if(!mesh)throw new Error('A geometria do sólido “'+r.name+'” não está disponível. Abra a Visão 3D ou gere o sólido novamente.');return {...r,mesh};}
  const L=(S.layers||[]).find(L=>String(L.id)===id)||gone();return {...r,polygons:polygonRings(L)};
}
function applyRestrictions(m,list){const r=B.restrict(m,list.map(resolve));if(!r.active)throw new Error('Nenhum bloco passaria por esta combinação; nada foi alterado.');m.mask=r.mask;m.restrictions=list;note(fmt(r.active)+' de '+fmt(B.total(m))+' blocos passam nas restrições.'+(r.notes.length?' '+r.notes.join('; ')+'.':''),r.notes.length?'warn':'ok');}
function extents(){
  const out=state().composites.map(c=>['C:'+c.id,'Compósito · '+c.name,c.bounds]);
  for(const m of closedMeshes().concat(openMeshes())){const b=m.bounds;if(b)out.push(['M:'+m.id,'Malha · '+m.name,{minX:b.min[0],maxX:b.max[0],minY:b.min[1],maxY:b.max[1],minZ:b.min[2],maxZ:b.max[2]}]);}
  for(const s of solids()){const d=s.dom;if(d&&[d.x0,d.x1,d.y0,d.y1,s.zmin,s.zmax].every(Number.isFinite))out.push(['V:'+s.id,'Sólido · '+s.nome,{minX:d.x0,maxX:d.x1,minY:d.y0,maxY:d.y1,minZ:s.zmin,maxZ:s.zmax}]);}
  return out;
}
function blockForm(box,m){
  const ex=extents(),d=ui.block||{dx:'10',dy:'10',dz:'5',mxy:'20',mz:'10'};
  box.innerHTML='<h4>Novo modelo</h4>'+(ex.length?'':'<div class="note">Crie um compósito ou importe um sólido: a extensão do modelo sai deles.</div>')+field('Envolver','<select id="gmbFrom">'+ex.map(e=>option(e[0],e[1],ui.from)).join('')+'</select>')+
    '<div class="params3">'+field('Bloco X (m)',input('gmbDx',d.dx))+field('Y (m)',input('gmbDy',d.dy))+field('Z (m)',input('gmbDz',d.dz))+'</div><div class="params2">'+field('Folga em X/Y (m)',input('gmbMxy',d.mxy))+field('Folga em Z (m)',input('gmbMz',d.mz))+'</div><div class="note" id="gmbInfo"></div>'+field('Nome','<input type="text" id="gmbName" maxlength="80" value="Modelo de blocos">')+'<button class="btn" id="gmbCreate"'+(ex.length?'':' disabled')+'>Criar modelo</button>'+(m?'<button class="ghost" id="gmbBack">Voltar ao modelo</button>':'');
  const read=()=>{const e=ex.find(e=>e[0]===$('gmbFrom').value),v=['Dx','Dy','Dz','Mxy','Mz'].map(k=>num($('gmb'+k).value));if(!e)throw new Error('Escolha o que o modelo deve envolver.');if(!v.every(Number.isFinite)||!v.slice(0,3).every(x=>x>0)||v[3]<0||v[4]<0)throw new Error('Informe dimensões positivas e folgas a partir de zero.');
    ui.from=e[0];ui.block={dx:$('gmbDx').value,dy:$('gmbDy').value,dz:$('gmbDz').value,mxy:$('gmbMxy').value,mz:$('gmbMz').value};const size={dx:v[0],dy:v[1],dz:v[2]};return {...size,...B.fit(e[2],size,{xy:v[3],z:v[4]}),crs:S.workCRS};};
  const info=()=>{try{const o=read(),n=o.nx*o.ny*o.nz;$('gmbInfo').textContent=fmt(o.nx)+' × '+fmt(o.ny)+' × '+fmt(o.nz)+' = '+fmt(n)+' blocos'+(n>B.MAX?' (limite: '+fmt(B.MAX)+')':'');$('gmbInfo').dataset.kind=n>B.MAX?'warn':'';}catch(e){$('gmbInfo').textContent=ex.length?e.message:'';}};
  box.querySelectorAll('input,select').forEach(e=>e.addEventListener('input',info));info();
  $('gmbCreate').onclick=()=>attempt(()=>{const s=state(),n=B.create({...read(),id:uid('BM'),name:$('gmbName').value.trim()||'Modelo de blocos'});s.blocks.push(n);s.activeBlock=n.id;ui.newBlock=false;sync(n,true);dirty();show('blocks');note(fmt(B.total(n))+' blocos criados. Restrinja o modelo e siga para Estimativa.','ok');});
  if(m)$('gmbBack').onclick=()=>{ui.newBlock=false;show('blocks');};
}
function tabBlocks(ctl,view){
  const s=state(),m=active();if(!m||ui.newBlock){blockForm(ctl,m);if(!m)view.innerHTML='<div class="gmm-empty"><b>Modelo de blocos</b><p>O modelo é uma grade regular alinhada ao Norte. Depois de criado, limite-o pela topografia, pela cava, pelo sólido do minério ou por um polígono; os blocos aparecem na planta, no 3D e no Layout.</p></div>';else blockView(view,m);return;}
  const src=sources(),v=m.view;
  ctl.innerHTML=field('Modelo','<select id="gmbModel">'+s.blocks.map(b=>option(b.id,b.name,m.id)).join('')+'</select>')+'<div class="gmm-actions"><button class="ghost" id="gmbNew">Novo</button><button class="ghost" id="gmbRename">Renomear</button><button class="ghost" id="gmbDelete">Excluir</button></div>'+
    '<h4>Restrições</h4><div id="gmbRestr">'+(m.restrictions.length?m.restrictions.map((r,i)=>'<div class="gmm-restr"><span>'+esc(MODES[r.type].find(q=>q[0]===r.mode)[1])+'<b>'+esc(r.name)+'</b></span><button class="ghost" data-drop="'+i+'" aria-label="Retirar restrição '+esc(r.name)+'">✕</button></div>').join('')+'<button class="ghost" id="gmbAgain" title="Refaz o recorte com as superfícies e sólidos como estão agora">Recalcular</button>':'<div class="note">Nenhuma: todos os blocos estão ativos.</div>')+'</div>'+
    (src.length?field('Acrescentar','<select id="gmbSrc">'+src.map((q,i)=>option(i,({surface:'Superfície · ',solid:'Sólido · ',polygon:'Polígono · '})[q.type]+q.name)).join('')+'</select>')+'<div class="gmm-inline"><select id="gmbMode" aria-label="Lado da restrição"></select><button class="ghost" id="gmbAdd">Aplicar</button></div>':'<div class="note">Para restringir, traga ao projeto um MDT, um sólido ou um polígono.</div>')+
    '<h4>Exibição</h4>'+field('Cor por','<select id="gmbColor">'+option('','(cor única)',m.colorBy)+m.attrs.map(a=>option(a.name,a.name,m.colorBy)).join('')+'</select>')+'<div class="params2">'+field('Valor mínimo',input('gmbMin',v.min??''))+field('Valor máximo',input('gmbMax',v.max??''))+'</div>'+
    '<div class="params2">'+field('Planta na cota Z',input('gmbLevel',v.level??'','placeholder="topo"'))+field('Opacidade','<select id="gmbOp">'+[100,75,50,25].map(o=>option(o,o+' %',Math.round((layerOf(m)?.sym?.opacity??1)*100))).join('')+'</select>')+'</div>'+
    '<details'+(['x0','x1','y0','y1','z0','z1'].some(k=>v[k]!=null&&v[k]!=='')?' open':'')+'><summary>Corte (mostrar só um trecho)</summary><div class="params2">'+[['x0','X de'],['x1','X até'],['y0','Y de'],['y1','Y até'],['z0','Z de'],['z1','Z até']].map(q=>field(q[1],input('gmbCut_'+q[0],v[q[0]]??''))).join('')+'</div></details>'+
    '<div class="gmm-actions"><button class="btn" id="gmbMap">Ver na planta</button><button class="btn" id="gmb3D">Ver em 3D</button></div>';
  $('gmbModel').onchange=e=>{s.activeBlock=e.target.value;show('blocks');};$('gmbNew').onclick=()=>{ui.newBlock=true;show('blocks');};
  $('gmbRename').onclick=()=>{const n=prompt('Nome do modelo de blocos',m.name)?.trim();if(n){m.name=n.slice(0,80);const L=layerOf(m);if(L)L.name=m.name;refreshUI();dirty();show('blocks');}};
  $('gmbDelete').onclick=()=>{if(!confirm('Excluir o modelo “'+m.name+'” com '+m.attrs.length+' atributos? A camada sai da árvore. Não há como desfazer.'))return;geostat.cancel();s.blocks.splice(s.blocks.indexOf(m),1);s.activeBlock=null;const L=layerOf(m);if(L){if(L.llayer)map.removeLayer(L.llayer);S.layers=S.layers.filter(l=>l!==L);S.stack=(S.stack||[]).filter(k=>k!=='L:'+L.id);if(S.activeId===L.id)S.activeId=null;refreshUI();if(typeof mina3DAuto==='function')mina3DAuto(false);}dirty();show('blocks');};
  const apply=list=>attempt(()=>{applyRestrictions(m,list);const t=$('gmModelNote').textContent,k=$('gmModelNote').dataset.kind;sync(m);dirty();show('blocks');note(t,k);});
  if(src.length){const modes=()=>{$('gmbMode').innerHTML=MODES[src[+$('gmbSrc').value].type].map(q=>option(q[0],q[1])).join('');};$('gmbSrc').onchange=modes;modes();$('gmbAdd').onclick=()=>{const q=src[+$('gmbSrc').value];apply([...m.restrictions.filter(r=>r.key!==q.key),{...q,mode:$('gmbMode').value}]);};}
  ctl.querySelectorAll('[data-drop]').forEach(b=>b.onclick=()=>apply(m.restrictions.filter((_,i)=>i!==+b.dataset.drop)));if($('gmbAgain'))$('gmbAgain').onclick=()=>apply(m.restrictions);
  const redraw=()=>{sync(m);dirty();blockView(view,m);};
  $('gmbColor').onchange=e=>{m.colorBy=e.target.value;m.view.min=m.view.max='';redraw();$('gmbMin').value=$('gmbMax').value='';};
  const bind=(id,key)=>{$(id).onchange=e=>attempt(()=>{const t=e.target.value.trim(),n=num(t);if(t&&!Number.isFinite(n)){e.target.value=m.view[key]??'';throw new Error('Digite um número.');}m.view[key]=t===''?'':n;redraw();});};
  bind('gmbMin','min');bind('gmbMax','max');bind('gmbLevel','level');for(const k of ['x0','x1','y0','y1','z0','z1'])bind('gmbCut_'+k,k);
  $('gmbOp').onchange=e=>{const L=sync(m,true);L.sym.opacity=+e.target.value/100;drawLayer(L);if(typeof mina3DAuto==='function')mina3DAuto(false);dirty();};
  const go=mode=>{const L=sync(m,true);L.visible=true;refreshUI();close();if(mode==='3d'){switchView('v3d');mina3DAuto(true);}else{switchView('map');drawLayer(L);fitLayer(L);}};
  $('gmbMap').onclick=()=>go('map');$('gmb3D').onclick=()=>go('3d');blockView(view,m);
}
function blockView(view,m){
  const live=m.mask?m.mask.reduce((a,b)=>a+b,0):B.total(m),c=geo().blockViews.data(m),p=m.palette[m.colorBy],vol=m.dx*m.dy*m.dz;
  view.innerHTML='<article class="gmm-card"><header><b>'+esc(m.name)+'</b><small>'+esc(m.crs||'')+'</small></header><table class="gmm-kv"><tr><td>Bloco</td><td>'+[m.dx,m.dy,m.dz].map(v=>fmt(v,v%1?2:0)).join(' × ')+' m</td></tr><tr><td>Grade</td><td>'+[m.nx,m.ny,m.nz].map(v=>fmt(v)).join(' × ')+' = '+fmt(B.total(m))+' blocos</td></tr><tr><td>Origem (canto SW, base)</td><td>'+[m.ox,m.oy,m.oz].map(v=>fmt(v,2)).join(' · ')+'</td></tr><tr><td>Ativos</td><td>'+fmt(live)+' blocos · '+fmt(live*vol)+' m³</td></tr><tr><td>À mostra</td><td>'+fmt(c.count)+' blocos</td></tr></table></article>'+
    '<article class="gmm-card"><header><b>Atributos</b><small>'+(m.attrs.length||'nenhum')+'</small></header>'+(m.attrs.length?'<div class="gmm-scroll"><table><tr><th>Atributo</th><th>Blocos</th><th>Mínimo</th><th>Média</th><th>Máximo</th><th></th></tr>'+m.attrs.map(a=>{const r=B.range(m,a.name),d=a.dec??3;return '<tr><td>'+esc(a.name)+'</td><td>'+fmt(r.n)+'</td><td>'+fmt(r.n?r.min:NaN,d)+'</td><td>'+fmt(r.mean,d)+'</td><td>'+fmt(r.n?r.max:NaN,d)+'</td><td><button class="ghost" data-attr="'+esc(a.name)+'" aria-label="Excluir atributo '+esc(a.name)+'">✕</button></td></tr>';}).join('')+'</table></div>':'<div class="note">Os atributos nascem na aba Estimativa.</div>')+'<div class="gmm-actions"><button class="ghost" id="gmbCsv">CSV dos blocos</button>'+(m.attrs.length?'':'<button class="btn" id="gmbGoEst">Ir para Estimativa</button>')+'</div></article>'+
    (p?'<article class="gmm-card"><header><b>Cores · '+esc(m.colorBy)+'</b><small>valem na árvore, na planta, no 3D e no Layout</small></header><div class="gmm-colors">'+(p.mode==='cat'?p.items.map((q,i)=>'<label><input type="color" data-color="'+i+'" value="'+q.color+'"> '+esc(q.label)+'</label>').join(''):p.colors.map((k,i)=>'<div><input type="color" data-color="'+i+'" value="'+k+'" aria-label="Cor da faixa '+(i+1)+'"> '+(i?'<input type="text" inputmode="decimal" data-break="'+i+'" value="'+String(+p.breaks[i].toPrecision(6)).replace('.',',')+'" aria-label="Início da faixa '+(i+1)+'">':'<span>'+fmt(p.breaks[0],3)+'</span>')+' <span>até '+fmt(p.breaks[i+1],3)+'</span></div>').join(''))+'</div>'+(p.mode==='num'?'<div class="gmm-actions"><button class="ghost" data-pal="quantile">Mesma quantidade</button><button class="ghost" data-pal="equal">Intervalos iguais</button></div>':'')+'</article>':'');
  const done=()=>{sync(m);dirty();blockView(view,m);};
  $('gmbCsv').onclick=()=>attempt(()=>text(B.csv(m),slug(m.name)+'_blocos.csv'));if($('gmbGoEst'))$('gmbGoEst').onclick=()=>show('est');
  view.querySelectorAll('[data-attr]').forEach(b=>b.onclick=()=>{const n=b.dataset.attr;if(!confirm('Excluir o atributo “'+n+'” do modelo?'))return;m.attrs=m.attrs.filter(a=>a.name!==n);delete m.vals[n];delete m.palette[n];if(m.colorBy===n)m.colorBy=m.attrs[0]?.name||'';sync(m);dirty();show('blocks');});
  view.querySelectorAll('[data-color]').forEach(e=>e.onchange=()=>{const i=+e.dataset.color;if(p.mode==='cat')p.items[i].color=e.value;else p.colors[i]=e.value;done();});
  view.querySelectorAll('[data-break]').forEach(e=>e.onchange=()=>attempt(()=>{const i=+e.dataset.break,n=num(e.value);if(!(n>p.breaks[i-1]&&n<p.breaks[i+1])){e.value=String(p.breaks[i]).replace('.',',');throw new Error('O limite precisa ficar entre '+fmt(p.breaks[i-1],3)+' e '+fmt(p.breaks[i+1],3)+'.');}p.breaks[i]=n;done();}));
  view.querySelectorAll('[data-pal]').forEach(b=>b.onclick=()=>{m.palette[m.colorBy]=B.palette(m,m.colorBy,b.dataset.pal);done();});
}
/* ------------------------------------------------------------ estimativa -- */
function estimateForm(){
  const n=(id,label,v,more='')=>field(label,'<input id="'+id+'" type="number" step="any" min="0" value="'+v+'" '+more+'>'),chk=(id,label,on)=>'<label class="row"><input type="checkbox" id="'+id+'"'+(on?' checked':'')+'> '+label+'</label>';
  return '<div id="gmModelEst">'+field('Método','<select id="kgMethod"><option value="ok">Krigagem ordinária</option><option value="idw">Inverso da distância (ID²)</option><option value="nn">Vizinho mais próximo</option></select>')+'<div id="kgModel" class="note"></div>'+
    '<div data-for="idw" hidden>'+n('kgPow','Potência da distância',2)+'</div><h4>Busca</h4><div class="params3">'+n('kgR1','Raio maior (m)','')+n('kgR2','Semi-maior','')+n('kgR3','Menor','')+'</div><button class="ghost" id="kgUseModel">Raios = alcances do variograma</button>'+
    '<details><summary>Orientação própria da busca</summary><div class="params3">'+n('kgA1','Azimute (°)','','placeholder="modelo"')+n('kgA2','Mergulho (°)','','placeholder="modelo"').replace('min="0"','')+n('kgA3','Giro (°)','','placeholder="modelo"').replace('min="0"','')+'</div></details>'+
    '<div class="params2">'+n('kgMinN','Amostras mín.',4)+n('kgMaxN','Amostras máx.',16,'max="64"')+n('kgMaxHole','Máx. por furo (0 = livre)',4)+'</div>'+
    '<details><summary>Octantes, discretização e painel</summary>'+chk('kgOct','Busca por octantes')+'<div class="params2">'+n('kgMaxOct','Máx. por octante',3)+n('kgMinOct','Mín. de octantes',0,'max="8"')+'</div><div class="params3" data-for="ok">'+n('kgDx','Discretização X',4,'max="10"')+n('kgDy','Y',4,'max="10"')+n('kgDz','Z',2,'max="10"')+'</div><div class="params3">'+n('kgMx','Painel: blocos em X',1)+n('kgMy','Y',1)+n('kgMz','Z',1)+'</div></details><div class="note" id="kgMultInfo"></div>'+
    field('Atributo de saída','<input id="kgOut" type="text" maxlength="24" placeholder="ok_au">')+chk('kgExtra','Gravar variância, eficiência, inclinação, nº de amostras e furos e distâncias',true)+chk('kgUseRestr','Só blocos dentro das restrições',true)+
    '<div data-for="ok">'+chk('kgClass','Classificar: medido, indicado e inferido',true)+'<div class="params2">'+n('kgKE1','Medido: KE ≥',0.5)+n('kgH1','e furos ≥',3)+n('kgKE2','Indicado: KE ≥',0.25)+n('kgH2','e furos ≥',2)+'</div><div class="note">KE é a eficiência da krigagem: 1 é a melhor. Os demais blocos estimados ficam como inferidos.</div></div>'+
    '<button class="btn" id="kgRun">Estimar modelo de blocos</button><button class="ghost" id="kgCancel" hidden>Cancelar</button><div id="kgProg" style="display:none"><div id="kgProgBar"></div></div><div id="kgMsg" class="note"></div></div>';
}
/* ID² e vizinho mais próximo não dependem do variograma: sem raios, sugere pela extensão da amostragem. */
function suggestRadii(){
  const c=state().composites.find(c=>c.id===$('gsComp').value),b=c?.bounds;if($('kgMethod').value==='ok'||$('kgR1').value||!b)return;
  const r=v=>String(Math.max(1,Math.round(v))),h=Math.max(b.maxX-b.minX,b.maxY-b.minY)/4;
  $('kgR1').value=$('kgR2').value=r(h);$('kgR3').value=r((b.maxZ-b.minZ)/3||h);$('kgR1').dataset.guess='1';
  note('Raios sugeridos pela extensão da amostragem: '+$('kgR1').value+' / '+$('kgR2').value+' / '+$('kgR3').value+' m. Confira antes de estimar.','warn');
}
const PREFIX={ok:'ok_',idw:'id2_',nn:'vmp_'};
function outName(){const L=state().composites.find(c=>c.id===$('gsComp').value),v=L?.cols[+$('gsVar').value];return PREFIX[$('kgMethod').value]+slug(v||'teor').slice(0,18);}
function methodFields(){$('gmModelEst').querySelectorAll('[data-for]').forEach(e=>e.hidden=e.dataset.for!==$('kgMethod').value);}
function bindEstimate(){
  const auto=()=>{const o=$('kgOut');if(!o.value||o.dataset.auto===o.value){o.value=outName();o.dataset.auto=o.value;}};
  panel.gmmAuto=auto;$('kgMethod').onchange=()=>{methodFields();auto();suggestRadii();dirty();};
  $('gmModelEst').addEventListener('input',e=>{if(/^kgR\d$/.test(e.target.id))delete $('kgR1').dataset.guess;geostat.refreshEstimate();});$('gmModelEst').addEventListener('change',dirty);
  $('kgRun').onclick=()=>attempt(()=>{auto();geostat.setModel(active());geostat.run();});$('kgCancel').onclick=()=>geostat.cancel();
  $('kgUseModel').onclick=()=>{if(!geostat.hasModel())return note('Ajuste o variograma desta variável primeiro.','warn');const M=geostat.state.model,s=M.st.reduce((a,b)=>b.a1>a.a1?b:a);$('kgR1').value=s.a1.toFixed(0);$('kgR2').value=s.a2.toFixed(0);$('kgR3').value=s.a3.toFixed(0);dirty();};
}
function tabEstimate(ctl,view){
  const s=state(),L=s.composites.find(c=>c.id===$('gsComp').value);if(!L){geostatEmpty(view);return;}
  const col=+$('gsVar').value;if(col>=0){geostat.state.var=L.cols[col];geostat.useModel(L,col);}
  ctl.append($('gmModelEst'));methodFields();if($('kgR1').value===''&&!geostat.hasModel()){const b=L.bounds,h=Math.round(Math.max(b.maxX-b.minX,b.maxY-b.minY)/3)||50;$('kgR1').placeholder=$('kgR2').placeholder=h;$('kgR3').placeholder=Math.round((b.maxZ-b.minZ)/3)||10;}
  panel.gmmAuto();geostat.refreshEstimate();estimateView(view);
}
function geostatEmpty(view){view.innerHTML='<div class="gmm-empty"><b>Nenhum compósito ainda.</b><p>A estimativa parte das amostras da aba Compósitos.</p><button class="btn" id="gmModelGoComp">Ir para Compósitos</button></div>';$('gmModelGoComp').onclick=()=>show('comp');}
function estimateView(view){
  const m=active(),k=geostat.state.krig;
  if(!m){view.innerHTML='<div class="gmm-empty"><b>Falta o modelo de blocos.</b><p>Crie a grade que vai receber os teores.</p><button class="btn" id="gmModelGoBlocks">Criar modelo de blocos</button></div>';$('gmModelGoBlocks').onclick=()=>show('blocks');return;}
  if(!k||!m.vals[k.out]){view.innerHTML='<div class="gmm-empty"><b>'+esc(m.name)+'</b><p>Confira a busca e toque em Estimar. O resultado fica gravado no modelo como atributo e aparece na planta e no 3D.</p></div>';return;}
  const r=B.range(m,k.out),v=m.vals[k.out],below=k.emin<0?v.reduce((n,x)=>n+(x<0),0):0,cls=k.params.cls.on?[1,2,3].map(c=>'<tr><td>'+geostat.classNames[c][0].toUpperCase()+geostat.classNames[c].slice(1)+'</td><td>'+fmt(k.cls[c])+' blocos · '+fmt(k.nEst?100*k.cls[c]/k.nEst:0,1)+' %</td></tr>').join(''):'';
  view.innerHTML='<article class="gmm-card"><header><b>Última estimativa · '+esc(k.out)+'</b><small>'+esc(k.when)+'</small></header><table class="gmm-kv"><tr><td>Amostras</td><td>'+esc(k.variable)+' de '+esc(k.layer)+' · '+fmt(k.nSamples)+(k.nHoles?' em '+fmt(k.nHoles)+' furos':'')+'</td></tr><tr><td>Blocos estimados</td><td>'+fmt(k.nEst)+' de '+fmt(k.total-k.skipped)+'</td></tr><tr><td>Média / mínimo / máximo</td><td>'+fmt(r.mean,4)+' / '+fmt(r.min,4)+' / '+fmt(r.max,4)+'</td></tr>'+cls+'</table>'+(below?'<div class="note" data-kind="warn">'+fmt(below)+' blocos saíram com teor negativo. Isso acontece quando a krigagem dá peso negativo a amostras escondidas atrás de outras; reduza o máximo de amostras ou use ID². Eles não entram na tonelagem com corte a partir de zero.</div>':'')+'<div class="gmm-actions"><button class="btn" data-go="blocks">Ver o modelo</button><button class="ghost" data-go="cv">Validação cruzada</button><button class="ghost" data-go="swath">Swath plot</button><button class="ghost" data-go="res">Tonelagem e teor</button></div></article>';
  view.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>show(b.dataset.go));
}
/* -------------------------------------------------------------- recursos -- */
const UNITS={'%':['t de metal',.01],'g/t':['kg de metal',.001],'ppm':['kg de metal',.001],'':['t × teor',1]};
function tabResources(ctl,view){
  const m=active();if(!m?.attrs.length){view.innerHTML='<div class="gmm-empty"><b>Sem teor no modelo de blocos.</b><p>Estime um atributo na aba Estimativa para calcular tonelagem e teor.</p></div>';return;}
  const o=m.resource=m.resource||{},attrs=m.attrs.filter(a=>!/_(kv|ke|slope|ns|nh|dmin|davg|classe)$/.test(a.name)),name=attrs.some(a=>a.name===o.attr)?o.attr:geostat.state.krig&&attrs.some(a=>a.name===geostat.state.krig.out)?geostat.state.krig.out:attrs[0]?.name,classes=m.attrs.filter(a=>/_classe$/.test(a.name)),cls=o.cls??(classes.some(a=>a.name===name+'_classe')?name+'_classe':'');
  ctl.innerHTML=field('Teor','<select id="gmrAttr">'+attrs.map(a=>option(a.name,a.name,name)).join('')+'</select>')+'<div class="params2">'+field('Unidade','<select id="gmrUnit">'+[['%','%'],['g/t','g/t'],['ppm','ppm'],['','outra']].map(u=>option(u[0],u[1],o.unit??'%')).join('')+'</select>')+field('Densidade (t/m³)',input('gmrDens',o.density??'2,7'))+'</div>'+
    field('Densidade por bloco (opcional)','<select id="gmrDensAttr">'+option('','(usar a constante)',o.densityAttr)+m.attrs.map(a=>option(a.name,a.name,o.densityAttr)).join('')+'</select>')+field('Teores de corte, separados por ;',input('gmrCuts',o.cuts??suggest(m,name)))+field('Separar por classe','<select id="gmrCls">'+option('','(não separar)',cls)+classes.map(a=>option(a.name,a.name,cls)).join('')+'</select>')+
    '<button class="btn" id="gmrRun">Calcular</button><button class="ghost" id="gmrCsv">CSV</button><div class="note">Contam só os blocos dentro das restrições, com teor maior ou igual ao corte. O resultado é estimativa geométrica do modelo; a declaração de recursos exige avaliação de pessoa qualificada.</div>';
  $('gmrAttr').onchange=()=>{$('gmrCuts').value=suggest(m,$('gmrAttr').value);const c=$('gmrAttr').value+'_classe';$('gmrCls').value=classes.some(a=>a.name===c)?c:'';};
  $('gmrRun').onclick=()=>attempt(()=>{
    Object.assign(o,{attr:$('gmrAttr').value,unit:$('gmrUnit').value,density:$('gmrDens').value,densityAttr:$('gmrDensAttr').value,cuts:$('gmrCuts').value,cls:$('gmrCls').value});
    const r=B.resources(m,{attr:o.attr,density:num(o.density),densityAttr:o.densityAttr,cutoffs:o.cuts.split(';').filter(t=>t.trim()).map(num),classAttr:o.cls,classes:['1','2','3']}),[metal,factor]=UNITS[o.unit],label={1:'Medido',2:'Indicado',3:'Inferido',total:'Total'},rows=[];
    for(const row of r.rows)for(const k of r.keys){const e=row.by[k];rows.push([fmt(row.cutoff,2),label[k],fmt(e.blocks),fmt(e.volume),fmt(e.tonnes),fmt(e.grade,3),fmt(e.metal*factor)]);}
    resources={model:m.id,raw:r,head:['Corte'+(o.unit?' ('+o.unit+')':''),'Classe','Blocos','Volume (m³)','Tonelagem (t)','Teor médio'+(o.unit?' ('+o.unit+')':''),metal[0].toUpperCase()+metal.slice(1)],rows,text:'Atributo '+o.attr+' do modelo '+m.name+', densidade '+(o.densityAttr?'do atributo '+o.densityAttr:String(o.density)+' t/m³')+'. Blocos dentro das restrições, com teor maior ou igual ao corte.'};
    dirty();drawResources(view,o);note(r.noDensity?fmt(r.noDensity)+' blocos sem densidade ficaram de fora.':'Recursos calculados.',r.noDensity?'warn':'ok');});
  $('gmrCsv').onclick=()=>{if(!resources||resources.model!==m.id)return note('Calcule primeiro.','warn');text('\uFEFF'+[resources.head,...resources.rows].map(r=>r.join(';')).join('\r\n')+'\r\n',slug(m.name)+'_recursos.csv');};
  if(resources?.model===m.id)drawResources(view,o);else view.innerHTML='<div class="gmm-empty"><b>Tonelagem e teor</b><p>Informe a densidade e os teores de corte e toque em Calcular.</p></div>';
}
function suggest(m,name){const p=m.vals[name]&&B.palette(m,name);return p?.mode==='num'?['0',...p.breaks.slice(1,-1).map(v=>String(v).replace('.',','))].join('; '):'0';}
function drawResources(view,o){
  const R=resources;
  view.innerHTML='<article class="gmm-card"><header><b>Recursos por teor de corte · '+esc(o.attr)+'</b></header><div class="gmm-scroll"><table><tr>'+R.head.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr>'+R.rows.map(r=>'<tr'+(r[1]==='Total'&&R.raw.keys.length>1?' class="total"':'')+'>'+r.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')+'</table></div></article>'+(R.raw.rows.length>1?'<div class="gsCard gmm-chart"><div class="gmm-actions"><b>Curva tonelagem × teor</b><button class="ghost" id="gmrPng">PNG</button></div><canvas id="gmrCurve" width="720" height="380"></canvas><div id="gmrCurveSub"></div></div>':'');
  const cv=$('gmrCurve');if(!cv)return;const c=cv.getContext('2d'),W=cv.width,H=cv.height,pad={l:70,r:62,t:26,b:42},q=R.raw.rows.map(r=>({x:r.cutoff,t:r.by.total.tonnes,g:r.by.total.grade})),tm=Math.max(...q.map(p=>p.t),1),unit=tm>=1e6?['Mt',1e6]:tm>=1e3?['mil t',1e3]:['t',1],gm=Math.max(...q.map(p=>Number.isFinite(p.g)?p.g:0),1e-9)*1.1,
    A=geostat.axes(c,W,H,pad,[q[0].x,q[q.length-1].x],[0,tm/unit[1]*1.1],'teor de corte'+(o.unit?' ('+o.unit+')':''),'tonelagem ('+unit[0]+')',false),G=v=>H-pad.b-v/gm*(H-pad.t-pad.b);
  const line=(color,f)=>{c.strokeStyle=c.fillStyle=color;c.lineWidth=2.4;c.beginPath();let on=false;for(const p of q){const y=f(p);if(!Number.isFinite(y))continue;on?c.lineTo(A.X(p.x),y):c.moveTo(A.X(p.x),y);on=true;}c.stroke();for(const p of q){const y=f(p);if(Number.isFinite(y)){c.beginPath();c.arc(A.X(p.x),y,3.4,0,7);c.fill();}}};
  line('#1f77b4',p=>A.Y(p.t/unit[1]));line('#d2571f',p=>G(p.g));c.font='11px Signika, sans-serif';c.textAlign='left';for(let i=0;i<=5;i++)c.fillText(fmt(gm*i/5,2),W-pad.r+6,G(gm*i/5)+4);c.save();c.translate(W-10,(pad.t+H-pad.b)/2);c.rotate(-Math.PI/2);c.textAlign='center';c.fillText('teor médio'+(o.unit?' ('+o.unit+')':''),0,0);c.restore();
  c.textAlign='left';c.fillStyle='#1f77b4';c.fillText('● tonelagem',pad.l+6,16);c.fillStyle='#d2571f';c.fillText('● teor médio',pad.l+96,16);
  $('gmrPng').onclick=()=>geostat.savePng(cv,slug(o.attr)+'_tonelagem_teor.png','Curva tonelagem × teor — '+o.attr);
}
/* ------------------------------------------------------------ gravação --- */
function snapshot(){
  const s=S.geology?.modeling;if(!s||!(s.composites?.length||s.blocks?.length||s.unread?.length||body.snapshot()))return null;
  return {version:1,activeBlock:s.activeBlock||null,composites:s.composites,blocks:[...s.blocks.map(B.pack),...(s.unread||[])],geostat:geostat.snapshot(),body:body.snapshot()};
}
/* Chamado na abertura do projeto (e com null em projeto sem modelagem). */
function restore(data){
  body.limpa();close();panel?.remove();panel=null;resources=null;ui={};
  const s={composites:[],blocks:[],activeBlock:data?.activeBlock||null};
  if(data?.body?.litologias?.length)s.body=data.body;
  for(const c of data?.composites||[])try{s.composites.push(C.measure(c));}catch(e){console.warn('Compósito não pôde ser lido:',e);}
  for(const m of data?.blocks||[])try{s.blocks.push(B.unpack(m));}catch(e){(s.unread=s.unread||[]).push(m);console.warn('Modelo de blocos não pôde ser lido:',e);if(typeof cmdLog==='function')cmdLog('O modelo de blocos “'+(m?.name||'')+'” não pôde ser lido: '+e.message,'warn');}
  geostat.restore(data?.geostat||null);if(data)S.geology.modeling=s;else delete S.geology.modeling;
  geostat.setComposites(s.composites);geostat.setModel(active0(s));
  for(const L of S.layers||[])if(L._geology?.kind==='block-model')try{drawLayer(L);}catch(e){console.warn(e);}
}
const active0=s=>s.blocks.find(m=>m.id===s.activeBlock)||s.blocks[0]||null;
root.GeoMineModeling={open,close,show,snapshot,restore,state,geostat,sync,holesOf,corpo:{calcular:body.calcular,gravar:body.gravar,cancelar:body.cancelar,resultado:body.resultado}};
})(window);
