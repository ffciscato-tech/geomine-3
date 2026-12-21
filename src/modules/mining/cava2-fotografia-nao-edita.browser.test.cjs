/* Aba Cava — FOTOGRAFAR O PROJETO NÃO É EDITAR (21/12/2026, "O comando abrir no iPad nao esta
   abrindo nada"). Com um desenho na aba Cava, cada fotografia do projeto (projectData) republicava o
   desenho e o redesenho da camada contava como edição: a cópia de retomada fotografava, via o projeto
   "mudar" e recomeçava sem parar (≈2 "edições" por segundo com o GeoMine parado), e o Abrir do Google
   Drive — que desiste quando o projeto muda durante a escolha do arquivo — nunca abria nada.
   Navegador (Chromium pelo Playwright) sobre dist/GeoMine.html — monte antes com
   `python3 -I -X utf8 tools/build.py`. Sem Playwright ou sem dist/ o teste é pulado. Só formas sintéticas. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const DIST=path.resolve(__dirname,'../../../dist/GeoMine.html');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
const pular=!playwright?'Playwright não está instalado':!fs.existsSync(DIST)?'dist/GeoMine.html não foi montado (tools/build.py)':false;

test('Cava: com um desenho aberto e o GeoMine parado, o projeto não "muda" sozinho; uma edição de verdade continua contando',{skip:pular,timeout:240000},async()=>{
  const servidor=http.createServer((req,res)=>{res.setHeader('content-type','text/html; charset=utf-8');fs.createReadStream(DIST).pipe(res);});
  await new Promise(ok=>servidor.listen(0,'127.0.0.1',ok));
  const browser=await playwright.chromium.launch();
  try{
    const contexto=await browser.newContext({viewport:{width:1194,height:834},hasTouch:true,deviceScaleFactor:1,locale:'pt-BR'}),page=await contexto.newPage(),erros=[];
    page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept().catch(()=>{}));
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());
    await page.goto('http://127.0.0.1:'+servidor.address().port+'/');
    await page.waitForFunction(()=>window.GeoMineSessionAutosave?.state?.booted,null,{timeout:120000});
    await page.evaluate(()=>{GeoMineSessionAutosave.cancelRestore?.('teste');});
    await page.evaluate(()=>switchView('cava2'));
    await page.waitForFunction(()=>window.CCMGISCava2?.state?.ready&&CCMGISCava2.frame()?.contentWindow?.__api,null,{timeout:60000});
    await page.evaluate(async()=>{
      const C=CCMGISCava2,W=C.frame().contentWindow,A=W.__api,pausa=ms=>new Promise(r=>setTimeout(r,ms));
      C.newDesign('pilha');await pausa(300);
      A.objs.pilha.base=[[0,0],[150,-25],[310,-10],[450,40],[540,150],[560,290],[480,400],[330,450],[170,440],[40,380],[-40,260],[-50,110]].map(q=>({x:1000+q[0],y:2000+q[1]}));A.objs.pilha.anc=null;
      A.blocoAtivo='pilha';A.regen();await pausa(2500);
    });
    const versao=()=>page.evaluate(()=>GeoMineSessionAutosave.state.version);
    const linhas=await page.evaluate(()=>S.layers.filter(l=>l._cava2DesignId).reduce((s,l)=>s+l.features.length,0));
    assert.ok(linhas>5,'o desenho foi publicado nas camadas ('+linhas+' feições)');
    // parado: nem as fotografias pedidas à mão nem a cópia de retomada contam como edição
    const v0=await versao();
    await page.evaluate(()=>{for(let i=0;i<5;i++)projectData();});
    await page.waitForTimeout(6000);
    assert.equal(await versao(),v0,'o projeto mudou sozinho com o GeoMine parado');
    // edição de verdade: a base muda, o desenho é republicado e a alteração conta
    await page.evaluate(async()=>{
      const A=CCMGISCava2.frame().contentWindow.__api,b=A.objs.pilha.base;b[3]={x:b[3].x+30,y:b[3].y-20};A.regen();
      await new Promise(r=>setTimeout(r,1500));projectData();
    });
    assert.ok(await versao()>v0,'a edição do desenho deixou de contar como alteração do projeto');
    // e depois dela volta a ficar parado
    await page.waitForTimeout(3000);const v1=await versao();await page.waitForTimeout(5000);
    assert.equal(await versao(),v1,'depois da edição o projeto voltou a mudar sozinho');
    assert.deepEqual(erros,[],'erros de página');
  }finally{await browser.close();servidor.close();}
});
