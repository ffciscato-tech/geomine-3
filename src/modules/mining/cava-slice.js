/* GeoMine — aba Cava: fatia entre duas cotas, com a relação estéril/minério ao vivo.
   Pedido de 23/12/2026: ver a planta cortada (de cima para baixo e de baixo para cima), com a
   projeção do corpo de minério, dos blocos e dos furos, e acompanhar a relação estéril/minério
   enquanto se arrasta a crista ou o pé. Liga e desliga: o resto da aba Cava fica como está.
   O motor chama pinta() a cada quadro, também na prévia do arrasto; o cálculo fica em
   cava-slice-core.js. A escolha do minério e das cotas acompanha o desenho (d.fatia).
   INTERSEÇÕES AO VIVO, com ou sem a fatia (23/12/2026: "sempre que arrastar a intersecção deve ser
   atualizada com o MDT e com o corpo de minério/modelo de blocos"): durante o arrasto o contato com
   o terreno é refeito a cada quadro no lugar da linha publicada, que volta assim que é recalculada;
   e a linha cava × minério aparece sempre que o corpo ou os blocos estão visíveis. */
(function(root){
'use strict';
if(!root.document)return;
const K=root.GeoMineCavaSliceCore,SETTLE=160;
let on=false,bar=null,cur=null,world=null,view=null,busyUntil=0,settle=0,frame=0,drag=null,shownKey='',live=null,liveView=null;
const cava=()=>root.CCMGISCava2,api=()=>cava()?.frame?.()?.contentWindow?.__api||null,doc=()=>cava()?.frame?.()?.contentDocument||null;
const design=()=>{const s=cava()?.state;return s?.desenhos?.find(d=>d.id===s.desenhoId)||null;};
const raster=d=>d?.mdtId==null?null:(S.rasters||[]).find(r=>String(r.id)===String(d.mdtId)&&r.d?.z)||null;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>{const t=String(v??'').trim();return t?root.GeoMineCompositing.number(t):NaN;};
const fmt=(v,n=0)=>Number.isFinite(v)?v.toLocaleString('pt-BR',{minimumFractionDigits:n,maximumFractionDigits:n}):'—';
const level=v=>fmt(v,Math.abs(v-Math.round(v))<1e-6?0:1);
const rgb=h=>{const n=parseInt(String(h||'#768696').slice(1),16);return [n>>16&255,n>>8&255,n&255];};
const convert=(from,to)=>!from||!to||from===to?null:(x,y)=>reproj(from,to,x,y);

/* ---------------------------------------------------------------- minério -- */
const models=()=>(root.GeoMineModeling?.state?.().blocks||[]).filter(m=>ArrayBuffer.isView(Object.values(m.vals||{})[0]));
const solids=()=>(root.GeoMineGeology?.meshes?.list?.()||[]).filter(m=>m.topology?.closedSolid);
const grades=m=>m.attrs.filter(a=>!/_(kv|ke|slope|ns|nh|dmin|davg|classe)$/.test(a.name)).map(a=>a.name);
const modelLayer=m=>{const v=root.GeoMineGeology?.blockViews;return v&&(S.layers||[]).find(L=>v.isLayer(L)&&v.modelOf(L)===m);};
function chosen(d){
  const f=d.fatia||{},ms=models(),ss=solids(),active=root.GeoMineModeling?.state?.().activeBlock;
  const model=f.blocos===''?null:ms.find(m=>m.id===f.blocos)||ms.find(m=>m.id===active)||ms[0]||null;
  // "Corpo · Solo", nome dado pelo Corpo por litologia, não diz que é minério: vale o que vem depois do ponto
  const solid=f.corpo===''?null:ss.find(m=>m.id===f.corpo)||ss.find(m=>/min[eé]r|ore|corpo|teor/i.test(m.name.replace(/^Corpo · /,'')))||(ss.length===1?ss[0]:null);
  const names=model?grades(model):[],attr=names.includes(f.teor)?f.teor:names.includes(model?.colorBy)?model.colorBy:names[0]||'';
  return {ms,ss,model:attr?model:null,solid,names,attr,cutoff:num(f.corte),by:f.por==='corpo'&&solid||!attr?'corpo':'blocos',oreDensity:num(f.dMin),wasteDensity:num(f.dEst)};
}
function holesOf(crs,attr,layers){
  if(!layers.length||!root.GeoMineModeling)return {layers,list:[],column:''};
  const holes=root.GeoMineModeling.holesOf(layers).filter(h=>h.trace.length>1),C=root.GeoMineCompositing,conv=convert(S.workCRS,crs),key=s=>String(s).toLowerCase().replace(/[^a-z0-9]/g,''),
    tables=C.tables(holes).filter(t=>t.numeric.length).sort((a,b)=>(b.role==='assay')-(a.role==='assay')),a=key(attr),
    pick=tables.flatMap(t=>t.numeric.map(c=>({table:t.name,name:c.name})))
      .sort((p,q)=>(key(q.name)&&a.includes(key(q.name)))-(key(p.name)&&a.includes(key(p.name))))[0];
  return {layers,column:pick?.name||'',list:holes.map(h=>{
    const t=pick&&h.tables.find(t=>t.name===pick.table),c=t?t.columns.indexOf(pick.name):-1,i=t?t.columns.indexOf(t.map.from):-1,j=t?t.columns.indexOf(t.map.to):-1;
    return {id:h.id,trace:conv?h.trace.map(p=>{const q=conv(p.x,p.y);return {...p,x:q[0],y:q[1]};}):h.trace,
      rows:c<0?[]:t.rows.map(r=>[C.number(r[i]),C.number(r[j]),C.number(r[c])]).filter(r=>r[1]>r[0]&&Number.isFinite(r[2]))};})};
}
/* Tudo o que não muda enquanto se arrasta: fontes, limites e furos. Refeito a cada sincronização. */
const cache={};
function memo(name,key,make){const e=cache[name];if(e&&e.key.length===key.length&&key.every((v,i)=>Object.is(v,e.key[i])))return e.value;const value=make();cache[name]={key,value};return value;}
const bodyMesh=(solid,crs)=>memo('mesh',[solid.id,solid.vertices,crs,S.workCRS],()=>{const w=root.GeoMineGeology.meshes.getWorkMesh(solid.id),v=convert(S.workCRS,crs);return v?{...w,vertices:w.vertices.map(p=>[...v(p[0],p[1]),p[2]])}:w;});
function shellLevels(st,designs,base,mesh,blocks,surfaceFloor){
  let floor=surfaceFloor??Infinity;if(mesh)for(const p of mesh.vertices)floor=Math.min(floor,p[2]);if(blocks?.count)floor=Math.min(floor,blocks.zmin);
  for(const q of designs)for(const a of q.aneis)floor=Math.min(floor,a.z+base);
  const ground=+(st?.mxAbs??st?.mx),top=K.topLevel(ground),bottom=Number.isFinite(floor)?K.bottomLevel(floor):K.bottomLevel(+(st?.mnAbs??st?.mn));
  return {top,bottom};
}
function prepare(d){
  const R=raster(d),crs=d.crs||S.workCRS,c=chosen(d),B=root.GeoMineBlockModel,m=c.model,st=R._st||(R._st=rasterStats(R.d));
  const mesh=c.solid?bodyMesh(c.solid,crs):null;
  const blocks=m?memo('blocks',[m,m.vals[c.attr],m.mask,c.cutoff],()=>K.blockOre(m,c.attr,c.cutoff)):null;
  const {top,bottom}=shellLevels(st,pits(),+d.baseZ||0,mesh,blocks);
  const f=d.fatia||{},zt=Number.isFinite(f.zt)?f.zt:top,zb=Number.isFinite(f.zb)&&f.zb<zt?f.zb:Math.min(bottom,zt-1);
  const layer=m&&modelLayer(m),campaigns=[],holeKey=[crs,S.workCRS,c.attr];
  for(const L of S.layers||[]){
    if(!treeNodeShown({o:L})||!root.GeoMineGeology?.boreholePlan?.isLayer(L))continue;
    const features=(L.features||[]).filter(f=>f.boreholeTrace?.length>1&&featureVisible(L,f));
    if(!features.length)continue;
    campaigns.push({...L,features});holeKey.push(L,L.crs,L.features);
    for(const f of features)holeKey.push(f,f.boreholeTrace,f.boreholeTables);
  }
  const holes=memo('holes',holeKey,()=>holesOf(crs,c.attr,campaigns));
  const hidden=new Set();if(layer)hidden.add(layer.id);if(c.solid)for(const L of root.GeoMineGeology.meshes.views(c.solid))hidden.add(L.id);
  return {...c,d,R,crs,mesh,blocks,holes,hidden,contact:contactStyle(d),showBlocks:!!layer&&treeNodeShown({o:layer}),blockStyle:layer?root.GeoMineGeology.blockViews.data(m):null,
    blockOpacity:layer?Number(layer.sym?.opacity??1):1,showSolid:c.solid?.visible!==false,
    palette:m?(m.palette[c.attr]||(m.palette[c.attr]=B.palette(m,c.attr))):null,lo:Math.min(bottom,zb),hi:Math.max(top,zt),top,bottom,zt,zb,side:f.lado==='baixo'?'baixo':'cima',lock:!!f.juntas,
    conv:m?convert(crs,m.crs||S.workCRS):null,back:m?convert(m.crs||S.workCRS,crs):null};
}
const groundOf=c=>{const g=c.R.d,to=c.R.crs||g.crs||S.workCRS,v=convert(c.crs,to);return v?(x,y)=>{const q=v(x,y);return sampleZbil(g,q[0],q[1]);}:(x,y)=>sampleZbil(g,x,y);};
function pits(kind='cava'){const A=api();return A?A.alvos().filter(k=>A.tipoDe(k)===kind).map(k=>A.objs[k]?.design).filter(q=>q?.aneis?.length):[];}

/* ---------------------------------------------------- volumes (reticulado fixo) -- */
/* O reticulado não muda durante o arrasto, para o número não oscilar por amostragem. */
function gridFor(ds){
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;const add=p=>{if(p.x<x0)x0=p.x;if(p.x>x1)x1=p.x;if(p.y<y0)y0=p.y;if(p.y>y1)y1=p.y;};
  for(const d of ds){d.aneis[d.aneis.length-1].P.forEach(add);for(const c of d.corredores||[])(c.poly||[]).forEach(add);}
  const L=world?.L,inside=L&&x0>=L.x0&&y0>=L.y0&&x1<=L.x0+L.nx*L.sx&&y1<=L.y0+L.ny*L.sy;
  if(inside&&(x1-x0)*(y1-y0)>.45*L.nx*L.sx*L.ny*L.sy)return L;
  const mx=(x1-x0)*.08+1,my=(y1-y0)*.08+1,w=x1-x0+2*mx,h=y1-y0+2*my,raw=Math.sqrt(w*h/48000),
    s=[.1,.2,.25,.5,1,1.5,2,2.5,3,4,5,6,8,10,12,15,20,25,30,40,50].find(v=>v>=raw)||raw;
  const X=Math.floor((x0-mx)/s)*s,Y=Math.floor((y0-my)/s)*s;return {x0:X,y0:Y,sx:s,sy:s,nx:Math.ceil((x1+mx-X)/s),ny:Math.ceil((y1+my-Y)/s)};
}
const oreColumns=(c,L)=>Int32Array.from({length:L.nx*L.ny},(_,q)=>{let x=L.x0+(q%L.nx+.5)*L.sx,y=L.y0+(Math.floor(q/L.nx)+.5)*L.sy;if(c.conv)[x,y]=c.conv(x,y);return c.blocks.column(x,y);});
function measure(ds,sig){
  const c=cur,L=gridFor(ds),g=c.R.d;
  if(world?.L!==L||world.key!==c.d.id)world={key:c.d.id,L};
  const w=world;
  if(w.g!==g||w.gz!==g.z||w.crs!==c.crs){w.g=g;w.gz=g.z;w.crs=c.crs;w.ground=K.sample(L,groundOf(c));w.sig=null;}
  const byBody=c.by==='corpo',src=byBody?c.mesh:c.blocks;
  if(w.src!==src){w.src=src;w.ore=src?byBody?K.solidOre(c.mesh,L):c.blocks:null;w.col=src&&!byBody?oreColumns(c,L):null;w.done=null;}
  if(w.sig!==sig){w.pit=K.surface(ds,L,+c.d.baseZ||0);w.sig=sig;w.done=null;}
  const done=[c.zb,c.zt].join();if(w.done!==done){w.done=done;w.out=K.volumes(L,w.pit,w.ground,w.ore,w.col,c.zb,c.zt);w.rev=(w.rev||0)+1;}
  return w;
}

/* ------------------------------------------------------------------ pintura -- */
const plane=c=>c.side==='cima'?c.zt:c.zb,fromTop=c=>c.side==='cima';
function exposure(c,L){
  if(c.by==='corpo'||!c.blocks){if(!c.mesh)return null;const o=memo('viewSolid',[c.mesh,L.x0,L.y0,L.sx,L.nx,L.ny],()=>K.solidOre(c.mesh,L)),k=rgb(c.solid.color);
    return (q,z)=>{const l=o.lists[q];if(!l)return null;for(let i=0;i<l.length;i+=2)if(z>=l[i]&&z<=l[i+1])return k;return null;};}
  const m=c.model,v=m.vals[c.attr],nxy=m.nx*m.ny,B=root.GeoMineBlockModel,at=B.locator(m),cols=B.colorsOf(c.palette).map(rgb),cut=Number.isFinite(c.cutoff)?Math.fround(c.cutoff):-Infinity,
    col=memo('viewCols',[c.blocks,L.x0,L.y0,L.sx,L.nx,L.ny,c.crs],()=>oreColumns(c,L));
  return (q,z)=>{const a=col[q];if(a<0)return null;const k=Math.floor((z-m.oz)/m.dz-1e-6);if(k<0||k>=m.nz)return null;const l=at(a+k*nxy),t=l<0?NaN:v[l];if(!(Math.fround(t)>=cut)||m.mask&&!m.mask[l])return null;const s=B.slot(c.palette,t);return s<0?null:cols[s];};
}
/* Linha cava × minério no reticulado da tela. */
function oreLines(c,L,pit,ground,within){const e=exposure(c,L);return e?K.oreEdge(L,pit,ground,e,within).lines.map(smooth):[];}
/* Tira o degrau do reticulado da tela sem deslocar a linha (média com os vizinhos, 3 vezes). */
function smooth(e){
  let P=e.points;const n=P.length;if(n<5)return e;
  for(let t=0;t<3;t++)P=P.map((p,i)=>{if(!e.closed&&(i===0||i===n-1))return p;const a=P[(i+n-1)%n],b=P[(i+1)%n];return {x:(a.x+2*p.x+b.x)/4,y:(a.y+2*p.y+b.y)/4};});
  return {points:P,closed:e.closed};
}
const sheet=(name,w,h)=>{const e=sheet[name]||(sheet[name]=document.createElement('canvas'));if(e.width!==w||e.height!==h){e.width=w;e.height=h;}return e;};
function shellImage(name,L,pit,ground,options){
  const img=sheet(name,L.nx,L.ny);
  img.getContext('2d').putImageData(new ImageData(K.shell(L,pit,ground,options),L.nx,L.ny),0,0);
  return img;
}
function drawShell(f,img,px){
  f.ctx.imageSmoothingEnabled=true;f.ctx.imageSmoothingQuality='high';
  f.ctx.drawImage(img,0,0,img.width*px,img.height*px);
}
function picture(f,ds,sig){
  const c=cur,now=performance.now(),light=document.body.classList.contains('light'),
    pose=[f.W,f.H,f.escala,f.ox,f.oy].join('|'),key=[pose,sig,c.zb,c.zt,c.side,c.by,c.attr,c.cutoff,c.d.id,c.crs,light].join('|');
  if(view&&view.key===key&&view.g===c.R.d.z&&view.src===(c.by==='corpo'?c.mesh:c.blocks)&&(view.fine||now<busyUntil))return view;
  const moving=f.previa||view&&(view.pose!==pose||view.sig!==sig)&&now-view.at<SETTLE*2,px=moving?4:2,s=px/f.escala;
  const L={x0:-f.ox/f.escala,y0:f.oy/f.escala,sx:s,sy:-s,nx:Math.max(2,Math.ceil(f.W/px)),ny:Math.max(2,Math.ceil(f.H/px))};
  const far=convert(c.crs,c.R.crs||c.R.d.crs||S.workCRS),ground=memo('viewGround',[c.R.d,c.R.d.z,pose,px,c.crs],()=>K.sample(L,groundOf(c),far?8:1)),pit=K.surface(ds,L,+c.d.baseZ||0);
  const z=plane(c),img=shellImage('shell',L,pit,ground,{from:fromTop(c)?'top':'bottom',zb:c.zb,zt:c.zt,light,exposed:exposure(c,L)});
  const edge=K.contours(pit,L,z+(fromTop(c)?.01:0),(q,p)=>!p.out&&ground[q]>z).map(smooth),cut=K.skirted(pit,ds,L,+c.d.baseZ||0).map((v,i)=>v-ground[i]),
    meet=K.contours(cut,L,0,(q,p)=>!p.out&&ground[q]<=c.zt&&ground[q]>=c.zb).map(smooth),
    ore=oreLines(c,L,pit,ground,z=>z<=c.zt+.01&&z>=c.zb-.01);
  view={key,pose,sig,at:now,fine:!moving,px,L,img,edge,meet,ore,g:c.R.d.z,src:c.by==='corpo'?c.mesh:c.blocks};
  if(moving){busyUntil=now+SETTLE;clearTimeout(settle);settle=setTimeout(()=>{busyUntil=0;if(on)api()?.redesenha();},SETTLE+20);}
  return view;
}
/* Bancada do modelo no plano do corte: uma imagem de um ponto por bloco, esticada na planta. */
function blockSheet(c,w){
  const m=c.model,z=plane(c),k=K.blockLevel(m,z,!fromTop(c));if(k<0)return null;
  return memo('sheet',[m,m.vals[c.attr],c.blockStyle,c.blockOpacity,c.palette,c.cutoff,k,z,c.side,w.pit,w.ground,c.crs],()=>{
    const B=root.GeoMineBlockModel,v=m.vals[c.attr],cols=B.colorsOf(c.palette).map(rgb),img=document.createElement('canvas'),px=new Uint8ClampedArray(4*m.nx*m.ny),base=k*m.nx*m.ny,at=B.locator(m),L=w.L,on=new Uint8Array(m.nx*m.ny),ground=groundOf(c);
    for(let j=0,a=0;j<m.ny;j++)for(let i=0;i<m.nx;i++,a++){
      const id=at(base+a);if(id<0)continue;const t=v[id];if(!Number.isFinite(t)||!c.blockStyle.on[id])continue;const s=B.slot(c.palette,t);if(s<0)continue;
      let x=m.ox+(i+.5)*m.dx,y=m.oy+(j+.5)*m.dy;if(c.back)[x,y]=c.back(x,y);
      const p=Math.floor((x-L.x0)/L.sx),q=Math.floor((y-L.y0)/L.sy),n=p>=0&&q>=0&&p<L.nx&&q<L.ny?p+q*L.nx:-1,g=n>=0?w.ground[n]:ground(x,y);if(g<z)continue;
      const inside=n>=0&&w.pit[n]<z,ore=!(Math.fround(t)<Math.fround(c.cutoff)),r=4*((m.ny-1-j)*m.nx+i);
      const color=c.attr===m.colorBy?c.blockStyle.color(id):cols[s];
      on[a]=1;px[r]=color[0];px[r+1]=color[1];px[r+2]=color[2];px[r+3]=(ore?inside?255:97:inside?70:36)*c.blockOpacity;
    }
    img.width=m.nx;img.height=m.ny;img.getContext('2d').putImageData(new ImageData(px,m.nx,m.ny),0,0);return {img,on};
  });
}
function drawBlocks(f,c,w){
  const s=blockSheet(c,w);if(!s)return;const {ctx}=f,m=c.model,at=(x,y)=>{if(c.back)[x,y]=c.back(x,y);return [f.ox+x*f.escala,f.oy-y*f.escala];};
  const [ax,ay]=at(m.ox,m.oy+m.ny*m.dy),[bx,by]=at(m.ox+m.nx*m.dx,m.oy+m.ny*m.dy),[dx,dy]=at(m.ox,m.oy);
  ctx.save();ctx.transform((bx-ax)/m.nx,(by-ay)/m.nx,(dx-ax)/m.ny,(dy-ay)/m.ny,ax,ay);ctx.imageSmoothingEnabled=false;ctx.drawImage(s.img,0,0);ctx.restore();
  if(Math.min(m.dx,m.dy)*f.escala<7)return;
  ctx.save();
  const cell=Math.min(m.dx,m.dy)*f.escala;
  const label=m.planLabels&&m.planLabels.field!=='none'?
    root.GeoMineBlockLabels.painter(ctx,m,cell,1,c.blockOpacity):null;
  const benchStart=label?K.blockLevel(m,plane(c),!fromTop(c))*m.nx*m.ny:0,place=root.GeoMineBlockModel.locator(m);
  ctx.beginPath();
  for(let j=0,a=0;j<m.ny;j++)for(let i=0;i<m.nx;i++,a++){if(!s.on[a])continue;const x=ax+(bx-ax)*i/m.nx+(dx-ax)*(m.ny-1-j)/m.ny,y=ay+(dy-ay)*(m.ny-1-j)/m.ny+(by-ay)*i/m.nx,W=(bx-ax)/m.nx,H=(dy-ay)/m.ny;
    if(x>f.W||y>f.H||x+W<0||y+H<0)continue;ctx.rect(x,y,W,H);
    if(label)label(place(benchStart+a),...at(m.ox+(i+.5)*m.dx,m.oy+(j+.5)*m.dy));}
  ctx.globalAlpha=1;ctx.strokeStyle='rgba(20,28,36,'+(.5*c.blockOpacity)+')';ctx.lineWidth=.7;ctx.stroke();ctx.restore();
}
function rings(f,list,style,closed=true){
  const {ctx}=f;ctx.beginPath();
  for(const l of list)l.forEach((p,i)=>{const x=f.ox+(p.x??p[0])*f.escala,y=f.oy-(p.y??p[1])*f.escala;i?ctx.lineTo(x,y):ctx.moveTo(x,y);if(closed&&i===l.length-1)ctx.closePath();});
  ctx.setLineDash(style.dash||[]);ctx.lineJoin='round';ctx.lineCap=style.dash?'butt':'round';
  if(style.halo){ctx.strokeStyle=style.halo;ctx.lineWidth=style.width+2;ctx.stroke();}
  ctx.strokeStyle=style.color;ctx.lineWidth=style.width;ctx.stroke();ctx.setLineDash([]);
}
const CONTACT=cava().terrainContactStyle,ORE='#a8431c',ONPIT='#7a1fa2',TOP=[],BASE=[9,3,2,3],REACH=[5,3];
/* Limites do minério na fatia: no Topo, na Base e o máximo entre as duas cotas. Topo e Base seguem a
   mesma fonte da conta ("Contar minério por"): o corpo ou os blocos com teor acima do corte. */
function bodyLines(c){
  const level=(name,top)=>{
    const z=top?c.zt-1e-6:c.zb+1e-6;
    if(c.by==='corpo')return c.mesh&&c.showSolid?memo(name,[c.mesh,z],()=>K.meshSection(c.mesh,z)):[];
    return c.blocks&&c.showBlocks?memo(name,[c.blocks,z,c.crs],()=>K.blockSection(c.blocks,K.blockLevel(c.model,z,!top)).map(l=>c.back?l.map(p=>c.back(p[0],p[1])):l)):[];};
  return {top:level('sectionTop',true),base:level('sectionBase',false),...bodyReach(c)};
}
function bodyReach(c){
  if(c.mesh&&c.showSolid)return {all:memo('projection',[c.mesh,c.zb,c.zt],()=>{
    let b=[Infinity,Infinity,-Infinity,-Infinity];for(const p of c.mesh.vertices)b=[Math.min(b[0],p[0]),Math.min(b[1],p[1]),Math.max(b[2],p[0]),Math.max(b[3],p[1])];
    const s=Math.max((b[2]-b[0])/180,(b[3]-b[1])/180,.05),L={x0:b[0]-2*s,y0:b[1]-2*s,sx:s,sy:s,nx:Math.ceil((b[2]-b[0])/s)+4,ny:Math.ceil((b[3]-b[1])/s)+4};
    return K.solidProjection(memo('bodyColumns',[c.mesh],()=>K.solidOre(c.mesh,L)),L,c.zb,c.zt);})};
  if(!c.mesh&&c.blocks&&c.showBlocks)return {all:memo('blockProjection',[c.blocks,c.zb,c.zt,c.crs],()=>K.blockProjection(c.blocks,c.zb,c.zt).map(l=>c.back?l.map(p=>c.back(p[0],p[1])):l))};
  return {all:[]};
}
/* Furos: a projeção de toda a trajetória que passa na fatia, os trechos com minério na cor do teor
   e, no plano do corte, o ponto em que o furo cruza a cota. */
function holeMarks(c){
  const z=plane(c),C=root.GeoMineCompositing,cut=Math.fround(Number.isFinite(c.cutoff)?c.cutoff:c.palette?.breaks?.[0]??-Infinity),colour=v=>{if(!c.palette)return null;const s=root.GeoMineBlockModel.slot(c.palette,v);return s<0?null:root.GeoMineBlockModel.colorsOf(c.palette)[s];};
  return memo('holeMarks',[c.holes,c.zb,c.zt,c.side,c.cutoff,c.palette],()=>c.holes.list.map(h=>{
    const lines=K.holeWithin(h.trace,c.zb,c.zt),hit=K.holeAt(h.trace,z),ore=[];
    if(c.palette)for(const [a,b,v] of h.rows){if(!(Math.fround(v)>=cut))continue;const p=C.at(h.trace,a),q=C.at(h.trace,b),w=K.holeWithin([p,q],c.zb,c.zt),k=colour(v);if(k)for(const line of w)ore.push([k,line]);}
    const row=hit&&h.rows.find(r=>hit.md>=r[0]&&hit.md<r[1]),end=h.trace[fromTop(c)?0:h.trace.length-1],inside=end.z<=c.zt&&end.z>=c.zb;
    return {id:h.id,lines,ore,hit,grade:row?row[2]:NaN,color:row&&Math.fround(row[2])>=cut&&colour(row[2])||'#ffffff',end:!hit&&inside?end:null};
  }).filter(h=>h.lines.length));
}
function drawHoles(f,c){
  const marks=holeMarks(c),{ctx}=f,X=p=>f.ox+(p.x??p[0])*f.escala,Y=p=>f.oy-(p.y??p[1])*f.escala;if(!marks.length)return;
  const by=new Map();for(const h of marks)for(const [k,l] of h.ore)(by.get(k)||by.set(k,[]).get(k)).push(l);
  for(const [color,l] of by)rings(f,l,{color,width:3.4,halo:'rgba(24,32,40,.8)'},false);
  const boxes=[],seen=[];
  for(const h of marks){const p=h.hit||h.end;if(!p)continue;const x=X(p),y=Y(p);if(x<-20||y<-20||x>f.W+20||y>f.H+20)continue;seen.push([h,x,y]);
    ctx.beginPath();ctx.arc(x,y,h.hit?4.6:3,0,7);ctx.fillStyle=h.hit?h.color:'#fff';ctx.fill();ctx.strokeStyle='#17212b';ctx.lineWidth=h.hit?1.5:1.1;ctx.stroke();boxes.push([x-5,y-5,x+5,y+5]);}
  if(seen.length>400)return;
  ctx.font='600 10px "Signika",sans-serif';ctx.textAlign='left';ctx.textBaseline='middle';
  seen.sort((a,b)=>Number.isFinite(b[0].grade)-Number.isFinite(a[0].grade));
  for(const [h,x,y] of seen){
    if(!Number.isFinite(h.grade))continue;
    const text=fmt(h.grade,2),w=ctx.measureText(text).width+7;
    const spot=[[x+7,y-15],[x+7,y+3],[x-w-7,y-15],[x-w-7,y+3]].find(([a,b])=>!boxes.some(q=>a<q[2]&&a+w>q[0]&&b<q[3]&&b+13>q[1]));if(!spot)continue;
    boxes.push([spot[0],spot[1],spot[0]+w,spot[1]+13]);ctx.fillStyle='rgba(255,255,255,.88)';ctx.fillRect(spot[0],spot[1],w,13);ctx.fillStyle='#17212b';ctx.fillText(text,spot[0]+3.500,spot[1]+7);
  }
}
function drawLegend(f,c,w){
  const {ctx}=f,items=[],z=level(plane(c)),body=bodyLines(c),light=document.body.classList.contains('light');
  if(view?.edge.length)items.push(['#0c0f12',3,[],'Borda da cava em '+z]);if(view?.meet.length&&c.contact)items.push([c.contact.color,c.contact.width,c.contact.dash||[],CONTACT.label]);
  if(view?.ore.length)items.push([ONPIT,3,[],'Cava × minério']);
  if(body.top.length)items.push([ORE,3,TOP,'Minério no topo, '+level(c.zt)]);if(body.base.length)items.push([ORE,2.4,BASE,'Minério na base, '+level(c.zb)]);
  if(body.all.length)items.push([ORE,1.4,REACH,'Maior alcance do minério na fatia']);
  if(holeMarks(c).length)items.push(['#22303b',1.6,[],'Projeção dos furos',light?'':'#fff']);if(!items.length)return;
  ctx.font='600 10px "Signika",sans-serif';const W=Math.max(...items.map(i=>ctx.measureText(i[3]).width))+52,H=8+17*items.length,x=Math.max(6,f.W-W-10),corner=doc()?.getElementById('cava2MapaLateral'),y=corner&&!corner.hidden?corner.offsetTop+corner.offsetHeight+6:10;
  ctx.fillStyle=light?'rgba(255,255,255,.94)':'rgba(17,28,38,.94)';ctx.strokeStyle=light?'#9fb2c0':'#3b5264';ctx.lineWidth=1;ctx.beginPath();ctx.roundRect(x,y,W,H,6);ctx.fill();ctx.stroke();
  ctx.textAlign='left';ctx.textBaseline='middle';
  items.forEach(([color,width,dash,text],i)=>{const v=y+13+17*i,line=(k,n,d)=>{ctx.setLineDash(d);ctx.strokeStyle=k;ctx.lineWidth=n;ctx.beginPath();ctx.moveTo(x+9,v);ctx.lineTo(x+34,v);ctx.stroke();ctx.setLineDash([]);};
    if(!light)line('rgba(255,255,255,.75)',width+2,[]);line(color,width,dash);ctx.fillStyle=light?'#203748':'#e8f0f5';ctx.fillText(text,x+41,v);});
}
function pinta(moment,f){
  const d=design();if(!cur||cur.d!==d){queueMicrotask(()=>safeSync(true));return;}
  const ds=pits(),c=cur;if(!ds.length){readout(null,false);return;}
  if(moment==='antes'){
    const sig=K.signature(ds,+d.baseZ||0),w=measure(ds,sig),v=picture(f,ds,sig);
    drawShell(f,v.img,v.px);
    if(c.blocks&&c.showBlocks)drawBlocks(f,c,w);readout(w,f.previa);return;
  }
  if(!view||!world)return;
  if(moment==='depois'){
    const body=bodyLines(c);rings(f,body.all,{color:ORE,width:1.4,dash:REACH,halo:'rgba(255,255,255,.55)'});
    rings(f,body.base,{color:ORE,width:2.4,dash:BASE,halo:'rgba(255,255,255,.6)'});rings(f,body.top,{color:ORE,width:3,halo:'rgba(255,255,255,.6)'});
    for(const e of view.ore)rings(f,[e.points],{color:ONPIT,width:3,halo:'rgba(255,255,255,.75)'},e.closed);
    if(c.contact){f.ctx.save();f.ctx.globalAlpha=c.contact.opacity;
      for(const e of view.meet)rings(f,[e.points],c.contact,e.closed);
      f.ctx.restore();}
    for(const e of view.edge)rings(f,[e.points],{color:'#0c0f12',width:3.4,halo:'rgba(255,255,255,.7)'},e.closed);
    drawHoles(f,c);
  }else drawLegend(f,c,world);
}

/* ------------------------------------------------- interseções ao vivo, sem a fatia -- */
/* O que as linhas ao vivo precisam: o terreno, a aparência da Interseção no desenho e, na cava, o
   minério que está visível na árvore. Sem minério visível nada é calculado com o desenho parado. */
function contactStyle(d,L=cava().lineLayer(d)){
  const A=cava(),f={props:{ELEMENTO:'Interseção',CLASSE:'daylight',TIPO:CONTACT.label}};
  if(d.variante!=='recortada'&&A.outputRemoved?.(d,'intersection')||L&&(!treeNodeShown({o:L})||!featureVisible(L,f)))return null;
  const s=L?featureStyle(L,f):CONTACT,opacity=Number(L?.sym?.opacity??1),width=Number(s.weight??CONTACT.weight);
  if(!(width>0&&opacity>0))return null;
  const dash=String(s.dash||'').split(/[ ,]+/).map(Number).filter(v=>v>0);
  return {color:s.stroke||s.color||CONTACT.color,width,dash:dash.length?dash:undefined,opacity,halo:CONTACT.halo};
}
function prepareLive(d){
  if(d.variante==='recortada'||d.somenteRecortada){
    if(d.tipo!=='cava')return null;
    const result=d.resultadoCorte;
    if(!result)return null;
    const line=S.layers.find(l=>l._cava2SnapshotRole==='line'&&l._cava2CutSnapshotId===result.id);
    const cut=S.rasters.find(r=>r.d?.z&&String(r.id)===String(result.surfaceId)&&r.src?.kind!=='cava2-clipped-terrain')
      ||S.rasters.find(r=>r.d?.z&&r.src?.kind==='cava2-clipped'&&r.src.designId===d.id);
    const style=line&&contactStyle(d,line);
    if(!style||!cut)return null;
    const R=S.rasters.find(r=>r.d?.z&&String(r.id)===String(result.mdtId))||cut;
    return {d,R,cut,crs:d.crs||S.workCRS,style,by:'',up:false};
  }
  const R=raster(d);if(!R)return null;
  const up=d.tipo==='pilha',crs=d.crs||S.workCRS,style=contactStyle(d);
  const c={d,R,crs,up,style,gone:(d.contatosApagados||[]).map(r=>r.geom||r.p).filter(l=>l?.length>1),by:''};
  if(!up){
    const o=chosen(d),layer=o.model&&modelLayer(o.model),blocks=!!layer&&layer.visible!==false,body=!!o.solid&&o.solid.visible!==false,by=o.by==='blocos'?blocks?'blocos':body?'corpo':'':body?'corpo':blocks?'blocos':'',m=o.model;
    if(by==='corpo')Object.assign(c,{by,solid:o.solid,mesh:bodyMesh(o.solid,crs)});
    else if(by)Object.assign(c,{by,model:m,attr:o.attr,cutoff:o.cutoff,palette:m.palette[o.attr]||(m.palette[o.attr]=root.GeoMineBlockModel.palette(m,o.attr)),
      blocks:memo('blocks',[m,m.vals[o.attr],m.mask,o.cutoff],()=>K.blockOre(m,o.attr,o.cutoff)),conv:convert(crs,m.crs||S.workCRS)});
  }
  return c;
}
/* Contato que a pessoa apagou continua apagado no arrasto. */
const removed=(c,P,tol)=>c.gone.some(G=>{let hit=0,n=0;for(let i=0;i<P.length;i+=Math.max(1,P.length>>5)){n++;let best=Infinity;
  for(let j=1;j<G.length;j++){const a=G[j-1],b=G[j],u=b[0]-a[0],v=b[1]-a[1],l=u*u+v*v,t=l?Math.max(0,Math.min(1,((P[i].x-a[0])*u+(P[i].y-a[1])*v)/l)):0;best=Math.min(best,Math.hypot(P[i].x-a[0]-t*u,P[i].y-a[1]-t*v));}
  if(best<=tol)hit++;}return hit>=.8*n;});
/* Chamado pelo motor a cada quadro. f.novo: a linha publicada ainda é a do desenho anterior.
   Devolve true quando o contato com o terreno já foi pintado aqui. */
function sampleCutSurface(c,L){
  const g=c.cut.d,convertXY=convert(c.crs,c.cut.crs||g.crs||S.workCRS);
  return K.sample(L,(x,y)=>{
    if(convertXY)[x,y]=convertXY(x,y);
    return cava2CotaMdt(g,x,y);
  });
}
function paintLive(f){
  const c=live,d=design();if(!c||c.d!==d)return false;
  const shade=!c.up&&!!c.style,meet=!c.cut&&f.novo&&c.style;
  if(f.fundo?!shade:!meet&&!c.by)return false;
  const ds=c.cut?[]:pits(c.up?'pilha':'cava');if(!c.cut&&!ds.length){liveView=null;return false;}
  const now=performance.now(),base=+d.baseZ||0,sig=c.cut?d.resultadoCorte.id:K.signature(ds,base),light=document.body.classList.contains('light'),
    pose=[f.W,f.H,f.escala,f.ox,f.oy].join('|'),key=[pose,sig,c.by,c.attr,c.cutoff,d.id,c.crs,!!meet,shade,light,c.cut?._dataRev,c.R._dataRev,c.solid?.color].join('|');let v=liveView;
  if(!(v&&v.key===key&&v.cutGrid===c.cut?.d.z&&v.g===c.R.d.z&&v.src===(c.mesh||c.blocks)&&(v.fine||now<busyUntil))){
    const moving=f.previa||v&&(v.pose!==pose||v.sig!==sig)&&now-v.at<SETTLE*2,px=moving?4:2,s=px/f.escala,
      L={x0:-f.ox/f.escala,y0:f.oy/f.escala,sx:s,sy:-s,nx:Math.max(2,Math.ceil(f.W/px)),ny:Math.max(2,Math.ceil(f.H/px))},
      far=convert(c.crs,c.R.crs||c.R.d.crs||S.workCRS),
      ground=c.cut?null:memo('viewGround',[c.R.d,c.R.d.z,pose,px,c.crs],()=>K.sample(L,groundOf(c),far?8:1)),
      pit=c.cut?sampleCutSurface(c,L):K.surface(ds,L,base,c.up),
      gap=meet&&K.skirted(pit,ds,L,base,c.up).map((v,i)=>c.up?ground[i]-v:v-ground[i]),tol=Math.max(.5,3*s,.5*Math.abs(+c.R.d.cs||0));
    let img=null;
    if(shade){
      const st=c.R._st||(c.R._st=rasterStats(c.R.d)),cs=c.cut&&(c.cut._st||(c.cut._st=rasterStats(c.cut.d)));
      const {top,bottom}=shellLevels(st,ds,base,c.mesh,c.blocks,cs?.mnAbs??cs?.mn);
      img=shellImage('contactShell',L,pit,ground,{from:'top',zb:bottom,zt:top,light,onlyDug:true,exposed:c.by?exposure(c,L):null});
    }
    v=liveView={img,px,cutGrid:c.cut?.d.z,key,pose,sig,at:now,fine:!moving,g:c.R.d.z,src:c.mesh||c.blocks,ore:c.by?oreLines(c,L,pit,ground):[],
      meet:meet?K.contours(gap,L,0,(q,p)=>!p.out).filter(e=>!c.gone.length||!removed(c,e.points,tol)).map(smooth):[]};
    if(moving){busyUntil=now+SETTLE;clearTimeout(settle);settle=setTimeout(()=>{busyUntil=0;api()?.redesenha();},SETTLE+20);}
  }
  if(f.fundo){if(v.img){f.ctx.globalAlpha=c.style.opacity;drawShell(f,v.img,v.px);}return false;}
  for(const e of v.ore)rings(f,[e.points],{color:ONPIT,width:2.6,halo:'rgba(255,255,255,.75)'},e.closed);
  if(meet){f.ctx.globalAlpha=c.style.opacity;for(const e of v.meet)rings(f,[e.points],c.style,e.closed);f.ctx.globalAlpha=1;}
  if(meet&&v.meet.length)f.legenda.push([c.style.color,c.style.dash||[],cava().terrainContactLabel(d.tipo),c.style.width]);
  if(v.ore.length)f.legenda.push([ONPIT,[],'Cava × minério']);
  return !!meet;
}

/* -------------------------------------------------------------------- barra -- */
const el=q=>bar.querySelector(q),amount=(v,mass,density)=>{const a=mass?v*density:v,u=mass?'t':'m³';return a>=1e6?fmt(a/1e6,2)+' M'+u:a>=1e4?fmt(a/1e3,1)+' mil '+u:fmt(a)+' '+u;};
function readout(w,preview){
  if(!bar||!cur)return;const c=cur,head=el('.cs-value'),info=el('.cs-info'),part=el('.cs-part');
  if(!w){if(shownKey!=='none'){shownKey='none';head.textContent='—';part.textContent='';info.textContent='Desenhe o limite da cava para ver a relação estéril/minério.';}return;}
  if(preview&&!drag)drag={before:world.settled};if(!preview)drag=null;
  const key=[w.rev,preview,c.oreDensity,c.wasteDensity,c.by,c.attr,c.cutoff].join();if(key===shownKey&&w===world)return;shownKey=key;
  const {all,cut,missing}=w.out,r=K.ratio(all,c.oreDensity,c.wasteDensity),s=K.ratio(cut,c.oreDensity,c.wasteDensity),unit=r.mass?'t/t':'m³/m³';
  if(!preview)w.settled=r.value;
  head.textContent=w.ore?fmt(r.value,2):'—';head.classList.toggle('live',!!preview);el('.cs-unit').textContent=w.ore?unit:'';
  const was=drag?.before,delta=r.value-was;
  part.textContent=!w.ore?'':preview&&Number.isFinite(delta)?'antes '+fmt(was,2)+' ('+(delta>=0?'+':'−')+fmt(Math.abs(delta),2)+')':Math.abs(cut.total-all.total)<1e-6*all.total?'':'na fatia '+fmt(s.value,2);
  info.textContent=!w.ore?'Escavação '+amount(all.total)+' · escolha o corpo de minério ou o modelo de blocos.':
    !(all.ore>0)?'Escavação '+amount(all.total)+' · a cava não alcança o minério.':
    'Minério '+amount(all.ore,r.mass,c.oreDensity)+' · Estéril '+amount(all.waste,r.mass,c.wasteDensity)+(c.by==='blocos'?' · '+c.attr+(Number.isFinite(c.cutoff)?' ≥ '+fmt(c.cutoff,2):' sem corte')+', média '+fmt(all.grade,2):'')+(missing>0?' · '+amount(missing).replace(' m³',' m²')+' da cava fora do MDT':'');
}
function build(){
  if(bar)return;
  const row=(k,name)=>'<div class="cs-level" data-k="'+k+'"><b>'+name+'</b><button type="button" data-step="-1" aria-label="'+name+': descer 1 metro">−</button><input type="range" step="1" aria-label="'+name+' da fatia"><button type="button" data-step="1" aria-label="'+name+': subir 1 metro">+</button><input class="cs-num" type="text" inputmode="decimal" aria-label="'+name+' da fatia em metros"></div>';
  bar=document.createElement('section');bar.id='cavaSlice';bar.setAttribute('aria-label','Fatia da cava entre duas cotas');
  bar.innerHTML='<form class="cs-panel" hidden></form><div class="cs-levels">'+row('zt','Topo')+row('zb','Base')+'</div><div class="cs-main"><div class="cs-seg" role="group" aria-label="Lado de onde se vê a fatia"><button type="button" data-side="cima">De cima</button><button type="button" data-side="baixo">De baixo</button></div>'+
    '<button type="button" class="cs-lock" title="Topo e base andam juntos, com a mesma espessura">Juntas</button><div class="cs-rem" role="status"><span>Estéril/minério</span><b class="cs-value">—</b><span class="cs-unit"></span><em class="cs-part"></em><small class="cs-info"></small></div>'+
    '<button type="button" class="cs-ore">Minério…</button><button type="button" class="cs-close" aria-label="Fechar a fatia" title="Fechar a fatia">✕</button></div>';
  document.getElementById('cava2Workspace').append(bar);watchCommands();
  for(const r of bar.querySelectorAll('.cs-level')){
    const k=r.dataset.k;r.querySelector('[type=range]').oninput=e=>setLevel(k,+e.target.value);
    const n=r.querySelector('.cs-num');n.onchange=()=>{const v=num(n.value);Number.isFinite(v)?setLevel(k,v):paintBar();};n.onkeydown=e=>{if(e.key==='Enter')n.blur();};
    for(const b of r.querySelectorAll('[data-step]'))holdable(b,()=>setLevel(k,cur[k]+(+b.dataset.step)));
  }
  for(const b of bar.querySelectorAll('[data-side]'))b.onclick=()=>keep({lado:b.dataset.side});
  el('.cs-lock').onclick=()=>keep({juntas:!cur.lock});el('.cs-close').onclick=()=>toggle(false);el('.cs-ore').onclick=()=>panel(el('.cs-panel').hidden);
}
/* Segurar − ou + continua andando de 1 em 1 metro. */
function holdable(b,step){
  let t=0;const stop=()=>{clearTimeout(t);t=0;};
  b.onpointerdown=e=>{if(e.button)return;e.preventDefault();b.setPointerCapture?.(e.pointerId);step();const again=()=>{step();t=setTimeout(again,85);};t=setTimeout(again,380);};
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=stop;b.onclick=e=>{if(!e.detail)step();};b.oncontextmenu=e=>e.preventDefault();
}
function setLevel(k,v){
  const c=cur;if(!c)return;let {zt,zb}=c;
  if(c.lock){const by=Math.max(c.lo-zb,Math.min(c.hi-zt,v-c[k]));zt+=by;zb+=by;}
  else if(k==='zt')zt=Math.max(zb+1,Math.min(c.hi,v));else zb=Math.min(zt-1,Math.max(c.lo,v));
  if(zt===c.zt&&zb===c.zb){paintBar();return;}
  // na posição inicial a cota volta a seguir o terreno e o corpo
  keep({zt:zt===c.top?undefined:zt,zb:zb===c.bottom?undefined:zb});
}
function keep(patch,dirty){
  const d=cur?.d;if(!d)return;d.fatia={...d.fatia,...patch};if(dirty)root.GeoMineSessionAutosave?.markDirty('minério da fatia da cava');
  cur=prepare(d);paintBar();if(!frame)frame=requestAnimationFrame(()=>{frame=0;safeSync(true);});
}
function paintBar(){
  const c=cur;
  for(const r of bar.querySelectorAll('.cs-level')){const k=r.dataset.k,s=r.querySelector('[type=range]'),n=r.querySelector('.cs-num');s.min=c.lo;s.max=c.hi;s.value=c[k];
    s.style.setProperty('--at',100*(c[k]-c.lo)/Math.max(1,c.hi-c.lo)+'%');if(document.activeElement!==n)n.value=level(c[k]);
    r.querySelector('[data-step="-1"]').disabled=k==='zt'&&!c.lock?c.zt<=c.zb+1:c.zb<=c.lo;r.querySelector('[data-step="1"]').disabled=k==='zb'&&!c.lock?c.zb>=c.zt-1:c.zt>=c.hi;}
  for(const b of bar.querySelectorAll('[data-side]'))b.setAttribute('aria-pressed',b.dataset.side===c.side);el('.cs-lock').setAttribute('aria-pressed',c.lock);
}
function panel(open){
  const p=el('.cs-panel');p.hidden=!open;el('.cs-ore').setAttribute('aria-expanded',!!open);if(!open)return;
  const c=cur,f=c.d.fatia||{},opt=(v,t,s)=>'<option value="'+esc(v)+'"'+(v===s?' selected':'')+'>'+esc(t)+'</option>',field=(t,h)=>'<label><span>'+t+'</span>'+h+'</label>',text=(n,v,ph)=>'<input name="'+n+'" type="text" inputmode="decimal" autocomplete="off" value="'+(Number.isFinite(v)?esc(String(v).replace('.',',')):'')+'" placeholder="'+ph+'">';
  p.innerHTML='<h3>Minério da fatia</h3>'+field('Corpo de minério','<select name="corpo">'+opt('','Nenhum',c.solid?.id||'')+c.ss.map(m=>opt(m.id,m.name,c.solid?.id)).join('')+'</select>')+
    field('Modelo de blocos','<select name="blocos">'+opt('','Nenhum',c.model?.id||'')+c.ms.map(m=>opt(m.id,m.name,c.model?.id)).join('')+'</select>')+
    (c.model?field('Teor','<select name="teor">'+c.names.map(n=>opt(n,n,c.attr)).join('')+'</select>')+field('Teor de corte ≥',text('corte',c.cutoff,'todos os blocos')):'')+
    (c.model&&c.solid?field('Contar minério por','<select name="por">'+opt('blocos','Blocos',c.by)+opt('corpo','Corpo (sólido)',c.by)+'</select>'):'')+
    field('Densidade do minério (t/m³)',text('dMin',c.oreDensity,'opcional'))+field('Densidade do estéril (t/m³)',text('dEst',c.wasteDensity,'opcional'))+
    '<p>'+(c.ss.length||c.ms.length?'Sem as duas densidades a relação sai em volume (m³/m³); com as duas, em massa (t/t).':'O projeto ainda não tem sólido fechado nem modelo de blocos. Crie ou importe em Geologia ou Modelagem.')+'</p>';
  p.onsubmit=e=>e.preventDefault();
  p.onchange=e=>{const {name,value}=e.target,v=['corte','dMin','dEst'].includes(name)?value.trim()===''?undefined:num(value):value;
    if(typeof v==='number'&&(!Number.isFinite(v)||name!=='corte'&&v<=0)){e.target.setAttribute('aria-invalid','true');return;}
    keep({[name]:v,...(name==='blocos'?{teor:undefined}:{})},true);panel(true);p.querySelector('[name="'+name+'"]')?.focus({preventScroll:true});};
}

/* -------------------------------------------------------------- liga/desliga -- */
function sync(redraw=false){
  const A=api(),d=design(),b=doc()?.getElementById('ccmgis_fatia');if(!A?.setSlice)return;
  if(b&&!b.dataset.wired){b.dataset.wired='1';b.addEventListener('click',()=>toggle(!on));}
  const can=!!(d&&d.tipo==='cava'&&!d.somenteRecortada&&raster(d)),show=on&&can&&d.variante!=='recortada';
  if(b){b.disabled=!can;b.classList.toggle('ativa',show);b.setAttribute('aria-pressed',String(show));}
  if(!show){
    if(bar)bar.hidden=true;if(cur){cur=null;view=null;world=null;for(const k of Object.keys(cache))delete cache[k];A.setSlice(null,false);}
    live=d?prepareLive(d):null;if(!live)liveView=null;
    A.setLive?.(live?paintLive:null);if(redraw)A.redesenha();return;}
  live=liveView=null;A.setLive?.(null);build();const first=bar.hidden||!cur;cur=prepare(d);bar.hidden=false;if(first)shownKey='';paintBar();
  A.setSlice({zb:cur.zb,zt:cur.zt,baixo:cur.side==='baixo',oculta:cur.hidden,pinta},redraw);
}
/* A caixa de comandos fixa no rodapé passa por cima da área da Cava: a barra sobe o que ela cobre. */
function lift(){
  const box=document.getElementById('cmdBox'),host=bar?.parentElement;if(!bar||!box||!host)return;
  let up=0;
  if(!bar.hidden&&!box.style.top.endsWith('px')&&getComputedStyle(box).display!=='none'){
    const h=host.getBoundingClientRect(),b=box.getBoundingClientRect();
    if(b.width&&b.left<h.right&&b.right>h.left)up=Math.max(0,Math.round(h.bottom-b.top));
    if(up&&h.height-up-bar.offsetHeight<180)up=0;                     // tela baixa: sem lugar para as duas
  }
  const v=up?up+'px':'';if(bar.style.marginBottom!==v)bar.style.marginBottom=v;
}
function watchCommands(){
  const box=document.getElementById('cmdBox');if(!box)return;let t=0;const soon=()=>{cancelAnimationFrame(t);t=requestAnimationFrame(lift);};
  new ResizeObserver(soon).observe(box);new ResizeObserver(soon).observe(bar.parentElement);
  new MutationObserver(soon).observe(box,{attributes:true,attributeFilter:['style','class']});new MutationObserver(soon).observe(bar,{attributes:true,attributeFilter:['hidden']});
}
function toggle(v=!on){
  on=!!v;const d=design();if(on&&d?.variante==='recortada'&&!d.somenteRecortada)cava().selectVariant('bruta');
  if(!on&&bar)panel(false);safeSync(true);return on;
}
/* Uma falha aqui nunca pode impedir a aba Cava de desenhar: a fatia se desliga e avisa no console. */
function safeSync(redraw){try{sync(redraw);}catch(e){console.warn('Cava: fatia desligada',e);on=false;cur=null;if(bar)bar.hidden=true;try{api()?.setSlice(null,redraw);}catch(_){}}}
root.GeoMineCavaSlice={toggle,sync:safeSync,setLevel,set:keep,get on(){return on;},get live(){return liveView&&{ore:liveView.ore,meet:liveView.meet};},get state(){return cur&&{zt:cur.zt,zb:cur.zb,side:cur.side,by:cur.by,result:world?.out||null};}};
})(typeof window!=='undefined'?window:globalThis);
