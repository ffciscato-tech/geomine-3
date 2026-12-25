/* Aba Cava — SELECIONAR UMA LINHA NÃO DESENHA RAMPA (24/12/2026, print IMG_1187: "só quis selecionar a linha e ele
   desenhou a rampa"; antes, no mesmo dia: "quando eu clico em editar vértice ou berma, ele cria uma rampa").
   O ícone da continuação, ao lado do lápis, agia na hora sobre a linha selecionada; e, armado, continuava valendo
   depois de tocar em Editar: a linha tocada em seguida virava um bloco novo, com rampa. Aqui, com o toque de verdade:
     · tocar em Editar desarma a escolha: a linha tocada depois só fica selecionada, sem pergunta nenhuma;
     · o ícone da continuação, o de encerrar e a ✂ perguntam antes; recusar não muda nada e a linha continua selecionada;
     · aceitar faz o que sempre fez, e o desfazer devolve.
   Motor isolado no Chromium pelo Playwright; sem Playwright o teste é pulado. Só formas sintéticas. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
const FORMA=[[0,0],[600,0],[600,500],[0,500]];
const NA_PAGINA=`(()=>{
  window.T={};
  T.campo=(id,v)=>{const e=document.getElementById(id);if(!e)return;if(e.type==='checkbox')e.checked=v;else e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));};
  T.monta=(F,k)=>{for(const a of Object.keys(objs))if(a.includes('#'))delete objs[a];objs[k==='cava'?'pilha':'cava'].base=null;travaSk=null;congelada=null;
    Object.assign(objs[k],{base:F.map(v=>({x:1000+v[0],y:2000+v[1]})),anc:null,bermas:{},retornos:[],design:null});delete objs[k].prm;delete objs[k].idPartidaAtiva;sel=null;modoLinha=null;blocoAtivo=k;
    T.campo(k+'_nb',6);T.campo(k+'_berma',8);T.campo(k+'_face',k==='pilha'?33:55);T.campo(k+'_rampa_on',true);T.campo(k+'_rampa_larg',10);T.campo(k+'_rampa_raio',5);regen();
    vistaManual=false;ajustarVista();defineTool('editar');redesenha();T.k=k;T.antes=T.tudo();};
  T.tudo=()=>JSON.stringify(Object.keys(objs).filter(k=>objs[k].base).map(k=>[k,objs[k].base,objs[k].design?.aneis.map(a=>a.P.map(q=>[+q.x.toFixed(3),+q.y.toFixed(3)]))]));
  T.blocos=()=>Object.keys(objs).filter(k=>objs[k].base&&tipoDe(k)===T.k);
  // um ponto no meio de um lado reto da crista, longe dos vértices, dos + e da rampa
  T.naLinha=()=>{const an=objs[T.k].design.aneis;
    for(let i=Math.floor(an.length/2);i>1;i--){const P=an[i].P;let m=null;
      for(let j=0;j<P.length;j++){const a=P[j],b=P[(j+1)%P.length],l=Math.hypot(b.x-a.x,b.y-a.y);if(!m||l>m.l)m={l,x:a.x+(b.x-a.x)*.3,y:a.y+(b.y-a.y)*.3};}
      const s=W2S(m.x,m.y),r=cv.getBoundingClientRect();return {x:r.left+s[0],y:r.top+s[1],idx:i};}};
  T.botao=q=>{const b=botoesDeLado()?.[q],r=cv.getBoundingClientRect();return b&&{x:r.left+b.x,y:r.top+b.y};};
  T.estado=()=>({igual:T.tudo()===T.antes,blocos:T.blocos().length,sel:sel&&{alvo:sel.alvo,idx:sel.idx},armado:modoLinha,ferramenta,nota:!document.getElementById('cv_nota').hidden,rampas:T.blocos().filter(k=>objs[k].anc).length});
})()`;
test('Cava: selecionar uma linha não abre bloco nem rampa',{skip:playwright?false:'Playwright não está instalado',timeout:180000},async t=>{
  const browser=await playwright.chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:1200,height:860},hasTouch:true}),erros=[],perguntas=[];let resposta=false;
    page.on('pageerror',e=>erros.push(e.message));
    page.on('dialog',d=>{perguntas.push(d.message());(resposta?d.accept():d.dismiss()).catch(()=>{});});
    await page.setContent(fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8'),{waitUntil:'load'});
    await page.addScriptTag({path:path.join(__dirname,'../../../vendor/clipper.js')});
    await page.waitForFunction(()=>typeof acionaContinuacao==='function'&&window.__api);
    await page.evaluate(NA_PAGINA);
    const botao=async id=>{await page.evaluate(id=>document.getElementById(id).click(),id);await page.waitForTimeout(40);},
      linha=async()=>{const p=await page.evaluate(()=>T.naLinha());await page.touchscreen.tap(p.x,p.y);await page.waitForTimeout(80);return p.idx;},
      estado=()=>page.evaluate(()=>T.estado()),zera=async(k,r)=>{resposta=r;perguntas.length=0;await page.evaluate(([F,k])=>T.monta(F,k),[FORMA,k]);};
    for(const k of ['pilha','cava']){
      await t.test(k+': com a escolha armada, tocar em Editar volta a só selecionar',async()=>{
        for(const id of ['b_escolher','b_parar']){
          await zera(k,true);await botao(id);assert.ok((await estado()).armado,'o ícone arma a escolha');
          await botao('t_editar');const idx=await linha(),e=await estado();
          assert.equal(perguntas.length,0,'selecionar não pergunta nada');assert.equal(e.igual,true,'o desenho não muda');
          assert.equal(e.blocos,1);assert.deepEqual(e.sel,{alvo:k,idx});assert.equal(e.armado,null);
          assert.equal(e.nota,false,'o pedido de tocar na linha para continuar sai da tela');
        }
      });
      await t.test(k+': a continuação pergunta; recusar não muda nada e a linha fica selecionada',async()=>{
        for(const antes of [false,true]){                       // ícone com a linha já selecionada, e armado antes da linha
          await zera(k,false);let idx;
          if(antes){idx=await linha();await botao('b_escolher');}else{await botao('b_escolher');idx=await linha();}
          const e=await estado();assert.equal(perguntas.length,1);assert.match(perguntas[0],/bloco novo.*rampa/);
          assert.equal(e.igual,true);assert.equal(e.blocos,1);assert.deepEqual(e.sel,{alvo:k,idx});assert.equal(e.armado,null);
          await linha();assert.equal(perguntas.length,1,'depois de recusar, o toque seguinte só seleciona');
        }
      });
      await t.test(k+': aceitar continua as bermas, e o desfazer devolve',async()=>{
        await zera(k,true);await linha();await botao('b_escolher');
        let e=await estado();assert.equal(e.blocos,2);assert.equal(e.rampas,1,'a rampa do bloco novo começa no ponto tocado');
        await page.evaluate(()=>desfaz());e=await estado();assert.equal(e.igual,true);assert.equal(e.blocos,1);
      });
      await t.test(k+': a ✂ e o encerrar também perguntam antes',async()=>{
        await zera(k,false);await linha();const p=await page.evaluate(()=>T.botao('divide'));assert.ok(p,'a ✂ aparece junto da linha');
        await page.touchscreen.tap(p.x,p.y);await page.waitForTimeout(80);
        let e=await estado();assert.equal(perguntas.length,1);assert.match(perguntas[0],/Dividir o desenho/);assert.equal(e.igual,true);assert.ok(e.sel);
        await botao('b_parar');e=await estado();assert.equal(perguntas.length,2);assert.match(perguntas[1],/Encerrar o desenho/);assert.equal(e.igual,true);
        resposta=true;await page.touchscreen.tap(p.x,p.y);await page.waitForTimeout(80);assert.equal((await estado()).blocos,2,'aceita, a ✂ divide');
      });
    }
    assert.deepEqual(erros,[]);
  }finally{await browser.close();}
});
