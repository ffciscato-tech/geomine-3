/* ---------- Medição (no CRS de trabalho, m / m²) ---------- */
function measureRingSignedArea(ring){
  if(!Array.isArray(ring)||ring.length<3)return 0;
  const o=ring[0];let sum=0,correction=0;
  // Translating to a local origin prevents metre-sized UTM polygons from
  // losing centimetre-sized areas by cancellation of trillion-sized products.
  for(let i=1;i<ring.length-1;i++){
    const term=(ring[i][0]-o[0])*(ring[i+1][1]-o[1])-(ring[i+1][0]-o[0])*(ring[i][1]-o[1]),adjusted=term-correction,next=sum+adjusted;
    correction=(next-sum)-adjusted;sum=next;
  }
  return sum/2;
}
function measureRingInteriorPoint(ring){
  // A scan strictly between vertex Y levels cannot run along a boundary.
  // Midpoints of paired intersections lie inside even a concave ring; a
  // centroid or the first boundary vertex does not offer that guarantee.
  const levels=[...new Set(ring.map(p=>p[1]).filter(Number.isFinite))].sort((a,b)=>a-b);
  let gap=0,y=null;
  for(let i=1;i<levels.length;i++)if(levels[i]-levels[i-1]>gap){
    const mid=levels[i-1]+(levels[i]-levels[i-1])/2;
    if(mid>levels[i-1]&&mid<levels[i]){gap=levels[i]-levels[i-1];y=mid;}
  }
  if(y===null)return null;
  const xs=[];
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[j],b=ring[i];if((a[1]>y)!==(b[1]>y))xs.push(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]));
  }
  xs.sort((a,b)=>a-b);let width=0,point=null;
  for(let i=1;i<xs.length;i+=2)if(xs[i]-xs[i-1]>width){
    const x=xs[i-1]+(xs[i]-xs[i-1])/2;
    if(x>xs[i-1]&&x<xs[i]){width=xs[i]-xs[i-1];point=[x,y];}
  }
  return point;
}
function measurePointInRing(pt,ring){
  if(!pt)return false;
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];
    const dx=b[0]-a[0],dy=b[1]-a[1],px=pt[0]-a[0],py=pt[1]-a[1],eps=8*Number.EPSILON*Math.max(1,Math.abs(pt[0]),Math.abs(pt[1]),Math.abs(a[0]),Math.abs(a[1]),Math.abs(b[0]),Math.abs(b[1]));
    if(Math.abs(dx*py-dy*px)<=eps*(Math.abs(dx)+Math.abs(dy))&&pt[0]>=Math.min(a[0],b[0])-eps&&pt[0]<=Math.max(a[0],b[0])+eps&&pt[1]>=Math.min(a[1],b[1])-eps&&pt[1]<=Math.max(a[1],b[1])+eps)return false;
    if((a[1]>pt[1])!==(b[1]>pt[1])&&
       pt[0]<(b[0]-a[0])*(pt[1]-a[1])/((b[1]-a[1])||1e-20)+a[0])inside=!inside;
  }
  return inside;
}
function measureProjectedRings(L,f){
  const raw=(f&&f.multi&&Array.isArray(f.geom)&&Array.isArray(f.geom[0])&&Array.isArray(f.geom[0][0]))
    ?f.geom:[f&&f.geom];
  return raw.filter(Array.isArray).map(r=>r.map(pt=>{
    if(!Array.isArray(pt)||!Number.isFinite(+pt[0])||!Number.isFinite(+pt[1]))return null;
    const q=L.crs===S.workCRS?[+pt[0],+pt[1]]:reproj(L.crs,S.workCRS,+pt[0],+pt[1]);
    return Array.isArray(q)&&Number.isFinite(+q[0])&&Number.isFinite(+q[1])?[+q[0],+q[1]]:null;
  }).filter(Boolean)).filter(r=>r.length);
}
/* Índice de envelopes para os pontos interiores usados na classificação. */
function measureRingIndex(infos){
  const entries=infos.map(info=>{
    let xmin=Infinity,ymin=Infinity,xmax=-Infinity,ymax=-Infinity;
    for(const p of info.ring){xmin=Math.min(xmin,p[0]);ymin=Math.min(ymin,p[1]);xmax=Math.max(xmax,p[0]);ymax=Math.max(ymax,p[1]);}
    // Envelopes conservadores também preservam os testes sobre as bordas.
    const eps=8*Number.EPSILON*Math.max(1,Math.abs(xmin),Math.abs(ymin),Math.abs(xmax),Math.abs(ymax));
    return {info,xmin:xmin-eps,ymin:ymin-eps,xmax:xmax+eps,ymax:ymax+eps,cx:xmin/2+xmax/2,cy:ymin/2+ymax/2};
  });
  function build(items){
    const node={xmin:Infinity,ymin:Infinity,xmax:-Infinity,ymax:-Infinity,maxArea:0};
    let cxmin=Infinity,cymin=Infinity,cxmax=-Infinity,cymax=-Infinity;
    for(const e of items){
      node.xmin=Math.min(node.xmin,e.xmin);node.ymin=Math.min(node.ymin,e.ymin);
      node.xmax=Math.max(node.xmax,e.xmax);node.ymax=Math.max(node.ymax,e.ymax);node.maxArea=Math.max(node.maxArea,e.info.abs);
      cxmin=Math.min(cxmin,e.cx);cymin=Math.min(cymin,e.cy);cxmax=Math.max(cxmax,e.cx);cymax=Math.max(cymax,e.cy);
    }
    if(items.length<=8){node.items=items;return node;}
    const key=cxmax-cxmin>=cymax-cymin?'cx':'cy';items.sort((a,b)=>a[key]-b[key]);
    const mid=items.length>>1;node.left=build(items.slice(0,mid));node.right=build(items.slice(mid));return node;
  }
  return build(entries);
}
function measureRingDepth(node,p,area){
  if(node.maxArea<=area||p[0]<node.xmin||p[0]>node.xmax||p[1]<node.ymin||p[1]>node.ymax)return 0;
  if(!node.items)return measureRingDepth(node.left,p,area)+measureRingDepth(node.right,p,area);
  let depth=0;
  for(const e of node.items)if(e.info.abs>area&&p[0]>=e.xmin&&p[0]<=e.xmax&&p[1]>=e.ymin&&p[1]<=e.ymax&&measurePointInRing(p,e.info.ring))depth++;
  return depth;
}
function measureFeature(L,f){
  if(!L||!f||!f.geom||!f.geom.length)return {};
  const rings=measureProjectedRings(L,f);
  if(!rings.length)return {};
  if(L.gtype==='point'){
    const p=rings[0][0];return {tipo:'ponto',E:p&&p[0],N:p&&p[1],nverts:rings.reduce((n,r)=>n+r.length,0),partes:rings.length};
  }
  let per=0,comp=0,nverts=0,areaFechada=0,fechadas=0;
  const infos=[];
  rings.forEach(r=>{
    nverts+=r.length;let len=0;
    for(let i=1;i<r.length;i++)len+=Math.hypot(r[i][0]-r[i-1][0],r[i][1]-r[i-1][1]);
    if(L.gtype==='polygon'&&r.length>2){
      const a=r[0],b=r[r.length-1];
      if(a[0]!==b[0]||a[1]!==b[1])len+=Math.hypot(a[0]-b[0],a[1]-b[1]);
      const abs=Math.abs(measureRingSignedArea(r));if(abs>1e-12)infos.push({ring:r,abs,depth:0});
      per+=len;
    }else{
      comp+=len;
      /* Linha fechada (primeiro vértice = último): além do comprimento, a
         área que ela cerca aparece nas propriedades. */
      if(r.length>=4){
        const a=r[0],b=r[r.length-1],abs=Math.abs(measureRingSignedArea(r));
        if(abs>1e-12&&Math.hypot(a[0]-b[0],a[1]-b[1])<=Math.max(1e-6,0.001*Math.sqrt(abs))){areaFechada+=abs;fechadas++;}
      }
    }
  });
  if(L.gtype!=='polygon')return {tipo:'linha',comp,nverts,partes:rings.length,...(fechadas?{areaFechada,fechadas}:{})};
  /* A orientação do arquivo não é usada para decidir casca/furo. A
     profundidade de contenção trata igualmente anéis invertidos, furos,
     ilhas dentro de furos e partes desconectadas. */
  infos.sort((a,b)=>b.abs-a.abs);
  const index=infos.length>16?measureRingIndex(infos):null;
  infos.forEach((x,i)=>{
    // No ring has strictly greater area than the first sorted ring.
    if(i===0)return;
    const p=measureRingInteriorPoint(x.ring);let depth=0;
    if(!p)return;
    if(index)depth=measureRingDepth(index,p,x.abs);
    else for(let j=0;j<i;j++)if(infos[j].abs>x.abs&&measurePointInRing(p,infos[j].ring))depth++;
    x.depth=depth;
  });
  const area=Math.max(0,infos.reduce((s,x)=>s+(x.depth%2?-x.abs:x.abs),0));
  return {tipo:'polígono',area,per,nverts,
    partes:infos.filter(x=>x.depth%2===0).length,furos:infos.filter(x=>x.depth%2===1).length};
}
function layerSummaryMetrics(L,predicate){
  const R={features:0,vertices:0,partes:0,furos:0,area:0,per:0,comp:0,areaFechada:0,fechadas:0,z:false,zmin:Infinity,zmax:-Infinity};
  (L.features||[]).forEach((f,i)=>{
    if(predicate&&!predicate(f,i))return;R.features++;
    let m={};try{m=measureFeature(L,f)||{};}catch(e){if(!L._avisoMedidaResumo){L._avisoMedidaResumo=1;console.warn('medida ignorada em',L.name,e);}}
    R.vertices+=m.nverts||0;R.partes+=m.partes||0;R.furos+=m.furos||0;
    R.area+=m.area||0;R.per+=m.per||0;R.comp+=m.comp||0;R.areaFechada+=m.areaFechada||0;R.fechadas+=m.fechadas||0;
    (function zWalk(v){if(Array.isArray(v))v.forEach(zWalk);else if(v!==null&&v!==''&&Number.isFinite(+v)){
      const z=+v;R.z=true;R.zmin=Math.min(R.zmin,z);R.zmax=Math.max(R.zmax,z);
    }})(f&&f.zg);
  });
  if(!R.z){R.zmin=null;R.zmax=null;}return R;
}
function autoAreaNormName(v){
  return String(v==null?'':v).normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .toUpperCase().replace(/[^A-Z0-9]/g,'');
}
function autoAreaFieldKind(field){
  const n=autoAreaNormName(field&&field.name!=null?field.name:field);
  if(n==='AREA')return 'ha';
  return null;
}
function autoAreaFields(L){
  if(!L||L.gtype!=='polygon')return [];
  return (L.fields||[]).map(field=>{
    if(!field||!['N','F'].includes(field.type))return null;
    let unit=autoAreaFieldKind(field);if(!unit)return null;
    /* Hectares precisam de seis casas no DBF para que a soma das linhas
       continue igual ao total geométrico; o arredondamento visual é separado. */
    const minimo=unit==='ha'?6:2;
    if(field&&(field.type==='N'||field.type==='F')&&(+field.decimal||0)<minimo)field.decimal=minimo;
    return {field,name:String(field.name),unit,decimal:Math.max(minimo,Math.min(10,+field.decimal||minimo))};
  }).filter(Boolean);
}
function autoAreaSyncFeature(L,f,defs){
  if(!L||L.gtype!=='polygon'||!f||!f.geom)return 0;
  const D=defs||autoAreaFields(L);if(!D.length)return 0;
  let m;try{m=measureFeature(L,f);}catch(e){return 0;}
  const a=Number(m&&m.area);if(!Number.isFinite(a))return 0;
  if(!f.props)f.props={};let changed=0;
  D.forEach(d=>{
    const value=d.unit==='ha'?a/10000:a,old=Number(f.props[d.name]),tol=Math.max(1e-12,Math.abs(value)*1e-12);
    if(!Number.isFinite(old)||Math.abs(old-value)>tol){f.props[d.name]=value;changed++;}
  });
  return changed;
}
function autoAreaSyncLayer(L){
  const D=autoAreaFields(L);if(!D.length)return 0;let changed=0;
  (L.features||[]).forEach(f=>{changed+=autoAreaSyncFeature(L,f,D);});
  return changed;
}
function autoAreaSyncAll(){
  let changed=0;(S.layers||[]).forEach(L=>{changed+=autoAreaSyncLayer(L);});return changed;
}
function autoAreaFieldReadOnly(field){
  return !!(field&&['N','F'].includes(field.type)&&autoAreaFieldKind(field));
}
// Uma obra pode ter várias camadas e vários níveis de água calculados.
// Os números pertencem à obra pelo ID persistente, mesmo após renomear camadas.
window.GeoMineFichaBarragem=(()=>{
  const numero=(v,casas=2)=>v.toLocaleString('pt-BR',{maximumFractionDigits:casas});
  const linha=(rotulo,v,unidade='',casas=2)=>Number.isFinite(v)
    ?ppMetricLine(rotulo,numero(v,casas)+(unidade?' '+unidade:'')):'';
  const sub=t=>'<div class="hint" style="margin:6px 0 2px"><b>'+esc(t)+'</b></div>';
  const primeiro=l=>l?.features?.[0]?.props||{};

  function cenarios(item,camadas,previa){
    const m=item.src.barragem;
    const aguas=m.tipo==='agua'?[item]:camadas.filter(l=>l.src.barragem.tipo==='agua');
    function medidas(borda,nivel,area,volume,modo,pendente=false){
      let s=linha('Borda livre',borda,'m')+linha('Nível da água',nivel,'m');
      if(Number.isFinite(area))s+=ppMetricLine('Área alagada',numero(area)+' m² · '+numero(area/10000,4)+' ha');
      if(Number.isFinite(volume))s+=linha('Volume de água',volume,'m³');
      else if(!pendente)s+=ppMetricLine('Volume de água','Sem valor registrado');
      if(modo)s+=ppMetricLine('Ponto a montante',esc(modo));
      if(pendente)s+='<div class="hint">Área e volume de água aguardam o cálculo da lâmina.</div>';
      return s;
    }
    let body='';
    for(const l of aguas){
      const a=primeiro(l);
      body+=sub(l.name)+medidas(a.LIVRE_M,a.NIVEL_M,a.AREA_M2,a.VOLAGUA_M3,a.MONT_MODO);
    }
    const c=m.condicao;
    const a=previa?.resultado?.agua;
    const mesmaCondicao=c&&a&&previa.bordaLivre===c.bordaLivre&&a.automatico===c.automatico&&
      (!Number.isFinite(c.areaM2)||c.areaM2===a.areaM2)&&(!Number.isFinite(c.volumeM3)||c.volumeM3===a.volumeM3);
    if(!aguas.length&&Number.isFinite(c?.bordaLivre)&&!mesmaCondicao){
      const nivel=Number.isFinite(c.nivel)?c.nivel:m.crista-c.bordaLivre;
      body+=sub('Na projeção do corpo')+medidas(c.bordaLivre,nivel,c.areaM2,c.volumeM3,
        typeof c.automatico==='boolean'?(c.automatico?'Automático':'Manual'):'',!Number.isFinite(c.volumeM3));
    }
    // A seleção da própria lâmina apresenta exclusivamente o cenário salvo nela.
    if(item.src.barragem.tipo!=='agua' && previa){
      const a=previa.resultado.agua;
      const repetida=a&&aguas.some(l=>{
        const p=primeiro(l);
        return p.LIVRE_M===previa.bordaLivre && p.NIVEL_M===a.cotaAgua &&
          p.AREA_M2===a.areaM2 && p.VOLAGUA_M3===a.volumeM3 &&
          p.MONT_MODO===(a.automatico?'Automático':'Manual');
      });
      if(a&&!repetida)body+=sub('Prévia atual')+
        medidas(previa.bordaLivre,a.cotaAgua,a.areaM2,a.volumeM3,a.automatico?'Automático':'Manual');
      if(!a&&previa.resultado.erroAgua)body+=sub('Prévia atual')+
        '<div class="hint">'+esc(previa.resultado.erroAgua)+'</div>';
    }
    return ppCardHTML('Área represada',body||'<div class="hint">Nenhuma área represada gravada para esta barragem. Informe a borda livre na ferramenta Barragem para calcular a lâmina.</div>');
  }

  function conteudo(item){
    const m=item.src.barragem;
    const camadas=S.layers.filter(l=>l.src?.barragem?.id===m.id);
    const eixo=camadas.find(l=>l.src.barragem.tipo==='eixo');
    const p=primeiro(eixo||camadas.find(l=>l.src.barragem.tipo==='corpo')||item);
    let s=linha('Cota da crista',m.crista??p.CRISTA_M,'m')+linha('Largura da crista',m.largura??p.LARG_M,'m');
    const talude=m.talude??p.TAL_HV;
    if(Number.isFinite(talude))s+=ppMetricLine('Talude lateral',numero(talude)+' H : 1 V');
    s+=linha('Guia original',m.guiaM,'m')+linha('Eixo projetado',m.eixoM??p.COMP_M,'m');
    s+=linha('Prolongamento inicial',m.inicioM,'m')+linha('Prolongamento final',m.fimM,'m');
    s+=linha('Linhas da crista',m.cristasM,'m')+linha('Interseção com o terreno (pé)',m.peM,'m');
    s+=linha('Volume do aterro',m.volumeAterroM3??p.VOL_AT_M3,'m³');
    return ppCardHTML(m.nome||'Barragem',s)+cenarios(item,camadas,window.GeoMinePreviaDaObra?.(m.id));
  }

  function html(item){
    if(item?.src?.dique?.id)return window.GeoMineProjetoDique?.ficha(item)||'';
    const m=item?.src?.barragem;
    if(!m?.id)return '';
    return '<div data-bm-ficha="'+esc(String(m.id))+'" data-bm-item="'+esc(String(item.id))+
      '" data-bm-tipo="'+esc(m.tipo)+'">'+conteudo(item)+'</div>';
  }

  function preencher(slot,item){
    const cards=html(item);
    slot.hidden=!cards;
    slot.innerHTML=cards;
  }

  let quadro=0;
  function atualizar(){
    if(quadro)return;
    quadro=requestAnimationFrame(()=>{
      quadro=0;
      for(const slot of document.querySelectorAll('[data-bm-ficha]')){
        const dados=slot.dataset;
        const itens=dados.bmTipo==='aterro'?S.rasters:S.layers;
        const item=itens.find(l=>String(l.id)===dados.bmItem&&l.src?.barragem?.id===dados.bmFicha);
        if(item)slot.innerHTML=conteudo(item);
      }
    });
  }
  return {html,preencher,atualizar};
})();

function ppMetricLine(k,v){return '<div style="display:flex;justify-content:space-between;gap:8px;padding:2px 0">'+
  '<span style="color:var(--ink-dim)">'+esc(k)+'</span><b style="text-align:right;font-size:11px">'+v+'</b></div>';}
function ppCardStart(title,attrs=''){
  return '<section class="gm-work-card gm-prop-card" '+attrs+'><div class="gm-card-heading"><span class="gm-card-step" aria-hidden="true"></span><b>'+esc(title)+'</b></div>';
}
function ppCardHTML(title,body,attrs=''){return ppCardStart(title,attrs)+body+'</section>';}
function ppMetricBlock(L,title,M){
  let h=ppCardStart(title);
  h+=ppMetricLine('Feições',M.features.toLocaleString('pt-BR'));
  h+=ppMetricLine('Dimensão',M.z?'3D':'2D');
  if(L.gtype==='point')h+=ppMetricLine('Pontos',M.vertices.toLocaleString('pt-BR'));
  else{
    if(M.partes)h+=ppMetricLine('Partes',M.partes.toLocaleString('pt-BR'));
    if(M.furos)h+=ppMetricLine('Furos',M.furos.toLocaleString('pt-BR'));
    h+=ppMetricLine('Vértices',M.vertices.toLocaleString('pt-BR'));
  }
  if(L.gtype==='polygon'){
    h+=ppMetricLine('Área',fmtNum(M.area,GeoMineNumberFormat.decimals(L))+' m²');
    h+=ppMetricLine('Área (ha)',fmtNum(M.area/10000,GeoMineNumberFormat.decimals(L))+' ha');
    h+=ppMetricLine('Perímetro',fmtNum(M.per,GeoMineNumberFormat.decimals(L))+' m');
  }else if(L.gtype==='line'){
    h+=ppMetricLine('Comprimento',fmtNum(M.comp,GeoMineNumberFormat.decimals(L))+' m');
    if(M.fechadas){
      const rotulo=M.fechadas===1&&M.features===1?'Área':'Área ('+M.fechadas.toLocaleString('pt-BR')+(M.fechadas===1?' fechada)':' fechadas)');
      h+=ppMetricLine(rotulo,fmtNum(M.areaFechada,GeoMineNumberFormat.decimals(L))+' m²');
      h+=ppMetricLine('Área (ha)',fmtNum(M.areaFechada/10000,GeoMineNumberFormat.decimals(L))+' ha');
    }
  }
  if(M.z){h+=ppMetricLine('Cota máx.',fmtNum(M.zmax,GeoMineNumberFormat.decimals(L))+' m');h+=ppMetricLine('Cota mín.',fmtNum(M.zmin,GeoMineNumberFormat.decimals(L))+' m');
    h+=ppMetricLine('Desnível',fmtNum(M.zmax-M.zmin,GeoMineNumberFormat.decimals(L))+' m');}
  return h+'</section>';
}
/* O dock acompanha a seleção, inclusive quando há várias feições na mesma
   camada. Nunca usa a primeira feição como substituta de uma seleção vazia. */
function ppSelectedIndices(L){
  const items=S.msel&&S.msel.items||[];
  const selected=items.length?items:(S.selFeat?[S.selFeat]:[]);
  return [...new Set(selected.filter(s=>s.layerId===L.id&&Number.isInteger(s.idx)&&L.features[s.idx]).map(s=>s.idx))];
}
function ppSelectedFeature(L){
  const indices=ppSelectedIndices(L);
  return indices.length===1?{idx:indices[0],f:L.features[indices[0]]}:null;
}
function ppLayerGeomHTML(L){
  const indices=ppSelectedIndices(L),selected=new Set(indices),single=ppSelectedFeature(L);
  const note='<div class="hint" style="margin-top:5px"><button type="button" class="gm-prop-info" data-prop-help="" aria-label="Ajuda: Medições" aria-expanded="false"><span aria-hidden="true">i</span><span hidden>Medições no CRS do projeto: '+esc(String(S.workCRS))+'; furos são descontados e partes desconectadas são somadas.</span></button></div>';
  let h=single?featureDimensionsHTML(L,single.f)+ppCadHatchHTML(L,single.f):selectedDimensionsHTML(L);
  if(indices.length){
    h+='<div data-prop-selection="geometry">'+ppMetricBlock(L,indices.length===1?
      'Geometria da feição selecionada (#'+indices[0]+')':'Geometria da seleção ('+indices.length+' feições desta camada)',
      layerSummaryMetrics(L,(_f,i)=>selected.has(i)))+'</div>';
    // Com seleção, nenhum total da camada deve parecer a área clicada.
    return h+note;
  }
  const total=layerSummaryMetrics(L),q=L.attrFilter||{},filtrado=!!(q.enabled!==false&&q.field);
  let totals='';
  if(filtrado){
    const vis=layerSummaryMetrics(L,f=>attrFilterMatch(L,f));
    totals+=ppMetricBlock(L,'Geometria filtrada ('+vis.features+' de '+total.features+' feições)',vis);
  }
  totals+=ppMetricBlock(L,filtrado?'Geometria total da camada':'Geometria total da camada ('+total.features+' feições)',total);
  return h+totals+note;
}
function layerTotals(L){
  let area=0, comp=0;
  /* Blindagem do painel: o total é informativo, e uma única feição malformada
     não pode interromper o laço e deixar a ÁRVORE DE CAMADAS em branco — foi
     assim que as camadas já carregadas "sumiam" ao arrastar um shapefile com
     registro defeituoso. */
  L.features.forEach(f=>{ try{
    if(!attrFilterMatch(L,f))return;const m=measureFeature(L,f); area+=m.area||0; comp+=m.comp||0;
  }catch(e){ if(!L._avisoMedida){ L._avisoMedida=1; console.warn('medida ignorada em',L.name,e); } } });
  return {area, comp};
}
function fmtArea(a){ return a>=10000 ? `${(a/10000).toLocaleString('pt-BR',{maximumFractionDigits:2})} ha` : `${a.toLocaleString('pt-BR',{maximumFractionDigits:1})} m²`; }
function fmtLen(v){ return v>=1000 ? `${(v/1000).toLocaleString('pt-BR',{maximumFractionDigits:2})} km` : `${v.toLocaleString('pt-BR',{maximumFractionDigits:1})} m`; }

/* ===========================================================================
   RÉGUA — distância no mapa
   2D: comprimento planimétrico no CRS de trabalho (métrico, sem deformação
       de escala do Web Mercator — por isso reprojeta antes de medir).
   3D: comprimento DRAPEADO sobre a superfície. Cada segmento é densificado no
       passo da célula do MDS e o Z é amostrado por bilinear na grade NATIVA;
       o comprimento inclinado é Σ√(Δh² + Δz²).
   =========================================================================== */
S.meas={buf:[], grid:null, gridId:null, lidar:null, lidarId:null, mode:'lines', lineRefs:[], lineResult:null};

function measMode(){
  const e=document.getElementById('mbMeasureMode');
  return e?e.value:(S.meas.mode||'lines');
}
function measInstrucao(){
  // na aba Cava a régua mede no desenho da cava, com a instrução dela
  try{const t=window.CCMGISCava2?.rulerHint?.();if(t)return t;}catch(e){}
  return measMode()==='lines'
    ?'Marque o primeiro e o segundo ponto sobre os traços.\nPode usar a mesma linha ou linhas diferentes.'
    :'Clique em pontos soltos — o ponto cai onde você tocar.\nCom um MDT escolhido: 3D, Δz e inclinação.\nDuplo clique encerra · Esc limpa.';
}

function refreshMeasPanel(){
  const sel=document.getElementById('mbRaster'); if(!sel) return;
  const cur=sel.value, mm=document.getElementById('mbMeasureMode');
  const lidar=(S.layers||[]).filter(L=>L&&L.gtype==='point'&&(L.features||[]).some(f=>{
    const z=Array.isArray(f.zg)?f.zg[0]:f.zg;
    return isFinite(z)||isFinite(v3AtributoZ(f));
  }));
  sel.innerHTML='<option value="">— sem MDT/LiDAR (usa Z do vetor) —</option>'+
    S.rasters.map(r=>`<option value="R:${r.id}">MDT · ${esc(r.name)}</option>`).join('')+
    lidar.map(L=>`<option value="L:${L.id}">LiDAR · ${esc(L.name)}</option>`).join('');
  /* `cur` vazio é "ainda não escolhido", não uma escolha: como a opção
     "— nenhuma —" também vale '', a régua ficava presa em 2D mesmo com MDT
     carregado e a medição saía sem cota. Só um valor NÃO vazio é preservado. */
  if(cur && [...sel.options].some(o=>o.value===cur)) sel.value=cur;
  else {
    /* Assume um MDT (o visível tem preferência); a escolha segue trocável. */
    const rv=(S.rasters||[]).find(r=>r.visible!==false&&r.d&&r.d.z)||
             (S.rasters||[]).find(r=>r.d&&r.d.z);
    if(rv) sel.value='R:'+rv.id;
    else if(lidar.length) sel.value='L:'+lidar[0].id;
  }
  {
    const cx=document.getElementById('mbSnapBox');
    if(cx) cx.style.display=(mm&&mm.value==='points')?'flex':'none';
  }
  /* Em projeto somente LiDAR não há traço sobre o qual clicar. A régua abre
     diretamente em pontos, mantendo a medição disponível sem MDT. */
  if(mm&&!(S.layers||[]).some(L=>L.visible!==false&&L.gtype==='line')&&mm.value==='lines'){
    mm.value='points'; S.meas.mode='points';
  }
}
function measRaster(){
  const sel=document.getElementById('mbRaster');
  const id=sel&&String(sel.value).startsWith('R:')?String(sel.value).slice(2):'';
  return (S.rasters||[]).find(r=>String(r.id)===id)||null;
}
function measLidar(){
  const sel=document.getElementById('mbRaster');
  const id=sel&&String(sel.value).startsWith('L:')?String(sel.value).slice(2):'';
  return (S.layers||[]).find(L=>String(L.id)===id&&L.gtype==='point')||null;
}
/* Índice leve de vizinhança para usar a nuvem como fonte de cota. A régua
   procura o ponto LiDAR mais próximo, sem transformar a nuvem em MDT. */
function measIndiceLidar(L){
  if(S.meas.lidar&&S.meas.lidarId===L.id&&S.meas.lidar.nf===(L.features||[]).length)return S.meas.lidar;
  const pts=[];let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  (L.features||[]).forEach(f=>{
    const p=f&&f.geom&&f.geom[0], z=Array.isArray(f&&f.zg)?f.zg[0]:(f&&f.zg);
    const zz=isFinite(z)?+z:v3AtributoZ(f);
    if(!p||!isFinite(p[0])||!isFinite(p[1])||!isFinite(zz))return;
    const q=reproj(L.crs,S.workCRS,+p[0],+p[1]); if(!isFinite(q[0])||!isFinite(q[1]))return;
    pts.push([q[0],q[1],zz]);x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1]);
  });
  const passo=Math.max(.15,Math.min(8,Math.sqrt(Math.max(.01,(x1-x0)*(y1-y0))/Math.max(1,pts.length))*2));
  const cel=new Map(),key=(c,r)=>c+','+r;
  pts.forEach(p=>{const c=Math.floor((p[0]-x0)/passo),r=Math.floor((p[1]-y0)/passo),k=key(c,r);if(!cel.has(k))cel.set(k,[]);cel.get(k).push(p);});
  const out={pts,cel,x0,y0,passo,key,nf:(L.features||[]).length};S.meas.lidar=out;S.meas.lidarId=L.id;return out;
}
function measZLidar(L,x,y){
  const I=measIndiceLidar(L);if(!I.pts.length)return NaN;
  const c=Math.floor((x-I.x0)/I.passo),r=Math.floor((y-I.y0)/I.passo);let best=null,d2=Infinity;
  for(let dr=-3;dr<=3;dr++)for(let dc=-3;dc<=3;dc++)(I.cel.get(I.key(c+dc,r+dr))||[]).forEach(p=>{const d=(p[0]-x)**2+(p[1]-y)**2;if(d<d2){d2=d;best=p;}});
  return best?best[2]:NaN;
}
function measSegLidar(L,a,b){
  const dh=Math.hypot(b[0]-a[0],b[1]-a[1]),za=measZLidar(L,a[0],a[1]),zb=measZLidar(L,b[0],b[1]);
  return {dh,za,zb,L3:isFinite(za)&&isFinite(zb)?Math.hypot(dh,zb-za):dh};
}
function clearMeas(){
  window.GeoMineRuler?.clear();
  S.meas.buf=[]; S.meas.grid=null; S.meas.gridId=null; S.meas.lidar=null; S.meas.lidarId=null; S.meas.lineRefs=[]; S.meas.lineResult=null;
  if(S.measLayer) S.measLayer.clearLayers();
  const o=document.getElementById('mbOut');
  if(o) o.textContent=measInstrucao();
  const m=document.getElementById('mbMode'); if(m) m.textContent='2D';
  try{window.CCMGISCava2?.rulerSync?.();}catch(e){}       // régua aberta na aba Cava: o desenho de lá também limpa
}
function fechaMeas(){
  /* Esc chama apenas clearMeas() e conserva a Régua armada. O X encerra a
     sessão inteira, retira o painel e devolve o mapa ao modo Seleção. */
  clearMeas();
  const box=document.getElementById('measBox');if(box)box.classList.remove('on');
  if(S.tool==='measure'){
    try{setTool('select');}catch(e){S.tool='select';}
  }else{
    const b=document.querySelector('.mtool[data-tool="measure"]');
    if(b)b.classList.remove('on');
  }
  try{window.CCMGISCava2?.rulerClosed?.();}catch(e){}     // idem: a aba Cava volta para a seleção
  toast('Régua fechada');
}
function redrawMeas(){
  try{window.CCMGISCava2?.rulerSync?.();}catch(e){}       // ↺ do painel com a régua na aba Cava
  if(!S.measLayer) return;
  S.measLayer.clearLayers();
  const B=S.meas.buf;
  (S.meas.lineRefs||[]).filter((ref,i,a)=>a.findIndex(q=>q.L===ref.L&&q.idx===ref.idx)===i).forEach((ref,i)=>{
    let lls; try{ lls=featToLatLngs(ref.L,ref.f); }catch(e){ return; }
    const aneis=(Array.isArray(lls[0]&&lls[0][0]))?lls:[lls];
    aneis.forEach(r=>L2.polyline(r,{color:i?'#bd67ff':'#17b7ff',weight:6,opacity:.72,
      pane:'alagis_regua',interactive:false}).addTo(S.measLayer));
  });
  if(B.length>=2){
    L2.polyline(B,{color:'#1a1206',weight:6,opacity:.45,pane:'alagis_regua',
      interactive:false}).addTo(S.measLayer);          // halo, desenhado ANTES
    L2.polyline(B,{color:'#f5a524',weight:3,opacity:1,pane:'alagis_regua',
      interactive:false}).addTo(S.measLayer);
  }
  B.forEach((p,i)=>L2.circleMarker(p,{radius:4,color:'#fff',weight:1.5,
    pane:'alagis_regua', interactive:false,
    fillColor:i===0?'#37c0aa':'#f5a524',fillOpacity:1}).addTo(S.measLayer));
}

function measHitZ(hit){
  return GeoMineRuler.hitZ(hit);
}
/* Distância entre dois pontos medida PELO TRAÇO de uma polilinha (p: vértices no SRC de trabalho).
   Cada ponto vem com o segmento e a fração guardados no toque (segIndex, t) e, quando a feição
   foi regravada depois do toque (confia:false), com a coordenada tocada (xy): aí vale o ponto do
   traço mais próximo dela. Função pura — testada em validation/regua-pelo-traco.test.cjs. */
function measCaminhoNoTraco(p,A,B){
  if(!Array.isArray(p)||p.length<2)return NaN;
  const cum=[0];for(let i=1;i<p.length;i++)cum[i]=cum[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);
  const pos=R=>{
    if(!R)return NaN;
    if(R.confia!==false||!Array.isArray(R.xy)){
      const i=Math.max(0,Math.min(p.length-2,R.segIndex||0));
      return cum[i]+(isFinite(R.t)?R.t:0)*(cum[i+1]-cum[i]);
    }
    let melhor=NaN,dMin=Infinity;
    for(let i=0;i<p.length-1;i++){
      const vx=p[i+1][0]-p[i][0],vy=p[i+1][1]-p[i][1],L2=vx*vx+vy*vy;
      const t=L2>0?Math.max(0,Math.min(1,((R.xy[0]-p[i][0])*vx+(R.xy[1]-p[i][1])*vy)/L2)):0;
      const d=Math.hypot(R.xy[0]-p[i][0]-vx*t,R.xy[1]-p[i][1]-vy*t);
      if(d<dMin){dMin=d;melhor=cum[i]+t*(cum[i+1]-cum[i]);}
    }
    return melhor;
  };
  return Math.abs(pos(B)-pos(A));
}
function measDistAoLongo(A,B){
  /* Mesma linha = mesma camada, mesma feição (pelo índice) e mesmo anel. Comparar o OBJETO da
     feição falhava quando a camada era regravada entre os dois toques — as camadas geradas da
     Cava/DCE são republicadas a cada alteração e no salvamento automático: os dois pontos eram
     da mesma "feição 51" e a régua caía na corda reta, que numa curva encurta a distância e
     infla a declividade (28/11/2026, print IMG_0303: 14,2 % numa rampa de 12 %). */
  if(!A||!B||!A.L||!B.L)return NaN;
  const mesmaCamada=A.L===B.L||(A.L.id!=null&&A.L.id===B.L.id);
  if(!mesmaCamada||A.idx!==B.idx||(A.ringIndex||0)!==(B.ringIndex||0))return NaN;
  const L=B.L,f=(Array.isArray(L.features)&&L.features[B.idx])||B.f;if(!f||!f.geom)return NaN;
  const rings=(f.multi&&Array.isArray(f.geom[0]&&f.geom[0][0]))?f.geom:[f.geom];
  const ring=rings[B.ringIndex||0];if(!ring||ring.length<2)return NaN;
  const p=ring.map(q=>{const w=toWGS(L.crs,q[0],q[1]);return fromWGS(S.workCRS,w[0],w[1]);});
  const ponto=R=>({segIndex:R.segIndex,t:R.t,confia:R.f===f&&R.L===L,
    xy:R.latlng?fromWGS(S.workCRS,R.latlng.lng,R.latlng.lat):null});
  return measCaminhoNoTraco(p,ponto(A),ponto(B));
}
function measLineClick(latlng){
  if((S.meas.lineRefs||[]).length>=2) clearMeas();
  const hit=GeoMineRuler.encaixeLinha(latlng);
  if(!hit||!hit.L){ toast('Aponte a mira sobre uma linha'); return; }
  const ref={L:hit.L,f:hit.f,idx:hit.idx,latlng:hit.latlng,z:measHitZ(hit),
    ringIndex:hit.ringIndex,segIndex:hit.segIndex,t:hit.t};
  S.meas.lineRefs.push(ref);S.meas.buf.push([hit.latlng.lat,hit.latlng.lng]);
  if(S.meas.lineRefs.length===1){
    redrawMeas(); const o=document.getElementById('mbOut');
    if(o)o.textContent='Ponto 1: '+hit.L.name+' · feição '+(hit.idx+1)+
      (isFinite(ref.z)?' · Z '+ref.z.toFixed(2)+' m':' · sem Z na linha')+'\nAgora marque o ponto 2.';
    toast('Ponto 1 marcado · escolha o ponto 2'); return;
  }
  S.meas.lineResult={pointMeasure:true};
  redrawMeas(); updateMeas();
}
/* comprimento drapeado de um segmento (CRS de trabalho), amostrando a grade */
function drapeSeg(g, a, b){
  const dh=Math.hypot(b[0]-a[0], b[1]-a[1]);
  if(dh<=0) return {L3:0, dh:0, za:NaN, zb:NaN, zmin:NaN, zmax:NaN, semZ:true};
  const passo=Math.max(g.cs*0.5, dh/4000);            // teto de 4000 amostras/segmento
  const n=Math.max(1, Math.ceil(dh/passo));
  let L3=0, zprev=NaN, z0=NaN, z1=NaN, zmin=Infinity, zmax=-Infinity, vazio=0;
  for(let i=0;i<=n;i++){
    const t=i/n;
    const x=a[0]+t*(b[0]-a[0]), y=a[1]+t*(b[1]-a[1]);
    const z=sampleZbil(g,x,y);
    if(i===0) z0=z; if(i===n) z1=z;
    if(!isNaN(z)){ if(z<zmin)zmin=z; if(z>zmax)zmax=z; } else vazio++;
    if(i>0){
      const dl=dh/n;
      const dz=(!isNaN(z)&&!isNaN(zprev))? (z-zprev) : 0;   // trecho sem MDS entra como plano
      L3+=Math.hypot(dl,dz);
    }
    zprev=z;
  }
  return {L3, dh, za:z0, zb:z1, zmin:isFinite(zmin)?zmin:NaN, zmax:isFinite(zmax)?zmax:NaN,
          semZ:vazio>n*0.5};
}
let measUpdateId=0;
async function updateMeas(){
  const id=++measUpdateId;
  if(measMode()==='points')return GeoMineRuler.update();
  const out=document.getElementById('mbOut'); if(!out) return;
  const B=S.meas.buf;
  if(B.length<2){ out.textContent='1 ponto marcado. Clique no próximo.'; return; }
  // reprojeta para o CRS de trabalho (métrico)
  const P=B.map(([lat,lng])=>{ const c=fromWGS(S.workCRS,lng,lat); return [c[0],c[1]]; });

  const refs=S.meas.lineRefs||[];
  const lineZReady=!!(S.meas.lineResult&&refs.length===2&&isFinite(refs[0].z)&&isFinite(refs[1].z));
  const r=lineZReady?null:measRaster();
  const lidar=lineZReady?null:measLidar();
  let g=null;
  if(r){
    // grade de trecho (MDT grande) só cobre a linha anterior: relê a cada atualização
    if(S.meas.gridId===r.id && S.meas.grid && !S.meas.grid._trecho) g=S.meas.grid;
    else {
      g=await gridProd(r,'medir sobre a superfície',[P]);
      if(id!==measUpdateId||B!==S.meas.buf||measMode()!=='lines')return;
      S.meas.grid=g; S.meas.gridId=r.id;
    }
  }
  if(lidar)measIndiceLidar(lidar);
  document.getElementById('mbMode').textContent = lineZReady?'Linha 3D':(g?'3D MDT':(lidar?'3D LiDAR':'2D'));

  let tot2=0, tot3=0, linhas='';
  const zs=[], segs=[];
  for(let i=1;i<P.length;i++){
    const a=P[i-1], b=P[i];
    const d2=Math.hypot(b[0]-a[0], b[1]-a[1]);
    tot2+=d2;
    if(g){
      const sg=drapeSeg(g,a,b);
      tot3+=sg.L3;
      if(!isNaN(sg.za)) zs.push(sg.za);
      if(!isNaN(sg.zb)) zs.push(sg.zb);
      const dz=(!isNaN(sg.za)&&!isNaN(sg.zb))? (sg.zb-sg.za) : NaN;
      const decl=(!isNaN(dz)&&d2>0)? (100*dz/d2) : NaN;
      // a mesma inclinação em grau: ângulo com a horizontal, arctan(dz/dh)
      const graus=(!isNaN(dz)&&d2>0)? (Math.atan2(dz,d2)*180/Math.PI) : NaN;
      linhas+=`${i}: ${fmtLen(d2)} · 3D ${fmtLen(sg.L3)}`+
              (isNaN(dz)?' · sem MDS'
                        :` · Δz ${dz>=0?'+':''}${dz.toFixed(1)} m · ${decl.toFixed(1)}% · ${graus>=0?'+':''}${graus.toFixed(1)}°`)+'\n';
      segs.push({i:i,d2:d2,d3:sg.L3,dz:dz,decl:decl,graus:graus});
    } else if(lidar) {
      const sg=measSegLidar(lidar,a,b), dz=(isFinite(sg.za)&&isFinite(sg.zb))?sg.zb-sg.za:NaN;
      tot3+=sg.L3;
      if(isFinite(sg.za))zs.push(sg.za);if(isFinite(sg.zb))zs.push(sg.zb);
      const decl=isFinite(dz)&&d2>0?100*dz/d2:NaN,graus=isFinite(dz)&&d2>0?Math.atan2(dz,d2)*180/Math.PI:NaN;
      linhas+=`${i}: ${fmtLen(d2)} · 3D ${fmtLen(sg.L3)}`+
        (isFinite(dz)?` · Δz ${dz>=0?'+':''}${dz.toFixed(1)} m · ${decl.toFixed(1)}% · ${graus>=0?'+':''}${graus.toFixed(1)}°`:' · sem ponto LiDAR próximo')+'\n';
      segs.push({i:i,d2:d2,d3:sg.L3,dz:dz,decl:decl,graus:graus});
    } else {
      linhas+=`${i}: ${fmtLen(d2)}\n`;
      segs.push({i:i,d2:d2,d3:NaN,dz:NaN,decl:NaN,graus:NaN});
    }
  }
  const az=(()=>{ const a=P[0], b=P[P.length-1];
    let t=Math.atan2(b[0]-a[0], b[1]-a[1])*180/Math.PI; if(t<0)t+=360; return t; })();

  if(S.meas.lineResult&&refs.length===2){
    const fontes=[];
    const [z1,z2]=refs.map((ref,i)=>{
      const vetorial=Number.isFinite(ref.z);
      const z=vetorial?ref.z:g?sampleZbil(g,...P[i]):lidar?measZLidar(lidar,...P[i]):NaN;
      fontes.push(!Number.isFinite(z)?'sem cota':vetorial?'vetor 3D':g?'MDT':'LiDAR');
      return Number.isFinite(z)?z:NaN;
    });
    const origens=[...new Set(fontes)];
    document.getElementById('mbMode').textContent=origens.length===1?
      ({'vetor 3D':'Linha 3D','MDT':'3D MDT','LiDAR':'3D LiDAR','sem cota':'2D'})[origens[0]]:origens.join(' + ');
    const aoLongo=measDistAoLongo(refs[0],refs[1]);
    const mesmaLinha=isFinite(aoLongo),baseH=(mesmaLinha&&aoLongo>0)?aoLongo:tot2;
    const temZ=isFinite(z1)&&isFinite(z2),dz=temZ?z2-z1:NaN;
    const d3=temZ?Math.hypot(baseH,dz):NaN;
    const decl=(temZ&&baseH>0)?100*dz/baseH:NaN;
    const ang=(temZ&&baseH>0)?Math.atan2(dz,baseH)*180/Math.PI:NaN;
    const hv=(temZ&&Math.abs(dz)>1e-9)?baseH/Math.abs(dz):NaN;
    const c1=refs[0].L.name+' · feição '+(refs[0].idx+1),c2=refs[1].L.name+' · feição '+(refs[1].idx+1);
    const sinal=v=>v>=0?'+':'',linha=(rot,val)=>`<span>${rot}</span><b>${val}</b>`;
    let linhasHtml=linha('Distância horizontal',fmtLen(tot2));
    if(mesmaLinha)linhasHtml+=linha('Distância pelo traço',fmtLen(aoLongo));
    const formatarCota=z=>Number.isFinite(z)?z.toFixed(2)+' m':'—';
    linhasHtml+=linha('Cota P1 · '+fontes[0],formatarCota(z1))+linha('Cota P2 · '+fontes[1],formatarCota(z2));
    if(temZ){
      linhasHtml+=linha('Desnível P1 → P2',`${sinal(dz)}${dz.toFixed(2)} m`)+
        linha(`Distância 3D${mesmaLinha?' pelo traço':''}`,fmtLen(d3))+
        /* Unidades separadas: porcentagem e graus não ficam mais fundidos
           na mesma frase. É a mesma declividade longitudinal, expressa nos
           dois formatos usados em projeto de mina. */
        linha('Declividade longitudinal',`${sinal(decl)}${decl.toFixed(2)} %`)+
        linha('Declividade em graus',`${sinal(ang)}${ang.toFixed(2)}°`)+
        (isFinite(hv)?linha('Relação H:V',`${hv.toFixed(2)}H : 1V`):'');
    }
    linhasHtml+=linha('Azimute P1 → P2',`${az.toFixed(1)}°`);
    const nota=!temZ?'Confira as cotas das linhas ou selecione uma superfície de referência.':
      fontes.includes('MDT')?'Superfície de referência · '+esc(r.name):fontes.includes('LiDAR')?'Nuvem de referência · '+esc(lidar.name):'';
    out.innerHTML=`<div class="meas-title">MEDIÇÃO ENTRE DUAS LINHAS</div>`+
      `<div class="meas-points"><b>P1</b> · ${esc(c1)}<br><b>P2</b> · ${esc(c2)}</div>`+
      `<div class="meas-grid">${linhasHtml}</div>`+
      (nota?`<div class="meas-note">${nota}</div>`:'');
    const last=B[B.length-1],rotulo=temZ?`${Math.abs(decl).toFixed(1)}% · ${Math.abs(ang).toFixed(1)}°`:fmtLen(tot2);
    L2.marker(last,{interactive:false,icon:L2.divIcon({className:'',html:`<div class="meas-lbl">${rotulo}</div>`,iconAnchor:[-8,8]}),
      pane:'alagis_regua'}).addTo(S.measLayer);
    return;
  }

  /* Modo "Distância por pontos" passa a usar o MESMO desenho do relatório
     entre duas linhas: título, resumo dos pontos, grade de rótulo/valor e
     nota de procedência da cota. Antes saía como bloco de texto corrido e a
     leitura dependia de contar linhas. */
  const sinal=v=>(v>=0?'+':'');
  const linhaG=(rot,val)=>'<span>'+rot+'</span><b>'+val+'</b>';
  const tem3D=!!(g||lidar);
  const acr=(tem3D&&tot2>0)?100*(tot3-tot2)/tot2:NaN;
  const dzt=zs.length?zs[zs.length-1]-zs[0]:NaN;
  const declT=(isFinite(dzt)&&tot2>0)?100*dzt/tot2:NaN;
  const angT=(isFinite(dzt)&&tot2>0)?Math.atan2(dzt,tot2)*180/Math.PI:NaN;

  let gradeHtml=linhaG('Distância horizontal',esc(fmtLen(tot2)));
  if(tem3D){
    gradeHtml+=linhaG('Distância 3D',esc(fmtLen(tot3)));
    if(isFinite(acr)) gradeHtml+=linhaG('Acréscimo do relevo',sinal(acr)+acr.toFixed(2)+' %');
  }
  if(zs.length){
    gradeHtml+=linhaG('Cota mínima',Math.min.apply(null,zs).toFixed(2)+' m')+
      linhaG('Cota máxima',Math.max.apply(null,zs).toFixed(2)+' m')+
      linhaG('Desnível início → fim',sinal(dzt)+dzt.toFixed(2)+' m')+
      linhaG('Declividade média',sinal(declT)+declT.toFixed(2)+' %')+
      linhaG('Declividade em graus',sinal(angT)+angT.toFixed(2)+'°');
  }
  gradeHtml+=linhaG('Azimute início → fim',az.toFixed(1)+'°');

  /* A tabela de trechos só aparece com mais de um: num trecho único ela
     repetiria, linha a linha, o total logo acima. */
  let trechosHtml='';
  if(segs.length>1){
    trechosHtml='<div class="meas-seg"><table><thead><tr><th>Trecho</th><th>2D</th>'+
      (tem3D?'<th>3D</th><th>Δz</th><th>%</th>':'')+'</tr></thead><tbody>'+
      segs.map(function(sg){
        return '<tr><td>'+sg.i+'</td><td>'+esc(fmtLen(sg.d2))+'</td>'+
          (tem3D?('<td>'+(isFinite(sg.d3)?esc(fmtLen(sg.d3)):'—')+'</td>'+
                  '<td>'+(isFinite(sg.dz)?sinal(sg.dz)+sg.dz.toFixed(1)+' m':'—')+'</td>'+
                  '<td>'+(isFinite(sg.decl)?sinal(sg.decl)+sg.decl.toFixed(1):'—')+'</td>'):'')+'</tr>';
      }).join('')+'</tbody></table></div>';
  }
  const nota = g ? ('Cotas do MDT '+esc(r?r.name:'')+' · grade '+g.nc+'×'+g.nr+' · célula '+g.cs.toFixed(2)+' m')
             : lidar ? ('Cotas do ponto LiDAR mais próximo · '+esc(lidar.name))
             : 'Sem superfície selecionada — a medição é apenas horizontal. Escolha um MDT acima para obter 3D, desnível e declividade.';
  out.innerHTML='<div class="meas-title">DISTÂNCIA POR PONTOS</div>'+
    '<div class="meas-points"><b>'+P.length+'</b> ponto(s) marcado(s) · <b>'+(P.length-1)+'</b> trecho(s)</div>'+
    '<div class="meas-grid">'+gradeHtml+'</div>'+
    trechosHtml+
    '<div class="meas-note">'+nota+'</div>';

  // rótulo do total no último ponto
  const last=B[B.length-1];
  L2.marker(last,{interactive:false, icon:L2.divIcon({className:'', html:
    `<div class="meas-lbl">${fmtLen((g||lidar)?tot3:tot2)}${(g||lidar)?' (3D)':''}</div>`,
    iconAnchor:[-8,8]}), pane:'alagis_regua', interactive:false}).addTo(S.measLayer);
}

// Dimensions belong to the current geometry, never to stale creation attributes.
function featureShapeDimensions(L,f){
 if(L?.gtype!=='polygon'||!f?.geom||/4326|longlat/i.test(S.workCRS))return null;
 let rings;try{rings=measureProjectedRings(L,f);}catch(_){return null;}
 if(rings.length!==1)return null;
 const circle=geomCirculo(rings);
 if(circle)return {shape:'Círculo',radius:circle.R,diameter:2*circle.R};
 let r=rings[0].slice();
 if(r.length>1&&Math.hypot(r[0][0]-r.at(-1)[0],r[0][1]-r.at(-1)[1])<1e-7)r.pop();
 if(r.length!==4)return null;
 const edges=r.map((p,i)=>{const q=r[(i+1)%4];return [q[0]-p[0],q[1]-p[1]];}),lens=edges.map(p=>Math.hypot(...p));
 if(lens.some(x=>x<1e-7))return null;
 for(let i=0;i<4;i++){const a=edges[i],b=edges[(i+1)%4];if(Math.abs(a[0]*b[0]+a[1]*b[1])>1e-5*lens[i]*lens[(i+1)%4])return null;}
 const close=(a,b)=>Math.abs(a-b)<=Math.max(1e-6,1e-5*Math.max(a,b));
 if(!close(lens[0],lens[2])||!close(lens[1],lens[3]))return null;
 const width=Math.min(...lens),length=Math.max(...lens);
 return close(width,length)?{shape:'Quadrado',side:(width+length)/2}:{shape:'Retângulo',width,length};
}
function featureDimensionsHTML(L,f){
 const d=featureShapeDimensions(L,f);if(!d)return '';
 const rows=[['Forma',d.shape]];
 for(const [key,label] of [['width','Largura'],['length','Comprimento'],['side','Lado'],['radius','Raio'],['diameter','Diâmetro']])
  if(d[key]!=null)rows.push([label,GeoMineNumberFormat.format(d[key],GeoMineNumberFormat.decimals(L))+' m']);
 return '<div class="shape-dimensions">'+ppCardHTML('Dimensões da figura',rows.map(([k,v])=>'<div style="display:flex;justify-content:space-between;gap:12px"><span>'+k+'</span><b>'+v+'</b></div>').join(''))+'</div>';
}
function selectedDimensionsHTML(L){
 const sel=S.selFeat,selected=sel&&(sel.layer===L||sel.layerId===L.id);
 const f=selected?L.features[sel.idx]:L.features.length===1?L.features[0]:null;
 return f?featureDimensionsHTML(L,f):'';
}
function featureContinueTarget(L,f){
  if(!L||!['line','polygon'].includes(L.gtype)||(S.msel?.items||[]).length>1)return null;
  f=f||ppSelectedFeature(L)?.f;
  if(!f||!L.features.includes(f)||!Array.isArray(f.geom))return null;
  const parts=Array.isArray(f.geom[0]?.[0])?f.geom:[f.geom];
  return parts.length===1&&parts[0].length>=(L.gtype==='polygon'?3:2)?{L,f}:null;
}
function featureContinueHTML(L,f){
  const target=featureContinueTarget(L,f);if(!target)return '';
  const disabled=L.locked||(typeof canEditLayer==='function'&&!canEditLayer(L,false));
  return '<div data-feature-continue-box style="display:grid;grid-template-columns:'+(L.gtype==='line'?'minmax(0,1fr) 82px':'minmax(0,1fr)')+';gap:6px;margin:10px 0">'+
    '<button type="button" class="tbtn" data-feature-continue '+(disabled?'disabled title="Camada bloqueada para edição"':'')+' style="justify-content:center;min-width:0;font-size:12px">Continuar desenhando</button>'+
    (L.gtype==='line'?'<select data-continue-endpoint aria-label="Extremidade da linha" '+(disabled?'disabled':'')+' style="min-width:0;font-size:12px"><option value="end">Fim</option><option value="start">Início</option></select>':'')+'</div>';
}
function bindFeatureContinue(host,L,f){
  const button=host?.querySelector('[data-feature-continue]'),target=featureContinueTarget(L,f);
  if(!button||!target)return;
  button.onclick=()=>{
    closeFeatMenu();
    const endpoint=host.querySelector('[data-continue-endpoint]')?.value||'end';
    if(continuarDesenho({...target,endpoint}))host.closest('#lpModal')?.classList.remove('on');
  };
}
function showProps(){
  const box=document.getElementById('propBox'), body=document.getElementById('propBody');
  if(!S.selFeat){ box.style.display='none'; return; }
  const {layer:L,idx}=S.selFeat; const f=L.features[idx];
  if(!f){ box.style.display='none'; return; }
  const m=measureFeature(L,f);
  let html='<div class="geo">';
  html+=`<b>${esc(L.name)}</b> · feição #${idx} (${m.tipo})<br>`;
  if(m.tipo==='polígono'){ html+=`Área: <b>${fmtArea(m.area)}</b> (${m.area.toLocaleString('pt-BR',{maximumFractionDigits:1})} m²)<br>Perímetro: <b>${fmtLen(m.per)}</b><br>`;
    const R=typeof geomValor==='function'?geomValor(L,f,'$RAIO'):null;   // só quando a geometria é um círculo
    if(R!=null) html+=`Raio: <b>${fmtLen(R)}</b> · Diâmetro: <b>${fmtLen(2*R)}</b><br>`; }
  else if(m.tipo==='linha'){ html+=`Comprimento: <b>${fmtLen(m.comp)}</b><br>`;
    if(m.fechadas) html+=`Área (linha fechada): <b>${fmtArea(m.areaFechada)}</b> (${m.areaFechada.toLocaleString('pt-BR',{maximumFractionDigits:1})} m²)<br>`; }
  else { html+=`E: <b>${m.E.toFixed(2)}</b> · N: <b>${m.N.toFixed(2)}</b><br>`; }
  html+=`Vértices: ${m.nverts} · CRS de medida: ${S.workCRS}</div>`;
  L.fields.forEach(fl=>{ const v=f.props[fl.name]; if(v!=null&&v!=='')
    html+=`<span class="pk">${esc(fl.name)}:</span> <span class="pv">${esc(v)}</span><br>`; });
  html+=GeoMineFichaBarragem.html(L)+featureDimensionsHTML(L,f)+featureContinueHTML(L,f);
  html+=window.GeoMineGeology?.boreholeProperties?.layerActionsHTML(L)||'';
  body.innerHTML=html; box.style.display='block';
  bindFeatureContinue(body,L,f);
  window.GeoMineGeology?.boreholeProperties?.bindLayerActions(body,L);
  window.GeoMineGeology?.boreholeProperties?.syncDockActions();
  if(window.matchMedia('(max-width:720px)').matches) document.getElementById('right').classList.add('open');
}
function showFeatureProperties(){
  // O clique secundário é um pedido explícito para revelar a seleção.
  if(document.body.classList.contains('prop-dock-collapsed'))document.getElementById('propDockToggle')?.click();
  showProps();
  /* Botão direito é uma solicitação explícita de propriedades. No iPad em
     “site para computador” a largura pode ficar entre 721 e 900 px: nessa
     faixa o painel de Camadas/seleção está oculto por CSS, embora o antigo
     teste de 720 px não o abrisse. Mouse/trackpad no iPad também usa
     contextmenu, portanto revele os dois destinos de propriedades como no
     Windows: a seção da seleção e o dock lateral. */
  if(typeof propRefresh==='function')propRefresh();
  const right=document.getElementById('right'),box=document.getElementById('propBox'),
    touch=Number(navigator.maxTouchPoints)>0||window.matchMedia?.('(pointer:coarse)').matches,
    drawer=window.matchMedia?.('(max-width:900px)').matches;
  if(right&&drawer&&document.body.classList.contains('alagis3'))right.classList.remove('open');
  else if(right&&(touch||drawer))right.classList.add('open');
  requestAnimationFrame(()=>{
    try{if(box&&box.style.display!=='none')box.scrollIntoView({block:'nearest',inline:'nearest'});}catch(_){ }
  });
}

/* ---------- Propriedades da camada (modal, duplo-clique) ---------- */
/* Comprimento dos traços na PLOTAGEM. Além da calibragem pela espessura,
   entra o adensamento escolhido no layout: dividir o padrão por dens faz o
   mesmo desenho repetir mais vezes no mesmo comprimento — é o que se quer
   quando o tracejado sai "esticado" numa prancha em escala pequena. */
/* Escada do passo da grade e da barra de escala: 50 em 50 m até 250 m e, daí
   para cima, 250 em 250 m. O campo aceita digitação livre e encaixa no degrau
   mais próximo. */
const BAR_PASSOS=(()=>{ const a=[];
  for(let v=50;v<=250;v+=50)a.push(v);
  for(let v=500;v<=100000;v+=250)a.push(v);
  return a; })();
function barPassoEncaixa(v){
  const n=+v; if(!isFinite(n)||n<=0) return null;
  return BAR_PASSOS.reduce((a,b)=>Math.abs(b-n)<Math.abs(a-n)?b:a);
}
function barPassoAtual(){
  const ck=document.getElementById('loBarAuto');
  if(!ck || ck.checked) return null;
  return barPassoEncaixa((document.getElementById('loBarPasso')||{}).value);
}
/* Degraus do cursor de escala cartográfica. O campo digitável não é limitado
   a estes valores: aceita exatamente a escala informada pelo usuário. */
function escalaPassoPara(v){
  const n=+v||0;
  if(n>500000) return 5000;
  if(n>25000) return 500;
  if(n>500) return 250;
  return 50;
}
const ESCALA_PASSOS=(()=>{
  const a=[];
  for(let v=100;v<=500;v+=50)a.push(v);
  for(let v=750;v<=25000;v+=250)a.push(v);
  for(let v=25500;v<=500000;v+=500)a.push(v);
  for(let v=505000;v<=10000000;v+=5000)a.push(v);
  return a;
})();
function escalaDegrau(v){
  const n=+v; if(!isFinite(n)||n<=0) return 5000;
  return ESCALA_PASSOS.reduce((a,b)=>Math.abs(b-n)<Math.abs(a-n)?b:a);
}
/* Espaçamentos cartográficos válidos para a grade. Mantém apenas números
   inteiros e evita resultados de cálculo como 1.157 m ou 1.150 m. */
const GRADE_PASSOS=(()=>{
  const a=[];
  const mant=[1,1.25,1.5,2,2.5,5,7.5];
  for(let pot=10;pot<=1000000;pot*=10){
    mant.forEach(m=>{const v=m*pot;if(Number.isInteger(v)&&v<=1000000)a.push(v);});
  }
  return [...new Set(a)].sort((x,y)=>x-y);
})();
function gradeDegrau(v,paraCima=false){
  const n=+v;if(!isFinite(n)||n<=0)return 0;
  if(paraCima)return GRADE_PASSOS.find(x=>x>=n)||GRADE_PASSOS[GRADE_PASSOS.length-1];
  return GRADE_PASSOS.reduce((a,b)=>Math.abs(b-n)<Math.abs(a-n)?b:a);
}
(function ligaControlesLayout(){
  const liga=()=>{
    const r=document.getElementById('loDash');
    if(r && !r._botoes){
      r._botoes=1;
      const aplica=v=>{
        const k=Math.max(.3,Math.min(4,+v||1));
        r.value=k;
        const t=document.getElementById('loDashv');
        if(t) t.textContent=k.toFixed(2).replace(/0$/,'').replace('.',',')+'×';
        r.dispatchEvent(new Event('input',{bubbles:true}));
        r.dispatchEvent(new Event('change',{bubbles:true}));
        try{ if(typeof layoutSeVisivel==='function') layoutSeVisivel(); }catch(e){}
        toast('Tracejado '+k.toFixed(2).replace('.',',')+'×');
      };
      /* Neste aplicativo o valor é DENSIDADE: maior = mais denso. */
      const bA=document.getElementById('btnDashAdensa'),
            bF=document.getElementById('btnDashAfasta'),
            bR=document.getElementById('btnDashReset');
      if(bA)bA.onclick=()=>aplica((+r.value||1)*1.25);
      if(bF)bF.onclick=()=>aplica((+r.value||1)/1.25);
      if(bR)bR.onclick=()=>aplica(1);
    }
    const inp=document.getElementById('loBarPasso'), ck=document.getElementById('loBarAuto');
    if(inp && ck && !inp._lig){
      inp._lig=1;
      const aplica=(v,auto)=>{
        if(auto!=null) ck.checked=!!auto;
        if(v!=null){ const q=barPassoEncaixa(v); if(q!=null) inp.value=q; }
        inp.disabled=ck.checked;
        try{ if(typeof layoutSeVisivel==='function') layoutSeVisivel(); }catch(e){}
      };
      const anda=d=>{
        const atual=barPassoEncaixa(inp.value)??100;
        let i=BAR_PASSOS.indexOf(atual);
        i=Math.max(0,Math.min(BAR_PASSOS.length-1,i+d));
        aplica(BAR_PASSOS[i],false);
        toast('Barra de escala: passo de '+BAR_PASSOS[i].toLocaleString('pt-BR')+' m');
      };
      inp.addEventListener('change',()=>aplica(inp.value,false));
      ck.addEventListener('change',()=>aplica(null,ck.checked));
      const bm=document.getElementById('btnBarMenos'), bp=document.getElementById('btnBarMais');
      if(bm)bm.onclick=()=>anda(-1);
      if(bp)bp.onclick=()=>anda(+1);
      inp.disabled=ck.checked;
    }
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',liga);else liga();
})();
function dashDensidade(){
  const e=document.getElementById('loDash');
  const v=e? parseFloat(e.value) : 1;
  return Math.max(0.3, Math.min(4, isFinite(v)? v : 1));
}
function dashEspacamento(){
  const e=document.getElementById('loDashGap');
  const v=e?parseFloat(e.value):1;
  return Math.max(0.25,Math.min(4,isFinite(v)?v:1));
}
function dashValues(dash){
  if(!dash)return [];
  const values=String(dash).trim().split(/[\s,]+/).map(Number);
  return values.every(n=>Number.isFinite(n)&&n>=0)&&values.some(n=>n>0)?values:[];
}
function escalaDash(dash, w, dens, gap){
  if(!dash) return '';
  const d=Math.max(0.3, Math.min(4, +dens || dashDensidade()));
  const g=Math.max(0.25,Math.min(4,+gap||dashEspacamento()));
  const k=Math.max(0.6, (+w||0.5)/0.5*0.55) / d;   // dash calibrado p/ w≈0.5 mm
  return dashValues(dash).map((n,i)=>Math.max(0.05,n*k*(i%2?g:1)).toFixed(2)).join(' ');
}
const DASH_OPTS=[
  ['','Sólida'],
  ['3 1.5','Tracejada cerrada'],
  ['4 3','Tracejada curta'],
  ['6 4','Tracejada'],
  ['12 6','Tracejada longa'],
  ['18 8','Tracejada extra-longa'],
  ['1.5 4','Pontilhada'],
  ['1 2','Pontilhada densa'],
  ['10 4 2 4','Traço-ponto'],
  ['14 4 2 4 2 4','Traço-ponto-ponto'],
  ['16 4 5 4','Traço longo-curto'],
  ['6 10','Espaçada'],
  ['2 2','Micro-tracejada'],
  ['22 4 2 4','Eixo (center line)'],
  ['8 4 8 12','Duplo-traço espaçado'],
];
/* Amostra do tracejado: um trecho de linha DESENHADO com o próprio padrão.
   O viewBox é largo (160) para o padrão se repetir várias vezes — num trecho
   curto "Tracejada longa" e "Eixo" ficariam idênticos. */
function dsAmostraSVG(dash, cor, esp){
  const value=Number(esp??1),w=Number.isFinite(value)?Math.max(0,Math.min(5,value)):1;
  return `<svg viewBox="0 0 160 16" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">`+
    `<line x1="2" y1="8" x2="158" y2="8" stroke="${cor}" stroke-width="${w}" `+
    `stroke-linecap="butt" vector-effect="non-scaling-stroke"`+
    (dash?` stroke-dasharray="${dash}"`:'')+`/></svg>`;
}
/* Galeria de estilos de linha: mesma ideia da galeria de símbolos de ponto —
   quem escolhe vê o traço, não o nome. "Tracejada curta" e "Micro-tracejada"
   só se distinguem olhando. */
function dsGaleriaHTML(cur, cor, esp){
  const c=cor||'#111111';
  return `<div class="dsgal"><div class="dsgal-r">`+DASH_OPTS.map(([v,l])=>
    `<button type="button" class="dsgal-i${v===(cur||'')?' on':''}" data-ds="${v}" title="${esc(l)}">`+
      `<span class="dsgal-d">${dsAmostraSVG(v,c,esp)}</span>`+
      `<span class="dsgal-l">${esc(l)}</span></button>`).join('')+`</div></div>`;
}
/* Liga a galeria ao <select> escondido: o clique grava o valor e dispara os
   MESMOS eventos que a lista disparava, então a aplicação ao vivo e tudo que
   já escutava o select seguem valendo sem alteração. */
function dsBindGaleria(gal, sel, corDe, espDe){
  if(!gal || !sel || gal._lig) return;
  gal._lig=true;
  gal.addEventListener('click',e=>{
    const bt=e.target.closest('.dsgal-i'); if(!bt) return;
    e.preventDefault();
    gal.querySelectorAll('.dsgal-i.on').forEach(x=>x.classList.remove('on'));
    bt.classList.add('on');
    sel.value=bt.dataset.ds;
    sel.dispatchEvent(new Event('input',{bubbles:true}));
    sel.dispatchEvent(new Event('change',{bubbles:true}));
    bt.scrollIntoView({block:'nearest'});
  });
  /* mudou cor ou espessura: a amostra passa a mostrar como a linha VAI ficar */
  gal._repinta=()=>{
    const c=(typeof corDe==='function'? corDe():corDe)||'#111111';
    const w=(typeof espDe==='function'? espDe():espDe);
    gal.querySelectorAll('.dsgal-i').forEach(bt=>{
      const d=bt.querySelector('.dsgal-d');
      if(d) d.innerHTML=dsAmostraSVG(bt.dataset.ds, c, w);
    });
  };
  /* o select pode ser mudado por fora (sincronismo do painel): a marcação
     acompanha, senão a galeria mostraria um escolhido que não é o vigente */
  gal._marca=()=>{
    const v=sel.value||'';
    gal.querySelectorAll('.dsgal-i').forEach(bt=>
      bt.classList.toggle('on', bt.dataset.ds===v));
  };
  sel.addEventListener('change',()=>gal._marca());
}
let lpLayer=null;

/* Paleta compartilhada de cartografia: cores usuais, tonalidades e cinzas.
   Os swatches são criados somente ao expandir a classe. */
var PAL_CORES = [
  '#000000','#404040','#808080','#b0b0b0','#e0e0e0','#ffffff',
  '#e53935','#d81b60','#8e24aa','#5e35b1','#3949ab','#1e88e5',
  '#039be5','#00acc1','#00897b','#43a047','#7cb342','#c0ca33',
  '#fdd835','#ffb300','#fb8c00','#f4511e','#6d4c41','#c25b1a',
  '#173B57','#2e7d32','#1565c0','#b71c1c','#4a148c','#00695c',
];
// Extended hues/lightness plus neutral tones, retaining established colors first.
(function(){
 const hsl=(h,s,l)=>{const a=s*Math.min(l,1-l),f=n=>{const k=(n+h/30)%12;return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0');};return '#'+f(0)+f(8)+f(4);};
 const extra=[];for(const light of [.18,.30,.42,.54,.68,.82,.92])for(let h=0;h<360;h+=15)extra.push(hsl(h,.72,light));
 for(let v=0;v<=255;v+=17)extra.push('#'+v.toString(16).padStart(2,'0').repeat(3));
 PAL_CORES=[...new Set([...PAL_CORES,...extra].map(c=>c.toLowerCase()))];
})();
function paletaSwatches(){
  return PAL_CORES.map(c=>`<button type="button" class="ce-sw" data-cor="${c}" aria-label="Cor ${c}" title="${c}" style="background:${c}"></button>`).join('');
}
/* Parâmetros declarativos de símbolos. O primeiro uso é a placa R-19, cujo
   número precisa vir da categoria (20, 40, 60 km/h...), e a estrutura já
   permite acrescentar outros símbolos parametrizados sem criar telas novas. */
function ptParamFieldsHTML(shape,params){
  const def=PT_SYMS[shape]||PT_SYMS.circle, ds=def.paramDefs||{}, p=params||{};
  return Object.entries(ds).map(([key,d])=>{
    const val=p[key]??d.default??'';
    return `<div><label class="field">${esc(d.label||key)}</label>`+
      `<input class="ce-symbol-param" data-param="${esc(key)}" type="${d.type==='number'?'number':'text'}" `+
      `value="${esc(String(val))}"${d.min!=null?` min="${d.min}"`:''}${d.max!=null?` max="${d.max}"`:''}${d.step!=null?` step="${d.step}"`:''}></div>`;
  }).join('');
}
function ptParamEditorHTML(shape,params){
  const h=ptParamFieldsHTML(shape,params);
  return `<div class="ce-symbol-params" style="${h?'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px':'display:none'}">${h}</div>`;
}
function ptParamsFromEditor(el){
  const out={};
  el.querySelectorAll('.ce-symbol-param').forEach(inp=>{
    const def=((PT_SYMS[(el.querySelector('.ce-shape')||{}).value]||{}).paramDefs||{})[inp.dataset.param]||{};
    out[inp.dataset.param]=def.type==='number'?(Number.isFinite(+inp.value)?+inp.value:(def.default??0)):inp.value;
  });
  return out;
}
function lpPointSizeClasses(L){
  if(!L||!L.sym)return [];
  return L.sym.mode==='grad'?(L.sym.classes||[]):L.sym.mode==='cat'?(L.sym.cats||[]):[];
}
function lpPointSizeHasOwn(item){
  return !!(item&&Object.prototype.hasOwnProperty.call(item,'size')&&Number.isFinite(+item.size));
}
function lpPointSizeSetAll(L,value){
  if(!L||L.gtype!=='point')return 0;
  const cfg=ptCfg(L),arr=lpPointSizeClasses(L);
  cfg.size=ptSizePx(value,cfg.size);
  cfg.sizeGeneralSet=true;
  layerStyleChanged(L,['size']);
  return arr.length;
}
function lpPointSizeArrows(input){
  const size=input.valueAsNumber;
  document.getElementById('lpPtSizeDown').disabled=size<=Number(input.min);
  document.getElementById('lpPtSizeUp').disabled=size>=Number(input.max);
}
function lpPointSizeSync(L){
  const box=document.getElementById('lpPtSizeBox');
  if(!box)return;
  const show=!!(L&&L.gtype==='point'&&L.sym&&L.sym.mode!=='single');
  box.style.display=show?'block':'none';
  if(!show)return;
  const cfg=ptCfg(L),arr=lpPointSizeClasses(L);
  const inp=document.getElementById('lpPtSize'),info=document.getElementById('lpPtSizeInfo');
  if(inp){
    if(document.activeElement!==inp)inp.value=String(ptSizePx(cfg.size,14));
    lpPointSizeArrows(inp);
  }
  if(info){
    const own=arr.filter(lpPointSizeHasOwn).length;
    info.innerHTML=`Padrão atual: <b>${ptSizePx(cfg.size,14)} px</b> · ${own?`<b>${own}</b> ${own===1?'exceção individual':'exceções individuais'}`:'todas as categorias seguem o tamanho geral'}.`;
  }
}
function clsEditor(idx, item, label, count, layer){
  const s=layer.sym,porClasse=count!=null&&s.mode!=='single'; const isPoly=layer.gtype==='polygon'; const isPt=layer.gtype==='point';
  const weight=item.weight??layerStrokeWeight(layer);
  const hSel=hatchOptionsHTML(item.hatch??s.hatch);
  const dSel=DASH_OPTS.map(([v,l])=>`<option value="${v}" ${(item.dash??s.dash)===v?'selected':''}>${l}</option>`).join('');
  const eye=count!=null?`<span class="eye ceye ${item.vis!==false?'on':''}" data-ci="${idx}">${item.vis!==false?'◉':'○'}</span>`:'';
  const pcfg=isPt? ptCfg(layer):null;
  const ownSize=isPt&&porClasse&&lpPointSizeHasOwn(item);
  const shSel=isPt? ptSymOptionsHTML(item.shape||pcfg.shape||'circle'):'';
  const shp=isPt? (item.shape||pcfg.shape||'circle'):'';
  const pparams=isPt?(item.symbolParams||pcfg.symbolParams||null):null;
  const prev=isPt? ptSVG({shape:shp, size:26, rot:0, dip:(PT_SYMS[shp]&&PT_SYMS[shp].dip)?'32':null,params:pparams,
      def:PT_SYMS[shp]||PT_SYMS.circle}, item.color, item.stroke||item.color, weight):'';
  return `<div class="cls" data-i="${idx}">
    <div class="cls-h"><span class="chev2">▶</span>${eye}${isPt?
      `<span class="sw" style="background:#fff;display:flex;align-items:center;justify-content:center">${
        ptSVG({shape:shp,size:12,rot:0,dip:null,params:pparams,def:PT_SYMS[shp]||PT_SYMS.circle}, item.color, item.stroke||item.color, weight)}</span>`
      :(layer.gtype==='line'
        ? `<span class="sw" style="background:#fff;display:flex;align-items:center;justify-content:center"><svg width="18" height="10" viewBox="0 0 18 10"><line x1="1" y1="8" x2="17" y2="2" stroke="${item.stroke||item.color}" stroke-width="${Math.min(4,weight)}" ${(item.dash??s.dash)?`stroke-dasharray="${item.dash??s.dash}"`:''} stroke-linecap="round"/>${window.GeoMineLineArrows?GeoMineLineArrows.svg([1,8],[17,2],{...GeoMineLineArrows.style(item,s),arrowSize:4},item.stroke||item.color,Math.min(1.3,weight)):''}</svg></span>`
        : ((item.hatch??s.hatch)==='none'
            ? `<span class="sw" style="background:#fff;position:relative;overflow:hidden"><svg width="100%" height="100%" viewBox="0 0 10 10" preserveAspectRatio="none" style="position:absolute;inset:0"><rect x="0.5" y="0.5" width="9" height="9" fill="none" stroke="${item.stroke||item.color}" stroke-width="1"/><line x1="0" y1="10" x2="10" y2="0" stroke="#e05252" stroke-width="1.2"/></svg></span>`
            : `<span class="sw" style="background:${item.color}"></span>`))}
      <span class="lb">${esc(label)}</span><span class="ct">${count!=null?count+' feiç.':''}${ownSize?' · tamanho próprio':''}</span></div>
    <div class="cls-b">
      ${isPt?`<div style="display:flex;align-items:center;gap:8px">
        <label class="field" style="margin:0;flex:1">Símbolo</label>
        <span class="ce-prev" style="display:flex;align-items:center;justify-content:center;background:#fff;border:1px solid var(--line);border-radius:6px;min-width:38px;min-height:38px">${prev}</span>
      </div>
      <select class="ce-shape" style="display:none">${shSel}</select>
      ${ptGaleriaHTML(shp, item.color, item.stroke||item.color, weight)}
      ${ptParamEditorHTML(shp,pparams)}
      <div class="gm-campos-empilhados">
        <div>${porClasse?`<label class="field" style="display:flex;align-items:center;gap:7px;cursor:pointer"><input type="checkbox" class="ce-size-own" ${ownSize?'checked':''} style="width:auto;accent-color:var(--amber)"> Tamanho próprio</label>`:'<label class="field">Tamanho (px)</label>'}<div class="gm-campo-ajuda"><input type="number" class="ce-size" value="${ownSize?ptSizePx(item.size,pcfg.size):ptSizePx(pcfg.size,14)}" min="6" max="96" step="1" ${porClasse&&!ownSize?'disabled':''}>${porClasse?`<button type="button" class="gm-prop-info" data-prop-help="" aria-label="Ajuda: Tamanho herdado" aria-expanded="false"><span aria-hidden="true">i</span><span hidden>Desmarcado: usa ${ptSizePx(pcfg.size,14)} px da camada.</span></button>`:''}</div></div>
        <div><label class="field">Espessura</label><input type="number" class="ce-weight" value="${weight}" min="0" step="0.1"></div>
      </div>`:''}
      ${isPt?'':`<div class="gm-style-stack">
        <div><label class="field">Espessura</label><input type="number" class="ce-weight" value="${weight}" min="0" step="0.1"></div>
        ${isPoly?`<div><label class="field">Opacidade do preenchimento</label><input type="number" class="ce-fill" value="${item.fill??s.fill}" min="0" max="1" step="0.01"></div>`:''}
      </div>`}
      <div class="row2 ce-cores">
        <div><label class="field">Preenchimento</label><button type="button" class="ce-color ce-color-pick active" data-target="fill" value="${item.color}" style="background:${item.color}" aria-pressed="true" title="Selecionar preenchimento"></button></div>
        <div><label class="field">Contorno</label><button type="button" class="ce-stroke ce-color-pick" data-target="stroke" value="${item.stroke||item.color}" style="background:${item.stroke||item.color}" aria-pressed="false" title="Selecionar contorno"></button></div>
      </div>
      <div class="gm-campo-ajuda"><div class="ce-pal" data-for="fill" data-palette-pending="1" tabindex="0" aria-label="Paleta de cores com rolagem"></div><button type="button" class="gm-prop-info" data-prop-help="" aria-label="Ajuda: Paleta de cores" aria-expanded="false"><span aria-hidden="true">i</span><span hidden>Escolha <b>Preenchimento</b> ou <b>Contorno</b> acima e toque em uma cor abaixo.</span></button></div>
      
      ${isPoly?`<label class="field">Hachura</label><div class="gm-campo-ajuda"><select class="ce-hatch">${hSel}</select><button type="button" class="gm-prop-info" data-prop-help="" aria-label="Ajuda: Hachura" aria-expanded="false"><span aria-hidden="true">i</span><span hidden><b>Espaçamento</b> e <b>espessura do traço</b> multiplicam o desenho do padrão: 1 × é o original. A <b>direção</b> gira o padrão no sentido anti-horário; com o padrão Horizontal, 90° dá traços verticais.</span></button></div>
      <div class="ce-hatch-spacing-row gm-style-stack" style="${['solid','none',''].includes(item.hatch??s.hatch)?'display:none':''}">
        <div><label class="field">Espaçamento da hachura</label><input type="number" class="ce-hatch-scale" value="${item.hatchScale??s.hatchScale??1}" min="0.25" max="8" step="0.25"></div>
        <div><label class="field">Espessura do traço da hachura</label><input type="number" class="ce-hatch-weight" value="${hatchWeightOf(item.hatchWeight??s.hatchWeight)}" min="0.25" max="8" step="0.25"></div>
        <div><label class="field">Direção da hachura</label><input type="number" class="ce-hatch-angle" value="${hatchAngleOf(item.hatchAngle??s.hatchAngle)}" min="0" max="180" step="1"></div>
        
      </div>`:''}
      ${isPt?'':`<label class="field">Estilo de linha</label>
      <select class="ce-dash" style="display:none">${dSel}</select>
      ${dsGaleriaHTML(item.dash??s.dash, item.stroke||item.color, weight)}`}
      ${layer.gtype==='line'&&porClasse&&!window.GeoMineDimensions?.isLayer(layer)?`<div class="gm-campos-empilhados">
        <div><label class="field">Seta desta categoria</label><select class="ce-arrow-end">
          <option value="inherit" ${item.arrowEnd==null?'selected':''}>Usar padrão da camada</option>
          <option value="none" ${item.arrowEnd==='none'?'selected':''}>Sem seta</option>
          <option value="open" ${item.arrowEnd==='open'?'selected':''}>Seta aberta no final →</option>
          <option value="filled" ${item.arrowEnd==='filled'?'selected':''}>Seta preenchida no final ➤</option>
        </select></div><div><label class="field">Ponta própria (mm, opcional)</label><input class="ce-arrow-size" type="number" min="0.5" max="20" step="0.5" value="${item.arrowSize??''}" placeholder="Padrão da camada"></div>
      </div>`:''}
    </div></div>`;
}
function lpSyncCtrl(){
  const L=lpLayer; if(!L) return; const s=L.sym;
  document.getElementById("lpDecimals").value=String(GeoMineNumberFormat.decimals(L));
  document.getElementById("lpOpacity").value=s.opacity??1;
  GeoMineStyleSliders.syncRange(document.getElementById("lpOpacity"),document.getElementById("lpOpacityV"));
  // bloco de orientação: só para camadas de ponto
  const po=document.getElementById('lpPtOrient');
  if(po){
    const isPt=L.gtype==='point';
    po.style.display=isPt?'block':'none';
    if(isPt){
      const cfg=ptCfg(L);
      const flds=(L.fields||[]).map(f=>f.name);
      const opts=(cur)=>'<option value="">— nenhum —</option>'+
        flds.map(n=>`<option value="${esc(n)}" ${n===cur?'selected':''}>${esc(n)}</option>`).join('');
      document.getElementById('lpRotField').innerHTML=opts(cfg.rotField);
      document.getElementById('lpDipField').innerHTML=opts(cfg.dipField);
      document.getElementById('lpRotFix').value=cfg.rot||0;
      const advice=window.GeoMineGeology?.standards?.orientationLabels(L._geology?.kind,cfg.shape);
      if(advice){
        document.getElementById('lpRotFieldLabel').textContent=advice.direction;
        document.getElementById('lpDipFieldLabel').textContent=advice.angle;
        document.getElementById('lpOrientationHint').textContent=advice.help;
      }
    }
  }
  document.getElementById('lpMode').value=s.mode;
  lpPointSizeSync(L);
  renderGeneralStyle(L);
  const showCls=s.mode!=='single';
  document.getElementById('lpClsOpts').style.display=showCls?'block':'none';
  { const b=document.getElementById('lpPointSymbolsBox');
    if(b)b.style.display=(L.gtype==='point'&&s.mode==='cat')?'block':'none'; }
  document.getElementById('lpGradOpts').hidden=s.mode!=='grad';
  document.getElementById('btnLpClassify').textContent=s.mode==='cat'?'Classificar valores':'Gerar / regerar classes';
  syncClassRamp('lpRamp',s);

  // campos: numéricos p/ graduado, todos p/ categorizado
  const names=classificationFields(L,s.mode);
  document.getElementById('lpField').innerHTML=names.length
    ? names.map(k=>`<option value="${esc(k)}" ${k===s.field?'selected':''}>${esc(k)}</option>`).join('')
    : '<option value="">(sem campos compatíveis)</option>';
}
function lpBindPtPreview(root){
  (root||document.getElementById('lpClasses')||document).querySelectorAll('.cls').forEach(el=>{
    const upd=()=>{
      const pv=el.querySelector('.ce-prev'); if(!pv) return;
      const sh=(el.querySelector('.ce-shape')||{}).value||'circle';
      const co=(el.querySelector('.ce-color')||{}).value||'#f5a524';
      const st2=(el.querySelector('.ce-stroke')||{}).value||co;
      const wt=+((el.querySelector('.ce-weight')||{}).value)||1.5;
      pv.innerHTML=ptSVG({shape:sh,size:26,rot:0,params:ptParamsFromEditor(el),
        dip:(PT_SYMS[sh]&&PT_SYMS[sh].dip)?'32':null, def:PT_SYMS[sh]||PT_SYMS.circle}, co, st2, wt);
    };
    ['.ce-shape','.ce-color','.ce-stroke','.ce-weight'].forEach(q=>{
      const e=el.querySelector(q); if(e) e.addEventListener('input',upd); });
    /* GALERIA → <select> escondido: um clique no desenho grava o valor e
       dispara os MESMOS eventos que a lista disparava, para o resto do
       aplicativo (inclusive a aplicação ao vivo) continuar valendo. */
    const gal=el.querySelector('.ptgal'), sel=el.querySelector('.ce-shape');
    if(gal && sel){
      gal.addEventListener('click',e=>{
        const bt=e.target.closest('.ptgal-i'); if(!bt) return;
        e.preventDefault();
        gal.querySelectorAll('.ptgal-i.on').forEach(x=>x.classList.remove('on'));
        bt.classList.add('on');
        sel.value=bt.dataset.sh;
        sel.dispatchEvent(new Event('input',{bubbles:true}));
        sel.dispatchEvent(new Event('change',{bubbles:true}));
        const pb=el.querySelector('.ce-symbol-params');
        if(pb){const h=ptParamFieldsHTML(bt.dataset.sh,null);pb.innerHTML=h;
          pb.style.display=h?'grid':'none';}
        upd();
        bt.scrollIntoView({block:'nearest'});
      });
      el.addEventListener('input',e=>{if(e.target&&e.target.classList.contains('ce-symbol-param'))upd();});
      /* Mudando cor/espessura, a galeria inteira acompanha — assim o desenho
         de cada opção mostra como o símbolo VAI ficar, não uma cor genérica. */
      const repinta=()=>{
        const co=(el.querySelector('.ce-color')||{}).value||'#f5a524';
        const st2=(el.querySelector('.ce-stroke')||{}).value||co;
        const wt=+((el.querySelector('.ce-weight')||{}).value)||1.5;
        gal.querySelectorAll('.ptgal-i').forEach(bt=>{
          const v=bt.dataset.sh, d=bt.querySelector('.ptgal-d');
          if(d && PT_SYMS[v]) d.innerHTML=ptSVG({shape:v,size:26,rot:0,dip:null,def:PT_SYMS[v]},co,st2,wt);
        });
      };
      let tRep=null;
      ['.ce-color','.ce-stroke','.ce-weight'].forEach(q=>{
        const e=el.querySelector(q);
        if(e) e.addEventListener('input',()=>{ clearTimeout(tRep); tRep=setTimeout(repinta,150); });
      });
    }
    /* galeria de ESTILO DE LINHA da mesma classe */
    const dgal=el.querySelector('.dsgal'), dsel=el.querySelector('.ce-dash');
    if(dgal && dsel){
      const cor=()=>(el.querySelector('.ce-stroke')||el.querySelector('.ce-color')||{}).value||'#111111';
      const esp=()=>el.querySelector('.ce-weight')?.valueAsNumber;
      dsBindGaleria(dgal, dsel, cor, esp);
      let tD=null;
      ['.ce-stroke','.ce-color','.ce-weight'].forEach(q=>{
        const e=el.querySelector(q);
        if(e) e.addEventListener('input',()=>{ clearTimeout(tD); tD=setTimeout(dgal._repinta,150); });
      });
    }
  });
}
function vectorDisclosure(title){
  const details=document.createElement('details'),summary=document.createElement('summary');
  details.className='gm-vector-disclosure';summary.textContent=title;details.append(summary);
  return details;
}

function compactVectorEditor(box,layer){
  const row=box.querySelector('.cls');
  if(!row)return;
  row.classList.add('open','gm-vector-single');
  const body=row.querySelector('.cls-b');
  const preview=document.createElement('div');
  preview.className='gm-vector-preview';
  preview.innerHTML='<span>Amostra</span><span class="gm-vector-sample" aria-hidden="true"></span>';
  body.prepend(preview);
  const sample=preview.lastElementChild;
  const pointPreview=row.querySelector('.ce-prev');
  if(pointPreview){
    const oldContainer=pointPreview.parentElement;
    sample.append(pointPreview);oldContainer.remove();
  }
  const groups=[];
  for(const [gallery,control,title] of [['.ptgal','.ce-shape','Símbolo'],['.dsgal','.ce-dash','Traço']]){
    const grid=row.querySelector(gallery),sel=row.querySelector(control);
    if(!grid||!sel)continue;
    const details=vectorDisclosure(title);
    const value=document.createElement('span');
    details.firstChild.append(value);
    if(sel.previousElementSibling?.matches('label.field'))sel.previousElementSibling.remove();
    grid.before(details);details.append(grid);
    groups.push({value,sel});
  }
  const palette=row.querySelector('.ce-pal').parentElement;
  palette.hidden=true;
  for(const button of row.querySelectorAll('.ce-color-pick')){
    button.setAttribute('aria-expanded','false');
    button.addEventListener('click',()=>{
      const open=palette.hidden||row.dataset.colorTarget!==button.dataset.target;
      palette.hidden=!open;
      for(const b of row.querySelectorAll('.ce-color-pick'))b.setAttribute('aria-expanded',String(open&&b===button));
      if(open)button.parentElement.parentElement.after(palette);
    });
  }
  palette.addEventListener('click',e=>{
    if(!e.target.closest('.ce-sw'))return;
    palette.hidden=true;
    const button=row.querySelector('.ce-color-pick[aria-expanded="true"]');
    if(button){button.setAttribute('aria-expanded','false');button.focus({preventScroll:true});}
  });
  if(layer.gtype==='line'){
    const stroke=row.querySelector('.ce-stroke');
    stroke.previousElementSibling.textContent='Cor da linha';
    row.querySelector('.ce-color').parentElement.hidden=true;
  }
  function update(){
    for(const {value,sel} of groups)value.textContent=sel.selectedOptions[0]?.textContent||'';
    if(pointPreview)return;
    const style=rowStyleValues(row,layer);
    sample.innerHTML=layer.gtype==='line'?dsAmostraSVG(style.dash,style.stroke,style.weight):swatchHTML(layer,style);
  }
  row.addEventListener('input',update);row.addEventListener('change',update);update();
}

function renderLpClasses(rows=null){
  const L=lpLayer; if(!L) return; const s=L.sym;
  const box=document.getElementById('lpClasses'); let html='';
  rows=rows||filteredClassRows(L);
  box.dataset.classFilter=classFilterKey(L);
  box.dataset.classRows=classEditorState(L,rows);
  if(L.gtype==='line'&&!window.GeoMineDimensions?.isLayer(L)){
    const a=window.GeoMineLineArrows?GeoMineLineArrows.style(s):{arrowEnd:'none',arrowSize:3};
    html+=`<div class="card" style="margin-bottom:12px"><div class="gm-campos-empilhados">
      <div><label class="field" for="lpArrowEnd">Seta no final da linha — padrão da camada</label><select class="lp-arrow-end" id="lpArrowEnd">
        <option value="none" ${a.arrowEnd==='none'?'selected':''}>Sem seta</option>
        <option value="open" ${a.arrowEnd==='open'?'selected':''}>Seta aberta →</option>
        <option value="filled" ${a.arrowEnd==='filled'?'selected':''}>Seta preenchida ➤</option>
      </select></div><div><label class="field" for="lpArrowSize">Comprimento da ponta (mm na plotagem)</label><div class="gm-campo-ajuda"><input class="lp-arrow-size" id="lpArrowSize" type="number" min="0.5" max="20" step="0.5" value="${a.arrowSize}"><button type="button" class="gm-prop-info" data-prop-help="" aria-label="Ajuda: Direção da seta" aria-expanded="false"><span aria-hidden="true">i</span><span hidden>A ponta coincide sempre com o último vértice de cada linha, seguindo o sentido do desenho. Não muda a geometria. Categorias podem usar uma configuração própria.</span></button></div></div></div>
      </div>`;
  }
  if((s.mode==='grad'&&s.classes.length)||(s.mode==='cat'&&s.cats.length)){
    if(rows.length){
      html+='<label class="field">'+(s.mode==='cat'?'Valores únicos':'Classes')+' (toque para personalizar)</label>';
      rows.forEach(({c,i,count})=>{html+=clsEditor(i,c,GeoMineNumberFormat.category(L,c),count,L);});
    }else html+='<div class="hint">Nenhuma classe com feições que atendam ao filtro.</div>';
  } else if(s.mode==='single'){
    html+=clsEditor(0,{color:s.color,stroke:s.stroke,hatch:s.hatch,weight:s.weight,fill:s.fill,dash:s.dash},L.name,null,L);
  } else {
    html+='<div class="hint"><button type="button" class="gm-prop-info" data-prop-help="" aria-label="Ajuda: Gerar classes" aria-expanded="false"><span aria-hidden="true">i</span><span hidden>Escolha o campo e toque em "Gerar / regerar classes".</span></button></div>';
  }
  box.innerHTML=html;
  if(s.mode==='single')compactVectorEditor(box,L);
  const arrow=box.querySelector('#lpArrowEnd')?.closest('.card');
  if(arrow){const details=vectorDisclosure('Setas da linha');details.append(arrow);box.append(details);}
  box.querySelectorAll('.cls-h').forEach(h=>h.onclick=()=>h.parentElement.classList.toggle('open'));
  clsBindEditors(box,()=>lpLayer);
  box.querySelectorAll('.ceye').forEach(ey=>ey.addEventListener('click',e=>{
    e.stopPropagation(); const L=lpLayer; if(!L) return;
    const arr=L.sym.mode==='grad'?L.sym.classes:L.sym.cats;
    const c=arr[+ey.dataset.ci]; if(!c) return;
    c.vis=!(c.vis!==false); drawLayer(L); refreshUI(); renderLpClasses(); }));
}
/* Ligações de um editor de classe (clsEditor): paleta para preenchimento ou
   contorno, hachura, tamanho próprio do ponto, galerias de símbolo e de linha.
   Usadas pela janela completa da camada e pela janela resumida da classe. */
function clsBindEditors(box,camada){
  GeoMineStyleSliders.enhance(box);
  box.querySelectorAll('.ce-color-pick').forEach(inp=>{
    inp.addEventListener('click',()=>{
      const cls=inp.closest('.cls'); if(!cls) return;
      cls.dataset.colorTarget=inp.dataset.target;
      cls.querySelectorAll('.ce-color-pick').forEach(b=>{
        const ativo=b===inp; b.classList.toggle('active',ativo); b.setAttribute('aria-pressed',ativo?'true':'false');
      });
    });
    inp.addEventListener('input',()=>{
      inp.style.background=inp.value; inp.title=(inp.dataset.target==='stroke'?'Contorno: ':'Preenchimento: ')+inp.value;
      if(inp.classList.contains('ce-color')) inp.closest('.cls').querySelector('.sw').style.background=inp.value;
    });
  });
  // A cor é aplicada ao alvo escolhido acima, sem abrir a paleta secundária do navegador.
  const populate=cls=>{const p=cls?.querySelector('.ce-pal[data-palette-pending]');if(p){p.innerHTML=paletaSwatches();p.removeAttribute('data-palette-pending');}};
  box.querySelectorAll('.cls').forEach(cls=>{if(cls.classList.contains('open'))populate(cls);cls.querySelector('.cls-h')?.addEventListener('click',()=>{if(cls.classList.contains('open'))populate(cls);});});
  if(!box._paletteClick){box._paletteClick=e=>{const btn=e.target.closest('.ce-sw');if(!btn||!box.contains(btn))return;const cls=btn.closest('.cls');if(!cls)return;const stroke=cls.dataset.colorTarget==='stroke',inp=cls.querySelector(stroke?'.ce-stroke':'.ce-color');if(inp){inp.value=btn.dataset.cor;inp.dispatchEvent(new Event('input',{bubbles:true}));}const sw=cls.querySelector('.sw');if(sw&&!stroke)sw.style.background=btn.dataset.cor;e.preventDefault();};box.addEventListener('click',box._paletteClick);}
  box.querySelectorAll('.ce-hatch').forEach(sel=>sel.addEventListener('change',()=>{
    const gap=sel.closest('.cls').querySelector('.ce-hatch-spacing-row');
    if(gap)gap.style.display=['solid','none',''].includes(sel.value)?'none':'';
    const sw=sel.closest('.cls').querySelector('.sw'); if(!sw) return;
    if(sel.value==='none'){
      const stroke=sel.closest('.cls').querySelector('.ce-stroke');
      sw.style.background='#fff';
      sw.innerHTML=`<svg width="100%" height="100%" viewBox="0 0 10 10" preserveAspectRatio="none" style="position:absolute;inset:0"><rect x="0.5" y="0.5" width="9" height="9" fill="none" stroke="${stroke?stroke.value:'#888'}" stroke-width="1"/><line x1="0" y1="10" x2="10" y2="0" stroke="#e05252" stroke-width="1.2"/></svg>`;
      sw.style.position='relative'; sw.style.overflow='hidden';
    } else {
      const col=sel.closest('.cls').querySelector('.ce-color');
      sw.innerHTML=''; sw.style.background=col?col.value:'#888';
    }
  }));
  box.querySelectorAll('.ce-size-own').forEach(ch=>{
    const inp=ch.closest('.cls').querySelector('.ce-size');
    const sync=()=>{if(inp)inp.disabled=!ch.checked;};
    sync();
    ch.addEventListener('change',()=>{
      if(inp&&!ch.checked)inp.value=String(ptSizePx(ptCfg(camada()).size,14));
      sync();
    });
  });
  lpBindPtPreview(box);
  for(const row of box.querySelectorAll('.cls'))row._styleValues=rowStyleValues(row,camada());
}
/* Origem do arquivo, formatada. Navegadores não entregam o caminho absoluto do
   disco (sandbox) — mostramos o nome do arquivo, a pasta relativa (quando a
   importação vem de uma pasta), o tamanho e a data de importação.            */
function srcHTML(o,clicavel){
  if(!o) return 'Origem: <b>—</b> (camada criada no app)';
  const kb=o.size?(o.size>1048576?(o.size/1048576).toFixed(1)+' MB':(o.size/1024).toFixed(0)+' kB'):'';
  const dt=o.at?new Date(o.at).toLocaleString('pt-BR'):'';
  const cam=o.path? o.path : o.file;
  const nome=esc(cam||'—');
  const arq=clicavel
    ? `<button type="button" data-open-src style="border:0;background:transparent;padding:0;color:var(--cyan);font:inherit;font-weight:700;text-decoration:underline;cursor:pointer" title="Mostrar o arquivo na janela do sistema">${nome}</button>`
    : `<b>${nome}</b>`;
  return `Arquivo: ${arq}${kb?' · '+kb:''}${dt?'<br>Importado em: '+dt:''}`;
}
function lpInfoHTML(L){
  const s=L.sym; const t=layerTotals(L);
  let info=`${srcHTML(L.src,true)}<br>CRS: <b>${CRS_LABELS[L.crs]||L.crs}</b><br>Campos: ${L.fields.map(f=>esc(f.name)).join(', ')||'—'}<br>`;
  if(L.gtype==='polygon') info+=`Área total: <b>${fmtArea(t.area)}</b> (medida em ${S.workCRS})<br>`;
  if(L.gtype==='line') info+=`Comprimento total: <b>${fmtLen(t.comp)}</b><br>`;
  info+=`Classificação: <b>${s.mode==='single'?'símbolo único':s.mode==='grad'?'graduada por "'+s.field+'"':'categorizada por "'+s.field+'"'}</b>`;
  if(L.attrFilter&&L.attrFilter.enabled!==false&&L.attrFilter.field)
    info+=`<br>Filtro ativo: <b>${attrFilterCount(L).toLocaleString('pt-BR')} de ${L.features.length.toLocaleString('pt-BR')} feições visíveis</b>`;
  info+=selectedDimensionsHTML(L);
  return info;
}
/* Ações que dependem da seleção ou do tipo da camada. Ficam visíveis no corpo
   da janela (#lpAcoes): o painel do botão i guarda só o que se lê. */
function lpAcoesHTML(L){
  let html=featureContinueHTML(L);
  const ownStyles=(L.features||[]).filter(f=>window.GeoMineFeatureStyleBrush?.has(L,f)).length;
  if(ownStyles) html+=`<button type="button" class="tbtn" data-feature-style-reset title="Remove os estilos individuais; cada feição volta à simbologia ou classificação da camada">Restaurar estilo da camada em todas as feições (${ownStyles})</button>`;
  html+=window.GeoMineGeology?.boreholeProperties?.layerActionsHTML(L)||'';
  return html;
}
/* Preenche o painel do i e a faixa de ações, e religa os botões das duas. */
function lpInfoRender(L){
  GeoMineFichaBarragem.preencher(document.getElementById('lpFichaBarragem'),L);
  const info=document.getElementById('lpInfo'), acoes=document.getElementById('lpAcoes');
  if(info){
    info.innerHTML=lpInfoHTML(L);
    const b=info.querySelector('[data-open-src]');
    if(b) b.onclick=()=>abreLocalFonteCamada(L);
  }
  if(acoes){
    acoes.innerHTML=lpAcoesHTML(L);
    bindFeatureContinue(acoes,L);
    window.GeoMineGeology?.boreholeProperties?.bindLayerActions(acoes,L);
  }
}
const blockLayerProperties=(()=>{
  const byId=id=>document.getElementById(id);
  const graphics=()=>window.GeoMineModeling.graphics;
  let layer=null, initialized=false;

  function status(message=''){
    const box=byId('lpBlockStatus');
    box.textContent=message;
    box.hidden=!message;
  }

  function showConstraints(target){
    const box=byId('lpBlockConstraints'),api=graphics().constraints;
    const modeButtons=Array.from(box.querySelectorAll('[data-constraint-mode]'));
    const inputs={lower:byId('lpBlockLower'),upper:byId('lpBlockUpper'),solid:byId('lpBlockSolid')};
    const apply=byId('lpBlockApplyConstraints'),cancel=byId('lpBlockCancelConstraints');
    const statusBox=byId('lpBlockConstraintStatus');
    const format=new Intl.NumberFormat('pt-BR');
    let saved={},mode='',busy=false;
    const ruleList=byId('lpBlockGradeRules'),addRule=byId('lpBlockAddGrade');
    let rowId=0;
    const operators=[
      ['>','Maior que (>)'],['>=','Maior ou igual (≥)'],['<','Menor que (<)'],
      ['<=','Menor ou igual (≤)'],['=','Igual (=)'],['between','Entre (inclusive)']
    ];
    const rows=()=>Array.from(ruleList.querySelectorAll('.lp-block-grade-rule'));
    const field=(row,key)=>row.querySelector('[data-grade-'+key+']');
    const decimalText=value=>String(value??'').replace('.',',');
    function comparable(rules){
      const normalize=value=>String(value??'').trim().replace(',','.');
      return JSON.stringify((rules||[]).map(r=>[r.attribute,r.op,normalize(r.value),r.op==='between'?normalize(r.max):'']));
    }
    function readRules(){
      return rows().map(row=>{
        const attribute=field(row,'field').value,op=field(row,'op').value;
        const rule={attribute,op,value:field(row,'value').value.trim()};
        if(op==='between')rule.max=field(row,'max').value.trim();
        return rule;
      });
    }
    function addRuleRow(rule,focus=false){
      const row=document.createElement('div');
      row.className='lp-block-grade-rule';
      row.innerHTML='<div class="lp-rule-head"><label>Atributo<select data-grade-field></select></label>'+
        '<button type="button" class="tbtn" data-grade-remove title="Remover critério" aria-label="Remover critério">×</button></div>'+
        '<div class="lp-rule-compare"><label>Condição<select data-grade-op></select></label>'+
        '<label>Valor<input type="text" inputmode="decimal" autocomplete="off" data-grade-value></label>'+
        '<label hidden>Até<input type="text" inputmode="decimal" autocomplete="off" data-grade-max></label></div>';
      const attribute=field(row,'field'),op=field(row,'op'),v=field(row,'value'),max=field(row,'max');
      attribute.id='lpBlockGradeField'+(++rowId);op.id='lpBlockGradeOp'+rowId;
      options(attribute,saved.attributes,rule?.attribute,'Escolher atributo');
      op.replaceChildren(...operators.map(([key,name])=>new Option(name,key)));
      op.value=rule?.op||'>';
      v.value=decimalText(rule?.value);max.value=decimalText(rule?.max);
      function syncOp(){max.parentElement.hidden=op.value!=='between';}
      syncOp();
      for(const input of [attribute,op,v,max]){
        const event=input.tagName==='SELECT'?'change':'input';
        input.addEventListener(event,()=>{syncOp();controls();setStatus();});
      }
      field(row,'remove').onclick=()=>{row.remove();controls();setStatus();addRule.focus();};
      ruleList.appendChild(row);
      if(focus)requestAnimationFrame(()=>(row.querySelector('button[data-gm-abrir="'+attribute.id+'"]')||attribute).focus());
    }
    addRule.onclick=()=>{addRuleRow(null,true);controls();setStatus();};
    const selectedMode=s=>s.lower||s.upper?(s.solid?'both':'between'):(s.solid?'inside':'none');
    const useSurface=()=>mode==='between'||mode==='both',useBody=()=>mode==='inside'||mode==='both';
    function setStatus(text=''){statusBox.textContent=text;statusBox.hidden=!text;}
    function fields(){
      return {lower:useSurface()?inputs.lower.value:'',upper:useSurface()?inputs.upper.value:'',solid:useBody()?inputs.solid.value:'',rules:readRules()};
    }
    function controls(){
      const values=fields();
      const changed=mode!==selectedMode(saved)||['lower','upper','solid'].some(k=>values[k]!==String(saved[k]||''))||
        comparable(values.rules)!==comparable(saved.rules);
      const hasAttributes=(saved.attributes||[]).some(a=>!a.missing);
      addRule.disabled=busy||!hasAttributes;
      byId('lpBlockGradeEmpty').hidden=hasAttributes;
      byId('lpBlockGradeHint').hidden=!values.rules.length;
      ruleList.querySelectorAll('select,input,button[data-grade-remove]').forEach(input=>input.disabled=busy);
      byId('lpBlockSurfaceBounds').hidden=!useSurface();
      byId('lpBlockBodyBound').hidden=!useBody();
      for(const b of modeButtons){
        b.setAttribute('aria-pressed',String(b.dataset.constraintMode===mode));
        b.disabled=busy;
      }
      Object.values(inputs).forEach(s=>s.disabled=busy);
      cancel.disabled=busy||!changed;
      // Reaplicar a mesma seleção permite atualizar a geometria após editar uma fonte.
      apply.disabled=busy||(!changed&&mode==='none'&&!values.rules.length);
      for(const sel of [inputs.lower,inputs.upper,inputs.solid])sel.removeAttribute('aria-invalid');
    }
    function options(input,choices,current,prompt){
      const clear=new Option(prompt,'');
      const rows=(choices||[]).map(entry=>{
        const option=new Option(entry.label,entry.value);
        option.disabled=!!entry.missing;
        return option;
      });
      if(current&&!rows.some(o=>o.value===current)){
        const missing=new Option('Fonte indisponível · '+current,current);missing.disabled=true;rows.push(missing);
      }
      input.replaceChildren(clear,...rows);input.value=current||'';
    }
    function load(state){
      saved=state;mode=selectedMode(saved);
      ruleList.replaceChildren();rowId=0;
      for(const rule of state.rules||[])addRuleRow(rule);
      options(inputs.lower,state.surfaces,saved.lower,'Escolher superfície inferior');
      options(inputs.upper,state.surfaces,saved.upper,'Escolher superfície superior');
      options(inputs.solid,state.solids,saved.solid,'Escolher corpo ou sólido');
      byId('lpBlockEligible').textContent=format.format(state.eligible)+' de '+format.format(state.total);
      const other=byId('lpBlockConstraintOther'),others=(state.other||[]).map(v=>typeof v==='string'?v:v.label||v.name).filter(Boolean);
      other.textContent=others.length?'Outras restrições do modelo: '+others.join(', '):'';other.hidden=!others.length;
      const list=byId('lpBlockConstraintWarnings');
      const items=(state.warnings||[]).map(msg=>{const li=document.createElement('li');li.textContent=msg;return li;});
      list.replaceChildren(...items);list.hidden=!items.length;
      controls();setStatus();
    }
    function failField(key,message){
      const input=inputs[key];input.setAttribute('aria-invalid','true');
      (input.parentElement.querySelector('button.gm-escolha-abrir')||input).focus();
      setStatus(message);
    }
    for(const b of modeButtons)b.onclick=()=>{
      mode=b.dataset.constraintMode;controls();setStatus();
    };
    for(const input of Object.values(inputs))input.onchange=()=>{controls();setStatus();};
    cancel.onclick=()=>{
      try{load(api.read(target));}catch(error){setStatus(error.message);}
    };
    apply.onclick=async()=>{
      if(busy||target!==layer||!S.layers.includes(target))return;
      const draft=fields();
      if(useSurface()){
        if(!draft.lower)return failField('lower','Escolha a superfície inferior.');
        if(!draft.upper)return failField('upper','Escolha a superfície superior.');
        if(draft.lower===draft.upper)return failField('upper','Escolha duas superfícies diferentes.');
      }
      if(useBody()&&!draft.solid)return failField('solid','Escolha um corpo fechado.');
      for(const [idx,rule] of draft.rules.entries()){
        const row=rows()[idx];
        if(!rule.attribute){setStatus('Escolha o atributo do critério.');(row.querySelector('.gm-escolha-abrir')||field(row,'field')).focus();return;}
        if(!rule.value||(rule.op==='between'&&!rule.max)){
          setStatus('Informe '+(rule.op==='between'?'os dois limites do intervalo.':'o valor do critério.'));
          field(row,!rule.value?'value':'max').focus();return;
        }
      }
      busy=true;controls();setStatus('Verificando os centros dos blocos…');
      try{
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        if(target!==layer||!S.layers.includes(target))return;
        const value=await api.apply(target,draft);
        if(target!==layer)return;
        busy=false;load(value);setStatus('Restrições aplicadas.');
      }catch(error){
        if(target===layer){busy=false;controls();setStatus(error.message);}
      }
    };
    try{load(api.read(target));}catch(error){
      mode='none';busy=true;controls();byId('lpBlockEligible').textContent='—';setStatus(error.message);
    }
  }


  function selectTab(tab){
    const host=byId('lpBlockUI');
    for(const button of host.querySelectorAll('[data-block-tab]')){
      const active=button.dataset.blockTab===tab;
      button.classList.toggle('on',active);
      button.setAttribute('aria-pressed',String(active));
      byId('lpBlock'+button.dataset.blockTab).hidden=!active;
    }
    if(tab==='Labels')window.GeoMineBlockLabels.render(byId('lpBlockLabels'),layer);
    if(tab==='Constraints')showConstraints(layer);
    status();
    host.parentElement.scrollTop=0;
  }

  function makeClassRow(entry){
    const row=document.createElement('div');
    row.className='lp-block-class-grid';
    row.dataset.index=entry.index;
    const eye=document.createElement('input');
    eye.type='checkbox'; eye.dataset.classVisible='';
    const color=document.createElement('input');
    color.type='color'; color.dataset.classColor='';
    const range=document.createElement('span');
    const name=document.createElement('input');
    name.type='text'; name.dataset.classLabel=''; name.autocomplete='off';
    row.append(eye,color,range,name);
    return row;
  }

  function updateClasses(state,reset){
    byId('lpBlockClassCard').hidden=!state.classes.length;
    byId('lpBlockRangeTitle').textContent=state.mode==='cat'?'Valor':'Faixa';
    const list=byId('lpBlockClasses');
    if(reset||list.childElementCount!==state.classes.length){
      list.replaceChildren(...state.classes.map(makeClassRow));
    }
    state.classes.forEach((entry,i)=>{
      const [eye,color,range,name]=list.children[i].children;
      eye.checked=entry.visible;
      eye.setAttribute('aria-label','Mostrar classe '+entry.label);
      eye.title='Mostrar classe '+entry.label;
      color.value=entry.color;
      color.setAttribute('aria-label','Cor da classe '+entry.label);
      color.title='Cor da classe '+entry.label;
      range.textContent=entry.range;
      name.value=entry.label;
      name.setAttribute('aria-label','Nome na legenda de '+entry.range);
      name.title='Nome na legenda de '+entry.range;
    });
  }

  let dismissAttributePicker=null;

  function blockAttributeLabel(a){
    const label=String(a.label||a.value||'Cor única');
    return a.unit&&!label.includes('('+a.unit+')')?label+' ('+a.unit+')':label;
  }

  function blockAttributeChoices(state){
    const list=state.attributeOptions||state.attributes.map(name=>({value:name,label:name,group:'Atributos do modelo'}));
    if(list.some(a=>a.value===''))return list;
    const stored=list.filter(a=>a.group==='Modelo');
    const hint=list.some(a=>a.requiresEstimate)?'':!stored.length?'Esta grade não tem valores de atributos por bloco.':
      stored.every(a=>a.kind==='class')?'Esta grade contém apenas classificação por bloco.':'';
    return [{value:'',label:'Cor única',group:'',description:hint},...list];
  }

  function chooseBlockAttribute(keyboard){
    if(dismissAttributePicker||!S.layers.includes(layer))return;
    const target=layer,trigger=byId('lpBlockAttributePicker'),data=graphics().read(target);
    const choices=blockAttributeChoices(data),dialog=document.createElement('dialog');
    dialog.id='lpBlockAttrDialog';dialog.className='modal-bg on';
    dialog.setAttribute('aria-labelledby','lpBlockAttrTitle');
    dialog.innerHTML='<div class="modal"><div class="modal-h"><b id="lpBlockAttrTitle">Colorir por</b><span style="flex:1"></span><button type="button" class="tbtn" aria-label="Fechar">✕</button></div>'+
      '<div class="modal-b"><input id="lpBlockAttrSearch" type="search" autocomplete="off" aria-label="Buscar atributo" placeholder="Buscar atributo ou campanha…">'+
      '<div id="lpBlockAttrOptions"></div><p class="hint" id="lpBlockAttrEmpty" hidden>Nenhum atributo encontrado.</p></div></div>';
    const search=dialog.querySelector('input'),list=dialog.querySelector('#lpBlockAttrOptions'),close=dialog.querySelector('button');
    const clean=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();
    const source=a=>typeof a.campaign==='string'?a.campaign:a.campaign?.name||'';
    function detail(a){
      const campaign=source(a),description=a.description||'';
      return campaign&&description&&!clean(description).includes(clean(campaign))
        ?campaign+' · '+description:description||campaign;
    }

    function dismiss(focus=true){
      dismissAttributePicker=null;
      window.removeEventListener('keydown',escape,true);
      trigger.setAttribute('aria-expanded','false');trigger.removeAttribute('aria-controls');
      if(dialog.open)dialog.close();
      dialog.remove();
      if(focus&&target===layer&&byId('lpModal').classList.contains('on'))trigger.focus({preventScroll:true});
    }
    function escape(e){
      if(e.key==='Escape'&&!e.isComposing){e.preventDefault();e.stopImmediatePropagation();dismiss();}
    }
    async function choose(a){
      if(layer!==target||!S.layers.includes(target)){dismiss(false);return;}
      dismiss(!a.requiresEstimate);
      if(!a.requiresEstimate){update({attribute:a.value});return;}
      try{
        const opened=await graphics().estimateFrom(target,a.value);
        if(opened!==false&&layer===target)byId('lpClose').click();
      }catch(error){
        status(error.message||'Não foi possível abrir a estimativa para esta camada.');
        trigger.focus({preventScroll:true});
      }
    }
    function row(a){
      const button=document.createElement('button');
      button.className='gm-open-source';button.type='button';button.dataset.attributeValue=a.value;
      if(a.requiresEstimate)button.dataset.estimate='';
      else button.setAttribute('aria-pressed',String(data.attribute===a.value));
      const text=document.createElement('span'),title=document.createElement('b'),hint=document.createElement('small');
      title.textContent=blockAttributeLabel(a);
      hint.textContent=detail(a);
      text.append(title);if(hint.textContent)text.append(hint);
      button.append(text);
      if(a.requiresEstimate){
        const action=document.createElement('span');
        action.className='lp-block-estimate-action';action.textContent='Estimar ›';button.append(action);
      }else if(data.attribute===a.value){
        const mark=document.createElement('span');mark.className='gm-open-arrow';mark.ariaHidden='true';mark.textContent='✓';button.append(mark);
      }
      button.onclick=()=>choose(a);
      return button;
    }
    function filter(){
      const term=clean(search.value),groups=new Map();
      for(const a of choices){
        if(!clean([a.label,a.group,a.unit,source(a),a.description].filter(Boolean).join(' ')).includes(term))continue;
        const group=a.group||'';
        if(!groups.has(group))groups.set(group,[]);
        groups.get(group).push(a);
      }
      const frag=document.createDocumentFragment();
      for(const [name,options] of groups){
        const group=document.createElement('div');
        group.className='lp-block-attr-group';group.setAttribute('role','group');
        if(name){
          group.setAttribute('aria-label',name);
          const title=document.createElement('div');title.className='lp-block-group-name';title.textContent=name;
          group.append(title);
        }
        for(const option of options)group.append(row(option));
        frag.append(group);
      }
      list.replaceChildren(frag);
      dialog.querySelector('#lpBlockAttrEmpty').hidden=groups.size>0;
      list.scrollTop=0;
    }
    close.onclick=()=>dismiss();
    dialog.oncancel=e=>{e.preventDefault();dismiss();};
    dialog.onclick=e=>{if(e.target===dialog)dismiss();};
    search.oninput=filter;
    dialog.onkeydown=e=>{
      if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
      const rows=Array.from(list.querySelectorAll('button')),index=rows.indexOf(e.target);
      if((e.key==='ArrowDown'||e.key==='ArrowUp')&&rows.length){
        e.preventDefault();const next=index<0?(e.key==='ArrowDown'?0:rows.length-1):Math.max(0,Math.min(rows.length-1,index+(e.key==='ArrowDown'?1:-1)));
        rows[next].focus();
      }else if(e.key==='Enter'&&e.target===search){e.preventDefault();rows[0]?.click();}
    };
    filter();dismissAttributePicker=dismiss;
    trigger.setAttribute('aria-expanded','true');trigger.setAttribute('aria-controls',dialog.id);
    (keyboard?search:close).autofocus=true;
    document.body.append(dialog);dialog.showModal();
    (keyboard?search:close).focus({preventScroll:true});window.addEventListener('keydown',escape,true);
  }

  function paint(state,rebuild=false){
    byId('lpName').textContent=state.name;
    byId('lpGeometryType').textContent=state.name.trim().toLocaleLowerCase('pt-BR')==='modelo de blocos'
      ?'Propriedades gráficas':'Modelo de blocos';
    byId('lpBlockName').value=state.name;
    const select=byId('lpBlockAttribute');
    if(rebuild||!Array.from(select.options).some(o=>o.value===state.attribute)){
      const available=blockAttributeChoices(state).filter(a=>!a.requiresEstimate);
      select.replaceChildren(...available.map(a=>new Option(blockAttributeLabel(a),a.value)));
    }
    const current=Array.from(select.options).find(o=>o.value===state.attribute);
    byId('lpBlockAttrCurrent').textContent=current?.textContent||state.attribute||'Cor única';
    const attributeChanged=select.dataset.attribute!==state.attribute;
    select.value=select.dataset.attribute=state.attribute;
    byId('lpBlockBaseColor').hidden=state.mode!=='single';
    byId('lpBlockColor').value=state.color;
    byId('lpBlockOpacity').value=Math.round(100*state.opacity);
    byId('lpBlockOpacityValue').textContent=byId('lpBlockOpacity').value+'%';
    updateClasses(state,rebuild||attributeChanged);
    for(const input of byId('lpBlockFilter').querySelectorAll('[data-block-filter]')){
      const key=input.dataset.blockFilter;
      input.value=state.view[key]??'';
      if(key==='min'||key==='max')input.disabled=!state.attribute;
    }
    byId('lpBlockFilterAttribute').textContent=state.attribute?(current?.textContent||state.attribute):'Escolha um atributo em Simbologia.';
    byId('lpBlockZoom').textContent=S._view==='cava2'?'Ver na Cava':'Ver na planta';
  }

  function update(patch){
    try{
      paint(graphics().set(layer,patch));
      status();
    }catch(error){
      if(S.layers.includes(layer))paint(graphics().read(layer));
      status(error.message);
    }
  }

  function bind(){
    const ui=byId('lpBlockUI');
    for(const btn of ui.querySelectorAll('[data-block-tab]'))btn.onclick=()=>selectTab(btn.dataset.blockTab);
    byId('lpBlockName').onchange=e=>update({name:e.target.value});
    byId('lpBlockAttributePicker').onclick=e=>chooseBlockAttribute(e.detail===0);
    byId('lpBlockAttribute').onchange=e=>update({attribute:e.target.value});
    byId('lpBlockColor').onchange=e=>update({color:e.target.value});
    byId('lpBlockOpacity').oninput=e=>{byId('lpBlockOpacityValue').textContent=e.target.value+'%';};
    byId('lpBlockOpacity').onchange=e=>update({opacity:+e.target.value/100});
    byId('lpBlockClasses').onchange=e=>{
      const row=e.target.closest('[data-index]');
      if(!row)return;
      const classIndex=Number(row.dataset.index);
      if(e.target.matches('[data-class-color]'))update({classIndex,color:e.target.value});
      if(e.target.matches('[data-class-label]'))update({classIndex,label:e.target.value});
      if(e.target.matches('[data-class-visible]'))update({classIndex,visible:e.target.checked});
    };
    byId('lpBlockFilter').onchange=e=>{
      const key=e.target.dataset.blockFilter;
      if(!key)return;
      if(e.target.validity.badInput){paint(graphics().read(layer));status('Informe um número válido para o filtro.');return;}
      update({view:{[key]:e.target.value}});
    };
    byId('lpBlockClearFilters').onclick=()=>{
      const view={};
      for(const input of byId('lpBlockFilter').querySelectorAll('[data-block-filter]'))view[input.dataset.blockFilter]='';
      update({view});
    };
    ui.addEventListener('keydown',e=>{
      if(e.key==='Enter'&&!e.isComposing&&e.target.matches('#lpBlockName, [data-class-label], [data-block-filter]')){
        e.preventDefault();e.stopPropagation();e.target.blur();
      }
    });
    byId('lpBlockAdvanced').onclick=()=>{
      if(!S.layers.includes(layer))return;
      const modelId=layer._geology.modelId;
      byId('lpClose').click();
      window.GeoMineModeling.open('blocks',{modelId,layerProperties:true});
    };
    byId('lpBlockView3D').onclick=()=>{
      const target=layer;
      if(!target||!S.layers.includes(target))return;
      byId('lpClose').click();v3VerCamadaGeologica(target);
    };
    byId('lpBlockZoom').onclick=()=>{
      if(!S.layers.includes(layer))return;
      const target=layer;
      treeSetDisplayVisibility({t:'L',id:target.id,o:target},true);
      byId('lpClose').click();refreshUI();
      if(S._view==='cava2')zoomArvoreNaCava(layerBounds(target));
      else{switchView('map');drawLayer(target);fitLayer(target);}
    };
    initialized=true;
  }

  function leave(){
    dismissAttributePicker?.(false);
    byId('lpModal').removeAttribute('data-block-properties');
    layer=null;
  }

  function open(target){
    let state;
    try{state=graphics().read(target);}catch(error){toast(error.message);return;}
    lpLayer=null;
    layer=target;
    if(!initialized)bind();
    const modal=byId('lpModal');
    modal.setAttribute('data-block-properties','');
    if(typeof gmpOpen==='function')gmpOpen('lpModal');
    paint(state,true);
    selectTab('Sym');
    modal.classList.add('on');
  }

  return {open,leave};
})();

function openLayerProps(L){
  window.GeoMineFeatureStyleBrush?.cancel();
  blockLayerProperties.leave();
  if(L?._geology?.kind==='surpac-mesh'&&window.GeoMineGeology?.meshes)
    return window.GeoMineGeology.meshes.open(L._geology.meshId);
  if(L?._geology?.kind==='block-model'&&window.GeoMineModeling)
    return blockLayerProperties.open(L);
  lpLayer=L;
  if(typeof gmpOpen==='function') gmpOpen('lpModal');
  document.getElementById('lpRename').value=L.name;
  document.getElementById('lpName').textContent=L.name;
  document.getElementById('lpMeta').textContent=`${L.gtype} · ${L.features.length} feições`;
  lpInfoRender(L);
  lpSyncCtrl();
  renderLpClasses();
  lpFillLabels(L);
  lpFillFilter(L);
  const holes=window.GeoMineGeology?.boreholeProperties?.isLayer(L)===true;
  document.getElementById('lpGeometryType').textContent=holes?'Furos de sonda':({point:'Camada de pontos',line:'Camada de linhas',polygon:'Camada de polígonos'})[L.gtype]||'Camada vetorial';
  document.getElementById('lpPointAdvanced').hidden=L.gtype!=='point';
  lpTab(holes?'holes':'sym');
  document.getElementById('lpModal').classList.add('on');
}
async function abreLocalFonteCamada(L){
  if(!fsApiOK()||!window.showOpenFilePicker||!fsHandlesOK()){toast('O navegador não permite mostrar a pasta deste arquivo.');return;}
  let start='documents';
  if(L&&L.projectFile)try{const ds=await projectDirs(false);if(ds)start=ds.shapes;}catch(e){}
  try{
    await showOpenFilePicker({id:'alagis-vector-source',startIn:start,multiple:true,
      types:[{description:'Dados vetoriais',accept:{'application/octet-stream':['.shp','.dbf','.shx','.zip','.gpkg'],
        'application/geo+json':['.geojson'],'application/json':['.json']}}]});
  }catch(e){if(e&&e.name!=='AbortError')toast('Não foi possível abrir a localização: '+(e.message||e));}
}
/* ---------- aba Rótulos ---------- */
function lpTab(t){
  const holes=window.GeoMineGeology?.boreholeProperties?.isLayer(lpLayer)===true;
  const panel=document.getElementById('lpPaneBoreholes');
  document.getElementById('lpHoleTab').hidden=!holes;
  if(!holes){
    panel.replaceChildren();
    if(t==='holes')t='sym';
  }
  if(t!=='lbl')lpCloseLabelFields(false);
  panel.style.display=t==='holes'?'block':'none';
  if(t==='holes'&&lpLayer)window.GeoMineGeology?.boreholeProperties?.bindCampaign(panel,lpLayer,true);
  document.querySelectorAll('.lptabs .tbtn[data-lpt]').forEach(b=>b.classList.toggle('on', b.dataset.lpt===t));
  document.getElementById('lpPaneSym').style.display = t==='sym'?'block':'none';
  document.getElementById('lpPaneLbl').style.display = t==='lbl'?'block':'none';
  document.getElementById('lpPaneFlt').style.display = t==='flt'?'block':'none';
  if(t==='lbl')document.querySelector('#lpModal .modal-b').scrollTop=0;
}
document.querySelectorAll('.lptabs .tbtn[data-lpt]').forEach(b=>b.onclick=()=>lpTab(b.dataset.lpt));

function lpFilterSuggestions(L,field,dl){
  /* Cada condição adicional possui seu próprio datalist, pois pode usar um
     campo diferente. Sem o parâmetro, mantém o comportamento da 1ª linha. */
  dl=dl||document.getElementById('lpFltSuggestions');if(!dl)return;
  const vals=new Set();
  for(const f of (L.features||[])){
    const v=f&&f.props?f.props[field]:null;
    if(v!=null&&String(v)!=='')vals.add(String(v));
    if(vals.size>=250)break;
  }
  dl.innerHTML=[...vals].sort((a,b)=>a.localeCompare(b,'pt-BR',{numeric:true}))
    .map(v=>`<option value="${esc(v)}"></option>`).join('');
}
function lpFilterSyncOp(){
  const op=document.getElementById('lpFltOp').value;
  const semValor=op==='empty'||op==='notempty';
  document.getElementById('lpFltValues').style.display=semValor?'none':'grid';
  document.getElementById('lpFltValue2Box').style.display=op==='between'?'block':'none';
}
function lpFillFilter(L){
  const q=L.attrFilter||{},fields=attrFilterFields(L),field=document.getElementById('lpFltField');
  field.innerHTML='<option value="">— escolha o campo —</option>'+fields.map(n=>
    `<option value="${esc(n)}" ${q.field===n?'selected':''}>${esc(n)}</option>`).join('');
  document.getElementById('lpFltOp').value=q.op||'eq';
  document.getElementById('lpFltValue').value=q.value??'';
  document.getElementById('lpFltValue2').value=q.value2??'';
  document.getElementById('lpFltCase').checked=!!q.caseSensitive;
  const active=!!(q.enabled!==false&&q.field),n=active?attrFilterCount(L):L.features.length;
  document.getElementById('lpFltStatus').textContent=n.toLocaleString('pt-BR')+' de '+L.features.length.toLocaleString('pt-BR')+' visíveis';
  document.getElementById('lpFltClear').disabled=!active;
  lpFilterSuggestions(L,q.field||field.value);
  lpFilterSyncOp();
}
function syncOpenAttributeTable(L){
  if(document.getElementById('attrPanel')?.classList.contains('open')&&attrView?.layer===L&&!attrView.selection)
    openAttr(undefined,{layer:L});
}
function lpApplyFilter(rules=[],join='and'){
  const L=lpLayer;if(!L)return;
  if(typeof canEditLayer==='function'&&!canEditLayer(L,false)){canEditLayer(L,true);return;}
  const field=document.getElementById('lpFltField').value,op=document.getElementById('lpFltOp').value,
    value=document.getElementById('lpFltValue').value,value2=document.getElementById('lpFltValue2').value,
    caseSensitive=document.getElementById('lpFltCase').checked;
  if(!field){toast('Escolha o campo que será filtrado');return;}
  if(!['empty','notempty'].includes(op)&&String(value).trim()===''){toast('Informe o valor do filtro');return;}
  if(op==='between'&&String(value2).trim()===''){toast('Informe os valores inicial e final');return;}
  delete L.attrFilterRules;delete L.attrFilterLogic;
  L.attrFilter={enabled:true,field,op,value,value2,caseSensitive,...(rules.length?{rules,join}:{})};
  if(S.selFeat&&S.selFeat.layerId===L.id&&!attrFilterMatch(L,L.features[S.selFeat.idx])){S.selFeat=null;try{highlightSel();}catch(e){}}
  S.msel.items=(S.msel.items||[]).filter(it=>{const X=S.layers.find(x=>x.id===it.layerId),f=X&&X.features[it.idx];return X&&f&&attrFilterMatch(X,f);});
  try{mselHL();mselCount();}catch(e){}
  drawLayer(L);refreshUI();layoutSeVisivel();lpFillFilter(L);syncOpenAttributeTable(L);
  lpInfoRender(L);
  document.getElementById('lpMeta').textContent=`${L.gtype} · ${attrFilterCount(L)} de ${L.features.length} feições`;
  toast('Filtro aplicado: '+attrFilterCount(L).toLocaleString('pt-BR')+' de '+L.features.length.toLocaleString('pt-BR')+' feições');
}
function lpClearFilter(){
  const L=lpLayer;if(!L)return;
  if(typeof canEditLayer==='function'&&!canEditLayer(L,false)){canEditLayer(L,true);return;}
  delete L.attrFilter;delete L.attrFilterRules;delete L.attrFilterLogic;
  drawLayer(L);refreshUI();layoutSeVisivel();lpFillFilter(L);syncOpenAttributeTable(L);
  lpInfoRender(L);
  document.getElementById('lpMeta').textContent=`${L.gtype} · ${L.features.length} feições`;
  toast('Filtro removido — todas as feições estão visíveis');
}
document.getElementById('lpFltField').onchange=e=>{if(lpLayer)lpFilterSuggestions(lpLayer,e.target.value);};
document.getElementById('lpFltOp').onchange=lpFilterSyncOp;
document.getElementById('lpFltApply').onclick=lpApplyFilter;
document.getElementById('lpFltClear').onclick=lpClearFilter;

const LB_IDS={lbFont:'font', lbStyle:'style', lbSize:'size', lbColor:'color', lbHalo:'halo',
  lbHaloW:'haloW', lbPlace:'place', lbAnchor:'anchor', lbDx:'dx', lbDy:'dy',
  lbCase:'case', lbDec:'dec', lbPre:'pre', lbSuf:'suf', lbRep:'rep', lbSep:'sep',
  lbFltF:'fltF', lbFltV:'fltV', lbFltLen:'fltLen'};

function lpFormulaExpr(){const e=document.getElementById('lbFormula');return e?String(e.value||'').trim():'';}
function lpFormulaInsere(txt){
  const e=document.getElementById('lbFormula');if(!e||!txt)return;
  const a=Number.isInteger(e.selectionStart)?e.selectionStart:e.value.length,
    b=Number.isInteger(e.selectionEnd)?e.selectionEnd:a;
  e.value=e.value.slice(0,a)+txt+e.value.slice(b);
  const dentro=txt.indexOf('(')>=0?txt.indexOf('(')+1:txt.length;
  e.focus();e.setSelectionRange(a+dentro,a+dentro);lpPreview();lpOptsAtivo(true);
}
function lpLabelRepBoxSync(L,place){
  window.GeoMineDimensions?.syncPlacement(L,place);
  const box=document.getElementById('lbCurvaBox');
  if(!box)return;
  /* Linhas podem repetir o rótulo em qualquer posição. Para polígonos, o
     controle continua disponível somente quando o perímetro é a referência. */
  const mostra=!!L&&(L.gtype==='line'||(L.gtype==='polygon'&&place==='curva'));
  box.style.display=mostra?'':'none';
  document.getElementById('lbLineOrientation').hidden=!L || L.gtype==='point';
  if(!L)return;
  const c=labelCfg(L);
  document.getElementById('lbRot').value=String(c.rot??'1')!=='0' &&
    (window.GeoMineDimensions?.isLayer(L)||place==='curva'||(L.gtype==='line' && +document.getElementById('lbRep').value>0))?'1':'0';
}
function lpFillLabelFields(L, campos) {
  const picker = document.getElementById('lbField');
  const list = document.getElementById('lbFieldOptions');
  picker.open = false;
  list.replaceChildren();
  function addOption(kind, text, value) {
    const row = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.dataset.kind = kind;
    input.value = value;
    row.append(input, document.createTextNode(text));
    list.append(row);
  }
  addOption('none', 'Sem rótulo', '');
  addOption('formula', 'Fórmula', '');
  const geometric = new Set(geomCamposDe(L.gtype));
  for (const key of geometric) addOption('field', GEOM_CAMPOS[key], key);
  const attributes = new Set([...campos.map(f => f?.name ?? f), ...labelCampos(L)]
    .filter(name => typeof name === 'string' && name && !geometric.has(name)));
  if (attributes.size) {
    const heading = document.createElement('div');
    heading.className = 'lb-field-group';
    heading.textContent = 'Campos da tabela';
    list.append(heading);
    for (const name of attributes) addOption('field', name, name);
  }
  lpSyncLabelFields(L);
}

function lpSyncLabelFields(L) {
  const config = labelCfg(L);
  const fields = new Set(labelCampos(L));
  const names = [];
  for (const option of document.querySelectorAll('#lbFieldOptions input')) {
    const row = option.parentElement;
    switch (option.dataset.kind) {
      case 'none':
        option.checked = !fields.size && !config.expr;
        break;
      case 'formula':
        row.hidden = !config.expr && !config.savedExpr;
        option.checked = !!config.expr;
        break;
      default:
        option.checked = fields.has(option.value);
        if (option.checked) names.push(row.textContent);
    }
  }
  const summary = document.getElementById('lbFieldValue');
  summary.textContent = config.expr ? 'Fórmula' : names.join(', ') || 'Sem rótulo';
  summary.title = summary.textContent;
}

function lpCloseLabelFields(returnFocus) {
  const picker = document.getElementById('lbField');
  if (!picker.open) return;
  picker.open = false;
  if (returnFocus) picker.querySelector('summary').focus({preventScroll: true});
}
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('#lbField')) lpCloseLabelFields(false);
});
document.getElementById('lbField').addEventListener('keydown', event => {
  if (event.key === 'Escape' && event.currentTarget.open) {
    event.preventDefault();
    event.stopPropagation();
    lpCloseLabelFields(true);
  }
});
document.getElementById('lbField').addEventListener('focusout', event => {
  if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) lpCloseLabelFields(false);
});

document.getElementById('lbFieldOptions').addEventListener('change', event => {
  const option = event.target, kind = option.dataset.kind, L = lpLayer;
  if (!kind || !L) return;
  if (!canEditLayer(L, true)) { lpSyncLabelFields(L); return; }
  const box = event.currentTarget, config = labelCfg(L), formula = document.getElementById('lbFormula');
  if (kind === 'none' || (kind === 'formula' && !option.checked)) {
    // The previous expression is available again under “Fórmula”.
    if (config.expr) config.savedExpr = config.expr;
    config.expr = '';
    formula.value = '';
    if (kind === 'none') {
      for (const field of box.querySelectorAll('[data-kind=field]')) field.checked = false;
      lpCloseLabelFields(true);
    }
  } else if (kind === 'formula') {
    const value = config.savedExpr || '';
    formula.value = value;
    const check = labelFormulaValida(value, L);
    if (!check.ok) {
      lpSyncLabelFields(L); lpPreview(); formula.focus(); return;
    }
    config.expr = value;
    delete config.savedExpr;
  }
  L.labelFields = [...box.querySelectorAll('[data-kind=field]:checked')].map(input => input.value);
  L.labelField = L.labelFields[0] || '';
  const cotas = document.getElementById('lbCotas');
  if (cotas) L.cotasSeg = cotas.checked;
  L._labelExprCache = null;
  lpSyncLabelFields(L);
  lpOptsAtivo(labelAtivo(L) || !!lpFormulaExpr());
  lpPreview();
  drawLayer(L);
  refreshUI();
  layoutSeVisivel();
});

function lpFillLabels(L){
  const c=labelCfg(L);
  const campos=(L.fields&&L.fields.length)? L.fields
    : Object.keys((L.features[0]&&L.features[0].props)||{}).map(n=>({name:n}));
  lpFillLabelFields(L,campos);
  const fx=document.getElementById('lbFormula');if(fx)fx.value=c.expr||'';
  const fxc=document.getElementById('lbFormulaCampo');
  if(fxc){fxc.innerHTML='<option value="">+ Inserir campo…</option>'+geomCamposDe(L.gtype).map(k=>
      `<option value="${k}">${esc(GEOM_CAMPOS[k])}</option>`).join('')+
      campos.map(fd=>`<option value="&quot;${esc(fd.name).replace(/&quot;/g,'&quot;&quot;')}&quot;">${esc(fd.name)}</option>`).join('');
    fxc.onchange=()=>{if(fxc.value)lpFormulaInsere(fxc.value);fxc.value='';};}
  const fxf=document.getElementById('lbFormulaFuncao');if(fxf)fxf.onchange=()=>{if(fxf.value)lpFormulaInsere(fxf.value);fxf.value='';};
  /* Fontes importadas ou coladas podem não existir na lista curta do seletor
     (inclusive variações como Arial, sans-serif). Um select sem essa opção
     ficava vazio e a próxima edição apagava a fonte que acabara de entrar. */
  const font=document.getElementById('lbFont'),defaults=defaultLabelCfg();
  if(font){
    font.querySelectorAll('option[data-layer-font]').forEach(o=>o.remove());
    const family=c.font||defaults.font;
    if(![...font.options].some(o=>o.value===family)){
      const option=document.createElement('option');
      option.value=family;option.textContent=family;option.setAttribute('data-layer-font','');
      font.appendChild(option);
    }
  }
  Object.entries(LB_IDS).forEach(([id,k])=>{ const e=document.getElementById(id); if(e) e.value=c[k]??defaults[k]; });
  document.getElementById('lbFormatDec').value=document.getElementById('lbDec').value;
  document.getElementById('lbMap').checked = c.onMap!==false;
  const unico=document.getElementById('lbUnique'), ehPonto=L.gtype==='point';
  if(unico){unico.checked=ehPonto?false:c.unique!==false;unico.disabled=ehPonto;}
  const unicoRow=document.getElementById('lbUniqueRow');
  const unicoHint=document.getElementById('lbUniqueHint');
  const pontoHint=document.getElementById('lbPointUniqueHint');
  if(unicoRow)unicoRow.hidden=ehPonto;
  if(unicoHint)unicoHint.style.display=ehPonto?'none':'';
  if(pontoHint)pontoHint.style.display=ehPonto?'':'none';
  lpLabelRepBoxSync(L,c.place);
  const ff=document.getElementById('lbFltF');
  if(ff){
    const virt=geomCamposDe(L.gtype).map(k=>`<option value="${k}">▸ ${esc(GEOM_CAMPOS[k])}</option>`).join('');
    ff.innerHTML='<option value="">— rotular todas —</option>'+virt+
      campos.map(fd=>`<option value="${esc(fd.name)}">${esc(fd.name)}</option>`).join('');
    if(c.fltF) ff.value=c.fltF;
    lpFltValores();
    ff.onchange=()=>{ lpFltValores(); };
  }
  const cs=document.getElementById('lbCotas'); if(cs) cs.checked=!!L.cotasSeg;
  lpOptsAtivo(labelAtivo(L)||!!lpFormulaExpr());
  lpPreview();
}
/* Sugestões para o valor do filtro: valores distintos do campo escolhido,
   em ordem e limitados, para não travar em camada com milhares de feições. */
function lpFltValores(){
  const L=lpLayer, dl=document.getElementById('lbFltVals');
  if(!L || !dl) return;
  const campo=(document.getElementById('lbFltF')||{}).value||'';
  if(!campo){ dl.innerHTML=''; return; }
  const vals=new Set();
  for(const f of L.features){
    const v = campo.charAt(0)==='$' ? geomValor(L,f,campo) : (f.props? f.props[campo] : null);
    if(v===null || v===undefined || v==='') continue;
    vals.add(String(v));
    if(vals.size>200) break;                  // teto: a lista deixa de ajudar
  }
  const ord=[...vals].sort((a,b)=>{
    const x=parseFloat(a), y=parseFloat(b);
    return (isFinite(x)&&isFinite(y)) ? x-y : a.localeCompare(b,'pt-BR');
  });
  dl.innerHTML=ord.map(v=>`<option value="${esc(v)}"></option>`).join('');
}
function lpReadLabels(){
  const L=lpLayer; if(!L||!canEditLayer(L,false))return null;
  const c=labelCfg(L);
  Object.entries(LB_IDS).forEach(([id,k])=>{
    const e=document.getElementById(id); if(!e) return;
    c[k] = (e.type==='number' || id==='lbDec') ? +e.value : e.value;
  });
  c.onMap=document.getElementById('lbMap').checked;
  c.unique=L.gtype==='point'?false:document.getElementById('lbUnique').checked;
  return c;
}
function lpPreview(){
  const L=lpLayer; if(!L) return;
  const c=labelCfg(L),expr=lpFormulaExpr(),status=document.getElementById('lbFormulaStatus');
  const box=document.getElementById('lbPrev'); if(!box) return;
  const check=labelFormulaValida(expr,L);
  if(status){status.style.color=check.ok?(expr?'#238a68':''):'#d95757';
    status.textContent=check.ok?(expr?'✓ Fórmula válida — use Aplicar rótulos para confirmar':'Fórmula vazia — serão usados os campos escolhidos'):'⚠ '+check.error;}
  if(!check.ok){box.innerHTML='<span style="color:#d95757">Corrija a fórmula para ver a prévia</span>';return;}
  let txt=null;
  for(let idx=0;idx<L.features.length;idx++){
    txt=expr?labelFormulaTexto(L,L.features[idx],expr,idx):labelText(L,L.features[idx],idx);
    if(txt!=null)break;
  }
  if(txt==null)txt=(expr||labelCampos(L).length)?'(sem valor)':'escolha um campo ou escreva uma fórmula';
  const px=Math.max(11,(+c.size||8)*2.2);
  box.innerHTML=`<span style="${labelCSS(c,px)};display:inline-block;line-height:1.15;text-align:center">${labelHTML(txt)}</span>`;
}
{
  const main=document.getElementById('lbDec'),format=document.getElementById('lbFormatDec');
  format.replaceChildren(...Array.from(main.options,option=>option.cloneNode(true)));
  const sync=event=>{
    if(!lpLayer)return;
    if(!canEditLayer(lpLayer,false)){main.value=format.value=String(labelCfg(lpLayer).dec??-1);return;}
    main.value=format.value=event.currentTarget.value;
    lpReadLabels();lpPreview();
  };
  for(const select of [main,format]){
    select.addEventListener('input',sync);
    select.addEventListener('change',sync);
  }
}
['lbFont','lbStyle','lbSize','lbColor','lbHalo','lbHaloW','lbCase','lbPre','lbSuf']
  .forEach(id=>{ const e=document.getElementById(id);
    if(e) e.addEventListener('input',()=>{ lpReadLabels(); lpPreview(); }); });
{ const fx=document.getElementById('lbFormula');if(fx)fx.addEventListener('input',()=>{
    lpOptsAtivo(!!lpFormulaExpr()||!!(lpLayer&&lpLayer.labelField));lpPreview();
  }); }
/* As opções de fonte ficam sempre à vista — só esmaecem quando não há campo
   escolhido. Antes ficavam com display:none e passavam despercebidas.      */
function lpOptsAtivo(on){
  const box=document.getElementById('lbOpts'); if(!box) return;
  box.style.display='block';
  box.style.opacity = on? '1' : '.45';
  box.style.pointerEvents = on? 'auto' : 'none';
  const av=document.getElementById('lbAviso');
  if(av) av.style.display = on? 'none' : 'block';
}
{ const s=document.getElementById('lbSep');
  if(s) s.onchange=()=>{ lpReadLabels(); lpPreview(); }; }
document.getElementById('lbRot').onchange=e=>{
  const L=lpLayer;if(!L || !canEditLayer(L,true))return;
  labelCfg(L).rot=e.target.value;labelCfg(L).lineOrientationSet=true;
  if(e.target.value==='1'&&!window.GeoMineDimensions?.isLayer(L))document.getElementById('lbPlace').value='curva';
  lpReadLabels();lpLabelRepBoxSync(L,labelCfg(L).place);lpPreview();
};
document.getElementById('lbRep').addEventListener('input',()=>{
  if(lpLayer)lpLabelRepBoxSync(lpLayer,document.getElementById('lbPlace').value);
});
{ const s=document.getElementById('lbPlace');
  if(s) s.onchange=()=>{
    const L=lpLayer;if(!L || !canEditLayer(L,true))return;
    labelCfg(L).lineOrientationSet=true;
    if(s.value==='curva')labelCfg(L).rot='1';
    lpReadLabels();
    lpLabelRepBoxSync(L,s.value);
    lpPreview();
  }; }
document.getElementById('lbApply').onclick=()=>{
  const L=lpLayer; if(!L) return;
  if(typeof canEditLayer==='function'&&!canEditLayer(L,false)){canEditLayer(L,true);return;}
  lpReadLabels();
  const expr=lpFormulaExpr(),check=labelFormulaValida(expr,L);
  if(!check.ok){toast('Fórmula inválida: '+check.error);lpPreview();return;}
  const config=labelCfg(L);
  config.expr=expr;
  if(expr)delete config.savedExpr;
  L._labelExprCache=null;
  lpSyncLabelFields(L);lpOptsAtivo(labelAtivo(L));lpPreview();
  drawLayer(L); refreshUI();
  // reflete no seletor de rótulo do painel lateral
  const st=document.getElementById('stLabel'); if(st && S.activeId===L.id) st.value=expr?'__formula__':(L.labelField||'');
  layoutSeVisivel();
  { const cs2=labelCampos(L);
    toast(expr?'Rótulos por fórmula aplicados':cs2.length? (cs2.length>1
        ? `Rótulos por ${cs2.length} campos (${cs2.join(', ')}) aplicados`
        : `Rótulos por "${cs2[0]}" aplicados`)
      : 'Rótulos removidos'); }
};
/* JANELA RESUMIDA DA CLASSE: dois cliques numa classe da árvore abrem só o
   editor daquela classe — cor de preenchimento e de contorno, espessura,
   opacidade, hachura e espaçamento, estilo de linha, setas, símbolo e tamanho
   do ponto. Mesmo editor e mesma leitura da janela completa da camada, com
   aplicação ao vivo como nela. "Usar o padrão da camada" tira as exceções da
   classe e mantém só a cor, que é o que distingue a classe. */
const CLS_PROPRIOS=['stroke','hatch','hatchScale','hatchWeight','hatchAngle','weight','fill','dash','arrowEnd','arrowSize','shape','size','symbolParams'];
/* Uma edição do símbolo altera apenas as propriedades que o usuário mudou. */
function classStylesOf(L){
  const s=L.sym;
  return new Set([...(s.cats||[]),...(s.classes||[]),...(s.filteredGraduation?.all||[])]);
}
function changedStyleKeys(before,after){
  return [...new Set([...Object.keys(before),...Object.keys(after)])].filter(key=>{
    const a=before[key],b=after[key];
    return a!==b&&(typeof a!=='object'||typeof b!=='object'||JSON.stringify(a)!==JSON.stringify(b));
  });
}
function polygonOpacityInSymbol(L){
  return L.gtype==='polygon'&&L.sym?.absoluteFeatureOpacity===true&&!L._geology?.meshRole;
}
function layerStyleChanged(L,changed){
  if(!changed.length)return;
  const s=L.sym,keys=new Set(changed);
  if(keys.has('opacity')){
    s.absoluteFeatureOpacity=true;
    if(L.gtype==='polygon'){
      // O preenchimento e o contorno recebem a mesma opacidade uma única vez.
      s.fill=L._geology?.meshRole?1:s.opacity;
      keys.add('fill');
    }
  }
  if(keys.has('shape'))keys.add('symbolParams');
  if(keys.has('size')&&L.gtype==='point')ptCfg(L).sizeGeneralSet=true;
  for(const c of classStylesOf(L)){
    if(!c)continue;
    // Quando o contorno usava a cor da classe, conservar sua cor ao editar apenas o preenchimento.
    if(keys.has('color')&&!keys.has('stroke')&&!c.stroke)c.stroke=c.color;
    for(const key of keys){
      if(key==='color'||key==='stroke')c[key]=s[key];
      else delete c[key];
    }
  }
  if(s.mode!=='single'||s.unclassifiedStyle){
    for(const key of ['color','stroke','hatch']){
      if(keys.has(key))(s.unclassifiedStyle??={})[key]=s[key];
    }
  }
  if(keys.has('color'))L.color=s.color;
  if(keys.has('weight'))L.weight=s.weight;
  if(keys.has('fill'))L.fill=s.fill;
  if(L.gtype==='point'&&(keys.has('color')||keys.has('stroke')||keys.has('weight'))){
    const manual=s.rgbStyleKeys??={};
    for(const key of ['color','stroke','weight'])if(keys.has(key))manual[key]=true;
  }
  window.GeoMineFeatureStyleBrush?.resetLayer(L,{keys});
  window.GeoMineSessionAutosave?.markDirty('simbologia da camada');
}
function rowStyleValues(row,L){
  const values={};
  clsLerEditor(row,values,L);
  return values;
}
function applyStyleRow(row,L,cls){
  const next=rowStyleValues(row,L),keys=changedStyleKeys(row._styleValues||next,next);
  row._styleValues=next;
  if(!keys.length)return keys;
  if(cls&&keys.includes('color')&&!keys.includes('stroke')&&!cls.stroke)cls.stroke=cls.color;
  for(const key of keys){
    const dst=cls||(L.gtype==='point'&&['size','shape','symbolParams'].includes(key)?ptCfg(L):L.sym);
    if(next[key]===undefined)delete dst[key];else dst[key]=next[key];
  }
  if(cls){
    window.GeoMineFeatureStyleBrush?.resetLayer(L,{keys,predicate:f=>classOf(L,f)===cls});
    window.GeoMineSessionAutosave?.markDirty('simbologia da classe');
  }else layerStyleChanged(L,keys);
  return keys;
}
function renderGeneralStyle(L){
  const host=document.getElementById('lpEstiloGeral'),row=host.querySelector('.cls');
  const open=host._layer===L&&row?.classList.contains('open');
  host._layer=L;host.hidden=L.sym.mode==='single';
  host.innerHTML=host.hidden?'':clsEditor(-1,L.sym,'Estilo geral da camada',null,L);
  if(host.hidden)return;
  const editor=host.firstElementChild,heading=editor.querySelector('.cls-h');
  editor.classList.toggle('open',!!open);
  heading.tabIndex=0;heading.setAttribute('role','button');heading.setAttribute('aria-expanded',String(!!open));
  heading.onclick=()=>heading.setAttribute('aria-expanded',String(editor.classList.toggle('open')));
  heading.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();heading.click();}};
  clsBindEditors(host,()=>L);
}
function refreshClassInputs(L){
  const box=document.getElementById('lpClasses');
  const open=new Set([...box.querySelectorAll('.cls.open')].map(el=>el.dataset.i));
  renderLpClasses();
  for(const row of box.querySelectorAll('.cls'))if(open.has(row.dataset.i)&&!row.classList.contains('open'))row.querySelector('.cls-h').click();
}
function applyLayerStyleInput(el,L,forceOpacity=false){
  if(!L||!canEditLayer(L,false))return;
  const s=L.sym,row=el.closest('.cls');
  if(row){
    const classes=s.mode==='cat'?s.cats:s.mode==='grad'?s.classes:null;
    const general=!!row.closest('#lpEstiloGeral')||s.mode==='single';
    const cls=general?null:classes?.[Number(row.dataset.i)];
    if(!general&&!cls)return;
    if(applyStyleRow(row,L,cls).length&&!cls&&classes)refreshClassInputs(L);
    return;
  }
  const id=el.id;
  if(id==='lpOpacity'){
    const opacity=Math.max(0,Math.min(1,Number(el.value)));
    if(!forceOpacity&&opacity===Number(s.opacity??1))return;
    s.opacity=opacity;
    layerStyleChanged(L,['opacity']);
    if(L.gtype==='polygon'){
      // Atualizar somente o controle irmão. O slider em uso mantém o foco e a captura do toque.
      for(const fill of document.querySelectorAll('#lpEstiloGeral .ce-fill,#lpClasses .ce-fill')){
        fill.value=String(s.fill);fill._gmSlider?.();
        const editor=fill.closest('.cls');if(editor._styleValues)editor._styleValues.fill=s.fill;
      }
    }
    return;
  }
  let target=s,key,value;
  if(el.matches('.lp-arrow-end,.lp-arrow-size')){
    key=el.matches('.lp-arrow-end')?'arrowEnd':'arrowSize';
    value=GeoMineLineArrows.style({[key]:el.value})[key];
    if(GeoMineLineArrows.style(s)[key]===value)return;
  }else if(id==='lpRotField'||id==='lpDipField'||id==='lpRotFix'){
    target=ptCfg(L);key={lpRotField:'rotField',lpDipField:'dipField',lpRotFix:'rot'}[id];
    value=key==='rot'?Number(el.value)||0:el.value;
    if((target[key]??(key==='rot'?0:''))===value)return;
  }else return;
  target[key]=value;layerStyleChanged(L,[key]);
  if(s.mode!=='single'&&key.startsWith('arrow')){
    // As classes voltam a herdar a seta. Não substituir o campo que está sendo digitado.
    const sel=key==='arrowEnd'?'.ce-arrow-end':'.ce-arrow-size';
    for(const field of document.querySelectorAll('#lpClasses '+sel)){
      field.value=key==='arrowEnd'?'inherit':'';
      const values=field.closest('.cls')._styleValues;if(values)delete values[key];
    }
  }
}
/* Reclassificar ou importar pode trocar vários símbolos ao mesmo tempo. Guardar
   o estilo herdado só das feições com exceção e liberar o que mudou para cada uma. */
function trackInheritedStyle(L,predicate){
  const inherited=f=>{
    const base=baseFeatureStyle(L,f);
    if(L.gtype!=='point')return {...base};
    const {shape,size,rot,dip,params}=ptStyleOf(L,f,base,true);
    return {...base,shape,size,rot,dip,symbolParams:params};
  };
  const old=new Map();
  for(const f of L.features||[])if(f?._featureStyle&&(!predicate||predicate(f)))old.set(f,inherited(f));
  return ()=>{if(old.size)window.GeoMineFeatureStyleBrush?.resetLayer(L,{
    predicate:f=>old.has(f),keys:f=>changedStyleKeys(old.get(f),inherited(f))});};
}

function openClassProps(L,ci){
  if(L?._geology?.kind==='block-model'){
    openLayerProps(L);
    const row=document.getElementById('lpBlockClasses').children[ci];
    row?.querySelector('[data-class-label]')?.focus();
    return;
  }
  const s=L&&L.sym,arr=s&&(s.mode==='grad'?s.classes:s.mode==='cat'?s.cats:null),c=arr&&arr[ci];
  if(!c){toast('Classe não encontrada');return;}
  if(typeof canEditLayer==='function'&&!canEditLayer(L,false)){canEditLayer(L,true);return;}
  document.querySelectorAll('.ribmini').forEach(x=>x.remove());
  let m=document.getElementById('clsPropModal');
  if(!m){m=document.createElement('div');m.id='clsPropModal';m.className='modal-bg';document.body.appendChild(m);}
  const nomeDe=()=>GeoMineNumberFormat.category(L,c);
  let rotulo=nomeDe(),t=null,el=null;
  const aplica=()=>{
    clearTimeout(t);t=null;
    if(!el||typeof canEditLayer==='function'&&!canEditLayer(L,false))return;
    applyStyleRow(el,L,c);
    drawLayer(L);refreshUI();
    try{if(typeof layoutSeVisivel==='function')layoutSeVisivel();}catch(_){}
  };
  const fecha=()=>{if(t)aplica();m.classList.remove('on');};
  const monta=()=>{
    m.innerHTML=`<div class="modal" style="width:min(420px,96vw);max-height:90dvh;display:flex;flex-direction:column">
      <div class="modal-h"><b>Classe “${esc(rotulo)}”</b><span style="color:var(--ink-dim);font-size:12px;margin-left:6px">${esc(L.name)}</span><div style="flex:1"></div><button class="tbtn" id="cpX">✕</button></div>
      <div class="modal-b" id="cpBody" style="overflow:auto;min-height:0">${s.mode==='cat'?`
        <label class="field" for="cpNome">Nome da classe</label>
        <div style="display:flex;gap:8px;margin-bottom:8px"><input type="text" id="cpNome" maxlength="120" value="${esc(String(c.value))}" autocomplete="off" style="flex:1">
          <button class="tbtn" id="cpRenomear" title="Troca o valor no campo “${esc(s.field)}” de todas as feições desta classe">Renomear</button></div>
        <div class="hint" style="margin:-4px 0 8px"><button type="button" class="gm-prop-info" data-prop-help="" aria-label="Ajuda: Nome da classe" aria-expanded="false"><span aria-hidden="true">i</span><span hidden>Renomear troca o valor do campo “${esc(s.field)}” nas ${c.count??''} feição(ões) desta classe; legenda, rótulos e tabela acompanham.</span></button></div>`:''}
        ${clsEditor(ci,c,rotulo,filteredClassRows(L).find(row=>row.i===ci)?.count??0,L)}</div>
      <div style="padding:10px 12px;border-top:1px solid var(--line);display:flex;gap:8px;flex-wrap:wrap;flex:none">
        <button class="tbtn" id="cpPadrao" title="Tira as exceções desta classe (contorno, espessura, hachura, linha…); a cor continua">Usar o padrão da camada</button>
        <button class="tbtn" id="cpCompleta">Propriedades da camada…</button>
        <div style="flex:1"></div><button class="tbtn" id="cpOk" style="background:var(--amber);color:#1a1206;font-weight:600">Fechar</button></div></div>`;
    const body=m.querySelector('#cpBody');el=body.querySelector('.cls');
    const nome=m.querySelector('#cpNome');
    if(nome){
      /* renomear é explícito (botão/Enter): cada troca regrava o campo em todas as feições */
      const renomeia=()=>{
        if(t)aplica();
        if(typeof renameCategorizedClassCore!=='function')return;
        const r=renameCategorizedClassCore(L,ci,nome.value);
        if(!r.ok){if(!r.unchanged)toast(r.msg);nome.value=rotulo;return;}
        rotulo=nomeDe();drawLayer(L);refreshUI();
        if(document.getElementById('attrPanel')?.classList.contains('open')&&typeof openAttr==='function')openAttr();
        try{if(typeof layoutSeVisivel==='function')layoutSeVisivel();}catch(_){}
        monta();
        toast('Classe “'+r.oldName+'” renomeada para “'+r.newName+'” em '+r.count+' feição(ões)');
      };
      m.querySelector('#cpRenomear').onclick=renomeia;
      nome.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();renomeia();}});
      /* o nome não entra na aplicação ao vivo do estilo */
      ['input','change'].forEach(tp=>nome.addEventListener(tp,e=>e.stopPropagation()));
    }
    el.classList.add('open');                          // única classe: editor já aberto
    const chev=el.querySelector('.chev2');if(chev)chev.style.display='none';
    clsBindEditors(body,()=>L);
    const ey=el.querySelector('.ceye');
    if(ey)ey.addEventListener('click',e=>{e.stopPropagation();c.vis=!(c.vis!==false);drawLayer(L);refreshUI();monta();});
    const vivo=()=>{clearTimeout(t);t=setTimeout(aplica,(L.features||[]).length>4000?200:90);};
    body.addEventListener('input',vivo);body.addEventListener('change',vivo);
    m.querySelector('#cpX').onclick=fecha;m.querySelector('#cpOk').onclick=fecha;
    m.querySelector('#cpPadrao').onclick=()=>{clearTimeout(t);t=null;CLS_PROPRIOS.forEach(k=>delete c[k]);
      window.GeoMineFeatureStyleBrush?.resetLayer(L,{keys:CLS_PROPRIOS,predicate:f=>classOf(L,f)===c});
      drawLayer(L);refreshUI();monta();toast('Classe “'+rotulo+'” segue o padrão da camada; a cor continua');};
    m.querySelector('#cpCompleta').onclick=()=>{fecha();S.activeId=L.id;openLayerProps(L);};
  };
  monta();m.classList.add('on');
}
/* Grava numa classe (categoria ou faixa) o que está no seu editor. */
function clsLerEditor(el,c,L){
  const read=sel=>{const e=el.querySelector(sel);return e?e.value:undefined;};
  c.color=read('.ce-color'); c.stroke=read('.ce-stroke');
  const h=read('.ce-hatch'); if(h!==undefined) c.hatch=h;
  const hs=read('.ce-hatch-scale'); if(hs!==undefined) c.hatchScale=Math.max(.25,Math.min(8,+hs||1));
  const hw=read('.ce-hatch-weight'); if(hw!==undefined) c.hatchWeight=hatchWeightOf(hw);
  const ha=read('.ce-hatch-angle'); if(ha!==undefined) c.hatchAngle=hatchAngleOf(ha);
  c.weight=+read('.ce-weight');
  const fl=read('.ce-fill'); if(fl!==undefined) c.fill=+fl;
  const dh=read('.ce-dash'); if(dh!==undefined) c.dash=dh;
  const ar=read('.ce-arrow-end'),az=read('.ce-arrow-size');
  if(ar!==undefined){if(ar==='inherit')delete c.arrowEnd;else c.arrowEnd=GeoMineLineArrows.style({arrowEnd:ar}).arrowEnd;}
  if(az!==undefined){if(az.trim()==='')delete c.arrowSize;else c.arrowSize=GeoMineLineArrows.style({arrowSize:az}).arrowSize;}
  if(L.gtype==='point'){ const sh=read('.ce-shape'); if(sh!==undefined) c.shape=sh;
    const own=el.querySelector('.ce-size-own'),sz=read('.ce-size');
    if(own){if(own.checked&&sz!==undefined)c.size=ptSizePx(sz,ptCfg(L).size);else delete c.size;}
    else if(sz!==undefined)c.size=ptSizePx(sz,ptCfg(L).size);
    const pp=ptParamsFromEditor(el); if(Object.keys(pp).length)c.symbolParams=pp;else delete c.symbolParams; }
}
function lpCollect(silencioso){
  const L=lpLayer; if(!L) return; const s=L.sym;
  if(typeof canEditLayer==='function'&&!canEditLayer(L,false)){
    if(!silencioso)canEditLayer(L,true);
    return;
  }
  // As entradas são gravadas na ordem dos gestos. Aplicar sem editar preserva as exceções.
  if(!silencioso){
    applyLayerStyleInput(document.getElementById('lpOpacity'),L);
    for(const row of document.querySelectorAll('#lpEstiloGeral .cls,#lpClasses .cls'))
      applyLayerStyleInput(row,L);
  }
  if(L.gtype==='point'&&s.mode==='cat')window.GeoMinePointSymbols?.rememberLayer(L);
  drawLayer(L); refreshUI(); renderClassList();
  lpInfoRender(L);
  lpPointSizeSync(L);
  if(!silencioso) toast('Simbologia aplicada');
}

/* ============================================================================
   APLICAÇÃO AO VIVO NA JANELA DE PROPRIEDADES
   Mexeu na cor, na espessura, no preenchimento, na hachura ou no rótulo, o
   mapa muda na hora — sem passar pelo "Aplicar". O botão continua ali para
   quem quiser confirmar (e para o toast), mas deixou de ser obrigatório.
   Duas precauções: um atraso curto agrupa a enxurrada de eventos do seletor
   de cor (que dispara a cada pixel arrastado), e em camada MUITO grande o
   atraso cresce, para o redesenho não engasgar o arrasto.
   ========================================================================== */
let _lpVivoT=null;
const lpStyleTimers=new WeakMap();
function lpAplicaVivo(qual){
  const L=lpLayer; if(!L) return;
  const n=(L.features||[]).length;
  const espera = n>20000 ? 400 : n>4000 ? 200 : 90;
  if(qual==='simb'){
    clearTimeout(lpStyleTimers.get(L));
    lpStyleTimers.set(L,setTimeout(()=>{
      lpStyleTimers.delete(L);
      if(!S.layers.includes(L))return;
      if(lpLayer===L)lpCollect(true);else{drawLayer(L);refreshUI();}
      layoutSeVisivel();
    },espera));
    return;
  }
  clearTimeout(_lpVivoT);
  _lpVivoT=setTimeout(()=>{
    try{
      if(lpLayer!==L||!S.layers.includes(L))return;
      lpReadLabels();drawLayer(L);refreshUI();lpPreview();
      const st=document.getElementById('stLabel');
      if(st&&S.activeId===L.id)st.value=labelCfg(L).expr?'__formula__':(L.labelField||'');
      layoutSeVisivel();                       // a prancha acompanha, se estiver aberta
    }catch(e){}
  }, espera);
}
{
  const modal=document.getElementById('lpModal');
  if(modal){
    /* Delegação: pega também os controles das CLASSES, que são recriados a
       cada renderLpClasses() — ligar um por um perderia os novos. */
    const ehRotulo=el=>!!(el.id&&/^lb/.test(el.id));
    const trata=e=>{
      const el=e.target; if(!el||!el.id&&!el.className) return;
      if(el.closest('#lbField'))return; // já aplicado à camada no mesmo toque
      if(el.id==='lpOpacity'||el.closest('#lpEstiloGeral,#lpClasses')||['lpRotField','lpDipField','lpRotFix'].includes(el.id)){
        applyLayerStyleInput(el,lpLayer);
        return lpAplicaVivo('simb');
      }
      if(el.id==='lpRename') return;           // nome só muda no botão Renomear
      if(ehRotulo(el)) return lpAplicaVivo('rotulo');
    };
    modal.addEventListener('input',trata);
    modal.addEventListener('change',trata);
  }
}
document.getElementById('lpUniformOpacity').onclick=()=>{
  if(!lpLayer||!canEditLayer(lpLayer,true))return;
  applyLayerStyleInput(document.getElementById('lpOpacity'),lpLayer,true);
  lpCollect(true);layoutSeVisivel();
};
function setLayerDecimals(L,decimals){
  L.sym.decimals=decimals;
  labelCfg(L).dec=-1;
  if(lpLayer===L){
    document.getElementById('lpDecimals').value=String(decimals);
    for(const id of ['lbDec','lbFormatDec'])document.getElementById(id).value='-1';
  }
}
document.getElementById('lpDecimals').addEventListener('change',event=>{
  const L=lpLayer;if(!L)return;
  if(typeof canEditLayer==='function'&&!canEditLayer(L,false)){
    document.getElementById('lpDecimals').value=String(GeoMineNumberFormat.decimals(L));canEditLayer(L,true);return;
  }
  setLayerDecimals(L,Number(event.currentTarget.value));
  clearTimeout(_lpVivoT);lpCollect(true);
  renderLpClasses();lpPreview();layoutSeVisivel();
  window.GeoMineSessionAutosave?.markDirty('precisão da camada');
  const body=document.getElementById('attrBody'),panel=document.getElementById('attrPanel');
  if(panel.classList.contains('open')&&(body.dataset.lid===String(L.id)||attrView?.selection?.has(L))){
    openAttr(undefined,{layer:attrView?.layer||L,selection:attrView?.selection||undefined});
  }
});
document.getElementById('lpClose').onclick=()=>document.getElementById('lpModal').classList.remove('on');

document.getElementById('lpModal').addEventListener('click',e=>{
  const button=e.target.closest('[data-feature-style-reset]');if(!button)return;
  e.preventDefault();const L=lpLayer;if(!L)return;
  const n=window.GeoMineFeatureStyleBrush?.resetLayer(L)||0;
  if(!n)return;
  drawLayer(L);refreshUI();layoutSeVisivel();
  lpInfoRender(L);
  toast('Estilo da camada restaurado em '+n+' feição(ões)');
});
document.getElementById('lpRenameBtn').onclick=()=>{
  const L=lpLayer; if(!L) return;
  if(typeof canEditLayer==='function'&&!canEditLayer(L,false)){canEditLayer(L,true);return;}
  const n=document.getElementById('lpRename').value.trim();
  if(!n){ toast('Informe um nome'); return; }
  L.name=n; document.getElementById('lpName').textContent=n;
  refreshUI(); toast('Camada renomeada para "'+n+'"');
};
document.getElementById('lpRename').addEventListener('keydown',e=>{
  if(e.key==='Enter') document.getElementById('lpRenameBtn').click(); });
function deleteRaster(r,op){
  if(!r||!(S.rasters||[]).includes(r))return false;
  const cutOwner=!op?.groupedCut&&window.CCMGISCava2?.cutForOutput(r);
  if(cutOwner)return window.CCMGISCava2.deleteCut(cutOwner.id);
  let cava2Delete=null;
  try{
    if(!op?.groupedCut)cava2Delete=window.CCMGISCava2?.beforeRasterDelete?.(r)||null;
  }catch(e){console.warn('snapshot da superfície Cava/DCE',e);}
  const action={t:'raster',r,idx:S.rasters.indexOf(r),arvore:(S.stack||[]).slice()};
  if(cava2Delete)Object.assign(action,{cava2Delete,demHD:r.demHD});
  if(!op?.groupedCut)undoPush(action);
  r.demHD=false;
  try{ if(typeof syncDemTiles==='function') syncDemTiles(r); }catch(e){}
  if(r.overlay) map.removeLayer(r.overlay);
  S.rasters=S.rasters.filter(q=>q.id!==r.id);
  S.stack=(S.stack||[]).filter(k=>k!==('R:'+r.id));
  try{if(cava2Delete&&window.CCMGISCava2?.onRasterDeleted)
    window.CCMGISCava2.onRasterDeleted(r,cava2Delete);
  }catch(e){console.warn('remoção da superfície Cava/DCE',e);}
  if(S.hidro && S.hidro.dem===r.d){
    S.hidro.dem=null;
    const o=document.getElementById('hDemOut');
    if(o) o.innerHTML='MDE removido — carregue outro.';
    ['btnFill','btnShade','btnRaw','btnD8Dir','btnD8Acc','btnStreams','btnBasin'].forEach(id=>{
      const b=document.getElementById(id); if(b) b.disabled=true; });
  }
  refreshUI();
  if(document.getElementById('sideV3d').style.display!=='none') refresh3DPanel();
  { const sg=document.getElementById('sideGeo'); if(sg && sg.style.display!=='none'){ refreshCotPanel(); refreshEstPanel(); refreshTinClip(); } }
  { const sc=document.getElementById('sideCub'); if(sc && sc.style.display!=='none') refreshCubPanel(); }
  if(typeof refreshProfPanel==='function' &&
     document.getElementById('sidePerfis').style.display!=='none') refreshProfPanel();
  toast('Superfície "'+r.name+'" removida');
}
S.undo=S.undo||[];
/* A cava paramétrica mantém snapshots próprios, enquanto os comandos CAD
   usam S.undo. O contador comum permite ao Ctrl+Z escolher a ação realmente
   mais recente entre as duas pilhas (sem ressuscitar cedo uma camada que foi
   apagada antes de novos desenhos). */
function undoNextOrder(){
  const agora=Date.now();
  S._undoOrder=Math.max(Number(S._undoOrder)||0,agora)+1;
  return S._undoOrder;
}
function undoPush(a){
  if(a&&a._undoOrd==null)a._undoOrd=undoNextOrder();
  if(a&&a._ts==null)a._ts=Date.now();
  S.undo.push(a); if(S.undo.length>30) S.undo.shift();
}
/* A SELEÇÃO ACOMPANHA A FEIÇÃO, E NÃO O NÚMERO DELA NA LISTA
   A seleção guarda a posição da feição na camada. Quando outra feição volta
   (Ctrl+Z) ou sai (Limpeza) antes dela, a posição passa a apontar para a
   vizinha: o destaque continuava na certa e o Delete apagava a outra.
   Chame antes de mexer na lista; a função devolvida acerta as posições e diz
   se algo mudou. Feição que saiu da camada deixa a seleção. */
function gmSelecaoAncora(){
  const camada=q=>q&&(q.layer||S.layers.find(l=>l.id===q.layerId)),
    pega=q=>{const L=camada(q),f=L&&L.features&&L.features[q.idx];return f?{q,L,f}:null;},
    unica=pega(S.selFeat),varias=((S.msel&&S.msel.items)||[]).map(pega).filter(Boolean),
    ed=ED.sel&&ED.sel.f&&ED.sel.L&&ED.sel.L.features?{q:ED.sel,L:ED.sel.L,f:ED.sel.f}:null,
    eram=new Map();
  for(const a of [unica,ed,...varias])if(a)eram.set(a.L,{n:a.L.features.length,viva:S.layers.includes(a.L)});
  let mudou=false;
  return ()=>{
    const posicoes=new Map();
    const segue=a=>{
      const fs=a.L.features,era=eram.get(a.L);
      if(era.viva&&!S.layers.includes(a.L)){mudou=true;return false;}
      if(fs[a.q.idx]===a.f)return true;
      if(!posicoes.has(a.L))posicoes.set(a.L,new Map(fs.map((f,i)=>[f,i])));
      const i=posicoes.get(a.L).get(a.f);
      if(i!=null){a.q.idx=i;mudou=true;return true;}
      /* mesma quantidade: a feição foi trocada no lugar pela versão anterior */
      if(fs.length===era.n&&fs[a.q.idx]){a.f=fs[a.q.idx];if(a===ed)a.q.f=a.f;return true;}
      mudou=true;return false;
    };
    if(unica&&S.selFeat===unica.q&&!segue(unica))S.selFeat=null;
    if(ed&&ED.sel===ed.q&&!segue(ed)){ED.sel=null;ED.vi=-1;}
    if(varias.length&&S.msel.items.length){
      const fora=new Set(varias.filter(a=>!segue(a)).map(a=>a.q));
      if(fora.size)S.msel.items=S.msel.items.filter(q=>!fora.has(q));
    }
    return mudou;
  };
}
/* redesenha destaque, painel e marcadores depois que a seleção mudou */
function gmSelecaoMostra(){
  try{if(S._vtxCtx&&!S._vtxCtx.L.features.includes(S._vtxCtx.f))clearVertices();}catch(_){}
  try{highlightSel();}catch(_){}
  try{mselHL();}catch(_){}
  try{if(ED.on){edRedraw();edPainelSync();}}catch(_){}
  try{propRefresh();}catch(_){}
}
/* A ORDEM DA ÁRVORE É A ORDEM DE DESENHO. Quem volta com o Ctrl+Z fica logo
   depois do item que estava antes dele quando saiu; sem isso, a superfície
   voltava no fim da árvore e a camada, no topo. arvore: S.stack de antes da
   exclusão; havia: o que já estava na árvore antes de desfazer. */
function gmArvoreVolta(arvore,havia){
  if(!Array.isArray(arvore))return;
  stackSync();
  for(const k of arvore){
    if(havia.has(k)||!S.stack.includes(k))continue;
    S.stack=S.stack.filter(q=>q!==k);
    let i=arvore.indexOf(k)-1; while(i>=0&&!S.stack.includes(arvore[i]))i--;
    S.stack.splice(i<0?0:S.stack.indexOf(arvore[i])+1,0,k);
  }
}
/* devolve feições às posições em que estavam antes da remoção */
function gmDevolveFeicoes(L,rem){
  const volta=rem.slice().sort((a,b)=>a.idx-b.idx),resto=L.features.slice(),fs=L.features;
  let j=0,k=0;fs.length=0;
  while(j<volta.length||k<resto.length)
    fs.push(j<volta.length&&(fs.length>=volta[j].idx||k>=resto.length)?volta[j++].feat:resto[k++]);
}
/* CAMADAS DE RESULTADO NO DESFAZER
   Mesclar, Dissolver, curvas de nível, bacias e os demais comandos que só
   criam uma camada nova não registravam nada em S.undo: o Ctrl+Z pulava o
   resultado e desfazia uma ação mais antiga. addLayer({undo:true}) anota a
   camada aqui, com o mesmo contador de ordem de S.undo; o desfazer remove a
   camada quando ela é a ação mais recente. Camadas criadas juntas pelo mesmo
   comando (p.ex. curvas + mestras) saem juntas. */
function gmUndoProduto(L,ativaAntes,agrupar=true){
  const fila=S._undoProdutos||(S._undoProdutos=[]),agora=Date.now(),ult=fila[fila.length-1],ord=undoNextOrder();
  fila.push({L,ord,at:agora,project:S.projectId,ativa:ativaAntes,
    agrupar,grupo:agrupar&&ult&&ult.agrupar!==false&&ult.project===S.projectId&&agora-ult.at<=400?ult.grupo:ord});
  if(fila.length>60)fila.shift();
}
function gmUndoProdutoPendente(){
  const fila=S._undoProdutos;if(!fila)return null;
  while(fila.length&&(fila[fila.length-1].project!==S.projectId||!S.layers.includes(fila[fila.length-1].L)))fila.pop();
  const ult=fila[fila.length-1],topo=S.undo[S.undo.length-1];
  return ult&&(!topo||(Number(topo._undoOrd)||0)<ult.ord)?ult:null;
}
function gmUndoProdutoDesfaz(ult){
  const fila=S._undoProdutos,grupo=[];
  while(fila.length&&fila[fila.length-1].grupo===ult.grupo){const q=fila.pop();if(q.project===S.projectId&&S.layers.includes(q.L))grupo.push(q);}
  const travada=grupo.find(q=>typeof canEditLayer==='function'&&!canEditLayer(q.L,false));
  if(travada){fila.push(...grupo.reverse());canEditLayer(travada.L,true);return;}
  for(const {L} of grupo){
    if(S.selFeat&&(S.selFeat.layer===L||S.selFeat.layerId===L.id)){S.selFeat=null;try{clearVertices();}catch(_){}}
    if(L.llayer)try{map.removeLayer(L.llayer);}catch(_){}
    S.layers=S.layers.filter(x=>x!==L);if(S.stack)S.stack=S.stack.filter(k=>k!=='L:'+L.id);
  }
  if((S.msel&&S.msel.items||[]).some(i=>grupo.some(q=>q.L.id===i.layerId)))try{mselClear(true);}catch(_){}
  if(!S.layers.some(x=>x.id===S.activeId)){const antes=grupo[grupo.length-1].ativa;S.activeId=S.layers.some(x=>x.id===antes)?antes:(S.layers.length?S.layers[0].id:null);}
  try{highlightSel();}catch(_){}
  refreshUI();zApply();
  try{if(typeof refreshTinPanel==='function'&&document.getElementById('sideGeo').style.display!=='none')refreshTinPanel();}catch(_){}
  toast(grupo.length>1?'Desfeito: '+grupo.length+' camadas de resultado removidas':'Desfeito: camada “'+grupo[0].L.name+'” removida');
}
function doUndo(){
  const segue=gmSelecaoAncora();
  try{return gmDesfazAcao(segue);}
  finally{if(segue())gmSelecaoMostra();}
}
function gmDesfazAcao(segue){
  if(S.tool==='baciaExt'&&typeof BACIA_EXT!=='undefined'&&BACIA_EXT){
    BACIA_EXT=null;setTool('select');toast('Posicionamento do extravasor cancelado.');return;
  }
  if(S.tool==='baciaRampa'&&typeof BACIA_RAMPA!=='undefined'&&BACIA_RAMPA){
    setTool('select');toast('Posicionamento da rampa cancelado.');return;
  }
  // prioridade 1: vértice do traçado em andamento
  if(['line','poly'].includes(S.tool) && S.drawBuf.length){
    const L=GeoMineDrawingSession.layer();if(L&&typeof canEditLayer==='function'&&!canEditLayer(L,false)){canEditLayer(L,true);return;}
    S.drawBuf.pop();if(S.drawBuf.length)redrawDraw();else clearDraw();
    toast(S.drawBuf.length? 'Vértice desfeito ('+S.drawBuf.length+' restantes)':'Traçado limpo');
    return;
  }
  // camada de resultado criada depois da última ação registrada
  const produto=gmUndoProdutoPendente();
  if(produto){gmUndoProdutoDesfaz(produto);return;}
  const proxima=S.undo[S.undo.length-1];
  if(proxima?.t==='dique'){GeoMineProjetoDique.desfazer(proxima);return;}
  if(proxima?.t==='barragem'){GeoMineBarragem.desfazer(proxima);return;}
  if(proxima?.t==='boxoutlet'){baciaDesfazExtravasor(proxima);return;}
  if(!proxima&&baciaDesfazSaidaSalva())return;
  if(proxima?.t==='boxramp'){baciaDesfazRampa(proxima);return;}
  if(proxima?.t==='profdecor'){
    const {L,f,antes,depois,projeto}=proxima;
    if(projeto===S.projectId&&S.layers.includes(L)&&L.features.includes(f)&&f.profileDecor===depois){
      if(!canEditLayer(L,true))return;
      if(antes)f.profileDecor=antes;else delete f.profileDecor;
      S.undo.pop();profAtualizaDecoracao(L,f);toast('Decorações do perfil desfeitas.');
    }else S.undo.pop();
    return;
  }
  if(proxima?.t==='hydraulicstairs'&&window.GeoMineHydraulicStairs){GeoMineHydraulicStairs.undo(proxima);return;}
  if(proxima?.t==='slopehachures'&&window.GeoMineSlopeHachures){GeoMineSlopeHachures.undo(proxima);return;}
  if(proxima?.t==='blastingresult'&&window.GeoMineBlasting){GeoMineBlasting.undo(proxima);return;}
  if(proxima?.t==='linejoin'&&window.GeoMineLineJoin){GeoMineLineJoin.undo(proxima);return;}
  if(proxima?.t==='featurestylebrush'&&window.GeoMineFeatureStyleBrush){GeoMineFeatureStyleBrush.undo(proxima);return;}
  if(proxima?.t==='rasterstylepaste'){rasTransferirEstilo.desfazer(proxima);return;}
  if(proxima?.t==='layerstyletransfer'&&window.GeoMineStyleTransfer){GeoMineStyleTransfer.undo(proxima);return;}
  if(proxima?.t==='vectorresult'&&window.GeoMineVectorDestination){GeoMineVectorDestination.undo(proxima);return;}
  if(proxima?.t==='floodresult'&&window.GeoMineNativeFloodDestination){GeoMineNativeFloodDestination.undo(proxima);return;}
  if(proxima?.t==='channelresult'&&window.GeoMineChannelDestination){GeoMineChannelDestination.undo(proxima);return;}
  if(proxima?.t==='featsplit'&&window.GeoMinePolygonSplit){GeoMinePolygonSplit.undo(proxima);return;}
  if(proxima?.t==='rasterpiece'&&window.GeoMineRasterPieces){GeoMineRasterPieces.undo(proxima);return;}
  if(proxima&&proxima.L&&typeof canEditLayer==='function'&&!canEditLayer(proxima.L,false)){canEditLayer(proxima.L,true);return;}
  if(proxima?.t==='dimensionstyle'&&window.GeoMineDimensions){GeoMineDimensions.undoStyle(proxima);return;}
  if(proxima?.t==='catchmentresult'&&window.GeoMinePointCatchment?.undo){GeoMinePointCatchment.undo(proxima);return;}
  const a=S.undo.pop();
  if(!a){ toast('Nada para desfazer'); return; }
  if(a.t==='cava2CutDeleted'){window.CCMGISCava2?.undoCutDeletion(a);return;}
  if(a.t==='cava2RawDeleted'){window.CCMGISCava2?.undoRawDeletion(a);return;}   // ✕ da aba Bruta na Cava
  if(a.t==='cotcoluna'){cotDesfazerZMDT(a);return;}
  if(a.t==='attrfieldsdelete'){attrUndoDeleteFields(a);return;}
  if(a.t==='feat'){
    const i=a.L.features.indexOf(a.feat);
    if(i>=0){ a.L.features.splice(i,1); segue(); drawLayer(a.L); refreshUI(); toast('Feição desfeita ("'+a.L.name+'")'); }
    else doUndo();                                     // já removida por outro caminho: pula
  } else if(a.t==='geom'){
    a.f.geom=a.geom; a.f.multi=a.multi;
    if(Object.prototype.hasOwnProperty.call(a,'zg')) a.f.zg=a.zg;
    if(Object.prototype.hasOwnProperty.call(a,'thalweg')){
      if(a.thalweg===undefined)delete a.f._thalweg;else a.f._thalweg=a.thalweg;
    }
    drawLayer(a.L);
    if(typeof edRedraw==='function') edRedraw();
    if(typeof edPainelSync==='function') edPainelSync();
    /* limites paramétricos acompanham a volta (cava/rampa por bancada) */
    if(typeof cavaLiveSync==='function')try{cavaLiveSync();}catch(_){}
    /* edição de vértices aberta nesta feição: marcadores voltam juntos */
    if(S._vtxCtx&&S._vtxCtx.f===a.f&&typeof showVertices==='function'){
      S._vtxSelPreserve=true;showVertices();
    }
    refreshUI(); toast('Desfeito: '+(a.msg||'geometria'));
  } else if(a.t==='geomlote'){
    /* um gesto de mover = uma entrada, mesmo com feições de várias camadas */
    const todos=(a.itens||[]).filter(i=>i&&i.L&&i.f);
    const itens=todos.filter(i=>S.layers.includes(i.L)&&i.L.features.includes(i.f));
    const travada=itens.find(i=>typeof canEditLayer==='function'&&!canEditLayer(i.L,false));
    if(travada){ S.undo.push(a); canEditLayer(travada.L,true); return; }
    /* não desfaz a ação anterior por conta própria quando as feições sumiram */
    if(!itens.length){ toast('Desfazer mover: as feições movidas não existem mais (apagadas ou recriadas); nada foi alterado'); return; }
    const faltam=todos.length-itens.length;
    const camadas=new Set();
    itens.forEach(i=>{
      i.f.geom=i.geom; i.f.multi=i.multi;
      if(i.temZg) i.f.zg=i.zg; else delete i.f.zg;
      if(i.temHachuras) i.f.cadHatches=i.cadHatches; else delete i.f.cadHatches;
      /* cota CAD: âncoras do texto e das extremidades voltam junto */
      if(i.ancoras&&i.f.props) Object.assign(i.f.props,i.ancoras);
      camadas.add(i.L);
    });
    camadas.forEach(L=>drawLayer(L));
    if(typeof edRedraw==='function') edRedraw();
    if(typeof edPainelSync==='function') edPainelSync();
    try{ if(typeof highlightSel==='function') highlightSel(); }catch(_){}
    try{ if(typeof mselHL==='function'&&S.msel&&S.msel.items&&S.msel.items.length) mselHL(); }catch(_){}
    if(typeof cavaLiveSync==='function')try{cavaLiveSync();}catch(_){}
    if(S._vtxCtx&&itens.some(i=>i.f===S._vtxCtx.f)&&typeof showVertices==='function'){
      S._vtxSelPreserve=true;showVertices();
    }
    refreshUI(); toast('Desfeito: '+(a.msg||'mover')+(faltam?' — '+faltam+' feição(ões) não puderam ser restauradas':''));
  } else if(a.t==='featadd'||a.t==='featmove'){
    /* copiar/mover para outra camada: sai a camada criada para as feições, ou
       somente elas (e os campos acrescentados) na camada que já existia; ao
       mover, cada feição volta à sua posição original na camada de origem */
    const camadas=[a.L,...(a.sources||[]).map(s=>s.L)];
    const travada=camadas.find(L=>S.layers.includes(L)&&typeof canEditLayer==='function'&&!canEditLayer(L,false));
    if(travada){ S.undo.push(a); canEditLayer(travada,true); return; }
    if(S.selFeat&&camadas.some(L=>S.selFeat.layer===L||S.selFeat.layerId===L.id)){ S.selFeat=null; try{highlightSel();}catch(e){} }
    if((S.msel&&S.msel.items||[]).some(i=>camadas.some(L=>i.layerId===L.id))) mselClear(true);
    if(a.created){
      if(a.L.llayer)try{map.removeLayer(a.L.llayer);}catch(e){}
      S.layers=S.layers.filter(x=>x!==a.L);
      if(S.stack)S.stack=S.stack.filter(x=>x!=='L:'+a.L.id);
      if(S.activeId===a.L.id)S.activeId=S.layers.length?S.layers[0].id:null;
    } else {
      for(const f of a.feats){ const i=a.L.features.indexOf(f); if(i>=0) a.L.features.splice(i,1); }
      if(a.fields) a.L.fields=a.fields;
      drawLayer(a.L);
    }
    for(const s of a.sources||[]){
      for(const op of s.ops.slice().sort((x,y)=>x.idx-y.idx)){
        if(op.whole) s.L.features.splice(Math.min(op.idx,s.L.features.length),0,op.before);
        else { const i=s.L.features.indexOf(op.after); if(i>=0) s.L.features[i]=op.before; }
      }
      drawLayer(s.L);
    }
    refreshUI();zApply();
    const oque=a.t==='featmove'?'Movimento':'Cópia';
    toast(a.created?oque+' desfeito(a): camada "'+a.L.name+'" removida':oque+' desfeito(a) em "'+a.L.name+'"');
  } else if(a.t==='featdel'){
    a.L.features.splice(Math.min(a.idx??a.L.features.length, a.L.features.length),0,a.feat);
    segue(); drawLayer(a.L); refreshUI(); toast('Feição restaurada em "'+a.L.name+'"');
  } else if(a.t==='featpart'){
    if(a.L.features[a.idx]){
      a.L.features[a.idx]=a.before;
      drawLayer(a.L);refreshUI();toast('Parte geométrica restaurada em "'+a.L.name+'"');
    }
  } else if(a.t==='hatch'){
    a.f.cadHatches=a.old&&a.old.length?a.old:undefined;
    drawLayer(a.L); refreshUI(); toast('Hachura desfeita');
  } else if(a.t==='layeradd'){
    if(a.L.llayer)try{map.removeLayer(a.L.llayer);}catch(e){}
    S.layers=S.layers.filter(x=>x!==a.L);
    if(S.activeId===a.L.id)S.activeId=S.layers.length?S.layers[0].id:null;
    refreshUI();zApply();toast('Camada de hachura desfeita');
  } else if(a.t==='mseldel'){
    gmDevolveFeicoes(a.L,a.rem);
    segue(); drawLayer(a.L); refreshUI();
    toast(a.rem.length+' feição(ões) restaurada(s) em "'+a.L.name+'"');
  } else if(a.t==='mselmixdel'){
    a.ops.slice().sort((x,y)=>x.idx-y.idx).forEach(o=>{
      if(o.whole)a.L.features.splice(Math.min(o.idx,a.L.features.length),0,o.before);
      else if(a.L.features[o.idx])a.L.features[o.idx]=o.before;
    });
    segue();drawLayer(a.L);refreshUI();toast('Feições/partes restauradas em "'+a.L.name+'"');
  } else if(a.t==='limpeza'){
    /* a Limpeza inteira é uma ação só: volta na ordem contrária */
    const travada=a.itens.find(i=>i.L&&S.layers.includes(i.L)&&typeof canEditLayer==='function'&&!canEditLayer(i.L,false));
    if(travada){ S.undo.push(a); canEditLayer(travada.L,true); return; }
    const ativa=S.activeId;
    for(const i of a.itens.slice().reverse()){
      if(i.t!=='limpezafeicoes'){ S.undo.push(i); gmDesfazAcao(segue); continue; }
      for(const v of i.verts){ v.f.geom=v.geom; if(v.temZg)v.f.zg=v.zg; else delete v.f.zg; }
      gmDevolveFeicoes(i.L,i.rem);
      segue(); drawLayer(i.L);
    }
    if(S.layers.some(l=>l.id===ativa))S.activeId=ativa;
    refreshUI(); zApply(); toast('Limpeza desfeita: '+a.msg);
  } else if(a.t==='layer'){
    const havia=new Set(S.stack||[]);
    S.layers.splice(Math.min(a.idx??0,S.layers.length),0,a.L);
    if(a.L.visible && a.L.llayer) a.L.llayer.addTo(map);
    drawLayer(a.L); S.activeId=a.L.id;
    /* Uma Cava/DCE é uma entidade única: camada, aba e receita do motor.
       O mesmo Ctrl+Z que restaura a camada recompõe também esse conjunto. */
    try{if(a.cava2Delete&&window.CCMGISCava2?.restoreLayerDeletion)
      window.CCMGISCava2.restoreLayerDeletion(a.cava2Delete,a.L);}catch(e){console.warn('restauração Cava/DCE',e);}
    gmArvoreVolta(a.arvore,havia);
    refreshUI(); zApply();
    toast('Camada restaurada: "'+a.L.name+'"');
  } else if(a.t==='raster'){
    const havia=new Set(S.stack||[]);
    if(a.cava2Delete){
      if(!S.rasters.some(r=>r===a.r||r.id===a.r.id))S.rasters.splice(Math.min(a.idx??0,S.rasters.length),0,a.r);
      a.r.demHD=a.demHD;
      gmArvoreVolta(a.arvore,havia);
      try{window.CCMGISCava2?.restoreRasterDeletion?.(a.cava2Delete,a.r);}
      catch(e){console.warn('restauração da superfície Cava/DCE',e);}
    }else{
      S.rasters.splice(Math.min(a.idx??0,S.rasters.length),0,a.r);
      gmArvoreVolta(a.arvore,havia);
    }
    renderRaster(a.r); refreshUI(); zApply();
    toast('Superfície restaurada: "'+a.r.name+'"');
  } else if(a.t==='solido'){
    if(!S.solidos.some(s=>s.id===a.sol.id)){
      if(a.geo)solGeoDoArquivo(a.sol,a.geo);
      S.solidos.splice(Math.min(a.idx,S.solidos.length),0,a.sol);
      if(a.stackIdx>=0)S.stack.splice(Math.min(a.stackIdx,S.stack.length),0,nodeKey('S',a.sol.id));
      zApply();
      if(a.sol.visible!==false&&V3.scene&&solGarantaGrupo(a.sol))solPosiciona(a.sol);
      refreshUI();bmRefreshSolidSelect();window.GeoMineWorkspaceResume?.request();
    }
    toast('Sólido restaurado: '+a.sol.nome);
  } else if(a.t==='wms'){
    if(a.project!==S.projectId||(S.wms||[]).some(w=>w.id===a.w.id))return;
    S.wms.splice(Math.min(a.idx,S.wms.length),0,a.w);
    if(a.stackIdx>=0)S.stack.splice(Math.min(a.stackIdx,S.stack.length),0,'W:'+a.w.id);
    if(a.w.visible)a.w.llayer.addTo(map);
    wmsApplyOrder();refreshUI();window.GeoMineWorkspaceResume?.request();
    toast('Camada restaurada: '+a.w.name);
  } else if(a.t==='image'){
    S.img=a.img;
    if(a.img&&a.img.overlay&&a.img.visible!==false)try{a.img.overlay.addTo(map);}catch(e){}
    S.stack=S.stack||[];S.stack.splice(Math.max(0,a.stackIdx??S.stack.length),0,'I:0');
    refreshUI();zApply();toast('Imagem de fundo restaurada');
  }
}
/* Atalho de desfazer: Ctrl+Z, Cmd+Z e Alt+Z (Option+Z). Em teclado de iPad/Mac
   o Alt+Z chega como "Ω" e alguns teclados entregam o Ctrl+Z como caractere de
   controle; nesses casos vale a tecla física (code). */
function gmUndoShortcut(e){
  if(!e||e.shiftKey||!(e.ctrlKey||e.metaKey||e.altKey||e.getModifierState?.('Meta')))return false;
  const k=String(e.key||'');
  return /^[a-z]$/i.test(k)?k.toLowerCase()==='z':e.code==='KeyZ'||((!e.code||e.code==='Unidentified')&&(e.keyCode===90||e.which===90));
}
/* Campo em que se digita: o desfazer é o do próprio campo. Interruptores,
   botões e controles deslizantes ficam com o foco depois do clique e não
   podem engolir o atalho. */
function gmUndoFocoDeTexto(el=document.activeElement){
  const tag=(el&&el.tagName)||'';
  if(tag==='TEXTAREA'||(el&&el.isContentEditable))return true;
  return tag==='INPUT'&&!/^(checkbox|radio|range|button|submit|reset|color|file|image)$/i.test(el.type||'');
}
document.addEventListener('keydown',e=>{
  if(gmUndoShortcut(e)){
    if(gmUndoFocoDeTexto()) return;                    // não roubar o undo de campos de texto
    // desenhando drenagem: Ctrl+Z remove o ÚLTIMO ponto do traçado em andamento
    if(S.tool==='dren' && S._drenBuf && S._drenBuf.length){
      e.preventDefault();
      S._drenBuf.pop();
      drenRedrawTmp();
      cmdLog(S._drenBuf.length? `desfez o último ponto (${S._drenBuf.length} restante${S._drenBuf.length>1?'s':''})` : 'traçado vazio','info');
      return;
    }
    e.preventDefault(); doUndo();
  }
});
function deleteVectorLayer(L,op){
  if(!L||!(S.layers||[]).includes(L))return false;
  const cutOwner=!op?.groupedCut&&window.CCMGISCava2?.cutForOutput(L);
  if(cutOwner)return window.CCMGISCava2.deleteCut(cutOwner.id);
  if(typeof canEditLayer==='function'&&!canEditLayer(L,false)){canEditLayer(L,true);return;}
  let cava2Delete=null;
  try{if(!op?.groupedCut)cava2Delete=window.CCMGISCava2?.beforeLayerDelete?.(L)||null;}catch(e){console.warn('snapshot Cava/DCE',e);}
  /* APAGAR A CAMADA DE UM DESENHO DA CAVA APAGA O DESENHO INTEIRO — pergunta antes (28/11/2026:
     a cava bruta de um projeto foi perdida assim, apagando camadas na árvore, e o projeto foi
     salvo em seguida; o desfazer só vale até recarregar a página). A camada publicada e o
     desenho editável (limite, bancadas, rampa, edições, aba) saem juntos; sem a resposta "OK"
     nada é apagado. op.semPergunta: exclusões que o próprio módulo da Cava já confirmou. */
  if(cava2Delete&&cava2Delete.kind!=='output'&&cava2Delete.design&&!(op&&op.semPergunta)){
    const nome=cava2Delete.design.nome||'desenho';
    if(!confirm('Apagar a camada “'+L.name+'” apaga também o desenho editável “'+nome+'” inteiro na aba Cava: limite, bancadas, rampa e edições.\n\nDepois de salvar e recarregar não há como desfazer. Apagar mesmo assim?')){
      try{cmdLog('camada “'+L.name+'” mantida — o desenho “'+nome+'” não foi apagado','info');}catch(_){}
      return false;
    }
  }
  if(!op?.groupedCut)undoPush({t:'layer', L, idx:S.layers.indexOf(L),cava2Delete,arvore:(S.stack||[]).slice()});
  if(L.llayer) map.removeLayer(L.llayer);
  S.layers=S.layers.filter(l=>l.id!==L.id);
  /* Apagar a camada publicada deve apagar também o desenho editável e sua
     aba; caso contrário o próximo evento do motor republicaria a camada. */
  try{if(cava2Delete&&window.CCMGISCava2?.onLayerDeleted)
    window.CCMGISCava2.onLayerDeleted(L,cava2Delete);}catch(e){console.warn('remoção Cava/DCE',e);}
  /* CAMADA DA PILHA APAGADA = ESTADO MORTO: o S._rb31 em memória guardava
     todas as bancadas; qualquer "Gerar" depois redesenhava a camada apagada
     inteira ("ele volta com a camada que estava apagada"). Se a camada é a
     uni, o limite ou a fonte do estado corrente, o estado morre junto. */
  try{
    const st=S._rb31;
    if(st&&(
      (st.lays&&Object.keys(st.lays).some(k=>st.lays[k]===L))||
      String(st.srcLayerId)===String(L.id)||
      (L._rb31Recipe&&st.srcLayerId!=null&&
        String(L._rb31Recipe.srcLayerId)===String(st.srcLayerId))||
      (L._cavaLimiteDin&&String(st.srcLayerId)===String(L.id))
    ))S._rb31=null;
  }catch(e){}
  if(S.activeId===L.id) S.activeId=S.layers.length? S.layers[0].id : null;
  if(S.selFeat && S.selFeat.layerId===L.id){ S.selFeat=null; clearVertices(); }
  refreshUI();
  if(typeof refreshTinPanel==='function' &&
     document.getElementById('sideGeo').style.display!=='none') refreshTinPanel();
  /* seletor de limite da cava era uma FOTOGRAFIA de quando o painel abriu:
     camadas apagadas continuavam listadas ("ainda estão na memória"). */
  try{ if(typeof refreshCavaMineracao==='function')refreshCavaMineracao(); }catch(e){}
  toast('Camada "'+L.name+'" removida');
}
/* Exportador de UMA camada — usado tanto pelo menu "Exportar ▾" quanto pelo
   botão "Salvar" do modal de propriedades. Antes eram dois blocos separados que
   saíram de sincronia: um oferecia KML mas não tratava, o outro tratava mas não
   oferecia. Agora é um só. */
async function exportLayerAs(L){
  if(!L) { toast('Sem camada ativa'); return; }
  if(L.gtype==='polygon')autoAreaSyncLayer(L);
  const choice=prompt(
    `Exportar "${L.name}" como:\n`+
    `  1 = Shapefile (.zip)\n`+
    `  2 = GeoJSON\n`+
    `  3 = KML (Google Earth)\n`+
    `  4 = DXF 3D (cotas Z por vértice)\n\n`+
    `Opcional: informe também o CRS de saída (código EPSG).\n`+
    `Ex.: "1 4326" = shapefile em WGS84.  Enter = ${S.workCRS}.\n`+
    `O KML é sempre WGS84; o DXF 3D usa o CRS atual do projeto.`, '1');
  if(choice==null) return;
  const parts=choice.trim().split(/\s+/);
  const kind=parts[0];
  let tgt=S.workCRS;
  if(parts[1]){
    const c=parts[1].toUpperCase().startsWith('EPSG') ? parts[1].toUpperCase() : 'EPSG:'+parts[1];
    if(CRS_DEFS[c]) tgt=c; else toast('CRS '+c+' desconhecido — usando '+S.workCRS);
  }
  const base=L.name.replace(/[^\w.-]+/g,'_')||'camada';
  if(kind==='2'){
    download(new Blob([JSON.stringify(layerToGeoJSON(L),null,1)],{type:'application/json'}), base+'.geojson');
    toast('GeoJSON exportado');
  } else if(kind==='3'){
    download(new Blob([layerToKML(L)],{type:'application/vnd.google-earth.kml+xml'}), base+'.kml');
    toast('KML exportado (WGS84)');
  } else if(kind==='4'){
    const dxf=dxfFromLayers([L]);
    download(new Blob([dxf],{type:'application/dxf'}), base+'_3D.dxf');
    toast('DXF 3D exportado · '+S.workCRS+' · cotas Z preservadas');
  } else if(kind==='1'){
    await exportLayer(L, tgt);
    toast('Shapefile exportado · '+tgt);
  } else { toast('Opção inválida'); }
}

document.getElementById('lpSave').onclick=()=>exportLayerAs(lpLayer);
document.getElementById('lpDel').onclick=()=>{
  if(!lpLayer) return;
  if(typeof canEditLayer==='function'&&!canEditLayer(lpLayer,false)){canEditLayer(lpLayer,true);return;}
  document.getElementById('lpModal').classList.remove('on');
  deleteVectorLayer(lpLayer); lpLayer=null;
};
document.getElementById('lpApply').onclick=()=>{
  if(document.querySelector('.lptabs [data-lpt="lbl"]').classList.contains('on')){
    document.getElementById('lbApply').click();
    return;
  }
  const dimFields=document.getElementById('gmDimLayerStyle');
  if(window.GeoMineDimensions?.isLayer(lpLayer)&&dimFields?.applyChanges&&!dimFields.applyChanges())return;
  if(lpLayer?.sym.mode==='cat'){
    const s=lpLayer.sym,field=document.getElementById('lpField').value,ramp=document.getElementById('lpRamp').value;
    if(!s.cats?.length||s.field!==field||s.ramp!==ramp){
      document.getElementById('btnLpClassify').click();
      return;
    }
  }
  lpCollect(); layoutSeVisivel();
};
document.getElementById('lpZoom').onclick=()=>{ if(lpLayer) fitLayer(lpLayer); document.getElementById('lpModal').classList.remove('on'); };
document.getElementById('lpAttr').onclick=()=>{ if(!lpLayer) return;
  S.activeId=lpLayer.id; document.getElementById('lpModal').classList.remove('on');
  if(window.matchMedia('(max-width:720px)').matches) document.getElementById('right').classList.remove('open');
  attrOpenLayer(lpLayer); };
document.getElementById('lpMode').addEventListener('change',()=>{
  if(!lpLayer) return;
  if(typeof canEditLayer==='function'&&!canEditLayer(lpLayer,false)){canEditLayer(lpLayer,true);lpSyncCtrl();return;}
  const mode=document.getElementById('lpMode').value,changed=lpLayer.sym.mode!==mode;
  const done=changed?trackInheritedStyle(lpLayer):null;
  if(changed&&lpLayer.sym.mode==='grad')lpLayer.sym.graduatedField=lpLayer.sym.field;
  lpLayer.sym.mode=mode;
  if(changed){done();drawLayer(lpLayer);refreshUI();}
  lpSyncCtrl(); renderLpClasses(); syncSymPanel(); });
document.getElementById('btnLpClassify').onclick=()=>{
  if(!lpLayer) return;
  if(typeof canEditLayer==='function'&&!canEditLayer(lpLayer,false)){canEditLayer(lpLayer,true);return;}
  const ok=classifyCore(lpLayer, lpLayer.sym.mode,
    document.getElementById('lpField').value,
    +document.getElementById('lpNCls').value,
    document.getElementById('lpMethod').value,
    document.getElementById('lpRamp').value);
  if(ok){ renderLpClasses(); lpInfoRender(lpLayer); syncSymPanel(); }
};
document.getElementById('btnLpPointSymbols').onclick=()=>{
  if(!lpLayer||!window.GeoMinePointSymbols)return;
  if(typeof canEditLayer==='function'&&!canEditLayer(lpLayer,false)){canEditLayer(lpLayer,true);return;}
  const done=trackInheritedStyle(lpLayer);
  const n=window.GeoMinePointSymbols.applyToLayer(lpLayer,{force:true});
  done();
  renderLpClasses();drawLayer(lpLayer);refreshUI();renderClassList();layoutSeVisivel();
  lpInfoRender(lpLayer);
  toast(n?`${n} categoria${n===1?'':'s'} associada${n===1?'':'s'} à biblioteca de símbolos`:'Nenhum valor conhecido na biblioteca');
};
function lpApplyPointSizeAll(step=0){
  const L=lpLayer,inp=document.getElementById('lpPtSize');
  if(!L||L.gtype!=='point'||!inp)return;
  if(typeof canEditLayer==='function'&&!canEditLayer(L,false)){canEditLayer(L,true);return;}
  if(!Number.isFinite(inp.valueAsNumber))inp.value=String(ptCfg(L).size);
  if(step)inp.stepUp(step);
  const n=lpPointSizeSetAll(L,inp.value);
  renderGeneralStyle(L);
  inp.value=String(ptCfg(L).size);
  if(L.sym.mode==='cat'&&window.GeoMinePointSymbols)window.GeoMinePointSymbols.rememberLayer(L);
  renderLpClasses();drawLayer(L);refreshUI();renderClassList();layoutSeVisivel();lpPointSizeSync(L);
  toast(`Tamanho geral de ${ptCfg(L).size} px aplicado a ${n} categoria${n===1?'':'s'}`);
}
{ const b=document.getElementById('lpPtSizeAll'),inp=document.getElementById('lpPtSize');
  if(b)b.onclick=()=>lpApplyPointSizeAll();
  document.getElementById('lpPtSizeDown').onclick=()=>lpApplyPointSizeAll(-1);
  document.getElementById('lpPtSizeUp').onclick=()=>lpApplyPointSizeAll(1);
  if(inp){
    inp.addEventListener('input',()=>lpPointSizeArrows(inp));
    inp.addEventListener('change',()=>lpApplyPointSizeAll());
    inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();lpApplyPointSizeAll();}});
  }
}
document.getElementById('lpModal').addEventListener('click',e=>{ if(e.target.id==='lpModal') document.getElementById('lpModal').classList.remove('on'); });

/* ============================================================================
   CAD — desenho de precisão (aba Mapa)
   Entrada por coordenadas (absoluta, relativa, azimute+distância topográfico),
   modo ORTO, offset paralelo com junção em canto (miter) e exportação DXF R12.
   Tudo em metros no CRS de trabalho.
   ========================================================================== */
S.orthoOn=false; S.snapVtxOn=true; S.snapMidOn=false; S.snapEndOn=false; S.snapNearOn=true; S.snapCenterOn=true; S.snapEscopo='todas';

/* --- parser da entrada: "E,N" | "@dx,dy" | "@dist<az" | "dist<az" --- */
function cadParse(txt, last){
  const t=String(txt).trim().replace(',',',');   // vírgula decimal tratada abaixo
  const num=v=>parseFloat(String(v).replace(/\s/g,'').replace(',','.'));
  let m;
  if((m=t.match(/^@?\s*([-\d.,]+)\s*<\s*([-\d.,]+)$/))){          // polar: dist<azimute
    if(!last) return {err:'polar exige um vértice anterior'};
    const d=num(m[1]), az=num(m[2]);
    if(!isFinite(d)||!isFinite(az)) return {err:'polar inválida'};
    const rad=az*Math.PI/180;                                     // azimute: 0°=Norte, horário
    return {E:last[0]+d*Math.sin(rad), N:last[1]+d*Math.cos(rad)};
  }
  if((m=t.match(/^@\s*([-\d.,]+)[;\s]+([-\d.,]+)$/)) || (m=t.match(/^@\s*([-\d.,]+),([-\d.,]+)$/))){ // relativa
    if(!last) return {err:'relativa exige um vértice anterior'};
    const dx=num(m[1]), dy=num(m[2]);
    if(!isFinite(dx)||!isFinite(dy)) return {err:'relativa inválida'};
    return {E:last[0]+dx, N:last[1]+dy};
  }
  // absoluta: aceita "E,N" "E;N" "E N" (com decimais por ponto ou vírgula+espaço)
  const parts=t.split(/[;\s]+|,(?=\s)/).filter(Boolean);
  let E,N;
  if(parts.length>=2){ E=num(parts[0]); N=num(parts[1]); }
  else { const p2=t.split(','); if(p2.length===2){ E=num(p2[0]); N=num(p2[1]); } }
  if(isFinite(E)&&isFinite(N)) return {E,N};
  return {err:'formato: E,N · @dx,dy · @dist<azimute'};
}
function cadLastWork(){
  if(S.drawBuf&&S.drawBuf.length){
    const q=S.drawBuf[S.drawBuf.length-1];
    return fromWGS(S.workCRS,q[1],q[0]);
  }
  return S._cadLast||null;
}
function cadInsert(){
  const inp=document.getElementById('cadCoord');
  const r=cadParse(inp.value, cadLastWork());
  if(r.err){ toast('⚠ '+r.err); return; }
  const w=toWGS(S.workCRS,r.E,r.N);
  if(!wgsOK(w)){ toast('⚠ Coordenada fora do domínio do CRS de trabalho'); return; }
  const L=activeLayer();
  if(S.tool==='point'){
    if(!L||L.gtype!=='point'){ toast('Ative a ferramenta • com uma camada de pontos'); return; }
    addFeature(L,[[w[1],w[0]]]); S._cadLast=[r.E,r.N];
  } else if(S.tool==='line'||S.tool==='poly'){
    if(!GeoMineDrawingSession.acquire())return;
    S.drawBuf.push([w[1],w[0]]); redrawDraw();
    undoPush({t:'vtx'});
  } else { toast('Escolha antes a ferramenta • ⟋ ⬠ (o destino é perguntado ao ativar)'); return; }
  const out=document.getElementById('cadEcho');
  if(out) out.textContent=`→ E ${r.E.toFixed(3)}  N ${r.N.toFixed(3)}`+
    (S.drawBuf.length>1?`  ·  ${S.drawBuf.length} vértices`:'');
  inp.value=''; inp.focus();
}
/* --- ORTO: restringe o clique ao eixo dominante a partir do último vértice --- */
function orthoAdjust(ll){
  const last=S.drawBuf?.at(-1);
  return GeoMineOrtho.resolve(ll,{anchor:last?L2.latLng(last):null,crs:GeoMineDrawingSession.layer()?.crs||S.workCRS,snap:false}).latlng;
}
/* --- OFFSET paralelo (miter com proteção; d>0 = esquerda do sentido) --- */
function offsetRing(pts, d, closed){
  const n=pts.length; if(n<2) return null;
  const segs=[];
  const N=closed? n : n-1;
  for(let i=0;i<N;i++){
    const a=pts[i], b=pts[(i+1)%n];
    const dx=b[0]-a[0], dy=b[1]-a[1], len=Math.hypot(dx,dy);
    if(len<1e-9) continue;
    const nx=-dy/len, ny=dx/len;                       // normal à esquerda
    segs.push({a:[a[0]+nx*d, a[1]+ny*d], b:[b[0]+nx*d, b[1]+ny*d]});
  }
  if(!segs.length) return null;
  const inter=(s1,s2)=>{
    const x1=s1.a[0],y1=s1.a[1],x2=s1.b[0],y2=s1.b[1];
    const x3=s2.a[0],y3=s2.a[1],x4=s2.b[0],y4=s2.b[1];
    const den=(x1-x2)*(y3-y4)-(y1-y2)*(x3-x4);
    if(Math.abs(den)<1e-9) return null;                // paralelos: bevel
    const t=((x1-x3)*(y3-y4)-(y1-y3)*(x3-x4))/den;
    return [x1+t*(x2-x1), y1+t*(y2-y1)];
  };
  const MITER=Math.abs(d)*8;                           // limite p/ pontas explosivas
  const out=[];
  const M=segs.length;
  const jointAt=(i)=>{                                 // junção entre seg i e i+1
    const s1=segs[i], s2=segs[(i+1)%M];
    const p=inter(s1,s2);
    if(p && Math.hypot(p[0]-s1.b[0],p[1]-s1.b[1])<=MITER) return [p];
    return [s1.b, s2.a];                               // bevel
  };
  if(closed){
    for(let i=0;i<M;i++) jointAt(i).forEach(p=>out.push(p));
  } else {
    out.push(segs[0].a);
    for(let i=0;i<M-1;i++) jointAt(i).forEach(p=>out.push(p));
    out.push(segs[M-1].b);
  }
  return out;
}
/* A costura de uma polilinha fechada é uma quina como qualquer outra.
   O cálculo é feito em metros. Distâncias positivas ficam à esquerda. */
function cadContornosParalelos(poligonos,delta,antiHorario){
  const lib=window.ClipperLib,origem=poligonos[0][0][0],escala=1e6;
  const offset=new lib.ClipperOffset(8);
  for(const pol of poligonos)pol.forEach((anel,i)=>{
    const path=anel.map(p=>({X:Math.round((p[0]-origem[0])*escala),Y:Math.round((p[1]-origem[1])*escala)}));
    if(lib.Clipper.Orientation(path)!==(i===0))path.reverse();
    offset.AddPath(path,lib.JoinType.jtMiter,lib.EndType.etClosedPolygon);
  });
  const saidas=[];
  offset.Execute(saidas,delta*escala);
  return saidas.filter(path=>path.length>=3).map(path=>{
    if(!antiHorario)path.reverse();
    const anel=path.map(p=>[origem[0]+p.X/escala,origem[1]+p.Y/escala]);
    anel.push(anel[0].slice());
    return anel;
  });
}

function cadLadoDoToque(partes,p){
  let prox=null,menor=Infinity,lado=1;
  for(const parte of partes){
    const pts=parte.pts,n=pts.length;
    for(let i=0;i<(parte.fechada?n:n-1);i++){
      const a=pts[i],b=pts[(i+1)%n],d=edSegDist(p,a,b).d;
      if(d>=menor)continue;
      menor=d;prox=parte;
      lado=(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])>=0?1:-1;
    }
  }
  if(prox?.fechada){
    const dentro=pointInRing(p[0],p[1],prox.pts);
    return (dentro?1:-1)*Math.sign(measureRingSignedArea(prox.pts));
  }
  return lado;
}

function cadParalelaGeometria(L,f,distancia,lado,toque=null,aberta=offsetRing){
  if(!Number.isFinite(distancia)||distancia<=0)throw Error('Informe uma distância positiva em metros.');
  if(!f||!['line','polygon'].includes(L.gtype))throw Error('Selecione uma linha ou um polígono.');
  const crs=cadHatchMetricCRS(),origem=L.crs||S.workCRS;
  const proj=origem===crs?null:proj4(origem,crs);
  const metros=p=>proj?proj.forward([p[0],p[1]]):[p[0],p[1]];
  const perto=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<=1e-6;
  const partes=edRings(L,f).map(r=>{
    const pts=[];
    for(const q of r){
      const p=metros(q);
      if(!p.every(Number.isFinite))throw Error('Confira as coordenadas e o CRS da feição.');
      if(!pts.length||!perto(p,pts.at(-1)))pts.push(p);
    }
    const costura=pts.length>2&&perto(pts[0],pts.at(-1));
    if(costura)pts.pop();
    const fechada=L.gtype==='polygon'||costura;
    if(pts.length<(fechada?3:2)||fechada&&Math.abs(measureRingSignedArea(pts))<1e-12)
      throw Error('A feição não tem vértices distintos suficientes para gerar a paralela.');
    return {pts,fechada};
  });
  const p=toque&&metros(toque);
  let resultado=[];
  if(L.gtype==='polygon'){
    const polys=ringsToPolys(partes.map(({pts})=>[...pts,pts[0]]));
    if(polys.length){
      const antiHorario=measureRingSignedArea(polys[0][0])>0;
      const dentro=p?polys.some(([ext,...furos])=>pointInRing(...p,ext)&&!furos.some(r=>pointInRing(...p,r))):lado===(antiHorario?1:-1);
      resultado=cadContornosParalelos(polys,dentro?-distancia:distancia,antiHorario);
    }
  }else{
    if(p)lado=cadLadoDoToque(partes,p);
    for(const {pts,fechada} of partes){
      if(fechada){
        const antiHorario=measureRingSignedArea(pts)>0,delta=(antiHorario?-lado:lado)*distancia;
        for(const anel of cadContornosParalelos([[pts]],delta,antiHorario))resultado.push(anel);
      }else{
        const linha=aberta(pts,lado*distancia,false);
        if(linha?.length>=2)resultado.push(linha);
      }
    }
  }
  if(!resultado.length)throw Error('O contorno não comporta essa distância de offset interno. Reduza a distância.');
  if(proj)resultado=resultado.map(r=>r.map(p=>proj.inverse(p)));
  return {geom:resultado.length===1?resultado[0]:resultado,multi:resultado.length>1};
}

function cadOffset(){
  if(!S.selFeat){ toast('Toque numa feição de linha/polígono primeiro'); return; }
  const {layer:L,idx}=S.selFeat; const f=L.features[idx];
  if(!f||L.gtype==='point'){ toast('Offset vale para linhas e polígonos'); return; }
  let d=parseFloat(String(document.getElementById('cadOffD').value).replace(',','.'));
  if(!isFinite(d)||d===0){ toast('Distância inválida'); return; }
  if(document.getElementById('cadOffSide').value==='dir') d=-d;   // direita = normal negada
  if(!canEditLayer(L,true))return;
  let geometria;
  try{geometria=cadParalelaGeometria(L,f,Math.abs(d),Math.sign(d));}
  catch(err){toast(err.message);return;}
  const props={}; (L.fields||[]).forEach(fd=>props[fd.name]=fd.type==='N'||fd.type==='F'?0:'');
  if(props.FID!==undefined) props.FID=L.features.length;
  const nf={...geometria,props};
  L.features.push(nf);
  undoPush({t:'feat',L,feat:nf});
  drawLayer(L); refreshUI();
  toast(`Offset de ${Math.abs(d).toFixed(2)} m gerado (${edRings(L,nf).reduce((s,r)=>s+r.length,0)} vértices)`);
}
/* --------------------------------------------------------------------------
   HACHURA CAD VETORIAL
   Gera retas paralelas no CRS métrico de trabalho e recorta por paridade
   contra todos os anéis do polígono. A mesma rotina, portanto, respeita ilhas,
   polígonos multipartes e furos sem preencher áreas que deveriam ficar vazias.
   -------------------------------------------------------------------------- */
function cadHatchModal(){
  let bg=document.getElementById('cadHatchModal');
  if(bg)return bg;
  bg=document.createElement('div');bg.id='cadHatchModal';bg.className='modal-bg';
  bg.innerHTML=`<div class="modal" style="width:min(590px,95vw)">
    <div class="modal-h"><b>▨ Hachura CAD</b><div style="flex:1"></div>
      <button class="tbtn" id="cadHatchX" title="Fechar">✕</button></div>
    <div class="modal-b">
      <div class="hout" id="cadHatchSource">Selecione um polígono ou uma polilinha fechada.</div>
      <div class="row2" style="margin-top:8px">
        <div><label class="field">Definir o contorno</label><select id="cadHatchOrigin">
          <option value="selected">Usar a feição selecionada</option>
          <option value="inside">Clicar dentro de uma área fechada</option>
        </select></div>
        <div><label class="field">Destino</label><select id="cadHatchDest">
          <option value="new">Nova camada de linhas</option>
          <option value="same">Na própria feição/camada</option>
        </select></div>
      </div>
      <div class="row2" style="margin-top:8px">
        <div><label class="field">Padrão</label><select id="cadHatchPattern"><option value="parallel">Paralela (ANSI31)</option><option value="cross">Cruzada</option><option value="double">Dupla (ANSI32)</option><option value="solid">Sólida</option></select></div>
        <div><label class="field">Tolerância de fechamento (m)</label><input id="cadHatchTolerance" type="number" value="0.001" min="0.000001" step="0.001"></div>
      </div>
      <div class="row3" style="margin-top:8px">
        <div><label class="field">Ângulo (°)</label><input id="cadHatchAngle" type="number" value="45" step="1"></div>
        <div><label class="field">Espaçamento (m)</label><input id="cadHatchSpacing" type="number" value="5" min="0.001" step="0.5"></div>
        <div><label class="field">Espessura</label><input id="cadHatchWeight" type="number" value="1" min="0.25" max="12" step="0.25"></div>
      </div>
      <div class="row2" style="margin-top:8px">
        <div><label class="field">Cor</label><input id="cadHatchColor" type="color" value="#f5a524"></div>
        <div><label class="field">Nome da nova camada</label><input id="cadHatchName" type="text" value="Hachura CAD"></div>
      </div>
      <input id="cadHatchCross" type="checkbox" hidden>
      <label class="field" style="display:flex;align-items:center;gap:8px;margin-top:5px;cursor:pointer">
        <input id="cadHatchReplace" type="checkbox" checked style="width:auto;accent-color:var(--amber)"> Substituir a hachura vinculada existente
      </label>
      <div class="hint" style="margin-top:8px">Selecione um polígono ou uma polilinha fechada, ou clique numa região delimitada por linhas visíveis. Ângulo: 0° = Leste–Oeste; 90° = vertical. O padrão é recortado nos limites e furos. Esc cancela; Ctrl+Z desfaz.</div>
      <button class="tbtn" id="cadHatchOk" style="width:100%;justify-content:center;margin-top:12px;background:var(--amber);color:#1a1206;font-weight:700">Criar hachura</button>
    </div></div>`;
  document.body.appendChild(bg);
  bg.querySelector('#cadHatchX').onclick=()=>bg.classList.remove('on');
  bg.addEventListener('click',e=>{if(e.target===bg)bg.classList.remove('on');});
  bg.querySelector('#cadHatchOk').onclick=cadHatchStart;
  return bg;
}
function cadHatchOpen(){
  window.GeoMineCadHatch?.cancel();
  if(S.tool==='cad-hatch')setTool('select');
  const bg=cadHatchModal(),sf=S.selFeat,
    ok=sf&&S.layers.includes(sf.layer)&&sf.layer.features[sf.idx]&&
      (sf.layer.gtype==='polygon'||sf.layer.gtype==='line'&&cadHatchRingsWork(sf.layer,sf.layer.features[sf.idx],cadHatchMetricCRS(),sf.partIdx).length);
  const out=bg.querySelector('#cadHatchSource');
  out.innerHTML=ok?`Selecionado: <b>${esc(sf.layer.name)}</b> · feição #${sf.idx+1}`:
    'Nenhum contorno fechado selecionado — escolha “clicar dentro” ou selecione um polígono/polilinha fechada.';
  bg.querySelector('#cadHatchOrigin').value=ok?'selected':'inside';
  bg.classList.add('on');
}
function cadHatchCfg(){
  const q=id=>document.getElementById(id),num=id=>parseFloat(String(q(id).value).replace(',','.'));
  return {origin:q('cadHatchOrigin').value,dest:q('cadHatchDest').value,
    angle:num('cadHatchAngle'),spacing:num('cadHatchSpacing'),weight:num('cadHatchWeight'),
    color:q('cadHatchColor').value||'#f5a524',name:q('cadHatchName').value.trim()||'Hachura CAD',
    pattern:q('cadHatchPattern').value,tolerance:num('cadHatchTolerance'),
    cross:q('cadHatchCross').checked||q('cadHatchPattern').value==='cross',replace:q('cadHatchReplace').checked};
}
function cadHatchMetricCRS(){
  const crs=S.workCRS||'EPSG:31982',definition=proj4.defs(crs);
  if(!/4326|4674|4618|4989/.test(crs)&&!/(longlat|latlong)/i.test(crs+' '+JSON.stringify(definition||'')))return crs;
  const c=map.getCenter(),zone=Math.max(1,Math.min(60,Math.floor((c.lng+180)/6)+1));
  return '+proj=utm +zone='+zone+(c.lat<0?' +south':'')+' +datum=WGS84 +units=m +no_defs';
}
function cadHatchRingsWork(L,f,crs=cadHatchMetricCRS(),partIdx,tolerance=.001){
  let src;
  if(L.gtype==='line'){
    const convert=L.crs===crs?p=>[p[0],p[1]]:proj4(L.crs,crs).forward;
    const raw=Array.isArray(f.geom?.[0]?.[0])?f.geom:[f.geom];
    const work={geom:raw.map(r=>Array.isArray(r)?r.map(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])?convert([p[0],p[1]]):null):[])};
    return window.GeoMineHatchBoundaries?.closedRings(work,tolerance,partIdx)||[];
  }
  src=Array.isArray(f.geom?.[0]?.[0])?f.geom:[f.geom];
  if(!f.multi&&src.length>1)src=[src.reduce((a,b)=>b.length>a.length?b:a)];
  if(!src.every(r=>Array.isArray(r)&&r.length>=3&&r.every(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]))))return [];
  const convert=L.crs===crs?p=>[p[0],p[1]]:proj4(L.crs,crs).forward;
  return src.filter(r=>Array.isArray(r)&&r.length>=3).map(r=>{
    if(!r.every(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])))return [];
    const w=r.map(p=>convert([p[0],p[1]]));
    if(w.length>3&&Math.hypot(w[0][0]-w.at(-1)[0],w[0][1]-w.at(-1)[1])<1e-7)w.pop();
    return w;
  }).filter(r=>r.length>=3);
}
function cadHatchScan(rings,angle,spacing,offset=0){
  const a=((angle%180)+180)%180*Math.PI/180,d=[Math.cos(a),Math.sin(a)],n=[-d[1],d[0]];
  let mn=Infinity,mx=-Infinity;
  rings.forEach(r=>r.forEach(p=>{const s=p[0]*n[0]+p[1]*n[1];if(s<mn)mn=s;if(s>mx)mx=s;}));
  const first=Math.ceil((mn-offset-1e-8)/spacing),last=Math.floor((mx-offset+1e-8)/spacing),count=last-first+1;
  if(count>20000)throw new Error(`Espaçamento muito pequeno: seriam ${count.toLocaleString('pt-BR')} linhas. Use pelo menos ${((mx-mn)/20000).toFixed(3)} m.`);
  const out=[],eps=Math.max(1e-8,spacing*1e-8);
  for(let k=first;k<=last;k++){
    const c=k*spacing+offset,ts=[];
    rings.forEach(r=>{
      for(let i=0,j=r.length-1;i<r.length;j=i++){
        const p=r[j],q=r[i],sp=p[0]*n[0]+p[1]*n[1],sq=q[0]*n[0]+q[1]*n[1];
        /* regra semiaberta: vértice tocado conta uma vez, evitando pares falsos */
        if(!((sp<=c&&sq>c)||(sq<=c&&sp>c)))continue;
        const u=(c-sp)/(sq-sp),x=p[0]+(q[0]-p[0])*u,y=p[1]+(q[1]-p[1])*u;
        ts.push(x*d[0]+y*d[1]);
      }
    });
    ts.sort((x,y)=>x-y);
    // Coincident intersections cancel in pairs (shared polygon edges and
    // tangencies). Deduplicating them once incorrectly drops adjacent parts.
    const t=[];for(let i=0;i<ts.length;){let j=i+1;while(j<ts.length&&Math.abs(ts[j]-ts[i])<=eps)j++;if((j-i)%2)t.push(ts[i]);i=j;}
    for(let i=0;i+1<t.length;i+=2)if(t[i+1]-t[i]>eps)out.push([
      [d[0]*t[i]+n[0]*c,d[1]*t[i]+n[1]*c],
      [d[0]*t[i+1]+n[0]*c,d[1]*t[i+1]+n[1]*c]]);
    if(out.length>100000)throw Error('O padrão excede 100.000 segmentos. Aumente o espaçamento.');
  }
  return out;
}
function cadHatchSegments(rings,cfg){
  let out=cadHatchScan(rings,cfg.angle,cfg.spacing);
  if(cfg.cross||cfg.pattern==='cross')out=out.concat(cadHatchScan(rings,cfg.angle+90,cfg.spacing));
  if(cfg.pattern==='double')out=out.concat(cadHatchScan(rings,cfg.angle,cfg.spacing,cfg.spacing*.2));
  if(out.length>100000)throw Error('O padrão excede 100.000 segmentos. Aumente o espaçamento.');
  return out;
}
let cadHatchWorkerJob=null,cadHatchSequence=0;
function cadHatchWorker(type,payload){
  if(cadHatchWorkerJob)cadHatchWorkerJob.abort();
  return new Promise((resolve,reject)=>{
    const source=GeoMineHatchBoundaries.workerSource()+'\nconst S={workCRS:"work"};const reproj=(a,b,x,y)=>[x,y];\n'+
      polygonizeLines.toString()+'\n'+cadHatchScan.toString()+'\n'+cadHatchSegments.toString()+
      '\nself.onmessage=e=>{try{const p=e.data;const result=p.type==="infer"?GeoMineHatchBoundaries.faceAt(p.paths,p.point,p.tolerance,(paths,tolerance)=>polygonizeLines({crs:"work",features:paths.map(geom=>({geom,multi:false}))},tolerance)):cadHatchSegments(p.rings,p.cfg);self.postMessage({result});}catch(e){self.postMessage({error:e.message});}};';
    const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'})),worker=new Worker(url);
    const job={abort(){finish(Object.assign(Error('Hachura cancelada'),{name:'AbortError'}));}};
    const finish=(error,value)=>{worker.terminate();URL.revokeObjectURL(url);if(cadHatchWorkerJob===job)cadHatchWorkerJob=null;if(error)reject(error);else resolve(value);};
    cadHatchWorkerJob=job;worker.onmessage=e=>e.data.error?finish(Error(e.data.error)):finish(null,e.data.result);
    worker.onerror=e=>finish(Error(e.message||'Não foi possível calcular a hachura.'));worker.postMessage({type,...payload});
  });
}
function cadHatchDesarma(){
  if(S._cadHatchMapHandler)try{map.off('click',S._cadHatchMapHandler);}catch(_){}
  if(S._pickCancel===S._cadHatchCancelPick)S._pickCancel=null;
  S._cadHatchMapHandler=null;S._pickCadHatch=null;S._cadHatchCancelPick=null;
}
function cadHatchCancel(){cadHatchSequence++;cadHatchWorkerJob?.abort();cadHatchDesarma();}
function cadHatchContext(layers,watchCatalog=false){
  const project=S.projectId,generation=window.GeoMineSessionAutosave?.state?.generation,sequence=cadHatchSequence,crs=S.workCRS,
    catalog=watchCatalog?S.layers.slice():null,
    snapshots=[...new Set(layers)].map(L=>({L,visible:L.visible,revision:L._rev,features:L.features,geometries:L.features.map(f=>f.geom)}));
  return ()=>S.projectId===project&&window.GeoMineSessionAutosave?.state?.generation===generation&&cadHatchSequence===sequence&&S.workCRS===crs&&
    (!catalog||catalog.length===S.layers.length&&catalog.every((L,i)=>L===S.layers[i]))&&
    snapshots.every(q=>S.layers.includes(q.L)&&q.L.visible===q.visible&&q.L._rev===q.revision&&q.L.features===q.features&&q.L.features.length===q.geometries.length&&q.L.features.every((f,i)=>f.geom===q.geometries[i]));
}
async function cadHatchCreate(L,idx,cfg,options={}){
  const f=L?.features?.[idx],real=!!f&&S.layers.includes(L),crs=options.crs||cadHatchMetricCRS(),current=options.current||(real?cadHatchContext([L]):()=>false);
  if(!current())return false;
  if(!Number.isFinite(cfg.angle)||!Number.isFinite(cfg.spacing)||!(cfg.spacing>0)||!Number.isFinite(cfg.weight)||!(cfg.weight>0)){toast('Revise ângulo, espaçamento e espessura');return false;}
  const linked=cfg.dest==='same'&&real;
  if(linked&&!canEditLayer(L,true))return false;
  try{
    const rings=options.rings||cadHatchRingsWork(L,f,crs,options.partIdx,cfg.tolerance??.001);
    if(!rings.length){toast('Selecione um polígono ou uma polilinha realmente fechada.');return false;}
    const solida=cfg.pattern==='solid';
    if(!solida)toast('Calculando a hachura… Esc cancela');
    const segs=solida?[]:await GeoMineCadHatch.segments(rings,cfg);
    if(!current())return false;
    if(!solida&&!segs.length){toast('Nenhuma linha dentro do contorno; reduza o espaçamento.');return false;}
    if(linked&&!canEditLayer(L,false))return false;
    const outputCRS=real?L.crs:S.workCRS,convert=crs===outputCRS?p=>p.slice():proj4(crs,outputCRS).forward,
      back=segs.map(s=>s.map(p=>convert(p.slice()))),
      /* contorno fechado no CRS da camada de saída: é o que a hachura sólida preenche e o que permite refazer o
         padrão depois, pelas propriedades */
      contorno=rings.map(r=>{const c=r.map(p=>convert(p.slice())),u=c[c.length-1];if(u[0]!==c[0][0]||u[1]!==c[0][1])c.push(c[0].slice());return c;}),
      solido={segments:[],angle:cfg.angle,spacing:cfg.spacing,cross:false,pattern:'solid',color:cfg.color,weight:cfg.weight,opacity:cfg.opacity??.5};
    if(linked){
      const old=Array.isArray(f.cadHatches)?JSON.parse(JSON.stringify(f.cadHatches)):[];
      undoPush({t:'hatch',L,f,old});
      const h=solida?solido:{segments:back,angle:cfg.angle,spacing:cfg.spacing,cross:cfg.cross,pattern:cfg.pattern||'parallel',color:cfg.color,weight:cfg.weight,opacity:1};
      f.cadHatches=cfg.replace?[h]:old.concat([h]);drawLayer(L);refreshUI();S.activeId=L.id;S.selFeat={layer:L,layerId:L.id,idx};highlightSel();
    }else{
      const props={TIPO:'Hachura CAD',ORIGEM:real?L.name:'Área fechada',ANGULO:cfg.angle,ESPACO_M:cfg.spacing,PADRAO:cfg.pattern||'parallel',CRUZADA:cfg.cross||cfg.pattern==='cross'?'Sim':'Não'},
        feicao=solida?{geom:contorno,multi:true,props,cadHatches:[solido]}:
          {geom:back,multi:true,props,cadHatchDef:{rings:contorno,anchor:back[0][0].slice(0,2)}},
        out=addLayer({...(real?{sourceLayer:L}:{}),name:cfg.name,gtype:'line',crs:outputCRS,features:[feicao],color:cfg.color,
          fields:[{name:'TIPO',type:'C',length:24},{name:'ORIGEM',type:'C',length:80},{name:'ANGULO',type:'N',length:12,decimal:3},{name:'ESPACO_M',type:'N',length:12,decimal:3},{name:'PADRAO',type:'C',length:20},{name:'CRUZADA',type:'C',length:5}]});
      out.weight=cfg.weight;out.sym.weight=cfg.weight;out.sym.stroke=cfg.color;out.sym.color=cfg.color;
      S.selFeat=null;if(S.msel?.items?.length)mselClear(true);highlightSel();drawLayer(out);refreshUI();undoPush({t:'layeradd',L:out});
    }
    cadHatchDesarma();setTool('select');toast(solida?'Hachura sólida criada — Ctrl+Z desfaz':`${segs.length.toLocaleString('pt-BR')} segmento(s) de hachura criados — Ctrl+Z desfaz`);return true;
  }catch(e){if(e.name!=='AbortError'&&current())toast(e.message||String(e));return false;}
}
function cadHatchBoundaryData(latlng,crs){
  const paths=[],layers=[],point=fromWGS(crs,latlng.lng,latlng.lat);let target=null,count=0;
  const ordered=typeof stackSync==='function'?stackSync().filter(n=>n.t==='L').map(n=>n.o):S.layers;
  for(const L of ordered){
    if(L.visible===false||!['line','polygon'].includes(L.gtype)||!L.features?.length)continue;
    const convert=L.crs===crs?p=>[p[0],p[1]]:proj4(L.crs,crs).forward;let used=false;
    for(let idx=0;idx<L.features.length;idx++){
      const f=L.features[idx];if(!f?.geom||f.props?.TIPO==='Hachura CAD'||!featureVisible(L,f))continue;
      const raw=Array.isArray(f.geom[0]?.[0])?f.geom:[f.geom],rings=[];
      if(L.gtype==='polygon'){
        const work=cadHatchRingsWork(L,f,crs);let inside=false,contains=false;
        for(const ring of work){if(pointInRing(point[0],point[1],ring)){inside=!inside;contains=true;}}
        if(!contains)continue;
        if(inside&&!target)target={L,idx};
        for(const ring of work)rings.push(ring.concat([ring[0].slice()]));
      }else{
        for(const r of raw){let run=[];
          for(const p of r||[]){if(Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]))run.push(convert([p[0],p[1]]));else{if(run.length>1)rings.push(run);run=[];}}
          if(run.length>1)rings.push(run);
        }
      }
      for(const ring of rings){count+=ring.length-1;if(count>50000)throw Error('Há mais de 50.000 segmentos nos limites visíveis. Selecione o contorno ou oculte as camadas que não serão usadas.');paths.push(ring);used=true;}
    }
    if(used)layers.push(L);
  }
  return {paths,point,layers,target};
}
function cadHatchFindAt(latlng){return cadHatchBoundaryData(latlng,cadHatchMetricCRS()).target;}
function cadHatchArmPick(cfg){
  cadHatchDesarma();setTool('cad-hatch');let busy=false;
  const pick=latlng=>{
    if(busy||!latlng)return;busy=true;
    S._cadHatchPending=(async()=>{
      let current;
      try{
        const crs=cadHatchMetricCRS(),data=cadHatchBoundaryData(latlng,crs);current=cadHatchContext(data.layers,true);
        if(!data.paths.length){toast('Nenhum limite fechado nesse ponto. Clique dentro de outra área ou Esc.');return false;}
        toast('Reconhecendo a área fechada… Esc cancela');
        const result=await GeoMineCadHatch.inferAt(data.paths,data.point,cfg.tolerance);
        if(!current())return false;
        if(!result.ok){toast(result.message||'As linhas não fecham uma região nesse ponto.');return false;}
        return await cadHatchCreate(data.target?.L,data.target?.idx,cfg,{crs,rings:result.rings,current});
      }catch(e){if(e.name!=='AbortError'&&(!current||current()))toast(e.message||String(e));return false;}
      finally{busy=false;}
    })();return S._cadHatchPending;
  };
  S._pickCadHatch=(L,idx,latlng)=>pick(latlng);
  S._cadHatchMapHandler=e=>pick(e.latlng);map.on('click',S._cadHatchMapHandler);
  S._cadHatchCancelPick=()=>{cadHatchCancel();toast('Hachura cancelada');};S._pickCancel=S._cadHatchCancelPick;
  toast('Clique dentro da área fechada por polígonos ou linhas visíveis — Esc cancela');
}
function cadHatchStart(){
  cadHatchCancel();const cfg=cadHatchCfg(),bg=document.getElementById('cadHatchModal');
  if(!Number.isFinite(cfg.tolerance)||cfg.tolerance<0||!Number.isFinite(cfg.angle)||!(cfg.spacing>0)||!(cfg.weight>0)){toast('Revise os parâmetros da hachura.');return Promise.resolve(false);}
  if(bg)bg.classList.remove('on');document.activeElement?.blur?.();
  if(cfg.origin==='inside'){cadHatchArmPick(cfg);return Promise.resolve(true);}
  const sf=S.selFeat;
  if(!sf||!S.layers.includes(sf.layer)||!['polygon','line'].includes(sf.layer.gtype)){toast('Selecione um polígono ou uma polilinha fechada.');return Promise.resolve(false);}
  setTool('cad-hatch');const sequence=cadHatchSequence;
  S._cadHatchPending=cadHatchCreate(sf.layer,sf.idx,cfg,{partIdx:sf.partIdx}).finally(()=>{if(cadHatchSequence===sequence&&S.tool==='cad-hatch'&&!S._pickCadHatch)setTool('select');});return S._cadHatchPending;
}
/* PROPRIEDADES DA HACHURA: com uma hachura selecionada (a feição da camada "Hachura CAD" ou a feição que tem
   hachura vinculada), o painel mostra padrão, ângulo, espaçamento, espessura, cor e opacidade, e "Aplicar" refaz
   a hachura no mesmo contorno. */
function ppCadHatchAlvo(L,f){
  if(!L||!f||L.gtype!=='line'&&L.gtype!=='polygon')return null;
  const propria=f.props?.TIPO==='Hachura CAD',h=Array.isArray(f.cadHatches)&&f.cadHatches.length?f.cadHatches[f.cadHatches.length-1]:null;
  if(!propria&&!h)return null;
  const padrao=h?.pattern||(propria?String(f.props.PADRAO||'parallel'):'parallel');
  return {propria,h,padrao:['parallel','cross','double','solid'].includes(padrao)?padrao:'parallel',
    angulo:Number(h?.angle??f.props?.ANGULO??45),espaco:Number(h?.spacing??f.props?.ESPACO_M??5),
    espessura:Number(h?.weight??(propria?L.sym?.weight??L.weight:1)??1),
    cor:h?.color||(propria?L.sym?.stroke||L.sym?.color:null)||'#f5a524',opacidade:Number(h?.opacity??(padrao==='solid'?.5:1)),
    refaz:!propria||padrao==='solid'||!!f.cadHatchDef?.rings?.length};
}
function ppCadHatchHTML(L,f){
  const a=ppCadHatchAlvo(L,f);if(!a)return '';
  const op=(v,r)=>'<option value="'+v+'"'+(a.padrao===v?' selected':'')+'>'+r+'</option>',num=v=>Number.isFinite(v)?v:'';
  let b='<div data-cad-hatch-props>';
  if(!a.refaz)b+='<div class="hint">Esta hachura foi criada numa versão anterior e não guarda o contorno: para mudar o padrão, crie a hachura de novo.</div>';
  else b+='<div class="row2"><div><label class="field">Padrão</label><select data-ch="padrao">'+op('parallel','Paralela (ANSI31)')+op('cross','Cruzada')+op('double','Dupla (ANSI32)')+op('solid','Sólida')+'</select></div>'+
    '<div><label class="field">Cor</label><input type="color" data-ch="cor" value="'+esc(/^#[0-9a-f]{6}$/i.test(a.cor)?a.cor:'#f5a524')+'"></div></div>'+
    '<div class="row3" style="margin-top:6px"><div><label class="field">Ângulo°</label><input type="number" data-ch="angulo" step="1" value="'+num(a.angulo)+'"></div>'+
    '<div><label class="field">Espaço (m)</label><input type="number" data-ch="espaco" min="0.001" step="0.5" value="'+num(a.espaco)+'"></div>'+
    '<div><label class="field">Traço</label><input type="number" data-ch="espessura" min="0.25" max="12" step="0.25" value="'+num(a.espessura)+'"></div></div>'+
    '<div style="margin-top:6px"><label class="field">Opacidade (%)</label><input type="number" data-ch="opacidade" min="5" max="100" step="5" value="'+Math.round(a.opacidade*100)+'"></div>'+
    '<button type="button" class="tbtn" data-ch="aplicar" onclick="ppCadHatchApply(this)" style="width:100%;justify-content:center;margin-top:8px;background:var(--amber);color:#1a1206;font-weight:700">Aplicar à hachura</button>'+
    '<div class="hint" style="margin-top:5px">Sólida preenche o contorno; ângulo e espaçamento valem para os padrões de traços.</div>';
  return ppCardHTML('Hachura',b+'</div>','data-prop-selection="cad-hatch"');
}
async function ppCadHatchApply(botao){
  const caixa=botao?.closest?.('[data-cad-hatch-props]')||document.querySelector('[data-cad-hatch-props]');if(!caixa)return false;
  const L=S.layers.find(x=>x.id===S.activeId)&&ppSelectedFeature(S.layers.find(x=>x.id===S.activeId))?S.layers.find(x=>x.id===S.activeId):S.selFeat?.layer,
    sel=L&&ppSelectedFeature(L);if(!sel)return false;
  const f=sel.f,idx=sel.idx,a=ppCadHatchAlvo(L,f);if(!a||!a.refaz)return false;
  const v=k=>caixa.querySelector('[data-ch="'+k+'"]')?.value,n=k=>parseFloat(String(v(k)).replace(',','.'));
  const cfg={pattern:v('padrao'),angle:n('angulo'),spacing:n('espaco'),weight:n('espessura'),color:v('cor')||a.cor,
    opacity:Math.max(.05,Math.min(1,(n('opacidade')||100)/100)),cross:v('padrao')==='cross',tolerance:.001,replace:true,dest:'same'};
  if(!Number.isFinite(cfg.angle)||!(cfg.spacing>0)||!(cfg.weight>0)){toast('Revise ângulo, espaçamento e espessura');return false;}
  if(!a.propria){                                  // hachura vinculada: o contorno é a própria feição
    const ok=await cadHatchCreate(L,idx,cfg);
    if(ok&&cfg.pattern!=='solid'){const h=f.cadHatches?.[f.cadHatches.length-1];if(h){h.opacity=cfg.opacity;drawLayer(L);}}
    return ok;
  }
  if(!canEditLayer(L,true))return false;
  /* hachura em camada própria: o contorno é a geometria (sólida) ou o guardado na criação, levado junto se a
     hachura foi movida */
  let contorno;
  if(a.padrao==='solid')contorno=(Array.isArray(f.geom?.[0]?.[0])?f.geom:[f.geom]).map(r=>r.map(p=>[p[0],p[1]]));
  else{
    const d=f.cadHatchDef,p0=(Array.isArray(f.geom?.[0]?.[0])?f.geom[0][0]:f.geom?.[0])||d.anchor,dx=p0[0]-d.anchor[0],dy=p0[1]-d.anchor[1];
    contorno=d.rings.map(r=>r.map(p=>[p[0]+dx,p[1]+dy]));
  }
  const props={...f.props,ANGULO:cfg.angle,ESPACO_M:cfg.spacing,PADRAO:cfg.pattern,CRUZADA:cfg.pattern==='cross'?'Sim':'Não'};
  let nova;
  if(cfg.pattern==='solid'){
    nova={...f,geom:contorno,multi:true,props,cadHatches:[{segments:[],angle:cfg.angle,spacing:cfg.spacing,cross:false,pattern:'solid',color:cfg.color,weight:cfg.weight,opacity:cfg.opacity}]};
    delete nova.cadHatchDef;delete nova.zg;
  }else{
    const crs=cadHatchMetricCRS(),ida=L.crs===crs?p=>p.slice():proj4(L.crs,crs).forward,volta=L.crs===crs?p=>p.slice():proj4(crs,L.crs).forward,
      aneis=contorno.map(r=>{const w=r.map(p=>ida([p[0],p[1]]));if(w.length>3&&Math.hypot(w[0][0]-w.at(-1)[0],w[0][1]-w.at(-1)[1])<1e-7)w.pop();return w;}).filter(r=>r.length>=3);
    toast('Calculando a hachura… Esc cancela');
    let segs;try{segs=await GeoMineCadHatch.segments(aneis,cfg);}catch(e){if(e.name!=='AbortError')toast(e.message||String(e));return false;}
    if(L.features[idx]!==f)return false;
    if(!segs.length){toast('Nenhuma linha dentro do contorno; reduza o espaçamento.');return false;}
    const back=segs.map(s=>s.map(p=>volta(p.slice())));
    nova={...f,geom:back,multi:true,props,cadHatchDef:{rings:contorno,anchor:back[0][0].slice(0,2)}};
    delete nova.cadHatches;delete nova.zg;
  }
  if(!canEditLayer(L,false))return false;
  undoPush({t:'featpart',L,idx,before:f});
  L.features[idx]=nova;L.weight=cfg.weight;L.sym.weight=cfg.weight;L.sym.stroke=cfg.color;L.sym.color=cfg.color;
  S.selFeat={layer:L,layerId:L.id,idx};drawLayer(L);highlightSel();refreshUI();toast('Hachura atualizada — Ctrl+Z desfaz');return true;
}
window.ppCadHatchApply=ppCadHatchApply;
window.GeoMineCadHatch={inferAt:(paths,point,tolerance)=>cadHatchWorker('infer',{paths,point,tolerance}),segments:(rings,cfg)=>cadHatchWorker('scan',{rings,cfg}),cancel:cadHatchCancel};
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||!cadHatchWorkerJob&&!S._pickCadHatch&&S.tool!=='cad-hatch')return;
  e.preventDefault();e.stopImmediatePropagation();cadHatchCancel();setTool('select');toast('Hachura cancelada');
},true);
/* Ícone próprio no mesmo padrão vetorial da ribbon. */
(function cadHatchIcon(){window.addEventListener('DOMContentLoaded',()=>{try{RIB_SVG.hachura='<svg viewBox="0 0 32 32" fill="none"><title>Hachura CAD</title><defs><linearGradient id="al3_hatch_g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFD27A"/><stop offset="1" stop-color="#F57C00"/></linearGradient></defs><path d="M5 8l11-4 11 6-3 16H8z" fill="white" stroke="#173B57" stroke-width="1.4"/><path d="M7 12l7-7M6 18L19 5M7 24L24 7M12 27l14-14M19 26l6-6" stroke="url(#al3_hatch_g)" stroke-width="1.8"/><path d="M5 8l11-4 11 6-3 16H8z" stroke="#173B57" stroke-width="1.4"/></svg>';}catch(e){}});})();
/* --- DXF R12 (POLYLINE/VERTEX/SEQEND + POINT), metros no CRS de trabalho --- */
function dxfSan(n){ return String(n).replace(/[^\w\-]/g,'_').slice(0,31)||'CAMADA'; }
function dxfFromLayers(Ls){
  const pt=v=>(+v).toFixed(3);
  /* DXF 3D: cada vértice sai com a sua cota — zg[i] quando a feição tem
     z por vértice (linha de centro, bordas da pista, interseção), depois
     geom[i][2], depois a cota constante (COTA/Z/ELEV), senão 0. */
  const num=v=>{const n=+v;return isFinite(n)?n:null;};
  const zCteDe=f=>{const p=f.props||{};
    return num(p.COTA)??num(p.Z)??num(p.ELEV)??num(p.COTA_INI)??0;};
  let ents='';
  const layNames=new Set();
  Ls.forEach(L=>{
    const lay=dxfSan(L.name); layNames.add(lay);
    L.features.forEach(f=>{
      if(!f.geom) return;
      if(window.GeoMineDimensions?.isFeature(L,f))ents+=GeoMineDimensions.dxfText(L,f);
      const zCte=zCteDe(f);
      if(L.gtype==='point'){
        f.geom.forEach((p0,i)=>{
          const p=reproj(L.crs,S.workCRS,p0[0],p0[1]),
            z=(f.zg&&isFinite(+f.zg[i]))?+f.zg[i]:
              (p0.length>2&&isFinite(+p0[2])?+p0[2]:zCte);
          ents+=`0\nPOINT\n8\n${lay}\n10\n${pt(p[0])}\n20\n${pt(p[1])}\n30\n${pt(z)}\n`;
        });
      } else {
        const nested=!!(f.multi&&Array.isArray(f.geom[0][0])),
          rings=nested?f.geom:[f.geom];
        rings.forEach((r0,ri)=>{
          /* zg alinhado só quando cobre o anel inteiro (feição de anel único) */
          const zs=typeof resolveFeatureZRing==='function'?
            resolveFeatureZRing(f,r0,ri,nested,true):
            ((!f.multi&&Array.isArray(f.zg)&&f.zg.length===r0.length)?f.zg:null);
          const closed=L.gtype==='polygon'||(r0.length>3&&
            Math.abs(r0[0][0]-r0[r0.length-1][0])<1e-7&&
            Math.abs(r0[0][1]-r0[r0.length-1][1])<1e-7);
          // com flag de fechada, o DXF não repete o 1º vértice no fim
          const dup=closed && r0.length>1 &&
            Math.abs(r0[0][0]-r0[r0.length-1][0])<1e-9 && Math.abs(r0[0][1]-r0[r0.length-1][1])<1e-9;
          const r=dup? r0.slice(0,-1) : r0;
          /* 70: bit 8 = polilinha 3D; bit 1 = fechada */
          ents+=`0\nPOLYLINE\n8\n${lay}\n66\n1\n70\n${8|(closed?1:0)}\n`;
          r.forEach((p0,i)=>{
            const p=reproj(L.crs,S.workCRS,p0[0],p0[1]),
              z=(zs&&isFinite(+zs[i]))?+zs[i]:
                (p0.length>2&&isFinite(+p0[2])?+p0[2]:zCte);
            ents+=`0\nVERTEX\n8\n${lay}\n10\n${pt(p[0])}\n20\n${pt(p[1])}\n30\n${pt(z)}\n70\n32\n`;
          });
          ents+=`0\nSEQEND\n`;
        });
      }
    });
  });
  let tbl='';
  layNames.forEach(n=>{ tbl+=`0\nLAYER\n2\n${n}\n70\n0\n62\n7\n6\nCONTINUOUS\n`; });
  return `0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n0\nENDSEC\n`+
    `0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLAYER\n70\n${layNames.size}\n${tbl}0\nENDTAB\n${window.GeoMineDimensions?.dxfStyles(Ls)||''}0\nENDSEC\n`+
    `0\nSECTION\n2\nENTITIES\n${ents}0\nENDSEC\n0\nEOF\n`;
}
function cadExportDXF(){
  const scope=document.getElementById('cadDxfScope').value;
  const Ls=scope==='ativa'? [activeLayer()].filter(Boolean)
         : S.layers.filter(l=>l.visible);
  if(!Ls.length){ toast('Nenhuma camada para exportar'); return; }
  const dxf=dxfFromLayers(Ls);
  download(new Blob([dxf],{type:'application/dxf'}), 'alagis.dxf');
  toast(`DXF: ${Ls.length} camada(s), CRS ${CRS_LABELS[S.workCRS]||S.workCRS} (metros)`);
}
/* --- Aparar / estender / unir linhas contra uma feição de referência --- */
S.cadRef=null;                                   // {layerId, idx}
function cadRefFeat(){
  if(!S.cadRef) return null;
  const L=S.layers.find(l=>String(l.id)===String(S.cadRef.layerId));
  if(!L) return null;
  const f=L.features[S.cadRef.idx];
  return f? {L,f} : null;
}
function cadRefSync(){
  const el=document.getElementById('cadRefInfo'); if(!el) return;
  const r=cadRefFeat();
  el.innerHTML = r
    ? 'Referência: <b>'+esc(r.L.name)+'</b> · feição #'+(S.cadRef.idx+1)
    : 'Sem referência. Selecione a feição de corte (◈) e toque em “Definir referência”.';
}
function cadSetRef(){
  if(!S.selFeat){ toast('Selecione no mapa a feição de referência (◈)'); return; }
  const L=S.selFeat.layer;
  if(L.gtype==='point'){ toast('A referência precisa ser linha ou polígono'); return; }
  S.cadRef={layerId:L.id, idx:S.selFeat.idx}; cadRefSync();
  toast('Referência definida — agora selecione a linha a editar');
}
function cadWorldRing(L,f){
  const ring=(f.multi&&Array.isArray(f.geom[0][0]))? f.geom[0] : f.geom;
  return ring.map(p=>reproj(L.crs,S.workCRS,p[0],p[1]));
}
function cadRefSegs(){
  const r=cadRefFeat(); if(!r) return null;
  const rings=(r.f.multi&&Array.isArray(r.f.geom[0][0]))? r.f.geom : [r.f.geom];
  const segs=[];
  rings.forEach(rg=>{
    const w=rg.map(p=>reproj(r.L.crs,S.workCRS,p[0],p[1]));
    for(let i=0;i<w.length-1;i++) segs.push([w[i],w[i+1]]);
    if(r.L.gtype==='polygon' && w.length>2 &&
       Math.hypot(w[0][0]-w[w.length-1][0], w[0][1]-w[w.length-1][1])>1e-9)
      segs.push([w[w.length-1], w[0]]);            // fecha o anel
  });
  return segs;
}
/* cruzamento de p1->p2 com q1->q2; allowExt permite t fora de [0,1] (prolongamento) */
function cadCross(p1,p2,q1,q2,allowExt){
  const d1x=p2[0]-p1[0], d1y=p2[1]-p1[1], d2x=q2[0]-q1[0], d2y=q2[1]-q1[1];
  const den=d1x*d2y-d1y*d2x; if(Math.abs(den)<1e-12) return null;   // paralelas
  const t=((q1[0]-p1[0])*d2y-(q1[1]-p1[1])*d2x)/den;
  const u=((q1[0]-p1[0])*d1y-(q1[1]-p1[1])*d1x)/den;
  if(u<-1e-9||u>1+1e-9) return null;               // fora do segmento de referência
  if(!allowExt && (t<-1e-9||t>1+1e-9)) return null;
  return {t, pt:[p1[0]+t*d1x, p1[1]+t*d1y]};
}
function cadPtSegDist(p,a,b){
  const dx=b[0]-a[0], dy=b[1]-a[1], q=dx*dx+dy*dy;
  let t = q? ((p[0]-a[0])*dx+(p[1]-a[1])*dy)/q : 0;
  t=Math.max(0,Math.min(1,t));
  return Math.hypot(p[0]-(a[0]+t*dx), p[1]-(a[1]+t*dy));
}
function cadLineSel(needRef){
  if(!S.selFeat){ toast('Selecione a linha a editar (◈)'); return null; }
  const L=S.selFeat.layer, f=L.features[S.selFeat.idx];
  if(!f || L.gtype!=='line'){ toast('Aparar/estender/unir valem para linhas'); return null; }
  if(f.multi&&Array.isArray(f.geom[0][0]) && f.geom.length>1){
    toast('Feição multiparte — separe as partes antes'); return null; }
  if(needRef && S.cadRef && String(S.cadRef.layerId)===String(L.id) && S.cadRef.idx===S.selFeat.idx){
    toast('A linha selecionada é a própria referência'); return null; }
  return {L,f};
}
function cadEndChoice(w, segs){
  const v=document.getElementById('cadEnd').value;
  if(v!=='auto') return v;
  const dmin=p=>segs.reduce((m,s)=>Math.min(m,cadPtSegDist(p,s[0],s[1])),Infinity);
  return dmin(w[w.length-1])<=dmin(w[0]) ? 'fim' : 'ini';
}
/* cota de cada vértice da linha (a parte editada é a primeira); null = sem cota */
function cadWorldZ(f){
  const nested=!!(f.multi&&Array.isArray(f.geom[0][0]));
  return resolveFeatureZRing(f,nested?f.geom[0]:f.geom,0,nested,false)?.slice()||null;
}
/* zs: cotas na mesma ordem dos vértices de w */
function cadApplyGeom(L,f,w,msg,zs){
  const fica=w.map((_,i)=>i).filter(i=>i===0||Math.hypot(w[i][0]-w[i-1][0],w[i][1]-w[i-1][1])>1e-6);
  if(fica.length<2){ toast('A operação deixaria a linha sem geometria'); return; }
  const copia=v=>v==null?v:JSON.parse(JSON.stringify(v));
  undoPush({t:'geom', L, f, geom:copia(f.geom), zg:copia(f.zg), multi:!!f.multi, msg:'edição da linha'});
  f.geom=fica.map(i=>reproj(S.workCRS,L.crs,w[i][0],w[i][1])); f.multi=false;
  if(zs) f.zg=fica.map(i=>zs[i]);
  drawLayer(L); refreshUI();
  if(typeof highlightSel==='function') try{ highlightSel(); }catch(e){}
  toast(msg);
}
function cadTrim(){
  const sel=cadLineSel(true); if(!sel) return;
  const segs=cadRefSegs(); if(!segs||!segs.length){ toast('Defina a referência primeiro'); return; }
  const w=cadWorldRing(sel.L, sel.f);
  const end=cadEndChoice(w, segs);
  const hits=[];
  for(let i=0;i<w.length-1;i++) for(const s of segs){
    const c=cadCross(w[i],w[i+1],s[0],s[1],false);
    if(c) hits.push({pos:i+c.t, i, t:c.t, pt:c.pt});
  }
  if(!hits.length){ toast('A linha não cruza a referência — use Estender'); return; }
  const h = end==='fim' ? hits.reduce((a,b)=>b.pos>a.pos?b:a)
                        : hits.reduce((a,b)=>b.pos<a.pos?b:a);
  const wN = end==='fim' ? w.slice(0,h.i+1).concat([h.pt])
                         : [h.pt].concat(w.slice(h.i+1));
  const z=cadWorldZ(sel.f), zc=z&&z[h.i]+(z[h.i+1]-z[h.i])*h.t,       // cota no próprio cruzamento
    zN=z&&(end==='fim'? z.slice(0,h.i+1).concat([zc]) : [zc].concat(z.slice(h.i+1)));
  cadApplyGeom(sel.L, sel.f, wN, 'Linha aparada no cruzamento ('+(end==='fim'?'final':'início')+')'+
    (z?' · cota '+zc.toFixed(2)+' m':''), zN);
}
function cadExtend(){
  const sel=cadLineSel(true); if(!sel) return;
  const segs=cadRefSegs(); if(!segs||!segs.length){ toast('Defina a referência primeiro'); return; }
  const w=cadWorldRing(sel.L, sel.f);
  if(w.length<2){ toast('Linha com vértices insuficientes'); return; }
  const end=cadEndChoice(w, segs);
  const A = end==='fim' ? w[w.length-2] : w[1];
  const B = end==='fim' ? w[w.length-1] : w[0];
  let best=null;
  for(const s of segs){
    const c=cadCross(A,B,s[0],s[1],true);
    if(c && c.t>1+1e-9 && (!best || c.t<best.t)) best=c;
  }
  if(!best){ toast('O prolongamento desta extremidade não encontra a referência'); return; }
  const d=Math.hypot(best.pt[0]-B[0], best.pt[1]-B[1]);
  const wN = end==='fim' ? w.concat([best.pt]) : [best.pt].concat(w);
  /* a linha segue reta também na vertical: mantém a declividade do último trecho */
  const z=cadWorldZ(sel.f), n=z?z.length:0, za=z&&(end==='fim'? z[n-2] : z[1]), zb=z&&(end==='fim'? z[n-1] : z[0]),
    ze=z&&za+(zb-za)*best.t;
  cadApplyGeom(sel.L, sel.f, wN, 'Linha estendida '+d.toFixed(2)+' m até a referência'+(z?' · cota '+ze.toFixed(2)+' m':''),
    z&&(end==='fim'? z.concat([ze]) : [ze].concat(z)));
}
function cadJoin(){
  return GeoMineLineJoin.start();
}
function cadReverse(){
  const sel=cadLineSel(false); if(!sel) return;
  cadApplyGeom(sel.L, sel.f, cadWorldRing(sel.L, sel.f).slice().reverse(), 'Sentido da linha invertido',
    cadWorldZ(sel.f)?.reverse());
}

/* ===========================================================================
   LIMPEZA DE DUPLICATAS
   Quatro coisas se acumulam num projeto que passou por várias importações:
   feições idênticas na mesma camada, vértices repetidos dentro da feição,
   camadas inteiras importadas duas vezes e superfícies repetidas. A camada
   congelada não é mexida. A função
   ANALISA primeiro e só apaga depois da confirmação — remoção silenciosa em
   projeto de cliente é pedir para perder dado.
   =========================================================================== */
/* O QUE É REPETIDO: a mesma posição, as mesmas cotas, os mesmos atributos e a
   mesma aparência. Só a posição não basta — os intervalos de um furo, duas
   linhas em cotas diferentes ou dois pontos com registros próprios ocupam o
   mesmo lugar em planta e não são cópias. */
function limTolerancia(L,tol){                 // tolerância em metros também na camada em graus
  let graus=false; try{graus=proj4.defs(L.crs||S.workCRS)?.projName==='longlat';}catch(_){}
  return Math.max(graus?tol/111320:tol,1e-10);
}
/* partes da feição; o ponto pode estar gravado como [x,y], [[x,y]] ou com mais um nível */
function limPartes(L,f){
  if(L.gtype==='point')return [pointGeomCoords(f.geom)];
  return Array.isArray(f.geom[0])&&Array.isArray(f.geom[0][0])?f.geom:[f.geom];
}
const LIM_NUMERADORES=/^(FID|OBJECTID|OID|OGC_?FID|GID)$/i,           // contadores que o programa gera
  LIM_MARCAS=new Set(['_featureStyle','_cava2Key','_cavaLimitId','_channelAxisId','_rb134QuebraId']);
/* {plano, tudo}: chave só da posição e chave completa */
function limChaves(L,f,tol){
  const p=1/limTolerancia(L,tol),pz=1/Math.max(tol,1e-6),partes=limPartes(L,f),ponto=L.gtype==='point',
    num=z=>z!=null&&z!==''&&Number.isFinite(+z)?Math.round(+z*pz):'';
  const plano=partes.map(r=>r.map(q=>Math.round(q[0]*p)+','+Math.round(q[1]*p)).join(';')).join('|');
  if(!partes.length||/NaN/.test(plano))return null;                  // sem posição não há o que comparar
  let cotas;
  if(ponto)cotas=partes[0].map((_,i)=>num(pointGeomZ(f,i))).join(';');
  else{
    const zg=f.zg,aninhada=Array.isArray(zg)&&Array.isArray(zg[0]);
    cotas=partes.map((r,ri)=>{const zr=aninhada?zg[ri]:ri===0?zg:null;
      return Array.isArray(zr)&&zr.length!==r.length?'zg'+JSON.stringify(zr):
        r.map((q,i)=>num(q.length>2&&q[2]!=null?q[2]:zr?zr[i]:null)).join(';');}).join('|');
  }
  const props=f.props||{},atributos=Object.keys(props).sort()
    .filter(k=>!LIM_NUMERADORES.test(k)&&props[k]!=null&&props[k]!=='').map(k=>[k,props[k]]),
    outros=Object.keys(f).sort().filter(k=>!['geom','multi','zg','props','id'].includes(k)&&f[k]!=null&&
      (k[0]!=='_'||LIM_MARCAS.has(k))).map(k=>[k,f[k]]);
  let resto;try{resto=JSON.stringify([atributos,outros]);}catch(_){return null;}
  return {plano,tudo:plano+'#'+cotas+'#'+resto};
}
function limHash(t,h=''){                       // resumo curto da chave: a lista de uma camada grande cabe na memória
  let a=0xdeadbeef,b=0x41c6ce57;t=h+t;
  for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677);}
  a=Math.imul(a^(a>>>16),2246822507)^Math.imul(b^(b>>>13),3266489909);
  b=Math.imul(b^(b>>>16),2246822507)^Math.imul(a^(a>>>13),3266489909);
  return (b>>>0).toString(36)+'.'+(a>>>0).toString(36);
}
/* Tira vértices consecutivos que coincidem em planta e em cota, com a cota de
   cada vértice junto; a ponta da linha e o fecho do contorno ficam, e a feição
   nunca se torna inválida. */
function limVertices(L,f,tol){
  if(L.gtype==='point')return {rem:0};
  const nested=!!(f.multi&&Array.isArray(f.geom[0])&&Array.isArray(f.geom[0][0])),
    aneis=nested?f.geom:[f.geom],t=limTolerancia(L,tol),geom=[],zg=[];
  let rem=0;
  aneis.forEach((r,ri)=>{
    const zs=resolveFeatureZRing(f,r,ri,nested,false),n=r.length,
      fechado=n>3&&r[0][0]===r[n-1][0]&&r[0][1]===r[n-1][1];
    let fica=[];
    for(let i=0;i<n;i++){
      const u=fica[fica.length-1];
      if(u===undefined||Math.hypot(r[i][0]-r[u][0],r[i][1]-r[u][1])>t||(zs&&Math.abs(zs[i]-zs[u])>tol))fica.push(i);
      else if(i===n-1&&fica.length>1)fica[fica.length-1]=i;
    }
    if(fica.length<(fechado?4:L.gtype==='polygon'?3:2))fica=r.map((_,i)=>i);
    rem+=n-fica.length;
    geom.push(fica.map(i=>r[i].slice()));zg.push(zs?fica.map(i=>zs[i]):null);
  });
  return {rem,geom:nested?geom:geom[0],zg:Array.isArray(f.zg)&&zg.every(Boolean)?(nested?zg:zg[0]):undefined};
}
/* camada ou superfície que pertence a um desenho (cava, rampa, seção, bacia…):
   a cópia é do próprio desenho e não sai pela Limpeza */
function limVinculada(o){
  return !!o.cavaDesign||Object.keys(o).some(k=>o[k]&&/^_(cava|rb31|civ|geomec|channel|hydraulic|slope|runoff|bacia|geology)/i.test(k));
}
function limSuperficieIgual(a,b){
  const igual=(p,q)=>{
    if(p===q)return true;
    if(!p||!q||p.length!==q.length)return false;
    for(let i=0;i<p.length;i++)if(p[i]!==q[i]&&!(p[i]!==p[i]&&q[i]!==q[i]))return false;
    return true;
  },x=a.d,y=b.d;
  if(!x.z||!y.z||(a.crs||x.crs||'')!==(b.crs||y.crs||'')||!!x.tin!==!!y.tin)return false;
  if(JSON.stringify(a.src?.operations||null)!==JSON.stringify(b.src?.operations||null))return false;
  return igual(x.z,y.z)&&(!x.tin||['xs','ys','zs','tri'].every(k=>igual(x.tin[k],y.tin[k])));
}
function limCampo(base){                      // o bloco existe no CAD e no Geoproc
  const g=document.getElementById(base+'G'), c=document.getElementById(base);
  const vis=e=>e && e.offsetParent!==null;
  const el = vis(g)? g : (vis(c)? c : (g||c));
  return el? el.value : null;
}
function limAnalisa(){
  const tol=Math.max(0, parseFloat(String(limCampo('limTol')).replace(',','.'))||0.01);
  const esc=limCampo('limEsc')||'todas';
  const ativa=(typeof activeLayer==='function')? activeLayer() : null;
  const alvo = esc==='ativa' ? (ativa? [ativa] : []) : (S.layers||[]);
  if(!alvo.length) return {tol, vazio:true};
  const porCamada=[],travadas=[],parecidas=[]; let totF=0, totV=0;
  const assinatura=new Map(),livre=L=>canEditLayer(L,false);
  alvo.forEach(L=>{
    const vistos=new Map(),lugares=new Map(),dup=[]; let vrem=0,soma='',lugar=0;
    (L.features||[]).forEach((f,i)=>{
      try{
        const c=limChaves(L,f,tol);
        if(c){
          const k=limHash(c.tudo),j=vistos.get(k); soma=limHash(k,soma);
          if(j!==undefined&&limChaves(L,L.features[j],tol).tudo===c.tudo){ dup.push(i); return; }
          if(j===undefined)vistos.set(k,i);
          const h=limHash(c.plano); if(lugares.has(h))lugar++; else lugares.set(h,1);
        }else soma=limHash('?'+i,soma);
        vrem+=limVertices(L,f,tol).rem;
      }catch(e){}
    });
    if(lugar)parecidas.push({L,n:lugar});
    if(dup.length||vrem){
      if(!livre(L))travadas.push({L,dup,vrem});
      else{ porCamada.push({L, dup, vrem}); totF+=dup.length; totV+=vrem; }
    }
    // assinatura da camada inteira, para achar camadas duplicadas
    if((L.features||[]).length&&!limVinculada(L)){
      const ass=[L.gtype,L.crs,L.features.length,soma].join('#');
      if(!assinatura.has(ass)) assinatura.set(ass,[]);
      assinatura.get(ass).push(L);
    }
  });
  const camDup=[];
  assinatura.forEach(v=>{ const g=[v[0],...v.slice(1).filter(livre)]; if(g.length>1) camDup.push(g); });
  // superfícies repetidas: mesma grade E as mesmas cotas em todas as células
  const rMap=new Map(); const rasDup=[];
  (S.rasters||[]).forEach(r=>{
    if(!r.d||limVinculada(r)||window.CCMGISCava2?.cutForOutput?.(r))return;
    const k=[r.d.nc,r.d.nr,r.d.cs,r.d.csy||r.d.cs,r.d.xll,r.d.yll].map(v=>+(+v).toFixed(6)).join('|');
    if(!rMap.has(k)) rMap.set(k,[]);
    const g=rMap.get(k).find(g=>limSuperficieIgual(g[0],r));
    if(g) g.push(r); else rMap.get(k).push([r]);
  });
  rMap.forEach(v=>v.forEach(g=>{ if(g.length>1) rasDup.push(g); }));
  return {tol, porCamada, totF, totV, camDup, rasDup, travadas, parecidas};
}
function limAplica(a){
  /* tudo o que sai entra numa única ação do desfazer: a pilha guarda 30, e uma
     entrada por feição fazia o Ctrl+Z devolver só as últimas */
  const segue=gmSelecaoAncora(),itens=[],pilha=S.undo; let nf=0, nv=0, nc=0, nr=0;
  S.undo=[];
  try{
    (a.porCamada||[]).forEach(({L,dup})=>{
      if(!S.layers.includes(L)||!canEditLayer(L,false))return;
      const rem=dup.filter(i=>L.features[i]).map(i=>({idx:i,feat:L.features[i]})),fora=new Set(rem.map(r=>r.feat)),verts=[],
        ficam=L.features.filter(f=>!fora.has(f));
      L.features.length=0; for(const f of ficam) L.features.push(f);
      nf+=rem.length;
      L.features.forEach(f=>{
        let v; try{ v=limVertices(L,f,a.tol); }catch(e){ return; }
        if(!v.rem)return;
        verts.push({f,geom:f.geom,zg:f.zg,temZg:Object.prototype.hasOwnProperty.call(f,'zg')});
        f.geom=v.geom; if(v.zg)f.zg=v.zg; nv+=v.rem;
      });
      if(rem.length||verts.length)itens.push({t:'limpezafeicoes',L,rem,verts});
      segue(); try{ drawLayer(L); }catch(e){}
    });
    (a.camDup||[]).forEach(grp=>grp.slice(1).forEach(L=>{
      deleteVectorLayer(L,{semPergunta:true});
      if(!S.layers.includes(L)) nc++;
      itens.push(...S.undo.splice(0));
    }));
    (a.rasDup||[]).forEach(grp=>grp.slice(1).forEach(r=>{
      try{ deleteRaster(r); if(!S.rasters.includes(r)) nr++; }catch(e){}
      itens.push(...S.undo.splice(0));
    }));
  }finally{ S.undo=pilha; }
  const msg=`${nf} feição(ões), ${nv} vértice(s), ${nc} camada(s) e ${nr} superfície(s)`;
  if(itens.length) undoPush({t:'limpeza',itens,msg});
  segue(); refreshUI(); gmSelecaoMostra();
  toast(itens.length?`Limpeza: ${msg} removidas — Ctrl+Z desfaz tudo de uma vez`:"Limpeza: nada foi removido");
}
/* ---------- Limpeza: descartar linhas com comprimento menor que X m ----------
   Vive na mesma aba da remoção de duplicatas e usa o MESMO seletor de escopo.
   O comprimento é medido no CRS de trabalho (camada em CRS geográfico é
   reprojetada vértice a vértice); a soma para assim que passa do piso.      */
