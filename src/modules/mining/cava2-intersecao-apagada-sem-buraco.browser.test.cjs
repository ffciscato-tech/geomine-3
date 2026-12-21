/* Aba Cava — INTERSEÇÃO APAGADA NÃO DEIXA BURACO NA RECORTADA (20/12/2026, print IMG_1059, com dois
   buracos circulados na superfície recortada: "esses buracos que ficaram no meio da feição do DCE foi
   porque eu apaguei a intersecção. Quando eu apagar a intersecção, é sinal que eu não quero que ela
   apareça. Então não pode fazer nada ali, não pode deixar um buraco, tem que deixar como se fosse
   normal"). É o requisito de 22/11 ("essas pequenas intersecções se eu apagá-las o desenho bruto deve
   ser mantido"): no Recortar, `GeoMineCavaTerrain.faces` + `heal` devolvem ao desenho a região cortada
   que a linha apagada delimitava. A chamada tinha saído do Recortar na versão publicada em 08/12 — o
   motor continuava testado em cava2-terrain-contact.test.cjs, mas ninguém mais o chamava.

   Forma sintética: pilha de base quadrada sobre um plano inclinado com dois morrinhos que furam a
   berma do primeiro banco (lado norte, longe da rampa). Cada morrinho gera um laço de interseção
   que atravessa a crista e o pé. Apagado o laço (na Bruta, ou na Recortada) e recortado de novo:
   a superfície recortada fica na cota do projeto, sem célula vazia; a crista e o pé passam inteiros;
   o sólido não muda (ali o projeto está por baixo do terreno, sem material); e o laço que NÃO foi
   apagado continua cortando como antes.

   Navegador (Chromium pelo Playwright) sobre dist/GeoMine.html — monte antes com
   `python3 -I -X utf8 tools/build.py`. Sem Playwright ou sem dist/ o teste é pulado. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const DIST=path.resolve(__dirname,'../../../dist/GeoMine.html');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
const pular=!playwright?'Playwright não está instalado':!fs.existsSync(DIST)?'dist/GeoMine.html não foi montado (tools/build.py)':false;

test('Cava: interseção apagada (na Bruta ou na Recortada) — o próximo Recortar não deixa buraco, as linhas passam inteiras e o sólido não muda',{skip:pular,timeout:420000},async()=>{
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
    await page.evaluate(()=>switchView('cava2'));
    await page.waitForFunction(()=>window.CCMGISCava2?.state?.ready&&CCMGISCava2.frame()?.contentWindow?.__api,null,{timeout:60000});
    await page.waitForTimeout(400);

    /* MDT de 1 m (x 800–1300, y 2000–2300): plano 100 + 0,02·(x − 1000) e dois morrinhos (σ 4,5 m) com o
       cume 4,2 m acima da berma do primeiro banco, no meio dela, no lado norte da base (x 1100–1220,
       y 2100–2220). A cota de trabalho da pilha nasce na menor cota redonda do MDT (100): a base fica
       por baixo do terreno e o contato principal corre no primeiro talude, como num DCE de verdade. */
    const cena=await page.evaluate(async()=>{
      const pausa=ms=>new Promise(r=>setTimeout(r,ms));
      const C=CCMGISCava2,A=()=>C.frame().contentWindow.__api,par=A().parametrosDe('pilha');
      const recuo=par.banco/Math.tan(par.face*Math.PI/180),yBerma=2220-recuo-par.berma/2,zBerma=100+par.banco;
      const plano=x=>100+0.02*(x-1000);
      const morros=[1135,1180].map(x=>({x,y:yBerma,h:zBerma-plano(x)+4.2,s:4.5}));
      const cs=1,nc=500,nr=300,xll=800,yll=2000,z=new Float32Array(nc*nr);
      for(let row=0;row<nr;row++)for(let col=0;col<nc;col++){
        const x=xll+(col+.5)*cs,y=yll+(nr-row-.5)*cs;let v=plano(x);
        for(const m of morros)v+=m.h*Math.exp(-((x-m.x)**2+(y-m.y)**2)/(2*m.s*m.s));
        z[row*nc+col]=v;
      }
      const R={id:rid++,name:'MDT de teste',overlay:null,d:{nc,nr,cs,csy:cs,xll,yll,z,crs:S.workCRS,srcCRS:S.workCRS,native:true,resampled:1,srcDims:[nc,nr]},
        crs:S.workCRS,quantity:'elevation',unit:'m',visible:true,style:{mode:'hipso_hs',opacity:.8}};
      addProjectRaster(R);
      const d=C.newDesign('pilha');await pausa(200);C.chooseWorkMdt(R.id);await pausa(200);
      const o=A().objs.pilha;o.base=[{x:1100,y:2100},{x:1220,y:2100},{x:1220,y:2220},{x:1100,y:2220}];o.anc=null;
      A().blocoAtivo='pilha';A().regen();await pausa(300);C.syncLayers();await pausa(900);
      return {morros,zBerma,baseZ:C.state.desenhos.find(q=>q.id===d.id).baseZ,berma:par.berma,
        bancos:(o.design?.aneis||[]).filter(a=>a.tp==='crista').length};
    });
    assert.equal(cena.baseZ,100,'a base da pilha fica na cota 100 (o teste posiciona os morrinhos por ela)');
    assert.ok(cena.bancos>=2,'a pilha tem pelo menos dois bancos');

    /* medidas do desenho ATIVO: laços de interseção em volta de cada morrinho, comprimento de crista e pé
       dentro de um disco de 6 m, e células vazias / cota da superfície recortada num disco de 2,5 m */
    const mede=()=>page.evaluate(({morros,zBerma})=>{
      const C=CCMGISCava2,id=C.state.desenhoId,d=C.state.desenhos.find(q=>q.id===id);
      const bruta=S.layers.find(l=>l._cava2DesignId===id),rec=S.layers.find(l=>l._cava2CutSnapshotOf===id&&l.features.some(f=>f.props?.ELEMENTO==='Interseção'));
      const noDisco=(L,el,m,R)=>{let s=0;for(const f of L?.features||[]){if(f.props?.ELEMENTO!==el)continue;const P=f.geom;
        for(let i=1;i<P.length;i++){const n=Math.max(1,Math.ceil(Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1])/.05));
          for(let k=0;k<n;k++){const t=(k+.5)/n,x=P[i-1][0]+t*(P[i][0]-P[i-1][0]),y=P[i-1][1]+t*(P[i][1]-P[i-1][1]);
            if(Math.hypot(x-m.x,y-m.y)<=R)s+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1])/n;}}}return +s.toFixed(2);};
      const lacos=(L,m)=>(L?.features||[]).filter(f=>f.props?.ELEMENTO==='Interseção'&&f.geom.every(p=>Math.hypot(p[0]-m.x,p[1]-m.y)<15)).length;
      const r=S.rasters.filter(q=>q.src?.kind==='cava2-clipped'&&q.src.designId===id).at(-1),g=r?.d;
      const at=(x,y)=>{if(!g)return NaN;const c=Math.floor((x-g.xll)/g.cs),row=g.nr-1-Math.floor((y-g.yll)/(g.csy||g.cs));return c<0||row<0||c>=g.nc||row>=g.nr?NaN:g.z[row*g.nc+c];};
      return {desenho:d.nome,variante:d.variante,apagados:(d.contatosApagados||[]).map(q=>q.em),volume:g?.cutVolume?.volume??null,
        morros:morros.map(m=>{let n=0,vazias=0,desvio=0;
          for(let x=m.x-2.5;x<=m.x+2.5;x+=.25)for(let y=m.y-2.5;y<=m.y+2.5;y+=.25){if(Math.hypot(x-m.x,y-m.y)>2.5)continue;n++;
            const v=at(x,y);if(!Number.isFinite(v))vazias++;else desvio=Math.max(desvio,Math.abs(v-zBerma));}
          return {lacosBruta:lacos(bruta,m),lacosRecortada:lacos(rec,m),celulas:n,vazias,desvio:+desvio.toFixed(3),
            cristaBruta:noDisco(bruta,'Crista',m,6),cristaRecortada:noDisco(rec,'Crista',m,6),peBruta:noDisco(bruta,'Pé',m,6),peRecortada:noDisco(rec,'Pé',m,6)};})};
    },cena);
    const corta=async()=>{const r=await page.evaluate(async()=>{try{return await CCMGISCava2.cutCurrent();}catch(e){return 'ERRO '+e.message;}});await page.waitForTimeout(1200);return r;};
    // apaga, como a borracha da tela faz, o laço de interseção em volta do morrinho i na camada pedida
    const apaga=(i,onde)=>page.evaluate(({m,onde})=>{
      const id=CCMGISCava2.state.desenhoId;
      const L=onde==='recortada'?S.layers.find(l=>l._cava2CutSnapshotOf===id&&l.features.some(f=>f.props?.ELEMENTO==='Interseção')):S.layers.find(l=>l._cava2DesignId===id);
      const antes=L.features.length;
      L.features=L.features.filter(f=>!(f.props?.ELEMENTO==='Interseção'&&f.geom.every(p=>Math.hypot(p[0]-m.x,p[1]-m.y)<15)));
      drawLayer(L);return antes-L.features.length;
    },{m:cena.morros[i],onde});
    const perto=(a,b,tol,msg)=>assert.ok(Math.abs(a-b)<=tol,`${msg}: ${a} × ${b}`);

    /* 1) primeiro recorte: os dois morrinhos furam a superfície e cortam a crista e o pé */
    assert.equal(await corta(),true,'primeiro recorte');
    const m1=await mede();
    assert.equal(m1.variante,'recortada');
    for(const [i,m] of m1.morros.entries()){
      assert.equal(m.lacosRecortada,1,`morrinho ${i+1}: um laço de interseção na Recortada`);
      assert.equal(m.lacosBruta,1,`morrinho ${i+1}: o mesmo laço na Bruta`);
      assert.equal(m.vazias,m.celulas,`morrinho ${i+1}: a superfície recortada tem o buraco do morrinho`);
      assert.ok(m.cristaBruta>8&&m.peBruta>8,`morrinho ${i+1}: a crista e o pé do desenho passam pelo disco (${m.cristaBruta} m e ${m.peBruta} m)`);
      assert.ok(m.cristaRecortada<m.cristaBruta-2&&m.peRecortada<m.peBruta-2,`morrinho ${i+1}: no primeiro recorte o laço corta a crista e o pé`);
    }
    assert.ok(m1.volume>0,'o recorte tem volume');

    /* 2) apaga o laço do morrinho 1 na Bruta e recorta de novo (vira a revisão "A") */
    await page.evaluate(()=>CCMGISCava2.selectVariant('bruta'));await page.waitForTimeout(600);
    assert.equal(await apaga(0,'bruta'),1,'a borracha tirou um laço da Bruta');
    await page.evaluate(()=>CCMGISCava2.syncLayers());await page.waitForTimeout(900);
    assert.deepEqual((await mede()).apagados,['previa'],'a interseção apagada na Bruta fica registrada no desenho');
    assert.equal(await corta(),true,'segundo recorte');
    const m2=await mede();
    assert.match(m2.desenho,/ A$/,'o segundo recorte é a revisão A');
    const a=m2.morros[0],b=m2.morros[1];
    assert.equal(a.lacosRecortada,0,'o laço apagado não volta na Recortada');
    assert.equal(a.vazias,0,'onde a interseção foi apagada a superfície recortada NÃO tem buraco');
    assert.ok(a.desvio<=.1,`ali a superfície fica na cota do projeto (desvio de ${a.desvio} m)`);
    perto(a.cristaRecortada,a.cristaBruta,.4,'a crista passa inteira onde a interseção foi apagada');
    perto(a.peRecortada,a.peBruta,.4,'o pé passa inteiro onde a interseção foi apagada');
    assert.equal(b.lacosRecortada,1,'o laço que não foi apagado continua na Recortada');
    assert.equal(b.vazias,b.celulas,'e continua cortando: o buraco dele fica');
    assert.ok(b.cristaRecortada<b.cristaBruta-2,'a crista continua cortada no laço que ficou');
    perto(m2.volume,m1.volume,m1.volume*1e-9,'o sólido não muda: ali o projeto está por baixo do terreno');

    /* 3) apaga o outro laço na RECORTADA e recorta dali mesmo (revisão "B") */
    assert.equal(await apaga(1,'recortada'),1,'a borracha tirou um laço da Recortada');
    assert.equal(await corta(),true,'terceiro recorte');
    const m3=await mede();
    assert.match(m3.desenho,/ B$/,'o terceiro recorte é a revisão B');
    assert.deepEqual(m3.apagados.slice().sort(),['previa','recortada'],'as duas interseções apagadas seguem registradas, com a origem de cada uma');
    for(const [i,m] of m3.morros.entries()){
      assert.equal(m.lacosRecortada,0,`morrinho ${i+1}: sem laço na Recortada`);
      assert.equal(m.vazias,0,`morrinho ${i+1}: sem buraco`);
      assert.ok(m.desvio<=.1,`morrinho ${i+1}: superfície na cota do projeto (desvio de ${m.desvio} m)`);
      perto(m.cristaRecortada,m.cristaBruta,.4,`morrinho ${i+1}: crista inteira`);
      perto(m.peRecortada,m.peBruta,.4,`morrinho ${i+1}: pé inteiro`);
    }
    perto(m3.volume,m1.volume,m1.volume*1e-9,'o sólido continua o mesmo');
    assert.deepEqual(erros,[],'sem erro de página');
  }finally{await browser.close();await new Promise(ok=>servidor.close(ok));}
});
