/* Aba Cava — trocar de aba não mexe no zoom (20/12/2026, print do iPad com as abas Bruta e
   Recortada das DCEs 1 A, 1 B e 1 C: "toda vez que mudo de aba na cava ele muda o zoom").
   Aplicar o desenho da outra aba acionava o "Ajustar vista ao desenho". Pelas abas e pela lista
   de desenhos a vista que está na tela agora é conservada; o botão Ajustar e os caminhos que
   abrem um desenho de propósito (novo desenho, "Abrir Bruta na Cava") continuam enquadrando.
   Navegador (Chromium pelo Playwright) sobre dist/GeoMine.html — monte antes com
   `python3 -I -X utf8 tools/build.py`. Sem Playwright ou sem dist/ o teste é pulado. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const DIST=path.resolve(__dirname,'../../../dist/GeoMine.html');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
const pular=!playwright?'Playwright não está instalado':!fs.existsSync(DIST)?'dist/GeoMine.html não foi montado (tools/build.py)':false;

test('Cava: trocar de aba conserva o zoom e a posição; Ajustar e abrir um desenho continuam enquadrando',{skip:pular,timeout:300000},async()=>{
  const servidor=http.createServer((req,res)=>{res.setHeader('content-type','text/html; charset=utf-8');fs.createReadStream(DIST).pipe(res);});
  await new Promise(ok=>servidor.listen(0,'127.0.0.1',ok));
  const browser=await playwright.chromium.launch();
  try{
    // iPad Pro de 11" deitado, como no print
    const contexto=await browser.newContext({viewport:{width:1194,height:834},hasTouch:true,deviceScaleFactor:1,locale:'pt-BR'}),page=await contexto.newPage(),erros=[];
    page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept().catch(()=>{}));
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());       // mapas de fundo não fazem parte do teste
    await page.goto('http://127.0.0.1:'+servidor.address().port+'/');
    await page.waitForFunction(()=>window.GeoMineSessionAutosave?.state?.booted,null,{timeout:120000});
    await page.evaluate(()=>{GeoMineSessionAutosave.cancelRestore?.('teste');});
    await page.evaluate(()=>switchView('cava2'));
    await page.waitForFunction(()=>window.CCMGISCava2?.state?.ready&&CCMGISCava2.frame()?.contentWindow?.__api,null,{timeout:60000});
    await page.waitForTimeout(400);

    /* Três desenhos: duas DCEs no mesmo lugar (como as fases A e B do print) e uma cava longe dali. */
    const ids=await page.evaluate(async()=>{
      const C=CCMGISCava2,A=()=>C.frame().contentWindow.__api,pausa=ms=>new Promise(r=>setTimeout(r,ms));
      const quadrado=(x,y,l)=>[{x,y},{x:x+l,y},{x:x+l,y:y+l},{x,y:y+l}];
      const poe=async(alvo,P)=>{A().objs[alvo].base=P;A().objs[alvo].anc=null;A().blocoAtivo=alvo;A().regen();await pausa(150);};
      const longe=C.state.desenhoId;                       // a "Cava 1" que a área 2D cria ao abrir
      await poe('cava',quadrado(1000,2000,300));
      const a=C.newDesign('pilha').id;await pausa(150);await poe('pilha',quadrado(5000,6000,500));
      const b=C.newDesign('pilha').id;await pausa(150);await poe('pilha',quadrado(5100,6100,300));
      return {longe,a,b};
    });
    const vista=()=>page.evaluate(()=>CCMGISCava2.frame().contentWindow.__api.getView());
    const ativo=()=>page.evaluate(()=>[CCMGISCava2.state.desenhoId,document.querySelector('#cava2DesignTabs .cava2-design-tab.on')?.dataset.designId]);
    const aba=id=>'#cava2DesignTabs .cava2-design-tab[data-design-id="'+id+'"][data-variant="bruta"]';
    const avisosDeFora=()=>page.evaluate(()=>CMD.linhas.filter(l=>/está fora da vista\. Toque em Ajustar vista ao desenho/.test(l.msg)).map(l=>String(l.msg)));
    const poeVista=v=>page.evaluate(x=>CCMGISCava2.frame().contentWindow.__api.setView(x),v);
    const igual=(v,esperada,quando)=>{
      for(const k of ['escala','ox','oy'])assert.ok(Math.abs(v[k]-esperada[k])<1e-9,quando+': '+k+' era '+esperada[k]+' e ficou '+v[k]);
    };
    // O desenho ativo cabe inteiro na tela? (o que o "Ajustar vista ao desenho" garante)
    const enquadrado=()=>page.evaluate(()=>{
      const A=CCMGISCava2.frame().contentWindow.__api,cv=CCMGISCava2.frame().contentDocument.getElementById('cv');
      const P=Object.values(A.objs).flatMap(o=>o.design?.aneis?.length?o.design.aneis.flatMap(q=>q.P):o.base||[]);
      return P.length>0&&P.every(q=>{const [x,y]=A.worldToScreen(q.x,q.y);return x>=0&&x<=cv.clientWidth&&y>=0&&y<=cv.clientHeight;});
    });
    assert.deepEqual(await ativo(),[ids.b,ids.b]);
    assert.equal((await vista()).vistaManual,false,'um desenho novo ainda nasce enquadrado');
    assert.equal(await enquadrado(),true);

    /* ---- zoom manual num detalhe das DCEs: as abas trocam e a vista fica ---- */
    const detalhe={escala:2.4,ox:-11900,oy:15100,vistaManual:true};   // canto das duas DCEs, bem ampliado
    await poeVista(detalhe);
    await page.click(aba(ids.a));await page.waitForTimeout(350);
    assert.deepEqual(await ativo(),[ids.a,ids.a]);
    igual(await vista(),detalhe,'da DCE B para a DCE A');
    await page.click(aba(ids.b));await page.waitForTimeout(350);
    assert.deepEqual(await ativo(),[ids.b,ids.b]);
    igual(await vista(),detalhe,'de volta para a DCE B');
    // …e continua assim depois que as camadas do desenho são publicadas (80 ms) e o fundo é refeito
    await page.waitForTimeout(600);
    igual(await vista(),detalhe,'meio segundo depois da troca');
    assert.deepEqual(await avisosDeFora(),[],'as duas DCEs estão na tela: nenhum aviso');

    /* ---- Bruta ↔ Recortada do mesmo desenho (as abas do print) ----
       A aba Recortada existe enquanto existe o resultado do recorte: aqui ele é uma camada de linhas
       com as marcas que o Recortar deixa, feita com feições da própria Bruta. */
    const recortada=await page.evaluate(id=>{
      const d=CCMGISCava2.state.desenhos.find(x=>x.id===id),bruta=S.layers.find(L=>L._cava2DesignId===id);
      const L=addLayer({name:d.nome+' — Recortada (teste)',gtype:'line',crs:bruta.crs,fields:JSON.parse(JSON.stringify(bruta.fields||[])),
        features:JSON.parse(JSON.stringify(bruta.features.slice(0,4))),color:'#111111',src:'teste'});
      Object.assign(L,{_cava2CutSnapshotOf:id,_cava2CutSnapshotId:'corte-teste',_cava2SnapshotRole:'line',_cava2Kind:d.tipo,_cava2Managed:false});
      d.resultadoCorte={id:'corte-teste'};
      return {feicoes:L.features.length,camada:L.id};
    },ids.b);
    assert.ok(recortada.feicoes>0);
    await page.click(aba(ids.a));await page.waitForTimeout(350);          // as abas são refeitas: a Recortada da DCE B aparece
    igual(await vista(),detalhe,'para a DCE A, com a Recortada da B criada');
    const abaRecortada='#cava2DesignTabs .cava2-design-tab[data-design-id="'+ids.b+'"][data-variant="recortada"]';
    assert.equal(await page.locator(abaRecortada).count(),1,'a subaba Recortada existe');
    await page.click(abaRecortada);await page.waitForTimeout(350);
    assert.deepEqual(await page.evaluate(()=>{const d=CCMGISCava2.state.desenhos.find(x=>x.id===CCMGISCava2.state.desenhoId);return [d.variante,document.querySelector('#cava2DesignTabs .cava2-design-tab.on')?.dataset.variant];}),['recortada','recortada']);
    igual(await vista(),detalhe,'da Bruta da DCE A para a Recortada da DCE B');
    await page.click(aba(ids.b));await page.waitForTimeout(350);
    igual(await vista(),detalhe,'da Recortada para a Bruta da mesma DCE');
    await page.click(abaRecortada);await page.waitForTimeout(700);
    igual(await vista(),detalhe,'de novo na Recortada, depois de as camadas serem publicadas');
    assert.deepEqual(await avisosDeFora(),[]);

    /* ---- pela lista de desenhos (▾) também ---- */
    await page.selectOption('#cava2DesignList',ids.a+'/bruta');await page.waitForTimeout(350);
    assert.deepEqual(await ativo(),[ids.a,ids.a]);
    igual(await vista(),detalhe,'pela lista de desenhos');

    /* ---- vista ainda automática (ninguém mexeu no zoom): a troca conserva o que está na tela ---- */
    await page.evaluate(()=>CCMGISCava2.frame().contentDocument.getElementById('b_ajustar').click());
    const automatica=await vista();
    assert.equal(automatica.vistaManual,false);assert.equal(await enquadrado(),true,'Ajustar enquadra o desenho da aba');
    assert.ok(Math.abs(automatica.escala-detalhe.escala)>.1,'e para isso muda o zoom');
    await page.click(aba(ids.b));await page.waitForTimeout(350);
    igual(await vista(),automatica,'troca com a vista automática');

    /* ---- desenho longe dali: a vista fica, um aviso lembra o botão Ajustar, e o botão enquadra ---- */
    await page.click(aba(ids.longe));await page.waitForTimeout(350);
    assert.deepEqual(await ativo(),[ids.longe,ids.longe]);
    igual(await vista(),automatica,'para a cava que está longe');
    assert.equal(await enquadrado(),false);
    assert.deepEqual(await avisosDeFora(),['“Cava 1” está fora da vista. Toque em Ajustar vista ao desenho para enquadrar.']);
    await page.evaluate(()=>CCMGISCava2.frame().contentDocument.getElementById('b_ajustar').click());
    assert.equal(await enquadrado(),true,'Ajustar vista ao desenho enquadra a cava');
    const naCava=await vista();
    await page.click(aba(ids.a));await page.waitForTimeout(350);
    igual(await vista(),naCava,'da cava para a DCE A');
    assert.equal((await avisosDeFora()).length,2,'a DCE A ficou fora da vista: avisa de novo');

    /* ---- quem abre um desenho de propósito continua recebendo o desenho enquadrado ---- */
    await poeVista(detalhe);
    assert.equal(await page.evaluate(id=>{CCMGISCava2.selectDesign(id);return CCMGISCava2.state.desenhoId===id;},ids.longe),true);
    await page.waitForTimeout(350);
    assert.equal((await vista()).vistaManual,false);assert.equal(await enquadrado(),true,'selectDesign (sem conservar a vista) enquadra');
    const fonte=fs.readFileSync(path.join(__dirname,'cava2-workspace.js'),'utf8');
    assert.match(fonte,/function abreBrutaNaCava\(id\)\{[\s\S]{0,400}trocaDesenho\(id,'bruta'\);/,'"Abrir Bruta na Cava" enquadra o desenho que abre');
    assert.equal((fonte.match(/trocaDesenho\([^)]*,true\)/g)||[]).length,2,'só as abas e a lista de desenhos conservam a vista');

    assert.deepEqual(erros,[]);
  }finally{
    await browser.close();await new Promise(ok=>servidor.close(ok));
  }
});
