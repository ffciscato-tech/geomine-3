/* Aba Cava — TIRAR UM RETORNO PELA LIXEIRA (24/12/2026: "quando clicar no retorno deve aparecer o símbolo da lixeira para que
   eu possa excluí-lo, e ele volta para o estado pré-retorno").
   O que este teste guarda, com o toque de verdade na tela:
     · tocar na curva, no ↺ dela ou de novo no lance que já vira só SELECIONA o retorno: a lixeira aparece, nada muda;
     · a lixeira (ou a tecla Delete) devolve o DESENHO DE ANTES daquele retorno, com as ferramentas Retorno e Editar, no
       mouse e no dedo; desfazer traz o retorno de volta e refazer tira de novo;
     · tirado depois de salvar e reabrir, o desenho também volta, e o bloco seguinte que o retorno tinha descongelado volta a
       ficar congelado; os outros retornos ficam onde estavam;
     · tocar numa linha perto da curva continua selecionando a linha; Esc e a troca de ferramenta tiram a seleção;
     · a marca que ficou sem retorno (a rampa não vira mais por ela) não aparece, não responde ao toque e não avisa no painel;
       tocar onde não há lance para virar não deixa marca (25/12/2026).
   Motor isolado no Chromium pelo Playwright; sem Playwright o teste é pulado. Só formas sintéticas. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
const pula={skip:playwright?false:'Playwright não está instalado',timeout:300000};
const FORMA=[[0,180],[30,630],[270,930],[645,990],[930,780],[975,390],[720,60],[285,0]];
const NA_PAGINA=`(()=>{
  window.T={};
  T.campo=(id,v)=>{const e=document.getElementById(id);if(e.type==='checkbox')e.checked=v;else e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));};
  T.monta=(F,k,nb=8)=>{for(const a of Object.keys(objs))if(a.includes('#'))delete objs[a];travaSk=null;congelada=null;retornoSel=null;
    Object.assign(objs[k],{base:F.map(v=>({x:1000+v[0],y:2000+v[1]})),anc:null,bermas:{},retornos:[],design:null});delete objs[k].prm;sel=null;blocoAtivo=k;
    T.campo(k+'_nb',nb);T.campo(k+'_berma',5);T.campo(k+'_face',k==='pilha'?33:55);T.campo(k+'_rampa_on',true);T.campo(k+'_rampa_larg',10);T.campo(k+'_rampa_raio',5);regen();vistaManual=false;ajustarVista();redesenha();T.k=k;};
  T.lances=k=>objs[k].design.corredores.filter(c=>!c.gancho);
  T.linhas=()=>Object.fromEntries(Object.keys(objs).filter(k=>objs[k].design).map(k=>[k,objs[k].design.aneis.map(L=>L.P.map(q=>({x:q.x,y:q.y})))]));
  T.viram=k=>{let n=0;const r=[];for(const c of objs[k].design.corredores){if(c.gancho)r.push(n);else n++;}return r;};
  T.afasta=(A,B)=>Object.keys({...A,...B}).reduce((m,k)=>A[k]?.length!==B[k]?.length?Infinity:Math.max(m,...A[k].map((L,i)=>desvioEntreLinhas(L,B[k][i]))),0);
  T.nota=()=>(document.getElementById('cv_nota')?.textContent||'').trim();
  T.tela=q=>{const s=W2S(q.x,q.y),r=cv.getBoundingClientRect();return {x:r.left+s[0],y:r.top+s[1]};};
  T.lance=n=>{const c=T.lances(T.k)[n-1].centro;return T.tela(c[c.length>>1]);};
  T.gancho=n=>{const C=objs[T.k].design.corredores;return C[C.indexOf(T.lances(T.k)[n-1])+1];};
  T.curva=(n,marca)=>{const g=T.gancho(n);return T.tela(marca?g.centroCirc:g.centro[g.centro.length>>1]);};
  T.lixeira=()=>{const b=lixeiraDoRetorno(),r=cv.getBoundingClientRect();return b&&{x:r.left+b.x,y:r.top+b.y};};
  T.usa=id=>document.getElementById(id).click();
  T.reabre=()=>{const E=estadoAtual();retornosFeitos.length=0;aplicaEstado(E);regen();redesenha();};
})()`;
async function abre(browser,opcoes={}){
  const page=await browser.newPage({viewport:{width:1200,height:860},...opcoes}),erros=[];
  page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept().catch(()=>{}));
  await page.setContent(fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8'),{waitUntil:'load'});
  await page.addScriptTag({path:path.join(__dirname,'../../../vendor/clipper.js')});
  await page.waitForFunction(()=>typeof apagaRetorno==='function'&&window.__api);await page.evaluate(NA_PAGINA);
  const toca=async(p,dedo)=>{assert.ok(p,'há onde tocar');if(dedo)await page.touchscreen.tap(p.x,p.y);else await page.mouse.click(p.x,p.y);await page.waitForTimeout(60);},
    em=(f,...a)=>page.evaluate(([f,a])=>f.split('.').reduce((o,n)=>o[n],{T})(...a),['T.'+f,a]);
  return {page,erros,toca,em};
}

test('Cava: tocar no retorno mostra a lixeira, e a lixeira devolve o desenho de antes dele',pula,async()=>{
  const browser=await playwright.chromium.launch();
  try{
    for(const dedo of [false,true]){
      const {page,erros,toca,em}=await abre(browser,dedo?{hasTouch:true}:{});
      for(const [k,n,tool,onde] of [['pilha',2,'t_retorno','curva'],['pilha',4,'t_editar','curva'],['pilha',3,'t_editar','marca'],['cava',2,'t_editar','curva'],['cava',3,'t_retorno','lance']]){
        const nome=[k,'lance '+n,tool,onde,dedo?'dedo':'mouse'].join(', ');
        await em('monta',FORMA,k);await em('usa','t_retorno');
        await page.evaluate(()=>{T.A=T.linhas();});await toca(await em('lance',n),dedo);
        assert.deepEqual(await em('viram',k),[n],'marcou: '+nome+' — '+await em('nota'));
        await page.evaluate(()=>{T.B=T.linhas();T.hist=histUndo.length;});await em('usa',tool);assert.equal(await em('lixeira'),null,'sem seleção não há lixeira: '+nome);
        await toca(onde==='lance'?await em('lance',n):await em('curva',n,onde==='marca'),dedo);
        const s=await page.evaluate(()=>({nota:T.nota(),igual:T.afasta(T.B,T.linhas()),hist:histUndo.length-T.hist,sel}));
        assert.match(s.nota,/^Retorno da cota .* selecionado\. Toque na lixeira/,nome);assert.deepEqual([s.igual,s.hist,s.sel],[0,0,null],'selecionar não muda nada: '+nome);
        await toca(await em('lixeira'),dedo);
        const r=await page.evaluate(()=>({nota:T.nota(),volta:T.afasta(T.A,T.linhas()),viram:T.viram(T.k),lixeira:T.lixeira()}));
        assert.ok(r.volta<=.001&&!r.viram.length&&!r.lixeira,'o desenho de antes: '+nome+' — '+JSON.stringify(r));assert.match(r.nota,/removido: o desenho voltou a como era antes dele/);
        const h=await page.evaluate(()=>{desfaz();const a=[T.afasta(T.B,T.linhas()),T.viram(T.k)];refaz();return [...a,T.afasta(T.A,T.linhas()),T.viram(T.k)];});
        assert.ok(h[0]<=.001&&h[1][0]===n&&h[2]<=.001&&!h[3].length,'desfazer e refazer: '+nome+' — '+JSON.stringify(h));
      }
      assert.deepEqual(erros,[]);await page.close();
    }
  }finally{await browser.close();}
});

test('Cava: tirar um retorno depois de reabrir, com outros retornos e com o bloco seguinte',pula,async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const {page,erros,toca,em}=await abre(browser);
    // o do meio marcado por último: os outros voltam a como estavam, com a lembrança da sessão ou depois de reabrir
    for(const [k,ja] of [['pilha',[2,5]],['pilha',[3,6]],['cava',[2,6]]])for(const reabre of [false,true]){
      await em('monta',FORMA,k);await em('usa','t_retorno');for(const n of ja)await toca(await em('lance',n));
      assert.deepEqual(await em('viram',k),ja);await page.evaluate(()=>{T.A=T.linhas();});await toca(await em('lance',4));
      assert.deepEqual(await em('viram',k),[ja[0],4,ja[1]],await em('nota'));if(reabre)await em('reabre');
      await em('usa','t_editar');await toca(await em('curva',4));await toca(await em('lixeira'));
      const r=await page.evaluate(()=>({volta:+T.afasta(T.A,T.linhas()).toFixed(3),viram:T.viram(T.k),nota:T.nota()}));
      assert.deepEqual(r.viram,ja,k+' — '+JSON.stringify(r));assert.ok(r.volta<=(reabre?.05:.001),k+(reabre?' reaberto':'')+' — '+JSON.stringify(r));
    }
    // a linha de chegada é o começo congelado do bloco seguinte: o retorno a descongela, e sem ele ela volta a ficar congelada
    for(const reabre of [false,true]){
      const r=await page.evaluate(([F,reabre])=>{
        T.monta(F,'pilha');T.campo('pilha_berma',6);regen();const d=objs.pilha.design,z=[...new Set(d.aneis.map(a=>a.z))].sort((x,y)=>x-y)[5],u='pilha#1';
        sel={alvo:'pilha',idx:d.aneis.findIndex(a=>a.z===z)};limiteDeLinhaExistente(null);regen();ferramenta='editar';
        const A=T.linhas(),out=[];
        for(let n=1;n<=T.lances('pilha').length-1;n++){
          const c=T.lances('pilha')[n-1],q=c.centro[c.centro.length>>1],j=objs.pilha.design.corredores.indexOf(c);marcaHistorico();
          let m=marcaRetornoNoLance('pilha',null,c,q);if(m.bloco)m=retornoDescongelandoOBloco('pilha',null,objs.pilha.design.corredores[j],q,m);
          if(!m.ok){desfaz();out.push({n,ok:false});continue;}
          const x=marcasDasRampas(objs.pilha).find(x=>lanceDaMarca(objs.pilha.design,x)?.ordem===m.ordem);lembraRetorno({k:'pilha',id:null,i:x.i,chegada:false});
          const solto=objs[u].solto;if(reabre)T.reabre();const guardou=objs[u].solto===solto;
          selecionaRetorno(retornosNaTela('pilha').find(y=>y.i===x.i));const lixo=!!lixeiraDoRetorno();apagaRetorno();
          out.push({n,ok:true,solto,guardou,lixo,volta:+T.afasta(A,T.linhas()).toFixed(3),fim:objs[u].solto,viram:T.viram('pilha'),nota:T.nota()});
          if(T.afasta(A,T.linhas())>.001){desfaz();desfaz();}
        }
        return out;
      },[[[0,120],[20,420],[180,620],[430,660],[620,520],[650,260],[480,40],[190,0]],reabre]);
      if(process.env.MOSTRA)console.log(JSON.stringify(r));
      assert.ok(r.some(x=>x.ok),'algum lance vira: '+JSON.stringify(r));
      for(const x of r.filter(x=>x.ok)){assert.ok(x.lixo&&x.guardou,JSON.stringify(x));assert.ok(x.volta<=(reabre?.05:.001)&&!x.viram.length,'o desenho de antes: '+JSON.stringify(x));assert.equal(+x.fim,0,'o bloco seguinte volta a ficar congelado: '+JSON.stringify(x));}
    }
    assert.deepEqual(erros,[]);
  }finally{await browser.close();}
});

test('Cava: a lixeira do retorno não atrapalha a seleção de linha, e some com Esc, outro toque ou outra ferramenta',pula,async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const {page,erros,toca,em}=await abre(browser);
    await em('monta',FORMA,'pilha');await em('usa','t_retorno');await toca(await em('lance',3));await em('usa','t_editar');
    await page.evaluate(()=>{const c=T.gancho(3).centroCirc;vistaManual=true;escala=3;ox=cv.clientWidth/2-c.x*escala;oy=cv.clientHeight/2+c.y*escala;redesenha();});
    // a linha que contorna a curva continua sendo a linha
    const linha=await page.evaluate(()=>{const g=T.gancho(3),an=objs.pilha.design.aneis;let m=null;for(const [i,a] of an.entries())if(i<an.length-1)for(let n=0;n<a.P.length;n++){const A=a.P[n],B=a.P[(n+1)%a.P.length],v={x:(A.x+B.x)/2,y:(A.y+B.y)/2},d=distAoAnel(g.poly,v);if(Math.hypot(A.x-B.x,A.y-B.y)*escala<40||dentroDe(g.poly,v)||(rampaNoPonto(v,0)?.dentro)||an.some((o,j)=>j!==i&&distAoAnel(o.P,v)*escala<4))continue;if(!m||d<m.d)m={d,i,v};}return {i:m.i,...T.tela(m.v)};});
    await toca(linha);assert.equal(await page.evaluate(()=>sel?.idx),linha.i,'a linha é selecionada');assert.equal(await em('lixeira'),null);
    const escolhe=async()=>{await toca(await em('curva',3));assert.ok(await em('lixeira'),'a lixeira aparece');assert.equal(await page.evaluate(()=>sel),null);};
    await escolhe();await page.keyboard.press('Escape');assert.equal(await em('lixeira'),null,'Esc');assert.equal(await page.evaluate(()=>ferramenta),'editar','Esc tira só a seleção');
    await escolhe();await toca(linha);assert.equal(await em('lixeira'),null,'outro toque');
    await escolhe();await em('usa','t_mover');assert.equal(await em('lixeira'),null,'outra ferramenta');await em('usa','t_editar');assert.equal(await em('lixeira'),null);
    // apagar pelo teclado
    await escolhe();await page.keyboard.press('Delete');assert.deepEqual(await em('viram','pilha'),[],'Delete tira');assert.match(await em('nota'),/^Retorno removido/);
    // marca sem retorno (a rampa não passa mais por ela): não aparece, não responde ao toque, não conta e não avisa; continua gravada
    const s=await page.evaluate(()=>{const p=objs.pilha.base[5],m={x:p.x+400,y:p.y-400};objs.pilha.retornos=[m];regen();vistaManual=false;ajustarVista();vistaManual=true;escala*=.6;redesenha();T.A=T.linhas();
      return {n:retornosNaTela('pilha').length,motivo:(objs.pilha.design.avisos||[]).some(a=>/fora do alcance da rampa/.test(a)),painel:[...document.querySelectorAll('.aviso')].some(e=>/fora do alcance da rampa/.test(e.textContent)),...T.tela(m)};});
    assert.deepEqual([s.n,s.motivo,s.painel],[0,true,false]);
    await toca(s);assert.equal(await em('lixeira'),null);await em('usa','t_retorno');await toca(s);assert.equal(await em('lixeira'),null);await em('usa','t_editar');
    const f=await page.evaluate(()=>({n:objs.pilha.retornos.length,muda:T.afasta(T.A,T.linhas())}));assert.deepEqual(f,{n:1,muda:0});
    // o ↺ de um retorno que existe não conta a marca que sobrou
    const u=await page.evaluate(()=>{const c=objs.pilha.design.corredores.filter(c=>!c.gancho)[1],q=c.centro[c.centro.length>>1];objs.pilha.retornos.push({x:q.x,y:q.y});regen();return retornosNaTela('pilha').map(r=>[r.i,r.n]);});
    assert.deepEqual(u,[[1,'']]);
    // tocar na linha desenhada onde a rampa não tem lance para virar não deixa marca, e a barra diz por quê
    const w=await page.evaluate(()=>{objs.pilha.retornos=[];T.campo('pilha_rampa_on',false);regen();const p=objs.pilha.base[0],q=objs.pilha.base[1];ajustarVista();redesenha();return {h:histUndo.length,...T.tela({x:(p.x+q.x)/2,y:(p.y+q.y)/2})};});
    await em('usa','t_retorno');await toca(w);assert.match(await em('nota'),/^Retorno não aplicado/);
    assert.deepEqual(await page.evaluate(()=>[objs.pilha.retornos.length,histUndo.length]),[0,w.h]);
    assert.deepEqual(erros,[]);
  }finally{await browser.close();}
});
