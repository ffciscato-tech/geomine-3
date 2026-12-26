/* GeoMine — modelo de blocos regular (núcleo sem interface, usado também nos testes).
   Célula da grade: i + j·nx + k·nx·ny, a partir do canto inferior sudoeste (ox, oy, oz).
   A grade é só a régua. Ocupam memória apenas os blocos guardados: `ids` traz as células deles, em
   ordem crescente, e null quer dizer a grade inteira. Atributos (Float32), `mask` e tudo o que recebe
   "índice do bloco" usam a POSIÇÃO em `ids`, nunca a célula: de posição para célula, cellAt; de célula
   para posição, locator (−1 = bloco que não está guardado). Bloco sem valor é NaN, nunca zero.
   `mask` separa os ativos (1) entre os guardados; null = todos. Fica guardado o bloco ativo e o que já
   tem algum valor: apertar uma restrição não apaga teor calculado. */
(function(root){
'use strict';
/* MAX: blocos guardados. GRID: células da grade que a régua pode ter. PLANE: colunas (a planta é uma
   imagem com um ponto por coluna). */
const MAX=2000000,GRID=100000000,PLANE=4000000,fail=m=>{throw new Error(m);},pt=n=>n.toLocaleString('pt-BR');
const total=m=>m.nx*m.ny*m.nz;
const size=m=>m.ids?m.ids.length:total(m);
const cellAt=(m,p)=>m.ids?m.ids[p]:p;
/* within: o modelo já nasce restrito a um corpo; só os blocos de dentro contam para o limite. */
function create(o,within=false){
  const m={id:o.id,name:o.name||'Modelo de blocos',crs:o.crs,ox:+o.ox,oy:+o.oy,oz:+o.oz,dx:+o.dx,dy:+o.dy,dz:+o.dz,nx:Math.round(o.nx),ny:Math.round(o.ny),nz:Math.round(o.nz),attrs:[],vals:{},palette:{},restrictions:[],ids:null,mask:null,colorBy:'',view:{}};
  if(![m.ox,m.oy,m.oz].every(Number.isFinite))fail('Informe a origem X, Y e Z do modelo.');
  if(![m.dx,m.dy,m.dz].every(v=>v>0&&Number.isFinite(v)))fail('As dimensões do bloco devem ser positivas.');
  if(![m.nx,m.ny,m.nz].every(v=>v>=1&&Number.isInteger(v)))fail('O modelo precisa de pelo menos um bloco em cada eixo.');
  if(!within&&total(m)>MAX)fail('O modelo teria '+pt(total(m))+' blocos; o limite no aparelho é '+pt(MAX)+'. Guarde só os blocos dentro de um corpo, aumente o bloco ou reduza a extensão.');
  if(total(m)>GRID||m.nx*m.ny>PLANE)fail('A grade teria '+pt(total(m))+' células, demais até para guardar só o corpo (até '+pt(GRID)+', com '+pt(PLANE)+' por banco). Aumente o bloco ou reduza a extensão.');
  return m;
}
/* Conjunto de células da grade: um bit por célula. */
const ones=v=>{v-=v>>>1&0x55555555;v=(v&0x33333333)+(v>>>2&0x33333333);return Math.imul(v+(v>>>4)&0x0f0f0f0f,0x01010101)>>>24;};
function cellSet(n,ids){
  const bits=new Uint32Array((n>>>5)+1),add=c=>{bits[c>>>5]|=1<<(c&31);};
  if(ids)for(let i=0;i<ids.length;i++)add(ids[i]);
  const count=()=>{let q=0;for(let w=0;w<bits.length;w++)q+=ones(bits[w]);return q;};
  return {add,has:c=>bits[c>>>5]>>>(c&31)&1,count,
    list(){const out=new Int32Array(count());
      for(let w=0,p=0;w<bits.length;w++)for(let v=bits[w];v;v&=v-1)out[p++]=w*32+31-Math.clz32(v&-v);return out;},
    /* célula → ordem dela no conjunto (−1 = fora) */
    rank(){const before=new Uint32Array(bits.length);for(let w=1;w<bits.length;w++)before[w]=before[w-1]+ones(bits[w-1]);
      return c=>{const w=c>>>5,b=1<<(c&31),v=bits[w];return v&b?before[w]+ones(v&b-1):-1;};}};
}
const locators=new WeakMap(),same=c=>c;
function locator(m){
  if(!m.ids)return same;
  let f=locators.get(m.ids);if(!f){f=cellSet(total(m),m.ids).rank();locators.set(m.ids,f);}
  return f;
}
/* Células ativas em ordem; null = a grade inteira. */
function active(m){
  if(!m.mask)return m.ids;
  let q=0;for(let p=0;p<m.mask.length;p++)if(m.mask[p])q++;
  const out=new Int32Array(q);for(let p=0,o=0;p<m.mask.length;p++)if(m.mask[p])out[o++]=cellAt(m,p);return out;
}
const counts=new WeakMap();
function activeCount(m){
  if(!m.mask)return size(m);
  let q=counts.get(m.mask);if(q==null){q=0;for(let p=0;p<m.mask.length;p++)if(m.mask[p])q++;counts.set(m.mask,q);}
  return q;
}
/* União de duas listas em ordem crescente. */
function union(a,b){
  const out=new Int32Array(a.length+b.length);let i=0,j=0,n=0;
  while(i<a.length||j<b.length){const x=i<a.length?a[i]:Infinity,y=j<b.length?b[j]:Infinity;out[n++]=x<y?x:y;if(x<=y)i++;if(y<=x)j++;}
  return n===out.length?out:out.slice(0,n);
}
/* 1 nas células de `keep` que estão em `ids` (⊂ keep); null quando são todas. */
function flags(keep,ids){
  if(ids.length===keep.length)return null;
  const out=new Uint8Array(keep.length);for(let p=0,q=0;q<ids.length;p++)if(keep[p]===ids[q]){out[p]=1;q++;}
  return out;
}
/* Células com algum valor gravado. */
function valued(m){
  const v=m.attrs.map(a=>m.vals[a.name]).filter(ArrayBuffer.isView),n=size(m);if(!v.length)return new Int32Array(0);
  const hit=new Uint8Array(n);let q=0;
  for(const a of v)for(let p=0;p<n;p++)if(!hit[p]&&Number.isFinite(a[p])){hit[p]=1;q++;}
  const out=new Int32Array(q);for(let p=0,o=0;p<n;p++)if(hit[p])out[o++]=cellAt(m,p);return out;
}
/* Troca a lista de blocos guardados e leva os valores junto. */
function rehouse(m,keep){
  const old=m.ids,n=total(m);if(keep&&keep.length===n)keep=null;
  if(old===keep||old&&keep&&old.length===keep.length&&old.every((c,p)=>c===keep[p]))return;
  const N=keep?keep.length:n,M=old?old.length:n,vals={};
  for(const a of m.attrs){const v=m.vals[a.name];if(!ArrayBuffer.isView(v))continue;const w=new Float32Array(N).fill(NaN);
    for(let p=0,q=0;p<M&&q<N;){const x=old?old[p]:p,y=keep?keep[q]:q;if(x===y)w[q++]=v[p++];else if(x<y)p++;else q++;}
    vals[a.name]=w;}
  Object.assign(m.vals,vals);m.ids=keep;
}
const excess=(n,max=MAX)=>fail('Ficariam '+pt(n)+' blocos dentro das restrições; o limite no aparelho é '+pt(max)+'. Aumente o bloco ou restrinja mais.');
/* Define os blocos ativos (células em ordem, ou null = a grade inteira). Nada muda se passar do limite. */
function activate(m,ids){
  const n=total(m);if(ids&&ids.length===n)ids=null;
  if(!ids){if(n>MAX)fail('Sem restrição o modelo teria '+pt(n)+' blocos; o limite no aparelho é '+pt(MAX)+'. Mantenha o corpo, aplique outro no lugar dele ou crie um modelo com blocos maiores.');rehouse(m,null);m.mask=null;return m;}
  if(ids.length>MAX)excess(ids.length);
  const has=valued(m),keep=has.length?union(ids,has):ids;
  if(keep.length>MAX)fail('Com os teores já calculados fora destas restrições seriam '+pt(keep.length)+' blocos; o limite no aparelho é '+pt(MAX)+'. Exclua os atributos que não usa mais ou crie outro modelo.');
  rehouse(m,keep);m.mask=flags(keep,ids);return m;
}
/* Garante lugar para estas células (null = a grade inteira) sem mudar quais blocos estão ativos. */
function hold(m,ids){
  if(!m.ids)return m;
  const n=total(m),now=active(m),keep=ids?union(m.ids,ids):null,N=keep?keep.length:n;
  if(N>MAX)fail(ids?'Seria preciso guardar '+pt(N)+' blocos; o limite no aparelho é '+pt(MAX)+'. Aumente o bloco ou restrinja mais.':'Fora das restrições a grade tem '+pt(n)+' blocos; o limite no aparelho é '+pt(MAX)+'. Estime só os blocos dentro das restrições.');
  if(keep&&keep.length===m.ids.length)return m;
  rehouse(m,keep);
  if(m.ids)m.mask=flags(m.ids,now);
  else if(now.length===n)m.mask=null;
  else{m.mask=new Uint8Array(n);for(let q=0;q<now.length;q++)m.mask[now[q]]=1;}
  return m;
}
/* Grade que envolve os limites, com folga, alinhada a múltiplos do bloco. */
function fit(b,d,margin){
  const g=(lo,hi,s,m)=>{const a=Math.floor((lo-m)/s+1e-9)*s,n=Math.max(1,Math.ceil((hi+m-a)/s-1e-9));return [a,n];};
  const [ox,nx]=g(b.minX,b.maxX,d.dx,margin.xy),[oy,ny]=g(b.minY,b.maxY,d.dy,margin.xy),[oz,nz]=g(b.minZ,b.maxZ,d.dz,margin.z);
  return {ox,oy,oz,nx,ny,nz};
}
/* Sólido ou superfície em malha: cotas em que a vertical de cada coluna de blocos cruza os triângulos,
   em {start,z}: as da coluna c ficam em z[start[c]…start[c+1]−1]. O desvio mínimo em X/Y evita contar
   duas vezes arestas e vértices. */
function solidColumns(m,mesh,exact=false){
  if(mesh.columns)return mesh.columns(m);
  const nxy=m.nx*m.ny,ex=exact?0:m.dx*1.7e-6,ey=exact?0:m.dy*2.3e-6;let col=new Int32Array(4096),alt=new Float64Array(4096),q=0;
  for(const f of mesh.faces){
    const [a,b,c]=f.map(i=>mesh.vertices[i]),det=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);if(!det)continue;
    const i0=Math.max(0,Math.ceil((Math.min(a[0],b[0],c[0])-ex-m.ox)/m.dx-.5)),i1=Math.min(m.nx-1,Math.floor((Math.max(a[0],b[0],c[0])-ex-m.ox)/m.dx-.5)),
      j0=Math.max(0,Math.ceil((Math.min(a[1],b[1],c[1])-ey-m.oy)/m.dy-.5)),j1=Math.min(m.ny-1,Math.floor((Math.max(a[1],b[1],c[1])-ey-m.oy)/m.dy-.5));
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const x=m.ox+(i+.5)*m.dx+ex,y=m.oy+(j+.5)*m.dy+ey,u=((x-a[0])*(c[1]-a[1])-(c[0]-a[0])*(y-a[1]))/det,v=((b[0]-a[0])*(y-a[1])-(x-a[0])*(b[1]-a[1]))/det;
      const eps=exact?1e-12:0;if(u< -eps||v< -eps||u+v>1+eps)continue;
      if(q===col.length){const g=new Int32Array(2*q),h=new Float64Array(2*q);g.set(col);h.set(alt);col=g;alt=h;}
      col[q]=i+j*m.nx;alt[q++]=a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]);
    }
  }
  const start=new Uint32Array(nxy+1),z=new Float64Array(q);
  for(let n=0;n<q;n++)start[col[n]+1]++;for(let c=0;c<nxy;c++)start[c+1]+=start[c];
  const at=start.slice(0,nxy);for(let n=0;n<q;n++)z[at[col[n]]++]=alt[n];
  return {start,z};
}
/* Volume aproximado de um sólido fechado em b={minX…maxY}: serve para avisar quantos blocos caberão. */
function solidVolume(mesh,b,n=160){
  const g={ox:b.minX,oy:b.minY,dx:(b.maxX-b.minX)/n,dy:(b.maxY-b.minY)/n,nx:n,ny:n},{start,z}=solidColumns(g,mesh);let sum=0;
  for(let c=0;c<n*n;c++){const l=z.slice(start[c],start[c+1]).sort();if(l.length%2)continue;for(let q=0;q<l.length;q+=2)sum+=l[q+1]-l[q];}
  return sum*g.dx*g.dy;
}
/* Uma restrição responde por coluna: apaga em `ok` (um byte por banco) o que fica de fora e devolve 1
   quando a coluna não pôde ser respondida. `live` = a coluna ainda tem bloco; se não, só conta. */
function surfaceRule(m,mode,z,mesh){
  const cols=mesh?solidColumns(m,mesh):null;
  return (c,i,j,ok,live)=>{
    let s=-Infinity;if(cols)for(let q=cols.start[c];q<cols.start[c+1];q++)s=Math.max(s,cols.z[q]);else s=z(m.ox+(i+.5)*m.dx,m.oy+(j+.5)*m.dy);
    if(!Number.isFinite(s)){ok.fill(0);return 1;}
    if(live)for(let k=0;k<m.nz;k++){const h=m.oz+(k+.5)*m.dz;if(mode==='above'?h<s:h>s)ok[k]=0;}
    return 0;
  };
}
/* polygons: um conjunto de anéis por feição (furos contam por paridade; feições se somam). */
function polygonRule(m,mode,polygons){
  let row=-1,cuts=[];
  return (c,i,j,ok)=>{
    const x=m.ox+(i+.5)*m.dx;
    if(j!==row){row=j;const y=m.oy+(j+.5)*m.dy;
      cuts=polygons.map(rings=>{const l=[];for(const r of rings)for(let a=0,b=r.length-1;a<r.length;b=a++){const p=r[a],q=r[b];if((p[1]>y)!==(q[1]>y))l.push((q[0]-p[0])*(y-p[1])/(q[1]-p[1])+p[0]);}return l;});}
    let inside=false;for(const l of cuts){let n=0;for(const v of l)if(x<v)n++;if(n%2){inside=true;break;}}
    if(inside===(mode==='out'))ok.fill(0);
    return 0;
  };
}
/* Sólido fechado: dentro = número ímpar de faces acima do centro. */
function solidRule(m,mode,mesh){
  const cols=solidColumns(m,mesh);
  return (c,i,j,ok,live)=>{
    const a=cols.start[c],b=cols.start[c+1];
    if(a===b){if(mode!=='out')ok.fill(0);return 0;}
    if(live)for(let k=0;k<m.nz;k++){const h=m.oz+(k+.5)*m.dz;let n=0;for(let q=a;q<b;q++)if(cols.z[q]>h)n++;if((n%2===1)===(mode==='out'))ok[k]=0;}
    return (b-a)%2;
  };
}
/* list: [{type:'surface'|'solid'|'polygon',mode,name,z|mesh|polygons}] → {ids,active,notes}; ids = células
   que passam em todas (null = a grade inteira), prontas para activate(). A contagem vem antes da lista:
   numa grade grande, a lista de tudo o que sobra ocuparia centenas de MB só para ser recusada. */
function restrict(m,list,max=MAX){
  if(!list.length)return {ids:null,active:total(m),notes:[]};
  const nxy=m.nx*m.ny,set=cellSet(total(m)),ok=new Uint8Array(m.nz),bad=new Float64Array(list.length),notes=[],
    rules=list.map(r=>r.type==='surface'?surfaceRule(m,r.mode,r.z,r.mesh):r.type==='solid'?solidRule(m,r.mode,r.mesh):polygonRule(m,r.mode,r.polygons));
  for(let j=0,c=0;j<m.ny;j++)for(let i=0;i<m.nx;i++,c++){
    ok.fill(1);let live=true;
    for(let q=0;q<rules.length;q++){bad[q]+=rules[q](c,i,j,ok,live);live=live&&ok.includes(1);}
    if(live)for(let k=0;k<m.nz;k++)if(ok[k])set.add(c+k*nxy);
  }
  list.forEach((r,q)=>{if(bad[q])notes.push(r.name+': '+pt(bad[q])+(r.type==='surface'?' colunas de blocos fora da superfície foram excluídas':' colunas cruzam um número ímpar de faces; confira se o sólido é fechado'));});
  const q=set.count();if(q>max)excess(q,max);
  return {ids:set.list(),active:q,notes};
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
  return m.attrs.filter(a=>hasBlockValues(m.vals[a.name],size(m))).map(a=>storedField(m,a));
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
  const a=axisDefinition(m,axis),ids=m.ids;
  return ids?p=>a.center(a.ordinal(ids[p])):i=>a.center(a.ordinal(i));
}
function gridPalette(m,axis,method,n){
  const a=axisDefinition(m,axis),bins=m.mask||m.ids?new Uint32Array(a.count):null;
  let first=0,last=a.count-1,sum=total(m);
  if(bins){
    sum=0;first=a.count;last=-1;
    for(let i=0,n=size(m);i<n;i++)if(!m.mask||m.mask[i]){
      const k=a.ordinal(cellAt(m,i));bins[k]++;sum++;if(k<first)first=k;if(k>last)last=k;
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
  const parts=breaks.length-1;
  return {mode:'num',breaks,colors:Array.from({length:parts},(_,i)=>RAMP[parts===1?0:Math.round(i*(RAMP.length-1)/(parts-1))])};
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
/* Blocos à mostra (por posição): restrições, faixa de valores, janela de corte e atributo escolhido. */
function shown(m){
  const read=reader(m,m.colorBy),w=m.view||{},n=size(m),nxy=m.nx*m.ny,out=new Uint8Array(n),lim=(k,d)=>w[k]===''||w[k]==null||!Number.isFinite(+w[k])?d:+w[k],
    lo=lim('min',-Infinity),hi=lim('max',Infinity),
    axis=(c,o,d,a,b)=>Uint8Array.from({length:c},(_,i)=>{const v=o+(i+.5)*d;return v<a||v>b?0:1;}),
    X=axis(m.nx,m.ox,m.dx,lim('x0',-Infinity),lim('x1',Infinity)),Y=axis(m.ny,m.oy,m.dy,lim('y0',-Infinity),lim('y1',Infinity)),Z=axis(m.nz,m.oz,m.dz,lim('z0',-Infinity),lim('z1',Infinity));let count=0;
  for(let p=0;p<n;p++){
    if(m.mask&&!m.mask[p])continue;
    const id=cellAt(m,p),k=Math.floor(id/nxy),r=id-k*nxy;if(!Z[k]||!Y[Math.floor(r/m.nx)]||!X[r%m.nx])continue;
    if(read){const value=read(p);if(!(value>=lo&&value<=hi))continue;}
    out[p]=1;count++;
  }
  return {on:out,count};
}
/* Lados de cada bloco à mostra que dão para o vazio (o miolo não vai para a placa de vídeo), um bit por
   lado: 1 −X, 2 +X, 4 −Y, 8 +Y, 16 −Z, 32 +Z. As células estão em ordem, então a vizinha de cada lado
   também anda em ordem: um ponteiro por lado basta, sem procurar na grade. */
function sides(m,on){
  const {nx,ny,nz}=m,nxy=nx*ny,n=on.length,mask=new Uint8Array(n),step=[-1,1,-nx,nx,-nxy,nxy],at=[0,0,0,0,0,0];let count=0,cells=0;
  for(let p=0;p<n;p++){
    if(!on[p])continue;
    const id=cellAt(m,p),k=Math.floor(id/nxy),r=id-k*nxy,j=Math.floor(r/nx),i=r-j*nx,edge=[i===0,i===nx-1,j===0,j===ny-1,k===0,k===nz-1];let s=0;
    for(let q=0;q<6;q++){
      let open=edge[q];
      if(!open){const want=id+step[q];let t=want;if(m.ids){t=at[q];while(t<n&&m.ids[t]<want)t++;at[q]=t;if(t>=n||m.ids[t]!==want)open=true;}if(!open)open=!on[t];}
      if(open){s|=1<<q;count++;}
    }
    if(s){mask[p]=s;cells++;}
  }
  return {mask,count,cells};
}
/* Faces à mostra: posição do bloco e lado (0 a 5), em pares. */
function faces(m,on){
  const s=sides(m,on).mask,out=[];for(let p=0;p<s.length;p++)for(let q=0;q<6;q++)if(s[p]&1<<q)out.push(p,q);
  return out;
}
/* Planta: posição do bloco mais alto à mostra em cada coluna, ou do banco na cota pedida. −1 = vazio. */
function plan(m,on,level){
  const nxy=m.nx*m.ny,out=new Int32Array(nxy).fill(-1),k=Number.isFinite(level)?Math.floor((level-m.oz)/m.dz+1e-9):NaN;
  for(let p=on.length-1;p>=0;p--){if(!on[p])continue;const id=cellAt(m,p),c=id%nxy;if(k===k?Math.floor(id/nxy)===k:out[c]<0)out[c]=p;}
  return out;
}
function csv(m){
  const names=m.attrs.map(a=>a.name),lines=['X;Y;Z;DX;DY;DZ'+names.map(n=>';'+n).join('')],f=v=>String(v).replace('.',','),nxy=m.nx*m.ny;
  for(let p=0,n=size(m);p<n;p++){if(m.mask&&!m.mask[p])continue;const id=cellAt(m,p),k=Math.floor(id/nxy),r=id-k*nxy,j=Math.floor(r/m.nx),i=r-j*m.nx;
    lines.push([m.ox+(i+.5)*m.dx,m.oy+(j+.5)*m.dy,m.oz+(k+.5)*m.dz,m.dx,m.dy,m.dz].map(v=>f(+v.toFixed(4))).join(';')+names.map(n=>{const v=m.vals[n][p];return ';'+(Number.isFinite(v)?f(+v.toPrecision(7)):'');}).join(''));}
  return '\uFEFF'+lines.join('\r\n')+'\r\n';
}
/* --- gravação no .ccmgis: só os blocos guardados e, neles, só os que têm valor, em base64 --- */
function b64(u8){let s='';for(let i=0;i<u8.length;i+=32768)s+=String.fromCharCode.apply(null,u8.subarray(i,i+32768));return btoa(s);}
function unb64(s){const t=atob(s),u=new Uint8Array(t.length);for(let i=0;i<t.length;i++)u[i]=t.charCodeAt(i);return u;}
function bits(n,test){const u=new Uint8Array(Math.ceil(n/8));for(let i=0;i<n;i++)if(test(i))u[i>>3]|=1<<(i&7);return u;}
const encoded=new WeakMap();
/* Lista de células: pares "quantas pular, quantas seguidas" em números de tamanho variável. */
const RUNS='r1:';
function encodeCells(ids){
  if(!ids)return null;
  let e=encoded.get(ids);if(e)return e;
  let u=new Uint8Array(1024),n=0;const put=v=>{if(n+5>u.length){const w=new Uint8Array(2*u.length);w.set(u);u=w;}while(v>127){u[n++]=v&127|128;v>>>=7;}u[n++]=v;};
  for(let p=0,end=0;p<ids.length;){let q=p+1;while(q<ids.length&&ids[q]===ids[q-1]+1)q++;put(ids[p]-end);put(q-p);end=ids[q-1]+1;p=q;}
  e=RUNS+b64(u.subarray(0,n));encoded.set(ids,e);return e;
}
/* Lê também o formato anterior: um bit por célula da grade. */
function decodeCells(text,m){
  if(text==null||text==='')return null;
  const n=total(m),bad=()=>fail('A lista de blocos tem tamanho incompatível com a grade.');
  if(!text.startsWith(RUNS)){
    const u=unb64(text);if(u.length!==Math.ceil(n/8))bad();
    const set=cellSet(n);for(let c=0;c<n;c++)if(u[c>>3]>>(c&7)&1)set.add(c);
    return set.list();
  }
  const u=unb64(text.slice(RUNS.length)),runs=[];let at=0,q=0;
  const get=()=>{let v=0,s=0,b;do{if(at>=u.length||s>28)bad();b=u[at++];v+=(b&127)*2**s;s+=7;}while(b&128);return v;};
  for(let end=0;at<u.length;){const a=end+get(),len=get();if(!len||a+len>n)bad();runs.push(a,len);q+=len;end=a+len;}
  const ids=new Int32Array(q);for(let r=0,p=0;r<runs.length;r+=2)for(let c=runs[r],e=c+runs[r+1];c<e;c++)ids[p++]=c;
  encoded.set(ids,text);return ids;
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
/* Versões antigas do GeoMine não conhecem `cells` e leriam os valores nos blocos errados. ALL não é
   base64: nelas o modelo falha na leitura e é conservado como veio, em vez de aparecer trocado. Vai
   sempre que há `cells`, com a máscara das posições logo depois, quando existe. */
const ALL='-';
function pack(m){
  const {vals,mask,ids,...rest}=m;
  // Modelo ainda compactado (abertura interrompida): segue como veio do arquivo.
  if(typeof mask==='string'||m.attrs.some(a=>!ArrayBuffer.isView(vals[a.name])))return m;
  let em=null;
  if(mask){em=encoded.get(mask);if(!em){em=b64(bits(mask.length,i=>mask[i]));encoded.set(mask,em);}}
  return {...rest,...(ids?{cells:encodeCells(ids)}:{}),mask:ids?ALL+(em||''):em,vals:Object.fromEntries(m.attrs.map(a=>[a.name,encodeArray(vals[a.name])]))};
}
function unpack(o){
  const {cells,...rest}=o,m={...create(o,!!cells),...rest,vals:{},ids:null,mask:null};
  if(cells)m.ids=decodeCells(cells,m);
  const n=size(m);if(n>MAX)fail('O modelo tem '+pt(n)+' blocos; o limite no aparelho é '+pt(MAX)+'.');
  const mask=cells&&typeof o.mask==='string'&&o.mask.startsWith(ALL)?o.mask.slice(ALL.length):o.mask;
  if(mask){
    const u=unb64(mask);if(u.length!==Math.ceil(n/8))fail('A máscara de blocos tem tamanho incompatível com a grade.');
    m.mask=Uint8Array.from({length:n},(_,i)=>u[i>>3]>>(i&7)&1);encoded.set(m.mask,mask);
  }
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
  // Modelo gravado com a grade inteira: ao abrir, fica só com os blocos ativos e os que têm valor.
  if(!cells&&m.mask)activate(m,active(m));
  return m;
}
root.GeoMineBlockModel=Object.freeze({MAX,GRID,total,size,cellAt,locator,cellSet,active,activeCount,activate,hold,create,fit,restrict,range,resources,palette,reader,gridFields,fieldLabel,variableName,storedFields,slot,colorsOf,shown,sides,faces,plan,csv,pack,unpack,encodeCells,decodeCells,surfaceColumns:solidColumns,solidVolume,DEFAULT});
})(typeof window!=='undefined'?window:globalThis);
