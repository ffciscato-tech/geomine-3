/* Aba Cava — A BERMA TEM SEMPRE A LARGURA DO PROJETO (25/12/2026). Pedido: "as bermas sempre têm que respeitar a largura de
   projeto, salvo quando eu arrastar manualmente o pé ou a crista de uma berma". Só formas sintéticas:
     · junto do retorno e da chegada dos lances as bermas saem na largura do projeto (abriam até 13 m e, no canto ao lado da
       pista, ficavam com 4,8 m), e o patamar entre dois lances guarda a berma inteira também no canto do contorno;
     · a crista nunca encontra o pé na chegada de um lance: em pilha e em cava, com a rampa que entra de fora do limite ou que
       começa numa linha, nos dois sentidos, o patamar guarda a berma inteira (encostavam em toda a largura da pista);
     · a rampa começa onde a pessoa tocou, na cota de baixo, sem ir procurar o terreno;
     · um desenho gravado com uma linha espremida contra a vizinha volta à largura do projeto no primeiro arrasto;
     · com uma linha congelada o desenho gravado antes disso conserva o traçado, e salvar e reabrir devolve o mesmo desenho.
   Motor isolado no Chromium pelo Playwright; sem Playwright o teste é pulado. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
const pula={skip:playwright?false:'Playwright não está instalado',timeout:240000},motor=process.env.GEOMINE_CAVA||path.join(__dirname,'cava-pilha-v106.html');
const FORMAS={
  octogono:[[0,180],[30,630],[270,930],[645,990],[930,780],[975,390],[720,60],[285,0]],
  comecoNoCanto:[[15,405],[30,630],[270,930],[645,990],[930,780],[975,390],[720,60],[285,0],[0,180]],
  alongada:[[0,0],[300,-50],[620,-20],[760,30],[900,80],[1080,300],[1120,580],[960,800],[660,900],[340,880],[80,760],[-80,520],[-100,220]],
  pequena:[[0,60],[90,0],[420,40],[520,150],[560,330],[470,470],[300,540],[110,500],[20,360],[-30,200]]};
async function abre(browser){
  const page=await browser.newPage({viewport:{width:1100,height:800}}),erros=[];
  page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept().catch(()=>{}));
  await page.setContent(fs.readFileSync(motor,'utf8'),{waitUntil:'load'});await page.addScriptTag({path:path.join(__dirname,'../../../vendor/clipper.js')});
  await page.waitForFunction(()=>typeof marcaRetornoNoLance==='function'&&window.__api);
  await page.evaluate(()=>{
    const campo=(id,v)=>{const e=document.getElementById(id);if(e.type==='checkbox')e.checked=v;else e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));};
    const k='pilha',lances=()=>objs[k].design.corredores.filter(c=>!c.gancho);
    window.T={k,lances,
      monta(F,viram=[]){for(const a of Object.keys(objs))if(a.includes('#'))delete objs[a];travaSk=null;congelada=null;
        Object.assign(objs[k],{base:F.map(v=>({x:1000+v[0],y:2000+v[1]})),anc:null,bermas:{},retornos:[],design:null});delete objs[k].prm;sel=null;blocoAtivo=k;
        campo(k+'_nb',8);campo(k+'_berma',5);campo(k+'_face',33);campo(k+'_rampa_on',true);campo(k+'_rampa_larg',10);campo(k+'_rampa_raio',5);regen();
        for(const n of viram){const c=lances()[n-1],r=marcaRetornoNoLance(k,null,c,c.centro[c.centro.length>>1]);if(!r.ok)throw new Error('retorno no lance '+n+': '+r.motivo);}},
      linhas:()=>objs[k].design.aneis.slice().reverse().map(a=>a.P.map(q=>({x:q.x,y:q.y}))),
      dv(X,Y){let m=0;for(const q of X)m=Math.max(m,distAoAnel(Y,q));for(const q of Y)m=Math.max(m,distAoAnel(X,q));return m;},
      // metros de berma fora da largura do projeto, longe das pistas (ali o degrau é da rampa) e fora da ponta do canto
      bermas(){const D=objs[k].design,p=parametrosDe(k),A=D.aneis.slice().reverse(),r=[];
        const naPista=(q,z)=>D.corredores.some(c=>c.poly?.length>=3&&z>=Math.min(c.zIni,c.zFim)-.1&&z<=Math.max(c.zIni,c.zFim)+.1&&(dentroDe(c.poly,q)||distAoAnel(c.poly,q)<(c.gancho?2*p.rampaL:0)+p.berma+.5));
        for(let g=2;g<A.length;g+=2){const P=A[g].P,b={z:A[g].z,estreita:0,larga:0,min:99,max:0};
          for(let i=0;i<P.length;i++){const a=P[i],c=P[(i+1)%P.length],l=Math.hypot(c.x-a.x,c.y-a.y),n=Math.max(1,Math.ceil(l/2));
            for(let j=0;j<n;j++){const q={x:a.x+(c.x-a.x)*(j+.5)/n,y:a.y+(c.y-a.y)*(j+.5)/n},d=distAoAnel(A[g-1].P,q);if(naPista(q,A[g].z))continue;
              if(d<p.berma-.1){b.estreita+=l/n;b.min=Math.min(b.min,+d.toFixed(2));}if(d>1.45*p.berma+.1){b.larga+=l/n;b.max=Math.max(b.max,+d.toFixed(2));}}}
          if(b.estreita>3||b.larga>1)r.push(b);}
        return r;},
      face:()=>+(faltaNasFaces(objs[k].design,parametrosDe(k))?.falta||0).toFixed(3),
      // folga entre a chegada de um lance e a saída do seguinte (sem retorno no meio)
      patamares(){const C=objs[k].design.corredores,r=[];for(let i=1;i<C.length;i++){if(C[i].gancho||C[i-1].gancho)continue;
        const X=[C[i-1].borda1.at(-1),C[i-1].borda2.at(-1)],Y=[C[i].borda1[0],C[i].borda2[0]];
        r.push(+(segInt(X[0],X[1],Y[0],Y[1])?0:Math.min(distAoTracado(X,Y[0]),distAoTracado(X,Y[1]),distAoTracado(Y,X[0]),distAoTracado(Y,X[1]))).toFixed(2));}return r;}};
  });
  return {page,erros};
}
test('Cava: bermas e patamares na largura do projeto, com e sem retorno, em várias formas',pula,async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const casos=[['octogono',[]],['octogono',[4]],['octogono',[3,5]],['comecoNoCanto',[3]],['comecoNoCanto',[5]],['alongada',[]],['alongada',[4]],['alongada',[4,6]],['pequena',[]],['pequena',[5]]];
    const roda=async lista=>{const {page,erros}=await abre(browser),r=[];
      for(const [n,v] of lista)r.push({n,v,...await page.evaluate(([F,v])=>{T.monta(F,v);const o=objs[T.k];return {linhas:o.design.aneis.length,bermas:T.bermas(),face:T.face(),patamares:T.patamares(),lances:T.lances().length};},[FORMAS[n],v])});
      assert.deepEqual(erros,[]);await page.close();return r;};
    const R=(await Promise.all([0,1].map(m=>roda(casos.filter((_,i)=>i%2===m))))).flat();
    if(process.env.MOSTRA)console.log(R.map(c=>JSON.stringify(c)).join('\n'));
    for(const c of R){
      const onde=c.n+' com retorno em ['+c.v+']';
      assert.equal(c.linhas,16,onde+': todas as bancadas saem');assert.equal(c.lances,8,onde+': a rampa chega ao topo');
      assert.deepEqual(c.bermas,[],onde+': bermas fora da largura do projeto');
      assert.ok(c.face<=.05,onde+': talude '+c.face);
      assert.ok(Math.min(...c.patamares)>=4.95,onde+': patamar entre lances '+c.patamares);
    }
  }finally{await browser.close();}
});
test('Cava: a rampa começa onde a pessoa tocou, também com o terreno mais alto ali',pula,async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const {page,erros}=await abre(browser),r=await page.evaluate(F=>{
      T.monta(F);const o=objs[T.k],p=parametrosDe(T.k),cota=window.cava2CotaMdt,r={L:p.rampaL};
      const perto=(L,q)=>Math.min(...L.map(v=>Math.hypot(v.x-q.x,v.y-q.y))),em=(P,i,f)=>{const a=P[i],b=P[(i+1)%P.length];return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f};};
      const dois=mede=>{const s=[];for(const z of [null,25]){window.cava2CotaMdt=z===null?cota:()=>z;regen();s.push(mede());}window.cava2CotaMdt=cota;return s;};
      // a rampa que entra pelo limite: ela cruza o limite no ponto tocado
      const toque=em(o.base,5,.35);o.anc={...toque};r.limite=dois(()=>{const c=T.lances()[0];return {d:distAoTracado(c.borda1,toque)<distAoTracado(c.borda2,toque)?distAoTracado(c.borda1,toque):distAoTracado(c.borda2,toque),fim:c.zFim};});
      // a rampa posta numa linha de dentro: o primeiro lance sai do ponto tocado, na cota da linha
      const linha=T.linhas()[2],i=linha.map((a,i)=>[Math.hypot(linha[(i+1)%linha.length].x-a.x,linha[(i+1)%linha.length].y-a.y),i]).sort((a,b)=>b[0]-a[0])[0][1],ponto=em(linha,i,.4);
      o.anc=null;o.bermas={_rampas:{principal:false,itens:[{id:1,g:2,ponto,opcoes:{rampaL:p.rampaL,rampaG:p.rampaG,raioMin:p.raioMin,dir:p.dir}}],proxima:2}};
      r.dentro=dois(()=>{const c=T.lances()[0];return {d:perto([c.borda1[0],c.borda2[0],c.centro[0]],ponto),ini:c.zIni,fim:c.zFim};});
      return r;
    },FORMAS.octogono);
    if(process.env.MOSTRA)console.log(JSON.stringify(r));
    assert.deepEqual(erros,[]);
    for(const [n,v] of [['pelo limite',r.limite[0]],['numa linha de dentro',r.dentro[0]]])assert.ok(v.d<.5,n+': a rampa ficou a '+v.d.toFixed(2)+' m do toque');
    assert.equal(r.dentro[0].ini,10);assert.equal(r.dentro[0].fim,20);
    assert.deepEqual(r.limite[1],r.limite[0]);assert.deepEqual(r.dentro[1],r.dentro[0]);
  }finally{await browser.close();}
});
test('Cava: a linha gravada espremida contra a vizinha volta à largura do projeto no primeiro arrasto',pula,async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const {page,erros}=await abre(browser),r=await page.evaluate(F=>{
      T.monta(F,[4]);const o=objs[T.k],D=o.design,n=D.aneis.length,r={limpo:T.bermas()};
      // o que um arrasto antigo deixava: o pé da 5ª berma gravado 4 m para fora, quase encostado na crista de fora
      const g=10,crista=linhaSemRampa(D.aneis[n-g]),certo=linhaSemRampa(D.aneis[n-1-g]),torto=offsetU(certo,4);
      o.bermas._sementes={linhas:{[g]:torto.map(q=>({x:q.x,y:q.y}))}};
      r.gravada=+Math.min(...torto.map(q=>distAoAnel(crista,q))).toFixed(2);
      regen();r.tela=T.bermas();
      const v=alcasDoAnel(T.k,n-1,true)[2],a=arrastaEdicaoLivre(T.k,n-1,null,v.si,{x:v.x,y:v.y},{x:v.x+3,y:v.y+2});
      r.ok=!!a.ok;r.motivo=a.motivo||'';r.depois=T.bermas();r.face=T.face();
      const antes=T.linhas(),est=__api.estadoAtual();__api.aplicaEstado(est);regen();r.reabre=Math.max(...T.linhas().map((L,i)=>T.dv(L,antes[i])));
      return r;
    },FORMAS.comecoNoCanto);
    if(process.env.MOSTRA)console.log(JSON.stringify(r));
    assert.deepEqual(erros,[]);assert.deepEqual(r.limpo,[]);
    assert.ok(r.gravada<1.5&&r.tela.some(b=>b.estreita>50),'o caso existe: a linha gravada está espremida '+r.gravada+' '+JSON.stringify(r.tela));
    assert.ok(r.ok,r.motivo);assert.deepEqual(r.depois,[],'depois do arrasto as bermas estão na largura do projeto');assert.ok(r.face<=.05,'talude '+r.face);
    assert.ok(r.reabre<=.02,'reabrir devolve o mesmo desenho: '+r.reabre);
  }finally{await browser.close();}
});
test('Cava: com uma linha congelada nada se refaz sozinho, e salvar e reabrir devolve o mesmo desenho',pula,async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const {page,erros}=await abre(browser),R=[];
    for(const antigo of [false,true])R.push(await page.evaluate(([F,antigo])=>{
      if(antigo)emendaAtual=1;try{T.monta(F,[4]);}finally{emendaAtual=0;}      // o antigo é traçado como um arquivo gravado antes do traçado novo
      const o=objs[T.k],n=o.design.aneis.length,longe=L=>L.filter(q=>!o.design.corredores.some(c=>c.poly?.length&&(dentroDe(c.poly,q)||distAoAnel(c.poly,q)<6))),r={};
      if(antigo && o.design.emenda)throw new Error('o desenho antigo saiu com o traçado novo');
      const X=T.linhas();
      const t=fixaAnel(T.k,n-1-5,false);delete t.nova;t.fixaPeloLado=true;gravaEdicaoLivre(T.k,true,true);regen();
      const Y=T.linhas();r.aoCongelar=Math.max(...Y.map((L,i)=>T.dv(L,X[i])));
      const v=alcasDoAnel(T.k,n-1,true)[2],a=arrastaEdicaoLivre(T.k,n-1,null,v.si,{x:v.x,y:v.y},{x:v.x-(v.x-1500)*.006,y:v.y-(v.y-2500)*.006});
      const Z=T.linhas();r.ok=!!a.ok;r.motivo=a.motivo||'';r.congelada=Math.max(...longe(Z[5]).map(q=>distAoAnel(Y[5],q)),...longe(Y[5]).map(q=>distAoAnel(Z[5],q)));r.naRampa=T.dv(Z[5],Y[5]);r.andou=T.dv(Z[0],Y[0]);
      const emenda=o.bermas._emenda||0,est=__api.estadoAtual();__api.aplicaEstado(est);regen();r.reabre=Math.max(...T.linhas().map((L,i)=>T.dv(L,Z[i])));
      r.emenda=[emenda,objs[T.k].bermas._emenda||0];
      return r;
    },[FORMAS.octogono,antigo]));
    if(process.env.MOSTRA)console.log(R.map(r=>JSON.stringify(r)).join('\n'));
    assert.deepEqual(erros,[]);
    for(const r of R){
    assert.ok(r.aoCongelar<=.02,'congelar não mexe no desenho: '+r.aoCongelar);assert.ok(r.ok,r.motivo);assert.ok(r.andou>.5,'o limite anda: '+r.andou);
    assert.ok(r.congelada<=.02&&r.naRampa<=.1,'a linha congelada fica onde está: '+r.congelada+' (na passagem da rampa '+r.naRampa+')');assert.ok(r.reabre<=.02,'reabrir devolve o mesmo desenho: '+r.reabre);
    assert.equal(r.emenda[1],r.emenda[0]);
    }
    assert.equal(R[0].emenda[0],2);assert.equal(R[1].emenda[0],1,'o desenho antigo com linha congelada conserva o traçado dele');
  }finally{await browser.close();}
});
test('Cava: na chegada de cada lance a crista não encontra o pé, em pilha e em cava, com a rampa de fora ou de dentro',pula,async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const {page,erros}=await abre(browser);
    const R=await page.evaluate(F=>{
      const out=[];
      for(const [nome,L] of Object.entries(F))for(const tipo of ['pilha','cava'])for(const dir of [1,-1])for(const externo of [true,false]){
        const p={...parametrosDe('pilha'),rampaOn:true,nBancos:5,H:50,banco:10,berma:5,face:tipo==='pilha'?33:55,rampaL:10,rampaG:10,raioMin:5,dir},
          d=geraDesign(L.map(q=>({x:q[0],y:q[1]})),p,tipo,null,{},null,[],externo),A=d.aneis.slice().reverse(),bermas=[];
        for(let g=2;g<A.length;g+=2)bermas.push(Math.min(...A[g].P.map(v=>distAoAnel(A[g-1].P,v)),...A[g-1].P.map(v=>distAoAnel(A[g].P,v))));
        out.push({caso:[nome,tipo,dir,externo?'de fora':'de dentro'].join(', '),lances:d.corredores.length,berma:+Math.min(...bermas).toFixed(2),
          face:+(faltaNasFaces(d,p)?.falta||0).toFixed(2),rampa:+rampaForaDaMedida(d,p,tipo).falta.toFixed(2),fora:+bermaForaDaMedida(d,p).toFixed(1),validas:linhasDeBancadaValidas(d)});
      }
      return out;
    },{muitosLados:[[0,0],[150,-25],[310,-10],[345,2],[380,15],[415,27],[450,40],[540,150],[560,290],[480,400],[330,450],[170,440],[40,380],[-40,260],[-50,110]],
      retangulo:[[0,0],[520,0],[520,360],[0,360]],octogono:FORMAS.octogono});
    if(process.env.MOSTRA)console.log(R.map(r=>JSON.stringify(r)).join('\n'));
    assert.deepEqual(erros,[]);assert.equal(R.length,24);
    for(const r of R){
      assert.equal(r.lances,5,r.caso);assert.ok(r.berma>=4.95,r.caso+': berma de '+r.berma+' m onde são 5');assert.ok(r.fora<=3,r.caso+': '+r.fora+' m fora da largura');
      assert.ok(r.face<=.05,r.caso+': talude '+r.face);assert.ok(r.rampa<=.1,r.caso+': rampa '+r.rampa);assert.ok(r.validas,r.caso);
    }
  }finally{await browser.close();}
});
