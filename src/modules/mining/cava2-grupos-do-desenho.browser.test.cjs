/* Aba Cava — cada desenho novo nasce nos SEUS grupos da árvore de camadas (20/12/2026, print
   IMG_1051, projeto com as DCEs 1 A/1 B/1 C e a DCE 13: "a aba DCE 13 aparece nas camadas como
   DCE 1 C recortada"). A camada do desenho novo entrava "acima da camada selecionada" — que na aba
   Cava é quase sempre a do desenho anterior, a última criada —, e nascia DENTRO do grupo dele: a
   Bruta do segundo desenho ia para o "— Recortada" do primeiro. Regra de 22/11: cada desenho tem
   "<nome> — Bruta" e "<nome> — Recortada", os dois direto no grupo do tipo (PDE / Cava).
   Navegador (Chromium pelo Playwright) sobre dist/GeoMine.html — monte antes com
   `python3 -I -X utf8 tools/build.py`. Sem Playwright ou sem dist/ o teste é pulado. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const DIST=path.resolve(__dirname,'../../../dist/GeoMine.html');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
const pular=!playwright?'Playwright não está instalado':!fs.existsSync(DIST)?'dist/GeoMine.html não foi montado (tools/build.py)':false;

test('Cava: o segundo desenho, criado com a camada do primeiro selecionada, nasce nos próprios grupos (Bruta e Recortada)',{skip:pular,timeout:300000},async()=>{
  const servidor=http.createServer((req,res)=>{res.setHeader('content-type','text/html; charset=utf-8');fs.createReadStream(DIST).pipe(res);});
  await new Promise(ok=>servidor.listen(0,'127.0.0.1',ok));
  const browser=await playwright.chromium.launch();
  try{
    const contexto=await browser.newContext({viewport:{width:1194,height:834},hasTouch:true,deviceScaleFactor:1,locale:'pt-BR'}),page=await contexto.newPage(),erros=[];
    page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept().catch(()=>{}));
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());       // mapas de fundo não fazem parte do teste
    await page.goto('http://127.0.0.1:'+servidor.address().port+'/');
    await page.waitForFunction(()=>window.GeoMineSessionAutosave?.state?.booted,null,{timeout:120000});
    await page.evaluate(()=>{GeoMineSessionAutosave.cancelRestore?.('teste');});
    /* um MDT sintético (plano inclinado) para o recorte */
    await page.evaluate(()=>{
      const nc=420,nr=160,cs=5,xll=800,yll=1850,z=new Float32Array(nc*nr);
      for(let i=0;i<nr;i++)for(let j=0;j<nc;j++)z[i*nc+j]=100+0.03*j*cs+0.02*i*cs;
      S.workCRS='EPSG:31983';S.rasters.push({id:901,name:'MDT de teste',crs:S.workCRS,visible:true,d:{nc,nr,cs,xll,yll,nd:-9999,z}});
      try{stackSync();refreshUI();}catch(_){}
    });
    await page.evaluate(()=>switchView('cava2'));
    await page.waitForFunction(()=>window.CCMGISCava2?.state?.ready&&CCMGISCava2.frame()?.contentWindow?.__api,null,{timeout:60000});
    await page.waitForTimeout(500);
    await page.evaluate(()=>CCMGISCava2.chooseWorkMdt(901));

    const arvore=()=>page.evaluate(()=>{
      const grupo=id=>(S.groups||[]).find(g=>g.id===id),caminho=id=>{const out=[];let g=grupo(id),n=0;while(g&&n++<20){out.unshift(g.name);g=grupo(g.parentId);}return out.join(' › ')||'(raiz)';};
      const em=lista=>Object.fromEntries(lista.map(o=>[o.nome||o.name,caminho(o.groupId)]));
      return {camadas:em(S.layers),rasters:em(S.rasters),solidos:em(S.solidos||[]),grupos:S.groups.map(g=>caminho(g.id)).sort(),
        selecionada:(S.layers.find(L=>L.id===S.activeId)||{}).name||null};});
    const novo=dx=>page.evaluate(async dx=>{
      const C=CCMGISCava2,A=()=>C.frame().contentWindow.__api,pausa=ms=>new Promise(r=>setTimeout(r,ms));
      C.newDesign('pilha');await pausa(300);
      const o=A().objs.pilha;o.base=[{x:1000+dx,y:2000},{x:1400+dx,y:2000},{x:1400+dx,y:2300},{x:1000+dx,y:2300}];o.anc=null;
      A().blocoAtivo='pilha';A().regen();await pausa(200);C.syncLayers();await pausa(900);
    },dx);
    const corta=async()=>{const r=await page.evaluate(()=>CCMGISCava2.cutCurrent());await page.waitForTimeout(1500);return r;};

    await novo(0);
    assert.equal(await corta(),true,'recorte do primeiro desenho');
    let a=await arvore();
    assert.equal(a.camadas['DCE 1 — Bruta'],'PDE › DCE 1 — Bruta');
    assert.equal(a.camadas['DCE 1 — Recortada'],'PDE › DCE 1 — Recortada');
    // a situação do print: a camada selecionada é a do desenho anterior (a última criada)
    assert.equal(a.selecionada,'DCE 1 — Recortada','a camada selecionada na árvore é a Recortada do primeiro desenho');

    await novo(600);
    a=await arvore();
    assert.equal(a.camadas['DCE 2 — Bruta'],'PDE › DCE 2 — Bruta','a Bruta do segundo desenho no grupo dela, e não dentro do grupo do primeiro');
    assert.equal(await corta(),true,'recorte do segundo desenho');
    a=await arvore();
    assert.deepEqual(a.camadas,{'DCE 1 — Bruta':'PDE › DCE 1 — Bruta','DCE 1 — Recortada':'PDE › DCE 1 — Recortada',
      'DCE 2 — Bruta':'PDE › DCE 2 — Bruta','DCE 2 — Recortada':'PDE › DCE 2 — Recortada'});
    assert.deepEqual(a.grupos,['PDE','PDE › DCE 1 — Bruta','PDE › DCE 1 — Recortada','PDE › DCE 2 — Bruta','PDE › DCE 2 — Recortada'],
      'os quatro subgrupos direto no grupo do tipo, nenhum dentro de outro');
    for(const [nome,onde] of [...Object.entries(a.rasters),...Object.entries(a.solidos)]){
      const m=/^(DCE \d+) — /.exec(nome);
      if(m)assert.equal(onde,`PDE › ${m[1]} — Recortada`,`"${nome}" no grupo Recortada do próprio desenho`);
    }
    assert.deepEqual(erros,[],'sem erro de página');
  }finally{await browser.close();await new Promise(ok=>servidor.close(ok));}
});
