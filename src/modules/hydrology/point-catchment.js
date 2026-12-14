(function(root){
'use strict';
const batches=new WeakMap();let project=null,chosen='';
function sync(){if(project!==S.projectId){project=S.projectId;chosen='';const c=document.getElementById('pointCatchmentTogether');if(c)c.checked=false;}}
function choices(){sync();const select=document.getElementById('pointCatchmentDestination');if(!select)return;const old=chosen||select.value;
 select.replaceChildren(new Option('Criar camada: Áreas contribuintes',''));
 for(const l of S.layers||[])if(l.gtype==='polygon'&&!l.locked)select.add(new Option(l.name,String(l.id)));
 select.value=[...select.options].some(o=>o.value===old)?old:'';chosen=select.value;
}
function add(o){sync();const together=document.getElementById('pointCatchmentTogether')?.checked;
 if(!together){const l=addLayer(o);if(l)batches.set(l,{features:o.features,appended:false});return l;}
 const select=document.getElementById('pointCatchmentDestination'),id=select?.value||chosen;
 let l=(S.layers||[]).find(l=>String(l.id)===id&&l.gtype==='polygon'&&!l.locked);
 if(!l){l=addLayer({...o,name:'Áreas contribuintes'});if(l)batches.set(l,{features:o.features,appended:false});}
 else{
  const convert=p=>{if(typeof p[0]==='number')return proj4(o.crs,l.crs,p);return p.map(convert);};
  const features=o.features.map(f=>({...f,props:{...f.props},geom:o.crs&&l.crs&&o.crs!==l.crs?convert(f.geom):f.geom}));
  l.fields=l.fields||[];for(const field of o.fields||[])if(!l.fields.some(f=>f.name===field.name))l.fields.push({...field});
  l.features.push(...features);l.visible=true;batches.set(l,{features,appended:true});drawLayer(l);
 }
 if(l){chosen=String(l.id);choices();select.value=chosen;S.activeId=l.id;}return l;
}
function init(){const mark=document.getElementById('pointCatchmentMark');if(!mark)return;
 const box=document.createElement('div');box.style.cssText='margin:8px 0';
 const label=document.createElement('label');label.className='gmp-sw';label.textContent='Inserir áreas na mesma camada';
 const check=document.createElement('input');check.type='checkbox';check.id='pointCatchmentTogether';label.append(check);
 const select=document.createElement('select');select.id='pointCatchmentDestination';select.setAttribute('aria-label','Camada das áreas contribuintes');select.style.display='none';
 const hint=document.createElement('div');hint.className='hint';hint.textContent='Cada área mantém seus atributos e seu exutório; as áreas não são dissolvidas.';hint.style.display='none';
 box.append(label,select,hint);mark.before(box);
 check.onchange=()=>{const enabled=check.checked;choices();check.checked=enabled;select.style.display=hint.style.display=enabled?'block':'none';};select.onfocus=choices;select.onchange=()=>{chosen=select.value;};choices();
}
root.GeoMineCatchmentDestination={add,features:l=>batches.get(l)?.features||l.features,undo:l=>{const b=batches.get(l);return b?.appended?b.features:null;},init};
})(window);

/* One point, one contributing area. Independent of the filled hydrology grid,
   rain, CN, barriers and stored D8/accumulation products. */
(function(root){
'use strict';
const panel=document.createElement('div'),$=id=>document.getElementById(id),gen=()=>root.GeoMineSessionAutosave?.state?.generation;
const fmt=(v,d=2)=>Number(v).toLocaleString('pt-BR',{maximumFractionDigits:d});
let job=null,armed=null,context=null,describing=0,anchor=null,pointMarker=null,markerTimer=0;
/* O MARCADOR DO PONTO É TEMPORÁRIO. Ele mostra onde o ponto foi marcado
   enquanto o cálculo roda e por alguns segundos depois do resultado; então se
   apaga sozinho. Antes ficava no mapa indefinidamente, mesmo com o painel
   fechado (pedido do usuário em 14/11/2026). Também sai na hora quando o
   painel é fechado, quando outro ponto vai ser marcado e quando a área é
   desfeita. */
const MARKER_AFTER_RESULT=6000,MARKER_AFTER_FAILURE=2500;
function markerClear(){clearTimeout(markerTimer);markerTimer=0;pointMarker?.remove();pointMarker=null;}
function markerOffSoon(ms){clearTimeout(markerTimer);markerTimer=setTimeout(markerClear,ms);}
function markerPlace(latlng){
  markerClear();
  pointMarker=L.circleMarker(latlng,{pane:'markerPane',radius:6,color:'#b76514',weight:2,fillColor:'#fff',fillOpacity:1,interactive:false}).addTo(map);
}
panel.id='secPointCatchment';panel.className='hsec';panel.style.display='none';
panel.innerHTML=`<h2>Área contribuinte no ponto</h2>
<div class="hint">Marque o exutório: um ponto da linha de fluxo ou qualquer ponto do MDT. O resultado é toda a área que drena até ele.</div>
<label class="field" for="pointCatchmentRaster">MDT</label><select id="pointCatchmentRaster"></select>
<div class="hint" id="pointCatchmentInfo" style="margin:7px 0"></div>
<div id="pointCatchmentLocate" style="display:none;align-items:center;gap:6px;margin:0 0 8px">
<span class="hint" style="margin:0 2px 0 0">Trazer o .tif:</span>
<button class="mini" id="pointCatchmentDrive" style="width:38px;min-width:38px;height:34px;min-height:34px;margin:0;padding:0;display:inline-flex;align-items:center;justify-content:center;background:var(--amber);color:#1a1206" title="Buscar no Google Drive: procura o arquivo pelo nome gravado no projeto, baixa e vincula" aria-label="Buscar no Google Drive"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 10.5 3.8 3.8 0 0 1 17.5 18"/><path d="M12 11.5v7"/><path d="m9 15.8 3 3 3-3"/></svg></button>
<button class="mini" id="pointCatchmentDrivePick" style="width:38px;min-width:38px;height:34px;min-height:34px;margin:0;padding:0;display:inline-flex;align-items:center;justify-content:center" title="Escolher no Google Drive: abre o Drive na pasta dos originais" aria-label="Escolher no Google Drive"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7.5V18a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9.5a2 2 0 0 0-2-2h-7L10 5H5a2 2 0 0 0-2 2.5Z"/><path d="M8.5 16.5 12 11l3.5 5.5Z"/></svg></button>
<button class="mini" id="pointCatchmentLocal" style="width:38px;min-width:38px;height:34px;min-height:34px;margin:0;padding:0;display:inline-flex;align-items:center;justify-content:center" title="Do aparelho: escolher o arquivo no armazenamento deste aparelho" aria-label="Escolher no aparelho"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="2.5" width="14" height="19" rx="2.2"/><path d="M10.5 18.5h3"/></svg></button>
</div>
<label class="gmp-sw" id="pointCatchmentResampleRow" style="display:none;margin:0 0 6px" title="Desligado: calcula nas cotas do TIFF nativo. Ligado: calcula numa grade com a célula escolhida (média das cotas)"><span>Reamostrar o MDT para o cálculo</span><input type="checkbox" id="pointCatchmentResample"></label>
<div id="pointCatchmentResampleBox" style="display:none;margin:0 0 8px">
<select id="pointCatchmentCell" aria-label="Célula da grade reamostrada"></select>
<div class="hint" style="margin:5px 0 0">Direção e acumulação de fluxo D8 da grade inteira, calculadas uma vez: os pontos seguintes saem na hora. O resultado sai identificado como reamostrado.</div>
</div>
<button class="tbtn gm-card-primary" id="pointCatchmentMark" style="width:100%;justify-content:center;background:var(--amber);color:#1a1206;font-weight:700">◎ Marcar ponto</button>
<div class="hout" id="pointCatchmentResult" role="status" aria-live="polite" style="white-space:pre-line;margin-top:8px">A área será informada em m² e hectares.</div>
<div class="hint" style="margin-top:8px">Com o ímã (snap) ligado, o toque gruda na linha de fluxo mais próxima, e o painel avisa na hora. O marcador fica no ponto marcado. Como a linha quase nunca cai exatamente sobre a célula por onde a água passa na grade, a bacia é calculada a partir da célula de maior escoamento ao lado do ponto, sem descer o rio. A área é toda a que drena até ela.</div>
<button class="mini" id="pointCatchmentRain" style="margin-top:12px">Chuva e inundação…</button>`;
($('secHidroBacia')?.parentElement||document.body).appendChild(panel);
root.GeoMineCatchmentDestination.init();
// statusHead: primeira linha fixa durante um cálculo (o aviso do snap).
let statusHead='';
const status=t=>{$('pointCatchmentResult').textContent=statusHead?statusHead+'\n'+t:t;};
const rasterName=r=>String(r.name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
// Legacy projects did not tag derived direction/accumulation grids. They are
// not terrain elevations and must not make the native MDT choice ambiguous.
const derivedName=r=>!r.quantity&&!r.d?.quantity&&/^(direcao (?:de )?fluxo|acumulacao (?:de )?fluxo|flow direction|flow accumulation|declividade|hillshade|sombreado)\b/.test(rasterName(r));
const rasters=()=>S.rasters.filter(r=>root.GeoMineChannelDEM.isElevation(r)&&!derivedName(r));
const selected=()=>rasters().find(r=>String(r.id)===$('pointCatchmentRaster').value);
/* D8 JÁ CALCULADO NO HIDRO (Carregar MDE › Direção de Fluxo). A grade do Hidro
   guarda, para cada célula, a célula de jusante (d.dir). Com ela a área
   contribuinte é só a busca a montante: nenhuma cota é lida de novo. Vale
   enquanto a direção existir nesta sessão (mexer no MDE do Hidro a apaga). */
/* Linhas em que o ponto pode grudar: as visíveis, MENOS as setas da direção
   de fluxo D8. As setas são uma amostra da grade espalhada pelo mapa inteiro
   e têm "fluxo" no nome: roubavam o ponto da linha de fluxo de verdade. */
const isArrows=l=>/^Direção de fluxo D8/.test(l.name||'')||(l.fields||[]).some(f=>f.name==='AZIMUTE')&&(l.fields||[]).some(f=>f.name==='CELULA');
const snapLines=()=>S.layers.filter(l=>l.visible!==false&&l.llayer&&map.hasLayer(l.llayer)&&!isArrows(l));
function d8Sources(){
  const out=(root.GeoMineOriginalD8?.sources()||[]).map(r=>({key:'d8:original:'+r.id,d:root.GeoMineOriginalD8.descriptor(r),r,name:'Direção original · '+r.name,original:true})),seen=new Set(),ok=d=>d&&d.dir&&d.z&&d.dir.length===d.nc*d.nr&&d.z.length===d.nc*d.nr&&!seen.has(d);
  const add=(key,d,name)=>{if(ok(d)&&!root.GeoMineOriginalD8?.matching(d)){seen.add(d);out.push({key,d,name});}};
  try{add('d8:hidro',S.hidro?.dem,S.hidro?.demName||'MDE do Hidro');}catch(_){}
  // Acumulações geradas nesta sessão sobre outro MDE do Hidro guardam a grade de origem.
  for(const r of S.rasters||[])try{add('d8:r'+r.id,r.d?._d8Source,r.name);}catch(_){}
  return out;
}
const selectedD8=()=>{const v=$('pointCatchmentRaster').value;return v.startsWith('d8:')?d8Sources().find(x=>x.key===v)||null:null;};
let routedD8=null;
/* CAMADA DE EXUTÓRIOS (pedido do usuário em 14/11/2026: "quando marco uma área
   de contribuição não vejo mais a camada de ponto com os exutórios"). A
   ferramenta antiga de bacia deixava cada exutório numa camada de pontos
   única, "Exutórios", com área e acumulação; esta ferramenta a substituiu e
   deixou de fazer isso. Cada área contribuinte volta a registrar ali o ponto
   marcado (em cima da linha de fluxo, quando o ímã grudou). É uma camada como
   as outras: liga, desliga e apaga na árvore — diferente do marcador
   temporário, que some sozinho. Os campos são os da camada antiga, para os
   pontos novos entrarem numa camada "Exutórios" que o projeto já tenha. */
const OUTLET_FIELDS=[{name:'NOME',type:'C',length:40},{name:'E',type:'N',length:14,decimal:2},{name:'N',type:'N',length:14,decimal:2},
  {name:'AREA_M2',type:'N',length:20,decimal:6},{name:'AREA_HA',type:'N',length:20,decimal:8},{name:'ACUM_CEL',type:'N',length:12,decimal:0},
  {name:'COTA',type:'N',length:10,decimal:2},{name:'DESLOC_M',type:'N',length:8,decimal:2},
  {name:'BACIA_ID',type:'C',length:64},{name:'BACIA',type:'C',length:160}];
const outletLayer=()=>(S.layers||[]).find(l=>l._exutorios)||
  (S.layers||[]).find(l=>l.gtype==='point'&&l.name==='Exutórios'&&['NOME','AREA_HA','DESLOC_M'].every(n=>(l.fields||[]).some(f=>f.name===n)))||null;
function registerOutlet(crs,point,info,sourceLayer){
  try{
    let L=outletLayer(),xy=point;
    if(L&&L.crs&&L.crs!==crs)xy=proj4(crs,L.crs,[point[0],point[1]]);
    const used=new Set((L?.features||[]).map(f=>f.props?.NOME));let n=1;while(used.has('Exutório '+n))n++;
    const nome='Exutório '+n,z=info.z==null?NaN:Number(info.z),
      props={NOME:nome,E:+xy[0].toFixed(2),N:+xy[1].toFixed(2),AREA_M2:info.areaM2,AREA_HA:info.areaM2/10000,
        ACUM_CEL:Math.round(info.cells||0),COTA:Number.isFinite(z)?+z.toFixed(2):null,DESLOC_M:+(info.adjust||0).toFixed(2)},
      feature={geom:[[xy[0],xy[1]]],multi:false,zg:Number.isFinite(z)?[+z]:null,props};
    if(!L){
      L=addLayer({...(sourceLayer?{sourceLayer}:{}),name:'Exutórios',gtype:'point',crs,features:[feature],fields:OUTLET_FIELDS.map(f=>({...f})),labelField:'NOME',color:'#f5a524'});
      if(!L)return null;
      L._exutorios=true;return {L,feature,created:true,nome};
    }
    L._exutorios=true;
    L.fields=L.fields||[];for(const field of OUTLET_FIELDS)if(!L.fields.some(f=>f.name===field.name))L.fields.push({...field});
    L.features.push(feature);try{drawLayer(L);}catch(_){}
    return {L,feature,created:false,nome};
  }catch(e){console.warn('exutório não registrado',e);return null;}
}
function linkOutlet(layer,outlet){
  if(!layer||!outlet)return;
  Object.assign(outlet.feature.props,{BACIA_ID:String(layer.id),BACIA:layer.name});
  for(const f of root.GeoMineCatchmentDestination.features(layer)||[])Object.assign(f.props||(f.props={}),{EXUTORIO:outlet.nome});
  layer.fields=layer.fields||[];
  if(!layer.fields.some(f=>f.name==='EXUTORIO'))layer.fields.push({name:'EXUTORIO',type:'C',length:40});
}
// Entrada comum para os resultados pelo D8 original e pela mancha de chuva.
function recordOutlet(layer,info){
  if(!layer)return null;
  const previous=info.previousActive??S.activeId,outlet=registerOutlet(layer.crs,info.point,info,info.sourceLayer);
  linkOutlet(layer,outlet);
  S.activeId=layer.id;
  undoPush({t:'catchmentresult',L:layer,appended:root.GeoMineCatchmentDestination.undo(layer),project:S.projectId,active:previous,outlet});
  return outlet;
}
/* Desfazer a área contribuinte tira também o exutório que ela registrou (e a
   camada "Exutórios", se foi criada por ela e ficou vazia). */
function unregisterOutlet(o){
  if(!o||!S.layers.includes(o.L))return;
  const i=o.L.features.indexOf(o.feature);if(i>=0)o.L.features.splice(i,1);
  if(o.created&&!o.L.features.length){
    const L=o.L;if(L.llayer)try{map.removeLayer(L.llayer);}catch(_){}
    S.layers=S.layers.filter(x=>x!==L);S.stack=(S.stack||[]).filter(k=>k!=='L:'+L.id);
    if(S.activeId===L.id)S.activeId=S.layers[0]?.id??null;
  }else try{drawLayer(o.L);}catch(_){}
}
const aborted=()=>Object.assign(Error('Consulta cancelada: o projeto ou o MDT mudou.'),{name:'AbortError'});
/* Distância real no terreno, em metros, entre dois pontos do CRS de trabalho. */
function metersBetween(crs,a,b,fallback){
  try{const A=toWGS(crs,a[0],a[1]),B=toWGS(crs,b[0],b[1]),m=map.distance([A[1],A[0]],[B[1],B[0]]);return Number.isFinite(m)&&m>0?m:fallback;}
  catch(_){return fallback;}
}
/* A bacia sai da célula de maior escoamento ao lado do ponto, procurada num
   raio que acompanha o tamanho do dedo na tela (maior com o mapa afastado).
   Perto de uma confluência essa célula pode estar em OUTRA linha de
   escoamento, e a bacia sai a de outro exutório (relato do usuário em
   14/11/2026). O raio não foi mexido; quando a célula usada fica longe do
   ponto, o resultado avisa e diz como evitar. */
function farNote(adjust,res){
  return adjust>Math.max(3,3*res)?'\nATENÇÃO: essa célula fica a '+fmt(adjust,1)+' m do ponto marcado e pode estar em outra linha de escoamento. Se a bacia não é a que você esperava, aproxime o zoom e marque de novo: com o mapa mais perto, o ajuste fica junto do ponto.':'';
}
function scale(s){const p=proj4(s.sourceCRS).oProj,k=Number(p.to_meter??1);if(p.projName==='longlat'||!Number.isFinite(k)||k<=0)throw Error('Use um MDT com CRS projetado para calcular a área em metros quadrados.');return k;}
/* Memória para a análise: aparelhos móveis fecham a aba bem antes de um
   computador. Bacias que não cabem na resolução nativa são recalculadas numa
   grade agregada (média das cotas), e o resultado diz qual grade foi usada. */
/* O cálculo é SEMPRE feito nas cotas do TIFF nativo do MDT: nenhuma grade
   reduzida, média de cotas ou arredondamento entra no resultado. A grade
   guardada no projeto serve só para desenhar o mapa. Sem o .tif aberto na
   sessão, a ferramenta não calcula e pede o arquivo. */
/* Direção e acumulação D8 da última grade usada: os pontos seguintes no mesmo
   MDT não recalculam nada. Vale enquanto a grade e as cotas forem as mesmas. */
let routed=null;
const gridKey=(r,g)=>JSON.stringify([r.id,g.nc,g.nr,g.cs,g.csy,g.xll,g.yll]);
/* GRADE-GUIA (pedido do usuário em 14/11/2026: a bacia não incluiu todas as
   linhas de fluxo que convergem para o exutório). MDT grande é calculado numa
   janela que cresce em volta do exutório, e uma cava a montante cortada pela
   borda da janela ficava de fora sem aviso. A grade do MDT que o projeto já
   guarda em memória (a de tela, mais grossa) é roteada INTEIRA uma vez e serve
   de guia: quando ela mostra área que drena para a bacia encontrada e passa da
   janela, a janela é ampliada e o cálculo é refeito nas cotas nativas. A guia
   só diz onde olhar; nenhuma cota dela entra no resultado. Sem grade de tela
   mais grossa, ou em outro CRS, não há guia e o cálculo é o de sempre. */
let guideRouted=null;
async function guideFor(r,sampler,native,signal,current,say){
  try{
    const d=r.d,z=d&&d.z;
    if(!z||!(d.nc>=32)||!(d.nr>=32)||z.length!==d.nc*d.nr)return null;
    const crs=d.crs||r.crs||d.srcCRS||r.srcCRS,csy=d.csy||d.cs;
    if(crs&&sampler.sourceCRS&&String(crs)!==String(sampler.sourceCRS))return null;
    if(!(d.cs>=native.cs*1.5)||!(csy>=(native.csy||native.cs)*1.5))return null;   // não é mais grossa: não ajuda
    if(guideRouted&&guideRouted.d===d&&guideRouted.z===z)return guideRouted.guide;
    say?.();await new Promise(resolve=>setTimeout(resolve,0));
    const nd=[d.noData,d.nodata,d._nd].map(v=>v==null||v===''?NaN:Number(v)).find(Number.isFinite),float32=z instanceof Float32Array,
      grid={nc:d.nc,nr:d.nr,cs:d.cs,csy,xll:d.xll,yll:d.yll,float32,noData:nd??null,isCurrent:current,
        readWindow:async([x0,y0,x1,y1])=>{const W=x1-x0,out=float32?new Float32Array(W*(y1-y0)):new Float64Array(W*(y1-y0));
          for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)out[(y-y0)*W+x-x0]=z[y*d.nc+x];return out;}},
      guide=await root.GeoMineContinuousCatchment.routeGuide(grid,{signal,maxMemoryMB:Math.max(64,memoryMB()/2)});
    guideRouted={d,z,guide};return guide;
  }catch(e){
    if(e.name==='AbortError')throw e;
    return null;   // sem guia o cálculo segue como sempre
  }
}
const memoryMB=()=>root.GeoMineImportHandoff?.mobile?.()||navigator.maxTouchPoints>1?256:navigator.deviceMemory>=8?768:384;
/* Quando a bacia não cabe na memória na resolução nativa, a célula cresce o
   mínimo possível: 2×, 3×, 4×… em vez de dobrar a cada tentativa. */
const FACTORS=[1,2,3,4,6,8,12,16,24,32,48,64];
function coarsen(base,factor){
  const nc=Math.ceil(base.nc/factor),nr=Math.ceil(base.nr/factor),cy=base.csy||base.cs;
  return {...base,nc,nr,cs:base.cs*factor,csy:cy*factor,yll:base.yll+base.nr*cy-nr*cy*factor,float32:true,noData:null,
    readWindow:async([x0,y0,x1,y1])=>{
      const W=x1-x0,H=y1-y0,sum=new Float64Array(W*H),n=new Uint16Array(W*H),out=new Float32Array(W*H),
        X0=x0*factor,X1=Math.min(base.nc,x1*factor),Y0=y0*factor,Y1=Math.min(base.nr,y1*factor);
      // Lê o TIFF em pedaços pequenos (até 2.048 colunas e 260 mil células):
      // janelas largas estouravam o limite de leitura do leitor no iPad.
      for(let xa=X0;xa<X1;xa+=2048){
        const xb=Math.min(X1,xa+2048),width=xb-xa,step=Math.max(1,Math.floor(260000/width));
        for(let y=Y0;y<Y1;y+=step){
          const yEnd=Math.min(Y1,y+step),values=await base.readWindow([xa,y,xb,yEnd]);
          if(values.length!==width*(yEnd-y))throw Error('Bloco incompleto do MDT original.');
          for(let r=y;r<yEnd;r++){const line=(Math.floor(r/factor)-y0)*W-x0,offset=(r-y)*width-xa;
            for(let c=xa;c<xb;c++){const v=values[offset+c];if(Number.isFinite(v)&&(base.noData==null||v!==base.noData)){const i=line+Math.floor(c/factor);sum[i]+=v;n[i]++;}}}
        }
      }
      for(let i=0;i<out.length;i++)out[i]=n[i]?Math.fround(sum[i]/n[i]):NaN;
      return out;
    }};
}
/* REAMOSTRAGEM POR ESCOLHA DA PESSOA. Desligada, vale a regra de sempre: cotas
   do TIFF nativo. Ligada, o cálculo usa uma grade com a célula escolhida
   (média das cotas do TIFF), e o resultado diz isso. A escolha fica guardada. */
const RESAMPLE_KEY='geomine.hidro.reamostragem.v1';
let resample={on:false,cell:1},resampleNative=null;
try{const saved=JSON.parse(localStorage.getItem(RESAMPLE_KEY)||'null');if(saved&&Number(saved.cell)>0)resample={on:saved.on===true,cell:Number(saved.cell)};}catch(_){}
const resampleSave=()=>{try{localStorage.setItem(RESAMPLE_KEY,JSON.stringify(resample));}catch(_){}};
// Fatores inteiros da célula nativa que ainda deixam uma grade útil.
const resampleFactors=g=>[2,3,4,5,6,8,10,12,16,20,24,32,48,64].filter(f=>Math.ceil(g.nc/f)>=64&&Math.ceil(g.nr/f)>=64);
function resampleOptions(g){
  // g: {nc,nr,res} do TIFF nativo, ou null quando o MDT não está aberto.
  resampleNative=g;$('pointCatchmentResampleRow').style.display=g?'flex':'none';
  const select=$('pointCatchmentCell'),factors=g?resampleFactors(g):[];
  if(!factors.length){$('pointCatchmentResampleRow').style.display='none';$('pointCatchmentResampleBox').style.display='none';return;}
  select.replaceChildren(...factors.map(f=>new Option(fmt(g.res*f,2)+' m · '+f+'× a célula nativa · '+fmt(Math.ceil(g.nc/f),0)+' × '+fmt(Math.ceil(g.nr/f),0)+' células',String(f))));
  let best=factors[0];for(const f of factors)if(Math.abs(g.res*f-resample.cell)<Math.abs(g.res*best-resample.cell))best=f;
  select.value=String(best);$('pointCatchmentResample').checked=resample.on;
  $('pointCatchmentResampleBox').style.display=resample.on?'block':'none';
}
/* Fator em uso: 1 = nativo. */
function resampleFactor(g){
  if(!resample.on)return 1;const factors=resampleFactors(g);if(!factors.length)return 1;
  const chosen=Number($('pointCatchmentCell').value);
  return factors.includes(chosen)?chosen:factors.reduce((a,f)=>Math.abs(g.res*f-resample.cell)<Math.abs(g.res*a-resample.cell)?f:a,factors[0]);
}
function controls(){
  const busy=!!job;
  $('pointCatchmentRaster').disabled=busy;$('pointCatchmentResample').disabled=busy;$('pointCatchmentCell').disabled=busy;
  $('pointCatchmentMark').textContent=busy?'Cancelar cálculo':armed&&S.tool==='basin'?'Cancelar marcação':'◎ Marcar ponto';
  $('pointCatchmentMark').disabled=false;
}
function cancel(){job?.controller.abort();armed=null;if(S.tool==='basin')setTool('select');controls();}
function resetContext(){const key=String(S.projectId)+'|'+String(gen());if(context!==key){cancel();markerClear();context=key;routed=null;routedD8=null;guideRouted=null;describing++;$('pointCatchmentRaster').value='';status('A área será informada em m² e hectares.');}}
async function describe(){
  const pronto=selectedD8();
  if(pronto){
    ++describing;resampleOptions(null);$('pointCatchmentLocate').style.display='none';
    if(pronto.original){$('pointCatchmentInfo').textContent='Direção original da rede importada · '+fmt(pronto.d.cs,4)+' m · leitura nativa por blocos. O ponto marcado é o exutório; só entram células que drenam para ele.';return;}
    let texto='';
    try{const d=pronto.d,k=scale({sourceCRS:S.workCRS});
      texto='D8 já calculado no Hidro: '+fmt(d.cs*k,4)+' × '+fmt((d.csy||d.cs)*k,4)+' m · '+fmt(d.nc,0)+' × '+fmt(d.nr,0)+' células. '+
        (d.zf?'Depressões preenchidas.':'MDT bruto: as depressões funcionam como sumidouros e a bacia pode sair cortada; para a bacia inteira, use Preencher Depressões e gere a direção de novo.')+' O MDT não é lido de novo.';
    }catch(e){texto=e.message;}
    $('pointCatchmentInfo').textContent=texto;return;
  }
  const r=selected(),token=++describing,project=S.projectId,generation=gen();let s;
  const current=()=>token===describing&&selected()===r&&project===S.projectId&&generation===gen()&&!job;
  if(!r){resampleOptions(null);$('pointCatchmentInfo').textContent='Selecione o MDT.';$('pointCatchmentLocate').style.display=(true)?'none':'flex';return;}
  if(root.GeoMineHydrologyAuto){
    try{const existing=await root.GeoMineHydrologyAuto.cached(r,{isCurrent:current});if(!current())return;
      resampleOptions(null);$('pointCatchmentLocate').style.display='none';
      $('pointCatchmentInfo').textContent=r.name+' · '+(existing?'D8 já disponível: será reutilizado, sem preencher depressões nem calcular de novo.':'Marque o exutório. O D8 deste modelo será recuperado ou calculado automaticamente, se faltar.');
    }catch(e){if(current())$('pointCatchmentInfo').textContent=e.message;}
    return;
  }
  $('pointCatchmentInfo').textContent='Conferindo a resolução…';
  try{s=await root.GeoMineChannelDEM.prepare(r,{workCRS:S.workCRS,isCurrent:current});if(!current())return;
    const k=scale(s);
    $('pointCatchmentInfo').textContent='TIFF nativo: '+fmt(s.grid.cs*k,4)+' × '+fmt(s.grid.csy*k,4)+' m · '+fmt(s.grid.nc,0)+' × '+fmt(s.grid.nr,0)+' células · '+s.sourceCRS;
    $('pointCatchmentLocate').style.display=(true)?'none':'flex';
    resampleOptions({nc:s.grid.nc,nr:s.grid.nr,res:Math.min(s.grid.cs,s.grid.csy||s.grid.cs)*k});
  }catch(e){
    if(!current()||e.name==='AbortError')return;
    const semTiff=e.code==='CHANNEL_NATIVE_MISSING';resampleOptions(null);
    const recusa=semTiff&&r._recusaOriginal?.mensagem;
    $('pointCatchmentInfo').textContent=semTiff?(recusa?'O último arquivo escolhido não foi vinculado: '+recusa+'\n':'')+
      'O arquivo .tif deste MDT não está aberto nesta sessão. O cálculo só é feito no TIFF nativo: traga o arquivo pelos ícones abaixo (nuvem: buscar no Drive · pasta: escolher no Drive · tablet: do aparelho).':e.message;
    $('pointCatchmentLocate').style.display=(!semTiff)?'none':'flex';
    // Sem o Google Drive nesta sessão, só o arquivo do aparelho faz sentido.
    const temDrive=!!root.GeoMineDriveOriginals?.available();
    $('pointCatchmentDrive').style.display=$('pointCatchmentDrivePick').style.display=temDrive?'inline-flex':'none';
  }
  finally{s?.close();}
}
function refresh(){
  resetContext();const previous=$('pointCatchmentRaster').value,list=rasters();
  const named=list.filter(r=>/^(mdt|mde|dtm|dem)(?:\b|_)/.test(rasterName(r)));
  const r=list.find(r=>String(r.id)===previous)||list.find(r=>String(r.id)===String(S.hidro?.sourceRasterId))||list.find(r=>r===S.selRaster)||(list.length===1?list[0]:named.length===1?named[0]:null);
  const prontos=d8Sources(),grupo=document.createElement('optgroup');grupo.label='D8 já calculado (sem reler o MDT)';
  for(const x of prontos)grupo.appendChild(new Option('D8 pronto — '+x.name+' · célula de '+fmt(x.d.cs,2)+' m · '+fmt(x.d.nc,0)+' × '+fmt(x.d.nr,0)+' células',x.key));
  $('pointCatchmentRaster').replaceChildren(new Option('— selecione o MDT —',''),...list.map(r=>new Option(r.name,String(r.id))),...(prontos.length?[grupo]:[]));
  const auto=prontos.find(x=>x.original&&(!S.hidro?.dem||root.GeoMineOriginalD8?.matching(S.hidro.dem)===x.r))||prontos.find(x=>!x.original&&x.d===S.hidro?.dem);
  $('pointCatchmentRaster').value=prontos.some(x=>x.key===previous)?previous:!previous&&auto?auto.key:r?String(r.id):'';controls();describe();
}
function open(button){anchor=button||anchor||$('pointCatchmentMark');RIB_CAT_ATUAL='hidrologia';refresh();ribbonOpen(panel,anchor,'Área contribuinte no ponto');}
function arm(){
  root.GeoMineOriginalD8?.clearReconnect('pointCatchmentMark');
  if(job||armed&&S.tool==='basin'){cancel();status('Consulta cancelada.');return;}
  const r=selected(),pronto=selectedD8();if(!r&&!pronto){status(rasters().length?'Escolha o MDT no campo acima e toque em Marcar ponto.':'Carregue um MDT original para marcar o ponto.');$('pointCatchmentRaster').focus();return;}
  if(!mapaVista2D())switchView('map');
  S.snapOn=true;root.GeoMineSnapSync?.();
  markerClear();   // o ponto anterior sai quando um novo vai ser marcado
  armed={r:r||null,d8:pronto||null,project:S.projectId,generation:gen()};setTool('basin');controls();
  status('Snap ativo: aproxime o cursor ou toque perto da linha de fluxo para fixar o exutório exatamente sobre ela. A mira mostra onde o ponto será colocado.');
}
/* O MESMO SNAP DO TOQUE, MOSTRADO ANTES DO TOQUE. Com a marcação armada, o
   cursor do ímã (a mira verde das outras ferramentas) aparece sobre a linha
   de fluxo em que o ponto vai grudar. Usa a mesma busca e a mesma tolerância
   de click(): o que a mira mostra é o que o toque usa. */
function snapPreview(latlng){
  if(!armed||S.tool!=='basin'||S.snapOn===false||job)return null;
  if(root.GeoMineOriginalD8?.snap){
    const picked=root.GeoMineOriginalD8.snap(latlng);
    return picked.snap?{latlng:picked.latlng,snapped:true,kind:'linha de fluxo',layer:picked.snap.layer}:null;
  }
  try{
    const crs=S.workCRS,tap=fromWGS(crs,latlng.lng,latlng.lat),screen=map.latLngToContainerPoint(latlng),
      side=map.containerPointToLatLng([screen.x+10,screen.y]),sideXY=fromWGS(crs,side.lng,side.lat),
      tolerance=Math.hypot(sideXY[0]-tap[0],sideXY[1]-tap[1])/10*(typeof SNAP_PX==='number'?SNAP_PX:15)*(S.touch?1.6:1),
      lines=snapLines(),
      snap=tolerance>0?root.GeoMineCatchmentSnap.nearest(lines,tap,{tolerance,selected:S.sel,
        visible:(l,f)=>featureVisible(l,f),project:(p,l)=>!l.crs||l.crs===crs?p:proj4(l.crs,crs,p)}):null;
    if(!snap)return null;
    const ll=toWGS(crs,...snap.point);
    return {latlng:L.latLng(ll[1],ll[0]),snapped:true,kind:'linha de fluxo',layer:snap.layer};
  }catch(_){return null;}
}
/* Área contribuinte a partir do D8 já calculado no Hidro. Mesmo snap, mesmo
   raio de busca do talvegue e mesmo contorno do cálculo pelo MDT; o que muda é
   a origem das direções de fluxo, que já estão prontas. */
function offerPointReconnect(error,latlng){
  const project=S.projectId,generation=gen(),crs=S.workCRS,value=$('pointCatchmentRaster').value;
  return root.GeoMineOriginalD8?.offerReconnect(error,{anchor:$('pointCatchmentMark'),target:$('pointCatchmentResult'),
    isCurrent:()=>S.projectId===project&&gen()===generation&&S.workCRS===crs&&$('pointCatchmentRaster').value===value,
    retry:async()=>{refresh();if([...$('pointCatchmentRaster').options].some(o=>o.value===value))$('pointCatchmentRaster').value=value;arm();await click(latlng);}});
}
async function clickD8(fonte,latlng){
  if(!fonte.original&&root.GeoMineHydrologyAuto){
    const model=root.GeoMineHydrologyAuto.models().find(r=>root.GeoMineHydrologyAuto.grid(r)===fonte.d);
    if(model){$('pointCatchmentRaster').value=String(model.id);armed={r:model,project:S.projectId,generation:gen()};return click(latlng);}
  }
  if(!fonte.original&&root.GeoMineOriginalD8){
    const warm=job={controller:new AbortController(),project:S.projectId,generation:gen()},
      current=()=>job===warm&&!warm.controller.signal.aborted&&S.projectId===warm.project&&gen()===warm.generation;
    controls();
    try{
      const r=await root.GeoMineOriginalD8.ensure(fonte.d,{signal:warm.controller.signal,isCurrent:current,onProgress:status,localOnly:true});
      if(!current())throw aborted();
      if(r){refresh();fonte=d8Sources().find(x=>x.original&&x.r===r);$('pointCatchmentRaster').value=fonte.key;}
    }catch(e){status(e.name==='AbortError'?'Consulta cancelada.':e.message);offerPointReconnect(e,latlng);return;}
    finally{if(job===warm)job=null;controls();}
  }
  if(fonte.original){
    const q=job={controller:new AbortController(),project:S.projectId,generation:gen(),crs:S.workCRS,d8:fonte.d};
    const current=()=>job===q&&!q.controller.signal.aborted&&q.project===S.projectId&&q.generation===gen()&&q.crs===S.workCRS&&selectedD8()?.d===fonte.d;
    let complete=false;controls();describing++;markerPlace(root.GeoMineOriginalD8.snap(latlng).latlng);
    try{
      const result=await root.GeoMineOriginalD8.query(latlng,{raster:fonte.r,signal:q.controller.signal,isCurrent:current,
        onProgress:p=>status('Direção original · buscando a montante · '+fmt(p.cells||0,0)+' células')});
      if(!current())throw aborted();
      root.GeoMineOriginalD8.addCatchment(result);refreshUI();
      status('Área contribuinte: '+fmt(result.areaM2/10000,4)+' ha · direção original · exutório mantido na linha.');complete=true;
    }catch(e){if(q.project===S.projectId)status(e.name==='AbortError'?'Consulta cancelada.':e.message);}
    finally{if(job===q)job=null;markerOffSoon(complete?MARKER_AFTER_RESULT:MARKER_AFTER_FAILURE);controls();describe();}
    return;
  }
  const d=fonte.d,dir=d.dir,q=job={controller:new AbortController(),project:S.projectId,generation:gen(),crs:S.workCRS,d8:d};
  const current=()=>job===q&&!q.controller.signal.aborted&&q.project===S.projectId&&q.generation===gen()&&q.crs===S.workCRS&&d.dir===dir&&selectedD8()?.d===d;
  let concluido=false;
  const check=()=>{if(!current())throw aborted();};
  controls();describing++;
  try{
    markerPlace(latlng);
    const k=scale({sourceCRS:q.crs}),csy=d.csy||d.cs,res=Math.min(d.cs,csy)*k,
      tap=fromWGS(q.crs,latlng.lng,latlng.lat),screen=map.latLngToContainerPoint(latlng),
      side=map.containerPointToLatLng([screen.x+10,screen.y]),sideXY=fromWGS(q.crs,side.lng,side.lat),
      finger=Math.hypot(sideXY[0]-tap[0],sideXY[1]-tap[1]),
      tolerance=S.snapOn===false?0:Math.max(res,finger/10*(typeof SNAP_PX==='number'?SNAP_PX:15)*(S.touch?1.6:1)),
      lines=snapLines(),
      snap=tolerance<=0?null:root.GeoMineCatchmentSnap.nearest(lines,tap,{tolerance,selected:S.sel,
        visible:(l,f)=>featureVisible(l,f),project:(p,l)=>!l.crs||l.crs===q.crs?p:proj4(l.crs,q.crs,p)}),
      p=snap?snap.point:tap,col=Math.floor((p[0]-d.xll)/d.cs),row=d.nr-1-Math.floor((p[1]-d.yll)/csy),
      ll=toWGS(q.crs,...p);
    pointMarker.setLatLng([ll[1],ll[0]]).setStyle({color:'#1b3560'});
    statusHead=snap?'Ponto grudado na linha “'+snap.layer.name+'” (ajuste de '+fmt(snap.distance,2)+' m).':S.snapOn===false?'Ímã (snap) desligado: usado o ponto tocado.':'Nenhuma linha a até '+fmt(tolerance,1)+' m do toque: usado o ponto tocado.';
    status('Usando o D8 já calculado…');
    if(snap)try{mostraCursorSnap({latlng:L.latLng(ll[1],ll[0]),snapped:true,kind:'linha de fluxo'});setTimeout(()=>{try{if(S.tool!=='basin')limpaCursorSnap();}catch(_){}} ,2500);}catch(_){}
    if(col<0||row<0||col>=d.nc||row>=d.nr)throw Error('O ponto está fora da grade do D8 calculado.');
    const engine=root.GeoMineContinuousCatchment,memory=memoryMB();
    if(d.nc*d.nr*10>memory*1048576*.8)throw Error('A grade do D8 calculado ('+fmt(d.nc,0)+' × '+fmt(d.nr,0)+' células) é grande demais para a memória deste aparelho. Gere o D8 com uma reamostragem maior no Hidro.');
    if(!routedD8||routedD8.dir!==dir){
      await new Promise(resolve=>setTimeout(resolve,0));check();
      routedD8={dir,routing:engine.routeReceivers(d.nc,d.nr,dir,i=>!Number.isFinite(d.z[i]))};
    }
    const z=d.z,source={nc:d.nc,nr:d.nr,cs:d.cs,csy,xll:d.xll,yll:d.yll,float32:true,noData:null,unitScale:k,isCurrent:current,
        readWindow:async([x0,y0,x1,y1])=>{const W=x1-x0,out=new Float32Array(W*(y1-y0));
          for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)out[(y-y0)*W+x-x0]=z[y*d.nc+x];return out;}},
      // Mesmo raio de busca do talvegue do cálculo pelo MDT.
      searchM=Math.min(40,Math.max(1.4*finger,3*res,snap?3:0)),
      result=await engine.analyzeRouted(source,routedD8.routing,{col,row},{searchCells:Math.ceil(searchM/res),signal:q.controller.signal,decodedCacheMB:12,tileSize:128,
        onProgress:v=>{check();status((v.phase==='contour'?'Traçando o contorno':'Delimitando a montante')+'…'+(v.cells?'\n'+fmt(v.cells,0)+' células':''));}});
    check();
    /* O MARCADOR FICA NO PONTO QUE A PESSOA MARCOU (em cima da linha de fluxo,
       quando o ímã grudou). Levá-lo ao centro da célula usada como exutório
       deixava o ponto "ao lado" da linha em grade grossa — 0,9 m na grade de
       1,8 m do D8 do Hidro, bem visível com zoom alto. A célula usada continua
       registrada nos atributos (E_CELULA, N_CELULA) e no texto. */
    const adjust=result.moved?metersBetween(q.crs,p,result.outlet,result.snapDistance):0;
    const partial=result.touchesEdge||result.touchesNoData,base=d.zf?'depressões preenchidas':'MDT bruto, depressões como sumidouros',
      props={AREA_M2:result.areaM2,AREA_HA:result.areaM2/10000,CELULAS:result.cells,
        E_TOQUE:tap[0],N_TOQUE:tap[1],AJUSTE_M:snap?.distance||0,LINHA:snap?.layer.name||'',E_PONTO:p[0],N_PONTO:p[1],AJUSTE_MDT:adjust,E_CELULA:result.outlet[0],N_CELULA:result.outlet[1],COTA_M:result.seedZ,
        RES_X_M:result.resolution.x,RES_Y_M:result.resolution.y,RES_MDT_M:res,MDT:fonte.name,ACUM_CEL:result.cellsAtOutlet??result.cells,
        METODO:'D8 já calculado no Hidro ('+base+') · grade de '+fmt(res,2)+' m',LIMITE_DADOS:partial?'Sim':'Não'},
      fields=Object.entries(props).map(([name,value])=>({name,type:typeof value==='number'?'N':'C',length:typeof value==='number'?20:100,decimal:['CELULAS','ACUM_CEL'].includes(name)?0:6}));
    const destino=destinoNaArvore(),activeBefore=S.activeId,origem=S.hidro?.sourceRasterId!=null?'R:'+S.hidro.sourceRasterId:null,
      exutorio=registerOutlet(q.crs,p,{areaM2:result.areaM2,cells:props.ACUM_CEL,z:result.seedZ,adjust},origem);
    const layer=root.GeoMineCatchmentDestination.add({treeDestination:destino,...(origem?{sourceLayer:origem}:{}),name:'Área contribuinte — '+fmt(props.AREA_HA,4)+' ha',gtype:'polygon',crs:q.crs,
      features:[{geom:result.rings.map(ring=>ring.map(xy=>[xy[0],xy[1]])),multi:true,props}],fields,color:'#328ad6'});
    if(layer&&!root.GeoMineCatchmentDestination.undo(layer)){layer.weight=2;if(layer.sym){layer.sym.weight=2;layer.sym.fillOpacity=.14;}drawLayer(layer);}
    if(layer){linkOutlet(layer,exutorio);undoPush({t:'catchmentresult',L:layer,appended:root.GeoMineCatchmentDestination.undo(layer),project:S.projectId,active:activeBefore,outlet:exutorio});}else unregisterOutlet(exutorio);
    refreshUI();
    const text='Área contribuinte: '+fmt(props.AREA_HA,4)+' ha\n'+fmt(props.AREA_M2,4)+' m² · '+fmt(props.CELULAS,0)+' células'+
      (partial?'\nA área toca a borda ou células sem dados da grade; pode haver contribuição fora dos dados disponíveis.':'')+
      (snap?'\nPonto na linha: '+snap.layer.name+' · ajuste '+fmt(snap.distance,2)+' m':
        S.snapOn===false?'\nÍmã (snap) desligado: usado o ponto tocado.':'\nNenhuma linha a até '+fmt(tolerance,1)+' m do toque: usado o ponto tocado.')+
      '\nUsado o D8 já calculado no Hidro (“'+fonte.name+'”, grade de '+fmt(res,2)+' m, '+base+'). Acumulação no exutório: '+fmt(props.ACUM_CEL,0)+' células.'+
      (adjust?'\nBacia calculada a partir da célula de escoamento ao lado do ponto (a '+fmt(adjust,2)+' m; grade de '+fmt(res,2)+' m).':'\nBacia calculada a partir da célula do ponto marcado.')+
      farNote(adjust,res)+(exutorio?'\n'+exutorio.nome+' registrado na camada “Exutórios”.':'');
    statusHead='';status(text);cmdLog(text.replaceAll('\n',' · '),'ok');concluido=true;
  }catch(e){statusHead='';if(q.project===S.projectId&&q.generation===gen()){status(e.name==='AbortError'?'Consulta cancelada.':e.message);if(e.name!=='AbortError')cmdLog('Área contribuinte: '+e.message,'warn');}}
  finally{statusHead='';if(job===q){job=null;markerOffSoon(concluido?MARKER_AFTER_RESULT:MARKER_AFTER_FAILURE);}controls();describe();}
}
async function click(latlng){
  if(job)return;
  const a=armed;armed=null;setTool('select');controls();
  if(!a||(a.d8?selectedD8()?.d!==a.d8.d:a.r!==selected())||a.project!==S.projectId||a.generation!==gen()){status('A marcação foi encerrada. Toque em Marcar ponto para iniciar novamente.');return;}
  if(a.d8)return clickD8(a.d8,latlng);
  const r=a.r,q=job={controller:new AbortController(),project:S.projectId,generation:gen(),crs:S.workCRS,r},d=r.d;
  let sampler,timer,concluido=false;
  const current=()=>job===q&&!q.controller.signal.aborted&&q.project===S.projectId&&q.generation===gen()&&q.crs===S.workCRS&&S.rasters.includes(r)&&r.d===d&&selected()===r;
  const check=()=>{if(!current()||sampler&&!sampler.isCurrent())throw aborted();};
  controls();describing++;
  try{
    if(root.GeoMineHydrologyAuto){
        root.GeoMineHydrologyAuto.bind(r);
        const w=await root.GeoMineHydrologyAuto.query(r,latlng,{signal:q.controller.signal,isCurrent:current,onStatus:status,
          onProgress:p=>status('D8 existente · delimitando a montante · '+fmt(p.cells||0,0)+' células')});check();
        const props={AREA_M2:w.areaM2,AREA_HA:w.areaM2/10000,CELULAS:w.cells,MDT:r.name,FONTE_D8:w.fonte,RES_X_M:w.resolution.x,RES_Y_M:w.resolution.y,
          E_PONTO:w.point[0],N_PONTO:w.point[1],E_CELULA:w.outlet[0],N_CELULA:w.outlet[1],AJUSTE_M:w.snapM,METODO:w.method},
          fields=Object.entries(props).map(([name,v])=>({name,type:typeof v==='number'?'N':'C',length:typeof v==='number'?20:160,decimal:6})),
          destino=destinoNaArvore(),previous=S.activeId,outlet=registerOutlet(q.crs,w.point,{areaM2:w.areaM2,cells:w.cells,adjust:w.snapM},'R:'+r.id),
          layer=root.GeoMineCatchmentDestination.add({treeDestination:destino,sourceLayer:'R:'+r.id,name:'Área contribuinte — '+fmt(props.AREA_HA,4)+' ha',gtype:'polygon',crs:q.crs,features:[{geom:w.rings,multi:true,props}],fields,color:'#328ad6'});
        if(layer){linkOutlet(layer,outlet);undoPush({t:'catchmentresult',L:layer,appended:root.GeoMineCatchmentDestination.undo(layer),project:S.projectId,active:previous,outlet});}else unregisterOutlet(outlet);
        const ll=toWGS(q.crs,...w.point);markerPlace(L.latLng(ll[1],ll[0]));refreshUI();
        status('Área contribuinte: '+fmt(props.AREA_HA,4)+' ha · '+(w.reusedD8?'D8 existente reutilizado':'D8 calculado automaticamente')+' · '+r.name);concluido=true;return;
    }
    // Acknowledge the tap before opening a potentially slow original file.
    markerPlace(latlng);
    status('Ponto marcado. Lendo o MDT…');
    timer=setInterval(()=>{if(!current())q.controller.abort();},200);
    try{sampler=await root.GeoMineChannelDEM.prepare(r,{workCRS:q.crs,signal:q.controller.signal,isCurrent:current});}
    catch(e){
      if(e.code!=='CHANNEL_NATIVE_MISSING')throw e;
      throw Error('O arquivo .tif deste MDT não está aberto nesta sessão. O cálculo só é feito no TIFF nativo.\nTraga o arquivo pelos ícones acima (nuvem: buscar no Google Drive).');
    }
    check();
    const k=scale(sampler),tap=fromWGS(q.crs,latlng.lng,latlng.lat),screen=map.latLngToContainerPoint(latlng),
      side=map.containerPointToLatLng([screen.x+10,screen.y]),sideXY=fromWGS(q.crs,side.lng,side.lat),
      // Ímã ligado: gruda na linha que estiver a até a distância do snap das
      // outras ferramentas (15 px; 24 px no toque), em qualquer zoom. Antes o
      // limite era de 10 m no terreno, cerca de 2 px na vista geral: o dedo
      // nunca acertava. Ímã desligado: vale o ponto tocado.
      metersPerPixel=Math.hypot(sideXY[0]-tap[0],sideXY[1]-tap[1])/10,
      snapPixels=(typeof SNAP_PX==='number'?SNAP_PX:15)*(S.touch?1.6:1),
      tolerance=S.snapOn===false?0:Math.max(sampler.resolution,metersPerPixel*snapPixels),
      lines=snapLines(),
      snap=tolerance<=0?null:root.GeoMineCatchmentSnap.nearest(lines,tap,{tolerance,selected:S.sel,
        visible:(l,f)=>featureVisible(l,f),project:(p,l)=>!l.crs||l.crs===q.crs?p:proj4(l.crs,q.crs,p)}),
      p=snap?snap.point:tap,seed=sampler.locate(p);
    const ll=toWGS(q.crs,...p);pointMarker.setLatLng([ll[1],ll[0]]).setStyle({color:'#1b3560'});
    // Diz na hora se o toque grudou numa linha: o cálculo pode demorar.
    const grudou=snap?'Ponto grudado na linha “'+snap.layer.name+'” (ajuste de '+fmt(snap.distance,2)+' m).':S.snapOn===false?'Ímã (snap) desligado: usado o ponto tocado.':'Nenhuma linha a até '+fmt(tolerance,1)+' m do toque: usado o ponto tocado.';
    statusHead=grudou;status('Lendo o MDT…');
    // A mira do ímã fica um instante no ponto em que o toque grudou (no dedo não há cursor antes do toque).
    if(snap)try{mostraCursorSnap({latlng:L.latLng(ll[1],ll[0]),snapped:true,kind:'linha de fluxo'});setTimeout(()=>{try{if(S.tool!=='basin')limpaCursorSnap();}catch(_){}} ,2500);}catch(_){}
    if(!seed)throw Error('O ponto está fora do MDT.');
    const engine=root.GeoMineContinuousCatchment,memory=memoryMB(),
      native={...sampler.grid,float32:sampler.float32,unitScale:k,readWindow:sampler.readWindow,isCurrent:current},
      nativeRes=Math.min(native.cs,native.csy||native.cs)*k,
      // Raio de busca do talvegue: o dedo (14 px no terreno), ao menos 3 células
      // e, com linha vetorial, ao menos 3 m de folga entre a linha e o MDT.
      chosen=resampleFactor({nc:native.nc,nr:native.nr,res:nativeRes}),byChoice=chosen>1,workRes=nativeRes*chosen,
      // Raio de busca do talvegue, a regra da versão que funcionou (12/11): o
      // dedo (14 px no terreno), ao menos 3 células e, com linha vetorial, ao
      // menos 3 m de folga entre a linha e o MDT; no máximo 40 m.
      searchM=Math.min(40,Math.max(1.4*Math.hypot(sideXY[0]-tap[0],sideXY[1]-tap[1]),3*workRes,snap?3:0));
    let source=native,factor=1,start={col:seed.col,row:seed.row},adjust=0,result,reached=0,wholeGrid=false;
    if(byChoice){factor=chosen;source=coarsen(native,factor);
      start={col:Math.min(source.nc-1,Math.floor(seed.col/factor)),row:Math.min(source.nr-1,Math.floor(seed.row/factor))};}
    // GRADE INTEIRA, quando cabe na memória (MDT nativo ou grade do projeto):
    // direção e acumulação de fluxo D8 de todas as células, calculadas uma vez
    // e reaproveitadas nos pontos seguintes. MDT maior que isso segue pela
    // janela que cresce a montante, mais abaixo.
    if(source.nc*source.nr*18<=memory*1048576*.8)try{
      const key=gridKey(r,source),cabeca=byChoice?'Grade reamostrada de '+fmt(workRes,2)+' m · ':'',phase=v=>{check();status(cabeca+(v.phase==='read'?'Lendo as cotas da grade'+(Number.isFinite(v.readRows)?' — '+Math.floor(100*v.readRows/source.nr)+'%':''):v.phase==='outlets'?'Preparando as saídas da grade':v.phase==='accumulation'?'Calculando a acumulação de fluxo D8':v.phase==='contour'?'Traçando o contorno':v.phase==='upstream'?'Delimitando a montante':'Calculando a direção de fluxo D8')+'…'+
        (v.cells?'\n'+fmt(v.cells,0)+' células · '+fmt(v.cells*source.cs*(source.csy||source.cs)*k*k/10000,4)+' ha':''));};
      if(!routed||routed.key!==key||routed.d!==d||routed.z!==(d._full?.z||d.z)){
        routed=null;status(cabeca+'Calculando a direção de fluxo D8…');
        const routing=await engine.routeGrid(source,{seed:start,signal:q.controller.signal,maxMemoryMB:Math.max(memory,160),onProgress:phase});check();
        routed={key,d,z:d._full?.z||d.z,routing};
      }
      result=await engine.analyzeRouted(source,routed.routing,start,{searchCells:Math.ceil(searchM/workRes),signal:q.controller.signal,decodedCacheMB:12,tileSize:128,onProgress:phase});check();
      // O marcador fica no ponto marcado; a célula usada vai para o texto e os atributos.
      adjust=result.moved?metersBetween(q.crs,p,sampler.toWork(result.outlet),result.snapDistance):0;wholeGrid=true;
    }catch(e){
      // Faltou memória para a grade inteira: segue pela janela a montante.
      if(e.code!=='memory'&&!(e instanceof RangeError))throw e;
      check();routed=null;result=null;
    }
    const guia=wholeGrid?null:await guideFor(r,sampler,native,q.controller.signal,current,()=>status('Preparando a conferência das depressões a montante…'));
    check();
    if(!wholeGrid)for(;;){
      const res=Math.min(source.cs,source.csy||source.cs)*k;
      status(factor>1?'Bacia grande: calculando em grade de '+fmt(res,2)+' m…':'Ajustando o exutório ao talvegue do MDT…');
      // O exutório é procurado em cada grade: a média das cotas pode deslocar o talvegue.
      const outlet=await engine.locateOutlet(source,start,{searchCells:Math.max(factor>1?2:1,Math.ceil(searchM/res)),signal:q.controller.signal,maxMemoryMB:memory});check();
      if(factor===1||byChoice&&factor===chosen)adjust=outlet.moved?metersBetween(q.crs,p,
        sampler.toWork([source.xll+(outlet.col+.5)*source.cs,source.yll+(source.nr-outlet.row-.5)*(source.csy||source.cs)]),outlet.distance):0;
      try{
        result=await engine.analyze(source,{
          seed:{col:outlet.col,row:outlet.row},signal:q.controller.signal,maxMemoryMB:memory,decodedCacheMB:12,tileSize:128,initialRadiusM:reached||undefined,guide:guia,
          onProgress:v=>{check();if(v.window)reached=Math.max(reached,(v.window[2]-v.window[0])*source.cs*k/2);
            status((factor>1?'Grade de '+fmt(res,2)+' m · ':'')+(v.phase==='guide'?'Há área a montante ligada por depressão (cava): ampliando a janela de análise':v.phase==='contour'?'Traçando o contorno':v.phase==='read'?'Lendo cotas nativas':v.phase==='expand'?'Ampliando a busca a montante':v.phase==='routing'?'Conectando o escoamento sem alterar cotas':'Delimitando a montante')+'…'+(v.cells?'\n'+fmt(v.cells,0)+' células · '+fmt((v.areaM2||v.cells*source.cs*(source.csy||source.cs)*k*k)/10000,4)+' ha':''));}
        });check();
        /* A grade-guia mostra mais área chegando a este ponto do que coube na
           janela nativa (cava a montante cortada pela janela). Como quando a
           bacia não cabe na memória, a saída é a grade agregada — só com o
           aceite da pessoa. Recusando, fica a bacia nativa, com o aviso. */
        const g=result.guide,next=FACTORS[FACTORS.indexOf(factor)+1];
        if(g?.unverified&&g.areaM2>result.areaM2*1.15&&!byChoice&&next&&Math.ceil(native.nc/next)>=64&&
          (factor>1||confirm('A bacia deste ponto parece maior do que coube na análise.\n\n'+
            'Na grade de visualização do MDT ('+fmt(Math.max(g.resolution.x,g.resolution.y),2)+' m) chegam a este ponto cerca de '+fmt(g.areaM2/10000,2)+' ha; nas cotas nativas ('+fmt(nativeRes,2)+' m) saíram '+fmt(result.areaM2/10000,2)+' ha. '+
            'Há área a montante que só chega aqui passando por uma depressão (cava), e a janela necessária não cabe na memória deste aparelho na resolução nativa.\n\n'+
            'OK: calcular a bacia inteira numa grade com média das cotas (a partir de '+fmt(nativeRes*next,2)+' m). O resultado NÃO é o do TIFF nativo e sai identificado assim.\n'+
            'Cancelar: ficar com a bacia de '+fmt(result.areaM2/10000,2)+' ha das cotas nativas, com o aviso de que pode estar incompleta.'))){
          check();factor=next;source=coarsen(native,factor);result=null;
          start={col:Math.min(source.nc-1,Math.floor(seed.col/factor)),row:Math.min(source.nr-1,Math.floor(seed.row/factor))};continue;
        }
        check();break;
      }catch(e){
        // Não coube na memória nesta resolução: repete numa grade com o dobro da célula.
        const next=FACTORS[FACTORS.indexOf(factor)+1];
        if(e.code!=='memory'&&!(e instanceof RangeError)||!next||Math.ceil(native.nc/next)<64)throw e;
        check();
        if(byChoice)throw Error('Esta bacia não cabe na memória deste aparelho com a célula de '+fmt(workRes,2)+' m. Escolha uma célula maior na reamostragem e marque o ponto de novo.');
        // O resultado tem de sair do TIFF nativo. Uma grade com média de cotas
        // só é usada se a pessoa aceitar, sabendo que não é a resolução nativa.
        if(factor===1&&!confirm('Esta bacia não cabe na memória deste aparelho na resolução nativa do MDT ('+fmt(nativeRes,2)+' m).\n\n'+
          'OK: calcular numa grade com média das cotas (a partir de '+fmt(nativeRes*next,2)+' m). O resultado NÃO é o do TIFF nativo e sai identificado assim.\n'+
          'Cancelar: não calcular. Para a resolução nativa, use um computador.'))
          throw Error('Bacia grande demais para a memória deste aparelho na resolução nativa ('+fmt(nativeRes,2)+' m). Nada foi calculado. Use um computador para esta bacia.');
        check();factor=next;source=coarsen(native,factor);
        start={col:Math.min(source.nc-1,Math.floor(seed.col/factor)),row:Math.min(source.nr-1,Math.floor(seed.row/factor))};
      }
    }
    const geom=[];let vertices=0;
    for(const ring of result.rings){const out=[];for(const xy of ring){out.push(sampler.toWork(xy));if(++vertices%4096===0){await new Promise(r=>setTimeout(r,0));check();}}geom.push(out);}
    /* O que a grade-guia fez, dito à pessoa só quando muda alguma coisa:
       a bacia cresceu (cava a montante incluída), pode estar incompleta (a
       janela pedida não coube) ou a grade grossa mostra mais área que as cotas
       nativas não confirmam. */
    const g=result.guide,gRes=g?fmt(Math.max(g.resolution.x,g.resolution.y),2):'',cotas=factor===1?'nativas':'desta grade',
      gCell=g?g.resolution.x*g.resolution.y:0,
      conferencia=!g?['','']:
        g.unverified&&g.areaM2>result.areaM2*1.15?['INCOMPLETA? grade de '+gRes+' m indica ≈'+fmt(g.areaM2/10000,2)+' ha',
          '\nATENÇÃO: a bacia pode estar INCOMPLETA. Na grade de visualização do MDT ('+gRes+' m) chegam a este ponto cerca de '+fmt(g.areaM2/10000,2)+' ha: há área a montante ligada por depressão (cava) que não coube na janela de análise deste aparelho. Para a bacia inteira, ligue “Reamostrar o MDT para o cálculo”.']:
        g.gainedM2>0?['janela ampliada pela grade de '+gRes+' m: +'+fmt(g.gainedM2/10000,4)+' ha',
          '\nIncluída a área a montante que chega por depressão (cava): '+fmt(g.gainedM2/10000,4)+' ha. A janela de análise foi ampliada com a grade de visualização do MDT ('+gRes+' m) e o cálculo refeito nas cotas '+cotas+'.']:
        !g.unverified&&g.areaM2>result.areaM2*1.3&&result.areaM2>=100*gCell?['grade de '+gRes+' m indica ≈'+fmt(g.areaM2/10000,2)+' ha; cotas '+cotas+' não confirmam',
          '\nNa grade de visualização do MDT ('+gRes+' m) parece chegar mais área a este ponto (≈'+fmt(g.areaM2/10000,2)+' ha). Conferido nas cotas '+cotas+': o restante não drena para cá. Linhas de fluxo geradas em grade mais grossa podem mostrar esse caminho; para a bacia que acompanha essa grade, ligue “Reamostrar o MDT para o cálculo”.']:['',''];
    const outlet=sampler.toWork(result.outlet),partial=result.touchesEdge||result.touchesNoData,
      props={AREA_M2:result.areaM2,AREA_HA:result.areaM2/10000,CELULAS:result.cells,
        E_TOQUE:tap[0],N_TOQUE:tap[1],AJUSTE_M:snap?.distance||0,LINHA:snap?.layer.name||'',E_PONTO:p[0],N_PONTO:p[1],AJUSTE_MDT:adjust,E_CELULA:outlet[0],N_CELULA:outlet[1],COTA_M:result.seedZ,
        RES_X_M:result.resolution.x,RES_Y_M:result.resolution.y,RES_MDT_M:nativeRes,MDT:r.name,
        ACUM_CEL:result.cellsAtOutlet??result.cells,
        METODO:(wholeGrid?'D8 — direção e acumulação de fluxo da grade inteira':'D8 — fluxo contínuo em janela a montante')+' · '+(byChoice?'REAMOSTRADO por escolha: grade de '+fmt(workRes,2)+' m ('+factor+'× a célula nativa, média das cotas)':factor>1?'NÃO NATIVO: grade agregada '+factor+'× (média das cotas)':'cotas do TIFF nativo'),LIMITE_DADOS:partial?'Sim':'Não',
        ...(conferencia[0]?{CONFERENCIA:conferencia[0].slice(0,100)}:{})},
      fields=Object.entries(props).map(([name,value])=>({name,type:typeof value==='number'?'N':'C',length:typeof value==='number'?20:100,decimal:['CELULAS','ACUM_CEL'].includes(name)?0:6}));
    check();
    const destino=destinoNaArvore(),activeBefore=S.activeId,
      exutorio=registerOutlet(q.crs,p,{areaM2:result.areaM2,cells:props.ACUM_CEL,z:result.seedZ,adjust},'R:'+r.id);
    const layer=root.GeoMineCatchmentDestination.add({treeDestination:destino,sourceLayer:'R:'+r.id,name:'Área contribuinte — '+fmt(props.AREA_HA,4)+' ha',gtype:'polygon',crs:q.crs,
      features:[{geom,multi:true,props}],fields,color:'#328ad6'});
    if(layer&&!root.GeoMineCatchmentDestination.undo(layer)){layer.weight=2;if(layer.sym){layer.sym.weight=2;layer.sym.fillOpacity=.14;}drawLayer(layer);}
    if(layer){linkOutlet(layer,exutorio);undoPush({t:'catchmentresult',L:layer,appended:root.GeoMineCatchmentDestination.undo(layer),project:S.projectId,active:activeBefore,outlet:exutorio});}else unregisterOutlet(exutorio);
    refreshUI();
    const text='Área contribuinte: '+fmt(props.AREA_HA,4)+' ha\n'+fmt(props.AREA_M2,4)+' m² · '+fmt(props.CELULAS,0)+' células'+
      (partial?'\nA área toca a borda ou células sem dados do MDT; pode haver contribuição fora dos dados disponíveis.':'')+
      (snap?'\nPonto na linha: '+snap.layer.name+' · ajuste '+fmt(snap.distance,2)+' m':
        S.snapOn===false?'\nÍmã (snap) desligado: usado o ponto tocado.':'\nNenhuma linha a até '+fmt(tolerance,1)+' m do toque: usado o ponto tocado.')+
      (factor===1?'\nCalculado nas cotas do TIFF nativo: '+fmt(nativeRes,2)+' m.':'')+
      (wholeGrid?'\nDireção e acumulação de fluxo D8 de toda a grade. Acumulação no exutório: '+fmt(result.cellsAtOutlet,0)+' células.':'')+
      (adjust?'\nBacia calculada a partir da célula de escoamento ao lado do ponto (a '+fmt(adjust,2)+' m; grade de '+fmt(result.resolution.x,2)+' m).':'\nBacia calculada a partir da célula do ponto marcado.')+
      farNote(adjust,result.resolution.x)+(exutorio?'\n'+exutorio.nome+' registrado na camada “Exutórios”.':'')+
      conferencia[1]+
      (byChoice?'\nReamostrado por escolha sua: grade de '+fmt(result.resolution.x,2)+' m (média das cotas do TIFF de '+fmt(nativeRes,2)+' m).':'')+
      (factor>1&&!byChoice?'\nATENÇÃO: NÃO é o resultado do TIFF nativo. Por escolha sua, foi calculado em grade de '+fmt(result.resolution.x,2)+' m com média das cotas (TIFF de '+fmt(nativeRes,2)+' m), porque a bacia não coube na memória deste aparelho.':'')+
'';
    statusHead='';status(text);cmdLog(text.replaceAll('\n',' · '),'ok');concluido=true;
  }catch(e){statusHead='';if(q.project===S.projectId&&q.generation===gen()){status(e.name==='AbortError'?'Consulta cancelada.':e.message);offerPointReconnect(e,latlng);if(e.name!=='AbortError')cmdLog('Área contribuinte: '+e.message,'warn');}}
  finally{statusHead='';clearInterval(timer);sampler?.close();if(job===q){job=null;markerOffSoon(concluido?MARKER_AFTER_RESULT:MARKER_AFTER_FAILURE);}controls();describe();}
}
/* Ctrl+Z logo depois de gerar: sai a camada da área contribuinte recém-criada
   (e o marcador do exutório dela), sem tocar em ações anteriores. */
function undo(a){
  S.undo.pop();
  const L=a.L;
  if(a.project!==S.projectId||!S.layers.includes(L)){toast('Desfazer: a área contribuinte já não está no projeto.');return false;}
  if(S.selFeat&&(S.selFeat.layer===L||S.selFeat.layerId===L.id)){S.selFeat=null;try{clearVertices();highlightSel();}catch(_){}}
  if((S.msel?.items||[]).some(i=>i.layerId===L.id))try{mselClear(true);}catch(_){}
  if(a.appended){
    const removed=new Set(a.appended);L.features=L.features.filter(f=>!removed.has(f));
    unregisterOutlet(a.outlet);drawLayer(L);S.activeId=L.id;markerClear();
    refreshUI();zApply();toast('Desfeito: área contribuinte removida');return true;
  }
  if(L.llayer)try{map.removeLayer(L.llayer);}catch(_){}
  S.layers=S.layers.filter(x=>x!==L);S.stack=(S.stack||[]).filter(k=>k!=='L:'+L.id);
  unregisterOutlet(a.outlet);
  if(S.activeId===L.id||!S.layers.some(x=>x.id===S.activeId))S.activeId=S.layers.some(x=>x.id===a.active)?a.active:S.layers[0]?.id??null;
  if(!job){markerClear();status('Área contribuinte desfeita. Toque em Marcar ponto para gerar outra.');}
  refreshUI();zApply();toast('Desfeito: camada “'+L.name+'” removida');return true;
}
$('pointCatchmentRaster').onchange=()=>{cancel();describe();controls();};
$('pointCatchmentMark').onclick=arm;
$('pointCatchmentResample').onchange=()=>{resample.on=$('pointCatchmentResample').checked;
  if(resampleNative)resample.cell=resampleNative.res*Number($('pointCatchmentCell').value||1)||resample.cell;
  resampleSave();$('pointCatchmentResampleBox').style.display=resample.on?'block':'none';};
$('pointCatchmentCell').onchange=()=>{if(resampleNative){resample.cell=resampleNative.res*Number($('pointCatchmentCell').value);resampleSave();}};
// Abre a janela que localiza os TIFFs originais; ao voltar, o painel confere de novo.
/* Trazer o .tif original do MDT. Três caminhos, o mesmo fim: o arquivo passa
   pela conferência e fica vinculado, e o painel volta pronto para marcar. */
async function locate(how){
  cancel();const r=selected();if(!r)return;
  const antes=CMD.linhas.length,drive=root.GeoMineDriveOriginals;let ok=false;
  try{
    if(how==='local'){
      status('Escolha o arquivo .tif original de “'+r.name+'”.');
      ok=typeof rasEscolherNativoAgora==='function'&&await rasEscolherNativoAgora(r);
    }else{
      if(!drive?.available())throw Error('O Google Drive não está disponível nesta sessão. Use o ícone do aparelho (tablet).');
      status(how==='drive'?'Procurando “'+r.name+'” no Google Drive…':'Escolha o arquivo .tif no Google Drive.');
      const result=how==='drive'?await drive.restore({item:r,kind:'raster',interactive:true}):await drive.choose(r,'raster');
      ok=result.linked>0;
      const row=result.rows?.[0];
      if(!ok&&row?.status==='not-found')status('Não encontrei no Google Drive um arquivo com o nome e o tamanho gravados no projeto. Toque no ícone da pasta e indique o arquivo.');
      if(!ok&&row?.status==='ambiguous')status('Há '+row.count+' arquivos com esse nome no Google Drive. Toque no ícone da pasta e indique o certo.');
      if(!ok&&row?.status==='no-name')status('O projeto não gravou o nome do arquivo original deste MDT. Toque no ícone da pasta e indique o arquivo.');
    }
  }catch(e){if(e.name!=='AbortError')status(e.message);}
  finally{
    // O motivo de uma recusa aparece só num aviso rápido: repete aqui, onde fica.
    const motivo=CMD.linhas.slice(antes).reverse().find(l=>/não confere|difere|não foi vinculado|não é o arquivo|não é o original|não tem o tamanho|interrompida|alterada desde|não passou|não há espaço|incompleto/i.test(l.msg))?.msg;
    if(ok)status('MDT original vinculado. Toque em Marcar ponto.');
    else if(motivo)status('O arquivo não foi vinculado.\n'+motivo);
    // No iPad a leitura do arquivo fecha os painéis para mostrar o mapa:
    // reabre este, já com o MDT vinculado, para a pessoa marcar o ponto.
    if(!panel.getClientRects().length&&selected()===r){const text=$('pointCatchmentResult').textContent;open();status(text);}
    describe();controls();
  }
}
$('pointCatchmentDrive').onclick=()=>locate('drive');
$('pointCatchmentDrivePick').onclick=()=>locate('pick');
$('pointCatchmentLocal').onclick=()=>locate('local');
$('pointCatchmentRain').onclick=()=>{cancel();ribbonOpen($('secHidroMancha'),anchor||$('pointCatchmentRain'),'Chuva e inundação');};
const category=CATS.find(c=>c.id==='hidrologia');
for(const group of category?.grupos||[])for(const item of group.it||[]){
  if(item.ic==='bacia-hidrografica'){item.nome='Área Contribuinte';item.desc='Toque no exutório, na linha de fluxo ou no MDT · área que drena até o ponto';item.act=open;}
}
$('btnBasin').onclick=()=>{refresh();arm();};
/* Painel fechado no × ou trocado por outro comando: o marcador sai na hora. */
(function watchPanel(){
  const start=()=>{const pop=document.getElementById('ribbonPop');
    if(!pop||typeof MutationObserver!=='function')return;
    new MutationObserver(()=>{if(!pop.contains(panel))markerClear();}).observe(pop,{childList:true});};
  if(document.getElementById('ribbonPop'))start();else document.addEventListener('DOMContentLoaded',start,{once:true});
})();
root.GeoMinePointCatchment={open,refresh,arm,click,cancel,snapPreview,undo,recordOutlet,projectChanged:()=>{cancel();markerClear();context=null;routed=null;routedD8=null;}};
})(window);
