/* Cava/DCE — linha descongelada volta ao estilo dela também no mapa 2D (pedido de 02/12/2026:
   "quando descongelar uma feição ela deve voltar ao estilo anterior"). O limite de um trecho de
   continuação (o que o ✂ cria) é uma linha de dentro do desenho: congelado, sai em destaque
   ("Limite exterior", como na aba Cava); descongelado, deixa de sair como limite e fica só a crista
   ou o pé que já passa ali. As chaves das outras feições de limite não mudam. Só geometria sintética. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ponte=fs.readFileSync(path.join(__dirname,'cava2-workspace.js'),'utf8');
const trecho=(a,b)=>{const i=ponte.lastIndexOf(a),f=ponte.indexOf(b,i);assert(i>0&&f>i,'trecho da ponte: '+a);return ponte.slice(i,f);};
const ctx={};vm.createContext(ctx);
vm.runInContext('const n=(v,d=0)=>Number.isFinite(+v)?+v:d;const tipoNome=t=>t==="pilha"?"DCE":"Cava";const formataCota=z=>String(Math.round(z));'
  +'const api=()=>null;const cava2AtualizaBotaoApagadas=()=>{};'
  +trecho('function classe(tp){','function feicoesDoDesign(design,baseZ,meta){')
  +trecho('function cava2BlocosDoDesign(design){','/* Produto analítico fechado')
  +trecho('function cava2ArestasDeRampa(design){','/* Mantém a API histórica')
  +';this.linhas=(d,z,m)=>JSON.stringify(feicoesCartograficasDoDesign(d,z,m));',ctx);
const L=d=>JSON.parse(ctx.linhas(d,0,{nome:'DCE 1',tipo:'pilha',id:'x'}));
const anel=(P,z,tp)=>({z,tp,P:P.map(p=>({x:p[0],y:p[1]}))});
const quadro=(a,b)=>[[a,a],[b,a],[b,b],[a,b]].map(p=>({x:p[0],y:p[1]}));
/* dois trechos: o de baixo (limite de fora) e o de cima, que começa no pé da cota 10 */
const desenho=solto=>({
  aneis:[anel([[20,20],[80,20],[80,80],[20,80]],10,'pe'),anel([[10,10],[90,10],[90,90],[10,90]],10,'crista'),anel([[0,0],[100,0],[100,100],[0,100]],0,'pe')],
  corredores:[],
  limites:[{key:'pilha',index:0,P:quadro(0,100),z0:0,solto:false},{key:'pilha#1',index:1,P:quadro(20,80),z0:10,solto},{key:'pilha#2',index:2,P:quadro(40,60),z0:20,solto:false}]});
const limites=f=>f.filter(q=>q.props.ELEMENTO==='Limite exterior');

test('limite de trecho congelado sai em destaque; descongelado, deixa de sair como limite',()=>{
  const cong=limites(L(desenho(false))),solto=limites(L(desenho(true)));
  assert.deepEqual(cong.map(f=>f._cava2Key),['L|limite|0','L|limite|1','L|limite|2']);
  assert.deepEqual(solto.map(f=>f._cava2Key),['L|limite|0','L|limite|2'],'as chaves das outras não mudam de número');
  assert.equal(cong[1].props.COTA,10); assert.equal(solto[1].props.COTA,20);
});

test('a crista e o pé que passam ali continuam sendo publicados, com o estilo deles',()=>{
  const a=L(desenho(false)).filter(q=>q.props.ELEMENTO!=='Limite exterior'),b=L(desenho(true)).filter(q=>q.props.ELEMENTO!=='Limite exterior');
  assert.deepEqual(b.map(f=>f._cava2Key),a.map(f=>f._cava2Key));
  assert.deepEqual(b.map(f=>f.props.ELEMENTO).sort(),['Crista','Pé','Pé']);
  /* o pé é tracejado e fino; o limite, contínuo e grosso: é essa a diferença que some ao descongelar */
  const estilo=/\[\['Limite exterior',CAVA2_PRETO,'',2\.6,0\],\['Crista',CAVA2_PRETO,'',1\.8,\.35\],\s*\['Pé',CAVA2_PRETO,'6 4',1\.1,\.18\]/;
  assert.match(ponte,estilo);
});

test('a ponte marca como descongelado só o trecho de continuação solto (o limite de fora nunca)',()=>{
  const d=trecho('function designRuntime(d){','function mostraBrutaSemCorte(');
  assert.match(d,/const solto=!!\(q\.o\?\.paiDe&&A\.objs\[q\.o\.paiDe\]&&q\.o\.solto\);/);
  assert.equal((d.match(/z0:n\(q\.o\?\.z0\),solto\}/g)||[]).length,2,'nas partes do contorno e no limite inteiro');
  assert.match(ponte,/\(design\.limites\|\|\[\]\)\.forEach\(\(lim,i\)=>\{\s+if\(lim\.solto\)return;/);
  /* a Recortada nunca levou "Limite exterior": o recorte pelo MDT não depende disto */
  assert.match(ponte,/\.filter\(f=>\['Interseção','Crista','Pé','Rampa','Retorno'\]\.includes\(f\.props\?\.ELEMENTO\)\)/);
});
