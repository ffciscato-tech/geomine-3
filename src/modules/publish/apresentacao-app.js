/* GeoMine — Publicar apresentação: programa da página entregue ao cliente (tela + three.js).
   Página única, sem internet e sem login, no padrão da apresentação de referência: capa, modelo
   3D com cards e quadro de quantidades. As contas ficam em viewer-core.js (cota, toque, medidas)
   e os números dos cards chegam prontos de apresentacao-pack.js.
   Cena: X = leste, Y = cota (× exagero vertical), Z = −norte, com a origem no centro do modelo. */
(function(){
'use strict';
const C=window.GeoMinePubCore, A=window.GeoMinePublisherAp, $=id=>document.getElementById(id);
const raizEl=document.documentElement;
let D;
try{ D=JSON.parse($('gmpubDados').textContent); }
catch(e){ $('capaTitulo').textContent='Os dados desta publicação estão incompletos.'; $('capaTexto').textContent='Peça o arquivo de novo a quem o enviou.'; return; }
const AP=D.ap||{}, f=C?C.fmt:(v=>String(v));

/* ---------- tema ---------- */
if(AP.tema==='escuro') raizEl.dataset.theme='dark'; else if(AP.tema==='claro') raizEl.dataset.theme='light';
const css=nome=>getComputedStyle(raizEl).getPropertyValue(nome).trim();
const escuro=()=>raizEl.dataset.theme?raizEl.dataset.theme==='dark':!!(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);

/* ---------- utilitários de tela ---------- */
function kpi(el,q){
  const d=document.createElement('div'); d.className='kpi';
  for(const [cl,tx] of [['l',q.l],['v',q.v],['s',q.s||'']]){ const x=document.createElement('div'); x.className=cl; x.textContent=tx; d.appendChild(x); }
  el.appendChild(d);
}
function seg(botoes,aoEscolher){
  botoes.forEach(b=>b.addEventListener('click',()=>{ botoes.forEach(j=>j.setAttribute('aria-pressed',j===b?'true':'false')); aoEscolher(b); }));
}

/* ---------- capa ---------- */
document.title=D.titulo||document.title;
$('capaSobre').textContent=[AP.marca,D.subtitulo,D.data].filter(Boolean).join(' · ');
(function(){
  const h=$('capaTitulo'); h.textContent=D.titulo||'Publicação';
  if(AP.destaque){ const em=document.createElement('em'); em.textContent=AP.destaque; h.appendChild(em); }
  $('capaTexto').textContent=AP.descricao||'';
  if(!AP.descricao) $('capaTexto').hidden=true;
  (AP.capa||[]).forEach(q=>kpi($('capaKpis'),q));
})();
$('marca').textContent=AP.marca||'GeoMine';

/* ---------- quadro ---------- */
(function(){
  const Q=AP.quadro, sl=$('quadro');
  if(!Q||!Q.linhas||!Q.linhas.length){ sl.remove(); return; }
  $('qSobre').textContent=[D.crs,D.data].filter(Boolean).join(' · ');
  $('qTexto').textContent='Volumes entre a superfície projetada e o terreno original. Corte é o que fica abaixo do terreno; aterro, o que fica acima.';
  const t=$('tQuadro'), th=document.createElement('thead'), tr=document.createElement('tr');
  Q.colunas.forEach(c=>{ const x=document.createElement('th'); x.textContent=c; tr.appendChild(x); }); th.appendChild(tr); t.appendChild(th);
  const tb=document.createElement('tbody');
  Q.linhas.forEach(L=>{ const r=document.createElement('tr'); L.forEach(c=>{ const x=document.createElement('td'); x.textContent=c; r.appendChild(x); }); tb.appendChild(r); });
  t.appendChild(tb);
  $('qNota').textContent=(AP.notaQuadro||'')+(AP.rodape?(AP.notaQuadro?' ':'')+AP.rodape:'');
  if(!$('qNota').textContent) $('qNota').hidden=true;
})();

/* ---------- navegação entre slides ---------- */
const slides=[...document.querySelectorAll('.slide')], dots=$('dots'); let cur=0;
slides.forEach((s,i)=>{ const b=document.createElement('button'); b.textContent=s.dataset.name; b.onclick=()=>vai(i); dots.appendChild(b); });
function vai(i,grava){
  cur=Math.max(0,Math.min(slides.length-1,i));
  slides.forEach((s,k)=>{ s.hidden=k!==cur; });
  [...dots.children].forEach((b,k)=>b.setAttribute('aria-current',k===cur?'true':'false'));
  $('prev').disabled=cur===0; $('next').disabled=cur===slides.length-1;
  $('pg').textContent=(cur+1)+' / '+slides.length;
  if(grava!==false){ try{ history.replaceState(null,'','#'+slides[cur].id); }catch(e){} }
  if(slides[cur].id==='modelo') abre3D();
}
$('prev').onclick=()=>vai(cur-1); $('next').onclick=()=>vai(cur+1);
document.addEventListener('keydown',e=>{
  if(e.target.closest&&e.target.closest('input,textarea,select')) return;
  if(e.key==='ArrowRight'||e.key==='PageDown'){ vai(cur+1); e.preventDefault(); }
  if(e.key==='ArrowLeft'||e.key==='PageUp'){ vai(cur-1); e.preventDefault(); }
});
window.addEventListener('hashchange',()=>{ const i=slides.findIndex(s=>'#'+s.id===location.hash); if(i>=0&&i!==cur) vai(i,false); });

/* ---------- modelo 3D ---------- */
$('mSobre').textContent=['Geometria',D.crs].filter(Boolean).join(' · ');
$('mTitulo').textContent=AP.tituloModelo||'Modelo em 3D';
$('mTexto').textContent=(AP.textoModelo?AP.textoModelo+' ':'')+'Arraste para girar, role ou use dois dedos para aproximar, toque no modelo para ler a cota.';
let V=null;                      // o visualizador, montado quando o slide do modelo aparece
function semModelo(texto){ $('readout').textContent=texto; $('pMedidas').hidden=true; }
function abre3D(){
  if(V){ V.ajusta(); return; }
  if(V===false) return;
  try{ V=monta3D(); }catch(e){ V=false; semModelo('Erro ao montar o 3D: '+(e&&e.message||e)); }
}
function monta3D(){
  if(!window.THREE||!C||!A){ semModelo('O programa desta página não carregou por inteiro. Peça o arquivo de novo a quem o enviou.'); return false; }
  const brutas=D.superficies||[];
  const sups=brutas.map(C.superficie);
  if(!sups.length){ semModelo('Esta publicação não traz nenhuma superfície.'); return false; }
  const porId=new Map(sups.map(s=>[String(s.id),s]));
  /* máscaras do terreno escondido por baixo de cada recorte (uma por etapa) */
  const ocultas=new Map(); brutas.forEach((d,i)=>{ if(d.ocultas){ const m=new Map(); for(const k of Object.keys(d.ocultas)) m.set(String(k),C.bytes(d.ocultas[k])); ocultas.set(sups[i],m); } });
  const etapas=(AP.etapas&&AP.etapas.length?AP.etapas:[{id:'tudo',nome:'Modelo',tipo:'terreno',mostra:sups.map(s=>String(s.id)),sob:null,titulo:D.titulo||'Modelo',texto:'',kpis:[],rampa:null}]);
  const rampaDe=new Map(etapas.filter(e=>e.rampa).map(e=>[String(e.id),e.rampa]));
  const O=D.origem||[0,0];
  let X0=Infinity,X1=-Infinity,Y0=Infinity,Y1=-Infinity,Z0=Infinity,Z1=-Infinity;
  for(const s of sups){
    X0=Math.min(X0,s.x0); X1=Math.max(X1,s.x0+(s.nc-1)*s.dx); Y1=Math.max(Y1,s.y0); Y0=Math.min(Y0,s.y0-(s.nr-1)*s.dy);
    Z0=Math.min(Z0,s.zmin); Z1=Math.max(Z1,s.zmax);
  }
  const CX=(X0+X1)/2, CY=(Y0+Y1)/2, TAM=Math.max(1,Math.hypot(X1-X0,Y1-Y0));
  let VE=1;
  const P3=(x,y,z)=>new THREE.Vector3(x-CX,z-Z0,-(y-CY));

  const tela=$('cena'), palco=$('v3');
  let ren;
  try{ ren=new THREE.WebGLRenderer({canvas:tela,antialias:true,alpha:true,powerPreference:'high-performance'}); }
  catch(e){ semModelo('Este navegador não abriu a vista 3D (WebGL). Tente no Chrome, no Edge ou no Safari atualizados.'); return false; }
  ren.setPixelRatio(Math.min(2,window.devicePixelRatio||1)); ren.setClearColor(0x000000,0);
  const cena=new THREE.Scene(), cam=new THREE.PerspectiveCamera(40,1,TAM/4000,TAM*30), raiz=new THREE.Group();
  cena.add(raiz);
  /* A soma das luzes num chão plano fica abaixo de 1 (0,46 + 0,62 × 0,62 + 0,07): sobra folga para a
     encosta voltada para o sol clarear e a oposta escurecer — é o relevo sombreado do terreno sem foto. */
  cena.add(new THREE.HemisphereLight(0xffffff,0x4a5346,0.46));
  const sol=new THREE.DirectionalLight(0xffffff,0.62); sol.position.set(-0.62,0.62,-0.48); cena.add(sol);     // de noroeste, a 38° de altura
  const luz2=new THREE.DirectionalLight(0xffffff,0.14); luz2.position.set(0.5,0.45,0.6); cena.add(luz2);
  const ctl=new THREE.OrbitControls(cam,tela);
  ctl.enableDamping=false; ctl.screenSpacePanning=false; ctl.maxPolarAngle=Math.PI*0.49; ctl.minDistance=TAM/800; ctl.maxDistance=TAM*8;
  ctl.zoomSpeed=1.1; ctl.rotateSpeed=0.7;
  let pedido=0;
  const pede=()=>{ if(!pedido) pedido=requestAnimationFrame(()=>{ pedido=0; ren.render(cena,cam); }); };
  ctl.addEventListener('change',pede);
  function ajusta(){
    const w=palco.clientWidth, h=palco.clientHeight; if(w<2||h<2) return;
    ren.setSize(w,h,false); cam.aspect=w/h; cam.updateProjectionMatrix(); pede();
  }
  /* ENQUADRAMENTO. Cada etapa tem o seu quadro: a do terreno, o modelo inteiro; a de uma obra, a
     obra com o entorno imediato — num terreno de quilômetros a pilha não pode aparecer do tamanho
     de um botão. Quadro em coordenadas da cena: x = leste − CX, y = cota − Z0 (sem exagero), z = CY − norte. */
  const DIST=TAM*1.15, quadroTodo={x:0,y:(Z0+Z1)/2-Z0,z:0,dist:DIST}, quadros=new Map();
  let quadro=quadroTodo;
  function quadroDe(s){
    if(!s) return null;
    const id=String(s.id); if(quadros.has(id)) return quadros.get(id);
    let c0=Infinity,c1=-Infinity,r0=Infinity,r1=-Infinity,z0=Infinity,z1=-Infinity;
    for(let r=0;r<s.nr;r++) for(let c=0;c<s.nc;c++){
      const v=s.z[r*s.nc+c]; if(v!==v) continue;
      if(c<c0) c0=c; if(c>c1) c1=c; if(r<r0) r0=r; if(r>r1) r1=r; if(v<z0) z0=v; if(v>z1) z1=v;
    }
    let q=null;
    if(c1>=c0){
      const xa=s.x0+c0*s.dx, xb=s.x0+c1*s.dx, yb=s.y0-r0*s.dy, ya=s.y0-r1*s.dy, raio=Math.hypot(xb-xa,yb-ya,z1-z0)/2;
      q={x:(xa+xb)/2-CX, y:(z0+z1)/2-Z0, z:CY-(ya+yb)/2, dist:Math.min(DIST,Math.max(raio*3.4,TAM*0.06))};
    }
    quadros.set(id,q); return q;
  }
  function camera(az,polar,dist){
    const q=quadro, d=dist>0?dist:q.dist;
    ctl.target.set(q.x,q.y*VE,q.z);
    cam.position.set(q.x+d*Math.sin(polar)*Math.sin(az),q.y*VE+d*Math.cos(polar),q.z+d*Math.sin(polar)*Math.cos(az));
    cam.up.set(0,1,0); ctl.update(); pede();
  }
  const persp=()=>camera(-0.6,0.93,0), planta=()=>camera(0,0.0008,quadro.dist*1.02);
  /* troca de etapa: a câmera vai até a obra olhando do mesmo lado em que o usuário já estava */
  function voaPara(q){
    const fora=cam.position.clone().sub(ctl.target), len=fora.length();
    if(!(len>0)){ persp(); return; }
    fora.multiplyScalar(q.dist/len); ctl.target.set(q.x,q.y*VE,q.z); cam.position.copy(ctl.target).add(fora); ctl.update(); pede();
  }

  /* ---------- superfícies ---------- */
  const orto=D.ortofoto&&D.ortofoto.img&&Array.isArray(D.ortofoto.uv)?D.ortofoto:null;
  let texOrto=null, ortoLigada=!!orto;
  const alfaOrto=orto?C.alfa(orto.alfa):null;
  const recuo={polygonOffset:true,polygonOffsetFactor:1.5,polygonOffsetUnits:1.5};
  /* TERRENO DEBAIXO DA OBRA DA ETAPA, RECORTADO POR PIXEL. A máscara por ponto da malha (ocultas) só
     tira o terreno onde o recorte o cobre por inteiro; na faixa da borda o terreno original sobrava
     — numa cava, por cima da escavação, tampando o talude (e, com MDT de célula grande, a cava
     inteira). Aqui o terreno deixa de ser desenhado exatamente onde o recorte da etapa tem cota
     (cobertura(), mais abaixo): a textura diz ponto a ponto se o recorte cobre. */
  const U={uSob:{value:null},uSobT:{value:new THREE.Vector4(0,0,0,0)},uSobOn:{value:0}};
  function sobORecorte(mat){
    mat.onBeforeCompile=function(sh){
      sh.uniforms.uSob=U.uSob; sh.uniforms.uSobT=U.uSobT; sh.uniforms.uSobOn=U.uSobOn;
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vSob;\nuniform vec4 uSobT;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvSob=vec2(position.x*uSobT.x+uSobT.y,position.z*uSobT.z+uSobT.w);');
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vSob;\nuniform sampler2D uSob;\nuniform float uSobOn;')
        .replace('#include <clipping_planes_fragment>','if(uSobOn>0.5&&vSob.x>0.0&&vSob.x<1.0&&vSob.y>0.0&&vSob.y<1.0&&texture2D(uSob,vSob).r>0.5) discard;\n#include <clipping_planes_fragment>');
    };
    return mat;
  }
  const matCor=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const matCorT=sobORecorte(new THREE.MeshLambertMaterial(Object.assign({vertexColors:true,side:THREE.DoubleSide},recuo)));
  let matOrto=null, matOrtoT=null;
  if(orto){
    texOrto=new THREE.TextureLoader().load(orto.img,()=>{ texOrto.needsUpdate=true; pede(); },undefined,()=>{ ortoLigada=false; aplicaOrto(); avisa('A imagem da ortofoto não pôde ser lida neste aparelho.'); });
    texOrto.wrapS=texOrto.wrapT=THREE.ClampToEdgeWrapping; texOrto.minFilter=THREE.LinearMipmapLinearFilter;
    texOrto.anisotropy=Math.min(8,ren.capabilities.getMaxAnisotropy());
    matOrto=new THREE.MeshLambertMaterial({map:texOrto,side:THREE.DoubleSide});
    matOrtoT=sobORecorte(new THREE.MeshLambertMaterial(Object.assign({map:texOrto,side:THREE.DoubleSide},recuo)));
  }
  const hex=h=>{ const c=new THREE.Color(h); return [c.r,c.g,c.b]; };
  let corTerreno=hex(css('--terreno')||'#D9DDD2');
  /* cor por ponto: o terreno num tom neutro (a luz faz o relevo); a obra na rampa de cotas da etapa dela */
  function pinta(s,cor){
    const n=s.nc*s.nr, z=s.z, faixa=rampaDe.get(String(s.id)), a=faixa?faixa[0]:s.zmin, b=faixa?Math.max(faixa[1],faixa[0]+1e-6):s.zmax;
    const todaObra=s.papel==='projeto'||(s.papel==='recorte'&&!s.obra);
    for(let i=0;i<n;i++){
      const v=z[i], k=(todaObra||C.bit(s.obra,i))&&faixa?A.rampa(((v===v?v:a)-a)/(b-a)):corTerreno;
      cor[3*i]=k[0]; cor[3*i+1]=k[1]; cor[3*i+2]=k[2];
    }
  }
  /* triângulos: os que caem inteiros dentro da ortofoto vêm primeiro (grupo 0); a foto nunca vai
     sobre a obra nem onde é transparente; ponto escondido (terreno sob o recorte da etapa) não é desenhado */
  function triangulos(m,mascara){
    const s=m.userData.sup, nc=s.nc, nr=s.nr, z=s.z, uv=m.userData.uv, dentro=[], fora=[];
    const oc=i=>mascara?C.bit(mascara,i):0;
    const naImagem=i=>{ if(C.bit(s.obra,i)) return false; const u=uv[2*i], w=uv[2*i+1]; return u>=0&&u<=1&&w>=0&&w<=1&&!C.semImagem(alfaOrto,u,w); };
    for(let r=0;r<nr-1;r++) for(let c=0;c<nc-1;c++){
      const a=r*nc+c, b=a+1, d=a+nc, e=d+1, ta=z[a]===z[a]&&!oc(a), tb=z[b]===z[b]&&!oc(b), td=z[d]===z[d]&&!oc(d), te=z[e]===z[e]&&!oc(e);
      if(ta&&tb&&td) ((uv&&naImagem(a)&&naImagem(b)&&naImagem(d))?dentro:fora).push(a,d,b);
      if(tb&&td&&te) ((uv&&naImagem(b)&&naImagem(d)&&naImagem(e))?dentro:fora).push(b,d,e);
    }
    const idx=new Uint32Array(dentro.length+fora.length); idx.set(dentro,0); idx.set(fora,dentro.length);
    const g=m.geometry; g.setIndex(new THREE.BufferAttribute(idx,1)); g.clearGroups(); g.addGroup(0,dentro.length,0); g.addGroup(dentro.length,fora.length,1);
    m.userData.comOrto=!!uv&&dentro.length>0;
  }
  function malha(s){
    const nc=s.nc, nr=s.nr, n=nc*nr, pos=new Float32Array(n*3), cor=new Float32Array(n*3), nor=new Float32Array(n*3), z=s.z;
    const comOrto=!!orto&&s.papel!=='projeto', uv=comOrto?new Float32Array(n*2):null, U=orto?orto.uv:null;
    for(let r=0;r<nr;r++) for(let c=0;c<nc;c++){
      const i=r*nc+c, v=z[i], x=s.x0+c*s.dx, y=s.y0-r*s.dy, tem=v===v;
      pos[3*i]=x-CX; pos[3*i+1]=tem?v-Z0:0; pos[3*i+2]=-(y-CY);
      /* normal pela diferença das vizinhas (cai na própria célula junto de um furo) */
      const l=c>0?z[i-1]:NaN, d=c<nc-1?z[i+1]:NaN, a=r>0?z[i-nc]:NaN, b=r<nr-1?z[i+nc]:NaN;
      const zl=l===l?l:v, zd=d===d?d:v, za=a===a?a:v, zb=b===b?b:v;
      const gx=tem?(zd-zl)/((l===l&&d===d?2:1)*s.dx):0, gy=tem?(za-zb)/((a===a&&b===b?2:1)*s.dy):0, m=Math.hypot(gx,gy,1);
      nor[3*i]=-gx/m; nor[3*i+1]=1/m; nor[3*i+2]=gy/m;
      if(uv){ uv[2*i]=U[0]*x+U[1]*y+U[2]; uv[2*i+1]=U[3]*x+U[4]*y+U[5]; }
    }
    pinta(s,cor);
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('color',new THREE.BufferAttribute(cor,3));
    g.setAttribute('normal',new THREE.BufferAttribute(nor,3)); if(uv) g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
    g.computeBoundingSphere();
    const atras=s.papel==='terreno'&&sups.length>1;
    const m=new THREE.Mesh(g,[matCor,matCor]); m.userData={sup:s,uv,cor:atras?matCorT:matCor,orto:atras?matOrtoT:matOrto,mascara:undefined,comOrto:false};
    return m;
  }
  const malhas=sups.map(s=>{ const m=malha(s); m.visible=false; raiz.add(m); return m; });
  /* Onde o recorte da etapa cobre (A.cobertura): vira textura para a tela e tabela para o toque. */
  const coberturas=new Map(); let cobAtual=null;
  function cobertura(rec){
    const id=String(rec.id); if(coberturas.has(id)) return coberturas.get(id);
    const o=A.cobertura(rec,Math.max(256,Math.min(4096,ren.capabilities.maxTextureSize||2048)));
    const tex=new THREE.DataTexture(o.m,o.w,o.h,THREE.LuminanceFormat,THREE.UnsignedByteType);
    tex.minFilter=tex.magFilter=THREE.LinearFilter; tex.generateMipmaps=false; tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping; tex.unpackAlignment=1; tex.needsUpdate=true;
    o.rec=rec; o.tex=tex; o.T=A.coberturaT(o,rec,CX,CY);
    coberturas.set(id,o); return o;
  }
  /* o terreno neste ponto está escondido pelo recorte da etapa? */
  const coberto=(x,y)=>!!cobAtual&&A.coberto(cobAtual,cobAtual.rec,x,y);
  /* a superfície de cima no ponto, entre as que a tela desenha ali nesta etapa */
  function topoDaEtapa(x,y){
    let m=null;
    for(const mm of malhas){
      if(!mm.visible) continue; const s=mm.userData.sup;
      if(s.papel==='terreno'&&coberto(x,y)) continue;
      const z=C.alturaEm(s,x,y,true); if(z===z&&(!m||z>m.z)) m={z,sup:s};
    }
    return m;
  }
  /* o primeiro ponto que o raio encontra NO QUE ESTÁ DESENHADO: pelo terreno escondido ele passa */
  function acerta(o,d,alcance){
    let melhor=null;
    for(const mm of malhas){
      if(!mm.visible) continue; const s=mm.userData.sup; let h=null;
      if(cobAtual&&s.papel==='terreno'){
        let t0=0;
        for(let k=0;k<12&&t0<alcance;k++){
          const q=C.intersecaoRaio([s],[o[0]+d[0]*t0,o[1]+d[1]*t0,o[2]+d[2]*t0],d,alcance-t0); if(!q) break;
          if(!coberto(q.x,q.y)){ h={t:t0+q.t,x:q.x,y:q.y,z:q.z,sup:s}; break; }
          t0+=q.t+Math.max(s.dx,s.dy)*0.25;
        }
      }else h=C.intersecaoRaio([s],o,d,alcance);
      if(h&&(!melhor||h.t<melhor.t)) melhor=h;
    }
    return melhor;
  }
  function aplicaOrto(){ for(const m of malhas){ const u=m.userData; m.material=[u.comOrto&&ortoLigada&&u.orto?u.orto:u.cor,u.cor]; } pede(); }
  const supsVisiveis=()=>malhas.filter(m=>m.visible).map(m=>m.userData.sup);

  /* ---------- vetores ---------- */
  const L3=window.GeoMine3DLines;
  let texBolinha=null;
  function bolinha(){
    if(texBolinha) return texBolinha;
    const c=document.createElement('canvas'); c.width=c.height=64; const x=c.getContext('2d');
    x.fillStyle='#fff'; x.beginPath(); x.arc(32,32,26,0,7); x.fill(); x.lineWidth=7; x.strokeStyle='rgba(0,0,0,.55)'; x.stroke();
    texBolinha=new THREE.CanvasTexture(c); return texBolinha;
  }
  function vetor(v,xyz){
    const g=new THREE.Group(); let k=0;
    const pouso=(x,y)=>{ const t=topoDaEtapa(x,y); return t?t.z:NaN; };
    const cel=Math.min.apply(null,sups.map(s=>Math.min(s.dx,s.dy)));
    if(v.tipo==='point'){
      const porEstilo=new Map();
      for(let p=0;p<v.tam.length;p++) for(let q=0;q<v.tam[p];q++,k+=3){
        let z=xyz[k+2]; if(z!==z) z=pouso(xyz[k],xyz[k+1]); if(z!==z) continue;
        const e=v.est[p]; if(!porEstilo.has(e)) porEstilo.set(e,[]); porEstilo.get(e).push(xyz[k]-CX,z-Z0+0.05,-(xyz[k+1]-CY));
      }
      for(const [e,arr] of porEstilo){
        const bg=new THREE.BufferGeometry(); bg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(arr),3));
        g.add(new THREE.Points(bg,new THREE.PointsMaterial({color:v.estilos[e].cor,size:7,sizeAttenuation:false,map:bolinha(),alphaTest:0.5,transparent:true})));
      }
      return g;
    }
    const fitas=L3&&v.tam.length<=700, soltas=new Map();
    for(let p=0;p<v.tam.length;p++){
      const n=v.tam[p], e=v.estilos[v.est[p]], pts=[];
      for(let q=0;q<n;q++,k+=3){
        const x=xyz[k], y=xyz[k+1], z=xyz[k+2];
        if(z===z){ pts.push(P3(x,y,z+0.03)); continue; }
        /* sem cota própria: pousa no terreno, com pontos intermediários para acompanhar o relevo */
        if(q>0&&xyz[k-1]!==xyz[k-1]){
          const xa=xyz[k-3], ya=xyz[k-2], m=Math.min(400,Math.ceil(Math.hypot(x-xa,y-ya)/(cel*2)));
          for(let j=1;j<m;j++){ const t=j/m, zx=pouso(xa+(x-xa)*t,ya+(y-ya)*t); if(zx===zx) pts.push(P3(xa+(x-xa)*t,ya+(y-ya)*t,zx+0.3)); }
        }
        const zp=pouso(x,y); if(zp===zp) pts.push(P3(x,y,zp+0.3));
      }
      if(pts.length<2) continue;
      if(fitas){
        const fita=L3.create(THREE,pts,{color:e.cor,width:Math.max(1.4,Math.min(4,e.peso||1.5)),dash:e.tracejado?'6 4':'',opacity:1});
        if(fita) g.add(fita);
      }else{
        const id=v.est[p]; if(!soltas.has(id)) soltas.set(id,[]);
        const arr=soltas.get(id); for(let j=1;j<pts.length;j++) arr.push(pts[j-1].x,pts[j-1].y,pts[j-1].z,pts[j].x,pts[j].y,pts[j].z);
      }
    }
    for(const [id,arr] of soltas){
      const bg=new THREE.BufferGeometry(); bg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(arr),3));
      g.add(new THREE.LineSegments(bg,new THREE.LineBasicMaterial({color:v.estilos[id].cor})));
    }
    return g;
  }
  /* cada camada pode pertencer a uma etapa (v.etapa = id da obra): as linhas de uma pilha não ficam
     no ar quando a etapa mostrada é a de outra obra ou a do terreno.
     Camada com cota própria em todos os pontos é montada uma vez; a que tem ponto sem cota pousa
     na superfície, e a superfície muda com a etapa — é montada de novo para cada etapa em que aparece. */
  let etapa=null;
  const vetores=(D.vetores||[]).map(v=>{
    let xyz; try{ xyz=C.f32(v.xyz); }catch(e){ xyz=new Float32Array(0); }
    let semCota=false; for(let k=2;k<xyz.length;k+=3) if(xyz[k]!==xyz[k]){ semCota=true; break; }
    return {v,xyz,semCota,grupos:new Map(),g:null,ligado:v.visivel!==false,dono:v.etapa!=null?String(v.etapa):null};
  });
  function grupoDoVetor(q){
    const chave=q.semCota&&etapa?String(etapa.id):'*'; let g=q.grupos.get(chave);
    if(!g){ try{ g=vetor(q.v,q.xyz); }catch(e){ g=new THREE.Group(); } raiz.add(g); q.grupos.set(chave,g); }
    return g;
  }
  const aplicaVetores=()=>{
    for(const q of vetores){
      for(const g of q.grupos.values()) g.visible=false;
      q.g=null;
      if(q.ligado&&(q.dono==null||(!!etapa&&String(etapa.id)===q.dono))){ q.g=grupoDoVetor(q); q.g.visible=true; }
    }
  };

  /* ---------- camadas (ortofoto e linhas) ---------- */
  (function(){
    const pai=$('camadas');
    const linha=(rotulo,ligado,amostra,ao)=>{
      const l=document.createElement('label'), c=document.createElement('input'), t=document.createElement('span'); l.className='chk';
      c.type='checkbox'; c.checked=ligado; c.onchange=()=>{ ao(c.checked); pede(); };
      t.textContent=rotulo; t.title=rotulo; l.append(c); if(amostra) l.append(amostra); l.append(t); pai.append(l); return l;
    };
    const quadro=cor=>{ const i=document.createElement('i'); i.className='q'; i.style.background=cor; return i; };
    const traco=(cor,tracejado)=>{ const i=document.createElement('i'); i.style.borderTopColor=cor; if(tracejado) i.style.borderTopStyle='dashed'; return i; };
    if(orto) linha('Ortofoto sobre o terreno',true,quadro('linear-gradient(135deg,#3f6b3a,#9a8a62)'),v=>{ ortoLigada=v; aplicaOrto(); });
    vetores.forEach(q=>{ const v=q.v, e0=v.estilos[0]||{cor:'#222'}; q.linha=linha(v.nome,q.ligado,v.tipo==='point'?quadro(e0.cor):traco(e0.cor,e0.tracejado),x=>{ q.ligado=x; aplicaVetores(); }); });
  })();

  /* ---------- etapas ---------- */
  let partiu=false;
  function mostraEtapa(e){
    const mudou=etapa!==e;
    if(etapa&&mudou) medidas.slice().forEach(apaga);           // as medidas são da superfície da etapa em que foram feitas
    if(etapa&&mudou) $('readout').textContent='Passe o mouse ou toque no modelo';   // a cota lida era da etapa anterior
    etapa=e; const mostra=new Set((e.mostra||[]).map(String));
    /* etapa de obra: o quadro é a obra. Na do terreno a câmera fica onde está — é o "antes" da obra,
       visto do mesmo lugar; os botões Perspectiva e Planta voltam ao modelo inteiro. */
    quadro=(e.tipo==='obra'&&quadroDe(porId.get(String(e.id))))||quadroTodo;
    if(mudou&&partiu&&e.tipo==='obra') voaPara(quadro);
    for(const m of malhas){
      const s=m.userData.sup; m.visible=mostra.has(String(s.id));
      if(!m.visible) continue;
      const mapa=ocultas.get(s), masc=(e.sob!=null&&mapa&&mapa.get(String(e.sob)))||null;
      s.oculta=masc;                                    // o toque e as medidas enxergam o mesmo que a tela
      if(m.userData.mascara!==masc){ triangulos(m,masc); m.userData.mascara=masc; }
    }
    const rec=e.sob!=null?porId.get(String(e.sob)):null;
    cobAtual=rec&&mostra.has(String(rec.id))?cobertura(rec):null;
    U.uSobOn.value=cobAtual?1:0;
    if(cobAtual){ U.uSob.value=cobAtual.tex; U.uSobT.value.set(cobAtual.T[0],cobAtual.T[1],cobAtual.T[2],cobAtual.T[3]); }
    aplicaOrto(); aplicaVetores();
    for(const q of vetores) if(q.linha) q.linha.hidden=!(q.dono==null||String(e.id)===q.dono);
    $('stTit').textContent=e.titulo||e.nome; $('stTxt').textContent=e.texto||'';
    const K=$('stKpis'); K.innerHTML=''; (e.kpis||[]).forEach(q=>kpi(K,q)); K.hidden=!(e.kpis&&e.kpis.length);
    const temRampa=!!e.rampa;
    $('rampBox').hidden=!temRampa; $('rampTit').textContent=temRampa?'Cota da superfície projetada':'Legenda';
    if(temRampa){
      $('ramp').style.background='linear-gradient(90deg,'+A.RAMPA.join(',')+')';
      $('rampA').textContent=f(e.rampa[0],0)+' m'; $('rampB').textContent=f((e.rampa[0]+e.rampa[1])/2,0)+' m'; $('rampC').textContent=f(e.rampa[1],0)+' m';
    }
    const leg=$('legenda'); leg.innerHTML='';
    const item=(cor,tx)=>{ const s=document.createElement('span'), i=document.createElement('i'); i.style.background=cor; s.append(i,document.createTextNode(tx)); leg.append(s); };
    if(malhas.some(m=>m.visible&&(m.userData.sup.papel==='terreno'||m.userData.sup.obra))) item(css('--terreno')||'#D9DDD2',orto?'Terreno sem ortofoto':'Terreno');
    soltaPendente(); pede();
  }
  (function(){
    const s=$('stSeg');
    if(etapas.length<2){ s.hidden=true; }
    else etapas.forEach((e,i)=>{ const b=document.createElement('button'); b.textContent=A.rotuloCurto(e.nome); b.title=e.nome; b.dataset.i=i; b.setAttribute('aria-pressed','false'); s.appendChild(b); });
    seg([...s.children],b=>mostraEtapa(etapas[+b.dataset.i]));
  })();

  /* ---------- vista ---------- */
  let emPlanta=false;
  seg([$('vPersp'),$('vTopo')],b=>{ emPlanta=b.id==='vTopo'; (emPlanta?planta:persp)(); });
  seg([...$('veSeg').children],b=>{
    const v0=VE; VE=+b.dataset.ve||1; raiz.scale.y=VE;
    const dy=ctl.target.y*(VE/v0-1); ctl.target.y+=dy; cam.position.y+=dy; ctl.update(); pede();
  });

  /* ---------- toque → ponto do terreno ---------- */
  const raio=new THREE.Raycaster();
  function tocaEm(clientX,clientY){
    const r=tela.getBoundingClientRect();
    raio.setFromCamera(new THREE.Vector2(((clientX-r.left)/r.width)*2-1,-((clientY-r.top)/r.height)*2+1),cam);
    const o=raio.ray.origin, d=raio.ray.direction;
    const dr=[d.x,-d.z,d.y/VE], m=Math.hypot(dr[0],dr[1],dr[2])||1;
    return acerta([o.x+CX,-o.z+CY,o.y/VE+Z0],[dr[0]/m,dr[1]/m,dr[2]/m],TAM*40);
  }
  const real=p=>'E '+f(p.x+O[0],1)+'  N '+f(p.y+O[1],1)+'  cota '+f(p.z,2)+' m';
  let avisoT=0;
  function avisa(texto){ $('aviso').textContent=texto; clearTimeout(avisoT); if(texto) avisoT=setTimeout(()=>{ $('aviso').textContent=''; },4200); }

  /* ---------- medidas de inclinação ---------- */
  const CORES=['#E87722','#2563eb','#7c3aed','#059669','#e11d48','#0891b2'];
  const gMed=new THREE.Group(); raiz.add(gMed);
  let ferramenta=null, pendente=null, serie=0;
  const medidas=[];
  const DICAS={dois:['Toque no primeiro ponto do terreno.','Agora toque no segundo ponto.'],
    ponto:['Toque no ponto do terreno a medir.'], perfil:['Toque no início do perfil.','Agora toque no fim do perfil.']};
  function dica(){ $('dica').textContent=ferramenta?DICAS[ferramenta][pendente?1:0]:'Escolha uma medida e toque no modelo. As medidas são feitas sobre a malha publicada'+(celulaTexto?' ('+celulaTexto+')':'')+'.'; }
  const cels=sups.map(s=>s.celula), fino=Math.min.apply(null,cels), grosso=Math.max.apply(null,cels), nc2=v=>f(v,v<1?2:1);
  const celulaTexto=grosso-fino>1e-6?'célula de '+nc2(fino)+' a '+nc2(grosso)+' m':'célula de '+nc2(fino)+' m';
  function escolhe(qual){
    ferramenta=ferramenta===qual?null:qual; soltaPendente();
    [...$('medSeg').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.med===ferramenta?'true':'false'));
    palco.classList.toggle('medindo',!!ferramenta); dica();
    if(ferramenta&&foraDaVista(palco)){ rola(palco); avisa(DICAS[ferramenta][0]); }
  }
  /* Em tela estreita (telefone, tablet em pé) o painel fica ABAIXO do modelo: quem escolhe a medida
     lá embaixo é levado de volta ao modelo, e o resultado é dito ali mesmo — o card fica no painel. */
  function foraDaVista(el){
    const c=el.closest('.body'); if(!c) return false;
    const r=el.getBoundingClientRect(), q=c.getBoundingClientRect();
    return r.top<q.top-8||r.bottom>q.bottom+8;
  }
  function rola(el){ try{ el.scrollIntoView({block:'start',behavior:'smooth'}); }catch(e){ try{ el.scrollIntoView(); }catch(_){} } }
  function anuncia(m,texto){
    if(!m.el||!foraDaVista(m.el)) return;
    /* duas colunas: o modelo fica preso no alto e o painel rola sozinho até o card novo */
    if(getComputedStyle(palco).position==='sticky'){ try{ m.el.scrollIntoView({block:'nearest',behavior:'smooth'}); }catch(e){} return; }
    avisa(texto+' — o card da medida está abaixo do modelo.');
  }
  function soltaPendente(){ if(pendente){ gMed.remove(pendente.marca); pendente=null; pede(); } }
  [...$('medSeg').children].forEach(b=>b.onclick=()=>escolhe(b.dataset.med));
  function marca(p,cor){
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([p.x-CX,p.z-Z0,-(p.y-CY)]),3));
    const m=new THREE.Points(g,new THREE.PointsMaterial({color:cor,size:13,sizeAttenuation:false,map:bolinha(),alphaTest:0.5,transparent:true,depthTest:false}));
    m.renderOrder=20; return m;
  }
  function fita(pts,cor,larg){
    let o=L3?L3.create(THREE,pts,{color:cor,width:larg||3,dash:'',opacity:1}):null;
    if(!o){ const g=new THREE.BufferGeometry().setFromPoints(pts); o=new THREE.Line(g,new THREE.LineBasicMaterial({color:cor})); }
    o.material.depthTest=false; o.renderOrder=19; return o;
  }
  function cartao(m){
    const d=document.createElement('div'); d.className='med';
    const h=document.createElement('h4'), i=document.createElement('i'), t=document.createElement('span'), x=document.createElement('button');
    i.style.background=m.cor; t.textContent=m.titulo; x.textContent='×'; x.title='Apagar esta medida'; x.setAttribute('aria-label','Apagar esta medida');
    x.onclick=()=>apaga(m); h.append(i,t,x); d.append(h); m.el=d;
    $('medidas').prepend(d); $('limpa').hidden=false; return d;
  }
  const par=(d,k,v,largo)=>{ const r=document.createElement('div'), a=document.createElement('span'), b=document.createElement('span'); r.className='r'+(largo?' largo':''); a.textContent=k; b.textContent=v; r.append(a,b); d.append(r); };
  const grande=(d,valor,resto)=>{ const g=document.createElement('div'), s=document.createElement('small'); g.className='big'; g.textContent=valor+' '; s.textContent=resto; g.append(s); d.append(g); };
  function apaga(m){
    m.objs.forEach(o=>{ gMed.remove(o); if(o.geometry) o.geometry.dispose(); }); m.el.remove();
    medidas.splice(medidas.indexOf(m),1); if(!medidas.length) $('limpa').hidden=true; pede();
  }
  $('limpa').onclick=()=>{ medidas.slice().forEach(apaga); soltaPendente(); };
  const sinal=v=>(v>0?'+':v<0?'−':'')+f(Math.abs(v),2);
  function medeDois(a,b,cor){
    const r=C.doisPontos(a,b), m={titulo:'Inclinação entre dois pontos',cor,objs:[marca(a,cor),marca(b,cor),fita([P3(a.x,a.y,a.z),P3(b.x,b.y,b.z)],cor,3)]};
    m.objs.forEach(o=>gMed.add(o)); medidas.push(m);
    const d=cartao(m);
    grande(d,f(Math.abs(r.pct),1)+' %','· '+f(r.graus,1)+'° · '+C.talude(r.razao)+(r.dh>1e-9?(r.sobe?' · subindo':r.dv<0?' · descendo':''):''));
    par(d,'Desnível',sinal(r.dv)+' m'); par(d,'Distância horizontal',f(r.dh,2)+' m'); par(d,'Distância inclinada',f(r.d3,2)+' m'); par(d,'Rumo de A para B',C.rumo(r.azimute));
    par(d,'Ponto A',real(a),true); par(d,'Ponto B',real(b),true); m.dados=r;
    anuncia(m,f(Math.abs(r.pct),1)+' % · '+f(r.graus,1)+'°');
  }
  function medePonto(p,cor){
    const r=C.inclinacaoEm(p.sup,p.x,p.y); if(!r){ avisa('Não há malha suficiente em volta deste ponto para medir a inclinação.'); return; }
    const m={titulo:'Inclinação no ponto',cor,objs:[marca(p,cor)]};
    if(r.caimento!=null){
      /* seta de caimento: três células morro abaixo, pousada no terreno */
      const az=r.caimento*Math.PI/180, L=3*p.sup.celula, pts=[];
      for(let i=0;i<=6;i++){ const x=p.x+Math.sin(az)*L*i/6, y=p.y+Math.cos(az)*L*i/6, z=C.alturaEm(p.sup,x,y); if(z===z) pts.push(P3(x,y,z)); }
      if(pts.length>1) m.objs.push(fita(pts,cor,4));
    }
    m.objs.forEach(o=>gMed.add(o)); medidas.push(m);
    const d=cartao(m);
    grande(d,f(r.graus,1)+'°','· '+f(r.pct,1)+' % · '+C.talude(r.razao));
    par(d,'Cai para',C.rumo(r.caimento)); par(d,'Superfície',p.sup.nome,true); par(d,'Ponto',real(p),true);
    const o=document.createElement('p'); o.className='p';
    o.textContent=r.metodo==='3x3'?'Média das células vizinhas (3 × 3), com célula de '+f(p.sup.celula,2)+' m.':'Inclinação da face tocada (borda da malha).';
    d.append(o); m.dados=r;
    anuncia(m,f(r.graus,1)+'° · '+f(r.pct,1)+' %');
  }
  function medePerfil(a,b,cor){
    const r=C.perfil(supsVisiveis(),a,b,1600); if(!r||!r.series.length){ avisa('Não há terreno entre esses dois pontos.'); return; }
    const pts=[]; for(let i=0;i<r.d.length;i+=Math.max(1,Math.floor(r.d.length/400))){
      const t=r.d[i]/r.dh, x=a.x+(b.x-a.x)*t, y=a.y+(b.y-a.y)*t, top=topoDaEtapa(x,y); if(top) pts.push(P3(x,y,top.z));
    }
    const m={titulo:'Perfil entre dois pontos',cor,objs:[marca(a,cor),marca(b,cor)]}; if(pts.length>1) m.objs.push(fita(pts,cor,3));
    m.objs.forEach(o=>gMed.add(o)); medidas.push(m);
    const d=cartao(m), cv=document.createElement('canvas'); d.append(cv);
    par(d,'Comprimento',f(r.dh,2)+' m');
    r.series.forEach(s=>{
      par(d,s.nome+' — desnível',sinal(s.desnivel)+' m',true);
      par(d,'inclinação média',s.mediaPct==null?'—':f(Math.abs(s.mediaPct),1)+' % · '+f(s.mediaGraus,1)+'°');
      par(d,'inclinação máxima',s.maxPct==null?'—':f(s.maxPct,1)+' % · '+f(s.maxGraus,1)+'°');
    });
    const o=document.createElement('p'); o.className='p'; o.textContent='A máxima é medida em trechos de uma célula da malha publicada. Escalas horizontal e vertical do gráfico são diferentes.';
    d.append(o); m.dados=r; m.cv=cv; requestAnimationFrame(()=>grafico(m));
    anuncia(m,'Perfil de '+f(r.dh,1)+' m');
  }
  function grafico(m){
    const cv=m.cv, r=m.dados; if(!cv||!cv.isConnected) return;
    const k=Math.min(2,window.devicePixelRatio||1), w=cv.clientWidth||260, h=cv.clientHeight||124; cv.width=Math.round(w*k); cv.height=Math.round(h*k);
    const x=cv.getContext('2d'); x.setTransform(k,0,0,k,0,0); x.clearRect(0,0,w,h);
    let zmin=Infinity, zmax=-Infinity; r.series.forEach(s=>{ zmin=Math.min(zmin,s.zmin); zmax=Math.max(zmax,s.zmax); });
    if(zmax-zmin<0.5){ const c=(zmin+zmax)/2; zmin=c-0.25; zmax=c+0.25; }
    const e=44, t=8, dW=w-e-8, dH=h-t-18, X=d=>e+d/r.dh*dW, Y=z=>t+(zmax-z)/(zmax-zmin)*dH;
    x.font='10px "IBM Plex Mono",ui-monospace,Menlo,monospace'; x.fillStyle=css('--muted'); x.strokeStyle=css('--line'); x.lineWidth=1;
    x.strokeRect(e,t,dW,dH); x.textAlign='right'; x.textBaseline='middle';
    x.fillText(f(zmax,1),e-4,t+4); x.fillText(f(zmin,1),e-4,t+dH-4); x.textAlign='left'; x.textBaseline='top'; x.fillText('0',e,t+dH+4);
    x.textAlign='right'; x.fillText(f(r.dh,1)+' m',e+dW,t+dH+4);
    r.series.forEach(s=>{
      x.beginPath(); let solto=true;
      for(let i=0;i<r.d.length;i++){ const z=s.z[i]; if(z!==z){ solto=true; continue; } if(solto) x.moveTo(X(r.d[i]),Y(z)); else x.lineTo(X(r.d[i]),Y(z)); solto=false; }
      x.lineWidth=2; x.strokeStyle=s.papel==='terreno'?css('--muted'):m.cor; x.setLineDash(s.papel==='terreno'?[5,3]:[]); x.stroke(); x.setLineDash([]);
    });
  }
  function toque(e){
    const p=tocaEm(e.clientX,e.clientY);
    if(!p){ if(ferramenta) avisa('Toque em cima do modelo.'); return; }
    $('readout').textContent=real(p);
    if(!ferramenta) return;
    const cor=CORES[serie%CORES.length];
    if(ferramenta==='ponto'){ medePonto(p,cor); serie++; }
    else if(!pendente){ pendente={p,marca:marca(p,cor)}; gMed.add(pendente.marca); }
    else{
      const a=pendente.p; gMed.remove(pendente.marca); pendente=null;
      if(Math.hypot(p.x-a.x,p.y-a.y)<1e-6&&Math.abs(p.z-a.z)<1e-6){ avisa('Os dois pontos são o mesmo. Toque noutro lugar.'); }
      else{ (ferramenta==='dois'?medeDois:medePerfil)(a,p,cor); serie++; }
    }
    dica(); pede();
  }
  /* toque curto e parado = ler a cota ou medir; arrastar = girar (quem cuida é o controle de órbita) */
  let desce=null;
  tela.addEventListener('pointerdown',e=>{ desce={x:e.clientX,y:e.clientY,t:performance.now(),id:e.pointerId,b:e.button}; });
  tela.addEventListener('pointerup',e=>{
    const d=desce; desce=null;
    if(!d||d.id!==e.pointerId||d.b!==0) return;
    if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<=7&&performance.now()-d.t<700) toque(e);
  });
  let ultimaLeitura=0;
  tela.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'||e.buttons) return;
    const agora=performance.now(); if(agora-ultimaLeitura<70) return; ultimaLeitura=agora;
    const p=tocaEm(e.clientX,e.clientY); $('readout').textContent=p?real(p):'Passe o mouse ou toque no modelo';
  });

  /* ---------- tema: o terreno neutro acompanha ---------- */
  function retema(){
    corTerreno=hex(css('--terreno')||'#D9DDD2');
    for(const m of malhas){ const a=m.geometry.getAttribute('color'); pinta(m.userData.sup,a.array); a.needsUpdate=true; }
    medidas.forEach(m=>{ if(m.cv) grafico(m); }); if(etapa) mostraEtapa(etapa); pede();
  }

  /* ---------- partida ---------- */
  if(window.ResizeObserver) new ResizeObserver(ajusta).observe(palco); else window.addEventListener('resize',ajusta);
  const inicial=Math.max(0,etapas.findIndex(e=>e.tipo==='obra'));
  if(etapas.length>1) $('stSeg').children[inicial].setAttribute('aria-pressed','true');
  mostraEtapa(etapas[inicial]); ajusta(); dica(); persp(); partiu=true;
  return {ajusta, retema, sups, etapas, malhas, vetores, medidas, tocaEm, escolhe, mostraEtapa, camera, real, coberto, topoDaEtapa, acerta,
    estado:()=>({etapa:etapa&&etapa.id, ferramenta, pendente:!!pendente, exagero:VE, planta:emPlanta, orto:!!orto&&ortoLigada, vetores:vetores.map(q=>!!(q.g&&q.g.visible)), alvo:[+(ctl.target.x+CX).toFixed(1),+(CY-ctl.target.z).toFixed(1),+(ctl.target.y/VE+Z0).toFixed(1)], distancia:+cam.position.distanceTo(ctl.target).toFixed(1), recorteNaTela:cobAtual?{id:String(cobAtual.rec.id),w:cobAtual.w,h:cobAtual.h,k:cobAtual.k}:null,
      visiveis:malhas.filter(m=>m.visible).map(m=>String(m.userData.sup.id)), triangulos:malhas.map(m=>m.visible&&m.geometry.index?m.geometry.index.count/3:0),
      comFoto:malhas.map(m=>m.visible&&m.userData.comOrto?m.geometry.groups[0].count/3:0),
      medidas:medidas.map(m=>({titulo:m.titulo, dados:m.dados&&!m.dados.d?m.dados:null}))})};
}

$('tema').onclick=()=>{ raizEl.dataset.theme=escuro()?'light':'dark'; if(V) V.retema(); };
if(window.matchMedia) try{ window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{ if(V&&!raizEl.dataset.theme) V.retema(); }); }catch(e){}

const inicio=slides.findIndex(s=>'#'+s.id===location.hash);
vai(inicio>=0?inicio:0,false);
/* para testes e para quem quiser conferir os números pelo console */
window.GeoMineApresentacao={dados:D, vai, slides:()=>slides.map(s=>s.id), atual:()=>slides[cur].id, get modelo(){ return V||null; }};
})();
