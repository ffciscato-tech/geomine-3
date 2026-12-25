/* Aba Cava — RETORNO DA RAMPA EM QUALQUER LANCE (24/12/2026: "em qualquer lance que eu clico ela não vira").
   O que este teste guarda, com a ferramenta de retorno e o toque de verdade na tela:
     · TOCAR NO LANCE VIRA A RAMPA NO FIM DELE, em todo lance da pilha e da cava, também antes de um retorno que já
       existe (antes: "retorno fora do alcance da rampa", e nada mudava);
     · os retornos que já existiam ficam no lance deles; o que não couber mais no caminho novo sai, e a nota diz qual;
     · o toque no patamar entre dois lances vira ali; no lance que já vira, o toque só seleciona o retorno e nada muda;
     · O DESENHO EDITADO À MÃO, gravado como está na tela, com a marca de uma linha descongelada, também vira;
     · O RETORNO É FEITO E A NOTA AVISA ("antes estava funcionando muito bem, agora não consigo fazer o retorno em nenhum
       trecho"): procura-se o caminho em que nenhum talude passa do ângulo; não havendo, o retorno sai no de menor falta, e a
       nota diz o que passou e entre quais cotas. Só é recusado o que não tem como ser desenhado naquele lance;
     · no desenho recém-feito, com o painel como vem, os primeiros lances todos viram;
     · tirar um retorno (toque na curva e na lixeira; ver cava-retorno-lixeira.browser.test.cjs) tira só aquele; e virar a rampa num bloco dividido conserva a rampa e os
       retornos do bloco de cima, e a recusa devolve também o bloco de cima ao lugar;
     · desfazer devolve o desenho de antes, e recalcular ou reabrir devolve o mesmo desenho.
   Motor isolado no Chromium pelo Playwright; sem Playwright o teste é pulado. Só formas sintéticas. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
const pula={skip:playwright?false:'Playwright não está instalado',timeout:300000};
const FORMA=[[0,180],[30,630],[270,930],[645,990],[930,780],[975,390],[720,60],[285,0]];
async function abre(browser,opcoes={}){
  const page=await browser.newPage({viewport:{width:1200,height:860},...opcoes}),erros=[];
  page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept().catch(()=>{}));
  await page.setContent(fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8'),{waitUntil:'load'});
  await page.addScriptTag({path:path.join(__dirname,'../../../vendor/clipper.js')});
  await page.waitForFunction(()=>typeof marcaRetornoNoLance==='function'&&window.__api);
  await page.evaluate(NA_PAGINA);
  return {page,erros};
}
const NA_PAGINA=`(()=>{
  window.T={};
  T.campo=(id,v)=>{const e=document.getElementById(id);if(!e)return;if(e.type==='checkbox')e.checked=v;else e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));};
  // a forma com a rampa ligada; os lances de 'viram' já com retorno
  T.monta=(F,k,viram=[])=>{for(const a of Object.keys(objs))if(a.includes('#'))delete objs[a];travaSk=null;congelada=null;
    Object.assign(objs[k],{base:F.map(v=>({x:1000+v[0],y:2000+v[1]})),anc:null,bermas:{},retornos:[],design:null});delete objs[k].prm;delete objs[k].idPartidaAtiva;sel=null;blocoAtivo=k;
    T.campo(k+'_nb',8);T.campo(k+'_berma',5);T.campo(k+'_face',k==='pilha'?33:55);T.campo(k+'_rampa_on',true);T.campo(k+'_rampa_larg',10);T.campo(k+'_rampa_raio',5);regen();
    for(const n of viram){const c=T.lances(k)[n-1];const r=marcaRetornoNoLance(k,null,c,c.centro[c.centro.length>>1]);if(!r.ok)throw new Error('preparo: '+r.motivo);}
    vistaManual=false;ajustarVista();redesenha();T.k=k;};
  // o desenho mexido à mão, gravado como está na tela (com o recorte da rampa), e linhas congeladas ou já descongeladas
  T.gravaComoEsta=(k,gs,solta)=>{const o=objs[k],n=o.design.aneis.length;
    if(solta)o.bermas._edicaoLivre={v:1,versaoOffset:2,validada:true,parametrico:false,chave:chaveEdicaoLivre(o.base,parametrosDe(k),k,o.anc,o.retornos),design:JSON.parse(JSON.stringify(o.design))};
    o.bermas._travas=gs.map(g=>{const P=o.design.aneis[n-1-g].P.map(q=>({...q}));return {g,S:P.map(q=>({...q})),Sin:P.map(q=>({...q})),P,fixaPeloLado:true,...(solta?{solta:1}:{})};});
    regen();redesenha();};
  T.lances=k=>objs[k].design.corredores.filter(c=>!c.gancho);
  T.linhas=k=>objs[k].design.aneis.map(L=>L.P.map(q=>({x:q.x,y:q.y})));
  T.viram=k=>{let n=0;const r=[];for(const c of objs[k].design.corredores){if(c.gancho)r.push(n);else n++;}return r;};
  T.sentidos=k=>T.lances(k).map(c=>c.dir);
  T.afasta=(A,B)=>A.length!==B.length?Infinity:Math.max(0,...A.map((L,i)=>desvioEntreLinhas(L,B[i])));
  T.medidas=k=>{const d=objs[k].design,p=parametrosDe(k);return {face:+(faltaNasFaces(d,p)?.falta||0).toFixed(2),pista:+rampaForaDaMedida(d,p,k).falta.toFixed(2)};};
  T.nota=()=>(document.getElementById('cv_nota')?.textContent||'').trim();
  T.noLance=(n,f=.5)=>{const C=T.lances(T.k),c=C[n-1].centro,a=c[0],b=n>1?C[n-2].centro.at(-1):a,
    q=f==='patamar'?{x:(a.x+b.x)/2,y:(a.y+b.y)/2}:c[Math.round(f*(c.length-1))],s=W2S(q.x,q.y),r=cv.getBoundingClientRect();return {x:r.left+s[0],y:r.top+s[1]};};
  T.guarda=()=>{T.antes=T.linhas(T.k);T.viramAntes=T.viram(T.k);document.getElementById('t_retorno').click();};
  T.depois=()=>{const k=T.k,D=T.linhas(k),r={viram:T.viram(k),sentidos:T.sentidos(k),...T.medidas(k),nota:T.nota(),linhas:D.length===T.antes.length,igual:T.afasta(D,T.antes)<.001,
      validas:objs[k].design.aneis.every(a=>anelDeBancadaValido(a.P)&&!contornoSeCruza(a.P)),
      acimaDoFundo:objs[k].design.aneis.slice(2).every(a=>anelDeBancadaValido(a.P)&&!contornoSeCruza(a.P))};
    regen();r.recalcula=+T.afasta(T.linhas(k),D).toFixed(3);const E=estadoAtual();aplicaEstado(E);regen();r.reabre=+T.afasta(T.linhas(k),D).toFixed(3);return r;};
  T.desfaz=()=>{desfaz();return {volta:+T.afasta(T.linhas(T.k),T.antes).toFixed(3),viram:T.viram(T.k)};};
})()`;
const toca=async(page,p,dedo)=>{if(dedo)await page.touchscreen.tap(p.x,p.y);else await page.mouse.click(p.x,p.y);await page.waitForTimeout(60);};
async function noLance(page,n,f=.5,dedo=false){
  await page.evaluate(()=>T.guarda());
  await toca(page,await page.evaluate(([n,f])=>T.noLance(n,f),[n,f]),dedo);
  return page.evaluate(()=>T.depois());
}
const AVISO=/Atenção: (.*entre as cotas -?\d+ e -?\d+ passou de \d+°|a última bancada não cabe mais|.*(ficou|não continua)).*Desfazer volta como estava/;
const RECUSA=/^Retorno (não aplicado — |fora do alcance)/,TALUDE=/passaria de|última bancada não cabe/;
const confere=(r,n,onde)=>{
  assert.ok(r.viram.includes(n),'a rampa vira no fim do lance tocado: '+onde);
  // no fundo da cava, onde a nota diz que a última bancada não cabe mais, a última linha pode sair espremida
  assert.ok(r.validas||(r.acimaDoFundo&&/Atenção: /.test(r.nota)),'as linhas saem inteiras: '+onde);
  if(/Atenção: /.test(r.nota)){assert.match(r.nota,AVISO,onde);assert.ok(r.face>.2||r.pista>.2||!r.linhas,'só avisa do que aconteceu: '+onde);}
  else{
    assert.ok(r.face<=.45 && r.pista<=.45,'sem aviso, nenhum talude acima do ângulo do projeto: '+onde);
    assert.ok(r.linhas,'sem aviso, todas as linhas continuam: '+onde);
  }
  assert.ok(r.recalcula<=.01 && r.reabre<=.01,'recalcular e reabrir devolvem o mesmo desenho: '+onde);
  let s=r.sentidos[0];r.sentidos.forEach((x,i)=>{if(r.viram.includes(i))s=-s;assert.equal(x,s,'o sentido inverte em cada retorno, e só nele: '+onde);});
};
for(const k of ['pilha','cava'])test('Cava: o toque em qualquer lance vira a rampa no fim dele, também antes de um retorno que já existe ('+k+')',pula,async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const {page,erros}=await abre(browser),casos=[];
    for(const ja of [[],[5]])for(let n=1;n<=7;n++){
      if(ja.includes(n))continue;
      await page.evaluate(([F,k,ja])=>T.monta(F,k,ja),[FORMA,k,ja]);
      const r=await noLance(page,n),onde=k+' lance '+n+' com retorno em ['+ja+'] — '+JSON.stringify(r);casos.push({ja,n,r});
      if(process.env.MOSTRA){console.log(onde);continue;}
      if(!r.viram.includes(n)){
        // recusado: só o que não tem como ser desenhado, dito na nota, e sem mudar nada — nunca por causa do talude
        assert.match(r.nota,RECUSA,'a recusa diz o motivo: '+onde);assert.doesNotMatch(r.nota,TALUDE,onde);
        assert.ok(r.igual,'recusado, nada muda: '+onde);continue;
      }
      confere(r,n,onde);
      const sairam=ja.filter(x=>!r.viram.includes(x));
      if(sairam.length)assert.match(r.nota,/não serve mais no caminho novo e saiu/,'a nota diz qual retorno saiu: '+onde);
      const v=await page.evaluate(()=>T.desfaz());
      assert.ok(v.volta<=.001 && JSON.stringify(v.viram)===JSON.stringify(ja),'desfazer devolve o desenho de antes: '+onde+JSON.stringify(v));
    }
    const viraram=casos.filter(c=>c.r.viram.includes(c.n)).length;
    assert.ok(viraram>=casos.length-1,'quase todo lance vira: '+viraram+' de '+casos.length);
    assert.deepEqual(erros,[]);
  }finally{await browser.close();}
});

test('Cava: retorno no patamar, no lance que já vira, com o dedo e logo depois de recusar',pula,async()=>{
  const browser=await playwright.chromium.launch();
  try{
    for(const dedo of [false,true]){
      const {page,erros}=await abre(browser,dedo?{hasTouch:true}:{}),nome=dedo?'dedo':'mouse';
      await page.evaluate(([F])=>T.monta(F,'pilha',[5]),[FORMA]);
      // o patamar entre o fim do lance 2 e o começo do lance 3: a rampa vira ali
      let r=await noLance(page,3,'patamar',dedo);confere(r,2,nome+' no patamar — '+JSON.stringify(r));
      assert.deepEqual(r.viram,[2,5],nome+': o retorno do lance 5 continua no lance 5');
      // o lance que já vira: a nota explica, nada muda e não há o que desfazer
      const antes=await page.evaluate(()=>histUndo.length);
      r=await noLance(page,5,.15,dedo);
      assert.match(r.nota,/selecionado\. Toque na lixeira/,nome+': '+r.nota);assert.ok(r.igual,nome+': nada muda');
      assert.equal(await page.evaluate(()=>histUndo.length),antes,nome+': sem desfazer vazio');
      // o lance de volta passa ao lado do lance 5: tocar nele não tira o retorno do 5
      await page.evaluate(([F])=>T.monta(F,'pilha',[5]),[FORMA]);
      r=await noLance(page,6,.5,dedo);
      assert.ok(r.viram.includes(5),nome+': o toque no lance 6 não tira o retorno do lance 5 — '+JSON.stringify(r));
      if(r.viram.includes(6))confere(r,6,nome+' lance de volta — '+JSON.stringify(r));
      else{assert.match(r.nota,RECUSA,r.nota);assert.doesNotMatch(r.nota,TALUDE,r.nota);assert.ok(r.igual,'recusado, nada muda');
        assert.equal(await page.evaluate(()=>histUndo.length),0,nome+': a recusa não deixa um desfazer vazio');}
      assert.deepEqual(erros,[]);await page.close();
    }
  }finally{await browser.close();}
});

test('Cava: o desenho editado à mão, com a marca de linha descongelada, também vira; a linha congelada fica onde está',pula,async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const {page,erros}=await abre(browser);let viraram=0;
    for(const n of [1,2,3,4,6,7]){
      await page.evaluate(([F])=>{T.monta(F,'pilha',[5]);T.gravaComoEsta('pilha',[9,10],true);},[FORMA]);
      const r=await noLance(page,n),onde='editado à mão, lance '+n+' — '+JSON.stringify(r);
      if(process.env.MOSTRA)console.log(onde);
      if(r.viram.includes(n)){confere(r,n,onde);viraram++;
        const v=await page.evaluate(()=>T.desfaz());assert.ok(v.volta<=.001,'desfazer devolve a edição como estava: '+JSON.stringify(v));}
      else{assert.match(r.nota,RECUSA,onde);assert.doesNotMatch(r.nota,TALUDE,onde);assert.ok(r.igual,'recusado, nada muda: '+onde);}
    }
    if(!process.env.MOSTRA)assert.ok(viraram>=5,'com a edição à mão, os lances viram: '+viraram+' de 6');
    // linha congelada de verdade: vira sem mexer nela, ou diz qual linha descongelar
    for(const n of [1,3,6]){
      const L=await page.evaluate(([F])=>{T.monta(F,'pilha',[5]);T.gravaComoEsta('pilha',[8],false);const a=objs.pilha.design.aneis;return a[a.length-9].P;},[FORMA]);
      const r=await noLance(page,n),onde='linha congelada, lance '+n+' — '+JSON.stringify(r);
      if(process.env.MOSTRA)console.log(onde);
      const anda=await page.evaluate(L=>{const a=objs.pilha.design.aneis;return desvioEntreLinhas(a[a.length-9].P,L);},L);
      assert.ok(anda<=.01,'a linha congelada não anda ('+anda+'): '+onde);
      if(!r.viram.includes(n)){assert.match(r.nota,/A linha da cota \d+ está congelada.*descongele-a/,onde);assert.ok(r.igual,onde);}
    }
    assert.deepEqual(erros,[]);
  }finally{await browser.close();}
});

test('Cava: no desenho recém-feito, com o painel como vem, a rampa vira em cada um dos primeiros lances',pula,async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const {page,erros}=await abre(browser);let viraram=0;
    for(let n=1;n<=7;n++){
      await page.evaluate(()=>{for(const a of Object.keys(objs))if(a.includes('#'))delete objs[a];travaSk=null;congelada=null;
        Object.assign(objs.cava,{base:[[0,0],[420,0],[420,300],[0,300]].map(v=>({x:1000+v[0],y:2000+v[1]})),anc:null,bermas:{},retornos:[],design:null});
        delete objs.cava.prm;delete objs.cava.idPartidaAtiva;sel=null;blocoAtivo='cava';T.campo('cava_rampa_on',true);regen();vistaManual=false;ajustarVista();redesenha();T.k='cava';});
      const r=await noLance(page,n),onde='cava nova, lance '+n+' — '+JSON.stringify(r);
      if(process.env.MOSTRA){console.log(onde);continue;}
      confere(r,n,onde);viraram++;
      const v=await page.evaluate(()=>T.desfaz());assert.ok(v.volta<=.001&&!v.viram.length,'desfazer: '+JSON.stringify(v));
    }
    if(!process.env.MOSTRA)assert.equal(viraram,7);
    assert.deepEqual(erros,[]);
  }finally{await browser.close();}
});

test('Cava: com o começo do bloco seguinte congelado, o retorno pergunta; sem o sim nada muda, com o sim o bloco acompanha',pula,async()=>{
  const ret=[[0,0],[600,0],[600,450],[0,450]],oito=[[0,180],[30,630],[270,930],[645,990],[930,780],[975,390],[720,60],[285,0]];
  const browser=await playwright.chromium.launch();
  try{
    const {page,erros}=await abre(browser);
    for(const [tipo,F,deBancada,n] of [['pilha',ret,true,1],['cava',oito,true,1],['pilha',ret,false,2],['cava',ret,false,1]]){
      const r=await page.evaluate(([F,k,deBancada,n])=>{
        T.monta(F,k);const o=objs[k];
        if(deBancada){const P=o.base,p=parametrosDe(k);o.bermas._rampas={principal:false,itens:[{id:1,g:0,ponto:{x:(P[0].x+P[1].x)/2,y:(P[0].y+P[1].y)/2},opcoes:{rampaL:p.rampaL,rampaG:p.rampaG,raioMin:p.raioMin,dir:p.dir},retornos:[]}],proxima:2};regen();}
        const z=[...new Set(o.design.aneis.map(a=>Math.abs(a.z)))].sort((x,y)=>x-y)[4],u=k+'#1';
        sel={alvo:k,idx:o.design.aneis.findIndex(a=>Math.abs(a.z)===z)};limiteDeLinhaExistente(null);regen();
        const E0=estadoAtual(),h0=histUndo.length,perguntas=[],s={perguntas},
          lance=()=>o.design.corredores.filter(c=>!c.gancho)[n-1],
          toca=()=>{const c=lance(),q=c.centro[c.centro.length>>1],[x,y]=W2S(q.x,q.y),R=cv.getBoundingClientRect(),
            X=()=>({bubbles:true,cancelable:true,pointerId:1,isPrimary:true,pointerType:'mouse',clientX:R.left+x,clientY:R.top+y,button:0,buttons:1});
            defineTool('retorno');cv.dispatchEvent(new PointerEvent('pointerdown',X()));cv.dispatchEvent(new PointerEvent('pointerup',X()));},
          sai=()=>objs[u].base.reduce((m,v)=>dentroDe(o.design.aneis[0].P,v)?m:Math.max(m,distAoAnel(o.design.aneis[0].P,v)),0);
        vistaManual=false;ajustarVista();redesenha();
        window.confirm=m=>{perguntas.push(m);return false;};toca();
        s.nao={igual:estadoAtual()===E0,desfazer:histUndo.length-h0,nota:T.nota()};
        window.confirm=m=>{perguntas.push(m);return true;};toca();
        const C=o.design.corredores,j=C.indexOf(lance());
        s.sim={virou:!!C[j+1]?.gancho,sai:sai(),nota:T.nota(),med:[k,u].map(a=>{const m=medidaDoBloco(a);return Math.max(m.f?.falta||0,m.r.falta);}),validas:[k,u].every(a=>objs[a].design.aneis.every(x=>anelDeBancadaValido(x.P)&&!contornoSeCruza(x.P)))};
        const X=T.linhas(k),U=T.linhas(u);aplicaEstado(estadoAtual());regen();s.sim.reabre=Math.max(T.afasta(T.linhas(k),X),T.afasta(T.linhas(u),U));
        desfaz();s.volta=estadoAtual()===E0;return s;
      },[F,tipo,deBancada,n]);
      const onde=tipo+(deBancada?' (rampa de bancada)':'')+', lance '+n+' — '+JSON.stringify(r);
      if(process.env.MOSTRA){console.log(onde);continue;}
      assert.equal(r.perguntas.length,2,onde);assert.match(r.perguntas[0],/começo do bloco seguinte e está congelada[\s\S]*Descongelar essa linha e fazer o retorno\?/);
      assert.ok(r.nao.igual&&r.nao.desfazer===0,'sem o sim, nada muda: '+onde);assert.match(r.nao.nota,/^Retorno não aplicado\. A linha da cota .* está congelada/,onde);
      assert.ok(r.sim.virou&&r.sim.validas&&r.sim.sai<=.3&&r.sim.reabre<=.001,onde);assert.match(r.sim.nota,/foi descongelada e o bloco seguinte acompanha/,onde);
      assert.ok(Math.max(...r.sim.med)<=.45,'tudo na medida: '+onde);assert.ok(r.volta,'um só desfazer devolve tudo: '+onde);
    }
    assert.deepEqual(erros,[]);
  }finally{await browser.close();}
});

test('Cava: o retorno na chegada do trecho encerrado cabe em qualquer forma e bancada, na pilha e na cava',pula,async()=>{
  const formas={ret:[[0,0],[600,0],[600,450],[0,450]],oval:[[0,120],[20,420],[180,620],[430,660],[620,520],[650,260],[480,40],[190,0]],
    oito:[[0,180],[30,630],[270,930],[645,990],[930,780],[975,390],[720,60],[285,0]],ele:[[0,0],[700,0],[700,300],[350,300],[350,650],[0,650]]};
  const browser=await playwright.chromium.launch();
  try{
    const {page,erros}=await abre(browser);
    for(const [tipo,forma,bancada] of [['pilha','ret',4],['pilha','ret',2],['pilha','oito',3],['pilha','oito',5],['pilha','ele',4],['cava','oval',3],['cava','ret',3],['cava','ele',5]]){
      const r=await page.evaluate(([F,k,c])=>{
        T.monta(F,k);const d=objs[k].design,z=[...new Set(d.aneis.map(a=>Math.abs(a.z)))].sort((x,y)=>x-y)[c],u=k+'#1';
        sel={alvo:k,idx:d.aneis.findIndex(a=>Math.abs(a.z)===z)};limiteDeLinhaExistente(null);objs[u].solto=1;regen();
        const E0=estadoAtual();alternaRetornoNaChegada({k,c:T.lances(k).at(-1)});
        const D=objs[u].design,p=parametrosDe(u),s={virou:D.corredores.some(c=>c.retornoNaChegada),nota:T.nota(),med:[faltaNasFaces(D,p)?.falta||0,rampaForaDaMedida(D,p,k).falta],validas:D.aneis.every(a=>anelDeBancadaValido(a.P)&&!contornoSeCruza(a.P))};
        const X=T.linhas(u);aplicaEstado(estadoAtual());regen();s.reabre=T.afasta(T.linhas(u),X);desfaz();s.volta=estadoAtual()===E0;return s;
      },[formas[forma],tipo,bancada]);
      const onde=tipo+' '+forma+', bancada '+bancada+' — '+JSON.stringify(r);
      if(process.env.MOSTRA){console.log(onde);continue;}
      assert.ok(r.virou&&r.validas&&r.volta&&r.reabre<=.001,onde);
      if(!/Atenção: /.test(r.nota))assert.ok(Math.max(...r.med)<=.45,'sem aviso, tudo na medida: '+onde);
    }
    assert.deepEqual(erros,[]);
  }finally{await browser.close();}
});

test('Cava: o retorno na chegada de um bloco sai pela curva, não pelo lance que já vira',pula,async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const {page,erros}=await abre(browser);
    const r=await page.evaluate(([F])=>{
      T.monta(F,'pilha');T.campo('pilha_berma',6);regen();const d=objs.pilha.design,z=[...new Set(d.aneis.map(a=>a.z))].sort((x,y)=>x-y)[5];
      sel={alvo:'pilha',idx:d.aneis.findIndex(a=>a.z===z)};limiteDeLinhaExistente(null);objs['pilha#1'].solto=1;regen();      // o ✂
      const lance=()=>({k:'pilha',c:T.lances('pilha').at(-1)}),nota=T.nota,vira=()=>objs['pilha#1'].design.corredores.some(c=>c.retornoNaChegada);
      const s={tocou:alternaRetornoNaChegada(lance())};s.marcou=vira();s.notaMarca=nota();s.face=+(faltaNasFaces(objs['pilha#1'].design,parametrosDe('pilha#1'))?.falta||0).toFixed(2);if(!s.marcou)return s;
      alternaRetornoNaChegada(lance());s.continua=vira();s.nota=nota();
      alternaRetornoNaChegada({k:'pilha#1',c:objs['pilha#1'].design.corredores.find(c=>c.retornoNaChegada)});s.fica=vira();s.escolheu=!!retornoSel?.chegada;apagaRetorno();s.saiu=!vira();s.notaFim=nota();return s;
    },[[[0,120],[20,420],[180,620],[430,660],[620,520],[650,260],[480,40],[190,0]]]);
    assert.ok(r.tocou && r.marcou,'o toque no último lance marca o retorno na chegada: '+JSON.stringify(r));
    assert.ok(r.face<=.45,'o talude do bloco de cima fica na medida: '+JSON.stringify(r));
    assert.ok(r.continua,'tocar de novo no lance não tira o retorno: '+JSON.stringify(r));assert.match(r.nota,/selecionado\. Toque na lixeira/);
    assert.ok(r.fica && r.escolheu,'o toque na curva só seleciona: '+JSON.stringify(r));assert.ok(r.saiu,'a lixeira tira: '+JSON.stringify(r));
    assert.deepEqual(erros,[]);
  }finally{await browser.close();}
});

test('Cava: tirar um retorno deixa os outros nos lances deles, e virar a rampa num bloco conserva os retornos do bloco de cima',pula,async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const {page,erros}=await abre(browser);
    // a lixeira da curva tira só aquele: os outros continuam no lance deles (a rampa inverte dali em diante)
    for(const [k,ja,sai] of [['pilha',[2,5,7],2],['pilha',[2,5],2],['cava',[2,5,7],5],['cava',[3,6],3]]){
      await page.evaluate(([F,k,ja])=>{T.monta(F,k,ja);T.guarda();},[FORMA,k,ja]);
      const p=await page.evaluate(n=>{const k=T.k,C=objs[k].design.corredores,g=C[C.indexOf(T.lances(k)[n-1])+1].centro,q=g[g.length>>1],s=W2S(q.x,q.y),r=cv.getBoundingClientRect();return {x:r.left+s[0],y:r.top+s[1]};},sai);
      await toca(page,p);await toca(page,await page.evaluate(()=>{const b=lixeiraDoRetorno(),r=cv.getBoundingClientRect();return {x:r.left+b.x,y:r.top+b.y};}));
      const r=await page.evaluate(()=>T.depois()),onde=k+' ['+ja+'] sem o '+sai+' — '+JSON.stringify(r),fica=ja.filter(n=>n!==sai);
      if(process.env.MOSTRA){console.log(onde);continue;}
      assert.match(r.nota,/^Retorno removido/,onde);assert.ok(!r.viram.includes(sai),onde);
      if(!/não servem? mais/.test(r.nota))assert.deepEqual(r.viram,fica,'os outros retornos ficam nos lances deles: '+onde);
      assert.ok(r.face<=.45&&r.pista<=.45&&r.validas,onde);assert.ok(r.recalcula<=.01&&r.reabre<=.01,onde);
      const v=await page.evaluate(()=>T.desfaz());assert.ok(v.volta<=.001,'desfazer: '+JSON.stringify(v));
    }
    // bloco de cima com um retorno no lance 2: a rampa vira no bloco de baixo
    for(const [solto,n] of [[1,1],[1,3],[1,4],[0,2],[0,4]]){
      const r=await page.evaluate(([F,n,solto])=>{
        T.monta(F,'pilha');T.campo('pilha_berma',6);regen();const d=objs.pilha.design,z=[...new Set(d.aneis.map(a=>a.z))].sort((x,y)=>x-y)[5],u='pilha#1';
        sel={alvo:'pilha',idx:d.aneis.findIndex(a=>a.z===z)};limiteDeLinhaExistente(null);objs[u].solto=solto;regen();
        const med=()=>['pilha',u].map(a=>{const p=parametrosDe(a),x=objs[a].design;return +Math.max(faltaNasFaces(x,p)?.falta||0,rampaForaDaMedida(x,p,'pilha').falta).toFixed(2);});
        let c=T.lances('pilha').at(-1);alternaRetornoNaChegada({k:'pilha',c});c=T.lances(u)[1];const m=marcaRetornoNoLance(u,c.idPartida??null,c,c.centro[c.centro.length>>1]);
        const s={preparo:m.ok,motivo:m.motivo,antes:[T.viram('pilha'),T.viram(u)],med0:med(),lances0:T.lances(u).length},E0=estadoAtual();if(!m.ok)return s;
        c=T.lances('pilha')[n-1];const q=marcaRetornoNoLance('pilha',c.idPartida??null,c,c.centro[c.centro.length>>1]);Object.assign(s,{ok:q.ok,porque:q.motivo,aviso:q.aviso||null,sairam:q.sairam,depois:[T.viram('pilha'),T.viram(u)],med:med(),lances:T.lances(u).length,nadaMudou:estadoAtual()===E0});
        const X=T.linhas(u);regen();s.recalcula=+T.afasta(T.linhas(u),X).toFixed(3);const E=estadoAtual();aplicaEstado(E);regen();s.reabre=+T.afasta(T.linhas(u),X).toFixed(3);return s;
      },[[[0,120],[20,420],[180,620],[430,660],[620,520],[650,260],[480,40],[190,0]],n,solto]),onde='bloco de baixo, lance '+n+(solto?', bloco de cima descongelado':'')+' — '+JSON.stringify(r);
      if(process.env.MOSTRA){console.log(onde);continue;}
      assert.ok(r.preparo,onde);
      if(!r.ok){assert.doesNotMatch(r.porque||'',TALUDE,onde);assert.ok(r.nadaMudou,'recusado, nada muda, nem o contorno do bloco de cima: '+onde);continue;}
      assert.ok(r.depois[0].includes(n),onde);assert.ok(r.aviso||Math.max(...r.med)<=Math.max(.45,...r.med0.map(x=>x+.11)),'o talude dos dois blocos: '+onde);
      assert.equal(r.lances,r.lances0,'a rampa continua até o fim do bloco de cima: '+onde);
      assert.equal(r.depois[1].length+r.sairam.length,r.antes[1].length,'o retorno de cima que não couber sai e é avisado: '+onde);
      assert.ok(r.depois[1].every(x=>r.antes[1].includes(x)),'os outros ficam nos lances deles: '+onde);
      assert.ok(r.recalcula<=.01&&r.reabre<=.01,onde);
    }
    assert.deepEqual(erros,[]);
  }finally{await browser.close();}
});
