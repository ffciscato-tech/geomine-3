/* Aba Cava — RETORNO DA RAMPA EM QUALQUER LANCE (24/12/2026: "em qualquer lance que eu clico ela não vira").
   O que este teste guarda, com a ferramenta de retorno e o toque de verdade na tela:
     · TOCAR NO LANCE VIRA A RAMPA NO FIM DELE, em todo lance da pilha e da cava, também antes de um retorno que já
       existe (antes: "retorno fora do alcance da rampa", e nada mudava);
     · os retornos que já existiam ficam no lance deles; o que não couber mais no caminho novo sai, e a nota diz qual;
     · o toque no patamar entre dois lances vira ali; no lance que já vira, a nota explica e nada muda;
     · O DESENHO EDITADO À MÃO, gravado como está na tela, com a marca de uma linha descongelada, também vira;
     · nenhum talude passa do ângulo do projeto por causa do retorno: quando passaria, nada muda e a nota diz as cotas;
     · tirar um retorno (toque na curva) tira só aquele; e virar a rampa num bloco dividido conserva a rampa e os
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
      validas:objs[k].design.aneis.every(a=>anelDeBancadaValido(a.P)&&!contornoSeCruza(a.P))};
    regen();r.recalcula=+T.afasta(T.linhas(k),D).toFixed(3);const E=estadoAtual();aplicaEstado(E);regen();r.reabre=+T.afasta(T.linhas(k),D).toFixed(3);return r;};
  T.desfaz=()=>{desfaz();return {volta:+T.afasta(T.linhas(T.k),T.antes).toFixed(3),viram:T.viram(T.k)};};
})()`;
const toca=async(page,p,dedo)=>{if(dedo)await page.touchscreen.tap(p.x,p.y);else await page.mouse.click(p.x,p.y);await page.waitForTimeout(60);};
async function noLance(page,n,f=.5,dedo=false){
  await page.evaluate(()=>T.guarda());
  await toca(page,await page.evaluate(([n,f])=>T.noLance(n,f),[n,f]),dedo);
  return page.evaluate(()=>T.depois());
}
const confere=(r,n,onde)=>{
  assert.ok(r.viram.includes(n),'a rampa vira no fim do lance tocado: '+onde);
  assert.ok(r.face<=.45 && r.pista<=.45,'nenhum talude acima do ângulo do projeto: '+onde);
  assert.ok(r.linhas && r.validas,'todas as linhas continuam, inteiras: '+onde);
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
        // recusado: só porque um talude passaria do ângulo, dito na nota, e sem mudar nada
        assert.match(r.nota,/^Retorno não aplicado — com ele .*entre as cotas -?\d+ e -?\d+ passaria de \d+°/,'a recusa diz o motivo: '+onde);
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
      assert.match(r.nota,/já vira no fim deste lance/,nome+': '+r.nota);assert.ok(r.igual,nome+': nada muda');
      assert.equal(await page.evaluate(()=>histUndo.length),antes,nome+': sem desfazer vazio');
      // o lance de volta passa ao lado do lance 5: tocar nele não tira o retorno do 5
      await page.evaluate(([F])=>T.monta(F,'pilha',[5]),[FORMA]);
      r=await noLance(page,6,.5,dedo);
      assert.ok(r.viram.includes(5),nome+': o toque no lance 6 não tira o retorno do lance 5 — '+JSON.stringify(r));
      if(r.viram.includes(6))confere(r,6,nome+' lance de volta — '+JSON.stringify(r));
      else{assert.match(r.nota,/^Retorno não aplicado — /,r.nota);assert.ok(r.igual,'recusado, nada muda');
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
      else{assert.match(r.nota,/^Retorno não aplicado — /,onde);assert.ok(r.igual,'recusado, nada muda: '+onde);}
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
      alternaRetornoNaChegada({k:'pilha#1',c:objs['pilha#1'].design.corredores.find(c=>c.retornoNaChegada)});s.saiu=!vira();s.notaFim=nota();return s;
    },[[[0,120],[20,420],[180,620],[430,660],[620,520],[650,260],[480,40],[190,0]]]);
    assert.ok(r.tocou && r.marcou,'o toque no último lance marca o retorno na chegada: '+JSON.stringify(r));
    assert.ok(r.face<=.45,'o talude do bloco de cima fica na medida: '+JSON.stringify(r));
    assert.ok(r.continua,'tocar de novo no lance não tira o retorno: '+JSON.stringify(r));assert.match(r.nota,/já vira no fim deste lance/);
    assert.ok(r.saiu,'o toque na curva tira: '+JSON.stringify(r));
    assert.deepEqual(erros,[]);
  }finally{await browser.close();}
});

test('Cava: tirar um retorno deixa os outros nos lances deles, e virar a rampa num bloco conserva os retornos do bloco de cima',pula,async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const {page,erros}=await abre(browser);
    // tocar na curva tira só aquele: os outros continuam no lance deles (a rampa inverte dali em diante)
    for(const [k,ja,sai] of [['pilha',[2,5,7],2],['pilha',[2,5],2],['cava',[2,5,7],5],['cava',[3,6],3]]){
      await page.evaluate(([F,k,ja])=>{T.monta(F,k,ja);T.guarda();},[FORMA,k,ja]);
      const p=await page.evaluate(n=>{const k=T.k,C=objs[k].design.corredores,g=C[C.indexOf(T.lances(k)[n-1])+1].centro,q=g[g.length>>1],s=W2S(q.x,q.y),r=cv.getBoundingClientRect();return {x:r.left+s[0],y:r.top+s[1]};},sai);
      await toca(page,p);const r=await page.evaluate(()=>T.depois()),onde=k+' ['+ja+'] sem o '+sai+' — '+JSON.stringify(r),fica=ja.filter(n=>n!==sai);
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
        c=T.lances('pilha')[n-1];const q=marcaRetornoNoLance('pilha',c.idPartida??null,c,c.centro[c.centro.length>>1]);Object.assign(s,{ok:q.ok,porque:q.motivo,sairam:q.sairam,depois:[T.viram('pilha'),T.viram(u)],med:med(),lances:T.lances(u).length,nadaMudou:estadoAtual()===E0});
        const X=T.linhas(u);regen();s.recalcula=+T.afasta(T.linhas(u),X).toFixed(3);const E=estadoAtual();aplicaEstado(E);regen();s.reabre=+T.afasta(T.linhas(u),X).toFixed(3);return s;
      },[[[0,120],[20,420],[180,620],[430,660],[620,520],[650,260],[480,40],[190,0]],n,solto]),onde='bloco de baixo, lance '+n+(solto?', bloco de cima descongelado':'')+' — '+JSON.stringify(r);
      if(process.env.MOSTRA){console.log(onde);continue;}
      assert.ok(r.preparo,onde);
      if(!r.ok){assert.match(r.porque,/passaria de|não cabe/,onde);assert.ok(r.nadaMudou,'recusado, nada muda, nem o contorno do bloco de cima: '+onde);continue;}
      assert.ok(r.depois[0].includes(n),onde);assert.ok(Math.max(...r.med)<=Math.max(.45,...r.med0.map(x=>x+.11)),'o talude dos dois blocos: '+onde);
      assert.equal(r.lances,r.lances0,'a rampa continua até o fim do bloco de cima: '+onde);
      assert.equal(r.depois[1].length+r.sairam.length,r.antes[1].length,'o retorno de cima que não couber sai e é avisado: '+onde);
      assert.ok(r.depois[1].every(x=>r.antes[1].includes(x)),'os outros ficam nos lances deles: '+onde);
      assert.ok(r.recalcula<=.01&&r.reabre<=.01,onde);
    }
    assert.deepEqual(erros,[]);
  }finally{await browser.close();}
});
