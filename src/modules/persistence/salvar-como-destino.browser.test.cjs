// Salvar Como pergunta o destino (25/12/2026: "a opção de salvar como tem que ter a opção também de salvar no computador ou no
// iPad"). Só dados sintéticos. Roda sobre dist/GeoMine.html (python3 -I -X utf8 tools/build.py), ou sobre GEOMINE_PAGINA.
//   · com a conta do Google ligada, a janela oferece Google Drive e este aparelho, nos dois temas;
//   · Drive: segue para a janela de pastas, como antes; cancelar não grava nada;
//   · computador: abre a caixa do sistema, grava o projeto inteiro e os próximos Salvar vão para esse arquivo;
//   · iPad: a cópia sai pela folha do sistema ou por Downloads, com o nome digitado, e o projeto em tela continua no Drive.
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),http=require('http');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
const pula={skip:playwright?false:'Playwright não está instalado',timeout:180000};
const pagina=process.env.GEOMINE_PAGINA||path.join(__dirname,'../../../dist/GeoMine.html');
const IPAD={viewport:{width:1376,height:946},hasTouch:true,isMobile:true,locale:'pt-BR',deviceScaleFactor:2,
  userAgent:'Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'};
const MESA={viewport:{width:1440,height:900},locale:'pt-BR',deviceScaleFactor:2};
let srv,b;
before(async()=>{if(!playwright)return;
  srv=http.createServer((q,r)=>{r.writeHead(200,{'content-type':'text/html; charset=utf-8'});r.end(fs.readFileSync(pagina));});
  await new Promise(o=>srv.listen(0,'127.0.0.1',o));
  b=await playwright.chromium.launch({env:{...process.env,LC_ALL:'C.UTF-8'}});});   // (sem UTF-8 o navegador troca o nome com acento por "download")
after(async()=>{await b?.close();srv?.close();});
async function abre(aparelho,tema){
  const c=await b.newContext({...aparelho,acceptDownloads:true});await c.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());
  const p=await c.newPage(),erros=[];p.on('pageerror',e=>erros.push(e.message));p.on('dialog',d=>d.accept().catch(()=>{}));
  await p.addInitScript(({tema,ipad})=>{
    // o seletor de gravação do sistema: um arquivo em memória; no iPad ele não existe
    if(ipad){delete window.showSaveFilePicker;Object.defineProperty(navigator,'canShare',{configurable:true,value:d=>d.files?.length===1});
      Object.defineProperty(navigator,'share',{configurable:true,value:async d=>{window.__folha=(window.__folha||0)+1;if(window.__recusa){window.__recusa=false;throw new DOMException('não','AbortError');}
        window.__partilhado={nome:d.files[0].name,texto:await d.files[0].text()};}});}
    else window.showSaveFilePicker=async o=>{
      window.__caixas=(window.__caixas||0)+1;window.__sugerido=o.suggestedName;if(window.__recusa){window.__recusa=false;throw new DOMException('não','AbortError');}
      const h={kind:'file',name:'Na mesa.ccmgis',partes:[],gravou:0,isSameEntry:async x=>x===h,queryPermission:async()=>'granted',requestPermission:async()=>'granted',
        getFile:async()=>new File(h.partes,h.name),createWritable:async()=>{const novas=[];return {write:async q=>{novas.push(q?.data??q);},truncate:async()=>{},seek:async()=>{},abort:async()=>{},close:async()=>{h.partes=novas;h.gravou++;}};}};
      window.__arquivo=h;return h;};
  },{tema,ipad:!!aparelho.hasTouch});
  await p.goto('http://127.0.0.1:'+srv.address().port+'/');
  await p.waitForFunction(()=>window.GeoMineSessionAutosave?.state?.booted&&window.GeoMineWorkspaceResume?.state?.ready,null,{timeout:90000});
  await p.evaluate(tema=>{
    if(document.body.classList.contains('light')!==(tema==='light'))document.getElementById('a3ThemeToggle').click();
    loadProject({app:'ALAGIS',v:1,savedAt:'2026-12-25T09:00:00.000Z',projectId:'gm_sintetico_destino',projectFileName:'Projeto sintético.ccmgis',workCRS:'EPSG:31983',groups:[],rasters:[],
      layers:[{id:100,name:'Curva ç',gtype:'line',crs:'EPSG:31983',visible:true,color:'#8a5',weight:1,fill:false,features:[{geom:[[500000,7500000],[500100,7500040]],props:{COTA:10}}]}]});
    // o projeto veio do Google Drive, com a conta ligada
    window.GeoMineCloudProvider={user:{uid:'u'},drivePickerConfig:{key:'x'},driveAccess:async()=>{window.__drive=(window.__drive||0)+1;return 't';},clearDriveAccess(){}};
    startAutosave('Projeto sintético.ccmgis',null,{kind:'drive',id:'arquivoSintetico01',name:'Projeto sintético.ccmgis',version:'3',lastModified:1,size:10});
    window.__salva=(...a)=>{window.__fim=undefined;saveProject(...a).then(v=>{window.__fim=v;},e=>{window.__fim='erro '+e.message;});};
    window.__janela=()=>{const m=document.querySelector('#gmProjectOpenSource .modal');return m&&{titulo:m.querySelector('#gmProjectOpenTitle').textContent,nome:m.querySelector('.gm-image-name')?.textContent,
      opcoes:[...m.querySelectorAll('.gm-open-source')].map(q=>[q.querySelector('b').textContent,q.querySelector('small').textContent,q.disabled])};};
  },tema);
  return {c,p,erros};
}
const fim=p=>p.waitForFunction(()=>window.__fim!==undefined,null,{timeout:30000}).then(()=>p.evaluate(()=>window.__fim));
const foto=(p,nome)=>process.env.FOTOS?p.screenshot({path:path.join(process.env.FOTOS,nome+'.png')}):null;
const vinculo=p=>p.evaluate(()=>{const f=GeoMineProjectTabSession.bindingFor('gm_sintetico_destino');return {tipo:f?.source?.kind||(GeoMineProjectFile.currentHandle()?'arquivo':null),id:f?.source?.id||null,arquivo:GeoMineProjectFile.currentHandle()?.name||null,ramo:S.projectFileBranch||null,nome:S.currentProjectName};});

for(const tema of ['light','dark'])test('computador, tema '+tema+': Salvar Como oferece o Drive e o computador, e grava no arquivo escolhido',pula,async()=>{
  const {c,p,erros}=await abre(MESA,tema);
  try{
    const antes=await vinculo(p);assert.equal(antes.tipo,'drive');
    await p.evaluate(()=>__salva(true));await p.waitForSelector('#gmProjectOpenSource');await foto(p,'destino_mesa_'+tema);
    assert.deepEqual(await p.evaluate(()=>__janela()),{titulo:'Salvar como',nome:'Projeto sintético',opcoes:[['Google Drive','Escolher a pasta no Google Drive',false],['Neste computador','Escolher a pasta no computador',false]]});
    // desistir na janela e desistir na caixa do sistema: nada muda
    await p.keyboard.press('Escape');assert.equal(await fim(p),false);
    await p.evaluate(()=>{window.__recusa=true;__salva(true);});await p.click('[data-open-source="device"]');assert.equal(await fim(p),false);
    assert.deepEqual(await vinculo(p),antes);
    // gravar no computador
    await p.evaluate(()=>__salva(true));await p.click('[data-open-source="device"]');assert.equal(await fim(p),true);
    const r=await p.evaluate(async()=>({drive:window.__drive||0,sugerido:__sugerido,gravou:__arquivo.gravou,d:JSON.parse(await (await __arquivo.getFile()).text())}));
    assert.equal(r.drive,0,'nada de autorização do Google para gravar no computador');assert.equal(r.gravou,1);assert.match(r.sugerido,/^Projeto sintético - cópia\.ccmgis$/);
    assert.equal(r.d.projectId,'gm_sintetico_destino');assert.equal(r.d.layers[0].features.length,1);
    const depois=await vinculo(p);assert.equal(depois.arquivo,'Na mesa.ccmgis');assert.notEqual(depois.tipo,'drive');assert.equal(r.d.projectFileBranch,depois.ramo);assert.ok(depois.ramo);
    // os próximos Salvar vão para o mesmo arquivo, sem perguntar
    await p.evaluate(()=>{S.layers[0].features[0].props.COTA=55;__salva(false);});assert.equal(await fim(p),true);
    const s=await p.evaluate(async()=>({caixas:__caixas,gravou:__arquivo.gravou,cota:JSON.parse(await (await __arquivo.getFile()).text()).layers[0].features[0].props.COTA,janela:!!document.querySelector('#gmProjectOpenSource')}));
    assert.deepEqual(s,{caixas:2,gravou:2,cota:55,janela:false});
    assert.deepEqual(erros,[]);
  }finally{await c.close();}
});

test('Salvar Como › Google Drive segue para a janela de pastas; Salvar simples não pergunta o destino',pula,async()=>{
  const {c,p,erros}=await abre(IPAD,'light');
  try{
    await p.evaluate(()=>{GeoMineDriveSave.prepare=async o=>{window.__pedido={saveAs:o.saveAs,copyOnly:o.copyOnly};throw new DOMException('x','AbortError');};__salva(true);});
    await p.click('[data-open-source="drive"]');assert.equal(await fim(p),false);
    assert.deepEqual(await p.evaluate(()=>__pedido),{saveAs:true,copyOnly:true});
    await p.evaluate(()=>{window.__pedido=null;__salva(false);});assert.equal(await fim(p),false);
    assert.deepEqual(await p.evaluate(()=>[__pedido,!!document.querySelector('#gmProjectOpenSource')]),[{saveAs:false,copyOnly:false},false]);
    assert.deepEqual(erros,[]);
  }finally{await c.close();}
});

for(const tema of ['light','dark'])test('iPad, tema '+tema+': a cópia sai pela folha do sistema ou por Downloads e o projeto continua no Drive',pula,async()=>{
  const {c,p,erros}=await abre(IPAD,tema);
  try{
    const antes=await vinculo(p);
    await p.evaluate(()=>{GeoMineSessionAutosave.markDirty('teste');__salva(true);});await p.waitForSelector('#gmProjectOpenSource');await foto(p,'destino_ipad_'+tema);
    assert.deepEqual((await p.evaluate(()=>__janela())).opcoes,[['Google Drive','Escolher a pasta no Google Drive',false],['Neste iPad','Guardar uma cópia no iPad',false]]);
    await p.click('[data-open-source="device"]');await p.waitForSelector('#gmProjetoNoAparelho');await foto(p,'copia_ipad_'+tema);
    assert.equal(await p.locator('#gmProjetoNoAparelho .gm-card-heading').count(),0,'janela pequena, sem etapa numerada');
    const campo=p.locator('#gmProjetoNoAparelho input');assert.equal(await campo.inputValue(),'Projeto sintético - cópia');
    // nome que o sistema não aceita; desistir na folha do sistema deixa a janela aberta para tentar de novo
    await campo.fill('a/b');await p.click('[data-como="pasta"]');assert.ok(await p.isVisible('#gmProjetoNoAparelho .gm-erro'));assert.equal(await p.evaluate(()=>window.__folha||0),0);
    await campo.fill('Visita de campo');await p.evaluate(()=>{window.__recusa=true;});await p.click('[data-como="pasta"]');await p.waitForFunction(()=>window.__folha===1);assert.ok(await p.isVisible('#gmProjetoNoAparelho'));
    await p.click('[data-como="pasta"]');assert.equal(await fim(p),false,'as alterações do projeto em tela continuam por gravar');
    const r=await p.evaluate(()=>({nome:__partilhado.nome,d:JSON.parse(__partilhado.texto),drive:window.__drive||0,sujo:GeoMineSessionAutosave.state.dirty,aviso:document.body.innerText.includes('Cópia entregue para guardar no iPad: Visita de campo.ccmgis')}));
    assert.equal(r.nome,'Visita de campo.ccmgis');assert.equal(r.d.layers[0].features.length,1);assert.equal(r.drive,0);assert.equal(r.sujo,true);assert.ok(r.aviso);
    assert.ok(r.d.projectFileBranch&&r.d.projectFileBranch!==antes.ramo,'a cópia tem identidade própria: o Salvar dela não cai no arquivo do Drive');
    assert.deepEqual(await vinculo(p),antes);
    // Downloads
    await p.evaluate(()=>__salva(true));await p.click('[data-open-source="device"]');await p.waitForSelector('#gmProjetoNoAparelho');
    const [baixado]=await Promise.all([p.waitForEvent('download'),p.click('[data-como="downloads"]')]);assert.equal(await fim(p),false);
    assert.deepEqual(await vinculo(p),antes);
    assert.equal(baixado.suggestedFilename(),'Projeto sintético - cópia.ccmgis');
    const copia=JSON.parse(fs.readFileSync(await baixado.path(),'utf8'));assert.equal(copia.projectId,'gm_sintetico_destino');
    // a cópia abre inteira, com o conteúdo do projeto
    assert.deepEqual(await p.evaluate(d=>{loadProject(d);return [S.layers.length,S.layers[0].name,S.layers[0].features[0].props.COTA,S.projectFileBranch===d.projectFileBranch];},copia),[1,'Curva ç',10,true]);
    await p.evaluate(()=>window.GeoMineCloudProvider&&GeoMineSessionAutosave.markDirty('teste'));
    // desistir
    await p.evaluate(()=>__salva(true));await p.click('[data-open-source="device"]');await p.click('#gmProjetoNoAparelho [data-cancela]');assert.equal(await fim(p),false);
    assert.deepEqual(erros,[]);
  }finally{await c.close();}
});
