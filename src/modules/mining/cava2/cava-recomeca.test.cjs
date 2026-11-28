/* Aba Cava — recomeçar o desenho a partir de uma linha, e desenho novo a partir de uma linha do 2D
   (pedido de 28/11/2026: "eu devo poder selecionar qual linha eu quero usar … começar uma nova
   cava, e tudo que foi desenhado antes vai apagado; eu devo poder recomeçar sempre que eu quiser").
   O comportamento completo é conferido no aplicativo (roteiro de navegador). */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const fonte=fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8'),ponte=fs.readFileSync(path.join(__dirname,'..','cava2-workspace.js'),'utf8');
const corpo=(src,n)=>{const i=src.lastIndexOf('function '+n+'('),f=src.indexOf('\n}\n',i);assert(i>0&&f>i,n);return src.slice(i,f+3);};
test('recomeçar: a linha vira a linha de partida na cota e no papel dela; o resto é apagado; desfazer devolve',()=>{
  const c=corpo(fonte,'recomecaDaSelecao');
  assert(/marcaHistorico\(\);/.test(c)&&/limpaCadeia\(\);/.test(c));
  assert(c.indexOf('marcaHistorico()')<c.indexOf('limpaCadeia()'),'o histórico é marcado antes de apagar');
  assert(/n\.base=R\.map/.test(c)&&/n\.z0=z; n\.comoPe=pe; n\.comoCrista=!pe;/.test(c));
  assert(/recomeca: !ladoDaSelecao\(\) && podeRecomecarDaSelecao\(\) \?/.test(corpo(fonte,'botoesDeLado')));
  const i=fonte.indexOf('if(B.recomeca && Math.hypot('),t=fonte.slice(i,i+700);
  assert(i>0&&/window\.parent\.confirm\(m\)/.test(t)&&/recomecaDaSelecao\(\)/.test(t),'pergunta antes, pela página');
});
test('"＋ Nova … da linha selecionada no 2D": sem feição selecionada não cria aba vazia',()=>{
  assert(/<option value="cava:feicao">Nova cava da linha selecionada no 2D<\/option><option value="pilha:feicao">Nova DCE da linha selecionada no 2D<\/option>/.test(ponte));
  const c=corpo(ponte,'novoDesenhoDaFeicao');
  assert(c.indexOf('if(!it||!P)')<c.indexOf('criaNovoDesenho('),'confere a seleção antes de criar o desenho');
  assert(/importaSelecionada\(\);/.test(c));
  assert(/if\(de==='feicao'\)novoDesenhoDaFeicao\(tipo\);else criaNovoDesenho\(tipo\);/.test(ponte));
});
