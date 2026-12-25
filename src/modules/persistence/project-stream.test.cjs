// Leitura do projeto por partes (24/12/2026: "quando tento abrir, dá um aviso e a página é atualizada").
// O resultado tem de ser o do JSON.parse do arquivo inteiro, com os bytes cortados em qualquer lugar; arquivo cortado ou
// inválido é recusado, nunca aberto pela metade. Só dados sintéticos.
const {test}=require('node:test'),assert=require('node:assert/strict');
require('./project-stream.js');const P=globalThis.GeoMineProjectStream,bytes=t=>new TextEncoder().encode(t);
let semente=7;const acaso=()=>(semente=(semente*16807)%2147483647)/2147483647;
async function* corta(b,n){for(let i=0;i<b.length;){const k=typeof n==='function'?n():n;yield b.subarray(i,i+k);i+=k;}}
const f32=n=>Float32Array.from({length:n},(_,i)=>Math.sin(i)*500),b64=a=>Buffer.from(a.buffer).toString('base64');
const volta=o=>{for(const r of o?.rasters||[])if(r?.d?.z instanceof Float32Array)r.d.z=b64(r.d.z);return o;};
const GRANDE={app:'ALAGIS',a:'é "x" \\ — ç 😀 \u0001',n:-1.5e-7,t:true,f:false,z:null,vazio:{},va:[],
  rasters:[{d:{z:b64(f32(70001)),nc:3},nome:'ção'},{d:{z:b64(f32(70002))}},{d:{z:b64(f32(70003))}},{d:{z:b64(f32(5))}},{d:{z:''}},null,3],
  layers:[{id:1,features:Array.from({length:9000},(_,i)=>({geom:[[i+.25,2],[3,-4.5e3]],props:{n:'linha “'+i+'”',e:'a\\"b'}})),
    tinSurface:{x:b64(f32(90000)),k:[1,[2,{q:'x'.repeat(300000)}]]}},{id:2,features:[]},{},{features:null},{features:{a:1}}],
  solidos:[],plates:['a,b]','}{',5],figures:[[],[[1],[2]]],img:{src:'data:image/png;base64,'+'A'.repeat(700000)},
  longaSuja:'\\"é'.repeat(200000),longaUni:'çã—😀'.repeat(100000),fim:0};

test('igual ao JSON.parse, com os bytes cortados em qualquer lugar',async()=>{
  for(const c of [JSON.stringify(GRANDE),JSON.stringify(GRANDE,null,1),'{}','[]','[1,2,{"a":[]}]','"x"','12','null','\ufeff{"a":1}\n','{"rasters":[]}',
    '{"layers":[{"features":[1]} , {"features":[ ]}\n]}','{"__proto__":{"a":1},"a":2,"a":3}']){
    const b=bytes(c),certo=JSON.parse(c.replace(/^\ufeff/,''));
    for(const n of [1<<30,65536,()=>1+Math.floor(acaso()*40000),...(b.length<200?[1,2,3]:[997])])
      assert.deepEqual(volta(await P.parse(corta(b,n))),certo);
    assert.deepEqual(volta(await P.parse(new Blob([b]))),certo);assert.deepEqual(volta(await P.parse(c)),certo);
    const s=P.sink();for await(const q of corta(b,50000))await s.push(q);assert.deepEqual(volta(await s.end()),certo);
  }
});
test('as grades saem em Float32Array, célula a célula iguais, em qualquer alinhamento do base64',async()=>{
  for(let n=0;n<12;n++){const a=f32(65536+n),t=bytes(JSON.stringify({rasters:[{d:{z:b64(a)}}]}));
    const o=await P.parse(corta(t,()=>1+Math.floor(acaso()*9)*(acaso()<.1?9999:1)));
    assert.ok(o.rasters[0].d.z instanceof Float32Array);assert.deepEqual(o.rasters[0].d.z,a);}
  assert.equal(P.bytes(await P.parse('{"a":1}')),7);
});
test('arquivo cortado ou inválido é recusado, nunca aberto pela metade',async()=>{
  const c=JSON.stringify(GRANDE);
  for(const r of ['','{','{"a"','{"a":1','{"a":1,}','{"a":1}x','{"rasters":[1,]}','{"rasters":[1','{"layers":[{"features":[{}]}','{"layers":[{"features":[{},]}]}',
    '{a:1}','{"a":tru}','{"a":[1}}','{"a" 1}','{"a":1 "b":2}','[1,2','{"rasters":[{"d":{"z":"'+'A'.repeat(299996)+'*AAA"}}]}',
    ...Array.from({length:25},()=>c.slice(0,Math.floor(acaso()*c.length)))]){
    await assert.rejects(P.parse(r),SyntaxError,r.slice(0,40));
    const s=P.sink();await assert.rejects((async()=>{for await(const q of corta(bytes(r),30000))await s.push(q);await s.end();})(),SyntaxError);
  }
  await assert.rejects(P.parse(new Blob([new Uint8Array([123,34,97,34,58,34,0xff,0xfe,34,125])])),SyntaxError);
});
test('cancelar interrompe a leitura',async()=>{
  const a=new AbortController(),s=P.sink({signal:a.signal});await s.push(bytes('{"a":1,'));a.abort();
  await assert.rejects((async()=>{await s.push(bytes('"b":2}'));await s.end();})(),{name:'AbortError'});
});
