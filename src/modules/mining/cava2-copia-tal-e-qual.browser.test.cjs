/* Aba Cava — COPIAR O LIMITE DE UM DESENHO COPIA O DESENHO TAL E QUAL (20/12/2026, print das 22h29:
   "quando eu copio, ele devia copiar tal e qual está no arquivo. Só que ele copia sem os retornos da
   rampa. E aí tem que fazer os retornos novamente"). No "＋ Nova › copiar linha de outro desenho", a
   linha de limite levava só o contorno: o desenho novo nascia sem rampa e sem retorno. Agora a linha
   de limite, para um desenho do mesmo tipo, leva o desenho inteiro (rampas, retornos, ajustes), como
   "Todas as linhas"; uma linha de dentro continua começando um desenho novo com os parâmetros do painel.
   Navegador (Chromium pelo Playwright) sobre dist/GeoMine.html — monte antes com
   `python3 -I -X utf8 tools/build.py`. Sem Playwright ou sem dist/ o teste é pulado. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const DIST=path.resolve(__dirname,'../../../dist/GeoMine.html');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
const pular=!playwright?'Playwright não está instalado':!fs.existsSync(DIST)?'dist/GeoMine.html não foi montado (tools/build.py)':false;

test('Cava: copiar a linha de limite para outro DCE leva rampa e retornos; linha de dentro leva só a linha',{skip:pular,timeout:420000},async()=>{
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
    await page.waitForTimeout(400);
    await page.evaluate(()=>{
      const cs=4,nc=250,nr=250,xll=600,yll=1600,z=new Float32Array(nc*nr).fill(100);
      const R={id:rid++,name:'MDT de teste',overlay:null,d:{nc,nr,cs,csy:cs,xll,yll,z,crs:S.workCRS,srcCRS:S.workCRS,native:true,resampled:1,srcDims:[nc,nr]},
        crs:S.workCRS,quantity:'elevation',unit:'m',visible:true,style:{mode:'hipso_hs',opacity:.8}};
      addProjectRaster(R);window.__mdt=R.id;
    });
    await page.evaluate(async()=>{CCMGISCava2.newDesign('pilha');await new Promise(r=>setTimeout(r,200));CCMGISCava2.chooseWorkMdt(window.__mdt);});
    // um DCE com rampa e um retorno marcado
    const origem=await page.evaluate(async()=>{
      const C=CCMGISCava2,W=C.frame().contentWindow,A=W.__api,D=C.frame().contentDocument,pausa=ms=>new Promise(r=>setTimeout(r,ms));await pausa(200);
      const o=A.objs.pilha;o.base=[{x:800,y:1800},{x:1300,y:1800},{x:1300,y:2300},{x:800,y:2300}];o.anc={x:1000,y:1800};
      const liga=D.getElementById('pilha_rampa_on');liga.checked=true;liga.dispatchEvent(new Event('change',{bubbles:true}));
      A.blocoAtivo='pilha';A.regen();await pausa(300);
      const c=A.objs.pilha.design.corredores.find(q=>!q.gancho&&q.centro?.length>3),m=c.centro[Math.floor(c.centro.length/2)];
      A.objs.pilha.retornos=[{x:m.x,y:m.y}];A.regen();await pausa(300);C.syncLayers();await pausa(900);
      const x=A.objs.pilha,d=x.design;
      return {nome:C.state.desenhos.find(q=>q.id===C.state.desenhoId).nome,retornos:x.retornos,corredores:d.corredores.length,ganchos:d.corredores.filter(q=>q.gancho).length,
        aneis:d.aneis.map(a=>a.P.length),vol:Math.round(d.vol)};
    });
    assert.ok(origem.corredores>0,'o desenho de origem tem rampa');
    assert.equal(origem.retornos.length,1);
    const copia=async(rotulo,destino)=>{
      await page.evaluate(()=>{const s=document.querySelector('#cava2NewDesign,select.cava2-new')||[...document.querySelectorAll('select')].find(q=>[...q.options].some(o=>o.value==='copia'));s.value='copia';s.dispatchEvent(new Event('change',{bubbles:true}));});
      await page.waitForSelector('#cava2CopiaLinha',{timeout:10000});
      await page.selectOption('#cava2CopiaLinha .c2cp-origem',{label:(await page.locator('#cava2CopiaLinha .c2cp-origem option').allTextContents()).find(t=>t.startsWith(origem.nome))});
      await page.waitForTimeout(500);
      await page.locator('#cava2CopiaLinha .c2cp-lista button',{hasText:rotulo}).first().click();
      const msg=await page.locator('#cava2CopiaLinha .c2cp-msg').textContent();
      await page.selectOption('#cava2CopiaLinha .c2cp-destino',destino);
      await page.locator('#cava2CopiaLinha .c2cp-ok').click();await page.waitForTimeout(1500);
      const r=await page.evaluate(()=>{const C=CCMGISCava2,A=C.frame().contentWindow.__api,x=A.objs.pilha,d=x.design;
        return {nome:C.state.desenhos.find(q=>q.id===C.state.desenhoId).nome,retornos:x.retornos||[],corredores:d?.corredores.length||0,ganchos:(d?.corredores||[]).filter(q=>q.gancho).length,
          aneis:(d?.aneis||[]).map(a=>a.P.length),vol:Math.round(d?.vol||0)};});
      return {...r,msg};
    };
    const tal=await copia('(limite)','pilha');
    assert.match(tal.msg,/tal e qual/,'a janela avisa que o limite copia o desenho inteiro');
    assert.notEqual(tal.nome,origem.nome,'a cópia é um desenho novo');
    assert.deepEqual({retornos:tal.retornos,corredores:tal.corredores,ganchos:tal.ganchos,aneis:tal.aneis,vol:tal.vol},
      {retornos:origem.retornos,corredores:origem.corredores,ganchos:origem.ganchos,aneis:origem.aneis,vol:origem.vol},'cópia do limite = desenho tal e qual, com os retornos');
    // uma linha de dentro (a primeira da lista depois de "Todas as linhas" que não é o limite) começa um desenho novo
    const dentro=await copia('Crista','pilha');
    assert.equal(dentro.retornos.length,0,'linha de dentro não leva retornos');
    assert.notDeepEqual(dentro.aneis,origem.aneis);
    assert.deepEqual(erros,[],'sem erro de página');
  }finally{await browser.close();await new Promise(ok=>servidor.close(ok));}
});
