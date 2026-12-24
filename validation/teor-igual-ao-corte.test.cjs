/* O teor é gravado em 32 bits (0,7 vira 0,69999999) e o corte digitado tem 64: o bloco com teor
   igual ao corte entra em todos os cálculos — recursos, fatia da cava, cava ótima e propriedades
   do sólido. Só valores sintéticos.
     node --test validation/teor-igual-ao-corte.test.cjs */
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
require('../src/modules/mining/cava-slice-core.js');require('../src/modules/modeling/modeling-blocks.js');
require('../src/modules/modeling/solid-attributes-core.js');
const P=require('../src/modules/mining/optimal-pit-core.js'),K=globalThis.GeoMineCavaSliceCore,B=globalThis.GeoMineBlockModel,A=globalThis.GeoMineSolidAttributesCore;
/* 0,1 e 0,3 sobem ao virar 32 bits; 0,7, 0,9, 1,3 e 1,4 descem */
const cortes=[0.1,0.3,0.7,0.9,1.3,1.4];
/* 4 blocos: logo abaixo do corte, igual, logo acima e sem valor */
const modelo=(c,T=Float32Array)=>({ox:0,oy:0,oz:0,dx:10,dy:10,dz:10,nx:4,ny:1,nz:1,mask:null,vals:{teor:T.from([c-.01,c,c+.01,NaN])}});
test('recursos: o bloco igual ao corte conta e o de baixo não',()=>{
  for(const c of cortes)for(const T of [Float32Array,Float64Array]){
    const r=B.resources(modelo(c,T),{attr:'teor',density:2.5,cutoffs:[c]}).rows[0];
    assert.equal(r.cutoff,c);assert.equal(r.by.total.blocks,2,'corte '+c);assert.equal(r.by.total.volume,2000);
  }
});
test('fatia da cava: minério inclui o teor igual ao corte',()=>{
  for(const c of cortes)assert.equal(K.blockOre(modelo(c),'teor',c).count,2,'corte '+c);
  assert.equal(K.blockOre(modelo(.7),'teor',NaN).count,3,'sem corte, todo bloco com valor');
});
test('cava ótima: a caixa e as toneladas incluem o teor igual ao corte',()=>{
  for(const c of cortes){
    const m=modelo(c),M={...m,teor:m.vals.teor},e={modo:'valor',teorUn:'%',corte:c,densMin:2.5,densEst:2.5,preco:100,precoUn:Object.keys(P.PRECO)[0],lavra:1,processo:1,recuperacao:1};
    const caixa=P.enquadra(M,e,1,null);assert.equal(caixa.blocos,2,'corte '+c);
    const G=P.malha(M,caixa,80,10,1,1),nx=G.nx+1,ny=G.ny+1,T=P.toneladas(M,G,{sub:1,nx,ny,z:new Float32Array(nx*ny).fill(10)},e,1);
    assert.ok(Math.abs(T.minerio-5000)<1e-6,'corte '+c+': '+T.minerio+' t');
  }
});
test('propriedades do sólido: teor de corte com o mesmo critério',()=>{
  for(const c of cortes){
    const v=modelo(c).vals.teor,r=A.summary({index:[0,1,2],volume:[1000,1000,1000]},[{name:'teor',kind:'num',value:i=>v[i]}],{density:2.5,cutoff:{attr:'teor',value:c}});
    assert.equal(r.cut.blocks,2,'corte '+c);assert.equal(r.cut.volume,2000);
  }
});
