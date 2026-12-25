/* Aba Cava — RETORNO DA RAMPA (20/12/2026, prints IMG_1043, IMG_1044 e IMG_1046: "o algoritmo deve
   entender que o sentido da rampa muda a partir dali [e] todas as feições que virão na sequência
   deverão seguir o novo desenho com o retorno"; "tem que ser assim e poder fazer com raio menor que
   10 — até o momento com raio menor que 10 ele buga"; "quando eu coloquei um retorno a rampa deve
   mudar o sentido de horário para anti-horário e vice-versa"; o raio digitado "é interno").
   O gerador inteiro é carregado do próprio arquivo do motor, sem tela. Só formas sintéticas
   (retângulos), em coordenadas neutras. O que depende de toque e de tela (marcar tocando no lance,
   remover tocando no gancho, a nota com o motivo) é conferido no roteiro de navegador. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const fonte=fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8');
const i0=fonte.indexOf('function dedup('),g0=fonte.indexOf('function geraDesignCompleto(',i0),f0=fonte.indexOf('\n}\n',g0);
assert(i0>0&&g0>i0&&f0>g0,'trecho do gerador');
/* funções de apoio que ficam fora do trecho do gerador */
const inicioDe=n=>{const i=fonte.indexOf('\nfunction '+n+'(');assert(i>0,'função ausente: '+n);return i;};
const corpoDe=n=>{const i=inicioDe(n);if(i>=i0&&i<f0)return'';return fonte.slice(i,fonte.indexOf('\n}\n',i)+3);};
const linhaDe=n=>{const i=inicioDe(n);if(i>=i0&&i<f0)return'';return fonte.slice(i,fonte.indexOf('\n',i+1)+1);};
const ctx={window:{ClipperLib:require('../../../vendor/clipper.js')}};vm.createContext(ctx);
vm.runInContext('const cv={addEventListener(){},classList:{add(){},remove(){}},setPointerCapture(){}};'
  +'const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));const rad=g=>g*Math.PI/180;const fmt=(n,c=1)=>(isFinite(n)?n:0).toFixed(c);'
  +'const anelDaGeracao=(d,g)=>(d && d.aneis && d.aneis[d.aneis.length-1-g]) || null;'
  +linhaDe('travaExplicita')+linhaDe('distAoTracado')
  +['anelDeBancadaValido','contornoSeCruza','bancadaContida','deslocaCotaEdicaoLivre','atualizaMedidasDasBancadas','chaveEdicaoLivre','linhaDePartida','faltaNasFaces','abreFacesFechadas','rampaForaDaMedida','medidaDosLances','desvioEntreLinhas','linhasDeBancadaValidas'].map(corpoDe).join('')
  +fonte.slice(i0,f0+3)+';this.api={geraDesign,distAoAnel,dentroDe};',ctx,{filename:'motor-da-cava.js'});
const G=ctx.api;

const P=xy=>xy.map(q=>({x:q[0],y:q[1]}));
const RET=P([[0,0],[520,0],[520,360],[0,360]]), GRANDE=P([[0,0],[900,0],[900,500],[0,500]]);
/* o painel do print IMG_1046: 5 bancadas de 10 m, face 33°, berma 5 m, rampa de 10 m a 10 % */
const PRM={H:50,banco:10,face:33,berma:5,rampaOn:true,rampaL:10,rampaG:10,raioMin:5,dir:-1};
const meio=B=>({x:(B[0].x+B[1].x)/2,y:(B[0].y+B[1].y)/2});
/* modo 'principal' = a rampa do painel; 'rota' = uma partida R1 marcada na linha de fora */
function gera(B,prm,tipo,modo,marcas){
  const R=meio(B);
  if(modo==='principal') return G.geraDesign(B,prm,tipo,R,{},null,marcas,true,null);
  const rota={id:1,g:0,ponto:{...R},opcoes:{rampaL:prm.rampaL,rampaG:prm.rampaG,raioMin:prm.raioMin,dir:prm.dir},retornos:marcas};
  return G.geraDesign(B,prm,tipo,R,{_rampas:{principal:false,itens:[rota],proxima:2}},null,[],true,null);
}
const lances=d=>d.corredores.filter(c=>!c.gancho), ganchos=d=>d.corredores.filter(c=>c.gancho);
/* o toque do usuário: um ponto do eixo do lance k */
const toqueNo=(d,k)=>{const c=lances(d)[k],m=c.centro[Math.floor(c.centro.length*.6)];return {x:m.x,y:m.y};};
const grad=c=>100*Math.abs(c.zFim-c.zIni)/c.eixoL;
const semCantos=d=>(d.avisos||[]).filter(s=>!/^nos cantos a borda de dentro/.test(s) && !/curva fechada demais para a frota/.test(s));
/* cada linha é o afastamento da anterior: nunca por fora dela nem mais perto que o nominal (talude ou berma) */
function afastamentos(d,p){
  const an=d.aneis.slice().reverse(),tanF=Math.tan(p.face*Math.PI/180),ruins=[];
  for(let g=1;g<an.length;g++){
    const A=an[g].P,B=an[g-1].P,dz=Math.abs(an[g].z-an[g-1].z),nom=dz>1e-9?dz/tanF:p.berma;
    let min=Infinity,fora=0;
    for(let i=0;i<A.length;i++){const a=A[i],b=A[(i+1)%A.length],n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/2));
      for(let k=0;k<n;k++){const q={x:a.x+(b.x-a.x)*k/n,y:a.y+(b.y-a.y)*k/n},dd=G.distAoAnel(B,q);if(!G.dentroDe(B,q)&&dd>0.01)fora++;if(dd<min)min=dd;}}
    if(fora) ruins.push(`${an[g].tp}@${an[g].z}: ${fora} ponto(s) por fora da linha anterior`);
    if(min<nom-0.05) ruins.push(`${an[g].tp}@${an[g].z}: afastamento mínimo ${min.toFixed(2)} m (nominal ${nom.toFixed(2)} m)`);
  }
  return ruins;
}
const anelEm=(d,tp,z)=>d.aneis.find(a=>a.tp===tp && Math.abs(a.z-z)<1e-6);

test('um retorno: a rampa vira no fim do lance marcado e segue no sentido contrário (pilha e cava, horário e anti-horário, rampa principal e rota)',()=>{
  for(const tipo of ['pilha','cava']) for(const dir of [-1,1]) for(const modo of ['principal','rota']){
    const rot=`${tipo}, sentido ${dir}, ${modo}`, prm={...PRM,dir}, d0=gera(RET,prm,tipo,modo,[]);
    assert.equal(ganchos(d0).length,0,rot+': sem marca não há gancho');
    assert(lances(d0).every(c=>c.dir===dir),rot+': sem marca todos os lances seguem o sentido do painel');
    const marcado=lances(d0)[1], d=gera(RET,prm,tipo,modo,[toqueNo(d0,1)]), L=lances(d), g=ganchos(d);
    assert.equal(g.length,1,rot+': um gancho — '+(d.avisos||[]).join(' | '));
    // o gancho é plano e fica na cota em que o lance marcado termina
    assert.equal(g[0].zIni,g[0].zFim,rot+': gancho plano');
    assert(Math.abs(g[0].zFim-marcado.zFim)<1e-6,rot+`: gancho na cota ${marcado.zFim} (está em ${g[0].zFim})`);
    assert(Math.abs(g[0].raioInterno-5)<1e-6,rot+': raio interno = o do painel');
    // antes do gancho o sentido do painel; dali em diante, o contrário — até o topo (ou o fundo)
    const k=d.corredores.indexOf(g[0]);
    d.corredores.forEach((c,i)=>{ if(!c.gancho) assert.equal(c.dir, i<k?dir:-dir, rot+`: sentido do lance ${c.zIni}→${c.zFim}`); });
    assert(d.corredores.slice(k+1).length>=2,rot+': há lances depois do retorno');
    assert(Math.abs(Math.max(...L.map(c=>Math.abs(c.zFim)))-prm.H)<1e-6,rot+': a rampa chega ao fim do desenho');
    // a inclinação pedida vale em todos os lances (o 1º, da rampa do painel, começa fora da linha e não é medido aqui)
    L.slice(1).forEach(c=>assert(Math.abs(grad(c)-10)<0.15,rot+`: ${grad(c).toFixed(2)} % no lance ${c.zIni}→${c.zFim}`));
    // todas as feições seguintes acompanham: mesmas linhas, cada uma no afastamento exato da anterior
    assert.equal(d.aneis.length,d0.aneis.length,rot+': mesmo número de cristas e pés');
    // (na rampa do painel o fim de cada lance já encosta na linha de cima, com ou sem retorno: só conta o que for novo)
    const jaHavia=new Set(afastamentos(d0,prm));
    assert.deepEqual(afastamentos(d,prm).filter(s=>!jaHavia.has(s)),[],rot);
    // (a rampa do painel entra de fora do limite: de volta por cima do próprio começo ela passa reta, e a berma do retorno abre ali, com aviso)
    assert.equal(semCantos(d).filter(s=>modo!=='principal' || !s.startsWith('a berma do retorno fica mais larga')).join(' | '),'',rot+': sem aviso');
    // o patamar do retorno fica na berma daquela cota: a linha de dentro (pé, na pilha; crista, na cava) o contorna
    const z=g[0].zFim, deDentro=anelEm(d, tipo==='pilha'?'pe':'crista', z), deFora=anelEm(d, tipo==='pilha'?'crista':'pe', z);
    assert(deDentro&&deFora,rot+': linhas da cota do retorno');
    for(const q of g[0].poly){
      assert(!G.dentroDe(deDentro.P,q)||G.distAoAnel(deDentro.P,q)<0.06,rot+': o patamar não invade a bancada de cima');
      assert(G.dentroDe(deFora.P,q)||G.distAoAnel(deFora.P,q)<0.06,rot+': o patamar não sai pela face de baixo');
    }
  }
});

test('o raio do painel é o raio INTERNO da curva e vale abaixo de 10 m (10; 7,5; 5; 2,5; 1 e 0)',()=>{
  for(const raio of [10,7.5,5,2.5,1,0]){
    const prm={...PRM,raioMin:raio}, d0=gera(RET,prm,'pilha','rota',[]), d=gera(RET,prm,'pilha','rota',[toqueNo(d0,1)]), g=ganchos(d), rot='raio '+raio;
    assert.equal(g.length,1,rot+': o retorno sai — '+(d.avisos||[]).join(' | '));
    const Ri=g[0].raioInterno, aviso=(d.avisos||[]).find(s=>/retorno.*raio interno de/.test(s));
    if(raio>=5){ assert(Math.abs(Ri-raio)<1e-6,rot+': raio interno '+Ri); assert(!aviso,rot+': sem aviso de raio'); }
    else{
      // menor que a metade do espaço entre as duas pernas não existe: vale esse mínimo, e o aviso diz qual é
      assert(Ri>2.4&&Ri<2.8,rot+': raio interno mínimo, '+Ri.toFixed(2)+' m');
      assert(aviso,rot+': avisa o raio usado');
    }
    // a borda de dentro do gancho está a Ri do centro e a de fora a Ri + largura
    const c=g[0].centroCirc, dist=q=>Math.hypot(q.x-c.x,q.y-c.y), r=g[0].poly.map(dist);
    assert(Math.min(...r)>Ri-0.05,rot+`: nada mais perto do centro que o raio interno (${Math.min(...r).toFixed(2)} m)`);
    assert(Math.max(...r)<(Ri+prm.rampaL)*1.03+0.05,rot+`: borda de fora no raio interno mais a largura (${Math.max(...r).toFixed(2)} m)`);
    const k=d.corredores.indexOf(g[0]);
    d.corredores.forEach((x,i)=>{ if(!x.gancho) assert.equal(x.dir, i<k?-1:1, rot+`: sentido do lance ${x.zIni}→${x.zFim}`); });
    lances(d).forEach(x=>assert(Math.abs(grad(x)-10)<0.15,rot+`: ${grad(x).toFixed(2)} % no lance ${x.zIni}→${x.zFim}`));
    const jaHavia=new Set(afastamentos(d0,prm));
    assert.deepEqual(afastamentos(d,prm).filter(s=>!jaHavia.has(s)),[],rot);
  }
});

test('retornos em lances seguidos: zigue-zague, um gancho por lance marcado',()=>{
  for(const modo of ['principal','rota']){
    let d=gera(GRANDE,PRM,'pilha',modo,[]); const marcas=[];
    for(const k of [1,2,3]){ marcas.push(toqueNo(d,k)); d=gera(GRANDE,PRM,'pilha',modo,marcas); }
    assert.equal(ganchos(d).length,3,modo+': três ganchos — '+(d.avisos||[]).join(' | '));
    let esperado=PRM.dir;
    for(const c of d.corredores){ if(c.gancho){ esperado=-esperado; continue; } assert.equal(c.dir,esperado,modo+`: sentido do lance ${c.zIni}→${c.zFim}`); }
    assert.equal(ganchos(d).map(c=>+c.zFim.toFixed(6)).join(' '),'20 30 40',modo+': um retorno em cada cota');
    lances(d).slice(1).forEach(c=>assert(Math.abs(grad(c)-10)<0.15,modo+`: ${grad(c).toFixed(2)} % no lance ${c.zIni}→${c.zFim}`));
  }
});

// (desde 24/12/2026 a rampa vira em qualquer lance; no último, a curva fica na chegada, para o bloco seguinte)
test('retorno marcado no último lance: a rampa vira na chegada, e os lances ficam como estavam',()=>{
  for(const modo of ['principal','rota']){
    const d0=gera(RET,PRM,'pilha',modo,[]), ultimo=lances(d0).length-1, d=gera(RET,PRM,'pilha',modo,[toqueNo(d0,ultimo)]), g=ganchos(d);
    assert.equal(g.length,1,modo);assert.equal(d.corredores.at(-1),g[0],modo+': depois do último lance');
    assert(Math.abs(g[0].zIni-PRM.H)<1e-6 && Math.abs(g[0].zFim-PRM.H)<1e-6,modo+`: na cota ${g[0].zFim}`);
    assert(!(d.avisos||[]).some(s=>/não aplicado|fora do alcance/.test(s)),modo+': '+(d.avisos||[]).join(' | '));
    assert(lances(d).every(c=>c.dir===PRM.dir),modo+': a rampa segue como estava');
  }
});

test('tirar a marca devolve exatamente o desenho de antes',()=>{
  for(const modo of ['principal','rota']){
    const d0=gera(RET,PRM,'pilha',modo,[]), antes=JSON.stringify(d0);
    const d1=gera(RET,PRM,'pilha',modo,[toqueNo(d0,1)]);
    assert.notEqual(JSON.stringify(d1.aneis),JSON.stringify(d0.aneis),modo+': com o retorno as linhas mudam');
    assert.equal(JSON.stringify(gera(RET,PRM,'pilha',modo,[])),antes,modo);
  }
});
