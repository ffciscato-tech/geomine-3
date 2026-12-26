/* Aba Cava — MUDAR A CONFIGURAÇÃO MANTÉM A GEOMETRIA DO PROJETO (25/12/2026: "sempre que mude uma configuração, como apagar uma
   rampa, a geometria se mantenha sempre conforme a de projeto, salvo quando eu modifiquei"; "apaguei a rampa mas algumas
   bermas estão desconfiguradas"). Numa pilha sintética com rampa de bancada, retorno e uma linha puxada à mão com outra
   congelada:
     · apagar um lance do meio, apagar a rampa toda, desligar e religar: bermas e taludes na medida, a congelada parada;
     · trocar a berma, o talude, a largura ou a inclinação da rampa (linhas descongeladas): bermas novas na medida, taludes
       do projeto, a mesma quantidade de retornos; voltar ao valor de antes devolve o mesmo desenho;
     · descongelar antes ou depois de trocar a configuração dá o mesmo desenho; onde a congelada não deixa, aparece o aviso;
     · o que a pessoa alargou à mão continua alargado; a edição feita depois da troca não se perde ao voltar o valor;
     · salvar e abrir não muda nada.
   Motor isolado no Chromium pelo Playwright; sem Playwright o teste é pulado. Só formas sintéticas. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
const MOTOR=process.env.GEOMINE_MOTOR||path.join(__dirname,'cava-pilha-v106.html');
const NA_PAGINA=`(()=>{
  const k='pilha',A=window.__api,h=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),o=()=>objs[k],T=window.T={};
  T.linhas=()=>o().design.aneis.slice().reverse().map(q=>q.P.map(v=>({x:v.x,y:v.y,si:v.si})));
  T.campo=(id,v)=>{const e=document.getElementById(id);if(e.type==='checkbox')e.checked=v;else e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));};
  const IDS={b:'pilha_berma',f:'pilha_face',w:'pilha_rampa_larg',g:'pilha_rampa_grad'};
  T.monta=()=>{
    o().base=[[0,0],[150,-25],[310,-10],[450,40],[540,150],[560,290],[480,400],[330,450],[170,440],[40,380],[-40,260],[-50,110]].map(q=>({x:1000+q[0],y:2000+q[1]}));o().anc=null;A.blocoAtivo=k;
    T.campo('pilha_berma',5);T.campo('pilha_face',33);T.campo('pilha_rampa_larg',10);T.campo('pilha_rampa_grad',10);T.campo('pilha_rampa_raio',5);regen();
    const p=parametrosDe(k),P=o().base;
    o().bermas={_rampas:{principal:false,itens:[{id:1,g:0,ponto:{x:P[8].x*.6+P[9].x*.4,y:P[8].y*.6+P[9].y*.4},opcoes:{rampaL:p.rampaL,rampaG:p.rampaG,raioMin:p.raioMin,dir:p.dir},retornos:[]}],proxima:2}};regen();
    for(const l of [3,4,5]){const c=o().design.corredores.filter(c=>!c.gancho)[l];if(!c)continue;marcaRetornoNoLance(k,1,c,c.centro[c.centro.length>>1]);if(o().design.corredores.some(c=>c.gancho))break;}
    const n=o().design.aneis.length,t=fixaAnel(k,n-1-3,false);delete t.nova;t.fixaPeloLado=true;gravaEdicaoLivre(k,true,true);regen();T.n=n;
    T.puxa(4,[3,4]);T.edicao=JSON.stringify(A.estadoAtual());
  };
  T.puxa=(g,quais,d=2.5)=>{
    const naPista=q=>o().design.corredores.some(c=>[c.borda1,c.borda2].some(L=>L?.length>1&&distAoTracado(L,q)<14));let feitos=0,i=-1;
    for(const w of alcasDoAnel(k,T.n-1-g,true).filter(q=>q.si!=null&&q.si<900&&!naPista(q))){
      if(!quais.includes(++i))continue;const L=o().design.aneis[T.n-1-g].P,j=L.findIndex(v=>h(v,w)<.05);if(j<0)continue;
      const a=L[(j+L.length-1)%L.length],b=L[(j+1)%L.length],l=h(a,b),s=areaAssinada(L)>0?1:-1,q=L[j],para={x:q.x-(b.y-a.y)/l*s*d,y:q.y+(b.x-a.x)/l*s*d};
      if(arrastaEdicaoLivre(k,T.n-1-g,null,w.si,{x:q.x,y:q.y},para).ok){feitos++;T.para=para;}}
    return feitos;};
  T.volta=()=>{aplicaEstado(JSON.parse(T.edicao));regen();};
  T.passo=(s,v)=>{
    if(s==='t')descongelaLinhas(null);
    else if(s==='o'||s==='l'){if(o().prm)o().prm.rampaOn=s==='l';T.campo('pilha_rampa_on',s==='l');regen();}
    else if(s==='r'){aplicaEstado(estadoAtual());regen();}
    else if(s==='z')desfaz();
    else if(s==='a'){const L=lancesDaRampa(o().design),c=o().design.corredores.find(c=>!c.gancho&&L.get(c)?.banco===v);return !!c&&apagaRampaNoPonto(c.centro[c.centro.length>>1],2);}
    else {T.campo(IDS[s],v);regen();}
    return true;};
  T.mede=()=>{const d=o().design,p=parametrosDe(k),A=d.aneis.slice().reverse(),b=A.map((a,g)=>g&&Math.abs(a.z-A[g-1].z)<1e-7?larguraDaBerma(a.P,A[g-1].P):null).filter(v=>v!=null);
    return {berma:Math.min(...b)-p.berma,bermas:b.map(v=>+v.toFixed(2)),face:faltaNasFaces(d,p)?.falta||0,ganchos:d.corredores.filter(c=>c.gancho).length,lances:lancesDaRampa(d).size,n:A.length,
      larga:T.para?Math.max(0,distAoAnel(A[3].P,T.para)-p.berma):0,naLinha:T.para?distAoAnel(A[4].P,T.para):null,nota:document.getElementById('cv_nota').hidden?'':document.getElementById('cv_nota').textContent};};
  T.guarda=()=>{T.X=T.linhas();T.pistas=o().design.corredores.map(c=>c.centro.map(q=>({x:q.x,y:q.y})));};
  // (o recorte da rampa na linha congelada acompanha a rampa: longe dela a linha não se mexe)
  T.andouLonge=g=>{const Y=T.linhas()[g],longe=q=>T.pistas.every(c=>distAoTracado(c,q)>25);return Math.max(0,...Y.filter(longe).map(q=>distAoAnel(T.X[g],q)),...T.X[g].filter(longe).map(q=>distAoAnel(Y,q)));};
  T.andou=g=>{const Y=T.linhas();return g==null?Math.max(...Y.map((L,i)=>T.X[i]?desvioEntreLinhas(L,T.X[i]):Infinity)):desvioEntreLinhas(Y[g],T.X[g]);};
})()`;
async function abre(){
  const browser=await playwright.chromium.launch(),page=await browser.newPage({viewport:{width:1100,height:800}}),erros=[];
  page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept().catch(()=>{}));
  await page.setContent(fs.readFileSync(MOTOR,'utf8'),{waitUntil:'load'});await page.addScriptTag({path:path.join(__dirname,'../../../vendor/clipper.js')});
  await page.waitForFunction(()=>typeof apagaRampaNoPonto==='function'&&window.__api);await page.evaluate(NA_PAGINA);
  const em=(f,...a)=>page.evaluate(([f,a])=>T[f](...a),[f,a]);await em('monta');
  const faz=async(...passos)=>{await em('volta');for(const [s,v] of passos)assert.ok(await em('passo',s,v),'passo '+s+(v??''));return em('mede');};
  return {browser,em,faz,erros};
}
const pula={skip:playwright?false:'Playwright não está instalado',timeout:400000};
const naMedida=(m,nome,tol=.05)=>{assert.ok(m.berma>-tol,nome+': berma '+m.berma.toFixed(2)+' em '+m.bermas);assert.ok(m.face<=.1,nome+': talude '+m.face);};

test('Cava: apagar ou desligar a rampa mantém bermas e taludes do projeto, com a linha editada e a congelada',pula,async()=>{
  const {browser,em,faz,erros}=await abre();
  try{
    const antes=await em('mede');naMedida(antes,'antes');assert.ok(antes.ganchos>0&&antes.larga>1.5,'há retorno e uma berma alargada: '+JSON.stringify(antes));
    await em('guarda');
    for(const [nome,passos,resta] of [['um lance do meio',[['a',4]],true],['a rampa toda, um trecho de cada vez',[['a',1],['a',4]],false],['do meio e depois o resto',[['a',4],['a',1]],false],['desligar',[['o']],false],['descongelar e apagar',[['t'],['a',1]],false],['apagar e descongelar',[['a',1],['a',4],['t']],false]]){
      const m=await faz(...passos);naMedida(m,nome);assert.equal(m.lances>0,resta,nome+': lances que ficam '+m.lances);
      // (desligar tira também o recorte que a rampa fez na congelada; apagar deixa a linha como está)
      if(!passos.some(p=>p[0]==='t'||p[0]==='o'))assert.ok(await em('andou',3)<.02,nome+': a linha congelada andou '+await em('andou',3));
      // (descongelada, a crista de fora acompanha a edição: o vértice puxado continua na linha dele)
      if(passos.some(p=>p[0]==='t'))assert.ok(m.naLinha<.15,nome+': o vértice puxado saiu da linha '+m.naLinha);
      else assert.ok(m.larga>1.5,nome+': a berma alargada à mão se perdeu '+m.larga);
      await em('guarda');await em('passo','r');assert.ok(await em('andou')<.02,nome+': ao abrir de novo mudou');await em('volta');await em('guarda');
    }
    const m=await faz(['o'],['l']);naMedida(m,'religar');assert.ok(await em('andou')<.05,'religar devolve o desenho: '+await em('andou'));
    assert.deepEqual(erros,[]);
  }finally{await browser.close();}
});

test('Cava: trocar berma, talude ou rampa refaz as linhas editadas na medida nova, e voltar devolve o desenho',pula,async()=>{
  const {browser,em,faz,erros}=await abre();
  try{
    const ini=await faz(['t']);naMedida(ini,'descongelada');assert.ok(ini.naLinha<.15,'ao descongelar o vértice puxado fica onde está: '+ini.naLinha);
    for(const [s,v,era] of [['b',6,5],['b',3,5],['f',30,33],['f',36,33],['w',12,10],['w',8,10],['g',8,10]]){
      const nome=s+v;await faz(['t']);await em('guarda');await em('passo',s,v);const m=await em('mede');
      naMedida(m,nome,.3);assert.equal(m.ganchos,ini.ganchos,nome+': retornos');assert.equal(m.n,ini.n,nome+': linhas');
      await em('passo',s,era);assert.ok(await em('andou')<.02,nome+': voltar ao valor de antes mudou '+await em('andou'));
      // congelada ou não na hora da troca, o desenho é o mesmo
      await faz(['t'],[s,v]);await em('guarda');await faz([s,v],['t']);assert.ok(await em('andou')<.1,nome+': descongelar depois deu outro desenho '+await em('andou'));
      await em('guarda');await em('passo','r');assert.ok(await em('andou')<.02,nome+': ao abrir de novo mudou');
    }
    assert.deepEqual(erros,[]);
  }finally{await browser.close();}
});

test('Cava: a linha congelada não anda na troca de configuração, avisa quando não cabe, e a edição nova vale depois',pula,async()=>{
  const {browser,em,faz,erros}=await abre();
  try{
    await em('volta');await em('guarda');await em('passo','f',28);let m=await em('mede');
    assert.ok(await em('andouLonge',3)<.02,'a congelada andou');assert.ok(m.face>.3,'o caso tem de ser um em que não cabe: '+m.face);assert.match(m.nota,/linha congelada na cota .* não deixa a nova configuração caber/);
    await em('passo','z');assert.ok(await em('andou')<.02,'desfazer devolve o desenho');
    // editar depois da troca: voltar o valor não pode trazer a edição velha no lugar da nova
    await faz(['t'],['b',6]);assert.equal(await em('puxa',4,[1],2),1,'a segunda edição');const nova=await em('mede');naMedida(nova,'edição nova');assert.ok(nova.naLinha<.15,'a segunda edição: '+JSON.stringify(nova));await em('guarda');
    await em('passo','b',5);m=await em('mede');naMedida(m,'edição nova, berma de antes',.3);
    await em('passo','b',6);assert.ok(await em('andou')<.02,'a edição nova se perdeu: '+await em('andou'));
    assert.deepEqual(erros,[]);
  }finally{await browser.close();}
});
