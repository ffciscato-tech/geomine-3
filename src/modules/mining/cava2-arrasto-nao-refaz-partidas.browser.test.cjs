/* Aba Cava — O DESENHO QUE O ARRASTO DEIXOU É O QUE FICA NA TELA (20/12/2026, pedido do print
   IMG_1058: "sempre tenho que poder mexer os vértices"). Num desenho com rampa que parte de uma
   bancada, o arrasto aceito de um vértice gravava o desenho certo (lado congelado idêntico, talude
   na medida), mas o regen() seguinte refazia as partidas a partir das linhas "antes das partidas" —
   que o arrasto só transporta — e devolvia linhas sem o encaixe da rampa e fora da medida (medido
   no DCE 13: 12 de 12 arrastos com lado congelado e 8 de 8 sem). O arrasto agora grava o desenho
   com a versão corrente do traçado manual, e o regen o devolve como está.
   Navegador (Chromium pelo Playwright) sobre dist/GeoMine.html — monte antes com
   `python3 -I -X utf8 tools/build.py`. Sem Playwright ou sem dist/ o teste é pulado. Só formas sintéticas. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const DIST=path.resolve(__dirname,'../../../dist/GeoMine.html');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
const pular=!playwright?'Playwright não está instalado':!fs.existsSync(DIST)?'dist/GeoMine.html não foi montado (tools/build.py)':false;

test('Cava: depois de arrastar um vértice de bancada, o regen devolve o desenho do arrasto (com e sem lado congelado)',{skip:pular,timeout:420000},async()=>{
  const servidor=http.createServer((req,res)=>{res.setHeader('content-type','text/html; charset=utf-8');fs.createReadStream(DIST).pipe(res);});
  await new Promise(ok=>servidor.listen(0,'127.0.0.1',ok));
  const browser=await playwright.chromium.launch();
  try{
    const contexto=await browser.newContext({viewport:{width:1194,height:834},deviceScaleFactor:1,locale:'pt-BR'}),page=await contexto.newPage(),erros=[];
    page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept().catch(()=>{}));
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());
    await page.goto('http://127.0.0.1:'+servidor.address().port+'/');
    await page.waitForFunction(()=>window.GeoMineSessionAutosave?.state?.booted,null,{timeout:120000});
    await page.evaluate(()=>{GeoMineSessionAutosave.cancelRestore?.('teste');});
    await page.evaluate(()=>switchView('cava2'));
    await page.waitForFunction(()=>window.CCMGISCava2?.state?.ready&&CCMGISCava2.frame()?.contentWindow?.__api,null,{timeout:60000});
    await page.waitForTimeout(400);
    const r=await page.evaluate(async()=>{
      const C=CCMGISCava2,W=C.frame().contentWindow,A=W.__api,D=C.frame().contentDocument,pausa=ms=>new Promise(r=>setTimeout(r,ms));
      C.newDesign('pilha');await pausa(300);
      const o=A.objs.pilha;
      o.base=[[0,0],[150,-25],[310,-10],[450,40],[540,150],[560,290],[480,400],[330,450],[170,440],[40,380],[-40,260],[-50,110]].map(q=>({x:1000+q[0],y:2000+q[1]}));o.anc=null;
      const liga=D.getElementById('pilha_rampa_on');liga.checked=true;liga.dispatchEvent(new Event('change',{bubbles:true}));
      A.blocoAtivo='pilha';A.regen();await pausa(200);
      // a rampa passa a partir de uma bancada (rota R1 na 3ª linha), como no desenho do print
      const p=W.parametrosDe('pilha'),an0=A.objs.pilha.design.aneis,g=2,L=an0[an0.length-1-g].P,a=L[0],b=L[1];
      o.bermas={_rampas:{principal:false,itens:[{id:1,g,ponto:{x:a.x+(b.x-a.x)*.4,y:a.y+(b.y-a.y)*.4},opcoes:{rampaL:p.rampaL,rampaG:p.rampaG,raioMin:p.raioMin,dir:p.dir}}],proxima:2}};
      A.regen();await pausa(200);
      const conta=()=>A.objs.pilha.design.aneis.map(q=>q.P.length);
      const copia=()=>JSON.parse(JSON.stringify(A.objs.pilha.design.aneis.map(q=>q.P.map(v=>[v.x,v.y]))));
      const dif=(X,Y)=>{let m=0;for(let i=0;i<X.length;i++){if(X[i].length!==Y[i].length)return Infinity;for(let j=0;j<X[i].length;j++)m=Math.max(m,Math.hypot(X[i][j][0]-Y[i][j][0],X[i][j][1]-Y[i][j][1]));}return m;};
      const out={lances:A.objs.pilha.design.corredores.length,recortadas:A.objs.pilha.design.aneis.filter(q=>q.antesDasPartidas).length,casos:[]};
      const estado0=A.estadoAtual();
      for(const lado of [null,'dentro','fora']){
        A.aplicaEstado(estado0);A.regen();
        const an=A.objs.pilha.design.aneis,n=an.length;
        let idx=n-1-6;                         // uma linha do meio, acima da partida
        if(lado){A.sel={alvo:'pilha',idx,toque:{...an[idx].P[0]}};if(!W.planoDoLado(an,idx,lado))continue;W.alternaLadoCongelado(lado,true);idx=W.planoDoLado(A.objs.pilha.design.aneis,A.sel.idx,lado).anda;}
        const H=W.alcasDoAnel('pilha',idx,true);
        for(let h=0;h<H.length;h+=2){
          const q=H[h],antes=conta();
          const s=A.estadoAtual();
          let res;try{res=W.arrastaEdicaoLivre('pilha',idx,lado,q.si,{x:q.x,y:q.y},{x:q.x+1.5,y:q.y+1});}catch(e){res={ok:false,motivo:e.message};}
          if(res.ok){
            const doArrasto=copia(),v=A.objs.pilha.bermas._edicaoLivre;
            A.regen();
            out.casos.push({lado,h,manual:v.parametrico===false,versao:v.design.concordanciasDePartida,mudouNoRegen:dif(doArrasto,copia()),antes:antes.join(' '),depois:conta().join(' ')});
          }
          A.aplicaEstado(s);A.regen();
        }
      }
      return out;
    });
    assert.ok(r.lances>0&&r.recortadas>0,'o desenho tem uma rampa que parte da bancada e recorta as linhas');
    // (desde 23/12/2026 o arrasto refaz o desenho pela receita e não grava mais um traçado manual: vale para todos os aceitos)
    const aceitos=r.casos;
    assert.ok(aceitos.length>=12,'houve arrastos aceitos: '+aceitos.length);
    for(const l of [null,'dentro','fora'])assert.ok(aceitos.some(c=>c.lado===l),'inclusive com o lado '+l+' congelado');
    for(const c of aceitos)assert.ok(c.mudouNoRegen<1e-9,`o regen não pode mudar o desenho do arrasto: ${JSON.stringify(c)}`);
    assert.deepEqual(erros,[],'sem erro de página');
  }finally{await browser.close();await new Promise(ok=>servidor.close(ok));}
});
