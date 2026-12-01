/* Cava/DCE — afastamentos exatos junto do começo e da chegada da rampa (29/11/2026, print IMG_0315:
   "ainda offsets errados"; regra de 28/11: "tem que ter sempre a equivalência, o offset certinho,
   respeitando o ângulo de talude e os vértices; não pode inventar nada").
   O gerador inteiro é carregado do próprio arquivo do motor, sem tela. Só formas sintéticas
   (retângulo, octógono, contorno com ponta aguda), em coordenadas neutras. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const fonte=fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8');
const i0=fonte.indexOf('function dedup('),g0=fonte.indexOf('function geraDesign(',i0),f0=fonte.indexOf('\n}\n',g0);
assert(i0>0&&g0>i0&&f0>g0,'trecho do gerador');
/* funções de apoio que a versão de 01/12/2026 pôs antes do gerador */
const corpoDe=n=>{const i=fonte.indexOf('function '+n+'(');if(i<0||(i>=i0&&i<f0))return'';const f=fonte.indexOf('\n}\n',i);return fonte.slice(i,f+3);};
const ctx={window:{}};vm.createContext(ctx);
vm.runInContext('const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));const rad=g=>g*Math.PI/180;const fmt=(n,c=1)=>(isFinite(n)?n:0).toFixed(c);'
  +corpoDe('anelDeBancadaValido')+corpoDe('contornoSeCruza')+corpoDe('bancadaContida')+fonte.slice(i0,f0+3)+';this.api={geraDesign,anelComRampaInt,garanteDentro,offsetU,segInt};',ctx);
const G=ctx.api;

const hyp=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
const P=xy=>xy.map(q=>({x:q[0],y:q[1]}));
const RET=P([[0,0],[520,0],[520,360],[0,360]]);
const OCT=P([[0,0],[260,-40],[420,60],[470,260],[380,430],[180,480],[20,400],[-70,220]]);
const AGUDO=P([[0,0],[600,40],[640,120],[330,300],[40,330]]);
const PRM={H:50,banco:10,face:34,berma:8,rampaOn:true,rampaL:12,rampaG:13,raioMin:0,dir:1};
const W=12,DH=10/Math.tan(34*Math.PI/180);                       // 14,83 m de talude por banco
const gera=(base,R,extra)=>G.geraDesign(base,Object.assign({},PRM,extra||{}),'pilha',R,{},null,[],true,null);
const noArco=(base,s)=>{let i=0,c=0;for(;;i++){const l=hyp(base[i%base.length],base[(i+1)%base.length]);if(c+l>s){const a=base[i%base.length],b=base[(i+1)%base.length],f=(s-c)/l;return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f};}c+=l;}};
const temPonto=(L,x,y,tol=0.06)=>L.some(q=>Math.abs(q.x-x)<tol&&Math.abs(q.y-y)<tol);
const txt=L=>JSON.stringify(L.map(q=>[+q.x.toFixed(2),+q.y.toFixed(2)]));

/* O MEDIDOR. Cada aresta (>= 0,5 m) de cada linha de dentro tem de ser: paralela a um lado da linha
   desenhada, no afastamento do banco (talude e bermas somados) mais um número inteiro de larguras de
   rampa; ou um degrau reto (até 3 larguras) entre duas dessas paralelas. O resto é contado: `fora`
   (não é paralela nem degrau) e `corda` (liga duas paralelas, mas comprida demais para ser degrau). */
function mede(d,p){
  const an=d.aneis,n=an.length,tanF=Math.tan(p.face*Math.PI/180),E=an[n-1].P,rec=new Array(n).fill(0);
  for(let i=n-2;i>=0;i--){const dz=Math.abs(an[i].z-an[i+1].z);rec[i]=rec[i+1]+(dz>1e-9?dz/tanF:p.berma);}
  const lados=[];for(let j=0;j<E.length;j++){const a=E[j],b=E[(j+1)%E.length],l=hyp(a,b);if(l>1e-6)lados.push({a,ux:(b.x-a.x)/l,uy:(b.y-a.y)/l});}
  const perto=(q,i,ux,uy)=>{let m=null;for(const s of lados){if(ux!=null&&Math.abs(ux*s.ux+uy*s.uy)<0.99999)continue;
    const ex=(q.x-s.a.x)*(-s.uy)+(q.y-s.a.y)*s.ux-rec[i],k=Math.round(ex/p.rampaL);if(k<0||k>4)continue;const des=Math.abs(ex-k*p.rampaL);if(!m||des<m.des)m={des,k,s};}return m;};
  const out={fora:0,corda:0,pior:''};
  for(let i=0;i<n-1;i++){const L=an[i].P;for(let j=0;j<L.length;j++){const a=L[j],b=L[(j+1)%L.length],l=hyp(a,b);if(l<0.5)continue;
    const ux=(b.x-a.x)/l,uy=(b.y-a.y)/l,mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2},par=perto(mid,i,ux,uy)||perto(mid,i,-ux,-uy);
    if(par&&par.des<=0.05)continue;
    // 0,3 m é a folga com que a guarda afasta duas linhas que se tocam num degrau (o pé e a crista da
    // mesma cota, na chegada da rampa): uma ponta do lado pode andar isso, e o lado inclina alguns centímetros
    const pa=perto(a,i,null,null),pb=perto(b,i,null,null),pontas=pa&&pb&&pa.des<=0.35&&pb.des<=0.35;
    if(pontas&&pa.s===pb.s&&pa.k===pb.k)continue;                 // as duas pontas na mesma paralela
    if(pontas&&l<=3*p.rampaL)continue;
    if(pontas)out.corda+=l;else out.fora+=l;
    out.pior=`linha ${i} (${an[i].tp} ${an[i].z}): ${l.toFixed(1)} m de (${a.x.toFixed(1)},${a.y.toFixed(1)}) a (${b.x.toFixed(1)},${b.y.toFixed(1)})`;}}
  return out;
}
const limpo=(d,rot,p=PRM)=>{const m=mede(d,p);assert(m.fora<0.01&&m.corda<0.01,`${rot}: ${m.fora.toFixed(1)} m fora do afastamento e ${m.corda.toFixed(1)} m de corda — ${m.pior}`);};

test('o motor não refaz mais as linhas pela projeção da entrada, e a abertura oblíqua só fica onde a estrada passa',()=>{
  assert(/const ENTRADA_FISICA=false;/.test(fonte),'projeção física da entrada desligada');
  assert(/const ABERTURA_RETA=0\.002;/.test(fonte));
  assert(/const reta = !\(voltas>0\) && !\(\(LtCheio\+Rfis\) > perB-1e-6\);/.test(fonte),'abertura de 4 larguras só com volta fechada ou janela que dá a volta');
  const d=gera(RET,{x:260,y:0});
  assert.equal(d.aneis.length,10);
  assert(!d.avisos.some(a=>a.startsWith('Projeção da entrada')),'sem aviso de projeção da entrada: '+JSON.stringify(d.avisos));
  assert.equal(d.entradaProjecao,null);assert.equal(d.baseDerivadaEntrada,null);
  assert(d.corredores.some(c=>c.entradaExterna),'a pista de acesso para fora do limite continua sendo desenhada');
});

test('R no meio de um lado: todas as linhas paralelas, e o degrau do começo recua o mesmo que cada linha recuou',()=>{
  const d=gera(RET,{x:260,y:0});limpo(d,'retângulo, R no meio');
  // linha 8 = crista 10, 7 = pé 10, 6 = crista 20: degrau em x = 260 - afastamento, de y = afastamento a afastamento + 12
  for(const [i,rec] of [[8,DH],[7,DH+8],[6,2*DH+8],[5,2*DH+16]]){
    const L=d.aneis[i].P,x=260-rec;
    assert(temPonto(L,x,rec)&&temPonto(L,x,rec+W),`linha ${i}: degrau em x=${x.toFixed(2)} (afastamento ${rec.toFixed(2)}) — ${txt(L)}`);
    assert(!L.some(q=>Math.abs(q.x-260)<0.06),`linha ${i}: nenhum degrau no alinhamento do R`);
  }
  // antes do degrau a linha está no afastamento do banco; depois dele, uma largura de rampa para dentro
  const c10=d.aneis[8].P;
  assert(temPonto(c10,DH,DH)&&temPonto(c10,520-DH,DH),'crista 10: cantos do contorno no afastamento do talude');
  // a berma (8 m) continua inteira em volta do começo da rampa: pé e crista da mesma cota não se encostam ali
  const pe=d.aneis[7].P;let menor=1e9;
  for(const q of pe){if(q.x<150||q.x>262||q.y>60)continue;for(let j=0;j<c10.length;j++){const a=c10[j],b=c10[(j+1)%c10.length],l2=(b.x-a.x)**2+(b.y-a.y)**2,
    t=l2?Math.max(0,Math.min(1,((q.x-a.x)*(b.x-a.x)+(q.y-a.y)*(b.y-a.y))/l2)):0;menor=Math.min(menor,Math.hypot(a.x+t*(b.x-a.x)-q.x,a.y+t*(b.y-a.y)-q.y));}}
  assert(menor>7.95,`berma junto do começo da rampa: ${menor.toFixed(2)} m (era 0: o pé encostava na crista ao longo do degrau)`);
});

test('R num canto, e logo depois dele: o canto da linha é o encontro das duas paralelas, sem diagonal nem bico',()=>{
  for(const R of [{x:0,y:0},{x:5,y:0},{x:12,y:0}]){
    const d=gera(RET,R);limpo(d,'R em '+JSON.stringify(R));
    const c10=d.aneis[8].P;
    assert(temPonto(c10,DH,DH+W),`crista 10 passa pelo encontro do lado sem rampa com a paralela recuada — ${txt(c10)}`);
    assert(!temPonto(c10,DH+W,DH+W)||!temPonto(c10,DH,DH),'sem a diagonal do canto ao canto recuado');
    for(let j=0;j<c10.length;j++){const a=c10[j],b=c10[(j+1)%c10.length],l=hyp(a,b);if(l<0.5)continue;
      const ort=Math.abs(b.x-a.x)<0.02||Math.abs(b.y-a.y)<0.02;assert(ort||l<=3*W,`aresta inclinada de ${l.toFixed(1)} m na crista 10`);}
  }
});

test('R em todas as posições de um retângulo e de um octógono: nenhuma aresta fora do afastamento',()=>{
  for(const [nome,base,per] of [['retângulo',RET,1760],['octógono',OCT,1600]])
    for(let s=0;s<per;s+=40){const d=gera(base,noArco(base,s));assert.equal(d.aneis.length,10,`${nome} s=${s}`);limpo(d,`${nome}, R a ${s} m`);}
});

test('chegada da rampa a menos de uma largura de um canto: o lado recuado segue até o degrau, sem corda',()=>{
  // lado de cima do retângulo, andando para o canto: o 1º trecho (77 m) chega a ~23 m do canto do limite
  const d=gera(RET,{x:100,y:360});limpo(d,'chegada junto do canto');
  const pe=d.aneis[7].P;
  for(let j=0;j<pe.length;j++){const l=hyp(pe[j],pe[(j+1)%pe.length]);const a=pe[j],b=pe[(j+1)%pe.length];
    assert(Math.abs(b.x-a.x)<0.4||Math.abs(b.y-a.y)<0.4||l<=3*W,`pé 10: aresta atravessada de ${l.toFixed(1)} m — ${txt(pe)}`);}
  // sem reta de chegada dada, o degrau do próprio anel é perpendicular ao lado (era uma corda até o começo da rampa)
  const Sk=P([[DH,DH],[520-DH,DH],[520-DH,360-DH],[DH,360-DH]]).map((q,i)=>({x:q.x,y:q.y,si:i}));
  const r=G.anelComRampaInt(Sk,W,{x:75.93,y:DH},{x:0,y:0},0,1,null,48/1640).P;
  assert(temPonto(r,DH,DH+W)&&temPonto(r,75.93,DH+W)&&temPonto(r,75.93,DH),'degraus retos no começo (canto) e na chegada: '+txt(r));
  assert.equal(r.length,6);
});

test('contorno com ponta aguda: a guarda não apaga a ponta, e as linhas continuam paralelas',()=>{
  const d=gera(AGUDO,noArco(AGUDO,1380));
  assert.equal(d.aneis.length,10);limpo(d,'ponta aguda');
  // a ponta (o vértice mais à direita) existe em todas as linhas, cada vez mais para dentro
  let xAnt=1e9;for(let i=d.aneis.length-1;i>=0;i--){const x=Math.max(...d.aneis[i].P.map(q=>q.x));assert(x<xAnt-5&&x>250,`linha ${i}: ponta em x=${x.toFixed(1)}`);xAnt=x;}
  // a guarda sozinha: um ponto encostado na linha de fora é afastado, o canto agudo do outro lado fica
  const S=P([[0,0],[400,40],[0,80]]).map((q,i)=>({x:q.x,y:q.y,si:i})),In=G.offsetU(S,-8);
  const ponta=In.reduce((m,q)=>q.x>m.x?q:m,In[0]);
  const Q=[];for(let j=0;j<In.length;j++){const a=In[j],b=In[(j+1)%In.length];Q.push(a);for(const f of [0.25,0.5,0.75])Q.push({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f});}
  const k=Q.findIndex(q=>Math.abs(q.x-8)<1e-6&&q.y>20&&q.y<60);assert(k>=0&&Q.length>8);Q[k]={x:0,y:Q[k].y};      // encosta no lado esquerdo de S
  const O=G.garanteDentro(S,Q,0.3);
  assert(O.some(q=>Math.hypot(q.x-ponta.x,q.y-ponta.y)<1e-6),'a ponta aguda continua na linha: '+txt(O));
  assert(O.every(q=>q.x>=0.29),'e o ponto encostado foi afastado');
});

test('desenho fundo, com a rampa fechando a volta: as linhas não se cruzam',()=>{
  const p=Object.assign({},PRM,{H:200});
  for(const s of [0,360,720,1080,1560]){
    const d=G.geraDesign(OCT,p,'pilha',noArco(OCT,s),{},null,[],true,null);
    assert(d.aneis.length>=19,`octógono fundo, R a ${s} m: ${d.aneis.length} linhas`);
    for(let k=0;k<d.aneis.length-1;k++){const A=d.aneis[k].P,B=d.aneis[k+1].P;
      for(let i=0;i<A.length;i++)for(let j=0;j<B.length;j++)
        assert(!G.segInt(A[i],A[(i+1)%A.length],B[j],B[(j+1)%B.length]),`R a ${s} m: linha ${k} cruza a ${k+1}`);}
  }
});

test('cava e sentido contrário da rampa: as mesmas regras',()=>{
  for(const dir of [1,-1]){
    const p=Object.assign({},PRM,{dir});
    for(const s of [80,300,700,1300]){
      const d=G.geraDesign(RET,p,'cava',noArco(RET,s),{},null,[],true,null);
      const m=mede(d,p);assert(m.fora<0.01&&m.corda<0.01,`cava, sentido ${dir}, R a ${s} m: ${m.pior}`);
    }
  }
});

test('linha congelada de projeto já gravado: o desenho antigo é refeito uma vez e o estado da rampa ganha o degrau novo',()=>{
  const corpo=n=>{const i=fonte.indexOf('function '+n+'('),f=fonte.indexOf('\n}\n',i);assert(i>0&&f>i,n);return fonte.slice(i,f+3);};
  const c={};vm.createContext(c);
  vm.runInContext('function soltaPinos(t){ t.P=null; t.projecaoEntrada=null; }\n'+corpo('soltaDesenhoAntigo')+';this.solta=soltaDesenhoAntigo;',c);
  const deOntem={g:3,S:[{x:0,y:0,si:0}],P:[{x:0,y:0}],reto:1};
  assert.equal(c.solta(deOntem),true,'gravado com a abertura oblíqua (marca 1): refeito');assert.equal(deOntem.P,null);
  const novo={g:3,S:[],P:[{x:0,y:0}],reto:2};
  assert.equal(c.solta(novo),false);assert.equal(novo.P.length,1,'gravado no esquema novo fica como está');
  assert(/if\(t\.est && !t\.est\.esc && a\.est\) t\.est=JSON\.parse\(JSON\.stringify\(a\.est\)\);\s*\n\s*t\.reto=2;/.test(corpo('repinaJuntas')),'repinaJuntas regrava o estado e a marca');
  assert(/P:a\.P\.map\(q=>\(\{\.\.\.q\}\)\), reto:2,/.test(corpo('fixaAnel')));
  // o estado antigo (sem `esc`) não devolve a âncora do degrau; o novo devolve a âncora, o ponto de saída e o sentido
  const gd=fonte.slice(g0,f0);
  assert(/if\(tAqui\.est\.esc\)\{\s*\n\s*ancBoca=\{x:tAqui\.est\.ancBoca\.x/.test(gd)&&/if\(tSeed\.est\.esc\)\{\s*\n\s*ancBoca=\{x:tSeed\.est\.ancBoca\.x/.test(gd));
  assert(/esc:1, bocaR:/.test(gd));
});
