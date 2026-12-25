// Escolher arquivo no iPad (25/12/2026: "na janela de opções sempre o mesmo formato e não o nativo"). Só dados sintéticos.
// Roda sobre dist/GeoMine.html (python3 -I -X utf8 tools/build.py), ou sobre GEOMINE_PAGINA.
//   · no iPad toda escolha de arquivo abre a janela do GeoMine (Google Drive ou este aparelho), nos dois temas;
//   · "Neste aparelho" abre o app Arquivos com um tipo que não é imagem, e o Safari não mostra o menu dele; o arquivo chega ao campo;
//   · Google Drive: só aparecem os arquivos do tipo pedido, e o escolhido chega ao mesmo campo; desistir não muda nada;
//   · Importar e Abrir projeto continuam com uma janela só; campo de imagem ganha a opção Fotos;
//   · no computador nada muda: o clique abre a caixa de arquivos do sistema.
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
  await new Promise(o=>srv.listen(0,'127.0.0.1',o));b=await playwright.chromium.launch();});
after(async()=>{await b?.close();srv?.close();});
async function abre(aparelho,tema='light'){
  const c=await b.newContext(aparelho);await c.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());
  const p=await c.newPage(),erros=[],seletores=[];p.on('pageerror',e=>erros.push(e.message));p.on('dialog',d=>d.accept().catch(()=>{}));
  // cada caixa do sistema que se abre: o que o campo aceitava naquele instante (é o que decide o menu do Safari)
  p.on('filechooser',f=>seletores.push(f));
  await p.addInitScript(ipad=>{if(ipad){delete window.showSaveFilePicker;delete window.showOpenFilePicker;}window.__aceita=[];
    document.addEventListener('click',e=>{const i=e.target;if(i instanceof HTMLInputElement&&i.type==='file')window.__aceita.push(i.getAttribute('accept'));});},!!aparelho.hasTouch);
  await p.goto('http://127.0.0.1:'+srv.address().port+'/');
  await p.waitForFunction(()=>window.GeoMineSessionAutosave?.state?.booted&&window.GeoMineWorkspaceResume?.state?.ready,null,{timeout:90000});
  await p.evaluate(tema=>{
    if(document.body.classList.contains('light')!==(tema==='light'))document.getElementById('a3ThemeToggle').click();
    // a conta do Google ligada e um Drive com dois arquivos
    window.GeoMineCloudProvider={user:{uid:'u'},drivePickerConfig:{key:'x'},driveAccess:async()=>'t',clearDriveAccess(){}};
    const s=GeoMineProjectTabSession.state;GeoMineProjectTabSession.state=()=>({...s.call(GeoMineProjectTabSession),ready:true,ownerUid:'u'});
    window.__pediu=[];
    Object.assign(GeoMineDriveProject,{pick:async o=>{window.__pediu.push({titulo:o.title,varios:!!o.multiple,serve:['a.csv','a.mdl','a.dbf','a.tif','a.png','a.ccmgis'].filter(n=>!o.accept||o.accept(n))});
        if(window.__desiste)throw new DOMException('não','AbortError');const f={kind:'drive',id:'arquivoSintetico01'};return o.multiple?[f]:f;},
      metadata:async f=>({...f,name:'collar.csv'}),read:async()=>({file:new File(['HOLE,X,Y,Z\nF1,1,2,3\n'],'collar.csv',{type:'text/csv'})})});
    window.__janela=()=>{const m=document.querySelector('#gmProjectOpenSource .modal');return m&&{titulo:m.querySelector('#gmProjectOpenTitle').textContent,
      opcoes:[...m.querySelectorAll('.gm-open-source')].map(q=>[q.querySelector('b').textContent,q.querySelector('small').textContent,q.disabled])};};
  },tema);
  return {c,p,erros,seletores};
}
const foto=(p,nome)=>process.env.FOTOS?p.screenshot({path:path.join(process.env.FOTOS,nome+'.png')}):null;
const csv={name:'collar.csv',mimeType:'text/csv',buffer:Buffer.from('HOLE,X,Y,Z\nF1,1,2,3\n')};
const espera=(p,f,a)=>p.waitForFunction(f,a,{timeout:15000});

for(const tema of ['light','dark'])test('iPad, tema '+tema+': a escolha dos furos abre a janela do GeoMine, e o arquivo chega ao campo',pula,async()=>{
  const {c,p,erros,seletores}=await abre(IPAD,tema);
  try{
    await p.evaluate(()=>GeoMineGeology.boreholes.open());
    await p.waitForSelector('#gmBHFile-collar');
    await p.tap('#gmBHFile-collar');await p.waitForSelector('#gmProjectOpenSource');await p.waitForTimeout(300);await foto(p,'arquivo_ipad_'+tema);
    assert.deepEqual(await p.evaluate(()=>__janela()),{titulo:'Escolher arquivo',opcoes:[['Google Drive','Escolher um arquivo no Drive',false],['Neste aparelho','Escolher um arquivo',false]]});
    assert.equal(seletores.length,0,'nada do sistema abriu antes da escolha');
    // a janela está por cima da importação, e tocável
    assert.ok(await p.evaluate(()=>{const q=document.querySelector('#gmProjectOpenSource [data-open-source="device"]'),r=q.getBoundingClientRect();return q.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}));
    await p.tap('#gmProjectOpenSource [data-open-source="device"]');await espera(p,()=>window.__aceita.length===1);
    assert.deepEqual(await p.evaluate(()=>window.__aceita),['application/octet-stream']);
    for(let i=0;i<50&&!seletores.length;i++)await p.waitForTimeout(50);
    assert.equal(seletores.length,1);await seletores[0].setFiles(csv);
    await espera(p,()=>/collar\.csv/.test(document.querySelector('[for="gmBHFile-collar"]').textContent));
    assert.equal(await p.evaluate(()=>document.getElementById('gmBHFile-collar').getAttribute('accept')),null,'o campo volta a ser como era');
    // pelo Drive, no mesmo formato
    await p.tap('#gmBHFile-lithology');await p.waitForSelector('#gmProjectOpenSource');await p.tap('#gmProjectOpenSource [data-open-source="drive"]');
    await espera(p,()=>/collar\.csv/.test(document.querySelector('[for="gmBHFile-lithology"]').textContent));
    assert.deepEqual((await p.evaluate(()=>window.__pediu))[0],{titulo:'Escolher arquivos',varios:true,serve:['a.csv','a.mdl','a.dbf','a.tif','a.png','a.ccmgis']});
    // desistir (na janela e no Drive): nada muda
    await p.tap('#gmBHFile-survey');await p.waitForSelector('#gmProjectOpenSource');await p.tap('[data-open-cancel]');assert.equal(await p.$('#gmProjectOpenSource'),null);
    await p.evaluate(()=>{window.__desiste=true;});await p.tap('#gmBHFile-survey');await p.tap('#gmProjectOpenSource [data-open-source="drive"]');await p.waitForTimeout(200);
    assert.match(await p.evaluate(()=>document.querySelector('[for="gmBHFile-survey"]').textContent),/Nenhum arquivo escolhido/);
    assert.equal(seletores.length,1);assert.deepEqual(erros,[]);
  }finally{await c.close();}
});

test('iPad: Importar e Abrir projeto têm uma janela só, e vão direto ao app Arquivos',pula,async()=>{
  const {c,p,erros,seletores}=await abre(IPAD);
  try{
    for(const [abrir,titulo] of [[()=>{document.getElementById('fileIn').click();},'Importar arquivos'],[()=>{openProjectFile();},'Abrir projeto']]){
      const n=seletores.length;await p.evaluate(abrir);await p.waitForSelector('#gmProjectOpenSource');
      assert.equal((await p.evaluate(()=>__janela())).titulo,titulo);
      await p.tap('#gmProjectOpenSource [data-open-source="device"]');
      for(let i=0;i<50&&seletores.length===n;i++)await p.waitForTimeout(50);
      assert.equal(seletores.length,n+1);assert.equal(await p.$('#gmProjectOpenSource'),null);
      assert.equal(await p.evaluate(()=>window.__aceita.at(-1)),'application/octet-stream');
    }
    assert.deepEqual(erros,[]);
  }finally{await c.close();}
});

test('iPad: campo criado na hora, filtro do Drive, imagem com Fotos e desistência avisada',pula,async()=>{
  const {c,p,erros,seletores}=await abre(IPAD);
  try{
    // um campo fora da página, com tipos pedidos
    await p.evaluate(()=>{window.__r=null;const i=document.createElement('input');i.type='file';i.accept='.mdl,.csv,.txt';i.onchange=()=>{window.__r=[...i.files].map(f=>f.name);};i.addEventListener('cancel',()=>{window.__r='desistiu';});window.__i=i;i.click();});
    await p.waitForSelector('#gmProjectOpenSource');await p.tap('#gmProjectOpenSource [data-open-source="drive"]');await espera(p,()=>window.__r);
    assert.deepEqual(await p.evaluate(()=>window.__r),['collar.csv']);assert.deepEqual((await p.evaluate(()=>window.__pediu))[0],{titulo:'Escolher arquivo',varios:false,serve:['a.csv','a.mdl']});
    await p.evaluate(()=>{window.__r=null;window.__i.click();});await p.tap('[data-open-cancel]');await espera(p,()=>window.__r==='desistiu');
    // imagem: Fotos é uma opção da mesma janela
    await p.evaluate(()=>{window.__i.accept='image/png,.jpg';window.__i.click();});await p.waitForSelector('#gmProjectOpenSource');await foto(p,'imagem_ipad');
    assert.deepEqual((await p.evaluate(()=>__janela())).opcoes.map(o=>o[0]),['Google Drive','Neste aparelho','Fotos']);
    await p.tap('#gmProjectOpenSource [data-open-source="device"]');for(let i=0;i<50&&!seletores.length;i++)await p.waitForTimeout(50);
    assert.equal(seletores.length,1);await espera(p,()=>window.__i.accept==='image/png,.jpg');
    // GeoTIFF não é foto
    await p.evaluate(()=>{window.__i.accept='.tif,.tiff,image/tiff';window.__i.click();});await p.waitForSelector('#gmProjectOpenSource');
    assert.deepEqual((await p.evaluate(()=>__janela())).opcoes.map(o=>o[0]),['Google Drive','Neste aparelho']);
    assert.deepEqual(erros,[]);
  }finally{await c.close();}
});

test('computador: o clique abre a caixa do sistema, como antes',pula,async()=>{
  const {c,p,erros,seletores}=await abre(MESA);
  try{
    await p.evaluate(()=>GeoMineGeology.boreholes.open());await p.waitForSelector('#gmBHFile-collar');await p.click('#gmBHFile-collar');
    for(let i=0;i<50&&!seletores.length;i++)await p.waitForTimeout(50);
    assert.equal(seletores.length,1);assert.equal(await p.$('#gmProjectOpenSource'),null);assert.deepEqual(await p.evaluate(()=>window.__aceita),[null]);
    assert.deepEqual(erros,[]);
  }finally{await c.close();}
});
