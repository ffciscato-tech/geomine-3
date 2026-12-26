/* GeoMine — fatia da cava entre duas cotas (núcleo sem interface, usado também nos testes).
   A cava é a mesma superfície do motor (cotaEm): anéis de crista e pé, com a pista por cima.
   Reticulado: {x0,y0,sx,sy,nx,ny}; o centro da célula (i,j) é x0+(i+.5)·sx, y0+(j+.5)·sy
   (sy pode ser negativo, como na tela). Célula sem cava ou sem terreno é NaN, nunca zero. */
(function(root){
'use strict';
const cells=L=>L.nx*L.ny;
/* 10 m além do limite, arredondado para o próximo múltiplo de 5: 363 → 375. */
const topLevel=z=>Math.ceil((z+10)/5-1e-9)*5,bottomLevel=z=>Math.floor((z-10)/5+1e-9)*5;

/* ------------------------------------------------------ superfície da cava -- */
/* Células cujo centro cai no polígono (par-ímpar, como dentroDe no motor). */
function eachInside(P,L,fn){
  const rows=[],n=P.length;
  for(let a=0,b=n-1;a<n;b=a++){
    const p=P[a],q=P[b];if(p.y===q.y)continue;
    const u=(Math.min(p.y,q.y)-L.y0)/L.sy-.5,v=(Math.max(p.y,q.y)-L.y0)/L.sy-.5;
    const j0=Math.max(0,Math.ceil(Math.min(u,v)-1e-9)),j1=Math.min(L.ny-1,Math.floor(Math.max(u,v)+1e-9));
    for(let j=j0;j<=j1;j++){const y=L.y0+(j+.5)*L.sy;if((p.y>y)===(q.y>y))continue;(rows[j]||(rows[j]=[])).push((q.x-p.x)*(y-p.y)/(q.y-p.y)+p.x);}
  }
  for(let j=0;j<L.ny;j++){
    const xs=rows[j];if(!xs)continue;if(xs.length===2){if(xs[0]>xs[1])xs.reverse();}else xs.sort((a,b)=>a-b);
    for(let k=0;k+1<xs.length;k+=2){
      const i0=Math.max(0,Math.ceil((xs[k]-L.x0)/L.sx-.5)),i1=Math.min(L.nx-1,Math.ceil((xs[k+1]-L.x0)/L.sx-.5)-1);
      for(let i=i0,c=j*L.nx+i0;i<=i1;i++,c++)fn(c,i,j);
    }
  }
}
/* Distância a um anel: caixas de 8 segmentos descartam o que está longe, e a busca parte do
   segmento que serviu à célula anterior. O resultado é exato. */
function ringDistance(P){
  const n=P.length,G=8,x=new Float64Array(n+1),y=new Float64Array(n+1),box=[];
  for(let i=0;i<=n;i++){x[i]=P[i%n].x;y[i]=P[i%n].y;}
  for(let a=0;a<n;a+=G){let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;for(let i=a;i<=Math.min(n,a+G);i++){x0=Math.min(x0,x[i]);x1=Math.max(x1,x[i]);y0=Math.min(y0,y[i]);y1=Math.max(y1,y[i]);}box.push(x0,x1,y0,y1);}
  let last=0;
  const seg=(i,px,py)=>{const dx=x[i+1]-x[i],dy=y[i+1]-y[i],l=dx*dx+dy*dy;let t=l?((px-x[i])*dx+(py-y[i])*dy)/l:0;t=t<0?0:t>1?1:t;const ex=px-x[i]-t*dx,ey=py-y[i]-t*dy;return ex*ex+ey*ey;};
  return (px,py)=>{
    let best=seg(last,px,py);
    for(let g=0,b=0;g<box.length;g+=4,b++){
      const dx=px<box[g]?box[g]-px:px>box[g+1]?px-box[g+1]:0,dy=py<box[g+2]?box[g+2]-py:py>box[g+3]?py-box[g+3]:0;
      if(dx*dx+dy*dy>=best)continue;
      for(let i=b*G,e=Math.min(n,i+G);i<e;i++){const d=seg(i,px,py);if(d<best){best=d;last=i;}}
    }
    return Math.sqrt(best);
  };
}
/* Cota entre duas seções da pista (a,b) → (e,f), como cotaEntreSecoesDaPista no motor. */
function rampCells(a,b,e,f,L,fn){
  const line=(u,v)=>{const dx=v.x-u.x,dy=v.y-u.y,l=Math.hypot(dx,dy);return l>1e-9?(x,y)=>Math.abs((x-u.x)*dy-(y-u.y)*dx)/l:(x,y)=>Math.hypot(x-u.x,y-u.y);};
  const d0=line(a,b),d1=line(e,f),z0=(a.z+b.z)/2,z1=(e.z+f.z)/2;
  eachInside([a,e,f,b],L,(c,i,j)=>{const x=L.x0+(i+.5)*L.sx,y=L.y0+(j+.5)*L.sy,p=d0(x,y),q=d1(x,y);fn(c,p+q>1e-12?(z0*q+z1*p)/(p+q):z0);});
}
/* Cota da cava em cada célula. designs: blocos da cadeia (aneis do fundo para fora, corredores);
   onde dois blocos cobrem a célula vale o mais fundo (na pilha, up, o mais alto). base: cota de
   trabalho somada às cotas. */
function surface(designs,L,base=0,up=false){
  const n=cells(L),out=new Float32Array(n).fill(NaN),band=new Int16Array(n),z=new Float32Array(n),stamp=new Int32Array(n);
  for(const d of designs){
    const an=d?.aneis;if(!an?.length)continue;band.fill(-1);z.fill(NaN);
    for(let k=an.length-1;k>=0;k--)eachInside(an[k].P,L,c=>{band[c]=k;});
    const dist=an.map(()=>null),D=k=>dist[k]||(dist[k]=ringDistance(an[k].P));
    for(let j=0,c=0;j<L.ny;j++)for(let i=0;i<L.nx;i++,c++){
      const k=band[c];if(k<0)continue;
      if(!k||Math.abs(an[k].z-an[k-1].z)<1e-9){z[c]=an[k].z;continue;}
      const x=L.x0+(i+.5)*L.sx,y=L.y0+(j+.5)*L.sy,a=D(k-1)(x,y),b=D(k)(x,y);
      z[c]=an[k-1].z+(an[k].z-an[k-1].z)*a/Math.max(1e-9,a+b);
    }
    const cs=d.corredores||[];
    for(let k=cs.length-2;k>=0;k--){
      const a=cs[k],b=cs[k+1];if(b.aposTrechoApagado||a.idPartida!==b.idPartida||!a.borda1?.length||!b.borda1?.length)continue;
      eachInside([a.borda1[a.borda1.length-1],a.borda2[a.borda2.length-1],b.borda2[0],b.borda1[0]],L,c=>{z[c]=a.zFim;});
    }
    stamp.fill(0);
    for(let k=cs.length-1;k>=0;k--){
      const q=cs[k],m=Math.min(q.borda1?.length||0,q.borda2?.length||0),rest=[];if(!q.poly?.length)continue;
      eachInside(q.poly,L,c=>{stamp[c]=k+1;});
      for(let i=m-1;i>0;i--)rampCells(q.borda1[i-1],q.borda2[i-1],q.borda1[i],q.borda2[i],L,(c,v)=>{if(Math.abs(stamp[c])===k+1){z[c]=v;stamp[c]=-k-1;}});
      eachInside(q.poly,L,(c,i,j)=>{if(stamp[c]===k+1)rest.push(c,i,j);});
      for(let r=0;r<rest.length;r+=3){const x=L.x0+(rest[r+1]+.5)*L.sx,y=L.y0+(rest[r+2]+.5)*L.sy;let best=Infinity,v=q.zIni;for(const s of q.centro||[]){const e=(s.x-x)**2+(s.y-y)**2;if(e<best){best=e;v=s.z;}}z[rest[r]]=v;}
    }
    for(let c=0;c<n;c++)if(z[c]===z[c]){const v=z[c]+base;if(up?!(out[c]>=v):!(out[c]<=v))out[c]=v;}
  }
  return out;
}
/* A mesma superfície com uma célula a mais em volta do limite, na cota do próprio limite: sem ela o
   contato com o terreno some onde passa a menos de uma célula da borda. */
function skirted(pit,designs,L,base=0,up=false){
  const out=pit.slice(),{nx,ny}=L,inside=new Uint8Array(nx*ny);
  for(const d of designs){
    const rim=d?.aneis?.at(-1);if(!rim)continue;const z=rim.z+base,put=c=>{if(pit[c]!==pit[c]&&(up?!(out[c]>=z):!(out[c]<=z)))out[c]=z;};
    inside.fill(0);eachInside(rim.P,L,c=>{inside[c]=1;});
    for(let j=0,c=0;j<ny;j++)for(let i=0;i<nx;i++,c++)if(inside[c])
      for(let v=Math.max(0,j-1);v<=Math.min(ny-1,j+1);v++)for(let u=Math.max(0,i-1);u<=Math.min(nx-1,i+1);u++)if(!inside[u+v*nx])put(u+v*nx);
  }
  return out;
}
/* Marca barata da geometria: muda quando qualquer linha da cava muda. */
function signature(designs,base=0){
  let h=base*7.3,n=0;const add=p=>{h=(h*1.0000019+p.x*.731+p.y*1.137+(p.z||0)*3.1)%1e9;n++;};
  for(const d of designs){for(const a of d?.aneis||[]){h+=a.z*11.7;a.P.forEach(add);}for(const c of d?.corredores||[]){(c.borda1||[]).forEach(add);(c.borda2||[]).forEach(add);h+=c.zIni+c.zFim;}}
  return n+':'+h;
}
/* Terreno (ou qualquer função de x,y) nos centros das células. every: amostra a cada N células e interpola. */
function sample(L,f,every=1){
  const n=cells(L),out=new Float32Array(n);
  if(every<=1){for(let j=0,c=0;j<L.ny;j++)for(let i=0;i<L.nx;i++,c++)out[c]=f(L.x0+(i+.5)*L.sx,L.y0+(j+.5)*L.sy);return out;}
  const w=Math.ceil((L.nx-1)/every)+1,h=Math.ceil((L.ny-1)/every)+1,g=new Float32Array(w*h);
  for(let b=0;b<h;b++)for(let a=0;a<w;a++)g[a+b*w]=f(L.x0+(a*every+.5)*L.sx,L.y0+(b*every+.5)*L.sy);
  for(let j=0,c=0;j<L.ny;j++){const v=j/every,b=Math.min(h-2,Math.floor(v)),t=h>1?v-b:0,B=Math.max(0,b);
    for(let i=0;i<L.nx;i++,c++){const u=i/every,a=Math.max(0,Math.min(w-2,Math.floor(u))),s=u-a,q=a+B*w,r=h>1?q+w:q,e=w>1?1:0;
      out[c]=(1-t)*((1-s)*g[q]+s*g[q+e])+t*((1-s)*g[r]+s*g[r+e]);}}
  return out;
}

/* ------------------------------------------------------------------ minério -- */
/* Modelo de blocos: espessura de minério (e teor × espessura) por coluna. É minério o bloco com valor,
   dentro das restrições, com teor igual ou acima do corte. Só o minério é guardado: os bancos de cada
   coluna em ordem (bank) e a soma do teor até cada um (sum). */
function blockOre(m,attr,cutoff){
  const v=m.vals[attr],nxy=m.nx*m.ny,cut=Number.isFinite(cutoff)?Math.fround(cutoff):-Infinity, // teores em 32 bits: o igual ao corte entra
    ore=p=>{const t=Math.fround(v[p]);return t===t&&t>=cut&&(!m.mask||m.mask[p]);},n=v?v.length:0,start=new Uint32Array(nxy+1);
  let count=0,k0=m.nz,k1=-1;
  for(let p=0;p<n;p++)if(ore(p)){start[(m.ids?m.ids[p]:p)%nxy+1]++;count++;}
  for(let c=0;c<nxy;c++)start[c+1]+=start[c];
  const bank=new Int32Array(count),sum=new Float64Array(count),at=start.slice(0,nxy);
  for(let p=0;p<n;p++)if(ore(p)){const id=m.ids?m.ids[p]:p,c=id%nxy,k=(id-c)/nxy,q=at[c]++;bank[q]=k;sum[q]=(q>start[c]?sum[q-1]:0)+Math.fround(v[p]);if(k<k0)k0=k;if(k>k1)k1=k;}
  /* até a cota z, na coluna c: bancos de minério (com a fração do banco em que z cai) e a soma dos teores */
  const upTo=(c,z,metal)=>{
    const u=(z-m.oz)/m.dz,a=start[c],b=start[c+1];if(u<=0||a===b)return 0;
    const k=u>=m.nz?m.nz:Math.floor(u);let q=a,h=b;while(q<h){const w=q+h>>1;if(bank[w]<k)q=w+1;else h=w;}
    const f=q<b&&bank[q]===k?u-k:0,s=q>a?sum[q-1]:0;return metal?s+(f?f*(sum[q]-s):0):q-a+f;
  };
  return {type:'blocks',model:m,attr,count,zmin:count?m.oz+k0*m.dz:NaN,zmax:count?m.oz+(k1+1)*m.dz:NaN,
    column:(x,y)=>{const i=Math.floor((x-m.ox)/m.dx),j=Math.floor((y-m.oy)/m.dy);return i<0||j<0||i>=m.nx||j>=m.ny?-1:i+j*m.nx;},
    thickness:(c,lo,hi)=>m.dz*(upTo(c,hi)-upTo(c,lo)),metal:(c,lo,hi)=>m.dz*(upTo(c,hi,true)-upTo(c,lo,true))};
}
/* Sólido fechado: cotas em que a vertical de cada célula atravessa as faces, em pares. */
function crossings(mesh,L){
  const n=cells(L),lists=new Array(n),ex=L.sx*1.7e-6,ey=L.sy*2.3e-6,V=mesh.vertices;let open=0;
  for(const f of mesh.faces){
    const a=V[f[0]],b=V[f[1]],c=V[f[2]],det=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);if(!det)continue;
    const y0=(Math.min(a[1],b[1],c[1])-ey-L.y0)/L.sy-.5,y1=(Math.max(a[1],b[1],c[1])-ey-L.y0)/L.sy-.5,
      i0=Math.max(0,Math.ceil((Math.min(a[0],b[0],c[0])-ex-L.x0)/L.sx-.5)),i1=Math.min(L.nx-1,Math.floor((Math.max(a[0],b[0],c[0])-ex-L.x0)/L.sx-.5)),
      j0=Math.max(0,Math.ceil(Math.min(y0,y1))),j1=Math.min(L.ny-1,Math.floor(Math.max(y0,y1)));
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const x=L.x0+(i+.5)*L.sx+ex,y=L.y0+(j+.5)*L.sy+ey,u=((x-a[0])*(c[1]-a[1])-(c[0]-a[0])*(y-a[1]))/det,v=((b[0]-a[0])*(y-a[1])-(x-a[0])*(b[1]-a[1]))/det;
      if(u<0||v<0||u+v>1)continue;const q=i+j*L.nx;(lists[q]||(lists[q]=[])).push(a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]));
    }
  }
  for(let q=0;q<n;q++)if(lists[q]){lists[q].sort((a,b)=>a-b);if(lists[q].length%2){open++;lists[q].pop();}}
  return {lists,open};
}
function solidOre(mesh,L){
  const {lists,open}=crossings(mesh,L);let zmin=Infinity,zmax=-Infinity;for(const p of mesh.vertices){if(p[2]<zmin)zmin=p[2];if(p[2]>zmax)zmax=p[2];}
  return {type:'solid',open,zmin,zmax,lists,thickness:(c,lo,hi)=>{const l=lists[c];if(!l)return 0;let h=0;for(let i=0;i<l.length;i+=2){const a=l[i]>lo?l[i]:lo,b=l[i+1]<hi?l[i+1]:hi;if(b>a)h+=b-a;}return h;},metal:()=>0};
}
/* Volumes escavados: entre o terreno e a cava, na cava inteira e só dentro da fatia [zb, zt].
   column: coluna do minério de cada célula (−1 = fora). */
function volumes(L,pit,ground,ore,column,zb,zt){
  const area=Math.abs(L.sx*L.sy),all={total:0,ore:0,metal:0},cut={total:0,ore:0,metal:0};let missing=0,bottom=Infinity;
  for(let c=0;c<pit.length;c++){
    const p=pit[c];if(p!==p)continue;const t=ground[c];if(t!==t){missing++;continue;}if(p<bottom)bottom=p;if(p>=t)continue;
    const o=ore&&(column?column[c]:c),a=p>zb?p:zb,b=t<zt?t:zt;
    all.total+=t-p;if(b>a)cut.total+=b-a;
    if(!ore||o<0)continue;const h=ore.thickness(o,p,t);if(!(h>0))continue;
    all.ore+=h;all.metal+=ore.metal(o,p,t);if(b>a){cut.ore+=ore.thickness(o,a,b);cut.metal+=ore.metal(o,a,b);}
  }
  for(const v of [all,cut]){v.grade=v.ore>0?v.metal/v.ore:NaN;v.total*=area;v.ore*=area;v.metal*=area;v.waste=Math.max(0,v.total-v.ore);}
  return {all,cut,missing:missing*area,bottom};
}
/* Relação estéril/minério: em massa com as duas densidades, em volume sem elas. */
function ratio(v,oreDensity,wasteDensity){
  const mass=oreDensity>0&&wasteDensity>0;if(!(v.ore>0))return {value:NaN,mass};
  return {value:v.waste/v.ore*(mass?wasteDensity/oreDensity:1),mass};
}

/* ---------------------------------------------------------------- contornos -- */
/* Linhas de nível fechadas (NaN conta como acima do nível). keep(c): descarta trechos por célula. */
function contours(z,L,level,keep){
  const next=new Map(),nx=L.nx,ny=L.ny,pt=new Map(),W=nx+2,val=(i,j)=>{if(i<0||j<0||i>=nx||j>=ny)return Infinity;const v=z[i+j*nx];return v===v?v:Infinity;};
  const edge=(i,j,h,a,b)=>{const k=((i+1)+(j+1)*W)*2+h;if(!pt.has(k)){let t=a===Infinity?1:b===Infinity?0:(level-a)/(b-a);t=t<0?0:t>1?1:t;
    pt.set(k,{x:L.x0+(i+.5+(h?0:t))*L.sx,y:L.y0+(j+.5+(h?t:0))*L.sy,i,j,out:a===Infinity||b===Infinity});}return k;};
  for(let j=-1;j<ny;j++)for(let i=-1;i<nx;i++){
    const a=val(i,j),b=val(i+1,j),c=val(i+1,j+1),d=val(i,j+1),m=(a<level?1:0)|(b<level?2:0)|(c<level?4:0)|(d<level?8:0);if(!m||m===15)continue;
    const B=()=>edge(i,j,0,a,b),R=()=>edge(i+1,j,1,b,c),T=()=>edge(i,j+1,0,d,c),F=()=>edge(i,j,1,a,d),s=[];
    if(m===1)s.push([F(),B()]);else if(m===2)s.push([B(),R()]);else if(m===3)s.push([F(),R()]);else if(m===4)s.push([R(),T()]);
    else if(m===5)s.push([F(),B()],[R(),T()]);else if(m===6)s.push([B(),T()]);else if(m===7)s.push([F(),T()]);else if(m===8)s.push([T(),F()]);
    else if(m===9)s.push([T(),B()]);else if(m===10)s.push([B(),R()],[T(),F()]);else if(m===11)s.push([T(),R()]);else if(m===12)s.push([R(),F()]);
    else if(m===13)s.push([R(),B()]);else s.push([B(),F()]);
    for(const [p,q] of s)next.set(p,q);
  }
  const out=[];
  while(next.size){const start=next.keys().next().value,loop=[];let k=start;while(next.has(k)){loop.push(pt.get(k));const q=next.get(k);next.delete(k);k=q;}
    out.push({points:loop,closed:k===start&&loop.length>2});}
  if(!keep)return out;
  const parts=[];
  for(const {points,closed} of out){const P=closed?[...points,points[0]]:points;let run=[];
    for(const p of P){const ok=keep(Math.max(0,Math.min(nx-1,p.i))+Math.max(0,Math.min(ny-1,p.j))*nx,p);if(ok)run.push(p);else{if(run.length>1)parts.push({points:run,closed:false});run=[];}}
    if(run.length>1)parts.push({points:run,closed:closed&&run.length===P.length});}
  return parts;
}
/* Onde a cava encontra o minério: em cada ponto de parede ou de piso vale a cota da própria cava
   ali, e exposed(c,z) diz se há minério nessa cota. A linha é o limite entre o que a cava corta em
   minério e em estéril; a borda da cava e a interseção com o terreno não entram nela.
   within(z): só a parte da cava nessas cotas (fatia). */
function oreEdge(L,pit,ground,exposed,within){
  const f=new Float32Array(cells(L));let ore=0;
  for(let c=0;c<f.length;c++){const p=pit[c];if(!(p<ground[c])||within&&!within(p)){f[c]=NaN;continue;}const o=!!exposed(c,p);f[c]=o?0:1;if(o)ore++;}
  return {ore,lines:ore?contours(f,L,.5,(c,p)=>!p.out):[]};
}
/* Corte horizontal de uma malha fechada: anéis de [x,y]. */
function meshSection(mesh,z){
  const V=mesh.vertices,n=V.length,links=new Map(),pt=new Map();
  const cross=(a,b)=>{const lo=Math.min(a,b),hi=Math.max(a,b),k=lo*n+hi;if(!pt.has(k)){const p=V[lo],q=V[hi],t=(z-p[2])/(q[2]-p[2]);pt.set(k,[p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])]);}return k;};
  const link=(a,b)=>{const l=links.get(a);l?l.push(b):links.set(a,[b]);};
  for(const f of mesh.faces){
    const u=f.map(i=>V[i][2]>=z),s=u[0]+u[1]+u[2];if(!s||s===3)continue;const o=s===1?u.indexOf(true):u.indexOf(false),a=cross(f[o],f[(o+1)%3]),b=cross(f[o],f[(o+2)%3]);
    if(a!==b){link(a,b);link(b,a);}
  }
  const out=[];
  for(const start of links.keys()){let k=start;const loop=[];
    while(links.get(k)?.length){loop.push(pt.get(k));const q=links.get(k).pop(),back=links.get(q),i=back.indexOf(k);if(i>=0)back.splice(i,1);k=q;}
    if(loop.length>2)out.push(loop);}
  return out;
}
/* Contorno de uma máscara pelos lados das células: anéis de [i,j] nos cantos do reticulado. */
function maskOutline(mask,nx,ny){
  const from=new Map(),on=(i,j)=>i>=0&&j>=0&&i<nx&&j<ny&&!!mask[i+j*nx],W=nx+1,add=(a,b,c,d)=>{const k=a+b*W,l=from.get(k);l?l.push(c+d*W):from.set(k,[c+d*W]);};
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){if(!on(i,j))continue;
    if(!on(i,j-1))add(i,j,i+1,j);if(!on(i+1,j))add(i+1,j,i+1,j+1);if(!on(i,j+1))add(i+1,j+1,i,j+1);if(!on(i-1,j))add(i,j+1,i,j);}
  const out=[];
  for(const start of from.keys()){while(from.get(start)?.length){const loop=[];let k=start;while(from.get(k)?.length){loop.push([k%W,Math.floor(k/W)]);k=from.get(k).pop();}
    out.push(loop.filter((p,i)=>{const a=loop[(i+loop.length-1)%loop.length],b=loop[(i+1)%loop.length];return (p[0]-a[0])*(b[1]-p[1])!==(p[1]-a[1])*(b[0]-p[0]);}));}}
  return out;
}
/* Projeção em planta do minério que existe dentro da fatia. */
function blockProjection(ore,zb,zt){const m=ore.model,mask=new Uint8Array(m.nx*m.ny);for(let c=0;c<mask.length;c++)mask[c]=ore.thickness(c,zb,zt)>1e-6?1:0;
  return maskOutline(mask,m.nx,m.ny).map(l=>l.map(([i,j])=>[m.ox+i*m.dx,m.oy+j*m.dy]));}
function solidProjection(ore,L,zb,zt){
  const n=cells(L),f=new Float32Array(n).fill(1),on=c=>ore.thickness(c,zb,zt)>1e-6?1:0,m=Uint8Array.from({length:n},(_,c)=>on(c));
  for(let j=0;j<L.ny;j++)for(let i=0;i<L.nx;i++){let s=0;for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){const x=i+a,y=j+b;if(x>=0&&y>=0&&x<L.nx&&y<L.ny)s+=m[x+y*L.nx];}f[i+j*L.nx]=1-s/9;}
  return contours(f,L,.5).map(l=>l.points.map(p=>[p.x,p.y]));
}
/* Limite do minério numa bancada k do modelo de blocos. */
function blockSection(ore,k){const m=ore.model,nxy=m.nx*m.ny,mask=new Uint8Array(nxy);if(k<0||k>=m.nz)return [];const lo=m.oz+k*m.dz;
  for(let c=0;c<nxy;c++)mask[c]=ore.thickness(c,lo,lo+m.dz)>1e-6*m.dz?1:0;return maskOutline(mask,m.nx,m.ny).map(l=>l.map(([i,j])=>[m.ox+i*m.dx,m.oy+j*m.dy]));}
/* Bloco visto no corte: por baixo do plano olhando de cima, por cima dele olhando de baixo. */
function blockLevel(m,z,below){const u=(z-m.oz)/m.dz,k=below?Math.floor(u+1e-9):Math.ceil(u-1e-9)-1;return k>=0&&k<m.nz?k:-1;}

/* ------------------------------------------------------------------- casca -- */
/* Pinta rocha cortada e casca da cava. from: 'top' (olhando para baixo a partir de zt) ou
   'bottom' (olhando para cima a partir de zb). exposed(c,z): cor [r,g,b] do minério que a cava
   corta naquele ponto, ou null. Devolve RGBA; alfa 0 = nada a cobrir. */
function shell(L,pit,ground,{from,zb,zt,light,exposed,onlyDug=false}){
  const n=cells(L),px=new Uint8ClampedArray(4*n),top=from!=='bottom',nx=L.nx,rock=light?[206,202,196]:[190,187,182],tone=top?[226,205,170]:[176,196,214],deep=top?[150,128,100]:[96,122,148],range=Math.max(1,zt-zb);
  const paint=(q,r,g,b,a)=>{px[q]=r;px[q+1]=g;px[q+2]=b;px[q+3]=a;};
  for(let j=0,c=0;j<L.ny;j++)for(let i=0;i<nx;i++,c++){
    const p=pit[c],t=ground?ground[c]:p,q=4*c,dug=ground?p<t:Number.isFinite(p);
    if(onlyDug&&!dug)continue;
    if(top){if(t>zt&&!(dug&&p<=zt+.01)){paint(q,...rock,255);continue;}if(!dug)continue;}
    else{if(!(t>zb))continue;if(!dug||p>zt){paint(q,...rock,235);continue;}}
    if(p<zb-.01){if(top)paint(q,112,98,82,255);else paint(q,250,252,253,255);continue;}
    const e=i+1<nx&&pit[c+1]===pit[c+1]?pit[c+1]:p,w=i>0&&pit[c-1]===pit[c-1]?pit[c-1]:p,s=j+1<L.ny&&pit[c+nx]===pit[c+nx]?pit[c+nx]:p,o=j>0&&pit[c-nx]===pit[c-nx]?pit[c-nx]:p;
    const gx=(e-w)/(2*L.sx),gy=(s-o)/(2*L.sy),l=(gx*.5-gy*.5+.7071)/Math.sqrt(1+gx*gx+gy*gy),k=.42+.75*Math.max(0,Math.min(1.15,l)),d=Math.max(0,Math.min(1,top?(zt-p)/range:(p-zb)/range))*.55;
    const o3=exposed&&exposed(c,p),mix=o3?.62:0,ch=h=>((tone[h]*(1-d)+deep[h]*d)*(1-mix)+(o3?o3[h]*mix:0))*k;
    paint(q,ch(0),ch(1),ch(2),top?255:225);
  }
  return px;
}
/* Onde a trajetória do furo cruza a cota e o trecho dela dentro da fatia. */
function holeAt(trace,z){
  for(let i=1;i<trace.length;i++){const a=trace[i-1],b=trace[i];if((a.z-z)*(b.z-z)>0||a.z===b.z)continue;const t=(z-a.z)/(b.z-a.z);return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,md:a.md+(b.md-a.md)*t};}
  return null;
}
function holeWithin(trace,zb,zt){
  const out=[];let run=[];
  for(let i=1;i<trace.length;i++){const a=trace[i-1],b=trace[i],dz=b.z-a.z;let t0=0,t1=1;
    if(dz){const u=(zb-a.z)/dz,v=(zt-a.z)/dz;t0=Math.max(0,Math.min(u,v));t1=Math.min(1,Math.max(u,v));}else if(a.z<zb||a.z>zt)t1=-1;
    if(t1<=t0){if(run.length)out.push(run);run=[];continue;}
    const at=t=>[a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t];if(!run.length)run.push(at(t0));run.push(at(t1));if(t1<1){out.push(run);run=[];}}
  if(run.length)out.push(run);return out;
}
root.GeoMineCavaSliceCore=Object.freeze({topLevel,bottomLevel,surface,skirted,signature,sample,blockOre,solidOre,volumes,ratio,contours,meshSection,oreEdge,maskOutline,blockSection,blockProjection,solidProjection,blockLevel,shell,holeAt,holeWithin});
})(typeof window!=='undefined'?window:globalThis);
