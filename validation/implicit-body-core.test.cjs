#!/usr/bin/env node
/* MODELAGEM › Corpo por litologia, conta (25/12/2026): cubos marchantes, corpo a partir de furos, alcance, trechos
   sem descrição, trecho mínimo, terreno, direção sugerida e prova com furos escondidos; furos repetidos, terreno
   incompleto, corpo maciço e campanhas grandes. Dados inventados aqui.
     node validation/implicit-body-core.test.cjs */
'use strict';
const assert=require('node:assert/strict'),K=require('../src/modules/modeling/implicit-body-core.js'),D=require('./modeling/campaign.cjs');
const roda=g=>{let r;while(!(r=g.next()).done);return r.value;},perto=(a,b,t,m)=>assert.ok(Math.abs(a-b)<=t,m+': '+a+' ≠ '+b),diz=m=>console.log('  ok',m);
/* cada aresta usada uma vez em cada sentido = sólido fechado e com as faces para o mesmo lado */
function fechado(M,nome){const e=new Map();for(const f of M.faces)for(let i=0;i<3;i++){const k=f[i]+','+f[(i+1)%3];assert.ok(!e.has(k),nome+': aresta repetida');e.set(k,1);}for(const k of e.keys())assert.ok(e.has(k.split(',').reverse().join(',')),nome+': aresta aberta');assert.ok(M.volume===undefined||M.volume>0,nome+': volume');}
/* furo reto que pergunta a litologia a uma função */
function furo(id,x,y,z,prof,az,inc,lito,passo=.5){const d=[Math.sin(az)*Math.cos(inc),Math.cos(az)*Math.cos(inc),-Math.sin(inc)],em=m=>[x+d[0]*m,y+d[1]*m,z+d[2]*m],log=[];for(let a=0;a<prof-1e-9;a+=passo){const n=lito(...em(a+passo/2)),u=log.at(-1);if(u&&u.n===n)u.b=a+passo;else log.push({a,b:a+passo,n});}const f=em(prof);return {id,trace:[{x,y,z,md:0},{x:f[0],y:f[1],z:f[2],md:prof}],log};}
const malha=(nx,ny,p,z,prof,lito,inc=Math.PI/2,az=0)=>Array.from({length:nx*ny},(_,i)=>furo('F'+i,(i%nx)*p,Math.floor(i/nx)*p,typeof z==='function'?z((i%nx)*p,Math.floor(i/nx)*p):z,prof,az,inc,lito));

{ // tabela: 256 casos, sem face em diagonal; campos ao acaso fecham sempre
  const T=K.tabela();assert.equal(T.casos.length,256);let s=7;const rnd=()=>(s=s*16807%2147483647)/2147483647;
  for(let v=0;v<25;v++){const n=9,c=Array.from({length:n**3},()=>rnd()-.5),F=(x,y,z)=>c[Math.round(x)+Math.round(y)*n+Math.round(z)*n*n],M=roda(K.casca(F,{nx:n,ny:n,nz:n,o:[0,0,0],d:[1,1,1]},Array.from({length:60},()=>[rnd()*7+.5,rnd()*7+.5,rnd()*7+.5]),{refino:0}));fechado({faces:M.faces},'acaso '+v);}
  const R=3,M=roda(K.casca((x,y,z)=>R-Math.hypot(x-5,y-5,z-5),{nx:41,ny:41,nz:41,o:[0,0,0],d:[.25,.25,.25]},[[5,5,5]]));fechado(M,'esfera');perto(K.pedacos(M,0).volume,4/3*Math.PI*27,.4,'volume da esfera');diz('cubos marchantes fecham');
}
{ // trechos: vazio é desconhecido, sobreposição não conta duas vezes, trecho curto vira o vizinho
  const d=new Set(['M']),t=(log,min=0)=>K.trechos({log},d,min).map(s=>[s.a,s.b,s.c]);
  assert.deepEqual(t([{a:0,b:5,n:'E'},{a:5,b:8,n:''},{a:8,b:12,n:'M'}]),[[0,5,0],[8,12,1]]);
  assert.deepEqual(t([{a:0,b:5,n:'E'},{a:4,b:9,n:'M'},{a:9,b:9,n:'E'}]),[[0,5,0],[5,9,1]]);
  assert.deepEqual(t([{a:0,b:5,n:'E'},{a:5,b:5.4,n:'M'},{a:5.4,b:9,n:'E'},{a:9,b:20,n:'M'}],1),[[0,9,0],[9,20,1]]);
  assert.deepEqual(t([{a:0,b:.4,n:'M'},{a:.4,b:9,n:'E'}],1),[[0,.4,1],[.4,9,0]],'na boca do furo não há os dois vizinhos');diz('trechos do furo');
}
{ // camada fina com furos afastados: uma só, inteira, com a espessura dos furos
  const H=malha(6,6,100,100,60,(x,y,z)=>z<=72&&z>67?'M':'E'),o={litologias:['M'],azimute:0,mergulho:0,giro:0,alcance:[100,100,10]},M=roda(K.corpo(H,o));fechado(M,'camada');assert.equal(M.corpos,1,'uma camada só');assert.equal(M.contatos,72);
  const c=K.confere(M,H,o);assert.ok(c.dentroCerto/c.dentro>.98&&c.foraErrado/c.fora<.01,JSON.stringify(c));
  const d=K.dentroDe(M);let e=0,n=0;for(let x=25;x<500;x+=50)for(let y=25;y<500;y+=50){let h=0;for(let z=60;z<80;z+=.25)if(d([x,y,z]))h+=.25;e+=h;n++;assert.ok(h>4&&h<7,'espessura '+h+' em '+x+','+y);}perto(e/n,5,.6,'espessura média');
  // o corpo não passa do alcance além do último furo que tem a litologia
  for(const v of M.vertices)assert.ok(v[0]>-100.5&&v[0]<600.5&&v[1]>-100.5&&v[1]<600.5,'passou do alcance');diz('camada de 5 m entre furos a 100 m · '+M.corpos+' corpo, '+(e/n).toFixed(1)+' m');
}
{ // furo sem descrição não vira estéril; furo sem a litologia corta o corpo
  const lito=(x,y,z)=>z<=72&&z>62?'M':'E',H=malha(3,3,50,100,60,lito),o={litologias:['M'],azimute:0,mergulho:0,giro:0,alcance:[60,60,20]},ref=roda(K.corpo(H,o)).volume,sem=H.map((h,i)=>i===4?{...h,log:h.log.map(g=>({...g,n:''}))}:h),A=roda(K.corpo(sem,o)),seco=H.map((h,i)=>i===4?{...h,log:[{a:0,b:60,n:'E'}]}:h),B=roda(K.corpo(seco,o));
  assert.equal(A.semLog,1);assert.equal(A.furos,8);assert.ok(A.volume>ref*.93,'sem descrição não fura o corpo: '+A.volume/ref);const d=K.dentroDe(B),esp=(x,y)=>{let h=0;for(let z=30;z<110;z+=.5)if(d([x,y,z]))h+=.5;return h;};
  // abre em volta do furo estéril, mantém 10 m nos furos com a litologia e nunca engorda além de 1,5 vez
  for(const [x,y] of [[50,50],[62,50],[50,38]])assert.equal(esp(x,y),0,'furo estéril abre o corpo em '+x+','+y);for(const [x,y] of [[1,1],[99,1],[1,50],[50,99]])perto(esp(x,y),10,1,'espessura no furo');for(let x=-50;x<=150;x+=10)for(let y=-50;y<=150;y+=10)assert.ok(esp(x,y)<=15,'engordou em '+x+','+y);fechado(B,'com furo estéril');diz('furo sem descrição × furo estéril');
}
{ // terreno: nada acima dele, e o que foi lavrado não pesa na conferência
  const H=malha(3,3,50,100,60,(x,y,z)=>z>55?'M':'E'),T={x0:-200,y0:-200,p:10,nx:60,ny:60,z:new Float32Array(3600).fill(80)},o={litologias:['M'],azimute:0,mergulho:0,giro:0,alcance:[60,60,30],terreno:T},M=roda(K.corpo(H,o));fechado(M,'terreno');let z=-1;for(const v of M.vertices)z=Math.max(z,v[2]);assert.ok(z<=80.05,'acima do terreno '+z);const c=K.confere(M,H,o);perto(c.acima,180,2,'metros acima');assert.ok(c.dentroCerto/c.dentro>.97);diz('corpo sob o terreno');
}
{ // pedaços pequenos e resolução impossível
  const H=[furo('A',0,0,100,60,0,Math.PI/2,(x,y,z)=>z<80&&z>50?'M':'E'),furo('B',400,0,100,60,0,Math.PI/2,(x,y,z)=>z<80&&z>78?'M':'E')],o={litologias:['M'],azimute:0,mergulho:0,giro:0,alcance:[40,40,40]},M=roda(K.corpo(H,o));assert.equal(M.corpos,2);const menor=K.pedacos(M,0).volume-K.pedacos(M,2e4).volume;const N=roda(K.corpo(H,{...o,minVolume:Math.max(1,menor*1.5)}));assert.equal(N.corpos,1);assert.equal(N.retirados,1);
  assert.throws(()=>roda(K.corpo(H,{...o,resolucao:.1})),/milhões de pontos/);assert.throws(()=>roda(K.corpo(H,{...o,litologias:['X']})),/litologia escolhida/);assert.throws(()=>roda(K.corpo([],o)),/Nenhum furo/);diz('pedaços e avisos');
}
{ // direção: camada inclinada 30° para sudeste, sem dizer nada
  const az=40*Math.PI/180,me=30*Math.PI/180,n=[Math.cos(az)*Math.sin(me),-Math.sin(az)*Math.sin(me),Math.cos(me)],lito=(x,y,z)=>Math.abs((x-250)*n[0]+(y-250)*n[1]+(z+100)*n[2])<8?'M':'E',H=malha(6,6,100,150,420,lito),s=roda(K.sugere(H,{litologias:['M']}));
  const E=K.eixos(s,[0,0,0]).v[2],ang=Math.acos(Math.min(1,Math.abs(E[0]*n[0]+E[1]*n[1]+E[2]*n[2])))*180/Math.PI;assert.ok(ang<5,'direção a '+ang+'° da real');assert.ok(s.acerto>.95&&s.acerto>=s.acertoSem);assert.equal(s.semDirecao,false);const M=roda(K.corpo(H,{litologias:['M'],...s}));fechado(M,'inclinada');assert.equal(M.corpos,1);diz('direção sugerida a '+ang.toFixed(1)+'° da real, '+s.azimute+'/'+s.mergulho+' '+s.alcance.join('×'));
}
{ // camada de 5 m ondulada com furos a 100 m: a sugestão acha o plano e a camada sai inteira
  const c=(x,y)=>60-(x-250)*Math.tan(.35)+3*Math.sin(x/90)+3*Math.cos(y/70),H=malha(6,6,100,(x,y)=>c(x,y)+100,160,(x,y,z)=>Math.abs(z-c(x,y))<2.5/Math.cos(.35)?'M':'E',Math.PI/2),s=roda(K.sugere(H,{litologias:['M']}));
  assert.equal(s.semDirecao,false);perto(s.mergulho,20,2,'mergulho da camada fina');assert.ok(Math.min(s.azimute,360-s.azimute)<=4,'azimute '+s.azimute);const M=roda(K.corpo(H,{litologias:['M'],...s})),d=K.dentroDe(M);fechado(M,'camada fina');assert.equal(M.corpos,1);
  let menor=99;for(let x=30;x<480;x+=30)for(let y=30;y<480;y+=30){let h=0;for(let z=-25;z<25;z+=.25)if(d([x,y,c(x,y)+z]))h+=.25;menor=Math.min(menor,h);}assert.ok(menor>3,'afinou para '+menor);diz('camada fina sugerida '+s.azimute+'/'+s.mergulho+' '+s.alcance.join('×')+', nunca menos de '+menor+' m');
}
{ // corpo elipsoidal da campanha: volume, prova dos furos escondidos e o mesmo resultado pelo texto do Worker
  const n=v=>+String(v).replace(',','.'),li={};D.files.lith.slice(1).forEach(r=>{const q=r.split(';');(li[q[0]]=li[q[0]]||[]).push({a:n(q[1]),b:n(q[2]),n:q[3]});});
  const sv={};D.files.survey.slice(1).forEach(r=>{const q=r.split(';');(sv[q[0]]=sv[q[0]]||[]).push(q);});
  const H=D.files.collar.slice(1).map(r=>{const q=r.split(';'),prof=n(q[4]),inc=75*Math.PI/180;return {id:q[0],trace:[{x:n(q[1]),y:n(q[2]),z:n(q[3]),md:0},{x:n(q[1])-Math.cos(inc)*prof,y:n(q[2]),z:n(q[3])-Math.sin(inc)*prof,md:prof}],log:li[q[0]]};});
  const s=roda(K.sugere(H,{litologias:['Minério']})),o={litologias:['Minério'],...s},M=roda(K.corpo(H,o));fechado(M,'elipsoide');const real=4/3*Math.PI*170*130*38;assert.equal(M.corpos,1);perto(M.volume/real,1,.2,'volume contra o real');
  const a=roda(K.afere(H,o));assert.equal(a.furos,36);assert.ok((a.dentroCerto/a.dentro+1-a.foraErrado/a.fora)/2>.85,JSON.stringify(a));
  const W=eval(K.fonte),M2=roda(W.corpo(H,o));assert.equal(M2.faces.length,M.faces.length);assert.equal(M2.volume,M.volume);diz('elipsoide: '+(M.volume/1e6).toFixed(2)+' de '+(real/1e6).toFixed(2)+' milhões de m³; furos escondidos '+(100*a.dentroCerto/a.dentro).toFixed(0)+' % / '+(100-100*a.foraErrado/a.fora).toFixed(0)+' %');
}
/* Defeitos achados na revisão de 26/12/2026, cada um com o caso que o mostrava. */
const inclinada=(x,y,z)=>Math.abs(z+100+(x-200)*.577)<9?'M':'E',nota=a=>50*(a.dentroCerto/a.dentro+1-a.foraErrado/a.fora),rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
{ // a mesma campanha importada duas vezes: conta uma vez, vale a primeira da lista, e a prova não acerta por ter a cópia
  const H=malha(5,5,70,0,220,inclinada),copia=H.map((h,i)=>({...h,id:' '+h.id.toLowerCase(),trace:h.trace.map(p=>({...p,x:p.x+.2})),log:i===3?[{a:0,b:220,n:'E'}]:h.log})),o={litologias:['M']},s=roda(K.sugere(H,o)),d=roda(K.sugere([...H,...copia],o));
  assert.deepEqual([d.azimute,d.mergulho,d.alcance],[s.azimute,s.mergulho,s.alcance]);const M=roda(K.corpo([...H,...copia],{...o,...s}));assert.equal(M.furos,25);assert.equal(M.repetidos,25);assert.ok(M.discordam>15&&M.discordam<30,'discordam '+M.discordam);assert.equal(M.volume,roda(K.corpo(H,{...o,...s})).volume);
  assert.equal(K.preparaFuros([H[0],{...H[0],id:'OUTRO',trace:[H[0].trace[0],{x:90,y:0,z:-200,md:220}]}],o).furos.length,2,'dois furos da mesma praça são dois');
  const r=rng(5),T={},acaso=malha(4,4,60,0,120,(x,y,z)=>T[[x,y,Math.floor(z/12)]]??=r()<.4?'M':'E'),q={...o,azimute:0,mergulho:0,giro:0,alcance:[80,80,20]};assert.deepEqual(roda(K.afere([...acaso,...acaso],q)),roda(K.afere(acaso,q)));diz('furos repetidos em duas camadas');
}
{ // terreno que não cobre tudo: ali vale a cota mais próxima, e o resumo sabe quanto do corpo depende dela
  const H=malha(6,6,50,100,60,(x,y,z)=>z>70?'M':'E'),o={litologias:['M'],azimute:0,mergulho:0,giro:0,alcance:[60,60,60]},T=f=>{const z=new Float32Array(70*70).fill(100);for(let j=0;j<70;j++)for(let i=0;i<70;i++)if(f(-100+i*7,-100+j*7))z[i+j*70]=NaN;return {x0:-100,y0:-100,p:7,nx:70,ny:70,z};},V=t=>roda(K.corpo(H,{...o,terreno:t})),A=V(T(()=>false));assert.equal(A.semTerreno,0);
  for(const [n,f] of [['metade',x=>x>125],['buraco',(x,y)=>Math.hypot(x-125,y-125)<60]]){const M=V(T(f));fechado(M,n);let z=-1;for(const v of M.vertices)z=Math.max(z,v[2]);assert.ok(z<=100.1,n+': subiu a '+z);perto(M.volume/A.volume,1,.01,n);assert.ok(M.semTerreno>.02,n+' avisa');}diz('terreno incompleto não deixa o corpo subir');
}
{ // poucos furos: o alcance vem da distância entre eles; com um só, pede
  const f=(n,p)=>malha(n,1,p,0,15,(x,y,z)=>z<-3?'M':'E'),s=roda(K.sugere(f(3,10),{litologias:['M']}));assert.equal(s.poucos,3);assert.ok(s.alcance[0]>=10&&s.alcance[0]<=20,'alcance '+s.alcance);assert.throws(()=>roda(K.sugere(f(1,10),{litologias:['M']})),/um furo só/);assert.throws(()=>roda(K.sugere([{id:'A',trace:[],log:[{a:0,b:5,n:'M'}]}],{litologias:['M']})),/collar e do survey/);diz('um, dois e três furos');
}
{ // duas seções alinhadas na mesma coordenada: o ajuste se divide em blocos, em vez de resolver tudo de uma vez
  const H=[];for(let s=0;s<2;s++)for(let i=0;i<40;i++)H.push(furo('S'+s+'-'+i,s*1100,i*10,0,100,0,Math.PI/2,(x,y,z)=>Math.floor((z+1000)/5)%2?'M':'E',1));const o={litologias:['M'],azimute:0,mergulho:0,giro:0,alcance:[100,100,50]},M=roda(K.modelo(K.preparaFuros(H,o).furos,o));assert.ok(M.A.n>2500&&M.R.folhas>=8,M.A.n+' amostras em '+M.R.folhas+' blocos');
  // seções perto uma da outra: nem falha entre os blocos, nem camada partida
  const P=[];for(let s=0;s<4;s++)for(let i=0;i<20;i++)P.push(furo('P'+s+'-'+i,s*80,i*10,0,60,0,Math.PI/2,(x,y,z)=>z<-20&&z>-32?'M':'E',1));const C=roda(K.corpo(P,{...o,alcance:[100,100,24]})),d=K.dentroDe(C);fechado(C,'seções');assert.equal(C.corpos,1);for(let x=5;x<240;x+=15){let h=0;for(let z=-60;z<0;z+=.5)if(d([x,95,z]))h+=.5;assert.ok(h>9&&h<16,'espessura '+h+' em '+x);}diz('seções de furos alinhadas · '+M.R.folhas+' blocos');
}
{ // célula automática nunca maior que o alcance: um tubo inteiro por furo
  const H=malha(8,8,200,0,150,()=>'M'),M=roda(K.corpo(H,{litologias:['M'],azimute:0,mergulho:0,giro:0,alcance:[5,5,5]})),real=64*(Math.PI*25*150+4/3*Math.PI*125);assert.equal(M.corpos,64);perto(M.volume/real,1,.25,'volume dos tubos');assert.equal(M.grossa,M.resolucao>2.5,'avisa quando a memória não deixa a célula chegar à metade do alcance');
  const P=malha(4,4,100,0,80,()=>'M'),N=roda(K.corpo(P,{litologias:['M'],azimute:0,mergulho:0,giro:0,alcance:[10,10,10]}));assert.equal(N.corpos,16);assert.equal(N.grossa,false);perto(N.volume/(16*(Math.PI*100*80+4/3*Math.PI*1000)),1,.06,'volume dos tubos');diz('alcance curto não pica o corpo · célula '+M.resolucao+' e '+N.resolucao+' m');
}
{ // corpo maciço: a direção sugerida não pode fatiá-lo em placas
  for(const sd of [3,12,13]){const r=rng(sd*31+7),c=[210+(r()-.5)*40,210+(r()-.5)*40],H=Array.from({length:49},(_,i)=>furo('F'+i,(i%7)*70+(r()-.5)*12,Math.floor(i/7)*70+(r()-.5)*12,0,250,0,Math.PI/2,(x,y,z)=>Math.hypot(x-c[0],y-c[1],z+120)<95?'M':'E',1)),s=roda(K.sugere(H,{litologias:['M']})),M=roda(K.corpo(H,{litologias:['M'],...s,nosAuto:2e5}));assert.equal(M.corpos,1,'esfera '+sd+' em '+M.corpos+' pedaços, '+s.alcance);assert.ok(M.volume/(4/3*Math.PI*95**3)>.7,'esfera '+sd+': '+M.volume);}diz('corpo maciço sai inteiro');
}
{ // prova honesta: com litologia sorteada não há o que prever; refazendo a direção sem os furos escondidos, dá perto de 50 %
  let comum=0,refeita=0;for(let sd=1;sd<=5;sd++){const r=rng(sd*77+3),T={},H=malha(3,2,70,0,60,(x,y,z)=>T[[x,y,Math.floor(z/15)]]??=r()<.4?'M':'E',Math.PI/2,0),o={litologias:['M']},q={...o,...roda(K.sugere(H,o))};comum+=nota(roda(K.afere(H,q)))/5;const a=roda(K.afere(H,{...q,refaz:{direcao:true,alcance:[true,true,true]}}));assert.equal(a.refeita,true);refeita+=nota(a)/5;}assert.ok(refeita<comum&&refeita<56,'refeita '+refeita);diz('litologia ao acaso: prova comum '+comum.toFixed(0)+' %, refeita '+refeita.toFixed(0)+' %');
}
{ // direção digitada com o alcance em branco: o alcance é o daquela direção
  const H=malha(6,6,80,0,250,inclinada),certa=roda(K.sugere(H,{litologias:['M'],direcao:{azimute:0,mergulho:30,giro:0}})),torta=roda(K.sugere(H,{litologias:['M'],direcao:{azimute:90,mergulho:30,giro:0}}));assert.deepEqual([certa.azimute,certa.mergulho],[0,30]);assert.ok(certa.alcance[2]<=20,'fina na espessura '+certa.alcance);assert.deepEqual([torta.azimute,torta.mergulho],[90,30]);assert.ok(torta.alcance[2]<torta.alcance[0]/2,'a direção digitada vale mesmo quando os furos não a confirmam '+torta.alcance);diz('alcance na direção informada '+certa.alcance.join('×')+' e '+torta.alcance.join('×'));
}
{ // campanha grande e picada: a procura tem teto de amostras
  const r=rng(9),H=Array.from({length:225},(_,i)=>{let d=0;const log=Array.from({length:20},(_,k)=>{const e=1+r()*5,g={a:d,b:d+e,n:k%2?'M':'E'};d+=e;return g;});return {id:'G'+i,trace:[{x:(i%15)*50,y:Math.floor(i/15)*50,z:0,md:0},{x:(i%15)*50,y:Math.floor(i/15)*50,z:-d,md:d}],log};}),s=roda(K.sugere(H,{litologias:['M']}));assert.ok(s.amostras<=1540,'amostras '+s.amostras);diz('4.500 trechos: procura com '+s.amostras+' amostras');
}
/* Segunda conferência de 26/12/2026. */
const normal=(az,me)=>{const g=Math.PI/180,d=(az+90)*g,m=me*g;return [Math.sin(d)*Math.sin(m),Math.cos(d)*Math.sin(m),Math.cos(m)];},camada=(az,me,e,c)=>{const n=normal(az,me);return (x,y,z)=>Math.abs((x-c[0])*n[0]+(y-c[1])*n[1]+(z-c[2])*n[2])<e/2?'M':'E';};
const iou=(M,lito,cx)=>{const r=rng(77),d=K.dentroDe(M);let i=0,u=0;for(let k=0;k<20000;k++){const p=cx.map(([a,b])=>a+r()*(b-a)),v=lito(...p)==='M',e=d(p);if(v&&e)i++;if(v||e)u++;}return i/u;};
{ // direção de campo alguns graus fora, alcance em branco: a camada continua inteira
  const lito=camada(250,20,3,[105,105,-126]),H=malha(4,4,70,0,170,lito),cx=[[0,210],[0,210],[-170,0]],o={litologias:['M'],nosAuto:2e5};
  for(const [az,me] of [[250,20],[254,22]]){const s=roda(K.sugere(H,{...o,direcao:{azimute:az,mergulho:me,giro:0}})),M=roda(K.corpo(H,{...o,...s}));assert.deepEqual([s.azimute,s.mergulho,s.semDirecao],[az,me,false]);assert.equal(M.corpos,1);const q=iou(M,lito,cx);assert.ok(q>.75,az+'/'+me+' '+s.alcance+' sobreposição '+q);}
  // dois ou três furos não dizem a direção, mas a digitada vale
  const P=[[0,0],[100,0],[0,100]],l3=camada(20,45,6,[50,50,-70]),F=P.map(([x,y],i)=>furo('T'+i,x,y,0,200,0,Math.PI/2,l3,.5)),s=roda(K.sugere(F,{...o,direcao:{azimute:20,mergulho:45,giro:0}})),M=roda(K.corpo(F,{...o,...s}));assert.equal(s.poucos,3);assert.equal(s.semDirecao,false);assert.equal(M.corpos,1);assert.ok(iou(M,l3,[[0,100],[0,100],[-180,0]])>.7);diz('direção digitada com erro de campo e com três furos');
}
{ // campanha reimportada só com o minério, ou só com o trecho aprofundado: o resto vem da descrição antiga
  const lito=(x,y,z)=>(z<-24&&z>-36)||(z<-94&&z>-110)?'M':'E',fundo=malha(5,5,60,0,130,lito),raso=fundo.map(h=>({...h,trace:[h.trace[0],{...h.trace[0],z:-60,md:60}],log:h.log.filter(g=>g.a<60).map(g=>({...g,b:Math.min(g.b,60)}))})),o={litologias:['M'],azimute:0,mergulho:0,giro:0,alcance:[70,70,20],nosAuto:2e5},V=H=>roda(K.corpo(H,o));
  const so=raso.map(h=>({...h,log:h.log.filter(g=>g.n==='M')})),A=V(raso),B=V([...so,...raso]);perto(B.volume/A.volume,1,1e-9,'só o minério');assert.equal(B.repetidos,25);assert.ok(B.completados>1000);assert.equal(B.discordam,0);
  const resto=fundo.map(h=>({...h,log:h.log.filter(g=>g.b>60).map(g=>({...g,a:Math.max(g.a,60)}))})),C=V([...resto,...raso]),D=V(fundo);assert.equal(C.corpos,2);perto(C.volume/D.volume,1,1e-9,'trecho aprofundado');const E=V([...raso,...resto]);perto(E.volume/D.volume,1,1e-9,'na outra ordem');diz('descrições de duas camadas se completam');
}
{ // furos de galeria onde o MDT não cobre: a boca deles não é o chão
  const lito=(x,y,z)=>z<-30&&z>-110?'M':'E',H=[];for(let i=0;i<7;i++)for(let j=0;j<4;j++){const x=i*50,y=j*50;if(x<200)H.push(furo('S'+i+j,x,y,0,140,0,Math.PI/2,lito,1));else{H.push(furo('D'+i+j,x,y,-70,60,0,Math.PI/2,lito,1));if(j%2)H.push(furo('U'+i+j,x,y,-70,55,0,-Math.PI/2,lito,1));}}
  const T={x0:-100,y0:-100,p:10,nx:55,ny:40,z:new Float32Array(55*40).fill(0)};for(let j=0;j<40;j++)for(let i=0;i<55;i++)if(-100+i*10>190)T.z[i+j*55]=NaN;const o={litologias:['M'],azimute:0,mergulho:0,giro:0,alcance:[80,80,40],nosAuto:2e5},A=roda(K.corpo(H,o)),B=roda(K.corpo(H,{...o,terreno:T}));assert.ok(H.some(h=>h.trace.at(-1).z>h.trace[0].z),'há furo que sobe');perto(B.volume/A.volume,1,.02,'corpo sob a galeria');assert.equal(roda((function*(){return K.confere(B,H,{...o,terreno:T});})()).acima,0);diz('boca de galeria não corta o corpo');
}
{ // chaminé furada na vertical: nada de lâminas que passam muito dos furos
  const g=Math.PI/180;for(const [az,cai,R] of [[20,75,52],[200,67,58]]){const u=[Math.sin(az*g)*Math.cos(cai*g),Math.cos(az*g)*Math.cos(cai*g),-Math.sin(cai*g)],lito=(x,y,z)=>{const q=[x-125,y-125,z+120],t=q[0]*u[0]+q[1]*u[1]+q[2]*u[2];return Math.hypot(q[0]-t*u[0],q[1]-t*u[1],q[2]-t*u[2])<R?'M':'E';},H=malha(6,6,50,0,250,lito),s=roda(K.sugere(H,{litologias:['M']})),M=roda(K.corpo(H,{litologias:['M'],...s,nosAuto:2e5}));assert.equal(M.corpos,1);assert.ok(Math.max(...s.alcance)<=125,'alcance '+s.alcance);assert.ok(iou(M,lito,[[0,250],[0,250],[-250,0]])>.65,'chaminé '+az);}diz('chaminé');
}
{ // célula automática que daria triângulos demais: o próprio cálculo usa uma maior
  const H=malha(6,6,100,0,60,camada(0,1,2,[250,250,-30])),o={litologias:['M'],azimute:0,mergulho:1,giro:0,alcance:[130,130,4]},A=roda(K.corpo(H,o)),lim=Math.round(A.faces.length/4),B=roda(K.corpo(H,{...o,facesAuto:lim}));fechado(B,'célula maior');assert.ok(B.faces.length<=lim,B.faces.length+' de '+lim);assert.ok(B.resolucao>A.resolucao);assert.ok(roda(K.corpo(H,{...o,resolucao:A.resolucao,facesAuto:lim})).faces.length>lim,'célula digitada é respeitada');diz('malha grande: célula de '+A.resolucao+' para '+B.resolucao+' m');
}
{ // MDT parcial em encosta de 38°: as bocas são de superfície e valem como chão (nada de adivinhar galeria pela inclinação)
  const chao=x=>-x*.78,H=[];for(let i=0;i<7;i++)for(let j=0;j<5;j++)H.push(furo('E'+i+j,i*50,j*50,chao(i*50),120,0,Math.PI/2,(x,y,z)=>z>chao(x)-35?'M':'E',1));
  const T=ate=>{const z=new Float32Array(60*45);for(let j=0;j<45;j++)for(let i=0;i<60;i++){const x=-120+i*10;z[i+j*60]=x<=ate?chao(x):NaN;}return {x0:-120,y0:-120,p:10,nx:60,ny:45,z};},o={litologias:['M'],azimute:0,mergulho:0,giro:0,alcance:[70,70,70],nosAuto:2e5},A=roda(K.corpo(H,{...o,terreno:T(1e9)})),B=roda(K.corpo(H,{...o,terreno:T(120)}));
  perto(B.volume/A.volume,1,.2,'encosta com MDT parcial');assert.deepEqual([B.chao.usadas,B.chao.galeria],[20,0]);perto(B.chao.ate,chao(150),1e-3);perto(B.chao.de,chao(300),1e-3);diz('encosta de 38° com MDT parcial '+(B.volume/A.volume).toFixed(2));
}
{ // survey corrigido e reimportado vale, mesmo com o furo antigo mais fundo; o resto dele é emendado no fim do novo
  const f=(az,prof)=>malha(4,4,60,0,prof,(x,y,z)=>z<-60&&z>-72?'M':'E',Math.PI/3,az*Math.PI/180),certo=f(270,118.5),errado=f(90,120),o={litologias:['M'],azimute:0,mergulho:0,giro:0,alcance:[70,70,25],nosAuto:2e5},x=M=>[Math.min(...M.vertices.map(v=>v[0])),Math.max(...M.vertices.map(v=>v[0]))],A=roda(K.corpo(certo,o)),B=roda(K.corpo([...certo,...errado],o));
  x(B).forEach((v,i)=>perto(v,x(A)[i],1,'posição'));assert.equal(B.trajetorias,16);const P=K.preparaFuros([certo[0],errado[0]],o).furos[0];perto(P.t.at(-1).md,120,1e-9);perto(P.t.at(-1).x,-118.5/2+1.5/2,1e-6);diz('survey corrigido');
}
console.log('corpo por litologia (conta): tudo certo');
