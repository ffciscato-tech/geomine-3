const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const c={btoa,atob};vm.createContext(c);
for(const f of ['geology/borehole-reader.js','modeling/modeling-compositing.js','modeling/modeling-blocks.js','modeling/modeling-geostat.js']){c.window=c;vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/modules',f),'utf8'),c);}
const C=c.GeoMineCompositing,B=c.GeoMineBlockModel,near=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<=t,a+' ≠ '+b),plain=v=>JSON.parse(JSON.stringify(v));
const vertical=(id,rows,extra={})=>({id,trace:[{x:100,y:200,z:50,md:0},{x:100,y:200,z:-50,md:100}],tables:[{name:'assay',role:'assay',columns:['F','DE','ATE','AU','OBS'],map:{id:'F',from:'DE',to:'ATE'},rows:rows.map(r=>[id,...r])}],geologyLog:[],...extra});

test('compósito pondera pelo comprimento e cai no meio do trecho',()=>{
  const r=C.composite([vertical('F1',[['0','1,5','2','a'],['1,5','2','6','b'],['2','4','1','c']])],{table:'assay',columns:['AU'],length:2,coverage:.5});
  assert.deepEqual(plain(r.cols),['FURO','X','Y','Z','AU','DE','ATE','COMPRIMENTO']);
  assert.deepEqual(plain(r.rows),[['F1',100,200,49,3,0,2,2],['F1',100,200,47,1,2,4,2]]);
  near(r.info.columns[0].original,(1.5*2+.5*6+2*1)/4);near(r.info.columns[0].composite,r.info.columns[0].original);
});
test('trecho sem análise não vira zero e respeita a cobertura mínima',()=>{
  const h=vertical('F1',[['0','1','4',''],['1','2','',''],['2','2,4','10',''],['3','4','-99','']]);
  const half=C.composite([h],{table:'assay',columns:['AU'],length:2,coverage:.5});
  assert.deepEqual(plain(half.rows.map(r=>[r[4],r[5],r[6],r[7]])),[[4,0,1,1]]);assert.equal(half.info.dropped,1);assert.equal(half.info.negative,1);
  const any=C.composite([h],{table:'assay',columns:['AU'],length:2,coverage:.1});
  assert.deepEqual(plain(any.rows.map(r=>[r[4],r[7]])),[[4,1],[10,.4]]);
});
test('só conta como usado o furo que rendeu compósito',()=>{
  const r=C.composite([vertical('F1',[['0','2','4','']]),vertical('F2',[['0','2','','']]),vertical('F3',[['0','10','',''],['10','10,1','3','']])],{table:'assay',columns:['AU'],length:2,coverage:.5});
  assert.equal(r.rows.length,1);assert.equal(r.info.holes,1);assert.equal(r.info.empty,2);
});
test('furo desviado: o ponto acompanha a trajetória e a média confere por força bruta',()=>{
  const trace=c.GeoMineBoreholeReader.desurvey([{md:0,az:30,dip:60},{md:40,az:45,dip:50},{md:90,az:60,dip:35}],90,[500,900,300]);
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,rows=[];let a=1.3;
  while(a<85){const b=+(a+.3+rnd()*2.4).toFixed(2);if(rnd()>.15)rows.push([String(a),String(b),String(+(rnd()*5).toFixed(3)),'']);a=b;}
  const h={...vertical('D1',rows),trace},r=C.composite([h],{table:'assay',columns:['AU'],length:3,coverage:0});
  assert.ok(r.rows.length>20);
  for(const row of r.rows){
    const k=Math.floor((row[5]+row[6])/2/3-1.3/3+1e-9),lo=1.3+k*3;let s=0,w=0;for(let m=lo+.0005;m<lo+3;m+=.001){const i=rows.find(q=>m>=+q[0]&&m<+q[1]);if(i){s+=+i[2];w++;}}
    near(row[4],s/w,.01);near(row[7],w*.001,.005);
    const p=C.at(trace,(row[5]+row[6])/2);near(row[1],p.x,.001);near(row[2],p.y,.001);near(row[3],p.z,.001);
  }
});
test('sem comprimento usa os intervalos originais; litologia filtra e identifica',()=>{
  const h=vertical('F1',[['0','2','1',''],['2','4','3','']],{geologyLog:[{DE_M:0,ATE_M:3,LITOLOGIA:'Solo'},{DE_M:3,ATE_M:10,LITOLOGIA:'Minério'}]});
  assert.deepEqual(plain(C.composite([h],{table:'assay',columns:['AU'],length:0}).rows.map(r=>[r[4],r[8]])),[[1,'Solo'],[3,'Solo']]);
  const ore=C.composite([h],{table:'assay',columns:['AU'],length:2,coverage:.5,lithology:['Minério']});
  assert.deepEqual(plain(ore.rows.map(r=>[r[4],r[7],r[8]])),[[3,1,'Solo']]);
});
test('tabela pronta: colunas reconhecidas, vírgula decimal e linhas sem coordenada contadas',()=>{
  const t=c.GeoMineBoreholeReader.parseCSV('HOLEID;XCENTER;YCENTER;ZCENTER;AU;FROM;TO\nF1;1,5;2;3;0,7;0;1\nF1;;2;3;0,9;1;2\n'),g=C.guess(t.columns);
  assert.deepEqual(plain(g),{hole:0,x:1,y:2,z:3});const r=C.fromTable(t,g);
  assert.deepEqual(plain(r.rows),[['F1',1.5,2,3,.7,0,1]]);assert.equal(r.info.invalid,1);assert.deepEqual(plain(r.aux),[5,6]);assert.equal(r.map.grade,4);
});

const model=(o={})=>B.create({name:'M',crs:'EPSG:31982',ox:0,oy:0,oz:0,dx:1,dy:1,dz:1,nx:10,ny:10,nz:10,...o});
test('grade envolve os limites alinhada ao bloco e respeita o teto do aparelho',()=>{
  const f=B.fit({minX:12,maxX:88,minY:5,maxY:25,minZ:-7,maxZ:3},{dx:10,dy:10,dz:5},{xy:0,z:0});
  assert.deepEqual(plain(f),{ox:10,oy:0,oz:-10,nx:8,ny:3,nz:3});assert.throws(()=>model({nx:2000,ny:2000}),/limite/);
});
test('superfície, polígono e sólido fechado restringem pelo centro do bloco',()=>{
  const m=model();
  assert.equal(B.restrict(m,[{type:'surface',mode:'below',name:'s',z:()=>4}]).active,400);
  assert.equal(B.restrict(m,[{type:'surface',mode:'above',name:'s',z:()=>4}]).active,600);
  const half=B.restrict(m,[{type:'surface',mode:'below',name:'s',z:x=>x<5?10:NaN}]);assert.equal(half.active,500);assert.equal(half.notes.length,1);
  assert.equal(B.restrict(m,[{type:'polygon',mode:'in',name:'p',polygons:[[[[0,0],[5,0],[5,10],[0,10]]],[[[0,0],[3,0],[3,10],[0,10]]]]}]).active,500);
  assert.equal(B.restrict(m,[{type:'polygon',mode:'out',name:'p',polygons:[[[[0,0],[5,0],[5,10],[0,10]]],[[[0,0],[3,0],[3,10],[0,10]]]]}]).active,500);
  const slope={vertices:[[0,0,0],[10,0,10],[10,10,10],[0,10,0]],faces:[[0,1,2],[0,2,3]]};
  assert.equal(B.restrict(m,[{type:'surface',mode:'below',name:'t',mesh:slope}]).active,B.restrict(m,[{type:'surface',mode:'below',name:'t',z:x=>x}]).active);
  // cubo 2–6 com as arestas exatamente sobre centros e limites de bloco
  const v=[];for(const z of [2,6])for(const y of [2,6])for(const x of [2,6])v.push([x,y,z]);
  const q=(a,b,d,e)=>[[a,b,d],[b,e,d]],cube={vertices:v,faces:[...q(0,1,2,3),...q(4,5,6,7),...q(0,1,4,5),...q(2,3,6,7),...q(0,2,4,6),...q(1,3,5,7)]};
  assert.equal(B.restrict(m,[{type:'solid',mode:'in',name:'c',mesh:cube}]).active,64);
  assert.equal(B.restrict(m,[{type:'solid',mode:'out',name:'c',mesh:cube}]).active,936);
  const shifted={...cube,vertices:v.map(p=>[p[0]+.5,p[1]+.5,p[2]])};assert.equal(B.restrict(m,[{type:'solid',mode:'in',name:'c',mesh:shifted}]).active,64);
  assert.equal(B.restrict(m,[{type:'solid',mode:'in',name:'aberto',mesh:{...cube,faces:cube.faces.slice(2)}}]).notes.length,1);
});
test('esfera triangulada: volume dos blocos próximo do volume da malha',()=>{
  const n=48,v=[],f=[];for(let i=0;i<=n;i++)for(let j=0;j<n;j++){const t=Math.PI*i/n,p=2*Math.PI*j/n;v.push([20+15*Math.sin(t)*Math.cos(p),20+15*Math.sin(t)*Math.sin(p),20+15*Math.cos(t)]);}
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n;if(i)f.push([a,b,a+n]);if(i<n-1)f.push([b,b+n,a+n]);}
  const r=B.restrict(model({nx:40,ny:40,nz:40}),[{type:'solid',mode:'in',name:'e',mesh:{vertices:v,faces:f}}]);
  near(r.active/(4/3*Math.PI*15**3),1,.02);assert.equal(r.notes.length,0);
});
test('recursos: tonelagem, teor e classes por corte conferem com a soma direta',()=>{
  const m=model({nx:4,ny:3,nz:2,dx:5,dy:5,dz:4}),n=24;m.attrs=[{name:'au'},{name:'cl'},{name:'d'}];
  m.vals={au:Float32Array.from({length:n},(_,i)=>i%7===0?NaN:i/4),cl:Float32Array.from({length:n},(_,i)=>1+i%3),d:Float32Array.from({length:n},(_,i)=>2+i%2)};
  m.mask=Uint8Array.from({length:n},(_,i)=>i%5?1:0);
  const r=B.resources(m,{attr:'au',densityAttr:'d',cutoffs:[2,0],classAttr:'cl',classes:['1','2','3']});
  assert.deepEqual(plain(r.rows.map(x=>x.cutoff)),[0,2]);
  for(const row of r.rows)for(const k of ['1','2','3','total']){let t=0,g=0,b=0;for(let i=0;i<n;i++){const v=m.vals.au[i];if(!m.mask[i]||!(v>=row.cutoff)||(k!=='total'&&m.vals.cl[i]!==+k))continue;const w=100*m.vals.d[i];b++;t+=w;g+=w*v;}
    assert.equal(row.by[k].blocks,b);near(row.by[k].tonnes,t);if(t)near(row.by[k].grade,g/t);}
  assert.throws(()=>B.resources(m,{attr:'au',cutoffs:[0]}),/densidade/);
});
test('faces expostas, planta e filtro de valores',()=>{
  const m=model({nx:3,ny:3,nz:3});assert.equal(B.faces(m,B.shown(m).on).length/2,54);
  const one=new Uint8Array(27);one[13]=1;assert.equal(B.faces(m,one).length/2,6);
  m.attrs=[{name:'a'}];m.vals.a=Float32Array.from({length:27},(_,i)=>i);m.colorBy='a';m.view={min:9,max:17};
  const s=B.shown(m);assert.equal(s.count,9);assert.deepEqual([...B.plan(m,s.on)],[9,10,11,12,13,14,15,16,17]);
  assert.deepEqual([...B.plan(m,s.on,.5)],Array(9).fill(-1));assert.deepEqual([...B.plan(m,s.on,1.5)].slice(0,2),[9,10]);
});
test('janela de corte e tabela de cores: faixas, classes e categorias',()=>{
  const m=model();m.view={x0:2,x1:4,z1:3};assert.equal(B.shown(m).count,2*10*3);
  m.attrs=[{name:'t',type:'real'},{name:'ok_au_classe',type:'int'},{name:'k',type:'int'}];
  m.vals={t:Float32Array.from({length:1000},(_,i)=>i**2/1e5),ok_au_classe:Float32Array.from({length:1000},(_,i)=>1+i%3),k:Float32Array.from({length:1000},(_,i)=>i%4)};
  const p=B.palette(m,'t'),n=p.colors.map(()=>0);assert.equal(p.breaks.length,p.colors.length+1);for(const v of m.vals.t)n[B.slot(p,v)]++;
  assert.ok(n.length===6&&Math.min(...n)>120,n.join());assert.equal(B.slot(p,p.breaks.at(-1)),5);assert.equal(B.palette(m,'t','equal').colors.length,6);
  assert.deepEqual(plain(B.palette(m,'ok_au_classe').items.map(c=>c.label)),['Medido','Indicado','Inferido']);assert.equal(B.palette(m,'k').items.length,4);
});
test('gravação e releitura conservam valores, vazios e restrições',()=>{
  const m=model({id:'BM1',nx:7,ny:5,nz:3}),n=105;m.attrs=[{name:'au',type:'real',dec:3},{name:'cl',type:'int',dec:0},{name:'z',type:'real'}];
  m.vals={au:Float32Array.from({length:n},(_,i)=>i%4?Math.sin(i)*3:NaN),cl:Float32Array.from({length:n},(_,i)=>i%3),z:new Float32Array(n).fill(NaN)};m.mask=Uint8Array.from({length:n},(_,i)=>i%2);m.colorBy='au';
  const back=B.unpack(JSON.parse(JSON.stringify(B.pack(m))));
  for(const k of ['au','cl','z'])assert.deepEqual([...back.vals[k]],[...m.vals[k]]);assert.deepEqual([...back.mask],[...m.mask]);assert.equal(back.id,'BM1');assert.equal(back.colorBy,'au');
  assert.equal(B.pack(m).vals.cl.type,'u8');
});
test('CSV dos blocos leva só os que passam nas restrições, com vírgula decimal',()=>{
  const m=model({nx:2,ny:1,nz:1,dx:2.5});m.attrs=[{name:'au'}];m.vals.au=Float32Array.of(1.5,NaN);assert.equal(B.csv(m).trim(),'\uFEFFX;Y;Z;DX;DY;DZ;au\r\n1,25;0,5;0,5;2,5;1;1;1,5\r\n3,75;0,5;0,5;2,5;1;1;'.trim());
  m.mask=Uint8Array.of(0,1);assert.equal(B.csv(m).trim().split('\r\n').length,2);
});
test('ID² e vizinho mais próximo usam a mesma busca da krigagem',()=>{
  const g=c.GeoMineModelGeostat({note(){},slug:()=>'p'}).core.krigEngine('api'),F=a=>Float64Array.from(a),search={r1:50,r2:50,r3:50,minN:1,maxN:2,maxPerHole:0};
  const P={sx:F([0,10,40]),sy:F([0,0,0]),sz:F([0,0,0]),sv:F([1,4,9]),sh:Int32Array.of(0,1,1),model:{c0:0,st:[{type:'sph',c:1,a1:1,a2:1,a3:1}]},search,bx:F([4,0]),by:F([0,0]),bz:F([0,0])};
  const i=g.krige({...P,method:'idw',power:2});near(i.est[0],(1/16+4/36)/(1/16+1/36));near(i.est[1],1);assert.equal(i.ns[0],2);assert.equal(i.nh[0],2);assert.ok(Number.isNaN(i.kv[0]));
  assert.equal(g.krige({...P,method:'nn'}).est[0],1);
  assert.equal(g.krige({...P,method:'idw',search:{...search,r1:3,r2:3,r3:3}}).nEst,1);
});
