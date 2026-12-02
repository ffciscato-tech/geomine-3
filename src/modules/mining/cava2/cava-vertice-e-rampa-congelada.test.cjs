/* Aba Cava — mover vértices com um lado congelado e, depois, mudar a rampa de lugar (gravações de
   02/12/2026, 12h03 e 12h05: "veja o que acontece quando eu estou movendo os vértices" — o vértice
   voltava para a linha ao soltar — e "depois que eu movimentei os vértices… quando eu fui mudar a
   rampa de local, ela não reconhecia mais"). O comportamento completo é conferido no aplicativo
   (roteiros de navegador: arrasto a partir do "+" num gesto só, com e sem rampa, início da rampa
   mudado com linha congelada, sentido trocado, rampa com volta completa, dois trechos); aqui ficam
   as regras que não podem se perder e o comportamento do gerador, carregado do próprio motor. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const fonte=fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8');
const corpo=n=>{const i=fonte.indexOf('function '+n+'('),f=fonte.indexOf('\n}\n',i);assert(i>0&&f>i,n);return fonte.slice(i,f+3);};

const i0=fonte.indexOf('function dedup('),g0=fonte.indexOf('function geraDesign(',i0),f0=fonte.indexOf('\n}\n',g0);
assert(i0>0&&g0>i0&&f0>g0,'trecho do gerador');
function ambiente(){
  const ctx={window:{}};vm.createContext(ctx);
  vm.runInContext(`
    const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), rad=g=>g*Math.PI/180, fmt=(n,c=1)=>(isFinite(n)?n:0).toFixed(c);
    ${fonte.slice(i0,f0+3)}
    const objs={}, tipoDe=k=>k.indexOf("pilha")===0?"pilha":"cava", parametros=()=>({}), $=()=>null;
    let blocoAtivo="pilha";
    const travasFixas=k=>{ const o=objs[k]; return (o && o.bermas && Array.isArray(o.bermas._travas)) ? o.bermas._travas : []; };
    const travaDe=k=>{ const f=travasFixas(k); return f.length ? f : null; };
    const soltaPinos=t=>{ t.P=null; t.projecaoEntrada=null; };
    const anelDaGeracao=(d,g)=>(d && d.aneis && d.aneis[d.aneis.length-1-g]) || null;
    ${['anelDeBancadaValido','bancadaContida','parametrosDe','contornoSeCruza','rotulaJunta','fixaAnel','repinaJuntas','trechoTemRampa','soltaRampaDasCongeladas','prendeRampaNasCongeladas','notaDaRampaRelancada'].map(corpo).join('\n')}
    // o miolo do regen para um trecho só: gera, e as juntas sem desenho gravado ganham o desenho novo
    function regen(){
      for(const k of Object.keys(objs)){
        const o=objs[k]; o.erro=null;
        try{ o.design=geraDesign(o.base, parametrosDe(k), tipoDe(k), o.anc||null, o.bermas||{}, travaDe(k), o.retornos||[], true, null); repinaJuntas(k); }
        catch(e){ o.design=null; o.erro=String(e && e.message || e); }
      }
    }
    // o que a ferramenta "Marcar início da rampa" faz num trecho com rampa
    function mudaInicio(k, p){ objs[k].anc={x:p[0],y:p[1]}; const reg=soltaRampaDasCongeladas(k); regen(); prendeRampaNasCongeladas(k, reg); }
    this.api={objs, regen, mudaInicio, fixaAnel, travasFixas, soltaPinos, soltaRampaDasCongeladas, prendeRampaNasCongeladas, notaDaRampaRelancada, anelDaGeracao, distAoAnel, areaAssinada,
      novo:(k,base,prm,anc)=>{ for(const q of Object.keys(objs)) delete objs[q]; objs[k]={base:base.map(p=>({x:p[0],y:p[1]})), anc:anc?{x:anc[0],y:anc[1]}:null, bermas:{}, prm:Object.assign({},prm), retornos:[]}; regen(); }};
  `,ctx);
  return ctx.api;
}
const PRM={H:60,banco:10,face:34,berma:8,rampaOn:true,rampaL:12,rampaG:10,raioMin:0,dir:1};
const OCT=[[0,0],[260,-40],[420,60],[470,260],[380,430],[180,480],[20,400],[-70,220]];
const xy=L=>L.map(q=>[+q.x.toFixed(2),+q.y.toFixed(2)]);
const aneisXY=d=>d.aneis.map(a=>xy(a.P));
// maior vão entre o fim de um trecho da rampa e o começo do seguinte: numa rampa inteira é da ordem da berma
const maiorVao=d=>{let m=0;const C=d.corredores;for(let i=1;i<C.length;i++){const a=C[i-1].centro[C[i-1].centro.length-1],b=C[i].centro[0];m=Math.max(m,Math.hypot(b.x-a.x,b.y-a.y));}return m;};
const piorEntre=(A,B)=>{assert.equal(A.length,B.length,'mesmas linhas');let m=0;for(let i=0;i<A.length;i++){assert.equal(A[i].length,B[i].length,'mesmos pontos na linha '+i);for(let j=0;j<A[i].length;j++)m=Math.max(m,Math.hypot(A[i][j][0]-B[i][j][0],A[i][j][1]-B[i][j][1]));}return m;};
// a borda de dentro da berma da cota z (é nela que a tela congela)
const peDaCota=(G,z)=>{const an=G.objs.pilha.design.aneis,i=an.findIndex((a,j)=>a.tp==='pe'&&Math.abs(a.z-z)<1e-6&&j<an.length-1);assert(i>0,'pé da cota '+z);return i;};
/* o vértice do contorno mais longe da pista da rampa naquela cota, levado `d` m para dentro (a berma alarga ali) */
function alargaBerma(G,t,d){
  const o=G.objs.pilha,a=G.anelDaGeracao(o.design,t.g),pistas=o.design.corredores.filter(c=>Math.abs(c.zFim-a.z)<1e-5||Math.abs(c.zIni-a.z)<1e-5);
  const c={x:0,y:0};for(const q of t.S){c.x+=q.x/t.S.length;c.y+=q.y/t.S.length;}
  let j=0,melhor=-1;
  t.S.forEach((q,i)=>{let m=1e9;for(const p of pistas)if(p.poly&&p.poly.length)m=Math.min(m,G.distAoAnel(p.poly,q));if(m>melhor){melhor=m;j=i;}});
  const q=t.S[j],l=Math.hypot(c.x-q.x,c.y-q.y),novo={x:q.x+(c.x-q.x)/l*d,y:q.y+(c.y-q.y)/l*d};
  t.S[j]=Object.assign({},q,novo);t.Sin[j]=Object.assign({},t.Sin[j],novo);
  return {j,novo,longeDaPista:melhor};
}

/* ---- 1) o vértice não volta mais para a linha ---- */
test('onde o contorno de uma junta (❄) foi editado, o acerto de afastamento exato não leva a linha de volta à paralela',()=>{
  const c=corpo('ajustaAfastamentosDasBancadas');
  /* quem é poupado por inteiro continua igual: a junta com o desenho gravado */
  assert.match(c,/travas\.some\(t=>t\?\.g===g && t\.P && \(!t\.solta \|\| !livre\)\)/);
  /* a junta de desenho solto entra no acerto, com o veto: só nos pontos em que o contorno dela ainda é o nominal */
  assert.match(c,/if\(contornos && h<1e-7 && a\.SkNominal && a\.Sk && a\.Sk\.length>=4\)\{\s+const S=a\.Sk, cS=cumulativo\(S\), N=a\.SkNominal;\s+editado=q=>distAoAnel\(N, pontoNoArco\(S, cS, arcoMaisProximo\(S, cS, q\)\.s\)\)>0\.05;/);
  /* só a geração normal do desenho pede isso; a edição livre e o acompanhamento em conjunto chamam o acerto como sempre */
  assert.match(fonte,/\n  ajustaAfastamentosDasBancadas\(aneis,corredores,p,bermas,travas,false,null,\[\],false,true\);/);
  assert.equal((fonte.match(/ajustaAfastamentosDasBancadas\(/g)||[]).length,4,'a função e três chamadas');
  assert.match(fonte,/x\.bermas\._travas\|\|\[\],true,gPar=>mov\(gPar\) && !\(a===k && gPar===g\),continuacoes,true\)\)/);
  assert.match(fonte,/ajustaAfastamentosDasBancadas\(aneis,d\.corredores,p,bermas,fixas,!livre\.parametrico\)\)/);
  assert.match(c,/arcosParalelosDaBancada\(anterior\.P,a\.P,dist,locais,limiteInterno,livre,larguraEditada,editado\)/);
  assert.match(corpo('arcosParalelosDaBancada'),/&& !\(editado && dif\.some\(editado\)\);/);
  /* o gerador põe o esqueleto nominal só nas juntas de contorno próprio */
  assert.match(fonte,/const SkNominal=\(tAqui && tAqui\.S && tAqui\.S\.length>=4 && !tAqui\.alvo\) \? offsetBermaVar\(SkP, p\.berma, edB\) : null;/);
  assert.match(fonte,/\.\.\.\(SkNominal && SkNominal\.length>=4 \? \{SkNominal\} : \{\}\),/);
});

test('junta sem edição nenhuma não muda o desenho: continua acertada como as outras linhas',()=>{
  /* o caso que separa as duas regras: L com a rampa saindo do canto reentrante. Tirar a junta inteira do acerto
     (em vez de só onde o contorno foi editado) deixava a linha 8 a 12 m fora do desenho livre só por congelar. */
  const L=[[0,0],[500,0],[500,220],[260,220],[260,480],[0,480]];
  for(const dir of [1,-1]){
    const P=Object.assign({},PRM,{dir}),F=ambiente();F.novo('pilha',L,P,L[3]);
    const livre=aneisXY(F.objs.pilha.design),an=F.objs.pilha.design.aneis;
    let conferidas=0;
    for(let i=2;i<an.length-1;i++){
      if(an[i].tp!=='pe')continue;
      const G=ambiente();G.novo('pilha',L,P,L[3]);
      const t=G.fixaAnel('pilha',i,true);assert(t&&t.P===null);
      G.regen();
      const A=aneisXY(G.objs.pilha.design);
      assert.equal(A.length,livre.length);
      let pior=0;
      for(let k=0;k<A.length;k++){const Lk=livre[k].map(q=>({x:q[0],y:q[1]})),Ak=A[k].map(q=>({x:q[0],y:q[1]}));
        for(const q of Ak)pior=Math.max(pior,G.distAoAnel(Lk,q));for(const q of Lk)pior=Math.max(pior,G.distAoAnel(Ak,q));}
      assert(pior<0.05,'sentido '+dir+', linha '+i+' congelada sem edição: '+pior.toFixed(2)+' m fora do desenho livre');
      conferidas++;
    }
    assert(conferidas>=3,'conferidas '+conferidas+' linhas');
  }
});

test('com rampa: a linha da junta responde ao contorno dela mesmo com o desenho solto (longe da rampa)',()=>{
  const G=ambiente();G.novo('pilha',OCT,PRM,OCT[6]);
  const t=G.fixaAnel('pilha',peDaCota(G,20),true);                    // junta do lado livre: o desenho é refeito do contorno
  assert.equal(t.P,null);
  const antes=xy(G.anelDaGeracao(G.objs.pilha.design,t.g).P);
  const m=alargaBerma(G,t,12);
  assert(m.longeDaPista>30,'o vértice escolhido está longe da pista ('+m.longeDaPista.toFixed(0)+' m)');
  G.soltaPinos(t);G.regen();
  const a=G.anelDaGeracao(G.objs.pilha.design,t.g),d=G.distAoAnel(a.P,m.novo);
  assert(d<0.3,'a linha passa pelo vértice puxado 12 m para dentro (distância '+d.toFixed(2)+' m) — antes voltava à paralela exata da vizinha');
  assert(G.distAoAnel(antes.map(q=>({x:q[0],y:q[1]})),m.novo)>8,'e ali a linha de antes passava longe');
  /* as linhas de dentro acompanham: nascem do contorno da junta */
  const dentro=G.anelDaGeracao(G.objs.pilha.design,t.g+1);
  assert(dentro&&G.distAoAnel(dentro.P,m.novo)>5,'a linha seguinte continua por dentro, com o talude dela');
});

test('sem rampa também: a linha da junta é o contorno dela, não a paralela nominal da linha de fora',()=>{
  const i=fonte.indexOf('if(rt.ent) ancBoca=rt.ent;\n      }else{'),t0=fonte.slice(i,i+1100);
  assert(i>0);
  assert.match(t0,/C2=\(tAqui && tAqui\.S && tAqui\.S\.length>=4 && !tAqui\.alvo\) \? SkC2\.map\(q=>\(\{x:q\.x, y:q\.y, si:q\.si\}\)\) : offsetU\(Pb, -p\.berma\);/);
  const G=ambiente();G.novo('pilha',OCT,Object.assign({},PRM,{rampaOn:false}),null);
  assert.equal(G.objs.pilha.design.corredores.length,0);
  const t=G.fixaAnel('pilha',peDaCota(G,20),true),m=alargaBerma(G,t,12);
  G.soltaPinos(t);G.regen();
  const a=G.anelDaGeracao(G.objs.pilha.design,t.g),d=G.distAoAnel(a.P,m.novo);
  assert(d<0.3,'a linha passa pelo vértice puxado (distância '+d.toFixed(2)+' m)');
  /* junta sem edição nenhuma: o desenho é o mesmo de antes de congelar */
  const G2=ambiente();G2.novo('pilha',OCT,Object.assign({},PRM,{rampaOn:false}),null);
  const livre=aneisXY(G2.objs.pilha.design);
  G2.fixaAnel('pilha',peDaCota(G2,20),true);G2.regen();
  assert(piorEntre(aneisXY(G2.objs.pilha.design),livre)<0.01,'congelar sem mexer não muda nenhuma linha');
});

/* ---- 2) o gesto: o "+" já arrasta, o "+" de segmento curto é do "+", e o motivo aparece sobre o desenho ---- */
test('o "+" da linha que anda já começa o arrasto do vértice criado, com um Desfazer só',()=>{
  assert.match(corpo('editaPorSementes'),/return \{ok:true, rot:novo\};/,'a inserção devolve o rótulo do vértice criado');
  const i=fonte.indexOf('const r=editaPorSementes(sel.alvo, iM, ladoM, {tipo:"insere", em:melP.m});'),j=fonte.indexOf('if(melP){ marcaHistorico(); insereEmTodas(sel.alvo, melP.m); regen(); return; }',i),t=fonte.slice(i,j);
  assert(i>0&&j>i);
  assert.match(t,/let vi=\(r\.rot!=null\) \? anel2\.P\.findIndex\(p2=>p2\.si===r\.rot && vale\.has\(p2\)\) : -1/,'acha o vértice novo pelo rótulo');
  assert.match(t,/editando=\{tipo:"anel", alvo:sel\.alvo, idx:iEd2, vi, jaMarcado:true, inseriu:true, sx0:e\.offsetX, sy0:e\.offsetY,/,'o arrasto não marca outro desfazer');
  /* toque parado no "+" só cria o vértice: o tremor do dedo ou do mouse não o desloca */
  assert.match(fonte,/if\(editando\.inseriu && !editando\.saiu\)\{\s+if\(Math\.hypot\(e\.offsetX-editando\.sx0, e\.offsetY-editando\.sy0\)<\(foiToque\(e\) \? 8 : 5\)\) return;\s+editando\.saiu=true;\s+\}/);
  assert.match(t,/if\(plano2\)\{ editando\.lado=lado2; editando\.c0=\{x:q\.x, y:q\.y\}; \}/);
  assert.match(t,/cv\.setPointerCapture\(e\.pointerId\)/);
  assert.match(t,/if\(!r\.ok\) mostraNota\(ultimaEdicao, true, 8000\);/,'a inserção recusada diz por quê sobre o desenho');
});

test('num segmento curto o toque em cima do "+" é do "+", não do vértice vizinho',()=>{
  const i=fonte.indexOf('const distAoMais=A2=>{'),t=fonte.slice(i,i+1900);
  assert(i>0);
  assert.match(t,/if\(Math\.hypot\(bx-ax,by-ay\)<26\) continue;\s+const d=Math\.hypot\(e\.offsetX-\(ax\+bx\)\/2, e\.offsetY-\(ay\+by\)\/2\); if\(d<9 && \(m===null \|\| d<m\)\) m=d; \}/);
  assert.match(t,/const maisNoMeio=A2=>distAoMais\(A2\)!==null;/);
  assert.match(t,/if\(vi>=0 && plano\)\{ const dM=distAoMais\(anelEd\); if\(dM!==null && dM<vd\) vi=-1; \}/,'ganha quem está mais perto do toque');
});

test('arrasto recusado ou parcial: o motivo aparece sobre o desenho, e o vértice criado no gesto fica',()=>{
  const i=fonte.indexOf('const r=arrastaPorPassos(editando.alvo, editando.idx, lado, de.si, {x:de.x,y:de.y}, {x:para.x,y:para.y});'),t=fonte.slice(i,i+1900);
  assert(i>0);
  assert.match(t,/if\(!r\.ok\)\{\s+if\(!editando\.inseriu\)\{ histUndo\.pop\(\); atualizaBotoesHist\(\); \}/,'o desfazer da criação do vértice não é jogado fora');
  assert.match(t,/<b>arrasto recusado<\/b> — \$\{r\.motivo\|\|"a linha não comporta esse movimento"\}\. Puxe menos, ou em outra direção\.`\+\(editando\.inseriu \? ` O vértice novo ficou na linha\.` : ``\);\s+mostraNota\(ultimaEdicao, true, 8000\);/);
  assert.match(t,/<b>foi até onde cabia<\/b>[^\n]*\(o Desfazer volta\)`;\s+mostraNota\(ultimaEdicao, true, 8000\);/);
  /* os outros avisos que só iam para a barra de baixo (atrás do painel, no iPad) */
  assert.match(fonte,/ultimaEdicao=`<b>não apaguei<\/b> — \$\{r\.erro\}\.`; mostraNota\(ultimaEdicao, true, 8000\); \}/);
  assert.match(fonte,/ultimaEdicao="<b>arrasto desfeito<\/b> — a linha passaria por cima de uma linha fixada ❄[^\n]*\n\s+mostraNota\(ultimaEdicao, true, 9000\);/);
  assert.match(fonte,/as linhas <b>descongeladas não acompanharam<\/b> este movimento[^\n]*\n\s+mostraNota\(ultimaEdicao, true, 9000\);/);
});

/* ---- 3) a rampa muda de lugar também por dentro das linhas congeladas ---- */
test('Marcar início da rampa e o sentido no painel soltam e prendem de novo o estado da rampa das congeladas',()=>{
  const i=fonte.indexOf('}else if(ferramenta==="rampa"){'),j=fonte.indexOf('}else if(ferramenta==="retorno"){',i),t=fonte.slice(i,j);
  assert(i>0&&j>i);
  assert.match(t,/const regR=soltaRampaDasCongeladas\(kR\);\s+try\{ regen\(\); prendeRampaNasCongeladas\(kR, regR\); \}/);
  assert.match(t,/ultimaEdicao=notaDaRampaRelancada\("início da rampa mudado", nC\);\s+mostraNota\(ultimaEdicao, false, 9000\);/);
  assert.equal((t.match(/marcaHistorico\(\);/g)||[]).length,1,'um Desfazer só');
  /* a rampa que só muda de lugar não mexe no limite do trecho seguinte: isso é só do apagar/religar */
  assert.doesNotMatch(t,/preparaTrocaDaRampa\(\[kR\], true/);
  const p=fonte.indexOf('const viraRampa=!!(tipoCampo && /_rampa_dir$/.test(el.id)'),tp=fonte.slice(p,p+900);
  assert(p>0);
  assert.match(tp,/&& trechoTemRampa\(blocoAtivo\) && travasFixas\(blocoAtivo\)\.length\);\s+const regV=viraRampa \? soltaRampaDasCongeladas\(blocoAtivo\) : null;/);
  assert.match(tp,/prendeRampaNasCongeladas\(blocoAtivo, regV\);/);
  /* o contorno da congelada não é tocado por nenhuma das duas */
  const sp=corpo('soltaRampaDasCongeladas')+corpo('prendeRampaNasCongeladas');
  assert.doesNotMatch(sp,/\.S=|\.Sin=|offsetU\(/);
  const G=ambiente();
  assert.equal(G.notaDaRampaRelancada('início da rampa mudado',1),'<b>início da rampa mudado</b> — a rampa foi lançada de novo pelo trecho inteiro, também por dentro da linha congelada (❄). O contorno dela não mudou: só o recorte da rampa passou para o lugar novo. O <b>Desfazer</b> devolve.');
  assert.match(G.notaDaRampaRelancada('sentido da rampa trocado',3),/por dentro das 3 linhas congeladas \(❄\)\. O contorno delas não mudou/);
});

test('com o gerador: início novo com linha congelada — antes a rampa ficava partida em duas; agora sai inteira e a congelada não sai do lugar',()=>{
  /* como era: o estado da rampa fica preso na congelada e só o trecho de fora acompanha o início novo */
  const V=ambiente();V.novo('pilha',OCT,PRM,OCT[6]);
  assert(maiorVao(V.objs.pilha.design)<30,'rampa inteira no desenho novo: '+maiorVao(V.objs.pilha.design).toFixed(1)+' m');
  V.fixaAnel('pilha',peDaCota(V,20),false);
  V.objs.pilha.anc={x:OCT[2][0],y:OCT[2][1]};V.regen();
  const partida=maiorVao(V.objs.pilha.design);
  assert(partida>80,'sem soltar o estado preso, a rampa fica partida na congelada (vão de '+partida.toFixed(0)+' m)');

  const G=ambiente();G.novo('pilha',OCT,PRM,OCT[6]);
  const original=aneisXY(G.objs.pilha.design);
  const t=G.fixaAnel('pilha',peDaCota(G,20),false),S0=JSON.stringify(xy(t.S)),Sin0=JSON.stringify(xy(t.Sin));
  assert(t.P&&t.est,'a congelada guarda o desenho e o estado da rampa');
  const nAneis=G.objs.pilha.design.aneis.length;
  for(const v of [2,4,0]){
    G.mudaInicio('pilha',OCT[v]);
    const d=G.objs.pilha.design,vao=maiorVao(d);
    assert(!G.objs.pilha.erro&&d.aneis.length===nAneis,'início no vértice '+v+': desenho inteiro');
    assert(vao<30,'início no vértice '+v+': rampa inteira (maior vão '+vao.toFixed(1)+' m)');
    assert.equal(JSON.stringify(xy(t.S)),S0,'o contorno da congelada não muda');assert.equal(JSON.stringify(xy(t.Sin)),Sin0);
    const a=G.anelDaGeracao(d,t.g);
    assert.deepEqual(JSON.parse(JSON.stringify(t.est)),JSON.parse(JSON.stringify(a.est)),'o estado preso é o da rampa nova');
    assert(t.P&&t.P.length===a.P.length,'e o desenho da congelada volta a ficar gravado');
    /* a linha congelada é a mesma do desenho livre com a rampa no lugar novo (a junta não tem edição) */
    const L=ambiente();L.novo('pilha',OCT,PRM,OCT[v]);
    assert(piorEntre(aneisXY(d),aneisXY(L.objs.pilha.design))<0.05,'início no vértice '+v+': igual ao desenho feito do zero com a rampa ali');
    /* refazer não muda nada */
    const antes=aneisXY(d);G.regen();
    assert(piorEntre(aneisXY(G.objs.pilha.design),antes)<0.01,'refazer o desenho não muda nada');
  }
  G.mudaInicio('pilha',OCT[6]);
  assert(piorEntre(aneisXY(G.objs.pilha.design),original)<0.01,'de volta ao início de antes, o desenho volta ao que era');
});

test('com o gerador: a congelada com a berma alargada continua alargada depois da rampa nova, e as linhas de fora são as do desenho livre',()=>{
  const G=ambiente();G.novo('pilha',OCT,PRM,OCT[6]);
  const t=G.fixaAnel('pilha',peDaCota(G,20),true),m=alargaBerma(G,t,12);
  G.soltaPinos(t);G.regen();
  G.mudaInicio('pilha',OCT[2]);
  const d=G.objs.pilha.design,a=G.anelDaGeracao(d,t.g);
  assert(maiorVao(d)<30,'rampa inteira: '+maiorVao(d).toFixed(1)+' m');
  assert(G.distAoAnel(a.P,m.novo)<0.3||G.distAoAnel(a.P,m.novo)<PRM.rampaL+0.5,'a linha continua passando pelo vértice puxado (ou a uma largura de rampa dele, se a rampa nova corre ali)');
  const L=ambiente();L.novo('pilha',OCT,PRM,OCT[2]);
  const n=d.aneis.length,idx=n-1-t.g,A=aneisXY(d),B=aneisXY(L.objs.pilha.design);
  assert.equal(B.length,n);
  for(let i=idx+1;i<n;i++)assert(piorEntre([A[i]],[B[i]])<0.05,'linha de fora '+i+' igual à do desenho livre');
});

test('estado preso: quem não guardava continua sem guardar; se o desenho novo não sai, fica o estado de antes',()=>{
  const G=ambiente();G.novo('pilha',OCT,PRM,OCT[6]);
  const t=G.fixaAnel('pilha',peDaCota(G,20),false),est0=JSON.stringify(t.est);
  const o=G.objs.pilha;
  o.bermas._travas.push({g:99,S:null,Sin:null,P:[{x:0,y:0}],est:null});            // junta de projeto antigo, sem estado
  let reg=G.soltaRampaDasCongeladas('pilha');
  assert.equal(reg.length,2);assert.equal(t.est,null);assert.equal(t.P,null);assert.equal(o.bermas._travas[1].P,null,'todas têm o desenho solto para ser refeito');
  const guarda=o.design;o.design=null;o.erro='não coube';
  G.prendeRampaNasCongeladas('pilha',reg);
  assert.equal(JSON.stringify(t.est),est0,'o desenho não saiu: o estado de antes volta');assert.equal(o.bermas._travas[1].est,null);
  o.design=guarda;o.erro=null;reg=G.soltaRampaDasCongeladas('pilha');G.prendeRampaNasCongeladas('pilha',reg);
  assert.deepEqual(JSON.parse(JSON.stringify(t.est)),JSON.parse(JSON.stringify(G.anelDaGeracao(o.design,t.g).est)));
  assert.equal(o.bermas._travas[1].est,null,'e quem não guardava continua sem guardar');
  G.prendeRampaNasCongeladas('pilha',null);G.prendeRampaNasCongeladas('nada',reg);     // não quebra
});
