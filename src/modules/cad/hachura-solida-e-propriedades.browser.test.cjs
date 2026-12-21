/* Hachura CAD: padrão "Sólida" (em camada nova e vinculada à feição) e troca do padrão pelas propriedades. */
const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium}=require('playwright');
const DIST=path.resolve(__dirname,'../../../dist/GeoMine.html');
test('Hachura: sólida em camada nova e vinculada, e padrão trocado pelas propriedades',async()=>{
  const servidor=http.createServer((q,r)=>{r.setHeader('content-type','text/html; charset=utf-8');fs.createReadStream(DIST).pipe(r);});
  await new Promise(ok=>servidor.listen(0,'127.0.0.1',ok));
  const browser=await chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:1400,height:900}}),erros=[];
    page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept().catch(()=>{}));
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());
    await page.goto('http://127.0.0.1:'+servidor.address().port+'/');
    await page.waitForFunction(()=>window.GeoMineSessionAutosave?.state?.booted,null,{timeout:120000});
    await page.evaluate(()=>{GeoMineSessionAutosave.cancelRestore?.('teste');S.workCRS='EPSG:31982';
      const P=(x,y)=>[500000+x,6900000+y];
      window.qaL=addLayer({name:'Contorno',gtype:'line',crs:S.workCRS,fields:[],color:'#314151',
        features:[{geom:[P(0,0),P(100,0),P(100,50),P(0,50),P(0,0)],props:{}}]});
      drawLayer(qaL);{const a=toWGS(S.workCRS,500000,6900000),b=toWGS(S.workCRS,500100,6900050);map.fitBounds([[a[1],a[0]],[b[1],b[0]]],{animate:false});}
      window.qaSel=(L,idx=0)=>{S.activeId=L.id;S.selFeat={layer:L,layerId:L.id,idx};if(S.msel?.items?.length)mselClear(true);refreshUI();};
      window.qaCria=async cfg=>{qaSel(qaL);return cadHatchCreate(qaL,0,{angle:45,spacing:5,weight:1,color:'#c2185b',tolerance:.001,replace:true,name:'H',...cfg});};
      window.qaCard=()=>{const d=document.createElement('div');d.innerHTML=ppLayerGeomHTML(S.layers.find(l=>l.id===S.activeId));return d.querySelector('[data-cad-hatch-props]');};
      window.qaAplica=async v=>{const d=document.createElement('div');d.innerHTML=ppLayerGeomHTML(S.layers.find(l=>l.id===S.activeId));document.body.appendChild(d);
        try{for(const [k,x] of Object.entries(v))d.querySelector('[data-ch="'+k+'"]').value=x;return await ppCadHatchApply(d.querySelector('[data-ch="aplicar"]'));}finally{d.remove();}};
      window.qaSolidos=()=>[...document.querySelectorAll('.leaflet-map-pane path')].filter(p=>p.getAttribute('fill')==='#c2185b'&&p.getAttribute('fill-rule')==='evenodd').length;
    });
    // 1) sólida em camada nova: a feição guarda o contorno e o mapa a preenche
    const r1=await page.evaluate(async()=>{const ok=await qaCria({pattern:'solid',dest:'new'});const H=S.layers.find(l=>l.name==='H'),f=H.features[0];
      return {ok,gtype:H.gtype,padrao:f.cadHatches?.[0]?.pattern,aneis:f.geom.length,pontos:f.geom[0].length,PADRAO:f.props.PADRAO,solidos:qaSolidos()};});
    assert.deepEqual({ok:r1.ok,gtype:r1.gtype,padrao:r1.padrao,aneis:r1.aneis,pontos:r1.pontos,PADRAO:r1.PADRAO},{ok:true,gtype:'line',padrao:'solid',aneis:1,pontos:5,PADRAO:'solid'});
    assert.ok(r1.solidos>=1,'o mapa desenha o preenchimento');
    // 2) pelas propriedades: sólida → paralela → sólida, e desfazer
    const r2=await page.evaluate(async()=>{const H=S.layers.find(l=>l.name==='H');qaSel(H);const tem=!!qaCard();
      const a=await qaAplica({padrao:'parallel',espaco:10,angulo:0});const f=H.features[0];
      const paralela={a,segs:f.geom.length,hach:f.cadHatches?.length||0,def:!!f.cadHatchDef?.rings?.length,PADRAO:f.props.PADRAO,ESP:f.props.ESPACO_M,
        horizontais:f.geom.every(s=>Math.abs(s[0][1]-s[s.length-1][1])<1e-6)};
      qaSel(H);const b=await qaAplica({padrao:'solid',opacidade:80});const g=H.features[0];
      const solida={b,padrao:g.cadHatches?.[0]?.pattern,op:g.cadHatches?.[0]?.opacity,pontos:g.geom[0].length,x:g.geom[0].map(p=>Math.round(p[0]-500000)+','+Math.round(p[1]-6900000)).join(' ')};
      doUndo();const u=H.features[0];
      return {tem,paralela,solida,desfeito:{segs:u.geom.length,hach:u.cadHatches?.length||0}};});
    assert.ok(r2.tem,'o cartão Hachura aparece nas propriedades');
    assert.deepEqual(r2.paralela,{a:true,segs:5,hach:0,def:true,PADRAO:'parallel',ESP:10,horizontais:true});
    assert.equal(r2.solida.b,true);assert.equal(r2.solida.padrao,'solid');assert.equal(r2.solida.op,.8);assert.equal(r2.solida.x,'0,0 100,0 100,50 0,50 0,0');
    assert.deepEqual(r2.desfeito,{segs:5,hach:0});
    // 3) vinculada à própria feição: sólida, e depois cruzada pelas propriedades
    const r3=await page.evaluate(async()=>{const ok=await qaCria({pattern:'solid',dest:'same'});const f=qaL.features[0];
      const s={ok,padrao:f.cadHatches?.[0]?.pattern,segs:f.cadHatches?.[0]?.segments.length,geom:f.geom.length};
      qaSel(qaL);const c=await qaAplica({padrao:'cross',espaco:10,angulo:0});const h=qaL.features[0].cadHatches;
      return {s,c,n:h.length,padrao:h[0].pattern,segs:h[0].segments.length,geom:qaL.features[0].geom.length};});
    assert.deepEqual(r3.s,{ok:true,padrao:'solid',segs:0,geom:5});
    assert.equal(r3.c,true);assert.equal(r3.n,1);assert.equal(r3.padrao,'cross');assert.ok(r3.segs>4);assert.equal(r3.geom,5,'o contorno não muda');
    assert.deepEqual(erros,[]);
  }finally{await browser.close();servidor.close();}
});
