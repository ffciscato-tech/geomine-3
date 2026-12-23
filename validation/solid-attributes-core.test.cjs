/* Atributos do modelo de blocos dentro de um sólido: volume por bloco parcial, média ponderada,
   litologia, teor de corte, sólido por triângulos e por blocos, modelo importado com sub-blocos. */
const {test}=require('node:test'),assert=require('node:assert/strict');
require('../src/modules/modeling/modeling-blocks.js');require('../src/modules/modeling/solid-attributes-core.js');
const K=GeoMineSolidAttributesCore,B=GeoMineBlockModel,near=(a,b,t,m)=>assert.ok(Math.abs(a-b)<=t,(m||'')+' '+a+' ≠ '+b);
const faces=[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]];
const mesh=(V,F=faces)=>({triangles:cb=>F.forEach(f=>cb(V[f[0]],V[f[1]],V[f[2]]))});
const cube=(x0,y0,z0,x1,y1,z1)=>mesh([[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]]);
const box=(x0,y0,x1,y1)=>({x0,y0,x1,y1});
const model=()=>{const m=B.create({ox:1000,oy:2000,oz:100,dx:10,dy:10,dz:5,nx:10,ny:8,nz:6});m.attrs=[{name:'au',type:'float'},{name:'lito',type:'int'}];m.vals.au=new Float32Array(480);m.vals.lito=new Float32Array(480);
  for(let l=0;l<480;l++){const k=Math.floor(l/80);m.vals.au[l]=k;m.vals.lito[l]=l%10<5?1:2;}return m;};
const attrs=m=>[{name:'au',kind:'num',value:i=>m.vals.au[i]},{name:'lito',kind:'cat',value:i=>m.vals.lito[i]}];
test('bloco inteiro e parcial: volume exato num cubo desalinhado',()=>{
  const m=model(),p=K.regular(m,cube(1005,2005,102,1055,2045,121),box(1005,2005,1055,2045));
  near(p.volume.reduce((a,b)=>a+b,0),50*40*19,1e-2);near(p.solid,50*40*19,1e-2);assert.equal(p.open,0);
  const s=K.summary(p,attrs(m),{density:2}),h=[3,5,5,5,1];near(s.all.mass,50*40*19*2,.1);
  near(s.attrs[0].mean,h.reduce((a,v,k)=>a+v*k,0)/19,1e-5,'teor médio');assert.deepEqual([s.attrs[0].min,s.attrs[0].max],[0,4]);
  near(s.attrs[1].rows.find(r=>r.key===1).share,45/50,1e-6,'litologia 1');near(s.attrs[1].rows.find(r=>r.key===2).share,5/50,1e-6);
});
test('teor de corte e restrição do modelo',()=>{
  const m=model(),shape=cube(1000,2000,100,1100,2080,130),b=box(1000,2000,1100,2080);let p=K.regular(m,shape,b);
  let s=K.summary(p,attrs(m),{density:3,cutoff:{attr:'au',value:3}});near(s.cut.volume,s.all.volume/2,1e-2);near(s.attrs[0].mean,4,1e-6);near(s.cut.mass,s.cut.volume*3,.1);
  m.mask=Uint8Array.from({length:480},(_,l)=>l%10<5?1:0);p=K.regular(m,shape,b);near(p.excluded,100*80*30/2,1e-2);assert.equal(p.index.length,240);
  s=K.summary(p,attrs(m));assert.ok(Number.isNaN(s.all.mass));near(s.attrs[0].mean,2.5,1e-6);
});
test('densidade por bloco pondera a média; bloco sem valor não entra na média',()=>{
  const m=model();m.vals.au[0]=NaN;const p=K.regular(m,cube(1000,2000,100,1010,2010,110),box(1000,2000,1010,2010)),d=i=>i<80?2:4;
  near(K.summary(p,attrs(m),{density:d}).attrs[0].mean,1,1e-9);m.vals.au[0]=0;near(K.summary(p,attrs(m),{density:d}).attrs[0].mean,4/6,1e-9);
});
test('talude inclinado: pirâmide confere com o volume geométrico',()=>{
  const m=model(),V=[[1010,2010,100],[1090,2010,100],[1090,2070,100],[1010,2070,100],[1050,2040,130]],F=[[0,2,1],[0,3,2],[0,1,4],[1,2,4],[2,3,4],[3,0,4]],p=K.regular(m,mesh(V,F),box(1010,2010,1090,2070));
  near(p.volume.reduce((a,b)=>a+b,0),80*60*30/3,80*60*30/3*.01);assert.equal(p.open,0);
});
test('sólido em blocos dá o mesmo que a malha; blocos encostados não abrem o sólido',()=>{
  const m=model(),boxes=[];for(let i=0;i<4;i++)for(let k=0;k<3;k++)boxes.push({x:1010+i*5+2.5,y:2020,z:102+k*4+2,dx:5,dy:20,dz:4});
  const a=K.regular(m,{boxes},box(1010,2010,1030,2030)),b=K.regular(m,cube(1010,2010,102,1030,2030,114),box(1010,2010,1030,2030));
  assert.equal(a.open,0);near(a.volume.reduce((x,y)=>x+y,0),20*20*12,1e-2);assert.deepEqual(a.index,b.index);a.volume.forEach((v,i)=>near(v,b.volume[i],1e-2));
});
test('modelo importado com sub-blocos',()=>{
  const list=[];for(let i=0;i<5;i++)for(let j=0;j<5;j++)for(let k=0;k<4;k++){if(i===2&&j===2){for(let a=0;a<2;a++)for(let b=0;b<2;b++)list.push({x:i*10+2.5+a*5,y:j*10+2.5+b*5,z:k*5+2.5,dx:5,dy:5,dz:5,g:9});}else list.push({x:i*10+5,y:j*10+5,z:k*5+2.5,dx:10,dy:10,dz:5,g:1});}
  const p=K.loose(list,cube(0,0,0,50,50,17),box(0,0,50,50));near(p.volume.reduce((a,b)=>a+b,0),50*50*17,1e-1);
  const s=K.summary(p,[{name:'g',kind:'num',value:i=>list[i].g}]);near(s.attrs[0].mean,(24*1+9)/25,1e-6);
  assert.equal(K.loose(list,cube(900,900,0,950,950,17),box(900,900,950,950)).index.length,0);
});
test('sólido aberto é avisado e fora do modelo não há partes',()=>{
  const m=model(),half=mesh([[1010,2010,110],[1050,2010,110],[1050,2050,110],[1010,2050,110]],[[0,1,2],[0,2,3]]);assert.ok(K.regular(m,half,box(1010,2010,1050,2050)).open>0);
  assert.equal(K.regular(m,cube(0,0,0,5,5,5),box(0,0,5,5)).index.length,0);
});
