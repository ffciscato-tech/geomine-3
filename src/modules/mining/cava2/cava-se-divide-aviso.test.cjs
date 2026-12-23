/* Aba Cava — a cava (ou a pilha) que se divide em duas segue só na parte maior. Isso passava sem aviso, e a fatia, a
   seção e a Recortada davam volumes diferentes nesse trecho. O aviso tem de aparecer com as duas partes e não pode
   aparecer numa forma inteira. Motor isolado no Chromium pelo Playwright; sem Playwright o teste é pulado. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
test('Cava: avisa quando se divide e um dos lados para',{skip:playwright?false:'Playwright não está instalado',timeout:120000},async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:1100,height:800}}),erros=[];page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept().catch(()=>{}));
    await page.setContent(fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8'),{waitUntil:'load'});await page.waitForFunction(()=>typeof ladoQueAcabou==='function'&&window.__api);
    const r=await page.evaluate(()=>{
      const formas={haltere:[[0,0],[300,0],[300,130],[500,130],[500,0],[760,0],[760,300],[500,300],[500,190],[300,190],[300,300],[0,300]],L:[[0,0],[500,0],[500,150],[150,150],[150,500],[0,500]],faixa:[[0,0],[900,0],[900,120],[0,120]],quadrado:[[0,0],[400,0],[400,400],[0,400]],cunha:[[0,0],[600,0],[600,260],[0,20]]},out={};
      for(const k of ['cava','pilha'])for(const [n,P] of Object.entries(formas))for(const rampa of [true,false]){
        const o=objs[k],l=document.getElementById(k+'_rampa_on');o.base=P.map(q=>({x:1000+q[0],y:2000+q[1]}));o.anc=null;o.bermas={};window.__api.blocoAtivo=k;
        l.checked=rampa;l.dispatchEvent(new Event('change',{bubbles:true}));regen();out[k+' '+n+(rampa?' com rampa':' sem rampa')]=o.design.avisos.filter(a=>/se divide/.test(a));}
      return out;
    });
    assert.deepEqual(erros,[]);
    for(const [caso,avisos] of Object.entries(r))assert.equal(avisos.length,/haltere/.test(caso)?1:0,caso+': '+avisos);
    assert.match(r['cava haltere com rampa'][0],/a cava se divide .* ha\) para nessa cota/);
  }finally{await browser.close();}
});
