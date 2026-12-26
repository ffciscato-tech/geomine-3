/* Stepped chute layout and regime screening. SI units throughout. No raster,
   basin, rainfall or runoff defaults are introduced by this calculation. */
(function(root){
'use strict';
const G=9.80665,MAX_SAMPLES=16000,MAX_STEPS=1000;
const SOURCE='https://assets.publishing.service.gov.uk/media/60338aaf8fa8f5432bc23dbe/_Guidance_for_the_Design_and_Maintenance_of_Stepped_Masonry_Spillways.pdf';
const finite=v=>typeof v==='number'&&Number.isFinite(v);
function positive(v,name){if(!finite(v)||v<=0)throw Error(name+' deve ser maior que zero.');return v;}
function intersect(a,b,c,d){
 const cross=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
 const o=[cross(a,b,c),cross(a,b,d),cross(c,d,a),cross(c,d,b)],eps=1e-8;
 if(o[0]*o[1]<-eps&&o[2]*o[3]<-eps)return true;
 const on=(p,q,r)=>Math.abs(cross(p,q,r))<eps&&r[0]>=Math.min(p[0],q[0])-eps&&r[0]<=Math.max(p[0],q[0])+eps&&r[1]>=Math.min(p[1],q[1])-eps&&r[1]<=Math.max(p[1],q[1])+eps;
 return on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);
}
function simple(points,name){for(let i=1;i<points.length;i++)for(let j=i+2;j<points.length;j++)if(intersect(points[i-1],points[i],points[j-1],points[j]))throw Error(name+' se cruza. Ajuste o traçado ou reduza a largura.');}
function route(points){
 if(!Array.isArray(points)||points.length>2000)throw Error('Use uma linha simples com até 2.000 vértices.');
 const a=[];for(const p of points){if(!Array.isArray(p)||!finite(p[0])||!finite(p[1]))throw Error('Coordenadas inválidas na linha.');if(!a.length||Math.hypot(p[0]-a.at(-1)[0],p[1]-a.at(-1)[1])>1e-6)a.push([p[0],p[1]]);}
 if(a.length<2)throw Error('A linha precisa de dois pontos distintos.');simple(a,'A linha da escada');
 const s=[0];for(let i=1;i<a.length;i++)s.push(s[i-1]+Math.hypot(a[i][0]-a[i-1][0],a[i][1]-a[i-1][1]));
 return {points:a,stations:s,length:s.at(-1)};
}
function samplePlan(points,interval=1){
 const a=route(points);positive(interval,'O intervalo de amostragem');
 const count=a.stations.slice(1).reduce((n,s,i)=>n+Math.ceil((s-a.stations[i])/interval),1);
 if(count>MAX_SAMPLES)throw Error('O perfil excede 16.000 amostras. Aumente o intervalo de amostragem.');
 const out=[{s:0,x:a.points[0][0],y:a.points[0][1]}];
 for(let i=1;i<a.points.length;i++){const n=Math.ceil((a.stations[i]-a.stations[i-1])/interval),p=a.points[i-1],q=a.points[i];for(let j=1;j<=n;j++){const t=j/n;out.push({s:a.stations[i-1]+t*(a.stations[i]-a.stations[i-1]),x:p[0]+t*(q[0]-p[0]),y:p[1]+t*(q[1]-p[1])});}}
 return {axis:a,rows:out};
}
// Cotas absolutas no mesmo eixo longitudinal do MDT e dos degraus.
function cotaTopo(crista,pe,t,h,forma){
  return (forma==='stepped'?pe:crista+(pe-crista)*t)+h;
}
function lerCotasAgua(texto){
  const linhas=String(texto??'').trim().split(/\r?\n/).filter(l=>l.trim());
  if(!linhas.length)return [];
  if(linhas.length>MAX_SAMPLES)throw Error('O perfil de água excede o limite de amostras do eixo.');
  const pontos=[];
  for(const linha of linhas){
    const par=linha.trim().split(/[;\t ]+/);
    const [s,z]=par.map(n=>Number(n.replace(',','.')));
    if(par.length!==2||!par.every(n=>/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(n))||!finite(s)||!finite(z)||s<0||pontos.length&&s<=pontos.at(-1).s){
      throw Error('Confira a linha '+(pontos.length+1)+' das cotas da água. Use estaca e cota em metros, com as estacas em ordem crescente.');
    }
    pontos.push({s,z});
  }
  if(pontos.length<2)throw Error('Informe pelo menos duas estacas com a cota da água.');
  return pontos;
}
function laminaSkimming(p,r){
  const v=p.hydraulic,theta=Math.atan(p.height/p.tread),sin=Math.sin(theta),cos=Math.cos(theta);
  if(r.material?.kind==='gabion'||v?.regime!=='skimming'||theta>=50*Math.PI/180||!(r.width>0&&v.yc>0))return null;
  const C=.9*sin,fe=r.profileDesign?.friction;
  // Chanson, regime uniforme aerado, Environment Agency §3.9.2. d90 é normal ao pseudofundo.
  const d90=f=>v.yc*Math.cbrt(f/(8*sin))/(1-C);
  if(fe>0&&finite(fe))return d90(fe)/cos;
  // Sem resistência aferida, restringe a estimativa à correlação para rampas de baixa declividade (§3.9.3).
  if(v.angle>=12)return null;
  const k=p.height*cos,diam=d=>4*r.width*d/(r.width+2*d);
  const residual=d=>d/d90(1)*Math.pow(1.42*Math.log(diam(d)/k)-1.25,2/3)-1;
  // Intervalo publicado 0,02 < ks/Dh < 0,30, sem prolongar a correlação.
  const prof=D=>D*r.width/(4*r.width-2*D),Dmin=k/.3,Dmax=k/.02;
  if(Dmin>=2*r.width)return null;
  let a=prof(Dmin),b=Dmax<2*r.width?prof(Dmax):Math.max(a*2,d90(1)*2);
  if(!(b>a&&finite(b))||residual(a)>=0)return null;
  if(Dmax>=2*r.width){for(let i=0;i<32&&residual(b)<0;i++)b*=2;}
  if(!(residual(b)>0))return null;
  for(let i=0;i<45;i++){const m=(a+b)/2;if(residual(m)<0)a=m;else b=m;}
  return (a+b)/(2*cos);
}
function cotasNoTrecho(pontos,de,ate,cursor){
  if(pontos.length<2||ate<=pontos[0].s||de>=pontos.at(-1).s)return [];
  const ini=Math.max(de,pontos[0].s),fim=Math.min(ate,pontos.at(-1).s);
  while(cursor.i+1<pontos.length-1&&pontos[cursor.i+1].s<=ini)cursor.i++;
  const interpolar=s=>{const a=pontos[cursor.i],b=pontos[cursor.i+1];return {s,z:a.z+(b.z-a.z)*(s-a.s)/(b.s-a.s)};};
  const parte=[interpolar(ini)];
  while(cursor.i+1<pontos.length-1&&pontos[cursor.i+1].s<fim)parte.push(pontos[++cursor.i]);
  parte.push(interpolar(fim));return parte;
}
// O nível de projeto e a referência crítica têm usos distintos. Uma profundidade
// crítica pode orientar uma reserva de altura, mas nunca prova galgamento.
const BORDA_LIVRE_PADRAO=.30,EPS_MURETA=1e-7;
function situacaoCoroamento(folga,borda){
  if(folga < -EPS_MURETA)return 'galgamento';
  if(folga <= EPS_MURETA)return 'noLimite';
  if(finite(borda)&&folga<borda-EPS_MURETA)return 'folgaBaixa';
  return 'contido';
}
function faixasDoCoroamento(r){
  const dados=r.profileDesign||{},emPisos=dados.wallShape==='stepped';
  return r.steps.map((p,i)=>{
    if(!emPisos)return [{de:p.start,ate:p.end,a:p.top,b:p.floor}];
    const l=i?Math.min(p.tread,Math.max(0,dados.wallLap??p.height)):0;
    const faixas=[];
    if(l>EPS_MURETA)faixas.push({de:p.start,ate:p.start+l,a:p.top,b:p.top,avanco:true});
    if(p.tread-l>EPS_MURETA)faixas.push({de:p.start+l,ate:p.end,a:p.floor,b:p.floor});
    return faixas;
  });
}
function baseNaFaixa(f,s){return f.a+(f.b-f.a)*Math.max(0,Math.min(1,(s-f.de)/(f.ate-f.de)));}
function pontosNaFaixa(pts,f){
  if(!pts.length)return [];
  const de=Math.max(f.de,pts[0].s),ate=Math.min(f.ate,pts.at(-1).s);if(de>ate+EPS_MURETA)return [];
  const valor=s=>({s,z:profileAt(pts,s).z});
  if(ate-de<EPS_MURETA)return [valor(de)];
  return [valor(de),...pts.filter(v=>v.s>de&&v.s<ate),valor(ate)];
}
function quedaLivreDeReferencia(r,p){
  const v=p.hydraulic;
  if(r.material?.kind==='gabion'||v?.regime!=='nappe'||!(v.q>0&&p.height>0))return null;
  // Rand: queda vertical livre retangular. Os tirantes são locais, em seções distintas da queda.
  const h=p.height,D=v.q**2/(G*h**3);
  const yp=h*D**.22,y1=.54*h*D**.425,y2=1.66*h*D**.27,ld=4.3*h*D**.27;
  return {yp,y1,y2,ld,quedaCabe:ld<=p.tread};
}
function avaliarCoroamento(r,trechos,dados,borda,bl,completo,maior,usouCritica){
  const faixas=faixasDoCoroamento(r),pendentes=[];let requerida=-Infinity;
  function noPonto(linhas,s){let z=null;for(const pts of linhas)if(pts.length&&s>=pts[0].s-EPS_MURETA&&s<=pts.at(-1).s+EPS_MURETA){const v=profileAt(pts,s).z;z=z==null?v:Math.max(z,v);}return z;}
  for(const [i,p] of r.steps.entries()){
    const t=trechos[i];t.rand=quedaLivreDeReferencia(r,p);t.projeto=t.pontos.length?[t.pontos]:[];t.referencia=t.projeto;
    if(!t.verificado&&t.tipo==='critical'&&modoAutomatico(dados)){
      if(t.rand){
        // Envoltória de pré-dimensionamento: altura da crista e tirantes da queda. Não é uma linha d'água medida.
        const fim=Math.min(p.end,p.start+t.rand.ld),alto=p.top+p.hydraulic.yc,ressalto=p.floor+Math.max(t.rand.yp,t.rand.y2);
        t.referencia=[[{s:p.start,z:alto},{s:fim,z:alto}],[{s:p.start,z:ressalto},{s:p.end,z:ressalto}]];
      }else if(r.material?.kind!=='gabion'&&['skimming','transition'].includes(p.hydraulic?.regime)){
        t.referencia=[[{s:p.start,z:p.top+p.hydraulic.yc},{s:p.end,z:p.floor+p.hydraulic.yc}]];
      }
    }
    if(!t.referencia.length||t.referencia[0][0].s>p.start+EPS_MURETA||t.referencia.at(-1).at(-1).s<p.end-EPS_MURETA)pendentes.push(p.index);
    for(const f of faixas[i])for(const pts of t.referencia)for(const pt of pontosNaFaixa(pts,f))requerida=Math.max(requerida,pt.z-baseNaFaixa(f,pt.s));
  }
  const mudancas=[];
  for(const [i,fs] of faixas.entries()){
    for(const [k,f] of fs.entries()){
      if(!i&&!k)continue;
      const s=f.de,anterior=k?fs[k-1]:faixas[i-1].at(-1),esq=k?trechos[i]:trechos[i-1],dir=trechos[i];
      const maiorNaEstaca=campo=>{const a=noPonto(esq[campo],s),b=noPonto(dir[campo],s);return a==null?b:b==null?a:Math.max(a,b);};
      const baixo=Math.min(anterior.b,f.a),ref=maiorNaEstaca('referencia');if(ref!=null)requerida=Math.max(requerida,ref-baixo);
      mudancas.push({index:i+1,s,piso:r.steps[i].top,a:anterior.b,b:f.a,agua:maiorNaEstaca('projeto'),ref,fimAvanco:k>0});
    }
  }
  // Uma lacuna no perfil de água limita a verificação hidráulica. O coroamento
  // continua em toda a escada com a altura adotada ou a referência dos trechos avaliados.
  const referencia=Number.isFinite(requerida)?Math.max(0,requerida+bl):null;
  const parcial=referencia!=null&&pendentes.length>0;
  const reserva=pendentes.length?null:referencia,sugerida=reserva;
  const altura=r.wallHeight??referencia??0,automatica=r.wallHeight==null&&referencia!=null;
  let folga=null,controle=null,folgaRef=null,controleRef=null;
  function registrar(s,index,z,topo,ref){const f=topo-z;
    if(ref){if(folgaRef==null||f<folgaRef-EPS_MURETA){folgaRef=f;controleRef={s,index,water:z,crest:topo};}}
    else if(folga==null||f<folga-EPS_MURETA){folga=f;controle={s,index,water:z,crest:topo};}
  }
  for(const [i,p] of r.steps.entries()){
    const t=trechos[i];t.folga=null;t.folgaRef=null;t.maxLamina=t.pontos.length?Math.max(...t.pontos.map(pt=>pt.z-p.floor)):null;
    const ref=!t.verificado;
    for(const f of faixas[i])for(const linha of t.referencia){
      const pts=pontosNaFaixa(linha,f);let ant=null,fa=0;
      for(const pt of pts){const topo=baseNaFaixa(f,pt.s)+altura,fb=topo-pt.z;
        registrar(pt.s,p.index,pt.z,topo,ref);const campo=ref?'folgaRef':'folga';if(t[campo]==null||fb<t[campo])t[campo]=fb;
        if(altura>0&&ant&&Math.min(fa,fb)<-EPS_MURETA){const cruz=fa*fb<0?ant.s+(pt.s-ant.s)*fa/(fa-fb):null;
          t.alertas.push({de:fa>=0?(cruz??ant.s):ant.s,ate:fb>=0?(cruz??pt.s):pt.s,faixa:f,ref});}
        ant=pt;fa=fb;
      }
    }
  }
  const juncoes=mudancas.map(j=>{
    const montante=j.a+altura,jusante=j.b+altura,baixo=Math.min(montante,jusante),lado=montante<jusante-EPS_MURETA?'montante':jusante<montante-EPS_MURETA?'jusante':'ambos';
    const f=j.agua==null?null:baixo-j.agua,fr=j.ref==null?null:baixo-j.ref,resguardo=baixo-j.piso;
    if(j.agua!=null)registrar(j.s,j.index,j.agua,baixo,false);
    if(j.ref!=null&&(j.agua==null||j.ref>j.agua+EPS_MURETA))registrar(j.s,j.index,j.ref,baixo,true);
    const situacao=f!=null?situacaoCoroamento(f,borda):!j.fimAvanco&&resguardo<=EPS_MURETA?'semResguardo':fr!=null&&fr< -EPS_MURETA?'riscoPreliminar':'pendente';
    return {...j,montante,jusante,baixo,lado,resguardo,folga:f,folgaRef:fr,situacao};
  });
  const usouRand=trechos.some(t=>t.rand&&t.tipo==='critical');
  return {trechos,faixas,folga,controle,folgaRef,controleRef,completo,minimo:completo&&borda!=null?reserva:null,maior,altura,automatica,sugerida,reserva,parcial,pendentes,usouCritica,usouRand,borda,bl,juncoes};
}
function modoAutomatico(dados){return (dados.waterMode||'auto')==='auto';}

function niveisPerfil(r){
  const dados=r.profileDesign||{},modo=dados.waterMode||'auto',forma=dados.wallShape;
  const borda=finite(dados.freeboard)?dados.freeboard:BORDA_LIVRE_PADRAO,bl=borda;
  const estacas=dados.levels||[],cursor={i:0};
  const serieAtual=modo!=='stations'||((!dados.seriesQ||Math.abs(r.Q-dados.seriesQ)<EPS_MURETA)&&(!dados.seriesWidth||Math.abs(r.width-dados.seriesWidth)<EPS_MURETA));
  const laminas=r.steps.map(p=>{
    if(modo==='stations')return {tipo:'stations'};
    if(modo==='depth')return dados.depth>0?{tipo:'depth',d:dados.depth}:{tipo:'missing'};
    if(p.hydraulic?.regime==='porous')return {tipo:'porous'};
    const d=laminaSkimming(p,r);
    if(d>0&&finite(d))return {tipo:'d90',d};
    return {tipo:p.hydraulic?.yc>0?'critical':'missing'};
  });
  function profundidade(i,j){
    const a=laminas[i],b=laminas[j];
    if(!b||a.tipo!==b.tipo)return a.d;
    return (a.d*r.steps[j].tread+b.d*r.steps[i].tread)/(r.steps[i].tread+r.steps[j].tread);
  }

  let maior=-Infinity,cobertura=0,usouCritica=false;
  const trechos=r.steps.map((p,i)=>{
    let tipo=laminas[i].tipo,pontos=[];
    if(modo==='stations'){
      pontos=cotasNoTrecho(estacas,p.start,p.end,cursor);
      if(!serieAtual){tipo='desatualizado';pontos=[];}
      else if(pontos.some(pt=>pt.z<p.floor-EPS_MURETA)){tipo='below';pontos=[];}
      else if(!pontos.length)tipo='missing';
    }else if(laminas[i].d>0){
      pontos=[{s:p.start,z:p.top+profundidade(i,i-1)},{s:p.end,z:p.floor+profundidade(i,i+1)}];
    }
    const verificado=pontos.length>1,extensao=verificado?pontos.at(-1).s-pontos[0].s:0;
    cobertura+=extensao;
    for(const pt of pontos)maior=Math.max(maior,pt.z);
    if(tipo==='critical'&&r.material?.kind!=='gabion'&&['skimming','transition'].includes(p.hydraulic?.regime))usouCritica=true;
    return {tipo,pontos,verificado,alertas:[]};
  });
  const completo=!!r.steps.length&&cobertura>=r.length-1e-6;
  return avaliarCoroamento(r,trechos,dados,borda,bl,completo,maior,usouCritica);
}

// Referência de laboratório. Os limites são de vazão na crista da escada inteira.
const ensaioGabiao = Object.freeze({
  fonte:'https://doi.org/10.1061/(ASCE)HY.1943-7900.0000919',
  fonteRevestidos:'https://doi.org/10.1007/s10652-014-9377-9',
  altura:.10, piso:.20, largura:.52, espessura:.10, qMin:.005, qMax:.114
});
function maximoQEnsaio(m){return m.tread==='covered'?.115:ensaioGabiao.qMax;}
function limitesGabiao(m){
  if(m.riser!=='open')return null;
  if(m.tread==='open')return {porous:.3,nappe:.6,skimming:.9};
  if(m.tread==='covered'&&m.entry==='open')return {porous:.2,nappe:.6,skimming:.9};
  if(m.tread==='covered'&&m.entry==='covered')return {porous:0,nappe:.5,skimming:.9};
  return null;
}
function dadosGabiao(m){
  if([m.thickness,m.stoneMin,m.stoneMax].some(v=>!finite(v)||v<=0)||!m.tread||!m.riser||!m.support||
     (m.tread==='covered'&&m.riser==='open'&&!m.entry))return 'dados';
  if(m.stoneMax<m.stoneMin||m.stoneMax>m.thickness*1000)return 'pedras';
  if(m.support!=='sealed'||!limitesGabiao(m))return 'faces';
  if(m.fill!=='comparable')return 'enchimento';
  return null;
}
function razoesGabiao(m,height,tread){
  const motivo=dadosGabiao(m);if(motivo)return motivo;
  // O ângulo é comparado à precisão publicada de 0,1°; para a espessura relativa,
  // a tolerância serve apenas para erro numérico.
  if(Math.round(Math.atan(height/tread)*1800/Math.PI)!==266)return 'inclinacao';
  if(Math.abs(m.thickness/height-ensaioGabiao.espessura/ensaioGabiao.altura)>1e-6)return 'espessura';
  return null;
}
function avaliarGabiao(ref,m,height,tread){
  const limites=limitesGabiao(m),e=ensaioGabiao;
  const razaoDeQ=Q=>Math.cbrt((Q/e.largura)**2/G)/e.altura;
  let motivo=razoesGabiao(m,height,tread);
  if(!motivo&&(ref.y<razaoDeQ(e.qMin)-1e-9||ref.y>razaoDeQ(maximoQEnsaio(m))+1e-9))motivo='vazao';
  if(!motivo&&Object.values(limites).some(l=>l>0&&Math.abs(ref.y-l)<1e-9))motivo='limiar';
  let tipo='unverified';
  if(!motivo){
    if(ref.y<limites.porous)tipo='porous';
    else if(ref.y<limites.nappe)tipo='nappe';
    else if(ref.y<limites.skimming)tipo='transition';
    else tipo='skimming';
  }
  return {q:ref.q,yc:ref.yc,x:ref.x,y:ref.y,angle:ref.angle,...limites,valid:!motivo,
    regime:tipo,reason:motivo,concreteReference:ref.regime};
}

function bounds(x){return {nappe:.89-.4*x,skimming:1.2-.325*x};}
function regime(Q,width,height,tread,material){
 positive(Q,'A vazão');positive(width,'A largura');positive(height,'A altura do degrau');positive(tread,'O piso');
 const q=Q/width,yc=Math.cbrt(q*q/G),x=height/tread,y=yc/height,angle=Math.atan(x)*180/Math.PI,limits=bounds(x),valid=angle>3.4&&angle<60;
 const concreto={q,yc,x,y,angle,...limits,valid,regime:!valid?'outside':y<limits.nappe?'nappe':y>limits.skimming?'skimming':'transition'};
 return material?.kind==='gabion'?avaliarGabiao(concreto,material,height,tread):concreto;
}
function dimensionar(perfil,Q,modo,larguraEmUso=perfil.width){
 positive(Q,'A vazão de projeto');
 if(!['suggest','nappe','fixed'].includes(modo))throw Error('Escolha o modo de dimensionamento.');
 const minima=perfil.dimensionamento?.larguraMinima??perfil.width;
 let limite=Math.pow(8/G,.2)*Math.pow(Q,.4),verificados=0;
 if(modo==='nappe'){
   limite=0;
   for(const p of perfil.steps){
     const v=regime(Q,minima,p.height,p.tread,perfil.material);
     // A largura pode trazer a vazão para o intervalo observado; a geometria e as faces têm de ser comparáveis antes disso.
     if(perfil.material?.kind==='gabion'?razoesGabiao(perfil.material,p.height,p.tread):!v.valid)continue;
     verificados++;
     limite=Math.max(limite,Q/Math.sqrt(G*(p.height*v.nappe)**3));
   }
   if(!verificados)limite=null;
 }
 const arredondada=limite==null?larguraEmUso:(modo==='nappe'?Math.floor(limite*20)+1:Math.ceil(limite*20))/20;
 const width=modo==='fixed'?minima:Math.max(minima,arredondada);
 positive(width,'A largura calculada');
 const steps=perfil.steps.map(p=>({...p,hydraulic:regime(Q,width,p.height,p.tread,perfil.material)}));
 return {...perfil,width,Q,steps,dimensionamento:{modo,larguraMinima:minima,larguraLimite:limite,verificados:steps.filter(p=>p.hydraulic.valid).length}};
}

// Um piso que arredonda para zero na cotagem em centímetros não forma um patamar.
const MEIO_CENTIMETRO=.005;
const pisoNulo=comprimento=>comprimento<MEIO_CENTIMETRO;
function malhaDosPisos(r){
 return r.malhaPisos||{estacas:[0,...r.steps.map(p=>p.end)],cotas:[r.z0,...r.steps.map(p=>p.floor)],repor:{}};
}
function aplicarEstacas(perfil,ajustes={},reposicao=null){
 const base=malhaDosPisos(perfil),marcas=base.estacas.slice(),n=marcas.length-1;
 const repor={...(reposicao??base.repor)},alteracoes={...perfil.ajustesPiso,...ajustes};
 for(const [key,s] of Object.entries(ajustes)){
   const i=Number(key);
   if(!Number.isInteger(i)||i<=0||i>=n||!finite(s))throw Error('A estaca editada está fora da escada.');
   marcas[i]=s;
 }
 for(let i=1;i<=n;i++){
   if(marcas[i]<marcas[i-1]-1e-9)throw Error('A divisa deve ficar entre os espelhos vizinhos.');
 }
 for(let i=1;i<n;i++)if(pisoNulo(marcas[i]-marcas[i-1]))marcas[i]=marcas[i-1];
 for(let i=n-1;i>0&&pisoNulo(marcas[n]-marcas[i]);i--)marcas[i]=marcas[n];
 const steps=[];
 for(let i=1;i<=n;i++){
   const start=marcas[i-1],end=marcas[i],tread=end-start;
   if(i<n&&marcas[i]!==base.estacas[i])alteracoes[i]=marcas[i];
   if(tread===0){
     if(!repor[i])repor[i]={piso:base.estacas[i]-base.estacas[i-1],lado:start===perfil.length?'esquerda':'direita'};
     continue;
   }
   delete repor[i];
   const top=steps.at(-1)?.floor??perfil.z0,floor=end===perfil.length?perfil.z1:base.cotas[i];
   steps.push({ordem:i,index:steps.length+1,start,end,tread,top,floor,height:top-floor,hydraulic:null});
 }
 if(!steps.length)throw Error('O eixo precisa comportar pelo menos um piso.');
 const malhaPisos={estacas:marcas,cotas:base.cotas,repor};
 // Em uma quebra de nível, as duas faces compartilham a estaca. Ambas
 // entram nos extremos de corte e de apoio, inclusive entre amostras do MDT.
 const apoios=[];
 let maxCut=0,maxFill=0,j=0;
 for(const p of steps){
   let anterior=profileAt(perfil.rows,p.start);
   const visitar=ponto=>{
     const da=p.floor-anterior.z,db=p.floor-ponto.z;
     maxCut=Math.max(maxCut,-da,-db);maxFill=Math.max(maxFill,da,db);
     if(ponto.s>anterior.s&&(da>1e-6||db>1e-6)){
       const cruza=da*db<=0?anterior.s+(ponto.s-anterior.s)*da/(da-db):null;
       const start=da>0?anterior.s:cruza,end=db>0?ponto.s:cruza,depth=Math.max(da,db);
       const ultimo=apoios.at(-1);
       if(ultimo&&start<=ultimo.end+1e-8){ultimo.end=end;ultimo.depth=Math.max(ultimo.depth,depth);}
       else apoios.push({start,end,depth});
     }
     anterior=ponto;
   };
   while(j<perfil.rows.length&&perfil.rows[j].s<p.end)visitar(perfil.rows[j++]);
   visitar(profileAt(perfil.rows,p.end));
 }
 return {...perfil,steps,count:steps.length,height:perfil.drop/steps.length,maxCut,maxFill,apoios,malhaPisos,ajustesPiso:alteracoes};
}

function resultadoDoAjuste(r,ajustes,repor){
 const alterado=aplicarEstacas(r,ajustes,repor);
 return r.Q>0?dimensionar(alterado,r.Q,r.dimensionamento?.modo||'fixed'):alterado;
}
function esticarPiso(perfil,index,comprimento){
 if(!Number.isInteger(index)||index<1||index>perfil.count||perfil.count<2)throw Error('São necessários dois pisos para mover a divisa.');
 if(!finite(comprimento)||comprimento<0)throw Error('Informe um comprimento maior ou igual a zero.');
 const p=perfil.steps[index-1],ultimo=index===perfil.count,vizinho=perfil.steps[ultimo?index-2:index];
 const limite=p.tread+vizinho.tread;
 if(comprimento>limite+1e-8)throw Error('O piso ultrapassa o espaço dos dois degraus vizinhos.');
 const piso=pisoNulo(comprimento)?0:pisoNulo(limite-comprimento)?limite:comprimento;
 const antiga=ultimo?p.start:p.end,nova=ultimo?p.end-piso:p.start+piso;
 const base=malhaDosPisos(perfil),ajustes={},repor={...base.repor};
 for(let i=1;i<base.estacas.length-1;i++)if(base.estacas[i]===antiga)ajustes[i]=nova;
 if(piso===0||piso===limite){
   const removido=piso===0?p:vizinho;
   const direito=ultimo?p:vizinho;
   repor[removido.ordem??removido.index]={piso:removido.tread,lado:removido===direito?'esquerda':'direita'};
 }
 return resultadoDoAjuste(perfil,ajustes,repor);
}
function reporPiso(r,ordem){
 const base=malhaDosPisos(r),registro=base.repor[ordem],marcas=base.estacas;
 if(!registro||marcas[ordem]!==marcas[ordem-1])throw Error('O piso escolhido já está ativo.');
 const s=marcas[ordem],ajustes={};
 for(const lado of [registro.lado,registro.lado==='esquerda'?'direita':'esquerda']){
   const dir=lado==='esquerda'?-1:1,inicio=dir<0?ordem-1:ordem;
   let fim=inicio;
   while(fim>=0&&fim<marcas.length&&marcas[fim]===s)fim+=dir;
   if(fim<0||fim===marcas.length)continue;
   const espaco=Math.abs(marcas[fim]-s);
   if(espaco<2*MEIO_CENTIMETRO+1e-8)continue;
   const piso=registro.piso>=MEIO_CENTIMETRO&&espaco-registro.piso>=MEIO_CENTIMETRO+1e-8?registro.piso:espaco/2;
   for(let i=inicio;i!==fim;i+=dir)ajustes[i]=s+dir*piso;
   return resultadoDoAjuste(r,ajustes,base.repor);
 }
 throw Error('Amplie um piso vizinho para abrir espaço para a reposição.');
}
function redistribuirNappe(perfil,Q){
 if(perfil.material?.kind==='gabion'){
   const angulo=Math.atan(perfil.drop/perfil.length)*180/Math.PI;
   if(dadosGabiao(perfil.material)||Math.round(angulo*10)!==266||perfil.steps.some(p=>Math.abs(perfil.material.thickness/p.height-1)>1e-6))return aplicarEstacas(perfil);
   const ajustes={};let queda=0;
   for(const p of perfil.steps.slice(0,-1)){
     queda+=p.height;ajustes[p.ordem??p.index]=perfil.length*queda/perfil.drop;
   }
   return aplicarEstacas(perfil,ajustes);
 }
 // Na inclinação média, pisos proporcionais aos espelhos fornecem uma solução
 // inicial com a mesma extensão e o mesmo desnível. O arredondamento da largura
 // deixa folga para aproximar as divisas da posição indicada pelo MDT.
 const razao=perfil.drop/perfil.length,angulo=Math.atan(razao)*180/Math.PI;
 if(angulo<=3.4||angulo>=60)return aplicarEstacas(perfil);
 const bs=bounds(razao).nappe;
 const larguraLimite=Math.max(...perfil.steps.map(p=>Q/Math.sqrt(G*(p.height*bs)**3)));
 const largura=Math.max(perfil.width,(Math.floor(larguraLimite*20)+1)/20),yc=Math.cbrt((Q/largura)**2/G);
 const inclinacaoMin=Math.tan(3.4*Math.PI/180),inclinacaoMax=Math.tan(Math.PI/3);
 const limites=perfil.steps.map(p=>{
   const normal=p.height/razao;
   const min=p.height/Math.min(inclinacaoMax,(.89-yc/p.height)/.4),max=p.height/inclinacaoMin;
   // Aparta as divisas dos limites abertos, mesmo junto às inclinações extremas.
   return {min:Math.min(normal,Math.max(MEIO_CENTIMETRO,min+Math.min(.0001,(normal-min)/2))),
           max:Math.max(normal,max-Math.min(.0001,(max-normal)/2))};
 });
 const n=limites.length,minRestante=Array(n+1).fill(0),maxRestante=Array(n+1).fill(0);
 for(let i=n-1;i>=0;i--){minRestante[i]=minRestante[i+1]+limites[i].min;maxRestante[i]=maxRestante[i+1]+limites[i].max;}
 const ajustes={};let anterior=0;
 for(let i=0;i<n-1;i++){
   const minimo=Math.max(anterior+limites[i].min,perfil.length-maxRestante[i+1]);
   const maximo=Math.min(anterior+limites[i].max,perfil.length-minRestante[i+1]);
   anterior=Math.max(minimo,Math.min(maximo,perfil.steps[i].end));
   ajustes[i+1]=anterior;
 }
 return aplicarEstacas(perfil,ajustes);
}

function rational({C,areaM2,i,T,tc,idf}){
 if(!finite(C)||C<0||C>1)throw Error('Informe C entre zero e um para toda a bacia.');positive(areaM2,'A área contribuinte');
 if(idf){positive(T,'O período de retorno');positive(tc,'O tempo de concentração');if(![idf.K,idf.a,idf.b,idf.c].every(finite)||!(idf.K>0)||!(tc+idf.b>0))throw Error('Coeficientes IDF inválidos.');i=idf.K*Math.pow(T,idf.a)/Math.pow(tc+idf.b,idf.c);}
 positive(i,'A intensidade da chuva');const Q=C*i*areaM2/3600000;
 return {method:'rational',C,areaM2,i,T:idf?T:null,tc:idf?tc:null,idf:idf?{K:idf.K,a:idf.a,b:idf.b,c:idf.c}:null,Q};
}
function profileAt(rows,s){
 if(s<=0)return {...rows[0],s:0};if(s>=rows.at(-1).s)return {...rows.at(-1)};
 let lo=0,hi=rows.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(rows[m].s<s)lo=m;else hi=m;}
 const a=rows[lo],b=rows[hi],t=(s-a.s)/(b.s-a.s);return {s,x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y),z:a.z+t*(b.z-a.z)};
}
const depressionDefaults=Object.freeze({depth:0.25,length:3});

// Estações e cotas são as do perfil original. Os cruzamentos com a soleira
// são interpolados para que a extensão não dependa da contagem de amostras.
function outletDepressions(rows,outlet,maxDepth,maxLength){
  if(!finite(maxDepth)||maxDepth<0||!finite(maxLength)||maxLength<0)
    throw Error('Informe limites de desnível e extensão maiores ou iguais a zero para o filtro de depressões.');
  const ranges=[],eps=1e-6;
  const depth=z=>Math.abs(outlet-z)<=eps?0:outlet-z;
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i],da=depth(a.z),db=depth(b.z);
    if(da<=0&&db<=0)continue;
    let start=a.s,end=b.s;
    if(da<=0||db<=0){
      const cross=a.s+(b.s-a.s)*da/(da-db);
      if(da<=0)start=cross;
      else end=cross;
    }
    const previous=ranges.at(-1);
    if(previous&&start<=previous.end+eps){
      previous.end=end;
      previous.depth=Math.max(previous.depth,da,db);
    }else{
      ranges.push({start,end,depth:Math.max(da,db)});
    }
  }
  const number=v=>v.toLocaleString('pt-BR',{maximumFractionDigits:3});
  for(const r of ranges){
    const length=r.end-r.start;
    if(r.depth>maxDepth+eps||length>maxLength+eps){
      throw Error('Entre as estacas '+number(r.start)+' e '+number(r.end)+' m, o terreno fica até '+
        number(r.depth)+' m abaixo da saída em '+number(length)+' m de extensão. O filtro admite '+
        number(maxDepth)+' m de desnível e '+number(maxLength)+' m de extensão. Confira o rebaixo, o traçado ou os limites em Ajustes do perfil.');
    }
  }
  return ranges;
}

function design(input,o={}){
 if(!Array.isArray(input)||input.length<2||input.length>MAX_SAMPLES)throw Error('Perfil de terreno inválido.');
 const maxHeight=positive(o.stepHeight??o.maxHeight,'A altura do degrau'),width=positive(o.width,'A largura');
 const cut=o.cut??0;if(!finite(cut)||cut<0)throw Error('O rebaixo não pode ser negativo.');
 let rows=input.map(p=>({...p}));
 for(let i=0;i<rows.length;i++){const p=rows[i];if(![p.s,p.x,p.y,p.z].every(finite))throw Error('O MDT não cobre toda a linha ou contém células sem cota.');if((i===0&&Math.abs(p.s)>1e-6)||(i&&p.s<=rows[i-1].s))throw Error('Estaqueamento inválido no perfil.');}
 const length=positive(rows.at(-1).s,'O comprimento');
 const reversed=o.direction==='reverse'||(o.direction!=='forward'&&rows.at(-1).z>rows[0].z);
 if(reversed)rows=rows.reverse().map(p=>({...p,s:length-p.s}));
 const z0=rows[0].z-cut,z1=rows.at(-1).z-cut,drop=z0-z1;
 if(!(drop>.01))throw Error('A escada precisa descer entre a entrada e a saída. Inverta ou ajuste a linha.');
 const depressions=outletDepressions(rows,z1,o.dipDepth??depressionDefaults.depth,o.dipLength??depressionDefaults.length);
 const count=Math.max(1,Math.ceil(drop/maxHeight-1e-10));if(count>MAX_STEPS)throw Error('O perfil exige mais de 1.000 degraus. Aumente a altura máxima ou divida a escada.');
 const height=drop/count,modulo=o.stepHeight??height,marks=[0];let i=1;
 for(let j=1;j<count;j++){
  const target=z0-j*modulo+cut;while(i<rows.length&&rows[i].z>target)i++;
  if(i>=rows.length)throw Error('Não foi possível ajustar os degraus ao perfil.');
  const a=rows[i-1],b=rows[i],t=(a.z-target)/(a.z-b.z);marks.push(a.s+t*(b.s-a.s));
 }
 marks.push(length);
 const steps=marks.slice(1).map((end,j)=>{
  const start=marks[j],tread=end-start;if(tread<0)throw Error('O perfil produz uma estaca fora de ordem. Ajuste a linha ou a altura.');
  const top=z0-j*modulo,floor=j===count-1?z1:z0-(j+1)*modulo;
  const espelho=o.stepHeight!=null?top-floor:height;
  return {index:j+1,start,end,tread,height:espelho,top,floor,hydraulic:o.Q>0&&tread>0?regime(o.Q,width,espelho,tread,o.material):null};
 });
 let maxCut=0,j=0;for(const p of rows){while(j<steps.length-1&&p.s>=steps[j].end-1e-8)j++;maxCut=Math.max(maxCut,p.z-steps[j].floor);}
 // A preceding uphill hump is excavated, never hidden or replaced by a
 // fabricated downhill DEM. The full profile and maximum cut remain visible.
 const uphill=rows.slice(1).reduce((n,p,i)=>n+Math.max(0,p.z-rows[i].z),0);
 return {version:1,rows,steps,width,maxHeight,...(o.stepHeight!=null?{stepHeight:o.stepHeight}:{}),height,count,length,drop,z0,z1,cut,maxCut,uphill,depressions,reversed,Q:o.Q>0?o.Q:null,source:o.material?.kind==='gabion'?(o.material.tread==='covered'?ensaioGabiao.fonteRevestidos:ensaioGabiao.fonte):SOURCE,material:o.material||{kind:'concrete'}};
}
// A divisão do perfil é determinada antes de verificar o regime em cada piso.
// Variar B ou Q numa escada existente conserva o traçado e os degraus editados.
function divisaoDoPerfil(perfil,Q,largura,informado,anterior,adotada=null){
  if(adotada!=null){
    positive(adotada,'A altura do degrau');
    const count=Math.max(1,Math.ceil(perfil.drop/adotada-1e-10));
    if(count>MAX_STEPS)throw Error('Essa altura exige mais de 1.000 degraus.');
    return {count,origem:'alturaAdotada',maxHeight:adotada};
  }
  if(informado!=null&&(!Number.isInteger(informado)||informado<1||informado>MAX_STEPS))
    throw Error('Informe um número inteiro entre 1 e 1.000 para os degraus.');
  const existente=anterior?.malhaPisos?.estacas.length-1||anterior?.count;
  let count=informado??existente,origem=informado!=null?'informada':'existente';
  if(count==null){
    const incl=perfil.drop/perfil.length,angulo=Math.atan(incl)*180/Math.PI;
    if(Q>0&&largura>0&&perfil.material?.kind!=='gabion'&&angulo>3.4&&angulo<60){
      const yc=Math.cbrt((Q/largura)**2/G);
      // Maior N inteiro ainda no lado nappe do limite médio yc/(queda/N).
      // O MDT define os pisos reais; o regime é verificado novamente em cada um.
      count=Math.max(1,Math.ceil(perfil.drop*bounds(incl).nappe/yc-1e-10)-1);
      origem='nappeMedio';
    }else{
      const espessura=perfil.material?.kind==='gabion'?perfil.material.thickness:null;
      const modulo=espessura>0?espessura:.30;
      count=Math.max(1,Math.ceil(perfil.drop/modulo-1e-10));
      origem=espessura>0?'moduloGabiao':'geometrica';
    }
  }
  if(count>MAX_STEPS)throw Error('A divisão sugerida excede 1.000 degraus. Confira o número de degraus em Geometria dos degraus.');
  const mesmoLimite=existente===count&&anterior.maxHeight>0&&Math.ceil(perfil.drop/anterior.maxHeight-1e-10)===count;
  return {count,origem,maxHeight:mesmoLimite?anterior.maxHeight:perfil.drop/count};
}

function profileAxis(r){return r.rows.filter((p,i,a)=>!i||i===a.length-1||Math.abs((p.x-a[i-1].x)*(a[i+1].y-p.y)-(p.y-a[i-1].y)*(a[i+1].x-p.x))>1e-7).map(p=>[p.x,p.y]);
}
function drawing(r){
 const a=route(profileAxis(r)),half=r.width/2;
 const crossAt=s=>{
  let i=1;while(i<a.stations.length-1&&a.stations[i]<s-1e-7)i++;
  const p=profileAt(r.rows,s),v=[a.points[i][0]-a.points[i-1][0],a.points[i][1]-a.points[i-1][1]],len=Math.hypot(...v);let n=[-v[1]/len,v[0]/len],scale=half;
  if(i<a.points.length-1&&Math.abs(a.stations[i]-s)<1e-6){const w=[a.points[i+1][0]-a.points[i][0],a.points[i+1][1]-a.points[i][1]],wl=Math.hypot(...w),m=[n[0]-w[1]/wl,n[1]+w[0]/wl],ml=Math.hypot(...m);if(ml<1e-6)throw Error('A linha faz um retorno fechado. Ajuste a curva da escada.');m[0]/=ml;m[1]/=ml;const dot=m[0]*n[0]+m[1]*n[1];if(dot<.5)throw Error('A escada tem uma curva muito fechada. Suavize o eixo.');scale/=dot;n=m;}
  return {s,left:[p.x+n[0]*scale,p.y+n[1]*scale],right:[p.x-n[0]*scale,p.y-n[1]*scale]};
 };
 const vertices=a.stations.map(crossAt);simple(vertices.map(v=>v.left),'A borda esquerda');simple(vertices.map(v=>v.right),'A borda direita');
 const features=[],edges=[[],[]],edgeZ=[[],[]];
 for(const step of r.steps){
  const v=[crossAt(step.start),...vertices.filter(v=>v.s>step.start+1e-7&&v.s<step.end-1e-7),crossAt(step.end)];
  for(const [k,side] of ['left','right'].entries()){
   edges[k].push(v[0][side]);edgeZ[k].push(step.top);
   for(const q of v){edges[k].push(q[side]);edgeZ[k].push(step.floor);}
  }
  const p=v[0];features.push({geom:[p.left,p.right],zg:[step.top,step.top],props:{TIPO:'Crista do degrau',DEGRAU:step.index,ESTACA_M:step.start,PISO_M:step.tread,ALTURA_M:step.height,COTA:step.top,REGIME:step.hydraulic?.regime||'',Q_M3S:r.Q}});
  features.push({geom:[p.left,p.right],zg:[step.floor,step.floor],props:{TIPO:'Pé do degrau',DEGRAU:step.index,ESTACA_M:step.start,PISO_M:step.tread,ALTURA_M:step.height,COTA:step.floor,REGIME:step.hydraulic?.regime||'',Q_M3S:r.Q}});
 }
 const last=crossAt(r.length);features.push({geom:[last.left,last.right],zg:[r.z1,r.z1],props:{TIPO:'Saída',ESTACA_M:r.length,COTA:r.z1,Q_M3S:r.Q}});
 edges.forEach((geom,k)=>features.push({geom,zg:edgeZ[k],props:{TIPO:k?'Borda direita':'Borda esquerda',Q_M3S:r.Q}}));
 return features.map(f=>({...f,multi:false}));
}
root.GeoMineHydraulicStairsEngine=Object.freeze({G,SOURCE,freeboardDefault:BORDA_LIVRE_PADRAO,divisaoDoPerfil,cotaTopo,faixasDoCoroamento,baseNaFaixa,niveisPerfil,lerCotasAgua,ensaioGabiao,limitesGabiao,maximoQEnsaio,route,samplePlan,design,dimensionar,aplicarEstacas,esticarPiso,reporPiso,redistribuirNappe,drawing,profileAxis,regime,bounds,rational,profileAt,depressionDefaults,limits:{samples:MAX_SAMPLES,steps:MAX_STEPS}});
})(typeof window!=='undefined'?window:globalThis);
/* Terrain-driven stepped chute. Native drawing retains mouse, touch, pen and
   snap behavior. The result is an independent XYZ engineering line layer. */
(function(root){
'use strict';
const E=root.GeoMineHydraulicStairsEngine,$=id=>document.getElementById('stairs'+id),clone=v=>JSON.parse(JSON.stringify(v));
const num=v=>v==null||String(v).trim()===''?NaN:Number(String(v).trim().replace(',','.'));
const fmt=v=>Number.isFinite(v)?(root.GeoMineNumberFormat?.format(v,2)??v.toFixed(2)):'—';
const flow=Q=>Q>0&&Q<.005?fmt(Q*1000)+' L/s':fmt(Q)+' m³/s';
const html=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const label={porous:'Poroso · escoamento interno',unverified:'Sem classificação experimental',nappe:'Nappe · quedas livres',transition:'Transição',skimming:'Skimming · escoamento deslizante',outside:'Fora da faixa'};
const colors={porous:'#73579f',unverified:'#647481',nappe:'#226fa2',transition:'#b25a06',skimming:'#177958',outside:'#765778'};
const state={job:null,review:null,preview:null,drawing:null,candidates:[],basin:null,anchor:null,target:null,project:null,pedido:null,amostras:null,versaoAplicada:-1};
const layer=id=>S.layers.find(L=>String(L.id)===String(id)),raster=id=>S.rasters.find(R=>String(R.id)===String(id));
const models=()=>S.rasters.filter(r=>r.d&&root.GeoMineChannelDEM?.isElevation(r));
const lineLayers=()=>S.layers.filter(L=>L.gtype==='line'&&!L._slopeHachures&&!L._hydraulicStairs&&L.features?.length);
function parts(f){return f?.multi&&Array.isArray(f.geom?.[0]?.[0])?f.geom:[f?.geom||[]];}
function metric(){const p=proj4(S.workCRS).oProj;if(p.projName!=='utm'||Math.abs((p.to_meter||1)-1)>1e-9)throw Error('Defina o CRS UTM em metros da região para desenhar a escada.');}
function options(el,rows,value,empty=null){el.replaceChildren();if(empty!=null)el.add(new Option(empty,''));for(const [v,t] of rows)el.add(new Option(t,String(v)));if(rows.some(r=>String(r[0])===String(value)))el.value=String(value);}
function selectedLine(){const L=layer($('Layer').value),i=Number($('Feature').value),f=L?.features?.[i];if(!L||!f||$('Feature').value==='')throw Error('Escolha a linha da escada.');const pp=parts(f);if(pp.length!==1)throw Error('Escolha uma linha de uma única parte. Separe as partes antes de dimensionar.');return {L,f,index:i,axis:pp[0].map(p=>L.crs===S.workCRS?p.slice(0,2):proj4(L.crs,S.workCRS,p.slice(0,2)))};}
function featureOptions(index){const L=layer($('Layer').value);options($('Feature'),(L?.features||[]).map((f,i)=>[i,(f.props?.NOME||f.props?.NAME||f.props?.TIPO||'Linha')+' · '+(i+1)]),index);}
function key(L,i){return String(L.id)+':'+i;}
function getProps(f,names){for(const name of names){const k=Object.keys(f?.props||{}).find(k=>k.toUpperCase()===name.toUpperCase()),v=k!=null?num(f.props[k]):NaN;if(Number.isFinite(v))return v;}return NaN;}
function basinInfo(L,f,index){
 const fields=L._runoffZones?.fields||{},area=measureFeature(L,f).area;
 const C=getProps(f,[fields.C_MEDIO||'C_MEDIO','C_POND','COEF_C','C_RACIONAL']);
 let coverage=getProps(f,[fields.COBERT_PCT||'COBERT_PCT']);
 const covered=getProps(f,[fields.AREA_C||'AREA_C']),base=getProps(f,[fields.AREA_BASE||'AREA_BASE']);
 if(!Number.isFinite(coverage)&&covered>=0&&base>0)coverage=covered/base*100;
 // A C field without a partial-coverage marker is an authored basin value.
 if(!Number.isFinite(coverage)&&Number.isFinite(C)&&!L._runoffZones)coverage=100;
 const rings=parts(f).map(r=>r.map(p=>L.crs===S.workCRS?p.slice(0,2):proj4(L.crs,S.workCRS,p.slice(0,2))));
 const outlets=[],name=f.props?.EXUTORIO;
 for(const P of S.layers.filter(P=>P.gtype==='point'&&(P._exutorios||/exut[oó]rio/i.test(P.name))))for(const p of P.features||[]){
  if(name&&String(p.props?.NOME)===String(name)||!name&&String(p.props?.BACIA_ID)===String(L._runoffZones?.sourceLayerId||L.id))for(const xy of parts(p)[0])outlets.push(P.crs===S.workCRS?xy.slice(0,2):proj4(P.crs,S.workCRS,xy.slice(0,2)));
 }
 for(const pair of [['E_PONTO','N_PONTO'],['E_CELULA','N_CELULA']]){const x=getProps(f,[pair[0]]),y=getProps(f,[pair[1]]);if(Number.isFinite(x)&&Number.isFinite(y))outlets.push(L.crs===S.workCRS?[x,y]:proj4(L.crs,S.workCRS,[x,y]));}
 return {L,f,index,key:key(L,index),name:String(f.props?.NOME||f.props?.NAME||L.name)+(L.features.length>1?' · '+(index+1):''),area,C,coverage,
  Q:getProps(f,['Q_M3S','VAZAO_M3S','Q_PROJETO','Q_PROJ','Q']),tc:getProps(f,['TC_MIN','TC_MINUTOS']),rings,outlets,
  semantic:!!L._runoffZones||/bacia|contribui|[áa]reas? destino/i.test(L.name)||!!name};
}
function basinOptions(value){
 const rows=[];for(const L of S.layers.filter(L=>L.gtype==='polygon'&&!L._hydraulicStairs))for(let i=0;i<(L.features||[]).length;i++)try{const b=basinInfo(L,L.features[i],i);if(b.area>0)rows.push(b);}catch(_){}
 state.candidates=rows;options($('Basin'),rows.map(b=>[b.key,b.name]),value,'Automática pela entrada da linha');
 state.basin=rows.find(b=>b.key===$('Basin').value)||null;basinUI();
}
function chooseBasin(start,tolerance){
 if($('Basin').value){const b=state.candidates.find(b=>b.key===$('Basin').value);if(!b)throw Error('A bacia escolhida não está disponível.');return {b,why:'Bacia indicada'};}
 const possible=state.candidates.filter(b=>b.semantic).map(b=>({...b,distance:b.outlets.length?Math.min(...b.outlets.map(p=>Math.hypot(p[0]-start[0],p[1]-start[1]))):Infinity}));
 let list=possible.filter(b=>b.distance<=tolerance),why='Exutório próximo à entrada';
 if(!list.length){list=possible.filter(b=>cnBaciaContem(start[0],start[1],b.rings));why='Entrada contida na bacia';}
 // C-médio copies and their original geometry represent the same basin.
 const distinct=[];for(const b of list){const same=distinct.findIndex(q=>Math.abs(q.area-b.area)<=Math.max(1e-6,b.area*1e-9)&&JSON.stringify(q.rings)===JSON.stringify(b.rings));if(same<0)distinct.push(b);else if((b.coverage>=99.99&&b.C>=0)||(b.Q>0&&!(distinct[same].Q>0)))distinct[same]=b;}
 if(distinct.length!==1)return {b:null,why:distinct.length?'Mais de uma bacia atende à entrada. Escolha a bacia no card 2.':'Nenhuma bacia identificada. Escolha a camada/feição no card 2.'};
 return {b:distinct[0],why};
}
function basinUI(why=''){
 const b=state.basin;$('BasinInfo').textContent=b?b.name+' · '+fmt(b.area/10000)+' ha'+(why?' · '+why:''):(why||'A entrada da escada será relacionada ao exutório da bacia.');
 $('CInfo').textContent=b&&Number.isFinite(b.C)?'C ponderado: '+fmt(b.C)+' · cobertura '+fmt(b.coverage)+'%':'C ponderado ainda não disponível para esta bacia.';
 $('SavedInfo').textContent=b?.Q>0?'Q registrada: '+flow(b.Q):'A bacia não possui uma vazão registrada.';
 const tc=$('Tc');if(!tc.value||tc.dataset.basin){tc.value=b?.tc>0?b.tc:'';if(b?.tc>0)tc.dataset.basin=b.key;else delete tc.dataset.basin;}
 sync();
}
function effectiveMode(){return $('QMode').value==='auto'?(state.basin?.Q>0?'saved':'rational'):$('QMode').value;}
function sync(){
 const mode=effectiveMode();
 exibirCamposDesenho();
 $('Gabion').hidden=$('Material').value!=='gabion';
 $('EntryBox').hidden=$('TreadFace').value!=='covered'||$('RiserFace').value!=='open';
 $('WidthLabel').textContent='Largura útil (m)';$('Rearrange').hidden=$('Sizing').value!=='nappe';
 for(const field of [$('Width')]){
   field.parentElement.querySelector('[data-stairs-step="-1"]').disabled=!(field.valueAsNumber>Number(field.min));
 }
 $('SavedBox').hidden=mode!=='saved';$('RationalBox').hidden=mode!=='rational';$('ManualBox').hidden=mode!=='manual';
 $('ManualCBox').hidden=$('CMode').value!=='manual';$('IDFBox').hidden=$('RainMode').value!=='idf';$('IntensityBox').hidden=$('RainMode').value==='idf';
 $('IDFInfo').textContent=S.hidro?.idf?'Curva IDF do projeto.':'Sem curva IDF: informe-a em Chuva de projeto ou use uma intensidade informada.';
}
function clearPreview(){if(state.preview)try{map.removeLayer(state.preview);}catch(_){}state.preview=null;}
let timerQ=0,versaoFormulario=0;
function entradasCompletas(){
 return !!($('Layer')?.value&&$('Feature')?.value!==''&&$('Raster')?.value&&($('QMode')?.value!=='manual'||num($('Q')?.value)>0));
}
function botaoGerar(){if($('Commit'))$('Commit').disabled=!entradasCompletas();}
function analyze(){
 if(state.job&&state.analise)return state.analise;
 const pending=analisarDados();state.analise=pending;return pending;
}
const camposMaterial=['Material','Thickness','StoneMin','StoneMax','TreadFace','RiserFace','EntryFace','Support','FillMatch'];
const ehGabiao=r=>r.material?.kind==='gabion';
const nomeMaterial=r=>ehGabiao(r)?'Colchão de gabião':'Concreto liso';
function lerMaterial(){
  if($('Material').value!=='gabion')return {kind:'concrete'};
  const valor=id=>$(id).value===''?null:num($(id).value);
  return {kind:'gabion',thickness:valor('Thickness'),stoneMin:valor('StoneMin'),stoneMax:valor('StoneMax'),
    tread:$('TreadFace').value,riser:$('RiserFace').value,entry:$('EntryFace').value,support:$('Support').value,fill:$('FillMatch').value};
}
function restaurarMaterial(m={}){
  const valores=[m.kind||'concrete',m.thickness,m.stoneMin,m.stoneMax,m.tread,m.riser,m.entry,m.support,m.fill];
  camposMaterial.forEach((id,i)=>{$(id).value=valores[i]??'';});
}
const motivosGabiao={dados:'Informe a espessura, as dimensões das pedras e as condições das faces e da base.',
  pedras:'Confira a ordem dos diâmetros e se a maior pedra cabe na espessura do colchão.',
  faces:'A combinação de faces e base difere das configurações ensaiadas.',
  enchimento:'Confira a semelhança da granulometria e da permeabilidade com o enchimento ensaiado.',
  inclinacao:'O ensaio usou piso igual ao dobro do espelho (26,6°).',
  espessura:'No ensaio, a espessura do colchão era igual à altura do espelho.',
  vazao:'A vazão relativa está fora do intervalo observado em laboratório.',limiar:'A vazão coincide com um limiar experimental entre dois regimes.'};
function avisoGabiao(r){
  const grupos=new Map();
  for(const p of r.steps){const k=p.hydraulic?.reason;if(!k)continue;if(!grupos.has(k))grupos.set(k,[]);grupos.get(k).push(p.index);}
  if(!grupos.size)return '';
  const fora=r.steps.filter(p=>p.hydraulic&&Math.round(p.hydraulic.angle*10)!==266&&p.hydraulic.reason!=='inclinacao');
  if(fora.length)grupos.set('inclinacao',[...(grupos.get('inclinacao')||[]),...fora.map(p=>p.index)].sort((a,b)=>a-b));
  return '<div class="stairs-alert" role="note"><b>Comparação experimental pendente</b>'+[...grupos].map(([k,indices])=>'<div>'+listaDegraus(indices)+'. '+html(motivosGabiao[k])+'</div>').join('')+'</div>';
}
function resumoConcreto(r){
  const n={};for(const p of r.steps){const k=p.hydraulic?.concreteReference;if(k)n[k]=(n[k]||0)+1;}
  return Object.entries(n).map(([k,v])=>v+' '+nomesRegime[k]).join(' · ');
}
function metodoGabiao(r){
  const m=r.material,e=E.ensaioGabiao,lim=E.limitesGabiao(m);
  const face=v=>v==='open'?'permeável':v==='covered'?'com revestimento liso e impermeável':v==='other'?'com outro revestimento':'a informar';
  const bandas=lim?'<p>Limiares observados de yc/h'+(lim.porous?' · poroso/nappe '+fmt(lim.porous):'')+' · nappe/transição '+fmt(lim.nappe)+' · transição/skimming '+fmt(lim.skimming)+'.</p>':'';
  return '<p><b>Colchão de gabião</b> · espessura '+fmt(m.thickness)+' m · pedras '+fmt(m.stoneMin)+' a '+fmt(m.stoneMax)+' mm. Piso '+face(m.tread)+' · espelho '+face(m.riser)+' · base '+(m.support==='sealed'?'impermeável':m.support==='open'?'permeável':'a informar')+(m.tread==='covered'?' · primeiro piso '+face(m.entry):'')+'.</p>'+bandas+
    '<p>q = Q/B é a vazão por metro de largura na entrada. yc = ∛(q²/g). A vazão de projeto inclui a parcela que pode atravessar as pedras. A comparação usa o yc/h e a inclinação local de cada degrau.</p>'+
    '<p>Os ensaios usaram dez degraus uniformes, com espelho de 0,10 m, piso de 0,20 m e largura de 0,52 m, sobre base impermeável. Os resultados por degrau são uma referência por semelhança. A repartição entre vazão superficial e interna, a dissipação e a capacidade das paredes exigem verificação própria.</p>'+
    '<p>A sugestão inicial de largura usa b = (8Q²/g)⅕. Ao visar quedas livres, o programa verifica o intervalo de largura correspondente ao regime nappe dos degraus comparáveis. A memória distingue os degraus pendentes e o resultado impermeável para a mesma geometria.</p>'+
    '<p><a target="_blank" rel="noopener" href="'+e.fonte+'">Wüthrich e Chanson (2014) · gabião exposto</a> · <a target="_blank" rel="noopener" href="'+e.fonteRevestidos+'">Wüthrich e Chanson (2015) · pisos revestidos, tabela 2</a></p>';
}
function diagramaGabiao(r,p,nota){
  const v=p.hydraulic,ref=E.ensaioGabiao,lim=E.limitesGabiao(r.material),l=34,dir=274,t=30,b=153;
  const aTeste=Math.atan(ref.altura/ref.piso)*180/Math.PI,maiorA=Math.max(30,Math.ceil(Math.max(...r.steps.map(s=>s.hydraulic.angle))/15)*15);
  const maxY=Math.max(2,Math.ceil(Math.max(...r.steps.map(s=>s.hydraulic.y))*1.07*2)/2);
  const X=a=>l+(dir-l)*a/maiorA,Y=y=>b-(b-t)*y/maxY;
  let svg='<text x="3" y="13">yc/h</text><text x="'+(dir+49)+'" y="13" text-anchor="end">Q (m³/s)</text>';
  for(let i=0;i<=4;i++){
    const y=i*maxY/4,py=Y(y);svg+='<path d="M'+l+' '+py+'H'+dir+'" stroke="#c2cdd3" stroke-width=".65"/><text x="'+(l-4)+'" y="'+(py+3)+'" text-anchor="end">'+fmt(y)+'</text><text x="'+(dir+4)+'" y="'+(py+3)+'">'+fmt(r.width*Math.sqrt(E.G*(y*p.height)**3))+'</text>';
  }
  for(let a=0;a<=maiorA;a+=15){svg+='<text x="'+X(a)+'" y="167" text-anchor="middle">'+a+'°</text>';}
  const curva=Q=>Math.cbrt((Q/ref.largura)**2/E.G)/ref.altura;
  const low=curva(ref.qMin),high=curva(E.maximoQEnsaio(r.material));
  if(lim){const faixas=[[low,lim.porous,'porous'],[Math.max(low,lim.porous),lim.nappe,'nappe'],[lim.nappe,lim.skimming,'transition'],[lim.skimming,high,'skimming']];
    for(const [de,ate,k] of faixas){if(ate<=de)continue;svg+='<path d="M'+X(aTeste)+' '+Y(de)+'V'+Y(ate)+'" stroke="'+colors[k]+'" stroke-width="5"><title>'+nomesRegime[k]+' · ensaio a 26,6°</title></path>';}
    svg+='<text x="'+X(aTeste)+'" y="24" text-anchor="middle">Ensaio 26,6°</text>';}
  for(const s of r.steps){const u=s.hydraulic;svg+='<circle data-regime-degrau="'+s.index+'" cx="'+X(u.angle)+'" cy="'+Y(u.y)+'" r="2.7" fill="'+colors[u.regime]+'"><title>D'+s.index+' · '+label[u.regime]+'</title></circle>';}
  svg+='<circle data-escada-ponto="'+p.index+'" cx="'+X(v.angle)+'" cy="'+Y(v.y)+'" r="4.4" stroke="#a51d35" stroke-width="1.8" fill="'+colors[v.regime]+'"><title>D'+p.index+' · '+label[v.regime]+'</title></circle><text x="154" y="185" text-anchor="middle">Inclinação do degrau (°)</text>';
  const H=242+(nota?17:0);
  return '<div class="stairs-plot">'+svgFrame('Colchão de gabião · vazão e regime por degrau',328,H,svg+frequenciasSVG(r)+notaDoDiagrama(nota,H))+'<div class="hint">Comparação local com o ensaio</div><div class="stairs-key">'+['porous','nappe','transition','skimming','unverified'].map(k=>'<span><i style="background:'+colors[k]+'"></i>'+nomesRegime[k]+'</span>').join('')+'</div></div>';
}
function faixaLocalGabiao(r,p){
  if(!ehGabiao(r)||!p?.hydraulic)return '';
  const v=p.hydraulic;
  const base='<div class="hint">D'+p.index+' · q de entrada '+fmt(v.q)+' m²/s · yc '+fmt(v.yc)+' m · yc/h '+fmt(v.y)+'.';
  if(!v.valid&&v.reason!=='vazao'&&v.reason!=='limiar')return base+'</div>';
  const Q=y=>r.width*Math.sqrt(E.G*(y*p.height)**3),e=E.ensaioGabiao;
  const minimo=Math.cbrt((e.qMin/e.largura)**2/E.G)/e.altura;
  const qMenor=Q(Math.max(minimo,v.porous)),qMaior=Q(v.nappe);
  return base+' Para esta seção, as quedas livres observadas correspondem a Q entre '+flow(qMenor)+' e '+flow(qMaior)+'. Para Q de projeto, largura entre '+fmt(r.width*r.Q/qMaior)+' e '+fmt(r.width*r.Q/qMenor)+' m.</div>';
}

const camposDesenho=['WallShape','WallLap','Freeboard','WaterMode','FlowFriction','WaterDepth','WaterLevels','LevelsQ','LevelsWidth','DimensionMode'];
function opcoesDesenho(){
  function valor(id,aceitaZero=false){
    const e=$(id),v=e.valueAsNumber;
    if(e.value===''&&!e.validity.badInput)return null;
    if(!Number.isFinite(v)||v<0||(!aceitaZero&&v===0))throw Error('Confira o campo '+e.labels[0].textContent+'.');
    return v;
  }
  const waterMode=$('WaterMode').value;
  return {wallShape:$('WallShape').value,wallLap:valor('WallLap',true),dimensions:$('DimensionMode').value,freeboard:valor('Freeboard',true)??E.freeboardDefault,waterMode,
    friction:waterMode==='auto'?valor('FlowFriction'):null,depth:waterMode==='depth'?valor('WaterDepth'):null,
    seriesQ:waterMode==='stations'?valor('LevelsQ'):null,seriesWidth:waterMode==='stations'?valor('LevelsWidth'):null,levels:waterMode==='stations'?E.lerCotasAgua($('WaterLevels').value):[]};
}
function vincularSerie(dados,anterior,Q,largura){
      if(dados.waterMode!=='stations'||!dados.levels.length)return;
      const velha=anterior?.profileDesign;
      const mesma=velha?.waterMode==='stations'&&JSON.stringify(velha.levels)===JSON.stringify(dados.levels);
      dados.seriesQ??=mesma?(velha.seriesQ??anterior.Q):Q;
      dados.seriesWidth??=mesma?(velha.seriesWidth??anterior.width):largura;
    }
    function exibirCamposDesenho(){
  const modo=$('WaterMode').value,patamares=$('WallShape').value==='stepped';
  $('WallLapBox').hidden=!patamares;$('WaterAuto').hidden=modo!=='auto';const gabiao=$('Material').value==='gabion';$('FlowFriction').hidden=gabiao;$('FlowFriction').labels[0].hidden=gabiao;$('DepthBox').hidden=modo!=='depth';$('LevelsBox').hidden=modo!=='stations';
  $('WallHeight').labels[0].textContent=patamares?'Altura adotada sobre o patamar (m)':'Altura adotada sobre a linha das cristas (m)';
  $('WallHint').textContent=(patamares?'Altura vertical constante sobre cada piso.':'Altura vertical sobre a linha que liga as cristas.')+' Em branco, a altura acompanha a sugestão. O valor informado vale para toda a escada. Zero oculta a mureta. A altura total já inclui a borda livre indicada.';
}
function restaurarDesenho(d={}){
  $('WallLap').value=d.wallLap??'';$('WallShape').value=d.wallShape||'inclined';$('DimensionMode').value=modoCotagem(d.dimensions);
  $('WaterMode').value=d.waterMode||'auto';$('WaterDepth').value=d.depth??'';$('FlowFriction').value=d.friction??'';$('Freeboard').value=d.freeboard??E.freeboardDefault.toFixed(2);
  $('LevelsQ').value=d.seriesQ??'';$('LevelsWidth').value=d.seriesWidth??'';
  $('WaterLevels').value=(d.levels||[]).map(p=>p.s+'; '+p.z).join('\n');exibirCamposDesenho();
}
function notasAgua(r,n){
  const tipos=new Set(n.trechos.map(s=>s.tipo)),a=[];
  if(tipos.has('d90'))a.push('A lâmina d90 é uma estimativa local de skimming uniforme e aerado.');
  if(tipos.has('critical'))a.push(n.usouRand?'A lâmina de referência considera a queda e o ressalto livre. Confira o nível de jusante antes da definição executiva.':n.usouCritica?'O nível d’água aguarda um perfil hidráulico. A reserva de altura usa yc sobre a linha das cristas. Para verificar a contenção, informe cotas, tirante ou resistência aplicável ao skimming.':'A vazão e a largura permitem calcular yc. Para verificar a contenção, informe os níveis d’água ou um tirante de projeto.');
  if(n.trechos.some((t,i)=>t.tipo==='critical'&&r.steps[i].hydraulic?.regime==='transition'))a.push('Em transição, a lâmina oscila. A reserva com profundidade crítica é preliminar. Informe cotas ou tirante de projeto para verificar o coroamento.');
  if(tipos.has('missing'))a.push('Há trechos que aguardam dados de nível d’água.');
  if(tipos.has('porous'))a.push('No regime poroso, parte da vazão atravessa o gabião. A altura ilustrada usa a vazão total de entrada.');
  if(tipos.has('below'))a.push('Há cotas de água abaixo do piso. Confira as estacas e o datum altimétrico.');
  if(!tipos.has('desatualizado')&&r.profileDesign?.waterMode==='stations'&&r.profileDesign?.levels?.length&&n.trechos.some((t,i)=>!t.pontos.length||t.pontos[0].s>r.steps[i].start+1e-6||t.pontos.at(-1).s<r.steps[i].end-1e-6))a.push('As cotas fornecidas cobrem apenas parte do eixo ou requerem revisão.');
  if(r.profileDesign?.waterMode==='stations'&&r.profileDesign?.seriesQ&&Math.abs(r.Q-r.profileDesign.seriesQ)>1e-7)a.push('Cotas associadas a Q '+flow(r.profileDesign.seriesQ)+'. Confira a série para a vazão atual.');
  if(r.profileDesign?.waterMode==='stations'&&r.profileDesign.seriesWidth&&Math.abs(r.width-r.profileDesign.seriesWidth)>1e-7)a.push('Cotas associadas à largura de '+metrosMureta(r.profileDesign.seriesWidth)+'. Confira a série para a largura atual.');
  return a;
}
const metrosMureta=v=>v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})+' m';
const motivoJuncao={galgamento:'Água acima do coroamento',noLimite:'Água no coroamento',folgaBaixa:'Borda livre insuficiente',riscoPreliminar:'Possível extravasamento pela referência de anteprojeto',semResguardo:'Mureta na cota ou abaixo do piso de montante',pendente:'Aguardando nível d’água',contido:'Água abaixo do coroamento'};
const coresJuncao={galgamento:'#b52537',noLimite:'#a85b03',folgaBaixa:'#a85b03',semResguardo:'#835a17',riscoPreliminar:'#a85b03'};
function referenciaDaParede(r){
  return formaTopo(r)==='inclined'?'sobre a linha das cristas':'sobre o patamar da mureta';
}
function avisoNivelParcial(n,compacto=false){
  const degraus=listaDegraus(n.pendentes);
  const onde=compacto&&degraus.length>48?n.pendentes.length+' degraus':degraus;
  return 'Verificação hidráulica pendente em '+onde+'.';
}
function tituloMureta(r,n,sec){
  if(!n.altura)return r.wallHeight===0?'Sem mureta':'Altura pendente de nível d’água';
  const local=metrosMureta(sec.m.topo-sec.p.floor),origem=r.wallHeight!=null?' (adotada)':n.parcial?' (anteprojeto parcial)':sec.m.hipotese?' (anteprojeto)':'';
  return local+' sobre o piso de D'+sec.p.index+origem+' · borda livre de projeto '+metrosMureta(n.borda)+(n.parcial?' · '+avisoNivelParcial(n,true):'');
}
function nomeJun(j){return 'D'+(j.index-1)+' → D'+j.index+(j.fimAvanco?' · fim do avanço':'');}
function resumoMureta(r,n){
  const texto=[];
  if(n.parcial)texto.push((n.automatica?'Altura preliminar baseada nos trechos avaliados. ':'')+avisoNivelParcial(n));
  if(n.sugerida!=null){
    const origem=n.usouRand?' · anteprojeto de queda livre':n.usouCritica?' · reserva preliminar com profundidade crítica':n.trechos.some(t=>t.tipo==='d90')?' · estimativa com lâmina aerada':'';
    texto.push('Altura de referência da mureta '+referenciaDaParede(r)+' · '+metrosMureta(n.sugerida)+origem+'. Borda livre '+(n.borda==null?'preliminar ':'adotada ')+metrosMureta(n.bl)+'.');
    if(!n.automatica&&r.wallHeight>0&&r.wallHeight<n.reserva-1e-7)texto.push('A altura informada de '+metrosMureta(r.wallHeight)+' fica abaixo da sugestão.');
  }
  if(n.folga!=null&&n.altura>0){
    const onde=' · D'+n.controle.index+' na estaca '+formatarMedida(n.controle.s)+' m';
    texto.push((n.folga< -1e-7?'Água acima da mureta em '+metrosMureta(-n.folga):'Menor borda livre '+metrosMureta(Math.max(0,n.folga)))+onde+(n.completo?'':' no trecho com nível disponível')+'.');
  }
  const extravasam=n.juncoes.filter(j=>j.situacao==='galgamento'),rasas=n.juncoes.filter(j=>j.situacao==='semResguardo');
  if(extravasam.length&&n.altura>0){const pior=extravasam.reduce((a,b)=>a.folga<=b.folga?a:b);texto.push('Extravasamento indicado em '+extravasam.length+' junção(ões). Maior excesso em '+nomeJun(pior)+' · '+metrosMureta(-pior.folga)+'.');}
  if(rasas.length&&n.altura>0)texto.push('Em '+rasas.length+' junção(ões), a parede chega à cota do piso anterior ou fica abaixo dela. Confira a contenção na mudança de patamar.');
  return texto;
}
function desenharAlertas(r,n,X,Y,editar){
  let g='';
  for(const [i,t] of n.trechos.entries()){
    const p=r.steps[i],h=n.altura;if(h<=0)continue;
    for(const f of t.alertas)g+='<path data-verificacao="'+(f.ref?'preliminar':'projeto')+'" data-extravasamento="'+p.index+'" d="M'+X(f.de)+' '+Y(E.baseNaFaixa(f.faixa,f.de)+h)+'L'+X(f.ate)+' '+Y(E.baseNaFaixa(f.faixa,f.ate)+h)+'" stroke="'+(f.ref?'#a85b03':'#b52537')+'" stroke-width="3" fill="none" pointer-events="none"/>';
  }
  for(const j of n.juncoes){
    const cor=coresJuncao[j.situacao];if(!cor||!n.altura)continue;
    const x=X(j.s),y=Y(j.baixo),m=y-11;
    const texto=nomeJun(j)+' · '+motivoJuncao[j.situacao]+(j.folga==null?'':' · folga '+metrosMureta(j.folga));
    g+='<g data-juncao="'+j.index+'" data-fim-avanco="'+(j.fimAvanco?'1':'0')+'" data-situacao="'+j.situacao+'" '+(editar?'role="button" tabindex="0" style="cursor:pointer" aria-label="'+texto+'"':'pointer-events="none"')+'><title>'+texto+'</title>'+
      '<path d="M'+x+' '+(m+3)+'V'+y+'" stroke="'+cor+'" stroke-width="1"/><path d="M'+x+' '+(m-3)+'l3 3 -3 3 -3 -3Z" stroke="'+cor+'" fill="'+(j.situacao==='galgamento'?cor:'white')+'" stroke-width="1.4"/>'+(editar?'<circle cx="'+x+'" cy="'+m+'" r="6.5" fill="transparent"/>':'')+'</g>';
  }
  return g;
}
function secaoDaJuncao(r,sec,n,yBase){
  const {p,j,m:med}=sec,agua=med.agua,pisoMontante=j.fimAvanco?p.floor:j.piso,alta=Math.max(j.montante,j.jusante,agua??-Infinity,j.piso),baixa=Math.min(p.floor,j.piso,j.baixo,agua??Infinity);
  const y=z=>yBase+82-58*(z-baixa)/Math.max(.05,alta-baixa),x=202,x0=90,x1=324;
  const cor=coresJuncao[j.situacao]||'#536372';
  let g='<g data-secao-juncao="'+j.index+'"><path d="M16 '+(yBase-4)+'H744" stroke="#d9e1e6"/><text x="19" y="'+(yBase+10)+'" font-weight="600">Junção '+nomeJun(j)+' · estaca '+formatarMedida(j.s)+' m</text>';
  if(n.altura>0)g+='<path d="M'+x0+' '+y(pisoMontante)+'V'+y(j.montante)+'H'+x+'V'+y(j.jusante)+'H'+x1+'V'+y(p.floor)+'H'+x+'V'+y(pisoMontante)+'Z" fill="#808080" fill-opacity=".3" stroke="#46515b" stroke-width="1.3"/>';
  if(agua!=null){
    g+=aguaNoCorte(x-20,x,y(pisoMontante),y(agua),med,'data-agua-montante');
    g+=aguaNoCorte(x,x+20,y(p.floor),y(agua),med,'data-na-juncao');
  }
  g+='<path d="M'+x0+' '+y(pisoMontante)+'H'+x+'V'+y(p.floor)+'H'+x1+'" stroke="#394f5f" stroke-width="2" fill="none"/>'+
     '<text x="'+x0+'" y="'+(yBase+98)+'">Montante · D'+(j.index-1)+'</text><text x="'+x1+'" y="'+(yBase+98)+'" text-anchor="end">Jusante · D'+j.index+'</text>';
  const valores=[['Coroamento de montante',metrosMureta(j.montante)],['Coroamento de jusante',metrosMureta(j.jusante)],[nomeAlturaAgua(med),med.lamina==null?'Pendente':metrosMureta(med.lamina)]];
  if(med.vao!=null)valores.push([nomeVaoAgua(med),metrosMureta(med.vao)]);
  else valores.push(['Altura acima do piso de montante',metrosMureta(j.resguardo)]);
  valores.forEach(([k,v],i)=>{const yy=yBase+20+i*17;g+='<text x="415" y="'+yy+'">'+k+'</text><text x="727" y="'+yy+'" text-anchor="end" font-weight="600">'+v+'</text>';});
  return g+'<text x="415" y="'+(yBase+93)+'" fill="'+cor+'">'+motivoJuncao[j.situacao]+'</text></g>';
}

function memoriaPerfil(r){
  const n=niveisParaPerfil(r),notas=[...resumoMureta(r,n),...notasAgua(r,n)];
  if(n.linhaAgua.length)notas.push('O perfil representa a altura da água por uma linha contínua. A altura na seção é medida verticalmente do piso até essa linha. As cotas ou o tirante informados têm prioridade. Onde faltam níveis, a projeção interpola a altura sobre a linha das cristas pela distância. Em uma extremidade sem referência, usa a profundidade crítica calculada com Q/B.');
  if(n.sugerida!=null)notas.push('A altura geral sugerida cobre o ponto mais exigente dos pisos e das junções, com a borda livre de projeto medida verticalmente. As contas usam a precisão integral das cotas. Em cada junção, a verificação considera a menor cota dos dois coroamentos e o maior nível de água disponível nessa estaca.');
  if(r.divisao==='nappeMedio')notas.push('A divisão inicial usa a vazão por metro de largura e o limite de quedas livres na inclinação média. Cada piso do MDT é verificado individualmente. Alterações de largura na escada salva conservam os degraus.');
  if(r.divisao==='geometrica'||r.divisao==='moduloGabiao')notas.push(r.divisao==='moduloGabiao'?'Divisão geométrica inicial pela espessura do colchão. O material é verificado separadamente.':'Divisão geométrica inicial com referência de 0,30 m para o espelho, fora da faixa do critério hidráulico.');
  if(n.usouRand)notas.push('A verificação da mureta usa as referências locais de Rand. Queda retangular livre · Rand, Flow Geometry at Straight Drop Spillways (1955). D = q²/(g h³), poço yp = h D⁰·²², tirante após ressalto y₂ = 1,66 h D⁰·²⁷ e alcance Ld = 4,3 h D⁰·²⁷. A reserva considera a crista com yc no alcance da queda e o maior entre yp e y₂ sobre o piso. O desenvolvimento do ressalto e o remanso dependem das condições de jusante.');
  if(r.profileDesign?.wallShape==='stepped')notas.push('O coroamento anterior avança sobre o piso seguinte. L é limitado ao piso disponível. O início e o fim do avanço entram na verificação.');
  if(n.usouCritica)notas.push('Nos degraus de concreto em transição ou em skimming sem lâmina aerada calculável, a reserva preliminar adota yc = [(Q/B)²/g]⅓ na vertical sobre a linha das cristas. Em patamares de espelho constante, H preliminar = espelho + yc + borda livre. É preciso conferir aeração e remanso antes de definir a altura executiva.');
  if(r.profileDesign?.waterMode==='depth'&&r.profileDesign.depth>0)notas.push('Tirante vertical informado acima da linha das cristas · '+medidaPositiva(r.profileDesign.depth)+' m.');
  if(n.trechos.some(p=>p.tipo==='d90'))notas.push('A estimativa usa q = Q/B, yc = (q²/g)⅓, Ce = 0,9 sen(θ) e d90 = yc [fe/(8 sen θ)]⅓/(1−Ce). A distância vertical acima do pseudofundo é d90/cos θ. '+(r.profileDesign?.friction?'Fator equivalente informado · '+fmt(r.profileDesign.friction)+'.':'A correlação de resistência usa ks = h cos θ, Dh = 4A/P, θ < 12° e 0,02 < ks/Dh < 0,30.')+' É uma referência de equilíbrio por trecho. Entrada, ressaltos e remanso exigem perfil hidráulico próprio.');
  const fonte=n.trechos.some(p=>p.tipo==='d90')?'<p><a href="'+E.SOURCE+'" target="_blank" rel="noopener">Environment Agency · escoamento aerado, seções 3.9.2 e 3.9.3</a></p>':'';
  return '<section><b>Mureta e nível d’água</b><p>Coroamento '+(r.profileDesign?.wallShape==='stepped'?'em patamares':'inclinado')+' · altura '+referenciaDaParede(r)+' '+metrosMureta(n.altura)+'.</p>'+notas.map(t=>'<p>'+html(t)+'</p>').join('')+fonte+'</section>';
}

function formularioDaEscada(){
 const dados=Object.fromEntries([...camposMaterial,...camposDesenho,'Layer','Feature','Raster','Direction','Basin','QMode','Q','Sizing','CMode','C','RainMode','Intensity','T','Tc','Width','Count','WallHeight','Cut','Interval','Tolerance','DipDepth','DipLength'].map(id=>[id,$(id).value]));
 // Projetos anteriores gravaram o mínimo do modo automático neste campo.
 dados.StepHeight=$('Rise').dataset.adotada||'';
 if(dados.Sizing!=='fixed')dados.Width=$('Width').dataset.minima||$('Width').defaultValue;
 return dados;
}
function quantidadeDaMalha(r){return r.malhaPisos?r.malhaPisos.estacas.length-1:r.count;}
function espelhoAdotado(){return $('Rise').dataset.adotada?Number($('Rise').dataset.adotada):null;}
function formatarEspelho(h,casas=6){
  return h.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:casas});
}
function alturaDoModulo(h,adotada){
  const casas=Math.min(6,Math.max(2,(String(adotada).split('.')[1]||'').length,h>0&&h<.005?Math.ceil(-Math.log10(h)):0));
  return formatarEspelho(h,casas);
}
function limparControleEspelho(manterAltura=false){
  const campo=$('Rise');
  if(!manterAltura)delete campo.dataset.adotada;
  delete campo.dataset.desnivel;delete campo.dataset.divisoes;delete campo.dataset.digitando;
  campo.setCustomValidity('');campo.disabled=false;
  campo.value=espelhoAdotado()!=null?formatarEspelho(espelhoAdotado()):'';
  $('RiseHint').textContent='';mostrarEspelho();
}
const PASSO_EDICAO_M=.05;
function proximaAltura(h,sentido){
  if(espelhoAdotado()!=null)return Number((h+sentido*PASSO_EDICAO_M).toFixed(6));
  // O primeiro toque em um espelho calculado escolhe uma altura nominal redonda.
  const unidades=h/PASSO_EDICAO_M;
  const marca=sentido>0?Math.floor(unidades+1e-8)+1:Math.ceil(unidades-1e-8)-1;
  return Number((marca*PASSO_EDICAO_M).toFixed(2));
}
function mostrarEspelho(r){
  const campo=$('Rise'),numero=$('Count');
  if(r){
    campo.dataset.desnivel=String(r.drop);campo.dataset.divisoes=String(quantidadeDaMalha(r));
  }
  const drop=Number(campo.dataset.desnivel),adotada=espelhoAdotado();
  const n=adotada!=null&&drop>0?Math.max(1,Math.ceil(drop/adotada-1e-10)):(numero.valueAsNumber||Number(campo.dataset.divisoes));
  const h=adotada??(drop>0&&n>0?drop/n:null);
  for(const b of campo.parentElement.querySelectorAll('[data-altura-passo]')){
    const novo=h==null?NaN:proximaAltura(h,Number(b.dataset.alturaPasso));
    b.disabled=!(novo>0)||drop>0&&Math.ceil(drop/novo-1e-10)>E.limits.steps;
  }
  if(!campo.dataset.digitando)campo.value=h!=null?formatarEspelho(h,adotada==null?3:6):'';
  if(!(drop>0&&Number.isInteger(n)&&n>0)||!campo.validity.valid)return;
  numero.placeholder=String(n);
  const saida=adotada==null?h:drop-(n-1)*adotada;
  let dica=n+(n===1?' degrau':' degraus')+' · desnível '+metrosMureta(drop);
  if(adotada!=null&&Math.abs(saida-adotada)>1e-7){
    dica=(n>1?(n-1)+' × '+formatarEspelho(adotada)+' m · ':'')+'D'+n+' na saída · '+alturaDoModulo(saida,adotada)+' m';
  }
  if(r&&r.count!==quantidadeDaMalha(r))dica+=' · '+r.count+' pisos ativos após a união';
  $('RiseHint').textContent=dica;
}
function ligarControleEspelho(sec){
  const campo=$('Rise'),numero=$('Count');
  function aplicarAltura(){
    const texto=campo.value.trim(),h=num(texto),drop=Number(campo.dataset.desnivel);
    const valido=!texto||/^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(texto)&&Number.isFinite(h)&&h>0;
    const erro=!valido?'Informe uma altura maior que zero.':texto&&drop>0&&Math.ceil(drop/h-1e-10)>E.limits.steps?'Essa altura exige mais de 1.000 degraus.':'';
    campo.setCustomValidity(erro);campo.dataset.digitando='1';
    if(erro){invalidate(erro);$('RiseHint').textContent=erro;return;}
    if(texto)campo.dataset.adotada=String(h);else delete campo.dataset.adotada;
    numero.value='';mostrarEspelho();sync();invalidate();agendarVazao(true);
  }
  campo.addEventListener('input',aplicarAltura);
  campo.addEventListener('blur',()=>{if(campo.validity.valid){delete campo.dataset.digitando;mostrarEspelho();}});
  campo.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();campo.blur();}});
  for(const b of sec.querySelectorAll('[data-altura-passo]'))b.onclick=()=>{
    const h=num(campo.value);
    const atual=espelhoAdotado()??(Number(campo.dataset.desnivel)/(numero.valueAsNumber||Number(campo.dataset.divisoes)));
    const novo=proximaAltura(Number.isFinite(atual)?atual:h,Number(b.dataset.alturaPasso));
    if(!(novo>0))return;
    campo.value=formatarEspelho(novo);aplicarAltura();delete campo.dataset.digitando;mostrarEspelho();
  };
  for(const b of sec.querySelectorAll('[data-numero-passo]'))b.onclick=()=>{
    const n=numero.valueAsNumber||Number(numero.placeholder)||Number(campo.dataset.divisoes);
    numero.value=String(Math.min(E.limits.steps,Math.max(1,n?n+Number(b.dataset.numeroPasso):1)));
    numero.dispatchEvent(new Event('input',{bubbles:true}));
  };
}

function mostrarLargura(r){
 if($('Sizing').value!=='fixed'&&Number.isFinite(r.width)){
   $('Width').value=String(Number(r.width.toFixed(6)));sync();
 }
}
function agendarVazao(editaParede=false){
 clearTimeout(timerQ);
 const usarPerfilSalvo=editaParede&&podeUsarPerfilSalvo();
 if(!usarPerfilSalvo&&!entradasCompletas()){
   status($('QMode').value==='manual'&&!(num($('Q').value)>0)?'Informe uma vazão maior que zero.':'Escolha o eixo e o MDT.',true);
   return;
 }
 const alvo=layer(state.target),pedido={projeto:S.projectId,versao:versaoFormulario,alvo,receita:alvo?._hydraulicStairs,usarPerfilSalvo:usarPerfilSalvo&&alvo?._hydraulicStairs===state.saved};
 state.pedido=pedido;
 status(alvo?'Recalculando o projeto…':'Calculando a sugestão…');
 timerQ=setTimeout(()=>executarPedido(pedido),350);
}
function pedidoAtual(p){
 return p===state.pedido&&p.versao===versaoFormulario&&p.projeto===S.projectId&&
   (p.alvo?layer(state.target)===p.alvo&&p.alvo._hydraulicStairs===p.receita:state.target==null&&RIB.sec?.id==='secHydraulicStairs');
}
function executarPedido(p){
 if(p.promise)return p.promise;
 if(!pedidoAtual(p))return Promise.resolve(null);
 clearTimeout(timerQ);
 p.promise=(async()=>{
   if(state.job&&state.analise)await state.analise;
   if(!pedidoAtual(p))return null;
   if(p.usarPerfilSalvo)return ajustarParedeSalva(p);
   const v=await analyze();
   if(!pedidoAtual(p)||!v?.hydro)return null;
   if(p.alvo&&!commit(v,true))return null;
   return v;
 })().finally(()=>{if(state.pedido===p)state.pedido=null;});
 return p.promise;
}

function invalidate(message='Recalculando a escada…'){
 if($('WallSuggestion')){$('WallSuggestion').textContent='Aguardando cálculo.';$('WallDatum').textContent='';$('LaminaResult').textContent='Aguardando cálculo.';$('LaminaSource').textContent='';}
 versaoFormulario++;state.pedido=null;clearTimeout(timerQ);if($('Summary')&&message!=='Recalculando a escada…')$('Summary').replaceChildren();

 state.job?.abort();state.review=null;clearPreview();if($('Commit'))$('Commit').disabled=true;if($('Details'))$('Details').disabled=true;if($('Profile'))$('Profile').replaceChildren();if($('Regime'))$('Regime').replaceChildren();if($('Status'))status(message);botaoGerar();propRefresh();
}
const values=formularioDaEscada;
function rasterStamp(R){const meta=d=>d?Object.fromEntries(['crs','srcCRS','xll','yll','nc','nr','cs','csy','noData','nodata','_nd','clip','_exactClipRings','quantity','unit','resampled','native'].map(k=>[k,d[k]])):null;return JSON.stringify([meta(R),meta(R.d),meta(R.d?._full),R.projectNativeSource,typeof root.projectNativeGridRevision==='function'?[root.projectNativeGridRevision(R.d),root.projectNativeGridRevision(R.d?._full)]:null]);}
const sourceRefs=R=>[R.d,R.d?.z,R.d?._full,R.d?._full?.z,R.d?._img0,R.d?._tiff,R._projectSourceRaw,R._projectNativeBinding,R.projectNativeSource];
function context(line,R){return {project:S.projectId,generation:root.GeoMineSessionAutosave?.state?.generation,crs:S.workCRS,L:line.L,f:line.f,lineStamp:JSON.stringify([line.L.crs,line.f.geom,line.f.multi]),R,refs:sourceRefs(R),rasterStamp:rasterStamp(R),obraStamp:typeof topoRevisoesVinculadas==='function'?topoRevisoesVinculadas(R):''};}
function current(c,deep=false){return S.projectId===c.project&&root.GeoMineSessionAutosave?.state?.generation===c.generation&&S.workCRS===c.crs&&S.layers.includes(c.L)&&c.L.features.includes(c.f)&&JSON.stringify([c.L.crs,c.f.geom,c.f.multi])===c.lineStamp&&S.rasters.includes(c.R)&&sourceRefs(c.R).every((v,i)=>v===c.refs[i])&&(!deep||rasterStamp(c.R)===c.rasterStamp&&(!c.obraStamp||topoRevisoesVinculadas(c.R)===c.obraStamp));}
function bStamp(b){return b?JSON.stringify([b.L.crs,b.f.geom,b.f.props,b.L._runoffZones]):null;}
async function hydrology(b,check){
 const mode=effectiveMode();
 if(mode==='manual'){
   const Q=num($('Q').value);
   if(!Number.isFinite(Q)||Q<=0)throw Error('Informe uma vazão de projeto maior que zero no card 2.');
   return {method:'manual',Q,areaM2:b?.area??null};
 }
 if(!b)throw Error('Escolha a bacia que alimenta a escada.');
 if(mode==='saved'){if(!(b.Q>0))throw Error('A bacia não possui Q registrada. Escolha o Método Racional ou informe Q.');return {method:'basin-attribute',Q:b.Q,areaM2:b.area};}
 let C=num($('C').value),coverage=b.coverage,source='C informado para toda a bacia',cRaster=null,cStamp=null;
 if($('CMode').value==='auto'){
  C=b.C;source='C ponderado da bacia';
 if(!(C>=0&&C<=1&&coverage>=99.999999)){
   const id=b.L._runoffZones?.sourceRasterId,rs=S.rasters.filter(r=>root.GeoMineCZonal?.isC(r));
   const r=id!=null?rs.find(r=>String(r.id)===String(id)):rs.length===1?rs[0]:null;
   if(!r)throw Error('C completo indisponível. Gere C médio da bacia ou informe o C global no card 2.');
   const dist=await GeoMineCZonal.forFeature(r,b.L,b.f,{check});check();C=dist.mean;coverage=dist.percent;
   b.C=C;b.coverage=coverage;source=r.name;cRaster=r;cStamp=rasterStamp(r);basinUI();
   if(!dist.complete)throw Error('O C cobre '+fmt(coverage)+'% da bacia. Complete a cobertura ou informe C para toda a bacia; a vazão não foi extrapolada.');
  }
 }
 if($('RainMode').value==='idf'&&!S.hidro?.idf)throw Error('Informe a curva IDF do projeto ou escolha uma intensidade informada.');
 const result=E.rational({C,areaM2:b.area,i:num($('Intensity').value),T:num($('T').value),tc:num($('Tc').value),idf:$('RainMode').value==='idf'?S.hidro?.idf:null});
 if(!(result.Q>0))throw Error('A vazão calculada é zero. Confira C e a chuva de projeto.');
 return {...result,source,coverage:$('CMode').value==='auto'?coverage:100,cRaster,cStamp};
}
function busy(on){return manterPainel(()=>mostrarOcupado(on));}
function mostrarOcupado(on){
 $('Draw').disabled=on;$('Use').disabled=on;$('Cancel').hidden=!on;
 if(!on){botaoGerar();$('Details').disabled=!(state.review||state.saved);}
}
function status(t,erro=false){return manterPainel(()=>atualizarStatus(t,erro));}
function atualizarStatus(t,erro){
 const el=$('Status');el.toggleAttribute('data-erro',erro);
 el.textContent=erro?'⚠ '+t+(state.saved?' A última geometria válida continua no projeto.':''):t;
}
async function analisarDados(){
 clearTimeout(timerQ);if(state.job)return;let sampler=null;const controller=new AbortController();state.job=controller;state.review=null;clearPreview();busy(true);status('Lendo o perfil do MDT…');
 try{
  metric();const line=selectedLine(),R=raster($('Raster').value);if(!R||!models().includes(R))throw Error('Escolha o MDT do terreno no card 1.');
  const destino=state.target,receitaInicial=layer(destino)?._hydraulicStairs,c=context(line,R),check=()=>{if(controller.signal.aborted||!current(c)||destino!==state.target||receitaInicial!==layer(destino)?._hydraulicStairs)throw Object.assign(Error('A análise foi cancelada ou os dados de origem mudaram.'),{name:'AbortError'});};check();
  const plan=E.samplePlan(line.axis,num($('Interval').value));
  const isCurrent=()=>{try{check();return true;}catch(_){return false;}};
  const memoria=state.amostras,intervalo=num($('Interval').value);
  const reutilizar=memoria&&memoria.context.f===line.f&&memoria.context.R===R&&memoria.intervalo===intervalo&&current(memoria.context,true);
  let zz;
  if(reutilizar){
    sampler={resolution:memoria.resolution,isCurrent};zz=memoria.cotas;
  }else if(typeof topoMultirres==='function'&&topoMultirres(R)){
    const f=await topoPerfilNativo(R,{current:isCurrent,signal:controller.signal});
    sampler={resolution:f.resolution,isCurrent:f.current,close:f.close};
    zz=await f.read(plan.rows.map(p=>[p.x,p.y]),'bilinear');
  }else{
    sampler=await GeoMineChannelDEM.prepare(R,{workCRS:c.crs,signal:controller.signal,isCurrent,onProgress:m=>{if(typeof m==='string')status(m);}});
    zz=await sampler.sample(plan.rows.map(p=>[p.x,p.y]));
  }
  check();if(!sampler.isCurrent())throw Error('O MDT mudou durante a leitura.');
  if(!reutilizar)state.amostras={context:c,intervalo,resolution:sampler.resolution,cotas:Array.from(zz)};
  const rows=plan.rows.map((p,i)=>({...p,z:zz[i]})),settings={width:num(values().Width),maxHeight:Math.max(.02,Math.abs(rows[0].z-rows.at(-1).z)),cut:num($('Cut').value),direction:$('Direction').value,interval:num($('Interval').value),nativeResolution:sampler.resolution,
    dipDepth:num($('DipDepth').value),dipLength:num($('DipLength').value)};
  settings.material=lerMaterial();settings.profileDesign=opcoesDesenho();
  const parede=$('WallHeight');
  settings.wallHeight=parede.value===''?null:num(parede.value);
  if(parede.validity.badInput||(settings.wallHeight!=null&&!(Number.isFinite(settings.wallHeight)&&settings.wallHeight>=0)))throw Error('Informe uma altura de parede igual ou maior que zero.');
  let result=E.design(rows,settings);result.wallHeight=settings.wallHeight;result.profileDesign=settings.profileDesign;
  if(settings.profileDesign.levels.some(p=>p.s>result.length+1e-6))throw Error('Há uma estaca de água além da saída da escada. Confira o comprimento do eixo.');const manual=$('QMode').value==='manual',tolerance=num($('Tolerance').value);
  if(!manual&&!(tolerance>0))throw Error('A distância de associação à bacia deve ser maior que zero.');
  // Reread authored attributes for every analysis. A calculated C displayed
  // in this panel must not become an untracked cache of the source raster.
  if(!manual||$('Basin').value)basinOptions($('Basin').value);
  const chosen=manual&&!$('Basin').value?{b:null,why:''}:chooseBasin([result.rows[0].x,result.rows[0].y],tolerance);
  state.basin=chosen.b;basinUI(chosen.why);
  let hydro=null,hydroError='';const stamp=bStamp(chosen.b);
  try{hydro=await hydrology(chosen.b,check);}catch(e){if(e.name==='AbortError')throw e;hydroError=e.message;}check();
  if(chosen.b&&bStamp(chosen.b)!==stamp)throw Error('Os atributos da bacia mudaram durante o cálculo.');
  const saved=layer(state.target)?._hydraulicStairs,prior=saved?.result;
  const sameSource=saved?.source.layerId===line.L.id&&saved.source.featureIndex===line.index&&saved.source.rasterId===R.id;
      const existente=sameSource&&prior.reversed===result.reversed&&Math.abs(prior.length-result.length)<.00001?prior:null;
      const inputN=$('Count');
      if(inputN.validity.badInput)throw Error('Confira o número de degraus.');
      const B=hydro&&$('Sizing').value==='suggest'?E.dimensionar(result,hydro.Q,'suggest').width:settings.width;
      if(!$('Rise').validity.valid)throw Error($('Rise').validationMessage);
      settings.stepHeight=espelhoAdotado();
      const divisao=E.divisaoDoPerfil(result,hydro?.Q,B,inputN.value===''?null:inputN.valueAsNumber,existente,settings.stepHeight);
      settings.maxHeight=divisao.maxHeight;
      result=E.design(rows,settings);result.divisao=divisao.origem==='existente'?(prior.divisao||'existente'):divisao.origem;
      result.wallHeight=settings.wallHeight;result.profileDesign=settings.profileDesign;
      const edits=prior?.ajustesPiso||{};
      const keep=sameSource&&(prior.stepHeight??null)===settings.stepHeight&&(prior.malhaPisos?prior.malhaPisos.estacas.length-1:prior.count)===result.count&&prior.reversed===result.reversed&&Math.abs(prior.length-result.length)<.00001;
  const visarNappe=$('Sizing').value==='nappe'&&hydro?.Q>0;
  if(visarNappe&&ehGabiao(result)){
    if(keep)result=E.aplicarEstacas(result,edits,prior.malhaPisos?.repor);
    result=E.redistribuirNappe(result,hydro.Q);
  }else result=visarNappe?E.redistribuirNappe(result,hydro.Q):E.aplicarEstacas(result,keep?edits:{},keep?prior.malhaPisos?.repor:null);
  if(hydro){
    const larguraEmUso=keep&&visarNappe&&ehGabiao(result)?prior.width:result.width;
    result=E.dimensionar(result,hydro.Q,$('Sizing').value,larguraEmUso);settings.width=result.width;
  }
  vincularSerie(result.profileDesign,prior,hydro?.Q,result.width);
  const features=E.drawing(result),review={context:c,form:JSON.stringify(values()),basin:chosen.b,basinStamp:stamp,association:chosen.why,result,features,settings,hydro,hydroError,idfStamp:JSON.stringify(S.hidro?.idf||null)};
  state.review=review;preview(review);
  if(!state.target){S.activeId=line.L.id;S.selRaster=null;if(S.selFeat?.layer!==line.L)S.selFeat=null;}
  render(review);propRefresh();
  status(hydro?(visarNappe?(result.steps.every(p=>p.hydraulic?.regime==='nappe')?'Pisos redistribuídos para quedas livres.':ehGabiao(result)?'Quedas livres a verificar. Consulte a comparação experimental por degrau.':'A inclinação do eixo impede enquadrar todos os degraus em quedas livres. Confira os avisos por degrau.'):!keep&&Object.keys(edits).length?'O ajuste da geometria exigiu recalcular a posição dos pisos.':result.uphill>.01?'Trechos ascendentes no terreno · corte máximo '+medidaPositiva(result.maxCut)+' m.':''):hydroError,!hydro);
  return review;
 }catch(e){clearPreview();state.review=null;if(e.name!=='AbortError'){status(e.message,true);}return null;}
 finally{sampler?.close?.();if(state.job===controller){state.job=null;busy(false);}}
}
function preview(v){
 clearPreview();const group=L2.layerGroup();for(const f of v.features){if(f.props.TIPO==='Pé do degrau')continue;const ll=f.geom.map(p=>{const q=proj4(v.context.crs,'EPSG:4326',p);return [q[1],q[0]];});L2.polyline(ll,{color:'#e69a20',weight:2,interactive:false,pane:'alagis_desenho'}).addTo(group);}state.preview=group.addTo(map);
}
function listaDegraus(indices){
 const grupos=[];
 for(const i of indices){
   const ultimo=grupos.at(-1);
   if(ultimo&&i===ultimo.fim+1)ultimo.fim=i;else grupos.push({inicio:i,fim:i});
 }
 return grupos.map(g=>g.inicio===g.fim?'D'+g.inicio:'D'+g.inicio+' a D'+g.fim).join(', ');
}
function avisoFora(r,p=degrauDoGrafico(r)){
 if(ehGabiao(r))return avisoGabiao(r);
 if(!p?.hydraulic)return '';
 const fora=r.steps.filter(s=>s.hydraulic&&!s.hydraulic.valid),mediaFora=p.project&&!p.hydraulic.valid;
 if(!fora.length&&!mediaFora)return '';
 const texto=[];
 if(fora.length){
   texto.push(fora.length+' de '+r.count+(r.count===1?' degrau':' degraus')+' fora do intervalo de validade. '+listaDegraus(fora.map(s=>s.index))+'.');
 }
 if(!p.hydraulic.valid){
   const v=p.hydraulic,rasa=v.angle<=3.4,quem=p.project?'O perfil médio':'O degrau D'+p.index;
   texto.push(quem+' está a '+fmt(v.angle)+'°. A inclinação deve ser maior que 3,4° e menor que 60°.');
   if(!p.project)texto.push((rasa?'Encurte o piso para aumentar':'Alongue o piso para reduzir')+' a inclinação com o mesmo espelho, ou verifique o degrau por outro método.');
 }else texto.push('O critério de regime se aplica entre 3,4° e 60°, com os dois limites excluídos.');
 return '<div class="stairs-alert stairs-fora" role="note"><b><span aria-hidden="true">⚠</span> Fora da faixa do método</b>'+texto.map(a=>'<div>'+html(a)+'</div>').join('')+'</div>';
}
function avisosRegime(r,p=degrauDoGrafico(r),incluirFora=true){
 if(!p?.hydraulic)return avisoAltura(r);
 const avisos=[],{contagem}=distribuicaoRegimes(r),emTransicao=contagem.transition,v=p.hydraulic;
 if(emTransicao)avisos.push(emTransicao+' de '+r.count+' '+(r.count===1?'degrau':'degraus')+' em transição na vazão de projeto.');
 if(v.regime==='transition'){
   const larguraPara=limite=>r.Q/Math.sqrt(E.G*(p.height*limite)**3);
   const ponto=p.project?'No perfil médio':'No degrau '+p.index;
   avisos.push(ponto+', a transição fica entre larguras de aproximadamente '+medidaPositiva(larguraPara(v.skimming))+' e '+medidaPositiva(larguraPara(v.nappe))+' m. Larguras menores favorecem skimming e maiores favorecem nappe.');
 }else if(emTransicao)avisos.push('Selecione um degrau em transição para ver os limites de largura.');
 if(ehGabiao(r)&&r.dimensionamento?.modo==='nappe'&&contagem.porous)avisos.push('A largura atual leva parte dos degraus à faixa porosa, abaixo das quedas livres observadas.');
 if(!emTransicao&&contagem.nappe&&contagem.skimming)avisos.push('Há degraus em nappe e em skimming. Confira a mudança de regime entre eles.');
 const faixa=incluirFora?avisoFora(r,p):'';
 return faixa+avisoAltura(r)+(avisos.length?'<div class="stairs-alert"><b><span aria-hidden="true">⚠</span> Verificar dimensionamento</b>'+avisos.map(a=>'<div>'+html(a)+'</div>').join('')+'</div>':'');
}
function faixaNoDiagrama(r,passo){
 const n=distribuicaoRegimes(r).contagem.outside;
 if(!n&&passo.hydraulic.valid)return '';
 const t=n?(n===1?'1 degrau fora da faixa':n+' degraus fora da faixa'):'Perfil médio fora da faixa';
 return '<g data-aviso-faixa=""><rect x="7" y="241" width="308" height="21" rx="3" fill="#fbe4e2"/><path d="M12 257l5-10 5 10z" fill="#a42726"/><text x="27" y="255" fill="#88201d" font-weight="600">'+t+' · limites de 3,4° e 60°</text></g>';
}

const nomesRegime={porous:'Poroso',unverified:'Sem classificação',nappe:'Nappe',transition:'Transição',skimming:'Skimming',outside:'Fora da faixa'};
const cacheDistribuicao=new WeakMap();
function distribuicaoRegimes(r){
 if(cacheDistribuicao.has(r))return cacheDistribuicao.get(r);
 const contagem={nappe:0,transition:0,skimming:0,porous:0,outside:0,unverified:0};
 for(const p of r.steps){const k=p.hydraulic?.regime;if(k in contagem)contagem[k]++;else contagem.outside++;}
 const validos=r.steps.length-contagem.outside-contagem.unverified,maior=Math.max(contagem.nappe,contagem.transition,contagem.skimming,contagem.porous);
 const moda=Object.keys(contagem).filter(k=>k!=='outside'&&k!=='unverified'&&maior>0&&contagem[k]===maior);
 const d={contagem,validos,maior,moda};cacheDistribuicao.set(r,d);return d;
}
function resumoDosRegimes(r){
 const nomes={porous:'em regime poroso',unverified:'sem classificação experimental',nappe:'em nappe',transition:'em transição',skimming:'em skimming',outside:'fora da faixa'};
 return Object.entries(distribuicaoRegimes(r).contagem).filter(([,n])=>n).map(([k,n])=>n+' '+nomes[k]).join(' · ');
}
function regimeDaEscada(r){
 const {contagem,moda,validos}=distribuicaoRegimes(r);
 if(!validos)return ehGabiao(r)?'Sem classificação experimental':'Fora da faixa do método';
 if(contagem.outside||contagem.unverified)return 'Classificação parcial';
 return contagem[moda[0]]===validos?label[moda[0]]:'Regime misto';
}
function frequenciasSVG(r){
 const {contagem,validos,maior,moda}=distribuicaoRegimes(r);
 const nomes=moda.map(k=>nomesRegime[k]).join(' e '),pct=validos?new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1}).format(100*maior/validos):'';
 const titulo=!validos?'Tendência indeterminada':(moda.length>1?'Empate · ':'Predomínio · ')+nomes;
 const detalhe=validos?maior+' de '+validos+' '+(contagem.outside||contagem.unverified?'classificados':'degraus')+' ('+pct+'%'+(moda.length>1?' cada':'')+')':ehGabiao(r)?'Nenhum degrau classificado pelo ensaio.':'Todos os degraus estão fora da faixa do método.';
 let x=8,s='<g data-escada-tendencia="'+moda.join(' ')+'"><text x="8" y="205" font-size="12" font-weight="600">'+titulo+'</text><text x="8" y="220">'+detalhe+'</text>';
 for(const [k,n] of Object.entries(contagem)){
   if(!n)continue;
   const w=300*n/r.steps.length;
   s+='<rect x="'+x+'" y="227" width="'+w+'" height="6" fill="'+colors[k]+'"><title>'+nomesRegime[k]+' · '+n+' de '+r.steps.length+' degraus</title></rect>';x+=w;
 }
 return s+'</g>';
}
const corDosDegraus='#285969';
function tracadoDosDegraus(r,X,Y){
  return '<g data-escada fill="none" stroke="'+corDosDegraus+'" stroke-linejoin="round" stroke-width="2.8">'+r.steps.map(p=>
    '<path data-escada-degrau="'+p.index+'" d="M'+X(p.start).toFixed(2)+' '+Y(p.top).toFixed(2)+'V'+Y(p.floor).toFixed(2)+'H'+X(p.end).toFixed(2)+'"><title>Degrau '+p.index+' · piso '+medidaPositiva(p.tread)+' m</title></path>'
  ).join('')+'</g>';
}

function modoCotagem(valor){return valor==='faixaInferior'?'faixaInferior':'sobPiso';}
const reguaCotas=document.createElement('canvas').getContext('2d');
function cotarPerfil(r,selecionado,X){
 if(reguaCotas)reguaCotas.font='10.5px "Signika Escada", sans-serif';
 const larguraTexto=s=>reguaCotas?reguaCotas.measureText(s).width:s.length*5.9;
 const faixas=[],rotulos=[],textoH=h=>r.stepHeight!=null?alturaDoModulo(h,r.stepHeight):medidaPositiva(h);
 for(const [i,p] of r.steps.entries()){
   const anterior=r.steps[i-1],selecionar=p.index===selecionado;
   const mudaH=!anterior||textoH(anterior.height)!==textoH(p.height);
   const mudaP=!anterior||medidaPositiva(anterior.tread)!==medidaPositiva(p.tread);
   if(!mudaH&&!mudaP&&!selecionar&&p.index!==r.count)continue;
   const x0=X(p.start),x1=X(p.end),meio=(x0+x1)/2,cor=selecionar?'#944519':'#354b5b';
   const nivel='D'+p.index+' · '+formatarMedida(p.floor)+' m';
   const altura=mudaH?'h '+textoH(p.height)+' m':'',piso=mudaP||selecionar?'P '+medidaPositiva(p.tread)+' m':'';
   const medida=[altura,piso].filter(Boolean).join(' · '),largura=Math.max(larguraTexto(nivel),larguraTexto(medida))+10;
   const x=Math.max(8+largura/2,Math.min(752-largura/2,meio));
   const ini=Math.min(x0,x-largura/2),fim=Math.max(x1,x+largura/2);
   let fila=faixas.findIndex(borda=>borda+3<=ini);
   if(fila<0)fila=faixas.length;
   faixas[fila]=fim;
   const y=296+fila*37;
   let s='<g data-cota-degrau="'+p.index+'" data-posicao="faixa" fill="'+cor+'" font-size="10.5" text-anchor="middle">'+
      '<title>Degrau '+p.index+' · piso '+formatarMedida(p.floor)+' m · espelho '+medidaPositiva(p.height)+' m · comprimento '+medidaPositiva(p.tread)+' m</title>';
   if(piso)s+='<path data-cota-piso="'+p.index+'" d="M'+x0+' '+y+'H'+x1+'M'+(x0-1.8)+' '+(y+2.5)+'l3.6 -5M'+(x1-1.8)+' '+(y+2.5)+'l3.6 -5" fill="none" stroke="#687b87" stroke-width=".8"/>';
   s+='<text data-cota-piso-z="'+p.index+'" x="'+x+'" y="'+(y+12)+'">'+nivel+'</text>';
   if(medida)s+='<text x="'+x+'" y="'+(y+24)+'">'+(altura?'<tspan data-cota-altura="'+p.index+'">'+altura+'</tspan>':'')+
      (altura&&piso?' · ':'')+piso+'</text>';
   rotulos.push(s+'</g>');
 }
 return {svg:'<g data-cotagem="faixa" pointer-events="none">'+rotulos.join('')+'</g>',legendaY:299+faixas.length*37};
}

// A linha de cota tem as mesmas abscissas das pontas do piso. O afastamento
// vertical só cresce quando o texto tocaria outro degrau ou outra chamada.
function cotasSobOsPisos(r,selecionado,X,Y,n,detalhe){
 const tamanho=10.5,miudo=9.5,esquerda=X(0),direita=X(r.length);
 const largura=(texto,px)=>{
   if(!reguaCotas)return texto.length*px*.59;
   reguaCotas.font=px+'px "Signika Escada", sans-serif';
   return reguaCotas.measureText(texto).width;
 };
 const modulo=h=>r.stepHeight!=null?alturaDoModulo(h,r.stepHeight):medidaPositiva(h);
 const degraus=r.steps.map((p,i)=>{
   const anterior=r.steps[i-1],mudaH=!anterior||modulo(anterior.height)!==modulo(p.height);
   const destaque=p.index===detalhe.p.index,ativo=p.index===selecionado;
   return {p,x0:X(p.start),x1:X(p.end),piso:Y(p.floor),meio:X((p.start+p.end)/2),
     mudaH,destaque,ativo,mostrarP:!anterior||medidaPositiva(p.tread)!==medidaPositiva(anterior.tread)||ativo||destaque,svg:''};
 });
 const colunas=Array.from({length:32},()=>[]);
 const coluna=x=>Math.max(0,Math.min(31,Math.floor((x-esquerda)*32/(direita-esquerda))));
 function pisoNoX(x){
   let a=0,b=degraus.length-1;
   while(a<b){const m=(a+b)>>1;if(x<=degraus[m].x1)b=m;else a=m+1;}
   return degraus[a].piso;
 }
 let fundo=0;
 function reservar(x0,x1,y,altura){
   const a=coluna(x0),b=coluna(x1);
   const vizinhas=new Set();
   for(let k=a;k<=b;k++)for(const v of colunas[k]){
     if(v.x0<x1&&x0<v.x1)vizinhas.add(v);
   }
   for(const v of Array.from(vizinhas).sort((a,b)=>a.y-b.y)){
     if(y+altura+1<=v.y)break;
     if(y<v.fim+1)y=v.fim+2;
   }
   const caixa={x0,x1,y,fim:y+altura};
   for(let k=a;k<=b;k++)colunas[k].push(caixa);
   fundo=Math.max(fundo,caixa.fim);
   return y;
 }
 const noQuadro=(x,w)=>Math.min(direita-w/2,Math.max(esquerda+w/2,x));
 const prioridade=degraus.filter(d=>d.destaque).concat(degraus.filter(d=>!d.destaque));
 for(const d of prioridade){
   if(!d.mostrarP)continue;
   const {p,x0,x1,meio,piso}=d;
   const texto=medidaPositiva(p.tread)+' m',w=largura(texto,tamanho)+5,x=noQuadro(meio,w);
   const inicio=Math.min(x0+1,x-w/2),fim=Math.max(x1-1,x+w/2);
   const y=reservar(inicio,fim,Math.max(piso+11,pisoNoX(x+w/2-.1)+2),15)+2;
   d.abaixo=y+14;
   d.svg='<g data-cota-piso="'+p.index+'" data-inicio="'+p.start+'" data-fim="'+p.end+'" data-y-piso="'+piso+'" data-y-cota="'+y+'">'+
     '<path d="M'+x0+' '+(piso+2)+'V'+(y+2.5)+'M'+x1+' '+(piso+2)+'V'+(y+2.5)+'" fill="none" stroke="#82939b" stroke-width=".68"/>'+
     '<path d="M'+x0+' '+y+'H'+x1+'M'+(x0-1.5)+' '+(y+2)+'l3 -4M'+(x1-1.5)+' '+(y+2)+'l3 -4" fill="none" stroke="#526979" stroke-width=".9"/>'+
     '<text data-valor-piso="'+p.index+'" x="'+x+'" y="'+(y+10.5)+'" font-size="'+tamanho+'" text-anchor="middle">'+texto+'</text></g>';
 }
 const iAvanco=Math.max(1,detalhe.p.index-1),avanco=n.altura?n.faixas[iAvanco]?.find(f=>f.avanco):null;
 for(const d of prioridade){
   const {p,meio,piso}=d,linhas=[];
   if(d.mudaH||d.destaque||d.ativo||p.index===r.count){
     linhas.push(['data-cota-piso-z="'+p.index+'"','D'+p.index+' · '+formatarMedida(p.floor)+' m']);
   }
   if(d.mudaH)linhas.push(['data-cota-altura="'+p.index+'"','h '+modulo(p.height)+' m']);
   if(avanco&&p.index===iAvanco+1)linhas.push(['data-cota-avanco=""','Avanço L '+metrosMureta(avanco.ate-avanco.de)]);
   if(!linhas.length)continue;
   const w=Math.max(...linhas.map(([,s])=>largura(s,miudo)))+6,x=noQuadro(meio,w),altura=linhas.length*11;
   const y=reservar(x-w/2,x+w/2,Math.max(d.abaixo??piso+9,pisoNoX(x+w/2-.1)+3),altura);
   d.svg+=linhas.map(([attr,s],i)=>'<text '+attr+' x="'+x+'" y="'+(y+9+i*11)+'" text-anchor="middle" font-size="'+miudo+'">'+s+'</text>').join('');
 }
 const svg=degraus.filter(d=>d.svg).map(d=>'<g data-cota-degrau="'+d.p.index+'" data-posicao="sob-piso" fill="'+(d.ativo?'#944519':'#354b5b')+'"><title>Degrau '+d.p.index+' · cota do piso '+formatarMedida(d.p.floor)+' m</title>'+d.svg+'</g>').join('');
 return {svg:'<g data-cotagem="sob-pisos" pointer-events="none">'+svg+'</g>',fundo};
}

function diagnosticoEscada(r){
 if(!r?.Q)return '';
 const saida=r.steps.at(-1),v=saida?.hydraulic;
 return (ehGabiao(r)?'<div class="hint">Referência em concreto · '+html(resumoConcreto(r))+'</div>':'')+'<div class="stairs-total"><b>'+html(regimeDaEscada(r))+'</b> · '+html(resumoDosRegimes(r))+'</div>'+
   (v?'<div class="hint">Último degrau (D'+saida.index+') · '+html(label[v.regime])+'</div>':'');
}

let formatoFigura='png';
function controlesFiguras(){
 return '<div class="stairs-download"><select data-escada-formato aria-label="Formato das figuras">'+['png','svg'].map(f=>'<option value="'+f+'"'+(f===formatoFigura?' selected':'')+'>'+f.toUpperCase()+'</option>').join('')+'</select>'+
   '<button class="tbtn" type="button" data-escada-figura="perfil">Baixar perfil</button><button class="tbtn" type="button" data-escada-figura="regime">Baixar regime</button></div>';
}
function figuraPortatil(nome,r,tipo,index){
 const perfil=tipo==='perfil',passo=degrauDoGrafico(perfilDoDiagrama(r,index),index),local=passo?.project?'Perfil médio':'Degrau '+(passo?.index??'');
 const titulo=(perfil?'Perfil longitudinal':'Regime de escoamento')+' · '+nome;
 const info=nomeMaterial(r)+'  ·  Q '+flow(r.Q)+'  ·  Largura '+medidaPositiva(r.width)+' m  ·  '+(perfil?r.count+' degraus':local+'  ·  '+label[passo.hydraulic.regime]);
 const fonte=document.createElement('div');
 fonte.innerHTML=perfil?perfilSVG(r,index||null,false,camadaDoPerfil()?._hydraulicStairs?.result===r?perfilUI.secao:'meio'):regimeSVG(r,index);
 const svg=fonte.querySelector('svg'),base=svg.viewBox.baseVal,W=perfil?800:680,k=(W-32)/base.width,
   H=Math.ceil(57+k*base.height+(perfil?7:51));
 const fundo=svg.querySelector('rect');
 fundo.setAttribute('width',base.width);fundo.setAttribute('height',base.height);
 const rodape=57+k*base.height;
 const chave=perfil?'':(ehGabiao(r)?[[colors.porous,'Poroso',18],[colors.nappe,'Nappe',105],[colors.transition,'Transição',197],[colors.skimming,'Skimming',301],[colors.unverified,'A verificar',420]]:[
   ['#cfe9fa','Nappe',18],['#ffebbd','Transição',122],['#cfecdf','Skimming',248],
   ...(svg.querySelector('[data-aviso-faixa]')?[[colors.outside,'Fora da faixa',379]]:[])
 ]).map(([cor,texto,x])=>'<rect x="'+x+'" y="'+rodape+'" width="12" height="12" fill="'+cor+'" stroke="#647380"/><text x="'+(x+18)+'" y="'+(rodape+11)+'">'+texto+'</text>').join('')+
   '<circle cx="23" cy="'+(rodape+31)+'" r="5" fill="#b82839"/><text x="37" y="'+(rodape+35)+'">'+html(local)+' · yc/h '+fmt(passo.hydraulic.y)+' · q '+fmt(passo.hydraulic.q)+' m²/s</text>';
 const tituloCurto=titulo.length>64?titulo.slice(0,61)+'…':titulo;
 const corpo='<title>'+html(titulo)+'</title><rect width="'+W+'" height="'+H+'" fill="white"/>'+
   '<text x="16" y="23" font-size="19" font-weight="600">'+html(tituloCurto)+'</text><text x="16" y="46" font-size="14">'+html(info)+'</text>'+
   '<g transform="translate(16 57) scale('+k+')" font-size="'+(svg.getAttribute('font-size')||11)+'">'+svg.innerHTML+'</g>'+chave;
 // Inserir o CSS pelo DOM preserva a licença e os dados da fonte na serialização XML.
 const texto='<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" fill="#243744" font-family="Signika Escada" font-size="14">'+corpo+'</svg>';
 const figura=new DOMParser().parseFromString(texto,'image/svg+xml').documentElement;
 if(figura.localName!=='svg')throw Error('Falha ao preparar a figura.');
 const css=figura.ownerDocument.createElementNS(figura.namespaceURI,'style');
 css.textContent=document.getElementById('stairsSignika').textContent;figura.prepend(css);
 return figura;
}
function blobSVG(svg){
 return new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml;charset=utf-8'});
}
function obterAtributo(no,nome,padrao){return no.closest('['+nome+']')?.getAttribute(nome)||padrao;}
function pintarFigura(ctx,el){
 const tag=el.localName;
 if(!['svg','g','path','rect','circle','text'].includes(tag))return;
 ctx.save();
 const matriz=el.transform?.baseVal;
 if(matriz?.numberOfItems){const m=matriz.consolidate().matrix;ctx.transform(m.a,m.b,m.c,m.d,m.e,m.f);}
 if(el.hasAttribute('opacity'))ctx.globalAlpha*=Number(el.getAttribute('opacity'));
 if(tag==='g'||tag==='svg'){
   for(const filho of el.children)pintarFigura(ctx,filho);
 }else{
   const medida=nome=>Number(el.getAttribute(nome)||0);
   const cor=obterAtributo(el,'fill','#243744');
   const opacidade=ctx.globalAlpha;
   ctx.globalAlpha=opacidade*Number(obterAtributo(el,'fill-opacity','1'));
   if(cor!=='none')ctx.fillStyle=cor;
   if(tag==='text'){
     ctx.font=obterAtributo(el,'font-weight','400')+' '+obterAtributo(el,'font-size','14')+'px "Signika Escada"';
     const a=obterAtributo(el,'text-anchor','start');ctx.textAlign=a==='middle'?'center':a==='end'?'right':'left';
     if(cor!=='none')ctx.fillText(el.textContent,medida('x'),medida('y'));
   }else{
     const forma=tag==='path'?new Path2D(el.getAttribute('d')):new Path2D();
     if(tag==='circle')forma.arc(medida('cx'),medida('cy'),medida('r'),0,2*Math.PI);
     if(tag==='rect'){
       const x=medida('x'),y=medida('y'),w=medida('width'),h=medida('height'),raio=medida('rx');
       if(raio&&forma.roundRect)forma.roundRect(x,y,w,h,raio);else forma.rect(x,y,w,h);
     }
     if(cor!=='none')ctx.fill(forma);
     ctx.globalAlpha=opacidade;
     const linha=obterAtributo(el,'stroke','none');
     if(linha!=='none'){
       ctx.strokeStyle=linha;ctx.lineWidth=Number(obterAtributo(el,'stroke-width','1'));
       ctx.lineJoin=obterAtributo(el,'stroke-linejoin','miter');ctx.lineCap=obterAtributo(el,'stroke-linecap','butt');
       const tracejado=obterAtributo(el,'stroke-dasharray','');ctx.setLineDash(tracejado?tracejado.split(/[ ,]+/).map(Number):[]);
       ctx.stroke(forma);
     }
   }
 }
 ctx.restore();
}
async function pngDaFigura(svg){
 const fontes=await Promise.all(['400','600'].map(peso=>document.fonts.load(peso+' 14px "Signika Escada"','Vazão e inclinação')));
 if(fontes.some(f=>!f.length||f.some(face=>face.status!=='loaded')))throw Error('A fonte Signika não foi carregada.');
 const w=Number(svg.getAttribute('width')),h=Number(svg.getAttribute('height'));
 const escala=Math.min(3,8192/Math.max(w,h),Math.sqrt(16000000/(w*h)));
 const canvas=document.createElement('canvas');canvas.width=Math.floor(w*escala);canvas.height=Math.floor(h*escala);
 const ctx=canvas.getContext('2d');ctx.scale(canvas.width/w,canvas.height/h);
 // Canvas usa as mesmas curvas, posições e fonte do SVG sem depender do decodificador de imagens do navegador.
 pintarFigura(ctx,svg);
 return await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Falha ao gravar o PNG.')),'image/png'));
}
async function baixarFigura(botao){
 if(pisoPendente&&!concluirPiso())return;
 const tipo=botao.dataset.escadaFigura,formato=botao.parentElement.querySelector('select').value;
 const card=botao.closest('[data-escada-regime]'),alvo=card?layer(card.dataset.escadaRegime):camadaDoPerfil();
 const indice=card?Number(card.querySelector('[data-escada-ponto]')?.dataset.escadaPonto):perfilUI.index;
 const projeto=S.projectId;
 try{
   if(state.pedido&&(state.pedido.alvo===alvo||(!state.pedido.alvo&&card))){
     const pendente=state.pedido;if(!await executarPedido(pendente))throw Error('Confira os dados antes de baixar a figura.');
   }
   if(S.projectId!==projeto||!S.layers.includes(alvo))return;
   const previa=state.review&&RIB.sec?.id==='secHydraulicStairs'&&(state.target===alvo.id||(!state.target&&state.review.context.L===alvo));
   const r=previa?state.review.result:alvo._hydraulicStairs?.result;
   if(!r?.Q)throw Error('Informe uma vazão válida para baixar a figura.');
   const figura=figuraPortatil(alvo.name,r,tipo,indice),blob=formato==='svg'?blobSVG(figura):await pngDaFigura(figura);
   const passo=tipo==='regime'?degrauDoGrafico(perfilDoDiagrama(r,indice),indice):null;
   const base=String(alvo.name).replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').slice(0,95)||'Escada';
   const nome=base+' - '+tipo+(passo&&!passo.project?' - degrau '+passo.index:'')+'.'+formato;
   if(S.projectId===projeto&&S.layers.includes(alvo))await root.download(blob,nome,{skipPicker:true});
 }catch(e){toast(e.message);if(S._view==='escada')$('EditMessage').textContent=e.message;}
}

function svgFrame(title,width,height,body){return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="'+html(title)+'"><rect width="100%" height="100%" fill="#fff"/><g font-family="Signika Escada" font-size="11" fill="#283d4c">'+body+'</g></svg>';}
function profileSVG(r){const ativo=camadaDoPerfil()?._hydraulicStairs?.result===r;return perfilSVG(r,ativo?perfilUI.index:null,false,ativo?perfilUI.secao:'meio'); }
function degrauDeFechamento(r){
 const ultimo=r.steps.at(-1),modulo=r.stepHeight;
 if(!(modulo>0&&r.steps.length>1&&ultimo.height>0&&ultimo.height<modulo-1e-7))return null;
 const quantidade=quantidadeDaMalha(r),resto=r.drop-(quantidade-1)*modulo;
 // Se pisos foram unidos, só o espelho residual original pode ser omitido.
 if((ultimo.ordem??ultimo.index)!==quantidade||Math.abs(ultimo.height-resto)>1e-7)return null;
 return ultimo;
}
function perfilDoDiagrama(r,indice,fechamento=degrauDeFechamento(r)){
 if(!fechamento||indice===fechamento.index)return r;
 const steps=r.steps.slice(0,-1),count=steps.length,length=steps[count-1].end;
 const drop=r.drop-fechamento.height;
 return {...r,steps,count,length,drop,height:drop/count};
}
function notaDoDiagrama(texto,altura){
 return texto?'<text data-nota-fechamento="" x="8" y="'+(altura-5)+'" font-size="10.5" fill="#41586a">'+texto+'</text>':'';
}

function degrauDoGrafico(r,index){
 const rows=r.steps.filter(p=>p.hydraulic);
 if(!rows.length||!r.Q)return null;
 if(index>0){const p=rows.find(p=>p.index===index);if(p)return p;}
 if(ehGabiao(r))return rows.find(p=>p.hydraulic.valid)||rows[0];
 if(r.dimensionamento?.modo!=='nappe')return {project:true,index:0,height:r.height,hydraulic:E.regime(r.Q,r.width,r.height,r.length/r.count)};
 // Com alturas iguais, a maior razão (yc/h)/limite nappe governa a largura.
 const valid=rows.filter(p=>p.hydraulic.valid);
 return valid.reduce((a,p)=>!a||p.hydraulic.y/p.hydraulic.nappe>a.hydraulic.y/a.hydraulic.nappe?p:a,null)||rows[0];
}
function regimeSVG(r,index){
 const fechamento=degrauDeFechamento(r);
 const nota=fechamento?'D'+fechamento.index+' · fechamento de '+alturaDoModulo(fechamento.height,r.stepHeight)+' m · '+(index===fechamento.index?'selecionado':'omitido do gráfico'):'';
 r=perfilDoDiagrama(r,index,fechamento);
 const step=degrauDoGrafico(r,index);if(!step)return '';
 if(ehGabiao(r))return diagramaGabiao(r,step,nota);
 const nome=step.project?'Ponto do projeto':'Degrau '+step.index;
 const aviso=faixaNoDiagrama(r,step),v=step.hydraulic,W=328,H=(aviso?268:241)+(nota?17:0),l=34,t=26,w=242,h=133;
 const minValido=3.4,maxValido=60;
 const angulos=[v.angle,...r.steps.map(p=>p.hydraulic?.angle)].filter(Number.isFinite);
 const inicio=Math.min(minValido,...angulos),fim=Math.max(maxValido,...angulos);
 const ymax=Math.max(1.5,Math.ceil(Math.max(v.y,...r.steps.map(p=>p.hydraulic?.y||0))*1.15*2)/2);
 const X=deg=>l+w*(deg-inicio)/(fim-inicio),Y=y=>t+h*(1-y/ymax);
 const line=pts=>pts.map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join(' ');
 const band=(lo,hi,color)=>'<path d="'+line([...lo,...hi.slice().reverse()])+'Z" fill="'+color+'"/>';
 const anglesOk=Array.from({length:63},(_,i)=>minValido+(maxValido-minValido)*i/62);
 const curve=k=>anglesOk.map(a=>[X(a),Y(E.bounds(Math.tan(a*Math.PI/180))[k])]);
 const na=curve('nappe'),sk=curve('skimming'),low=anglesOk.map(a=>[X(a),Y(0)]),high=anglesOk.map(a=>[X(a),t]);
 let s=band(low,na,'#cfe9fa')+band(na,sk,'#ffebbd')+band(sk,high,'#cfecdf');
 for(let j=0;j<=3;j++){
   const val=ymax*j/3,y=Y(val),q=r.width*Math.sqrt(E.G*(val*step.height)**3);
   s+='<path d="M'+l+' '+y+'h'+w+'" stroke="#aab9c1" stroke-width=".55"/>'+
     '<text x="'+(l-4)+'" y="'+(y+3)+'" text-anchor="end">'+fmt(val)+'</text>'+
     '<text x="'+(l+w+4)+'" y="'+(y+3)+'">'+fmt(r.Q<.005?q*1000:q)+'</text>';
 }
 for(const a of [minValido,15,30,45,maxValido,75,90].filter(a=>a<=fim)){
   const x=X(a);
   s+='<path d="M'+x+' '+t+'v'+h+'" stroke="#b5c3cb" stroke-width=".55"/><text x="'+x+'" y="'+(t+h+13)+'" text-anchor="middle">'+a.toLocaleString('pt-BR')+'°</text>';
 }
 for(const row of [na,sk])s+='<path d="'+line(row)+'" fill="none" stroke="#5a6c78" stroke-width="1.05"/>';
 const xx=X(v.angle),yy=Y(v.y);
 s+='<path d="M'+l+' '+yy+'H'+xx+'V'+(t+h)+'" fill="none" stroke="#9d2331" stroke-dasharray="3 2"/>';
 for(const p of r.steps){
   if(!p.hydraulic||p===step)continue;
   const u=p.hydraulic;
   s+='<circle data-regime-degrau="'+p.index+'" cx="'+X(u.angle)+'" cy="'+Y(u.y)+'" r="2" fill="'+colors[u.regime]+'" stroke="#25384a" stroke-width=".4"><title>Degrau '+p.index+' · '+fmt(u.angle)+'° · '+html(label[u.regime])+'</title></circle>';
 }
 s+='<circle data-escada-ponto="'+step.index+'" cx="'+xx+'" cy="'+yy+'" r="4.7" fill="#b82839" stroke="white" stroke-width="1.6"><title>'+nome+' · Q '+flow(r.Q)+' · '+fmt(v.angle)+'° · yc/h '+fmt(v.y)+' · '+html(label[v.regime])+'</title></circle>'+
   '<text x="3" y="14">yc/h</text><text x="'+(l+w+46)+'" y="14" text-anchor="end">Q ('+(r.Q<.005?'L/s':'m³/s')+')</text>'+
   '<text x="'+(l+w/2)+'" y="187" text-anchor="middle">Inclinação do degrau (°)</text>';
 const axis='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Diagrama dos regimes. '+nome+', vazão '+flow(r.Q)+', '+label[v.regime]+'" style="display:block;width:100%;height:auto" font-family="Signika Escada" font-size="10.5" fill="#243744"><rect width="100%" height="100%" rx="4" fill="white"/>'+s+frequenciasSVG(r)+aviso+notaDoDiagrama(nota,H)+'</svg>';
 return '<div class="stairs-plot">'+axis+'<div class="stairs-key"><span><i style="background:#cfe9fa"></i>Nappe</span><span><i style="background:#ffebbd"></i>Transição</span><span><i style="background:#cfecdf"></i>Skimming</span>'+
   (aviso?'<span><i style="background:'+colors.outside+'"></i>Fora da faixa</span>':'')+'</div></div>';
}
function propertiesHTML(L){
 const activeReview=state.review;
 const reviewing=!!(activeReview&&activeReview.hydro&&typeof RIB!=='undefined'&&RIB.sec?.id==='secHydraulicStairs'&&
   (state.target?L.id===state.target:L===activeReview.context.L));
 const emPerfil=S._view==='escada'&&perfilUI.layerId===L.id;
 const r=reviewing?activeReview.result:(emPerfil&&perfilUI.drag?.proposta)||L._hydraulicStairs?.result;
 if(!r?.Q||!r.steps?.length)return '';
 const f=!reviewing&&S.selFeat?.layer===L?L.features?.[S.selFeat.idx]:null,
   selected=(emPerfil?indiceDoArraste(r):0)||Number(f?.props?.DEGRAU)||null,diagrama=perfilDoDiagrama(r,selected),p=degrauDoGrafico(diagrama,selected);
 if(!p)return '';
 const v=p.hydraulic;
 return ppCardHTML(reviewing?'Vazão e regime · prévia':'Vazão e regime',
   '<div class="stairs-prop">'+nomeMaterial(r)+' · <b>Q '+flow(r.Q)+'</b> · '+html(regimeDaEscada(diagrama))+'</div>'+regimeSVG(r,selected)+faixaLocalGabiao(r,p)+
   '<div class="stairs-operating"><b><span aria-hidden="true">●</span> '+(p.project?'Ponto do projeto':'Degrau '+p.index)+'</b> · '+(p.project?'inclinação média':selected?'selecionado':ehGabiao(r)?'comparação local':v.valid?(diagrama===r?'condicionante':'condicionante dos degraus exibidos'):'fora da faixa')+
   ' · '+html(label[v.regime])+' · '+fmt(v.angle)+'° · yc/h '+fmt(v.y)+' · q '+fmt(v.q)+' m²/s</div>'+
   '<details class="stairs-prop-download"><summary>Como ler o ponto</summary><div class="hint">O eixo horizontal usa o ângulo do degrau, calculado por arctan(h/P). O vertical usa a profundidade crítica dividida pela altura do espelho (yc/h). Com a vazão, a largura e o espelho fixos, mudar apenas o piso move o ponto na horizontal.</div></details>'+
   (ehGabiao(r)?'<div class="hint">Referência em concreto · '+html(resumoConcreto(diagrama))+'</div>':'')+'<div>'+html(resumoDosRegimes(diagrama))+'</div>'+avisosRegime(r,p)+propriedadesAgua(r,selected,emPerfil)+
   '<div class="hint">'+r.count+' degraus · largura '+medidaPositiva(r.width)+' m · altura '+descricaoAltura(r)+'</div><details class="stairs-prop-download"><summary>Baixar figuras</summary>'+controlesFiguras()+'</details>'+(!reviewing&&!emPerfil?'<button class="mini" type="button" data-escada-abrir>Abrir perfil da escada</button>':''),
   'data-escada-regime="'+html(String(L.id))+'"');
}

const perfilUI={layerId:null,index:0,secao:'meio',drag:null,frame:0,locked:null,aguardando:false};

let navegacaoPerfis=0;
function configPerfis(){
 if(!S.perfisEscada)S.perfisEscada={abertas:[],ultima:null,decimais:1};
 return S.perfisEscada;
}
function restaurarAbas(dados){
 const disponiveis=S.layers.filter(l=>l._hydraulicStairs),porId=new Map(disponiveis.map(l=>[String(l.id),l.id]));
 const abertas=Array.isArray(dados?.abertas)?[...new Set(dados.abertas.map(id=>porId.get(String(id))).filter(id=>id!=null))]:disponiveis.map(l=>l.id);
 const ultima=porId.get(String(dados?.ultima));
 S.perfisEscada={abertas,ultima:abertas.includes(ultima)?ultima:(abertas[0]??null),decimais:dados?.decimais===2?2:1};
 sincronizarAbas();
}
function lembrarAba(L){
 const c=configPerfis();
 if(!c.abertas.includes(L.id))c.abertas.push(L.id);
 c.ultima=L.id;
}
function sincronizarAbas(){
 const lista=$('Tabs');if(!lista)return;
 const c=configPerfis(),abertas=c.abertas.map(layer).filter(l=>l?._hydraulicStairs);
 if(abertas.length!==c.abertas.length)c.abertas=abertas.map(l=>l.id);
 if(!c.abertas.includes(c.ultima))c.ultima=c.abertas.at(-1)??null;
 const assinatura=JSON.stringify(abertas.map(l=>[l.id,l.name]));
 if(lista.dataset.assinatura!==assinatura){
   lista.dataset.assinatura=assinatura;
   const grupos=new Map(Array.from(lista.children,g=>[g.dataset.id,g]));
   for(const [ordem,L] of abertas.entries()){
     const id=String(L.id);let grupo=grupos.get(id);
     if(!grupo){
       grupo=document.createElement('span');grupo.className='stairs-tab';grupo.dataset.id=id;
       const abrir=document.createElement('button'),fechar=document.createElement('button');
       abrir.type=fechar.type='button';abrir.className='a3-view-tab';abrir.dataset.stairsLayer=id;
       fechar.className='stairs-tab-close';fechar.dataset.fecharEscada=id;fechar.textContent='×';grupo.append(abrir,fechar);
     }
     grupos.delete(id);
     const [abrir,fechar]=grupo.children;
     abrir.textContent=L.name;abrir.title='Perfil de '+L.name;
     abrir.setAttribute('aria-controls','stairsEditBody');
     fechar.title='Fechar perfil de '+L.name;fechar.setAttribute('aria-label',fechar.title);
     if(lista.children[ordem]!==grupo)lista.insertBefore(grupo,lista.children[ordem]||null);
   }
   for(const grupo of grupos.values())grupo.remove();
 }
 for(const g of lista.children){
   const ativo=S._view==='escada'&&String(perfilUI.layerId)===g.dataset.id;
   g.classList.toggle('on',ativo);const b=g.firstElementChild;b.classList.toggle('on',ativo);
   if(ativo)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
 }
 if(S._view==='escada'&&$('EditLayer')){
   const atual=camadaDoPerfil(),escadas=S.layers.filter(L=>L._hydraulicStairs);
   const seletor=$('EditLayer'),itens=escadas.filter(L=>!c.abertas.includes(L.id)).map(L=>[L.id,L.name]);
   const assinatura=JSON.stringify([!!atual,itens]);
   if(seletor.dataset.lista!==assinatura){
     options(seletor,itens,'','Reabrir escada…');
     seletor.dataset.lista=assinatura;
   }
   seletor.value='';
   seletor.hidden=!itens.length;
   $('ProfileHeader').hidden=!atual;
   $('EditName').hidden=!atual;
   if(atual)$('EditName').textContent=atual.name;
 }
}
function mostrarAbaNaBarra(id){
 const barra=$('Tabs'),g=Array.from(barra.children).find(g=>g.dataset.id===String(id));
 if(!g)return;
 const a=g.getBoundingClientRect(),b=barra.getBoundingClientRect();
 if(a.left<b.left)barra.scrollLeft+=a.left-b.left;else if(a.right>b.right)barra.scrollLeft+=a.right-b.right;
}
async function navegarPerfil(acao){
 const versao=++navegacaoPerfis,projeto=S.projectId;
 if(pisoPendente)concluirPiso();
 const p=state.pedido;
 if(p?.alvo)await executarPedido(p);
 else if(p||state.job)invalidate();
 if(versao===navegacaoPerfis&&S.projectId===projeto)acao();
}
function fecharAba(id){
 const c=configPerfis(),i=c.abertas.findIndex(k=>String(k)===String(id));
 if(i<0)return;
 const ativa=String(perfilUI.layerId)===String(id)&&S._view==='escada';
 c.abertas.splice(i,1);
 const proxima=c.abertas[Math.min(i,c.abertas.length-1)]??null;
 if(String(c.ultima)===String(id))c.ultima=proxima;
 if(ativa){
   if(proxima!=null)abrirPerfil(layer(proxima));
   else{
     if(RIB.sec?.id==='secHydraulicStairs')ribbonClose();
     perfilUI.layerId=null;perfilUI.index=0;mostrarVistaPerfil(true);propRefresh();
   }
 }
 sincronizarAbas();
 root.GeoMineSessionAutosave?.markDirty('abas de escada');
}
function iniciarOutraEscada(){
 void navegarPerfil(()=>{
   if(state.drawing){toast('Conclua o eixo em desenho antes de criar outra escada.');return;}
   switchView('map');open(null,true);
 });
}
function nomeLivre(nome){
 if(nome){
   if(!S.layers.some(l=>l.name===nome))return nome;
   let k=2;while(S.layers.some(l=>l.name===nome+' ('+k+')'))k++;
   return nome+' ('+k+')';
 }
 let i=1;while(S.layers.some(l=>l.name==='Escada hidráulica '+i))i++;
 return 'Escada hidráulica '+i;
}
function iniciarBarraPerfis(){
 $('NewTab').onclick=iniciarOutraEscada;
 $('Tabs').addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.dataset.fecharEscada!=null){
     if(S._view==='escada'&&b.dataset.fecharEscada===String(perfilUI.layerId))void navegarPerfil(()=>fecharAba(b.dataset.fecharEscada));
     else fecharAba(b.dataset.fecharEscada);
   }else if(b.dataset.stairsLayer!=null)void navegarPerfil(()=>{const L=layer(b.dataset.stairsLayer);if(L?._hydraulicStairs)abrirPerfil(L);});
 });
 sincronizarAbas();
}

function formatarMedida(v){
 if(!Number.isFinite(v))return '—';
 const d=configPerfis().decimais;
 return root.GeoMineNumberFormat?.format(v,d)??v.toFixed(d).replace('.',',');
}
function medidaPositiva(v){
 const d=configPerfis().decimais;
 if(v>0&&v<.5*10**(-d))return 'menos de '+formatarMedida(10**(-d));
 return formatarMedida(v);
}
function exibirCampoPiso(p){
 const e=$('EditTread');
 e.value=p?p.tread.toLocaleString('pt-BR',{useGrouping:false,minimumFractionDigits:2,maximumFractionDigits:6}):'';
 e.placeholder='';
 e.dataset.exibido=e.value;
}
function mudarPrecisao(){
 const decimais=$('Precision').value==='2'?2:1;
 if(pisoPendente)concluirPiso();
 configPerfis().decimais=decimais;
 const v=state.review||state.saved;
 if(v&&RIB.sec?.id==='secHydraulicStairs'&&!state.job&&!state.pedido)render(v);
 atualizarPerfil();
 if($('Report')?.classList.contains('on')&&state.relatorio)details(state.relatorio);
 root.GeoMineSessionAutosave?.markDirty('precisão das medidas da escada');
}

function formaTopo(r){return r.profileDesign?.wallShape==='stepped'?'stepped':'inclined';}
function topoNaEstaca(p,s,h,forma){return E.cotaTopo(p.top,p.floor,(s-p.start)/p.tread,h,forma);}
function medidasNaSecao(n,p,s,j=null){
  const i=p.index-1,t=n.trechos[i],faixas=n.faixas[i].filter(f=>s>=f.de-1e-7&&s<=f.ate+1e-7);
  const coroamento=j?.baixo??(Math.min(...faixas.map(f=>E.baseNaFaixa(f,s)))+n.altura);
  const agua=nivelNaLinha(n.linhaAgua,s);
  const local=j?.agua??nivelNaLinha(t.pontos,s);
  const coincide=agua!=null&&local!=null&&Math.abs(agua-local)<1e-7;
  const informada=coincide&&(t.tipo==='stations'||t.tipo==='depth');
  const projetada=agua!=null&&!informada;
  let fonte='Nível d’água pendente';
  if(informada)fonte=t.tipo==='stations'?'Cotas de água informadas':'Tirante de projeto adotado';
  else if(projetada)fonte=n.projecaoVazaoTotal?'Altura ilustrativa pela vazão total de entrada':'Altura projetada sobre o piso';
  return {s,topo:coroamento,agua,lamina:agua==null?null:agua-p.floor,vao:agua==null||!n.altura?null:coroamento-agua,
    hipotese:agua!=null&&!coincide,projetada,fonte};
}
function controleDaSecao(n){
  return n.controleRef&&(!n.controle||n.folgaRef<n.folga-1e-7)?n.controleRef:n.controle;
}
function secaoExibida(r,n,indice,modo){
  const controle=controleDaSecao(n),p=r.steps[(indice||controle?.index||1)-1]||r.steps[0];
  const j=modo==='juncao'?junSelecionada(n,p.index):null;
  const s=j?.s??(!indice&&controle?controle.s:(p.start+p.end)/2);
  const m=medidasNaSecao(n,p,s,j);
  if(!indice&&controle&&!j){
    m.topo=controle.crest;
    m.vao=n.altura&&m.agua!=null?m.topo-m.agua:null;
    m.hipotese=controle===n.controleRef;
  }
  return {p,j,s,m,condicionante:!indice&&!!controle};
}
function nomeAlturaAgua(m){return m.projetada?'Altura projetada da lâmina':'Altura da lâmina';}
function nomeVaoAgua(m){return m.projetada?'Vão livre projetado':'Vão livre';}
function propriedadesAgua(r,indice,emPerfil){
  const n=niveisParaPerfil(r),{p,j,s,m,condicionante}=secaoExibida(r,n,indice,emPerfil?perfilUI.secao:'meio');
  const met=v=>v==null?'Pendente':metrosMureta(v),risco=m.vao!=null&&m.vao< -1e-7;
  const avisos=[];
  if(n.parcial)avisos.push(avisoNivelParcial(n));
  if(r.wallHeight===0&&m.lamina>0)avisos.push('Sem mureta lateral para conter a lâmina nesta seção.');
  if(risco)avisos.push((m.projetada?'Lâmina projetada acima da mureta':'Água acima da mureta')+' · '+metrosMureta(-m.vao)+' ('+(-m.vao*100).toLocaleString('pt-BR',{maximumFractionDigits:1})+' cm)');
  else if(m.vao!=null&&n.borda!=null&&m.vao<n.borda-1e-7)avisos.push(nomeVaoAgua(m)+' abaixo da borda livre adotada de '+met(n.borda));
  const pior=n.controle&&n.folga< -1e-7?{...n.controle,ex:-n.folga,hip:false}:n.controleRef&&n.folgaRef< -1e-7?{...n.controleRef,ex:-n.folgaRef,hip:true}:null;
  if(n.altura&&pior&&(!risco||pior.index!==p.index||Math.abs(pior.s-s)>.01))avisos.push((pior.hip?'Risco de extravasamento':'Galgamento')+' no D'+pior.index+' · estaca '+formatarMedida(pior.s)+' m · excesso '+met(pior.ex));
  return '<section class="stairs-water-props" data-medidas-agua><b>Água e mureta · D'+p.index+'</b><div class="hint">'+(condicionante?(n.parcial?'Seção condicionante dos trechos avaliados · estaca ':'Seção condicionante · estaca '):'Estaca ')+formatarMedida(s)+' m · '+m.fonte+'</div><dl><dt>'+nomeAlturaAgua(m)+'</dt><dd data-prop-lamina>'+met(m.lamina)+'</dd><dt>Borda livre de projeto</dt><dd data-prop-borda>'+met(n.borda)+'</dd>'+(n.altura&&Math.abs(m.topo-p.floor-n.altura)>.005?'<dt>Mureta sobre o piso</dt><dd data-prop-local>'+met(m.topo-p.floor)+'</dd>':'')+'<dt>'+(n.altura&&Math.abs(m.topo-p.floor-n.altura)>.005?(formaTopo(r)==='inclined'?'H sobre as cristas':'H sobre o patamar'):'Altura da mureta H')+(n.automatica&&n.parcial?' · anteprojeto parcial':n.automatica&&(n.usouRand||n.usouCritica)?' · preliminar':'')+'</dt><dd data-prop-altura>'+met(r.wallHeight??(n.automatica?n.altura:null))+'</dd>'+'<dt>'+nomeVaoAgua(m)+'</dt><dd data-prop-vao>'+(r.wallHeight===0?'Sem mureta':met(m.vao))+'</dd></dl>'+avisos.map(a=>'<p class="stairs-water-warning" '+(!m.hipotese&&risco?'data-galgamento':'')+' role="status">'+a+'</p>').join('')+'</section>';
}
function junSelecionada(n,index){const grupo=n.juncoes.filter(j=>j.index===(index||2));return grupo.find(j=>j.fimAvanco===(perfilUI.fimAvanco??true))||grupo[0]||null;}
// A altura local usa os mesmos referenciais da seção transversal, inclusive na junção.
function cotaVerticalMureta(r,n,secao,X,Y,topoGrafico){
 const {p,s,m}=secao,altura=m.topo-p.floor;
 if(!(n.altura>0&&Number.isFinite(altura)&&altura>0))return '';
 const x=X(s),piso=Y(p.floor),topo=Y(m.topo),esquerda=X(0),direita=X(r.length);
 const valor=metrosMureta(altura),texto='Altura da mureta · '+valor;
 if(reguaCotas)reguaCotas.font='600 11px "Signika Escada", sans-serif';
 const largura=reguaCotas?reguaCotas.measureText(texto).width:texto.length*6.5;
 const afastamento=40,lado=x+afastamento+largura+5<=direita?1:-1;
 const xTexto=x+lado*afastamento,extremo=xTexto+lado*(largura+3);
 const sExtremo=r.length*(extremo-esquerda)/(direita-esquerda),de=Math.max(0,Math.min(s,sExtremo)),ate=Math.min(r.length,Math.max(s,sExtremo));
 // Reserve o espaço acima do terreno, do coroamento e das referências de água.
 // Isso mantém o rótulo legível mesmo quando a chamada aponta para montante.
 let maiorZ=Math.max(m.topo,E.profileAt(r.rows,de).z,E.profileAt(r.rows,ate).z);
 for(const pt of r.rows)if(pt.s>de&&pt.s<ate)maiorZ=Math.max(maiorZ,pt.z);
 for(const [i,degrau] of r.steps.entries()){
   if(degrau.end<de||degrau.start>ate)continue;
   for(const f of n.faixas[i]){
     const a=Math.max(f.de,de),b=Math.min(f.ate,ate);
     if(a<=b)maiorZ=Math.max(maiorZ,E.baseNaFaixa(f,a)+n.altura,E.baseNaFaixa(f,b)+n.altura);
   }
 }
 for(const pt of n.linhaAgua)if(pt.s>=de&&pt.s<=ate)maiorZ=Math.max(maiorZ,pt.z);
 for(const s of [de,ate])maiorZ=Math.max(maiorZ,nivelNaLinha(n.linhaAgua,s)??-Infinity);
 const yTexto=Math.max(13,Math.min(Math.max(topoGrafico+14,topo-65),Y(maiorZ)-15));
 const yChamada=yTexto+2,cotovelo=x+lado*(afastamento-13);
 const cor='#394c58',meiaMarca=3.7;
 const ancora=lado>0?'start':'end';
 let g='<g data-cota-mureta="'+p.index+'" data-estaca="'+s+'" pointer-events="none"><title>Altura da mureta sobre o piso de D'+p.index+' · '+valor+' · estaca '+formatarMedida(s)+' m</title>';
 g+='<path data-dimensao-vertical="" d="M'+x+' '+piso+'V'+topo+'" stroke="'+cor+'" stroke-width="1.2" fill="none"/>'+
    '<path d="M'+(x-meiaMarca)+' '+topo+'h'+(2*meiaMarca)+'M'+(x-meiaMarca)+' '+piso+'h'+(2*meiaMarca)+'" stroke="'+cor+'" stroke-width=".9" fill="none"/>';
 const seta=Math.min(4.2,(piso-topo)/3);
 if(seta>=1.4){
   const meia=seta*.44;
   g+='<path d="M'+x+' '+topo+'l'+meia+' '+seta+'h'+(-2*meia)+'ZM'+x+' '+piso+'l'+meia+' '+(-seta)+'h'+(-2*meia)+'Z" fill="'+cor+'"/>';
 }
 g+='<path data-chamada-mureta="" d="M'+x+' '+topo+'L'+cotovelo+' '+yChamada+'H'+(xTexto-3*lado)+'" fill="none" stroke="'+cor+'" stroke-width=".9" stroke-linejoin="round"/>'+
    '<text data-rotulo-mureta="" x="'+xTexto+'" y="'+yTexto+'" text-anchor="'+ancora+'" font-size="11" font-weight="600" fill="'+cor+'" style="paint-order:stroke;stroke:#fff;stroke-width:2.5px;stroke-linejoin:round">'+texto+'</text></g>';
 return g;
}

function cotaAvancoEmFaixa(r,n,X,secao,y){
 const i=Math.max(1,secao.p.index-1),f=n.altura?n.faixas[i]?.find(faixa=>faixa.avanco):null;
 if(!f)return {svg:'',legendaY:y};
 const a=X(f.de),b=X(f.ate),aDireita=b<485;
 const texto='Avanço L '+metrosMureta(f.ate-f.de)+' · D'+r.steps[i].index;
 const svg='<g data-cota-avanco="" pointer-events="none"><path d="M'+a+' '+(y-3)+'v6M'+a+' '+y+'H'+b+'M'+b+' '+(y-3)+'v6" fill="none" stroke="#586776"/>'+
   '<text x="'+(aDireita?b+7:a-7)+'" y="'+(y+3)+'" text-anchor="'+(aDireita?'start':'end')+'" font-size="10.5" fill="#364d5d">'+texto+'</text></g>';
 return {svg,legendaY:y+20};
}

function apresentarMureta(r,X,Y,n){
  const h=n.altura;if(!h)return '';
  const pontos=[],xy=(s,z)=>X(s).toFixed(2)+' '+Y(z).toFixed(2);let face='';
  for(const [i,faixas] of n.faixas.entries())for(const f of faixas){const piso=r.steps[i].floor,a=xy(f.de,f.a+h),b=xy(f.ate,f.b+h);
    if(pontos.at(-1)!==a)pontos.push(a);pontos.push(b);face+='M'+a+'L'+b+'L'+xy(f.ate,piso)+'L'+xy(f.de,piso)+'Z';}
  return '<g pointer-events="none"><path data-parede-escada d="'+face+'" fill="#808080" fill-opacity=".30"/><path data-coroamento-escada="'+formaTopo(r)+'" d="M'+pontos.join('L')+'" fill="none" stroke="#46515b" stroke-width="1.8"/><path d="M'+pontos[0]+'V'+Y(r.steps[0].floor)+'M'+pontos.at(-1)+'V'+Y(r.z1)+'" fill="none" stroke="#5c5c5c"/></g>';
}

const corDoNivel='#08799b',corDaLamina='#55bce2';
function nivelNaLinha(linha,s){
  if(!linha.length||s<linha[0].s-1e-7||s>linha.at(-1).s+1e-7)return null;
  return E.profileAt(linha,Math.max(linha[0].s,Math.min(linha.at(-1).s,s))).z;
}
// As cotas hidráulicas e a seção que dimensiona a mureta servem como pontos de
// apoio do desenho. Uma estaca recebe uma única ordenada, inclusive nas junções.
function niveisParaPerfil(r){
  const n=E.niveisPerfil(r),nos=[];
  const yc=r.Q>0&&r.width>0?Math.cbrt((r.Q/r.width)**2/E.G):null;
  function adicionar(p,s,z=null,prioridade=0){
    const t=p.tread>0?Math.max(0,Math.min(1,(s-p.start)/p.tread)):0;
    nos.push({s,base:p.top+(p.floor-p.top)*t,z,prioridade});
  }
  for(const [i,p] of r.steps.entries()){
    adicionar(p,p.start);adicionar(p,p.end);
    const trecho=n.trechos[i];
    if(trecho.pontos.length){
      for(const pt of trecho.pontos)adicionar(p,pt.s,pt.z,2);
    }else if(trecho.referencia.length){
      const inicio=Math.max(...trecho.referencia.map(linha=>linha[0].z));
      adicionar(p,p.start,inicio,1);
      adicionar(p,p.end,trecho.referencia.at(-1).at(-1).z,1);
    }
  }
  const controle=controleDaSecao(n);
  if(controle)adicionar(r.steps[controle.index-1],controle.s,controle.water,3);
  const estacas=[];
  for(const no of nos.sort((a,b)=>a.s-b.s)){
    const anterior=estacas.at(-1);
    if(!anterior||no.s-anterior.s>1e-7){estacas.push(no);continue;}
    if(no.prioridade>anterior.prioridade||(no.prioridade===anterior.prioridade&&no.z>anterior.z)){
      anterior.z=no.z;anterior.prioridade=no.prioridade;
    }
  }
  if(estacas.length&&yc!=null){
    for(const ponta of [estacas[0],estacas.at(-1)])if(ponta.z==null)ponta.z=ponta.base+yc;
  }
  // A interpolação por distância usa a altura acima da linha que liga as cristas.
  // Assim, uma sequência de pisos de comprimentos diferentes segue a geometria da escada.
  let anterior=-1;
  for(let i=0;i<estacas.length;i++){
    const fim=estacas[i];if(fim.z==null)continue;
    if(anterior>=0){
      const ini=estacas[anterior],a=ini.z-ini.base,b=fim.z-fim.base;
      for(let j=anterior+1;j<i;j++){
        const pt=estacas[j],t=(pt.s-ini.s)/(fim.s-ini.s);
        pt.z=pt.base+Math.max(0,a+(b-a)*t);
      }
    }
    anterior=i;
  }
  n.linhaAgua=estacas.filter(p=>p.z!=null);
  n.projecaoVazaoTotal=r.material?.kind==='gabion'&&(r.profileDesign?.waterMode||'auto')==='auto';
  n.nomeLinhaAgua=n.completo&&r.profileDesign?.waterMode==='stations'?'Nível d’água informado por estaca':
    n.completo&&r.profileDesign?.waterMode==='depth'?'Nível d’água pelo tirante adotado':'Lâmina d’água projetada';
  return n;
}
const tracoDoNivel='fill="none" stroke="'+corDoNivel+'" stroke-width="1.4" stroke-dasharray="5 3" stroke-linecap="round" stroke-linejoin="round"';
const tintaDaLamina='fill="'+corDaLamina+'" fill-opacity=".23" stroke="none"';
function aguaNoPerfil(r,n,X,Y){
  const pts=n.linhaAgua;
  if(pts.length<2)return {area:'',nivel:''};
  const xy=(s,z)=>X(s).toFixed(2)+' '+Y(z).toFixed(2);
  const linha=pts.map((pt,i)=>(i?'L':'M')+xy(pt.s,pt.z)).join('');
  const de=pts[0].s,ate=pts.at(-1).s;
  let piso='';
  for(let i=r.steps.length-1;i>=0;i--){
    const p=r.steps[i],inicio=Math.max(p.start,de),fim=Math.min(p.end,ate);
    if(inicio<fim)piso+='L'+xy(fim,p.floor)+'L'+xy(inicio,p.floor);
  }
  return {area:'<path data-area-agua d="'+linha+piso+'Z" '+tintaDaLamina+'/>',
    nivel:'<path data-linha-agua d="'+linha+'" '+tracoDoNivel+'><title>'+n.nomeLinhaAgua+'</title></path>'};
}
function aguaNoCorte(x0,x1,yPiso,yAgua,med,atributo){
  if(med.agua==null||yAgua>yPiso+1e-7)return '';
  const fonte=med.projetada?'projecao':'projeto';
  return '<g data-agua-no-corte="'+fonte+'"><title>'+med.fonte+'</title>'+
    '<rect data-lamina-preenchida x="'+x0+'" y="'+yAgua+'" width="'+(x1-x0)+'" height="'+Math.max(0,yPiso-yAgua)+'" '+tintaDaLamina+'/>'+
    '<path '+atributo+'="'+fonte+'" d="M'+x0+' '+yAgua+'H'+x1+'" '+tracoDoNivel+'/></g>';
}

function cotaH(x0,x1,y,base0,base1,txt){
 const cor='#475868',ym=y-3;
 return '<path d="M'+x0+' '+base0+'V'+(y-3)+'M'+x1+' '+base1+'V'+(y-3)+'" stroke="#85939d" stroke-width=".65" fill="none"/>'+
   '<path d="M'+x0+' '+y+'H'+x1+'M'+(x0-2)+' '+(y+3)+'l4 -6M'+(x1-2)+' '+(y+3)+'l4 -6" stroke="'+cor+'" stroke-width=".85" fill="none"/>'+
   '<text x="'+((x0+x1)/2)+'" y="'+ym+'" text-anchor="middle" font-size="10" style="paint-order:stroke;stroke:white;stroke-width:2.6px;stroke-linejoin:round">'+txt+'</text>';
}

function secaoInterna(r,n,yBase,secao){
  const {p,s,m,condicionante}=secao,h=n.altura,zTopo=m.topo,zTerreno=E.profileAt(r.rows,s).z,seg=n.trechos[p.index-1];
  const zAgua=m.agua;
  const inf=Math.min(p.floor,zTerreno,zAgua??p.floor),sup=Math.max(p.floor,h?zTopo:p.floor,zTerreno,zAgua??p.floor),
    y=z=>yBase+77-52*(z-inf)/Math.max(.05,sup-inf),x0=92,x1=341,meio=(x0+x1)/2,yp=y(p.floor),yt=y(zTopo);
  const valores=[];if(zAgua!=null){valores.push([nomeAlturaAgua(m),m.lamina]);if(h)valores.push([nomeVaoAgua(m),m.vao]);}
  if(h)valores.push(['Mureta sobre o piso',zTopo-p.floor]);
  valores.push(['Cota do piso',p.floor]);if(h)valores.push(['Coroamento',zTopo]);
  let g='<g data-secao-degrau="'+p.index+'"><path d="M16 '+(yBase-4)+'H744" stroke="#d9e1e6"/><text x="19" y="'+(yBase+10)+'" font-weight="600">'+(condicionante?(n.parcial?'Seção condicionante dos trechos avaliados · D':'Seção condicionante D'):'Seção interna D')+p.index+' · estaca '+formatarMedida(s)+' m</text>';
  if(zAgua!=null)g+=aguaNoCorte(x0,x1,yp,y(zAgua),m,'data-agua-secao');
  if(h){g+='<path d="M'+x0+' '+yt+'V'+yp+'M'+x1+' '+yt+'V'+yp+'" stroke="#59636e" stroke-width="3" fill="none"/>'+
    '<path d="M'+(x1+9)+' '+yt+'V'+yp+'M'+(x1+6)+' '+yt+'h6M'+(x1+6)+' '+yp+'h6" stroke="#647482" fill="none"/>'+
    '<text x="'+(x1+15)+'" y="'+((yp+yt)/2+3)+'" font-size="10">H '+metrosMureta(zTopo-p.floor)+'</text>';}
  g+='<path d="M'+x0+' '+yp+'H'+x1+'" stroke="#3a4d58" stroke-width="2"/>';
  if(h&&zAgua!=null){
    const x=x0-10,ya=y(zAgua);
    g+='<g data-cota-folga><path d="M'+x+' '+yt+'V'+ya+'M'+(x-3)+' '+yt+'h6M'+(x-3)+' '+ya+'h6" stroke="#007895" fill="none"/><text x="'+(x-5)+'" y="'+((yt+ya)/2+3)+'" text-anchor="end" font-size="9.5">Vão '+metrosMureta(zTopo-zAgua)+'</text></g>';
  }
  if(zAgua!=null){const xa=x0+12,ya=y(zAgua),cor=corDoNivel;
    g+='<g data-cota-lamina><path d="M'+(xa-3)+' '+ya+'h6M'+xa+' '+ya+'V'+yp+'M'+(xa-3)+' '+yp+'h6" fill="none" stroke="'+cor+'"/><text x="'+(xa+5)+'" y="'+((ya+yp)/2+4)+'" font-size="9.5" fill="'+cor+'">y '+metrosMureta(m.lamina)+'</text></g>';}
  g+='<circle data-mdt-eixo cx="'+meio+'" cy="'+y(zTerreno)+'" r="2.8" fill="#171717" stroke="white" stroke-width=".7"><title>Terreno do MDT no eixo</title></circle>'+
    cotaH(x0,x1,yBase+96,yp+3,yp+3,'B '+medidaPositiva(r.width)+' m');
  valores.forEach(([nome,z],i)=>{const y=yBase+17+i*17;g+='<text x="445" y="'+y+'">'+nome+'</text><text x="725" y="'+y+'" text-anchor="end" font-weight="600">'+metrosMureta(z)+'</text>';});
  if(zAgua==null)g+='<text x="445" y="'+(yBase+92)+'" font-size="10">'+(seg.tipo==='porous'?'Sem lâmina superficial':'Nível de água pendente nesta seção')+'</text>';
  return g+'</g>';
}

let stairHoleCache=null;
function projectStairHoles(r,layer){
 const geology=root.GeoMineGeology,visibility=geology?.campaignVisibility?.();
 const crs=layer.crs||S.workCRS;
 if(stairHoleCache?.rows===r.rows&&stairHoleCache.crs===crs&&stairHoleCache.work===S.workCRS&&
    stairHoleCache.width===r.width&&stairHoleCache.visibility===visibility)return stairHoleCache.holes;
 const holes=geology?.projectVisibleBoreholes?.({linha:E.profileAxis(r),crs,corridor:r.width,terreno:r.rows.map(p=>[p.s,p.z])})||[];
 stairHoleCache={rows:r.rows,work:S.workCRS,crs,width:r.width,visibility,holes};
 return holes;
}
function perfilSVG(r,index=null,editar=index!==null,secao='meio',agua=niveisParaPerfil(r),detalhe=secaoExibida(r,agua,index,secao)){
 const W=760,l=61,t=25,w=676,h=222;
 const parede=agua.altura;
 const hachura='fill="#808080" fill-opacity="0.30" stroke="#5c5c5c" stroke-width="1" stroke-linejoin="round"',
   tracoTerreno='fill="none" stroke="#000000" stroke-width="0.8" stroke-dasharray="2 3" stroke-linecap="round"';
 const forma=formaTopo(r),primeiro=r.steps[0];
 const topo=parede?E.cotaTopo(primeiro.top,primeiro.floor,0,parede,forma):r.z0;
 const maiorAgua=agua.linhaAgua.reduce((z,p)=>Math.max(z,p.z),-Infinity);
 const min=Math.min(r.z1,...r.rows.map(p=>p.z)),max=Math.max(r.z0,topo,maiorAgua,...r.rows.map(p=>p.z)),span=Math.max(.1,max-min);
 const sobPiso=modoCotagem(r.profileDesign?.dimensions)==='sobPiso';
 const X=s=>l+w*s/r.length,Y=z=>t+h*(max-z)/span;
 const cotas=sobPiso?cotasSobOsPisos(r,index,X,Y,agua,detalhe):cotarPerfil(r,index,X);
 const baseEixo=sobPiso?Math.max(t+h,cotas.fundo+6):t+h;
 const rodape=baseEixo+35;
 const avanco=sobPiso?{svg:'',legendaY:rodape+16}:cotaAvancoEmFaixa(r,agua,X,detalhe,cotas.legendaY);
 const ly=avanco.legendaY;
 let g='<text x="8" y="14">Cota (m)</text>';
 for(let j=0;j<=5;j++){
   const x=l+w*j/5,y=t+h*j/5;
   g+='<path d="M'+x+' '+t+'v'+h+'M'+l+' '+y+'h'+w+'" stroke="#d9e1e6"/>'+
      '<text x="'+x+'" y="'+(baseEixo+18)+'" text-anchor="middle">'+formatarMedida(r.length*j/5)+'</text>'+
      '<text x="'+(l-6)+'" y="'+(y+4)+'" text-anchor="end">'+formatarMedida(max-span*j/5)+'</text>';
 }
 const terrain=r.rows.map((p,i)=>(i?'L':'M')+X(p.s).toFixed(2)+' '+Y(p.z).toFixed(2)).join('');
 const aguaDesenhada=aguaNoPerfil(r,agua,X,Y);
 g+=apresentarMureta(r,X,Y,agua)+aguaDesenhada.area;
 g+='<path data-terreno d="'+terrain+'" '+tracoTerreno+'><title>Terreno natural · MDT no eixo</title></path>'+tracadoDosDegraus(r,X,Y)+aguaDesenhada.nivel;
 const owner=camadaDoPerfil();
 if(editar&&owner?._hydraulicStairs){
   const traces=projectStairHoles(r,owner);
   const clipped=traces.map(hole=>{
     const d=hole.trace.map((p,i)=>(!i||p.breakBefore?'M':'L')+(X(p.x)-l).toFixed(2)+' '+(Y(p.z)-t).toFixed(2)).join(' ');
     const first=hole.trace[0],x=X(first.x)-l,y=Y(first.z)-t;
     return '<g><title>'+html(hole.label)+'</title><path fill="none" stroke="'+html(hole.color)+'" stroke-width="1.6" d="'+d+'"/>'+
       (first.md===0?'<circle cx="'+x+'" cy="'+y+'" r="2.4" fill="'+html(hole.color)+'"/>':'')+'</g>';
   }).join('');
   g+='<svg data-profile-holes x="'+l+'" y="'+t+'" width="'+w+'" height="'+h+'" overflow="hidden" pointer-events="none">'+clipped+'</svg>';
 }
 g+=cotaVerticalMureta(r,agua,detalhe,X,Y,t);
 if(editar){
   g+='<rect data-perfil-area x="'+l+'" y="'+t+'" width="'+w+'" height="'+h+'" fill="transparent"/>';
   for(const p of r.steps.slice(0,-1))g+='<circle data-divisa="'+p.index+'" cx="'+X(p.end)+'" cy="'+Y(p.floor)+'" r="2.4" fill="#126e9e"/>';
   const p=r.steps[index-1];
   if(p){
     g+='<path data-piso-ativo d="M'+X(p.start)+' '+(Y(p.floor)+4)+'H'+X(p.end)+'" stroke="#263f52" stroke-dasharray="3 2" stroke-width="1.3"/>';
     if(r.count>1){
       const q=p.index===r.count?r.steps[index-2]:p;
       g+='<circle data-alca="'+p.index+'" cx="'+X(q.end)+'" cy="'+Y(q.floor)+'" r="6" fill="#fff" stroke="#b64c12" stroke-width="2.5"/>';
     }
   }
 }
 g+=desenharAlertas(r,agua,X,Y,editar);
 g+='<text x="'+l+'" y="'+rodape+'" font-size="10">D · cota do piso | h · altura do espelho | P · comprimento do piso</text>'+
    '<text x="'+(l+w)+'" y="'+rodape+'" text-anchor="end">Distância ao longo do eixo (m)</text>'+cotas.svg+avanco.svg+
    '<path d="M'+l+' '+ly+'h24" '+tracoTerreno+'/><text x="'+(l+30)+'" y="'+(ly+4)+'">Terreno · MDT</text>'+
    '<path d="M181 '+ly+'h18" stroke="'+corDosDegraus+'" stroke-width="2.8"/><text x="205" y="'+(ly+4)+'">Pisos e espelhos</text>'+
    '<text x="'+(l+w)+'" y="'+(ly+4)+'" text-anchor="end">Largura transversal '+medidaPositiva(r.width)+' m</text>';
 let yLegenda=ly+18;
 if(parede){
   g+='<rect x="'+l+'" y="'+(yLegenda-6)+'" width="24" height="9" '+hachura+'/><text x="'+(l+30)+'" y="'+(yLegenda+3)+'">Mureta · coroamento '+(forma==='stepped'?'em patamares':'inclinado')+' · H '+referenciaDaParede(r)+' '+metrosMureta(parede)+(r.wallHeight==null?(agua.automatica?(agua.parcial?' (anteprojeto parcial)':agua.usouRand||agua.usouCritica||agua.borda==null?' (sugestão preliminar)':' (sugerida)'):' (referência geométrica)'):' (informada)')+'</text>';
   yLegenda+=16;
 }
 const tipos=new Set(agua.trechos.map(p=>p.tipo));
 if(aguaDesenhada.nivel){
   g+='<g data-legenda-agua><rect x="'+l+'" y="'+(yLegenda-3)+'" width="24" height="9" '+tintaDaLamina+'/>'+
      '<path d="M'+l+' '+(yLegenda-3)+'h24" '+tracoDoNivel+'/><text x="'+(l+30)+'" y="'+(yLegenda+3)+'">'+agua.nomeLinhaAgua+'</text></g>';
   yLegenda+=16;
 }
 const notaDados=tipos.has('below')?'Confira as cotas de água informadas abaixo do piso.':
   tipos.has('porous')?'Gabião permeável · altura ilustrativa para a vazão total de entrada.':
   tipos.has('missing')&&agua.linhaAgua.length?'Há trechos sem nível informado. A lâmina é ilustrativa nesses trechos.':'';
 if(notaDados){g+='<text x="'+l+'" y="'+(yLegenda+3)+'">'+notaDados+'</text>';yLegenda+=15;}
 if(agua.parcial){
   g+='<text data-na-pendente x="'+l+'" y="'+(yLegenda+3)+'">'+avisoNivelParcial(agua,true)+'</text>';yLegenda+=15;
 }else if(agua.trechos.some(t=>t.tipo==='critical'&&!t.referencia.length)||tipos.has('desatualizado')){
   const aviso=tipos.has('desatualizado')?'Nível d’água pendente para a vazão ou a largura atual.':'Verificação hidráulica pendente nos trechos com apenas profundidade crítica.';
   g+='<text data-na-pendente x="'+l+'" y="'+(yLegenda+3)+'">'+aviso+'</text>';yLegenda+=15;
 }
 const temJuncao=parede&&agua.juncoes.some(j=>coresJuncao[j.situacao]);
 if(temJuncao||agua.trechos.some(t=>t.alertas.length)){
   g+='<text data-legenda-juncoes x="'+l+'" y="'+(yLegenda+3)+'"><tspan fill="#b52537">Vermelho · extravasamento</tspan><tspan dx="18" fill="#835a17">Âmbar · conferir contenção na junção</tspan></text>';yLegenda+=15;
 }
 g+=detalhe.j?secaoDaJuncao(r,detalhe,agua,yLegenda+7):secaoInterna(r,agua,yLegenda+7,detalhe);
 return svgFrame('Perfil longitudinal · mureta, nível d’água, terreno e degraus',W,yLegenda+114,g);
}

function camadaDoPerfil(){return layer(perfilUI.layerId);}
function estaBloqueada(L){return L.locked||(typeof canEditLayer==='function'&&!canEditLayer(L,false));}
function sincronizarPerfil(L){
 if(S._view!=='escada'||!$('EditStep'))return;
 const atual=camadaDoPerfil();
 if(!atual&&perfilUI.layerId==null)return;
 const mudou=(L?._hydraulicStairs&&L!==atual)||(!atual&&perfilUI.layerId!=null);
 if(!mudou){
   if(atual&&(perfilUI.locked!==estaBloqueada(atual)||stairHoleCache?.visibility!==root.GeoMineGeology?.campaignVisibility?.()))atualizarPerfil(false);
   return;
 }
 if(perfilUI.aguardando)return;
 perfilUI.aguardando=true;
 queueMicrotask(()=>{
   perfilUI.aguardando=false;if(S._view!=='escada')return;
   const atual=camadaDoPerfil(),selecionada=activeLayer();
   if(atual&&selecionada?._hydraulicStairs&&selecionada!==atual){
     void navegarPerfil(()=>{if(activeLayer()===selecionada)abrirPerfil(selecionada);});
   }else mostrarVistaPerfil(true);
 });
}
function abrirPerfil(L){
 if(L?._hydraulicStairs){
   const c=configPerfis(),mudou=c.ultima!==L.id||!c.abertas.includes(L.id);
   lembrarAba(L);
   if(mudou)root.GeoMineSessionAutosave?.markDirty('abrir perfil da escada');
   S.activeId=L.id;S.selRaster=null;if(S.selFeat?.layer!==L)S.selFeat=null;}
 if(RIB.sec?.id==='secHydraulicStairs')ribbonClose();
 switchView('escada');
}
function cancelarArraste(){
 if(perfilUI.frame)cancelAnimationFrame(perfilUI.frame);
 perfilUI.frame=0;perfilUI.drag=null;
}
function mostrarVistaPerfil(ativa){
 const el=$('Workspace');el.hidden=!ativa;
 document.body.classList.toggle('gm-stairs-view',ativa);
 if(!ativa){if(perfilUI.drag){cancelarArraste();propRefresh();}sincronizarAbas();return;}
 iniciarAbaPerfil();ensure();
 if(RIB.sec?.id==='secHydraulicStairs')ribbonClose();
 const escadas=S.layers.filter(L=>L._hydraulicStairs);
 const c=configPerfis(),abertas=c.abertas.map(layer).filter(L=>L&&escadas.includes(L));
 const L=[activeLayer(),layer(c.ultima),camadaDoPerfil(),abertas[0]].find(L=>abertas.includes(L));
 if(perfilUI.layerId!==L?.id){cancelarArraste();perfilUI.index=0;$('EditSpace').style.height='0px';}
 if(perfilUI.layerId!==(L?.id??null))perfilUI.secao='meio';
 perfilUI.layerId=L?.id??null;
 if(L)lembrarAba(L);sincronizarAbas();
 $('EditEmpty').hidden=!!L;$('EditBody').hidden=!L;$('EditActions').hidden=!L;
 if(!L){
   $('EditEmpty').textContent=escadas.length?'Escolha um perfil para reabrir ou crie outra escada.':'Para criar a primeira escada, escolha o eixo, o MDT e a vazão em + Nova escada.';
   ajustarAlturaPerfil();
   return;
 }
 S.activeId=L.id;S.selRaster=null;
 if(S.selFeat?.layer===L)perfilUI.index=L.features[S.selFeat.idx]?.props?.DEGRAU||0;
 $('EditSource').textContent='Terreno · '+(L._hydraulicStairs.source?.rasterName||'MDT');
 mostrarAbaNaBarra(L.id);
 state.target=L.id;state.saved=L._hydraulicStairs;
 $('EditMessage').textContent='';opcoesPisos(L._hydraulicStairs.result);
 atualizarPerfil();ajustarAlturaPerfil();
}
function indiceDoArraste(r){
 const d=perfilUI.drag;
 if(!d)return perfilUI.index;
 const anterior=d.receita.result.steps[d.index-1],ordem=anterior.ordem??anterior.index;
 return r.steps.find(p=>(p.ordem??p.index)===ordem)?.index||0;
}
function atualizarReposicao(r){
 const base=r.malhaPisos,ids=Object.keys(base?.repor||{}),box=$('RestoreBox');
 box.hidden=!ids.length;
 if(!ids.length)return;
 const select=$('RestoreStep'),opcoes=ids.map(i=>[i,'Estaca '+formatarMedida(base.estacas[i])+' m']);
 options(select,opcoes,ids.includes(select.value)?select.value:ids[0]);
 $('RestoreButton').disabled=perfilUI.locked;
}
function reposicaoSelecionada(){
 const L=camadaDoPerfil();if(!L||estaBloqueada(L))return;
 try{
   const receita=L._hydraulicStairs,ordem=Number($('RestoreStep').value);
   const r=E.reporPiso(receita.result,ordem);guardarPiso(L,receita,r,ordem);
   $('EditMessage').textContent='Piso reposto. Numeração e regime recalculados.';
   atualizarPerfil();
 }catch(e){$('EditMessage').textContent=e.message;}
}
function chaveDoDegrau(f,r){
 const i=f.props?.DEGRAU;
 return (f.props?.TIPO||'')+'|'+(r?.steps?.[i-1]?.ordem??i??'');
}
function geometriasDaReceita(L,recipe,geometrias){
 const anteriores=new Map(Object.entries(L?._hydraulicStairs?.atributosSuprimidos||{}));
 for(const f of L?.features||[])if(f.props?.TIPO)anteriores.set(chaveDoDegrau(f,L._hydraulicStairs.result),f.props);
 const suprimidos={};
 for(const i of Object.keys(recipe.result.malhaPisos?.repor||{})){
   for(const tipo of ['Crista do degrau','Pé do degrau']){
     const key=tipo+'|'+i;if(anteriores.has(key))suprimidos[key]=anteriores.get(key);
   }
 }
 recipe.atributosSuprimidos=suprimidos;
 const crs=L?.crs||recipe.crs,hydro=recipe.hydro||{};
 return clone(geometrias).map(f=>({...f,geom:crs===recipe.crs?f.geom:f.geom.map(p=>proj4(recipe.crs,crs,p)),
   props:{...anteriores.get(chaveDoDegrau(f,recipe.result)),...f.props,BACIA:recipe.basin?.name??'',AREA_HA:recipe.basin?recipe.basin.areaM2/10000:null,C:hydro.C??null,I_MM_H:hydro.i??null}}));
}
function atualizarPisosAntigos(L){
 const receita=L._hydraulicStairs,r=receita?.result;
 if(!r?.steps?.some(p=>p.tread>=0&&p.tread<.005))return;
 try{
   let novo=E.aplicarEstacas(r,{});
   if(r.Q>0)novo=E.dimensionar(novo,r.Q,r.dimensionamento?.modo||'fixed');
   const atual={...receita,settings:{...receita.settings,width:novo.width},result:novo};
   const features=geometriasDaReceita(L,atual,E.drawing(novo));
   L.features=features;L._hydraulicStairs=atual;
 }catch(e){console.warn('Escada: não foi possível atualizar os pisos do projeto.',e);}
}
function avisoAltura(r){
 const altos=r.steps.filter(p=>p.height>r.maxHeight+1e-7);
 if(!altos.length)return '';
 return '<div class="stairs-alert"><b>Espelho aumentado pela junção dos pisos</b><div>'+listaDegraus(altos.map(p=>p.index))+' · até '+medidaPositiva(Math.max(...altos.map(p=>p.height)))+' m. Confira o regime do degrau resultante.</div></div>';
}
function descricaoAltura(r){
 const alturas=r.steps.map(p=>p.height),min=Math.min(...alturas),max=Math.max(...alturas);
 const baixa=medidaPositiva(min),alta=medidaPositiva(max);return (baixa===alta?baixa:baixa+' a '+alta)+' m';
}
function preservarLeitura(painel,espaco,alterar){
 if(!painel||!espaco||painel.hidden||(!painel.scrollTop&&!espaco.offsetHeight))return alterar();
 const antes=painel.scrollTop,ativo=document.activeElement;
 const referencia=painel.contains(ativo)&&ativo.matches('button,input,select')?ativo:null;
 const y=referencia?.getBoundingClientRect().top;
 const resultado=alterar();
 // O navegador limita scrollTop quando o conteúdo encolhe. Reserve só os pixels
 // necessários para conservar a leitura atual, inclusive no WebKit sem scroll anchoring.
 espaco.style.height='0px';
 const atual=painel.scrollTop;
 const destino=referencia?.isConnected?atual+referencia.getBoundingClientRect().top-y:antes;
 const falta=Math.ceil(destino-(painel.scrollHeight-painel.clientHeight));
 if(falta>0)espaco.style.height=falta+'px';
 painel.scrollTop=Math.max(0,destino);
 return resultado;
}
function manterPainel(alterar){
 const espaco=$('PanelSpace');
 return preservarLeitura(espaco?.closest('#ribbonPop'),espaco,alterar);
}

function opcoesPisos(r){
 if(!perfilUI.drag&&perfilUI.index>r.count)perfilUI.index=0;
 options($('EditStep'),[[0,'Escada inteira'],...r.steps.map(p=>[p.index,'Degrau '+p.index+(p.hydraulic?' · '+nomesRegime[p.hydraulic.regime]:'')])],perfilUI.index);
}
function atualizarPerfil(redesenharProps=true){return preservarLeitura($('Workspace'),$('EditSpace'),()=>renderPerfil(redesenharProps));}
function renderPerfil(redesenharProps){
 const L=camadaDoPerfil(),r=perfilUI.drag?.proposta||L?._hydraulicStairs?.result;
 if(!r||S._view!=='escada')return;
 $('Precision').value=String(configPerfis().decimais);
 const niveis=niveisParaPerfil(r),index=indiceDoArraste(r),p=r.steps[index-1],escolha=p||degrauDoGrafico(perfilDoDiagrama(r)),v=escolha?.hydraulic;
 $('EditSection').value=perfilUI.secao;$('EditSection').disabled=r.count<2;
 const detalhe=secaoExibida(r,niveis,index,perfilUI.secao);
 $('EditPlot').innerHTML=perfilSVG(r,index,true,perfilUI.secao,niveis,detalhe);
 $('EditWallResult').textContent='Mureta · '+tituloMureta(r,niveis,detalhe);
 if($('EditStep').options.length!==r.count+1)opcoesPisos(r);
 $('EditStep').value=String(index);
 if(!pisoPendente||pisoPendente.receita!==L._hydraulicStairs||pisoPendente.index!==perfilUI.index)exibirCampoPiso(p);
 perfilUI.locked=estaBloqueada(L);atualizarReposicao(r);
 const inativo=!p||r.count<2||perfilUI.locked;$('EditTread').disabled=inativo;$('EditApply').disabled=inativo;
 $('EditSummary').textContent=nomeMaterial(r)+' · '+r.count+' degraus · largura '+medidaPositiva(r.width)+' m · altura '+descricaoAltura(r)+' · queda '+medidaPositiva(r.drop)+' m';
 $('EditFlow').textContent='Q '+flow(r.Q)+(v?' · '+(escolha.project?'Perfil médio':'Degrau '+escolha.index)+' · '+label[v.regime]+' · '+fmt(v.angle)+'° · q '+fmt(v.q)+' m²/s · profundidade crítica '+medidaPositiva(v.yc)+' m':'');
 const alerta=avisoFora(r,escolha);if($('EditRange').innerHTML!==alerta)$('EditRange').innerHTML=alerta;
 $('EditWarnings').innerHTML=[...resumoMureta(r,niveis),...notasAgua(r,niveis)].map(t=>'<div>'+html(t)+'</div>').join('')+diagnosticoEscada(r)+avisosRegime(r,escolha,false);
 $('EditEarth').textContent='Corte máximo '+medidaPositiva(r.maxCut)+' m'+(Number.isFinite(r.maxFill)?' · apoio máximo acima do MDT '+medidaPositiva(r.maxFill)+' m':'');
 const anterior=S.undo.at(-1);$('EditUndo').disabled=!(anterior?.t==='hydraulicstairs'&&!anterior.created&&anterior.L===L)||estaBloqueada(L);
 $('EditTip').textContent=estaBloqueada(L)?'Camada bloqueada. Desbloqueie-a para ajustar os pisos.':r.count===1?'O único piso ocupa todo o eixo.':'Arraste a divisa em passos de 5 cm ou digite o comprimento exato do piso. Um piso com comprimento zero pode ser reposto.';
 if(redesenharProps){
   const card=perfilUI.drag&&document.querySelector('#propDockContent [data-escada-regime]');
   if(card&&card.dataset.escadaRegime===String(L.id))card.outerHTML=propertiesHTML(L);
   else propRefresh();
 }
}
function selecionarPiso(index){if(pisoPendente)concluirPiso();S.selFeat=null;perfilUI.index=index;$('EditMessage').textContent='';atualizarPerfil();}
function guardarPiso(L,receita,r,ordemSelecionada=null){
 if(!S.layers.includes(L)||L._hydraulicStairs!==receita||S._view!=='escada'||L!==camadaDoPerfil())throw Error('A escada mudou durante a edição. Selecione o degrau novamente.');
 const nova={...receita,settings:{...receita.settings,width:r.width},result:r};
 const geometrias=E.drawing(r);
 const p=receita.result.steps[perfilUI.index-1],ordem=ordemSelecionada??p?.ordem??p?.index;
 gravarEscada(L,nova,geometrias);
 perfilUI.index=r.steps.find(p=>(p.ordem??p.index)===ordem)?.index||0;opcoesPisos(r);
 if($('Report')?.classList.contains('on'))details(L._hydraulicStairs);
 if(RIB.sec?.id==='secHydraulicStairs')render(L._hydraulicStairs);
 $('EditMessage').textContent='Piso atualizado. Geometria e regime recalculados.';
 return L;
}
let pisoPendente=null,relogioPiso=0;
function agendarPiso(){
 clearTimeout(relogioPiso);
 const L=camadaDoPerfil();
 if(!L||!perfilUI.index)return;
 pisoPendente={L,receita:L._hydraulicStairs,index:perfilUI.index,valor:$('EditTread').value};
 relogioPiso=setTimeout(concluirPiso,350);
}
function concluirPiso(){
 clearTimeout(relogioPiso);
 const p=pisoPendente;pisoPendente=null;
 if(p&&(p.L!==camadaDoPerfil()||p.receita!==p.L._hydraulicStairs||p.index!==perfilUI.index||S._view!=='escada'))return false;
 if(!p&&$('EditTread').value===$('EditTread').dataset.exibido)return true;
 return aplicarComprimento(p?.valor);
}

function aplicarComprimento(valor=$('EditTread').value){
 const L=camadaDoPerfil();if(!L||!perfilUI.index)return;
 try{
   const receita=L._hydraulicStairs,p=receita.result.steps[perfilUI.index-1],v=num(valor);
   if(!Number.isFinite(v)||v<0){$('EditMessage').textContent='Informe um comprimento de piso maior ou igual a zero.';return false;}
   if(Math.abs(v-p.tread)<.000005)return true;
   guardarPiso(L,receita,E.esticarPiso(receita.result,perfilUI.index,v));
 }catch(e){$('EditMessage').textContent=e.message;return false;}
 atualizarPerfil();return true;
}
// Coordenadas da própria grade SVG, inclusive quando a página é redimensionada ou ampliada no iPad.
function pontoNoPerfil(e){
 const svg=$('EditPlot').querySelector('svg'),area=svg?.querySelector('[data-perfil-area]'),m=svg?.getScreenCTM();
 if(!area||!m)return null;
 const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;
 const p=pt.matrixTransform(m.inverse()),box=area.getBBox();
 return {x:p.x,y:p.y,box,normal:(p.x-box.x)/box.width,tol:17/Math.hypot(m.a,m.b)};
}
function iniciarArraste(e){
 if(e.button!==0||perfilUI.drag)return;
 const marca=e.target.closest('[data-juncao]');if(marca){e.preventDefault();perfilUI.fimAvanco=marca.dataset.fimAvanco==='1';perfilUI.secao='juncao';selecionarPiso(Number(marca.dataset.juncao));return;}
 const L=camadaDoPerfil(),r=L?._hydraulicStairs?.result,c=pontoNoPerfil(e);
 if(!r||!c||c.normal<0||c.normal>1||c.y<c.box.y-c.tol||c.y>c.box.y+c.box.height+c.tol)return;
 const plot=$('EditPlot'),sel=plot.querySelector('[data-alca]');let index=0,best=c.tol;
 const distancia=n=>Math.hypot(c.x-n.cx.baseVal.value,c.y-n.cy.baseVal.value);
 if(sel&&distancia(sel)<=c.tol)index=Number(sel.dataset.alca);
 else for(const n of plot.querySelectorAll('[data-divisa]')){const d=distancia(n);if(d<best){best=d;index=Number(n.dataset.divisa);}}
 e.preventDefault();
 if(!index){selecionarPiso((r.steps.find(p=>p.end>=c.normal*r.length)||r.steps.at(-1)).index);return;}
 selecionarPiso(index);
 if(r.count<2||estaBloqueada(L))return;
 const p=r.steps[index-1],ultimo=index===r.count,vizinho=r.steps[ultimo?index-2:index];
 perfilUI.drag={id:e.pointerId,L,receita:L._hydraulicStairs,index,startX:e.clientX,normal:c.normal,piso:p.tread,lim:p.tread+vizinho.tread,ultimo,proposta:null};
 try{plot.setPointerCapture(e.pointerId);}catch(_){}
}
function propostaNoPonto(e){
 const d=perfilUI.drag,c=pontoNoPerfil(e);if(!d||!c||d.id!==e.pointerId)return;
 if(Math.abs(e.clientX-d.startX)<1){d.proposta=null;return;}
 const r=d.receita.result,delta=(c.normal-d.normal)*r.length*(d.ultimo?-1:1);
 // O deslocamento parte da divisa original. O comprimento digitado e os
 // dois extremos possíveis (união de pisos) conservam suas medidas exatas.
 const alvo=d.piso+delta;
 const passos=Math.sign(delta)*Math.round(Math.abs(delta)/PASSO_EDICAO_M);
 const medida=alvo<=0?0:alvo>=d.lim?d.lim:Math.max(0,Math.min(d.lim,d.piso+passos*PASSO_EDICAO_M));
 if(Math.abs(medida-d.piso)<1e-9){d.proposta=null;return;}
 try{d.proposta=E.esticarPiso(r,d.index,medida);$('EditMessage').textContent='';}
 catch(err){d.proposta=null;$('EditMessage').textContent=err.message;}
}
function moverArraste(e){
 const d=perfilUI.drag;if(!d||d.id!==e.pointerId)return;
 e.preventDefault();d.evento=e;
 if(perfilUI.frame)return;
 perfilUI.frame=requestAnimationFrame(()=>{perfilUI.frame=0;if(perfilUI.drag!==d)return;propostaNoPonto(d.evento);atualizarPerfil();});
}
function fecharArraste(e,cancelado){
 const d=perfilUI.drag;if(!d||e.pointerId!==d.id)return;
 if(!cancelado)propostaNoPonto(e);
 cancelarArraste();
 try{if(!cancelado&&d.proposta)guardarPiso(d.L,d.receita,d.proposta);}
 catch(err){$('EditMessage').textContent=err.message;}
 atualizarPerfil();
}
function ajustarAlturaPerfil(){
 const el=$('Workspace');if(!el||el.hidden)return;
 const rect=document.getElementById('main').getBoundingClientRect();
 let bottom=0;
 for(const e of [document.getElementById('cmdBox'),document.querySelector('.readout')]){
   const b=e?.getBoundingClientRect();
   if(b?.height&&b.right>rect.left&&b.left<rect.right&&b.bottom>rect.top&&b.top<rect.bottom)bottom=Math.max(bottom,rect.bottom-b.top+1);
 }
 el.style.bottom=Math.ceil(bottom)+'px';
}
function iniciarAbaPerfil(){
 if($('EditPlot'))return;
 const ws=$('Workspace');
 ws.innerHTML='<nav id="stairsProfileBar" aria-label="Perfis das escadas"><div id="stairsTabs"></div><button class="tbtn" id="stairsNewTab" type="button">+ Nova escada</button><select id="stairsEditLayer" data-explicit-source="true" aria-label="Reabrir escada" style="width:auto;max-width:14em" hidden></select></nav>'+
   '<header id="stairsProfileHeader"><b id="stairsEditName">Perfil da escada</b><div id="stairsEditActions" hidden><button class="tbtn" id="stairsEditData" type="button">Dados do projeto</button><button class="tbtn" id="stairsEditReport" type="button">Memória de cálculo</button>'+controlesFiguras()+'</div></header>'+
   '<p id="stairsEditEmpty" class="hint" hidden></p>'+
   '<div id="stairsEditBody" hidden><div id="stairsEditSummary"></div><div class="hint" id="stairsEditSource"></div><div id="stairsEditWallResult"></div><div id="stairsEditPlot"></div>'+
   '<div class="stairs-edit-controls"><label>Trecho<select id="stairsEditStep"></select></label><label>Seção<select id="stairsEditSection"><option value="meio">Meio do piso</option><option value="juncao">Junção de entrada</option></select></label><label>Piso (m)<input id="stairsEditTread" type="text" inputmode="decimal" autocomplete="off"></label><button class="tbtn" id="stairsEditApply" type="button">Aplicar piso</button><button class="tbtn" id="stairsEditUndo" type="button">Desfazer ajuste</button><label id="stairsPrecisionBox">Medidas<select id="stairsPrecision"><option value="1">1 casa decimal</option><option value="2">2 casas decimais</option></select></label></div>'+
   '<div id="stairsRestoreBox" class="stairs-edit-controls" hidden><label>Piso suprimido<select id="stairsRestoreStep"></select></label><button type="button" class="tbtn" id="stairsRestoreButton">Repor piso</button></div><div id="stairsEditRange" aria-live="polite"></div><p id="stairsEditTip" class="hint"></p><p id="stairsEditFlow"></p><div id="stairsEditWarnings" aria-live="polite"></div><p id="stairsEditEarth"></p><output id="stairsEditMessage" role="status" aria-live="polite"></output><div id="stairsEditSpace" aria-hidden="true"></div></div>';
 $('Precision').onchange=mudarPrecisao;
 $('EditLayer').onchange=e=>{if(S._view!=='escada')return;const id=e.target.value;void navegarPerfil(()=>{const L=layer(id);if(L)abrirPerfil(L);});};
 $('RestoreButton').onclick=reposicaoSelecionada;
 $('EditStep').onchange=e=>{const i=Number(e.target.value);if(i<2)perfilUI.secao='meio';selecionarPiso(i);};
 $('EditSection').onchange=e=>{perfilUI.fimAvanco=null;perfilUI.secao=e.target.value;selecionarPiso(perfilUI.secao==='juncao'?Math.max(2,perfilUI.index):perfilUI.index);};
 $('EditPlot').addEventListener('keydown',e=>{const marca=e.target.closest('[data-juncao]');if(marca&&['Enter',' '].includes(e.key)){e.preventDefault();perfilUI.fimAvanco=marca.dataset.fimAvanco==='1';perfilUI.secao='juncao';selecionarPiso(Number(marca.dataset.juncao));}});
 $('EditApply').onclick=()=>concluirPiso();
 $('EditTread').addEventListener('input',agendarPiso);
 $('EditTread').addEventListener('change',()=>{if(pisoPendente)concluirPiso();});
 $('EditTread').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();concluirPiso();}};
 $('EditUndo').onclick=()=>{const a=S.undo.at(-1);if(a?.L===camadaDoPerfil()&&!a.created&&a.t==='hydraulicstairs')undo(a);};
 $('EditData').onclick=()=>{S.activeId=perfilUI.layerId;open();};
 $('EditReport').onclick=()=>details(camadaDoPerfil()?._hydraulicStairs);
 document.addEventListener('change',e=>{if(e.target.matches?.('[data-escada-formato]')){
   formatoFigura=e.target.value;for(const el of document.querySelectorAll('[data-escada-formato]'))el.value=formatoFigura;
 }});
 document.addEventListener('click',e=>{const b=e.target.closest?.('[data-escada-figura]');if(b)void baixarFigura(b);});
 $('EditPlot').addEventListener('pointerdown',iniciarArraste);
 $('EditPlot').addEventListener('pointermove',moverArraste);
 $('EditPlot').addEventListener('pointerup',e=>fecharArraste(e,false));
 for(const evento of ['pointercancel','lostpointercapture'])$('EditPlot').addEventListener(evento,e=>fecharArraste(e,true));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&perfilUI.drag){cancelarArraste();atualizarPerfil();}});
 document.addEventListener('click',e=>{if(e.target.closest?.('[data-escada-abrir]')){const L=activeLayer();void navegarPerfil(()=>{if(S.layers.includes(L))abrirPerfil(L);});}});
 const obs=new ResizeObserver(ajustarAlturaPerfil);
 for(const node of [document.getElementById('main'),document.getElementById('cmdBox'),document.querySelector('.readout')])if(node)obs.observe(node);
}

function depressionSummary(r){
 const ranges=r.apoios??r.depressions;
 if(!ranges?.length)return '';
 if(ranges.length===1){
  const p=ranges[0];
  return 'Entre '+formatarMedida(p.start)+' e '+formatarMedida(p.end)+' m do eixo, o piso passa até '+medidaPositiva(p.depth)+
    ' m acima do MDT em '+medidaPositiva(p.end-p.start)+' m de extensão.';
 }
 const depth=Math.max(...ranges.map(p=>p.depth)),length=Math.max(...ranges.map(p=>p.end-p.start));
 return ranges.length+' trechos com o piso acima do MDT. Desnível máximo de '+medidaPositiva(depth)+' m e extensão máxima de '+medidaPositiva(length)+' m.';
}
function render(v){return manterPainel(()=>renderDados(v));}
function renderDados(v){
 const r=v.result,p=degrauDoGrafico(r);
 mostrarLargura(r);mostrarEspelho(r);
     const n=niveisParaPerfil(r),sec=secaoExibida(r,n,0,'meio'),m=sec.m;
     $('LaminaResult').textContent=m.lamina==null?'Aguardando nível de projeto':metrosMureta(m.lamina)+(m.projetada?' · projeção sobre o piso':' sobre o piso');
     $('LaminaSource').textContent=(r.Q?'q = '+(r.Q/r.width).toLocaleString('pt-BR',{maximumSignificantDigits:3})+' m²/s · ':'')+'D'+sec.p.index+' · estaca '+formatarMedida(sec.s)+' m · '+m.fonte;
     const definida=r.wallHeight!=null||n.automatica,local=n.altura>0?m.topo-sec.p.floor:0;
     $('WallSuggestion').textContent=definida?metrosMureta(local)+' sobre o piso'+(r.wallHeight!=null?' · adotada':n.parcial?' · anteprojeto parcial':m.hipotese?' · anteprojeto':' · calculada'):'Aguardando nível de projeto';
     $('WallDatum').textContent=n.altura>0&&Math.abs(local-n.altura)>.005?'H sobre '+(formaTopo(r)==='inclined'?'a linha das cristas':'o patamar da mureta')+' · '+metrosMureta(n.altura):'';
      if(n.parcial)$('WallDatum').textContent=[$('WallDatum').textContent,avisoNivelParcial(n,true)].filter(Boolean).join(' · ');
 const treads=r.steps.map(p=>p.tread);
 $('Summary').innerHTML='<div>'+r.count+' degraus · espelho '+descricaoAltura(r)+' · pisos de '+medidaPositiva(Math.min(...treads))+' a '+medidaPositiva(Math.max(...treads))+' m</div>';
     if(v.hydro){
       $('Summary').insertAdjacentHTML('beforeend',avisosRegime(r,p));
       if(n.trechos.some(t=>['missing','below','desatualizado'].includes(t.tipo)))for(const nota of notasAgua(r,n)){
         const el=document.createElement('div');el.className='hint';el.textContent=nota;$('Summary').append(el);
       }
     }
     const note=depressionSummary(r);if(note){const el=document.createElement('p');el.className='hint';el.textContent=note;$('Summary').append(el);}
 $('Details').disabled=false;
}
function validReview(v){
 if(!v||!current(v.context,true)||JSON.stringify(values())!==v.form||v.basin&&(!S.layers.includes(v.basin.L)||!v.basin.L.features.includes(v.basin.f)||bStamp(v.basin)!==v.basinStamp))throw Error('Os dados mudaram. Analise novamente antes de gerar a escada.');
 if(v.hydro?.idf&&JSON.stringify(S.hidro?.idf||null)!==v.idfStamp)throw Error('A curva IDF mudou. Analise novamente.');
 if(v.hydro?.cRaster&&(!S.rasters.includes(v.hydro.cRaster)||rasterStamp(v.hydro.cRaster)!==v.hydro.cStamp))throw Error('A camada C mudou. Analise novamente.');
 if(!v.hydro?.Q)throw Error(v.hydroError||'Complete a vazão e analise novamente.');return true;
}
function snapshot(L){return {features:L.features,fields:L.fields,recipe:L._hydraulicStairs};}
function removeLayer(L){try{if(L.llayer)map.removeLayer(L.llayer);}catch(_){}S.layers=S.layers.filter(q=>q!==L);if(S.stack)S.stack=S.stack.filter(q=>q!=='L:'+L.id);}
function gravarEscada(L,recipe,geometrias,automatico=false){
 const previous=S.activeId;
 if(L&&!L._hydraulicStairs)throw Error('A camada de destino foi alterada. Reabra a escada.');
 if(L&&estaBloqueada(L))throw Error('Desbloqueie a camada da escada antes de atualizar.');
 const features=geometriasDaReceita(L,recipe,geometrias);
 const fields=[['TIPO','C',45],['DEGRAU','N',10],['ESTACA_M','N',18],['PISO_M','N',14],['ALTURA_M','N',12],['COTA','N',18],['REGIME','C',24],['Q_M3S','N',18],['BACIA','C',180],['AREA_HA','N',18],['C','N',12],['I_MM_H','N',14]].map(([name,type,length])=>({name,type,length,decimal:type==='N'?6:0}));
 const padrao=new Set(fields.map(f=>f.name));
 fields.push(...(L?.fields||[]).filter(f=>!padrao.has(f.name)));
 const before=L?snapshot(L):null,created=!L;
 try{
   if(!L){
     L=addLayer({name:nomeLivre($('Name').value.trim()),gtype:'line',crs:recipe.crs,features,fields,color:'#246c9a'});
     L.lbl.onMap=false;
   }else{L.features=features;L.fields=fields;}
   L._hydraulicStairs=clone(recipe);drawLayer(L);
 }catch(e){
   if(created&&L)removeLayer(L);
   else if(L&&before){L.features=before.features;L.fields=before.fields;L._hydraulicStairs=before.recipe;drawLayer(L);}
   throw e;
 }
 if(created)lembrarAba(L);
 undoPush({t:'hydraulicstairs',project:S.projectId,L,created,before,previous});
 if(!automatico){S.activeId=L.id;S.selFeat=null;S.selRaster=null;}
 else if(S.selFeat?.layer===L){
   const anterior=before.features[S.selFeat.idx],idx=anterior?.props?.TIPO?features.findIndex(f=>chaveDoDegrau(f,recipe.result)===chaveDoDegrau(anterior,before.recipe.result)):-1;
   S.selFeat=idx<0?null:{...S.selFeat,idx};
 }
 state.target=L.id;state.saved=L._hydraulicStairs;state.review=null;
 clearPreview();refreshUI();propRefresh();zApply();root.GeoMineSessionAutosave?.markDirty('escada hidráulica');
 return L;
}
function commit(v=state.review,automatico=false){
 try{
   validReview(v);
   const L=layer(state.target);if(state.target!=null&&!L)throw Error('A escada de destino foi removida. Reabra o comando.');
   const hydro=Object.fromEntries(Object.entries(v.hydro).filter(([k])=>!['cRaster','cStamp'].includes(k)));
   const recipe={version:2,kind:'hydraulic-stairs',createdAt:L?._hydraulicStairs?.createdAt||new Date().toISOString(),crs:v.context.crs,
     source:{layerId:v.context.L.id,featureIndex:v.context.L.features.indexOf(v.context.f),rasterId:v.context.R.id,rasterName:v.context.R.name},
     basin:v.basin?{key:v.basin.key,layerId:v.basin.L.id,name:v.basin.name,areaM2:v.basin.area,association:v.association}:null,
     form:values(),settings:v.settings,hydro,result:v.result,reference:v.result.source};
   const nota=$('Status').textContent;
   const out=gravarEscada(L,recipe,v.features,automatico);state.versaoAplicada=versaoFormulario;lembrarDadosDaParede();
   $('Commit').textContent='Abrir perfil da escada';botaoGerar();
   if(S._view==='escada'&&camadaDoPerfil()===out){opcoesPisos(out._hydraulicStairs.result);atualizarPerfil();}
   if($('Report').classList.contains('on'))details(out._hydraulicStairs);
   status((L?'Projeto atualizado.':'Escada gerada.')+(nota?' '+nota:''));
   if(!automatico)toast(L?'Projeto da escada atualizado.':'Projeto da escada gerado.');
   return out;
 }catch(e){if(automatico){state.review=null;clearPreview();propRefresh();}status(e.message,true);if(!automatico)toast(e.message);return null;}
}
let gerando=false;
async function gerarEComparar(){
 if(gerando)return;gerando=true;
 const versao=versaoFormulario,projeto=S.projectId,alvo=layer(state.target);
 const atual=()=>versao===versaoFormulario&&S.projectId===projeto&&RIB.sec?.id==='secHydraulicStairs'&&alvo===layer(state.target);
 try{
   let v;
   if(state.pedido){v=await executarPedido(state.pedido);if(!v||!atual())return;}
   if(alvo&&alvo._hydraulicStairs===state.saved&&state.versaoAplicada===versao){abrirPerfil(alvo);return;}
   v=v||state.review;
   if(!v?.hydro||!current(v.context,true))v=await analyze();
   if(v?.hydro&&atual()){const L=commit(v);if(L)abrirPerfil(L);}
 }finally{gerando=false;}
}

function undo(a){
 if(a.project!==S.projectId||S.undo.at(-1)!==a)return false;
 if(S.layers.includes(a.L)&&(a.L.locked||typeof canEditLayer==='function'&&!canEditLayer(a.L,false))){toast('Desbloqueie a escada para desfazer.');return false;}
 S.undo.pop();if(S.layers.includes(a.L)){if(a.created)removeLayer(a.L);else{a.L.features=a.before.features;a.L.fields=a.before.fields;a.L._hydraulicStairs=a.before.recipe;drawLayer(a.L);}}
 if(S.selFeat?.layer===a.L)S.selFeat=null;state.saved=layer(state.target)?._hydraulicStairs||null;if(!state.saved)state.target=null;S.activeId=layer(a.previous)?.id??S.layers[0]?.id??null;invalidate('Alteração da escada desfeita.');if(state.saved&&RIB.sec?.id==='secHydraulicStairs')restaurarFormulario(state.saved);refreshUI();zApply();root.GeoMineSessionAutosave?.markDirty('desfazer escada');if(S._view==='escada')mostrarVistaPerfil(true);return true;
}
function reportView(){const v=state.review;if(v)return v;const r=state.saved;return r?{result:r.result,hydro:r.hydro,basin:r.basin,settings:r.settings,association:r.basin?.association||''}:null;}
function reportHTML(v){
 const r=v.result,b=v.basin,h=v.hydro;
 const info='<p>'+(b?'<b>'+html(b.name)+'</b> · '+fmt((b.area??b.areaM2)/10000)+' ha<br>':'')+'Largura '+medidaPositiva(r.width)+' m · Queda '+medidaPositiva(r.drop)+' m · '+r.count+' degraus · altura '+descricaoAltura(r)+' · corte máximo '+medidaPositiva(r.maxCut)+' m</p>';
 const hInfo=h?'<p>Q = '+flow(h.Q)+(h.method==='rational'?' · Método Racional · C '+fmt(h.C)+' · i '+fmt(h.i)+' mm/h'+(h.tc?' · tc '+fmt(h.tc)+' min · T '+fmt(h.T)+' anos':''):' · '+(h.method==='manual'?'vazão informada':'atributo da bacia'))+'</p>':'';
 const table='<table><thead><tr><th>Degrau</th><th>De (m)</th><th>Até (m)</th><th>Piso (m)</th><th>Altura (m)</th><th>Cota (m)</th><th>h/l</th><th>yc/h</th><th>Regime</th>'+(ehGabiao(r)?'<th>Concreto de referência</th>':'')+'</tr></thead><tbody>'+r.steps.map(p=>'<tr><td>'+p.index+'</td><td>'+formatarMedida(p.start)+'</td><td>'+formatarMedida(p.end)+'</td><td>'+medidaPositiva(p.tread)+'</td><td>'+medidaPositiva(p.height)+'</td><td>'+formatarMedida(p.floor)+'</td><td>'+fmt(p.hydraulic?.x)+'</td><td>'+fmt(p.hydraulic?.y)+'</td><td>'+html(label[p.hydraulic?.regime]||'Sem vazão')+(p.hydraulic?.reason?' · '+html(motivosGabiao[p.hydraulic.reason]):'')+'</td>'+(ehGabiao(r)?'<td>'+html(label[p.hydraulic?.concreteReference]||'—')+'</td>':'')+'</tr>').join('')+'</tbody></table>';
 const note=depressionSummary(r);
 return info+hInfo+memoriaPerfil(r)+(r.Q&&ehGabiao(r)?faixaLocalGabiao(r,degrauDoGrafico(r)):'')+diagnosticoEscada(r)+avisosRegime(r)+(note?'<p>'+html(note)+'</p>':'')+(v.settings?'<p class="hint">Perfil amostrado a cada '+medidaPositiva(v.settings.interval)+' m · MDT nativo '+medidaPositiva(v.settings.nativeResolution)+' m/célula.</p>':'')+'<div class="stairs-chart">'+profileSVG(r)+(h?regimeSVG(r):'')+'</div>'+(ehGabiao(r)?metodoGabiao(r):'<b>Concreto liso</b>'+methodInfo())+table;
}
function methodInfo(){return '<p class="hint">A largura preliminar usa a proporção retangular b = 2yc na profundidade crítica, com q = Q/b e yc = (q²/g)⅓. Isso dá b = (8Q²/g)⅕. A sugestão respeita a largura mínima e arredonda para cima a cada 0,05 m. Ao visar quedas livres, as divisas são redistribuídas a partir do perfil do MDT, com entrada, saída e desnível fixos. A largura é conferida no degrau mais restritivo dentro da faixa do método.</p><p class="hint">A tendência é o regime mais frequente entre os degraus classificados, com um voto por degrau. Empates são indicados. O regime de cada degrau usa sua altura e seu piso. A escada recebe um regime único se todos concordarem, misto se houver faixas distintas e classificação parcial quando parte dos degraus estiver fora do método. O ponto médio e o último degrau também podem ser consultados. Os limites de yc/h são 0,89 − 0,40(h/l) e 1,20 − 0,325(h/l), para 3,4° &lt; θ &lt; 60°. Paredes, aeração e dissipação na saída exigem verificação própria. <a href="'+E.SOURCE+'" target="_blank" rel="noopener">Environment Agency, seção 3.7, p. 34 · critérios de Chanson</a></p>';}
function details(view){const v=view?.result?view:reportView();if(!v)return;state.relatorio=v;$('ReportBody').innerHTML=reportHTML(v);$('Report').classList.add('on');}
function download(){const v=state.relatorio||reportView();if(!v)return;const text='<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Escada hidráulica — perfil e regime</title><style>'+document.getElementById('stairsSignika').textContent+'body{font:14px "Signika Escada";max-width:1100px;margin:24px auto;padding:0 20px}svg{width:100%}table{border-collapse:collapse;width:100%;font-size:11px}th,td{padding:5px;border:1px solid #ccd;text-align:right}.hint{line-height:1.5}</style><h1>Escada hidráulica</h1>'+reportHTML(v)+'</html>',url=URL.createObjectURL(new Blob([text],{type:'text/html;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='Escada-hidraulica.html';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
function ensure(){
 if(document.getElementById('secHydraulicStairs'))return;
 const sec=document.createElement('div');sec.id='secHydraulicStairs';sec.className='sec collapsed';sec.style.display='none';
 sec.innerHTML=`<h3>Escada hidráulica</h3><div class="body">
 <section class="gm-work-card"><div class="gm-card-heading"><span class="gm-card-step">1</span><b>Linha e terreno</b><details class="gm-card-info"><summary aria-label="Ajuda sobre o traçado">ⓘ</summary><p>Trace a escada do exutório da bacia até a descarga. Use uma linha existente ou desenhe com mouse, toque ou caneta. O sentido automático começa na ponta mais alta. O perfil é lido no MDT original.</p></details></div>
 <div id="stairsNameBox"><label class="field" for="stairsName">Nome da escada</label><input type="text" id="stairsName" autocomplete="off"></div>
 <div class="row2"><button class="tbtn" id="stairsDraw" type="button">Desenhar linha</button><button class="tbtn" id="stairsUse" type="button">Usar selecionada</button></div>
 <label class="field" for="stairsLayer">Camada da linha</label><select id="stairsLayer"></select>
 <label class="field" for="stairsFeature">Linha</label><select id="stairsFeature"></select>
 <label class="field" for="stairsRaster">MDT do terreno</label><select id="stairsRaster"></select>
 <details class="stairs-opts"><summary>Sentido do eixo</summary><label class="field" for="stairsDirection">Sentido</label><select id="stairsDirection"><option value="auto">Automático — da cota maior para a menor</option><option value="forward">Do primeiro ao último vértice</option><option value="reverse">Do último ao primeiro vértice</option></select></details>
 </section>
 <section class="gm-work-card"><div class="gm-card-heading"><span class="gm-card-step">2</span><b>Vazão de projeto</b></div>
 <div id="stairsManualBox"><label class="field" for="stairsQ">Vazão (m³/s)</label><input id="stairsQ" type="text" inputmode="decimal" autocomplete="off" placeholder="Ex. 0,25"></div>
 <label class="field" for="stairsMaterial">Material dos degraus</label>
 <select id="stairsMaterial"><option value="concrete">Concreto liso</option><option value="gabion">Colchão de gabião</option></select>
 <div id="stairsGabion" hidden>
   <label class="field" for="stairsThickness">Espessura do colchão (m)</label><input id="stairsThickness" type="number" inputmode="decimal" min="0" step="any">
   <div class="grid2"><div><label class="field" for="stairsStoneMin">Pedra mínima (mm)</label><input id="stairsStoneMin" type="number" inputmode="decimal" min="0" step="any"></div><div><label class="field" for="stairsStoneMax">Pedra máxima (mm)</label><input id="stairsStoneMax" type="number" inputmode="decimal" min="0" step="any"></div></div>
   <div class="grid2"><div><label class="field" for="stairsTreadFace">Fundo (piso)</label><select id="stairsTreadFace"><option value="">Escolher…</option><option value="open">Permeável</option><option value="covered">Revestimento liso e impermeável</option><option value="other">Outro revestimento</option></select></div><div><label class="field" for="stairsRiserFace">Espelhos</label><select id="stairsRiserFace"><option value="">Escolher…</option><option value="open">Permeáveis</option><option value="covered">Revestimento liso e impermeável</option><option value="other">Outro revestimento</option></select></div></div>
   <div id="stairsEntryBox" hidden><label class="field" for="stairsEntryFace">Crista de entrada e primeiro piso</label><select id="stairsEntryFace"><option value="">Escolher…</option><option value="open">Primeiro piso permeável</option><option value="covered">Crista e primeiro piso revestidos</option></select></div>
   <label class="field" for="stairsSupport">Base sob o colchão</label><select id="stairsSupport"><option value="">Escolher…</option><option value="sealed">Impermeável</option><option value="open">Permeável</option></select>
   <label class="field" for="stairsFillMatch">Caracterização do enchimento</label><select id="stairsFillMatch" aria-describedby="stairsFillRef"><option value="">Comparabilidade a verificar</option><option value="comparable">Semelhança verificada com o ensaio</option></select>
   <div class="hint" id="stairsFillRef">Compare a granulometria e a permeabilidade na escala do projeto. O ensaio usou seixos peneirados em 14 mm, porosidade de 35–40% e condutividade de aproximadamente 0,1 m/s.</div>
 </div>
 <details class="stairs-opts"><summary>Fonte da vazão e bacia</summary>
 <label class="field" for="stairsBasin">Bacia atendida</label><select id="stairsBasin"></select><div class="hint" id="stairsBasinInfo"></div>
 <label class="field" for="stairsQMode">Vazão de projeto</label><select id="stairsQMode"><option value="auto">Automática — da bacia ou Método Racional</option><option value="saved">Reutilizar Q registrada na bacia</option><option value="rational">Calcular pelo Método Racional</option><option value="manual" selected>Informar Q</option></select>
 <div id="stairsSavedBox"><div class="hint" id="stairsSavedInfo"></div></div>
 
 <div id="stairsRationalBox">
 <label class="field" for="stairsCMode">Coeficiente de deflúvio</label><select id="stairsCMode"><option value="auto">C médio ponderado da bacia</option><option value="manual">C informado para toda a bacia</option></select><div class="hint" id="stairsCInfo"></div>
 <div id="stairsManualCBox" hidden><label class="field" for="stairsC">C global (0 a 1)</label><input id="stairsC" type="number" step="any" min="0" max="1" placeholder="C de toda a bacia"></div>
 <label class="field" for="stairsRainMode">Chuva de projeto</label><select id="stairsRainMode"><option value="idf">Curva IDF do projeto</option><option value="intensity">Intensidade informada</option></select>
 <div id="stairsIDFBox"><div class="grid2"><div><label class="field" for="stairsT">T (anos)</label><input id="stairsT" type="number" min="1" value="25" step="1"></div><div><label class="field" for="stairsTc">tc (min)</label><input id="stairsTc" type="number" min="0" step="any" placeholder="Da bacia"></div></div><div class="hint" id="stairsIDFInfo"></div></div>
 <div id="stairsIntensityBox" hidden><label class="field" for="stairsIntensity">i (mm/h)</label><input id="stairsIntensity" type="number" min="0" step="any" placeholder="Intensidade de projeto"></div>
 </div></details>
 <button class="tbtn gm-card-primary" id="stairsCommit" type="button">Gerar projeto da escada</button></section>
 <section class="gm-work-card"><div class="gm-card-heading"><span class="gm-card-step">3</span><b>Degraus, lâmina e mureta</b><details class="gm-card-info"><summary aria-label="Como a mureta é dimensionada">ⓘ</summary><p>Ao informar a altura, os espelhos seguem a medida adotada e o último completa o desnível. Ao informar a quantidade, o desnível é dividido igualmente. A vazão, a largura e a geometria de cada degrau determinam a referência da lâmina. A borda livre é medida na vertical, da água ao coroamento. A altura sugerida atende à seção mais exigente dos pisos e das junções.</p></details></div>
 <div class="stairs-flow-field"><label class="field" for="stairsWidth" id="stairsWidthLabel">Largura útil (m)</label>
 <div class="stairs-ajuste"><input id="stairsWidth" type="number" min="0.01" value="1.00" step="any" inputmode="decimal"><button type="button" class="tbtn" aria-controls="stairsWidth" data-stairs-step="-1" aria-label="Diminuir largura em 5 cm">−</button><button type="button" class="tbtn" aria-controls="stairsWidth" data-stairs-step="1" aria-label="Aumentar largura em 5 cm">+</button></div></div>
 <div class="stairs-flow-field"><label class="field" for="stairsRise">Altura do degrau (m)</label>
 <div class="stairs-ajuste"><input id="stairsRise" type="text" inputmode="decimal" aria-describedby="stairsRiseHint" placeholder="Ex. 0,50"><button type="button" class="tbtn" data-altura-passo="-1" aria-controls="stairsRise" aria-label="Diminuir altura do degrau · passo de 5 cm">−</button><button type="button" class="tbtn" data-altura-passo="1" aria-controls="stairsRise" aria-label="Aumentar altura do degrau · passo de 5 cm">+</button></div><small id="stairsRiseHint" aria-live="polite"></small></div>
 <div class="stairs-flow-reading"><b>Altura da lâmina de água</b><output id="stairsLaminaResult" aria-live="polite">Aguardando vazão e perfil.</output><small id="stairsLaminaSource"></small></div>
 <div class="stairs-flow-field"><label class="field" for="stairsFreeboard">Borda livre acima da água (m)</label>
 <div class="stairs-ajuste"><input id="stairsFreeboard" type="number" min="0" step="any" inputmode="decimal" value="${E.freeboardDefault.toFixed(2)}" placeholder="0,30"><button type="button" class="tbtn" data-mureta-passo="-1" aria-controls="stairsFreeboard" aria-label="Diminuir borda livre em 5 cm">−</button><button type="button" class="tbtn" data-mureta-passo="1" aria-controls="stairsFreeboard" aria-label="Aumentar borda livre em 5 cm">+</button></div></div>
 <div class="stairs-flow-reading"><b>Altura da mureta na seção</b><output id="stairsWallSuggestion" aria-live="polite">Aguardando a lâmina.</output><small id="stairsWallDatum"></small></div>
 <details class="stairs-opts"><summary>Geometria dos degraus</summary>
 <div class="stairs-flow-field"><label class="field" for="stairsCount">Número de degraus</label><div class="stairs-ajuste"><input id="stairsCount" type="number" min="1" max="1000" step="1" inputmode="numeric" placeholder="Usar a divisão do perfil"><button type="button" class="tbtn" data-numero-passo="-1" aria-controls="stairsCount" aria-label="Diminuir número de degraus">−</button><button type="button" class="tbtn" data-numero-passo="1" aria-controls="stairsCount" aria-label="Aumentar número de degraus">+</button></div></div>
 <label class="field" for="stairsSizing">Critério de largura</label><select id="stairsSizing"><option value="fixed">Usar largura informada</option><option value="suggest">Sugerir pela vazão</option><option value="nappe">Visar quedas livres (nappe)</option></select><button type="button" class="tbtn" id="stairsRearrange" hidden>Rearranjar pisos para quedas livres</button>
 </details>

 <details class="stairs-opts" id="stairsProfileOptions"><summary>Mureta, nível d’água e cotas</summary>
 <label class="field" for="stairsWallShape">Coroamento da mureta</label><select id="stairsWallShape"><option value="inclined">Inclinado entre as cristas</option><option value="stepped">Em patamares sobre os pisos</option></select>
 <div id="stairsWallLapBox"><label class="field" for="stairsWallLap">Avanço na junção L (m)</label><input type="number" id="stairsWallLap" min="0" step="any" inputmode="decimal" placeholder="Altura do espelho"><div class="hint">Em branco, o avanço acompanha o espelho. Zero alinha as duas juntas.</div></div>
 <div class="stairs-flow-field"><label class="field" for="stairsWallHeight">Altura total adotada (m)</label><div class="stairs-ajuste"><input id="stairsWallHeight" type="number" min="0" step="any" inputmode="decimal" placeholder="Usar sugestão" aria-describedby="stairsWallHint"><button type="button" class="tbtn" data-mureta-passo="-1" aria-controls="stairsWallHeight" aria-label="Diminuir altura da mureta em 5 cm">−</button><button type="button" class="tbtn" data-mureta-passo="1" aria-controls="stairsWallHeight" aria-label="Aumentar altura da mureta em 5 cm">+</button></div></div>
 <div class="hint" id="stairsWallHint"></div><button type="button" class="tbtn" id="stairsWallAuto">Usar altura sugerida</button>
 <label class="field" for="stairsWaterMode">Nível d’água no perfil</label><select id="stairsWaterMode"><option value="auto">Estimar pela vazão de projeto</option><option value="stations">Informar cotas por estaca</option><option value="depth">Adotar um tirante de projeto</option></select>
 <div id="stairsWaterAuto"><div class="hint">Estimativa de lâmina aerada em skimming sobre concreto, quando o método se aplica. Em queda livre de concreto, a referência para a mureta considera a queda e o ressalto. Informe cotas para representar um perfil hidráulico conhecido.</div><label class="field" for="stairsFlowFriction">Fator de atrito equivalente de Darcy (opcional)</label><input id="stairsFlowFriction" type="number" min="0" step="any" inputmode="decimal" placeholder="Valor de estudo hidráulico"></div>
 <div id="stairsDepthBox" hidden><label class="field" for="stairsWaterDepth">Tirante vertical acima da linha das cristas (m)</label><input id="stairsWaterDepth" type="number" min="0" step="any" inputmode="decimal"></div>
 <div id="stairsLevelsBox" hidden><label class="field" for="stairsWaterLevels">Estaca e cota da água (m)</label><textarea id="stairsWaterLevels" rows="4" spellcheck="false" placeholder="0,00; 849,40&#10;4,50; 848,80"></textarea><div class="hint">Cole duas colunas, uma estaca por linha, em ordem crescente a partir da entrada. A linha é interpolada entre as cotas informadas.</div><label class="field" for="stairsLevelsQ">Vazão associada às cotas (m³/s)</label><input id="stairsLevelsQ" type="number" min="0" step="any" inputmode="decimal" placeholder="Vazão na inclusão da série"><label class="field" for="stairsLevelsWidth">Largura associada às cotas (m)</label><input id="stairsLevelsWidth" type="number" min="0" step="any" inputmode="decimal" placeholder="Largura na inclusão da série"></div>
 <label class="field" for="stairsDimensionMode">Cotagem do perfil</label><select id="stairsDimensionMode"><option value="sobPiso">Logo abaixo de cada piso</option><option value="faixaInferior">Em faixa abaixo do gráfico</option></select>
 </details>
<details class="stairs-opts"><summary>Ajustes do perfil</summary><label class="field" for="stairsCut">Rebaixo da linha de apoio (m)</label><input id="stairsCut" type="number" min="0" value="0.00" step="0.01"><label class="field" for="stairsInterval">Intervalo de amostragem (m)</label><input id="stairsInterval" type="number" min="0.05" value="1.00" step="0.05"><p class="hint">Depressões abaixo da saída são aceitas quando atendem aos dois limites. Use zero para exigir que o terreno alcance a soleira em todo o trecho.</p>
 <div class="grid2"><div><label class="field" for="stairsDipDepth">Desnível máximo da depressão (m)</label><input id="stairsDipDepth" type="number" min="0" value="${E.depressionDefaults.depth}" step="any"></div><div><label class="field" for="stairsDipLength">Extensão máxima da depressão (m)</label><input id="stairsDipLength" type="number" min="0" value="${E.depressionDefaults.length}" step="any"></div></div>
 <label class="field" for="stairsTolerance">Distância ao exutório (m)</label><input id="stairsTolerance" type="number" min="0.1" value="10.00" step="0.1"></details>
 <div id="stairsSummary" aria-live="polite"></div><button class="tbtn" id="stairsDetails" type="button" style="width:100%;justify-content:center;margin-top:6px" disabled>Memória de cálculo</button></section>
 <div id="stairsStatus" role="status" aria-live="polite"></div><button class="tbtn" id="stairsCancel" type="button" hidden>Cancelar análise</button><div id="stairsPanelSpace" aria-hidden="true"></div></div>`;
 document.getElementById('secBacia').parentNode.append(sec);
 const report=document.createElement('div');report.className='modal-bg';report.id='stairsReport';report.innerHTML='<div class="modal"><div class="modal-h"><b>Escada hidráulica · perfil e regime</b><div style="flex:1"></div><button class="tbtn" id="stairsDownload" type="button">Baixar relatório</button><button class="tbtn" id="stairsReportClose" type="button">Fechar</button></div><div class="modal-b" id="stairsReportBody"></div></div>';document.body.append(report);
 const hud=document.createElement('div');hud.id='stairsDrawHud';hud.hidden=true;hud.innerHTML='<span>Trace a linha da escada</span><button class="tbtn" id="stairsFinish" type="button">Concluir</button><button class="tbtn" id="stairsDrawCancel" type="button">Cancelar</button>';document.body.append(hud);
 $('Layer').onchange=()=>{limparControleEspelho(true);featureOptions();invalidate();agendarVazao();};$('Basin').onchange=()=>{state.basin=state.candidates.find(b=>b.key===$('Basin').value)||null;basinUI();invalidate();agendarVazao();};
 for(const e of sec.querySelectorAll('input,select,textarea')){if(['stairsLayer','stairsBasin','stairsName','stairsRise'].includes(e.id))continue;e.addEventListener(e.tagName==='SELECT'?'change':'input',()=>{if(e.id==='stairsTc')delete e.dataset.basin;
   if(['stairsFeature','stairsRaster','stairsDirection'].includes(e.id))limparControleEspelho(true);
   if(e.id==='stairsCount'){const h=$('Rise');delete h.dataset.adotada;delete h.dataset.digitando;h.setCustomValidity('');mostrarEspelho();}
   if(e.id==='stairsWidth')$('Sizing').value='fixed';
   if(e.id==='stairsSizing'&&e.value!=='fixed')$('Width').dataset.minima=$('Width').defaultValue;
   sync();invalidate();agendarVazao(['Width','Count','Q',...camposDaParede].includes(e.id.slice(6)));});}
 limparControleEspelho();ligarControleEspelho(sec);
 for(const button of sec.querySelectorAll('[data-mureta-passo],[data-stairs-step]')){
   button.onclick=()=>{
     const field=document.getElementById(button.getAttribute('aria-controls'));
     const result=state.review?.result||state.saved?.result;
     let inicial=0;
     if(field.id==='stairsFreeboard')inicial=E.freeboardDefault;
     if(field.id==='stairsWallHeight'&&result)inicial=E.niveisPerfil(result).altura;
     const atual=field.value===''?inicial:field.valueAsNumber;
     if(!Number.isFinite(atual))return;
     const direcao=Number(button.dataset.muretaPasso??button.dataset.stairsStep);
     const proximo=Math.max(Number(field.min),atual+direcao*PASSO_EDICAO_M);
     if(field.value!==''&&Math.abs(proximo-atual)<1e-10)return;
     field.value=String(Number(proximo.toFixed(6)));
     field.dispatchEvent(new Event('input',{bubbles:true}));
   };
 }
 $('Freeboard').addEventListener('blur',()=>{
       const e=$('Freeboard');if(e.validity.badInput)return;
       const v=e.value===''?E.freeboardDefault:e.valueAsNumber;if(!Number.isFinite(v)||v<0)return;
       const texto=Math.abs(v*100-Math.round(v*100))<1e-8?v.toFixed(2):String(v);
       if(e.value!==texto){e.value=texto;e.dispatchEvent(new Event('input',{bubbles:true}));}
     });
     $('WallAuto').onclick=()=>{const field=$('WallHeight');field.value='';field.dispatchEvent(new Event('input',{bubbles:true}));};
 for(const field of [$('Width'),$('Rise'),$('Freeboard'),$('WallHeight')]){
   const botoes=field.parentElement.querySelectorAll('button');
   for(const botao of botoes)botao.title=botao.getAttribute('aria-label');
   field.addEventListener('keydown',ev=>{
     if(ev.key!=='ArrowUp'&&ev.key!=='ArrowDown')return;
     ev.preventDefault();
     botoes[ev.key==='ArrowUp'?1:0].click();
   });
 }
 $('Draw').onclick=beginDraw;$('Use').onclick=useSelected;$('Finish').onclick=()=>{if(S.drawBuf?.length<2){toast('Marque pelo menos dois pontos.');return;}finishDraw();};$('DrawCancel').onclick=()=>{endDraw(true);open(state.anchor);};
 $('Q').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();void gerarEComparar();}});
 $('Rearrange').onclick=()=>{invalidate();agendarVazao();};
 $('Commit').onclick=()=>void gerarEComparar();$('Details').onclick=details;$('Cancel').onclick=()=>state.job?.abort();$('ReportClose').onclick=()=>$('Report').classList.remove('on');$('Download').onclick=download;
}
function refresh(source=null){
 const oldL=source?.layerId??$('Layer').value,oldF=source?.featureIndex??$('Feature').value,oldR=source?.rasterId??$('Raster').value;
 options($('Layer'),lineLayers().map(L=>[L.id,L.name]),oldL,'Escolha uma linha');featureOptions(oldF);
 options($('Raster'),models().map(R=>[R.id,R.name]),oldR,'Escolha o MDT');
 if(!$('Raster').value){const known=models().find(r=>String(r.id)===String(S.topoRasterId)),ground=models().filter(r=>/\bMDT\b|terreno/i.test(r.name||''));if(known)$('Raster').value=String(known.id);else if(ground.length===1)$('Raster').value=String(ground[0].id);else if(models().length===1)$('Raster').value=String(models()[0].id);}
 basinOptions($('Basin').value);sync();
}
function useSelected(){
 try{const sf=S.selFeat,L=sf?.layer;if(L?.gtype!=='line'||L._hydraulicStairs||!L.features?.[sf.idx])throw Error('Selecione no mapa a linha que será o eixo da escada.');refresh({layerId:L.id,featureIndex:sf.idx});invalidate('Confira o MDT e informe a vazão.');agendarVazao();}
 catch(e){toast(e.message);}
}
let dadosBaseParede=null;
const camposDaParede=['WallHeight',...camposDesenho];
function assinaturaDosDados(hidraulica=false,semQuantidade=false){
  const v=values();if(semQuantidade){delete v.Count;delete v.StepHeight;}
  for(const k of camposDaParede)delete v[k];
  if(hidraulica){delete v.Width;delete v.Sizing;if(v.QMode==='manual')delete v.Q;}
  return JSON.stringify(v);
}
function lembrarDadosDaParede(){
  dadosBaseParede={receita:state.saved,assinatura:assinaturaDosDados(),hidraulica:assinaturaDosDados(true),quantidade:$('Count').value,semQuantidade:assinaturaDosDados(false,true),fixaSemQuantidade:assinaturaDosDados(true,true)};
}
function podeUsarPerfilSalvo(){
  if(!state.saved||dadosBaseParede?.receita!==state.saved)return false;
  if(assinaturaDosDados()===dadosBaseParede.assinatura)return true;
  const fonte=raster($('Raster').value),semOriginal=!fonte?.d||!projectRasterReady(fonte)||!$('Layer').value;
  if(semOriginal&&state.saved.result.rows?.length>1&&assinaturaDosDados(false,true)===dadosBaseParede.semQuantidade)return true;
  if(semOriginal&&$('Sizing').value==='fixed'&&assinaturaDosDados(true,true)===dadosBaseParede.fixaSemQuantidade)return true;
  return ($('QMode').value==='manual'||semOriginal)&&$('Sizing').value==='fixed'&&assinaturaDosDados(true)===dadosBaseParede.hidraulica;
}
// Os perfis salvos contêm o estaqueamento e as cotas originais do MDT.
function geometriaDoPerfilSalvo(anterior,B,Q,modo){
  const r=anterior.result,campo=$('Count');
  if(!$('Rise').validity.valid)throw Error($('Rise').validationMessage);
  const adotada=espelhoAdotado(),mudouAltura=adotada!==(r.stepHeight??null);
  const mudouQuantidade=mudouAltura||campo.value!==dadosBaseParede.quantidade||campo.validity.badInput;
  let perfil=r;
  if(mudouQuantidade){
    if(campo.validity.badInput)throw Error('Confira o número de degraus.');
    const n=campo.value===''?null:campo.valueAsNumber;
    const divisao=E.divisaoDoPerfil(r,Q,B,n,r,adotada);
    if(mudouAltura||divisao.count!==quantidadeDaMalha(r)){
      perfil=E.design(r.rows,{...anterior.settings,cut:r.cut,width:B,maxHeight:divisao.maxHeight,stepHeight:adotada,material:r.material,direction:'forward'});
      perfil.reversed=r.reversed;perfil.divisao=divisao.origem;
      perfil=modo==='nappe'?E.redistribuirNappe(perfil,Q):E.aplicarEstacas(perfil);
    }
  }
  if(perfil===r&&B===(r.dimensionamento?.larguraMinima??r.width)&&Q===r.Q&&modo===(r.dimensionamento?.modo||'fixed'))return r;
  return E.dimensionar({...perfil,dimensionamento:{...perfil.dimensionamento,larguraMinima:B}},Q,modo,r.width);
}

function ajustarParedeSalva(p){
  try{
    const anterior=p.alvo._hydraulicStairs,r=anterior.result,campo=$('WallHeight');
    const H=campo.value===''?null:campo.valueAsNumber;
    if(campo.validity.badInput||H!=null&&(!Number.isFinite(H)||H<0))throw Error('Informe uma altura total igual ou maior que zero.');
    const modo=$('Sizing').value,manual=$('QMode').value==='manual';
    const Q=manual?num($('Q').value):r.Q,B=modo==='fixed'?$('Width').valueAsNumber:(r.dimensionamento?.larguraMinima??r.width);
    if(!(Q>0&&Number.isFinite(Q)&&B>0&&Number.isFinite(B)))throw Error('Informe uma vazão e uma largura maiores que zero.');
    const geometria=geometriaDoPerfilSalvo(anterior,B,Q,modo);
    const hydro=manual&&Q!==r.Q?{method:'manual',Q,areaM2:anterior.basin?.areaM2??null}:anterior.hydro;
    const dados=opcoesDesenho();
    if(dados.levels.some(pt=>pt.s>r.length+1e-6))throw Error('Há uma estaca de água além da saída da escada.');
    vincularSerie(dados,r,geometria.Q,geometria.width);
    const result={...geometria,wallHeight:H,profileDesign:dados},settings={...anterior.settings,stepHeight:result.stepHeight??null,maxHeight:result.maxHeight,width:result.width,wallHeight:H,profileDesign:dados},form={...anterior.form};
    form.StepHeight=$('Rise').dataset.adotada||'';
    for(const id of ['Count',...camposDaParede])form[id]=$(id).value;
    if($('Sizing').value==='fixed'){form.Width=$('Width').value;form.Sizing='fixed';if($('QMode').value==='manual')form.Q=$('Q').value;}
    const receita={...anterior,settings,form,hydro,result};
    gravarEscada(p.alvo,receita,E.drawing(result),true);
    state.versaoAplicada=versaoFormulario;lembrarDadosDaParede();render(state.saved);
    if(S._view==='escada')atualizarPerfil();
    if($('Report').classList.contains('on'))details(state.saved);
    botaoGerar();status('Geometria e dados hidráulicos atualizados no perfil salvo.');return state.saved;
  }catch(e){status(e.message,true);return null;}
}

function restaurarFormulario(recipe){
  limparControleEspelho();if(recipe.result.stepHeight>0)$('Rise').dataset.adotada=String(recipe.result.stepHeight);
  restaurarMaterial(recipe.result.material);restaurarDesenho(recipe.result.profileDesign);
  $('Count').value=recipe.form?.Count??'';$('Count').placeholder=String(recipe.result.count);
  $('WallHeight').value=recipe.result.wallHeight??'';
  $('DipDepth').value=E.depressionDefaults.depth;$('DipLength').value=E.depressionDefaults.length;
  $('Width').dataset.minima=String(recipe.result.dimensionamento?.larguraMinima??recipe.form?.Width??$('Width').defaultValue);
  $('Width').value=recipe.form?.Width??recipe.result.width;
  $('Sizing').value=recipe.form?.Sizing||'fixed';refresh(recipe.source);for(const [id,value] of Object.entries(recipe.form||{}))if($(id)&&!['Layer','Feature','Raster','Basin'].includes(id))$(id).value=id==='DimensionMode'?modoCotagem(value):value;
  if($('Freeboard').value==='')$('Freeboard').value=(recipe.result.profileDesign?.freeboard??E.freeboardDefault).toFixed(2);
  options($('Basin'),state.candidates.map(b=>[b.key,b.name]),recipe.basin?.key||'','Automática pela entrada da linha');state.basin=state.candidates.find(b=>b.key===$('Basin').value)||null;basinUI();render({result:recipe.result,hydro:recipe.hydro});state.versaoAplicada=versaoFormulario;lembrarDadosDaParede();
}
function open(btn,nova=false){
 ensure();if(RIB.sec?.id!=='secHydraulicStairs')$('PanelSpace').style.height='0px';
 if(!nova&&state.pedido&&state.target!=null&&state.target===activeLayer()?.id){ribbonOpen(document.getElementById('secHydraulicStairs'),state.anchor||document.getElementById('ribbon'),'Escada hidráulica');return;}
 if(state.job)invalidate();const same=!nova&&state.project===S.projectId;state.project=S.projectId;
 if(btn?.getBoundingClientRect)state.anchor=btn;const anchor=state.anchor?.isConnected?state.anchor:document.querySelector('#ribbon .rbtn[title*="Escada hidráulica"]')||document.getElementById('ribbon');
 const active=activeLayer(),recipe=nova?null:active?._hydraulicStairs;
 $('NameBox').hidden=!!recipe;
 if(!recipe&&(!same||state.target!=null)){
   limparControleEspelho();restaurarMaterial();restaurarDesenho();$('Count').value='';$('Count').placeholder='Usar a divisão do perfil';
   $('Name').value='';$('Name').placeholder=nomeLivre('');
   for(const id of ['Layer','Feature','Raster','Basin'])$(id).replaceChildren();
   for(const id of ['Cut','Interval','Tolerance','T','Direction','WallHeight']){
     const e=$(id);if(!e)continue;if(e.tagName==='SELECT')e.selectedIndex=0;else e.value=e.defaultValue;
   }
   state.basin=null;state.amostras=null;
 }
 if(recipe){invalidate('As alterações válidas atualizam o projeto automaticamente.');state.target=active.id;state.saved=recipe;
  restaurarFormulario(recipe);
 }else{
  if(same&&state.target){invalidate('Informe a vazão de projeto.');state.saved=null;$('QMode').value='manual';$('Q').value='';$('Sizing').value='fixed';$('Width').value=$('Width').defaultValue;}
  if(!same||state.target)$('Width').dataset.minima=$('Width').defaultValue;
  if(!same){$('Sizing').value='fixed';$('Width').value=$('Width').defaultValue;invalidate('Desenhe ou selecione uma linha para começar.');$('DipDepth').value=E.depressionDefaults.depth;$('DipLength').value=E.depressionDefaults.length;state.saved=null;for(const id of ['Q','C','Tc','Intensity'])$(id).value='';delete $('Tc').dataset.basin;$('QMode').value='manual';$('CMode').value='auto';$('RainMode').value=S.hidro?.idf?'idf':'intensity';}
  state.target=null;
  refresh();const sf=S.selFeat;if(sf?.layer?.gtype==='line'&&!sf.layer._hydraulicStairs&&sf.layer.features?.[sf.idx]){options($('Layer'),lineLayers().map(L=>[L.id,L.name]),sf.layer.id,'Escolha uma linha');featureOptions(sf.idx);}
  if(!same&&!S.hidro?.idf)$('RainMode').value='intensity';sync();
 }
 botaoGerar();$('Commit').textContent=state.target&&layer(state.target)?'Abrir perfil da escada':'Gerar projeto da escada';ribbonOpen(document.getElementById('secHydraulicStairs'),anchor,'Escada hidráulica');if(nova)document.querySelector('#ribbonPop > .gm-comando-rolavel')?.scrollTo(0,0);
}
function beginDraw(){
 try{
  if(state.job)return;metric();if(S.drawBuf?.length||typeof ED!=='undefined'&&(ED.drag||ED.pend))throw Error('Conclua o desenho ou a edição em andamento.');
  if(typeof ED!=='undefined'&&ED.on&&typeof edLigar==='function')edLigar(false);
  limparControleEspelho();invalidate('Desenhe a linha e toque em Concluir.');state.target=null;state.saved=null;
  const L=addLayer({name:'Linhas de escada hidráulica',gtype:'line',crs:S.workCRS,features:[],fields:[{name:'NOME',type:'C',length:80}],color:'#246c9a'});
  S.activeId=L.id;S.selFeat=null;S.selRaster=null;ribbonClose();if(S._view!=='map')switchView('map');setTool('line');state.drawing={project:S.projectId,L,generation:root.GeoMineSessionAutosave?.state?.generation,crs:S.workCRS};$('DrawHud').hidden=false;
  toast('Trace a escada no mapa. Snap, caneta e toque usam o desenho normal. Toque em Concluir.');
 }catch(e){toast(e.message);}
}
function endDraw(cancel=false){
 const d=state.drawing;state.drawing=null;if($('DrawHud'))$('DrawHud').hidden=true;
 if(cancel&&d){if(GeoMineDrawingSession.layer()===d.L)clearDraw();if(!d.L.features.length)removeLayer(d.L);if(S.tool==='line')setTool('select');if(S.activeId===d.L.id)S.activeId=S.layers[0]?.id??null;refreshUI();}
}
function projectChanged(){navegacaoPerfis++;S.perfisEscada=null;clearTimeout(relogioPiso);pisoPendente=null;state.pedido=null;state.amostras=null;state.relatorio=null;cancelarArraste();perfilUI.layerId=null;perfilUI.index=0;if(S._view==='escada')switchView('map');clearTimeout(timerQ);state.job?.abort();endDraw(true);clearPreview();state.review=null;state.saved=null;state.target=null;state.basin=null;state.project=null;if($('Report'))$('Report').classList.remove('on');if(typeof RIB!=='undefined'&&RIB.sec?.id==='secHydraulicStairs')ribbonClose();}
function boot(){
 iniciarAbaPerfil();iniciarBarraPerfis();
 const baseFinish=root.finishDraw;if(typeof baseFinish==='function')root.finishDraw=function(options={}){const d=state.drawing,ok=d?baseFinish.call(this,{...options,quick:true}):baseFinish.apply(this,arguments);if(ok&&d&&S.projectId===d.project&&d.L.features.length&&root.GeoMineSessionAutosave?.state?.generation===d.generation){const f=d.L.features.at(-1);f.props.NOME='Eixo da escada';endDraw();setTool('select');open(state.anchor);$('Layer').value=String(d.L.id);featureOptions(d.L.features.length-1);void analyze();}return ok;};
 // Escape cancels the same native draft; no custom pointer interpretation is
 // introduced into the map's shared drawing pipeline.
 document.addEventListener('keydown',e=>{if(state.drawing&&e.key==='Escape'&&!/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName)){endDraw(true);e.preventDefault();open(state.anchor);}},true);
 const cat=CATS.find(c=>c.id==='hidrologia');if(cat){let group=cat.grupos.find(g=>/Hidr[aá]ulica/.test(g.label));if(!group){group={label:'Hidráulica',it:[]};cat.grupos.push(group);}if(!group.it.some(c=>c.ic==='hydraulic_stairs'))group.it.push({nome:'Escada hidráulica',ic:'hydraulic_stairs',aliases:['escada de água','escada d’água','nappe flow','skimming flow'],desc:'Linha, bacia, vazão, degraus pelo MDT e gráfico de regime',act:open});
 RIB_SVG.hydraulic_stairs='<svg viewBox="0 0 32 32" fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="M3 7h7v6h7v6h7v6h5M3 12h2v6h7v6h7v6" stroke="#355969" stroke-width="1.6"/><path d="M5 3c3 0 4 5 7 6s4 5 7 6 4 5 8 6m-4-1 4 1-1-4" stroke="#258cb2" stroke-width="1.8"/></svg>';ribbonBuild();}
}
root.GeoMineHydraulicStairs={open,idDoPerfil:()=>perfilUI.layerId,sincronizarAbas,restaurarAbas,snapshotAbas:()=>({...configPerfis(),abertas:[...configPerfis().abertas]}),atualizarPisosAntigos,analyze,commit,undo,projectChanged,beginDraw,endDraw,chooseBasin,basinInfo,profileSVG,regimeSVG,propertiesHTML,mostrarVistaPerfil,sincronizarPerfil,state};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})(window);
