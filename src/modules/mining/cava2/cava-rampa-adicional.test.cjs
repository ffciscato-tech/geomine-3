/* Aba Cava — SEGUNDA RAMPA NUMA BANCADA, EM QUALQUER FORMA (24/12/2026: "quando eu clico em editar vértice ou berma,
   ele cria uma rampa" · "tem que ser resolvido para todos os demais problemas da rampa" · "para todas as outras
   possíveis configurações, não somente para essa").
   O que este teste guarda, com uma rampa principal e uma segunda rampa posta em cada pé (pilha) ou crista (cava),
   em várias posições de várias formas:
     · A FERRAMENTA DE RAMPA VALE PARA UMA RAMPA: depois de iniciar a rampa ela volta para Editar, e o toque
       seguinte numa linha (para editar vértice ou berma) não cria outra rampa — com mouse e com o dedo;
     · SEM ATALHO RETO: atrás da saída, a reta de concordância não atravessa uma reentrância do contorno (antes,
       um lado de 100 a 440 m cortava o desenho e as linhas de dentro iam atrás);
     · O LANCE COMPLETA O COMPRIMENTO em volta de um bico (antes "rampa não cabe no perímetro", com 10,3 a 12 %);
     · A BANCADA É RECORTADA PELA PISTA em toda posição: sem a ponta de linha sem largura e sem o recorte que
       virava furo (antes, quase metade das posições de um octógono ficava com o talude uma largura de pista
       mais íngreme, ao acaso do arredondamento);
     · o que ainda não cabe é DITO: quando o talude ao lado de uma pista fica mais de 1 m apertado (um lance de
       uma rampa no mesmo trecho de um lance da outra, em outra bancada), o desenho traz o aviso com as cotas;
     · UM LANCE DA RAMPA PRINCIPAL POR CIMA DE UM LANCE DA SEGUNDA RAMPA, em outra bancada: a principal é traçada
       de novo sobre a segunda e as larguras se somam (antes a pista dela ficava uma largura fora do lugar, com
       o talude ao lado 4 a 10 m apertado — uma em cada quatro posições); as linhas de fora da linha de partida
       não mudam; apagar a segunda rampa e desfazer devolvem exatamente o desenho de antes;
     · recalcular e reabrir devolvem o mesmo desenho; o desenho gravado com o traçado antigo é refeito ao abrir.
   Motor isolado no Chromium pelo Playwright; sem Playwright o teste é pulado. Só formas sintéticas. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
const pula={skip:playwright?false:'Playwright não está instalado',timeout:420000};
const FORMAS={
  oct:[[0,120],[20,420],[180,620],[430,660],[620,520],[650,260],[480,40],[190,0]],
  ele:[[0,0],[600,0],[600,300],[330,300],[330,620],[0,620]],
  lobo:[[0,0],[620,0],[650,330],[540,420],[520,600],[460,690],[380,700],[310,640],[300,430],[60,400]],
  vale:[[0,0],[300,60],[600,0],[640,300],[560,330],[640,620],[320,560],[0,640],[70,320]],
};
async function abre(browser,opcoes={}){
  const page=await browser.newPage({viewport:{width:1200,height:860},...opcoes}),erros=[];
  page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept().catch(()=>{}));
  await page.setContent(fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8'),{waitUntil:'load'});
  await page.addScriptTag({path:path.join(__dirname,'../../../vendor/clipper.js')});
  await page.waitForFunction(()=>typeof arrastaEdicaoLivre==='function'&&window.__api);
  return {page,erros};
}
/* Dentro da página: monta a forma com a rampa principal e põe a segunda rampa na linha g (0 = limite), na
   fração (j+0,37)/N do perímetro dela. Devolve as medidas do desenho que ficou. */
const NA_PAGINA=`(()=>{
  window.T={};
  T.campo=(id,v)=>{const e=document.getElementById(id);if(!e)return;if(e.type==='checkbox')e.checked=v;else e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));};
  T.monta=(F,k)=>{for(const a of Object.keys(objs))if(a.includes('#'))delete objs[a];travaSk=null;congelada=null;
    Object.assign(objs[k],{base:F.map(v=>({x:1000+1.5*v[0],y:2000+1.5*v[1]})),anc:null,bermas:{},retornos:[],design:null});delete objs[k].prm;delete objs[k].idPartidaAtiva;sel=null;blocoAtivo=k;
    T.campo(k+'_nb',8);T.campo(k+'_berma',5);T.campo(k+'_face',k==='pilha'?33:55);T.campo(k+'_rampa_on',true);T.campo(k+'_rampa_larg',10);T.campo(k+'_rampa_raio',5);regen();ferramenta='editar';partidaParaMover=null;};
  T.linhas=k=>objs[k].design.aneis.map(L=>L.P.map(q=>({x:q.x,y:q.y})));
  T.afasta=(A,B)=>{let m=0;for(const q of A){const e=distAoAnel(B,q);if(e>m)m=e;}for(const q of B){const e=distAoAnel(A,q);if(e>m)m=e;}return m;};
  // lado reto de mais de 3 larguras de pista com o meio a mais de 4 larguras da linha de antes: o atalho
  T.atalho=(A,B,W)=>{let m=0;for(let i=0;i<A.length;i++){const a=A[i],b=A[(i+1)%A.length],l=Math.hypot(b.x-a.x,b.y-a.y);if(l<3*W)continue;const e=distAoAnel(B,{x:(a.x+b.x)/2,y:(a.y+b.y)/2});if(e>4*W&&l>m)m=l;}return m;};
  T.ponto=(k,g,j,N)=>{const an=objs[k].design.aneis,a=an[an.length-1-g],C=cumulativo(a.P);return pontoNoArco(a.P,C,C.at(-1)*(j+.37)/N);};
  T.poe=(F,k,g,j,N,confere)=>{T.monta(F,k);const D0=T.linhas(k),W=parametrosDe(k).rampaL,q=T.ponto(k,g,j,N);
    ferramenta='rampa';const ok=editaPartidaNoPonto({x:q.x,y:q.y},15/escala,false);ferramenta='editar';
    const c={g,j,ok};if(!ok)return c;
    const d=objs[k].design,pp=parametrosDe(k),it=objs[k].bermas._rampas.itens.at(-1),D1=T.linhas(k);
    c.lances=d.corredores.filter(x=>x.idPartida===it.id&&!x.gancho).map(x=>+(x.eixoL||0).toFixed(1));
    c.avisos=(d.avisos||[]).filter(s=>s.startsWith('R'+it.id+' · '));
    c.atalho=+Math.max(...D1.map((L,i)=>T.atalho(L,D0[i],W))).toFixed(0);
    c.faces=+(faltaNasFaces(d,pp)?.falta||0).toFixed(2);c.rampa=+rampaForaDaMedida(d,pp,k).falta.toFixed(2);
    c.invalido=d.aneis.some(a=>!anelDeBancadaValido(a.P)||areaAssinada(a.P)<=0||contornoSeCruza(a.P));
    c.versao=d.concordanciasDePartida;
    if(confere){regen();c.recalcula=+Math.max(...T.linhas(k).map((L,i)=>T.afasta(L,D1[i]))).toFixed(3);
      const E=estadoAtual();aplicaEstado(E);regen();c.reabre=+Math.max(...T.linhas(k).map((L,i)=>T.afasta(L,D1[i]))).toFixed(3);}
    return c;};
  // a segunda rampa na linha g e o que acontece com a principal; depois apaga a segunda e desfaz
  T.sobre=(F,k,g,j)=>{T.monta(F,k);const D0=T.linhas(k),n=D0.length,c=T.poe(F,k,g,j,6,true);if(!c.ok)return c;
    const d=objs[k].design,D1=T.linhas(k),id=objs[k].bermas._rampas.itens.at(-1).id;
    c.principal=d.corredores.filter(x=>!x.idPartida&&!x.gancho).map(x=>+(x.eixoL||0).toFixed(1));
    c.refeitos=d.principalSemPartidas?.length||0;
    c.fora=+Math.max(0,...D1.map((L,i)=>n-1-i<g?T.afasta(L,D0[i]):0)).toFixed(3);
    c.todos=(d.avisos||[]).filter(s=>/talude ao lado|não cabe|fora da inclina/.test(s));
    const r2=d.corredores.find(x=>x.idPartida===id&&!x.gancho),q=r2.centro[Math.floor(r2.centro.length/2)];
    c.apagou=apagaRampaNoPonto({x:q.x,y:q.y},15/escala);c.restam=objs[k].design.corredores.filter(x=>x.idPartida).length;
    c.semSegunda=+Math.max(...T.linhas(k).map((L,i)=>T.afasta(L,D0[i]))).toFixed(3);
    desfaz();c.desfez=+Math.max(...T.linhas(k).map((L,i)=>T.afasta(L,D1[i]))).toFixed(3);
    return c;};
  T.pes=k=>{const an=objs[k].design.aneis,tp=k==='pilha'?'pe':'crista',r=[];for(let g=0;g<an.length-3;g++)if(an[an.length-1-g].tp===tp)r.push(g);return r;};
})()`;

test('Cava: a ferramenta de rampa vale para uma rampa — o toque seguinte numa linha não cria outra',pula,async()=>{
  const browser=await playwright.chromium.launch();
  try{
    for(const dedo of [false,true]){
      const {page,erros}=await abre(browser,dedo?{hasTouch:true}:{});
      await page.evaluate(NA_PAGINA);
      const alvo=async(g,j)=>page.evaluate(([F,g,j])=>{if(!objs.pilha.design||!T.pronto){T.monta(F,'pilha');T.pronto=1;vistaManual=false;redesenha();}
        const q=T.ponto('pilha',g,j,6),s=W2S(q.x,q.y),r=cv.getBoundingClientRect();return {x:r.left+s[0],y:r.top+s[1]};},[FORMAS.oct,g,j]);
      const estado=()=>page.evaluate(()=>({ferramenta,rampas:objs.pilha.bermas?._rampas?.itens?.length||0,nota:(document.getElementById('cv_nota')?.textContent||'').trim()}));
      const toca=async p=>{if(dedo)await page.touchscreen.tap(p.x,p.y);else await page.mouse.click(p.x,p.y);await page.waitForTimeout(250);};
      await alvo(4,2);                                   // monta e enquadra
      await page.evaluate(()=>document.getElementById('t_rampa').click());
      assert.equal((await estado()).ferramenta,'rampa','a ferramenta de rampa liga');
      await toca(await alvo(4,2));
      const a=await estado();
      assert.equal(a.rampas,1,(dedo?'dedo':'mouse')+': o toque na linha inicia a rampa — '+JSON.stringify(a));
      assert.equal(a.ferramenta,'editar',(dedo?'dedo':'mouse')+': depois de iniciar a rampa a ferramenta volta para Editar');
      assert.match(a.nota,/toque de novo na ferramenta de rampa/,'a nota diz como iniciar outra: '+a.nota);
      for(const [g,j] of [[6,4],[8,1],[2,5]])await toca(await alvo(g,j));
      const b=await estado();
      assert.equal(b.rampas,1,(dedo?'dedo':'mouse')+': tocar em outras linhas com Editar não cria rampa — '+JSON.stringify(b));
      // e continua possível iniciar outra, tocando de novo na ferramenta
      await page.evaluate(()=>document.getElementById('t_rampa').click());
      await toca(await alvo(8,4));
      const c=await estado();
      assert.equal(c.rampas,2,(dedo?'dedo':'mouse')+': com a ferramenta tocada de novo, a outra rampa nasce — '+JSON.stringify(c));
      assert.equal(c.ferramenta,'editar');
      assert.deepEqual(erros,[],'erros de script');
      await page.close();
    }
  }finally{await browser.close();}
});

test('Cava: segunda rampa atrás de uma reentrância — sem atalho reto; em volta de um bico o lance completa o comprimento',pula,async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const {page,erros}=await abre(browser);await page.evaluate(NA_PAGINA);
    /* posições em que a versão de 24/12 08h51 cortava o desenho com um lado reto de 100 a 440 m */
    const ATALHO=[['vale','pilha',0,2],['vale','pilha',12,1],['vale','pilha',12,4],['vale','cava',0,2],['vale','cava',0,5],['vale','cava',2,2],['vale','cava',6,3],
      ['vale','cava',12,1],['vale','cava',12,4],['ele','cava',8,2],['lobo','pilha',12,3],['lobo','cava',2,4],['lobo','cava',6,2],['lobo','cava',12,3]];
    for(const [f,k,g,j] of ATALHO){
      const c=await page.evaluate(([F,k,g,j])=>T.poe(F,k,g,j,6,false),[FORMAS[f],k,g,j]),onde=[f,k,'linha '+g,'posição '+j].join(' ')+' — '+JSON.stringify(c);
      assert.equal(c.ok,true,'a rampa nasce: '+onde);
      assert.equal(c.atalho,0,'nenhum lado reto longe do traçado: '+onde);
      assert.equal(c.invalido,false,'linhas válidas: '+onde);
      assert.ok(c.versao>=14,'versão do traçado das partidas: '+onde);
    }
    /* posições em que o lance em volta do bico saía encurtado ("rampa não cabe no perímetro", 10,3 a 12,2 %) */
    const BICO=[['lobo','pilha',0,4],['lobo','pilha',2,3],['lobo','pilha',4,2],['lobo','pilha',4,5],['lobo','pilha',8,2],['lobo','pilha',12,3],['vale','pilha',0,3],['ele','pilha',10,3]];
    for(const [f,k,g,j] of BICO){
      const c=await page.evaluate(([F,k,g,j])=>T.poe(F,k,g,j,6,false),[FORMAS[f],k,g,j]),onde=[f,k,'linha '+g,'posição '+j].join(' ')+' — '+JSON.stringify(c);
      assert.equal(c.ok,true,'a rampa nasce: '+onde);
      assert.ok(c.lances.length>0 && c.lances.every(L=>Math.abs(L-100)<=.5),'todo lance com 100 m no eixo (10 m a 10 %): '+onde);
      assert.ok(!c.avisos.some(s=>/não cabe|fora da inclina/.test(s)),'sem "rampa não cabe": '+onde);
    }
    assert.deepEqual(erros,[],'erros de script');
  }finally{await browser.close();}
});

for(const k of ['pilha','cava'])test('Cava: segunda rampa em toda linha e posição de um octógono — a bancada é recortada pela pista ('+k+')',pula,async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const {page,erros}=await abre(browser);await page.evaluate(NA_PAGINA);
    const pes=await page.evaluate(([F,k])=>{T.monta(F,k);return T.pes(k);},[FORMAS.oct,k]);
    assert.ok(pes.length>=6,'linhas de partida: '+pes);
    let casos=0,avisados=0;
    for(const g of pes)for(let j=0;j<6;j++){
      const c=await page.evaluate(([F,k,g,j])=>T.poe(F,k,g,j,6,j%2===0),[FORMAS.oct,k,g,j]),onde=k+' linha '+g+' posição '+j+' — '+JSON.stringify(c);
      assert.equal(c.ok,true,'a rampa nasce: '+onde);casos++;
      assert.equal(c.invalido,false,'linhas válidas: '+onde);
      assert.equal(c.atalho,0,'sem atalho: '+onde);
      assert.ok(c.faces<=.5,'nenhuma face mais íngreme que a do desenho (antes, 10 m a menos onde a pista passava por cima da crista): '+onde);
      const aviso=c.avisos.find(s=>/talude ao lado/.test(s));
      if(aviso){avisados++;assert.match(aviso,/entre as cotas -?\d+ e -?\d+/,'o aviso diz as cotas: '+aviso);}
      else assert.ok(c.rampa<=1,'sem aviso, o talude ao lado das pistas está na medida: '+onde);
      if(c.rampa>1)assert.ok(aviso,'talude ao lado da pista mais de 1 m apertado tem de vir com aviso: '+onde);
      if(j%2===0){assert.ok(c.recalcula<=.01,'recalcular devolve o mesmo desenho: '+onde);assert.ok(c.reabre<=.01,'reabrir devolve o mesmo desenho: '+onde);}
    }
    assert.ok(casos>=36,'casos: '+casos);
    assert.ok(avisados<=casos/20,'o aviso é a exceção — no octógono, nenhuma posição precisa dele ('+avisados+' de '+casos+')');
    assert.deepEqual(erros,[],'erros de script');
  }finally{await browser.close();}
});

test('Cava: lance da rampa principal por cima de um lance da segunda rampa — a principal é traçada de novo e os dois ficam na medida',pula,async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const {page,erros}=await abre(browser);await page.evaluate(NA_PAGINA);
    /* posições em que a versão de 24/12 11h02 deixava o talude ao lado da principal 4 a 10 m apertado, com aviso
       (a segunda rampa no limite e em linhas de dentro — nestas a partida guarda a linha em que nasceu) */
    const SOBRE=[['oct','pilha',0,0],['oct','pilha',8,0],['oct','cava',0,0],['oct','cava',4,0],['oct','cava',10,0],['ele','pilha',0,0],['ele','cava',4,0],['vale','cava',6,0]];
    for(const [f,k,g,j] of SOBRE){
      const c=await page.evaluate(([F,k,g,j])=>T.sobre(F,k,g,j),[FORMAS[f],k,g,j]),onde=[f,k,'linha '+g,'posição '+j].join(' ')+' — '+JSON.stringify(c);
      assert.equal(c.ok,true,'a rampa nasce: '+onde);
      assert.equal(c.invalido,false,'linhas válidas: '+onde);
      assert.equal(c.atalho,0,'sem atalho: '+onde);
      assert.ok(c.refeitos>0,'a principal foi traçada de novo sobre a segunda rampa: '+onde);
      assert.ok(c.rampa<=.5,'o talude ao lado das pistas fica na medida (antes, 4 a 10 m apertado): '+onde);
      assert.ok(c.faces<=.5,'nenhuma face mais íngreme que a do desenho: '+onde);
      assert.deepEqual(c.todos,[],'sem aviso de talude apertado nem de rampa que não cabe: '+onde);
      assert.ok(c.principal.length>0 && c.principal.every(L=>Math.abs(L-100)<=.5),'todo lance da principal com 100 m no eixo (10 m a 10 %): '+onde);
      assert.ok(c.lances.length>0 && c.lances.every(L=>Math.abs(L-100)<=.5),'todo lance da segunda rampa com 100 m no eixo: '+onde);
      assert.ok(c.fora<=.01,'as linhas de fora da linha de partida não mudam: '+onde);
      assert.ok(c.recalcula<=.01,'recalcular devolve o mesmo desenho: '+onde);
      assert.ok(c.reabre<=.01,'reabrir devolve o mesmo desenho: '+onde);
      assert.equal(c.apagou,true,'a segunda rampa é apagada: '+onde);
      assert.equal(c.restam,0,'sem pista da segunda rampa depois de apagar: '+onde);
      assert.ok(c.semSegunda<=.01,'apagada a segunda rampa, volta o desenho só com a principal: '+onde);
      assert.ok(c.desfez<=.01,'desfazer devolve o desenho com as duas rampas: '+onde);
    }
    assert.deepEqual(erros,[],'erros de script');
  }finally{await browser.close();}
});

test('Cava: desenho gravado com o traçado antigo das rampas é refeito ao abrir',pula,async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const {page,erros}=await abre(browser);await page.evaluate(NA_PAGINA);
    const r=await page.evaluate(([F])=>{
      const k='pilha',c=T.poe(F,k,12,1,6,false);
      // um arrasto grava o desenho no projeto (é dele que a abertura parte)
      const an=objs[k].design.aneis,idx=an.length-1-4,H=alcasDoAnel(k,idx,true),q=H[2],cx=H.reduce((s,v)=>s+v.x,0)/H.length,cy=H.reduce((s,v)=>s+v.y,0)/H.length,l=Math.hypot(q.x-cx,q.y-cy);
      defineTool('editar');blocoAtivo=k;sel={alvo:k,idx};
      const R=arrastaEdicaoLivre(k,idx,null,q.si,{x:q.x,y:q.y},{x:q.x-(q.x-cx)/l*3,y:q.y-(q.y-cy)/l*3},null,null);
      const certo=T.linhas(k),E=JSON.parse(JSON.stringify(estadoAtual())),texto=typeof E==='string';
      const est=texto?JSON.parse(E):E,livre=est.bl?.[k]?.o?._edicaoLivre||est.bl?.[k]?.bermas?._edicaoLivre;
      if(!livre?.design)return {semFoto:true,ok:R.ok,chaves:Object.keys(est.bl?.[k]||{})};
      const versao=livre.design.concordanciasDePartida;
      // uma linha de dentro mais recuada (talude mais suave que o do projeto): é edição, e fica como foi gravada
      const boa=JSON.stringify(est),U=livre.design.aneis[0].P,m=U.reduce((r,q)=>({x:r.x+q.x/U.length,y:r.y+q.y/U.length}),{x:0,y:0});
      const longe=U.reduce((r,q,j)=>Math.hypot(q.x-m.x,q.y-m.y)>Math.hypot(U[r].x-m.x,U[r].y-m.y)?j:r,0),lq=Math.hypot(U[longe].x-m.x,U[longe].y-m.y);
      U[longe].x-=(U[longe].x-m.x)/lq*3;U[longe].y-=(U[longe].y-m.y)/lq*3;
      const suave=JSON.stringify(livre.design.aneis[0].P);aplicaEstado(texto?JSON.stringify(est):JSON.parse(JSON.stringify(est)));regen();
      const guardou=Math.max(...JSON.parse(suave).map(q=>distAoAnel(objs[k].design.aneis[0].P,q)));
      livre.design.aneis[0].P=JSON.parse(boa).bl?.[k]?.o?._edicaoLivre?.design.aneis[0].P||JSON.parse(boa).bl[k].bermas._edicaoLivre.design.aneis[0].P;
      // estraga uma linha da fotografia, como o atalho antigo fazia (o talude passa do ângulo do projeto)
      const i=livre.design.aneis.length-1-12,P=livre.design.aneis[i].P;P.splice(1,Math.max(1,Math.floor(P.length/3)));
      const abre=v=>{livre.design.concordanciasDePartida=v;aplicaEstado(texto?JSON.stringify(est):JSON.parse(JSON.stringify(est)));regen();return +Math.max(...T.linhas(k).map((L,n)=>T.afasta(L,certo[n]))).toFixed(3);};
      return {ok:R.ok,versao,comVersaoAntiga:abre(11),comVersaoDe11h02:abre(15),comVersaoAtual:abre(versao),guardou:+guardou.toFixed(3),criada:c.ok};
    },[FORMAS.vale]);
    assert.equal(r.semFoto,undefined,'o arrasto grava o desenho: '+JSON.stringify(r));
    assert.ok(r.criada && r.ok,'rampa e arrasto: '+JSON.stringify(r));
    assert.ok(r.versao>=18,'versão do traçado gravada (duas rampas): '+JSON.stringify(r));
    assert.ok(r.comVersaoAntiga<=.5,'gravado com a versão antiga (11), o desenho é refeito ao abrir: '+JSON.stringify(r));
    assert.ok(r.comVersaoDe11h02<=.5,'gravado com a versão de 24/12 11h02 (15, duas rampas), o desenho é refeito ao abrir: '+JSON.stringify(r));
    assert.ok(r.guardou<=.01,'gravado com a versão atual e na medida, a abertura conserva o que foi gravado (não refaz à toa): '+JSON.stringify(r));
    assert.ok(r.comVersaoAtual<=.5,'gravado com a versão atual e com o talude acima do ângulo do projeto, o desenho é refeito ao abrir: '+JSON.stringify(r));
    assert.deepEqual(erros,[],'erros de script');
  }finally{await browser.close();}
});
