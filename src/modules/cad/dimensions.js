/* Three-click CAD dimensions: pick endpoints, place the dimension, repeat. */
(function(){
'use strict';
const TOOL='cad-dimension',FORMAT='geomine-dimensions',$=id=>document.getElementById('gmDim'+id),G=window.GeoMineDimensionGeometry;
let current=null,frame=null,lastSettings=null,swallowUntil=0;
function metric(){
 const def=proj4.defs(S.workCRS);if(!def)throw Error('Escolha um sistema de coordenadas válido para o projeto.');
 if(def.projName!=='longlat')return {crs:S.workCRS,metersPerUnit:Number(def.to_meter)||1};
 const ll=map.getCenter(),zone=Math.max(1,Math.min(60,Math.floor((ll.lng+180)/6)+1));
 return {crs:'+proj=utm +zone='+zone+(ll.lat<0?' +south':'')+' +datum=WGS84 +units=m +no_defs',metersPerUnit:1};
}
function suggestedHeight(m){
 const c=map.getSize().divideBy(2),a=map.containerPointToLatLng(c),b=map.containerPointToLatLng(c.add([0,13])),tr=proj4('EPSG:4326',m.crs),p=tr.forward([a.lng,a.lat]),q=tr.forward([b.lng,b.lat]);
 return Math.max(.001,Number((Math.hypot(q[0]-p[0],q[1]-p[1])*m.metersPerUnit).toPrecision(2)));
}
function status(text){const el=$('Hint');if(el&&el.textContent!==text)el.textContent=text;}
function instruction(){if(!current)return;status(['1/3 · Clique no primeiro ponto','2/3 · Clique no segundo ponto','3/3 · Mova o mouse para posicionar a cota e clique'][current.points.length]+' · Botão direito encerra · Backspace volta');}
function valid(){return current&&S.tool===TOOL&&S.projectId===current.project&&S.workCRS===current.work&&window.GeoMineSessionAutosave?.state.generation===current.generation;}
function cancel(restore=true){
 if(!current)return;const a=current;current=null;if(frame!==null)cancelAnimationFrame(frame);frame=null;
 map.removeLayer(a.group);map.removeLayer(a.renderer);$('Hint')?.remove();
 if(a.dragging)map.dragging.enable();map.getContainer().style.cursor='';
 if(restore&&S.tool===TOOL)setTool('select');
}
function destination(a){
 const valid=L=>isLayer(L)&&L.crs===a.crs,selected=S.layers.find(L=>L.id===S.activeId);
 return valid(selected)?selected:S.layers.find(valid);
}
function editable(layer){return !layer?.locked&&(typeof canEditLayer!=='function'||canEditLayer(layer||{name:'Cotas CAD'},false));}
function open(){
 cancel();let modal=$('Modal');if(!modal){
  modal=document.createElement('div');modal.id='gmDimModal';modal.className='modal-bg';
  modal.innerHTML='<div class="modal" style="width:min(470px,94vw)"><div class="modal-h"><b>Cotas / Dimensões</b><div style="flex:1"></div><button class="tbtn" id="gmDimClose">✕</button></div><div class="modal-b"><label class="field" for="gmDimMode">Tipo de cota</label><select id="gmDimMode"><option value="aligned">Alinhada — distância entre os pontos</option><option value="horizontal">Horizontal — distância no eixo X</option><option value="vertical">Vertical — distância no eixo Y</option></select><div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px"><div><label class="field" for="gmDimUnit">Unidade</label><select id="gmDimUnit"><option value="m">Metros (m)</option><option value="cm">Centímetros (cm)</option><option value="mm">Milímetros (mm)</option></select></div><div><label class="field" for="gmDimDecimals">Casas decimais</label><input id="gmDimDecimals" type="number" min="0" max="8" step="1" value="2"></div></div><label class="field" for="gmDimHeight" style="margin-top:12px">Tamanho das setas no desenho (m)</label><input id="gmDimHeight" type="text" inputmode="decimal"><label style="display:flex;gap:8px;align-items:center;margin:14px 0"><input id="gmDimSnap" type="checkbox" checked style="width:auto">Encaixar nos vértices visíveis</label><p class="hint">Marque os dois pontos e clique onde a cota deve ficar. Use o botão direito para encerrar a cotagem. A medida é calculada no plano do desenho. As cotas ficam na camada <b>Cotas CAD</b>. Alterar as casas decimais ou o tamanho das setas atualiza as cotas existentes da camada e as próximas cotas.</p><p class="hint">Fonte, texto, setas e linhas podem ser alterados nas propriedades da camada. Cota com as pontas encaixadas nos vértices de uma figura é dinâmica: acompanha quando a figura é editada ou movida.</p><p id="gmDimError" role="status" style="color:var(--amber)"></p><button class="tbtn" id="gmDimStart" style="width:100%;justify-content:center;margin-top:10px">Colocar cotas</button></div></div>';
  document.body.appendChild(modal);$('Close').onclick=()=>modal.classList.remove('on');$('Start').onclick=()=>{
   try{const o={mode:$('Mode').value,unit:$('Unit').value,decimals:$('Decimals').valueAsNumber,height:decimalInput($('Height').value)/.8,snap:$('Snap').checked};
    start(o);
    const layer=destination(current);
    if(layer&&o.decimals!==Number($('Decimals').defaultValue)){
     setLayerDecimals(layer,o.decimals);drawLayer(layer);refreshUI();layoutSeVisivel();
     window.GeoMineSessionAutosave?.markDirty('precisão das cotas CAD');
    }
    lastSettings=o;modal.classList.remove('on');}
   catch(e){$('Error').textContent=e.message;}
  };
 }
 try{const o=lastSettings||{mode:'aligned',unit:'m',decimals:2,height:suggestedHeight(metric()),snap:true};
 for(const [key,name] of [['mode','Mode'],['unit','Unit'],['decimals','Decimals'],['height','Height']])$(name).value=key==='height'?o[key]*.8:o[key];$('Snap').checked=o.snap;const existing=destination(metric());
 const precision=GeoMineNumberFormat.configuredLabelDecimals(existing)??o.decimals;
 $('Decimals').value=$('Decimals').defaultValue=String(precision);
 $('Height').disabled=false;$('Height').value=String(existing?styleOf(existing).arrowSize:o.height*.8).replace('.',',');$('Error').textContent='';}
 catch(e){$('Error').textContent=e.message;}
 modal.classList.add('on');
}
function start(input={}){
 const m=metric(),prospective={crs:m.crs},existing=destination(prospective),style=styleOf(existing),settings={...input,arrow:existing?style.arrow:input.arrow,height:input.height??(existing?style.arrowSize/.8:undefined),metersPerUnit:m.metersPerUnit},o=G.options(settings);
 if(!editable(destination(prospective)))throw Error('A camada de cotas não está liberada para edição. Descongele a camada pelo cadeado.');
 cancel();
 const size=o.height*.8;
 if(existing&&Math.abs(size-style.arrowSize)>1e-10)applyStyle(existing,{arrowSize:size});
 setTool(TOOL);
 const group=L2.layerGroup().addTo(map),renderer=L2.canvas({pane:'alagis_desenho',padding:.3}),cont=map.getContainer();
 const line=L2.polyline([],{renderer,pane:'alagis_desenho',color:'#f5a524',weight:1.6,interactive:false,smoothFactor:0}).addTo(group);
 const label=L2.marker(map.getCenter(),{pane:'alagis_desenho',interactive:false,keyboard:false,icon:L2.divIcon({className:'gc-label',iconSize:[0,0],html:''})}).addTo(group);
 const marker=L2.circleMarker(map.getCenter(),{renderer,pane:'alagis_desenho',radius:5,color:'#37c0aa',weight:2,fill:false,opacity:0,interactive:false}).addTo(group);
 current={...m,settings:o,snap:input.snap!==false,points:[],work:S.workCRS,project:S.projectId,generation:window.GeoMineSessionAutosave?.state.generation,projection:proj4(m.crs,'EPSG:4326'),group,renderer,line,marker,label,dragging:map.dragging.enabled(),hover:null,style:{...style,arrowSize:size}};
 current.line.setStyle({color:current.style.color,weight:current.style.weight});map.dragging.disable();cont.style.cursor='crosshair';
 const el=document.createElement('div');el.id='gmDimHint';el.setAttribute('role','status');el.style.cssText='position:absolute;bottom:56px;left:50%;transform:translateX(-50%);max-width:90%;padding:10px 14px;z-index:1000;background:#142334;color:white;border:1px solid #f5a524;border-radius:7px;pointer-events:none;font:13px Signika, sans-serif';cont.appendChild(el);instruction();
}
function resolve(ll,endpoint=true){
 const a=current,hit=endpoint&&a.snap?snapLatLng(ll,destination(a),{flash:false,force:true,verticesOnly:true,allLayers:true,ignoreLayer:true}):{latlng:ll,snapped:false};
 const p=a.projection.inverse([hit.latlng.lng,hit.latlng.lat]);if(!p.every(Number.isFinite))throw Error('Coordenada inválida.');
 a.lastSnapped=!!hit.snapped;
 a.marker.setLatLng(hit.latlng).setStyle({opacity:1,color:hit.snapped?'#37c0aa':'#f5a524'});return p;
}
/* COTA DINÂMICA: a ponta encaixada num vértice guarda a figura (pelo _gid da
   feição, que vai junto no projeto) e o vértice (anel, índice e coordenada).
   Camada ativa primeiro: em figuras que dividem o mesmo canto, vale a que se
   está editando. */
const novoGid=()=>'f'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
function donoVertice(p){
 const w=current.projection.forward(p),A=typeof activeLayer==='function'?activeLayer():null;
 const camadas=[A,...S.layers.filter(L=>L!==A)];
 for(const L of camadas){
  if(!L||L.visible===false||isLayer(L)||!['line','polygon','point'].includes(L.gtype))continue;
  let q;try{q=String(L.crs)===String(current.crs)?p:fromWGS(L.crs,w[0],w[1]);}catch(_){continue;}
  if(!q||!q.every(Number.isFinite))continue;
  const tol=/^(EPSG:)?(4326|4674|4618)$/.test(L.crs)?1e-9:1e-4;
  for(const f of L.features||[]){
   if(!Array.isArray(f?.geom)||!f.geom.length)continue;
   const rings=(f.multi&&Array.isArray(f.geom[0]?.[0]))?f.geom:[f.geom];
   for(let ri=0;ri<rings.length;ri++){const r=rings[ri];if(!Array.isArray(r))continue;
    for(let vi=0;vi<r.length;vi++){const v=r[vi];
     if(Array.isArray(v)&&Math.abs(v[0]-q[0])<=tol&&Math.abs(v[1]-q[1])<=tol){
      if(!f._gid)f._gid=novoGid();
      return {layer:L.id,gid:f._gid,ri,vi,x:v[0],y:v[1],n:r.length};
     }}}
  }
 }
 return null;
}
function ll(p){const w=current.projection.forward(p);return [w[1],w[0]];}
function render(){
 frame=null;if(!valid()){cancel();return;}
 const a=current;if(!a.hover)return;
 try{
  const p=resolve(a.hover,a.points.length<2);a.cursor=p;
  if(a.points.length===1){a.line.setLatLngs([a.points[0],p].map(ll));return;}
  if(a.points.length===2){
   const f=G.build(a.points[0],a.points[1],p,a.settings),text=measureText(destination(a),f);
   a.line.setLatLngs(f.geom.map(r=>r.map(ll)));
   a.label.setLatLng(ll(f.dimension.textPoint)).setIcon(textIcon(text,mapAngle(a.crs,{...f.dimension,ang:f.props.ANGULO}),a.style,destination(a)?.lbl));status(text+' · Clique para posicionar · Botão direito encerra · Backspace volta');
  }
 }catch(e){status(e.message);}
}
function move(latlng){if(!valid()){cancel();return;}current.hover=latlng;if(frame===null)frame=requestAnimationFrame(render);}
function click(latlng){
 if(!valid()){cancel();return;}const a=current,p=resolve(latlng,a.points.length<2);
 if(a.points.length<2)a.links=(a.links||[]).slice(0,a.points.length).concat([a.lastSnapped?donoVertice(p):null]);
 if(a.points.length===0){a.points.push(p);instruction();return;}
 if(a.points.length===1){G.build(a.points[0],p,p,a.settings);a.points.push(p);instruction();move(latlng);return;}
 const result=G.build(a.points[0],a.points[1],p,a.settings);
 const layerTextHeight=destination(a)?.features?.find(f=>f.props?.ALT_TXT_M>0)?.props.ALT_TXT_M;
 result.props.ALT_TXT_M=layerTextHeight||suggestedHeight(a);
 const feat={geom:result.geom,multi:true,props:result.props};
 const lk=a.links||[];if(lk[0]||lk[1])feat._dimLink={a:lk[0]||null,b:lk[1]||null};a.links=[];
 let layer=destination(a);if(!editable(layer))throw Error('A camada de cotas está bloqueada ou sem reserva para edição.');
 if(!layer){
  const fields=Object.entries(feat.props).map(([name,value])=>({name,type:typeof value==='number'?'N':'C',length:typeof value==='number'?22:100,decimal:typeof value==='number'?6:0}));
  layer=addLayer({name:'Cotas CAD',gtype:'line',crs:a.crs,features:[feat],fields,color:'#f5a524',src:{name:'Cotas CAD',format:FORMAT,version:1}});
  setLayerStyle(layer,{...a.style,arrowSize:a.settings.height*.8});setLayerDecimals(layer,a.settings.decimals);undoPush({t:'layeradd',L:layer});
 }else{layer.features.push(feat);undoPush({t:'feat',L:layer,feat});}
 drawLayer(layer);refreshUI();window.GeoMineSessionAutosave?.markDirty('cota adicionada');
 a.points=[];a.cursor=null;a.hover=null;a.line.setLatLngs([]);a.label.setIcon(textIcon('',0,a.style));a.marker.setStyle({opacity:0});
 status('Cota '+measureText(layer,feat)+' criada · Marque outra cota ou encerre com o botão direito');return {layer,feat};
}

const FONTS={Arial:'Arial, sans-serif',Calibri:'Calibri, sans-serif',Times:"'Times New Roman', serif",Courier:"'Courier New', monospace",Verdana:'Verdana, sans-serif'};
function isLayer(L){return L?.src?.format===FORMAT;}
function isFeature(L,f){return isLayer(L)&&f?.props?.DIM_CAD==='v1';}
function measureText(L,f){
 const p=f.props,dec=GeoMineNumberFormat.configuredLabelDecimals(L),stored=String(p.TEXTO??'');
 if(dec===null||!Object.hasOwn(G.UNITS,p.UNIDADE))return stored;
 let value=GeoMineNumberFormat.number(p.MEDIDA);
 if(value===null){
  const meters=GeoMineNumberFormat.number(p.DIST_M);
  if(meters===null)return stored;
  value=meters*G.UNITS[p.UNIDADE];
 }
 return GeoMineNumberFormat.format(value,dec)+' '+p.UNIDADE;
}
/* negrito/itálico: o rótulo da camada (L.lbl.style, também editável na aba
   Rótulos) é a fonte da verdade; dimensionStyle só vale sem rótulo */
function styleOf(L){
 const s={font:'Arial',fontSize:10,arrow:'open',arrowSize:1,color:L?.color||'#f5a524',weight:L?.weight||1.4,bold:false,italic:false,...(L?.src?.dimensionStyle||{})};
 if(L){
  const lbl=L.lbl||{},first=L.features?.find(f=>isFeature(L,f))?.props,stored=L.src?.dimensionStyle||{};
  if(!stored.arrow&&first?.SETA)s.arrow=first.SETA;
  if(!stored.arrowSize&&first?.ALT_TXT_M>0)s.arrowSize=arrowSizeOf(first);
  s.font=Object.keys(FONTS).find(k=>FONTS[k]===lbl.font)||s.font;
  s.fontSize=Number(lbl.size)||s.fontSize;
  s.color=L.sym?.stroke||L.color||s.color;s.weight=layerStrokeWeight(L)||s.weight;
 }
 if(typeof L?.lbl?.style==='string'){s.bold=L.lbl.style.includes('bold');s.italic=L.lbl.style.includes('italic');}
 return s;
}
const fontStyle=s=>[s.bold?'bold':'',s.italic?'italic':''].filter(Boolean).join(' ')||'normal';
// p e q são as pontas na linha de medida. A ancoragem independe do estilo das setas.
function labelPoint(L,f){
 if(!isFeature(L,f))return null;
 const a=f.props, mode=Object.keys(G.MODES).find(k=>G.MODES[k]===a.TIPO);
 const pair=(x,y)=>[x,y].map(v=>v==null||v===''?NaN:Number(v));
 const ref=mode&&G.dimensionLine(pair(a.A_X,a.A_Y),pair(a.B_X,a.B_Y),pair(a.POS_X,a.POS_Y),mode);
 const pt=ref?ref.textPoint:pair(a.TXT_X,a.TXT_Y);
 if(!pt.every(Number.isFinite))return null;
 const w=toWGS(L.crs,...pt);
 return {pt,ll:[w[1],w[0]],ang:ref?ref.textAngle:Number(a.ANGULO)||0,p:ref?.p,q:ref?.q};
}
function displayAngle(ref,project){
 if(!ref.p||!ref.q)return ref.ang;
 const p=project(ref.p),q=project(ref.q),dx=q[0]-p[0],dy=q[1]-p[1];
 if(!Number.isFinite(dx+dy)||Math.hypot(dx,dy)<1e-9)return ref.ang;
 const angle=Math.atan2(dy,dx)*180/Math.PI;
 return angle+180*Math.round((ref.ang-angle)/180);
}
function mapAngle(crs,ref){
 return displayAngle(ref,pt=>{
   const w=toWGS(crs,...pt),p=map.project([w[1],w[0]],20);
   return [p.x,p.y];
 });
}
function gapMm(c){
 const n=c.dimensionGapMm;
 return n!=null&&n!==''&&Number.isFinite(+n)&&+n>=0?+n:1.2;
}
function sidePosition(place){return place==='above'||place==='below';}
function textPlacement(c,angle,text,size,unitsPerMm){
 const rotate=String(c.rot??'1')!=='0',rotation=rotate?angle:0;
 if(!sidePosition(c.place)){
   const [dx,dy]=c.place==='offset'||c.place==='center'?labelShift(c):[0,0];
   const anchored=c.place==='center'||c.place==='offset';
   const align=anchored?(c.anchor==='start'?1:c.anchor==='end'?-1:0):0;
   const half=align*(align?Math.max(0,curveLabelWidth(text,c,size)-.45*size):0);
   const r=rotation*Math.PI/180;
   return {dx:dx*unitsPerMm+half*Math.cos(r),dy:dy*unitsPerMm+half*Math.sin(r),rotation};
 }
 const rad=angle*Math.PI/180,lines=String(text).split('\n').length;
 const halfHeight=size*1.15*lines/2;
 // No modo horizontal, inclusive numa cota vertical, deixe a caixa do texto fora da linha.
 const halfWidth=rotate?0:Math.max(0,curveLabelWidth(text,c,size)-.45*size);
 const extent=rotate?halfHeight:Math.abs(Math.cos(rad))*halfHeight+Math.abs(Math.sin(rad))*halfWidth;
 const distance=(c.place==='above'?1:-1)*(gapMm(c)*unitsPerMm+extent);
 return {dx:Math.sin(rad)*distance,dy:-Math.cos(rad)*distance,rotation};
}
function mapTextStyle(c,angle,text,px){
 const pos=textPlacement(c,angle,text,px,96/25.4);
 return labelCSS(c,px)+';transform:translate(-50%,-50%) translate('+pos.dx+'px,'+pos.dy+'px) rotate('+pos.rotation+'deg);white-space:nowrap;text-align:center;line-height:1.15';
}
function textIcon(text,angle,style,c){
 c=c||{...defaultLabelCfg(),place:'curva',font:FONTS[style.font],style:fontStyle(style),color:style.color,halo:'#ffffff',haloW:.35,size:style.fontSize};
 const px=Math.max(7,(+c.size||8)*1.35);
 return L2.divIcon({className:'gc-label gm-dimension-label',iconSize:[0,0],html:'<div class="gm-dimension-text" style="'+mapTextStyle(c,angle,text,px)+'">'+labelHTML(text)+'</div>'});
}
function setLayerStyle(L,style,changes){
 L.src={...(L.src||{}),format:FORMAT,dimensionStyle:{...style}};L.color=style.color;L.weight=style.weight;
 L.sym={...L.sym,mode:'single',color:style.color,stroke:style.color,weight:style.weight};
 if(changes){
  const c=labelCfg(L);
  if('font' in changes)c.font=FONTS[style.font];
  if('bold' in changes||'italic' in changes)c.style=fontStyle(style);
  if('fontSize' in changes)c.size=style.fontSize;
  if('color' in changes)c.color=style.color;
 }else{
  L.labelField='TEXTO';L.labelFields=['TEXTO'];L.lbl={...defaultLabelCfg(),dec:L.lbl?.dec??-1,font:FONTS[style.font],style:fontStyle(style),size:style.fontSize,color:style.color,halo:'#ffffff',haloW:.35,place:'curva',unique:false,onMap:true,rot:'1'};
 }
}
function arrowSizeOf(p){
 return +p.SETA_M>0?+p.SETA_M:(+p.ALT_TXT_M||1)*.8;
}
function resizedDimension(L,f,changes){
 const p=f.props,mode=Object.keys(G.MODES).find(k=>G.MODES[k]===p.TIPO);
 const size=changes.arrowSize??arrowSizeOf(p);
 const result=G.build([p.A_X,p.A_Y],[p.B_X,p.B_Y],[p.POS_X,p.POS_Y],{
   mode,unit:p.UNIDADE,decimals:+p.DECIMAIS,height:size/.8,arrow:changes.arrow||p.SETA,
   metersPerUnit:Number(proj4.defs(L.crs)?.to_meter)||1
 });
 // Uma edição gráfica troca apenas a ponta e a âncora do texto. A medição e
 // as referências ao desenho permanecem exatamente como o projeto as gravou.
 const {SETA,SETA_M,TXT_X,TXT_Y,ANGULO}=result.props;
 return {geom:result.geom,props:{...p,SETA,SETA_M,TXT_X,TXT_Y,ANGULO}};
}
function applyStyle(L,input){
 if(!isLayer(L)||!S.layers.includes(L)||!editable(L))throw Error('A camada de cotas está bloqueada ou sem permissão de edição.');
 const v={...styleOf(L),...input};v.bold=!!v.bold;v.italic=!!v.italic;
 if(!['open','triangle','tick','dot','none'].includes(v.arrow)||!FONTS[v.font]||!Number.isFinite(v.fontSize)||v.fontSize<1||v.fontSize>200||!Number.isFinite(v.arrowSize)||v.arrowSize<=0||!Number.isFinite(v.weight)||v.weight<=0||v.weight>20||!/^#[0-9a-f]{6}$/i.test(v.color))throw Error('Confira os valores do estilo de cotas.');
 const features=L.features.filter(f=>isFeature(L,f));
 const edits=('arrow' in input||'arrowSize' in input?features:[]).map(f=>({f,next:resizedDimension(L,f,input)}));
 const before={src:JSON.parse(JSON.stringify(L.src)),lbl:JSON.parse(JSON.stringify(L.lbl)),sym:JSON.parse(JSON.stringify(L.sym)),color:L.color,weight:L.weight,labelField:L.labelField,labelFields:L.labelFields?.slice(),features:edits.map(({f})=>({f,geom:f.geom,props:{...f.props}}))};
 setLayerStyle(L,v,input);for(const {f,next} of edits){f.geom=next.geom;f.props={...f.props,...next.props};}
 undoPush({t:'dimensionstyle',L,before});drawLayer(L);refreshUI();window.GeoMineSessionAutosave?.markDirty('estilo de cotas alterado');
 if(current&&destination(current)===L){current.style=v;current.settings={...current.settings,height:v.arrowSize/.8,arrow:v.arrow};current.line.setStyle({color:v.color,weight:v.weight});if(current.hover)move(current.hover);}
 layoutSeVisivel();return features.length;
}
function undoStyle(action){
 const {L,before}=action;if(!S.layers.includes(L)||!editable(L))return;
 if(S.undo.at(-1)===action)S.undo.pop();for(const key of ['src','lbl','sym','color','weight','labelField','labelFields'])L[key]=before[key];
 for(const f of before.features)if(L.features.includes(f.f)){f.f.geom=f.geom;f.f.props=f.props;}
 drawLayer(L);refreshUI();layoutSeVisivel();window.GeoMineSessionAutosave?.markDirty('estilo de cotas desfeito');toast('Estilo das cotas desfeito');
}
const arrowNames={open:'Seta aberta',triangle:'Triângulo',tick:'Traço inclinado',dot:'Círculo',none:'Sem seta'};
function decimalInput(value){
 return GeoMineNumberFormat.number(String(value).trim().replace(',','.'))??NaN;
}
function textProperties(L){
 const c=labelCfg(L),style=styleOf(L);
 const pos=document.querySelector('#lbPlace option[value="'+CSS.escape(c.place)+'"]')?.textContent||'Sobre a linha';
 return ppMetricLine('Tipo de seta',esc(arrowNames[style.arrow]||arrowNames.open))+
   ppMetricLine('Tamanho da seta',style.arrowSize.toLocaleString('pt-BR',{maximumSignificantDigits:8})+' m')+
   ppMetricLine('Posição do texto',esc(pos))+
   (c.place==='curva'||sidePosition(c.place)?ppMetricLine('Afastamento do texto',(sidePosition(c.place)?gapMm(c):0).toLocaleString('pt-BR')+' mm'):'');
}
function syncPlacement(L,place){
 const dim=isLayer(L),c=L&&labelCfg(L);
 const fixed=place==='curva'||sidePosition(place);
 document.getElementById('lbPositionRow').classList.toggle('gm-dim-midpoint',dim&&fixed);
 document.getElementById('lbDimGapRow').hidden=!dim||!fixed;
 const offsets=document.getElementById('lbDimOffsets');
 offsets.hidden=dim&&place!=='offset'&&place!=='center';
 const position=document.getElementById('gmDimPlace');
 if(dim&&position){
   position.value=place;
   document.getElementById('gmDimGapLabel').hidden=!fixed;
 }
 for(const id of ['lbDimGap','gmDimGap']){
   const field=document.getElementById(id);if(!field||!dim)continue;
   field.disabled=!sidePosition(place);
   field.value=field.disabled?'0':String(gapMm(c)).replace('.',',');
 }
}
function changeGap(e){
 const L=lpLayer,el=e.currentTarget;
 if(!isLayer(L)||el.disabled||!canEditLayer(L,false))return;
 const c=labelCfg(L),n=decimalInput(el.value);
 if(!sidePosition(c.place))return;
 if(!Number.isFinite(n)||n<0){syncPlacement(L,c.place);return;}
 c.dimensionGapMm=n;syncPlacement(L,c.place);lpAplicaVivo('rotulo');
 window.GeoMineSessionAutosave?.markDirty('afastamento do texto da cota');
}
document.getElementById('lbDimGap').addEventListener('change',changeGap);
function properties(L){
 const card=document.getElementById('lpClassificationCard'),dim=isLayer(L),modal=document.getElementById('lpModal');
 document.getElementById('gmDimLayerStyle')?.remove();
 modal.classList.toggle('gm-cad-dimensions',dim);
 const title=dim?'Propriedades da cota':'Classificação por atributo';
 card.querySelector('.gmp-t').textContent=title;card.setAttribute('aria-label',title);
 syncPlacement(L,L&&labelCfg(L).place);
 if(!dim)return;
 const box=document.createElement('div');box.id='gmDimLayerStyle';
 box.innerHTML='<div class="gmp-2 row2"><label>Tipo de seta<select data-dim="arrow">'+Object.entries(arrowNames).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label>'+
 '<label>Tamanho da seta (m)<input data-dim="arrowSize" type="text" inputmode="decimal"></label>'+
 '<label>Posição do texto<select id="gmDimPlace" aria-label="Posição do texto da cota"></select></label>'+
 '<label id="gmDimGapLabel">Afastamento do texto (mm)<input id="gmDimGap" type="text" inputmode="decimal"></label>'+
 '<label>Cor da cota<input data-dim="color" type="color"></label><label>Espessura da linha (px)<input data-dim="weight" type="number" min=".1" max="20" step=".1"></label></div>'+
 '<button class="tbtn" data-dim-apply type="button">Aplicar a todas as cotas</button><span role="status" data-dim-result></span>';
 card.querySelector('.gmp-c').prepend(box);
 const placement=document.getElementById('lbPlace'),symPlace=box.querySelector('#gmDimPlace');
 symPlace.replaceChildren(...Array.from(placement.options,o=>o.cloneNode(true)));
 symPlace.onchange=()=>{placement.value=symPlace.value;placement.dispatchEvent(new Event('change',{bubbles:true}));};
 box.querySelector('#gmDimGap').addEventListener('change',changeGap);
 syncPlacement(L,labelCfg(L).place);
 const controls=[...box.querySelectorAll('[data-dim]')],previous=new Map();
 const read=el=>el.dataset.dim==='arrowSize'?decimalInput(el.value):el.type==='number'?el.valueAsNumber:el.value;
 const v=styleOf(L);
 for(const el of controls){el.value=el.dataset.dim==='arrowSize'?String(v.arrowSize).replace('.',','):v[el.dataset.dim];previous.set(el,read(el));}
 function apply(all=false){
   const changes={};
   for(const el of controls)if(read(el)!==previous.get(el))changes[el.dataset.dim]=read(el);
   if(all){
     const requested=Object.fromEntries(controls.map(el=>[el.dataset.dim,read(el)]));
     for(const f of L.features){
       if(!isFeature(L,f))continue;
       if(f.props.SETA!==requested.arrow)changes.arrow=requested.arrow;
       if(Math.abs(arrowSizeOf(f.props)-requested.arrowSize)>1e-10)changes.arrowSize=requested.arrowSize;
     }
   }
   if(!Object.keys(changes).length)return true;
   const result=box.querySelector('[data-dim-result]');
   try{
     const n=applyStyle(L,changes);
     for(const el of controls)previous.set(el,read(el));
     result.textContent=n+' cota(s) atualizada(s)';lpSyncCtrl();lpFillLabels(L);return true;
   }catch(e){result.textContent=e.message;return false;}
 }
 for(const el of controls)el.addEventListener('change',()=>apply());
 box.querySelector('[data-dim-apply]').onclick=()=>apply(true);
 box.applyChanges=apply;
 document.getElementById('lpInfo').innerHTML='<b>'+L.features.filter(f=>isFeature(L,f)).length+' cota(s)</b>';
}
const baseProps=window.openLayerProps;window.openLayerProps=function(L){const result=baseProps.apply(this,arguments);properties(L);return result;};
function dxfText(L,f){
 const q=labelPoint(L,f);if(!q)return '';
 const c=labelCfg(L),style=styleOf(L),h=(+f.props.ALT_TXT_M||1)*style.fontSize/10;
 const project=pt=>{const v=reproj(L.crs,S.workCRS,...pt);return [v[0],-v[1]];};
 const angle=displayAngle(q,project),txt=measureText(L,f),pos=textPlacement(c,angle,txt,h,h/(style.fontSize*.3528));
 const origin=project(q.pt),p=[origin[0]+pos.dx,-origin[1]-pos.dy];
 return '0\nTEXT\n8\n'+dxfSan(L.name)+'\n7\n'+dxfStyleName(style)+'\n10\n'+p[0]+'\n20\n'+p[1]+'\n30\n0\n40\n'+h+'\n1\n'+txt.replace(/[\r\n]/g,' ')+'\n50\n'+(-pos.rotation)+'\n72\n1\n73\n2\n11\n'+p[0]+'\n21\n'+p[1]+'\n31\n0\n';
}
/* arquivo TrueType de cada variante: normal, negrito, itálico, negrito itálico */
const TTF={Arial:['arial','arialbd','ariali','arialbi'],Calibri:['calibri','calibrib','calibrii','calibriz'],Times:['times','timesbd','timesi','timesbi'],Courier:['cour','courbd','couri','courbi'],Verdana:['verdana','verdanab','verdanai','verdanaz']};
const dxfStyleName=s=>'GM_DIM_'+s.font+(s.bold?'_N':'')+(s.italic?'_I':'');
function dxfStyles(layers){
 const est=new Map();for(const L of layers.filter(isLayer)){const s=styleOf(L);est.set(dxfStyleName(s),TTF[s.font][(s.bold?1:0)+(s.italic?2:0)]+'.ttf');}
 if(!est.size)return '';
 return '0\nTABLE\n2\nSTYLE\n70\n'+est.size+'\n'+[...est].map(([n,f])=>'0\nSTYLE\n2\n'+n+'\n70\n0\n40\n0\n41\n1\n50\n0\n71\n0\n42\n1\n3\n'+f+'\n4\n\n').join('')+'0\nENDTAB\n';
}

function install(){
 const cat=CATS.find(c=>c.id==='cad');if(!cat||cat.grupos.some(g=>g.it?.some(i=>i.ic==='cad_dimension')))return;
 cat.grupos.splice(Math.min(1,cat.grupos.length),0,{label:'Cotas e dimensões',it:[{ic:'cad_dimension',nome:'Cotas',desc:'Cotas alinhadas, horizontais e verticais entre pontos do desenho',act:open}]});
}
if(typeof RIB_SVG!=='undefined')RIB_SVG.cad_dimension='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M8 39V11m32 28V11M8 31h32" fill="none" stroke="#73bbde" stroke-width="2.5"/><path d="M8 31l7-4v8zM40 31l-7-4v8z" fill="#f5a524"/><path d="M17 11h5v9h-5m10-9h5v9h-5v-9" fill="none" stroke="#f5a524" stroke-width="2.5"/></svg>';
const base=window.ribbonBuild;if(base)window.ribbonBuild=function(){install();return base.apply(this,arguments);};install();setTimeout(()=>ribbonBuild(),0);
const cont=map.getContainer(),control=e=>e.target.closest?.('.leaflet-control,.edbox,input,button,select,textarea');
cont.addEventListener('pointermove',e=>{if(!current||control(e)||e.buttons&4)return;
 const tap=current.tap;if(tap?.id===e.pointerId&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>10)current.tap=null;
 e.stopImmediatePropagation();move(map.mouseEventToLatLng(e));},true);
cont.addEventListener('mousemove',e=>{if(current&&!control(e))e.stopImmediatePropagation();},true);
function marcarPonto(e){
 swallowUntil=Date.now()+400;
 try{click(map.mouseEventToLatLng(e));}catch(err){status(err.message);toast(err.message);}
}
cont.addEventListener('pointerdown',e=>{
 if(!current||e.button!==0||e.ctrlKey||control(e))return;
 e.preventDefault();e.stopImmediatePropagation();
 if(e.pointerType==='touch'||e.pointerType==='pen'){
   // O mesmo contato pode virar um clique direito. Só um toque curto,
   // confirmado ao soltar, deve fornecer o próximo ponto da medida.
   current.tap=e.isPrimary&&!window.GeoMineTouchWorkspace?.secondaryArmed?
     {id:e.pointerId,x:e.clientX,y:e.clientY}:null;
 }else marcarPonto(e);
},true);
cont.addEventListener('pointercancel',e=>{if(current?.tap?.id===e.pointerId)current.tap=null;},true);
cont.addEventListener('pointerup',e=>{
 if(!current||e.button!==0)return;
 swallowUntil=Date.now()+400;
 const tap=current.tap;
 if(!tap||tap.id!==e.pointerId)return;
 current.tap=null;e.preventDefault();e.stopImmediatePropagation();
 if(!control(e)&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<=10&&
    !window.GeoMineTouchWorkspace?.suppressTap(e))marcarPonto(e);
},true);
cont.addEventListener('click',e=>{if(current&&!control(e)||Date.now()<swallowUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'){
  if(current){e.preventDefault();e.stopImmediatePropagation();cancel();return;}
  if($('Modal')?.classList.contains('on')){e.preventDefault();e.stopImmediatePropagation();$('Modal').classList.remove('on');}return;
 }
 if(!current||e.target.closest?.('input,textarea,select,[contenteditable="true"]'))return;
 if(e.key==='Enter'&&!e.isComposing&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
  e.preventDefault();e.stopImmediatePropagation();cancel();return;
 }
 if(e.key==='Backspace'||((typeof gmUndoShortcut==='function'?gmUndoShortcut(e):(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z')&&current.points.length)){
  e.preventDefault();e.stopImmediatePropagation();current.points.pop();if(current.links)current.links.length=current.points.length;current.line.setLatLngs([]);current.label.setIcon(textIcon('',0,current.style));current.hover=null;instruction();
 }
},true);
map.on('moveend zoomend',()=>{if(current){if(!valid())cancel();else if(current.hover)move(current.hover);}});

/* ---------- COTA DINÂMICA: acompanha a figura ----------
   Toda edição de geometria redesenha a camada (arrasto de vértice nos dois
   editores, alça ✥, Mover, aresta, desfazer). Depois desse redesenho, as cotas
   presas a vértices desta camada são refeitas a partir dos vértices atuais,
   preservando o afastamento da linha de cota. O vértice é seguido pelo índice;
   quando o anel muda de tamanho (vértice inserido/apagado), pela coordenada. */
const gidCache=new Map();
function feicaoDe(L,gid){
 const c=gidCache.get(gid);if(c&&c._gid===gid&&L.features.includes(c))return c;
 const f=(L.features||[]).find(x=>x&&x._gid===gid)||null;if(f)gidCache.set(gid,f);return f;
}
function pontaAtual(e,D){
 const L=S.layers.find(l=>l.id===e.layer);if(!L)return null;
 const f=feicaoDe(L,e.gid);if(!f||!Array.isArray(f.geom))return null;
 const rings=(f.multi&&Array.isArray(f.geom[0]?.[0]))?f.geom:[f.geom],ring=rings[e.ri];
 if(!Array.isArray(ring))return null;
 const same=q=>Array.isArray(q)&&Math.abs(q[0]-e.x)<1e-7&&Math.abs(q[1]-e.y)<1e-7;
 let p=ring[e.vi];
 if(ring.length!==e.n){
  /* anel mudou de tamanho: o vértice segue pela coordenada, o mais perto do índice antigo */
  let k=-1,best=Infinity;ring.forEach((q,i)=>{if(same(q)&&Math.abs(i-e.vi)<best){best=Math.abs(i-e.vi);k=i;}});
  if(k>=0){e.vi=k;p=ring[k];}
  e.n=ring.length;
 }
 if(!Array.isArray(p)||!Number.isFinite(+p[0])||!Number.isFinite(+p[1]))return null;
 e.x=+p[0];e.y=+p[1];
 if(String(L.crs)===String(D.crs))return [e.x,e.y];
 const w=toWGS(L.crs,e.x,e.y),q=fromWGS(D.crs,w[0],w[1]);return q&&q.every(Number.isFinite)?[q[0],q[1]]:null;
}
/* nova posição da linha de cota com o mesmo afastamento relativo aos pontos */
function reposiciona(mode,A,B,C,A2,B2){
 if(mode==='horizontal'||mode==='vertical'){
  const i=mode==='horizontal'?1:0,hi=Math.max(A[i],B[i]),lo=Math.min(A[i],B[i]),hi2=Math.max(A2[i],B2[i]),lo2=Math.min(A2[i],B2[i]),c=C.slice();
  c[i]=C[i]>=hi?hi2+(C[i]-hi):C[i]<=lo?lo2-(lo-C[i]):lo2+(hi2-lo2)*((C[i]-lo)/((hi-lo)||1));
  c[1-i]=C[1-i]+((A2[1-i]-A[1-i])+(B2[1-i]-B[1-i]))/2;return c;
 }
 const d=Math.hypot(B[0]-A[0],B[1]-A[1]),d2=Math.hypot(B2[0]-A2[0],B2[1]-A2[1]);if(!(d>0)||!(d2>0))return C;
 const n=[-(B[1]-A[1])/d,(B[0]-A[0])/d],off=(C[0]-A[0])*n[0]+(C[1]-A[1])*n[1],
  t=((C[0]-A[0])*(B[0]-A[0])+(C[1]-A[1])*(B[1]-A[1]))/(d*d),n2=[-(B2[1]-A2[1])/d2,(B2[0]-A2[0])/d2];
 return [A2[0]+(B2[0]-A2[0])*t+n2[0]*off,A2[1]+(B2[1]-A2[1])*t+n2[1]*off];
}
function acompanhaCota(D,x){
 const k=x._dimLink,p=x.props||{},A=[+p.A_X,+p.A_Y],B=[+p.B_X,+p.B_Y];
 const A2=(k.a&&pontaAtual(k.a,D))||A,B2=(k.b&&pontaAtual(k.b,D))||B;
 if(Math.hypot(A2[0]-A[0],A2[1]-A[1])<1e-9&&Math.hypot(B2[0]-B[0],B2[1]-B[1])<1e-9)return false;
 const mode=Object.keys(G.MODES).find(m=>G.MODES[m]===p.TIPO)||'aligned',st=styleOf(D);
 let next;
 try{next=G.build(A2,B2,reposiciona(mode,A,B,[+p.POS_X,+p.POS_Y],A2,B2),{mode,unit:p.UNIDADE,decimals:+p.DECIMAIS,height:arrowSizeOf(p)/.8,arrow:p.SETA||st.arrow,metersPerUnit:Number(proj4.defs(D.crs)?.to_meter)||1});}
 catch(_){return false;}                              // pontos coincidentes: a cota espera a figura voltar
 x.geom=next.geom;x.props={...p,...next.props,ALT_TXT_M:p.ALT_TXT_M||next.props.ALT_TXT_M};return true;
}
function acompanhaCamada(L){
 if(!L||isLayer(L))return;
 for(const D of S.layers){
  if(!isLayer(D))continue;let mudou=false;
  for(const x of D.features||[]){const k=x&&x._dimLink;if(!k||(k.a?.layer!==L.id&&k.b?.layer!==L.id))continue;if(acompanhaCota(D,x))mudou=true;}
  if(mudou){baseDrawDim(D);window.GeoMineSessionAutosave?.markDirty?.('cota acompanhou a figura');}
 }
}
const baseDrawDim=window.drawLayer;
if(baseDrawDim)window.drawLayer=function(L){const out=baseDrawDim.apply(this,arguments);try{acompanhaCamada(L);}catch(e){console.warn('cota dinâmica',e);}return out;};
window.GeoMineDimensions={open,start,cancel,move,click,metric,install,isLayer,isFeature,measureText,styleOf,applyStyle,arrowNames,decimalInput,arrowSizeOf,resizedDimension,labelPoint,mapAngle,mapTextStyle,displayAngle,textPlacement,textProperties,syncPlacement,dxfText,dxfStyles,undoStyle,follow:acompanhaCamada,state:()=>current?{points:current.points.map(p=>p.slice()),crs:current.crs,settings:{...current.settings}}:null};
})();
/* A CAD dimension is one authored feature: its strokes, arrows and label
   share selection and lifetime. Render references stay off the saved model. */
(function(root){
'use strict';
const D=root.GeoMineDimensions;if(!D)return;
const entries=L=>L?._dimensionTextMarkers||[];
function beginRender(L){if(L&&(D.isLayer(L)||L._dimensionTextMarkers))L._dimensionTextMarkers=[];}
function registerLabel(L,f,marker){
 const entry={L,f,marker};(L._dimensionTextMarkers||(L._dimensionTextMarkers=[])).push(entry);
 marker._gmDimensionOwner={L,f};
 marker.on('add',()=>{const el=marker.getElement();if(!el)return;el._gmDimensionOwner=marker._gmDimensionOwner;el.setAttribute('role','button');el.setAttribute('aria-label','Selecionar cota '+D.measureText(L,f));el.setAttribute('contenteditable','false');el.setAttribute('writingsuggestions','false');
  el.addEventListener('keydown',e=>{if(!['Enter',' ','Spacebar'].includes(e.key))return;e.preventDefault();e.stopPropagation();if(!e.repeat)marker.fire('click',{latlng:marker.getLatLng()},true);});syncSelection();});
 return marker;
}
function registerGeometry(L,f,path){
 path._gmDimensionOwner={L,f};path.on('add',()=>{const el=path.getElement?.();if(el){el._gmDimensionOwner=path._gmDimensionOwner;el.classList.add('gm-dimension-part');}});
}
function componentOwner(event){
 const m=event?.layer||event?.propagatedFrom||event?.sourceTarget,target=event?.target?.closest?event.target:event?.originalEvent?.target,el=target?.closest?.('.gm-dimension-label,.gm-dimension-part'),owner=m?._gmDimensionOwner||el?._gmDimensionOwner;
 const L=owner?.L,f=owner?.f,idx=L?.features?.indexOf(f)??-1;
 return L&&S.layers.includes(L)&&L.visible!==false&&idx>=0&&featureVisible(L,f)?{L,f,idx,ringIndex:null,kind:'cota CAD'}:null;
}
function bounds(entry){
 const {L,f,marker}=entry;
 if(!S.layers.includes(L)||L.visible===false||!L.features.includes(f)||!featureVisible(L,f))return null;
 const el=marker.getElement()?.querySelector('.gm-dimension-text');if(!el?.isConnected||!el.getClientRects().length)return null;
 const r=el.getBoundingClientRect();return r.width>0&&r.height>0?r:null;
}
function labelHit(L,ll,tolerance=0){
 if(!entries(L).length)return null;
 const mapRect=map.getContainer().getBoundingClientRect(),p=map.latLngToContainerPoint(ll),x=mapRect.left+p.x,y=mapRect.top+p.y,pad=Math.min(4,Math.max(0,Number(tolerance)||0));
 for(let i=entries(L).length-1;i>=0;i--){const e=entries(L)[i],r=bounds(e);if(r&&x>=r.left-pad&&x<=r.right+pad&&y>=r.top-pad&&y<=r.bottom+pad)return {L,f:e.f,idx:L.features.indexOf(e.f),ringIndex:null,latlng:ll,snapped:false,kind:'texto de cota'};}
 return null;
}
function selectionLabelHit(L,f,ringLL,mode){
 const boxes=entries(L).filter(e=>e.f===f).map(bounds).filter(Boolean);if(!boxes.length)return null;
 const rect=map.getContainer().getBoundingClientRect(),ring=ringLL.map(q=>{const p=map.latLngToContainerPoint(q);return [rect.left+p.x,rect.top+p.y];}),closed=ring.concat([ring[0]]);
 const test=r=>{const box=[[r.left,r.top],[r.right,r.top],[r.right,r.bottom],[r.left,r.bottom],[r.left,r.top]];return mode==='dentro'?mselParteDentro(box,closed):mselParteTocaAnel(box,ring,closed);};
 return mode==='dentro'?boxes.every(test):boxes.some(test);
}
function syncSelection(){
 const single=S.selFeat,L0=single&&(single.layer||S.layers.find(L=>String(L.id)===String(single.layerId)));
 if(L0&&D.isFeature(L0,L0.features[single.idx]))single.partIdx=null;
 const chosen=new Set(),seen=new Set();
 if(S.msel?.items){
  S.msel.items=S.msel.items.filter(it=>{const L=S.layers.find(L=>String(L.id)===String(it.layerId)),f=L?.features?.[it.idx];if(!D.isFeature(L,f))return true;
   it.partIdx=null;const key=String(L.id)+':'+it.idx;if(seen.has(key))return false;seen.add(key);chosen.add(f);return true;});
 }
 const active=L0?.features?.[single?.idx];
 for(const L of S.layers)for(const e of entries(L)){const el=e.marker.getElement();if(!el)continue;const one=e.f===active,multi=chosen.has(e.f);el.classList.toggle('gm-dimension-selected',one||multi);el.classList.toggle('gm-dimension-multiple',multi);el.setAttribute('aria-pressed',String(one||multi));}
}
const style=document.createElement('style');style.id='gmDimensionSelectionStyle';style.textContent=`
#lbPositionRow.gm-dim-midpoint{grid-template-columns:1fr}
#lbPositionRow.gm-dim-midpoint #lbAnchor,#lbPositionRow.gm-dim-midpoint .gm-escolha-campo:has(#lbAnchor),
#gmDimGapLabel[hidden]{display:none!important}
#lpModal.gm-cad-dimensions #lpClassificationCard>.gmp-c>:not(#lpPrecision):not(#gmDimLayerStyle),
#lpModal.gm-cad-dimensions #lbDimOffsets[hidden],#lpModal #lbDimGapRow[hidden],
#lpModal.gm-cad-dimensions #lbCurvaBox{display:none!important}
#gmDimLayerStyle .row2{row-gap:8px}
#gmDimLayerStyle label{min-width:0}
#gmDimLayerStyle [data-dim-apply]{margin:8px 0 2px}
#gmDimLayerStyle [role=status]{display:block}
.gm-dimension-label,.gm-dimension-label .gm-dimension-text{pointer-events:auto;cursor:pointer;-webkit-touch-callout:none!important;-webkit-user-select:none!important;user-select:none!important}
.gm-dimension-label .gm-dimension-text{width:max-content;padding:2px 3px;border-radius:3px}
.gm-dimension-label.gm-dimension-selected .gm-dimension-text{background:#f5a5244d;box-shadow:0 0 0 2px #f5a524}
.gm-dimension-label.gm-dimension-multiple .gm-dimension-text{background:#22d3ee40;box-shadow:0 0 0 2px #22d3ee}
.gm-dimension-label:focus-visible .gm-dimension-text{outline:2px solid #f5a524;outline-offset:3px}
`;(document.head||document.documentElement).append(style);
Object.assign(D,{beginRender,registerLabel,registerGeometry,componentOwner,labelHit,selectionLabelHit,syncSelection});
})(window);
