/* GeoMine — Publicar apresentação: números dos cards, etapas e quadro da página entregue.
   Só contas e texto (sem tela): pode ser testado fora do navegador. A página (apresentacao-app.js)
   só mostra o que sai daqui, já escrito por extenso. */
(function(root){
'use strict';
const A={VERSAO:1};
const n=(v,d)=>Number(v).toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
A.num=n;
/* Volume, massa, área e cota como se escreve em relatório: 1,23 Mm³ · 123 mil m³ · 950 m³ */
A.volume=function(v){
  if(v==null||v!==v) return '—';
  v=Math.abs(v);
  return v>=999500?n(v/1e6,2)+' Mm³':v>=99950?n(v/1e3,0)+' mil m³':v>=1000?n(v/1e3,1)+' mil m³':n(v,0)+' m³';
};
A.massa=function(t){
  if(t==null||t!==t) return '—';
  t=Math.abs(t);
  return t>=999500?n(t/1e6,2)+' Mt':t>=99950?n(t/1e3,0)+' mil t':t>=1000?n(t/1e3,1)+' mil t':n(t,0)+' t';
};
A.area=function(m2){
  if(m2==null||m2!==m2) return '—';
  return m2>=1e6?n(m2/1e4,0)+' ha':m2>=1000?n(m2/1e4,2)+' ha':n(m2,0)+' m²';
};
A.cota=z=>(z==null||z!==z)?'—':n(z,0)+' m';
A.metros=v=>(v==null||v!==v)?'—':n(v,v<10?1:0)+' m';

/* OBRA CONTRA O TERRENO. sup é a grade publicada (z em Float32Array, NaN = sem dado; x0/y0 no
   centro da primeira célula, linha 0 ao norte); cotaDoTerreno(x,y) dá a cota original no ponto
   (NaN onde não há terreno). Ponto de obra = onde a superfície difere do terreno em mais que a
   tolerância. Volume por soma de prismas: cada ponto da grade vale uma célula dx × dy.
     aterro = o que fica ACIMA do terreno (pilha, DCE, aterro de acesso)
     corte  = o que fica ABAIXO do terreno (cava)
   Devolve null se a superfície não tem ponto nenhum de obra. */
A.metricas=function(sup,cotaDoTerreno,tolerancia,lado){
  const acc=A.metricasInicio(), o={tolerancia,lado};
  A.metricasLinhas(acc,sup,cotaDoTerreno,o,0,sup.nr);
  return A.metricasFim(acc,sup,o);
};
/* A mesma conta em pedaços de linhas (l0 inclusive, l1 exclusive), para a grade nativa de um MDT
   recortado — milhões de células — não travar a tela de quem publica.
   o.lado = 'aterro' ou 'corte': OBRA DE UM LADO SÓ, a conta do recorte da aba Cava ("diferença
   projeto × MDT nos centros das células"): toda célula com cota e com terreno é da obra e entra na
   área; só soma volume do lado que é o da obra (acima do terreno na pilha, abaixo na cava). Onde o
   terreno apenas raspa o projeto pelo outro lado, não soma nada. É o número que o GeoMine mostra. */
A.metricasInicio=()=>({pontos:0,corte:0,aterro:0,pCorte:0,pAterro:0,zmin:Infinity,zmax:-Infinity,alt:0,prof:0,semTerreno:0});
A.metricasLinhas=function(acc,sup,cotaDoTerreno,o,l0,l1){
  const nc=sup.nc, cel=sup.dx*sup.dy, z=sup.z, lado=o&&o.lado, tol=lado?0:(o&&o.tolerancia>0?o.tolerancia:0.05);
  for(let r=l0;r<l1;r++) for(let c=0;c<nc;c++){
    const v=z[r*nc+c]; if(v!==v) continue;
    const zt=cotaDoTerreno(sup.x0+c*sup.dx,sup.y0-r*sup.dy);
    if(zt!==zt){ acc.semTerreno++; continue; }
    const d=v-zt;
    if(lado){
      acc.pontos++; if(v<acc.zmin) acc.zmin=v; if(v>acc.zmax) acc.zmax=v;
      if(lado==='aterro'){ if(d>0){ acc.aterro+=d*cel; acc.pAterro++; if(d>acc.alt) acc.alt=d; } }
      else if(d<0){ acc.corte-=d*cel; acc.pCorte++; if(-d>acc.prof) acc.prof=-d; }
      continue;
    }
    if(Math.abs(d)<=tol) continue;
    acc.pontos++; if(v<acc.zmin) acc.zmin=v; if(v>acc.zmax) acc.zmax=v;
    if(d>0){ acc.aterro+=d*cel; acc.pAterro++; if(d>acc.alt) acc.alt=d; }
    else{ acc.corte-=d*cel; acc.pCorte++; if(-d>acc.prof) acc.prof=-d; }
  }
};
A.metricasFim=function(acc,sup,o){
  if(!acc.pontos) return null;
  const cel=sup.dx*sup.dy, m={pontos:acc.pontos, area:acc.pontos*cel, corte:acc.corte, aterro:acc.aterro, areaCorte:acc.pCorte*cel, areaAterro:acc.pAterro*cel,
    zmin:acc.zmin, zmax:acc.zmax, alturaMax:acc.alt, profundidadeMax:acc.prof, semTerreno:acc.semTerreno, celula:Math.max(sup.dx,sup.dy)};
  if(o&&o.lado) m.lado=o.lado;
  return m;
};
/* Terreno (ou superfície sem terreno de comparação): área coberta e cotas */
A.terreno=function(sup){
  const z=sup.z, cel=sup.dx*sup.dy; let pontos=0, zmin=Infinity, zmax=-Infinity;
  for(let i=0;i<z.length;i++){ const v=z[i]; if(v!==v) continue; pontos++; if(v<zmin) zmin=v; if(v>zmax) zmax=v; }
  if(!pontos) return null;
  return {pontos, area:pontos*cel, zmin, zmax, celula:Math.max(sup.dx,sup.dy)};
};
/* De que tipo é a obra: depósito (quase tudo acima do terreno), cava (quase tudo abaixo) ou as duas coisas */
A.tipoDaObra=function(m){
  if(!m) return null;
  if(m.lado==='aterro'||m.lado==='corte') return m.lado;
  const t=m.corte+m.aterro; if(!(t>0)) return 'misto';
  return m.aterro>=0.8*t?'aterro':m.corte>=0.8*t?'corte':'misto';
};
/* o volume do "outro lado" só vira card quando pesa: 1% do total e ao menos 100 m³ */
const pesa=(v,total)=>v>=100&&v>=0.01*total;

/* Cards (rótulo, valor, complemento) de uma obra */
A.kpis=function(m,o){
  o=o||{}; const dens=+o.densidade>0?+o.densidade:0, tipo=A.tipoDaObra(m), total=m.corte+m.aterro, k=[];
  const massa=(rot,vol)=>{ if(dens) k.push({l:rot,v:A.massa(vol*dens),s:'a '+n(dens,2)+' t/m³'}); };
  if(tipo==='aterro'){
    k.push({l:'Volume depositado',v:A.volume(m.aterro),s:'acima do terreno'});
    k.push({l:'Área ocupada',v:A.area(m.area),s:'em planta'});
    k.push({l:'Topo',v:A.cota(m.zmax),s:'pé mais baixo '+A.cota(m.zmin)});
    k.push({l:'Altura máxima',v:A.metros(m.alturaMax),s:'acima do terreno'});
    if(pesa(m.corte,total)) k.push({l:'Volume escavado',v:A.volume(m.corte),s:'abaixo do terreno'});
    massa('Massa depositada',m.aterro);
  }else if(tipo==='corte'){
    k.push({l:'Volume escavado',v:A.volume(m.corte),s:'abaixo do terreno'});
    k.push({l:'Área lavrada',v:A.area(m.area),s:'em planta'});
    k.push({l:'Fundo',v:A.cota(m.zmin),s:'crista mais alta '+A.cota(m.zmax)});
    k.push({l:'Profundidade máxima',v:A.metros(m.profundidadeMax),s:'abaixo do terreno'});
    if(pesa(m.aterro,total)) k.push({l:'Volume de aterro',v:A.volume(m.aterro),s:'acima do terreno'});
    massa('Massa escavada',m.corte);
  }else{
    k.push({l:'Volume escavado',v:A.volume(m.corte),s:'abaixo do terreno'});
    k.push({l:'Volume depositado',v:A.volume(m.aterro),s:'acima do terreno'});
    k.push({l:'Área da obra',v:A.area(m.area),s:'em planta'});
    k.push({l:'Cotas',v:A.cota(m.zmin).replace(' m','')+' a '+A.cota(m.zmax),s:'da obra'});
    k.push({l:'Altura máxima',v:A.metros(m.alturaMax),s:'acima do terreno'});
    k.push({l:'Profundidade máxima',v:A.metros(m.profundidadeMax),s:'abaixo do terreno'});
  }
  return k.filter(q=>q.v.indexOf('—')<0);       // medida que não pôde ser feita não vira card vazio
};
A.kpisTerreno=function(t){
  return [{l:'Cota mínima',v:A.cota(t.zmin),s:'ponto mais baixo'},{l:'Cota máxima',v:A.cota(t.zmax),s:'ponto mais alto'},
    {l:'Área levantada',v:A.area(t.area),s:'com cota'},{l:'Malha',v:n(t.celula,t.celula<10?2:1)+' m',s:'célula publicada'}];
};
/* A frase que acompanha o título da etapa */
A.texto=function(m,nome){
  const tipo=A.tipoDaObra(m);
  if(tipo==='aterro') return 'Depósito projetado sobre o terreno: '+A.volume(m.aterro)+' em '+A.area(m.area)+', do pé na cota '+A.cota(m.zmin)+' ao topo na cota '+A.cota(m.zmax)+'.';
  if(tipo==='corte') return 'Escavação projetada: '+A.volume(m.corte)+' em '+A.area(m.area)+', do fundo na cota '+A.cota(m.zmin)+' à crista na cota '+A.cota(m.zmax)+'.';
  return 'Obra com corte e aterro: '+A.volume(m.corte)+' escavados e '+A.volume(m.aterro)+' depositados em '+A.area(m.area)+'.';
};

/* ETAPAS da vista 3D (os botões "Hoje · 1 ano · 2 anos…" da apresentação de referência).
   Uma etapa "Terreno" com as superfícies de terreno e uma etapa por obra (MDT recortado ou
   superfície de projeto). itens = [{id, nome, papel, zmin, zmax, celula, m (metricas ou null), t (terreno)}].
   Cada etapa diz o que a página mostra (mostra = ids das superfícies) e qual máscara de terreno
   escondido vale (sob = id do recorte, ou null). */
A.etapas=function(itens,o){
  o=o||{};
  const terrenos=itens.filter(q=>q.papel==='terreno'), obras=itens.filter(q=>q.papel!=='terreno'), E=[];
  if(terrenos.length){
    let zmin=Infinity, zmax=-Infinity, area=0, cel=0;
    for(const q of terrenos){ if(q.t){ zmin=Math.min(zmin,q.t.zmin); zmax=Math.max(zmax,q.t.zmax); area+=q.t.area; cel=Math.max(cel,q.t.celula); } }
    const t=isFinite(zmin)?{zmin,zmax,area,celula:cel}:null;
    E.push({id:'terreno', nome:obras.length?'Terreno':(terrenos.length===1?terrenos[0].nome:'Terreno'), tipo:'terreno', mostra:terrenos.map(q=>q.id), sob:null,
      titulo:terrenos.length===1?terrenos[0].nome:'Terreno', texto:t?'Topografia do levantamento, sem a obra. Cotas de '+A.cota(t.zmin)+' a '+A.cota(t.zmax)+'.':'',
      kpis:t?A.kpisTerreno(t):[], rampa:null});
  }
  for(const q of obras){
    const nome=A.nomeDaObra(q.nome);
    const e={id:q.id, nome, tipo:'obra', mostra:[q.id].concat(terrenos.map(t=>t.id)), sob:q.papel==='recorte'?q.id:null, titulo:nome};
    if(q.m){ e.texto=A.texto(q.m,nome); e.kpis=A.kpis(q.m,o); e.rampa=[q.m.zmin,q.m.zmax]; e.obra=A.tipoDaObra(q.m); }
    else{ e.texto='Superfície de projeto. Cotas de '+A.cota(q.zmin)+' a '+A.cota(q.zmax)+'.'; e.kpis=[{l:'Cota mínima',v:A.cota(q.zmin),s:''},{l:'Cota máxima',v:A.cota(q.zmax),s:''}]; e.rampa=[q.zmin,q.zmax]; e.obra=null; }
    E.push(e);
  }
  return E;
};
/* Nome da obra como o cliente lê: "DCE 1 — MDT recortado · 0,20 m" (nome da camada no GeoMine) → "DCE 1" */
A.nomeDaObra=function(nome){
  const s=String(nome||'').replace(/\s*[—–-]\s*MDT recortado.*$/i,'').replace(/\s*·\s*[\d.,]+\s*m\s*$/i,'').trim();
  return s||String(nome||'Obra');
};
/* Rótulo do botão de etapa: o nome da obra, cortado se for comprido */
A.rotuloCurto=function(nome){
  const s=A.nomeDaObra(nome);
  return s.length>26?s.slice(0,25).trim()+'…':s;
};

/* QUADRO DE QUANTIDADES: uma linha por obra, colunas fixas */
A.quadro=function(itens,o){
  o=o||{}; const dens=+o.densidade>0?+o.densidade:0, obras=itens.filter(q=>q.papel!=='terreno'&&q.m);
  if(!obras.length) return null;
  /* [título, valor, casas, some se todas as obras derem zero] — num projeto só de DCE não há por que
     mostrar "Corte" e "Prof. máx." zerados; numa cava, "Aterro" e "Altura máx." */
  const C=[['Obra',null,0,false],['Corte (m³)',m=>m.corte,0,true],['Aterro (m³)',m=>m.aterro,0,true],['Área (ha)',m=>m.area/1e4,2,false],
    ['Cota mínima (m)',m=>m.zmin,1,false],['Cota máxima (m)',m=>m.zmax,1,false],['Altura máx. (m)',m=>m.alturaMax,1,true],['Prof. máx. (m)',m=>m.profundidadeMax,1,true]];
  if(dens) C.push(['Massa (t)',m=>{ const t=A.tipoDaObra(m); return (t==='corte'?m.corte:t==='aterro'?m.aterro:m.corte+m.aterro)*dens; },0,false]);
  const pesa=c=>obras.some(q=>{ const v=c[1](q.m); return v===v&&Math.abs(v)>=0.5*Math.pow(10,-c[2]); });
  /* altura só faz sentido com aterro, profundidade só com corte: raspão de centímetros não abre coluna */
  const temCorte=pesa(C[1]), temAterro=pesa(C[2]);
  const usadas=C.filter((c,i)=>!c[3]||(i===1?temCorte:i===2?temAterro:i===6?temAterro&&pesa(c):i===7?temCorte&&pesa(c):pesa(c)));
  const celula=(c,q)=>{ if(!c[1]) return A.nomeDaObra(q.nome); const v=c[1](q.m); return v===v?n(v,c[2]):'—'; };
  return {colunas:usadas.map(c=>c[0]), linhas:obras.map(q=>usadas.map(c=>celula(c,q)))};
};
/* Cards da capa: de uma obra só, os números dela; de várias, o volume de cada uma */
A.capa=function(itens,o){
  const obras=itens.filter(q=>q.papel!=='terreno'&&q.m), terrenos=itens.filter(q=>q.papel==='terreno'&&q.t);
  if(obras.length===1) return A.kpis(obras[0].m,o).slice(0,5);
  if(obras.length>1) return obras.slice(0,5).map(q=>{
    const tipo=A.tipoDaObra(q.m), v=tipo==='corte'?q.m.corte:tipo==='aterro'?q.m.aterro:q.m.corte+q.m.aterro;
    return {l:A.rotuloCurto(q.nome),v:A.volume(v),s:(tipo==='corte'?'escavados':tipo==='aterro'?'depositados':'de corte e aterro')+' em '+A.area(q.m.area)};
  });
  if(terrenos.length){
    let zmin=Infinity, zmax=-Infinity, area=0, cel=0;
    for(const q of terrenos){ zmin=Math.min(zmin,q.t.zmin); zmax=Math.max(zmax,q.t.zmax); area+=q.t.area; cel=Math.max(cel,q.t.celula); }
    return A.kpisTerreno({zmin,zmax,area,celula:cel});
  }
  return [];
};

/* RAMPA DE CORES da superfície projetada: a mesma da apresentação de referência (verde-escuro na
   cota mais baixa, laranja e terra na mais alta). t em 0..1 → [r,g,b] 0..1 */
A.RAMPA=['#1B4332','#2D6A4F','#74A57F','#D9C88A','#E87722','#B5451B'];
const RGB=A.RAMPA.map(h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255));
A.rampa=function(t){
  t=t!==t?0:Math.max(0,Math.min(1,t));
  const p=t*(RGB.length-1), i=Math.min(RGB.length-2,Math.floor(p)), f=p-i, a=RGB[i], b=RGB[i+1];
  return [a[0]+(b[0]-a[0])*f, a[1]+(b[1]-a[1])*f, a[2]+(b[2]-a[2])*f];
};

/* COBERTURA DE UM RECORTE: onde o terreno original deixa de ser desenhado na etapa dessa obra.
   A máscara por ponto da malha do terreno (ocultas, na montagem) só tira o terreno onde o recorte
   o cobre por inteiro; na faixa da borda o terreno sobrava — numa cava, POR CIMA da escavação,
   tampando o talude (com MDT de célula grande, a cava inteira). A página recorta o terreno por
   pixel com esta tabela: vale 255 no ponto do recorte que tem cota e está cercado de pontos com
   cota (uma célula para dentro da borda: terreno e obra se encontram sem fresta), 0 no resto.
   lado = maior textura que o aparelho aceita: malha maior é reduzida em blocos de k × k, e o
   bloco só cobre se TODOS os pontos dele cobrem (a redução nunca aumenta a cobertura). */
A.cobertura=function(rec,lado){
  const nc=rec.nc, nr=rec.nr, z=rec.z, dentro=new Uint8Array(nc*nr);
  for(let r=1;r<nr-1;r++) for(let c=1;c<nc-1;c++){
    const i=r*nc+c; let ok=true;
    for(let dr=-1;dr<=1&&ok;dr++) for(let dc=-1;dc<=1;dc++){ const v=z[i+dr*nc+dc]; if(v!==v){ ok=false; break; } }
    if(ok) dentro[i]=1;
  }
  const lim=lado>0?lado:4096, k=Math.max(1,Math.ceil(Math.max(nc,nr)/lim)), w=Math.ceil(nc/k), h=Math.ceil(nr/k), m=new Uint8Array(w*h);
  for(let R=0;R<h;R++) for(let Q=0;Q<w;Q++){
    let ok=1;
    for(let r=R*k;r<Math.min(nr,R*k+k)&&ok;r++) for(let c=Q*k;c<Math.min(nc,Q*k+k);c++) if(!dentro[r*nc+c]){ ok=0; break; }
    m[R*w+Q]=ok?255:0;
  }
  return {m, w, h, k};
};
/* o ponto (x, y reais, já sem a origem) cai onde o recorte cobre? — a mesma tabela que a tela usa */
A.coberto=function(o,rec,x,y){
  const c=Math.round(((x-rec.x0)/rec.dx-(o.k-1)/2)/o.k), r=Math.round(((rec.y0-y)/rec.dy-(o.k-1)/2)/o.k);
  return c>=0&&r>=0&&c<o.w&&r<o.h&&o.m[r*o.w+c]>0;
};
/* da posição na cena (px = leste − cx, pz = cy − norte) à coordenada da textura:
   u = px·T[0] + T[1], v = pz·T[2] + T[3]; o centro da célula (c, r) fica em ((c+½)/w, (r+½)/h) */
A.coberturaT=function(o,rec,cx,cy){
  return [1/(rec.dx*o.k*o.w), ((cx-rec.x0)/rec.dx-(o.k-1)/2)/(o.k*o.w)+0.5/o.w, 1/(rec.dy*o.k*o.h), ((rec.y0-cy)/rec.dy-(o.k-1)/2)/(o.k*o.h)+0.5/o.h];
};

/* MONTAGEM. Das superfícies lidas (grades no sistema de trabalho, z em Float32Array) sai tudo o
   que a página precisa além das linhas e da ortofoto:
     lidas = [{id, nome, papel:'terreno'|'recorte'|'projeto', nc, nr, dx, dy, x0, y0, z,
               cotaDoTerreno: função (x,y reais) → cota do terreno de origem, ou null,
               lado: 'aterro'|'corte' quando a obra é de um lado só (pilha ou cava da aba Cava),
               metricas: quantidades já medidas (ver A.metricas), ou nada}]
   · obra de cada MDT recortado (o que mudou em relação ao terreno de origem) e as quantidades dela;
   · o terreno escondido por baixo de cada recorte, UMA máscara por recorte: a página mostra uma
     obra de cada vez, e a máscara única do Publicador comum abriria buraco onde está a obra de
     outra etapa;
   · etapas, quadro e cards da capa, já por extenso.
   P = GeoMinePublisherPack (empacotamento das grades, o mesmo do Publicador comum). */
A.monta=function(P,lidas,origem,o){
  o=o||{}; const avisos=[], itens=[];
  for(const s of lidas){
    const t=A.terreno(s);
    if(s.papel==='terreno'){ itens.push({id:String(s.id),nome:s.nome,papel:'terreno',t}); continue; }
    /* s.metricas: quantidades já medidas por quem chama (o GeoMine mede o MDT recortado na grade
       nativa de 0,20 m, não na malha reduzida que vai para a página). Sem elas, mede aqui. */
    let m=s.metricas||null;
    if(typeof s.cotaDoTerreno==='function'){
      if(!m) m=A.metricas(s,s.cotaDoTerreno,o.tolerancia,s.lado);
      if(s.papel==='recorte'){ const marca=P.marcaObra(s,s.cotaDoTerreno,o.tolerancia); if(marca.pontos) s.obra=marca.obra; }
    }
    itens.push({id:String(s.id),nome:s.nome,papel:s.papel,zmin:t?t.zmin:NaN,zmax:t?t.zmax:NaN,celula:Math.max(s.dx,s.dy),m,t});
  }
  const ocultas=new Map();
  for(const t of lidas){
    if(t.papel!=='terreno') continue;
    for(const r of lidas){
      if(r.papel!=='recorte') continue;
      const oc=P.ocultaSob(t,r); if(!oc) continue;
      if(!ocultas.has(t)) ocultas.set(t,{});
      ocultas.get(t)[String(r.id)]=P.mascara(oc);
    }
  }
  const superficies=[], validas=new Set();
  for(const s of lidas){
    const q=P.superficie(s,origem);
    if(!q){ avisos.push('“'+s.nome+'” não tem nenhuma cota válida e ficou de fora'); continue; }
    const oc=ocultas.get(s); if(oc) q.ocultas=oc;
    superficies.push(q); validas.add(String(s.id));
  }
  const it=itens.filter(q=>validas.has(q.id));
  return {superficies, itens:it, etapas:A.etapas(it,o), quadro:A.quadro(it,o), capa:A.capa(it,o), avisos};
};

root.GeoMinePublisherAp=A;
})(typeof window!=='undefined'?window:globalThis);
