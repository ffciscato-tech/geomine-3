/* Nome e versão que a pessoa vê (aba do navegador, avisos, memorial). A tela de
   login e o <title> repetem o número. O campo "app" dos projetos é outra coisa. */
window.GEOMINE_NOME='GeoMine 2.0';
/* O Safari pode manter document.fonts.ready pendente para sempre quando uma
   fonte falha ao carregar; esperar sem limite travava o Salvar e as imagens
   dos perfis. Aguarda as fontes no máximo `ms` milissegundos. */
function fontesProntas(ms=2000){
  const pronto=document.fonts?.ready;
  if(!pronto)return Promise.resolve();
  return Promise.race([pronto.catch(()=>{}),new Promise(r=>setTimeout(r,ms))]);
}
/* Presentation only: classification keys, attributes and calculations retain
   their original precision. One setting per vector layer, two decimals by default. */
(function(){
 'use strict';
 const DEFAULT=2,MAX=8,formats=new Map();
 const number=v=>{
  if(typeof v==='number')return Number.isFinite(v)?v:null;
  if(typeof v!=='string'||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i.test(v.trim()))return null;
  const n=Number(v);return Number.isFinite(n)?n:null;
 };
 const valid=d=>d!==''&&d!=null&&Number.isInteger(Number(d))&&Number(d)>=0&&Number(d)<=MAX;
 const decimals=L=>valid(L?.sym?.decimals)?Number(L.sym.decimals):DEFAULT;
 function configuredLabelDecimals(L){
  if(valid(L?.lbl?.dec))return Number(L.lbl.dec);
  return valid(L?.sym?.decimals)?Number(L.sym.decimals):null;
 }
 function format(value,d=DEFAULT){
  const n=number(value);if(n===null)return value==null?'':String(value);
  d=valid(d)?Number(d):DEFAULT;
  if(!formats.has(d))formats.set(d,new Intl.NumberFormat('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d}));
  // Round-off must not print a misleading negative zero.
  return formats.get(d).format(Math.abs(n)<.5*10**(-d)?0:n);
 }
 function numericField(L,name,value){
  if(number(value)===null)return false;
  // Identifiers remain identifiers, even when their DBF storage is numeric.
  if(/^(?:\$?ID|FID|OBJECTID|OID|COD_IMOVEL)$/i.test(name||''))return false;
  const f=(L?.fields||[]).find(f=>f&&typeof f==='object'&&f.name===name);
  if(f?.type)return /^(?:N|F|I|B|O|INTEGER|REAL|DOUBLE|FLOAT|NUMBER|NUMERIC)$/i.test(f.type);
  return typeof value==='number'||typeof value==='string'&&/[.e]/i.test(value);
 }
 const field=(L,name,value)=>numericField(L,name,value)?format(value,decimals(L)):value==null?'':String(value);
 function category(L,c,mode=L?.sym?.mode){
  if(L?._geology?.kind==='block-model' && c.label!=null && String(c.label).trim())return String(c.label);
  return mode==='grad'?format(c.min,decimals(L))+' – '+format(c.max,decimals(L)):field(L,L?.sym?.field,c.value);
 }
 const raster=(R,c)=>c.label||(c.value!=null?format(c.value):format(c.min)+' – '+format(c.max));
 window.GeoMineNumberFormat={DEFAULT,MAX,number,decimals,configuredLabelDecimals,format,numericField,field,category,raster};
})();
/* Sliders reuse the existing numeric controls and their style handlers.
   No style is changed while a panel is opened or rebuilt. */
(function(){
  'use strict';
  /* Barras da hachura (21/11/2026): espaçamento, espessura do traço e direção.
     Usam os limites do próprio campo e mostram a unidade ao lado do número. */
  const HATCH_BARS=[
    ['.ce-hatch-scale,[data-hatch-scale]','×','Espaçamento da hachura'],
    ['.ce-hatch-weight,[data-hatch-weight]','×','Espessura do traço da hachura'],
    ['.ce-hatch-angle,[data-hatch-angle]','°','Direção da hachura em graus']];
  const hatchBar=input=>HATCH_BARS.find(([selector])=>input.matches(selector))||null;
  const format=(v,percent,unit)=>percent?Math.round(v*100)+'%':Number(v).toLocaleString('pt-BR',{maximumFractionDigits:unit?2:1})+(unit==='°'?'°':unit?' '+unit:' px');
  function enhance(root){
    root.querySelectorAll('.ce-weight,.ce-fill,[data-weight],[data-fill],'+HATCH_BARS.map(b=>b[0]).join(',')).forEach(input=>{
      if(input.type!=='number')return;
      if(input._gmSlider){input._gmSlider();return;}
      const bar=hatchBar(input),percent=!bar&&input.matches('.ce-fill,[data-fill]'),scale=input.matches('[data-fill]')?100:1;
      const row=document.createElement('div');row.className='gm-style-slider';
      const slider=document.createElement('input');slider.type='range';slider.min=bar?(input.min||'0'):'0';
      slider.max=bar?(input.max||'100'):percent?String(scale):String(Math.max(20,Number(input.max)||0,Number(input.value)||0));
      slider.step=bar?(input.step||'1'):percent?String(scale/100):'0.1';
      slider.setAttribute('aria-label',bar?bar[2]:percent?'Opacidade do preenchimento':'Espessura da linha');
      const out=document.createElement('output');out.className='gmp-val';
      input.before(row);row.append(slider,input);
      if(percent){input.hidden=true;row.append(out);}
      else{input.setAttribute('aria-label',bar?bar[2]:'Espessura da linha em pixels');input.classList.add('gm-style-number');const unit=document.createElement('span');unit.textContent=bar?bar[1]:'px';unit.className='gm-style-unit';row.append(unit);}
      const sync=()=>{
        const v=Number(input.value);if(!Number.isFinite(v))return;
        if(!percent&&!bar&&v>Number(slider.max))slider.max=String(v);
        slider.value=String(v);slider.disabled=input.disabled;
        const label=format(v/scale,percent,bar&&bar[1]);slider.setAttribute('aria-valuetext',label);
        slider.style.setProperty('--gm-range-fill',Math.max(0,Math.min(100,(v-Number(slider.min))/(Number(slider.max)-Number(slider.min))*100))+'%');
        if(percent)out.value=label;
      };
      input._gmSlider=sync;
      for(const type of ['input','change']){
        slider.addEventListener(type,e=>{e.stopPropagation();input.value=slider.value;sync();input.dispatchEvent(new Event(type,{bubbles:true}));});
        input.addEventListener(type,sync);
      }
      sync();
    });
  }
  function syncRange(input,output,percent=true){
    if(!input)return;
    const v=Number(input.value),min=Number(input.min),max=Number(input.max);
    input.style.setProperty('--gm-range-fill',Math.max(0,Math.min(100,(v-min)/(max-min)*100))+'%');
    const label=format(v,percent);input.setAttribute('aria-valuetext',label);
    if(output)output.textContent=label;
  }
  document.addEventListener('input',e=>{
    const id=e.target.id;
    if(['lpOpacity','rasOp','imModOp'].includes(id))syncRange(e.target,document.getElementById(id==='lpOpacity'?'lpOpacityV':id==='rasOp'?'rasOpV':'imModOpv'));
  },true);
  window.GeoMineStyleSliders={enhance,syncRange};
})();

/* ---------------------------------------------------------------------------
   Rede de segurança: se algo estourar no carregamento, mostra o erro na tela
   (antes a página simplesmente ficava em branco e não dava para diagnosticar).
   --------------------------------------------------------------------------- */
(function(){
  const messages=[];
  let total=0;
  const mostra=(msg)=>{
    messages.push(String(msg).slice(0,8000));if(messages.length>20)messages.shift();total++;
    let b=document.getElementById('__err');
    if(!b){
      b=document.createElement('section');b.id='__err';b.setAttribute('aria-label','Avisos de erro');
      b.style.cssText='position:absolute;top:48px;right:12px;z-index:2500;width:min(480px,calc(100% - 24px));'+
        'box-sizing:border-box;background:#7f1d1d;color:#fff;font:12px/1.5 Signika,sans-serif;'+
        'padding:8px 12px;border:1px solid #dc8b8b;border-radius:8px;box-shadow:0 2px 12px #0005';
      const header=document.createElement('div');header.style.cssText='display:flex;align-items:center;gap:12px';
      const title=document.createElement('strong');title.id='__errTitle';title.setAttribute('role','status');title.style.flex='1';
      const close=document.createElement('button');close.type='button';close.textContent='×';close.title='Fechar aviso';close.setAttribute('aria-label','Fechar aviso de erro');
      close.style.cssText='flex:none;width:28px;min-width:28px;height:28px;padding:0;border:1px solid #ffffff70;border-radius:5px;background:transparent;color:white;font-size:20px;cursor:pointer';
      close.onclick=()=>{b.hidden=true;};header.append(title,close);b.append(header);
      const details=document.createElement('details'),summary=document.createElement('summary'),text=document.createElement('pre');
      summary.textContent='Ver detalhes';summary.style.cursor='pointer';
      text.id='__errText';text.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;max-height:min(180px,25vh);overflow:auto;margin:8px 0 0;font:inherit';
      details.append(summary,text);b.append(details);
      const main=document.getElementById('main');
      if(main)main.append(b);
      else{b.style.position='fixed';b.style.top='auto';b.style.bottom='12px';(document.body||document.documentElement).append(b);}
    }
    b.hidden=false;
    b.querySelector('#__errTitle').textContent=total===1?'Erro no aplicativo':total+' erros no aplicativo';
    b.querySelector('#__errText').textContent=messages.join('\n\n');
  };
  window.addEventListener('error', e=>{
    // "Script error." sem detalhes = exceção em recurso cross-origin (CDN);
    // o stack real fica em e.error quando o erro é do nosso próprio código.
    if(e.error && e.error.stack){
      mostra('ERRO: '+(e.error.message||e.message)+'\n'+e.error.stack.split('\n').slice(0,4).join('\n'));
    } else if(e.message && e.message!=='Script error.'){
      mostra('ERRO: '+e.message+'\n  em '+(e.filename||'?')+':'+(e.lineno||'?')+':'+(e.colno||'?'));
    }
    // "Script error." puro (sem stack) é ruído cross-origin — ignora p/ não poluir
  });
  window.addEventListener('unhandledrejection', e=>{
    const r=e.reason;
    /* Ruído interno do SDK de login: quando a janela do Google falha, ele
       rejeita a mesma operação duas vezes e a segunda vira esta asserção. A
       falha verdadeira já chega a quem pediu a autorização, com mensagem. */
    if(/INTERNAL ASSERTION FAILED: Pending promise was never set/.test(String((r&&r.message)||r))){e.preventDefault();return;}
    mostra('PROMISE REJEITADA: '+((r&&r.message)||r)+(r&&r.stack? '\n'+r.stack.split('\n').slice(0,3).join('\n'):''));
  });
})();

/* Ativos mínimos do Leaflet incorporados no próprio HTML. Sem isto, o arquivo
   distribuído sozinho tentava buscar images/marker-icon.png no computador. */
(function(){
  if(typeof L==='undefined'||!L.Icon||!L.Icon.Default)return;
  const pin='data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20width=%2225%22%20height=%2241%22%20viewBox=%220%200%2025%2041%22%3E%3Cpath%20d=%22M12.5%201C6.15%201%201%206.15%201%2012.5C1%2021%2012.5%2040%2012.5%2040S24%2021%2024%2012.5C24%206.15%2018.85%201%2012.5%201Z%22%20fill=%22%232d7dd2%22%20stroke=%22%23fff%22%20stroke-width=%221.5%22/%3E%3Ccircle%20cx=%2212.5%22%20cy=%2212.5%22%20r=%224.2%22%20fill=%22%23fff%22/%3E%3C/svg%3E';
  L.Icon.Default.imagePath='';
  L.Icon.Default.mergeOptions({iconUrl:pin,iconRetinaUrl:pin,shadowUrl:null});
})();

"use strict";
/* ============================================================================
   CCMGIS — GIS de campo (single-file)
   Núcleo: I/O de shapefile (SHP/SHX/DBF/PRJ), datums BR (proj4),
   edição de feições, tabela de atributos, layout com grade UTM/escala/norte.
   ========================================================================== */

/* ---------- Definições de CRS (datums brasileiros) ---------- */
const CRS_DEFS = {
  'EPSG:4326':  '+proj=longlat +datum=WGS84 +no_defs',
  'EPSG:4674':  '+proj=longlat +ellps=GRS80 +no_defs',                 // SIRGAS 2000 geo
  'EPSG:4618':  '+proj=longlat +ellps=aust_SA +towgs84=-66.87,4.37,-38.52,0,0,0,0 +no_defs', // SAD69 geo
};
// SIRGAS 2000 / UTM S (EPSG 31978..31985 => zonas 18..25)
for(let z=18; z<=25; z++){
  CRS_DEFS['EPSG:'+(31960+z)] = `+proj=utm +zone=${z} +south +ellps=GRS80 +units=m +no_defs`;
}
// Faixa brasileira ao norte do Equador (RR, AP e extremo norte do AM/PA).
// Os códigos SIRGAS 2000 / UTM N seguem EPSG 31954 + fuso (11 a 22) e, nos
// fusos 23 e 24, 6187 + fuso.
const crsSirgasNorte=z=>(z>=23?6187:31954)+z;
for(let z=11; z<=24; z++){
  CRS_DEFS['EPSG:'+crsSirgasNorte(z)] = `+proj=utm +zone=${z} +ellps=GRS80 +units=m +no_defs`;
}
// SAD69 / UTM N (EPSG 29168..29172 => zonas 18..22)
for(let z=18; z<=22; z++){
  CRS_DEFS['EPSG:'+(29150+z)] = `+proj=utm +zone=${z} +ellps=aust_SA +towgs84=-66.87,4.37,-38.52,0,0,0,0 +units=m +no_defs`;
}
// SAD69 / UTM S (EPSG 29188..29195 => zonas 18..25, aprox p/ compat)
for(let z=18; z<=25; z++){
  CRS_DEFS['EPSG:'+(29170+z)] = `+proj=utm +zone=${z} +south +ellps=aust_SA +towgs84=-66.87,4.37,-38.52,0,0,0,0 +units=m +no_defs`;
}
// Córrego Alegre / UTM S (EPSG 22518..22525)
for(let z=18; z<=25; z++){
  CRS_DEFS['EPSG:'+(22500+z)] = `+proj=utm +zone=${z} +south +ellps=intl +towgs84=-206.048,168.279,-3.283,0,0,0,0 +units=m +no_defs`;
}
const CRS_LABELS = {
  'EPSG:4326':'WGS84 (geográfica)',
  'EPSG:4674':'SIRGAS 2000 (geográfica)',
  'EPSG:4618':'SAD69 (geográfica)',
};
for(let z=18; z<=25; z++){
  CRS_LABELS['EPSG:'+(31960+z)] = `SIRGAS 2000 / UTM ${z}S`;
  CRS_LABELS['EPSG:'+(29170+z)] = `SAD69 / UTM ${z}S`;
  CRS_LABELS['EPSG:'+(22500+z)] = `Córrego Alegre / UTM ${z}S`;
}
for(let z=18; z<=22; z++){
  CRS_LABELS['EPSG:'+(31954+z)] = `SIRGAS 2000 / UTM ${z}N`;
}
/* Policônica do IBGE: mapas antigos inteiros do Brasil vêm nela, e lida como
   UTM produz o clássico deslocamento de quilômetros com a forma preservada. */
CRS_LABELS['EPSG:29101']='SAD69 / Policônica (IBGE)';
CRS_DEFS['EPSG:29101']='+proj=poly +lat_0=0 +lon_0=-54 +x_0=5000000 +y_0=10000000 +ellps=aust_SA +towgs84=-66.87,4.37,-38.52,0,0,0,0 +units=m +no_defs';
// A mesma projeção em SIRGAS 2000, das bases atuais do IBGE.
CRS_LABELS['EPSG:5880']='SIRGAS 2000 / Policônica (IBGE)';
CRS_DEFS['EPSG:5880']='+proj=poly +lat_0=0 +lon_0=-54 +x_0=5000000 +y_0=10000000 +ellps=GRS80 +units=m +no_defs';
/* Arquivos reabertos podem trazer o EPSG WGS84/UTM no TIFF, sem um .prj
   importado nesta sessão. Registrar as definições EPSG antes de montar a
   cena; não trocar o CRS da fonte pelo CRS do projeto. Ficam em CRS_DEFS, que
   é a lista consultada ao abrir o projeto e ao exportar: fora dela, a camada
   em WGS84/UTM reabria com o CRS do projeto e mudava de lugar. */
for(let zone=1;zone<=60;zone++){
  CRS_DEFS['EPSG:'+(32600+zone)]=`+proj=utm +zone=${zone} +datum=WGS84 +units=m +no_defs`;
  CRS_DEFS['EPSG:'+(32700+zone)]=`+proj=utm +zone=${zone} +south +datum=WGS84 +units=m +no_defs`;
}
Object.entries(CRS_DEFS).forEach(([k,v])=>proj4.defs(k,v));
proj4.defs('WGS84', CRS_DEFS['EPSG:4326']);
/* CRS lido de um projeto: devolve o próprio código se ele é conhecido (e lhe dá
   nome nas listas — os 120 fusos WGS84 e os do norte menos comuns só entram
   nelas quando são usados) ou null, para quem chama decidir e avisar. */
function crsConhecido(code){
  code=String(code||'');
  if(!CRS_DEFS[code]&&!proj4.defs(code))return null;
  const m=/^EPSG:32([67])(\d\d)$/.exec(code),n=+code.slice(5);
  if(!CRS_LABELS[code]){
    if(m)CRS_LABELS[code]=`WGS84 / UTM ${+m[2]}${m[1]==='7'?'S':'N'}`;
    else if(n>=31965&&n<=31976)CRS_LABELS[code]=`SIRGAS 2000 / UTM ${n-31954}N`;
    else if(n===6210||n===6211)CRS_LABELS[code]=`SIRGAS 2000 / UTM ${n-6187}N`;
    else if(n>=29168&&n<=29172)CRS_LABELS[code]=`SAD69 / UTM ${n-29150}N`;
  }
  return code;
}

/* Projeção de EXIBIÇÃO do Leaflet. O overlay de imagem é sempre um retângulo
   alinhado aos eixos nesta projeção — ele não gira. Como a malha UTM é girada
   em relação ao norte verdadeiro pela CONVERGÊNCIA MERIDIANA, colar o raster
   direto pelos cantos em lat/lon deixa a imagem sem essa rotação, enquanto os
   vetores (projetados ponto a ponto) a carregam. O erro é nulo numa diagonal
   e cresce para os cantos opostos, proporcional ao tamanho do levantamento.  */
proj4.defs('EPSG:3857','+proj=merc +a=6378137 +b=6378137 +lat_ts=0 +lon_0=0 '+
  '+x_0=0 +y_0=0 +k=1 +units=m +nadgrids=@null +no_defs');

/* Um par [lng,lat] só é válido se estiver no domínio geográfico. Coordenadas
   UTM que escapam pelo fallback do toWGS (lat ~8,6 milhões) corrompem o grid
   de tiles do Leaflet — o mapa fica com o mosaico embaralhado até recarregar.
   TODO overlay/fitBounds passa por esta validação antes de tocar no mapa.   */
function wgsOK(p){ return p && isFinite(p[0]) && isFinite(p[1]) &&
  Math.abs(p[1])<=90 && Math.abs(p[0])<=360; }
function wgsBoundsOK(sw,ne){ return wgsOK(sw)&&wgsOK(ne); }
function safeFit(bounds){
  try{
    const b=(bounds&&bounds.isValid)?bounds:L2.latLngBounds(bounds);
    if(!b.isValid()) return false;
    const sw=b.getSouthWest(), ne=b.getNorthEast();
    if(Math.abs(sw.lat)>90||Math.abs(ne.lat)>90||Math.abs(sw.lng)>360||Math.abs(ne.lng)>360){
      toast('⚠ Extensão inválida (fora do domínio geográfico) — confira o CRS/fuso'); return false;
    }
    map.fitBounds(b); return true;
  }catch(e){ return false; }
}
function toWGS(crs, x, y){ if(crs==='EPSG:4326') return [x,y];
  try{return proj4(crs,'EPSG:4326',[x,y]);}
  catch(e){ if(!toWGS._warned){toWGS._warned=1; toast('⚠ Projeção falhou para '+crs+' — coordenadas mantidas'); } return [x,y]; } }
function fromWGS(crs, lng, lat){ if(crs==='EPSG:4326') return [lng,lat]; try{return proj4('EPSG:4326',crs,[lng,lat]);}catch(e){return [lng,lat];} }
function reproj(from,to,x,y){ if(from===to) return [x,y]; try{return proj4(from,to,[x,y]);}catch(e){return [x,y];} }

/* O fuso do .prj é do hemisfério norte? Decide o "false northing" (10.000.000
   no sul, 0 no norte), que é o que as coordenadas seguem, e a letra do fuso.
   Sem nenhum dos dois, vale o sul, como sempre foi. p: texto em maiúsculas. */
function prjFusoNorte(p){
  const letra=(p.match(/(?:ZONE|UTM)[_ ]?\d{1,2}[_ ]?([NS])\b/)||[])[1],
    fn=(p.match(/FALSE[_ ]NORTHING"\s*,\s*([-+\d.E]+)/)||[])[1];
  if(letra==='S'||(fn!=null&&+fn!==0))return false;
  return letra==='N'||fn!=null||/NORTHERN HEMISPHERE/.test(p);
}
/* Reconhecer CRS a partir do texto do .prj (heurística) */
function guessCRSfromPRJ(prj){
  if(!prj) return null;
  const p = prj.toUpperCase();
  const zoneM = p.match(/UTM ZONE (\d{1,2})/)||p.match(/ZONE[_ ](\d{1,2})/)||p.match(/UTM_(\d{1,2})/);
  const zone = zoneM?parseInt(zoneM[1]):null;
  /* SAD69 e WGS84 com os nomes do OGC (SAD69, WGS 84) e os que o QGIS e o
     ArcGIS gravam (SAD_1969, GCS_South_American_1969, WGS_1984). projetado: o
     sistema está em metros; sem fuso UTM ele não é a geográfica do datum. */
  const sad69=/SAD[_ ]?(19)?69|SOUTH[_ ]AMERICAN[_ ](DATUM[_ ])?1969/.test(p),
    wgs84=/WGS[_ ]?(19)?84/.test(p), projetado=/PROJC(S|RS)\s*\[/.test(p),
    // Policônica do Brasil: meridiano central -54
    policonica=/POLYCONIC/.test(p)&&/CENTRAL[_ ]MERIDIAN"\s*,\s*-54(\.0*)?\s*\]/.test(p);
  if(zone&&prjFusoNorte(p)){
    if(/SIRGAS/.test(p))return crsConhecido('EPSG:'+crsSirgasNorte(zone));
    if(sad69)return crsConhecido('EPSG:'+(29150+zone));
    if(wgs84)return crsConhecido('EPSG:'+(32600+zone));
  }
  /* O GeoMine gravava os fusos SIRGAS 18N a 22N como "12S" a "16S": 31960 + 12
     a 16 são justamente os códigos do norte, e esses arquivos seguem abrindo
     no lugar certo. */
  if(/SIRGAS/.test(p)){
    if(zone) return 'EPSG:'+(31960+zone);
    if(!projetado) return 'EPSG:4674';
    return policonica?'EPSG:5880':null;
  }
  if(sad69){
    if(zone) return 'EPSG:'+(29170+zone);
    if(!projetado) return 'EPSG:4618';
    return policonica?'EPSG:29101':null;
  }
  if(/CORREGO|CÓRREGO/.test(p)){ if(zone) return 'EPSG:'+(22500+zone); }
  if(wgs84){
    if(zone){ // WGS84 UTM S
      const code = 32700+zone; proj4.defs('EPSG:'+code, `+proj=utm +zone=${zone} +south +datum=WGS84 +units=m +no_defs`);
      CRS_LABELS['EPSG:'+code]=`WGS84 / UTM ${zone}S`; return 'EPSG:'+code;
    }
    if(!projetado) return 'EPSG:4326';
    return /(PSEUDO[-_ ]|WEB[_ ])MERCATOR|MERCATOR_AUXILIARY_SPHERE/.test(p)?'EPSG:3857':null;
  }
  return null;
}

/* Configuração escolhida no assistente de Novo Projeto. O sessionStorage
   atravessa somente a recarga necessária para limpar completamente o projeto. */
let ALAGIS_NEW_PROJECT_BOOT=null;
try{ ALAGIS_NEW_PROJECT_BOOT=JSON.parse(sessionStorage.getItem('ALAGIS_NEW_PROJECT')||'null'); }
catch(e){ ALAGIS_NEW_PROJECT_BOOT=null; }
/* O marcador vale para uma única recarga. Se permanecesse no sessionStorage,
   um F5 posterior continuaria sendo tratado como criação de projeto e
   bloquearia a retomada automática da sessão recém-criada. */
try{ sessionStorage.removeItem('ALAGIS_NEW_PROJECT'); }catch(e){}
/* ---------- Estado global ---------- */
const S = {
  layers:[],           // ordem do array = ordem visual: índice 0 = TOPO (desenhado por cima)
  groups:[],           // {id,name,collapsed}
  touch:!!(window.matchMedia&&window.matchMedia('(pointer:coarse)').matches),
  fullRes:true,        // produtos (perfil, curvas, Z, plotagem) na grade NATIVA
  activeId:null,
  tool:'select',
  workCRS:(ALAGIS_NEW_PROJECT_BOOT&&ALAGIS_NEW_PROJECT_BOOT.crs)||'EPSG:31983',
  projectMeta:ALAGIS_NEW_PROJECT_BOOT||null,
  /* Identidade estável, independente do nome do arquivo. É persistida no
     .ccmgis e permite associar sessão, autosave e handle ao projeto certo. */
  projectId:'gm_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,10),
  img:null,            // {url,overlay,bounds}
  stack:[],            // ordem unificada de desenho: 'L:1','R:2','I:0' (topo primeiro)
  drawBuf:[],          // pontos sendo desenhados (WGS lat/lng)
  drawLayer:null,
  vtxLayer:null,
  selFeat:null,        // {layer, idx}
};
let map, baseLayers={}, uid=1, gid=1;

/* A proteção de edição respeita o congelamento manual da camada. */
function canEditLayer(L, avisar=false,ignoreLocalLock=false){
  if(L?.locked&&!ignoreLocalLock){
    if(avisar)toast('A camada "'+L.name+'" está congelada. Descongele pelo cadeado da camada para editar.');
    return false;
  }
  return true;
}

function setLayerFrozen(L,frozen){
  if(!L||!S.layers.includes(L))return false;
  if(!canEditLayer(L,true,true))return false;
  frozen=!!frozen;if(L.locked===frozen)return true;
  if(frozen){
    window.GeoMineMouseRotation?.cancel();window.GeoMineDragMove?.cancel();window.GeoMinePolygonEdgeDrag?.clear();
    if(typeof ED!=='undefined'&&ED.sel?.L===L){window.edFimArrasto?.();ED.pend=null;}
    if(S._vtxCtx?.L===L){destravaInteracao();clearVertices();}
  }
  L.locked=frozen;
  if(typeof edRedraw==='function')edRedraw();
  refreshUI();
  if(document.getElementById('attrPanel')?.classList.contains('open')&&activeLayer()===L)openAttr();
  toast(frozen?'Camada congelada — edição bloqueada':'Camada descongelada — edição liberada');
  return true;
}

/* Aplica a ordem visual (z-order) no mapa: S.layers[0] fica por cima */
/* ---------- Pilha unificada: vetores + rasters (MDE) + ortofoto ----------
   S.stack guarda a ordem de exibição/desenho (topo primeiro) por chave 'L:3','R:1','I:0'.
   Assim qualquer nó — inclusive a ortofoto e o MDT — pode ser arrastado e agrupado. */
function nodeKey(t,id){ return t+':'+id; }
function nodeLayer(n){ return n.t==='L'||n.t==='W' ? n.o.llayer : n.o.overlay; }
function allNodes(incluirSolidos=false){
  const out=[];
  S.layers.forEach(L=>out.push({t:'L', id:L.id, o:L}));
  (S.rasters||[]).forEach(r=>out.push({t:'R', id:r.id, o:r}));
  if(S.img && S.img.url) out.push({t:'I', id:0, o:S.img});
  if(incluirSolidos)for(const sol of S.solidos||[])out.push({t:'S',id:sol.id,o:sol});
  return out;
}
function stackSync(incluirSolidos=false,incluirServicos=false){
  const items=buildLayerTree(treeSelectableNodes(),S.stack||[]);
  S.stack=items.map(treeItemKey);
  return items.filter(it=>it.n && (incluirSolidos || it.n.t!=='S') && (incluirServicos || it.n.t!=='W')).map(it=>it.n);
}
function destinoNaArvore(){
  const grupo=S._grupoDeDestino;
  if(grupo&&S.groups.includes(grupo))return 'G:'+grupo.id;
  const nodes=treeSelectableNodes();
  const ativo=nodes.find(treeNodeActive)||nodes.find(n=>n.o===S._camadaDeDestino);
  return ativo?nodeKey(ativo.t,ativo.id):null;
}
/* A chave tipada também identifica um grupo vazio. Inserir no grupo deixa o
   resultado como primeiro filho. Inserir em uma camada mantém o mesmo pai. */
function placeProductAbove(product,source){
  if(!product||!source)return false;
  const nodes=treeSelectableNodes(),groups=S.groups||[];
  function keyOf(ref){
    if(typeof ref==='string')return ref;
    const node=nodes.find(n=>n.o===ref||(ref?.o===n.o&&ref.t===n.t));
    if(node)return nodeKey(node.t,node.id);
    return groups.includes(ref)?'G:'+ref.id:null;
  }
  const key=keyOf(product),anchor=keyOf(source);
  if(!key||!anchor||key===anchor)return false;
  const entries=buildLayerTree(nodes,S.stack||[]),out=entries.find(it=>treeItemKey(it)===key),
    base=entries.find(it=>treeItemKey(it)===anchor);
  if(!out||!base||out.g&&base.ancestors.includes(out.g.id))return false;
  const parent=base.g?base.g.id:base.parentId;
  if(out.g)out.g.parentId=parent;else out.n.o.groupId=parent;
  if(base.g)base.g.collapsed=false;
  // A prancha e o mapa podem ter ordens diferentes. Insira em relação ao
  // mesmo vizinho em cada lista, preservando a sequência dos demais irmãos.
  function insert(stack){
    const keys=stack.filter(k=>k!==key),index=keys.indexOf(anchor);
    if(index<0)return stack;
    keys.splice(index+(base.g?1:0),0,key);
    return keys;
  }
  S.stack=insert(entries.map(treeItemKey));
  const pre=S._view==='layout'?S._preLayoutMapState:null;
  if(Array.isArray(pre?.stack))pre.stack=insert(buildLayerTree(nodes,pre.stack).map(treeItemKey));
  return true;
}
const treePlacedAtSelection=new WeakSet();
function placeNewTreeProduct(product,source,destination=destinoNaArvore()){
  if(destination&&placeProductAbove(product,destination)){
    treePlacedAtSelection.add(product);
    return true;
  }
  return !!source&&placeProductAbove(product,source);
}
function addProjectRaster(raster,source=null,destination=destinoNaArvore()){
  // Todos os produtos numéricos começam com a mesma representação, inclusive os classificados.
  raster.style={opacity:.8,...raster.style,mode:'hipso_hs'};
  if(raster._v3)raster._v3={...raster._v3,tex:'hipso'};
  return insertRasterInTree(raster,source,destination);
}
function insertRasterInTree(raster,source,destination=destinoNaArvore()){
  S.rasters.push(raster);
  placeNewTreeProduct(raster,source,destination);
  return raster;
}
function nodeSetVis(n, vis){
  vis=!!vis&&!treeGroupHidden(n.o);
  if(n.t==='S'){solSetVis(n.o,vis);return;}
  n.o.visible=vis;
  if(vis)window.GeoMineProjectOpening?.ensure(n);
  const lyr=nodeLayer(n);
  if(lyr){ if(vis) lyr.addTo(map); else map.removeLayer(lyr); }
  if(n.t==='R'&&typeof syncDemTiles==='function')syncDemTiles(n.o);
  if(n.t==='I'&&typeof syncOrthoTiles==='function')syncOrthoTiles();
  if(n.t==='L')treeSyncSelection(n.o);
  // O olho altera o projeto; o render congelado continua usando sua própria vista.
  window.GeoMineLayoutLive?.change();
  /* A aba Cava desenha as mesmas camadas e imagens: qualquer forma de ligar/desligar (olho,
     menu de contexto, faixa) reflete nela na hora, não só o clique na árvore. */
  if(S._view==='cava2')try{window.CCMGISCava2?.syncStyles?.();}catch(_){}
  /* UMA fonte de verdade: o olho da árvore controla mapa, Layout e 3D.
     Mantém o antigo dicionário apenas como espelho compatível com projetos
     já salvos, nunca mais como uma seleção independente. */
  if(n.t==='R'){
    S._v3SurfOn=S._v3SurfOn||{};
    S._v3SurfOn[String(n.id)]=vis;
  }
  if((n.t==='L'||n.t==='R')&&S._view==='v3d'&&typeof v3SyncTreeVisibility==='function')
    v3SyncTreeVisibility(n,vis);
}
/* Um pane por nó da pilha. O z-index é atribuído em zApply, de baixo para
   cima, e vale igualmente para vetores e rasters.                          */
function panelDaCamada(chave){
  const nome='alagis_'+String(chave).replace(/[^\w]/g,'_');
  if(!map.getPane(nome)){
    const pn=map.createPane(nome);
    pn.style.zIndex=400;                 // sobre o tile base (200) e o overlayPane (400)
    pn.style.pointerEvents='auto';
  }
  return nome;
}
/* Rótulos compartilham a visibilidade do grupo da camada, mas são pintados
   em panes separados: nenhum preenchimento, símbolo ou raster pode cobri-los. */
function panelDosRotulos(chave){
  const nome='alagis_rotulos_'+String(chave).replace(/[^\w]/g,'_');
  if(!map.getPane(nome)){
    const pn=map.createPane(nome);
    pn.style.zIndex=650;
    pn.style.pointerEvents='none';
  }
  return nome;
}
function zApply(){
  window.GeoMineLayoutLive?.change();
  const nodes=stackSync(true,true);
  treeSyncHiddenGroups(nodes);
  try{ if(typeof syncOrthoTiles==='function') syncOrthoTiles(); }catch(e){}
  try{ if(typeof syncDemTiles==='function') syncDemTiles(); }catch(e){}
  // z-index crescente de baixo para cima da pilha; vale entre vetor e raster
  const holeRanks=new Map();
  for(const node of nodes)if(node.t==='L'&&window.GeoMineGeology?.boreholePlan?.isLayer(node.o))holeRanks.set(node.id,holeRanks.size);
  const N=nodes.length,holeBase=410+(N+1)*2,labelBase=Math.max(650,holeBase+holeRanks.size+5),labelTop=labelBase+N;
  nodes.forEach((n,i)=>{
    const z=n.t==='L'&&holeRanks.has(n.id)?holeBase+holeRanks.size-holeRanks.get(n.id):410+(N-i)*2;                 // topo da pilha = maior z
    if(n.t==='W'){
      const pane=map.getPane(panelDaCamada('W'+n.id));
      pane.style.zIndex=z;
      return;
    }
    if(n.t==='S'){
      const pane=map.getPane(panelDaCamada('S'+n.id));
      pane.style.zIndex=z;pane.style.pointerEvents='none';
      return;
    }
    if(n.t==='L'){
      const pn=map.getPane(panelDosRotulos('L'+n.id));
      pn.style.zIndex=labelBase+N-i;
      pn.style.opacity=String(n.o.sym?.opacity??1);
    }
    const lyr=nodeLayer(n);
    if(!lyr) return;
    if(n.t==='L' || n.t==='R'){
      const pn=map.getPane(panelDaCamada(n.t+n.id));
      if(pn) pn.style.zIndex=z;
      /* Os tiles do MDT vivem num pane próprio: sem isto ficariam fixos sob
         as demais camadas, ignorando a ordem escolhida na árvore. */
      /* O preview do raster e os tiles nativos ocupam a mesma posicao na
         arvore, mas os tiles precisam ficar um nivel acima do preview. O
         espacamento de 2 entre os nos deixa esse +1 livre sem ultrapassar a
         camada imediatamente superior. */
      if(n.t==='R'){ const pt=map.getPane('demHD'+n.id); if(pt) pt.style.zIndex=z+1; }
    } else if(lyr.setZIndex){            // imagem/ortofoto: same tree order as MDT
      lyr.setZIndex(z);
      const pane=map.getPane('alagis_ortofoto');if(pane)pane.style.zIndex=z;
      const native=map.getPane('orthoHD');if(native)native.style.zIndex=z+1;
    } else if(lyr.bringToFront){
      lyr.bringToFront();
    }
  });
  // a régua fica sempre por cima: z calculado a partir do topo da pilha,
  // senão um projeto com muitas camadas voltaria a encobri-la
  try{ const pr=map.getPane('alagis_regua');
       if(pr) pr.style.zIndex=Math.max(690,labelTop+20); }catch(e){}
  try{ const pd=map.getPane('alagis_desenho');
       if(pd) pd.style.zIndex=Math.max(685,labelTop+15); }catch(e){}
  const barragemPrevia=map.getPane('gm_barragem_previa');
  if(barragemPrevia)barragemPrevia.style.zIndex=labelBase-2;
  // As janelas de informação e os avisos do mapa seguem acima dos nomes.
  const tooltip=map.getPane('tooltipPane'),popup=map.getPane('popupPane');
  if(tooltip)tooltip.style.zIndex=Math.max(695,labelTop+30);
  if(popup)popup.style.zIndex=Math.max(700,labelTop+40);
}

/* ---------- Toast ---------- */
let toastT;
/* ===========================================================================
   CAIXA DE COMANDOS
   Registra o que o app está fazendo — avisos, etapas e erros — com hora e
   tempo decorrido, como a linha de comando do CAD. Serve para acompanhar
   operação longa e para relatar problema depois: o botão Copiar leva tudo.
   =========================================================================== */
const CMD={linhas:[], max:3000, t0:Date.now(), tUlt:Date.now()};
function cmdLog(msg, tipo){
  const agora=new Date();
  const dt=(Date.now()-CMD.tUlt)/1000; CMD.tUlt=Date.now();
  const hh=agora.toTimeString().slice(0,8);
  CMD.linhas.push({hh, dt, msg:String(msg), tipo:tipo||'info'});
  if(CMD.linhas.length>CMD.max) CMD.linhas.splice(0, CMD.linhas.length-CMD.max);
  const el=document.getElementById('cmdLog');
  // Minimizada, a caixa não mostra o histórico: ele é pintado ao restaurar.
  if(el && document.getElementById('cmdBox').style.display!=='none' && !(CMD.modo==='fixo'&&CMD.alt==='min')){
    cmdPinta(); el.scrollTop=el.scrollHeight;
  }
  const c=document.getElementById('cmdCnt');
  if(c) c.textContent=CMD.linhas.length+' linha(s)';
}
function cmdPinta(){
  const el=document.getElementById('cmdLog'); if(!el) return;
  const cor={info:'#d6d6d6', ok:'#7fd6a8', avisa:'#e8c07d', erro:'#ef8f8f', cmd:'#8ab4f8', etapa:'#c9a0ff'};
  el.innerHTML=CMD.linhas.slice(-800).map(l=>
    `<div><span style="color:#7b8794">${l.hh}</span>`+
    (l.dt>=0.05?` <span style="color:#5f6b7a">+${l.dt.toFixed(2)}s</span>`:'')+
    ` <span style="color:${cor[l.tipo]||'#d6d6d6'}">${esc(l.msg)}</span></div>`).join('');
}
/* Dois modos: FIXO no rodapé (largura total, como a linha de comando do CAD)
   e FLUTUANTE (janela arrastável pela barra de título e redimensionável pelo
   canto). O modo e a posição valem para a sessão.                          */
CMD.modo='fixo'; CMD.pos={left:60, top:80, w:560, h:320};
/* Altura no modo fixo:
   'auto' — a caixa acompanha o conteúdo: barra, andamento do carregamento (se
            houver), as últimas linhas do histórico e o campo de comando;
   'min'  — minimizada: só a barra e o andamento do carregamento. Fica assim
            até a pessoa restaurar; nenhum carregamento a reabre.
   CMD.hFix > 0 é a altura escolhida arrastando a alça, que vale no lugar da
   automática. A escolha entre 'auto' e 'min' é do aparelho, não do projeto. */
const CMD_ALT_KEY='geomine.cmd.alt.v1';
CMD.alt=(()=>{try{return localStorage.getItem(CMD_ALT_KEY)==='min'?'min':'auto';}catch(_){return 'auto';}})();
CMD.hFix=0;                                       // altura escolhida na alça (0 = automática)
/* No modo fixo a caixa acompanha a área PRINCIPAL, comum ao Mapa 2D, 3D e
   Layout. Assim a troca de vista não perde a referência quando #map some.   */
function cmdAncora(){
  const b=document.getElementById('cmdBox'); if(!b || CMD.modo!=='fixo') return;
  const readout=document.querySelector('.readout'), rr=readout&&readout.getBoundingClientRect();
  // A barra pode ocupar mais de uma linha, inclusive com zoom do navegador.
  const RO=rr&&rr.height>0?Math.ceil(Math.max(0,window.innerHeight-rr.top)+4):
    (document.body.classList.contains('alagis3')?56:38);
  const m=document.getElementById('main');
  if(!m){ b.style.left='0'; b.style.right='0'; b.style.bottom=RO+'px'; return; }
  const r=m.getBoundingClientRect();
  if(r.width<80 || r.height<60){ b.style.left='0'; b.style.right='0'; b.style.bottom=RO+'px'; return; }
  b.style.left=Math.round(r.left)+'px';
  b.style.width=Math.round(r.width)+'px';
  b.style.right='auto';
  b.style.bottom=Math.round(Math.max(RO, window.innerHeight-r.bottom))+'px';
  b.style.top='auto';
}
function cmdAplicaModo(){
  const b=document.getElementById('cmdBox'); if(!b) return;
  const bar=document.getElementById('cmdBar');
  const bt=document.getElementById('cmdModo');
  const min=CMD.modo==='fixo'&&CMD.alt==='min';
  b.classList.toggle('cmd-min',min);
  b.classList.toggle('cmd-auto',CMD.modo==='fixo'&&!min&&!CMD.hFix);
  if(CMD.modo==='flut'){
    const p=CMD.pos;
    b.style.left=p.left+'px'; b.style.top=p.top+'px';
    b.style.right='auto'; b.style.bottom='auto';
    b.style.width=p.w+'px'; b.style.height=p.h+'px';
    b.style.borderTop='1px solid #ffffff22';
    b.style.border='1px solid #ffffff33'; b.style.borderRadius='10px';
    b.style.boxShadow='0 10px 30px #0008';
    b.style.resize='both'; b.style.overflow='hidden'; b.style.minWidth='320px'; b.style.minHeight='180px';
    if(bar) bar.style.cursor='move';
    if(bt) bt.textContent='▭ Fixar';
  } else {
    b.style.height=(!min&&CMD.hFix)? CMD.hFix+'px' : 'auto';
    cmdAncora();                                  // largura e posição = área do mapa
    b.style.border='none'; b.style.borderTop='1px solid #ffffff22';
    b.style.borderRadius='0'; b.style.boxShadow='none';
    b.style.resize='none'; b.style.overflow='hidden';
    if(bar) bar.style.cursor='default';
    if(bt) bt.textContent='⧉ Flutuante';
  }
  if(CMD.modo==='fixo') cmdAncora();
  const ba=document.getElementById('cmdAlt');
  if(ba){ ba.style.display=(CMD.modo==='flut')?'none':'';
    ba.textContent=min?'▴':'▾';
    ba.title=min?'Restaurar a caixa de comandos':'Minimizar: fica só esta barra e o andamento do carregamento';
    ba.setAttribute('aria-label',min?'Restaurar a caixa de comandos':'Minimizar a caixa de comandos');
    ba.setAttribute('aria-expanded',String(!min)); }
}
function cmdSetAlt(a){
  CMD.alt=a==='min'?'min':'auto';
  try{localStorage.setItem(CMD_ALT_KEY,CMD.alt);}catch(_){}
  cmdAplicaModo();
  if(CMD.alt!=='min'){ cmdPinta();
    const el=document.getElementById('cmdLog'); if(el) el.scrollTop=el.scrollHeight; } }
function cmdSetModo(m){
  // CCMGIS 3.0: a linha pertence ao rodapé e nunca vira uma janela solta.
  if(document.body.classList.contains('alagis3')) m='fixo';
  if(CMD.modo==='flut' && m!=='flut'){        // guarda onde a janela estava
    const b=document.getElementById('cmdBox');
    if(b){ CMD.pos.left=parseInt(b.style.left)||CMD.pos.left;
           CMD.pos.top=parseInt(b.style.top)||CMD.pos.top;
           CMD.pos.w=b.offsetWidth||CMD.pos.w; CMD.pos.h=b.offsetHeight||CMD.pos.h; }
  }
  CMD.modo=m; cmdAplicaModo();
}
function cmdArrasta(){
  const b=document.getElementById('cmdBox'), bar=document.getElementById('cmdBar');
  if(!b||!bar) return;
  let ox=0, oy=0, ativo=false;
  bar.addEventListener('mousedown',e=>{
    if(CMD.modo!=='flut') return;
    if(e.target.tagName==='BUTTON') return;         // não arrasta ao clicar nos botões
    ativo=true; ox=e.clientX-b.offsetLeft; oy=e.clientY-b.offsetTop; e.preventDefault();
  });
  document.addEventListener('mousemove',e=>{
    if(!ativo) return;
    const L=Math.max(0, Math.min(window.innerWidth-80, e.clientX-ox));
    const T=Math.max(0, Math.min(window.innerHeight-40, e.clientY-oy));
    b.style.left=L+'px'; b.style.top=T+'px';
  });
  document.addEventListener('mouseup',()=>{ ativo=false; });
}
function cmdToggle(mostrar){
  const b=document.getElementById('cmdBox'); if(!b) return;
  const abrir=(mostrar===undefined)? (b.style.display==='none') : !!mostrar;
  b.style.display=abrir?'flex':'none';
  const a3=document.getElementById('a3CmdToggle'); if(a3) a3.classList.toggle('on',abrir);
  { const bf=document.getElementById('btnCmdFlut'); if(bf) bf.style.display=abrir?'none':'block'; }
  if(abrir){ cmdAplicaModo(); cmdPinta();
    const el=document.getElementById('cmdLog'); if(el) el.scrollTop=el.scrollHeight;
    const i=document.getElementById('cmdIn'); if(i&&!navigator.maxTouchPoints) i.focus(); }
}
function cmdExecuta(txt){
  const t=String(txt||'').trim().toLowerCase();
  if(!t) return;
  cmdLog('> '+txt, 'cmd');
  if(t==='ajuda'||t==='?'){
    cmdLog('camadas · superfícies · crs · versão · limpar · memória · fixo · flutuante · maior · menor · fechar · selecionar · mover · copiar · girar · escalar · offset · suavizar','info'); return; }
  if(t==='limpar'){ CMD.linhas.length=0; cmdPinta(); return; }
  if(t==='fechar'){ cmdToggle(false); return; }
  if(t==='flutuante'||t==='flutuar'){ cmdSetModo('flut'); return; }
  if(t==='fixo'||t==='fixar'){ cmdSetModo('fixo'); return; }
  if(t==='maior'||t==='expandir'){ cmdSetAlt('normal'); return; }
  if(t==='menor'||t==='mini'){ cmdSetAlt('mini'); return; }
  if(t==='camadas'){
    if(!(S.layers||[]).length) return cmdLog('nenhuma camada','avisa');
    S.layers.forEach(L=>cmdLog(`${L.name} · ${L.gtype} · ${(L.features||[]).length} feição(ões) · ${L.crs}`,'info'));
    return; }
  if(t==='superficies'||t==='superfícies'){
    if(!(S.rasters||[]).length) return cmdLog('nenhuma superfície','avisa');
    S.rasters.forEach(r=>cmdLog(`${r.name} · ${r.d.nc}×${r.d.nr} · ${r.d.cs.toFixed(3)} m`+
      (r.d.resampled>1?` · reamostrado ÷${r.d.resampled}`:' · nativo'),'info'));
    return; }
  if(t==='crs'){ cmdLog('CRS de trabalho: '+S.workCRS,'info'); return; }
  if(t==='versao'||t==='versão'){ cmdLog(GEOMINE_NOME+' · teto de desenho '+(RASTER_MAX_CELLS/1e6).toFixed(0)+' M células','info'); return; }
  if(t==='memoria'||t==='memória'){
    const m=(performance&&performance.memory)?performance.memory:null;
    cmdLog(m? `heap ${(m.usedJSHeapSize/1048576).toFixed(0)} MB de ${(m.jsHeapSizeLimit/1048576).toFixed(0)} MB`
            : 'o navegador não informa uso de memória','info');
    return; }
  if(typeof edCmdPorAlias==='function'){
    const c=edCmdPorAlias(t);
    if(c){ if(typeof edLigar==='function' && (!window.ED||!ED.on)) edLigar(true,true);
      try{ c.run(); }catch(e){ cmdLog('falha: '+(e&&e.message||e),'erro'); } return; }
  }
  cmdLog('comando desconhecido — digite ajuda','avisa');
}
let toastT2=null;
function toast(msg){ const t=document.getElementById('toast'); t.textContent=msg; t.classList.add('show');
  clearTimeout(toastT); toastT=setTimeout(()=>t.classList.remove('show'),2200);
  const s=String(msg);
  cmdLog(s, /⚠|falha|erro|inválid|não /i.test(s)?'avisa':'info'); }
