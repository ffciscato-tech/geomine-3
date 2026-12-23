/* Fatia da cava (cava-slice-core.js): superfície, minério, volumes e contornos contra soluções
   exatas e contra o próprio motor da aba Cava (cotaEm). Só formas sintéticas.
     node --test validation/cava-slice-core.test.cjs */
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
require('../src/modules/mining/cava-slice-core.js');require('../src/modules/modeling/modeling-blocks.js');
const K=globalThis.GeoMineCavaSliceCore,B=globalThis.GeoMineBlockModel;
const near=(a,b,t,m)=>assert.ok(Math.abs(a-b)<=t,(m||'')+' '+a+' × '+b);
const square=(h,z,tp)=>({P:[[-h,-h],[h,-h],[h,h],[-h,h]].map(([x,y])=>({x,y})),z,tp});
// cava de 2 bancos: fundo 40×40 em −20, face 1:1, berma de 5 m em −10, boca 90×90 em 0
const pit={aneis:[square(20,-20,'pe'),square(30,-10,'crista'),square(35,-10,'pe'),square(45,0,'crista')],corredores:[]};
const frustum=(a,b,h)=>h/3*(a*a+b*b+a*b);
const grid=s=>({x0:-50,y0:-50,sx:s,sy:s,nx:Math.round(100/s),ny:Math.round(100/s)});
const flat=(L,z)=>new Float32Array(L.nx*L.ny).fill(z);

test('cotas iniciais: 10 m além, no próximo múltiplo de 5 (363 → 375)',()=>{
  assert.deepEqual([363,365,365.01,360].map(K.topLevel),[375,375,380,370]);
  assert.deepEqual([735,734.9,730].map(K.bottomLevel),[725,720,720]);
});
test('superfície igual à do motor, com faces, bermas e pista',()=>{
  const src=fs.readFileSync(path.join(__dirname,'../src/modules/mining/cava2/cava-pilha-v106.html'),'utf8'),
    body=n=>{const i=src.indexOf('function '+n+'('),f=src.indexOf('\n}\n',i);assert.ok(i>0&&f>i,n);return src.slice(i,f+3);},ctx={};
  vm.createContext(ctx);
  const names=['dentroDe','distAoAnel','cotaEntreSecoesDaPista','cotaEm'],extra=[...body('cotaEm').matchAll(/\b([a-zA-Z_]\w+)\(/g)].map(m=>m[1]).filter(n=>src.includes('function '+n+'(')&&!names.includes(n));
  vm.runInContext('const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));'+[...new Set([...extra,...names])].map(body).join('')+';this.cotaEm=cotaEm;',ctx);
  const edge=(x)=>[0,1,2,3,4].map(i=>({x,y:-40+i*8,z:-i*2.5}));
  const ramp={...pit,corredores:[{borda1:edge(30),borda2:edge(38),centro:edge(34),poly:[...edge(30),...edge(38).reverse()],zIni:0,zFim:-10,idPartida:1}]};
  for(const d of [pit,ramp]){
    const L=grid(1.7),z=K.surface([d],L,100);let n=0;
    for(let j=0,c=0;j<L.ny;j++)for(let i=0;i<L.nx;i++,c++){const v=ctx.cotaEm(d,{x:L.x0+(i+.5)*L.sx,y:L.y0+(j+.5)*L.sy});if(v==null){assert.ok(Number.isNaN(z[c]));continue;}near(z[c],100+v,1e-4);n++;}
    assert.ok(n>2000);
  }
});
test('volume escavado da cava e da fatia igual ao dos troncos de pirâmide',()=>{
  const L=grid(.25),z=K.surface([pit],L,100),v=K.volumes(L,z,flat(L,100),null,null,90,95);
  // no canto vivo o motor interpola a face pela distância às duas linhas: menos de 0,3 % do tronco
  const all=frustum(40,60,10)+frustum(70,90,10),cut=frustum(70,80,5);near(v.all.total,all,.003*all);near(v.cut.total,cut,.003*cut);assert.equal(v.missing,0);assert.equal(v.bottom,80);
});
test('blocos: minério, estéril e teor do que está entre a cava e o terreno, só acima do corte',()=>{
  const m=B.create({id:'m',crs:'x',ox:-50,oy:-50,oz:70,dx:5,dy:5,dz:5,nx:20,ny:20,nz:8}),v=new Float32Array(B.total(m)).fill(NaN);
  for(let k=0,q=0;k<8;k++)for(let j=0;j<20;j++)for(let i=0;i<20;i++,q++)if(i>=8&&i<12&&j>=8&&j<12)v[q]=k<4?2:.4; // 20×20 m no centro; rico abaixo de 90
  m.attrs.push({name:'au'});m.vals.au=v;const L=grid(.5),z=K.surface([pit],L,100),g=flat(L,100),col=o=>Int32Array.from({length:z.length},(_,c)=>o.column(L.x0+(c%L.nx+.5)*L.sx,L.y0+(Math.floor(c/L.nx)+.5)*L.sy));
  const rich=K.blockOre(m,'au',1),r=K.volumes(L,z,g,rich,col(rich),70,100);
  near(r.all.ore,4000,1e-3);near(r.all.grade,2,1e-6);near(r.all.waste,r.all.total-4000,1e-3);assert.deepEqual([rich.zmin,rich.zmax],[70,90]);
  const any=K.blockOre(m,'au',NaN),s=K.volumes(L,z,g,any,col(any),88,100);
  near(s.all.ore,8000,1e-3);near(s.all.grade,1.2,1e-6);near(s.cut.ore,4800,1e-3);near(s.cut.grade,(2*2+10*.4)/12,1e-6);
  m.mask=new Uint8Array(v.length);const none=K.blockOre(m,'au',NaN);assert.equal(none.count,0);
  near(K.ratio(r.all,NaN,NaN).value,r.all.waste/4000,1e-9);const t=K.ratio(r.all,3,2);assert.equal(t.mass,true);near(t.value,r.all.waste*2/(4000*3),1e-9);
  assert.ok(Number.isNaN(K.ratio({ore:0,waste:5}).value));
});
test('corpo sólido: volume dentro da cava, corte horizontal e projeção',()=>{
  const V=[],F=[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]];
  for(const z of [75,95])for(const [x,y] of [[-10,-10],[10,-10],[10,10],[-10,10]])V.push([x,y,z]);
  const mesh={vertices:V,faces:F},L=grid(.5),z=K.surface([pit],L,100),o=K.solidOre(mesh,L),v=K.volumes(L,z,flat(L,100),o,null,85,100);
  assert.equal(o.open,0);near(v.all.ore,400*15,1);near(v.cut.ore,400*10,1);
  const s=K.meshSection(mesh,88);assert.equal(s.length,1);const xs=s[0].map(p=>p[0]);near(Math.max(...xs),10,1e-9);near(Math.min(...xs),-10,1e-9);
  assert.equal(K.meshSection(mesh,96).length,0);
  const p=K.solidProjection(o,L,85,90);assert.equal(p.length,1);near(Math.max(...p[0].map(q=>q[0])),10,.5);assert.equal(K.solidProjection(o,L,96,99).length,0);
});
test('borda da cava na cota: contorno fechado, também quando a cota cai na berma',()=>{
  const L=grid(.5),z=K.surface([pit],L,100);
  for(const [level,half] of [[95,40],[90.01,35],[85,25]]){const c=K.contours(z,L,level);assert.equal(c.length,1);assert.ok(c[0].closed);near(Math.max(...c[0].points.map(p=>p.x)),half,.3,'cota '+level);}
  // onde a cava acaba sem encostar no terreno não há borda a inventar
  assert.equal(K.contours(z,L,200,(q,p)=>!p.out).length,0);
});
test('furos: ponto na cota e trecho dentro da fatia',()=>{
  const t=[{x:0,y:0,z:100,md:0},{x:0,y:0,z:80,md:20},{x:10,y:0,z:70,md:34}];
  assert.deepEqual(K.holeAt(t,90),{x:0,y:0,md:10});near(K.holeAt(t,75).x,5,1e-9);assert.equal(K.holeAt(t,60),null);
  const w=K.holeWithin(t,75,85);assert.equal(w.length,1);assert.deepEqual(w[0],[[0,0],[0,0],[5,0]]);assert.equal(K.holeWithin(t,101,110).length,0);
});
test('bloco visto no corte: por baixo do plano olhando de cima, por cima olhando de baixo',()=>{
  const m={oz:0,dz:5,nz:4};assert.deepEqual([K.blockLevel(m,10,false),K.blockLevel(m,10,true),K.blockLevel(m,12,false),K.blockLevel(m,21,false),K.blockLevel(m,0,false)],[1,2,2,-1,-1]);
});
test('casca: rocha cortada, cava, minério exposto e nada fora dela',()=>{
  const L=grid(2),z=K.surface([pit],L,100),at=(px,x,y)=>[...px.slice(4*(Math.floor((x+50)/2)+Math.floor((y+50)/2)*L.nx),4*(Math.floor((x+50)/2)+Math.floor((y+50)/2)*L.nx)+4)];
  const a=K.shell(L,z,flat(L,100),{from:'top',zb:70,zt:110});assert.equal(at(a,-49,-49)[3],0);assert.equal(at(a,1,1)[3],255);
  const b=K.shell(L,z,flat(L,100),{from:'top',zb:70,zt:92,exposed:(c,v)=>v<81?[255,0,0]:null});assert.deepEqual(at(b,-49,-49),[190,187,182,255]);assert.ok(at(b,1,1)[0]>2*at(b,1,1)[1]);
  const c=K.shell(L,z,flat(L,100),{from:'bottom',zb:85,zt:95});assert.deepEqual(at(c,1,1),[250,252,253,255]);assert.equal(at(c,-49,-49)[3],235);
});
