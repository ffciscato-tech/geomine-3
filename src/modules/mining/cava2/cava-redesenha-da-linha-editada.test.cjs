/* Aba Cava — REDESENHAR A PARTIR DA LINHA EDITADA (21/12/2026). Pedidos: "eu quero que a possibilidade de mexer
   saia sempre correto"; "tem que sempre respeitar as linhas que eu modifiquei para ele recomeçar o desenho ou
   redesenhar a partir dali"; "não tem sentido eu fazer um degrau: como é que o caminhão vai passar de uma berma
   para outra?".
   Com o lado de fora congelado (❄) e uma rampa que parte de uma bancada, o arrasto de um vértice da linha que
   anda não transporta mais as linhas de dentro e a pista: a linha vira semente (bermas._sementes) e o que vem
   depois dela é gerado de novo. O teste confere, num desenho sintético:
     · o lado congelado sai igual, ponto a ponto; o vértice fica onde o dedo soltou;
     · a pista continua com os mesmos lances e retornos, sem estreitar, e nenhuma face fica mais apertada;
     · o desenho gravado é estável ao regen(), com e sem a fotografia (é o que a receita gera);
     · tirar bancadas e devolver (regenerar) NÃO volta ao desenho antigo: a linha editada fica onde está;
     · puxar para cima da congelada anda só até onde a berma deixa, e a nota diz que é a congelada;
     · junto da boca da rampa o vértice anda até onde ela ou a berma deixa, e nenhum vértice distante vai junto (25/12);
     · o que o redesenho não faz inteiro (ponto que é borda da rampa) segue para o modo de arrasto de antes;
     · sem lado congelado o arrasto continua no modo de antes (não passa pelo redesenho).
   Navegador (Chromium pelo Playwright) sobre dist/GeoMine.html — monte antes com
   `python3 -I -X utf8 tools/build.py`. Sem Playwright ou sem dist/ o teste é pulado. Só formas sintéticas. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const DIST=path.resolve(__dirname,'../../../../dist/GeoMine.html');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
const pular=!playwright?'Playwright não está instalado':!fs.existsSync(DIST)?'dist/GeoMine.html não foi montado (tools/build.py)':false;

test('Cava: com o lado de fora congelado, o arrasto redesenha a partir da linha editada e a regeneração seguinte a respeita',{skip:pular,timeout:420000},async()=>{
  const servidor=http.createServer((req,res)=>{res.setHeader('content-type','text/html; charset=utf-8');fs.createReadStream(DIST).pipe(res);});
  await new Promise(ok=>servidor.listen(0,'127.0.0.1',ok));
  const browser=await playwright.chromium.launch();
  try{
    const contexto=await browser.newContext({viewport:{width:1194,height:834},deviceScaleFactor:1,locale:'pt-BR'}),page=await contexto.newPage(),erros=[];
    page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept().catch(()=>{}));
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());
    await page.goto('http://127.0.0.1:'+servidor.address().port+'/');
    await page.waitForFunction(()=>window.GeoMineSessionAutosave?.state?.booted,null,{timeout:120000});
    await page.evaluate(()=>{GeoMineSessionAutosave.cancelRestore?.('teste');});
    await page.evaluate(()=>switchView('cava2'));
    await page.waitForFunction(()=>window.CCMGISCava2?.state?.ready&&CCMGISCava2.frame()?.contentWindow?.__api,null,{timeout:60000});
    await page.waitForTimeout(400);
    const r=await page.evaluate(async()=>{
      const C=CCMGISCava2,W=C.frame().contentWindow,A=W.__api,D=C.frame().contentDocument,pausa=ms=>new Promise(r=>setTimeout(r,ms));
      C.newDesign('pilha');await pausa(300);
      const o=A.objs.pilha;
      o.base=[[0,0],[150,-25],[310,-10],[450,40],[540,150],[560,290],[480,400],[330,450],[170,440],[40,380],[-40,260],[-50,110]].map(q=>({x:1000+q[0],y:2000+q[1]}));o.anc=null;
      const liga=D.getElementById('pilha_rampa_on');liga.checked=true;liga.dispatchEvent(new Event('change',{bubbles:true}));
      A.blocoAtivo='pilha';A.regen();await pausa(200);
      // a rampa parte de uma bancada (rota R1 na 3ª linha)
      const p=W.parametrosDe('pilha'),an0=A.objs.pilha.design.aneis,g=2,L=an0[an0.length-1-g].P,a=L[0],b=L[1];
      o.bermas={_rampas:{principal:false,itens:[{id:1,g,ponto:{x:a.x+(b.x-a.x)*.4,y:a.y+(b.y-a.y)*.4},opcoes:{rampaL:p.rampaL,rampaG:p.rampaG,raioMin:p.raioMin,dir:p.dir}}],proxima:2}};
      A.regen();await pausa(200);
      const linhas=()=>JSON.parse(JSON.stringify(A.objs.pilha.design.aneis.map(q=>q.P.map(v=>({x:v.x,y:v.y})))));
      const desvio=(X,Y)=>{let m=0;for(const q of X)m=Math.max(m,W.distAoAnel(Y,q));for(const q of Y)m=Math.max(m,W.distAoAnel(X,q));return m;};
      const dif=(X,Y,de=0,ate=X.length)=>{if(X.length!==Y.length)return Infinity;let m=0;for(let i=de;i<ate;i++)m=Math.max(m,desvio(X[i],Y[i]));return m;};
      const pista=()=>{const c=A.objs.pilha.design.corredores||[];let lo=Infinity;
        for(const x of c){if(x.gancho)continue;for(let i=0;i<Math.min(x.borda1.length,x.borda2.length);i++){const w=Math.hypot(x.borda1[i].x-x.borda2[i].x,x.borda1[i].y-x.borda2[i].y);if(w>.05)lo=Math.min(lo,w);}}
        return {assinatura:c.map(x=>(x.gancho?'G':'')+x.zIni+'>'+x.zFim).join(' '),lo};};
      // a face mais apertada de cada par crista/pé (distância horizontal mínima entre as duas linhas)
      const faces=()=>{const an=A.objs.pilha.design.aneis,f=[];for(let i=0;i+1<an.length;i++){if(Math.abs(an[i].z-an[i+1].z)<1e-9)continue;let m=Infinity;for(const q of an[i].P)m=Math.min(m,W.distAoAnel(an[i+1].P,q));f.push(m);}return f;};
      const set=(id,v)=>{const el=D.getElementById(id);el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));};
      const out={W:+p.rampaL,berma:+p.berma,casos:[]};
      const estado0=A.estadoAtual();

      // --- sem lado congelado: o arrasto não passa pelo redesenho
      {const an=A.objs.pilha.design.aneis,idx=an.length-1-6,q=W.alcasDoAnel('pilha',idx,true)[0];
        const res=W.arrastaEdicaoLivre('pilha',idx,null,q.si,{x:q.x,y:q.y},{x:q.x+1.5,y:q.y+1});
        out.semLado={ok:res.ok,redesenho:!!(res.redesenho||res.linhas),sementes:!!A.objs.pilha.bermas._sementes};}

      // --- lado de fora congelado
      A.aplicaEstado(estado0);A.regen();
      let an=A.objs.pilha.design.aneis;const n=an.length;
      A.sel={alvo:'pilha',idx:n-1-6,toque:{...an[n-1-6].P[0]}};
      W.alternaLadoCongelado('fora',true);
      const idx=W.planoDoLado(A.objs.pilha.design.aneis,A.sel.idx,'fora').anda,gA=n-1-idx;
      out.n=n;out.idx=idx;out.gRota=g;
      const congelado0=A.estadoAtual(),L0=linhas(),pista0=pista(),faces0=faces();
      out.pista0=pista0;
      const H=W.alcasDoAnel('pilha',idx,true);out.alcas=H.length;let boa=-1;
      const normal=q=>{const P=A.objs.pilha.design.aneis[idx].P,i=P.findIndex(v=>Math.hypot(v.x-q.x,v.y-q.y)<1e-9),m=P.length;
        let ia=(i+m-1)%m,ib=(i+1)%m;for(let c=0;c<m&&Math.hypot(P[ia].x-q.x,P[ia].y-q.y)<1e-6;c++)ia=(ia+m-1)%m;for(let c=0;c<m&&Math.hypot(P[ib].x-q.x,P[ib].y-q.y)<1e-6;c++)ib=(ib+1)%m;
        let tx=P[ib].x-P[ia].x,ty=P[ib].y-P[ia].y;const l=Math.hypot(tx,ty)||1,s=W.areaAssinada(P)>0?1:-1;return {x:ty/l*s,y:-tx/l*s};};   // para fora do anel
      for(let h=0;h<H.length;h+=3){
        A.aplicaEstado(congelado0);A.regen();
        const q=W.alcasDoAnel('pilha',idx,true)[h];if(!q)continue;
        const nrm=normal(q),para={x:q.x-nrm.x*3,y:q.y-nrm.y*3};          // 3 m para dentro: afasta da congelada
        let res;try{res=W.arrastaEdicaoLivre('pilha',idx,'fora',q.si,{x:q.x,y:q.y},para);}catch(e){res={ok:false,motivo:'EXC '+e.message};}
        const c={h,ok:!!res.ok,completo:!!res.completo,redesenho:!!(res.redesenho||res.linhas),motivo:res.motivo||null,naRampa:res.naRampa||0};
        if(res.ok&&c.redesenho){
          const L1=linhas(),P1=L1[idx];
          c.congelado=dif(L0,L1,idx+1);                                   // linhas de fora: iguais
          c.vertice=res.completo?Math.min(...P1.map(v=>Math.hypot(v.x-para.x,v.y-para.y))):0;
          c.moveu=dif(L0,L1,0,idx+1);
          const pi=pista();c.pista=pi.assinatura===pista0.assinatura;c.lo=pi.lo;
          const f1=faces();c.face=Math.min(...f1.map((v,i)=>v-faces0[i]));
          c.semente=Object.keys(A.objs.pilha.bermas._sementes?.linhas||{}).length>0;
          A.regen();c.regen=dif(L1,linhas());
          delete A.objs.pilha.bermas._edicaoLivre;A.regen();c.semFoto=dif(L1,linhas());
        }
        if(c.completo&&c.redesenho&&boa<0)boa=h;
        out.casos.push(c);
      }

      // --- a regeneração seguinte parte da linha editada: tira duas bancadas e devolve
      A.aplicaEstado(congelado0);A.regen();
      {const q=W.alcasDoAnel('pilha',idx,true)[Math.max(0,boa)],nrm=normal(q),para={x:q.x-nrm.x*4,y:q.y-nrm.y*4};
        const res=W.arrastaEdicaoLivre('pilha',idx,'fora',q.si,{x:q.x,y:q.y},para);
        const L1=linhas(),nb=+D.getElementById('pilha_nb').value;
        set('pilha_nb',nb-2);A.regen();await pausa(100);
        const menos=linhas();
        set('pilha_nb',nb);A.regen();await pausa(100);
        const L2=linhas();
        out.regenera={ok:!!res.ok,redesenho:!!(res.redesenho||res.linhas),nb,linhasMenos:menos.length,
          editada:L2.length===L1.length?desvio(L1[idx],L2[idx]):Infinity,tudo:dif(L1,L2),doOriginal:L2.length===L0.length?desvio(L0[idx],L2[idx]):Infinity};}

      // --- para cima da congelada: anda só o que a berma deixa
      A.aplicaEstado(congelado0);A.regen();
      {const q=W.alcasDoAnel('pilha',idx,true)[Math.max(0,boa)],nrm=normal(q),d=3*out.berma,para={x:q.x+nrm.x*d,y:q.y+nrm.y*d};
        const res=W.arrastaEdicaoLivre('pilha',idx,'fora',q.si,{x:q.x,y:q.y},para);
        const Lf=linhas(),anda=Lf[idx],fixa=Lf[idx+1];
        out.encosta={ok:!!res.ok,completo:!!res.completo,andou:res.andou,motivo:res.motivo||null,congelado:res.ok?dif(L0,Lf,idx+1):0,
          // a linha que anda continua por dentro da congelada, e a berma que sobra entre as duas
          fora:anda.filter(v=>!W.dentroDe(fixa,v)&&W.distAoAnel(fixa,v)>1e-6).length,sobra:Math.min(...anda.map(v=>W.distAoAnel(fixa,v))),
          bermaAntes:Math.min(...L0[idx].map(v=>W.distAoAnel(L0[idx+1],v)))};}

      // --- junto da boca da rampa: para onde a rampa ou a berma mandarem, e nenhum vértice distante vai junto
      out.boca=[];
      for(const h of [0,1])for(const d of [3,3*out.berma]){
        A.aplicaEstado(congelado0);A.regen();
        const X=W.alcasDoAnel('pilha',idx,true).map(q=>({x:q.x,y:q.y,si:q.si})),q=X[X.findIndex(v=>v.si===2)-1+h],nrm=normal(q);   // o canto da boca e o vértice 2
        const res=W.arrastaEdicaoLivre('pilha',idx,'fora',q.si,{x:q.x,y:q.y},{x:q.x+nrm.x*d,y:q.y+nrm.y*d}),Y=linhas()[idx];
        out.boca.push({h,d,ok:!!res.ok,andou:res.andou,longe:X.filter(v=>Math.hypot(v.x-q.x,v.y-q.y)>40).map(v=>Math.min(...Y.map(w=>Math.hypot(w.x-v.x,w.y-v.y)))).filter(m=>m>.2)});   // (o canto do pé medido da rampa se ajeita com ela: até 20 cm)
      }
      return out;
    });
    if(process.env.MOSTRA)console.log(JSON.stringify(r));
    assert.deepEqual(erros,[],'erros de página: '+erros.join(' | '));
    assert.equal(r.semLado.ok,true,'sem lado congelado o arrasto continua valendo');
    assert.equal(r.semLado.redesenho,false,'sem lado congelado o arrasto não passa pelo redesenho');
    assert.equal(r.semLado.sementes,false,'sem lado congelado nenhuma semente é gravada');
    const feitos=r.casos.filter(c=>c.ok&&c.redesenho);
    assert.ok(r.casos.length>=4,'alças testadas: '+r.casos.length);
    assert.ok(feitos.filter(c=>c.completo).length>=3,'arrastos inteiros pelo redesenho: '+feitos.filter(c=>c.completo).length+' de '+r.casos.length);
    // o que o redesenho não faz (ponto que é borda da rampa) segue para o modo de antes: não é recusa nova
    for(const c of r.casos)assert.ok(!/^EXC/.test(c.motivo||''),'alça '+c.h+': '+c.motivo);
    for(const c of feitos){
      const onde='alça '+c.h+': ';
      assert.ok(c.congelado<=1e-5,onde+'o lado congelado mudou '+c.congelado+' m');
      // o ponto em que a rampa encosta na linha não tem lugar próprio: a medida da rampa manda nele (23/12/2026)
      if(!c.naRampa)assert.ok(c.vertice<=.11,onde+'o vértice ficou a '+c.vertice+' m de onde o dedo soltou');
      if(c.completo)assert.ok(c.moveu>.5,onde+'a linha não andou');
      assert.ok(c.pista,onde+'a rampa perdeu um lance ou um retorno');
      assert.ok(c.lo>=Math.min(r.pista0.lo,r.W)-.3,onde+'a pista estreitou para '+c.lo+' m');
      assert.ok(c.face>=-.02,onde+'uma face ficou '+(-c.face)+' m mais apertada');
      assert.ok(c.semente,onde+'a linha editada não ficou gravada como semente');
      assert.ok(c.regen<=1e-6,onde+'o regen mudou o desenho '+c.regen+' m');
      // junto da rampa o arrasto ainda abre os centímetros que faltam no talude; sem a fotografia eles voltam até o próximo arrasto
      assert.ok(c.semFoto<=.35,onde+'sem a fotografia a receita não devolve o mesmo desenho ('+c.semFoto+' m)');
    }
    assert.ok(r.regenera.ok&&r.regenera.redesenho,'o arrasto antes de regenerar: '+JSON.stringify(r.regenera));
    assert.ok(r.regenera.linhasMenos<r.n,'tirar bancadas tira linhas');
    assert.ok(r.regenera.editada<=1e-6,'depois de tirar e devolver bancadas a linha editada saiu do lugar '+r.regenera.editada+' m');
    assert.ok(r.regenera.tudo<=.35,'depois de tirar e devolver bancadas o desenho mudou '+r.regenera.tudo+' m');
    assert.ok(r.regenera.doOriginal>1,'a regeneração voltou ao desenho de antes da edição');
    assert.equal(r.encosta.completo,false,'três bermas para cima da congelada não cabem');
    for(const c of r.boca){const onde=`junto da boca da rampa (${c.h}), ${c.d} m`;assert.ok(c.ok,onde);assert.deepEqual(c.longe,[],onde+': vértice distante andou');assert.ok(c.andou>1,onde+': andou '+c.andou);}
    assert.ok(r.boca[1].andou>3,'a rampa não para o vértice antes da berma: andou '+r.boca[1].andou);
    assert.match(r.encosta.motivo||'',/congelada/,'a nota diz que é a linha congelada: '+r.encosta.motivo);
    assert.ok(r.encosta.congelado<=1e-5,'o lado congelado mudou ao encostar');
    // (um vértice de canto anda mais que a largura da berma antes de encostar: o que vale é a linha não passar da congelada)
    assert.equal(r.encosta.fora,0,'a linha passou da congelada em '+r.encosta.fora+' ponto(s)');
    assert.ok(r.encosta.sobra>=-1e-6,'berma negativa: '+r.encosta.sobra);
    if(r.encosta.ok)assert.ok(r.encosta.andou<3*r.berma-.5,'andou '+r.encosta.andou+' m dos '+3*r.berma+' m pedidos');
  }finally{await browser.close();await new Promise(ok=>servidor.close(ok));}
});
