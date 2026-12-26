/* GeoMine — atributos de um modelo de blocos dentro de um sólido (núcleo sem interface, usado
   também nos testes). Bloco na borda conta só a parte que está dentro: o sólido é cortado por
   verticais, n × n por bloco, e em cada uma a altura dentro do bloco é exata.
   Pedido de 23/12/2026: "se tiver um modelo de blocos carregado, eu consigo ver os atributos
   daquele sólido … todos os atributos do modelo de blocos". */
(function(root){
'use strict';
const PER=4,MAXV=6e6;
/* Verticais do sólido sobre a malha L {x0,y0,sx,sy,nx,ny}: cotas de entrada e saída em ordem.
   shape: {triangles(cb)} ou {boxes:[{x,y,z,dx,dy,dz}]}. */
function columns(shape,L){
  const n=L.nx*L.ny,count=new Uint32Array(n+1),ex=L.sx*1.7e-5,ey=L.sy*2.3e-5;
  const scan=hit=>{
    if(shape.boxes){
      for(const b of shape.boxes){
        const i0=Math.max(0,Math.ceil((b.x-b.dx/2-L.x0)/L.sx-.5)),i1=Math.min(L.nx-1,Math.ceil((b.x+b.dx/2-L.x0)/L.sx-.5)-1),j0=Math.max(0,Math.ceil((b.y-b.dy/2-L.y0)/L.sy-.5)),j1=Math.min(L.ny-1,Math.ceil((b.y+b.dy/2-L.y0)/L.sy-.5)-1);
        for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){hit(i+j*L.nx,b.z-b.dz/2);hit(i+j*L.nx,b.z+b.dz/2);}
      }
      return;
    }
    shape.triangles((a,b,c)=>{
      const det=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);if(!det)return;
      const i0=Math.max(0,Math.ceil((Math.min(a[0],b[0],c[0])-ex-L.x0)/L.sx-.5)),i1=Math.min(L.nx-1,Math.floor((Math.max(a[0],b[0],c[0])-ex-L.x0)/L.sx-.5)),
        j0=Math.max(0,Math.ceil((Math.min(a[1],b[1],c[1])-ey-L.y0)/L.sy-.5)),j1=Math.min(L.ny-1,Math.floor((Math.max(a[1],b[1],c[1])-ey-L.y0)/L.sy-.5));
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
        const x=L.x0+(i+.5)*L.sx+ex,y=L.y0+(j+.5)*L.sy+ey,u=((x-a[0])*(c[1]-a[1])-(c[0]-a[0])*(y-a[1]))/det,v=((b[0]-a[0])*(y-a[1])-(x-a[0])*(b[1]-a[1]))/det;
        if(u<0||v<0||u+v>1)continue;
        // O pequeno deslocamento resolve as diagonais comuns. Para testar centros de bloco,
        // a cota é a do ponto original no plano da face selecionada.
        const du=L.centerHeights?(ex*(c[1]-a[1])-(c[0]-a[0])*ey)/det:0;
        const dv=L.centerHeights?((b[0]-a[0])*ey-ex*(b[1]-a[1]))/det:0;
        hit(i+j*L.nx,a[2]+(u-du)*(b[2]-a[2])+(v-dv)*(c[2]-a[2]));
      }
    });
  };
  scan(c=>{count[c+1]++;});for(let c=0;c<n;c++)count[c+1]+=count[c];
  const z=L.centerHeights?new Float64Array(count[n]):new Float32Array(count[n]),at=count.slice(0,n);scan((c,v)=>{z[at[c]++]=v;});
  let open=0,area=0;
  for(let c=0;c<n;c++){const a=count[c],b=count[c+1];if(b===a)continue;area++;if(b-a>1)z.subarray(a,b).sort();if((b-a)%2)open++;}
  let volume=0;for(let c=0;c<n;c++)for(let p=count[c];p+1<count[c+1];p+=2)volume+=z[p+1]-z[p];
  return {L,start:count,z,open,area,volume:volume*L.sx*L.sy};
}
/* Altura dentro do sólido entre za e zb na vertical c. */
function height(C,c,za,zb){let h=0;for(let p=C.start[c],e=C.start[c+1];p+1<e;p+=2){if(C.z[p]>=zb)break;h+=Math.max(0,Math.min(zb,C.z[p+1])-Math.max(za,C.z[p]));}return h;}
/* Partes do modelo regular (GeoMineBlockModel) dentro do sólido: {index,volume}. Fora das
   restrições do modelo o volume é contado à parte. */
function regular(m,shape,box){
  const clip=(lo,hi,o,d,n)=>[Math.max(0,Math.floor((lo-o)/d-1e-9)),Math.min(n-1,Math.ceil((hi-o)/d+1e-9)-1)],
    [i0,i1]=clip(box.x0,box.x1,m.ox,m.dx,m.nx),[j0,j1]=clip(box.y0,box.y1,m.oy,m.dy,m.ny);
  if(i1<i0||j1<j0)return {index:[],volume:[],excluded:0,open:0,solid:NaN};
  const w=i1-i0+1,h=j1-j0+1;let per=PER;while(per>1&&w*h*per*per>MAXV)per--;
  const C=columns(shape,{x0:m.ox+i0*m.dx,y0:m.oy+j0*m.dy,sx:m.dx/per,sy:m.dy/per,nx:w*per,ny:h*per}),cell=m.dx*m.dy/per/per,index=[],volume=[],zs=new Float64Array(m.nz),at=m.ids?root.GeoMineBlockModel.locator(m):c=>c;let excluded=0;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    zs.fill(0);let any=false;
    for(let v=0;v<per;v++)for(let u=0;u<per;u++){const c=i*per+u+(j*per+v)*w*per;
      for(let p=C.start[c],e=C.start[c+1];p+1<e;p+=2){const a=C.z[p],b=C.z[p+1];
        for(let k=Math.max(0,Math.floor((a-m.oz)/m.dz)),k1=Math.min(m.nz-1,Math.floor((b-m.oz)/m.dz));k<=k1;k++){const lo=m.oz+k*m.dz,d=Math.min(b,lo+m.dz)-Math.max(a,lo);if(d>0){zs[k]+=d;any=true;}}}}
    if(any)for(let k=0;k<m.nz;k++)if(zs[k]>1e-9){const l=at(i+i0+(j+j0)*m.nx+k*m.nx*m.ny),q=zs[k]*cell;if(l<0||m.mask&&!m.mask[l])excluded+=q;else{index.push(l);volume.push(q);}}
  }
  return {index,volume,excluded,open:C.open,solid:C.volume};
}
/* O mesmo para blocos soltos (modelo importado, com sub-blocos): list de {x,y,z,dx,dy,dz}. */
function loose(list,shape,box){
  const near=[];let min=[Infinity,Infinity],x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  list.forEach((b,i)=>{if(b.x+b.dx/2<=box.x0||b.x-b.dx/2>=box.x1||b.y+b.dy/2<=box.y0||b.y-b.dy/2>=box.y1)return;near.push(i);min=[Math.min(min[0],b.dx),Math.min(min[1],b.dy)];
    x0=Math.min(x0,b.x-b.dx/2);x1=Math.max(x1,b.x+b.dx/2);y0=Math.min(y0,b.y-b.dy/2);y1=Math.max(y1,b.y+b.dy/2);});
  if(!near.length)return {index:[],volume:[],excluded:0,open:0,solid:NaN};
  let per=PER,f=1;const cells=()=>Math.ceil((x1-x0)/min[0]*per/f)*Math.ceil((y1-y0)/min[1]*per/f);while(per>1&&cells()>MAXV)per--;while(cells()>MAXV)f*=1.5;
  const sx=min[0]/per*f,sy=min[1]/per*f,C=columns(shape,{x0,y0,sx,sy,nx:Math.ceil((x1-x0)/sx-1e-6),ny:Math.ceil((y1-y0)/sy-1e-6)}),L=C.L,index=[],volume=[];
  for(const n of near){const b=list[n],i0=Math.max(0,Math.ceil((b.x-b.dx/2-x0)/sx-.5-1e-6)),i1=Math.min(L.nx-1,Math.ceil((b.x+b.dx/2-x0)/sx-.5-1e-6)-1),j0=Math.max(0,Math.ceil((b.y-b.dy/2-y0)/sy-.5-1e-6)),j1=Math.min(L.ny-1,Math.ceil((b.y+b.dy/2-y0)/sy-.5-1e-6)-1);
    let h=0,q=0;for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){q++;h+=height(C,i+j*L.nx,b.z-b.dz/2,b.z+b.dz/2);}
    if(q&&h>1e-9){index.push(n);volume.push(h/q*b.dx*b.dy);}}
  return {index,volume,excluded:0,open:C.open,solid:C.volume};
}
/* Resumo dos atributos. attrs: [{name,kind:'num'|'cat',value(i),label?(v)}]; density: número ou
   função(i); cutoff: {attr,value}. Teor médio ponderado pela massa (pelo volume sem densidade). */
function summary(part,attrs,o={}){
  const dens=typeof o.density==='function'?o.density:o.density>0?()=>o.density:null,cutAttr=o.cutoff&&Number.isFinite(o.cutoff.value)?attrs.find(a=>a.name===o.cutoff.attr):null;
  const corte=cutAttr?Math.fround(o.cutoff.value):NaN; // atributos gravados em 32 bits: teor igual ao corte entra
  const all={blocks:0,volume:0,mass:0,noDensity:0},keep=[],out={all,cut:null,attrs:[]};
  for(let q=0;q<part.index.length;q++){
    const i=part.index[q],v=part.volume[q],d=dens?dens(i):NaN,ok=!cutAttr||Math.fround(cutAttr.value(i))>=corte;
    all.blocks++;all.volume+=v;if(d>0)all.mass+=v*d;else if(dens)all.noDensity+=v;
    if(ok)keep.push([i,v,dens?(d>0?v*d:0):NaN]);
  }
  const sum=k=>keep.reduce((a,r)=>a+r[k],0);if(cutAttr)out.cut={blocks:keep.length,volume:sum(1),mass:dens?sum(2):NaN};if(!dens)all.mass=NaN;
  const base=cutAttr?out.cut:all;
  for(const a of attrs){
    if(a.kind==='cat'){
      const by=new Map();for(const [i,v,t] of keep){const k=a.value(i),e=by.get(k)||{key:k,label:a.label?a.label(k):String(k),blocks:0,volume:0,mass:0};e.blocks++;e.volume+=v;e.mass+=t;by.set(k,e);}
      const rows=[...by.values()].sort((x,y)=>y.volume-x.volume);for(const r of rows){r.share=base.volume?r.volume/base.volume:0;if(!dens)r.mass=NaN;}
      out.attrs.push({name:a.name,kind:'cat',rows});continue;
    }
    let n=0,w=0,s=0,vol=0,min=Infinity,max=-Infinity;for(const [i,v,t] of keep){const x=a.value(i);if(!Number.isFinite(x))continue;const p=dens?t:v;n++;vol+=v;w+=p;s+=p*x;if(x<min)min=x;if(x>max)max=x;}
    out.attrs.push({name:a.name,kind:'num',blocks:n,volume:vol,mean:w>0?s/w:NaN,min:n?min:NaN,max:n?max:NaN});
  }
  return out;
}
root.GeoMineSolidAttributesCore=Object.freeze({columns,height,regular,loose,summary});
})(typeof window!=='undefined'?window:globalThis);
