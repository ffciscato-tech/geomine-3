/* GeoMine — GEOMEC: desenho da seção (materiais, água, cargas, superfícies de ruptura, fatias).
   Sempre em escala 1:1 (horizontal = vertical): só assim um círculo de ruptura é um círculo. */
(function(root){
  'use strict';
  const GM=root.GeoMineGeomecInterno;
  const lerp=GM.lerp;
  const fmt=(v,d)=>Number(v).toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
  GM.fmt=fmt;

  GM.tema=claro=>claro?{fundo:'#f4f7fa', papel:'#ffffff', tinta:'#1c2733', fraca:'#5d6f80', grade:'#d5dee6', terreno:'#1f2a36', agua:'#1769c2', aguaArea:'rgba(23,105,194,.13)',
      lamina:'rgba(23,105,194,.38)', contorno:'rgba(20,30,40,.45)', entrada:'#1e8e3e', saida:'#c2410c', empuxo:'#7c3aed', painel:'rgba(255,255,255,.92)', alfa:.92}
    :{fundo:'#07101a', papel:'#0b1622', tinta:'#e6edf5', fraca:'#93a4b5', grade:'#1d2c3b', terreno:'#f1f5f9', agua:'#5aa9f0', aguaArea:'rgba(90,169,240,.16)',
      lamina:'rgba(90,169,240,.40)', contorno:'rgba(235,242,250,.42)', entrada:'#4ade80', saida:'#fb923c', empuxo:'#c4b5fd', painel:'rgba(11,22,34,.90)', alfa:.80};

  /* Vista: x0 e z1 são o canto superior esquerdo em metros; esc = pixels por metro. */
  // O arco nominal pode alcançar a base ou a rocha impenetrável. Nesses trechos
  // a superfície efetiva acompanha o piso do modelo, como na montagem das fatias.
  function tracadorDeArcos(sec,faixas,v){
    const rocha=sec.camadas.findIndex(c=>sec.materiais[c.mat]?.modelo==='rocha');
    const topo=rocha>0?faixas.X.map((x,i)=>[x,faixas.tops[rocha][i]]):null;
    const base=faixas.base, piso=x=>topo?Math.max(base,lerp(topo,x)):base;
    const X=x=>(x-v.x0)*v.esc, Y=z=>(v.z1-z)*v.esc;
    let estacas=[];
    if(topo){
      const xs=new Set(faixas.X), ini=faixas.X[0], fim=faixas.X.at(-1);
      const n=Math.max(1,Math.ceil((fim-ini)*v.esc/2));
      for(let i=1;i<n;i++) xs.add(ini+(fim-ini)*i/n);
      estacas=Array.from(xs).sort((a,b)=>a-b).map(x=>[x,piso(x)]);
    }
    function traca(ctx,xe,xs,xc,zc,r){
      const a=Math.min(xe,xs), b=Math.max(xe,xs);
      const ang=x=>Math.acos(Math.max(-1,Math.min(1,(x-xc)/r)));
      const arco=(lo,hi)=>ctx.arc(X(xc),Y(zc),r*v.esc,ang(lo),ang(hi),true);
      const z=x=>zc-Math.sqrt(Math.max(0,r*r-(x-xc)*(x-xc)));
      if(!topo){
        if(z(Math.max(a,Math.min(b,xc)))>=base){ arco(a,b); return; }
        // Divisão exata nos encontros do círculo com o piso horizontal.
        const dx=zc>base?Math.sqrt(Math.max(0,r*r-(zc-base)*(zc-base))):Infinity;
        const ini=Math.max(a,xc-dx), fim=Math.min(b,xc+dx), y=Y(base);
        if(a<ini) arco(a,ini); else ctx.moveTo(X(ini),y);
        ctx.lineTo(X(fim),y);
        if(fim<b) arco(fim,b);
        return;
      }
      ctx.moveTo(X(a),Y(Math.max(piso(a),z(a))));
      let lo=0,hi=estacas.length;
      while(lo<hi){ const m=Math.floor((lo+hi)/2); if(estacas[m][0]<=a) lo=m+1; else hi=m; }
      for(let i=lo;i<estacas.length&&estacas[i][0]<b;i++){
        const [x,p]=estacas[i]; ctx.lineTo(X(x),Y(Math.max(p,z(x))));
      }
      ctx.lineTo(X(b),Y(Math.max(piso(b),z(b))));
    }
    return {traca,piso};
  }

  GM.corBuscaPerfil='#507385';
  GM.enquadra=(sec,w,h,res,margens)=>{
    const L=GM.limites(sec), m=Object.assign({e:54, d:18, c:26, b:34},margens||{});
    let z1=L.z1, x0=L.x0, x1=L.x1, z0=L.z0;
    const c=res&&res.critica;
    if(m.incluirCentro&&c?.sup?.tipo==='circulo'&&[c.sup.xc,c.sup.zc].every(Number.isFinite)){
      x0=Math.min(x0,c.sup.xc); x1=Math.max(x1,c.sup.xc);
      z0=Math.min(z0,c.sup.zc); z1=Math.max(z1,c.sup.zc);
    }else if(c&&c.sup&&c.sup.tipo==='circulo'&&Number.isFinite(c.sup.zc)){
      /* o centro do círculo crítico entra no quadro quando não fica longe demais */
      const alt=L.z1-L.z0, extra=Math.min(c.sup.zc-L.z1,alt*0.9);
      if(extra>0) z1=L.z1+extra;
    } else z1+=0.08*(L.z1-L.z0);
    const esc=Math.min((w-m.e-m.d)/Math.max(1e-6,x1-x0),(h-m.c-m.b)/Math.max(1e-6,z1-z0));
    const sobraX=(w-m.e-m.d)-(x1-x0)*esc, sobraZ=(h-m.c-m.b)-(z1-z0)*esc;
    return {x0:x0-(m.e+sobraX/2)/esc, z1:z1+(m.c+sobraZ/2)/esc, esc};
  };
  GM.tela=(v,x,z)=>[(x-v.x0)*v.esc,(v.z1-z)*v.esc];
  GM.mundo=(v,px,py)=>[v.x0+px/v.esc, v.z1-py/v.esc];
  /* Círculo que passa por dois pontos do terreno com flecha s·corda (mesma regra do motor). */
  /* Flecha máxima (em fração da corda) para o arco continuar descendo desde a entrada: além
     dela o centro ficaria abaixo do ponto de entrada e a superfície entraria em balanço. */
  GM.flechaMax=(sec,xe,xs)=>{
    const ze=lerp(sec.terreno,xe), zs=lerp(sec.terreno,xs), dx=Math.abs(xs-xe), dz=Math.abs(ze-zs);
    if(!(dx>1e-6)) return 0.02;
    const t=dz/dx;
    return Math.max(0.03,Math.min(0.5,0.97*(Math.sqrt(1+t*t)-t)/2));
  };
  GM.circuloES=(sec,xe,xs,s)=>{
    const ze=lerp(sec.terreno,xe), zs=lerp(sec.terreno,xs);
    let ax=xe, az=ze, bx=xs, bz=zs;
    if(ax>bx){ ax=xs; az=zs; bx=xe; bz=ze; }
    const dx=bx-ax, dz=bz-az, L=Math.hypot(dx,dz);
    if(!(dx>1e-6)||!(s>0)) return null;
    const fl=s*L, r=(L*L/4+fl*fl)/(2*fl), nx=dz/L, nz=-dx/L;
    const xc=(ax+bx)/2-nx*(r-fl), zc=(az+bz)/2-nz*(r-fl);
    return {tipo:'circulo', xc, zc, r, fundo:[(ax+bx)/2+nx*fl,(az+bz)/2+nz*fl], pe:[xe,ze], ps:[xs,zs]};
  };

  function passo(span,alvo){
    const bruto=span/Math.max(1,alvo), p=Math.pow(10,Math.floor(Math.log10(bruto))), r=bruto/p;
    return (r<1.5?1:r<3.5?2:r<7.5?5:10)*p;
  }
  GM.passo=passo;

  /* Desenho completo. op: {claro, mapa, fatias, empuxo, sel, faixas, manual, manualRes, editaNA,
     legenda, titulo, limpo (exportação)} */
  GM.desenhaSecao=(ctx,w,h,sec,res,v,op)=>{
    op=op||{};
    const T=GM.tema(op.limpo||!!op.claro), X=(x)=>(x-v.x0)*v.esc, Y=(z)=>(v.z1-z)*v.esc;
    ctx.save();
    ctx.fillStyle=op.limpo?'#ffffff':T.fundo; ctx.fillRect(0,0,w,h);
    ctx.lineJoin='round'; ctx.lineCap='round';
    const F=GM.faixas(sec), L=GM.limites(sec), adm=GM.admEfetivo?GM.admEfetivo(sec):GM.num(sec.fsAdm,1.5);

    /* grade e eixos */
    const [mx0,mz1]=GM.mundo(v,0,0), [mx1,mz0]=GM.mundo(v,w,h), px=passo(mx1-mx0,w/90), pz=passo(mz1-mz0,h/55);
    ctx.font='11px Signika, system-ui, sans-serif'; ctx.lineWidth=1;
    ctx.strokeStyle=T.grade; ctx.fillStyle=T.fraca;
    ctx.beginPath();
    for(let x=Math.ceil(mx0/px)*px;x<=mx1;x+=px){ ctx.moveTo(X(x)+.5,0); ctx.lineTo(X(x)+.5,h); }
    for(let z=Math.ceil(mz0/pz)*pz;z<=mz1;z+=pz){ ctx.moveTo(0,Y(z)+.5); ctx.lineTo(w,Y(z)+.5); }
    ctx.stroke();

    /* camadas */
    const nx=F.X.length;
    for(let k=0;k<sec.camadas.length;k++){
      const m=sec.materiais[sec.camadas[k].mat]||{}, topo=F.tops[k], fundo=k<sec.camadas.length-1?F.tops[k+1]:null;
      ctx.beginPath();
      for(let i=0;i<nx;i++){ const p=[X(F.X[i]),Y(topo[i])]; if(i) ctx.lineTo(p[0],p[1]); else ctx.moveTo(p[0],p[1]); }
      for(let i=nx-1;i>=0;i--) ctx.lineTo(X(F.X[i]),Y(fundo?fundo[i]:F.base));
      ctx.closePath();
      ctx.globalAlpha=T.alfa; ctx.fillStyle=m.cor||GM.CORES[k%GM.CORES.length]; ctx.fill(); ctx.globalAlpha=1;
      if(m.modelo==='rocha'){
        /* rocha impenetrável: hachura em diagonal */
        ctx.save(); ctx.clip(); ctx.strokeStyle=T.contorno; ctx.lineWidth=1; ctx.beginPath();
        for(let q=-h;q<w+h;q+=9){ ctx.moveTo(q,h); ctx.lineTo(q+h,0); }
        ctx.stroke(); ctx.restore();
      }
      if(k>0){
        ctx.strokeStyle=T.contorno; ctx.lineWidth=1; ctx.beginPath();
        for(let i=0;i<nx;i++){ const p=[X(F.X[i]),Y(topo[i])]; if(i) ctx.lineTo(p[0],p[1]); else ctx.moveTo(p[0],p[1]); }
        ctx.stroke();
      }
    }
    /* base do modelo */
    ctx.strokeStyle=T.contorno; ctx.setLineDash([6,4]); ctx.beginPath(); ctx.moveTo(X(L.x0),Y(F.base)); ctx.lineTo(X(L.x1),Y(F.base)); ctx.stroke(); ctx.setLineDash([]);

    /* água */
    /* a linha da condição em cálculo (NA desenhado, crítico, saturado…); editando, a desenhada */
    const desenhada=sec.agua&&sec.agua.modo==='linha'&&sec.agua.linha.length>1?sec.agua.linha.slice().sort((a,b)=>a[0]-b[0]):null;
    const condW=op.condicao||(GM.condicaoEfetiva?GM.condicaoEfetiva(sec):'desenhado'), agua=op.editaNA||!GM.linhaCondicao?desenhada:GM.linhaCondicao(sec,condW);
    if(desenhada&&agua!==desenhada&&!op.editaNA){
      ctx.strokeStyle=T.agua; ctx.lineWidth=1.2; ctx.setLineDash([5,4]); ctx.globalAlpha=.75; ctx.beginPath();
      desenhada.forEach((p,i)=>{ if(i) ctx.lineTo(X(p[0]),Y(p[1])); else ctx.moveTo(X(p[0]),Y(p[1])); });
      ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha=1;
    }
    if(agua){
      const zw=F.X.map(x=>lerp(agua,x));
      ctx.beginPath();                                         /* solo abaixo do NA */
      for(let i=0;i<nx;i++){ const z=Math.min(zw[i],F.tops[0][i]); if(i) ctx.lineTo(X(F.X[i]),Y(z)); else ctx.moveTo(X(F.X[i]),Y(z)); }
      ctx.lineTo(X(F.X[nx-1]),Y(F.base)); ctx.lineTo(X(F.X[0]),Y(F.base)); ctx.closePath();
      ctx.fillStyle=T.aguaArea; ctx.fill();
      ctx.beginPath();                                         /* lâmina sobre o terreno */
      for(let i=0;i<nx;i++){ const z=Math.max(zw[i],F.tops[0][i]); if(i) ctx.lineTo(X(F.X[i]),Y(z)); else ctx.moveTo(X(F.X[i]),Y(z)); }
      for(let i=nx-1;i>=0;i--) ctx.lineTo(X(F.X[i]),Y(F.tops[0][i]));
      ctx.closePath(); ctx.fillStyle=T.lamina; ctx.fill();
      ctx.strokeStyle=T.agua; ctx.lineWidth=2; ctx.beginPath();
      agua.forEach((p,i)=>{ if(i) ctx.lineTo(X(p[0]),Y(p[1])); else ctx.moveTo(X(p[0]),Y(p[1])); });
      ctx.stroke();
      /* marca ▽ do nível d'água */
      const im=Math.floor(agua.length/2), pm=agua.length>2?agua[im]:[(agua[0][0]+agua[1][0])/2,(agua[0][1]+agua[1][1])/2], ax=X(pm[0]), ay=Y(pm[1]);
      ctx.fillStyle=T.agua; ctx.beginPath(); ctx.moveTo(ax-6,ay-11); ctx.lineTo(ax+6,ay-11); ctx.lineTo(ax,ay-2); ctx.closePath(); ctx.fill();
      ctx.fillText(op.editaNA||condW==='desenhado'?'NA':condW==='critico'?'NA crítico':'NA (saturado)',ax+9,ay-4);
    }

    /* terreno */
    ctx.strokeStyle=T.terreno; ctx.lineWidth=2.2; ctx.beginPath();
    sec.terreno.forEach((p,i)=>{ if(i) ctx.lineTo(X(p[0]),Y(p[1])); else ctx.moveTo(X(p[0]),Y(p[1])); });
    ctx.stroke();

    /* cargas */
    for(const q of sec.cargas||[]){
      const x1=GM.num(q.x1,NaN), x2=GM.num(q.x2,NaN), qq=GM.num(q.q,0);
      if(!Number.isFinite(x1)||!Number.isFinite(x2)||!qq) continue;
      const a=Math.min(x1,x2), b=Math.max(x1,x2), n=Math.max(2,Math.min(14,Math.round((b-a)*v.esc/22)));
      ctx.strokeStyle=ctx.fillStyle='#b91c1c'; ctx.lineWidth=1.4; ctx.beginPath();
      for(let i=0;i<=n;i++){
        const x=a+(b-a)*i/n, yb=Y(lerp(sec.terreno,x))-2, yt=yb-22;
        ctx.moveTo(X(x),yt); ctx.lineTo(X(x),yb); ctx.moveTo(X(x)-3,yb-6); ctx.lineTo(X(x),yb); ctx.lineTo(X(x)+3,yb-6);
        if(i===0) ctx.moveTo(X(x),yt);
      }
      ctx.stroke();
      ctx.beginPath(); for(let i=0;i<=n;i++){ const x=a+(b-a)*i/n, yt=Y(lerp(sec.terreno,x))-24; if(i) ctx.lineTo(X(x),yt); else ctx.moveTo(X(x),yt); } ctx.stroke();
      ctx.fillText(fmt(qq,0)+' kPa',X((a+b)/2)-18,Y(lerp(sec.terreno,(a+b)/2))-30);
      /* a carga é de arrastar na figura (print IMG_0269, 23/11/2026): alça em cada ponta */
      if(op.alcasCarga){
        for(const x of [x1,x2]){ const yy=Y(lerp(sec.terreno,x))-13; ctx.beginPath(); ctx.arc(X(x),yy,5,0,Math.PI*2); ctx.fillStyle='#fff'; ctx.fill(); ctx.lineWidth=2; ctx.strokeStyle='#b91c1c'; ctx.stroke(); }
        ctx.fillStyle='#b91c1c';
      }
    }

    /* O desenho interativo prioriza as menores margens de segurança. A exportação
       compõe todas as tentativas registradas em uma camada translúcida, sob a ruptura. */
    const b=res&&res.busca;
    const arcoPerfil=op.compacto&&(b?.tentativas?.length||op.rupturaSalva)?tracadorDeArcos(sec,F,v):null;
    if(op.mapa&&b?.tentativas?.length){
      const Tt=b.tentativas, total=Math.floor(Tt.length/7);
      let indices, fmin, pincel=ctx, camada;
      if(op.compacto){
        camada=document.createElement('canvas');
        const escala=Math.hypot(ctx.getTransform().a,ctx.getTransform().b);
        camada.width=Math.max(1,Math.ceil(w*escala)); camada.height=Math.max(1,Math.ceil(h*escala));
        pincel=camada.getContext('2d'); pincel.scale(camada.width/w,camada.height/h);
        pincel.strokeStyle=GM.corBuscaPerfil; pincel.lineWidth=.55; pincel.globalAlpha=.38;
      }else{
        indices=Array.from({length:total},(_,i)=>i).sort((p,q)=>Tt[7*p+5]-Tt[7*q+5]);
        fmin=Tt[7*indices[0]+5];
        indices=indices.slice(0,op.mapaMax||420).reverse();
        pincel.lineWidth=1;
      }
      const n=indices?indices.length:total;
      for(let j=0;j<n;j++){
        const k=7*(indices?indices[j]:j), xe=Tt[k], xs=Tt[k+1], xc=Tt[k+2], zc=Tt[k+3], raio=Tt[k+4];
        if(!(raio>0)) continue;
        pincel.beginPath();
        if(indices){
          const a1=Math.atan2(zc-lerp(sec.terreno,xe),xe-xc), a2=Math.atan2(zc-lerp(sec.terreno,xs),xs-xc);
          pincel.strokeStyle=GM.corFS(Tt[k+5],adm);
          pincel.globalAlpha=Math.max(.10,.55-.45*Math.min(1,(Tt[k+5]-fmin)/Math.max(.15,.5*fmin)));
          pincel.arc(X(xc),Y(zc),raio*v.esc,Math.min(a1,a2),Math.max(a1,a2));
        }else{
          arcoPerfil.traca(pincel,b.entradasEfetivas?.[j]??xe,xs,xc,zc,raio);
        }
        pincel.stroke();
      }
      if(camada){
        ctx.globalAlpha=.42; ctx.drawImage(camada,0,0,w,h); camada.width=camada.height=1;
      }
      ctx.globalAlpha=1;
    }

    /* Faixas de entrada e saída da busca — SÓ as definidas à mão, que são alças de arrastar.
       Na busca automática ("toda a seção") elas não dizem nada: eram duas linhas, verde e laranja,
       acompanhando o terreno de ponta a ponta, sem nome e sem legenda. O usuário perguntou duas
       vezes o que eram (23/11 e 25/11/2026, print IMG_0285: "por que essas linhas?") e mandou tirar. */
    const fx=op.faixas||null;
    if(fx&&!op.limpo){
      for(const [nome,rg,cor] of [['entrada',fx.entrada,T.entrada],['saída',fx.saida,T.saida]]){
        if(!rg) continue;
        const a=Math.min(rg[0],rg[1]), c2=Math.max(rg[0],rg[1]), n=Math.max(2,Math.round((c2-a)*v.esc/8));
        ctx.strokeStyle=cor; ctx.lineWidth=4; ctx.globalAlpha=.9; ctx.beginPath();
        for(let i=0;i<=n;i++){ const x=a+(c2-a)*i/n, y=Y(lerp(sec.terreno,x))-(nome==='entrada'?5:9); if(i) ctx.lineTo(X(x),y); else ctx.moveTo(X(x),y); }
        ctx.stroke(); ctx.globalAlpha=1;
        ctx.fillStyle=cor;
        for(const x of [a,c2]){ ctx.beginPath(); ctx.arc(X(x),Y(lerp(sec.terreno,x))-(nome==='entrada'?5:9),7,0,7); ctx.fill(); }
        ctx.fillText(nome,X((a+c2)/2)-16,Y(lerp(sec.terreno,(a+c2)/2))-18);
      }
    }

    /* superfície crítica (ou a manual, quando ligada) */
    const an=op.manual?op.manualRes:(res&&res.critica);
    const desenhaMassa=(an,destaque)=>{
      if(!an||!an.ok||!an.fatias||!an.fatias.length) return;
      const fa=an.fatias, cor=GM.corFS(an.FS,adm);
      ctx.beginPath(); ctx.moveTo(X(fa[0].xl),Y(fa[0].zgl));
      for(const f of fa) ctx.lineTo(X(f.xr),Y(f.zgr));
      for(let i=fa.length-1;i>=0;i--){ ctx.lineTo(X(fa[i].xr),Y(fa[i].zbr)); ctx.lineTo(X(fa[i].xl),Y(fa[i].zbl)); }
      ctx.closePath(); ctx.fillStyle=cor; ctx.globalAlpha=destaque?.30:.16; ctx.fill(); ctx.globalAlpha=1;
      if(op.fatias!==false&&destaque){
        const larguraMassa=Math.abs(X(fa[fa.length-1].xr)-X(fa[0].xl));
        ctx.strokeStyle=T.contorno; ctx.lineWidth=op.compacto?.55:1; ctx.beginPath();
        if(op.compacto) ctx.globalAlpha=Math.min(.8,Math.max(.15,larguraMassa/fa.length));
        const salto=op.compacto?1:Math.max(1,Math.ceil(fa.length/Math.max(8,larguraMassa/5)));
        for(let i=0;i<fa.length;i+=salto){ ctx.moveTo(X(fa[i].xl),Y(fa[i].zgl)); ctx.lineTo(X(fa[i].xl),Y(fa[i].zbl)); }
        ctx.stroke(); ctx.globalAlpha=1;
      }
      ctx.strokeStyle=cor; ctx.lineWidth=destaque?3:2; ctx.beginPath(); ctx.moveTo(X(fa[0].xl),Y(fa[0].zbl));
      for(const f of fa) ctx.lineTo(X(f.xr),Y(f.zbr));
      ctx.stroke();
      if(an.trinca){ ctx.strokeStyle=T.terreno; ctx.lineWidth=2; ctx.setLineDash([4,3]); ctx.beginPath(); ctx.moveTo(X(an.trinca.x),Y(an.trinca.topo)); ctx.lineTo(X(an.trinca.x),Y(an.trinca.fundo)); ctx.stroke(); ctx.setLineDash([]); }
      /* fatia selecionada */
      if(destaque&&op.sel!=null&&fa[op.sel]){
        const f=fa[op.sel];
        ctx.beginPath(); ctx.moveTo(X(f.xl),Y(f.zgl)); ctx.lineTo(X(f.xr),Y(f.zgr)); ctx.lineTo(X(f.xr),Y(f.zbr)); ctx.lineTo(X(f.xl),Y(f.zbl)); ctx.closePath();
        ctx.fillStyle=cor; ctx.globalAlpha=.55; ctx.fill(); ctx.globalAlpha=1; ctx.strokeStyle=T.tinta; ctx.lineWidth=1.5; ctx.stroke();
      }
      /* linha de empuxo */
      if(op.empuxo&&destaque){
        ctx.strokeStyle=T.empuxo; ctx.lineWidth=1.6; ctx.setLineDash([5,4]); ctx.beginPath(); let ini=true;
        for(const f of fa){ if(f.zEr==null||!Number.isFinite(f.zEr)) continue; const z=Math.max(f.zbr,Math.min(f.zgr,f.zEr)); if(ini){ ctx.moveTo(X(f.xr),Y(z)); ini=false; } else ctx.lineTo(X(f.xr),Y(z)); }
        ctx.stroke(); ctx.setLineDash([]);
      }
      if(op.compacto) return;
      /* centro, raios e o FS */
      let rot=null;
      if(an.sup.tipo==='circulo'){
        const c=[X(an.sup.xc),Y(an.sup.zc)], visivel=c[1]>-40&&c[1]<h+40&&c[0]>-40&&c[0]<w+40;
        if(visivel){
          ctx.strokeStyle=T.fraca; ctx.lineWidth=1; ctx.setLineDash([3,4]); ctx.beginPath();
          ctx.moveTo(c[0],c[1]); ctx.lineTo(X(fa[0].xl),Y(fa[0].zbl)); ctx.moveTo(c[0],c[1]); ctx.lineTo(X(fa[fa.length-1].xr),Y(fa[fa.length-1].zbr)); ctx.stroke(); ctx.setLineDash([]);
          ctx.strokeStyle=T.tinta; ctx.lineWidth=1.5; ctx.beginPath(); ctx.moveTo(c[0]-6,c[1]); ctx.lineTo(c[0]+6,c[1]); ctx.moveTo(c[0],c[1]-6); ctx.lineTo(c[0],c[1]+6); ctx.stroke();
          rot=[c[0]+10,c[1]-8];
        }
      }
      if(!rot){ const i=Math.floor(fa.length/2); rot=[X(fa[i].xl)-30,Math.max(20,Y(Math.max(fa[i].zgl,fa[i].zgr))-26)]; }
      if(destaque){
        const txt='FS = '+fmt(an.FS,3);
        ctx.font='700 17px Signika, system-ui, sans-serif';
        const tw=ctx.measureText(txt).width, bx=Math.max(4,Math.min(w-tw-18,rot[0])), by=Math.max(22,Math.min(h-8,rot[1]));
        ctx.fillStyle=T.painel; ctx.beginPath(); ctx.roundRect?ctx.roundRect(bx-6,by-18,tw+12,24,6):ctx.rect(bx-6,by-18,tw+12,24); ctx.fill();
        ctx.strokeStyle=cor; ctx.lineWidth=1.5; ctx.stroke();
        ctx.fillStyle=cor; ctx.fillText(txt,bx,by);
        ctx.font='11px Signika, system-ui, sans-serif';
      }
    };
    if(op.manual&&res&&res.critica) desenhaMassa(res.critica,false);
    desenhaMassa(an,true);
    // O projeto guarda a geometria da ruptura também quando as fatias detalhadas não estão na memória.
    if(op.rupturaSalva){
      const salvo=op.rupturaSalva, su=salvo.sup;
      ctx.save(); ctx.beginPath();
      if(Number.isFinite(su.entrada)&&Number.isFinite(su.saida)){
        const a=X(su.entrada), b=X(su.saida);
        ctx.rect(Math.min(a,b)-1,0,Math.abs(a-b)+2,h); ctx.clip();
      }
      ctx.beginPath();
      if(su.tipo==='circulo'&&su.r>0&&[su.xc,su.zc,su.entrada,su.saida].every(Number.isFinite)){
        arcoPerfil.traca(ctx,su.entrada,su.saida,su.xc,su.zc,su.r);
      }else if(Array.isArray(su.pts)){
        const pts=su.pts.slice().sort((a,b)=>a[0]-b[0]);
        if(pts.length){
          const xs=[...new Set([...pts.map(p=>p[0]),...F.X.filter(x=>x>pts[0][0]&&x<pts.at(-1)[0])])].sort((a,b)=>a-b);
          xs.forEach((x,i)=>{ const y=Y(Math.max(arcoPerfil.piso(x),lerp(pts,x))); if(i) ctx.lineTo(X(x),y); else ctx.moveTo(X(x),y); });
        }
      }
      ctx.strokeStyle=GM.corFS(salvo.FS,adm); ctx.lineWidth=3; ctx.stroke(); ctx.restore();
    }

    if(op.compacto&&op.resultadoRotulo?.sup&&Number.isFinite(op.resultadoRotulo.FS)){
      const resultado=op.resultadoRotulo, su=resultado.sup;
      const circular=su.tipo==='circulo'&&[su.xc,su.zc,su.r].every(Number.isFinite)&&su.r>0;
      let ponto;
      ctx.save();
      if(circular){
        ponto=[X(su.xc),Y(su.zc)];
        ctx.strokeStyle='#495e6c'; ctx.lineWidth=1; ctx.setLineDash([4,3]); ctx.beginPath();
        const fa=an?.fatias, extremos=fa?.length?[[fa[0].xl,fa[0].zbl],[fa.at(-1).xr,fa.at(-1).zbr]]:
          [[su.entrada??su.xa,null],[su.saida??su.xb,null]];
        for(const [x,z] of extremos){
          if(!Number.isFinite(x)) continue;
          const dz=Math.sqrt(Math.max(0,su.r*su.r-(x-su.xc)*(x-su.xc)));
          ctx.moveTo(...ponto); ctx.lineTo(X(x),Y(z??Math.max(arcoPerfil?.piso(x)??F.base,su.zc-dz)));
        }
        ctx.stroke(); ctx.setLineDash([]);
      }else if(Array.isArray(su.pts)&&su.pts.length){
        // A poligonal é identificada sobre a própria ruptura.
        const fa=an?.fatias, candidatos=fa?.length?[[fa[0].xl,fa[0].zbl],...fa.map(f=>[f.xr,f.zbr])]:su.pts;
        let maior=-Infinity;
        for(const [x,z] of candidatos){
          if(!Number.isFinite(x)||!Number.isFinite(z)) continue;
          const efetiva=fa?.length?z:Math.max(arcoPerfil?.piso(x)??F.base,z);
          const profundidade=lerp(sec.terreno,x)-efetiva;
          if(profundidade>maior){ maior=profundidade; ponto=[X(x),Y(efetiva)]; }
        }
      }
      if(ponto){
        const [cx,cy]=ponto, txt='FS = '+fmt(resultado.FS,3), cor=GM.corFS(resultado.FS,adm);
        ctx.font='700 13px Signika, sans-serif'; ctx.textBaseline='middle';
        const bw=Math.ceil(ctx.measureText(txt).width)+14, bh=22;
        const bx=Math.max(49,Math.min(w-bw-4,cx+bw+14<=w?cx+11:cx-bw-11));
        const by=Math.max(3,Math.min(h-21-bh,cy>bh+10?cy-bh-6:cy+7));
        const bordaX=Math.abs(cx-bx)<Math.abs(cx-bx-bw)?bx:bx+bw;
        ctx.strokeStyle='#405562'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(cx,cy); ctx.lineTo(bordaX,by+bh/2); ctx.stroke();
        ctx.fillStyle='#fff'; ctx.strokeStyle=cor; ctx.lineWidth=1.4; ctx.beginPath();
        if(ctx.roundRect) ctx.roundRect(bx,by,bw,bh,4); else ctx.rect(bx,by,bw,bh);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle='#1b3241'; ctx.fillText(txt,bx+7,by+bh/2);
        ctx.strokeStyle='#243e4f'; ctx.lineWidth=1.4; ctx.fillStyle='#fff';
        ctx.beginPath(); ctx.arc(cx,cy,circular?3.3:2.7,0,2*Math.PI); ctx.fill(); ctx.stroke();
        if(circular){
          ctx.beginPath(); ctx.moveTo(cx-6,cy); ctx.lineTo(cx+6,cy); ctx.moveTo(cx,cy-6); ctx.lineTo(cx,cy+6); ctx.stroke();
        }
      }
      ctx.restore();
    }

    /* superfície manual: alças */
    if(op.manual&&op.manualCirc&&!op.limpo){
      const c=op.manualCirc;
      for(const [p,cor] of [[c.pe,T.entrada],[c.ps,T.saida],[c.fundo,T.tinta]]){
        ctx.fillStyle=cor; ctx.strokeStyle=T.papel; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(X(p[0]),Y(p[1]),8,0,7); ctx.fill(); ctx.stroke();
      }
    }
    /* edição do NA: vértices */
    if(op.editaNA&&agua&&!op.limpo){
      ctx.fillStyle=T.agua; ctx.strokeStyle=T.papel; ctx.lineWidth=2;
      for(const p of agua){ ctx.beginPath(); ctx.rect(X(p[0])-6,Y(p[1])-6,12,12); ctx.fill(); ctx.stroke(); }
    }

    if(op.boreholes?.length){
      ctx.save();ctx.beginPath();ctx.rect(X(L.x0),0,X(L.x1)-X(L.x0),h);ctx.clip();
      ctx.lineWidth=2;ctx.font='600 11px Signika, sans-serif';
      ctx.textAlign='left';ctx.textBaseline='bottom';
      for(const hole of op.boreholes){
        const first=hole.trace[0];if(!first)continue;
        ctx.strokeStyle=hole.color;ctx.fillStyle=hole.color;ctx.beginPath();
        hole.trace.forEach((p,i)=>{if(!i||p.breakBefore)ctx.moveTo(X(p.x),Y(p.z));else ctx.lineTo(X(p.x),Y(p.z));});
        ctx.stroke();
        if(first.md===0){ctx.beginPath();ctx.arc(X(first.x),Y(first.z),3,0,Math.PI*2);ctx.fill();}
        ctx.fillText(hole.label,X(first.x)+5,Y(first.z)-3);
      }
      ctx.restore();
    }
    /* rótulos dos eixos por cima de tudo */
    ctx.fillStyle=T.painel; ctx.fillRect(0,h-18,w,18); ctx.fillRect(0,0,46,h-18);
    const rotuloEixo=(v,passo)=>{
      if(!op.compacto) return fmt(v,passo<1?1:0);
      const casas=Math.min(12,Math.max(0,-Math.floor(Math.log10(passo))));
      return fmt(Math.abs(v)<passo*1e-9?0:v,casas);
    };
    if(op.compacto) ctx.font='13px Signika, sans-serif';
    ctx.fillStyle=T.fraca; ctx.textBaseline='middle';
    for(let x=Math.ceil(mx0/px)*px;x<=mx1;x+=px){
      const t=rotuloEixo(x,px), larg=ctx.measureText(t).width, pos=X(x)-larg/2;
      if(!op.compacto||(x>=L.x0-1e-8&&x<=L.x1+1e-8&&pos>=0&&pos+larg<=w)) ctx.fillText(t,pos,h-9);
    }
    for(let z=Math.ceil(mz0/pz)*pz;z<=mz1;z+=pz){ if(Y(z)<h-22&&(!op.compacto||Y(z)>=7)) ctx.fillText(rotuloEixo(z,pz),4,Y(z)); }
    ctx.textBaseline='alphabetic';
    if(!op.compacto) ctx.fillText('m',w-14,h-22);

    /* sismo */
    const kh=GM.num(sec.sismo&&sec.sismo.kh,0), kv=GM.num(sec.sismo&&sec.sismo.kv,0);
    if(kh||kv){
      const dir=(res&&res.sentido||'dir')==='dir'?1:-1, x=w-150, y=h-48;      /* canto de baixo: o de cima é dos botões */
      ctx.fillStyle=T.painel; ctx.fillRect(x-8,y-13,150,20); ctx.fillStyle=ctx.strokeStyle='#b91c1c'; ctx.lineWidth=1.6;
      ctx.fillText('kh = '+fmt(kh,2)+(kv?'  kv = '+fmt(kv,2):''),x+30,y+2);
      ctx.beginPath(); ctx.moveTo(x+12-10*dir,y-2); ctx.lineTo(x+12+10*dir,y-2); ctx.lineTo(x+12+5*dir,y-6); ctx.moveTo(x+12+10*dir,y-2); ctx.lineTo(x+12+5*dir,y+2); ctx.stroke();
    }
    /* legenda dos materiais */
    if(op.legenda){
      /* Na tela, os botões do canto direito ficam por cima do desenho: se a legenda completa
         não couber ao lado deles, mostra só os nomes; se nem assim, desce para baixo deles. */
      const linhas=sec.camadas.map((c,k)=>{ const m=sec.materiais[c.mat]||{}; return {cor:m.cor||GM.CORES[k%GM.CORES.length], nome:m.nome||c.mat, txt:(m.nome||c.mat)+' — '+GM.resumoMaterial(m)}; });
      ctx.font='11px Signika, system-ui, sans-serif';
      const lh=16, x0=54, larguraDe=k=>Math.max(...linhas.map(l=>ctx.measureText(l[k]).width))+30, livre=op.legendaLivre!=null?op.legendaLivre-x0-12:Infinity;
      let chave='txt', y0=8;
      if(larguraDe('txt')>livre){ if(larguraDe('nome')<=livre) chave='nome'; else y0=Math.max(8,op.legendaTopo||8); }
      const lw=Math.min(w-70,larguraDe(chave));
      ctx.fillStyle=T.painel; ctx.fillRect(x0-6,y0-2,lw+10,linhas.length*lh+6);
      ctx.save(); ctx.beginPath(); ctx.rect(x0-6,y0-2,lw+10,linhas.length*lh+6); ctx.clip();
      linhas.forEach((l,i)=>{ ctx.fillStyle=l.cor; ctx.fillRect(x0,y0+i*lh+2,14,10); ctx.strokeStyle=T.contorno; ctx.lineWidth=1; ctx.strokeRect(x0+.5,y0+i*lh+2.5,14,10); ctx.fillStyle=T.tinta; ctx.fillText(l[chave],x0+20,y0+i*lh+11); });
      ctx.restore();
    }
    if(op.titulo){ ctx.font='600 13px Signika, system-ui, sans-serif'; ctx.fillStyle=T.tinta; ctx.fillText(op.titulo,54,h-26); }
    ctx.restore();
  };
  GM.resumoMaterial=m=>{
    const n=GM.num, md=m.modelo||'mc', g='γ '+fmt(n(m.gama,0),1);
    if(md==='mc') return g+' · c′ '+fmt(n(m.c,0),1)+' kPa · φ′ '+fmt(n(m.phi,0),1)+'°'+(n(m.ru,0)?' · ru '+fmt(n(m.ru,0),2):'');
    if(md==='su') return g+' · Su '+fmt(n(m.su,0),1)+' kPa'+(n(m.suK,0)?' + '+fmt(n(m.suK,0),2)+' kPa/m':'');
    if(md==='hb') return g+' · σci '+fmt(n(m.sci,0),0)+' MPa · GSI '+fmt(n(m.GSI,0),0)+' · mi '+fmt(n(m.mi,0),0)+' · D '+fmt(n(m.D,0),1);
    if(md==='leps') return g+' · φ0 '+fmt(n(m.phi0,0),1)+'° − '+fmt(n(m.dphi,0),1)+'°/log σ';
    if(md==='tab') return g+' · envoltória por pontos';
    return g+' · impenetrável';
  };

  /* O que há debaixo do ponteiro: alças primeiro, depois a fatia. */
  GM.alvo=(sec,res,v,px,py,op)=>{
    op=op||{};
    const raio=op.raio||16, perto=(x,z)=>{ const p=GM.tela(v,x,z); return Math.hypot(p[0]-px,p[1]-py)<=raio; };
    if(op.manualCirc){
      const c=op.manualCirc;
      if(perto(c.fundo[0],c.fundo[1])) return {tipo:'manual', alca:'fundo'};
      if(perto(c.pe[0],c.pe[1])) return {tipo:'manual', alca:'entrada'};
      if(perto(c.ps[0],c.ps[1])) return {tipo:'manual', alca:'saida'};
    }
    if(op.editaNA&&sec.agua&&sec.agua.linha){
      for(let i=0;i<sec.agua.linha.length;i++) if(perto(sec.agua.linha[i][0],sec.agua.linha[i][1])) return {tipo:'na', i};
    }
    if(op.faixas){
      for(const nome of ['entrada','saida']){
        const rg=op.faixas[nome]; if(!rg) continue;
        for(let k=0;k<2;k++){ const p=GM.tela(v,rg[k],lerp(sec.terreno,rg[k])); if(Math.hypot(p[0]-px,p[1]-(nome==='entrada'?5:9)-py)<=raio) return {tipo:'faixa', nome, k}; }
      }
    }
    /* CARGA DE ARRASTAR (print IMG_0269, 23/11/2026: "essa carga aqui eu devo poder arrastar com
       o mouse, com caneta, para definir o local"): as pontas mudam o início e o fim; o corpo
       (a faixa das setas e seu rótulo) leva a carga inteira, inclusive durante a edição do NA. */
    if(op.alcasCarga){
      const C=sec.cargas||[], [xm]=GM.mundo(v,px,py);
      for(let i=C.length-1;i>=0;i--){
        const x1=GM.num(C[i].x1,NaN), x2=GM.num(C[i].x2,NaN); if(!Number.isFinite(x1)||!Number.isFinite(x2)||!GM.num(C[i].q,0)) continue;
        /* a ponta só é pega por quem está mais perto dela que do meio da carga: numa carga curta
           (mais estreita que o dedo) o meio continua levando a carga inteira */
        const pm=GM.tela(v,(x1+x2)/2,0)[0];
        for(const k of ['x1','x2']){ const x=k==='x1'?x1:x2, p=GM.tela(v,x,lerp(sec.terreno,x)); if(Math.hypot(p[0]-px,p[1]-13-py)<=raio&&Math.abs(px-p[0])<=Math.abs(px-pm)) return {tipo:'carga', i, alca:k}; }
      }
      for(let i=C.length-1;i>=0;i--){
        const x1=GM.num(C[i].x1,NaN), x2=GM.num(C[i].x2,NaN); if(!Number.isFinite(x1)||!Number.isFinite(x2)||!GM.num(C[i].q,0)) continue;
        if(xm<Math.min(x1,x2)||xm>Math.max(x1,x2)) continue;
        const p=GM.tela(v,xm,lerp(sec.terreno,xm)); if(py<=p[1]+6&&py>=p[1]-44) return {tipo:'carga', i, alca:'corpo'};
      }
    }
    const an=op.manual?op.manualRes:(res&&res.critica);
    if(an&&an.ok&&an.fatias){
      const [x,z]=GM.mundo(v,px,py);
      for(let i=0;i<an.fatias.length;i++){
        const f=an.fatias[i], a=Math.min(f.xl,f.xr), b=Math.max(f.xl,f.xr);
        if(x>=a&&x<=b){ const t=(x-f.xl)/(f.xr-f.xl||1), zt=f.zgl+(f.zgr-f.zgl)*t, zb=f.zbl+(f.zbr-f.zbl)*t; if(z<=zt+1/v.esc*4&&z>=zb-1/v.esc*4) return {tipo:'fatia', i}; }
      }
    }
    return null;
  };
})(typeof window!=='undefined'?window:globalThis);
