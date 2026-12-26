/* GeoMine — modelo de blocos regular (núcleo sem interface, usado também nos testes).
   Índice do bloco: i + j·nx + k·nx·ny, a partir do canto inferior sudoeste (ox, oy, oz).
   Atributos em Float32; bloco sem valor é NaN, nunca zero. `mask` guarda as restrições
   (1 = dentro) e pode ser refeita a qualquer momento: nenhum bloco é apagado. */
(function(root){
'use strict';
const MAX=2000000,fail=m=>{throw new Error(m);};
const total=m=>m.nx*m.ny*m.nz;
function create(o){
  const m={id:o.id,name:o.name||'Modelo de blocos',crs:o.crs,ox:+o.ox,oy:+o.oy,oz:+o.oz,dx:+o.dx,dy:+o.dy,dz:+o.dz,nx:Math.round(o.nx),ny:Math.round(o.ny),nz:Math.round(o.nz),attrs:[],vals:{},palette:{},restrictions:[],mask:null,colorBy:'',view:{}};
  if(![m.ox,m.oy,m.oz].every(Number.isFinite))fail('Informe a origem X, Y e Z do modelo.');
  if(![m.dx,m.dy,m.dz].every(v=>v>0&&Number.isFinite(v)))fail('As dimensões do bloco devem ser positivas.');
  if(![m.nx,m.ny,m.nz].every(v=>v>=1&&Number.isInteger(v)))fail('O modelo precisa de pelo menos um bloco em cada eixo.');
  if(total(m)>MAX)fail('O modelo teria '+total(m).toLocaleString('pt-BR')+' blocos; o limite no aparelho é '+MAX.toLocaleString('pt-BR')+'. Aumente o bloco ou reduza a extensão.');
  return m;
}
/* Grade que envolve os limites, com folga, alinhada a múltiplos do bloco. */
function fit(b,d,margin){
  const g=(lo,hi,s,m)=>{const a=Math.floor((lo-m)/s+1e-9)*s,n=Math.max(1,Math.ceil((hi+m-a)/s-1e-9));return [a,n];};
  const [ox,nx]=g(b.minX,b.maxX,d.dx,margin.xy),[oy,ny]=g(b.minY,b.maxY,d.dy,margin.xy),[oz,nz]=g(b.minZ,b.maxZ,d.dz,margin.z);
  return {ox,oy,oz,nx,ny,nz};
}
/* Restrições por coluna de blocos. Cada uma devolve quantas colunas ficaram sem resposta. */
function applySurface(m,mask,mode,z,mesh){
  let missing=0;const nxy=m.nx*m.ny,cols=mesh?solidColumns(m,mesh):null;
  for(let j=0;j<m.ny;j++)for(let i=0;i<m.nx;i++){
    const c=i+j*m.nx,s=cols?(cols.get(c)||[]).reduce((a,b)=>Math.max(a,b),-Infinity):z(m.ox+(i+.5)*m.dx,m.oy+(j+.5)*m.dy);
    if(!Number.isFinite(s)){missing++;for(let k=0;k<m.nz;k++)mask[c+k*nxy]=0;continue;}
    for(let k=0;k<m.nz;k++){const h=m.oz+(k+.5)*m.dz;if(mode==='above'?h<s:h>s)mask[c+k*nxy]=0;}
  }
  return missing;
}
/* polygons: um conjunto de anéis por feição (furos contam por paridade; feições se somam). */
function applyPolygon(m,mask,mode,polygons){
  const nxy=m.nx*m.ny;
  for(let j=0;j<m.ny;j++)for(let i=0;i<m.nx;i++){
    const x=m.ox+(i+.5)*m.dx,y=m.oy+(j+.5)*m.dy;let inside=false;
    for(const rings of polygons){if(inside)break;for(const r of rings)for(let a=0,b=r.length-1;a<r.length;b=a++){const p=r[a],q=r[b];if((p[1]>y)!==(q[1]>y)&&x<(q[0]-p[0])*(y-p[1])/(q[1]-p[1])+p[0])inside=!inside;}}
    if(inside===(mode==='out'))for(let k=0;k<m.nz;k++)mask[i+j*m.nx+k*nxy]=0;
  }
  return 0;
}
/* Sólido fechado: cruza a vertical de cada coluna com os triângulos; dentro = número ímpar de
   faces acima do centro. O desvio mínimo em X/Y evita contar duas vezes arestas e vértices. */
function solidColumns(m,mesh,exact=false){
  if(mesh.columns)return mesh.columns(m);
  const cols=new Map(),ex=exact?0:m.dx*1.7e-6,ey=exact?0:m.dy*2.3e-6;
  for(const f of mesh.faces){
    const [a,b,c]=f.map(i=>mesh.vertices[i]),det=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);if(!det)continue;
    const i0=Math.max(0,Math.ceil((Math.min(a[0],b[0],c[0])-ex-m.ox)/m.dx-.5)),i1=Math.min(m.nx-1,Math.floor((Math.max(a[0],b[0],c[0])-ex-m.ox)/m.dx-.5)),
      j0=Math.max(0,Math.ceil((Math.min(a[1],b[1],c[1])-ey-m.oy)/m.dy-.5)),j1=Math.min(m.ny-1,Math.floor((Math.max(a[1],b[1],c[1])-ey-m.oy)/m.dy-.5));
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const x=m.ox+(i+.5)*m.dx+ex,y=m.oy+(j+.5)*m.dy+ey,u=((x-a[0])*(c[1]-a[1])-(c[0]-a[0])*(y-a[1]))/det,v=((b[0]-a[0])*(y-a[1])-(x-a[0])*(b[1]-a[1]))/det;
      const eps=exact?1e-12:0;if(u< -eps||v< -eps||u+v>1+eps)continue;const n=i+j*m.nx;let l=cols.get(n);if(!l)cols.set(n,l=[]);l.push(a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]));
    }
  }
  return cols;
}
function applySolid(m,mask,mode,mesh){
  const cols=solidColumns(m,mesh),nxy=m.nx*m.ny;let open=0;
  for(let c=0;c<nxy;c++){
    const z=cols.get(c);if(z&&z.length%2)open++;
    for(let k=0;k<m.nz;k++){let inside=false;if(z){const h=m.oz+(k+.5)*m.dz;let n=0;for(const v of z)if(v>h)n++;inside=n%2===1;}
      if(inside===(mode==='out'))mask[c+k*nxy]=0;}
  }
  return open;
}
/* list: [{type:'surface'|'solid'|'polygon',mode,name,z|mesh|polygons}] → {mask,notes,active} */
function restrict(m,list){
  if(!list.length)return {mask:null,active:total(m),notes:[]};
  const mask=new Uint8Array(total(m)).fill(1),notes=[];
  for(const r of list){
    const n=r.type==='surface'?applySurface(m,mask,r.mode,r.z,r.mesh):r.type==='solid'?applySolid(m,mask,r.mode,r.mesh):applyPolygon(m,mask,r.mode,r.polygons);
    if(n)notes.push(r.name+': '+n.toLocaleString('pt-BR')+(r.type==='surface'?' colunas de blocos fora da superfície foram excluídas':' colunas cruzam um número ímpar de faces; confira se o sólido é fechado'));
  }
  let active=0;for(let i=0;i<mask.length;i++)active+=mask[i];
  return {mask,active,notes};
}
const valid=(m,v,i)=>(!m.mask||m.mask[i])&&Number.isFinite(v[i]);
function range(m,name){const v=m.vals[name];let min=Infinity,max=-Infinity,n=0,sum=0;if(v)for(let i=0;i<v.length;i++)if(valid(m,v,i)){n++;sum+=v[i];if(v[i]<min)min=v[i];if(v[i]>max)max=v[i];}return {n,min,max,mean:n?sum/n:NaN};}
/* Os teores são gravados em 32 bits: 0,7 vira 0,69999999 e, comparado com o corte digitado (64 bits),
   o bloco com teor igual ao corte ficava de fora. A comparação é feita com os dois lados em 32 bits. */
const atinge=(teor,corte)=>Math.fround(teor)>=Math.fround(corte);
/* Tonelagem e teor acima de cada corte. o: {attr,density,densityAttr,cutoffs,classAttr,classes} */
function resources(m,o){
  const v=m.vals[o.attr];if(!v)fail('Escolha o atributo de teor.');
  const dens=o.densityAttr?m.vals[o.densityAttr]:null,cls=o.classAttr?m.vals[o.classAttr]:null,vol=m.dx*m.dy*m.dz,cuts=o.cutoffs.slice().sort((a,b)=>a-b);
  if(!cuts.length||!cuts.every(Number.isFinite))fail('Informe os teores de corte.');
  if(!dens&&!(o.density>0))fail('Informe a densidade (t/m³).');
  const keys=cls?[...o.classes,'total']:['total'],out=cuts.map(c=>({cutoff:c,by:Object.fromEntries(keys.map(k=>[k,{blocks:0,volume:0,tonnes:0,metal:0}]))}));let noDensity=0;
  for(let i=0;i<v.length;i++){
    if(!valid(m,v,i))continue;const d=dens?dens[i]:o.density;if(!(d>0)){noDensity++;continue;}
    const k=cls?String(cls[i]):null;
    for(const r of out){if(!atinge(v[i],r.cutoff))break;for(const q of k!==null&&r.by[k]?[k,'total']:['total']){const e=r.by[q];e.blocks++;e.volume+=vol;e.tonnes+=vol*d;e.metal+=vol*d*v[i];}}
  }
  for(const r of out)for(const e of Object.values(r.by))e.grade=e.tonnes?e.metal/e.tonnes:NaN;
  return {rows:out,keys,noDensity,volume:vol};
}
/* Cores por atributo: faixas de valor (num) ou categorias (cat). A mesma tabela alimenta a
   planta, o 3D e a legenda da árvore e do Layout. */
const RAMP=['#3154aa','#3e9ed6','#5cbb78','#f6d34a','#f08a30','#c82626'],DEFAULT='#768696',
  CLASSES=[{value:1,label:'Medido',color:'#2f9e5b'},{value:2,label:'Indicado',color:'#f0b429'},{value:3,label:'Inferido',color:'#d9534f'}],
  CATS=['#3e9ed6','#f08a30','#5cbb78','#c82626','#8e6bbf','#a9774f','#d978b5','#7f8c8d','#c4b52e','#2fb0b0','#3154aa','#e6a5a1'];
const nice=v=>v===0?0:Number(v.toPrecision(3));
// Campos calculados no centro da célula. O índice segue a ordem X, Y, banco do modelo.
const AXES=[
  {key:'z',label:'Cota do centro',axis:'z',description:'Elevação do centro de cada bloco.'},
  {key:'k',label:'Banco',axis:'z',description:'Número do nível da grade, contado a partir da base.'},
  {key:'x',label:'Leste (X)',axis:'x',description:'Coordenada X do centro do bloco no CRS do modelo.'},
  {key:'y',label:'Norte (Y)',axis:'y',description:'Coordenada Y do centro do bloco no CRS do modelo.'}
];
function gridFields(m){
  return AXES.map(a=>{
    let value='@grid:'+a.key;
    while(Object.prototype.hasOwnProperty.call(m.vals,value))value='@'+value;
    return {...a,value};
  });
}
// Campos efetivamente gravados na grade; a máscara de visualização não apaga o teor.
const storedPresence=new WeakMap();
function hasBlockValues(values,n){
  if(!ArrayBuffer.isView(values)||values.length!==n)return false;
  if(!storedPresence.has(values))storedPresence.set(values,values.some(Number.isFinite));
  return storedPresence.get(values);
}
const methodNames={ok:'krigagem ordinária',id2:'ID²',idw:'ID²',vmp:'vizinho mais próximo',nn:'vizinho mais próximo'};
const gradeParts=/^(?:(ok|id2|idw|vmp|nn|ko|krig|estim|estimado)_)(.+)$|^(.+?)_(ok|id2|idw|vmp|nn|ko|krig|estim|est|estimado|estimada)(?:_\d+)?$/;
function identity(name){
  const text=String(name||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
  return text.replace(/[^a-z0-9%]+/g,'_').replace(/^_+|_+$/g,'');
}
function storedField(m,a){
  const name=a.name,source=a.source||{},key=identity(name);
  const suffix=key.match(/(?:^|_)(classe|class|classificacao|kv|ke|slope|ns|nh|dmin|davg)$/);
  const kind=suffix?(/^(classe|class|classificacao)$/.test(suffix[1])?'class':'quality'):'value';
  const stem=suffix?key.slice(0,suffix.index):key;
  const versionless=stem.replace(/^((?:ok|id2|idw|vmp|nn|ko|krig|estim|estimado)_.+)_[0-9]+$/,'$1');
  const methodSplit=versionless.match(gradeParts);
  const method=source.method||(methodSplit&&(methodSplit[1]||methodSplit[4]))||'';
  const variable=source.variable||source.column||(methodSplit?(methodSplit[2]||methodSplit[3]):suffix?stem:name);
  const title=variableName(variable);
  const displayMethod=methodNames[method]||method;
  let label=fieldLabel(m,name);
  if(!a.label&&kind==='value'&&!source.variable&&methodSplit)label=title+' · '+name;
  if(!a.label&&kind==='class'&&title)label=name+' · classificação';
  return {value:name,label,kind,variable,method,unit:a.unit||source.unit||'',
    campaign:source.campaign||'',description:kind==='class'?'Classificação por bloco.':
      kind==='quality'?'Indicador da estimativa por bloco.':
      [source.campaign,displayMethod].filter(Boolean).join(' · ')||'Valores gravados por bloco.'};
}
function storedFields(m){
  return m.attrs.filter(a=>hasBlockValues(m.vals[a.name],total(m))).map(a=>storedField(m,a));
}

function gridAxis(m,name){
  if(typeof name!=='string'||!name.startsWith('@'))return null;
  return gridFields(m).find(a=>a.value===name)||null;
}
const oxideNames={cao:'CaO',mgo:'MgO',sio2:'SiO2',al2o3:'Al2O3',fe2o3:'Fe2O3',k2o:'K2O',na2o:'Na2O',so3:'SO3'};
function variableName(name){
  const key=String(name||'').trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(oxideNames,key)?oxideNames[key]:String(name||'');
}
function fieldLabel(m,name){
  if(!name)return '';
  const axis=gridAxis(m,name);
  if(axis)return axis.label;
  const a=m.attrs.find(a=>a.name===name);
  if(!a)return name;
  if(a.label)return a.label;
  const source=a.source||{},methods={idw:'ID²',ok:'krigagem ordinária',nn:'vizinho mais próximo'};
  const meta=[variableName(source.variable),methods[source.method]||source.method].filter(Boolean).join(' · ');
  return meta?name+' ('+meta+')':name;
}
function axisDefinition(m,a){
  const stride=a.axis==='x'?1:a.axis==='y'?m.nx:m.nx*m.ny;
  const count=m['n'+a.axis],step=m['d'+a.axis],origin=m['o'+a.axis];
  return {count,ordinal:i=>Math.floor(i/stride)%count,center:k=>a.key==='k'?k+1:origin+(k+.5)*step};
}
// Um único leitor serve ao filtro, às plantas, ao 3D e às seções sem criar uma matriz de coordenadas.
function reader(m,name){
  const stored=m.vals[name];
  if(stored&&ArrayBuffer.isView(stored))return i=>stored[i];
  const axis=gridAxis(m,name);
  if(!axis)return null;
  const a=axisDefinition(m,axis);
  return i=>a.center(a.ordinal(i));
}
function gridPalette(m,axis,method,n){
  const a=axisDefinition(m,axis),bins=m.mask?new Uint32Array(a.count):null;
  let first=0,last=a.count-1,sum=total(m);
  if(bins){
    sum=0;first=a.count;last=-1;
    for(let i=0;i<m.mask.length;i++)if(m.mask[i]){
      const k=a.ordinal(i);bins[k]++;sum++;if(k<first)first=k;if(k>last)last=k;
    }
  }
  if(!sum)return {mode:'num',breaks:[0,1],colors:[RAMP[0]]};
  const small=[],limit=Math.max(n,12);
  for(let k=first;k<=last&&small.length<=limit;k++)if(!bins||bins[k])small.push(k);
  if(axis.key==='k'&&small.length<=12){
    const items=small.map((k,i)=>({value:k+1,label:'Banco '+(k+1),color:CATS[i]}));
    return {mode:'cat',items};
  }
  const lo=a.center(first),hi=a.center(last),breaks=[lo];
  if(small.length<=n){
    // Cada coordenada ocupada recebe uma cor; o limite fica entre dois centros.
    for(let i=1;i<small.length;i++)breaks.push((a.center(small[i-1])+a.center(small[i]))/2);
  }else{
    let k=first,prefix=bins?bins[k]:0;
    for(let j=1;j<n;j++){
      let b=lo+(hi-lo)*j/n;
      if(method!=='equal'){
        if(bins){
          const rank=Math.round((sum-1)*j/n);
          while(prefix<=rank&&k<last)prefix+=bins[++k];
          b=a.center(k);
        }else{
          b=a.center(Math.floor(Math.round((sum-1)*j/n)/(sum/a.count)));
        }
      }
      if(b>breaks[breaks.length-1]&&b<hi)breaks.push(b);
    }
    if(n>1&&breaks.length===1&&hi>lo)breaks.push((lo+hi)/2);
  }
  breaks.push(hi);
  const size=breaks.length-1;
  return {mode:'num',breaks,colors:Array.from({length:size},(_,i)=>RAMP[size===1?0:Math.round(i*(RAMP.length-1)/(size-1))])};
}

function palette(m,name,method='quantile',n=6){
  const axis=gridAxis(m,name);
  if(axis)return gridPalette(m,axis,method,n);
  const at=m.attrs.find(a=>a.name===name),v=m.vals[name];if(!at||!v)return null;
  if(/_classe$/.test(name))return {mode:'cat',items:CLASSES.map(c=>({...c}))};
  const live=[];for(let i=0;i<v.length;i++)if(valid(m,v,i))live.push(v[i]);if(!live.length)return {mode:'num',breaks:[0,1],colors:[RAMP[0]]};
  if(at.type==='int'){const set=[...new Set(live)].sort((a,b)=>a-b);if(set.length<=12)return {mode:'cat',items:set.map((value,i)=>({value,label:String(value),color:CATS[i]}))};}
  const s=Float32Array.from(live).sort(),lo=s[0],hi=s[s.length-1],inner=[];
  for(let i=1;i<n;i++){const b=nice(method==='equal'?lo+(hi-lo)*i/n:s[Math.round((s.length-1)*i/n)]);if(b>lo&&b<hi&&!(inner.length&&b<=inner[inner.length-1]))inner.push(b);}
  const breaks=[lo,...inner,hi],k=breaks.length-1;
  return {mode:'num',breaks,colors:Array.from({length:k},(_,i)=>RAMP[k===1?0:Math.round(i*(RAMP.length-1)/(k-1))])};
}
/* Posição do valor na tabela de cores (−1 = fora de qualquer categoria). */
function slot(p,v){
  if(p.mode==='cat')return p.items.findIndex(c=>c.value===v);
  let i=0;while(i<p.colors.length-1&&v>=p.breaks[i+1])i++;return i;
}
const colorsOf=p=>p?p.mode==='cat'?p.items.map(c=>c.color):p.colors:[];
/* Blocos à mostra: restrições, faixa de valores, janela de corte e atributo escolhido. */
function shown(m){
  const read=reader(m,m.colorBy),w=m.view||{},n=total(m),out=new Uint8Array(n),lim=(k,d)=>w[k]===''||w[k]==null||!Number.isFinite(+w[k])?d:+w[k],
    lo=lim('min',-Infinity),hi=lim('max',Infinity),x0=lim('x0',-Infinity),x1=lim('x1',Infinity),y0=lim('y0',-Infinity),y1=lim('y1',Infinity),z0=lim('z0',-Infinity),z1=lim('z1',Infinity);let count=0;
  for(let k=0,i=0;k<m.nz;k++){const z=m.oz+(k+.5)*m.dz;if(z<z0||z>z1){i+=m.nx*m.ny;continue;}
    for(let j=0;j<m.ny;j++){const y=m.oy+(j+.5)*m.dy;if(y<y0||y>y1){i+=m.nx;continue;}
      for(let c=0;c<m.nx;c++,i++){const x=m.ox+(c+.5)*m.dx;if(x<x0||x>x1||m.mask&&!m.mask[i])continue;if(read){const value=read(i);if(!(value>=lo&&value<=hi))continue;}out[i]=1;count++;}}}
  return {on:out,count};
}
/* Faces entre um bloco à mostra e o vazio: o miolo não vai para a placa de vídeo. */
function faces(m,on){
  const {nx,ny,nz}=m,sx=1,sy=nx,sz=nx*ny,out=[];
  for(let k=0,l=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++,l++){
    if(!on[l])continue;
    if(i===0||!on[l-sx])out.push(l,0);if(i===nx-1||!on[l+sx])out.push(l,1);
    if(j===0||!on[l-sy])out.push(l,2);if(j===ny-1||!on[l+sy])out.push(l,3);
    if(k===0||!on[l-sz])out.push(l,4);if(k===nz-1||!on[l+sz])out.push(l,5);
  }
  return out;
}
/* Planta: bloco mais alto à mostra em cada coluna, ou o banco da cota pedida. −1 = vazio. */
function plan(m,on,level){
  const nxy=m.nx*m.ny,out=new Int32Array(nxy).fill(-1);
  if(Number.isFinite(level)){const k=Math.floor((level-m.oz)/m.dz+1e-9);if(k>=0&&k<m.nz)for(let c=0;c<nxy;c++)if(on[c+k*nxy])out[c]=c+k*nxy;return out;}
  for(let k=m.nz-1;k>=0;k--)for(let c=0;c<nxy;c++)if(out[c]<0&&on[c+k*nxy])out[c]=c+k*nxy;
  return out;
}
function csv(m){
  const names=m.attrs.map(a=>a.name),lines=['X;Y;Z;DX;DY;DZ'+names.map(n=>';'+n).join('')],f=v=>String(v).replace('.',',');let l=0;
  for(let k=0;k<m.nz;k++)for(let j=0;j<m.ny;j++)for(let i=0;i<m.nx;i++,l++){if(m.mask&&!m.mask[l])continue;
    lines.push([m.ox+(i+.5)*m.dx,m.oy+(j+.5)*m.dy,m.oz+(k+.5)*m.dz,m.dx,m.dy,m.dz].map(v=>f(+v.toFixed(4))).join(';')+names.map(n=>{const v=m.vals[n][l];return ';'+(Number.isFinite(v)?f(+v.toPrecision(7)):'');}).join(''));}
  return '\uFEFF'+lines.join('\r\n')+'\r\n';
}
/* --- gravação no .ccmgis: só os blocos com valor, em base64 --- */
function b64(u8){let s='';for(let i=0;i<u8.length;i+=32768)s+=String.fromCharCode.apply(null,u8.subarray(i,i+32768));return btoa(s);}
function unb64(s){const t=atob(s),u=new Uint8Array(t.length);for(let i=0;i<t.length;i++)u[i]=t.charCodeAt(i);return u;}
function bits(n,test){const u=new Uint8Array(Math.ceil(n/8));for(let i=0;i<n;i++)if(test(i))u[i>>3]|=1<<(i&7);return u;}
const encoded=new WeakMap();
function encodeMask(mask){
  if(!mask)return null;
  let data=encoded.get(mask);
  if(!data){data=b64(bits(mask.length,i=>mask[i]));encoded.set(mask,data);}
  return data;
}
function decodeMask(text,n){
  if(!text)return null;
  const bytes=unb64(text);
  if(bytes.length!==Math.ceil(n/8))throw new Error('A máscara de blocos tem tamanho incompatível com a grade.');
  const mask=Uint8Array.from({length:n},(_,i)=>(bytes[i>>3]>>(i&7))&1);
  encoded.set(mask,text);return mask;
}
function encodeArray(v){
  let e=encoded.get(v);if(e)return e;
  let n=0,small=true;for(let i=0;i<v.length;i++)if(Number.isFinite(v[i])){n++;if(small&&(v[i]<0||v[i]>255||v[i]!==Math.floor(v[i])))small=false;}
  const data=small?new Uint8Array(n):new Float32Array(n);for(let i=0,p=0;i<v.length;i++)if(Number.isFinite(v[i]))data[p++]=v[i];
  e={type:small?'u8':'f32',where:n===v.length?null:b64(bits(v.length,i=>Number.isFinite(v[i]))),data:b64(new Uint8Array(data.buffer))};encoded.set(v,e);return e;
}
function decodeArray(e,n){
  const u=unb64(e.data),d=e.type==='u8'?u:new Float32Array(u.buffer),w=e.where?unb64(e.where):null,v=new Float32Array(n).fill(NaN);
  for(let i=0,p=0;i<n;i++)if(!w||w[i>>3]&(1<<(i&7)))v[i]=d[p++];
  encoded.set(v,e);return v;
}
function pack(m){
  const {vals,mask,...rest}=m;let em=null;
  // Modelo ainda compactado (abertura interrompida): segue como veio do arquivo.
  if(typeof mask==='string'||m.attrs.some(a=>!ArrayBuffer.isView(vals[a.name])))return m;
  if(mask)em=encodeMask(mask);
  return {...rest,mask:em,vals:Object.fromEntries(m.attrs.map(a=>[a.name,encodeArray(vals[a.name])]))};
}
function unpack(o){
  const m={...create(o),...o,vals:{},mask:null},n=total(m);
  if(o.mask)m.mask=decodeMask(o.mask,n);
  const values=o.vals||{},attrs=new Map();
  for(const a of o.attrs||[]){
    const field=typeof a==='string'?{name:a}:a;
    if(field&&Object.prototype.hasOwnProperty.call(values,field.name))attrs.set(field.name,{...field});
  }
  for(const [name,value] of Object.entries(values)){
    if(!value||!(ArrayBuffer.isView(value)||Array.isArray(value)||typeof value.data==='string'))continue;
    if(!attrs.has(name))attrs.set(name,{name,type:/_classe$/.test(name)?'int':'real'});
  }
  m.attrs=[...attrs.values()];
  for(const a of m.attrs){
    const value=values[a.name];
    if(Array.isArray(value)||ArrayBuffer.isView(value)){
      if(value.length!==n)throw new Error('Quantidade de valores incompatível no atributo '+a.name+'.');
      m.vals[a.name]=Float32Array.from(value,x=>x==null||x===''?NaN:Number(x));
    }else m.vals[a.name]=decodeArray(value,n);
  }
  return m;
}
root.GeoMineBlockModel=Object.freeze({MAX,total,create,fit,restrict,range,resources,palette,reader,gridFields,fieldLabel,variableName,storedFields,slot,colorsOf,shown,faces,plan,csv,pack,unpack,encodeMask,decodeMask,surfaceColumns:solidColumns,DEFAULT});
})(typeof window!=='undefined'?window:globalThis);
