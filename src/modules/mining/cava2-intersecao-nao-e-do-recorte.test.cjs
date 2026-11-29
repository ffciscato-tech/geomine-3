/* Cava/DCE — a interseção não é produto do Recortar (29/11/2026, prints IMG_0317 e IMG_0320: "a
   linha ainda não está aparecendo … ainda sem a linha de interseção", com o MDT de trabalho
   escolhido). Um projeto que guardava a receita de um Recortar sem os produtos dele (a Recortada
   apagada) tinha TODAS as saídas marcadas como excluídas pelo usuário a cada abertura — a
   interseção dinâmica junto, sempre com a chave do limite daquele momento. O comportamento
   completo é conferido no aplicativo (roteiro de navegador); aqui ficam as regras. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ponte=fs.readFileSync(path.join(__dirname,'cava2-workspace.js'),'utf8');
const corpo=n=>{const i=ponte.lastIndexOf('function '+n+'('),f=ponte.indexOf('\n}\n',i);assert(i>0&&f>i,n);return ponte.slice(i,f+3);};
function ambiente(){
  const c={};vm.createContext(c);
  vm.runInContext(`
    const estado={desenhoId:'d1',regenerandoSaidasId:null,cutHashes:{},desenhos:[]};
    const S={layers:[],rasters:[]};let atualizou=0,sincronizou=0,avisos=[];
    function cava2AtualizaBotaoApagadasStub(){atualizou++;}
    function cava2ChaveLimite(){return 'chave-atual';}
    const PAPEIS_SAIDA_RECORTE=new Set(['intersection','cutFill','cutLine','cutSnapshotFill','cutSurface']);
    ${corpo('saidaDaCamada')}
    ${corpo('saidaSuprimida')}
    ${corpo('cava2SoltaIntersecao')}
    ${corpo('cava2RevisaMarcaDeIntersecao')}
    ${corpo('migraSaidasRecortadasAusentes')}
    const elementos={cava2RestoreDeleted:{hidden:true,textContent:'',title:'',setAttribute(){}}};
    const document={getElementById:id=>elementos[id]||null};
    const desenhoAtual=()=>estado.desenhos[0]||null;
    function sincronizaCamadas(){sincronizou++;}
    const window={GeoMineSessionAutosave:{markDirty(){}}};function toast(m){avisos.push(m);}
    ${corpo('cava2AtualizaBotaoApagadas')}
    ${corpo('restauraApagadas')}
    this.migra=d=>{const r=migraSaidasRecortadasAusentes(d);return JSON.stringify({r,d});};
    this.revisa=d=>{const r=cava2RevisaMarcaDeIntersecao(d);return JSON.stringify({r,d});};
    this.botao=d=>{estado.desenhos=[d];cava2AtualizaBotaoApagadas();const b=elementos.cava2RestoreDeleted;return JSON.stringify({hidden:b.hidden,texto:b.textContent,titulo:b.title});};
    this.restaura=d=>{estado.desenhos=[d];sincronizou=0;avisos=[];const r=restauraApagadas();return JSON.stringify({r,d,sincronizou,avisos});};
    this.poe=(camadas,rasters)=>{S.layers=camadas;S.rasters=rasters;};
  `,c);
  return c;
}
const J=s=>JSON.parse(s);
const corte=()=>({id:'cava2-cut-1',surfaceId:7});

test('receita de um Recortar sem os produtos: a migração marca só os produtos do corte — a interseção fica de fora, e sem chave de limite',()=>{
  const A=ambiente();
  const r=J(A.migra({id:'d1',variante:'recortada',resultadoCorte:corte()}));
  assert.equal(r.r,true);
  assert.deepEqual(r.d.suppressedOutputs,{cutFill:true,cutLine:true,cutSnapshotFill:true,cutSurface:true});
  assert.equal(r.d.suppressedOutputs.intersection,undefined,'a interseção dinâmica não é saída do Recortar');
  assert.equal(r.d.suppressedLimitKey,undefined,'a chave pertence só à interseção apagada pela pessoa');
  assert.equal(r.d.variante,'bruta');assert.equal(r.d.resultadoCorte.sourceVisible,true);
});

test('a migração não mexe na marca de interseção que já existir, nem roda quando há produto do corte ou não houve corte',()=>{
  const A=ambiente();
  let r=J(A.migra({id:'d1',resultadoCorte:corte(),suppressedOutputs:{intersection:true},suppressedLimitKey:'k'}));
  assert.equal(r.d.suppressedOutputs.intersection,true);assert.equal(r.d.suppressedLimitKey,'k','apagada de propósito continua como estava');
  r=J(A.migra({id:'d1',resultadoCorte:null}));assert.equal(r.r,false);assert.equal(r.d.suppressedOutputs,undefined);
  A.poe([{_cava2CutSnapshotOf:'d1',_cava2SnapshotRole:'line',_cava2CutSnapshotId:'cava2-cut-1'}],[]);
  r=J(A.migra({id:'d1',resultadoCorte:corte()}));assert.equal(r.r,false,'a Recortada existe: nada a migrar');
  A.poe([],[{id:7}]);r=J(A.migra({id:'d1',resultadoCorte:corte()}));assert.equal(r.r,false,'o MDT recortado existe');
});

test('uma vez por desenho a marca de interseção excluída é solta; depois disso, apagar de propósito vale',()=>{
  const A=ambiente();
  // o estado do projeto real: marca posta pela migração antiga, com a chave do limite atual
  let r=J(A.revisa({id:'d1',suppressedOutputs:{intersection:true,cutFill:true,cutLine:true,cutSnapshotFill:true,cutSurface:true},suppressedLimitKey:'chave-atual'}));
  assert.equal(r.r,true);
  assert.deepEqual(r.d.suppressedOutputs,{cutLine:true,cutSnapshotFill:true,cutSurface:true},'os produtos do Recortar continuam excluídos');
  assert.equal(r.d.suppressedLimitKey,undefined);assert.equal(r.d.intersecaoRevista,true);
  // já revisto: a interseção apagada depois, de propósito, continua apagada
  r=J(A.revisa({id:'d1',intersecaoRevista:true,suppressedOutputs:{intersection:true},suppressedLimitKey:'chave-atual'}));
  assert.equal(r.r,false);assert.equal(r.d.suppressedOutputs.intersection,true);
  // sem marca: só registra a revisão
  r=J(A.revisa({id:'d1'}));assert.equal(r.r,false);assert.equal(r.d.intersecaoRevista,true);
  // desenho novo já nasce revisto, e a abertura do projeto revisa antes de migrar
  assert(/intersecaoRevista:true,criadoEm:/.test(corpo('novoRegistro')));
  const ap=corpo('aplicaEstadoProjeto');
  assert(ap.indexOf('cava2RevisaMarcaDeIntersecao(d);')>0&&ap.indexOf('cava2RevisaMarcaDeIntersecao(d);')<ap.indexOf('migraSaidasRecortadasAusentes(d);'));
});

test('escolher o MDT de trabalho (mesmo o que já estava) traz a interseção apagada de volta',()=>{
  const s=corpo('selecionaMdtTrabalho');
  const pSolta=s.indexOf('if(R)for(const d of estado.desenhos)if(cava2SoltaIntersecao(d))estado.cutHashes[d.id]=null;'),pSinc=s.indexOf('if(design)sincronizaCamadas(false);');
  assert(pSolta>0&&pSinc>pSolta,'solta a marca antes de publicar de novo');
  assert(pSolta>s.indexOf('}else for(const d of estado.desenhos)if(!d.mdtId)d.mdtId=R?.id||null;'),'vale também quando o MDT escolhido é o mesmo');
});

test('o botão ↺ da barra dos desenhos mostra e traz de volta a camada Interseção apagada',()=>{
  const A=ambiente();
  let b=J(A.botao({id:'d1',nome:'DCE 1'}));assert.equal(b.hidden,true,'nada apagado: sem botão');
  b=J(A.botao({id:'d1',nome:'DCE 1',suppressedOutputs:{intersection:true},suppressedLimitKey:'k'}));
  assert.equal(b.hidden,false);assert.equal(b.texto,'↺ 1');assert.match(b.titulo,/Trazer de volta a camada Interseção apagada de “DCE 1”/);
  b=J(A.botao({id:'d1',nome:'DCE 1',apagadas:['L|anel||1|0'],contatosApagados:[{k:'I|a|0'}],suppressedOutputs:{intersection:true}}));
  assert.equal(b.texto,'↺ 3');assert.match(b.titulo,/3 feição\(ões\) apagada\(s\) de “DCE 1” \(com a camada Interseção\)/);
  b=J(A.botao({id:'d1',nome:'DCE 1',suppressedOutputs:{cutLine:true,cutSurface:true}}));assert.equal(b.hidden,true,'a Recortada apagada não conta: volta pelo Recortar');
  // o toque: a marca sai, a chave sai, e as camadas são publicadas de novo
  const r=J(A.restaura({id:'d1',nome:'DCE 1',suppressedOutputs:{intersection:true,cutLine:true},suppressedLimitKey:'k'}));
  assert.equal(r.r,true);assert.deepEqual(r.d.suppressedOutputs,{cutLine:true});assert.equal(r.d.suppressedLimitKey,undefined);
  assert.equal(r.sincronizou,1);assert.deepEqual(r.avisos,['DCE 1: a camada Interseção voltou.']);
  assert.equal(J(A.restaura({id:'d1',nome:'DCE 1'})).r,false,'sem nada apagado não faz nada');
});
