#!/usr/bin/env node
/* MODELAGEM › Corpo por litologia, conta (25/12/2026): cubos marchantes, corpo a partir de furos, alcance, trechos
   sem descrição, trecho mínimo, terreno, direção sugerida e prova com furos escondidos. Dados inventados aqui.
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
console.log('corpo por litologia (conta): tudo certo');
