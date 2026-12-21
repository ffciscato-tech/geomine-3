/* Propriedades: linha fechada (primeiro vértice = último) mostra também a área que cerca; linha aberta não. */
const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium}=require('playwright');
const DIST=path.resolve(__dirname,'../../../dist/GeoMine.html');
test('Propriedades: linha fechada mostra a área; linha aberta não',async()=>{
  const servidor=http.createServer((q,r)=>{r.setHeader('content-type','text/html; charset=utf-8');fs.createReadStream(DIST).pipe(r);});
  await new Promise(ok=>servidor.listen(0,'127.0.0.1',ok));
  const browser=await chromium.launch();
  try{
    const page=await browser.newPage();
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());
    await page.goto('http://127.0.0.1:'+servidor.address().port+'/');
    await page.waitForFunction(()=>window.GeoMineSessionAutosave?.state?.booted,null,{timeout:120000});
    const r=await page.evaluate(()=>{
      const L={gtype:'line',crs:S.workCRS,name:'t',features:[
        {geom:[[0,0],[100,0],[100,50],[0,50],[0,0]]},          // fechada: 5.000 m², 300 m
        {geom:[[0,0],[100,0],[100,50],[0,50]]}]};             // aberta
      const f=measureFeature(L,L.features[0]),a=measureFeature(L,L.features[1]);
      const uma=ppMetricBlock(L,'x',layerSummaryMetrics(L,(q,i)=>i===0)),aberta=ppMetricBlock(L,'x',layerSummaryMetrics(L,(q,i)=>i===1));
      const txt=h=>{const d=document.createElement('div');d.innerHTML=h;return d.textContent;};
      return {f,a,uma:txt(uma),aberta:txt(aberta),todas:txt(ppMetricBlock(L,'x',layerSummaryMetrics(L)))};
    });
    assert.ok(Math.abs(r.f.areaFechada-5000)<1e-6&&Math.abs(r.f.comp-300)<1e-6,JSON.stringify(r.f));
    assert.equal(r.a.areaFechada,undefined);
    assert.match(r.uma,/Área5\.000[,0]* m²/);assert.match(r.uma,/Área \(ha\)0,5/);assert.match(r.uma,/Comprimento300/);
    assert.doesNotMatch(r.aberta,/Área/);
    assert.match(r.todas,/Área \(1 fechada\)5\.000/);
  }finally{await browser.close();servidor.close();}
});
