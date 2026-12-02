/* Aba Cava — apagar a rampa (pedido de 02/12/2026: "implementar a função de apagar rampa. Pode ser
   um iconezinho, porque se eu não quiser mais fazer com rampa, eu tenho a opção de apagar"). O
   comportamento completo é conferido no aplicativo (roteiro de navegador com toques de verdade no
   botão: apagar, desfazer, religar, linha congelada, dois e três trechos, limite editado, 2D e
   recorte, na pilha e na cava); aqui ficam as regras que não podem se perder. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const fonte=fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8');
const corpo=n=>{const i=fonte.indexOf('function '+n+'('),f=fonte.indexOf('\n}\n',i);assert(i>0&&f>i,n);return fonte.slice(i,f+3);};

/* O gerador e as funções do acompanhamento carregados do próprio arquivo do motor, sem tela (o
   mesmo arranjo de cava-bloco-descongela.test.cjs), mais as do apagar a rampa. Formas sintéticas. */
const i0=fonte.indexOf('function dedup('),g0=fonte.indexOf('function geraDesign(',i0),f0=fonte.indexOf('\n}\n',g0);
assert(i0>0&&g0>i0&&f0>g0,'trecho do gerador');
function ambiente(){
  const ctx={window:{}};vm.createContext(ctx);
  vm.runInContext(`
    const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), rad=g=>g*Math.PI/180, fmt=(n,c=1)=>(isFinite(n)?n:0).toFixed(c);
    ${fonte.slice(i0,f0+3)}
    const objs={}, tipoDe=k=>k.indexOf("pilha")===0?"pilha":"cava", parametros=()=>({}), $=()=>null;
    let blocoAtivo="pilha", segueUmaVez=null, rastroDaRampa=null;
    const travasFixas=k=>{ const o=objs[k]; return (o && o.bermas && Array.isArray(o.bermas._travas)) ? o.bermas._travas : []; };
    const travaDe=k=>{ const f=travasFixas(k); return f.length ? f : null; };
    const entradaHerdadaDoBloco=()=>null;
    const soltaPinos=t=>{ t.P=null; t.projecaoEntrada=null; };
    const anelDaGeracao=(d,g)=>(d && d.aneis && d.aneis[d.aneis.length-1-g]) || null;
    const alvos=()=>Object.keys(objs);
    ${['anelDeBancadaValido','bancadaContida','parametrosDe','linhaDePartida','contornoSeCruza','invasaoDasFixadas','campoEntre','anelMudou','acompanhaParalelo','transportaParaDentro','ehContinuacao','blocoCongelado',
       'linhaDeApoio','alinhaFormas','acompanhaBlocoAnterior','geraSeguindo','trechoTemRampa','defineRampaDoTrecho','limiteAindaAutomatico','preparaTrocaDaRampa','encerraTrocaDaRampa'].map(corpo).join('\n')}
    const geraCru=k=>{ const o=objs[k]; return geraDesign(o.base, parametrosDe(k), tipoDe(k), o.anc||null, o.bermas||{}, travaDe(k), o.retornos||[], !o.paiDe, null); };
    // o mesmo laço do regen: o anterior primeiro, cada trecho gerado por geraSeguindo, cotas somadas depois; e o mesmo registro do rastro
    function regen(){
      for(const k of Object.keys(objs)){
        const o=objs[k], nAntes=o.design ? o.design.aneis.length : 0, gs=geraSeguindo(k, ()=>geraCru(k), nAntes);
        if(rastroDaRampa && segueUmaVez && segueUmaVez.has(k)){ if(gs.motivo) rastroDaRampa.ficaram.push({k, motivo:gs.motivo}); else if(gs.levou) rastroDaRampa.limpos.push(k); }
        o.design=gs.design;
        if(o.z0) for(const a of o.design.aneis) a.z+=o.z0;
      }
    }
    // o que o ✂ faz: o trecho k passa a terminar na linha idx e nasce a continuação
    function divide(k, idx, nk){
      const o=objs[k], a=o.design.aneis[idx], T=tipoDe(k), P0=parametrosDe(k), usado=Math.abs(a.z-(o.z0||0));
      const part=linhaDePartida(a, T, P0.berma), pe=part.tp==="pe";
      o.prm=Object.assign({}, P0, {H:usado});
      objs[nk]={base:part.pontos, anc:null, bermas:{}, prm:Object.assign({}, P0, {H:Math.max(0,P0.H-usado)}), z0:a.z, paiDe:k, comoPe:pe, comoCrista:!pe, retornos:[]};
      regen();
    }
    // o miolo do apagaRampa (sem tela): prepara olhando o desenho como está, desliga, gera, encerra
    function apaga(quais){ preparaTrocaDaRampa(quais, true); for(const k of quais){ defineRampaDoTrecho(k, false); objs[k].retornos=[]; } let r; try{ regen(); } finally{ r=encerraTrocaDaRampa(); } return JSON.stringify(r); }
    function religa(k){ preparaTrocaDaRampa([k], false); defineRampaDoTrecho(k, true); try{ regen(); } finally{ encerraTrocaDaRampa(); } }
    this.api={objs, regen, divide, apaga, religa, linhaDeApoio, limiteAindaAutomatico, trechoTemRampa, anelMudou, distAoAnel, blocoCongelado, geraDesign, parametrosDe,
      estado:()=>JSON.stringify({segue:segueUmaVez, rastro:rastroDaRampa}),
      novo:(k,base,prm,anc)=>{ for(const q of Object.keys(objs)) delete objs[q]; objs[k]={base:base.map(p=>({x:p[0],y:p[1]})), anc:anc||null, bermas:{}, prm:Object.assign({},prm), retornos:[]}; regen(); }};
  `,ctx);
  return ctx.api;
}
const PRM={H:60,banco:10,face:34,berma:8,rampaOn:true,rampaL:12,rampaG:10,raioMin:0,dir:1};
const OCT=[[0,0],[260,-40],[420,60],[470,260],[380,430],[180,480],[20,400],[-70,220]];
const xy=L=>L.map(q=>[+q.x.toFixed(3),+q.y.toFixed(3)]);
// pilha de 6 bancadas COM rampa, dividida na cota 30: na crista (a berma é aberta sozinha) ou no pé (a própria linha vira o limite)
function dividida(tp){
  const G=ambiente();G.novo('pilha',OCT,PRM,{x:OCT[6][0],y:OCT[6][1]});
  const an=G.objs.pilha.design.aneis,idx=an.findIndex((a,i)=>a.tp===tp&&Math.abs(a.z-30)<1e-6&&i>0);
  assert(idx>0,tp+' da cota 30');
  G.divide('pilha',idx,'pilha#1');
  return G;
}
// desenho de referência: um trecho só, sem rampa — todas as linhas, por cota e tipo
function semRampa(G){
  const d=G.geraDesign(OCT.map(p=>({x:p[0],y:p[1]})),Object.assign({},PRM,{rampaOn:false}),'pilha',null,{},null,[],true,null);
  return d.aneis.map(a=>({z:a.z,tp:a.tp,P:a.P}));
}
const piorContra=(G,ref)=>{let pior=0;for(const k of Object.keys(G.objs))for(const a of G.objs[k].design.aneis){const r=ref.find(q=>Math.abs(q.z-a.z)<1e-6&&q.tp===a.tp);assert(r,'linha '+a.tp+' na cota '+a.z);
  for(const q of a.P)pior=Math.max(pior,G.distAoAnel(r.P,q));for(const q of r.P)pior=Math.max(pior,G.distAoAnel(a.P,q));}return pior;};

test('o ícone fica na barra, junto dos outros dois da rampa, e chama o apagar',()=>{
  const iR=fonte.indexOf('id="t_rampa"'),iV=fonte.indexOf('id="t_retorno"'),iA=fonte.indexOf('id="b_sem_rampa"'),iS=fonte.indexOf('id="t_secao"');
  assert(iR>0&&iV>iR&&iA>iV&&iS>iA,'Marcar início da rampa · Retorno · Apagar a rampa, nesta ordem');
  const b=fonte.slice(fonte.lastIndexOf('<button',iA),fonte.indexOf('</button>',iA));
  assert.match(b,/class="ccmgis-tool" title="Apagar a rampa" aria-label="Apagar a rampa" data-tooltip="Apagar a rampa"/);
  assert.match(b,/<path class="risca" d="[^"]+"\/>/,'a rampa riscada');
  assert.match(fonte,/\$\("b_sem_rampa"\)\.onclick=\(\)=>apagaRampa\(\);/);
  /* cores nos dois temas: a rampa na cor do "Marcar início", o risco em vermelho */
  assert.match(fonte,/#ccmgisV74Toolbar #b_sem_rampa svg \.risca\{stroke:#ff6b6b;stroke-width:2\.3;\}/);
  assert.match(fonte,/body\.ccmgis-claro #ccmgisV74Toolbar #b_sem_rampa svg \.risca\{stroke:#c92d35;\}/);
  /* sem card e sem janela: nenhuma pergunta no caminho */
  assert.doesNotMatch(corpo('apagaRampa'),/confirm\(|prompt\(|alert\(/);
});

test('apagar: desliga a rampa dos trechos, tira os retornos, com um Desfazer só',()=>{
  const c=corpo('apagaRampa');
  /* quais trechos: todos os que têm rampa; com linha selecionada num desenho de vários trechos, só o dela */
  assert.match(c,/const com=todos\.filter\(trechoTemRampa\);/);
  assert.match(c,/let quais=com, soDaLinha=false;\s+if\(sel && com\.length>1 && com\.includes\(sel\.alvo\)\)\{ quais=\[sel\.alvo\]; soDaLinha=true; \}/);
  /* nada para apagar: avisa e não gasta um Desfazer */
  const iSem=c.indexOf('if(!com.length){'),iMarca=c.indexOf('marcaHistorico();');
  assert(iSem>0&&iMarca>iSem);
  assert.match(c.slice(iSem,iMarca),/Este desenho já está sem rampa\.[^]*Marcar início da rampa[^]*return false;/);
  /* a ordem importa: olha o desenho COMO ESTÁ antes de desligar, depois desliga e gera de novo */
  const iPrep=c.indexOf('preparaTrocaDaRampa(quais, true);'),iDesl=c.indexOf('defineRampaDoTrecho(k, false); objs[k].retornos=[];'),iReg=c.indexOf('try{ regen(); } finally{ r=encerraTrocaDaRampa(); }');
  assert(iMarca<iPrep&&iPrep<iDesl&&iDesl<iReg,'marca o histórico, prepara, desliga, gera');
  /* se sem a rampa o desenho não fecha, nada muda */
  assert.match(c,/const falhou=quais\.find\(k=>!objs\[k\] \|\| objs\[k\]\.erro \|\| !objs\[k\]\.design\);\s+if\(falhou\)\{\s+desfaz\(\); histRedo\.pop\(\); atualizaBotoesHist\(\);/);
  /* a nota diz o que aconteceu, o que sobrou e como voltar */
  assert.match(c,/Ainda há rampa em/);
  assert.match(c,/O <b>Desfazer<\/b> devolve; para fazer outra, <b>Marcar início da rampa<\/b> e um toque no limite, onde ela começa\./);
});

test('ligar e desligar a rampa de um trecho: nos parâmetros dele e, quando é o trecho do painel, na caixinha',()=>{
  const cod=corpo('trechoTemRampa')+corpo('defineRampaDoTrecho');
  const monta=(objs,ativo)=>{
    const caixas={cava_rampa_on:{checked:true},pilha_rampa_on:{checked:true}};
    const f=new Function('objs','$','tipoDe','parametrosDe','blocoAtivo',cod+' return {trechoTemRampa,defineRampaDoTrecho};');
    const tipoDe=k=>k.indexOf('pilha')===0?'pilha':'cava';
    const parametrosDe=k=>objs[k].prm||{rampaOn:caixas[tipoDe(k)+'_rampa_on'].checked,rampaG:10};
    return Object.assign(f(objs,id=>caixas[id],tipoDe,parametrosDe,ativo),{caixas});
  };
  /* um trecho só, ainda sem parâmetros próprios: quem manda é a caixinha */
  let objs={pilha:{base:[1,2,3]}},m=monta(objs,'cava');
  assert.equal(m.trechoTemRampa('pilha'),true);
  m.defineRampaDoTrecho('pilha',false);
  assert.equal(m.caixas.pilha_rampa_on.checked,false); assert.equal(m.trechoTemRampa('pilha'),false);
  assert.equal(m.caixas.cava_rampa_on.checked,true,'a caixinha do outro tipo não é tocada');
  /* dois trechos com parâmetros próprios: muda só o pedido; a caixinha acompanha só o trecho do painel */
  objs={pilha:{base:[1],prm:{rampaOn:true,rampaG:10,H:30}},'pilha#1':{base:[1],prm:{rampaOn:true,rampaG:10,H:30}}}; m=monta(objs,'pilha#1');
  m.defineRampaDoTrecho('pilha',false);
  assert.equal(objs.pilha.prm.rampaOn,false); assert.equal(objs.pilha.prm.H,30,'os outros parâmetros ficam');
  assert.equal(objs['pilha#1'].prm.rampaOn,true); assert.equal(m.caixas.pilha_rampa_on.checked,true,'o painel é do trecho de cima, que continua com rampa');
  m.defineRampaDoTrecho('pilha#1',false);
  assert.equal(objs['pilha#1'].prm.rampaOn,false); assert.equal(m.caixas.pilha_rampa_on.checked,false);
  m.defineRampaDoTrecho('pilha#1',true);
  assert.equal(m.trechoTemRampa('pilha#1'),true); assert.equal(m.caixas.pilha_rampa_on.checked,true); assert.equal(m.trechoTemRampa('pilha'),false);
});

test('a linha congelada (❄) fica onde está: o desenho dela passa a ser o contorno, sem o recorte da rampa',()=>{
  const c=corpo('preparaTrocaDaRampa');
  assert.match(c,/const W=\+parametrosDe\(k\)\.rampaL\|\|0;\s+for\(const t of travasFixas\(k\)\)\{ if\(estavaLigada\) congeladaSemRampa\(t, W\); else congeladaComRampa\(t\); \}/);
  /* as duas funções, de verdade, numa junta sintética (um quadrado de 400 m) */
  const offsetQuadrado=(L,d)=>{const xs=L.map(q=>q.x),ys=L.map(q=>q.y),x0=Math.min(...xs)-d,x1=Math.max(...xs)+d,y0=Math.min(...ys)-d,y1=Math.max(...ys)+d;return [{x:x0,y:y0,si:0},{x:x1,y:y0,si:1},{x:x1,y:y1,si:2},{x:x0,y:y1,si:3}];};
  const areaAssinada=P=>{let a=0;for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length];a+=p.x*q.y-q.x*p.y;}return a/2;};
  const linha=fonte.slice(fonte.indexOf('const assinaturaDoContorno='),fonte.indexOf('\n',fonte.indexOf('const assinaturaDoContorno=')));
  const f=new Function('offsetU','areaAssinada','soltaPinos',linha+corpo('congeladaSemRampa')+corpo('congeladaComRampa')+' return {congeladaSemRampa,congeladaComRampa};')
    (offsetQuadrado,areaAssinada,t=>{t.P=null;t.projecaoEntrada=null;});
  const Q=()=>[{x:0,y:0,si:0},{x:400,y:0,si:1},{x:400,y:400,si:2},{x:0,y:400,si:3}];
  const lados=L=>[Math.max(...L.map(q=>q.x))-Math.min(...L.map(q=>q.x)),Math.max(...L.map(q=>q.y))-Math.min(...L.map(q=>q.y))];
  /* antes de a rampa completar uma volta: o contorno não muda e o desenho passa a ser ele (o entalhe some) */
  let t={g:4,S:Q(),Sin:Q(),P:[{x:0,y:0},{x:200,y:0},{x:200,y:12},{x:260,y:12},{x:260,y:0},{x:400,y:0},{x:400,y:400},{x:0,y:400}],projecaoEntrada:{a:1},est:{voltas:0,z:20,Hef:20}};
  f.congeladaSemRampa(t,12);
  assert.deepEqual(t.S.map(q=>[q.x,q.y]),Q().map(q=>[q.x,q.y]));assert.deepEqual(t.P.map(q=>[q.x,q.y]),Q().map(q=>[q.x,q.y]));
  assert.equal(t.projecaoEntrada,null);assert.equal(t.semRampa,undefined);assert.deepEqual(t.P.map(q=>q.si),[0,1,2,3],'os vértices continuam sendo de arrastar');
  f.congeladaComRampa(t);assert.equal(t.P,null,'religada: o desenho é refeito do contorno, com o recorte');assert.deepEqual(lados(t.S),[400,400]);
  /* depois de uma volta completa: a linha desenhada estava uma largura de rampa para dentro, na volta inteira — é ali que ela fica */
  t={g:8,S:Q(),Sin:Q(),P:null,est:{voltas:1,z:40,Hef:40}};
  f.congeladaSemRampa(t,12);
  assert.deepEqual(lados(t.S),[376,376],'contorno recuado 12 m de cada lado');assert.deepEqual(lados(t.Sin),[376,376]);assert.deepEqual(lados(t.P),[376,376]);
  assert.equal(t.est.voltas,0);assert.equal(t.est.z,40,'o resto do estado fica');assert.equal(t.semRampa.voltas,1);assert.deepEqual(lados(t.semRampa.S),[400,400]);
  /* religada sem ninguém ter mexido na linha: volta o contorno de antes e a conta das voltas */
  f.congeladaComRampa(t);
  assert.deepEqual(lados(t.S),[400,400]);assert.deepEqual(lados(t.Sin),[400,400]);assert.equal(t.est.voltas,1);assert.equal(t.semRampa,undefined);assert.equal(t.P,null);
  /* mexeram na linha enquanto estava sem rampa: fica o contorno editado, e o guardado é descartado */
  f.congeladaSemRampa(t,12);t.S[2]={x:t.S[2].x-5,y:t.S[2].y-5,si:2};
  f.congeladaComRampa(t);
  assert.equal(t.semRampa,undefined);assert.equal(t.est.voltas,0);assert.equal(Math.max(...t.S.map(q=>q.x)),388,'o contorno recuado, com a edição, é o que vale');
  /* junta sem estado de rampa (projeto antigo) ou sem contorno: não quebra */
  t={g:2,S:Q(),Sin:Q(),P:null,est:null};f.congeladaSemRampa(t,12);assert.deepEqual(lados(t.P),[400,400]);
  f.congeladaSemRampa({g:1,S:null},12);f.congeladaComRampa(null);
});

test('o limite do trecho seguinte perde o degrau da rampa quando ainda é a linha em que nasceu — congelado ou não',()=>{
  const p=corpo('preparaTrocaDaRampa'),a=corpo('limiteAindaAutomatico'),s=corpo('acompanhaBlocoAnterior'),r=corpo('regen');
  assert.match(p,/segueUmaVez=new Set\(cont\.filter\(k=>limiteAindaAutomatico\(k, quais, estavaLigada\)\)\);/);
  /* dois jeitos de nascer: a linha de partida tirada da última linha do anterior… */
  assert.match(a,/if\(ap && ap\.N && !anelMudou\(o\.base, ap\.N, 0\.03\)\) return true;/);
  /* …ou, na divisão feita numa linha do próprio tipo de partida, a linha que o anterior geraria logo depois (com a rampa como estava) */
  assert.match(a,/if\(quais && quais\.includes\(pk\)\) P0=Object\.assign\(\{\}, P0, \{rampaOn:!!estavaLigada\}\);/);
  assert.match(a,/Object\.assign\(\{\}, P0, \{H:\(\+P0\.H\|\|0\)\+\(\+P0\.banco\|\|0\)\}\)/);
  assert.match(a,/if\(part && part\.pontos && part\.pontos\.length>=3 && !anelMudou\(o\.base, part\.pontos, 0\.03\)\) return true;/);
  /* limite já editado: fica como está e entra na nota */
  assert.match(p,/if\(!segueUmaVez\.has\(k\) && quais\.includes\(objs\[k\]\.paiDe\)\) rastroDaRampa\.ficaram\.push\(\{k, motivo:"já tinha sido mexido"\}\);/);
  /* é a única situação em que um trecho congelado acompanha, e só nesta geração */
  assert.match(s,/const umaVez=!!\(segueUmaVez && segueUmaVez\.has\(k\)\);\s+if\(!ap \|\| !antes \|\| !\(o\.solto \|\| umaVez\)\) return null;/);
  assert.match(s,/\(umaVez \|\| !anelMudou\(o\.base, antes\.N, 0\.03\)\)\);\s+if\(umaVez && !intacto\) return null;/);
  assert.match(corpo('encerraTrocaDaRampa'),/segueUmaVez=null; rastroDaRampa=null;/);
  assert.match(fonte,/let segueUmaVez=null;/);
  /* quem avisa desses trechos é o apagar, não o aviso de "bloco descongelado não acompanhou" */
  assert.match(r,/if\(rastroDaRampa && segueUmaVez && segueUmaVez\.has\(k\)\)\{[^\n]*\n\s+if\(gs\.motivo\) rastroDaRampa\.ficaram\.push\(\{k, motivo:gs\.motivo\}\); else if\(gs\.levou\) rastroDaRampa\.limpos\.push\(k\);\s+\}else if\(gs\.motivo\) naoSeguiram\.push/);
});

test('para voltar a ter rampa: Marcar início da rampa num trecho sem rampa religa a rampa dele',()=>{
  const i=fonte.indexOf('}else if(ferramenta==="rampa"){'),j=fonte.indexOf('}else if(ferramenta==="retorno"){',i),t=fonte.slice(i,j);
  assert(i>0&&j>i);
  /* só o religar trata o limite do trecho seguinte; a rampa que só muda de lugar não mexe nele (ver
     cava-vertice-e-rampa-congelada.test.cjs para o que acontece por dentro das linhas congeladas) */
  assert.match(t,/const kR=melhor\.k, religa=!trechoTemRampa\(kR\);\s+if\(religa\) preparaTrocaDaRampa\(\[kR\], false\);\s+objs\[kR\]\.anc=\{x:p\.x,y:p\.y\};\s+if\(religa\) defineRampaDoTrecho\(kR, true\);/);
  assert.match(t,/try\{ regen\(\); prendeRampaNasCongeladas\(kR, regR\); \} finally\{ if\(religa\) encerraTrocaDaRampa\(\); \}/);
  assert.match(t,/Rampa de volta neste trecho/);
  /* um histórico só: o Desfazer devolve o desenho sem rampa */
  assert.equal((t.match(/marcaHistorico\(\);/g)||[]).length,1);
  assert.match(fonte,/rampa:"[^"]*num trecho sem rampa, o toque faz a rampa de novo a partir dali"/);
});

test('a caixinha "Rampa ativa" do painel passa pelo mesmo caminho (e não apaga os retornos)',()=>{
  const i=fonte.indexOf('const trocaRampa=!!(tipoCampo && /_rampa_on$/.test(el.id)'),j=fonte.indexOf('sincNb("cava"); sincNb("pilha");',i),t=fonte.slice(i,j);
  assert(i>0&&j>i&&j-i<2200);
  assert.match(t,/if\(trocaRampa\) preparaTrocaDaRampa\(\[blocoAtivo\], !el\.checked\);/,'o painel já gravou o valor novo; o desenho ainda é o de antes');
  assert.match(t,/try\{\s+regen\(\);[^]*\} finally\{ if\(trocaRampa\) encerraTrocaDaRampa\(\); \}/);
  assert.doesNotMatch(t,/retornos=\[\]/);
});

/* ---- o comportamento, com o gerador de verdade ---- */
for(const tp of ['crista','pe']){
  test('dividido no '+(tp==='pe'?'pé':'tipo contrário (crista)')+': apagar a rampa dos dois trechos dá o mesmo desenho de um trecho só sem rampa',()=>{
    const G=dividida(tp),P=G.objs.pilha,F=G.objs['pilha#1'];
    assert(P.design.corredores.length>0&&F.design.corredores.length>0,'os dois trechos nascem com rampa');
    assert.equal(G.blocoCongelado('pilha#1'),true,'e o de cima nasce congelado');
    const comDegrau=xy(F.base);
    assert(G.limiteAindaAutomatico('pilha#1',['pilha','pilha#1'],true),'o limite ainda é a linha em que o trecho nasceu');
    const r=JSON.parse(G.apaga(['pilha','pilha#1']));
    assert.deepEqual(r,{limpos:['pilha#1'],ficaram:[]});
    assert.equal(P.design.corredores.length,0);assert.equal(F.design.corredores.length,0);
    assert.equal(G.trechoTemRampa('pilha'),false);assert.equal(G.trechoTemRampa('pilha#1'),false);
    assert.notDeepEqual(xy(F.base),comDegrau,'o limite do trecho de cima mudou (perdeu o degrau)');
    assert(!G.anelMudou(F.base,G.linhaDeApoio('pilha#1').N,0.03),'e é a linha de partida tirada da linha nova do trecho de baixo');
    const pior=piorContra(G,semRampa(G));
    assert(pior<0.05,'todas as linhas coincidem com as do desenho sem rampa: pior '+pior.toFixed(3)+' m');
    assert.equal(G.blocoCongelado('pilha#1'),true,'o trecho de cima continua congelado');
    assert.equal(G.estado(),'{"segue":null,"rastro":null}','e a licença de acompanhar acabou junto com a geração');
  });
}

test('sem o apagar, trecho congelado não acompanha: desligar a rampa "por fora" deixa o limite de cima onde estava',()=>{
  const G=dividida('crista'),P=G.objs.pilha,F=G.objs['pilha#1'],antes=xy(F.base);
  P.prm=Object.assign({},P.prm,{rampaOn:false});G.regen();
  assert.equal(P.design.corredores.length,0);
  assert.deepEqual(xy(F.base),antes,'congelado é congelado: quem libera é só o apagar/religar, e só naquela geração');
});

test('limite que já foi mexido fica como está, e entra na nota',()=>{
  const G=dividida('crista'),F=G.objs['pilha#1'];
  F.base=F.base.map((q,j)=>j===2?{x:q.x-9,y:q.y+7}:q);G.regen();
  const editado=xy(F.base);
  assert.equal(G.limiteAindaAutomatico('pilha#1',['pilha','pilha#1'],true),false);
  const r=JSON.parse(G.apaga(['pilha','pilha#1']));
  assert.deepEqual(r,{limpos:[],ficaram:[{k:'pilha#1',motivo:'já tinha sido mexido'}]});
  assert.deepEqual(xy(F.base),editado,'o limite editado não saiu do lugar');
  assert.equal(G.objs.pilha.design.corredores.length,0);assert.equal(F.design.corredores.length,0,'mas a rampa saiu dos dois');
});

test('só o trecho de cima: o de baixo fica com a rampa e o limite de cima não muda; religar devolve',()=>{
  const G=dividida('crista'),P=G.objs.pilha,F=G.objs['pilha#1'],antes=xy(F.base),nP=P.design.corredores.length;
  assert.deepEqual(JSON.parse(G.apaga(['pilha#1'])),{limpos:[],ficaram:[]});
  assert.equal(P.design.corredores.length,nP);assert.equal(F.design.corredores.length,0);
  assert.deepEqual(xy(F.base),antes,'a linha de baixo não mudou, então o limite de cima também não');
  G.religa('pilha#1');
  assert(F.design.corredores.length>0,'Marcar início da rampa religa a rampa do trecho');
  assert.deepEqual(xy(F.base),antes);
});

test('apagar e religar a rampa do trecho de baixo: o limite de cima perde e ganha de novo o degrau',()=>{
  const G=dividida('crista'),P=G.objs.pilha,F=G.objs['pilha#1'],comDegrau=xy(F.base);
  G.apaga(['pilha']);
  const semDegrau=xy(F.base);
  assert.notDeepEqual(semDegrau,comDegrau);assert(F.design.corredores.length>0,'o de cima continua com a rampa dele');
  G.religa('pilha');
  assert(P.design.corredores.length>0);
  assert(!G.anelMudou(F.base,comDegrau.map(q=>({x:q[0],y:q[1]})),0.03),'com a rampa de volta, o limite de cima volta a ser o que o ✂ criou');
});
