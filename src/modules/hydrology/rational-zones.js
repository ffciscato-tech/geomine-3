/* C statistics for a polygon and the GeoTIFF of a C layer. Boundary cells are
   clipped to the polygon: the coefficient is weighted by intersected area, not
   vertex or centroid samples. The denominator is the intersected area with
   valid C. Missing/outside cells never contribute either zero or area to this
   mean. The query lives in the polygon's properties and in the feature menu. */
(function(root){
'use strict';if(root.GeoMineCZonal)return;
const $=id=>document.getElementById(id);
function ringArea(ring){
 if(ring.length<3)return 0;const x=ring[0][0],y=ring[0][1];let sum=0;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++)sum+=(ring[j][0]-x)*(ring[i][1]-y)-(ring[i][0]-x)*(ring[j][1]-y);
 return sum/2;
}
function clipAxis(ring,axis,cut,above){
 if(!ring.length)return [];const out=[];let a=ring[ring.length-1],insideA=above?a[axis]>=cut:a[axis]<=cut;
 for(const b of ring){const insideB=above?b[axis]>=cut:b[axis]<=cut;
  if(insideA!==insideB){const t=(cut-a[axis])/(b[axis]-a[axis]),p=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];p[axis]=cut;out.push(p);}
  if(insideB)out.push(b);a=b;insideA=insideB;
 }return out;
}
function prepared(mp){
 const rings=[];let area=0,xmin=Infinity,ymin=Infinity,xmax=-Infinity,ymax=-Infinity;
 for(const poly of mp)for(let i=0;i<poly.length;i++){
  const ring=poly[i];if(ring.length<3||ring.some(p=>!p||!Number.isFinite(p[0])||!Number.isFinite(p[1])))throw Error('Polígono com coordenadas inválidas.');
  const sign=i===0?1:-1;let lo=Infinity,hi=-Infinity;
  for(const p of ring){xmin=Math.min(xmin,p[0]);xmax=Math.max(xmax,p[0]);ymin=Math.min(ymin,p[1]);ymax=Math.max(ymax,p[1]);lo=Math.min(lo,p[1]);hi=Math.max(hi,p[1]);}
  area+=sign*Math.abs(ringArea(ring));rings.push({ring,sign,lo,hi});
 }
 if(!(area>0))throw Error('Polígono sem área válida.');return {rings,area,xmin,xmax,ymin,ymax};
}
async function integrate(d,mp,control={}){
 const shape=prepared(mp),dx=d.cs,dy=d.csy||d.cs,cell=dx*dy,missingValues=control.noData||coefficientNoData(d);
 if(!Number.isSafeInteger(d.nc)||!Number.isSafeInteger(d.nr)||d.z?.length!==d.nc*d.nr||!(dx>0&&dy>0))throw Error('Grade C inválida.');
 const top=d.yll+d.nr*dy,c0=Math.max(0,Math.floor((shape.xmin-d.xll)/dx)),c1=Math.min(d.nc-1,Math.ceil((shape.xmax-d.xll)/dx)-1),
  r0=Math.max(0,Math.floor((top-shape.ymax)/dy)),r1=Math.min(d.nr-1,Math.ceil((top-shape.ymin)/dy)-1),
  tiny=Math.max(1e-12,cell*1e-12),eps=Math.max(1e-9,Math.max(dx,dy)*1e-9);
 let covered=0,weighted=0,areaInGrid=0,invalid=0,count=0,min=Infinity,max=-Infinity;
 for(let row=r0;row<=r1;row++){
  control.check?.();const y1=top-row*dy,y0=y1-dy,ym=(y0+y1)/2,strips=[],crossings=[],boundary=new Uint8Array(Math.max(0,c1-c0+1));
  for(const rec of shape.rings){
   if(rec.hi<=y0||rec.lo>=y1)continue;
   const ring=clipAxis(clipAxis(rec.ring,1,y0,true),1,y1,false);if(ring.length<3)continue;strips.push({ring,sign:rec.sign});
   for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[j],b=ring[i];if((a[1]>ym)!==(b[1]>ym))crossings.push(a[0]+(ym-a[1])*(b[0]-a[0])/(b[1]-a[1]));
    if(Math.abs(a[1]-b[1])<eps&&(Math.abs(a[1]-y0)<eps||Math.abs(a[1]-y1)<eps))continue;
    const lo=Math.max(c0,Math.floor((Math.min(a[0],b[0])-d.xll)/dx)-1),hi=Math.min(c1,Math.floor((Math.max(a[0],b[0])-d.xll)/dx)+1);
    for(let col=lo;col<=hi;col++)boundary[col-c0]=1;
   }
  }
  crossings.sort((a,b)=>a-b);let crossing=0,inside=false;
  for(let col=c0;col<=c1;col++){
   const x0=d.xll+col*dx,x1=x0+dx,xm=(x0+x1)/2;
   while(crossing<crossings.length&&crossings[crossing]<=xm){inside=!inside;crossing++;}
   let area=inside?cell:0;
   if(boundary[col-c0]){area=0;for(const rec of strips){const ring=clipAxis(clipAxis(rec.ring,0,x0,true),0,x1,false);area+=rec.sign*Math.abs(ringArea(ring));}area=Math.max(0,Math.min(cell,area));}
   if(area<=tiny)continue;areaInGrid+=area;const value=d.z[row*d.nc+col];
   if(!Number.isFinite(value)||missingValues.has(value))continue;if(value<0||value>1){invalid+=area;continue;}
   covered+=area;weighted+=area*value;count++;min=Math.min(min,value);max=Math.max(max,value);
  }
  if((row-r0)%12===0){control.progress?.((row-r0+1)/Math.max(1,r1-r0+1));await new Promise(resolve=>setTimeout(resolve,0));control.check?.();}
 }
 const tolerance=Math.max(1e-6,shape.area*1e-8,cell*1e-7),missing=Math.max(0,shape.area-covered),complete=missing<=tolerance&&invalid<=tolerance&&covered>0;
 return {area:shape.area,covered,missing,areaInGrid,invalid,pixels:count,percent:Math.min(100,100*covered/shape.area),
  mean:covered>0&&invalid<=tolerance?weighted/covered:null,min:count?min:null,max:count?max:null,complete,
  status:invalid>tolerance?'VALOR_C_INVALIDO':!covered?'SEM_DADOS':complete?'CALCULADO':'CALCULADO_AREA_DISPONIVEL'};
}
function isC(r){
  if(!r?.d||r._cnSlope||r._cnOrto||r.quantity==='curveNumber'||r.runoffMeta?.method==='SCS-CN')return false;
  return r.runoffMeta?.method==='rational-coverage'||r.quantity==='runoffCoefficient'||
    ((r._runoffOrto||r.src?.kind==='runoff-ortho')&&/^C\s*\(Racional\)/i.test(r.name||''));
}
/* Estatísticas da grade classificada e da interseção com a feição selecionada. */
function coefficientNoData(d,raster){
  const values=new Set();
  for(const value of [d.noData,d.nodata,d._nd,raster?.noData,raster?.nodata]){
    if(value==null||value===''||!Number.isFinite(Number(value)))continue;
    values.add(Number(value));
    if(d.z instanceof Float32Array)values.add(Math.fround(Number(value)));
  }
  return values;
}
function valuesForSave(d,raster){
  const missing=coefficientNoData(d,raster);
  if(d.z instanceof Float32Array&&!missing.size)return d.z;
  return Float32Array.from(d.z,c=>Number.isFinite(c)&&!missing.has(c)?c:NaN);
}
function metresSquared(crs){
  try{
    const projection=proj4(crs).oProj;
    if(projection.projName==='longlat'||projection.units==='degrees')return null;
    const scale=projection.to_meter??1;
    return Number.isFinite(scale)&&scale>0?scale*scale:null;
  }catch(_){return null;}
}
const gridCache=new WeakMap();
function gridInfo(raster){
  const d=raster.d,z=d.z,dx=d.cs,dy=d.csy||dx;
  const missing=coefficientNoData(d,raster);
  const key=[raster._dataRev,d._rev,d.nc,d.nr,dx,dy,...missing].join('|');
  const prior=gridCache.get(raster);
  if(prior&&prior.grid===d&&prior.z===z&&prior.key===key&&raster._geomInfo===prior.stats)return prior.stats;
  let count=0,invalid=0,sum=0,min=Infinity,max=-Infinity;
  const usable=Number.isSafeInteger(d.nc)&&d.nc>0&&Number.isSafeInteger(d.nr)&&d.nr>0&&
    dx>0&&dy>0&&Number.isFinite(dx*dy)&&z?.length===d.nc*d.nr;
  if(usable)for(let i=0;i<z.length;i++){
    const c=z[i];
    if(!Number.isFinite(c)||missing.has(c))continue;
    if(c<0||c>1){invalid++;continue;}
    sum+=c;count++;min=Math.min(min,c);max=Math.max(max,c);
  }
  // Todas as células desta grade regular têm a mesma área no plano da projeção.
  const stats={nc:d.nc,nr:d.nr,csx:dx,csy:dy,nVal:count,invalid,usable,
    area2D:usable?count*dx*dy:null,mean:count&&!invalid?sum/count:null,
    zmin:count?min:null,zmax:count?max:null};
  raster._geomInfo=stats;raster._geomInfoKey=z?.length;
  gridCache.set(raster,{grid:d,z,key,stats});
  return stats;
}
function rasterSummary(raster,compact=false){
  const s=gridInfo(raster),factor=metresSquared(rasterCRS(raster));
  let message='';
  if(!s.usable)message='Grade C indisponível.';
  else if(s.invalid)message='A grade contém coeficientes fora da faixa de 0 a 1.';
  else if(!s.nVal)message='A grade está sem células com C válido.';
  else if(factor==null)message='Use um CRS projetado para ponderar o C pela área.';
  let html=ppMetricLine(raster.runoffMeta?.pendingReason==='NO_CLASS'?'C médio da área classificada':'C médio',message?'Indisponível':fmtNum(s.mean,3));
  if(message)html+='<div class="hint">'+message+'</div>';
  if(compact)return html;
  if(s.nVal){
    html+=ppMetricLine('C mínimo',fmtNum(s.zmin,3))+ppMetricLine('C máximo',fmtNum(s.zmax,3));
  }
  if(s.usable&&factor!=null)html+=ppMetricLine('Área com C válido',fmtNum(s.area2D*factor,2)+' m²');
  const m=raster.runoffMeta;
  if(s.nVal&&m?.validPixels===s.nVal&&m.analysisPixels>s.nVal&&m.analysisPixels<=s.nc*s.nr)
    html+=ppMetricLine('Cobertura da área analisada',fmtNum(100*s.nVal/m.analysisPixels,2)+'%');
  return html;
}
function rasterProperties(raster){
  const d=raster.d,info=gridInfo(raster),crs=rasterCRS(raster);
  const name=root.GeoMineRasterSourceUI?.nameHTML(raster,'raster')||esc(raster.name||'Camada C');
  const meta=raster.runoffMeta,source=meta&&cSourceInfo(meta.settings||{profile:meta.profile});
  const reference=source?ppMetricLine('Fonte do C',source.url?'<a href="'+esc(source.url)+'" target="_blank" rel="noopener noreferrer">'+esc(source.short+' · '+source.table)+'</a>':esc(source.short)):'';
  const limite=meta?.limite;
  const area=limite?ppMetricLine('Limite da classificação',esc(String(limite))):'';
  const grid=ppMetricLine(d.resampled>1?'Grade reamostrada do projeto':'Grade do projeto',d.nc+' × '+d.nr)+
    ppMetricLine('Resolução',esc(rasterMedidaDaCelula(info.csx,info.csy,crs)))+
    ppMetricLine('Células com C válido',info.nVal.toLocaleString('pt-BR'))+ppMetricLine('CRS',esc(String(crs)));
  return '<label class="field">Propriedades — coeficiente de escoamento</label>'+
    ppCardHTML('Método Racional',name+reference+rasterSummary(raster)+area+(meta?.pendingReason==='NO_CLASS'?ppMetricLine('Área a enquadrar',fmtArea(meta.pendingPixels*info.csx*info.csy)):''),'data-c-raster')+
    ppCardHTML('Grade e resolução',grid+tiffButton(raster));
}
function preferredRaster(rasters=S.rasters.filter(isC)){
  return rasters.find(r=>String(r.id)===String(S.hidro?.cZoneRasterId))||
    (rasters.includes(S._runoffRaster)?S._runoffRaster:rasters.at(-1));
}
// Gravado no projeto como a camada C das consultas por polígono.
function preferredId(){const raster=preferredRaster();return raster?String(raster.id):null;}
/* Com mais de uma camada C no projeto, a escolha fica no próprio cartão do
   polígono. Camadas "C médio" antigas guardam a camada C de origem: essa é fixa. */
function rasterChoice(raster,fixed){
  const rasters=S.rasters.filter(isC),label=r=>r.name+(rasters.some(q=>q!==r&&q.name===r.name)?' (#'+r.id+')':'');
  // O nome da camada é longo: fica na linha de baixo, sem espremer o rótulo.
  if(fixed||rasters.length<2)return '<div class="gm-c-polygon-layer"><span>Camada C</span><b>'+esc(label(raster))+'</b></div>';
  return '<label class="field" for="gmCPolygonRaster" style="margin-top:6px">Camada C</label>'+
    '<select id="gmCPolygonRaster" data-c-polygon-raster style="width:100%">'+
    rasters.map(r=>'<option value="'+esc(String(r.id))+'"'+(r===raster?' selected':'')+'>'+esc(label(r))+'</option>').join('')+'</select>';
}
function savedPolygonSummary(layer,feature){
  const fields=layer._runoffZones?.fields,props=feature.props||{};
  const raw=props[fields?.C_MEDIO||'C_MEDIO'];
  if(raw==null||String(raw).trim()==='')return '';
  const mean=typeof raw==='number'?raw:Number(String(raw).trim().replace(',','.'));
  if(!Number.isFinite(mean)||mean<0||mean>1)return '';
  const source=props[fields?.FONTE_C||'FONTE_C'];
  return ppMetricLine('C médio registrado',fmtNum(mean,3))+
    (source?ppMetricLine('Fonte registrada',esc(String(source))):'');
}
let dockQuery=null;
function polygonProperties(layer){
  if(layer.gtype!=='polygon'){dockQuery=null;return '';}
  const zone=layer._runoffZones;
  const raster=zone?.sourceRasterId!=null
    ?S.rasters.find(r=>isC(r)&&String(r.id)===String(zone.sourceRasterId)):preferredRaster();
  const title='C médio do polígono',hint=message=>'<div class="hint">'+esc(message)+'</div>';
  const target=selectedPolygon();
  if(target?.layer!==layer){
    dockQuery=null;
    return raster?ppCardHTML(title,hint('Selecione um único polígono para consultar o C médio.')):'';
  }
  const {feature}=target;
  if(!raster){
    dockQuery=null;
    const saved=savedPolygonSummary(layer,feature);
    return saved?ppCardHTML(title,saved):'';
  }
  const card=body=>ppCardHTML(title,'<div data-c-polygon aria-live="polite">'+body+'</div>'+
    rasterChoice(raster,zone?.sourceRasterId!=null));
  if(document.body.classList.contains('prop-dock-collapsed')){dockQuery=null;return card('');}
  const d=raster.d,geom=feature.geom;
  // Edições de vértices também podem atualizar coordenadas no mesmo array.
  const key=JSON.stringify([S.projectId,S.workCRS,layer.crs,rasterCRS(raster),raster._dataRev,d._rev,
    d.nc,d.nr,d.cs,d.csy,d.xll,d.yll,...coefficientNoData(d,raster),feature.multi,geom]);
  const previous=dockQuery;
  if(previous?.feature===feature&&previous.layer===layer&&previous.raster===raster&&previous.d===d&&
    previous.z===d.z&&previous.key===key)return card(previous.body);
  const entry={feature,layer,raster,d,z:d.z,key,body:hint('Calculando o C médio…')};
  dockQuery=entry;
  const current=()=>dockQuery===entry&&activeLayer()===layer&&selectedPolygon()?.feature===feature&&
    !document.body.classList.contains('prop-dock-collapsed');
  const check=()=>{if(!current())throw abortError();};
  Promise.resolve().then(async()=>{
    try{
      check();const stats=await forFeature(raster,layer,feature,{check});
      const factor=metresSquared(rasterCRS(raster));
      if(factor==null)throw Error('Use um CRS projetado para calcular a área do polígono.');
      const mean=Number.isFinite(stats.mean);
      entry.body=ppMetricLine(!stats.complete&&raster.runoffMeta?.pendingReason==='NO_CLASS'?'C médio da área classificada':'C médio',mean?fmtNum(stats.mean,3):'Indisponível')+
        (stats.invalid>0&&!mean?hint('Há coeficientes fora da faixa de 0 a 1.'):
          !stats.covered?hint('O polígono está sem cobertura de C.'):
          !stats.complete?hint('A média considera a parte do polígono com C válido.'):'')+
        ppMetricLine('Área do polígono',fmtNum(stats.area*factor,2)+' m²')+
        ppMetricLine('Área com C válido',fmtNum(stats.covered*factor,2)+' m²')+
        ppMetricLine('Cobertura',fmtNum(stats.percent,2)+'%');
    }catch(e){
      if(e.name==='AbortError'){
        if(dockQuery===entry){
          const retry=current();dockQuery=null;
          if(retry)requestAnimationFrame(()=>{if(!dockQuery)propRefresh();});
        }
        return;
      }
      entry.body=ppMetricLine('C médio','Indisponível')+hint(e.message);
    }
    const slot=$('propDockContent')?.querySelector('[data-c-polygon]');
    if(current()&&slot)slot.innerHTML=entry.body;
  });
  return card(entry.body);
}

function selectedPolygon(){
 const items=S.msel?.items||[];
 let selection=S.selFeat;
 if(items.length){
   selection=items[0];
   if(items.some(item=>String(item.layerId)!==String(selection.layerId)||item.idx!==selection.idx))return null;
 }
 let layer,index;
 if(selection){
   layer=selection.layer||S.layers.find(l=>String(l.id)===String(selection.layerId));
   index=selection.idx;
 }else{
   layer=!S.selRaster&&activeLayer();
   if(layer?.features?.length!==1)return null;
   index=0;
 }
 const feature=layer?.features?.[index];
 return layer?.gtype==='polygon'&&feature&&S.layers.includes(layer)?{layer,feature}:null;
}
/* Menu da feição › "C médio do polígono": deixa o polígono como a seleção e
   abre as propriedades. O cartão "C médio do polígono" faz a consulta. */
function openPolygon(layer,feature){
 const index=S.layers.includes(layer)?layer.features.indexOf(feature):-1;
 if(index<0||layer.gtype!=='polygon'){toast('A feição não está mais disponível.');return false;}
 if(!S.rasters.some(isC)){toast('Gere primeiro a camada C pelo Método Racional.');return false;}
 const target=selectedPolygon();
 if(target?.layer!==layer||target.feature!==feature||String(S.activeId)!==String(layer.id)){
   if(S.msel?.items?.length)mselClear(true);
   S.activeId=layer.id;S.selFeat={layer,layerId:layer.id,idx:index,partIdx:null};
   refreshUI();highlightSel();
 }
 showFeatureProperties();
 requestAnimationFrame(()=>{
   const card=$('propDockContent')?.querySelector('[data-c-polygon]')?.closest('section');if(!card)return;
   card.scrollIntoView({block:'nearest'});
   card.classList.remove('gm-c-polygon-focus');void card.offsetWidth;card.classList.add('gm-c-polygon-focus');
 });
 return true;
}
function abortError(){return new DOMException('Cálculo cancelado: o projeto, as áreas ou a camada C mudaram.','AbortError');}
function rasterCRS(raster){return raster.d.crs||raster.runoffMeta?.workCRS||S.workCRS;}
function polygonMP(base,feature,targetCRS=S.workCRS){
 const raw=feature?.multi&&Array.isArray(feature.geom?.[0]?.[0])?feature.geom:[feature?.geom],sourceCRS=base.crs||S.workCRS;
 const rings=raw.filter(r=>Array.isArray(r)&&r.length>=3).map(r=>{
  const points=r.map(p=>{
   if(!p||!Number.isFinite(+p[0])||!Number.isFinite(+p[1]))throw Error('Polígono com coordenadas inválidas.');
   let q;try{q=sourceCRS===targetCRS?[+p[0],+p[1]]:proj4(sourceCRS,targetCRS,[+p[0],+p[1]]);}catch(_){throw Error('Não foi possível transformar o CRS dos polígonos para o CRS da grade C.');}
   if(!q.every(Number.isFinite))throw Error('Transformação de coordenadas inválida.');return q;
  });
  const a=points[0],b=points[points.length-1];if(a[0]!==b[0]||a[1]!==b[1])points.push(a.slice());return points;
 });return ringsToPolys(rings);
}
async function forFeature(raster,base,feature,control={}){
 if(!isC(raster))throw Error('Escolha uma camada C do Método Racional.');
 const project=S.projectId,work=S.workCRS,generation=root.GeoMineSessionAutosave?.state?.generation,version=root.GeoMineSessionAutosave?.state?.version,d=raster.d,z=d.z;
 const check=()=>{if(S.projectId!==project||S.workCRS!==work||root.GeoMineSessionAutosave?.state?.generation!==generation||root.GeoMineSessionAutosave?.state?.version!==version||!S.rasters.includes(raster)||raster.d!==d||d.z!==z)throw abortError();control.check?.();};
 check();if(proj4.defs(rasterCRS(raster))?.projName==='longlat')throw Error('A grade C precisa estar em um CRS projetado para calcular áreas.');const result=await integrate(d,polygonMP(base,feature,rasterCRS(raster)),{...control,noData:coefficientNoData(d,raster),check});return {...result,r:raster};
}
/* GeoTIFF do C. Sai a grade da própria classificação — a mesma que o projeto
   grava —, em Float32 de uma banda: CRS, canto, número de células e tamanho da
   célula em X e em Y são os da camada. Célula sem classificação vira NoData;
   zero é coeficiente e continua zero. */
const TIFF_NODATA=-9999;
let tiffJob=null;
function tiffButton(raster){
 return '<button type="button" class="tbtn gm-c-tiff" data-c-tiff="'+esc(String(raster.id))+'">Baixar GeoTIFF do C</button>';
}
function tiffName(raster){
 const base=String(raster.name||'C').replace(/\.(tiff?|png|jpe?g|jp2|webp|ecw)$/i,'');
 const repeated=S.rasters.some(r=>r!==raster&&isC(r)&&r.name===raster.name);
 return projectSafeName(base+(repeated?' '+raster.id:''),'.tif');
}
function tiffFile(raster){
 if(!isC(raster)||!S.rasters.includes(raster))throw Error('a camada C não está mais no projeto.');
 const g=typeof projectNativeRasterGradeToSave==='function'?projectNativeRasterGradeToSave(raster):raster.d;
 const dx=Number(g.cs),dy=Number(g.csy||g.cs),crs=String(g.crs||rasterCRS(raster)||'');
 if(!Number.isSafeInteger(g.nc)||!Number.isSafeInteger(g.nr)||g.nc<1||g.nr<1||!(dx>0)||!(dy>0)||!Number.isFinite(dx*dy)||
    !Number.isFinite(g.xll)||!Number.isFinite(g.yll)||g.z?.length!==g.nc*g.nr)throw Error('a grade da camada está incompleta. Gere o C novamente.');
 if(g.nc>65535||g.nr>65535)throw Error('a grade tem mais de 65.535 células em um dos lados.');
 if(!/^EPSG:\d+$/.test(crs))throw Error('o CRS da camada ('+(crs||'desconhecido')+') não tem código EPSG.');
 const meta=raster.runoffMeta||{},source=raster.runoffMeta?cSourceInfo(meta.settings||{profile:meta.profile}):null;
 const buffer=gridParaGeoTIFF({nc:g.nc,nr:g.nr,cs:dx,csy:dy,xll:g.xll,yll:g.yll,z:valuesForSave(g,raster)},crs,TIFF_NODATA,{
   bandDescription:'C (Método Racional)',
   metadata:{CAMADA:raster.name,GRANDEZA:'Coeficiente de escoamento superficial C · Método Racional · adimensional',
     FONTE_C:source?[source.label,source.table].filter(Boolean).join(' · '):meta.sourceLabel,FONTE_C_URL:source?.url,
     ORTOFOTO:meta.sourceOrthoName,LIMITE:meta.limite,CLASSIFICADO_EM:raster.src?.at,SOFTWARE:'GeoMine'}});
 return {name:tiffName(raster),buffer,nc:g.nc,nr:g.nr,crs};
}
/* `automatic` é a chamada feita ao concluir "Gerar C". Uma falha aqui não
   desfaz a classificação: a camada fica no mapa e o botão repete o download. */
async function downloadTiff(raster,options={}){
 if(tiffJob){if(!options.automatic)toast('Aguarde: um GeoTIFF do C já está sendo gravado.');return false;}
 tiffJob=raster;
 try{
  const file=tiffFile(raster);
  const saved=await download(new Blob([file.buffer],{type:'application/octet-stream'}),file.name);
  return saved?file.name:false;
 }catch(e){
  console.warn('GeoTIFF do C:',e);
  toast('Não foi possível gravar o GeoTIFF do C: '+(e?.message||e)+(options.automatic?' A camada C continua no mapa; use Baixar GeoTIFF do C.':''));
  return false;
 }finally{tiffJob=null;}
}
function boot(){
 document.addEventListener('click',event=>{
  const button=event.target.closest?.('[data-c-tiff]');if(!button)return;
  event.preventDefault();
  const raster=S.rasters.find(r=>String(r.id)===button.dataset.cTiff&&isC(r));
  if(!raster){toast('A camada C não está mais no projeto.');return;}
  void downloadTiff(raster);
 });
 document.addEventListener('change',event=>{
  const select=event.target.closest?.('[data-c-polygon-raster]');if(!select)return;
  S.hidro.cZoneRasterId=select.value||null;root.GeoMineSessionAutosave?.markDirty('camada C do polígono');propRefresh();
 });
}
root.GeoMineCZonal={forFeature,isC,openPolygon,gridInfo,valuesForSave,rasterProperties,rasterSummary,polygonProperties,
 preferredId,tiffFile,tiffButton,downloadTiff,cancel(){dockQuery=null;},leavePolygon(){dockQuery=null;},
 engine:{integrate,clipAxis,ringArea,polygonMP}};
if(typeof document!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();}
})(typeof window!=='undefined'?window:globalThis);
