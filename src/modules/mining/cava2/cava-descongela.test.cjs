/* Aba Cava — descongelar sem voltar (pedido de 28/11/2026: "a linha descongelada fica onde está,
   mas deverá obedecer a nova linha … ela não deve nunca voltar à posição inicial"). O
   comportamento completo é conferido no aplicativo (roteiro de navegador); aqui ficam as regras. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const fonte=fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8');
const corpo=n=>{const i=fonte.indexOf('function '+n+'('),f=fonte.indexOf('\n}\n',i);assert(i>0&&f>i,n);return fonte.slice(i,f+3);};
test('descongelar só marca a junta: o contorno dela (a posição da linha) não é tocado',()=>{
  const c=corpo('descongelaSel');
  assert(/marcaHistorico\(\);/.test(c)&&/t\.solta=1;/.test(c));
  assert(!/soltaAnel|delete o\.bermas|\.S=|\.Sin=|soltaPinos/.test(c),'não solta a junta nem mexe no contorno');
});
test('a descongelada deixa de ser obstáculo e de aparecer marcada',()=>{
  assert(/if\(t\.solta\) continue;/.test(corpo('invasaoDasFixadas')));
  assert(/if\(!a \|\| t\.nova \|\| t\.solta\) continue;/.test(corpo('desenhaLinhasFixadas')));
  assert(/descongela: \(\(\)=>\{ const t=travaDaSelecao\(\); if\(!t \|\| t\.solta\) return null;/.test(corpo('botoesDeLado')));
});
test('no arrasto sem ❄ as descongeladas são levadas pelo mesmo deslocamento; se não couber, ficam',()=>{
  assert(/function transportaParaDentro\(k, gDe, D0, soQuais\)/.test(fonte));
  const i=fonte.indexOf('const D0solta='),t=fonte.slice(i,i+1100);
  assert(i>0&&/marcou && !viaSementes && D0solta && travasFixas\(alvoEd\)\.some\(t=>t\.solta\)/.test(t));
  assert(/transportaParaDentro\(alvoEd, -1, D0solta, t=>!!t\.solta\)/.test(t));
  assert(/if\(!ok\)\{ objs\[alvoEd\]\.bermas\._travas=JSON\.parse\(copiaT\); regen\(\); \}/.test(t));
});
test('editar de novo a própria linha com ❄ volta a congelá-la',()=>{
  assert(/if\(tj && tj\.solta\) delete tj\.solta;/.test(corpo('editaPorSementes')));
});
