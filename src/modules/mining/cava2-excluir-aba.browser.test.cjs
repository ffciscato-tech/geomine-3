/* Aba Cava — O ✕ DA ABA ATIVA EXCLUI A ABA (20/12/2026, print IMG_1059 com as abas "Bruta DCE 1 A",
   "Bruta FINAL", "Recortada FINAL", "Bruta FASE 1", "Recortada FASE 1": "e também de poder apagar as
   abas das feições brutas geradas"). Cada Recortar de um desenho que já tem recorte gera uma revisão
   com a sua aba Bruta; ela só saía limpando o desenho e tocando de novo na lixeira, e com Recortada
   não saía (pela árvore de camadas saía, levando a aba da Recortada junto).
     • ✕ na Bruta: sai a Bruta (aba, camadas e grupo). A Recortada, o MDT recortado e o sólido ficam,
       numa aba só da Recortada; sem Recortada, o desenho sai inteiro; aba vazia sai sem pergunta.
     • ✕ na Recortada: é a lixeira da subaba; num desenho que já não tem Bruta, a aba sai junto.
     • Pergunta antes; um Desfazer (o do app ou o ↶ da barra da Cava) repõe o que saiu; o estado
       "só Recortada" é gravado no projeto.
   Navegador (Chromium pelo Playwright) sobre dist/GeoMine.html — monte antes com
   `python3 -I -X utf8 tools/build.py`. Sem Playwright ou sem dist/ o teste é pulado. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const DIST=path.resolve(__dirname,'../../../dist/GeoMine.html');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
const pular=!playwright?'Playwright não está instalado':!fs.existsSync(DIST)?'dist/GeoMine.html não foi montado (tools/build.py)':false;

test('Cava: o ✕ da aba exclui a Bruta sem tocar na Recortada, exclui a Recortada, e o Desfazer repõe',{skip:pular,timeout:420000},async()=>{
  const servidor=http.createServer((req,res)=>{res.setHeader('content-type','text/html; charset=utf-8');fs.createReadStream(DIST).pipe(res);});
  await new Promise(ok=>servidor.listen(0,'127.0.0.1',ok));
  const browser=await playwright.chromium.launch();
  try{
    const contexto=await browser.newContext({viewport:{width:1194,height:834},hasTouch:true,deviceScaleFactor:1,locale:'pt-BR'}),page=await contexto.newPage(),erros=[],dialogos=[];
    let aceitar=true;
    page.on('pageerror',e=>erros.push(e.message));
    page.on('dialog',d=>{dialogos.push(d.message());(aceitar?d.accept():d.dismiss()).catch(()=>{});});
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());       // mapas de fundo não fazem parte do teste
    await page.goto('http://127.0.0.1:'+servidor.address().port+'/');
    await page.waitForFunction(()=>window.GeoMineSessionAutosave?.state?.booted,null,{timeout:120000});
    await page.evaluate(()=>{GeoMineSessionAutosave.cancelRestore?.('teste');});
    await page.evaluate(()=>switchView('cava2'));
    await page.waitForFunction(()=>window.CCMGISCava2?.state?.ready&&CCMGISCava2.frame()?.contentWindow?.__api,null,{timeout:60000});
    await page.waitForTimeout(400);

    const ve=()=>page.evaluate(()=>{
      const C=CCMGISCava2,D=C.frame().contentDocument,botao=id=>{const b=D.getElementById(id);return b?{titulo:b.title,ligado:!b.disabled}:null;};
      return {abas:[...document.querySelectorAll('#cava2DesignTabs .cava2-design-tab')].map(b=>b.dataset.variant+':'+b.querySelector('.cava2-tab-name').textContent+(b.classList.contains('on')?'*':'')),
        x:[...document.querySelectorAll('#cava2DesignTabs .cava2-tab-delete')].map(b=>({titulo:b.title,ligado:!b.disabled})),
        desenhos:Object.fromEntries(C.state.desenhos.map(d=>[d.nome,{variante:d.variante,soRecortada:!!d.somenteRecortada,brutaExcluida:!!d.brutaExcluida,recorte:!!d.resultadoCorte,receita:!!d.engine}])),
        camadas:S.layers.map(l=>l.name).sort(),grupos:S.groups.map(g=>g.name).sort(),rasters:S.rasters.map(r=>r.name).sort(),solidos:(S.solidos||[]).map(s=>s.nome).sort(),
        lixeira:botao('b_limpar'),recortar:botao('ccmgis_cortar_cava'),desfazer:botao('b_desfazer'),
        aneis:Object.values(C.frame().contentWindow.__api.objs).reduce((s,o)=>s+(o?.design?.aneis?.length||0),0),desfazerDoApp:(S.undo||[]).map(a=>a.t)};
    });
    const novo=x0=>page.evaluate(async x0=>{
      const C=CCMGISCava2,A=()=>C.frame().contentWindow.__api,pausa=ms=>new Promise(r=>setTimeout(r,ms));
      C.newDesign('pilha');await pausa(300);
      const o=A().objs.pilha;o.base=[{x:x0,y:2050},{x:x0+90,y:2050},{x:x0+90,y:2140},{x:x0,y:2140}];o.anc=null;
      A().blocoAtivo='pilha';A().regen();await pausa(300);C.syncLayers();await pausa(900);
    },x0);
    const corta=async()=>{const r=await page.evaluate(async()=>{try{return await CCMGISCava2.cutCurrent();}catch(e){return 'ERRO '+e.message;}});await page.waitForTimeout(1200);return r;};
    const aba=async(nome,variante)=>{await page.evaluate(({nome,variante})=>{const d=CCMGISCava2.state.desenhos.find(q=>q.nome===nome);CCMGISCava2.selectDesign(d.id,variante,true);},{nome,variante});await page.waitForTimeout(700);};
    const x=async()=>{await page.locator('#cava2DesignTabs .cava2-tab-delete').click();await page.waitForTimeout(900);};
    const desfazDoApp=async()=>{await page.evaluate(()=>doUndo());await page.waitForTimeout(900);};

    /* um MDT sintético (plano inclinado), um DCE recortado duas vezes: o segundo Recortar gera a revisão "A" */
    await page.evaluate(()=>{
      const cs=2,nc=250,nr=200,xll=800,yll=1900,z=new Float32Array(nc*nr);
      for(let row=0;row<nr;row++)for(let col=0;col<nc;col++)z[row*nc+col]=100+0.02*(xll+(col+.5)*cs-1000);
      const R={id:rid++,name:'MDT de teste',overlay:null,d:{nc,nr,cs,csy:cs,xll,yll,z,crs:S.workCRS,srcCRS:S.workCRS,native:true,resampled:1,srcDims:[nc,nr]},
        crs:S.workCRS,quantity:'elevation',unit:'m',visible:true,style:{mode:'hipso_hs',opacity:.8}};
      addProjectRaster(R);window.__mdt=R.id;
    });
    await page.evaluate(async()=>{CCMGISCava2.newDesign('pilha');await new Promise(r=>setTimeout(r,200));CCMGISCava2.chooseWorkMdt(window.__mdt);});
    await page.evaluate(async()=>{
      const C=CCMGISCava2,A=()=>C.frame().contentWindow.__api,pausa=ms=>new Promise(r=>setTimeout(r,ms));await pausa(200);
      const o=A().objs.pilha;o.base=[{x:1050,y:2050},{x:1140,y:2050},{x:1140,y:2140},{x:1050,y:2140}];o.anc=null;
      A().blocoAtivo='pilha';A().regen();await pausa(300);C.syncLayers();await pausa(900);
    });
    assert.equal(await corta(),true,'primeiro recorte');
    await aba('DCE 1','bruta');
    assert.equal(await corta(),true,'segundo recorte (revisão A)');
    let v=await ve();
    assert.deepEqual(v.abas,['bruta:Cava 1','bruta:DCE 1','recortada:DCE 1','bruta:DCE 1 A','recortada:DCE 1 A*']);
    assert.deepEqual(v.x,[{titulo:'Excluir esta aba: a Recortada e seus produtos',ligado:true}],'o ✕ fica só na aba ativa, e ligado depois do recorte');
    const antes=v;

    /* 1) ✕ na Bruta de um desenho que tem Recortada — recusada a pergunta, nada muda */
    await aba('DCE 1 A','bruta');
    assert.deepEqual((await ve()).x,[{titulo:'Excluir esta aba: a Bruta deste desenho',ligado:true}]);
    aceitar=false;await x();aceitar=true;
    v=await ve();
    assert.match(dialogos.at(-1),/^Excluir a Bruta de “DCE 1 A”\?[\s\S]*A Recortada, o MDT recortado e o sólido continuam\./,'a pergunta diz o que sai e o que fica');
    assert.deepEqual([v.abas.length,v.camadas,v.desfazerDoApp],[5,antes.camadas,[]],'pergunta recusada: nada muda');

    /* 2) aceita: a Bruta sai; Recortada, MDT recortado e sólido ficam, numa aba só da Recortada */
    await x();
    v=await ve();
    assert.deepEqual(v.abas,['bruta:Cava 1','bruta:DCE 1','recortada:DCE 1','recortada:DCE 1 A*'],'a aba Bruta da revisão saiu; a Recortada dela fica ativa');
    assert.deepEqual(v.camadas,['DCE 1 — Bruta','DCE 1 — Recortada','DCE 1 A — Recortada'].sort(),'só a camada da Bruta excluída saiu da árvore');
    assert.ok(!v.grupos.includes('DCE 1 A — Bruta')&&v.grupos.includes('DCE 1 A — Recortada')&&v.grupos.includes('DCE 1 — Bruta'),'o grupo vazio da Bruta sai; os outros ficam');
    assert.deepEqual([v.rasters,v.solidos],[antes.rasters,antes.solidos],'MDT recortado e sólido não são tocados');
    assert.deepEqual(v.desenhos['DCE 1 A'],{variante:'recortada',soRecortada:true,brutaExcluida:true,recorte:true,receita:true});
    assert.deepEqual(v.desenhos['DCE 1'],antes.desenhos['DCE 1'],'o desenho de origem não muda');
    assert.deepEqual(v.lixeira,{titulo:'Excluir a Recortada e seus produtos',ligado:true},'na aba que sobrou a lixeira apaga a Recortada');
    assert.equal(v.recortar.ligado,false,'sem Bruta não há o que recortar de novo');
    assert.equal(v.desfazer.ligado,true,'o ↶ da barra da Cava fica ligado para voltar atrás');
    assert.deepEqual(v.desfazerDoApp,['cava2RawDeleted']);

    /* 3) o estado "só Recortada" vai para o projeto: gravar e reabrir não traz a aba Bruta de volta */
    await page.evaluate(async()=>{const C=CCMGISCava2,st=JSON.parse(JSON.stringify(C.snapshot()));C.restoreProjectState(st);await new Promise(r=>setTimeout(r,1200));});
    v=await ve();
    assert.deepEqual(v.abas.map(a=>a.replace('*','')),['bruta:Cava 1','bruta:DCE 1','recortada:DCE 1','recortada:DCE 1 A'],'depois de reabrir o estado gravado a Bruta excluída continua fora');
    assert.equal(v.desenhos['DCE 1 A'].brutaExcluida,true);

    /* 4) o ↶ da barra da Cava repõe a Bruta: aba, camada, grupo e desenho editável */
    await aba('DCE 1 A','recortada');
    assert.equal((await ve()).desfazer.ligado,true);
    await page.evaluate(()=>CCMGISCava2.frame().contentDocument.getElementById('b_desfazer').click());await page.waitForTimeout(900);
    v=await ve();
    assert.deepEqual(v.abas,['bruta:Cava 1','bruta:DCE 1','recortada:DCE 1','bruta:DCE 1 A*','recortada:DCE 1 A'],'a aba Bruta voltou, ativa');
    assert.deepEqual([v.camadas,v.grupos,v.rasters,v.solidos],[antes.camadas,antes.grupos,antes.rasters,antes.solidos],'camadas e grupos como antes');
    assert.deepEqual(v.desenhos['DCE 1 A'],{variante:'bruta',soRecortada:false,brutaExcluida:false,recorte:true,receita:true});
    assert.ok(v.aneis>0,'o desenho editável está de volta no motor');
    assert.deepEqual(v.desfazerDoApp,[]);

    /* 5) ✕ na Bruta e depois ✕ na Recortada que sobrou: a aba sai junto com os produtos */
    await x();await x();
    v=await ve();
    assert.match(dialogos.at(-1),/^Excluir a Recortada de “DCE 1 A”[\s\S]*a aba sai junto\./);
    assert.deepEqual(v.abas.map(a=>a.replace('*','')),['bruta:Cava 1','bruta:DCE 1','recortada:DCE 1'],'não sobra aba do desenho');
    assert.deepEqual([v.camadas,v.rasters,v.solidos],[['DCE 1 — Bruta','DCE 1 — Recortada'],antes.rasters.filter(n=>!n.startsWith('DCE 1 A')),['DCE 1 — Recortada']],'os produtos da revisão saíram; os do desenho de origem ficam');
    assert.ok(!('DCE 1 A' in v.desenhos),'o registro do desenho saiu');
    // dois Desfazer do app, na ordem inversa: volta a Recortada (aba só dela), depois a Bruta
    await desfazDoApp();
    v=await ve();
    assert.deepEqual(v.abas,['bruta:Cava 1','bruta:DCE 1','recortada:DCE 1','recortada:DCE 1 A*']);
    assert.deepEqual([v.rasters,v.solidos],[antes.rasters,antes.solidos],'o MDT recortado e o sólido voltaram');
    await desfazDoApp();
    v=await ve();
    assert.deepEqual(v.abas,['bruta:Cava 1','bruta:DCE 1','recortada:DCE 1','bruta:DCE 1 A*','recortada:DCE 1 A']);
    assert.deepEqual([v.camadas,v.rasters,v.solidos],[antes.camadas,antes.rasters,antes.solidos]);

    /* 6) desenho sem Recortada: o ✕ tira o desenho inteiro, e o Desfazer o repõe */
    await novo(1160);
    v=await ve();
    assert.ok(v.abas.includes('bruta:DCE 2*')&&v.camadas.includes('DCE 2 — Bruta'));
    await x();
    v=await ve();
    assert.doesNotMatch(dialogos.at(-1),/Recortada/,'sem Recortada a pergunta não fala dela');
    assert.ok(!v.abas.some(a=>a.includes('DCE 2'))&&!v.camadas.includes('DCE 2 — Bruta')&&!v.grupos.includes('DCE 2 — Bruta')&&!('DCE 2' in v.desenhos),'aba, camada, grupo e registro saíram');
    await desfazDoApp();
    v=await ve();
    assert.ok(v.abas.includes('bruta:DCE 2*')&&v.camadas.includes('DCE 2 — Bruta')&&v.grupos.includes('DCE 2 — Bruta')&&v.aneis>0,'o Desfazer repõe o desenho');

    /* 7) aba vazia: sai sem pergunta */
    await aba('Cava 1','bruta');
    const perguntas=dialogos.length;
    await x();
    v=await ve();
    assert.ok(!v.abas.some(a=>a.includes('Cava 1')),'a aba vazia saiu');
    assert.equal(dialogos.length,perguntas,'sem pergunta: não havia o que perder');
    assert.deepEqual(erros,[],'sem erro de página');
  }finally{await browser.close();await new Promise(ok=>servidor.close(ok));}
});
