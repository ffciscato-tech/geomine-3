/* GeoMine — Seções geológicas
   Módulo independente: usa a superfície/perfil existente, mas mantém
   interpretação e persistência separadas de S.prof. */
(function(){
  'use strict';

  const TOOL='geoSection';
  const PANEL_ID='secGeoSection';
  const api=window.GeoMineGeology=window.GeoMineGeology||{};
  const workspaceSnapshot=api.snapshot,workspaceRestore=api.restore;
  let previewLayer=null;
  let cursorLine=null;
  let boundMap=null;

  function esc(v){
    return String(v==null?'':v).replace(/[&<>"']/g,c=>({
      '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
    })[c]);
  }
  function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
  function finite(v){if(v==null||String(v).trim()==='')return null;const n=Number(v);return Number.isFinite(n)?n:null;}
  function norm(v){return String(v==null?'':v).normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .toUpperCase().replace(/[^A-Z0-9]/g,'');}
  const copy=value=>JSON.parse(JSON.stringify(value));
  const rasterEntries=value=>api.rasterProfiles?api.rasterProfiles.normalizeEntries(value):[];
  function styleMap(value){
    const out={};if(!value||typeof value!=='object'||Array.isArray(value))return out;
    Object.keys(value).filter(key=>/^(raster|project|mesh):/.test(key)).forEach(key=>{
      out[key]=api.rasterProfiles?api.rasterProfiles.normalizeStyle(value[key]):{...value[key]};
    });return out;
  }
  const roleName=role=>role==='water'?"Nível d’água":role==='contact'?'Contato geológico':'Superfície';
  function getProp(props,names){
    props=props||{};
    const wanted=new Set(names.map(norm));
    for(const k of Object.keys(props)) if(wanted.has(norm(k)) && props[k]!=='' && props[k]!=null)
      return props[k];
    return null;
  }
  // Atributos de collars legados podem ser texto decimal em português.
  // Não aplique esta conversão às estações XYZ/MD importadas nem aceite unidades.
  function holeNumber(value){
    if(typeof value==='number')return Number.isFinite(value)?value:null;
    if(typeof value!=='string'||!value.trim())return null;
    let text=value.trim();
    if(text.includes(',')){
      if(!/^[+-]?(?:\d+|\d{1,3}(?:\.\d{3})+),\d+(?:e[+-]?\d+)?$/i.test(text))return null;
      text=text.replace(/\./g,'').replace(',','.');
    }else if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text))return null;
    return finite(text);
  }
  function holeProp(L,f,canonical,aliases){
    const props=f.props||{},mapped=L._geology?.fieldMap?.[canonical];
    // Mapeamento explícito é autoritativo; não substitua valor ausente por
    // outra coluna (Cota indic, por exemplo, não é profundidade do furo).
    return mapped?props[mapped]:getProp(props,aliases||[canonical]);
  }
  function holeParts(L,f){
    if(L.gtype!=='point')return featureParts(L,f);
    const coords=[];
    (function visit(node){
      if(!Array.isArray(node)||!node.length)return;
      if(node.length>=2&&!Array.isArray(node[0])&&!Array.isArray(node[1])){coords.push(node);return;}
      node.forEach(visit);
    })(f.geom);
    const storedZ=Array.isArray(f.zg)?f.zg.flat(Infinity):[];
    // Associe Z antes de remover pontos inválidos. Um ponto descartado não
    // pode deslocar as cotas dos demais pontos da mesma feição.
    return coords.map((p,index)=>{
      if(finite(p[0])==null||finite(p[1])==null)return null;
      const z=finite(p[2])??(storedZ.length===coords.length?holeNumber(storedZ[index]):null);
      return reprojectPoint(L,[p[0],p[1],z]);
    }).filter(Boolean).map(p=>[p]);
  }
  function state(){
    S.geology=S.geology||{};
    S.geology.sections=Array.isArray(S.geology.sections)?S.geology.sections:[];
    S.geology.section=S.geology.section||{
      id:null,name:'A–B',lineWgs:[],line:null,rasterId:null,corridor:100,ve:1,step:null,
      layerIds:[],roles:{},useField:true,fieldRadius:300,fieldDepth:150,result:null
    };
    const q=S.geology.section;
    // Compatibilidade com projetos antigos: a seção sempre usa escalas
    // horizontal e vertical iguais, mesmo se o arquivo guardava ve > 1.
    q.ve=1;
    q.lineWgs=Array.isArray(q.lineWgs)?q.lineWgs:[];
    q.layerIds=Array.isArray(q.layerIds)?q.layerIds.map(String):[];
    if(q.layerSelectionSet==null)q.layerSelectionSet=q.layerIds.length>0;
    q.meshIds=Array.isArray(q.meshIds)?[...new Set(q.meshIds.map(String))]:[];
    q.rasterProfiles=rasterEntries(q.rasterProfiles);
    q.lineStyles=styleMap(q.lineStyles);
    q.projectSources=Array.isArray(q.projectSources)?[...new Set(q.projectSources.map(String))]:[];
    if(q.geologyBase==null||q.geologyBase==='')q.geologyBase=null;
    q.roles=q.roles&&typeof q.roles==='object'?q.roles:{};
    q.excludedSources=sourceList(q.excludedSources);
    if(!Array.isArray(q.excludedCampaigns))q.excludedCampaigns=[];
    if(q.snap==null)q.snap=false;
    if(q.useField==null)q.useField=true;
    q.fieldRadius=Math.max(1,+q.fieldRadius||300);
    q.fieldDepth=Math.max(1,+q.fieldDepth||150);
    return q;
  }

  function roleForLayer(L){
    const kind=String(L&&L._geology&&L._geology.kind||'').toLowerCase();
    if(['litologia','dominio-geologico','dique'].includes(kind))return 'lithology';
    if(kind==='contato-geologico')return 'contact';
    if(kind==='falha')return 'fault';
    if(kind==='fratura')return 'fracture';
    if(kind==='veio')return 'vein';
    if(kind==='zona-cisalhamento')return 'shearzone';
    if(['sondagem','spt'].includes(kind))return 'hole';
    if(['acamamento','xistosidade','foliacao'].includes(kind))return 'structure';
    if(['afloramento','ponto-amostra','lineacao','plunging','dobra','trincheira'].includes(kind))return 'observation';
    const n=norm(L&&L.name);
    if(/CISALHAMENTO|SHEARZONE/.test(n))return 'shearzone';
    if(/FRATURA|FRACTURE/.test(n))return 'fracture';
    if(/VEIO|VEIN/.test(n))return 'vein';
    if(/FALHA|FAULT/.test(n))return 'fault';
    if(/SONDAGEM|SONDAGEM|FURO|BOREHOLE|DRILL|COLLAR|POCO/.test(n))return 'hole';
    if(/ACAMAMENTO|FOLIACAO|XISTOSIDADE|ATITUDE|STRIKE|MERGULHO/.test(n))return 'structure';
    if(/AFLORAMENTO|AMOSTRA|LINEACAO|TRINCHEIRA|OBSERVACAO/.test(n))return 'observation';
    if(L&&L.gtype==='polygon')return 'lithology';
    if(/CONTATO|HORIZONTE|ESTRAT|LITO|GEOLOG/.test(n))return 'contact';
    return L&&L.gtype==='point'?'hole':'contact';
  }
  function likelyGeological(L){
    if(isMeshLayer(L))return false;
    if(L&&L._geology&&L._geology.kind)return true;
    const n=norm(L&&L.name);
    return /FALHA|FRATURA|VEIO|VEIN|CISALHAMENTO|SOND|FURO|BOREHOLE|DRILL|COLLAR|CONTATO|HORIZONTE|ESTRAT|LITO|GEOLOG|UNIDADE|ACAMAMENTO|FOLIACAO|XISTOSIDADE|AFLORAMENTO|AMOSTRA/.test(n);
  }
  function isMeshLayer(L){return !!(L&&L._geology&&L._geology.kind==='surpac-mesh');}
  function meshSources(){
    try{return api.meshes&&typeof api.meshes.list==='function'?api.meshes.list():[];}catch(e){return [];}
  }
  function meshSections(ids,line){
    const sources=meshSources();let triangleTests=0;
    return ids.map(id=>{
      const source=sources.find(m=>String(m.id)===String(id)),item={id:String(id),name:source&&source.name||String(id),
        color:source&&source.color||'#6b8caa',polylines:[],closedSolid:false,warnings:[]};
      try{
        if(!source)throw new Error('Malha não está disponível neste projeto.');
        if(!api.meshes||typeof api.meshes.getWorkMesh!=='function'||!window.GeoMineMeshSections)throw new Error('Leitor de seções de malha indisponível.');
        const mesh=api.meshes.getWorkMesh(id),cost=(mesh.faces&&mesh.faces.length||0)*Math.max(1,line.length-1);
        if(triangleTests+cost>10000000)throw new Error('Corte excede o limite seguro de complexidade. Selecione menos malhas ou reduza os pontos do eixo. A geometria não foi simplificada.');
        triangleTests+=cost;
        const cut=window.GeoMineMeshSections.cut(mesh,line,{});
        item.polylines=(cut.polylines||[]).filter(p=>p&&Array.isArray(p.points)&&p.points.length>=2&&
          p.points.every(v=>Array.isArray(v)&&Number.isFinite(v[0])&&Number.isFinite(v[1])))
          .map(p=>({points:p.points,closed:!!p.closed}));
        if(Array.isArray(cut.fillPolygons))item.fillPolygons=cut.fillPolygons.map(p=>Array.isArray(p)?p:p&&p.points)
          .filter(points=>Array.isArray(points)&&points.length>=3&&points.every(v=>Array.isArray(v)&&Number.isFinite(v[0])&&Number.isFinite(v[1])));
        item.closedSolid=cut.closedSolid===true;
        item.warnings=(cut.warnings||[]).map(String);
        if(!item.polylines.length&&!(item.fillPolygons&&item.fillPolygons.length))item.warnings.push('O eixo não atravessa esta malha.');
      }catch(e){item.error=true;item.warnings.push(String(e&&e.message||e));}
      return item;
    });
  }
  function layerRole(L,q){
    const canonical=roleForLayer(L),saved=q.roles[String(L.id)];
    // Versões anteriores gravavam todos esses tipos como "fault".
    if(saved==='fault'&&L._geology&&['fracture','vein','shearzone'].includes(canonical)){
      q.roles[String(L.id)]=canonical;return canonical;
    }
    return saved||canonical;
  }
  function isCampaign(layer){
    if(!layer||!['point','line'].includes(layer.gtype))return false;
    return !!(api.boreholeProperties?.isLayer(layer)||layer._geology?.importedBoreholes||
      layer.features?.[0]?.boreholeTrace||['sondagem','spt'].includes(layer._geology?.kind)||
      /SONDAGEM|SONDAGENS|FUROS?|BOREHOLE|DRILLHOLE|COLLAR/.test(norm(layer.name)));
  }
  function visibleCampaigns(){
    return (S.layers||[]).filter(l=>isCampaign(l)&&l.visible!==false&&!treeGroupHidden(l));
  }
  function campaignVisibility(){
    return JSON.stringify(visibleCampaigns().map(layer=>{
      const hidden=[];
      layer.features.forEach((f,i)=>{if(!featureVisibleSafe(layer,f))hidden.push(i);});
      return [layer.id,layer.features.length,hidden];
    }));
  }
  function projectVisibleBoreholes(section){
    const line=section.linha?.map(p=>reprojectPoint({crs:section.crs},p));
    if(!line||line.length<2||!line.every(Boolean)||!metricSectionCRS())return [];
    const met=lineMetrics(line),length=lineMetrics(section.linha).total;
    if(!met.total||!length)return [];
    const offset=section.recuo||0,scale=length/met.total;
    // A seção geomecânica usa estações locais a partir do início do terreno amostrado.
    const terrain=section.terreno||[],profile={dist:terrain.map(p=>(p[0]+offset)/scale),series:[{z:terrain.map(p=>p[1])}]};
    const width=section.corridor??state().corridor;
    return visibleCampaigns().flatMap(layer=>holeObjects(layer,line,met,profile,width,null,null)).map(h=>({
      label:h.label,color:h.color,trace:h.trace.map(p=>({x:p.station*scale-offset,z:p.z,breakBefore:p.breakBefore,md:p.md}))
    }));
  }
  function includeVisibleCampaigns(q){
    const ids=new Set(q.layerIds);
    for(const layer of visibleCampaigns()){
      const id=String(layer.id);
      if(q.excludedCampaigns?.includes(id)||(q.roles[id]&&q.roles[id]!=='hole'))continue;
      ids.add(id);q.roles[id]='hole';
    }
    q.layerIds=Array.from(ids);
  }
  function sectionEvents(result){return ['contacts','faults','fractures','veins','shearzones']
    .flatMap(key=>result[key]||[]).filter(event=>event.extentType!=='mapped-surface');}

  function reprojectPoint(L,p){
    if(!Array.isArray(p)||!Number.isFinite(+p[0])||!Number.isFinite(+p[1]))return null;
    let xy=[+p[0],+p[1]];
    if(String(L.crs||S.workCRS)!==String(S.workCRS)){
      try{xy=reproj(L.crs,S.workCRS,xy[0],xy[1]);}catch(e){return null;}
    }
    if(!xy||!Number.isFinite(+xy[0])||!Number.isFinite(+xy[1]))return null;
    return [+xy[0],+xy[1],finite(p[2])];
  }
  function featureParts(L,f){
    const g=f&&f.geom;
    if(!Array.isArray(g)||!g.length)return [];
    if(L.gtype==='point'){
      const coords=[];(function visit(node){
        if(!Array.isArray(node)||!node.length)return;
        if(node.length>=2&&!Array.isArray(node[0])&&!Array.isArray(node[1])){coords.push(node);return;}
        node.forEach(visit);
      })(g);
      return coords.map(p=>reprojectPoint(L,p)).filter(Boolean).map(p=>[p]);
    }
    const parts=[];(function visit(node){
      if(!Array.isArray(node)||!node.length)return;
      const first=node[0];
      if(Array.isArray(first)&&first.length>=2&&!Array.isArray(first[0])&&!Array.isArray(first[1])){parts.push(node);return;}
      node.forEach(visit);
    })(g);
    return parts.map(part=>(part||[]).map(p=>reprojectPoint(L,p)).filter(Boolean))
      .filter(part=>part.length);
  }
  function longestLine(L){
    let best=null,bestLen=-1;
    (L&&L.features||[]).forEach(f=>featureParts(L,f).forEach(p=>{
      const m=lineMetrics(p);if(m.total>bestLen){best=p;bestLen=m.total;}
    }));
    return best;
  }

  function lineMetrics(line){
    const cum=[0];
    for(let i=1;i<(line||[]).length;i++)cum.push(cum[i-1]+Math.hypot(
      line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]));
    return {cum,total:cum[cum.length-1]||0};
  }
  function pointAt(line,met,station){
    station=clamp(station,0,met.total);
    let i=1;while(i<met.cum.length-1&&met.cum[i]<station)i++;
    const a=line[i-1],b=line[i]||a,den=met.cum[i]-met.cum[i-1]||1,
      t=(station-met.cum[i-1])/den;
    return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  }
  function closestOnLine(p,line,met){
    let best={distance:Infinity,station:0,point:line&&line[0],segment:0,t:0,tangent:[1,0]};
    for(let i=1;i<(line||[]).length;i++){
      const a=line[i-1],b=line[i],dx=b[0]-a[0],dy=b[1]-a[1],d2=dx*dx+dy*dy;
      let t=d2?((p[0]-a[0])*dx+(p[1]-a[1])*dy)/d2:0;t=clamp(t,0,1);
      const q=[a[0]+dx*t,a[1]+dy*t],d=Math.hypot(p[0]-q[0],p[1]-q[1]);
      if(d<best.distance){const dl=Math.sqrt(d2)||1;best={distance:d,
        station:met.cum[i-1]+dl*t,point:q,segment:i-1,t,tangent:[dx/dl,dy/dl]};}
    }
    return best;
  }
  function segmentIntersection(a,b,c,d){
    const rx=b[0]-a[0],ry=b[1]-a[1],sx=d[0]-c[0],sy=d[1]-c[1],
      den=rx*sy-ry*sx;
    if(Math.abs(den)<1e-12)return null;
    const qx=c[0]-a[0],qy=c[1]-a[1],t=(qx*sy-qy*sx)/den,u=(qx*ry-qy*rx)/den;
    if(t<-1e-9||t>1+1e-9||u<-1e-9||u>1+1e-9)return null;
    return {t:clamp(t,0,1),u:clamp(u,0,1),point:[a[0]+rx*t,a[1]+ry*t]};
  }
  function pointInRing(p,ring){
    let inside=false;
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const a=ring[i],b=ring[j];
      if(((a[1]>p[1])!==(b[1]>p[1]))&&
        p[0]<(b[0]-a[0])*(p[1]-a[1])/((b[1]-a[1])||1e-20)+a[0])inside=!inside;
    }
    return inside;
  }
  function pointInRings(p,rings){
    let inside=false;(rings||[]).forEach(r=>{if(r.length>2&&pointInRing(p,r))inside=!inside;});return inside;
  }
  function pointOnRings(p,rings){
    return (rings||[]).some(ring=>ring.some((a,i)=>{
      const b=ring[(i+1)%ring.length],dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
      if(!length)return Math.hypot(p[0]-a[0],p[1]-a[1])<=1e-8;
      return Math.abs((p[0]-a[0])*dy-(p[1]-a[1])*dx)<=1e-8*length&&
        (p[0]-a[0])*(p[0]-b[0])+(p[1]-a[1])*(p[1]-b[1])<=1e-8;
    }));
  }
  function featureVisibleSafe(L,f){
    try{return typeof featureVisible==='function'?featureVisible(L,f):true;}catch(e){return true;}
  }
  function styleOf(L,f){
    try{if(typeof featureStyle==='function')return featureStyle(L,f);}catch(e){}
    return {color:(L.sym&&L.sym.color)||L.color||'#7a9e45',stroke:(L.sym&&L.sym.stroke)||L.color||'#263238'};
  }
  function labelOf(L,f){
    const p=f.props||{},names=['LITOLOGIA','LITO','UNIDADE','FORMACAO','FORMAÇÃO','NOME','NAME','TIPO','CODIGO','CÓDIGO','ID_FURO','FURO','HOLEID'];
    const v=getProp(p,names);
    if(v!=null)return String(v);
    const field=(L.fields||[]).map(x=>typeof x==='string'?x:x.name).find(k=>typeof p[k]==='string'&&p[k]);
    return field?String(p[field]):String(L.name||'Feição');
  }

  function sampleGrid(d,x,y){
    if(typeof sampleZbil==='function')return sampleZbil(d,x,y);
    if(!d||!d.z||!d.nc||!d.nr||!d.cs)return NaN;
    const c=Math.round((x-d.xll)/d.cs-0.5),r=Math.round((d.nr-0.5)-(y-d.yll)/d.cs);
    if(c<0||r<0||c>=d.nc||r>=d.nr)return NaN;
    const v=d.z[r*d.nc+c];return Number.isFinite(+v)?+v:NaN;
  }
  function sectionProfile(line,terrain,step){
    // Compartilha estações entre as fontes, mas não a grade: sampleProfile
    // pressupõe CRS/células iguais. O amostrador da seção respeita cada fonte.
    const met=lineMetrics(line),count=Math.min(20000,Math.max(1,Math.ceil(met.total/step))),dist=[],pts=[],z=[];
    const actualStep=met.total/count;
    for(let i=0;i<=count;i++){
      const s=i===count?met.total:i*actualStep,p=pointAt(line,met,s);
      dist.push(s);pts.push(p);z.push(terrain?projectRasterSample(terrain,p):NaN);
    }
    return {dist,total:met.total,pts,series:[{name:terrain?terrain.name:'Sem MDT',z}],method:'bilinear por fonte',actualStep};
  }
  function topoAt(profile,station){
    if(!profile||!profile.dist||!profile.dist.length)return NaN;
    const z=profile.series[0].z,d=profile.dist;
    let i=1;while(i<d.length-1&&d[i]<station)i++;
    const a=Math.max(0,i-1),b=Math.min(d.length-1,i),za=z[a],zb=z[b];
    if(!Number.isFinite(za))return zb;if(!Number.isFinite(zb))return za;
    const t=(station-d[a])/((d[b]-d[a])||1);return za+(zb-za)*t;
  }

  /* Projetos são sobreposições independentes do terreno. Para uma cava,
     cristas/pés/rampas são linhas de quebra de um mesmo projeto: a seção
     liga suas cotas em ordem, dentro do domínio da cava. Não aplica essa
     interpretação a linhas geológicas genéricas nem gera uma grade global. */
  function projectZ(value){
    if(value==null||typeof value==='boolean'||String(value).trim()==='')return NaN;
    const n=Number(typeof value==='string'?value.replace(',','.'):value);
    return Number.isFinite(n)&&n>-1e38?n:NaN;
  }
  function projectVectorParts(f){
    if(typeof profVectorParts==='function')return profVectorParts(f);
    if(!f||!Array.isArray(f.geom))return [];
    const nested=Array.isArray(f.geom[0]&&f.geom[0][0]),parts=nested?f.geom:[f.geom],
      constant=projectZ(getProp(f.props,['COTA','Z','ELEVATION','ELEVACAO','ALTITUDE']));
    return parts.map((xy,i)=>{
      const zg=nested?f.zg&&f.zg[i]:f.zg,has=Array.isArray(zg)||ArrayBuffer.isView(zg);
      return {xy,partIdx:i,z:xy.map((p,j)=>{
        const z=has?projectZ(zg[j]):NaN;
        return Number.isFinite(z)?z:p.length>2?projectZ(p[2]):has?NaN:constant;
      })};
    });
  }
  function projectIsModernPit(x){
    return ['_cava2DesignId','_cava2CutOf','_cava2CutSnapshotOf','_cava2CutFillOf'].some(k=>x[k]!=null&&String(x[k])!=='')||['cava','pilha'].includes(x._cava2Kind);
  }
  function projectIsPit(L){
    if(projectIsModernPit(L)||L.cavaDesign)return true;
    if(L._geology&&L._geology.kind)return false;
    const words=String(L.name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,' ');
    return /\b(CAVA|PILHA|PIT|DCE)\b/.test(words)||(L.features||[]).some(f=>
      /CAVA|PILHA|DCE/.test(norm(getProp(f.props,['PROJETO','TIPO_PROJETO'])))||
      ['CRISTA','PE','BERMA','BANCADA','RAMPA'].includes(norm(getProp(f.props,['ELEMENTO']))));
  }
  function projectSourceOptions(){
    const out=[];
    const anyZ=node=>(Array.isArray(node)||ArrayBuffer.isView(node))?Array.prototype.some.call(node,anyZ):Number.isFinite(projectZ(node)),
      geometryZ=node=>Array.isArray(node)&&node.length&&(Array.isArray(node[0])?node.some(geometryZ):node.length>2&&Number.isFinite(projectZ(node[2])));
    (S.layers||[]).forEach(L=>{
      if(!L||L.gtype!=='line'||isSectionLayer(L)||isMeshLayer(L))return;
      const design=L.cavaDesign&&Array.isArray(L.cavaDesign.rings)&&L.cavaDesign.rings.length>1,
        hasZ=design||(L.features||[]).some(f=>anyZ(f.zg)||geometryZ(f.geom)||Number.isFinite(projectZ(getProp(f.props,['COTA','Z','ELEVATION','ELEVACAO','ALTITUDE']))));
      if(hasZ){
        const guidance='',description=design?'cava paramétrica · bancos e rampas':projectIsPit(L)
          ?(projectIsModernPit(L)?'Cava2 · ':'')+'perfil linear dos bancos/rampas pelas cotas 3D'
          :'linhas 3D · cruzamentos exatos';
        out.push({key:'L:'+L.id,name:L.name||'Projeto',mode:design?'design':'vector',source:L,description,guidance});
      }
    });
    (S.rasters||[]).forEach(r=>{
      if(!r||!r.d)return;
      const role=r._v3&&r._v3.papel,linked=r._cavaCutLayer!=null||r._tinSourceId!=null||projectIsModernPit(r);
      if(linked||['cava','projeto','dce'].includes(role)||/CAVA|PILHA|PROJETO/.test(norm(r.name)))
        out.push({key:'R:'+r.id,name:r.name||'Superfície de projeto',mode:'raster',source:r,
          description:(r.d.tin||r.d._full&&r.d._full.tin)?'superfície TIN':'superfície raster'});
    });
    return out;
  }
  function projectXY(crs,p){
    if(!p||!Number.isFinite(projectZ(p[0]))||!Number.isFinite(projectZ(p[1])))return null;
    if(String(crs||S.workCRS)===String(S.workCRS))return [+p[0],+p[1]];
    try{const q=reproj(crs,S.workCRS,+p[0],+p[1]);return q&&q.every(Number.isFinite)?q:null;}catch(e){return null;}
  }
  function projectRasterInfo(r){
    const base=r.d,d=base&&base._full||base;
    // Um CRS explícito da grade atual prevalece sobre a identificação da
    // fonte importada. warpRaster cria uma grade nova sem srcCRS; nesse
    // caso, sem outra declaração, suas coordenadas já são do workCRS.
    return {d,crs:d&&d.crs||base&&base.crs||r.crs||d&&d.srcCRS||base&&base.srcCRS||r.srcCRS||S.workCRS};
  }
  function blockRasterSampler(r,from){
    const {d,crs}=projectRasterInfo(r);
    if(!d)throw new Error('Os valores da superfície não estão disponíveis.');
    let transform;
    if(crs!==from){
      try{transform=proj4(from,crs);}catch(_){throw new Error('Não foi possível transformar o CRS da superfície '+r.name+'.');}
    }
    const noData=[d,r.d,r].flatMap(x=>x?[x.noData,x.nodata,x._nd]:[]).map(projectZ).filter(Number.isFinite);
    const ready={d,crs,noData,transform};
    return (x,y)=>projectRasterSample(r,[x,y],ready);
  }
  function projectRasterSample(r,p,ready){
    const {d,crs}=ready||projectRasterInfo(r);if(!d)return NaN;let q=p;
    if(ready?.transform)try{q=ready.transform.forward(p);}catch(_){return NaN;}
    if(!ready&&String(crs)!==String(S.workCRS))try{q=reproj(S.workCRS,crs,p[0],p[1]);}catch(e){return NaN;}
    if(!q||!q.every(Number.isFinite))return NaN;
    const clip=r._exactClipRings||d.tin&&d.tin.clip;
    if(clip&&clip.length&&!pointInRings(q,clip)&&!pointOnRings(q,clip))return NaN;
    // Importação nativa normaliza NoData para NaN. Projetos antigos/fontes
    // externas também podem declarar uma sentinela: rejeitá-la ANTES da
    // interpolação impede que -9999, por exemplo, vire uma cota fictícia.
    const noData=ready?.noData||[d,r.d,r].flatMap(x=>x?[x.noData,x.nodata,x._nd]:[]).map(projectZ).filter(Number.isFinite),
      value=raw=>{const z=projectZ(raw);return noData.some(n=>z===n||z===Math.fround(n))?NaN:z;};
    if(d.tin){
      if(typeof tinSampleZ!=='function')return NaN;
      let T=d.tin;
      if(noData.length){
        if(!T._idx&&typeof tinIndexBuild==='function')tinIndexBuild(T);
        const masked=Object.create(T);masked.zs=new Proxy(T.zs,{get:(zs,key)=>typeof key==='string'&&/^\d+$/.test(key)?value(zs[key]):zs[key]});T=masked;
      }
      return value(tinSampleZ(T,q[0],q[1]));
    }
    const cy=d.csy||d.cs;
    if(!d.z||!(d.cs>0)||!(cy>0)||q[0]<d.xll||q[0]>d.xll+d.nc*d.cs||q[1]<d.yll||q[1]>d.yll+d.nr*cy)return NaN;
    const x=(q[0]-d.xll)/d.cs-.5,y=d.nr-.5-(q[1]-d.yll)/cy,c=Math.floor(x),row=Math.floor(y),fx=x-c,fy=y-row;
    let z=0;
    for(const [dr,dc,w] of [[0,0,(1-fx)*(1-fy)],[0,1,fx*(1-fy)],[1,0,(1-fx)*fy],[1,1,fx*fy]]){
      if(w<=1e-12)continue;
      const v=value(d.z[clamp(row+dr,0,d.nr-1)*d.nc+clamp(c+dc,0,d.nc-1)]);
      if(!Number.isFinite(v))return NaN;z+=v*w;
    }
    return z;
  }
  function projectCrossings(line,met,parts){
    const points=[],spans=[];
    parts.forEach(part=>{
      for(let j=1;j<part.xy.length;j++){
        const c=part.xy[j-1],d=part.xy[j],zc=part.z[j-1],zd=part.z[j];
        if(!c||!d||!Number.isFinite(zc)||!Number.isFinite(zd))continue;
        for(let i=1;i<line.length;i++){
          const a=line[i-1],b=line[i],len=met.cum[i]-met.cum[i-1];if(len<1e-10)continue;
          const hit=segmentIntersection(a,b,c,d);
          if(hit){points.push({station:met.cum[i-1]+hit.t*len,z:zc+(zd-zc)*hit.u});continue;}
          const dx=b[0]-a[0],dy=b[1]-a[1],cross=p=>Math.abs(dx*(p[1]-a[1])-dy*(p[0]-a[0]))/len;
          if(cross(c)>1e-7||cross(d)>1e-7)continue;
          const t=p=>((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(len*len),tc=t(c),td=t(d),lo=Math.max(0,Math.min(tc,td)),hi=Math.min(1,Math.max(tc,td));
          if(hi-lo<1e-10||Math.abs(td-tc)<1e-12)continue;
          spans.push([{station:met.cum[i-1]+lo*len,z:zc+(zd-zc)*(lo-tc)/(td-tc)},
            {station:met.cum[i-1]+hi*len,z:zc+(zd-zc)*(hi-tc)/(td-tc)}]);
        }
      }
    });
    points.sort((a,b)=>a.station-b.station||a.z-b.z);
    return {points:points.filter((p,i)=>!i||Math.abs(p.station-points[i-1].station)>1e-7||Math.abs(p.z-points[i-1].z)>1e-7),segments:spans};
  }
  function projectStations(line,met,step,extra=[]){
    const out=[0,met.total,...met.cum,...extra],increment=Math.max(.25,+step||1,met.total/10000);
    for(let s=increment;s<met.total;s+=increment)out.push(s);
    out.sort((a,b)=>a-b);return out.filter((s,i)=>Number.isFinite(s)&&s>=0&&s<=met.total&&(!i||Math.abs(s-out[i-1])>1e-7));
  }
  function projectSegments(stations,sample,line,met){
    const segments=[],values=[];let current=[],previous=null;
    const at=station=>({station,z:sample(pointAt(line,met,station))}),
      add=p=>{if(!current.length||Math.abs(current.at(-1).station-p.station)>1e-7)current.push(p);},
      finish=()=>{if(current.length){segments.push(current);current=[];}};
    // Também testar os intervalos, para não atravessar concavidades/NoData.
    stations.forEach((s,i)=>{if(i)values.push((stations[i-1]+s)/2);values.push(s);});
    values.forEach(s=>{
      const p=at(s),valid=Number.isFinite(p.z),was=previous&&Number.isFinite(previous.z);
      if(previous&&valid!==was){
        let lo=previous,hi=p;
        // Aproximar a borda válida (inclusive o encontro cava × MDT), sem
        // extrapolar cotas para o lado onde a fonte retorna NoData.
        for(let i=0;i<28&&hi.station-lo.station>1e-6;i++){
          const mid=at((lo.station+hi.station)/2);if(Number.isFinite(mid.z)===was)lo=mid;else hi=mid;
        }
        if(was){add(lo);finish();}else add(hi);
      }
      if(valid)add(p);else finish();previous=p;
    });
    if(current.length)segments.push(current);return segments;
  }
  function projectDesignProfile(L,line,met,step,terrain){
    const D=L.cavaDesign,rings=(D.rings||[]).map(q=>({ring:(q.ring||[]).map(p=>projectXY(L.crs,p)),z:projectZ(q.z)}))
      .filter(q=>q.ring.length>=3&&q.ring.every(Boolean)&&Number.isFinite(q.z));
    if(rings.length<2)return {segments:[],points:[],warning:'Modelo de cava sem anéis válidos.'};
    const area=r=>Math.abs(r.reduce((sum,p,i)=>{const b=r[(i+1)%r.length];return sum+p[0]*b[1]-b[0]*p[1];},0)/2),
      areas=rings.map(q=>area(q.ring)),outer=rings[areas.indexOf(Math.max(...areas))],expanding=areas.at(-1)>areas[0],
      inside=(q,p)=>pointInRing(p,q.ring)||pointOnRings(p,[q.ring]),
      distance=(ring,p)=>{let best=Infinity;ring.forEach((a,i)=>{const b=ring[(i+1)%ring.length],dx=b[0]-a[0],dy=b[1]-a[1],t=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1),0,1);best=Math.min(best,Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy));});return best;},
      ramps=(D.rampLines||[]).map(q=>({geom:(q.geom||[]).map(p=>projectXY(L.crs,p)),zg:(q.zg||[]).map(projectZ)}));
    const cutTerrain=D.rasterId!=null?(S.rasters||[]).find(r=>String(r.id)===String(D.rasterId)):terrain;
    if(D.cortar&&!cutTerrain)return {segments:[],points:[],warning:'MDT de corte da cava não está disponível.'};
    if(ramps.some(q=>q.geom.some(p=>!p))||ramps.some(q=>q.zg.some(z=>!Number.isFinite(z))))
      return {segments:[],points:[],warning:'Rampa com coordenadas/cotas inválidas.'};
    const sample=p=>{
      if(!inside(outer,p))return NaN;
      let z=NaN,A,B;
      if(expanding){if(inside(rings[0],p))z=rings[0].z;else for(let i=1;i<rings.length;i++)if(inside(rings[i],p)){A=rings[i-1];B=rings[i];break;}}
      else{let last=rings[0];for(let i=1;i<rings.length;i++){if(!inside(rings[i],p)){A=last;B=rings[i];break;}last=rings[i];}if(!A)z=rings.at(-1).z;}
      if(A&&B){const da=distance(A.ring,p),db=distance(B.ring,p);z=da+db>1e-9?(A.z*db+B.z*da)/(da+db):(A.z+B.z)/2;}
      if(ramps.length&&typeof tinCavaRampZ==='function'){const rz=tinCavaRampZ(ramps,p[0],p[1]);if(Number.isFinite(rz))z=rz;}
      if(D.cortar){const tz=projectRasterSample(cutTerrain,p);if(!Number.isFinite(tz)||(D.up?z<tz-1e-7:z>tz+1e-7))return NaN;}
      return z;
    };
    const parts=rings.map(q=>({xy:q.ring.concat([q.ring[0]]),z:new Array(q.ring.length+1).fill(q.z)}));
    ramps.forEach(q=>parts.push({xy:q.geom,z:q.zg}));
    const hits=projectCrossings(line,met,parts),extra=hits.points.map(p=>p.station).concat(hits.segments.flat().map(p=>p.station));
    return {segments:projectSegments(projectStations(line,met,step,extra),sample,line,met),points:[],method:'bancos e rampas do modelo de cava'};
  }
  function projectPitDomain(L,parts){
    const same=(a,b)=>a!=null&&b!=null&&String(a)===String(b),
      linked=(S.layers||[]).filter(P=>P.gtype==='polygon'&&(L._cava2CutSnapshotId!=null
        ?same(P._cava2CutSnapshotId,L._cava2CutSnapshotId)
        :L._cava2CutOf!=null?same(P._cava2CutFillOf,L._cava2CutOf)
        :L._cava2DesignId!=null&&same(P._cava2DesignId,L._cava2DesignId))),
      ringParts=(P,f)=>projectVectorParts(f).map(p=>({...p,xy:p.xy.map(x=>projectXY(P.crs,x))}))
        .filter(p=>p.xy.length>=3&&p.xy.every(Boolean)),
      closed=p=>p.xy.length>=4&&Math.hypot(p.xy[0][0]-p.xy.at(-1)[0],p.xy[0][1]-p.xy.at(-1)[1])<1e-6,
      polygons=[],floors=[];
    linked.forEach(P=>(P.features||[]).forEach(f=>{
      const role=norm(getProp(f.props,['ELEMENTO'])),ps=ringParts(P,f);if(!ps.length)return;
      if(['AREAPROJETADA','LIMITEEXTERIOR','INTERSECAO'].includes(role))polygons.push(ps.map(p=>p.xy));
      if(['FUNDO','TOPO'].includes(role))ps.forEach(p=>{
        const z=p.z[0];if(Number.isFinite(z)&&p.z.every(q=>Number.isFinite(q)&&Math.abs(q-z)<1e-7)){
          if(!closed(p)){p.xy.push(p.xy[0]);p.z.push(z);}floors.push(p);
        }
      });
    }));
    // O corte independente usa somente seu próprio contorno, nunca o
    // preenchimento de uma versão atual do mesmo desenho de cava.
    const daylight=parts.filter(p=>closed(p)&&norm(getProp(p.props,['ELEMENTO','TIPO'])).includes('INTERSECAO'));
    if(daylight.length)return {polygons:daylight.map(p=>[p.xy]),floors};
    if(polygons.length)return {polygons,floors};
    const limits=parts.filter(p=>closed(p)&&/LIMITEEXTERIOR|CONTORNO|LIMITECAVA/.test(norm(getProp(p.props,['ELEMENTO','TIPO']))));
    return {polygons:(limits.length?limits:parts.filter(closed)).map(p=>[p.xy]),floors};
  }
  function projectVectorProfile(L,line,met,parts){
    const domain=projectPitDomain(L,parts),all=parts.concat(domain.floors),segments=[],isolated=[],eps=1e-7;
    let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
    all.forEach(p=>p.xy.forEach(q=>{if(q){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1]);}}));
    if(!Number.isFinite(x0))return {segments,points:[],connectedProfile:true,warning:'Projeto sem coordenadas válidas.'};
    const inside=p=>!domain.polygons.length||domain.polygons.some(r=>pointInRings(p,r)||pointOnRings(p,r)),
      boundaries=domain.polygons.flatMap(poly=>poly.map(r=>({xy:r.concat([r[0]]),z:new Array(r.length+1).fill(0)}))),
      missing=[];
    all.forEach(p=>{for(let j=1;j<p.xy.length;j++)if(p.xy[j-1]&&p.xy[j]&&(!Number.isFinite(p.z[j-1])||!Number.isFinite(p.z[j])))
      missing.push({xy:[p.xy[j-1],p.xy[j]],z:[0,0]});});
    const distinct=values=>values.sort((a,b)=>a-b).filter((v,i,a)=>!i||Math.abs(v-a[i-1])>eps),
      uniqPoints=values=>values.sort((a,b)=>a.station-b.station||a.z-b.z).filter((p,i,a)=>!i||Math.abs(p.station-a[i-1].station)>eps||Math.abs(p.z-a[i-1].z)>eps),
      addSegment=run=>{
        if(run.length<2){isolated.push(...run);return;}
        const last=segments.at(-1),a=last&&last.at(-1),b=run[0];
        if(a&&Math.abs(a.station-b.station)<eps&&Math.abs(a.z-b.z)<eps)last.push(...run.slice(1));else segments.push(run);
      };
    {
      // Um eixo dobrado é uma única progressiva. Estender separadamente
      // cada direção criava duas cotas para a mesma dobra em um talude.
      // Apoios externos são permitidos somente antes de A e depois de B.
      const path=line.filter((p,i)=>!i||Math.hypot(p[0]-line[i-1][0],p[1]-line[i-1][1])>eps),length=met.total;
      if(path.length<2||length<=eps)return {segments,points:[],connectedProfile:true,warning:'Eixo da seção sem comprimento válido.'};
      const a=path[0],b=path.at(-1),first=path[1],last=path.at(-2),
        startLength=Math.hypot(first[0]-a[0],first[1]-a[1]),endLength=Math.hypot(b[0]-last[0],b[1]-last[1]),
        ux=(first[0]-a[0])/startLength,uy=(first[1]-a[1])/startLength,
        vx=(b[0]-last[0])/endLength,vy=(b[1]-last[1])/endLength,
        extension=Math.hypot(x1-x0,y1-y0)+Math.hypot(a[0]-(x0+x1)/2,a[1]-(y0+y1)/2)+Math.hypot(b[0]-(x0+x1)/2,b[1]-(y0+y1)/2)+1,
        axis=[[a[0]-ux*extension,a[1]-uy*extension],...path,[b[0]+vx*extension,b[1]+vy*extension]],am=lineMetrics(axis),
        hit=projectCrossings(axis,am,all),known=uniqPoints(hit.points.concat(hit.segments.flat())),
        bad=projectCrossings(axis,am,missing),barriers=distinct(bad.points.map(p=>p.station).concat(bad.segments.flat().map(p=>p.station))),
        border=projectCrossings(axis,am,boundaries),cuts=distinct([0,am.total,...am.cum,...barriers,...border.points.map(p=>p.station),...border.segments.flat().map(p=>p.station)]),intervals=[];
      for(let k=1;k<cuts.length;k++){
        const lo=cuts[k-1],hi=cuts[k];if(hi-lo<=eps||!inside(pointAt(axis,am,(lo+hi)/2)))continue;
        const last=intervals.at(-1),barrier=barriers.some(s=>Math.abs(s-lo)<eps);
        if(last&&Math.abs(last[1]-lo)<eps&&!barrier)last[1]=hi;else intervals.push([lo,hi]);
      }
      for(const [lo,hi] of intervals){
        const values=known.filter(p=>p.station>=lo-eps&&p.station<=hi+eps),groups=[];
        // Recortar no próprio limite (inclusive buracos), não na última
        // crista antes dele. Usar apenas interpolação entre cotas existentes
        // e jamais cruzar uma linha cuja elevação esteja ausente.
        for(const s of [lo,hi]){
          if(values.some(p=>Math.abs(p.station-s)<eps))continue;
          let u=null,v=null;for(const p of known){if(p.station<s)u=p;else if(p.station>s){v=p;break;}}
          if(u&&v&&v.station-u.station>eps&&!barriers.some(b=>b>=u.station-eps&&b<=v.station+eps))
            values.push({station:s,z:u.z+(v.z-u.z)*(s-u.station)/(v.station-u.station)});
        }
        values.sort((a,b)=>a.station-b.station||a.z-b.z);
        values.forEach(p=>{const g=groups.at(-1);if(g&&Math.abs(g[0].station-p.station)<eps)g.push(p);else groups.push([p]);});
        const ordered=[];
        groups.forEach((g,k)=>{
          // Duas cotas na mesma progressiva podem representar uma face
          // vertical: conservar ambas, orientadas pelo trecho vizinho.
          const previous=ordered.at(-1),next=groups[k+1]&&groups[k+1][0],target=previous?previous.z:next?next.z:g[0].z;
          if(Math.abs(g.at(-1).z-target)<Math.abs(g[0].z-target))g.reverse();ordered.push(...g);
        });
        if(ordered.length===1){const p=ordered[0];if(p.station>=extension-eps&&p.station<=extension+length+eps)isolated.push({station:p.station-extension,z:p.z});continue;}
        const clipped=[];
        for(let k=1;k<ordered.length;k++){
          const u=ordered[k-1],v=ordered[k],left=Math.max(extension,u.station),right=Math.min(extension+length,v.station);
          if(right<left-eps)continue;
          if(v.station-u.station<=eps){
            if(u.station>=extension-eps&&u.station<=extension+length+eps){
              for(const p of [u,v]){const q={station:p.station-extension,z:p.z},prev=clipped.at(-1);if(!prev||Math.abs(prev.station-q.station)>eps||Math.abs(prev.z-q.z)>eps)clipped.push(q);}
            }
            continue;
          }
          for(const s of [left,...met.cum.map(s=>extension+s).filter(s=>s>left+eps&&s<right-eps),right]){
            const q={station:s-extension,z:u.z+(v.z-u.z)*(s-u.station)/(v.station-u.station)},prev=clipped.at(-1);
            if(!prev||Math.abs(prev.station-q.station)>eps||Math.abs(prev.z-q.z)>eps)clipped.push(q);
          }
        }
        addSegment(clipped);
      }
    }
    const result={segments,points:uniqPoints(isolated),connectedProfile:true,
      method:'perfil linear pelas cotas XYZ de bancos/rampas; interpolação entre cruzamentos, sem extrapolar'+
        (domain.polygons.length?'; recortado ao domínio da cava':'; sem contorno fechado: limitado ao primeiro/último cruzamento do eixo')};
    if(!segments.length&&result.points.length)result.warning='Somente uma cota de cruzamento disponível; são necessárias ao menos duas cotas para traçar o perfil da cava.';
    return result;
  }
  function projectProfiles(keys,line,met,step,terrain){
    const available=projectSourceOptions(),colors=['#c05b17','#2563eb','#8b5bb3','#07877b','#b04b68'];
    return (keys||[]).map((key,index)=>{
      const option=available.find(x=>x.key===key);
      if(!option)return {key,name:key,color:colors[index%colors.length],segments:[],points:[],warning:'Fonte de projeto não encontrada.'};
      const item={key,name:option.name,mode:option.mode,color:colors[index%colors.length],segments:[],points:[]};
      if(option.mode==='design')Object.assign(item,projectDesignProfile(option.source,line,met,step,terrain));
      else if(option.mode==='vector'){
        const L=option.source,parts=(L.features||[]).filter(f=>featureVisibleSafe(L,f)&&
          !(L._cava2DesignId&&L.gtype==='line'&&f.props?.ELEMENTO==='Interseção')).flatMap(f=>projectVectorParts(f).map(p=>({...p,props:f.props||{}})))
          .map(p=>({...p,xy:p.xy.map(x=>projectXY(L.crs,x))}));
        if(projectIsPit(L))Object.assign(item,projectVectorProfile(L,line,met,parts));
        else Object.assign(item,projectCrossings(line,met,parts),{method:'cruzamentos XYZ/zg; sem superfície interpolada'});
      }else{
        const r=option.source,{d,crs}=projectRasterInfo(r),extra=[];
        // Interseções de centros/bordas da grade preservam lacunas menores
        // que o passo configurado. Não cria nem reamostra uma grade inteira.
        if(String(crs)===String(S.workCRS)&&d&&d.nc&&d.nr){
          for(let i=1;i<line.length;i++)for(const [axis,origin,cell,count] of [[0,d.xll,d.cs,d.nc],[1,d.yll,d.csy||d.cs,d.nr]]){
            if(item.warning)continue;
            const a=line[i-1][axis],b=line[i][axis],delta=b-a;if(!delta||!(cell>0))continue;
            const lo=Math.max(0,Math.ceil((Math.min(a,b)-origin)/cell*2)),hi=Math.min(count*2,Math.floor((Math.max(a,b)-origin)/cell*2));
            if(hi-lo>50000||extra.length+hi-lo+1>50000){item.warning='Grade muito extensa: escolha um eixo menor para preservar lacunas.';break;}
            for(let k=lo;k<=hi;k++){const t=(origin+k*cell/2-a)/delta;if(t>=0&&t<=1)extra.push(met.cum[i-1]+t*(met.cum[i]-met.cum[i-1]));}
          }
        }
        if(!item.warning)item.segments=projectSegments(projectStations(line,met,step,extra),p=>projectRasterSample(r,p),line,met);
        item.method=d&&d.tin?'TIN nativo':'grade de projeto; NoData preservado';
      }
      if(!item.warning&&!item.points.length&&!item.segments.some(s=>s.length))item.warning='A seção não cruza cotas válidas deste projeto.';
      return item;
    });
  }

  function lineEvents(L,line,met,profile,kind){
    const out=[];
    (L.features||[]).forEach((f,fi)=>{
      if(!featureVisibleSafe(L,f))return;
      featureParts(L,f).forEach(part=>{
        for(let si=1;si<line.length;si++)for(let gi=1;gi<part.length;gi++){
          const hit=segmentIntersection(line[si-1],line[si],part[gi-1],part[gi]);if(!hit)continue;
          const segLen=Math.hypot(line[si][0]-line[si-1][0],line[si][1]-line[si-1][1]),
            station=met.cum[si-1]+hit.t*segLen,
            z0=part[gi-1][2],z1=part[gi][2],z=Number.isFinite(z0)&&Number.isFinite(z1)?z0+(z1-z0)*hit.u:topoAt(profile,station);
          const dx=line[si][0]-line[si-1][0],dy=line[si][1]-line[si-1][1];
          const units=[getProp(f.props,['UNID_A','UNIDADE_A']),getProp(f.props,['UNID_B','UNIDADE_B']),
            getProp(f.props,['UNIDADE','DOMINIO','DOMÍNIO','LITOLOGIA'])].filter(v=>v!=null&&String(v).trim()).map(String);
          const attitudeIds=String(getProp(f.props,['ID_ATITUDE','ATITUDE_ID','ORIENTATION_ID'])||'')
            .split(/[;,]/).map(value=>value.trim()).filter(Boolean);
          out.push({kind,station,z,point:hit.point.slice(),sectionAzimuth:(Math.atan2(dx,dy)*180/Math.PI+360)%360,attitudeIds,
            units,label:labelOf(L,f),layerId:L.id,feature:fi,color:styleOf(L,f).stroke||L.color});
        }
      });
    });
    out.sort((a,b)=>a.station-b.station);
    return out.filter((x,i)=>!i||x.layerId!==out[i-1].layerId||Math.abs(x.station-out[i-1].station)>.05);
  }
  function polygonEventsAndRuns(layers,line,met,profile){
    const events=[];
    layers.forEach(L=>(L.features||[]).forEach((f,fi)=>{
      if(!featureVisibleSafe(L,f))return;
      featureParts(L,f).forEach(ring=>{
        for(let si=1;si<line.length;si++)for(let gi=0;gi<ring.length;gi++){
          const hit=segmentIntersection(line[si-1],line[si],ring[gi],ring[(gi+1)%ring.length]);if(!hit)continue;
          const segLen=Math.hypot(line[si][0]-line[si-1][0],line[si][1]-line[si-1][1]),station=met.cum[si-1]+hit.t*segLen;
          const dx=line[si][0]-line[si-1][0],dy=line[si][1]-line[si-1][1];
          events.push({kind:'contact',station,z:topoAt(profile,station),point:hit.point.slice(),units:[labelOf(L,f)],
            sectionAzimuth:(Math.atan2(dx,dy)*180/Math.PI+360)%360,label:labelOf(L,f),layerId:L.id,
            feature:fi,color:styleOf(L,f).stroke||L.color});
        }
      });
    }));
    events.sort((a,b)=>a.station-b.station);
    const uniq=events.filter((x,i)=>!i||x.layerId!==events[i-1].layerId||Math.abs(x.station-events[i-1].station)>.05);
    // Cortes exatos dos domínios, não apenas o rótulo do ponto amostrado.
    // Assim não fica uma coluna branca entre duas unidades quando o
    // preenchimento desce até o eixo X, nem some uma unidade estreita.
    const cuts=[0,met.total,...events.map(e=>e.station)].filter(s=>Number.isFinite(s)&&s>=0&&s<=met.total).sort((a,b)=>a-b),
      bounds=cuts.filter((s,i)=>!i||s-cuts[i-1]>1e-8),runs=[];
    for(let i=1;i<bounds.length;i++){
      const startStation=bounds[i-1],endStation=bounds[i];if(endStation-startStation<1e-8)continue;
      const p=pointAt(line,met,(startStation+endStation)/2);
      let found=null;
      for(const L of layers){
        for(const f of (L.features||[])){
          if(!featureVisibleSafe(L,f))continue;
          const rings=featureParts(L,f);if(pointInRings(p,rings)){
            const st=styleOf(L,f);found={layerId:L.id,label:labelOf(L,f),color:st.color||L.color||'#9ebd6b'};break;
          }
        }
        if(found)break;
      }
      const key=found?found.layerId+'|'+found.label:'';
      const current=runs[runs.length-1];
      if(current&&current.key===key)current.endStation=endStation;
      else runs.push({key,startStation,endStation,...(found||{layerId:null,label:'Sem unidade',color:'#e6e8eb'})});
    }
    runs.forEach(run=>{
      run.startIndex=Math.max(0,profile.dist.findIndex(s=>s>=run.startStation));
      const end=profile.dist.findIndex(s=>s>=run.endStation);run.endIndex=end<0?profile.dist.length-1:end;
    });
    return {events:uniq,runs};
  }
  function mappedPolygonExtents(L,line,met,profile,kind){
    const out=[];
    (L.features||[]).forEach((f,feature)=>{
      if(!featureVisibleSafe(L,f))return;
      const rings=featureParts(L,f),stations=[0,met.total];
      for(let si=1;si<line.length;si++)for(const ring of rings)for(let gi=0;gi<ring.length;gi++){
        const hit=segmentIntersection(line[si-1],line[si],ring[gi],ring[(gi+1)%ring.length]);
        if(hit)stations.push(met.cum[si-1]+hit.t*(met.cum[si]-met.cum[si-1]));
      }
      stations.sort((a,b)=>a-b);
      const cuts=stations.filter((value,index)=>!index||Math.abs(value-stations[index-1])>1e-8);
      for(let i=1;i<cuts.length;i++){
        const startStation=cuts[i-1],endStation=cuts[i];
        const middle=pointAt(line,met,(startStation+endStation)/2);
        if(endStation-startStation<1e-8||!(pointOnRings(middle,rings)||pointInRings(middle,rings)))continue;
        const previous=out[out.length-1];
        if(previous&&previous.feature===feature&&Math.abs(previous.endStation-startStation)<1e-8){
          previous.endStation=endStation;previous.endZ=topoAt(profile,endStation);continue;
        }
        out.push({kind,extentType:'mapped-surface',startStation,endStation,
          startZ:topoAt(profile,startStation),endZ:topoAt(profile,endStation),
          label:labelOf(L,f),layerId:L.id,feature,color:styleOf(L,f).stroke||L.color||'#da6a3a',
          interpretation:null,method:'section-polygon-intersection'});
      }
    });
    return out;
  }
  const LITHOLOGY_COLORS=['#8b5e3c','#d97706','#ca8a04','#65a30d','#15803d','#0f766e','#0e7490','#2563eb','#4f46e5','#7c3aed','#a21caf','#be185d','#b91c1c','#64748b'];
  function lithologyColor(value){
    const key=norm(value)||'SEMLITOLOGIA';let hash=2166136261;
    for(let i=0;i<key.length;i++){hash^=key.charCodeAt(i);hash=Math.imul(hash,16777619);}
    return LITHOLOGY_COLORS[(hash>>>0)%LITHOLOGY_COLORS.length];
  }
  function validHoleRows(rows,depth,source){
    depth=finite(depth);if(depth==null||depth<=0)return [];
    return (Array.isArray(rows)?rows:[]).map((row,index)=>{
      const from=finite(row&&getProp(row,['DE_M','DE','FROM_M','FROM','INICIO_M','INÍCIO_M'])),
        to=finite(row&&getProp(row,['ATE_M','ATÉ_M','ATE','TO_M','TO','FIM_M']));
      if(from==null||to==null||from<0||to<=from||to>depth+1e-8)return null;
      const lithology=String(getProp(row,['LITOLOGIA','LITO','LITHOLOGY','UNIDADE','UNIT'])||'').trim();
      return {from,to,lithology,source,sourceIndex:index,sourceRow:{...(row||{})}};
    }).filter(Boolean).sort((a,b)=>a.from-b.from||a.to-b.to||a.sourceIndex-b.sourceIndex);
  }
  function holeIntervals(feature,depth,provenance){
    const logs=validHoleRows(feature&&feature.geologyLog,depth,'geologyLog'),
      cores=validHoleRows(feature&&feature.coreRuns,depth,'coreRuns'),
      boundaries=[...new Set([...logs,...cores].flatMap(row=>[row.from,row.to]))].sort((a,b)=>a-b),out=[];
    for(let i=1;i<boundaries.length;i++){
      const from=boundaries[i-1],to=boundaries[i];if(to<=from)continue;
      const mid=(from+to)/2,
        log=logs.find(row=>row.from<=mid+1e-9&&row.to>=mid-1e-9),
        core=cores.find(row=>row.from<=mid+1e-9&&row.to>=mid-1e-9),
        chosen=(log&&log.lithology)?log:((core&&core.lithology)?core:(log||core));
      if(!chosen)continue;
      const lithology=chosen.lithology||'Sem litologia',entry={from,to,lithology,
        color:lithologyColor(lithology),source:chosen.source,sourceIndex:chosen.sourceIndex,
        sourceRow:chosen.sourceRow,provenance:{...(provenance||{}),source:chosen.source,sourceIndex:chosen.sourceIndex}};
      const prev=out[out.length-1];
      if(prev&&Math.abs(prev.to-from)<1e-8&&prev.lithology===entry.lithology&&
        prev.source===entry.source&&prev.sourceIndex===entry.sourceIndex)prev.to=to;
      else out.push(entry);
    }
    return out;
  }
  function tracePointAtDepth(trace,depthValue,totalDepth){
    if(!Array.isArray(trace)||!trace.length)return null;
    const total=Math.max(0,finite(totalDepth)||0),last=trace.length-1,
      md=trace.map((p,i)=>Number.isFinite(+p.md)?+p.md:(last?total*i/last:0)),target=clamp(+depthValue||0,0,total);
    if(target<md[0]-1e-8||target>md[last]+1e-8)return null;
    if(target<=md[0])return {...trace[0],md:target};
    if(target>=md[last])return {...trace[last],md:target};
    let i=1;while(i<md.length-1&&md[i]<target)i++;
    const a=trace[Math.max(0,i-1)],b=trace[i]||a,ma=md[Math.max(0,i-1)]||0,mb=md[i]??ma,
      t=mb>ma?(target-ma)/(mb-ma):0;
    if(b.breakBefore&&target>ma+1e-8&&target<mb-1e-8)return null;
    return {station:a.station+(b.station-a.station)*t,z:a.z+(b.z-a.z)*t,md:target};
  }
  function traceSliceByDepth(trace,from,to,totalDepth){
    const runs=[];let run=[];
    (trace||[]).forEach(p=>{if(p.breakBefore&&run.length){runs.push(run);run=[];}run.push(p);});
    if(run.length)runs.push(run);
    return runs.flatMap(part=>{
      const lo=Math.max(from,part[0].md??0),hi=Math.min(to,part[part.length-1].md??totalDepth);
      if(hi<=lo)return [];
      const start=tracePointAtDepth(part,lo,totalDepth),end=tracePointAtDepth(part,hi,totalDepth);
      if(!start||!end||!Number.isFinite(start.z)||!Number.isFinite(end.z))return [];
      const inner=part.filter(p=>Number.isFinite(+p.md)&&p.md>lo&&p.md<hi).map(p=>({...p}));
      return [{...start,breakBefore:true},...inner,end];
    });
  }
  function projectHoleTrace(points,line,met,corridor){
    const trace=[],radius=Math.max(0,+corridor||0)/2,eps=1e-8;
    const roots=(a,b,c)=>{
      if(Math.abs(a)<1e-15)return Math.abs(b)<1e-15?[]:[-c/b];
      const d=b*b-4*a*c;if(d<0)return [];
      const sq=Math.sqrt(d);return [(-b-sq)/(2*a),(-b+sq)/(2*a)];
    };
    for(let index=1;index<points.length;index++){
      const a=points[index-1],b=points[index];if(!Number.isFinite(a.z)||!Number.isFinite(b.z))continue;
      const dx=b.x-a.x,dy=b.y-a.y,xyLength=Math.hypot(dx,dy),cuts=[0,1],at=t=>{
        const x=a.x+dx*t,y=a.y+dy*t,hit=closestOnLine([x,y],line,met);
        return {station:hit.station,offset:hit.distance,z:a.z+(b.z-a.z)*t,md:a.md+(b.md-a.md)*t,x,y,sectionSegment:hit.segment};
      };
      // Exact crossings with each segment's corridor capsule (side lines
      // and endpoint circles). Their union also handles a bent section.
      for(let si=1;si<line.length;si++){
        const p=line[si-1],q=line[si],vx=q[0]-p[0],vy=q[1]-p[1],length=Math.hypot(vx,vy);
        if(!length)continue;
        const cross0=(a.x-p[0])*vy-(a.y-p[1])*vx,crossD=dx*vy-dy*vx;
        if(Math.abs(crossD)>1e-15)cuts.push((radius*length-cross0)/crossD,(-radius*length-cross0)/crossD);
        const dot0=(a.x-p[0])*vx+(a.y-p[1])*vy,dotD=dx*vx+dy*vy;
        if(Math.abs(dotD)>1e-15)cuts.push(-dot0/dotD,(length*length-dot0)/dotD);
        for(const end of [p,q]){
          const ox=a.x-end[0],oy=a.y-end[1];
          cuts.push(...roots(dx*dx+dy*dy,2*(ox*dx+oy*dy),ox*ox+oy*oy-radius*radius));
        }
      }
      const sorted=cuts.filter(t=>Number.isFinite(t)&&t>=0&&t<=1).sort((x,y)=>x-y),
        boundaries=sorted.filter((t,i)=>!i||Math.abs(t-sorted[i-1])>1e-10);
      for(let i=1;i<boundaries.length;i++){
        const lo=boundaries[i-1],hi=boundaries[i];if(at((lo+hi)/2).offset>radius+eps)continue;
        const steps=Math.max(1,Math.ceil((hi-lo)*xyLength/Math.max(.25,Math.min(2,radius/4||.25))));
        for(let j=0;j<=steps;j++){
          const p=at(lo+(hi-lo)*j/steps),last=trace[trace.length-1];
          if(last&&Math.abs(last.md-p.md)<eps)continue;
          const separation=last?Math.hypot(p.x-last.x,p.y-last.y):0;
          p.breakBefore=!!last&&((j===0&&Math.abs(last.md-p.md)>eps)||
            Math.abs(p.station-last.station)>separation*4+eps);
          trace.push(p);
        }
      }
    }
    return trace;
  }
  function importedHoleTrace(L,feature){
    const raw=feature&&feature.boreholeTrace,collarOnly=feature?.boreholeSource?.method==='collar-only';
    if(!Array.isArray(raw)||raw.length<(collarOnly?1:2)||(collarOnly&&raw.length!==1))return {error:'Trajetória importada ausente ou incompleta; reimporte a sondagem.'};
    if(raw.length>100000)return {error:'Trajetória importada excede 100 mil estações; separe o conjunto para processar com segurança.'};
    const points=[];
    for(let i=0;i<raw.length;i++){
      const p=raw[i],md=finite(p&&p.md),x=finite(p&&p.x),y=finite(p&&p.y),z=finite(p&&p.z),
        xyz=x==null||y==null||z==null?null:reprojectPoint(L,[x,y,z]);
      if(md==null||md<0||!xyz||!Number.isFinite(xyz[2]))return {error:'Trajetória importada contém XYZ/MD inválidos na estação '+(i+1)+'.'};
      if((i===0&&Math.abs(md)>1e-8)||(i>0&&md<=points[i-1].md))return {error:'Trajetória importada deve começar em MD 0 e ter profundidades medidas estritamente crescentes.'};
      points.push({x:xyz[0],y:xyz[1],z:xyz[2],md});
    }
    // Collar sem profundidade/desvio documenta só a boca. A presença de
    // atributos ou logs não autoriza inventar orientação e extensão.
    if(collarOnly)return {points,depth:null,statedDepth:null,sourceDepth:0,collarOnly:true};
    const statedRaw=getProp(feature.props||{},['PROF_M','PROFUNDIDADE','PROF_TOTAL','PROFUNDIDADETOTAL','DEPTH','TOTALDEPTH','FINALDEPTH']),
      stated=finite(statedRaw),lastDepth=points[points.length-1].md;
    if(statedRaw!=null&&(stated==null||stated<=0))return {error:'Profundidade total inválida na sondagem importada.'};
    const depth=stated==null?lastDepth:Math.min(stated,lastDepth),clipped=[];
    if(depth<=0)return {error:'Trajetória importada sem profundidade positiva.'};
    for(const p of points){
      if(p.md<=depth){clipped.push(p);continue;}
      const a=clipped[clipped.length-1];
      if(a&&a.md<depth){const t=(depth-a.md)/(p.md-a.md);clipped.push({x:a.x+(p.x-a.x)*t,y:a.y+(p.y-a.y)*t,z:a.z+(p.z-a.z)*t,md:depth});}
      break;
    }
    return {points:clipped,depth,statedDepth:stated,sourceDepth:lastDepth};
  }
  function holeObjects(L,line,met,profile,corridor,raster,warnings){
    const out=[],outside=new Set(),filtered=new Set(),collars=new Set();
    (L.features||[]).forEach((f,fi)=>{
      if(!featureVisibleSafe(L,f)){filtered.add(fi);return;}
      const parts=holeParts(L,f),props=f.props||{},mappedId=holeProp(L,f,'ID_FURO',['ID_FURO','FURO','HOLEID']),
        holeId=mappedId==null||String(mappedId).trim()===''?labelOf(L,f):String(mappedId),
        provenance={layerId:L.id,layerName:String(L.name||''),feature:fi,holeId};
      // O desvio medido/calculado na importação é a geometria do furo.
      // Não substituí-lo por uma reta de azimute/mergulho da boca nem
      // recalcular MD pela soma das cordas (MD é profundidade de sondagem).
      if(L._geology?.importedBoreholes===true||Object.prototype.hasOwnProperty.call(f,'boreholeTrace')){
        const imported=importedHoleTrace(L,f);
        if(imported.error){if(warnings)warnings.push(holeId+': '+imported.error);return;}
        const sourceProvenance={...provenance,traceSource:'boreholeTrace',sourceCRS:L.crs||S.workCRS,
          method:String(f.boreholeSource&&f.boreholeSource.method||'imported-desurvey')};
        if(imported.collarOnly){
          const point=imported.points[0],hit=closestOnLine([point.x,point.y],line,met);
          if(hit.distance>Math.max(0,+corridor||0)/2+1e-8){outside.add(fi);return;}
          out.push({label:holeId,layerId:L.id,layerName:String(L.name||''),feature:fi,
            trace:[{...point,md:0,station:hit.station,offset:hit.distance,sectionSegment:hit.segment}],
            depth:null,offset:hit.distance,collarOnly:true,projection:'collar-point-to-section',
            elevationSource:'imported-trace-z',assumedVertical:false,measuredDepthSource:null,intervals:[],
            provenance:sourceProvenance,color:styleOf(L,f).stroke||'#7c3aed'});
          return;
        }
        const trace=projectHoleTrace(imported.points,line,met,corridor);
        if(trace.length<2){outside.add(fi);return;}
        out.push({label:holeId,layerId:L.id,layerName:String(L.name||''),feature:fi,trace,depth:imported.depth,
          offset:closestOnLine([imported.points[0].x,imported.points[0].y],line,met).distance,
          projection:'desurvey-xy-to-section',elevationSource:'imported-trace-z',assumedVertical:false,
          measuredDepthSource:'boreholeTrace.md',intervals:holeIntervals(f,imported.depth,sourceProvenance),
          provenance:sourceProvenance,color:styleOf(L,f).stroke||'#7c3aed'});
        return;
      }
      if(L.gtype==='line'){
        const before=out.length;
        parts.forEach(part=>{
          if(part.some(p=>!Number.isFinite(p[2])))return;
          let measured=0;const points=part.map((p,i)=>{if(i){const a=part[i-1];measured+=Math.hypot(p[0]-a[0],p[1]-a[1],p[2]-a[2]);}
            return {x:p[0],y:p[1],z:p[2],md:measured};}),
            stated=finite(getProp(props,['PROF_M','PROFUNDIDADE','PROF_TOTAL','PROFUNDIDADETOTAL','DEPTH','TOTALDEPTH','FINALDEPTH'])),
            depth=stated!=null&&stated>0?Math.min(stated,measured||stated):measured;
          const clipped=[];
          for(const p of points){
            if(p.md<=depth){clipped.push(p);continue;}
            const a=clipped[clipped.length-1];
            if(a&&a.md<depth){const t=(depth-a.md)/(p.md-a.md);
              clipped.push({x:a.x+(p.x-a.x)*t,y:a.y+(p.y-a.y)*t,z:a.z+(p.z-a.z)*t,md:depth});}
            break;
          }
          const trace=projectHoleTrace(clipped,line,met,corridor);
          if(trace.length>1)out.push({label:holeId,layerId:L.id,layerName:String(L.name||''),feature:fi,trace,depth,
            projection:'sample-xy-to-section',elevationSource:'geometry-z',
            intervals:holeIntervals(f,depth,provenance),provenance,color:styleOf(L,f).stroke||'#7c3aed'});
        });
        if(out.length===before&&warnings)warnings.push(holeId+': linha sem trecho XYZ válido dentro do corredor da seção.');
        return;
      }
      if(!parts.length){if(warnings)warnings.push(holeId+': posição da boca inválida.');return;}
      parts.forEach(part=>part.forEach(p=>{
        const q=closestOnLine(p,line,met);
        const topRaw=holeProp(L,f,'COTA_BOCA',['COTA','COTA_BOCA','ELEVACAO','ELEVAÇÃO','ALTITUDE','RL','Z']),topProp=holeNumber(topRaw),
          pointZ=Number.isFinite(p[2])?p[2]:null,
          top=topProp!=null?topProp:(pointZ!=null?pointZ:raster?sampleGrid(raster.d._full||raster.d,p[0],p[1]):topoAt(profile,q.station)),
          elevationSource=topProp!=null?'collar-property':pointZ!=null?'geometry-z':raster?'collar-mdt':'section-mdt',
          depthRaw=holeProp(L,f,'PROF_M',['PROF_M','PROFUNDIDADE','PROF_TOTAL','PROFUNDIDADETOTAL','DEPTH','TOTALDEPTH','FINALDEPTH']),
          depth=holeNumber(depthRaw),hasDepth=depthRaw!=null&&String(depthRaw).trim()!=='',
          azRaw=holeProp(L,f,'AZIMUTE',['AZIMUTE','AZIMUTH','AZ','DIRECAO','DIREÇÃO']),az=holeNumber(azRaw),
          dipValue=holeProp(L,f,'INCLINACAO',['MERGULHO','DIP','INCLINACAO','INCLINAÇÃO']),dipRaw=holeNumber(dipValue),dip=dipRaw==null?90:dipRaw;
        if(topRaw!=null&&String(topRaw).trim()!==''&&topProp==null){if(warnings)warnings.push(holeId+': cota da boca inválida; corrija o atributo antes de gerar.');return;}
        if(hasDepth&&(depth==null||depth<=0)){if(warnings)warnings.push(holeId+': profundidade total inválida; corrija o atributo antes de gerar.');return;}
        if(!Number.isFinite(top)){
          if(warnings)warnings.push(holeId+': sem cota e profundidade válidas para representar o furo: informe a cota da boca ou um MDT com dados nessa posição.');return;
        }
        if(!hasDepth){
          if(q.distance>Math.max(0,+corridor||0)/2+1e-8){outside.add(fi);return;}
          out.push({label:holeId,layerId:L.id,layerName:String(L.name||''),feature:fi,
            trace:[{x:p[0],y:p[1],z:top,md:0,station:q.station,offset:q.distance,sectionSegment:q.segment}],
            depth:null,offset:q.distance,collarOnly:true,projection:'collar-point-to-section',
            elevationSource,assumedVertical:false,measuredDepthSource:null,intervals:[],provenance,
            color:styleOf(L,f).stroke||'#7c3aed'});
          collars.add(fi);return;
        }
        if((dipValue!=null&&String(dipValue).trim()!==''&&dipRaw==null)||dip<0||dip>90||
          (dip<90&&(az==null||az<0||az>360))){
          if(warnings)warnings.push(holeId+': inclinação/azimute inválidos; confira a orientação do furo.');return;
        }
        const
          rad=dip*Math.PI/180,azr=(az==null?0:az)*Math.PI/180,
          hx=depth*Math.cos(rad)*Math.sin(azr),hy=depth*Math.cos(rad)*Math.cos(azr);
        const trace=projectHoleTrace([{x:p[0],y:p[1],z:top,md:0},
          {x:p[0]+hx,y:p[1]+hy,z:top-depth*Math.sin(rad),md:depth}],line,met,corridor);
        if(trace.length<2){outside.add(fi);return;}
        out.push({label:holeId,layerId:L.id,layerName:String(L.name||''),feature:fi,offset:q.distance,depth,
          trace,projection:'sample-xy-to-section',assumedVertical:dipRaw==null,
          elevationSource,
          intervals:holeIntervals(f,depth,provenance),provenance,color:styleOf(L,f).stroke||'#7c3aed'});
      }));
    });
    if(warnings){
      const visible=new Set(out.map(h=>h.feature));for(const id of visible)outside.delete(id);
      if(outside.size)warnings.push(String(L.name||'Sondagens')+': '+outside.size+' furo(s) fora do corredor total de '+corridor+' m (±'+Math.max(0,+corridor||0)/2+' m do eixo). Confira o eixo A–B ou a largura do corredor.');
      if(filtered.size)warnings.push(String(L.name||'Sondagens')+': '+filtered.size+' furo(s) excluído(s) pelo filtro ou pela categoria da camada.');
      if(collars.size)warnings.push(String(L.name||'Sondagens')+': '+collars.size+' boca(s) sem profundidade/trajetória: representadas apenas por ponto cotado.');
    }
    return out;
  }

  /* ----------------------------------------------------------------------
     Interpretação controlada por mapeamento de campo

     DIRECAO é strike pela regra da mão direita (RHR). A projeção usa apenas
     atitudes planares válidas e preserva a fonte de cada inferência. Pontos
     sem atitude continuam aparecendo como observações, mas não controlam o
     mergulho de contatos/falhas. */
  function apparentDip(strike,dip,sectionAzimuth){
    strike=finite(strike);dip=finite(dip);sectionAzimuth=finite(sectionAzimuth);
    if(strike==null||dip==null||sectionAzimuth==null||dip<0||dip>90)return NaN;
    if(dip===0)return 0;
    const angle=(sectionAzimuth-strike)*Math.PI/180,
      safeDip=Math.min(89.999999,Math.abs(dip))*Math.PI/180,
      value=Math.atan(Math.tan(safeDip)*Math.sin(angle))*180/Math.PI;
    if(Math.abs(dip-90)<1e-9&&Math.abs(Math.sin(angle))>1e-9)return Math.sign(value)*90;
    return Math.abs(value)<1e-10?0:value;
  }
  function closestOnPart(point,part){
    if(!part||!part.length)return null;
    if(part.length===1)return {point:part[0],distance:Math.hypot(point[0]-part[0][0],point[1]-part[0][1])};
    const met=lineMetrics(part),hit=closestOnLine(point,part,met);
    return {point:hit.point,distance:hit.distance};
  }
  function sourceId(L,f,index){
    return String(getProp(f&&f.props,['ID','CODIGO','CÓDIGO','ID_MEDIDA','AMOSTRA','COD_AMOSTRA','FID'])??(index+1));
  }
  function hasFieldValue(value){return value!==undefined&&value!==null&&String(value).trim()!=='';}
  function mappedFieldValue(mapping,record,L,f,canonical,aliases){
    let value=null;
    if(mapping&&typeof mapping.fieldValue==='function'){
      try{value=mapping.fieldValue(L,f,canonical);}catch(e){value=null;}
    }
    if(!hasFieldValue(value)&&record&&record.values&&typeof record.values==='object')
      value=getProp(record.values,[canonical,...(aliases||[])]);
    if(!hasFieldValue(value))value=getProp(f&&f.props,[canonical,...(aliases||[])]);
    return value;
  }
  function structuralRecords(layers,roles){
    const out=[];
    (layers||[]).forEach(L=>(L.features||[]).forEach((f,feature)=>{
      if(!featureVisibleSafe(L,f))return;
      const kind=String(L._geology&&L._geology.kind||'').toLowerCase(),
        declaredRole=roles&&roles[String(L.id)],role=declaredRole||roleForLayer(L),
        declaredKind=!kind&&({structure:'acamamento',fault:'falha',fracture:'fratura',vein:'veio',shearzone:'zona-cisalhamento'})[declaredRole],
        // O papel escolhido na seção é contexto de leitura, não adoção da
        // camada nem declaração da convenção angular de seus atributos.
        orientationLayer=declaredKind?Object.assign({},L,{_geology:Object.assign({},L._geology,{kind:declaredKind})}):L;
      /* fieldMapping é opcional e carregado depois deste módulo. Consulte a
         API dinamicamente para que projetos antigos continuem autônomos. */
      const mapping=api.fieldMapping,legacyField=f._field&&typeof f._field==='object'?f._field:{},
        mappedRecord=mapping&&typeof mapping.fieldRecord==='function'?(function(){
          try{return mapping.fieldRecord(orientationLayer,f,feature)||null;}catch(e){return null;}
        })():null,
        field=Object.assign({},legacyField,mappedRecord&&mappedRecord.meta&&typeof mappedRecord.meta==='object'?mappedRecord.meta:{}),
        fieldStatus=norm(mappedRecord&&mappedRecord.status||legacyField.status||'');
      /* A ausência de status é o contrato legado. Na ficha nova, rascunhos
         e registros inválidos não podem controlar contatos ou falhas. */
      if(/^(DRAFT|RASCUNHO|INVALID|INVALIDO)$/.test(fieldStatus))return;
      if(['lineacao','plunging','dobra','sondagem','spt'].includes(kind))return;
      const rawDirection=finite(mappedFieldValue(mapping,mappedRecord,L,f,'DIRECAO',
          ['DIREÇÃO','STRIKE','DIPDIR','DIP_DIR','RUMO','AZIMUTE','AZIMUTH'])),
        dip=finite(mappedFieldValue(mapping,mappedRecord,L,f,'MERGULHO',
          ['DIP','INCLINACAO','INCLINAÇÃO'])),
        orientationRef=norm(mappedFieldValue(mapping,mappedRecord,L,f,'REF_ORIENT',
          ['ORIENT_REF','CONVENCAO','CONVENÇÃO'])||L._geology&&L._geology.orientationRef||
          (getProp(f.props,['STRIKE'])!=null?'strike_rhr':getProp(f.props,['DIPDIR','DIP_DIR'])!=null?'dip_direction':''));
      let orientation=null;
      if(mapping&&typeof mapping.orientationOf==='function'){
        try{orientation=mapping.orientationOf(orientationLayer,f);}catch(e){return;}
        if(!orientation||!orientation.valid||orientation.type!=='planar')return;
      }else{
        if(rawDirection==null||rawDirection<0||rawDirection>360||dip==null||dip<0||dip>90||
          !['STRIKERHR','DIPDIRECTION','DIPDIR'].includes(orientationRef))return;
        orientation={valid:true,type:'planar',direction:rawDirection%360,dip,ref:orientationRef,
          strike:orientationRef==='STRIKERHR'?rawDirection%360:(rawDirection+270)%360};
      }
      const parts=featureParts(L,f);if(!parts.length)return;
      out.push({strike:orientation.strike,dip:orientation.dip,rawDirection:orientation.direction??rawDirection,
        orientationRef:orientation.ref||orientationRef,role,parts,point:parts[0][0],
        unit:String(mappedFieldValue(mapping,mappedRecord,L,f,'UNIDADE',
          ['DOMINIO','DOMÍNIO','LITOLOGIA','FORMACAO','FORMAÇÃO'])||''),
        quality:String(mappedFieldValue(mapping,mappedRecord,L,f,'CONFIANCA',
          ['CONFIANÇA','QUALIDADE','PRECISAO','PRECISÃO'])||''),
        locationConfidenceM:finite(mappedFieldValue(mapping,mappedRecord,L,f,'PREC_LOC_M',
          ['LOC_CONF_M','ERRO_M']))??finite(field.accuracyM),
        orientationConfidenceDeg:finite(mappedFieldValue(mapping,mappedRecord,L,f,'PREC_ORI_G',
          ['ORI_CONF_G','ERRO_GRAU']))??finite(field.orientationAccuracyDeg),
        identityConfidence:String(mappedFieldValue(mapping,mappedRecord,L,f,'CONF_IDENT',
          ['IDENT_CONF'])||field.identityConfidence||''),
        source:{layerId:L.id,layerName:L.name||'',feature,kind:String(L._geology&&L._geology.kind||''),
          id:sourceId(L,f,feature),fieldId:String(field.fieldId||field.id||sourceId(L,f,feature)),label:labelOf(L,f),
          sourceFile:String(field.sourceFile||''),operator:String(field.operator||''),origin:String(field.origin||''),
          source:String(field.source||'camada'),observedAt:String(field.observedAt||''),
          sourceType:String(field.source||'camada')}});
    }));
    return out;
  }
  function nearestStructure(point,records,radius,options){
    radius=Math.max(0,+radius||0);let best=null;options=options||{};
    const units=(options.units||[]).map(norm).filter(Boolean);
    (records||[]).forEach(record=>{
      if(options.event&&!compatibleStructure(options.event,record))return;
      const match=options.event?structureMatch(options.event,record):'compatible',rank=match==='linked'?0:match==='direct'?1:2;
      if(options.event&&(options.event.attitudeIds||[]).length&&match!=='linked')return;
      const recordUnit=norm(record.unit);
      if(match==='compatible'&&units.length&&recordUnit&&!units.includes(recordUnit))return;
      let local=null;(record.parts||[]).forEach(part=>{const hit=closestOnPart(point,part);if(hit&&(!local||hit.distance<local.distance))local=hit;});
      if(!local||local.distance>radius+1e-9)return;
      if(!best||rank<best.rank||(rank===best.rank&&local.distance<best.distance))best={record,distance:local.distance,point:local.point,rank,match};
    });
    return best;
  }
  function structureMatch(event,record){
    const source=record.source||{},direct=event.layerId!=null&&String(event.layerId)===String(source.layerId)&&event.feature===source.feature,
      linked=(event.attitudeIds||[]).some(id=>String(id)===String(source.id)||String(id)===String(source.fieldId));
    return linked?'linked':direct?'direct':'compatible';
  }
  function compatibleStructure(event,record){
    const source=record.source||{};
    if(structureMatch(event,record)!=='compatible')return true;
    const role=record.role||roleForLayer({_geology:{kind:source.kind},name:source.layerName,gtype:'point'});
    if(event.kind==='contact')return ['structure','contact'].includes(role);
    return ['fault','fracture','vein','shearzone'].includes(event.kind)&&role===event.kind;
  }
  function confidenceFor(record,distance,radius){
    const q=norm(record&&record.quality),base=/ALTA|BOA|CONFIRM|MEDID/.test(q)?1:
      /BAIXA|RUIM|INFERID|DUVID/.test(q)?.42:/MEDIA|MODERAD|REGULAR/.test(q)?.7:.72,
      spatial=radius>0?(.55+.45*(1-clamp(distance/radius,0,1))):1,
      loc=record&&record.locationConfidenceM!=null?(.6+.4*(1-clamp(record.locationConfidenceM/radius,0,1))):1,
      ori=record&&record.orientationConfidenceDeg!=null?(.55+.45*(1-clamp(record.orientationConfidenceDeg/45,0,1))):1,
      score=clamp(base*spatial*loc*ori,0,1);
    return {score,label:score>=.76?'alta':score>=.5?'média':'baixa'};
  }
  function projectFieldEvent(event,records,options){
    options=options||{};if(!event||!Array.isArray(event.point)||!Number.isFinite(+event.z))return null;
    const radius=Math.max(1,+options.radius||300),near=nearestStructure(event.point,records,radius,{units:event.units,event});if(!near)return null;
    const sectionAz=finite(options.sectionAzimuth)??finite(event.sectionAzimuth),
      app=apparentDip(near.record.strike,near.record.dip,sectionAz);
    if(!Number.isFinite(app))return null;
    const requestedDepth=Math.max(1,+options.depth||150),total=Math.max(0,+options.total||0),
      direction=app<0?-1:1,angle=Math.abs(app)*Math.PI/180,
      idealHorizontal=angle<1e-6?Math.min(radius,requestedDepth):requestedDepth/Math.tan(angle),
      available=direction>0?Math.max(0,total-event.station):Math.max(0,event.station),
      horizontal=Math.min(Math.max(0,idealHorizontal),available),
      actualDepth=angle<1e-6?0:Math.min(requestedDepth,horizontal*Math.tan(angle)),
      confidence=confidenceFor(near.record,near.distance,radius);
    return {method:near.match==='linked'?'linked-field-attitude':near.match==='direct'?'feature-attitude':'nearest-field-attitude',origin:'mapeamento-de-campo',strike:near.record.strike,
      trueDip:near.record.dip,apparentDip:app,distance:near.distance,requestedDepth,depth:actualDepth,
      startStation:event.station,startZ:event.z,endStation:event.station+direction*horizontal,endZ:event.z-actualDepth,
      confidence:confidence.label,confidenceScore:confidence.score,quality:near.record.quality||'',
      locationConfidenceM:near.record.locationConfidenceM,orientationConfidenceDeg:near.record.orientationConfidenceDeg,
      identityConfidence:near.record.identityConfidence||'',orientationRef:near.record.orientationRef,
      rawDirection:near.record.rawDirection,source:{...near.record.source},
      sourcePoint:near.point&&near.point.slice?near.point.slice():near.point};
  }
  function observationObjects(layers,line,met,profile,corridor,kind){
    const out=[];
    (layers||[]).forEach(L=>(L.features||[]).forEach((f,feature)=>{
      if(!featureVisibleSafe(L,f))return;
      featureParts(L,f).forEach(part=>part.forEach(point=>{
        const hit=closestOnLine(point,line,met);if(hit.distance>corridor/2)return;
        const props=f.props||{},propZ=finite(getProp(props,['COTA','ELEVACAO','ELEVAÇÃO','ALTITUDE','RL','Z'])),
          z=Number.isFinite(point[2])?point[2]:(propZ!=null?propZ:topoAt(profile,hit.station));
        out.push({kind:kind||'observation',station:hit.station,z,offset:hit.distance,
          label:labelOf(L,f),color:styleOf(L,f).stroke||L.color||'#e07b24',
          source:{layerId:L.id,layerName:L.name||'',feature,kind:String(L._geology&&L._geology.kind||''),id:sourceId(L,f,feature)}});
      }));
    }));
    return out;
  }
// Interseção da cortina vertical de uma polilinha com uma grade regular de blocos.
window.GeoMineSectionBlocks=(()=>{
  const cache=new WeakMap();
  const opacity=L=>Math.max(0,Math.min(1,Number(L.sym?.opacity??1)));
  function segments(m,line,met){
    const out=[],different=m.crs&&S.workCRS&&m.crs!==S.workCRS;
    let transform;
    if(different){
      try{transform=proj4(S.workCRS,m.crs);}catch(_){return out;}
    }
    function project(p){
      let v=p;
      if(transform){
        try{v=transform.forward([p[0],p[1]]);}catch(_){return null;}
      }
      if(!v||!Number.isFinite(v[0])||!Number.isFinite(v[1]))return null;
      return [(v[0]-m.ox)/m.dx,(v[1]-m.oy)/m.dy];
    }
    function visit(a,b,pa,pb,start,end,depth){
      if(!pa||!pb||!(end>start))return;
      if(different&&depth<12){
        const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2],pm=project(mid);
        if(!pm)return;
        if(Math.hypot(pm[0]-(pa[0]+pb[0])/2,pm[1]-(pa[1]+pb[1])/2)>.01){
          visit(a,mid,pa,pm,start,(start+end)/2,depth+1);
          visit(mid,b,pm,pb,(start+end)/2,end,depth+1);
          return;
        }
      }
      let t0=0,t1=1;
      const vx=pb[0]-pa[0],vy=pb[1]-pa[1];
      for(const [p,v,max] of [[pa[0],vx,m.nx],[pa[1],vy,m.ny]]){
        if(v===0){if(p<0||p>max)return;continue;}
        const a=-p/v,b=(max-p)/v;
        t0=Math.max(t0,Math.min(a,b));t1=Math.min(t1,Math.max(a,b));
      }
      if(t1>t0)out.push({x:pa[0],y:pa[1],vx,vy,start,length:end-start,t0,t1});
    }
    for(let n=1;n<line.length;n++)visit(line[n-1],line[n],project(line[n-1]),project(line[n]),met.cum[n-1],met.cum[n],0);
    return out;
  }
  function cellAt(p,v,n){
    const near=Math.round(p);
    if(Math.abs(p-near)<1e-9)p=near;
    return Math.min(n-1,Math.max(0,v<0?Math.ceil(p)-1:Math.floor(p)));
  }
  // Traverse somente as faces atravessadas pelo eixo. A estação sempre está no CRS do perfil.
  function columns(m,g,t0,t1,visit){
    let t=t0,i=cellAt(g.x+g.vx*t,g.vx,m.nx),j=cellAt(g.y+g.vy*t,g.vy,m.ny);
    while(t<t1&&i>=0&&i<m.nx&&j>=0&&j<m.ny){
      const tx=g.vx?((g.vx>0?i+1:i)-g.x)/g.vx:Infinity;
      const ty=g.vy?((g.vy>0?j+1:j)-g.y)/g.vy:Infinity;
      const end=Math.min(tx,ty,t1);
      if(end>t)visit(i+j*m.nx,t,end);
      if(end>=t1)break;
      if(tx<=ty)i+=Math.sign(g.vx);
      if(ty<=tx)j+=Math.sign(g.vy);
      t=Math.max(t,end);
    }
  }
  function slice(m,data,line,met,key){
    const previous=cache.get(m);
    if(previous?.key===key&&previous.data===data)return previous.value;
    const parts=segments(m,line,met),area=m.nx*m.ny,at=window.GeoMineBlockModel.locator(m);
    let lo=m.nz,hi=-1;
    for(const g of parts){
      columns(m,g,g.t0,g.t1,column=>{
        // A extensão só precisa examinar blocos além dos extremos já confirmados.
        for(let k=data.box.k0;k<lo&&k<=data.box.k1;k++)if(data.on[at(column+k*area)]){lo=k;break;}
        for(let k=data.box.k1;k>hi&&k>=data.box.k0;k--)if(data.on[at(column+k*area)]){hi=k;break;}
      });
    }
    const value=hi>=lo?{parts,zmin:m.oz+lo*m.dz,zmax:m.oz+(hi+1)*m.dz}:null;
    cache.set(m,{data,key,value});
    return value;
  }
  function cut(line,met){
    const api=window.GeoMineGeology?.blockViews,models=[];
    if(!api||!Array.isArray(line)||!met?.total)return models;
    const key=S.workCRS+'|'+JSON.stringify(line),order=new Map((S.stack||[]).map((key,i)=>[key,i]));
    for(const L of S.layers||[]){
      if(!api.isLayer(L)||!treeNodeShown({o:L})||!(opacity(L)>0))continue;
      const m=api.modelOf(L);
      if(!m)continue;
      const data=api.data(m);
      if(!data.count)continue;
      const geometry=[m.crs,m.ox,m.oy,m.oz,m.dx,m.dy,m.dz,m.nx,m.ny,m.nz].join(',');
      const s=slice(m,data,line,met,key+'|'+geometry);
      if(s)models.push({id:m.id,layerId:L.id,name:L.name,opacity:opacity(L),...s});
    }
    return models.sort((a,b)=>(order.get('L:'+b.layerId)??0)-(order.get('L:'+a.layerId)??0));
  }
  function paint(ctx,cuts,X,Y,box){
    const api=window.GeoMineGeology?.blockViews;
    const legends=new Map();
    if(!api)return legends;
    const density=ctx.getTransform?.().a||1,snap=p=>Math.round(p*density)/density;
    for(const c of cuts||[]){
      const L=(S.layers||[]).find(l=>l.id===c.layerId&&api.isLayer(l)),m=L&&api.modelOf(L);
      if(!m||!treeNodeShown({o:L})||!(opacity(L)>0))continue;
      const data=api.data(m),area=m.nx*m.ny,palette=m.palette[m.colorBy],at=window.GeoMineBlockModel.locator(m);
      const entries=L.sym?.mode==='cat'?L.sym.cats:L.sym?.mode==='grad'?L.sym.classes:null;
      const visibleClasses=new Map(),read=window.GeoMineBlockModel.reader(m,m.colorBy);
      legends.set(c.id,visibleClasses);
      const k0=Math.max(data.box.k0,Math.floor((box.bottomZ-m.oz)/m.dz));
      const k1=Math.min(data.box.k1,Math.ceil((box.topZ-m.oz)/m.dz)-1);
      if(!(k0<=k1))continue;
      const rows=k1+1-k0,cssColors=new Map();
      const pixels=Math.max(1,Math.ceil(Math.abs(Y(m.oz+k0*m.dz)-Y(m.oz+(k1+1)*m.dz))*density));
      const rowSamples=Math.min(rows,2*pixels);
      ctx.save();ctx.globalAlpha*=opacity(L);
      for(const g of c.parts){
        const t0=Math.max(g.t0,(box.firstS-g.start)/g.length),t1=Math.min(g.t1,(box.lastS-g.start)/g.length);
        if(!(t1>t0))continue;
        const sx=t=>X(g.start+t*g.length);
        function column(index,a,b){
          const left=snap(sx(a)),width=snap(sx(b))-left;
          if(width<=0)return;
          let lastColor=null,start=k0;
          function fill(end){
            if(lastColor){
              let style=cssColors.get(lastColor);
              if(!style){style='rgb('+lastColor.join(',')+')';cssColors.set(lastColor,style);}
              const y=snap(Y(m.oz+end*m.dz));
              ctx.fillStyle=style;ctx.fillRect(left,y,width,snap(Y(m.oz+start*m.dz))-y);
            }
          }
          for(let n=0;n<rowSamples;n++){
            const lower=k0+rows*n/rowSamples,k=Math.min(k1,Math.floor(k0+rows*(n+.5)/rowSamples));
            const idx=at(index+k*area),rgb=data.on[idx]?data.color(idx):null;
            if(rgb!==lastColor){
              fill(lower);lastColor=rgb;start=lower;
              if(rgb&&entries&&palette&&read&&!visibleClasses.has(rgb)){
                const slot=window.GeoMineBlockModel.slot(palette,read(idx)),entry=entries[slot];
                if(entry)visibleClasses.set(rgb,{slot,color:entry.color,label:window.GeoMineNumberFormat.category(L,entry)});
              }
            }
          }
          fill(k1+1);
        }
        const px=Math.max(1,Math.ceil((sx(t1)-sx(t0))*density));
        if((Math.abs(g.vx)+Math.abs(g.vy))*(t1-t0)<=2*px){
          columns(m,g,t0,t1,column);
        }else{
          // Abaixo de meio pixel, amostrar no espaço da tela limita o custo do redesenho.
          for(let u=0;u<2*px;u++){
            const a=t0+(t1-t0)*u/(2*px),b=t0+(t1-t0)*(u+1)/(2*px),t=(a+b)/2;
            column(cellAt(g.x+g.vx*t,g.vx,m.nx)+cellAt(g.y+g.vy*t,g.vy,m.ny)*m.nx,a,b);
          }
        }
      }
      ctx.restore();
    }
    return legends;
  }
  function legend(ctx,cut,classes,x,y,width){
    ctx.save();
    ctx.textAlign='left';ctx.font='600 12px Signika,Arial,sans-serif';
    const title=cut.name,span=Math.min(width*.53,Math.max(30,ctx.measureText(title).width));
    const L=(S.layers||[]).find(l=>l.id===cut.layerId);
    const list=[...(classes?.values()||[])].sort((a,b)=>a.slot-b.slot);
    const swatch=(left,color)=>{
      ctx.fillStyle=color;ctx.fillRect(left,y-6,12,12);
      ctx.strokeStyle='#586776';ctx.lineWidth=.7;ctx.strokeRect(left,y-6,12,12);
    };
    if(!list.length){swatch(x,L?.sym?.color||L?.color||'#768696');x+=18;}
    ctx.fillStyle='#17293b';ctx.fillText(title,x,y+4,span);x+=span+18;
    ctx.font='12px Signika,Arial,sans-serif';
    const available=Math.max(0,(width-span-78)/Math.max(1,Math.min(list.length,3))-24);
    for(const item of list.slice(0,3)){
      swatch(x,item.color);x+=17;
      const w=Math.min(available,ctx.measureText(item.label).width);
      ctx.fillStyle='#17293b';ctx.fillText(item.label,x,y+4,w);x+=w+12;
    }
    if(list.length>3){ctx.fillStyle='#52677a';ctx.fillText('+'+(list.length-3),x,y+4);}
    ctx.restore();
  }
  return {cut,paint,legend};
})();

  function metricSectionCRS(){
    const code=String(S.workCRS||'').toUpperCase();let def=null;
    try{if(typeof proj4!=='undefined'&&typeof proj4.defs==='function')def=proj4.defs(S.workCRS);}catch(e){}
    if(def){
      if(typeof def==='string')return /\+units=m(?:\s|$)/.test(def)&&!/\+proj=longlat/.test(def);
      return def.projName!=='longlat'&&(def.units==='m'||Number(def.to_meter)===1);
    }
    return /^EPSG:(319(?:7[2-9]|8[0-5])|291(?:01|8[8-9]|9[0-5])|225(?:1[8-9]|2[0-5])|32[67]\d\d|3857)$/.test(code);
  }

  function generate(){
    if(S.tool===TOOL&&!finishDraw())return null;
    const q=readForm();
    invalidateResult();
    q.result=calculateSection(q,notify);
    if(q.result){presentResult(q.result);notify('Seção geológica gerada');}
    return q.result;
  }
  function presentResult(result){
    drawSection(result);renderLineStyles(result);renderResultSummary(result);
    const actions=document.getElementById('gsecActions');if(actions)actions.hidden=false;
  }
  function sourceList(values){
    return Array.isArray(values)?[...new Set(values.map(String))]:[];
  }
  function savedSourceExclusions(raw){
    try{return sourceList(JSON.parse(raw||'[]'));}catch(error){return [];}
  }
  function sourceChecked(q,key,checked){
    const excluded=new Set(q.excludedSources||[]);
    if(checked)excluded.delete(key);else excluded.add(key);
    q.excludedSources=Array.from(excluded);
  }
  function recordSourceChoice(event){
    const el=event.target;
    if(el.type!=='checkbox')return;
    const {layer,mesh,project}=el.dataset,raster=el.closest('[data-raster-id]')?.dataset.rasterId;
    const key=layer?'L:'+layer:mesh?'M:'+mesh:project?'P:'+project:raster?'R:'+raster:null;
    if(key)sourceChecked(state(),key,el.checked);
  }
  function linkSectionSources(config){
    // Os IDs configurados são preferências persistentes. Desligar uma camada só
    // a retira do cálculo atual, de modo que o olho possa reativá-la depois.
    const q={...config,roles:{...config.roles}},excluded=new Set(q.excludedSources||[]);
    const active=o=>o&&treeNodeShown({o}),allowed=(type,id)=>!excluded.has(type+':'+id);
    const selected=new Set(sourceList(q.layerIds)),excludedHoles=new Set(q.excludedCampaigns||[]);
    q.layerIds=(S.layers||[]).filter(l=>{
      if(!active(l)||isMeshLayer(l)||isSectionLayer(l)||l._geology?.kind==='block-model')return false;
      const id=String(l.id);
      if(!allowed('L',id)||q.roles[id]==='ignore')return false;
      if(isCampaign(l)&&excludedHoles.has(id))return false;
      // PAPEIS registra as escolhas das versões antigas, inclusive as camadas desmarcadas.
      return selected.has(id)||((!Object.hasOwn(q.roles,id)||isCampaign(l))&&(likelyGeological(l)||isCampaign(l)));
    }).map(l=>String(l.id));
    q.meshIds=meshSources().filter(m=>allowed('M',m.id)&&api.meshes.views(m).some(active)).map(m=>String(m.id));
    const allProjects=projectSourceOptions(),knownProjects=new Set(q.projectSources||[]);
    const vectorIds=new Set(q.layerIds);
    const rasterEntry=new Map(rasterEntries(q.rasterProfiles).map(p=>[p.id,p]));
    q.projectSources=allProjects.filter(p=>{
      if(!active(p.source)||!allowed('P',p.key))return false;
      if(knownProjects.has(p.key))return true;
      if(p.mode==='raster')return String(q.rasterId)!==String(p.source.id)&&!rasterEntry.has(String(p.source.id));
      return allowed('L',p.source.id)&&q.roles[String(p.source.id)]!=='ignore'&&!vectorIds.has(String(p.source.id))&&!isCampaign(p.source);
    }).map(p=>p.key);
    const projectRasters=new Set(allProjects.filter(p=>p.mode==='raster').map(p=>String(p.source.id)));
    const rasters=(S.rasters||[]).filter(r=>{
      const d=r.d?._full||r.d;
      return (d?.z||d?.tin)&&!d.rgb&&!r.rgb&&active(r)&&allowed('R',r.id);
    });
    const elevation=r=>window.GeoMineChannelDEM?.isElevation?.(r)??true;
    const primary=rasters.find(r=>q.rasterId!=null&&String(r.id)===String(q.rasterId)&&elevation(r));
    function autoSurface(r){
      if(!elevation(r))return false;
      const entry=rasterEntry.get(String(r.id));
      if(entry)return entry.role==='surface'&&entry.mode==='elevation';
      if(projectRasters.has(String(r.id)))return false;
      return true;
    }
    q.terrainCandidates=[...new Set([primary,...rasters.filter(autoSurface)].filter(Boolean))];
    const terrain=q.terrainCandidates[0];
    q.rasterId=terrain?terrain.id:null;
    q.rasterProfiles=rasters.filter(r=>r!==terrain&&(rasterEntry.has(String(r.id))||autoSurface(r)))
      .map(r=>rasterEntry.get(String(r.id))||{id:String(r.id),role:'surface',mode:'elevation'});
    return q;
  }

  function crossingTerrain(q,line,met){
    const stepFor=r=>Math.max(.25,q.step||Math.max(.5,Math.min(+r?.d?.cs||5,met.total/300)));
    // Mesmas estações e a mesma política de NoData do perfil efetivamente exibido.
    // Um raster visível em outro município não ocupa o lugar do terreno desta seção.
    for(const r of q.terrainCandidates){
      const step=stepFor(r),profile=sectionProfile(line,r,step);
      if(profile.series[0].z.some(Number.isFinite))return {terrain:r,profile,step};
    }
    const step=stepFor(null);
    return {terrain:null,profile:sectionProfile(line,null,step),step};
  }

  function calculateSection(config,report){
    const q=linkSectionSources(config);
    const line=q.line&&q.line.length>1?q.line:lineFromWgs(q.lineWgs);
    if(!line||line.length<2){report('Trace a linha A–B ou escolha uma linha existente');return null;}
    if(!metricSectionCRS()){report('A seção exige um CRS de trabalho projetado em metros; escolha uma projeção métrica antes de gerar.');return null;}
    const raster=(S.rasters||[]).find(r=>String(r.id)===String(q.rasterId)),
      selected=q.layerIds.map(id=>S.layers.find(L=>String(L.id)===String(id))).filter(L=>L&&!isMeshLayer(L)),
      holes=selected.filter(L=>layerRole(L,q)==='hole'&&treeNodeShown({o:L}));
    const met=lineMetrics(line);if(!met.total){report('A linha da seção não possui extensão');return null;}
    const blockSections=window.GeoMineSectionBlocks.cut(line,met);
    if((!raster||!raster.d)&&!q.meshIds.length&&!holes.length&&!q.rasterProfiles.length&&!blockSections.length&&!q.layerIds.length&&!q.projectSources.length){report('Escolha uma superfície/MDT, um raster adicional ou uma malha 3D, ou selecione sondagens com cotas próprias');return null;}

    const {terrain,profile,step}=crossingTerrain(q,line,met),
      cuts=meshSections(q.meshIds,line),meshZ=cuts.flatMap(m=>[...m.polylines.map(p=>p.points),...(m.fillPolygons||[])].flatMap(points=>points.map(v=>v[1]))),
      hasTerrain=!!(profile&&profile.series&&profile.series[0]&&profile.series[0].z.some(Number.isFinite));
    const rasterProfiles=api.rasterProfiles?api.rasterProfiles.sampleProfiles({
      entries:q.rasterProfiles.filter(e=>e.id!==String(terrain?.id)),rasters:S.rasters||[],dist:profile.dist,
      points:profile.pts,terrainZ:profile.series[0].z,sampleRaster:projectRasterSample}):[];
    const holeResults=[],holeWarnings=[];
    const omitted=(S.layers||[]).filter(L=>treeNodeShown({o:L})&&likelyGeological(L)&&roleForLayer(L)==='hole'&&
      (!q.layerIds.includes(String(L.id))||layerRole(L,q)!=='hole'));
    if(omitted.length)holeWarnings.push('Camadas de sondagens não incluídas como furos nesta seção: '+omitted.map(L=>L.name).join(', ')+'. Marque-as em Camadas geológicas e escolha Sondagens/furos.');
    holes.forEach(L=>holeResults.push(...holeObjects(L,line,met,profile,q.corridor,terrain,holeWarnings)));
    const projects=projectProfiles(q.projectSources,line,met,step,terrain);
    const projectZs=projects.flatMap(p=>[...(p.points||[]),...(p.segments||[]).flat()].map(v=>v.z).filter(Number.isFinite));
    const holeZ=holeResults.flatMap(h=>h.trace.map(p=>p.z).filter(Number.isFinite)),ownZ=meshZ.concat(blockSections.flatMap(c=>[c.zmin,c.zmax]),holeZ,rasterProfiles.flatMap(p=>p.z.filter(Number.isFinite)),projectZs);
    if(!hasTerrain&&!ownZ.length){
      report([...holeWarnings,...rasterProfiles.map(p=>p.sourceName+': '+p.warning),...cuts.flatMap(m=>m.warnings.map(w=>m.name+': '+w))].join(' · ')||
        (q.meshIds.length?'O eixo não atravessa as malhas selecionadas.':holes.length?'Nenhuma sondagem com cota e profundidade válidas no corredor da seção.':'O eixo A–B não encontra cotas válidas no MDT'));return null;
    }
    const geologyBase=q.geologyBase==null?null:projectZ(q.geologyBase),minTerrain=profile.series[0].z.filter(Number.isFinite).reduce((a,b)=>Math.min(a,b),Infinity);
    if(geologyBase!==null&&(!Number.isFinite(geologyBase)||(hasTerrain?geologyBase>=minTerrain:ownZ.every(z=>z<=geologyBase)))){
      report(hasTerrain?'A cota inferior da geologia deve ser um número em metros abaixo da menor cota do terreno ('+minTerrain.toFixed(2)+' m).':'Informe uma cota inferior válida, abaixo do corte das malhas ou sondagens.');return null;
    }
    const polygons=selected.filter(L=>layerRole(L,q)==='lithology'&&L.gtype==='polygon'),
      lines=selected.filter(L=>L.gtype==='line'&&['contact','fault','fracture','vein','shearzone'].includes(layerRole(L,q))),
      shearPolygons=selected.filter(L=>L.gtype==='polygon'&&layerRole(L,q)==='shearzone'),
      structures=selected.filter(L=>layerRole(L,q)==='structure'),
      observations=selected.filter(L=>layerRole(L,q)==='observation'),contacts=[],faults=[],fractures=[],veins=[],shearzones=[],
      byRole={contact:contacts,fault:faults,fracture:fractures,vein:veins,shearzone:shearzones};
    lines.forEach(L=>{
      const role=layerRole(L,q);byRole[role].push(...lineEvents(L,line,met,profile,role));
    });
    shearPolygons.forEach(L=>shearzones.push(...mappedPolygonExtents(L,line,met,profile,'shearzone')));
    const poly=polygonEventsAndRuns(polygons,line,met,profile);contacts.push(...poly.events);
    const fieldRecords=q.useField?structuralRecords([...structures,...lines],q.roles):[];
    const events=contacts.concat(faults,fractures,veins,shearzones.filter(event=>event.extentType!=='mapped-surface'));
    if(q.useField)events.forEach(event=>{
      event.interpretation=projectFieldEvent(event,fieldRecords,{radius:q.fieldRadius,depth:q.fieldDepth,
        sectionAzimuth:event.sectionAzimuth,total:met.total});
    });
    const fieldMarks=[...observationObjects(observations,line,met,profile,q.corridor,'observation'),
      ...observationObjects(structures,line,met,profile,q.corridor,'attitude')];

    q.line=line.map(p=>p.slice(0,3));return {name:q.name,line:q.line,profile,met,rasterId:terrain?terrain.id:null,
      rasterName:terrain?terrain.name:'Sem MDT',hasTerrain,step:profile.actualStep,corridor:q.corridor,ve:q.ve,runs:hasTerrain?poly.runs:[],contacts,faults,fractures,veins,shearzones,holes:holeResults,holeWarnings,
      rasterProfiles,lineStyles:copy(q.lineStyles),terrainWarning:q.rasterId&&!terrain?'MDT selecionado indisponível (ID: '+q.rasterId+'); nenhuma outra fonte foi usada como terreno.':'',
      projects,meshSections:cuts,blockSections,geologyBase,fieldMarks,field:{enabled:q.useField,radius:q.fieldRadius,depth:q.fieldDepth,records:fieldRecords.length,
        interpreted:events.filter(event=>event.interpretation).length},generatedAt:new Date().toISOString()};
  }

  function sectionLines(result){
    const rows=[];
    if(result.rasterId!=null||result.profile.series[0].z.some(Number.isFinite))rows.push({key:'raster:'+result.rasterId,
      name:'Terreno — '+result.rasterName,sourceName:result.rasterName,role:'terrain',fallback:{color:'#202a33',width:2.5,dash:'solid',visible:true}});
    (result.rasterProfiles||[]).forEach(p=>rows.push({...p,name:roleName(p.role)+' — '+p.sourceName,fallback:p.role,
      status:!p.z.some(Number.isFinite)?' · sem dados no eixo / fonte indisponível':p.warning?' · contém lacunas':''}));
    (result.meshSections||[]).forEach(p=>rows.push({key:'mesh:'+p.id,name:(p.closedSolid?'Sólido — ':'Superfície — ')+p.name,sourceName:p.name,
      status:p.error?' · corte indisponível':!p.polylines.length?' · sem interseção':'',fallback:{color:p.color,width:2,dash:'solid',visible:true}}));
    (result.projects||[]).forEach(p=>rows.push({key:'project:'+p.key,name:'Projeto — '+p.name,sourceName:p.name,
      status:p.warning?' · '+p.warning:'',fallback:{color:p.color,width:2.5,dash:'solid',visible:true}}));
    return rows.map(row=>{const style=api.rasterProfiles?api.rasterProfiles.normalizeStyle((result.lineStyles||{})[row.key],row.fallback):
      {color:'#202a33',width:2.5,dash:'solid',visible:true,...(typeof row.fallback==='object'?row.fallback:{}),...((result.lineStyles||{})[row.key]||{})};
      return {...row,style,name:style.name||row.name};});
  }
  function lineDashes(style){return api.rasterProfiles?api.rasterProfiles.dashes(style):[];}
  function renderLineStyles(result){
    const box=document.getElementById('gsecStyleBox'),list=document.getElementById('gsecStyleList');if(!box||!list)return;
    const rows=result?sectionLines(result):[];box.hidden=!rows.length;
    list.innerHTML=rows.map(row=>'<div class="gsec-style-row" data-style-key="'+esc(row.key)+'">'+
      '<label class="gsec-check"><input class="gsec-line-visible" type="checkbox" aria-label="Mostrar '+esc(row.sourceName)+'"'+(row.style.visible?' checked':'')+'><span>'+esc(row.sourceName)+'</span></label>'+
      '<label>Nome na seção<input type="text" class="gsec-line-name" maxlength="240" value="'+esc(row.name)+'"></label><div class="gsec-style-controls">'+
      '<label>Cor<input class="gsec-line-color" type="color" value="'+esc(row.style.color)+'"></label>'+
      '<label>Espessura<input class="gsec-line-width" type="number" min="0.5" max="10" step="0.5" value="'+row.style.width+'"></label>'+
      '<label>Traçado<select class="gsec-line-dash">'+[['solid','Contínuo'],['dash','Tracejado'],['dot','Pontilhado'],['dashdot','Traço-ponto']].map(([v,n])=>'<option value="'+v+'"'+(row.style.dash===v?' selected':'')+'>'+n+'</option>').join('')+'</select></label></div></div>').join('');
  }
  function editLineStyle(event){
    const row=event.target.closest('[data-style-key]'),q=state();if(!row||!q.result||!api.rasterProfiles)return;
    const descriptor=sectionLines(q.result).find(r=>r.key===row.dataset.styleKey);if(!descriptor)return;
    q.lineStyles[row.dataset.styleKey]=api.rasterProfiles.normalizeStyle({name:row.querySelector('.gsec-line-name').value,
      color:row.querySelector('.gsec-line-color').value,width:row.querySelector('.gsec-line-width').value,
      dash:row.querySelector('.gsec-line-dash').value,visible:row.querySelector('.gsec-line-visible').checked},descriptor.fallback);
    q.result.lineStyles=copy(q.lineStyles);drawSection(q.result);renderResultSummary(q.result);
  }
  function sectionMargins(holes,length){
    const positions=[];
    let first=length,last=0;
    for(const hole of holes){
      const entry=hole.trace.find(p=>Number.isFinite(p.station));
      if(!entry)continue;
      positions.push(entry.station);
      for(const p of hole.trace){
        if(!Number.isFinite(p.station))continue;
        first=Math.min(first,p.station);last=Math.max(last,p.station);
      }
    }
    if(!positions.length)return {left:0,right:0};
    positions.sort((a,b)=>a-b);
    // Bocas na mesma estaca compartilham uma posição ao medir o espaçamento local.
    const distinct=positions.filter((v,i)=>i===0||v-positions[i-1]>1e-6);
    const n=distinct.length;
    const leftGap=n>1?(distinct[1]-distinct[0])/2:length*.05;
    const rightGap=n>1?(distinct[n-1]-distinct[n-2])/2:length*.05;
    return {left:Math.max(0,leftGap-first),right:Math.max(0,rightGap-(length-last))};
  }
  // Agrupamento de exibição. Os intervalos de amostra conservam seus dados e limites.
  function sectionLabelRuns(intervals){
    const runs=[];
    for(const interval of intervals){
      const name=String(interval.lithology||'Sem litologia').trim();
      const key=name.normalize('NFC').toLocaleLowerCase('pt-BR').replace(/\s+/g,' ');
      const last=runs.at(-1);
      if(last&&last.key===key&&Math.abs(last.to-interval.from)<=1e-8)last.to=interval.to;
      else runs.push({from:interval.from,to:interval.to,name,key});
    }
    return runs;
  }

  function clipSectionSegment(a,b,box){
    const dx=b.x-a.x,dy=b.y-a.y;
    let enter=0,exit=1;
    function clipAxis(start,delta,low,high){
      if(delta===0)return start>=low&&start<=high;
      const u=(low-start)/delta,v=(high-start)/delta;
      enter=Math.max(enter,Math.min(u,v));exit=Math.min(exit,Math.max(u,v));
      return enter<=exit;
    }
    if(!clipAxis(a.x,dx,box.left,box.right)||!clipAxis(a.y,dy,box.top,box.bottom))return null;
    const at=t=>L2.point(clamp(a.x+t*dx,box.left,box.right),clamp(a.y+t*dy,box.top,box.bottom));
    return [enter===0?a:at(enter),exit===1?b:at(exit)];
  }
  function drawHoleLabels(ctx,h,X,Y,box){
    if(!h.intervals?.length)return;
    ctx.save();ctx.font='700 10px Signika,Arial,sans-serif';ctx.lineJoin='round';ctx.lineWidth=3.5;
    ctx.strokeStyle='rgba(255,255,255,.98)';ctx.fillStyle='#243342';ctx.textAlign='left';
    function place(name,segments,total){
      let distance=total/2;
      for(const [a,b,length] of segments){
        if(distance>length){distance-=length;continue;}
        const t=length>0?distance/length:0;
        const x=a.x+t*(b.x-a.x),y=a.y+t*(b.y-a.y);
        const width=Math.min(ctx.measureText(name).width,Math.max(1,box.right-box.left-4));
        const tx=clamp(x+8+width<=box.right?x+8:x-8-width,box.left+2,Math.max(box.left+2,box.right-width-2));
        const ty=clamp(y+3,box.top+11,box.bottom-2);
        if(typeof ctx.strokeText==='function')ctx.strokeText(name,tx,ty,width);
        ctx.fillText(name,tx,ty,width);return;
      }
    }
    for(const run of sectionLabelRuns(h.intervals||[])){
      const path=traceSliceByDepth(h.trace,run.from,run.to,h.depth);
      let previous=null,segments=[],total=0;
      for(const point of path){
        const p=L2.point(X(point.station),Y(point.z));
        if(point.breakBefore||!Number.isFinite(p.x)||!Number.isFinite(p.y)){
          place(run.name,segments,total);segments=[];total=0;previous=null;
        }
        if(!Number.isFinite(p.x)||!Number.isFinite(p.y))continue;
        if(previous){
          const clipped=clipSectionSegment(previous,p,box);
          if(clipped){
            const [a,b]=clipped,length=a.distanceTo(b);
            segments.push([a,b,length]);total+=length;
          }
        }
        previous=p;
      }
      place(run.name,segments,total);
    }
    ctx.restore();
  }
  function drawSection(result,cv=document.getElementById('gsecCanvas'),view=null){
    if(!cv||!cv.getContext)return;
    const projects=result.projects||[],meshes=result.meshSections||[],ctx=cv.getContext('2d'),W=1100,mL=72,mR=24,mT=42,dist=result.profile.dist,
      topo=result.profile.series[0].z,valid=topo.filter(Number.isFinite),
      lines=sectionLines(result),styles=new Map(lines.map(row=>[row.key,row.style])),legend=lines.filter(row=>row.style.visible),
      mB=62+22*(legend.length+(result.blockSections||[]).length);
    let zMin=Infinity,zMax=-Infinity,lowestHoleZ=Infinity,lowestBodyZ=Infinity;
    const incluir=z=>{
      if(!Number.isFinite(z))return;
      if(z<zMin)zMin=z;if(z>zMax)zMax=z;
    };
    // As camadas usam o mesmo estilo para o enquadramento e para o desenho.
    // Um perfil secundário desligado pode ter cotas muito distantes do MDT.
    const visivel=key=>styles.get(key)?.visible!==false;
    if(visivel('raster:'+result.rasterId)||result.runs.length||
       result.shearzones?.some(s=>s.extentType==='mapped-surface'))valid.forEach(incluir);
    for(const c of result.blockSections||[]){incluir(c.zmin);incluir(c.zmax);}
    for(const hole of result.holes)for(const p of hole.trace){
      if(!Number.isFinite(p.z))continue;
      incluir(p.z);lowestHoleZ=Math.min(lowestHoleZ,p.z);
    }
    for(const p of sectionEvents(result)){incluir(p.z);incluir(p.interpretation?.endZ);}
    for(const p of result.fieldMarks||[])incluir(p.z);
    for(const p of projects)if(visivel('project:'+p.key)){
      for(const point of p.points||[])incluir(point.z);
      for(const line of p.segments||[])for(const point of line)incluir(point.z);
    }
    const incluirContato=z=>{
      if(Number.isFinite(z)){incluir(z);lowestBodyZ=Math.min(lowestBodyZ,z);}
    };
    for(const m of meshes)if(visivel('mesh:'+m.id)){
      for(const line of m.polylines||[])for(const point of line.points)incluirContato(point[1]);
      if(m.closedSolid)for(const line of m.fillPolygons||[])for(const point of line)incluirContato(point[1]);
    }
    for(const p of result.rasterProfiles||[])if(visivel(p.key))p.z.forEach(incluir);
    for(const s of result.sketches||[])for(const point of s.points||[]){
      if(s.kind==='body')incluirContato(point[1]);else incluir(point[1]);
    }
    const fixedBase=Number.isFinite(result.geologyBase);
    if(!Number.isFinite(zMin)){zMin=fixedBase?result.geologyBase:0;zMax=zMin+1;}
    const dataMin=zMin,lowestGeology=Math.min(lowestHoleZ,lowestBodyZ),
      floor=Number.isFinite(lowestGeology)?lowestGeology-10:-Infinity;
    if(fixedBase)zMin=Math.min(zMin,result.geologyBase);
    zMin=Math.max(floor,zMin);
    let zr=Math.max(1,zMax-zMin);
    const pad=Math.max(5,zr*.08);
    const base=fixedBase?Math.min(result.geologyBase,lowestBodyZ-Math.min(10,pad)):zMin-pad;
    zMin=Math.max(floor,base);
    zMax+=Math.min(10,Math.max(3,zr*.04));zr=Math.max(1,zMax-zMin);
    const margins=sectionMargins(result.holes,result.met.total),
      span=result.met.total+margins.left+margins.right,
      xScale=Math.min((W-mL-mR)/(span||1),760/zr),yScale=xScale,
      plotW=span*xScale,plotH=zr*yScale,H=Math.ceil(mT+plotH+mB);
    result.renderGeometry={xScale,yScale,ve:yScale/xScale,plotW,plotH,zMin,zMax,margins,leftPx:mL,topPx:mT,
      clippedBelowBase:dataMin<zMin-1e-8};
    const k=view?.k||1,ox=view?.ox||0,oy=view?.oy||0,density=view?.density||1;
    cv.width=Math.round(W*density);cv.height=Math.round(H*density);cv.style.aspectRatio=W+' / '+H;cv.style.display='block';
    if(density!==1)ctx.scale(cv.width/W,cv.height/H);
    const X=s=>mL+((s+margins.left)*xScale-ox)*k,Y=z=>mT+((zMax-z)*yScale-oy)*k,axisY=mT+plotH;
    const bottomZ=zMax-(oy+plotH/k)/yScale,topZ=zMax-oy/yScale;
    const firstS=Math.max(0,ox/xScale-margins.left),lastS=Math.min(result.met.total,(ox+plotW/k)/xScale-margins.left);
    ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);
    ctx.strokeStyle='#dce3ea';ctx.lineWidth=1;ctx.font='12px Signika,Arial,sans-serif';ctx.fillStyle='#52677a';
    const tickZ=Math.pow(10,Math.floor(Math.log10(zr/k/5||1))),zStep=[1,2,5,10].map(v=>v*tickZ).find(v=>zr/k/v<=8)||tickZ*10;
    for(let z=Math.ceil(bottomZ/zStep)*zStep;z<=topZ+1e-8;z+=zStep){const y=Y(z);ctx.beginPath();ctx.moveTo(mL,y);ctx.lineTo(mL+plotW,y);ctx.stroke();ctx.fillText(z.toFixed(zStep<1?1:0)+' m',8,y+4);}
    const candidates=k===1?[10,20,25,50,100,200,250,500,1000,2000,5000,10000]:[.01,.025,.05,.1,.25,.5,1,2,5,10,20,25,50,100,200,250,500,1000,2000,5000,10000],
      dStep=candidates.find(v=>(lastS-firstS)/v<=10)||result.met.total;
    for(let d=Math.ceil(firstS/dStep)*dStep;d<=lastS+1e-8;d+=dStep){const x=X(d);ctx.beginPath();ctx.moveTo(x,mT);ctx.lineTo(x,axisY);ctx.stroke();ctx.fillText(d>=1000?(d/1000).toFixed(1)+' km':Number(d.toFixed(dStep<1?2:0))+' m',x-14,axisY+21);}
    // Limite gráfico comum dos domínios. Não representa espessura medida.
    ctx.save();
    if(typeof ctx.rect==='function'&&typeof ctx.clip==='function'){
      ctx.beginPath();ctx.rect(mL,mT,plotW,plotH);ctx.clip();
    }
    // Cada trecho válido fecha até o eixo X; NoData não vira terreno.
    const terrainAt=station=>{
      if(station<dist[0]-1e-8||station>dist[dist.length-1]+1e-8)return NaN;
      let i=0;while(i<dist.length-1&&dist[i]<station-1e-8)i++;
      if(Math.abs(dist[i]-station)<1e-8)return topo[i];
      if(i===0||!Number.isFinite(topo[i-1])||!Number.isFinite(topo[i]))return NaN;
      return topo[i-1]+(topo[i]-topo[i-1])*(station-dist[i-1])/(dist[i]-dist[i-1]);
    };
    result.runs.forEach(run=>{
      const a=Number.isFinite(run.startStation)?run.startStation:dist[run.startIndex],
        b=Number.isFinite(run.endStation)?run.endStation:dist[run.endIndex];
      if(!Number.isFinite(a)||!Number.isFinite(b)||b<=a)return;
      const stations=[a,...dist.filter(s=>s>a+1e-8&&s<b-1e-8),b];let points=[];
      const finish=()=>{
        if(points.length>1){
          ctx.beginPath();points.forEach((p,i)=>{if(i)ctx.lineTo(X(p[0]),Y(p[1]));else ctx.moveTo(X(p[0]),Y(p[1]));});
          ctx.lineTo(X(points[points.length-1][0]),axisY);ctx.lineTo(X(points[0][0]),axisY);
          ctx.closePath();ctx.globalAlpha=.72;ctx.fillStyle=run.color;ctx.fill();ctx.globalAlpha=1;
        }
        points=[];
      };
      stations.forEach(s=>{const z=terrainAt(s);if(Number.isFinite(z))points.push([s,z]);else finish();});finish();
    });
    const blockLegends=window.GeoMineSectionBlocks.paint(ctx,result.blockSections,X,Y,{firstS,lastS,bottomZ,topZ});
    // Cortes de malha usam somente a geometria intersectada. A base do
    // gráfico recorta o desenho, sem prolongar nem fechar o corpo até ela.
    meshes.forEach(mesh=>{
      const style=styles.get('mesh:'+mesh.id);if(style&&!style.visible)return;
      const closed=mesh.closedSolid?(Array.isArray(mesh.fillPolygons)?mesh.fillPolygons.map(points=>({points,closed:true})):
        mesh.polylines.filter(p=>p.closed&&p.points.length>=3)):[];
      const path=p=>{p.points.forEach((v,i)=>{if(i)ctx.lineTo(X(v[0]),Y(v[1]));else ctx.moveTo(X(v[0]),Y(v[1]));});if(p.closed)ctx.closePath();};
      if(closed.length){
        ctx.beginPath();closed.forEach(path);ctx.fillStyle=style?style.color:mesh.color;ctx.globalAlpha=.48;ctx.fill('evenodd');ctx.globalAlpha=1;
      }
      ctx.strokeStyle=style?style.color:mesh.color;ctx.lineWidth=style?style.width:2;ctx.setLineDash(lineDashes(style));
      mesh.polylines.forEach(p=>{ctx.beginPath();path(p);ctx.stroke();});
      ctx.setLineDash([]);
    });
    (result.shearzones||[]).filter(zone=>zone.extentType==='mapped-surface').forEach(zone=>{
      const samples=[zone.startStation,...dist.filter(s=>s>zone.startStation&&s<zone.endStation),zone.endStation];
      ctx.save();ctx.strokeStyle=zone.color||'#da6a3a';ctx.lineWidth=7;ctx.setLineDash([3,3]);ctx.beginPath();
      samples.forEach((s,i)=>{const x=X(s),y=Y(topoAt(result.profile,s))-5;if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);});
      ctx.stroke();ctx.setLineDash([]);ctx.font='10px Signika,Arial,sans-serif';ctx.fillStyle=zone.color||'#da6a3a';
      const mid=(zone.startStation+zone.endStation)/2;
      ctx.fillText(zone.label+' · cisalhamento mapeado na superfície',X(mid)+4,Y(topoAt(result.profile,mid))-13);ctx.restore();
    });
    // Furos antes da topografia, para que a boca fique ancorada no terreno.
    result.holes.forEach(h=>{
      ctx.strokeStyle=h.color||'#6d28d9';ctx.lineWidth=3;ctx.beginPath();let started=false;
      h.trace.forEach(p=>{if(!Number.isFinite(p.z)){started=false;return;}const x=X(p.station),y=Y(p.z);if(!started||p.breakBefore){ctx.moveTo(x,y);started=true;}else ctx.lineTo(x,y);});ctx.stroke();
      (h.intervals||[]).forEach(interval=>{
        const path=traceSliceByDepth(h.trace,interval.from,interval.to,h.depth);if(path.length<2)return;
        const strokePath=()=>{ctx.beginPath();path.forEach((p,i)=>{const x=X(p.station),y=Y(p.z);if(i&&!p.breakBefore)ctx.lineTo(x,y);else ctx.moveTo(x,y);});ctx.stroke();};
        ctx.save();ctx.lineCap='butt';ctx.lineJoin='round';ctx.strokeStyle='rgba(255,255,255,.96)';ctx.lineWidth=9;strokePath();
        ctx.strokeStyle=interval.color||lithologyColor(interval.lithology);ctx.lineWidth=6;strokePath();ctx.restore();
      });
      drawHoleLabels(ctx,h,X,Y,{left:mL,top:mT,right:mL+plotW,bottom:axisY});
      const p=h.trace[0];if(p&&Number.isFinite(p.z)){ctx.fillStyle='#fff';ctx.strokeStyle=h.color||'#6d28d9';ctx.lineWidth=2;
        if(!p.md){ctx.beginPath();ctx.arc(X(p.station),Y(p.z),4,0,Math.PI*2);ctx.fill();ctx.stroke();}
        const text=h.label+(h.collarOnly?' · boca sem trajetória':p.md?' · trecho no corredor':'');
        ctx.save();ctx.fillStyle='#3b2b55';const right=X(p.station)+6+ctx.measureText(text).width>mL+plotW;
        ctx.textAlign=right?'right':'left';ctx.fillText(text,X(p.station)+(right?-6:6),Y(p.z)-5);ctx.restore();}
    });
    const interpreted=(p,kind)=>{
      const isFault=kind==='fault',color=isFault?'#c62828':(p.color||({vein:'#9b5ba6',fracture:'#506579',shearzone:'#da6a3a'}[kind]||'#9a5b1b')),
        dash={fault:[10,4,2,4],fracture:[3,4],vein:[9,3],shearzone:[3,3]}[kind]||[7,5];
      if(!Number.isFinite(p.z))return;const x=X(p.station),y=Y(p.z),i=p.interpretation;
      if(!i){
        // Uma interseção sem atitude é apenas uma marca superficial, não
        // uma linha inclinada arbitrária que aparenta definir profundidade.
        ctx.strokeStyle=color;ctx.lineWidth=isFault?3:kind==='vein'?4:1.5;ctx.setLineDash(kind==='fracture'?[2,2]:[]);
        ctx.beginPath();ctx.moveTo(x,y-7);ctx.lineTo(x,y+7);ctx.stroke();ctx.setLineDash([]);return;
      }
      const x2=X(i.endStation),y2=Y(i.endZ),uncertainty=i.confidence==='alta'?6:i.confidence==='média'?10:15;
      ctx.save();ctx.strokeStyle=color;ctx.globalAlpha=i.confidence==='alta'?.12:i.confidence==='média'?.17:.22;
      ctx.lineWidth=uncertainty;ctx.setLineDash([]);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();ctx.restore();
      ctx.strokeStyle=color;ctx.lineWidth=isFault?3:kind==='vein'?4:2;ctx.setLineDash(dash);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();ctx.setLineDash([]);
      ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,3.5,0,Math.PI*2);ctx.fill();
      const mx=(x+x2)/2,my=(y+y2)/2;ctx.font='700 10px Signika,Arial,sans-serif';ctx.fillStyle='#374151';
      ctx.fillText('β '+Math.abs(i.apparentDip).toFixed(1)+'° · '+i.confidence,mx+4,my-4);
    };
    sectionEvents(result).forEach(p=>interpreted(p,p.kind));
    (result.fieldMarks||[]).forEach(p=>{
      if(!Number.isFinite(p.z))return;const x=X(p.station),y=Y(p.z),att=p.kind==='attitude';
      ctx.save();ctx.translate(x,y);ctx.fillStyle=p.color||'#e07b24';ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.beginPath();
      if(att){ctx.moveTo(0,-5);ctx.lineTo(5,4);ctx.lineTo(-5,4);}else{ctx.moveTo(0,-5);ctx.lineTo(5,0);ctx.lineTo(0,5);ctx.lineTo(-5,0);}ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
    });
    projects.forEach(project=>{
      const style=styles.get('project:'+project.key)||{color:project.color,width:2.5,visible:true};if(!style.visible)return;
      ctx.strokeStyle=style.color;ctx.fillStyle=style.color;ctx.lineWidth=style.width;ctx.setLineDash(lineDashes(style));
      (project.segments||[]).forEach(segment=>{
        ctx.beginPath();segment.forEach((p,i)=>{if(i)ctx.lineTo(X(p.station),Y(p.z));else ctx.moveTo(X(p.station),Y(p.z));});
        ctx.strokeStyle='rgba(255,255,255,.92)';ctx.lineWidth=style.width+2;ctx.stroke();
        ctx.strokeStyle=style.color;ctx.lineWidth=style.width;ctx.stroke();
        if(segment.length===1){ctx.beginPath();ctx.arc(X(segment[0].station),Y(segment[0].z),3,0,Math.PI*2);ctx.fill();}
      });
      (project.points||[]).forEach(p=>{ctx.beginPath();ctx.arc(X(p.station),Y(p.z),3.5,0,Math.PI*2);ctx.fill();});
      ctx.setLineDash([]);
    });
    const rasterLine=(values,key)=>{
      const style=styles.get(key);if(!style||!style.visible)return;
      ctx.strokeStyle=style.color;ctx.lineWidth=style.width;ctx.setLineDash(lineDashes(style));ctx.beginPath();let begun=false;
      values.forEach((z,i)=>{if(!Number.isFinite(z)){begun=false;return;}const x=X(dist[i]),y=Y(z);if(!begun){ctx.moveTo(x,y);begun=true;}else ctx.lineTo(x,y);});ctx.stroke();ctx.setLineDash([]);
    };
    rasterLine(topo,'raster:'+result.rasterId);
    (result.rasterProfiles||[]).forEach(p=>rasterLine(p.z,p.key));
    ctx.restore();
    ctx.fillStyle='#17293b';ctx.font='700 14px Signika,Arial,sans-serif';ctx.fillText(result.name||'Seção A–B',mL,mT-18);
    const ownSources=[result.blockSections?.length?'modelo de blocos':'',meshes.length?'malhas 3D':'',result.holes.length?'sondagens com cotas próprias':'',(result.rasterProfiles||[]).length?'rasters adicionais':''].filter(Boolean).join(', ');
    ctx.font='12px Signika,Arial,sans-serif';ctx.fillStyle='#52677a';ctx.fillText((valid.length?'MDT: '+result.rasterName:'Sem terreno · '+ownSources)+' · corredor '+result.corridor+' m · mesma escala horizontal e vertical'+(result.field&&result.field.enabled?' · campo: '+result.field.interpreted+' projeção(ões)':''),mL+180,mT-18,W-mL-mR-180);
    ctx.fillStyle='#17293b';ctx.font='700 15px Signika,Arial,sans-serif';if(X(0)>=mL-.01)ctx.fillText('A',X(0)-4,axisY+43);if(X(result.met.total)<=mL+plotW+.01)ctx.fillText('B',X(result.met.total)-6,axisY+43);
    ctx.strokeStyle='#17293b';ctx.lineWidth=1.5;ctx.strokeRect(mL,mT,plotW,plotH);
    (result.blockSections||[]).forEach((cut,i)=>{
      window.GeoMineSectionBlocks.legend(ctx,cut,blockLegends.get(cut.id),mL,axisY+63+(legend.length+i)*22,W-mL-mR);
    });
    legend.forEach((item,i)=>{const y=axisY+63+i*22;ctx.strokeStyle=item.style.color;ctx.lineWidth=item.style.width;ctx.setLineDash(lineDashes(item.style));ctx.beginPath();ctx.moveTo(mL,y);ctx.lineTo(mL+26,y);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#17293b';ctx.font='12px Signika,Arial,sans-serif';ctx.fillText(item.name+(item.status||''),mL+35,y+4,W-mL-mR-35);});
  }
  function renderResultSummary(r){
    const el=document.getElementById('gsecOut');if(!el)return;
    const units=new Set(r.runs.filter(x=>x.layerId!=null).map(x=>x.label)),
      holeIntervalsCount=r.holes.reduce((total,h)=>total+(h.intervals||[]).length,0);
    const field=r.field&&r.field.enabled?'<br><b>Interpretação de campo:</b> '+r.field.interpreted+' limite(s) projetado(s) com '+r.field.records+' atitude(s) disponível(is) · raio '+r.field.radius+' m · profundidade '+r.field.depth+' m. Linhas tracejadas são extrapolações, não observações.':'',
      projects=(r.projects||[]).map(p=>'<br><b>Projeto — '+esc(p.name)+':</b> '+esc(p.warning||p.method||'perfil de projeto')).join(''),
      meshes=(r.meshSections||[]).map(p=>'<br><b>'+esc(p.name)+':</b> '+p.polylines.length+' contorno(s) de interseção · '+
        (p.error?'corte indisponível':p.closedSolid?'sólido fechado; preenchimento limitado ao corte':'superfície aberta; representação por linhas')+
        (p.warnings.length?' · '+p.warnings.map(esc).join(' · '):'')).join(''),
      base=(r.hasTerrain===false?'<br><b>Limite inferior da vista:</b> ':'<br><b>Geologia até o eixo X:</b> ')+(Number.isFinite(r.renderGeometry?.zMin)?r.renderGeometry.zMin.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})+' m'+(Number.isFinite(r.geologyBase)?'':' (base automática)'):'base automática')+
        (r.hasTerrain===false?'. Malhas e sondagens recortadas na moldura, sem prolongamento até a base; nenhuma superfície de terreno foi inferida.':'. Limite gráfico do preenchimento dos domínios mapeados; não representa espessura medida nem continuidade geológica comprovada. As malhas 3D mantêm seus próprios limites.')+
        (r.renderGeometry?.clippedBelowBase?' Há elementos abaixo do limite inferior da vista.':'');
    el.innerHTML='<b>'+esc(r.name)+'</b> · '+formatLength(r.met.total)+'<br>'+esc(r.rasterName)+' · passo '+r.step.toFixed(2)+' m<br>'+units.size+' unidade(s) · '+r.contacts.length+' contato(s) · '+r.faults.length+' falha(s) · '+(r.fractures||[]).length+' fratura(s) · '+(r.veins||[]).length+' veio(s) · '+(r.shearzones||[]).length+' trecho(s) de cisalhamento · '+r.holes.length+' furo(s) · '+holeIntervalsCount+' intervalo(s) de sondagem · '+(r.fieldMarks||[]).length+' observação(ões) no corredor.'+field+
      ((r.shearzones||[]).some(zone=>zone.extentType==='mapped-surface')?'<br>Cisalhamento poligonal: extensão mapeada na superfície; espessura e continuidade em profundidade não inferidas.':'')+
      ((r.holeWarnings||[]).length?'<br><b>Sondagens:</b> '+r.holeWarnings.map(esc).join(' · '):'')+meshes+projects+base+
      (r.terrainWarning?'<br><b>Aviso:</b> '+esc(r.terrainWarning):'')+
      (r.rasterProfiles||[]).map(p=>'<br><b>'+esc(roleName(p.role)+' — '+p.sourceName)+':</b> '+
        (p.mode==='depth'?'cota = terreno − profundidade':'cotas absolutas do raster')+(p.warning?' · '+esc(p.warning):'')).join('');
  }
  function formatLength(v){return v>=1000?(v/1000).toLocaleString('pt-BR',{maximumFractionDigits:2})+' km':v.toLocaleString('pt-BR',{maximumFractionDigits:1})+' m';}

  function lineFromWgs(ll){
    return (ll||[]).map(p=>{try{const q=fromWGS(S.workCRS,p[1],p[0]);return [+q[0],+q[1]];}catch(e){return null;}}).filter(Boolean);
  }
  function wgsFromLine(line){
    return (line||[]).map(p=>{try{const q=toWGS(S.workCRS,p[0],p[1]);return [q[1],q[0]];}catch(e){return null;}}).filter(Boolean);
  }
  let collarMarker=null;
  function clearCollar(){
    if(collarMarker)collarMarker.remove();
    collarMarker=null;
  }
  function nearestCollar(e){
    const ll=e.latlng,ev=e.originalEvent;
    const touch=ev?.pointerType==='touch'||ev?.changedTouches?.length||ev?.sourceCapabilities?.firesTouchEvents;
    const radius=touch?22:SNAP_PX,cursor=map.project(ll),bounds=map.getBounds().pad(.1);
    let distance=radius*radius,hit=null;
    const q=S.geology.section;
    for(const layer of S.layers){
      if(!['point','line'].includes(layer.gtype)||layer.visible===false||treeGroupHidden(layer))continue;
      if(!isCampaign(layer)&&!(q.layerIds.includes(String(layer.id))&&q.roles[String(layer.id)]==='hole'))continue;
      const cache=snapCacheOf(layer);
      for(const ref of cache.refs){
        const coords=ref.sourceRing;
        // Uma trajetória em linha começa na boca. Uma feição multiponto pode reunir várias bocas.
        const count=layer.gtype==='point'?coords.length:Math.min(coords.length,1);
        for(let i=0;i<count;i++){
          const lat=ref.ll[i*2],lng=ref.ll[i*2+1];
          if(!Number.isFinite(lat)||!Number.isFinite(lng)||!bounds.contains([lat,lng]))continue;
          const pos=map.project([lat,lng]),d=(pos.x-cursor.x)**2+(pos.y-cursor.y)**2;
          if(d>distance||(hit&&d===distance)||!featureVisibleSafe(layer,ref.f))continue;
          const xy=reprojectPoint(layer,coords[i]);if(!xy)continue;
          const label=holeProp(layer,ref.f,'ID_FURO',['ID_FURO','ID_SPT','FURO','HOLEID'])??labelOf(layer,ref.f);
          hit={ll:L2.latLng(lat,lng),xy:xy.slice(0,2),label:String(label),layer};distance=d;
        }
      }
    }
    return hit;
  }
  function indicateCollar(hit){
    if(!hit){clearCollar();return;}
    const label='Boca · '+hit.label;
    if(!collarMarker){
      collarMarker=L2.circleMarker(hit.ll,{pane:'alagis_desenho',interactive:false,radius:9,weight:2.5,
        color:'#137c8b',fill:false,className:'gsec-collar-snap'}).addTo(map);
      collarMarker.bindTooltip(esc(label),{permanent:true,interactive:false,direction:'top',className:'gsec-map-label',offset:[0,-8]});
    }else{
      if(!collarMarker.getLatLng().equals(hit.ll))collarMarker.setLatLng(hit.ll);
      if(collarMarker.getTooltip().getContent()!==esc(label))collarMarker.setTooltipContent(esc(label));
    }
  }
  function clearCursorLine(keepCollar=false){
    if(keepCollar!==true)clearCollar();
    if(cursorLine&&previewLayer)previewLayer.removeLayer(cursorLine);
    cursorLine=null;
  }
  function sectionTarget(e,flash=false){
    let ll=e&&e.latlng;
    if(!ll||!Number.isFinite(ll.lat)||!Number.isFinite(ll.lng))return null;
    const points=S.geology.section.lineWgs,ev=e.originalEvent;
    if(points.length>=2){
      const start=L2.latLng(points[0]),radius=(ev?.pointerType==='touch'||ev?.changedTouches?.length||ev?.sourceCapabilities?.firesTouchEvents)?15:8;
      if(map.project(ll).distanceTo(map.project(start))<=radius){
        clearCollar();return {ll:start,atStart:true};
      }
    }
    const hit=nearestCollar(e);
    indicateCollar(hit);
    if(hit)return hit;
    if(S.geology.section.snap&&S.snapOn){
      const sn=snapLatLng(ll,null,{flash});if(sn?.snapped)ll=sn.latlng;
    }
    return {ll};
  }
  function onMapMove(e){
    if(S.tool!==TOOL){clearCursorLine();return;}
    const last=S.geology.section.lineWgs.at(-1),target=sectionTarget(e);
    if(!last||!target||!previewLayer)return;
    const points=[last,target.ll];
    if(cursorLine)cursorLine.setLatLngs(points);
    else cursorLine=L2.polyline(points,{pane:'alagis_desenho',interactive:false,
      color:'#7c3aed',weight:3,dashArray:'4 6',className:'gsec-rubberband'}).addTo(previewLayer);
  }
  function redrawPreview(keepCollar=false){
    const q=state();
    clearCursorLine(keepCollar);
    try{if(previewLayer)previewLayer.clearLayers();else if(map&&typeof L2!=='undefined')previewLayer=L2.layerGroup().addTo(map);}catch(e){return;}
    const txt=document.getElementById('gsecLineInfo');
    if(txt){const m=lineMetrics(lineFromWgs(q.lineWgs));txt.textContent=q.lineWgs.length>1
      ?formatLength(m.total)+' · '+q.lineWgs.length+' pontos'
      :(q.lineWgs.length?'Ponto A marcado. Clique no ponto B em qualquer posição do mapa.':(S.tool===TOOL?'Marque o ponto A no mapa.':'Nenhuma linha traçada.'));}
    // Eixos concluídos são camadas reais. Não sobrepor uma cópia temporária
    // que continuaria visível mesmo após desligar a camada na árvore.
    const persisted=q.id&&(S.layers||[]).some(L=>isSectionLayer(L)&&L.features.some(f=>String(f.props?.GEOSEC_ID)===String(q.id)));
    if(!previewLayer||q.lineWgs.length<1||(persisted&&S.tool!==TOOL))return;
    const opt={pane:'alagis_desenho',interactive:false};
    if(q.lineWgs.length>1)L2.polyline(q.lineWgs,{color:'#7c3aed',weight:4,dashArray:'8 5',className:'gsec-axis',...opt}).addTo(previewLayer);
    q.lineWgs.forEach((p,i)=>L2.circleMarker(p,{radius:5,color:'#fff',weight:2,fillColor:'#7c3aed',fillOpacity:1,...opt})
      .bindTooltip(i===0?'A':(i===q.lineWgs.length-1?'B':String(i+1)),{permanent:true,direction:'top',className:'gsec-map-label'}).addTo(previewLayer));
  }
  function beginDraw(){
    if(S.tool===TOOL&&axisSession().mode==='draw')return;
    axisMode('draw');bindMap();
    const q=readForm();q.id=null;q.name=uniqueSectionName(q.name);q.lineWgs=[];q.line=null;invalidateResult();syncForm();renderSaved();redrawPreview();
    try{setTool(TOOL);map.getContainer().classList.add('drawing');}catch(e){S.tool=TOOL;}
    notify('Aproxime o cursor da boca de um furo para encaixar ou marque um ponto livre. Toque em A para fechar o traçado ou use “Concluir A–B” para terminar a linha aberta.');
  }
  function finishDraw(){
    const q=state();if(q.lineWgs.length<2){notify('Marque pelo menos os pontos A e B');return;}
    if(q.line?.length!==q.lineWgs.length)q.line=lineFromWgs(q.lineWgs);
    const layer=saveCurrent({automatic:true});if(!layer)return null;
    try{setTool('select');}catch(e){S.tool='select';}
    notify('Linha concluída e disponível nas camadas: '+layer.name);redrawPreview();return layer;
  }
  function invalidateResult(){
    state().result=null;
    const cv=document.getElementById('gsecCanvas');if(cv)cv.style.display='none';
    const out=document.getElementById('gsecOut');if(out)out.textContent='Nenhuma seção gerada.';
    const a=document.getElementById('gsecActions');if(a)a.hidden=true;
    renderLineStyles(null);
  }
  function clearLine(){
    if(S.tool===TOOL)try{setTool('select');}catch(e){S.tool='select';}
    const q=state();axisMode('');q.lineWgs=[];q.line=null;q.id=null;invalidateResult();redrawPreview();
    renderSaved();
  }
  function onMapClick(e){
    if(!S||S.tool!==TOOL)return;
    const target=sectionTarget(e,true);if(!target)return;
    const ll=target.ll;
    const q=state(),last=q.lineWgs[q.lineWgs.length-1];
    if(target.atStart){
      if(q.lineWgs.length<3){finishDraw();return;}
      const wgs=q.lineWgs,xy=q.line?.length===wgs.length?q.line:lineFromWgs(wgs);
      q.lineWgs=[...wgs,wgs[0].slice()];q.line=[...xy,xy[0].slice()];
      if(!finishDraw()){q.lineWgs=wgs;q.line=xy;redrawPreview();}
      return;
    }
    if(last&&Math.abs(last[0]-ll.lat)<1e-10&&Math.abs(last[1]-ll.lng)<1e-10)return;
    const xy=target.xy||lineFromWgs([[ll.lat,ll.lng]])[0];
    if(!xy)return;
    if(q.line?.length!==q.lineWgs.length)q.line=lineFromWgs(q.lineWgs);
    if(target.layer)selectCollarCampaign(q,target.layer);
    q.line.push(xy);q.lineWgs.push([ll.lat,ll.lng]);invalidateResult();redrawPreview(!!target.layer);
    if(target.layer)indicateCollar(target);
  }
  function bindMap(){
    if(typeof map==='undefined'||!map||boundMap===map)return;
    if(boundMap)try{
      boundMap.off('mousemove',onMapMove);boundMap.off('mouseout',clearCursorLine);
      if(previewLayer)boundMap.removeLayer(previewLayer);
      previewLayer=null;cursorLine=null;
    }catch(e){}
    // Cliques são roteados pelo núcleo, inclusive quando partem de vetores.
    // Não registrar outro listener de click: isso duplicaria pontos livres.
    boundMap=map;map.on('mousemove',onMapMove);map.on('mouseout',clearCursorLine);
  }

  function readForm(){
    const q=state(),v=id=>document.getElementById(id),name=v('gsecName'),ras=v('gsecRaster'),cor=v('gsecCorridor'),step=v('gsecStep'),
      useField=v('gsecUseField'),fieldRadius=v('gsecFieldRadius'),fieldDepth=v('gsecFieldDepth');
    if(name)q.name=name.value.trim()||'A–B';if(ras)q.rasterId=ras.value||null;
    if(cor)q.corridor=Math.max(0,+cor.value||0);
    if(step)q.step=+step.value>0?+step.value:null;
    if(useField)q.useField=!!useField.checked;
    const snap=v('gsecSnap');if(snap)q.snap=!!snap.checked;
    if(fieldRadius)q.fieldRadius=Math.max(1,+fieldRadius.value||300);
    if(fieldDepth)q.fieldDepth=Math.max(1,+fieldDepth.value||150);
    const geoBase=v('gsecGeologyBase');if(geoBase)q.geologyBase=String(geoBase.value).trim()===''?null:projectZ(geoBase.value);
    const layerChecks=[...document.querySelectorAll('#gsecLayers input[data-layer]')];
    if(layerChecks.length){q.layerIds=layerChecks.filter(e=>e.checked).map(e=>String(e.dataset.layer));q.layerSelectionSet=true;}
    document.querySelectorAll('#gsecLayers select[data-role]').forEach(e=>q.roles[String(e.dataset.role)]=e.value);
    if(v('gsecProjects'))q.projectSources=[...document.querySelectorAll('#gsecProjects input[data-project]')].filter(e=>e.checked).map(e=>String(e.dataset.project));
    if(v('gsecMeshes'))q.meshIds=[...document.querySelectorAll('#gsecMeshes input[data-mesh]')].filter(e=>e.checked).map(e=>String(e.dataset.mesh));
    const profiles=v('gsecRasterProfiles');
    if(profiles)q.rasterProfiles=rasterEntries([...document.querySelectorAll('#gsecRasterProfiles [data-raster-id]')].filter(row=>row.querySelector('.gsec-raster-use').checked)
      .map(row=>({id:row.dataset.rasterId,role:row.querySelector('.gsec-raster-role').value,mode:row.querySelector('.gsec-raster-mode').value})));
    return q;
  }
  function syncForm(){
    const q=state(),set=(id,val)=>{const e=document.getElementById(id);if(e&&val!=null)e.value=val;};
    set('gsecName',q.name||'A–B');set('gsecRaster',q.rasterId||'');set('gsecCorridor',q.corridor);set('gsecStep',q.step||'');
    set('gsecFieldRadius',q.fieldRadius);set('gsecFieldDepth',q.fieldDepth);
    set('gsecGeologyBase',q.geologyBase==null?'':q.geologyBase);
    const useField=document.getElementById('gsecUseField');if(useField)useField.checked=!!q.useField;
    const snap=document.getElementById('gsecSnap');if(snap)snap.checked=!!q.snap;
    syncAxisMode();
  }
  function renderLayerChoices(){
    const box=document.getElementById('gsecLayers');if(!box)return;const q=state();
    const layers=(S.layers||[]).filter(L=>['point','line','polygon'].includes(L.gtype)&&!isSectionLayer(L)&&!isMeshLayer(L)&&L._geology?.kind!=='block-model');
    if(!q.layerSelectionSet&&layers.length){q.layerIds=layers.filter(likelyGeological).map(L=>String(L.id));q.layerSelectionSet=true;}
    includeVisibleCampaigns(q);
    const linked=new Set(linkSectionSources(q).layerIds);
    box.innerHTML=layers.length?layers.map(L=>{
      const id=String(L.id),role=layerRole(L,q),checked=(q.layerIds.includes(id)||linked.has(id))?' checked':'';
      return '<div class="gsec-layer-row"><label><input type="checkbox" data-layer="'+esc(id)+'"'+checked+'><span class="gsec-swatch" style="background:'+esc(L.color||'#8393a0')+'"></span><span title="'+esc(L.name)+'">'+esc(L.name)+'</span></label><select data-role="'+esc(id)+'" aria-label="Papel geológico de '+esc(L.name)+'">'+
        '<option value="lithology"'+(role==='lithology'?' selected':'')+'>Unidades/litologia</option><option value="contact"'+(role==='contact'?' selected':'')+'>Contatos</option><option value="fault"'+(role==='fault'?' selected':'')+'>Falhas</option><option value="fracture"'+(role==='fracture'?' selected':'')+'>Fraturas</option><option value="vein"'+(role==='vein'?' selected':'')+'>Veios</option><option value="shearzone"'+(role==='shearzone'?' selected':'')+'>Zona de cisalhamento</option><option value="structure"'+(role==='structure'?' selected':'')+'>Atitude planar de campo</option><option value="observation"'+(role==='observation'?' selected':'')+'>Afloramento/observação</option><option value="hole"'+(role==='hole'?' selected':'')+'>Sondagens/furos</option><option value="ignore"'+(role==='ignore'?' selected':'')+'>Ignorar na seção</option></select></div>';
    }).join(''):'<div class="hint">Nenhuma camada geológica disponível.</div>';
  }
  function selectCollarCampaign(q,layer){
    const id=String(layer.id);
    if(!q.layerIds.includes(id))q.layerIds.push(id);
    sourceChecked(q,'L:'+id,true);
    q.excludedCampaigns=q.excludedCampaigns.filter(key=>key!==id);
    q.roles[id]='hole';q.layerSelectionSet=true;
    const row=Array.from(document.querySelectorAll('#gsecLayers input[data-layer]')).find(el=>el.dataset.layer===id);
    if(row){
      row.checked=true;
      row.closest('.gsec-layer-row').querySelector('select').value='hole';
    }
  }
  function includeBoreholeLayer(layerOrId){
    const isObject=typeof layerOrId==='object'&&layerOrId,
      L=isObject?((S.layers||[]).includes(layerOrId)?layerOrId:null):(S.layers||[]).find(layer=>String(layer.id)===String(layerOrId));
    if(!L||!['point','line'].includes(L.gtype)||roleForLayer(L)!=='hole'||isSectionLayer(L))return false;
    selectCollarCampaign(readForm(),L);
    invalidateResult();renderLayerChoices();return true;
  }
  function renderSources(){
    const q=state(),ls=document.getElementById('gsecLineLayer'),rs=document.getElementById('gsecRaster');
    if(ls){const old=ls.value;ls.innerHTML='<option value="" hidden>Escolher camada de linha</option>'+(S.layers||[]).filter(L=>L.gtype==='line'&&!isSectionLayer(L)&&!isMeshLayer(L)).map(L=>'<option value="'+esc(L.id)+'">'+esc(L.name)+'</option>').join('');ls.value=old;}
    const linked=linkSectionSources(q);
    if(rs){rs.innerHTML='<option value="">Automático pelas camadas visíveis</option>'+(S.rasters||[]).map(r=>'<option value="'+esc(r.id)+'">'+esc(r.name)+'</option>').join('');
      if(q.rasterId!=null){
        if(![...rs.options].some(o=>String(o.value)===String(q.rasterId)))rs.insertAdjacentHTML('beforeend','<option value="'+esc(q.rasterId)+'">MDT '+esc(q.rasterId)+' · indisponível neste projeto</option>');
        rs.value=String(q.rasterId);
      }}
    const profiles=document.getElementById('gsecRasterProfiles');
    if(profiles){
      const sources=(S.rasters||[]).filter(r=>String(r.id)!==String(q.rasterId)).slice();
      q.rasterProfiles.forEach(item=>{if(item.id!==String(q.rasterId)&&!sources.some(r=>String(r.id)===item.id))sources.push({id:item.id,name:item.id+' · indisponível neste projeto'});});
      profiles.innerHTML=sources.map(r=>{
        const entry=q.rasterProfiles.find(item=>item.id===String(r.id))||linked.rasterProfiles.find(item=>item.id===String(r.id))||
          (q.rasterId==null&&linked.rasterId!=null&&String(r.id)===String(linked.rasterId)?{role:'surface',mode:'elevation'}:null),role=entry?entry.role:'surface',mode=entry?entry.mode:'elevation';
        return '<div class="gsec-raster-row" data-raster-id="'+esc(r.id)+'"><label class="gsec-check"><input class="gsec-raster-use" type="checkbox"'+(entry?' checked':'')+'><span>'+esc(r.name)+'</span></label><div class="gsec-grid2">'+
          '<label>Papel na seção<select class="gsec-raster-role">'+['surface','water','contact'].map(v=>'<option value="'+v+'"'+(role===v?' selected':'')+'>'+roleName(v)+'</option>').join('')+'</select></label>'+
          '<label>Valores do raster<select class="gsec-raster-mode"><option value="elevation"'+(mode==='elevation'?' selected':'')+'>Cotas absolutas (m)</option><option value="depth"'+(mode==='depth'?' selected':'')+'>Profundidade abaixo do terreno (m)</option></select></label></div></div>';
      }).join('')||'<div class="hint">Nenhum raster adicional.</div>';
    }
    const meshBox=document.getElementById('gsecMeshes');
    if(meshBox){
      const sources=meshSources().slice();
      q.meshIds.forEach(id=>{if(!sources.some(s=>String(s.id)===id))sources.push({id,name:id,missing:true});});
      meshBox.innerHTML=sources.length?sources.map(item=>'<label class="gsec-check"><input type="checkbox" data-mesh="'+esc(item.id)+'"'+
        ((q.meshIds.includes(String(item.id))||linked.meshIds.includes(String(item.id)))?' checked':'')+'><span class="gsec-swatch" style="background:'+esc(item.color||'#6b8caa')+'"></span><span>'+esc(item.name)+
        (item.missing?' · indisponível neste projeto':'')+'</span></label>').join(''):'<div class="hint">Nenhuma malha disponível.</div>';
    }
    const projects=document.getElementById('gsecProjects');
    if(projects){const sources=projectSourceOptions();
      q.projectSources.forEach(key=>{if(!sources.some(s=>s.key===key))sources.push({key,name:key,description:'fonte indisponível neste projeto'});});
      projects.innerHTML=sources.length?sources.map(item=>'<label class="gsec-check"><input type="checkbox" data-project="'+esc(item.key)+'"'+((q.projectSources.includes(item.key)||linked.projectSources.includes(item.key))?' checked':'')+'><span>'+esc(item.name)+' <small>· '+esc(item.description)+'</small></span></label>').join(''):'<div class="hint">Nenhum projeto de cava disponível.</div>';
    }
  }
  // O modo e a camada de origem servem à edição desta sessão.
  const axisSessions=new WeakMap();let axisPickerOwner=null;
  function axisSession(){
    const q=state();
    if(!axisSessions.has(q))axisSessions.set(q,{mode:'',layerId:'',saved:new Map()});
    return axisSessions.get(q);
  }
  function axisMode(mode,layerId=''){
    const s=axisSession();s.mode=mode;s.layerId=layerId;syncAxisMode();
  }
  function syncAxisMode(){
    const draw=document.getElementById('gsecDraw'),use=document.getElementById('gsecUseLine');
    if(!draw||!use)return;
    const s=axisSession(),picking=use.getAttribute('aria-expanded')==='true';
    draw.setAttribute('aria-pressed',String(!picking&&s.mode==='draw'));
    use.setAttribute('aria-pressed',String(picking||s.mode==='existing'));
    document.getElementById('gsecDrawOptions').hidden=picking||s.mode==='existing';
  }
  function pickAxisLayer(e){
    const select=document.getElementById('gsecLineLayer'),button=e.currentTarget;
    // Também aceita a seleção programática feita antes do botão, usada nas integrações existentes.
    const session=axisSession();
    if(select.value&&session.pending===select.value){useExistingLine();return;}
    if(select.options.length<2){notify('O projeto não contém camadas de linha disponíveis.');return;}
    select.value='';session.pending='';axisPickerOwner=S.geology;
    window.GeoMineTiffLists.abrir(select,button,{titulo:'Escolher camada de linha'},e.detail===0);
    syncAxisMode();
  }
  function useExistingLine(){
    const sel=document.getElementById('gsecLineLayer'),L=sel&&S.layers.find(x=>String(x.id)===String(sel.value));
    axisSession().pending='';if(sel)sel.value='';if(!L){notify('Escolha uma camada de linha');return;}
    let line=null;
    if(S.selFeat&&(S.selFeat.layer===L||String(S.selFeat.layerId)===String(L.id))){const f=L.features[S.selFeat.idx];line=featureParts(L,f).sort((a,b)=>lineMetrics(b).total-lineMetrics(a).total)[0];}
    if(!line)line=longestLine(L);
    if(!line||line.length<2){notify('A camada não contém uma linha válida');return;}
    const q=readForm();axisMode('existing',String(L.id));q.id=null;q.name=uniqueSectionName(q.name);q.line=line.map(p=>p.slice());q.lineWgs=wgsFromLine(q.line);invalidateResult();syncForm();renderSaved();
    if(S.tool===TOOL)setTool('select');
    redrawPreview();notify('Linha A–B carregada de '+L.name);
  }

  function sectionProps(q){
    return {GEOSEC_ID:q.id||newSectionId(),NOME:q.name||'A–B',
      ...(q.projectSources.length?{PROJ_SEC:q.projectSources.join(',')}:{}),
      ...(q.meshIds.length?{MESH_SEC:JSON.stringify(q.meshIds)}:{}),
      ...(q.rasterProfiles.length?{RAST_PERF:JSON.stringify(q.rasterProfiles)}:{}),
      ...(Object.keys(q.lineStyles).length?{LIN_EST:JSON.stringify(q.lineStyles)}:{}),
      ...(q.geologyBase!=null?{GEO_BASE:projectZ(q.geologyBase)}:{}),
      CORREDOR:+q.corridor||0,EXAG_V:1,PASSO_M:q.step||null,MDT_ID:q.rasterId==null?'':String(q.rasterId),
      FONT_EXCL:JSON.stringify(q.excludedSources||[]),
      FUROS_EXCL:JSON.stringify(q.excludedCampaigns||[]),CAMADAS:(q.layerIds||[]).join(','),SEL_CAM:q.layerSelectionSet?1:0,PAPEIS:JSON.stringify(q.roles||{}),CAMPO_USO:q.useField?1:0,
      RAIO_CAM:+q.fieldRadius||300,PROF_INT:+q.fieldDepth||150};
  }
  function sectionFields(){return [
    {name:'PROJ_SEC',type:'C',length:254},
    {name:'MESH_SEC',type:'C',length:254},
    {name:'RAST_PERF',type:'C',length:254},{name:'LIN_EST',type:'C',length:254},
    {name:'GEO_BASE',type:'N',length:18,decimal:3},
    {name:'GEOSEC_ID',type:'C',length:32},{name:'NOME',type:'C',length:80},{name:'CORREDOR',type:'N',length:12,decimal:2},
    {name:'EXAG_V',type:'N',length:8,decimal:2},{name:'PASSO_M',type:'N',length:12,decimal:2},{name:'MDT_ID',type:'C',length:24},
    {name:'FONT_EXCL',type:'C',length:254},
    {name:'FUROS_EXCL',type:'C',length:254},{name:'CAMADAS',type:'C',length:254},{name:'SEL_CAM',type:'N',length:1,decimal:0},{name:'PAPEIS',type:'C',length:254},{name:'CAMPO_USO',type:'N',length:1,decimal:0},
    {name:'RAIO_CAM',type:'N',length:12,decimal:2},{name:'PROF_INT',type:'N',length:12,decimal:2}
  ];}
  function isSectionLayer(L){return !!(L&&L.gtype==='line'&&(L.features||[]).some(f=>f.props&&f.props.GEOSEC_ID));}
  function savedSections(){
    const out=[];(S.layers||[]).forEach(L=>{if(!isSectionLayer(L))return;(L.features||[]).forEach((f,i)=>{if(f.props&&f.props.GEOSEC_ID)out.push({id:String(f.props.GEOSEC_ID),name:f.props.NOME||L.name,L,feature:f,index:i});});});
    S.geology=S.geology||{};S.geology.sections=out.map(x=>({id:x.id,name:x.name,layerId:x.L.id}));return out;
  }
  function newSectionId(){
    const used=new Set(savedSections().map(x=>x.id)),base='GSEC-'+Date.now().toString(36).toUpperCase();
    let id=base,n=2;while(used.has(id))id=base+'-'+n++;return id;
  }
  function uniqueSectionName(name){
    const base=String(name||'A–B').trim()||'A–B',used=new Set(savedSections().map(x=>x.name));
    let next=base,n=2;while(used.has(next))next=base+' ('+(n++)+')';return next;
  }
  function renderSaved(){
    const sel=document.getElementById('gsecSaved');if(!sel)return;const q=state(),items=savedSections();
    sel.innerHTML='<option value="">— nova seção —</option>'+items.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('');
    if(q.id&&items.some(x=>x.id===q.id))sel.value=q.id;
  }
  function saveCurrent(options={}){
    const q=readForm(),line=q.line&&q.line.length>1?q.line:lineFromWgs(q.lineWgs);
    if(q.geologyBase!=null&&!Number.isFinite(projectZ(q.geologyBase))){notify('Informe uma cota inferior da geologia válida em metros, ou deixe o campo vazio.');return null;}
    if(!line||line.length<2||!line.every(p=>Number.isFinite(p[0])&&Number.isFinite(p[1]))||!(lineMetrics(line).total>0)){notify('Trace uma linha A–B válida antes de salvar');return null;}
    const found=q.id&&savedSections().find(x=>x.id===String(q.id));
    if(!found)q.name=uniqueSectionName(q.name);
    const props=sectionProps(q),feat={geom:line.map(p=>p.slice()),multi:false,props};let L;
    if(found){
      L=found.L;
      if(L.locked||(typeof canEditLayer==='function'&&!canEditLayer(L,false))){notify('A camada da seção está bloqueada para edição');return null;}
      if(String(L.crs||S.workCRS)!==String(S.workCRS)){
        try{feat.geom=feat.geom.map(p=>{const xy=reproj(S.workCRS,L.crs,p[0],p[1]);if(!xy||!xy.every(Number.isFinite))throw new Error('CRS');return xy;});}
        catch(e){notify('Não foi possível converter o eixo para o sistema da camada');return null;}
      }
      // Conserve os atributos adicionais e as outras seções de camadas antigas.
      // As opções opcionais removidas no formulário não podem reaparecer.
      feat.props={...(found.feature.props||{}),...props};
      for(const key of ['PROJ_SEC','MESH_SEC','GEO_BASE','RAST_PERF','LIN_EST'])if(!(key in props))delete feat.props[key];
      L.features[found.index]={...found.feature,...feat};
      if(!q.result&&found.feature.geologicalSectionPlot){
        const keys=sectionFields().map(f=>f.name);
        if(keys.some(key=>feat.props[key]!==found.feature.props?.[key])||JSON.stringify(feat.geom)!==JSON.stringify(found.feature.geom))
          delete L.features[found.index].geologicalSectionPlot;
      }
      const known=new Set((L.fields||[]).map(f=>f.name));L.fields=[...(L.fields||[]),...sectionFields().filter(f=>!known.has(f.name))];
      if(L.features.length===1&&L.name==='Seção geológica — '+found.name)L.name='Seção geológica — '+q.name;
      try{drawLayer(L);}catch(e){}
    }
    else{
      L=addLayer({name:'Seção geológica — '+q.name,gtype:'line',crs:S.workCRS,features:[feat],fields:sectionFields(),color:'#7c3aed'});
      if(L){L.weight=3;if(L.sym){L.sym.color='#7c3aed';L.sym.stroke='#7c3aed';L.sym.weight=3;L.sym.dash='8 5';}
        L._geoSection=true;L._geology={schemaVersion:1,kind:'geological-section',family:'modelo'};
        try{if(!treePlacedAtSelection.has(L)&&typeof api.ensureGroup==='function'){const group=api.ensureGroup();L.groupId=group.id;group.collapsed=false;}}catch(e){}
        try{drawLayer(L);}catch(e){}}
    }
    if(!L)return null;
    q.id=props.GEOSEC_ID;q.line=line;q.lineWgs=wgsFromLine(line);
    const a=axisSession();if(a.mode)a.saved.set(q.id,{mode:a.mode,layerId:a.layerId});
    if(q.result)savePlot(L.features[found?found.index:0],q);
    /* O índice em memória também é contrato de persistência. Atualize-o
       mesmo quando o painel ainda não existe (abertura de projeto/testes). */
    savedSections();
    try{refreshUI();}catch(e){}renderSaved();syncForm();redrawPreview();
    if(!options.automatic)notify('Seção salva no projeto como camada vetorial');return L;
  }
  function savedConfig(x){
    const p=x.feature.props||{},q={};q.id=x.id;q.name=p.NOME||x.name;q.corridor=Math.max(0,finite(p.CORREDOR)??100);q.ve=1;q.step=+p.PASSO_M||null;q.rasterId=p.MDT_ID||null;
    q.projectSources=String(p.PROJ_SEC||'').split(',').filter(Boolean);
    try{const ids=JSON.parse(p.MESH_SEC||'[]');q.meshIds=Array.isArray(ids)?ids.map(String):[];}catch(e){q.meshIds=[];}
    try{q.rasterProfiles=rasterEntries(JSON.parse(p.RAST_PERF||'[]'));}catch(e){q.rasterProfiles=[];}
    try{q.lineStyles=styleMap(JSON.parse(p.LIN_EST||'{}'));}catch(e){q.lineStyles={};}
    q.terrainChoiceSet=true;
    q.geologyBase=p.GEO_BASE==null||p.GEO_BASE===''?null:projectZ(p.GEO_BASE);
    q.useField=p.CAMPO_USO==null?true:+p.CAMPO_USO!==0;q.fieldRadius=+p.RAIO_CAM||300;q.fieldDepth=+p.PROF_INT||150;
    q.layerIds=String(p.CAMADAS||'').split(',').filter(Boolean);q.layerSelectionSet=p.SEL_CAM==null?Object.prototype.hasOwnProperty.call(p,'CAMADAS'):+p.SEL_CAM!==0;
    try{q.roles=JSON.parse(p.PAPEIS||'{}')||{};}catch(e){q.roles={};}
    q.excludedSources=savedSourceExclusions(p.FONT_EXCL);
    q.excludedCampaigns=[];
    if(p.FUROS_EXCL!=null){
      try{const keys=JSON.parse(p.FUROS_EXCL);if(Array.isArray(keys))q.excludedCampaigns=keys.map(String);}catch(e){}
    }else if(q.layerSelectionSet&&S.layers.some(l=>isCampaign(l)&&q.layerIds.includes(String(l.id)))){
      q.excludedCampaigns=S.layers.filter(l=>isCampaign(l)&&!q.layerIds.includes(String(l.id))).map(l=>String(l.id));
    }
    q.line=featureParts(x.L,x.feature)[0]||[];q.lineWgs=wgsFromLine(q.line);
    if(!q.layerSelectionSet)q.layerIds=(S.layers||[]).filter(likelyGeological).map(l=>String(l.id));
    includeVisibleCampaigns(q);return q;
  }
  function loadSaved(id){
    if(S.tool===TOOL)try{setTool('select');}catch(e){S.tool='select';}
    if(!id){clearLine();const q=state();q.name='A–B';q.excludedCampaigns=[];q.excludedSources=[];
      for(const layer of visibleCampaigns())q.roles[String(layer.id)]='hole';
      renderLayerChoices();syncForm();return;}
    const x=savedSections().find(v=>v.id===String(id));if(!x)return;
    const origin=axisSession().saved.get(x.id);axisMode(origin?.mode||'',origin?.layerId||'');
    const q=Object.assign(state(),savedConfig(x));invalidateResult();renderSources();renderLayerChoices();syncForm();redrawPreview();notify('Seção '+q.name+' carregada');
  }
  function exportPNG(){
    const cv=document.getElementById('gsecCanvas'),q=state();if(!cv||cv.style.display==='none'){notify('Gere a seção primeiro');return;}
    cv.toBlob(blob=>{if(!blob)return;const fn='secao_geologica_'+(q.name||'AB').replace(/[^A-Za-z0-9_-]+/g,'_')+'.png';if(typeof download==='function')download(blob,fn);else{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=fn;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}},'image/png');
  }
  function exportFieldCSV(){
    const q=state(),r=q.result;if(!r){notify('Gere a seção primeiro');return;}
    const rows=sectionEvents(r).filter(event=>event.interpretation).map(event=>{
      const i=event.interpretation,s=i.source||{};return {
        SECAO:q.name,TIPO:event.kind,ALVO:event.label,ESTACA_M:event.station,COTA_M:event.z,
        ORIGEM:i.origin,METODO:i.method,CAMADA_ID:s.layerId,CAMADA:s.layerName,FEICAO:s.feature,
        ID_CAMPO:s.fieldId||s.id,ID_FONTE:s.id,ARQUIVO_FONTE:s.sourceFile,OPERADOR:s.operator,
        ORIGEM_CAMPO:s.origin,FONTE_CAMPO:s.source||s.sourceType,TIPO_CAMPO:s.kind,
        DIRECAO_ORIG:i.rawDirection,REF_ORIENT:i.orientationRef,STRIKE_RHR:i.strike,MERG_VERD:i.trueDip,
        MERG_APAR:i.apparentDip,DIST_FONTE:i.distance,CONFIANCA:i.confidence,
        QUALIDADE:i.quality,PREC_LOC_M:i.locationConfidenceM,PREC_ORI_G:i.orientationConfidenceDeg,
        CONF_IDENT:i.identityConfidence,FONTE_TIPO:s.sourceType,OBSERVADO_EM:s.observedAt,
        PROF_PROJ:i.depth,GERADO_EM:r.generatedAt
      };
    });
    if(!rows.length){notify('Nenhuma projeção controlada por atitude de campo foi gerada');return;}
    const headers=Object.keys(rows[0]),cell=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"',
      csv='\ufeff'+[headers.join(';'),...rows.map(row=>headers.map(h=>cell(row[h])).join(';'))].join('\n'),
      blob=new Blob([csv],{type:'text/csv;charset=utf-8'}),fn='interpretacao_campo_'+(q.name||'AB').replace(/[^A-Za-z0-9_-]+/g,'_')+'.csv';
    if(typeof download==='function')download(blob,fn);else{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=fn;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
  }

  function notify(msg){try{if(typeof toast==='function')toast(msg);else console.info(msg);}catch(e){console.info(msg);}}
  function bindPanelHints(panel){
    const key='gsecPanelTip';
    let tip=null,anchor=null,timer=0,start=null,held=null,until=0;
    const control=e=>e.target.closest?.('[data-gsec-tip]');
    function close(){
      clearTimeout(timer);start=null;
      if(anchor){
        const ids=(anchor.getAttribute('aria-describedby')||'').split(/\s+/).filter(id=>id&&id!==key);
        if(ids.length)anchor.setAttribute('aria-describedby',ids.join(' '));else anchor.removeAttribute('aria-describedby');
      }
      anchor=null;if(tip)tip.hidden=true;
    }
    function show(el){
      close();if(!el?.isConnected||!el.getClientRects().length)return;
      if(!tip){
        tip=document.createElement('div');tip.id=key;tip.setAttribute('role','tooltip');
        document.body.append(tip);
      }
      anchor=el;tip.textContent=el.dataset.gsecTip;tip.hidden=false;
      const previous=el.getAttribute('aria-describedby');
      el.setAttribute('aria-describedby',(previous?previous+' ':'')+key);
      const r=el.getBoundingClientRect(),box=tip.getBoundingClientRect(),gap=6;
      const top=r.top>=box.height+gap?r.top-box.height-gap:r.bottom+gap;
      tip.style.left=Math.round(Math.max(gap,Math.min(innerWidth-box.width-gap,r.left+(r.width-box.width)/2)))+'px';
      tip.style.top=Math.round(Math.max(gap,Math.min(innerHeight-box.height-gap,top)))+'px';
    }
    panel.addEventListener('pointerover',e=>{const el=control(e);if(e.pointerType==='mouse'&&el&&el!==anchor)show(el);});
    panel.addEventListener('pointerout',e=>{const el=control(e);if(e.pointerType==='mouse'&&el===anchor&&!el?.contains(e.relatedTarget))close();});
    panel.addEventListener('focusin',e=>{const el=control(e);if(el&&e.target.matches(':focus-visible'))show(el);});
    panel.addEventListener('focusout',e=>{if(!anchor?.contains(e.relatedTarget))close();});
    panel.addEventListener('pointerdown',e=>{
      close();held=null;
      const el=control(e);if(e.pointerType!=='touch'||!el||el.classList.contains('gsec-help'))return;
      start=[e.clientX,e.clientY];
      timer=setTimeout(()=>{held=el;until=performance.now()+1800;show(el);},550);
    });
    panel.addEventListener('pointermove',e=>{if(start&&Math.hypot(e.clientX-start[0],e.clientY-start[1])>8){clearTimeout(timer);start=null;}});
    for(const name of ['pointerup','pointercancel'])panel.addEventListener(name,()=>{clearTimeout(timer);start=null;});
    panel.addEventListener('click',e=>{
      const el=control(e);
      if(held&&el===held&&performance.now()<until){e.preventDefault();e.stopImmediatePropagation();held=null;return;}
      if(el?.classList.contains('gsec-help')){e.preventDefault();e.stopPropagation();show(el);}
      else close();
    },true);
    panel.addEventListener('contextmenu',e=>{if(control(e)&&held)e.preventDefault();});
    document.addEventListener('pointerdown',e=>{if(!panel.contains(e.target))close();},true);
    document.addEventListener('keydown',e=>{if(anchor&&e.key==='Escape'){close();e.stopPropagation();}},true);
    document.addEventListener('scroll',()=>{if(anchor)close();},true);
    window.addEventListener('resize',close);
  }

  function panelHTML(){return '<div class="hsec gsec-panel" id="'+PANEL_ID+'"><h2>Seções geológicas <span class="tag">A–B</span></h2><div class="gsec-body">'+
    ''+
    '<div class="gsec-headrow"><label class="gsec-entry" data-gsec-tip="Escolher uma seção salva no projeto"><span class="gsec-glyph" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="m3 8 9-5 9 5-9 5z" fill="#afcdd6"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></svg></span><select aria-label="Seções salvas no projeto" id="gsecSaved"><option value="">— nova seção —</option></select></label><button type="button" class="gsec-panel-btn " id="gsecNew" aria-label="Nova seção" data-gsec-tip="Criar uma nova seção"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h9l4 4v5M5 3v17h6m3-17v5h4"/><path d="M17 13v8m-4-4h8" /></svg></button><button type="button" class="gsec-panel-btn gsec-help" aria-label="Ajuda · Seções geológicas" data-gsec-tip="Crie um perfil a partir do MDT, das camadas geológicas, das sondagens ou de superfícies e sólidos 3D."><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.3"/></svg></button></div>'+
    '<div class="gsec-headrow"><label class="gsec-entry" data-gsec-tip="Nome da seção"><span class="gsec-glyph" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h11m-6 0v13m-3 0h5"/><path d="m13 16 5-5 2 2-5 5-3 1z" fill="#efbd72"/></svg></span><input aria-label="Nome da seção" id="gsecName" value="A–B" maxlength="80"></label><button type="button" class="gsec-panel-btn gsec-primary" id="gsecGenerate" aria-label="Gerar seção geológica" data-gsec-tip="Gerar a seção geológica e abrir o perfil"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="m3 15 5-8 5 4 4-5 4 3v10H3z" fill="#c7d7c6"/><path d="m3 15 7-2 5 2 6-3M3 18l7-2 5 2 6-3"/><path d="m9 3 6 18" stroke="#a95720" stroke-dasharray="2 2"/></svg></button></div>'+
    '<div class="gsec-card" id="gsecAxisCard"><div class="gsec-axis-title"><b>Linha da seção</b><button type="button" class="gsec-help" aria-label="Ajuda sobre o eixo da seção" data-gsec-tip="Nova linha encaixa A, B e os vértices intermediários nas bocas dos furos. Fora delas, o ponto é livre. Usar linha adota a feição selecionada da camada ou a linha mais longa.">ⓘ</button></div><div class="gsec-axis-row"><div class="gsec-axis-modes" role="group" aria-label="Origem do eixo"><button type="button" id="gsecDraw" class="gsec-panel-btn gsec-mode" aria-label="Nova linha" data-gsec-tip="Nova linha · desenhar o eixo no mapa" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65"><path d="m3.5 17.5 5.5-7 4.3 2.8"/><rect x="2" y="16" width="3.5" height="3.5" rx=".65" fill="#83bacd"/><rect x="7.5" y="9" width="3.5" height="3.5" rx=".65" fill="#83bacd"/><path d="m12.9 12.6 5.5-7 2.5 2-5.5 7-3.3 1.7Z" fill="#eabb76"/></svg></button><button type="button" id="gsecUseLine" class="gsec-panel-btn gsec-mode" aria-label="Usar linha" data-gsec-tip="Usar linha · escolher uma linha do projeto" aria-pressed="false" aria-haspopup="dialog" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65"><path d="m3 16.5 7-7 5 2.5 5-6"/><circle cx="4" cy="15.5" r="2" fill="#83bacd"/><circle cx="10" cy="9.5" r="2" fill="#83bacd"/><circle cx="20" cy="6" r="2" fill="#83bacd"/><path d="m13.5 13.5 2.8 8 1.7-3.7 3.8-1.5Z" fill="#eabb76"/></svg></button><select id="gsecLineLayer" data-explicit-source="true" tabindex="-1" aria-hidden="true" aria-label="Camada de linha" data-gsec-tip="Escolher a camada de linha"><option value="" hidden>Escolher camada de linha</option></select></div><div id="gsecDrawOptions"><button type="button" class="gsec-panel-btn gsec-help gsec-collar-indicator" id="gsecCollarStatus" aria-label="Encaixe nas bocas dos furos ativo" data-gsec-tip="Encaixe automático nas bocas dos furos ativo. Aproxime o cursor para fixar um ponto da seção."><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65"><circle cx="10" cy="11" r="6.5" fill="#86c1af"/><circle cx="10" cy="11" r="2.5"/><path d="M10 2v3m0 13v3M1 11h3m12 0h3"/><path d="m15.3 17.2 2.2 2.2 4.1-5" stroke-width="2"/></svg></button><label class="gsec-panel-btn gsec-map-magnet" data-gsec-tip="Ímã do mapa · encaixar também em outros vértices e linhas quando o ímã geral estiver ligado."><input type="checkbox" id="gsecSnap" aria-label="Ímã do mapa"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65"><path d="M4 6.5h4.6v6.2a3.4 3.4 0 0 0 6.8 0V6.5H20v6.2a8 8 0 0 1-16 0Z" fill="#94b7c9"/><path d="M4 6.5h4.6v3H4zm11.4 0H20v3h-4.6z" fill="#eabb76"/></svg></label></div><div class="gsec-axis-actions"><button type="button" id="gsecFinish" class="gsec-panel-btn" aria-label="Concluir A–B" data-gsec-tip="Concluir e guardar o eixo A–B" ><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65"><path d="m3 16 4-5 4 2"/><circle cx="3.5" cy="16" r="1.5" fill="#83bacd"/><circle cx="7.5" cy="10.5" r="1.5" fill="#83bacd"/><path d="m11 15 3.2 3.2L21 10" stroke-width="2.6"/></svg></button><button type="button" id="gsecClear" class="gsec-panel-btn" aria-label="Limpar linha" data-gsec-tip="Limpar o eixo em edição" ><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65"><path d="m4 16 7-9 5 3"/><circle cx="4" cy="16" r="1.5" fill="#83bacd"/><circle cx="11" cy="7" r="1.5" fill="#83bacd"/><path d="m14 13 6 6m0-6-6 6" stroke-width="2.4"/></svg></button></div></div><div class="hint" role="status" id="gsecLineInfo">Nenhuma linha traçada.</div></div>'+
    '<div class="gsec-card"><div class="gsec-heading"><b>Terreno e geometria</b><button type="button" class="gsec-panel-btn gsec-help" aria-label="Ajuda · Terreno e geometria" data-gsec-tip="A seção usa a mesma escala horizontal e vertical. O terreno ancora a geologia e as profundidades; ocultar sua linha não muda essa referência. Escolha o papel e a unidade de cada fonte. Cotas e profundidades devem estar em metros e na mesma referência altimétrica do terreno. Profundidade deve ser positiva e será subtraída do MDT. Ortofotos RGB não contêm cotas. Os rasters geram linhas, sem inferir volumes geológicos; lacunas amostradas permanecem vazias."><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.3"/></svg></button></div><label class="gsec-entry" data-gsec-tip="Terreno de referência da seção"><span class="gsec-glyph" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="m2 17 6-9 4 4 4-7 6 12z" fill="#b4cabc"/><path d="m5 17 5-4 5 2 4-3"/></svg></span><select aria-label="MDT de referência" id="gsecRaster"><option value="">— escolha o MDT —</option></select></label><div class="gsec-grid2"><div><label class="gsec-entry" data-gsec-tip="Largura total do corredor de projeção (m)"><span class="gsec-glyph" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5v14m18-14v14M4 12h16m-13-3-3 3 3 3m10-6 3 3-3 3"/></svg></span><input type="number" aria-label="Corredor total (m)" id="gsecCorridor" value="100" min="0" step="10"><span class="gsec-u" aria-hidden="true">m</span></label></div><div><label class="gsec-entry" data-gsec-tip="Passo máximo de amostragem ao longo do perfil (m)"><span class="gsec-glyph" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h18v10H3z" fill="#f3d7a6"/><path d="M6 7v5m4-5v3m4-3v5m4-5v3"/></svg></span><input type="number" aria-label="Passo máximo (m)" id="gsecStep" min="0.25" step="0.25" placeholder="Auto"><span class="gsec-u" aria-hidden="true">m</span></label></div></div><label class="field">Rasters adicionais</label><div id="gsecRasterProfiles" class="gsec-layers"></div></div>'+
    '<div class="gsec-card"><div class="gsec-heading"><b>Camadas geológicas</b><button type="button" class="gsec-panel-btn gsec-help" aria-label="Ajuda · Camadas geológicas" data-gsec-tip="As campanhas de sondagem visíveis entram automaticamente. Marque ou desmarque as camadas para ajustar a seção. Sondagens com cotas próprias podem gerar seção sem MDT; trajetórias importadas conservam os desvios e a profundidade medida (MD). Atitudes planares precisam de direção, mergulho e convenção confirmada (strike RHR ou direção do mergulho). Lineação/caimento não é usada como plano. Os domínios são preenchidos até o eixo X. Com furos, a base do gráfico fica no máximo 10 m abaixo da menor cota de sondagem projetada na seção. Você pode informar uma base mais alta para o recorte. O preenchimento é gráfico; não indica espessura medida nem comprova continuidade em profundidade."><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.3"/></svg></button></div><label class="gsec-entry" data-gsec-tip="Cota inferior da seção (m). Deixe em branco para usar a base automática."><span class="gsec-glyph" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M3 19h18M6 5v10m-3-3 3 3 3-3"/><path d="m12 13 4-6 5 6" fill="#c3d6ce"/></svg></span><input type="text" inputmode="decimal" aria-label="Cota inferior da geologia / eixo X (m)" id="gsecGeologyBase" placeholder="Automática"><span class="gsec-u" aria-hidden="true">m</span></label><div id="gsecLayers" class="gsec-layers"></div></div>'+
    '<details class="gsec-card gsec-details"><summary>Projetos de cava</summary><button type="button" class="gsec-panel-btn gsec-help" aria-label="Ajuda · Projetos de cava" data-gsec-tip="Selecione um ou mais projetos. O MDT acima continua sendo o terreno; cotas do projeto em metros. A cava é representada por linhas sobre os domínios geológicos. Em cavas vetoriais, o perfil liga os cruzamentos dos bancos/taludes ao longo do eixo, dentro dos limites disponíveis; não cria uma superfície 3D. Linhas genéricas permanecem como interseções."><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.3"/></svg></button><div id="gsecProjects" class="gsec-layers"></div></details>'+
    '<details class="gsec-card gsec-details"><summary>Superfícies e sólidos 3D</summary><button type="button" class="gsec-panel-btn gsec-help" aria-label="Ajuda · Superfícies e sólidos 3D" data-gsec-tip="Selecione as malhas para calcular suas interseções com o eixo. Sólidos fechados mostram a área atravessada pelo corte; superfícies abertas aparecem como linhas. O MDT é opcional quando uma malha está selecionada."><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.3"/></svg></button><button type="button" class="gsec-panel-btn " id="gsecImportMeshes" aria-label="Importar ou gerenciar DTM e STR" data-gsec-tip="Importar ou gerenciar DTM e STR"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="m3 10 8-7 9 5 1 10-9 3-9-5z" fill="#d4dfce"/><path d="m3 10 9 3 8-5m-9-5 1 10v8m0-8 9 5"/></svg></button><div id="gsecMeshes" class="gsec-layers"></div></details>'+
    '<details class="gsec-card gsec-details gsec-field-card"><summary>Interpretação de campo</summary><button type="button" class="gsec-panel-btn gsec-help" aria-label="Ajuda · Interpretação de campo" data-gsec-tip="Falhas, fraturas e veios usam atitude própria, do mesmo tipo ou indicada por ID_ATITUDE. Acamamento próximo não define automaticamente seu mergulho. Projeções tracejadas guardam fonte/distância/confiança; marcas sem atitude permanecem superficiais."><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.3"/></svg></button><label class="gsec-check"><input type="checkbox" id="gsecUseField" checked><span>Projetar atitudes</span></label><div class="gsec-grid2"><div><label class="gsec-entry" data-gsec-tip="Raio máximo de busca da atitude de campo (m)"><span class="gsec-glyph" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8" stroke-dasharray="2.5 2"/><path d="m12 12 6-6"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/></svg></span><input type="number" aria-label="Raio máximo da atitude (m)" id="gsecFieldRadius" min="1" step="10" value="300"><span class="gsec-u" aria-hidden="true">m</span></label></div><div><label class="gsec-entry" data-gsec-tip="Profundidade da interpretação de campo (m)"><span class="gsec-glyph" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16M7 20h10M12 6v12m-3-3 3 3 3-3"/></svg></span><input type="number" aria-label="Profundidade da interpretação (m)" id="gsecFieldDepth" min="1" step="10" value="150"><span class="gsec-u" aria-hidden="true">m</span></label></div></div></details>'+
    '<div class="gsec-card" id="gsecStyleBox" hidden><div class="gsec-heading"><b>Estilo das linhas</b><button type="button" class="gsec-panel-btn gsec-help" aria-label="Ajuda · Estilo das linhas" data-gsec-tip="Nome, visibilidade, cor, espessura e traçado atualizam a seção e o PNG imediatamente. Não alteram as camadas de origem. Use “Salvar no projeto” para guardar estas opções na seção e depois salve o arquivo do projeto."><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.3"/></svg></button></div><div id="gsecStyleList"></div></div><canvas id="gsecCanvas" width="1100" height="420"></canvas><div class="hout" id="gsecOut">Nenhuma seção gerada.</div><div class="gsec-actions" id="gsecActions" hidden><button type="button" class="gsec-panel-btn " id="gsecSave" aria-label="Salvar a seção no projeto" data-gsec-tip="Salvar a seção no projeto"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M4 3h13l4 4v14H4z" fill="#bdd4df"/><path d="M7 3v6h9V3M7 21v-8h11v8"/></svg></button><button type="button" class="gsec-panel-btn " id="gsecPNG" aria-label="Exportar perfil em PNG" data-gsec-tip="Exportar perfil em PNG"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5" fill="#edb666"/><path d="m4 18 6-6 4 4 3-4 4 5" fill="#bed4c3"/></svg></button><button type="button" class="gsec-panel-btn " id="gsecFieldCSV" aria-label="Exportar fontes e confiança em CSV" data-gsec-tip="Exportar fontes e confiança em CSV"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 9h18M3 14h18M9 9v11m6-11v11"/></svg></button></div>'+
    '</div></div>';}
  function ensurePanel(){
    let sec=document.getElementById(PANEL_ID);if(sec)return sec;
    const host=document.getElementById('sideGeo');if(!host)return null;
    host.insertAdjacentHTML('afterbegin',panelHTML());sec=document.getElementById(PANEL_ID);bindPanel(sec);return sec;
  }
  function bindPanel(sec){
    const on=(id,evt,fn)=>{const e=document.getElementById(id);if(e)e.addEventListener(evt,fn);};
    on('gsecDraw','click',beginDraw);on('gsecFinish','click',finishDraw);on('gsecClear','click',clearLine);on('gsecUseLine','click',pickAxisLayer);on('gsecGenerate','click',generateAndShow);on('gsecSave','click',saveCurrent);on('gsecPNG','click',exportPNG);on('gsecFieldCSV','click',exportFieldCSV);
    const useButton=document.getElementById('gsecUseLine');
    new MutationObserver(()=>{
      if(useButton.getAttribute('aria-expanded')!=='true')axisPickerOwner=null;
      syncAxisMode();
    }).observe(useButton,{attributes:true,attributeFilter:['aria-expanded']});
    on('gsecLineLayer','change',e=>{
      if(!e.target.value)return;
      if(axisPickerOwner===S.geology)useExistingLine();
      else axisSession().pending=e.target.value;
    });
    on('gsecSaved','change',e=>loadSaved(e.target.value));on('gsecNew','click',()=>loadSaved(''));
    on('gsecProjects','change',e=>{recordSourceChoice(e);readForm();invalidateResult();});
    on('gsecLayers','change',e=>{
      recordSourceChoice(e);
      const q=readForm(),id=e.target.dataset.layer;
      if(id&&isCampaign(S.layers.find(layer=>String(layer.id)===id))){
        const excluded=new Set(q.excludedCampaigns);
        if(e.target.checked)excluded.delete(id);else excluded.add(id);
        q.excludedCampaigns=Array.from(excluded);
      }
      invalidateResult();
    });
    on('gsecMeshes','change',e=>{recordSourceChoice(e);readForm();invalidateResult();});
    on('gsecRaster','change',e=>{if(e.target.value)sourceChecked(state(),'R:'+e.target.value,true);readForm().terrainChoiceSet=true;renderSources();invalidateResult();});
    on('gsecRasterProfiles','change',e=>{recordSourceChoice(e);readForm();invalidateResult();});
    on('gsecStyleList','input',editLineStyle);on('gsecStyleList','change',editLineStyle);
    on('gsecImportMeshes','click',()=>{if(api.meshes&&typeof api.meshes.open==='function')api.meshes.open();else notify('Importador de malhas indisponível.');});
    // Atualize durante a edição, não apenas no blur: esconder o resultado
    // antigo durante o clique em Gerar deslocava o botão antes do mouseup.
    ['gsecCorridor','gsecStep','gsecName','gsecFieldRadius','gsecFieldDepth','gsecGeologyBase'].forEach(id=>on(id,'input',()=>{readForm();invalidateResult();}));
    ['gsecUseField','gsecSnap'].forEach(id=>on(id,'change',()=>{readForm();invalidateResult();}));
    bindPanelHints(sec);
    if(sec){const h=sec.querySelector('h2');if(h)h.addEventListener('click',e=>{if(e.target.closest('button,input,select'))return;sec.classList.toggle('collapsed');});}
  }
  function refresh(){
    if(!state().result)invalidateResult();
    const sec=ensurePanel();if(!sec)return;bindMap();renderSources();renderLayerChoices();renderSaved();syncForm();redrawPreview();
  }
  function openSection(button,afterOpen){
    const sec=ensurePanel();if(!sec){notify('Painel de Geologia indisponível');return;}
    try{switchView('geo');}catch(e){}
    setTimeout(()=>{
      refresh();sec.classList.remove('collapsed');
      // Importador e reabertura também chamam esta API sem um ícone. O dock
      // técnico pode estar oculto: abrir só por scrollIntoView não o revela.
      const anchor=button||[...document.querySelectorAll('#ribbon .rbtn')].find(b=>b.textContent.includes('Seção Geológica'))||document.getElementById('ribbon');
      if(anchor&&typeof ribbonOpen==='function')ribbonOpen(sec,anchor,'Seções geológicas');
      else sec.scrollIntoView({block:'start',behavior:'smooth'});
      if(typeof afterOpen==='function')afterOpen();
    },0);
  }
  function snapshot(){
    const q=state();return {version:2,activeId:q.id||null,section:{name:q.name,rasterId:q.rasterId,corridor:q.corridor,ve:q.ve,step:q.step,layerIds:q.layerIds.slice(),layerSelectionSet:!!q.layerSelectionSet,excludedCampaigns:q.excludedCampaigns.slice(),excludedSources:q.excludedSources.slice(),roles:{...q.roles},
      ...(q.projectSources.length?{projectSources:q.projectSources.slice()}:{}),
      ...(q.meshIds.length?{meshIds:q.meshIds.slice()}:{}),
      ...(q.rasterProfiles.length?{rasterProfiles:copy(q.rasterProfiles)}:{}),
      ...(Object.keys(q.lineStyles).length?{lineStyles:copy(q.lineStyles)}:{}),
      ...(q.terrainChoiceSet&&q.rasterId==null?{terrainChoiceSet:true}:{}),
      ...(q.geologyBase!=null?{geologyBase:q.geologyBase}:{}),
      snap:!!q.snap,useField:!!q.useField,fieldRadius:q.fieldRadius,fieldDepth:q.fieldDepth}};
  }
  function restore(data){
    if(!data||!data.section)return false;const q=state(),d=data.section;q.id=data.activeId||null;q.name=d.name||'A–B';q.rasterId=d.rasterId??null;q.corridor=Math.max(0,finite(d.corridor)??100);q.ve=1;q.step=+d.step||null;q.layerIds=Array.isArray(d.layerIds)?d.layerIds.map(String):[];q.roles=d.roles&&typeof d.roles==='object'?{...d.roles}:{};
    q.excludedSources=sourceList(d.excludedSources);
    q.excludedCampaigns=Array.isArray(d.excludedCampaigns)?d.excludedCampaigns.map(String):[];
    q.layerSelectionSet=d.layerSelectionSet==null?Array.isArray(d.layerIds):!!d.layerSelectionSet;
    q.projectSources=Array.isArray(d.projectSources)?d.projectSources.map(String):[];
    q.meshIds=Array.isArray(d.meshIds)?d.meshIds.map(String):[];
    q.rasterProfiles=rasterEntries(d.rasterProfiles);q.lineStyles=styleMap(d.lineStyles);q.terrainChoiceSet=d.terrainChoiceSet==null?d.rasterId!=null:!!d.terrainChoiceSet;
    q.geologyBase=d.geologyBase==null||d.geologyBase===''?null:projectZ(d.geologyBase);
    q.snap=!!d.snap;q.useField=d.useField==null?true:!!d.useField;q.fieldRadius=Math.max(1,+d.fieldRadius||300);q.fieldDepth=Math.max(1,+d.fieldDepth||150);
    const saved=q.id&&savedSections().find(x=>x.id===String(q.id));q.line=saved?(featureParts(saved.L,saved.feature)[0]||null):null;q.lineWgs=q.line?wgsFromLine(q.line):[];
    invalidateResult();if(document.getElementById(PANEL_ID))refresh();return true;
  }
  const viewEl=id=>document.getElementById(id);
  let viewerOwner=null, temporaryPlot=null, pendingView=0, lastDisplay=null;

  // Interpretação vetorial da seção, registrada em metros de estaca e de cota.
  // Cada seção fornece topo e base em estacas homólogas. As bordas da malha
  // seguem as quebras dos contornos e as mudanças de direção do eixo.
  function loftSectionBody(entries){
    if(entries.length<2)throw Error('Escolha contornos em pelo menos duas seções.');
    if(!metricSectionCRS())throw Error('Escolha um CRS projetado em metros.');
    const failFold=()=>{throw Error('Os contornos se cruzam em planta ou as seções estão fora de ordem. Confira os eixos e as correlações.');};
    const slices=entries.map(({section,shape})=>{
      const axis=featureParts(section.L,section.feature)[0]||[],met=lineMetrics(axis),pts=shape.points;
      if(axis.length<2||!Array.isArray(pts)||pts.length<3||pts.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)))throw Error('Eixo ou contorno inválido em '+section.name+'.');
      const stations=pts.map(p=>p[0]),min=Math.min(...stations),max=Math.max(...stations),width=max-min;
      if(width<1e-6||min<-.001||max>met.total+.001)throw Error('Contorno fora do eixo em '+section.name+'.');
      const a=pointAt(axis,met,min),b=pointAt(axis,met,max),chord=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if(chord<.001)failFold();
      return {axis,met,pts,min,max,width,a,b,dir:[(b[0]-a[0])/chord,(b[1]-a[1])/chord],name:section.name,sectionId:section.id,shapeId:shape.id};
    });
    const ref=slices[0].dir;
    const fractions=[0,1];
    for(const s of slices){
      const dot=s.dir[0]*ref[0]+s.dir[1]*ref[1];
      if(Math.abs(dot)<.5)throw Error('Selecione seções transversais com direções compatíveis.');
      s.reverse=dot<0;
      s.offset=(ref[0]*(s.a[1]+s.b[1])-ref[1]*(s.a[0]+s.b[0]))/2;
      for(const x of [...s.pts.map(p=>p[0]),...s.met.cum]){
        if(x<=s.min||x>=s.max)continue;
        const u=(x-s.min)/s.width;fractions.push(s.reverse?1-u:u);
      }
    }
    slices.sort((a,b)=>a.offset-b.offset);
    fractions.sort((a,b)=>a-b);
    const us=fractions.filter((u,i)=>i===0||u-fractions[i-1]>1e-10);
    if(us.length*slices.length>100000)throw Error('Divida o corpo em trechos menores para gerar a malha.');
    function column(s,u){
      const st=s.reverse?s.max-u*s.width:s.min+u*s.width,z=[],eps=1e-7;
      for(let i=0;i<s.pts.length;i++){
        const a=s.pts[i],b=s.pts[(i+1)%s.pts.length];
        if(Math.abs(b[0]-a[0])<eps){
          if(Math.abs(st-a[0])<=eps){
            if(u>1e-9&&u<1-1e-9&&Math.abs(b[1]-a[1])>eps)throw Error(s.name+' tem uma borda vertical interna. Separe os ramos em contornos distintos.');
            z.push(a[1],b[1]);
          }
          continue;
        }
        const t=(st-a[0])/(b[0]-a[0]);if(t>=-1e-8&&t<=1+1e-8)z.push(a[1]+clamp(t,0,1)*(b[1]-a[1]));
      }
      z.sort((a,b)=>a-b);
      const levels=z.filter((v,i)=>!i||v-z[i-1]>1e-6);
      if(!levels.length||levels.length>2||(levels.length===1&&u>1e-9&&u<1-1e-9))throw Error(s.name+' tem mais de um intervalo ou uma interrupção na mesma estaca. Separe os contornos.');
      return {xy:pointAt(s.axis,s.met,st),lo:levels[0],hi:levels.at(-1)};
    }
    const vertices=[],faces=[],grid=slices.map(s=>{
      for(let i=1;i<us.length;i++)column(s,(us[i-1]+us[i])/2);
      return us.map(u=>{
        const c=column(s,u);c.bottom=vertices.push([...c.xy,c.lo])-1;
        c.top=c.hi===c.lo?c.bottom:vertices.push([...c.xy,c.hi])-1;return c;
      });
    });
    const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const quad=(a,b,c,d)=>{if(a!==b&&b!==c&&c!==a)faces.push([a,b,c]);if(a!==c&&c!==d&&d!==a)faces.push([a,c,d]);};
    const end=grid.length-1,last=us.length-1;
    for(let j=0;j<end;j++){
      for(let i=0;i<last;i++){
        const a=grid[j][i],b=grid[j][i+1],c=grid[j+1][i+1],d=grid[j+1][i];
        if(turn(a.xy,b.xy,c.xy)<=1e-8||turn(a.xy,c.xy,d.xy)<=1e-8)failFold();
        quad(a.top,b.top,c.top,d.top);quad(a.bottom,d.bottom,c.bottom,b.bottom);
      }
      const a=grid[j][0],b=grid[j+1][0],c=grid[j][last],d=grid[j+1][last];
      quad(b.bottom,a.bottom,a.top,b.top);quad(c.bottom,d.bottom,d.top,c.top);
    }
    for(let i=0;i<last;i++){
      const a=grid[0][i],b=grid[0][i+1],c=grid[end][i],d=grid[end][i+1];
      quad(a.bottom,b.bottom,b.top,a.top);quad(d.bottom,c.bottom,c.top,d.top);
    }
    // Triângulos orientados e contorno externo simples impedem sobreposição das faixas em planta.
    const rim=[...grid[0],...grid.slice(1).map(row=>row[last]),...grid[end].slice(0,-1).reverse(),...grid.slice(1,-1).reverse().map(row=>row[0])].map(c=>c.xy);
    const on=(a,b,p)=>Math.abs(turn(a,b,p))<1e-8&&p.every((x,k)=>x>=Math.min(a[k],b[k])-1e-8&&x<=Math.max(a[k],b[k])+1e-8);
    for(let i=0;i<rim.length;i++)for(let j=i+2;j<rim.length;j++){
      if(i===0&&j===rim.length-1)continue;
      const a=rim[i],b=rim[(i+1)%rim.length],c=rim[j],d=rim[(j+1)%rim.length];
      if(segmentIntersection(a,b,c,d)||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b))failFold();
    }
    const mesh={vertices,faces,source:{sections:slices.map(s=>({sectionId:s.sectionId,contourId:s.shapeId})),method:'linear-between-sections'}};
    const topology=GeoMineMeshSections.analyze(mesh);
    if(!topology.closedSolid||topology.inconsistentWindingEdges)throw Error('Os contornos não formam um sólido fechado. Confira as extremidades.');
    mesh.topology=topology;return mesh;
  }

  function focusHoles(result){
    return result.holes.map(h=>{
      let lo=Infinity,hi=-Infinity,bottom=Infinity,top=-Infinity;
      for(const p of h.trace){
        if(!Number.isFinite(p.station)||!Number.isFinite(p.z))continue;
        lo=Math.min(lo,p.station);hi=Math.max(hi,p.station);bottom=Math.min(bottom,p.z);top=Math.max(top,p.z);
      }
      return {label:h.label,lo,hi,bottom,top};
    }).filter(h=>Number.isFinite(h.lo));
  }

  // A janela opera em pixels do perfil de referência. Estaca e cota continuam
  // sendo as coordenadas do desenho, inclusive depois de mover ou ampliar.
  const sectionCamera=(()=>{
    const el=id=>document.getElementById(id);
    let key,frame,resolveResult,result,holes=[],pending=0,panMode=false,owner=null;
    let k=1,ox=0,oy=0,panId=null,pinch=null,panStart=null,lastTap=null,nativeGesture=null;
    let detailTimer=0,displayVersion=0,pose=0,loading=null;
    const cameras=new Map();
    const contacts=new Map(),swallowed=new Set();
    const paper=()=>el('gsecPaper');
    function position(e){
      const r=paper().getBoundingClientRect();
      return [(e.clientX-r.left)*frame.width/r.width,(e.clientY-r.top)*frame.height/r.height];
    }
    function inverse(x,y){
      return [frame.left+ox+(x-frame.left)/k,frame.top+oy+(y-frame.top)/k];
    }
    function update(){
      // Na Cava a mão desloca a vista também no enquadramento inicial.
      // Preserve pelo menos uma faixa do perfil acessível na janela.
      ox=clamp(ox,-.95*frame.plotW/k,frame.plotW*(1-.05/k));
      oy=clamp(oy,-.95*frame.plotH/k,frame.plotH*(1-.05/k));
      paper().dataset.zoom=String(k);
      el('gsecZoomOut').disabled=k<=.125;el('gsecZoomIn').disabled=k>=48;
      pose++;clearTimeout(detailTimer);
      if(!pending)pending=requestAnimationFrame(()=>{
        pending=0;paint(false);sectionSketch.paint();
        if(frame&&(k!==1||ox||oy)&&(result||resolveResult)){
          detailTimer=setTimeout(refine,160);
        }
      });
    }
    function move(from,to,factor){
      const orig=inverse(...from);k=clamp(k*factor,.125,48);
      ox=orig[0]-frame.left-(to[0]-frame.left)/k;oy=orig[1]-frame.top-(to[1]-frame.top)/k;
      update();
    }
    function center(){return [frame.left+frame.plotW/2,frame.top+frame.plotH/2];}
    function fit(){if(frame){k=1;ox=oy=0;update();}}
    function fillPick(){
      const pick=el('gsecHolePick');pick.replaceChildren(new Option('Escolha um furo',''));
      holes.forEach((h,i)=>pick.add(new Option(h.label,String(i))));
    }
    async function load(){
      if(resolveResult&&!loading){
        const fn=resolveResult,version=displayVersion;
        const current=()=>version===displayVersion&&S._view==='sections';
        resolveResult=null;
        const task=(async()=>{
          // O PNG já responde aos gestos. Aguarde uma pausa antes de recuperar a fonte vetorial.
          while(current()){
            const lastPose=pose;
            await new Promise(resolve=>{
              if(typeof window.requestIdleCallback==='function')window.requestIdleCallback(resolve,{timeout:1000});
              else requestAnimationFrame(()=>setTimeout(resolve,32));
            });
            if(!current())return null;
            if(pose===lastPose&&panId===null&&!contacts.size&&!nativeGesture&&!sectionSketch.dragging())return fn(current);
            await new Promise(resolve=>setTimeout(resolve,160));
          }
          return null;
        })().then(value=>{
          if(current()){
            result=value;
            if(result&&!holes.length){holes=focusHoles(result);fillPick();}
          }
        }).catch(()=>{}).finally(()=>{if(loading===task)loading=null;});
        loading=task;
      }
      if(loading)await loading;
    }
    function focus(h){
      if(!h||!frame?.scale)return;
      const f=frame,s=f.scale;
      k=clamp(Math.min(f.plotW/Math.max(1,(h.hi-h.lo)*s),f.plotH/Math.max(1,(h.top-h.bottom)*s))*.74,1,48);
      ox=f.originX-f.left+(h.lo+h.hi)*s/2-f.plotW/(2*k);
      oy=(f.zMax-(h.top+h.bottom)/2)*s-f.plotH/(2*k);update();
    }
    // Mostra imediatamente o perfil existente. Só redesenha os vetores quando o gesto termina.
    async function refine(){
      if(S._view!=='sections'||!frame||k===1&&!ox&&!oy)return;
      if(panId!==null||contacts.size||nativeGesture||sectionSketch.dragging()){
        detailTimer=setTimeout(refine,160);return;
      }
      const revision=pose;await load();
      if(result&&revision===pose&&S._view==='sections')paint(true);
    }
    function paint(detail){
      const cv=el('gsecZoomCanvas');cv.hidden=!frame||(k===1&&ox===0&&oy===0);if(cv.hidden)return;
      const density=clamp((paper().clientWidth||frame.width)*(window.devicePixelRatio||1)/frame.width,1,2);
      if(detail&&result){drawSection(result,cv,{k,ox,oy,density});return;}
      const image=el('gsecViewImage'),base=image.hidden?el('gsecViewCanvas'):image;
      if(base===image&&!image.naturalWidth)return;
      const f=frame,wPx=Math.round(f.width*density),hPx=Math.round(f.height*density);
      if(cv.width!==wPx)cv.width=wPx;if(cv.height!==hPx)cv.height=hPx;
      const ctx=cv.getContext('2d');ctx.setTransform(wPx/f.width,0,0,hPx/f.height,0,0);
      ctx.drawImage(base,0,0,f.width,f.height);
      ctx.fillStyle='white';ctx.fillRect(f.left,f.top,f.plotW,f.plotH);
      const x=Math.max(0,ox),y=Math.max(0,oy),w=Math.min(f.plotW,ox+f.plotW/k)-x,h=Math.min(f.plotH,oy+f.plotH/k)-y;
      if(w>0&&h>0)ctx.drawImage(base,f.left+x,f.top+y,w,h,f.left+(x-ox)*k,f.top+(y-oy)*k,w*k,h*k);
      ctx.strokeStyle='#17293b';ctx.strokeRect(f.left,f.top,f.plotW,f.plotH);
      if(!f.scale)return;
      // Um projeto salvo somente com o PNG também pode ser navegado.
      ctx.fillStyle='white';ctx.fillRect(0,f.top-6,f.left-1,f.plotH+12);ctx.fillRect(0,f.top+f.plotH+1,f.width,46);
      ctx.font='12px Signika,Arial,sans-serif';ctx.fillStyle='#52677a';
      const format=(n,step)=>n.toLocaleString('pt-BR',{maximumFractionDigits:step<1?2:0});
      const step=span=>{const base=10**Math.floor(Math.log10(span/6));return [1,2,5,10].map(v=>v*base).find(v=>span/v<=8);};
      const sz=f.plotH/(k*f.scale),zTop=f.zMax-oy/f.scale,zStep=step(sz);
      const sx=f.plotW/(k*f.scale),first=(f.left+ox-f.originX)/f.scale,xStep=step(sx);
      for(let z=Math.ceil((zTop-sz)/zStep)*zStep;z<=zTop;z+=zStep)
        ctx.fillText(format(z,zStep)+' m',8,f.top+(zTop-z)*f.scale*k+4);
      for(let x=Math.ceil(Math.max(0,first)/xStep)*xStep;x<=Math.min(f.length,first+sx)+1e-8;x+=xStep)
        ctx.fillText(format(x,xStep)+' m',f.left+(x-first)*f.scale*k-12,f.top+f.plotH+21);
    }
    function setHand(on){
      panMode=!!on;
      el('gsecHand').setAttribute('aria-pressed',String(panMode));
      el('gsecPan').setAttribute('aria-pressed',String(panMode||!sectionSketch.drawing()));
      paper().classList.toggle('hand',panMode);
    }
    function closeHoles(){el('gsecHoleMenu').hidden=true;el('gsecHoleFocus').setAttribute('aria-expanded','false');}
    function display(id,mapping,ready,lazy,bounds,hasHoles){
      displayVersion++;pose++;loading=null;clearTimeout(detailTimer);
      const changed=owner!==S.geology||key!==id;
      if(changed){
        if(owner!==S.geology)cameras.clear();
        else if(typeof key==='string'&&frame){
          if(k===1&&!ox&&!oy)cameras.delete(key);
          else cameras.set(key,{k,x:(ox+frame.plotW/(2*k))/frame.plotW,y:(oy+frame.plotH/(2*k))/frame.plotH});
        }
        k=1;ox=oy=0;contacts.clear();swallowed.clear();
        pinch=panStart=panId=lastTap=nativeGesture=null;panMode=false;
        paper().classList.remove('gsec-moving');closeHoles();
      }
      let previous=changed?cameras.get(id):null;
      owner=S.geology;key=id;frame=mapping||null;resolveResult=lazy;result=ready;holes=bounds||[];
      fillPick();
      const fallback=()=>{
        const img=el('gsecViewImage');
        if(!frame&&id!=null&&img.naturalWidth&&!img.hidden)frame={width:img.naturalWidth,height:img.naturalHeight,left:0,top:0,plotW:img.naturalWidth,plotH:img.naturalHeight};
        for(const id of ['gsecZoomIn','gsecZoomOut','gsecFit','gsecPan','gsecHand'])el(id).disabled=!frame;
        el('gsecHoleFocus').disabled=!frame?.scale||!hasHoles;
        el('gsecFloat').hidden=key==null;
        if(frame){
          if(previous){
            k=previous.k;ox=(previous.x-.5/k)*frame.plotW;oy=(previous.y-.5/k)*frame.plotH;previous=null;
          }
          update();
        }else el('gsecZoomCanvas').hidden=true;
        setHand(panMode);
      };
      el('gsecViewImage').onload=fallback;fallback();
    }
    function bind(){
      const host=paper(),on=(name,fn)=>host.addEventListener(name,fn,{capture:true,passive:false});
      const stop=e=>{e.preventDefault();e.stopImmediatePropagation();};
      const capture=e=>{try{host.setPointerCapture(e.pointerId);}catch(_){}};
      const pair=()=>{const [a,b]=contacts.values();return {mid:[(a[0]+b[0])/2,(a[1]+b[1])/2],gap:Math.hypot(b[0]-a[0],b[1]-a[1])};};
      on('wheel',e=>{
        if(!frame||panId!==null||pinch||sectionSketch.dragging()||!Number.isFinite(e.deltaY)||!e.deltaY)return;
        stop(e);if(nativeGesture)return;
        const p=position(e),delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?host.clientHeight:1);
        move(p,p,Math.exp(-clamp(delta,-600,600)*(e.ctrlKey?.01:Math.log(1.15)/100)));
      });
      // Safari também envia gestos de trackpad sem dois PointerEvents de toque.
      on('gesturestart',e=>{
        if(!frame)return;stop(e);
        if(!contacts.size&&!sectionSketch.dragging()&&panId===null)
          nativeGesture={anchor:Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)?position(e):center(),scale:1};
      });
      on('gesturechange',e=>{
        if(!frame)return;stop(e);
        if(!nativeGesture||!Number.isFinite(e.scale)||e.scale<=0)return;
        const p=Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)?position(e):nativeGesture.anchor;
        move(nativeGesture.anchor,p,e.scale/nativeGesture.scale);nativeGesture={anchor:p,scale:e.scale};
      });
      on('gestureend',e=>{if(frame)stop(e);nativeGesture=null;});
      on('pointerdown',e=>{
        if(!frame)return;
        const p=position(e);
        if(e.pointerType==='touch'){
          contacts.set(e.pointerId,p);
          if(contacts.size>=2){
            sectionSketch.abortPointer();panId=null;panStart=null;lastTap=null;nativeGesture=null;
            for(const id of contacts.keys()){swallowed.add(id);try{host.setPointerCapture(id);}catch(_){}}
            pinch=pair();stop(e);return;
          }
        }
        if(e.button===1||(e.button===0&&(panMode||!sectionSketch.drawing()))){
          host.focus({preventScroll:true});panId=e.pointerId;panStart={p,client:[e.clientX,e.clientY],moved:false};
          host.classList.add('gsec-moving');capture(e);stop(e);
        }
      });
      on('pointermove',e=>{
        if(!frame)return;
        const p=position(e);if(contacts.has(e.pointerId))contacts.set(e.pointerId,p);
        if(swallowed.has(e.pointerId)){
          if(pinch&&contacts.size>=2){const next=pair();move(pinch.mid,next.mid,pinch.gap>0?next.gap/pinch.gap:1);pinch=next;}
          stop(e);return;
        }
        if(e.pointerId===panId){move(panStart.p,p,1);panStart.p=p;panStart.moved||=Math.hypot(e.clientX-panStart.client[0],e.clientY-panStart.client[1])>6;stop(e);}
      });
      function end(e){
        contacts.delete(e.pointerId);
        if(swallowed.delete(e.pointerId)){pinch=contacts.size>=2?pair():null;host.classList.remove('gsec-moving');stop(e);return;}
        if(e.pointerId!==panId){
          if(e.pointerType==='touch'&&e.type==='pointerup'&&sectionSketch.drawing()){
            const now=performance.now();
            if(lastTap&&now-lastTap.t<325&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<14){
              lastTap=null;sectionSketch.abortPointer();sectionSketch.doubleAction();stop(e);
            }else lastTap={x:e.clientX,y:e.clientY,t:now};
          }
          return;
        }
        if(e.pointerType==='touch'&&e.type==='pointerup'&&!panStart.moved){
          const now=performance.now();
          if(lastTap&&now-lastTap.t<350&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<20){fit();lastTap=null;}
          else lastTap={x:e.clientX,y:e.clientY,t:now};
        }
        panStart=null;panId=null;host.classList.remove('gsec-moving');stop(e);
      }
      on('pointerup',end);on('pointercancel',end);
      on('lostpointercapture',e=>{if(e.target===host&&(panId===e.pointerId||contacts.has(e.pointerId)))end(e);});
      on('dblclick',e=>{if(!frame)return;stop(e);if(!panMode&&sectionSketch.drawing())sectionSketch.doubleAction();else fit();});
      el('gsecZoomIn').onclick=()=>move(center(),center(),1.5);
      el('gsecZoomOut').onclick=()=>move(center(),center(),1/1.5);
      el('gsecFit').onclick=fit;
      el('gsecPan').onclick=()=>{
        setHand(sectionSketch.drawing()&&!panMode);
        host.focus({preventScroll:true});
      };
      el('gsecHand').onclick=()=>setHand(!panMode);
      el('gsecHoleFocus').onclick=async()=>{
        if(!el('gsecHoleMenu').hidden){closeHoles();return;}
        if(!holes.length){
          const version=displayVersion;await load();
          if(version!==displayVersion||S._view!=='sections')return;
        }
        if(!holes.length){notify('Use a roda ou a pinça para ampliar o perfil salvo.');return;}
        fillPick();el('gsecHoleMenu').hidden=false;el('gsecHoleFocus').setAttribute('aria-expanded','true');el('gsecHolePick').focus();
      };
      el('gsecHolePick').onchange=e=>{if(e.target.value!=='')focus(holes[Number(e.target.value)]);closeHoles();host.focus({preventScroll:true});};
      document.addEventListener('keydown',e=>{
        if(S._view!=='sections'||!frame||e.isComposing||e.altKey||e.target.closest?.('input,select,textarea,[contenteditable=true],[role=dialog],#ribbonPop'))return;
        let action=null;
        if(sectionSketch.drawing()){
          if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z')action=e.shiftKey?'gsecRedoPt':'gsecUndoPt';
          else if(e.key==='Escape')action='gsecCancelShape';
          else if(e.key==='Enter'&&!e.target.closest?.('button'))action='gsecCommitShape';
        }
        if(!e.ctrlKey&&!e.metaKey&&!action&&!e.target.closest?.('[role=tablist]')){
          if(e.key==='+'||e.key==='=')action='gsecZoomIn';else if(e.key==='-')action='gsecZoomOut';else if(e.key==='Home')action='gsecFit';
        }
        if(action){stop(e);el(action).click();}
      },true);
    }
    return {bind,display,inverse,setHand,get active(){return {k,ox,oy};}};
  })();

  const sectionSketch=(()=>{
    const el=id=>document.getElementById(id);
    let owner=null,item=null,frame=null,drafts=new Map(),selected='',vertex=-1,drag=null,expanded=false;
    const draft=()=>item&&drafts.get(item.id);
    const shapes=()=>Array.isArray(item?.feature.geologicalSketch)?item.feature.geologicalSketch:[];
    const editable=()=>item&&frame&&!item.L.locked&&canEditLayer(item.L,false);
    const px=p=>[frame.originX+p[0]*frame.scale,frame.top+(frame.zMax-p[1])*frame.scale];
    const hint=text=>{el('gsecSketchHint').textContent=text;};
    let sourceUnits=[],closeLithology=null;
    function syncLithology(){
      const button=el('gsecSketchUnit'),unit=draft()?.unit||'';
      button.value=unit;
      button.querySelector('span').textContent=unit||'Escolher litologia';
      button.setAttribute('aria-label',unit?'Litologia: '+unit:'Escolher litologia');
    }
    function openLithology(afterChoice=null,keyboard=false){
      const target=draft(),project=S.geology;
      if(!target||!editable()||closeLithology)return;
      const button=el('gsecSketchUnit'),dialog=document.createElement('dialog');
      dialog.id='gsecLithDialog';dialog.className='modal-bg on';
      dialog.setAttribute('role','dialog');dialog.setAttribute('aria-labelledby','gsecLithTitle');
      dialog.innerHTML='<div class="modal"><div class="modal-h"><b id="gsecLithTitle">Escolher litologia</b><span style="flex:1"></span><button type="button" class="tbtn" aria-label="Fechar">✕</button></div>'+
        '<div class="modal-b"><label class="field" for="gsecLithSearch">Buscar ou digitar um nome</label><input type="text" id="gsecLithSearch" maxlength="100" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done">'+
        '<div id="gsecLithChoices" role="group" aria-label="Litologias da seção"></div><p class="hint" id="gsecLithEmpty">Digite o nome da litologia ou do contato.</p></div></div>';
      const search=dialog.querySelector('input'),list=dialog.querySelector('[role=group]'),exit=dialog.querySelector('button');
      const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLocaleLowerCase('pt-BR');
      const names=[...new Set([...sourceUnits,...shapes().map(s=>s.unit),target.unit].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR',{numeric:true}));
      function dismiss(){
        window.removeEventListener('keydown',escape,true);
        closeLithology=null;dialog.close();dialog.remove();button.setAttribute('aria-expanded','false');
        if(button.isConnected&&button.getClientRects().length)button.focus({preventScroll:true});
      }
      function choose(value){
        const valid=S.geology===project&&draft()===target&&editable()&&S._view==='sections';
        dismiss();if(!valid)return;
        target.unit=value;syncLithology();paint();if(afterChoice)afterChoice();
      }
      function row(value,isNew){
        const opt=document.createElement('button');opt.type='button';opt.className='gm-open-source';
        const swatch=document.createElement('i'),name=document.createElement('b'),mark=document.createElement('span');
        swatch.className='gsec-unit-color';swatch.style.backgroundColor=lithologyColor(value);
        name.textContent=isNew?'Usar “'+value+'”':value;
        mark.setAttribute('aria-hidden','true');mark.textContent=isNew?'+':value===target.unit?'✓':'›';mark.className='gm-open-arrow';
        if(!isNew)opt.setAttribute('aria-pressed',String(value===target.unit));
        opt.append(swatch,name,mark);opt.onclick=()=>choose(value);return opt;
      }
      function filter(){
        const text=search.value.trim(),key=fold(text),frag=document.createDocumentFragment();
        for(const name of names)if(fold(name).includes(key))frag.append(row(name,false));
        if(text&&!names.some(n=>n.toLocaleLowerCase('pt-BR')===text.toLocaleLowerCase('pt-BR')))frag.append(row(text,true));
        dialog.querySelector('#gsecLithEmpty').hidden=!!frag.childElementCount;
        list.replaceChildren(frag);list.scrollTop=0;
      }
      function escape(e){
        if(e.key==='Escape'&&!e.isComposing){e.preventDefault();e.stopImmediatePropagation();dismiss();}
      }
      exit.onclick=dismiss;dialog.oncancel=e=>{e.preventDefault();dismiss();};
      dialog.onclick=e=>{if(e.target===dialog)dismiss();};
      search.oninput=filter;
      dialog.addEventListener('keydown',e=>{
        if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
        const buttons=Array.from(list.children),i=buttons.indexOf(e.target);
        if(e.key==='Enter'&&e.target===search){
          e.preventDefault();(buttons.find(b=>b.firstElementChild.nextElementSibling.textContent.toLocaleLowerCase('pt-BR')===search.value.trim().toLocaleLowerCase('pt-BR'))||buttons[0])?.click();
        }else if(['ArrowDown','ArrowUp'].includes(e.key)&&buttons.length){
          e.preventDefault();buttons[i<0?(e.key==='ArrowDown'?0:buttons.length-1):clamp(i+(e.key==='ArrowDown'?1:-1),0,buttons.length-1)].focus();
        }
      });
      filter();closeLithology=dismiss;
      (keyboard?search:exit).autofocus=true;
      document.body.append(dialog);button.setAttribute('aria-expanded','true');dialog.showModal();
      (keyboard?search:exit).focus({preventScroll:true});window.addEventListener('keydown',escape,true);
    }
    function renderPaths(ctx,editing,view=null){
      const d=editing&&draft();
      ctx.save();ctx.beginPath();ctx.rect(frame.left,frame.top,frame.plotW,frame.plotH);ctx.clip();
      const scale=view?.k||1;
      if(view&&(scale!==1||view.ox||view.oy)){ctx.translate(frame.left,frame.top);ctx.scale(scale,scale);ctx.translate(-frame.left-view.ox,-frame.top-view.oy);}
      for(const s of [...shapes().filter(s=>!d||s.id!==d.id),...(d?[d]:[])]){
        if(!Array.isArray(s.points)||!s.points.length)continue;
        const pts=s.points.map(px),color=lithologyColor(s.unit);
        ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineJoin='round';ctx.lineWidth=2.5/scale;
        ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));
        if((s.kind==='body'||s.closed)&&pts.length>=3)ctx.closePath();
        if(s.kind==='body'&&pts.length>=3){ctx.globalAlpha=.23;ctx.fill();ctx.globalAlpha=1;}
        ctx.stroke();
        if(s===d){
          pts.forEach((p,i)=>{ctx.beginPath();ctx.arc(...p,(!d.edit&&i===0?6:i===vertex?5.5:4.5)/scale,0,Math.PI*2);
            ctx.fillStyle=i===vertex||(!d.edit&&i===0)?'#ffae27':'white';ctx.fill();ctx.stroke();});
        }
      }
      ctx.restore();
    }
    function paint(){
      const overlay=el('gsecSketchCanvas');
      if(!frame){overlay.hidden=true;return;}
      const d=draft();
      overlay.hidden=!shapes().length&&!d;
      overlay.classList.toggle('drawing',!!(expanded&&d&&editable()));
      if(overlay.width!==frame.width||overlay.height!==frame.height){overlay.width=frame.width;overlay.height=frame.height;}
      const ctx=overlay.getContext('2d');ctx.clearRect(0,0,overlay.width,overlay.height);renderPaths(ctx,expanded,sectionCamera.active);
    }
    function controls(message){
      const d=draft(),pick=el('gsecShapePick'),current=shapes(),can=!!editable();
      el('gsecDrawBar').hidden=!expanded;el('gsecInterpret').disabled=!item;
      el('gsecInterpret').setAttribute('aria-expanded',String(expanded));
      if(!current.some(s=>s.id===selected))selected=current[0]?.id||'';
      const opts=current.map((s,i)=>new Option((s.kind==='body'?'Contorno':'Contato')+' · '+s.unit+' ('+(i+1)+')',s.id));
      pick.replaceChildren(...(opts.length?opts:[new Option('Nenhum desenho','')]));pick.value=selected;
      pick.disabled=!!d||!opts.length;
      for(const id of ['gsecAddBody','gsecAddContact'])el(id).disabled=!can||!!d;
      for(const id of ['gsecModifyShape','gsecDeleteShape'])el(id).disabled=!can||!!d||!selected;
      el('gsecDraftTools').hidden=!d;
      el('gsecSuggestShape').disabled=!d||d.kind!=='body'||d.edit;
      el('gsecUndoPt').disabled=!d?.history.length;el('gsecRedoPt').disabled=!d?.redo.length;
      el('gsecCommitShape').disabled=!d;el('gsecCancelShape').disabled=!d;el('gsecRemovePt').disabled=!d||vertex<0;
      for(const [id,on] of [['gsecAddBody',d&&!d.edit&&d.kind==='body'],['gsecAddContact',d&&!d.edit&&d.kind==='contact'],['gsecModifyShape',d?.edit]]){
        el(id).setAttribute('aria-pressed',String(!!on));
      }
      el('gsecPan').setAttribute('aria-pressed',String(!d||!expanded||el('gsecHand').getAttribute('aria-pressed')==='true'));
      el('gsecBodyOpen').disabled=!!d||shapes().find(s=>s.id===selected)?.kind!=='body';
      if(d||!expanded)el('gsecBodyTools').hidden=true;
      if(d){
        syncLithology();
        el('gsecUndoPt').disabled=!d.history.length;el('gsecRemovePt').disabled=vertex<0;
        el('gsecCommitShape').disabled=!can||d.points.length<(d.kind==='body'?3:2);
      }
      hint(message??(!item?'':!frame?'Reabra a seção com as fontes para posicionar o desenho.':!can?'Camada da seção bloqueada para edição.':
        d?(d.edit?'Arraste um vértice ou toque no segmento para inserir um ponto.':'Marque os vértices. Toque no ponto inicial para fechar ou use Concluir.'):''));paint();
    }
    function display(section,mapping,names){
      if(owner!==S.geology||section?.id!==item?.id)closeLithology?.();
      if(owner!==S.geology){owner=S.geology;drafts=new Map();item=null;expanded=false;}
      if(section?.id!==item?.id){el('gsecBodyTools').hidden=true;selected='';vertex=-1;drag=null;expanded=!!(section&&drafts.has(section.id));}
      item=section;frame=mapping&&Number.isFinite(mapping.scale)&&mapping.scale>0?mapping:null;
      sourceUnits=names||[];
      controls();
    }
    function start(kind){
      if(!editable()||draft())return;
      const original=kind?null:shapes().find(s=>s.id===selected);
      if(!kind&&!original)return;
      expanded=true;sectionCamera.setHand(false);
      const d={id:original?.id||('cont-'+crypto.randomUUID()),kind:kind||original.kind,unit:original?.unit||'',
        points:original?original.points.map(p=>p.slice()):[],history:[],redo:[],edit:!!original,closed:!!original?.closed};
      drafts.set(item.id,d);vertex=-1;controls();
    }
    function remember(d){d.redo=[];d.history.push(d.points.map(p=>p.slice()));if(d.history.length>60)d.history.shift();}
    function validShape(d){
      const n=d.points.length,closed=d.kind==='body',count=closed?n:n-1;
      if(n<(closed?3:2))return false;
      const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
      const on=(a,b,p)=>Math.abs(cross(a,b,p))<1e-8&&p.every((v,i)=>v>=Math.min(a[i],b[i])-1e-8&&v<=Math.max(a[i],b[i])+1e-8);
      const pts=d.points;
      if(pts.some((p,i)=>!p.every(Number.isFinite)||pts.slice(i+1).some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<1e-6)))return false;
      if(!closed)return true;
      let area=0;
      for(let i=0;i<n;i++){
        const a=pts[i],b=pts[(i+1)%n],c=pts[(i+2)%n];area+=cross(pts[0],a,b);
        if(on(a,b,c)||on(b,c,a))return false;
        for(let j=i+2;j<count;j++){
          if(i===0&&j===n-1)continue;
          const u=pts[j],v=pts[(j+1)%n];
          if(segmentIntersection(a,b,u,v)||on(a,b,u)||on(a,b,v)||on(u,v,a)||on(u,v,b))return false;
        }
      }
      return Math.abs(area)>1e-8;
    }
    function store(list){
      const current=savedSections().find(x=>x.id===item?.id);
      if(!current||current.feature!==item.feature||!editable()){controls('A seção mudou. Reabra o perfil para editar.');return false;}
      const before=current.feature;
      const updated={...before,geologicalSketch:list};
      undoPush({t:'featpart',L:current.L,idx:current.index,before});
      current.L.features[current.index]=updated;item={...current,feature:updated};
      window.GeoMineSessionAutosave?.markDirty?.('Interpretação da seção geológica');
      refreshUI();return true;
    }
    function commit(closeContact=false){
      const d=draft();if(!d)return;
      const unit=d.unit.trim();
      if(!unit){hint('Escolha a litologia ou o nome do contato.');openLithology(()=>commit(closeContact));return;}
      if(!validShape(d)){hint('Confira os vértices. O contorno precisa ter área e lados sem cruzamento.');return;}
      const shape={id:d.id,kind:d.kind,unit,points:d.points.map(p=>p.slice()),...(d.kind==='contact'&&(d.closed||closeContact)&&d.points.length>=3?{closed:true}:{}),source:d.source||'manual',...(d.controlHoles?{controlHoles:d.controlHoles.slice()}:{})};
      const list=shapes().slice(),i=list.findIndex(s=>s.id===d.id);
      if(i<0)list.push(shape);else list[i]=shape;
      if(store(list)){drafts.delete(item.id);selected=shape.id;vertex=-1;controls('Desenho gravado na seção.');}
    }
    function pointer(e){
      const r=el('gsecSketchCanvas').getBoundingClientRect();
      const [x,y]=sectionCamera.inverse((e.clientX-r.left)*frame.width/r.width,(e.clientY-r.top)*frame.height/r.height);
      return {p:[(x-frame.originX)/frame.scale,frame.zMax-(y-frame.top)/frame.scale],
        radius:(e.pointerType==='touch'?14:8)*frame.width/(r.width*frame.scale*sectionCamera.active.k)};
    }
    function inside(p){return p[0]>=0&&p[0]<=frame.length&&p[1]>=frame.zMin&&p[1]<=frame.zMax;}
    function distance(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1]);}
    function suggest(){
      const d=draft();if(!d||d.kind!=='body'||!editable())return;
      const unit=d.unit.trim().toLocaleLowerCase('pt-BR');
      if(!unit){hint('Escolha a litologia para procurar nos intervalos dos furos.');return;}
      const r=calculateSection(savedConfig(item),hint);if(!r)return;
      const sorted=r.holes.slice().sort((a,b)=>a.trace[0].station-b.trace[0].station);
      const groups=[];let group=[],ambiguous=0;
      for(const h of sorted){
        const beds=[];
        for(const interval of h.intervals||[]){
          if(interval.lithology.trim().toLocaleLowerCase('pt-BR')!==unit)continue;
          const last=beds.at(-1);
          if(last&&Math.abs(last.to-interval.from)<1e-8)last.to=interval.to;
          else beds.push({from:interval.from,to:interval.to});
        }
        let top,bottom;
        if(beds.length===1){
          const b=beds[0],points=traceSliceByDepth(h.trace,b.from,b.to,h.depth);
          if(points.length>1&&!points.slice(1).some(p=>p.breakBefore)&&Math.abs(points[0].md-b.from)<1e-6&&Math.abs(points.at(-1).md-b.to)<1e-6){
            top=[points[0].station,points[0].z];bottom=[points.at(-1).station,points.at(-1).z];
          }
        }else if(beds.length>1)ambiguous++;
        if(top&&bottom)group.push({top,bottom,id:h.label});
        else{if(group.length>1)groups.push(group);group=[];}
      }
      if(group.length>1)groups.push(group);
      if(groups.length!==1){
        hint(groups.length>1?'Há grupos separados de furos. Desenhe um contorno para cada continuidade.':
          ambiguous?'A litologia se repete ou faltam contatos no corredor. Correlacione os intervalos manualmente.':
          'São necessários topo e base da unidade em pelo menos dois furos consecutivos no corredor.');return;
      }
      const beds=groups[0],pts=[...beds.map(b=>b.top),...beds.slice().reverse().map(b=>b.bottom)];
      if(!validShape({...d,points:pts})){hint('Os contatos projetados se cruzam. Desenhe a correlação manualmente.');return;}
      remember(d);d.points=pts;d.source='interval-correlation';d.controlHoles=beds.map(b=>b.id);vertex=-1;
      controls('Proposta entre '+d.controlHoles.join(', ')+'. Confira os contatos e use Concluir para gravar.');
    }
    function bodyOptions(){
      const s=shapes().find(x=>x.id===selected);
      if(!s||s.kind!=='body'||draft())return;
      expanded=true;controls();const panel=el('gsecBodyTools'),host=el('gsecBodySources');panel.hidden=false;host.replaceChildren();
      el('gsecBodyName').value='Corpo · '+s.unit;
      for(const section of savedSections()){
        const bodies=(section.feature.geologicalSketch||[]).filter(b=>b.kind==='body'&&b.unit.trim().toLocaleLowerCase('pt-BR')===s.unit.trim().toLocaleLowerCase('pt-BR'));
        if(!bodies.length)continue;
        const name=document.createElement('label'),select=document.createElement('select');
        name.textContent=section.name+' ';select.dataset.section=section.id;
        select.add(new Option(bodies.length>1?'Escolha o contorno':'Ignorar esta seção',''));
        for(const body of bodies){
          const i=section.feature.geologicalSketch.indexOf(body)+1;select.add(new Option(body.unit+' ('+i+')',body.id));
        }
        if(section.id===item.id)select.value=selected;
        else if(bodies.length===1)select.value=bodies[0].id;
        name.append(select);host.append(name);
      }
      hint('Escolha um contorno do mesmo corpo em cada seção. O sólido termina nas seções extremas.');
    }
    function buildBody(){
      const name=el('gsecBodyName').value.trim();if(!name){hint('Informe o nome do corpo.');return;}
      const entries=[];
      for(const select of el('gsecBodySources').querySelectorAll('select')){
        if(!select.value)continue;
        const sec=savedSections().find(s=>s.id===select.dataset.section);
        const shape=sec?.feature.geologicalSketch?.find(b=>b.id===select.value&&b.kind==='body');
        if(!shape){hint('Um dos contornos mudou. Escolha novamente as seções.');return;}
        entries.push({section:sec,shape});
      }
      try{
        const mesh=loftSectionBody(entries);
        api.meshes.addSectionBody(mesh,name,lithologyColor(entries[0].shape.unit));
        el('gsecBodyTools').hidden=true;
        window.GeoMineSessionAutosave?.markDirty?.('Corpo geológico interpretado');
        notify('Sólido '+name+' gerado com '+entries.length+' seções. Disponível na Visão 3D e no Modelo de blocos.');
        hint('Sólido gravado · '+name+' · '+entries.length+' seções.');
      }catch(error){hint(error.message);}
    }

    function bind(){
      const overlay=el('gsecSketchCanvas');
      el('gsecSuggestShape').onclick=suggest;
      el('gsecBodyOpen').onclick=bodyOptions;el('gsecBodyBuild').onclick=buildBody;
      el('gsecBodyCancel').onclick=()=>{el('gsecBodyTools').hidden=true;controls();};
      el('gsecInterpret').onclick=()=>{expanded=!expanded;controls();};
      el('gsecAddBody').onclick=()=>start('body');el('gsecAddContact').onclick=()=>start('contact');el('gsecModifyShape').onclick=()=>start();
      el('gsecShapePick').onchange=e=>{selected=e.target.value;el('gsecBodyTools').hidden=true;controls();};
      el('gsecSketchUnit').onclick=e=>openLithology(null,e.detail===0);
      function history(from,to){
        const d=draft();if(!d?.[from].length)return;
        d[to].push(d.points.map(p=>p.slice()));d.points=d[from].pop();vertex=-1;controls();
      }
      el('gsecUndoPt').onclick=()=>history('history','redo');el('gsecRedoPt').onclick=()=>history('redo','history');
      el('gsecRemovePt').onclick=()=>{const d=draft();if(d&&vertex>=0){remember(d);d.points.splice(vertex,1);vertex=-1;controls();}};
      el('gsecCommitShape').onclick=()=>{sectionCamera.setHand(false);commit();};
      el('gsecCancelShape').onclick=()=>{drafts.delete(item.id);vertex=-1;controls();};
      el('gsecDeleteShape').onclick=()=>{if(selected&&store(shapes().filter(s=>s.id!==selected)))controls('Desenho excluído. Use Desfazer para restaurá-lo.');};
      overlay.onpointerdown=e=>{
        const d=draft();if(!d||!editable()||!e.isPrimary||e.button!==0)return;
        const {p,radius}=pointer(e);let best=radius;vertex=-1;
        d.points.forEach((v,i)=>{const dist=distance(p,v);if(dist<=best){best=dist;vertex=i;}});
        el('gsecPaper').focus({preventScroll:true});drag={id:e.pointerId,start:[e.clientX,e.clientY],index:vertex,moved:false};overlay.setPointerCapture(e.pointerId);e.preventDefault();
      };
      overlay.onpointermove=e=>{
        if(!drag||e.pointerId!==drag.id||drag.index<0)return;
        if(!drag.moved&&distance(drag.start,[e.clientX,e.clientY])<3)return;
        const d=draft(),{p}=pointer(e);if(!d||!inside(p))return;
        if(!drag.moved){remember(d);drag.moved=true;}
        d.points[drag.index]=p;paint();
      };
      overlay.onpointerup=e=>{
        if(!drag||e.pointerId!==drag.id)return;
        const op=drag;drag=null;const d=draft();if(!d||!editable())return;
        const {p,radius}=pointer(e);
        if(op.index===0&&!op.moved&&!d.edit&&d.points.length>=(d.kind==='body'?3:2)
          &&distance(p,d.points[0])<=radius){commit(d.kind==='contact');return;}
        if(op.index<0&&inside(p)&&distance(op.start,[e.clientX,e.clientY])<12){
          let index=d.points.length;
          if(d.edit){
            let best=radius;index=-1;const n=d.points.length,count=d.kind==='body'||d.closed?n:n-1;
            for(let i=0;i<count;i++){
              const a=d.points[i],b=d.points[(i+1)%n],dx=b[0]-a[0],dy=b[1]-a[1],
                t=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1),0,1),dist=distance(p,[a[0]+t*dx,a[1]+t*dy]);
              if(dist<best){best=dist;index=i+1;}
            }
          }
          if(index>=0){remember(d);d.points.splice(index,0,p);vertex=index;}
        }
        controls();
      };
      overlay.onpointercancel=()=>{if(drag?.moved&&draft()?.history.length)draft().points=draft().history.pop();drag=null;controls();};
    }
    // O relatório usa o perfil completo e os desenhos concluídos nas coordenadas da figura.
    async function exportPlot(base){
      function png(canvas){
        return new Promise((resolve,reject)=>canvas.toBlob(blob=>{
          if(blob)resolve(blob);else reject(new Error('Não foi possível gerar o PNG da seção.'));
        },'image/png'));
      }
      const image=base.tagName==='IMG';
      if(!frame||!shapes().length){
        if(!image)return png(base);
        const response=await fetch(base.src);
        if(!response.ok)throw new Error('Não foi possível ler a figura salva.');
        return response.blob();
      }
      const cv=document.createElement('canvas');cv.width=frame.width;cv.height=frame.height;
      const ctx=cv.getContext('2d');
      if(image&&(!base.complete||!base.naturalWidth)){
        // A imagem histórica pode ainda estar carregando. Capture a interpretação
        // antes da espera, pois o usuário pode selecionar outra seção em seguida.
        const saved=new Image();saved.src=base.src;
        renderPaths(ctx,false);
        await saved.decode();
        ctx.globalCompositeOperation='destination-over';
        ctx.drawImage(saved,0,0,cv.width,cv.height);
      }else{
        ctx.drawImage(base,0,0,cv.width,cv.height);
        renderPaths(ctx,false);
      }
      return png(cv);
    }
    return {bind,display,exportPlot,paint,dragging:()=>!!drag,doubleAction:()=>el(draft()?.edit?'gsecRemovePt':'gsecCommitShape').click(),drawing:()=>!!(expanded&&draft()&&editable()),abortPointer:()=>{if(drag)el('gsecSketchCanvas').onpointercancel();}};
  })();

  function sketchMapping(result,cv){
    const g=result.renderGeometry;
    return {scale:g.xScale,zMin:g.zMin,zMax:g.zMax,length:result.met.total,
      left:g.leftPx,top:g.topPx,originX:g.leftPx+g.margins.left*g.xScale,
      plotW:g.plotW,plotH:g.plotH,width:cv.width,height:cv.height};
  }
  function sketchUnits(result){
    return [...new Set(result.holes.flatMap(h=>(h.intervals||[]).map(i=>i.lithology)).filter(Boolean))];
  }
  function plotCaption(name,length,count){
    return name+' · '+formatLength(length)+' · '+count+(count===1?' furo':' furos');
  }
  function emptyProfileNote(result){
    if(result.holes.length)return '';
    return result.holeWarnings.join(' ')||'Nenhum furo foi projetado. Confira as camadas de sondagem e o corredor de '+formatLength(result.corridor)+'.';
  }
  function savePlot(feature,q){
    const cv=viewEl('gsecCanvas');
    if(!q.result||!cv||cv.style.display==='none')return;
    if(q.result.name!==q.name||feature.geologicalSketch?.length){
      q.result.name=q.name;q.result.sketches=feature.geologicalSketch;drawSection(q.result);
    }
    const png=cv.toDataURL('image/png');
    if(!png.startsWith('data:image/png;base64,'))return;
    feature.geologicalSectionPlot={png,plotVersion:4,holeVisibility:campaignVisibility(),frame:sketchMapping(q.result,cv),holeBounds:focusHoles(q.result),units:sketchUnits(q.result),length:q.result.met.total,holes:q.result.holes.length,emptyNote:emptyProfileNote(q.result)};
  }
  function generateAndShow(){
    const result=generate();
    if(!result)return;
    const q=state(),existing=savedSections().find(x=>x.id===q.id);
    const layer=existing?.L.locked?null:saveCurrent({automatic:true});
    viewerOwner=S.geology;
    if(layer){
      temporaryPlot=null;
      S.geology.sectionViewId=q.id;
      window.GeoMineSessionAutosave?.markDirty?.('Seção geológica gerada');
    }else{
      temporaryPlot={result,q,holeVisibility:campaignVisibility()};
      lastDisplay=null;
    }
    if(typeof ribbonClose==='function')ribbonClose();
    switchView('sections');
  }

  function fitSectionWorkspace(){
    const w=viewEl('gmSectionWorkspace');if(w.hidden)return;
    const box=viewEl('main').getBoundingClientRect(),tabs=viewEl('a3ViewTabs').getBoundingClientRect();
    const narrow=box.width<760;
    if(w.dataset.narrow!==String(narrow)){
      w.dataset.narrow=String(narrow);w.classList.toggle('gsec-narrow',narrow);
      viewEl('gsecViewInfo').hidden=narrow;viewEl('gsecViewPanel').setAttribute('aria-expanded',String(!narrow));
    }
    const top=Math.max(0,Math.ceil(tabs.bottom-box.top));
    let bottom=0;
    for(const el of [viewEl('cmdBox'),document.querySelector('.readout')]){
      const r=el?.getBoundingClientRect();
      if(r?.height&&r.right>box.left&&r.left<box.right&&r.top>=box.top&&r.top<box.bottom)
        bottom=Math.max(bottom,Math.ceil(box.bottom-r.top));
    }
    w.style.top=top+'px';w.style.bottom=bottom+'px';
  }

  function renderSectionTabs(strip,choices,id){
    const old=new Map(Array.from(strip.children,b=>[b.dataset.id,b]));
    let selected=null;
    choices.forEach(([key,name],i)=>{
      let button=old.get(key);old.delete(key);
      if(!button){
        button=document.createElement('button');button.type='button';button.className='gmg-secao-tab';
        button.dataset.id=key;button.setAttribute('role','tab');button.setAttribute('aria-controls','gsecViewContent');
        button.id='gsec-tab-'+encodeURIComponent(key);button.append(document.createElement('span'));
      }
      if(strip.children[i]!==button)strip.insertBefore(button,strip.children[i]||null);
      if(button.firstChild.textContent!==name)button.firstChild.textContent=name;
      button.title=name;const active=key===id;
      button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;
      if(active)selected=button;
    });
    old.forEach(button=>button.remove());
    const panel=viewEl('gsecViewContent');
    if(selected){
      panel.setAttribute('aria-labelledby',selected.id);
      const a=selected.getBoundingClientRect(),b=strip.getBoundingClientRect();
      if(a.left<b.left)strip.scrollLeft+=a.left-b.left;
      else if(a.right>b.right)strip.scrollLeft+=a.right-b.right;
    }else panel.removeAttribute('aria-labelledby');
  }
  function sectionFacts(values){
    for(const el of viewEl('gsecViewInfo').querySelectorAll('[data-section-field]')){
      el.textContent=values[el.dataset.sectionField]??'—';
    }
  }

  const liveSectionFeatures=new WeakSet();
  function showSectionWorkspace(force=false){
    if(S._view!=='sections')return;
    if(typeof RIB!=='undefined'&&RIB.sec===viewEl(PANEL_ID))ribbonClose();
    fitSectionWorkspace();
    const q=state(),items=savedSections();
    if(viewerOwner!==S.geology){viewerOwner=S.geology;temporaryPlot=null;lastDisplay=null;}
    const current=items.find(x=>x.id===S.geology.sectionViewId)||items.find(x=>x.id===q.id)||items[0];
    const list=viewEl('gsecViewTabs'),image=viewEl('gsecViewImage'),canvas=viewEl('gsecViewCanvas'),
      sheet=viewEl('gsecViewSheet'),status=viewEl('gsecViewStatus'),edit=viewEl('gsecViewEdit');
    const choices=items.map(x=>[x.id,x.name]);
    if(temporaryPlot)choices.unshift(['',temporaryPlot.result.name+' (prévia)']);
    renderSectionTabs(list,choices,temporaryPlot?'':current?.id||'');
    edit.disabled=!current&&!temporaryPlot;
    const plot=current?.feature.geologicalSectionPlot,displayed=temporaryPlot?.q||current?.feature||null;
    const sources=sectionSourceKey();
    if(!force&&lastDisplay?.feature===displayed&&lastDisplay.plot===plot&&lastDisplay.name===current?.name&&lastDisplay.sources===sources)return;
    lastDisplay={feature:displayed,plot,name:current?.name,sources};
    image.hidden=true;image.removeAttribute('src');canvas.hidden=true;sheet.hidden=true;status.hidden=false;
    viewEl('gsecViewCopy').disabled=viewEl('gsecViewPNG').disabled=true;
    sectionFacts({});
    if(!temporaryPlot&&!current){
      sectionSketch.display(null,null,[]);sectionCamera.display(null,null,null,null,[],false);
      status.textContent='Nenhuma seção neste projeto. Use Nova seção para traçar o eixo no mapa.';return;
    }
    const config=temporaryPlot?.q||savedConfig(current),name=config.name||current?.name||'Seção';
    let message='';
    const result=calculateSection(config,text=>{message=text;}),props=current?.feature.props||{};
    const corridor=finite(config.corridor);
    const facts={name,corridor:corridor===null?null:formatLength(corridor),terrain:'Sem MDT'};
    let mapping,units,bounds,note='';
    if(result){
      if(current)liveSectionFeatures.add(current.feature);
      if(current&&!temporaryPlot)result.sketches=current.feature.geologicalSketch;
      if(temporaryPlot)temporaryPlot.result=result;
      drawSection(result,canvas);canvas.hidden=false;canvas.setAttribute('aria-label','Perfil da seção '+name);
      mapping=sketchMapping(result,canvas);units=sketchUnits(result);bounds=focusHoles(result);
      facts.terrain=result.rasterName;facts.length=formatLength(result.met.total);facts.holes=result.holes.length;
      note=emptyProfileNote(result);
    }else{
      // Um PNG sem definição de fontes só serve como leitura de um relatório
      // antigo. Nunca o use para ressuscitar uma fonte removida ou desligada.
      const archived=!temporaryPlot&&plot?.png?.startsWith('data:image/png;base64,')&&!liveSectionFeatures.has(current.feature)
        &&!['MDT_ID','CAMADAS','MESH_SEC','RAST_PERF','PROJ_SEC','SEL_CAM','FONT_EXCL'].some(k=>Object.hasOwn(props,k));
      if(!archived){
        sectionSketch.display(temporaryPlot?null:current,null,[]);
        sectionCamera.display(temporaryPlot?.q||current?.id,null,null,null,[],false);
        sectionFacts(facts);status.textContent=name+' · '+(message||'Nenhuma fonte visível cruza a seção.');return;
      }
      image.src=plot.png;image.alt='Figura histórica da seção '+name;image.hidden=false;
      mapping=plot.frame;units=plot.units||[];bounds=plot.holeBounds;facts.length=formatLength(plot.length);facts.holes=plot.holes;
      note='Figura salva sem vínculo com as fontes originais.';
    }
    sectionSketch.display(temporaryPlot?null:current,mapping,units);
    sectionCamera.display(temporaryPlot?.q||current.id,mapping,result,null,bounds,facts.holes>0);
    sectionFacts(facts);sheet.hidden=false;status.hidden=!note;status.textContent=note;
    viewEl('gsecViewCaption').textContent=plotCaption(name,result?result.met.total:plot.length,facts.holes)+(temporaryPlot?' · Prévia sem gravação na camada':'');
    viewEl('gsecViewCopy').disabled=viewEl('gsecViewPNG').disabled=false;
  }

  // Objetos de projeto podem ser substituídos ao religar o original ou ao abrir outro arquivo.
  // O contador também cobre edições que o mapa faz no mesmo vetor ou array de cotas.
  const sourceKeys=new WeakMap();
  let nextSourceKey=0;
  function sourceKey(o){
    if(!o||typeof o!=='object')return 0;
    if(!sourceKeys.has(o))sourceKeys.set(o,++nextSourceKey);
    return sourceKeys.get(o);
  }
  function sectionSourceChanged(o){
    if(o&&typeof o==='object')sourceKeys.set(o,++nextSourceKey);
    queueSectionView();
  }
  function sectionSourceKey(){
    const entries=[S.workCRS,sourceKey(S.geology),S.stack||[]];
    for(const r of S.rasters||[]){
      if(r.visible===false||treeGroupHidden(r))continue;
      entries.push(['r',r.id,r.name,r.crs,sourceKey(r),sourceKey(r.d),sourceKey(r.d?.z),r._rev]);
    }
    for(const l of S.layers||[]){
      if(l.visible===false||treeGroupHidden(l))continue;
      const m=l._geology?.kind==='block-model'?api.blockViews?.modelOf(l):null;
      entries.push(['l',l.id,l.name,l.crs,sourceKey(l),sourceKey(l.features),l.features?.length,sourceKey(m)]);
    }
    return JSON.stringify(entries);
  }
  function queueSectionView(){
    if(S._view!=='sections'||pendingView)return;
    pendingView=requestAnimationFrame(()=>{pendingView=0;showSectionWorkspace();});
  }
  function bindSectionWorkspace(){
    const list=viewEl('gsecViewTabs');if(!list)return;
    const active=()=>list.querySelector('[aria-selected="true"]');
    list.onclick=e=>{
      const tab=e.target.closest('[role="tab"]');if(!tab||tab===active())return;
      temporaryPlot=null;S.geology.sectionViewId=tab.dataset.id;showSectionWorkspace(true);
    };
    list.addEventListener('keydown',e=>{
      const buttons=Array.from(list.children),i=buttons.indexOf(e.target);
      if(i<0||e.altKey||e.ctrlKey||e.metaKey)return;
      const n=buttons.length,idx={ArrowRight:(i+1)%n,ArrowLeft:(i+n-1)%n,Home:0,End:n-1}[e.key];
      if(idx==null)return;
      e.preventDefault();e.stopPropagation();buttons[idx].focus({preventScroll:true});buttons[idx].click();
    });
    const panel=viewEl('gsecViewPanel'),info=viewEl('gsecViewInfo');
    panel.onclick=()=>{info.hidden=!info.hidden;panel.setAttribute('aria-expanded',String(!info.hidden));};
    viewEl('gsecViewNew').onclick=()=>openSection(null,()=>loadSaved(''));
    viewEl('gsecViewEdit').onclick=()=>{
      const id=active()?.dataset.id;openSection(null,()=>{
        if(!id)return;
        loadSaved(id);renderSaved();
        const cfg=state();
        cfg.result=calculateSection(cfg,()=>{});
        if(cfg.result)presentResult(cfg.result);
      });
    };
    async function sectionFigure(){
      showSectionWorkspace();
      if(viewEl('gsecViewCopy').disabled)throw new Error(viewEl('gsecViewStatus').textContent||'Perfil indisponível.');
      const image=viewEl('gsecViewImage');
      return sectionSketch.exportPlot(image.hidden?viewEl('gsecViewCanvas'):image);
    }
    viewEl('gsecViewCopy').onclick=async()=>{
      const fallback='Use Baixar perfil (PNG) para inserir a figura no relatório.';
      if(!navigator.clipboard?.write||!window.ClipboardItem){
        notify('Cópia de imagens indisponível neste navegador. '+fallback);
        return;
      }
      const name=active()?.textContent||'Seção';
      const figure=sectionFigure();
      // iPad: solicitar a escrita no próprio toque, entregando o PNG por promessa.
      // O navegador pode recusar a escrita antes de consumir a imagem.
      figure.catch(()=>{});
      try{
        await navigator.clipboard.write([new ClipboardItem({'image/png':figure})]);
        notify('Figura copiada · '+name+' · Cole no relatório.');
      }catch(e){
        try{await figure;}catch(error){notify('Falha ao gerar a figura da seção: '+error.message);return;}
        notify('O navegador não permitiu copiar a figura. '+fallback);
      }
    };
    viewEl('gsecViewPNG').onclick=async()=>{
      const name=(active()?.textContent||'AB').replace(/[^a-zA-Z0-9_-]+/g,'_');
      try{await download(await sectionFigure(),'secao_geologica_'+name+'.png');}
      catch(e){notify('Falha ao baixar a figura da seção: '+e.message);}
    };
    const ro=new ResizeObserver(fitSectionWorkspace);
    for(const el of [viewEl('main'),viewEl('a3ViewTabs'),viewEl('cmdBox'),document.querySelector('.readout')])if(el)ro.observe(el);
  }

  function init(){ensurePanel();bindMap();bindSectionWorkspace();sectionSketch.bind();sectionCamera.bind();}

  const sectionTest={sectionMargins,lineMetrics,closestOnLine,segmentIntersection,pointInRings,roleForLayer,
    apparentDip,structuralRecords,nearestStructure,projectFieldEvent,compatibleStructure,mappedPolygonExtents,holeObjects,holeIntervals,projectHoleTrace,metricSectionCRS,
    validHoleRows,lithologyColor,tracePointAtDepth,traceSliceByDepth,importedHoleTrace,drawSection,
    projectSourceOptions,projectProfiles,projectCrossings,projectRasterSample,projectVectorParts,meshSections};
  Object.assign(api,{blockRasterSampler,projectVisibleBoreholes,campaignVisibility,openSection,showSectionWorkspace,sectionSourceChanged,queueSectionView,refresh,generate,saveCurrent,includeBoreholeLayer,exportFieldCSV,sectionMapClick:onMapClick,sectionEndPreview:clearCursorLine,sectionSnapshot:snapshot,sectionRestore:restore,
    __test:sectionTest,__sectionTest:sectionTest});
  /* Em execução normal o workspace é o dono do snapshot global de Geologia
     (inclui esta seção e futuros domínios). Mantém fallbacks apenas para o
     módulo continuar testável/retrocompatível quando carregado isoladamente. */
  if(typeof workspaceSnapshot!=='function')api.snapshot=snapshot;
  if(typeof workspaceRestore!=='function')api.restore=restore;
  // Alias curto para integrações legadas e comandos da faixa.
  window.geoOpenGeologicalSections=openSection;
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
  else setTimeout(init,0);
})();
