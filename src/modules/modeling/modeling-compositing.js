/* GeoMine — compósitos de sondagem (núcleo sem interface, usado também nos testes).
   Regulariza os intervalos de análise ao longo do furo: cada compósito é a média ponderada
   pelo comprimento amostrado e fica no ponto da trajetória correspondente ao seu meio.
   Trecho sem análise não vira zero: entra só na cobertura do compósito. */
(function(root){
'use strict';
const fail=m=>{throw new Error(m);},round=(v,d)=>{const k=10**d;return Math.round(v*k)/k;};
/* Número como aparece nas tabelas: vírgula ou ponto decimal. Texto (“<0,01”, “n.a.”) não é número. */
function number(v){
  if(typeof v==='number')return v;
  let s=String(v??'').trim();if(!s)return NaN;
  if(s.includes(',')&&s.includes('.'))s=s.lastIndexOf(',')>s.lastIndexOf('.')?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'');
  else s=s.replace(',','.');
  return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)?Number(s):NaN;
}
const key=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
/* Tabelas de intervalos de um conjunto de furos, com as colunas numéricas de cada uma. */
function tables(holes){
  const found=new Map();
  for(const h of holes)for(const t of h.tables||[]){
    if(!t.rows?.length)continue;
    let e=found.get(t.name);
    if(!e){e={name:t.name,role:t.role,columns:t.columns.slice(),rows:0,holes:0,stats:t.columns.map(()=>({n:0,text:0}))};found.set(t.name,e);}
    e.rows+=t.rows.length;e.holes++;
    const skip=new Set(['id','from','to'].map(k=>t.map?.[k]).filter(Boolean));
    t.rows.forEach(r=>e.columns.forEach((c,i)=>{if(skip.has(c))return;const v=r[t.columns.indexOf(c)];if(String(v??'').trim()==='')return;Number.isFinite(number(v))?e.stats[i].n++:e.stats[i].text++;}));
  }
  return [...found.values()].map(e=>({name:e.name,role:e.role,rows:e.rows,holes:e.holes,
    numeric:e.columns.map((name,i)=>({name,...e.stats[i]})).filter(c=>c.n>0&&c.n>=c.text)}));
}
/* Ponto da trajetória na profundidade medida md. */
function at(trace,md){
  if(md<=trace[0].md)return trace[0];
  let lo=0,hi=trace.length-1;if(md>=trace[hi].md)return trace[hi];
  while(hi-lo>1){const m=(lo+hi)>>1;if(trace[m].md<=md)lo=m;else hi=m;}
  const a=trace[lo],b=trace[hi],t=(md-a.md)/((b.md-a.md)||1);
  return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t,md};
}
const overlap=(a,b,c,d)=>Math.max(0,Math.min(b,d)-Math.max(a,c));
function lithologies(holes){const out=new Map();for(const h of holes)for(const g of h.geologyLog||[]){const n=String(g.LITOLOGIA||'').trim();if(n)out.set(n,(out.get(n)||0)+(g.ATE_M-g.DE_M));}
  return [...out].map(([name,length])=>({name,length})).sort((a,b)=>b.length-a.length);}
/* holes: [{id,trace:[{x,y,z,md}],tables,geologyLog}] · o: {table,columns:[nome],length (0 = intervalos originais),
   coverage (0–1), ignoreNegative, lithology:[nomes]|null} */
function composite(holes,o){
  const len=Number(o.length)||0,cover=Math.min(1,Math.max(0,Number(o.coverage??.5))),names=o.columns||[];
  if(!names.length)fail('Escolha pelo menos uma coluna de teor.');
  if(len<0||!Number.isFinite(len))fail('O comprimento do compósito deve ser positivo.');
  const wanted=o.lithology?.length?new Set(o.lithology):null,rows=[],info={holes:0,empty:0,skipped:[],intervals:0,composites:0,dropped:0,text:0,negative:0,columns:names.map(name=>({name,length:0,sum:0,cl:0,cs:0}))};
  const hasLitho=holes.some(h=>(h.geologyLog||[]).length);
  for(const h of holes){
    const t=(h.tables||[]).find(t=>t.name===o.table);if(!t?.rows?.length)continue;
    if(!(h.trace?.length>1)){info.skipped.push(h.id);continue;}
    const iF=t.columns.indexOf(t.map.from),iT=t.columns.indexOf(t.map.to),iC=names.map(n=>t.columns.indexOf(n));
    const segs=t.rows.map(r=>{
      const v=iC.map(i=>{if(i<0)return NaN;const raw=r[i],n=number(raw);if(!Number.isFinite(n)){if(String(raw??'').trim()!=='')info.text++;return NaN;}
        if(o.ignoreNegative!==false&&n<0){info.negative++;return NaN;}return n;});
      return {a:number(r[iF]),b:number(r[iT]),v};
    }).filter(s=>s.b>s.a).sort((p,q)=>p.a-q.a);
    if(!segs.length)continue;
    const log=(h.geologyLog||[]).map(g=>({a:g.DE_M,b:g.ATE_M,n:String(g.LITOLOGIA||'').trim()}));
    const parts=wanted?log.filter(g=>wanted.has(g.n)):null;
    // comprimento útil do intervalo em [a,b], limitado às litologias escolhidas
    const useful=(s,a,b)=>{const p=Math.max(s.a,a),q=Math.min(s.b,b);if(q<=p)return 0;return parts?parts.reduce((t,g)=>t+overlap(p,q,g.a,g.b),0):q-p;};
    info.intervals+=segs.length;const antes=rows.length;
    segs.forEach(s=>{const w=useful(s,s.a,s.b);s.v.forEach((v,i)=>{if(Number.isFinite(v)){info.columns[i].length+=w;info.columns[i].sum+=w*v;}});});
    const top=segs[0].a,end=segs.reduce((m,s)=>Math.max(m,s.b),0),windows=[];
    if(len)for(let k=0,a=top;a<end-1e-9;k++,a=top+k*len)windows.push([a,a+len]);else segs.forEach(s=>windows.push([s.a,s.b]));
    let first=0;
    for(const [a,b] of windows){
      while(first<segs.length&&segs[first].b<=a+1e-12)first++;
      const w=new Float64Array(names.length),sw=new Float64Array(names.length);let used=0,lo=Infinity,hi=-Infinity;
      for(let i=first;i<segs.length&&segs[i].a<b;i++){
        const s=segs[i],u=useful(s,a,b);if(!(u>0))continue;let any=false;
        s.v.forEach((v,c)=>{if(Number.isFinite(v)){w[c]+=u;sw[c]+=u*v;any=true;}});
        if(any){used+=u;lo=Math.min(lo,s.a);hi=Math.max(hi,s.b);}
      }
      const values=names.map((_,c)=>w[c]>0&&w[c]>=cover*(b-a)-1e-9?sw[c]/w[c]:NaN);
      if(!values.some(Number.isFinite)){if(used>0)info.dropped++;continue;}
      const from=Math.max(a,lo),to=Math.min(b,hi),p=at(h.trace,(from+to)/2);
      values.forEach((v,c)=>{if(Number.isFinite(v)){info.columns[c].cl+=w[c];info.columns[c].cs+=sw[c];}});
      const row=[h.id,round(p.x,3),round(p.y,3),round(p.z,3),...values.map(v=>Number.isFinite(v)?round(v,6):''),round(from,3),round(to,3),round(used,3)];
      if(hasLitho){const by=new Map();for(const g of log){const u=overlap(from,to,g.a,g.b);if(u>0&&g.n)by.set(g.n,(by.get(g.n)||0)+u);}
        row.push([...by].sort((p,q)=>q[1]-p[1])[0]?.[0]||'');}
      rows.push(row);
    }
    if(rows.length>antes)info.holes++;else info.empty++;      // furo sem nenhum compósito não conta como furo usado
  }
  info.composites=rows.length;
  info.columns=info.columns.map(c=>({name:c.name,original:c.length?c.sum/c.length:NaN,composite:c.cl?c.cs/c.cl:NaN,length:c.length}));
  const cols=['FURO','X','Y','Z',...names,'DE','ATE','COMPRIMENTO',...(hasLitho?['LITOLOGIA']:[])],g=names.length;
  return {cols,rows,map:{hole:0,x:1,y:2,z:3,grade:4},aux:[4+g,5+g,6+g],info};
}
const guesses={hole:['furo','idfuro','holeid','hole','bhid','dhid','id'],x:['x','xcenter','xc','este','leste','east','easting','xm','coordx'],y:['y','ycenter','yc','norte','north','northing','ym','coordy'],z:['z','zcenter','zc','cota','elevacao','elev','rl','zm','coordz']};
function guess(cols){const norm=cols.map(key),out={};for(const k of Object.keys(guesses))out[k]=guesses[k].map(g=>norm.indexOf(g)).find(i=>i>=0)??-1;return out;}
const AUX=/^(de|ate|from|to|depthfrom|depthto|comprimento|length|comp|md|prof|profundidade)$/;
/* Tabela pronta (CSV de compósito ou de pontos): uma linha por amostra. */
function fromTable(table,map){
  const cols=table.columns.slice(),m={hole:-1,...map};
  for(const k of ['x','y','z'])if(!(m[k]>=0))fail('Informe as colunas X, Y e Z.');
  const rows=[];let invalid=0;
  for(const r of table.rows){const p=['x','y','z'].map(k=>number(r[m[k]]));if(!p.every(Number.isFinite)){invalid++;continue;}
    rows.push(cols.map((_,i)=>{const n=i===m.hole?NaN:number(r[i]);return i===m.x?p[0]:i===m.y?p[1]:i===m.z?p[2]:Number.isFinite(n)?n:String(r[i]??'').trim();}));}
  if(!rows.length)fail('Nenhuma linha com X, Y e Z numéricos.');
  const aux=cols.map((c,i)=>AUX.test(key(c))?i:-1).filter(i=>i>=0),grade=cols.findIndex((_,i)=>![m.hole,m.x,m.y,m.z,...aux].includes(i)&&rows.some(r=>typeof r[i]==='number'));
  return {cols,rows,map:{...m,grade},aux,info:{composites:rows.length,invalid}};
}
/* Limites e contagem usados pelo painel, pela variografia e pelo modelo de blocos. */
function measure(c){
  const b={minX:Infinity,minY:Infinity,minZ:Infinity,maxX:-Infinity,maxY:-Infinity,maxZ:-Infinity};
  for(const r of c.rows){const x=+r[c.map.x],y=+r[c.map.y],z=+r[c.map.z];b.minX=Math.min(b.minX,x);b.maxX=Math.max(b.maxX,x);b.minY=Math.min(b.minY,y);b.maxY=Math.max(b.maxY,y);b.minZ=Math.min(b.minZ,z);b.maxZ=Math.max(b.maxZ,z);}
  c.n=c.rows.length;c.bounds=b;return c;
}
function csv(c){
  const q=v=>{const s=typeof v==='number'?String(v).replace('.',','):String(v??'');return /[;"\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
  return '\uFEFF'+[c.cols,...c.rows].map(r=>r.map(q).join(';')).join('\r\n')+'\r\n';
}
root.GeoMineCompositing=Object.freeze({number,tables,lithologies,composite,fromTable,guess,measure,csv,at});
})(typeof window!=='undefined'?window:globalThis);
