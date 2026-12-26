/* GeoMine — camada do modelo de blocos na árvore, na planta, no 3D e no Layout.
   A camada não tem feições: guarda só o identificador do modelo (S.geology.modeling.blocks).
   Entra pelo mesmo ponto das malhas geológicas (GeoMineGeology.meshViews). */
(function(root){
'use strict';
const api=root.GeoMineGeology=root.GeoMineGeology||{},B=root.GeoMineBlockModel,base=api.meshViews,cache=new WeakMap(),revs=new WeakMap();
const isBlocks=L=>L?._geology?.kind==='block-model';
const modelOf=L=>(S.geology?.modeling?.blocks||[]).find(m=>m.id===L._geology.modelId)||null;
const opacity=L=>{const o=Number(L.sym?.opacity);return Number.isFinite(o)?Math.max(0,Math.min(1,o)):1;};
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
function touch(m){window.GeoMineGeology?.sectionSourceChanged?.(m);
revs.set(m,(revs.get(m)||0)+1);}
/* Cores e olhos das classes são os da camada: valem também quando mudados na árvore. */
function classes(m,L){const s=L?.sym;return s&&s.field===m.colorBy?(s.mode==='cat'?s.cats:s.mode==='grad'?s.classes:null)||[]:[];}
function data(m){
  const L=(S.layers||[]).find(l=>isBlocks(l)&&l._geology.modelId===m.id);
  const base=L?.sym?.color||L?.color||B.DEFAULT,own=classes(m,L);
  const rev=(revs.get(m)||0)+'|'+base+'|'+own.map(c=>c.color+(c.vis===false?'-':'')).join();let c=cache.get(m);
  if(!c||c.rev!==rev||c.ids!==m.ids){
    const s=B.shown(m),q=m.palette[m.colorBy],read=B.reader(m,m.colorBy);
    if(q&&read&&own.some(c=>c.vis===false))for(let l=0;l<s.on.length;l++)if(s.on[l]&&own[B.slot(q,read(l))]?.vis===false){s.on[l]=0;s.count--;}
    const b={i0:m.nx,i1:-1,j0:m.ny,j1:-1,k0:m.nz,k1:-1};
    for(let l=0,area=m.nx*m.ny;l<s.on.length;l++)if(s.on[l]){const id=B.cellAt(m,l),k=Math.floor(id/area),r=id-k*area,j=Math.floor(r/m.nx),i=r-j*m.nx;if(i<b.i0)b.i0=i;if(i>b.i1)b.i1=i;if(j<b.j0)b.j0=j;if(j>b.j1)b.j1=j;if(k<b.k0)b.k0=k;b.k1=k;}
    const p=m.palette[m.colorBy],colors=B.colorsOf(read&&p).map((k,i)=>rgb(/^#[0-9a-f]{6}$/i.test(own[i]?.color||'')?own[i].color:k)),none=rgb(/^#[0-9a-f]{6}$/i.test(base)?base:B.DEFAULT);
    c={rev,ids:m.ids,...s,box:b,color:i=>{const v=read?read(i):NaN;return p&&Number.isFinite(v)?colors[B.slot(p,v)]||none:none;}};cache.set(m,c);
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
const labelNumber1=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1});
const labelNumber2=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2});
const blockLabelDefaults={field:'',size:11,color:'#101820'};

function labelOptions(m){
  const o=m.planLabels||{};
  return {field:typeof o.field==='string'?o.field:'',
    size:Number.isFinite(o.size)?Math.max(6,Math.min(36,o.size)):blockLabelDefaults.size,
    color:/^#[0-9a-f]{6}$/i.test(o.color)?o.color:blockLabelDefaults.color};
}
function blockLabelText(m,field){
  if(field==='none')return null;
  if(field==='name')return ()=>m.name;
  if(field==='class'){
    const palette=m.palette[m.colorBy],values=B.reader(m,m.colorBy);
    if(!palette||!values)return ()=>m.name;
    const layer=S.layers.find(l=>isBlocks(l)&&l._geology.modelId===m.id);
    const labels=classes(m,layer).map(c=>root.GeoMineNumberFormat.category(layer,c));
    return idx=>{const v=values(idx);return Number.isFinite(v)?labels[B.slot(palette,v)]||'':'';};
  }
  const attr=field.startsWith('attr:')?field.slice(5):m.colorBy,values=B.reader(m,attr);
  if(!values)return null;
  const integer=m.attrs.find(a=>a.name===attr)?.type==='int';
  return idx=>{
    const v=values(idx);if(!Number.isFinite(v))return '';
    return (!integer&&Math.abs(v)<10?labelNumber2:labelNumber1).format(v);
  };
}
// Uma etiqueta cabe na própria célula. O chamador já restringiu a grade à área visível.
function blockLabelPainter(ctx,m,cell,scale,alpha){
  const opts=labelOptions(m);
  if(opts.field==='none'||cell<(opts.field?opts.size+6:46)||alpha<=0)return null;
  const text=blockLabelText(m,opts.field);
  if(!text)return null;
  ctx.globalAlpha=alpha;ctx.font=opts.size*scale+'px Signika, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.lineWidth=3*scale;ctx.strokeStyle='#ffffffcc';ctx.fillStyle=opts.color;
  return (idx,x,y)=>{
    const value=text(idx);
    if(!value||ctx.measureText(value).width>(cell-4)*scale)return;
    ctx.strokeText(value,x,y);ctx.fillText(value,x,y);
  };
}
function renderBlockLabels(host,layer){
  const m=modelOf(layer);
  host.replaceChildren();
  if(!m)return;
  host.innerHTML='<div class="lp-cls-ctrl"><div class="gmp-hd"><span class="gmp-t">Rótulos dos blocos</span></div>'+
    '<label class="field" for="bmLabelBy">Rotular por</label><select id="bmLabelBy"></select>'+
    '<div class="params2"><label class="field">Cor do texto<input id="bmLabelColor" type="color"></label>'+
    '<label class="field">Tamanho (px)<input id="bmLabelSize" type="number" min="6" max="36" step="1"></label></div>'+
    '<div class="hint">Aproxime a vista para ler os rótulos dentro dos blocos.</div></div>';
  const by=host.querySelector('#bmLabelBy'),color=host.querySelector('#bmLabelColor'),size=host.querySelector('#bmLabelSize');
  for(const [value,name] of [['','Automático · atributo da cor'],['none','Sem rótulos'],['class','Nome da classe'],['name','Nome do modelo'],
    ...B.storedFields(m).map(a=>['attr:'+a.value,a.label]),...B.gridFields(m).map(a=>['attr:'+a.value,a.label])])by.add(new Option(name,value));
  const opts=labelOptions(m);
  by.value=Array.from(by.options).some(o=>o.value===opts.field)?opts.field:'none';
  size.value=opts.size;color.value=opts.color;
  function enable(){size.disabled=color.disabled=by.value==='none';}
  function update(){
    if(!S.layers.includes(layer)||modelOf(layer)!==m)return;
    const n=size.valueAsNumber;
    if(!Number.isFinite(n)||n<6||n>36){size.value=labelOptions(m).size;return;}
    m.planLabels={field:by.value,size:n,color:color.value};
    enable();drawLayer(layer);propRefresh();
    root.GeoMineSessionAutosave?.markDirty?.('Rótulos do modelo de blocos');
  }
  enable();by.onchange=size.onchange=color.onchange=update;
}
root.GeoMineBlockLabels={render:renderBlockLabels,painter:blockLabelPainter};

function paint(ctx,m,project,alpha,scale){
  const {canvas,top}=planImage(m),[a,b,c]=corners(m).map(p=>project(p[0],p[1])),ux=[(b[0]-a[0])/m.nx,(b[1]-a[1])/m.nx],uy=[(c[0]-a[0])/m.ny,(c[1]-a[1])/m.ny],W=ctx.canvas.width,H=ctx.canvas.height;
  if(![...a,...b,...c].every(Number.isFinite))throw new Error('Modelo de blocos fora do domínio do mapa; confira o CRS.');
  ctx.save();ctx.globalAlpha=alpha;ctx.imageSmoothingEnabled=false;ctx.setTransform(ux[0],ux[1],-uy[0],-uy[1],c[0],c[1]);ctx.drawImage(canvas,0,0);ctx.setTransform(1,0,0,1,0,0);
  const cell=Math.min(Math.hypot(...ux),Math.hypot(...uy))/scale;
  if(cell>=4.5){
    const det=ux[0]*uy[1]-uy[0]*ux[1],inv=(x,y)=>[((x-a[0])*uy[1]-uy[0]*(y-a[1]))/det,(ux[0]*(y-a[1])-(x-a[0])*ux[1])/det],q=[[0,0],[W,0],[0,H],[W,H]].map(p=>inv(...p)),
      i0=Math.max(0,Math.floor(Math.min(...q.map(p=>p[0])))),i1=Math.min(m.nx-1,Math.floor(Math.max(...q.map(p=>p[0])))),j0=Math.max(0,Math.floor(Math.min(...q.map(p=>p[1])))),j1=Math.min(m.ny-1,Math.floor(Math.max(...q.map(p=>p[1])))),
      at=(i,j)=>[a[0]+i*ux[0]+j*uy[0],a[1]+i*ux[1]+j*uy[1]];
    ctx.globalAlpha=alpha*.55;ctx.strokeStyle='#10202c';ctx.lineWidth=.6*scale;ctx.beginPath();
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){if(top[i+j*m.nx]<0)continue;const p=[at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1)];ctx.moveTo(...p[0]);ctx.lineTo(...p[1]);ctx.lineTo(...p[2]);ctx.lineTo(...p[3]);ctx.closePath();}
    ctx.stroke();
    const label=blockLabelPainter(ctx,m,cell,scale,alpha);
    if(label)for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const idx=top[i+j*m.nx];if(idx>=0)label(idx,...at(i+.5,j+.5));
    }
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
  for(const L of S.layers||[]){if(!isBlocks(L)||!treeNodeShown({o:L})||opacity(L)<=0)continue;const m=modelOf(L);if(!m)continue;const c=data(m);if(!c.count)continue;
    e=e||{xmin:Infinity,ymin:Infinity,zmin:Infinity,xmax:-Infinity,ymax:-Infinity,zmax:-Infinity,n:0,n3:0,n2:0};
    for(const p of corners(m,c.box)){const w=work(m,...p);e.xmin=Math.min(e.xmin,w[0]);e.xmax=Math.max(e.xmax,w[0]);e.ymin=Math.min(e.ymin,w[1]);e.ymax=Math.max(e.ymax,w[1]);}
    e.zmin=Math.min(e.zmin,m.oz+c.box.k0*m.dz);e.zmax=Math.max(e.zmax,m.oz+(c.box.k1+1)*m.dz);e.n+=8;e.n3+=8;}
  return e;
}
/* Cantos de cada face, em ordem que olha para fora do bloco. */
const FACE=[[[0,0,0],[0,0,1],[0,1,1],[0,1,0]],[[1,0,0],[1,1,0],[1,1,1],[1,0,1]],[[0,0,0],[1,0,0],[1,0,1],[0,0,1]],[[0,1,0],[0,1,1],[1,1,1],[1,1,0]],[[0,0,0],[0,1,0],[1,1,0],[1,0,0]],[[0,0,1],[1,0,1],[1,1,1],[0,1,1]]],
  NORMAL=[[-127,0,0],[127,0,0],[0,0,127],[0,0,-127],[0,-127,0],[0,127,0]];
function modelSignature3D(){
  return (S.layers||[]).filter(L=>isBlocks(L)&&treeNodeShown({o:L})).map(L=>{
    const m=modelOf(L);
    return [L.id,m?.id,m&&(revs.get(m)||0),opacity(L),m?.colorBy,m?.view,m?.crs];
  }).map(JSON.stringify).join('|');
}
const shellOf=(m,c)=>c.shell||(c.shell=B.sides(m,c.on));
function blockMaterial(T,alpha){
  return new T.MeshPhongMaterial({vertexColors:true,specular:0,shininess:0,side:T.DoubleSide,
    transparent:alpha<1,opacity:alpha,depthWrite:alpha>=1,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});
}
function projectGrid(m){
  if(!m.crs||m.crs===S.workCRS)return (i,j)=>[m.ox+i*m.dx,m.oy+j*m.dy];
  const project=proj4(m.crs,S.workCRS);
  return (i,j)=>{
    const xy=project.forward([m.ox+i*m.dx,m.oy+j*m.dy]);
    if(!xy.every(Number.isFinite))throw new Error('A grade está fora da área do CRS do projeto.');
    return xy;
  };
}
function blockObject(object,L,m,order,style){
  object.name=L.name;object.userData={layerId:L.id,blockModelId:m.id,blockDrawStyle:style};
  object.renderOrder=order;
  return object;
}
// Malhas pequenas mantêm arestas e índices de 16 bits, aceitos também em WebGL 1.
function blockFaceMeshes(T,m,c,shell,L,ctx,order,xy){
  const objects=[],batch=16380,nxy=m.nx*m.ny,alpha=opacity(L);
  let id=0,side=0;
  for(let offset=0;offset<shell.count;offset+=batch){
    const n=Math.min(batch,shell.count-offset),pos=new Float32Array(n*12),nor=new Int8Array(n*12),col=new Uint8Array(n*12);
    const tri=new Uint16Array(n*6),edge=new Uint16Array(n*8),faceCells=new Uint32Array(n);
    for(let f=0;f<n;f++){
      while(!(shell.mask[id]&(1<<side))){if(!shell.mask[id]||++side===6){id++;side=0;}}
      const cell=B.cellAt(m,id),k=Math.floor(cell/nxy),i=cell%m.nx,j=Math.floor(cell/m.nx)%m.ny,rgb=c.color(id),o=f*4;
      for(let q=0;q<4;q++){
        const v=FACE[side][q],p=(o+q)*3,[x,y]=xy(i+v[0],j+v[1]);
        pos[p]=x-ctx.OX;pos[p+1]=(m.oz+(k+v[2])*m.dz-ctx.zmnG)*ctx.VE;pos[p+2]=ctx.OY-y;
        col.set(rgb,p);nor.set(NORMAL[side],p);
      }
      faceCells[f]=id;tri.set([o,o+1,o+2,o,o+2,o+3],f*6);edge.set([o,o+1,o+1,o+2,o+2,o+3,o+3,o],f*8);
      if(++side===6){side=0;id++;}
    }
    const geom=new T.BufferGeometry(),position=new T.BufferAttribute(pos,3);
    geom.setAttribute('position',position);geom.setAttribute('normal',new T.BufferAttribute(nor,3,true));
    geom.setAttribute('color',new T.BufferAttribute(col,3,true));geom.setIndex(new T.BufferAttribute(tri,1));
    geom.userData.blockCells=faceCells;
    objects.push(blockObject(new T.Mesh(geom,blockMaterial(T,alpha)),L,m,order,'faces'));
    const wire=new T.BufferGeometry();
    wire.setAttribute('position',position);wire.setIndex(new T.BufferAttribute(edge,1));
    const ink=new T.LineBasicMaterial({color:0x10202c,transparent:true,opacity:.38*alpha,depthWrite:false});
    objects.push(blockObject(new T.LineSegments(wire,ink),L,m,order,'edges'));
  }
  return objects;
}
// Cada instância representa uma célula da casca. O shader elimina as faces internas pela máscara.
// O shader desenha as células em suas posições reais. O raycast do Three para
// a geometria unitária não conhece esses deslocamentos nem as faces removidas.
// blockCell é a posição do bloco no modelo (B.cellAt dá a célula da grade).
function blockInstancePicking(T,mesh,m,c,ctx,cells){
  const g=mesh.geometry,attrs=g.attributes,ids=attrs.cellId.array,sides=attrs.openSides.array;
  const south=attrs.southCorners?.array,north=attrs.northCorners?.array;
  const x0=m.ox-ctx.OX,z0=ctx.OY-m.oy,y0=(m.oz-ctx.zmnG)*ctx.VE,dh=m.dz*ctx.VE;
  const extent=new T.Box3(),bounds=c.box;
  extent.min.y=y0+bounds.k0*dh;extent.max.y=y0+(bounds.k1+1)*dh;
  if(south){
    for(const row of [south,north])for(let p=0;p<row.length;p+=2){
      extent.min.x=Math.min(extent.min.x,row[p]);extent.max.x=Math.max(extent.max.x,row[p]);
      extent.min.z=Math.min(extent.min.z,row[p+1]);extent.max.z=Math.max(extent.max.z,row[p+1]);
    }
  }else{
    extent.min.x=x0+bounds.i0*m.dx;extent.max.x=x0+(bounds.i1+1)*m.dx;
    extent.min.z=z0-(bounds.j1+1)*m.dy;extent.max.z=z0-bounds.j0*m.dy;
  }
  g.boundingBox=extent;
  g.boundingSphere=extent.getBoundingSphere(new T.Sphere());
  mesh.raycast=south?projected:regularGrid(T,m,c,mesh,[x0,y0,z0],[m.dx,dh,-m.dy]);
  // Noutra projeção os blocos não formam uma grade reta na cena: testa cada um.
  function projected(caster,hits){
    const ray=caster.ray.clone().applyMatrix4(new T.Matrix4().copy(mesh.matrixWorld).invert());
    if(!ray.intersectsBox(extent))return;
    const box=new T.Box3(),corner=Array.from({length:8},()=>new T.Vector3()),point=new T.Vector3();
    const faces=FACE.map(face=>face.map(v=>v[0]+2*v[1]+4*v[2]));
    let best=null;
    for(let n=0;n<cells.length;n++){
      const p=n*4,low=y0+ids[3*n+2]*dh,high=low+dh;
      box.min.set(Math.min(south[p],south[p+2],north[p],north[p+2]),low,Math.min(south[p+1],south[p+3],north[p+1],north[p+3]));
      box.max.set(Math.max(south[p],south[p+2],north[p],north[p+2]),high,Math.max(south[p+1],south[p+3],north[p+1],north[p+3]));
      if(!ray.intersectsBox(box))continue;
      for(let v=0;v<8;v++){
        const row=v&2?north:south,offset=p+2*(v&1);
        corner[v].set(row[offset],v&4?high:low,row[offset+1]);
      }
      for(let f=0;f<6;f++)if(sides[n]&(1<<f)){
        const [a,b,d,e]=faces[f];
        if(!ray.intersectTriangle(corner[a],corner[b],corner[d],false,point)&&
           !ray.intersectTriangle(corner[a],corner[d],corner[e],false,point))continue;
        point.applyMatrix4(mesh.matrixWorld);
        const distance=caster.ray.origin.distanceTo(point);
        if(distance<caster.near||distance>caster.far||best&&best.distance<=distance)continue;
        best={distance,point:point.clone(),object:mesh,blockCell:cells[n],instanceId:n};
      }
    }
    if(best)hits.push(best);
  }
}

function instancedSurface(T,m,c,shell,L,ctx,order,xy){
  const native=!m.crs||m.crs===S.workCRS,shape=new T.InstancedBufferGeometry(),area=m.nx*m.ny;
  const block=[],normals=[],bits=[],index=[];
  for(let s=0;s<6;s++){
    for(const v of FACE[s]){block.push(...v);normals.push(...NORMAL[s]);bits.push(1<<s);}
    const o=4*s;index.push(o,o+1,o+2,o,o+2,o+3);
  }
  shape.setAttribute('position',new T.Float32BufferAttribute(block,3));
  shape.setAttribute('normal',new T.Int8BufferAttribute(normals,3,true));shape.setAttribute('sideBit',new T.Float32BufferAttribute(bits,1));
  shape.setIndex(index);
  const n=shell.cells,ids=new Float32Array(3*n),masks=new Uint8Array(n),colors=new Uint8Array(3*n),cells=new Uint32Array(n);
  // Coluna, linha e banco vão separados: o índice da grade inteira passaria da precisão da placa (2^24).
  // No mesmo CRS eles bastam; nas outras projeções mantenha as quatro quinas XY reais.
  const bottom=native?null:new Float32Array(n*4),top=native?null:new Float32Array(n*4);
  for(let id=0,e=0;id<shell.mask.length;id++)if(shell.mask[id]){
    const cell=B.cellAt(m,id),i=cell%m.nx,j=Math.floor(cell/m.nx)%m.ny;
    ids[3*e]=i;ids[3*e+1]=j;ids[3*e+2]=Math.floor(cell/area);cells[e]=id;masks[e]=shell.mask[id];colors.set(c.color(id),3*e);
    if(!native){
      for(const [row,dj] of [[bottom,0],[top,1]]){
        const a=xy(i,j+dj),b=xy(i+1,j+dj);
        row.set([a[0]-ctx.OX,ctx.OY-a[1],b[0]-ctx.OX,ctx.OY-b[1]],e*4);
      }
    }
    e++;
  }
  shape.setAttribute('cellId',new T.InstancedBufferAttribute(ids,3));
  shape.setAttribute('openSides',new T.InstancedBufferAttribute(masks,1));
  shape.setAttribute('color',new T.InstancedBufferAttribute(colors,3,true));shape.instanceCount=n;
  if(!native){
    shape.setAttribute('southCorners',new T.InstancedBufferAttribute(bottom,4));shape.setAttribute('northCorners',new T.InstancedBufferAttribute(top,4));
  }
  const material=blockMaterial(T,opacity(L));
  material.customProgramCacheKey=()=>native?'gmBlockSurfaceLocal':'gmBlockSurfaceProjected';
  material.onBeforeCompile=shader=>{
    shader.uniforms.gmOrigin={value:new T.Vector3(m.ox-ctx.OX,(m.oz-ctx.zmnG)*ctx.VE,ctx.OY-m.oy)};
    shader.uniforms.gmStep={value:new T.Vector3(m.dx,m.dz*ctx.VE,-m.dy)};
    shader.vertexShader='attribute vec3 cellId;\nattribute float openSides, sideBit;\nuniform vec3 gmOrigin, gmStep;\n'+
      (native?'':'attribute vec4 southCorners, northCorners;\n')+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
      ${native?'vec2 mapXY=gmOrigin.xz+(cellId.xy+position.xy)*gmStep.xz;':
        'vec4 edge=mix(southCorners,northCorners,position.y); vec2 mapXY=mix(edge.xy,edge.zw,position.x);'}
      vec3 transformed=vec3(mapXY.x,gmOrigin.y+(cellId.z+position.z)*gmStep.y,mapXY.y);
      if(mod(floor(openSides/sideBit),2.0)<0.5)transformed=vec3(0.0);
    `);
  };
  const mesh=blockObject(new T.Mesh(shape,material),L,m,order,'instanced');
  blockInstancePicking(T,mesh,m,c,ctx,cells);
  // A geometria compartilhada mede só um bloco; a moldura do modelo vem de blockInstancePicking.
  mesh.frustumCulled=false;
  return mesh;
}
/* Toque sobre os blocos desenhados pela placa de vídeo: segue o raio célula a célula até a primeira à mostra. */
function regularGrid(T,m,c,mesh,from,step){
  const at=B.locator(m),n=[m.nx,m.nz,m.ny];
  return (caster,hits)=>{
    const ray=caster.ray.clone().applyMatrix4(mesh.matrixWorld.clone().invert()),o=ray.origin.toArray().map((v,a)=>(v-from[a])/step[a]),d=ray.direction.toArray().map((v,a)=>v/step[a]);
    let t=0,end=Infinity;
    for(let a=0;a<3;a++){if(!d[a]){if(o[a]<0||o[a]>=n[a])return;continue;}const p=-o[a]/d[a],q=(n[a]-o[a])/d[a];t=Math.max(t,Math.min(p,q));end=Math.min(end,Math.max(p,q));}
    if(!(t<end))return;
    const cell=o.map((v,a)=>Math.max(0,Math.min(n[a]-1,Math.floor(v+d[a]*t)))),next=cell.map((v,a)=>d[a]?(v+(d[a]>0?1:0)-o[a])/d[a]:Infinity);
    for(;;){
      const id=at(cell[0]+cell[2]*m.nx+cell[1]*m.nx*m.ny);
      if(c.on[id]){
        const point=ray.at(t,new T.Vector3()).applyMatrix4(mesh.matrixWorld),distance=caster.ray.origin.distanceTo(point);
        if(distance>=caster.near&&distance<=caster.far)hits.push({distance,point,object:mesh,blockCell:id});
        return;
      }
      const a=next[0]<=next[1]&&next[0]<=next[2]?0:next[1]<=next[2]?1:2;
      t=next[a];cell[a]+=d[a]>0?1:-1;if(cell[a]<0||cell[a]>=n[a])return;next[a]+=Math.abs(1/d[a]);
    }
  };
}
function append3D(group,ctx){
  const T=root.THREE;if(!T||!group)return 0;
  const nodes=typeof stackSync==='function'?stackSync().filter(n=>n.t==='L').map(n=>n.o):(S.layers||[]);
  let count=0;
  for(const [order,L] of nodes.entries()){
    if(!isBlocks(L)||!treeNodeShown({o:L})||opacity(L)<=0)continue;
    const m=modelOf(L);if(!m)continue;
    try{
      const c=data(m);if(!c.count)continue;
      const shell=shellOf(m,c),priority=nodes.length-order,xy=projectGrid(m);
      const ren=typeof V3!=='undefined'&&V3.ren;
      const instancing=T.InstancedBufferGeometry&&(!ren||ren.capabilities.isWebGL2||ren.extensions.has('ANGLE_instanced_arrays'));
      const objects=shell.count>130000&&instancing?[instancedSurface(T,m,c,shell,L,ctx,priority,xy)]:
        blockFaceMeshes(T,m,c,shell,L,ctx,priority,xy);
      for(const o of objects)group.add(o);
      count++;L._meshRenderError=null;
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
/* A Cava compartilha a projeção em planta e o cache do 2D. Apenas o sistema
   de coordenadas e a transformação em pixels mudam entre os dois mapas. */
function cavaLayer(L,crs){
  if(!isBlocks(L)||!treeNodeShown({o:L}))return null;
  const m=modelOf(L),alpha=opacity(L);
  if(!m||alpha<=0)return null;
  const visible=data(m);
  if(!visible.count)return null;
  const from=m.crs||S.workCRS;
  const xy=from===crs?(x,y)=>[x,y]:(x,y)=>reproj(from,crs,x,y);
  const points=corners(m,visible.box).map(([x,y])=>xy(x,y));
  if(!points.every(p=>p.every(Number.isFinite)))return null;
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  return {layerId:L.id,name:L.name,bounds:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)],
    drawBlocks(ctx,toScreen,dpr){
      ctx.save();
      try{
        paint(ctx,m,(x,y)=>{
          const p=toScreen(...xy(x,y));
          return [p[0]*dpr,p[1]*dpr];
        },alpha,dpr);
        L._meshRenderError=null;
      }catch(error){report(L,error);}
      finally{ctx.restore();}
    }};
}

api.blockViews={isLayer:isBlocks,modelOf,touch,data,planIndex:(m,i,j)=>planImage(m).top[i+j*m.nx],inLayout,cavaLayer,signature3D:modelSignature3D};
})(window);
