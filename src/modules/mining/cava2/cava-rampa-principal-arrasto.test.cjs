/* Aba Cava — arrasto com a rampa do painel ("Rampa ativa") e o lado de fora congelado (23/12/2026). Pedidos: "veja como
   ficou o arrasto" e "veja como ficou a rampa": com o pé congelado, só a crista arrastada andava — o pé da face dela, as
   linhas de dentro e a rampa ficavam para trás, e a pista dobrava. Numa cava sintética com a rampa principal:
     · todas as linhas do lado livre acompanham, as congeladas ficam iguais;
     · toda face continua com o talude do projeto (nem mais íngreme, nem mais deitada) e a pista com a largura dela;
     · vale também para o vértice criado no lado de onde a rampa sai e para a rampa com retorno;
     · ao descongelar, as linhas de fora se refazem;
     · um desenho que já tinha ficado torto (feito pelo caminho antigo) volta à medida no primeiro arrasto.
   Motor isolado no Chromium pelo Playwright; sem Playwright o teste é pulado. Só formas sintéticas. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
test('Cava: com a rampa do painel e o lado de fora congelado, o lado livre inteiro acompanha o arrasto',{skip:playwright?false:'Playwright não está instalado',timeout:240000},async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:1100,height:800}}),erros=[];page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept().catch(()=>{}));
    await page.setContent(fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8'),{waitUntil:'load'});
    await page.addScriptTag({path:path.join(__dirname,'../../../vendor/clipper.js')});
    await page.waitForFunction(()=>typeof arrastaEdicaoLivre==='function'&&window.__api);
    const r=await page.evaluate(()=>{
      const k='cava',A=window.__api,campo=(id,v)=>{const e=document.getElementById(id);if(e.type==='checkbox')e.checked=v;else e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));};
      campo('cava_nb',11);campo('cava_berma',16);campo('cava_face',60);campo('cava_rampa_on',true);
      const limite=[[490,200],[500,887],[800,1200],[1000,1400],[1850,1400],[1935,900],[1800,300],[1500,0],[700,-100]].map(v=>({x:1000+v[0]*.76,y:3000-v[1]*.76}));
      let anda=0,n=0;
      const monta=retorno=>{congelada=null;travaSk=null;sel=null;Object.assign(objs[k],{base:limite.map(q=>({...q})),anc:null,bermas:{},retornos:[],design:null});delete objs[k].prm;A.blocoAtivo=k;regen();
        if(retorno){const L=objs[k].design.corredores[4],m=L.centro[Math.floor(L.centro.length/2)],c=cumulativo(objs[k].base),s=arcoMaisProximo(objs[k].base,c,m).s,q=pontoNoArco(objs[k].base,c,s);objs[k].retornos=[{x:+q.x.toFixed(2),y:+q.y.toFixed(2)}];regen();}
        n=objs[k].design.aneis.length;anda=n-1-12;ferramenta='editar';sel={alvo:k,idx:anda};alternaLadoCongelado('fora',true);};
      const linhas=()=>objs[k].design.aneis.map(a=>a.P.map(q=>({x:q.x,y:q.y}))),andou=X=>objs[k].design.aneis.map((a,i)=>Math.max(...a.P.map(q=>distAoAnel(X[i],q)),...X[i].map(q=>distAoAnel(a.P,q))));
      const seg=(q,a,b)=>{const X=b.x-a.x,Y=b.y-a.y,l=X*X+Y*Y,t=l?Math.max(0,Math.min(1,((q.x-a.x)*X+(q.y-a.y)*Y)/l)):0;return Math.hypot(a.x+X*t-q.x,a.y+Y*t-q.y);};
      // face: diferença da largura do talude para a do projeto no meio de cada lado, fora da rampa; pista: menor largura
      const medida=()=>{const p=parametrosDe(k),d=objs[k].design,R=d.aneis,L=p.banco/Math.tan(p.face*Math.PI/180);let face=0,pista=Infinity;
        const perto=q=>d.corredores.some(c=>[c.centro,c.borda1,c.borda2].some(K=>(K||[]).some((w,i)=>i&&seg(q,K[i-1],w)<p.rampaL*1.6)));
        for(let i=0;i+1<R.length;i++)if(Math.abs(R[i].z-R[i+1].z)>1e-6)for(let j=0;j<R[i].P.length;j++){const u=R[i].P[j],v=R[i].P[(j+1)%R[i].P.length],q={x:(u.x+v.x)/2,y:(u.y+v.y)/2};if(Math.hypot(u.x-v.x,u.y-v.y)>=1&&!perto(q))face=Math.max(face,Math.abs(distAoAnel(R[i+1].P,q)-L));}
        for(const c of d.corredores)if(!c.gancho)for(let i=0;i<Math.min(c.borda1.length,c.borda2.length);i++)pista=Math.min(pista,Math.hypot(c.borda1[i].x-c.borda2[i].x,c.borda1[i].y-c.borda2[i].y));
        return {face:+face.toFixed(2),pista:+pista.toFixed(2),fora:+rampaForaDaMedida(d,p,k).falta.toFixed(2),lances:d.corredores.filter(c=>!c.gancho).length,ganchos:d.corredores.filter(c=>c.gancho).length};};
      // (a alça é a quina: ao lado da rampa o número do vértice pode estar a metros dela, no meio da reta)
      const alca=si=>{const H=alcasDoAnel(k,anda,true),v=H.find(q=>q.si===si)||objs[k].design.aneis[anda].P.find(q=>q.si===si);return H.reduce((s,q)=>Math.hypot(q.x-v.x,q.y-v.y)<Math.hypot(s.x-v.x,s.y-v.y)?q:s);};
      const puxa=(q,d)=>{const H=alcasDoAnel(k,anda,true),cx=H.reduce((s,v)=>s+v.x,0)/H.length,cy=H.reduce((s,v)=>s+v.y,0)/H.length,l=Math.hypot(cx-q.x,cy-q.y),X=linhas(),R=arrastaEdicaoLivre(k,anda,'fora',q.si,{x:q.x,y:q.y},{x:q.x+(cx-q.x)/l*d,y:q.y+(cy-q.y)/l*d});regen();
        const M=andou(X);return {ok:!!R.ok,andou:+(R.andou||0).toFixed(1),motivo:R.motivo||null,livres:+Math.min(...M.slice(0,anda+1)).toFixed(2),presas:+Math.max(...M.slice(anda+1)).toFixed(3),m:medida()};};
      // cria um vértice no meio do lado que começa no vértice si
      const cria=si=>{const H=alcasDoAnel(k,anda,true),v=alca(si),i=H.findIndex(q=>q.x===v.x&&q.y===v.y),a=H[i],b=H[(i+1)%H.length],m={x:(a.x+b.x)/2,y:(a.y+b.y)/2};editaTopologiaLivre(k,anda,'fora',{tipo:'insere',em:m});regen();return alcasDoAnel(k,anda,true).reduce((s,v)=>Math.hypot(v.x-m.x,v.y-m.y)<Math.hypot(s.x-m.x,s.y-m.y)?v:s);};
      const out={larg:parametrosDe(k).rampaL};
      monta();out.antes=medida();
      out.movidos=[[3,40],[3,-20],[7,40]].map(([si,d])=>puxa(alca(si),d));
      { const X=linhas(),i=linhaSemRampa(objs[k].design.aneis[anda]).map(q=>({x:q.x,y:q.y}));descongelaLinhas(null);const M=andou(X);out.descongela={refez:M.filter((v,j)=>j>anda&&v>1).length,fora:n-1-anda,editada:+Math.max(...linhaSemRampa(objs[k].design.aneis[anda]).map(q=>distAoAnel(i,q))).toFixed(2),m:medida()}; }
      out.criados=[0,1,8].map(si=>{monta();return {si,...puxa(cria(si),40)};});
      monta(true);out.retorno={antes:medida(),r:[[3,30],[7,30]].map(([si,d])=>puxa(alca(si),d))};
      // o desenho torto de antes: os mesmos arrastos pelo caminho antigo
      out.tortos=[[3,0],[1,8],[2,8]].map(([si,lado])=>{monta();const atual=condicoesDasLinhas;condicoesDasLinhas=()=>null;let torto;try{puxa(alca(si),40);puxa(cria(lado),60);torto=medida();}finally{condicoesDasLinhas=atual;}
        const r=puxa(alca(4),10);return {torto,r};});
      return out;
    });
    if(process.env.MOSTRA)console.log(JSON.stringify(r,null,1));
    assert.deepEqual(erros,[]);
    const boa=(m,onde,lances=r.antes.lances)=>{assert.ok(m.face<=.3,onde+': face '+m.face+' m fora do talude');assert.ok(m.pista>=r.larg-.05,onde+': pista com '+m.pista+' m');assert.ok(m.fora<=1,onde+': talude ao lado da rampa '+m.fora);assert.equal(m.lances,lances,onde+': lances');};
    const certo=(c,onde,minimo,lances)=>{assert.ok(c.ok,onde+': '+c.motivo);assert.ok(c.andou>=minimo,onde+': andou só '+c.andou+' ('+c.motivo+')');assert.ok(c.livres>minimo*.2,onde+': uma linha livre ficou parada ('+c.livres+' m)');assert.ok(c.presas<=.01,onde+': linha congelada andou '+c.presas);boa(c.m,onde,lances);};
    boa(r.antes,'desenho novo');
    r.movidos.forEach((c,i)=>certo(c,'arrasto '+i,[39.9,10,39.9][i]));
    assert.equal(r.descongela.refez,r.descongela.fora,'descongelar refaz as linhas de fora');assert.ok(r.descongela.editada<=.15,'a linha editada saiu '+r.descongela.editada);boa(r.descongela.m,'descongelada');
    r.criados.forEach(c=>certo(c,'vértice criado depois do '+c.si,39.9));
    assert.ok(r.retorno.antes.ganchos>=1,'o retorno não entrou');r.retorno.r.forEach((c,i)=>{certo(c,'com retorno '+i,29.9,r.retorno.antes.lances);assert.equal(c.m.ganchos,r.retorno.antes.ganchos);});
    r.tortos.forEach((c,i)=>{const onde='torto '+i;assert.ok(c.torto.face>2||c.torto.pista<r.larg-1,onde+': o caminho antigo não entortou '+JSON.stringify(c.torto));assert.ok(c.r.ok,onde+': '+c.r.motivo);assert.ok(c.r.presas<=.5,onde+': congelada andou '+c.r.presas);boa(c.r.m,onde);});
  }finally{await browser.close();}
});
