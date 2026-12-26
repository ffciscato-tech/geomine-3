#!/usr/bin/env node
/* MODELAGEM › Modelo implícito no navegador (25/12/2026): achar pelo ícone e pelo nome, campos em branco (direção
   sugerida), cálculo no Worker e sem ele, prévia em 3D, prova dos furos escondidos, cancelar, gravar, uso do sólido na
   seção, no modelo de blocos e na Cava, salvar e reabrir, e o comando por código. Furos e terreno inventados.
     NODE_PATH=$(npm root -g) node validation/implicit-body.browser.cjs [desktop|ipad|retrato] [claro] [--fotos PASTA] */
'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium,devices}=require('playwright'),D=require('./modeling/campaign.cjs'),B=require('./cava-slice.browser.cjs');
const args=process.argv.slice(2),light=args.includes('claro'),modo=args.find(a=>['desktop','ipad','retrato'].includes(a))||'desktop',toque=modo!=='desktop',photos=args.includes('--fotos')?args[args.indexOf('--fotos')+1]:null,page=path.resolve(__dirname,'../dist/GeoMine.html');
const near=(a,b,t,m)=>assert.ok(Math.abs(a-b)<=t,m+': '+a+' ≠ '+b),REAL=4/3*Math.PI*170*130*38;
(async()=>{
const server=http.createServer((q,a)=>{if(q.url.split('?')[0]!=='/GeoMine.html'){a.writeHead(404);return a.end();}a.writeHead(200,{'content-type':'text/html; charset=utf-8'});fs.createReadStream(page).pipe(a);});await new Promise(r=>server.listen(0,r));
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),dev=n=>{const {defaultBrowserType,...d}=devices[n];return d;};
const p=await (await browser.newContext(modo==='ipad'?dev('iPad Pro 11 landscape'):modo==='retrato'?dev('iPad Mini'):{viewport:{width:1366,height:900},deviceScaleFactor:photos?2:1})).newPage(),errs=[];
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(/Corpo por litologia:|Modelagem:|Too many active WebGL/.test(m.text()))errs.push(m.text());});p.on('dialog',d=>d.accept().catch(()=>{}));p.setDefaultTimeout(12000);
const shot=async n=>{if(photos){fs.mkdirSync(photos,{recursive:true});await p.screenshot({path:path.join(photos,'corpo_'+modo+(light?'_claro_':'_escuro_')+n+'.png')});}},rest=t=>p.waitForTimeout(t),toca=s=>toque?p.tap(s):p.click(s),log=[];
const nota=()=>p.textContent('#gmModelNote'),pronto=()=>p.waitForFunction(()=>document.getElementById('gmlProg').hidden&&!document.getElementById('gmlGerar').disabled,null,{timeout:90000}),res=()=>p.evaluate(()=>GeoMineModeling.corpo.resultado()),marca=n=>p.evaluate(n=>{for(const e of document.querySelectorAll('.gmlLito'))if(e.checked!==(n.includes(e.value)))e.click();},n);
const conta=()=>p.evaluate(()=>[S.layers.length,(S.geology?.meshes||[]).length]);
try{
 await p.goto('http://localhost:'+server.address().port+'/GeoMine.html',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.GeoMineCommandCatalog?.editorGroups&&window.GeoMineModeling);await rest(700);
 // sem furos, a janela explica o que falta
 await p.evaluate(()=>GeoMineModeling.open('body'));assert.match(await p.innerText('#gsCtl'),/ainda não tem furos com litologia/);await p.evaluate(()=>GeoMineModeling.close());
 await p.evaluate(B.scene,{...B.data(),light});await p.evaluate(()=>{S.projectId=S.projectId||'gm_teste';const m=S.geology.meshes.find(m=>m.name==='Minério');for(const l of S.layers.filter(l=>l._geology?.meshId===m.id))S.layers.splice(S.layers.indexOf(l),1);S.geology.meshes.splice(S.geology.meshes.indexOf(m),1);refreshUI();});await rest(400);const antes=await conta();
 assert.deepEqual(await p.evaluate(()=>GeoMineCommandCatalog.audit().unmapped),[]);
 // ícone na aba MODELAGEM, no grupo do modelo geológico, do tamanho dos outros
 await p.evaluate(()=>[...document.querySelectorAll('body *')].find(b=>!b.children.length&&b.textContent.trim()==='MODELAGEM'&&b.getBoundingClientRect().width)?.click());await rest(400);
 const ic=await p.evaluate(()=>{const L=[...document.querySelectorAll('#ribbon .rbtn')],t=b=>b.textContent.replace(/\u00ad/g,'').replace(/\s+/g,' ').trim(),b=L.find(b=>/^Modelo ?implícito/.test(t(b))),v=L.find(b=>/^Seção ?Geológica/.test(t(b))),m=L.find(b=>/^Modelo de ?blocos/.test(t(b)));if(!b)return null;b.setAttribute('data-corpo','1');const q=e=>{const r=(e.querySelector('svg,img')||e).getBoundingClientRect();return [Math.round(r.width),Math.round(r.height)];};return {b:q(b),v:q(m),ordem:[L.indexOf(b)-L.indexOf(v),L.indexOf(m)-L.indexOf(b)]};});
 if(modo!=='retrato'||ic){assert.ok(ic,'ícone na faixa');assert.deepEqual(ic.b,ic.v,'ícone no tamanho dos outros');assert.deepEqual(ic.ordem,[1,1],'entre a Seção Geológica e o Modelo de blocos');}
 await shot('1_faixa');
 for(const t of ['modelo implicito','corpo por litologia','leapfrog','modelagem implicita','corpo de minerio']){if(!await p.isVisible('#a3CommandSearch'))break;await p.fill('#a3CommandSearch',t);await rest(80);assert.match(await p.innerText('#a3SearchResults'),/Modelo implícito/,t);}
 if(await p.isVisible('#a3CommandSearch'))await p.press('#a3CommandSearch','Escape');
 if(ic)await toca('[data-corpo]');else await p.evaluate(()=>GeoMineModeling.open('body'));await p.waitForSelector('#gmlGerar');
 // nada marcado, número fora da faixa
 await toca('#gmlGerar');await rest(150);assert.match(await nota(),/Marque a litologia/);await marca(['Minério']);await p.fill('#gmlMe','120');await toca('#gmlGerar');await rest(150);assert.match(await nota(),/Mergulho: informe um número entre 0 e 90/);await p.fill('#gmlMe','');
 assert.equal(await p.evaluate(()=>[...document.querySelectorAll('.gmlLito')].length),3);assert.equal(await p.evaluate(()=>S.rasters.find(r=>r.name==='MDT').id+''),await p.inputValue('#gmlTerreno'),'terreno que cobre os furos já vem escolhido');await shot('2_painel');
 // em branco, o GeoMine acha a direção (o corpo mergulha 25° para leste)
 let t=Date.now();await toca('#gmlGerar');await p.waitForSelector('#gmlGravar',{timeout:60000});log.push('corpo em '+((Date.now()-t)/1000).toFixed(1)+' s');await pronto();let r=await res();log.push('prova em '+((Date.now()-t)/1000).toFixed(1)+' s');
 log.push((r.volume/1e6).toFixed(2)+' de '+(REAL/1e6).toFixed(2)+' Mm³ · '+r.azimute+'/'+r.mergulho+' '+r.alcance.join('×')+' · escondidos '+r.furosEscondidos.dentro.toFixed(0)+'/'+r.furosEscondidos.fora.toFixed(0));near(r.volume/REAL,1,.15,'volume contra o real');assert.equal(r.corpos,1);near(r.mergulho,25,8,'mergulho');assert.ok(r.dentroCerto>97&&r.foraCerto>98,JSON.stringify(r));assert.ok(r.furosEscondidos.media>80);
 assert.deepEqual([await p.inputValue('#gmlAz'),await p.inputValue('#gmlMe'),await p.inputValue('#gmlR1')],[r.azimute,r.mergulho,r.alcance[0]].map(String));assert.match(await p.textContent('#gmlDir'),/Direção .* Sugerida pelos furos/);assert.match(await p.innerText('#gmlResumo'),/previsão boa/);assert.deepEqual(await conta(),antes,'gerar não grava nada');await rest(400);await shot('3_resultado');
 // prévia: tem desenho, gira com o arrasto e a janela não transborda
 const cor=()=>p.evaluate(()=>new Promise(ok=>{const c=document.querySelector('#gmlTela canvas'),d=document.createElement('canvas');d.width=60;d.height=40;requestAnimationFrame(()=>{const b=c.getBoundingClientRect();ok([b.width,b.height,c.width]);});}));const c0=await cor();assert.ok(c0[0]>250&&c0[1]>250&&c0[2]>0,'prévia '+c0);
 const foto=async()=>(await p.locator('#gmlTela').screenshot()).toString('base64'),f0=await foto(),bx=await p.locator('#gmlTela').boundingBox();await p.mouse.move(bx.x+bx.width/2,bx.y+bx.height/2);await p.mouse.down();await p.mouse.move(bx.x+bx.width/2+120,bx.y+bx.height/2+30,{steps:5});await p.mouse.up();await rest(250);assert.notEqual(await foto(),f0,'a prévia gira');
 const cabe=await p.evaluate(()=>['gsCtl','gsView','gmModel'].map(i=>{const e=document.getElementById(i);return e.scrollWidth-e.clientWidth;}));assert.ok(cabe.every(v=>v<=1),'largura '+cabe);
 // gravar: sólido fechado, com os parâmetros, uma vez só
 await toca('#gmlGravar');await rest(500);let m=await p.evaluate(()=>{const m=S.geology.meshes.at(-1),A=GeoMineMeshSections.analyze(m);return {n:m.name,f:m.faces.length,fechado:A.closedSolid,torto:A.inconsistentWindingEdges,src:m.source,crs:m.crs,cam:S.layers.filter(l=>/Corpo · Minério/.test(l.name)).map(l=>[l.name,l.src?.name])};});
 assert.equal(m.n,'Corpo · Minério');assert.equal(m.fechado,true);assert.equal(m.torto,0);assert.equal(m.crs,'EPSG:31983');assert.equal(m.src.format,'implicit-body');assert.deepEqual(m.src.litologias,['Minério']);assert.deepEqual(m.src.alcance,r.alcance);assert.equal(m.src.terreno,'MDT');assert.equal(m.cam.length,2);assert.equal(m.cam[0][1],'Modelo implícito a partir dos furos');assert.equal(await p.isDisabled('#gmlGravar'),true);assert.match(await nota(),/gravado/);await shot('4_gravado');
 // direção digitada, sem Worker: mesma conta em fatias; nome repetido ganha número
 await p.evaluate(()=>{window.__W=window.Worker;window.Worker=function(){throw new Error('sem Worker');};});for(const [i,v] of [['gmlAz','0'],['gmlMe','25'],['gmlR1','120'],['gmlR2','120'],['gmlR3','40']])await p.fill('#'+i,v);assert.match(await p.textContent('#gmlDir'),/^Direção N–S, mergulha 25° para E\.$/);
 await p.evaluate(()=>document.getElementById('gmlResumo').remove());await toca('#gmlGerar');await p.waitForSelector('#gmlGravar',{timeout:60000});await pronto();r=await res();near(r.volume/REAL,1,.15,'volume sem Worker');assert.deepEqual(r.alcance,[120,120,40]);assert.equal(r.azimute,0);await toca('#gmlGravar');await rest(300);assert.equal(await p.evaluate(()=>S.geology.meshes.at(-1).name),'Corpo · Minério (2)');await p.evaluate(()=>{window.Worker=window.__W;});
 // cancelar não deixa nada pela metade
 const n1=await conta();await p.evaluate(()=>{document.querySelector('#gsCtl details').open=true;});await p.fill('#gmlRes','3');await toca('#gmlGerar');await p.waitForFunction(()=>!document.getElementById('gmlProg').hidden);await rest(120);await toca('#gmlCancelar');await pronto();assert.match(await nota(),/cancelado/i);assert.deepEqual(await conta(),n1);await p.fill('#gmlRes','0,2');await toca('#gmlGerar');await pronto();assert.match(await nota(),/milhões de pontos/);await p.fill('#gmlRes','');
 // outra litologia apaga a direção que era sugestão, não a digitada
 await marca(['Encaixante']);assert.equal(await p.inputValue('#gmlMe'),'25');await marca(['Minério']);await toca('#gmlSugerir');await rest(100);await pronto();assert.match(await nota(),/Alcance sugerido/);await marca(['Minério','Solo']);assert.equal(await p.inputValue('#gmlMe'),'');await marca(['Minério']);
 // muitas prévias seguidas não esgotam o WebGL
 for(let i=0;i<20;i++)await p.evaluate(i=>GeoMineModeling.show(i%2?'blocks':'body'),i);await p.evaluate(()=>GeoMineModeling.show('body'));await rest(300);
 // o sólido serve ao modelo de blocos (contas à parte: blocos dentro × volume) e à Cava
 const usa=await p.evaluate(()=>{const m=S.geology.meshes.find(m=>m.name==='Corpo · Minério'),b=GeoMineModeling.state().blocks[0],w=GeoMineGeology.meshes.getWorkMesh(m.id),d=GeoMineImplicitBodyCore.dentroDe(w);let n=0;for(let k=0;k<b.nz;k++)for(let j=0;j<b.ny;j++)for(let i=0;i<b.nx;i++)if(d([b.ox+(i+.5)*b.dx,b.oy+(j+.5)*b.dy,b.oz+(k+.5)*b.dz]))n++;GeoMineModeling.show('blocks');return {v:n*b.dx*b.dy*b.dz,vol:GeoMineMeshSections.analyze(w).volume??null,lista:[...document.querySelectorAll('#gsCtl option,#gsCtl label')].some(e=>/Corpo · Minério/.test(e.textContent))};});
 assert.ok(usa.lista,'aparece no modelo de blocos');near(usa.v/m.src.volume,1,.08,'blocos dentro do sólido');await p.evaluate(()=>GeoMineModeling.close());
 await p.evaluate(()=>{document.querySelector('[data-view="cava2"]').click();CCMGISCava2.openMiningMode();});await rest(2500);await p.evaluate(B.drawPit,{X0:D.X0,Y0:D.Y0});await rest(1500);const cava=await p.evaluate(()=>typeof GeoMineCavaSlice==='object'?Object.keys(GeoMineCavaSlice):null);log.push('Cava: '+(cava||'sem API'));await shot('5_cava');
 // por código, com parâmetro errado e litologia que não existe
 await p.evaluate(()=>switchView('map'));assert.match(await p.evaluate(()=>GeoMineModeling.corpo.calcular({litologia:'X'}).catch(e=>e.message)),/Parâmetro desconhecido: litologia/);assert.match(await p.evaluate(()=>GeoMineModeling.corpo.calcular({litologias:['X']}).catch(e=>e.message)),/não encontrada nos furos: X\. Há: .*Minério/);
 const cod=await p.evaluate(()=>GeoMineModeling.corpo.calcular({litologias:['Minério'],azimute:0,mergulho:25,alcance:[100,100,30],terreno:'',nome:'Corpo de teste'}));near(cod.volume/REAL,1,.15,'por código');assert.equal(await p.evaluate(()=>GeoMineModeling.corpo.gravar().nome),'Corpo de teste');
 // salvar e reabrir: sólidos e parâmetros voltam iguais
 const [a,b]=await p.evaluate(async()=>{const sig=()=>JSON.stringify([S.geology.meshes.map(m=>[m.name,m.faces.length,m.source,m.topology?.closedSolid]),GeoMineModeling.state().body]);const a=sig();loadProject(JSON.parse(JSON.stringify(projectData())));await new Promise(r=>setTimeout(r,1500));return [a,sig()];});assert.equal(b,a,'reabertura');
 await p.evaluate(()=>GeoMineModeling.open('body'));assert.equal(await p.inputValue('#gmlMe'),'25');assert.equal(await p.inputValue('#gmlNome'),'Corpo de teste');assert.equal(await p.isChecked('.gmlLito[value="Minério"]'),true);assert.equal(await res(),null,'o resultado não é do projeto reaberto');await p.evaluate(()=>GeoMineModeling.close());
 // 3D do projeto
 await p.evaluate(()=>{switchView('v3d');mina3DAuto?.(true);});await rest(3000);await shot('6_3d');
 assert.deepEqual(errs,[]);console.log('Modelo implícito: tudo certo ('+modo+(light?', claro':'')+') · '+log.join(' · '));
}catch(e){console.error('FALHOU ('+modo+(light?', claro':'')+')',e.message,errs,log);process.exitCode=1;await shot('erro');}
finally{await browser.close();server.close();}
})();
