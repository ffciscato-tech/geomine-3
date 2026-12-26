#!/usr/bin/env node
/* MODELAGEM › Corpo por litologia, revisão de 26/12/2026: cada defeito achado na tela, com o caminho que o mostrava.
   Furos e terreno inventados.
     NODE_PATH=$(npm root -g) node validation/implicit-body-review.browser.cjs [ipad] [claro] */
'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium,devices}=require('playwright'),B=require('./cava-slice.browser.cjs'),D=require('./modeling/campaign.cjs');
const ipad=process.argv.includes('ipad'),light=process.argv.includes('claro'),page=path.resolve(__dirname,'../dist/GeoMine.html');
(async()=>{
const server=http.createServer((q,a)=>{if(q.url.split('?')[0]!=='/GeoMine.html'){a.writeHead(404);return a.end();}a.writeHead(200,{'content-type':'text/html; charset=utf-8'});fs.createReadStream(page).pipe(a);});await new Promise(r=>server.listen(0,r));
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),{defaultBrowserType,...dev}=devices['iPad Pro 11 landscape'];
const p=await (await browser.newContext(ipad?dev:{viewport:{width:1366,height:900}})).newPage(),errs=[],feito=[],T0=Date.now();
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(/Corpo por litologia:|Too many active WebGL/.test(m.text()))errs.push(m.text());});p.on('dialog',d=>d.accept().catch(()=>{}));p.setDefaultTimeout(12000);
const toca=s=>ipad?p.tap(s):p.click(s),rest=t=>p.waitForTimeout(t),nota=()=>p.textContent('#gmModelNote'),val=i=>p.inputValue('#gml'+i),dir=()=>p.textContent('#gmlDir'),diz=m=>feito.push(m);
const lito=n=>p.evaluate(n=>{for(const e of document.querySelectorAll('.gmlLito'))if(e.checked!==n.includes(e.value))e.click();},n),poe=async m=>{await p.evaluate(()=>{document.querySelector('#gsCtl details').open=true;});for(const [k,v] of Object.entries(m))await p.fill('#gml'+k,String(v));};
const linha=n=>p.evaluate(n=>[...document.querySelectorAll('#gmlResumo tr')].find(t=>t.cells[0].textContent===n)?.cells[1].innerText.replace(/\s+/g,' ')??null,n),parado=()=>p.waitForFunction(()=>document.getElementById('gmlProg').hidden,null,{timeout:60000});
// gera e espera só o corpo; a prova segue atrás
const gera=async()=>{await p.evaluate(()=>{window.__ant=document.getElementById('gmlResumo');});await toca('#gmlGerar');await p.waitForFunction(()=>{const e=document.getElementById('gmlResumo');return e&&e!==window.__ant;},null,{timeout:40000});},cancela=async()=>{await p.evaluate(()=>{if(!document.getElementById('gmlProg').hidden)document.getElementById('gmlCancelar').click();});await parado();};   // com poucos furos a prova pode acabar antes do toque
const N25={Az:0,Me:25,Gi:0,R1:120,R2:120,R3:40},corpos=()=>p.evaluate(()=>S.geology.meshes.map(m=>m.name));
try{
 await p.goto('http://localhost:'+server.address().port+'/GeoMine.html',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.GeoMineCommandCatalog?.editorGroups&&window.GeoMineModeling);await rest(500);
 await p.evaluate(B.scene,{...B.data(),light});await p.evaluate(()=>{S.projectId=S.projectId||'gm_teste';const m=S.geology.meshes.find(m=>m.name==='Minério');for(const l of S.layers.filter(l=>l._geology?.meshId===m.id))S.layers.splice(S.layers.indexOf(l),1);S.geology.meshes.length=0;refreshUI();});
 await p.evaluate(()=>GeoMineModeling.open('body'));await p.waitForSelector('#gmlGerar');await lito(['Minério']);

 // azimute sem mergulho (e giro sem direção) não pode ser trocado em silêncio pela direção dos furos
 for(const [m,q] of [[{Az:45},/azimute e o mergulho juntos/],[{Az:'',Me:60},/azimute e o mergulho juntos/],[{Az:'',Me:'',Gi:30},/giro do eixo maior só vale/]]){await poe(m);await toca('#gmlGerar');await rest(120);assert.match(await nota(),q);assert.equal(await val(Object.keys(m).at(-1)),String(Object.values(m).at(-1)),'conserva o digitado');}
 await poe({Gi:0,Res:'0,05'});await toca('#gmlGerar');await rest(120);assert.match(await nota(),/entre 0,1 e 1\.000/);await poe({Res:''});diz('campos');

 // direção digitada com alcance em branco: a direção fica e o alcance é o dela
 await poe({Az:0,Me:25});await gera();assert.deepEqual([await val('Az'),await val('Me')],['0','25']);assert.ok(+await val('R3')<+await val('R1')/2,'alcance da direção digitada '+await val('R1')+'×'+await val('R3'));assert.doesNotMatch(await dir(),/Sugerida/);diz('direção digitada '+await val('R1')+'×'+await val('R3'));

 // gravar sem esperar a prova, com o nome escrito depois de gerar; a nota da prova entra no sólido quando ela termina
 await poe(N25);await gera();assert.equal(await p.isVisible('#gmlCancelar'),true,'a prova ainda roda');assert.equal(await p.isDisabled('#gmlGravar'),false,'gravar não espera a prova');await poe({Nome:'Lente norte'});assert.equal(await p.textContent('#gmlResumo header b'),'Lente norte');await toca('#gmlGravar');await rest(150);assert.deepEqual(await corpos(),['Lente norte']);await parado();
 const q=await p.evaluate(()=>S.geology.meshes[0].source.furosEscondidos);assert.ok(q&&q.litologia>50&&q.outros>90,JSON.stringify(q));assert.match(await linha('Furos escondidos'),/acerta \d+ % dos metros da litologia/);assert.match(await linha('Terreno'),/^MDT$/);diz('gravar durante a prova '+q.litologia+'/'+q.outros);

 // cancelar a prova: a linha diz isso e o corpo continua lá; gerar de novo durante a prova começa outro
 await gera();await toca('#gmlCancelar');await rest(200);assert.match(await linha('Furos escondidos'),/prova cancelada/);assert.equal(await p.isDisabled('#gmlGravar'),false);await gera();await poe({R3:36});await gera();await parado();assert.match(await linha('Direção e alcance'),/120 × 120 × 36/);assert.match(await linha('Furos escondidos'),/acerta/);diz('cancelar a prova');
 // cancelar logo depois de Gerar vale na hora
 await p.evaluate(()=>{document.getElementById('gmlGerar').click();document.getElementById('gmlCancelar').click();});await parado();assert.match(await nota(),/Cálculo cancelado/);

 // --- segunda conferência de 26/12/2026 ---
 // um pedido recusado (só o azimute) não derruba a prova que está rodando, nem a nota do sólido já gravado
 await poe({Az:'',Me:'',Gi:0,R1:'',R2:'',R3:'',Nome:'Lente B'});await gera();await toca('#gmlGravar');const mergulho=await val('Me');await poe({Me:''});await toca('#gmlGerar');await rest(150);assert.match(await nota(),/azimute e o mergulho juntos/);assert.equal(await p.isVisible('#gmlCancelar'),true,'a prova continua');await parado();assert.ok(+mergulho>0);assert.match(await linha('Furos escondidos'),/acerta/);assert.ok(await p.evaluate(()=>S.geology.meshes.find(m=>m.name==='Lente B').source.furosEscondidos));diz('recusa não cancela a prova');
 // nome escrito para o próximo corpo, de outra litologia, não renomeia o que está na tela; a linha Litologia diz do que ele é
 await poe({...N25,Nome:''});await gera();await cancela();await lito(['Encaixante']);await poe({Nome:'Encaixante norte'});assert.equal(await p.textContent('#gmlResumo header b'),'Corpo · Minério');assert.equal(await linha('Litologia'),'Minério');await lito(['Minério']);await poe({Nome:'Lente A'});assert.equal(await p.textContent('#gmlResumo header b'),'Lente A');diz('nome do próximo corpo');
 // durante a procura, direção e alcance ficam travados (seriam trocados pela sugestão) e o nome não
 await poe({Az:'',Me:'',R1:'',R2:'',R3:'',Nome:''});await p.evaluate(()=>{window.__ant=document.getElementById('gmlResumo');});await toca('#gmlGerar');await rest(60);const presos=await p.evaluate(()=>['gmlAz','gmlMe','gmlR1','gmlR3','gmlTerreno','gmlRes','gmlNome'].map(i=>document.getElementById(i).disabled));assert.deepEqual(presos,[true,true,true,true,true,true,false]);await p.fill('#gmlNome','Durante a conta');await p.waitForFunction(()=>document.getElementById('gmlResumo')!==window.__ant,null,{timeout:40000});assert.equal(await p.textContent('#gmlResumo header b'),'Durante a conta');assert.equal(await p.isDisabled('#gmlAz'),false,'durante a prova os campos voltam');await cancela();
 // apagar um só alcance sugerido e gerar não transforma os outros em digitados
 await poe({R2:''});await gera();await cancela();await lito(['Encaixante']);assert.deepEqual([await val('Az'),await val('R1'),await val('R2'),await val('R3')],['','','','']);await lito(['Minério']);diz('campos durante a conta');

 // o que se digita fica ao trocar de aba e ao fechar a janela
 await poe({Az:33,Me:44,R1:111,R2:99,R3:22,Nome:'Digitado'});await p.evaluate(()=>{GeoMineModeling.show('blocks');GeoMineModeling.show('body');});assert.deepEqual([await val('Az'),await val('R1'),await val('Nome')],['33','111','Digitado']);await p.evaluate(()=>{GeoMineModeling.close();GeoMineModeling.open('body');});assert.deepEqual([await val('Me'),await val('R3'),await val('Nome')],['44','22','Digitado']);diz('digitado fica');

 // prévia: toque duplo na aba não deixa o quadro vazio; janela fechada não segura WebGL
 const tela=()=>p.evaluate(()=>!!document.querySelector('#gmlTela canvas'));for(let i=0;i<4;i++){await p.evaluate(()=>{const b=document.querySelector('#gmModel [data-tab=body]');b.click();setTimeout(()=>b.click(),20);});await rest(450);assert.equal(await tela(),true,'prévia depois do toque duplo '+i);}
 await poe({...N25,Nome:''});await p.evaluate(()=>{document.getElementById('gmlGerar').click();GeoMineModeling.close();});await rest(4500);assert.equal(await tela(),false,'janela fechada não monta a prévia');await p.evaluate(()=>GeoMineModeling.open('body'));await rest(400);assert.equal(await tela(),true,'reaberta, a prévia volta');await cancela();diz('prévia');

 // outra litologia: sai só o que veio dos furos
 await poe({Az:'',Me:'',R1:'',R2:'',R3:30});await gera();await cancela();const s=[await val('Az'),await val('Me'),await val('R1')];assert.ok(s.every(Boolean),'sugeriu '+s);assert.match(await dir(),/Sugerida pelos furos\.$/,'com um alcance digitado o acerto da sugestão não é o deste corpo');await lito(['Encaixante']);assert.deepEqual([await val('Az'),await val('Me'),await val('R1'),await val('R3')],['','','','30']);await lito(['Minério']);diz('troca de litologia');

 // terreno apagado: avisa e escolhe outro, em vez de liberar o corpo para subir
 await poe(N25);await gera();await cancela();const V=await p.evaluate(()=>GeoMineModeling.corpo.resultado().volume);await p.evaluate(()=>{const r=S.rasters.find(r=>r.name==='MDT');S.rasters.push({...r,id:9901,name:'MDT novo'});S.rasters.splice(S.rasters.indexOf(r),1);GeoMineModeling.show('body');});await rest(200);
 assert.equal(await val('Terreno'),'9901');assert.match(await nota(),/não está mais no projeto.*MDT novo/);await gera();await cancela();assert.ok(Math.abs(await p.evaluate(()=>GeoMineModeling.corpo.resultado().volume)/V-1)<1e-6,'mesmo volume sob o terreno novo');assert.match(await linha('Terreno'),/^MDT novo$/);await p.selectOption('#gmlTerreno','');await gera();await cancela();assert.match(await linha('Terreno'),/sem limite/);await p.selectOption('#gmlTerreno','9901');diz('terreno apagado');
 // terreno que cobre só parte da área
 await p.evaluate(()=>{const f=window.sampleZbil,L=S.layers.find(l=>l.features?.some(f=>f.geologyLog?.length)),h=GeoMineModeling.holesOf([L]),x=h.map(h=>h.trace[0].x).sort((a,b)=>a-b),m=x[x.length>>1];window.__f=f;window.sampleZbil=(d,X,Y)=>X>m?NaN:f(d,X,Y);});await gera();await cancela();const parte=await p.evaluate(()=>{const r=GeoMineModeling.corpo.resultado();return [r.volume,r.semTerreno];});assert.match(await linha('Terreno'),/não cobre \d+ % do corpo/);assert.ok(Math.abs(parte[0]/V-1)<.06,'volume com terreno parcial '+parte[0]/V);await p.evaluate(()=>{window.sampleZbil=window.__f;});diz('terreno parcial');

 // a mesma campanha importada de novo: conta uma vez e avisa
 await p.evaluate(()=>{const L=S.layers.find(l=>l.features?.some(f=>f.geologyLog?.length));S.layers.push({...L,id:98765,name:'Sondagens (2)',llayer:null,features:JSON.parse(JSON.stringify(L.features))});GeoMineModeling.show('body');});assert.equal(await p.inputValue('#gmlFonte'),'*');await poe(N25);await gera();await cancela();const dup=await p.evaluate(()=>GeoMineModeling.corpo.resultado());assert.ok(Math.abs(dup.volume/V-1)<1e-6);assert.match(await linha('Furos usados'),/^36, .*36 repetidos em outra camada/);await p.evaluate(()=>{S.layers.splice(S.layers.findIndex(l=>l.id===98765),1);GeoMineModeling.show('body');});diz('furos repetidos');

 // projeto em graus: recusa antes de calcular
 await p.evaluate(()=>{window.__crs=S.workCRS;S.workCRS='EPSG:4674';});await toca('#gmlGerar');await rest(200);assert.match(await nota(),/não é em metros/);await toca('#gmlSugerir');await rest(200);assert.match(await nota(),/não é em metros/);await p.evaluate(()=>{S.workCRS=window.__crs;});diz('graus');

 // por código: pedido recusado não mexe nos parâmetros guardados; sólido apagado é gravado de novo
 const g=()=>p.evaluate(()=>JSON.stringify(GeoMineModeling.state().body)),g0=await g();for(const [o,m] of [[{litologias:['Xisto']},/não encontrada/],[{litologias:['Minério'],alcance:100},/três números/],[{litologias:['Minério'],terreno:'777'},/Terreno não encontrado/],[{litologias:'Minério'},/lista de nomes/],[{litologias:['Minério'],azimute:45},/azimute e o mergulho juntos/],[{},/Marque a litologia/],[{litologias:['Minério'],azimute:1,mergulho:120},/entre 0 e 90/]])assert.match(await p.evaluate(o=>GeoMineModeling.corpo.calcular(o).then(()=>'aceitou',e=>e.message),o),m);assert.equal(await g(),g0);
 const [a,b,n]=await p.evaluate(()=>{const c=GeoMineModeling.corpo,a=c.gravar().id;for(const l of S.layers.filter(l=>l._geology?.meshId===a))S.layers.splice(S.layers.indexOf(l),1);S.geology.meshes=S.geology.meshes.filter(m=>m.id!==a);const r=c.resultado().gravado,b=c.gravar().id;return [a,b,r];});assert.notEqual(a,b);assert.equal(n,null);diz('por código');

 // "Corpo · Solo" não vira o corpo de minério da Cava só por causa do prefixo
 const nomes=await p.evaluate(()=>{const t=n=>/min[eé]r|ore|corpo|teor/i.test(n.replace(/^Corpo · /,''));return ['Corpo · Solo','Corpo · Minério','Corpo de minério'].map(t);});assert.deepEqual(nomes,[false,true,true]);
 // três furos: a sugestão não tem direção (0/0 nos campos); apagar um alcance e gerar de novo não achata o corpo na horizontal
 await p.evaluate(()=>{let n=0;for(const l of S.layers)for(const f of l.features||[])if(f.geologyLog?.length&&!(f.geologyLog.some(g=>g.LITOLOGIA==='Minério')&&n++<3))f.geologyLog=[];GeoMineModeling.show('body');});await lito(['Minério']);await poe({Az:'',Me:'',Gi:0,R1:'',R2:'',R3:''});await gera();await cancela();const tres=[await val('R1'),await val('R2'),await val('R3')];assert.equal(new Set(tres).size,1,'alcances iguais '+tres);assert.match(await dir(),/Com 3 furos não dá/);await poe({R3:''});await gera();await cancela();assert.deepEqual([await val('R1'),await val('R2'),await val('R3')],tres);assert.match(await dir(),/Sem direção/);
 // a direção digitada fica e o texto diz de onde vem o alcance (aqui o corpo é grosso: mais de meio alcance)
 await poe({Az:0,Me:25,R1:'',R2:'',R3:''});await gera();await cancela();assert.deepEqual([await val('Az'),await val('Me')],['0','25']);assert.match(await dir(),/Com 3 furos, o alcance vem da distância entre eles\.$/);diz('três furos');
 // furos com descrição e sem trajetória: a mensagem diz o que falta
 await p.evaluate(()=>{for(const l of S.layers)for(const f of l.features||[])if(f.geologyLog?.length){f.__t=f.boreholeTrace;f.boreholeTrace=[];}GeoMineModeling.show('body');});await lito(['Minério']);await poe({Az:'',Me:'',Gi:0,R1:'',R2:'',R3:''});await toca('#gmlGerar');await parado();assert.match(await nota(),/trajetória vem da importação do collar e do survey/);diz('sem trajetória');
 assert.deepEqual(errs,[]);console.log('Corpo por litologia, revisão: tudo certo ('+(ipad?'ipad':'desktop')+(light?', claro':'')+', '+((Date.now()-T0)/1000).toFixed(0)+' s) · '+feito.join(' · '));
}catch(e){console.error('FALHOU depois de "'+feito.at(-1)+'"',e.message.slice(0,700),e.stack.split('\n').find(l=>/review/.test(l)),errs,await nota().catch(()=>''));process.exitCode=1;}
finally{await browser.close();server.close();}
})();
