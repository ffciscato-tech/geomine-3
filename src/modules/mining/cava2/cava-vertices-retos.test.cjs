/* Aba Cava — as linhas das bancadas têm vértices, não curvas (28/11/2026, print IMG_0306: "essas
   suavizações aqui não devem aparecer; e quando eu edito, suavizado; sempre tem que ser com
   vértices retos"). A abertura da rampa na costura era um cosseno com 13 amostras por linha e a
   berma editada usava um perfil suave: os dois passaram a ser retas. Só formas sintéticas. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const fonte=fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8');
const trecho=(a,b)=>{const i=fonte.indexOf(a),f=fonte.indexOf(b,i);assert(i>0&&f>i,'trecho do motor: '+a);return fonte.slice(i,f);};
const ctx={};vm.createContext(ctx);
vm.runInContext('const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),emendaNova=()=>true;'
  +trecho('function dedup(','function ganchoCorredor(')
  +';this.api={anelComRampaInt,faixaCorredorInt,offsetBermaVar,offsetU,cumulativo,perimetro,pontoNoArco,arcoMaisProximo,areaAssinada};',ctx);
const A=ctx.api;
const hyp=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
const ret=(w,h)=>[{x:0,y:0,si:0},{x:w,y:0,si:1},{x:w,y:h,si:2},{x:0,y:h,si:3}];
/* distância de q à reta que passa por a e b */
const fora=(q,a,b)=>Math.abs((b.x-a.x)*(q.y-a.y)-(b.y-a.y)*(q.x-a.x))/Math.max(1e-12,hyp(a,b));
/* vértices de verdade: os que não estão alinhados com os vizinhos */
const cantos=P=>P.filter((p,i)=>fora(p,P[(i-1+P.length)%P.length],P[(i+1)%P.length])>1e-6);

test('o motor não tem mais curva de transição: nem cosseno na abertura, nem perfil suave na berma',()=>{
  const faixa=trecho('function faixaCorredorInt(','function anelComRampaInt('),anel=trecho('function anelComRampaInt(','function ganchoCorredor('),
    berma=trecho('function offsetBermaVar(','function aparaAberta(');
  for(const [nome,cod] of [['faixa',faixa],['anel',anel],['berma',berma]]){
    const semComentario=cod.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/[^\n]*/g,'');
    assert(!/Math\.cos\(Math\.PI/.test(semComentario),nome+': sem cosseno');
    assert(!/t\*t\*\(3-2\*t\)/.test(semComentario),nome+': sem smoothstep');
  }
  assert(!/const nf=14/.test(anel),'sem as 13 amostras da abertura');
});

test('anel com rampa, segunda volta: a abertura é uma reta entre dois vértices',()=>{
  const W=12,Sk=ret(400,300),per=A.perimetro(Sk),LtA=Math.min(4*W,0.3*per)/per;
  // a costura (boca) fica em x=200 no lado de baixo; a estrada já andou até x=320 no lado de cima
  const ancIni={x:200,y:0},anc={x:320,y:300};
  const r=A.anelComRampaInt(Sk,W,anc,ancIni,1,1,null,LtA),P=r.P;
  assert(P.length>=6&&P.length<=14,`anel com ${P.length} vértices (com a curva eram mais de 20)`);
  // base da volta: o retângulo já recuado W; a abertura leva dele ao recuado 2W
  const noLadoDeBaixo=P.filter(p=>p.y<W*2+1&&p.x>60&&p.x<340).sort((a,b)=>a.x-b.x);
  const ini=noLadoDeBaixo.filter(p=>Math.abs(p.y-W)<1e-6).pop(),fim=noLadoDeBaixo.find(p=>Math.abs(p.y-2*W)<1e-6);
  assert(ini&&fim,'os dois vértices da abertura existem: '+JSON.stringify(noLadoDeBaixo.map(p=>[+p.x.toFixed(1),+p.y.toFixed(1)])));
  assert(Math.abs(fim.x-200)<1e-6,'a abertura termina na costura');
  const perB=A.perimetro(A.offsetU(Sk,-W));                       // a volta fechada já recuou W
  assert(Math.abs((fim.x-ini.x)-LtA*perB)<0.5,`e começa um comprimento de abertura antes (${(fim.x-ini.x).toFixed(1)} m)`);
  // nada entre os dois: é um segmento só
  const entre=P.filter(p=>p.x>ini.x+1e-6&&p.x<fim.x-1e-6&&p.y<2*W+1e-6&&p.y>W-1e-6);
  assert.equal(entre.length,0,'nenhum vértice no meio da abertura');
  // todo vértice do anel é canto de verdade ou está sobre um lado reto (nenhuma sequência curva)
  const c=cantos(P);assert(c.length<=10,`cantos: ${c.length}`);
  for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];assert(hyp(a,b)>0.5,'sem segmentos miúdos de curva');}
});

test('faixa da rampa cruzando a costura: as bordas dão o passo de uma largura em linha reta',()=>{
  const W=12,S=ret(520,380).map(p=>({x:p.x,y:p.y})),per=A.perimetro(S),LtA=Math.min(4*W,0.3*per)/per,Lt=LtA*per;
  // trecho no lado de baixo, da esquerda para a direita; a costura fica a 70 m do começo
  const f=A.faixaCorredorInt(S,null,5.8,W,100,100,1,0,10,70,LtA,null),b1=f.corr.borda1;
  // antes da abertura a borda de fora está na linha-guia (com o avanço do talude); depois da costura, W para dentro
  const em=x=>{let m=null;for(const p of b1)if(!m||Math.abs(p.x-x)<Math.abs(m.x-x))m=p;return m;};
  const iniX=100+70-Lt,fimX=170;
  const pIni=b1.find(p=>Math.abs(p.x-iniX)<1e-6),pFim=b1.find(p=>Math.abs(p.x-fimX)<1e-3);
  assert(pIni,'há uma amostra exata no começo da abertura');assert(pFim,'e na costura');
  // dentro da abertura todos os pontos estão sobre a reta que liga os dois
  const dentro=b1.filter(p=>p.x>iniX+1e-6&&p.x<fimX-1e-3);
  assert(dentro.length>=5);
  // (a borda guarda o talude exato ao lado da pista, que na abertura é oblíqua: até 5 cm em 48 m)
  for(const p of dentro)assert(fora(p,pIni,pFim)<0.06,`ponto da abertura fora da reta: ${fora(p,pIni,pFim).toFixed(3)} m`);
  // e o passo total é de uma largura, além do que o talude já anda sozinho no mesmo comprimento
  const antes=em(iniX-20),depois=em(fimX+20);
  assert(Math.abs((depois.y-antes.y)-(W+5.8*((depois.x-antes.x)/100)))<0.3,'passo de W na costura');
});

test('berma editada: o alargamento é uma tenda reta entre o vértice arrastado e os vizinhos',()=>{
  // lado de 300 m com vértices a cada 50 m: os do meio caem dentro da janela da edição
  const S=[];for(let x=0;x<=300;x+=50)S.push({x,y:0});S.push({x:300,y:200},{x:0,y:200});S.forEach((p,i)=>p.si=i);
  assert(A.areaAssinada(S)>0);
  const berma=8,delta=20,cum=A.cumulativo(S),per=cum[S.length];
  // edição sem identidade de vértice (janela por distância): pico em x=150, 100 m para cada lado
  const edits=[{V:{x:150,y:0},fV:150/per,perO:per,dAV:100,dVB:100,delta}];
  const O=A.offsetBermaVar(S,berma,edits);
  assert.equal(O.length,S.length,'nenhum vértice criado');
  const em=x=>O.find(p=>Math.abs(p.x-x)<2&&p.y<120);
  const pico=em(150),meioE=em(100),meioD=em(200),fimE=em(50),fimD=em(250);
  assert(Math.abs(pico.y-(berma+delta))<1e-6,'no vértice arrastado: berma + alargamento inteiro');
  assert(Math.abs(fimE.y-berma)<1e-6&&Math.abs(fimD.y-berma)<1e-6,'nas pontas da janela: berma nominal');
  // no meio da janela: metade do alargamento (o perfil suave dava 50 % aqui também, mas 16 %/84 % nos quartos)
  assert(Math.abs(meioE.y-(berma+delta/2))<1e-6&&Math.abs(meioD.y-(berma+delta/2))<1e-6,'a meio caminho: metade — perfil reto');
  // os cinco pontos formam duas retas: fimE–meioE–pico e pico–meioD–fimD
  assert(fora(meioE,fimE,pico)<1e-6&&fora(meioD,pico,fimD)<1e-6,'vértices alinhados: tenda de dois lados retos');
  // com vértices nos quartos da janela a diferença para o perfil suave aparece
  const S2=[];for(let x=0;x<=300;x+=25)S2.push({x,y:0});S2.push({x:300,y:200},{x:0,y:200});S2.forEach((p,i)=>p.si=i);
  const c2=A.cumulativo(S2),O2=A.offsetBermaVar(S2,berma,[{V:{x:150,y:0},fV:150/c2[S2.length],perO:c2[S2.length],dAV:100,dVB:100,delta}]);
  const q=O2.find(p=>Math.abs(p.x-75)<2&&p.y<120);
  assert(Math.abs(q.y-(berma+delta*0.25))<1e-6,`a um quarto da janela: 25 % do alargamento (deu ${(100*(q.y-berma)/delta).toFixed(1)} %)`);
});

test('projeto antigo com linha congelada: o desenho gravado com a curva é refeito uma vez e regravado reto',()=>{
  // o desenho final da junta (P) fica no projeto; o de antes desta versão traz as amostras do cosseno
  const corpo=n=>{const i=fonte.indexOf('function '+n+'('),f=fonte.indexOf('\n}\n',i);assert(i>0&&f>i,n);return fonte.slice(i,f+3);};
  const c={};vm.createContext(c);
  vm.runInContext('function soltaPinos(t){ t.P=null; t.projecaoEntrada=null; }\n'+corpo('soltaDesenhoAntigo')+';this.solta=soltaDesenhoAntigo;',c);
  const antigo={g:3,S:[{x:0,y:0,si:0}],P:[{x:0,y:0},{x:1,y:.1},{x:2,y:.4}],projecaoEntrada:{a:1}};
  assert.equal(c.solta(antigo),true);assert.equal(antigo.P,null);assert.equal(antigo.projecaoEntrada,null);
  assert.equal(antigo.S.length,1,'o contorno, que mantém a linha no lugar, não é tocado');
  assert.equal(c.solta(antigo),false,'sem desenho gravado não há o que soltar');
  // a marca vale 2 desde 29/11/2026 (degrau reto no começo da rampa): o gravado com a marca 1 é refeito mais uma vez
  const novo={g:3,S:[],P:[{x:0,y:0}],reto:2};
  assert.equal(c.solta(novo),false);assert.equal(novo.P.length,1,'desenho já gravado reto fica como está');
  assert.equal(c.solta(null),false);
  // a conversão roda na regeneração, antes de gerar; e todo desenho gravado daqui em diante leva a marca
  const regen=corpo('regen');
  assert(/for\(const t of travasFixas\(k\)\)\{[^}]*soltaDesenhoAntigo\(t\);[^}]*\}/.test(regen),'regen solta o desenho antigo de cada junta');
  assert(regen.indexOf('soltaDesenhoAntigo(t)')<regen.indexOf('repinaJuntas(k)'),'e regrava depois de gerar');
  assert(/t\.P=a\.P\.map\([^\n]*\n[^\n]*\n\s*t\.reto=2;/.test(corpo('repinaJuntas')),'repinaJuntas marca o desenho regravado');
  assert(/P:a\.P\.map\(q=>\(\{\.\.\.q\}\)\), reto:2,/.test(corpo('fixaAnel')),'fixaAnel grava já com a marca');
});
