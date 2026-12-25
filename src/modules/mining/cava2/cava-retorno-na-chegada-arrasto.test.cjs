/* Aba Cava — arrasto com o retorno na chegada da rampa (24/12/2026, "depois que eu congelo uma linha, eu não consigo
   movimentar mais nenhum vértice no interior dela"). O bloco de cima começa com o retorno na chegada da rampa do bloco
   de baixo. A conta do arrasto esquecia esse retorno: o desenho refeito não era o da tela, e nenhum vértice dos dois
   blocos andava; os vértices das linhas também tinham número trocado (o arco entra no contorno). Numa pilha e numa cava
   sintéticas, sem nada congelado e com uma linha congelada em cada bloco:
     · os vértices das linhas de dentro (e das outras) andam, e a congelada fica exatamente onde estava;
     · talude, pista e retorno continuam na medida, e o retorno na chegada continua no desenho;
     · recalcular, reabrir e desfazer devolvem o mesmo desenho;
     · o número de cada vértice é o do limite desenhado, e apagar um vértice apaga aquele;
     · o desenho com retorno também na última cota aceita o arrasto com linha congelada, também na linha do topo.
   Motor isolado no Chromium pelo Playwright; sem Playwright o teste é pulado. Só formas sintéticas. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
let playwright=null;try{playwright=require(process.env.GEOMINE_PLAYWRIGHT||'playwright');}catch(_){}
for(const tipo of ['pilha','cava'])test('Cava: arrasto com o retorno na chegada da rampa — '+tipo,{skip:playwright?false:'Playwright não está instalado',timeout:240000},async()=>{
  const browser=await playwright.chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:1100,height:800}}),erros=[];page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept().catch(()=>{}));
    await page.setContent(fs.readFileSync(path.join(__dirname,'cava-pilha-v106.html'),'utf8'),{waitUntil:'load'});
    await page.addScriptTag({path:path.join(__dirname,'../../../vendor/clipper.js')});
    await page.waitForFunction(()=>typeof arrastaEdicaoLivre==='function'&&window.__api);
    const r=await page.evaluate(tipo=>{
      const k=tipo,b=k+'#1',campo=(id,v)=>{const e=document.getElementById(id);if(e.type==='checkbox')e.checked=v;else e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));};
      const limite=[[0,120],[20,420],[180,620],[430,660],[620,520],[650,260],[480,40],[190,0]].map(v=>({x:1000+v[0],y:2000+v[1]}));
      Object.assign(objs[k],{base:limite,anc:null,bermas:{},retornos:[],design:null});blocoAtivo=k;
      campo(k+'_nb',8);campo(k+'_berma',6);campo(k+'_face',tipo==='pilha'?33:60);campo(k+'_rampa_larg',10);campo(k+'_rampa_raio',5);campo(k+'_rampa_on',true);regen();
      const an0=objs[k].design.aneis,niveis=[...new Set(an0.map(a=>a.z))].sort((x,y)=>Math.abs(x)-Math.abs(y));
      sel={alvo:k,idx:an0.findIndex(a=>a.z===niveis[tipo==='pilha'?5:4])};limiteDeLinhaExistente(null);objs[b].solto=1;regen();
      const c0=objs[k].design.corredores.findLast(c=>!c.gancho);alternaRetornoNaChegada({k,c:c0});defineTool('editar');sel=null;
      const tem=()=>objs[b].design.corredores.some(c=>c.retornoNaChegada),blocos=[k,b],linhas=()=>Object.fromEntries(blocos.map(a=>[a,objs[a].design.aneis.map(L=>L.P.map(q=>({x:q.x,y:q.y})))]));
      const difere=X=>Math.max(...blocos.flatMap(a=>objs[a].design.aneis.map((L,i)=>desvioEntreLinhas(L.P,X[a][i])))),nuas=a=>{linhasDaTela(a);return objs[a].design.aneis.map(L=>linhaSemRampa(L).map(q=>({x:q.x,y:q.y})));};
      const medida=()=>Math.max(...blocos.map(a=>{const p=parametrosDe(a),d=objs[a].design;return Math.max(faltaNasFaces(d,p)?.falta||0,rampaForaDaMedida(d,p,k).falta);}));
      const E0=__api.estadoAtual(),out={tem:tem(),nota:document.getElementById('cv_nota')?.textContent,medida0:medida(),blocos:blocos.map(a=>objs[a].design.aneis.length),casos:[]};
      // o número do vértice da linha é o do limite desenhado
      out.numeros=objs[b].design.aneis.at(-1).P.filter(q=>q.si!=null).map(q=>Math.hypot(q.x-objs[b].base[q.si].x,q.y-objs[b].base[q.si].y)).reduce((m,x)=>Math.max(m,x),0);
      out.semNumero=objs[b].base.filter(q=>objs[b].design.aneis.at(-1).P.some(v=>v.si==null&&Math.hypot(v.x-q.x,v.y-q.y)<1e-3)).length;out.doArco=objs[b].design.aneis.at(-1).P.filter(q=>q.si==null).length;
      const congela=(a,idx)=>{const t=fixaAnel(a,idx,false);delete t.nova;t.fixaPeloLado=true;gravaEdicaoLivre(a,true,true);regen();};
      const puxa=(cong,a,g,h,D)=>{aplicaEstado(E0);regen();if(cong)congela(...cong);const E=__api.estadoAtual(),X=linhas(),N=cong?nuas(cong[0])[cong[1]]:null,idx=objs[a].design.aneis.length-1-g,H=objs[a].design.aneis[idx].P.filter(q=>q.si!=null),q=H[h%H.length],L=objs[a].design.aneis[idx].P;
        const cx=L.reduce((s,v)=>s+v.x,0)/L.length,cy=L.reduce((s,v)=>s+v.y,0)/L.length,l=Math.hypot(q.x-cx,q.y-cy);
        const R=arrastaEdicaoLivre(a,idx,null,q.si,{x:q.x,y:q.y},{x:q.x+(q.x-cx)/l*D,y:q.y+(q.y-cy)/l*D},null,null);
        const c={onde:[cong?'congelada '+cong.join('/'):'livre',a,g,h,D].join(' '),ok:!!R.ok,andou:+(R.andou||0).toFixed(2),motivo:R.motivo||null,linha:+desvioEntreLinhas(objs[a].design.aneis[idx].P,X[a][idx]).toFixed(2),medida:+medida().toFixed(3),tem:tem()};
        if(cong)c.parada=+desvioEntreLinhas(nuas(cong[0])[cong[1]],N).toFixed(3);
        if(R.ok){const Y=linhas();regen();c.recalcula=+difere(Y).toFixed(3);const F=__api.estadoAtual();aplicaEstado(F);regen();c.reabre=+difere(Y).toFixed(3);aplicaEstado(E);regen();c.desfaz=+difere(X).toFixed(3);}
        out.casos.push(c);};
      const nk=objs[k].design.aneis.length,nb=objs[b].design.aneis.length;
      for(const [h,D] of [[1,4],[5,-4]]){puxa(null,k,3,h,D);puxa(null,b,3,h,D);}
      for(const [h,D] of [[2,3],[6,-3]]){puxa([k,nk-1-4],k,6,h,D);puxa([k,nk-1-4],b,2,h,D);puxa([b,nb-1-2],b,4,h,D);puxa([b,nb-1-2],b,5,h+1,D);}
      // apagar o vértice 3 pela linha de dentro tira o vértice 3 do limite
      aplicaEstado(E0);regen();const antes=objs[b].base.map(q=>({x:q.x,y:q.y})),i3=nb-1-1,A=objs[b].design.aneis[i3],v=A.P.findIndex(q=>q.si===3),W=A.P.filter((_,i)=>i!==v);
      const d=v<0?{ok:false,motivo:'sem vértice'}:arrastaEdicaoLivre(b,i3,null,null,{x:0,y:0},{x:0,y:0},null,W);
      out.apaga={ok:!!d.ok,motivo:d.motivo||null,faltou:antes.map((q,i)=>objs[b].base.some(w=>Math.hypot(w.x-q.x,w.y-q.y)<1e-3)?-1:i).filter(i=>i>=0)};
      // retorno na última cota do bloco: uma linha a mais por dentro
      aplicaEstado(E0);regen();const u=objs[b].design.corredores.findLast(c=>!c.gancho),m=u.centro[Math.floor(u.centro.length/2)];objs[b].retornos=[{x:m.x,y:m.y}];regen();
      const E1=__api.estadoAtual(),ne=objs[b].design.aneis.length;out.ultimo={gancho:objs[b].design.corredores.at(-1).gancho?1:0,aneis:ne,casos:[]};
      for(const [g,h,D] of [[4,2,3],[5,7,-3]]){aplicaEstado(E1);regen();congela(b,ne-1-2);const N=nuas(b)[ne-3],idx=ne-1-g,H=alcasDoAnel(b,idx,true),q=H[h%H.length],R=arrastaEdicaoLivre(b,idx,null,q.si,{x:q.x,y:q.y},{x:q.x+D,y:q.y},null,null);
        out.ultimo.casos.push({g,h,ok:!!R.ok,andou:+(R.andou||0).toFixed(2),motivo:R.motivo||null,parada:+desvioEntreLinhas(nuas(b)[ne-3],N).toFixed(3),medida:+medida().toFixed(3)});}
      // a linha do topo (só o retorno a cria), com a face de baixo dela congelada: anda, e "movido" só quando algo andou
      out.topo={n:0,andou:0,semNada:0,parada:0,medida:0,motivos:[]};
      aplicaEstado(E1);regen();congela(b,1);const E2=__api.estadoAtual(),nt=alcasDoAnel(b,0,true).length;
      for(let i=0;i<nt;i+=2){aplicaEstado(E2);regen();const N=nuas(b),q=alcasDoAnel(b,0,true)[i],L=objs[b].design.aneis[0].P.map(v=>({x:v.x,y:v.y})),cx=L.reduce((s,v)=>s+v.x,0)/L.length,cy=L.reduce((s,v)=>s+v.y,0)/L.length,l=Math.hypot(q.x-cx,q.y-cy);
        const R=arrastaEdicaoLivre(b,0,null,q.si,{x:q.x,y:q.y},{x:q.x-(q.x-cx)/l*2,y:q.y-(q.y-cy)/l*2},null,null),foi=desvioEntreLinhas(objs[b].design.aneis[0].P,L);
        out.topo.n++;if(R.ok&&foi>.3)out.topo.andou++;if(R.ok&&R.andou>.5&&foi<.02)out.topo.semNada++;if(!R.ok)out.topo.motivos.push(R.motivo);
        const Z=nuas(b);for(const g of [1,2])out.topo.parada=Math.max(out.topo.parada,desvioEntreLinhas(Z[g],N[g]));out.topo.medida=Math.max(out.topo.medida,medida());}
      return out;
    },tipo);
    if(process.env.MOSTRA)console.log(r.casos.map(c=>JSON.stringify(c)).join('\n')+'\n'+JSON.stringify({...r,casos:0}));
    assert.deepEqual(erros,[]);
    assert.ok(r.tem,'o desenho de partida não tem o retorno na chegada');assert.ok(r.numeros<1e-3,'número de vértice trocado: '+r.numeros+' m');assert.equal(r.semNumero,0,'vértices do limite sem número');assert.ok(r.doArco>=5,'o arco não está na linha');
    for(const c of r.casos){
      assert.ok(c.ok&&c.andou>.5&&c.linha>.3,c.onde+': andou '+c.andou+' — '+c.motivo);assert.ok(c.tem,c.onde+': o retorno na chegada sumiu');assert.ok(c.medida<=Math.max(.35,r.medida0+.12),c.onde+': fora da medida '+c.medida);
      if('parada' in c)assert.ok(c.parada<=.05,c.onde+': a congelada andou '+c.parada);
      for(const f of ['recalcula','reabre','desfaz'])assert.ok(c[f]<=.02,c.onde+': '+f+' muda o desenho '+c[f]+' m');
    }
    assert.ok(r.apaga.ok,'apagar: '+r.apaga.motivo);assert.deepEqual(r.apaga.faltou,[3]);
    for(const c of r.ultimo.casos){assert.ok(c.ok&&c.andou>.5,'retorno na última cota '+c.g+': '+c.motivo);assert.ok(c.parada<=.05,'retorno na última cota: a congelada andou '+c.parada);}
    assert.ok(r.topo.andou>=.5*r.topo.n,'linha do topo com a face de baixo congelada: '+r.topo.andou+' de '+r.topo.n+' vértices andam — '+r.topo.motivos.join(' ; '));assert.equal(r.topo.semNada,0,'diz "movido" sem nada andar');assert.ok(r.topo.parada<=.05,'linha do topo: a congelada andou '+r.topo.parada);assert.ok(r.topo.medida<=Math.max(.35,r.medida0+.12),'linha do topo: fora da medida '+r.topo.medida);
  }finally{await browser.close();}
});
