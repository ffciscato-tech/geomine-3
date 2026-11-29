/* Aba Cava — linha de fora como limite (pedido de 29/11/2026: o DCE "inicia em uma linha de pé;
   faça a linha de crista, para fora, e essa linha eu usarei como limite … crista da bancada de
   baixo, pois é um DCE"). O comportamento completo é conferido no aplicativo. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const fonte=fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8');
const corpo=n=>{const i=fonte.indexOf('function '+n+'('),f=fonte.indexOf('\n}\n',i);assert(i>0&&f>i,n);return fonte.slice(i,f+3);};
test('a linha de fora é o afastamento exato de uma berma e vale como o tipo contrário',()=>{
  const c=corpo('abreLinhaDeFora');
  assert(/let Fora=offsetU\(E, berma\);/.test(c));
  assert(/o\.comoCrista=\(T!=="cava"\); o\.comoPe=\(T==="cava"\);/.test(c),'crista no DCE, pé na cava');
  assert(/marcaHistorico\(\);/.test(c));
});
test('bermas editadas e linhas congeladas passam para a geração seguinte',()=>{
  const c=corpo('abreLinhaDeFora');
  assert(/nb\[String\(\+key\+1\)\]=v;/.test(c)&&/\{g:t\.g\+1, P:null, projecaoEntrada:null\}/.test(c));
});
test('se as linhas existentes saíssem do lugar, é desfeito; só vale no primeiro bloco e uma vez',()=>{
  const c=corpo('abreLinhaDeFora');
  assert(/if\(objs\[k\]\.erro \|\| !novo \|\| pior>0\.25\)\{\s*desfaz\(\);/.test(c));
  const p=corpo('podeAbrirLinhaDeFora');
  assert(/o\.paiDe/.test(p)&&/\(parametrosDe\(k\)\.tpLinha\|\|tpE\)===tpE/.test(p));
  assert(/id="b_linha_fora"/.test(fonte)&&/\$\("b_linha_fora"\)\.onclick=abreLinhaDeFora;/.test(fonte));
});
