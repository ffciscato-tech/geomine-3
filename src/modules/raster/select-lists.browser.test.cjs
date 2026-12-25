// Listas de opções no formato do GeoMine, nunca a do aparelho (25/12/2026: "Sim, pode passar as listas para o formato do GeoMine").
// O componente está em missing-originals.js (abrirEscolha/protegerCampos). Só dados sintéticos.
// Roda sobre dist/GeoMine.html (python3 -I -X utf8 tools/build.py), ou sobre GEOMINE_PAGINA. FOTOS=pasta grava as telas.
//   · no iPad toda lista da página abre a do GeoMine, com as mesmas opções (uma lista nova que escape falha aqui);
//   · a calculadora de campos, de várias linhas: no iPad abre a do GeoMine e insere uma vez; no computador fica à mostra, como era;
//   · as listas da aba Cava, que é outro documento, e as que um comando cria na hora.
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
  const p=await c.newPage(),erros=[];p.on('pageerror',e=>erros.push(e.message));p.on('dialog',d=>d.accept().catch(()=>{}));
  if(aparelho.hasTouch)await p.addInitScript(()=>{delete window.showSaveFilePicker;delete window.showOpenFilePicker;});
  await p.goto('http://127.0.0.1:'+srv.address().port+'/');
  await p.waitForFunction(()=>window.GeoMineSessionAutosave?.state?.booted&&window.GeoMineWorkspaceResume?.state?.ready,null,{timeout:90000});
  await p.evaluate(tema=>{if(document.body.classList.contains('light')!==(tema==='light'))document.getElementById('a3ThemeToggle').click();},tema);
  return {c,p,erros};
}
const foto=(p,nome)=>process.env.FOTOS?p.screenshot({path:path.join(process.env.FOTOS,nome+'.png')}):null;
const ESCOLHA='.gm-tiff-picker',OPCAO=ESCOLHA+' .gm-tiff-option';
const calculadora=p=>p.evaluate(()=>{const L={id:991,name:'Furos',gtype:'point',visible:true,crs:S.workCRS,features:[{type:'Feature',properties:{COTA:1,NOME:'a'},geometry:{type:'Point',coordinates:[680000,7500000]}}],fields:[{name:'COTA',type:'number'},{name:'NOME',type:'string'}]};
  S.layers.push(L);document.getElementById('attrBody').dataset.lid=String(L.id);window.canEditLayer=()=>true;abreCalculadoraCampo();return !!document.getElementById('fcListaCampos');});

test('iPad: toda lista da página abre no formato do GeoMine, com as mesmas opções',pula,async()=>{
  const {c,p}=await abre(IPAD);
  try{
    const r=await p.evaluate(async()=>{
      const fora=[],T=[...document.querySelectorAll('select')],quadro=()=>new Promise(o=>requestAnimationFrame(()=>requestAnimationFrame(o)));let volta=[];
      for(const s of T){
        for(const [e,css] of volta)e.style.cssText=css;volta=[];
        // o campo aparece no próprio lugar, com os painéis em volta dele abertos
        const mostra=()=>{for(let e=s;e&&e!==document.body;e=e.parentElement){const C=getComputedStyle(e);if(e.hidden)e.hidden=false;if(e.tagName==='DETAILS')e.open=true;
          if(C.display==='none'||C.visibility==='hidden'){volta.push([e,e.style.cssText]);e.style.setProperty('display',e===s?'inline-block':'block','important');e.style.setProperty('visibility','visible','important');}}};
        mostra();await quadro();mostra();   // (há painel que o próprio comando esconde de novo)
        const botao=s.id==='prRasterSel'?document.getElementById('gmPrRasterOpen'):s.dataset.gmProtegido?s.parentElement.querySelector('.gm-escolha-abrir'):s.dataset.alagisLithoVisual||s.id==='drenTipo'?null:s;
        if(!botao)continue;s.disabled=botao.disabled=false;botao.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,detail:1}));
        const q=document.querySelector('.gm-tiff-picker'),n=q?.querySelectorAll('.gm-tiff-option').length,espera=[...s.options].filter(o=>!o.hidden&&!o.closest('optgroup[hidden]')).length;
        if(botao===s||n!==espera)fora.push({lista:s.id||s.className,n:n??null,espera,desligada:s.matches(':disabled'),aVista:botao.getClientRects().length});q?.querySelector('.gm-tiff-x').click();
      }
      return {total:T.length,fora};
    });
    assert.ok(r.total>250,'listas na página: '+r.total);assert.deepEqual(r.fora,[]);
  }finally{await c.close();}
});

for(const tema of ['light','dark'])test('iPad, tema '+tema+': as listas da calculadora de campos abrem no formato do GeoMine e inserem na expressão',pula,async()=>{
  const {c,p,erros}=await abre(IPAD,tema);
  try{
    assert.ok(await calculadora(p));await p.waitForTimeout(150);
    await p.evaluate(()=>{window.__nat=[];for(const t of ['mousedown','focusin'])window.addEventListener(t,e=>{if(e.target.localName==='select'&&!e.defaultPrevented)window.__nat.push(t);});});
    let texto='';
    for(const [id,parte,entra] of [['fcListaCampos','COTA','"COTA"'],['fcListaGeo','$ID','$ID'],['fcListaFn','',null]]){
      await p.locator('[data-gm-abrir="'+id+'"]').tap();await p.waitForSelector(ESCOLHA);await p.waitForTimeout(100);
      if(id==='fcListaCampos')await foto(p,'calculadora_ipad_'+tema);
      assert.equal(await p.locator(OPCAO).count(),await p.evaluate(id=>document.getElementById(id).options.length,id));
      assert.equal(await p.inputValue('#fcExpr'),texto,'nada entra antes da escolha');
      const o=parte?p.locator(OPCAO).filter({hasText:parte}).first():p.locator(OPCAO).nth(1);await o.tap();await p.waitForTimeout(80);
      texto+=entra??await p.evaluate(id=>document.getElementById(id).value,id);assert.equal(await p.inputValue('#fcExpr'),texto,id+': entra uma vez');assert.equal(await p.locator(ESCOLHA).count(),0);
    }
    // a mesma opção de novo também entra
    await p.locator('[data-gm-abrir="fcListaCampos"]').tap();await p.locator(OPCAO).filter({hasText:'COTA'}).first().tap();await p.waitForTimeout(80);assert.equal(await p.inputValue('#fcExpr'),texto+'"COTA"');
    assert.deepEqual(await p.evaluate(()=>window.__nat),[],'o Safari não recebeu nada que abriria a lista dele');assert.deepEqual(erros,[]);
  }finally{await c.close();}
});

test('computador: as listas da calculadora continuam à mostra, e o clique insere',pula,async()=>{
  const {c,p,erros}=await abre(MESA);
  try{
    assert.ok(await calculadora(p));await p.waitForTimeout(150);assert.equal(await p.evaluate(()=>document.getElementById('fcListaCampos').dataset.gmProtegido),undefined);
    const r=await p.locator('#fcListaCampos').boundingBox();assert.ok(r.height>60);await p.mouse.click(r.x+30,r.y+10);
    assert.match(await p.inputValue('#fcExpr'),/^"[^"]+"$/);assert.equal(await p.locator(ESCOLHA).count(),0);assert.deepEqual(erros,[]);
  }finally{await c.close();}
});

for(const [nome,aparelho] of [['iPad',IPAD],['computador',MESA]])test(nome+': listas da aba Cava e lista criada por um comando',pula,async()=>{
  const {c,p,erros}=await abre(aparelho),toca=q=>nome==='iPad'?q.tap():q.click();
  try{
    await p.evaluate(()=>{const d=document.createElement('div');d.id='provaLista';d.style.cssText='position:fixed;left:300px;top:200px;z-index:15500;background:var(--panel)';d.innerHTML='<select id="provaA"><option>Areia</option><option>Brita</option></select>';document.body.append(d);});
    await p.waitForTimeout(150);await toca(p.locator('[data-gm-abrir="provaA"]'));await toca(p.locator(OPCAO).nth(1));assert.equal(await p.inputValue('#provaA'),'Brita');await p.evaluate(()=>document.getElementById('provaLista').remove());
    await p.evaluate(()=>window.CCMGISCava2.open());let q=null;
    for(let i=0;i<60&&!q;i++){for(const f of p.frames())if(await f.evaluate(()=>typeof arrastaEdicaoLivre==='function').catch(()=>false))q=f;await p.waitForTimeout(150);}
    assert.ok(q,'a Cava abriu');
    await q.evaluate(()=>{for(const id of ['cava_rampa_dir','ccmgis_mdt'])for(let e=document.getElementById(id);e&&e!==document.body;e=e.parentElement){if(e.tagName==='DETAILS')e.open=true;if(getComputedStyle(e).display==='none')e.style.setProperty('display','block','important');}window.__av=[];document.getElementById('cava_rampa_dir').addEventListener('change',()=>window.__av.push('change'));});
    await p.waitForTimeout(300);
    for(const id of ['cava_rampa_dir','ccmgis_mdt'])assert.equal(await q.evaluate(id=>document.getElementById(id).dataset.gmProtegido,id),'1',id);
    await q.evaluate(()=>document.querySelector('[data-gm-abrir="cava_rampa_dir"]').click());assert.equal(await q.locator(OPCAO).count(),2);await foto(p,'cava_lista_'+nome);
    const antes=await q.evaluate(()=>document.getElementById('cava_rampa_dir').value);await toca(q.locator(OPCAO+'[aria-pressed=false]').first());
    assert.notEqual(await q.evaluate(()=>document.getElementById('cava_rampa_dir').value),antes);assert.deepEqual(await q.evaluate(()=>window.__av),['change']);assert.deepEqual(erros,[]);
  }finally{await c.close();}
});
