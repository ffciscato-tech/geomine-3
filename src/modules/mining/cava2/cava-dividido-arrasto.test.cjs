/* Aba Cava — arrasto num desenho dividido em blocos (24/12/2026, "veja os erros de arraste" · "veja na rampa"). Com o
   desenho dividido numa bancada, o vértice parava antes do pedido, uma bancada ficava para trás e o bloco seguinte
   ganhava dentes, com o talude mais íngreme que o do projeto. Numa pilha e numa cava sintéticas, com rampa:
     · todas as linhas livres do bloco arrastado acompanham, na medida (talude, berma e pista do projeto);
     · o bloco seguinte descongelado vai junto; congelado, fica exatamente onde estava, e o anterior para ao encostar;
     · mexer no bloco seguinte não move o anterior;
     · recalcular, reabrir e desfazer devolvem o mesmo desenho;
     · o arrasto que antes deixava a rampa do bloco seguinte fora da medida agora para onde ela ainda cabe;
     · o bloco que o arrasto antigo deixou com dentes (talude mais íngreme) volta à medida no primeiro arrasto.
   Motor isolado no Chromium pelo Playwright; sem Playwright o teste é pulado. Só formas sintéticas. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
for(const [tipo,rampaNoSegundo,nome] of [['pilha',true,'pilha'],['cava',true,'cava'],['pilha',false,'pilha com a rampa só no primeiro bloco']])test('Cava: arrasto de um desenho dividido em blocos — '+nome,{skip:playwright?false:'Playwright não está instalado',timeout:240000},async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:1100,height:800}}),erros=[];page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept().catch(()=>{}));
    await page.setContent(fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8'),{waitUntil:'load'});
    await page.addScriptTag({path:path.join(__dirname,'../../../vendor/clipper.js')});
    await page.waitForFunction(()=>typeof arrastaEdicaoLivre==='function'&&window.__api);
    const r=await page.evaluate(([tipo,rampaNoSegundo])=>{
      const k=tipo,campo=(id,v)=>{const e=document.getElementById(id);if(e.type==='checkbox')e.checked=v;else e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));};
      const painel=()=>{campo(k+'_nb',9);campo(k+'_berma',6);campo(k+'_face',tipo==='pilha'?33:60);campo(k+'_rampa_on',true);};
      const limite=[[0,120],[20,420],[180,620],[430,660],[620,520],[650,260],[480,40],[190,0]].map(v=>({x:1000+v[0],y:2000+v[1]}));
      let b=null;
      const monta=solto=>{for(const a of Object.keys(objs))if(a.includes('#'))delete objs[a];travaSk=null;congelada=null;Object.assign(objs[k],{base:limite.map(q=>({...q})),anc:null,bermas:{},retornos:[],design:null});delete objs[k].prm;sel=null;blocoAtivo=k;painel();regen();
        const an=objs[k].design.aneis,z=an.map(a=>a.z),alvo=[...new Set(z)].sort((x,y)=>Math.abs(x)-Math.abs(y))[5];
        sel={alvo:k,idx:an.findIndex(a=>a.z===alvo)};limiteDeLinhaExistente(null);b=k+'#1';objs[b].solto=solto?1:0;if(!rampaNoSegundo)objs[b].prm.rampaOn=false;regen();ferramenta='editar';sel=null;};
      const blocos=()=>[k,b],linhas=()=>Object.fromEntries(blocos().map(a=>[a,objs[a].design.aneis.map(L=>L.P.map(q=>({x:q.x,y:q.y})))]));
      const andou=(a,X)=>objs[a].design.aneis.map((L,i)=>desvioEntreLinhas(L.P,X[a][i])).reverse(),difere=X=>Math.max(...blocos().flatMap(a=>andou(a,X)));
      const medida=()=>+Math.max(...blocos().map(a=>{const p=parametrosDe(a),d=objs[a].design;return Math.max(faltaNasFaces(d,p)?.falta||0,rampaForaDaMedida(d,p,k).falta);})).toFixed(2);
      const pista=()=>+Math.min(...blocos().flatMap(a=>(objs[a].design.corredores||[]).filter(c=>!c.gancho).flatMap(c=>c.borda1.slice(0,Math.min(c.borda1.length,c.borda2.length)).map((q,i)=>Math.hypot(q.x-c.borda2[i].x,q.y-c.borda2[i].y))))).toFixed(2);
      // puxa o vértice i da geração g do bloco a, D metros para fora (ou para dentro, D<0)
      const puxa=(a,g,i,D,confere=true)=>{const o=objs[a],an=o.design.aneis,idx=an.length-1-g,H=g?alcasDoAnel(a,idx,true):o.base,q=H[i%H.length],cx=H.reduce((s,v)=>s+v.x,0)/H.length,cy=H.reduce((s,v)=>s+v.y,0)/H.length,l=Math.hypot(q.x-cx,q.y-cy),
          pa={x:q.x+(q.x-cx)/l*D,y:q.y+(q.y-cy)/l*D},X=linhas(),E=estadoAtual();
        const R=arrastaEdicaoLivre(a,idx,null,g?q.si:null,{x:q.x,y:q.y},pa,g?null:o.base.map((w,j)=>j===i%H.length?{...w,x:pa.x,y:pa.y}:{...w}),null);
        const c={onde:[a,g,i,D].join(' '),ok:!!R.ok,andou:+(R.andou||0).toFixed(2),motivo:R.motivo||null,pai:andou(k,X).map(v=>+v.toFixed(2)),filho:andou(b,X).map(v=>+v.toFixed(2)),medida:medida(),pista:pista()};
        if(confere){const Y=linhas();regen();c.recalcula=+difere(Y).toFixed(3);const F=estadoAtual();aplicaEstado(F);regen();c.reabre=+difere(Y).toFixed(3);aplicaEstado(E);regen();c.desfaz=+difere(X).toFixed(3);aplicaEstado(F);regen();}
        return c;};
      const out={larg:parametrosDe(k).rampaL};
      monta(true);out.antes={medida:medida(),blocos:blocos().map(a=>objs[a].design.aneis.length)};
      out.soltos=[[k,0,2,15],[k,4,5,12],[k,7,3,-10],[k,objs[k].design.aneis.length-1,6,8]].map(c=>puxa(...c));
      out.filho=[[b,0,1,-8],[b,2,4,-9],[b,3,6,-7]].map(c=>puxa(...c));
      monta(false);out.preso=[[k,2,2,12],[k,5,4,10]].map(c=>puxa(...c));out.encosta=puxa(k,0,5,-60);out.presoLimite=puxa(b,0,2,-8);out.presoDentro=puxa(b,3,3,-6);
      // o que o caminho antigo deixava passar: os mesmos arrastos, agora, param onde a rampa do bloco seguinte ainda cabe
      const longos=tipo==='cava'?[[k,3,8,37],[k,4,10,19]]:[[k,2,10,-34]];
      monta(true);{const atual=condicoesDasLinhas;condicoesDasLinhas=()=>null;try{longos.forEach(c=>puxa(...c,false));}finally{condicoesDasLinhas=atual;}regen();out.antigo=medida();}
      monta(true);out.longos=longos.map(c=>puxa(...c));
      // o dente que o arrasto antigo deixava no bloco seguinte: um canto da primeira face a menos da metade da largura,
      // num desenho transportado (não é mais o da receita)
      const dente=()=>{const an=objs[b].design.aneis,n=an.length,O=an[n-1].P,C=blocos().flatMap(a=>(objs[a].design.corredores||[]).flatMap(c=>c.centro)),
          longe=q=>Math.min(...C.map(c=>Math.hypot(c.x-q.x,c.y-q.y)),1e9),v=an[n-2].P.filter(q=>q.si!=null).reduce((m,q)=>longe(q)>longe(m)?q:m),
          cu=cumulativo(O),a=pontoNoArco(O,cu,arcoMaisProximo(O,cu,v).s),u={x:(a.x-v.x)*.6,y:(a.y-v.y)*.6};
        for(const g of [1,2])for(const q of an[n-1-g].P)if(q.si===v.si){q.x+=u.x;q.y+=u.y;}
        gravaEdicaoLivre(b,true,false);regen();return medida();};
      monta(true);out.dente={torto:dente(),r:puxa(k,2,4,6)};
      monta(true);out.denteNoBloco={torto:dente(),r:puxa(b,4,2,-5)};
      monta(false);out.dentePreso={torto:dente(),r:puxa(b,0,2,-6)};
      return out;
    },[tipo,rampaNoSegundo]);
    if(process.env.MOSTRA)console.log(JSON.stringify(r,null,1).replace(/\n\s+(?=[-\d\]])/g,' '));
    assert.deepEqual(erros,[]);assert.ok(r.antes.medida<=.35,'desenho novo fora da medida '+r.antes.medida);assert.ok(r.antes.blocos.every(n=>n>=6),'divisão '+r.antes.blocos);
    const firme=c=>{assert.ok(c.ok,c.onde+': '+c.motivo);assert.ok(c.medida<=.5,c.onde+': talude fora da medida '+c.medida);assert.ok(c.pista>=r.larg-.05,c.onde+': pista com '+c.pista);for(const v of ['recalcula','reabre','desfaz'])assert.ok(c[v]<=.02,c.onde+': '+v+' mudou '+c[v]);};
    const inteiro=(c,D)=>assert.ok(c.andou>=Math.abs(D)-.1,c.onde+': andou só '+c.andou+' ('+c.motivo+')');
    r.soltos.forEach((c,i)=>{firme(c);inteiro(c,[15,12,10,8][i]);assert.ok(Math.min(...c.pai)>1,c.onde+': linha para trás '+c.pai);assert.ok(Math.min(...c.filho)>.5,c.onde+': o bloco descongelado não foi junto '+c.filho);});
    r.filho.forEach((c,i)=>{firme(c);inteiro(c,[8,9,7][i]);assert.ok(Math.max(...c.pai)<=.01,c.onde+': moveu o bloco anterior');assert.ok(Math.min(...c.filho)>1,c.onde+': linha para trás '+c.filho);});
    for(const c of [...r.preso,r.encosta]){firme(c);assert.ok(Math.max(...c.filho)<=.01,c.onde+': o congelado andou '+c.filho);}
    assert.ok(r.encosta.andou<59&&/bloco de continuação, que está congelado|talude|rampa|linha/.test(r.encosta.motivo||''),'devia parar antes do bloco congelado: '+JSON.stringify(r.encosta));
    for(const c of [r.presoLimite,r.presoDentro]){firme(c);assert.ok(Math.max(...c.pai)<=.01,c.onde+': moveu o anterior');}
    assert.ok(Math.min(...r.presoLimite.filho)>1,'o limite do bloco leva o bloco '+r.presoLimite.filho);assert.ok(r.presoDentro.filho[0]<=.01,'o limite congelado andou');
    if(rampaNoSegundo)assert.ok(r.antigo>1,'pelo caminho antigo a rampa do bloco seguinte ficava fora da medida; ficou '+r.antigo);
    r.longos.forEach(firme);
    for(const [nome,c] of [['dente',r.dente],['dente, arrasto no bloco',r.denteNoBloco],['dente, bloco congelado',r.dentePreso]]){
      assert.ok(c.torto>3,nome+': o dente não ficou fora da medida ('+c.torto+')');assert.ok(c.r.andou>=3,nome+': andou só '+c.r.andou+' ('+c.r.motivo+')');firme(c.r);}
  }finally{await browser.close();}
});
