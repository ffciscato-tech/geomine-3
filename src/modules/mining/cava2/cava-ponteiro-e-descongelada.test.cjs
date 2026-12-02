/* Aba Cava — nada sai do lugar quando o ponteiro se move, e linha descongelada volta ao traço dela
   (gravação e pedidos de 02/12/2026: "veja como a tela fica tremendo quando estou desenhando";
   "quando eu descongelar uma linha, ela deve voltar ao estilo que ela era antes"; e, de novo, "corrija
   os pixels deslocados quando o mouse é movido e veja que quando descongelar uma feição ela deve
   voltar ao estilo anterior"). O comportamento é conferido no aplicativo (roteiro de navegador que
   move o ponteiro e compara a posição de todos os elementos); aqui ficam as regras. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const fonte=fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8');
const corpo=n=>{const i=fonte.indexOf('function '+n+'('),f=fonte.indexOf('\n}\n',i);assert(i>0&&f>i,n);return fonte.slice(i,f+3);};

test('a barra de coordenadas e dica tem altura fixa: a área de desenho não muda de tamanho com o texto da dica',()=>{
  const i=fonte.indexOf('#status{'),t=fonte.slice(i,i+700);
  assert(i>0);
  assert.match(t,/flex:none; box-sizing:border-box; line-height:1\.35; height:calc\(2\*1\.35em \+ 9px\); overflow:hidden;/);
  assert.match(t,/#status #st_dica\{flex:1 1 0; min-width:0; display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow:hidden;\}/);
});

test('as coordenadas têm largura fixa: a dica não anda para os lados quando os números mudam',()=>{
  assert.match(fonte,/#status #st_coord\{flex:none; white-space:nowrap; font-variant-numeric:tabular-nums;\}/);
  const c=corpo('escreveCoordenadas');
  assert.match(c,/if\(casas>casasDasCoordenadas\)\{/,'mede uma vez, e de novo só se o número ganhar casas');
  assert.match(c,/for\(const d of "0123456789"\)\{ el\.innerHTML=txt\.replace\(\/\\d\/g,d\); maior=Math\.max\(maior, el\.getBoundingClientRect\(\)\.width\); \}/,'a largura do maior número com aquelas casas');
  assert.match(c,/el\.style\.minWidth=Math\.ceil\(maior\)\+"px";/);
  /* o movimento do ponteiro escreve por aqui, e só por aqui */
  assert.match(fonte,/escreveCoordenadas\(q\.x, q\.y\);/);
  assert.equal((fonte.match(/\$\("st_coord"\)/g)||[]).length,1);
});

test('as coordenadas saem sempre com uma casa decimal: o texto não muda de comprimento de um movimento para o outro',()=>{
  /* "Ainda está acontecendo isso" (02/12/2026): o formato comum descartava a casa ",0" e o bloco
     era medido de novo, mais largo, na primeira vez em que a casa aparecia */
  const i=fonte.indexOf('const fmtCoordenada='),linha=fonte.slice(i,fonte.indexOf('\n',i));
  assert(i>0);
  assert.match(linha,/toLocaleString\("pt-BR",\{minimumFractionDigits:1,maximumFractionDigits:1\}\)/);
  const f=new Function(linha+' return fmtCoordenada;')();
  assert.equal(f(782329),'782.329,0'); assert.equal(f(782329.24),'782.329,2'); assert.equal(f(7570960.96),'7.570.961,0');
  assert.equal(f(782329).length,f(782329.24).length);
  assert.equal(f(NaN),'0,0'); assert.equal(f(undefined),'0,0');
  assert.match(corpo('escreveCoordenadas'),/const e=fmtCoordenada\(x\), n=fmtCoordenada\(y\);/);
});

test('limite de trecho de continuação descongelado não é redesenhado grosso e contínuo: fica o traço da linha',()=>{
  const c=corpo('tracaContornoObjeto');
  assert.match(c,/if\(ehContinuacao\(k\) && objs\[k\]\.solto && !\(editando\?\.tipo==="base"&&editando\.alvo===k\)\) return;/);
  /* congelado continua em destaque, e as juntas do ❄ descongeladas já não levavam a marca */
  assert.match(fonte,/if\(blocoCongelado\(k\)\)\{ ctx\.save\(\); ctx\.globalAlpha=1; tracaAnel\(base,"#2c7fb8",3,false\); ctx\.restore\(\); \}/);
  assert.match(corpo('desenhaLinhasFixadas'),/if\(!a \|\| t\.nova \|\| t\.solta\) continue;/);
});
