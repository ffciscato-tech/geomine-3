/* Correções de 24/12/2026 na página montada: volume por bancada, seleção depois do desfazer,
   Limpeza de duplicatas, cotas da linha 3D nas edições e camada em WGS84/UTM ao reabrir.
   Só formas sintéticas.
     node --test validation/bancadas-selecao-limpeza-cotas.browser.test.cjs */
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium}=require('playwright');
const DIST=path.resolve(__dirname,'../dist/GeoMine.html');
let servidor,browser,page;
test.before(async()=>{
  servidor=http.createServer((q,r)=>{r.setHeader('content-type','text/html; charset=utf-8');fs.createReadStream(DIST).pipe(r);});
  await new Promise(ok=>servidor.listen(0,'127.0.0.1',ok));
  browser=await chromium.launch();page=await browser.newPage({viewport:{width:1400,height:900}});
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());
  await page.goto('http://127.0.0.1:'+servidor.address().port+'/');
  await page.waitForFunction(()=>window.GeoMineSessionAutosave?.state?.booted,null,{timeout:120000});
  await page.evaluate(()=>{
    S.workCRS='EPSG:31982';S.setBase('Sem fundo');
    window.nova=(nome,gtype,features,extra={})=>addLayer({name:nome,gtype,crs:S.workCRS,features,fields:[{name:'nome',type:'C'}],...extra});
    window.zera=()=>{S.layers.slice().forEach(L=>{L.locked=false;deleteVectorLayer(L,{semPergunta:true});});S.rasters.slice().forEach(r=>deleteRaster(r));S.undo.length=0;S.selFeat=null;ED.sel=null;S.msel.items=[];};
    window.nomes=L=>L.features.map(f=>f.props.nome).join('');
    window.seleciona=(L,idx)=>{edSelecionar({L,idx,f:L.features[idx]},true);highlightSel();};
    window.lin=(x,nome,zg)=>({geom:[[500000+x,7400000],[500000+x,7400100]],props:{nome},...(zg?{zg}:{})});
    window.copia=v=>JSON.parse(JSON.stringify(v));
    document.getElementById('limTol').value='0.01';document.getElementById('limEsc').value='todas';
  });
});
test.after(async()=>{await browser?.close();servidor?.close();});
const na=(fn,arg)=>page.evaluate(fn,arg);

test('bancadas: as cotas cobrem do fundo ao topo do corpo nos dois modos',async()=>{
  const r=await na(()=>{
    const soma=(n,zb,zt)=>{let v=0;for(let k=1;k<n.length;k++)for(let i=0;i<zb.length;i++)v+=Math.max(0,Math.min(zt[i],n[k])-Math.max(zb[i],n[k-1]));return v;},
      zb=[899.5,905,930,930.1,940.2],zt=[960,955,960,940,941],zmin=899.5,zmax=960,total=zb.reduce((s,z,i)=>s+zt[i]-z,0),out=[];
    for(const o of [{modo:'auto',pracas:[930,940]},{modo:'auto',pracas:[900,930]},{modo:'manual',H:15,z0:925},{modo:'manual',H:15,z0:NaN},{modo:'manual',H:15,z0:1200},{modo:'manual',H:7.5,z0:100},{modo:'manual',H:10,z0:900}]){
      const q=relNiveis({...o,zmin,zmax});out.push({o,...q,falta:soma(q.niveis,zb,zt)-total,ordem:q.niveis.every((z,i)=>!i||z>q.niveis[i-1])});}
    return {out,padrao:document.getElementById('relZ0').value};
  });
  for(const q of r.out){assert.ok(Math.abs(q.falta)<1e-9,JSON.stringify(q));assert.ok(q.ordem);assert.ok(q.niveis.length<20);}
  assert.deepEqual(r.out[0].niveis,[899.5,930,940,960]);assert.equal(r.out[0].fundo,true);
  assert.deepEqual(r.out[1].niveis,[899.5,930,960],'praça a 0,5 m do fundo é o próprio fundo');assert.equal(r.out[1].fundo,false);
  assert.deepEqual(r.out[2].niveis,[899.5,910,925,940,955,970]);
  assert.equal(r.padrao,'','a cota da praça de fundo não nasce com um número de outro projeto');
});

test('Delete depois do Ctrl+Z apaga a feição destacada',async()=>{
  const r=await na(()=>{
    zera();const o={},L=nova('Ruas','line',[lin(0,'A'),lin(50,'B'),lin(100,'C'),lin(150,'D')]);
    S.selFeat={layer:L,layerId:L.id,idx:0};apagarSelecao(S.selFeat,true);
    seleciona(L,1);doUndo();o.sel=[S.selFeat.idx,ED.sel.idx,L.features[S.selFeat.idx].props.nome];
    apagarSelecao(S.selFeat,true);o.ficam=nomes(L);doUndo();o.volta=nomes(L);
    // várias de uma vez, e a seleção múltipla
    S.msel.items=[0,1].map(idx=>({layerId:L.id,idx}));mselDelete();
    S.msel.items=[{layerId:L.id,idx:1}];S.selFeat=null;ED.sel=null;doUndo();o.multi=S.msel.items.map(q=>L.features[q.idx].props.nome);S.msel.items=[];
    // a feição selecionada é a que o Ctrl+Z tira: não sobra seleção apontando para a vizinha
    const f=lin(200,'E');L.features.push(f);undoPush({t:'feat',L,feat:f});L.features.push(lin(250,'F'));seleciona(L,4);doUndo();
    o.sumiu=[S.selFeat,ED.sel];o.fim=nomes(L);
    // e o Editor apaga a feição certa mesmo que a posição guardada esteja velha
    seleciona(L,3);ED.sel.idx=0;edApagarFeicao();o.editor=nomes(L);return o;
  });
  assert.deepEqual(r.sel,[2,2,'C']);assert.equal(r.ficam,'ABD');assert.equal(r.volta,'ABCD');
  assert.deepEqual(r.multi,['D']);assert.deepEqual(r.sumiu,[null,null]);assert.equal(r.fim,'ABCDF');assert.equal(r.editor,'ABCF');
});

test('Limpeza: só o que é igual em posição, cota e atributos; Ctrl+Z devolve tudo de uma vez',async()=>{
  const r=await na(()=>{
    zera();const o={},p=(x,props,zg)=>({geom:[500000+x,7400000],props,...(zg?{zg}:{})}),acha=(a,L)=>a.porCamada.find(q=>q.L===L);
    const conv=nova('Converter','point',[0,20,40,60,80].map(x=>p(x,{nome:'Q'})));
    const furos=nova('Furos','point',[0,5,10].map(de=>({geom:[[500100,7400100]],props:{nome:'F1',de}})));
    const cotas=nova('Cotas','line',[lin(0,'k',[800,800]),lin(0,'k',[810,810]),lin(0,'k',[800,800])]);
    const muitas=nova('Muitas','point',Array.from({length:50},(_,i)=>({geom:[[500100+(i<10?i*10:0),7400900]],props:{nome:'P',FID:i}})));
    const vert=nova('Vertices','line',[{geom:[[500100,7400100],[500100,7400100],[500200,7400100],[500200,7400100],[500300,7400100]],zg:[800,800,850,870,900],props:{nome:'v'}}]);
    const gelo=nova('Congelada','line',[lin(300,'x'),lin(300,'x')]);gelo.locked=true;
    const a=limAnalisa();
    o.dup=[conv,furos,cotas,muitas].map(L=>acha(a,L)?.dup.length||0);o.vrem=acha(a,vert).vrem;
    o.parecidas=a.parecidas.map(q=>[q.L.name,q.n]);o.travadas=a.travadas.map(q=>[q.L.name,q.dup.length]);
    const antes=copia(S.layers.map(L=>L.features));seleciona(cotas,1);
    limAplica(a);
    o.depois=[conv,furos,cotas,muitas,gelo].map(L=>L.features.length);o.v=[vert.features[0].geom.length,vert.features[0].zg];
    o.pilha=S.undo.length;o.sel=cotas.features[S.selFeat.idx].zg[0];
    vert.features[0].geom[0][0]+=7;                         // edição depois da Limpeza não pode sujar o que o Ctrl+Z devolve
    doUndo();o.igual=JSON.stringify(S.layers.map(L=>L.features))===JSON.stringify(antes);o.selVolta=S.selFeat.idx;
    return o;
  });
  assert.deepEqual(r.dup,[0,0,1,40]);assert.equal(r.vrem,1,'degrau na mesma posição (850 e 870) não é repetido');
  assert.deepEqual(r.parecidas.sort(),[['Cotas',1],['Furos',2]]);assert.deepEqual(r.travadas,[['Congelada',1]]);
  assert.deepEqual(r.depois,[5,3,2,10,2]);assert.deepEqual(r.v,[4,[800,850,870,900]]);
  assert.equal(r.pilha,1);assert.equal(r.sel,810);assert.equal(r.igual,true);assert.equal(r.selVolta,1);
});

test('Limpeza: camada e superfície só saem quando o conteúdo é o mesmo; graus não viram metros',async()=>{
  const r=await na(()=>{
    zera();const o={},pts=n=>Array.from({length:60},(_,i)=>({geom:[[500000+i,7400000+(i===55?n:0)]],props:{nome:'p'}}));
    nova('L1','point',pts(0));nova('L1 cópia','point',pts(0));nova('L1 parecida','point',pts(9));nova('Vazia 1','line',[]);nova('Vazia 2','line',[]);
    const sup=(nome,dz)=>{const nc=20,nr=20,z=Float32Array.from({length:400},(_,i)=>i===7?NaN:800+i%20+dz);
      addProjectRaster({id:rid++,name:nome,crs:S.workCRS,d:{nc,nr,cs:5,csy:5,xll:500000,yll:7400000,z,crs:S.workCRS,native:true,resampled:1,srcDims:[nc,nr]},visible:true,overlay:null,dispFull:true,style:{mode:'hipso',opacity:1}});};
    sup('Topo',0);sup('Fundo',-10);sup('Topo cópia',0);
    const a=limAnalisa();o.cam=a.camDup.map(g=>g.map(L=>L.name));o.ras=a.rasDup.map(g=>g.map(q=>q.name));
    const nomesDe=()=>[S.layers.map(L=>L.name).sort(),S.rasters.map(q=>q.name).sort()],antes=nomesDe();
    S.stack=S.stack.slice().sort((p,q)=>(p+'x').split('').reverse().join('')<(q+'x').split('').reverse().join('')?-1:1);refreshUI();const arvore=S.stack.join();
    limAplica(a);o.ficam=nomesDe();o.pilha=S.undo.filter(q=>q.t==='limpeza').length;doUndo();o.volta=JSON.stringify(nomesDe())===JSON.stringify(antes);o.arvore=S.stack.join()===arvore;
    zera();S.workCRS='EPSG:4674';
    const g=(x,y)=>toWGS('EPSG:31982',500000+x,7400000+y),L=addLayer({name:'geo',gtype:'line',crs:'EPSG:4674',fields:[],features:[{geom:Array.from({length:20},(_,i)=>g(i*50,i%2*200)),props:{}},{geom:Array.from({length:20},(_,i)=>g(i*50+90,i%2*200)),props:{}}]});
    const b=limAnalisa();o.graus=[b.totF,b.totV,L.crs];S.workCRS='EPSG:31982';return o;
  });
  assert.deepEqual(r.cam.map(g=>g.sort()),[['L1','L1 cópia']]);assert.deepEqual(r.ras.map(g=>g.sort()),[['Topo','Topo cópia']]);
  assert.deepEqual(r.ficam.map(l=>l.length),[4,2]);assert.ok(['L1 parecida','Vazia 1','Vazia 2'].every(n=>r.ficam[0].includes(n))&&r.ficam[1].includes('Fundo'));
  assert.equal(r.pilha,1);assert.equal(r.volta,true);assert.equal(r.arvore,true,'a ordem da árvore, que é a de desenho, também volta');assert.deepEqual(r.graus,[0,0,'EPSG:4674']);
});

test('linha 3D: aparar, estender, inverter, Δz e as edições do Editor mantêm a cota de cada vértice',async()=>{
  const r=await na(()=>{
    zera();const o={},z=f=>f.zg.map(v=>+v.toFixed(3)),
      eixo=(extra={})=>({geom:[0,30,150,450].map(x=>[500150+x,7400300]),zg:[800,850,810,870],props:{nome:'e'},...extra}),
      L=nova('Eixo','line',[eixo(),{geom:[[500000,7400300],[500100,7400300],[500200,7400300],[500300,7400300]],zg:[800,810,820,830],props:{nome:'c'}}]),
      R=nova('Ref','line',[{geom:[[500400,7400200],[500400,7400400]],props:{nome:'r'}},{geom:[[500250,7400200],[500250,7400400]],props:{nome:'s'}}]);
    const [f,c]=L.features,faz=(nome,fn,q=f)=>{const antes=JSON.stringify([q.geom,q.zg]);S.undo.length=0;fn();const d={zg:z(q),n:q.geom.length};doUndo();d.volta=JSON.stringify([q.geom,q.zg])===antes;o[nome]=d;};
    const cad=(ref,ponta)=>{seleciona(L,1);S.cadRef={layerId:R.id,idx:ref};document.getElementById('cadEnd').value=ponta;};
    faz('estender',()=>{cad(0,'fim');cadExtend();},c);
    faz('apararFim',()=>{cad(1,'fim');cadTrim();},c);
    faz('apararInicio',()=>{cad(1,'ini');cadTrim();},c);
    faz('inverterCad',()=>{cad(0,'fim');cadReverse();},c);
    faz('inverterEd',()=>{seleciona(L,0);edInverter();});
    document.getElementById('edPdz').value='5';
    faz('dzFeicao',()=>{seleciona(L,0);edDeltaZ(true);});
    faz('dzVertice',()=>{seleciona(L,0);ED.vi=1;edDeltaZ(false);});
    faz('apagarPonta',()=>{seleciona(L,0);ED.vi=0;edApagarSegmento();});
    seleciona(L,0);ED.vi=1;S.undo.length=0;edApagarSegmento();o.partida=[z(f),z(L.features.at(-1))];doUndo();L.features.pop();
    // qualquer edição que mude a quantidade de vértices: a cota volta ao seu vértice pelo traçado anterior
    faz('porTracado',()=>{seleciona(L,0);edSnapshot('teste');edAplicar([[[500150,7400300],[500165,7400300],[500180,7400300],[500300,7400300],[500600,7400300]]]);});
    const M=nova('Partes','line',[{multi:true,geom:[[[500000,7400000],[500100,7400000],[500200,7400000]],[[500000,7400050],[500100,7400050]]],zg:[[1,9,3],[70,80]],props:{nome:'m'}}]),m=M.features[0];
    seleciona(M,0);edInverter();o.partes=copia(m.zg);edDeltaZ(true);o.partesDz=copia(m.zg);
    const F=nova('Fechada','line',[{geom:[[0,0],[10,0],[10,10],[0,0]].map(([x,y])=>[500000+x,7400000+y]),zg:[100,110,120,100],props:{nome:'f'}}]);
    seleciona(F,0);ED.vi=0;edDeltaZ(false);o.fecho=z(F.features[0]);
    const P=nova('Pontos','point',[{geom:[[500000,7400000]],zg:[812],props:{nome:'p'}},{geom:[500010,7400000],props:{nome:'q',COTA:700}},{geom:[[500020,7400000]],props:{nome:'s'}}]);
    P.features.forEach((q,i)=>{seleciona(P,i);ED.vi=0;edDeltaZ(true);});o.pontos=P.features.map(q=>pointGeomZ(q));
    // lacuna no meio da lista: quem tem cota não muda
    o.lacuna=resolveFeatureZRing({zg:[800,null,810,870,null]},[[0,0],[10,0],[40,0],[50,0],[60,0]],0,false,false);
    return o;
  });
  const quer={estender:[800,810,820,830,840],apararFim:[800,810,820,825],apararInicio:[825,830],inverterCad:[830,820,810,800],inverterEd:[870,810,850,800],
    dzFeicao:[805,855,815,875],dzVertice:[800,855,810,870],apagarPonta:[850,810,870],porTracado:[800,825,850,810,870]};
  for(const [k,v] of Object.entries(quer)){assert.deepEqual(r[k].zg,v,k);assert.equal(r[k].n,v.length,k);assert.equal(r[k].volta,true,k+': o Ctrl+Z devolve posição e cota');}
  assert.deepEqual(r.partida,[[800,850],[810,870]]);
  assert.deepEqual(r.partes,[[3,9,1],[80,70]]);assert.deepEqual(r.partesDz,[[8,14,6],[85,75]]);
  assert.deepEqual(r.fecho,[105,110,120,105],'início e fecho são o mesmo vértice');
  assert.deepEqual(r.pontos,[817,705,5]);assert.deepEqual(r.lacuna,[800,802.5,810,870,870]);
});

test('linha 3D: o "+" do Editor põe a cota do meio e a ponta estendida segue na cota dela',async()=>{
  await na(()=>{zera();window.EE=nova('Eixo','line',[{geom:[0,30,150,450].map(x=>[500150+x,7400300]),zg:[800,850,810,870],props:{nome:'e'}}]);fitLayer(EE);setTool('select');edLigar(true);});
  await page.waitForTimeout(500);
  const pos=await na(()=>{seleciona(EE,0);const m=ED.mids.find(q=>q.i===2),c=map.latLngToContainerPoint([m.lat,m.lng]),r=map.getContainer().getBoundingClientRect();return [c.x+r.left,c.y+r.top];});
  await page.mouse.move(...pos);await page.mouse.down();await page.mouse.move(pos[0]+2,pos[1]+14,{steps:4});await page.mouse.up();
  const r=await na(()=>{const f=EE.features[0],o={mais:[f.geom.length,f.zg.slice()]};doUndo();o.volta=[f.geom.length,f.zg.slice()];
    ED.pend={cmd:'estender',pts:[]};const w=toWGS(EE.crs,500700,7400300);edMapClick(L2.latLng(w[1],w[0]));o.fim=f.zg.slice();edLigar(false);return o;}).catch(e=>({erro:String(e)}));
  assert.deepEqual(r.mais,[5,[800,850,810,840,870]],JSON.stringify(r));assert.deepEqual(r.volta,[4,[800,850,810,870]]);assert.deepEqual(r.fim,[800,850,810,870,870]);
});

test('camada em WGS84/UTM reabre no próprio sistema e no mesmo lugar',async()=>{
  const r=await na(async()=>{
    zera();S.workCRS='EPSG:31983';const L=nova('24S','point',[{geom:[[500000,8500000]],props:{nome:'p'}}]);L.crs='EPSG:32724';
    const d={v:1,workCRS:'EPSG:32723',layers:[{id:901,name:'24S',gtype:'point',crs:'EPSG:32724',fields:[],features:copia(L.features)},{id:902,name:'17N',gtype:'point',crs:'EPSG:32617',fields:[],features:copia(L.features)},
      {id:903,name:'estranha',gtype:'point',crs:'EPSG:999999',fields:[],features:copia(L.features)}],groups:[],rasters:[]};
    const linhas=[],log0=window.cmdLog;window.cmdLog=(t,...a)=>{linhas.push(String(t));return log0?.(t,...a);};
    try{await loadProject(d);}finally{window.cmdLog=log0;}
    return {trabalho:S.workCRS,crs:S.layers.map(q=>q.crs),rot:['EPSG:32724','EPSG:32617','EPSG:32723'].map(c=>CRS_LABELS[c]),lon:toWGS(S.layers[0].crs,500000,8500000).map(v=>+v.toFixed(3)),
      aviso:linhas.filter(t=>/desconhecido/.test(t)),lista:Object.keys(CRS_LABELS).filter(c=>/EPSG:32[67]/.test(c)).length,def:!!CRS_DEFS['EPSG:32724'],
      prj:['EPSG:32724','EPSG:32617'].map(c=>{const w=prjText(c),q=proj4(w,'EPSG:4326',[500000,c==='EPSG:32724'?8500000:1000000]);return [w.slice(0,33),q.map(v=>+v.toFixed(3))];}),srs:qgsSrs('EPSG:32724')};
  });
  assert.equal(r.trabalho,'EPSG:32723');assert.deepEqual(r.crs,['EPSG:32724','EPSG:32617','EPSG:32723']);
  assert.deepEqual(r.rot,['WGS84 / UTM 24S','WGS84 / UTM 17N','WGS84 / UTM 23S']);assert.deepEqual(r.lon,[-39,-13.568]);
  assert.equal(r.aviso.length,1);assert.match(r.aviso[0],/estranha.*999999/);assert.deepEqual(r.prj.map(q=>q[1]),[[-39,-13.568],[-81,9.047]],'o .prj do shapefile leva o fuso, não latitude/longitude');
  assert.match(r.prj[0][0],/WGS 84 \/ UTM zone 24S/);assert.match(r.srs,/PROJCS.*zone 24S/);assert.equal(r.lista,3,'a lista de sistemas não ganha os 120 fusos');
});
