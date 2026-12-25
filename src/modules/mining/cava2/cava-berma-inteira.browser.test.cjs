/* Aba Cava — a berma não some e o descongelar é tudo ou nada (25/12/2026). Pedidos: "ainda está gerando geometrias fora do
   padrão como bermas sem espessura"; "eu congelei uma linha e depois descongelei, porém as alterações que fiz com a linha
   congelada não se mantiveram e nem voltaram para onde estavam originalmente". Num DCE sintético com rampa:
     · a berma nunca sai mais estreita que a do projeto, nem no contorno apertado em que o gerador a encurtava;
     · com uma linha congelada, a berma ao lado dela varia, mas nunca fica com menos da metade da do projeto;
     · ao descongelar, ou todas as linhas se refazem a partir da edição, ou nenhuma sai do lugar e a nota diz por quê;
     · depois disso, arrastar as linhas de fora deixa todas as bermas com a largura do projeto, e a linha editada anda junto;
     · a emenda do retorno com a linha fecha perto dela, também num contorno puxado para dentro (era um atalho reto).
   Motor isolado no Chromium pelo Playwright; sem Playwright o teste é pulado. Só formas sintéticas. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
const pula=playwright?false:'Playwright não está instalado',motor=process.env.GEOMINE_CAVA||path.join(__dirname,'cava-pilha-v106.html');
async function abre(){
  const browser=await playwright.chromium.launch(),page=await browser.newPage({viewport:{width:1100,height:800}}),erros=[];
  page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept().catch(()=>{}));
  await page.setContent(fs.readFileSync(motor,'utf8'),{waitUntil:'load'});await page.addScriptTag({path:path.join(__dirname,'../../../vendor/clipper.js')});
  await page.waitForFunction(()=>typeof arrastaEdicaoLivre==='function'&&window.__api);
  await page.evaluate(()=>{
    const k='pilha',o=()=>objs[k],liga=document.getElementById('pilha_rampa_on');
    o().base=[[0,0],[150,-25],[310,-10],[345,2],[380,15],[415,27],[450,40],[540,150],[560,290],[480,400],[330,450],[170,440],[40,380],[-40,260],[-50,110]].map(q=>({x:1000+q[0],y:2000+q[1]}));o().anc=null;
    liga.checked=true;liga.dispatchEvent(new Event('change',{bubbles:true}));__api.blocoAtivo=k;regen();
    const p=parametrosDe(k),L0=o().design.aneis.at(-3).P,a=L0[0],b=L0[1];
    o().bermas={_rampas:{principal:false,itens:[{id:1,g:2,ponto:{x:a.x+(b.x-a.x)*.4,y:a.y+(b.y-a.y)*.4},opcoes:{rampaL:p.rampaL,rampaG:p.rampaG,raioMin:p.raioMin,dir:p.dir}}],proxima:2}};regen();
    window.T={k,o,A:()=>o().design.aneis.slice().reverse(),
      nuas:()=>T.A().map(a=>linhaSemRampa(a).map(v=>({x:v.x,y:v.y}))),
      dv:(X,Y)=>{let m=0;for(const q of X)m=Math.max(m,distAoAnel(Y,q));for(const q of Y)m=Math.max(m,distAoAnel(X,q));return m;},
      bermas:()=>{const L=T.nuas(),r=[];for(let g=2;g<L.length;g+=2){let m=1e9;for(const q of L[g])m=Math.min(m,distAoAnel(L[g-1],q));for(const q of L[g-1])m=Math.min(m,distAoAnel(L[g],q));if(!dentroDe(L[g-1],L[g][0]))m=-m;r.push(+m.toFixed(2));}return r;},
      congela:g=>{const t=fixaAnel(k,T.A().length-1-g,false);delete t.nova;t.fixaPeloLado=true;gravaEdicaoLivre(k,true,true);regen();},
      puxa:(g,h,d)=>{const idx=T.A().length-1-g,H=alcasDoAnel(k,idx,true),q=H.find(v=>v.si===h)||H[h%H.length],P=o().design.aneis[idx].P,i=P.findIndex(v=>Math.hypot(v.x-q.x,v.y-q.y)<1e-9),
        a=P[(i+P.length-1)%P.length],b=P[(i+1)%P.length],l=Math.hypot(b.x-a.x,b.y-a.y);   // d>0 = para dentro
        return arrastaEdicaoLivre(k,idx,null,q.si,{x:q.x,y:q.y},{x:q.x-(b.y-a.y)/l*d,y:q.y+(b.x-a.x)/l*d});}};
  });
  return {browser,page,erros};
}
test('Cava: a berma não some no arrasto, e descongelar refaz todas as linhas ou nenhuma',{skip:pula,timeout:240000},async()=>{
  const {browser,page,erros}=await abre();
  try{
    const r=await page.evaluate(()=>{
      const estado0=__api.estadoAtual(),berma=parametrosDe(T.k).berma,out={berma,limpo:T.bermas(),casos:[]};
      // (G = linha congelada; na 9 com o vértice 3 a 25 m o próprio gerador deixava uma berma de 5,54 m onde são 6)
      for(const [G,h,d,fora] of [[5,7,12,[[0,7,9],[1,8,6]]],[5,8,-3.5,[[0,8,8]]],[5,10,30,[[0,10,6],[2,9,5]]],[7,5,15,[[0,7,5],[0,11,6]]],[9,5,19,[[0,8,5]]],[9,3,25,[[0,9,5]]],[9,3,20,[[0,9,5]]]]){
        __api.aplicaEstado(estado0);regen();T.congela(G);
        const X=T.nuas(),a=T.puxa(G+1,h,d),Y=T.nuas(),c={G,h,d,ok:!!a.ok,motivo:a.motivo||'',congelada:T.dv(X[G],Y[G]),editada:T.dv(X[G+1],Y[G+1]),presa:T.bermas()};
        descongelaLinhas(null);const Z=T.nuas();c.nota=document.getElementById('cv_nota').textContent;c.andaram=Y.map((L,g)=>T.dv(L,Z[g]));c.livre=T.bermas();c.fora=[];
        for(const [g,v,m] of fora){const p=T.puxa(g,v,m);c.fora.push({g,v,ok:!!p.ok,motivo:p.motivo||'',bermas:T.bermas(),face:faltaNasFaces(T.o().design,parametrosDe(T.k))?.falta||0});}
        out.casos.push(c);
      }
      return out;
    });
    if(process.env.MOSTRA)console.log(JSON.stringify(r,null,1));
    assert.deepEqual(erros,[]);
    assert.ok(Math.min(...r.limpo)>=r.berma-.05,'o desenho limpo tem as bermas do projeto: '+r.limpo);
    let refez=0,ficou=0;
    for(const c of r.casos){
      const onde='congelada '+c.G+', vértice '+c.h+' '+c.d+' m';
      assert.ok(c.ok,onde+': '+c.motivo);assert.ok(c.congelada<=.02,onde+': a linha congelada saiu '+c.congelada);assert.ok(c.editada>1,onde+': a edição não aconteceu');
      assert.ok(Math.min(...c.presa)>=r.berma/2-.05,onde+': berma ao lado da congelada '+c.presa);
      assert.ok(c.andaram[c.G+1]<=.15,onde+': a linha editada saiu do lugar '+c.andaram[c.G+1]);
      const inteiro=Math.min(...c.livre)>=r.berma-.05,parado=Math.max(...c.andaram)<=.02;
      assert.ok(inteiro||parado,onde+': nem se refez nem ficou como estava — andaram '+c.andaram.map(x=>x.toFixed(1))+' bermas '+c.livre);
      if(parado){ficou++;assert.match(c.nota,/ficam como você as deixou/,onde+': '+c.nota);}else{refez++;assert.match(c.nota,/refeitos a partir da sua edição/,onde+': '+c.nota);}
      for(const f of c.fora)if(f.ok){assert.ok(Math.min(...f.bermas)>=r.berma-.05,onde+' e linha '+f.g+': bermas '+f.bermas);assert.ok(f.face<=.35,onde+' e linha '+f.g+': talude '+f.face);}
      assert.ok(c.fora.some(f=>f.ok),onde+': nenhuma linha de fora anda — '+c.fora.map(f=>f.motivo));
    }
    assert.ok(refez>0&&ficou>0,'os dois desfechos aparecem: refez '+refez+', ficou '+ficou);
  }finally{await browser.close();}
});
test('Cava: a linha do retorno fecha junto do contorno, também quando ele é puxado para dentro',{skip:pula,timeout:60000},async()=>{
  const {browser,page,erros}=await abre();
  try{
    const r=await page.evaluate(()=>{
      // contorno com uma reentrância de 60 m; do canto P0, dentro dela, a reta só reencontra a linha do outro lado (260 m)
      const anel=[[0,0],[600,0],[600,400],[420,400],[380,340],[220,340],[180,400],[0,400]].map(q=>({x:q[0],y:q[1]})),W=10,P0={x:380-6,y:340-14},C=cumulativo(anel),s=q=>arcoMaisProximo(anel,C,q).s,
        mede=(anel,P0,u,dir)=>{const e=emendaDoRetorno(anel,P0,u,dir,W,300);return e&&{s:e.s,sobre:distAoAnel(anel,e),dentro:[.25,.5,.75].every(t=>dentroDe(anel,{x:P0.x+(e.x-P0.x)*t,y:P0.y+(e.y-P0.y)*t})),
          longe:Math.max(...[.25,.5,.75].map(t=>distAoAnel(anel,{x:P0.x+(e.x-P0.x)*t,y:P0.y+(e.y-P0.y)*t})))};};
      const reta=[[0,0],[600,0],[600,400],[0,400]].map(q=>({x:q[0],y:q[1]}));
      return {W,entalhe:mede(anel,P0,{x:-1,y:-.02},-1),simples:mede(reta,{x:300,y:386},{x:-.96,y:.28},-1)};
    });
    if(process.env.MOSTRA)console.log(JSON.stringify(r,null,1));
    assert.deepEqual(erros,[]);
    for(const [n,e] of Object.entries(r).filter(v=>v[0]!=='W')){assert.ok(e,n+': sem emenda');assert.ok(e.sobre<.01,n+': termina na linha');assert.ok(e.dentro,n+': passa por dentro');assert.ok(e.longe<=2*r.W,n+': afasta-se '+e.longe);}
    assert.ok(r.entalhe.s<=9*r.W,'a emenda é curta: '+r.entalhe.s);
  }finally{await browser.close();}
});
