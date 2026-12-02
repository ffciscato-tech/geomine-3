/* Aba Cava — continuar desenhando depois de apagar linhas (pedidos de 02/12/2026: "quando eu apaguei
   as linhas, o programa tem que reconhecer quantas bancadas foram geradas e a partir de qual linha…
   cliquei para redesenhar, porém ele não fez nada", e, com o print IMG_0405, "e também continuar
   desenhando a cava depois de apagar feições"). O comportamento completo é conferido no aplicativo
   (roteiro de navegador: apagar, pedir mais e menos bancadas, com limite editado, com linha
   congelada e com berma alargada); aqui ficam as regras que não podem se perder. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const fonte=fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8');
const corpo=n=>{const i=fonte.indexOf('function '+n+'('),f=fonte.indexOf('\n}\n',i);assert(i>0&&f>i,n);return fonte.slice(i,f+3);};

test('depois de apagar, o nº de bancadas do painel volta a valer: a altura só fica presa com um trecho apoiado em cima',()=>{
  const c=corpo('painelParaBloco');
  assert(/const temContinuacao=Object\.keys\(objs\)\.some\(c=>objs\[c\] && objs\[c\]\.paiDe===blocoAtivo\);/.test(c));
  assert(/o\.prm = raiz \? Object\.assign\(\{\}, p, \{H:temContinuacao \? o\.prm\.H : p\.H\}\) : Object\.assign\(\{\}, p\);/.test(c),'sem continuação, a altura é a do painel');
  /* trecho de cima que ficou só com a linha de partida não prende a altura do de baixo */
  assert(/filhosDaqui\.every\(c=>!\(\+\(objs\[c\]\.prm && objs\[c\]\.prm\.H\)>1e-6\)/.test(c)&&/for\(const c of filhosDaqui\) delete objs\[c\];/.test(c));
  /* e o caso de 01/12: sobrou só a linha de partida */
  assert(/if\(raiz && !\(\+o\.prm\.H>1e-6\)\)\{ delete o\.prm;/.test(c));
});

test('o campo editado decide de qual trecho é a mudança, e nunca "nada acontece"',()=>{
  /* o trecho vai até o fim do tratador dos campos (ele cresceu com a rampa relançada por dentro das congeladas) */
  const i=fonte.indexOf('const tipoCampo=(/^(cava|pilha)_/.exec(el.id)||[])[1];'),j=fonte.indexOf('sincNb("cava"); sincNb("pilha");',i),t=fonte.slice(i,j);
  assert(i>0&&j>i&&j-i<4500,'o campo da pilha vai para a pilha, o da cava para a cava');
  assert(/if\(tipoCampo && objs\[tipoCampo\] && objs\[tipoCampo\]\.base && !\(objs\[blocoAtivo\] && objs\[blocoAtivo\]\.base && tipoDe\(blocoAtivo\)===tipoCampo\)\) blocoAtivo=tipoCampo;/.test(t));
  assert(/painelParaBloco\(\);/.test(t)&&/regen\(\);/.test(t));
  /* altura presa de propósito (trecho de cima com bancadas): o campo volta ao valor real e um aviso diz onde mudar */
  assert(/el\.value=real;/.test(t)&&/Este trecho tem \$\{real\} bancada\(s\) e termina onde começa o trecho de cima\./.test(t));
});

test('a mensagem de apagar diz quantas bancadas ficaram e como redesenhar as que faltam',()=>{
  const c=corpo('apagaDaSelecaoEmDiante');
  assert(/O painel mostra as <b>\$\{Math\.max\(0,Math\.round\(usado\/Math\.max\(1,\+P0\.banco\|\|1\)\)\)\} bancada\(s\)<\/b> que ficaram; mude o <b>nº de bancadas<\/b> para redesenhar as que faltam a partir da última linha\./.test(c));
  assert(/Ficou só a linha de partida:/.test(c));
});

test('depois de uma linha congelada, quantas bancadas vêm é a altura de AGORA (apagar, finalizar e dividir valem com ❄ no desenho)',()=>{
  const i=fonte.indexOf('const tSeed=travaEm(aneis.length-1);'),t=fonte.slice(i,i+3200);
  assert(i>0);
  assert(/z=tSeed\.est\.z; Hef=tSeed\.est\.Hef;\s+rest=Number\.isFinite\(Hef\) \? Math\.max\(0, p\.H-Hef\) : tSeed\.est\.rest;/.test(t),'a altura que falta não é a do dia em que a linha foi congelada');
  assert(!/rest=tSeed\.est\.rest; Hef=tSeed\.est\.Hef;/.test(fonte));
});

test('mudar só a altura não desmancha as linhas que ficaram: congeladas e bermas ajustadas das bancadas que continuam são mantidas',()=>{
  const c=corpo('regen');
  assert(/o\._estruturaMudou=!!\(o\.ovMeta && \(o\.ovMeta\.H!==meta\.H \|\| o\.ovMeta\.banco!==meta\.banco\)\);/.test(c));
  const i=c.indexOf('if(o.ovMeta.banco===meta.banco){'),j=c.indexOf('o.ovMeta=meta;',i),t=c.slice(i,j);
  assert(i>0&&j>i);
  /* mesma altura de bancada: só sai o que era de bancada que deixou de existir */
  assert(/if\(key==="_edicaoLivre"\)\{ delete o\.bermas\[key\]; continue; \}/.test(t),'o desenho guardado do arrasto livre vale para uma altura só');
  assert(/if\(key\[0\]!=="_" && \+key>gMax\)\{ delete o\.bermas\[key\]; saiu\+\+; \}/.test(t));
  assert(/o\.bermas\._travas=o\.bermas\._travas\.filter\(t=>t\.g<=gMax && !\(t\.est && Number\.isFinite\(t\.est\.Hef\) && t\.est\.Hef>=meta\.H-1e-6\)\);/.test(t));
  /* mudou a altura da bancada: a ordem das linhas é outra e sai tudo, como sempre */
  assert(/\}else\{\s+o\.bermas=\{\};\s+avisoOv="bermas editadas descartadas \(a estrutura de bancos mudou\)";/.test(t));
  /* o "apagar da linha em diante" já tratava a altura assim; os dois têm de continuar de acordo */
  const a=corpo('apagaDaSelecaoEmDiante'); assert(/o\.ovMeta=\{\.\.\.o\.ovMeta, H:usado\}/.test(a)&&/filter\(t=>t\.g<=gMax\)/.test(a));
});
