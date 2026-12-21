/* Cava/DCE — A NOTA DIZ O QUE SEGURA O VÉRTICE NA PONTA DO RETORNO (21/12/2026, "dá avisos … e você fica
   bloqueado"). Na ponta de um retorno a linha arrastada é a borda do próprio retorno (arco de raio fixo). Quando o
   destino faz a linha cruzar esse arco, a nota diz isso; cruzar outro trecho continua "o próprio traçado".
   A função é só leitura: não decide o que é aceito. */
const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const fonte=fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8');
const pega=nome=>{const i=fonte.indexOf('function '+nome+'(');assert.ok(i>0,nome);let n=0,j=fonte.indexOf('{',i);for(let k=j;k<fonte.length;k++){if(fonte[k]==='{')n++;else if(fonte[k]==='}'&&--n===0)return fonte.slice(i,k+1);}};
const ctx={};vm.createContext(ctx);
vm.runInContext('const fmt=(n,c=1)=>n.toFixed(c),cotaAbsolutaDoDesign=z=>z;'+pega('segInt')+pega('cruzaArcoDeRetorno')+pega('motivoDoLimite')+';this.api={cruzaArcoDeRetorno,motivoDoLimite};',ctx);
const {cruzaArcoDeRetorno,motivoDoLimite}=ctx.api;
// linha: um quadrado com um "retorno" (pontos 2..5 são a borda do gancho)
const R0=[[0,0],[40,0],[40,10],[45,12],[45,18],[40,20],[40,40],[0,40]].map(([x,y])=>({x,y}));
const gancho={gancho:true,borda1:[R0[2],R0[3],R0[4],R0[5]].map(q=>({...q})),borda2:[]};
const move=(i,x,y)=>R0.map((q,j)=>j===i?{x,y}:{...q});
test('vértice ao lado do retorno que atravessa o arco: a nota fala do retorno',()=>{
  const R1=move(1,46,15);                         // o ponto 1 passa por dentro do arco
  assert.strictEqual(cruzaArcoDeRetorno(R0,R1,[gancho]),true);
  assert.match(motivoDoLimite({causa:'traçado',noRetorno:true}),/arco do retorno da rampa/);
});
test('cruzamento longe do retorno continua "o próprio traçado"',()=>{
  const R1=move(7,20,-5);                         // o ponto 7 cruza o lado de baixo, longe do arco
  assert.strictEqual(cruzaArcoDeRetorno(R0,R1,[gancho]),false);
  assert.strictEqual(cruzaArcoDeRetorno(R0,R1,[]),false);
  assert.strictEqual(motivoDoLimite({causa:'traçado'}),'a linha arrastada cruzaria o próprio traçado');
});
test('sem cruzamento não acusa retorno',()=>{
  assert.strictEqual(cruzaArcoDeRetorno(R0,move(1,41,-1),[gancho]),false);
});
