/* ---------- Modelo de camada ---------- */
function layerStrokeWeight(layer){
  return layer.sym?.weight??layer.weight??(layer.gtype==='point'?2:1);
}
function defSym(color,weight=1){
  return {mode:'single',color,stroke:color,hatch:'solid',hatchScale:1,weight,fill:0.35,dash:'',
    field:'',classes:[],cats:[],ramp:'amber'};
}
function addLayer(o){
  const palette=['#f5a524','#37c0aa','#e05252','#7aa2f7','#bb9af7','#9ece6a','#e0af68'];
  const col=o.color||palette[S.layers.length%palette.length];
  const weight=o.gtype==='line'&&Number.isFinite(o.initialLineWeight)?o.initialLineWeight:layerStrokeWeight(o);
  const L={id:uid++, name:o.name, gtype:o.gtype, features:o.features, fields:o.fields, crs:o.crs,
    color:col, weight, fill:0.35, visible:o.visible!==false,
    labelField:o.labelField||'', labelFields:Array.isArray(o.labelFields)?o.labelFields.slice():null,
    llayer:null, groupId:o.groupId??null,
    /* Em pontos, cada feição representa uma observação. Portanto textos
       repetidos não podem apagar o rótulo de outro ponto. O argumento final
       também migra estilos antigos que haviam herdado unique:true. */
    lbl:Object.assign(defaultLabelCfg(), o.lbl||{}, o.gtype==='point'?{unique:false}:{}),
    src:o.src||S._srcNow||null,          // arquivo de origem
    sym:defSym(col,weight)};
  /* Camada geográfica CONVERTE para o UTM de trabalho na entrada: shapefile
     oficial vem em SIRGAS geográfica, e mantê-la em graus deixava coordenada,
     tabela e exportação fora do padrão do projeto. A conversão é física — a
     geometria passa a metros — e o rótulo da camada passa a dizer a verdade.
     SAD69 geográfica sai do próprio datum (tratada como WGS84, ficava dezenas de
     metros fora) e Web Mercator também entra no sistema do projeto, porque nela
     áreas e comprimentos são distorcidos. */
  const webMercator=L.crs==='EPSG:3857'&&S.workCRS!=='EPSG:3857';
  if(webMercator || /4326|4674|4618/.test(String(L.crs)) && !/4326|4674|4618/.test(String(S.workCRS))){
    try{
      const deLa=webMercator||L.crs==='EPSG:4618'?proj4(L.crs,S.workCRS):null;
      const cv=p=>{ const c2=deLa?deLa.forward([p[0],p[1]]):fromWGS(S.workCRS,p[0],p[1]); p[0]=c2[0]; p[1]=c2[1]; };
      (L.features||[]).forEach(f=>{ (function walk(g){ if(!Array.isArray(g)) return;
        if(typeof g[0]==='number'){ cv(g); return; } g.forEach(walk); })(f.geom); });
      L.crs=S.workCRS;
      L._convertidoDeGeo=true;
    }catch(e){ console.warn('conversão para UTM na importação',e); }
  }
  /* Camadas de sinalização importadas depois de a página carregar podem ser
     reconhecidas pela biblioteca persistente. A função vive num módulo
     posterior, por isso a chamada é deliberadamente opcional. */
  try{
    if(L.gtype==='point' && window.GeoMinePointSymbols)
      window.GeoMinePointSymbols.autoApplyLayer(L);
  }catch(e){ console.warn('biblioteca de símbolos pontuais',e); }
  if(!L.labelField&&!Array.isArray(L.labelFields)&&!L.lbl.expr&&L.src&&(L.src.url||L.src.provider))window.GeoMineAutomaticLabels?.apply(L,L.src);
  const destino=Object.hasOwn(o,'treeDestination')?o.treeDestination:destinoNaArvore();
  S.layers.unshift(L);
  placeNewTreeProduct(L,o.sourceLayer,destino);
  S._grupoDeDestino=null;
  S._camadaDeDestino=L;
  /* Produto de um comando (Mesclar, Dissolver, curvas, bacias...): entra na
     fila do desfazer para o Ctrl+Z remover a camada recém-criada. */
  const ativaAntes=S.activeId;
  S.activeId=L.id; drawLayer(L); zApply();
  if(o.undo===true&&typeof gmUndoProduto==='function')try{gmUndoProduto(L,ativaAntes);}catch(_){}
  /* addLayer é o ponto comum de importações, Mesclar e demais produtos
     vetoriais. Vários chamadores atualizavam o mapa, mas esqueciam a aba
     CAMADAS. Agenda uma reconstrução curta e agrupada: assim toda camada
     derivada aparece automaticamente, sem redesenhar a árvore centenas de
     vezes em lotes assíncronos (p.ex. inundação por muitas cotas). */
  if(!S._layerTreeRefreshQueued){
    S._layerTreeRefreshQueued=true;
    const atualizaArvore=()=>{
      /* Um chamador que já executou refreshUI no mesmo ciclo cancelou esta
         pendência; não redesenha a árvore uma segunda vez. */
      if(!S._layerTreeRefreshQueued)return;
      S._layerTreeRefreshQueued=false;
      S._layerTreeRefreshTimer=null;
      try{if(typeof refreshUI==='function')refreshUI();}
      catch(e){console.warn('atualização automática da árvore de camadas:',e);}
    };
    /* 80 ms continua imperceptível numa criação isolada e limita lotes longos
       a no máximo 12 atualizações por segundo, importante em tablets. */
    S._layerTreeRefreshTimer=setTimeout(atualizaArvore,80);
  }
  toast(`${L.name}: ${L.features.length} feições · ${CRS_LABELS[L.crs]||L.crs}`);
  // Vetores permanecem dentro do .ccmgis. A pasta de trabalho é a base
  // externa apenas dos rasters em resolução plena. A camada precisa ser
  // devolvida mesmo quando nasce vazia (caso dos comandos de desenho).
  return L;
}
function activeLayer(){ return S.layers.find(l=>l.id===S.activeId); }
/* Área de transferência de estilo entre camadas. Copia a simbologia inteira
   (inclusive classes/categorias, hachuras e símbolos de ponto) e os rótulos,
   com classificação por código no módulo StyleTransfer. O fallback legado
   abaixo copia apenas aparência; geometria, filtro e visibilidade permanecem. */
function layerStyleCopy(L){
  if(window.GeoMineStyleTransfer)return GeoMineStyleTransfer.copy(L);
  if(!L||!L.sym)return false;
  S._layerStyleClipboard={
    sourceId:L.id,sourceName:L.name,gtype:L.gtype,
    sym:JSON.parse(JSON.stringify(L.sym)),
    color:L.color,weight:L.weight,fill:L.fill,
    labelField:L.labelField||'',labelFields:Array.isArray(L.labelFields)?L.labelFields.slice():null,
    lbl:JSON.parse(JSON.stringify(L.lbl||defaultLabelCfg()))
  };
  toast('Estilo copiado de "'+L.name+'"');
  try{propRefresh();}catch(e){}
  return true;
}
function layerStylePaste(L){
  if(window.GeoMineStyleTransfer)return GeoMineStyleTransfer.paste(L);
  const c=S._layerStyleClipboard;
  if(!L||!c){toast('Copie primeiro o estilo de uma camada');return false;}
  if(c.gtype!==L.gtype){
    toast('O estilo é de '+c.gtype+' e não pode ser aplicado a uma camada '+L.gtype);
    return false;
  }
  L.sym=JSON.parse(JSON.stringify(c.sym));
  L.color=c.color;L.weight=c.weight;L.fill=c.fill;
  const campos=new Set((L.fields||[]).map(f=>typeof f==='string'?f:f&&f.name).filter(Boolean));
  const classField=L.sym&&L.sym.field;
  const labelOk=!c.labelField||campos.has(c.labelField);
  L.labelField=labelOk?c.labelField:'';
  /* Ao colar estilo em outra camada, só entram os campos que ela realmente
     tem (mais os virtuais de geometria) — o resto é descartado em silêncio. */
  L.labelFields=Array.isArray(c.labelFields)
    ? c.labelFields.filter(n=>n.charAt(0)==='$'||campos.has(n)) : null;
  if(L.labelFields && !L.labelFields.length) L.labelFields=null;
  if(L.labelFields && !L.labelField) L.labelField=L.labelFields[0];
  L.lbl=JSON.parse(JSON.stringify(c.lbl||defaultLabelCfg()));
  if(L.gtype==='point')L.lbl.unique=false;
  drawLayer(L);refreshUI();
  try{layoutSeVisivel();}catch(e){}
  if(classField&&!campos.has(classField))
    toast('Estilo colado; o campo de classificação "'+classField+'" não existe nesta camada');
  else toast('Estilo de "'+c.sourceName+'" colado em "'+L.name+'"');
  return true;
}
/* Fonte vetorial de qualquer processamento. A seleção explícita no painel
   manda sempre; uma seleção antiga de feição nunca pode redirecionar o
   comando silenciosamente para outra camada. */
function processingLayer(){
  const A=activeLayer();
  if(A)return A;
  if(S.selRaster)return null;
  if(window.ED&&ED.sel&&ED.sel.L)return ED.sel.L;
  return (S.selFeat&&S.selFeat.layer)||null;
}

/* ---------- Rampa de cores ---------- */
const RAMPS={
  amber:['#fff3c4','#fee391','#fec44f','#fe9929','#ec7014','#cc4c02','#8c2d04'],
  viridis:['#440154','#3b528b','#21918c','#5ec962','#fde725'],
  blues:['#deebf7','#9ecae1','#6baed6','#3182bd','#08519c'],
  spectral:['#d53e4f','#fc8d59','#fee08b','#e6f598','#99d594','#3288bd'],
  earth:['#f6e8c3','#dfc27d','#bf812d','#8c510a','#543005'],
};
/* CORES ALEATÓRIAS — para categorias (litologia, nome, tipo), onde uma rampa
   contínua confunde: dois valores vizinhos saem quase da mesma cor. Aqui as
   matizes são espalhadas pelo ÂNGULO DE OURO (137,508°) a partir de um começo
   sorteado, e saturação/claridade alternam em três faixas: nenhum par fica
   parecido, mesmo com 20+ classes, e cada clique em "Gerar / regerar" traz um
   conjunto novo. Nada de aleatório puro (que produz cores repetidas e ilegíveis). */
function coresAleatorias(n){
  const out=[]; let m=Math.random()*360;
  const S=[62,74,52], L=[52,42,62];
  for(let i=0;i<n;i++){
    m=(m+137.508)%360;
    out.push(hslParaHex(m, S[i%3], L[i%3]));
  }
  return out;
}
function hslParaHex(hh,ss,ll){
  const s=ss/100, l=ll/100;
  const c=(1-Math.abs(2*l-1))*s, x=c*(1-Math.abs(((hh/60)%2)-1)), m0=l-c/2;
  let r=0,g=0,b=0;
  if(hh<60){r=c;g=x;} else if(hh<120){r=x;g=c;} else if(hh<180){g=c;b=x;}
  else if(hh<240){g=x;b=c;} else if(hh<300){r=x;b=c;} else {r=c;b=x;}
  const q=v=>Math.round((v+m0)*255).toString(16).padStart(2,'0');
  return '#'+q(r)+q(g)+q(b);
}
function rampColors(name,n){
  if(name==='aleatorio') return coresAleatorias(n);
  const base=RAMPS[name]||RAMPS.amber; const out=[];
  for(let i=0;i<n;i++){ const t=n===1?0:i/(n-1); const x=t*(base.length-1); const a=Math.floor(x), b=Math.min(a+1,base.length-1);
    out.push(lerpHex(base[a],base[b],x-a)); } return out; }
function lerpHex(c1,c2,t){ const p=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
  const a=p(c1),b=p(c2); const m=a.map((v,i)=>Math.round(v+(b[i]-v)*t));
  return '#'+m.map(v=>v.toString(16).padStart(2,'0')).join(''); }

/* ---------- Estilo por feição (respeita classificação) ---------- */
function classificationFields(L,mode){
  if(mode==='grad')return (L.fields||[]).filter(f=>['N','F'].includes(f?.type)).map(f=>f.name);
  const names=new Set(attrFilterFields(L));
  for(const f of (L.features||[]).slice(0,100))for(const name of Object.keys(f?.props||{}))names.add(name);
  return [...names];
}
function syncClassRamp(id,s){
  const select=document.getElementById(id),option=select.querySelector('option[value="layer"]');
  option.hidden=option.disabled=s.mode!=='cat';
  select.value=s.ramp==='layer'&&s.mode!=='cat'?'amber':s.ramp||'amber';
}
function classFilterActive(L){
  return !!((L.attrFilter?.field&&L.attrFilter.enabled!==false)||L.attrFilterRules?.some(r=>r?.field&&r.enabled!==false));
}
function classFilterKey(L){
  if(!classFilterActive(L))return '';
  const q=L.attrFilter||{},table=L.attrFilterRules?.length&&!q.rules?.length;
  const rules=table?L.attrFilterRules:[q,...(q.rules||[])];
  const join=String(table?L.attrFilterLogic||'and':q.join||'and').toLowerCase();
  return JSON.stringify([rules.length>1?join:'and',
    rules.map(r=>[r.field,r.op||'eq',r.value??'',r.value2??'',!!r.caseSensitive,r.enabled!==false])]);
}
function restoreGraduationScope(L){
  const s=L?.sym,scope=s?.filteredGraduation;
  if(!scope)return;
  if(scope.field===s.field&&scope.filter===classFilterKey(L)&&s.mode==='grad')return;
  if(scope.field===s.field)s.classes=scope.all;
  delete s.filteredGraduation;
}
function filteredClassRows(L){
  const s=L.sym,classes=(s.mode==='cat'?s.cats:s.mode==='grad'?s.classes:null)||[];
  const rows=classes.map((c,i)=>({c,i,count:c.count}));
  if(!rows.length||!classFilterActive(L))return rows;
  const indices=new Map();
  for(const row of rows){
    row.count=0;
    if(s.mode==='cat'&&!indices.has(String(row.c.value)))indices.set(String(row.c.value),row.i);
  }
  for(const f of L.features||[]){
    if(!f?.geom||!attrFilterMatch(L,f))continue;
    const raw=f.props?.[s.field];
    const i=s.mode==='cat'?indices.get(String(raw)):classes.findIndex(c=>+raw>=c.min&&+raw<=c.max);
    if(i>=0)rows[i].count++;
  }
  return rows.filter(row=>row.count>0);
}
function classBrushScope(L){
  return classFilterActive(L)?{predicate:f=>f?.geom&&attrFilterMatch(L,f)}:undefined;
}
function classEditorState(L,rows){
  if(!classFilterActive(L))return '';
  return JSON.stringify(rows.map(({c,i,count})=>[i,c.value,c.min,c.max,count,c.vis!==false]));
}
function classOf(L,f){
  const s=L.sym;
  if(s.mode==='grad' && s.field && s.classes.length){
    const v=+f.props[s.field];
    return s.classes.find(c=>v>=c.min && v<=c.max)||null;
  }
  if(s.mode==='cat' && s.field && s.cats.length){
    const v=String(f.props[s.field]);
    return s.cats.find(c=>String(c.value)===v)||null;
  }
  return null;
}
/* Filtro de atributos da camada. É apenas visual/operacional: as feições
   originais continuam intactas e reaparecem integralmente ao limpar. */
function attrFilterNumber(v){
  if(typeof v==='number')return Number.isFinite(v)?v:NaN;
  const s=String(v??'').trim();if(!s)return NaN;
  return Number(s.includes(',')&&!s.includes('.')?s.replace(',','.'):s);
}
function attrFilterMatch(L,f){
  const q=L&&L.attrFilter;if(!q||q.enabled===false||!q.field)return true;
  const raw=f&&f.props?f.props[q.field]:null,s=String(raw??''),val=String(q.value??''),op=q.op||'eq';
  const a=q.caseSensitive?s:s.toLocaleLowerCase('pt-BR'),b=q.caseSensitive?val:val.toLocaleLowerCase('pt-BR');
  const fd=(L.fields||[]).find(x=>(typeof x==='string'?x:x&&x.name)===q.field),numeric=typeof raw==='number'||(fd&&['N','F'].includes(fd.type));
  const nr=attrFilterNumber(raw),nv=attrFilterNumber(val);
  if(op==='empty')return raw==null||s.trim()==='';
  if(op==='notempty')return raw!=null&&s.trim()!=='';
  if(op==='eq')return numeric&&Number.isFinite(nr)&&Number.isFinite(nv)?nr===nv:a===b;
  if(op==='neq')return numeric&&Number.isFinite(nr)&&Number.isFinite(nv)?nr!==nv:a!==b;
  if(op==='contains')return a.includes(b);
  if(op==='notcontains')return !a.includes(b);
  if(op==='starts')return a.startsWith(b);
  if(op==='ends')return a.endsWith(b);
  if(op==='in'){
    const set=new Set(val.split(/[;,|]/).map(x=>(q.caseSensitive?x:x.toLocaleLowerCase('pt-BR')).trim()).filter(Boolean));
    return set.has(a.trim());
  }
  const n=nr,v=nv,v2=attrFilterNumber(q.value2);
  if(!Number.isFinite(n)||!Number.isFinite(v))return false;
  if(op==='gt')return n>v;if(op==='gte')return n>=v;if(op==='lt')return n<v;if(op==='lte')return n<=v;
  if(op==='between')return Number.isFinite(v2)&&n>=Math.min(v,v2)&&n<=Math.max(v,v2);
  return true;
}
function featureVisible(L,f){ const c=classOf(L,f); return !(c && c.vis===false) && attrFilterMatch(L,f); }
function attrFilterCount(L){let n=0;(L.features||[]).forEach(f=>{if(f&&f.geom&&attrFilterMatch(L,f))n++;});return n;}
function rgbPointStyle(L,f,style){
  const p=f.props;
  if(!p||p.R==null||p.G==null||p.B==null||L._pintaRGB===false)return style;
  const rgb=`rgb(${p.R|0},${p.G|0},${p.B|0})`,manual=L.sym?.rgbStyleKeys||{},local=f._featureStyle?.style||{};
  const out={...style};
  for(const key of ['color','stroke','weight']){
    if(!manual[key]&&local[key]==null)out[key]=key==='weight'?0.4:rgb;
  }
  return out;
}
function featureStyle(L,f){
  const base=baseFeatureStyle(L,f);
  const style=window.GeoMineFeatureStyleBrush?.effective(L,f,base)||base;
  if(window.CCMGISCava2?.isTerrainContact?.(L,f))style.contactHalo=CCMGISCava2.terrainContactStyle.halo;
  if(window.GeoMineDimensions?.isFeature(L,f))style.arrowEnd='none';
  if(polygonOpacityInSymbol(L))style.absoluteFillOpacity=true;
  return style;
}
/* Rendering and picking must agree: transparent interiors never mask a
   feature below. Visible hatch patterns still count as painted interiors. */
function polygonFillVisible(st){
  return st.hatch!=='none'&&(+st.fill>0||!!(!st.absoluteFillOpacity&&st.hatch&&st.hatch!=='solid'&&PATTERN_TPL[st.hatch]));
}
function baseFeatureStyle(L,f){
  const s=L.sym,weight=layerStrokeWeight(L);
  const mix=(c)=>({color:c.color, stroke:c.stroke||c.color, hatch:c.hatch??s.hatch,
    hatchScale:c.hatchScale??s.hatchScale??1,
    hatchWeight:c.hatchWeight??s.hatchWeight??1,hatchAngle:c.hatchAngle??s.hatchAngle??0,
    weight:c.weight??weight, fill:c.fill??s.fill, dash:c.dash??s.dash,
    arrowEnd:c.arrowEnd??s.arrowEnd??'none',arrowSize:c.arrowSize??s.arrowSize??3});
  /* Numa superfície final de bacia, o contorno é apenas o limite único de
     recorte. Preenchê-lo novamente sobre pista/taludes/caixa escurece tudo e
     dá a impressão de superfícies sobrepostas. */
  if(L.tinSurface && /^(Contorno fundido|Limite externo)$/i.test(String((f.props||{}).TIPO||'')))
    return {color:s.color,stroke:s.stroke,hatch:'none',weight:Math.max(2,+s.weight||2),fill:0,dash:s.dash};
  if(s.mode==='grad'||s.mode==='cat'){
    const c=classOf(L,f);
    if(c) return mix(c);
    if((s.mode==='grad'&&s.classes.length)||(s.mode==='cat'&&s.cats.length))
      return {color:'#666',stroke:'#666',hatch:'none',weight,fill:s.fill,dash:s.dash,arrowEnd:s.arrowEnd??'none',arrowSize:s.arrowSize??3,...s.unclassifiedStyle};
  }
  return {color:s.color,stroke:s.stroke,hatch:s.hatch,hatchScale:s.hatchScale??1,hatchWeight:s.hatchWeight??1,hatchAngle:s.hatchAngle??0,weight,fill:s.fill,dash:s.dash,arrowEnd:s.arrowEnd??'none',arrowSize:s.arrowSize??3};
}
/* ---------- Biblioteca de padrões (básicos + litologias geológicas) ---------- */
const SVGNS='http://www.w3.org/2000/svg';
const PATTERN_TPL={
  // básicos
  fdiagonal:{w:6,h:6,b:c=>`<path d="M0,6 L6,0" stroke="${c}" stroke-width="1" fill="none"/>`},
  bdiagonal:{w:6,h:6,b:c=>`<path d="M0,0 L6,6" stroke="${c}" stroke-width="1" fill="none"/>`},
  cross:{w:6,h:6,b:c=>`<path d="M0,6 L6,0 M0,0 L6,6" stroke="${c}" stroke-width="0.8" fill="none"/>`},
  horizontal:{w:6,h:6,b:c=>`<path d="M0,3 H6" stroke="${c}" stroke-width="1"/>`},
  vertical:{w:6,h:6,b:c=>`<path d="M3,0 V6" stroke="${c}" stroke-width="1"/>`},
  dots:{w:5,h:5,b:c=>`<circle cx="2.5" cy="2.5" r="1" fill="${c}"/>`},
  // litologias (convenção de mapa geológico)
  // — Sedimentares —
  geo_calcario:{w:16,h:10,b:c=>`<path d="M0,0 H16 M0,5 H16 M8,0 V5 M0,5 V10 M16,5 V10" stroke="${c}" stroke-width="0.9" fill="none"/>`},
  geo_dolomito:{w:16,h:10,b:c=>`<path d="M0,0 H16 M0,5 H16 M8,0 L10.5,5 M0,5 L2.5,10" stroke="${c}" stroke-width="0.9" fill="none"/>`},
  geo_marga:{w:16,h:10,b:c=>`<path d="M0,0 H16 M0,5 H16 M8,0 V5 M0,5 V10 M16,5 V10" stroke="${c}" stroke-width="0.8" fill="none"/><circle cx="4" cy="2.5" r="0.6" fill="${c}"/><circle cx="12" cy="7.5" r="0.6" fill="${c}"/>`},
  geo_arenito:{w:12,h:12,b:c=>`<circle cx="2" cy="2.5" r="0.65" fill="${c}"/><circle cx="7" cy="4" r="0.65" fill="${c}"/><circle cx="11" cy="1.5" r="0.65" fill="${c}"/><circle cx="4" cy="8" r="0.65" fill="${c}"/><circle cx="9.5" cy="9.5" r="0.65" fill="${c}"/><circle cx="1" cy="11" r="0.65" fill="${c}"/>`},
  geo_siltito:{w:14,h:10,b:c=>`<path d="M0,2.5 H4.5 M8.5,2.5 H14 M2,7.5 H6.5 M10.5,7.5 H14" stroke="${c}" stroke-width="0.9"/><circle cx="6.5" cy="2.5" r="0.55" fill="${c}"/><circle cx="8.5" cy="7.5" r="0.55" fill="${c}"/>`},
  geo_argilito:{w:12,h:8,b:c=>`<path d="M0,2 H5 M7,2 H12 M0,6 H3 M5,6 H10" stroke="${c}" stroke-width="0.9"/>`},
  geo_folhelho:{w:12,h:8,b:c=>`<path d="M0,2 H12 M0,6 H7 M9,6 H12" stroke="${c}" stroke-width="0.7"/>`},
  geo_conglomerado:{w:18,h:13,b:c=>`<ellipse cx="4.5" cy="4" rx="2.6" ry="1.8" fill="none" stroke="${c}" stroke-width="0.8"/><ellipse cx="13" cy="9.5" rx="2.2" ry="1.5" fill="none" stroke="${c}" stroke-width="0.8"/><circle cx="12" cy="3" r="0.7" fill="${c}"/><circle cx="6" cy="10" r="0.7" fill="${c}"/><circle cx="16.5" cy="5" r="0.6" fill="${c}"/>`},
  geo_brecha:{w:16,h:12,b:c=>`<path d="M2,3 l3,-1.6 l1.1,3 z M10,7.5 l3.4,-1.1 l0.5,3 z M12.5,2 l2.4,1 l-1.6,1.9 z" stroke="${c}" stroke-width="0.7" fill="none"/><circle cx="6.5" cy="9" r="0.55" fill="${c}"/>`},
  geo_carvao:{w:10,h:6,b:c=>`<path d="M0,1.4 H10 M0,4.4 H10" stroke="${c}" stroke-width="1.7"/>`},
  geo_evaporito:{w:12,h:10,b:c=>`<path d="M1,8 l3,-3 M7,4 l3,-3" stroke="${c}" stroke-width="0.8"/><circle cx="4.5" cy="2.2" r="0.55" fill="${c}"/><circle cx="9.5" cy="8" r="0.55" fill="${c}"/>`},
  // — Metamórficas —
  geo_quartzito:{w:16,h:10,b:c=>`<path d="M0,0 H16 M0,5 H16 M8,0 V5 M0,5 V10 M16,5 V10" stroke="${c}" stroke-width="0.8" fill="none"/><path d="M2,1.2 L6,3.8 M10,6.2 L14,8.8" stroke="${c}" stroke-width="0.6"/>`},
  geo_marmore:{w:16,h:10,b:c=>`<path d="M0,0 H16 M0,5 H16 M8,0 V5 M0,5 V10 M16,5 V10" stroke="${c}" stroke-width="0.8" fill="none"/><path d="M2,4 l3,-3 M10,9 l3,-3" stroke="${c}" stroke-width="0.6"/>`},
  geo_ardosia:{w:8,h:8,b:c=>`<path d="M0,8 L3,0 M4,8 L7,0" stroke="${c}" stroke-width="0.6" fill="none"/>`},
  geo_filito:{w:14,h:8,b:c=>`<path d="M0,2 q3.5,-1.6 7,0 t7,0 M0,5.5 q3.5,-1.6 7,0 t7,0" stroke="${c}" stroke-width="0.55" fill="none"/>`},
  geo_xisto:{w:14,h:10,b:c=>`<path d="M1,3 l4,-1 M8,2.4 l4,-1 M3,7 l4,-1 M10,6.4 l4,-1" stroke="${c}" stroke-width="0.8" fill="none"/>`},
  geo_gnaisse:{w:16,h:10,b:c=>`<path d="M0,3 q4,-2.6 8,0 t8,0 M0,8 q4,-2.6 8,0 t8,0" stroke="${c}" stroke-width="0.8" fill="none"/>`},
  // — Ígneas —
  geo_granito:{w:14,h:14,b:c=>`<path d="M3,2 v3 M1.5,3.5 h3 M10,8 v3 M8.5,9.5 h3 M11,2.5 l2,1 M3.5,11 l2,1" stroke="${c}" stroke-width="0.8" fill="none"/>`},
  geo_riolito:{w:14,h:12,b:c=>`<path d="M2,3 l1.3,1.9 l1.3,-1.9 M8.5,8 l1.3,1.9 l1.3,-1.9" stroke="${c}" stroke-width="0.8" fill="none"/><circle cx="10" cy="3" r="0.6" fill="${c}"/><circle cx="4" cy="9" r="0.6" fill="${c}"/>`},
  geo_diabasio:{w:14,h:12,b:c=>`<path d="M2,2 l2.5,1 M9,3.5 l-1,2.4 M4,8 l2.5,-1 M11,8.5 l1.5,2" stroke="${c}" stroke-width="0.9" fill="none"/>`},
  geo_basalto:{w:14,h:12,b:c=>`<path d="M2,3 l2,3 l2,-3 M8,8 l2,3 l2,-3" stroke="${c}" stroke-width="0.9" fill="none"/>`},
// FGDC-STD-013-2006, padrões 721, 732 e 733. Geometria da edição SVG, ajustada à escala da biblioteca.
// https://github.com/davenquinn/geologic-patterns/tree/7fdb820b024395f140bd6edb60c99f6001458364/assets/svg
  geo_ignea:{w:32,h:31.977,b:c=>`<path d="M3.43 1.29H4.54M3.97 0.7V1.89M3.43 6.6H4.54M3.97 6.01V7.2M8.76 6.6H9.88M9.31 6.01V7.2M14.09 6.6H15.21M14.64 6.01V7.2M14.09 1.32H15.21M14.64 0.72V1.91M8.77 1.32H9.89M9.32 0.72V1.91M11.43 3.98H12.55M11.98 3.38V4.57M0.79 3.95H1.91M1.34 3.35V4.54M6.12 3.95H7.23M6.66 3.35V4.54M3.43 11.93H4.54M3.97 11.33V12.52M14.09 11.95H15.21M14.64 11.35V12.55M8.77 11.95H9.89M9.32 11.35V12.55M11.43 14.61H12.55M11.98 14.01V15.21M0.79 14.58H1.91M1.34 13.99V15.18M0.79 9.29H1.91M1.34 8.7V9.89M6.11 9.29H7.23M6.66 8.7V9.89M11.45 9.29H12.57M12 8.7V9.89M6.12 14.58H7.23M6.66 13.99V15.18M19.44 1.29H20.55M19.98 0.7V1.89M19.44 6.6H20.55M19.98 6.01V7.2M24.78 6.6H25.89M25.32 6.01V7.2M30.1 6.6H31.22M30.65 6.01V7.2M30.1 1.32H31.22M30.65 0.72V1.91M24.78 1.32H25.9M25.33 0.72V1.91M27.44 3.98H28.56M27.99 3.38V4.57M16.8 3.95H17.92M17.35 3.35V4.54M22.13 3.95H23.25M22.67 3.35V4.54M19.44 11.93H20.55M19.98 11.33V12.52M30.1 11.95H31.22M30.65 11.35V12.55M24.78 11.95H25.9M25.33 11.35V12.55M27.44 14.61H28.56M27.99 14.01V15.21M16.8 14.58H17.92M17.35 13.99V15.18M16.8 9.29H17.92M17.35 8.7V9.89M22.13 9.29H23.24M22.67 8.7V9.89M27.46 9.29H28.58M28.01 8.7V9.89M22.13 14.58H23.25M22.67 13.99V15.18M3.43 17.28H4.54M3.97 16.68V17.88M3.43 22.59H4.54M3.97 22V23.19M8.76 22.59H9.88M9.31 22V23.19M14.09 22.59H15.21M14.64 22V23.19M14.09 17.3H15.21M14.64 16.71V17.9M8.77 17.3H9.89M9.32 16.71V17.9M11.43 19.96H12.55M11.98 19.37V20.56M0.79 19.94H1.91M1.34 19.34V20.53M6.12 19.94H7.23M6.66 19.34V20.53M3.43 27.91H4.54M3.97 27.32V28.51M14.09 27.94H15.21M14.64 27.34V28.53M8.77 27.94H9.89M9.32 27.34V28.53M11.43 30.6H12.55M11.98 30V31.19M0.79 30.57H1.91M1.34 29.97V31.17M0.79 25.28H1.91M1.34 24.69V25.88M6.11 25.28H7.23M6.66 24.69V25.88M11.45 25.28H12.57M12 24.69V25.88M6.12 30.57H7.23M6.66 29.97V31.17M19.44 17.28H20.55M19.98 16.68V17.88M19.44 22.59H20.55M19.98 22V23.19M24.78 22.59H25.89M25.32 22V23.19M30.1 22.59H31.22M30.65 22V23.19M30.1 17.3H31.22M30.65 16.71V17.9M24.78 17.3H25.9M25.33 16.71V17.9M27.44 19.96H28.56M27.99 19.37V20.56M16.8 19.94H17.92M17.35 19.34V20.53M22.13 19.94H23.25M22.67 19.34V20.53M19.44 27.91H20.55M19.98 27.32V28.51M30.1 27.94H31.22M30.65 27.34V28.53M24.78 27.94H25.9M25.33 27.34V28.53M27.44 30.6H28.56M27.99 30V31.19M16.8 30.57H17.92M17.35 29.97V31.17M16.8 25.28H17.92M17.35 24.69V25.88M22.13 25.28H23.24M22.67 24.69V25.88M27.46 25.28H28.58M28.01 24.69V25.88M22.13 30.57H23.25M22.67 29.97V31.17" stroke="${c}" stroke-width="0.65" fill="none"/>`},
  geo_quartzo:{w:32,h:32.000,b:c=>`<path d="M1.49 2.13C2.01 2.43 2.46 2.35 2.98 1.91C3.5 1.46 3.65 1.46 4.32 1.61C4.99 1.76 5.07 1.68 5.74 1.24C6.41 0.79 6.48 0.49 6.78 0.64M10.73 0.97C9.99 1.49 9.84 1.27 10.06 1.94C10.29 2.61 10.29 2.46 9.84 2.83C9.39 3.2 9.09 3.28 9.24 3.88C9.39 4.47 9.17 4.55 8.87 4.84M1.12 5.13C1.49 4.91 2.09 4.69 2.53 5.06C2.98 5.43 3.84 6.11 4.06 5.44C4.28 4.77 5.07 5.15 5.59 5.45M12.6 1.34C12.52 2.09 12.67 2.53 13.19 2.61C13.71 2.68 13.71 2.46 13.79 2.98C13.86 3.5 13.86 3.65 14.46 3.65C15.06 3.65 15.35 3.65 15.43 4.17C15.5 4.7 15.8 4.99 16.4 4.99M7.5 9.62C7.59 10.37 7.83 10.77 8.36 10.73C8.88 10.7 8.83 10.48 9.02 10.97C9.2 11.47 9.24 11.61 9.82 11.48C10.4 11.36 10.69 11.29 10.88 11.79M10.96 4.77C10.96 5.59 11.11 5.81 11.4 6.11C11.7 6.41 11.93 6.48 11.55 6.93C11.18 7.38 11.25 7.38 11.78 7.9C12.3 8.42 12.07 8.79 11.55 9.47C11.03 10.14 10.96 10.21 11.11 10.51M7.04 6.82C6.56 6.97 6.22 7.08 6.3 7.45C6.37 7.83 6.37 8.16 5.78 8.27C5.18 8.38 5.22 8.42 5.22 8.98C5.22 9.54 5.18 9.73 4.84 9.95C4.51 10.17 4.58 10.25 4.55 10.4M1.08 8.05C1.23 8.5 1.27 8.57 1.42 8.83C1.56 9.09 1.53 9.32 1.34 9.5C1.15 9.69 0.89 9.84 1.19 10.32C1.49 10.81 1.53 11.18 1.3 11.44C1.08 11.7 0.97 11.93 1.19 12.3M6.07 13.45C6.37 13.34 6.49 13.12 6.93 13.49C7.38 13.86 7.3 13.68 7.86 13.6C8.42 13.53 8.39 13.53 8.72 13.79C9.06 14.05 9.62 14.2 10.44 13.42M6.78 15.58C7.53 15.69 7.94 15.65 8.01 16.1C8.09 16.55 8.01 16.58 8.42 16.7C8.83 16.81 9.09 16.96 8.79 17.59C8.5 18.22 8.5 18.22 8.57 18.41M2.83 16.66C3.24 16.88 3.24 16.62 3.54 17.11C3.84 17.59 3.88 17.48 4.25 17.67C4.62 17.85 4.51 18.04 4.55 18.48C4.58 18.93 4.62 19.19 5.18 19.19C5.74 19.19 6.04 19.53 6.15 19.83M10.43 16.36C10.66 16.1 10.84 16.03 11.11 15.65C11.37 15.28 11.66 15.2 12.22 15.35C12.78 15.5 12.75 15.43 13.04 15.06C13.34 14.68 13.68 14.57 13.9 14.61M4.44 13.16C3.99 13.16 3.54 13.19 3.47 13.53C3.39 13.86 3.09 14.16 2.65 14.05C2.2 13.94 1.94 13.9 1.75 14.12C1.57 14.35 1.23 14.42 1.04 14.39M13.86 5.59C14.16 6.07 14.12 6.04 14.35 6.19C14.57 6.34 14.57 6.63 14.53 6.86C14.5 7.08 14.35 7.23 14.79 7.45C15.24 7.68 15.43 8.09 15.06 8.42C14.68 8.76 14.57 8.91 14.57 9.13M16.62 9.58C16.81 9.24 16.96 8.98 17.18 8.91C17.4 8.83 17.59 8.76 17.7 8.35C17.81 7.94 17.59 7.68 18 7.71C18.41 7.75 18.37 7.83 18.52 7.38C18.67 6.93 19.01 6.6 19.42 6.82M18.19 11.48C17.96 11.48 17.85 11.44 17.55 11.66C17.25 11.89 16.88 11.85 16.58 11.59C16.29 11.33 16.25 11.22 15.99 11.48C15.73 11.74 15.5 12 15.02 11.55C14.53 11.11 14.2 11.14 14.01 11.25M14.46 13.19C15.06 13.49 15.17 13.49 15.24 13.86C15.32 14.24 15.35 14.35 15.95 14.46C16.55 14.57 16.99 15.02 16.92 15.47C16.84 15.91 16.81 16.17 17.48 16.21C18.15 16.25 18.34 16.17 18.41 16.51M13.45 17.29C12.82 17.14 12.3 17.07 12.22 17.59C12.15 18.11 11.89 18.48 11.48 18.63C11.07 18.78 11.03 18.71 10.92 19.16C10.81 19.6 10.4 20.09 9.91 20.16M0.97 18.19C1.01 18.6 0.89 18.71 1.34 19.01C1.79 19.3 1.83 19.64 1.64 20.12C1.45 20.61 1.38 20.61 1.71 20.98C2.05 21.35 1.98 21.69 1.71 22.14M0.78 25.9C0.89 25.53 0.89 25.34 1.27 25.34C1.64 25.34 1.98 25.12 2.05 24.71C2.12 24.3 2.39 23.81 2.98 24C3.58 24.19 4.14 24.22 4.51 23.59M5.74 21.84C6.22 21.95 6.52 22.29 7.01 22.06C7.49 21.84 7.6 21.73 7.9 22.06C8.2 22.4 9.06 22.73 9.39 22.43C9.73 22.14 10.14 22.1 10.36 22.17M8.68 24C9.17 24 9.13 23.85 9.32 24.15C9.5 24.45 9.54 24.56 9.99 24.56C10.43 24.56 10.47 24.41 10.73 24.82C10.99 25.23 11.14 25.42 11.66 25.42C12.19 25.42 12.26 25.45 12.41 25.71C12.56 25.98 12.74 26.01 13.04 25.98M15.99 20.42C15.61 20.24 15.47 20.12 15.2 20.2C14.94 20.27 14.57 20.31 14.27 20.05C13.98 19.79 13.83 19.75 13.42 20.12C13.01 20.5 12.93 20.53 12.48 20.5C12.04 20.46 11.96 20.53 11.93 20.79M14.35 24.15C14.61 23.89 14.83 23.63 14.72 23.22C14.61 22.81 14.87 22.1 15.32 22.1C15.76 22.1 16.06 21.95 16.47 21.5C16.88 21.06 17.14 20.98 17.48 21.02M6.28 28.22C6.1 27.64 6.02 27.27 5.68 27.27C5.33 27.26 4.83 27.01 4.71 26.57C4.58 26.14 4.34 25.91 4.06 25.75M16.4 26.42C16.77 26.57 16.99 26.68 17.4 26.35C17.81 26.01 18 25.98 18.34 26.09C18.67 26.2 19.16 26.01 19.27 25.57C19.38 25.12 19.75 24.86 19.94 24.82M19.3 18.45C19.64 19.01 19.71 19.01 20.12 19.04C20.53 19.08 20.65 19.08 20.83 19.45C21.02 19.83 21.24 19.94 21.91 19.79C22.58 19.64 22.73 19.86 22.81 20.12M20.79 21.43C21.21 21.65 21.32 21.8 21.13 22.14C20.94 22.47 21.09 22.99 21.32 23.26C21.54 23.52 21.65 23.7 21.5 24.11C21.35 24.52 21.65 25.12 21.95 25.31M26.24 18.67C25.94 18.93 25.86 19.01 25.97 19.53C26.09 20.05 26.2 20.35 25.71 20.5C25.23 20.65 24.6 20.8 24.41 21.13C24.22 21.47 23.89 21.54 23.59 21.5M18.97 12.63C19.19 12.75 19.15 12.56 19.38 13.08C19.6 13.6 19.53 13.3 19.94 13.49C20.35 13.68 20.53 14.31 20.24 14.72C19.94 15.13 19.86 15.5 20.16 15.76C20.46 16.03 20.46 16.25 20.42 16.51M22.96 17.78C23.18 17.52 23.07 17.33 23.4 17.29C23.74 17.26 24 17.22 24.22 16.99C24.45 16.77 24.48 16.62 24.86 16.73C25.23 16.84 25.15 16.88 25.57 16.7C25.98 16.51 25.98 16.55 26.31 16.66C26.65 16.77 26.65 16.77 27.13 16.66C27.62 16.55 27.76 16.55 27.95 16.62M27.58 21.88C27.24 22.1 27.32 22.06 27.13 22.44C26.94 22.81 26.94 22.85 26.61 22.96C26.27 23.07 26.05 23.14 26.09 23.55C26.12 23.96 26.24 24.37 25.57 24.6C24.89 24.82 24.75 24.89 24.63 25.19C24.52 25.49 24.3 25.71 24.22 25.94M29.43 20.27C29.9 20.56 30.05 20.52 29.91 20.99C29.76 21.45 29.99 21.85 30.44 21.81C30.89 21.76 31.63 21.9 31.77 22.25M27.64 24.02C28.03 23.94 27.93 23.95 28.32 24.11C28.71 24.28 28.56 24.35 28.99 24.16C29.42 23.98 29.92 23.94 30.22 24.46C30.53 24.98 31.04 25.23 31.3 25.14M31.7 16.66C31.5 16.83 31.45 16.83 31.05 16.83C30.66 16.83 29.95 17.11 29.94 17.66C29.93 18.21 30.07 18.59 29.43 18.71C28.79 18.83 28.52 18.86 28.4 19.17M25.57 14.24C24.93 13.97 24.78 13.83 24.63 14.12C24.48 14.42 23.85 14.98 23.63 14.68C23.4 14.39 23.4 14.24 23.07 14.27C22.73 14.31 22.51 14.01 22.36 13.71M31.57 14.23C31.06 13.9 31.15 13.97 30.69 14.22C30.24 14.47 29.3 14.37 29.31 13.79C29.31 13.21 29.41 12.8 29.01 12.86C28.62 12.92 28.65 13 28.26 12.71M21.73 6C21.5 6.3 21.35 6.48 21.58 6.78C21.8 7.08 21.88 7.64 21.43 8.09C20.98 8.53 20.72 8.53 20.83 8.94C20.94 9.35 21.02 9.88 20.68 10.14M22.92 9.06C23.11 9.65 23.07 9.76 23.29 9.95C23.52 10.14 23.55 10.4 23.52 10.73C23.48 11.07 23.78 11.44 24.26 11.37C24.75 11.29 24.71 11.07 24.97 11.29C25.23 11.52 25.16 11.52 25.57 11.55C25.98 11.59 26.01 11.66 26.12 11.89M28.43 7.83C27.84 7.94 27.69 7.75 27.54 7.98C27.39 8.2 27.17 8.16 26.98 8.27C26.79 8.39 26.8 8.24 26.65 8.68C26.5 9.13 25.79 9.47 25.53 9.21C25.27 8.94 25.01 8.68 24.78 8.79M31.52 8.88C31.05 9.05 31.03 9.08 30.88 9.35C30.73 9.62 30.69 9.73 30.05 9.65C29.41 9.56 29.13 9.81 29.02 10.37C28.91 10.93 28.71 11.15 28.34 11.27M29.25 4.25C29.85 4.62 29.81 4.47 29.96 4.96C30.11 5.44 30.15 5.81 30.56 6.11C30.97 6.41 31.04 6.49 31.08 6.93M27.8 5.03C27.58 5.52 26.83 5.89 26.5 5.63C26.16 5.37 25.9 5.03 25.42 5.4C24.93 5.78 24.63 5.78 24.19 5.67C23.74 5.55 23.63 5.52 23.48 5.63M25.97 1.01C26.42 1.42 27.02 2.27 26.57 2.46C26.12 2.65 25.94 2.57 25.9 2.94C25.86 3.32 25.64 3.65 25.27 3.95C24.89 4.25 24.82 4.32 24.78 4.51M28.17 0.6C28.84 1.3 28.58 1.04 29.07 1.12C29.55 1.19 29.66 0.89 29.85 1.45C30.04 2.01 29.74 2.31 30.33 2.46C30.93 2.61 31.23 2.72 31.34 3.06M23.59 2.24C23.03 2.05 22.21 1.64 21.95 2.16C21.69 2.68 21.32 3.28 20.87 3.32C20.42 3.35 20.16 3.24 19.9 3.58C19.64 3.91 19.23 4.06 18.86 4.17M15.5 1.38C15.95 0.93 15.84 0.56 16.55 0.9C17.25 1.23 17.22 1.19 17.74 1.01C18.26 0.82 18.3 0.56 18.78 0.97C19.27 1.38 19.27 1.23 19.45 1.27C19.64 1.31 19.9 1.42 19.98 1.75M27.5 26.81C28.06 27.31 28.42 27.51 28.24 27.92C28.06 28.34 27.98 28.33 28.26 28.64C28.54 28.96 28.68 29.23 28.08 29.6C27.49 29.97 27.49 29.97 27.45 30.16M0.56 27.69C1.16 27.99 1.27 27.99 1.34 28.36C1.42 28.73 1.45 28.84 2.05 28.96C2.65 29.07 3.09 29.52 3.02 29.96C2.94 30.41 2.91 30.67 3.58 30.71C4.25 30.74 4.44 30.67 4.51 31.01M25.68 27.58C25.3 27.39 25.15 27.28 24.89 27.35C24.63 27.43 24.26 27.47 23.96 27.2C23.66 26.94 23.52 26.91 23.11 27.28C22.7 27.65 22.62 27.69 22.17 27.65C21.73 27.61 21.65 27.69 21.61 27.95M9.18 31.01C9.25 30.65 9.29 30.31 8.96 30.03C8.64 29.75 8.46 29.02 8.83 28.77C9.2 28.52 9.37 28.23 9.46 27.63C9.55 27.03 9.72 26.82 10.02 26.66M20.16 31.23C20.53 31.38 20.76 31.49 21.17 31.16C21.58 30.82 21.76 30.78 22.1 30.89C22.43 31.01 22.92 30.82 23.03 30.37C23.14 29.92 23.51 29.66 23.7 29.63M31.53 28.43C31.23 28.7 31.16 28.77 31.27 29.29C31.38 29.81 31.49 30.11 31.01 30.26C30.52 30.41 29.89 30.56 29.7 30.89C29.51 31.23 29.18 31.3 28.88 31.27M15.58 27.64C15.8 27.75 15.76 27.56 15.99 28.08C16.21 28.61 16.14 28.31 16.55 28.49C16.96 28.68 17.14 29.31 16.85 29.72C16.55 30.13 16.47 30.51 16.77 30.77C17.07 31.03 17.07 31.25 17.03 31.51M14.5 30.07C13.86 29.81 13.71 29.66 13.57 29.96C13.42 30.26 12.78 30.82 12.56 30.52C12.33 30.22 12.34 30.07 12 30.11C11.66 30.15 11.44 29.85 11.29 29.55" stroke="${c}" stroke-width="0.65" fill="none"/>`},
  geo_minerio:{w:32,h:32.000,b:c=>`<path d="M30.1 32C30.13 31.94 30.16 31.85 30.19 31.78C30.53 30.96 30.93 29.32 31.27 28.23C31.63 27.06 30.64 26.62 29.58 26.07C28.51 25.52 28.26 25.55 27.01 25.19C25.1 24.63 24.77 22.79 23.05 22.46C21.32 22.13 19.45 20.7 19.38 19.63C19.3 18.57 21.21 17.91 22.31 17.73C23.41 17.54 24.33 17.28 23.45 17.17C22.57 17.06 21.98 16.92 20.7 16.48C19.36 16.02 20.5 15.39 16.98 15.02C13.46 14.65 12.77 11.6 13.12 10.76C13.56 9.74 15.03 9.44 16.68 9.3C18.34 9.15 18.38 8.77 20.26 8.44C22.13 8.11 21.94 7.63 20.66 7.71C19.38 7.78 18.86 7.99 14.35 6.06C13.06 5.5 12.53 5.38 11.4 4.94C9.6 4.24 7.36 3.78 7.19 2.79C7.09 2.2 8.07 1.52 11.6 2.01C15.12 2.5 16.59 1.42 19.33 1.22C22.07 1.03 26.57 1.1 27.74 1.13C28.29 1.14 29.61 1.08 30.1 0M20.81 7.71C18.79 7.75 29.25 6.09 29.5 6.39C29.76 6.68 29.39 7.12 28.51 7.3C27.63 7.49 21.54 8.22 20.59 8.37C19.63 8.51 22.42 7.67 20.81 7.71ZM28.68 4.13C27.41 5.11 26.45 4.5 23.25 4.57C20.06 4.65 16.21 4.32 19.03 3.73C21.86 3.14 23.22 3.03 24.9 3.29C26.59 3.55 29.46 3.55 28.68 4.13ZM22.97 17.1C21.41 16.88 26.5 17.36 27.85 17.25C29.21 17.14 29.72 16.99 29.72 17.28C29.72 17.58 28.66 17.83 27.38 17.76C26.09 17.69 23.89 17.36 23.38 17.47C22.86 17.58 23.23 17.14 22.97 17.1ZM21.69 12.4C23.07 13.35 24.11 13.06 25.58 12.48C27.05 11.89 26.72 11.89 27.74 12C28.77 12.11 29.58 11.89 30.46 11.45C31.34 11.01 31.85 10.5 31.16 10.61C30.46 10.72 28.44 11.38 27.56 11.34C26.68 11.3 25.83 11.49 25.03 11.82C24.22 12.15 21.1 12 21.69 12.4ZM1.24 32C-0.92 28.86 4.62 27.34 4.84 27.23C7.68 25.81 7.32 22.71 3.38 22.56C-0.29 22.41 1.39 20.65 5.43 20.21C9.47 19.77 9.1 18.13 8.88 16.51C8.66 14.9 11.08 14.53 5.14 13.21C4.48 13.06 3.3 12.99 2.72 12.18C2.13 11.38 1.54 10.06 3.01 9.76C4.48 9.47 7.56 7.86 5.29 6.53C-0.44 3.18 6.57 1.8 1.24 0M16.99 15.04 6.57 25.47M15.75 14.76 6.49 24.03M28.96 0 27.86 1.1M14.73 14.25 5.76 23.23M27.44 0 26.31 1.13M19.65 7.8 18.51 8.93M13.93 13.52 8.76 18.7M8.76 18.7 7.91 19.55M7.91 19.55 4.69 22.78M25.91 0 24.83 1.09M18.39 7.53 16.59 9.33M13.33 12.6 8.91 17.02M5.77 20.16 3.35 22.58M24.39 0 23.29 1.09M17.21 7.19 14.71 9.69M13.03 11.37 9.1 15.3M4 20.41 2.02 22.39M22.86 0 21.76 1.1M16.11 6.76 8.61 14.27M21.34 0 20.16 1.18M14.99 6.36 7.5 13.85M19.81 0 18.5 1.32M13.91 5.91 6.28 13.55M18.29 0 16.6 1.7M12.84 5.46 5.1 13.21M16.77 0 14.7 2.07M11.69 5.08 3.86 12.92M15.24 0 13.13 2.12M10.58 4.67 2.88 12.38M13.72 0 11.7 2.02M9.47 4.26 6.13 7.6M4.63 9.1 2.26 11.47M12.19 0 10.28 1.91M8.36 3.84 5.51 6.69M10.67 0 8.75 1.92M7.47 3.21 4.57 6.11M9.15 0 3.71 5.44M7.62 0 3.06 4.57M6.1 0 2.92 3.18M4.57 0 3.3 1.28M3.05 0 2.5 0.55M22.61 17.03 21.77 17.88M3.05 0 13.39 10.35M18.18 15.14 21.08 18.04M28.72 25.67 31.27 28.22M4.59 0 7.19 2.61M8.39 3.8 14.35 9.76M21.21 16.62 22.31 17.72M6.13 0 8.09 1.96M10.88 4.75 15.56 9.43M7.67 0 9.5 1.83M13.27 5.6 16.95 9.28M9.17 0 11.1 1.93M15.83 6.66 18.16 8.99M10.72 0 12.79 2.07M18.22 7.5 19.32 8.61M12.18 0 14.24 2.06M19.98 7.8 20.59 8.4M13.72 0 15.6 1.87M15.27 0 16.92 1.65M16.81 0 18.15 1.34M18.28 0 19.49 1.21M19.82 0 20.95 1.14M21.36 0 22.46 1.1M22.9 0 23.96 1.06M24.37 0 25.43 1.06M25.91 0 27.01 1.1M27.45 0 28.5 1.05M28.99 0 29.61 0.62M3.37 1.84 13.11 11.58M16.44 14.9 20.07 18.54M26.49 24.96 30.95 29.42M2.99 2.96 19.41 19.38M22.25 22.22 30.62 30.59M3.04 4.52 4.6 6.08M4.6 6.08 6.14 7.62M6.14 7.62 30.23 31.71M3.52 9.58 7.85 13.91M2.4 10 5.74 13.34M2.29 11.4 3.76 12.87M2.56 20.85 4.36 22.65M1.59 21.42 2.6 22.43M0.89 31.33 1.56 31.99M0.85 31.2 4.79 27.25M28.95 32 30.66 30.33M31.29 28.17 27.43 32M30.99 26.95 25.9 32M30.08 26.34 24.38 32M29.08 25.81 22.86 32M27.93 25.44 21.33 32M26.77 25.08 19.81 32M25.76 24.55 18.28 32M25.02 23.77 16.76 32M24.22 23.05 15.23 32M23.22 22.52 13.71 32M22.05 22.16 12.19 32M21.04 21.66 10.66 32M20.18 20.99 9.14 32M19.49 20.15 7.61 32M21.42 16.69 6.09 32M20.3 16.3 4.56 32M19.48 15.59 3.04 32M1.56 32 18.29 15.25M28.99 32 5.52 8.54M4.58 9.11 27.45 32M9.13 15.2 25.91 32M8.89 16.5 24.37 32M8.97 18.08 22.9 32M8.53 19.14 21.36 32M19.82 32 7.5 19.69M6.31 20 18.28 32M5.02 20.22 16.81 32M3.72 20.46 15.27 32M6.67 24.96 13.73 32M12.19 32 6.25 26.08M5.5 26.79 10.72 32M4.49 27.33 9.18 32M7.67 32 3.43 27.77M2.4 28.28 6.13 32M4.59 32 1.56 28.94M0.91 29.84 3.05 32" stroke="${c}" stroke-width="0.65" fill="none"/>`},
  // Convenção do GeoMine para alternância entre camadas carbonáticas e metapelíticas.
  geo_metacarbonato_pelito:{w:16,h:12,b:c=>`<path d="M0,0H16 M0,5H16 M8,0V5 M0,8q4,-1 8,0t8,0 M0,11q4,-1 8,0t8,0" fill="none" stroke="${c}" stroke-width="0.75"/>`},
  // — Coberturas —
  geo_solo:{w:12,h:10,b:c=>`<path d="M1.5,2 l2.2,0.9 M7.5,3.8 l2.2,-0.9 M3,7.5 l2.2,0.9 M9,8.8 l2,-0.8" stroke="${c}" stroke-width="0.9" fill="none"/>`},
  geo_laterita:{w:11,h:10,b:c=>`<circle cx="2" cy="2" r="0.85" fill="${c}"/><circle cx="6.5" cy="4.5" r="0.85" fill="${c}"/><circle cx="10" cy="1.5" r="0.85" fill="${c}"/><circle cx="3.5" cy="8" r="0.85" fill="${c}"/><circle cx="8.5" cy="8.5" r="0.85" fill="${c}"/>`},
  geo_aluviao:{w:12,h:8,b:c=>`<circle cx="3" cy="2" r="0.6" fill="${c}"/><circle cx="9" cy="2" r="0.6" fill="${c}"/><path d="M0,6 H4 M7,6 H11" stroke="${c}" stroke-width="0.8"/>`},
};

/* Grupos de hachura (fonte única para todos os seletores) */
const HATCH_GROUPS=[
  {label:null, items:[['solid','Sólido'],['none','Sem preenchimento']]},
  {label:'Básicos', items:[['fdiagonal','Diagonal ╱'],['bdiagonal','Diagonal ╲'],['cross','Malha ▦'],
    ['horizontal','Horizontal ▬'],['vertical','Vertical ▮'],['dots','Pontilhado ⋯']]},
  {label:'Sedimentares', items:[['geo_calcario','Calcário'],['geo_dolomito','Dolomito'],['geo_marga','Marga'],
    ['geo_arenito','Arenito'],['geo_siltito','Siltito'],['geo_argilito','Argilito'],['geo_folhelho','Folhelho'],
    ['geo_conglomerado','Conglomerado'],['geo_brecha','Brecha'],['geo_carvao','Carvão'],['geo_evaporito','Evaporito / Gipsita']]},
  {label:'Metamórficas', items:[['geo_quartzito','Quartzito'],['geo_marmore','Mármore'],['geo_ardosia','Ardósia'],
    ['geo_filito','Filito'],['geo_xisto','Xisto'],['geo_gnaisse','Gnaisse'],['geo_metacarbonato_pelito','Intercalação metacalcário/metapelíticas']]},
  {label:'Ígneas', items:[['geo_granito','Granito / Plutônica'],['geo_riolito','Riolito / Vulcânica ácida'],
    ['geo_diabasio','Diabásio / Gabro'],['geo_basalto','Basalto'],['geo_ignea','Ígnea indiferenciada']]},
  {label:'Minerais e minério', items:[['geo_quartzo','Quartzo'],['geo_minerio','Minério']]},
  {label:'Coberturas', items:[['geo_solo','Solo / Saprolito'],['geo_laterita','Laterita'],['geo_aluviao','Aluvião']]},
];
function hatchOptionsHTML(cur){
  return HATCH_GROUPS.map(g=>{
    const opts=g.items.map(([v,l])=>`<option value="${v}" ${v===cur?'selected':''}>${l}</option>`).join('');
    return g.label?`<optgroup label="${g.label}">${opts}</optgroup>`:opts;
  }).join('');
}
/* Espessura do traço (×) e direção (°, sentido anti-horário) da hachura —
   pedido de 21/11/2026. Os limites ficam aqui, num só lugar, para o mapa, o
   layout, a legenda e os editores darem o mesmo desenho. Espessura 1 e
   direção 0 são o padrão como foi desenhado. */
function hatchWeightOf(v){const n=+v;return Number.isFinite(n)&&n>0?Math.max(.25,Math.min(8,n)):1;}
function hatchAngleOf(v){let n=+v;if(!Number.isFinite(n))return 0;n=((n%360)+360)%360;return n>180?n-180:n;}
/* Sufixo do identificador do padrão: nada quando espessura e direção são as
   padrão, para os padrões já existentes continuarem com o mesmo nome. */
function hatchVariantKey(weight,angle){
  const w=hatchWeightOf(weight),a=hatchAngleOf(angle);
  return (w!==1?'_w'+String(w).replace('.','_'):'')+(a?'_a'+String(a).replace('.','_'):'');
}
/* O giro vale para qualquer motivo (traços, pontos, litologias). */
function hatchRotateAttr(angle){const a=hatchAngleOf(angle);return a?` patternTransform="rotate(${-a})"`:'';}
/* Aumenta a distância entre as repetições sem engrossar os traços/pontos.
   O desenho do motivo cresce com a célula, mas a espessura visual permanece
   igual — "espaçamento" não deve transformar uma hachura fina em faixa. A
   espessura do traço é um ajuste à parte e multiplica traços e pontos. */
function hatchBodyAtSpacing(tpl,color,spacing,weight){
  const hs=Math.max(.25,Math.min(8,+spacing||1)),k=hatchWeightOf(weight)/hs;
  let b=tpl.b(color);
  if(Math.abs(k-1)<1e-9)return b;
  b=b.replace(/stroke-width="([0-9.]+)"/g,(_,v)=>`stroke-width="${(+v*k).toFixed(4)}"`);
  b=b.replace(/\br="([0-9.]+)"/g,(_,v)=>`r="${(+v*k).toFixed(4)}"`);
  return b;
}

/* ============================================================================
   SÍMBOLOS DE PONTO — geométricos, de campo/mina e estruturais (padrão USGS
   FGDC 4.2). Cada símbolo desenha num quadro de -10..10; f = preenchimento,
   k = contorno, w = espessura. Símbolos "oriented" giram pelo azimute da
   DIREÇÃO (strike, regra da mão direita: mergulho à direita da direção) —
   no quadro sem rotação a direção aponta para o NORTE e o traço de mergulho
   para LESTE.
   ========================================================================== */
const PT_SYMS={
  /* — Geométricos — */
  circle:   {lb:'Círculo',            g:'Geométricos', d:(f,k,w)=>`<circle r="6.5" fill="${f}" stroke="${k}" stroke-width="${w}"/>`},
  circle_o: {lb:'Círculo vazado',     g:'Geométricos', d:(f,k,w)=>`<circle r="6.5" fill="none" stroke="${k}" stroke-width="${w}"/>`},
  dot:      {lb:'Ponto',              g:'Geométricos', d:(f,k,w)=>`<circle r="3" fill="${f}"/>`},
  ring:     {lb:'Anel',               g:'Geométricos', d:(f,k,w)=>`<circle r="6.5" fill="none" stroke="${k}" stroke-width="${w*2}"/>`},
  square:   {lb:'Quadrado',           g:'Geométricos', d:(f,k,w)=>`<rect x="-5.5" y="-5.5" width="11" height="11" fill="${f}" stroke="${k}" stroke-width="${w}"/>`},
  square_o: {lb:'Quadrado vazado',    g:'Geométricos', d:(f,k,w)=>`<rect x="-5.5" y="-5.5" width="11" height="11" fill="none" stroke="${k}" stroke-width="${w}"/>`},
  diamond:  {lb:'Losango',            g:'Geométricos', d:(f,k,w)=>`<path d="M0,-7 L7,0 L0,7 L-7,0 Z" fill="${f}" stroke="${k}" stroke-width="${w}"/>`},
  diamond_o:{lb:'Losango vazado',     g:'Geométricos', d:(f,k,w)=>`<path d="M0,-7 L7,0 L0,7 L-7,0 Z" fill="none" stroke="${k}" stroke-width="${w}"/>`},
  tri:      {lb:'Triângulo',          g:'Geométricos', d:(f,k,w)=>`<path d="M0,-7 L6.4,4.5 L-6.4,4.5 Z" fill="${f}" stroke="${k}" stroke-width="${w}"/>`},
  tri_o:    {lb:'Triângulo vazado',   g:'Geométricos', d:(f,k,w)=>`<path d="M0,-7 L6.4,4.5 L-6.4,4.5 Z" fill="none" stroke="${k}" stroke-width="${w}"/>`},
  tri_dn:   {lb:'Triângulo invertido',g:'Geométricos', d:(f,k,w)=>`<path d="M0,7 L6.4,-4.5 L-6.4,-4.5 Z" fill="${f}" stroke="${k}" stroke-width="${w}"/>`},
  penta:    {lb:'Pentágono',          g:'Geométricos', d:(f,k,w)=>`<path d="M0,-7 L6.7,-2.2 L4.1,5.7 L-4.1,5.7 L-6.7,-2.2 Z" fill="${f}" stroke="${k}" stroke-width="${w}"/>`},
  hexa:     {lb:'Hexágono',           g:'Geométricos', d:(f,k,w)=>`<path d="M6,0 L3,5.2 L-3,5.2 L-6,0 L-3,-5.2 L3,-5.2 Z" fill="${f}" stroke="${k}" stroke-width="${w}"/>`},
  star:     {lb:'Estrela',            g:'Geométricos', d:(f,k,w)=>`<path d="M0,-7.5 L1.8,-2.3 L7.2,-2.3 L2.8,1 L4.5,6.2 L0,3 L-4.5,6.2 L-2.8,1 L-7.2,-2.3 L-1.8,-2.3 Z" fill="${f}" stroke="${k}" stroke-width="${w*0.8}"/>`},
  cross:    {lb:'Cruz (+)',           g:'Geométricos', d:(f,k,w)=>`<path d="M0,-7 V7 M-7,0 H7" stroke="${k}" stroke-width="${w*1.4}" fill="none"/>`},
  xmark:    {lb:'X',                  g:'Geométricos', d:(f,k,w)=>`<path d="M-5.5,-5.5 L5.5,5.5 M-5.5,5.5 L5.5,-5.5" stroke="${k}" stroke-width="${w*1.4}" fill="none"/>`},
  half:     {lb:'Meio círculo',       g:'Geométricos', d:(f,k,w)=>`<path d="M-6.5,0 A6.5,6.5 0 0 1 6.5,0 Z" fill="${f}" stroke="${k}" stroke-width="${w}"/>`},
  pin:      {lb:'Alfinete',           g:'Geométricos', d:(f,k,w)=>`<path d="M0,8 C-5,1 -6,-1 -6,-3.4 A6,6 0 1 1 6,-3.4 C6,-1 5,1 0,8 Z" fill="${f}" stroke="${k}" stroke-width="${w}"/><circle cy="-3.4" r="2.1" fill="#fff"/>`},
  flag:     {lb:'Bandeira',           g:'Geométricos', d:(f,k,w)=>`<path d="M-3,8 V-7 H5.5 L3,-3.7 L5.5,-0.4 H-3" fill="${f}" stroke="${k}" stroke-width="${w}"/>`},
  arrow:    {lb:'Seta (N)',           g:'Geométricos', d:(f,k,w)=>`<path d="M0,7 V-4 M0,-7 L-3.4,-1.6 H3.4 Z" stroke="${k}" stroke-width="${w*1.2}" fill="${f}"/>`, oriented:true},
  /* — Campo / Mina — */
  drill:    {lb:'Furo de sondagem',   g:'Campo · Mina', d:(f,k,w)=>`<circle r="5.6" fill="none" stroke="${k}" stroke-width="${w}"/><path d="M0,-5.6 V5.6 M-5.6,0 H5.6" stroke="${k}" stroke-width="${w}"/>`},
  drill_x:  {lb:'Furo executado',     g:'Campo · Mina', d:(f,k,w)=>`<circle r="5.6" fill="none" stroke="${k}" stroke-width="${w}"/><path d="M-5.6,0 A5.6,5.6 0 0 1 5.6,0 Z" fill="${f}"/><path d="M0,-5.6 V5.6" stroke="${k}" stroke-width="${w}"/>`},
  well:     {lb:'Poço',               g:'Campo · Mina', d:(f,k,w)=>`<circle r="4.6" fill="none" stroke="${k}" stroke-width="${w}"/><circle r="1.4" fill="${k}"/>`},
  spring:   {lb:'Nascente',           g:'Campo · Mina', d:(f,k,w)=>`<circle r="3.4" fill="${f}" stroke="${k}" stroke-width="${w}"/><path d="M2.4,2.4 q4,1.4 5.6,5.2" fill="none" stroke="${k}" stroke-width="${w*1.2}"/>`},
  mine:     {lb:'Mina (picaretas)',   g:'Campo · Mina', d:(f,k,w)=>`<path d="M-6.5,5 L5,-6.5 M-5,-6.5 L6.5,5" stroke="${k}" stroke-width="${w*1.3}"/><path d="M-7,-4.2 Q0,-9.5 7,-4.2 M-7,-4.2 Q0,-7.6 7,-4.2" fill="none" stroke="${k}" stroke-width="${w}"/>`},
  quarry:   {lb:'Cava / pedreira',    g:'Campo · Mina', d:(f,k,w)=>`<path d="M-7,3 L-2.4,3 L0,-4 L2.4,3 L7,3" fill="none" stroke="${k}" stroke-width="${w*1.2}"/><path d="M-4.6,3 L-3.2,6 M4.6,3 L3.2,6" stroke="${k}" stroke-width="${w}"/>`},
  adit:     {lb:'Galeria (portal)',   g:'Campo · Mina', d:(f,k,w)=>`<path d="M-5.5,5.5 V-1 A5.5,5.5 0 0 1 5.5,-1 V5.5" fill="none" stroke="${k}" stroke-width="${w*1.2}"/><path d="M-5.5,5.5 H5.5" stroke="${k}" stroke-width="${w*1.2}"/>`},
  shaft:    {lb:'Poço de mina',       g:'Campo · Mina', d:(f,k,w)=>`<rect x="-4.8" y="-4.8" width="9.6" height="9.6" fill="none" stroke="${k}" stroke-width="${w}"/><path d="M-4.8,-4.8 L4.8,4.8 M-4.8,4.8 L4.8,-4.8" stroke="${k}" stroke-width="${w}"/>`},
  prospect: {lb:'Ocorrência (pique)', g:'Campo · Mina', d:(f,k,w)=>`<path d="M-4.6,-4.6 L4.6,4.6 M-4.6,4.6 L4.6,-4.6 M-6.4,-2.8 L-2.8,-6.4 M2.8,6.4 L6.4,2.8 M-6.4,2.8 L-2.8,6.4 M2.8,-6.4 L6.4,-2.8" stroke="${k}" stroke-width="${w}"/>`},
  trench:   {lb:'Trincheira',         g:'Campo · Mina', d:(f,k,w)=>`<rect x="-7" y="-2.4" width="14" height="4.8" fill="none" stroke="${k}" stroke-width="${w}" stroke-dasharray="2.4 1.6"/>`, oriented:true},
  sample:   {lb:'Amostra',            g:'Campo · Mina', d:(f,k,w)=>`<path d="M0,-5.2 L4.8,3.4 L-4.8,3.4 Z" fill="${f}" stroke="${k}" stroke-width="${w}"/><circle cy="0.6" r="1.1" fill="#fff"/>`},
  station:  {lb:'Estação topográfica',g:'Campo · Mina', d:(f,k,w)=>`<path d="M0,-6.4 L5.9,4.2 L-5.9,4.2 Z" fill="none" stroke="${k}" stroke-width="${w}"/><circle cy="0.6" r="1.3" fill="${k}"/>`},
  bench:    {lb:'RN / marco',         g:'Campo · Mina', d:(f,k,w)=>`<path d="M0,-6.4 L5.9,4.2 L-5.9,4.2 Z" fill="none" stroke="${k}" stroke-width="${w}"/><path d="M0,-3 V2.4 M-2.6,-0.3 H2.6" stroke="${k}" stroke-width="${w}"/>`},
  cave:     {lb:'Caverna / dolina',   g:'Campo · Mina', d:(f,k,w)=>`<path d="M-6,3.6 A6,6 0 0 1 6,3.6" fill="none" stroke="${k}" stroke-width="${w*1.2}"/><path d="M-6,3.6 H6" stroke="${k}" stroke-width="${w}" stroke-dasharray="2 1.6"/>`},
  /* — Estruturais (USGS FGDC) — */
  sd_bed:   {lb:'Acamamento — direção/mergulho', g:'Estruturais (USGS)', oriented:true, dip:true,
             d:(f,k,w)=>`<path d="M0,-9 V9 M0,0 H5" stroke="${k}" stroke-width="${w*1.3}" fill="none"/>`},
  sd_bed_hz:{lb:'Acamamento horizontal', g:'Estruturais (USGS)',
             d:(f,k,w)=>`<circle r="5.6" fill="none" stroke="${k}" stroke-width="${w}"/><path d="M0,-5.6 V5.6 M-5.6,0 H5.6" stroke="${k}" stroke-width="${w}"/>`},
  sd_bed_vt:{lb:'Acamamento vertical', g:'Estruturais (USGS)', oriented:true,
             d:(f,k,w)=>`<path d="M0,-9 V9 M-4.5,0 H4.5" stroke="${k}" stroke-width="${w*1.3}" fill="none"/>`},
  sd_bed_ov:{lb:'Acamamento invertido', g:'Estruturais (USGS)', oriented:true, dip:true,
             d:(f,k,w)=>`<path d="M0,-9 V9 M0,0 C2.8,0 4.6,-1.4 4.6,-3.6 M4.6,-3.6 L3.2,-2.2 M4.6,-3.6 L6,-2.5" stroke="${k}" stroke-width="${w*1.2}" fill="none"/>`},
  sd_fol:   {lb:'Foliação — direção/mergulho', g:'Estruturais (USGS)', oriented:true, dip:true,
             d:(f,k,w)=>`<path d="M0,-9 V9" stroke="${k}" stroke-width="${w*1.3}"/><path d="M0,-2.2 L4.6,0 L0,2.2 Z" fill="${k}"/>`},
  sd_fol_vt:{lb:'Foliação vertical', g:'Estruturais (USGS)', oriented:true,
             d:(f,k,w)=>`<path d="M0,-9 V9" stroke="${k}" stroke-width="${w*1.3}"/><path d="M0,-2.2 L4.2,0 L0,2.2 Z M0,-2.2 L-4.2,0 L0,2.2 Z" fill="${k}"/>`},
  sd_joint: {lb:'Fratura/junta — direção/mergulho', g:'Estruturais (USGS)', oriented:true, dip:true,
             d:(f,k,w)=>`<path d="M0,-9 V9 M-0,0 H4.6 M3.2,-1.4 V1.4 M4.6,-1.4 V1.4" stroke="${k}" stroke-width="${w}" fill="none"/>`},
  lineation:{lb:'Lineação (caimento)', g:'Estruturais (USGS)', oriented:true, dip:true,
             d:(f,k,w)=>`<path d="M0,7 V-4.4" stroke="${k}" stroke-width="${w*1.3}"/><path d="M0,-8 L-2.8,-3.6 H2.8 Z" fill="${k}"/>`},
  foldaxis: {lb:'Eixo de dobra', g:'Estruturais (USGS)', oriented:true, dip:true,
             d:(f,k,w)=>`<path d="M0,9 V-5" stroke="${k}" stroke-width="${w*1.3}"/><path d="M0,-9 L-3.2,-4 H3.2 Z" fill="${k}"/><path d="M-3.4,5.5 Q0,2.5 3.4,5.5" fill="none" stroke="${k}" stroke-width="${w}"/>`},
  vein:     {lb:'Veio', g:'Estruturais (USGS)', oriented:true,
             d:(f,k,w)=>`<path d="M0,-8 L1.6,-5 L-1.6,-2 L1.6,1 L-1.6,4 L0,8" fill="none" stroke="${k}" stroke-width="${w*1.2}"/>`},
  contact:  {lb:'Ponto de contato', g:'Estruturais (USGS)',
             d:(f,k,w)=>`<circle r="2.2" fill="${k}"/><circle r="5.4" fill="none" stroke="${k}" stroke-width="${w*0.8}" stroke-dasharray="2.2 1.8"/>`},
  fossil:   {lb:'Fóssil', g:'Estruturais (USGS)',
             d:(f,k,w)=>`<path d="M0,0 m-1,0 a1,1 0 0 1 2,0 a2,2 0 0 1 -4,0 a3,3 0 0 1 6,0 a4.4,4.4 0 0 1 -8.8,0 a5.6,5.6 0 0 1 8,-5" fill="none" stroke="${k}" stroke-width="${w}"/>`},

  /* — SINALIZAÇÃO VERTICAL BRASILEIRA (CONTRAN / Manual Brasileiro de
       Sinalização de Trânsito) —
     Formas e cores conforme o manual: REGULAMENTAÇÃO é circular de fundo
     branco com orla vermelha (exceções R-1 octogonal vermelha e R-2 triangular
     invertida); ADVERTÊNCIA é quadrada apoiada no vértice (losango), fundo
     amarelo com orla e símbolo pretos; OBRAS repete a advertência com fundo
     LARANJA; INDICAÇÃO de serviço é retangular azul com símbolo branco.
     O rótulo traz o CÓDIGO oficial, que é como a placa é especificada em
     projeto. As cores são as da norma e NÃO seguem a cor da camada — uma
     placa R-1 azul não seria reconhecida em campo; a cor da camada entra só
     no contorno externo, para o símbolo se destacar sobre qualquer fundo. */

  /* Regulamentação (R) */
  tr_pare:  {lb:'R-1 Parada obrigatória', g:'Trânsito · Regulamentação',
             d:(f,k,w)=>`<path d="M-2.9,-7 H2.9 L7,-2.9 V2.9 L2.9,7 H-2.9 L-7,2.9 V-2.9 Z" fill="#c1121f" stroke="${k}" stroke-width="0.70"/>`+
               `<path d="M-2.35,-5.7 H2.35 L5.7,-2.35 V2.35 L2.35,5.7 H-2.35 L-5.7,2.35 V-2.35 Z" fill="none" stroke="#fff" stroke-width="0.50"/>`+
               `<text x="0" y="1.9" font-size="4.1" font-family="Signika,sans-serif" font-weight="700" letter-spacing="-0.15" fill="#fff" text-anchor="middle">PARE</text>`},
  tr_pref:  {lb:'R-2 Dê a preferência', g:'Trânsito · Regulamentação',
             d:(f,k,w)=>`<path d="M-7.4,-5.6 H7.4 L0,7.2 Z" fill="#fff" stroke="#c1121f" stroke-width="1.15"/>`},
  tr_proib: {lb:'R-3 Sentido proibido', g:'Trânsito · Regulamentação',
             d:(f,k,w)=>`<circle r="7" fill="#fff" stroke="#c1121f" stroke-width="1.30"/>`+
               `<path d="M0,4.4 V-2.6" stroke="#111" stroke-width="0.85" stroke-linecap="round"/>`+
               `<path d="M0,-4.6 L-2.3,-1.8 H2.3 Z" fill="#111"/>`+
               `<path d="M-4.3,4.3 L4.3,-4.3" stroke="#c1121f" stroke-width="0.80"/>`},
  tr_esq:   {lb:'R-4a Proibido virar à esquerda', g:'Trânsito · Regulamentação',
             d:(f,k,w)=>`<circle r="7" fill="#fff" stroke="#c1121f" stroke-width="1.30"/>`+
               `<path d="M2.4,4.6 V-1.6 H-2.2" fill="none" stroke="#111" stroke-width="0.85" stroke-linecap="round" stroke-linejoin="round"/>`+
               `<path d="M-4.2,-1.6 L-1.6,-3.7 V0.5 Z" fill="#111"/>`+
               `<path d="M-4.3,4.3 L4.3,-4.3" stroke="#c1121f" stroke-width="0.80"/>`},
  tr_dir:   {lb:'R-4b Proibido virar à direita', g:'Trânsito · Regulamentação',
             d:(f,k,w)=>`<circle r="7" fill="#fff" stroke="#c1121f" stroke-width="1.30"/>`+
               `<path d="M-2.4,4.6 V-1.6 H2.2" fill="none" stroke="#111" stroke-width="0.85" stroke-linecap="round" stroke-linejoin="round"/>`+
               `<path d="M4.2,-1.6 L1.6,-3.7 V0.5 Z" fill="#111"/>`+
               `<path d="M-4.3,4.3 L4.3,-4.3" stroke="#c1121f" stroke-width="0.80"/>`},
  tr_estp:  {lb:'R-6a Proibido estacionar', g:'Trânsito · Regulamentação',
             d:(f,k,w)=>`<circle r="7" fill="#fff" stroke="#c1121f" stroke-width="1.30"/>`+
               `<text x="0" y="3.1" font-size="8.4" font-family="Signika,sans-serif" font-weight="700" fill="#111" text-anchor="middle">E</text>`+
               `<path d="M-4.3,4.3 L4.3,-4.3" stroke="#c1121f" stroke-width="0.80"/>`},
  tr_parp:  {lb:'R-6c Proibido parar e estacionar', g:'Trânsito · Regulamentação',
             d:(f,k,w)=>`<circle r="7" fill="#fff" stroke="#c1121f" stroke-width="1.30"/>`+
               `<path d="M-4.3,4.3 L4.3,-4.3 M-4.3,-4.3 L4.3,4.3" stroke="#c1121f" stroke-width="0.85"/>`},
  tr_cam_p: {lb:'R-9 Proibido trânsito de caminhões', g:'Trânsito · Regulamentação',
             d:(f,k,w)=>`<circle r="7" fill="#fff" stroke="#c1121f" stroke-width="1.30"/>`+
               `<path d="M-4.2,1 V-1.7 H0 V1 Z M0.4,1 V-0.6 H2.3 L3.8,0.4 V1 Z" fill="#111"/>`+
               `<circle cx="-2.7" cy="1.9" r="0.85" fill="#111"/><circle cx="2.7" cy="1.9" r="0.85" fill="#111"/>`+
               `<path d="M-4.3,4.3 L4.3,-4.3" stroke="#c1121f" stroke-width="0.80"/>`},
  tr_vel:   {lb:'R-19 Velocidade máxima permitida', g:'Trânsito · Regulamentação',
             paramDefs:{speed:{label:'Velocidade (km/h)',type:'number',min:1,max:999,step:1,default:40}},
             d:(f,k,w,p)=>{const n=Math.round(Math.max(1,Math.min(999,+((p&&p.speed)??40)||40))),
               t=String(n),fs=t.length>=3?5.5:t.length===2?7.6:8.2;
               return `<circle r="8.35" fill="#fff" stroke="#e91d2b" stroke-width="1.75"/>`+
                 `<circle r="8.92" fill="none" stroke="#d8d8d8" stroke-width=".18"/>`+
                 `<text x="0" y=".8" font-size="${fs}" font-family="Arial Narrow,Arial,sans-serif" font-weight="800" fill="#252529" text-anchor="middle">${t}</text>`+
                 `<text x="0" y="5.35" font-size="2.65" font-family="Arial,sans-serif" font-weight="700" fill="#252529" text-anchor="middle">Km/h</text>`;}},
  tr_peso:  {lb:'R-17 Peso máximo permitido por eixo', g:'Trânsito · Regulamentação',
             d:(f,k,w)=>`<circle r="7" fill="#fff" stroke="#c1121f" stroke-width="1.05"/>`+
               `<text x="0" y="2.6" font-size="5.6" font-family="Signika,sans-serif" font-weight="700" fill="#111" text-anchor="middle">30t</text>`},
  tr_mao:   {lb:'R-24a Sentido de circulação da via/pista', g:'Trânsito · Regulamentação',
             d:(f,k,w)=>`<rect x="-7.4" y="-3.4" width="14.8" height="6.8" rx="0.8" fill="#1b5e9c" stroke="${k}" stroke-width="0.58"/>`+
               `<path d="M-4.4,0 H3 M3.4,0 L0.6,-2.2 V2.2 Z" stroke="#fff" stroke-width="0.90" fill="#fff"/>`, oriented:true},

  /* Advertência (A) — losango amarelo, orla e símbolo pretos */
  tr_perigo:{lb:'Advertência genérica (sem código)', g:'Trânsito · Advertência',
             d:(f,k,w)=>`<path d="M0,-7.4 L7.4,0 L0,7.4 L-7.4,0 Z" fill="#f2b705" stroke="#111" stroke-width="0.80"/>`+
               `<path d="M0,-3.6 V1.4" stroke="#111" stroke-width="1.00" stroke-linecap="round"/><circle cy="3.6" r="0.9" fill="#111"/>`},
  tr_curva: {lb:'A-1b Curva acentuada à direita', g:'Trânsito · Advertência',
             d:(f,k,w)=>`<path d="M0,-7.4 L7.4,0 L0,7.4 L-7.4,0 Z" fill="#f2b705" stroke="#111" stroke-width="0.80"/>`+
               `<path d="M-1.8,3.4 C-1.8,-0.6 1.8,-0.6 1.8,-3.2" fill="none" stroke="#111" stroke-width="0.68" stroke-linecap="round"/>`+
               `<path d="M1.8,-4.6 L3.1,-2.1 H0.5 Z" fill="#111"/>`},
  tr_curva_e:{lb:'A-1a Curva acentuada à esquerda', g:'Trânsito · Advertência',
             d:(f,k,w)=>`<path d="M0,-7.4 L7.4,0 L0,7.4 L-7.4,0 Z" fill="#f2b705" stroke="#111" stroke-width="0.80"/>`+
               `<path d="M1.8,3.4 C1.8,-0.6 -1.8,-0.6 -1.8,-3.2" fill="none" stroke="#111" stroke-width="0.68" stroke-linecap="round"/>`+
               `<path d="M-1.8,-4.6 L-3.1,-2.1 H-0.5 Z" fill="#111"/>`},
  tr_sinuosa:{lb:'A-4a Curva acentuada em “S” à esquerda', g:'Trânsito · Advertência',
             d:(f,k,w)=>`<path d="M0,-7.4 L7.4,0 L0,7.4 L-7.4,0 Z" fill="#f2b705" stroke="#111" stroke-width="0.80"/>`+
               `<path d="M-1.6,4 C-1.6,1.2 1.6,1.2 1.6,-1 C1.6,-2.6 -0.4,-2.8 -0.4,-4.2" fill="none" stroke="#111" stroke-width="0.68" stroke-linecap="round"/>`+
               `<path d="M-0.4,-5.2 L1,-2.9 H-1.8 Z" fill="#111"/>`},
  tr_cruz:  {lb:'A-6 Cruzamento de vias', g:'Trânsito · Advertência',
             d:(f,k,w)=>`<path d="M0,-7.4 L7.4,0 L0,7.4 L-7.4,0 Z" fill="#f2b705" stroke="#111" stroke-width="0.80"/>`+
               `<path d="M0,-4.4 V4.4 M-4.4,0 H4.4" stroke="#111" stroke-width="0.80"/>`},
  tr_semaf: {lb:'A-14 Semáforo à frente', g:'Trânsito · Advertência',
             d:(f,k,w)=>`<path d="M0,-7.4 L7.4,0 L0,7.4 L-7.4,0 Z" fill="#f2b705" stroke="#111" stroke-width="0.80"/>`+
               `<rect x="-1.7" y="-4.2" width="3.4" height="8.4" rx="0.7" fill="#111"/>`+
               `<circle cy="-2.6" r="0.95" fill="#e5383b"/><circle cy="0" r="0.95" fill="#f2b705"/><circle cy="2.6" r="0.95" fill="#2e9e4f"/>`},
  tr_parob: {lb:'A-15 Parada obrigatória à frente', g:'Trânsito · Advertência',
             d:(f,k,w)=>`<path d="M0,-7.4 L7.4,0 L0,7.4 L-7.4,0 Z" fill="#f2b705" stroke="#111" stroke-width="0.80"/>`+
               `<path d="M-1.6,-3.9 H1.6 L3.9,-1.6 V1.6 L1.6,3.9 H-1.6 L-3.9,1.6 V-1.6 Z" fill="#c1121f"/>`},
  tr_irreg: {lb:'A-17 Pista irregular', g:'Trânsito · Advertência',
             d:(f,k,w)=>`<path d="M0,-7.4 L7.4,0 L0,7.4 L-7.4,0 Z" fill="#f2b705" stroke="#111" stroke-width="0.80"/>`+
               `<path d="M-4.6,2.4 H-3.4 A1.55,1.55 0 0 1 -0.3,2.4 A1.55,1.55 0 0 1 2.8,2.4 H4.6" fill="#111" stroke="#111" stroke-width="0.58" stroke-linejoin="round"/>`},
  tr_lomb:  {lb:'A-18 Saliência ou lombada', g:'Trânsito · Advertência',
             d:(f,k,w)=>`<path d="M0,-7.4 L7.4,0 L0,7.4 L-7.4,0 Z" fill="#f2b705" stroke="#111" stroke-width="0.80"/>`+
               `<path d="M-4.2,2.2 H-2.6 A2.6,2.6 0 0 1 2.6,2.2 H4.2" fill="none" stroke="#111" stroke-width="0.80"/>`},
  tr_rampa: {lb:'A-20a Declive acentuado', g:'Trânsito · Advertência',
             d:(f,k,w)=>`<path d="M0,-7.4 L7.4,0 L0,7.4 L-7.4,0 Z" fill="#f2b705" stroke="#111" stroke-width="0.80"/>`+
               `<path d="M-3.4,2.4 L3.4,-2.4 L3.4,2.4 Z" fill="#111"/>`+
               `<path d="M-4.4,2.4 H4.4" stroke="#111" stroke-width="0.65"/>`},
  tr_subida:{lb:'A-20b Aclive acentuado', g:'Trânsito · Advertência',
             d:(f,k,w)=>`<path d="M0,-7.4 L7.4,0 L0,7.4 L-7.4,0 Z" fill="#f2b705" stroke="#111" stroke-width="0.80"/>`+
               `<path d="M3.4,2.4 L-3.4,-2.4 L-3.4,2.4 Z" fill="#111"/>`+
               `<path d="M-4.4,2.4 H4.4" stroke="#111" stroke-width="0.65"/>`},
  tr_estreit:{lb:'A-21a Estreitamento de pista ao centro', g:'Trânsito · Advertência',
             d:(f,k,w)=>`<path d="M0,-7.4 L7.4,0 L0,7.4 L-7.4,0 Z" fill="#f2b705" stroke="#111" stroke-width="0.80"/>`+
               `<path d="M-3.4,4.2 L-1.5,0 L-3.4,-4.2 M3.4,4.2 L1.5,0 L3.4,-4.2" fill="none" stroke="#111" stroke-width="0.72" stroke-linecap="round" stroke-linejoin="round"/>`+
               `<path d="M0,-4 V4" stroke="#111" stroke-width="0.58"/>`},
  tr_duplo: {lb:'A-25 Mão dupla adiante', g:'Trânsito · Advertência',
             d:(f,k,w)=>`<path d="M0,-7.4 L7.4,0 L0,7.4 L-7.4,0 Z" fill="#f2b705" stroke="#111" stroke-width="0.80"/>`+
               `<path d="M-1.5,-2.6 V3 M1.5,-3 V2.6" stroke="#111" stroke-width="0.68"/>`+
               `<path d="M-1.5,-4 L-2.8,-1.7 H-0.2 Z M1.5,4 L0.2,1.7 H2.8 Z" fill="#111"/>`},
  tr_desmor:{lb:'A-27 Área com desmoronamento', g:'Trânsito · Advertência',
             d:(f,k,w)=>`<path d="M0,-7.4 L7.4,0 L0,7.4 L-7.4,0 Z" fill="#f2b705" stroke="#111" stroke-width="0.80"/>`+
               `<path d="M-3.8,-3.4 L-1.4,3.6 H-4.4 Z" fill="#111"/>`+
               `<circle cx="0.6" cy="1.4" r="1.1" fill="#111"/><circle cx="3" cy="2.8" r="0.85" fill="#111"/><circle cx="2.2" cy="-0.6" r="0.7" fill="#111"/>`},
  tr_escorr:{lb:'A-28 Pista escorregadia', g:'Trânsito · Advertência',
             d:(f,k,w)=>`<path d="M0,-7.4 L7.4,0 L0,7.4 L-7.4,0 Z" fill="#f2b705" stroke="#111" stroke-width="0.80"/>`+
               `<rect x="-2.4" y="-3.4" width="4.8" height="6.6" rx="1" fill="none" stroke="#111" stroke-width="0.75"/>`+
               `<path d="M-4.4,-1.8 C-3.4,-0.6 -3.4,0.6 -4.4,1.8 M4.4,-1.8 C3.4,-0.6 3.4,0.6 4.4,1.8" fill="none" stroke="#111" stroke-width="0.65"/>`},
  tr_maq:   {lb:'A-31 Trânsito de tratores ou maquinária agrícola', g:'Trânsito · Advertência',
             d:(f,k,w)=>`<path d="M0,-7.4 L7.4,0 L0,7.4 L-7.4,0 Z" fill="#f2b705" stroke="#111" stroke-width="0.80"/>`+
               `<path d="M-4,1 V-1.6 H0 V1 Z M0.4,1 V-0.5 H2.2 L3.6,0.4 V1 Z" fill="#111"/>`+
               `<circle cx="-2.6" cy="1.9" r="0.9" fill="#111"/><circle cx="2.6" cy="1.9" r="0.9" fill="#111"/>`},
  tr_pedes: {lb:'A-32b Passagem sinalizada de pedestres', g:'Trânsito · Advertência',
             d:(f,k,w)=>`<path d="M0,-7.4 L7.4,0 L0,7.4 L-7.4,0 Z" fill="#f2b705" stroke="#111" stroke-width="0.80"/>`+
               `<circle cy="-3" r="1" fill="#111"/>`+
               `<path d="M0,-1.9 V1.2 M0,-1.1 L-1.7,0.2 M0,-1.1 L1.7,0.2 M0,1.2 L-1.4,3.6 M0,1.2 L1.4,3.6" stroke="#111" stroke-width="0.62" fill="none" stroke-linecap="round"/>`},
  tr_altura:{lb:'A-37 Altura limitada', g:'Trânsito · Advertência',
             d:(f,k,w)=>`<path d="M0,-7.4 L7.4,0 L0,7.4 L-7.4,0 Z" fill="#f2b705" stroke="#111" stroke-width="0.80"/>`+
               `<path d="M-4,-3.4 H4 M0,-3 V3 M0,-3.4 L-1.3,-1.4 H1.3 Z M0,3.4 L-1.3,1.4 H1.3 Z" fill="#111" stroke="#111" stroke-width="0.58"/>`},

  /* Obras (fundo laranja) e indicação (azul) */
  tr_obras: {lb:'A-24 Obras', g:'Trânsito · Obras e indicação',
             d:(f,k,w)=>`<path d="M0,-7.4 L7.4,0 L0,7.4 L-7.4,0 Z" fill="#e8590c" stroke="#111" stroke-width="0.80"/>`+
               `<circle cy="-3.9" r="1.05" fill="#111"/>`+
               `<path d="M-0.2,-2.8 L-0.2,0.4 L-2.4,3.7 M-0.2,0.4 L1.9,3.7" fill="none" stroke="#111" stroke-width="0.72" stroke-linecap="round"/>`+
               `<path d="M-2.9,-1.4 L2.6,-2.6" stroke="#111" stroke-width="0.68" stroke-linecap="round"/>`+
               `<path d="M2.2,-3.4 L4,-1.9 L2.9,-1.2 Z" fill="#111"/>`},
  tr_cone:  {lb:'Cone / dispositivo de obra', g:'Trânsito · Obras e indicação',
             d:(f,k,w)=>`<path d="M0,-7 L4.6,5.4 H-4.6 Z" fill="#e8590c" stroke="${k}" stroke-width="0.58"/>`+
               `<path d="M-2.2,-1.2 H2.2 M-3.4,2.2 H3.4" stroke="#fff" stroke-width="0.80"/>`+
               `<rect x="-6" y="5.4" width="12" height="2" rx="0.6" fill="#e8590c" stroke="${k}" stroke-width="0.45"/>`},
  tr_estac: {lb:'Estacionamento (indicação)', g:'Trânsito · Obras e indicação',
             d:(f,k,w)=>`<rect x="-7" y="-7" width="14" height="14" rx="1.6" fill="#1b5e9c" stroke="${k}" stroke-width="0.58"/>`+
               `<text x="0" y="3.6" font-size="10.5" font-family="Signika,sans-serif" font-weight="700" fill="#fff" text-anchor="middle">P</text>`},
  tr_balan: {lb:'Balança / pesagem (indicação)', g:'Trânsito · Obras e indicação',
             d:(f,k,w)=>`<rect x="-7" y="-7" width="14" height="14" rx="1.6" fill="#1b5e9c" stroke="${k}" stroke-width="0.58"/>`+
               `<path d="M0,-4.6 V3.4 M-4.4,-3.2 H4.4 M-4.4,-3.2 L-6,0.6 H-2.8 Z M4.4,-3.2 L2.8,0.6 H6 Z" fill="#fff" stroke="#fff" stroke-width="0.65"/>`+
               `<path d="M-3,4.6 H3" stroke="#fff" stroke-width="0.80"/>`}
};
function ptSizePx(value,fallback){       // tamanho seguro, comum ao mapa e à plotagem
  const fb=Number.isFinite(+fallback)?Math.max(6,Math.min(96,+fallback)):14;
  return Number.isFinite(+value)?Math.max(6,Math.min(96,+value)):fb;
}
function ptCfg(L){                       // configuração de ponto (com padrão retro-compatível)
  const s=L.sym;
  if(!s.pt) s.pt={shape:'circle', size:14, rot:0, rotField:'', dipField:''};
  s.pt.size=ptSizePx(s.pt.size,14);
  return s.pt;
}
function ptStyleOf(L,f,st,inheritedOnly=false){              // símbolo/tamanho/rotação efetivos de uma feição
  const painted=inheritedOnly?null:window.GeoMineFeatureStyleBrush?.pointStyle(L,f);
  const cfg=ptCfg(L);
  const c=(L.sym.mode!=='single')? classOf(L,f) : null;
  let shape=(c&&c.shape)||cfg.shape||'circle';
  const ownSize=!!(c&&Object.prototype.hasOwnProperty.call(c,'size')&&Number.isFinite(+c.size));
  const size=ptSizePx(ownSize?c.size:cfg.size,cfg.size);
  const params=(c&&c.symbolParams)||cfg.symbolParams||null;
  let rot=+cfg.rot||0;
  if(cfg.rotField && f.props && isFinite(+f.props[cfg.rotField])) rot=+f.props[cfg.rotField];
  let dip=null;
  if(cfg.dipField && f.props && f.props[cfg.dipField]!=null && f.props[cfg.dipField]!=='')
    dip=String(f.props[cfg.dipField]);
  const geology=typeof window!=='undefined'&&window.GeoMineGeology&&window.GeoMineGeology.fieldMapping;
  const standards=typeof window!=='undefined'&&window.GeoMineGeology?.standards;
  if(L._geology&&((PT_SYMS[shape]||{}).oriented||standards?.isStructuralShape(shape))&&geology&&typeof geology.orientationOf==='function'){
    const orientation=geology.orientationOf(L,f);
    if(orientation.type){
      if(orientation.valid){
        rot=orientation.type==='planar'?orientation.strike:orientation.azimuth;
        const angle=orientation.type==='planar'?orientation.dip:orientation.type==='linear'?orientation.plunge:orientation.inclination;
        dip=angle==null?null:String(angle);
      }else{
        // Uma ficha incompleta continua visível, mas não inventa uma atitude
        // apontando ao norte. O marcador neutro não tem direção nem mergulho.
        shape='circle';rot=null;dip=null;
      }
    }
  }
  if(standards)shape=standards.resolveShape(shape,dip);
  const resolved={shape,size,rot,dip,params,...painted};
  return {...resolved,def:PT_SYMS[resolved.shape]||PT_SYMS.circle};
}
/* SVG completo do símbolo (tela). Box -12..12 com overflow visível. */
function ptSVG(ps, fill, stroke, weight, extraCSS){
  const S2=ps.size, w=Math.max(0.8, +weight||1.5)*1.1;
  const rot=ps.def.oriented? (ps.rot||0) : 0;
  const dip=(ps.def.dip && ps.dip!=null)? ps.dip : null;
  // posição do rótulo de mergulho: leste local (6.5,0) girado
  let dtxt='';
  if(dip!=null){
    const a=rot*Math.PI/180,offset=ps.def.dipOffset||[9.5,0],dx=offset[0]*Math.cos(a)-offset[1]*Math.sin(a),dy=offset[0]*Math.sin(a)+offset[1]*Math.cos(a);
    dtxt=`<text x="${dx.toFixed(1)}" y="${(dy+2.6).toFixed(1)}" font-size="7.5" font-family="Signika,sans-serif" fill="${stroke}" text-anchor="middle" paint-order="stroke" stroke="#ffffff" stroke-width="2">${esc(dip)}</text>`;
  }
  return `<svg width="${S2}" height="${S2}" viewBox="-12 -12 24 24" style="overflow:visible;display:block${extraCSS||''}">`+
    `<g transform="rotate(${rot})">${ps.def.d(fill,stroke,w,ps.params||{})}</g>${dtxt}</svg>`;
}
/* Fragmento SVG para plotagem/legenda: <g> transladado/escala em mm. */
function ptPlotSVG(ps, fill, stroke, weight, cxmm, cymm, mmSize){
  const k=mmSize/20;                                   // 20 unidades do quadro
  const rot=ps.def.oriented? (ps.rot||0) : 0;
  const w=Math.max(0.8,+weight||1.5)*1.1;
  let dtxt='';
  if(ps.def.dip && ps.dip!=null){
    const a=rot*Math.PI/180,offset=ps.def.dipOffset||[9.5,0],dx=(offset[0]*Math.cos(a)-offset[1]*Math.sin(a))*k,dy=(offset[0]*Math.sin(a)+offset[1]*Math.cos(a))*k;
    dtxt=`<text x="${dx.toFixed(2)}" y="${(dy+1).toFixed(2)}" font-size="${(mmSize*0.34).toFixed(2)}" fill="${stroke}" text-anchor="middle">${esc(ps.dip)}</text>`;
  }
  return `<g transform="translate(${cxmm.toFixed(2)},${cymm.toFixed(2)})">`+
    `<g transform="scale(${k.toFixed(3)}) rotate(${rot})">${ps.def.d(fill,stroke,w,ps.params||{})}</g>${dtxt}</g>`;
}
/* GALERIA DE SÍMBOLOS — o <select> mostrava só o nome ("A-20a Declive
   acentuado") e era preciso escolher às cegas. Aqui cada opção é o próprio
   símbolo DESENHADO, com o nome embaixo, agrupado por família. O <select>
   continua existindo (escondido) e é ele quem guarda o valor: assim tudo o
   que já escutava 'change' nele — inclusive a aplicação ao vivo — segue
   funcionando sem saber que a interface mudou.
   Cores: as do símbolo escolhido pelo usuário, exceto nas placas de trânsito,
   que têm cor normatizada e se desenham sozinhas. */
function ptGaleriaHTML(cur, cor, contorno, esp){
  const gs={};
  Object.entries(PT_SYMS).filter(([,d])=>!d.hidden).forEach(([v,d])=>{ (gs[d.g]=gs[d.g]||[]).push([v,d.lb]); });
  const f=cor||'#f5a524', k=contorno||'#111111', w=esp??1.5;
  return `<div class="ptgal">`+Object.entries(gs).map(([g,items])=>
    `<div class="ptgal-g">${esc(g)}</div><div class="ptgal-r">`+
    items.map(([v,l])=>
      `<button type="button" class="ptgal-i${v===cur?' on':''}" data-sh="${v}" title="${esc(l)}">`+
        `<span class="ptgal-d">${ptSVG({shape:v,size:26,rot:0,dip:null,def:PT_SYMS[v]},f,k,w)}</span>`+
        `<span class="ptgal-l">${esc(l)}</span></button>`).join('')+
    `</div>`).join('')+`</div>`;
}
function ptSymOptionsHTML(cur){
  const gs={};
  Object.entries(PT_SYMS).filter(([v,d])=>!d.hidden||v===cur).forEach(([v,d])=>{ (gs[d.g]=gs[d.g]||[]).push([v,d.lb]); });
  return Object.entries(gs).map(([g,items])=>
    `<optgroup label="${g}">${items.map(([v,l])=>`<option value="${v}" ${v===cur?'selected':''}>${l}</option>`).join('')}</optgroup>`).join('');
}

/* ============================================================================
   RÓTULOS — texto vindo de um atributo, com fonte/cor/halo/posição/formato
   ========================================================================== */
function defaultLabelCfg(){
  return {font:'Signika, sans-serif', style:'normal', size:8, color:'#111111',
          halo:'#ffffff', haloW:1.2, place:'center', anchor:'middle', dx:0, dy:0,
          case:'', dec:-1, pre:'', suf:'', onMap:true, unique:true, rep:0, rot:'1', fltF:'', fltV:'', fltLen:0,
          /* Com mais de um campo, o padrão é um EMBAIXO do outro. */
          sep:'linha', expr:''};
}
function labelCfg(L){
  if(!L.lbl) L.lbl=defaultLabelCfg();
  /* Invariante cartográfica: uma feição pontual nunca desaparece só porque
     outra tem o mesmo texto. A deduplicação continua disponível para linhas
     e polígonos, onde normalmente representa um nome de zona/processo. */
  if(L.gtype==='point') L.lbl.unique=false;
  return L.lbl;
}

/* ==========================================================================
   FÓRMULAS SEGURAS PARA RÓTULOS
   Sintaxe próxima da calculadora/QGIS, mas avaliada por AST próprio: nenhum
   eval/new Function e nenhum acesso a propriedades do navegador.
   ========================================================================== */
const LABEL_FORMULA_FUNCOES=new Set([
  'arredondar','abs','raiz','pot','min','max','se','coalesce','formatar',
  'maiusc','minusc','titulo','juntar','texto','numero','comprimento','trecho',
  'trocar','apara'
]);
const LABEL_FORMULA_VARIAVEIS=new Set([
  '$COMPRIM','$AREA_M2','$AREA_HA','$PERIM','$X','$Y','$Z','$ID','$LINHA',
  '$NFEIC','$CAMADA','$CRS','$VERTICES'
]);
function lfNormNome(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
function lfNumero(v){
  if(typeof v==='number')return Number.isFinite(v)?v:null;
  let s=String(v??'').trim().replace(/[\s\u00a0]/g,'');if(!s)return null;
  const vg=s.lastIndexOf(','),pt=s.lastIndexOf('.');
  if(vg>=0&&pt>=0)s=vg>pt?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'');
  else if(vg>=0){if(s.indexOf(',')!==vg)return null;s=s.replace(',','.');}
  if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(s))return null;
  const n=Number(s);return Number.isFinite(n)?n:null;
}
function lfTokeniza(expr){
  const s=String(expr??'');
  if(s.length>1200)throw new Error('A fórmula ultrapassa 1.200 caracteres');
  const out=[];let i=0;
  const add=(t,v,p=i)=>{out.push({t,v,p});if(out.length>600)throw new Error('A fórmula tem elementos demais');};
  while(i<s.length){
    const c=s[i];if(/\s/.test(c)){i++;continue;}
    if(c==="'"){
      const p=i++;let v='',fechou=false;
      while(i<s.length){
        if(s[i]==="'"&&s[i+1]==="'"){v+="'";i+=2;continue;}
        if(s[i]==="'"){i++;fechou=true;break;}
        if(s[i]==='\\'){
          const n=s[++i];if(n==null)break;
          v+=n==='n'?'\n':n==='t'?'\t':n==='r'?'\r':n;i++;continue;
        }
        v+=s[i++];
      }
      if(!fechou)throw new Error('Texto sem aspas de fechamento na posição '+(p+1));
      add('lit',v,p);continue;
    }
    if(c==='"'){
      const p=i++;let v='',fechou=false;
      while(i<s.length){
        if(s[i]==='"'&&s[i+1]==='"'){v+='"';i+=2;continue;}
        if(s[i]==='"'){i++;fechou=true;break;}
        v+=s[i++];
      }
      if(!fechou)throw new Error('Campo sem aspas de fechamento na posição '+(p+1));
      if(!v.trim())throw new Error('Nome de campo vazio na posição '+(p+1));
      add('campo',v,p);continue;
    }
    if(c==='$'){
      const p=i,m=/^\$[A-Za-z_][A-Za-z0-9_]*/.exec(s.slice(i));
      if(!m)throw new Error('Variável inválida na posição '+(i+1));
      i+=m[0].length;add('var',m[0].toUpperCase(),p);continue;
    }
    const n=/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(s.slice(i));
    if(n){const p=i;i+=n[0].length;add('lit',Number(n[0]),p);continue;}
    const id=/^[A-Za-zÀ-ÖØ-öø-ÿ_][A-Za-zÀ-ÖØ-öø-ÿ0-9_]*/.exec(s.slice(i));
    if(id){const p=i;i+=id[0].length;add('id',id[0],p);continue;}
    const op=['<=','>=','<>','!=','==','||','&&'].find(x=>s.startsWith(x,i));
    if(op){const p=i;i+=op.length;add('op',op,p);continue;}
    if('+-*/%=<>!(),'.includes(c)){const p=i++;add(c==='('||c===')'||c===','?c:'op',c,p);continue;}
    throw new Error('Símbolo não permitido na fórmula, posição '+(i+1));
  }
  add('eof','',s.length);return out;
}
function lfCompila(expr){
  const T=lfTokeniza(expr);let k=0,prof=0;
  const campos=new Set(),variaveis=new Set(),peek=()=>T[k],take=()=>T[k++];
  const erro=m=>{throw new Error(m+' (posição '+((peek()?.p||0)+1)+')');};
  const op=v=>peek().t==='op'&&peek().v===v;
  const kw=v=>peek().t==='id'&&lfNormNome(peek().v)===v;
  function prim(){
    const q=peek();
    if(q.t==='lit'){take();return {t:'lit',v:q.v};}
    if(q.t==='campo'){take();campos.add(q.v);return {t:'campo',v:q.v};}
    if(q.t==='var'){take();variaveis.add(q.v);return {t:'var',v:q.v};}
    if(q.t==='('){take();if(++prof>40)erro('Fórmula muito aninhada');const a=ou();
      if(peek().t!==')')erro('Falta fechar parêntese');take();prof--;return a;}
    if(q.t==='id'){
      const nome=lfNormNome(q.v);take();
      if(nome==='verdadeiro'||nome==='true'||nome==='sim')return {t:'lit',v:true};
      if(nome==='falso'||nome==='false')return {t:'lit',v:false};
      if(nome==='nulo'||nome==='null')return {t:'lit',v:null};
      if(peek().t!=='(')erro('Use aspas duplas para campos; identificador desconhecido: '+q.v);
      if(!LABEL_FORMULA_FUNCOES.has(nome))erro('Função não permitida: '+q.v);
      take();const a=[];
      if(peek().t!==')')for(;;){a.push(ou());if(peek().t===','){take();continue;}break;}
      if(peek().t!==')')erro('Falta fechar a função '+q.v);take();return {t:'call',n:nome,a};
    }
    erro('Valor esperado');
  }
  function un(){
    if(op('+')||op('-')||op('!')){const o=take().v;return {t:'un',o,a:un()};}
    if(kw('nao')||kw('not')){take();return {t:'un',o:'!',a:un()};}
    return prim();
  }
  function mul(){let a=un();while(op('*')||op('/')||op('%')){const o=take().v;a={t:'bin',o,a,b:un()};}return a;}
  function soma(){let a=mul();while(op('+')||op('-')){const o=take().v;a={t:'bin',o,a,b:mul()};}return a;}
  function concat(){let a=soma();while(op('||')){take();a={t:'bin',o:'||',a,b:soma()};}return a;}
  function compara(){let a=concat();while(['=','==','!=','<>','<','<=','>','>='].some(op)){
    const o=take().v;a={t:'bin',o,a,b:concat()};}return a;}
  function e(){let a=compara();while(op('&&')||kw('e')||kw('and')){take();a={t:'bin',o:'e',a,b:compara()};}return a;}
  function ou(){let a=e();while(kw('ou')||kw('or')){take();a={t:'bin',o:'ou',a,b:e()};}return a;}
  const ast=ou();if(peek().t!=='eof')erro('Trecho inesperado');
  return {expr:String(expr),ast,campos:[...campos],variaveis:[...variaveis]};
}
function lfVerdade(v){if(v==null||v==='')return false;if(typeof v==='string'&&/^(?:0|false|falso|não|nao)$/i.test(v.trim()))return false;return !!v;}
function lfCompara(a,b){const x=lfNumero(a),y=lfNumero(b);if(x!=null&&y!=null)return x===y?0:(x<y?-1:1);
  return String(a??'').localeCompare(String(b??''),'pt-BR',{numeric:true,sensitivity:'base'});}
function lfChama(n,a){
  const num=(v,d=0)=>lfNumero(v)??d;
  switch(n){
    case 'arredondar':{const c=Math.max(0,Math.min(10,Math.trunc(num(a[1])))),p=10**c;return Math.round(num(a[0])*p)/p;}
    case 'abs':return Math.abs(num(a[0]));case 'raiz':return Math.sqrt(num(a[0]));
    case 'pot':return Math.pow(num(a[0]),num(a[1]));case 'min':return Math.min(...a.map(v=>num(v)));
    case 'max':return Math.max(...a.map(v=>num(v)));case 'se':return lfVerdade(a[0])?a[1]:a[2];
    case 'coalesce':return a.find(v=>v!=null&&v!=='')??null;
    case 'formatar':{const x=lfNumero(a[0]);if(x==null)return '';const c=Math.max(0,Math.min(10,Math.trunc(num(a[1],0))));
      return x.toLocaleString('pt-BR',{minimumFractionDigits:c,maximumFractionDigits:c});}
    case 'maiusc':return String(a[0]??'').toUpperCase();case 'minusc':return String(a[0]??'').toLowerCase();
    case 'titulo':return String(a[0]??'').toLowerCase().replace(/(^|\s)\S/g,c=>c.toUpperCase());
    case 'juntar':return a.map(v=>v==null?'':String(v)).join('');case 'texto':return a[0]==null?'':String(a[0]);
    case 'numero':return lfNumero(a[0]);case 'comprimento':return String(a[0]??'').length;
    case 'trecho':return String(a[0]??'').substr(Math.max(0,Math.trunc(num(a[1],1))-1),a[2]==null?undefined:Math.max(0,Math.trunc(num(a[2]))));
    case 'trocar':return String(a[0]??'').split(String(a[1]??'')).join(String(a[2]??''));
    case 'apara':return String(a[0]??'').trim();default:throw new Error('Função não permitida: '+n);
  }
}
function lfExecuta(n,V){
  switch(n.t){
    case 'lit':return n.v;case 'campo':return V[n.v]??null;case 'var':return V[n.v]??null;
    case 'un':{const a=lfExecuta(n.a,V);if(n.o==='!')return !lfVerdade(a);const x=lfNumero(a);return x==null?null:(n.o==='-'?-x:x);}
    case 'call':return lfChama(n.n,n.a.map(x=>lfExecuta(x,V)));
    case 'bin':{
      if(n.o==='e')return lfVerdade(lfExecuta(n.a,V))&&lfVerdade(lfExecuta(n.b,V));
      if(n.o==='ou')return lfVerdade(lfExecuta(n.a,V))||lfVerdade(lfExecuta(n.b,V));
      const a=lfExecuta(n.a,V),b=lfExecuta(n.b,V);
      if(n.o==='||')return String(a??'')+String(b??'');
      if(['=','==','!=','<>','<','<=','>','>='].includes(n.o)){const c=lfCompara(a,b);
        return n.o==='='||n.o==='=='?c===0:n.o==='!='||n.o==='<>'?c!==0:n.o==='<'?c<0:n.o==='<='?c<=0:n.o==='>'?c>0:c>=0;}
      if(n.o==='+'&&(typeof a==='string'||typeof b==='string'))return String(a??'')+String(b??'');
      const x=lfNumero(a),y=lfNumero(b);if(x==null||y==null)return null;
      if(n.o==='+')return x+y;if(n.o==='-')return x-y;if(n.o==='*')return x*y;
      if(n.o==='/')return y===0?null:x/y;if(n.o==='%')return y===0?null:x%y;return null;
    }
  }
  return null;
}
function labelFormulaAmbiente(L,f,idx,pointIndex=0){
  const V=Object.create(null);Object.entries((f&&f.props)||{}).forEach(([k,v])=>V[k]=v);
  geomCamposDe(L.gtype).forEach(k=>V[k]=geomValor(L,f,k,pointIndex));
  V.$X=V.$X??geomValor(L,f,'$X',pointIndex);V.$Y=V.$Y??geomValor(L,f,'$Y',pointIndex);
  V.$Z=V.$Z??geomValor(L,f,'$Z',pointIndex);
  const i=Number.isInteger(idx)?idx:0;V.$ID=i+1;V.$LINHA=i+1;V.$NFEIC=(L.features||[]).length;
  V.$CAMADA=L.name;V.$CRS=L.crs||S.workCRS;
  V.$VERTICES=(()=>{let n=0;(function walk(g){if(!Array.isArray(g))return;if(typeof g[0]==='number'){n++;return;}g.forEach(walk);})(f&&f.geom);return n;})();
  return V;
}
function labelFormulaValida(expr,L){
  const s=String(expr||'').trim();if(!s)return {ok:true,compiled:null};
  try{
    const compiled=lfCompila(s),disponiveis=new Set((L&&L.fields||[]).map(x=>typeof x==='string'?x:x&&x.name).filter(Boolean));
    if(L)for(const f of (L.features||[]).slice(0,20))Object.keys((f&&f.props)||{}).forEach(k=>disponiveis.add(k));
    const faltam=compiled.campos.filter(k=>!disponiveis.has(k));
    if(faltam.length)return {ok:false,error:'Campo não encontrado: '+faltam.map(x=>'"'+x+'"').join(', ')};
    const vars=compiled.variaveis.filter(k=>!LABEL_FORMULA_VARIAVEIS.has(k));
    if(vars.length)return {ok:false,error:'Variável desconhecida: '+vars.join(', ')};
    return {ok:true,compiled};
  }catch(e){return {ok:false,error:e&&e.message?e.message:String(e)};}
}
function labelFormulaAvalia(L,f,expr,idx,pointIndex=0){
  const s=String(expr||'').trim();if(!s)return {ok:true,value:null};
  let C=L._labelExprCache;
  if(!C||C.expr!==s){const v=labelFormulaValida(s,L);C=L._labelExprCache=v.ok?{expr:s,compiled:v.compiled}:{expr:s,error:v.error};}
  if(C.error)return {ok:false,error:C.error};
  try{
    if(!Number.isInteger(idx)&&/(?:\$ID|\$LINHA)\b/i.test(s))idx=(L.features||[]).indexOf(f);
    let value=lfExecuta(C.compiled.ast,labelFormulaAmbiente(L,f,Number.isInteger(idx)&&idx>=0?idx:0,pointIndex));
    if(typeof value==='number'&&!Number.isFinite(value))value=null;
    if(value!=null&&String(value).length>4000)value=String(value).slice(0,4000);
    return {ok:true,value};
  }catch(e){return {ok:false,error:e&&e.message?e.message:String(e)};}
}
function labelFormulaTexto(L,f,expr,idx,pointIndex=0){
  const c=labelCfg(L);if(!labelPassaFiltro(L,f,c,pointIndex))return null;
  const r=labelFormulaAvalia(L,f,expr,idx,pointIndex);if(!r.ok){L._labelExprError=r.error;return null;}
  L._labelExprError='';let v=r.value;if(v==null||v==='')return null;
  if(typeof v==='number')v=GeoMineNumberFormat.format(v,c.dec>=0?c.dec:GeoMineNumberFormat.decimals(L));
  let t=typeof v==='boolean'?(v?'sim':'não'):String(v);
  if(c.case==='upper')t=t.toUpperCase();else if(c.case==='lower')t=t.toLowerCase();
  else if(c.case==='title')t=t.replace(/\S+/g,w=>w.charAt(0).toUpperCase()+w.slice(1).toLowerCase());
  return (c.pre||'')+t+(c.suf||'');
}
function labelAtivo(L){return !!String(labelCfg(L).expr||'').trim()||labelCampos(L).length>0;}

/* ---- r\u00f3tulos por atributo geom\u00e9trico -------------------------------------
   Campos virtuais, prefixados por $, calculados a partir da pr\u00f3pria geometria
   no CRS de trabalho. N\u00e3o entram na tabela de atributos: ao editar um v\u00e9rtice o
   valor acompanha, o que um campo gravado n\u00e3o faria.                        */
const GEOM_CAMPOS={
  '$COMPRIM':'Comprimento (m)',
  '$AREA_M2':'\u00c1rea (m\u00b2)',
  '$AREA_HA':'\u00c1rea (ha)',
  '$PERIM'  :'Per\u00edmetro (m)',
  '$RAIO'   :'Raio (m)',
  '$DIAM'   :'Di\u00e2metro (m)',
  '$X'      :'Coordenada E',
  '$Y'      :'Coordenada N',
  '$Z'      :'Cota Z (m)'
};
/* Normaliza Point/MultiPoint e mantém a ordem original. Além de impedir que
   um MultiPoint perca rótulos, aceita projetos antigos que gravaram [x,y]
   diretamente ou acrescentaram níveis extras de agrupamento. */
function pointGeomCoords(geom,out){
  out=out||[];
  if(!Array.isArray(geom))return out;
  if(geom.length>=2&&Number.isFinite(+geom[0])&&Number.isFinite(+geom[1])){
    out.push(geom);return out;
  }
  geom.forEach(g=>pointGeomCoords(g,out));
  return out;
}
function pointGeomZ(f,pointIndex=0){
  const zs=[];
  (function walk(v){
    if(Array.isArray(v)){v.forEach(walk);return;}
    /* Preserva a posição das lacunas. Removê-las deslocava o Z dos pontos
       seguintes num MultiPoint; converter null com +null ainda fabricava 0. */
    if(v==null||(typeof v==='string'&&!v.trim())){zs.push(null);return;}
    const n=Number(v);zs.push(Number.isFinite(n)?n:null);
  })(f&&f.zg);
  if(Number.isFinite(zs[pointIndex]))return zs[pointIndex];
  const p=pointGeomCoords(f&&f.geom)[pointIndex];
  const z=p&&p.length>2?p[2]:null;
  return z!=null&&!(typeof z==='string'&&!z.trim())&&Number.isFinite(+z)?+z:null;
}
function geomPts(L,f){
  const rings=(f.multi && Array.isArray(f.geom[0][0]))? f.geom : [f.geom];
  return rings.map(r=>r.map(p=>{
    if(L.crs===S.workCRS) return [p[0],p[1]];
    const w=toWGS(L.crs,p[0],p[1]); const q=fromWGS(S.workCRS,w[0],w[1]); return [q[0],q[1]];
  }));
}
/* CÍRCULO PELA GEOMETRIA: a ferramenta Círculo grava um polígono de 72
   vértices, todos à mesma distância do centro. Reconhece qualquer anel único
   assim (desenhado ou importado), com pelo menos 16 vértices bem distribuídos;
   polígono regular de poucos lados não é círculo. Editar um vértice desfaz a
   condição e o raio deixa de aparecer, em vez de mostrar um valor que não vale
   mais. Contas em coordenadas locais: em UTM o centroide perderia precisão. */
function geomCirculo(rings){
  if(!rings||rings.length!==1)return null;
  let r=rings[0];
  if(r.length>1&&Math.hypot(r[0][0]-r[r.length-1][0],r[0][1]-r[r.length-1][1])<1e-9)r=r.slice(0,-1);
  const n=r.length;if(n<16)return null;
  const ox=r[0][0],oy=r[0][1];
  let a=0,cx=0,cy=0;
  for(let i=0;i<n;i++){
    const px=r[i][0]-ox,py=r[i][1]-oy,qx=r[(i+1)%n][0]-ox,qy=r[(i+1)%n][1]-oy,c=px*qy-qx*py;
    a+=c;cx+=(px+qx)*c;cy+=(py+qy)*c;
  }
  if(!(Math.abs(a)>1e-12))return null;
  cx/=3*a;cy/=3*a;                      // a ainda é o dobro da área
  let soma=0,mn=Infinity,mx=0,lado=0;
  for(let i=0;i<n;i++){
    const d=Math.hypot(r[i][0]-ox-cx,r[i][1]-oy-cy);soma+=d;if(d<mn)mn=d;if(d>mx)mx=d;
    const j=(i+1)%n;lado=Math.max(lado,Math.hypot(r[j][0]-r[i][0],r[j][1]-r[i][1]));
  }
  const R=soma/n;
  // raio constante (0,5%) e nenhum lado acima de 1/8 da volta (arco + corda não é círculo)
  if(!(R>0)||(mx-mn)/R>0.005||lado>Math.PI*R/4)return null;
  return {R,cx:cx+ox,cy:cy+oy};
}
function geomValor(L,f,campo,pointIndex=0){
  if(campo==='$Z')return pointGeomZ(f,pointIndex);
  if(L.gtype==='point'&&(campo==='$X'||campo==='$Y')){
    const p=pointGeomCoords(f&&f.geom)[pointIndex];if(!p)return null;
    let q=[+p[0],+p[1]];
    if(L.crs!==S.workCRS){
      const w=toWGS(L.crs,q[0],q[1]);q=fromWGS(S.workCRS,w[0],w[1]);
    }
    return campo==='$X'?q[0]:q[1];
  }
  let rings;
  try{ rings=geomPts(L,f); }catch(e){ return null; }
  if(!rings.length||!rings[0].length) return null;
  const comp=r=>{ let d=0; for(let i=0;i<r.length-1;i++) d+=Math.hypot(r[i+1][0]-r[i][0], r[i+1][1]-r[i][1]); return d; };
  const area=r=>{ let a=0; for(let i=0;i<r.length;i++){ const j=(i+1)%r.length;
      a+=r[i][0]*r[j][1]-r[j][0]*r[i][1]; } return Math.abs(a)/2; };
  switch(campo){
    case '$COMPRIM': return rings.reduce((t,r)=>t+comp(r),0);
    case '$AREA_M2': return rings.reduce((t,r)=>t+area(r),0);
    case '$AREA_HA': return rings.reduce((t,r)=>t+area(r),0)/10000;
    case '$PERIM'  : return rings.reduce((t,r)=>t+comp(r)+
                        (L.gtype==='polygon'? Math.hypot(r[r.length-1][0]-r[0][0], r[r.length-1][1]-r[0][1]):0),0);
    case '$X': return rings[0][0][0];
    case '$Y': return rings[0][0][1];
    case '$RAIO': case '$DIAM':{
      if(L.gtype!=='polygon')return null;
      const c=geomCirculo(rings);
      return c?(campo==='$RAIO'?c.R:2*c.R):null;
    }
  }
  return null;
}
function geomCamposDe(gtype){
  if(gtype==='point')   return ['$X','$Y','$Z'];
  if(gtype==='line')    return ['$COMPRIM'];
  return ['$AREA_M2','$AREA_HA','$PERIM','$RAIO','$DIAM'];
}


/* Decide se a fei\u00e7\u00e3o deve receber r\u00f3tulo.
   \u2014 sem campo escolhido: rotula todas;
   \u2014 "%N": rotula quando o valor \u00e9 m\u00faltiplo de N (curvas mestras sem campo
     de classe: cota 950 com %50 entra, 945 n\u00e3o);
   \u2014 lista separada por v\u00edrgula: compara\u00e7\u00e3o textual, sem acento de caixa.   */
/* AFERIDOR DO FILTRO DE COMPRIMENTO.
   Ele pôs 200000 num campo em METROS e as isoietas têm 25.663 m — nenhuma
   feição passava, e o painel não dizia nada: parecia que o espaçamento é
   que não obedecia. Agora o próprio painel mostra quantas feições passam e
   avisa quando o corte zera tudo, com o comprimento real da maior. */
function lbAfereFiltro(){
  const el=document.getElementById('lbFltInfo'); if(!el)return;
  const L=(typeof activeLayer==='function')?activeLayer():null;
  const minL=+((document.getElementById('lbFltLen')||{}).value)||0;
  if(!L||L.gtype==='point'||!L.features||!L.features.length){ el.textContent=''; return; }
  let passam=0, maior=0;
  L.features.forEach(f=>{
    const comp=+geomValor(L,f,'$COMPRIM')||0;
    if(comp>maior)maior=comp;
    if(!minL||comp>=minL)passam++;
  });
  const fmt=v=>v>=1000?(v/1000).toFixed(1).replace('.',',')+' km':Math.round(v)+' m';
  if(minL>0 && passam===0){
    el.style.color='#e07a3a';
    el.textContent='Nenhuma feição passa: a maior tem '+fmt(maior)+
      '. Reduza o corte ou deixe 0.';
  }else{
    el.style.color='';
    el.textContent=passam+' de '+L.features.length+' feições rotuladas'+
      (minL?' · maior: '+fmt(maior):'');
  }
}
window.lbAfereFiltro=lbAfereFiltro;
function labelPassaFiltro(L, f, c, pointIndex=0){
  /* Comprimento m\u00ednimo: curva curta polui o mapa e a cota nem cabe sobre ela.
     Usa a geometria, n\u00e3o um atributo \u2014 vale mesmo em camada sem campo de
     comprimento gravado.                                                     */
  const minL=+c.fltLen||0;
  if(minL>0 && L.gtype!=='point'){
    const comp=geomValor(L,f,'$COMPRIM');
    if(comp!=null && comp<minL) return false;
  }
  const campo=(c.fltF||'').trim();
  const alvo=(c.fltV||'').trim();
  if(!campo || !alvo) return true;
  const v = campo.charAt(0)==='$' ? geomValor(L,f,campo,pointIndex) : (f.props? f.props[campo] : null);
  if(v==null || v==='') return false;
  if(alvo.charAt(0)==='%'){
    const n=parseFloat(alvo.slice(1).replace(',','.'));
    const x=parseFloat(String(v).replace(',','.'));
    if(!isFinite(n) || n===0 || !isFinite(x)) return false;
    return Math.abs(x/n - Math.round(x/n)) < 1e-6;      // m\u00faltiplo, com folga de arredondamento
  }
  const norm=t=>String(t).trim().toLowerCase();
  return alvo.split(',').map(norm).filter(Boolean).includes(norm(v));
}

/* Campos do rótulo: um OU VÁRIOS (nome + área, por exemplo). labelField
   continua sendo o primeiro, para tudo que já lia esse campo. */
function labelCampos(L){
  if(Array.isArray(L.labelFields) && L.labelFields.length) return L.labelFields.slice();
  return L.labelField? [L.labelField] : [];
}
function labelCampoEhCota(nome){
  const n=String(nome||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  return n.replace(/\$/g,'').split(/[^a-z0-9]+/).filter(Boolean).some(t=>
    t==='z'||t==='alt'||t==='altitude'||t==='height'||t.startsWith('cota')||
    t.startsWith('elev')||t.startsWith('altim'));
}
/* Valor de UM campo, já formatado (caixa, decimais, prefixo/sufixo). */
function labelNumericValue(value, grouped=false){
  if(grouped && typeof value==='string' && /^[-+]?\d{1,3}(?:\.\d{3})+$/.test(value.trim()))
    return GeoMineNumberFormat.number(value.trim().replace(/\./g,''));
  if(typeof value==='string' && /^[-+]?(?:\d+|\d{1,3}(?:\.\d{3})+),\d+(?:e[-+]?\d+)?$/i.test(value.trim()))
    return GeoMineNumberFormat.number(value.trim().replace(/\./g,'').replace(',','.'));
  return GeoMineNumberFormat.number(value);
}
function featureDisplayValue(L,f,field){
  if(field==='TEXTO'&&window.GeoMineDimensions?.isFeature(L,f))
    return GeoMineDimensions.measureText(L,f);
  return f.props?.[field];
}
function labelValor(L, f, fld, c, pointIndex=0){
  let v = fld.charAt(0)==='$' ? geomValor(L,f,fld,pointIndex) : featureDisplayValue(L,f,fld);
  if(fld==='PERFIL'&&f.profileDecor?.titulo)v=f.profileDecor.titulo;
  /* Shapefile/GeoJSON 3D pode trazer o Z na geometria, sem preencher COTA no
     DBF. Para um campo claramente altimétrico, usa esse Z apenas quando o
     atributo está vazio; um ponto realmente sem Z continua sem rótulo. */
  if((v==null||v==='')&&L.gtype==='point'&&labelCampoEhCota(fld)&&
      !L.fields?.some(fd=>fd.name===fld&&fd.rasterElevation===true))v=geomValor(L,f,'$Z',pointIndex);
  if(v==null || v==='') return null;
  if(c.dec>=0 || (fld==='COTA_TXT' && f.props?.CLASSE==='MESTRA')){
    const n=labelNumericValue(v,fld==='COTA_TXT' && f.props?.CLASSE==='MESTRA');
    const identifier=/^(?:\$?ID|FID|OBJECTID|OID|COD_IMOVEL)$/i.test(fld) ||
      (typeof v==='string' && /^[-+]?0\d/.test(v.trim()) && L.fields?.some(fd=>fd.name===fld&&fd.type==='C'));
    if(n!==null && !identifier)v=GeoMineNumberFormat.format(n,c.dec>=0?c.dec:GeoMineNumberFormat.decimals(L));
  }else if(fld.charAt(0)==='$'&&typeof v==='number'&&fld!=='$ID')v=GeoMineNumberFormat.format(v,GeoMineNumberFormat.decimals(L));
  else v=GeoMineNumberFormat.field(L,fld,v);
  let t=String(v);
  if(c.case==='upper') t=t.toUpperCase();
  else if(c.case==='lower') t=t.toLowerCase();
  else if(c.case==='title') t=t.replace(/\S+/g, w=>w.charAt(0).toUpperCase()+w.slice(1).toLowerCase());
  return t;
}
/* Aplica formato ao(s) valor(es). Com mais de um campo, o padrão é UM EMBAIXO
   DO OUTRO (\n); o separador pode virar " · " ou " — " na janela de rótulos.
   Prefixo e sufixo envolvem o conjunto, não cada linha. */
function labelText(L, f, idx, pointIndex=0){
  const c=labelCfg(L),expr=String(c.expr||'').trim();
  if(expr)return labelFormulaTexto(L,f,expr,idx,pointIndex);
  const campos=labelCampos(L); if(!campos.length) return null;
  if(!labelPassaFiltro(L,f,c,pointIndex)) return null;      // feição fora do filtro: sem rótulo
  const partes=[];
  campos.forEach(fld=>{ const t=labelValor(L,f,fld,c,pointIndex); if(t!=null) partes.push(t); });
  if(!partes.length) return null;
  const sep = (c.sep==null||c.sep==='linha') ? '\n'
            : (c.sep==='ponto' ? ' · ' : c.sep==='traco' ? ' — ' : c.sep==='espaco' ? ' ' : '\n');
  return (c.pre||'')+partes.join(sep)+(c.suf||'');
}
/* Rótulo em HTML: a quebra de linha do texto vira <br> (o esc() sozinho
   mostraria o \n como espaço e as linhas colariam). */
function labelHTML(txt){
  return String(txt).split('\n').map(l=>esc(l)).join('<br>');
}

/* Quando várias zonas/feições pertencem ao mesmo processo ANM, a
   classificação continua individual, mas o nome aparece uma única vez.
   A maior geometria do grupo é usada para posicionar o rótulo. Linhas no
   modo "curva" conservam a repetição própria de estaqueamento/cotas. */
function labelUniqueSet(L){
  const c=labelCfg(L);
  /* Ponto é uma observação individual: dois pontos com a mesma cota, tipo ou
     nome continuam sendo dois dados e ambos precisam aparecer. */
  if(L.gtype==='point')return null;
  /* Uma linha com repetição explícita precisa conservar todos os pontos de
     estaqueamento, mesmo quando a posição escolhida é acima/abaixo/deslocada.
     A opção "nomes iguais somente uma vez" continua valendo para linhas sem
     repetição e para as demais geometrias. */
  const repeteLinha=L.gtype==='line'&&(+c.rep||0)>0;
  if(c.unique===false || repeteLinha || (c.place==='curva'&&!c.lineOrientationSet))return null;
  const best=new Map();
  for(let idx=0;idx<(L.features||[]).length;idx++){
    const f=L.features[idx];
    if(!f||!f.geom||!featureVisible(L,f))continue;
    const txt=labelText(L,f,idx);if(txt==null)continue;
    let score=1;
    if(L.gtype==='polygon')score=+geomValor(L,f,'$AREA_M2')||1;
    else if(L.gtype==='line')score=+geomValor(L,f,'$COMPRIM')||1;
    const key=String(txt).trim().toLocaleLowerCase('pt-BR'),old=best.get(key);
    if(!old||score>old.score)best.set(key,{f,score});
  }
  return new Set([...best.values()].map(x=>x.f));
}

/* Pontos de r\u00f3tulo ao longo de uma linha, no estilo de curva de n\u00edvel.
   Devolve [{ll,ang}] com a lat/lng e o \u00e2ngulo do tra\u00e7ado naquele ponto.
   Com rep=0 devolve um \u00fanico r\u00f3tulo no meio; com rep>0 devolve um a cada
   rep metros, o que evita tanto o amontoado quanto a linha sem cota.       */
/* Marca que o campo de espaçamento está sendo digitado. Vale por 700 ms
   depois da última tecla; nesse intervalo labelPontosCurva aplica o piso de
   30%, e depois redesenha já com o valor cheio. */
function lbRepDigitando(){
  S._lbDigitando=true;
  clearTimeout(S._lbRepT);
  S._lbRepT=setTimeout(()=>{
    S._lbDigitando=false;
    try{ if(typeof aplicaLabelVivo==='function')aplicaLabelVivo();
         else if(typeof redraw==='function')redraw();
         else if(typeof refreshUI==='function')refreshUI(); }catch(e){}
  },700);
}
window.lbRepDigitando=lbRepDigitando;
function labelPontosCurva(L, f, repM){
  const dimension=globalThis.GeoMineDimensions?.labelPoint(L,f);if(dimension)return [dimension];
  const rings=(f.multi && Array.isArray(f.geom[0][0]))? f.geom : [f.geom];
  const out=[];
  /* ESPAÇAMENTO VALE PARA A FEIÇÃO INTEIRA, NÃO PARA CADA PARTE.
     A isoieta dele tem 14 partes; como cada parte recebia sua própria série
     de rótulos, pedir 10 km entregava um rótulo a cada ~3 km — o comprimento
     médio das partes. Agora a distância corre ACUMULADA por todas as partes:
     saltoAcum guarda quanto já foi percorrido e cada parte só recebe rótulo
     onde a régua global cair dentro dela. */
  /* 1ª passada: comprimento de cada parte, no CRS de trabalho, para saber o
     comprimento da FEIÇÃO antes de distribuir os rótulos. */
  const compParte=rings.map(r0=>{
    if(!r0||r0.length<2)return 0;
    const fech=L.gtype==='polygon'&&r0.length>2&&
      (r0[0][0]!==r0[r0.length-1][0]||r0[0][1]!==r0[r0.length-1][1]);
    const r=fech?r0.concat([r0[0]]):r0;
    let t=0;
    for(let i=0;i<r.length-1;i++){
      let a=r[i],b=r[i+1];
      if(L.crs!==S.workCRS){
        const wa=toWGS(L.crs,a[0],a[1]), qa=fromWGS(S.workCRS,wa[0],wa[1]);
        const wb=toWGS(L.crs,b[0],b[1]), qb=fromWGS(S.workCRS,wb[0],wb[1]);
        a=qa; b=qb;
      }
      t+=Math.hypot(b[0]-a[0], b[1]-a[1]);
    }
    return t;
  });
  const compFeic=compParte.reduce((s,v)=>s+v,0);
  const iMaior=compParte.indexOf(Math.max(...compParte));
  /* alvos GLOBAIS: a régua corre pela feição inteira */
  const TETO=2000;
  let passoG = repM>0 ? repM : 0;
  if(passoG>0 && compFeic/passoG>TETO) passoG=compFeic/TETO;
  const alvosG=[];
  if(passoG>0) for(let s=passoG/2; s<compFeic; s+=passoG) alvosG.push(s);
  let acumFeic=0, iRing=-1;
  rings.forEach(r0=>{
    iRing++;
    if(!r0 || r0.length<2) return;
    /* Em polígonos, o rótulo acompanha o perímetro. Fecha também os anéis
       importados sem repetir explicitamente o primeiro vértice no final. */
    const fechado=L.gtype==='polygon'&&r0.length>2&&
      (r0[0][0]!==r0[r0.length-1][0]||r0[0][1]!==r0[r0.length-1][1]);
    const r=fechado?r0.concat([r0[0]]):r0;
    // comprimento acumulado no CRS de trabalho (metros)
    const M=r.map(p=>{ if(L.crs===S.workCRS) return [p[0],p[1]];
      const w=toWGS(L.crs,p[0],p[1]); const q=fromWGS(S.workCRS,w[0],w[1]); return [q[0],q[1]]; });
    const segL=[]; let tot=0;
    for(let i=0;i<M.length-1;i++){ const d=Math.hypot(M[i+1][0]-M[i][0], M[i+1][1]-M[i][1]);
      segL.push(d); tot+=d; }
    if(tot<=0) return;
    /* PISO removido a pedido dele: os 30% valem só como sugestão inicial do
       campo, não como teto. O valor digitado manda.
       Digitar "200" passa por "2", e nesse instante uma feição de
       quilômetros pediria milhares de rótulos e a tela travaria antes do
       "00". Enquanto o campo está sendo digitado (S._lbDigitando, ligado
       pelo ouvinte de #lbRep e desligado ~700 ms depois da última tecla),
       o passo tem piso de 30% do comprimento — no máximo 3 rótulos por
       feição. Passada a digitação, o valor dele vale INTEGRALMENTE.
       Resta só uma trava de sobrevivência (TETO), para que um valor
       absurdo não congele o app de vez. */
    let alvos;
    if(passoG>0){
      /* alvos globais que caem DENTRO desta parte, convertidos para a régua
         local da parte */
      alvos=alvosG.filter(s=>s>=acumFeic && s<acumFeic+tot).map(s=>s-acumFeic);
      acumFeic+=tot;
    }else{
      /* sem repetição: UM rótulo por feição, na parte mais longa */
      alvos=(iRing===iMaior)?[tot/2]:[];
      acumFeic+=tot;
    }
    if(!alvos.length) return;
    let acc=0,i=0;
    alvos.forEach(sAlvo=>{
      while(i<segL.length && acc+segL[i]<sAlvo){ acc+=segL[i]; i++; }
      if(i>=segL.length) i=segL.length-1;
      const t=segL[i]>0 ? (sAlvo-acc)/segL[i] : 0;
      const a=r[i], b=r[i+1];
      const px=a[0]+(b[0]-a[0])*t, py=a[1]+(b[1]-a[1])*t;
      const w=toWGS(L.crs,px,py);
      if(!Array.isArray(w)||!Number.isFinite(w[0])||!Number.isFinite(w[1]))return;
      // \u00e2ngulo no plano do CRS de trabalho, convertido para o sentido da tela
      const dA=M[i], dB=M[i+1];
      let ang=Math.atan2(-(dB[1]-dA[1]), dB[0]-dA[0])*180/Math.PI;
      if(ang>90) ang-=180; else if(ang<-90) ang+=180;   // mant\u00e9m o texto leg\u00edvel
      out.push({ll:[w[1],w[0]], pt:[px,py], ang,ring:r,segment:i});
    });
  });
  return out;
}

let curveLabelId=0;
let curveMeasureContext;
function curveLabelWidth(text,config,size) {
  curveMeasureContext ||= document.createElement('canvas').getContext('2d');
  const ctx=curveMeasureContext;
  const italic=config.style.includes('italic')?'italic':'normal';
  const weight=config.style.includes('bold')?'700':'400';
  // Measure at the same relative size in screen pixels and in layout millimetres.
  ctx.font=italic+' '+weight+' 100px '+config.font;
  let width=0;
  for(const line of String(text).split('\n'))width=Math.max(width,ctx.measureText(line).width);
  return (width*.005+.45)*size;
}

// Extract a centred portion of this part in the coordinates of the actual display.
function curveLabelPath(sample,project,half) {
  const ring=sample.ring;
  if(!ring || !(half>0))return null;
  const centre=project(sample.pt), last=ring.length-1;
  if(!centre.every(Number.isFinite))return null;
  const closed=last>1 && ring[0][0]===ring[last][0] && ring[0][1]===ring[last][1];
  function side(start,dir) {
    const points=[];
    let prev=centre, remaining=half, idx=start, travelled=0;
    // A closed path may cross its seam. Do not pile letters onto a second lap.
    for(let visited=0;visited<=last;visited++,idx+=dir) {
      if(idx<0 || idx>last){
        if(!closed)break;
        idx=idx<0?last-1:1;
      }
      const p=project(ring[idx]),length=Math.hypot(p[0]-prev[0],p[1]-prev[1]);
      if(!Number.isFinite(length))return null;
      if(length<1e-8)continue;
      if(length>=remaining){
        const t=remaining/length;
        points.push([prev[0]+t*(p[0]-prev[0]),prev[1]+t*(p[1]-prev[1])]);
        return points;
      }
      remaining-=length;travelled+=length;points.push(p);prev=p;
    }
    // Short open features keep their terminal direction beyond the last vertex.
    if(closed || !travelled)return null;
    const before=points.length>1?points[points.length-2]:centre;
    const t=remaining/Math.hypot(prev[0]-before[0],prev[1]-before[1]);
    points.push([prev[0]+t*(prev[0]-before[0]),prev[1]+t*(prev[1]-before[1])]);
    return points;
  }
  const left=side(sample.segment,-1),right=side(sample.segment+1,1);
  if(!left || !right)return null;
  const points=left.reverse().concat([centre],right);
  const a=points[0],b=points[points.length-1],dx=b[0]-a[0],dy=b[1]-a[1];
  if(Math.hypot(dx,dy)<half*.4)return null; // a very tight turn is more legible on its tangent
  if(dx<0 || (Math.abs(dx)<1e-8 && dy>0))points.reverse();
  return points.map((p,i)=>(i?'L':'M')+p[0].toFixed(3)+' '+p[1].toFixed(3)).join('');
}
function curveLabelSVG(path,text,c,size,strokeWidth) {
  const id='gm-label-path-'+(++curveLabelId);
  const attr=v=>esc(String(v)).replace(/"/g,'&quot;');
  const lines=String(text).split('\n');
  const body=lines.map((line,i)=>{
    const dy=(.34+(i-(lines.length-1)/2)*1.15)*size;
    return '<text dy="'+dy.toFixed(3)+'"><textPath href="#'+id+'" xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="#'+id+
      '" text-anchor="middle" startOffset="50%" xml:space="preserve">'+esc(line)+'</textPath></text>';
  }).join('');
  return '<defs><path id="'+id+'" d="'+path+'"/></defs><g font-family="'+attr(c.font)+'" font-size="'+size+
    '" font-weight="'+(c.style.includes('bold')?'700':'400')+'" font-style="'+(c.style.includes('italic')?'italic':'normal')+
    '" fill="'+attr(c.color)+'" stroke="'+(strokeWidth>0?attr(c.halo):'none')+'" stroke-width="'+strokeWidth+
    '" stroke-linejoin="round" paint-order="stroke fill">'+body+'</g>';
}
function curveMapMarker(L,f,sample,text,c,pane,px,offset) {
  const rotate=String(c.rot??'1')!=='0';
  const dimension=!!window.GeoMineDimensions?.isFeature(L,f);
  if(dimension){
    const marker=L2.marker(sample.ll,{interactive:true,keyboard:true,pane,
      icon:L2.divIcon({className:'gc-label gm-dimension-label',iconSize:[0,0],
        html:'<div class="gm-dimension-text" style="'+GeoMineDimensions.mapTextStyle(c,GeoMineDimensions.mapAngle(L.crs,sample),text,px)+'">'+labelHTML(text)+'</div>'})});
    GeoMineDimensions.registerLabel(L,f,marker);return marker;
  }
  const tangent=rotate?' rotate('+sample.ang.toFixed(1)+'deg)':'';
  const flat='<div style="'+labelCSS(c,px)+
    ';transform:translate(-50%,-50%)'+offset+tangent+';white-space:nowrap;text-align:center;line-height:1.15">'+labelHTML(text)+'</div>';
  const follow=rotate && c.place==='curva' && sample.ring;
  const marker=L2.marker(sample.ll,{interactive:false,keyboard:false,pane,
    icon:L2.divIcon({className:'gc-label',iconSize:[0,0],html:follow?'':flat})});
  if(follow){
    function paint(){
      const element=marker.getElement();
      if(!element)return;
      const zoom=map.getZoom(),origin=map.project(sample.ll,zoom);
      const project=p=>{
        const w=toWGS(L.crs,p[0],p[1]);
        const screen=map.project([w[1],w[0]],zoom);
        return [screen.x-origin.x,screen.y-origin.y];
      };
      const path=curveLabelPath(sample,project,curveLabelWidth(text,c,px));
      element.innerHTML=path?'<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1" style="position:absolute;left:0;top:0;overflow:visible;pointer-events:none">'+
        curveLabelSVG(path,text,c,px,2*(+c.haloW||0))+'</svg>':flat;
    }
    marker.on('add',()=>{
      paint();map.on('zoomend',paint);
      if(document.fonts?.status==='loading')
        document.fonts.ready.then(()=>{if(marker.getElement()?.isConnected)paint();});
    })
          .on('remove',()=>map.off('zoomend',paint));
  }
  return marker;
}


function largeLineLabels(L,pane) {
  const group=L2.layerGroup(),c=labelCfg(L),unique=labelUniqueSet(L);
  const px=Math.max(7,(+c.size||8)*1.35);
  function paint(){
    group.clearLayers();
    const bounds=map.getBounds().pad(.06), dots=new Set(),mapSize=map.getSize();
    const maxLabels=Math.min(600,Math.max(80,Math.ceil(mapSize.x*mapSize.y/1600)));
    const [dx,dy]=c.place==='curva'?[0,0]:labelShift(c);
    const offset=(dx||dy)?' translate('+dx*3+'px,'+dy*3+'px)':'';
    const along=c.place==='curva'||c.rep>0;
    let n=0;
    for(let idx=0;idx<L.features.length && n<maxLabels;idx++){
      const f=L.features[idx],line=L._vertexPaths.get(f);
      const box=line?.getBounds();
      if(!box?.isValid() || !bounds.intersects(box) || (unique && !unique.has(f)))continue;
      const text=labelText(L,f,idx);
      if(text==null)continue;
      let samples;
      if(along||window.GeoMineDimensions?.isFeature(L,f))samples=labelPontosCurva(L,f,+c.rep||0);
      else{
        const p=labelAnchorPt(L,f);
        if(!p)continue;
        const w=toWGS(L.crs,p[0],p[1]);
        samples=[{ll:[w[1],w[0]],ang:0}];
      }
      for(const sample of samples){
        if(n>=maxLabels)break;
        if(!bounds.contains(sample.ll))continue;
        const p=map.latLngToContainerPoint(sample.ll);
        const cell=Math.floor(p.x/(3*px))+','+Math.floor(p.y/(1.5*px));
        if(dots.has(cell))continue;
        dots.add(cell);n++;
        group.addLayer(curveMapMarker(L,f,sample,text,c,pane,px,offset));
      }
    }
  }
  group.on('add',()=>{paint();map.on('moveend',paint);})
       .on('remove',()=>{map.off('moveend',paint);group.clearLayers();});
  return group;
}

/* Ponto de ancoragem do rótulo, no CRS da camada */

window.GeoMineRotuloAgua = (() => {
  const formula = "'Água represada\\nVolume ' || formatar(\"VOLAGUA_M3\", 2) || ' m³\\nÁrea ' || formatar(\"AREA_M2\", 2) || ' m²'";

  function posicionar(poligonos, preferido) {
    // O centro da célula indicada a montante permanece estável ao alterar o nível.
    if (preferido && Number.isFinite(preferido[0]) && Number.isFinite(preferido[1])) {
      for (const aneis of poligonos) {
        if (aneis.length && measurePointInRing(preferido, aneis[0]) &&
            !aneis.slice(1).some(ilha => measurePointInRing(preferido, ilha))) {
          return preferido.slice(0, 2);
        }
      }
    }

    // Para geometria editada ou semente fora deste componente, intersecta a
    // seção horizontal da margem com todas as ilhas e escolhe o vão mais largo.
    let melhor = null, maiorLargura = 0;
    for (const aneis of poligonos) {
      if (!aneis[0]?.length) continue;
      let minY = Infinity, maxY = -Infinity;
      for (const p of aneis[0]) {
        minY = Math.min(minY, p[1]);
        maxY = Math.max(maxY, p[1]);
      }
      const meio = (minY + maxY) / 2;
      let abaixo = minY, acima = maxY;
      for (const anel of aneis) for (const p of anel) {
        if (p[1] <= meio && p[1] > abaixo) abaixo = p[1];
        if (p[1] > meio && p[1] < acima) acima = p[1];
      }
      if (!(acima > abaixo)) continue;
      const y = (abaixo + acima) / 2, xs = [];
      for (const anel of aneis) {
        for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
          const a = anel[j], b = anel[i];
          if ((a[1] > y) !== (b[1] > y)) {
            xs.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
          }
        }
      }
      xs.sort((a, b) => a - b);
      for (let i = 1; i < xs.length; i += 2) {
        const largura = xs[i] - xs[i - 1];
        if (largura > maiorLargura) {
          maiorLargura = largura;
          melhor = [(xs[i] + xs[i - 1]) / 2, y];
        }
      }
    }
    return melhor;
  }

  function configurar(camada, ponto) {
    const obra = camada.src?.barragem;
    if (obra?.tipo !== 'agua' || camada.gtype !== 'polygon') return;
    const poligonos = camada.features.map(f => f.multi ? f.geom : [f.geom]);
    obra.rotuloAgua = { crs: camada.crs, ponto: posicionar(poligonos, ponto) };
    Object.assign(labelCfg(camada), { expr: formula, onMap: true, unique: true });
  }

  function visivel(camada) {
    if (!camada?.src?.barragem?.rotuloAgua || !treeNodeShown({o: camada})) return false;
    const cfg = labelCfg(camada);
    return cfg.onMap !== false && String(cfg.expr || '').trim() === formula &&
      camada.features.some((f, i) => featureVisible(camada, f) && labelText(camada, f, i) != null);
  }

  return { configurar, posicionar, visivel };
})();

function labelAnchorPt(L, f){
  const rotuloAgua = L.src?.barragem?.rotuloAgua;
  if (rotuloAgua && L.gtype === 'polygon') {
    const aneis = f.multi ? f.geom : [f.geom];
    const preferido = rotuloAgua.crs === L.crs ? rotuloAgua.ponto : null;
    const interno = GeoMineRotuloAgua.posicionar([aneis], preferido);
    if (interno) return interno;
  }
  const rings=(f.multi && Array.isArray(f.geom[0][0])) ? f.geom : [f.geom];
  if(L.gtype==='point') return f.geom[0];
  const pts=rings.flat();
  if(!pts.length) return null;
  if(L.gtype==='polygon'){
    // centroide da maior anel (média simples — robusta o bastante p/ rótulo)
    let big=rings[0];
    if(rings.length>1){ let ba=-1;
      rings.forEach(r=>{ const a=Math.abs(polyArea2(r)); if(a>ba){ba=a; big=r;} }); }
    let sx2=0, sy2=0;
    big.forEach(p=>{ sx2+=p[0]; sy2+=p[1]; });
    return [sx2/big.length, sy2/big.length];
  }
  // linha: ponto do meio
  const r=rings[0];
  return r[Math.floor(r.length/2)] || r[0];
}
function polyArea2(r){ let a=0; for(let i=0,j=r.length-1;i<r.length;j=i++) a+=(r[j][0]*r[i][1]-r[i][0]*r[j][1]); return a/2; }
/* Deslocamento vertical/horizontal segundo a opção de posição */
function labelShift(c){
  let dx=+c.dx||0, dy=+c.dy||0;
  if(c.place==='above')  dy-=1.2;
  if(c.place==='below')  dy+=1.2;
  if(c.place==='offset'){ dx+=1.0; dy-=0.8; }
  return [dx,dy];
}
/* CSS do rótulo no mapa (px) — o halo vira text-shadow em 4 direções */
function labelCSS(c, px){
  const w=+c.haloW||0;
  const sh = w>0
    ? [`-${w}px 0 ${c.halo}`,`${w}px 0 ${c.halo}`,`0 -${w}px ${c.halo}`,`0 ${w}px ${c.halo}`,
       `-${w}px -${w}px ${c.halo}`,`${w}px ${w}px ${c.halo}`].join(',')
    : 'none';
  const it=c.style.includes('italic')?'italic':'normal';
  const bd=c.style.includes('bold')?'700':'400';
  return `font-family:${c.font};font-style:${it};font-weight:${bd};font-size:${px}px;`+
         `color:${c.color};text-shadow:${sh};white-space:nowrap`;
}

/* aplica hachura ao path SVG do Leaflet (mapa) */
/* CSS do quadradinho de amostra no painel de camadas — reflete o estilo real:
   sem preenchimento = vazado (só o contorno); hachura = listra indicativa. */
/* Um estilo aplicado com o pincel só representa a classe inteira quando as
   feições exibidas concordam. As propriedades divergentes vêm da simbologia da classe. */
function commonLegendStyles(layer,features){
  if(!features||(layer.gtype!=='line'&&layer.gtype!=='polygon'))return null;
  let samples=null;
  for(const f of features){
    if(window.GeoMineFeatureStyleBrush?.has(layer,f)){samples=new Map();break;}
  }
  if(!samples)return null;
  for(const f of features){
    if(!f?.geom||!featureVisible(layer,f))continue;
    const key=classOf(layer,f),style=featureStyle(layer,f),common=samples.get(key);
    if(!common){samples.set(key,{...style});continue;}
    for(const prop of Object.keys(common)){
      if(common[prop]!==style[prop])delete common[prop];
    }
  }
  return samples;
}
/* Miniatura da camada/classe. Para PONTO, desenha o próprio símbolo em SVG —
   a caixinha colorida genérica não representa a feição (era a queixa: painel
   e legenda diferentes do mapa).                                            */
function swatchHTML(L, item, featureStyles){
  if(L.gtype==='point'){
    const cfg=ptCfg(L);
    const shape=(item&&item.shape)||cfg.shape||'circle';
    const co=(item&&item.color)||L.sym.color;
    const st=(item&&(item.stroke||item.color))||L.sym.stroke||co;
    const wt=(item&&item.weight)??L.sym.weight??1.5;
    const params=(item&&item.symbolParams)||cfg.symbolParams||null;
    const def=PT_SYMS[shape]||PT_SYMS.circle;
    return `<span class="swatch" style="background:#fff;display:flex;align-items:center;justify-content:center">`+
      ptSVG({shape,size:13,rot:0,dip:null,params,def}, co, st, wt)+`</span>`;
  }
  if(L.gtype==='line'){
    const it={...(item||L.sym),...featureStyles?.get(item||null)};
    const co=it.stroke||it.color, wt=Math.min(4, it.weight??layerStrokeWeight(L));
    const dash=(it.dash??L.sym.dash)||'';
    return `<span class="swatch" style="background:#fff;display:flex;align-items:center;justify-content:center">`+
      `<svg width="12" height="12" viewBox="0 0 12 12">`+
      `<line x1="1" y1="10" x2="11" y2="2" stroke="${co}" stroke-width="${wt}" `+
      (dash?`stroke-dasharray="${dash}" `:'')+`stroke-linecap="round"/>`+
      (window.GeoMineLineArrows?GeoMineLineArrows.svg([1,10],[11,2],{...GeoMineLineArrows.style(it,L.sym),arrowSize:4},co,Math.min(wt,1.3)): '')+`</svg></span>`;
  }
  const it=item||L.sym;
  const style={color:it.color,stroke:it.stroke||it.color||L.sym.stroke,hatch:it.hatch??L.sym.hatch,
    fill:it.fill??L.sym.fill,weight:it.weight??L.sym.weight,dash:it.dash??L.sym.dash,...featureStyles?.get(item||null)};
  const background=swatchCSS(style,style.color);
  const weight=Number(style.weight??layerStrokeWeight(L)),dash=dashValues(style.dash).join(' ');
  if(weight<=0)return `<span class="swatch" style="${background};border:0"></span>`;
  if(!dash)return `<span class="swatch" style="${background}"></span>`;
  const width=Math.min(3,Math.max(0.5,weight)),inset=width/2,size=20-width;
  return `<span class="swatch" style="display:flex;align-items:center;justify-content:center;border:0;background:transparent">`+
    `<svg width="100%" height="100%" viewBox="0 0 20 20" aria-hidden="true" style="${background};border:0">`+
    `<rect x="${inset}" y="${inset}" width="${size}" height="${size}" fill="none" stroke="${style.stroke||style.color}" stroke-width="${width}" stroke-dasharray="${dash}"/></svg></span>`;
}
function swatchCSS(sym, cor){
  const c = cor || sym.color;
  const h = sym.hatch;
  /* Cor sólida com 0% de opacidade também é "sem preenchimento". Sem o valor
     informado (amostras que não trazem `fill`) vale a cor cheia, como antes. */
  const vazado = (!h||h==='solid') && sym.fill!=null && sym.fill!=='' && !(+sym.fill>0);
  if(h==='none'||vazado)
    return `background:transparent;border:2px solid ${sym.stroke||c};box-sizing:border-box`;
  if(h && h!=='solid')
    return `background:repeating-linear-gradient(45deg, ${c} 0 2px, transparent 2px 4px);`+
           `border:1px solid ${sym.stroke||c};box-sizing:border-box`;
  return `background:${c}`;
}

function applyHatch(layer, st){
  if(!layer._path) return;
  const p=layer._path;
  if(!(layer instanceof L.Polygon)) return;   // linha não tem preenchimento
  /* Sem preenchimento visível — hachura "nenhuma" ou cor sólida com 0% de
     opacidade — fica só o contorno. Esse polígono é criado com fill:false
     (o interior não captura cliques) e o Leaflet, nesse caso, não escreve
     fill-opacity: repor a cor aqui deixava o interior 100% opaco justamente
     com a barra em 0% (print de 21/11/2026). */
  if(st.hatch==='none'||!polygonFillVisible(st)){ p.setAttribute('fill','none'); p.setAttribute('fill-opacity','0'); return; }
  if(st.hatch==='solid'||!st.hatch){ p.setAttribute('fill',st.color); return; }
  const tpl=PATTERN_TPL[st.hatch];
  if(!tpl){ p.setAttribute('fill',st.color); return; }
  const hs=Math.max(.25,Math.min(8,+st.hatchScale||1));
  const pid='pat_'+st.hatch+'_'+st.color.replace('#','')+'_'+String(hs).replace('.','_')+hatchVariantKey(st.hatchWeight,st.hatchAngle);
  let defs=document.getElementById('hatchLive');
  if(!defs){ const svg=document.getElementById('hatchDefs');
    defs=document.createElementNS(SVGNS,'defs'); defs.id='hatchLive'; svg.appendChild(defs); }
  if(!document.getElementById(pid)){
    const pat=document.createElementNS(SVGNS,'pattern');
    pat.setAttribute('id',pid); pat.setAttribute('width',tpl.w*hs); pat.setAttribute('height',tpl.h*hs);
    pat.setAttribute('patternUnits','userSpaceOnUse');
    const giro=hatchAngleOf(st.hatchAngle);if(giro)pat.setAttribute('patternTransform',`rotate(${-giro})`);
    pat.innerHTML=`<g transform="scale(${hs})">${hatchBodyAtSpacing(tpl,st.color,hs,st.hatchWeight)}</g>`;
    defs.appendChild(pat);
  }
  p.setAttribute('fill',`url(#${pid})`);
  p.setAttribute('fill-opacity',st.absoluteFillOpacity?String(st.fill):'1');
}

/* Converter geometria da camada (no CRS dela) p/ latlngs Leaflet */
function featToLatLngs(L, f){
  const ok=q=>Array.isArray(q)&&Number.isFinite(q[0])&&Number.isFinite(q[1]);
  const conv=pt=>{
    if(!ok(pt))return null;
    const w=toWGS(L.crs,pt[0],pt[1]);
    return ok(w)?[w[1],w[0]]:null;
  };
  /* BLINDAGEM: valida também o RESULTADO da reprojeção. Coordenadas nulas
     salvas em um projeto não podem chegar ao Leaflet nem como geometria,
     nem como rótulo, seleção, enquadramento ou cálculo de limites. */
  if(L.gtype==='point')return (f.geom||[]).map(conv).filter(ok);
  if(f.multi && Array.isArray(f.geom[0][0]))
    return f.geom.map(r=>(r||[]).map(conv).filter(ok)).filter(r=>r.length>1);
  let g=f.geom||[];
  if(g.length&&Array.isArray(g[0])&&Array.isArray(g[0][0])){
    /* anel aninhado sem multi: usa o maior */
    let maior=g[0];
    for(const an of g)if(Array.isArray(an)&&an.length>maior.length)maior=an;
    g=maior;
  }
  return g.map(conv).filter(ok);
}
/* Uma feição SHP pode ser multipartes: vários polígonos/linhas independentes
   compartilham uma única linha de atributos. Para edição pontual, tratamos a
   parte geométrica clicada como uma seleção própria, sem desmembrar os dados. */
function featPartesLatLng(L,f){
  const lls=featToLatLngs(L,f);
  if(L.gtype==='point') return lls.map(q=>[q]);
  return (f.multi&&Array.isArray(lls?.[0]?.[0]))?lls:[lls];
}
function featParteMaisProxima(L,f,latlng){
  if(window.GeoMineDimensions?.isFeature(L,f))return null;
  if(!map||!f||!latlng)return null;
  const ps=featPartesLatLng(L,f);
  if(ps.length<=1)return null;
  const p0=map.latLngToContainerPoint(latlng);let bi=0,bd=Infinity;
  ps.forEach((r,ri)=>{
    if(!r||!r.length)return;
    if(L.gtype==='point'){
      const p=map.latLngToContainerPoint(r[0]);
      const d=(p.x-p0.x)**2+(p.y-p0.y)**2;if(d<bd){bd=d;bi=ri;}return;
    }
    const n=r.length+(L.gtype==='polygon'&&r.length>2?1:0);
    for(let i=1;i<n;i++){
      const a=map.latLngToContainerPoint(r[i-1]),b=map.latLngToContainerPoint(r[i%r.length]);
      const dx=b.x-a.x,dy=b.y-a.y,den=dx*dx+dy*dy;
      let t=den?((p0.x-a.x)*dx+(p0.y-a.y)*dy)/den:0;t=Math.max(0,Math.min(1,t));
      const d=(a.x+t*dx-p0.x)**2+(a.y+t*dy-p0.y)**2;
      if(d<bd){bd=d;bi=ri;}
    }
  });
  return bi;
}
function selParteValida(q,L,f){
  if(window.GeoMineDimensions?.isFeature(L,f))return false;
  return !!(q&&Number.isInteger(q.partIdx)&&f&&(
    (L.gtype==='point'&&Array.isArray(f.geom)&&f.geom.length>1)||
    (f.multi&&Array.isArray(f.geom?.[0]?.[0])&&f.geom.length>1)));
}
function apagarSelecao(q,semConfirmar){
  const L=q&&(q.layer||S.layers.find(x=>x.id===q.layerId)),f=L&&L.features[q.idx];
  if(!L||!f)return false;
  if(typeof canEditLayer==='function'&&!canEditLayer(L,false)){canEditLayer(L,true);return false;}
  const parte=selParteValida(q,L,f);
  if(parte){
    const antes=JSON.parse(JSON.stringify(f));
    f.geom.splice(q.partIdx,1);
    undoPush({t:'featpart',L,idx:q.idx,before:antes});
    toast('Parte geométrica apagada; os demais polígonos foram preservados (Ctrl+Z desfaz)');
  }else{
    undoPush({t:'featdel',L,feat:f,idx:q.idx});L.features.splice(q.idx,1);
    toast('Feição apagada (Ctrl+Z desfaz)');
  }
  S.selFeat=null;clearVertices();drawLayer(L);refreshUI();return true;
}
function attachFactories(L){ /* compat: fábricas agora inline em drawLayer */ }
/* Explicit CAD hatches are ordinary vector strokes, independent from the
   SVG fill-pattern shortcut. Read only XY and split unreadable gaps instead
   of drawing a bridge across them; source XYZ/segments remain untouched. */
function cadHatchRenderStyle(h,st={}){
  const weight=Number(h?.weight??1),opacity=Number(st.absoluteFillOpacity?st.fill:h?.opacity??1),featureOpacity=Number(st.opacity??1);
  return {color:h?.color||st.stroke||st.color||'#111111',
    weight:Number.isFinite(weight)?Math.max(0,weight):1,
    opacity:(Number.isFinite(opacity)?Math.max(0,Math.min(1,opacity)):1)*
      (Number.isFinite(featureOpacity)?Math.max(0,Math.min(1,featureOpacity)):1)};
}
function cadHatchProjectSegments(h,project){
  const paths=[];
  for(const segment of Array.isArray(h?.segments)?h.segments:[]){
    if(!Array.isArray(segment))continue;
    let path=[];
    const finish=()=>{if(path.length>=2)paths.push(path);path=[];};
    for(const point of segment){
      let p=null;
      if(Array.isArray(point)&&Number.isFinite(point[0])&&Number.isFinite(point[1]))
        try{p=project(point[0],point[1]);}catch(_){}
      if(!Array.isArray(p)||!Number.isFinite(p[0])||!Number.isFinite(p[1])){finish();continue;}
      path.push([p[0],p[1]]);
    }
    finish();
  }
  return paths;
}
/* Hachura SÓLIDA: não guarda traços; preenche os anéis fechados da própria
   feição (assim mover, girar ou editar o contorno leva o preenchimento junto). */
function cadHatchSolidRings(L,f,project){
  const raw=Array.isArray(f?.geom?.[0]?.[0])?f.geom:[f?.geom],rings=[];
  for(const r of raw){
    if(!Array.isArray(r)||r.length<3)continue;
    const a=r[0],b=r[r.length-1];
    if(L.gtype==='line'){
      if(r.length<4||!Array.isArray(a)||!Array.isArray(b))continue;
      let d=0;for(let i=1;i<r.length;i++)d+=Math.hypot(r[i][0]-r[i-1][0],r[i][1]-r[i-1][1]);
      if(!(Math.hypot(a[0]-b[0],a[1]-b[1])<=Math.max(1e-9,d*1e-6)))continue;
    }
    const ring=[];
    for(const q of r){
      let p=null;
      if(Array.isArray(q)&&Number.isFinite(q[0])&&Number.isFinite(q[1]))try{p=project(q[0],q[1]);}catch(_){}
      if(Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]))ring.push([p[0],p[1]]);
    }
    if(ring.length>=3)rings.push(ring);
  }
  return rings;
}
function cadHatchMapLayers(L,f,st,renderer){
  if(!['line','polygon'].includes(L.gtype)||!Array.isArray(f.cadHatches))return [];
  const layers=[];
  for(const h of f.cadHatches){
    const style=cadHatchRenderStyle(h,st);if(style.weight<=0||style.opacity<=0)continue;
    if(h?.pattern==='solid'){
      const rings=cadHatchSolidRings(L,f,(x,y)=>{const w=toWGS(L.crs,x,y);return w?[w[1],w[0]]:null;});
      if(rings.length)layers.push(L2.polygon(rings,{stroke:false,fill:true,fillColor:style.color,fillOpacity:style.opacity,fillRule:'evenodd',interactive:false,...renderer}));
      continue;
    }
    const paths=cadHatchProjectSegments(h,(x,y)=>{
      const w=toWGS(L.crs,x,y);return w?[w[1],w[0]]:null;
    });
    if(paths.length)layers.push(L2.polyline(paths,{...style,fill:false,interactive:false,...renderer}));
  }
  return layers;
}
const L2 = L; // alias
const BIG_LAYER=4000;                 // acima disto: canvas + sem padrões SVG/rótulos
/* Recorte VISUAL das linhas da cava contra o MDT natural.
   A feição original permanece inteira em memória (e reaparece inteira durante
   a edição); no mapa normal desenhamos somente os arcos que não estão
   encobertos pelo terreno. A linha de interseção nunca é recortada. */
function cavaTrechosVisiveisNoMdt(L,f){
  const D=L&&L.cavaDesign;
  if(!D||L.gtype!=='line'||!f?.geom||f.geom.length<2)return null;
  const classe=String(f.props?.CLASSE||''),tipo=String(f.props?.TIPO||'');
  if(classe==='daylight'||/interse[cç][aã]o/i.test(tipo))return null;
  /* Enquanto a própria cava está sendo editada, mostra-se a geometria bruta:
     assim nenhum vértice fica inacessível só porque está sob o MDT. */
  if((S.tool==='vertex'||S.tool==='edit')&&String(S.activeId)===String(L.id))
    return null;
  const R=(S.rasters||[]).find(r=>String(r.id)===String(D.rasterId)),g=R&&R.d;
  if(!g||typeof sampleZbil!=='function')return null;
  const src=f.geom,zp=f.zg||[],cota=Number.isFinite(+f.props?.COTA)?+f.props.COTA:NaN,
    zAt=i=>Number.isFinite(+zp[i])?+zp[i]:
      (Number.isFinite(+src[i]?.[2])?+src[i][2]:cota);
  if(!src.some((_,i)=>Number.isFinite(zAt(i))))return null;
  const passo=Math.max(.2,Math.min(.75,g.cs||.5)),pts=[];
  for(let i=1;i<src.length;i++){
    const a=src[i-1],b=src[i],za=zAt(i-1),zb=zAt(i);
    if(!Number.isFinite(za)||!Number.isFinite(zb))continue;
    const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/passo));
    if(!pts.length)pts.push([a[0],a[1],za]);
    for(let k=1;k<=n;k++){const t=k/n;pts.push([
      a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,za+(zb-za)*t]);}
  }
  if(pts.length<2)return null;
  const eps=Math.max(.02,(g.cs||.5)*.03),
    vis=p=>{const zt=sampleZbil(g,p[0],p[1]);
      if(!Number.isFinite(zt))return true;
      /* Cava descendente: z de projeto menor que o MDT fica encoberto.
         Aterro ascendente: vale a relação inversa. */
      return D.up?p[2]<=zt+eps:p[2]>=zt-eps;},
    fronteira=(a,b,va)=>{
      let lo=a.slice(),hi=b.slice();
      for(let n=0;n<28;n++){
        const m=[(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,(lo[2]+hi[2])/2];
        if(vis(m)===va)lo=m;else hi=m;
      }
      return [(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,(lo[2]+hi[2])/2];
    };
  const runs=[];let atual=vis(pts[0])?[pts[0]]:[];
  for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i],va=vis(a),vb=vis(b);
    if(va===vb){if(vb){if(!atual.length)atual=[a];atual.push(b);}continue;}
    const q=fronteira(a,b,va);
    if(va){atual.push(q);if(atual.length>1)runs.push(atual);atual=[];}
    else atual=[q,b];
  }
  if(atual.length>1)runs.push(atual);
  return runs.map(r=>({geom:r.map(p=>[p[0],p[1]]),zg:r.map(p=>p[2]),
    multi:false,props:f.props||{}}));
}
/* NUVEM DE PONTOS GRANDE = desenho direto (1 canvas, todos os pontos de uma
   vez, cada um com a própria cor RGB quando houver). Dezenas/centenas de
   milhares de circleMarkers travam o mapa; um canvas não. */
const NUVEM_CANVAS_MIN=60000;
function desenhaNuvemCanvas(L){
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  const P=[];
  L.features.forEach(f=>{ if(!f.geom||!featureVisible(L,f))return;
    const pt=f.geom[0]; if(!pt)return;
    const c=reproj(L.crs,S.workCRS,pt[0],pt[1]);
    if(c[0]<x0)x0=c[0]; if(c[0]>x1)x1=c[0];
    if(c[1]<y0)y0=c[1]; if(c[1]>y1)y1=c[1];
    P.push([c[0],c[1],f]);
  });
  if(!P.length||x1<=x0||y1<=y0)return null;
  const ladoMax=2600, w=x1-x0, hg=y1-y0;
  const px=w>=hg?ladoMax:Math.max(64,Math.round(ladoMax*w/hg));
  const py=w>=hg?Math.max(64,Math.round(ladoMax*hg/w)):ladoMax;
  const cv=document.createElement('canvas'); cv.width=px; cv.height=py;
  const ctx=cv.getContext('2d');
  const pxPt=P.length>500000?1:2;
  for(const [x,y,f] of P){
    ctx.fillStyle=rgbPointStyle(L,f,featureStyle(L,f)).color;
    ctx.fillRect((x-x0)/w*px, py-(y-y0)/hg*py, pxPt, pxPt);
  }
  const sw=toWGS(S.workCRS,x0,y0), ne=toWGS(S.workCRS,x1,y1);
  const ov=L2.imageOverlay(cv.toDataURL('image/png'),
    [[sw[1],sw[0]],[ne[1],ne[0]]],{opacity:L.sym.absoluteFeatureOpacity?1:.95, pane:panelDaCamada('L'+L.id)});
  const fg=L2.featureGroup([ov]);
  if(L.visible!==false&&!treeGroupHidden(L))fg.addTo(map);
  L.llayer=fg;
  if(!L._nuvemAviso){ L._nuvemAviso=1;
    toast(`"${L.name}": ${L.features.length.toLocaleString('pt-BR')} pontos — desenho de nuvem (canvas)`); }
  return fg;
}
/* Durante um gesto, atualiza só o path da feição. Reconstruir uma camada
   com centenas de milhares de vértices a cada mousemove bloqueia a soltura
   do botão e faz os marcadores parecerem travados. Renderizações especiais
   continuam usando o caminho completo; rótulos/cotas são refeitos ao soltar. */
function vertexUpdateLatLngs(L,f,path,edit){
  if(!edit?.ring||!Array.isArray(edit.indices))return false;
  let cache=path._vertexCoordinateCache;
  if(!cache||cache.geom!==f.geom||cache.rendered!==path.getLatLngs()){
    const coords=path.getLatLngs(),rendered=[];
    const collect=a=>{if(!Array.isArray(a)||!a.length)return;if(a[0]&&Number.isFinite(a[0].lat))rendered.push(a);else a.forEach(collect);};
    collect(coords);
    const rings=snapRingsOf(L,f);
    if(rings.length!==rendered.length)return false;
    const refs=new Map();
    for(let i=0;i<rings.length;i++){
      const ring=rings[i],ll=rendered[i],a=ring[0],b=ring.at(-1),closed=ring.length>1&&a[0]===b[0]&&a[1]===b[1];
      if(ring.length!==ll.length&&!(closed&&ring.length===ll.length+1))return false;
      refs.set(ring,ll);
    }
    cache={geom:f.geom,coords,rendered:coords,refs};path._vertexCoordinateCache=cache;
  }
  const ll=cache.refs.get(edit.ring);if(!ll)return false;
  for(const index of edit.indices){
    const pt=edit.ring[index];if(!Array.isArray(pt)||!Number.isFinite(pt[0])||!Number.isFinite(pt[1]))return false;
    const w=toWGS(L.crs,pt[0],pt[1]);if(!Number.isFinite(w[0])||!Number.isFinite(w[1]))return false;
    const i=index===ll.length&&edit.ring.length===ll.length+1?0:index;
    if(i<0||i>=ll.length)return false;
    ll[i]=L2.latLng(w[1],w[0]);
  }
  path.setLatLngs(cache.coords);cache.rendered=path.getLatLngs();return true;
}
function drawVertexFeature(L,f,edit){
  if(L.gtype==='line')window.GeoMinePerfilDinamico?.observar(L,f);
  const path=L._vertexPaths?.get(f);
  if(!path||!L.llayer?.hasLayer(path)||!['line','polygon'].includes(L.gtype)){
    drawLayer(L);return;
  }
  if(L.gtype==='polygon')autoAreaSyncFeature(L,f);
  if(!vertexUpdateLatLngs(L,f,path,edit)){
    delete path._vertexCoordinateCache;
    path.setLatLngs(featToLatLngs(L,f));
  }
  L._rev=(+L._rev||0)+1;
  if(!L._vertexRenderPending){
    // The edited feature is excluded from drag snap. Other features can
    // reuse this snapshot until release instead of reprojecting the layer.
    L._vertexSnapCache=L._snapCache;L._vertexEditedFeature=f;
    L._snapCache=null;L._endCache=null;
  }else if(L._vertexEditedFeature!==f){
    // A second edited feature invalidates the single-feature snapshot.
    delete L._vertexSnapCache;delete L._vertexEditedFeature;
    L._snapCache=null;L._endCache=null;
  }
  L._vertexRenderPending=true;
  L._vertexLastFeature=f;
  window.GeoMineSessionAutosave?.markDirty('vértice editado');
  if(!S._vtxDragging&&!(typeof ED!=='undefined'&&ED.drag))finishVertexRender(L);
}
function finishVertexRender(L){
  if(!L?._vertexRenderPending)return;
  // Snap off means no preparation at all. With it on, refresh only this
  // feature so a second drag does not rebuild every neighbouring target.
  const refreshed=S.snapOn&&L._vertexSnapCache&&typeof snapRefreshFeatureCache==='function'
    ?snapRefreshFeatureCache(L,L._vertexSnapCache,L._vertexEditedFeature):null;
  delete L._vertexRenderPending;
  delete L._vertexSnapCache;delete L._vertexEditedFeature;
  const edited=L._vertexPaths?.get(L._vertexLastFeature);if(edited)delete edited._vertexCoordinateCache;
  delete L._vertexLastFeature;
  L._snapCache=null;L._endCache=null;
  // As geometrias simples já estão atualizadas, inclusive seus atributos.
  // Adornos e classificações podem depender da área/comprimento alterados.
  const extras=labelAtivo(L)||L.cotasSeg||L.attrFilter||L.attrFilterRules||
    (L.sym?.mode&&L.sym.mode!=='single')||L.gtype==='line'||
    L.features.some(f=>f.cadHatches?.length);
  if(extras)drawLayer(L);
  if(refreshed&&refreshed.sourceFeatures===L.features&&
    refreshed.featureRefs.every((f,i)=>L.features[i]===f&&f.geom===refreshed.geometryRefs[i]))L._snapCache=refreshed;
  if(S._view==='v3d'&&typeof v3Auto==='function')v3Auto();
}
function drawLayer(L,options){
window.GeoMineModeling?.graphics?.invalidateAssays?.(L);
window.GeoMineGeology?.sectionSourceChanged?.(L);
  restoreGraduationScope(L);
  window.GeoMinePerfilDinamico?.camada(L);
  window.GeoMineLayoutLive?.change();
  if(L&&(L._geomecSecao||Array.isArray(L.fields)&&L.fields.some(f=>(f?.name||f)==='GEOMEC')))window.GeoMineGeomec?.layersChanged?.();
  window.GeoMineDimensions?.beginRender?.(L);
  // Appending an operation result must not rebuild a million unchanged
  // vertices. Reuse the rendered group only while its prefix and renderer
  // are still current; global unique labels require a complete redraw.
  const appendFrom=options?.appendFrom;
  const append=!!(L&&L.gtype==='polygon'&&Number.isInteger(appendFrom)&&appendFrom>=0&&
    L.llayer&&L._drawnFeatures===options?.previousFeatures&&L._drawnCount===appendFrom&&
    L._drawnBig===(L.features.length>BIG_LAYER)&&!L.visReal&&
    !(labelAtivo(L)&&labelCfg(L).unique)&&
    options.previousFeatures.every((f,i)=>L.features[i]===f));
  if(L){delete L._vertexRenderPending;delete L._vertexSnapCache;delete L._vertexEditedFeature;delete L._vertexLastFeature;if(!append||!L._vertexPaths)L._vertexPaths=new WeakMap();}
  if(L){
    delete L._projectDrawDeferred;
    map.getPane(panelDaCamada('L'+L.id)).style.opacity=String(polygonOpacityInSymbol(L)?1:L.sym?.opacity??1);
    map.getPane(panelDosRotulos('L'+L.id)).style.opacity=String(L.sym?.opacity??1);
  }
  /* Todo redesenho causado por edição atualiza primeiro os atributos de área.
     Isso cobre vértices, movimento da feição, undo, clip, união e dissolve. */
  if(L&&L.gtype==='polygon'){
    const C=S._vtxDragging&&S._vtxCtx&&S._vtxCtx.L===L?S._vtxCtx:null;
    if(append){const defs=autoAreaFields(L);if(defs.length)for(let i=appendFrom;i<L.features.length;i++)autoAreaSyncFeature(L,L.features[i],defs);}
    else if(C&&C.f)autoAreaSyncFeature(L,C.f);else autoAreaSyncLayer(L);
  }
  /* Cada posição reconhecida precisa conservar seu número, ainda que várias
     tenham o mesmo empilhamento. Camadas antigas com rótulo por ID também
     passam a abrir diretamente com a quantidade de unidades. */
  if(typeof containerCountLayerRole==='function'&&containerCountLayerRole(L)==='pontos'){
    if(!L._containerLabelMigrated){
      if(!Array.isArray(L.labelFields)&&!labelCfg(L).expr&&(!L.labelField||L.labelField==='ID'))L.labelField='EMPILHADOS';
      L._containerLabelMigrated=true;
    }
    L.lbl=Object.assign(defaultLabelCfg(),L.lbl||{},{unique:false});
  }
  L._snapCache=null; L._endCache=null;   // vértices mudaram: invalida os caches de snap
  /* Revisão geométrica usada pela assinatura do 3D. Antes a assinatura
     continha apenas a quantidade de feições; mover vértices, recalcular uma
     bacia ou editar uma crista mantinha a mesma contagem e a cena não mudava. */
  L._rev=(+L._rev||0)+1;
  /* A aba Cava usa a própria camada como fonte de simbologia. Qualquer
     alteração de cor, espessura, transparência, tracejado ou visibilidade
     feita nas propriedades é refletida no canvas paramétrico. */
  if(S._view==='cava2'&&window.CCMGISCava2?.syncStyles)
    setTimeout(()=>window.CCMGISCava2.syncStyles(L),0);
  if(S._view==='v3d'&&typeof v3Auto==='function')setTimeout(()=>v3Auto(),0);
  attachFactories(L);
  if(L.llayer&&!append){ map.removeLayer(L.llayer); }
  // Malhas Surpac conservam seus XYZ e faces, não feições/caixas fictícias.
  if(window.GeoMineGeology?.meshViews?.drawLayer2D(L))return;
  if(L.gtype==='point'&&L.features.length>NUVEM_CANVAS_MIN&&
     !window.GeoMineGeology?.boreholePlan?.isLayer(L)){
    if(desenhaNuvemCanvas(L))return;
  }
  /* VISIBILIDADE REAL (por cota): trecho abaixo do terreno some quando o
     raster é opaco e aparece esmaecido quando ele é translúcido. */
  if(L.visReal && typeof desenhaVisRealCamada==='function' && desenhaVisRealCamada(L)){
    map.getPane(panelDaCamada('L'+L.id)).style.opacity=String(L.sym?.opacity??1);return;
  }
  const layers=[]; const polyRefs=[];
  const big=L.features.length>BIG_LAYER;
  // PANE PRÓPRIO por camada: o bringToFront só ordena DENTRO de um pane, e os
  // vetores (um único <svg>) ficavam sempre acima das imagens dos rasters —
  // por isso um polígono "embaixo" na lista ainda tingia o MDT. Com um pane
  // por camada, o z-index passa a valer entre tipos diferentes.
  const paneNome=panelDaCamada('L'+L.id),paneRotulos=panelDosRotulos('L'+L.id);
  /* Canvas POR CAMADA, no pane DELA. O canvas compartilhado é um único
     elemento que mora num pane só: toda camada grande desenhava lá, fora da
     pilha, e ficava presa embaixo dos rasters por mais que subisse na árvore
     — era o caso da reserva legal sob o MDT. Com um canvas por camada dentro
     do próprio pane, o z-index da árvore volta a mandar. */
  let R;
  if(big){
    if(!L._cnvR || L._cnvR.options.pane!==paneNome)
      L._cnvR=L2.canvas({pane:paneNome, padding:0.3});
    R={renderer:L._cnvR, pane:paneNome};
  } else R={pane:paneNome};
  if(L.tinSurface?.kind==='bacia-rampa-v1')R.smoothFactor=0;
  const labelUnicas=(!big&&labelAtivo(L))?labelUniqueSet(L):null;
  if(big && L.gtype!=='line' && labelAtivo(L) && !L._bigWarn){ L._bigWarn=1;
    toast(`"${L.name}": ${L.features.length.toLocaleString('pt-BR')} feições — modo desempenho (canvas, sem rótulos/padrões SVG)`); }
  (append?L.features.slice(appendFrom):L.features).forEach((f,localIdx)=>{
    const idx=localIdx+(append?appendFrom:0);
    if(!f.geom || !featureVisible(L,f)) return;
    const st=featureStyle(L,f);
    // Só POLÍGONO tem preenchimento. O Leaflet, por padrão, não preenche polyline —
    // ao ligar `fill` sem checar o tipo, as linhas (p.ex. as linhas de fluxo)
    // passavam a ser desenhadas como polígonos fechados e pintados.
    const isPoly = (L.gtype==='polygon');
    /* Preenchimento 0% SEM hachura também é "só o contorno" — com fill
       ligado e opacidade 0, o Leaflet mantinha o INTERIOR do polígono
       clicável: um limite transparente que cobre o projeto inteiro (o DCE)
       capturava todo clique do mapa e "só deixava selecionar o DCE". */
    const semFill = isPoly && !polygonFillVisible(st);
    const style={color:st.stroke,weight:+st.weight,fillColor:st.color,
      fill: isPoly && !semFill,
      fillOpacity: (isPoly && !semFill) ? +st.fill : 0,
      opacity:polygonOpacityInSymbol(L)?L.sym.opacity:1, dashArray:st.dash||null, ...R};
    if(L.gtype==='point'){
      // A geometria pontual continua sendo a boca; a trajetória em planta
      // vem dos dados do furo e acompanha o mesmo pane, filtro e seleção.
      if(window.GeoMineGeology?.boreholePlan)
        layers.push(...GeoMineGeology.boreholePlan.leaflet(L,f,st,R,idx));
      const ps=ptStyleOf(L,f,st);
      pointGeomCoords(f.geom).forEach(pt=>{
        /* Mesma blindagem que featToLatLngs já faz: o caminho rápido de
           pontos não passava por ela e um par não finito virava
           "Invalid LatLng (NaN,NaN)", derrubando o desenho da camada
           inteira. Ponto sem coordenada utilizável é apenas omitido. */
        if(!Array.isArray(pt)||!Number.isFinite(pt[0])||!Number.isFinite(pt[1])) return;
        const w=toWGS(L.crs,pt[0],pt[1]);
        if(!w||!Number.isFinite(w[0])||!Number.isFinite(w[1])) return;
        let m;
        /* ponto com R/G/B nos atributos: pinta com a cor do próprio ponto —
           por AUTO-DETECÇÃO (a marca da importação não sobrevive ao projeto
           salvo; a presença dos campos sobrevive) */
        if(big || ps.shape==='circle'){
          const markerStyle=rgbPointStyle(L,f,st);
          m=L2.circleMarker([w[1],w[0]],{radius:big?3:(ps.size*0.36),color:markerStyle.stroke,weight:markerStyle.weight,fillColor:markerStyle.color,fillOpacity:L.sym.absoluteFeatureOpacity?1:.9,...R});
        } else {
          const S2=ps.size;
          m=L2.marker([w[1],w[0]],{zIndexOffset:500,pane:paneNome, icon:L2.divIcon({className:'gc-pt',
            iconSize:[S2,S2], iconAnchor:[S2/2,S2/2],
            html:ptSVG(ps, st.color, st.stroke, st.weight)})});
        }
        m._fidx=idx; layers.push(m); });
    } else if(L.gtype==='line'){
      /* A planta sempre mostra a geometria bruta completa. A interseção é
         apenas uma condição de profundidade na cena 3D; usá-la para cortar a
         polyline 2D fazia parecer que a cava/rampa nem haviam sido geradas. */
      if(f.drenObra)layers.push(...drenProjeto.exibir2D(L,f,style));
      const lls=featToLatLngs(L,f);
      if(st.contactHalo&&style.weight>0){
        const casing=L2.polyline(lls,{...style,color:st.contactHalo,weight:style.weight+2,interactive:false});
        casing._fidx=idx;layers.push(casing);
      }
      const lyr=L2.polyline(lls,style); lyr._fidx=idx; layers.push(lyr);L._vertexPaths.set(f,lyr);
      if(window.GeoMineDimensions?.isFeature(L,f))GeoMineDimensions.registerGeometry(L,f,lyr);
      if(window.GeoMineLineArrows)layers.push(...GeoMineLineArrows.leaflet(lls,st,R));
      profMarcasNoMapa(layers,L,f,idx,lls,st,R,paneRotulos);
    } else {
      const lls=featToLatLngs(L,f); const lyr=L2.polygon(lls,style); lyr._fidx=idx; layers.push(lyr);L._vertexPaths.set(f,lyr);
      if(!big){
        /* O Leaflet recria o path ao religar a camada ou o grupo. O padrão
           vive no SVG, portanto precisa voltar depois de cada inclusão,
           inclusive quando a opacidade sólida da feição é zero. */
        lyr.on('add',()=>applyHatch(lyr,st));
        polyRefs.push([lyr,st]);             // hachura só no SVG
      }
    }
    // Linked polygon and closed-polyline hatches follow the same pane,
    // feature visibility and renderer, including large Canvas layers.
    layers.push(...cadHatchMapLayers(L,f,st,R));
    /* Cotas por segmento: escreve a distância de cada trecho no ponto médio.
       Independe do rótulo por campo — os dois podem conviver.               */
    if(!big && L.cotasSeg && L.gtype!=='point'){
      const cfg=labelCfg(L);
      const px=Math.max(7,(+cfg.size||8)*1.2);
      const decimals=GeoMineNumberFormat.configuredLabelDecimals(L);
      const rings=(f.multi && Array.isArray(f.geom[0][0]))? f.geom : [f.geom];
      rings.forEach(r=>{
        const fecha = (L.gtype==='polygon' && r.length>2);
        const n = fecha ? r.length : r.length-1;
        for(let i=0;i<n;i++){
          const a=r[i], b=r[(i+1)%r.length];
          let pa=a, pb=b;
          if(L.crs!==S.workCRS){
            const wa=toWGS(L.crs,a[0],a[1]), wb=toWGS(L.crs,b[0],b[1]);
            pa=fromWGS(S.workCRS,wa[0],wa[1]); pb=fromWGS(S.workCRS,wb[0],wb[1]);
          }
          const d=Math.hypot(pb[0]-pa[0], pb[1]-pa[1]);
          if(d<0.01) continue;
          const mx=(a[0]+b[0])/2, my=(a[1]+b[1])/2;
          const w=toWGS(L.crs,mx,my);
          if(!Array.isArray(w)||!Number.isFinite(w[0])||!Number.isFinite(w[1]))continue;
          const km=d>=1000;
          const rot=GeoMineNumberFormat.format(km?d/1000:d,decimals??(km||d<10?2:1))+(km?' km':' m');
          layers.push(L2.marker([w[1],w[0]],{interactive:false, keyboard:false, pane:paneRotulos,
            icon:L2.divIcon({className:'gc-label', iconSize:[0,0],
              html:`<div style="${labelCSS(cfg,px)};transform:translate(-50%,-50%)">${esc(rot)}</div>`})}));
        }
      });
    }
    if(!big && labelAtivo(L)){
      const cfg=labelCfg(L);
      const txt=labelText(L,f,idx);
      if(labelUnicas&&!labelUnicas.has(f))return;
      /* Um ou vários rótulos distribuídos sobre o traçado. A repetição das
         linhas independe da posição visual: acima, abaixo e deslocado também
         usam a régua da linha e preservam o afastamento escolhido. */
      const repeteLinha=L.gtype==='line'&&(+cfg.rep||0)>0;
      const aoLongo=L.gtype!=='point'&&(cfg.place==='curva'||repeteLinha||window.GeoMineDimensions?.isFeature(L,f));
      if(txt!=null && cfg.onMap!==false && aoLongo){
        const px=Math.max(7,(+cfg.size||8)*1.35);
        const [ddx,ddy]=cfg.place==='curva'?[0,0]:labelShift(cfg);
        const desloc=(ddx||ddy)?` translate(${ddx*3}px,${ddy*3}px)`:'';
        labelPontosCurva(L,f,+cfg.rep||0).forEach(pt=>{
          layers.push(curveMapMarker(L,f,pt,txt,cfg,paneRotulos,px,desloc));
        });
      }
      else if(cfg.onMap!==false){
        let ancoras=L.gtype==='point'?pointGeomCoords(f.geom):[labelAnchorPt(L,f)];
        /* Quando a reunião de nomes foi escolhida para uma camada pontual que
           não é altimétrica, uma feição MultiPoint conserva só uma âncora. */
        if(L.gtype==='point'&&labelUnicas)ancoras=ancoras.slice(0,1);
        ancoras.forEach((ap,pointIndex)=>{
          const txtP=L.gtype==='point'?labelText(L,f,idx,pointIndex):txt;
          if(txtP==null||!Array.isArray(ap)||!Number.isFinite(ap[0])||!Number.isFinite(ap[1]))return;
          const w=toWGS(L.crs,ap[0],ap[1]);
          if(!Array.isArray(w)||!Number.isFinite(w[0])||!Number.isFinite(w[1]))return;
          const px=Math.max(7,(+cfg.size||8)*1.35);          // pt do papel -> px de tela
          const [ddx,ddy]=labelShift(cfg);
          const tx=(cfg.anchor==='end'?'-100%':cfg.anchor==='start'?'0':'-50%');
          // ATENÇÃO: nada de {opacity:0} aqui. O Leaflet aplica essa opacidade ao
          // elemento do ícone — e o rótulo, que vive dentro dele, sumia por completo.
          // Era esse o motivo de os rótulos nunca aparecerem no mapa.
          const dimension=!!window.GeoMineDimensions?.isFeature(L,f);
          const t=L2.marker([w[1],w[0]],{interactive:dimension, keyboard:dimension, pane:paneRotulos,
            icon:L2.divIcon({className:'gc-label'+(dimension?' gm-dimension-label':''), iconSize:[0,0],
              html:`<div${dimension?' class="gm-dimension-text"':''} style="${labelCSS(cfg,px)};transform:translate(${tx},-50%) translate(${ddx*3}px,${ddy*3}px);line-height:1.15;text-align:${cfg.anchor==='end'?'right':cfg.anchor==='start'?'left':'center'}">${labelHTML(txtP)}</div>`})});
          if(dimension)GeoMineDimensions.registerLabel(L,f,t);
          layers.push(t);
        });
      }
    }
  });
  if(append){
    layers.forEach(layer=>L.llayer.addLayer(layer));
    L._drawnFeatures=L.features;L._drawnCount=L.features.length;L._drawnBig=big;
    zApply();setTimeout(()=>polyRefs.forEach(([lyr,st])=>applyHatch(lyr,st)),0);
    return;
  }
  if(big && L.gtype==='line' && labelAtivo(L) && labelCfg(L).onMap!==false)
    layers.push(largeLineLabels(L,paneRotulos));
  const fg=L2.featureGroup(layers);
  // Ferramentas que trabalham SOBRE o mapa (traçar perfil, bacia, desenhar geometrias)
  // precisam receber o clique mesmo quando ele cai em cima de uma feição vetorial.
  // Antes o DomEvent.stop() era incondicional e engolia o clique, impedindo, p.ex.,
  // traçar a linha do perfil por cima de polígonos visíveis.
  fg.on('click',e=>{
    /* CAPTURA PENDENTE (Início/Reposicionar rampa etc.): o toque sobre uma
       feição pertence ao comando — sem isto o handler da feição engolia o
       clique e o comando nunca recebia o ponto ("não redesenha"). */
    if(typeof S._pickPonto==='function'){
      L2.DomEvent.stop(e);
      const ll=(e.originalEvent&&map.mouseEventToLatLng)
        ?map.mouseEventToLatLng(e.originalEvent):e.latlng;
      const fcb=S._pickPonto; S._pickPonto=null; S._pickCancel=null;
      try{ fcb(ll); }catch(err){ console.warn('captura', err); }
      return;
    }
    // O path que recebeu o evento pode ser de um quadrante transparente.
    // O ponto real do cursor consulta a hierarquia inteira antes de selecionar.
    if(['select','del','pan','vertex'].includes(S.tool)){
      const ll=(e.originalEvent&&map.mouseEventToLatLng)?map.mouseEventToLatLng(e.originalEvent):e.latlng;
      if(window.GeoMineBoxSelection?.guiaNoMapa(ll,e.originalEvent)){L2.DomEvent.stop(e);return;}
      const hit=profDonoDaMarca(e)||window.GeoMineDimensions?.componentOwner?.(e)||feicaoSobPonto(ll,S.touch?Math.round(SNAP_PX*1.6):SNAP_PX);
      if(hit)pickFeature(hit.L,hit.idx,ll,{partIdx:hit.ringIndex,originalEvent:e.originalEvent});
      L2.DomEvent.stop(e);return;
    }
    /* Qualquer comando de mapa recebe o ponto mesmo quando o toque cai sobre
       um vetor. Isso cobre ferramentas atuais e futuras sem uma lista que
       inevitavelmente fica desatualizada no tablet. */
    if(S.tool){
      L2.DomEvent.stop(e);          // evita disparo duplo (feição + mapa)
      // em marcadores, e.latlng é o CENTRO do símbolo — usar o ponto real do cursor
      const ll=(e.originalEvent && map.mouseEventToLatLng)
        ? map.mouseEventToLatLng(e.originalEvent) : e.latlng;
      onMapClick({latlng:ll});      // encaminha ao mapa manualmente
      return;
    }
    L2.DomEvent.stop(e);
  });
  L.llayer=fg; if(L.visible!==false&&!treeGroupHidden(L))fg.addTo(map);
  L._drawnFeatures=L.features;L._drawnCount=L.features.length;L._drawnBig=big;
  zApply();
  // aplicar hachuras após render (paths já existem no DOM)
  setTimeout(()=>polyRefs.forEach(([lyr,st])=>applyHatch(lyr,st)),0);
}
