/* Os testes originais do aplicativo MODELAGEM 3D (fixtures geradas em numpy pelos *_ref.py de
   validation/modeling), aplicados ao módulo que está no GeoMine. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const source=read('../src/modules/modeling/modeling-geostat.js');
function run(fixtures,cases,skip){
  const ctx=new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:10}):k==='getImageData'||k==='createImageData'?(a,b,w,h)=>({data:new Uint8ClampedArray(4*(w||a)*(h||b))}):()=>{},set:()=>true});
  const canvas={width:900,height:460,getContext:()=>ctx};
  const box={console,setTimeout,clearTimeout,performance,document:{getElementById:()=>null,createElement:()=>canvas}};box.window=box;
  vm.createContext(box);
  // Os casos chamam as funções internas pelo nome; o acesso só existe aqui.
  vm.runInContext(source.replace('  return {\n    show: gsShowTab','  root.__peek=function(n){return eval(n);};\n  return {\n    show: gsShowTab'),box);
  vm.runInContext('GeoMineModelGeostat({note:function(){},slug:function(){return "p";}});',box);
  const names=[...new Set([...source.matchAll(/^  function (\w+)\(/gm)].map(m=>m[1]))].filter(n=>!/^\$/.test(n));
  vm.runInContext(names.map(n=>'var '+n+'=__peek("'+n+'");').join('\n'),box);
  box.cv=canvas;
  for(const f of fixtures)vm.runInContext(read('modeling/'+f),box);
  vm.runInContext(read('modeling/'+cases),box);
  return JSON.parse(vm.runInContext('JSON.stringify(RES)',box)).filter(r=>!skip.test(r.name));
}
for(const [title,fixtures,cases,skip,count] of [
  ['estatística e variografia',['geostat_fixture.js','aniso_fixture.js'],'geostat-cases.js',/^render/,26],
  ['krigagem',['krig_fixture.js'],'krig-cases.js',/^worker/,7]
]){
  const results=run(fixtures,cases,skip);
  test(title+': todos os casos presentes',()=>assert.equal(results.length,count));
  for(const r of results)test(title+' — '+r.name,()=>assert.ok(r.ok,r.info));
}
