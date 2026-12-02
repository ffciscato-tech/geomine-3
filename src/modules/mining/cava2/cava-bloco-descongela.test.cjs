/* Aba Cava — o limite de um bloco de continuação é uma linha congelada, e descongelado acompanha o
   trecho anterior (29/11/2026, print IMG_0326: "só que ainda não aparece o botão de descongelar" —
   o desenho estava dividido em dois blocos e o botão dizia "Nenhuma linha congelada"; regra de
   28/11: "a linha descongelada fica onde está, mas deverá obedecer a nova linha … ela não deve
   nunca voltar à posição inicial").
   O gerador e as funções do acompanhamento são carregados do próprio arquivo do motor, sem tela.
   Só formas sintéticas, em coordenadas neutras. O que depende de toque e de tela (o ❄ riscado, o
   botão do alto, o desfazer) é conferido em cava-descongela-a-vista.test.cjs e no roteiro de
   navegador. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const fonte=fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8');
const corpo=n=>{const i=fonte.indexOf('function '+n+'('),f=fonte.indexOf('\n}\n',i);assert(i>0&&f>i,n);return fonte.slice(i,f+3);};
const i0=fonte.indexOf('function dedup('),g0=fonte.indexOf('function geraDesign(',i0),f0=fonte.indexOf('\n}\n',g0);
assert(i0>0&&g0>i0&&f0>g0,'trecho do gerador');

function ambiente(){
  const ctx={window:{}};vm.createContext(ctx);
  vm.runInContext(`
    const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), rad=g=>g*Math.PI/180, fmt=(n,c=1)=>(isFinite(n)?n:0).toFixed(c);
    ${fonte.slice(i0,f0+3)}
    const objs={}, tipoDe=k=>k.indexOf("pilha")===0?"pilha":"cava", parametros=()=>({});
    let segueUmaVez=null;      // só o Apagar a rampa liga (cava-apagar-rampa.test.cjs); aqui fica sempre desligado
    const travasFixas=k=>{ const o=objs[k]; return (o && o.bermas && Array.isArray(o.bermas._travas)) ? o.bermas._travas : []; };
    const soltaPinos=t=>{ t.P=null; t.projecaoEntrada=null; };
    const anelDaGeracao=(d,g)=>(d && d.aneis && d.aneis[d.aneis.length-1-g]) || null;
    ${corpo('parametrosDe')}
    ${corpo('linhaDePartida')}
    ${corpo('contornoSeCruza')}
    ${corpo('invasaoDasFixadas')}
    ${corpo('campoEntre')}
    ${corpo('anelMudou')}
    ${corpo('acompanhaParalelo')}
    ${corpo('transportaParaDentro')}
    ${corpo('ehContinuacao')}
    ${corpo('blocoCongelado')}
    ${corpo('linhaDeApoio')}
    ${corpo('alinhaFormas')}
    ${corpo('acompanhaBlocoAnterior')}
    ${corpo('geraSeguindo')}
    const alvos=()=>Object.keys(objs);
    ${corpo('fotoDosBlocosSoltos')}
    const geraCru=k=>{ const o=objs[k]; return geraDesign(o.base, parametrosDe(k), tipoDe(k), o.anc||null, o.bermas||{}, travasFixas(k).length?travasFixas(k):null, o.retornos||[], !o.paiDe, null); };
    const geraDoBloco=geraCru;
    // o mesmo laço do regen: o anterior primeiro, cada bloco gerado por geraSeguindo, cotas somadas depois
    function regen(){
      const motivos={};
      for(const k of Object.keys(objs)){
        const o=objs[k], nAntes=o.design ? o.design.aneis.length : 0, gs=geraSeguindo(k, ()=>geraCru(k), nAntes);
        o.design=gs.design; if(gs.motivo) motivos[k]=gs.motivo;
        if(o.z0) for(const a of o.design.aneis) a.z+=o.z0;
      }
      return motivos;
    }
    // o que "Escolher linha"/✂ fazem: o bloco k passa a terminar na linha idx e nasce a continuação
    function divide(k, idx, nk){
      const o=objs[k], a=o.design.aneis[idx], T=tipoDe(k), P0=parametrosDe(k), usado=Math.abs(a.z-(o.z0||0));
      const part=linhaDePartida(a, T, P0.berma), pe=part.tp==="pe";
      o.prm=Object.assign({}, P0, {H:usado});
      objs[nk]={base:part.pontos, anc:null, bermas:{}, prm:Object.assign({}, P0, {H:Math.max(0,P0.H-usado)}), z0:a.z, paiDe:k, comoPe:pe, comoCrista:!pe};
      return regen();
    }
    this.api={objs, regen, divide, fotoDosBlocosSoltos, linhaDeApoio, linhaDePartida, alinhaFormas, parametrosDe, distAoAnel, dentroDe, anelMudou, tipoDe, blocoCongelado,
      novo:(k,base,prm,anc)=>{ for(const q of Object.keys(objs)) delete objs[q]; objs[k]={base:base.map(p=>({x:p[0],y:p[1]})), anc:anc||null, bermas:{}, prm:Object.assign({},prm)}; return regen(); }};
  `,ctx);
  return ctx.api;
}
const PRM={H:70,banco:10,face:34,berma:8,rampaOn:false,rampaL:12,rampaG:13,raioMin:0,dir:1};
const DH=10/Math.tan(34*Math.PI/180);
const RET=[[0,0],[520,0],[520,360],[0,360]];
const OCT=[[0,0],[260,-40],[420,60],[470,260],[380,430],[180,480],[20,400],[-70,220]];
const xy=L=>L.map(q=>[+q.x.toFixed(3),+q.y.toFixed(3)]);
const igual=(A,B,tol=1e-6)=>A.length===B.length&&A.every((q,i)=>Math.hypot(q[0]-B[i][0],q[1]-B[i][1])<=tol);
const mesmaForma=(G,A,B,tol)=>!G.anelMudou(A,B,tol);
// pilha de 7 bancos dividida na crista do 4º (cota 40): o bloco de continuação leva os 3 de cima
function dividida(base=RET,prm=PRM){
  const G=ambiente();G.novo('pilha',base,prm,null);
  const an=G.objs.pilha.design.aneis,idx=an.findIndex(a=>a.tp==='crista'&&Math.abs(a.z-40)<1e-6);
  assert(idx>0,'crista da cota 40');
  G.divide('pilha',idx,'pilha#1');
  return G;
}
const moveVertice=(G,k,i,dx,dy)=>{const o=G.objs[k];o.base=o.base.map((q,j)=>j===i?{...q,x:q.x+dx,y:q.y+dy}:q);};
const topo=G=>G.objs.pilha.design.aneis[0];
// o resultado vem de outro contexto (vm): compara pelo texto
const semMotivo=(m,rot)=>assert.equal(JSON.stringify(m),'{}',rot);

test('o desenho dividido: o bloco de continuação nasce congelado, apoiado na última linha do anterior, uma berma para dentro',()=>{
  const G=dividida();
  const P=G.objs.pilha,F=G.objs['pilha#1'];
  assert.equal(P.design.aneis.length,8);assert.equal(F.design.aneis.length,6);
  assert.equal(F.z0,40);assert.equal(F.paiDe,'pilha');assert.equal(F.solto,undefined);
  assert.equal(G.blocoCongelado('pilha#1'),true);assert.equal(G.blocoCongelado('pilha'),false,'o primeiro bloco não é continuação de ninguém');
  const ap=G.linhaDeApoio('pilha#1');
  assert(ap&&ap.L.length>=4&&ap.N.length>=4);assert.equal(ap.tp,'pe','a continuação de uma pilha parte de um pé');
  assert(mesmaForma(G,ap.L,topo(G).Sk,1e-9),'a linha de apoio é a última do bloco anterior (a crista da cota 40)');
  assert(igual(xy(ap.N),xy(F.base)),'recém-dividido, o limite é a própria linha de partida');
  for(const q of F.base)assert(Math.abs(G.distAoAnel(ap.L,q)-8)<0.02,'limite a uma berma (8 m) da linha de apoio');
  assert.equal(G.linhaDeApoio('pilha'),null);
});

test('congelado, o bloco não acompanha nada — e o que se moveu enquanto estava congelado não é cobrado depois',()=>{
  const G=dividida(),F=G.objs['pilha#1'],antes=xy(F.base);
  moveVertice(G,'pilha',1,30,-20);
  semMotivo(G.regen());
  assert(igual(xy(F.base),antes),'limite do bloco parado');
  assert(!mesmaForma(G,G.linhaDeApoio('pilha#1').L,[{x:0,y:0},{x:1,y:0},{x:1,y:1}],0.02));
  // descongela agora: fica onde está, mesmo com o anterior já movido
  F.solto=1;semMotivo(G.regen());
  assert(igual(xy(F.base),antes),'descongelar não move o bloco para onde o anterior foi');
  semMotivo(G.regen());assert(igual(xy(F.base),antes));
});

test('descongelado e com o limite intacto: o bloco acompanha pelo afastamento exato — o limite é a linha de partida tirada da linha nova',()=>{
  for(const [nome,base,mv] of [['retângulo',RET,[1,30,-20]],['retângulo, para dentro',RET,[2,-25,-15]],['octógono',OCT,[3,25,10]],['octógono, para dentro',OCT,[6,18,-12]]]){
    const G=dividida(base),F=G.objs['pilha#1'];
    F.solto=1;G.regen();
    const antes=xy(F.base),nAntes=F.design.aneis.length;
    moveVertice(G,'pilha',mv[0],mv[1],mv[2]);
    semMotivo(G.regen(),nome);
    assert(!igual(xy(F.base),antes,0.5),nome+': o limite andou');
    const ap=G.linhaDeApoio('pilha#1'),nominal=G.linhaDePartida(topo(G),'pilha',8).pontos;
    assert(igual(xy(F.base),xy(nominal)),nome+': é exatamente a linha que dividir agora criaria');
    for(const q of F.base){assert(G.dentroDe(ap.L,q),nome+': dentro da linha de apoio');assert(Math.abs(G.distAoAnel(ap.L,q)-8)<0.02,nome+': berma de 8 m entre os blocos');}
    assert.equal(F.design.aneis.length,nAntes,nome+': as mesmas linhas');
    // os bancos do bloco continuam no afastamento exato a partir do limite dele
    const an=F.design.aneis,n=an.length;
    for(const q of an[n-2].P)assert(Math.abs(G.distAoAnel(an[n-1].P,q)-DH)<0.05,nome+': primeiro talude do bloco com a largura do projeto');
  }
});

test('descongelado e com o limite já editado: cada vértice guarda a distância que tinha à linha de apoio, e o formato dado fica',()=>{
  for(const [nome,base,mv] of [['retângulo',RET,[1,30,-20]],['octógono',OCT,[3,25,10]],['octógono, para dentro',OCT,[6,18,-12]]]){
    const G=dividida(base),F=G.objs['pilha#1'];
    F.solto=1;G.regen();
    // a pessoa puxa um vértice do limite do bloco 4 m para dentro (na diagonal do canto)
    const c=F.base.reduce((s,p)=>({x:s.x+p.x/F.base.length,y:s.y+p.y/F.base.length}),{x:0,y:0}),v=F.base[0],l=Math.hypot(v.x-c.x,v.y-c.y);
    moveVertice(G,'pilha#1',0,-(v.x-c.x)/l*4,-(v.y-c.y)/l*4);G.regen();
    const ap0=G.linhaDeApoio('pilha#1'),d0=F.base.map(q=>G.distAoAnel(ap0.L,q)),antes=xy(F.base);
    assert(d0[0]>8.5,'o vértice editado está mais para dentro que os outros');
    moveVertice(G,'pilha',mv[0],mv[1],mv[2]);
    semMotivo(G.regen(),nome);
    const ap1=G.linhaDeApoio('pilha#1');
    assert.equal(F.base.length,antes.length,nome+': os mesmos vértices');
    let mexeram=0;
    F.base.forEach((q,j)=>{
      assert(G.dentroDe(ap1.L,q),nome+': dentro da linha de apoio');
      assert(Math.abs(G.distAoAnel(ap1.L,q)-d0[j])<0.05,`${nome}: vértice ${j} a ${d0[j].toFixed(2)} m da linha de apoio, como estava (${G.distAoAnel(ap1.L,q).toFixed(2)})`);
      if(Math.hypot(q.x-antes[j][0],q.y-antes[j][1])>0.05)mexeram++;
    });
    assert(mexeram>=1&&mexeram<F.base.length,nome+': só o trecho em frente ao que andou');
    assert(!igual(xy(F.base),xy(G.linhaDePartida(topo(G),'pilha',8).pontos),0.5),nome+': não voltou ao afastamento nominal');
  }
});

test('mudar um parâmetro do trecho anterior também leva o bloco: a berma entre os dois continua a mesma',()=>{
  const G=dividida(OCT),F=G.objs['pilha#1'];
  F.solto=1;G.regen();
  const antes=xy(F.base);
  G.objs.pilha.prm=Object.assign({},G.objs.pilha.prm,{berma:11});
  semMotivo(G.regen());
  assert(!igual(xy(F.base),antes,0.5),'o limite andou para dentro com as bermas mais largas do anterior');
  const ap=G.linhaDeApoio('pilha#1');
  for(const q of F.base)assert(Math.abs(G.distAoAnel(ap.L,q)-11)<0.02,'limite intacto: nasce a uma berma do anterior (agora 11 m)');
});

test('o que não cabe não é levado: o bloco volta exatamente ao lugar, com o motivo, e não fica devendo o movimento',()=>{
  // retângulo estreito: com o anterior encolhido o bloco de cima perderia bancadas
  const G=dividida([[0,0],[520,0],[520,300],[0,300]]),F=G.objs['pilha#1'];
  F.solto=1;G.regen();
  const antes=xy(F.base),nAntes=F.design.aneis.length;
  assert(nAntes>=4);
  G.objs.pilha.base=G.objs.pilha.base.map(q=>q.y>100?{...q,y:q.y-60}:q);        // 300 → 240 m de largura
  const m=G.regen();
  assert.match(m['pilha#1']||'',/perderia bancadas/);
  assert(igual(xy(F.base),antes),'limite devolvido ao lugar');
  assert.equal(F.design.aneis.length,nAntes,'o bloco continua com as linhas que tinha');
  semMotivo(G.regen(),'sem dívida: gerar de novo não tenta outra vez nem move nada');
  assert(igual(xy(F.base),antes));
  assert(/if\(motivo\)\{ segue\.desfaz\(\); levado=null; \}/.test(corpo('geraSeguindo')));
});

test('três blocos: descongelados os dois, o movimento do primeiro chega ao último',()=>{
  const G=ambiente();G.novo('pilha',OCT,Object.assign({},PRM,{H:90}),null);
  let an=G.objs.pilha.design.aneis;G.divide('pilha',an.findIndex(a=>a.tp==='crista'&&Math.abs(a.z-30)<1e-6),'pilha#1');
  an=G.objs['pilha#1'].design.aneis;G.divide('pilha#1',an.findIndex(a=>a.tp==='crista'&&Math.abs(a.z-60)<1e-6),'pilha#2');
  const F1=G.objs['pilha#1'],F2=G.objs['pilha#2'];
  assert.equal(F2.paiDe,'pilha#1');assert.equal(F2.z0,60);
  F1.solto=1;G.regen();
  const a1=xy(F1.base),a2=xy(F2.base);
  moveVertice(G,'pilha',3,25,10);semMotivo(G.regen());
  assert(!igual(xy(F1.base),a1,0.5),'o bloco 2 acompanhou');
  assert(igual(xy(F2.base),a2),'o bloco 3, ainda congelado, ficou');
  F2.solto=1;G.regen();assert(igual(xy(F2.base),a2),'descongelar não o leva para onde o bloco 2 foi');
  moveVertice(G,'pilha',3,-10,-4);semMotivo(G.regen());
  assert(!igual(xy(F2.base),a2,0.3),'agora o bloco 3 vai junto');
  const ap=G.linhaDeApoio('pilha#2');
  for(const q of F2.base)assert(G.dentroDe(ap.L,q));
});

test('as duas formas da linha de apoio são pareadas vértice a vértice mesmo quando um canto troca de dono, some ou nasce',()=>{
  const G=ambiente();
  const Q=(x,y,si)=>({x,y,si});
  const R0=[Q(0,0,0),Q(100,0,1),Q(100,80,2),Q(0,80,3)];
  // 1) mesmos rótulos: as próprias listas
  const R1=[Q(0,0,0),Q(130,-10,1),Q(100,80,2),Q(0,80,3)];
  let [A,B]=G.alinhaFormas(R0,R1);assert.equal(A,R0);assert.equal(B,R1);
  // 2) um canto troca de dono (rótulo 1 → 7) e anda: continua casado com o mesmo lugar
  [A,B]=G.alinhaFormas(R0,[Q(0,0,0),Q(125,5,7),Q(100,80,2),Q(0,80,3)]);
  assert.equal(A.length,4);assert.equal(B.length,4);
  const par=A.map((q,i)=>[q.x,q.y,B[i].x,B[i].y]);
  assert(par.some(p=>p[0]===100&&p[1]===0&&p[2]===125&&p[3]===5),'o canto (100,0) segue para (125,5)');
  assert(par.filter(p=>p[0]===p[2]&&p[1]===p[3]).length===3,'os outros três não se mexem');
  // 3) um vértice some (o afastamento engoliu o detalhe): ele ganha, na forma nova, o ponto em frente
  const R0d=[Q(0,0,0),Q(50,0,9),Q(100,0,1),Q(100,80,2),Q(0,80,3)];
  [A,B]=G.alinhaFormas(R0d,R0);
  assert.equal(A.length,5);assert.equal(B.length,5);
  const iSome=A.findIndex(q=>q.x===50&&q.y===0);assert(iSome>=0);assert.deepEqual([B[iSome].x,B[iSome].y],[50,0],'projetado na aresta');
  // 4) um vértice nasce: a forma antiga ganha o ponto em frente a ele
  [A,B]=G.alinhaFormas(R0,[Q(0,0,0),Q(50,-30,9),Q(100,0,1),Q(100,80,2),Q(0,80,3)]);
  assert.equal(A.length,5);assert.equal(B.length,5);
  const iNasce=B.findIndex(q=>q.x===50&&q.y===-30);assert(iNasce>=0);assert.deepEqual([A[iNasce].x,A[iNasce].y],[50,0]);
  // em todos os casos os pares saem na ordem do contorno
  for(let i=0;i<A.length;i++)assert(Number.isFinite(A[i].x)&&Number.isFinite(B[i].x));
});

test('a marca de descongelado vai para o projeto e para o desfazer; a linha de apoio guardada não vai, e é zerada ao reabrir',()=>{
  const e=corpo('estadoAtual'),a=corpo('aplicaEstado');
  assert(/if\(o\.solto\) bl\[k\]\.sl=1;/.test(e),'só quando é: o instantâneo dos demais desenhos não muda');
  assert(!/_apoio/.test(e),'a linha de apoio não é gravada');
  assert(/o\.solto=b\.sl\?1:0; o\._apoio=null;/.test(a),'reabrir e desfazer não movem nada: a linha de apoio é tirada de novo do desenho');
  assert(/o\.solto=0; o\._apoio=null;/.test(corpo('zeraBloco')));
  assert(/solto:o\.solto\?1:0\}\);/.test(corpo('salvaEstado'))&&/solto:b\.solto\?1:0\};/.test(corpo('carregaEstado')));
  // bloco novo nasce congelado: nenhuma das três portas (✂/escolher linha, encerrar, novo limite) marca solto
  for(const f of ['limiteDeLinhaExistente','finalizaAqui'])assert(!/solto/.test(corpo(f)),f);
  // o regen gera cada bloco pelo acompanhamento e avisa quando não coube
  const r=corpo('regen');
  assert(/const gs=geraSeguindo\(k, gera, lensAntes\[k\]\);/.test(r));
  assert(/if\(naoSeguiram\.length\) mostraNota\(/.test(r));
});

test('tentativa desfeita sem passar pelo desfazer: os blocos descongelados voltam exatamente — limite, R, juntas e a linha de apoio guardada',()=>{
  const G=dividida(OCT),F=G.objs['pilha#1'];
  F.solto=1;F.anc={x:F.base[2].x,y:F.base[2].y};F.bermas._travas=[{g:2,S:[{x:1,y:2,si:0}],Sin:[{x:1,y:2,si:0}],solta:1}];
  G.regen();
  const antes=JSON.stringify({b:F.base,a:F.anc,t:F.bermas._travas,ap:F._apoio}),devolve=G.fotoDosBlocosSoltos();
  // a tentativa: o anterior anda, o bloco acompanha (limite, R e linha de apoio mudam)
  moveVertice(G,'pilha',3,25,10);G.regen();
  assert.notEqual(JSON.stringify({b:F.base,a:F.anc,t:F.bermas._travas,ap:F._apoio}),antes);
  // a volta: o anterior é reposto e a fotografia devolvida antes de gerar de novo
  moveVertice(G,'pilha',3,-25,-10);devolve();
  semMotivo(G.regen());
  assert.equal(JSON.stringify({b:F.base,a:F.anc,t:F.bermas._travas,ap:F._apoio}),antes,'nada mudou: nem um centímetro de resto');
  // bloco congelado não entra na fotografia (não é movido por ninguém)
  F.solto=0;const base=JSON.stringify(F.base);G.fotoDosBlocosSoltos()();assert.equal(JSON.stringify(F.base),base);
  assert(/if\(!o \|\| !o\.solto \|\| !o\.paiDe\) continue;/.test(corpo('fotoDosBlocosSoltos')));
});
