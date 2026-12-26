/* Modelo de blocos que guarda só os blocos de dentro do corpo (modeling-blocks.js): cada conta feita na
   grade inteira e no modelo compacto tem de dar o mesmo resultado, bloco a bloco. Só formas sintéticas.
     node --test validation/compact-blocks.test.cjs */
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
require('../src/modules/modeling/modeling-blocks.js');require('../src/modules/mining/cava-slice-core.js');require('../src/modules/modeling/solid-attributes-core.js');
const B=globalThis.GeoMineBlockModel,K=globalThis.GeoMineCavaSliceCore,SK=globalThis.GeoMineSolidAttributesCore,P=require('../src/modules/mining/optimal-pit-core.js');
const rng=s=>()=>(s=Math.imul(s^s>>>15,2246822519)+0x9e3779b9|0,((s^s>>>13)>>>0)/4294967296);
const near=(a,b,t,m)=>assert.ok(Math.abs(a-b)<=t,(m||'')+' '+a+' ≠ '+b),list=a=>a?Array.from(a):a,plain=v=>JSON.parse(JSON.stringify(v));
const make=(n,within=false)=>B.create({id:'BM',name:'t',crs:'EPSG:31983',ox:1000,oy:2000,oz:100,dx:5,dy:4,dz:2.5,...n},within);
/* elipsoide de triângulos: sólido fechado com centro e semieixos */
function body(c,r,n=24){
  const V=[],F=[];for(let a=0;a<=n;a++)for(let b=0;b<2*n;b++){const t=Math.PI*a/n,f=Math.PI*b/n;V.push([c[0]+r[0]*Math.sin(t)*Math.cos(f),c[1]+r[1]*Math.sin(t)*Math.sin(f),c[2]+r[2]*Math.cos(t)]);}
  for(let a=0;a<n;a++)for(let b=0;b<2*n;b++){const p=a*2*n+b,q=a*2*n+(b+1)%(2*n);if(a>0)F.push([p,p+2*n,q]);if(a<n-1)F.push([q,p+2*n,q+2*n]);}
  return {vertices:V,faces:F};
}
const grid={nx:23,ny:19,nz:17},solid=body([1055,2036,121],[43,30,17]);
/* O mesmo modelo em três formas: grade inteira com máscara; só os ativos; ativos + os que já tinham teor. */
function trio(seed){
  const r=rng(seed),dense=make(grid),n=B.total(dense),au=new Float32Array(n),cl=new Float32Array(n),ids=B.restrict(dense,[{type:'solid',mode:'in',name:'c',mesh:solid}]).ids;
  for(let i=0;i<n;i++){au[i]=r()<.2?NaN:r()*5;cl[i]=1+(r()*3|0);}
  const at=(m,a,c)=>{m.attrs=[{name:'au',type:'real',dec:3},{name:'cl',type:'int'}];m.vals={au:a,cl:c};m.colorBy='au';return m;};
  const mask=new Uint8Array(n);for(const c of ids)mask[c]=1;at(dense,au,cl);dense.mask=mask;
  const only=at(make(grid),Float32Array.from(ids,c=>au[c]),Float32Array.from(ids,c=>cl[c]));only.ids=ids;
  // cl tem valor em todos: aqui só alguns blocos de fora têm teor
  const more=at(make(grid),au.map((v,i)=>mask[i]||i%7===0?v:NaN),cl.map((v,i)=>mask[i]||i%7===0?v:NaN));B.activate(more,ids);
  assert.ok(more.ids.length>ids.length&&more.ids.length<n&&more.mask,'guarda também quem já tem teor');
  return {dense,ids,compact:[only,more]};
}
const cells=(m,on)=>{const out=[];for(let p=0;p<on.length;p++)if(on[p])out.push(B.cellAt(m,p));return out;};

test('conjunto de células: lista, posição e união em ordem',()=>{
  const r=rng(3),n=5000,s=B.cellSet(n),want=new Set();for(let q=0;q<900;q++){const c=r()*n|0;s.add(c);want.add(c);}for(const c of [0,31,32,4999]){s.add(c);want.add(c);}
  const ids=s.list(),sorted=[...want].sort((a,b)=>a-b);assert.deepEqual(list(ids),sorted);
  const at=s.rank();for(let c=0;c<n;c++)assert.equal(at(c),want.has(c)?sorted.indexOf(c):-1);
  const m=make({nx:50,ny:10,nz:10});m.ids=ids;assert.equal(B.locator(m)(sorted[7]),7);assert.equal(B.locator(m),B.locator(m),'uma vez só por lista');
});
test('faixa, recursos, paleta, à mostra, faces, planta e CSV iguais aos da grade inteira',()=>{
  for(const seed of [1,2,3]){
    const {dense,ids,compact}=trio(seed);assert.equal(B.activeCount(dense),ids.length);
    for(const m of compact){
      assert.equal(B.activeCount(m),ids.length);assert.deepEqual(list(B.active(m)),list(ids));
      for(const a of ['au','cl'])assert.deepEqual(plain(B.range(m,a)),plain(B.range(dense,a)));
      const opt={attr:'au',classAttr:'cl',classes:['1','2','3'],cutoffs:[0,1,2.5],density:2.7};assert.deepEqual(plain(B.resources(m,opt)),plain(B.resources(dense,opt)));
      for(const f of ['au','cl',...B.gridFields(dense).map(q=>q.value)]){
        assert.deepEqual(plain(B.palette(m,f)),plain(B.palette(dense,f)),f);
        const a=B.reader(m,f),b=B.reader(dense,f),at=B.locator(m);for(const c of ids)assert.ok(Object.is(a(at(c)),b(c)),f);
      }
      for(const view of [{},{min:1,max:3},{x0:1030,x1:1090,y1:2050,z0:112},{level:120}]){
        m.view=dense.view=view;const s=B.shown(m),d=B.shown(dense);assert.equal(s.count,d.count);assert.deepEqual(cells(m,s.on),cells(dense,d.on));
        const side=x=>{const f=B.faces(x,B.shown(x).on),o=[];for(let q=0;q<f.length;q+=2)o.push(B.cellAt(x,f[q])*6+f[q+1]);return o;};assert.deepEqual(side(m),side(dense));
        for(const level of [NaN,120,99,1e4])assert.deepEqual(list(B.plan(m,s.on,level)).map(p=>p<0?-1:B.cellAt(m,p)),list(B.plan(dense,d.on,level)));
      }
      m.view=dense.view={};assert.equal(B.csv(m),B.csv(dense));
    }
  }
});
test('lados à mostra: vizinho na grade, sem confundir fim de linha com começo da outra',()=>{
  const r=rng(9),dense=make({nx:7,ny:6,nz:5}),n=B.total(dense),on=Uint8Array.from({length:n},()=>r()<.6?1:0),m=make({nx:7,ny:6,nz:5}),some=[];for(let c=0;c<n;c++)if(on[c]||r()<.3)some.push(c);m.ids=Int32Array.from(some);
  const s=B.sides(m,Uint8Array.from(some,c=>on[c])),d=B.sides(dense,on);let faces=0;
  for(let c=0;c<n;c++){
    const i=c%7,j=Math.floor(c/7)%6,k=Math.floor(c/42),free=(x,y,z)=>x<0||y<0||z<0||x>6||y>5||z>4||!on[x+7*y+42*z]?1:0;
    const want=on[c]?free(i-1,j,k)|free(i+1,j,k)<<1|free(i,j-1,k)<<2|free(i,j+1,k)<<3|free(i,j,k-1)<<4|free(i,j,k+1)<<5:0,p=some.indexOf(c);
    assert.equal(d.mask[c],want);if(p>=0)assert.equal(s.mask[p],want);else assert.equal(want,0);for(let q=0;q<6;q++)faces+=want>>q&1;
  }
  assert.equal(s.count,faces);assert.equal(d.count,faces);assert.equal(s.cells,d.cells);
});
test('fatia da Cava, atributos do sólido e cava ótima iguais aos da grade inteira',()=>{
  const {dense,compact}=trio(5),shape={triangles:f=>solid.faces.forEach(q=>f(...q.map(i=>solid.vertices[i])))},box={x0:1012,y0:2006,x1:1098,y1:2066};
  for(const m of compact){
    for(const cut of [NaN,2]){
      const a=K.blockOre(m,'au',cut),b=K.blockOre(dense,'au',cut);assert.deepEqual([a.count,a.zmin,a.zmax],[b.count,b.zmin,b.zmax]);
      let truth=0;for(let c=0;c<grid.nx*grid.ny;c++)for(const [lo,hi] of [[90,200],[108.3,119.1],[121,121.7],[130,95]]){
        assert.equal(a.thickness(c,lo,hi),b.thickness(c,lo,hi));assert.equal(a.metal(c,lo,hi),b.metal(c,lo,hi));
        // força bruta na grade
        let h=0,g=0;for(let k=0;k<grid.nz;k++){const l=c+k*grid.nx*grid.ny,v=dense.vals.au[l];if(!dense.mask[l]||!(v>=(cut||-1)))continue;const z=100+k*2.5,t=Math.max(0,Math.min(hi,z+2.5)-Math.max(lo,z));h+=t;g+=t*v;}
        if(hi>lo){near(a.thickness(c,lo,hi),h,1e-9);near(a.metal(c,lo,hi),g,1e-4);truth+=h;}
      }
      assert.ok(truth>100);assert.deepEqual(plain(K.blockProjection(a,105,125)),plain(K.blockProjection(b,105,125)));assert.deepEqual(plain(K.blockSection(a,8)),plain(K.blockSection(b,8)));
    }
    const attrs=x=>[{name:'au',kind:'num',value:i=>x.vals.au[i]},{name:'cl',kind:'cat',value:i=>x.vals.cl[i]}],s=x=>SK.summary(SK.regular(x,shape,box),attrs(x),{density:2.7});
    assert.deepEqual(plain(s(m)),plain(s(dense)));
    const M=x=>({ox:x.ox,oy:x.oy,oz:x.oz,dx:x.dx,dy:x.dy,dz:x.dz,nx:x.nx,ny:x.ny,nz:x.nz,teor:x.vals.au,dens:Float32Array.from(x.vals.cl,v=>2+v/10),mascara:x.mask,ids:x.ids}),
      e={modo:'valor',teorUn:'g/t',corte:1,densMin:2.9,densEst:2.2,preco:40,precoUn:'g',lavra:2,processo:9,recuperacao:.9};
    const roda=x=>{const q=M(x),E=P.enquadra(q,e,1),G=P.malha(q,E,45,145,1,1),topo={sub:1,nx:G.nx+1,ny:G.ny+1};topo.z=new Float64Array(topo.nx*topo.ny).fill(141.2);return {E,G,T:P.toneladas(q,G,topo,e,1)};},a=roda(m),b=roda(dense);
    // bloco fora do corpo não está guardado: pesa como estéril, com a densidade digitada
    assert.deepEqual(a.E,b.E);assert.deepEqual(a.G,b.G);assert.deepEqual(a.T.min,b.T.min);assert.deepEqual(a.T.met,b.T.met);assert.ok(a.E.blocos>50);
  }
});
test('trocar a restrição não apaga teor: volta tudo ao afrouxar, e bloco novo nasce sem valor',()=>{
  const m=make(grid,true),big=B.restrict(m,[{type:'solid',mode:'in',name:'c',mesh:solid}]).ids,small=big.filter((_,i)=>i%3===0);
  B.activate(m,big);assert.equal(m.mask,null);assert.equal(B.size(m),big.length);
  const at=B.locator(m),v=new Float32Array(big.length).fill(NaN);for(const c of small)v[at(c)]=c;m.attrs.push({name:'t'});m.vals.t=v;
  const inner=small.filter((_,i)=>i%2);B.activate(m,inner);assert.equal(B.activeCount(m),inner.length);assert.deepEqual(list(m.ids),list(small),'ativos e os que têm teor');
  B.activate(m,big);assert.equal(B.activeCount(m),big.length);const now=B.locator(m);let q=0;for(const c of big){const t=m.vals.t[now(c)];if(small.includes(c)){assert.equal(t,c);q++;}else assert.ok(Number.isNaN(t));}assert.equal(q,small.length);
  B.activate(m,null);assert.equal(m.ids,null);assert.equal(m.mask,null);assert.equal(m.vals.t.length,B.total(m));for(const c of small)assert.equal(m.vals.t[c],c);
});
test('estimar fora das restrições abre lugar sem mudar os ativos',()=>{
  const m=make(grid),ids=Int32Array.of(3,40,41,900),wide=Int32Array.of(3,5,40,2000);B.activate(m,ids);
  B.hold(m,wide);assert.deepEqual(list(m.ids),[3,5,40,41,900,2000]);assert.deepEqual(list(B.active(m)),list(ids));
  const same=m.ids;B.hold(m,wide);assert.equal(m.ids,same);
  B.hold(m,null);assert.equal(m.ids,null);assert.equal(m.mask.length,B.total(m));assert.deepEqual(list(B.active(m)),list(ids));
});
test('o limite vale para os blocos guardados; a grade pode ser muito maior',()=>{
  const g={nx:460,ny:400,nz:300,dx:1,dy:1,dz:1};assert.throws(()=>make(g),/limite no aparelho/);
  const m=make(g,true),mesh=body([1230,2200,250],[60,50,40],40),r=B.restrict(m,[{type:'solid',mode:'in',name:'c',mesh}]);assert.equal(B.total(m),55200000);
  B.activate(m,r.ids);near(B.size(m),4/3*Math.PI*60*50*40,4000);near(B.solidVolume(mesh,{minX:1170,maxX:1290,minY:2150,maxY:2250}),4/3*Math.PI*60*50*40,6000);
  const ids=m.ids;assert.throws(()=>B.activate(m,null),/limite no aparelho/);assert.equal(m.ids,ids,'nada muda quando não cabe');
  assert.throws(()=>B.hold(m,null),/limite no aparelho/);assert.throws(()=>B.activate(m,Int32Array.from({length:B.MAX+1},(_,i)=>i)),/limite no aparelho/);assert.equal(m.ids,ids);
  assert.throws(()=>make({nx:1000,ny:1000,nz:101},true),/A grade teria/);assert.throws(()=>make({nx:4000,ny:1001,nz:1},true),/A grade teria/);
});
test('grava só os blocos guardados e reabre igual',()=>{
  const {dense,compact}=trio(8);
  for(const m of compact){
    const file=plain(B.pack(m)),back=B.unpack(file);assert.deepEqual(list(back.ids),list(m.ids));assert.deepEqual(list(back.mask),list(m.mask));
    for(const a of ['au','cl'])assert.deepEqual(list(back.vals[a]),list(m.vals[a]));assert.equal(B.csv(back),B.csv(dense));assert.deepEqual(plain(B.pack(back)),file);assert.ok(!('ids' in file)&&!('cells' in back));
    assert.ok(file.mask,'versão antiga do GeoMine não pode ler os valores nos blocos errados');
  }
  assert.throws(()=>atob(plain(B.pack(compact[0])).mask),'a marca não é base64');
  const big={nx:300,ny:200,nz:100},m=make(big,true),runs=[[0,1],[5,300],[59999,3],[70000,40000],[5999999,1]],ids=Int32Array.from(runs.flatMap(([a,n])=>Array.from({length:n},(_,i)=>a+i)));
  const t=B.encodeCells(ids);assert.ok(t.length<60);const other=make(big,true);assert.deepEqual(list(B.decodeCells(t,other)),list(ids));assert.throws(()=>B.decodeCells(t,{nx:10,ny:10,nz:10}),/incompatível/);
  assert.equal(B.decodeCells(B.encodeCells(null),m),null);assert.deepEqual(list(B.decodeCells(B.encodeCells(new Int32Array(0)),m)),[]);
});
test('projeto antigo, com a grade inteira gravada, abre compacto e com os mesmos valores',()=>{
  const {dense,ids}=trio(11),n=B.total(dense),old=plain(B.pack(dense));assert.equal(old.cells,undefined);
  // teor também fora das restrições: continua guardado
  const back=B.unpack(old);assert.equal(B.activeCount(back),ids.length);assert.equal(B.csv(back),B.csv(dense));const at=B.locator(back);
  for(let c=0;c<n;c++){const p=at(c);for(const a of ['au','cl']){const v=dense.vals[a][c];if(Number.isFinite(v))assert.equal(back.vals[a][p],v);}}
  for(const a of ['au','cl'])for(let c=0;c<n;c++)if(!dense.mask[c])dense.vals[a][c]=NaN;
  const lean=B.unpack(plain(B.pack({...dense,vals:{au:dense.vals.au.slice(),cl:dense.vals.cl.slice()}})));assert.deepEqual(list(lean.ids),list(ids));assert.equal(lean.mask,null);assert.equal(B.csv(lean),B.csv(dense));
  // recorte antigo: um bit por célula
  const bits=new Uint8Array(Math.ceil(n/8));for(const c of ids)bits[c>>3]|=1<<(c&7);assert.deepEqual(list(B.decodeCells(btoa(String.fromCharCode(...bits)),dense)),list(ids));
  const free=make({nx:4,ny:3,nz:2});free.attrs=[{name:'a'}];free.vals={a:Float32Array.from({length:24},(_,i)=>i)};const f=B.unpack(plain(B.pack(free)));assert.equal(f.ids,null);assert.equal(f.mask,null);assert.deepEqual(list(f.vals.a),list(free.vals.a));
});
test('lista de células com máscara: versão antiga da página recusa em vez de ler trocado',()=>{
  // 3 blocos guardados a menos que a grade: a máscara tem o mesmo número de bytes da grade inteira.
  const m=make({nx:40,ny:40,nz:20}),n=B.total(m),keep=Int32Array.from({length:n-3},(_,i)=>i<41?i:i+3);B.activate(m,keep);
  m.attrs=[{name:'au'}];m.vals={au:Float32Array.from({length:B.size(m)},(_,p)=>B.cellAt(m,p))};B.activate(m,keep.filter(c=>c%7));
  const file=plain(B.pack(m));assert.ok(file.cells&&file.mask.startsWith('-'));assert.throws(()=>atob(file.mask));
  const check=o=>{const b=B.unpack(o);assert.deepEqual(list(b.ids),list(m.ids));assert.deepEqual(list(b.mask),list(m.mask));assert.deepEqual(list(b.vals.au),list(m.vals.au));};
  check(file);check({...file,mask:file.mask.slice(1)});
});
test('grade grande: recusa antes de listar tudo o que sobra',()=>{
  const m=make({nx:500,ny:400,nz:500},true),before=process.memoryUsage().arrayBuffers;
  assert.throws(()=>B.restrict(m,[{type:'surface',mode:'below',name:'z',z:()=>100+480*2.5}]),/Ficariam 96\.000\.000 blocos/);
  B.activate(m,Int32Array.from({length:1000},(_,i)=>i*7));assert.equal(B.size(m),1000);
  assert.ok(process.memoryUsage().arrayBuffers-before<60e6,'memória: '+(process.memoryUsage().arrayBuffers-before));
});
