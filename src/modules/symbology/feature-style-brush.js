/* Pincel contínuo. Cada destino recebe a aparência e os valores da origem em uma única edição. */
(function(){
'use strict';
const TOOL='feature-style-brush',KEY='_featureStyle';
const keys=['color','stroke','hatch','hatchScale','hatchWeight','hatchAngle','weight','fill','dash','arrowEnd','arrowSize'];
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o||{},k);
const clone=v=>v===undefined?undefined:structuredClone(v);
const generation=()=>window.GeoMineSessionAutosave?.state.generation;
const icon='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none"><path d="m9 14 10-11a2 2 0 0 1 3 3L12 17Z" fill="#60a5fa" stroke="#173b57" stroke-width="1.5"/><path d="M11 16c-5-3-5 4-8 5 7 2 10-1 8-5Z" fill="#f5a524" stroke="#173b57" stroke-width="1.5"/></svg>';
let current=null;
function has(L,f){
 const o=f?.[KEY];return !!(o&&o.version===1&&o.gtype===L?.gtype&&o.style&&typeof o.style==='object');
}
function effective(L,f,base){
 if(!has(L,f))return base;
 const out={...base},style=f[KEY].style;
 for(const key of keys)if(own(style,key)&&['string','number'].includes(typeof style[key]))out[key]=style[key];
 return out;
}
function pointStyle(L,f){
 const p=has(L,f)&&L.gtype==='point'?f[KEY].point:null;
 if(!p)return null;
 const out={};
 if(typeof p.shape==='string')out.shape=p.shape;
 if(Number.isFinite(p.size))out.size=ptSizePx(p.size,14);
 for(const key of ['rot','dip','params'])if(own(p,key))out[key]=p[key];
 return out;
}
function editable(L){return S.layers.includes(L)&&!L.locked&&(typeof canEditLayer!=='function'||canEditLayer(L,false));}
function isActive(L,idx){
 const q=S.selFeat,f=L?.features?.[idx];
 return !!(f&&S.layers.includes(L)&&S.activeId===L.id&&S.selRaster==null&&q&&
  (q.layerId??q.layer?.id)===L.id&&(!q.layer||q.layer===L)&&q.idx===idx&&
  (!q.feature||q.feature===f)&&!S.msel?.items?.length);
}
/* Uma ação de estilo tem um único destino explícito. Não reaproveita a
   seleção múltipla nem a feição antiga do editor ou do painel lateral. */
function activate(L,idx,expected){
 const f=L?.features?.[idx];
 if(!f||!S.layers.includes(L)||(expected&&expected!==f))throw Error('A feição de destino mudou. Selecione-a novamente.');
 if(S.msel?.items?.length&&typeof mselClear==='function')mselClear(true);
 if(S._vtxCtx&&typeof clearVertices==='function')clearVertices();
 S.selRaster=null;S.activeId=L.id;
 if(typeof ED!=='undefined'&&ED.on){
  ED.pend=null;ED.drag=null;
  if(typeof edSelecionar==='function')edSelecionar({L,idx,f},true);
 }
 S.selFeat={layer:L,layerId:L.id,idx,feature:f,partIdx:null};
 refreshUI();try{highlightSel();}catch(_){}
 return f;
}
function requireActive(L,idx){
 if(!isActive(L,idx))throw Error('O estilo só pode ser aplicado à feição ativa. Selecione o destino novamente.');
}
function cancel(resetTool=true){
 const old=current;current=null;old?.hint.remove();
 if(typeof map!=='undefined')map.getContainer().classList.remove('gm-style-brush-on');
 if(resetTool&&S.tool===TOOL)setTool('select');
}
function active(){
 if(!current)return false;
 if(S.tool!==TOOL||S.projectId!==current.project||generation()!==current.generation){cancel(false);return false;}
 return true;
}
function instruction(){
 if(current)current.text.textContent='Estilo e atributos · '+current.count+' '+(current.count===1?'aplicação':'aplicações')+' · Esc encerra';
}
const fieldKey=name=>String(name??'').trim().toLocaleLowerCase('pt-BR');
const sameValue=(a,b)=>Object.is(a,b)||(a!=null&&b!=null&&typeof a==='object'&&typeof b==='object'&&JSON.stringify(a)===JSON.stringify(b));
const numericTypes=/^(?:N|F|I|B|O|INTEGER|REAL|DOUBLE|FLOAT|NUMBER|NUMERIC)$/i;
function inferredField(name,value){
 const number=typeof value==='number',logical=typeof value==='boolean';
 return {name,type:number?'N':logical?'L':'C',length:number?20:logical?1:254,decimal:number?6:0};
}
function brushFields(L){
 return (L.fields||[]).map(field=>typeof field==='string'?{name:field,type:'C',length:254}:field).filter(field=>field?.name);
}
function transferable(L,field){
 const k=fieldKey(field.name);
 if(!k||k.startsWith('$')||/^(?:__|_alagis_|_geomine_|_gm_)/.test(k)||['constructor','prototype'].includes(k))return false;
 if(/^(?:fid|id|oid|ogc_fid|object_?id|global_?id|gid|uuid|guid|rowid)$/.test(k)||field.readOnly||field.primaryKey||autoAreaFieldReadOnly(field))return false;
 if(/^(?:shape_+(?:area|len|leng|length)|area_(?:m2|ha|km2)|perim_(?:m|km)|comp_[23]d|cota_(?:ini|fim)|desnivel_m|decl_(?:pct|gr))$/.test(k))return false;
 if(k==='sentido'&&edEhDrenagem(L))return false;
 // Uma cota CAD armazena as pontas e a medição ao lado dos atributos do usuário.
 if(window.GeoMineDimensions?.isLayer(L)&&/^(?:dim_cad|dist_m|medida|texto|angulo|(?:a|b|pos|txt)_[xy])$/.test(k))return false;
 return true;
}
function matchField(fields,name){
 const exact=fields.find(field=>field.name===name);
 if(exact)return exact;
 const key=fieldKey(name),matches=fields.filter(field=>fieldKey(field.name)===key);
 if(matches.length>1)throw Error('O campo “'+name+'” corresponde a mais de uma coluna.');
 return matches[0];
}
function snapshotAttributes(L,f){
 const schema=brushFields(L),attributes=[];
 for(const [name,value] of Object.entries(f.props||{})){
  if(value===undefined)continue;
  const field=matchField(schema,name)||inferredField(name,value);
  if(transferable(L,field))attributes.push({field:clone(field),value:clone(value)});
 }
 return attributes;
}
function valueForField(value,source,target){
 const from=String(source.type||'C').toUpperCase(),to=String(target.type||'C').toUpperCase();
 if(value==null||from===to||(numericTypes.test(from)&&numericTypes.test(to)))return clone(value);
 if(numericTypes.test(to)){
  if(value==='')return null;
  const text=typeof value==='string'&&value.includes(',')?value.replace(/\./g,'').replace(',','.'):value;
  const n=GeoMineNumberFormat.number(text);
  if(n!==null)return n;
 }else if(to==='L'){
  if(value==='')return null;
  if(/^(true|t|v|sim|s|y|1)$/i.test(String(value)))return true;
  if(/^(false|f|não|nao|n|0)$/i.test(String(value)))return false;
 }else if(to==='C'||to==='M'){
  if(['string','boolean','number'].includes(typeof value))return String(value);
 }else if(to==='D'&&typeof value==='string'&&/^(?:\d{8}|\d{4}-\d{2}-\d{2})$/.test(value))return value;
 throw Error('O valor de “'+source.name+'” é incompatível com a coluna “'+target.name+'” do destino.');
}
function planAttributes(L,f,source){
 const fieldsBefore=L.fields,schema=brushFields(L),added=[],changes=[],claimed=new Set();
 // Uma camada antiga pode ter colunas somente nas props de outras feições.
 const legacy=new Map();
 const samples=schema.length?[f]:L.features;
 for(const feat of samples)for(const [name,value] of Object.entries(feat.props||{})){
  if(!legacy.has(name))legacy.set(name,inferredField(name,value));
 }
 const inferred=[...legacy.values()],base=schema.length?schema:inferred;
 for(const item of source){
  const fd=item.field,declared=matchField(base,fd.name),existing=declared||matchField(inferred,fd.name);
  const target=existing||fd,name=target.name;
  if(!transferable(L,target))continue;
  if(claimed.has(name))throw Error('Mais de um atributo da origem corresponde à coluna “'+name+'”.');
  claimed.add(name);
  if(!declared)added.push(clone(target));
  let value=valueForField(item.value,fd,target);
  if(name==='NOME'&&value&&edEhDrenagem(L)){
   value=drenNomeUnicoBase(L,String(value),L.name.replace(/^Drenagem — /,''),L.features.indexOf(f));
  }
  if(!own(f.props,name)||!sameValue(f.props[name],value))
   changes.push({name,had:own(f.props,name),before:clone(f.props?.[name]),after:value});
 }
 const fieldsAfter=added.length?[...base,...added]:fieldsBefore;
 return {changes,added,definitions:added.map(field=>JSON.stringify(field)),fieldsBefore,fieldsAfter,
  hadProps:own(f,'props'),nullProps:f.props==null,oldEmptyProps:f.props==null?f.props:undefined};
}
function setAttributeValues(f,plan,forward){
 if(!plan?.changes.length)return;
 const props={...f.props};
 for(const v of plan.changes){
  if(forward||v.had)props[v.name]=clone(forward?v.after:v.before);
  else delete props[v.name];
 }
 if(!forward&&plan.nullProps&&!Object.keys(props).length){
  if(plan.hadProps)f.props=plan.oldEmptyProps;else delete f.props;
 }else f.props=props;
}
function removeAddedFields(L,plan){
 if(!plan?.added.length)return;
 const fields=L.fields||[],unused=new Set(plan.added.filter((field,i)=>fields.includes(field)&&JSON.stringify(field)===plan.definitions[i]));
 if(!unused.size)return;
 // Um campo novo pode ter passado a servir a outra feição, rótulo ou classificação.
 for(const field of unused)if(L.features.some(f=>own(f.props,field.name)))unused.delete(field);
 const refs=[L.sym?.field,L.labelField,...(L.labelFields||[]),L.lbl?.fltF,L.sym?.pt?.rotField,L.sym?.pt?.dipField,
  ...[L.attrFilter,...(L.attrFilter?.rules||[]),...(L.attrFilterRules||[])].map(r=>r?.field)];
 for(const field of unused)if(refs.includes(field.name)||String(L.lbl?.expr||'').includes('"'+field.name+'"'))unused.delete(field);
 if(unused.size===plan.added.length&&fields.length===plan.fieldsAfter.length&&fields.every((f,i)=>f===plan.fieldsAfter[i]))
  L.fields=plan.fieldsBefore;
 else if(unused.size)L.fields=fields.filter(field=>!unused.has(field));
}

function snapshot(L,f){
 const effectiveStyle=featureStyle(L,f),style={};
 for(const key of keys)if(effectiveStyle[key]!==undefined)style[key]=clone(effectiveStyle[key]);
  const p=L.gtype==='point'?ptStyleOf(L,f,effectiveStyle):null;
 // Capture a cor efetivamente exibida quando o ponto usa os valores RGB importados.
 if(p&&(p.shape==='circle'||L.features.length>BIG_LAYER))Object.assign(style,rgbPointStyle(L,f,style));
 const out={version:1,gtype:L.gtype,style};
 if(L.gtype==='point'){
  out.point={shape:p.shape,size:p.size,rot:p.rot,dip:p.dip,params:clone(p.params)};
 }
 return out;
}
function start(L,idx){
 try{
  const f=L?.features?.[idx];
  if(!S.layers.includes(L)||!f||!['point','line','polygon'].includes(L.gtype))throw Error('Escolha uma feição vetorial para copiar o estilo.');
  if(!mapaVista2D())throw Error('Use o pincel no mapa 2D.');
  const copied=snapshot(L,f),attributes=snapshotAttributes(L,f);
  cancel(false);setTool(TOOL);
  if(typeof ED!=='undefined'){ED.pend=null;ED.drag=null;try{edRedraw();}catch(_){}}
  closeFeatMenu();
  activate(L,idx,f);
  const hint=document.createElement('div');hint.id='gmStyleBrushHint';hint.className='gm-style-brush-hint';hint.setAttribute('role','status');
  hint.innerHTML=icon;
  const text=document.createElement('span');hint.append(text);
  const end=document.createElement('button');end.type='button';end.textContent='Encerrar';end.title='Encerrar pincel (Esc)';end.onclick=()=>cancel();hint.append(end);
  L2.DomEvent.disableClickPropagation(hint);L2.DomEvent.disableScrollPropagation(hint);
  map.getContainer().append(hint);map.getContainer().classList.add('gm-style-brush-on');
  current={copied,attributes,source:f,project:S.projectId,generation:generation(),hint,text,count:0};instruction();
  toast('Toque nas feições de destino para aplicar o estilo e os atributos. Esc ou botão direito encerra.');
  return true;
 }catch(e){toast(e.message||String(e));return false;}
}
function refresh(L,attributes){
 const classes=L.sym?.mode==='cat'?L.sym.cats:L.sym?.mode==='grad'?L.sym.classes:null;
 if(classes&&attributes?.changes.some(item=>item.name===L.sym.field)){
  for(const c of classes)c.count=0;
  for(const f of L.features){const c=classOf(L,f);if(c)c.count++;}
 }
 drawLayer(L);refreshUI();
 if(attributes&&attrView&&document.getElementById('attrPanel')?.classList.contains('open')&&
   (attrView.layer===L||attrView.selection?.has(L)))openAttr(undefined,{layer:attrView.layer,selection:attrView.selection});
 try{layoutSeVisivel();}catch(_){}
 window.GeoMineSessionAutosave?.markDirty(attributes?'estilo e atributos da feição':'estilo da feição alterado');
}
function change(L,f,next,attributes,geometry){
 const before={had:own(f,KEY),value:clone(f[KEY])};
 if(geometry)before.geometry={geom:f.geom,props:f.props};
 try{
  if(next===undefined)delete f[KEY];else f[KEY]=clone(next);
  if(geometry)Object.assign(f,geometry);
  if(attributes){
   if(attributes.added.length)L.fields=attributes.fieldsAfter;
   setAttributeValues(f,attributes,true);
  }
  refresh(L,attributes);
  undoPush({t:'featurestylebrush',project:S.projectId,L,f,before,after:JSON.stringify(f[KEY]),attributes,geometry});
 }catch(e){
  if(before.had)f[KEY]=before.value;else delete f[KEY];
  if(before.geometry)Object.assign(f,before.geometry);
  if(attributes?.added.length)L.fields=attributes.fieldsBefore;
  setAttributeValues(f,attributes,false);
  try{refresh(L,attributes);}catch(_){}throw e;
 }
}
function pick(L,idx){
 if(!active())return false;
 try{
  const f=L?.features?.[idx];
  if(!f||!S.layers.includes(L))throw Error('Escolha uma feição de destino.');
  if(L.gtype!==current.copied.gtype)throw Error('O destino precisa ter o mesmo tipo de geometria da origem.');
  if(!editable(L))throw Error('A camada de destino está congelada ou sem permissão de edição.');
  requireActive(L,idx);
  if(f===current.source)return true;
  const attributes=planAttributes(L,f,current.attributes);
  if(!attributes.changes.length&&!attributes.added.length&&JSON.stringify(f[KEY])===JSON.stringify(current.copied))return true;
  change(L,f,current.copied,attributes);current.count++;instruction();
  return true;
 }catch(e){toast(e.message||String(e));return false;}
}
/* Painting an unfilled area is intentional. Keep this hit policy local to
   the brush: ordinary selection must still pass through transparent areas.
   Prefer containment before tolerance, so an adjacent quadrant's nearer
   outline cannot steal a click that is inside the intended destination. */
function targetAt(ll){
 const type=current?.copied.gtype,selected=activeLayer();
 const order=[selected,...camadasNaOrdemDeSelecao().filter(L=>L!==selected)]
  .filter(L=>L&&L.visible!==false&&L.gtype===type&&L.features?.length);
 if(type==='polygon')for(const L of order){
  const hit=poligonoSobPonto(ll,L,{includeTransparent:true});
  if(hit)return hit;
 }
 for(const L of order){
  const hit=feicaoMaisProximaPx(ll,S.touch?Math.round(SNAP_PX*1.6):SNAP_PX,false,[L]);
  if(hit)return hit;
 }
 return null;
}
function mapClick(e){
 if(!active())return false;
 const ll=e?.latlng;if(!ll)return false;
 const hit=targetAt(ll);
 if(!hit){toast('Pincel: clique em uma feição de destino.');return false;}
 // Só o clique explícito de destino troca a feição ativa. Chamadas de
 // colagem/programáticas não podem escolher uma feição inativa por índice.
 if(hit.L.gtype!==current.copied.gtype||!editable(hit.L))return pick(hit.L,hit.idx);
 try{activate(hit.L,hit.idx,hit.f||hit.L.features[hit.idx]);}catch(error){toast(error.message);return false;}
 return pick(hit.L,hit.idx);
}
function clear(L,idx){
 try{
  const f=L?.features?.[idx];if(!f||!has(L,f))return false;
  if(!editable(L))throw Error('A camada está congelada ou sem permissão de edição.');
  requireActive(L,idx);
  change(L,f,undefined);toast('Estilo da camada restaurado nesta feição. Ctrl+Z desfaz.');return true;
 }catch(e){toast(e.message||String(e));return false;}
}
function getStyle(L,idx){
 const f=L?.features?.[idx];
 if(!S.layers.includes(L)||!f)throw Error('A feição não está mais neste projeto.');
 return snapshot(L,f);
}
function edit(L,idx,next,geometry=null){
 const f=L?.features?.[idx];
 if(!f||!editable(L))throw Error('A camada está congelada ou sem permissão de edição.');
 requireActive(L,idx);
 if(next?.version!==1||next.gtype!==L.gtype||!next.style)throw Error('Estilo incompatível com a feição.');
 const before=snapshot(L,f),local=has(L,f)?clone(f[KEY]):{version:1,gtype:L.gtype,style:{}};
 let changed=false;
 for(const part of ['style','point']){
  if(!next[part])continue;
  for(const key of changedStyleKeys(before[part]||{},next[part])){
   (local[part]??={})[key]=clone(next[part][key]);changed=true;
  }
 }
 if(changed||geometry)change(L,f,changed?local:f[KEY],null,geometry);
 return changed||!!geometry;
}
/* Propriedades da camada: aplicar um estilo geral devolve as feições ao
   padrão. Não cria um undo só da limpeza: o estilo geral é aplicado junto
   pelo editor da camada, que já administra a transação de propriedades. */
function resetLayer(L,{predicate,keys}={}){
 if(!S.layers.includes(L)||(typeof canEditLayer==='function'&&!canEditLayer(L,false)))return 0;
 const pointKeys={shape:['shape','params'],size:['size'],rot:['rot'],rotField:['rot'],dip:['dip'],dipField:['dip'],symbolParams:['params']};
 function prune(f,fields){
  if(!has(L,f))return false;
  const stored=f[KEY];let removed=false;
  for(const key of fields){
   if(own(stored.style,key)){delete stored.style[key];removed=true;}
   for(const pk of pointKeys[key]||[])if(own(stored.point,pk)){delete stored.point[pk];removed=true;}
  }
  if(!removed)return false;
  if(stored.point&&!Object.keys(stored.point).length)delete stored.point;
  if(!stored.point&&!Object.keys(stored.style).length)delete f[KEY];
  return true;
 }
 let n=0;
 for(const f of L.features||[]){
  if(!own(f,KEY)||(predicate&&!predicate(f)))continue;
  if(keys==null){delete f[KEY];n++;}
  else if(prune(f,typeof keys==='function'?keys(f):keys))n++;
 }
 if(n)window.GeoMineSessionAutosave?.markDirty('estilo da camada aplicado às feições');
 return n;
}
function undo(a){
 if(a.project!==S.projectId||!S.layers.includes(a.L)||!a.L.features.includes(a.f)||!editable(a.L)||JSON.stringify(a.f[KEY])!==a.after||
    (a.geometry&&a.f.geom!==a.geometry.geom)||a.attributes?.changes.some(v=>!own(a.f.props,v.name)||!sameValue(a.f.props[v.name],v.after))){
  toast('Não foi possível desfazer: a feição mudou ou a camada está bloqueada.');return false;
 }
 if(a.before.had)a.f[KEY]=clone(a.before.value);else delete a.f[KEY];
 if(a.before.geometry)Object.assign(a.f,a.before.geometry);
 setAttributeValues(a.f,a.attributes,false);removeAddedFields(a.L,a.attributes);
 if(S.undo.at(-1)===a)S.undo.pop();refresh(a.L,a.attributes);
 if(a.attributes&&active()){current.count=Math.max(0,current.count-1);instruction();}
 toast(a.attributes?'Aplicação do pincel desfeita.':'Estilo da feição desfeito.');return true;
}
document.addEventListener('keydown',e=>{
 if(!active()||!['Escape','Enter'].includes(e.key))return;
 const t=e.target;if(t&&(/INPUT|TEXTAREA|SELECT/.test(t.tagName)||t.isContentEditable))return;
 e.preventDefault();e.stopImmediatePropagation();cancel();
},true);
window.GeoMineFeatureStyleBrush={start,pick,mapClick,cancel,undo,clear,active,effective,pointStyle,has,icon,getStyle,edit,resetLayer,isActive,activate};
})();
