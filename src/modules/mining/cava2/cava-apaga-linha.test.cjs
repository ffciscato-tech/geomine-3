/* Aba Cava — lixeira da linha selecionada: apaga a linha e todas as posteriores (pedido de
   28/11/2026: "a possibilidade de apagar uma linha de crista ou de pé e como consequência todas as
   linhas posteriores serão apagadas também"). O comportamento completo é conferido no aplicativo
   (roteiro de navegador); aqui ficam as regras que não podem se perder. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const fonte=fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8');
const corpo=n=>{const i=fonte.indexOf('function '+n+'('),f=fonte.indexOf('\n}\n',i);assert(i>0&&f>i,n);return fonte.slice(i,f+3);};
test('o botão existe para qualquer linha gerada, menos a linha desenhada, e só sem lado congelado',()=>{
  assert(/sel\.idx<an\.length-1/.test(corpo('podeApagarDaSelecao')));
  assert(/apaga: !ladoDaSelecao\(\) && podeApagarDaSelecao\(\) \?/.test(corpo('botoesDeLado')));
  assert(/if\(B\.apaga\)\{/.test(corpo('desenhaBotoesDeLado')));
});
test('apagar = o bloco termina na linha anterior; continuações, bermas editadas e travas das bancadas apagadas saem',()=>{
  const c=corpo('apagaDaSelecaoEmDiante');
  assert(/fica=an\[sel\.idx\+1\]/.test(c)&&/usado=Math\.abs\(fica\.z-\(o\.z0\|\|0\)\)/.test(c));
  assert(/marcaHistorico\(\);/.test(c),'um desfazer devolve');
  assert(/o\.prm=Object\.assign\(\{\}, P0, \{H:usado\}\);/.test(c)&&/o\.ovMeta=\{\.\.\.o\.ovMeta, H:usado\}/.test(c),'a altura muda sem descartar as bermas que ficam');
  assert(/\+key>gMax\) delete o\.bermas\[key\]/.test(c)&&/filter\(t=>t\.g<=gMax\)/.test(c));
  assert(/for\(const ck of filhos\) delete objs\[ck\];/.test(c));
});
test('a pergunta de confirmação é feita pela página (o quadro da aba Cava não abre janelas)',()=>{
  const i=fonte.indexOf('if(B.apaga && Math.hypot('),t=fonte.slice(i,i+900);
  assert(i>0&&/window\.parent\.confirm\(m\)/.test(t)&&/apagaDaSelecaoEmDiante\(\)/.test(t)&&/Apagar esta linha e todas as posteriores/.test(t));
});
