/* Publicar apresentação — números dos cards, etapas, quadro e a página gerada. Só dados sintéticos. */
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const le=f=>fs.readFileSync(path.join(__dirname,f),'utf8'), raiz=f=>fs.readFileSync(path.join(__dirname,'../..',f),'utf8');
function carrega(){
  const ctx={console,Buffer}; ctx.window=ctx; vm.createContext(ctx);
  for(const f of ['publisher-pack.js','viewer-core.js','apresentacao-pack.js']) vm.runInContext(le(f),ctx,{filename:f});
  return {P:ctx.GeoMinePublisherPack, C:ctx.GeoMinePubCore, A:ctx.GeoMinePublisherAp};
}
const perto=(a,b,tol,msg)=>assert.ok(Math.abs(a-b)<=tol,(msg||'')+' esperado '+b+', veio '+a);
/* o módulo roda num contexto isolado: as listas que ele devolve têm outro protótipo, então compara-se o conteúdo */
const igual=(a,b,msg)=>assert.deepEqual(JSON.parse(JSON.stringify(a)),b,msg);
const grade=(o,fz)=>{ const z=new Float32Array(o.nc*o.nr); for(let r=0;r<o.nr;r++) for(let c=0;c<o.nc;c++) z[r*o.nc+c]=fz(o.x0+c*o.dx,o.y0-r*o.dy,c,r); return Object.assign({z},o); };
/* terreno plano na cota 100; pilha = caixa de 20 × 10 células de 2 m com 10 m de altura; cava = caixa de 10 × 10 células com 6 m de fundura */
const plano=()=>100;
const naPilha=(c,r)=>c>=5&&c<25&&r>=5&&r<15, naCava=(c,r)=>c>=4&&c<14&&r>=4&&r<14;
const pilha=()=>grade({id:'r1',nome:'DCE 1 — MDT recortado · 0,20 m',papel:'recorte',nc:30,nr:20,dx:2,dy:2,x0:1000,y0:5000},(x,y,c,r)=>naPilha(c,r)?110:NaN);
const cava=()=>grade({id:'r2',nome:'Cava 1 — MDT recortado · 0,20 m',papel:'recorte',nc:20,nr:20,dx:2,dy:2,x0:1100,y0:5000},(x,y,c,r)=>naCava(c,r)?94:NaN);
const terreno=()=>grade({id:'t1',nome:'MDT 2026',papel:'terreno',nc:41,nr:21,dx:5,dy:5,x0:990,y0:5010},plano);

test('volume, área, cotas e altura de uma pilha e de uma cava: valores exatos',()=>{
  const {A}=carrega();
  const m=A.metricas(pilha(),plano,0.05);
  assert.equal(m.pontos,200); perto(m.aterro,200*4*10,1e-6,'aterro'); assert.equal(m.corte,0); perto(m.area,800,1e-9,'área');
  assert.equal(m.zmin,110); assert.equal(m.zmax,110); perto(m.alturaMax,10,1e-9); assert.equal(m.profundidadeMax,0); assert.equal(A.tipoDaObra(m),'aterro');
  const c=A.metricas(cava(),plano,0.05);
  perto(c.corte,100*4*6,1e-6,'corte'); assert.equal(c.aterro,0); perto(c.area,400,1e-9); perto(c.profundidadeMax,6,1e-9); assert.equal(A.tipoDaObra(c),'corte');
  /* superfície igual ao terreno (dentro da tolerância): não é obra */
  assert.equal(A.metricas(grade({nc:4,nr:4,dx:1,dy:1,x0:0,y0:0},()=>100.02),plano,0.05),null);
  /* fora do terreno de comparação não soma nada */
  const meio=A.metricas(pilha(),(x)=>x<1030?100:NaN,0.05); perto(meio.aterro,10*10*4*10,1e-6); assert.equal(meio.semTerreno,100);
});

test('recorte da aba Cava: a obra é de um lado só — a mesma conta que o GeoMine faz ao recortar',()=>{
  const {A}=carrega();
  /* pilha com uma faixa onde o terreno raspa por cima do projeto (5 cm): a célula é da obra e conta na
     área, mas não soma volume nem vira "corte" */
  const s=grade({nc:30,nr:20,dx:0.2,dy:0.2,x0:0,y0:0},(x,y,c,r)=>c<3?99.97:100+0.1*c), m=A.metricas(s,plano,0.05,'aterro');
  let v=0, n=0; for(let i=0;i<s.z.length;i++){ n++; v+=Math.max(0,s.z[i]-100)*0.04; }
  perto(m.aterro,v,1e-6); assert.equal(m.corte,0); assert.equal(m.pontos,n); perto(m.area,n*0.04,1e-9); assert.equal(m.lado,'aterro'); assert.equal(A.tipoDaObra(m),'aterro');
  assert.equal(m.profundidadeMax,0); perto(m.alturaMax,2.9,1e-5);
  /* sem dizer o lado, a faixa de 3 cm fica fora da obra (tolerância de 5 cm) e o volume é o mesmo */
  const dois=A.metricas(s,plano,0.05); perto(dois.aterro,v,1e-6); assert.equal(dois.pontos,n-60); assert.equal(dois.corte,0);
  /* cava: só o que fica abaixo */
  const k=A.metricas(grade({nc:10,nr:10,dx:1,dy:1,x0:0,y0:0},(x,y,c)=>c===0?100.03:95),plano,0.05,'corte');
  perto(k.corte,90*5,1e-6); assert.equal(k.aterro,0); assert.equal(k.pontos,100); assert.equal(A.tipoDaObra(k),'corte');
  /* é esta a conta do recorte (cava2-terrain-contact.js): se ela mudar lá, os cards deixam de bater com a aba Cava */
  const motor=raiz('modules/mining/cava2-terrain-contact.js');
  assert.match(motor,/validCells\+\+;volume\+=Math\.max\(0,options\.keepAbove\?z\[i\]-t:t-z\[i\]\)\*cs\*cs;/);
  assert.match(motor,/cutVolume:options\.terrain\?\{volume,validCells,area:validCells\*cs\*cs,/);
  assert.match(motor,/kind:options\.keepAbove\?'pilha':'cava'/);
});

test('a grade nativa é medida em pedaços e dá o mesmo que de uma vez',()=>{
  const {A}=carrega(), s=grade({nc:57,nr:43,dx:0.2,dy:0.2,x0:10,y0:90},(x,y,c,r)=>(c*7+r*13)%11===0?NaN:100+Math.sin(c/5)*3+Math.cos(r/7)*2), t=(x,y)=>100+0.01*(x-10);
  for(const lado of [undefined,'aterro','corte']){
    const inteiro=A.metricas(s,t,0.05,lado), acc=A.metricasInicio(), o={lado,tolerancia:0.05};
    for(let l=0;l<s.nr;l+=7) A.metricasLinhas(acc,s,t,o,l,Math.min(s.nr,l+7));
    igual(A.metricasFim(acc,s,o),JSON.parse(JSON.stringify(inteiro)),'lado '+lado);
  }
});

test('números por extenso, como se escreve em relatório',()=>{
  const {A}=carrega();
  assert.equal(A.volume(3058123),'3,06 Mm³'); assert.equal(A.volume(4376019.7),'4,38 Mm³'); assert.equal(A.volume(123456),'123 mil m³'); assert.equal(A.volume(8000),'8,0 mil m³'); assert.equal(A.volume(950),'950 m³');
  assert.equal(A.volume(999600),'1,00 Mm³','não escreve "1.000 mil m³"'); assert.equal(A.volume(NaN),'—');
  assert.equal(A.massa(7876836),'7,88 Mt'); assert.equal(A.massa(5400),'5,4 mil t');
  assert.equal(A.area(146886.6),'14,69 ha'); assert.equal(A.area(800),'800 m²'); assert.equal(A.area(2.5e6),'250 ha');
  assert.equal(A.cota(419.96),'420 m'); assert.equal(A.metros(9.24),'9,2 m'); assert.equal(A.metros(91.2),'91 m');
  assert.equal(A.nomeDaObra('DCE 1 — MDT recortado · 0,20 m'),'DCE 1'); assert.equal(A.nomeDaObra('Cava Norte - MDT recortado'),'Cava Norte'); assert.equal(A.nomeDaObra('Pilha de projeto'),'Pilha de projeto');
  assert.equal(A.rotuloCurto('Um nome de superfície comprido demais para o botão'),'Um nome de superfície com…');
});

test('etapas da vista 3D: o terreno e uma etapa por obra, com os cards de cada uma',()=>{
  const {A}=carrega();
  const itens=[{id:'t1',nome:'MDT 2026',papel:'terreno',t:A.terreno(terreno())},
    {id:'r1',nome:'DCE 1 — MDT recortado · 0,20 m',papel:'recorte',m:A.metricas(pilha(),plano,0.05,'aterro'),zmin:110,zmax:110},
    {id:'r2',nome:'Cava 1 — MDT recortado · 0,20 m',papel:'recorte',m:A.metricas(cava(),plano,0.05,'corte'),zmin:94,zmax:94}];
  const E=A.etapas(itens,{densidade:1.8});
  igual(E.map(e=>e.nome),['Terreno','DCE 1','Cava 1']); igual(E.map(e=>e.tipo),['terreno','obra','obra']);
  igual(E[0].mostra,['t1']); assert.equal(E[0].sob,null); assert.equal(E[0].rampa,null);
  /* a etapa de uma obra mostra SÓ ela e o terreno; a outra obra não aparece */
  igual(E[1].mostra,['r1','t1']); assert.equal(E[1].sob,'r1'); igual(E[2].mostra,['r2','t1']); assert.equal(E[2].sob,'r2');
  igual(E[1].kpis.map(k=>k.l),['Volume depositado','Área ocupada','Topo','Altura máxima','Massa depositada']);
  assert.equal(E[1].kpis[0].v,'8,0 mil m³'); assert.equal(E[1].kpis[4].v,'14,4 mil t'); assert.equal(E[1].kpis[4].s,'a 1,80 t/m³'); assert.equal(E[1].titulo,'DCE 1'); assert.equal(E[1].obra,'aterro');
  igual(E[2].kpis.map(k=>k.l),['Volume escavado','Área lavrada','Fundo','Profundidade máxima','Massa escavada']); assert.equal(E[2].kpis[0].v,'2,4 mil m³'); assert.equal(E[2].obra,'corte');
  assert.match(E[1].texto,/^Depósito projetado sobre o terreno: 8,0 mil m³ em 800 m²/); assert.match(E[2].texto,/^Escavação projetada: 2,4 mil m³/);
  /* sem densidade não há card de massa; obra sem terreno de comparação sai só com as cotas */
  assert.ok(!A.etapas(itens,{})[1].kpis.some(k=>/Massa/.test(k.l)));
  const semTerreno=A.etapas([{id:'p',nome:'Projeto',papel:'projeto',m:null,zmin:90,zmax:120}],{});
  assert.equal(semTerreno.length,1); igual(semTerreno[0].kpis.map(k=>k.l),['Cota mínima','Cota máxima']); igual(semTerreno[0].rampa,[90,120]);
  /* medida que não pôde ser feita não vira card com traço */
  const parcial=A.kpis({pontos:10,area:100,corte:0,aterro:5000,zmin:100,zmax:110,alturaMax:NaN,profundidadeMax:NaN,lado:'aterro'},{});
  igual(parcial.map(k=>k.l),['Volume depositado','Área ocupada','Topo']);
});

test('quadro de quantidades e cards da capa',()=>{
  const {A}=carrega();
  const dce={id:'r1',nome:'DCE 1 — MDT recortado · 0,20 m',papel:'recorte',m:A.metricas(pilha(),plano,0.05,'aterro')}, cv={id:'r2',nome:'Cava 1 — MDT recortado · 0,20 m',papel:'recorte',m:A.metricas(cava(),plano,0.05,'corte')};
  const ter={id:'t1',nome:'MDT 2026',papel:'terreno',t:A.terreno(terreno())};
  /* só DCE: sem as colunas de corte e de profundidade, que seriam zero */
  const q1=A.quadro([ter,dce],{});
  igual(q1.colunas,['Obra','Aterro (m³)','Área (ha)','Cota mínima (m)','Cota máxima (m)','Altura máx. (m)']);
  igual(q1.linhas[0],['DCE 1','8.000','0,08','110,0','110,0','10,0']);
  const q2=A.quadro([ter,dce,cv],{densidade:2});
  igual(q2.colunas,['Obra','Corte (m³)','Aterro (m³)','Área (ha)','Cota mínima (m)','Cota máxima (m)','Altura máx. (m)','Prof. máx. (m)','Massa (t)']);
  igual(q2.linhas[1],['Cava 1','2.400','0','0,04','94,0','94,0','0,0','6,0','4.800']); assert.equal(q2.linhas[0][8],'16.000');
  assert.equal(A.quadro([ter],{}),null,'sem obra medida não há quadro');
  /* raspão de centímetros (superfície avulsa, medida dos dois lados) não abre coluna de corte nem de profundidade */
  const rasp=A.quadro([{id:'p',nome:'Pilha',papel:'projeto',m:{pontos:9,area:900,corte:0.07,aterro:9000,zmin:100,zmax:110,alturaMax:10,profundidadeMax:0.2}}],{});
  igual(rasp.colunas,['Obra','Aterro (m³)','Área (ha)','Cota mínima (m)','Cota máxima (m)','Altura máx. (m)']);
  /* capa: de uma obra, os números dela; de várias, o volume de cada; sem obra, o terreno */
  igual(A.capa([ter,dce],{}).map(k=>k.l),['Volume depositado','Área ocupada','Topo','Altura máxima']);
  const varias=A.capa([ter,dce,cv],{}); igual(varias.map(k=>k.l),['DCE 1','Cava 1']); assert.equal(varias[0].v,'8,0 mil m³'); assert.match(varias[1].s,/^escavados em /);
  igual(A.capa([ter],{}).map(k=>k.l),['Cota mínima','Cota máxima','Área levantada','Malha']);
});

test('montagem: uma máscara de terreno escondido por recorte, e as quantidades já medidas valem',()=>{
  const {P,C,A}=carrega();
  const T=terreno(), Rp=pilha(), Rc=cava(); Rp.cotaDoTerreno=plano; Rc.cotaDoTerreno=plano; Rp.lado='aterro'; Rc.lado='corte';
  /* o GeoMine mede o recorte na grade nativa: o número entregue é o que sai, não o da malha lida */
  Rp.metricas={pontos:123,area:812.5,corte:0,aterro:8123.4,areaCorte:0,areaAterro:812.5,zmin:109.5,zmax:110.2,alturaMax:10.2,profundidadeMax:0,semTerreno:0,celula:0.2,lado:'aterro'};
  const M=A.monta(P,[T,Rp,Rc],[0,0],{densidade:0});
  assert.equal(M.superficies.length,3); igual(M.etapas.map(e=>e.id),['terreno','r1','r2']);
  assert.equal(M.etapas[1].kpis[0].v,'8,1 mil m³'); igual(M.etapas[1].rampa,[109.5,110.2]);
  assert.equal(M.etapas[2].kpis[0].v,'2,4 mil m³','a cava foi medida na montagem');
  /* terreno: uma máscara por recorte — a etapa do DCE não abre buraco onde fica a cava */
  const t=M.superficies[0]; igual(Object.keys(t.ocultas).sort(),['r1','r2']); assert.ok(!t.oculta,'sem a máscara única do Publicar HTML');
  const sup=C.superficie(t), sob1=C.bytes(t.ocultas.r1), sob2=C.bytes(t.ocultas.r2), conta=m=>{ let n=0; for(let i=0;i<sup.nc*sup.nr;i++) n+=C.bit(m,i); return n; };
  assert.ok(conta(sob1)>0&&conta(sob2)>0); for(let i=0;i<sup.nc*sup.nr;i++) assert.ok(!(C.bit(sob1,i)&&C.bit(sob2,i)),'as duas obras não se sobrepõem');
  /* a obra do recorte fica marcada (cor pela rampa, sem ortofoto por cima) */
  assert.ok(M.superficies[1].obra&&M.superficies[2].obra);
  assert.equal(M.quadro.linhas.length,2); igual(M.capa.map(k=>k.l),['DCE 1','Cava 1']);
  /* superfície sem cota nenhuma fica de fora, com aviso, e não vira etapa */
  const vazia=grade({id:'v',nome:'Vazia',papel:'recorte',nc:3,nr:3,dx:1,dy:1,x0:0,y0:0},()=>NaN);
  const M2=A.monta(P,[terreno(),vazia],[0,0],{}); assert.equal(M2.superficies.length,1); assert.match(M2.avisos[0],/Vazia/); igual(M2.etapas.map(e=>e.id),['terreno']);
});

test('cava à vista: o terreno original é recortado no contorno da obra, uma célula para dentro da borda',()=>{
  const {A}=carrega(), rec=cava();                    // 10 × 10 pontos com cota (colunas e linhas 4 a 13) numa grade de 20 × 20
  const o=A.cobertura(rec,4096); assert.equal(o.k,1); assert.equal(o.w,20); assert.equal(o.h,20);
  let n=0; for(let i=0;i<o.m.length;i++) if(o.m[i]) n++; assert.equal(n,8*8,'só os pontos cercados de pontos com cota');
  const X=c=>rec.x0+c*rec.dx, Y=r=>rec.y0-r*rec.dy;
  assert.equal(A.coberto(o,rec,X(8),Y(8)),true,'meio da cava'); assert.equal(A.coberto(o,rec,X(5),Y(5)),true);
  assert.equal(A.coberto(o,rec,X(4),Y(8)),false,'ponto da borda fica com o terreno: as malhas se encontram sem fresta'); assert.equal(A.coberto(o,rec,X(13),Y(13)),false);
  assert.equal(A.coberto(o,rec,X(2),Y(8)),false,'fora da obra'); assert.equal(A.coberto(o,rec,X(-5),Y(8)),false,'fora da grade'); assert.equal(A.coberto(o,rec,X(8),Y(40)),false);
  /* a textura cai no mesmo lugar que a tabela: o centro da célula (c, r) é ((c+½)/w, (r+½)/h) */
  const cx=1234.5, cy=4987.25, T=A.coberturaT(o,rec,cx,cy);
  for(const [c,r] of [[0,0],[8,8],[19,19],[5,13]]){ perto((X(c)-cx)*T[0]+T[1],(c+0.5)/o.w,1e-12); perto((cy-Y(r))*T[2]+T[3],(r+0.5)/o.h,1e-12); }
  /* aparelho com textura pequena: a tabela é reduzida em blocos e NUNCA cobre mais do que a inteira */
  const grande=grade({id:'g',nome:'g',nc:61,nr:47,dx:0.5,dy:0.5,x0:10,y0:90},(x,y,c,r)=>(c>=3&&c<=55&&r>=2&&r<=44&&!(c>20&&c<26&&r>20&&r<25))?50:NaN);
  const inteira=A.cobertura(grande,4096), reduz=A.cobertura(grande,16); assert.equal(inteira.k,1); assert.equal(reduz.k,4); assert.equal(reduz.w,16); assert.equal(reduz.h,12);
  let a=0, b=0;
  for(let r=0;r<grande.nr;r++) for(let c=0;c<grande.nc;c++){
    const x=grande.x0+c*grande.dx, y=grande.y0-r*grande.dy, ci=A.coberto(inteira,grande,x,y), cr=reduz.m[Math.floor(r/4)*reduz.w+Math.floor(c/4)]>0;
    if(ci) a++; if(cr){ b++; assert.ok(ci,'bloco reduzido cobre ponto ('+c+','+r+') que a tabela inteira não cobre'); }
  }
  assert.ok(a>0&&b>0&&b<a);
  const Tr=A.coberturaT(reduz,grande,0,0); perto((grande.x0+1.5*grande.dx)*Tr[0]+Tr[1],0.5/reduz.w,1e-12,'centro do primeiro bloco: colunas 0 a 3');
});

test('a vista 3D mostra o que a etapa tem: terreno recortado, toque e linhas no desenhado, câmera na obra',()=>{
  const app=le('apresentacao-app.js');
  /* os dois materiais do terreno (cor e ortofoto) descartam o pixel debaixo do recorte da etapa */
  assert.match(app,/const matCorT=sobORecorte\(new THREE\.MeshLambertMaterial/); assert.match(app,/matOrtoT=sobORecorte\(new THREE\.MeshLambertMaterial/);
  assert.match(app,/texture2D\(uSob,vSob\)\.r>0\.5\) discard;/); assert.match(app,/const o=A\.cobertura\(rec,/); assert.match(app,/o\.T=A\.coberturaT\(o,rec,CX,CY\)/);
  assert.match(app,/U\.uSobOn\.value=cobAtual\?1:0;/);
  /* o toque e as medidas passam pelo terreno escondido; a linha sem cota pousa no que a etapa mostra */
  assert.match(app,/return acerta\(\[o\.x\+CX,-o\.z\+CY,o\.y\/VE\+Z0\]/); assert.ok(!/C\.intersecaoRaio\(supsVisiveis\(\)/.test(app)); assert.ok(!/C\.topoEm\(/.test(app));
  assert.match(app,/const pouso=\(x,y\)=>\{ const t=topoDaEtapa\(x,y\); return t\?t\.z:NaN; \};/); assert.match(app,/const chave=q\.semCota&&etapa\?String\(etapa\.id\):'\*';/);
  /* trocar para a etapa de uma obra leva a câmera até ela; a do terreno deixa a câmera onde está */
  assert.match(app,/quadro=\(e\.tipo==='obra'&&quadroDe\(porId\.get\(String\(e\.id\)\)\)\)\|\|quadroTodo;/); assert.match(app,/if\(mudou&&partiu&&e\.tipo==='obra'\) voaPara\(quadro\);/);
  /* as contas do visualizador são as do Publicar HTML, sem mexer nelas */
  assert.match(app,/const C=window\.GeoMinePubCore, A=window\.GeoMinePublisherAp/);
});

test('rampa de cores da obra: a da apresentação de referência, do verde-escuro ao terra',()=>{
  const {A}=carrega();
  igual(A.RAMPA,['#1B4332','#2D6A4F','#74A57F','#D9C88A','#E87722','#B5451B']);
  const hex=c=>'#'+c.map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('').toUpperCase();
  assert.equal(hex(A.rampa(0)),'#1B4332'); assert.equal(hex(A.rampa(1)),'#B5451B'); assert.equal(hex(A.rampa(0.8)),'#E87722'); assert.equal(hex(A.rampa(NaN)),'#1B4332'); assert.equal(hex(A.rampa(7)),'#B5451B');
});

test('a página gerada: padrão da apresentação, nada de fora, dados que não fecham o bloco',()=>{
  const {P,A}=carrega(), esq=le('apresentacao.html'), fontes=le('apresentacao-fontes.css');
  for(const m of ['<!--GMPUB:TITULO-->','<!--GMPUB:FONTES-->','<!--GMPUB:DADOS-->','<!--GMPUB:SCRIPTS-->']) assert.equal(esq.split(m).length,2,'marca '+m+' uma vez só');
  /* as cores e as fontes da apresentação de referência */
  for(const c of ['--verde:#1B4332','--verde2:#2D6A4F','--menta:#E3EEE6','--laranja:#E87722','--bg:#F4F7F5','--ink:#14251C']) assert.ok(esq.includes(c),c);
  assert.match(esq,/--f-display:"Barlow Condensed"/); assert.match(esq,/--f-body:"Barlow"/); assert.match(esq,/--f-mono:"IBM Plex Mono"/);
  assert.match(esq,/prefers-color-scheme: dark/); assert.match(esq,/:root\[data-theme="dark"\]/);
  /* fontes embutidas, com o aviso de direitos e a licença */
  assert.equal((fontes.match(/@font-face/g)||[]).length,5); assert.equal((fontes.match(/url\(/g)||[]).length,5); assert.equal((fontes.match(/url\(data:font\/woff2;base64,/g)||[]).length,5);
  assert.match(fontes,/Copyright 2017 The Barlow Project Authors/); assert.match(fontes,/Copyright 2017 IBM Corp/); assert.match(fontes,/SIL Open Font License 1\.1/);
  const lic=le('FONTES-LICENCA.txt'); assert.match(lic,/SIL OPEN FONT LICENSE Version 1\.1/); assert.match(lic,/The Barlow Project Authors/); assert.match(lic,/IBM Corp/);
  const T=terreno(), Rp=pilha(); Rp.cotaDoTerreno=plano; Rp.lado='aterro';
  const M=A.monta(P,[T,Rp],[0,0],{});
  const dados={v:1,titulo:'Obra </script><script>alert(1)</script> & "aspas"',subtitulo:'Cliente',data:'02/12/2026',crs:'SIRGAS 2000',origem:[0,0],superficies:M.superficies,ortofoto:null,vetores:[],
    ap:{marca:'Empresa',destaque:'Depósito',descricao:'texto',etapas:M.etapas,quadro:M.quadro,capa:M.capa,rodape:'Gerado no GeoMine.'}};
  const html=P.html({esqueleto:esq.replace('<!--GMPUB:FONTES-->',()=>'<style>'+fontes+'</style>'),titulo:dados.titulo,dados,
    scripts:[['contas','viewer-core.js'],['cards','apresentacao-pack.js'],['apresentação','apresentacao-app.js']].map(q=>({nome:q[0],codigo:le(q[1])}))});
  assert.match(html,/<title>Obra &lt;\/script&gt;&lt;script&gt;alert\(1\)&lt;\/script&gt; &amp; &quot;aspas&quot;<\/title>/);
  const ini=html.indexOf('<script type="application/json" id="gmpubDados">')+48, json=html.slice(ini,html.indexOf('</script>',ini));
  assert.equal(JSON.parse(json).titulo,dados.titulo,'os dados voltam inteiros'); assert.ok(!json.includes('<'));
  assert.equal((html.match(/<script>/g)||[]).length,3);
  /* nenhum endereço de fora é buscado: nem programa, nem estilo, nem fonte, nem imagem */
  assert.ok(!/(src|href)\s*=\s*["']?\s*(https?:)?\/\//i.test(html),'sem src ou href externo'); assert.ok(!/url\(\s*["']?\s*(https?:)?\/\//i.test(html),'sem url() externa'); assert.ok(!/@import/i.test(html)); assert.ok(!/<link\b/i.test(html));
  /* a página lê os números prontos; quem calcula é o GeoMine */
  const app=le('apresentacao-app.js'); assert.ok(!/A\.metricas|A\.kpis\(/.test(app)); assert.match(app,/window\.GeoMineApresentacao=/);
});

test('os arquivos novos podem viver dentro de um bloco de programa da página',()=>{
  for(const f of ['apresentacao-pack.js','apresentacao.js']){
    const t=le(f); assert.ok(!/<\/script/i.test(t),f+' não pode conter o fechamento de bloco por extenso');
    let i=0; while((i=t.indexOf('<!--',i))>=0){ const fim=t.indexOf('-->',i), abre=t.indexOf('<script',i); assert.ok(fim>=0&&(abre<0||fim<abre),f+': marca de comentário aberta antes de uma abertura de bloco'); i=fim+3; }
  }
  for(const f of ['apresentacao-pack.js','apresentacao.js','apresentacao-app.js','apresentacao.html']){ const t=le(f); assert.ok(!t.includes(' ')&&!t.includes(' '),f+' sem separador de linha Unicode cru'); }
});

test('é um comando novo ao lado do Publicar HTML, que continua como estava',()=>{
  const ordem=JSON.parse(raiz('module-order.json')), a=ordem.assets.find(q=>q.path==='modules/publish/publisher.js');
  igual(a.parts,['modules/publish/publisher-pack.js','modules/publish/publisher.js','modules/publish/apresentacao-pack.js','modules/publish/apresentacao.js']);
  const pecas={__GMAP_FILE_ESQUELETO__:'apresentacao.html',__GMAP_FILE_FONTES__:'apresentacao-fontes.css',__GMAP_FILE_CARDS__:'apresentacao-pack.js',__GMAP_FILE_PAGINA__:'apresentacao-app.js'};
  const ap=le('apresentacao.js'), corpo=a.parts.map(p=>raiz(p)).join('');
  for(const [marca,arq] of Object.entries(pecas)){
    assert.equal(a.embed_files[marca].path,'modules/publish/'+arq); assert.equal(a.embed_files[marca].close_tags,'all');
    assert.equal(corpo.split(marca).length,2,marca+' aparece uma vez só no módulo montado');
  }
  /* as bibliotecas do 3D não são incorporadas duas vezes: vêm do Publicar HTML */
  assert.match(ap,/const BIBLIOTECAS=I\.PECAS\.slice\(1,5\);/); assert.match(le('publisher.js'),/__interno:\{PECAS, MALHAS, ORTOS, PASSOS_CEL, TETO_CEL,/);
  /* a entrega é a mesma (guia nova + gravar o HTML); só a página muda */
  assert.match(ap,/return await I\.entrega\(e\.celular\?await geraCabendo\(e\):await gera\(e\)\);/); assert.ok(!/iframe/i.test(ap)); assert.ok(!/window\.open/.test(ap));
  /* os volumes dos cards não dependem da malha publicada: são medidos uma vez, na grade do projeto */
  assert.match(ap,/async function medeNaGrade\(r,cota,lado,avisa\)/); assert.match(ap,/if\(!memo\.has\(r\.id\)\)/); assert.match(ap,/g=await gera\(Object\.assign\(\{\},e,\{limite:lim, lado, qualidade:q\}\),memo\)/);
  const cat=raiz('modules/ui/command-catalog.js');
  assert.match(cat,/group\('Publicar',\[publicar,apresentar\]\)/);
  assert.match(cat,/nome:'Publicar HTML',commandId:'gis:publicar-html'/); assert.match(cat,/nome:'Publicar apresentação',commandId:'gis:publicar-apresentacao'/);
  assert.match(cat,/'gis:publicar-apresentacao':icon\('apresentacao',/); assert.match(cat,/window\.GeoMinePublicaApresentacao\.open\(\)/);
});
