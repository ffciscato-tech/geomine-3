/* Fusos UTM ao norte do Equador (24/12/2026): o .prj que o GeoMine grava e o que ele lê.
   Só formas sintéticas.
     node --test validation/fusos-do-norte.browser.test.cjs */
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
// o texto que o QGIS e o ArcGIS gravam no .prj (ESRI) e o do padrão OGC
const GEO={sirgas:['GCS_SIRGAS_2000','D_SIRGAS_2000','GRS_1980',6378137,298.257222101],sad:['GCS_South_American_1969','D_South_American_1969','GRS_1967_Truncated',6378160,298.25],wgs:['GCS_WGS_1984','D_WGS_1984','WGS_1984',6378137,298.257223563]};
const esri=(nome,g,mc,fn)=>`PROJCS["${nome}",GEOGCS["${g[0]}",DATUM["${g[1]}",SPHEROID["${g[2]}",${g[3]}.0,${g[4]}]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["False_Easting",500000.0],PARAMETER["False_Northing",${fn}],PARAMETER["Central_Meridian",${mc}.0],PARAMETER["Scale_Factor",0.9996],PARAMETER["Latitude_Of_Origin",0.0],UNIT["Meter",1.0]]`;
const ogc=(nome,mc,fn)=>`PROJCS["${nome}",GEOGCS["${nome.split(' / ')[0]}",DATUM["x",SPHEROID["GRS 1980",6378137,298.257222101]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["latitude_of_origin",0],PARAMETER["central_meridian",${mc}],PARAMETER["scale_factor",0.9996],PARAMETER["false_easting",500000],PARAMETER["false_northing",${fn}],UNIT["metre",1],AXIS["Easting",EAST],AXIS["Northing",NORTH]]`;

test('o .prj gravado nos fusos do norte diz o fuso certo e põe o ponto no mesmo lugar',async()=>{
  const r=await na(()=>{const o=[];
    for(let z=18;z<=22;z++)o.push(['SIRGAS 2000',z,31954+z],['SAD69',z,29150+z],['WGS 84',z,32600+z]);
    o.push(['SIRGAS 2000',11,31965],['SIRGAS 2000',17,31971],['SIRGAS 2000',23,6210],['SIRGAS 2000',24,6211]);
    return o.map(([nome,z,n])=>{const c='EPSG:'+n,w=prjText(c),p=[610000,250000],a=toWGS(c,...p),b=proj4(w,'EPSG:4326',p);
      return {c,ok:/^\w+\["([^"]+)"/.exec(w)[1]===`${nome} / UTM zone ${z}N`,lat:a[1],mc:Math.abs(a[0]-(z*6-183)),dif:Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]))*111320,volta:guessCRSfromPRJ(w),
        nome:crsConhecido(c)&&CRS_LABELS[c],lote:GeoMineBatchExport.prjText(c)===w||n>32000,qgis:qgsSrs(c).includes(`zone ${z}N`)};});});
  assert.equal(r.length,19);
  for(const q of r){assert.ok(q.ok,q.c+' com outro nome');assert.ok(q.lat>2.2&&q.lat<2.3&&q.mc<1.01,q.c+' fora do lugar');assert.ok(q.dif<0.01,q.c+' desloca '+q.dif+' m');
    assert.equal(q.volta,q.c);assert.match(q.nome,/UTM \d\dN$/);assert.ok(q.lote&&q.qgis,q.c);}
});

test('a leitura do .prj separa norte e sul, e o sul fica como estava',async()=>{
  const casos=[];
  for(let z=18;z<=22;z++){const mc=z*6-183;
    casos.push([esri(`SIRGAS_2000_UTM_Zone_${z}N`,GEO.sirgas,mc,'0.0'),31954+z],[ogc(`SIRGAS 2000 / UTM zone ${z}N`,mc,0),31954+z],
      [esri(`SAD_1969_UTM_Zone_${z}N`,GEO.sad,mc,'0.0'),29150+z],[ogc(`SAD69 / UTM zone ${z}N`,mc,0),29150+z],
      [esri(`WGS_1984_UTM_Zone_${z}N`,GEO.wgs,mc,'0.0'),32600+z],[ogc(`WGS 84 / UTM zone ${z}N`,mc,0),32600+z],
      // sem a letra do fuso, decide o "false northing"
      [ogc(`SIRGAS 2000 / UTM zone ${z}`,mc,0),31954+z],[ogc(`SIRGAS 2000 / UTM zone ${z}`,mc,10000000),31960+z]);}
  for(let z=18;z<=25;z++){const mc=z*6-183;
    casos.push([esri(`SIRGAS_2000_UTM_Zone_${z}S`,GEO.sirgas,mc,'10000000.0'),31960+z],[ogc(`SIRGAS 2000 / UTM zone ${z}S`,mc,10000000),31960+z],
      [ogc(`SAD69 / UTM zone ${z}S`,mc,10000000),29170+z],[ogc(`WGS 84 / UTM zone ${z}S`,mc,10000000),32700+z],[ogc(`Corrego Alegre 1970-72 / UTM zone ${z}S`,mc,10000000),22500+z]);}
  // nem a letra nem o "false northing": sul, como sempre foi
  casos.push(['PROJCS["SIRGAS 2000 / UTM zone 23"]',31983],['PROJCS["SAD69 / UTM zone 23"]',29193],['GEOGCS["SIRGAS 2000"]',4674]);
  // o que o GeoMine gravava até 24/12/2026 para 18N a 22N
  for(let z=18;z<=22;z++)casos.push([ogc(`SIRGAS 2000 / UTM zone ${z-6}S`,z*6-183,10000000),31954+z]);
  const lidos=await na(l=>l.map(guessCRSfromPRJ),casos.map(c=>c[0]));
  casos.forEach((c,i)=>assert.equal(lidos[i],'EPSG:'+c[1],c[0].slice(0,60)));
});

test('shapefile exportado no fuso do norte volta ao mesmo lugar, com o nome do fuso nas listas',async()=>{
  for(const [crs,rotulo] of [['EPSG:31974','SIRGAS 2000 / UTM 20N'],['EPSG:31976','SIRGAS 2000 / UTM 22N'],['EPSG:32620','WGS84 / UTM 20N'],['EPSG:29170','SAD69 / UTM 20N'],['EPSG:6210','SIRGAS 2000 / UTM 23N']]){
    const {b64,antes,zona}=await na(async crs=>{
      S.workCRS=crs;const L=lin('volta');L.features[0].geom=[[610000,250000],[611000,251000]];let blob=null;const d0=window.download;window.download=async b=>{blob=b;};
      try{await exportLayer(L,crs);}finally{window.download=d0;}
      const antes=toWGS(L.crs,610000,250000);deleteVectorLayer(L,{semPergunta:true});S.undo.length=0;S.workCRS='EPSG:31983';
      const buf=await blob.arrayBuffer(),z=await JSZip.loadAsync(buf),prj=await z.file(/\.prj$/i)[0].async('string');
      const u=new Uint8Array(buf);let s='';for(const x of u)s+=String.fromCharCode(x);return {b64:btoa(s),antes,zona:/zone (\d+\w)/.exec(prj)[1]};
    },crs);
    assert.ok(rotulo.endsWith(zona),crs+' gravado como '+zona);
    const n=await na(()=>S.layers.length);
    await page.setInputFiles('#fileIn',{name:'volta.zip',mimeType:'application/zip',buffer:Buffer.from(b64,'base64')});
    await page.waitForFunction(n=>S.layers.length>n,n,{timeout:30000});await page.waitForTimeout(300);
    const r=await na(()=>{const L=S.layers.find(l=>/volta/.test(l.name)),g=L.features[0].geom,p=Array.isArray(g[0][0])?g[0][0]:g[0],w=toWGS(L.crs,p[0],p[1]),sel=document.createElement('select');fillCRSSelect(sel,L.crs);
      const o={crs:L.crs,w,lista:sel.selectedOptions[0]?.textContent||''};deleteVectorLayer(L,{semPergunta:true});return o;});
    assert.equal(r.crs,crs);assert.ok(r.lista.startsWith(rotulo),r.lista);
    assert.ok(Math.hypot(r.w[0]-antes[0],r.w[1]-antes[1])*111320<0.05,crs);assert.ok(r.w[1]>2.2&&r.w[1]<2.3);
  }
  assert.deepEqual(erros,[]);
});
