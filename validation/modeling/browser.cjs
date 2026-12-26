#!/usr/bin/env node
/* Percorre a janela Modelagem geológica em dist/GeoMine.html com uma campanha sintética:
   compósitos, variograma, modelo de blocos, restrições, krigagem, validação, recursos,
   relatório, planta, Visão 3D e gravação → reabertura.
     NODE_PATH=$(npm root -g) node validation/modeling/browser.cjs [desktop|ipad|retrato] [claro] [--fotos PASTA] */
'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium,devices}=require('playwright'),D=require('./campaign.cjs');
const args=process.argv.slice(2),light=args.includes('claro'),mode=args.find(a=>['desktop','ipad','retrato'].includes(a))||'desktop',photos=args.includes('--fotos')?args[args.indexOf('--fotos')+1]:null;
const page=path.resolve(__dirname,'../../dist/GeoMine.html');
/* word/document.xml de dentro do .docx, pelo diretório central do ZIP */
const documento=b=>{for(let i=b.readUInt32LE(b.lastIndexOf('PK\x05\x06','latin1')+16);b.readUInt32LE(i)===0x02014b50;){const n=b.readUInt16LE(i+28),nome=b.toString('utf8',i+46,i+46+n),o=b.readUInt32LE(i+42),d=o+30+b.readUInt16LE(o+26)+b.readUInt16LE(o+28),q=b.subarray(d,d+b.readUInt32LE(i+20));if(nome==='word/document.xml')return (b.readUInt16LE(i+10)?require('node:zlib').inflateRawSync(q):q).toString('utf8');i+=46+n+b.readUInt16LE(i+30)+b.readUInt16LE(i+32);}throw Error('sem word/document.xml');};
const device=n=>{const {defaultBrowserType,...d}=devices[n];return d;};
(async()=>{
const server=http.createServer((q,a)=>{if(q.url.split('?')[0]!=='/GeoMine.html'){a.writeHead(404);return a.end();}a.writeHead(200,{'content-type':'text/html; charset=utf-8'});fs.createReadStream(page).pipe(a);});await new Promise(r=>server.listen(0,r));
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const ctx=await browser.newContext(mode==='ipad'?device('iPad Pro 11 landscape'):mode==='retrato'?device('iPad Mini'):{viewport:{width:1366,height:900}}),p=await ctx.newPage(),errs=[];
p.on('pageerror',e=>errs.push(e.message));p.setDefaultTimeout(20000);
const tab=async t=>{await p.click('#gmModel [data-tab='+t+']');await p.waitForTimeout(150);},note=()=>p.textContent('#gmModelNote'),shot=async n=>{if(photos){fs.mkdirSync(photos,{recursive:true});await p.screenshot({path:path.join(photos,mode+'_'+n+'.png')});}};
try{
 await p.goto('http://localhost:'+server.address().port+'/GeoMine.html',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.GeoMineCommandCatalog?.editorGroups&&window.GeoMineModeling);await p.waitForTimeout(1000);
 assert.deepEqual(await p.evaluate(()=>[CATS.find(c=>c.id==='analises').nome,GeoMineCommandCatalog.audit().unmapped]),['MODELAGEM',[]]);
 const txt=k=>D.text(k);
 await p.evaluate(({light,c,s,a,l,X0,Y0})=>{
  if(light)document.body.classList.add('light');S.workCRS='EPSG:31983';const R=GeoMineBoreholeReader,pc=t=>R.parseCSV(t),C=pc(c),V=pc(s),A=pc(a),L=pc(l),n=v=>+String(v).replace(',','.');
  const by=(t)=>{const m={};t.rows.forEach(r=>(m[r[0]]=m[r[0]]||[]).push(r));return m;},v=by(V),as=by(A),li=by(L);
  const features=C.rows.map(r=>{const col=[n(r[1]),n(r[2]),n(r[3])],d=n(r[4]);return {geom:[[col[0],col[1]]],zg:[col[2]],props:{ID_FURO:r[0],PROF_M:d},boreholeTrace:R.desurvey(v[r[0]].map(q=>({md:n(q[1]),az:n(q[2]),dip:n(q[3])})),d,col),boreholeTables:[{name:'assay.csv',role:'assay',columns:A.columns,rows:as[r[0]],map:{id:'HOLEID',from:'FROM',to:'TO'}}],geologyLog:li[r[0]].map(q=>({DE_M:n(q[1]),ATE_M:n(q[2]),LITOLOGIA:q[3]}))};});
  const B=addLayer({name:'Sondagens',gtype:'point',crs:'EPSG:31983',features,fields:[{name:'ID_FURO',type:'C'}],color:'#478c77'});B._geology={kind:'sondagem',importedBoreholes:true};drawLayer(B);
  const nc=90,nr=80,cs=10,xll=X0-150,yll=Y0-200,z=new Float32Array(nc*nr);for(let i=0;i<nr;i++)for(let j=0;j<nc;j++){const x=xll+(j+.5)*cs,y=yll+(nr-i-.5)*cs;z[i*nc+j]=900+12*Math.sin((x-X0)/140)+8*Math.cos((y-Y0)/110)-(x-X0)*.03;}
  addProjectRaster({id:rid++,name:'MDT',d:{nc,nr,cs,csy:cs,xll,yll,z,nodata:NaN,crs:S.workCRS,native:true,resampled:1,srcDims:[nc,nr]},visible:true,overlay:null,dispFull:true,style:{mode:'hipso',opacity:1}});
  // sólido do minério
  const N=28,vv=[],ff=[],t=25*Math.PI/180;for(let i=0;i<=N;i++)for(let j=0;j<N;j++){const q=Math.PI*i/N,h=2*Math.PI*j/N,u=175*Math.sin(q)*Math.cos(h),b=135*Math.sin(q)*Math.sin(h),w=42*Math.cos(q);vv.push([X0+250+u*Math.cos(t)+w*Math.sin(t),Y0+200+b,820-u*Math.sin(t)+w*Math.cos(t)]);}
  for(let i=0;i<N;i++)for(let j=0;j<N;j++){const a=i*N+j,b=i*N+(j+1)%N;if(i)ff.push([a,b,a+N]);if(i<N-1)ff.push([b,b+N,a+N]);}
  GeoMineGeology.meshes.__test.commitParsed({meshes:[{name:'Minério',vertices:vv,faces:ff,topology:{closedSolid:true},source:{}}]},{crs:S.workCRS,unitsConfirmed:true,name:'Minério',color:'#c9772c'});
  refreshUI();fitLayer(B);
 },{light,c:txt('collar'),s:txt('survey'),a:txt('assay'),l:txt('lith'),X0:D.X0,Y0:D.Y0});
 await p.waitForTimeout(400);await p.evaluate(()=>GeoMineModeling.open());await p.click('#gmcRun');
 assert.match(await note(),/3\.216 compósitos de 36 furos · 77 valores não numéricos ignorados/);
 await tab('vario');await p.selectOption('#gsVar',{label:'AU'});await p.waitForTimeout(300);
 assert.equal(await p.evaluate(()=>GeoMineModeling.geostat.hasModel()),false,'palpite inicial não vale como variograma');
 await p.click('#gsAutoBtn');await p.waitForFunction(()=>GeoMineModeling.geostat.hasModel());await shot('variograma');
 await tab('blocks');for(const [k,v] of [['Dx','10'],['Dy','10'],['Dz','5']])await p.fill('#gmb'+k,v);await p.click('#gmbCreate');
 for(const [k,m,n] of [['Superfície · MDT','below','132.240'],['Sólido · Minério','in','8.224']]){await p.selectOption('#gmbSrc',{label:k});await p.selectOption('#gmbMode',m);await p.click('#gmbAdd');await p.waitForTimeout(300);assert.ok((await note()).startsWith(n+' de 148.614'));}
 await tab('est');await p.click('#kgUseModel');await p.click('#kgRun');await p.waitForFunction(()=>/estimados em/.test(document.querySelector('#kgMsg').textContent),null,{timeout:90000});
 assert.match(await p.textContent('#kgMsg'),/8\.224 de 8\.224 blocos estimados/);await shot('estimativa');
 await tab('cv');await p.click('#gsCVRun');await p.waitForFunction(()=>/Correlação/.test(document.querySelector('#gsCVStats').textContent),null,{timeout:60000});
 await tab('swath');await p.click('#gsSwRun');await p.waitForTimeout(300);
 await tab('res');await p.selectOption('#gmrUnit','g/t');await p.click('#gmrRun');await p.waitForTimeout(150);assert.match(await p.innerText('#gsView'),/Kg de metal/);await shot('recursos');
 // relatório: a cobertura é a digitada, o "≥" chega ao arquivo e nenhum número da tonelagem fica maior que a coluna
 await tab('report');await p.waitForTimeout(300);const previa=await p.innerText('#gsRepPreview');assert.match(previa,/Cobertura mínima\s+\d{1,3}(,\d+)? %/);assert.match(previa,/eficiência ≥/);
 const [pdf]=await Promise.all([p.waitForEvent('download'),p.click('#gsRepPdf')]);assert.match(pdf.suggestedFilename(),/\.pdf$/);assert.equal(fs.readFileSync(await pdf.path()).toString('latin1',0,5),'%PDF-');
 await p.click('.gsRepControls details summary');const [file]=await Promise.all([p.waitForEvent('download'),p.click('#gsRepGen')]);assert.match(file.suggestedFilename(),/\.docx$/);
 const xml=documento(fs.readFileSync(await file.path()));assert.match(xml,/Cobertura mínima<[^]*?>\d{1,3}(,\d+)? %</);assert.match(xml,/eficiência ≥/);
 for(const t of xml.match(/<w:tbl>[^]*?<\/w:tbl>/g)){assert.match(t,/<w:tblLayout w:type="fixed"\/>/);assert.equal([...t.matchAll(/<w:gridCol w:w="(\d+)"/g)].reduce((x,m)=>x+ +m[1],0),9000);}
 await tab('blocks');await p.click('#gmbMap');await p.waitForTimeout(800);await shot('planta');
 await p.evaluate(()=>GeoMineModeling.open('blocks'));await p.click('#gmb3D');await p.waitForTimeout(2500);await shot('3d');
 const names=await p.evaluate(()=>{const n=[];V3.scene.traverse(o=>{if(o.userData?.boreholes)n.push('furos');if(o.isMesh&&/Modelo de blocos/.test(o.name))n.push('blocos');});return [...new Set(n)].sort();});
 assert.deepEqual(names,['blocos','furos']);
 const [before,after]=await p.evaluate(async()=>{const sig=()=>{const s=GeoMineModeling.state(),v=s.blocks[0].vals.ok_au;let h=0,n=0;for(const x of v)if(Number.isFinite(x)){n++;h=(h*31+Math.round(x*1e4))|0;}return [n,h,s.composites[0].n,s.blocks[0].attrs.length,JSON.stringify(GeoMineModeling.geostat.snapshot().models)];};
  const a=sig();loadProject(JSON.parse(JSON.stringify(projectData())));await new Promise(r=>setTimeout(r,1200));return [a,sig()];});
 assert.deepEqual(after,before);assert.equal(before[0],8224);assert.deepEqual(errs,[]);
 console.log('Modelagem geológica: tudo certo ('+mode+(light?', claro':'')+').');
}catch(e){console.error(e.message);process.exitCode=1;await shot('erro');}
finally{await browser.close();server.close();}
})();
