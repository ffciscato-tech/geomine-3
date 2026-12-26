/* Aba Cava — descongelar à vista (pedido de 29/11/2026, print IMG_0322: "tem que aparecer a opção de
   descongelamento das linhas que outrora foram congeladas quando clico no ícone de selecionar
   linhas"). O ❄ riscado só aparecia depois de acertar com o dedo exatamente a linha congelada, e
   longe dela. Agora, com a ferramenta de selecionar/editar linhas ligada, cada linha congelada tem
   o seu ❄ riscado em cima dela e há um "Descongelar todas" ao lado do ✓ e da mãozinha. O
   comportamento completo é conferido no aplicativo (roteiro de navegador); aqui ficam as regras,
   com geometria sintética. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const fonte=fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8');
const corpo=n=>{const i=fonte.indexOf('function '+n+'('),f=fonte.indexOf('\n}\n',i);assert(i>0&&f>i,n);return fonte.slice(i,f+3);};

/* um desenho de mentira: quadrados concêntricos, do de dentro (índice 0) para o de fora (a linha desenhada) */
const quadrado=m=>[{x:-m,y:-m},{x:m,y:-m},{x:m,y:m},{x:-m,y:m}];
function ambiente(opcoes={}){
  const ctx={Math,JSON,console};vm.createContext(ctx);
  vm.runInContext(`
    let congelada=null, ferramenta="editar", sel=null, editando=null, ladoCongelado=null, ultimaEdicao="", marcas=0, regens=0, limpas=0;
    const cv={clientWidth:${opcoes.W||800}, clientHeight:${opcoes.H||600}};
    const escala=1, W2S=(x,y)=>[x+cv.clientWidth/2, cv.clientHeight/2-y];
    const visibilidade={cava:{on:true},pilha:{on:true}}, tipoDe=k=>k.indexOf("pilha")===0?"pilha":"cava";
    const objs={pilha:{base:[], bermas:{}, design:{aneis:[]}}};
    const alvos=()=>Object.keys(objs);
    const travasFixas=k=>{ const o=objs[k]; return (o && o.bermas && Array.isArray(o.bermas._travas)) ? o.bermas._travas : []; };
    const ladoDaSelecao=()=>ladoCongelado ? ladoCongelado.lado : null;
    let alcasBase=[];                                   // vértices da linha desenhada, em coordenadas do desenho
    const verticesDaBaseParaEdicao=k=>alcasBase.map((p,idx)=>({p,idx}));
    const segmentosDaBaseParaEdicao=k=>alcasBase.map((a,i)=>({a,b:alcasBase[(i+1)%alcasBase.length],i}));
    let botoesSel=null; const botoesDeLado=()=>botoesSel; const alcasDoAnel=()=>[];
    const marcaHistorico=()=>{marcas++;}, regen=()=>{regens++;}, limpaJuntasNovas=()=>{limpas++;return false;}, redesenha=()=>{}, atualizaDicaSel=()=>{};
    const fmt=(v,d)=>Number(v).toFixed(d), cotaAbsolutaDoDesign=z=>z+300;
    const elementos={st_dica:{innerHTML:""}}; const $=id=>elementos[id]||null;
    const baseParaDesenho=k=>objs[k].base, notas=[], mostraNota=(h,aviso)=>{notas.push([h,!!aviso]);};
    ${corpo('ehContinuacao')}
    ${corpo('blocoCongelado')}
    ${corpo('nomeDoBloco')}
    ${corpo('cumulativo')}
    ${corpo('pontoNoArco')}
    ${corpo('linhasCongeladas')}
    ${corpo('botoesDeDescongelar')}
    const naConfiguracaoDaEdicao=(k,faz)=>faz();        // (a troca de configuração é conferida em cava-mantem-projeto.browser.test.cjs)
    ${corpo('descongelaLinhas')}
    ${corpo('atualizaBotaoDescongelar')}
    this.monta=(lados,travas)=>{ objs.pilha.design.aneis=lados.map((m,i)=>({z:(lados.length-1-i)*10, tp:i%2?"crista":"pe", P:(${quadrado.toString()})(m)}));
      alcasBase=objs.pilha.design.aneis.at(-1).P.slice(); objs.pilha.base=alcasBase.slice();
      if(travas) objs.pilha.bermas._travas=travas.map(t=>({...t, S:[{x:1,y:2,si:0}]})); else delete objs.pilha.bermas._travas; };
    this.def=(n,v)=>eval(n+"="+JSON.stringify(v));
    this.ler=n=>JSON.stringify(eval(n));
    this.congeladas=()=>JSON.stringify(linhasCongeladas().map(c=>c.bloco ? {alvo:c.alvo,bloco:true,z:c.a.z,n:c.a.P.length} : {alvo:c.alvo,g:c.g,idx:c.idx}));
    // um bloco de continuação (limite quadrado de lado m, apoiado no bloco "pilha")
    this.continua=(k,m,extra)=>{ objs[k]=Object.assign({base:(${quadrado.toString()})(m), bermas:{}, paiDe:"pilha", z0:40, design:{aneis:[{z:40,tp:"pe",P:(${quadrado.toString()})(m)}]}}, extra||{}); };
    this.botoes=()=>JSON.stringify(botoesDeDescongelar());
    this.descongela=q=>descongelaLinhas(q);
    this.botaoDoAlto=()=>{ const b={hidden:true,disabled:false}, s={textContent:""}; elementos.b_descongelar=b; elementos.b_descongelar_txt=s; atualizaBotaoDescongelar(); return JSON.stringify({hidden:b.hidden,disabled:b.disabled,texto:s.textContent}); };
  `,ctx);
  return ctx;
}
const J=s=>JSON.parse(s);
/* 5 linhas: índice 4 = linha desenhada (lado 250), 3..0 para dentro. A junta de geração g é o anel n-1-g. */
const LADOS=[90,130,170,210,250];

test('linha congelada = junta gravada pelo ❄ e ainda não descongelada (a "nova", que só existe durante a escolha do lado, e a já solta não contam)',()=>{
  const A=ambiente();
  A.monta(LADOS,[{g:1},{g:2,segue:true},{g:3,solta:1},{g:4,nova:true},{g:9}]);
  assert.deepEqual(J(A.congeladas()),[{alvo:'pilha',g:1,idx:3},{alvo:'pilha',g:2,idx:2}],'a de bancada que não existe (g 9), a solta e a nova ficam de fora; a que só acompanhou (segue) entra');
  A.monta(LADOS,null);assert.deepEqual(J(A.congeladas()),[]);
});

test('com a ferramenta de selecionar linhas ligada, cada linha congelada ganha o seu ❄ riscado em cima dela, na tela e sem encostar em vértice nem noutro botão',()=>{
  const A=ambiente();A.monta(LADOS,[{g:1},{g:2},{g:3}]);
  const B=J(A.botoes());
  assert.equal(B.length,3,'um botão por linha congelada');
  assert.deepEqual(B.map(b=>b.g).sort(),[1,2,3]);
  for(const b of B){
    const m=LADOS[b.idx],x=b.x-400,y=300-b.y;                     // de volta às coordenadas do desenho
    const noAnel=Math.abs(Math.max(Math.abs(x),Math.abs(y))-m);
    assert(noAnel<1e-6,`o botão da geração ${b.g} está em cima da linha dela (${noAnel})`);
    assert(b.x>=22&&b.y>=22&&b.x<=778&&b.y<=578,'dentro da tela');
    assert(!(b.y<52&&b.x<300),'fora da faixa do ✓, da mãozinha e do "Descongelar todas"');
  }
  for(let i=0;i<B.length;i++)for(let j=i+1;j<B.length;j++)assert(Math.hypot(B[i].x-B[j].x,B[i].y-B[j].y)>=30-1e-9,'30 px entre botões');
  // os vértices e os "+" da linha desenhada (lado 250) ficam a 22 px ou mais
  const obst=[];for(const [x,y] of [[-250,-250],[250,-250],[250,250],[-250,250]])obst.push([x+400,300-y]);
  for(const [x,y] of [[0,-250],[250,0],[0,250],[-250,0]])obst.push([x+400,300-y]);
  for(const b of B)for(const q of obst)assert(Math.hypot(b.x-q[0],b.y-q[1])>=22,'folga dos vértices');
});

test('não aparecem fora da ferramenta, durante um arrasto, nem com um lado congelado na seleção (ali os vértices da linha laranja mandam)',()=>{
  const A=ambiente();A.monta(LADOS,[{g:1},{g:2}]);
  assert.equal(J(A.botoes()).length,2);
  A.def('ferramenta','mover');assert.equal(J(A.botoes()).length,0,'outra ferramenta');
  A.def('ferramenta','editar');A.def('editando',{tipo:'base'});assert.equal(J(A.botoes()).length,0,'arrastando');
  A.def('editando',null);A.def('ladoCongelado',{lado:'fora'});assert.equal(J(A.botoes()).length,0,'lado congelado');
  A.def('ladoCongelado',null);assert.equal(J(A.botoes()).length,2);
});

test('a linha que está fora da tela não ganha botão; a que aparece em parte ganha no trecho visível',()=>{
  const A=ambiente({W:300,H:200});                               // tela pequena: só cabem os anéis de dentro
  A.monta([40,80,400,440,480],[{g:1},{g:3}]);                    // g1 → anel 3 (lado 440, todo fora); g3 → anel 1 (lado 80)
  const B=J(A.botoes());
  assert.deepEqual(B.map(b=>b.g),[3],'só a linha visível');
  assert(B[0].x>=22&&B[0].x<=278&&B[0].y>=22&&B[0].y<=178);
});

test('os botões da linha selecionada são desviados: o ❄ riscado das linhas não fica por cima deles',()=>{
  const A=ambiente();A.monta(LADOS,[{g:2}]);
  const livre=J(A.botoes())[0];
  A.def('sel',{alvo:'pilha',idx:1});A.def('botoesSel',{base:{x:0,y:0},fora:{x:livre.x,y:livre.y},dentro:{x:livre.x+6,y:livre.y+6}});
  const B=J(A.botoes());
  assert.equal(B.length,1);
  assert(Math.hypot(B[0].x-livre.x,B[0].y-livre.y)>=22,'saiu de cima do ❄ da seleção');
});

test('o rótulo "berma ✎" da linha congelada não fica por baixo do botão; a que só acompanhou (sem rótulo) não reserva espaço',()=>{
  const A=ambiente();A.monta(LADOS,[{g:2}]);
  // o rótulo fica a 38% do perímetro do anel (lado 170): 0,38 × 1360 = 516,8 → na 2ª aresta (x = 170), y = −170 + 176,8
  const rot=[170+400,300-6.8],B=J(A.botoes());
  assert.equal(B.length,1);
  assert(Math.hypot(B[0].x-rot[0],B[0].y-rot[1])>=22,'fora de cima do rótulo');
  for(const dx of [-22,22])assert(Math.hypot(B[0].x-(rot[0]+dx),B[0].y-rot[1])>=22,'e das pontas dele');
  assert(/if\(c\.bloco \|\| c\.t\.segue\) continue;/.test(corpo('botoesDeDescongelar')),'sem rótulo, sem reserva (o limite de bloco também não tem rótulo)');
});

test('descongelar pelo botão da linha marca só aquela junta; "Descongelar todas" marca todas — e o contorno delas (a posição) não é tocado',()=>{
  const A=ambiente();A.monta(LADOS,[{g:1},{g:2,segue:true},{g:3}]);
  assert.equal(A.descongela([{alvo:'pilha',g:2}]),1);
  let T=J(A.ler('objs.pilha.bermas._travas'));
  assert.deepEqual(T.map(t=>[t.g,t.solta||0]),[[1,0],[2,1],[3,0]]);
  assert(T.every(t=>JSON.stringify(t.S)==='[{"x":1,"y":2,"si":0}]'),'contorno intacto');
  assert.equal(J(A.ler('marcas')),1,'um passo de desfazer');assert.equal(J(A.ler('regens')),1);
  assert.match(J(A.ler('ultimaEdicao')),/linha descongelada<\/b> \(cota 320 m\) — ela fica onde está/);
  assert.equal(A.descongela(null),2,'as duas que restavam');
  T=J(A.ler('objs.pilha.bermas._travas'));assert(T.every(t=>t.solta===1));
  assert.match(J(A.ler('ultimaEdicao')),/2 linhas descongeladas<\/b> — elas ficam onde estão/);
  assert.equal(J(A.ler('marcas')),2);
  assert.equal(A.descongela(null),0,'nada mais a descongelar');assert.equal(J(A.ler('marcas')),2,'sem passo de desfazer à toa');
  const c=corpo('descongelaLinhas');
  assert(!/soltaAnel|delete o\.bermas|\.S=|\.Sin=|soltaPinos/.test(c),'não solta a junta nem mexe no contorno');
});

test('o botão do alto só aparece na ferramenta de selecionar linhas, diz quantas há e avisa quando não há nenhuma',()=>{
  const A=ambiente();A.monta(LADOS,[{g:1},{g:2},{g:3}]);
  assert.deepEqual(J(A.botaoDoAlto()),{hidden:false,disabled:false,texto:'Descongelar todas (3)'});
  A.monta(LADOS,[{g:1},{g:2,solta:1}]);
  assert.deepEqual(J(A.botaoDoAlto()),{hidden:false,disabled:false,texto:'Descongelar a linha congelada'});
  A.monta(LADOS,null);
  assert.deepEqual(J(A.botaoDoAlto()),{hidden:false,disabled:true,texto:'Nenhuma linha congelada'});
  A.def('ferramenta','mover');
  assert.equal(J(A.botaoDoAlto()).hidden,true,'noutra ferramenta some');
  // na página: nasce escondido, e a regra [hidden] precisa existir porque .cv-acao é display:flex
  assert(/<button type="button" id="b_descongelar" class="cv-acao" hidden /.test(fonte));
  assert(/#b_descongelar\[hidden\]\{display:none\}/.test(fonte));
  assert(/\$\("b_descongelar"\)\.onclick=\(\)=>\{ descongelaLinhas\(null\); \};/.test(fonte));
});

test('o toque no ❄ riscado vem depois dos vértices e dos "+" e antes de selecionar a linha — vale também no "escolher linha"',()=>{
  const i=fonte.indexOf('}else if(ferramenta==="editar"){'),f=fonte.indexOf('atualizaDicaSel();',fonte.indexOf('// 3) seleção de string',i));
  const t=fonte.slice(i,f);assert(i>0&&f>i);
  const pVert=t.indexOf('// 2b) "+" do ponto médio'),pBot=t.indexOf('for(const b of botoesDeDescongelar())'),pSel=t.indexOf('// 3) seleção de string');
  assert(pVert>0&&pBot>pVert&&pSel>pBot,'ordem: vértices e "+", ❄ riscado, seleção');
  const bloco=t.slice(pBot-200,pSel);
  assert(/if\(bD\)\{ descongelaLinhas\(\[bD\]\); return; \}/.test(bloco),'descongela e não segue para a seleção (nem vira limite no "escolher linha")');
  assert(!/escolhendoLinha/.test(bloco),'sem exceção para o modo de escolher linha');
});

test('o desenho: ❄ riscado por cima de tudo na ferramenta de editar, e o botão do alto atualizado a cada redesenho',()=>{
  const r=corpo('redesenha');
  const pEd=r.indexOf('if(ferramenta==="editar"){',r.indexOf('// linha-base em edição')),pB=r.indexOf('desenhaBotoesDeDescongelar();'),pAlto=r.indexOf('atualizaBotaoDescongelar();');
  assert(pEd>0&&pB>pEd&&pAlto>pB,'dentro do bloco da edição, depois dos vértices');
  assert(/const peso=ferramenta==="editar" \? 3 : 2;/.test(corpo('desenhaLinhasFixadas')),'linha congelada mais grossa com a ferramenta ligada');
  assert(/if\(B\.descongela\) desenhaFlocoRiscado\(B\.descongela\.x, B\.descongela\.y\);/.test(corpo('desenhaBotoesDeLado')),'o botão da linha selecionada continua, com o mesmo desenho');
});

/* ===== O LIMITE DE UM BLOCO DE CONTINUAÇÃO É UMA LINHA CONGELADA (29/11/2026, print IMG_0326: "só que
   ainda não aparece o botão de descongelar" — o desenho estava dividido em dois blocos e o botão
   dizia "Nenhuma linha congelada"). ===== */
test('desenho dividido em blocos: o limite do bloco de continuação conta como linha congelada — o botão do alto deixa de dizer "nenhuma"',()=>{
  const A=ambiente();A.monta(LADOS,null);
  assert.deepEqual(J(A.botaoDoAlto()),{hidden:false,disabled:true,texto:'Nenhuma linha congelada'},'um bloco só, sem ❄: nada a descongelar');
  A.continua('pilha#1',60);
  assert.deepEqual(J(A.congeladas()),[{alvo:'pilha#1',bloco:true,z:40,n:4}]);
  assert.deepEqual(J(A.botaoDoAlto()),{hidden:false,disabled:false,texto:'Descongelar a linha congelada'});
  A.monta(LADOS,[{g:1},{g:2}]);
  assert.deepEqual(J(A.botaoDoAlto()),{hidden:false,disabled:false,texto:'Descongelar todas (3)'},'juntas do ❄ e limite de bloco na mesma conta');
});

test('só é limite congelado o de um bloco que continua outro do mesmo tipo, tem linha e ainda não foi descongelado',()=>{
  const A=ambiente();A.monta(LADOS,null);
  A.continua('pilha#1',60,{solto:1});assert.deepEqual(J(A.congeladas()),[],'já descongelado');
  A.continua('pilha#1',60,{paiDe:null});assert.deepEqual(J(A.congeladas()),[],'bloco sem anterior (limite desenhado à parte)');
  A.continua('pilha#1',60,{paiDe:'cava'});assert.deepEqual(J(A.congeladas()),[],'o anterior não existe');
  A.continua('pilha#1',60,{base:[{x:0,y:0},{x:1,y:1}]});assert.deepEqual(J(A.congeladas()),[],'sem linha fechada');
  A.continua('pilha#1',60,{design:null});assert.equal(J(A.congeladas()).length,1,'bloco com erro de geração continua podendo ser descongelado');
  A.continua('pilha#1',60);A.ler('visibilidade.pilha.on=false');assert.deepEqual(J(A.congeladas()),[],'desenho oculto');
  assert(/return !!\(o && o\.paiDe && objs\[o\.paiDe\] && o\.base && o\.base\.length>=3 && tipoDe\(k\)===tipoDe\(o\.paiDe\)\);/.test(corpo('ehContinuacao')));
});

test('o ❄ riscado do bloco fica em cima do limite dele, longe dos vértices, e leva a marca de bloco',()=>{
  const A=ambiente();A.monta(LADOS,[{g:2}]);A.continua('pilha#1',60);
  const B=J(A.botoes());
  assert.equal(B.length,2);
  const b=B.find(q=>q.bloco),j=B.find(q=>!q.bloco);
  assert(b&&j,'um do bloco, um da junta');
  assert.deepEqual([b.alvo,b.g,b.idx],['pilha#1',null,-1]);
  const x=b.x-400,y=300-b.y;assert(Math.abs(Math.max(Math.abs(x),Math.abs(y))-60)<1e-6,'em cima do limite (quadrado de lado 60)');
  assert(Math.hypot(b.x-j.x,b.y-j.y)>=30-1e-9,'30 px do botão da junta');
  assert.equal(j.bloco,undefined,'o botão da junta continua igual ao que era');
});

test('descongelar pelo ❄ riscado do bloco marca só aquele bloco, sem tocar no limite; "Descongelar todas" leva juntas e blocos',()=>{
  const A=ambiente();A.monta(LADOS,[{g:1}]);A.continua('pilha#1',60);A.continua('pilha#2',30,{paiDe:'pilha#1',z0:60});
  const base0=A.ler('objs["pilha#1"].base');
  assert.equal(A.descongela([{alvo:'pilha#1',g:null,bloco:true}]),1);
  assert.equal(J(A.ler('objs["pilha#1"].solto')),1);assert.equal(J(A.ler('objs["pilha#2"].solto||0')),0);
  assert.equal(J(A.ler('objs.pilha.bermas._travas[0].solta||0')),0,'a junta do ❄ não foi junto');
  assert.equal(A.ler('objs["pilha#1"].base'),base0,'o limite fica exatamente onde está');
  assert.match(J(A.ler('ultimaEdicao')),/limite do bloco 2 descongelado<\/b> \(cota 340 m\) — ele fica onde está e passa a acompanhar o trecho anterior/);
  { const n=J(A.ler('notas')).pop(); assert.match(n[0],/^<b>Limite do bloco 2 descongelado<\/b> — fica onde está e passa a acompanhar o trecho anterior\. O desfazer volta a congelar\.$/,'a confirmação aparece sobre o desenho'); assert.equal(n[1],false); }
  assert.equal(J(A.ler('marcas')),1,'um passo de desfazer');
  // uma junta de geração 1 num bloco e o limite de outro não se confundem
  assert.equal(A.descongela([{alvo:'pilha#2',g:1}]),0,'pedido de junta não descongela bloco');
  assert.equal(A.descongela(null),2,'a junta e o bloco 3');
  assert.equal(J(A.ler('objs["pilha#2"].solto')),1);assert.equal(J(A.ler('objs.pilha.bermas._travas[0].solta')),1);
  assert.match(J(A.ler('ultimaEdicao')),/2 linhas descongeladas<\/b> — elas ficam onde estão/);
  assert.deepEqual(J(A.botaoDoAlto()),{hidden:false,disabled:true,texto:'Nenhuma linha congelada'});
});

test('na tela: o limite congelado do bloco aparece em azul inteiro, por baixo dos vértices; a nota some ao trocar de ferramenta',()=>{
  const r=corpo('redesenha');
  const pLim=r.indexOf('tracaContornoObjeto(k,pesoLimite);'),pAzul=r.indexOf('if(blocoCongelado(k)){ ctx.save(); ctx.globalAlpha=1; tracaAnel(base,"#2c7fb8",3,false); ctx.restore(); }'),pVert=r.indexOf('marcaVertice(sx, sy, corV, ativo);');
  assert(pLim>0&&pAzul>pLim&&pVert>pAzul,'limite, azul, vértices');
  assert(/<div id="cv_nota" role="status" aria-live="polite" hidden><\/div>/.test(fonte));
  assert(/#cv_nota\[hidden\]\{display:none\}/.test(fonte));
  assert(/if\(t!=="editar"\) escondeNota\(\);/.test(corpo('defineTool')));
});
