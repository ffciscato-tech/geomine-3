/* Cava/DCE — linhas pretas no 2D, iguais às da aba Cava (pedido de 28/11/2026: "a representação
   no 2D também deve ser preta, nada de linha de outras cores; a mesma que eu vejo no modo Cava
   tem que ser no modo 2D"). O estilo da aba Cava vem das categorias da camada do 2D
   (estilosDoDesenho), então categoria preta vale para os dois modos. Só camadas sintéticas. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ponte=fs.readFileSync(path.join(__dirname,'cava2-workspace.js'),'utf8');
const ultima=txt=>{const i=ponte.lastIndexOf(txt);assert(i>0,'trecho: '+txt);return i;};
function contexto(camadas){
  const ctx={S:{layers:camadas||[]},redesenhadas:[]};vm.createContext(ctx);
  const i=ultima("const CAVA2_PRETO="),f=ultima('function categorias(');
  const g=ponte.indexOf('\n}\n',f)+3;                              // até o fim de categorias()
  vm.runInContext('function drawLayer(L){redesenhadas.push(L.name);}'+ponte.slice(i,g)
    +';this.defs=cava2DefinicoesLinha;this.cats=categorias;this.pretas=cava2LinhasPretas;this.ehLinha=cava2EhLinhaDaCava;',ctx);
  return ctx;
}
const puro=v=>JSON.parse(JSON.stringify(v));
const catsAntigas=tipo=>(tipo==='pilha'
  ?[['Limite exterior','#101010'],['Crista','#333c48'],['Pé','#8a93a0'],['Rampa','#2c3e70'],['Retorno','#1f6fb2'],['Interseção','#000000']]
  :[['Limite exterior','#101010'],['Crista','#8a4b1e'],['Pé','#c08a52'],['Rampa','#b3541e'],['Retorno','#d06b24'],['Interseção','#000000']])
  .map(([value,color])=>({value,label:value,color,stroke:color,weight:1.5,dash:value==='Pé'?'6 4':'',vis:true,visible:true}));
const camadaAntiga=(nome,tipo,marca)=>({name:nome,gtype:'line',_cava2Kind:tipo,color:'#111111',...marca,
  sym:{mode:'cat',color:'#111111',stroke:'#111111',field:'ELEMENTO',cats:catsAntigas(tipo),classes:[]},
  lbl:{color:tipo==='pilha'?'#333c48':'#8a4b1e',halo:'#f6f4ee'}});

test('todas as categorias de linha são pretas, na pilha e na cava; o que distingue é o traço',()=>{
  const c=contexto();
  for(const tipo of ['pilha','cava']){
    const defs=puro(c.defs(tipo)),cats=puro(c.cats([],tipo));
    assert.deepEqual(defs.map(d=>d[0]),['Limite exterior','Crista','Pé','Rampa','Retorno','Interseção']);
    assert(defs.every(d=>d[1]==='#000000'),tipo+': só preto');
    assert(cats.every(k=>k.color==='#000000'&&k.stroke==='#000000'));
    const por=Object.fromEntries(defs.map(d=>[d[0],{traco:d[2],peso:d[3]}]));
    assert.equal(por['Pé'].traco,'6 4','pé tracejado');assert.equal(por['Crista'].traco,'','crista cheia');
    assert(por['Limite exterior'].peso>por['Crista'].peso&&por['Crista'].peso>por['Rampa'].peso&&por['Rampa'].peso>por['Pé'].peso);
  }
});
test('o estilo que a camada recebe ao ser publicada é preto, rótulo inclusive',()=>{
  const corpo=ponte.slice(ultima('function estiloCamada('),ultima('function estiloCamadaPreenchimento('));
  assert(!/#[0-9a-f]{6}/i.test(corpo.replace(/halo:'#f6f4ee'/g,'')),'nenhuma cor escrita à mão além do halo do rótulo');
  assert(/L\.color=CAVA2_PRETO/.test(corpo)&&/color:CAVA2_PRETO,stroke:CAVA2_PRETO/.test(corpo)&&/size:9\.5,color:CAVA2_PRETO/.test(corpo));
  // a aba Cava desenha com as categorias da camada do 2D
  const estilos=ponte.slice(ultima('function estilosDoDesenho('),ultima('function aplicaEstiloDesenho('));
  assert(/c\.stroke\|\|c\.color/.test(estilos)&&/crista:item\('Crista'\)/.test(estilos));
});
test('projeto já gravado: as cores antigas de Bruta, Interseção e Recortada viram preto ao abrir',()=>{
  const camadas=[
    camadaAntiga('DCE 1 — Bruta','pilha',{_cava2DesignId:'a'}),
    camadaAntiga('Interseção — DCE 1','pilha',{_cava2CutOf:'a'}),
    camadaAntiga('DCE 1 — Recortada','pilha',{_cava2CutSnapshotOf:'a',_cava2SnapshotRole:'line'}),
    camadaAntiga('Cava 2 — Bruta','cava',{_cava2DesignId:'b'}),
  ];
  const c=contexto(camadas);
  assert.equal(c.pretas(),4);
  for(const L of camadas){
    assert.equal(L.color,'#000000');assert.equal(L.sym.color,'#000000');assert.equal(L.sym.stroke,'#000000');assert.equal(L.lbl.color,'#000000');
    assert(L.sym.cats.every(k=>k.color==='#000000'&&k.stroke==='#000000'),L.name);
    assert.equal(L.sym.cats.find(k=>k.value==='Pé').dash,'6 4','o traço não muda');
    assert.equal(L.lbl.halo,'#f6f4ee','o halo do rótulo não é linha: fica');
  }
  assert.deepEqual(puro(c.redesenhadas).sort(),camadas.map(L=>L.name).sort(),'cada camada alterada é redesenhada');
  assert.equal(c.pretas(),0,'a segunda passada não tem o que trocar');
});
test('não mexe no que não é linha da Cava nem em cor escolhida de propósito',()=>{
  const usuario={name:'PILHA_CTG — polígonos',gtype:'polygon',color:'#333c48',sym:{mode:'single',color:'#333c48',stroke:'#333c48',cats:[]}};
  const linhaDoUsuario={name:'Estrada',gtype:'line',color:'#2c3e70',sym:{mode:'single',color:'#2c3e70',stroke:'#2c3e70',cats:[]}};
  const areasAntigas={name:'DCE 1 — Recortada · áreas',gtype:'polygon',_cava2CutSnapshotOf:'a',color:'#333c48',sym:{color:'#333c48',stroke:'#333c48',cats:catsAntigas('pilha')}};
  const escolhida=camadaAntiga('DCE 1 — Recortada','pilha',{_cava2CutSnapshotOf:'a'});
  escolhida.sym.cats.find(k=>k.value==='Rampa').color='#ff0000';escolhida.sym.cats.find(k=>k.value==='Rampa').stroke='#ff0000';
  const c=contexto([usuario,linhaDoUsuario,areasAntigas,escolhida]);
  assert(!c.ehLinha(usuario)&&!c.ehLinha(linhaDoUsuario)&&!c.ehLinha(areasAntigas)&&c.ehLinha(escolhida));
  assert.equal(c.pretas(),1);
  assert.equal(usuario.color,'#333c48');assert.equal(linhaDoUsuario.sym.stroke,'#2c3e70');assert.equal(areasAntigas.sym.cats[1].color,'#333c48');
  const r=escolhida.sym.cats.find(k=>k.value==='Rampa');assert.equal(r.color,'#ff0000','vermelho escolhido à mão continua');
  assert.equal(escolhida.sym.cats.find(k=>k.value==='Crista').color,'#000000');
});
test('a troca roda na abertura do projeto, antes de a aba Cava ser carregada',()=>{
  const ap=ponte.slice(ultima('function aplicaEstadoProjeto('),ultima('function aplicaEstadoProjeto(')+700);
  assert(ap.indexOf('cava2LinhasPretas()')>0&&ap.indexOf('cava2LinhasPretas()')<ap.indexOf('if(!estado.ready)'));
});
