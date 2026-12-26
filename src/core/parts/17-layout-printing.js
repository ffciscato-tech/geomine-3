/* ============================================================================
   LAYOUT (SVG) — grade UTM, escala, norte, título
   ========================================================================== */
const PAPER={a4l:[297,210],a4p:[210,297],a3l:[420,297],a3p:[297,420]};

/* ---------- Signika embutida (para o SVG/PNG exportado manter a fonte) ---------- */
async function signikaCSS(){
  if(S._signikaCSS!==undefined) return S._signikaCSS;
  try{
    const css=await (await fetch('https://fonts.googleapis.com/css2?family=Signika:wght@400;600;700&display=swap')).text();
    // pegar apenas as faces "latin" (uma por peso)
    const faces=[...css.matchAll(/\/\* latin \*\/\s*(@font-face\s*{[^}]*})/g)].map(m=>m[1]);
    const out=[];
    for(const face of faces){
      const u=face.match(/url\((https:[^)]+\.woff2)\)/); if(!u) continue;
      const buf=await (await fetch(u[1])).arrayBuffer();
      const b=new Uint8Array(buf); let bin='';
      for(let i=0;i<b.length;i+=1024) bin+=String.fromCharCode(...b.subarray(i,i+1024));
      out.push(face.replace(u[1],'data:font/woff2;base64,'+btoa(bin)));
    }
    S._signikaCSS=out.join('\n');
  }catch(e){ console.warn('Signika indisponível p/ export:',e.message); S._signikaCSS=''; }
  return S._signikaCSS;
}

/* ---------- Captura do basemap (tiles Web Mercator) para o layout ----------
   Recebe extensão no CRS de trabalho; devolve {dataURL,bounds:[W,S,E,N] no CRS de trabalho}. */
const TILE_URLS={
  'Satélite (Google)': z=>`https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z=${z}`,
  'Híbrido (Google)':  z=>`https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z=${z}`,
  'Satélite (Esri)':   z=>`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/{y}/{x}`,
  'Ruas (OSM)':        z=>`https://a.tile.openstreetmap.org/${z}/{x}/{y}.png`,
  'Topográfico (OpenTopo)': z=>`https://a.tile.opentopomap.org/${z}/{x}/{y}.png`,
};
function lonlat2tile(lon,lat,z){ const n=Math.pow(2,z);
  const x=(lon+180)/360*n;
  const y=(1-Math.log(Math.tan(lat*Math.PI/180)+1/Math.cos(lat*Math.PI/180))/Math.PI)/2*n;
  return [x,y]; }
function tile2lonlat(x,y,z){ const n=Math.pow(2,z);
  const lon=x/n*360-180;
  const lat=Math.atan(Math.sinh(Math.PI*(1-2*y/n)))*180/Math.PI;
  return [lon,lat]; }
/* opcoes.tolerante: tiles que não carregaram deixam um trecho cinza e um
   aviso — a folha é desenhada assim mesmo. Antes, um único tile perdido
   derrubava o redesenho inteiro: a folha não atualizava, a escala não era
   aplicada e o Copiar falhava.
   opcoes.soGuardada: devolve só a captura já guardada para esta mesma
   extensão e resolução (sem ir à rede), ou null. */
async function captureBasemap(x0,y0,x1,y1,crs,targetPx,base=layoutBasemap(),opcoes={}){
  // A escolha da prancha nunca altera S._base, usado pelo Mapa 2D.
  const urlFn=TILE_URLS[base]; if(!urlFn) return null; // 'Sem fundo'
  // cache: evita rebaixar tiles a cada ajuste de legenda/símbolo com a mesma extensão
  const ck=[base,crs,x0.toFixed(1),y0.toFixed(1),x1.toFixed(1),y1.toFixed(1),Math.round(targetPx/64)].join('|');
  if(S._capCache && S._capCache.k===ck) return S._capCache.v;
  if(opcoes.soGuardada) return null;
  // extensão em WGS84 (amostrando os 4 cantos p/ cobrir distorção)
  const corners=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]].map(p=>toWGS(crs,p[0],p[1]));
  const lons=corners.map(c=>c[0]), lats=corners.map(c=>c[1]);
  const W=Math.min(...lons), E=Math.max(...lons), Sl=Math.min(...lats), N=Math.max(...lats);
  // ---- escolha do zoom ----
  // 1) zoom "ideal" pela resolução pedida (targetPx px de largura)
  let zIdeal=3;
  for(; zIdeal<20; zIdeal++){ const [tx0]=lonlat2tile(W,N,zIdeal), [tx1]=lonlat2tile(E,N,zIdeal);
    if((tx1-tx0)*256>=targetPx) break; }
  zIdeal=Math.min(zIdeal,19);
  // 2) desce o zoom até caber no orçamento de tiles — não desiste da captura.
  //    (antes: abortava se passasse de 120 tiles, o que acontecia sempre no A4,
  //     porque a folha retrato é alta e a área coberta fica grande)
  const MAXTILES=400;
  let z=zIdeal, tX0,tY0,tX1,tY1,nX,nY;
  for(; z>=2; z--){
    const [a0,b0]=lonlat2tile(W,N,z), [a1,b1]=lonlat2tile(E,Sl,z);
    tX0=Math.floor(a0); tY0=Math.floor(b0); tX1=Math.floor(a1); tY1=Math.floor(b1);
    nX=tX1-tX0+1; nY=tY1-tY0+1;
    if(nX*nY<=MAXTILES) break;
  }
  if(!(nX*nY<=MAXTILES))throw new Error('Área grande demais para o mapa-base do Layout.');
  if(z<zIdeal-1) toast(`Fundo de satélite em zoom ${z} (área extensa) — resolução menor`);
  const cv=document.createElement('canvas'); cv.width=nX*256; cv.height=nY*256;
  const ctx=cv.getContext('2d'); ctx.fillStyle='#e8e8e8'; ctx.fillRect(0,0,cv.width,cv.height);
  const tiles=[];
  for(let tx=tX0;tx<=tX1;tx++)for(let ty=tY0;ty<=tY1;ty++)tiles.push({tx,ty});
  const deadline=Date.now()+25000;let cursor=0,failed=0;
  const loadTile=({tx,ty})=>new Promise(resolve=>{
    if(opcoes.isCurrent&&!opcoes.isCurrent()){resolve(false);return;}
    const paint=im=>{try{ctx.drawImage(im,(tx-tX0)*256,(ty-tY0)*256);resolve(true);}catch(e){resolve(false);}};
    // Aproveita tiles já carregados no 2D, somente do mesmo provedor/zoom.
    const cached=typeof baseLayers!=='undefined'?baseLayers[base]?._tiles?.[tx+':'+ty+':'+z]?.el:null;
    if(cached?.complete&&cached.naturalWidth){paint(cached);return;}
    const remaining=Math.min(10000,deadline-Date.now());if(remaining<=0){resolve(false);return;}
    const im=new Image();im.crossOrigin='anonymous';let done=false;
    const finish=ok=>{if(done)return;done=true;clearTimeout(timer);im.onload=im.onerror=null;if(ok)paint(im);else resolve(false);};
    const timer=setTimeout(()=>finish(false),remaining);
    im.onload=()=>finish(true);im.onerror=()=>finish(false);
    im.src=urlFn(z).replace('{x}',tx).replace('{y}',ty);
  });
  if(!opcoes.background)showLoad(`Capturando ${base} (${tiles.length} tiles, z${z})…`);
  try{
    /* Rede de celular e provedor de tiles falham de vez em quando: cada tile
       tem mais duas tentativas, com uma pausa curta, antes de contar como perdido. */
    const comNovasTentativas=async tile=>{
      for(let tentativa=0;tentativa<3;tentativa++){
        if(await loadTile(tile))return true;
        if(Date.now()>=deadline||(opcoes.isCurrent&&!opcoes.isCurrent()))return false;
        await new Promise(r=>setTimeout(r,250*(tentativa+1)));
      }
      return false;
    };
    await Promise.all(Array.from({length:Math.min(8,tiles.length)},async()=>{
      while(cursor<tiles.length){const tile=tiles[cursor++];if(!await comNovasTentativas(tile))failed++;}
    }));
  }finally{if(!opcoes.background)hideLoad();}
  if(opcoes.isCurrent&&!opcoes.isCurrent())throw Object.assign(Error('Fundo substituído por uma nova vista.'),{name:'AbortError'});
  const aviso=failed?`${base}: ${failed} de ${tiles.length} tiles não carregaram. Tente novamente ou escolha outro fundo na barra do Layout.`:'';
  if(failed&&(!opcoes.tolerante||failed===tiles.length))throw new Error(aviso);
  // recortar exatamente para a extensão WGS pedida
  const [px0,py0]=lonlat2tile(W,N,z), [px1,py1]=lonlat2tile(E,Sl,z);
  const cx=(px0-tX0)*256, cy=(py0-tY0)*256, cw=(px1-px0)*256, ch=(py1-py0)*256;
  const out=document.createElement('canvas'); out.width=Math.max(1,Math.round(cw)); out.height=Math.max(1,Math.round(ch));
  out.getContext('2d').drawImage(cv,cx,cy,cw,ch,0,0,out.width,out.height);
  let dataURL;
  try{ dataURL=out.toDataURL('image/jpeg',0.85); }
  catch(e){throw new Error('O provedor bloqueou a captura do fundo. Escolha Esri ou OSM na barra do Layout.');}
  // bounds em WGS -> CRS de trabalho (usa retângulo; aproximação adequada em escala de planta)
  const sw=fromWGS(crs,W,Sl), ne=fromWGS(crs,E,N);
  const outObj={dataURL, b:[sw[0],sw[1],ne[0],ne[1]]};
  if(failed){outObj.aviso=aviso;return outObj;}   // captura incompleta não vai para o cache: o próximo redesenho tenta de novo
  S._capCache={k:ck, v:outObj};
  return outObj;
}
/* Mapa-base próprio da prancha, independente do Mapa 2D. */
function layoutBasemap(){
  const input=document.getElementById('loBasemap');
  let name=input?.value;
  if(!name)name=S._base||'Satélite (Google)';
  return name==='Sem fundo'||TILE_URLS[name]?name:'Satélite (Google)';
}
const LAYOUT_BAR_MODELS={alternating:'Barra alternada',double:'Barra dupla',solid:'Barra contínua',ruler:'Régua graduada',none:'Ocultar'};
const LAYOUT_NORTH_MODELS={arrow:'Seta norte',four:'Rosa de 4 pontas',eight:'Rosa de 8 pontas',none:'Ocultar'};
const LAYOUT_CORNER_NAMES={tl:'Superior esquerdo',tc:'Superior central',tr:'Superior direito',bl:'Inferior esquerdo',bc:'Inferior central',br:'Inferior direito'};

function layoutSymbolConfig(raw){
  const choice=(options,value,fallback)=>Object.prototype.hasOwnProperty.call(options,value)?value:fallback;
  const height=Number(raw?.thickness);
  return {
    ...(raw?.hideLegendScaleNorth===true?{hideLegendScaleNorth:true}:{}),
    bar:choice(LAYOUT_BAR_MODELS,raw?.bar,'alternating'),
    barPos:choice(LAYOUT_CORNER_NAMES,raw?.barPos,'bl'),
    thickness:Number.isFinite(height)&&height>0?Math.round(Math.min(8,Math.max(.5,height))*100)/100:3,
    north:choice(LAYOUT_NORTH_MODELS,raw?.north,'arrow'),
    northPos:choice(LAYOUT_CORNER_NAMES,raw?.northPos,'tr')
  };
}
function layoutSymbolsPlate(){
  return S.loMode==='a4'?(S.plates||[]).find(pl=>pl.id===S.plateId):null;
}
function layoutCurrentSymbols(){
  const plate=layoutSymbolsPlate();
  return layoutSymbolConfig(plate?plate.mapSymbols:S.layoutMapSymbols);
}
function setLayoutMapSymbol(key,value){
  const settings=layoutSymbolConfig({...layoutCurrentSymbols(),[key]:value});
  const plate=layoutSymbolsPlate();
  if(plate)plate.mapSymbols=settings;else S.layoutMapSymbols=settings;
  loBlobInvalida();
  if(S.loFrozen)void layoutPresentationChange();
  else{
    layoutViewControlsSync();
    window.GeoMineLayoutLive?.change();
  }
  window.GeoMineSessionAutosave?.markDirty?.('layout');
}
function layoutSymbolControls(panel){
  const value=layoutCurrentSymbols(),options=(entries,chosen)=>Object.entries(entries).map(([key,label])=>
    '<option value="'+key+'"'+(key===chosen?' selected':'')+'>'+label+'</option>').join('');
  const select=(key,entries,label,accessible)=>'<label>'+label+'<select data-map-symbol="'+key+'" aria-label="'+accessible+'">'+options(entries,value[key])+'</select></label>';
  const host=document.createElement('div');
  host.className='lo-symbol-controls';
  host.innerHTML='<fieldset><legend>Escala gráfica</legend><div class="lo-symbol-fields">'+
    select('bar',LAYOUT_BAR_MODELS,'Modelo','Modelo da escala gráfica')+
    select('barPos',LAYOUT_CORNER_NAMES,'Posição','Posição da escala gráfica')+'</div>'+
    '<div class="lo-symbol-thickness"><label>Espessura (mm)<input type="range" data-map-symbol="thickness" min="0.5" max="8" step="0.01" value="'+value.thickness+'"></label>'+
    '<input type="number" inputmode="decimal" min="0.5" max="8" step="0.01" aria-label="Espessura da escala gráfica em milímetros" value="'+value.thickness+'"></div></fieldset>'+
    '<fieldset><legend>Rosa dos ventos</legend><div class="lo-symbol-fields">'+
    select('north',LAYOUT_NORTH_MODELS,'Modelo','Modelo da rosa dos ventos')+
    select('northPos',LAYOUT_CORNER_NAMES,'Posição','Posição da rosa dos ventos')+'</div></fieldset>';
  panel.append(host);
  const get=key=>host.querySelector('[data-map-symbol="'+key+'"]');
  const slider=get('thickness'),number=host.querySelector('input[type=number]');
  const position=get('northPos'),legendCorner=new Option('Canto superior direito da legenda','legend');
  legendCorner.disabled=true;
  position.add(legendCorner,0);
  const barPosition=get('barPos'),footer=new Option('Rodapé da legenda','legend');
  footer.disabled=true;barPosition.add(footer,0);
  let owner;
  function sync(committed=false){
    const settings=layoutCurrentSymbols();
    const currentOwner=layoutSymbolsPlate()||S.projectId;
    for(const input of host.querySelectorAll('[data-map-symbol]'))input.value=settings[input.dataset.mapSymbol];
    if(committed||owner!==currentOwner||document.activeElement!==number)number.value=settings.thickness;
    owner=currentOwner;
    slider.disabled=number.disabled=settings.bar==='none';
    const inLegend=!!document.querySelector('#sheetWrap [data-layout-role="scale-bar"][data-anchor="legend"]');
    footer.hidden=!inLegend;
    if(inLegend)barPosition.value='legend';
    barPosition.disabled=inLegend||settings.bar==='none'||settings.hideLegendScaleNorth;
    const anchored=!!document.querySelector('#sheetWrap [data-layout-role="compass"][data-anchor="legend"]');
    legendCorner.hidden=!anchored;
    if(anchored)position.value='legend';
    position.disabled=anchored||settings.north==='none'||settings.hideLegendScaleNorth===true;
  }
  function change(key,v){
    setLayoutMapSymbol(key,v);
    sync(true);
  }
  for(const input of host.querySelectorAll('select'))input.onchange=()=>change(input.dataset.mapSymbol,input.value);
  slider.oninput=()=>change('thickness',slider.valueAsNumber);
  number.onchange=()=>{if(Number.isFinite(number.valueAsNumber)&&number.valueAsNumber>0)change('thickness',number.valueAsNumber);else sync(true);};
  number.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();number.blur();}};
  host.syncMapSymbols=sync;
  sync();
}

/* Posições em milímetros do papel, dentro da moldura, com espaço para a legenda e o outro símbolo. */
const LAYOUT_SYMBOL_GAP=2,LAYOUT_SYMBOL_MARGIN=3;
function layoutPlaceMapSymbol(frame,w,h,position,occupied){
  const gap=LAYOUT_SYMBOL_GAP,margin=LAYOUT_SYMBOL_MARGIN;
  const left=frame.x+margin,top=frame.y+margin;
  const right=Math.max(left,frame.x+frame.w-margin-w),bottom=Math.max(top,frame.y+frame.h-margin-h);
  const side=position[1],x0=side==='l'?left:side==='r'?right:(left+right)/2;
  const y0=position[0]==='t'?top:bottom;
  const xs=[x0],ys=[y0];
  for(const r of occupied){xs.push(r.x-w-gap,r.x+r.w+gap);ys.push(r.y-h-gap,r.y+r.h+gap);}
  let best=null,score=Infinity,overlap=Infinity;
  for(const sx of xs)for(const sy of ys){
    const x=Math.max(left,Math.min(right,sx)),y=Math.max(top,Math.min(bottom,sy));
    let area=0;
    for(const r of occupied)area+=Math.max(0,Math.min(x+w,r.x+r.w+gap)-Math.max(x,r.x-gap))*
      Math.max(0,Math.min(y+h,r.y+r.h+gap)-Math.max(y,r.y-gap));
    const distance=(x-x0)**2+(y-y0)**2;
    if(area<overlap-1e-8||Math.abs(area-overlap)<1e-8&&distance<score){best={x,y,w,h};overlap=area;score=distance;}
  }
  best.overlap=overlap;
  occupied.push(best);
  return best;
}
function layoutScaleMarks(model,x,y,segment,n,h){
  const f=v=>v.toFixed(3);
  const rect=(a,b,width,height,color,edge)=>'<rect x="'+f(a)+'" y="'+f(b)+'" width="'+f(width)+'" height="'+f(height)+'" fill="'+color+'"'+(edge?' stroke="#111" stroke-width="0.25"':'')+'/>';
  const line=(a,b,c,d,color,width)=>'<line x1="'+f(a)+'" y1="'+f(b)+'" x2="'+f(c)+'" y2="'+f(d)+'" stroke="'+color+'" stroke-width="'+f(width)+'"/>';
  const length=n*segment;
  let svg='';
  if(model==='ruler'){
    const stroke=Math.max(.15,h*.2);
    svg+=line(x,y+h-stroke/2,x+length,y+h-stroke/2,'#111',stroke);
    for(let i=0;i<=n;i++){
      const a=x+i*segment;
      svg+=line(a,y,a,y+h,'#111',stroke);
      if(i<n)svg+=line(a+segment/2,y+h*.55,a+segment/2,y+h,'#111',stroke*.75);
    }
  }else if(model==='solid'){
    svg+=rect(x,y,length,h,'#111',true);
    for(let i=1;i<n;i++)svg+=line(x+i*segment,y,x+i*segment,y+h,'#fff',.32);
  }else{
    const double=model==='double';
    for(let i=0;i<n;i++){
      const a=x+i*segment,dark=i%2===0;
      svg+=rect(a,y,segment,double?h/2:h,dark?'#111':'#fff',true);
      if(double)svg+=rect(a,y+h/2,segment,h/2,dark?'#fff':'#111',true);
    }
  }
  return svg;
}
function layoutNorthDrawing(model,english){
  if(model==='arrow'){
    const arrow='<path d="M5 1 7.4 12 5 9.6 2.6 12Z" fill="#111" stroke="#fff" stroke-width=".45"/>';
    return {w:10,h:17,svg:arrow+'<text x="5" y="16" text-anchor="middle">N</text>',
      compact:{w:14,h:13,svg:arrow+'<text x="8.3" y="9.4" font-size="6">N</text>'}};
  }
  const count=model==='eight'?8:4,center=11,outer=6.7,base=1.65;
  const point=(a,r)=>(center+r*Math.sin(a)).toFixed(3)+' '+(center-r*Math.cos(a)).toFixed(3);
  let svg='<circle cx="11" cy="11" r="4.8" fill="#fff" fill-opacity=".88" stroke="#222" stroke-width=".25"/>';
  for(let i=0;i<count;i++){
    const a=2*Math.PI*i/count,r=count===8&&i%2?4.8:outer;
    const tip=point(a,r),before=point(a-Math.PI/count,base),after=point(a+Math.PI/count,base);
    svg+='<path d="M11 11 L'+before+' L'+tip+' Z" fill="#111" stroke="#111" stroke-width=".18"/>'+
      '<path d="M11 11 L'+tip+' L'+after+' Z" fill="#fff" stroke="#111" stroke-width=".18"/>';
  }
  svg+='<g text-anchor="middle"><text x="11" y="3.4">N</text><text x="20" y="12">'+(english?'E':'L')+
    '</text><text x="11" y="21.3">S</text><text x="2" y="12">'+(english?'W':'O')+'</text></g>';
  return {w:22,h:22,svg};
}

function layoutPresentationSignature(){
  return JSON.stringify([layoutBasemap(),document.getElementById('loSat')?.checked!==false,
    layoutCoordFontFactor(document.getElementById('loCoordFS')?.value),S._loAppearanceEpoch||0,layoutSymbolsPlate()?.f?.loFolha||'',JSON.stringify(layoutCurrentSymbols())]);
}
function layoutPresentationDefaults(saved){
  const base=document.getElementById('loBasemap'),sat=document.getElementById('loSat');
  if(base)base.value=saved?.basemap||'';
  // Projetos anteriores ao seletor herdam o fundo do 2D uma única vez.
  if(sat)sat.checked=saved?.basemap?(saved.sat!==false&&saved.basemap!=='Sem fundo'):layoutBasemap()!=='Sem fundo';
  S._loPlotCatalog=null;
  layoutViewControlsSync();
}
/* Projetos antigos usavam o produto dos dois fatores da legenda também na
   quadrícula. Migra esse tamanho uma vez; os controles passam a ser livres. */
function layoutCoordFontFactor(value,legFS=1,legSc=0.7){
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  if(value!=null&&value!==''&&Number.isFinite(+value)&&+value>0)return clamp(+value,0.35,9);
  const legacy=(v,d,a,b)=>clamp(v!=null&&v!==''&&Number.isFinite(+v)?+v:d,a,b);
  return legacy(legFS,1,0.7,3)*legacy(legSc,0.7,0.5,3);
}
function layoutCoordFontLabel(value){return (+value).toLocaleString('pt-BR',{maximumFractionDigits:3})+'×';}
/* Faixa reservada às coordenadas em cada borda (mm): acompanha o tamanho do
   texto — altura do texto mais 1,8 mm de folga (1 mm até a moldura e o resto
   até a borda). Antes era fixa em 8 mm: com o texto padrão de 1,5 mm sobravam
   mais de 5 mm em branco entre as coordenadas e o limite da margem, e o texto
   não podia passar de 6,5 mm. */
function layoutCoordBand(factor){return Math.max(3,Math.min(21.8,2.2*layoutCoordFontFactor(factor)+1.8));}
/* Tamanho padrão do texto das coordenadas: 1× (2,2 mm, o corpo do texto da
   legenda). Até 14/11/2026 o padrão era 0,7× (1,5 mm), pequeno demais na figura
   (pedido do usuário). Quem estava no padrão antigo passa ao novo ao abrir;
   quem já tinha escolhido outro tamanho continua com o seu. A marca `coordV`
   (gravada com o projeto e com cada prancha) diz que o tamanho foi gravado já
   com o padrão novo — aí vale exatamente o que está gravado, inclusive 0,7×. */
const LAYOUT_COORD_PADRAO=1,LAYOUT_COORD_PADRAO_ANTIGO=0.7,LAYOUT_COORD_VERSAO=2;
function layoutCoordFontRestore(saved){
  const el=document.getElementById('loCoordFS');if(!el)return;
  let fator=layoutCoordFontFactor(saved?.coordFS,saved?.legFS,saved?.legSc);
  if(!(+saved?.coordV>=LAYOUT_COORD_VERSAO)&&Math.abs(fator-LAYOUT_COORD_PADRAO_ANTIGO)<1e-6)fator=LAYOUT_COORD_PADRAO;
  el.value=fator;
  const out=document.getElementById('loCoordFSv');if(out)out.textContent=layoutCoordFontLabel(el.value);
}
/* Atualiza somente o SVG da quadrícula; nunca relê TIFF nem move o mapa. */
function layoutGridSVG(g,factor){
  if(!g||g.isGeo||!(g.gridM>0))return '';
  const {gridM,x0,x1,y0,y1,mL,mT,mapW,mapH,PW,PH}=g;
  const sides=['Top','Bottom','Left','Right'].filter(k=>g.showCoords&&g['coord'+k]);
  const room={Top:mT,Bottom:g.marginBottom,Left:mL,Right:g.marginRight};
  // A fonte cresce até caber na faixa disponível; nunca invade a folha/mapa.
  const maxFont=Math.max(.5,Math.min(...sides.map(k=>room[k]-1.5),20));
  const font=Math.min(2.2*layoutCoordFontFactor(factor),maxFont);
  const f=n=>n.toFixed(2),sx=e=>mL+(e-x0)/(x1-x0)*mapW,sy=n=>mT+(y1-n)/(y1-y0)*mapH;
  let svg=`<g data-layout-role="grid" stroke="#0a0a0a" stroke-width="0.12" opacity="0.6" font-family="Signika, sans-serif" font-size="${f(font)}" fill="#111">`;
  let lastX=-Infinity,lastY=Infinity;
  for(let e=Math.ceil(x0/gridM)*gridM;e<=x1;e+=gridM){
    const X=sx(e),text=String(Math.round(e)),half=text.length*font*.34;
    svg+=`<line x1="${f(X)}" y1="${f(mT)}" x2="${f(X)}" y2="${f(mT+mapH)}"/>`;
    if(X-half<.5||X+half>PW-.5||X-half<lastX+1)continue;
    lastX=X+half;
    if(sides.includes('Top'))svg+=`<text stroke="none" x="${f(X)}" y="${f(mT-1)}" text-anchor="middle">${text}</text>`;
    if(sides.includes('Bottom'))svg+=`<text stroke="none" x="${f(X)}" y="${f(mT+mapH+font+.5)}" text-anchor="middle">${text}</text>`;
  }
  for(let n=Math.ceil(y0/gridM)*gridM;n<=y1;n+=gridM){
    const Y=sy(n),text=String(Math.round(n)),half=text.length*font*.34;
    svg+=`<line x1="${f(mL)}" y1="${f(Y)}" x2="${f(mL+mapW)}" y2="${f(Y)}"/>`;
    if(Y-half<mT+1||Y+half>mT+mapH-1||Y+half>lastY-1)continue;
    lastY=Y-half;
    if(sides.includes('Left')){const X=mL-1;svg+=`<text stroke="none" x="${f(X)}" y="${f(Y)}" text-anchor="middle" transform="rotate(-90 ${f(X)} ${f(Y)})">${text}</text>`;}
    if(sides.includes('Right')){const X=mL+mapW+font+.5;svg+=`<text stroke="none" x="${f(X)}" y="${f(Y)}" text-anchor="middle" transform="rotate(-90 ${f(X)} ${f(Y)})">${text}</text>`;}
  }
  return svg+'</g>';
}
function layoutGridInputsSignature(){
  return JSON.stringify([S.projectId,S.loMode,S.loCenter,S.loFrozen,S.loMode==='fig'?S.figureId:S.plateId,
    Array.from(document.querySelectorAll('input[id],select[id],textarea[id]'))
      .filter(e=>/^(lo|img)/.test(e.id)&&!['loCoordFS','loZoom'].includes(e.id))
      .map(e=>[e.id,e.value,e.checked])]);
}
function layoutUpdateGridFont(){
  const g=S._loGridGeometry,host=document.getElementById('sheetWrap');
  if(!g||!S._lastSVG||!host||g.projectId!==S.projectId||S._loGridInputs!==layoutGridInputsSignature())return false;
  // Só reutiliza a figura da mesma fonte e configuração de fundo.
  let signature;
  try{signature=JSON.parse(S._lastLayoutSignature);}catch(_){return false;}
  const old=JSON.parse(signature[3]),now=JSON.parse(layoutPresentationSignature());
  if(S._lastLayoutSource!==S.img||S._lastLayoutSourceImage!==(S.img&&S.img._img0)||
     S._lastLayoutURL!==(S.img&&S.img.url)||signature[0]!==!!S.orthoDispFull||
     signature[1]!==S.workCRS||signature[2]!==(S._loRenderEpoch||0)||old[0]!==now[0]||old[1]!==now[1]||old[4]!==now[4])return false;
  const element=host.querySelector('[data-layout-role="grid"]');
  if(!element)return false;
  const factor=layoutCoordFontFactor(document.getElementById('loCoordFS')?.value);
  const grid=layoutGridSVG(g,factor),pattern=/<g\b[^>]*data-layout-role="grid"[^>]*>[\s\S]*?<\/g>/;
  if(!pattern.test(S._lastSVG))return false;
  S._loRenderId=(S._loRenderId||0)+1; // descarta desenhos antigos ainda em leitura
  element.outerHTML=grid;
  S._lastSVG=S._lastSVG.replace(pattern,()=>grid);
  S._lastLayoutSignature=JSON.stringify([!!S.orthoDispFull,S.workCRS,S._loRenderEpoch||0,layoutPresentationSignature()]);
  S._lastSVGRevision=(S._lastSVGRevision||0)+1;
  if(S._loPlotCatalog)S._loPlotCatalog.revision=S._lastSVGRevision;
  if(typeof loBlobInvalida==='function')loBlobInvalida();
  if(S.loMode==='a4'&&typeof plateCapture==='function')plateCapture();
  const status=document.getElementById('loBaseStatus');
  if(status)status.textContent=+grid.match(/font-size="([^"]+)"/)[1]+.01<2.2*factor?'Fonte limitada às margens; reduza o tamanho para exibir mais coordenadas.':'';
  return true;
}
function layoutViewControlsSync(){
  const button=document.getElementById('btnLoMapElements');
  const hidden=layoutCurrentSymbols().hideLegendScaleNorth===true;
  button.hidden=S.loMode==='prop';
  button.setAttribute('aria-pressed',String(hidden));
  button.classList.toggle('on',hidden);
  const action=(hidden?'Mostrar':'Ocultar')+' legenda, escala gráfica e norte';
  button.setAttribute('aria-label',action);
  button.dataset.tooltip=action;
  button.dataset.alagisTip=action;
  document.getElementById('layout').classList.toggle('lo-hide-map-elements',hidden&&!button.hidden);
  document.querySelector('#layoutQuickPanel .lo-symbol-controls')?.syncMapSymbols?.();
  const base=document.getElementById('loSat')?.checked===false?'Sem fundo':layoutBasemap();
  document.querySelectorAll('[data-lo-basemap]').forEach(b=>{
    const on=b.dataset.loBasemap===base;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));
  });
  const background=document.getElementById('layoutBasemapControl');if(background)background.hidden=S.loMode==='prop';
}
async function layoutPresentationChange(){
  layoutViewControlsSync();
  const status=document.getElementById('loBaseStatus');if(status)status.textContent='Atualizando figura…';
  try{
    const ok=await buildLayout();if(ok===false)return;
    if(S.loMode==='a4'&&typeof plateCapture==='function')plateCapture();
  }catch(error){
    if(error?.name==='AbortError')return;
    const text='Figura não atualizada: '+(error?.message||error);
    if(status)status.textContent=text;if(!error.layoutReported)toast(text);console.warn('Layout',error);
  }
}
function layoutRectIntersects(a,b){return a&&b&&a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];}
function layoutPointInRect(p,b){return p[0]>=b[0]&&p[0]<=b[2]&&p[1]>=b[1]&&p[1]<=b[3];}
function layoutSegmentInRect(a,c,b){
  let lo=0,hi=1;const dx=c[0]-a[0],dy=c[1]-a[1],p=[-dx,dx,-dy,dy],q=[a[0]-b[0],b[2]-a[0],a[1]-b[1],b[3]-a[1]];
  for(let i=0;i<4;i++){
    if(!p[i]){if(q[i]<0)return false;continue;}
    const t=q[i]/p[i];if(p[i]<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);if(lo>hi)return false;
  }
  return true;
}
function layoutGeometryPaths(geom,crs){
  const paths=[],point=p=>Array.isArray(p)&&p.length>=2&&Number.isFinite(+p[0])&&Number.isFinite(+p[1]);
  const convert=p=>reproj(crs||S.workCRS,S.workCRS,+p[0],+p[1]);
  const walk=g=>{
    if(point(g)){paths.push([convert(g)]);return;}
    if(!Array.isArray(g))return;
    if(g.length&&g.every(point)){paths.push(g.map(convert));return;}g.forEach(walk);
  };walk(geom);return paths.filter(p=>p.length&&p.every(q=>q&&q.every(Number.isFinite)));
}
function layoutPathsIntersect(paths,kind,b,filled){
  for(const path of paths){
    if(path.some(p=>layoutPointInRect(p,b)))return true;
    if(kind!=='point'){
      for(let i=1;i<path.length;i++)if(layoutSegmentInRect(path[i-1],path[i],b))return true;
      if(kind==='polygon'&&path.length>2&&layoutSegmentInRect(path[path.length-1],path[0],b))return true;
    }
  }
  if(kind==='polygon'&&filled){
    // Even-odd: uma folha totalmente dentro de um furo não contém polígono.
    let inside=false;const x=(b[0]+b[2])/2,y=(b[1]+b[3])/2;
    for(const path of paths)for(let i=0,j=path.length-1;i<path.length;j=i++){
      const a=path[i],c=path[j];if((a[1]>y)!==(c[1]>y)&&x<(c[0]-a[0])*(y-a[1])/(c[1]-a[1])+a[0])inside=!inside;
    }
    return inside;
  }
  return false;
}
function layoutCadHatchSVG(L,f,st,project,mapSym=1){
  if(!['line','polygon'].includes(L.gtype)||!Array.isArray(f.cadHatches))return '';
  let svg='';
  for(const h of f.cadHatches){
    const style=cadHatchRenderStyle(h,st);if(style.weight<=0||style.opacity<=0)continue;
    if(h?.pattern==='solid'){
      const rings=cadHatchSolidRings(L,f,project);if(!rings.length)continue;
      const dr=rings.map(r=>r.map((p,i)=>(i?'L':'M')+p[0].toFixed(2)+' '+p[1].toFixed(2)).join(' ')+' Z').join(' ');
      svg+=`<path class="gm-cad-hatch gm-cad-hatch-solid" d="${dr}" fill="${esc(style.color)}" fill-opacity="${style.opacity}" fill-rule="evenodd" stroke="none"/>`;
      continue;
    }
    const paths=cadHatchProjectSegments(h,project);if(!paths.length)continue;
    const d=paths.map(path=>path.map((p,i)=>(i?'L':'M')+p[0].toFixed(2)+' '+p[1].toFixed(2)).join(' ')).join(' ');
    svg+=`<path class="gm-cad-hatch" d="${d}" fill="none" stroke="${esc(style.color)}" stroke-width="${Math.max(.04,style.weight*.3*mapSym)}" stroke-opacity="${style.opacity}"/>`;
  }
  return svg;
}
function layoutFeaturePlotted(L,f,b){
  if(!f?.geom||!featureVisible(L,f))return false;
  const st=featureStyle(L,f)||{},opacity=Number(st.opacity??1);
  if(opacity<=0)return false;
  const stroke=Number(st.weight??layerStrokeWeight(L))>0&&Number(L.sym?.opacity??1)>0;
  const filled=L.gtype==='polygon'&&polygonFillVisible(st)&&(st.absoluteFillOpacity||Number(L.sym?.opacity??1)>0);
  const labels=typeof labelAtivo==='function'&&labelAtivo(L)&&Number(L.sym?.opacity??1)>0;
  // A linked hatch can be the only visible part of a transparent polygon or
  // closed polyline. Its actual segments must qualify it for the Layout too.
  const mapSym=Number(document.getElementById('loMapSym')?.value)||1;
  const hatchVisible=['line','polygon'].includes(L.gtype)&&Array.isArray(f.cadHatches)&&f.cadHatches.some(h=>{
    const hs=cadHatchRenderStyle(h,st);if(hs.weight<=0||hs.opacity<=0)return false;
    if(h?.pattern==='solid')return layoutPathsIntersect(cadHatchSolidRings(L,f,(x,y)=>reproj(L.crs,S.workCRS,x,y)),'polygon',b,true);
    const hm=S._loT?.mmPerM>0?Math.max(.04,hs.weight*.3*mapSym)/2/S._loT.mmPerM:0;
    const hp=cadHatchProjectSegments(h,(x,y)=>reproj(L.crs,S.workCRS,x,y));
    return layoutPathsIntersect(hp,'line',[b[0]-hm,b[1]-hm,b[2]+hm,b[3]+hm],false);
  });
  if(L.gtype!=='point'&&!stroke&&!filled&&!labels)return !!hatchVisible;
  const paths=layoutGeometryPaths(f.geom,L.crs);
  let margin=0;
  if(S._loT?.mmPerM>0){
    if(L.gtype==='point'&&typeof ptStyleOf==='function')margin=((ptStyleOf(L,f,st).size||14)/14)*3.4*mapSym/2/S._loT.mmPerM;
    else if(stroke)margin=Math.max(.04,Number(st.weight)*.3*mapSym)/2/S._loT.mmPerM;
  }
  const frame=[b[0]-margin,b[1]-margin,b[2]+margin,b[3]+margin];
  if(layoutPathsIntersect(paths,L.gtype,frame,filled)||hatchVisible)return true;
  const trace=stroke&&L.gtype==='point'&&window.GeoMineGeology?.boreholePlan?.plan(L,f);
  return !!trace&&!trace.vertical&&layoutPathsIntersect(layoutGeometryPaths(trace.points,L.crs),'line',frame,false);
}
function layoutPlotCandidates(bounds,model=window.GeoMineLayoutLive?.model()){
  const catalog={keys:new Set(),classKeys:new Set(),features:new Map(),featureStyles:new Map(),bounds:bounds.slice()};
  for(const n of (model?.nodes||stackSync())){
    if(n.t==='W'||n.o.visible===false)continue; // Serviços têm seu próprio laço, abaixo.
    const o=n.o,key=nodeKey(n.t,n.id);
    if(n.t==='L'){
      if(window.GeoMineGeology?.blockViews?.isLayer(o)){
        if(!window.GeoMineGeology.blockViews.inLayout(o,bounds))continue;catalog.keys.add(key);
        const s=o.sym||{};(s.mode==='cat'?s.cats:s.mode==='grad'?s.classes:[]).forEach((c,i)=>catalog.classKeys.add(legendClassKey(n,s.mode,c,i)));
        continue;
      }
      if(window.GeoMineGeology?.meshViews?.isLayer(o)){
        const m=window.GeoMineGeology.meshes?.getWorkMesh(o._geology.meshId),s=o.sym||{};
        if(Number(s.opacity??1)<=0||o._geology.meshRole!=='vectors'&&Number(s.fill??o.fill??1)<=0)continue;
        if(o._geology.meshRole==='vectors'&&Number(s.weight??o.weight??1)<=0)continue;
        if(m?.faces?.some(face=>layoutPathsIntersect([face.map(i=>m.vertices[i])],'polygon',bounds,o._geology.meshRole!=='vectors')))catalog.keys.add(key);
        continue;
      }
      const features=new Set();catalog.features.set(o.id,features);
      for(const f of o.features||[]){
        if(!layoutFeaturePlotted(o,f,bounds))continue;features.add(f);catalog.keys.add(key);
        const s=o.sym||{},mode=s.mode,classes=mode==='cat'?s.cats:s.classes;
        if((mode==='cat'||mode==='grad')&&classes?.length){
          const item=classOf(o,f),i=classes.indexOf(item);if(i>=0)catalog.classKeys.add(legendClassKey(n,mode,item,i));
        }
      }
      const samples=commonLegendStyles(o,features);
      if(samples)catalog.featureStyles.set(o.id,samples);
    }else{
      const b=n.t==='I'?layoutOrthoBoundsWork(o,S.workCRS):layoutUsesTerrain(o)?layoutTerrainBounds(o):rasterBounds(o);
      if(!layoutRectIntersects(b,bounds))continue;
      const rings=n.t==='R'?rasterClipRings(o):null;
      if(rings?.length&&!layoutPathsIntersect(rings,'polygon',bounds,true))continue;
      const opacity=n.t==='I'?(o._layoutOpacity??(typeof orthoOpacidade==='function'?orthoOpacidade():1)):o.style?.opacity??1;
      if(Number(opacity)<=0)continue;
      if(n.t==='I'){if(o.url)catalog.keys.add(key);continue;}
      const d=o.d,s=o.style||{},classes=s.classes||[];
      if(layoutUsesTerrain(o)||!d?.z?.length){catalog.keys.add(key);continue;}
      const col0=Math.max(0,Math.floor((bounds[0]-b[0])/(b[2]-b[0])*d.nc)),col1=Math.min(d.nc-1,Math.floor((bounds[2]-b[0])/(b[2]-b[0])*d.nc));
      const row0=Math.max(0,Math.floor((b[3]-bounds[3])/(b[3]-b[1])*d.nr)),row1=Math.min(d.nr-1,Math.floor((b[3]-bounds[1])/(b[3]-b[1])*d.nr));
      const classified=classes.length&&['c','cn','slopeclass','classes'].includes(s.mode),findCover=(s.mode==='c'||s.mode==='cn')?cCoverClassFinder(classes):null;
      const nodata=[d.noData,d.nodata,d._nd,o.noData].filter(v=>v!=null).map(Number);
      let found=false;
      cells:for(let row=row0;row<=row1;row++)for(let col=col0;col<=col1;col++){
        const z=d.z[row*d.nc+col];if(!Number.isFinite(z)||nodata.includes(z))continue;
        if(rings?.length){
          const cell=[d.xll+col*d.cs,d.yll+(d.nr-row-1)*(d.csy||d.cs),d.xll+(col+1)*d.cs,d.yll+(d.nr-row)*(d.csy||d.cs)];
          const visibleCell=[Math.max(cell[0],bounds[0]),Math.max(cell[1],bounds[1]),Math.min(cell[2],bounds[2]),Math.min(cell[3],bounds[3])];
          if(!layoutPathsIntersect(rings,'polygon',visibleCell,true))continue;
        }
        if(!classified){found=true;break cells;}
        let i;
        if(findCover)i=findCover(d,row*d.nc+col);
        else if(s.mode==='slopeclass'){i=classes.findIndex(c=>c.value===Math.round(z));if(i<0)i=0;}
        else i=rasterClassRangeFind(classes,z)?.index??-1;
        if(i>=0&&classes[i].vis!==false){found=true;catalog.classKeys.add(legendClassKey(n,'class',classes[i],i));}
      }
      if(found)catalog.keys.add(key);
    }
  }
  for(const w of model?.wms||S.wms||[]){
    if(w.protocol==='WMTS')continue; // WMTS é exibido no mapa 2D; Layout requer WMS.
    if(w.visible===false||!w.url||!w.layers||Number(w.opacity??.85)<=0)continue;
    const mask=w.clipLayerId!=null?(model?.layers||S.layers).find(l=>String(l.id)===String(w.clipLayerId)):null;
    if(mask&&!(mask.features||[]).some(f=>layoutPathsIntersect(layoutGeometryPaths(f.geom,mask.crs),'polygon',bounds,true)))continue;
    catalog.keys.add('W:'+w.id);
  }
  return catalog;
}
function layoutLegendCatalog(){
  const T=S._loT;if(!T||!T.mmPerM)return null;
  if(S._loPlotCatalog&&S._loPlotCatalog.revision===S._lastSVGRevision&&layoutSourceCurrent())return S._loPlotCatalog;
  return layoutPlotCandidates([T.x0,T.y1-T.mapH/T.mmPerM,T.x0+T.mapW/T.mmPerM,T.y1]);
}
/* A seleção da legenda pertence ao Layout, não à visibilidade do mapa. Cada
   prancha guarda seu próprio dicionário; no modo Figura há um dicionário
   independente. Ausência de chave significa "mostrar", preservando todos os
   projetos antigos sem migração destrutiva. */
function legendVisibilityState(){
  if(S.loMode==='a4'){
    const pl=(S.plates||[]).find(p=>p.id===S.plateId)||(S.plates||[])[0];
    if(pl){pl.legendVis=(pl.legendVis&&typeof pl.legendVis==='object'&&!Array.isArray(pl.legendVis))?pl.legendVis:{};return pl.legendVis;}
    S._plateLegendVis=(S._plateLegendVis&&typeof S._plateLegendVis==='object'&&!Array.isArray(S._plateLegendVis))?S._plateLegendVis:{};
    return S._plateLegendVis;
  }
  S._figLegendVis=(S._figLegendVis&&typeof S._figLegendVis==='object'&&!Array.isArray(S._figLegendVis))?S._figLegendVis:{};
  return S._figLegendVis;
}
function legendVisibilityOn(key,state){return !state||state[key]!==false;}
function legendVisibilitySet(key,on,state){
  state=state||legendVisibilityState();
  if(on)delete state[key];else state[key]=false;
  return state;
}
function legendLayerKey(n){return n.t+':'+n.id;}
function legendGroupKey(id){return 'G:'+id;}
function legendClassKey(n,mode,c,i){
  c=c||{};
  const has=v=>v!==undefined&&v!==null;
  let identity;
  if(mode==='class'&&c.coverId)identity=['cover',c.coverId,String(c.value)];
  else if(mode==='cat'&&has(c.value))identity=['value',String(c.value)];
  else if(has(c.min)||has(c.max))identity=['range',has(c.min)?String(c.min):null,has(c.max)?String(c.max):null];
  else if(has(c.value))identity=['value',String(c.value)];
  else if(String(c.label||'').trim())identity=['label',String(c.label).trim(),i];
  else identity=['index',i];
  const field=n.t==='L'&&n.o&&n.o.sym?String(n.o.sym.field||''):'';
  return legendLayerKey(n)+'/'+mode+':'+encodeURIComponent(JSON.stringify([field,identity]));
}
/* null = símbolo único/contínuo; array = classes que estão realmente ligadas
   no mapa. A lista de seleção jamais oferece uma classe com o olho apagado. */
function legendNodeParts(n,catalog=null){
  const o=n&&n.o;if(!o)return null;
  if(n.t==='L'){
    if(typeof containerCountLayerRole==='function'&&containerCountLayerRole(o))return null;
    const s=o.sym||{};
    const classes=s.mode==='cat'?s.cats:s.mode==='grad'?s.classes:null;
    if(classes?.length){
      const rows=catalog?.classKeys?classes.map((c,i)=>({c,i})):filteredClassRows(o);
      return rows.map(({c,i})=>({key:legendClassKey(n,s.mode,c,i),label:GeoMineNumberFormat.category(o,c),c,i}))
        .filter(x=>x.c.vis!==false&&(!catalog?.classKeys||catalog.classKeys.has(x.key)));
    }
  }
  if(n.t==='R'){
    const s=o.style||{},m=s.mode,classes=s.classes||[];
    if(classes.length&&(m==='c'||m==='cn'||m==='slopeclass'||m==='classes'))return classes.map((c,i)=>({
      key:legendClassKey(n,'class',c,i),
      label:GeoMineNumberFormat.raster(o,c),c,i
    })).filter(x=>x.c.vis!==false&&(!catalog?.classKeys||catalog.classKeys.has(x.key)));
  }
  return null;
}
function legendNodeMapVisible(n,catalog=null){
  if(!n||!n.o||n.o.visible===false||n.t==='W'&&n.o.protocol==='WMTS'||catalog&&!catalog.keys.has(legendLayerKey(n)))return false;
  /* cotas CAD são anotação do desenho, não tema do mapa: ficam fora da legenda */
  if(n.t==='L'&&globalThis.GeoMineDimensions?.isLayer?.(n.o))return false;
  const parts=legendNodeParts(n,catalog);
  return parts===null||parts.length>0;
}
function legendNodeIncluded(n,state,catalog=null,model=null){
  if(!legendNodeMapVisible(n,catalog))return false;
  if(groupPath(n.o.groupId,model?.groups||S.groups||[]).some(g=>!legendVisibilityOn(legendGroupKey(g.id),state)))return false;
  if(!legendVisibilityOn(legendLayerKey(n),state))return false;
  const parts=legendNodeParts(n,catalog);
  return parts===null||parts.some(p=>legendVisibilityOn(p.key,state));
}
function legendLayerLabel(n){
  const o=n.o;
  if(n.t==='L'){
    const s=o.sym||{},classed=(s.mode==='grad'&&s.classes&&s.classes.length)||(s.mode==='cat'&&s.cats&&s.cats.length);
    return classed?o.name+' · '+s.field:o.name;
  }
  if(n.t==='R')return o.name||'Raster';
  return o.name||'Ortofoto';
}
/* Fonte única do checklist do Layout. Contém inclusive os itens desmarcados
   na legenda, mas nunca camadas/classes apagadas no mapa. */
function legendControlRows(catalog=layoutLegendCatalog(),model=window.GeoMineLayoutLive?.model()){
  const rows=[],state=legendVisibilityState(),tree=model?.tree||displayList(false);
  tree.forEach(it=>{
    if(it.kind==='group'){
      const members=tree.filter(x=>x.n&&x.ancestors.includes(it.g.id)).map(x=>x.n).filter(n=>legendNodeMapVisible(n,catalog));
      if(members.length)rows.push({kind:'group',key:legendGroupKey(it.g.id),label:it.g.name,depth:it.depth,groupKeys:it.ancestors.map(legendGroupKey)});
      return;
    }
    const n=it.n;if(!legendNodeMapVisible(n,catalog))return;
    const key=legendLayerKey(n),groupKey=n.o.groupId!=null?legendGroupKey(n.o.groupId):null,groupKeys=it.ancestors.map(legendGroupKey);
    rows.push({kind:'layer',key,label:legendLayerLabel(n),groupKey,groupKeys,depth:it.depth});
    const parts=legendNodeParts(n,catalog);
    if(parts)parts.forEach(p=>rows.push({kind:'item',key:p.key,label:p.label,parentKey:key,groupKey,groupKeys,depth:it.depth+1}));
  });
  return rows.map(r=>({...r,on:legendVisibilityOn(r.key,state)}));
}
/* Monta a lista hierárquica de itens da legenda (grupo → camada → classes visíveis) */
/* Na legenda o quadrinho de cor sólida usa 70% para ser legível; com a
   opacidade do preenchimento em 0% ele fica vazado, como o polígono no mapa. */
function legendPolyHollow(it){
  return (!it.hatch||it.hatch==='solid')&&it.fill!=null&&it.fill!==''&&!(+it.fill>0);
}
function legendItems(catalog=layoutLegendCatalog(),model=window.GeoMineLayoutLive?.model()){
  const items=[],legendState=legendVisibilityState(),tree=model?.tree||displayList(false),numbers=groupNumbering(tree);
  const numbered=document.getElementById('loGroupNumbers')?.checked===true;
  let containerResumoAdicionado=false;
  tree.forEach(it=>{
    if(it.kind==='group'){
      const mem=tree.filter(x=>x.n&&x.ancestors.includes(it.g.id)).map(x=>x.n).filter(n=>legendNodeIncluded(n,legendState,catalog,model));
      if(mem.length&&legendVisibilityOn(legendGroupKey(it.g.id),legendState)) items.push({label:groupDisplayName(it.g,numbers,numbered), grp:true, indent:it.depth});
      return;
    }
    const n=it.n,o=n.o;
    if(!legendNodeIncluded(n,legendState,catalog,model)) return;
    const ind=it.depth;
    if(it.kind==='wms'){
      items.push({label:o.name||o.layers||'Camada WMS',kind:'wms',indent:ind,provider:o.provider||o.attribution||'WMS'});return;
    }
    if(it.kind==='raster'){
      const rc=o.style&&o.style.classes;
      if(rc&&rc.length&&(o.style.mode==='c'||o.style.mode==='cn'||o.style.mode==='slopeclass'||o.style.mode==='classes')){
        const visParts=(legendNodeParts(n,catalog)||[]).filter(p=>legendVisibilityOn(p.key,legendState));
        if(!visParts.length)return;
        items.push({label:o.name||'Raster classificado',header:true,indent:ind});
        visParts.forEach(p=>{const c=p.c;items.push({
          label:p.label,
          color:c.color||'#777',stroke:c.color||'#777',kind:'poly',indent:ind+1,hatch:'solid'});});
      }else{
        /* Raster contínuo só entrava com o nome. Sem a faixa de valores a
           rampa de cores não significa nada: quem lê a prancha não sabe o que
           é verde e o que é marrom. Sai agora como cabeçalho + barra, no mesmo
           padrão que o raster classificado já usava. */
        let st=null; try{ st=o._st||(o._st=rasterStats(o.d)); }catch(e){}
        const rampa=loRampaRaster(o);
        const un=(typeof rasUnidadeValor==='function')?rasUnidadeValor(o):'';
        if(st&&isFinite(st.mn)&&isFinite(st.mx)&&st.mx>st.mn){
          items.push({label:o.name||'MDE',header:true,indent:ind});
          /* Quando a rampa está recortada no percentil 2–98, os extremos do
             raster ficam fora dela e são pintados com a cor da ponta. Marcar
             com ≤ e ≥ é o que diz a verdade sobre o que a cor significa. */
          /* Faixa larga (relevo) não precisa de decimal; faixa estreita
             (declividade em grau, índice 0–5) precisa. */
          const amp=st.mx-st.mn, arred=v=>(amp>=20?Math.round(v):v);
          const su=(un?' '+un:'');
          const ini=(st.cauda?'≤ ':'')+fmt(arred(st.mn))+su+' '+loT('mín');
          const fimv=(st.cauda?'≥ ':'')+fmt(arred(st.mx))+su+' '+loT('máx');
          items.push({label:ini+' · '+fimv,
            kind:'ras',ramp:rampa,indent:ind+1,
            cauda:!!st.cauda,mnAbs:st.mnAbs,mxAbs:st.mxAbs});
        }else items.push({label:o.name||'MDE',kind:'ras',ramp:rampa,indent:ind});
      }
      return;
    }
    if(it.kind==='img'){    items.push({label:o.name||'ortofoto', kind:'img', indent:ind}); return; }
    const L=o, sy=L.sym, kind=L.gtype==='polygon'?'poly':L.gtype==='line'?'line':'pt';
    const samples=catalog?.featureStyles?.get(L.id);
    const pcfg=(kind==='pt')? ptCfg(L) : null;
    const papelCont=containerCountLayerRole(L);
    if(papelCont){
      const fonteResumo=(typeof containerCountVisibleLayer==='function')?containerCountVisibleLayer():L;
      /* O resumo pertence à camada de pontos quando ela está visível. Assim,
         desligar essa linha no checklist não permite que a camada de pegadas
         recrie o mesmo resumo mais adiante na pilha. Se só as pegadas estão
         visíveis, elas assumem o resumo como fallback. */
      if(!containerResumoAdicionado&&L===fonteResumo){
        const R=containerCountSummaryFromLayer(L);
        if(R){
          items.push({label:'Contagem de contêineres — '+R.total.toLocaleString('pt-BR')+
            ' unidade'+(R.total===1?'':'s')+' / '+R.posicoes.toLocaleString('pt-BR')+
            ' '+(R.posicoes===1?'posição':'posições'),header:true,indent:ind});
          containerCountTypeEntries(R).forEach(([tipo,n])=>items.push({
            label:tipo+' — '+n.toLocaleString('pt-BR'),color:'#ef8d32',stroke:'#b75d13',
            kind:'pt',shape:'circle',weight:1.5,indent:ind+1}));
          const nv=containerCountLevelsText(R);
          if(nv)items.push({label:'Empilhamento: '+nv,header:true,indent:ind+1});
          containerResumoAdicionado=true;
        }
      }
      /* O cabeçalho acima substitui a linha genérica, longa e carimbada da
         camada de pontos. A camada de pegadas continua com sua amostra verde. */
      if(papelCont==='pontos'&&containerResumoAdicionado)return;
    }
    const classed=(sy.mode==='grad'&&sy.classes.length)||(sy.mode==='cat'&&sy.cats.length);
    if(classed){
      const visParts=(legendNodeParts(n,catalog)||[]).filter(p=>legendVisibilityOn(p.key,legendState));
      if(!visParts.length)return;
      items.push({label:L.name+' · '+sy.field, header:true, indent:ind});
      visParts.forEach(p=>{const c=p.c;
        items.push({label:p.label,
          color:c.color, stroke:(c.stroke||(kind==='pt'?sy.stroke:c.color)||c.color),
          kind, hatch:c.hatch??sy.hatch, hatchScale:c.hatchScale??sy.hatchScale??1, hatchWeight:c.hatchWeight??sy.hatchWeight??1, hatchAngle:c.hatchAngle??sy.hatchAngle??0, fill:c.fill??sy.fill, dash:c.dash??sy.dash, indent:ind+1,
          shape:(c.shape||(pcfg&&pcfg.shape)), symbolParams:c.symbolParams||(pcfg&&pcfg.symbolParams)||null,
          weight:c.weight??layerStrokeWeight(L),arrowEnd:c.arrowEnd??sy.arrowEnd,arrowSize:c.arrowSize??sy.arrowSize,...samples?.get(c)});
      });
    } else {
      items.push({label:L.name, color:sy.color, stroke:(sy.stroke||sy.color),
        kind, hatch:sy.hatch, hatchScale:sy.hatchScale??1, hatchWeight:sy.hatchWeight??1, hatchAngle:sy.hatchAngle??0, fill:sy.fill, dash:sy.dash, indent:ind,
        shape:(pcfg&&pcfg.shape), symbolParams:(pcfg&&pcfg.symbolParams)||null, weight:layerStrokeWeight(L),arrowEnd:sy.arrowEnd,arrowSize:sy.arrowSize,...samples?.get(null)});
    }
  });
  return items;
}
function layoutWmsUrl(w,x0,y0,x1,y1,workCrs,pw,ph){
  /* O mapa Leaflet consulta WMS em Web Mercator. Fazemos o mesmo no Layout
     para maximizar a compatibilidade dos serviços públicos. */
  const sw=toWGS(workCrs,x0,y0), ne=toWGS(workCrs,x1,y1);
  const p0=L2.CRS.EPSG3857.project(L2.latLng(sw[1],sw[0]));
  const p1=L2.CRS.EPSG3857.project(L2.latLng(ne[1],ne[0]));
  const ver=String(w.version||'1.3.0'), v13=ver.indexOf('1.3')===0;
  const u=new URL(w.url,location.href);
  const p={SERVICE:'WMS',REQUEST:'GetMap',VERSION:ver,LAYERS:w.layers,STYLES:'',
    FORMAT:'image/png',TRANSPARENT:'TRUE',
    BBOX:[p0.x,p0.y,p1.x,p1.y].join(','),
    WIDTH:Math.max(64,Math.min(4096,Math.round(pw))),
    HEIGHT:Math.max(64,Math.min(4096,Math.round(ph)))};
  p[v13?'CRS':'SRS']='EPSG:3857';
  Object.entries(p).forEach(([k,v])=>u.searchParams.set(k,String(v)));
  return u.toString();
}
/* Arredonda a escala para um valor "cheio" de projeto (1:100, 1:250, 1:500, 1:1.000…).
   Sempre arredonda PARA CIMA, para que a extensão pedida caiba na figura. */
function niceScale(raw){
  if(!isFinite(raw) || raw<=0) return 1000;
  const MANT=[1,1.25,1.5,2,2.5,3,4,5,6,7.5,8,10];
  const dec=Math.pow(10, Math.floor(Math.log10(raw)));
  const m=raw/dec;
  for(const k of MANT) if(m<=k+1e-9) return Math.round(k*dec);
  return Math.round(10*dec);
}

/* A prévia da ortofoto é salva já reamostrada para Web Mercator, porque é esse
   o plano em que o Leaflet a exibe. Seus pixels, portanto, NÃO ocupam mais o
   retângulo UTM original de `I.b`: eles ocupam `I._llbounds`. Usar `I.b` para
   recolocar essa PNG na prancha deslocava aparentemente todos os vetores.

   Devolvemos os quatro cantos reais no CRS da prancha. Quatro cantos (e não só
   SW/NE) preservam a pequena rotação entre a malha UTM e o Web Mercator. */
function layoutOrthoWarpInfo(I,crs){
  if(!I || !I._warpWM || !Array.isArray(I._llbounds) ||
     !Array.isArray(I._llbounds[0]) || !Array.isArray(I._llbounds[1])) return null;
  const south=+I._llbounds[0][0], west=+I._llbounds[0][1];
  const north=+I._llbounds[1][0], east=+I._llbounds[1][1];
  if(![south,west,north,east].every(Number.isFinite) || north<=south || east<=west) return null;
  const nw=fromWGS(crs,west,north), ne=fromWGS(crs,east,north);
  const sw=fromWGS(crs,west,south), se=fromWGS(crs,east,south);
  const pts=[nw,ne,sw,se];
  if(pts.some(p=>!p || !Number.isFinite(+p[0]) || !Number.isFinite(+p[1]))) return null;
  const xs=pts.map(p=>+p[0]), ys=pts.map(p=>+p[1]);
  return {nw,ne,sw,se,
    bounds:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)],
    ll:[[south,west],[north,east]]};
}
const layoutOrthoViews=new WeakMap();
function layoutNativeFootprint(image,crs){
  const b=image.b,sourceCRS=orthoCRS(image);
  if(sourceCRS===crs)return b;
  const transform=proj4(sourceCRS,crs),points=[];
  for(let i=0;i<=8;i++){
    const x=b[0]+(b[2]-b[0])*i/8,y=b[1]+(b[3]-b[1])*i/8;
    points.push(transform.forward([x,b[1]]),transform.forward([x,b[3]]),
      transform.forward([b[0],y]),transform.forward([b[2],y]));
  }
  if(points.some(p=>!p.every(Number.isFinite)))throw Error('Não foi possível projetar a ortofoto no sistema de coordenadas da prancha.');
  return [Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),
    Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))];
}
function layoutOrthoBoundsWork(image,crs){
  if(!image?.b)return null;
  return layoutOrthoWarpInfo(image,crs)?.bounds||layoutNativeFootprint(image,crs);
}
function layoutHasOriginal(image){
  return !!(image&&(image.originalSource||image.projectNativeSource||image.projectFile||
    [image.src?.file,image.srcName,image.name].some(name=>/\.tiff?$/i.test(name||''))));
}
async function layoutEmbeddedAtScale(image,crs,density){
  // Older projects sometimes embed enough pixels for the entire printed footprint.
  if(image.originalSource||image.projectNativeSource||image.projectFile)return false;
  const src=image._workPreviewURL&&orthoCRS(image)===crs?image._workPreviewURL:image.url;
  if(!src)return false;
  const bitmap=new Image();
  try{await new Promise((ok,fail)=>{bitmap.onload=ok;bitmap.onerror=fail;bitmap.src=src;});}
  catch(_){return false;}
  const b=layoutOrthoBoundsWork(image,crs);
  return bitmap.naturalWidth>=(b[2]-b[0])*density&&bitmap.naturalHeight>=(b[3]-b[1])*density;
}
async function layoutRestoreOriginal(image,origin){
  const valid=()=>S.img===image&&(!origin||origin.active());
  const sources=window.GeoMineOriginalSources;
  const driveBound=geoMineAndroidRasterBrowser()&&await sources?.driveRefFor(image);
  if(!image._img0&&valid()&&(!driveBound||navigator.onLine===false))await projectRestoreNativeOrtho();
  if(!image._img0&&valid()){
    const result=await window.GeoMineDriveOriginals?.restore({item:image,kind:'ortho',automatic:true,interactive:false});
    if(!image._img0&&valid()){
      const detail=result?.needsSession?'Toque em Reconectar ao Drive para continuar.':
        'Confira o original nas propriedades da ortofoto e repita a operação.';
      throw Error('GeoTIFF de “'+(image.name||'Ortofoto')+'” indisponível. '+detail);
    }
  }
}
async function layoutOrthoParts(image,crs,win,density,current){
  const check=()=>{if(!current())throw new DOMException('A fonte ou a prancha mudou.','AbortError');};
  const b=layoutNativeFootprint(image,crs);
  const clip=[Math.max(b[0],win[0]),Math.max(b[1],win[1]),Math.min(b[2],win[2]),Math.min(b[3],win[3])];
  if(clip[0]>=clip[2]||clip[1]>=clip[3])return [];
  const parts=[],useDeviceLevels=geoMineAndroidRasterBrowser();
  if(orthoCRS(image)===crs){
    // Align adjacent pieces to original pixel edges. A3/A4 output keeps the
    // requested density while each decoded canvas stays within the mobile budget.
    const gx=(b[2]-b[0])/image._W0,gy=(b[3]-b[1])/image._H0;
    const left=Math.max(0,Math.floor((clip[0]-b[0])/gx)),right=Math.min(image._W0,Math.ceil((clip[2]-b[0])/gx));
    const top=Math.max(0,Math.floor((b[3]-clip[3])/gy)),bottom=Math.min(image._H0,Math.ceil((b[3]-clip[1])/gy));
    const W=right-left,H=bottom-top,pw=Math.max(1,Math.min(W,Math.ceil(W*gx*density))),ph=Math.max(1,Math.min(H,Math.ceil(H*gy*density)));
    const split=pw*ph>3.8e6||Math.max(pw,ph)>4096;
    const cols=split?Math.ceil(pw/1536):1,rows=split?Math.ceil(ph/1024):1;
    for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
      check();
      const x=left+Math.round(col*W/cols),y=top+Math.round(row*H/rows),
        endX=left+Math.round((col+1)*W/cols),endY=top+Math.round((row+1)*H/rows);
      const width=Math.round((col+1)*pw/cols)-Math.round(col*pw/cols),
        height=Math.round((row+1)*ph/rows)-Math.round(row*ph/rows);
      const piece=await orthoWindow(clip,width,{source:image,pixelWindow:[x,y,endX,endY],pxH:height,isCurrent:current,useDeviceLevels});
      check();
      if(!piece)throw Error('Não foi possível ler o recorte da ortofoto original.');
      parts.push(piece);
    }
    return parts;
  }
  // The map and the Layout share the same native RGB, transparency and CRS warp.
  const toSource=proj4(crs,orthoCRS(image)),size=512,
    width=Math.max(1,Math.ceil((clip[2]-clip[0])*density)),height=Math.max(1,Math.ceil((clip[3]-clip[1])*density)),
    dx=(clip[2]-clip[0])/width,dy=(clip[3]-clip[1])/height;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  for(let row=0;row<height;row+=size)for(let col=0;col<width;col+=size){
    check();
    const w=Math.min(size,width-col),h=Math.min(size,height-row),x=clip[0]+col*dx,y=clip[3]-row*dy;
    const point=(u,v)=>toSource.forward([x+size*dx*u,y-size*dy*v]);
    const mode=await buildOrthoTile(canvas,null,size,false,{isCurrent:current,priority:0},{source:image,point,useDeviceLevels});
    check();if(mode==='fora')continue;
    let part=canvas;
    if(w!==size||h!==size){
      part=document.createElement('canvas');part.width=w;part.height=h;
      part.getContext('2d').drawImage(canvas,0,0,w,h,0,0,w,h);
    }
    parts.push({dataURL:part.toDataURL('image/png'),bb:[x,y-h*dy,x+w*dx,y],px:w,py:h});
  }
  return parts;
}

function layoutInvalidateOrtho(reason,redraw=true){
  S._loRenderEpoch=(S._loRenderEpoch||0)+1;S._loRenderId=(S._loRenderId||0)+1;
  S._lastSVG=null;S._lastOrthoDpi=0;S._lastOrthoRequestDpi=0;
  S._lastLayoutSource=null;S._lastLayoutSourceImage=null;S._lastLayoutNative=false;
  S._lastLayoutURL=null;S._lastLayoutSignature=null;S._orthoPx=null;
  clearTimeout(S._loOrthoTimer);
  if(typeof loBlobInvalida==='function')loBlobInvalida();
  const panel=document.getElementById('layout');
  if(redraw&&panel&&panel.style.display!=='none')S._loOrthoTimer=setTimeout(()=>buildLayout(),0);
}
function layoutDpiTarget(exporting=false,dpi=300){
  return exporting?Math.max(150,+dpi||300):Math.max(150,96*(S.loZoom||1)*Math.min(2,window.devicePixelRatio||1)*1.4);
}
function layoutSourceCurrent(){
  return S._lastLayoutSource===S.img&&S._lastLayoutSourceImage===(S.img&&S.img._img0)&&
    S._lastLayoutURL===(S.img&&S.img.url)&&
    S._lastLayoutSignature===JSON.stringify([!!S.orthoDispFull,S.workCRS,S._loRenderEpoch||0,layoutPresentationSignature()]);
}
// Um pixel do Layout representa uma posição no CRS da folha. A grade salva
// com o projeto pode ser apenas uma prévia; nunca define a área de leitura.
const layoutTerrainViews=new WeakMap();
function layoutUsesTerrain(r){
  return !!r?.d&&(topoMultirres(r)||topoEhElevacao(r))&&
    ['hipso','hipso_hs','hs','gray','solida','classes'].includes(r.style?.mode||'hipso');
}
function layoutTerrainBounds(r){
  const base=topoMultirres(r)&&S.rasters.find(q=>String(q.id)===String(r.src.baseRasterId));
  const d=(base&&!topoMultirres(base)?base:r).d;
  let b=rasterBounds(r,d);
  const crs=d.crs||(base||r).crs||d.srcCRS||S.workCRS,im=d._img0;
  if(im?.getBoundingBox){
    try{
      const native=Array.from(im.getBoundingBox());
      if(native.length===4&&native.every(Number.isFinite)&&native[2]>native[0]&&native[3]>native[1]){
        b=native;
        if(Number(im.getGeoKeys?.()?.GTRasterTypeGeoKey)===2){
          const dx=(b[2]-b[0])/(2*im.getWidth()),dy=(b[3]-b[1])/(2*im.getHeight());
          b=[b[0]-dx,b[1]+dy,b[2]-dx,b[3]+dy];
        }
      }
    }catch(e){/* Um TIFF sem extensão própria conserva a georreferência da grade do projeto. */}
  }
  return crs===S.workCRS?b:topoProjBounds(b,p=>reproj(crs,S.workCRS,...p));
}
function layoutTerrainKey(r,view,win,density){
  const key=[S.projectId,S.workCRS,S._loRenderEpoch||0,win.join(','),density,JSON.stringify(view.style),
    S.hsAmbient,r.d._sourceStats?.mn,r.d._sourceStats?.mx];
  function addSource(q){key.push(...topoIdentidadeParte(q),v3NativeSourceIdentity(q),q._rev,q._v3?.limId,q._tinAutoClip);}
  addSource(r);
  if(topoMultirres(r)){
    const refs=[{rasterId:r.src.baseRasterId,mode:'base'},...(r.src.operations||[])];
    for(const ref of refs){
      key.push(ref.rasterId,ref.mode);
      const src=S.rasters.find(q=>String(q.id)===String(ref.rasterId));if(src)addSource(src);
    }
  }
  return key;
}
async function layoutTerrainSources(r,current,missing){
  const parts=[];
  try{
    let items;
    try{items=topoMultirres(r)?topoComponentes(r):[{r,mode:'base'}];}
    catch(e){
      if(!profGradeValida(r.d))throw e;
      missing.add(e.message.replace(/[.]$/,''));
      return [topoPrepararParte({r,mode:'base'},{grid:r.d},current,false)];
    }
    for(const item of items){
      try{parts.push(await topoAbreParte(item,current));}
      catch(e){
        if(e.name==='AbortError')throw e;
        topoCheck(current);
        const src=item.r;
        if(src.originalSource||src.projectNativeSource||src.projectFile){
          const result=await window.GeoMineDriveOriginals?.restore({item:src,kind:'raster',automatic:true,interactive:false});
          topoCheck(current);
          if(result?.linked&&src.d?._img0){parts.push(await topoAbreParte(item,current));continue;}
        }
        if(!profGradeValida(src.d))throw e;
        missing.add('Localize o original de “'+src.name+'”');
        parts.push(topoPrepararParte(item,{grid:src.d},current,false));
      }
    }
    return parts;
  }catch(e){parts.forEach(p=>p.close?.());throw e;}
}
function layoutTerrainGrid(parts,win,density,preview=false){
  const base=parts[0],b=base.bounds;
  let left=Math.max(b[0],win[0]),right=Math.min(b[2],win[2]),
    bottom=Math.max(b[1],win[1]),top=Math.min(b[3],win[3]);
  if(right<=left||top<=bottom)return null;
  const present=parts.filter(p=>topoInterseca(p.bounds,[left,bottom,right,top]));
  const cell=Math.min(...present.map(p=>p.resolution));
  const spanX=right-left,spanY=top-bottom;
  // Uma figura pequena pode conservar cada célula até no zoom inicial.
  if(preview)density=Math.min(density,Math.sqrt(650000/(spanX*spanY)));
  else if(cell>0&&spanX*spanY/(cell*cell)<=1500000)density=Math.max(density,1/cell);
  const g=base.g,cy=g.csy||g.cs;
  if(parts.length===1&&!base.tin&&base.sameCRS){
    const x0=Math.max(0,Math.floor((left-g.xll)/g.cs)),x1=Math.min(g.nc,Math.ceil((right-g.xll)/g.cs));
    const y0=Math.max(0,Math.floor((bottom-g.yll)/cy)),y1=Math.min(g.nr,Math.ceil((top-g.yll)/cy));
    left=g.xll+x0*g.cs;right=g.xll+x1*g.cs;bottom=g.yll+y0*cy;top=g.yll+y1*cy;
    const w=Math.max(1,Math.min(x1-x0,Math.ceil((right-left)*density)));
    const h=Math.max(1,Math.min(y1-y0,Math.ceil((top-bottom)*density)));
    return {left,top,w,h,dx:(right-left)/w,dy:(top-bottom)/h};
  }
  if(cell>0)density=Math.min(density,(present.some(p=>p.tin)?2:1)/cell);
  const w=Math.max(1,Math.ceil(spanX*density)),h=Math.max(1,Math.ceil(spanY*density));
  return {left,top,w,h,dx:spanX/w,dy:spanY/h};
}
// A janela inclui um vizinho em cada lado para iluminar sem emendas. Uma
// escala regional pode abranger muitas células mesmo em um ladrilho pequeno.
async function layoutTerrainWindow(part,grid,x,y,w,h,values,stride,current){
  const point=(i,j)=>[grid.left+(i+.5)*grid.dx,grid.top-(j+.5)*grid.dy];
  const a=point(x,y+h-1),b=point(x+w-1,y);
  const pb=part.bounds,box=[Math.max(a[0],pb[0]),Math.max(a[1],pb[1]),Math.min(b[0],pb[2]),Math.min(b[1],pb[3])];
  if(box[0]>box[2]||box[1]>box[3])return;
  let at=part.at;
  if(!at&&!part.tin){
    const px=topoProjBounds(box,part.pix);
    if((Math.ceil(px[2])-Math.floor(px[0])+4)*(Math.ceil(px[3])-Math.floor(px[1])+4)>900000&&(w>1||h>1)){
      const horizontal=w>=h&&w>1,half=Math.floor((horizontal?w:h)/2);
      await layoutTerrainWindow(part,grid,x,y,horizontal?half:w,horizontal?h:half,values,stride,current);
      await layoutTerrainWindow(part,grid,horizontal?x+half:x,horizontal?y:y+half,horizontal?w-half:w,horizontal?h:h-half,values,stride,current);
      return;
    }
    at=await part.windowFor(box);
  }
  topoCheck(current);topoCheck(part.current);
  for(let j=y;j<y+h;j++){
    const north=grid.top-(j+.5)*grid.dy;
    let k=(j-stride.y)*stride.w+x-stride.x;
    for(let i=x;i<x+w;i++,k++){
      const z=part.sample(grid.left+(i+.5)*grid.dx,north,at);
      values[k]=part.mode==='base'?z:topoValor(values[k],z,part.mode);
    }
  }
}
function layoutTerrainSameKey(a,b){
  return a.length===b.length&&a.every((v,i)=>Object.is(v,b[i]));
}
async function layoutTerrainImage(r,view,win,density,key,current,preview=false){
  const old=layoutTerrainViews.get(r);
  if(old&&layoutTerrainSameKey(old.key,key))return old.data;
  const missing=new Set();
  if(preview&&!profGradeValida(r.d))return {images:[]};
  const parts=preview?[topoPrepararParte({r,mode:'base'},{grid:r.d},current,false)]:
    await layoutTerrainSources(r,current,missing);
  try{
    const grid=layoutTerrainGrid(parts,win,density,preview),images=[],classes=new Set();
    const warning=missing.size?'MDT em resolução de prévia. '+[...missing].join('. ')+'.':'';
    if(!grid)return {images,warning};
    const {left,top,dx,dy,w,h}=grid;
    const stats=r.d._sourceStats?.exact?r.d._sourceStats:r._st||rasterStats(r.d),range=stats.mx-stats.mn||1;
    const paint=rasterPainter(view,stats.mn,range),clip=rasterTileClipper(r);
    const ranges=view.style?.mode==='classes'&&view.style.classes?.length?view.style.classes:null;
    const exact=parts.length===1&&!ranges&&parts[0].tin,faceClip=parts[0].accept||clip;
    // Para uma vista regional, a grade de trabalho já pode superar a
    // densidade pedida no papel. Mantenha cada obra e seu recorte separados.
    const readers=parts.map(p=>{
      const d=p.r.d,cell=profResolucaoDaGrade(d,d.crs||p.r.crs||S.workCRS);
      return !p.at&&!p.tin&&profGradeValida(d)&&cell*2<Math.min(dx,dy)
        ?topoPrepararParte({r:p.r,mode:p.mode},{grid:d},current,false):p;
    });
    const split=w*h>3800000||Math.max(w,h)>4096;
    const pieceW=split?1536:w,pieceH=split?1024:h;
    const tile=document.createElement('canvas'),piece=document.createElement('canvas'),rgb=[0,0,0];
    let lastYield=performance.now();
    try{
      for(let y=0;y<h;y+=pieceH)for(let x=0;x<w;x+=pieceW){
        const width=piece.width=Math.min(pieceW,w-x),height=piece.height=Math.min(pieceH,h-y);
        const ctx=piece.getContext('2d');let covered=false;
        for(let row=0;row<height;row+=192)for(let col=0;col<width;col+=256){
          topoCheck(current);
          const u=x+col,v=y+row,tw=Math.min(256,width-col),th=Math.min(192,height-row);
          if(exact){
            tile.width=tw;tile.height=th;
            const xy=(i,j,p)=>{p[0]=left+(u+i)*dx;p[1]=top-(v+j)*dy;};
            if(rasterPintarFaces(tile.getContext('2d'),view,exact,stats.mn,range,xy,faceClip)){
              ctx.drawImage(tile,col,row);covered=true;
            }
          }else{
            const nc=tw+2,nr=th+2,z=new Float64Array(nc*nr).fill(NaN);
            const stride={x:u-1,y:v-1,w:nc},g={nc,nr,cs:dx,csy:dy,z};
            for(const p of readers)await layoutTerrainWindow(p,grid,u-1,v-1,nc,nr,z,stride,current);
            const im=ctx.createImageData(tw,th);
            for(let j=0;j<th;j++)for(let i=0;i<tw;i++){
              const k=(j+1)*nc+i+1;
              if(!Number.isFinite(z[k])||clip&&!clip(left+(u+i+.5)*dx,top-(v+j+.5)*dy)||!paint(g,k,z,rgb))continue;
              if(ranges){
                const hit=rasterClassRangeFind(ranges,z[k]);
                if(hit?.item.vis===false)continue;
                if(hit)classes.add(hit.index);
              }
              const off=4*(j*tw+i);im.data[off]=rgb[0];im.data[off+1]=rgb[1];im.data[off+2]=rgb[2];im.data[off+3]=255;
              covered=true;
            }
            ctx.putImageData(im,col,row);
          }
          if(performance.now()-lastYield>28){await new Promise(ok=>setTimeout(ok,0));lastYield=performance.now();}
        }
        if(covered){
          const url=piece.toDataURL('image/png');if(url==='data:,')throw Error('O navegador não conseguiu criar a imagem do MDT.');
          images.push({url,bounds:[left+x*dx,top-(y+height)*dy,left+(x+width)*dx,top-y*dy]});
        }
      }
    }finally{tile.width=tile.height=piece.width=piece.height=1;}
    topoCheck(current);for(const p of parts)topoCheck(p.current);
    const data={images,warning,classes:[...classes]};
    if(!preview&&!warning)layoutTerrainViews.set(r,{key,data});
    return data;
  }finally{parts.forEach(p=>p.close?.());}
}

async function buildLayout(options){
  options=options||{};
  const output=options.output;
  if(!output)window.GeoMineLayoutLive?.cancel();
  const baseInput=document.getElementById('loBasemap');if(!output&&baseInput&&!baseInput.value)baseInput.value=layoutBasemap();
  const renderId=output?(S._loRenderId||0):(S._loRenderId=(S._loRenderId||0)+1),epoch=S._loRenderEpoch||0,
    inputs=output?layoutGridInputsSignature():null,
    presentation=layoutPresentationSignature(),projectId=S.projectId,source=S.img,sourceImage=source&&source._img0,sourceURL=source&&source.url,
    exporting=options.exporting===true||!!S._exporting;
  const current=()=>S.projectId===projectId&&S.img===source&&(!source||(source._img0===sourceImage&&source.url===sourceURL))&&
    (output?output.origin.active():S._loRenderId===renderId&&(S._loRenderEpoch||0)===epoch&&layoutPresentationSignature()===presentation);
  let orthoDpi=0,orthoRequestDpi=0,orthoNative=false,orthoPx=null,refineOrtho=null;
  if(!output&&typeof loBlobInvalida==='function')loBlobInvalida();
  /* modo PROPOSTA: não é uma planta — desenha as páginas A4 da proposta
     comercial e sai. O mapa dela é capturado à parte, pelo modo Figura. */
  if((S.loMode||'fig')==='prop'){
    if(output)return {svg:propPaginasSVG()[0],paper:{PW:PROP_A4.W,PH:PROP_A4.H,mode:'prop',format:'a4p'},cacheKey:loBlobKey(),pdfKey:loPDFKey()};
    if(typeof propBuild==='function')propBuild();
    return;
  }
  const model=window.GeoMineLayoutLive?.model();
  const symbols=layoutCurrentSymbols();
  const mode=S.loMode||'fig';
  const gvn=(id,d)=>{const e=document.getElementById(id); const v=e?+e.value:NaN; return isFinite(v)?v:d;};
  const gcb=(id,d)=>{const e=document.getElementById(id); return e?e.checked:d;};
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  let paper=document.getElementById('loPaper').value;
  // modo A4·selo: papel escolhido no seletor próprio (guardado por prancha)
  if(mode==='a4'){
    const e=document.getElementById('loSeloPaper');
    // As abas têm formato fixo. Isso impede que o valor antigo salvo numa
    // prancha transforme o A3 novamente em retrato.
    if(S.loPranchaFormato==='a3') paper='a3l';
    else if(S.loPranchaFormato==='a4') paper='a4p';
    else paper=(e && PAPER[e.value])? e.value : 'a4p';
    if(!output&&e&&e.value!==paper) e.value=paper;
  }
  let scale=Math.max(100,Math.min(100000000,+document.getElementById('loScale').value||5000));
  const gridRaw=document.getElementById('loGrid'); const gridV=gridRaw? +gridRaw.value : 500;
  let gridM=(isFinite(gridV) && gridV>0)? gradeDegrau(gridV) : (gridV===0? 0 : 500);   // 0 = grade desligada
  const scaleAuto=gcb('loScaleAuto',gcb('loFitW',true));
  const gridAuto=gcb('loGridAuto',true);
  const title=document.getElementById('loTitle').value;
  const sub=document.getElementById('loSub').value;
  if(!output)layoutViewControlsSync();
  const crs=S.workCRS; const isGeo=/4326|4674|4618/.test(crs);
  const wrap=document.getElementById('sheetWrap');

  // ---- fatores de escala visual ----
  const legSc =clamp(gvn('loLegSc',0.7),0.5,3);   // tamanho GERAL da legenda
  const legFS =clamp(gvn('loLegFS',1),0.7,3)*legSc;   // fonte da legenda
  const symFS =clamp(gvn('loSym',1),0.7,4)*legSc;     // símbolos da legenda
  const legRowSpacing=clamp(gvn('loLegRowSpacing',1),0.5,2.5);
  const legColGap=clamp(gvn('loLegColGap',4),0,20);   // vão entre colunas (mm)
  const mapSym=clamp(gvn('loMapSym',1),0.7,4);  // pontos e linhas no mapa
  /* A quadrícula tem tamanho próprio, independente da caixa/texto da legenda. */
  const coordFS=layoutCoordFontFactor(document.getElementById('loCoordFS')?.value,gvn('loLegFS',1),legSc);
  const txtFS=legFS;
  const barTextFS=clamp(gvn('loBarFS',1),0.5,3);
  const barLengthScale=clamp(gvn('loBarSc',0.7),0.3,1.5); // comprimento desejado da régua
  const cartFS=clamp(gvn('loCartFS',1),0.5,3)*txtFS;  // fonte da cartela (selo da figura)
  const titFS=clamp(gvn('loTitFS',1),0.4,1.6);        // multiplicador só do TÍTULO da cartela
  const showCoords=gcb('loCoords',true);
  /* Os quatro lados são independentes. Os padrões repetem a apresentação
     histórica do CCMGIS (topo, esquerda e direita); a borda inferior passa a
     ser uma opção explícita do usuário. */
  const coordTop   =showCoords&&gcb('loCoordTop',true);
  const coordBottom=showCoords&&gcb('loCoordBottom',false);
  const coordLeft  =showCoords&&gcb('loCoordLeft',true);
  const coordRight =showCoords&&gcb('loCoordRight',true);
  const showCart  =(mode==='a4')?true:gcb('loCart',true);
  const showMapElements=!symbols.hideLegendScaleNorth;
  const wantLeg=showMapElements&&gcb('loLegend',true);
  const north=showMapElements&&symbols.north!=='none'?layoutNorthDrawing(symbols.north,S.loIdioma==='en'):null;
  const legendNorth=north?.compact||north;
  const headerNorthScale=height=>legendNorth?Math.min(5.2,height-1.4)/legendNorth.h:0;
  function compassSVG(drawing,x,y,k,anchor){
    return `<g data-layout-role="compass" data-model="${symbols.north}" data-anchor="${anchor}" aria-label="Rosa dos ventos" transform="translate(${x.toFixed(3)} ${y.toFixed(3)}) scale(${k})" font-family="Signika, sans-serif" font-weight="700" font-size="3" fill="#111" stroke="#fff" stroke-width=".55" paint-order="stroke fill">${drawing.svg}</g>`;
  }
  function legendCompass(x,y,width,headerHeight){
    if(!legendNorth)return '';
    const k=headerNorthScale(headerHeight);
    const left=x+width-2-legendNorth.w*k,top=y+Math.min(1.1,(headerHeight-legendNorth.h*k)/2);
    return compassSVG(legendNorth,left,top,k,'legend');
  }
  const legOut    =(mode!=='a4') && wantLeg && gcb('loLegOut',false);
  const legPosEl=document.getElementById('loLegPos'), legPosRaw=legPosEl?legPosEl.value:'auto';
  const legPos=['br','bl','tr','tl'].includes(legPosRaw)?legPosRaw:'br';

  // extensão em CRS de trabalho: vetores + rasters (MDE) + ortofoto
  let minE=Infinity,minN=Infinity,maxE=-Infinity,maxN=-Infinity;
  const grow=(e,n)=>{ if(e<minE)minE=e; if(n<minN)minN=n; if(e>maxE)maxE=e; if(n>maxN)maxN=n; };
  /* Vetor é conteúdo cartográfico completo: raster e ortofoto são opcionais.
     A rotina antiga aceitava somente `visible === true` e achatava a geometria
     apenas um nível; projetos antigos (visible indefinido) e MultiLineString /
     MultiPolygon mais aninhados ficavam sem extensão e o Layout dizia que não
     havia nada para plotar. Percorremos agora qualquer profundidade e seguimos
     a regra global do CCMGIS: só `visible === false` significa desligado. */
  const growGeom=(L,g)=>{
    if(!Array.isArray(g))return;
    if(g.length>=2&&isFinite(+g[0])&&isFinite(+g[1])){
      const c=reproj(L.crs,crs,+g[0],+g[1]);
      if(isFinite(c[0])&&isFinite(c[1]))grow(c[0],c[1]);
      return;
    }
    g.forEach(q=>growGeom(L,q));
  };
  (model?.layers||S.layers).filter(L=>L.visible!==false).forEach(L=>(L.features||[]).forEach(f=>{
    if(!f.geom||!featureVisible(L,f))return;
    growGeom(L,f.geom);
  }));
  const meshExtent=typeof window!=='undefined'&&window.GeoMineGeology?.meshViews?.extent3D();
  if(meshExtent){grow(meshExtent.xmin,meshExtent.ymin);grow(meshExtent.xmax,meshExtent.ymax);}
  const rasVis=(model?.rasters||S.rasters||[]).filter(r=>r.visible!==false);
  rasVis.forEach(r=>{ const b=layoutUsesTerrain(r)&&!rasterClipRings(r)?.length?layoutTerrainBounds(r):rasterVisibleBounds(r); grow(b[0],b[1]); grow(b[2],b[3]); });
  const plotImg=model?model.img:S.img;
  const imgVis=(plotImg&&plotImg.url&&plotImg.b&&plotImg.visible!==false);
  if(imgVis){ const b=layoutOrthoBoundsWork(plotImg,crs); grow(b[0],b[1]); grow(b[2],b[3]); }
  if(!isFinite(minE)){
    if(output)throw new Error('Ligue ao menos uma camada, superfície ou ortofoto no Layout.');
    const status=document.getElementById('loBaseStatus');if(status)status.textContent='';
    S._lastSVG=null;S._loPlotCatalog=null;S._lastSVGRevision=(S._lastSVGRevision||0)+1;window.GeoMineLayoutLive?.rendered();wrap.innerHTML='<div style="padding:40px;color:#888">Nada visível para plotar — ligue ao menos uma camada, raster ou a ortofoto.</div>'; return; }
  const padPct=clamp(gvn('loPad',4),0,30)/100;
  const spanEData=((maxE-minE)||50)*(1+padPct), spanNData=((maxN-minN)||50)*(1+padPct);

  let mmPerM=1000/scale;                    // mm de papel por metro de terreno

  // ---- legenda: itens e caixa (dimensionados ANTES do papel) ----
  const legIt = legOut ? legendItems(null,model) : [];
  const LG={
    pad:3.0*Math.max(1,legFS*0.85),
    row:Math.max(6.2*legFS, 4.0*symFS+2.0),
    sw:8.2*symFS, sh:4.0*symFS,
    ind:4.2*legFS, tit:7.4*legFS,
    fTit:4.1*legFS, fGrp:3.7*legFS, fHdr:3.5*legFS, fItm:3.5*legFS
  };
  /* Mede exatamente a fonte usada no SVG. Contar caracteres superestimava
     letras estreitas e, pior, preservava a largura anterior mesmo depois de
     quebrar um rótulo em duas linhas — origem do grande vazio à direita. */
  try{ if(exporting) await fontesProntas(); }catch(_e){}
  if(!current())return false;
  const legMeasureCtx=(()=>{
    try{return document.createElement('canvas').getContext('2d');}
    catch(_e){return null;}
  })();
  const legTextW=(valor,fs,peso=400)=>{
    const texto=String(valor==null?'':valor);
    if(!texto)return 0;
    if(legMeasureCtx){
      legMeasureCtx.font=`${peso} ${(fs*96/25.4).toFixed(3)}px Signika, sans-serif`;
      return legMeasureCtx.measureText(texto).width*25.4/96;
    }
    return texto.length*fs*0.52*(peso>=600?1.04:1);
  };
  const legWrap=(valor,maxW,fs,peso=400)=>{
    const palavras=String(valor==null?'':valor).trim().split(/\s+/).filter(Boolean);
    if(!palavras.length)return [''];
    const linhas=[]; let atual='';
    const quebraPalavra=palavra=>{
      const partes=[]; let parte='';
      for(const ch of Array.from(palavra)){
        const teste=parte+ch;
        if(parte&&legTextW(teste,fs,peso)>maxW){partes.push(parte);parte=ch;}
        else parte=teste;
      }
      if(parte)partes.push(parte);
      return partes.length?partes:[''];
    };
    for(const palavra of palavras){
      const teste=atual?`${atual} ${palavra}`:palavra;
      if(legTextW(teste,fs,peso)<=maxW){atual=teste;continue;}
      if(atual){linhas.push(atual);atual='';}
      if(legTextW(palavra,fs,peso)<=maxW){atual=palavra;continue;}
      const partes=quebraPalavra(palavra);
      linhas.push(...partes.slice(0,-1)); atual=partes.at(-1)||'';
    }
    if(atual)linhas.push(atual);
    return linhas.length?linhas:[''];
  };
  const legTitle=loT('LEGENDA');
  const legendHeaderHeight=LG.pad+LG.tit-1.4;
  const northSpace=legendNorth?legendNorth.w*headerNorthScale(legendHeaderHeight)+1.5:0;
  const legendHeaderWidth=legTextW(legTitle,LG.fTit,700)+Math.max(0,legTitle.length-1)*0.3+northSpace;
  const legItemW=it=>{
    const ind=(it.indent||0)*LG.ind;
    const fs=it.grp?LG.fGrp:(it.header?LG.fHdr:LG.fItm);
    const peso=it.grp?700:(it.header?600:400);
    const texto=legTextW(it.label,fs,peso);
    const simbolo=(it.grp||it.header)?0:(LG.sw+2.2);
    return ind+simbolo+texto;
  };
  const legConteudo=legIt.reduce((w,it)=>Math.max(w,legItemW(it)),Math.max(15,legendHeaderWidth));
  LG.w=Math.max(24,LG.pad*2+legConteudo+0.8);
  const lineHeight=fs=>fs*1.18;
  function legendSampleHeight(it,swatch,point,stroke){
    if(it.grp||it.header)return 0;
    if(it.kind==='pt')return point;
    if(it.kind==='line'&&(!it.arrowEnd||it.arrowEnd==='none'))return stroke;
    return swatch+stroke;
  }
  function figureLegendRowHeight(it,fs,stroke,count=1){
    const text=count*lineHeight(fs),sample=!it.grp&&!it.header;
    const normal=Math.max(LG.row,sample?LG.sh+stroke+1:0,text+(it.grp?1.6:1));
    const ink=legendSampleHeight(it,LG.sh,3.6*symFS,stroke);
    return Math.max(normal*legRowSpacing,text+(it.grp?1.6:0.3),ink+0.3);
  }
  // A faixa lateral reserva a altura dos itens antes de calcular o papel automático.
  const rowsHeight=legRowSpacing===1?legIt.length*LG.row:legIt.reduce((sum,it)=>
    sum+figureLegendRowHeight(it,it.grp?LG.fGrp:it.header?LG.fHdr:LG.fItm,plotStrokeWidth(it.weight??1,symFS)),0);
  LG.h=LG.pad*2+LG.tit+rowsHeight;

  // ---- margens (mm) ----
  // A4·selo: margens de impressão — direita 25 mm (encadernação), demais 7 mm
  // Figura: margem definida pelo usuário (0 = sem borda branca) + espaço p/ coordenadas
  const marU=(mode==='a4'?0:clamp(gvn('loMar',0),0,25));
  const coordBand=(showCoords && !isGeo)? layoutCoordBand(coordFS) : 0;   // acompanha o texto das coordenadas
  const lblX=coordBand;   // reserva lateral
  const lblY=coordBand;   // reserva horizontal
  const mL=(mode==='a4'? 25 : marU+(coordLeft?lblX:0));
  const mR=(mode==='a4'? 7  : marU+(coordRight?lblX:0));
  const mT=(mode==='a4'? 7+(coordTop?lblY:0) : marU+(coordTop?lblY:0));
  /* Na prancha o selo começa logo abaixo do mapa; ao ligar a coordenada
     inferior, reservamos uma faixa adicional acima dele. */
  const marB=(mode==='a4'? 7+(coordBottom?lblY:0) : marU+(coordBottom?lblY:0));
  const CART_H=(mode==='a4'? 16 : (showCart? 16*cartFS : 0));   // cartela cresce com a fonte
  const gapLeg=(legOut && legIt.length)? 2.0 : 0;
  let legCol=(legOut && legIt.length)? LG.w : 0;

  let PW,PH,mapW,mapH,seloH;
  if(mode!=='a4' && paper==='auto'){
    // papel ajustado ao dado: sem excesso de espaço branco
    const spanE=spanEData, spanN=spanNData;
    // ---- A LARGURA DA FIGURA É FIXA (a que o usuário pediu, em mm) ----
    // A escala não muda o tamanho do papel: muda o ZOOM dentro dele — quanto
    // terreno cabe na mesma largura, ou seja, quanto detalhe aparece.
    const fitW=scaleAuto||gcb('loFitW',false);
    const figW=clamp(gvn('loFigW',160),60,420);
    const figH=clamp(gvn('loFigH',0),0,420);      // 0 = altura automática
    const usable=Math.max(30, figW-mL-mR-gapLeg-legCol);
    mapW=usable;                                   // largura do mapa: fixa
    if(fitW){
      // "Ajustar pela largura": calcula a escala que faz o dado caber exatamente
      // nessa largura (arredondada p/ valor cheio). Serve de ponto de partida.
      scale=Math.min(10000000,niceScale(spanE*1000/usable));
      mmPerM=1000/scale;
      const sIn=document.getElementById('loScale');
      if(!output&&sIn&&+sIn.value!==scale) sIn.value=scale;
    }
    // com fitW desligado, mmPerM já veio da escala digitada → zoom livre:
    //   1:2.000 numa figura de 160 mm  ->  ~288 m de terreno (muito detalhe)
    //   1:10.000 na mesma figura       -> ~1.440 m de terreno (visão geral)
    // altura: 0 = automática (mantém a proporção do dado); >0 = altura TOTAL em mm
    const aspecto = (spanN>0 && spanE>0) ? (spanN/spanE) : 0.72;
    mapH = figH>0 ? clamp(figH-mT-CART_H-marB, 30, 900)
                  : clamp(mapW*aspecto, 40, 900);
    // legenda em faixa lateral: só estica a figura quando a altura é automática
    if(legOut && legIt.length && figH<=0) mapH=Math.max(mapH, Math.min(LG.h,900));
    PW=mL+mapW+gapLeg+legCol+mR;
    PH=mT+mapH+CART_H+marB;
    seloH=0;
  } else {
    const [pw,ph]=PAPER[paper]||PAPER.a4l;
    PW=pw; PH=ph;
    // O selo original do A4 retrato ocupa metade dos 178 mm úteis: 89 mm.
    // A3 mantém a altura; sua largura cresce para reservar a logo contratante.
    const seloW=(mode==='a4'? 89 : 0);
    seloH=(mode==='a4'? seloW*(380/800) : 0);
    const mB=(mode==='a4'? seloH+marB : CART_H+marB);
    mapH=PH-mT-mB;                                 // moldura encosta no selo/cartela (sem vão)
    /* Em papel fixo, uma legenda externa alta pode encolher para caber. A
       coluna reservada acompanha o mesmo fator, evitando uma faixa vazia à
       direita entre a caixa já reduzida e a borda da folha. */
    if(mode!=='a4'&&legOut&&legIt.length&&LG.h>mapH&&mapH>0)
      legCol=LG.w*Math.max(0.55,mapH/LG.h);
    mapW=PW-mL-mR-gapLeg-legCol;
    if(scaleAuto){
      scale=Math.min(10000000,niceScale(Math.max(spanEData*1000/Math.max(1,mapW),spanNData*1000/Math.max(1,mapH))));
      mmPerM=1000/scale;
      const sIn=document.getElementById('loScale');if(!output&&sIn)sIn.value=scale;
    }
  }
  const spanE_max=mapW/mmPerM, spanN_max=mapH/mmPerM;
  if(gridAuto&&gridM>0){
    gridM=gradeDegrau(spanE_max/6,true);
    if(!output&&gridRaw)gridRaw.value=gridM;
  }else if(!output&&gridRaw&&gridM>0&&+gridRaw.value!==gridM){
    gridRaw.value=gridM;
  }
  // centro dos dados
  const cE=S.loCenter?S.loCenter[0]:(minE+maxE)/2;
  const cN=S.loCenter?S.loCenter[1]:(minN+maxN)/2;
  // ajustar escala se dados não couberem? Mantemos escala fixa e centralizamos.
  const x0=cE-spanE_max/2, x1=cE+spanE_max/2, y0=cN-spanN_max/2, y1=cN+spanN_max/2;
  const sx=e=>mL+(e-x0)*mmPerM, sy=n=>mT+(y1-n)*mmPerM; // y invertido
  if(!output)S._loT={x0,y1,mmPerM,mL,mT,mapW,mapH,PW,PH}; // p/ o modo 🎯 centro
  const mapBounds=[x0,y0,x1,y1],terrainDpi=layoutDpiTarget(exporting,options.dpi),terrainWarnings=new Set();
  let terrainVisible=false;
  const terrainReads=[];
  const candidates=layoutPlotCandidates(mapBounds,model);
  let plotCatalog={keys:new Set(),classKeys:candidates.classKeys,featureStyles:candidates.featureStyles,bounds:candidates.bounds};
  const dimEl=document.getElementById('loDims');
  const paperLabel={a4p:'A4 retrato',a4l:'A4 paisagem',a3p:'A3 retrato',a3l:'A3 paisagem'}[paper]||paper.toUpperCase();
  let dim = mode==='a4'
    ? `Prancha ${paperLabel} · ${PW} × ${PH} mm · escala 1:${scale}`
    : `Figura ${PW.toFixed(0)} × ${PH.toFixed(0)} mm · mapa ${mapW.toFixed(0)} × ${mapH.toFixed(0)} mm · escala 1:${scale}`;
  if(S._orthoPx){
    const gsd=(mapW/mmPerM)/S._orthoPx;                    // metros por pixel na figura
    dim += ` · ortofoto ${S._orthoPx} px (${(gsd*100).toFixed(0)} cm/px)`;
  }
  if(!output&&dimEl)dimEl.textContent = dim;
  // Fonte única para exportação: dimensões e formato EXATOS do layout aberto.
  // O PDF não volta a consultar o seletor nem dados antigos da prancha.
  const sheetPaper={PW,PH,mode,format:paper};
  if(!output)S._loPaper=sheetPaper;

  const NS='http://www.w3.org/2000/svg';
  const fontCSS=exporting?await signikaCSS():(S._signikaCSS||'');
  if(!current())return false;
  /* A fonte padrão é herdada do SVG. Uma regra em todos os <text> teria
     prioridade sobre font-family de cada rótulo, ocultando a fonte colada. */
  let svg=`<svg xmlns="${NS}" width="${PW}mm" height="${PH}mm" viewBox="0 0 ${PW} ${PH}" style="background:#fff;font-family:'Signika',sans-serif">`;
  svg+=`<style>${fontCSS}</style>`;
  svg+=`<rect x="0" y="0" width="${PW}" height="${PH}" fill="#fff"/>`;
  // clip do mapa
  svg+=`<defs><clipPath id="mapclip"><rect x="${mL}" y="${mT}" width="${mapW}" height="${mapH}"/></clipPath></defs>`;
  /* O conteúdo do mapa fica num grupo próprio dentro do recorte: o arrasto
     no Layout desloca esse grupo na hora e a folha só é refeita ao soltar. */
  svg+=`<g clip-path="url(#mapclip)"><g id="loMapContent">`;

  // Mapa-base próprio da prancha; não depende da visibilidade do painel 2D.
  const wantSat=document.getElementById('loSat').checked&&layoutBasemap()!=='Sem fundo';
  let baseCapture=null,baseRefresh=null;
  const baseName=layoutBasemap(),baseTarget=Math.round(mapW/25.4*layoutDpiTarget(exporting,options.dpi));
  const baseImage=capture=>{
    if(!capture?.dataURL)return '';
    const b=capture.b;
    return `<image data-layout-basemap="${esc(baseName)}" href="${capture.dataURL}" x="${sx(b[0]).toFixed(2)}" y="${sy(b[3]).toFixed(2)}" width="${((b[2]-b[0])*mmPerM).toFixed(2)}" height="${((b[3]-b[1])*mmPerM).toFixed(2)}" preserveAspectRatio="none"/>`;
  };
  const readBase=(target,cached)=>{
    const read=()=>captureBasemap(x0,y0,x1,y1,crs,target,baseName,{
      tolerante:true,soGuardada:cached,isCurrent:output?.origin.active
    });
    return output?output.asset(cached?'base-preview':'base-print',[baseName,crs,x0,y0,x1,y1,target],read):read();
  };
  if(wantSat){
    /* O fundo que não veio (inteiro ou em parte) não derruba a folha: ela é
       desenhada sem ele, ou com o que veio, e o aviso aparece. Vale para a
       tela e para a saída (Copiar, PNG, PDF, SVG): a figura copiada é a que a
       tela mostra. Exigir o fundo completo só na saída fazia o Copiar falhar
       justamente quando a folha já estava visível e aceita. */
    try{
      baseCapture=await readBase(baseTarget,!exporting);
      if(!exporting&&!baseCapture){
        baseRefresh={x0,y0,x1,y1,crs,target:baseTarget,base:baseName};
        const previous=S._loLastBasemap;
        if(previous?.base===baseName&&previous.crs===crs)baseCapture=previous.capture;
      }
    }
    catch(error){
      if(!current())return false;
      baseCapture={dataURL:null,aviso:error.message||String(error)};
    }
    if(!current())return false;
    if(exporting&&baseCapture&&baseCapture.aviso){
      /* A alta resolução do fundo não veio inteira: se a captura da tela está
         completa e guardada, a saída usa essa (fundo sem buracos, em resolução de tela). */
      let tela=null;
      try{tela=await readBase(Math.round(mapW/25.4*layoutDpiTarget(false)),true);}catch(_){}
      if(!current())return false;
      if(tela&&tela.dataURL&&!tela.aviso)baseCapture={dataURL:tela.dataURL,b:tela.b,avisoSaida:'Fundo em resolução de tela nesta saída: os tiles de alta resolução não carregaram.'};
    }
    if(!output&&baseCapture?.dataURL)S._loLastBasemap={base:baseName,crs,capture:baseCapture};
  }
  svg+='<g data-layout-role="basemap">'+baseImage(baseCapture)+'</g>';
  // Mantém no Layout/exportação a mesma máscara poligonal escolhida no mapa.
  // O WMS continua sendo uma imagem, mas o SVG limita sua pintura exatamente
  // aos anéis da camada poligonal, inclusive respeitando eventuais furos.
  function layoutWmsClip(w){
    const Lp=w&&w.clipLayerId&&(model?.layers||S.layers||[]).find(L=>String(L.id)===String(w.clipLayerId));
    if(!Lp||Lp.gtype!=='polygon') return '';
    let d='';
    const anel=g=>{
      if(!Array.isArray(g)||g.length<3) return;
      if(Array.isArray(g[0])&&typeof g[0][0]==='number'){
        const q=g.map(p=>reproj(Lp.crs||crs,crs,+p[0],+p[1]));
        if(q.length<3) return;
        d+=q.map((p,i)=>(i?'L':'M')+sx(p[0]).toFixed(3)+' '+sy(p[1]).toFixed(3)).join('')+'Z';
      }else g.forEach(anel);
    };
    (Lp.features||[]).forEach(f=>anel(f.geom));
    if(!d) return '';
    const id='wmsLayoutClip_'+String(w.id||w.layers||'camada').replace(/[^\w-]/g,'');
    svg+=`<defs><clipPath id="${id}"><path d="${d}" fill-rule="evenodd" clip-rule="evenodd"/></clipPath></defs>`;
    return id;
  }

  function drawWms(w){
    try{
      const wu=layoutWmsUrl(w,x0,y0,x1,y1,crs,mapW*8,mapH*8);
      const clipId=layoutWmsClip(w);plotCatalog.keys.add('W:'+w.id);
      svg+=`<image href="${esc(wu)}" x="${mL}" y="${mT}" width="${mapW}" height="${mapH}" `+
        `${clipId?'clip-path="url(#'+clipId+')" ':''}opacity="${Math.max(0,Math.min(1,Number(w.opacity??0.85)))}" preserveAspectRatio="none"/>`;
    }catch(e){ console.warn('WMS no layout:',w.name||w.layers,e.message); }
  }

  // defs de hachura para o layout (por cor sob demanda, escala mm)
  const hatchDefs={}; // key -> svg string
  function layoutHatch(hatch,color,spacing,weight,angle){
    if(hatch==='solid'||hatch==='none'||!hatch) return null;
    const tpl=PATTERN_TPL[hatch]; if(!tpl) return null;
    const hs=Math.max(.25,Math.min(8,+spacing||1));
    const id='lh_'+hatch+'_'+color.replace('#','')+'_'+String(hs).replace('.','_')+hatchVariantKey(weight,angle);
    if(!hatchDefs[id]){
      const k=0.45*hs; // espaçamento do tile em mm
      hatchDefs[id]=`<pattern id="${id}" width="${(tpl.w*k).toFixed(2)}" height="${(tpl.h*k).toFixed(2)}" patternUnits="userSpaceOnUse"${hatchRotateAttr(angle)}><g transform="scale(${k})">${hatchBodyAtSpacing(tpl,color,hs,weight)}</g></pattern>`;
    }
    return id;
  }
  function plotStrokeWidth(weight,scale){
    const n=Number(weight);
    return Number.isFinite(n)&&n>0?Math.max(.04,n*.3*scale):0;
  }
  function legendLineSample(it,x,y,length,maxArrow){
    const width=Number(plotStrokeWidth(it.weight??1,symFS).toFixed(2));
    const color=it.stroke||it.color,dash=width&&it.dash?escalaDash(it.dash,width):'';
    let sample=`<line x1="${x.toFixed(2)}" y1="${y.toFixed(2)}" x2="${(x+length).toFixed(2)}" y2="${y.toFixed(2)}" stroke="${esc(color)}" stroke-width="${width}"${dash?` stroke-dasharray="${dash}"`:''}/>`;
    if(window.GeoMineLineArrows&&width>0){
      const arrow={...it,arrowSize:Math.min(maxArrow,(+it.arrowSize||3))};
      sample+=GeoMineLineArrows.svg([x,y],[x+length,y],arrow,color,width,symFS);
    }
    return sample;
  }
  function legendPolygonSample(it,x,y,sw,sh,nominalWidth){
    const hid=layoutHatch(it.hatch,it.color,it.hatchScale,it.hatchWeight,it.hatchAngle);
    const fill=it.hatch==='none'||legendPolyHollow(it)?'none':hid?`url(#${hid})`:it.color;
    const opacity=fill==='none'?0:it.hatch&&it.hatch!=='solid'?1:0.7;
    const width=Number((it.weight==null?nominalWidth:plotStrokeWidth(it.weight,symFS)).toFixed(2));
    const dash=width&&it.dash?escalaDash(it.dash,width):'';
    return `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${sw.toFixed(2)}" height="${sh.toFixed(2)}" fill="${fill}" fill-opacity="${opacity}" `+
      `stroke="${width?(it.stroke||it.color):'none'}" stroke-width="${width}"${dash?` stroke-dasharray="${dash}"`:''}/>`;
  }
  // SVG de uma camada vetorial (extraído para poder intercalar com os rasters)
  /* Normaliza Point/MultiPoint para a plotagem. A maior parte dos importadores
     grava [[x,y]], mas ferramentas antigas e alguns projetos salvos também
     possuem [x,y] ou níveis adicionais de agrupamento. O mapa 2D consegue
     tolerar parte dessas variantes; o Layout antes tentava ler um número como
     se fosse um par e produzia coordenadas NaN, embora a camada continuasse
     aparecendo corretamente na legenda. */
  function layoutPointCoords(geom,out){
    out=out||[];
    if(!Array.isArray(geom))return out;
    if(geom.length>=2 && Number.isFinite(+geom[0]) && Number.isFinite(+geom[1])){
      out.push([+geom[0],+geom[1]]);return out;
    }
    geom.forEach(g=>layoutPointCoords(g,out));
    return out;
  }
  function verticesDoPerfilNaPrancha(L,f,desenha,trecho){
    if(L.gtype!=='line'||!profEixoSalvo(f))return;
    const geoms=Array.isArray(f.geom?.[0]?.[0])?f.geom:[f.geom];
    const partes=geoms.map(g=>layoutPointCoords(g));
    const decor=trecho&&f.profileDecor?profDadosDecoracao(L,f):null;
    const base=decor?null:profNomesDosVertices(f,partes.reduce((s,p)=>s+p.length,0));
    const nomes=decor?.vertices||(trecho?base.map((nome,i)=>profNomeDaEstaca(nome,i,base.length)):base);
    let k=0;
    for(const [ip,parte] of partes.entries()){
      const pontos=parte.map(([x,y])=>{
        const p=reproj(L.crs,crs,x,y);
        return p&&Number.isFinite(p[0])&&Number.isFinite(p[1])?[sx(p[0]),sy(p[1])]:null;
      });
      const normais=profNormaisDosVertices(pontos);
      pontos.forEach((p,i)=>{
        const nome=nomes[k++],a=i?pontos[i-1]:null,texto=decor?.trechos[ip]?.[i-1];
        if(a&&p&&texto){
          const dx=p[0]-a[0],dy=p[1]-a[1],x=(p[0]+a[0])/2,y=(p[1]+a[1])/2;
          if((dx||dy)&&x>=mL&&x<=mL+mapW&&y>=mT&&y<=mT+mapH)trecho(x,y,texto,profAnguloLegivel(dx,dy));
        }
        if(p&&p[0]>=mL&&p[0]<=mL+mapW&&p[1]>=mT&&p[1]<=mT+mapH)desenha(p[0],p[1],nome,normais[i]);
      });
    }
  }

  function svgDaCamada(L,soPontos){
    /* A geometria de cada camada é composta na posição exata da pilha. O
       argumento apenas seleciona o ramo pontual; ele não muda mais o z-order. */
    if((L.gtype==='point')!==!!soPontos)return '';
    if(typeof window!=='undefined'&&window.GeoMineGeology?.meshViews?.isLayer(L))return window.GeoMineGeology.meshViews.renderLayout(L,{
      x:mL,y:mT,width:mapW,height:mapH,x0,y0,x1,y1,mapSym,
      dpi:exporting?layoutDpiTarget(true,options.dpi||300):layoutDpiTarget(false)
    });
    let s='';
    L.features.forEach(f=>{ if(!candidates.features.get(L.id)?.has(f))return;
      const st=featureStyle(L,f);
      const col=st.color;
      const scol=st.stroke||st.color;
      /* Espessura zero significa literalmente SEM contorno. A soma fixa de
         0,15 mm usada antes ressuscitava a borda no Layout. Valores entre
         zero e um continuam válidos e recebem apenas um mínimo visual de
         0,04 mm para sobreviver à rasterização da prévia/PDF. */
      const w=plotStrokeWidth(st.weight,mapSym);
      if(L.gtype==='point'){
        if(window.GeoMineGeology?.boreholePlan)
          s+=GeoMineGeology.boreholePlan.svg(L,f,st,(x,y)=>{
            const c=reproj(L.crs,crs,x,y);return c?[sx(c[0]),sy(c[1])]:null;
          },mapSym);
        const ps=ptStyleOf(L,f,st);
        const mm=(ps.size/14)*3.4*mapSym;
        layoutPointCoords(f.geom).forEach(pt=>{
          const c=reproj(L.crs,crs,pt[0],pt[1]);
          if(!c || !Number.isFinite(+c[0]) || !Number.isFinite(+c[1]))return;
          const px=sx(+c[0]),py=sy(+c[1]);
          if(!Number.isFinite(px)||!Number.isFinite(py))return;
          /* Usa exatamente a mesma biblioteca de símbolos do Mapa 2D e da
             legenda, inclusive para o círculo simples. O atalho antigo tinha
             regra própria de contorno e fazia pontos brancos/vazados ou com
             espessura zero desaparecerem somente na prancha. */
          s+=ptPlotSVG(ps, col||'#ffffff', scol||col||'#111111', st.weight, px, py, mm);
        }); }
      else { const rings=layoutGeometryPaths(f.geom,L.crs);
        const paths=L.gtype==='polygon'?[rings]:rings.map(r=>[r]);
        paths.forEach(group=>{
          const d=group.map(r=>r.map((c,i)=>(i?'L':'M')+sx(c[0]).toFixed(2)+' '+sy(c[1]).toFixed(2)).join(' ')+(L.gtype==='polygon'?' Z':'')).join(' ');
          let fill='none',fo=0;
          if(L.gtype==='polygon'&&st.hatch!=='none'){const hid=layoutHatch(st.hatch,col,st.hatchScale,st.hatchWeight,st.hatchAngle);fill=hid?`url(#${hid})`:col;fo=hid&&!st.absoluteFillOpacity?1:st.fill;}
          const contactCaps=st.contactHalo?'stroke-linejoin="round" stroke-linecap="round"':'';
          if(st.contactHalo&&w>0)s+=`<path d="${d}" fill="none" stroke="${st.contactHalo}" stroke-width="${plotStrokeWidth(st.weight+2,mapSym)}" ${contactCaps} ${st.dash?'stroke-dasharray="'+escalaDash(st.dash,w)+'"':''}/>`;
          s+=`<path d="${d}" ${contactCaps} fill="${fill}" fill-rule="evenodd" fill-opacity="${fo}" ${st.absoluteFillOpacity?'stroke-opacity="'+L.sym.opacity+'"':''} stroke="${w>0?scol:'none'}" stroke-width="${w}" ${w>0&&st.dash?`stroke-dasharray="${escalaDash(st.dash,w)}"`:''}/>`;
          const r=group[0];
          if(L.gtype==='line'&&window.GeoMineLineArrows){
            const t=GeoMineLineArrows.terminal(r);
            if(t){const a=t.a,b=t.b;
              s+=GeoMineLineArrows.svg([sx(a[0]),sy(a[1])],[sx(b[0]),sy(b[1])],st,scol,w,mapSym,[mL,mT,mL+mapW,mT+mapH]);}
          }
        }); }
      verticesDoPerfilNaPrancha(L,f,(x,y,nome,n)=>{
        const dx=n[0]*2.3*mapSym,dy=n[1]*2.3*mapSym;
        s+=`<line class="gm-profile-tick" x1="${(x-dx).toFixed(2)}" y1="${(y-dy).toFixed(2)}" x2="${(x+dx).toFixed(2)}" y2="${(y+dy).toFixed(2)}" stroke="${esc(scol)}" stroke-width="${.45*mapSym}"/>`;
        s+=`<circle class="gm-profile-vertex" cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${mapSym}" fill="${esc(scol)}" stroke="#fff" stroke-width="${0.45*mapSym}"/>`;
      });
      s+=layoutCadHatchSVG(L,f,st,(x,y)=>{
        const p=reproj(L.crs,crs,x,y);return p?[sx(p[0]),sy(p[1])]:null;
      },mapSym);
    });
    return s;
  }

  // O conteúdo e a visibilidade pertencem à camada; a pintura vem por último.
  function svgRotulosDaCamada(L){
    if(!L || L.visible===false || !labelAtivo(L))return '';
    const c=labelCfg(L);
    const labelUnicas=labelUniqueSet(L);
    const it=c.style.includes('italic')?'italic':'normal';
    const bd=c.style.includes('bold')?'700':'400';
    const fs=(+c.size||8)*0.3528;                      // pt -> mm (1 pt = 0,3528 mm)
    const [ddx,ddy]=labelShift(c);
    const hw=+c.haloW||0;
    const modoCurva = (c.place==='curva' && L.gtype!=='point');
    const repeteLinha = L.gtype==='line'&&(+c.rep||0)>0;
    const aoLongo = modoCurva||repeteLinha;
    const gira = String(c.rot??'1')!=='0';
    let out='';
    const emite=(X,Y,txt,ang,anchorOverride,seguir=false,centrado=false)=>{
      const tr = (ang!=null && (gira||seguir)) ? ` transform="rotate(${ang.toFixed(1)} ${X} ${Y})"` : '';
      const anchor=anchorOverride||(aoLongo?'middle':c.anchor);
      /* Rótulo de vários campos: uma <tspan> por linha, com o bloco CENTRADO
         na vertical sobre o ponto. */
      const linhas=String(txt).split('\n');
      const passo=fs*1.15;
      const y0=Y-(linhas.length-1)*passo/2;
      const corpo=linhas.map((ln,i)=>
        `<tspan x="${X}" y="${(y0+i*passo).toFixed(2)}">${esc(ln)}</tspan>`).join('');
      const base=`x="${X}" y="${Y}" text-anchor="${anchor}" font-family="${esc(c.font)}" `+
                 `font-size="${fs.toFixed(2)}" font-style="${it}" font-weight="${bd}"${centrado?' dominant-baseline="central"':''}${tr}`;
      // halo primeiro (traço grosso por baixo), texto por cima
      if(hw>0) out+=`<text ${base} fill="none" stroke="${c.halo}" stroke-width="${(hw*0.25).toFixed(2)}" stroke-linejoin="round">${corpo}</text>`;
      out+=`<text ${base} fill="${c.color}">${corpo}</text>`;
    };
    L.features.forEach(f=>{
      if(!candidates.features.get(L.id)?.has(f))return;
      const txt=labelText(L,f,undefined,0);
      if(txt!=null)verticesDoPerfilNaPrancha(L,f,(x,y,nome,n)=>{
        if(!nome)return;
        const distancia=profAfastamentoDaEstaca(nome,n,fs,2.8*mapSym);
        emite((x+ddx+n[0]*distancia).toFixed(2),(y+ddy+n[1]*distancia+fs*.35).toFixed(2),nome,null,'middle');
      },(x,y,texto,ang)=>{
        const rad=ang*Math.PI/180,dy=(.50+.575*texto.split('\n').length)*fs;
        emite(x+ddx-Math.sin(rad)*dy,y+ddy+Math.cos(rad)*dy,texto,ang,'middle',true);
      });
      if(labelUnicas&&!labelUnicas.has(f))return;
      const cad=window.GeoMineDimensions,ref=cad?.labelPoint(L,f);
      if(ref){
        if(txt==null)return;
        const project=pt=>{const p=reproj(L.crs,crs,...pt);return [+sx(p[0]),+sy(p[1])];};
        const [x,y]=project(ref.pt),angle=cad.displayAngle(ref,project),pos=cad.textPlacement(c,angle,txt,fs,1);
        emite(x+pos.dx,y+pos.dy,txt,pos.rotation,'middle',false,true);
        return;
      }
      if(aoLongo){
        if(txt==null)return;
        // mesma régua do mapa; acima/abaixo/deslocado preservam seu afastamento
        const ox=modoCurva?0:ddx, oy=modoCurva?0:ddy;
        labelPontosCurva(L,f,+c.rep||0).forEach(q=>{
          if(modoCurva && gira && q.ring){
            const project=pt=>{const p=reproj(L.crs,crs,pt[0],pt[1]);return [sx(p[0]),sy(p[1])];};
            const path=curveLabelPath(q,project,curveLabelWidth(txt,c,fs));
            if(path){out+=curveLabelSVG(path,txt,c,fs,hw*.25);return;}
          }
          const p=reproj(L.crs,crs,q.pt[0],q.pt[1]);
          emite((sx(p[0])+ox).toFixed(2), (sy(p[1])+oy+fs*0.35).toFixed(2), txt, q.ang);
        });
        return;
      }
      /* O deslocamento automático dos pontos preserva a leitura do símbolo
         sem retirar a camada de sua posição na árvore. */
      let ancoras=L.gtype==='point'?layoutPointCoords(f.geom):[labelAnchorPt(L,f)];
      if(L.gtype==='point'&&labelUnicas)ancoras=ancoras.slice(0,1);
      ancoras.forEach((ap,pointIndex)=>{
        if(!ap)return;
        const txtP=L.gtype==='point'?labelText(L,f,undefined,pointIndex):txt;if(txtP==null)return;
        const p=reproj(L.crs,crs,ap[0],ap[1]);
        const autoPonto=L.gtype==='point' && Math.abs(+c.dx||0)<1e-9 && Math.abs(+c.dy||0)<1e-9 && c.place==='center';
        let lx=sx(p[0])+ddx,ly=sy(p[1])+ddy+fs*0.35,anc=null;
        if(autoPonto){
          const ps=ptStyleOf(L,f,featureStyle(L,f));
          const mm=(ps.size/14)*3.4*mapSym;
          lx+=mm*.48+1.1; anc='start';
        }
        emite(lx.toFixed(2),ly.toFixed(2),txtP,null,anc);
      });
    });
    return out;
  }

  /* Geometrias e rasters mantêm a ordem da árvore. Os rótulos são emitidos
     ao final, como no Mapa 2D, para que nenhum preenchimento cubra os nomes. */
  let svgRotulos='',svgSondagens='';
  const stk=model?.nodes||stackSync(false,true);
  for(let si=stk.length-1; si>=0; si--){
    const nd=stk[si], ob=nd.o;
    if(!candidates.keys.has(nodeKey(nd.t,nd.id)))continue;
    if(nd.t==='W'){drawWms(ob);continue;}

    if(nd.t==='L'){
      const geometry=svgDaCamada(ob,ob.gtype==='point'),labels=svgRotulosDaCamada(ob);
      if(geometry||labels){
        const opacity=Number(ob.sym?.opacity??1);
        const withOpacity=fragment=>Number.isFinite(opacity)&&opacity<1?'<g opacity="'+Math.max(0,opacity)+'">'+fragment+'</g>':fragment;
        if(geometry){
          if(window.GeoMineGeology?.boreholePlan?.isLayer(ob))svgSondagens+=withOpacity(geometry);
          else svg+=polygonOpacityInSymbol(ob)?geometry:withOpacity(geometry);
        }
        if(labels)svgRotulos+=withOpacity(labels);
        plotCatalog.keys.add(nodeKey(nd.t,nd.id));
      }
      continue;
    }

    let url=null, bb=null, op=1, orthoWarp=null;
    if(nd.t==='I'){
      if(!ob.url || !ob.b) continue;
      /* O overlay de prévia fica tecnicamente em zero quando os tiles HD
         estão prontos. Esse zero NÃO é a opacidade escolhida pelo usuário:
         a fonte lógica é o controle compartilhado com a grade de tiles. */
      {
        const o1=(ob.overlay && ob.overlay.options && ob.overlay.options.opacity);
        const el=document.getElementById('imgOp');
        const o2=el? parseFloat(el.value) : NaN;
        const logical=ob._layoutOpacity??(typeof orthoOpacidade==='function'?orthoOpacidade():o2);
        const v=Number.isFinite(logical)?logical:(Number.isFinite(o1)?o1:1);
        op=Math.max(0, Math.min(1, v));
      }
      const win=[x0, y1-mapH/mmPerM, x0+mapW/mmPerM, y1];
      if(op<=0)continue;
      const dpiAlvo=layoutDpiTarget(exporting,options.dpi);
      const drawParts=parts=>parts.map(part=>{
        const [west,south,east,north]=part.bb;
        return '<image href="'+part.dataURL+'" x="'+sx(west).toFixed(6)+'" y="'+sy(north).toFixed(6)+
          '" width="'+((east-west)*mmPerM).toFixed(6)+'" height="'+((north-south)*mmPerM).toFixed(6)+
          '" opacity="'+op+'" preserveAspectRatio="none"'+(S.orthoDispFull?' style="image-rendering:pixelated"':'')+'/>';
      }).join('');
      const key=[sourceImage,sourceURL,source?.b?.join(','),source?._ndVal,epoch,crs,mmPerM,...win,
        !!S.orthoDispFull,gcb('imgND',true),gvn('imgNDw',250),gvn('imgNDb',4)];
      if(exporting){
        try{
          if(!sourceImage&&layoutHasOriginal(source)){
            if(output)showLoad('Preparando a ortofoto original para o Layout…');
            try{await layoutRestoreOriginal(source,output?.origin);}
            catch(error){
              if(!current())return false;
              if(!await layoutEmbeddedAtScale(source,crs,mmPerM*dpiAlvo/25.4))throw error;
            }
          }
          if(!current())return false;
          if(sourceImage){
            const density=mmPerM*dpiAlvo/25.4;
            const read=()=>layoutOrthoParts(source,crs,win,density,current);
            const parts=output?await output.asset('ortho',[source,...key,dpiAlvo],read):await read();
            if(!current())return false;
            orthoNative=true;orthoRequestDpi=dpiAlvo;
            if(!parts.length)continue;
            orthoDpi=parts[0].px/((parts[0].bb[2]-parts[0].bb[0])*mmPerM/25.4);
            orthoPx=Math.round(mapW*orthoDpi/25.4);
            svg+='<g data-layout-role="ortho">'+drawParts(parts)+'</g>';
            plotCatalog.keys.add(nodeKey(nd.t,nd.id));continue;
          }
        }catch(error){
          if(!current())return false;
          throw error;
        }
      }
      // The small saved image paints immediately. Once the source is ready,
      // replace only this sheet's image in the existing layer order.
      if(!exporting&&sourceImage){
        const viewDpi=Math.min(dpiAlvo,25.4*1800/Math.max(mapW,mapH));
        const viewKey=[...key,viewDpi],cached=layoutOrthoViews.get(source);
        if(cached&&cached.key.every((v,i)=>Object.is(v,viewKey[i]))){
          svg+='<g data-layout-role="ortho">'+drawParts(cached.parts)+'</g>';
          orthoNative=true;orthoRequestDpi=viewDpi;orthoDpi=cached.dpi;orthoPx=cached.px;
          plotCatalog.keys.add(nodeKey(nd.t,nd.id));continue;
        }
        refineOrtho=async wrap=>{
          await new Promise(resolve=>setTimeout(resolve,180));
          if(layoutPendingFrame)await layoutPendingFrame.promise.catch(()=>{});
          const active=()=>current()&&document.getElementById('layout')?.style.display!=='none';
          if(!active())return;
          const parts=await layoutOrthoParts(source,crs,win,mmPerM*viewDpi/25.4,active);
          if(!active()||!parts.length)return;
          const group=wrap.querySelector('[data-layout-role="ortho"]');if(!group)return;
          const markup=drawParts(parts),dpi=parts[0].px/((parts[0].bb[2]-parts[0].bb[0])*mmPerM/25.4);
          const px=Math.round(mapW*dpi/25.4);
          layoutOrthoViews.set(source,{key:viewKey,parts,dpi,px});
          group.innerHTML=markup;
          S._lastSVG=S._lastSVG.replace(/<g data-layout-role="ortho">[\s\S]*?<\/g>/,()=>'<g data-layout-role="ortho">'+markup+'</g>');
          S._lastLayoutNative=true;S._lastOrthoDpi=dpi;S._lastOrthoRequestDpi=viewDpi;S._orthoPx=px;
        };
      }
      if(ob._workPreviewURL&&orthoCRS(ob)===crs){url=ob._workPreviewURL;bb=ob.b;}
      else{
        url=ob.url;orthoWarp=layoutOrthoWarpInfo(ob,crs);
        bb=orthoWarp?orthoWarp.bounds:layoutOrthoBoundsWork(ob,crs);
      }
    }
    else if(nd.t==='R'&&layoutUsesTerrain(ob)){
      const r=S.rasters.find(q=>String(q.id)===String(nd.id))||ob;
      const density=exporting?mmPerM*terrainDpi/25.4:
        Math.min(mmPerM*terrainDpi/25.4,Math.sqrt(PLOT_MAX_CELLS/((x1-x0)*(y1-y0))));
      const key=layoutTerrainKey(r,ob,mapBounds,density);
      const read=()=>layoutTerrainImage(r,ob,mapBounds,density,key,current);
      const saved=options.terrainReady?.get(r),cached=layoutTerrainViews.get(r);
      const local=()=>layoutTerrainImage(r,ob,mapBounds,density,key,current,true);
      let data;
      try{
        if(output)data=await output.asset('terrain:'+r.id,key,read);
        else if(saved&&layoutTerrainSameKey(saved.key,key)){
          if(saved.error)throw saved.error;
          data=saved.data;
        }else if(!exporting&&!(cached&&layoutTerrainSameKey(cached.key,key))&&
          (topoMultirres(r)||r.d._img0||r.d._full||!topoGradeOrigem(r)||rasterRecortesPendentes.has(r))){
          // A folha com a grade residente deve ser instalada antes de abrir o original.
          terrainReads.push(async()=>{
            try{return [r,{key,data:await read()}];}
            catch(error){return [r,{key,error}];}
          });
          data=await local();
        }else data=await read();
      }catch(e){
        if(!current())return false;
        if(output&&e.name==='AbortError')throw e;
        console.warn('MDT no Layout:',e.message);
        try{data=await local();}catch(previewError){data={images:[]};}
        data={...data,warning:data.images.length?'MDT em resolução de prévia · '+r.name+'.':'MDT indisponível · '+r.name+'.'};
      }
      if(!current())return false;
      if(data.warning)terrainWarnings.add(data.warning);
      for(const i of data.classes||[])plotCatalog.classKeys.add(legendClassKey(nd,'class',ob.style.classes[i],i));
      if(!data.images.length)continue;
      terrainVisible=true;
      plotCatalog.keys.add(nodeKey(nd.t,nd.id));
      svg+='<g data-layout-role="terrain" data-raster-id="'+esc(r.id).replace(/"/g,'&quot;')+'" opacity="'+(ob.style?.opacity??.8)+'">';
      for(const img of data.images){
        const [west,south,east,north]=img.bounds;
        svg+='<image href="'+img.url+'" x="'+sx(west).toFixed(6)+'" y="'+sy(north).toFixed(6)+
          '" width="'+((east-west)*mmPerM).toFixed(6)+'" height="'+((north-south)*mmPerM).toFixed(6)+'" preserveAspectRatio="none"/>';
      }
      svg+='</g>';continue;
    }
    else if(nd.t==='R'){
      try{
        const read=()=>rasterURLPlot(ob,{preview:!exporting,withBounds:true});
        const data=output?await output.asset('raster:'+ob.id,[ob.d,ob.d?.z,ob.d?._img0,ob.d?._full,
          ob._rev,crs,epoch,S.fullRes,JSON.stringify(ob.style),rasterBounds(ob).join(',')],read):await read();
        url=data?.url;bb=data?.bounds;
      }
      catch(e){
        /* ob._url é o bitmap reprojetado para a tela/Web Mercator. Usá-lo
           como fallback dentro dos bounds UTM repete justamente o desencaixe
           que rasterURLPlot evita. */
        console.warn('raster plot:',e.message); url=null;
      }
      if(!current())return false;
      if(!url) continue;
      /* rasterURLPlot pode reler o GeoTIFF nativo. A imagem resultante deve
         usar a extensão DESSA grade, nunca a extensão da grade reduzida de
         tela; misturar as duas deslocava o MDT em relação ao limite da cava. */
      op=(ob.style.opacity??0.8);
    } else continue;
    if(!url||!bb||op<=0)continue;
    plotCatalog.keys.add(nodeKey(nd.t,nd.id));
    if(nd.t==='I')svg+='<g data-layout-role="ortho">';
    if(orthoWarp){
      const nw=[sx(orthoWarp.nw[0]),sy(orthoWarp.nw[1])];
      const ne=[sx(orthoWarp.ne[0]),sy(orthoWarp.ne[1])];
      const sw=[sx(orthoWarp.sw[0]),sy(orthoWarp.sw[1])];
      const a=ne[0]-nw[0], b=ne[1]-nw[1], c=sw[0]-nw[0], d=sw[1]-nw[1];
      svg+=`<image href="${url}" x="0" y="0" width="1" height="1" `+
        `transform="matrix(${a.toFixed(6)} ${b.toFixed(6)} ${c.toFixed(6)} ${d.toFixed(6)} ${nw[0].toFixed(6)} ${nw[1].toFixed(6)})" `+
        `opacity="${op}" preserveAspectRatio="none"${nd.t==='I'&&S.orthoDispFull?' style="image-rendering:pixelated"':''}/>`;
    }else{
      const ix=sx(bb[0]), iy=sy(bb[3]), iw=(bb[2]-bb[0])*mmPerM, ih=(bb[3]-bb[1])*mmPerM;
      svg+=`<image href="${url}" x="${ix.toFixed(2)}" y="${iy.toFixed(2)}" width="${iw.toFixed(2)}" height="${ih.toFixed(2)}" opacity="${op}" preserveAspectRatio="none"${nd.t==='I'&&S.orthoDispFull?' style="image-rendering:pixelated"':''}/>`;
    }
    if(nd.t==='I')svg+='</g>';
  }

  svg+=svgSondagens+'<g data-geomine-map-labels="true">'+svgRotulos+'</g>';
  svg+=`</g></g>`;

  // A geometria da grade é independente do tamanho de seus rótulos.
  const gridGeometry={isGeo,gridM,x0,x1,y0,y1,mL,mT,mapW,mapH,PW,PH,
    coordTop,coordBottom,coordLeft,coordRight,showCoords,marginBottom:marB,marginRight:mR,coordBand,projectId:S.projectId};
  svg+=layoutGridSVG(gridGeometry,coordFS);
  // moldura
  svg+=`<rect x="${mL}" y="${mT}" width="${mapW}" height="${mapH}" fill="none" stroke="#111" stroke-width="0.4"/>`;

  const symbolFrame={x:mL,y:mT,w:mapW,h:mapH},occupiedSymbols=[];
  let legendBox=null;


  // Todas as medidas da régua estão em milímetros de papel, mesmo em legendas reduzidas.
  let barInLegend=false;
  function makeRuler(font,maxWidth,inLegend){
    if(!showMapElements||symbols.bar==='none')return null;
    const fixed=barPassoAtual(),bh=symbols.thickness,pad=1.3;
    const title='1:'+Math.round(scale).toLocaleString('pt-BR');
    const titleFont=inLegend?font:font*3.15/3.25;
    const frac=clamp(.36*barLengthScale,.10,.54);
    const target=frac*mapW/(4*mmPerM);
    const pow=10**Math.floor(Math.log10(Math.max(1e-12,target)));
    let step=fixed||[1,2,2.5,5,10].map(n=>n*pow).reduce((a,b)=>Math.abs(b-target)<Math.abs(a-target)?b:a);
    let n=4,partial=false;
    const maxLength=Math.min(maxWidth,clamp(frac*1.28,.13,.69)*mapW);
    const nf=new Intl.NumberFormat('pt-BR',{maximumSignificantDigits:8});
    function measure(){
      const unit=step>=1000?'km':'m',vals=Array.from({length:n+1},(_,i)=>nf.format(i*step/(unit==='m'?1:1000)));
      const bx=pad+legTextW('0',font)/2,by=pad+titleFont*1.15+1.1;
      const dx=step*mmPerM,ux=bx+n*dx+legTextW(vals[n],font)/2+1;
      return {unit,vals,bx,by,dx,ux,w:Math.max(bx+legTextW(title,titleFont,700),ux+legTextW(unit,font,700))+pad,
        h:by+bh+1.2+1.35*font+pad};
    }
    let g=measure();
    for(let attempt=0;attempt<30&&(g.w>maxWidth||((!fixed||n>1)&&n*g.dx>maxLength));attempt++){
      if(n>1){n--;}
      else{
        // Uma única divisão maior que a faixa é representada por uma subdivisão cotada.
        const dec=10**Math.floor(Math.log10(step)),ratio=step/dec;
        step=(ratio>5.001?5:ratio>2.501?2.5:ratio>2.001?2:ratio>1.001?1:.5)*dec;
        partial=!!fixed;
      }
      g=measure();
      if(g.dx<.01)break;
    }
    return {...g,draw(x,y,k=1){
      const {bx,by,dx,ux,unit,vals,w,h}=g;
      const attr=inLegend?'legend':'map';
      let ink=inLegend?'':`<rect width="${w}" height="${h}" fill="white" fill-opacity=".9" stroke="#111" stroke-width=".25" rx=".8"/>`;
      ink+=layoutScaleMarks(symbols.bar,bx,by,dx,n,bh);
      const widest=Math.max(...vals.map(v=>legTextW(v,font)));
      const stride=Math.max(1,Math.ceil((widest+1.2)/dx)),baseline=by+bh+1.2+font;
      for(let i=0;i<=n;i++){
        const tx=bx+i*dx;
        ink+=`<path d="M${tx} ${by+bh}v1" stroke="#111" stroke-width=".25"/>`;
        if(i===0||i===n||(i%stride===0&&n-i>=stride))
          ink+=`<text x="${tx}" y="${baseline}" text-anchor="middle" font-size="${font}">${vals[i]}</text>`;
      }
      ink+=`<text x="${ux}" y="${baseline}" font-size="${font}" font-weight="700">${unit}</text>`;
      ink+=`<text x="${bx}" y="${by-1.1}" font-size="${titleFont}" font-weight="700">${title}</text>`;
      if(!output){
        const hint=document.getElementById('loBarHint');
        if(hint&&fixed)hint.textContent=(partial?'Passo maior que o espaço disponível. Subdivisão exibida: ':'Barra: ')+n+' × '+nf.format(step)+' m.';
      }
      return `<g data-layout-role="scale-bar" data-model="${symbols.bar}" data-anchor="${attr}" aria-label="Escala gráfica" transform="translate(${x} ${y}) scale(${1/k})" font-family="Signika, sans-serif" fill="#111">${ink}</g>`;
    }};
  }
  function footerSVG(bar,x,y,width,k=1){
    if(!bar)return '';
    barInLegend=true;
    return `<path d="M${x} ${y}h${width}" stroke="#888" stroke-width=".18"/>`+
      bar.draw(x+(width-bar.w/k)/2,y+.45/k,k);
  }

  let bandItems=null; // legenda da faixa do selo (modo A4)
  if(wantLeg){
    // A legenda final usa exatamente as camadas e classes que chegaram ao desenho.
    const items=legendItems(plotCatalog,model);
    /* PRANCHA (A4/A3): a folha tem um espaço próprio para a legenda, ao lado
       do selo. Ela nunca é desenhada em caixa flutuante sobre o mapa — a
       posição por cantos existe apenas no modo Figura, que não tem essa
       faixa. Antes, escolher um canto na prancha mandava a legenda para
       cima do mapa e deixava o quadro destinado a ela vazio. */
    if(mode==='a4'){ bandItems=items; }
    else if(items.length){
      const maxWidth=Math.max(1,legOut?legCol:Math.min(mapW-6,mapW*0.72));
      const maxHeight=Math.max(1,legOut?mapH:mapH-8);
      const {pad,sw,sh,tit,fTit}=LG;
      const initialBar=makeRuler(LG.fItm,maxWidth,true);
      const rowsMaxH=Math.max(1,maxHeight-(initialBar?initialBar.h+1:0));

      // Mantenha cada título com a primeira entrada que ele apresenta.
      const blocks=[];
      for(const item of items){
        const previous=blocks.at(-1)?.at(-1)?.item;
        if(!previous||!(previous.grp||previous.header)||(item.indent||0)<=(previous.indent||0)){
          blocks.push([]);
        }
        const fs=item.grp?LG.fGrp:item.header?LG.fHdr:LG.fItm;
        const weight=item.grp?700:item.header?600:400;
        const hasSymbol=!item.grp&&!item.header;
        const stroke=hasSymbol?plotStrokeWidth(item.weight??1,symFS):0;
        const indent=(item.indent||0)*LG.ind+stroke/2;
        const textX=indent+(hasSymbol?sw+stroke/2+2:0);
        blocks.at(-1).push({item,fs,weight,indent,textX,stroke,natural:legTextW(item.label,fs,weight)});
      }
      function measureColumns(count,widthBudget){
        const colBudget=(widthBudget-2*pad-(count-1)*legColGap)/count;
        const groups=blocks.map(block=>{
          let height=0,width=0;
          const rows=block.map(row=>{
            const {item,fs,weight,textX,natural}=row;
            const slack=0.8+fs*0.08;
            const textBudget=Math.max(fs*2,colBudget-textX-slack);
            const single=natural<=textBudget;
            const lines=single?[String(item.label??'')]:legWrap(item.label,textBudget,fs,weight);
            const textWidth=single?natural:lines.reduce((w,line)=>Math.max(w,legTextW(line,fs,weight)),0);
            const rowH=figureLegendRowHeight(item,fs,row.stroke,lines.length);
            height+=rowH;
            width=Math.max(width,textX+textWidth+slack);
            return {...row,lines,rowH};
          });
          return {rows,width,height};
        });
        const total=groups.reduce((h,g)=>h+g.height,0);
        let limit=total;
        if(count>1){
          // Menor altura que permite distribuir blocos contíguos entre as colunas.
          let low=groups.reduce((h,g)=>Math.max(h,g.height),total/count);
          while(limit-low>0.02){
            const mid=(limit+low)/2;
            let used=1,height=0;
            for(const group of groups){
              if(height+group.height>mid){used++;height=0;}
              height+=group.height;
            }
            if(used<=count)limit=mid;else low=mid;
          }
        }
        const columns=[];
        let col;
        for(const [i,group] of groups.entries()){
          const split=col&&columns.length<count&&(col.height+group.height>limit||
            groups.length-i===count-columns.length);
          if(!col||split){col={groups:[],height:0,width:0};columns.push(col);}
          col.groups.push(group);
          col.height+=group.height;
          col.width=Math.max(col.width,group.width);
        }
        const contentW=columns.reduce((w,c)=>w+c.width,0)+(columns.length-1)*legColGap;
        const width=2*pad+Math.max(15,legendHeaderWidth+0.8,contentW);
        const height=2*pad+tit+columns.reduce((h,c)=>Math.max(h,c.height),0);
        return {columns,width,height,scale:Math.min(1,maxWidth/width,rowsMaxH/height)};
      }
      // Tente o tamanho de texto escolhido em uma, duas e três colunas.
      // Para quadros ainda menores, use a composição inteira que admite a maior escala.
      const maxColumns=Math.min(legOut?1:3,blocks.length);
      let plan;
      const candidates=[];
      for(let count=1;count<=maxColumns;count++){
        const candidate=measureColumns(count,maxWidth);
        candidates.push(candidate);
        if(!plan||candidate.scale>plan.scale)plan=candidate;
        if(candidate.scale===1)break;
      }
      if(plan.scale<1){
        for(const candidate of candidates){
          // Ao reduzir, cabe mais texto por linha. Refaça as quebras na largura
          // correspondente a cada escala antes de decidir o tamanho final.
          let low=plan.scale,high=1;
          while(high-low>0.005){
            const target=(low+high)/2;
            const fit=measureColumns(candidate.columns.length,maxWidth/target);
            if(fit.scale>plan.scale)plan=fit;
            if(fit.scale<target)high=target;
            low=Math.max(low,plan.scale);
          }
        }
      }
      const {columns}=plan,k=plan.scale;
      const foot=makeRuler(LG.fItm*k,maxWidth,true);
      const width=Math.max(plan.width,(foot?.w||0)/k);
      const height=plan.height+(foot?(foot.h+1)/k:0);
      const atLeft=legPos.endsWith('l'),atTop=legPos.startsWith('t');
      function legendAt(scale){
        const w=width*scale,h=height*scale;
        const x=legOut?mL+mapW+gapLeg:atLeft?mL+3:mL+mapW-w-3;
        const y=legOut?mT:atTop?mT+4:mT+mapH-h-4;
        return {x,y,w,h};
      }
      legendBox=legendAt(k);
      const {x:lx,y:ly}=legendBox;
      if(!legOut)occupiedSymbols.push(legendBox);
      svg+=`<g data-layout-role="legend" font-family="Signika, sans-serif" transform="translate(${lx} ${ly}) scale(${k})">`;
      svg+=`<rect width="${width}" height="${height}" fill="#fff" fill-opacity="${legOut?1:0.93}" stroke="#111" stroke-width="0.25" rx="0.8"/>`;
      svg+=`<text x="${pad}" y="${pad+fTit*0.9}" font-size="${fTit}" font-weight="700" fill="#111" letter-spacing="0.3">${legTitle}</text>`;
      svg+=legendCompass(0,0,width,legendHeaderHeight);
      svg+=`<line x1="${pad}" y1="${legendHeaderHeight}" x2="${width-pad}" y2="${legendHeaderHeight}" stroke="#111" stroke-width="0.25"/>`;
      let left=pad;
      for(const [i,column] of columns.entries()){
        svg+=`<g data-legend-column="${i+1}" transform="translate(${left} 0)">`;
        let top=pad+tit;
        for(const group of column.groups)for(const row of group.rows){
          const {item:it,indent:ix,textX,fs,weight,lines,rowH}=row;
          const cy=top+rowH/2;
          svg+='<g class="legend-entry">';
          if(it.grp){
            const y=top+rowH-0.6;
            svg+=`<line x1="${ix}" y1="${y}" x2="${column.width}" y2="${y}" stroke="#999" stroke-width="0.15"/>`;
          }else if(!it.header){
            if(it.kind==='ras'||it.kind==='img'){
              const gid2=it.ramp?loRampaId(it.ramp):'lg_'+it.kind;
              if(!hatchDefs[gid2])hatchDefs[gid2]=it.ramp?loRampaDef(gid2,it.ramp):it.kind==='ras'
                ? `<linearGradient id="${gid2}"><stop offset="0" stop-color="#1a6b3c"/><stop offset="0.5" stop-color="#e8e07a"/><stop offset="1" stop-color="#8d6e63"/></linearGradient>`
                : `<linearGradient id="${gid2}"><stop offset="0" stop-color="#4c7a34"/><stop offset="0.6" stop-color="#9ab87a"/><stop offset="1" stop-color="#cfcfc4"/></linearGradient>`;
              svg+=`<rect x="${ix}" y="${cy-sh/2}" width="${sw}" height="${sh}" fill="url(#${gid2})" stroke="#111" stroke-width="${0.25*symFS}"/>`;
            }else if(it.kind==='poly'){
              svg+=legendPolygonSample(it,ix,cy-sh/2,sw,sh,0.35*symFS);
            }else if(it.kind==='line'){
              svg+=legendLineSample(it,ix,cy,sw,3);
            }else{
              const shape=it.shape&&PT_SYMS[it.shape]?it.shape:'circle';
              if(shape==='circle')svg+=`<circle cx="${ix+sw/2}" cy="${cy}" r="${1.3*symFS}" fill="${it.color}" stroke="${it.stroke||it.color}" stroke-width="0.25"/>`;
              else svg+=ptPlotSVG({shape,def:PT_SYMS[shape],rot:0,dip:null,params:it.symbolParams||null},it.color,it.stroke||it.color,it.weight||1.5,ix+sw/2,cy,3.6*symFS);
            }
          }
          const lh=lineHeight(fs),baseline=cy-(lines.length-1)*lh/2+fs*0.36;
          for(const [j,line] of lines.entries()){
            svg+=`<text x="${textX}" y="${baseline+j*lh}" font-size="${fs}" font-weight="${weight}" fill="${it.header?'#333':'#111'}">${esc(line)}</text>`;
          }
          svg+='</g>';
          top+=rowH;
        }
        svg+='</g>';
        left+=column.width+legColGap;
      }
      svg+=footerSVG(foot,0,plan.height,width,k);
      svg+='</g>';
    }
  }

  // cartela de título (rodapé)
  const CY=mT+mapH+(coordBottom?lblY:0); // coordenadas inferiores ficam entre mapa e cartela/selo
  const CW=mapW+gapLeg+legCol;      // cartela cobre mapa + faixa de legenda (se houver)
  if(mode!=='a4'){
    // cartela simples (modo Figura) — bordas coincidentes com a moldura
    if(showCart){
      const logoW=26*cartFS, logoH=logoW*476/1250, pad=3;
      const logoX=mL+CW-pad-logoW, logoY=CY+(CART_H-logoH)/2;   // logo centralizado na vertical
      const infoR=logoX-2;                                       // texto termina antes do logo
      svg+=`<g font-family="'Signika',sans-serif" fill="#111">
      <rect x="${mL}" y="${CY.toFixed(2)}" width="${CW.toFixed(2)}" height="${CART_H.toFixed(2)}" fill="none" stroke="#111" stroke-width="0.3"/>
      <text x="${mL+3}" y="${(CY+7.2*cartFS).toFixed(2)}" font-size="${(6.0*cartFS*titFS).toFixed(2)}" font-weight="700">${esc(title)}</text>
      <text x="${mL+3}" y="${(CY+13.2*cartFS).toFixed(2)}" font-size="${(3.4*cartFS).toFixed(2)}" fill="#444">${esc(sub)}</text>
      <text x="${infoR.toFixed(2)}" y="${(CY+13.2*cartFS).toFixed(2)}" text-anchor="end" font-size="${(3.0*cartFS).toFixed(2)}" fill="#444">${loT('Esc. 1:')}${scale} · ${CRS_LABELS[crs]||crs} · ${new Date().toLocaleDateString('pt-BR')}</text>
      <image href="${CCM_LOGO}" x="${logoX.toFixed(2)}" y="${logoY.toFixed(2)}" width="${logoW.toFixed(2)}" height="${logoH.toFixed(2)}" preserveAspectRatio="xMidYMid meet"/>
    </g>`;
    }
  } else {
    // ---- SELO A4 — reprodução fiel do modelo (metade direita) + LEGENDA (metade esquerda) ----
    const gv=id=>{const e=document.getElementById(id);return e?e.value:'';};
    const V={proj:title, area:gv('loArea')||'—', cli:gv('loCli')||'—', end:gv('loLoc')||'—',
      prjt:gv('loRT')||'—', des:gv('loDes')||'—', exec:gv('loExec')||'—',
      num:gv('loNum')||'—', cont1:(gv('loCont')||sub||'—'), cont2:(CRS_LABELS[crs]||crs),
      esc:'1:'+scale, folha:layoutSymbolsPlate()?.f?.loFolha||'', revN:gv('loRevN')||'—',
      data:new Date().toLocaleDateString('pt-BR')};
    const titleblock=window.GeoMineTitleblockLogo.geometry(paper);
    const SW=titleblock.width, SH=seloH;
    const SX=mL+mapW-SW, SY=CY;              // selo abaixo da faixa opcional de coordenadas
    const X=f=>SX+f*SW, Y=f=>SY+f*SH;        // frações do modelo (800×380)
    // frações medidas do modelo
    const fLogo=titleblock.logoFraction, fSub=.15, fR1=.3026, fR2=.4526, fR3=.60, fR4=.7447, fR5=.8684,
          fNum=.34, fRev=.17, fCol=.7375;
    const FS=Math.max(0.7,Math.min(1.5,+gv('loFS')||1));
    const fit=(t,maxW,base)=>Math.min(base*FS, (maxW-1)/(0.58*Math.max(1,String(t).length)));
    const LN=(x1,y1,x2,y2,w)=>`<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="#111" stroke-width="${w||0.3}"/>`;
    const LB=(x,y,t)=>`<text x="${(x+1.1).toFixed(2)}" y="${(y+2.0).toFixed(2)}" font-size="${(1.45*FS).toFixed(2)}" fill="#333">${t}</text>`;
    const valueText=(left,right,y,text,size,padding=4)=>{
      const center=X((left+right)/2),fontSize=fit(text,(right-left)*SW-padding,size);
      return `<text x="${center.toFixed(2)}" y="${y.toFixed(2)}" text-anchor="middle" font-size="${fontSize}" font-weight="700" fill="#111">${esc(text)}</text>`;
    };
    svg+=`<g font-family="Signika, sans-serif">`;
    // moldura externa
    svg+=`<rect x="${SX}" y="${SY}" width="${SW}" height="${SH}" fill="#fff" stroke="#111" stroke-width="0.5"/>`;
    // ---- linhas ----
    svg+=LN(X(0),Y(fR1),X(1),Y(fR1));                       // base linha 1
    svg+=LN(X(0),Y(fR2),X(1),Y(fR2));                       // base linha 2
    svg+=LN(X(0),Y(fR3),X(1),Y(fR3));                       // base linha 3
    svg+=LN(X(0),Y(fR4),X(1),Y(fR4));                       // base linha 4
    svg+=LN(X(0),Y(fR5),X(fNum),Y(fR5));                    // sub-linha REVISÃO (só à esquerda)
    svg+=LN(X(fCol),Y(fR5),X(1),Y(fR5));                    // sub-linha FOLHA (coluna direita)
    svg+=LN(X(fLogo),Y(0),X(fLogo),Y(fR2));                 // vertical do logo (até fim CLIENTE)
    svg+=LN(X(fLogo),Y(fSub),X(1),Y(fSub));                 // divisa PROJETO/TÍTULO
    svg+=LN(X(fCol),Y(fR2),X(fCol),Y(1));                   // coluna direita (DESENHISTA→FOLHA)
    svg+=LN(X(fNum),Y(fR4),X(fNum),Y(1));                   // vertical ANM/CONTEÚDO
    svg+=LN(X(fRev),Y(fR5),X(fRev),Y(1));                   // divisa REVISÃO/REVISOR
    // ---- células ----
    // logo (fundo cinza como no modelo)
    svg+=`<rect x="${X(0)}" y="${Y(0)}" width="${(fLogo*SW).toFixed(2)}" height="${(fR1*SH).toFixed(2)}" fill="#fff" stroke="none"/>`;
    svg+=`<rect x="${SX}" y="${SY}" width="${SW}" height="${SH}" fill="none" stroke="#111" stroke-width="0.5"/>`;
    { // logo oficial CCM ENG (proporção 1250:476), com respiro de 6% na célula
      const cw=fLogo*SW, ch=fR1*SH, pad=Math.min(cw,ch)*0.08;
      let lw=cw-2*pad, lh=lw*476/1250;
      if(lh>ch-2*pad){ lh=ch-2*pad; lw=lh*1250/476; }
      if(titleblock.a3)svg+=window.GeoMineTitleblockLogo.logos({x:X(0),y:Y(0),width:cw,height:ch,company:CCM_LOGO,client:S.cliLogo,fs:FS});
      else svg+=`<image href="${CCM_LOGO}" x="${(X(0)+(cw-lw)/2).toFixed(2)}" y="${(Y(0)+(ch-lh)/2).toFixed(2)}" width="${lw.toFixed(2)}" height="${lh.toFixed(2)}" preserveAspectRatio="xMidYMid meet"/>`;
      // logo do CLIENTE: canto direito da faixa PROJETO/TÍTULO, se enviada
      if(S.cliLogo&&!titleblock.a3){
        const cw2=(1-fLogo)*SW*0.22, ch2=fR1*SH-2*pad;
        svg+=`<image href="${S.cliLogo}" x="${(X(1)-cw2-pad).toFixed(2)}" y="${(Y(0)+pad).toFixed(2)}" width="${cw2.toFixed(2)}" height="${ch2.toFixed(2)}" preserveAspectRatio="xMidYMid meet"/>`;
      }
    }
    // Each value is centered within its own cell. The printed labels use the upper left corner.
    const titleRight=S.cliLogo&&!titleblock.a3 ? 1-(1-fLogo)*0.22-Math.min(fLogo*SW,fR1*SH)*0.16/SW : 1;
    svg+=LB(X(fLogo),Y(0),loT('PROJETO'))+valueText(fLogo,titleRight,Y(fSub*0.78),V.proj,3.0);
    svg+=LB(X(fLogo),Y(fSub),loT('TÍTULO'))+valueText(fLogo,titleRight,Y(fR1*0.84),V.area,3.0);
    svg+=LB(X(0),Y(fR1),loT('CLIENTE'))+valueText(0,fLogo,Y(fR2)-1.2,V.cli,2.6);
    svg+=LB(X(fLogo),Y(fR1),loT('ENDEREÇO DA OBRA'))+valueText(fLogo,1,Y(fR2)-1.2,V.end,2.6);
    svg+=LB(X(0),Y(fR2),loT('PROJETISTA'))+valueText(0,fCol,Y(fR3)-1.2,V.prjt,2.6);
    svg+=LB(X(fCol),Y(fR2),loT('DESENHISTA'))+valueText(fCol,1,Y(fR3)-1.1,V.des,2.3,3);
    svg+=LB(X(0),Y(fR3),loT('EXECUÇÃO'))+valueText(0,fCol,Y(fR4)-1.2,V.exec,2.6);
    svg+=LB(X(fCol),Y(fR3),loT('DATA'))+valueText(fCol,1,Y(fR4)-1.1,V.data,2.3,3);
    svg+=LB(X(0),Y(fR4),loT('ANM'))+valueText(0,fNum,Y(fR5)-0.9,V.num,2.1);
    svg+=LB(X(fNum),Y(fR4),loT('CONTEÚDO'));
    svg+=valueText(fNum,fCol,Y(fR4+(1-fR4)*0.48),V.cont1,2.5,3);
    svg+=valueText(fNum,fCol,Y(fR4+(1-fR4)*0.80),V.cont2,1.9,3);
    svg+=LB(X(fCol),Y(fR4),loT('ESCALAS'))+valueText(fCol,1,Y(fR5)-0.9,V.esc,2.1,3);
    svg+=LB(X(0),Y(fR5),loT('REVISÃO'))+valueText(0,fRev,Y(1)-1.0,V.data,2.0,3);
    svg+=LB(X(fRev),Y(fR5),loT('REVISOR'))+valueText(fRev,fNum,Y(1)-1.0,V.revN,2.0,3);
    svg+=LB(X(fCol),Y(fR5),loT('FOLHA'))+'<g data-layout-role="sheet-number" data-sheet-id="'+encodeURIComponent(S.plateId)+'">'+valueText(fCol,1,Y(1)-1.3,V.folha,3.0,6)+'</g>';
    svg+=`<rect x="${X(fCol).toFixed(2)}" y="${Y(fR5).toFixed(2)}" width="${((1-fCol)*SW).toFixed(2)}" height="${((1-fR5)*SH).toFixed(2)}" fill="none" stroke="#111" stroke-width="0.3"/>`;
    svg+=`</g>`;

    // ---- LEGENDA na metade esquerda da faixa ----
    let LX=mL, LY=SY, LW=mapW-SW; const LH=SH;  // legenda ocupa o espaço restante à esquerda
    /* CAIXA DE TEXTO (notas) — SOMENTE NA PRANCHA A3.
       Fica DENTRO da faixa da legenda, encostada no selo, com moldura e
       título próprios. Ela reserva a sua largura ANTES de a legenda calcular
       as colunas, para que os dois quadros nunca se sobreponham. Em A4 o
       espaço é curto demais e a caixa não é oferecida. */
    const NT=(typeof loNotaGet==='function')? loNotaGet() : null;
    const notaOn = !!(NT && NT.on && S.loPranchaFormato==='a3');
    let notaW=0;
    if(notaOn){
      const pedido=Math.max(30, Math.min(140, +NT.larg||70));
      notaW=Math.min(pedido, Math.max(0, LW-40));   // a legenda nunca fica com menos de 40 mm
      if(notaW<25) notaW=0;                          // sem espaço digno: não desenha
    }
    if(notaW>0) LW=LW-notaW;
    svg+=`<g font-family="Signika, sans-serif">`;
    if(showMapElements){
      if(wantLeg)legendBox={x:LX,y:LY,w:LW,h:LH};
      svg+='<g data-layout-role="legend">';
      svg+=`<rect x="${LX}" y="${LY}" width="${LW.toFixed(2)}" height="${LH.toFixed(2)}" fill="#fff" stroke="#111" stroke-width="0.45"/>`;
      svg+=`<text x="${LX+2}" y="${(LY+3.6).toFixed(2)}" font-size="2.6" font-weight="700" letter-spacing="0.5" fill="#111">${loT('LEGENDA')}</text>`;
      if(wantLeg)svg+=legendCompass(LX,LY,LW,5);
      svg+=`<line x1="${LX}" y1="${(LY+5).toFixed(2)}" x2="${(LX+LW).toFixed(2)}" y2="${(LY+5).toFixed(2)}" stroke="#111" stroke-width="0.25"/>`;
      const bandBar=k=>wantLeg?makeRuler(2*legFS*k,LW-3,true):null;
      let foot=bandBar(1);
      let rowsRoom=LH-8-(foot?foot.h+1:0);
      if(bandItems && bandItems.length){
        // Legenda maior que o selo => DIVIDE EM COLUNAS (até 4); só depois de
        // esgotar as colunas é que encolhe, e cortar itens é o último recurso.
        const n0=bandItems.length;
        function bandInkHeight(k){
          return bandItems.reduce((height,it)=>Math.max(height,
            legendSampleHeight(it,2.4*symFS*k,3*symFS,plotStrokeWidth(it.weight??1,symFS))+0.3),2.7*legFS*k);
        }
        function bandRowHeight(k){
          const normal=Math.max(3.8*legFS*k,2.4*symFS*k+1.4);
          if(legRowSpacing>=1)return normal*legRowSpacing;
          return Math.max(normal*legRowSpacing,Math.min(normal,bandInkHeight(k)));
        }
        const rowH0=bandRowHeight(1);
        const rowsFit1=Math.max(1, Math.floor(rowsRoom/rowH0 + 1e-6));
        const minColW=Math.max(19, 10*legFS);            // largura mínima legível (mm)
        /* O vão é descontado da largura útil; assim aumentar o espaçamento não
           empurra a última coluna para dentro do selo. */
        const maxCols=Math.max(1, Math.min(4,
          Math.floor((LW+legColGap)/(minColW+legColGap))));
        let ncols=Math.min(maxCols, Math.ceil(n0/rowsFit1));
        let rowsPer=Math.ceil(n0/ncols);
        // encolhe ITERANDO (a altura de linha tem parcela fixa de 1,4 mm que
        // não escala com ks — a fórmula fechada subestimava o encolhimento)
        let ks=1, rowH=rowH0, rowsFit=rowsFit1;
        for(let t=0;t<8 && rowsFit<rowsPer && ks>0.55;t++){
          ks=Math.max(0.55, ks*0.9);
          foot=bandBar(ks);
          rowsRoom=LH-8-(foot?foot.h+1:0);
          rowH=bandRowHeight(ks);
          rowsFit=Math.max(1, Math.floor(rowsRoom/rowH + 1e-6));
        }
        if(legRowSpacing>1&&rowsFit<rowsPer){
          // Use a folga que cabe na faixa antes de omitir entradas por falta de altura.
          rowH=Math.min(rowH,Math.max(bandInkHeight(ks),rowsRoom/rowsPer));
          rowsFit=Math.max(1,Math.floor(rowsRoom/rowH+1e-6));
        }
        const sw2=5*symFS*ks, sh2=2.4*symFS*ks;
        const indMM=3*legFS*ks;
        rowsPer=Math.min(rowsPer, rowsFit);
        const maxRows=rowsPer*ncols;                     // capacidade total das colunas
        const f1=2.2*legFS*ks, f2=2.0*legFS*ks;
        /* COLUNAS JUSTAS: cada coluna recebe apenas a largura que o seu maior
           rótulo pede e encosta na seguinte pelo vão escolhido. Distribuir a
           largura da faixa igualmente entre as colunas (comportamento antigo)
           afastava os itens uns dos outros e deixava um vazio enorme entre a
           legenda e o selo. Se o empacotamento natural não couber na faixa,
           volta-se à divisão igual, que nunca ultrapassa o espaço útil. */
        const larguraItem=it=>{
          const fs=it.grp?f1:f2,
            txt=legTextW(it.label,fs,it.grp?700:(it.header?600:400)),
            sym=(it.grp||it.header)?0:(sw2+1.3);
          return (it.indent||0)*indMM+sym+txt;
        };
        const dispon=LW-4;
        let colW=(dispon-(ncols-1)*legColGap)/ncols, colNat=null;
        {
          const nat=[];
          for(let c=0;c<ncols;c++){
            let w=0;
            for(let r=0;r<rowsPer;r++){const it=bandItems[c*rowsPer+r];if(it)w=Math.max(w,larguraItem(it));}
            nat.push(w+1.5);
          }
          const total=nat.reduce((a,b)=>a+b,0)+(ncols-1)*legColGap;
          if(total<=dispon)colNat=nat;
        }
        const colX=c=>{
          if(!colNat)return LX+2+c*(colW+legColGap);
          let x=LX+2;
          for(let k=0;k<c;k++)x+=colNat[k]+legColGap;
          return x;
        };
        // divisórias sutis entre colunas
        for(let c=1;c<ncols;c++){
          const dx=colX(c)-legColGap/2;
          svg+=`<line x1="${dx.toFixed(2)}" y1="${(LY+6).toFixed(2)}" x2="${dx.toFixed(2)}" y2="${(LY+LH-2-(foot?foot.h+1:0)).toFixed(2)}" stroke="#ddd" stroke-width="0.2"/>`;
        }
        let count=0;
        for(const it of bandItems){
          if(count===maxRows-1&&bandItems.length>maxRows){ svg+=`<text x="${colX(ncols-1).toFixed(2)}" y="${(LY+8.2+(rowsPer-1)*rowH).toFixed(2)}" font-size="${(1.9*legFS*ks).toFixed(2)}" fill="#888">… +${bandItems.length-count} itens</text>`; break; }
          const col=Math.floor(count/rowsPer), row=count%rowsPer;
          const yy=LY+8.2+row*rowH;
          const ix=colX(col)+(it.indent||0)*indMM;
          if(it.grp){ svg+=`<text x="${ix.toFixed(2)}" y="${yy.toFixed(2)}" font-size="${f1.toFixed(2)}" font-weight="700" fill="#111">${esc(it.label)}</text>`; }
          else if(it.header){ svg+=`<text x="${ix.toFixed(2)}" y="${yy.toFixed(2)}" font-size="${f2.toFixed(2)}" font-weight="600" fill="#333">${esc(it.label)}</text>`; }
          else{
            if(it.kind==='ras'||it.kind==='img'||it.kind==='wms'){
              const gid2 = it.ramp ? loRampaId(it.ramp) : ('lg_'+it.kind);
              if(it.ramp){ if(!hatchDefs[gid2]) hatchDefs[gid2]=loRampaDef(gid2,it.ramp); }
              else if(!hatchDefs[gid2]) hatchDefs[gid2]= it.kind==='ras'
                ? `<linearGradient id="${gid2}"><stop offset="0" stop-color="#1a6b3c"/><stop offset="0.5" stop-color="#e8e07a"/><stop offset="1" stop-color="#8d6e63"/></linearGradient>`
                : it.kind==='wms'
                ? `<linearGradient id="${gid2}"><stop offset="0" stop-color="#d9f0ff"/><stop offset="0.48" stop-color="#4699cf"/><stop offset="1" stop-color="#174f78"/></linearGradient>`
                : `<linearGradient id="${gid2}"><stop offset="0" stop-color="#4c7a34"/><stop offset="0.6" stop-color="#9ab87a"/><stop offset="1" stop-color="#cfcfc4"/></linearGradient>`;
              svg+=`<rect x="${ix.toFixed(2)}" y="${(yy-sh2*0.82).toFixed(2)}" width="${sw2.toFixed(2)}" height="${sh2.toFixed(2)}" fill="url(#${gid2})" stroke="#111" stroke-width="0.25"/>`;
            } else if(it.kind==='poly'){
              svg+=legendPolygonSample(it,ix,yy-sh2*0.82,sw2,sh2,0.3*symFS);
            } else if(it.kind==='line'){
              svg+=legendLineSample(it,ix,yy-.8,sw2,2.2);
            } else {
              const shp=it.shape&&PT_SYMS[it.shape]? it.shape:'circle';
              if(shp==='circle')
                svg+=`<circle cx="${(ix+sw2/2).toFixed(2)}" cy="${(yy-0.8).toFixed(2)}" r="${(0.9*symFS).toFixed(2)}" fill="${it.color}" stroke="${it.stroke||it.color}" stroke-width="0.25"/>`;
              else
                svg+=ptPlotSVG({shape:shp,def:PT_SYMS[shp],rot:0,dip:null,params:it.symbolParams||null}, it.color, it.stroke||it.color, it.weight||1.5, ix+sw2/2, yy-0.8, 3*symFS);
            }
            svg+=`<text x="${(ix+sw2+1.3).toFixed(2)}" y="${yy.toFixed(2)}" font-size="${f2.toFixed(2)}" fill="#111">${esc(it.label)}</text>`;
          }
          count++;
        }
      } else {
        svg+=`<text x="${LX+2}" y="${(LY+9).toFixed(2)}" font-size="1.9" fill="#999">(sem itens — ligue camadas ou a opção Legenda)</text>`;
      }
      svg+=footerSVG(foot,LX+1,LY+LH-(foot?foot.h+1:0),LW-2);
      svg+='</g>';
    }
    // ---- CAIXA DE TEXTO ao lado da legenda (A3) ----
    if(notaW>0){
      const NX=LX+LW, NY=LY, NW=notaW, NH=LH;
      svg+=`<rect x="${NX.toFixed(2)}" y="${NY.toFixed(2)}" width="${NW.toFixed(2)}" height="${NH.toFixed(2)}" fill="#fff" stroke="#111" stroke-width="0.45"/>`;
      const tit=String(NT.titulo==null?'NOTAS':NT.titulo).trim();
      let y=NY+3.6;
      if(tit){
        svg+=`<text x="${(NX+2).toFixed(2)}" y="${y.toFixed(2)}" font-size="2.6" font-weight="700" letter-spacing="0.5" fill="#111">${esc(tit)}</text>`;
        svg+=`<line x1="${NX.toFixed(2)}" y1="${(NY+5).toFixed(2)}" x2="${(NX+NW).toFixed(2)}" y2="${(NY+5).toFixed(2)}" stroke="#111" stroke-width="0.25"/>`;
        y=NY+8.2;
      }else y=NY+4.4;
      /* Quebra de linha por largura ESTIMADA (0,55×corpo por caractere), o
         mesmo critério do resto do layout: determinístico, sem medir no DOM,
         e portanto igual na tela, no PDF e no PNG. Respeita as quebras que o
         usuário digitou e marca com “…” o que não couber na altura. */
      const fs=Math.max(1.4, Math.min(3.2, (+NT.fs||2.0)));
      const maxCh=Math.max(6, Math.floor((NW-4)/(fs*0.55)));
      const linhas=[];
      String(NT.texto||'').split(/\r?\n/).forEach(par=>{
        const p2=par.replace(/\s+$/,'');
        if(!p2){ linhas.push(''); return; }
        let atual='';
        p2.split(/\s+/).forEach(pal=>{
          if(!atual){ atual=pal; return; }
          if((atual+' '+pal).length<=maxCh) atual+=' '+pal;
          else { linhas.push(atual); atual=pal; }
        });
        // palavra maior que a linha: parte no limite
        const quebraLonga=t=>{ while(t.length>maxCh){ linhas.push(t.slice(0,maxCh)); t=t.slice(maxCh); } return t; };
        atual=quebraLonga(atual);
        if(atual) linhas.push(atual);
      });
      const passo=fs*1.45, cabem=Math.max(0, Math.floor((NY+NH-1.5-y)/passo));
      const mostra=linhas.slice(0, cabem);
      if(linhas.length>cabem && mostra.length) mostra[mostra.length-1]=mostra[mostra.length-1].replace(/.{0,2}$/,'…');
      mostra.forEach((ln,i)=>{
        if(!ln) return;
        svg+=`<text x="${(NX+2).toFixed(2)}" y="${(y+i*passo).toFixed(2)}" font-size="${fs.toFixed(2)}" fill="#111">${esc(ln)}</text>`;
      });
      if(!String(NT.texto||'').trim())
        svg+=`<text x="${(NX+2).toFixed(2)}" y="${y.toFixed(2)}" font-size="1.9" fill="#999">(caixa vazia — escreva no botão A da barra)</text>`;
    }
    svg+=`</g>`;
  }

  if(!barInLegend&&showMapElements&&symbols.bar!=='none'){
    const ruler=makeRuler(3.25*1.25*barTextFS,Math.max(1,mapW-6),false);
    const bar=layoutPlaceMapSymbol(symbolFrame,ruler.w,ruler.h,symbols.barPos,occupiedSymbols);
    svg+=ruler.draw(bar.x,bar.y);
  }
  if(north&&!legendBox){
    const k=Math.max(0,Math.min(.7,(mapW-6)/north.w,(mapH-8)/north.h));
    const pos=layoutPlaceMapSymbol(symbolFrame,north.w*k,north.h*k,symbols.northPos,occupiedSymbols);
    svg+=compassSVG(north,pos.x,pos.y,k,'map');
  }

  svg+=`<defs>${Object.values(hatchDefs).join('')}</defs>`;
  svg+='</svg>';
  if(!current())return false;
  if(output){
    // Os recursos demorados já estão na memória do pedido. Se a folha foi editada
    // durante a leitura, a composição seguinte usa as propriedades atuais.
    if((S._loRenderId||0)!==renderId||(S._loRenderEpoch||0)!==epoch||
       crs!==S.workCRS||presentation!==layoutPresentationSignature()||inputs!==layoutGridInputsSignature())return false;
    const geo={crs,rect:[mL,mT,mapW,mapH],bounds:[x0,y0,x1,y1]};
    return {svg,paper:sheetPaper,geo,cacheKey:loBlobKey(),pdfKey:loPDFKey(),
      plateName:mode==='a4'?S.plates?.find(p=>p.id===S.plateId)?.name:null,figureName:mode==='fig' && figureCurrent()?figureName(figureCurrent()):null,orthoPreview:imgVis&&!orthoNative,
      terrainWarning:[...terrainWarnings].join(' '),
      basemapWarning:baseCapture?.avisoSaida||(baseCapture?.aviso?'Saída com o fundo incompleto — '+baseCapture.aviso:'')};
  }
  S._lastTerrainDpi=terrainVisible?terrainDpi:0;
  if(dimEl&&terrainWarnings.size)dimEl.textContent=dim+' · '+[...terrainWarnings].join(' ');
  const Z=S.loZoom||1;
  wrap.innerHTML=`<div class="sheet" style="width:${(PW*3*Z).toFixed(1)}px;height:${(PH*3*Z).toFixed(1)}px">${svg}</div>`;
  const s=wrap.querySelector('svg'); s.setAttribute('width','100%'); s.setAttribute('height','100%');
  S._lastSVG=svg;
  for(const controls of document.querySelectorAll('.lo-symbol-controls'))controls.syncMapSymbols?.();
  S._loGridGeometry=gridGeometry;S._loGridInputs=layoutGridInputsSignature();
  S._lastOrthoDpi=orthoDpi;S._lastOrthoRequestDpi=orthoRequestDpi;S._lastLayoutNative=orthoNative;S._orthoPx=orthoPx;
  S._lastLayoutSource=source;S._lastLayoutSourceImage=sourceImage;
  S._lastLayoutURL=sourceURL;S._lastLayoutSignature=JSON.stringify([!!S.orthoDispFull,S.workCRS,epoch,presentation]);
  S._lastSVGRevision=(S._lastSVGRevision||0)+1;
  plotCatalog.revision=S._lastSVGRevision;S._loPlotCatalog=plotCatalog;
  window.GeoMineLayoutLive?.rendered();
  if(refineOrtho)void refineOrtho(wrap).catch(error=>{
    if(current()&&error.name!=='AbortError')console.warn('Ortofoto na prancha:',error.message);
  });
  /* Fundo incompleto na tela: a folha foi desenhada e o aviso fica no painel
     do fundo (e num toast, uma vez por mensagem). */
  const baseAviso=baseCapture&&baseCapture.aviso||'';
  const viewStatus=document.getElementById('loBaseStatus');
  const setViewStatus=base=>{
    if(viewStatus)viewStatus.textContent=[terrainReads.length?'Carregando o MDT original…':[...terrainWarnings].join(' '),base].filter(Boolean).join(' ');
  };
  setViewStatus(baseAviso);
  clearTimeout(S._loBaseRefreshTimer);
  if(baseRefresh){
    setViewStatus('Atualizando o fundo…');
    S._loBaseRefreshTimer=setTimeout(()=>{
      if(!current())return;
      const b=baseRefresh;
      void captureBasemap(b.x0,b.y0,b.x1,b.y1,b.crs,b.target,b.base,{tolerante:true,background:true,isCurrent:current}).then(capture=>{
        if(!current()||!capture?.dataURL)return;
        const target=wrap.querySelector('[data-layout-role="basemap"]');if(!target)return;
        const content=baseImage(capture);target.innerHTML=content;
        S._loLastBasemap={base:baseName,crs,capture};
        S._lastSVG=S._lastSVG.replace(/<g data-layout-role="basemap">[\s\S]*?<\/g>/,'<g data-layout-role="basemap">'+content+'</g>');
        setViewStatus(capture.aviso||'');
      }).catch(error=>{if(current()&&error.name!=='AbortError')setViewStatus(error.message);});
    },250);
  }
  if(exporting){
    // na saída o aviso aparece toda vez: a pessoa precisa saber como a figura copiada saiu
    if(baseCapture&&baseCapture.avisoSaida)toast(baseCapture.avisoSaida);
    else if(baseAviso)toast('Saída com o fundo incompleto — '+baseAviso);
  }else{
    if(baseAviso&&S._loBaseAvisoMostrado!==baseAviso)toast('Fundo do Layout incompleto — '+baseAviso);
    S._loBaseAvisoMostrado=baseAviso;
  }
  syncZoomUI();
  if(terrainReads.length){
    const results=await Promise.all(terrainReads.map(read=>read()));
    if(!current()||S._view!=='layout')return false;
    return buildLayout({...options,terrainReady:new Map(results)});
  }
  return true;
}

/* ---------------------------------------------------------------------------
   ZOOM DA FOLHA (modo Layout)
   A folha é um <div class="sheet"> em px com o SVG a 100%. Zoom = mudar o
   tamanho do div: o SVG é vetorial, então não perde nitidez, e todas as
   conversões mm↔px do arrastar/🎯 usam getBoundingClientRect — seguem certas.
   Roda        → zoom da folha (0,15×–10×), ancorado no cursor
   Ctrl+roda   → muda a ESCALA do mapa (1:X) e redesenha
   --------------------------------------------------------------------------- */
S.loZoom=1;
function syncZoomUI(){
  const b=document.getElementById('btnZoomFit');
  if(b) b.textContent=Math.round((S.loZoom||1)*100)+'%';
}
/* Ajusta a leitura das fontes à densidade de pixels após o zoom da folha. */
function loZoomAutoOrtho(){
  /* COLISÃO DE NOMES: este temporizador usava S._loT, o MESMO campo em que
     buildLayout guarda a transformação da moldura (x0/y1/mmPerM/mL/mT/...).
     Ao mexer no zoom da folha, o objeto virava um id de timer e o arrasto do
     CENTRO do mapa parava de funcionar (dentroDoMapa lia PW indefinido).
     O timer passa a ter campo próprio. */
  clearTimeout(S._loOrthoTimer);
  S._loOrthoTimer=setTimeout(()=>{
    if(document.getElementById('layout').style.display==='none') return;
    const alvo=layoutDpiTarget(),ortho=S.img&&S.img._img0&&S.img.visible!==false;
    const terrain=S._lastTerrainDpi>0&&alvo>S._lastTerrainDpi*1.15;
    if(!terrain&&(!ortho||layoutSourceCurrent()&&S._lastLayoutNative&&alvo<=(S._lastOrthoRequestDpi||0)*1.15))return;
    buildLayout();                                             // preserva S.loZoom
  }, 450);
}
function setLoZoom(z, ev){
  loZoomAutoOrtho();
  const wrap=document.getElementById('sheetWrap');
  const sheet=wrap && wrap.querySelector('.sheet');
  z=Math.max(0.15, Math.min(10, z));
  if(!sheet || !S._loPaper){ S.loZoom=z; syncZoomUI(); return; }
  const {PW,PH}=S._loPaper;
  const r0=sheet.getBoundingClientRect();
  // ponto do papel sob o cursor (fração 0..1) — âncora do zoom
  const fx=ev? Math.max(0,Math.min(1,(ev.clientX-r0.left)/r0.width)) : 0.5;
  const fy=ev? Math.max(0,Math.min(1,(ev.clientY-r0.top )/r0.height)) : 0.5;
  const ax=ev? ev.clientX : r0.left+r0.width/2;
  const ay=ev? ev.clientY : r0.top +r0.height/2;
  S.loZoom=z;
  sheet.style.width =(PW*3*z).toFixed(1)+'px';
  sheet.style.height=(PH*3*z).toFixed(1)+'px';
  const r1=sheet.getBoundingClientRect();
  wrap.scrollLeft += (r1.left + fx*r1.width ) - ax;
  wrap.scrollTop  += (r1.top  + fy*r1.height) - ay;
  syncZoomUI();
}
/* Reserve the docked command area for the Layout's actual scroll viewport.
   Moving only the paper or adding padding leaves the seal behind the dock. */
function layoutViewportSync(){
  const layout=document.getElementById('layout'),host=document.getElementById('main');
  if(!layout||!host)return;
  const box=host.getBoundingClientRect();let overlap=0;
  for(const element of [document.getElementById('cmdBox'),document.querySelector('.readout')]){
    if(!element||getComputedStyle(element).display==='none')continue;
    if(element.id==='cmdBox'&&CMD.modo==='flut')continue;
    const r=element.getBoundingClientRect();
    if(r.width>0&&r.height>0&&r.right>box.left&&r.left<box.right&&r.bottom>box.top&&r.top<box.bottom)
      overlap=Math.max(overlap,Math.ceil(box.bottom-r.top+1));
  }
  const bottom=overlap+'px';if(layout.style.bottom!==bottom)layout.style.bottom=bottom;
}
(function(){
  let frame=0;
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;layoutViewportSync();});};
  // Observe the containers, not the sheet being resized, to avoid resize loops.
  if(window.ResizeObserver){const observer=new ResizeObserver(schedule);
    for(const element of [document.getElementById('main'),document.getElementById('cmdBox'),document.querySelector('.readout')])
      if(element)observer.observe(element);
  }
  const commands=document.getElementById('cmdBox');
  if(commands&&window.MutationObserver)new MutationObserver(schedule).observe(commands,{attributes:true,attributeFilter:['style','class']});
  window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);schedule();
})();
function fitLoZoom(){
  const wrap=document.getElementById('sheetWrap');
  if(!wrap || !S._loPaper) return;
  layoutViewportSync();
  const {PW,PH}=S._loPaper,style=getComputedStyle(wrap);
  // The basemap buttons occupy padding outside the printable sheet.
  const px=(parseFloat(style.paddingLeft)||0)+(parseFloat(style.paddingRight)||0),
    py=(parseFloat(style.paddingTop)||0)+(parseFloat(style.paddingBottom)||0);
  const z=Math.min((wrap.clientWidth-px-40)/(PW*3), (wrap.clientHeight-py-40)/(PH*3));
  setLoZoom(isFinite(z)&&z>0? z : 1, null);
  wrap.scrollLeft=(wrap.scrollWidth-wrap.clientWidth)/2;
  wrap.scrollTop =0;
}
(function(){
  const wrap=document.getElementById('sheetWrap');
  wrap.addEventListener('wheel', e=>{
    if(!S._loPaper) return;
    e.preventDefault();                       // sem isso a página/rolagem rouba o gesto
    if(e.ctrlKey||e.metaKey){                 // ---- escala cartográfica 1:X ----
      const inp=document.getElementById('loScale');
      const cur=+inp.value||5000;
      const PASSOS=(typeof ESCALA_PASSOS!=='undefined'&&ESCALA_PASSOS.length)? ESCALA_PASSOS :
                   [100,200,250,500,1000,1500,2000,2500,3000,4000,5000,7500,
                    10000,15000,20000,25000,50000,75000,100000,250000,500000,1000000];
      let i=PASSOS.findIndex(v=>v>=cur); if(i<0) i=PASSOS.length-1;
      if(e.deltaY<0) i=Math.max(0,i-1);        // roda p/ cima = aproxima (escala menor)
      else i=Math.min(PASSOS.length-1, (PASSOS[i]===cur? i+1 : i));
      const nv=PASSOS[i];
      if(nv!==cur){ inp.value=nv; buildLayout(); toast('Escala 1:'+nv.toLocaleString('pt-BR')); }
      return;
    }
    const f=Math.exp(-e.deltaY*0.0015);       // ---- zoom da folha ----
    setLoZoom((S.loZoom||1)*f, e);
  }, {passive:false});
  wrap.addEventListener('dblclick', e=>{      // duplo clique fora do papel = ajustar
    if(e.target.closest && e.target.closest('.sheet')) return;
    fitLoZoom();
  });
})();
function esc(s){return String(s).replace(/[<>&]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;'}[c]));}

function layoutExportOrigin(){
  const session=()=>window.GeoMineSessionAutosave?.state;
  const project=S.projectId,generation=session()?.generation,owner=session()?.ownerUid;
  const mode=S.loMode||'fig',plate=S.plateId,figure=S.figureId,format=S.loPranchaFormato;
  const sameProject=()=>S.projectId===project&&session()?.generation===generation&&session()?.ownerUid===owner;
  const active=()=>sameProject()&&(S.loMode||'fig')===mode&&
    (mode!=='fig'||S.figureId===figure)&&(mode!=='a4'||(S.plateId===plate&&S.loPranchaFormato===format));
  const check=()=>{
    if(!active())throw new DOMException('A saída foi cancelada ao trocar de projeto ou de prancha.','AbortError');
  };
  return {sameProject,active,check};
}
let layoutPendingFrame=null;
async function layoutExportFrame(dpi=300,origin=layoutExportOrigin()){
  origin.check();
  if(layoutPendingFrame?.dpi===dpi&&layoutPendingFrame.origin.active())return layoutPendingFrame.promise;
  // A prévia pode repintar enquanto os arquivos são lidos. Cada pedido conserva
  // seus próprios recursos até obter um SVG e um tamanho de papel da mesma composição.
  const resources=new Map();
  const asset=(id,key,read)=>{
    const previous=resources.get(id);
    if(previous&&key.length===previous.key.length&&key.every((v,i)=>Object.is(v,previous.key[i])))return previous.value;
    const value=read();
    resources.set(id,{key,value});
    return value;
  };
  const output={origin,asset};
  const pending={origin,dpi};
  layoutPendingFrame=pending;
  try{
    pending.promise=(async()=>{
      await fontesProntas();
      for(;;){
        origin.check();
        const frame=await buildLayout({exporting:true,dpi,output});
        origin.check();
        if(frame===false)continue;
        if(!frame?.svg)throw new Error('A prancha está vazia.');
        const warning=[frame.basemapWarning,frame.terrainWarning].filter(Boolean).join(' ');if(warning)toast(warning);
        return {...frame,origin};
      }
    })();
    return await pending.promise;
  }finally{
    if(layoutPendingFrame===pending)layoutPendingFrame=null;
  }
}
async function ensureLayoutForExport(dpi=300){
  return (await layoutExportFrame(dpi)).svg;
}
/* No iPad as exportações do Layout vão direto para a pasta do projeto no
   Google Drive (download → saveExport). Gerar a prancha a 300 dpi demora mais
   do que o toque vale para o navegador; por isso a autorização do Drive, se
   estiver vencida, é pedida aqui, logo no toque e antes de gerar. Falha ou
   recusa não impede a exportação: download() resolve depois. */
async function layoutExportDriveReady(){
  try{await window.GeoMineDriveSave?.prepareExport?.(S.projectId||null);}catch(_){}
}
function figureFileName(frame,fallback){
  return frame.figureName?.replace(/[\\/:*?"<>|\u0000-\u001F]+/g,'_').trim() || fallback;
}
async function exportLayoutSVG(){
  const origin=layoutExportOrigin();
  try{
    const frame=await layoutExportFrame(300,origin);
    origin.check();
    return await download(new Blob([frame.svg],{type:'image/svg+xml'}),figureFileName(frame,'layout')+'.svg');
  }
  catch(e){toast('Falha ao exportar: '+(e.message||e));return false;}
}
async function rasterizeLayout(dpi=300,frame){ // Promise<canvas>
  // Copiar e PNG usam a mesma resolução do desenho preparado, nunca a prévia de 200 dpi.
  dpi=Number.isFinite(+dpi)&&+dpi>0?Math.max(300,+dpi):300;
  frame=frame||await layoutExportFrame(dpi);
  frame.origin.check();
  const {svg,paper:P}=frame;
  return new Promise((res,rej)=>{
    const scaleFactor=dpi/25.4;  // px por mm
    const width=Math.round(P.PW*scaleFactor),height=Math.round(P.PH*scaleFactor);
    const rasterSVG=svg.replace(/<svg\b[^>]*>/,tag=>tag.replace('<svg ','<svg preserveAspectRatio="none" ').replace(/\bwidth="[^"]*"/,'width="'+width+'"').replace(/\bheight="[^"]*"/,'height="'+height+'"'));
    const img=new Image(); const svgBlob=new Blob([rasterSVG],{type:'image/svg+xml;charset=utf-8'});
    const url=URL.createObjectURL(svgBlob);
    img.onload=()=>{
      try{
        frame.origin.check();
        const cv=document.createElement('canvas');
        cv.width=width;cv.height=height;
        const ctx=cv.getContext('2d'); ctx.fillStyle='#fff'; ctx.fillRect(0,0,cv.width,cv.height);
        ctx.drawImage(img,0,0,cv.width,cv.height);res(cv);
      }catch(error){rej(error);}
      finally{URL.revokeObjectURL(url);}
    };
    img.onerror=()=>{URL.revokeObjectURL(url); rej(new Error('Falha ao rasterizar'));};
    img.src=url;
  });
}

/* ---------- Exportação PDF (autocontida, sem bibliotecas externas) ----------
   Gera um PDF de 1 página com o tamanho EXATO do papel do layout (A4 = 210×297 mm)
   e a folha rasterizada preenchendo a página inteira, 1:1. As margens do desenho
   (direita 25 mm, demais 7 mm no modo A4·selo) já vêm embutidas no SVG, de modo
   que o PDF sai idêntico à imagem exibida na tela.                              */
function b64ToBytes(b64){
  const bin=atob(b64); const u=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i);
  return u;
}
/* A moldura usa as unidades da composição, com origem no alto à esquerda.
   Os limites do mapa pertencem ao CRS que desenhou aquela imagem. */
function pdfPlaceMap(map, x, y, scaleX, scaleY){
  const [left,top,width,height]=map.rect;
  return {...map,rect:[x+left*scaleX,y+top*scaleY,width*scaleX,height*scaleY]};
}

function pdfFigureInBox(capture, x, y, width, height){
  if(!capture)throw new Error('Para georreferenciar o mapa desta proposta, use “Inserir mapa do modo Figura” e exporte novamente.');
  const {map,PW,PH}=capture;
  const scale=Math.min(width/PW,height/PH);
  // A imagem SVG da proposta usa preserveAspectRatio="xMidYMid meet".
  return pdfPlaceMap(map,x+(width-PW*scale)/2,y+(height-PH*scale)/2,scale,scale);
}

/* ISO 32000. LPTS e Bounds são relativos à moldura do mapa. GPTS contém
   latitude, longitude no datum geográfico do GCS, inclusive quando o papel
   foi desenhado em coordenadas projetadas (por exemplo SIRGAS ou SAD69). */
function pdfMapDictionaries(map, paperWidth, paperHeight, widthPt, heightPt, first){
  const {rect,bounds}=map, crs=String(map.crs||'').trim().toUpperCase();
  let [left,top,width,height]=rect, [west,south,east,north]=bounds;
  if(![...rect,...bounds,paperWidth,paperHeight].every(Number.isFinite)||
     !(width>0&&height>0&&east>west&&north>south&&paperWidth>0&&paperHeight>0)||
     left<-.000001||top<-.000001||left+width>paperWidth+.000001||top+height>paperHeight+.000001)
    throw new Error('A moldura do mapa não tem uma extensão válida para o PDF.');

  const wkt=window.GeoMineBatchExport.prjText(crs);
  const projected=wkt.startsWith('PROJCS[');
  if(!projected&&(west < -180||east > 180||south < -90||north > 90)){
    // Uma folha em graus pode enquadrar também espaço em branco além dos polos.
    // A parte terrestre conserva exatamente a transformação da imagem.
    const w=Math.max(-180,west),e=Math.min(180,east),s=Math.max(-90,south),n=Math.min(90,north);
    if(e<=w||n<=s)throw new Error('A moldura está fora da extensão geográfica do projeto. Confira o enquadramento.');
    const dx=width/(east-west),dy=height/(north-south);
    left+=(w-west)*dx;top+=(north-n)*dy;width=(e-w)*dx;height=(n-s)*dy;
    west=w;east=e;south=s;north=n;
  }
  const geog=projected?wkt.slice(wkt.indexOf('GEOGCS['),wkt.indexOf(',PROJECTION[')):wkt;
  const nativeToDegrees=proj4(crs,geog);
  const ground=[];
  for(const xy of [[west,north],[west,south],[east,south],[east,north]]){
    const [lon,lat]=nativeToDegrees.forward(xy);
    if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180.00000001)
      throw new Error('A moldura está fora do domínio de '+crs+'. Confira o enquadramento e o sistema de coordenadas.');
    ground.push(lat,lon);
  }
  const pts=[left/paperWidth*widthPt,(1-(top+height)/paperHeight)*heightPt,
    (left+width)/paperWidth*widthPt,(1-top/paperHeight)*heightPt];
  const numbers=values=>values.map(n=>n.toFixed(12)).join(' ');
  const local='0 1 0 0 1 0 1 1';
  const code=Number(String(crs).split(':')[1]);
  // Estes três identificadores históricos do GeoMine não existem no EPSG.
  // A definição WKT completa preserva a projeção e o datum também nesse caso.
  const authority=code>=22518&&code<=22520?'':' /EPSG '+code;
  const literal=wkt.replace(/([()\\])/g,'\\$1');
  return [
    `<< /Type /Viewport /Name (Mapa) /BBox [${numbers(pts)}] /Measure ${first+1} 0 R >>`,
    `<< /Type /Measure /Subtype /GEO /Bounds [${local}] /LPTS [${local}] /GPTS [${numbers(ground)}] /GCS ${first+2} 0 R >>`,
    `<< /Type /${projected?'PROJCS':'GEOGCS'}${authority} /WKT (${literal}) >>`
  ];
}

/* PDF multipágina. Cada página cartográfica traz sua própria moldura geo. */
function buildPDFmulti(pages){
  const MM2PT=72/25.4, enc=t=>new TextEncoder().encode(t);
  const n=pages.length;
  // objetos: 1=Catalog, 2=Pages, depois por página: Page, Contents, Image
  const kids=[]; for(let i=0;i<n;i++) kids.push(`${3+i*3} 0 R`);
  const objs=[];
  const spatial=pages.some(pg=>pg.geo);
  const extensions=spatial?' /Extensions << /ADBE << /BaseVersion /1.7 /ExtensionLevel 3 >> >>':'';
  objs[1]={b:enc(`<< /Type /Catalog /Pages 2 0 R${extensions} >>`)};
  let nextGeo=3+n*3;
  objs[2]={b:enc(`<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${n} >>`)};
  pages.forEach((pg,i)=>{
    const o=3+i*3, W=pg.PW*MM2PT, H=pg.PH*MM2PT;
    let viewport='';
    if(pg.geo){
      const objects=pdfMapDictionaries(pg.geo,pg.PW,pg.PH,+W.toFixed(2),+H.toFixed(2),nextGeo);
      viewport=`/VP [${nextGeo} 0 R] `;
      for(const object of objects)objs[nextGeo++]={b:enc(object)};
    }
    objs[o]={b:enc(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W.toFixed(2)} ${H.toFixed(2)}] `+
      `${viewport}/Resources << /XObject << /Im0 ${o+2} 0 R >> >> /Contents ${o+1} 0 R >>`)};
    const c=`q ${W.toFixed(2)} 0 0 ${H.toFixed(2)} 0 0 cm /Im0 Do Q`;
    objs[o+1]={b:enc(`<< /Length ${c.length} >>\nstream\n${c}\nendstream`)};
    objs[o+2]={img:pg.jpeg, hdr:enc(`<< /Type /XObject /Subtype /Image /Width ${pg.pxW} /Height ${pg.pxH} `+
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.jpeg.length} >>\nstream\n`)};
  });
  const total=nextGeo-1;
  const parts=[]; let off=0; const xref=[];
  const push=u=>{parts.push(u); off+=u.length;};
  push(enc((spatial?'%PDF-1.7':'%PDF-1.4')+'\n%\xE2\xE3\xCF\xD3\n'));
  for(let i=1;i<=total;i++){
    xref[i]=off;
    push(enc(`${i} 0 obj\n`));
    const o=objs[i];
    if(o.img){ push(o.hdr); push(o.img); push(enc('\nendstream')); }
    else push(o.b);
    push(enc('\nendobj\n'));
  }
  const xrefPos=off;
  let x=`xref\n0 ${total+1}\n0000000000 65535 f \n`;
  for(let i=1;i<=total;i++) x+=String(xref[i]).padStart(10,'0')+' 00000 n \n';
  x+=`trailer\n<< /Size ${total+1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  push(enc(x));
  return new Blob(parts,{type:'application/pdf'});
}

/* Exporta TODAS as pranchas num único PDF, uma página por prancha */
async function exportAllPlatesPDF(){
  if(S.loMode!=='a4'){ toast('Disponível no modo Prancha · selo'); return; }
  const origin=layoutExportOrigin();
  await layoutExportDriveReady();
  if(!origin.active())return;
  platesInit(); plateCapture();
  const volta=S.plateId;
  let pageOrigin=origin;
  const sheets=S.plates.slice(),numbers=sheets.map(pl=>pl.f.loFolha);
  const checkOrder=()=>{
    if(sheets.length!==S.plates.length||sheets.some((pl,i)=>S.plates[i]!==pl||pl.f.loFolha!==numbers[i]))
      throw new Error('A sequência de folhas mudou. Gere o PDF novamente.');
  };
  const pages=[];
  try{
    for(const pl of sheets){
      checkOrder();
      showLoad(`Gerando “${pl.name}” (${pages.length+1}/${S.plates.length})…`);
      S.plateId=pl.id; plateApply(pl);
      pageOrigin=layoutExportOrigin();
      const frame=await layoutExportFrame(300,pageOrigin);
      const P=frame.paper,cv=await rasterizeLayout(300,frame);
      frame.origin.check();checkOrder();
      pages.push({jpeg:b64ToBytes(cv.toDataURL('image/jpeg',0.92).split(',')[1]),
                  PW:P.PW, PH:P.PH, pxW:cv.width, pxH:cv.height, geo:frame.geo});
    }
    const blob=buildPDFmulti(pages);
    hideLoad();
    download(blob,'pranchas.pdf');
    toast(`PDF georreferenciado com ${pages.length} prancha(s) · 300 dpi`);
  }catch(e){ hideLoad(); toast('Falha ao gerar o PDF: '+e.message); }
  finally{
    const pl=pageOrigin.active()&&S.plates.find(p=>p.id===volta);
    if(pl){ S.plateId=volta; plateApply(pl); renderPlateTabs(); buildLayout(); }
  }
}

function buildPDF(jpegBytes,PW,PH,pxW,pxH,geo){
  return buildPDFmulti([{jpeg:jpegBytes,PW,PH,pxW,pxH,geo}]);
}
/* Gera o PDF da prancha aberta (300 dpi). Usado por Exportar → PDF e por
   Compartilhar; o arquivo pronto fica guardado para o Compartilhar (ver
   shareLayoutPDF) enquanto a prancha não mudar. */
async function layoutPDFFile(origin=layoutExportOrigin()){
  if(S.loMode==='prop')return propPDFFile(origin);
  const frame=await layoutExportFrame(300,origin);
  const P=frame.paper,cv=await rasterizeLayout(300,frame);
  origin.check();
  const jpeg=b64ToBytes(cv.toDataURL('image/jpeg',0.92).split(',')[1]);
  const blob=buildPDF(jpeg,P.PW,P.PH,cv.width,cv.height,frame.geo);
  const fmt=P.format||'auto';
  const nome=(P.mode==='a4' && frame.plateName)? frame.plateName.replace(/[^\w\-]+/g,'_')+'_'+fmt.toUpperCase() : (P.mode==='a4'?'prancha_'+fmt.toUpperCase():figureFileName(frame,'figura'));
  const rot=P.format==='a3l'?'A3 paisagem':P.format==='a4p'?'A4 retrato':'Figura';
  const pronto={blob,nome:nome+'.pdf',descricao:`PDF${frame.geo?' georreferenciado':''} ${rot} · ${P.PW}×${P.PH} mm · 300 dpi`+(P.mode==='a4'?' · margens 7/7/7/25 mm':'')};
  if(frame.pdfKey===loPDFKey())_loPDF={key:frame.pdfKey,...pronto};
  return pronto;
}
async function exportLayoutPDF(){
  const origin=layoutExportOrigin();
  await layoutExportDriveReady();
  try{
    showLoad('Gerando PDF…');
    const f=await layoutPDFFile(origin);
    origin.check();
    hideLoad();
    download(f.blob,f.nome);
    toast(f.descricao);
  }catch(e){ hideLoad(); toast('Falha ao gerar PDF: '+e.message); }
}
/* COMPARTILHAR A PRANCHA (22/11/2026: "aqui deve ter um ícone de opção de
   compartilhamento", com o print do Layout no iPad). O ícone ao lado de
   Exportar abre a folha de compartilhar do aparelho (WhatsApp, e-mail,
   AirDrop, Salvar em Arquivos…) com o PDF da prancha aberta.
   O navegador só abre essa folha dentro de um toque, e gerar a prancha a 300
   dpi demora mais do que o toque vale. Por isso:
   - se o PDF desta prancha já está pronto (acabou de ser exportado ou
     compartilhado e nada mudou), a folha abre no próprio toque;
   - senão o PDF é gerado e, se o toque já venceu, uma caixa pequena avisa que
     ele está pronto e pede o toque que abre a folha. */
function layoutShareSupported(){
  try{
    if(typeof navigator.share!=='function'||typeof navigator.canShare!=='function')return false;
    return navigator.canShare({files:[new File(['%PDF-'],'prancha.pdf',{type:'application/pdf'})]})===true;
  }catch(_){return false;}
}
function loPDFKey(){
  const P=S._loPaper||{};
  return ['geopdf-300dpi',loBlobKey(),S.workCRS,S.loCenter?.join(','),S.plateId||'',P.format||'',P.mode||''].join('|');
}
function layoutShareAsk(file){
  return new Promise(resolve=>{
    document.getElementById('gmLayoutShareReady')?.remove();
    const bg=document.createElement('div');bg.id='gmLayoutShareReady';bg.className='modal-bg on';
    bg.innerHTML='<div class="modal" role="dialog" aria-modal="true" aria-labelledby="gmLayoutShareTitle" style="width:min(380px,100%)">'+
      '<div class="modal-h"><b id="gmLayoutShareTitle">Prancha pronta para compartilhar</b></div>'+
      '<div class="modal-b"><div class="hint" data-text style="margin-bottom:12px"></div>'+
      '<div style="display:flex;gap:8px">'+
      '<button type="button" class="tbtn" data-choice="cancel" style="flex:1;justify-content:center">Cancelar</button>'+
      '<button type="button" class="tbtn" data-choice="share" style="flex:2;justify-content:center;background:var(--amber);color:#1a1206;font-weight:600">Compartilhar</button>'+
      '</div></div></div>';
    bg.querySelector('[data-text]').textContent=file.name+' · '+(file.size/1048576).toFixed(1).replace('.',',')+' MB';
    let done=false;
    const finish=value=>{if(done)return;done=true;bg.remove();resolve(value);};
    bg.querySelector('[data-choice="cancel"]').onclick=()=>finish(false);
    bg.addEventListener('click',e=>{if(e.target===bg)finish(false);});
    // A folha de compartilhar é chamada dentro deste toque.
    bg.querySelector('[data-choice="share"]').onclick=()=>{
      const sharing=navigator.share({files:[file],title:file.name});
      finish(true);
      sharing.catch(e=>{if(e&&e.name!=='AbortError')toast('Não foi possível compartilhar: '+(e&&e.message||e));});
    };
    document.body.append(bg);
  });
}
async function layoutShareOpen(file){
  try{await navigator.share({files:[file],title:file.name});return true;}
  catch(e){
    if(e&&e.name==='AbortError')return false;     // a pessoa fechou a folha de compartilhar
    if(!e||e.name!=='NotAllowedError'){toast('Não foi possível compartilhar: '+(e&&e.message||e));return false;}
  }
  return layoutShareAsk(file);                    // o toque venceu durante a geração: pede o toque com o PDF pronto
}
async function shareLayoutPDF(){
  if(!layoutShareSupported()){toast('Este navegador não compartilha arquivos. Use Exportar.');return false;}
  let pronto=S.loMode!=='prop'&&_loPDF&&_loPDF.key===loPDFKey()&&layoutSourceCurrent()?_loPDF:null;
  if(!pronto){
    try{showLoad('Preparando a prancha para compartilhar…');pronto=await layoutPDFFile();}
    catch(e){hideLoad();toast('Falha ao gerar PDF: '+(e&&e.message||e));return false;}
    hideLoad();
  }
  return layoutShareOpen(new File([pronto.blob],pronto.nome,{type:'application/pdf'}));
}
/* PNG sem recompressão: declara 300 dpi no chunk pHYs e preserva IDAT. */
async function layoutPNG300(cv){
  const blob=await new Promise((resolve,reject)=>cv.toBlob(b=>b?resolve(b):reject(new Error('Falha ao gerar PNG')),'image/png'));
  const bytes=new Uint8Array(await blob.arrayBuffer());
  const view=new DataView(bytes.buffer),parts=[bytes.slice(0,8)];
  const chunk=new Uint8Array(21),dv=new DataView(chunk.buffer);
  dv.setUint32(0,9);chunk.set([112,72,89,115],4);
  dv.setUint32(8,Math.round(300/0.0254));dv.setUint32(12,Math.round(300/0.0254));chunk[16]=1;
  let crc=0xffffffff;
  for(let i=4;i<17;i++){crc^=chunk[i];for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
  dv.setUint32(17,(crc^0xffffffff)>>>0);
  let inserted=false;
  for(let pos=8;pos<bytes.length;){
    if(pos+12>bytes.length)throw new Error('PNG incompleto');
    const size=view.getUint32(pos),end=pos+12+size;
    if(end>bytes.length)throw new Error('PNG incompleto');
    const type=String.fromCharCode(...bytes.slice(pos+4,pos+8));
    if(type!=='pHYs')parts.push(bytes.slice(pos,end));
    if(type==='IHDR'){parts.push(chunk);inserted=true;}
    pos=end;
  }
  if(!inserted)throw new Error('PNG sem cabeçalho');
  return new Blob(parts,{type:'image/png'});
}
async function exportLayoutPNG(){
  const origin=layoutExportOrigin();
  try{
    const frame=await layoutExportFrame(300,origin);
    const blob=await layoutPNG300(await rasterizeLayout(300,frame));
    origin.check();
    await download(blob,figureFileName(frame,'layout')+'.png');
  }
  catch(e){ toast(e.message+' — use SVG'); }
}
/* Entrega de imagem em cascata:
   1) área de transferência (desktop) — Ctrl+V no Word;
   2) folha de COMPARTILHAR (Android) — o Chrome do Android não suporta copiar
      imagem via ClipboardItem; a folha nativa manda direto ao Docs/WhatsApp;
   3) download do PNG, como último recurso.                                  */
async function entregarImagem(blob, nome){
  // 1) copiar
  try{
    if(navigator.clipboard && window.ClipboardItem){
      await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
      toast('Imagem copiada — cole no documento (Ctrl+V)');
      return;
    }
    throw new Error('ClipboardItem indisponível');
  }catch(e1){
    // 2) compartilhar (Android/iOS)
    try{
      const file=new File([blob], nome+'.png', {type:'image/png'});
      if(navigator.canShare && navigator.canShare({files:[file]})){
        await navigator.share({files:[file], title:nome});
        return;                                    // usuário escolheu o destino
      }
      throw new Error('share indisponível');
    }catch(e2){
      if(e2 && e2.name==='AbortError') return;     // usuário fechou a folha: silêncio
      // 3) baixar
      await download(blob,nome+'.png');
    }
  }
}
/* Cache do PNG do layout. Existe por causa da ativação transiente: o
   clipboard só aceita escrita nos primeiros segundos após o clique, e
   rasterizar uma planta grande demora mais que isso. Com o blob pronto em
   mãos, a escrita é imediata — e escrever um blob PRONTO, e não uma promessa,
   é o que o Google Docs consegue colar.                                     */
/* HTML conserva o tamanho de impressão quando o editor ignora pHYs.
   O PNG embutido é o mesmo, sem redimensionar nem recomprimir pixels. */
async function layoutClipboardHTML(blob,width,height){
  const bytes=new Uint8Array(await blob.arrayBuffer());
  let binary='';
  for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
  const w=width*96/300,h=height*96/300;
  return new Blob([`<html><body><!--StartFragment--><img src="data:image/png;base64,${btoa(binary)}" width="${w.toFixed(3)}" height="${h.toFixed(3)}" style="width:${(width/300*25.4).toFixed(3)}mm;height:${(height/300*25.4).toFixed(3)}mm" alt="Figura GeoMine — 300 dpi"><!--EndFragment--></body></html>`],{type:'text/html'});
}
async function writeLayoutClipboard(blob,html){
  if(html){
    try{
      await navigator.clipboard.write([new ClipboardItem({'image/png':blob,'text/html':html})]);
      return;
    }catch(e){ /* Editores/navegadores sem HTML continuam recebendo PNG integral. */ }
  }
  await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
}
let _loBlob=null, _loBlobKey=null, _loHTML=null, _loPixels='', _loPDF=null;
function loBlobKey(){
  const P=S._loPaper||{};
  return ['png-300dpi-physical-v4',S.projectId,window.GeoMineSessionAutosave?.state?.generation,
    layoutGridInputsSignature(),layoutPresentationSignature(),S._loRenderId||0,S._lastSVGRevision||0,S._loRenderEpoch||0,P.PW||0,P.PH||0,!!S.orthoDispFull].join('|');
}
function loBlobInvalida(){ _loBlob=null; _loBlobKey=null; _loHTML=null; _loPixels=''; _loPDF=null; }

async function copyLayoutIMG(){
  const origin=layoutExportOrigin(),chave=loBlobKey();
  /* iPad/iPhone (WebKit): só o PNG vai para a área de transferência. A dupla
     PNG+HTML pode ser recusada e a segunda tentativa já cai fora do toque. */
  const webkitMovel=/iP(hone|ad|od)/.test(navigator.userAgent||'')||(/Mac/.test(navigator.platform||'')&&navigator.maxTouchPoints>1);
  // 1) cache válido: escreve o blob pronto, dentro da ativação do clique
  if(_loBlob && _loBlobKey===chave && layoutSourceCurrent()){
    const cached=_loBlob,dimensions=_loPixels;
    try{
      if(webkitMovel&&navigator.clipboard&&window.ClipboardItem)await navigator.clipboard.write([new ClipboardItem({'image/png':_loBlob})]);
      else await writeLayoutClipboard(_loBlob,_loHTML);
      if(origin.active())toast(`Layout copiado · 300 dpi · ${dimensions} — cole no documento (Ctrl+V)`);
      return;
    }catch(e){if(origin.active())await entregarImagem(cached,'layout');return;}
  }
  // 2) primeira vez: rasteriza, guarda e tenta copiar
  let blob=null,html=null,pixels='',frame;
  const prepara=async()=>{
    try{
      showLoad('Gerando imagem…');
      frame=await layoutExportFrame(300,origin);
      const cv=await rasterizeLayout(300,frame);
      blob=await layoutPNG300(cv);
      if(!webkitMovel)html=await layoutClipboardHTML(blob,cv.width,cv.height);
      pixels=`${cv.width}×${cv.height} px`;
      origin.check();
    }finally{if(origin.sameProject())hideLoad();}
    if(frame.cacheKey===loBlobKey()){
      _loBlob=blob;_loBlobKey=frame.cacheKey;_loHTML=html;_loPixels=pixels;
    }
    return blob;
  };
  /* iPad/iPhone (WebKit): a área de transferência só aceita a gravação
     iniciada DENTRO do toque, mas aceita receber a imagem depois, por uma
     promessa. Assim um toque só basta, mesmo que gerar a figura demore; no
     caminho antigo a primeira gravação era sempre recusada e era preciso
     tocar em Copiar de novo. Nos outros navegadores segue o blob pronto, que
     é o que o Google Docs consegue colar. */
  if((webkitMovel||geoMineAndroidRasterBrowser())&&navigator.clipboard&&window.ClipboardItem){
    const pronto=prepara();
    pronto.catch(()=>{});   // o erro é tratado abaixo; evita rejeição solta
    let gravou=false;
    try{
      const formats={'image/png':pronto};
      if(!webkitMovel&&ClipboardItem.supports?.('text/html')){
        const rich=pronto.then(()=>html);rich.catch(()=>{});formats['text/html']=rich;
      }
      await navigator.clipboard.write([new ClipboardItem(formats)]);gravou=true;
    }catch(_){}
    try{ await pronto; }catch(e){ toast(e?.name==='AbortError'?e.message:'Falha: '+(e?.message||e)); return; }
    if(!gravou&&!webkitMovel&&origin.active()){
      try{await writeLayoutClipboard(blob,html);gravou=true;}catch(_){}
    }
    if(origin.active())toast(gravou?`Layout copiado · 300 dpi · ${pixels} — cole no documento`:'Imagem pronta — toque em Copiar novamente para colar');
    return;
  }
  try{ await prepara(); }
  catch(e){ toast(e?.name==='AbortError'?e.message:'Falha: '+(e?.message||e)); return; }
  try{
    origin.check();
    await writeLayoutClipboard(blob,html);
    if(origin.active())toast(`Layout copiado · 300 dpi · ${pixels} — cole no documento (Ctrl+V)`);
  }catch(e){
    // Um novo toque permite gravar a imagem com a ativação do navegador.
    if(origin.active())toast('Imagem pronta — toque em Copiar novamente para colar');
  }
}

/* ============================================================================
   PUBLICAÇÃO PARA O CLIENTE
   Gera um HTML independente (viewer) contendo SÓ as camadas/rasters marcados:
   - vetores serializados em WGS84 com o estilo congelado (pontos já viram o
     SVG do símbolo, calculado AQUI — o viewer não precisa da biblioteca);
   - rasters/ortofoto entram como PNG (o canvas de tela) com bounds;
   - ferramentas do cliente: ligar/desligar camadas e RÉGUA 2D. Nada mais.
   A medição usa proj4 com o CRS de trabalho embutido — metros de verdade.
   ========================================================================== */
function refreshPubList(){
  const box=document.getElementById('pubList'); if(!box) return;
  const havia=box.querySelectorAll('input[type=checkbox]').length>0;
  const prev=new Set([...box.querySelectorAll('input:checked')].map(i=>i.dataset.k));
  const row=(k,nome,tipo,padrao)=>`<label style="display:flex;gap:7px;align-items:center;padding:2px 0;cursor:pointer">
    <input type="checkbox" data-k="${k}" ${(havia?prev.has(k):padrao)?'checked':''} style="width:auto;accent-color:var(--amber)">
    <span style="flex:1">${esc(nome)}</span><span class="tag">${tipo}</span></label>`;
  let h='';
  S.layers.forEach(L=>h+=row('L'+L.id, L.name, L.gtype, true));
  /* GeoTIFF/MDT nunca entra por suposição: precisa ser marcado pelo usuário. */
  S.rasters.forEach(r=>h+=row('R'+r.id, r.name, 'raster', false));
  if(S.img && S.img.url) h+=row('I0', S.img.name||'ortofoto', 'imagem', true);
  box.innerHTML=h||'<i style="color:var(--ink-dim)">Nada carregado ainda.</i>';
}
async function gerarPublicacao(){
  const marc=new Set([...document.querySelectorAll('#pubList input:checked')].map(i=>i.dataset.k));
  if(!marc.size){ toast('Marque ao menos uma camada'); return; }
  const views=(document.getElementById('pubViews')||{}).value||'ambos';
  let inicial=(document.getElementById('pubInitial')||{}).value||'2d';
  if(views==='2d') inicial='2d';
  if(views==='3d') inicial='3d';
  const permite3D=views!=='2d';
  const demEscolhido=(document.getElementById('pubDem')||{}).value||'';
  if(permite3D && !demEscolhido){
    toast('Escolha a superfície que será usada na visualização e medição 3D');
    return;
  }
  showLoad('Montando publicação…');
  await new Promise(r=>setTimeout(r,10));
  const titulo=document.getElementById('pubTitle').value||('Publicação — '+new Date().toLocaleDateString('pt-BR'));

  // ---- vetores (WGS84, estilo congelado) ----
  const lyrs=[];
  for(const L of S.layers){
    if(!marc.has('L'+L.id)) continue;
    const fts=[];
    for(const f of L.features){
      const st=featureStyle(L,f);
      const cls=(L.sym.mode!=='single')? classOf(L,f):null;
      if(cls && cls.vis===false) continue;
      const geo=(L.gtype==='point')? f.geom.map(pt=>{const w=toWGS(L.crs,pt[0],pt[1]);return [w[1],w[0]];})
        : (f.multi? f.geom.map(rg=>rg.map(pt=>{const w=toWGS(L.crs,pt[0],pt[1]);return [w[1],w[0]];}))
                  : [f.geom.map(pt=>{const w=toWGS(L.crs,pt[0],pt[1]);return [w[1],w[0]];})]);
      const o={g:geo, c:st.color, k:st.stroke, w:+st.weight||1.5, fo:+st.fill||0};
      if(st.dash&&st.dash!=='solid') o.d=st.dash;
      if(L.gtype==='point'){ const ps=ptStyleOf(L,f,st); o.svg=ptSVG(ps,st.color,st.stroke,st.weight); o.sz=ps.size; }
      const lb=labelText(L,f); if(lb) o.t=String(lb);
      fts.push(o);
    }
    lyrs.push({nome:L.name, tipo:L.gtype, fts});
  }
  // ---- rasters / ortofoto (PNG + bounds WGS) ----
  const rst=[];
  const bbWGS=bb=>{ const sw=toWGS(S.workCRS,bb[0],bb[1]), ne=toWGS(S.workCRS,bb[2],bb[3]);
    return [[sw[1],sw[0]],[ne[1],ne[0]]]; };
  for(const r of S.rasters){
    if(!marc.has('R'+r.id)) continue;
    if(!r._url){ try{ const cv=rasterCanvas(r); if(cv) r._url=cv.toDataURL('image/png'); }catch(e){} }
    if(r._url) rst.push({nome:r.name, url:r._url, b:bbWGS(rasterBounds(r)), op:r.style.opacity??0.8});
  }
  if(S.img && S.img.url && marc.has('I0')){
    const alvo=3072;                    // embutida em alta; o CLIENTE ajusta a exibição no viewer
    let url=S.img.url, b=S.img.b, bWGS=null;
    if(S.img._img0 && alvo!==S.img._w){                 // relê o TIFF no alvo do slider
      try{ const hi=await orthoWindow(S.img.b, alvo); if(hi){ url=hi.dataURL; b=hi.bb; } }
      catch(e){ console.warn('pub ortho:', e.message); }
    }
    /* O viewer já trabalha em Web Mercator/Leaflet: se caiu na prévia salva,
       reutiliza diretamente seus bounds WGS84, em vez de fingir que a PNG ainda
       corresponde ao retângulo UTM original. */
    if(url===S.img.url){ const wi=layoutOrthoWarpInfo(S.img,S.workCRS); if(wi)bWGS=wi.ll; }
    rst.push({nome:S.img.name||'Ortoimagem', url, b:bWGS||bbWGS(b), op:1});
  }

  // ---- grade do MDS para a medição 3D (quantizada em 16 bits) ----
  let dem=null;
  const demSel=document.getElementById('pubDem');
  const demR=permite3D ? S.rasters.find(r=>String(r.id)===demSel.value) : null;
  if(demR){
    showLoad('Preparando grade 3D…');
    const alvoC=(+document.getElementById('pubGrid').value||1)*1e6;
    let g=demR.d;
    if(g.nc*g.nr>alvoC) g=reduceGrid(g, alvoC, 8192);
    let zmin=Infinity, zmax=-Infinity;
    for(let i=0;i<g.z.length;i++){ const v=g.z[i]; if(!isNaN(v)){ if(v<zmin)zmin=v; if(v>zmax)zmax=v; } }
    const esc16=(zmax>zmin)? 65534/(zmax-zmin) : 1;
    const q=new Uint16Array(g.z.length);
    for(let i=0;i<g.z.length;i++){ const v=g.z[i]; q[i]=isNaN(v)?65535:Math.round((v-zmin)*esc16); }
    let bin=''; const u8=new Uint8Array(q.buffer);
    for(let i=0;i<u8.length;i+=32768) bin+=String.fromCharCode.apply(null,u8.subarray(i,i+32768));
    dem={nc:g.nc, nr:g.nr, cs:g.cs, xll:g.xll, yll:g.yll, zmin, esc:esc16, b64:btoa(bin)};
  }

  const dados={t:titulo, crs:S.workCRS, def:CRS_DEFS[S.workCRS]||'', lyrs, rst, dem,
               cfg:{views,inicial,dist:!!document.getElementById('pubMedDist').checked,
                    area:!!document.getElementById('pubMedArea').checked,
                    superficie:demR?demR.name:''},
               database:{catalog:'rasters/catalogo.json',nativeRasters:true,
                         project:S.projectMeta||null},
               logo:CCM_LOGO, cli:S.cliLogo||null, ger:new Date().toLocaleString('pt-BR')};
  const html=pubHTML(dados);
  hideLoad();
  const pubNome=titulo.replace(/[^\w\-]+/g,'_')+'.html';
  const pubBlob=new Blob([html],{type:'text/html'});
  download(pubBlob,pubNome);
  // Quando há pasta de projeto autorizada, mantém uma cópia do visualizador
  // junto do catálogo e dos GeoTIFFs nativos. Esse conjunto é o pacote que
  // deve ser hospedado/encaminhado, sem depender do raster reduzido do .ccmgis.
  try{
    const ds=await projectDirs(false);
    if(ds){ await projectWrite(ds.raiz,pubNome,pubBlob); await projectWriteCatalog(ds); }
  }catch(e){ console.warn('publicação na pasta do projeto:',e&&e.message); }
  const po=document.getElementById('pubOut');
  if(po) po.innerHTML=`Gerado: <b>${lyrs.length}</b> camada(s), <b>${rst.length}</b> imagem(ns)`+
    (dem?`, terreno 3D <b>${dem.nc}×${dem.nr}</b> — ${esc(demR.name)}`:', somente 2D')+
    ` · visualização <b>${views==='ambos'?'2D + 3D':views.toUpperCase()}</b> · <b>${(html.length/1e6).toFixed(1)} MB</b><br>`+
    `<span style="color:var(--ink-dim)">HTML pronto. Se a pasta de trabalho estiver autorizada,
      uma cópia foi gravada junto de rasters/catalogo.json e dos GeoTIFFs nativos.</span>`;
  toast(`Publicação gerada · ${(html.length/1e6).toFixed(1)} MB`);
}
function pubHTML(D){
  const J=JSON.stringify(D).replace(/<\/script/gi,'<\\/script');
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(D.t)}</title>
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"><\/script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/proj4js/2.11.0/proj4.js"><\/script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"><\/script>
<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js"><\/script>
<style>
html,body{margin:0;height:100%;font-family:'Signika',sans-serif}
#map{position:absolute;inset:0}
#scene3d{position:absolute;inset:0;display:none;background:linear-gradient(#b9d9ef,#eef4f7 55%,#d4d8cf)}
#top{position:absolute;top:0;left:0;right:0;z-index:800;background:#ffffffee;border-bottom:1px solid #ddd;
  display:flex;align-items:center;gap:12px;padding:6px 14px}
#top img{height:34px}
#top .t{font-weight:700;font-size:15px;color:#222}
#top .s{font-size:11px;color:#888;margin-left:auto;text-align:right}
#viewCtl{position:absolute;right:12px;top:62px;z-index:900;display:flex;gap:5px;background:#ffffffea;
  border:1px solid #ccc;border-radius:10px;padding:5px;box-shadow:0 2px 8px #0002}
#viewCtl button{border:1px solid #bbb;border-radius:7px;background:#fff;padding:7px 10px;font-weight:650;cursor:pointer}
#viewCtl button.on{background:#173b57;color:#fff;border-color:#173b57}
#measureCtl{position:absolute;right:12px;top:112px;z-index:900;display:flex;gap:5px}
#measureCtl button{width:44px;height:40px;border-radius:9px;border:1px solid #bbb;background:#fff;
  font-size:18px;cursor:pointer;box-shadow:0 2px 8px #0002}
#measureCtl button.on{background:#f5a524;border-color:#c77d00}
#mOut{position:absolute;right:12px;top:158px;z-index:900;background:#fff;border:1px solid #ccc;border-radius:10px;
  padding:9px 12px;font:12px/1.7 Signika,sans-serif;display:none;max-width:250px;box-shadow:0 2px 10px #0002;white-space:pre-wrap}
#imgCtl{position:absolute;left:12px;bottom:24px;z-index:800;background:#ffffffee;border:1px solid #ccc;
  border-radius:10px;padding:9px 12px;font-size:12px;box-shadow:0 2px 10px #0002;max-width:250px}
#imgCtl b{font-size:11px;color:#666;letter-spacing:.4px}
#imgCtl .rw{margin:6px 0 2px}
#imgCtl input[type=range]{width:100%;accent-color:#f5a524}
#imgCtl .nm{display:flex;justify-content:space-between;color:#333}
#imgCtl .nm span:last-child{color:#999}
#layer3Ctl{position:absolute;left:12px;top:66px;z-index:900;display:none;background:#ffffffee;border:1px solid #ccc;
  border-radius:10px;padding:9px 12px;font-size:12px;box-shadow:0 2px 10px #0002;max-width:260px;max-height:45vh;overflow:auto}
#layer3Ctl b{display:block;font-size:11px;color:#666;letter-spacing:.4px;margin-bottom:4px}
#layer3Ctl label{display:flex;align-items:center;gap:7px;padding:3px 0}
.gc-pt{background:none!important;border:none!important}
.lbl{background:#ffffffd9;border:1px solid #bbb;border-radius:4px;padding:0 4px;font-size:10.5px;white-space:nowrap}
</style></head><body>
<div id="map"></div>
<div id="scene3d"></div>
<div id="top"><img alt="CCM"><span class="t"></span>
  <span id="cliSlot"></span><span class="s"></span></div>
<div id="viewCtl"><button id="v2">Mapa 2D</button><button id="v3">Terreno 3D</button></div>
<div id="measureCtl"><button id="mDist" title="Medir distância 2D/3D">📏</button><button id="mArea" title="Medir área">▱</button></div>
<div id="mOut"></div>
<div id="imgCtl" style="display:none"></div>
<div id="layer3Ctl"></div>
<script>
const D=${J};
document.querySelector('#top .t').textContent=D.t;
document.querySelector('#top img').src=D.logo;
if(D.cli){const i=document.createElement('img');i.src=D.cli;document.getElementById('cliSlot').appendChild(i);}
document.querySelector('#top .s').innerHTML='gerado em '+D.ger+'<br>medições de caráter indicativo';
if(D.def) proj4.defs(D.crs,D.def);
const map=L.map('map',{zoomControl:true});
L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  {maxZoom:24,maxNativeZoom:19,attribution:'Esri'}).addTo(map);
const ovl={}, todos=L.featureGroup(), imgs=[];
for(const r of D.rst){ const ov=L.imageOverlay(r.url,r.b,{opacity:r.op}).addTo(map);
  ovl[r.nome+' (imagem)']=ov; imgs.push({r,ov});
  todos.addLayer(L.rectangle(r.b,{opacity:0,fillOpacity:0})); }
/* ---- barras de ajuste do cliente: resolução de exibição + opacidade ---- */
if(imgs.length){
  const ic=document.getElementById('imgCtl'); ic.style.display='block';
  let h='<b>IMAGENS</b>';
  imgs.forEach((o,i)=>{ h+='<div class="rw"><div class="nm"><span>'+o.r.nome+
    '</span><span id="op'+i+'">'+Math.round((o.r.op)*100)+'%</span></div>'+
    '<input type="range" min="0" max="100" value="'+Math.round(o.r.op*100)+'" data-i="'+i+'" class="op"></div>'; });
  h+='<div class="rw"><div class="nm"><span>Resolução de exibição</span><span id="rzv">100%</span></div>'+
     '<input type="range" min="25" max="100" step="25" value="100" id="rz"></div>';
  ic.innerHTML=h;
  ic.querySelectorAll('.op').forEach(sl=>sl.oninput=()=>{ const i=+sl.dataset.i;
    imgs[i].ov.setOpacity(sl.value/100);
    document.getElementById('op'+i).textContent=sl.value+'%'; });
  /* resolução de exibição: reamostra a imagem embutida via canvas — alivia
     aparelhos fracos; 100% volta ao original (que fica guardado em r.url)   */
  const rz=document.getElementById('rz');
  rz.oninput=()=>{ document.getElementById('rzv').textContent=rz.value+'%'; };
  rz.onchange=()=>{
    const k=rz.value/100;
    imgs.forEach(o=>{
      if(k>=1){ o.ov.setUrl(o.r.url); return; }
      const im=new Image();
      im.onload=()=>{ const cv=document.createElement('canvas');
        cv.width=Math.max(64,Math.round(im.width*k)); cv.height=Math.max(64,Math.round(im.height*k));
        cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);
        o.ov.setUrl(cv.toDataURL('image/jpeg',0.85)); };
      im.src=o.r.url;
    });
  };
}
for(const Ly of D.lyrs){
  const g=L.layerGroup();
  for(const f of Ly.fts){
    let m;
    if(Ly.tipo==='point'){
      f.g.forEach(pt=>{ const mk=f.svg? L.marker(pt,{icon:L.divIcon({className:'gc-pt',iconSize:[f.sz,f.sz],iconAnchor:[f.sz/2,f.sz/2],html:f.svg})})
        : L.circleMarker(pt,{radius:5,color:f.k,weight:f.w,fillColor:f.c,fillOpacity:.9});
        if(f.t) mk.bindTooltip(f.t,{permanent:true,direction:'right',className:'lbl',offset:[8,0]});
        g.addLayer(mk); todos.addLayer(mk); });
    } else if(Ly.tipo==='line'){
      f.g.forEach(seg=>{ m=L.polyline(seg,{color:f.c,weight:f.w,dashArray:f.d==='dash'?'8 5':f.d==='dot'?'2 4':null});
        if(f.t) m.bindTooltip(f.t,{permanent:true,direction:'center',className:'lbl'});
        g.addLayer(m); todos.addLayer(m); });
    } else {
      m=L.polygon(f.g,{color:f.k,weight:f.w,fillColor:f.c,fillOpacity:f.fo,dashArray:f.d==='dash'?'8 5':null});
      if(f.t) m.bindTooltip(f.t,{permanent:true,direction:'center',className:'lbl'});
      g.addLayer(m); todos.addLayer(m);
    }
  }
  g.addTo(map); ovl[Ly.nome]=g;
}
L.control.layers(null,ovl,{collapsed:false,position:'topleft'}).addTo(map);
try{ map.fitBounds(todos.getBounds().pad(0.06)); }catch(e){ map.setView([-15,-50],5); }

/* ---- medições 2D/3D e visualização real da superfície ---- */
let modoMed=null, vista='2d', buf=[], grp=L.layerGroup().addTo(map);
const out=document.getElementById('mOut'), bDist=document.getElementById('mDist'),
      bArea=document.getElementById('mArea'), b2=document.getElementById('v2'),
      b3=document.getElementById('v3'), box3=document.getElementById('scene3d');
const M=(lat,lng)=>{ try{ return proj4('WGS84',D.crs,[lng,lat]); }catch(e){ return null; } };
/* grade 3D embutida (Uint16 quantizado) — decodificada uma vez */
let G=null;
if(D.dem){
  const bs=atob(D.dem.b64), u8=new Uint8Array(bs.length);
  for(let i=0;i<bs.length;i++) u8[i]=bs.charCodeAt(i);
  G={nc:D.dem.nc,nr:D.dem.nr,cs:D.dem.cs,xll:D.dem.xll,yll:D.dem.yll,
     zmin:D.dem.zmin,esc:D.dem.esc,q:new Uint16Array(u8.buffer)};
}
function zAt(x,y){ // bilinear na grade quantizada
  if(!G) return NaN;
  const gc=(x-G.xll)/G.cs-0.5, gr=(G.nr-0.5)-(y-G.yll)/G.cs;
  const c0=Math.floor(gc), r0=Math.floor(gr);
  if(c0<0||r0<0||c0>=G.nc-1||r0>=G.nr-1) return NaN;
  const v=i=>{ const t=G.q[i]; return t===65535?NaN:G.zmin+t/G.esc; };
  const fx=gc-c0, fy=gr-r0;
  const z00=v(r0*G.nc+c0),z01=v(r0*G.nc+c0+1),z10=v((r0+1)*G.nc+c0),z11=v((r0+1)*G.nc+c0+1);
  if(isNaN(z00)||isNaN(z01)||isNaN(z10)||isNaN(z11)) return isNaN(z00)?NaN:z00;
  return z00*(1-fx)*(1-fy)+z01*fx*(1-fy)+z10*(1-fx)*fy+z11*fx*fy;
}
function drape(a,b){ // comprimento 3D de um segmento no CRS de trabalho
  const dh=Math.hypot(b[0]-a[0],b[1]-a[1]); if(dh<=0||!G) return dh;
  const n=Math.max(1,Math.min(2000,Math.ceil(dh/Math.max(G.cs*0.5,dh/2000))));
  let L3=0,zp=NaN;
  for(let i=0;i<=n;i++){ const t=i/n;
    const z=zAt(a[0]+t*(b[0]-a[0]), a[1]+t*(b[1]-a[1]));
    if(i>0){ const dz=(!isNaN(z)&&!isNaN(zp))?(z-zp):0; L3+=Math.hypot(dh/n,dz); }
    zp=z; }
  return L3;
}
const F=d=>d>=1000?(d/1000).toFixed(2)+' km':d.toFixed(1)+' m';
const FA=a=>a>=1e6?(a/1e6).toFixed(3)+' km²':a>=10000?(a/10000).toFixed(3)+' ha':a.toFixed(1)+' m²';
function areaXY(P){let a=0;for(let i=0,j=P.length-1;i<P.length;j=i++)a+=P[j][0]*P[i][1]-P[i][0]*P[j][1];return Math.abs(a)/2;}
function redraw(){
  grp.clearLayers();
  if(buf.length>=2) (modoMed==='area'?L.polygon(buf,{color:'#f5a524',weight:3,fillOpacity:.16}):
    L.polyline(buf,{color:'#f5a524',weight:3})).addTo(grp);
  buf.forEach((p,i)=>L.circleMarker(p,{radius:4,color:'#fff',weight:1.5,fillColor:i?'#f5a524':'#37c0aa',fillOpacity:1}).addTo(grp));
  if(buf.length<2){ out.textContent=buf.length?'1 ponto. Clique no próximo.':'Clique no mapa para medir.\\nDuplo clique encerra.'; return; }
  const P=buf.map(p=>M(p[0],p[1])).filter(Boolean);
  if(modoMed==='area'){
    const ar=P.length>=3?areaXY(P):0;
    out.textContent=P.length<3?'Marque pelo menos 3 vértices.':'Área horizontal: '+FA(ar)+'\\nVértices: '+P.length;
    return;
  }
  let t2=0,t3=0,tx='';
  for(let i=1;i<buf.length;i++){
    const a=P[i-1], b=P[i];
    const d2=(a&&b)? Math.hypot(b[0]-a[0],b[1]-a[1]) : map.distance(buf[i-1],buf[i]);
    t2+=d2;
    if(G&&a&&b){ const d3=drape(a,b); t3+=d3; tx+=i+': '+F(d2)+' · 3D '+F(d3)+'\\n'; }
    else tx+=i+': '+F(d2)+'\\n';
  }
  tx+='\\nTotal 2D: '+F(t2);
  if(G) tx+='\\nTotal 3D: '+F(t3)+'  (+'+(t2>0?(100*(t3-t2)/t2).toFixed(1):0)+'%)';
  const za=G?zAt.apply(null,M(buf[0][0],buf[0][1])||[NaN,NaN]):NaN,
        zb=G?zAt.apply(null,M(buf[buf.length-1][0],buf[buf.length-1][1])||[NaN,NaN]):NaN;
  if(!isNaN(za)&&!isNaN(zb)) tx+='\\nCotas A/B: '+za.toFixed(1)+' / '+zb.toFixed(1)+' m · Δz '+(zb-za>=0?'+':'')+(zb-za).toFixed(1)+' m';
  out.textContent=tx;
  L.marker(buf[buf.length-1],{interactive:false,icon:L.divIcon({className:'',html:'<div class="lbl" style="font-weight:700">'+F(G?t3:t2)+(G?' (3D)':'')+'</div>',iconAnchor:[-8,8]})}).addTo(grp);
}
function ativaMed(m){
  modoMed=modoMed===m?null:m; buf=[]; grp.clearLayers(); limpa3DMed();
  bDist.classList.toggle('on',modoMed==='dist'); bArea.classList.toggle('on',modoMed==='area');
  out.style.display=modoMed?'block':'none'; map.getContainer().style.cursor=modoMed?'crosshair':'';
  if(modoMed) redraw();
}
bDist.onclick=()=>ativaMed('dist'); bArea.onclick=()=>ativaMed('area');
map.on('click',e=>{ if(!modoMed||vista!=='2d')return; buf.push([e.latlng.lat,e.latlng.lng]); redraw(); });
map.on('dblclick',e=>{ if(modoMed&&vista==='2d'){L.DomEvent.stop(e);modoMed=null;bDist.classList.remove('on');bArea.classList.remove('on');map.getContainer().style.cursor='';}});

/* Terreno 3D. A malha é uma amostra da superfície escolhida; toda medição,
   porém, usa a grade quantizada completa por drape, não a malha reduzida. */
let renderer=null,scene=null,camera=null,controls=null,terrain=null,ray=null,mouse=null,med3=null,pts3=[];
function init3D(){
  if(renderer||!G||!window.THREE)return;
  scene=new THREE.Scene(); scene.background=new THREE.Color(0xcfe3ef);
  camera=new THREE.PerspectiveCamera(42,box3.clientWidth/box3.clientHeight,.1,1e8);
  renderer=new THREE.WebGLRenderer({antialias:true}); renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.setSize(box3.clientWidth,box3.clientHeight); box3.appendChild(renderer.domElement);
  controls=new THREE.OrbitControls(camera,renderer.domElement); controls.enableDamping=true;
  scene.add(new THREE.HemisphereLight(0xffffff,0x586652,1.5));
  const dl=new THREE.DirectionalLight(0xffffff,1.1);dl.position.set(-1,2,1);scene.add(dl);
  const sx=(G.nc-1)*G.cs, sy=(G.nr-1)*G.cs, st=Math.max(1,Math.ceil(Math.max(G.nc,G.nr)/190));
  let mn=Infinity,mx=-Infinity;
  for(let r=0;r<G.nr;r+=st)for(let c=0;c<G.nc;c+=st){const z=zAt(G.xll+c*G.cs,G.yll+(G.nr-1-r)*G.cs);if(isFinite(z)){mn=Math.min(mn,z);mx=Math.max(mx,z);}}
  const ex=Math.max(1,Math.min(8,.14*Math.max(sx,sy)/Math.max(1,mx-mn))), cols=Math.ceil((G.nc-1)/st)+1, rows=Math.ceil((G.nr-1)/st)+1;
  const pos=[],cor=[],ind=[];
  for(let rr=0;rr<rows;rr++){const r=Math.min(G.nr-1,rr*st);for(let cc=0;cc<cols;cc++){const c=Math.min(G.nc-1,cc*st);
    let z=zAt(G.xll+c*G.cs,G.yll+(G.nr-1-r)*G.cs);if(!isFinite(z))z=mn;
    const q=(z-mn)/Math.max(1,mx-mn);pos.push(c*G.cs-sx/2,(z-mn)*ex,r*G.cs-sy/2);
    const col=new THREE.Color().setHSL(.30-.22*q,.48,.30+.36*q);cor.push(col.r,col.g,col.b);}}
  for(let r=0;r<rows-1;r++)for(let c=0;c<cols-1;c++){const a=r*cols+c,b=a+1,d=(r+1)*cols+c,e=d+1;ind.push(a,d,b,b,d,e);}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(cor,3));geo.setIndex(ind);geo.computeVertexNormals();
  terrain=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:0,side:THREE.DoubleSide}));
  terrain.userData={sx,sy,mn,ex};scene.add(terrain);
  const ctl=document.getElementById('layer3Ctl');ctl.innerHTML='<b>CAMADAS 3D</b>';
  const p3=ll=>{let p;try{p=proj4('WGS84',D.crs,[ll[1],ll[0]]);}catch(e){return null;}
    const z=zAt(p[0],p[1]);if(!isFinite(z))return null;
    return new THREE.Vector3(p[0]-G.xll-sx/2,(z-mn)*ex+Math.max(sx,sy)*.002,(G.yll+sy-p[1])-sy/2);};
  D.lyrs.forEach((Ly,li)=>{
    const gg=new THREE.Group();gg.name=Ly.nome;
    Ly.fts.forEach(f=>{
      let color=0x1479bd;try{color=new THREE.Color(f.c||f.k||'#1479bd');}catch(e){}
      if(Ly.tipo==='point'){
        const sg=new THREE.SphereGeometry(Math.max(sx,sy)*.0028,8,6),sm=new THREE.MeshBasicMaterial({color});
        f.g.forEach(pt=>{const v=p3(pt);if(v){const o=new THREE.Mesh(sg,sm);o.position.copy(v);gg.add(o);}});
      }else{
        f.g.forEach(seg=>{const vv=seg.map(p3).filter(Boolean);if(vv.length<2)return;
          const ge=new THREE.BufferGeometry().setFromPoints(vv),ma=new THREE.LineBasicMaterial({color});
          gg.add(Ly.tipo==='polygon'?new THREE.LineLoop(ge,ma):new THREE.Line(ge,ma));});
      }
    });
    scene.add(gg);
    const lb=document.createElement('label'),ck=document.createElement('input'),sp=document.createElement('span');
    ck.type='checkbox';ck.checked=true;ck.onchange=()=>gg.visible=ck.checked;sp.textContent=Ly.nome;
    lb.appendChild(ck);lb.appendChild(sp);ctl.appendChild(lb);
  });
  const grid=new THREE.GridHelper(Math.max(sx,sy)*1.08,10,0x31536a,0x7f9a9a);scene.add(grid);
  camera.position.set(sx*.72,Math.max(sx,sy)*.58,sy*.76);controls.target.set(0,(mx-mn)*ex*.2,0);controls.update();
  ray=new THREE.Raycaster();mouse=new THREE.Vector2();
  renderer.domElement.addEventListener('click',pick3D);
  const anim=()=>{requestAnimationFrame(anim);controls.update();renderer.render(scene,camera);};anim();
}
function limpa3DMed(){pts3=[];if(med3&&scene)scene.remove(med3);med3=null;}
function atualiza3DMed(){
  if(!scene||!terrain||!pts3.length)return;
  if(med3)scene.remove(med3);
  const a=terrain.userData, vv=[];
  pts3.forEach(p=>{const z=zAt(p[0],p[1]);vv.push(new THREE.Vector3(p[0]-G.xll-a.sx/2,(z-a.mn)*a.ex+Math.max(a.sx,a.sy)*.003,(G.yll+a.sy-p[1])-a.sy/2));});
  if(modoMed==='area'&&vv.length>2)vv.push(vv[0].clone());
  const ge=new THREE.BufferGeometry().setFromPoints(vv);med3=new THREE.Line(ge,new THREE.LineBasicMaterial({color:0xf5a524,linewidth:3}));scene.add(med3);
  if(modoMed==='area'){
    out.textContent=pts3.length<3?'Marque pelo menos 3 vértices.':'Área horizontal: '+FA(areaXY(pts3))+'\\nSuperfície: '+D.cfg.superficie;
  }else{
    let d2=0,d3=0;for(let i=1;i<pts3.length;i++){d2+=Math.hypot(pts3[i][0]-pts3[i-1][0],pts3[i][1]-pts3[i-1][1]);d3+=drape(pts3[i-1],pts3[i]);}
    out.textContent='Total 2D: '+F(d2)+'\\nTotal sobre '+D.cfg.superficie+': '+F(d3);
  }
}
function pick3D(e){
  if(!modoMed||vista!=='3d'||!terrain)return;
  const r=renderer.domElement.getBoundingClientRect();mouse.x=2*(e.clientX-r.left)/r.width-1;mouse.y=1-2*(e.clientY-r.top)/r.height;
  ray.setFromCamera(mouse,camera);const h=ray.intersectObject(terrain,false)[0];if(!h)return;
  const a=terrain.userData;pts3.push([G.xll+h.point.x+a.sx/2,G.yll+a.sy-(h.point.z+a.sy/2)]);atualiza3DMed();
}
function setVista(v){
  vista=v;const is3=v==='3d';document.getElementById('map').style.display=is3?'none':'block';box3.style.display=is3?'block':'none';
  b2.classList.toggle('on',!is3);b3.classList.toggle('on',is3);
  document.getElementById('imgCtl').style.display=(!is3&&imgs.length)?'block':'none';
  document.getElementById('layer3Ctl').style.display=is3&&D.lyrs.length?'block':'none';
  if(is3){init3D();if(renderer)renderer.setSize(box3.clientWidth,box3.clientHeight);}else setTimeout(()=>map.invalidateSize(),0);
}
const cfg=D.cfg||{views:'2d',inicial:'2d',dist:true,area:true};
b2.onclick=()=>setVista('2d');b3.onclick=()=>setVista('3d');
b2.style.display=cfg.views==='3d'?'none':'';b3.style.display=cfg.views==='2d'?'none':'';
bDist.style.display=cfg.dist?'':'none';bArea.style.display=cfg.area?'':'none';
if(!G)b3.style.display='none';
setVista((cfg.inicial==='3d'&&G&&cfg.views!=='2d')?'3d':'2d');
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modoMed){buf=[];grp.clearLayers();limpa3DMed();out.textContent='Medição limpa.';}});
window.addEventListener('resize',()=>{if(renderer&&camera){camera.aspect=box3.clientWidth/box3.clientHeight;camera.updateProjectionMatrix();renderer.setSize(box3.clientWidth,box3.clientHeight);}});
<\/script></body></html>`;
}
(function bindPub(){
  const md=document.getElementById('pubModal');
  const syncModoPub=()=>{
    const v=document.getElementById('pubViews').value, ini=document.getElementById('pubInitial'),
          dem=document.getElementById('pubDem'), row=document.getElementById('pubDemRow');
    [...ini.options].forEach(o=>o.disabled=(v==='2d'&&o.value==='3d')||(v==='3d'&&o.value==='2d'));
    if(v==='2d')ini.value='2d'; else if(v==='3d')ini.value='3d';
    dem.disabled=v==='2d'; if(row)row.style.opacity=v==='2d'?'.45':'1';
  };
  const bo=document.getElementById('btnPubOpen');
  if(bo) bo.onclick=()=>{ refreshPubList();
    const ds=document.getElementById('pubDem');
    ds.innerHTML='<option value="">— nenhuma (medição só 2D) —</option>'+
      S.rasters.filter(r=>r.d&&r.d.z).map(r=>`<option value="${r.id}">${esc(r.name)} — ${r.d.nc}×${r.d.nr}</option>`).join('');
    if(S.selRaster&&S.selRaster.d) ds.value=String(S.selRaster.id);
    else if(S.rasters.length) ds.value=String(S.rasters[0].id);
    document.getElementById('pubTitle').value=document.getElementById('pubTitle').value||
      (document.getElementById('loTitle').value||'Publicação');
    syncModoPub();
    md.classList.add('on'); };
  const pv=document.getElementById('pubViews'); if(pv)pv.onchange=syncModoPub;
  const pc=document.getElementById('pubClose'); if(pc) pc.onclick=()=>md.classList.remove('on');
  if(md) md.addEventListener('click',e=>{ if(e.target===md) md.classList.remove('on'); });
  const gr=document.getElementById('pubGrid');
  if(gr) gr.oninput=()=>{ document.getElementById('pubGridV').textContent=(+gr.value).toLocaleString('pt-BR',{minimumFractionDigits:1});
    const mb=(+gr.value*1e6*2/1e6*1.37).toFixed(1);
    document.getElementById('pubGridInfo').textContent='≈ '+mb+' MB no arquivo'; };
  const bp=document.getElementById('btnPub'); if(bp) bp.onclick=gerarPublicacao;
  window.GeoMineTitleblockLogo.bind();
})();

/* ============================================================================
   IMAGEM DE FUNDO
   ========================================================================== */
let imgObjURL;
document.getElementById('imgIn').addEventListener('change',e=>{
  const f=e.target.files[0]; if(!f)return;
  const rd=new FileReader(); rd.onload=()=>{ if(imgObjURL)URL.revokeObjectURL(imgObjURL); imgObjURL=rd.result;
    S.imgPending=rd.result; S.imgName=(f&&f.name)?f.name.replace(/\.[^.]+$/,''):'imagem de fundo';
    try{ syncSideSecs(); }catch(e){}
    toast('Imagem carregada. Informe os cantos e toque em Posicionar.'); };
  rd.readAsDataURL(f);
});
document.getElementById('btnPlaceImg').onclick=()=>{
  if(!S.imgPending){toast('Carregue uma imagem primeiro');return;}
  const W=+imgW.value,Sv=+imgS.value,E=+imgE.value,N=+imgN.value;
  if([W,Sv,E,N].some(v=>isNaN(v))){toast('Preencha os 4 cantos (no CRS de trabalho)');return;}
  // cantos -> WGS bounds
  const sw=toWGS(S.workCRS,W,Sv), ne=toWGS(S.workCRS,E,N);
  if(!wgsBoundsOK(sw,ne)){ toast('⚠ Cantos incompatíveis com o CRS de trabalho — confira fuso e valores'); return; }
  const bounds=[[sw[1],sw[0]],[ne[1],ne[0]]];
  const treeDestination=destinoNaArvore(),previousGroup=S.img?.groupId??null;
  if(S.img)registraOrtoParaDrape(S.img);
  if(S.img&&S.img.overlay) map.removeLayer(S.img.overlay);
  if(S.img?.url!==S.imgPending)orthoRestauraOpacidade(1);
  const ov=L2.imageOverlay(S.imgPending,bounds,{pane:panelDaCamada('ortofoto'),opacity:orthoOpacidade()}).addTo(map);
  S.img={url:S.imgPending, overlay:ov, b:[W,Sv,E,N], name:(S.imgName||'imagem de fundo'), visible:true,groupId:previousGroup};
  placeNewTreeProduct(S.img,null,treeDestination);
  refreshUI();
  safeFit(bounds); toast('Imagem posicionada');
};
document.getElementById('btnDropImg').onclick=()=>{ if(S.img&&S.img.overlay)map.removeLayer(S.img.overlay);
  S.img=null; S.imgPending=null; refreshUI(); toast('Imagem removida'); };

/* ============================================================================
   PROPRIEDADES DA ORTOFOTO / IMAGEM RGB (duplo toque na árvore)
   ========================================================================== */
function openImgProps(){
  if(!S.img || !S.img.url){ toast('Nenhuma ortofoto carregada'); return; }
  const g=id=>document.getElementById(id);
  const b=S.img.b||[0,0,0,0];
  if(typeof gmpOpen==='function') gmpOpen('imgModal');
  g('imModName').textContent=S.img.name||'ortofoto';
  g('imModName2').value=S.img.name||'';
  g('imModMeta').textContent=S.img._w? `${S.img._w}×${S.img._h} px` : 'imagem';
  const ndTxt = S.img._ndPct!=null ? ` · sem-dado: <b>${S.img._ndPct.toFixed(1)}%</b>`
                          : S.img._img0 ? ' · original vinculado' : ' · prévia salva';
  let cogTxt='';
  if(S.img._cog){
    const c=S.img._cog;
    const okT=c.tiled, okO=c.nOv>0;
    cogTxt=`<br>Estrutura: blocos internos <b>${okT?(c.tw+'×'+c.th+' ✔'):'NÃO (strips) ✗'}</b>`+
           ` · pirâmides <b>${okO?(c.nOv+' níveis ✔'):'NENHUMA ✗'}</b>`;
    if(!okT || !okO)
      cogTxt+=`<br><span style="color:var(--amber)"><button type="button" class="gm-prop-info" data-prop-help="" aria-label="Ajuda: Estrutura do TIFF" aria-expanded="false"><span aria-hidden="true">i</span><span hidden>Tiles dinâmicos ficarão lentos no zoom afastado. `+
        `Converta para COG no notebook:<br><code style="font-size:10.5px">gdal_translate entrada.tif saida.tif -of COG -co COMPRESS=JPEG -co QUALITY=90</code></span></button></span>`;
  }
  g('imModInfo').innerHTML=
    `${srcHTML(S.img.src)}<br>CRS: <b>${CRS_LABELS[S.workCRS]||S.workCRS}</b>`+
    `<br>X ${b[0].toFixed(0)}–${b[2].toFixed(0)} · Y ${b[1].toFixed(0)}–${b[3].toFixed(0)}`+
    ` · ${((b[2]-b[0])/1000).toFixed(2)} × ${((b[3]-b[1])/1000).toFixed(2)} km${ndTxt}${cogTxt}`;
  g('imModX0').value=b[0]; g('imModY0').value=b[1]; g('imModX1').value=b[2]; g('imModY1').value=b[3];
  // espelha os controles do painel lateral
  g('imModND').checked=g('imgND').checked;
  g('imModW').value=g('imgNDw').value; g('imModB').value=g('imgNDb').value;
  const op=orthoOpacidade(); g('imModOp').value=op; GeoMineStyleSliders.syncRange(g('imModOp'),g('imModOpv'));
  // O filtro é visual: a prévia salva também tem pixels para tratar.
  ['imModND','imModW','imModB'].forEach(id=>g(id).disabled=!S.img.url);
  { const ap=g('imModApply');
    if(ap){ ap.disabled=false;
      ap.textContent='Aplicar';
      ap.title='Aplicar transparência à imagem'; } }
  const hdb=g('imModHD');
  /* Sem o TIFF de origem (caso típico de projeto reaberto) não há de onde
     reler pixel: a opção fica desabilitada e o painel diz o porquê e o que
     fazer, em vez de deixar a marca ligada sem efeito nenhum. */
  {
    const I=S.img, temArq=!!(I&&I._img0&&I._tiff), est=g('imModHDEstado');
    if(hdb){
      hdb.disabled=false;
      hdb.checked=temArq&&!!S.orthoHD;
      hdb.title=temArq?'':'Marque para localizar o GeoTIFF original e ligar os tiles';
    }
    if(est){
      if(temArq){
        const gsdN=((I.b[2]-I.b[0])/I._W0*100), gsdP=((I.b[2]-I.b[0])/(I._w||I._W0)*100);
        est.innerHTML=`Arquivo ligado: <b>${I._W0}×${I._H0}</b> px (${gsdN.toFixed(1)} cm/px). `+
          `Prévia da tela: ${I._w||I._W0}×${I._h||I._H0} px (${gsdP.toFixed(1)} cm/px)`+
          (I._cog&&I._cog.nOv?` · pirâmide com ${I._cog.nOv} nível(is)`:' · sem pirâmide (mais lento)');
      }else{
        est.innerHTML='<b>Sem o GeoTIFF de origem:</b> <button type="button" class="gm-prop-info" data-prop-help="" aria-label="Ajuda: Resolução da ortofoto" aria-expanded="false"><span aria-hidden="true">i</span><span hidden>o projeto guarda só a prévia da ortofoto, '+
          'então o zoom não passa dela. Toque em <b>Selecionar o GeoTIFF original e mostrar</b> e indique o .tif '+
          'para voltar à resolução plena e ligar os tiles.</span></button>';
      }
    }
  }
  try{ imgModalSyncExtras(); }catch(e){ console.warn('propriedades da ortofoto:',e); }
  g('imgModal').classList.add('on');
}
/* SEÇÕES DA CAIXA DA ORTOFOTO QUE ESPELHAM A DO MDT: Resolução (prévia ×
   original, tiles, pixels nativos), Arquivo na pasta de trabalho, Exportar e
   CRS de origem. Mesma leitura, mesma ordem e mesmos termos da caixa do raster,
   para a ortofoto deixar de ser a exceção. */
/* O original da ortofoto fica em memória como ArrayBuffer (lido do .tif) ou
   Blob (arquivo religado). Os dois servem para gravar e exportar. */
function orthoTemOriginal(I){
  const raw=I&&I._sourceRaw;
  return !!raw && (!!raw.driveRef&&typeof raw.originalFile==='function'||(typeof Blob!=='undefined'&&raw instanceof Blob)||raw instanceof ArrayBuffer||ArrayBuffer.isView(raw));
}
function orthoDownloadStatus(name,value){
  if(value.loaded===value.total)return 'Conferindo a ortofoto no tablet…';
  const mb=(n,digits=0)=>GeoMineNumberFormat.format(n/1e6,digits);
  const rate=value.bytesPerSecond>0?' · '+mb(value.bytesPerSecond,1)+' MB/s':'';
  return (value.fromDrive?'Baixando ':'Gravando ')+(name||'a ortofoto')+' · '+Math.floor(100*value.loaded/value.total)+'% ('+
    mb(value.loaded)+' de '+mb(value.total)+' MB)'+rate;
}
function orthoDriveStorageLabel(I){
  if(I._sourceRaw.local)return 'Original do Google Drive disponível neste aparelho.';
  const copy=window.GeoMineOriginalSources?.persistence(I,'ortho');
  if(copy?.state==='saving'&&copy.total)return esc(orthoDownloadStatus(I.name,copy));
  return 'Original vinculado ao Google Drive.'+(copy?.state==='drive'?' '+esc(copy.reason):'');
}
function imgModalSyncExtras(){
  const g=id=>document.getElementById(id), I=S.img; if(!I) return;
  const temArq=!!(I._img0&&I._tiff), larg=(I.b&&(I.b[2]-I.b[0]))||0;
  const cm=v=>Number.isFinite(v)&&v>0?(v*100).toFixed(1)+' cm/px':'—';
  const res=g('imModRes');
  if(res){
    const prev=I._w?`${I._w}×${I._h} px · ${cm(larg/I._w)}`:'—';
    res.innerHTML= temArq
      ? `Prévia da tela: ${prev}<br>Original: <b>${I._W0}×${I._H0}</b> px · ${cm(larg/I._W0)} — `+
        `<b style="color:var(--ok)">arquivo vinculado</b>${S.orthoHD?' · tiles originais ativos':''}`+
        (I._cog&&I._cog.nOv?` · pirâmide com ${I._cog.nOv} nível(is)`:' · sem pirâmide (tiles mais lentos)')
      : `Em uso: apenas a <b>prévia</b> ${prev}<br>Original: <b>GeoTIFF ainda não vinculado</b> — indique o .tif pelo botão desta seção.`;
  }
  const hd=g('imModHDInfo');
  if(hd) hd.innerHTML= temArq
    ? (S.orthoHD?'<b style="color:var(--ok)">Ativo:</b> <button type="button" class="gm-prop-info" data-prop-help="" aria-label="Ajuda: Original da ortofoto" aria-expanded="false"><span aria-hidden="true">i</span><span hidden>o GeoTIFF original é relido por janela conforme o zoom.</span></button>'
                :'Arquivo original disponível. <button type="button" class="gm-prop-info" data-prop-help="" aria-label="Ajuda: Original da ortofoto" aria-expanded="false"><span aria-hidden="true">i</span><span hidden>Ative para reler cada janela na densidade do zoom.</span></button>')
    : '<b>Arquivo original não vinculado.</b> <button type="button" class="gm-prop-info" data-prop-help="" aria-label="Ajuda: Original da ortofoto" aria-expanded="false"><span aria-hidden="true">i</span><span hidden>Use o botão desta seção para selecionar o GeoTIFF desta ortofoto.</span></button>';
  const df=g('imModDispFull'); if(df){ df.checked=!!S.orthoDispFull; df.disabled=!temArq; }
  const bt=g('btnOrtoReligar');
  if(bt) bt.innerHTML= temArq?'✓ Mostrar o arquivo original em alta resolução':'⤓ Selecionar o GeoTIFF original e mostrar';
  const teto=g('imModTeto');
  if(teto) teto.innerHTML=`Tiles de <b>${S.orthoDispFull?'512':'256'} px</b> por bloco do mapa; com a resolução original a densidade acompanha a tela (até 2×). `+
    `A prévia só desenha enquanto os tiles carregam; a plotagem sempre relê o arquivo original.`;
  const st=g('imModProjectStore'), sb=g('imModSaveProject');
  /* _sourceRaw é o ArrayBuffer lido do .tif (ou um Blob, quando religado);
     qualquer um dos dois serve para gravar/exportar o original. */
  const temRaw=orthoTemOriginal(I);
  if(st){
    if(I.projectFile){
      const dt=I.projectSavedAt?new Date(I.projectSavedAt).toLocaleString('pt-BR'):'data não registrada';
      st.innerHTML=`<span style="color:var(--ok)">✓ Salva</span> em <b>${esc(I.projectFile)}</b><br><span class="hint">Última gravação: ${esc(dt)}</span>`;
      if(sb) sb.textContent='↻ Salvar novamente na pasta de trabalho';
    }else{
      st.innerHTML= I._sourceRaw?.driveRef?orthoDriveStorageLabel(I):temRaw
        ? '<span style="color:var(--amber)"><b>Somente na memória desta sessão.</b></span> Ainda não existe cópia do GeoTIFF desta ortofoto na pasta de trabalho.'
        : '<span style="color:var(--amber)"><b>Somente a prévia.</b></span> <button type="button" class="gm-prop-info" data-prop-help="" aria-label="Ajuda: Original da ortofoto" aria-expanded="false"><span aria-hidden="true">i</span><span hidden>Religue o GeoTIFF original para poder gravá-lo na pasta de trabalho.</span></button>';
      if(sb) sb.textContent='💾 Salvar GeoTIFF da ortofoto na pasta de trabalho';
    }
    if(sb) sb.disabled=!temRaw;
  }
  const sel=g('imModCRS');
  if(sel && typeof fillCRSSelect==='function') fillCRSSelect(sel, I._crsFixo||S.workCRS);
  const ef=g('imModExpFmt');
  if(ef){ const o=ef.querySelector('option[value="tifsrc"]'); if(o){ o.disabled=!temRaw; if(o.disabled&&ef.value==='tifsrc') ef.value='png'; } }
  imgSecStatusSync();
}
/* Resumo ao lado do título de cada seção: o estado continua visível com a
   seção recolhida. */
function imgSecStatusSync(){
  const I=S.img; if(!I || typeof gmpStatus!=='function') return;
  const temArq=!!(I._img0&&I._tiff), crs=I._crsFixo||S.workCRS;
  gmpStatus('imSecResSt', temArq?(S.orthoHD?'Original ativo':'Original disponível'):'Só a prévia',
    temArq?(S.orthoHD?'ok':''):'warn');
  gmpStatus('imSecPastaSt', I.projectFile?'salva':(I._sourceRaw?.driveRef?(I._sourceRaw.local?'neste aparelho':'no Google Drive'):orthoTemOriginal(I)?'só na memória':'só a prévia'),
    I.projectFile||I._sourceRaw?.local?'ok':'warn');
  gmpStatus('imSecCantosSt', CRS_LABELS[crs]||crs);
}
(function bindImgModal(){
  const g=id=>document.getElementById(id);
  const close=()=>g('imgModal').classList.remove('on');
  const hd=g('imModHD');
  if(hd) hd.onchange=e=>{
    if(e.target.checked&&!(S.img&&S.img._img0&&S.img._tiff)){
      e.target.checked=false;
      const fi=document.getElementById('ortoReligarFile');
      if(fi) GeoMineRasterSourceUI.choose(S.img,'ortho');
      toast('Localize o GeoTIFF original para ligar os tiles em alta resolução');
      return;
    }
    S.orthoHD=e.target.checked; _tileFails=0; syncOrthoTiles();
    imgSecStatusSync();
    toast(S.orthoHD?'Ortofoto por TILES: resolução acompanha o zoom':'Ortofoto: usando o preview fixo'); };
  g('imModClose').onclick=close;
  g('imgModal').addEventListener('click',e=>{ if(e.target.id==='imgModal') close(); });
  g('imModRen').onclick=()=>{ renameImg(g('imModName2').value); g('imModName').textContent=S.img?S.img.name:''; };
  g('imModName2').addEventListener('keydown',e=>{ if(e.key==='Enter') g('imModRen').click(); });
  { let tLay2=null;
    g('imModOp').addEventListener('input',()=>{
      const v=+g('imModOp').value; g('imModOpv').textContent=Math.round(v*100)+'%';
      g('imgOp').value=v;
      const t=document.getElementById('imgOpv'); if(t) t.textContent=Math.round(v*100)+'%';
      /* prévia E tiles: antes só a prévia mudava e, com os tiles ligados, a
         ortofoto continuava opaca por cima dela */
      if(typeof orthoSetOpacity==='function') orthoSetOpacity(v);
      else if(S.img&&S.img.overlay) S.img.overlay.setOpacity(v);
      clearTimeout(tLay2);                      // a prancha acompanha (agrupado)
      tLay2=setTimeout(()=>{ try{ layoutSeVisivel(); }catch(e){} },250);
    });
  }
  g('imModApply').onclick=async()=>{
    const image=S.img;
    if(!image?.url){ toast('Nenhuma ortofoto carregada'); return; }
    // joga os valores para os controles do painel (fonte única de verdade) e reprocessa
    g('imgND').checked=g('imModND').checked;
    g('imgNDw').value=g('imModW').value; g('imgNDb').value=g('imModB').value;
    g('imModApply').disabled=true;showLoad('Aplicando transparência…');
    try{
      const r=await applyOrthoMask(image);
      if(S.img!==image)return;
      image._ndPct=r.pct;
      if(g('imgModal').classList.contains('on'))openImgProps();
      toast(`Sem-dado descartado: ${r.pct.toFixed(1)}% das células`);
    }catch(e){if(S.img===image&&e.name!=='AbortError')toast('Não foi possível aplicar: '+(e.message||e));}
    finally{if(S.img===image){hideLoad();g('imModApply').disabled=false;}}
  };
  g('imModMove').onclick=()=>{
    if(!S.img) return;
    const v=id=>+g(id).value;
    const b=[v('imModX0'),v('imModY0'),v('imModX1'),v('imModY1')];
    if(b.some(x=>!isFinite(x)) || b[2]<=b[0] || b[3]<=b[1]){ toast('Cantos inválidos'); return; }
    const crsOrto=(typeof orthoCRS==='function')?orthoCRS(S.img):S.workCRS;
    const sw=toWGS(crsOrto,b[0],b[1]), ne=toWGS(crsOrto,b[2],b[3]);
    if(!wgsBoundsOK(sw,ne)){ toast('⚠ Cantos incompatíveis com '+(CRS_LABELS[crsOrto]||crsOrto)); return; }
    S.img.b=b;
    S.img._llbounds=null;                       // bound cacheado ficou obsoleto
    if(S.img._id && typeof applyImgNoData==='function'){ applyImgNoData(); }  // re-warpa no novo lugar
    else if(S.img.overlay) S.img.overlay.setBounds(L2.latLngBounds([[sw[1],sw[0]],[ne[1],ne[0]]]));
    zApply(); openImgProps(); toast('Ortofoto reposicionada');
  };
  {
    const bt=g('btnOrtoReligar'), fi=g('ortoReligarFile');
    if(bt&&fi){
      bt.onclick=()=>GeoMineRasterSourceUI.choose(S.img,'ortho');
      fi.onchange=async e=>{
        const f=e.target.files&&e.target.files[0];
        e.target.value='';
        if(!f) return;
        const image=S.img;
        if(!await GeoMineImportHandoff.beforeRead({ownerId:'imgModal',message:'Lendo a ortofoto original…',current:()=>S.img===image}))return;
        const ok=await ortoReligarTIFF(f);
        if(ok){ try{ if(GeoMineImportHandoff.mobile())imgModalSyncExtras();else openImgProps(); }catch(_){}} };
    }
  }
  /* ---- seções espelhadas da caixa do MDT ---- */
  { const df=g('imModDispFull');
    if(df) df.onchange=e=>{
      S.orthoDispFull=!!e.target.checked;
      layoutInvalidateOrtho('resolução original da ortofoto');
      if(S.orthoHD){ try{ orthoHDReset(); syncOrthoTiles(); }catch(err){ console.warn('tiles nativos da ortofoto:',err); } }
      try{ imgModalSyncExtras(); }catch(_){}
      toast(S.orthoDispFull?'Ortofoto: pixels em resolução original (sem suavização)':'Ortofoto: tiles suavizados');
    }; }
  { const sb=g('imModSaveProject');
    if(sb) sb.onclick=async()=>{
      if(!S.img){ toast('Nenhuma ortofoto carregada'); return; }
      sb.disabled=true; showLoad('Gravando a ortofoto na pasta de trabalho…');
      let ok=false;
      try{ ok=await projectAutoSaveOrtho(true); }catch(e){ console.warn('salvar ortofoto:',e); }
      hideLoad(); sb.disabled=false; try{ imgModalSyncExtras(); }catch(_){}
      toast(ok?'Ortofoto salva na pasta de trabalho ('+PROJECT_ROOT_NAME+'/rasters)':'Ortofoto não foi salva — religue o .tif original ou autorize a pasta de trabalho');
    }; }
  { const be=g('btnImModExp');
    if(be) be.onclick=async()=>{
      if(!S.img||!S.img.url){ toast('Nenhuma ortofoto carregada'); return; }
      const fmt=(g('imModExpFmt')&&g('imModExpFmt').value)||'png';
      if(fmt==='tifsrc' && !orthoTemOriginal(S.img)){
        toast('O GeoTIFF original não está ligado nesta sessão — religue o .tif ou exporte a prévia (PNG + PGW)'); return; }
      if(typeof buildLayerExportArtifact!=='function'||typeof JSZip==='undefined'){ toast('Exportação indisponível neste build'); return; }
      showLoad('Exportando a ortofoto…');
      try{
        const job={source:S.img, sourceKind:'image', format:fmt, folderMode:'flat', key:'I:0', treeOrder:1, groupPath:[]};
        const art=await buildLayerExportArtifact(job,new Set());
        const zip=new JSZip(); (art.files||[]).forEach(f=>zip.file(f.path,f.data));
        const blob=await zip.generateAsync({type:'blob'});
        const base=(S.img.name||'ortofoto').replace(/[^\w.-]+/g,'_');
        await download(blob, base+(fmt==='tifsrc'?'_geotiff.zip':'_png_georef.zip'));
        (art.warnings||[]).forEach(w=>toast(w));
        toast(fmt==='tifsrc'?'GeoTIFF original exportado':'PNG + PGW + PRJ exportados');
      }catch(e){ toast('Não foi possível exportar: '+(e&&e.message||e)); }
      finally{ hideLoad(); }
    }; }
  { const bz=g('imModZoom');
    if(bz) bz.onclick=()=>{ if(S.img&&S.img.overlay) safeFit(S.img.overlay.getBounds()); }; }
  { const bw=g('imModWarp');
    if(bw) bw.onclick=()=>{
      if(!S.img){ toast('Nenhuma ortofoto carregada'); return; }
      const src=g('imModCRS').value, atual=S.img._crsFixo||S.workCRS;
      if(!src||src===atual){ toast('A ortofoto já está interpretada em '+(CRS_LABELS[atual]||atual)+' — nada a reprojetar'); return; }
      /* Como no MDT: o usuário diz em que fuso/datum os cantos do arquivo
         estão; a prévia e os tiles passam a ser reprojetados a partir dele. */
      S.img._crsFixo=(src===S.workCRS)?null:src;
      S.img._sourceCRS=src; S.img._llbounds=null;
      showLoad('Interpretando a ortofoto em '+(CRS_LABELS[src]||src)+'…');
      setTimeout(()=>{
        try{
          if(S.img._id && typeof applyImgNoData==='function') applyImgNoData();
          else if(S.img.overlay){
            S.img.overlay.setBounds(L2.latLngBounds(imgLLBounds(S.img.b)));
            try{ orthoHDReset(); syncOrthoTiles(); }catch(_){}
          }
          try{ zApply(); }catch(_){}
          hideLoad(); openImgProps(); toast('Cantos da ortofoto interpretados em '+(CRS_LABELS[src]||src));
        }catch(e){ hideLoad(); toast('Falha ao reprojetar a ortofoto: '+(e&&e.message||e)); }
      },20);
    }; }
  g('imModDel').onclick=()=>{
    if(S.img && S.img.overlay) map.removeLayer(S.img.overlay);
    S.img=null; close(); refreshUI(); toast('Ortofoto removida');
  };
})();

/* Estado da resolução da ortofoto nas PROPRIEDADES: diz o que está em uso
   agora e o que o arquivo poderia dar. Sem o GeoTIFF, o controle continua
   clicável e funciona como atalho para localizar o original. */
function imgResInfoSync(){
  const el=document.getElementById('imgResInfo'), cb=document.getElementById('imgHD'),
        bt=document.getElementById('btnImgReligar'), I=S.img;
  if(!el) return;
  if(!I || !I.b){
    el.textContent='Nenhuma ortofoto carregada.';
    if(cb){ cb.checked=false; cb.disabled=true; }
    if(bt) bt.disabled=true;
    return;
  }
  if(bt) bt.disabled=false;
  /* O .ccmgis não guarda as dimensões da prévia: sem isto o painel diria
     "—×— px" justamente no caso em que o usuário precisa saber o que tem. As
     dimensões vêm da própria imagem já carregada, uma vez só. */
  if(!I._w && I.url && !I._medindoPrev){
    I._medindoPrev=true;
    const im=new Image();
    im.onload=()=>{ if(S.img===I){ I._w=im.naturalWidth; I._h=im.naturalHeight; }
      I._medindoPrev=false; try{ imgResInfoSync(); }catch(e){} };
    im.onerror=()=>{ I._medindoPrev=false; };
    im.src=I.url;
  }
  const larg=I.b[2]-I.b[0], temArq=!!(I._img0&&I._tiff);
  const cm=v=>Number.isFinite(v)?v.toFixed(1)+' cm/px':'—';
  const prev=I._w? cm(larg/I._w*100) : '—';
  if(temArq){
    el.innerHTML=`Arquivo: <b>${I._W0}×${I._H0}</b> px · ${cm(larg/I._W0*100)}<br>`+
      `Prévia da tela: ${I._w||'—'}×${I._h||'—'} px · ${prev}`+
      (I._cog&&I._cog.nOv? ` · pirâmide de ${I._cog.nOv} nível(is)`:(geoMineAndroidRasterBrowser()&&Math.max(I._W0,I._H0)>1024?
        ' · pirâmide no aparelho: <span data-ortho-pyramid-status>'+esc(orthoLocalPyramid.status(I)||'Aguardando original')+'</span>':' · sem pirâmide'));
    if(cb){
      cb.disabled=false; cb.checked=!!S.orthoHD;
      const lb=cb.closest('label'); if(lb) lb.title='';
    }
  }else{
    el.innerHTML=`Em uso: apenas a <b>prévia</b> ${I._w||'—'}×${I._h||'—'} px · ${prev}<br>`+
      `<span style="color:#b3781a">Sem o GeoTIFF de origem: o zoom não passa disso.</span> `+
      `Toque em <b>Buscar a ortofoto original</b> abaixo e indique o .tif.`;
    if(cb){ cb.checked=false; cb.disabled=false;
      const lb=cb.closest('label');
      if(lb) lb.title='Marque para localizar o GeoTIFF original e ligar os tiles';
    }
  }
}
(function bindImgResProps(){
  const cb=document.getElementById('imgHD'), bt=document.getElementById('btnImgReligar'),
        fi=document.getElementById('imgReligarFile');
  if(cb) cb.onchange=()=>{
    if(cb.checked&&!(S.img&&S.img._img0&&S.img._tiff)){
      cb.checked=false;
      if(fi) GeoMineRasterSourceUI.choose(S.img,'ortho');
      toast('Localize o GeoTIFF original para ligar os tiles em alta resolução');
      return;
    }
    S.orthoHD=cb.checked;
    try{ _tileFails=0; }catch(e){}
    syncOrthoTiles();
    const hd=document.getElementById('imModHD'); if(hd) hd.checked=cb.checked;
    toast(cb.checked?'Ortofoto por TILES: resolução acompanha o zoom':'Ortofoto: usando a prévia fixa');
  };
  if(bt&&fi){
    bt.onclick=()=>GeoMineRasterSourceUI.choose(S.img,'ortho');
    fi.onchange=async e=>{
      const f=e.target.files&&e.target.files[0]; e.target.value='';
      if(!f) return;
      const image=S.img;
      if(!await GeoMineImportHandoff.beforeRead({ownerId:'imgModal',message:'Lendo a ortofoto original…',current:()=>S.img===image}))return;
      const ok=await ortoReligarTIFF(f);
      try{ imgResInfoSync(); }catch(_){}
      if(ok){ try{ syncImgPanel(); }catch(_){} }
    };
  }
})();

/* ---- nome e origem da ortofoto ---- */
function syncImgPanel(){
  const src=document.getElementById('imgSrc'), inp=document.getElementById('imgRename');
  if(!src||!inp) return;
  if(!S.img || !S.img.url){
    src.textContent='Nenhuma ortofoto/imagem carregada.'; inp.value=''; return;
  }
  const px=S.img._w? ` · ${S.img._w}×${S.img._h} px`:'';
  src.innerHTML=srcHTML(S.img.src)+px;
  try{ imgResInfoSync(); }catch(e){}
  if(document.activeElement!==inp) inp.value=S.img.name||'';
}
function renameImg(n){
  if(!S.img){ toast('Nenhuma ortofoto carregada'); return; }
  n=(n||'').trim(); if(!n){ toast('Informe um nome'); return; }
  S.img.name=n; refreshUI(); toast('Ortofoto renomeada para "'+n+'"');
}
document.getElementById('imgRenameBtn').onclick=()=>renameImg(document.getElementById('imgRename').value);
document.getElementById('imgRename').addEventListener('keydown',e=>{
  if(e.key==='Enter') renameImg(e.target.value); });

/* ---- recorte de células sem dado + opacidade da ortofoto ---- */
(function(){
  let t=null;
  const redo=()=>{ clearTimeout(t); t=setTimeout(async()=>{
    const image=S.img;if(!image?.url)return;
    try{const r=await applyOrthoMask(image);if(S.img!==image)return;
      image._ndPct=r.pct;toast(`Sem-dado descartado: ${r.pct.toFixed(1)}% das células`);
    }catch(e){if(S.img===image&&e.name!=='AbortError')toast('Não foi possível aplicar: '+(e.message||e));}
  },200); };
  const op=document.getElementById('imgOp'), opv=document.getElementById('imgOpv');
  if(op){
    let tLay=null;
    op.addEventListener('input',()=>{
      if(opv) opv.textContent=Math.round(op.value*100)+'%';
      // opacidade não exige reprocessar — mas tem de chegar aos TILES, não só à prévia
      if(typeof orthoSetOpacity==='function') orthoSetOpacity(+op.value);
      else if(S.img&&S.img.overlay) S.img.overlay.setOpacity(+op.value);
      /* A prancha acompanha: sem isto era preciso renderizar de novo à mão
         para ver a mudança no modo Layout. Agrupado, porque o slider dispara
         um evento por pixel arrastado e refazer a prancha custa caro. */
      clearTimeout(tLay);
      tLay=setTimeout(()=>{ try{ layoutSeVisivel(); }catch(e){} },250);
    });
  }
  ['imgND','imgNDw','imgNDb'].forEach(id=>{
    const e=document.getElementById(id); if(e) e.addEventListener('change',redo);
  });
})();
['imgW','imgS','imgE','imgN'].forEach(id=>window[id]=document.getElementById(id));

/* ============================================================================
   EVENTOS GERAIS
   ========================================================================== */
document.getElementById('fileIn').addEventListener('change',e=>{void GeoMineImportHandoff.fromInput(e.target);});
// Cancelar o seletor não iniciou leitura: não encerra outra operação em curso.
const _qgisInEl=document.getElementById('qgisIn');
if(_qgisInEl) _qgisInEl.addEventListener('cancel',()=>hideLoad());
const GT_LABEL={point:'ponto',line:'linha',poly:'polígono'};
const GT_OF_TOOL={point:'point',line:'line',poly:'polygon'};
function askDrawDest(tool, then){
  const need=GT_OF_TOOL[tool],destinoInicial=destinoNaArvore();
  const A=activeLayer();
  const compat=A && A.gtype===need;
  const bg=document.getElementById('drawDest');
  document.getElementById('ddTitle').textContent='Destino e atributos — '+GT_LABEL[tool];
  const rA=document.getElementById('ddAtiva'), rN=document.getElementById('ddNova');
  document.getElementById('ddAtivaNome').textContent=A?A.name:'—';
  document.getElementById('ddAtivaHint').textContent=
    !A?'(não há camada ativa)':
    !compat?`(é de ${A.gtype==='point'?'pontos':A.gtype==='line'?'linhas':'polígonos'} — incompatível com ${GT_LABEL[tool]})`:
    '(a nova feição usará os campos e atributos desta camada)';
  rA.disabled=!compat;
  rA.checked=false;rN.checked=true;
  const box=document.getElementById('ddNovaBox');
  box.style.display=rN.checked?'block':'none';
  document.getElementById('ddNome').value='';
  const gs=document.getElementById('ddGrupo');
  gs.innerHTML='<option value="">Usar seleção em Camadas</option><option value="root">Sem grupo</option>'+
    S.groups.map(g=>`<option value="${g.id}">${esc(g.name)}</option>`).join('');
  const sync=()=>{ box.style.display=rN.checked?'block':'none'; };
  rA.onchange=rN.onchange=sync;
  bg.classList.add('on');
  document.getElementById('ddClose').onclick=()=>{ bg.classList.remove('on'); };
  document.getElementById('ddOk').onclick=()=>{
    if(rN.checked){
      const nome=(document.getElementById('ddNome').value||'').trim()||('desenho_'+GT_LABEL[tool]);
      const gv=gs.value,grupo=S.groups.find(g=>String(g.id)===gv);
      const destino=gv==='root'?{groupId:null,treeDestination:null}:{treeDestination:grupo?'G:'+grupo.id:destinoInicial};
      addLayer({...destino,name:nome, gtype:need, crs:S.workCRS, features:[],
        fields:[{name:'FID',type:'N',length:9,decimal:0},{name:'NOME',type:'C',length:60,decimal:0},
                {name:'OBS',type:'C',length:120,decimal:0}]});

    } else if(A){ S.activeId=A.id;S._grupoDeDestino=null;S._camadaDeDestino=A; }
    bg.classList.remove('on');
    then();
  };
}
/* Acionar uma ferramenta da barra inferior encerra o comando cuja janela
   flutuante estiver aberta. A janela (#ribbonPop) tem z-index maior que o da
   Régua: aberta, escondia a Régua atrás de si e ainda cobria o miolo do mapa,
   engolindo os cliques. Os painéis armam suas ferramentas por botões internos,
   que não são .mtool — nenhum fluxo se perde. */
function ferramentaEncerraComando(destino){
  const pop=document.getElementById('ribbonPop');
  if(pop && pop.classList.contains('on')){ try{ ribbonClose(); }catch(e){} }
  encerrarEdicaoPendente();
  try{ baciaDesarmaEstado(destino); }catch(e){}
}
function encerrarEdicaoPendente(){
  /* Troca explícita pela faixa/barra/busca: Quebrar, Estender etc. não podem
     continuar capturando cliques depois de escolher Selecionar. Mantém a
     feição selecionada e finaliza um eventual arraste antes de limpar estado. */
  if(typeof ED!=='undefined' && (ED.pend||ED.drag)){
    window.edFimArrasto?.();
    ED.pend=null; ED.drag=null;
    window.GeoMineVertexGuides?.end();
    window.GeoMineOrtho?.clearPreview();
    if(typeof edPainelSync==='function') edPainelSync();
  }
}
/* Estado do projeto de caixa que sobrevivia à troca de comando: com fase e
   parâmetros antigos em pé, voltar à ferramenta 'bacia' confirmava a caixa no
   centro do uso anterior. */
function baciaDesarmaEstado(destino){
  const t=destino||S.tool;
  if(typeof BACIA==='object' && BACIA && t!=='bacia'){
    BACIA.armado=false; BACIA.fase=null; BACIA.ctr=null; BACIA.params=null;
  }
  if(t!=='baciaRampa' && typeof BACIA_RAMPA!=='undefined' && BACIA_RAMPA){
    BACIA_RAMPA=null;
    /* Esc e trocar de ferramenta também cancelam a relocação: o estado
       temporário sem rampa não pode substituir a caixa que já existia. */
    try{if(!baciaRollbackRelocacao())baciaRollbackGeracaoRampa();}catch(e){}
    try{ if(BACIA.ultima) delete BACIA.ultima._rampaTransaction; }catch(e){}
  }
  if(t!=='baciaExt' && typeof BACIA_EXT!=='undefined' && BACIA_EXT) BACIA_EXT=null;
}
document.querySelectorAll('.mtool').forEach(b=>{
  if(b.id==='btnSnap') return;                 // o ímã tem seu próprio handler (menu de snap)
  b.onclick=()=>{
  ferramentaEncerraComando(b.dataset.tool);
  if(b.dataset.tool==='measure' && S.tool==='measure'){
    fechaMeas(); return;
  }
  if((b.dataset.tool==='line'||b.dataset.tool==='poly') && S.tool===b.dataset.tool && S.drawBuf.length>=2){ finishDraw(); return; }
  if(['point','line','poly'].includes(b.dataset.tool) && S.tool!==b.dataset.tool){
    askDrawDest(b.dataset.tool, ()=>setTool(b.dataset.tool));
    return;
  }
  /* LIXEIRA COM VÁRIAS FEIÇÕES SELECIONADAS: apaga a seleção inteira na hora —
     é a tecla Delete de quem trabalha no iPad, sem teclado. Antes ela só armava
     a borracha e o toque seguinte apagava uma feição das selecionadas. Com uma
     ou nenhuma selecionada nada muda: a lixeira arma a borracha e cada toque
     apaga a feição tocada. (Uma única feição pode estar selecionada sem a
     pessoa ter clicado nela — ao terminar um desenho, ao reabrir o projeto —,
     por isso ela não é apagada só por tocar na lixeira.) */
  if(b.dataset.tool==='del' && S.msel && S.msel.items && S.msel.items.length>1 && (!S._view||S._view==='map')){
    mselDelete(); if(S.tool==='del') setTool('select'); return;
  }
  setTool(b.dataset.tool);
  };
});
// duplo-toque para finalizar desenho
map_dblclick_hook();
function map_dblclick_hook(){ setTimeout(()=>{ if(map) map.on('dblclick',e=>{
  if(S.tool==='contBusca'){L2.DomEvent.stop(e);tinContBuscaFinaliza();return;}
  if(['line','poly'].includes(S.tool)){L2.DomEvent.stop(e);finishDraw();}
  if(S.tool==='measure'){L2.DomEvent.stop(e);concluirMedicaoNoMapa();}
}); },300); }

/* ---- régua: botões da caixa, seleção de superfície e Esc ---- */
(function(){
  const u=document.getElementById('mbUndo'), c=document.getElementById('mbClear'),
        r=document.getElementById('mbRaster'), mm=document.getElementById('mbMeasureMode');
  if(u) u.onclick=()=>{
    if(measMode()==='lines'){
      S.meas.lineRefs.pop(); S.meas.lineResult=null;
      S.meas.buf=S.meas.lineRefs.map(q=>[q.latlng.lat,q.latlng.lng]); redrawMeas();
      const o=document.getElementById('mbOut');
      if(o)o.textContent=S.meas.lineRefs.length?'Ponto 1 mantido. Marque o ponto 2.':measInstrucao();
    }else { S.meas.buf.pop(); S.meas.pointRefs?.pop(); redrawMeas(); updateMeas(); }
  };
  if(c) c.onclick=fechaMeas;
  if(r) r.onchange=()=>{ S.meas.grid=null; S.meas.gridId=null; S.meas.lidar=null; S.meas.lidarId=null; updateMeas(); };
  if(mm) mm.onchange=()=>{
    S.meas.mode=mm.value; clearMeas();
    const cx=document.getElementById('mbSnapBox');
    if(cx) cx.style.display=(mm.value==='points')?'flex':'none';
    if(S.tool==='measure') cmdLog(mm.value==='lines'
      ?'▸ RÉGUA: marque dois pontos sobre uma ou duas linhas para calcular ΔZ e inclinação.'
      :'▸ RÉGUA: clique em pontos soltos — cai exatamente onde você tocar; com um MDT escolhido, sai distância 3D, Δz e inclinação.','cmd');
  };
  { const sn=document.getElementById('mbSnap');
    if(sn) sn.onchange=()=>{ if(!sn.checked) limpaCursorSnap(); }; }
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){ const stC=document.getElementById('cmdStatus');
      if((stC && stC.style.display!=='none') ||
         document.getElementById('loading').classList.contains('on')){ cancelLoad(); return; } }
    if(e.key==='Escape' && typeof featMenuEl!=='undefined' && featMenuEl){ closeFeatMenu(); return; }
    if(e.key==='Escape' && typeof janelaFechaTopo==='function' && !cmdEmAndamento() && janelaFechaTopo()) return;
    if(e.key==='Escape'){
      // 1º: uma janela aberta é preservada. Esc continua disponível para
      // comandos e campos, mas não fecha painéis nem modais.
      const mb=[...document.querySelectorAll('.modal-bg.on')].pop();
      if(mb){ e.preventDefault(); e.stopImmediatePropagation(); return; }
      // 2º: fechar painéis flutuantes
      const ap=document.getElementById('attrPanel');
      if(ap && ap.classList.contains('on')){ ap.classList.remove('on'); return; }
    }
    if(e.key==='Escape' && S.tool==='measure'){
      const tag=(document.activeElement&&document.activeElement.tagName)||'';
      if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT') return;
      /* Esc pertence primeiro à medição: apaga pontos, traçado e resultado,
         mas mantém a régua armada para o próximo levantamento. Sem deter o
         evento, os handlers universais abaixo trocavam a ferramenta para
         Seleção logo depois de clearMeas(). */
      e.preventDefault(); e.stopImmediatePropagation();
      clearMeas();
      toast('Medição limpa — ferramenta Medir continua ativa');
      return;
    }
    if(e.key==='Escape' && S.meas.buf.length) clearMeas();

  });
})();

/* ESC universal: encerra a ferramenta corrente e sempre devolve o mapa ao
   modo Seleção. Modais e campos de texto continuam recebendo o primeiro ESC
   para fechar/cancelar sua própria interface. */
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape') return;
  const modal=[...document.querySelectorAll('.modal-bg.on')].pop();
  const pop=document.getElementById('ribbonPop');
  const attr=document.getElementById('attrPanel');
  const tool=S.tool;
  const armado=!!tool && tool!=='select';
  /* ANTES: com a janela do comando (#ribbonPop) ou a tabela de atributos
     aberta, o Esc desistia AQUI e a ferramenta continuava armada — é o que
     ele relatou ("algumas vezes não mata o comando", tipicamente com a
     seleção de linhas, que se usa justamente com o painel aberto).
     AGORA: só um MODAL de verdade tem prioridade sobre o Esc; painéis não
     seguram o cancelamento quando há ferramenta armada. Sem ferramenta
     armada, o Esc segue como era e pertence ao painel. */
  if(modal) return;
  if(!armado && ((pop&&pop.classList.contains('on'))||(attr&&attr.classList.contains('on')))) return;
  const tag=(document.activeElement&&document.activeElement.tagName)||'';
  if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'){
    try{ document.activeElement.blur(); }catch(err){}
    if(!armado) return;            /* campo perde o foco; comando armado morre */
  }
  if(!armado){
    /* a seleção múltipla já tratou este Esc (encerrou a ferramenta e manteve
       a seleção); desmarcar fica para o próximo Esc */
    if(e._gmEscTratado) return;
    /* nada armado, mas pode haver gancho pendurado de um comando anterior */
    let limpou=false, desmarcou=false;
    if(typeof S._pickCancel==='function'){try{S._pickCancel();}catch(_){}limpou=true;}
    ['_pickLimite','_pickPonto','_barrBuf','_cavaRampStart'].forEach(k=>{
      if(S[k]){S[k]=null;limpou=true;}
    });
    /* a LINHA SELECIONADA volta ao normal: fecha a edição de vértices e o
       destaque — era a parte que o Esc não matava */
    const temVtx=S._vtxCtx||(S.vtxLayer&&S.vtxLayer.getLayers&&S.vtxLayer.getLayers().length);
    if(S.selFeat||temVtx){
      const Lx=S.selFeat&&S.selFeat.layer;
      desmarcou=!!S.selFeat;
      S.selFeat=null;
      try{clearVertices();}catch(_){}
      try{ if(Lx)drawLayer(Lx); }catch(_){}
      try{ refreshUI(); }catch(_){}
      limpou=true;
    }
    /* seleção MÚLTIPLA (realce ciano): antes nenhum Esc a limpava e as
       feições ficavam marcadas até "Limpar Seleção" */
    if(S.msel&&S.msel.items&&S.msel.items.length){
      try{ mselClear(true); }catch(_){}
      try{ refreshUI(); }catch(_){}
      limpou=true; desmarcou=true;
    }
    if(limpou)toast(desmarcou?'Seleção desmarcada':'Comando encerrado');
    return;
  }
  /* Drenagem possui encerramento próprio e salva a feição com seus atributos. */
  if(tool==='dren') return;
  e.preventDefault();
  if(tool==='line'||tool==='poly'){
    const minimo=tool==='poly'?3:2;
    if((S.drawBuf||[]).length>=minimo){
      // Uma recusa de gravação (destino removido/bloqueado) não é cancelar:
      // preserve os vértices e impeça o handler universal seguinte de apagá-los.
      if(!finishDraw()){e.stopImmediatePropagation();return;}
      toast(tool==='poly'?'Polígono fechado e concluído':'Linha concluída');
    }else{
      clearDraw(); toast('Desenho cancelado');
    }
  }else if(tool==='cotado'){
    if(S.cot&&S.cot.ativo) cotToggle();
    toast('Coleta de pontos encerrada');
  }else if(tool==='profile'){
    redrawProfPreview();
    toast((S.prof.buf||[]).length>=2?'Traçado do perfil concluído':'Traçado do perfil cancelado');
  }else if(tool==='selpoly'){
    if(S.msel&&S.msel.buf&&S.msel.buf.length>=3) mselFinish();
    else if(typeof mselClearSketch==='function') mselClearSketch();
  }else if(tool==='forma' && typeof formaCancela==='function'){
    formaCancela(); toast('Forma cancelada');
  }else if(tool==='bacia'){
    try{ BACIA.armado=false; BACIA.fase=null; BACIA.ctr=null; S.drawLayer.clearLayers(); }catch(err){}
    toast('Desenho da bacia encerrado');
  }else if(tool==='baciaRampa'){
    /* setTool abaixo restaura a rampa anterior antes de desarmar. */
    toast('Desenho da rampa encerrado');
  }else if(tool==='measure' && typeof clearMeas==='function'){
    /* Esc limpa somente a medição em andamento. A régua permanece armada
       e sua janela continua disponível para iniciar outra medida. */
    clearMeas();toast('Medição limpa — a Régua continua ligada');return;
  }else{
    if(S.drawBuf&&S.drawBuf.length) clearDraw();
    toast('Comando encerrado');
  }
  try{ setTool('select'); }catch(err){ S.tool='select'; map.getContainer().style.cursor='default'; }
},false);

document.getElementById('workCRS').addEventListener('change',e=>{
  S.workCRS=e.target.value;
  updateReadout(map.getCenter());
  document.getElementById('loSub').value=`CCM Engenharia · ${CRS_LABELS[S.workCRS]||S.workCRS}`;
  // Rasters (MDT/TIN) e a ortofoto guardam coordenadas E,N interpretadas no CRS
  // de trabalho — ao trocar o fuso/datum eles PRECISAM ser reposicionados.
  // (Camadas vetoriais têm CRS próprio e não se movem — para reatribuir o CRS
  //  de uma camada, use "CRS da camada ativa" + Aplicar.)
  let moved=0;
  (S.rasters||[]).forEach(r=>{ renderRaster(r); moved++; });
  if(S.img && S.img.overlay && S.img.b){
    const b=S.img.b;
    /* Com CRS de origem fixado nas propriedades, os cantos continuam nele:
       trocar o CRS de trabalho não desloca a ortofoto (só o warp é refeito). */
    const crsOrto=S.img._crsFixo||S.workCRS;
    const sw=toWGS(crsOrto,b[0],b[1]), ne=toWGS(crsOrto,b[2],b[3]);
    if(wgsBoundsOK(sw,ne)){
      // a orto foi reamostrada para o Mercator do CRS ANTERIOR; ao trocar de CRS é
      // preciso REFAZER o warp, não só reposicionar. Se temos o _id (pixels em RAM),
      // applyImgNoData regenera o overlay correto; senão, cai no setBounds simples.
      if(S.img._id && typeof applyImgNoData==='function'){ applyImgNoData(); }
      else S.img.overlay.setBounds(L2.latLngBounds([[sw[1],sw[0]],[ne[1],ne[0]]]));
      moved++;
    } else { map.removeLayer(S.img.overlay); toast('⚠ Imagem oculta: cantos incompatíveis com o novo CRS'); }
  }
  autoAreaSyncAll();
  if(document.getElementById('layout').style.display!=='none') buildLayout();
  if(moved) toast(`CRS de trabalho: ${CRS_LABELS[S.workCRS]||S.workCRS} — ${moved} raster(s)/imagem reposicionados`);
  else toast(`CRS de trabalho: ${CRS_LABELS[S.workCRS]||S.workCRS}`);
});
/* Diagnóstico pelas FAIXAS: cada família de CRS ocupa uma região numérica
   própria — longitude fica em ±180, UTM E em ~166–834 mil, a Policônica do
   IBGE em E≈5 milhões / N≈8–10 milhões. Quando um shape cai a quilômetros do
   lugar, a faixa denuncia o sistema verdadeiro sem depender do .prj. */
window.alagisDiagnosticaCRS=function(L){
  if(!L||!L.features||!L.features.length) return null;
  let x0=1e15,y0=1e15,x1=-1e15,y1=-1e15,n=0;
  L.features.forEach(f=>{ (function a(g){ if(!Array.isArray(g)) return;
    if(typeof g[0]==='number'){ x0=Math.min(x0,g[0]); x1=Math.max(x1,g[0]);
      y0=Math.min(y0,g[1]); y1=Math.max(y1,g[1]); n++; return; }
    g.forEach(a); })(f.geom); });
  if(!n) return null;
  const d={x:[x0,x1], y:[y0,y1], atual:L.crs, sugest:[]};
  const noBR=(lon,lat)=>lon>-75&&lon<-30&&lat>-35&&lat<6;
  if(Math.abs(x0)<=180&&Math.abs(x1)<=180&&Math.abs(y0)<=90&&Math.abs(y1)<=90){
    d.sugest.push('coordenadas em GRAUS — geográfica (EPSG:4674 SIRGAS ou 4326 WGS84)');
  } else if(x0>2800000&&x1<7300000&&y0>6000000&&y1<10600000){
    /* Brasil inteiro na Policônica: E 2,8–7,3 mi (lon_0 −54, x_0 5 mi) e
       N 6,0–10,6 mi (y_0 10 mi). A faixa não colide com UTM (E < 0,9 mi). */
    d.sugest.push('faixa da POLICÔNICA do IBGE — experimente EPSG:5880 (SIRGAS 2000 / Policônica) ou EPSG:29101 (SAD69 / Policônica)');
  } else if(x0>100000&&x1<900000){
    /* E de UTM não diz o fuso — qualquer zona tem a mesma faixa. Quem diz é a
       REGIÃO do trabalho: o fuso é sugerido pelo centro do mapa atual. */
    let dica='';
    try{ const cc=map.getCenter(); const z=Math.floor((cc.lng+180)/6)+1;
      const n=cc.lat>=0;
      dica=` — para a região em tela o fuso é ${z}${n?'N':'S'}: SIRGAS EPSG:${n?crsSirgasNorte(z):31960+z}, SAD69 EPSG:${(n?29150:29170)+z}`; }catch(e){}
    d.sugest.push('faixa de UTM'+dica+'. Se o desvio persistir, o fuso do arquivo é o vizinho.');
  } else d.sugest.push('faixa fora dos sistemas usuais — coordenadas locais de CAD?');
  return d;
};
document.getElementById('btnSetLayerCRS').onclick=()=>{const L=activeLayer();
  if(!L){ toast('Nenhuma camada VETORIAL ativa — para raster, abra as propriedades do raster (2 toques) e use “Reprojetar”'); return; }
  L.crs=document.getElementById('layerCRS').value; drawLayer(L); fitLayer(L); refreshUI();
  toast('CRS aplicado: '+(CRS_LABELS[L.crs]||L.crs));
  try{ const d=alagisDiagnosticaCRS(L);
    if(d) cmdLog(`CRS de "${L.name}": E ${d.x[0].toFixed(1)}…${d.x[1].toFixed(1)} · N ${d.y[0].toFixed(1)}…${d.y[1].toFixed(1)} → ${d.sugest.join(' | ')}`,'info');
  }catch(e){} };

// tabs
document.getElementById('tabMap').onclick=()=>switchView('map');
document.getElementById('tabLayout').onclick=()=>switchView('layout');
const VIEWS=['map','layout','hidro','perfis','geo','v3d','mina','cava2'];
const SIDE_OF={hidro:'sideHidro', perfis:'sidePerfis', geo:'sideGeo',
  v3d:'sideV3d', mina:'sideV3d', cub:'sideCub'};
/* Barra lateral linear: cada seção aparece só onde é usada.
   · Elementos do layout  -> apenas na aba Layout
   · Imagem/planta de fundo -> apenas quando há imagem carregada ou pendente */
function syncSideSecs(v){
  const on=document.querySelector('#tabBar .tbtn.on');
  v = v || (on && on.dataset.view) || 'map';
  const sl=document.getElementById('secLayout');
  if(sl){ const q=(v==='layout');
    sl.style.display=q?'block':'none'; sl.classList.toggle('collapsed', !q); }
  const si=document.getElementById('secImg');
  if(si){ const q=!!(S.imgPending || (S.img && (S.img.url||S.img.overlay)));
    si.style.display=q?'block':'none'; if(q) si.classList.remove('collapsed'); }
}
/* Ao ocultar o contêiner do Leaflet no Layout, alguns renderizadores SVG/
   Canvas podem permanecer destacados do mapa embora a árvore ainda indique
   a camada como visível. Reanexa apenas os vetores ligados e força um redraw
   depois que o mapa 2D voltou a ter dimensões reais. */
function mapa2DReanexaVetores(){
  const vetores=S.layers||[];
  vetores.forEach(L=>{
    if(L.visible===false){
      if(L.llayer&&map.hasLayer(L.llayer))map.removeLayer(L.llayer);
      return;
    }
    if(!L.llayer){
      try{drawLayer(L);}catch(e){console.warn('Redesenho 2D',L&&L.name,e);}
      return;
    }
    try{
      if(!map.hasLayer(L.llayer))L.llayer.addTo(map);
      if(typeof L.llayer.redraw==='function')L.llayer.redraw();
      if(typeof L.llayer.eachLayer==='function')L.llayer.eachLayer(q=>{
        if(q&&typeof q.redraw==='function')q.redraw();
      });
    }catch(e){console.warn('Reanexo 2D',L&&L.name,e);}
  });
  try{zApply();}catch(e){}
  map.invalidateSize({pan:false});
}
function switchView(v){
  /* VISÃO 3D UNIFICADA: existiam três áreas 3D separadas (Visão 3D, Mina e
     Cubagem) dividindo o mesmo canvas mas com painéis, regras de
     visibilidade e comandos de render distintos. Agora é UMA só: qualquer
     rota antiga cai em 'v3d', e o que estiver LIGADO na árvore de camadas
     aparece — sem botão de renderizar. */
  if(v==='mina'||v==='cub')v='v3d';
  const vistaAnterior=S._view||'map';
  if(v!=='v3d'){const panel=document.getElementById('v3dBlockInfo');if(panel){panel.hidden=true;panel.replaceChildren();}}
  if(v!==vistaAnterior&&(vistaAnterior==='perfis'||S.prof?.preview||S.tool==='profile'))profEncerraPrevia();
  if(vistaAnterior==='layout'&&v!=='layout')window.GeoMineLayoutLive?.cancel();
  S._preLayoutMapState=null;
  S._view=v;
  // régua aberta na aba Cava: ao sair dela o painel volta a ser o do mapa (ou fecha)
  if(vistaAnterior==='cava2'&&v!=='cava2'){try{window.CCMGISCava2?.rulerLeave?.();}catch(e){}}
  document.body.classList.toggle('mina-view',v==='mina');
  document.body.classList.toggle('cava2-view',v==='cava2');
  document.querySelectorAll('#tabBar .tbtn').forEach(b=>b.classList.toggle('on', b.dataset.view===v));
  const cava2Visible=v==='cava2';
  const mapVisible=mapaVista2D(v); // Layout, Cava 2 e ambientes 3D substituem o mapa
  document.getElementById('map').style.display=mapVisible?'block':'none';
  /* A barra CAD inferior pertence à aplicação, não apenas ao Leaflet. Na
     Área 2D ela mantém comandos, ferramentas, coordenadas, CRS e escala
     disponíveis exatamente como no mapa clássico e na Visão 3D. */
  document.getElementById('mapTools').style.display=(mapVisible||cava2Visible)?'flex':'none';
  const showRO = mapVisible || cava2Visible || (typeof acadOn==='function' && acadOn());
  document.querySelector('.readout').style.display=showRO?'flex':'none';
  document.getElementById('layout').style.display=v==='layout'?'flex':'none';
  document.getElementById('v3d').style.display=(v==='v3d'||v==='mina'||v==='cub')?'block':'none';
  window.GeoMineHydraulicStairs?.mostrarVistaPerfil(v==='escada');
  document.getElementById('gmSectionWorkspace').hidden=v!=='sections';
  document.body.classList.toggle('gm-sections-view',v==='sections');
  const licenses=document.getElementById('gmLicensesWorkspace');
  document.body.classList.toggle('gm-licenses-view',v==='licenses');
  if(licenses){licenses.hidden=v!=='licenses';licenses.style.display=v==='licenses'?'flex':'none';}
  /* GEOMEC (geomecânica): mesma regra das Licenças — a área própria cobre o mapa. */
  const geomec=document.getElementById('gmGeomecWorkspace');
  document.body.classList.toggle('gm-geomec-view',v==='geomec');
  if(geomec){geomec.hidden=v!=='geomec';geomec.style.display=v==='geomec'?'flex':'none';}
  const cava2=document.getElementById('cava2Workspace');
  if(cava2)cava2.classList.toggle('on',cava2Visible);
  const visibilidadeRestaurada=false;
  // a lista de camadas permanece disponível em todas as abas
  const hasSide=!!SIDE_OF[v];
  document.getElementById('sideMain').style.display=hasSide?'none':'block';
  [...new Set(Object.values(SIDE_OF))].forEach(id=>{
    const el=document.getElementById(id); if(el) el.style.display=(SIDE_OF[v]===id)?'block':'none';
  });
  syncSideSecs(v);
  // Sincroniza a categoria ativa com a view somente quando não existe um
  // comando da ribbon em andamento. Um comando deve manter a aba de onde foi
  // disparado, mesmo que internamente precise trocar a view de trabalho.
  try{ if(typeof CATS!=='undefined'){
    if(RIB_COMMAND_CAT && CATS.some(c=>c.id===RIB_COMMAND_CAT)){
      RIB_CAT_ATUAL=RIB_COMMAND_CAT;
    }else{
      const cur=CATS.find(c=>c.id===RIB_CAT_ATUAL);
      if(v==='mina') RIB_CAT_ATUAL='mineracao';
      /* Várias categorias podem compartilhar a mesma área de trabalho. A
         categoria escolhida deve permanecer ativa sempre que sua view já é
         a solicitada; a exceção antiga só conhecia Topografia e Geotecnia e
         fazia Barragens exibir todos os comandos de Topografia. */
      else if(!cur || cur.view!==v){
        /* An explicit Blasting category opens its dock; generic 3D entry
           must not select it merely because it shares the native view. */
        const nova=CATS.find(c=>c.view===v&&c.id!=='blasting'); if(nova) RIB_CAT_ATUAL=nova.id;
      }
    }
  } }catch(e){}
  try{ if(typeof ribbonBuild==='function') ribbonBuild(); }catch(e){}
  // no modo AutoCAD, as categorias substituem a barra de abas antiga
  try{ const tb=document.getElementById('tabBar'); if(tb) tb.style.display=acadOn()?'none':''; }catch(e){}
  try{ layoutDockSync(v); }catch(e){}
  if(v==='layout'){
    /* Se a última subvista foi Proposta, restaura o painel ao voltar para
       Figura/A4/A3. Antes o display:none permanecia preso no elemento. */
    try{ if(typeof syncLoBtns==='function')syncLoBtns(); }catch(e){}
    if(typeof layoutFrozenApply==='function')layoutFrozenApply();
    buildLayout();
  } else if(v!=='v3d'&&v!=='mina'&&v!=='cub'&&!cava2Visible){
    requestAnimationFrame(()=>{
      map.invalidateSize({pan:false});
      if(vistaAnterior==='layout'){
        mapa2DReanexaVetores();
        requestAnimationFrame(mapa2DReanexaVetores);
      }
    });
  }
  if(visibilidadeRestaurada){try{refreshUI();}catch(e){}}
  if(v==='perfis'){ try{ refreshProfPanel(); }catch(e){ console.warn('refreshProfPanel',e); } try{ refreshBishopPanel(); }catch(e){} }
  if(v==='geo'){ refreshTinPanel(); refreshGtPanel(); refreshOverlayPanel(); refreshMosaicPanel(); refreshVecOpsPanel();
    if(typeof refreshPilhaPanel==='function') refreshPilhaPanel(); }
  if(v==='v3d'){
    const candidatos=v3Candidatos(),botao=document.getElementById('btnV3Geologia');
    if(botao)botao.style.display=candidatos.length?'':'none';
    if(!V3.focoGeologicoPendente&&!sondagemParaEnquadrar.has(activeLayer())&&(vistaAnterior!==v||!V3.focoGeologicoAnterior)){
      const raster=!activeLayer()&&V3.subsolo!==true?v3RasterSelecionado():null;
      const alvo=raster&&treeNodeShown({o:raster})&&v3RasterOpacity(raster)>0?raster:candidatos.find(v3AlvoLigado);
      if(alvo){
        V3.focoGeologicoPendente=alvo;
        V3.forcarFoco=alvo!==raster&&V3.focoGeologicoAnterior!==alvo&&!window.GeoMineProjectScreen?.cameraForBuild();
      }
    }
    refresh3DPanel();
    v3AbaSync('v3d');
    requestAnimationFrame(()=>{ v3Resize(); setTimeout(v3Resize,120); });
    /* nativamente 3D: monta a cena com o que está ligado, sem comando manual */
    if(typeof mina3DAuto==='function') mina3DAuto(false);
  }
  /* as antigas áreas Mina e Cubagem foram absorvidas por 'v3d' acima; o
     painel de cubagem continua existindo e é atualizado junto */
  if(v==='v3d'&&typeof refreshCubPanel==='function'){ try{refreshCubPanel();}catch(e){} }
  if(cava2Visible){requestAnimationFrame(()=>{try{window.CCMGISCava2&&window.CCMGISCava2.open();}catch(e){console.warn('Cava 2',e);}});}
  if(v==='geo'){ refreshCotPanel(); refreshEstPanel(); refreshTinClip(); }
  if(v==='hidro' && typeof hTopoRefresh==='function') hTopoRefresh();
  if(v==='sections')window.GeoMineGeology?.showSectionWorkspace?.(true);
  if(v==='geomec'){try{window.GeoMineGeomec?.mostrou();}catch(e){console.warn('GEOMEC',e);}}
  if(hasSide && !(typeof acadOn==='function' && acadOn()) &&
     window.matchMedia('(max-width:720px)').matches)
    document.getElementById('side').classList.add('open');
  requestAnimationFrame(()=>{ try{ cmdAncora(); }catch(e){} });
}
document.querySelectorAll('#tabBar .tbtn').forEach(b=>{
  b.addEventListener('click',()=>{ if(!b._dragged) switchView(b.dataset.view); b._dragged=false; });
});
/* seletor de vista no canto do mapa (2D / 3D / Layout) */
(function(){
  const vs=document.getElementById('viewSwitch'); if(!vs) return;
  vs.querySelectorAll('button').forEach(b=>{
    b.addEventListener('click',()=>switchView(b.dataset.vw));
  });
})();
/* mantém o seletor destacando a vista atual — inclusive quando a troca vem da ribbon */
(function(){
  const _sv=switchView;
  switchView=function(v){
    _sv(v);
    const a3=document.getElementById('a3ViewTabs');
    if(a3){
      /* A aba 2D é a planta consolidada. O editor de cava continua sendo
         bidimensional, mas é aberto pela faixa Mineração e usa as mesmas
         camadas globais; clicar em 2D sempre volta ao conjunto completo. */
      const grupo3=(v==='v3d'||v==='mina'||v==='cub')?'v3d':
        (v==='layout'?'layout':(v==='cava2'?'cava2':(v==='licenses'?'licenses':(v==='geomec'||v==='escada'||v==='sections'?v:'map'))));
      a3.querySelectorAll('[data-view]').forEach(b=>{
        const ativa=b.dataset.view===grupo3;b.classList.toggle('on',ativa);
        if(ativa)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
      });
    }
    const vs=document.getElementById('viewSwitch');
    if(vs){
      // No Layout, a barra própria já ocupa o topo. Ocultar este seletor evita
      // que 2D / 3D / Layout fique por cima dos comandos da prancha.
      vs.style.display = (v==='layout'||v==='cava2'||v==='licenses'||v==='geomec'||v==='escada'||v==='sections') ? 'none' : 'flex';
      // 2D reúne todas as vistas que mostram o mapa; 3D cobre v3d e cubagem
      const grupo = (v==='v3d'||v==='mina'||v==='cub') ? 'v3d' : (v==='layout' ? 'layout' : 'map');
      vs.querySelectorAll('button').forEach(b=>b.classList.toggle('on', b.dataset.vw===grupo));
    }
  };
})();

/* Shell CCMGIS 3.0: abas de trabalho, busca global e utilidades do cabeçalho. */
(function initAlagis3Shell(){
  document.body.classList.add('alagis3','acad');
  const tabs=document.getElementById('a3ViewTabs');
  if(tabs) tabs.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>{
    const v=b.dataset.view;
    if(v==='v3d') RIB_CAT_ATUAL='visualizacao';
    if(v==='mina'||v==='cava2') RIB_CAT_ATUAL='mineracao';
    if(v==='licenses') RIB_CAT_ATUAL='ambiente';
    switchView(v);
  }));
  const plus=document.getElementById('a3ViewPlus');
  if(plus) plus.onclick=()=>ribMiniMenu(plus,'Áreas de trabalho',[
    {nome:'2D — todas as cavas e camadas',run:()=>switchView('map')},
    {nome:'Editor de Cava/DCE',run:()=>{RIB_CAT_ATUAL='mineracao';switchView('cava2')}},
    {nome:'Visão 3D',run:()=>{RIB_CAT_ATUAL='visualizacao';switchView('v3d')}},
    {nome:'Mina 3D',run:()=>{RIB_CAT_ATUAL='mineracao';switchView('mina')}},
    {nome:'Layout',run:()=>switchView('layout')},
    {sep:1},{nome:'Hidrologia',run:()=>{RIB_CAT_ATUAL='hidrologia';switchView('hidro')}},
    {nome:'Topografia / Perfil',run:()=>{RIB_CAT_ATUAL='topografia';switchView('perfis')}},
    {nome:'Mineração (Mapa 2D)',run:()=>{RIB_CAT_ATUAL='mineracao';switchView('map')}},
  ]);
  document.querySelectorAll('#a3MapNav [data-a3nav]').forEach(b=>b.addEventListener('click',()=>{
    const a=b.dataset.a3nav;
    if(a==='home'||a==='center'){try{fitAll()}catch(e){}}
    else if(a==='base') actClick('btnBaseToggle');
    else if(a==='full'){
      const el=document.getElementById('main');
      if(document.fullscreenElement) document.exitFullscreen&&document.exitFullscreen();
      else el&&el.requestFullscreen&&el.requestFullscreen();
    }else if(a==='settings'){RIB_CAT_ATUAL='janela';switchView('map')}
  }));
  const statusFull=document.querySelector('[data-a3status="full"]');
  if(statusFull) statusFull.onclick=()=>{
    const el=document.getElementById('main');
    if(document.fullscreenElement) document.exitFullscreen&&document.exitFullscreen();
    else el&&el.requestFullscreen&&el.requestFullscreen();
  };
  const layerTools=[...document.querySelectorAll('.a3-layer-tool')];
  if(layerTools[0]) layerTools[0].onclick=()=>{
    const list=document.getElementById('layerList'),search=document.getElementById('layerSearch');
    const hide=list&&list.style.display!=='none';
    if(list) list.style.display=hide?'none':'';
    if(search&&search.parentElement) search.parentElement.style.display=hide?'none':'';
    layerTools[0].textContent=hide?'›':'⌄';
  };
  layerTools.slice(1).forEach(b=>b.onclick=()=>{
    const search=document.getElementById('layerSearch');
    if(search){search.focus();search.select()}
  });

  const q=document.getElementById('a3CommandSearch');
  const out=document.getElementById('a3SearchResults');
  let rows=[];
  function positionResults(){
    if(!q||!out) return; const r=q.getBoundingClientRect();
    out.style.left=Math.max(8,Math.min(innerWidth-out.offsetWidth-8,r.left))+'px';
    out.style.top=(r.bottom+5)+'px';
  }
  function allCommands(){
    const a=[], vistos=new Set(), norm=x=>String(x||'').toLocaleLowerCase('pt-BR')
      .normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    CATS.forEach(c=>(c.grupos||[]).forEach(g=>(g.it||[]).forEach(cmd=>{
      /* Atalhos contextuais continuam em suas abas, mas a busca global mostra
         uma única ocorrência do mesmo ícone/comando. */
      const chave=cmd.commandId||norm(cmd.ic)+'\u0000'+norm(cmd.nome);
      if(vistos.has(chave))return;
      vistos.add(chave);a.push({cat:c,grp:g,cmd});
    })));
    if(window.GeoMineProjectUpdates && window.GeoMineCloudProvider?.projectUpdateHead)
      a.push({cat:{nome:'Início'},grp:{label:'Projeto'},cmd:{nome:'Carregar atualização do projeto'},run:()=>window.GeoMineProjectUpdates.check({manual:true})});
    if(window.GeoMineDriveSave?.available())
      a.push({cat:{nome:'Início'},grp:{label:'Projeto'},cmd:{nome:'Baixar cópia do projeto'},run:()=>saveProject(true,{copiaLocal:true})});
    const session=window.GeoMineProjectTabSession;
    if(session && window.GeoMineCloudProvider?.drivePickerConfig?.key){
      const cat={nome:'Início'},grp={label:'Projeto'};
      a.push({cat,grp,cmd:{nome:'Abrir do Google Drive'},run:session.openDrive});
      if(window.GeoMineDriveProject?.isSource(session.state().record?.source)){
        a.push({cat,grp,cmd:{nome:'Atualizar do Google Drive'},run:()=>session.reopen()});
      }
    }
    return a;
  }
  function closeSearch(){if(out){out.classList.remove('on');out.innerHTML=''}rows=[]}
  function renderSearch(){
    if(!q||!out)return;
    const s=(q.value||'').trim().toLocaleLowerCase('pt-BR');
    if(!s){closeSearch();return}
    const norm=x=>(x||'').toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    const ns=norm(s);
    rows=allCommands().filter(x=>norm(x.cmd.nome+' '+(x.cmd.aliases||[]).join(' ')+' '+x.cat.nome+' '+x.grp.label).includes(ns)).slice(0,18);
    out.innerHTML=rows.length?rows.map((x,i)=>
      `<div class="a3-search-row${i===0?' sel':''}" data-i="${i}"><span>${esc(x.cmd.nome)}</span><small>${esc(x.cat.nome)} · ${esc(x.grp.label||'')}</small></div>`
    ).join(''):'<div class="hint" style="padding:12px">Nenhum comando encontrado.</div>';
    out.classList.add('on');positionResults();
    out.querySelectorAll('.a3-search-row').forEach(el=>el.onclick=()=>execute(+el.dataset.i));
  }
  function execute(i){
    const x=rows[i];if(!x)return;
    q.blur(); // Fecha o teclado do tablet antes de executar o comando escolhido.
    if(x.run){
      closeSearch();q.value='';x.run();return;
    }
    closeSearch();q.value='';ribExecutarDoCatalogo(x.cat,x.cmd);
  }
  if(q){
    q.addEventListener('input',renderSearch);
    q.addEventListener('focus',renderSearch);
    q.addEventListener('keydown',e=>{
      if(e.key==='Escape'){closeSearch();q.blur()}
      if(e.key==='Enter'){e.preventDefault();execute(0)}
    });
  }
  document.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='q'){e.preventDefault();q&&q.focus()}
  });
  document.addEventListener('pointerdown',e=>{
    if(out&&!out.contains(e.target)&&e.target!==q){closeSearch();if(document.activeElement===q)q.blur();}
  });
  // Um toque no mapa ou numa ferramenta encerra a digitação. Campos continuam
  // editáveis por toque; nenhum evento de desenho ou gesto é cancelado aqui.
  document.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch'&&e.pointerType!=='pen')return;
    const active=document.activeElement,editor='input,textarea,select,[contenteditable]:not([contenteditable="false"])';
    if(!active?.matches?.(editor)||e.target?.closest?.(editor+',label'))return;
    active.blur();
  },true);
  addEventListener('resize',positionResults);

  const theme=document.getElementById('a3Theme');
  if(theme) theme.onclick=()=>{
    const sel=document.getElementById('uiTheme');
    if(sel){sel.value=document.body.classList.contains('light')?'dark':'light';
      sel.dispatchEvent(new Event('change',{bubbles:true}));}
    else document.body.classList.toggle('light');
  };
  const help=document.getElementById('a3Help');
  if(help) help.onclick=()=>{RIB_CAT_ATUAL='ajuda';switchView('map')};
  const note=document.getElementById('a3Notify');
  if(note) note.onclick=()=>toast(GEOMINE_NOME+' pronto para o trabalho de campo');
  const user=document.getElementById('a3User');
  if(user) user.onclick=()=>{RIB_CAT_ATUAL='janela';switchView('map')};
  requestAnimationFrame(()=>{
    // A primeira pintura pode chegar depois que o usuário abriu uma ferramenta.
    if(RIB.sec||(S._view&&S._view!=='map'))return;
    try{ribbonBuild();switchView('map');}catch(e){console.warn(GEOMINE_NOME,e);}
  });
})();

/* ---------- abas rearranjáveis (arrastar com o mouse) ---------- */
(function enableTabDrag(){
  const bar=document.getElementById('tabBar');
  let src=null;
  bar.querySelectorAll('.tbtn').forEach(b=>{
    b.addEventListener('dragstart',e=>{
      src=b; b._dragged=true; b.classList.add('dragging');
      e.dataTransfer.effectAllowed='move';
      try{ e.dataTransfer.setData('text/plain', b.dataset.view); }catch(_){}
    });
    b.addEventListener('dragend',()=>{
      b.classList.remove('dragging');
      bar.querySelectorAll('.tbtn').forEach(t=>t.classList.remove('dropzone'));
      saveTabOrder();
      setTimeout(()=>{ b._dragged=false; },0);
    });
    b.addEventListener('dragover',e=>{
      e.preventDefault(); e.dataTransfer.dropEffect='move';
      if(!src || src===b) return;
      b.classList.add('dropzone');
      const r=b.getBoundingClientRect();
      const after=(e.clientX - r.left) > r.width/2;
      bar.insertBefore(src, after? b.nextSibling : b);
    });
    b.addEventListener('dragleave',()=>b.classList.remove('dropzone'));
    b.addEventListener('drop',e=>{ e.preventDefault(); b.classList.remove('dropzone'); });
  });
  restoreTabOrder();
})();
function saveTabOrder(){
  try{
    const ord=[...document.querySelectorAll('#tabBar .tbtn')].map(b=>b.dataset.view);
    localStorage.setItem('ccm_tab_order', JSON.stringify(ord));
  }catch(_){}   // file:// sem localStorage — a ordem vale só na sessão
}
function restoreTabOrder(){
  try{
    const ord=JSON.parse(localStorage.getItem('ccm_tab_order')||'null');
    if(!Array.isArray(ord)) return;
    const bar=document.getElementById('tabBar');
    ord.forEach(v=>{ const b=bar.querySelector(`[data-view="${v}"]`); if(b) bar.appendChild(b); });
  }catch(_){}
}
/* ============================================================================
   TEMA / FUNDO DA ÁREA DE TRABALHO (rodapé) — tema claro p/ prints
   ========================================================================== */
const BG_DEF={dark:'#0a0e14', light:'#ffffff'};
function applyTheme(theme, bg){
  document.body.classList.toggle('light', theme==='light');
  // fundo do mapa: se não vier explícito, usa o padrão do tema
  const cor=bg||BG_DEF[theme]||BG_DEF.dark;
  document.documentElement.style.setProperty('--map-bg', cor);
  const ci=document.getElementById('mapBg'); if(ci) ci.value=cor;
  const ts=document.getElementById('uiTheme'); if(ts) ts.value=theme;
  const at=document.getElementById('a3ThemeToggle');
  if(at){
    const ic=at.querySelector('.a3-theme-icon'), lb=at.querySelector('.a3-theme-label');
    // O texto indica o tema para o qual o botão alternará.
    if(ic) ic.textContent=theme==='light'?'☾':'☀';
    if(lb) lb.textContent=theme==='light'?'Escuro':'Claro';
    at.title=theme==='light'?'Mudar para tema escuro':'Mudar para tema claro';
  }
  try{ localStorage.setItem('ccm_theme', JSON.stringify({theme,bg:cor})); }catch(_){}
  try{window.CCMGISCava2&&window.CCMGISCava2.syncTheme();}catch(e){}
}
(function(){
  const ts=document.getElementById('uiTheme'), ci=document.getElementById('mapBg');
  ts.addEventListener('change',()=>applyTheme(ts.value, BG_DEF[ts.value]));   // troca o tema e o fundo padrão
  ci.addEventListener('input',()=>applyTheme(ts.value, ci.value));            // fundo livre, sem mexer no tema
  const bw=document.getElementById('btnBgWhite');
  const at=document.getElementById('a3ThemeToggle');
  if(at) at.onclick=()=>{
    const claro=document.body.classList.contains('light');
    applyTheme(claro?'dark':'light',claro?BG_DEF.dark:BG_DEF.light);
    toast(claro?'Tema escuro ativado':'Tema claro ativado');
  };
  const syncBW=()=>{ const claro=document.body.classList.contains('light');
    bw.textContent=claro?'⬛ Escuro':'⬜ Print';
    bw.title=claro?'Voltar ao tema escuro (fundo padrão)':'Fundo branco + tema claro (modo print)'; };
  bw.onclick=()=>{
    const claro=document.body.classList.contains('light');
    if(claro){ applyTheme('dark', BG_DEF.dark); toast('Tema escuro restaurado'); }
    else { applyTheme('light','#ffffff'); toast('Modo print: tema claro e fundo branco'); }
    syncBW();
  };
  const _apT=applyTheme; applyTheme=(t,b)=>{ _apT(t,b); syncBW(); };
  let st={theme:'dark',bg:BG_DEF.dark};
  try{ st=JSON.parse(localStorage.getItem('ccm_theme')||'null')||st; }catch(_){}
  applyTheme(st.theme||'dark', st.bg);
})();

/* ===== EPSG clicável na barra de status: mudar CRS do projeto ou da camada ===== */
(function crsBadge(){
  const badge=document.getElementById('roCRS');
  const menu=document.getElementById('crsMenu');
  if(!badge||!menu) return;
  const fechar=()=>menu.classList.remove('on');
  const abrir=()=>{
    const L=(typeof activeLayer==='function')?activeLayer():null;
    document.getElementById('crsProjNow').textContent = (CRS_LABELS[S.workCRS]||S.workCRS);
    const optLay=document.getElementById('crsLay');
    if(L){ optLay.style.display='flex';
      document.getElementById('crsLayNow').textContent = (L.name? L.name+' · ' : '')+(CRS_LABELS[L.crs]||L.crs);
    } else { optLay.style.display='none'; }
    menu.classList.add('on');
  };
  badge.onclick=(e)=>{ e.stopPropagation(); menu.classList.contains('on')?fechar():abrir(); };
  document.addEventListener('click',e=>{ if(!menu.contains(e.target) && e.target!==badge) fechar(); });

  // escolher um CRS num seletor rápido (reusa a lista fillCRSSelect)
  function pedeCRS(titulo, atual, onOk){
    // modal mínimo reaproveitando o padrão .modal-bg
    let m=document.getElementById('crsPickModal');
    if(!m){
      m=document.createElement('div'); m.id='crsPickModal'; m.className='modal-bg';
      m.innerHTML='<div class="modal" style="width:min(460px,94vw)">'+
        '<div class="modal-h"><b id="crsPickTtl">Escolher CRS</b><div style="flex:1"></div>'+
        '<button class="tbtn" id="crsPickX">✕</button></div>'+
        '<div class="modal-b"><label class="field">Sistema de coordenadas</label>'+
        '<select id="crsPickSel"></select>'+
        '<button class="tbtn" id="crsPickOk" style="width:100%;justify-content:center;margin-top:12px;'+
        'background:var(--amber);color:#1a1206;font-weight:600">Aplicar</button></div></div>';
      document.body.appendChild(m);
    }
    document.getElementById('crsPickTtl').textContent=titulo;
    const sel=document.getElementById('crsPickSel');
    fillCRSSelect(sel, atual);
    m.classList.add('on');
    document.getElementById('crsPickX').onclick=()=>m.classList.remove('on');
    document.getElementById('crsPickOk').onclick=()=>{ m.classList.remove('on'); onOk(sel.value); };
  }

  document.getElementById('crsProj').onclick=()=>{
    fechar();
    pedeCRS('CRS do projeto', S.workCRS, (code)=>{
      const sel=document.getElementById('workCRS');
      if(sel){ sel.value=code; sel.dispatchEvent(new Event('change')); }
      else { S.workCRS=code; }
    });
  };
  document.getElementById('crsLay').onclick=()=>{
    fechar();
    const L=(typeof activeLayer==='function')?activeLayer():null;
    if(!L){ toast('Nenhuma camada ativa'); return; }
    pedeCRS('CRS da camada "'+(L.name||'—')+'"', L.crs, (code)=>{
      L.crs=code; drawLayer(L); if(typeof fitLayer==='function') fitLayer(L); refreshUI();
      toast('CRS da camada: '+(CRS_LABELS[code]||code));
    });
  };
})();

document.getElementById('btnRedraw').onclick=loApplyAll;
function loApplyAll(){
  // Compatibilidade com os controles de escala, elementos e enquadramento.
  // Redesenhar nunca substitui uma convenção congelada.
  return buildLayout();
}
document.getElementById('btnLoRedraw').onclick=loApplyAll;
document.getElementById('btnRedrawTop').onclick=loApplyAll;
document.getElementById('btnLoCenterReset2').onclick=()=>{
  S.loCenter=null; S._loPick=false; syncLoBtns();
  document.getElementById('sheetWrap').style.cursor='';
  loApplyAll(); toast('Centro automático restaurado');
};

/* Preset: figura para colar no corpo do texto (A4, largura útil 160 mm, sem margens) */
document.getElementById('btnFigTxt').onclick=()=>{
  const sv=(id,v)=>{const e=document.getElementById(id); if(e) e.value=v;};
  const sc=(id,v)=>{const e=document.getElementById(id); if(e) e.checked=v;};
  figureEnter();
  sv('loPaper','auto'); sv('loMar',0); sv('loPad',4);
  sc('loFitW',true); sc('loScaleAuto',true); sv('loFigW',160); sv('loFigWr',160); sv('loFigH',0); sv('loFigHr',0);
  sc('loCoords',true); sc('loCoordTop',true); sc('loCoordBottom',false);
  sc('loCoordLeft',true); sc('loCoordRight',true);
  sc('loCart',true); sc('loLegend',true);
  ['loLegFS','loBarFS','loBarSc','loSym','loMapSym','loDash','loDashGap','loTxt','loFigW','loFigH'].forEach(id=>{const e=document.getElementById(id); if(e) e.dispatchEvent(new Event('input'));});
  buildLayout();
  toast('Figura 160 mm, sem margens — use Exportar');
};

/* ---- controles de figura: margem, papel automático, fonte/símbolos da legenda ---- */
(function(){
  let t=null;
  // Restauração dos controles também dispara input: atualizar seus valores
  // não autoriza montar uma prancha oculta nem pedir TIFFs no mapa 2D.
  const redraw=()=>{ clearTimeout(t); t=setTimeout(()=>{if(S._view==='layout')buildLayout();},180); };
  const nf=v=>Number(v).toFixed(1).replace('.',',')+'×';
  const bindSlider=(id,outId,format=nf)=>{
    const el=document.getElementById(id), out=document.getElementById(outId);
    if(!el) return;
    const sync=()=>{ if(out) out.textContent=format(el.value); };
    sync();
    el.addEventListener('input',()=>{ sync(); redraw(); });
  };
  bindSlider('loLegSc','loLegScv');
  bindSlider('loLegFS','loLegFSv');
  {
    const el=document.getElementById('loCoordFS'),out=document.getElementById('loCoordFSv');
    /* Enquanto a barra anda, só o texto da quadrícula é trocado (rápido, sem
       reler imagens). A faixa das coordenadas acompanha o texto: quando o
       tamanho pedido pede outra faixa, a folha é refeita UMA vez, pouco depois
       de a barra parar. */
    let faixaTimer=0;
    if(el)el.addEventListener('input',()=>{
      if(out)out.textContent=layoutCoordFontLabel(el.value);
      if(S._view!=='layout')return;
      if(!layoutUpdateGridFont()){redraw();return;}
      const g=S._loGridGeometry,precisa=g&&g.showCoords&&!g.isGeo?layoutCoordBand(el.value):0;
      clearTimeout(faixaTimer);
      if(g&&Math.abs((g.coordBand||0)-precisa)>0.15){
        // o texto ainda está limitado pela faixa antiga: o aviso certo é o do ajuste que vem a seguir
        const status=document.getElementById('loBaseStatus');if(status)status.textContent='Ajustando a faixa das coordenadas ao texto…';
        faixaTimer=setTimeout(()=>{if(S._view==='layout')buildLayout();},450);
      }
    });
  }
  bindSlider('loBarFS','loBarFSv');
  bindSlider('loBarSc','loBarScv');
  bindSlider('loSym','loSymv');
  bindSlider('loLegRowSpacing','loLegRowSpacingv');
  /* valor físico em milímetros, sem o sufixo de multiplicador */
  {
    const el=document.getElementById('loLegColGap'),out=document.getElementById('loLegColGapv');
    if(el){
      const sync=()=>{if(out)out.textContent=(+el.value).toFixed(1).replace(/\.0$/,'').replace('.',',')+' mm';};
      sync();el.addEventListener('input',()=>{sync();redraw();});
    }
  }
  bindSlider('loMapSym','loMapSymv');
  bindSlider('loDash','loDashv');
  bindSlider('loDashGap','loDashGapv');
  bindSlider('loTxt','loTxtv');
  bindSlider('loCartFS','loCartFSv');
  bindSlider('loTitFS','loTitFSv');
  // largura e altura: barra e campo numérico espelhados (altura 0 = automática)
  const mirror=(numId,rngId,tagId,fmt)=>{
    const n=document.getElementById(numId), r=document.getElementById(rngId), t=document.getElementById(tagId);
    if(!n||!r) return;
    const sync=v=>{ if(t) t.textContent=fmt(+v); };
    const useDimensions=e=>{
      // Fixed paper presets ignore figure dimensions. A direct edit (or the
      // compact panel's forwarded input) requests a custom-sized figure.
      // Non-bubbling restore events only synchronize the saved controls.
      if(S.loMode==='fig'&&(e.isTrusted||e.bubbles)){
        const paper=document.getElementById('loPaper');if(paper)paper.value='auto';
      }
    };
    sync(n.value); r.value=n.value;
    r.addEventListener('input',e=>{ useDimensions(e); n.value=r.value; sync(r.value); redraw(); });
    n.addEventListener('input',e=>{ useDimensions(e); r.value=n.value; sync(n.value); redraw(); });
  };
  mirror('loFigW','loFigWr','loFigWv', v=>v+' mm');
  mirror('loFigH','loFigHr','loFigHv', v=>v>0? v+' mm' : 'auto');
  ['loPaper','loMar','loPad','loCoords','loCoordTop','loCoordBottom','loCoordLeft','loCoordRight',
    'loCart','loLegOut','loLegPos','loLegend','loGroupNumbers','loSat']
    .forEach(id=>{ const el=document.getElementById(id); if(el) el.addEventListener('change',redraw); });
  /* O controle geral não apaga as escolhas por lado: apenas as suspende. Ao
     religá-lo, a combinação anterior volta exatamente como estava. */
  const coordMaster=document.getElementById('loCoords');
  const coordSides=['loCoordTop','loCoordBottom','loCoordLeft','loCoordRight']
    .map(id=>document.getElementById(id)).filter(Boolean);
  const syncCoordSides=()=>coordSides.forEach(el=>{
    el.disabled=coordMaster?!coordMaster.checked:false;
    const lab=el.closest('label'); if(lab) lab.style.opacity=el.disabled?'.45':'1';
  });
  window.loCoordUISync=syncCoordSides;
  if(coordMaster) coordMaster.addEventListener('change',syncCoordSides);
  syncCoordSides();
  const seloPaper=document.getElementById('loSeloPaper');
  const syncPranchaInfo=()=>{
    if(!seloPaper) return;
    const nomes={a4p:'A4 retrato · 210 × 297 mm',a4l:'A4 paisagem · 297 × 210 mm',
      a3p:'A3 retrato · 297 × 420 mm',a3l:'A3 paisagem · 420 × 297 mm'};
    const info=document.getElementById('loPranchaInfo');
    if(info) info.textContent='Prancha '+(nomes[seloPaper.value]||seloPaper.value.toUpperCase())+' · selo:';
  };
  if(seloPaper) seloPaper.addEventListener('change',()=>{
    syncPranchaInfo();
    if(S.loMode==='a4'){ syncLoBtns(); redraw(); }
  });
  syncPranchaInfo();

  /* Escala e grade não tinham listener nenhum: só redesenhavam ao clicar em
     "Renderizar". E, com "Ajustar pela largura" ligado, a escala digitada era
     sobrescrita pela calculada — parecia que o campo não fazia nada. */
  const fitEl  = document.getElementById('loFitW');
  const scAuto = document.getElementById('loScaleAuto');
  const grAuto = document.getElementById('loGridAuto');
  const scEl   = document.getElementById('loScale');
  const wEl    = document.getElementById('loFigW');
  const wrEl   = document.getElementById('loFigWr');
  const drvEl  = document.getElementById('loDrive');

  function syncDrive(){
    const fit = !!((fitEl&&fitEl.checked)||(scAuto&&scAuto.checked));
    // quem manda fica ativo; o derivado fica esmaecido (mas continua legível)
    if(scEl){ scEl.readOnly = !!fit; scEl.style.opacity = fit? .55 : 1;
              scEl.title = fit? 'Calculada a partir da largura (arredondada para valor cheio)' : 'Escala do desenho'; }
    if(drvEl) drvEl.innerHTML = fit
      ? 'Escala <b>calculada</b> para o dado caber na largura. Digite uma escala para assumir o controle do zoom.'
      : 'Largura <b>fixa</b>; a escala controla o <b>zoom</b> — quanto terreno (e quanto detalhe) cabe nela.';
  }
  if(fitEl) fitEl.addEventListener('change',()=>{ if(scAuto)scAuto.checked=fitEl.checked;syncDrive(); redraw(); });
  if(scAuto)scAuto.addEventListener('change',()=>{if(fitEl)fitEl.checked=scAuto.checked;syncDrive();redraw();});
  if(grAuto)grAuto.addEventListener('change',redraw);

  if(scEl) scEl.addEventListener('input',()=>{
    // digitar uma escala é um pedido explícito: desliga o "ajustar pela largura"
    const mudou=!!((fitEl&&fitEl.checked)||(scAuto&&scAuto.checked));
    if(fitEl)fitEl.checked=false;
    if(scAuto)scAuto.checked=false;
    if(mudou){ syncDrive();
      toast('Escala manual — “Ajustar pela largura” desligado'); }
    if(typeof escalaPassoPara==='function') scEl.step=escalaPassoPara(scEl.value);
    redraw();
  });
  if(scEl) scEl.addEventListener('change',()=>{
    const n=Math.max(100,Math.min(100000000,+scEl.value||5000));
    scEl.value=Math.round(n);
    if(typeof escalaPassoPara==='function') scEl.step=escalaPassoPara(scEl.value);
    redraw();
  });
  if(scEl && typeof escalaPassoPara==='function') scEl.step=escalaPassoPara(scEl.value);
  const gEl=document.getElementById('loGrid');
  if(gEl) gEl.addEventListener('input',()=>{
    if(grAuto)grAuto.checked=false;redraw();
  });
  if(gEl) gEl.addEventListener('change',()=>{
    const n=Math.max(0,Math.min(1000000,+gEl.value||0));
    gEl.value=n>0?gradeDegrau(n):0;
    redraw();
  });
  ['loTitle','loSub'].forEach(id=>{ const e=document.getElementById(id); if(e) e.addEventListener('input',redraw); });

  syncDrive();
})();
