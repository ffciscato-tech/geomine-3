/* Cava/DCE — a Interseção apagada volta quando o limite muda (29/11/2026: "agora não está
   aparecendo a linha de interseção … redesenhei o DCE todo"). A marca de "saída excluída pelo
   usuário" valia para sempre; agora vale para o limite que existia quando a camada foi apagada. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ponte=fs.readFileSync(path.join(__dirname,'cava2-workspace.js'),'utf8');
const corpo=n=>{const i=ponte.lastIndexOf('function '+n+'('),f=ponte.indexOf('\n}\n',i);assert(i>0&&f>i,n);return ponte.slice(i,f+3);};
function ctx(bases){
  const c={estado:{desenhoId:'d1'},objs:bases};vm.createContext(c);
  vm.runInContext('function api(){return {objs};}function cava2AtualizaBotaoApagadas(){}'+corpo('cava2ChaveLimite')+corpo('cava2SoltaIntersecao')+corpo('cava2SoltaIntersecaoSeLimiteMudou')+';this.chave=cava2ChaveLimite;this.solta=cava2SoltaIntersecaoSeLimiteMudou;',c);
  return c;
}
const quad=(d=0)=>[{x:0,y:0},{x:100+d,y:0},{x:100,y:100},{x:0,y:100}];
test('mesmo limite: a interseção apagada continua apagada',()=>{
  const c=ctx({pilha:{base:quad()},cava:{base:null}}),d={id:'d1',suppressedOutputs:{intersection:true,cutFill:true}};
  d.suppressedLimitKey=c.chave(d);
  assert.equal(c.solta(d),false);assert.equal(d.suppressedOutputs.intersection,true);
});
test('limite redesenhado ou com vértice movido: a marca é solta',()=>{
  const c=ctx({pilha:{base:quad()},cava:{base:null}}),d={id:'d1',suppressedOutputs:{intersection:true,cutFill:true,cutLine:true}};
  d.suppressedLimitKey=c.chave(d);c.objs.pilha.base=quad(5);
  assert.equal(c.solta(d),true);
  assert.deepEqual(JSON.parse(JSON.stringify(d.suppressedOutputs)),{cutLine:true},'as saídas do Recortar não são mexidas');
  assert.equal(d.suppressedLimitKey,undefined);
});
test('marca antiga (sem chave) é solta; marca feita sem o motor carregado adota a chave e fica',()=>{
  const c=ctx({pilha:{base:quad()}}),antigo={id:'d1',suppressedOutputs:{intersection:true}};
  assert.equal(c.solta(antigo),true);assert.equal(antigo.suppressedOutputs,undefined);
  const pend={id:'d1',suppressedOutputs:{intersection:true},suppressedLimitKey:'pendente'};
  assert.equal(c.solta(pend),false);assert.equal(pend.suppressedLimitKey,c.chave(pend));
  const outro={id:'outro',suppressedOutputs:{intersection:true}};
  assert.equal(c.solta(outro),false,'desenho que não está aberto no motor não é julgado');
});
test('a conferência roda antes de decidir se a interseção é calculada; apagar a camada grava a chave',()=>{
  const p=corpo('publicaCorteMdt');
  assert(p.indexOf('cava2SoltaIntersecaoSeLimiteMudou(d);')>0&&p.indexOf('cava2SoltaIntersecaoSeLimiteMudou(d);')<p.indexOf("if(saidaSuprimida(d,'intersection'))return null;"));
  assert(/if\(snapshot\.role==='intersection'\)d\.suppressedLimitKey=cava2ChaveLimite\(d\)\?\?'pendente';/.test(corpo('registraExclusaoSaida')));
});
