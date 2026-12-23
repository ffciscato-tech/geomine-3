/* GeoMine — Propriedades do sólido › Atributos do modelo de blocos. Aceita os modelos da aba
   MODELAGEM e os importados pela aba Mineração › Blocos (CSV do Surpac), e qualquer sólido da
   árvore: Cubagem, extração, projeção de taludes, Cava/DCE. O cálculo está em
   solid-attributes-core.js. A mesma leitura do sólido serve às restrições da MODELAGEM. */
(function(root){
'use strict';
const K=root.GeoMineSolidAttributesCore,B=root.GeoMineBlockModel;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(v,d=0)=>v==null||!Number.isFinite(+v)?'—':(+v).toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
const grade=v=>!Number.isFinite(v)?'—':(+v).toLocaleString('pt-BR',{maximumFractionDigits:Math.abs(v)>=100?1:Math.abs(v)>=1?3:5});
const number=t=>{t=String(t??'').trim().replace(/\s/g,'');if(!t)return NaN;return Number(t.includes(',')?t.replace(/\./g,'').replace(',','.'):t);};
const solids=()=>S.solidos||[],models=()=>S.geology?.modeling?.blocks||[],carries=s=>Array.isArray(s?._blocos)&&s._blocos.length>0&&s._blocos[0].attrs&&Object.keys(s._blocos[0].attrs).length>0;
/* ------------------------------------------------------------ geometria -- */
const shapes=new WeakMap(),source=s=>s.mesh||s._blocos||s._salvo||s._grp||null;
/* Geometria em coordenadas reais: blocos quando o sólido é feito deles, triângulos nos demais. */
function shape(sol){
  const key=source(sol);if(!key)return null;const old=shapes.get(key);if(old&&old.columns===sol.colunas)return old.shape;
  let out=null,boxes=null;
  if(Array.isArray(sol._blocos)&&sol._blocos.length)boxes=sol._blocos;
  else if(sol._salvo&&sol._salvo.some(p=>p.t==='blocos')){boxes=[];for(const p of sol._salvo)if(p.t==='blocos')for(let i=0;i<p.cen.length;i+=3)boxes.push({x:p.cen[i],y:p.cen[i+1],z:p.cen[i+2],dx:p.tam[i],dy:p.tam[i+1],dz:p.tam[i+2]});}
  if(boxes)out={boxes};
  else{
    const T=[];if(typeof solTriangulos==='function'&&solTriangulos(sol,(a,b,c)=>T.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2]))&&T.length){
      // sólido extraído em colunas: a casca só tem topo e paredes; a base vem das colunas, na mesma ordem
      const q=sol.colunas;if(q?.zt){const F=[];for(let i=0;i<T.length;i+=9)if(Math.abs((T[i+3]-T[i])*(T[i+7]-T[i+1])-(T[i+6]-T[i])*(T[i+4]-T[i+1]))>1e-9)F.push(i);
        if(F.length===2*q.zt.length){boxes=[];for(let k=0;k<q.zt.length;k++){let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;for(const i of [F[2*k],F[2*k+1]])for(let v=0;v<9;v+=3){x0=Math.min(x0,T[i+v]);x1=Math.max(x1,T[i+v]);y0=Math.min(y0,T[i+v+1]);y1=Math.max(y1,T[i+v+1]);}
          if(q.zt[k]>q.zb[k])boxes.push({x:(x0+x1)/2,y:(y0+y1)/2,z:(q.zt[k]+q.zb[k])/2,dx:x1-x0,dy:y1-y0,dz:q.zt[k]-q.zb[k]});}out={boxes};}}
      if(!out){const t=Float64Array.from(T);out={triangles(cb){for(let i=0;i<t.length;i+=9)cb([t[i],t[i+1],t[i+2]],[t[i+3],t[i+4],t[i+5]],[t[i+6],t[i+7],t[i+8]]);}};}
    }
  }
  if(out){const b={x0:Infinity,y0:Infinity,z0:Infinity,x1:-Infinity,y1:-Infinity,z1:-Infinity},put=(x,y,z,u=0,v=0,w=0)=>{b.x0=Math.min(b.x0,x-u);b.x1=Math.max(b.x1,x+u);b.y0=Math.min(b.y0,y-v);b.y1=Math.max(b.y1,y+v);b.z0=Math.min(b.z0,z-w);b.z1=Math.max(b.z1,z+w);};
    if(out.boxes)for(const q of out.boxes)put(q.x,q.y,q.z,q.dx/2,q.dy/2,q.dz/2);else out.triangles((...P)=>P.forEach(p=>put(p[0],p[1],p[2])));out.box=b;shapes.set(key,{shape:out,columns:sol.colunas});}
  return out;
}
/* O sólido no sistema de coordenadas do modelo (os sólidos ficam no sistema de trabalho). */
function moved(s,crs){
  if(!crs||crs===S.workCRS)return s;const at=(x,y)=>reproj(S.workCRS,crs,x,y),b={x0:Infinity,y0:Infinity,x1:-Infinity,y1:-Infinity};
  for(const [x,y] of [[s.box.x0,s.box.y0],[s.box.x1,s.box.y0],[s.box.x1,s.box.y1],[s.box.x0,s.box.y1]]){const q=at(x,y);b.x0=Math.min(b.x0,q[0]);b.x1=Math.max(b.x1,q[0]);b.y0=Math.min(b.y0,q[1]);b.y1=Math.max(b.y1,q[1]);}
  return s.boxes?{box:b,boxes:s.boxes.map(q=>{const p=at(q.x,q.y);return {...q,x:p[0],y:p[1]};})}:{box:b,triangles:cb=>s.triangles((...P)=>cb(...P.map(p=>{const q=at(p[0],p[1]);return [q[0],q[1],p[2]];})))};
}
/* ---------------------------------------------------------------- fontes -- */
const DENSITY=/dens|(^|[^a-z])sg([^a-z]|$)|peso.?esp/i,NODATA=/^(|-+|nan|null|sem valor)$/i;
/* Modelos que podem responder por este sólido; o próprio sólido vem primeiro se for um modelo. */
function sources(sol){
  return [...(carries(sol)?[{key:'S:'+sol.id,name:sol.nome+' (este modelo)',solid:sol}]:[]),...models().filter(m=>m.attrs?.length).map(m=>({key:'M:'+m.id,name:m.name,model:m})),
    ...solids().filter(s=>s!==sol&&carries(s)).map(s=>({key:'S:'+s.id,name:s.nome,solid:s}))];
}
const lists=new WeakMap();
function attributes(src){
  if(src.model){const m=src.model;return m.attrs.filter(a=>ArrayBuffer.isView(m.vals[a.name])).map(a=>{
    const v=m.vals[a.name],p=/_classe$/.test(a.name)||a.type==='int'?B.palette(m,a.name):null;
    return p?.mode==='cat'?{name:a.name,kind:'cat',value:i=>v[i],label:k=>p.items.find(c=>c.value===k)?.label||(Number.isFinite(k)?String(k):'Sem valor')}:{name:a.name,kind:'num',value:i=>v[i]};});}
  const L=src.solid._blocos;if(lists.has(L))return lists.get(L);
  const names=[...new Set(L.slice(0,500).flatMap(b=>Object.keys(b.attrs||{})))],out=names.map(name=>{
    const raw=L.map(b=>{const v=b.attrs?.[name];return v==null?'':String(v).trim();}),val=Float64Array.from(raw,t=>NODATA.test(t)?NaN:number(t)),text=raw.some((t,i)=>!NODATA.test(t)&&!Number.isFinite(val[i]));
    const few=new Set();if(!text)for(const v of val){if(Number.isFinite(v)){if(v%1){few.clear();few.add('x');break;}few.add(v);if(few.size>12)break;}}
    return text||!few.has('x')&&few.size&&few.size<=12&&!DENSITY.test(name)?{name,kind:'cat',value:i=>raw[i]||'Sem valor'}:{name,kind:'num',value:i=>val[i]};});
  const known=t=>names.some(n=>n.toLowerCase()===t);
  if(!known('lito')&&!known('litologia')&&L.some(b=>b.lithology&&b.lithology!=='Sem litologia'))out.push({name:'Litologia',kind:'cat',value:i=>L[i].lithology||'Sem litologia'});
  if(!known('bancada')&&!known('bench')&&L.some(b=>b.bench))out.push({name:'Bancada',kind:'cat',value:i=>L[i].bench||'Sem bancada'});
  lists.set(L,out);return out;
}
let last=null;
function parts(sol,src){
  const s=shape(sol);if(!s)return null;const m=src.model,data=m||src.solid._blocos;if(last&&last.s===s&&last.data===data&&last.mask===m?.mask&&last.crs===S.workCRS)return last.part;
  let part;
  if(src.solid===sol){part={index:[],volume:[],excluded:0,open:0,solid:NaN};data.forEach((b,i)=>{part.index.push(i);part.volume.push(b.dx*b.dy*b.dz);});part.solid=part.volume.reduce((a,b)=>a+b,0);}
  else if(m){const q=moved(s,m.crs);part=K.regular(m,q,q.box);}
  else part=K.loose(data,s,s.box);
  last={s,data,mask:m?.mask,crs:S.workCRS,part};return part;
}
/* Resumo pedido por código ou pela tela. o: {model, density, densityAttr, cutAttr, cut}. */
function summary(sol,o={}){
  const all=sources(sol),src=all.find(s=>s.key===o.model)||all[0];if(!src)return null;
  const attrs=attributes(src),part=parts(sol,src);if(!part)return {src,attrs,part:null};
  const da=o.densityAttr&&attrs.find(a=>a.name===o.densityAttr&&a.kind==='num'),density=da?i=>{const v=da.value(i);return v>100?v/1000:v;}:o.density>0?o.density:null;
  const r=K.summary(part,attrs,{density,cutoff:o.cutAttr&&Number.isFinite(o.cut)?{attr:o.cutAttr,value:o.cut}:null}),total=sol.volume>0?+sol.volume:part.solid;
  const sampled=src.solid?.modeloBlocos?.amostrado===true;return {src,attrs,part,...r,total,sampled,hasDensity:!!density,densityName:da?.name||''};
}
/* ------------------------------------------------------------------ tela -- */
function render(box,sol,{density}={}){
  if(!box)return;const all=sources(sol);
  if(!all.length){box.innerHTML='<label class="field sa-title">Atributos do modelo de blocos</label><div class="hint">Nenhum modelo de blocos com atributos no projeto. Crie e estime um na aba MODELAGEM, ou importe o CSV em MINERAÇÃO › Blocos: o teor médio, a litologia e as classes dentro deste sólido aparecem aqui.</div>';return;}
  const c={model:all[0].key,...(sol.atributosBlocos||{})};if(!all.some(s=>s.key===c.model))c.model=all[0].key;
  const save=()=>{sol.atributosBlocos={...c};root.GeoMineSessionAutosave?.markDirty('atributos do sólido');};
  const paint=()=>{
    const src=all.find(s=>s.key===c.model),attrs=attributes(src),nums=attrs.filter(a=>a.kind==='num'),dens=nums.filter(a=>DENSITY.test(a.name)),opt=(v,t,s)=>'<option value="'+esc(v)+'"'+(v===s?' selected':'')+'>'+esc(t)+'</option>';
    if(c.densityAttr===undefined)c.densityAttr=dens[0]?.name||'';if(c.densityAttr&&!nums.some(a=>a.name===c.densityAttr))c.densityAttr='';
    if(!nums.some(a=>a.name===c.cutAttr))c.cutAttr=(nums.find(a=>src.model&&a.name===src.model.colorBy)||nums.find(a=>!DENSITY.test(a.name)))?.name||'';
    if(c.density==null&&density>0)c.density=density;const dec=v=>v==null||!Number.isFinite(+v)?'':String(v).replace('.',',');
    box.innerHTML='<label class="field sa-title">Atributos do modelo de blocos</label><div class="sa-form"><label><span>Modelo</span><select data-k="model">'+all.map(s=>opt(s.key,s.name,c.model)).join('')+'</select></label>'+
      '<label><span>Densidade</span><span class="sa-pair"><select data-k="densityAttr" aria-label="Origem da densidade">'+opt('','Valor único (t/m³)',c.densityAttr)+nums.map(a=>opt(a.name,'Atributo '+a.name,c.densityAttr)).join('')+'</select><input data-k="density" type="text" inputmode="decimal" aria-label="Densidade em t/m³" placeholder="t/m³" value="'+dec(c.density)+'"'+(c.densityAttr?' hidden':'')+'></span></label>'+
      (nums.length?'<label><span>Teor de corte</span><span class="sa-pair"><select data-k="cutAttr" aria-label="Atributo do teor de corte">'+nums.map(a=>opt(a.name,a.name+' ≥',c.cutAttr)).join('')+'</select><input data-k="cut" type="text" inputmode="decimal" aria-label="Teor de corte" placeholder="sem corte" value="'+dec(c.cut)+'"></span></label>':'')+'</div><div class="sa-out" role="status"><div class="hint">Calculando…</div></div>';
    box.querySelectorAll('[data-k]').forEach(e=>e.onchange=()=>{const k=e.dataset.k;if(k==='density'||k==='cut'){const v=number(e.value);if(e.value.trim()&&!(Number.isFinite(v)&&(k==='cut'||v>0))){e.value=dec(c[k]);return;}c[k]=e.value.trim()?v:null;}else c[k]=e.value;if(k==='model'){delete c.densityAttr;delete c.cutAttr;c.cut=null;}save();paint();});
    box.querySelectorAll('input').forEach(e=>e.onkeydown=q=>{if(q.key==='Enter'){q.preventDefault();e.blur();}});
    const out=box.querySelector('.sa-out');setTimeout(()=>{if(!out.isConnected)return;try{result(out,sol,c);}catch(e){console.warn('Atributos do sólido',e);out.innerHTML='<div class="hint">Não foi possível ler os atributos: '+esc(e.message||e)+'</div>';}},30);
  };
  paint();
}
function result(out,sol,c){
  const r=summary(sol,{...c,cut:c.cut==null?NaN:c.cut});
  if(!r?.part){out.innerHTML='<div class="hint">A geometria deste sólido não está disponível. Abra a Visão 3D ou gere o sólido novamente.</div>';return;}
  if(!r.part.index.length){out.innerHTML='<div class="hint">Nenhum bloco '+(r.part.excluded>0?'ativo ':'')+'de “'+esc(r.src.name)+'” dentro deste sólido'+(r.part.excluded>0?': as restrições do modelo excluem todos.':'.')+'</div>';return;}
  const own=r.src.solid===sol,mass=v=>r.hasDensity?fmt(v)+' t':'—',share=r.total>0?r.all.volume/r.total*100:NaN,base=r.cut||r.all,notes=[];
  if(!own&&share<99.5)notes.push('O modelo cobre '+fmt(share,1)+'% do volume do sólido; o restante está fora dele'+(r.part.excluded>0?' ou foi excluído pelas restrições ('+fmt(r.part.excluded)+' m³)':'')+'.');
  if(r.part.open)notes.push('Em '+fmt(r.part.open)+' verticais o sólido não fecha; confira se ele tem topo e base.');
  if(r.all.noDensity>0)notes.push(fmt(r.all.noDensity)+' m³ sem densidade não entram na massa.');
  if(r.sampled)notes.push('O arquivo importado é maior do que o limite do 3D: estes blocos são uma amostra; os volumes e as massas ficam menores do que os reais, as médias são aproximadas.');
  if(!r.hasDensity)notes.push('Sem densidade, as médias são ponderadas pelo volume.');
  const nums=r.attrs.filter(a=>a.kind==='num'),cats=r.attrs.filter(a=>a.kind==='cat'),TOP=30;
  out.innerHTML='<div class="sa-sum"><span>'+(own?'No modelo':'Dentro do sólido')+'</span><b>'+fmt(r.all.volume)+' m³</b><b>'+mass(r.all.mass)+'</b><small>'+fmt(r.all.blocks)+' blocos'+(own?'':'; na borda, só a parte de dentro')+'</small></div>'+
    (r.cut?'<div class="sa-sum"><span>'+esc(c.cutAttr)+' ≥ '+grade(c.cut)+'</span><b>'+fmt(r.cut.volume)+' m³</b><b>'+mass(r.cut.mass)+'</b><small>'+fmt(r.all.volume>0?r.cut.volume/r.all.volume*100:0,1)+'% do volume</small></div>':'')+
    (nums.length?'<div class="sa-scroll"><table><tr><th>Atributo</th><th>Média</th><th>Mínimo</th><th>Máximo</th><th title="Parte do volume com valor neste atributo">Com valor</th></tr>'+nums.map(a=>'<tr><td>'+esc(a.name)+'</td><td><b>'+grade(a.mean)+'</b></td><td>'+grade(a.min)+'</td><td>'+grade(a.max)+'</td><td>'+(base.volume>0?fmt(a.volume/base.volume*100,0)+'%':'—')+'</td></tr>').join('')+'</table></div>':'')+
    cats.map(a=>'<div class="sa-scroll"><table><tr><th>'+esc(a.name)+'</th><th>Volume (m³)</th><th>%</th><th>Massa (t)</th></tr>'+a.rows.slice(0,TOP).map(q=>'<tr><td>'+esc(q.label)+'</td><td>'+fmt(q.volume)+'</td><td>'+fmt(q.share*100,1)+'</td><td>'+(r.hasDensity?fmt(q.mass):'—')+'</td></tr>').join('')+(a.rows.length>TOP?'<tr><td colspan="4">e mais '+fmt(a.rows.length-TOP)+' valores (no CSV)</td></tr>':'')+'</table></div>').join('')+
    (notes.length?'<div class="hint">'+notes.map(esc).join('<br>')+'</div>':'')+'<button type="button" class="tbtn sa-csv">Baixar CSV</button>';
  out.querySelector('.sa-csv').onclick=()=>download(new Blob([csv(sol,r,c)],{type:'text/csv;charset=utf-8'}),String(sol.nome).normalize('NFD').replace(/[^\w]+/g,'_').toLowerCase()+'_atributos.csv');
}
function csv(sol,r,c){
  const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"',n=v=>Number.isFinite(v)?String(+v.toPrecision(10)).replace('.',','):'',L=['solido;modelo;teor_de_corte;volume_m3;massa_t;blocos',[q(sol.nome),q(r.src.name),q(r.cut?c.cutAttr+' >= '+n(c.cut):''),n((r.cut||r.all).volume),n((r.cut||r.all).mass),(r.cut||r.all).blocks].join(';'),'','atributo;media;minimo;maximo;volume_com_valor_m3'];
  for(const a of r.attrs)if(a.kind==='num')L.push([q(a.name),n(a.mean),n(a.min),n(a.max),n(a.volume)].join(';'));
  L.push('','atributo;valor;volume_m3;percentual;massa_t;blocos');for(const a of r.attrs)if(a.kind==='cat')for(const w of a.rows)L.push([q(a.name),q(w.label),n(w.volume),n(w.share*100),n(w.mass),w.blocks].join(';'));
  return '\uFEFF'+L.join('\r\n')+'\r\n';
}
/* ------------------------------------------------- restrição na MODELAGEM -- */
const usable=s=>!!source(s)&&!carries(s);
function restriction(sol){const s=shape(sol);if(!s)return null;return {columns(m){const q=moved(s,m.crs),C=K.columns(q,{x0:m.ox,y0:m.oy,sx:m.dx,sy:m.dy,nx:m.nx,ny:m.ny}),out=new Map();for(let c=0;c<m.nx*m.ny;c++)if(C.start[c+1]>C.start[c])out.set(c,Array.from(C.z.subarray(C.start[c],C.start[c+1])));return out;}};}
/* ----------------------------- atributos do modelo importado no .ccmgis -- */
/* Colunas compactas: número em Float32 ou texto por dicionário. Blocos sem atributos: null. */
function pack(list){
  if(!list?.length||!list[0].attrs)return null;const names=[...new Set(list.slice(0,500).flatMap(b=>Object.keys(b.attrs||{})))],cols=[];
  const add=(name,get,extra)=>{const raw=list.map(b=>{const v=get(b);return v==null?'':String(v);}),num=raw.map(t=>t===''?NaN:number(t));
    if(!extra&&raw.every((t,i)=>t===''||Number.isFinite(num[i])))cols.push({name,t:'n',v:f32ToB64(Float32Array.from(num))});
    else{const dict=[...new Set(raw)],at=new Map(dict.map((t,i)=>[t,i]));cols.push({name,t:'d',dict,v:f32ToB64(Uint32Array.from(raw,t=>at.get(t))),...(extra?{extra}:{})});}};
  names.forEach(n=>add(n,b=>b.attrs?.[n]));if(list.some(b=>b.lithology))add('lithology',b=>b.lithology,'lithology');if(list.some(b=>b.bench))add('bench',b=>b.bench,'bench');return cols;
}
function unpack(list,cols){
  if(!Array.isArray(cols))return;for(const b of list)b.attrs={};
  for(const c of cols){const v=c.t==='n'?b64ToF32(c.v):b64ToU32(c.v);for(let i=0;i<list.length;i++){const x=c.t==='n'?(Number.isFinite(v[i])?+v[i].toPrecision(7):''):c.dict[v[i]];if(c.extra)list[i][c.extra]=x;else list[i].attrs[c.name]=x;}}
}
root.GeoMineSolidAttributes=Object.freeze({render,summary,sources,attributes,isDensity:n=>DENSITY.test(n),shape,usable,restriction,pack,unpack});
})(window);
