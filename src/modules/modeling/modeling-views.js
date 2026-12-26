/* GeoMine — camada do modelo de blocos na árvore, na planta, no 3D e no Layout.
   A camada não tem feições: guarda só o identificador do modelo (S.geology.modeling.blocks).
   Entra pelo mesmo ponto das malhas geológicas (GeoMineGeology.meshViews). */
(function(root){
'use strict';
const api=root.GeoMineGeology=root.GeoMineGeology||{},B=root.GeoMineBlockModel,base=api.meshViews,cache=new WeakMap(),revs=new WeakMap(),MAX_FACES=700000;
const isBlocks=L=>L?._geology?.kind==='block-model';
const modelOf=L=>(S.geology?.modeling?.blocks||[]).find(m=>m.id===L._geology.modelId)||null;
const opacity=L=>{const o=Number(L.sym?.opacity);return Number.isFinite(o)?Math.max(0,Math.min(1,o)):1;};
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
function touch(m){revs.set(m,(revs.get(m)||0)+1);}
/* Cores e olhos das classes são os da camada: valem também quando mudados na árvore. */
function classes(m){const L=(S.layers||[]).find(l=>isBlocks(l)&&l._geology.modelId===m.id),s=L?.sym;return s&&s.field===m.colorBy?(s.mode==='cat'?s.cats:s.mode==='grad'?s.classes:null)||[]:[];}
function data(m){
  const own=classes(m),rev=(revs.get(m)||0)+'|'+own.map(c=>c.color+(c.vis===false?'-':'')).join();let c=cache.get(m);
  if(!c||c.rev!==rev){
    const s=B.shown(m),q=m.palette[m.colorBy],w=m.vals[m.colorBy];
    if(q&&w&&own.some(c=>c.vis===false))for(let l=0;l<s.on.length;l++)if(s.on[l]&&own[B.slot(q,w[l])]?.vis===false){s.on[l]=0;s.count--;}
    const b={i0:m.nx,i1:-1,j0:m.ny,j1:-1,k0:m.nz,k1:-1};
    for(let k=0,l=0;k<m.nz;k++)for(let j=0;j<m.ny;j++)for(let i=0;i<m.nx;i++,l++)if(s.on[l]){if(i<b.i0)b.i0=i;if(i>b.i1)b.i1=i;if(j<b.j0)b.j0=j;if(j>b.j1)b.j1=j;if(k<b.k0)b.k0=k;b.k1=k;}
    const p=m.palette[m.colorBy],v=m.vals[m.colorBy],colors=B.colorsOf(v&&p).map((k,i)=>rgb(/^#[0-9a-f]{6}$/i.test(own[i]?.color||'')?own[i].color:k)),none=rgb(B.DEFAULT);
    c={rev,...s,box:b,color:i=>v&&p&&Number.isFinite(v[i])?colors[B.slot(p,v[i])]||none:none};cache.set(m,c);
  }
  return c;
}
/* Coordenada do modelo no CRS de trabalho (o usual é serem o mesmo). */
const work=(m,x,y)=>m.crs&&m.crs!==S.workCRS?reproj(m.crs,S.workCRS,x,y):[x,y];
function corners(m,box){const b=box||{i0:0,i1:m.nx-1,j0:0,j1:m.ny-1};return [[b.i0,b.j0],[b.i1+1,b.j0],[b.i0,b.j1+1],[b.i1+1,b.j1+1]].map(([i,j])=>[m.ox+i*m.dx,m.oy+j*m.dy]);}
/* Uma célula por coluna de blocos; o desenho na tela é só um esticamento desta imagem. */
function planImage(m){
  const c=data(m);if(c.image)return c.image;
  const level=m.view?.level===''||m.view?.level==null?NaN:+m.view.level,top=B.plan(m,c.on,level),canvas=document.createElement('canvas');canvas.width=m.nx;canvas.height=m.ny;
  const ctx=canvas.getContext('2d'),img=ctx.createImageData(m.nx,m.ny);
  for(let j=0;j<m.ny;j++)for(let i=0;i<m.nx;i++){const l=top[i+j*m.nx];if(l<0)continue;const q=4*(i+(m.ny-1-j)*m.nx),k=c.color(l);img.data[q]=k[0];img.data[q+1]=k[1];img.data[q+2]=k[2];img.data[q+3]=255;}
  ctx.putImageData(img,0,0);return c.image={canvas,top};
}
/* project: coordenada do modelo → pixel do canvas. scale: pixels por pixel de tela (ou mm). */
function paint(ctx,m,project,alpha,scale){
  const {canvas,top}=planImage(m),[a,b,c]=corners(m).map(p=>project(p[0],p[1])),ux=[(b[0]-a[0])/m.nx,(b[1]-a[1])/m.nx],uy=[(c[0]-a[0])/m.ny,(c[1]-a[1])/m.ny],W=ctx.canvas.width,H=ctx.canvas.height;
  if(![...a,...b,...c].every(Number.isFinite))throw new Error('Modelo de blocos fora do domínio do mapa; confira o CRS.');
  ctx.save();ctx.globalAlpha=alpha;ctx.imageSmoothingEnabled=false;ctx.setTransform(ux[0],ux[1],-uy[0],-uy[1],c[0],c[1]);ctx.drawImage(canvas,0,0);ctx.setTransform(1,0,0,1,0,0);
  const cell=Math.min(Math.hypot(...ux),Math.hypot(...uy))/scale;
  if(cell>=7){
    const det=ux[0]*uy[1]-uy[0]*ux[1],inv=(x,y)=>[((x-a[0])*uy[1]-uy[0]*(y-a[1]))/det,(ux[0]*(y-a[1])-(x-a[0])*ux[1])/det],q=[[0,0],[W,0],[0,H],[W,H]].map(p=>inv(...p)),
      i0=Math.max(0,Math.floor(Math.min(...q.map(p=>p[0])))),i1=Math.min(m.nx-1,Math.floor(Math.max(...q.map(p=>p[0])))),j0=Math.max(0,Math.floor(Math.min(...q.map(p=>p[1])))),j1=Math.min(m.ny-1,Math.floor(Math.max(...q.map(p=>p[1])))),
      at=(i,j)=>[a[0]+i*ux[0]+j*uy[0],a[1]+i*ux[1]+j*uy[1]],v=m.vals[m.colorBy],attr=m.attrs.find(t=>t.name===m.colorBy),text=v&&cell>=46;
    ctx.globalAlpha=alpha*.55;ctx.strokeStyle='#10202c';ctx.lineWidth=.6*scale;ctx.beginPath();
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){if(top[i+j*m.nx]<0)continue;const p=[at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1)];ctx.moveTo(...p[0]);ctx.lineTo(...p[1]);ctx.lineTo(...p[2]);ctx.lineTo(...p[3]);ctx.closePath();}
    ctx.stroke();
    if(text){ctx.globalAlpha=1;ctx.font=11*scale+'px Signika, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=3*scale;ctx.strokeStyle='#ffffffcc';ctx.fillStyle='#101820';
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const l=top[i+j*m.nx];if(l<0||!Number.isFinite(v[l]))continue;const p=at(i+.5,j+.5),s=v[l].toLocaleString('pt-BR',{maximumFractionDigits:attr?.type==='int'?0:Math.abs(v[l])<10?2:1});ctx.strokeText(s,...p);ctx.fillText(s,...p);}}
  }
  ctx.restore();
}
function report(L,error){const t=String(error?.message||error);if(L._meshRenderError===t)return;L._meshRenderError=t;console.warn('Modelo de blocos '+L.name+': '+t);if(typeof cmdLog==='function')cmdLog(L.name+': '+t,'warn');}
function drawLayer2D(L){
  const pane=panelDaCamada('L'+L.id);
  const BlockLayer=L2.Layer.extend({
    onAdd(map){this._map=map;this._canvas=document.createElement('canvas');this._canvas.className='geomine-block-canvas leaflet-zoom-hide';Object.assign(this._canvas.style,{position:'absolute',pointerEvents:'none'});map.getPane(pane).appendChild(this._canvas);
      this._queue=()=>{if(!this._frame)this._frame=requestAnimationFrame(()=>{this._frame=null;this.redraw();});};map.on('moveend zoomend resize viewreset',this._queue);this.redraw();},
    onRemove(map){map.off('moveend zoomend resize viewreset',this._queue);if(this._frame)cancelAnimationFrame(this._frame);this._frame=null;if(this._canvas){this._canvas.remove();this._canvas.width=this._canvas.height=1;}this._map=null;},
    getBounds(){return layerBounds(L);},
    redraw(){const map=this._map,canvas=this._canvas,m=map&&modelOf(L),size=map?.getSize();if(!canvas||!(size?.x>0&&size.y>0))return this;
      const dpr=Math.min(2,root.devicePixelRatio||1);canvas.width=Math.round(size.x*dpr);canvas.height=Math.round(size.y*dpr);canvas.style.width=size.x+'px';canvas.style.height=size.y+'px';L2.DomUtil.setPosition(canvas,map.containerPointToLayerPoint([0,0]));
      if(!m)return this;
      try{paint(canvas.getContext('2d'),m,(x,y)=>{const w=toWGS(m.crs||S.workCRS,x,y),p=map.latLngToContainerPoint([w[1],w[0]]);return [p.x*dpr,p.y*dpr];},opacity(L),dpr);L._meshRenderError=null;}catch(e){report(L,e);}
      return this;}
  });
  L.llayer=new BlockLayer();if(L.visible!==false)L.llayer.addTo(map);return true;
}
function layerBounds(L){
  const b=L2.latLngBounds([]),m=modelOf(L);if(!m)return b;const c=data(m);
  for(const p of corners(m,c.count?c.box:null)){const w=toWGS(m.crs||S.workCRS,p[0],p[1]);if(w.every(Number.isFinite))b.extend([w[1],w[0]]);}return b;
}
function extent3D(){
  let e=null;
  for(const L of S.layers||[]){if(!isBlocks(L)||L.visible===false)continue;const m=modelOf(L);if(!m)continue;const c=data(m);if(!c.count)continue;
    e=e||{xmin:Infinity,ymin:Infinity,zmin:Infinity,xmax:-Infinity,ymax:-Infinity,zmax:-Infinity,n:0,n3:0,n2:0};
    for(const p of corners(m,c.box)){const w=work(m,...p);e.xmin=Math.min(e.xmin,w[0]);e.xmax=Math.max(e.xmax,w[0]);e.ymin=Math.min(e.ymin,w[1]);e.ymax=Math.max(e.ymax,w[1]);}
    e.zmin=Math.min(e.zmin,m.oz+c.box.k0*m.dz);e.zmax=Math.max(e.zmax,m.oz+(c.box.k1+1)*m.dz);e.n+=8;e.n3+=8;}
  return e;
}
/* Cantos de cada face, em ordem que olha para fora do bloco. */
const FACE=[[[0,0,0],[0,0,1],[0,1,1],[0,1,0]],[[1,0,0],[1,1,0],[1,1,1],[1,0,1]],[[0,0,0],[1,0,0],[1,0,1],[0,0,1]],[[0,1,0],[0,1,1],[1,1,1],[1,1,0]],[[0,0,0],[0,1,0],[1,1,0],[1,0,0]],[[0,0,1],[1,0,1],[1,1,1],[0,1,1]]],
  NORMAL=[[-127,0,0],[127,0,0],[0,0,127],[0,0,-127],[0,-127,0],[0,127,0]];
function append3D(group,ctx){
  const T=root.THREE;if(!T||!group)return 0;let count=0;const nodes=typeof stackSync==='function'?stackSync().filter(n=>n.t==='L').map(n=>n.o):(S.layers||[]);
  for(const [order,L] of nodes.entries()){
    if(!isBlocks(L)||L.visible===false)continue;const m=modelOf(L),alpha=opacity(L);if(!m||alpha<=0)continue;
    try{
      const c=data(m);if(!c.count)continue;const faces=c.faces||(c.faces=B.faces(m,c.on)),n=faces.length/2;
      if(n>MAX_FACES)throw new Error('são '+n.toLocaleString('pt-BR')+' faces à mostra, demais para o 3D do aparelho. Filtre por teor, restrinja o modelo ou use um corte.');
      const pos=new Float32Array(n*12),nor=new Int8Array(n*12),col=new Uint8Array(n*12),tri=new Uint32Array(n*6),edge=new Uint32Array(n*8),same=!m.crs||m.crs===S.workCRS,nxy=m.nx*m.ny;
      for(let f=0;f<n;f++){
        const l=faces[2*f],s=faces[2*f+1],k=Math.floor(l/nxy),j=Math.floor((l-k*nxy)/m.nx),i=l-k*nxy-j*m.nx,rgbc=c.color(l),o=f*4;
        for(let q=0;q<4;q++){const v=FACE[s][q],p=(o+q)*3;let x=m.ox+(i+v[0])*m.dx,y=m.oy+(j+v[1])*m.dy;if(!same)[x,y]=work(m,x,y);
          pos[p]=x-ctx.OX;pos[p+1]=(m.oz+(k+v[2])*m.dz-ctx.zmnG)*ctx.VE;pos[p+2]=-(y-ctx.OY);for(let t=0;t<3;t++){nor[p+t]=NORMAL[s][t];col[p+t]=rgbc[t];}}
        tri.set([o,o+1,o+2,o,o+2,o+3],f*6);edge.set([o,o+1,o+1,o+2,o+2,o+3,o+3,o],f*8);
      }
      const geom=new T.BufferGeometry(),position=new T.BufferAttribute(pos,3);geom.setAttribute('position',position);geom.setAttribute('normal',new T.BufferAttribute(nor,3,true));geom.setAttribute('color',new T.BufferAttribute(col,3,true));geom.setIndex(new T.BufferAttribute(tri,1));
      const mesh=new T.Mesh(geom,new T.MeshPhongMaterial({vertexColors:true,specular:0,shininess:0,side:T.DoubleSide,transparent:alpha<1,opacity:alpha,depthWrite:alpha>=1,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1}));
      mesh.name=L.name;mesh.userData={layerId:L.id,blockModelId:m.id};mesh.renderOrder=nodes.length-order;group.add(mesh);count++;
      if(n<=220000){const g=new T.BufferGeometry();g.setAttribute('position',position);g.setIndex(new T.BufferAttribute(edge,1));const lines=new T.LineSegments(g,new T.LineBasicMaterial({color:0x10202c,transparent:true,opacity:.38*alpha,depthWrite:false}));lines.userData={layerId:L.id,blockModelId:m.id};lines.renderOrder=mesh.renderOrder;group.add(lines);}
      L._meshRenderError=null;
    }catch(e){report(L,e);toast(L.name+': '+(e.message||e));}
  }
  return count;
}
/* Trajetória dos furos no 3D: a boca já é desenhada como ponto da camada; aqui entra o traço até o
   fundo, com a cor da camada. */
/* A faixa mantém espessura em pixels mesmo quando o furo e o MDT estão afastados da câmera. */
function classifiedHoleRibbon(T,line,alpha){
  const g=new T.InstancedBufferGeometry(),src=line.geometry;
  const endpoints=new T.InstancedInterleavedBuffer(src.attributes.position.array,6,1);
  g.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,-1,1,0,1,1,0],3));
  g.setIndex([0,1,2,2,1,3]);g.setAttribute('start',new T.InterleavedBufferAttribute(endpoints,3,0));
  g.setAttribute('finish',new T.InterleavedBufferAttribute(endpoints,3,3));
  const colors=new T.InstancedInterleavedBuffer(src.attributes.color.array,6,1);
  g.setAttribute('bandColor',new T.InterleavedBufferAttribute(colors,3,0));g.instanceCount=endpoints.count;
  src.computeBoundingBox();src.computeBoundingSphere();g.boundingBox=src.boundingBox.clone();g.boundingSphere=src.boundingSphere.clone();
  const mat=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthTest:false,depthWrite:false,uniforms:{size:{value:new T.Vector2(1,1)},alpha:{value:alpha}},
    vertexShader:`attribute vec3 start,finish,bandColor;uniform vec2 size;varying vec3 tint;
      void main(){vec4 a=modelViewMatrix*vec4(start,1.),b=modelViewMatrix*vec4(finish,1.);
        float cut=-projectionMatrix[3][2]/(projectionMatrix[2][2]-1.);
        if(projectionMatrix[2][3]<0.){if(a.z>cut&&b.z>cut){gl_Position=vec4(2.,2.,2.,1.);return;}
          if(a.z>cut)a=mix(a,b,(cut-a.z)/(b.z-a.z));if(b.z>cut)b=mix(b,a,(cut-b.z)/(a.z-b.z));}
        a=projectionMatrix*a;b=projectionMatrix*b;vec2 d=(b.xy/b.w-a.xy/a.w)*size;d/=max(length(d),.00001);
        vec4 p=mix(a,b,position.y);p.xy+=vec2(-d.y,d.x)*position.x*4./size*p.w;gl_Position=p;tint=bandColor;}`,
    fragmentShader:`varying vec3 tint;uniform float alpha;void main(){gl_FragColor=vec4(tint,alpha);}`});
  const mesh=new T.Mesh(g,mat);mesh.renderOrder=line.renderOrder+1;mesh.userData={layerId:line.userData.layerId,boreholeBands:true};
  mesh.onBeforeRender=renderer=>renderer.getSize(mat.uniforms.size.value);mesh.raycast=()=>{};return mesh;
}

function appendHoles(group,ctx){
  const T=root.THREE;if(!T||!group)return 0;let count=0;
  for(const L of S.layers||[]){
    if(!treeNodeShown({o:L})||!L.features?.some(f=>f.boreholeTrace?.length>1))continue;
    const classify=root.GeoMineGeology?.boreholeProperties?.classifiedSpans(L);
    const p=[],colors=[],palette=new Map(),holeRanges=[];
    for(const f of L.features){
      const t=f.boreholeTrace;
      if(!(t?.length>1)||typeof featureVisible==='function'&&!featureVisible(L,f))continue;
      const start=p.length/3,world=t.map(q=>{
        const [x,y]=L.crs&&L.crs!==S.workCRS?reproj(L.crs,S.workCRS,q.x,q.y):[q.x,q.y];
        return [x-ctx.OX,(q.z-ctx.zmnG)*ctx.VE,-(y-ctx.OY)];
      });
      if(classify)classify(f,t,(index,from,to,hex)=>{
        const a=world[index-1],b=world[index];
        for(const fraction of [from,to])for(let j=0;j<3;j++)p.push(a[j]+(b[j]-a[j])*fraction);
        if(!palette.has(hex))palette.set(hex,new T.Color(hex));
        const c=palette.get(hex);colors.push(c.r,c.g,c.b,c.r,c.g,c.b);
      });
      else for(let i=1;i<world.length;i++)p.push(...world[i-1],...world[i]);
      holeRanges.push({feature:f,start,end:p.length/3});
    }
    if(!p.length)continue;
    const g=new T.BufferGeometry(),c=L.sym?.color||L.color;
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    if(classify)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const alpha=opacity(L),o=new T.LineSegments(g,new T.LineBasicMaterial({vertexColors:!!classify,
      color:classify?'#ffffff':/^#[0-9a-f]{6}$/i.test(c||'')?c:'#478c77',transparent:true,depthTest:false,depthWrite:false,opacity:alpha}));
    o.renderOrder=998;o.name=L.name;o.userData={layerId:L.id,boreholes:true,holeRanges};group.add(o);
    if(classify)group.add(classifiedHoleRibbon(T,o,alpha));
    count++;
  }
  return count;
}
/* A profundidade dos furos também entra no enquadramento da cena. */
function holesExtent(){
  let e=null;for(const L of S.layers||[]){if(!treeNodeShown({o:L}))continue;for(const f of L.features||[]){if(!(f.boreholeTrace?.length>1)||!featureVisible(L,f))continue;for(const q of [f.boreholeTrace[0],f.boreholeTrace[f.boreholeTrace.length-1]]){const [x,y]=L.crs&&L.crs!==S.workCRS?reproj(L.crs,S.workCRS,q.x,q.y):[q.x,q.y];
    e=e||{xmin:x,xmax:x,ymin:y,ymax:y,zmin:q.z,zmax:q.z,n:0,n3:0,n2:0};e.xmin=Math.min(e.xmin,x);e.xmax=Math.max(e.xmax,x);e.ymin=Math.min(e.ymin,y);e.ymax=Math.max(e.ymax,y);e.zmin=Math.min(e.zmin,q.z);e.zmax=Math.max(e.zmax,q.z);e.n++;e.n3++;}}}
  return e;
}
function renderLayout(L,ctx){
  const m=modelOf(L);if(!m)return '';const dpi=Math.max(72,Math.min(600,Number(ctx.dpi)||150)),w0=ctx.width*dpi/25.4,h0=ctx.height*dpi/25.4,cap=Math.min(1,8192/w0,8192/h0,Math.sqrt(32e6/(w0*h0))),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(w0*cap));canvas.height=Math.max(1,Math.round(h0*cap));
  paint(canvas.getContext('2d'),m,(x,y)=>{const p=work(m,x,y);return [(p[0]-ctx.x0)/(ctx.x1-ctx.x0)*canvas.width,(ctx.y1-p[1])/(ctx.y1-ctx.y0)*canvas.height];},opacity(L),canvas.width/ctx.width*.26);
  const image=canvas.toDataURL('image/png');canvas.width=canvas.height=1;
  return '<image data-block-model="'+String(m.id).replace(/[^\w-]/g,'')+'" href="'+image+'" x="'+ctx.x+'" y="'+ctx.y+'" width="'+ctx.width+'" height="'+ctx.height+'" preserveAspectRatio="none"/>';
}
/* A camada aparece dentro destes limites do Layout? */
function inLayout(L,bounds){const m=modelOf(L);if(!m||opacity(L)<=0)return false;const c=data(m);if(!c.count)return false;const p=corners(m,c.box).map(q=>work(m,...q)),x=p.map(q=>q[0]),y=p.map(q=>q[1]);
  return Math.min(...x)<=bounds[2]&&Math.max(...x)>=bounds[0]&&Math.min(...y)<=bounds[3]&&Math.max(...y)>=bounds[1];}
function info(L){const m=modelOf(L);return m?{role:'blocks',count:data(m).count,label:'blocos'}:{role:'blocks',count:0,label:'modelo pendente'};}
function merge(a,b){if(!a||!b)return a||b;const e={...a,n:a.n+b.n,n3:a.n3+b.n3,n2:(a.n2||0)+(b.n2||0)};for(const k of ['xmin','ymin','zmin'])e[k]=Math.min(a[k],b[k]);for(const k of ['xmax','ymax','zmax'])e[k]=Math.max(a[k],b[k]);return e;}
api.meshViews={...base,
  isLayer:L=>isBlocks(L)||base.isLayer(L),info:L=>isBlocks(L)?info(L):base.info(L),drawLayer2D:L=>isBlocks(L)?drawLayer2D(L):base.drawLayer2D(L),layerBounds:L=>isBlocks(L)?layerBounds(L):base.layerBounds(L),
  extent3D:holes=>{const e=merge(base.extent3D(),extent3D());return holes?merge(e,holesExtent()):e;},append3D:(g,c)=>base.append3D(g,c)+append3D(g,c)+appendHoles(g,c),renderLayout:(L,c)=>isBlocks(L)?renderLayout(L,c):base.renderLayout(L,c)};
api.blockViews={isLayer:isBlocks,modelOf,touch,data,inLayout};
})(window);
