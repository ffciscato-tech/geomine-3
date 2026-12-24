/* Shapefiles em WGS84 e SAD69 gravados pelo QGIS e pelo ArcGIS (24/12/2026): os nomes do .prj
   (WGS_1984, SAD_1969, GCS_South_American_1969) e a posição depois de importar. E a Policônica
   do Brasil em SIRGAS 2000 (EPSG:5880), lida, gravada e escolhida na lista.
   Só formas sintéticas.
     node --test validation/prj-qgis-arcgis.browser.test.cjs */
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium}=require('playwright');
const DIST=path.resolve(__dirname,'../dist/GeoMine.html');
let servidor,browser,page;
const erros=[];
test.before(async()=>{
  servidor=http.createServer((q,r)=>{r.setHeader('content-type','text/html; charset=utf-8');fs.createReadStream(DIST).pipe(r);});
  await new Promise(ok=>servidor.listen(0,'127.0.0.1',ok));
  browser=await chromium.launch();page=await browser.newPage({viewport:{width:1194,height:834}});
  page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept().catch(()=>{}));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());
  await page.goto('http://127.0.0.1:'+servidor.address().port+'/');
  await page.waitForFunction(()=>window.GeoMineSessionAutosave?.state?.booted,null,{timeout:120000});
  await page.evaluate(()=>{
    GeoMineSessionAutosave.cancelRestore?.('teste');S.workCRS='EPSG:31983';S.setBase('Sem fundo');
    window.lin=nome=>addLayer({name:nome,gtype:'line',crs:S.workCRS,fields:[],features:[{geom:[[610000,7780000],[610100,7780100]],props:{}}]});
  });
});
test.after(async()=>{await browser?.close();servidor?.close();});
const na=(fn,arg)=>page.evaluate(fn,arg);
const GEO={sirgas:['GCS_SIRGAS_2000','D_SIRGAS_2000','GRS_1980',6378137,298.257222101],sad:['GCS_South_American_1969','D_South_American_1969','GRS_1967_Truncated',6378160,298.25],sad96:['GCS_SAD_1969_96','D_South_American_1969_96','GRS_1967_Truncated',6378160,298.25],wgs:['GCS_WGS_1984','D_WGS_1984','WGS_1984',6378137,298.257223563]};
const geog=g=>`GEOGCS["${g[0]}",DATUM["${g[1]}",SPHEROID["${g[2]}",${g[3]}.0,${g[4]}]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]]`;
const proj=(nome,g,tipo,...par)=>`PROJCS["${nome}",${geog(g)},PROJECTION["${tipo}"],${par.map(([n,v])=>`PARAMETER["${n}",${v}]`).join(',')},UNIT["Meter",1.0]]`;
const utm=(nome,g,z,s='S')=>proj(`${nome}_UTM_Zone_${z}${s}`,g,'Transverse_Mercator',['False_Easting','500000.0'],['False_Northing',s==='S'?'10000000.0':'0.0'],['Central_Meridian',(z*6-183)+'.0'],['Scale_Factor','0.9996'],['Latitude_Of_Origin','0.0']);
const poli=(mc,g=GEO.sad)=>proj('SAD_1969_Brazil_Polyconic',g,'Polyconic',['False_Easting','5000000.0'],['False_Northing','10000000.0'],['Central_Meridian',mc],['Latitude_Of_Origin','0.0']);
const poliSirgas=poli('-54.0',GEO.sirgas).replace('SAD_1969_Brazil','SIRGAS_2000_Brazil');
const web=proj('WGS_1984_Web_Mercator_Auxiliary_Sphere',GEO.wgs,'Mercator_Auxiliary_Sphere',['False_Easting','0.0'],['False_Northing','0.0'],['Central_Meridian','0.0'],['Standard_Parallel_1','0.0'],['Auxiliary_Sphere_Type','0.0']);

test('o .prj do QGIS e do ArcGIS em WGS84 e SAD69 é reconhecido; o que já era lido não muda',async()=>{
  const casos=[[geog(GEO.wgs),4326],[geog(GEO.sad),4618],[geog(GEO.sad96),4618],[poli('-54.0'),29101],[poli('-54'),29101],[web,3857],[geog(GEO.sirgas),4674],[poliSirgas,5880]];
  for(let z=18;z<=25;z++)casos.push([utm('WGS_1984',GEO.wgs,z),32700+z],[utm('SAD_1969',GEO.sad,z),29170+z],[utm('SAD_1969_96',GEO.sad96,z),29170+z]);
  for(let z=18;z<=22;z++)casos.push([utm('WGS_1984',GEO.wgs,z,'N'),32600+z],[utm('SAD_1969',GEO.sad,z,'N'),29150+z]);
  // projeções que o GeoMine não conhece não viram graus nem Policônica do Brasil
  casos.push([poli('-45.0'),null],[poli('-45.0',GEO.sirgas),null],[proj('Brazil_Albers',GEO.sirgas,'Albers',['Central_Meridian','-54.0']),null],[proj('WGS_1984_World_Mercator',GEO.wgs,'Mercator',['Central_Meridian','0.0']),null],[proj('South_America_Albers_Equal_Area_Conic',GEO.sad,'Albers',['Central_Meridian','-60.0']),null]);
  // nomes do OGC e do próprio GeoMine
  const lidos=await na(l=>l.map(guessCRSfromPRJ),casos.map(c=>c[0]));
  casos.forEach((c,i)=>assert.equal(lidos[i],c[1]&&'EPSG:'+c[1],c[0].slice(0,60)));
  const cods=[4326,4674,4618,29101,5880,3857,31982,31983,31974,29193,29170,22523,32723,32620].map(n=>'EPSG:'+n);
  assert.deepEqual(await na(l=>l.map(c=>guessCRSfromPRJ(GeoMineBatchExport.prjText(c))),cods),cods);
});

// um shapefile de polígono com um quadrado, montado byte a byte (nada do GeoMine participa)
function quadrado([x,y],d){
  const pts=[[x,y],[x,y+d],[x+d,y+d],[x+d,y],[x,y]],conteudo=44+4+16*pts.length,b=Buffer.alloc(100+8+conteudo);
  b.writeInt32BE(9994,0);b.writeInt32BE(b.length/2,24);b.writeInt32LE(1000,28);b.writeInt32LE(5,32);
  const caixa=o=>[x,y,x+d,y+d].forEach((v,k)=>b.writeDoubleLE(v,o+8*k));caixa(36);
  b.writeInt32BE(1,100);b.writeInt32BE(conteudo/2,104);b.writeInt32LE(5,108);caixa(112);
  b.writeInt32LE(1,144);b.writeInt32LE(pts.length,148);b.writeInt32LE(0,152);
  pts.forEach((p,k)=>{b.writeDoubleLE(p[0],156+16*k);b.writeDoubleLE(p[1],164+16*k);});return b;
}
const zipado=async(shp,prj)=>Buffer.from(await na(async([shp,prj])=>{const z=new JSZip();z.file('cru.shp',shp,{base64:true});z.file('cru.prj',prj);return z.generateAsync({type:'base64'});},[shp.toString('base64'),prj]),'base64');

test('importado, o shapefile do QGIS/ArcGIS cai no lugar certo e com o sistema certo na tela',async()=>{
  const casos=[
    ['WGS84 em graus',geog(GEO.wgs),'EPSG:4326',[-45.2,-20.1],1e-3,'EPSG:31983'],
    ['SAD69 em graus',geog(GEO.sad),'EPSG:4618',[-45.2,-20.1],1e-3,'EPSG:31983'],
    ['Web Mercator',web,'EPSG:3857',[-5031640,-2283740],100,'EPSG:31983'],
    ['WGS84 / UTM 22S',utm('WGS_1984',GEO.wgs,22),'EPSG:32722',[610000,7780000],100,'EPSG:32722'],
    ['WGS84 / UTM 23S',utm('WGS_1984',GEO.wgs,23),'EPSG:32723',[610000,7780000],100,'EPSG:32723'],
    ['SAD69 / UTM 23S',utm('SAD_1969',GEO.sad,23),'EPSG:29193',[610000,7780000],100,'EPSG:29193'],
    ['SAD69 / Policônica',poli('-54.0'),'EPSG:29101',[5900000,7700000],100,'EPSG:29101'],
    ['SIRGAS 2000 / Policônica',poliSirgas,'EPSG:5880',[5900000,7700000],100,'EPSG:5880']];
  for(const [nome,prj,crs,o,d,fica] of casos){
    const ini=await na(()=>S.layers.length);
    await na(()=>{S.workCRS='EPSG:31983';});
    await page.setInputFiles('#fileIn',{name:'cru.zip',mimeType:'application/zip',buffer:await zipado(quadrado(o,d),prj)});
    await page.waitForFunction(n=>S.layers.length>n,ini,{timeout:30000});await page.waitForTimeout(300);
    const r=await na(([crs,o,d])=>{const L=S.layers.find(l=>/cru/.test(l.name));let pts=[];(function a(g){if(typeof g[0]==='number')pts.push(g);else g.forEach(a);})(L.features[0].geom);
      const w=pts.map(p=>toWGS(L.crs,p[0],p[1])),cantos=[[0,0],[0,d],[d,d],[d,0]].map(q=>proj4(crs,'EPSG:4326',[o[0]+q[0],o[1]+q[1]]));
      const dif=Math.max(...cantos.map(c=>Math.min(...w.map(p=>Math.hypot(p[0]-c[0],p[1]-c[1])))))*111320;
      let area=0;pts.forEach((p,i)=>{const q=pts[(i+1)%pts.length];area+=p[0]*q[1]-q[0]*p[1];});area=Math.abs(area/2);
      const s={crs:L.crs,n:pts.length,dif,area};deleteVectorLayer(L,{semPergunta:true});S.undo.length=0;return s;},[crs,o,d]);
    assert.equal(r.crs,fica,nome);assert.ok(r.dif<0.05,`${nome}: ficou a ${r.dif.toFixed(2)} m`);
    // Web Mercator a 20° S: 100 m no arquivo são cerca de 94 m no terreno
    if(crs==='EPSG:3857')assert.ok(r.area>8700&&r.area<8950,nome+' com área '+r.area);
  }
});

const GDAL=[5653463.734,8243016.222];
const GRAUS=[-45.363782529,-20.576197198]; // 5.900.000 / 7.700.000 em graus, pelo GDAL
test('Policônica em SIRGAS 2000: posição, exportação avulsa e em lote, projeto do QGIS e lista',async()=>{
  const r=await na(()=>{const c='EPSG:5880',sel=document.createElement('select');fillCRSSelect(sel,c);const o=sel.selectedOptions[0],w=prjText(c);
    // Brasília; o valor de comparação é o do GDAL
    return {en:fromWGS(c,-47.9,-15.8),volta:guessCRSfromPRJ(w),lote:GeoMineBatchExport.prjText(c)===w,nome:/^\w+\["([^"]+)"/.exec(w)[1],texto:proj4('EPSG:4326',w,[-47.9,-15.8]),qgis:qgsSrs(c).includes('Brazil Polyconic'),
      lista:o.textContent,grupo:o.parentNode.label,aberto:crsConhecido(c)};});
  assert.ok(Math.hypot(r.en[0]-GDAL[0],r.en[1]-GDAL[1])<0.01,r.en.join());assert.ok(Math.hypot(r.texto[0]-GDAL[0],r.texto[1]-GDAL[1])<0.01,r.texto.join());
  assert.equal(r.volta,'EPSG:5880');assert.equal(r.aberto,'EPSG:5880');assert.ok(r.lote&&r.qgis);assert.equal(r.nome,'SIRGAS 2000 / Brazil Polyconic');
  assert.equal(r.lista,'SIRGAS 2000 / Policônica (IBGE) — EPSG:5880');assert.match(r.grupo,/^SIRGAS 2000/);
  // o projeto com a camada nela reabre no próprio sistema, no mesmo lugar
  const a=await na(async()=>{const ft=()=>[{geom:[[5900000,7700000]],props:{}}];
    await loadProject({v:1,workCRS:'EPSG:31983',layers:[{id:901,name:'ibge',gtype:'point',crs:'EPSG:5880',fields:[],features:ft()},{id:902,name:'ibge antiga',gtype:'point',crs:'EPSG:29101',fields:[],features:ft()}],groups:[],rasters:[]});
    return {t:S.workCRS,crs:S.layers.map(L=>L.crs),geom:S.layers[0].features[0].geom[0],w:toWGS(S.layers[0].crs,5900000,7700000)};});
  assert.deepEqual([a.t,a.crs,a.geom],['EPSG:31983',['EPSG:5880','EPSG:29101'],[5900000,7700000]]);
  assert.ok(Math.hypot(a.w[0]-GRAUS[0],a.w[1]-GRAUS[1])*111320<0.01,a.w.join());
  assert.deepEqual(erros,[]);
});
