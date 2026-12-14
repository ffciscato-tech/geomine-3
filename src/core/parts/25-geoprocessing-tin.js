/* ============================================================================
   MÓDULO GEOPROCESSAMENTO
   Interpolação de curvas de nível por triangulação (TIN de Delaunay).
   Núcleo: sweep-hull (S-hull), validado contra a propriedade do circuncírculo
   vazio e contra superfícies analíticas (plano exato; cone: erro máx 0,08 m).
   ========================================================================== */
/* ================= Delaunay — sweep-hull (S-hull), porte compacto ================
   Entrada: coords = Float64Array [x0,y0, x1,y1, ...]
   Saída: {triangles: Uint32Array (i0,i1,i2 por triângulo), halfedges: Int32Array}
   ============================================================================== */
const EPSILON = Math.pow(2, -52);
const EDGE_STACK = new Uint32Array(512);

function dist(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
function orient2d(ax, ay, bx, by, cx, cy) { return (by - ay) * (cx - bx) - (bx - ax) * (cy - by); }
function inCircle(ax, ay, bx, by, cx, cy, px, py) {
  const dx = ax - px, dy = ay - py, ex = bx - px, ey = by - py, fx = cx - px, fy = cy - py;
  const ap = dx * dx + dy * dy, bp = ex * ex + ey * ey, cp = fx * fx + fy * fy;
  return dx * (ey * cp - bp * fy) - dy * (ex * cp - bp * fx) + ap * (ex * fy - ey * fx) < 0;
}
function circumradius(ax, ay, bx, by, cx, cy) {
  const dx = bx - ax, dy = by - ay, ex = cx - ax, ey = cy - ay;
  const bl = dx * dx + dy * dy, cl = ex * ex + ey * ey, d = 0.5 / (dx * ey - dy * ex);
  const x = (ey * bl - dy * cl) * d, y = (dx * cl - ex * bl) * d;
  return x * x + y * y;
}
function circumcenter(ax, ay, bx, by, cx, cy) {
  const dx = bx - ax, dy = by - ay, ex = cx - ax, ey = cy - ay;
  const bl = dx * dx + dy * dy, cl = ex * ex + ey * ey, d = 0.5 / (dx * ey - dy * ex);
  return [ax + (ey * bl - dy * cl) * d, ay + (dx * cl - ex * bl) * d];
}
function quicksort(ids, dists, left, right) {
  if (right - left <= 20) {
    for (let i = left + 1; i <= right; i++) {
      const temp = ids[i], tempDist = dists[temp];
      let j = i - 1;
      while (j >= left && dists[ids[j]] > tempDist) ids[j + 1] = ids[j--];
      ids[j + 1] = temp;
    }
  } else {
    const median = (left + right) >> 1;
    let i = left + 1, j = right;
    let t;
    t = ids[median]; ids[median] = ids[i]; ids[i] = t;
    if (dists[ids[left]] > dists[ids[right]]) { t = ids[left]; ids[left] = ids[right]; ids[right] = t; }
    if (dists[ids[i]] > dists[ids[right]]) { t = ids[i]; ids[i] = ids[right]; ids[right] = t; }
    if (dists[ids[left]] > dists[ids[i]]) { t = ids[left]; ids[left] = ids[i]; ids[i] = t; }
    const temp = ids[i], tempDist = dists[temp];
    while (true) {
      do i++; while (dists[ids[i]] < tempDist);
      do j--; while (dists[ids[j]] > tempDist);
      if (j < i) break;
      t = ids[i]; ids[i] = ids[j]; ids[j] = t;
    }
    ids[left + 1] = ids[j]; ids[j] = temp;
    if (right - i + 1 >= j - left) { quicksort(ids, dists, i, right); quicksort(ids, dists, left, j - 1); }
    else { quicksort(ids, dists, left, j - 1); quicksort(ids, dists, i, right); }
  }
}

function delaunay(coords) {
  const n = coords.length >> 1;
  const maxTriangles = Math.max(2 * n - 5, 0);
  const _triangles = new Uint32Array(maxTriangles * 3);
  const _halfedges = new Int32Array(maxTriangles * 3);
  const hashSize = Math.ceil(Math.sqrt(n));
  const hullPrev = new Uint32Array(n), hullNext = new Uint32Array(n), hullTri = new Uint32Array(n);
  const hullHash = new Int32Array(hashSize).fill(-1);
  const ids = new Uint32Array(n), dists = new Float64Array(n);
  let cx, cy, hullStart, trianglesLen = 0;

  const hashKey = (x, y) => {
    const dx = x - cx, dy = y - cy;
    const p = 1 - dx / (Math.abs(dx) + Math.abs(dy));
    return Math.floor((2 + (dy < 0 ? -p : p)) / 4 * hashSize) % hashSize;
  };
  const link = (a, b) => {
    _halfedges[a] = b;
    if (b !== -1) _halfedges[b] = a;
  };
  const addTriangle = (i0, i1, i2, a, b, c) => {
    const t = trianglesLen;
    _triangles[t] = i0; _triangles[t + 1] = i1; _triangles[t + 2] = i2;
    link(t, a); link(t + 1, b); link(t + 2, c);
    trianglesLen += 3;
    return t;
  };
  const legalize = (a0) => {
    let i = 0, ar = 0, a = a0;
    while (true) {
      const b = _halfedges[a];
      const a0b = a - a % 3;
      ar = a0b + (a + 2) % 3;
      if (b === -1) { if (i === 0) break; a = EDGE_STACK[--i]; continue; }
      const b0 = b - b % 3;
      const al = a0b + (a + 1) % 3, bl = b0 + (b + 2) % 3;
      const p0 = _triangles[ar], pr = _triangles[a], pl = _triangles[al], p1 = _triangles[bl];
      const illegal = inCircle(
        coords[2 * p0], coords[2 * p0 + 1], coords[2 * pr], coords[2 * pr + 1],
        coords[2 * pl], coords[2 * pl + 1], coords[2 * p1], coords[2 * p1 + 1]);
      if (illegal) {
        _triangles[a] = p1; _triangles[b] = p0;
        const hbl = _halfedges[bl];
        if (hbl === -1) {
          let e = hullStart;
          do {
            if (hullTri[e] === bl) { hullTri[e] = a; break; }
            e = hullPrev[e];
          } while (e !== hullStart);
        }
        link(a, hbl);
        link(b, _halfedges[ar]);
        link(ar, bl);
        const br = b0 + (b + 1) % 3;
        if (i < EDGE_STACK.length) EDGE_STACK[i++] = br;
      } else {
        if (i === 0) break;
        a = EDGE_STACK[--i];
      }
    }
    return ar;
  };

  // bbox e ponto semente
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    const x = coords[2 * i], y = coords[2 * i + 1];
    if (x < minX) minX = x; if (y < minY) minY = y;
    if (x > maxX) maxX = x; if (y > maxY) maxY = y;
    ids[i] = i;
  }
  const ccx = (minX + maxX) / 2, ccy = (minY + maxY) / 2;
  let i0 = 0, i1 = 0, i2 = 0, minDist = Infinity;
  for (let i = 0; i < n; i++) {
    const d = dist(ccx, ccy, coords[2 * i], coords[2 * i + 1]);
    if (d < minDist) { i0 = i; minDist = d; }
  }
  const i0x = coords[2 * i0], i0y = coords[2 * i0 + 1];
  minDist = Infinity;
  for (let i = 0; i < n; i++) {
    if (i === i0) continue;
    const d = dist(i0x, i0y, coords[2 * i], coords[2 * i + 1]);
    if (d < minDist && d > 0) { i1 = i; minDist = d; }
  }
  let i1x = coords[2 * i1], i1y = coords[2 * i1 + 1];
  let minRadius = Infinity;
  for (let i = 0; i < n; i++) {
    if (i === i0 || i === i1) continue;
    const r = circumradius(i0x, i0y, i1x, i1y, coords[2 * i], coords[2 * i + 1]);
    if (r < minRadius) { i2 = i; minRadius = r; }
  }
  let i2x = coords[2 * i2], i2y = coords[2 * i2 + 1];
  if (minRadius === Infinity) throw new Error('Pontos colineares — impossível triangular');

  if (orient2d(i0x, i0y, i1x, i1y, i2x, i2y) < 0) {
    const i = i1, x = i1x, y = i1y;
    i1 = i2; i1x = i2x; i1y = i2y;
    i2 = i; i2x = x; i2y = y;
  }
  const center = circumcenter(i0x, i0y, i1x, i1y, i2x, i2y);
  cx = center[0]; cy = center[1];
  for (let i = 0; i < n; i++) dists[i] = dist(coords[2 * i], coords[2 * i + 1], cx, cy);
  quicksort(ids, dists, 0, n - 1);

  hullStart = i0;
  let hullSize = 3;
  hullNext[i0] = hullPrev[i2] = i1;
  hullNext[i1] = hullPrev[i0] = i2;
  hullNext[i2] = hullPrev[i1] = i0;
  hullTri[i0] = 0; hullTri[i1] = 1; hullTri[i2] = 2;
  hullHash.fill(-1);
  hullHash[hashKey(i0x, i0y)] = i0;
  hullHash[hashKey(i1x, i1y)] = i1;
  hullHash[hashKey(i2x, i2y)] = i2;
  addTriangle(i0, i1, i2, -1, -1, -1);

  let xp = 0, yp = 0;
  for (let k = 0; k < ids.length; k++) {
    const i = ids[k];
    const x = coords[2 * i], y = coords[2 * i + 1];
    if (k > 0 && Math.abs(x - xp) <= EPSILON && Math.abs(y - yp) <= EPSILON) continue; // duplicado
    xp = x; yp = y;
    if (i === i0 || i === i1 || i === i2) continue;

    let start = 0;
    for (let j = 0, key = hashKey(x, y); j < hashSize; j++) {
      start = hullHash[(key + j) % hashSize];
      if (start !== -1 && start !== hullNext[start]) break;
    }
    start = hullPrev[start];
    let e = start, q;
    while (q = hullNext[e], orient2d(x, y, coords[2 * e], coords[2 * e + 1], coords[2 * q], coords[2 * q + 1]) >= 0) {
      e = q;
      if (e === start) { e = -1; break; }
    }
    if (e === -1) continue; // ponto dentro/fora — ignora

    let t = addTriangle(e, i, hullNext[e], -1, -1, hullTri[e]);
    hullTri[i] = legalize(t + 2);
    hullTri[e] = t;
    hullSize++;

    let nx = hullNext[e];
    while (q = hullNext[nx], orient2d(x, y, coords[2 * nx], coords[2 * nx + 1], coords[2 * q], coords[2 * q + 1]) < 0) {
      t = addTriangle(nx, i, q, hullTri[i], -1, hullTri[nx]);
      hullTri[i] = legalize(t + 2);
      hullNext[nx] = nx;
      hullSize--;
      nx = q;
    }
    if (e === start) {
      while (q = hullPrev[e], orient2d(x, y, coords[2 * q], coords[2 * q + 1], coords[2 * e], coords[2 * e + 1]) < 0) {
        t = addTriangle(q, i, e, -1, hullTri[e], hullTri[q]);
        legalize(t + 2);
        hullTri[q] = t;
        hullNext[e] = e;
        hullSize--;
        e = q;
      }
    }
    hullStart = hullPrev[i] = e;
    hullNext[e] = hullPrev[nx] = i;
    hullNext[i] = nx;
    hullHash[hashKey(x, y)] = i;
    hullHash[hashKey(coords[2 * e], coords[2 * e + 1])] = e;
  }
  return { triangles: _triangles.subarray(0, trianglesLen), halfedges: _halfedges.subarray(0, trianglesLen) };
}

/* Proteção do filtro de aresta.
   Depois da densificação a 0,30 m, as arestas AO LONGO de uma curva ficam
   curtas, mas as arestas ENTRE curvas continuam tendo o espaçamento real
   delas. Se o usuário informar um máximo menor que esse espaçamento, o filtro
   elimina todos os triângulos transversais e deixa o MDT em faixas. Mede a
   malha antes de rasterizar e desliga o filtro quando ele removeria mais de
   5% dos triângulos. O recorte geométrico continua sendo feito pelo limite. */
/* ============================================================================
   AMOSTRAGEM EXATA POR TRIÂNGULOS (estilo Surpac/Deswik)
   ----------------------------------------------------------------------------
   Quando uma superfície nasce de triangulação, a grade raster é só uma
   VISUALIZAÇÃO: os cálculos (volume, cava, perfis) podem amostrar o próprio
   triângulo, sem o erro de reamostragem da grade e sem precisar de TIFF
   pesado. tinAnexaExato() pendura {xs,ys,zs,tri,maxEdge,clip} no d do raster
   como propriedade NÃO-ENUMERÁVEL — o projeto salvo continua sendo só a
   grade, sem duplicar milhões de vértices. sampleZbil/sampleZnear dão
   preferência ao TIN quando ele existe.
   ============================================================================ */
function tinPontoNoAnel(x,y,anel){
  let dentro=false;
  for(let i=0,j=anel.length-1;i<anel.length;j=i++){
    const xi=anel[i][0],yi=anel[i][1],xj=anel[j][0],yj=anel[j][1];
    if(((yi>y)!==(yj>y)) && (x < (xj-xi)*(y-yi)/(yj-yi)+xi)) dentro=!dentro;
  }
  return dentro;
}
function tinIndexBuild(T){
  const xs=T.xs,ys=T.ys,tri=T.tri,me=+T.maxEdge||0;
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for(let i=0;i<xs.length;i++){
    if(xs[i]<x0)x0=xs[i]; if(xs[i]>x1)x1=xs[i];
    if(ys[i]<y0)y0=ys[i]; if(ys[i]>y1)y1=ys[i];
  }
  const nTri=(tri.length/3)|0;
  const lado=Math.max(8,Math.min(512,Math.ceil(Math.sqrt(nTri))));
  const dx=(x1-x0)/lado||1, dy=(y1-y0)/lado||1;
  const cells=new Array(lado*lado);
  const me2=me>0?me*me:Infinity;
  for(let t=0;t<nTri;t++){
    const a=tri[3*t],b=tri[3*t+1],c=tri[3*t+2];
    const ax=xs[a],ay=ys[a],bx=xs[b],by=ys[b],cx=xs[c],cy=ys[c];
    if(me>0){
      const ab=(bx-ax)*(bx-ax)+(by-ay)*(by-ay),
            bc=(cx-bx)*(cx-bx)+(cy-by)*(cy-by),
            ca=(ax-cx)*(ax-cx)+(ay-cy)*(ay-cy);
      if(ab>me2||bc>me2||ca>me2)continue;      /* triângulo-fantasma */
    }
    if(T.clip&&T.clip.length){
      const gx=(ax+bx+cx)/3, gy=(ay+by+cy)/3;  /* centroide vs limite */
      let ok=false;
      for(const anel of T.clip){ if(anel&&anel.length>=3&&tinPontoNoAnel(gx,gy,anel)){ok=true;break;} }
      if(!ok)continue;
    }
    const tx0=Math.max(0,Math.floor((Math.min(ax,bx,cx)-x0)/dx)),
          tx1=Math.min(lado-1,Math.floor((Math.max(ax,bx,cx)-x0)/dx)),
          ty0=Math.max(0,Math.floor((Math.min(ay,by,cy)-y0)/dy)),
          ty1=Math.min(lado-1,Math.floor((Math.max(ay,by,cy)-y0)/dy));
    for(let gy2=ty0;gy2<=ty1;gy2++)for(let gx2=tx0;gx2<=tx1;gx2++){
      const k=gy2*lado+gx2;
      (cells[k]||(cells[k]=[])).push(t);
    }
  }
  T._idx={x0,y0,dx,dy,lado,cells};
  return T._idx;
}
function tinSampleZ(T,x,y){
  const I=T._idx||tinIndexBuild(T);
  const cx=Math.floor((x-I.x0)/I.dx), cy=Math.floor((y-I.y0)/I.dy);
  if(cx<0||cy<0||cx>=I.lado||cy>=I.lado)return NaN;
  const lst=I.cells[cy*I.lado+cx];
  if(!lst)return NaN;
  const xs=T.xs,ys=T.ys,zs=T.zs,tri=T.tri,EPS=-1e-9;
  for(let q=0;q<lst.length;q++){
    const t=lst[q],a=tri[3*t],b=tri[3*t+1],c=tri[3*t+2];
    const ax=xs[a],ay=ys[a],bx=xs[b],by=ys[b],cx2=xs[c],cy2=ys[c];
    const d=(by-cy2)*(ax-cx2)+(cx2-bx)*(ay-cy2);
    if(d===0)continue;
    const w1=((by-cy2)*(x-cx2)+(cx2-bx)*(y-cy2))/d;
    const w2=((cy2-ay)*(x-cx2)+(ax-cx2)*(y-cy2))/d;
    const w3=1-w1-w2;
    if(w1>=EPS&&w2>=EPS&&w3>=EPS)
      return w1*zs[a]+w2*zs[b]+w3*zs[c];   /* baricêntrica: exata no triângulo */
  }
  return NaN;
}
/* ============================================================================
   CORTE DA MALHA TIN — remove triângulos por LIMITE (dentro/fora) ou por
   INTERSEÇÃO com outra superfície (acima/abaixo). O critério é o centroide
   do triângulo, o mesmo usado no recorte de geração. Destrutivo com um
   nível de desfazer (_triOrig). Depois do corte, o índice espacial, a malha
   3D e o desenho 2D são reconstruídos — a superfície JÁ SAI cortada em tudo.
   ============================================================================ */
function tinAplicaNovoTri(r,novoTri){
  const T=r.d.tin;
  if(!T._triOrig)T._triOrig=T.tri;          /* guarda o original uma vez */
  T.tri=novoTri;
  T.maxEdge=0; T.clip=null;                  /* o corte já está materializado */
  T._idx=null;                               /* índice será refeito na demanda */
  /* malha 3D exata refeita do tri novo */
  const n=T.xs.length, pos=new Float32Array(n*3);
  for(let i=0;i<n;i++){ pos[3*i]=T.xs[i]; pos[3*i+1]=T.ys[i]; pos[3*i+2]=T.zs[i]; }
  r._tinMesh={positions:pos, indices:novoTri};
  try{ renderTinMalha2D(r); }catch(e){}
  try{ if(typeof refreshUI==='function')refreshUI(); }catch(e){}
  try{ if(typeof v3Auto==='function')v3Auto(); }catch(e){}
}
function tinTrisAtuais(T){
  const I=T._idx||tinIndexBuild(T);
  const s=new Set(); (I.cells||[]).forEach(l=>{ if(l)l.forEach(t=>s.add(t)); });
  return s;
}
function tinCortaPorLimite(r,L,modo){       /* modo: 'dentro' mantém o interior */
  const T=r.d&&r.d.tin; if(!T)return {err:'a superfície não é TIN'};
  const aneis=(typeof cubRings==='function')?cubRings(L):null;
  if(!aneis||!aneis.length)return {err:'o limite não forma anel fechado'};
  const xs=T.xs,ys=T.ys,keep=[];
  tinTrisAtuais(T).forEach(t=>{
    const a=T.tri[3*t],b=T.tri[3*t+1],c=T.tri[3*t+2];
    const gx=(xs[a]+xs[b]+xs[c])/3, gy=(ys[a]+ys[b]+ys[c])/3;
    const dentro=aneis.some(an=>tinPontoNoAnel(gx,gy,an));
    if((modo==='dentro')===dentro)keep.push(t);
  });
  if(!keep.length)return {err:'o corte removeria a malha inteira'};
  const nt=new Uint32Array(keep.length*3); let k=0;
  keep.forEach(t=>{ nt[k++]=T.tri[3*t]; nt[k++]=T.tri[3*t+1]; nt[k++]=T.tri[3*t+2]; });
  const antes=tinTrisAtuais(T).size;
  tinAplicaNovoTri(r,nt);
  return {ok:true, antes, depois:keep.length};
}
function tinCortaPorSuperficie(r,r2,modo){  /* modo: 'acima' mantém acima de r2 */
  const T=r.d&&r.d.tin; if(!T)return {err:'a superfície não é TIN'};
  if(!r2||!r2.d)return {err:'escolha a superfície de corte'};
  const xs=T.xs,ys=T.ys,zs=T.zs,keep=[];
  tinTrisAtuais(T).forEach(t=>{
    const a=T.tri[3*t],b=T.tri[3*t+1],c=T.tri[3*t+2];
    const gx=(xs[a]+xs[b]+xs[c])/3, gy=(ys[a]+ys[b]+ys[c])/3,
          gz=(zs[a]+zs[b]+zs[c])/3;
    const z2=sampleZbil(r2.d,gx,gy);
    /* fora do domínio da outra superfície não há interseção: mantém */
    if(isNaN(z2)){keep.push(t);return;}
    if(modo==='acima' ? gz>=z2 : gz<=z2)keep.push(t);
  });
  if(!keep.length)return {err:'o corte removeria a malha inteira'};
  const nt=new Uint32Array(keep.length*3); let k=0;
  keep.forEach(t=>{ nt[k++]=T.tri[3*t]; nt[k++]=T.tri[3*t+1]; nt[k++]=T.tri[3*t+2]; });
  const antes=tinTrisAtuais(T).size;
  tinAplicaNovoTri(r,nt);
  return {ok:true, antes, depois:keep.length};
}
function tinDesfazCorte(r){
  const T=r.d&&r.d.tin;
  if(!T||!T._triOrig)return false;
  const orig=T._triOrig; T._triOrig=null;
  tinAplicaNovoTri(r,orig);
  T._triOrig=null;                           /* desfazer não vira novo original */
  return true;
}
/* Pendura a triangulação exata no d do raster sem entrar na serialização. */
function tinAnexaExato(d,X,Y,Zv,tri,maxEdge,clip){
  try{
    Object.defineProperty(d,'tin',{value:{xs:X,ys:Y,zs:Zv,tri,maxEdge:maxEdge||0,
      clip:(clip&&clip.length)?clip:null},enumerable:false,writable:true,configurable:true});
  }catch(e){ d.tin={xs:X,ys:Y,zs:Zv,tri,maxEdge:maxEdge||0,clip:clip||null}; }
}
function tinArestaSegura(xs,ys,tri,maxEdge,forcar){
  maxEdge=+maxEdge||0;
  if(!(maxEdge>0) || !tri || tri.length<3)
    return {value:0,disabled:false,kept:tri?tri.length/3:0,total:tri?tri.length/3:0};
  const me2=maxEdge*maxEdge,total=tri.length/3; let kept=0;
  for(let t=0;t<tri.length;t+=3){
    const a=tri[t],b=tri[t+1],c=tri[t+2],
      e1=(xs[a]-xs[b])**2+(ys[a]-ys[b])**2,
      e2=(xs[b]-xs[c])**2+(ys[b]-ys[c])**2,
      e3=(xs[c]-xs[a])**2+(ys[c]-ys[a])**2;
    if(e1<=me2&&e2<=me2&&e3<=me2)kept++;
  }
  /* A trava dos 95% protege grades; numa MALHA sem limite ela era o vilão da
     "cava com leques": o fecho convexo tem tantos triângulos-fantasma que o
     filtro se desligava sozinho e tudo ficava. Com `forcar`, o filtro vale. */
  const disabled=!forcar && kept<total*.95;
  return {value:disabled?0:maxEdge,disabled,kept,total};
}

/* MALHA TIN ANALÍTICA — produto 3D sem suavização.
   A grade regular continua existindo para GeoTIFF, perfis e álgebra raster,
   mas nunca mais é usada para “inventar” a geometria do TIN no visor 3D.
   Aqui cada face é o triângulo Delaunay original. Quando há um limite, apenas
   as faces que o atravessam são cortadas por operação booleana; os novos
   vértices recebem Z baricêntrico no próprio plano da face. Assim:
     • arestas continuam retas;
     • não existe arredondamento bilinear;
     • corte, anel e concavidade terminam exatamente na linha analítica. */
async function tinMalhaExata(xs,ys,zs,tri,maxEdge,aneis,inverter,strict=false){
  if(!tri||tri.length<3)return null;
  const n=xs.length,base=new Float64Array(n*3);
  for(let i=0;i<n;i++){base[3*i]=xs[i];base[3*i+1]=ys[i];base[3*i+2]=zs[i];}
  const extra=[],me2=maxEdge>0?maxEdge*maxEdge:Infinity;
  let cap=Math.max(3,tri.length+Math.min(tri.length,300000)),outIdx=new Uint32Array(cap),ni=0;
  const pushI=(a,b,c)=>{
    if(ni+3>outIdx.length){
      const q=new Uint32Array(Math.ceil(outIdx.length*1.5)+3);q.set(outIdx);outIdx=q;
    }
    outIdx[ni++]=a;outIdx[ni++]=b;outIdx[ni++]=c;
  };
  const rings=(aneis||[]).filter(r=>r&&r.length>=3).map(r=>{
    const q=r.map(p=>[+p[0],+p[1]]),a=q[0],b=q[q.length-1];
    if(Math.hypot(a[0]-b[0],a[1]-b[1])>1e-9)q.push(a.slice());
    return q;
  });
  let mask=null,segGrade=null;
  if(rings.length){
    try{
      mask=rings.length===1?[[rings[0]]]:
        polygonClipping.xor(...rings.map(r=>[[r]]));
    }catch(_){mask=null;}
    const segs=[];
    rings.forEach(r=>{for(let i=0;i<r.length-1;i++)segs.push([r[i],r[i+1]]);});
    if(segs.length&&typeof gradeSegs==='function')try{segGrade=gradeSegs(segs);}catch(_){}
  }
  const dentro=(x,y)=>{
    if(!rings.length)return true;let k=0;
    for(const r of rings)if(pointInRing(x,y,r))k++;
    return (k&1)===1;
  };
  const cruzaLimite=(x0,y0,x1,y1)=>{
    if(!segGrade||!segGrade.caixa)return true;
    const s=new Set();segGrade.caixa(x0,y0,x1,y1,s);return s.size>0;
  };
  const bary=(x,y,a,b,c)=>{
    const den=(ys[b]-ys[c])*(xs[a]-xs[c])+(xs[c]-xs[b])*(ys[a]-ys[c]);
    if(Math.abs(den)<1e-15)return (zs[a]+zs[b]+zs[c])/3;
    const u=((ys[b]-ys[c])*(x-xs[c])+(xs[c]-xs[b])*(y-ys[c]))/den,
      v=((ys[c]-ys[a])*(x-xs[c])+(xs[a]-xs[c])*(y-ys[c]))/den;
    return u*zs[a]+v*zs[b]+(1-u-v)*zs[c];
  };
  const semFecho=r=>{
    if(!r||r.length<3)return[];
    const q=r.slice(),a=q[0],b=q[q.length-1];
    if(Math.hypot(a[0]-b[0],a[1]-b[1])<1e-9)q.pop();
    return q;
  };
  let cortados=0,descartados=0;
  for(let t=0;t<tri.length;t+=3){
    if((t%150000)===0&&t){await respira();
      if(typeof showLoad==='function')showLoad(`Montando faces planas do TIN — ${(100*t/tri.length).toFixed(0)}%`);}
    const a=tri[t],b=tri[t+1],c=tri[t+2],
      e1=(xs[a]-xs[b])**2+(ys[a]-ys[b])**2,
      e2=(xs[b]-xs[c])**2+(ys[b]-ys[c])**2,
      e3=(xs[c]-xs[a])**2+(ys[c]-ys[a])**2;
    if(e1>me2||e2>me2||e3>me2){descartados++;continue;}
    if(!mask){pushI(a,b,c);continue;}
    const ia=dentro(xs[a],ys[a]),ib=dentro(xs[b],ys[b]),ic=dentro(xs[c],ys[c]);
    const xmin=Math.min(xs[a],xs[b],xs[c]),xmax=Math.max(xs[a],xs[b],xs[c]),
      ymin=Math.min(ys[a],ys[b],ys[c]),ymax=Math.max(ys[a],ys[b],ys[c]),
      cruza=cruzaLimite(xmin,ymin,xmax,ymax);
    // Três cantos internos não garantem um triângulo interno: um furo ou
    // reentrância pode atravessar seu interior sem conter nenhum vértice.
    if(ia&&ib&&ic&&!cruza){if(inverter)descartados++;else pushI(a,b,c);continue;}
    if(!(ia||ib||ic) &&
       !dentro((xs[a]+xs[b]+xs[c])/3,(ys[a]+ys[b]+ys[c])/3) &&
       !cruza){
      if(inverter)pushI(a,b,c);else descartados++;
      continue;
    }
    let inter;
    try{
      const tr=[[[[xs[a],ys[a]],[xs[b],ys[b]],[xs[c],ys[c]],[xs[a],ys[a]]]]];
      inter=inverter?polygonClipping.difference(tr,mask):polygonClipping.intersection(tr,mask);
    }catch(error){if(strict)throw new Error("Falha no recorte exato de uma face: "+error.message);inter=null;}
    if(!inter||!inter.length){descartados++;continue;}
    cortados++;
    for(const poly of inter){
      const cont=semFecho(poly[0]),holes=poly.slice(1).map(semFecho).filter(h=>h.length>=3);
      if(cont.length<3)continue;
      const cv=cont.map(p=>new THREE.Vector2(p[0],p[1])),
        hv=holes.map(h=>h.map(p=>new THREE.Vector2(p[0],p[1])));
      let faces;try{faces=THREE.ShapeUtils.triangulateShape(cv,hv);}catch(error){if(strict)throw error;faces=[];}
      if(strict&&!faces.length)throw new Error("Não foi possível triangular uma face recortada.");
      const flat=cont.concat(...holes),off=n+extra.length/3;
      flat.forEach(p=>extra.push(p[0],p[1],bary(p[0],p[1],a,b,c)));
      faces.forEach(f=>pushI(off+f[0],off+f[1],off+f[2]));
    }
  }
  const positions=new Float64Array(base.length+extra.length);positions.set(base);positions.set(extra,base.length);
  return {positions,indices:outIdx.slice(0,ni),exactClip:!!mask,
    triangles:ni/3,boundaryTriangles:cortados,discarded:descartados};
}

/* ============ interpolação TIN → grade regular (baricêntrica) ============ */
async function tinToGrid(xs, ys, zs, tri, cs, maxEdge) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < xs.length; i++) {
    if (xs[i] < minX) minX = xs[i]; if (xs[i] > maxX) maxX = xs[i];
    if (ys[i] < minY) minY = ys[i]; if (ys[i] > maxY) maxY = ys[i];
  }
  // grade cobrindo todo o domínio; célula amostrada no CENTRO (pixel-como-área).
  // Origem no próprio minX/minY (com margem de meia-célula) para não perder as
  // bordas — a fonte do deslocamento visual anterior era o corte da última fileira.
  const nc = Math.max(1, Math.round((maxX - minX) / cs) + 1);
  const nr = Math.max(1, Math.round((maxY - minY) / cs) + 1);
  const xll = minX - cs/2, yll = minY - cs/2;
  const z = new Float32Array(nc * nr).fill(NaN);
  const ME2 = maxEdge > 0 ? maxEdge * maxEdge : Infinity;
  let used = 0, skipped = 0;

  for (let t = 0; t < tri.length; t += 3) {
    if ((t % 30000) === 0){                       // respira: página nunca "trava"
      await respira();
      if (typeof showLoad==='function' && tri.length>300000)
        showLoad(`Interpolando TIN — ${(100*t/tri.length).toFixed(0)}%`);
    }
    const a = tri[t], b = tri[t + 1], c = tri[t + 2];
    const ax = xs[a], ay = ys[a], bx = xs[b], by = ys[b], cx2 = xs[c], cy2 = ys[c];
    // filtro de aresta longa (remove triângulos-fantasma fora do envelope das curvas)
    const e1 = (ax - bx) ** 2 + (ay - by) ** 2;
    const e2 = (bx - cx2) ** 2 + (by - cy2) ** 2;
    const e3 = (cx2 - ax) ** 2 + (cy2 - ay) ** 2;
    if (e1 > ME2 || e2 > ME2 || e3 > ME2) { skipped++; continue; }
    used++;
    const az = zs[a], bz = zs[b], czv = zs[c];
    const den = (by - cy2) * (ax - cx2) + (cx2 - bx) * (ay - cy2);
    if (Math.abs(den) < 1e-12) continue;
    // varre células cujo CENTRO (xll + (col+0.5)*cs) pode cair no triângulo
    const c0 = Math.max(0, Math.floor((Math.min(ax, bx, cx2) - xll) / cs - 0.5));
    const c1 = Math.min(nc - 1, Math.ceil((Math.max(ax, bx, cx2) - xll) / cs - 0.5));
    const r0 = Math.max(0, Math.floor((Math.min(ay, by, cy2) - yll) / cs - 0.5));
    const r1 = Math.min(nr - 1, Math.ceil((Math.max(ay, by, cy2) - yll) / cs - 0.5));
    for (let r = r0; r <= r1; r++) {
      const py = yll + (r + 0.5) * cs;
      for (let col = c0; col <= c1; col++) {
        const px = xll + (col + 0.5) * cs;
        const l1 = ((by - cy2) * (px - cx2) + (cx2 - bx) * (py - cy2)) / den;
        const l2 = ((cy2 - ay) * (px - cx2) + (ax - cx2) * (py - cy2)) / den;
        const l3 = 1 - l1 - l2;
        if (l1 < -1e-9 || l2 < -1e-9 || l3 < -1e-9) continue;
        z[(nr - 1 - r) * nc + col] = l1 * az + l2 * bz + l3 * czv;  // linha 0 = topo
      }
    }
  }
  return { nc, nr, cs, xll, yll, z, tris: used, skipped };
}
/* MDT derivado de pontos LAS classificados como ground: sob galpões, pilhas e
   outros objetos não há retorno “ground”, embora exista terreno ao redor.
   Fecha SOMENTE ilhas de NoData inteiramente cercadas por células válidas.
   Cada ilha recebe um plano ajustado aos seus contornos — uma interpolação
   estável do terreno, sem prolongar o MDT além da borda do levantamento. */
async function tinFechaLacunasInternasMDT(g){
  if(!g||!g.z||!g.nc||!g.nr)return {celulas:0,lacunas:0};
  const {z,nc,nr,cs,xll,yll}=g, total=nc*nr, visto=new Uint8Array(total);
  let celulas=0,lacunas=0;
  const xy=i=>{const r=(i/nc)|0,c=i-r*nc;
    return [xll+(c+.5)*cs,yll+(nr-r-.5)*cs];};
  const plano=(borda)=>{
    let sx=0,sy=0,n=0,media=0;
    borda.forEach(i=>{const p=xy(i);sx+=p[0];sy+=p[1];media+=z[i];n++;});
    if(!n)return null;
    const ox=sx/n,oy=sy/n; media/=n;
    let xx=0,xyv=0,x1=0,yy=0,y1=0,zz=0,xz=0,yz=0;
    borda.forEach(i=>{const p=xy(i),x=p[0]-ox,y=p[1]-oy,v=z[i];
      xx+=x*x;xyv+=x*y;x1+=x;yy+=y*y;y1+=y;zz+=v;xz+=x*v;yz+=y*v;});
    const a=[[xx,xyv,x1,xz],[xyv,yy,y1,yz],[x1,y1,n,zz]];
    for(let k=0;k<3;k++){
      let p=k;for(let q=k+1;q<3;q++)if(Math.abs(a[q][k])>Math.abs(a[p][k]))p=q;
      if(Math.abs(a[p][k])<1e-10)return {a:0,b:0,c:media,ox:0,oy:0};
      if(p!==k){const t=a[p];a[p]=a[k];a[k]=t;}
      const d=a[k][k];for(let j=k;j<4;j++)a[k][j]/=d;
      for(let q=0;q<3;q++)if(q!==k){const f=a[q][k];for(let j=k;j<4;j++)a[q][j]-=f*a[k][j];}
    }
    return {a:a[0][3],b:a[1][3],c:a[2][3],ox,oy};
  };
  for(let ini=0;ini<total;ini++){
    if(visto[ini]||isFinite(z[ini]))continue;
    const fila=[ini],comp=[],borda=new Set();visto[ini]=1;let tocaBorda=false;
    for(let h=0;h<fila.length;h++){
      const i=fila[h],r=(i/nc)|0,c=i-r*nc;comp.push(i);
      if(r===0||c===0||r===nr-1||c===nc-1)tocaBorda=true;
      const viz=[[r-1,c],[r+1,c],[r,c-1],[r,c+1]];
      for(const q of viz){const rr=q[0],cc=q[1];
        if(rr<0||cc<0||rr>=nr||cc>=nc){tocaBorda=true;continue;}
        const j=rr*nc+cc;
        if(isFinite(z[j]))borda.add(j);else if(!visto[j]){visto[j]=1;fila.push(j);}
      }
    }
    /* NoData conectado à borda significa ausência fora do envelope — não é
       uma lacuna de objeto e nunca deve ser preenchido automaticamente. */
    if(tocaBorda||borda.size<3)continue;
    const P=plano(borda);
    if(!P)continue;
    for(const i of comp){const p=xy(i);z[i]=P.a*(p[0]-P.ox)+P.b*(p[1]-P.oy)+P.c;}
    celulas+=comp.length;lacunas++;
    if((lacunas&15)===0)await respira();
  }
  return {celulas,lacunas};
}
/* ============ CAVA → grade condicionada por breaklines ================
   Delaunay pura só enxerga proximidade. Em uma cava isso permite que um
   triângulo atravesse uma berma e ligue diretamente dois taludes distantes.
   A superfície abaixo é construída por FAIXAS: cada par consecutivo de
   pé/crista delimita uma única faixa, e a cota é interpolada pela distância
   às duas breaklines. O resultado coincide exatamente com as linhas de
   projeto, não cria diagonais entre bancos e fica NoData fora da interseção. */
function tinCavaArea(r){
  let a=0; if(!r)return 0;
  for(let i=0,j=r.length-1;i<r.length;j=i++)a+=r[j][0]*r[i][1]-r[i][0]*r[j][1];
  return Math.abs(a/2);
}
function tinCavaDist(r,x,y){
  let best=Infinity;
  for(let i=0;i<r.length;i++){
    const a=r[i],b=r[(i+1)%r.length],dx=b[0]-a[0],dy=b[1]-a[1],q=dx*dx+dy*dy;
    const t=Math.max(0,Math.min(1,q?((x-a[0])*dx+(y-a[1])*dy)/q:0));
    const d=(x-a[0]-t*dx)**2+(y-a[1]-t*dy)**2;
    if(d<best)best=d;
  }
  return Math.sqrt(best);
}
function tinCavaTriZ(x,y,a,b,c){
  const den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
  if(Math.abs(den)<1e-12)return null;
  const u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/den;
  const v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/den,w=1-u-v;
  return u>=-1e-8&&v>=-1e-8&&w>=-1e-8?u*a[2]+v*b[2]+w*c[2]:null;
}
function tinCavaRampZ(lines,x,y){
  if(!lines||lines.length<2)return null;
  for(let k=0;k+1<lines.length;k+=2){
    const A=lines[k],B=lines[k+1],n=Math.min(A.geom.length,B.geom.length,A.zg.length,B.zg.length);
    for(let i=0;i<n-1;i++){
      const a=[A.geom[i][0],A.geom[i][1],A.zg[i]],b=[A.geom[i+1][0],A.geom[i+1][1],A.zg[i+1]],
        c=[B.geom[i+1][0],B.geom[i+1][1],B.zg[i+1]],d=[B.geom[i][0],B.geom[i][1],B.zg[i]];
      const z1=tinCavaTriZ(x,y,a,b,c); if(z1!=null)return z1;
      const z2=tinCavaTriZ(x,y,a,c,d); if(z2!=null)return z2;
    }
  }
  return null;
}
async function tinCavaToGrid(L,cs,opt){
  opt=opt||{};
  const D=L&&L.cavaDesign,rs=(D&&D.rings||[]).filter(q=>q.ring&&q.ring.length>=3&&isFinite(q.z));
  if(rs.length<2)return null;
  const areas=rs.map(q=>tinCavaArea(q.ring)),outerI=areas.indexOf(Math.max(...areas)),outer=rs[outerI].ring;
  const terrain=opt.terrain||(S.rasters||[]).find(r=>String(r.id)===String(D.rasterId))?.d||null;
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  outer.forEach(p=>{minX=Math.min(minX,p[0]);maxX=Math.max(maxX,p[0]);minY=Math.min(minY,p[1]);maxY=Math.max(maxY,p[1]);});
  /* Para a borda não virar uma escada grossa, tenta a resolução nativa do
     MDT. Em cavas enormes limita a grade a 600 mil células: conserva o
     acabamento sem transformar a classificação por bancos em uma espera
     excessiva ou esgotar a memória do navegador. */
  if(terrain&&terrain.cs>0)cs=Math.min(cs,terrain.cs);
  const est=Math.max(1,(maxX-minX)/cs)*(Math.max(1,(maxY-minY)/cs));
  if(!opt.unlimited&&est>600000)cs*=Math.sqrt(est/600000);
  const nc=Math.max(1,Math.round((maxX-minX)/cs)+1),nr=Math.max(1,Math.round((maxY-minY)/cs)+1),
    xll=minX-cs/2,yll=minY-cs/2,z=new Float32Array(nc*nr).fill(NaN);
  const expanding=areas.at(-1)>areas[0];
  const prep=rs.map(q=>{
    let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
    q.ring.forEach(p=>{x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1]);});
    return {...q,x0,y0,x1,y1};
  });
  const dentro=(q,x,y)=>x>=q.x0&&x<=q.x1&&y>=q.y0&&y<=q.y1&&pointInRing(x,y,q.ring);
  let rampBox=null;
  if(D.rampLines&&D.rampLines.length){
    rampBox={x0:Infinity,y0:Infinity,x1:-Infinity,y1:-Infinity};
    D.rampLines.forEach(a=>a.geom.forEach(p=>{rampBox.x0=Math.min(rampBox.x0,p[0]);
      rampBox.x1=Math.max(rampBox.x1,p[0]);rampBox.y0=Math.min(rampBox.y0,p[1]);rampBox.y1=Math.max(rampBox.y1,p[1]);}));
  }
  let valid=0;
  for(let row=0;row<nr;row++){
    if((row&127)===0){await respira();if(typeof showLoad==='function'&&nr>500)
      showLoad(`Interpolando cava por bancos — ${(100*row/nr).toFixed(0)}%`);}
    const y=yll+(nr-1-row+.5)*cs;
    for(let col=0;col<nc;col++){
      const x=xll+(col+.5)*cs;
      if(!dentro(prep[outerI],x,y))continue;
      let zv=null,A=null,B=null;
      /* Os offsets da cava são anéis aninhados. Basta localizar a primeira
         mudança dentro/fora; não é necessário comparar todos os pares. */
      if(expanding){
        if(dentro(prep[0],x,y))zv=prep[0].z;
        else for(let i=1;i<prep.length;i++)if(dentro(prep[i],x,y)){A=prep[i-1];B=prep[i];break;}
      }else{
        let ultimo=prep[0];
        for(let i=1;i<prep.length;i++){
          if(!dentro(prep[i],x,y)){A=ultimo;B=prep[i];break;}
          ultimo=prep[i];
        }
        if(!A)zv=prep.at(-1).z;
      }
      if(A&&B){
        const da=tinCavaDist(A.ring,x,y),db=tinCavaDist(B.ring,x,y),s=da+db;
        zv=s>1e-9?(A.z*db+B.z*da)/s:(A.z+B.z)/2;
      }
      if(zv==null)continue;
      if(rampBox&&x>=rampBox.x0&&x<=rampBox.x1&&y>=rampBox.y0&&y<=rampBox.y1){
        const rz=tinCavaRampZ(D.rampLines,x,y);if(rz!=null)zv=rz;
      }
      /* Extrapola os taludes analíticos e corta somente no fim, exatamente
         no encontro projeto × terreno. Essa ordem evita bordas "voando". */
      if((D.cortar||opt.forceCut)&&terrain){
        const tz=sampleZbil(terrain,x,y);
        if(!Number.isFinite(tz)||(D.up?zv<tz-cs*.05:zv>tz+cs*.05))continue;
      }
      z[row*nc+col]=zv;valid++;
    }
  }
  return {nc,nr,cs,xll,yll,z,tris:0,skipped:0,cavaBreaklines:true,valid};
}
/* ---------- marching squares: curvas de nível a partir da grade ---------- */
function* contourGridSteps(d, interval, origin=0) {
  if (!Number.isFinite(interval) || interval <= 0 || !Number.isFinite(origin))
    throw new Error('Equidistância ou cota de referência inválida.');
  const {nc,nr,cs,xll,yll,z} = d;
  if (nc < 2 || nr < 2) return [];
  const missing = new Set();
  for (const raw of [d.noData,d.nodata,d._nd]) {
    if (raw == null || raw === '' || !Number.isFinite(Number(raw))) continue;
    missing.add(Number(raw));
    if (z instanceof Float32Array) missing.add(Math.fround(Number(raw)));
  }
  // A block owns cells, so its bounds include the samples on its right and bottom edges.
  const side=16, cols=Math.ceil((nc-1)/side), rows=Math.ceil((nr-1)/side);
  const low=new Float64Array(cols*rows), high=new Float64Array(cols*rows);
  const progress={stage:'Indexando cotas',done:0,total:low.length};
  let minimum=Infinity,maximum=-Infinity;
  for (let by=0; by<rows; by++) {
    const y0=by*side,y1=Math.min(nr-1,y0+side);
    for (let bx=0; bx<cols; bx++) {
      const x0=bx*side,x1=Math.min(nc-1,x0+side),block=by*cols+bx;
      let lo=Infinity,hi=-Infinity;
      for (let row=y0; row<=y1; row++) {
        const stop=row*nc+x1;
        for (let i=row*nc+x0; i<=stop; i++) {
          const v=z[i];
          if (!Number.isFinite(v) || (missing.size && missing.has(v))) continue;
          if (v<lo) lo=v;
          if (v>hi) hi=v;
        }
      }
      low[block]=lo; high[block]=hi;
      if (lo<minimum) minimum=lo;
      if (hi>maximum) maximum=hi;
      if ((block&127)===127) {progress.done=block+1;yield progress;}
    }
  }
  if (!(minimum<maximum)) return [];
  const first=origin+Math.ceil((minimum-origin)/interval)*interval;
  const out=[];
  progress.stage='Traçando curvas'; progress.done=0;
  progress.total=Math.max(1,Math.floor((maximum-first)/interval)+1);
  // Edges are TL→TR→BR→BL→TL. At saddle points keep the same pair ordering.
  const edges=[[],[0,3],[0,1],[1,3],[1,2],[0,1,2,3],[0,2],[2,3],
               [2,3],[0,2],[0,1,2,3],[1,2],[1,3],[0,1],[0,3],[]];
  for (let level=first; level<=maximum; level+=interval) {
    if (level+interval<=level) throw new Error('Equidistância abaixo da precisão da cota.');
    const nodes=new Map(), at=[], points=[];
    function append(x,y) {
      // Keep the existing millimetre join tolerance and row-major insertion order.
      const key=x.toFixed(3)+','+y.toFixed(3);
      let node=nodes.get(key);
      if (!node) {node={ends:[],cursor:0}; nodes.set(key,node);}
      node.ends.push(points.length);
      at.push(node);points.push([x,y]);
    }
    for (let by=0; by<rows; by++) {
      const active=[];
      for (let bx=0; bx<cols; bx++) {
        const i=by*cols+bx;
        if (low[i]<level && level<=high[i]) active.push(bx);
      }
      const y0=by*side,y1=Math.min(nr-1,y0+side);
      for (let row=y0; active.length && row<y1; row++) {
        const top=yll+(nr-1-row)*cs,bottom=yll+(nr-2-row)*cs,off=row*nc;
        for (let j=0; j<active.length; j++) {
          const x0=active[j]*side,x1=Math.min(nc-1,x0+side);
          for (let col=x0; col<x1; col++) {
            const i=off+col, a=z[i], b=z[i+1], c=z[i+nc+1], e=z[i+nc];
            const mask=(a<level?1:0)|(b<level?2:0)|(c<level?4:0)|(e<level?8:0);
            if (!mask || mask===15) continue;
            if (!Number.isFinite(a)||!Number.isFinite(b)||!Number.isFinite(c)||!Number.isFinite(e)) continue;
            if (missing.size && (missing.has(a)||missing.has(b)||missing.has(c)||missing.has(e))) continue;
            const left=xll+col*cs,right=xll+(col+1)*cs;
            for (const edge of edges[mask]) {
              switch (edge) {
                case 0: append(left+(level-a)/(b-a)*(right-left),top); break;
                case 1: append(right,top+(level-b)/(c-b)*(bottom-top)); break;
                case 2: append(right+(level-c)/(e-c)*(left-right),bottom); break;
                case 3: append(left,bottom+(level-e)/(a-e)*(top-bottom)); break;
              }
            }
          }
          if ((j&127)===127) yield progress;
        }
      }
      if ((by&3)===3) yield progress;
    }
    nodes.clear();
    const used=new Uint8Array(points.length/2);
    for (let start=0; start<points.length; start+=2) {
      if ((start&8191)===0) yield progress;
      if (used[start/2]) continue;
      used[start/2]=1;
      const forward=[points[start],points[start+1]],backward=[];
      for (const side of [1,0]) {
        const part=side?forward:backward;
        let node=at[start+side],added=0;
        // Each incidence is consumed once, including branches and coincident endpoints.
        while (node.cursor<node.ends.length && added<500000) {
          const segment=Math.floor(node.ends[node.cursor++]/2);
          if (used[segment]) continue;
          used[segment]=1;
          const next=2*segment+(at[2*segment]===node?1:0);
          part.push(points[next]);node=at[next];
          if ((++added&8191)===0) yield progress;
        }
      }
      out.push({z:level,pts:backward.length?backward.reverse().concat(forward):forward});
    }
    progress.done++;
    yield progress;
  }
  return out;
}

function contourGrid(d,interval,origin=0) {
  const steps=contourGridSteps(d,interval,origin);
  let step;
  do {step=steps.next();} while (!step.done);
  return step.value;
}

function contourPrecision(interval) {
  const [mantissa, exponent='0']=String(interval).toLowerCase().split('e');
  return Math.min(12,Math.max(0,(mantissa.split('.')[1]||'').length-Number(exponent)));
}

function contourElevation(level, interval) {
  return Number(level.toFixed(contourPrecision(interval)));
}

let contourJob=null;
async function generateRasterContours(raster,interval,readyGrid,consume) {
  const project=S.projectId, generation=window.GeoMineSessionAutosave?.state?.generation;
  const current=()=>S.projectId===project && window.GeoMineSessionAutosave?.state?.generation===generation &&
    S.rasters.includes(raster);
  if (contourJob && !contourJob.cancelled && contourJob.current()) {
    toast('A geração de curvas já está em andamento.');return false;
  }
  const job={current,cancelled:false};
  contourJob=job;
  const check=()=>{
    if (contourJob!==job || job.cancelled || !current()) throw new DOMException('Geração de curvas cancelada.','AbortError');
  };
  let shown=false, outcome;
  try {
    const grid=readyGrid || await gridProd(raster,'gerar as curvas de nível');
    check();
    if (!grid?.z || grid.z.length!==grid.nc*grid.nr) throw new Error('Grade de elevação indisponível.');
    if (!readyGrid && grid.nc*grid.nr>60e6 && !confirm('Grade de '+(grid.nc*grid.nr/1e6).toFixed(0)+' M células. Continuar?')) return false;
    shown=true;
    showLoad('Gerando curvas de '+interval+' m sobre '+grid.nc+'×'+grid.nr+'…');
    await cedeUI();check();
    const start=performance.now(),steps=contourGridSteps(grid,interval);
    let nextYield=start+20, nextPaint=start,stage='',step;
    while (!(step=steps.next()).done) {
      const now=performance.now();
      if (now<nextYield) continue;
      if (now>=nextPaint || stage!==step.value.stage) {
        if (stage!==step.value.stage) {stage=step.value.stage;showLoad(stage+' · '+raster.name);}
        window.GeoMineLoadProgress?.set(step.value.done/step.value.total);
        nextPaint=now+150;
      }
      await cedeUI();check();nextYield=performance.now()+20;
    }
    const traceMs=performance.now()-start;
    check();
    showLoad('Preparando curvas para o mapa…');
    await cedeUI();check();
    await consume(step.value,grid,traceMs,check);
    return true;
  } catch (error) {
    outcome=error.name==='AbortError'?'cancel':'error';
    if (outcome==='error' && current()) toast('Falha ao gerar curvas: '+error.message);
    return false;
  } finally {
    if (contourJob===job) {
      contourJob=null;
      if (shown && current() && !job.cancelled) hideLoad(outcome);
      else if (shown && !job.cancelled && S.projectId===project && window.GeoMineSessionAutosave?.state?.generation===generation) hideLoad('cancel');
    }
  }
}

/* ---------- Ferramentas de geometria (Geoproc) ----------
   Todas trabalham no CRS de trabalho; a saída é criada em S.workCRS.        */
function gtRings(L,f){          // anéis reprojetados p/ o CRS de trabalho
  if(!f.geom) return [];
  const rings=(f.multi&&Array.isArray(f.geom[0][0]))?f.geom:[f.geom];
  return rings.map(r=>r.map(pt=>reproj(L.crs,S.workCRS,pt[0],pt[1])));
}
function gtZg(f){                // Z da geometria com o MESMO aninhamento de gtRings
  if(!f||!Array.isArray(f.geom)||!f.geom.length)return null;
  const vector=v=>Array.isArray(v)||ArrayBuffer.isView(v);
  const nested=Array.isArray(f.geom[0])&&Array.isArray(f.geom[0][0]);
  const rings=nested?f.geom:[f.geom],raw=f.zg;
  const number=v=>{
    if(typeof v==='number')return Number.isFinite(v)?v:null;
    if(typeof v!=='string'||!v.trim())return null;
    const s=v.trim().replace(',','.');
    return /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s)&&Number.isFinite(Number(s))?Number(s):null;
  };
  const result=rings.map((ring,ri)=>{
    let values=raw;
    /* Mesclas antigas achataram uma única parte XY, mas deixaram zg=[zs].
       Desembrulhar essa parte é inequívoco; nunca achatar várias partes ou
       deslocar cotas quando a contagem de vértices não corresponde. */
    if(vector(raw)){
      if(vector(raw[0]))values=raw.length===rings.length?raw[ri]:null;
      else if(rings.length>1)values=raw.length===rings.length?raw[ri]:null;
    }
    if(vector(values)&&values.length!==ring.length)values=null;
    return ring.map((pt,vi)=>raw==null?number(pt[2]):number(vector(values)?values[vi]:values));
  });
  return result.some(r=>r.some(z=>z!==null))?result:null;
}
function gtZSource(){ return document.getElementById('gtZSrc').value; }
function gtActiveRaster(){
  const id=+document.getElementById('gtRaster').value;
  return S.rasters.find(r=>r.id===id)||null;
}

/* Núcleo único da densificação. Trata corretamente:
   - linhas abertas;
   - polígonos fechados mesmo quando o último vértice não repete o primeiro;
   - Z embutido no ponto e Z separado em `zg`;
   - segmentos menores que o passo, preservando sempre os vértices originais. */
function densificaRing(r,zr,step,closed){
  if(!Array.isArray(r)||r.length<2||!(step>0))
    return {pts:Array.isArray(r)?r.map(p=>p.slice()):[],zs:Array.isArray(zr)?zr.slice():null};
  const eq=(a,b)=>Math.hypot((a[0]||0)-(b[0]||0),(a[1]||0)-(b[1]||0))<1e-9;
  const repetido=closed&&r.length>2&&eq(r[0],r[r.length-1]);
  const base=repetido?r.slice(0,-1):r.slice();
  const zbase=Array.isArray(zr)&&zr.length===r.length
    ? (repetido?zr.slice(0,-1):zr.slice()) : null;
  if(base.length<2)return {pts:r.map(p=>p.slice()),zs:zbase?zbase.slice():null};
  const out=[],zo=zbase?[]:null, nseg=closed?base.length:base.length-1;
  for(let i=0;i<nseg;i++){
    const a=base[i],b=base[(i+1)%base.length];
    out.push(a.slice()); if(zo)zo.push(zbase[i]);
    const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy);
    if(!(d>1e-12))continue;
    const n=Math.floor(d/step-1e-10);
    for(let k=1;k<=n;k++){
      const t=k*step/d;if(t>=1-1e-10)break;
      const p=[a[0]+dx*t,a[1]+dy*t];
      // preserva dimensões adicionais presentes diretamente na geometria
      for(let j=2;j<Math.max(a.length,b.length);j++){
        const av=+a[j],bv=+b[j];
        p[j]=isFinite(av)&&isFinite(bv)?av+(bv-av)*t:(isFinite(av)?av:(isFinite(bv)?bv:undefined));
      }
      out.push(p);
      if(zo){
        const za=+zbase[i],zb=+zbase[(i+1)%zbase.length];
        zo.push(isFinite(za)&&isFinite(zb)?za+(zb-za)*t:(isFinite(za)?za:(isFinite(zb)?zb:null)));
      }
      if(out.length>2000000)throw new Error('densificação excederia 2 milhões de vértices; aumente o espaçamento');
    }
  }
  if(closed){
    out.push(out[0].slice()); if(zo)zo.push(zo[0]);
  }else{
    out.push(base[base.length-1].slice()); if(zo)zo.push(zbase[zbase.length-1]);
  }
  return {pts:out,zs:zo};
}

/* Variações de densificação usadas pela janela do Editor de Vetores.
   - distância: distância MÁXIMA entre vértices (cada segmento é dividido
     em ceil(comprimento/distância), portanto nunca ultrapassa o valor);
   - intervalos: divide cada segmento original em N partes iguais;
   - vertices: insere exatamente N vértices em cada segmento original.
   Todos os modos preservam os vértices e o Z original/interpolado. */
function densificaRingModo(r,zr,modo,valor,closed){
  if(modo==='distancia')return densificaRing(r,zr,valor,closed);
  const nInt=modo==='vertices'?Math.round(valor)+1:Math.round(valor);
  if(!Array.isArray(r)||r.length<2||!(nInt>=1))
    return {pts:Array.isArray(r)?r.map(p=>p.slice()):[],zs:Array.isArray(zr)?zr.slice():null};
  const eq=(a,b)=>Math.hypot((a[0]||0)-(b[0]||0),(a[1]||0)-(b[1]||0))<1e-9;
  const repetido=closed&&r.length>2&&eq(r[0],r[r.length-1]);
  const base=repetido?r.slice(0,-1):r.slice();
  const zbase=Array.isArray(zr)&&zr.length===r.length
    ?(repetido?zr.slice(0,-1):zr.slice()):null;
  const out=[],zo=zbase?[]:null,nseg=closed?base.length:base.length-1;
  for(let i=0;i<nseg;i++){
    const a=base[i],b=base[(i+1)%base.length];
    out.push(a.slice());if(zo)zo.push(zbase[i]);
    for(let k=1;k<nInt;k++){
      const t=k/nInt,p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
      for(let j=2;j<Math.max(a.length,b.length);j++){
        const av=+a[j],bv=+b[j];
        p[j]=isFinite(av)&&isFinite(bv)?av+(bv-av)*t:(isFinite(av)?av:(isFinite(bv)?bv:undefined));
      }
      out.push(p);
      if(zo){
        const za=+zbase[i],zb=+zbase[(i+1)%zbase.length];
        zo.push(isFinite(za)&&isFinite(zb)?za+(zb-za)*t:(isFinite(za)?za:(isFinite(zb)?zb:null)));
      }
      if(out.length>2000000)throw new Error('densificação excederia 2 milhões de vértices; reduza os intervalos');
    }
  }
  if(closed){out.push(out[0].slice());if(zo)zo.push(zo[0]);}
  else{out.push(base[base.length-1].slice());if(zo)zo.push(zbase[zbase.length-1]);}
  return {pts:out,zs:zo};
}

/* Densificar: insere vértices a cada `step` m ao longo dos segmentos,
   preservando TODOS os vértices originais (a forma não muda).              */
function gtDensify(opcoes){
  opcoes=opcoes||{};
  const selEl=document.getElementById('gtLayer');
  const escolhido=selEl?S.layers.find(l=>String(l.id)===selEl.value):null;
  const selecionado=(typeof processingLayer==='function')?processingLayer():activeLayer();
  const L=(selecionado&&selecionado.gtype!=='point')?selecionado:escolhido;
  if(!L){ toast('Selecione uma camada'); return; }
  if(L.gtype==='point'){ toast('Densificação vale para linhas/polígonos'); return; }
  if(selEl)selEl.value=String(L.id);
  const modo=opcoes.modo||'distancia';
  const step=+(opcoes.valor??document.getElementById('gtStep').value);
  if(!(step>0)){ toast('Valor de densificação inválido'); return; }
  if(modo!=='distancia'&&!Number.isInteger(step)){toast('Intervalos/vértices devem ser números inteiros');return;}
  let nIn=0,nOut=0,feats;
  try{
    feats=L.features.map(f=>{
      const zgeo=gtZg(f),zgOut=[];
      const rings=gtRings(L,f).map((r,ri)=>{
        const zr=zgeo&&zgeo[ri]&&zgeo[ri].length===r.length?zgeo[ri]:null;
        const d=densificaRingModo(r,zr,modo,step,L.gtype==='polygon');
        nIn+=r.length;nOut+=d.pts.length;zgOut.push(d.zs);
        return d.pts;
      });
      const ft={geom:rings.length>1?rings:rings[0],multi:rings.length>1,props:{...f.props}};
      if(zgOut.some(Boolean))ft.zg=rings.length>1?zgOut.map(v=>v||[]):zgOut[0];
      return ft;
    });
  }catch(e){toast('Densificação cancelada: '+e.message);return;}
  const criterio=modo==='distancia'?step+' m':(modo==='intervalos'?step+' intervalos':step+' vértices/segmento');
  const nova=addLayer({undo:true,sourceLayer:L,name:L.name+' — densif. '+criterio, gtype:L.gtype, crs:S.workCRS,
    features:feats, fields:(L.fields||[]).map(f=>({...f})), color:'#7aa2f7'});
  if(nova&&L.sym){nova.sym=JSON.parse(JSON.stringify(L.sym));drawLayer(nova);}
  document.getElementById('gtOut').innerHTML=
    `Densificação: <b>${nIn.toLocaleString('pt-BR')}</b> → <b>${nOut.toLocaleString('pt-BR')}</b> vértices `+
    `(${criterio}) em ${feats.length} feições.`;
  if(nOut===nIn)toast(modo==='distancia'
    ?`Nenhum segmento excede ${step} m; reduza o espaçamento`
    :'O critério informado não acrescentou vértices');
  else toast(`Densificação concluída: ${nIn.toLocaleString('pt-BR')} → ${nOut.toLocaleString('pt-BR')} vértices`);
  refreshTinPanel(); refreshGtPanel();
}

/* Extrair vértices: linhas/polígonos -> camada de PONTOS,
   com FID, VTX, X, Y e (opcional) Z amostrado de uma superfície.           */
async function gtExtractVertices(){
  const L=S.layers.find(l=>String(l.id)===document.getElementById('gtLayer').value);
  if(!L){ toast('Selecione uma camada'); return; }
  const wantZ=document.getElementById('gtVtxZ').checked;
  const src=gtZSource();                                  // 'surf' | 'geom'
  const R=(wantZ&&src==='surf')? gtActiveRaster() : null;
  if(wantZ && src==='surf' && !R){ toast('Marque uma superfície para amostrar o Z'); return; }
  const GR=R? await gridProd(R,'extrair os vértices') : null;                   // grade NATIVA da superfície
  if(wantZ && src==='geom' && !L.features.some(f=>f.zg)){
    toast('Esta camada não tem Z na geometria (shape 2D) — use a fonte "Superfície"'); return; }
  const feats=[]; let semZ=0;
  L.features.forEach((f,fi)=>{
    const zgeo=(wantZ&&src==='geom')? gtZg(f) : null;
    gtRings(L,f).forEach((ring,ri)=>{
      ring.forEach((pt,vi)=>{
        const props={FID:fi, ANEL:ri, VTX:vi,
          X:+pt[0].toFixed(3), Y:+pt[1].toFixed(3)};
        if(wantZ){
          let z=NaN;
          if(src==='geom'){ z=zgeo&&zgeo[ri]? zgeo[ri][vi] : NaN; }
          else { z=sampleZbil(GR,pt[0],pt[1]); }
          if(isNaN(z)) semZ++;
          props.Z=isNaN(z)? null : +z.toFixed(2);
        }
        feats.push({geom:[pt], multi:false, props});
      });
    });
  });
  if(!feats.length){ toast('Nenhum vértice extraído'); return; }
  const fields=[{name:'FID',type:'N',length:10,decimal:0},{name:'ANEL',type:'N',length:4,decimal:0},
    {name:'VTX',type:'N',length:8,decimal:0},{name:'X',type:'N',length:14,decimal:3},
    {name:'Y',type:'N',length:14,decimal:3}];
  if(wantZ) fields.push({name:'Z',type:'N',length:10,decimal:2});
  addLayer({undo:true,sourceLayer:L,name:L.name+' — vértices'+(wantZ?' +Z':''), gtype:'point', crs:S.workCRS,
    features:feats, fields, color:'#e0af68'});
  const zsrc=wantZ? (src==='geom'?'Z da geometria (3D)':'superfície "'+esc(R.name)+'"') : '';
  document.getElementById('gtOut').innerHTML=
    `Vértices extraídos: <b>${feats.length.toLocaleString('pt-BR')}</b>`+
    (wantZ?` · Z de ${zsrc}${semZ?` · <b>${semZ}</b> sem Z (nulo)`:''}`:'')+`.`;
  refreshTinPanel(); refreshGtPanel();
}

/* Extrair Z: preenche/cria o campo Z nos PONTOS da camada,
   amostrando a superfície escolhida (bilinear).                            */
async function gtExtractZ(){
  const L=S.layers.find(l=>String(l.id)===document.getElementById('gtLayer').value);
  if(!L){ toast('Selecione uma camada'); return; }
  const src=gtZSource();
  const R=(src==='surf')? gtActiveRaster() : null;
  if(src==='surf' && !R){ toast('Marque a superfície de onde extrair o Z'); return; }
  const GR=R? await gridProd(R,'extrair a cota Z') : null;                   // grade NATIVA da superfície
  if(src==='geom' && !L.features.some(f=>f.zg)){
    toast('Esta camada não tem Z na geometria (shape 2D) — use a fonte "Superfície"'); return; }
  if(L.gtype!=='point'){
    toast('Para linhas/polígonos use "Extrair vértices" com a opção de Z'); return;
  }
  // Como no QGIS: GERA UMA CAMADA NOVA com o campo Z, sem alterar a original
  let ok=0, fora=0;
  const feats=L.features.map(f=>{
    const pt=reproj(L.crs,S.workCRS,f.geom[0][0],f.geom[0][1]);
    let z=NaN;
    if(src==='geom'){ const zg=gtZg(f); z=zg? zg[0][0] : NaN; }
    else z=sampleZbil(GR,pt[0],pt[1]);
    const props={...f.props};
    if(isNaN(z)){ props.Z=null; fora++; } else { props.Z=+z.toFixed(2); ok++; }
    return {geom:[[pt[0],pt[1]]], multi:false, props};
  });
  const fields=(L.fields||[]).map(f=>({...f}));
  if(!fields.some(f=>f.name==='Z')) fields.push({name:'Z',type:'N',length:10,decimal:2});
  addLayer({undo:true,sourceLayer:L,name:L.name+' — com Z', gtype:'point', crs:S.workCRS,
    features:feats, fields, color:'#9ece6a'});
  const zsrc=(src==='geom')?'Z da geometria (3D)':'superfície "'+esc(R.name)+'"';
  document.getElementById('gtOut').innerHTML=
    `Nova camada "${esc(L.name)} — com Z" (${zsrc}): <b>${ok}</b> preenchido(s)`+
    (fora?` · <b>${fora}</b> sem Z (nulo)`:'')+`.`;
  refreshTinPanel(); refreshGtPanel();
}

function refreshGtPanel(){
  const sel=document.getElementById('gtLayer'); if(!sel) return;
  const cur=sel.value;
  sel.innerHTML=S.layers.length
    ? S.layers.map(l=>`<option value="${l.id}">${esc(l.name)} (${l.gtype}, ${l.features.length})</option>`).join('')
    : '<option value="">— nenhuma camada —</option>';
  const ativa=(typeof processingLayer==='function')?processingLayer():activeLayer();
  if(ativa&&S.layers.includes(ativa))sel.value=String(ativa.id);
  else if(S.layers.some(l=>String(l.id)===cur)) sel.value=cur;
  const rs=document.getElementById('gtRaster');
  const curR=rs.value;
  rs.innerHTML=S.rasters.length
    ? S.rasters.map(r=>`<option value="${r.id}">${esc(r.name)}</option>`).join('')
    : '<option value="">— nenhuma superfície —</option>';
  if(S.rasters.some(r=>String(r.id)===curR)) rs.value=curR;
  refreshCtPanel();
  refreshMeasPanel();
  refreshClipPanel();
  refreshPubList();
}
const rasRecorte=(()=>{
  const el=id=>document.getElementById(id),engine=()=>GeoMineCZonal.engine;
  let ocupado=false;
  function grupos(L,campo){
    const mapa=new Map();
    for(const f of L.features){
      const valor=campo?f.props?.[campo]:null;
      const chave=valor==null||valor===''?null:valor;
      if(!mapa.has(chave))mapa.set(chave,{valor:chave,nome:campo?String(chave??'(sem valor)'):L.name,features:[]});
      mapa.get(chave).features.push(f);
    }
    return [...mapa.values()].sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR',{numeric:true}));
  }
  function campos(){
    const L=S.layers.find(l=>String(l.id)===el('clMask').value),select=el('clField'),antigo=select.value;
    const nomes=L?attrFilterFields(L):[];
    select.replaceChildren(new Option('Máscara inteira — um GeoTIFF',''),...nomes.map(n=>new Option(n,n)));
    select.value=nomes.includes(antigo)?antigo:'';previa();
  }
  function previa(){
    const L=S.layers.find(l=>String(l.id)===el('clMask').value),campo=el('clField').value,hint=el('clFieldHint');
    hint.textContent='';
    if(L&&campo){
      const itens=grupos(L,campo),nomes=itens.slice(0,8).map(g=>g.nome);
      hint.textContent=itens.length+' valor(es) em '+campo+' · '+nomes.join(', ')+(itens.length>8?'…':'');
    }
  }
  function geometria(L,grupo,crs){
    const polys=[];
    for(const f of grupo.features){
      if(!f.geom?.length)continue;
      const partes=engine().polygonMP(L,f,crs);
      for(const p of partes)polys.push(p);
    }
    return polys.length?polygonClipping.union(polys):[];
  }
  function janela(g,mp,cortar,folga){
    const dx=g.cs,dy=g.csy||dx,top=g.yll+g.nr*dy;
    let esq=0,dir=g.nc,ini=0,fim=g.nr;
    if(cortar){
      const {xmin,ymin,xmax,ymax}=engine().prepared(mp);
      esq=Math.max(0,Math.floor((xmin-folga-g.xll)/dx));
      dir=Math.min(dir,Math.ceil((xmax+folga-g.xll)/dx));
      ini=Math.max(0,Math.floor((top-ymax-folga)/dy));
      fim=Math.min(fim,Math.ceil((top-ymin+folga)/dy));
    }
    return {col:esq,row:ini,nc:dir-esq,nr:fim-ini,xll:g.xll+esq*dx,yll:top-fim*dy};
  }
  function grade(g,jan,crs){
    const n=jan.nc*jan.nr;
    const d={nc:jan.nc,nr:jan.nr,xll:jan.xll,yll:jan.yll,cs:g.cs,csy:g.csy||g.cs,crs,
      native:true,z:new Float32Array(n).fill(NaN)};
    if(g._coverDetail)d._coverDetail=new Uint8Array(n);
    if(g._cnClass)d._cnClass=new Uint8Array(n);
    return d;
  }
  function classesLocais(meta,g,isC){
    const chave=(codigo,v)=>codigo+'|'+Math.fround(v);
    const tabela=new Map(),totais=new Map();
    for(const cls of meta?.classes||[]){
      const valor=isC?cls.c:cls.cn;
      if(!Number.isFinite(valor))continue;
      const cod=isC&&g._coverDetail?cls.coverId||0:!isC&&g._cnClass?cls.broad||0:0;
      const k=chave(cod,valor);
      if(!tabela.has(k))tabela.set(k,cls);
    }
    return {
      somar(k,v,a){
        const codigo=isC?g._coverDetail?.[k]:g._cnClass?.[k],key=chave(codigo||0,v);
        const base=tabela.get(key);if(!base)return;
        if(!totais.has(key)){
          const cl={};
          for(const campo of ['key','nome','cor','broad','coverId','cn','c','sourceClass','dnitMaterial','cReference'])
            if(base[campo]!=null)cl[campo]=base[campo];
          totais.set(key,{...cl,count:0,areaM2:0});
        }
        const cl=totais.get(key);cl.count++;cl.areaM2+=a;
      },
      lista:()=>[...totais.values()]
    };
  }
  function simbolos(estilo,classes,isC){
    const s=structuredClone(estilo||{mode:'hipso_hs',opacity:.8});
    if(!classes)return s;
    const totais=new Map(classes.map(c=>[(isC?(c.coverId??''):'')+'|'+Math.fround(isC?c.c:c.cn),c.count]));
    for(const k of ['classes','coverClasses']){
      if(!rasTemClassesCobertura(s[k]))continue;
      s[k]=s[k].map(c=>({...c,count:totais.get((isC?(c.coverId??''):'')+'|'+Math.fround(c.value))||0})).filter(c=>c.count>0);
    }
    return s;
  }
  function metadados(meta,d,classes){
    const m={};
    for(const k of ['method','product','profile','settings','sourceLabel','sourceOrthoId','sourceOrthoName','pixelCRS',
      'reference','componentsReference','guidanceReference','soilReference','soilDescription','rangePolicy','slopeCriterion',
      'mdt','mdtId','grupo','rock','ant','veg','algoritmo','assumptions']){
      if(meta?.[k]!=null)m[k]=structuredClone(meta[k]);
    }
    Object.assign(m,{classes,workCRS:d.crs,cellSize:d.cs,cellSizeY:d.csy});
    if(d._cnClass)m.coverCodes=cnCoverPack(d._cnClass);
    if(d._coverDetail)m.coverDetailCodes=cnCoverPack(d._coverDetail,8);
    return m;
  }
  async function recortar(r,L,grupo,op){
    const {g,crs,isC,fator,inteira,origem,exclusoes,check}=op;
    const mascara=geometria(L,grupo,crs);
    if(!mascara.length)return {nome:grupo.nome,aviso:'Sem geometria de polígono'};
    const alvo=op.inverter?polygonClipping.difference(inteira,mascara):mascara;
    let area=alvo.length?polygonClipping.intersection(origem,alvo):[];
    if(!area.length)return {nome:grupo.nome,aviso:'Sem interseção com o raster'};
    let removed=[];
    if(exclusoes){
      removed=exclusoes.removed?.length?polygonClipping.intersection(alvo,exclusoes.removed):[];
      area=polygonClipping.intersection(area,exclusoes.kept);
      if(!area.length)return {nome:grupo.nome,aviso:'Sem área após as exclusões'};
    }
    const jan=janela(g,area,op.cortar&&!op.inverter,op.folga);
    const d=grade(g,jan,crs),semDado=op.semDado,cn=r._cnOrto||r.quantity==='curveNumber',
      meta=isC||r._runoffOrto?r.runoffMeta:cn?r.cnMeta:null;
    const categorias=meta?.classes?.length?classesLocais(meta,g,isC):null;
    let celulas=0;
    const guardar=(k,a)=>{
      const v=g.z[k];if(!Number.isFinite(v)||semDado.has(v))return;
      const i=(Math.floor(k/g.nc)-jan.row)*jan.nc+(k%g.nc-jan.col);
      d.z[i]=v;celulas++;
      if(d._cnClass)d._cnClass[i]=g._cnClass[k];
      if(d._coverDetail)d._coverDetail[i]=g._coverDetail[k];
      categorias?.somar(k,v,a*(fator||1));
    };
    let stats;
    if(isC)stats=await engine().integrate(g,area,{check,onArea:guardar,noData:semDado});
    else await engine().visitMaskCells(g,area,{check},guardar);
    check();
    const setor=op.campo?op.campo+' '+grupo.nome:L.name;
    const nome=r.name+' — '+(op.inverter?'fora de ':'')+setor;
    const classes=categorias?.lista(),agora=new Date().toISOString();
    const rings=area.flat().map(ring=>crs===S.workCRS?ring:ring.map(p=>proj4(crs,S.workCRS,p)));
    const produto={name:nome,d,quantity:r.quantity,unit:r.unit,style:simbolos(r.style,classes,isC),
      src:{kind:'raster-mask-clip',file:r.name,at:agora,maskLayer:L.name,clipField:op.campo,clipValue:grupo.valor,
        inverted:op.inverter},visible:true,overlay:null,_exactClipRings:rings,_tinAutoClip:false};
    if(isC||cn||r._runoffOrto){
      const m=metadados(meta,d,classes||[]);
      m.limite=op.campo?L.name+' · '+setor:setor;
      if(isC){
        produto.quantity='runoffCoefficient';produto.unit='dimensionless';produto._runoffOrto=!!r._runoffOrto;
        const bruta=engine().prepared(alvo).area*fator,excluida=removed.length?engine().prepared(removed).area*fator:0;
        Object.assign(m,{meanScope:'clipped-valid-area',weightedC:stats.mean,meanAreaM2:stats.covered*fator,
          targetAreaM2:Math.max(0,bruta-excluida)});
        if(removed.length)m.exclusions={kept:area,removed,grossAreaM2:bruta,excludedAreaM2:excluida,names:[...(exclusoes.names||[])]};
        produto.runoffMeta=m;
      }else if(cn){produto._cnOrto=true;produto.cnMeta=m;}
      else{produto._runoffOrto=true;produto.runoffMeta=m;}
    }
    return {nome:grupo.nome,produto,celulas};
  }
  function arquivo(r){
    if(GeoMineCZonal.isC(r))return GeoMineCZonal.tiffFile(r);
    const nome=r.src.clipField?[r.src.clipField,r.src.clipValue??'sem valor',r.src.file].join(' '):r.name;
    return {name:projectSafeName(nome,'.tif'),buffer:gridParaGeoTIFF(r.d,r.d.crs||S.workCRS,-9999,{
      metadata:{CAMADA:r.name,CAMADA_MASCARA:r.src.maskLayer,CAMPO:r.src.clipField,VALOR:r.src.clipValue}})};
  }
  async function baixar(lista){
    try{
      if(lista.some(r=>!S.rasters.includes(r)))throw Error('O recorte já não está no projeto.');
      if(lista.length===1){
        const f=arquivo(lista[0]);return await download(new Blob([f.buffer],{type:'image/tiff'}),f.name);
      }
      const zip=new JSZip(),usados=new Set();
      for(const r of lista){
        const f=arquivo(r);let nome=f.name,indice=2;
        while(usados.has(nome.toLowerCase())){nome=f.name.replace(/\.tif$/i,'_'+indice+'.tif');indice++;}
        usados.add(nome.toLowerCase());zip.file(nome,f.buffer);
      }
      const blob=await zip.generateAsync({type:'blob',compression:'DEFLATE',compressionOptions:{level:1}});
      return await download(blob,projectSafeName('Recortes '+lista[0].src.maskLayer,'.zip'));
    }catch(e){toast('Falha ao baixar o recorte. '+e.message);return false;}
  }
  function saida(itens,isC,campo){
    const box=el('clOut'),rs=itens.flatMap(i=>i.produto?[i.produto]:[]);
    box.replaceChildren();
    for(const item of itens){
      const row=document.createElement('div'),r=item.produto;
      const nome=campo?item.nome:(r?.name||item.nome);
      if(!r){row.textContent=nome+' · '+item.aviso;box.append(row);continue;}
      const c=r.runoffMeta?.weightedC;
      row.textContent=nome+' · '+item.celulas.toLocaleString('pt-BR')+' células com dado'+
        (isC?' · C médio '+(Number.isFinite(c)?fmtNum(c,3):'indisponível'):'');
      box.append(row);
    }
    if(rs.length){
      const b=document.createElement('button');b.className='tbtn';b.type='button';
      b.textContent=rs.length===1?'Baixar GeoTIFF':'Baixar '+rs.length+' GeoTIFFs (.zip)';
      b.onclick=async()=>{b.disabled=true;try{await baixar(rs);}finally{b.disabled=false;}};
      box.append(b);
    }
  }
  async function executar(){
    if(ocupado)return;
    const r=S.rasters.find(x=>String(x.id)===el('clRaster').value),L=S.layers.find(l=>String(l.id)===el('clMask').value);
    if(!r||!L||L.gtype!=='polygon'){toast('Escolha o raster e a camada de polígonos.');return;}
    const campo=el('clField').value,gr=grupos(L,campo);
    if(!gr.length){toast('A camada de máscara não contém feições.');return;}
    const projeto=S.projectId,geracao=window.GeoMineSessionAutosave?.state.generation,base=r.d,origZ=base.z,rev=r._dataRev,
      work=S.workCRS,camadaCRS=L.crs,destino=destinoNaArvore()||r;
    const assinatura=()=>JSON.stringify(L.features.map(f=>[f.geom,f.multi,campo?f.props?.[campo]:null]));
    const inicial=assinatura(),check=()=>{
      if(projeto!==S.projectId||geracao!==window.GeoMineSessionAutosave?.state.generation||S.workCRS!==work||L.crs!==camadaCRS||
        !S.rasters.includes(r)||!S.layers.includes(L)||r.d!==base||r.d.z!==origZ||r._dataRev!==rev)
        throw Error('O projeto ou a origem mudou. Execute o recorte novamente.');
    };
    const cortar=el('clCrop').checked,inverter=el('clInv').checked,buf=Math.max(0,Number(el('clBuf').value)||0);
    ocupado=true;el('btnClip').disabled=true;
    try{
      showLoad('Preparando o recorte…');await ensurePolyClip();
      const isC=GeoMineCZonal.isC(r);
      const g=(base._coverDetail||base._cnClass||isC&&r._runoffOrto)?base:await gridProd(r,'recortar o raster');
      check();if(!g?.z)throw Error('Grade do raster indisponível.');
      const crs=g.crs||base.crs||r.runoffMeta?.workCRS||S.workCRS,fator=engine().metresSquared(crs);
      if((isC||buf>0)&&!fator)throw Error('Selecione um CRS projetado para calcular áreas ou aplicar a folga em metros.');
      const [a,b,c,d]=rasterBounds(r,g),inteira=[[[[a,b],[c,b],[c,d],[a,d],[a,b]]]];
      const sourceRings=rasterClipRings(r);
      const origem=sourceRings?.length?polygonClipping.intersection(inteira,engine().polygonMP({crs:S.workCRS},{geom:sourceRings,multi:true},crs)):inteira;
      const op={g,crs,isC,fator,campo,cortar,inverter,folga:buf/Math.sqrt(fator||1),inteira,origem,
        exclusoes:r.runoffMeta?.exclusions,semDado:engine().noDataValues(g,r),check};
      const itens=[];
      for(const grupo of gr){
        showLoad('Recortando '+grupo.nome+' ('+(itens.length+1)+' de '+gr.length+')…');
        check();itens.push(await recortar(r,L,grupo,op));
      }
      check();if(assinatura()!==inicial)throw Error('A geometria ou o atributo da máscara mudou. Repita o recorte.');
      const rasters=itens.flatMap(i=>i.produto?[i.produto]:[]);
      try{
        for(const novo of rasters){novo.id=rid++;S.rasters.push(novo);placeProductAbove(novo,destino);renderRaster(novo);}
      }catch(e){
        for(const novo of rasters)if(S.rasters.includes(novo))deleteRaster(novo,{groupedCut:true});
        throw e;
      }
      if(rasters.length){
        refreshUI();window.GeoMineSessionAutosave?.markDirty('recorte do raster');
        for(const novo of rasters)void projectAutoSaveRaster(novo);
        const limites=L2.latLngBounds([]);
        for(const novo of rasters)if(novo.overlay?.getBounds)limites.extend(novo.overlay.getBounds());
        if(limites.isValid())safeFit(limites);
      }
      saida(itens,isC,campo);toast(rasters.length+' recorte(s) gerado(s).');return itens;
    }catch(e){el('clOut').textContent='Falha no recorte. '+e.message;toast(el('clOut').textContent);return null;}
    finally{hideLoad();ocupado=false;el('btnClip').disabled=false;}
  }
  return {executar,campos,previa};
})();

function refreshClipPanel(){
  const rs=document.getElementById('clRaster'), ms=document.getElementById('clMask');
  if(!rs||!ms) return;
  const cr=rs.value, cm=ms.value;
  rs.innerHTML=S.rasters.length
    ? S.rasters.map(r=>`<option value="${r.id}">${esc(r.name)}</option>`).join('')
    : '<option value="">— nenhum raster —</option>';
  if(S.rasters.some(r=>String(r.id)===cr)) rs.value=cr;
  const pol=S.layers.filter(l=>l.gtype==='polygon');
  ms.innerHTML=pol.length
    ? pol.map(l=>`<option value="${l.id}">${esc(l.name)} (${l.features.length})</option>`).join('')
    : '<option value="">— nenhuma camada de polígonos —</option>';
  if(pol.some(l=>String(l.id)===cm)) ms.value=cm;
  rasRecorte.campos();
}
function runClip(){return rasRecorte.executar();}

/* ---------------------------------------------------------------------------
   CURVAS DE NÍVEL (Geoproc) — marching squares sobre a grade NATIVA
   --------------------------------------------------------------------------- */
function ctActiveRaster(){
  const id=+document.getElementById('ctRaster').value;
  return S.rasters.find(r=>r.id===id)||null;
}
function refreshCtPanel(){
  const rs=document.getElementById('ctRaster'); if(!rs) return;
  const cur=rs.value;
  rs.innerHTML=S.rasters.length
    ? S.rasters.map(r=>`<option value="${r.id}">${esc(r.name)}</option>`).join('')
    : '<option value="">— nenhuma superfície —</option>';
  if(S.rasters.some(r=>String(r.id)===cur)) rs.value=cur;
  ctResInfo();
}
function ctResInfo(){
  const el=document.getElementById('ctRes'); if(!el) return;
  const r=ctActiveRaster();
  if(!r){ el.innerHTML='Carregue um GeoTIFF (＋ Importar) ou gere um MDT acima.'; return; }
  const d=r.d;
  if(!(d.resampled>1)) el.innerHTML=`Grade <b>nativa</b> ${d.nc}×${d.nr} · ${d.cs.toFixed(2)} m/célula.`;
  else if(!S.fullRes)  el.innerHTML=`⚠ “Resolução plena” desligada — usará a grade de tela ${d.nc}×${d.nr} · ${d.cs.toFixed(2)} m.`;
  else el.innerHTML=`Grade nativa <b>${d._W0}×${d._H0}</b>`+(d._full?' (carregada)':' (será relida do GeoTIFF)')+
       ` · tela ${d.nc}×${d.nr} ÷${d.resampled}.`;
}
/* Chaikin: suaviza a polilinha cortando cantos (mantém as pontas) */
function chaikin(pts, iters){
  let P=pts;
  const fechada = P.length>2 && P[0][0]===P[P.length-1][0] && P[0][1]===P[P.length-1][1];
  for(let it=0; it<iters; it++){
    if(P.length<3) break;
    const Q=[];
    if(!fechada) Q.push(P[0]);
    for(let i=0;i<P.length-1;i++){
      const [x1,y1]=P[i], [x2,y2]=P[i+1];
      Q.push([0.75*x1+0.25*x2, 0.75*y1+0.25*y2]);
      Q.push([0.25*x1+0.75*x2, 0.25*y1+0.75*y2]);
    }
    if(fechada) Q.push(Q[0].slice()); else Q.push(P[P.length-1]);
    P=Q;
  }
  return P;
}
function polyLen(pts){ let L=0;
  for(let i=1;i<pts.length;i++) L+=Math.hypot(pts[i][0]-pts[i-1][0], pts[i][1]-pts[i-1][1]);
  return L; }

async function runContour(){
  const r=ctActiveRaster();
  if(!r){toast('Selecione uma superfície');return;}
  const iv=+document.getElementById('ctInt').value;
  if(!(iv>0) || !Number.isFinite(iv)){toast('Equidistância inválida');return;}
  const mst=Math.max(0,+document.getElementById('ctMaster').value||0);
  const sm=Math.max(0,Math.min(4,+document.getElementById('ctSmooth').value||0));
  const minL=Math.max(0,+document.getElementById('ctMinLen').value||0);
  const split=document.getElementById('ctSplit').checked;
  const place=document.getElementById('ctLabelPlace').value;
  const dec=Number(document.getElementById('ctLabelDec').value);
  await generateRasterContours(r,iv,null,async(lines,g,traceMs,check)=>{
    if(!lines.length){toast('Nenhuma curva gerada — verifique a equidistância');return;}
    const feats=[], masters=[], secondary=[];
    let nDesc=0,nVtx=0,lo=Infinity,hi=-Infinity,nextYield=performance.now()+20;
    for(const line of lines){
      let pts=line.pts;
      const length=polyLen(pts);
      if(length<minL){nDesc++;}
      else{
        if(sm>0)pts=chaikin(pts,sm);
        const altitude=contourElevation(line.z,iv),master=mst>0 && Math.abs(line.z/mst-Math.round(line.z/mst))<1e-6;
        const f={geom:pts,multi:false,props:{COTA:altitude,MESTRA:master?1:0,
          TIPO:mst>0?(master?'Mestra':'Secundária'):'',COMPR:+(sm>0?polyLen(pts):length).toFixed(1)}};
        feats.push(f);(master?masters:secondary).push(f);
        nVtx+=pts.length;lo=Math.min(lo,altitude);hi=Math.max(hi,altitude);
      }
      if(performance.now()>=nextYield){await cedeUI();check();nextYield=performance.now()+20;}
    }
    if(!feats.length){toast('Todas as curvas ficaram abaixo do comprimento mínimo');return;}
    const fields=[{name:'COTA',type:'N',length:16,decimal:Math.max(2,contourPrecision(iv))},{name:'MESTRA',type:'N',length:1,decimal:0},
      {name:'TIPO',type:'C',length:12,decimal:0},{name:'COMPR',type:'N',length:12,decimal:1}];
    const create=(name,features,color,weight,labelField='')=>addLayer({undo:true,sourceLayer:r,
      name:r.name+' — '+name,gtype:'line',crs:S.workCRS,fields:fields.map(f=>({...f})),features,color,
      initialLineWeight:weight,labelField,lbl:{place,rot:place==='curva'?'1':'0',dec,lineOrientationSet:true}});
    check();
    const nM=masters.length;
    if(split && mst>0 && nM){
      create('curvas '+iv+' m',secondary,'#37c0aa',1);
      create('mestras '+mst+' m',masters,'#e0af68',2.2,'COTA');
    }else create('curvas '+iv+' m',feats,'#37c0aa',1.2);
    const nativa=g.native || !(r.d.resampled>1);
    document.getElementById('ctOut').innerHTML=
      'Superfície: <b>'+esc(r.name)+'</b> · grade <b>'+(nativa?'nativa':'de tela')+'</b> '+
      g.nc+'×'+g.nr+' · '+g.cs.toFixed(2)+' m/célula\n'+
      'Equidistância: <b>'+iv+' m</b>'+(mst>0?' · mestras a cada <b>'+mst+' m</b> ('+nM+')':'')+'\n'+
      'Polilinhas: <b>'+feats.length.toLocaleString('pt-BR')+'</b> · vértices '+nVtx.toLocaleString('pt-BR')+
      (nDesc?' · '+nDesc+' descartadas (< '+minL+' m)':'')+(sm?' · suavizadas ('+sm+'×)':'')+'\n'+
      'Cotas: <b>'+lo.toFixed(1)+'</b> – <b>'+hi.toFixed(1)+'</b> m · traçado '+Math.round(traceMs)+' ms';
    refreshUI();
    toast(feats.length+' curvas a cada '+iv+' m');
  });
}

function bindGtPanel(){
  const bcl=document.getElementById('btnClip'); if(bcl) bcl.onclick=runClip;
  document.getElementById('clMask').onchange=rasRecorte.campos;
  document.getElementById('clField').onchange=rasRecorte.previa;
  const bc=document.getElementById('btnContour'); if(bc) bc.onclick=runContour;
  const cr=document.getElementById('ctRaster');   if(cr) cr.onchange=ctResInfo;
  const b1=document.getElementById('btnGtDens');  if(b1) b1.onclick=gtDensify;
  const b2=document.getElementById('btnGtVtx');   if(b2) b2.onclick=gtExtractVertices;
  const b3=document.getElementById('btnGtZ');     if(b3) b3.onclick=gtExtractZ;
}

/* ============================================================================
   GEOPROCESSAMENTO VETORIAL — Sobreposição e mesclagem
   Diferença simétrica (A △ B) usa a biblioteca polygon-clipping
   (algoritmo Martinez–Rueda), carregada sob demanda com fallback de CDNs —
   o mesmo padrão do Three.js/GeoTIFF.
   ========================================================================== */
const PC_CDNS=[
  'https://cdn.jsdelivr.net/npm/polygon-clipping@0.15.7/dist/polygon-clipping.umd.min.js',
  'https://unpkg.com/polygon-clipping@0.15.7/dist/polygon-clipping.umd.min.js'];
function ensurePolyClip(){
  if(window.polygonClipping) return Promise.resolve();
  if(S._pc) return S._pc;
  S._pc=(async()=>{
    for(const url of PC_CDNS){
      try{
        await new Promise((res,rej)=>{ const sc=document.createElement('script');
          sc.src=url; sc.onload=res; sc.onerror=()=>rej(new Error('cdn'));
          document.head.appendChild(sc); });
        if(window.polygonClipping) return;
      }catch(e){}
    }
    throw new Error('não foi possível baixar a biblioteca de recorte (verifique a internet)');
  })();
  return S._pc;
}
/* camada de polígonos -> MultiPolygon [[anéis[pts]]] no CRS de trabalho */
/* Um polígono, para a biblioteca de recorte, é [anel externo, furo, furo…].
   Aqui TODOS os anéis da feição viravam um único polígono, então do 2º anel
   em diante tudo virava FURO — e numa feição MULTIPARTE (ilhas separadas,
   como a APP recortada dele) as ilhas eram SUBTRAÍDAS umas das outras em vez
   de somadas. É por isso que o recorte devolvia área ridícula.
   Agora cada anel é classificado: se o ponto representativo cai DENTRO de um
   anel externo já aceito, é furo dele; senão, é uma parte nova. */
function ringsToPolys(rings){
  // Hierarchy, not orientation or the first boundary vertex: a hole may
  // touch its shell at one point, and an island inside that hole is a shell.
  const ordem=rings.filter(r=>r.length>=4).map((r,i)=>({r,i,a:Math.abs(ringArea(r)),point:measureRingInteriorPoint(r),parent:null,depth:0,poly:null})).filter(x=>x.a>1e-12).sort((x,y)=>y.a-x.a);
  for(let i=0;i<ordem.length;i++){
    const item=ordem[i];
    for(let j=0;j<i;j++){const candidate=ordem[j];
      if(candidate.a>item.a&&(!item.parent||candidate.a<item.parent.a)&&measurePointInRing(item.point,candidate.r))item.parent=candidate;
    }
    item.depth=item.parent?item.parent.depth+1:0;
  }
  const polys=[];for(const item of ordem)if(item.depth%2===0){item.poly=[item.r];polys.push(item.poly);}
  for(const item of ordem)if(item.depth%2===1)item.parent.poly.push(item.r);
  return polys;
}
function layerToMP(L){
  const mp=[];
  L.features.forEach(f=>{
    if(!f.geom) return;
    const rings=(f.multi&&Array.isArray(f.geom[0][0]))?f.geom:[f.geom];
    const conv=rings.map(r=>{
      const q=r.map(pt=>reproj(L.crs,S.workCRS,pt[0],pt[1]));
      // anel fechado (exigência da lib)
      const a=q[0], b=q[q.length-1];
      if(Math.abs(a[0]-b[0])>1e-9||Math.abs(a[1]-b[1])>1e-9) q.push([a[0],a[1]]);
      return q;
    });
    ringsToPolys(conv).forEach(poly=>mp.push(poly));
  });
  return mp;
}
function ringArea(r){return measureRingSignedArea(r);}
function mpToFeatures(mp){
  // resultado da lib -> feições (1 por polígono), com área/perímetro calculados
  const feats=[];
  mp.forEach((poly,i)=>{
    if(!poly.length) return;
    let area=0, per=0;
    poly.forEach((r,ri)=>{ const a=ringArea(r);
      area+= ri===0? Math.abs(a) : -Math.abs(a);
      for(let k=0;k<r.length-1;k++) per+= ri===0? Math.hypot(r[k+1][0]-r[k][0],r[k+1][1]-r[k][1]) : 0;
    });
    feats.push({geom:poly, multi:true,
      props:{FID:i, AREA_M2:+area.toFixed(2), AREA_HA:+(area/1e4).toFixed(4), PERIM_M:+per.toFixed(2)}});
  });
  return feats;
}
async function runSymDiff(){
  const A=S.layers.find(l=>String(l.id)===document.getElementById('sdA').value);
  const B=S.layers.find(l=>String(l.id)===document.getElementById('sdB').value);
  if(!A||!B){ toast('Selecione as duas camadas'); return; }
  if(A===B){ toast('Escolha camadas diferentes'); return; }
  if(A.gtype!=='polygon'||B.gtype!=='polygon'){ toast('Diferença simétrica exige polígonos'); return; }
  showLoad('Carregando biblioteca de recorte…');
  try{ await ensurePolyClip(); }catch(e){ hideLoad(); toast('⚠ '+e.message); return; }
  showLoad('Calculando A △ B…');
  await new Promise(r=>setTimeout(r,10));
  try{
    const t0=performance.now();
    const out=polygonClipping.xor(layerToMP(A), layerToMP(B));
    const feats=mpToFeatures(out);
    const t1=performance.now();
    if(!feats.length){ hideLoad(); toast('Resultado vazio (as camadas são idênticas?)'); return; }
    const fields=[{name:'FID',type:'N',length:9,decimal:0},
      {name:'AREA_M2',type:'N',length:16,decimal:2},{name:'AREA_HA',type:'N',length:12,decimal:4},
      {name:'PERIM_M',type:'N',length:12,decimal:2}];
    addLayer({undo:true,sourceLayer:A,name:`DifSim ${A.name} △ ${B.name}`.slice(0,60), gtype:'polygon', crs:S.workCRS,
      features:feats, fields});
    hideLoad();
    const aT=feats.reduce((s,f)=>s+f.props.AREA_M2,0);
    document.getElementById('sdOut').innerHTML=
      `<b>${feats.length}</b> polígono(s) · área total <b>${(aT/1e4).toFixed(4)} ha</b> `+
      `(${aT.toFixed(0)} m²) · ${(t1-t0).toFixed(0)} ms\nGeometria que pertence a UMA das camadas mas não às duas.`;
  }catch(e){ hideLoad(); toast('Falha no recorte: '+e.message); }
}
/* -------------------- Mesclar camadas vetoriais -------------------- */
function refreshMergePanel(){
  const box=document.getElementById('mgList'); if(!box) return;
  box.innerHTML=S.layers.length
    ? S.layers.map(l=>`<label class="field" style="display:flex;align-items:center;gap:8px;cursor:pointer;margin:3px 0">
        <input type="checkbox" class="mg-ck" data-id="${l.id}" style="width:auto;accent-color:var(--amber)">
        ${swatchHTML(l)} ${esc(l.name)} <span style="color:var(--ink-dim);font-size:11px">(${l.gtype}, ${l.features.length})</span></label>`).join('')
    : '<div class="hint">Nenhuma camada carregada.</div>';
}
function runMerge(){
  const ids=[...document.querySelectorAll('.mg-ck:checked')].map(i=>+i.dataset.id);
  const Ls=S.layers.filter(l=>ids.includes(l.id));
  if(Ls.length<2){ toast('Marque 2 ou mais camadas'); return; }
  const gt=Ls[0].gtype;
  if(!Ls.every(l=>l.gtype===gt)){ toast('Todas devem ser do MESMO tipo (só '+gt+', p.ex.)'); return; }
  showLoad('Mesclando…');
  setTimeout(()=>{
    // união de campos por nome (o primeiro define tipo/tamanho)
    const fields=[]; const seen=new Set();
    Ls.forEach(l=>(l.fields||[]).forEach(f=>{
      if(!seen.has(f.name)){ seen.add(f.name); fields.push({...f}); } }));
    if(!fields.some(f=>f.name==='ORIGEM'))
      fields.push({name:'ORIGEM',type:'C',length:60,decimal:0});
    const feats=[]; let nz=0;
    Ls.forEach(l=>l.features.forEach(f=>{
      if(!f.geom) return;
      // reprojeta para o CRS de trabalho (as camadas podem estar em fusos diferentes)
      const rings=(l.gtype==='point')?[f.geom]:((f.multi&&Array.isArray(f.geom[0][0]))?f.geom:[f.geom]);
      const rp=rings.map(r=>r.map(pt=>[...reproj(l.crs,S.workCRS,pt[0],pt[1]),...pt.slice(2)]));
      const props={}; fields.forEach(fd=>props[fd.name]=f.props&&f.props[fd.name]!==undefined?f.props[fd.name]:null);
      props.ORIGEM=l.name;
      const ft={geom:(l.gtype==='point')?rp[0]:(rp.length>1?rp:rp[0]),
        multi:(l.gtype!=='point')&&rp.length>1, props};
      const zparts=gtZg(f);
      if(zparts){ ft.zg=ft.multi?zparts:zparts[0]; nz++; }
      feats.push(ft);
    }));
    addLayer({undo:true,sourceLayer:Ls[0],name:'Mescla ('+Ls.length+' camadas)', gtype:gt, crs:S.workCRS, features:feats, fields});
    hideLoad();
    document.getElementById('mgOut').innerHTML=
      `<b>${feats.length}</b> feições de <b>${Ls.length}</b> camadas · ${fields.length} campos (campo ORIGEM adicionado)`+
      (nz?` · ${nz} feições 3D preservadas`:'');
    refreshTinPanel(); refreshGtPanel(); refreshMergePanel();
  },30);
}
function refreshOverlayPanel(){
  ['sdA','sdB'].forEach(id=>{
    const sel=document.getElementById(id); if(!sel) return;
    const cur=sel.value;
    const polys=S.layers.filter(l=>l.gtype==='polygon');
    sel.innerHTML=polys.length
      ? polys.map(l=>`<option value="${l.id}">${esc(l.name)} (${l.features.length})</option>`).join('')
      : '<option value="">— sem camadas de polígono —</option>';
    if(polys.some(l=>String(l.id)===cur)) sel.value=cur;
  });
  const sB=document.getElementById('sdB');
  if(sB && sB.options.length>1) sB.selectedIndex=1;
  refreshMergePanel();
}
function bindOverlayPanel(){
  const b1=document.getElementById('btnSymDiff'); if(b1) b1.onclick=runSymDiff;
  const b2=document.getElementById('btnMerge');   if(b2) b2.onclick=runMerge;
}

/* ============================================================================
   OPERAÇÕES ADICIONAIS — Mosaico de rasters · Poligonizar linhas · Dissolver
   ========================================================================== */

/* ---------------- Mosaico (unir rasters) ---------------- */
/* ============================================================================
   INTERSEÇÃO DE SUPERFÍCIES  +  CORTE DA CAVA POR SUPERFÍCIE
   ========================================================================== */

/* ---------- 1) LINHA DE INTERSEÇÃO ENTRE DUAS SUPERFÍCIES ----------
   A linha onde SupA == SupB é o contorno de nível ZERO da diferença D=A−B.
   Reaproveita marching squares numa grade de diferença amostrada nos centros. */
function refreshIntersectPanel(){
  const a=document.getElementById('ixA'), b=document.getElementById('ixB');
  if(!a||!b) return;
  const opts=S.rasters.map(r=>`<option value="${r.id}">${esc(r.name)}</option>`).join('')
    || '<option value="">— nenhuma superfície —</option>';
  const ca=a.value, cb=b.value;
  a.innerHTML=opts; b.innerHTML=opts;
  if(S.rasters.some(r=>String(r.id)===ca)) a.value=ca;
  if(S.rasters.some(r=>String(r.id)===cb)) b.value=cb;
  else if(S.rasters[1]) b.value=S.rasters[1].id;
}
function runIntersect(){
  const A=S.rasters.find(r=>String(r.id)===document.getElementById('ixA').value);
  const B=S.rasters.find(r=>String(r.id)===document.getElementById('ixB').value);
  if(!A||!B){ toast('Escolha duas superfícies'); return; }
  if(A.id===B.id){ toast('Escolha superfícies diferentes'); return; }
  let cs=parseFloat(String(document.getElementById('ixCS').value).replace(',','.'));
  if(!isFinite(cs)||cs<=0) cs=Math.min(A.d.cs,B.d.cs);
  // extensão = interseção das duas (onde ambas existem)
  const ax0=A.d.xll, ay0=A.d.yll, ax1=A.d.xll+A.d.nc*A.d.cs, ay1=A.d.yll+A.d.nr*A.d.cs;
  const bx0=B.d.xll, by0=B.d.yll, bx1=B.d.xll+B.d.nc*B.d.cs, by1=B.d.yll+B.d.nr*B.d.cs;
  const x0=Math.max(ax0,bx0), y0=Math.max(ay0,by0), x1=Math.min(ax1,bx1), y1=Math.min(ay1,by1);
  if(x1-x0<cs||y1-y0<cs){ toast('As superfícies não se sobrepõem'); return; }
  const nc=Math.max(2,Math.ceil((x1-x0)/cs)), nr=Math.max(2,Math.ceil((y1-y0)/cs));
  showLoad(`Interseção ${nc}×${nr}…`);
  setTimeout(()=>{
    // grade da diferença D = A − B (NaN onde qualquer uma falta)
    const z=new Float32Array(nc*nr);
    let nPar=0;
    for(let r=0;r<nr;r++){ const Y=y0+(nr-1-r+0.5)*cs;
      for(let c=0;c<nc;c++){ const X=x0+(c+0.5)*cs;
        const va=sampleZbil(A.d,X,Y), vb=sampleZbil(B.d,X,Y);
        z[r*nc+c]=(isNaN(va)||isNaN(vb))?NaN:(va-vb);
        if(!isNaN(z[r*nc+c])) nPar++;
      }
    }
    if(!nPar){ hideLoad(); toast('Sem sobreposição válida entre as superfícies'); return; }
    // contorno de nível 0 na grade de diferença
    const dGrid={nc,nr,cs,xll:x0,yll:y0,z};
    const lines=contourLevel(dGrid, 0);
    hideLoad();
    if(!lines.length){
      document.getElementById('ixOut').innerHTML='As superfícies não se cruzam (uma está sempre acima da outra).';
      toast('Sem linha de interseção — superfícies não se cruzam'); return;
    }
    // camada de linhas 3D: a cota da interseção é o valor de A na linha
    const feats=lines.map((ln,i)=>{
      const zg=ln.map(p=>{ const v=sampleZbil(A.d,p[0],p[1]); return isFinite(v)?v:NaN; });
      return {geom:ln.map(p=>[p[0],p[1]]), multi:true, zg,
        props:{FID:i, TIPO:'interseção', A:A.name.slice(0,30), B:B.name.slice(0,30)}};
    });
    addLayer({undo:true,sourceLayer:A,name:`Interseção: ${A.name} × ${B.name}`.slice(0,60), gtype:'line', crs:S.workCRS,
      features:feats, fields:[{name:'FID',type:'N',length:9,decimal:0},
        {name:'TIPO',type:'C',length:12,decimal:0},{name:'A',type:'C',length:30,decimal:0},
        {name:'B',type:'C',length:30,decimal:0}]});
    const nv=feats.reduce((s,f)=>s+f.geom.length,0);
    document.getElementById('ixOut').innerHTML=
      `<b>${lines.length}</b> linha(s) de interseção · ${nv.toLocaleString('pt-BR')} vértices · célula ${cs} m.`;
    toast(`✅ Interseção: ${lines.length} linha(s) onde as superfícies se cruzam`);
    refreshUI();
  },30);
}
/* marching squares para UM nível (usa o mesmo costurador do contourGrid) */
function contourLevel(d, lv){
  const {nc,nr,cs,xll,yll,z}=d;
  const Z=(r,c)=>z[r*nc+c];
  const PX=(r,c)=>[xll+(c+0.5)*cs, yll+(nr-1-r+0.5)*cs];
  const lerp=(p1,p2,v1,v2)=>{ const t=(lv-v1)/(v2-v1);
    return [p1[0]+t*(p2[0]-p1[0]), p1[1]+t*(p2[1]-p1[1])]; };
  const segs=[];
  for(let r=0;r<nr-1;r++) for(let c=0;c<nc-1;c++){
    const v=[Z(r,c),Z(r,c+1),Z(r+1,c+1),Z(r+1,c)];
    if(v.some(isNaN)) continue;
    const p=[PX(r,c),PX(r,c+1),PX(r+1,c+1),PX(r+1,c)];
    const pts=[];
    for(let e=0;e<4;e++){ const a=e,b=(e+1)%4;
      if((v[a]<lv)!==(v[b]<lv)) pts.push(lerp(p[a],p[b],v[a],v[b])); }
    if(pts.length===2) segs.push(pts);
    else if(pts.length===4){ segs.push([pts[0],pts[1]]); segs.push([pts[2],pts[3]]); }
  }
  if(!segs.length) return [];
  // costura em polilinhas
  const key=q=>q[0].toFixed(3)+','+q[1].toFixed(3);
  const idx=new Map();
  segs.forEach((s,i)=>{ [0,1].forEach(e=>{ const k=key(s[e]);
    if(!idx.has(k)) idx.set(k,[]); idx.get(k).push([i,e]); }); });
  const used=new Array(segs.length).fill(false);
  const lines=[];
  for(let i=0;i<segs.length;i++){
    if(used[i]) continue; used[i]=true;
    let line=[segs[i][0].slice(), segs[i][1].slice()];
    for(let dir=0;dir<2;dir++){
      let guard=segs.length+2;
      while(guard-->0){
        const tip=line[line.length-1];
        const cand=(idx.get(key(tip))||[]).find(([j])=>!used[j]);
        if(!cand){ break; }
        const [j,e]=cand; used[j]=true;
        const nx=segs[j][1-e];
        line.push(nx.slice());
      }
      line.reverse();
    }
    if(line.length>=2) lines.push(line);
  }
  return lines;
}

/* ---------- 2) CORTE DE FEIÇÕES POR SUPERFÍCIE ----------
   Divide cada polilinha/polígono da camada nos pontos onde ela cruza uma
   superfície de referência, mantendo só os trechos ACIMA (ou ABAIXO) dela.
   Uso típico: sobra da cava acima do greide de projeto -> depósito de estéril;
   ou recortar a cava executada abaixo do projeto.                            */
function refreshCutPanel(){
  const lay=document.getElementById('ctuLayer'), lim=document.getElementById('ctuLimit');
  if(!lay||!lim) return;
  const cands=S.layers.filter(l=>l.gtype==='line'||l.gtype==='polygon');
  const cl=lay.value, cli=lim.value;
  const rot=l=>`${esc(l.name)} (${l.gtype==='line'?'linhas':'polígonos'}, ${l.features.length}${l.features.some(f=>f.zg)?' · 3D':''})`;
  lay.innerHTML=cands.map(l=>`<option value="${l.id}">${rot(l)}</option>`).join('')
    || '<option value="">— sem linhas/polígonos —</option>';
  if(cands.some(l=>String(l.id)===cl)) lay.value=cl;
  else { const pref=cands.find(l=>/cava|dce|est[ée]ril|deposito|dep[óo]sito|lavra/i.test(l.name)&&!/interse|_c$/i.test(l.name));
    if(pref) lay.value=pref.id; }
  // linha-limite: só camadas de LINHA (a interseção)
  const lims=S.layers.filter(l=>l.gtype==='line');
  lim.innerHTML=lims.map(l=>`<option value="${l.id}">${rot(l)}</option>`).join('')
    || '<option value="">— sem camadas de linha —</option>';
  if(lims.some(l=>String(l.id)===cli)) lim.value=cli;
  else { const pref=lims.find(l=>/interse|limite|_c$/i.test(l.name));
    if(pref) lim.value=pref.id; }
}
/* geometria: interseções segmento×polilinha e teste de lado */
function segInt(p1,p2,p3,p4){
  const d=(p2[0]-p1[0])*(p4[1]-p3[1])-(p2[1]-p1[1])*(p4[0]-p3[0]);
  if(Math.abs(d)<1e-12) return null;
  const t=((p3[0]-p1[0])*(p4[1]-p3[1])-(p3[1]-p1[1])*(p4[0]-p3[0]))/d;
  const u=((p3[0]-p1[0])*(p2[1]-p1[1])-(p3[1]-p1[1])*(p2[0]-p1[0]))/d;
  if(t<-1e-9||t>1+1e-9||u<-1e-9||u>1+1e-9) return null;
  return {t, p:[p1[0]+t*(p2[0]-p1[0]), p1[1]+t*(p2[1]-p1[1])]};
}
/* corta uma polilinha nos cruzamentos com a linha-limite (multi-segmento) */
/* ===========================================================================
   ÍNDICE ESPACIAL DE SEGMENTOS
   O corte por linha-limite era O(vértices da cava × segmentos do limite). Com
   800 mil vértices e dezenas de milhares de segmentos isso passa de 10^10
   operações — trava a aba sem terminar. A grade uniforme abaixo reduz cada
   consulta aos segmentos de algumas células vizinhas.
   =========================================================================== */
function gradeSegs(segs){
  let mnX=Infinity,mnY=Infinity,mxX=-Infinity,mxY=-Infinity;
  for(const s of segs){
    for(const p of s){
      if(p[0]<mnX)mnX=p[0]; if(p[0]>mxX)mxX=p[0];
      if(p[1]<mnY)mnY=p[1]; if(p[1]>mxY)mxY=p[1];
    }
  }
  const W=Math.max(1e-6,mxX-mnX), H=Math.max(1e-6,mxY-mnY);
  const n=Math.max(1, Math.min(512, Math.round(Math.sqrt(segs.length))||1));
  const cw=W/n, ch=H/n;
  const cel=new Map();
  const ij=(i,j)=>i*100000+j;
  segs.forEach((s,k)=>{
    const i0=Math.floor((Math.min(s[0][0],s[1][0])-mnX)/cw), i1=Math.floor((Math.max(s[0][0],s[1][0])-mnX)/cw);
    const j0=Math.floor((Math.min(s[0][1],s[1][1])-mnY)/ch), j1=Math.floor((Math.max(s[0][1],s[1][1])-mnY)/ch);
    for(let i=i0;i<=i1;i++) for(let j=j0;j<=j1;j++){
      const key=ij(i,j); let a=cel.get(key); if(!a){ a=[]; cel.set(key,a); } a.push(k);
    }
  });
  const caixa=(x0,y0,x1,y1,saida)=>{
    const i0=Math.floor((x0-mnX)/cw), i1=Math.floor((x1-mnX)/cw);
    const j0=Math.floor((y0-mnY)/ch), j1=Math.floor((y1-mnY)/ch);
    for(let i=i0;i<=i1;i++) for(let j=j0;j<=j1;j++){
      const a=cel.get(ij(i,j)); if(a) for(const k of a) saida.add(k);
    }
    return saida;
  };
  const nI=Math.ceil(W/cw)+1, nJ=Math.ceil(H/ch)+1;
  const passo=Math.min(cw,ch);
  const visto=new Int32Array(segs.length); let sel=0;
  const testa=(i,j,px,py,st)=>{
    const arr=cel.get(ij(i,j)); if(!arr) return st;
    for(const k of arr){
      if(visto[k]===sel) continue; visto[k]=sel;
      const q1=segs[k][0], q2=segs[k][1];
      const dx=q2[0]-q1[0], dy=q2[1]-q1[1], L2=dx*dx+dy*dy;
      let t=L2>0?((px-q1[0])*dx+(py-q1[1])*dy)/L2:0;
      t=t<0?0:(t>1?1:t);
      const ex=px-(q1[0]+t*dx), ey=py-(q1[1]+t*dy), d=ex*ex+ey*ey;
      if(d<st.d2){ st.d2=d; st.k=k; }
    }
    return st;
  };
  return {segs, cw, ch, mnX, mnY, mxX, mxY, caixa,
    /* segmento mais próximo: varre ANEL a ANEL (só o perímetro de cada anel,
       não a caixa inteira) e para quando o melhor já está dentro do raio      */
    maisProx(px,py){
      const i0=Math.floor((px-mnX)/cw), j0=Math.floor((py-mnY)/ch);
      const st={k:-1,d2:Infinity};
      sel++;
      const maxA=Math.max(nI,nJ);
      for(let a=0;a<=maxA;a++){
        if(a===0) testa(i0,j0,px,py,st);
        else{
          for(let i=i0-a;i<=i0+a;i++){ testa(i,j0-a,px,py,st); testa(i,j0+a,px,py,st); }
          for(let j=j0-a+1;j<=j0+a-1;j++){ testa(i0-a,j,px,py,st); testa(i0+a,j,px,py,st); }
        }
        if(st.k>=0){ const R=a*passo; if(st.d2<=R*R) break; }
      }
      return st;
    }};
}
function splitByLimit(W, zf, limitSegs, idx){
  // devolve lista de sub-trechos {pts,zg}, quebrados a cada cruzamento
  const parts=[]; let cur={pts:[W[0].slice()], zg:[zf[0]]};
  for(let i=0;i<W.length-1;i++){
    const a=W[i], b=W[i+1];
    // todos os cruzamentos deste segmento com o limite, ordenados por t.
    // Com índice, só os segmentos cuja célula toca a caixa do trecho.
    const hits=[];
    if(idx){
      const cand=idx.caixa(Math.min(a[0],b[0]),Math.min(a[1],b[1]),
                           Math.max(a[0],b[0]),Math.max(a[1],b[1]), new Set());
      for(const k of cand){ const [q1,q2]=idx.segs[k];
        const r=segInt(a,b,q1,q2); if(r) hits.push(r); }
    } else {
      for(const [q1,q2] of limitSegs){ const r=segInt(a,b,q1,q2); if(r) hits.push(r); }
    }
    hits.sort((x,y)=>x.t-y.t);
    for(const h of hits){
      const z=zf[i]+(zf[i+1]-zf[i])*h.t;
      cur.pts.push(h.p.slice()); cur.zg.push(z);
      if(cur.pts.length>=2) parts.push(cur);
      cur={pts:[h.p.slice()], zg:[z]};
    }
    cur.pts.push(b.slice()); cur.zg.push(zf[i+1]);
  }
  if(cur.pts.length>=2) parts.push(cur);
  return parts;
}
function cutFeaturesBySurface(L, surf, keepAbove, offset){
  // devolve novas feições (mesmo gtype) contendo só os trechos mantidos
  const zRef=(x,y)=>{ const v=sampleZbil(surf.d,x,y); return isFinite(v)?v+offset:NaN; };
  const zOf=(f)=>{
    // Z da feição: da geometria (zg) ou amostrado da própria superfície? Precisamos
    // do Z REAL da feição (a cava). Sem zg não dá para comparar cotas de forma robusta.
    if(f.zg){ const nested=(f.multi&&Array.isArray(f.geom[0][0])); return nested?f.zg:[f.zg]; }
    return null;
  };
  const out=[]; let semZ=0, foraDomínio=0;
  const proc=(ring, zgRing, closed)=>{
    // classifica cada vértice: mantido (lado certo) ou não; corta nas transições
    const W=ring.map(pt=>reproj(L.crs, S.workCRS, pt[0], pt[1]));
    const n=W.length;
    const zf=zgRing || new Array(n).fill(NaN);
    const keep=[]; // sub-trechos mantidos
    let cur=null;
    const inside=(i)=>{
      const zr=zRef(W[i][0],W[i][1]);
      if(isNaN(zr)){ foraDomínio++; return null; }
      const zv=zf[i];
      if(!isFinite(zv)){ semZ++; return null; }
      return keepAbove? (zv>=zr) : (zv<=zr);
    };
    const crossPt=(i,j)=>{
      // interpola o ponto onde zv cruza zr entre i e j
      const zra=zRef(W[i][0],W[i][1]), zrb=zRef(W[j][0],W[j][1]);
      const za=zf[i], zb=zf[j];
      const da=za-zra, db=zb-zrb;
      let t=0.5; if(isFinite(da)&&isFinite(db)&&(db-da)!==0) t=da/(da-db);
      t=Math.max(0,Math.min(1,t));
      return {p:[W[i][0]+t*(W[j][0]-W[i][0]), W[i][1]+t*(W[j][1]-W[i][1])],
        z: za+t*(zb-za)};
    };
    for(let i=0;i<n;i++){
      const ins=inside(i);
      if(ins===true){
        if(!cur){ cur={pts:[],zg:[],cutStart:false,cutEnd:false};
          const prev=(i>0)?i-1:(closed?n-1:-1);
          if(prev>=0 && inside(prev)===false){ const x=crossPt(prev,i);
            cur.pts.push(x.p); cur.zg.push(x.z); cur.cutStart=true; }  // ponta sobre a superfície
        }
        cur.pts.push(W[i].slice()); cur.zg.push(zf[i]);
      } else {
        if(cur){ const x=crossPt(i-1,i); cur.pts.push(x.p); cur.zg.push(x.z);
          cur.cutEnd=true;                                             // ponta sobre a superfície
          if(cur.pts.length>=2) keep.push(cur); cur=null;
        }
      }
    }
    if(cur && cur.pts.length>=2) keep.push(cur);
    return keep;
  };
  const segs=[];   // trechos em WORK CRS, com marcação de pontas de corte
  L.features.forEach(f=>{
    if(!f.geom) return;
    const rings=(f.multi&&Array.isArray(f.geom[0][0]))?f.geom:[f.geom];
    const zg=zOf(f);
    rings.forEach((ring,ri)=>{
      const zgRing=zg? (Array.isArray(zg[ri])?zg[ri]:zg[ri]) : null;
      const kept=proc(ring, zgRing, L.gtype==='polygon');
      kept.forEach(k=>{
        segs.push({pts:k.pts, zg:k.zg, cutStart:k.cutStart, cutEnd:k.cutEnd, props:f.props});
        const back=k.pts.map(p=>reproj(S.workCRS,L.crs,p[0],p[1]));
        out.push({geom:back, multi:true, zg:k.zg.slice(),
          props:{...f.props, FID:out.length, CORTE:keepAbove?'acima':'abaixo'}});
      });
    });
  });
  return {out, segs, semZ, foraDomínio};
}
/* Costura os trechos cortados FECHANDO os contornos ao longo da linha de
   interseção (onde as feições cruzam a superfície). Cada trecho tem 0, 1 ou 2
   pontas "de corte" (sobre a superfície); pontas de corte próximas são unidas,
   e as lacunas restantes são fechadas seguindo os segmentos da interseção.
   Devolve anéis fechados (linhas), preservando o zg.                          */
function sewClosedContours(segs, ixLines, tol){
  // 1) trechos que já são anéis fechados (cutStart&&cutEnd e pontas coincidem)
  const rings=[]; const abertos=[];
  segs.forEach(s=>{
    const a=s.pts[0], b=s.pts[s.pts.length-1];
    if(s.pts.length>=4 && Math.hypot(a[0]-b[0],a[1]-b[1])<=tol){
      rings.push({pts:s.pts.slice(), zg:s.zg.slice(), props:s.props, closed:true});
    } else abertos.push(s);
  });
  // 2) pool de sub-segmentos da linha de interseção (podem preencher lacunas)
  const ixSegs=[];
  (ixLines||[]).forEach(ln=>{ for(let i=0;i<ln.length-1;i++)
    ixSegs.push({a:ln[i], b:ln[i+1]}); });
  const K=p=>Math.round(p[0]/tol)+'|'+Math.round(p[1]/tol);
  // índice de extremidades dos trechos abertos
  const usados=new Array(abertos.length).fill(false);
  const near=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])<=tol;
  // caminho da interseção entre dois pontos (segue ixSegs por proximidade)
  const pathAlongIx=(from,to,maxHops)=>{
    if(!ixSegs.length) return [to.slice()];   // sem linha: fecha reto
    let cur=from, path=[], hops=0;
    const usedIx=new Set();
    while(hops++<maxHops){
      // segmento de ix cuja extremidade está mais perto de 'cur' e ainda não usado
      let best=-1,bend=0,bd=Infinity;
      ixSegs.forEach((sg,i)=>{ if(usedIx.has(i))return;
        [[sg.a,sg.b],[sg.b,sg.a]].forEach(([e0,e1],e)=>{
          const d=Math.hypot(e0[0]-cur[0],e0[1]-cur[1]);
          if(d<bd){ bd=d; best=i; bend=e; } });
      });
      if(best<0 || bd>tol*6) break;
      usedIx.add(best);
      const sg=ixSegs[best];
      const end=(bend===0)?sg.b:sg.a;
      path.push(end.slice()); cur=end;
      if(near(cur,to)) break;
    }
    path.push(to.slice());
    return path;
  };
  // 3) encadeia trechos abertos: ...trecho -> caminho de ix -> próximo trecho...
  // tolerância de emenda: pontas-vértice coincidentes (fecho do anel original) usam
  // tol pequeno; pontas de corte distantes são unidas ao longo da interseção (tol maior)
  const tolV=tol*0.5;
  for(let s=0;s<abertos.length;s++){
    if(usados[s]) continue;
    usados[s]=true;
    let chain=abertos[s].pts.map(p=>p.slice());
    let chainZ=abertos[s].zg.slice();
    const props=abertos[s].props;
    const headCut=abertos[s].cutStart; let tailCut=abertos[s].cutEnd;   // pontas sobre a superfície?
    let guard=abertos.length*2+4;
    while(guard-->0){
      const head=chain[0], tail=chain[chain.length-1];
      if(chain.length>=4 && near(head,tail)){ chain.push(head.slice()); chainZ.push(chainZ[0]); break; }
      // melhor emenda no TAIL: qualquer ponta de qualquer trecho não usado
      let best=-1, rev=false, bd=Infinity;
      for(let j=0;j<abertos.length;j++){ if(usados[j])continue;
        const A=abertos[j].pts[0], B=abertos[j].pts[abertos[j].pts.length-1];
        const dA=Math.hypot(A[0]-tail[0],A[1]-tail[1]);
        const dB=Math.hypot(B[0]-tail[0],B[1]-tail[1]);
        if(dA<bd){bd=dA;best=j;rev=false;}
        if(dB<bd){bd=dB;best=j;rev=true;}
      }
      if(best<0 || bd>tol*6) break;
      const nx=abertos[best];
      const npts=rev? nx.pts.slice().reverse() : nx.pts.slice();
      const nzg =rev? nx.zg.slice().reverse()  : nx.zg.slice();
      if(bd>tolV){ chain.push(npts[0].slice()); chainZ.push(npts[0][2]!==undefined?npts[0][2]:chainZ[chainZ.length-1]); }
      usados[best]=true;
      tailCut = rev? nx.cutStart : nx.cutEnd;      // ponta atual do caminho
      chain=chain.concat(npts.slice(1));
      chainZ=chainZ.concat(nzg.slice(1));
    }
    const h=chain[0], t=chain[chain.length-1];
    const dHT=Math.hypot(h[0]-t[0],h[1]-t[1]);
    let fechou=near(h,t);
    // fecha a BOCA quando ambas as pontas estão sobre o terreno (pontos de corte):
    // a lacuna é a própria linha de interseção -> liga (reta na escala local)
    if(!fechou && chain.length>=4 && ((headCut&&tailCut) || dHT<=tol*6)){
      chain.push(h.slice()); chainZ.push(chainZ[0]); fechou=true;
    }
    if(chain.length>=4) rings.push({pts:chain, zg:chainZ, props, closed:fechou});
  }
  return rings;
}
/* Costura fragmentos de linha (extremidade-a-extremidade) em cadeias contínuas.
   A linha de interseção costuma vir picada; sem costurar, o teste de lado é
   ambíguo. Devolve lista de polilinhas (cadeias).                            */
function sewChains(segs, tol){
  const S2=segs.map(s=>s.map(p=>p.slice()));
  const used=new Array(S2.length).fill(false);
  const near=(a,b)=>((a[0]-b[0])**2+(a[1]-b[1])**2)<=tol*tol;
  const chains=[];
  for(let i=0;i<S2.length;i++){
    if(used[i]) continue; used[i]=true;
    let chain=S2[i].slice();
    let changed=true;
    while(changed){ changed=false;
      const tail=chain[chain.length-1], head=chain[0];
      for(let j=0;j<S2.length;j++){ if(used[j]) continue;
        const a=S2[j][0], b=S2[j][S2[j].length-1];
        if(near(tail,a)){ chain=chain.concat(S2[j].slice(1)); used[j]=true; changed=true; break; }
        if(near(tail,b)){ chain=chain.concat(S2[j].slice().reverse().slice(1)); used[j]=true; changed=true; break; }
        if(near(head,b)){ chain=S2[j].slice(0,-1).concat(chain); used[j]=true; changed=true; break; }
        if(near(head,a)){ chain=S2[j].slice().reverse().slice(0,-1).concat(chain); used[j]=true; changed=true; break; }
      }
    }
    chains.push(chain);
  }
  return chains;
}
/* ponto-em-polígono (ray casting) — para cadeias fechadas.
   Com índice por faixas de Y, só as arestas que cruzam a linha do ponto são
   testadas: de O(vértices do anel) por consulta para O(poucas arestas).      */
function indiceAnel(ring){
  let mnY=Infinity,mxY=-Infinity;
  for(const p of ring){ if(p[1]<mnY)mnY=p[1]; if(p[1]>mxY)mxY=p[1]; }
  const nb=Math.max(1, Math.min(2048, Math.round(Math.sqrt(ring.length))||1));
  const h=Math.max(1e-9,(mxY-mnY)/nb);
  const faixas=Array.from({length:nb},()=>[]);
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const y0=Math.min(ring[i][1],ring[j][1]), y1=Math.max(ring[i][1],ring[j][1]);
    let b0=Math.floor((y0-mnY)/h), b1=Math.floor((y1-mnY)/h);
    b0=Math.max(0,Math.min(nb-1,b0)); b1=Math.max(0,Math.min(nb-1,b1));
    for(let b=b0;b<=b1;b++) faixas[b].push([i,j]);
  }
  return {ring,mnY,h,nb,faixas};
}
function pointInRing(px,py,ring,idx){
  if(idx && idx.ring===ring){
    const b=Math.floor((py-idx.mnY)/idx.h);
    if(b<0||b>=idx.nb) return false;
    let inside=false;
    for(const [i,j] of idx.faixas[b]){
      const xi=ring[i][0],yi=ring[i][1],xj=ring[j][0],yj=ring[j][1];
      if(((yi>py)!==(yj>py)) && px < (xj-xi)*(py-yi)/(yj-yi)+xi) inside=!inside;
    }
    return inside;
  }
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const xi=ring[i][0],yi=ring[i][1],xj=ring[j][0],yj=ring[j][1];
    if(((yi>py)!==(yj>py)) && px < (xj-xi)*(py-yi)/(yj-yi)+xi) inside=!inside;
  }
  return inside;
}
function runCutByLimit(){
  const L=S.layers.find(l=>String(l.id)===document.getElementById('ctuLayer').value);
  const Lim=S.layers.find(l=>String(l.id)===document.getElementById('ctuLimit').value);
  if(!L||!Lim){ toast('Escolha a camada da cava e a linha-limite'); return; }
  if(L.id===Lim.id){ toast('A camada e o limite não podem ser a mesma'); return; }
  const keepIn=document.getElementById('ctuSide').value==='in';
  const unir=document.getElementById('ctuJoin').value==='yes';
  showLoad('Cortando pela linha-limite…');
  setTimeout(async ()=>{
    // segmentos do limite em WORK CRS
    const limitSegs=[]; const limPts=[];
    Lim.features.forEach(f=>{ if(!f.geom) return;
      const rings=(f.multi&&Array.isArray(f.geom[0][0]))?f.geom:[f.geom];
      rings.forEach(r=>{ const W=r.map(pt=>reproj(Lim.crs,S.workCRS,pt[0],pt[1]));
        for(let i=0;i<W.length-1;i++) limitSegs.push([W[i],W[i+1]]);
        W.forEach(p=>limPts.push(p));
      });
    });
    if(!limitSegs.length){ hideLoad(); toast('Linha-limite vazia'); return; }
    // COSTURA os fragmentos do limite em cadeias contínuas (a interseção vem picada).
    const rawSegs=[]; { const byFeat=new Map();
      // reconstrói polilinhas do limite (não só segmentos soltos) p/ costurar
    }
    const limPolys=[]; Lim.features.forEach(f=>{ if(!f.geom) return;
      const rings=(f.multi&&Array.isArray(f.geom[0][0]))?f.geom:[f.geom];
      rings.forEach(r=>{ if(r.length>=2) limPolys.push(r.map(pt=>reproj(Lim.crs,S.workCRS,pt[0],pt[1]))); });
    });
    let cx=0,cy=0; limPts.forEach(p=>{cx+=p[0];cy+=p[1];}); cx/=limPts.length; cy/=limPts.length;
    // costura progressiva: aumenta a tolerância até unir num contorno contínuo.
    // Fragmentos soltos dão teste de lado instável (o defeito do 'vaza'); a cadeia
    // ÚNICA e longa é estável mesmo aberta.
    // O limite pode ter VÁRIOS polígonos (multi-poligonal): a costura para
    // assim que todos os anéis significativos FECHAM — não força uma cadeia
    // única, senão a tolerância alta cola polígonos vizinhos entre si.
    let chains=null, tolUsada=5;
    for(const t of [1,3,5,10,15,25,40]){
      const cs2=sewChains(limPolys, t);
      const fechTol=Math.max(t,5);
      const abertas=cs2.filter(c=>c.length>=4 &&
        Math.hypot(c[0][0]-c[c.length-1][0],c[0][1]-c[c.length-1][1])>fechTol).length;
      chains=cs2; tolUsada=t;
      if(abertas===0) break;
    }
    chains.sort((a,b)=>b.length-a.length);
    let mainChain=chains[0];
    // extensão do limite p/ decidir se um anel fechado é "grande" (não micro-loop)
    let LxMn=Infinity,LxMx=-Infinity,LyMn=Infinity,LyMx=-Infinity;
    limPts.forEach(p=>{ if(p[0]<LxMn)LxMn=p[0]; if(p[0]>LxMx)LxMx=p[0];
      if(p[1]<LyMn)LyMn=p[1]; if(p[1]>LyMx)LyMx=p[1]; });
    const diag=Math.hypot(LxMx-LxMn, LyMx-LyMn);
    const ringSpan=c=>{ let a=Infinity,b=-Infinity,cc=Infinity,dd=-Infinity;
      c.forEach(p=>{if(p[0]<a)a=p[0];if(p[0]>b)b=p[0];if(p[1]<cc)cc=p[1];if(p[1]>dd)dd=p[1];});
      return Math.hypot(b-a,dd-cc); };
    // TODO anel fechado conta como polígono do limite — inclusive os pequenos
    // (a poligonal pode ter várias ilhas). Micro-loops criados pela costura
    // são descartados por ÁREA (≥ 0,1% do maior anel) e extensão mínima.
    const areaAnel=r=>{ let s=0; for(let i=0,j=r.length-1;i<r.length;j=i++)
      s+=r[j][0]*r[i][1]-r[i][0]*r[j][1]; return Math.abs(s/2); };
    const fechados=chains.filter(c=>c.length>=4 &&
      Math.hypot(c[0][0]-c[c.length-1][0],c[0][1]-c[c.length-1][1])<=Math.max(5,diag*0.02));
    const mxArea=fechados.length?Math.max(...fechados.map(areaAnel)):0;
    const bigRings=fechados.filter(c=>areaAnel(c)>=1 &&
      ringSpan(c)>=3*tolUsada);
    // Dentro-fora por PARIDADE sobre TODOS os anéis fechados significativos.
    // VALIDADO com o projeto Supremo: reproduz a _c de referência (11,16 km)
    // com 92,7% de concordância trecho a trecho — anéis aninhados dão a
    // paridade correta de profundidade (dentro de 2 anéis = fora de novo,
    // que é o certo para a linha de interseção MDT×cava).
    const usePIP=bigRings.length>0;
    // sideOf usa a CADEIA MAIS LONGA (contínua), não fragmentos soltos
    const mainSegs=[]; for(let i=0;i<mainChain.length-1;i++) mainSegs.push([mainChain[i],mainChain[i+1]]);
    const idxMain=gradeSegs(mainSegs);
    const idxLim =gradeSegs(limitSegs);
    const sideOf=(px,py)=>{
      const r=idxMain.maisProx(px,py);
      if(r.k<0) return 0;
      const [q1,q2]=mainSegs[r.k];
      return Math.sign((q2[0]-q1[0])*(py-q1[1])-(q2[1]-q1[1])*(px-q1[0]));
    };
    // lado de referência = o lado da MAIORIA dos vértices da própria cava
    // (a cava está majoritariamente de um lado do limite)
    // amostra: a maioria não muda com 800 mil pontos, e testar todos custa minutos
    let vTot=0;
    L.features.forEach(f=>{ if(!f.geom) return;
      const rings=(f.multi&&Array.isArray(f.geom[0][0]))?f.geom:[f.geom];
      rings.forEach(r=>{ vTot+=r.length; }); });
    const passoV=Math.max(1, Math.floor(vTot/20000));
    let vp=0,vm=0,cnt=0;
    L.features.forEach(f=>{ if(!f.geom) return;
      const rings=(f.multi&&Array.isArray(f.geom[0][0]))?f.geom:[f.geom];
      rings.forEach(r=>r.forEach(pt=>{
        if((cnt++ % passoV)!==0) return;
        const w=reproj(L.crs,S.workCRS,pt[0],pt[1]);
        const sd=sideOf(w[0],w[1]); if(sd>0)vp++; else if(sd<0)vm++; })); });
    const sideC = vp>=vm ? 1 : -1;   // lado dominante da cava = "dentro"
    const idxRings=usePIP? bigRings.map(indiceAnel) : null;
    const isInside=(px,py)=>{
      if(usePIP){ let n=0;
        for(let i=0;i<bigRings.length;i++) if(pointInRing(px,py,bigRings[i],idxRings[i])) n++;
        return (n%2)===1; }
      return sideOf(px,py)===sideC;
    };
    const zOf=f=>{ if(f.zg){ const nested=(f.multi&&Array.isArray(f.geom[0][0])); return nested?f.zg:[f.zg]; } return null; };
    const kept=[]; let semZ=0, nCortes=0;
    const nFeat=L.features.length; let iFeat=0;
    for(const f of L.features){
      iFeat++;
      if((iFeat & 31)===0){                       // respira: página nunca "trava"
        await respira();
        if(nFeat>500) showLoad(`Cortando pela linha-limite — ${(100*iFeat/nFeat).toFixed(0)}%`);
      }
      if(!f.geom) continue;
      const rings=(f.multi&&Array.isArray(f.geom[0][0]))?f.geom:[f.geom];
      const zg=zOf(f);
      rings.forEach((r,ri)=>{
        const W=r.map(pt=>reproj(L.crs,S.workCRS,pt[0],pt[1]));
        const zr=zg?(Array.isArray(zg[ri])?zg[ri]:zg[ri]):new Array(W.length).fill(NaN);
        if(zr.some(v=>!isFinite(v))) semZ++;
        const parts=splitByLimit(W, zr, limitSegs, idxLim);
        if(parts.length>1) nCortes++;
        parts.forEach(pt=>{
          // VOTAÇÃO: testa vários pontos do trecho (evita erro quando o meio
          // cai exatamente sobre o limite ou num fragmento ambíguo)
          let votIn=0, votTot=0;
          const step=Math.max(1, Math.floor(pt.pts.length/5));
          for(let vi=0; vi<pt.pts.length; vi+=step){
            const q=pt.pts[vi]; votTot++; if(isInside(q[0],q[1])) votIn++;
          }
          const dentro = votIn*2 >= votTot;   // maioria dos pontos dentro
          if(dentro===keepIn){
            const back=pt.pts.map(q=>reproj(S.workCRS,L.crs,q[0],q[1]));
            kept.push({geom:back, multi:true, zg:pt.zg.slice(),
              props:{...f.props, FID:kept.length, ORIG:'cava'}});
          }
        });
      });
    }
    // une a própria linha-limite na saída
    if(unir){
      Lim.features.forEach(f=>{ if(!f.geom) return;
        const rings=(f.multi&&Array.isArray(f.geom[0][0]))?f.geom:[f.geom];
        const zg=zOf(f);
        rings.forEach((r,ri)=>{
          const zr=zg?(Array.isArray(zg[ri])?zg[ri]:zg[ri]):null;
          const feat={geom:r.map(p=>[p[0],p[1]]), multi:true, props:{FID:kept.length, ORIG:'limite'}};
          // reprojeta limite p/ o CRS da camada de saída
          feat.geom=r.map(p=>reproj(Lim.crs,L.crs,p[0],p[1]));
          if(zr) feat.zg=zr.slice();
          kept.push(feat);
        });
      });
    }
    hideLoad();
    if(!kept.length){ document.getElementById('ctuOut').innerHTML='Nenhum trecho no lado escolhido.';
      toast('Nada mantido — inverta o lado?'); return; }
    const base=L.name.replace(/_c$/,'');
    const fields=[...(L.fields||[]).filter(f=>f.name!=='FID'),
      {name:'FID',type:'N',length:9,decimal:0},{name:'ORIG',type:'C',length:8,decimal:0}];
    const cLayer=addLayer({undo:true,sourceLayer:L,name:(base+'_c').slice(0,60), gtype:'line', crs:L.crs, features:kept, fields});
    const nLim=unir?Lim.features.reduce((s,f)=>s+((f.multi&&Array.isArray(f.geom[0][0]))?f.geom.length:1),0):0;
    let msg=`<b>${kept.length-nLim}</b> trecho(s) da cava (${keepIn?'dentro':'fora'})`+
      (unir?` + <b>${nLim}</b> do limite`:'')+
      (usePIP?` · <b>${bigRings.length}</b> polígono(s) no limite`:'')+
      ` · ${nCortes} linha(s) cortada(s)`+(semZ?` · ${semZ} sem Z`:'')+'.';
    // MDT da camada cortada
    const querMDT=document.getElementById('ctuMDT').checked;
    if(querMDT){
      const temZ=kept.some(f=>f.zg);
      if(!temZ){ msg+='<br><span style="color:var(--warn,#e0a)">Sem Z na _c — MDT não gerado.</span>'; }
      else {
        let mcs=parseFloat(String(document.getElementById('ctuCS').value).replace(',','.'));
        if(!isFinite(mcs)||mcs<=0) mcs=2;
        showLoad('Gerando MDT da cava cortada…');
        await new Promise(r=>setTimeout(r,10));
        // o contorno do MDT é a PRÓPRIA linha-limite do corte — costurada em anel.
        // Para o MDT usam-se SÓ OS ANÉIS EXTERNOS (não contidos em nenhum outro):
        // a paridade completa sobre anéis aninhados removeria faixas alternadas
        // e deixava o MDT cheio de vazios; o recorte externo dá a superfície
        // contínua até o limite, como a versão clássica (anéis grandes) fazia.
        let clipRings=null;
        try{
          clipRings=(typeof tinRecorte==='function')? tinRecorte(Lim) : null;
          if(clipRings && clipRings.length>1 && typeof indiceAnel==='function'){
            const idxC=clipRings.map(indiceAnel);
            clipRings=clipRings.filter((r,i)=>{
              const p=r[0]; if(!p) return true;
              for(let j=0;j<clipRings.length;j++){
                if(i===j) continue;
                if(pointInRing(p[0],p[1],clipRings[j],idxC[j])) return false; // interno
              }
              return true;                                                    // externo
            });
          }
          if(!clipRings || !clipRings.length){
            const cs2=(typeof sewChains==='function')? sewChains(limPolys, Math.max(2,mcs*3)) : limPolys;
            clipRings=cs2.filter(c=>c.length>=3).map(c=>{ const a=c[0],b=c[c.length-1];
              return Math.hypot(a[0]-b[0],a[1]-b[1])>1e-6 ? c.concat([a.slice()]) : c; });
          }
        }catch(e){ clipRings=null; }
        const res=await buildTINFromLayer(cLayer||S.layers[S.layers.length-1], mcs, 0,
          {name:`${base}_c — MDT TIN (${mcs} m)`, clipRings});
        if(res.err){ msg+=`<br><span style="color:var(--warn,#e0a)">MDT: ${res.err}</span>`; }
        else {
          try{ if(res.raster.overlay && res.raster.overlay.getBounds) safeFit(res.raster.overlay.getBounds()); }catch(e){}
          msg+=`<br>✅ MDT <b>${res.nc}×${res.nr}</b> · cotas ${res.zmn.toFixed(1)}–${res.zmx.toFixed(1)} m`+
               (res.nCort? ` · <b>${res.nCort.toLocaleString('pt-BR')}</b> célula(s) fora do limite removida(s).` : '.');
        }
      }
    }
    hideLoad();
    document.getElementById('ctuOut').innerHTML=msg;
    toast(`✅ "${base}_c": ${kept.length} feição(ões)`+(querMDT?' + MDT':''));
    refreshUI();
  },30);
}
function bindSurfOpsPanel(){
  const b1=document.getElementById('btnIntersect'); if(b1) b1.onclick=runIntersect;
  const b2=document.getElementById('btnCutLimit');  if(b2) b2.onclick=runCutByLimit;
}

function refreshMosaicPanel(){
  const box=document.getElementById('moList'); if(!box) return;
  box.innerHTML=S.rasters.length
    ? S.rasters.map(r=>`<label class="field" style="display:flex;align-items:center;gap:8px;cursor:pointer;margin:3px 0">
        <input type="checkbox" class="mo-ck" data-id="${r.id}" style="width:auto;accent-color:var(--amber)">
        ${esc(r.name)} <span style="color:var(--ink-dim);font-size:11px">(${r.d.nc}×${r.d.nr} · ${r.d.cs.toFixed(2)} m)</span></label>`).join('')
    : '<div class="hint">Nenhuma superfície carregada.</div>';
  const gs=document.getElementById('moGrade');
  if(gs){
    const old=gs.value;
    gs.innerHTML='<option value="">— primeiro raster marcado —</option>'+
      S.rasters.map(r=>`<option value="${r.id}">${esc(r.name)} · resolução original</option>`).join('');
    if(S.rasters.some(r=>String(r.id)===String(old)))gs.value=old;
  }
  const bf=document.getElementById('btnProjectFolder');
  if(bf&&!bf._bound){bf._bound=true;bf.onclick=projectChooseFolder;}
  projectDirs(false).then(ds=>{if(ds)projectFolderStatus('✓ pasta de rasters conectada',true);}).catch(()=>{});
}
async function runMosaic(){
  const ids=[...document.querySelectorAll('.mo-ck:checked')].map(i=>+i.dataset.id);
  const Rs=S.rasters.filter(r=>ids.includes(r.id));
  if(Rs.length<2){ toast('Marque 2 ou mais superfícies'); return; }
  const modo=document.getElementById('moModo').value;   // prior | mean | min | max
  const gradeId=(document.getElementById('moGrade')||{}).value;
  const gradeRaster=Rs.find(r=>String(r.id)===String(gradeId))||Rs[0];
  showLoad('Relendo as resoluções originais das superfícies…');
  const grids=[];
  for(const r of Rs){
    const g=await gridProd(r,'fundir na resolução original');
    if(!g){hideLoad();toast('Fusão cancelada — não foi possível obter a grade original de “'+r.name+'”');return;}
    grids.push(g);
  }
  const iGrade=Rs.indexOf(gradeRaster),grade=grids[Math.max(0,iGrade)];
  let cs=parseFloat(String(document.getElementById('moCS').value).replace(',','.'));
  if(!isFinite(cs)||cs<=0)cs=grade.cs;
  // extensão = união das extensões
  let mnX=Infinity,mnY=Infinity,mxX=-Infinity,mxY=-Infinity;
  grids.forEach(d=>{
    mnX=Math.min(mnX,d.xll); mnY=Math.min(mnY,d.yll);
    mxX=Math.max(mxX,d.xll+d.nc*d.cs); mxY=Math.max(mxY,d.yll+d.nr*(d.csy||d.cs)); });
  // alinha a união à origem da grade escolhida: não desloca meia célula nem
  // inventa uma grade nova ao redor do produto final.
  mnX=grade.xll+Math.floor((mnX-grade.xll)/cs)*cs;
  mnY=grade.yll+Math.floor((mnY-grade.yll)/cs)*cs;
  mxX=grade.xll+Math.ceil((mxX-grade.xll)/cs)*cs;
  mxY=grade.yll+Math.ceil((mxY-grade.yll)/cs)*cs;
  const nc=Math.max(2,Math.ceil((mxX-mnX)/cs)), nr=Math.max(2,Math.ceil((mxY-mnY)/cs));
  if(nc*nr>RASTER_MAX_CELLS*4){
    const sug=Math.ceil(Math.sqrt((mxX-mnX)*(mxY-mnY)/(RASTER_MAX_CELLS*4))*10)/10;
    hideLoad();toast(`Grade ${nc}×${nr} grande demais — use célula ≥ ${sug} m`); return;
  }
  showLoad(`Mosaico ${nc}×${nr} de ${Rs.length} superfícies…`);
  await new Promise(r=>setTimeout(r,10));
  const t0=performance.now();
  const z=new Float32Array(nc*nr);
  let preench=0;
  for(let rr=0;rr<nr;rr++){
    const Y=mnY+(nr-1-rr+0.5)*cs;
    for(let cc=0;cc<nc;cc++){
      const X=mnX+(cc+0.5)*cs;
      let v=NaN;
      if(modo==='prior'){
        for(const g of grids){ const s0=sampleZbil(g,X,Y); if(!isNaN(s0)){ v=s0; break; } }
      } else {
        let sm=0,n=0,mn=Infinity,mx=-Infinity;
        for(const g of grids){ const s0=sampleZbil(g,X,Y);
          if(!isNaN(s0)){ sm+=s0; n++; if(s0<mn)mn=s0; if(s0>mx)mx=s0; } }
        if(n) v=(modo==='mean')? sm/n : (modo==='min'? mn : mx);
      }
      z[rr*nc+cc]=v;
      if(!isNaN(v)) preench++;
    }
  }
  const t1=performance.now();
  const nd={nc,nr,cs,xll:mnX,yll:mnY,z};
  const r={id:rid++, name:'Topografia final — MDT fundido ('+Rs.length+')', d:nd,
    src:{file:'topografia_final_mdt_fundido', at:new Date().toISOString()},
    style:{mode:'hipso_hs', opacity:0.85}, visible:true, overlay:null};
  S.rasters.push(r);placeProductAbove(r,gradeRaster); renderRaster(r); refreshUI(); hideLoad();
  projectAutoSaveRaster(r);
  if(r.overlay&&r.overlay.getBounds) safeFit(r.overlay.getBounds());
  document.getElementById('moOut').innerHTML=
    `<b>Topografia final criada</b><br>`+
    `Grade original de referência: <b>${esc(gradeRaster.name)}</b><br>`+
    `<b>${nc}×${nr}</b> células · ${cs.toFixed(3)} m · ${(100*preench/(nc*nr)).toFixed(0)}% preenchido · ${(t1-t0).toFixed(0)} ms`+
    `\nModo: ${ {prior:'prioridade (ordem da lista)',mean:'média',min:'mínimo',max:'máximo'}[modo] }.`;
  refreshMosaicPanel(); if(typeof refreshTinPanel==='function') refreshTinPanel();
  toast('✅ Topografia final criada pela fusão dos MDTs');
}

/* ---------------- Poligonizar linhas ---------------- */
function polygonizeLines(L, tol){
  /* Polygonizer topológico:
     1) reprojeta e explode as polilinhas em segmentos;
     2) cria nós em cruzamentos e encontros em T;
     3) ajusta pontas próximas pela tolerância;
     4) percorre as meias-arestas e extrai cada face fechada.
     O algoritmo antigo só ligava extremidade com extremidade e não conseguia
     fechar redes em que uma linha chegava no meio de outra. */
  const segs=[];
  L.features.forEach(f=>{
    if(!f.geom) return;
    const rs=(f.multi&&Array.isArray(f.geom[0][0]))?f.geom:[f.geom];
    rs.forEach(r0=>{
      const r=r0.map(pt=>reproj(L.crs,S.workCRS,pt[0],pt[1]));
      for(let i=0;i<r.length-1;i++){
        const a=r[i],b=r[i+1],dx=b[0]-a[0],dy=b[1]-a[1];
        if(Math.hypot(dx,dy)>Math.max(1e-9,tol*1e-4))
          segs.push({a:[a[0],a[1]],b:[b[0],b[1]],cuts:[0,1],
            minx:Math.min(a[0],b[0]),maxx:Math.max(a[0],b[0]),
            miny:Math.min(a[1],b[1]),maxy:Math.max(a[1],b[1])});
      }
    });
  });
  if(!segs.length) return {rings:[],fechadas:0,descartadas:0,nos:0,intersecoes:0};
  const cross=(ax,ay,bx,by)=>ax*by-ay*bx;
  const addCut=(s,t)=>{ if(isFinite(t)&&t>=-1e-9&&t<=1+1e-9)s.cuts.push(Math.max(0,Math.min(1,t))); };
  const proj=(p,s)=>{
    const dx=s.b[0]-s.a[0],dy=s.b[1]-s.a[1],d=dx*dx+dy*dy;
    const t=d?((p[0]-s.a[0])*dx+(p[1]-s.a[1])*dy)/d:0;
    const tc=Math.max(0,Math.min(1,t));
    return {t:tc,d:Math.hypot(p[0]-(s.a[0]+tc*dx),p[1]-(s.a[1]+tc*dy))};
  };
  let intersecoes=0;
  // Varredura em X: evita comparar todos contra todos em desenhos extensos.
  const ord=segs.map((s,i)=>i).sort((i,j)=>segs[i].minx-segs[j].minx);
  for(let oi=0;oi<ord.length;oi++){
    const i=ord[oi],A=segs[i],rx=A.b[0]-A.a[0],ry=A.b[1]-A.a[1];
    for(let oj=oi+1;oj<ord.length;oj++){
      const j=ord[oj],B=segs[j];
      if(B.minx>A.maxx+tol) break;
      if(B.maxy<A.miny-tol||B.miny>A.maxy+tol) continue;
      const sx=B.b[0]-B.a[0],sy=B.b[1]-B.a[1];
      const qx=B.a[0]-A.a[0],qy=B.a[1]-A.a[1],den=cross(rx,ry,sx,sy);
      let marcou=false;
      if(Math.abs(den)>1e-12){
        const t=cross(qx,qy,sx,sy)/den,u=cross(qx,qy,rx,ry)/den;
        if(t>=-1e-9&&t<=1+1e-9&&u>=-1e-9&&u<=1+1e-9){
          addCut(A,t);addCut(B,u);marcou=true;
        }
      }
      // Encontro em T e pequenas folgas: projeta as quatro extremidades.
      [[A.a,0,B],[A.b,1,B],[B.a,0,A],[B.b,1,A]].forEach((it,k)=>{
        const pr=proj(it[0],it[2]);
        if(pr.d<=tol&&pr.t>=-1e-9&&pr.t<=1+1e-9){
          if(k<2){addCut(A,it[1]);addCut(B,pr.t);}
          else   {addCut(B,it[1]);addCut(A,pr.t);}
          marcou=true;
        }
      });
      if(marcou)intersecoes++;
    }
  }
  // Nós espaciais: procura também nos baldes vizinhos, não só no arredondado.
  const cell=Math.max(tol,1e-6),buckets=new Map(),nodes=[];
  const bk=(x,y)=>Math.floor(x/cell)+'|'+Math.floor(y/cell);
  const nodeFor=p=>{
    const bx=Math.floor(p[0]/cell),by=Math.floor(p[1]/cell);
    for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)
      for(const id of (buckets.get((bx+dx)+'|'+(by+dy))||[])){
        const n=nodes[id];if(Math.hypot(n.p[0]-p[0],n.p[1]-p[1])<=tol)return id;
      }
    const id=nodes.length;nodes.push({p:[p[0],p[1]],out:[]});
    const k=bk(p[0],p[1]);if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(id);return id;
  };
  const edges=[],edgeSet=new Set();
  segs.forEach(s=>{
    const ts=s.cuts.sort((a,b)=>a-b).filter((t,i,a)=>!i||t-a[i-1]>1e-8);
    for(let i=0;i<ts.length-1;i++){
      const t0=ts[i],t1=ts[i+1];if(t1-t0<=1e-9)continue;
      const p=t=>[s.a[0]+(s.b[0]-s.a[0])*t,s.a[1]+(s.b[1]-s.a[1])*t];
      const u=nodeFor(p(t0)),v=nodeFor(p(t1));if(u===v)continue;
      const ek=u<v?u+'|'+v:v+'|'+u;if(edgeSet.has(ek))continue;
      edgeSet.add(ek);edges.push([u,v]);
    }
  });
  // Duas meias-arestas por aresta; adjacências em ordem angular.
  const half=[];
  edges.forEach(([u,v])=>{
    const a=half.length,b=a+1;
    half.push({u,v,rev:b,used:false},{u:v,v:u,rev:a,used:false});
    nodes[u].out.push(a);nodes[v].out.push(b);
  });
  nodes.forEach(n=>n.out.sort((ia,ib)=>{
    const a=nodes[half[ia].v].p,b=nodes[half[ib].v].p;
    return Math.atan2(a[1]-n.p[1],a[0]-n.p[0])-Math.atan2(b[1]-n.p[1],b[0]-n.p[0]);
  }));
  const rings=[],minArea=Math.max(1e-8,tol*tol*0.01);
  for(let h0=0;h0<half.length;h0++){
    if(half[h0].used)continue;
    let h=h0,ring=[],guard=half.length+2,fechou=false;
    while(guard-->0&&!half[h].used){
      half[h].used=true;ring.push(nodes[half[h].u].p.slice());
      const v=half[h].v,out=nodes[v].out,ri=out.indexOf(half[h].rev);
      if(ri<0||!out.length)break;
      h=out[(ri-1+out.length)%out.length];       // mantém a face à esquerda
      if(h===h0){fechou=true;break;}
    }
    if(!fechou||ring.length<3)continue;
    ring.push(ring[0].slice());
    let area=0;for(let i=0;i<ring.length-1;i++)area+=ring[i][0]*ring[i+1][1]-ring[i+1][0]*ring[i][1];
    area/=2;
    if(area>minArea)rings.push(ring);             // descarta a face externa (horária)
  }
  const pontas=nodes.filter(n=>n.out.length===1).length;
  return {rings,fechadas:rings.length,descartadas:Math.ceil(pontas/2),
    nos:nodes.length,intersecoes};
}
/* ---------------- Poligonizar raster (lógica QGIS/GDAL) ----------------
   Regiões contíguas de células de mesmo valor viram feições independentes.
   A borda é extraída pelas arestas externas das células, sem criar um
   retângulo por pixel quando vários pixels vizinhos pertencem à mesma classe. */
function pgSimplifyRing(r){
  if(r.length<5)return r;
  const out=[];
  for(let i=0;i<r.length-1;i++){
    const a=r[(i-1+r.length-1)%(r.length-1)],b=r[i],c=r[(i+1)%(r.length-1)];
    if((a[0]===b[0]&&b[0]===c[0])||(a[1]===b[1]&&b[1]===c[1]))continue;
    out.push(b);
  }
  if(out.length>=3)out.push(out[0].slice());
  return out.length>=4?out:r;
}
function pgRingsFromEdges(edges,d){
  const at=new Map(),used=new Uint8Array(edges.length),key=p=>p[0]+'|'+p[1];
  edges.forEach((e,i)=>{const k=key(e[0]);if(!at.has(k))at.set(k,[]);at.get(k).push(i)});
  const rings=[],csy=d.csy||d.cs;
  for(let i=0;i<edges.length;i++){
    if(used[i])continue;
    const grid=[edges[i][0]],start=key(edges[i][0]);let ei=i,guard=edges.length+1;
    while(guard-->0){
      used[ei]=1;const p=edges[ei][1];grid.push(p);
      if(key(p)===start)break;
      const nx=(at.get(key(p))||[]).find(j=>!used[j]);
      if(nx==null)break;ei=nx;
    }
    if(grid.length<4||key(grid[grid.length-1])!==start)continue;
    const world=grid.map(p=>[d.xll+p[0]*d.cs,d.yll+(d.nr-p[1])*csy]);
    rings.push(pgSimplifyRing(world));
  }
  return rings;
}
function polygonizeRasterGrid(r,eight=false,maxCells=250000,dissolveMode='none'){
  const d=r&&r.d;if(!d||!d.z||!d.nc||!d.nr)throw new Error('raster sem grade válida');
  const classes=(r.style&&Array.isArray(r.style.classes))?r.style.classes:[];
  const classInfo=v=>{
    let idx=classes.findIndex(c=>c&&c.value!==null&&c.value!==''&&c.value!==undefined&&
      Number.isFinite(+c.value)&&Math.abs(v-(+c.value))<=1e-9);
    if(idx<0){const hit=rasterClassRangeFind(classes,v);idx=hit?hit.index:-1;}
    const achou=idx>=0?classes[idx]:null;
    if(!achou)return {label:String(v),color:null,key:'valor:'+String(v)};
    const label=String(achou.label||achou.nome||achou.name||
	      ((achou.min!==null&&achou.max!==null&&Number.isFinite(+achou.min)&&Number.isFinite(+achou.max))?(achou.min+' – '+achou.max):v));
	    return {label,color:achou.color||achou.cor||null,key:'classe:'+idx};
	  };
	  const noDataRaw=[r.nodata,r.noData,d.nodata,d.noData,d.NODATA].find(v=>v!==null&&v!==''&&Number.isFinite(+v));
	  const noData=noDataRaw!==undefined?+noDataRaw:null;
	  const validValue=v=>Number.isFinite(v)&&(noData==null||Math.abs(v-noData)>1e-12);
	  const mode=['value','class','all'].includes(dissolveMode)?dissolveMode:'none';
	  const n=d.nc*d.nr,z=d.z;let valid=0;
  for(let i=0;i<n;i++)if(validValue(z[i]))valid++;
  if(!valid)throw new Error('o raster não possui células válidas');
  if(valid>maxCells)throw new Error(`o raster possui ${valid.toLocaleString('pt-BR')} células válidas; recorte ou reclassifique antes (limite seguro: ${maxCells.toLocaleString('pt-BR')})`);
  const seen=new Uint8Array(n),feats=[],dirs=eight?
    [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]]:
    [[-1,0],[1,0],[0,-1],[0,1]];
  const same=(a,b)=>a===b||(Number.isNaN(a)&&Number.isNaN(b));
  for(let seed=0;seed<n;seed++){
    if(seen[seed]||!validValue(z[seed]))continue;
    if(feats.length>=50000)throw new Error('mais de 50.000 regiões seriam criadas; reclassifique o raster antes de poligonizar');
    const val=z[seed],seedClass=classInfo(val),
	      groupKey=v=>mode==='all'?'__all__':mode==='class'?classInfo(v).key:v,
	      key0=groupKey(val),q=[seed],edges=[];
	    let head=0,cells=0,sum=0,min=Infinity,max=-Infinity,singleValue=true;seen[seed]=1;
    while(head<q.length){
      const k=q[head++],rr=Math.floor(k/d.nc),cc=k-rr*d.nc,cellVal=z[k];cells++;
	      sum+=cellVal;min=Math.min(min,cellVal);max=Math.max(max,cellVal);if(!same(cellVal,val))singleValue=false;
      for(const v of dirs){const nr=rr+v[0],nc=cc+v[1];
        if(nr<0||nc<0||nr>=d.nr||nc>=d.nc)continue;
        const nk=nr*d.nc+nc;if(!seen[nk]&&validValue(z[nk])&&same(groupKey(z[nk]),key0)){seen[nk]=1;q.push(nk);}
      }
      const eq=(nr,nc)=>nr>=0&&nc>=0&&nr<d.nr&&nc<d.nc&&validValue(z[nr*d.nc+nc])&&same(groupKey(z[nr*d.nc+nc]),key0);
      if(!eq(rr-1,cc))edges.push([[cc,rr],[cc+1,rr]]);
      if(!eq(rr,cc+1))edges.push([[cc+1,rr],[cc+1,rr+1]]);
      if(!eq(rr+1,cc))edges.push([[cc+1,rr+1],[cc,rr+1]]);
      if(!eq(rr,cc-1))edges.push([[cc,rr+1],[cc,rr]]);
    }
    const rings=pgRingsFromEdges(edges,d);if(!rings.length)continue;
    let per=0;rings.forEach(ring=>{for(let i=0;i<ring.length-1;i++)
      per+=Math.hypot(ring[i+1][0]-ring[i][0],ring[i+1][1]-ring[i][1]);});
	    const area=cells*d.cs*(d.csy||d.cs),ci=mode==='all'?{label:null,color:null}:seedClass;
	    feats.push({geom:rings,multi:true,props:{FID:feats.length+1,DN:singleValue?val:null,
	      CLASSE:ci.label,VAL_MIN:+min.toFixed(6),VAL_MAX:+max.toFixed(6),VAL_MED:+(sum/cells).toFixed(6),
	      CELULAS:cells,AREA_M2:+area.toFixed(3),AREA_HA:+(area/10000).toFixed(6),
	      PERIM_M:+per.toFixed(3),RASTER:String(r.name||'Raster').slice(0,80),
	      DISSOLVE:mode==='all'?'TOTAL':mode==='class'?'CLASSE':mode==='value'?'VALOR':'NÃO',_PG_COR:ci.color}});
  }
  return {features:feats,valid};
}
function runPolygonizeRaster(){
  const sel=document.getElementById('pgRaster'),r=(S.rasters||[]).find(x=>String(x.id)===String(sel&&sel.value));
  if(!r){toast('Escolha um raster para poligonizar');return;}
  const fldPedido=(String(document.getElementById('pgField').value||'DN').trim().replace(/[^A-Za-z0-9_]/g,'_').slice(0,10)||'DN');
	  const camposReservados=new Set(['FID','CLASSE','VAL_MIN','VAL_MAX','VAL_MED','CELULAS','AREA_M2','AREA_HA','PERIM_M','RASTER','DISSOLVE']);
	  const fld=camposReservados.has(fldPedido.toUpperCase())?'VALOR':fldPedido;
	  if(fld!==fldPedido)document.getElementById('pgField').value=fld;
  showLoad('Poligonizando o raster…');
  setTimeout(()=>{try{
    const dissolveMode=(document.getElementById('pgDissolve')||{}).value||'none';
    const res=polygonizeRasterGrid(r,!!document.getElementById('pgEight').checked,250000,dissolveMode);
    if(fld!=='DN')res.features.forEach(f=>{f.props[fld]=f.props.DN;delete f.props.DN;});
    const dissolveNome=dissolveMode==='all'?' · dissolvido':dissolveMode==='class'?' · dissolvido por CLASSE':
      dissolveMode==='value'?' · dissolvido por '+fld:'';
    const L=addLayer({undo:true,sourceLayer:r,name:r.name+' — poligonizado'+dissolveNome,gtype:'polygon',crs:S.workCRS,features:res.features,
      fields:[{name:'FID',type:'N',length:9,decimal:0},{name:fld,type:'N',length:18,decimal:6},
        {name:'CLASSE',type:'C',length:80,decimal:0},{name:'VAL_MIN',type:'N',length:18,decimal:6},
        {name:'VAL_MAX',type:'N',length:18,decimal:6},{name:'VAL_MED',type:'N',length:18,decimal:6},
        {name:'CELULAS',type:'N',length:12,decimal:0},
        {name:'AREA_M2',type:'N',length:18,decimal:3},{name:'AREA_HA',type:'N',length:18,decimal:6},
        {name:'PERIM_M',type:'N',length:18,decimal:3},{name:'RASTER',type:'C',length:80,decimal:0},
        {name:'DISSOLVE',type:'C',length:12,decimal:0}]});
    const cats=[],vistos=new Set();
    res.features.forEach(f=>{const p=f.props||{},rot=String(p.CLASSE||p[fld]||'');
	      if(!vistos.has(rot)){vistos.add(rot);if(cats.length<60)cats.push({value:rot,
	        color:p._PG_COR||'#37a6c9',stroke:p._PG_COR||'#216a83',fill:.38,vis:true});}
      delete p._PG_COR;
    });
	    if(dissolveMode!=='all'&&cats.length&&vistos.size<=60){L.sym={...L.sym,mode:'cat',field:'CLASSE',cats};drawLayer(L);}
    S._pgRasterLayerId=L.id;
    ['btnPgTabela','btnPgFiltro'].forEach(id=>{const b=document.getElementById(id);if(b)b.disabled=false;});
    hideLoad();document.getElementById('pgOut').innerHTML='<b>'+res.features.length+'</b> região(ões) · <b>'+ 
      res.valid.toLocaleString('pt-BR')+'</b> células válidas · '+
      (dissolveMode==='all'?'dissolvido sem atributo':dissolveMode==='class'?'dissolvido por CLASSE':
       dissolveMode==='value'?'dissolvido por '+fld:'sem dissolução adicional')+
      '.<br>Campos gerados: <b>'+fld+', CLASSE, VAL_MIN, VAL_MAX, VAL_MED, CELULAS, AREA_M2, AREA_HA, PERIM_M, RASTER e DISSOLVE</b>.';
    refreshUI();if(L)fitLayer(L);toast('Raster poligonizado'+(dissolveMode==='none'?'':' e dissolvido')+' — atributos prontos para filtrar');
  }catch(e){hideLoad();document.getElementById('pgOut').textContent='Falha: '+e.message;toast('Poligonizar: '+e.message);}},30);
}

function pgResultadoAbrir(filtro){
  const L=(S.layers||[]).find(x=>x.id===S._pgRasterLayerId);
  if(!L){toast('Poligonize um raster primeiro');return;}
  S.activeId=L.id;refreshUI();
  if(typeof openAttr==='function')openAttr();
  if(filtro)setTimeout(()=>{
    const p=document.getElementById('attrFilterPanel'),b=document.getElementById('attrFilterToggle');
    if(p&&p.hidden&&b)b.click();
  },40);
}

/* Fechamento de linhas é uma operação CAD distinta de Poligonizar raster. */
let pzBusy=false;
function pzScopeState(stamp=true){
  const helper=window.GeoMineCommandSelection;
  if(!helper)throw Error('A seleção ainda está sendo preparada. Tente novamente.');
  const selection=helper.capture({gtype:'line',stamp});
  if(selection.explicit&&selection.layers.length!==1)
    throw Error('Poligonize linhas de uma camada por vez. A seleção foi mantida.');
  const L=selection.explicit?selection.layers[0]:
    S.layers.find(l=>String(l.id)===document.getElementById('pzLayer')?.value);
  if(!L||L.gtype!=='line')throw Error('Selecione uma linha ou uma camada de LINHAS');
  if(!selection.explicit)return {selection,L,features:L.features};
  // A seleção pode indicar apenas uma parte de uma linha multipartes.
  // Nunca acrescente as outras partes nem as outras feições da camada.
  const selected=new Map();
  for(const {f,partIdx} of selection.items){
    const parts=Array.isArray(f.geom?.[0]?.[0])?f.geom:[f.geom];
    let entry=selected.get(f);
    if(!entry){entry={parts,indices:new Set()};selected.set(f,entry);}
    if(partIdx==null)parts.forEach((_,i)=>entry.indices.add(i));
    else if(partIdx>=0&&partIdx<parts.length)entry.indices.add(partIdx);
    else throw Error('A parte selecionada não existe mais. Selecione a linha novamente.');
  }
  const features=[];
  for(const {parts,indices} of selected.values())
    for(const i of [...indices].sort((a,b)=>a-b))features.push({geom:parts[i],multi:false});
  return {selection,L,features};
}
function pzScopeSync(){
  const label=document.getElementById('pzScope'),select=document.getElementById('pzLayer'),button=document.getElementById('btnPz');
  let state=null,error=null;
  try{state=pzScopeState(false);}catch(e){error=e;}
  if(state?.selection.explicit&&select)select.value=String(state.L.id);
  if(select)select.disabled=pzBusy||!!state?.selection.explicit;
  if(button)button.disabled=pzBusy||!!error||!state?.features.length;
  if(label)label.textContent=error?error.message:state.selection.explicit?
    'Somente '+state.features.length+' linha(s) selecionada(s) — '+state.L.name:
    'Toda a camada — '+state.features.length+' feição(ões) de linha';
  return state;
}
function runPolygonize(){
  if(pzBusy)return;
  let scope;
  try{scope=pzScopeState();}catch(e){toast(e.message);pzScopeSync();return;}
  const {L,selection,features}=scope,helper=window.GeoMineCommandSelection;
  if(!features.length){toast('Nenhuma linha disponível para poligonizar');pzScopeSync();return;}
  const crs=L.crs,sourceStamp=selection.explicit?null:JSON.stringify(L.features);
  const assertSource=()=>{
    helper.assertCurrent(selection);
    if(!S.layers.includes(L)||L.gtype!=='line'||L.crs!==crs||
       !selection.explicit&&JSON.stringify(L.features)!==sourceStamp)
      throw Error('A origem mudou durante o cálculo. Execute novamente.');
  };
  const tol=Math.max(0.001, parseFloat(String(document.getElementById('pzTol').value).replace(',','.'))||0.5);
  const origin=selection.explicit?'somente '+features.length+' linha(s) selecionada(s)':features.length+' feição(ões) da camada inteira';
  pzBusy=true;pzScopeSync();
  showLoad('Poligonizando…');
  setTimeout(()=>{
    try{
    assertSource();
    const {rings,descartadas}=polygonizeLines({crs,features},tol);
    if(!rings.length){
      document.getElementById('pzOut').textContent='Nenhum anel fechado encontrado — origem: '+origin+'. Verifique se as linhas escolhidas fecham um contorno ou ajuste a tolerância.';
      toast('Nenhum polígono formado'); return;
    }
    const feats=rings.map((r,i)=>{
      let a=0; for(let k=0;k<r.length-1;k++) a+=r[k][0]*r[k+1][1]-r[k+1][0]*r[k][1];
      a=Math.abs(a/2);
      let per=0; for(let k=0;k<r.length-1;k++) per+=Math.hypot(r[k+1][0]-r[k][0],r[k+1][1]-r[k][1]);
      return {geom:[r.map(p=>[p[0],p[1]])], multi:true,
        props:{FID:i, AREA_M2:+a.toFixed(2), AREA_HA:+(a/1e4).toFixed(4), PERIM_M:+per.toFixed(2)}};
    });
    assertSource();
    addLayer({undo:true,sourceLayer:L,name:L.name+' — polígonos'+(selection.explicit?' da seleção':''), gtype:'polygon', crs:S.workCRS, features:feats,
      fields:[{name:'FID',type:'N',length:9,decimal:0},{name:'AREA_M2',type:'N',length:16,decimal:2},
        {name:'AREA_HA',type:'N',length:12,decimal:4},{name:'PERIM_M',type:'N',length:12,decimal:2}]});
    document.getElementById('pzOut').innerHTML=
      `<b>${rings.length}</b> polígono(s) — rede dividida em nós e interseções`+
      (descartadas?`, <b>${descartadas}</b> cadeia(s) ainda aberta(s)`:'')+` · origem: ${origin}.`;
    refreshOverlayPanel(); refreshGtPanel(); if(typeof refreshTinPanel==='function') refreshTinPanel();
    }catch(e){document.getElementById('pzOut').textContent='Falha: '+e.message;toast('Poligonizar: '+e.message);}
    finally{hideLoad();pzBusy=false;pzScopeSync();}
  },30);
}

/* ---------------- Dissolver polígonos ---------------- */
let dsBusy=false;
function dsScopeState(stamp=true){
  const helper=window.GeoMineCommandSelection;
  if(!helper)throw Error('A seleção ainda está sendo preparada. Tente novamente.');
  const selection=helper.capture({gtype:'polygon',stamp});
  if(selection.explicit&&selection.layers.length!==1)
    throw Error('Dissolva polígonos de uma camada por vez. A seleção foi mantida.');
  const L=selection.explicit?selection.layers[0]:
    S.layers.find(l=>String(l.id)===document.getElementById('dsLayer')?.value);
  if(!L||L.gtype!=='polygon')throw Error('Selecione uma camada de POLÍGONOS');
  return {selection,L,items:selection.explicit?helper.uniqueItems(selection):
    L.features.map((f,idx)=>({L,f,idx}))};
}
function dsScopeSync(){
  const label=document.getElementById('dsScope'),select=document.getElementById('dsLayer'),button=document.getElementById('btnDs');
  let state=null,error=null;
  try{state=dsScopeState(false);}catch(e){error=e;}
  if(state?.selection.explicit&&select)select.value=String(state.L.id);
  if(select)select.disabled=!!state?.selection.explicit;
  if(button)button.disabled=dsBusy||!!error;
  if(label)label.textContent=error?error.message:state.selection.explicit?
    'Somente '+state.items.length+' polígono(s) selecionado(s) — '+state.L.name:
    'Toda a camada — '+state.items.length+' polígono(s)';
  return state;
}
async function runDissolve(){
  if(dsBusy)return;
  let scope;
  try{scope=dsScopeState();}catch(e){toast(e.message);dsScopeSync();return;}
  const {L,selection,items}=scope,helper=window.GeoMineCommandSelection;
  const chosenField=document.getElementById('dsField').value;
  const fld=(L.fields||[]).some(f=>f.name===chosenField)?chosenField:''; // '' = tudo em um
  const crs=L.crs,sourceStamp=selection.explicit?null:JSON.stringify(L.features);
  const assertSource=()=>{
    helper.assertCurrent(selection);
    if(!S.layers.includes(L)||L.gtype!=='polygon'||L.crs!==crs||
       !selection.explicit&&JSON.stringify(L.features)!==sourceStamp)
      throw Error('A origem mudou durante o cálculo. Execute novamente.');
  };
  dsBusy=true;dsScopeSync();
  try{
    showLoad('Carregando biblioteca de recorte…');
    await ensurePolyClip();
    assertSource();
    showLoad('Dissolvendo…');
    await new Promise(r=>setTimeout(r,10));
    assertSource();
    /* (1) Cada feição vira polígonos de verdade: os anéis são separados em
       partes e furos pela CONTENÇÃO (ringsToPolys). Antes todos os anéis de
       uma feição eram tomados como "contorno + furos" — numa APP com várias
       partes, as outras partes viravam furos inválidos.
       (2) REFERENCIAL LOCAL a 1 mm, como na APP: em UTM (~6,9 milhões de m) a
       biblioteca de recorte aborta com "Unable to find segment … SweepLine".
       (3) União em lotes; um lote que falha é dividido até isolar a feição
       problemática, que tenta de novo a 1 cm e, se ainda falhar, fica de fora
       e é listada — o resto é dissolvido. */
    const brutos=[],puladas=[];let ox=Infinity,oy=Infinity;
    items.forEach(({f,idx:fi})=>{
      if(!f.geom?.length){puladas.push(fi+1);return;}
      const key=fld? String(f.props?.[fld]??'') : '__all__';
      const rings=(f.multi&&Array.isArray(f.geom[0]?.[0]))?f.geom:[f.geom];
      const conv=rings.map(r=>{
        const q=r.map(pt=>reproj(L.crs,S.workCRS,pt[0],pt[1])).filter(p=>Number.isFinite(p[0])&&Number.isFinite(p[1]));
        if(q.length<3) return null;
        const a=q[0], b=q[q.length-1];
        if(Math.abs(a[0]-b[0])>1e-9||Math.abs(a[1]-b[1])>1e-9) q.push([a[0],a[1]]);
        for(const p of q){if(p[0]<ox)ox=p[0];if(p[1]<oy)oy=p[1];}
        return q;
      }).filter(Boolean);
      if(conv.length) brutos.push({key,fi,conv});
      else puladas.push(fi+1);
    });
    if(!brutos.length){ hideLoad(); toast('A camada não tem polígonos válidos'); return; }
    ox=Math.floor(ox); oy=Math.floor(oy);
    const arred=(g,k)=>Array.isArray(g)&&typeof g[0]==='number'?[Math.round(g[0]*k)/k,Math.round(g[1]*k)/k]:g.map(x=>arred(x,k));
    const limpa=r=>{const o=[];for(const p of r){const u=o.at(-1);if(!u||u[0]!==p[0]||u[1]!==p[1])o.push(p);}return o;};
    const groups=new Map();
    for(const b of brutos){
      const loc=b.conv.map(r=>limpa(arred(r.map(p=>[p[0]-ox,p[1]-oy]),1000))).filter(r=>r.length>=4);
      const mp=ringsToPolys(loc);
      if(!mp.length){puladas.push(b.fi+1);continue;}
      if(!groups.has(b.key)) groups.set(b.key,[]);
      groups.get(b.key).push({fi:b.fi,mp});
    }
    const uneLista=mps=>{let list=mps.slice();while(list.length>1){const next=[];for(let i=0;i<list.length;i+=16)next.push(polygonClipping.union(...list.slice(i,i+16)));list=next;}return list[0]?polygonClipping.union(list[0]):[];};
    const uneRobusto=itens=>{
      try{ return uneLista(itens.map(x=>x.mp)); }
      catch(e){
        if(itens.length===1){
          try{ return polygonClipping.union(arred(itens[0].mp,100)); }
          catch(e2){ puladas.push(itens[0].fi+1); return []; }
        }
        const m=itens.length>>1, a=uneRobusto(itens.slice(0,m)), b=uneRobusto(itens.slice(m));
        if(!a.length) return b; if(!b.length) return a;
        try{ return polygonClipping.union(a,b); }
        catch(e3){ try{ return polygonClipping.union(arred(a,100),arred(b,100)); }catch(e4){ return a.concat(b); } }
      }
    };
    const volta=g=>Array.isArray(g)&&typeof g[0]==='number'?[g[0]+ox,g[1]+oy]:g.map(volta);
    const feats=[]; const t0=performance.now();
    for(const [key,itens] of groups){
      showLoad('Dissolvendo… '+(fld?'grupo "'+key+'" · ':'')+itens.length+' feição(ões)');
      await new Promise(r=>setTimeout(r,0));
      const un=volta(uneRobusto(itens));
      un.forEach(poly=>{
        let a=0, per=0;
        poly.forEach((r,ri)=>{ let s=0;
          for(let k=0;k<r.length-1;k++){ s+=r[k][0]*r[k+1][1]-r[k+1][0]*r[k][1];
            if(ri===0) per+=Math.hypot(r[k+1][0]-r[k][0],r[k+1][1]-r[k][1]); }
          a+= ri===0? Math.abs(s/2) : -Math.abs(s/2); });
        const props={FID:feats.length, AREA_M2:+a.toFixed(2), AREA_HA:+(a/1e4).toFixed(4),
          PERIM_M:+per.toFixed(2)};
        if(fld) props[fld.slice(0,10)]=key;
        feats.push({geom:poly, multi:true, props});
      });
    }
    const t1=performance.now();
    const fields=[{name:'FID',type:'N',length:9,decimal:0},{name:'AREA_M2',type:'N',length:16,decimal:2},
      {name:'AREA_HA',type:'N',length:12,decimal:4},{name:'PERIM_M',type:'N',length:12,decimal:2}];
    if(fld) fields.push({name:fld.slice(0,10),type:'C',length:40,decimal:0});
    if(!feats.length)throw Error('Nenhum polígono resultante. As feições de origem foram preservadas.');
    assertSource();
    addLayer({undo:true,sourceLayer:L,name:L.name+' — dissolvido'+(fld?' por '+fld:''), gtype:'polygon', crs:S.workCRS,
      features:feats, fields});
    hideLoad();
    document.getElementById('dsOut').innerHTML=
      `<b>${feats.length}</b> polígono(s)`+(fld?` em ${groups.size} grupo(s) de "${esc(fld)}"`:' (limite único)')+
      ` · origem: ${selection.explicit?'somente '+items.length+' selecionado(s)':items.length+' da camada inteira'}`+
      ` · ${(t1-t0).toFixed(0)} ms`+
      (puladas.length?`<br><span style="color:var(--amber)">${puladas.length} feição(ões) com geometria que a união não aceitou ficaram de fora: ${puladas.slice(0,20).join(', ')}${puladas.length>20?'…':''}</span>`:'');
    if(puladas.length) toast('Dissolvido; '+puladas.length+' feição(ões) com geometria inválida ficaram de fora — veja a lista');
    refreshOverlayPanel(); refreshGtPanel();
  }catch(e){toast('Falha no dissolve: '+e.message);}
  finally{hideLoad();dsBusy=false;dsScopeSync();}
}
function xlArea(r){let s=0;for(let i=0,j=r.length-1;i<r.length;j=i++)s+=r[j][0]*r[i][1]-r[i][0]*r[j][1];return Math.abs(s/2);}
function xlHull(points){
  const p=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);if(p.length<3)return [];
  const cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
  const lo=[],up=[];for(const x of p){while(lo.length>1&&cross(lo[lo.length-2],lo[lo.length-1],x)<=0)lo.pop();lo.push(x)}
  for(let i=p.length-1;i>=0;i--){const x=p[i];while(up.length>1&&cross(up[up.length-2],up[up.length-1],x)<=0)up.pop();up.push(x)}
  lo.pop();up.pop();const h=lo.concat(up);if(h.length)h.push(h[0].slice());return h;
}
function xlLineBoundary(L){
  let raw=[];L.features.forEach(f=>{const rs=(f.multi&&Array.isArray(f.geom&&f.geom[0]&&f.geom[0][0]))?f.geom:[f.geom];
    rs.forEach(a=>(a||[]).forEach(p=>raw.push(reproj(L.crs,S.workCRS,p[0],p[1]))));});
  if(raw.length<3)throw new Error('a camada não possui vértices suficientes');
  let xmin=Infinity,ymin=Infinity,xmax=-Infinity,ymax=-Infinity;raw.forEach(p=>{xmin=Math.min(xmin,p[0]);ymin=Math.min(ymin,p[1]);xmax=Math.max(xmax,p[0]);ymax=Math.max(ymax,p[1])});
  const snap=Math.max(.02,Math.hypot(xmax-xmin,ymax-ymin)/5000),seen=new Set();let pts=[];
  for(const p of raw){const k=Math.round(p[0]/snap)+'|'+Math.round(p[1]/snap);if(!seen.has(k)){seen.add(k);pts.push(p)}}
  if(pts.length>50000){const st=Math.ceil(pts.length/50000);pts=pts.filter((_,i)=>i%st===0)}
  const flat=[];pts.forEach(p=>flat.push(p[0],p[1]));const tri=delaunay(flat).triangles,lens=[];
  const len=(a,b)=>Math.hypot(pts[a][0]-pts[b][0],pts[a][1]-pts[b][1]);
  for(let i=0;i<tri.length;i+=3)lens.push(Math.max(len(tri[i],tri[i+1]),len(tri[i+1],tri[i+2]),len(tri[i+2],tri[i])));
  lens.sort((a,b)=>a-b);const q=x=>lens[Math.min(lens.length-1,Math.floor((lens.length-1)*x))]||0;
  const lim=Math.max(snap*3,Math.min(q(.95),Math.max(q(.82)*1.8,q(.5)*3))),em=new Map();
  const edge=(a,b)=>{const k=a<b?a+'|'+b:b+'|'+a,o=em.get(k);if(o)o.n++;else em.set(k,{a,b,n:1})};
  for(let i=0;i<tri.length;i+=3){const a=tri[i],b=tri[i+1],c=tri[i+2];if(Math.max(len(a,b),len(b,c),len(c,a))>lim)continue;edge(a,b);edge(b,c);edge(c,a)}
  const seg=[];em.forEach(e=>{if(e.n===1)seg.push([pts[e.a],pts[e.b]])});
  let rings=sewChains(seg,Math.max(.001,snap*.1)).filter(r=>r.length>=4&&Math.hypot(r[0][0]-r[r.length-1][0],r[0][1]-r[r.length-1][1])<=snap);
  rings=rings.map(r=>{if(Math.hypot(r[0][0]-r[r.length-1][0],r[0][1]-r[r.length-1][1])>1e-9)r.push(r[0].slice());return r});
  rings=tinAneisExternos(rings).filter(r=>xlArea(r)>1);
  if(!rings.length){const h=xlHull(pts);if(h.length)rings=[h];}
  return {rings,threshold:lim,points:pts.length};
}
async function runExtractBoundary(){
  const L=S.layers.find(l=>String(l.id)===String(document.getElementById('xlLayer').value));
  if(!L||!['line','polygon'].includes(L.gtype)){toast('Escolha uma camada de linhas ou polígonos');return;}
  showLoad('Extraindo o limite externo…');await new Promise(r=>setTimeout(r,20));
  try{
    let rings=[];
    if(L.gtype==='polygon'){
      await ensurePolyClip();const polys=[];
      L.features.forEach(f=>{if(!f.geom)return;const rs=(f.multi&&Array.isArray(f.geom[0][0]))?f.geom:[f.geom];
        const p=rs.map(r=>{const q=r.map(pt=>reproj(L.crs,S.workCRS,pt[0],pt[1]));if(q.length&&Math.hypot(q[0][0]-q[q.length-1][0],q[0][1]-q[q.length-1][1])>1e-9)q.push(q[0].slice());return q});if(p.length)polys.push([p]);});
      const un=polys.length?polygonClipping.union(...polys):[];un.forEach(poly=>{if(poly&&poly[0])rings.push(poly[0])});
    }else{
      /* Uma cava contém muitos anéis internos de crista e pé. Para "extrair
         limite" interessa o contorno principal, não cada banco isolado. */
      rings=xlLineBoundary(L).rings.sort((a,b)=>xlArea(b)-xlArea(a)).slice(0,1);
    }
    if(!rings.length)throw new Error('não foi possível formar um contorno externo');
    const feats=rings.map((r,i)=>({geom:[r],multi:true,props:{FID:i+1,AREA_M2:+xlArea(r).toFixed(2),ORIGEM:L.name}}));
    const out=addLayer({undo:true,sourceLayer:L,name:L.name+' — limite',gtype:'polygon',crs:S.workCRS,features:feats,
      fields:[{name:'FID',type:'N',length:9,decimal:0},{name:'AREA_M2',type:'N',length:18,decimal:2},{name:'ORIGEM',type:'C',length:80,decimal:0}]});
    hideLoad();document.getElementById('xlOut').innerHTML=`<b>${feats.length}</b> limite(s) externo(s) · ${fmtArea(feats.reduce((s,f)=>s+f.props.AREA_M2,0))}.`;
    refreshUI();if(out)fitLayer(out);toast('Limite externo criado');
  }catch(e){hideLoad();document.getElementById('xlOut').textContent='Falha: '+e.message;toast('Extrair limite: '+e.message);}
}
function refreshVecOpsPanel(){
  const pg=document.getElementById('pgRaster');
  if(pg){const cur=pg.value,rs=(S.rasters||[]).filter(r=>r&&r.d&&r.d.z);
    pg.innerHTML=rs.length?rs.map(r=>`<option value="${r.id}">${esc(r.name)} (${r.d.nc}×${r.d.nr})</option>`).join(''):'<option value="">— sem raster —</option>';
    if(rs.some(r=>String(r.id)===cur))pg.value=cur;}
  const pz=document.getElementById('pzLayer');
  if(pz){ const cur=pz.value;
    const ls=S.layers.filter(l=>l.gtype==='line');
    pz.innerHTML=ls.length? ls.map(l=>`<option value="${l.id}">${esc(l.name)} (${l.features.length})</option>`).join('')
      : '<option value="">— sem camadas de linha —</option>';
    const a=(typeof processingLayer==='function'?processingLayer():activeLayer());
    if(a&&ls.includes(a))pz.value=String(a.id);
    else if(ls.some(l=>String(l.id)===cur)) pz.value=cur;
    pzScopeSync(); }
  const ds=document.getElementById('dsLayer');
  if(ds){ const cur=ds.value;
    const ps=S.layers.filter(l=>l.gtype==='polygon');
    ds.innerHTML=ps.length? ps.map(l=>`<option value="${l.id}">${esc(l.name)} (${l.features.length})</option>`).join('')
      : '<option value="">— sem camadas de polígono —</option>';
    const a=(typeof processingLayer==='function'?processingLayer():activeLayer());
    if(a&&ps.includes(a))ds.value=String(a.id);
    else if(ps.some(l=>String(l.id)===cur)) ds.value=cur;
    dsFields(); }
  const xl=document.getElementById('xlLayer');
  if(xl){const cur=xl.value,vs=S.layers.filter(l=>l.gtype==='line'||l.gtype==='polygon');
    xl.innerHTML=vs.length?vs.map(l=>`<option value="${l.id}">${esc(l.name)} (${l.gtype==='line'?'linhas':'polígonos'})</option>`).join(''):'<option value="">— sem camada vetorial —</option>';
    const a=(typeof processingLayer==='function'?processingLayer():activeLayer());
    if(a&&vs.includes(a))xl.value=String(a.id);else if(vs.some(l=>String(l.id)===cur))xl.value=cur;}
}
function dsFields(){
  const ds=document.getElementById('dsLayer'), fs=document.getElementById('dsField');
  if(!fs) return;
  const current=fs.value,state=dsScopeSync();
  const L=state?.L||S.layers.find(l=>String(l.id)===ds.value);
  fs.innerHTML='<option value="">(tudo em um — limite)</option>'+
    ((L&&L.fields)||[]).map(f=>`<option value="${esc(f.name)}">${esc(f.name)}</option>`).join('');
  if((L?.fields||[]).some(f=>f.name===current))fs.value=current;
}
function bindVecOpsPanel(){
  const b1=document.getElementById('btnMosaic'); if(b1) b1.onclick=runMosaic;
  const b2=document.getElementById('btnPz');     if(b2) b2.onclick=runPolygonize;
  const pz=document.getElementById('pzLayer');   if(pz) pz.onchange=pzScopeSync;
  const b3=document.getElementById('btnDs');     if(b3) b3.onclick=runDissolve;
  const b4=document.getElementById('btnPgRaster');if(b4)b4.onclick=runPolygonizeRaster;
  const bt=document.getElementById('btnPgTabela');if(bt)bt.onclick=()=>pgResultadoAbrir(false);
  const bf=document.getElementById('btnPgFiltro');if(bf)bf.onclick=()=>pgResultadoAbrir(true);
  const b5=document.getElementById('btnXl');     if(b5)b5.onclick=runExtractBoundary;
  const ds=document.getElementById('dsLayer');   if(ds) ds.onchange=dsFields;
}

/* ---------- painel Geoproc ---------- */
function refreshTinPanel(){
  const sel=document.getElementById('tinLayer'); if(!sel) return;
  const cands=S.layers;                                  // linhas, pontos E polígonos
  const cur=sel.value;
  const ativa=(typeof processingLayer==='function')?processingLayer():
    ((typeof activeLayer==='function')?activeLayer():null);
  const rot={line:'linhas',point:'pontos',polygon:'polígonos'};
  sel.innerHTML=cands.length
    ? cands.map(l=>`<option value="${l.id}">${esc(l.name)} (${rot[l.gtype]||l.gtype}, ${l.features.length}${l.features.some(f=>gtZg(f))?' · 3D':''})</option>`).join('')
    : '<option value="">— nenhuma camada —</option>';
  if(ativa&&cands.includes(ativa)) sel.value=String(ativa.id);
  else if(cands.some(l=>String(l.id)===cur)) sel.value=cur;
  const sm=document.getElementById('tinInterMdt');
  if(sm){
    const rs=(S.rasters||[]).filter(r=>r&&r.d&&r.d.z), cur2=sm.value;
    sm.innerHTML='<option value="">— não vincular a MDT —</option>'+
      rs.map(r=>`<option value="${r.id}">${esc(r.name)}</option>`).join('');
    if(rs.some(r=>String(r.id)===cur2))sm.value=cur2;
    else sm.value='';
  }
  tinFields();
}
function tinFields(){
  const sel=document.getElementById('tinLayer'), fs=document.getElementById('tinField');
  const L=S.layers.find(l=>String(l.id)===sel.value);
  if(!L){ fs.innerHTML='<option value="">—</option>'; return; }
  const nums=(L.fields||[]).filter(f=>f.type==='N'||f.type==='F');
  const list=nums.length?nums:(L.fields||[]);
  fs.innerHTML=list.map(f=>`<option value="${esc(f.name)}">${esc(f.name)}</option>`).join('')
    || '<option value="">— sem campos —</option>';
  const pref=list.find(f=>/^(z|cota|elev|elevacao|elevation|altitude|alt|contour|nivel|n[ií]vel)$/i.test(f.name));
  if(pref) fs.value=pref.name;
  // auto-preferência da fonte: camada 3D => Z da geometria; senão => campo
  const zs=document.getElementById('tinZSrc');
  if(zs){
    const tem3d=!!(L.features&&L.features.some(f=>gtZg(f)));
    zs.value=tem3d?'geom':'field';
    zs.options[0].disabled=!tem3d;
  }
  /* A classe LAS ground representa o TERRENO. A saída adequada é um MDT
     raster contínuo; uma TIN exata preservaria as lacunas deixadas sob
     construções e outros objetos sem retorno ground. */
  if(L._lidarFiltroClasse==='ground'){
    const tf=document.getElementById('tinFormato'),cw=document.getElementById('tinCSwrap');
    if(typeof window.tinDefineModo==='function')window.tinDefineModo('raster');
    else {if(tf)tf.value='raster';if(cw)cw.style.display='';}
  }
}
/* Coleta de vértices para o TIN, nas duas fontes:
   - 'field': cota única por feição (curvas de nível clássicas com campo COTA)
   - 'geom' : Z POR VÉRTICE (PolyLineZ/DXF 3D/pontos 3D) — vértices sem Z são pulados */
/* Cota da superfície final de uma bacia+rampa. A descrição é serializável e
   acompanha a camada no projeto; assim a TIN pode amostrar o interior das
   superfícies, não apenas ligar seus contornos com triângulos gigantes. */
function tinSurfaceZ(D,x,y){
  if(!D || D.kind!=='bacia-rampa-v1') return null;
  const dentro=(D.limites||[]).some(r=>r&&r.length>=3&&(baciaDentro(x,y,r)||baciaDistRing(x,y,r)<1e-7));
  if(!dentro) return null;
  if(D.rampa?.sections){
    const base=baciaCotaEng(x,y,D.ctr,D.p,D.fundoR,D.arestaR,D.daylightRSemRampa,D.zFundo,D.zAresta,Infinity);
    const route=boxAlignment.zAt(D.rampa,x,y);
    return base==null?route:route==null?base:Math.min(base,route);
  }
  let z=baciaCotaEng(x,y,D.ctr,D.p,D.fundoR,D.arestaR,D.daylightR,
    D.zFundo,D.zAresta,Infinity);
  const R=D.rampa;
  if(R){
    if(R.pista&&baciaDentro(x,y,R.pista)){
      let s=Math.max(0,(x-R.pFundo[0])*R.dirO[0]+(y-R.pFundo[1])*R.dirO[1]);
      let zr;
      if(R.ir&&R.perp&&R.hw){
        const v=(x-R.pFundo[0])*R.perp[0]+(y-R.pFundo[1])*R.perp[1];
        const t=Math.max(0,Math.min(1,(v+R.hw)/(2*R.hw)));
        const sEnd=R.sRight+(R.sLeft-R.sRight)*t;
        s=Math.min(s,sEnd);zr=D.zFundo+s*R.ir;
      }else{
        s=Math.min(R.rampaLen,s);zr=D.zFundo+(s/R.rampaLen)*R.P;
      }
      z=(z==null)?zr:Math.min(z,zr);
    }
    /* Rampa linear nova: as laterais são planos de talude que primeiro são
       EXTRAPOLADOS e depois recortados pelo corredor de interseção. Sem esta
       amostragem, o TIN só conhecia as bordas da pista e projetava triângulos
       pelo vazio até o limite externo. */
    if(R.corredor&&R.perp&&R.hw&&R.ir&&R.tanC&&
       baciaDentro(x,y,R.corredor)){
      const s=(x-R.pFundo[0])*R.dirO[0]+(y-R.pFundo[1])*R.dirO[1];
      const v=(x-R.pFundo[0])*R.perp[0]+(y-R.pFundo[1])*R.perp[1];
      const t=Math.max(0,Math.min(1,(v+R.hw)/(2*R.hw)));
      const sEnd=R.sRight+(R.sLeft-R.sRight)*t;
      if(s>=-1e-6&&s<=sEnd+1e-6){
        let zr=D.zFundo+Math.max(0,s)*R.ir;
        const lateral=Math.max(0,Math.abs(v)-R.hw);
        zr+=lateral*R.tanC;
        z=(z==null)?zr:Math.min(z,zr);
      }
    }
    (R.lados||[]).forEach(Sd=>{
      if(!Sd.ring||!baciaDentro(x,y,Sd.ring)||!Sd.bp||Sd.bp.length<2) return;
      const s=Math.max(0,Math.min(R.rampaLen,
        (x-R.pFundo[0])*R.dirO[0]+(y-R.pFundo[1])*R.dirO[1]));
      const u=(s/R.rampaLen)*(Sd.bp.length-1), i=Math.min(Sd.bp.length-2,Math.floor(u)), t=u-i;
      const lerp=(a,b)=>a+(b-a)*t;
      const bp=[lerp(Sd.bp[i][0],Sd.bp[i+1][0]),lerp(Sd.bp[i][1],Sd.bp[i+1][1])];
      const bt=[lerp(Sd.bt[i][0],Sd.bt[i+1][0]),lerp(Sd.bt[i][1],Sd.bt[i+1][1])];
      const zp=lerp(Sd.zp[i],Sd.zp[i+1]),zt=lerp(Sd.zt[i],Sd.zt[i+1]);
      const vx=bt[0]-bp[0],vy=bt[1]-bp[1],den=vx*vx+vy*vy;
      let q=den?((x-bp[0])*vx+(y-bp[1])*vy)/den:0; q=Math.max(0,Math.min(1,q));
      const zr=zp+(zt-zp)*q;
      z=(z==null)?zr:Math.min(z,zr);
    });
  }
  return isFinite(z)?z:null;
}
function tinCollect(L, src, fld, sampleCS){
  const xs=[],ys=[],zs=[]; let semZ=0,nOrig=0,nSeg=0;
  /* Densificação ADAPTATIVA das breaklines.
     O antigo passo fixo de 0,30 m criava mais de 430 mil vértices numa cava
     com 130 km de linhas e tornava a Delaunay desnecessariamente lenta. Os
     vértices originais (quinas, mudanças de direção e cotas) continuam todos
     preservados; somente os pontos intermediários de segmentos retos são
     limitados a um orçamento seguro. Cavas finais usam ~60 mil amostras de
     linha, suficiente para manter a breakline métrica e reduzir fortemente o
     tempo e o pico de memória. */
  let comprimentoTotal=0;
  if(L.gtype!=='point'){
    (L.features||[]).forEach(f=>{
      if(!f||!f.geom)return;
      const rings=(f.multi&&Array.isArray(f.geom[0])&&Array.isArray(f.geom[0][0]))?f.geom:[f.geom];
      rings.forEach(r=>{if(!Array.isArray(r))return;
        for(let i=0;i<r.length-1;i++){
          const A=reproj(L.crs,S.workCRS,r[i][0],r[i][1]),B=reproj(L.crs,S.workCRS,r[i+1][0],r[i+1][1]);
          comprimentoTotal+=Math.hypot(B[0]-A[0],B[1]-A[1]);
        }
      });
    });
  }
  const alvoIntermediarios=(typeof tinCavaFinalImportada==='function'&&tinCavaFinalImportada(L))?60000:120000;
  let passoLinha=Math.max(.30,comprimentoTotal/Math.max(1,alvoIntermediarios));
  if(passoLinha>.30)passoLinha=Math.ceil(passoLinha*10)/10;
  passoLinha=Math.min(5,passoLinha);
  const addSeg=(a,b,za,zb,ultimo)=>{
    const A=reproj(L.crs,S.workCRS,a[0],a[1]),B=reproj(L.crs,S.workCRS,b[0],b[1]),
      n=Math.max(1,Math.ceil(Math.hypot(B[0]-A[0],B[1]-A[1])/passoLinha));
    nSeg++;
    for(let k=0;k<(ultimo?n+1:n);k++){
      const t=k/n;xs.push(A[0]+(B[0]-A[0])*t);ys.push(A[1]+(B[1]-A[1])*t);zs.push(za+(zb-za)*t);
    }
  };
  const zgOf=gtZg;
  L.features.forEach(f=>{
    if(!f.geom) return;
    const rings=(L.gtype==='point')?[f.geom]:((f.multi&&Array.isArray(f.geom[0][0]))?f.geom:[f.geom]);
    rings.forEach(r=>{ nOrig+=r.length; });
    if(src==='geom'){
      const zg=zgOf(f);
      if(!zg){ semZ+=rings.reduce((s,r)=>s+r.length,0); return; }
      rings.forEach((ring,ri)=>{
        const zr=zg[ri];
        if(L.gtype!=='point'&&ring.length>1){
          for(let vi=0;vi<ring.length-1;vi++){
            const za=zr?(Array.isArray(zr)?zr[vi]:zr):NaN,zb=zr?(Array.isArray(zr)?zr[vi+1]:zr):NaN;
            if(!Number.isFinite(za)||!Number.isFinite(zb)){semZ++;continue;}
            addSeg(ring[vi],ring[vi+1],za,zb,vi===ring.length-2);
          }
        }else ring.forEach((pt,vi)=>{
          const zv=zr?(Array.isArray(zr)?zr[vi]:zr):NaN;
          if(!Number.isFinite(zv)){semZ++;return;}
          const c=reproj(L.crs,S.workCRS,pt[0],pt[1]);xs.push(c[0]);ys.push(c[1]);zs.push(zv);
        });
      });
    } else {
      const zv=parseFloat(String(f.props[fld]).replace(',','.'));
      if(!isFinite(zv)){ semZ++; return; }
      rings.forEach(ring=>{
        if(L.gtype!=='point'&&ring.length>1){
          for(let vi=0;vi<ring.length-1;vi++)addSeg(ring[vi],ring[vi+1],zv,zv,vi===ring.length-2);
        }else ring.forEach(pt=>{const c=reproj(L.crs,S.workCRS,pt[0],pt[1]);xs.push(c[0]);ys.push(c[1]);zs.push(zv);});
      });
    }
  });
  /* Guarda a contagem antes das amostras internas de superfícies especiais,
     para o relatório informar exatamente o efeito da densificação das linhas. */
  const nDensificado=xs.length;
  /* Para uma superfície de projeto, acrescenta pontos internos regulares.
     O fundo recebe todos com a mesma cota; a rampa recebe seções transversais
     planas. A Delaunay passa a ser local e deixa de atravessar toda a caixa. */
  if(src==='geom' && L.tinSurface && L.tinSurface.kind==='bacia-rampa-v1'){
    const D=L.tinSurface, pts=(D.limites||[]).flat();
    if(pts.length){
      let xmin=Math.min(...pts.map(p=>p[0])),xmax=Math.max(...pts.map(p=>p[0])),
          ymin=Math.min(...pts.map(p=>p[1])),ymax=Math.max(...pts.map(p=>p[1]));
      /* A rampa precisa de várias amostras na transversal para que pista e
         taludes não sejam reduzidos a dois ou três triângulos oblíquos. */
      let passo=Math.max(0.15,Math.min(sampleCS||D.cs||1,D.cs||Infinity,
        D.rampa&&D.rampa.largura?D.rampa.largura/8:Infinity));
      const est=((xmax-xmin)/passo+1)*((ymax-ymin)/passo+1);
      if(est>80000) passo*=Math.sqrt(est/80000);
      for(let y=ymin;y<=ymax+passo*.1;y+=passo){
        for(let x=xmin;x<=xmax+passo*.1;x+=passo){
          const z=tinSurfaceZ(D,x,y);
          if(z!=null){ xs.push(x);ys.push(y);zs.push(z); }
        }
      }
    }
  }
  return {xs,ys,zs,semZ,nOrig,nSeg,nDensificado,comprimentoTotal,
    densifyStep:(L.gtype==='point'?0:passoLinha),densifyAdaptive:passoLinha>.300001};
}
/* Condiciona a triangulacao pelo limite externo escolhido.
   Recortar uma Delaunay pronta nao basta quando o limite ultrapassa o fecho
   convexo das breaklines: nessa faixa simplesmente nao existem triangulos e
   o resultado fica vazado. Aqui o anel entra como breakline adicional antes
   da triangulacao. O Z de cada no e herdado da amostra 3D mais proxima da
   rede de origem, que e a extrapolacao conservadora esperada para a ultima
   bancada ate o limite externo. */
function tinAcrescentaLimite(xs,ys,zs,aneis,passo){
  if(!aneis||!aneis.length||xs.length<1)return {adicionados:0,aneis:0};
  const nBase=xs.length;
  let xmin=Infinity,ymin=Infinity,xmax=-Infinity,ymax=-Infinity;
  for(let i=0;i<nBase;i++){
    if(xs[i]<xmin)xmin=xs[i];if(xs[i]>xmax)xmax=xs[i];
    if(ys[i]<ymin)ymin=ys[i];if(ys[i]>ymax)ymax=ys[i];
  }
  const diag=Math.max(1,Math.hypot(xmax-xmin,ymax-ymin));
  const cel=Math.max(.5,passo||1,diag/Math.max(32,Math.sqrt(nBase)));
  const bins=new Map(),key=(ix,iy)=>ix+'|'+iy;
  for(let i=0;i<nBase;i++){
    const k=key(Math.floor(xs[i]/cel),Math.floor(ys[i]/cel));
    let a=bins.get(k);if(!a)bins.set(k,a=[]);a.push(i);
  }
  const zVizinho=(x,y)=>{
    const bx=Math.floor(x/cel),by=Math.floor(y/cel);
    let melhor=-1,d2m=Infinity;
    /* Expande ate encontrar candidatos e percorre mais um anel para nao
       escolher por acaso o primeiro balde tocado. */
    let achou=-1;
    for(let r=0;r<=64;r++){
      for(let dx=-r;dx<=r;dx++)for(let dy=-r;dy<=r;dy++){
        if(r&&Math.abs(dx)!==r&&Math.abs(dy)!==r)continue;
        const a=bins.get(key(bx+dx,by+dy));if(!a)continue;
        if(achou<0)achou=r;
        for(const i of a){const ux=xs[i]-x,uy=ys[i]-y,d2=ux*ux+uy*uy;
          if(d2<d2m){d2m=d2;melhor=i;}}
      }
      if(achou>=0&&r>=achou+1)break;
    }
    return melhor>=0?zs[melhor]:NaN;
  };
  let adicionados=0,nAneis=0;
  for(const r0 of aneis){
    if(!r0||r0.length<3)continue;
    const r=r0.slice(),a=r[0],b=r[r.length-1];
    if(Math.hypot(a[0]-b[0],a[1]-b[1])>1e-8)r.push(a);
    nAneis++;
    for(let i=0;i<r.length-1;i++){
      const p=r[i],q=r[i+1],len=Math.hypot(q[0]-p[0],q[1]-p[1]);
      const n=Math.max(1,Math.ceil(len/Math.max(.25,passo||1)));
      for(let j=0;j<n;j++){
        const t=j/n,x=p[0]+(q[0]-p[0])*t,y=p[1]+(q[1]-p[1])*t,z=zVizinho(x,y);
        if(Number.isFinite(z)){xs.push(x);ys.push(y);zs.push(z);adicionados++;}
      }
    }
  }
  return {adicionados,aneis:nAneis};
}
function tinDesligaAnteriores(L){
  if(!L)return;
  const pref=String(L.name||'')+' — MDT';
  (S.rasters||[]).forEach(r=>{
    if(String(r._tinSourceId||'')!==String(L.id)&&!String(r.name||'').startsWith(pref))return;
    r.visible=false;
    if(r.overlay&&typeof map!=='undefined'&&map.hasLayer&&map.hasLayer(r.overlay))map.removeLayer(r.overlay);
  });
}
/* Gera o MDT TIN de uma camada com Z na geometria (zg). Reutilizável:
   o corte por limite chama isto para já entregar cava_c + seu MDT.          */
async function buildTINFromLayer(L, cs, maxEdge, opts){
  opts=opts||{};
  if(L&&L.cavaDesign&&L.cavaDesign.rings&&L.cavaDesign.rings.length>1){
    const g=await tinCavaToGrid(L,cs);
    if(!g)return {err:'A cava não possui breaklines suficientes'};
    const r={id:rid++, name:(opts.name||L.name+' — MDT condicionado ('+cs+' m)'),
      d:{nc:g.nc,nr:g.nr,cs:g.cs,xll:g.xll,yll:g.yll,z:g.z},
      style:{mode:'hipso_hs',opacity:0.8},visible:true,overlay:null,groupId:opts.groupId??null,
      _tinSourceId:L.id,_tinMethod:'cava-breaklines',
      _v3:{papel:'projeto',cor:(L.sym&&L.sym.color)||L.color||'#9b5a2c',limId:L.id}};
    tinDesligaAnteriores(L);
    S.rasters.push(r);placeProductAbove(r,L);renderRaster(r);projectAutoSaveRaster(r);
    let zmn=Infinity,zmx=-Infinity,nCells=0;
    for(const v of g.z)if(!isNaN(v)){nCells++;if(v<zmn)zmn=v;if(v>zmx)zmx=v;}
    return {raster:r,nc:g.nc,nr:g.nr,nCells,zmn,zmx,nVert:0,nCort:g.nc*g.nr-nCells,conditioned:true};
  }
  const col=tinCollect(L, 'geom', null, cs);
  const xs=col.xs, ys=col.ys, zs=col.zs;
  if(xs.length<3) return {err:'Menos de 3 vértices com Z'};
  const seen=new Set(); const X=[],Y=[],Zv=[];
  for(let i=0;i<xs.length;i++){ const k=xs[i].toFixed(3)+'|'+ys[i].toFixed(3);
    if(seen.has(k)) continue; seen.add(k); X.push(xs[i]); Y.push(ys[i]); Zv.push(zs[i]); }
  if(X.length<3) return {err:'Menos de 3 vértices distintos'};
  let minX=X[0],maxX=X[0],minY=Y[0],maxY=Y[0];
  for(let i=1;i<X.length;i++){ if(X[i]<minX)minX=X[i]; if(X[i]>maxX)maxX=X[i];
    if(Y[i]<minY)minY=Y[i]; if(Y[i]>maxY)maxY=Y[i]; }
  const ncEst=Math.ceil((maxX-minX)/cs)+1, nrEst=Math.ceil((maxY-minY)/cs)+1;
  if(ncEst*nrEst > RASTER_MAX_CELLS*4){
    const sug=Math.ceil(Math.sqrt((maxX-minX)*(maxY-minY)/(RASTER_MAX_CELLS*4))*10)/10;
    return {err:`Grade ${ncEst}×${nrEst} grande — use célula ≥ ${sug} m`};
  }
  const coords=new Float64Array(2*X.length);
  for(let i=0;i<X.length;i++){ coords[2*i]=X[i]; coords[2*i+1]=Y[i]; }
  let D; try{ D=delaunay(coords); }catch(e){ return {err:'Triangulação: '+e.message}; }
  const edgeGuard=tinArestaSegura(X,Y,D.triangles,maxEdge||0);
  const g=await tinToGrid(X,Y,Zv,D.triangles,cs,edgeGuard.value);
  // Recorte pelo contorno: sem isto a triangulação preenche o fecho convexo e
  // sobram triângulos atravessando as concavidades do limite.
  let nCort=0;
  const clipRings=(opts.clipRings&&opts.clipRings.length)
    ?opts.clipRings:(typeof tinRecorteAutomatico==='function'?tinRecorteAutomatico(L):null);
  if(clipRings && clipRings.length && typeof tinAplicaRecorte==='function')
    nCort=await tinAplicaRecorte(g, clipRings);
  const malhaTIN=await tinMalhaExata(X,Y,Zv,D.triangles,edgeGuard.value,clipRings);
  const r={id:rid++, name:(opts.name||L.name+' — MDT TIN ('+cs+' m)'),
    d:{nc:g.nc,nr:g.nr,cs:g.cs,xll:g.xll,yll:g.yll,z:g.z},
    style:{mode:'hipso_hs', opacity:0.8}, visible:true, overlay:null, groupId:opts.groupId??null,
    _tinSourceId:L.id,_tinMethod:'delaunay'};
  /* cálculos (volume, cava, perfis) amostram os triângulos exatos daqui em diante */
  tinAnexaExato(r.d,X,Y,Zv,D.triangles,edgeGuard.value,clipRings);
  if(malhaTIN)r._tinMesh=malhaTIN;
  if(clipRings&&clipRings.length)r._exactClipRings=clipRings;
  /* Toda TIN recortada precisa levar o mesmo limite para a cena 3D.
     Antes somente bacia+rampa recebia esta associação: a grade era recortada
     no 2D, mas a malha 3D terminava em centros de célula e ficava afastada da
     linha vetorial. */
  const lim3d=opts.clipLayerId||
    ((clipRings&&clipRings.length)?L.id:'');
  if(lim3d)
    r._v3={papel:'projeto',cor:(L.sym&&L.sym.color)||L.color||'#4f8b3a',limId:lim3d};
  tinDesligaAnteriores(L);S.rasters.push(r);placeProductAbove(r,L); renderRaster(r);
  projectAutoSaveRaster(r);
  let nCells=0,zmn=Infinity,zmx=-Infinity;
  for(const v of g.z) if(!isNaN(v)){ nCells++; if(v<zmn)zmn=v; if(v>zmx)zmx=v; }
  return {raster:r, nc:g.nc, nr:g.nr, nCells, zmn, zmx, nVert:X.length, nCort,
    densifyStep:col.densifyStep,nOrig:col.nOrig,nDensificado:col.nDensificado,
    edgeFilterDisabled:edgeGuard.disabled,edgeFilterRequested:maxEdge||0};
}
/* Conserva somente contornos externos. Curvas de bancos aninhadas são
   breaklines de cota; tratá-las como furos por paridade cria faixas vazias. */
function tinAneisExternos(aneis){
  if(!aneis||aneis.length<2)return aneis||[];
  const area=r=>{let s=0;for(let i=0,j=r.length-1;i<r.length;j=i++)s+=r[j][0]*r[i][1]-r[i][0]*r[j][1];return Math.abs(s/2);};
  const ord=aneis.map((r,i)=>({r,i,a:area(r)})).filter(x=>x.a>1).sort((a,b)=>b.a-a.a),keep=[];
  for(const q of ord){
    let cx=0,cy=0,n=Math.max(1,q.r.length-1);
    for(let i=0;i<n;i++){cx+=q.r[i][0];cy+=q.r[i][1];}cx/=n;cy/=n;
    let p=[cx,cy];
    if(!pointInRing(p[0],p[1],q.r)){
      const a=q.r[0],b=q.r[1]||a;p=[a[0]+(b[0]-a[0])*.001,a[1]+(b[1]-a[1])*.001];
    }
    if(keep.some(k=>pointInRing(p[0],p[1],k.r)))continue;
    keep.push(q);
  }
  return keep.sort((a,b)=>a.i-b.i).map(x=>x.r);
}
/* Recorte do MDT pelo contorno.
   A triangulação de Delaunay preenche o FECHO CONVEXO do conjunto de pontos.
   Onde o contorno real é côncavo (uma pilha em L, uma cava recortada), sobram
   triângulos atravessando o vazio — e o filtro de aresta longa não os pega,
   porque suas arestas podem ser curtas. A solução determinística é recortar a
   grade por um contorno: polígono, ou linha fechada/costurada em anel.      */
function tinRecorte(L,estrito){
  if(!L) return null;
  const partes=[];
  L.features.forEach(f=>{ if(!f.geom) return;
    const rs=(f.multi&&Array.isArray(f.geom[0][0]))?f.geom:[f.geom];
    rs.forEach(r=>{ if(r.length>=3) partes.push(r.map(pt=>reproj(L.crs,S.workCRS,pt[0],pt[1]))); });
  });
  if(!partes.length) return null;
  if(L.gtype==='polygon') return partes;
  // LINHA: costura fragmentos e fecha cada cadeia
  let ch=partes;
  if(typeof sewChains==='function'){
    // para assim que todos os anéis fecham — o limite pode ter vários
    // polígonos, e forçar cadeia única colaria polígonos vizinhos
    for(const tol of [1,3,8,20,40]){
      const cs=sewChains(partes,tol);
      const abertas=cs.filter(c=>c.length>=4 &&
        Math.hypot(c[0][0]-c[c.length-1][0],c[0][1]-c[c.length-1][1])>Math.max(tol,3)).length;
      ch=cs;
      if(abertas===0) break;
    }
  }
  const aneis=ch.filter(c=>{
    if(c.length<3)return false;
    if(!estrito||L.gtype==='polygon')return true;
    const a=c[0],b=c[c.length-1];
    /* Um limite de recorte não pode ser inventado com uma diagonal entre
       pontas distantes. Aceita somente linha realmente fechada (ou uma
       costura residual de até 3 m entre fragmentos). */
    return Math.hypot(a[0]-b[0],a[1]-b[1])<=3;
  }).map(c=>{
    const a=c[0], b=c[c.length-1];
    return Math.hypot(a[0]-b[0],a[1]-b[1])>1e-6 ? c.concat([a.slice()]) : c;
  });
  const area=r=>{ let s=0; for(let i=0,j=r.length-1;i<r.length;j=i++) s+=r[j][0]*r[i][1]-r[i][0]*r[j][1];
    return Math.abs(s/2); };
  const as=aneis.map(area), mx=Math.max(...as,0);
  // piso ABSOLUTO de 1 m²: anéis pequenos são legítimos (limites com várias
  // ilhas, linhas de interseção fragmentadas); só descarta degenerados
  const validos=aneis.filter((r,i)=>as[i]>=1);
  return L.gtype==='line'?tinAneisExternos(validos):validos;
}
/* Camadas de obra podem conter várias superfícies sobrepostas (fundo,
   taludes, pista), mas trazem uma feição específica que representa o único
   limite externo. Usá-la evita que os anéis internos virem falsos furos no
   recorte da TIN. */
function tinRecorteEstrutural(L,soFechados=false){
  if(!L || !L.features) return null;
  const reLim=/^(?:Limite(?:\s+externo)?|Contorno(?:\s+(?:externo|fundido))?|Boundary|Interseção única(?:\s*—.*)?)$/i;
  const sf=L.sym&&L.sym.mode==='cat'?L.sym.field:'';
  const valoresLimite=new Set();
  if(sf)for(const c of (L.sym.cats||[])){
    /* Aceita tanto o valor efetivo quanto um rotulo visual legado. Em alguns
       projetos a arvore mostra "Limite", mas o atributo ainda e 3/6. */
    if(reLim.test(String(c.label!=null?c.label:c.value).trim())||reLim.test(String(c.value).trim()))
      valoresLimite.add(String(c.value));
  }
  const limites=L.features.filter(f=>{
    const p=f.props||{}, campos=['TIPO','CLASSE','CLASS','TYPE','NOME','NAME','CATEGORIA'];
    /* Arquivos finais importados normalmente trazem a borda como classe
       "Limite" (na mesma camada de Crista, Pe e Rampa), enquanto as obras
       geradas no CCMGIS usam TIPO="Limite externo"/"Contorno fundido". */
    return (sf&&valoresLimite.has(String(p[sf]))) ||
      campos.some(k=>reLim.test(String(p[k]||'').trim())) ||
      Object.values(p).some(v=>reLim.test(String(v==null?'':v).trim()));
  });
  if(!limites.length) return null;
  if(soFechados)return tinAneisFechadosDeLinhas({...L,features:limites});
  const aneis=[];
  limites.forEach(f=>{
    const rs=(f.multi&&Array.isArray(f.geom&&f.geom[0]&&f.geom[0][0]))?f.geom:[f.geom];
    rs.forEach(r=>{
      if(!r||r.length<3) return;
      const q=r.map(pt=>reproj(L.crs,S.workCRS,pt[0],pt[1]));
      const a=q[0],b=q[q.length-1];
      if(Math.hypot(a[0]-b[0],a[1]-b[1])>1e-8) q.push(a.slice());
      aneis.push(q);
    });
  });
  return aneis.length?aneis:null;
}
/* Limite automático seguro. Prioriza a descrição analítica da obra e as
   feições técnicas; para uma linha comum usa somente o(s) anel(is) externo(s)
   realmente fechados. Isso evita o fecho convexo da Delaunay sem transformar
   cristas/pés internos em falsos furos. */
function tinRecorteAutomatico(L){
  if(!L)return null;
  if(L.tinSurface&&Array.isArray(L.tinSurface.limites)&&L.tinSurface.limites.length)
    return L.tinSurface.limites.filter(r=>r&&r.length>=3).map(r=>{
      const q=r.map(p=>[p[0],p[1]]),a=q[0],b=q[q.length-1];
      if(Math.hypot(a[0]-b[0],a[1]-b[1])>1e-8)q.push(a.slice());return q;
    });
  if(Array.isArray(L._tinClipRings)&&L._tinClipRings.length)
    return L._tinClipRings.map(r=>r.map(p=>[p[0],p[1]]));
  const estrut=tinRecorteEstrutural(L);if(estrut&&estrut.length)return estrut;
  return tinRecorte(L,true);
}
/* aplica o recorte na grade já interpolada */
async function tinAplicaRecorte(g, aneis){
  if(!aneis || !aneis.length) return 0;
  /* SCANLINE em vez de ponto-em-polígono célula a célula.
     O método antigo custava (células × vértices dos anéis) — com um limite
     fragmentado (ex.: linha de interseção, centenas de anéis e dezenas de
     milhares de vértices) sobre um MDT fino, isso vira horas. Aqui cada LINHA
     da grade calcula uma única vez onde cruza as arestas de todos os anéis,
     ordena os cruzamentos e preenche por paridade — mesma regra meia-aberta
     do pointInRing, então o resultado é idêntico, só que ~milhares de vezes
     mais rápido. Um índice de arestas por faixa de Y evita varrer arestas
     longe da linha corrente.                                                */
  // 1) arestas de todos os anéis (horizontais não cruzam a scanline)
  const ex1=[],ey1=[],ex2=[],ey2=[];
  for(const r of aneis){
    for(let i=0,j=r.length-1;i<r.length;j=i++){
      const y1=r[j][1], y2=r[i][1];
      if(y1===y2) continue;
      ex1.push(r[j][0]); ey1.push(y1); ex2.push(r[i][0]); ey2.push(y2);
    }
  }
  const nE=ey1.length;
  if(!nE) return 0;
  // 2) índice por faixas de Y
  let mnY=Infinity,mxY=-Infinity;
  for(let k=0;k<nE;k++){ const a=Math.min(ey1[k],ey2[k]), b=Math.max(ey1[k],ey2[k]);
    if(a<mnY)mnY=a; if(b>mxY)mxY=b; }
  const nb=Math.max(1,Math.min(4096,g.nr));
  const h=Math.max(1e-9,(mxY-mnY)/nb);
  const bands=Array.from({length:nb},()=>[]);
  for(let k=0;k<nE;k++){
    let b0=Math.floor((Math.min(ey1[k],ey2[k])-mnY)/h),
        b1=Math.floor((Math.max(ey1[k],ey2[k])-mnY)/h);
    b0=Math.max(0,Math.min(nb-1,b0)); b1=Math.max(0,Math.min(nb-1,b1));
    for(let b=b0;b<=b1;b++) bands[b].push(k);
  }
  // 3) linha a linha: cruzamentos → paridade
  let cortadas=0; const xs=[];
  for(let j=0;j<g.nr;j++){
    if((j & 255)===0){                            // respira: página nunca "trava"
      await respira();
      if(typeof showLoad==='function' && g.nr>4000)
        showLoad(`Recortando MDT pelo limite — ${(100*j/g.nr).toFixed(0)}%`);
    }
    const Y=g.yll+(g.nr-1-j+0.5)*g.cs;
    xs.length=0;
    if(Y>=mnY && Y<=mxY){
      const bi=Math.max(0,Math.min(nb-1,Math.floor((Y-mnY)/h)));
      const cand=bands[bi];
      for(let c=0;c<cand.length;c++){ const k=cand[c];
        const y1=ey1[k], y2=ey2[k];
        if((y1>Y)!==(y2>Y))
          xs.push(ex1[k]+(ex2[k]-ex1[k])*(Y-y1)/(y2-y1));
      }
    }
    const base=j*g.nc;
    if(!xs.length){                               // linha inteira fora de todos os anéis
      for(let i=0;i<g.nc;i++){ const k=base+i;
        if(!isNaN(g.z[k])){ g.z[k]=NaN; cortadas++; } }
      continue;
    }
    xs.sort((a,b)=>a-b);
    let p=0;                                      // cruzamentos já à esquerda de X
    for(let i=0;i<g.nc;i++){
      const X=g.xll+(i+0.5)*g.cs;
      while(p<xs.length && xs[p]<X) p++;
      if((p%2)===0){ const k=base+i;              // nº PAR de cruzamentos = fora
        if(!isNaN(g.z[k])){ g.z[k]=NaN; cortadas++; } }
    }
  }
  return cortadas;
}
/* Uma camada de obra pode reunir linhas de fundo, cristas e eixo da rampa.
   O contorno externo é a máscara; as demais linhas continuam fornecendo Z. */
function tinAneisFechadosDeLinhas(L) {
  const fechados=[], fragmentos=[];
  const fechado=r=>r.length>=4 && Math.hypot(r[0][0]-r.at(-1)[0],r[0][1]-r.at(-1)[1])<=1e-5;
  for(const f of L.features||[]){
    if(!f.geom?.length)continue;
    const partes=f.multi&&Array.isArray(f.geom[0]?.[0])?f.geom:[f.geom];
    for(const parte of partes){
      if(parte.length<2)continue;
      const r=parte.map(p=>reproj(L.crs,S.workCRS,p[0],p[1]));
      (fechado(r)?fechados:fragmentos).push(r);
    }
  }
  if(fragmentos.length)fechados.push(...sewChains(fragmentos,1e-5).filter(fechado));
  return fechados.filter(r=>Math.abs(measureRingSignedArea(r))>1e-12).map(r=>{
    r[r.length-1]=r[0].slice();
    return r;
  });
}

function tinLimiteDaGeracao(L,modo){
  if(!L||modo==='open')return null;
  if(L.gtype==='polygon'&&modo==='layer'){
    const partes=layerToMP(L);
    return (partes.length>1?polygonClipping.union(partes):partes).flat();
  }
  if(L.gtype!=='line')return null;
  const obra=L.tinSurface?.kind==='bacia-rampa-v1'||L.tinSurface?.limites?.length||L._tinClipRings?.length;
  if(modo==='auto'&&!obra)return null;
  const externo=tinRecorteEstrutural(L,true);
  if(externo?.length)return externo;
  const gravado=L.tinSurface?.limites?.length?L.tinSurface.limites:
    L._tinClipRings?.length?L._tinClipRings:L.tinSurface?.daylightR?.length?[L.tinSurface.daylightR]:[];
  if(gravado.length){
    return gravado.filter(r=>Array.isArray(r)&&r.length>=3).map(r=>{
      const q=r.map(p=>reproj(L.crs,S.workCRS,p[0],p[1]));
      if(q[0][0]!==q.at(-1)[0]||q[0][1]!==q.at(-1)[1])q.push(q[0].slice());
      return q;
    }).filter(r=>Math.abs(measureRingSignedArea(r))>1e-12);
  }
  return modo==='layer'&&!obra?tinAneisFechadosDeLinhas(L):null;
}

function refreshTinClip(){
  const sel=document.getElementById('tinClip'); if(!sel) return;
  const v=sel.value;
  const cands=S.layers.filter(l=>l.gtype==='polygon'||l.gtype==='line');
  sel.innerHTML='<option value="">— escolha o limite —</option>'+ 
    cands.map(l=>`<option value="${l.id}">${l.gtype==='line'?'〰 ':'▢ '}${esc(l.name)}</option>`).join('');
  if(v && [...sel.options].some(o=>o.value===v)) sel.value=v;
  tinAtualizaModoLimite();
}
function tinAtualizaModoLimite(){
  const modo=(document.getElementById('tinLimitMode')||{}).value||'auto';
  const wrap=document.getElementById('tinClipWrap'); if(wrap)wrap.style.display=modo==='layer'?'':'none';
  const st=document.getElementById('tinClipStatus'); if(!st)return;
  const srcSel=document.getElementById('tinLayer');
  const L=S.layers.find(l=>srcSel&&String(l.id)===String(srcSel.value));
  const alvo=modo==='layer'?S.layers.find(l=>String(l.id)===document.getElementById('tinClip').value):L;
  let aneis;
  try{aneis=tinLimiteDaGeracao(alvo,modo);}catch(_){aneis=null;}
  if(aneis?.length){
    st.innerHTML='<b>Limite aplicado</b> · '+esc(alvo.name)+' · '+aneis.length+' contorno(s).';
  }else if(modo==='layer'||(modo==='auto'&&L?.tinSurface?.kind==='bacia-rampa-v1')){
    st.textContent=alvo?'O limite precisa formar um contorno fechado. Escolha uma camada de limite válida.':'Escolha uma camada de limite.';
  }else{
    st.textContent='Sem recorte. A superfície usará o domínio das linhas e pontos de entrada.';
  }
}

/* Cavas importadas de softwares de mina costumam chegar como uma rede 3D de
   cristas, pés e rampas já cortada no encontro com o terreno. A borda desse
   encontro é formada por vários trechos abertos em cotas diferentes; exigir
   que ela seja um único anel 2D impede a triangulação. Para esse caso, o MDT
   é o próprio limite físico: conserva somente a superfície de projeto que
   fica abaixo (ou coincide com) o terreno natural. */
function tinCavaFinalImportada(L){
  if(!L || L.gtype!=='line') return false;
  const norm=s=>String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const nome=norm(L.name);
  /* Aceita também o nome histórico "cava_fnal..." (sem o i), presente em
     projetos reais. A identificação não pode depender somente de TIPO:
     arquivos SHP/SURPAC frequentemente chegam classificados por CAMADA. */
  const nomeCavaFinal=/\bcava\b/.test(nome)&&(/\bfinal\b/.test(nome)||/\bfnal\b/.test(nome));
  const fs=(L.features||[]).filter(f=>f&&f.geom);
  let comZ=0,fechadas=0; const classes=new Set();
  fs.forEach(f=>{
    const z=f.zg;
    const flat=Array.isArray(z)?z.flat(3):[];
    if(flat.some(Number.isFinite))comZ++;
    const rs=(f.multi&&Array.isArray(f.geom[0])&&Array.isArray(f.geom[0][0]))?f.geom:[f.geom];
    if(rs.some(r=>Array.isArray(r)&&r.length>2&&
      Math.hypot(r[0][0]-r[r.length-1][0],r[0][1]-r[r.length-1][1])<0.05))fechadas++;
    Object.values(f.props||{}).forEach(v=>{const q=norm(v);if(q)classes.add(q);});
  });
  const temCrista=[...classes].some(v=>/\bcrista\b/.test(v));
  const temPe=[...classes].some(v=>v==='pe'||/\bpe\b/.test(v));
  const rede3D=comZ>=Math.max(3,Math.ceil(fs.length*.5));
  /* Uma cava final exportada possui várias breaklines 3D e, em geral,
     mistura anéis internos fechados com cristas/pés abertos no encontro com
     o terreno. Os anéis fechados NÃO são o contorno externo da superfície. */
  return rede3D&&((temCrista&&temPe)||(nomeCavaFinal&&fs.length>=3&&fechadas<fs.length));
}
function tinTerrenoCavaFinal(L){
  const rs=(S.rasters||[]).filter(r=>r&&r.d&&r.d.z&&r.d.nc&&r.d.nr);
  const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const fonte=String(L&&L.id||'');
  const validos=rs.filter(r=>String(r._tinSourceId||'')!==fonte);
  return validos.find(r=>/^mdt$/i.test(String(r.name||'').trim())) ||
    validos.find(r=>/^topografia(?:\s+natural)?$/i.test(String(r.name||'').trim())) ||
    validos.find(r=>/\b(mdt|terreno natural|topografia natural)\b/.test(norm(r.name))) || null;
}
/* ================== INTERSEÇÃO REAL LINHAS × MDT ==================
   Exigência: a interseção de duas superfícies é o conjunto de pontos XYZ
   comuns às duas. Nada de média nem interpolação de anel para anel: primeiro
   acham-se os NÓS EXATOS — os pontos onde cada linha de crista/pé FURA o
   terreno, resolvidos por bisseção sobre o próprio segmento (a cota da linha
   é linear no segmento; o terreno é reamostrado a cada passo) — e a curva de
   interseção é obrigada a passar por eles, porque eles entram como VÉRTICES
   da malha antes do corte no nível zero.                                   */
function tinNosLinhaTerreno(L,g){
  const nos=[]; const cs=Math.max(0.05,g.cs||1);
  const feats=(L&&L.features)||[];
  for(let fi=0;fi<feats.length;fi++){
    const f=feats[fi]; if(!f||!f.geom||!f.zg) continue;
    const nested=!!(f.multi&&Array.isArray(f.geom[0])&&Array.isArray(f.geom[0][0]));
    const rings=nested?f.geom:[f.geom], zrs=nested?f.zg:[f.zg];
    for(let ri=0;ri<rings.length;ri++){
      const ring=rings[ri], zr=zrs&&zrs[ri];
      if(!Array.isArray(ring)||!Array.isArray(zr)) continue;
      for(let i=1;i<ring.length;i++){
        const A=reproj(L.crs,S.workCRS,ring[i-1][0],ring[i-1][1]),
              B=reproj(L.crs,S.workCRS,ring[i][0],ring[i][1]);
        const za=+zr[i-1], zb=+zr[i];
        if(!Number.isFinite(za)||!Number.isFinite(zb)) continue;
        const Ls=Math.hypot(B[0]-A[0],B[1]-A[1]); if(!(Ls>0)) continue;
        const fT=t=>{const x=A[0]+(B[0]-A[0])*t,y=A[1]+(B[1]-A[1])*t,
          zt=sampleZbil(g,x,y);return Number.isFinite(zt)?(za+(zb-za)*t-zt):NaN;};
        /* varre em passos de meia célula: um segmento comprido pode furar o
           terreno mais de uma vez */
        const nSub=Math.max(1,Math.ceil(Ls/Math.max(cs*0.5,0.1)));
        let t0=0,d0=fT(0);
        for(let k=1;k<=nSub;k++){
          const t1=k/nSub,d1=fT(t1);
          if(Number.isFinite(d0)&&Number.isFinite(d1)&&d0*d1<0){
            let lo=t0,hi=t1;
            for(let it=0;it<48;it++){const tm=(lo+hi)/2,dm=fT(tm);
              if(!Number.isFinite(dm))break;
              if((dm<0)===(d0<0))lo=tm;else hi=tm;}
            const tm=(lo+hi)/2;
            nos.push([A[0]+(B[0]-A[0])*tm,A[1]+(B[1]-A[1])*tm,za+(zb-za)*tm,fi]);
          }
          t0=t1;d0=d1;
        }
      }
    }
  }
  return nos;
}
/* Descasque do fecho convexo: remove, DE FORA PARA DENTRO, apenas o
   triângulo comprido que encosta na borda da triangulação, propagando pelos
   vizinhos. O vão legítimo interno (patamar largo) sobrevive — o limiar é a
   cauda alta (p99,9 × 1,2), não o percentil típico. */
function tinPelaBordaLonga(X,Y,tri,half){
  const nT=(tri.length/3)|0, dead=new Uint8Array(nT);
  if(!nT||!half||!half.length)return dead;
  const eMax=t=>{const a=tri[3*t],b=tri[3*t+1],c=tri[3*t+2];
    return Math.max(Math.hypot(X[a]-X[b],Y[a]-Y[b]),
      Math.hypot(X[b]-X[c],Y[b]-Y[c]),Math.hypot(X[c]-X[a],Y[c]-Y[a]));};
  const amostra=Math.min(nT,60000),passo=Math.max(1,Math.floor(nT/amostra)),em=[];
  for(let t=0;t<nT;t+=passo)em.push(eMax(t));
  em.sort((u,v)=>u-v);
  const lim=Math.max(1,(em[Math.min(em.length-1,Math.floor(em.length*0.999))]||1)*1.2);
  const fila=[];
  for(let e=0;e<half.length;e++)if(half[e]===-1)fila.push((e/3)|0);
  while(fila.length){
    const t=fila.pop(); if(dead[t])continue;
    if(eMax(t)<=lim)continue;
    dead[t]=1;
    for(let k=0;k<3;k++){const h=half[3*t+k];
      if(h>=0){const v=(h/3)|0;if(!dead[v])fila.push(v);}}
  }
  return dead;
}
async function tinIntersecaoLinhasMDT(L,g,rNome){
  /* 1) vértices das linhas (com cota própria) + nós exatos */
  const X=[],Y=[],Z=[],chave=new Map();
  const põe=(x,y,z)=>{const k=x.toFixed(7)+','+y.toFixed(7);
    if(chave.has(k))return chave.get(k);
    const i=X.length;X.push(x);Y.push(y);Z.push(z);chave.set(k,i);return i;};
  (L.features||[]).forEach(f=>{
    if(!f.geom||!f.zg)return;
    const nested=!!(f.multi&&Array.isArray(f.geom[0])&&Array.isArray(f.geom[0][0]));
    const rings=nested?f.geom:[f.geom], zrs=nested?f.zg:[f.zg];
    rings.forEach((ring,ri)=>{const zr=zrs&&zrs[ri];
      if(!Array.isArray(ring)||!Array.isArray(zr))return;
      for(let i=0;i<ring.length;i++){const z=+zr[i];
        if(!Number.isFinite(z))continue;
        const c=reproj(L.crs,S.workCRS,ring[i][0],ring[i][1]);
        põe(c[0],c[1],z);}
    });
  });
  const nos=tinNosLinhaTerreno(L,g);
  const idxNo=new Set(nos.map(no=>põe(no[0],no[1],no[2])));
  if(X.length<3)return {feats:[],nos:0,vertices:X.length,tris:0};
  await respira();
  /* 2) superfície das linhas (Delaunay) com descasque do fecho */
  const coords=new Float64Array(2*X.length);
  for(let i=0;i<X.length;i++){coords[2*i]=X[i];coords[2*i+1]=Y[i];}
  const D=delaunay(coords), tri=D.triangles, half=D.halfedges;
  const dead=tinPelaBordaLonga(X,Y,tri,half);
  /* 3) diferença projeto − terreno em cada vértice */
  const dT=new Float64Array(X.length);
  for(let i=0;i<X.length;i++){const zt=sampleZbil(g,X[i],Y[i]);
    dT[i]=Number.isFinite(zt)?Z[i]-zt:NaN;
    if((i&8191)===0)await respira();}
  /* 4) corte no nível zero, aresta a aresta, com o terreno REAMOSTRADO na
        bisseção (a diferença não é linear na aresta — interpolar seria
        inventar ponto que não pertence às duas superfícies) */
  const eps=1e-9, raizes=new Map(), segs=[];
  const raiz=(a,b)=>{
    const k=a<b?a+'|'+b:b+'|'+a;
    if(raizes.has(k))return raizes.get(k);
    const fT=t=>{const x=X[a]+(X[b]-X[a])*t,y=Y[a]+(Y[b]-Y[a])*t,
      zt=sampleZbil(g,x,y);return Number.isFinite(zt)?(Z[a]+(Z[b]-Z[a])*t-zt):NaN;};
    let lo=0,hi=1;const d0=dT[a];
    for(let it=0;it<48;it++){const tm=(lo+hi)/2,dm=fT(tm);
      if(!Number.isFinite(dm))break;
      if((dm<0)===(d0<0))lo=tm;else hi=tm;}
    const tm=(lo+hi)/2,p=[X[a]+(X[b]-X[a])*tm,Y[a]+(Y[b]-Y[a])*tm,Z[a]+(Z[b]-Z[a])*tm];
    raizes.set(k,p);return p;
  };
  const nT=(tri.length/3)|0;
  for(let t=0;t<nT;t++){
    if(dead[t])continue;
    const a=tri[3*t],b=tri[3*t+1],c=tri[3*t+2];
    const da=dT[a],db=dT[b],dc=dT[c];
    if(!Number.isFinite(da)||!Number.isFinite(db)||!Number.isFinite(dc))continue;
    const pts=[],add=p=>{if(!pts.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<=1e-9))pts.push(p);};
    [[a,da],[b,db],[c,dc]].forEach(([v,d])=>{if(Math.abs(d)<=eps)add([X[v],Y[v],Z[v]]);});
    [[a,b],[b,c],[c,a]].forEach(([u,v])=>{
      if(Math.abs(dT[u])>eps&&Math.abs(dT[v])>eps&&dT[u]*dT[v]<0)add(raiz(u,v));});
    if(pts.length===2)segs.push([pts[0],pts[1]]);
    else if(pts.length>2){let A2=pts[0],B2=pts[1],bd=0;
      for(let i=0;i<pts.length;i++)for(let j=i+1;j<pts.length;j++){
        const d=Math.hypot(pts[i][0]-pts[j][0],pts[i][1]-pts[j][1]);
        if(d>bd){bd=d;A2=pts[i];B2=pts[j];}}
      segs.push([A2,B2]);}
    if((t&16383)===0)await respira();
  }
  /* 5) costura topológica dos segmentos em polilinhas */
  const tolNo=1e-7, mapa=new Map(), nodes=[];
  const node=p=>{const k=p[0].toFixed(6)+','+p[1].toFixed(6);
    let n=mapa.get(k);
    if(!n){n={p:[p[0],p[1],p[2]],e:[]};mapa.set(k,n);nodes.push(n);}return n;};
  const edges=[];
  for(const s of segs){
    if(Math.hypot(s[0][0]-s[1][0],s[0][1]-s[1][1])<=tolNo)continue;
    const a=node(s[0]),b=node(s[1]);if(a===b)continue;
    if(edges.some(e=>(e.a===a&&e.b===b)||(e.a===b&&e.b===a)))continue;
    const e={a,b,used:false};edges.push(e);a.e.push(e);b.e.push(e);
  }
  const cadeias=[],trace=start=>{
    const out=[start.p.slice()];let cur=start,prev=null,guard=edges.length+2;
    while(guard-->0){const e=cur.e.find(q=>!q.used&&q!==prev);if(!e)break;
      e.used=true;const nx=e.a===cur?e.b:e.a;out.push(nx.p.slice());prev=e;cur=nx;
      if(cur===start)break;}
    return out;};
  nodes.filter(n=>n.e.length!==2).forEach(n=>{
    while(n.e.some(e=>!e.used)){const q=trace(n);if(q.length>1)cadeias.push(q);}});
  edges.forEach(e=>{if(!e.used){const q=trace(e.a);if(q.length>1)cadeias.push(q);}});
  const feats=cadeias.map((q,i)=>({
    geom:q.map(p=>[p[0],p[1]]),multi:false,
    zg:q.map(p=>p[2]),
    props:{ORDEM:i+1,MDT:rNome,LINHAS:L.name,PONTOS:q.length,
      METODO:'nós exatos por bisseção + zero da malha × MDT'}
  }));
  return {feats,nos:nos.length,vertices:X.length,tris:nT,
    descartados:Array.from(dead).reduce((s,v)=>s+v,0)};
}
async function runTinInterMdt(){
  const sel=document.getElementById('tinLayer');
  const L=S.layers.find(l=>String(l.id)===(sel&&sel.value));
  if(!L){toast('Escolha a camada de linhas');return;}
  const temZ=(L.features||[]).some(f=>{const zz=f.zg;if(!zz)return false;
    const flat=(f.multi&&Array.isArray(zz[0]))?zz.flat():zz;
    return Array.isArray(flat)&&flat.some(v=>v!=null&&isFinite(v));});
  if(!temZ){toast('A camada precisa ter cota própria (3D) nas linhas de crista e pé');return;}
  const selR=document.getElementById('tinInterMdt');
  const g=(S.rasters||[]).find(r=>String(r.id)===(selR&&selR.value));
  if(!g||!g.d){toast('Escolha o MDT');return;}
  showLoad('Interseção real: achando onde crista e pé furam o terreno…');
  await respira();
  try{
    const R=await tinIntersecaoLinhasMDT(L,g.d,g.name);
    if(!R.feats.length){hideLoad();
      toast('Nenhum cruzamento: as linhas não furam esse MDT (confira o CRS e as cotas)');return;}
    const nova=addLayer({undo:true,sourceLayer:L,name:`${L.name} × ${g.name} — interseção`,gtype:'line',
      crs:S.workCRS,features:R.feats,
      fields:[{name:'ORDEM',type:'N'},{name:'MDT',type:'C'},{name:'LINHAS',type:'C'},
        {name:'PONTOS',type:'N'},{name:'METODO',type:'C'}],color:'#d81b60'});
    nova._interExata=1;
    hideLoad();
    const out=document.getElementById('tinOut');
    if(out)out.innerHTML=`Interseção real gerada: <b>${R.feats.length}</b> linha(s), `+
      `<b>${R.nos}</b> nós exatos onde crista/pé furam o terreno, `+
      `${R.tris.toLocaleString('pt-BR')} triângulos varridos (${R.descartados} do fecho descartados).`;
    toast(`Interseção com ${g.name}: ${R.feats.length} linha(s), ${R.nos} nós exatos`);
    try{refreshUI();}catch(e){}
    try{if(typeof v3Auto==='function')v3Auto();}catch(e){}
  }catch(e){hideLoad();toast('Falha na interseção: '+(e&&e.message||e));}
}
async function tinRecortaCavaNoTerreno(g,terreno){
  if(!g||!terreno)return {removidas:0,validas:0};
  const tol=Math.max(0.05,Math.min(1.0,Math.max(g.cs||0,terreno.cs||0)*0.35));
  let removidas=0,validas=0;
  for(let row=0;row<g.nr;row++){
    if((row&127)===0){
      await respira();
      if(g.nr>500)showLoad(`Recortando a cava no encontro com o MDT — ${(100*row/g.nr).toFixed(0)}%`);
    }
    const y=g.yll+(g.nr-1-row+.5)*g.cs;
    for(let col=0;col<g.nc;col++){
      const k=row*g.nc+col,zp=g.z[k];
      if(!Number.isFinite(zp))continue;
      const x=g.xll+(col+.5)*g.cs,zt=sampleZbil(terreno,x,y);
      if(!Number.isFinite(zt)||zp>zt+tol){g.z[k]=NaN;removidas++;}
      else validas++;
    }
  }
  return {removidas,validas,tol};
}

async function runTIN(){
  const sel=document.getElementById('tinLayer');
  let L=S.layers.find(l=>String(l.id)===sel.value);
  if(!L){ toast('Selecione a camada de curvas/pontos'); return; }
  /* Projetos salvos antes do modelo condicionado guardavam apenas as linhas
     já cortadas e, por isso, recaíam na Delaunay comum. Reconstrói a mesma
     cava silenciosamente a partir do limite/MDT originais antes de gerar o
     raster; o usuário não precisa apagar nem redesenhar a camada. */
  if(L.cavaDesign&&(!L.cavaDesign.rings||L.cavaDesign.rings.length<2)){
    const d=L.cavaDesign,fonte=typeof cavaResolverFonte==='function'&&cavaResolverFonte(d);
    if(fonte&&typeof cavaGerar==='function'){
      const rebuilt=cavaGerar({item:fonte,replaceLayer:L,params:d,silent:true});
      if(rebuilt)L=rebuilt;
    }
  }
  const src=(document.getElementById('tinZSrc')||{}).value||'field';
  const fld=document.getElementById('tinField').value;
  if(src==='field' && !fld){ toast('Selecione o campo da cota'); return; }
  if(src==='geom' && !L.features.some(f=>gtZg(f))){
    toast('Esta camada não tem Z na geometria — use a fonte "Campo da feição"'); return; }
  const isGroundLidar=L._lidarFiltroClasse==='ground';
  let cs=+document.getElementById('tinCS').value||5;
  /* DOIS PRODUTOS DISTINTOS: 'raster' = grade plena na célula escolhida,
     exatamente como sempre foi; 'tin' = superfície leve estilo Surpac —
     a grade vira só um retrato de exibição (célula automática) e quem
     manda em tudo é a triangulação. */
  /* Ground é sempre materializado como MDT em grade para permitir fechar
     as lacunas internas dos objetos removidos pela classificação LAS. */
  const tinFormato=isGroundLidar?'raster':((document.getElementById('tinFormato')||{}).value||'tin');
  const maxEdge=+document.getElementById('tinMaxEdge').value||0;
  /* O recorte é opcional. Curvas abertas e fechadas da camada de entrada são
     breaklines; somente uma camada escolhida explicitamente atua como máscara. */
  const limiteModo=(document.getElementById('tinLimitMode')||{}).value||'auto';
  const clipValue=(document.getElementById('tinClip')||{}).value||'';
  const LcPlanejado=limiteModo==='layer'
    ?(S.layers.find(l=>String(l.id)===String(clipValue))||null):null;
  const ehCavaFinalImportada=tinCavaFinalImportada(L);
  const cortarPeloMdt=!!((document.getElementById('tinCutMdt')||{}).checked);
  const mdtValue=(document.getElementById('tinInterMdt')||{}).value||'';
  const cavaFinalPorTerreno=cortarPeloMdt?
    (S.rasters||[]).find(r=>String(r.id)===String(mdtValue)&&r&&r.d&&r.d.z):null;
  if(cortarPeloMdt&&!cavaFinalPorTerreno){
    toast('Escolha o MDT que será usado no recorte ou desmarque o recorte pelo MDT.');
    return;
  }
  /* Uma cava final importada já é uma rede de breaklines 3D. Gerar a sua
     superfície NÃO depende de MDT: os pontos/linhas da própria cava entram
     na Delaunay e o filtro de arestas limita o fecho externo. Os 39 anéis
     fechados existentes no arquivo real são bancos internos, não um limite
     de recorte. O MDT fica reservado à ferramenta explícita de interseção. */
  const recortePorTerreno=!!cavaFinalPorTerreno;
  const alvoLimite=limiteModo==='layer'?LcPlanejado:L;
  let aneisPlanejados;
  try{aneisPlanejados=tinLimiteDaGeracao(alvoLimite,limiteModo);}
  catch(e){toast('Falha ao ler o limite da superfície. '+e.message);return;}
  if(!aneisPlanejados?.length){
    if(limiteModo==='layer'||(limiteModo==='auto'&&L.tinSurface?.kind==='bacia-rampa-v1')){
      const aviso='Escolha uma camada com um polígono ou contorno fechado válido para gerar a superfície.';
      document.getElementById('tinOut').textContent=aviso;toast(aviso);return;
    }
    aneisPlanejados=null;
  }

  showLoad(L.gtype==='point'?'Coletando pontos…':'Preparando breaklines com densificação adaptativa…');
  await new Promise(r=>setTimeout(r,10));

  const col=tinCollect(L, src, fld, cs);
  const xs=col.xs, ys=col.ys, zs=col.zs; const semZ=col.semZ;
  if(xs.length<3){ hideLoad(); toast('Menos de 3 vértices com cota válida'); return; }

  /* O limite participa da propria triangulacao. Sem estes nos, o clip apenas
     cortava o que ja existia e deixava em branco toda porcao do poligono que
     ultrapassava o fecho das ultimas curvas (regressao visivel na Cava Final
     de argila). Nao se aplica ao corte por MDT, cujo bordo e uma intersecao
     calculada entre duas superficies. */
  const limiteCondicionado=(!recortePorTerreno&&aneisPlanejados&&aneisPlanejados.length)
    ?tinAcrescentaLimite(xs,ys,zs,aneisPlanejados,Math.max(.5,Math.min(2,cs||1)))
    :{adicionados:0,aneis:0};

  // deduplicação (curvas de nível costumam ter vértices coincidentes)
  /* NUVEM DE PONTOS: pontos empilhados no mesmo XY com Z diferente (parede de
     edificação, vegetação sobre o solo) criam as “agulhas” verticais na
     Delaunay 2D. Numa superfície 2.5D só cabe UM Z por posição: colapsa-se
     por célula fina (~espaçamento típico) guardando o PONTO MAIS ALTO —
     envelope superior: contêiner e telhado fecham como blocos, sem furos. */
  const ehNuvem=(L.gtype==='point'&&xs.length>20000);
  const X=[],Y=[],Zv=[]; let nDup=0, tolNuvem=0;
  if(ehNuvem){
    let bx0=Infinity,bx1=-Infinity,by0=Infinity,by1=-Infinity;
    for(let i=0;i<xs.length;i++){ if(xs[i]<bx0)bx0=xs[i]; if(xs[i]>bx1)bx1=xs[i];
                                  if(ys[i]<by0)by0=ys[i]; if(ys[i]>by1)by1=ys[i]; }
    tolNuvem=Math.max(0.05,Math.sqrt(Math.max(1,(bx1-bx0)*(by1-by0))/xs.length)*0.9);
    const M=new Map();
    for(let i=0;i<xs.length;i++){
      const k=Math.floor(xs[i]/tolNuvem)+':'+Math.floor(ys[i]/tolNuvem);
      const c=M.get(k);
      if(!c||zs[i]>c.z)M.set(k,{x:xs[i],y:ys[i],z:zs[i]});
    }
    M.forEach(c=>{X.push(c.x);Y.push(c.y);Zv.push(c.z);});
    nDup=xs.length-X.length;
  }else{
    const seen=new Set();
    for(let i=0;i<xs.length;i++){
      const k=xs[i].toFixed(3)+'|'+ys[i].toFixed(3);
      if(seen.has(k)) continue;
      seen.add(k); X.push(xs[i]); Y.push(ys[i]); Zv.push(zs[i]);
    }
    nDup=xs.length-X.length;
  }
  if(X.length<3){ hideLoad(); toast('Menos de 3 vértices distintos'); return; }

  let minX=X[0],maxX=X[0],minY=Y[0],maxY=Y[0];
  for(let i=1;i<X.length;i++){ if(X[i]<minX)minX=X[i]; if(X[i]>maxX)maxX=X[i];
                               if(Y[i]<minY)minY=Y[i]; if(Y[i]>maxY)maxY=Y[i]; }
  /* No TIN a grade existe apenas como retrato 2D/apoio de tela. Sua resolução
     é automática e não deriva de um “tamanho de célula” escolhido pelo usuário. */
  if(tinFormato==='tin'){
    const lado=Math.max(maxX-minX,maxY-minY)||1;
    cs=Math.max(.05,Math.ceil(lado/256*100)/100);
  }
  const ncEst=Math.ceil((maxX-minX)/cs)+1, nrEst=Math.ceil((maxY-minY)/cs)+1;
  if(ncEst*nrEst > RASTER_MAX_CELLS*4){
    hideLoad();
    const sug=Math.ceil(Math.sqrt((maxX-minX)*(maxY-minY)/(RASTER_MAX_CELLS*4))*10)/10;
    toast(`Grade ${ncEst}×${nrEst} grande demais para célula de ${cs} m — use ≥ ${sug} m`);
    return;
  }

  const t0=performance.now();
  const cavaCondicionada=!!(L.cavaDesign&&L.cavaDesign.rings&&L.cavaDesign.rings.length>1);
  const maxEdgeUso=maxEdge;
  let D=null,g,edgeGuard={value:0,disabled:false,kept:0,total:0};
  if(cavaCondicionada){
    showLoad('Construindo bancos com breaklines obrigatórias…');
    await new Promise(r=>setTimeout(r,10));
    g=await tinCavaToGrid(L,cs);
    if(!g){hideLoad();toast('A cava não possui linhas de pé/crista suficientes');return;}
  }else{
    showLoad(`Triangulando ${X.length.toLocaleString('pt-BR')} vértices…`);
    await new Promise(r=>setTimeout(r,10));
    const coords=new Float64Array(2*X.length);
    for(let i=0;i<X.length;i++){ coords[2*i]=X[i]; coords[2*i+1]=Y[i]; }
    try{ D=delaunay(coords); }
    catch(e){ hideLoad(); toast('Falha na triangulação: '+e.message); return; }
    /* Sem máscara fechada, a Delaunay usa o domínio dos vértices. A aresta
       máxima, quando informada, continua sendo apenas um controle adicional. */
    edgeGuard=tinArestaSegura(X,Y,D.triangles,maxEdgeUso,
      false);
    if(edgeGuard.disabled)
      showLoad(`Filtro de ${maxEdgeUso} m abriria a malha — usando TIN contínuo…`);
  }
  const t1=performance.now();

  if(!cavaCondicionada){
    showLoad(`Interpolando grade ${ncEst}×${nrEst}…`);
    await new Promise(r=>setTimeout(r,10));
    g=await tinToGrid(X,Y,Zv,D.triangles,cs,edgeGuard.value);
  }
  let lacunasGround={celulas:0,lacunas:0};
  if(isGroundLidar&&!cavaCondicionada){
    showLoad('Completando lacunas internas do MDT ground…');
    lacunasGround=await tinFechaLacunasInternasMDT(g);
  }
  // RECORTE PELO CONTORNO — remove os triângulos que a triangulação estende
  // sobre as concavidades (fecho convexo). Feito na grade, não na malha.
  const aneisTIN=aneisPlanejados,LcTIN=aneisTIN?alvoLimite:null;
  let nCort=0;
  const nomesRecorte=[];
  if(aneisTIN){
    showLoad('Recortando a grade no contorno de '+LcTIN.name+'…');
    nCort=await tinAplicaRecorte(g,aneisTIN);
    nomesRecorte.push(LcTIN.name);
  }
  if(recortePorTerreno){
    showLoad('Recortando a superfície no encontro com o MDT…');
    const corte=await tinRecortaCavaNoTerreno(g,cavaFinalPorTerreno.d);
    nCort+=corte.removidas;
    nomesRecorte.push(cavaFinalPorTerreno.name+' (encontro com o terreno)');
    if(corte.validas<3){
      hideLoad();toast('O recorte pelo terreno deixou menos de três células válidas na área da superfície.');return;
    }
  }
  if(aneisTIN&&!g.z.some(Number.isFinite)){
    hideLoad();toast('O limite escolhido não contém células válidas nesta resolução.');return;
  }
  const nomeClip=nomesRecorte.join(' e ');
  /* O GeoTIFF abaixo permanece uma grade. A cena 3D recebe, em paralelo, a
     malha de faces originais — nunca uma reamostragem bilinear da grade. */
  let malhaTIN=null;
  if(!cavaCondicionada&&D&&!recortePorTerreno){
    showLoad(aneisTIN?'Cortando triângulos exatamente no limite…':'Preservando faces originais do TIN…');
    await new Promise(rs=>setTimeout(rs,10));
    malhaTIN=await tinMalhaExata(X,Y,Zv,D.triangles,edgeGuard.value,aneisTIN);
    if(aneisTIN&&!malhaTIN?.exactClip){
      hideLoad();toast('O limite não formou uma máscara válida para a superfície.');return;
    }
  }
  const t2=performance.now();

  const r={id:rid++, name:isGroundLidar
      ?L.name+' — MDT do terreno (ground · '+g.cs+' m)'+(nomeClip?' recortado':'')
      :L.name+(cavaCondicionada?' — MDT por bancos (':' — Superfície Raster (')+g.cs+' m)'+(nomeClip?' recortado':''),
    d:{nc:g.nc,nr:g.nr,cs:g.cs,xll:g.xll,yll:g.yll,z:g.z},
    style:{mode:'hipso_hs', opacity:0.8}, visible:true, overlay:null,
    _tinSourceId:L.id,_tinAutoClip:false,_tinMethod:isGroundLidar?'ground-interno-interpolado':(cavaCondicionada?'cava-breaklines':(recortePorTerreno?'delaunay-terrain-clip':'delaunay')),
    _lidarGroundMDT:isGroundLidar};
  if(malhaTIN&&!isGroundLidar)r._tinMesh=malhaTIN; // somente memória p/ o 3D exato
  if(tinFormato==='tin'&&!cavaCondicionada&&!recortePorTerreno&&D){
    tinAnexaExato(r.d,X,Y,Zv,D.triangles,edgeGuard?edgeGuard.value:0,aneisTIN);
    r.tinPuro=true;
    r.name=L.name+' — Superfície TIN'+(nomeClip?' (recortada)':'');
  }
  if(aneisTIN&&aneisTIN.length)r._exactClipRings=aneisTIN;
  /* Superfície de obra: o visualizador usa o limite vetorial analítico, não
     a escadinha das células NoData, e ainda permite drape da ortofoto. */
  /* No automático, o 3D deve usar exatamente os anéis já calculados, e não
     reinterpretar todas as cristas/pés da camada fonte como máscaras. */
  const lim3dTIN=LcTIN?LcTIN.id:'';
  if(lim3dTIN)
    r._v3={papel:'projeto',cor:(L.sym&&L.sym.color)||L.color||'#4f8b3a',limId:lim3dTIN};
  else if(recortePorTerreno)
    r._v3={papel:'projeto',cor:(L.sym&&L.sym.color)||L.color||'#4f8b3a',limId:''};
  tinDesligaAnteriores(L);S.rasters.push(r);
  if(L.tinSurface?.encaixeExtravasor?.modelos.length&&!recortePorTerreno)
    await encaixeExtravasor.atualizarProdutos(L,r);
  placeProductAbove(r,L);
  renderRaster(r);
  projectAutoSaveRaster(r);
  // FEEDBACK IMPOSSÍVEL DE PERDER: zoom na grade nova + toast.
  // (Um MDT de cava tem centenas de metros num mapa de quilômetros —
  //  sem o zoom, a mancha nova passa despercebida e o botão é clicado de novo.)
  try{ if(r.overlay && r.overlay.getBounds) safeFit(r.overlay.getBounds()); }catch(e){}
  toast(`✅ ${r.tinPuro?'TIN triangulado':'Raster/MDT'} gerado: "${r.name}" `+
    `(${r.tinPuro?(r._tinMesh&&r._tinMesh.triangles||0).toLocaleString('pt-BR')+' faces':g.nc+'×'+g.nr+' células'}) — zoom aplicado`);

  let nCells=0, zmn=Infinity, zmx=-Infinity;
  for(let k=0;k<g.z.length;k++){ const v=g.z[k];
    if(!isNaN(v)){ nCells++; if(v<zmn)zmn=v; if(v>zmx)zmx=v; } }

  let out=`Produto: <b>${r.tinPuro?'Malha TIN com faces triangulares':'Imagem Raster / MDT em grade regular'}</b>\n`+
          (nomeClip? `<b>Recortado por “${esc(nomeClip)}”</b>: ${nCort.toLocaleString('pt-BR')} célula(s) `+
            `removida(s) pelos recortes selecionados.<br>` : '')+
          (col.densifyStep
            ?`Pré-processamento: <b>linhas densificadas a ${col.densifyStep.toFixed(2).replace('.',',')} m${col.densifyAdaptive?' (passo adaptativo)':''}</b>`+
             ` · ${col.nOrig.toLocaleString('pt-BR')} vértices originais → `+
             `${col.nDensificado.toLocaleString('pt-BR')} amostras 3D\n`
            :'')+
          (limiteCondicionado.adicionados
            ?`Limite condicionado na origem: <b>${limiteCondicionado.adicionados.toLocaleString('pt-BR')} nós 3D</b> `+
             `inseridos em ${limiteCondicionado.aneis} anel(is); TIN e MDT já nascem no contorno.\n`
            :'')+
          (edgeGuard.disabled
            ?`Proteção de continuidade: filtro de aresta de <b>${maxEdge} m desativado</b> `+
             `(${(edgeGuard.total-edgeGuard.kept).toLocaleString('pt-BR')} de `+
             `${edgeGuard.total.toLocaleString('pt-BR')} triângulos seriam descartados)\n`
            :'')+
          `Vértices: <b>${X.length.toLocaleString('pt-BR')}</b>`+
          (nDup?` (${nDup.toLocaleString('pt-BR')} duplicados removidos)`:'')+
          (semZ?` · ${semZ} feições sem cota ignoradas`:'')+`\n`;
  out+=cavaCondicionada
    ?`Método: <b>breaklines condicionadas</b> — cada pé, crista, berma e borda de rampa é obrigatória\n`
    :`Triângulos: <b>${(D.triangles.length/3).toLocaleString('pt-BR')}</b>`+
       (g.skipped?` · ${g.skipped.toLocaleString('pt-BR')} descartados (aresta > ${edgeGuard.value} m)`:'')+`\n`;
  if(malhaTIN)out+=`Malha 3D: <b>${malhaTIN.triangles.toLocaleString('pt-BR')} faces planas originais</b>`+
    (malhaTIN.exactClip?` · ${malhaTIN.boundaryTriangles.toLocaleString('pt-BR')} faces seccionadas exatamente no limite`:'')+`\n`;
  out+=`Grade: <b>${g.nc}×${g.nr}</b> · célula ${g.cs} m · ${nCells.toLocaleString('pt-BR')} células `+
       `(${(100*nCells/(g.nc*g.nr)).toFixed(0)}% do retângulo)\n`;
  if(isGroundLidar)out+=`MDT ground: <b>${lacunasGround.lacunas.toLocaleString('pt-BR')}</b> lacuna(s) interna(s) `+
       `interpolada(s) · <b>${lacunasGround.celulas.toLocaleString('pt-BR')}</b> célula(s) preenchida(s). `+
       `Áreas sem dado ligadas à borda foram preservadas como NoData.\n`;
  out+=`Cotas: <b>${zmn.toFixed(2)}</b> – <b>${zmx.toFixed(2)}</b> m\n`;
  out+=`Tempo: triangulação ${(t1-t0).toFixed(0)} ms · interpolação ${(t2-t1).toFixed(0)} ms\n`;

  if(document.getElementById('tinContour').checked){
    const iv=+document.getElementById('tinCInt').value||5;
    const complete=await generateRasterContours(r,iv,r.d,lines=>{
      if(!lines.length){out+='Curvas: nenhuma gerada (verifique o intervalo)\n';return;}
      addLayer({undo:true,sourceLayer:r,name:L.name+' — curvas '+iv+' m',gtype:'line',crs:S.workCRS,
        features:lines.map(ln=>({geom:ln.pts,multi:false,props:{COTA:contourElevation(ln.z,iv)}})),
        fields:[{name:'COTA',type:'N',length:16,decimal:Math.max(2,contourPrecision(iv))}],
        color:'#37c0aa',lbl:{place:'curva',rot:'1',lineOrientationSet:true}});
      out+='Curvas geradas: <b>'+lines.length+'</b> polilinhas a cada '+iv+' m\n';
    });
    if(!complete){
      if(S.rasters.includes(r)){document.getElementById('tinOut').innerHTML=out;refreshUI();}
      return;
    }
  }

  document.getElementById('tinOut').innerHTML=out;
  refreshUI(); hideLoad();
  const b=r.overlay&&r.overlay.getBounds?r.overlay.getBounds():null;
  if(b) safeFit(b);
  toast('MDT gerado: '+g.nc+'×'+g.nr+' células');
}
/* ==================== PILHA DE ESTOQUE ====================================
   Integra o volume entre duas superfícies somente dentro do polígono da saia.
   O limite pode conter várias feições/ilhas; a paridade dos anéis preserva
   eventuais vazios internos.                                                */
function refreshPilhaPanel(){
  const sl=document.getElementById('pilhaLimite'), st=document.getElementById('pilhaTopo'),
        sb=document.getElementById('pilhaBase');
  if(!sl||!st||!sb) return;
  const lv=sl.value, tv=st.value, bv=sb.value;
  const polys=S.layers.filter(l=>l.gtype==='polygon');
  sl.innerHTML=polys.length
    ?polys.map(l=>`<option value="${l.id}">${esc(l.name)} · ${l.features.length} feição(ões)</option>`).join('')
    :'<option value="">— desenhe ou importe uma saia —</option>';
  const ropts=(S.rasters||[]).map(r=>`<option value="${r.id}">${esc(r.name)}</option>`).join('');
  st.innerHTML=ropts||'<option value="">— nenhuma superfície —</option>';
  sb.innerHTML=ropts||'<option value="">— nenhuma superfície —</option>';
  if(lv&&[...sl.options].some(o=>o.value===lv)) sl.value=lv;
  else {
    const a=polys.find(l=>String(l.id)===String(S.activeId));
    if(a) sl.value=String(a.id);
  }
  if(tv&&[...st.options].some(o=>o.value===tv)) st.value=tv;
  if(bv&&[...sb.options].some(o=>o.value===bv)) sb.value=bv;
  else if(S.rasters.length>1) sb.selectedIndex=1;
}
function pilhaDesenharSaia(){
  const mapa=document.getElementById('map');
  if(!mapa || mapa.style.display==='none') switchView('geo');
  let L=addLayer({name:'Saia da pilha',gtype:'polygon',crs:S.workCRS,features:[],
    fields:[{name:'NOME',type:'C',length:60,decimal:0},{name:'TIPO',type:'C',length:24,decimal:0}],
    color:'#d67a16'});
  L.fill=.18; L.weight=3;
  if(L.sym){ L.sym.fill=.18; L.sym.weight=3; L.sym.color='#d67a16'; L.sym.stroke='#d67a16'; }
  refreshUI(); refreshPilhaPanel();
  const sl=document.getElementById('pilhaLimite'); if(sl) sl.value=String(L.id);
  setTool('poly');
  toast('Desenhe a saia da pilha e finalize com duplo clique. ESC encerra o comando.');
}
function pilhaRings(L){
  const out=[];
  if(!L) return out;
  for(const f of L.features||[]){
    if(!f.geom) continue;
    const rs=(f.multi&&Array.isArray(f.geom[0]&&f.geom[0][0]))?f.geom:[f.geom];
    for(const r of rs){
      if(!r||r.length<3) continue;
      const q=r.map(p=>reproj(L.crs,S.workCRS,p[0],p[1]));
      const a=q[0],b=q[q.length-1];
      if(Math.hypot(a[0]-b[0],a[1]-b[1])>1e-8) q.push(a.slice());
      out.push(q);
    }
  }
  return out;
}
async function pilhaCalcularVolume(){
  const L=S.layers.find(l=>String(l.id)===(document.getElementById('pilhaLimite')||{}).value);
  const topo=S.rasters.find(r=>String(r.id)===(document.getElementById('pilhaTopo')||{}).value);
  const base=S.rasters.find(r=>String(r.id)===(document.getElementById('pilhaBase')||{}).value);
  if(!L){ toast('Escolha ou desenhe o polígono da saia'); return; }
  if(!topo||!base){ toast('Escolha a superfície da pilha e o terreno de base'); return; }
  if(topo===base){ toast('Topo e base precisam ser superfícies diferentes'); return; }
  const rings=pilhaRings(L);
  if(!rings.length){ toast('A camada da saia ainda não possui polígono fechado'); return; }
  let xmin=Infinity,ymin=Infinity,xmax=-Infinity,ymax=-Infinity;
  rings.forEach(r=>r.forEach(p=>{xmin=Math.min(xmin,p[0]);xmax=Math.max(xmax,p[0]);
    ymin=Math.min(ymin,p[1]);ymax=Math.max(ymax,p[1]);}));
  let passo=Math.max(.1,+document.getElementById('pilhaPasso').value||1);
  const nEst=Math.ceil((xmax-xmin)/passo)*Math.ceil((ymax-ymin)/passo);
  if(nEst>5000000){
    const sug=Math.ceil(Math.sqrt((xmax-xmin)*(ymax-ymin)/5000000)*10)/10;
    toast(`Cálculo muito fino para esta saia — use passo ≥ ${sug} m`); return;
  }
  const indices=rings.map(indiceAnel);
  const dentro=(x,y)=>{ let n=0; for(let i=0;i<rings.length;i++) if(pointInRing(x,y,rings[i],indices[i])) n++; return n%2===1; };
  showLoad('Calculando volume da pilha…');
  await new Promise(r=>setTimeout(r,15));
  let vol=0,area=0,n=0,neg=0,zmin=Infinity,zmax=-Infinity;
  const nx=Math.ceil((xmax-xmin)/passo), ny=Math.ceil((ymax-ymin)/passo);
  for(let j=0;j<ny;j++){
    if((j&127)===0){ showLoad(`Calculando pilha — ${(100*j/ny).toFixed(0)}%`); await respira(); }
    const y=ymin+(j+.5)*passo;
    for(let i=0;i<nx;i++){
      const x=xmin+(i+.5)*passo; if(!dentro(x,y)) continue;
      const zt=sampleZbil(topo.d,x,y), zb=sampleZbil(base.d,x,y);
      if(!Number.isFinite(zt)||!Number.isFinite(zb)) continue;
      const dz=zt-zb; n++; area+=passo*passo;
      if(dz>0){ vol+=dz*passo*passo; if(dz<zmin)zmin=dz;if(dz>zmax)zmax=dz; }
      else neg++;
    }
  }
  hideLoad();
  if(!n){ toast('As superfícies não possuem dados coincidentes dentro da saia'); return; }
  const dens=Math.max(0,+document.getElementById('pilhaDens').value||0);
  S.pilhaVolume={limiteId:L.id,topoId:topo.id,baseId:base.id,passo,area,volume:vol,densidade:dens};
  document.getElementById('pilhaOut').innerHTML=
    `Saia: <b>${esc(L.name)}</b><br>Área calculada: <b>${fmtArea(area)}</b><br>`+
    `Volume positivo da pilha: <b>${fmt(vol)} m³</b>`+
    (dens?`<br>Massa estimada: <b>${fmt(vol*dens)} t</b> · densidade ${fmt(dens)} t/m³`:'')+
    `<br>Espessura: <b>${isFinite(zmin)?fmt(zmin):'0'} – ${isFinite(zmax)?fmt(zmax):'0'} m</b>`+
    (neg?`<br><span style="color:var(--ink-dim)">${neg.toLocaleString('pt-BR')} célula(s) abaixo da base foram desconsideradas.</span>`:'');
  toast(`✅ Volume da pilha: ${fmt(vol)} m³`);
}
/* ==================== ESTAQUEAMENTO DE LINHA ===============================
   Percorre uma polilinha marcando estacas a cada intervalo, com progressiva,
   cota e declividade entre estacas. Serve para a rampa de rolamento, acessos
   e canaletas: gera a camada de pontos e, se pedido, o perfil do traçado.  */
function refreshEstPanel(){
  const sl=document.getElementById('estLinha'); if(!sl) return;
  const linhas=S.layers.filter(l=>l.gtype==='line');
  const v=sl.value;
  sl.innerHTML = linhas.length
    ? linhas.map(l=>{
        const n=l.features.reduce((s,f)=>s+((f.multi&&Array.isArray(f.geom[0][0]))?f.geom.length:1),0);
        const z=l.features.some(f=>f.zg)?' · 3D':'';
        return `<option value="${l.id}">${esc(l.name)} (${n}${z})</option>`; }).join('')
    : '<option value="">— nenhuma linha carregada —</option>';
  if(v && [...sl.options].some(o=>o.value===v)) sl.value=v;
  else {
    const ativa=linhas.find(l=>String(l.id)===String(S.activeId));
    if(ativa) sl.value=String(ativa.id);
  }
  const ss=document.getElementById('estSurf');
  if(ss){ const w=ss.value;
    ss.innerHTML=S.rasters.map(r=>`<option value="${r.id}">${esc(r.name)}</option>`).join('')
      || '<option value="">— nenhuma superfície carregada —</option>';
    if(w && [...ss.options].some(o=>o.value===w)) ss.value=w; }
  estZinfo();
}
/* Diz de onde a cota virá — a origem mais comum de "declividade vazia" é a
   linha não ter Z e nenhuma superfície estar escolhida.                     */
function estZinfo(){
  const el=document.getElementById('estZinfo'); if(!el) return;
  const L=S.layers.find(l=>String(l.id)===(document.getElementById('estLinha')||{}).value);
  const modo=(document.getElementById('estZ')||{}).value||'auto';
  const temZ=!!(L && L.features.some(f=>f.zg));
  const rs=S.rasters.find(r=>String(r.id)===(document.getElementById('estSurf')||{}).value);
  let msg, cor='var(--ink-dim)';
  if(!L) msg='Escolha a linha.';
  else if(modo==='geom'){ msg = temZ? 'Cotas virão da geometria da linha (3D).'
    : '⚠ Esta linha NÃO tem Z — as cotas e a declividade sairão vazias. Use “Automático” ou “Superfície”.';
    if(!temZ) cor='#e0a'; }
  else if(modo==='surf'){ msg = rs? `Cotas amostradas em “${esc(rs.name)}”.`
    : '⚠ Nenhuma superfície escolhida — as cotas sairão vazias.'; if(!rs) cor='#e0a'; }
  else { // automático
    if(temZ) msg='Cotas da própria linha (3D); onde faltar, da superfície.';
    else if(rs) msg=`Linha sem Z — cotas serão amostradas em “${esc(rs.name)}”.`;
    else { msg='⚠ Linha sem Z e nenhuma superfície: as cotas sairão vazias.'; cor='#e0a'; }
  }
  el.innerHTML=`<span style="color:${cor}">${msg}</span>`;
}

/* Extrai a polilinha mais longa da camada (a rampa costuma vir em vários
   trechos; o maior é o traçado principal).                                 */
function estTracado(L){
  if(!L) return null;
  const partes=[];
  /* Camadas de Rampa por bancada reúnem cristas, pés e o eixo. Quando o
     eixo progressivo está presente, ele é a única geometria elegível para o
     estaqueamento; escolher a linha mais longa de toda a camada marcava por
     engano uma crista ou um pé. */
  const fs=(L.features||[]).filter(f=>f&&f.geom),
    eixo=fs.filter(f=>String(f.props&&f.props.CLASSE||'').toLowerCase()==='rb31-eixo'||
      /linha de centro progressiva|rampa\s*[—-]\s*eixo/i.test(String(f.props&&f.props.TIPO||''))),
    fonte=eixo.length?eixo:fs;
  fonte.forEach(f=>{ if(!f.geom) return;
    const nested=(f.multi&&Array.isArray(f.geom[0][0]));
    const rs=nested?f.geom:[f.geom];
    const zs=f.zg? (nested?f.zg:[f.zg]) : null;
    rs.forEach((r,ri)=>{ if(r.length<2) return;
      const pts=r.map(pt=>reproj(L.crs,S.workCRS,pt[0],pt[1]));
      const zr=zs? (Array.isArray(zs[ri])? zs[ri] : zs) : null;
      let comp=0; for(let i=1;i<pts.length;i++) comp+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
      partes.push({pts, z:zr, comp});
    });
  });
  if(!partes.length) return null;
  partes.sort((a,b)=>b.comp-a.comp);
  return partes[0];
}

/* Interpola um ponto a uma distância d ao longo da polilinha */
function estPontoEm(tr, d){
  const p=tr.pts; let acum=0;
  for(let i=1;i<p.length;i++){
    const seg=Math.hypot(p[i][0]-p[i-1][0], p[i][1]-p[i-1][1]);
    if(acum+seg >= d-1e-9){
      const t=seg>0? (d-acum)/seg : 0;
      const X=p[i-1][0]+(p[i][0]-p[i-1][0])*t;
      const Y=p[i-1][1]+(p[i][1]-p[i-1][1])*t;
      let Z=NaN;
      if(tr.z && tr.z.length===p.length && isFinite(tr.z[i-1]) && isFinite(tr.z[i]))
        Z=tr.z[i-1]+(tr.z[i]-tr.z[i-1])*t;
      return {X,Y,Z};
    }
    acum+=seg;
  }
  const u=p[p.length-1];
  return {X:u[0], Y:u[1], Z:(tr.z? tr.z[tr.z.length-1] : NaN)};
}

function estRotulo(fmt, d, i){
  if(fmt==='est'){ const e=Math.round(d/20); const r=d-e*20;
    return Math.abs(r)<0.05? String(e) : `${Math.floor(d/20)}+${(d%20).toFixed(1)}`; }
  if(fmt==='km'){ const km=Math.floor(d/1000); const m=d-km*1000;
    return `${km}+${m.toFixed(0).padStart(3,'0')}`; }
  return d.toFixed(0)+' m';
}

function estGerar(){
  const out=document.getElementById('estStakeOut');
  const L=S.layers.find(l=>String(l.id)===document.getElementById('estLinha').value);
  if(!L){ out.innerHTML='<span style="color:#e0a">Escolha a linha.</span>';
    toast('Progressiva: escolha uma camada de linha ou use o botão 🖱'); return; }
  const tr=estTracado(L);
  if(!tr){ out.innerHTML='<span style="color:#e0a">A camada não tem traçado válido.</span>';
    toast('A linha escolhida não possui ao menos dois vértices'); return; }
  let inter=parseFloat(String(document.getElementById('estInt').value).replace(',','.'));
  if(!isFinite(inter)||inter<=0) inter=20;
  let progIni=parseFloat(String((document.getElementById('estIni')||{}).value||'0').replace(',','.'));
  if(!isFinite(progIni)||progIni<0)progIni=0;
  const fonteZ=document.getElementById('estZ').value||'auto';
  const rSurf=S.rasters.find(r=>String(r.id)===(document.getElementById('estSurf')||{}).value);
  const temZ=!!(tr.z && tr.z.length===tr.pts.length && tr.z.some(v=>isFinite(v)));
  if(fonteZ==='surf' && !rSurf){ out.innerHTML='<span style="color:#e0a">Escolha a superfície de referência.</span>'; return; }
  if(fonteZ==='geom' && !temZ){ out.innerHTML='<span style="color:#e0a">Esta linha não tem Z. Use “Automático” ou “Superfície”.</span>'; return; }
  /* Sem Z ainda é possível estaquear planimetricamente. A versão anterior
     abortava silenciosamente e dava a impressão de que o botão não funcionava. */
  const semFonteZ=(fonteZ==='auto' && !temZ && !rSurf);
  const fmt=document.getElementById('estFmt').value;
  const comDecl=(document.getElementById('estDecl')||{}).checked;

  const n=Math.floor(tr.comp/inter);
  if(n>5000){ out.innerHTML=`<span style="color:#e0a">${n} estacas — aumente o intervalo.</span>`; return; }

  const est=[];
  for(let k=0;k<=n;k++){
    const d=k*inter;
    const q=estPontoEm(tr,d);
    let Z=q.Z;
    if(fonteZ==='surf' || !isFinite(Z)){ const zs=rSurf? sampleZbil(rSurf.d,q.X,q.Y) : NaN;
      if(isFinite(zs)) Z=zs; }
    est.push({d, prog:d+progIni, X:q.X, Y:q.Y, Z, rot:estRotulo(fmt,d+progIni,k)});
  }
  // fecha na ponta se sobrar trecho
  if(tr.comp - n*inter > inter*0.1){
    const q=estPontoEm(tr,tr.comp);
    let Z=q.Z; if(fonteZ==='surf'||!isFinite(Z)){ const zs=rSurf? sampleZbil(rSurf.d,q.X,q.Y):NaN; if(isFinite(zs)) Z=zs; }
    est.push({d:tr.comp, prog:tr.comp+progIni, X:q.X, Y:q.Y, Z,
      rot:estRotulo(fmt,tr.comp+progIni,n+1)});
  }
  // declividade entre estacas
  est.forEach((e,i)=>{
    if(!comDecl || i===0){ e.decl=null; e.declG=null; return; }
    const a=est[i-1];
    const dh=e.d-a.d, dz=(e.Z-a.Z);
    if(!isFinite(dz)||!(dh>0)){ e.decl=null; e.declG=null; return; }
    e.decl = 100*dz/dh;                      // percentagem = tangente × 100
    e.declG = Math.atan(dz/dh)*180/Math.PI;  // graus = arco-tangente (não é proporcional a %)
  });

  const feats=est.map((e,i)=>{
    const props={ESTACA:e.rot, PROG_M:+e.prog.toFixed(2),
      COTA:isFinite(e.Z)? +e.Z.toFixed(3):null,
      E:+e.X.toFixed(3), N:+e.Y.toFixed(3)};
    if(comDecl){ props.DECL_PC = (e.decl==null)? null : +e.decl.toFixed(2);
      props.DECL_GR = (e.declG==null)? null : +e.declG.toFixed(2); }
    const f={geom:[[e.X,e.Y]], multi:false, props};
    if(isFinite(e.Z)) f.zg=[+e.Z.toFixed(3)];
    return f;
  });
  const fields=[{name:'ESTACA',type:'C',length:12},{name:'PROG_M',type:'N',length:12,decimal:2},
    {name:'COTA',type:'N',length:12,decimal:3},{name:'E',type:'N',length:14,decimal:3},
    {name:'N',type:'N',length:14,decimal:3}];
  if(comDecl){ fields.push({name:'DECL_PC',type:'N',length:10,decimal:2});
    fields.push({name:'DECL_GR',type:'N',length:10,decimal:2}); }
  const rotular=((document.getElementById('estRot')||{}).value||'sim')!=='nao',
    nova=addLayer({undo:true,sourceLayer:L,name:`Progressiva ${inter} m — ${L.name}`.slice(0,60), gtype:'point',
    crs:S.workCRS, features:feats, fields, color:'#37c0aa',
    labelField:rotular?'ESTACA':null,
    lbl:rotular?{size:8, halo:'#ffffff', haloW:1.4, place:'offset', dx:8, dy:-8}:null});
  if(nova){
    S.activeId=nova.id; S.selRaster=null;
    try{ fitLayer(nova); }catch(e){}
  }
  refreshUI();
  S._est={tr, est, inter, nome:L.name, id:L.id,
    rasterId:rSurf?rSurf.id:null};

  const zs=est.map(e=>e.Z).filter(v=>isFinite(v));
  const ds=est.map(e=>e.decl).filter(v=>v!=null);
  const f2=v=>v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
  out.innerHTML=`<b>${est.length}</b> estaca(s) a cada <b>${inter} m</b>`+
    (progIni>0?`<br>Progressiva inicial: <b>${f2(progIni)} m</b>`:'')+
    `<br>Extensão do traçado: <b>${f2(tr.comp)} m</b>`+
    (zs.length? `<br>Cotas: ${Math.min(...zs).toFixed(2)} a ${Math.max(...zs).toFixed(2)} m `+
      `<span style="color:var(--ink-dim)">(desnível ${(Math.max(...zs)-Math.min(...zs)).toFixed(2)} m)</span>`:'')+
    (ds.length? `<br>Declividade média: <b>${f2(ds.reduce((a,b)=>a+Math.abs(b),0)/ds.length)}%</b> `+
      `<span style="color:var(--ink-dim)">(${f2(Math.atan(ds.reduce((a,b)=>a+Math.abs(b),0)/ds.length/100)*180/Math.PI)}°)</span>`+
      `<br>Declividade máxima: <b>${f2(Math.max(...ds.map(Math.abs)))}%</b> `+
      `<span style="color:var(--ink-dim)">(${f2(Math.atan(Math.max(...ds.map(Math.abs))/100)*180/Math.PI)}°)</span>`:
      '<br><span style="color:#e0a">Sem declividade — as estacas ficaram sem cota.</span>')+
    (zs.length&&tr.comp>0? `<br>Inclinação média do traçado: <b>${f2(100*(Math.max(...zs)-Math.min(...zs))/tr.comp)}%</b>`:'')+
    (semFonteZ?'<br><span style="color:var(--amber)">Estacas geradas em 2D. Escolha um MDT para acrescentar cota e declividade.</span>':'');
  toast(`✅ ${est.length} estacas geradas em nova camada · ${tr.comp.toFixed(0)} m`);
}

/* manda o traçado para a aba Perfis */
function estPerfil(){
  const linhaId=(document.getElementById('estLinha')||{}).value;
  let E=S._est;
  /* O botão de perfil é uma ação completa: se o eixo configurado ainda não
     tiver sido estaqueado (ou se o usuário trocou de linha), gera primeiro a
     progressiva atual. Assim ele não parece inerte nem reutiliza outro eixo. */
  if(!E||!E.tr||String(E.id)!==String(linhaId)){
    estGerar(); E=S._est;
  }
  if(!E||!E.tr||String(E.id)!==String(linhaId)){
    toast('Não foi possível preparar o eixo para o perfil'); return;
  }
  S.prof=S.prof||{};
  S.prof.axisSelection=null;S.prof.axisPick='';S.prof.selecaoMapa=profSelecaoDoMapa();delete S.prof.savedAxis;
  S.prof.line=E.tr.pts.map(p=>[p[0],p[1]]);
  /* runProfile recebe o traçado interativo em [lat,lon]. Alimentar apenas
     S.prof.line deixava o botão sem eixo quando nenhuma feição estava
     selecionada no mapa. */
  S.prof.buf=S.prof.line.map(p=>{
    const w=toWGS(S.workCRS,p[0],p[1]); return [w[1],w[0]];
  });
  const nm=document.getElementById('prName');
  if(nm) nm.value=(E.nome||'Progressiva').slice(0,30);
  RIB_CAT_ATUAL='topografia';
  fechaEstModal();
  ribbonClose();
  switchView('perfis');
  setTimeout(()=>{
    try{
      refreshProfPanel();
      const r=(S.rasters||[]).find(x=>String(x.id)===String(E.rasterId))||
        (S.rasters||[]).find(x=>String(x.id)===String(S.topoRasterId))||S.rasters[0];
      if(r){ const sel=document.getElementById('prRasterSel'); if(sel) sel.value=String(r.id); }
      const vector=S.layers.find(L=>String(L.id)===String(E.id)&&profLinhaTemZ(L));
      const fromGeometry=document.getElementById('estZ')?.value!=='surf'&&E.tr.z?.some(Number.isFinite);
      if(vector&&(!r||fromGeometry)){
        profUpdateSourceMode('vector');
        document.getElementById('prVectorSel').value=String(vector.id);profRenderVectorSources();
      }else profUpdateSourceMode('raster');
      Promise.resolve(runProfile()).catch(e=>{
        console.error('perfil da progressiva',e);
        toast('Traçado carregado — escolha o MDT e toque em Gerar perfil');
      });
    }catch(e){
      console.error('perfil da progressiva',e);
      toast('Traçado carregado — escolha o MDT e toque em Gerar perfil');
    }
  },160);
  toast('Progressiva enviada para o Perfil Topográfico');
}

/* Escolha da linha por toque no mapa: procura a linha mais próxima do ponto
   clicado (distância ponto-segmento) e seleciona a camada correspondente.  */
function estPickToggle(){
  S._estPick=!S._estPick;
  const b=document.getElementById('btnEstPick');
  if(S._estPick){
    S.tool='estpick';
    if(b){ b.classList.add('on'); b.textContent='✕'; b.title='Cancelar seleção no mapa'; }
    try{ map.getContainer().style.cursor='crosshair'; }catch(e){}
    toast('Toque na linha desejada no mapa');
  } else {
    if(S.tool==='estpick') S.tool=null;
    if(b){ b.classList.remove('on'); b.textContent='🖱'; b.title='Escolher tocando a linha no mapa'; }
    try{ map.getContainer().style.cursor=''; }catch(e){}
  }
}
function estPickClick(latlng){
  const c=fromWGS(S.workCRS, latlng.lng, latlng.lat);
  const px=c[0], py=c[1];
  let melhor=null, dmin=Infinity;
  const distSeg=(x,y,x1,y1,x2,y2)=>{
    const dx=x2-x1, dy=y2-y1, L2=dx*dx+dy*dy;
    let t=L2>0? ((x-x1)*dx+(y-y1)*dy)/L2 : 0; t=Math.max(0,Math.min(1,t));
    return Math.hypot(x-(x1+t*dx), y-(y1+t*dy));
  };
  S.layers.forEach(L=>{
    if(L.gtype!=='line' || L.visible===false) return;
    L.features.forEach(f=>{ if(!f.geom) return;
      const rs=(f.multi&&Array.isArray(f.geom[0][0]))?f.geom:[f.geom];
      rs.forEach(r=>{
        for(let i=1;i<r.length;i++){
          const a=reproj(L.crs,S.workCRS,r[i-1][0],r[i-1][1]);
          const b=reproj(L.crs,S.workCRS,r[i][0],r[i][1]);
          const d=distSeg(px,py,a[0],a[1],b[0],b[1]);
          if(d<dmin){ dmin=d; melhor=L; }
        }
      });
    });
  });
  if(!melhor){ toast('Nenhuma linha visível por perto'); return; }
  // tolerância proporcional ao zoom (~30 px na tela)
  const tol=Math.max(5, 30*(map.getZoom? 156543.03392*Math.cos(latlng.lat*Math.PI/180)/Math.pow(2,map.getZoom()+8) : 1));
  if(dmin>tol){ toast(`Linha mais próxima a ${dmin.toFixed(1)} m — toque mais perto`); return; }
  const sel=document.getElementById('estLinha');
  if(sel){ refreshEstPanel(); sel.value=String(melhor.id); estZinfo(); }
  toast(`Linha escolhida: ${melhor.name}`);
  if(S._estPick) estPickToggle();
}

/* Janela própria da linha progressiva. O formulário continua sendo único:
   ele é apenas transferido temporariamente do painel de Geoprocessamento para
   o modal, evitando estados e valores duplicados entre dois conjuntos de
   controles. Ao fechar, a seção volta ao ponto original do DOM. */
function abreEstModal(opt={}){
  const bg=document.getElementById('estModal'),body=document.getElementById('estModalBody'),
    sec=document.getElementById('secEstProgressiva');
  if(!bg||!body||!sec){toast('Janela de progressiva indisponível');return;}
  if(!sec._estHome){
    sec._estHome={parent:sec.parentNode,next:sec.nextSibling};
  }
  if(sec.parentNode!==body)body.appendChild(sec);
  sec.style.display='block';sec.classList.remove('collapsed');
  bg.classList.add('on');
  try{refreshEstPanel();}catch(e){}
  const layerId=opt.layerId;
  if(layerId!=null){
    const sel=document.getElementById('estLinha');
    if(sel&&[...sel.options].some(o=>String(o.value)===String(layerId))){
      sel.value=String(layerId);estZinfo();
    }
  }
  if(opt.rasterId!=null){
    const sel=document.getElementById('estSurf');
    if(sel&&[...sel.options].some(o=>String(o.value)===String(opt.rasterId))){
      sel.value=String(opt.rasterId);estZinfo();
    }
  }
  if(opt.formato){const fmt=document.getElementById('estFmt');if(fmt)fmt.value=opt.formato;}
  const intervalo=document.getElementById('estInt');if(intervalo)setTimeout(()=>intervalo.focus(),0);
}
function fechaEstModal(){
  const bg=document.getElementById('estModal'),sec=document.getElementById('secEstProgressiva');
  if(S._estPick)estPickToggle();
  if(bg)bg.classList.remove('on');
  if(sec&&sec._estHome&&sec.parentNode!==sec._estHome.parent){
    const h=sec._estHome;
    if(h.next&&h.next.parentNode===h.parent)h.parent.insertBefore(sec,h.next);
    else h.parent.appendChild(sec);
    sec.style.display='';
  }
}

function bindEstPanel(){
  const on=(id,ev,fn)=>{ const e=document.getElementById(id); if(e) e[ev]=fn; };
  on('btnEst','onclick',estGerar);
  on('btnEstPerf','onclick',estPerfil);
  on('btnEstPick','onclick',estPickToggle);
  on('estLinha','onchange',estZinfo);
  on('estSurf','onchange',estZinfo);
  on('estZ','onchange',estZinfo);
  on('estModalClose','onclick',fechaEstModal);
}

/* ==================== PONTOS COTADOS ========================================
   Coleta interativa de cotas: escolhe-se a superfície, ativa-se a coleta e
   cada toque no mapa registra um ponto com o valor lido do MDT (bilinear).
   Ao final, gera uma camada de pontos 3D com ID, COTA, E e N.              */
S.cot = S.cot || {pts:[], ativo:false, camadaPrev:null};

function refreshCotPanel(){
  const sel=document.getElementById('cotSurf'); if(!sel) return;
  const v=sel.value;
  sel.innerHTML = S.rasters.length
    ? S.rasters.map(r=>`<option value="${r.id}">${esc(r.name)}</option>`).join('')
    : '<option value="">— nenhuma superfície carregada —</option>';
  if(v && [...sel.options].some(o=>o.value===v)) sel.value=v;
  cotOut();
}

function cotOut(){
  const el=document.getElementById('cotOut'); if(!el) return;
  const n=S.cot.pts.length;
  if(!n){ el.innerHTML = S.cot.ativo
      ? '<b style="color:var(--amber)">Coleta ativa</b> — toque no mapa para marcar os pontos.'
      : 'Nenhum ponto coletado.'; return; }
  const zs=S.cot.pts.map(p=>p.z).filter(z=>!isNaN(z));
  const semZ=n-zs.length;
  el.innerHTML=`<b>${n}</b> ponto(s) coletado(s)`+
    (zs.length? `<br>Cotas de <b>${Math.min(...zs).toFixed(2)}</b> a <b>${Math.max(...zs).toFixed(2)}</b> m`:'')+
    (semZ? `<br><span style="color:#e0a">${semZ} fora do MDT (sem cota)</span>`:'')+
    (S.cot.ativo? '<br><span style="color:var(--amber)">Coleta ativa</span>':'');
}

/* camada de pré-visualização no mapa */
function cotRedraw(){
  if(!S.cot.camadaPrev){ S.cot.camadaPrev=L2.layerGroup().addTo(map); }
  S.cot.camadaPrev.clearLayers();
  const rotular=(document.getElementById('cotRot')||{}).checked;
  const dec=+((document.getElementById('cotDec')||{}).value ?? 2);
  S.cot.pts.forEach((p,i)=>{
    const cor=isNaN(p.z)? '#e05252' : '#f5a524';
    L2.circleMarker([p.lat,p.lng],{radius:5,color:'#fff',weight:1.5,
      fillColor:cor,fillOpacity:1}).addTo(S.cot.camadaPrev);
    if(rotular){
      const txt=isNaN(p.z)? '—' : p.z.toFixed(dec);
      L2.marker([p.lat,p.lng],{interactive:false, icon:L2.divIcon({className:'',
        html:`<div style="transform:translate(9px,-9px);white-space:nowrap;font:600 11px/1.1 var(--mono,monospace);
              color:#fff;text-shadow:0 0 3px #000,0 0 3px #000,0 0 3px #000">${txt}</div>`,
        iconSize:[0,0]})}).addTo(S.cot.camadaPrev);
    }
  });
}

/* clique no mapa em modo "cotado" */
function cotClick(latlng){
  const r=S.rasters.find(rr=>String(rr.id)===document.getElementById('cotSurf').value);
  if(!r){ toast('Selecione a superfície de referência'); return; }
  const c=fromWGS(S.workCRS, latlng.lng, latlng.lat);
  const z=sampleZbil(r.d, c[0], c[1]);
  S.cot.pts.push({lat:latlng.lat, lng:latlng.lng, E:c[0], N:c[1], z, surf:r.name});
  cotRedraw(); cotOut();
  if(isNaN(z)) toast('Ponto fora da superfície — registrado sem cota');
}

function cotToggle(){
  S.cot.ativo=!S.cot.ativo;
  const b=document.getElementById('btnCotColeta');
  if(S.cot.ativo){
    if(!S.rasters.length){ S.cot.ativo=false; toast('Carregue ou gere uma superfície primeiro'); return; }
    S.tool='cotado';
    if(b){ b.textContent='⏹ Encerrar coleta'; b.classList.add('on'); }
    try{ map.getContainer().style.cursor='crosshair'; }catch(e){}
    toast('Coleta ativa — toque no mapa para cotar');
  } else {
    if(S.tool==='cotado') S.tool=null;
    if(b){ b.textContent='🎯 Ativar coleta'; b.classList.remove('on'); }
    try{ map.getContainer().style.cursor=''; }catch(e){}
  }
  cotOut();
}

function cotUndo(){
  if(!S.cot.pts.length){ toast('Nada a desfazer'); return; }
  S.cot.pts.pop(); cotRedraw(); cotOut();
}
function cotClear(){
  if(!S.cot.pts.length) return;
  if(!confirm(`Descartar os ${S.cot.pts.length} pontos coletados?`)) return;
  S.cot.pts=[]; cotRedraw(); cotOut();
}

/* gera a camada de pontos com as cotas */
function cotLayer(){
  if(!S.cot.pts.length){ toast('Colete ao menos um ponto'); return; }
  const dec=+((document.getElementById('cotDec')||{}).value ?? 2);
  const pref=((document.getElementById('cotPref')||{}).value||'P').trim()||'P';
  const source=S.rasters.find(r=>String(r.id)===document.getElementById('cotSurf').value);
  const surf=source?.name||'MDT';
  const feats=S.cot.pts.map((p,i)=>{
    // formato do app: geom = array de coordenadas, zg = array de cotas
    const f={ geom:[[p.E,p.N]], multi:false,
      props:{ ID:`${pref}${String(i+1).padStart(3,'0')}`,
              COTA: isNaN(p.z)? null : +p.z.toFixed(dec),
              E:+p.E.toFixed(3), N:+p.N.toFixed(3) } };
    if(!isNaN(p.z)) f.zg=[+p.z.toFixed(dec)];
    return f;
  });
  addLayer({undo:true,sourceLayer:source,
    name:`Pontos cotados — ${surf}`.slice(0,60),
    gtype:'point', crs:S.workCRS, features:feats,
    fields:[{name:'ID',type:'C',length:12},
            {name:'COTA',type:'N',length:12,decimal:dec},
            {name:'E',type:'N',length:14,decimal:3},
            {name:'N',type:'N',length:14,decimal:3}],
    color:'#f5a524',
    labelField:'COTA',                       // já nasce rotulada pela cota
    lbl:{size:8, dec:dec, halo:'#ffffff', haloW:1.4, place:'offset', dx:8, dy:-8, unique:false}});
  refreshUI();
  const n=feats.length, semZ=feats.filter(f=>f.props.COTA===null).length;
  toast(`✅ ${n} ponto(s) cotado(s)`+(semZ?` · ${semZ} sem cota`:''));
  // encerra a coleta e limpa a pré-visualização
  if(S.cot.ativo) cotToggle();
  S.cot.pts=[]; cotRedraw(); cotOut();
}

function bindCotPanel(){
  const on=(id,ev,fn)=>{ const e=document.getElementById(id); if(e) e[ev]=fn; };
  on('btnCotColeta','onclick',cotToggle);
  on('btnCotUndo','onclick',cotUndo);
  on('btnCotClear','onclick',cotClear);
  on('btnCotLayer','onclick',cotLayer);
  on('cotRot','onchange',cotRedraw);
  on('cotDec','onchange',cotRedraw);
}

function bindGeoPanel(){
  const s=document.getElementById('tinLayer'); if(s) s.onchange=()=>{tinFields();refreshTinClip();tinAtualizaModoLimite();};
  const lm=document.getElementById('tinLimitMode'); if(lm) lm.onchange=tinAtualizaModoLimite;
  const lc=document.getElementById('tinClip'); if(lc) lc.onchange=tinAtualizaModoLimite;
  const b=document.getElementById('btnTIN'); if(b) b.onclick=runTIN;
  const bi=document.getElementById('btnTinInterMdt'); if(bi) bi.onclick=runTinInterMdt;
  {
    /* na malha TIN não existe célula (fig. 3 do usuário) — o campo só vale
       para o formato raster */
    const tf=document.getElementById('tinFormato'), cw=document.getElementById('tinCSwrap');
    const sync=()=>{
      if(typeof window.tinDefineModo==='function') window.tinDefineModo(tf&&tf.value);
      else if(cw) cw.style.display=(tf&&tf.value==='raster')?'':'none';
    };
    if(tf){ tf.addEventListener('change',sync); sync(); }
  }
  {
    const bg=document.getElementById('lidarModal');
    const bx=document.getElementById('lidarClose');
    const br=document.getElementById('btnLidarRun');
    if(bx)bx.onclick=()=>bg.classList.remove('on');
    if(bg)bg.onclick=e=>{if(e.target===bg)bg.classList.remove('on');};
    if(br)br.onclick=lidarImporta;
    const fi=document.getElementById('lidarFile');
    const bf=document.getElementById('btnLidarFile');
    /* o tema esconde TODO input[type=file] (display:none) — sem este botão a
       janela de escolher arquivo nunca abria */
    if(bf&&fi)bf.onclick=()=>fi.click();
    const sr=document.getElementById('lidarSemRe');
    if(sr)sr.onchange=()=>{
      const on=sr.checked;
      const e1=document.getElementById('lidarEsp'), e2=document.getElementById('lidarMet');
      if(e1)e1.disabled=on; if(e2)e2.disabled=on;
    };
    if(fi)fi.onchange=()=>{
      const info=document.getElementById('lidarInfo'),f=fi.files&&fi.files[0];
      const nm=document.getElementById('lidarFileNome');
      if(nm)nm.textContent=f?f.name:'nenhum arquivo escolhido';
      if(info&&f)info.textContent=f.name+' · '+(f.size/1048576).toFixed(1)+' MB — '+
        (/\.(obj|ply|stl)$/i.test(f.name)?'malha: será importada como Superfície TIN.':'ajuste o espaçamento e importe.');
    };
  }
  const pd=document.getElementById('btnPilhaDesenhar'); if(pd) pd.onclick=pilhaDesenharSaia;
  const pa=document.getElementById('btnPilhaAtualizar'); if(pa) pa.onclick=refreshPilhaPanel;
  const pv=document.getElementById('btnPilhaVolume'); if(pv) pv.onclick=pilhaCalcularVolume;
  {
    const be=document.getElementById('btnTinExtrai');
    const em=document.getElementById('tinExtrModo'), ec=document.getElementById('tinExtrContainers');
    const syncExtrModo=()=>{ if(ec)ec.style.display=(em&&em.value==='containers')?'':'none';
      if(be)be.innerHTML=(em&&em.value==='containers')?'📦 Reconhecer e contar contêineres':'🧊 Extrair sólidos individuais'; };
    if(be)be.onclick=tinExtraiSolidosUI;
    if(em){em.onchange=syncExtrModo;syncExtrModo();}
    const st=document.getElementById('tinExtrTopo'); if(st)st.onchange=refreshExtracaoSolidosPanel;
    const sb=document.getElementById('tinExtrBase'); if(sb)sb.onchange=refreshExtracaoSolidosPanel;
    const sa=document.getElementById('tinContArea');
    if(sa)sa.onchange=()=>{const L=S.layers.find(l=>String(l.id)===String(sa.value));
      const rb=document.getElementById('tinContRaioBox');if(rb)rb.style.display=L&&L.gtype==='line'?'':'none';};
    const bd=document.getElementById('btnTinContDesenha');if(bd)bd.onclick=tinContBuscaDesenha;
    const bc=document.getElementById('btnTinContConclui');if(bc)bc.onclick=tinContBuscaFinaliza;
    const bl=document.getElementById('btnTinContLimpa');if(bl)bl.onclick=tinContBuscaLimpa;
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.tool==='contBusca'){
      e.preventDefault();tinContBuscaLimpa();toast('Desenho da busca temporária cancelado');
    }});
  }
}

/* ---------- Extração de crista e pé diretamente do MDT ----------
   Extrai a fronteira das faixas íngremes e classifica seus dois lados:
   terreno alto/plano = crista; terreno baixo/plano = pé. O Z original do
   MDT é preservado em cada vértice, tornando o resultado uma breakline 3D. */
function cristaPeRasterAtual(){
  if(S.selRaster&&(S.rasters||[]).includes(S.selRaster)&&S.selRaster.d)return S.selRaster;
  const r=(S.rasters||[]).find(q=>String(q.id)===String(S.topoRasterId));
  return r&&r.d?r:(S.rasters||[]).find(q=>q&&q.d&&q.d.z)||null;
}
function cristaPeSlope(d,suaviza){
  const n=d.nc*d.nr,o=new Float32Array(n);o.fill(NaN);
  const dx=Math.abs(d.cs||1),dy=Math.abs(d.csy||d.cs||1),z=d.z,nc=d.nc,nr=d.nr;
  const v=(r,c,f)=>{const q=z[r*nc+c];return Number.isFinite(q)?q:f;};
  for(let r=1;r<nr-1;r++)for(let c=1;c<nc-1;c++){
    const k=r*nc+c,zc=z[k];if(!Number.isFinite(zc))continue;
    const gx=(v(r,c+1,zc)-v(r,c-1,zc))/(2*dx),gy=(v(r-1,c,zc)-v(r+1,c,zc))/(2*dy);
    o[k]=Math.atan(Math.hypot(gx,gy))*180/Math.PI;
  }
  if(!suaviza)return o;
  // Filtro separável 5×5 apenas no campo de declividade. Reduz os anéis
  // espúrios de 1–2 pixels sem deslocar nem arredondar a linha extraída.
  const tmp=new Float32Array(n),sm=new Float32Array(n);tmp.fill(NaN);sm.fill(NaN);
  for(let r=0;r<nr;r++)for(let c=0;c<nc;c++){let s=0,w=0;
    for(let dc=-2;dc<=2;dc++){const cc=c+dc;if(cc<0||cc>=nc)continue;const q=o[r*nc+cc];if(Number.isFinite(q)){s+=q;w++;}}
    if(w>=3)tmp[r*nc+c]=s/w;
  }
  for(let r=0;r<nr;r++)for(let c=0;c<nc;c++){let s=0,w=0;
    for(let dr=-2;dr<=2;dr++){const rr=r+dr;if(rr<0||rr>=nr)continue;const q=tmp[rr*nc+c];if(Number.isFinite(q)){s+=q;w++;}}
    if(w>=3)sm[r*nc+c]=s/w;
  }
  return sm;
}
function cristaPeIsoSegmentos(d,a,nivel){
  const seg=[],nc=d.nc,nr=d.nr;
  const lerp=(p,q,vp,vq)=>{const t=Math.max(0,Math.min(1,(nivel-vp)/((vq-vp)||1e-12)));
    return[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];};
  for(let r=1;r<nr-2;r++)for(let c=1;c<nc-2;c++){
    const v=[a[r*nc+c],a[r*nc+c+1],a[(r+1)*nc+c+1],a[(r+1)*nc+c]];
    if(!v.every(Number.isFinite))continue;
    const p=[[c,r],[c+1,r],[c+1,r+1],[c,r+1]],x=[];
    if((v[0]>=nivel)!==(v[1]>=nivel))x.push(lerp(p[0],p[1],v[0],v[1]));
    if((v[1]>=nivel)!==(v[2]>=nivel))x.push(lerp(p[1],p[2],v[1],v[2]));
    if((v[2]>=nivel)!==(v[3]>=nivel))x.push(lerp(p[2],p[3],v[2],v[3]));
    if((v[3]>=nivel)!==(v[0]>=nivel))x.push(lerp(p[3],p[0],v[3],v[0]));
    if(x.length===2)seg.push([x[0],x[1]]);
    else if(x.length===4){const m=(v[0]+v[1]+v[2]+v[3])/4;
      if(m>=nivel)seg.push([x[0],x[3]],[x[1],x[2]]);else seg.push([x[0],x[1]],[x[2],x[3]]);
    }
  }return seg;
}
function cristaPeCostura(seg){
  const key=p=>Math.round(p[0]*1000)+','+Math.round(p[1]*1000),adj=new Map(),use=new Uint8Array(seg.length);
  seg.forEach((s,i)=>s.forEach((p,e)=>{const k=key(p),v=adj.get(k)||[];v.push([i,e]);adj.set(k,v);}));
  const linhas=[],cresce=(pts)=>{
    let k=key(pts[pts.length-1]);
    for(let guard=0;guard<seg.length;guard++){const q=(adj.get(k)||[]).find(e=>!use[e[0]]);if(!q)break;
      const s=seg[q[0]],lado=key(s[0])===k?0:1;use[q[0]]=1;pts.push(s[1-lado]);k=key(pts[pts.length-1]);
      if(k===key(pts[0]))break;
    }
  };
  for(let i=0;i<seg.length;i++)if(!use[i]){use[i]=1;const p=[seg[i][0],seg[i][1]];
    cresce(p);p.reverse();cresce(p);p.reverse();if(p.length>2)linhas.push(p);}
  return linhas;
}
function cristaPeWorld(d,p){
  const dy=Math.abs(d.csy||d.cs||1);
  return[d.xll+(p[0]+.5)*d.cs,d.yll+(d.nr-.5-p[1])*dy];
}
function cristaPeSampleGrade(d,a,x,y){
  const dy=Math.abs(d.csy||d.cs||1),c=Math.round((x-d.xll)/d.cs-.5),r=Math.round((d.nr-.5)-(y-d.yll)/dy);
  return r<0||c<0||r>=d.nr||c>=d.nc?NaN:a[r*d.nc+c];
}
function cristaPeComprimento(p){let n=0;for(let i=1;i<p.length;i++)n+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);return n;}
function cristaPeSimplifica(p,tol){
  if(p.length<4||!(tol>0))return p;
  const rec=(a,b,out)=>{const A=p[a],B=p[b],dx=B[0]-A[0],dy=B[1]-A[1],dd=dx*dx+dy*dy||1;let im=-1,dm=0;
    for(let i=a+1;i<b;i++){const q=p[i],t=Math.max(0,Math.min(1,((q[0]-A[0])*dx+(q[1]-A[1])*dy)/dd));
      const v=Math.hypot(q[0]-A[0]-t*dx,q[1]-A[1]-t*dy);if(v>dm){dm=v;im=i;}}
    if(dm>tol){rec(a,im,out);out.pop();rec(im,b,out);}else out.push(A,B);};
  const o=[];rec(0,p.length-1,o);return o.filter((q,i)=>!i||q[0]!==o[i-1][0]||q[1]!==o[i-1][1]);
}
function cristaPeTipoLocal(d,slope,p,i){
  const cel=Math.max(Math.abs(d.cs||1),Math.abs(d.csy||d.cs||1));
  const ia=Math.max(0,i-2),ib=Math.min(p.length-1,i+2),a=p[ia],b=p[ib],dx=b[0]-a[0],dy=b[1]-a[1],ln=Math.hypot(dx,dy);
  if(!ln)return null;
  const nx=-dy/ln,ny=dx/ln,q=p[i];let cr=0,pe=0;
  // A largura aparente do talude muda com a resolução. Uma única distância
  // podia cair dentro da própria rampa nos dois lados e inverter a classe.
  // A votação em três escalas reconhece qual lado é alto/plano e qual é
  // baixo/plano, separando a metade-crista da metade-pé no mesmo contorno.
  [3,5,8].forEach(mult=>{
    const passo=cel*mult,A=[q[0]+nx*passo,q[1]+ny*passo],B=[q[0]-nx*passo,q[1]-ny*passo];
    const sA=cristaPeSampleGrade(d,slope,A[0],A[1]),sB=cristaPeSampleGrade(d,slope,B[0],B[1]);
    const zA=sampleZbil(d,A[0],A[1]),zB=sampleZbil(d,B[0],B[1]);
    if(![sA,sB,zA,zB].every(Number.isFinite)||Math.abs(sA-sB)<.12||Math.abs(zA-zB)<.02)return;
    const ladoAltoA=zA>zB,altoPlano=ladoAltoA?sA<sB:sB<sA;
    altoPlano?cr++:pe++;
  });
  if(!cr&&!pe)return null;
  return cr>=pe?'Crista':'Pé';
}
function cristaPeClassifica(d,slope,p){
  let cr=0,pe=0;const salto=Math.max(1,Math.floor(p.length/40));
  for(let i=0;i<p.length;i+=salto){const t=cristaPeTipoLocal(d,slope,p,i);if(t==='Crista')cr++;else if(t==='Pé')pe++;}
  return cr>=pe?'Crista':'Pé';
}
function cristaPeSepara(d,slope,p){
  if(p.length<3)return[];
  let lab=p.map((q,i)=>cristaPeTipoLocal(d,slope,p,i));
  // Completa pontos ambíguos pela classe válida mais próxima.
  let last=null;for(let i=0;i<lab.length;i++){if(lab[i])last=lab[i];else if(last)lab[i]=last;}
  last=null;for(let i=lab.length-1;i>=0;i--){if(lab[i])last=lab[i];else if(last)lab[i]=last;}
  if(!lab.some(Boolean))lab.fill(cristaPeClassifica(d,slope,p));
  // Votação local evita alternância crista/pé causada por um único pixel.
  const lim=lab.slice();for(let i=0;i<lab.length;i++){let cr=0,pe=0;
    for(let j=Math.max(0,i-3);j<=Math.min(lab.length-1,i+3);j++)lab[j]==='Crista'?cr++:pe++;
    lim[i]=cr>=pe?'Crista':'Pé';
  }lab=lim;
  const out=[];let ini=0;
  for(let i=1;i<=p.length;i++)if(i===p.length||lab[i]!==lab[ini]){
    const a=Math.max(0,ini-(ini?1:0)),q=p.slice(a,i);if(q.length>=2)out.push({tipo:lab[ini],pts:q});ini=i;
  }
  return out;
}
function cristaPeExtrair(r,limiar,minComp,suaviza){
  const d=r.d,slope=cristaPeSlope(d,suaviza),linhas=cristaPeCostura(cristaPeIsoSegmentos(d,slope,limiar));
  const out={Crista:[],Pé:[]},tol=Math.max(Math.abs(d.cs||1),Math.abs(d.csy||d.cs||1))*.18;
  linhas.forEach(g=>{const densa=g.map(q=>cristaPeWorld(d,q));
    cristaPeSepara(d,slope,densa).forEach(sec=>{const p=cristaPeSimplifica(sec.pts,tol),comp=cristaPeComprimento(p);if(comp<minComp)return;
      const tipo=sec.tipo,zg=p.map(q=>sampleZbil(d,q[0],q[1])),zs=zg.filter(Number.isFinite);if(zs.length<2)return;
      const zm=zs.reduce((a,b)=>a+b,0)/zs.length;
      out[tipo].push({geom:p,multi:false,zg,props:{TIPO:tipo,COTA_MED:+zm.toFixed(3),COMP_M:+comp.toFixed(2),LIMIAR_G:+limiar,FONTE:r.name}});
    });
  });return out;
}
function abreCristaPe(){
  let bg=document.getElementById('cristaPeModal');
  if(!bg){bg=document.createElement('div');bg.id='cristaPeModal';bg.className='modal-bg';
    bg.innerHTML='<div class="modal" style="width:min(620px,96vw)"><div class="modal-h"><b>Extrair cristas e pés do MDT</b><div style="flex:1"></div><button class="tbtn" id="cpX">✕</button></div>'+
      '<div class="modal-b"><label class="field">MDT de trabalho</label><select id="cpRaster" class="inp"></select>'+
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div><label class="field">Limiar de declividade (graus)</label><input id="cpLim" type="number" min="1" max="89" value="28"></div>'+
      '<div><label class="field">Comprimento mínimo (m)</label><input id="cpMin" class="inp" type="number" min="0" value="10"></div></div>'+
      '<label style="display:flex;gap:9px;align-items:center;margin:12px 0"><input id="cpSuave" type="checkbox" checked> Filtrar ruído de uma célula sem suavizar a geometria final</label>'+
      '<div class="hint">O lado alto da faixa íngreme vira <b>crista</b>; o lado baixo vira <b>pé</b>. As cotas originais do MDT são preservadas em cada vértice.</div>'+
      '<button id="cpRun" class="tbtn" style="width:100%;justify-content:center;margin-top:14px;background:var(--amber);color:#1a1206;font-weight:700">Extrair crista e pé</button><div id="cpOut" class="hout" style="margin-top:10px">Selecione o MDT e execute.</div></div></div>';
    document.body.appendChild(bg);bg.querySelector('#cpX').onclick=()=>bg.classList.remove('on');
    bg.addEventListener('mousedown',e=>{if(e.target===bg)bg.classList.remove('on');});
    bg.querySelector('#cpRun').onclick=()=>{const r=(S.rasters||[]).find(q=>String(q.id)===String(bg.querySelector('#cpRaster').value));
      if(!r||!r.d){toast('Selecione um MDT válido');return;}const lim=+bg.querySelector('#cpLim').value||28,min=Math.max(0,+bg.querySelector('#cpMin').value||0);
      const outEl=bg.querySelector('#cpOut'),bt=bg.querySelector('#cpRun');bt.disabled=true;outEl.textContent='Analisando a grade nativa do MDT…';
      setTimeout(()=>{try{const res=cristaPeExtrair(r,lim,min,bg.querySelector('#cpSuave').checked);
        const fields=[{name:'TIPO',type:'C',length:12,decimal:0},{name:'COTA_MED',type:'N',length:14,decimal:3},{name:'COMP_M',type:'N',length:14,decimal:2},{name:'LIMIAR_G',type:'N',length:8,decimal:1},{name:'FONTE',type:'C',length:60,decimal:0}];
        // Uma nova execução substitui somente os produtos anteriores deste MDT.
        // Assim não ficam cristas/pés antigos sobrepostos parecendo uma só camada.
        const nomes=new Set(['Cristas — '+r.name,'Pés — '+r.name]);
        S.layers.filter(L=>nomes.has(L.name)).forEach(L=>{try{if(L.llayer)map.removeLayer(L.llayer);}catch(e){}});
        S.layers=S.layers.filter(L=>!nomes.has(L.name));
        if(res.Crista.length){const L=addLayer({undo:true,sourceLayer:r,name:'Cristas — '+r.name,gtype:'line',crs:S.workCRS,features:res.Crista,fields,color:'#e76f51'});L.weight=3;L.groupId=r.groupId||null;}
        if(res.Pé.length){const L=addLayer({undo:true,sourceLayer:r,name:'Pés — '+r.name,gtype:'line',crs:S.workCRS,features:res.Pé,fields,color:'#277da1'});L.weight=3;L.groupId=r.groupId||null;}
        refreshUI();zApply();outEl.innerHTML='<b>'+res.Crista.length+'</b> crista(s) e <b>'+res.Pé.length+'</b> pé(s) gerados em 3D.';
        toast('Crista e pé extraídos — linhas prontas para a triangulação');
      }catch(e){console.error(e);outEl.textContent='Falha: '+e.message;toast('Falha na extração de crista e pé');}finally{bt.disabled=false;}},40);
    };
  }
  const sel=bg.querySelector('#cpRaster'),atual=cristaPeRasterAtual();
  sel.innerHTML=(S.rasters||[]).filter(r=>r&&r.d&&r.d.z).map(r=>'<option value="'+r.id+'">'+esc(r.name)+' — '+r.d.nc+'×'+r.d.nr+'</option>').join('');
  if(atual)sel.value=String(atual.id);bg.classList.add('on');
}

S.prof={buf:[], line:null, result:null, hist:[]};
function sampleZbil(d,x,y){ // bilinear nos centros de célula
  /* superfície triangulada: amostra o triângulo exato (estilo Surpac),
     a grade fica só para exibição */
  if(d&&d.tin)return tinSampleZ(d.tin,x,y);
  const gc=(x-d.xll)/d.cs-0.5, gr=(d.nr-0.5)-(y-d.yll)/(d.csy||d.cs);
  const c0=Math.floor(gc), r0=Math.floor(gr);
  if(c0<-1||r0<-1||c0>d.nc-1||r0>d.nr-1) return NaN;
  const fx=gc-c0, fy=gr-r0;
  const g=(rr,cc)=>{ rr=Math.max(0,Math.min(d.nr-1,rr)); cc=Math.max(0,Math.min(d.nc-1,cc));
    return d.z[rr*d.nc+cc]; };
  const v00=g(r0,c0), v01=g(r0,c0+1), v10=g(r0+1,c0), v11=g(r0+1,c0+1);
  let sw=0, sv=0;
  [[v00,(1-fx)*(1-fy)],[v01,fx*(1-fy)],[v10,(1-fx)*fy],[v11,fx*fy]].forEach(([v,w])=>{
    if(!isNaN(v)){ sv+=v*w; sw+=w; } });
  return sw>0.05 ? sv/sw : NaN;
}
function cava2CotaMdt(d,x,y){
  if(d?.tin)return tinSampleZ(d.tin,x,y);
  if(!d?.z)return NaN;
  const c=Math.floor((x-d.xll)/d.cs),j=Math.floor((y-d.yll)/(d.csy||d.cs));
  if(c<0||c>=d.nc||j<0||j>=d.nr||!Number.isFinite(d.z[(d.nr-1-j)*d.nc+c]))return NaN;
  return sampleZbil(d,x,y);
}
function sampleZnear(d,x,y){ // cota CRUA da célula (sem interpolação)
  if(d&&d.tin)return tinSampleZ(d.tin,x,y);
  const c=Math.round((x-d.xll)/d.cs-0.5), r=Math.round((d.nr-0.5)-(y-d.yll)/d.cs);
  if(c<0||r<0||c>d.nc-1||r>d.nr-1) return NaN;
  const v=d.z[r*d.nc+c];
  return isNaN(v)? NaN : v;
}
function sampleProfile(ptsCRS, rasters, step, method){
  // ptsCRS: [[E,N],...] no CRS de trabalho
  const dist=[0]; for(let i=1;i<ptsCRS.length;i++)
    dist.push(dist[i-1]+Math.hypot(ptsCRS[i][0]-ptsCRS[i-1][0],ptsCRS[i][1]-ptsCRS[i-1][1]));
  const total=dist[dist.length-1];
  if(total<=0) return null;
  const n=Math.max(2,Math.ceil(total/step)+1);
  const xs=[], pts=[];
  for(let i=0;i<n;i++){
    const t=Math.min(total, i*step);
    // localizar segmento
    let j=1; while(j<dist.length-1 && dist[j]<t) j++;
    const f=(t-dist[j-1])/((dist[j]-dist[j-1])||1);
    const x=ptsCRS[j-1][0]+f*(ptsCRS[j][0]-ptsCRS[j-1][0]);
    const y=ptsCRS[j-1][1]+f*(ptsCRS[j][1]-ptsCRS[j-1][1]);
    xs.push(t); pts.push([x,y]);
  }
  const smp = (method==='near') ? sampleZnear : sampleZbil;
  const series=rasters.map(r=>({name:r.name, z:pts.map(pt=>smp(r.d,pt[0],pt[1]))}));
  return {dist:xs, total, series, pts, method:method||'bilinear'};
}
/* Nome do perfil e rótulos das extremidades.
   "A"            -> título "Perfil A – A′",   pontas A e A′
   "Talude Norte" -> título "Talude Norte",    pontas T e T′  */
function profNome(){
  const e=document.getElementById('prName');
  const v=(e && e.value.trim()) || 'A';
  return v;
}
/* Convenção de seção A – a : MAIÚSCULA na origem, minúscula na extremidade.
   Aceita o que o usuário digitar em qualquer caixa e normaliza o par.        */
function profRotulos(nome){
  const n=(nome||profNome()).trim();
  if(/^[A-Za-z0-9]{1,3}$/.test(n)){
    const A=n.toUpperCase(), a=n.toLowerCase();
    return {a:A, b:a, titulo:`Perfil ${A} – ${a}`};
  }
  const ini=n[0]||'A';
  return {a:ini.toUpperCase(), b:ini.toLowerCase(), titulo:n};
}
/* RÓTULOS POR VÉRTICE.
   Convenção de desenho: uma RETA (2 pontos) tem as pontas A e a — o clássico
   "A–a". Uma poligonal com mais pontos recebe UMA LETRA POR VÉRTICE, em
   sequência a partir da letra do perfil: A, B, C, D, E — assim cada mudança
   de direção fica identificada na planta e no gráfico. */
function profRotulosVertices(nome,n){
  const R=profRotulos(nome);
  if(!(n>2)) return [R.a,R.b];
  const nm=String(nome||profNome()).trim();
  const base=(R.a||'A').toUpperCase();
  const cod=base.charCodeAt(0);
  /* Nome curto (A, B, P1…) segue o alfabeto: A, B, C, D, E.
     Nome por extenso ("Talude Norte") NÃO vira T, U, V — as letras seguintes
     não teriam relação com o nome; usa-se a inicial numerada: T1, T2, T3. */
  const alfabetico=/^[A-Za-z]$/.test(nm);
  const letra=i=>{
    if(!alfabetico||cod<65||cod>90) return base+(i+1);
    const v=cod-65+i;
    return v<26 ? String.fromCharCode(65+v)
                : String.fromCharCode(65+(v%26))+(Math.floor(v/26)+1);
  };
  return Array.from({length:n},(_,i)=>letra(i));
}
/* Título coerente com a quantidade de vértices: reta = "Perfil A – a";
   poligonal = "Perfil A – E" (primeira e última letras). */
function profTituloVertices(nome,n){
  const R=profRotulos(nome), V=profRotulosVertices(nome,n);
  if(!(n>2)) return R.titulo;
  if(/^[A-Za-z0-9]{1,3}$/.test(String(nome||profNome()).trim()))
    return `Perfil ${V[0]} – ${V[V.length-1]}`;
  return R.titulo;
}
const profAlturaCabecalho=24;
function profDesenhaCabecalho(ctx,titulo,largura){
  ctx.save();
  ctx.font='600 16px Signika, sans-serif';ctx.fillStyle='#111';ctx.textAlign='center';
  ctx.fillText(titulo,largura/2,17,largura-32);
  ctx.restore();
}
function profTituloGrafico(prof){
  const eixo=S.prof?.savedAxis;
  if(eixo?.result===prof&&S.layers.includes(eixo.layer)&&eixo.layer.features.includes(eixo.feature))return eixo.layer.name;
  return prof.layerTitle || prof.axisDecor?.titulo || profTituloVertices(prof.nome,prof.vertDist?.length||2);
}
/* Distância acumulada de cada vértice ao longo do eixo (para marcar as
   letras no gráfico exatamente onde a linha muda de direção). */
function profDistVertices(pts){
  if(!Array.isArray(pts)||pts.length<2) return [];
  const d=[0];
  for(let i=1;i<pts.length;i++)
    d.push(d[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
  return d;
}
/* próxima letra ainda não usada nos perfis já gerados nesta sessão */
function profProximaLetra(){
  const usados=new Set((S.prof.hist||[]).map(h=>h.toUpperCase()));
  for(let i=0;i<26;i++){ const c=String.fromCharCode(65+i); if(!usados.has(c)) return c; }
  return 'A'+((S.prof.hist||[]).length+1);
}

const PROF_CORES=['#b3781a','#2b6cb0','#c53030','#2f855a','#6b46c1','#0f8b8d','#d97706'];
// Cada decoração pertence a uma feição. Os valores são calculados no sentido do traçado.
function profPartesDoEixo(f){
  return Array.isArray(f.geom?.[0]?.[0])?f.geom:[f.geom||[]];
}
function profChaveDaGeometria(L,f){
  const texto=JSON.stringify([L.crs,f.geom]);let hash=2166136261;
  for(let i=0;i<texto.length;i++)hash=Math.imul(hash^texto.charCodeAt(i),16777619);
  return texto.length+':'+(hash>>>0);
}
function profCoordenadasMetricas(L,partes){
  const origem=L.crs||S.workCRS;
  try{
    const def=proj4(origem).oProj;
    if(!['longlat','latlong','merc'].includes(def.projName)){
      const m=Number(def.to_meter||1);
      return partes.map(p=>p.map(v=>[v[0]*m,v[1]*m]));
    }
    const primeiro=partes.find(p=>p.length)?.[0];
    if(!primeiro)return [];
    const ll=proj4(origem,'EPSG:4326',primeiro.slice(0,2));
    const zona=Math.max(1,Math.min(60,Math.floor((ll[0]+180)/6)+1));
    const conv=proj4(origem,'+proj=utm +zone='+zona+(ll[1]<0?' +south':'')+' +datum=WGS84 +units=m +no_defs');
    return partes.map(p=>p.map(v=>conv.forward(v.slice(0,2))));
  }catch{return partes.map(p=>p.map(()=>[NaN,NaN]));}
}
function profCotaNaEstacao(dist,z,s){
  if(!Number.isFinite(s)||!dist?.length||!z)return null;
  let lo=0,hi=dist.length;
  while(lo<hi){const m=Math.floor((lo+hi)/2);if(dist[m]<s)lo=m+1;else hi=m;}
  const tol=Math.max(1e-8,1e-12*Math.abs(s));
  const i=lo<dist.length&&Math.abs(dist[lo]-s)<=tol?lo:lo&&Math.abs(dist[lo-1]-s)<=tol?lo-1:-1;
  if(i>=0)return Number.isFinite(z[i])?z[i]:null;
  if(!lo||lo>=dist.length||!Number.isFinite(z[lo-1])||!Number.isFinite(z[lo]))return null;
  return z[lo-1]+(z[lo]-z[lo-1])*(s-dist[lo-1])/(dist[lo]-dist[lo-1]);
}
function profIdSerie(sr,i){return 'serie:'+(sr.sourceKey||i);}
function profFontePadrao(f){const s=f.profileChart?.series;return s?.length?profIdSerie(s[0],0):'eixo';}
function profCotasDaDecoracao(L,f,cfg,partes){
  const origem=cfg.fonte||profFontePadrao(f),g=f.profileChart;
  if(origem==='eixo'){
    const aninhado=Array.isArray(f.geom?.[0]?.[0]);
    return partes.flatMap((p,k)=>p.map((xy,i)=>{
      const z=(aninhado?f.zg?.[k]:f.zg)?.[i];return Number.isFinite(z)?z:Number.isFinite(xy[2])?xy[2]:null;
    }));
  }
  if(origem.startsWith('raster:')){
    const r=cfg.raster;
    return r&&origem==='raster:'+r.id&&r.geometria===profChaveDaGeometria(L,f)?r.cotas:[];
  }
  const sr=g?.series?.find((s,i)=>profIdSerie(s,i)===origem)||
    (/^serie:\d+$/.test(origem)?g?.series?.[Number(origem.slice(6))]:null);
  if(!sr||partes.length!==1||g.vertDist?.length!==partes[0].length||
      (g.axisSignature||cfg.geometria)&& (g.axisSignature||cfg.geometria)!==profChaveDaGeometria(L,f))return [];
  return g.vertDist.map(s=>profCotaNaEstacao(g.dist,sr.z,s));
}
function profNomeDaEstaca(nome,i,n,cfg){
  if(cfg?.extremos!==false&&i===0)return 'Início '+nome;
  if(cfg?.extremos!==false&&i===n-1)return 'Fim '+nome;
  return nome;
}
function profDadosDecoracao(L,f,cfg=f.profileDecor){
  const partes=profPartesDoEixo(f),nomes=profNomesDosVertices(f,partes.reduce((n,p)=>n+p.length,0),cfg);
  const metros=profCoordenadasMetricas(L,partes);
  const cotas=cfg.z||cfg.percentual||cfg.graus||cfg.desnivel?profCotasDaDecoracao(L,f,cfg,partes):[];
  const casas=Number.isInteger(cfg.casas)&&cfg.casas>=0&&cfg.casas<=GeoMineNumberFormat.MAX?cfg.casas:GeoMineNumberFormat.decimals(L);
  const num=v=>GeoMineNumberFormat.format(v,casas);
  const estacas=nomes.map((nome,i)=>profNomeDaEstaca(nome,i,nomes.length,cfg));
  const vertices=[],trechos=[],legenda=[];let k=0,acumulada=0;
  function vertice(i){
    return [estacas[i],cfg.z?'Z '+(Number.isFinite(cotas[i])?num(cotas[i])+' m':'—'):'',
      cfg.progressiva?'Prog. '+(Number.isFinite(acumulada)?num(acumulada)+' m':'—'):''].filter(Boolean).join('\n');
  }
  metros.forEach(p=>{
    if(p.length)vertices.push(vertice(k));
    const grupo=[];trechos.push(grupo);
    for(let j=1;j<p.length;j++){
      const de=k+j-1,ate=de+1,dx=p[j][0]-p[j-1][0],dy=p[j][1]-p[j-1][1],d=Math.hypot(dx,dy);
      const valido=Number.isFinite(d)&&d>0, dz=Number.isFinite(cotas[de])&&Number.isFinite(cotas[ate])?cotas[ate]-cotas[de]:NaN;
      const i=valido?dz/d:NaN,az=valido?(Math.atan2(dx,dy)*180/Math.PI+360)%360:NaN;
      const medida=(v,un)=>Number.isFinite(v)?num(v)+un:'—';
      const valores=[];
      if(cfg.percentual)valores.push('i '+medida(i*100,'%'));
      if(cfg.graus)valores.push('i '+medida(Math.atan(i)*180/Math.PI,'°'));
      if(cfg.azimute)valores.push('Az '+medida(Number.isFinite(az)?Number(az.toFixed(casas))%360:NaN,'°'));
      const medidas=[];
      if(cfg.comprimento)medidas.push('L '+medida(d,' m'));
      if(cfg.desnivel)medidas.push('ΔZ '+medida(dz,' m'));
      acumulada+=d;vertices.push(vertice(ate));
      const texto=[valores.join(' · '),medidas.join(' · ')].filter(Boolean).join('\n');
      const par=nomes[de]+' → '+nomes[ate];
      grupo.push([cfg.par?par:'',texto].filter(Boolean).join('\n'));
      if(texto||cfg.par)legenda.push([par,texto.replace(/\n/g,' · ')].filter(Boolean).join('   '));
    }
    k+=p.length;
  });
  return {nomes,estacas,vertices,trechos,legenda};
}
function profAfastamentoDaEstaca(texto,n,fonte,folga){
  const linhas=texto.split('\n'),largura=Math.max(...linhas.map(v=>v.length))*.30*fonte;
  return folga+Math.abs(n[0])*largura+Math.abs(n[1])*linhas.length*.57*fonte;
}
function profAnguloLegivel(dx,dy){
  let a=Math.atan2(dy,dx)*180/Math.PI;
  if(a>90)a-=180;else if(a< -90)a+=180;
  return a;
}
function profDecoraTrechosNoMapa(partes,textos,pane,css){
  const meios=[],itens=[];
  partes.forEach((parte,k)=>{
    const linha=[],dados=[];meios.push(linha);itens.push(dados);
    for(let j=1;j<parte.length;j++){
      const txt=textos[k]?.[j-1];if(!txt)continue;
      const a=map.project(parte[j-1],18),b=map.project(parte[j],18),dx=b.x-a.x,dy=b.y-a.y;
      if(!dx&&!dy)continue;
      linha.push(map.unproject(a.add(b).divideBy(2),18));dados.push({txt,angulo:profAnguloLegivel(dx,dy)});
    }
  });
  return profMarcasDosVertices(meios,(ll,k,idx,j)=>{
    const item=itens[k][j],span=document.createElement('span');
    span.textContent=item.txt;span.style.cssText=css;span.style.whiteSpace='pre';
    const afastamento=.35+.575*item.txt.split('\n').length;
    span.style.transform='translate(-50%,-50%) rotate('+item.angulo+'deg) translateY('+afastamento+'em)';
    return L2.marker(ll,{pane,interactive:false,keyboard:false,icon:L2.divIcon({className:'gm-prof-trecho',html:span,iconSize:[0,0],iconAnchor:[0,0]})});
  },true);
}
function profFolhaDecoracao(L,f){
  const cfg=f.profileDecor;
  if(!cfg?.grafico||!f.profileChart?.series?.length)return null;
  const dados=profDadosDecoracao(L,f,cfg);
  return {titulo:cfg.titulo||'',nomes:dados.estacas,
    linhas:[...(cfg.z||cfg.progressiva?dados.vertices.map((v,i)=>(dados.estacas[i]?v:dados.nomes[i]+' · '+v).replace(/\n/g,' · ')):[]),...dados.legenda]};
}
function profRodapeDecorado(ctx,folha,W,H){
  if(!folha?.linhas.length)return;
  ctx.save();ctx.strokeStyle='#c4ccd3';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(16,H+2);ctx.lineTo(W-16,H+2);ctx.stroke();
  ctx.fillStyle='#253342';ctx.font='11px Signika, sans-serif';ctx.textAlign='left';
  const largura=(W-32)/2;
  folha.linhas.forEach((texto,i)=>ctx.fillText(texto,16+(i%2)*largura,H+18+Math.floor(i/2)*16,largura-12));
  ctx.restore();
}
function profAtualizaDecoracao(L,f){
  const folha=profFolhaDecoracao(L,f),g=f.profileChart;
  if(g?.series?.length&&(folha||g.axisDecor)){
    const salvo=S.prof.savedAxis,ativo=salvo?.feature===f&&salvo.result&&salvo.result===S.prof.result;
    if(ativo){
      if(folha)salvo.result.axisDecor=folha;else delete salvo.result.axisDecor;
      drawProfChart(salvo.result,g.ve);
    }else{
      const atualizado={...g};delete atualizado.png;
      if(folha)atualizado.axisDecor=folha;else delete atualizado.axisDecor;
      f.profileChart=atualizado;profGuardaPNG(L,f);
    }
  }
  drawLayer(L);refreshUI();
  window.GeoMineSessionAutosave?.markDirty('decorações do perfil');
}

async function profLerCotasDoRaster(L,f,r,atual){
  const pts=profPartesDoEixo(f).flatMap(p=>p.map(v=>proj4(L.crs,S.workCRS,v.slice(0,2))));
  const project=S.projectId,work=S.workCRS;
  const ctx={current:()=>S.projectId===project&&S.workCRS===work&&S.layers.includes(L)&&L.features.includes(f)&&S.rasters.includes(r)&&atual()};
  const {series}=await profComFontes([r],ctx,()=>({pts}),'bilinear');
  return {cotas:series[0].z.map(z=>Number.isFinite(z)?z:null),gridSource:series[0].gridSource};
}

function profEditorDoEixo(card,L,f){
  const painel=card.querySelector('[data-prof-decor]'),bloqueado=!canEditLayer(L);
  if(!painel)return;
  const serie=f.profileChart?.series||[],rasters=(S.rasters||[]).filter(r=>r.d);
  const fontes=JSON.stringify([serie.map((sr,i)=>[profIdSerie(sr,i),sr.name]),rasters.map(r=>[r.id,r.name])]);
  const mesma=painel._feicao===f;
  if(mesma&&painel._opcoes===f.profileDecor&&painel._bloqueado===bloqueado&&painel._fontes===fontes)return;
  const verticeAnterior=mesma?painel.querySelector('[data-vert]')?.value:null;
  const nomesAbertos=mesma&&painel.querySelector('.pr-decor-nomes')?.open;
  painel._feicao=f;painel._opcoes=f.profileDecor;painel._bloqueado=bloqueado;painel._fontes=fontes;
  const corpo=painel.querySelector('[data-prof-campos]');corpo.replaceChildren();
  function montar(){
    if(!painel.open||corpo.firstElementChild)return;
    const anterior=f.profileDecor,partes=profPartesDoEixo(f),n=partes.reduce((a,p)=>a+p.length,0);
    const nomesBase=profNomesDosVertices(f,n,null);
    const cfg={extremos:true,fonte:profFontePadrao(f),...anterior,apelidos:{...anterior?.apelidos}};
    const opcoes=[...serie.map((s,i)=>[profIdSerie(s,i),'Perfil · '+s.name]),['eixo','Z da geometria'],
      ...rasters.map(r=>['raster:'+r.id,'MDT · '+r.name])];
    if(cfg.raster&&!opcoes.some(o=>o[0]==='raster:'+cfg.raster.id))opcoes.push(['raster:'+cfg.raster.id,'Cotas salvas · '+cfg.raster.nome]);
    if(/^serie:\d+$/.test(cfg.fonte)&&serie[Number(cfg.fonte.slice(6))])cfg.fonte=profIdSerie(serie[Number(cfg.fonte.slice(6))],Number(cfg.fonte.slice(6)));
    if(!opcoes.some(o=>o[0]===cfg.fonte))opcoes.push([cfg.fonte,'Fonte indisponível']);
    const campo=(key,label)=>'<label class="pr-decor-check"><input type="checkbox" data-op="'+key+'"'+(cfg[key]?' checked':'')+'>'+label+'</label>';
    corpo.innerHTML='<fieldset class="pr-decor-form"'+(bloqueado?' disabled':'')+'>'+
      '<div class="pr-decor-extremos"></div><div class="pr-decor-grupo"><b>Nos vértices</b>'+campo('z','Cota Z (m)')+
      campo('extremos','Início e fim')+campo('progressiva','Distância acumulada (m)')+'</div>'+
      '<div class="pr-decor-grupo"><b>Em cada trecho</b>'+campo('percentual','Inclinação (%)')+campo('graus','Inclinação (°)')+
      campo('azimute','Azimute (°)')+campo('comprimento','Comprimento (m)')+campo('desnivel','Desnível ΔZ (m)')+campo('par','Vértices (A → B)')+'</div>'+
      '<div class="hint">Inclinação média no sentido do traçado. Azimute a partir do norte da quadrícula.</div>'+
      '<label>Fonte das cotas<select data-fonte></select></label><label>Casas decimais<select data-casas></select></label>'+
      '<details class="pr-decor-nomes"><summary>Nomenclatura</summary><label>Nome exibido no eixo<input type="text" data-titulo maxlength="100"></label>'+
      '<label>Vértice<select data-vert></select></label><label>Nome do vértice<input type="text" data-apelido maxlength="32"></label></details>'+
      (serie.length?campo('grafico','Mostrar também no gráfico e no PNG'):'')+
      '<button type="button" class="mini pr-decor-aplicar">Aplicar ao perfil</button></fieldset>'+
      '<div class="hint pr-decor-status" role="status"></div>';
    const get=sel=>corpo.querySelector(sel),fonte=get('[data-fonte]'),casas=get('[data-casas]'),vert=get('[data-vert]'),
      apelido=get('[data-apelido]'),titulo=get('[data-titulo]'),botao=get('button'),status=get('[role=status]');
    const extremos=()=>get('.pr-decor-extremos').textContent='Início '+(cfg.apelidos[0]||nomesBase[0]||'—')+' → Fim '+(cfg.apelidos[n-1]||nomesBase[n-1]||'—');
    extremos();
    opcoes.forEach(([id,label])=>fonte.add(new Option(label,id)));fonte.value=cfg.fonte;
    casas.add(new Option('Da camada ('+GeoMineNumberFormat.decimals(L)+')',''));
    for(let d=0;d<=GeoMineNumberFormat.MAX;d++)casas.add(new Option(String(d),String(d)));
    casas.value=cfg.casas??'';
    titulo.value=cfg.titulo||'';titulo.placeholder=f.props?.PERFIL||f.profileAxisName||'Perfil';
    nomesBase.forEach((nome,i)=>vert.add(new Option((i+1)+' · '+(cfg.apelidos[i]||nome),String(i))));
    const nomeAtual=()=>{apelido.value=cfg.apelidos[vert.value]||'';apelido.placeholder=nomesBase[+vert.value]||'';};
    if(verticeAnterior!=null&&vert.options[Number(verticeAnterior)])vert.value=verticeAnterior;
    if(nomesAbertos)get('.pr-decor-nomes').open=true;
    vert.onchange=nomeAtual;nomeAtual();
    apelido.oninput=()=>{
      const i=+vert.value,nome=apelido.value.trim();
      if(nome&&nome!==nomesBase[i])cfg.apelidos[i]=nome;else delete cfg.apelidos[i];
      extremos();
      if(vert.options[i])vert.options[i].text=(i+1)+' · '+(cfg.apelidos[i]||nomesBase[i]);
    };
    if(bloqueado)status.textContent='Camada bloqueada para edição.';
    botao.onclick=async()=>{
      if(!canEditLayer(L,true)||!S.layers.includes(L)||!L.features.includes(f))return;
      const geom=profChaveDaGeometria(L,f);
      const novo={...cfg,apelidos:{...cfg.apelidos},titulo:titulo.value.trim(),fonte:fonte.value,
        casas:casas.value===''?null:Number(casas.value),geometria:geom};
      corpo.querySelectorAll('[data-op]').forEach(input=>{novo[input.dataset.op]=input.checked;});
      const atual=()=>botao.isConnected&&activeLayer()===L&&L.features.includes(f)&&f.profileDecor===anterior&&canEditLayer(L)&&profChaveDaGeometria(L,f)===geom;
      try{
        get('fieldset').disabled=true;
        if(novo.fonte.startsWith('raster:')&&(novo.z||novo.percentual||novo.graus||novo.desnivel)&&
            !(novo.raster?.gridSource&&novo.raster.gridSource.kind!=='resampled'&&'raster:'+novo.raster.id===novo.fonte&&novo.raster.geometria===geom)){
          const r=rasters.find(r=>'raster:'+r.id===novo.fonte);
          if(!r||!S.rasters.includes(r))throw Error('Selecione um MDT disponível no projeto.');
          status.textContent='Lendo as cotas dos vértices…';
          const {cotas,gridSource}=await profLerCotasDoRaster(L,f,r,atual);
          if(!atual()||!S.rasters.includes(r)){
            if(botao.isConnected)status.textContent='O eixo ou o MDT mudou. Aplique novamente.';
            return;
          }
          novo.raster={id:r.id,nome:r.name,geometria:geom,cotas,gridSource};
        }
        if(!atual())return;
        if(novo.raster&&novo.fonte!=='raster:'+novo.raster.id)delete novo.raster;
        const acao={t:'profdecor',L,f,antes:anterior,depois:novo,projeto:S.projectId};
        f.profileDecor=novo;undoPush(acao);
        profAtualizaDecoracao(L,f);
        const resultado=card.querySelector('.pr-decor-status');
        if(resultado){
          const precisa=novo.z||novo.percentual||novo.graus||novo.desnivel;
          const semZ=precisa&&profCotasDaDecoracao(L,f,novo,partes).filter(Number.isFinite).length<n;
          resultado.textContent=semZ?'Aplicado. O traço (—) indica uma cota ausente na fonte escolhida.':'Decorações aplicadas ao eixo.';
        }
      }catch(e){if(botao.isConnected)status.textContent=e.message||'Falha ao aplicar as decorações.';}
      finally{if(botao.isConnected)get('fieldset').disabled=!canEditLayer(L);}
    };
  }
  painel.ontoggle=montar;montar();
}

function profEstiloPadrao(i){return {color:PROF_CORES[i%PROF_CORES.length],width:2,dash:'solid',visible:true};}
function profTracado(estilo){
  return estilo==='dash'?[9,5]:estilo==='dot'?[2,4]:estilo==='dashdot'?[9,4,2,4]:[];
}
function profAplicaEstilosGuardados(prof){
  S.prof.styles=S.prof.styles||{};
  (prof.series||[]).forEach((sr,i)=>{
    sr.sourceName=sr.sourceName||sr.name;
    const salvo=S.prof.styles[sr.sourceKey||sr.sourceName]||S.prof.styles[sr.sourceName]||{},pad=profEstiloPadrao(i);
    sr.style={...pad,...salvo,...(sr.style||{})};
    if(salvo.name)sr.name=salvo.name;
  });
}
function profAtualizaEditorEstilos(prof){
  const box=document.getElementById('prStyleBox'),list=document.getElementById('prStyleList');
  if(!box||!list)return;
  if(!prof||!prof.series||!prof.series.length){box.style.display='none';list.innerHTML='';return;}
  profAplicaEstilosGuardados(prof);box.style.display='block';
  list.innerHTML=prof.series.map((sr,i)=>{
    const s=sr.style||profEstiloPadrao(i);
    return `<div class="pr-style-row" data-i="${i}" style="display:grid;grid-template-columns:24px minmax(0,1fr) 36px 58px 82px;gap:5px;align-items:center;margin:4px 0">`+
      `<input class="pr-vis" type="checkbox" ${s.visible!==false?'checked':''} title="Mostrar ou ocultar esta linha" style="width:auto;accent-color:var(--amber)">`+
      `<input class="pr-nome" type="text" value="${esc(sr.name)}" title="Nome da linha no perfil">`+
      `<input class="pr-cor" type="color" value="${esc(s.color)}" title="Cor da linha" style="height:30px;padding:2px">`+
      `<input class="pr-peso" type="number" min="0.5" max="10" step="0.5" value="${+s.width||2}" title="Espessura da linha em pixels">`+
      `<select class="pr-traco" title="Padrão do traço"><option value="solid" ${s.dash==='solid'?'selected':''}>Sólida</option>`+
      `<option value="dash" ${s.dash==='dash'?'selected':''}>Tracejada</option>`+
      `<option value="dot" ${s.dash==='dot'?'selected':''}>Pontilhada</option>`+
      `<option value="dashdot" ${s.dash==='dashdot'?'selected':''}>Traço-ponto</option></select></div>`;
  }).join('');
  list.querySelectorAll('.pr-style-row').forEach(row=>{
    const i=+row.dataset.i,sr=prof.series[i];if(!sr)return;
    const redesenha=()=>{
      const s=sr.style||(sr.style=profEstiloPadrao(i));
      sr.name=row.querySelector('.pr-nome').value.trim()||sr.sourceName||`Linha ${i+1}`;
      s.visible=row.querySelector('.pr-vis').checked;
      s.color=row.querySelector('.pr-cor').value;
      s.width=Math.max(.5,Math.min(10,+row.querySelector('.pr-peso').value||2));
      s.dash=row.querySelector('.pr-traco').value||'solid';
      S.prof.styles=S.prof.styles||{};S.prof.styles[sr.sourceKey||sr.sourceName]={...s,name:sr.name};
      drawProfChart(prof);
    };
    row.querySelectorAll('input,select').forEach(e=>e.addEventListener(e.type==='text'?'change':'input',redesenha));
    row.querySelector('.pr-traco').addEventListener('change',redesenha);
    row.querySelector('.pr-vis').addEventListener('change',redesenha);
    row.querySelector('.pr-nome').addEventListener('change',redesenha);
  });
}

function profExageroVertical(mostrarErro=false){
  const campo=document.getElementById('prVE');
  const ve=GeoMineNumberFormat.number(campo.value.trim().replace(',','.'));
  campo.setCustomValidity(ve>0?'':'Informe um exagero vertical maior que zero.');
  if(ve>0)return ve;
  if(mostrarErro)campo.reportValidity();
  return null;
}

function drawProfChart(prof, VE=profExageroVertical(), saida){
  const previa=document.getElementById('profChart'),cv=saida||previa;
  if(!cv?.getContext||!Number.isFinite(VE)||VE<=0||!Number.isFinite(prof.total)||prof.total<=0)return;
  const margemEsquerda=56,mB2=40,mT2=18,mR2=16;
  const W=Number(previa?.dataset.larguraOriginal)||previa?.width||860,larguraMax=W-margemEsquerda-mR2;
  if(previa)previa.dataset.larguraOriginal=String(W);
  const alturaMin=170-mT2-mB2,alturaMax=620-mT2-mB2;
  let minimo=Infinity,maximo=-Infinity;
  for(const serie of prof.series)for(const z of serie.z)if(Number.isFinite(z)){
    minimo=Math.min(minimo,z);maximo=Math.max(maximo,z);
  }
  if(!Number.isFinite(minimo)){toast('Linha fora do raster');return;}

  // Um único fator de enquadramento para os dois eixos mantém sy/sx igual ao EV.
  // O espaço livre em perfis planos amplia apenas o intervalo de cotas da grade.
  const centroZ=minimo+(maximo-minimo)/2,faixaZ=(maximo-minimo)*1.1+1;
  const sxp=Math.min(larguraMax/prof.total,alturaMax/faixaZ/VE),syp=sxp*VE;
  const plotW=prof.total*sxp,plotH=Math.max(alturaMin,faixaZ*syp);
  const faixaVisivel=plotH/syp;
  if(!(sxp>0&&syp>0&&Number.isFinite(faixaVisivel)))return;
  const mL2=margemEsquerda+(larguraMax-plotW)/2;
  const zmn=centroZ-faixaVisivel/2,zmx=centroZ+faixaVisivel/2;
  const H=Math.round(plotH+mT2+mB2);
  const folha=prof.axisDecor,linhas=folha?.linhas?.length||0;
  const altura=profAlturaCabecalho+H+(linhas?10+16*Math.ceil(linhas/2):0);
  const fator=Math.min(saida?4:1,Math.sqrt(16000000/(W*altura)),16384/altura);
  const larguraPx=Math.max(1,Math.floor(W*fator)),alturaPx=Math.max(1,Math.floor(altura*fator));
  if(cv.width!==larguraPx)cv.width=larguraPx;
  if(cv.height!==alturaPx)cv.height=alturaPx;
  if(!saida){cv.style.display='block';cv.dataset.exagero=String(VE);}
  const ctx=cv.getContext('2d');
  if(!ctx)return;
  ctx.setTransform(fator,0,0,fator,0,0);
  ctx.fillStyle='#fff'; ctx.fillRect(0,0,W,altura);
  profDesenhaCabecalho(ctx,profTituloGrafico(prof),W);
  ctx.translate(0,profAlturaCabecalho);
  const yBase=mT2+plotH; // z mínimo na base
  const X=t=>mL2+t*sxp, Y=z=>mT2+plotH/2-(z-centroZ)*syp;
  // grade
  ctx.strokeStyle='#e2e2e2'; ctx.fillStyle='#333'; ctx.font='11px Signika, sans-serif'; ctx.lineWidth=1;
  const maxDivX=Math.max(1,Math.min(10,Math.floor(plotW/65)));
  const dstep=niceStep(prof.total/maxDivX);
  const numeroGrade=n=>Number(n.toPrecision(12)).toString().replace('.',',');
  for(let i=0;i<=maxDivX;i++){
    const t=i*dstep,px=X(t);
    if(!(t<=prof.total))break;
    ctx.beginPath();ctx.moveTo(px,mT2);ctx.lineTo(px,yBase);ctx.stroke();
    ctx.textAlign='center';ctx.fillText(t>=1000?numeroGrade(t/1000)+' km':numeroGrade(t)+' m',px,yBase+15);
  }
  const maxDivZ=Math.max(1,Math.min(8,Math.floor(plotH/20)));
  const zstep=niceStep(faixaVisivel/maxDivZ);
  const primeira=Math.ceil(zmn/zstep)*zstep;
  for(let i=0;i<=maxDivZ;i++){
    const z=primeira+i*zstep,py=Y(z);
    if(!(z<=zmx))break;
    ctx.beginPath();ctx.moveTo(mL2,py);ctx.lineTo(X(prof.total),py);ctx.stroke();
    ctx.textAlign='right';ctx.fillText(numeroGrade(z),mL2-5,py+4);
  }
  // Os estilos de um gráfico arquivado pertencem à sua própria camada.
  if(prof===S.prof.result)profAplicaEstilosGuardados(prof);
  prof.series.forEach((sr,i)=>{
    const estilo=sr.style||profEstiloPadrao(i);if(estilo.visible===false)return;
    ctx.strokeStyle=estilo.color;ctx.lineWidth=Math.max(.5,+estilo.width||2);
    ctx.setLineDash(profTracado(estilo.dash));ctx.beginPath(); let started=false;
    sr.z.forEach((v,k)=>{ if(!Number.isFinite(v)){started=false;return;}
      if(!started){ctx.moveTo(X(prof.dist[k]),Y(v));started=true;} else ctx.lineTo(X(prof.dist[k]),Y(v)); });
    ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle=estilo.color; ctx.textAlign='left';
    ctx.fillText(sr.name, mL2+6, mT2+14+i*14);
  });
  // moldura + A/A' + VE
  ctx.strokeStyle='#111'; ctx.strokeRect(mL2,mT2,plotW,plotH);
  // círculo crítico do Bishop (se houver, e se a série bater)
  const B=prof===S.prof.result?S.prof.bishop:prof.bishop;
  if(B?.circle&&B.xb>B.xa){
    // linha do NA (azul tracejada)
    if(B.zw){
      ctx.save(); ctx.beginPath(); ctx.rect(mL2,mT2,plotW,plotH); ctx.clip();
      ctx.beginPath();
      let fw=true;
      for(let i=0;i<B.dist.length;i++){ const px=X(B.dist[i]), py=Y(B.zw[i]);
        if(fw){ctx.moveTo(px,py);fw=false;} else ctx.lineTo(px,py); }
      ctx.strokeStyle='#3d7dd8'; ctx.lineWidth=1.6; ctx.setLineDash([6,3]); ctx.stroke();
      ctx.setLineDash([]);
      ctx.font='600 11px Signika,sans-serif'; ctx.fillStyle='#3d7dd8';
      ctx.fillText('NA', mL2+6, Y(B.zw[0])-4);
      ctx.restore();
    }
    // linha do embasamento (modo pilha), tracejada cinza
    if(B.zb){
      ctx.save(); ctx.beginPath(); ctx.rect(mL2,mT2,plotW,plotH); ctx.clip();
      ctx.beginPath();
      let f1=true;
      for(let i=0;i<B.dist.length;i++){ const px=X(B.dist[i]), py=Y(B.zb[i]);
        if(f1){ctx.moveTo(px,py);f1=false;} else ctx.lineTo(px,py); }
      ctx.strokeStyle='#8a6a3a'; ctx.lineWidth=1.6; ctx.setLineDash([3,3]); ctx.stroke();
      ctx.setLineDash([]); ctx.restore();
    }
    const {xc,yc,R}=B.circle;
    ctx.save();
    ctx.beginPath(); ctx.rect(mL2,mT2,plotW,plotH); ctx.clip();
    ctx.beginPath();
    let first=true;
    for(let i=0;i<=160;i++){
      const xx=B.xa+(B.xb-B.xa)*i/160;
      const q=R*R-(xx-xc)*(xx-xc); if(q<=0) continue;
      const zz=yc-Math.sqrt(q);
      const px=X(xx), py=Y(zz);
      if(first){ctx.moveTo(px,py);first=false;} else ctx.lineTo(px,py);
    }
    ctx.strokeStyle='#e05252'; ctx.lineWidth=2.2; ctx.setLineDash([7,4]); ctx.stroke();
    ctx.setLineDash([]);
    // rótulo do FS
    const lx=X((B.xa+B.xb)/2), lyq=R*R-((B.xa+B.xb)/2-xc)**2;
    const ly=Y(yc-Math.sqrt(Math.max(0,lyq)))+18;
    ctx.font='700 13px Signika,sans-serif';
    const txt='FS = '+B.FS.toFixed(2);
    const tw=ctx.measureText(txt).width;
    ctx.fillStyle='#fff'; ctx.fillRect(lx-tw/2-5,ly-12,tw+10,17);
    ctx.strokeStyle='#e05252'; ctx.lineWidth=1; ctx.strokeRect(lx-tw/2-5,ly-12,tw+10,17);
    ctx.fillStyle='#e05252'; ctx.textAlign='center'; ctx.fillText(txt,lx,ly);
    ctx.textAlign='left';
    ctx.restore();
  }
  ctx.fillStyle='#111'; ctx.font='bold 13px Signika, sans-serif';
  const RT=profRotulos(prof.nome);
  const VD=Array.isArray(prof.vertDist)?prof.vertDist:[];
  const VL=folha?.nomes||profRotulosVertices(prof.nome, VD.length||2);
  ctx.textAlign='center';
  if(VD.length>2){
    /* Uma letra por VÉRTICE, na distância exata da quebra, com um traço
       vertical leve ligando a letra ao eixo — assim o gráfico e a planta
       falam a mesma língua (A, B, C, D, E). */
    const tot=prof.total||VD[VD.length-1]||1;
    VD.forEach((dv,i)=>{
      const xq=mL2+plotW*(dv/tot);
      if(i>0 && i<VD.length-1){
        ctx.save();
        ctx.strokeStyle='#b3781a88'; ctx.lineWidth=1; ctx.setLineDash([3,3]);
        ctx.beginPath(); ctx.moveTo(xq,mT2); ctx.lineTo(xq,mT2+plotH); ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle='#111';
      ctx.fillText(VL[i]||'', xq, mT2-5);
    });
  }else{
    ctx.fillText(VL[0]??RT.a,X(0),mT2-5); ctx.fillText(VL.at(-1)??RT.b,X(prof.total),mT2-5);
  }
  ctx.font='11px Signika, sans-serif';ctx.textAlign='right';
  ctx.fillText('EV '+String(VE).replace('.',',')+'× · cota (m) × distância',W-mR2,H-6);
  profRodapeDecorado(ctx,folha,W,H);
  if(!saida&&prof===S.prof.result)profAtualizaGraficoSalvo(prof,VE);
  return VE;
}
// Profile choices refer only to sources in the current project. Do not keep
// deleted IDs as synthetic layers or silently replace them with another one.
function profReconcileSources(){
  if(!S.prof)return false;
  const rasters=new Set((S.rasters||[]).filter(r=>r&&r.d).map(r=>String(r.id))),
    lines=new Set((S.layers||[]).filter(L=>L?.gtype==='line'&&profLinhaTemZ(L)).map(L=>String(L.id)));
  let changed=false;
  for(const [key,valid] of [['sourceRasterIds',rasters],['sourceLineIds',lines]]){
    const before=Array.isArray(S.prof[key])?S.prof[key]:[];
    if(before.some(id=>!valid.has(String(id))))changed=true;
    S.prof[key]=[...new Set(before.map(String))].filter(id=>valid.has(id));
  }
  for(const [key,id,valid] of [['rasterPick','prRasterSel',rasters],['vectorPick','prVectorSel',lines]]){
    const select=document.getElementById(id),value=S.prof[key]??select?.value;
    if(value&&!valid.has(String(value))){S.prof[key]='';if(select)select.value='';changed=true;}
  }
  const axisValid=(layer,idx,partIdx,feature)=>{
    if(!(S.layers||[]).includes(layer)||layer?.gtype!=='line'||!Number.isInteger(idx)||!Number.isInteger(partIdx))return false;
    const f=layer.features?.[idx];if(!f||feature&&f!==feature||!Array.isArray(f.geom))return false;
    const parts=Array.isArray(f.geom[0]?.[0])?f.geom:[f.geom];return parts[partIdx]?.length>=2;
  };
  const axis=S.prof.axisSelection;
  if(axis&&!axisValid(axis.layer,axis.idx,axis.partIdx,axis.feature)){
    S.prof.axisSelection=null;S.prof.buf=[];S.prof.line=null;changed=true;
    profLimpaPrevia();
  }
  const select=document.getElementById('prAxisVectorSel'),pick=S.prof.axisPick??select?.value;
  if(pick){
    const key=String(pick).split(':'),partIdx=Number(key.pop()),idx=Number(key.pop()),layer=(S.layers||[]).find(L=>String(L.id)===key.join(':'));
    if(!axisValid(layer,idx,partIdx)){S.prof.axisPick='';if(select)select.value='';changed=true;}
  }
  const saved=S.prof.savedAxis;
  if(saved&&(!S.layers.includes(saved.layer)||!saved.layer.features.includes(saved.feature))){
    delete S.prof.savedAxis;changed=true;
  }
  const preview=S.prof.preview;
  if(preview&&axis&&preview.parent!==axis.layer.llayer)redrawProfPreview();
  if(changed)profInvalidateResult();return changed;
}
function profSyncSources(){
  const changed=profReconcileSources();
  const panel=document.getElementById('sidePerfis');
  if(!panel||panel.style.display==='none')return;
  profSyncEixoMapa();
  // A tree refresh need not rebuild the same profile lists on every style
  // or map update. Revisions capture edited geometries and elevation fields.
  const key=JSON.stringify([S.projectId,(S.rasters||[]).map(r=>[r.id,r.name,!!r.d]),
    (S.layers||[]).map(L=>[L.id,L.name,L.gtype,L._rev,L.features?.length])]);
  if(changed||S.prof._catalogKey!==key){refreshProfPanel();S.prof._catalogKey=key;}
}
function profSelectedRasters(mode=profSourceMode()){
  profReconcileSources();
  const ids=new Set((S.prof.sourceRasterIds||[]).map(String)),picked=document.getElementById('prRasterSel')?.value;
  if(mode!=='vector'&&picked)ids.add(String(picked));
  return [...ids].map(id=>S.rasters.find(r=>String(r.id)===id)).filter(Boolean);
}
function profSelectedLines(mode=profSourceMode()){
  profReconcileSources();
  const ids=new Set((S.prof.sourceLineIds||[]).map(String));
  const picked=document.getElementById('prVectorSel')?.value;
  if(mode!=='raster'&&picked)ids.add(String(picked));
  return [...ids].map(id=>S.layers.find(L=>String(L.id)===id&&profLinhaTemZ(L))).filter(Boolean);
}
function profSourceMode(){
  const mode=document.getElementById('prSourceMode')?.value||S.prof.sourceMode;
  return ['vector','mixed'].includes(mode)?mode:'raster';
}
function profZNumber(v){
  if(v==null||typeof v==='boolean'||(typeof v==='string'&&!v.trim()))return NaN;
  const n=Number(typeof v==='string'?v.trim().replace(',','.'):v);
  return Number.isFinite(n)&&n>-1e38?n:NaN;
}
function profLinhaZConst(f){
  const p=f.props||{};
  for(const k of Object.keys(p)){
    const key=k.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[\s_-]/g,'');
    if(/^(z|cota|elev|elevacao|elevation|altitude|nivel|elevacion|height)$/.test(key.toLowerCase())){
      const z=profZNumber(p[k]);if(Number.isFinite(z))return z;
    }
  }
  return NaN;
}
// Leitura somente: não reparar cotas ausentes nem modificar as geometrias importadas.
// DXF pode ter multi=true com uma linha plana; SHP usa arrays por parte.
function profVectorParts(f){
  if(!f||!Array.isArray(f.geom))return [];
  const nested=Array.isArray(f.geom[0]?.[0]),parts=nested?f.geom:[f.geom];
  const array=v=>Array.isArray(v)||ArrayBuffer.isView(v);
  return parts.map((xy,partIdx)=>{
    const zg=nested?f.zg?.[partIdx]:f.zg,hasZg=array(zg),zc=profLinhaZConst(f);
    return {xy:xy.map(p=>[p[0],p[1]]),partIdx,z:xy.map((p,i)=>{
      const z=hasZg?profZNumber(zg[i]):NaN;
      if(Number.isFinite(z))return z;
      if(p.length>2)return profZNumber(p[2]);
      return hasZg?NaN:zc;
    })};
  });
}
function profLinhaTemZ(L){
  if(L?.gtype!=='line'||!Array.isArray(L.features))return false;
  // Eligibility needs only one usable Z, not copies of every XY/Z vertex.
  for(const f of L.features){
    if(!f||!Array.isArray(f.geom))continue;
    const nested=Array.isArray(f.geom[0]?.[0]);let constant,readConstant=false;
    for(let partIdx=0;partIdx<(nested?f.geom.length:1);partIdx++){
      if(nested&&!(partIdx in f.geom))continue;
      const xy=nested?f.geom[partIdx]:f.geom,zg=nested?f.zg?.[partIdx]:f.zg,
        hasZg=Array.isArray(zg)||ArrayBuffer.isView(zg);
      if(!Array.isArray(xy))continue;
      for(let i=0;i<xy.length;i++){
        if(!(i in xy))continue; // Match map/some behavior for sparse arrays.
        if(hasZg&&Number.isFinite(profZNumber(zg[i])))return true;
        const p=xy[i];
        if(p==null)continue;
        if(p.length>2){if(Number.isFinite(profZNumber(p[2])))return true;}
        else if(!hasZg){
          if(!readConstant){constant=profLinhaZConst(f);readConstant=true;}
          if(Number.isFinite(constant))return true;
        }
      }
    }
  }
  return false;
}
function profSegInter(a,b,c,d){
  const rx=b[0]-a[0],ry=b[1]-a[1],sx=d[0]-c[0],sy=d[1]-c[1],den=rx*sy-ry*sx;
  if(Math.abs(den)<1e-10)return null;
  const qx=c[0]-a[0],qy=c[1]-a[1],t=(qx*sy-qy*sx)/den,u=(qx*ry-qy*rx)/den;
  return t>=-1e-8&&t<=1+1e-8&&u>=-1e-8&&u<=1+1e-8?[t,u]:null;
}
function sampleProfileLines(ptsCRS,layers,step,axisSelection){
  const base=[0];for(let i=1;i<ptsCRS.length;i++)base.push(base[i-1]+Math.hypot(ptsCRS[i][0]-ptsCRS[i-1][0],ptsCRS[i][1]-ptsCRS[i-1][1]));
  const total=base[base.length-1];if(!(total>0))return null;
  if(!(step>0)||!Number.isFinite(step))step=1;
  // Limita apenas a amostragem adicional; todos os vértices/interseções são mantidos.
  step=Math.max(step,total/50000);
  const stations=[0,total,...base];for(let s=step;s<total;s+=step)stations.push(s);
  const data=layers.map(L=>{
    const hit=[],spans=[];
    const own=axisSelection&&String(axisSelection.layer.id)===String(L.id);
    const features=own?[L.features[axisSelection.idx]]:L.features;
    const nativePart=own?profVectorParts(features[0]).find(p=>p.partIdx===axisSelection.partIdx):null;
    const nativeXY=nativePart?.xy.map(p=>reproj(L.crs,S.workCRS,p[0],p[1]));
    const direct=nativeXY?.length===ptsCRS.length&&nativeXY.every((p,i)=>Math.hypot(p[0]-ptsCRS[i][0],p[1]-ptsCRS[i][1])<1e-5);
    if(direct){
      // A progressiva distingue passagens pelo mesmo XY (linha que volta sobre
      // si mesma). Não procurar outro segmento espacialmente coincidente.
      for(let i=1;i<base.length;i++)if(base[i]>base[i-1])
        spans.push([base[i-1],base[i],nativePart.z[i-1],nativePart.z[i]]);
    }
    (direct?[]:features).filter(Boolean).forEach(f=>{
      profVectorParts(f).forEach(part=>{
        if(own&&Number.isInteger(axisSelection.partIdx)&&part.partIdx!==axisSelection.partIdx)return;
        const src=part.xy;if(!src||src.length<2)return;
        for(let j=1;j<src.length;j++){
          const c=reproj(L.crs,S.workCRS,src[j-1][0],src[j-1][1]),d=reproj(L.crs,S.workCRS,src[j][0],src[j][1]);
          const z0=part.z[j-1],z1=part.z[j],valid=Number.isFinite(z0)&&Number.isFinite(z1);
          for(let i=1;i<ptsCRS.length;i++){
            const a=ptsCRS[i-1],b=ptsCRS[i],rx=b[0]-a[0],ry=b[1]-a[1],seg=base[i]-base[i-1];
            if(seg<=1e-9)continue;
            // Coincidência longitudinal: amostrar o Z da própria linha, inclusive
            // sentido invertido e trechos sem Z (lacunas, nunca cotas inventadas).
            const cross=p=>Math.abs(rx*(p[1]-a[1])-ry*(p[0]-a[0]))/seg;
            if(cross(c)<1e-5&&cross(d)<1e-5){
              const tc=((c[0]-a[0])*rx+(c[1]-a[1])*ry)/(seg*seg),td=((d[0]-a[0])*rx+(d[1]-a[1])*ry)/(seg*seg);
              const lo=Math.max(0,Math.min(tc,td)),hi=Math.min(1,Math.max(tc,td));
              if(hi-lo>1e-10){
                const s0=base[i-1]+lo*seg,s1=base[i-1]+hi*seg;
                const at=t=>valid?z0+(z1-z0)*(t-tc)/(td-tc):NaN;
                spans.push([s0,s1,at(lo),at(hi)]);stations.push(s0,s1);
                continue;
              }
            }
            if(!valid)continue;
            const q=profSegInter(a,b,c,d);if(!q)continue;
            const s=base[i-1]+q[0]*seg;
            hit.push([s,z0+(z1-z0)*q[1]]);stations.push(s);
          }
        }
      });
    });
    hit.sort((a,b)=>a[0]-b[0]);spans.sort((a,b)=>a[0]-b[0]);
    const h=hit.filter((q,i)=>!i||Math.abs(q[0]-hit[i-1][0])>1e-7);
    // Mesmo com passo maior que a lacuna, o gráfico/DXF não pode fechar o vazio.
    let end=0;
    spans.forEach(p=>{if(p[0]>end+1e-7)stations.push((end+p[0])/2);
      if(!Number.isFinite(p[2])||!Number.isFinite(p[3]))stations.push((p[0]+p[1])/2);
      end=Math.max(end,p[1]);});
    if(spans.length&&end<total-1e-7)stations.push((end+total)/2);
    return {name:L.name,sourceKey:'L:'+L.id,h,spans};
  });
  stations.sort((a,b)=>a-b);
  const dist=stations.filter((s,i)=>!i||Math.abs(s-stations[i-1])>1e-7);
  const series=data.map(({name,sourceKey,h,spans})=>{
    let cursor=0;
    const z=dist.map(s=>{
      if(spans.length){
        while(cursor<spans.length&&spans[cursor][1]<s-1e-7)cursor++;
        let missingSpan=false;
        for(let i=cursor;i<spans.length&&spans[i][0]<=s+1e-7;i++){
          const p=spans[i];if(p[1]<s-1e-7)continue;
          if(!Number.isFinite(p[2])||!Number.isFinite(p[3])){missingSpan=true;continue;}
          return p[2]+(p[3]-p[2])*Math.max(0,Math.min(1,(s-p[0])/(p[1]-p[0])));
        }
        if(missingSpan)return NaN;
      }
      if(!h.length||s<h[0][0]-1e-7||s>h[h.length-1][0]+1e-7)return NaN;
      let lo=0,hi=h.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(h[m][0]<=s)lo=m;else hi=m;}
      if(h.length===1)return Math.abs(s-h[0][0])<=1e-7?h[0][1]:NaN;
      const A=h[lo],B=h[Math.min(lo+1,h.length-1)],t=(s-A[0])/((B[0]-A[0])||1);return A[1]+(B[1]-A[1])*t;
    });
    return{name,sourceKey,z,intersections:h.length,method:spans.length?(h.length?'mixed-vector':'native-vector'):'intersections'};
  });
  return{dist,total,series,source:'linhas'};
}
function profRenderVectorSources(){
  profReconcileSources();
  const box=document.getElementById('prVectorChosen');if(!box)return;
  const ids=new Set((S.prof.sourceLineIds||[]).map(String));
  S.prof.sourceLineIds=[...ids];
  box.innerHTML=S.prof.sourceLineIds.length?S.prof.sourceLineIds.map((id,i)=>{
    const L=S.layers.find(q=>String(q.id)===String(id));
    return `<span class="tag" style="display:inline-flex;align-items:center;gap:5px;max-width:100%"><span style="overflow:hidden;text-overflow:ellipsis">${(S.prof.sourceRasterIds?.length||0)+i+1}. ${esc(L.name)}</span><button type="button" class="prSrcRemove" data-id="${esc(String(id))}" title="Remover esta fonte" style="border:0;background:none;color:inherit;cursor:pointer;padding:0">×</button></span>`;
  }).join(''):'';
}
function profRenderRasterSources(){
  profReconcileSources();
  const box=document.getElementById('prRasterChosen');if(!box)return;
  S.prof.sourceRasterIds=[...new Set((S.prof.sourceRasterIds||[]).map(String))];
  box.innerHTML=S.prof.sourceRasterIds.length?S.prof.sourceRasterIds.map((id,i)=>{
    const r=S.rasters.find(r=>String(r.id)===id);
    return `<span class="tag" style="display:inline-flex;align-items:center;gap:5px;max-width:100%"><span style="overflow:hidden;text-overflow:ellipsis">${i+1}. ${esc(r.name)}</span><button type="button" class="prRasterRemove" data-id="${esc(id)}" title="Remover este MDT" style="border:0;background:none;color:inherit;cursor:pointer;padding:0">×</button></span>`;
  }).join(''):'';
}
function profAxisOptions(){
  const out=[],layers=S.layers.filter(L=>L.gtype==='line'),counts=new Map();
  layers.forEach(L=>counts.set(L.name,(counts.get(L.name)||0)+1));
  const rawParts=f=>!Array.isArray(f?.geom)?[]:Array.isArray(f.geom[0]?.[0])?f.geom:[f.geom];
  const add=(layer,idx,partIdx,parts)=>{
    if(!parts[partIdx]||parts[partIdx].length<2)return;
    out.push({key:String(layer.id)+':'+idx+':'+partIdx,layer,idx,partIdx,
      name:layer.name+(counts.get(layer.name)>1?' · #'+layer.id:'')+(layer.features.length>1?' · feição '+(idx+1):'')+(parts.length>1?' · parte '+(partIdx+1):'')});
  };
  // A lista não precisa copiar cada vértice/cota de grandes bases de curvas.
  outer:for(const layer of layers)for(let idx=0;idx<(layer.features||[]).length;idx++){
    const parts=rawParts(layer.features[idx]);
    for(let partIdx=0;partIdx<parts.length;partIdx++){
      add(layer,idx,partIdx,parts);if(out.length>=1000)break outer;
    }
  }
  if(S.prof.axisPick&&!out.some(o=>o.key===S.prof.axisPick)){
    const key=String(S.prof.axisPick).split(':'),partIdx=+key.pop(),idx=+key.pop(),layer=layers.find(L=>String(L.id)===key.join(':'));
    if(layer&&Number.isInteger(idx)&&Number.isInteger(partIdx))add(layer,idx,partIdx,rawParts(layer.features[idx]));
  }
  return out;
}
function profRenderAxisChoices(){
  profReconcileSources();
  const select=document.getElementById('prAxisVectorSel');if(!select)return;
  const old=S.prof.axisPick??select.value,options=profAxisOptions();
  select.innerHTML='<option value="">— traçar no mapa ou usar a linha selecionada —</option>'+options.map(o=>'<option value="'+esc(o.key)+'">'+esc(o.name)+'</option>').join('');
  select.value=options.some(o=>o.key===old)?old:'';
}
function profDefaultVectorAxis(layer){
  if(S.prof.axisPick||S.prof.buf.length||S.selFeat||!layer||layer.features.length!==1)return;
  const parts=profVectorParts(layer.features[0]);
  if(parts.length===1&&parts[0].xy.length>=2){S.prof.axisPick=String(layer.id)+':0:'+parts[0].partIdx;profRenderAxisChoices();}
}
function profInvalidateResult(){
  delete S.prof.eixoEmAtualizacao;
  profLeituraAtual?.abort();
  S.prof.revision=(S.prof.revision||0)+1;
  S.prof.result=null;
  const cv=document.getElementById('profChart');if(cv)cv.style.display='none';
  const buttons=document.getElementById('prBtns');if(buttons)buttons.style.display='none';
  const styles=document.getElementById('prStyleBox');if(styles)styles.style.display='none';
  const out=document.getElementById('prOut');if(out)out.textContent='Fontes ou eixo alterados — clique em Gerar perfil.';
}
function profUpdateSourceMode(mode){
  mode=['vector','mixed'].includes(mode)?mode:'raster';S.prof.sourceMode=mode;
  const select=document.getElementById('prSourceMode');if(select)select.value=mode;
  const temRaster=mode!=='vector'||!!S.prof.sourceRasterIds?.length;
  const ras=document.getElementById('prRasWrap'),amostra=document.getElementById('prRasterSampling');
  if(ras)ras.style.display=mode!=='vector'?'':'none';
  if(amostra)amostra.style.display=temRaster?'':'none';
  const lines=document.getElementById('prLineWrap');if(lines)lines.style.display=mode!=='raster'?'':'none';
  const label=document.getElementById('prStepLabel');if(label)label.textContent=!temRaster
    ?'Passo adicional (m) — vértices e cotas originais são preservados'
    :'Passo de amostragem (m) — automático pela célula';
}
function profSelecaoDoMapa(){
  const itens=S.msel?.items;
  return itens?.length?(itens.length===1?itens[0]:null):S.selFeat;
}

function profEscolheEixo(key){
  if(S.tool==='profile')setTool('select');
  S.prof.selecaoMapa=profSelecaoDoMapa();
  S.prof.axisPick=key;
  S.prof.axisSelection=null;
  S.prof.buf=[];S.prof.line=null;
  delete S.prof.savedAxis;
  profLimpaPrevia();
  profInvalidateResult();
}

// O seletor, o clique no mapa e o desenho manual são três entradas para o
// mesmo eixo. Uma atualização da árvore não pode desfazer a última escolha.
function profSyncEixoMapa(){
  const sel=profSelecaoDoMapa();
  if(!S.prof||S.prof.selecaoMapa===sel)return;
  S.prof.selecaoMapa=sel;
  const L=sel&&(sel.layer||S.layers.find(l=>l.id===sel.layerId));
  if(S.tool==='profile'||L?.gtype!=='line'||!S.layers.includes(L))return;
  const geom=L.features[sel.idx]?.geom;
  if(!geom?.length)return;
  const multipart=Array.isArray(geom[0]?.[0]);
  const parte=Number.isInteger(sel.partIdx)?sel.partIdx:multipart&&geom.length>1?null:0;
  const key=parte==null?'':String(L.id)+':'+sel.idx+':'+parte;
  if(S.prof.axisPick===key&&key)return;
  profEscolheEixo(key);
  profRenderAxisChoices();
}

function profBuscaMesmaOrigem(eixo,nome,pontos){
  if(!eixo)return null;
  for(const layer of S.layers){
    if(layer.gtype!=='line')continue;
    const feature=layer.features.find(f=>{
      const ref=f.profileAxisSource;
      if(!ref||f.profileAxisName!==nome||ref.layerId!==eixo.layer.id||ref.idx!==eixo.idx||ref.partIdx!==eixo.partIdx||
         !Array.isArray(f.geom)||f.geom.length!==pontos.length)return false;
      // Um índice reutilizado após apagar uma feição não identifica o mesmo traçado.
      return f.geom.every(([x,y],i)=>{
        const xy=layer.crs===S.workCRS?[x,y]:reproj(layer.crs,S.workCRS,x,y);
        return Math.hypot(xy[0]-pontos[i][0],xy[1]-pontos[i][1])<=1e-6;
      });
    });
    if(feature)return {layer,feature};
  }
  return null;
}

function profVectorAxisSelection(layers){
  const choice=document.getElementById('prAxisVectorSel')?.value;
  if(choice)return profAxisOptions().find(option=>option.key===choice)||null;
  const sel=profSelecaoDoMapa(),layer=sel&&(sel.layer||S.layers.find(l=>l.id===sel.layerId));
  if(layer?.gtype==='line'&&S.layers.includes(layer)&&layer.features[sel.idx]){
    const parts=profVectorParts(layer.features[sel.idx]);
    const part=Number.isInteger(sel.partIdx)?parts.find(p=>p.partIdx===sel.partIdx):parts.length===1?parts[0]:null;
    if(part?.xy.length>=2)return {...sel,layer,partIdx:part.partIdx};
    return null;
  }
  if(layers.length===1&&layers[0].features.length===1){
    const parts=profVectorParts(layers[0].features[0]);
    if(parts.length===1&&parts[0].xy.length>=2&&parts[0].z.some(Number.isFinite))return {layer:layers[0],idx:0,partIdx:0};
  }
  return null;
}
function profUseVectorAxis(){
  profSyncEixoMapa();
  const axis=profVectorAxisSelection(profSelectedLines());
  if(!axis){toast('Escolha o eixo na lista ou selecione no mapa a linha/parte desejada');return;}
  const part=profVectorParts(axis.layer.features[axis.idx]).find(p=>p.partIdx===axis.partIdx);
  const key=String(axis.layer.id)+':'+axis.idx+':'+axis.partIdx;
  resetProfile(false);S.prof.axisSelection={...axis,feature:axis.layer.features[axis.idx]};S.prof.axisPick=key;profRenderAxisChoices();
  S.prof.buf=part.xy.map(p=>{const w=toWGS(axis.layer.crs,p[0],p[1]);return [w[1],w[0]];});
  redrawProfPreview();toast('Eixo comum preparado — clique em Gerar perfil');
}
function refreshProfPanel(){
  profReconcileSources();
  const rs=document.getElementById('prRasterSel'),ls=document.getElementById('prVectorSel');
  if(!rs||!ls)return;
  const oldR=S.prof.rasterPick??rs.value,oldPick=S.prof.vectorPick??ls.value;
  rs.innerHTML='<option value="">— nenhuma —</option>'+S.rasters.filter(r=>r&&r.d).map(r=>
    `<option value="${esc(String(r.id))}">${esc(r.name)}${S.rasters.filter(x=>x.name===r.name).length>1?' · #'+esc(String(r.id)):''}</option>`).join('');
  if(oldR){
    rs.value=[...rs.options].some(o=>String(o.value)===String(oldR))?oldR:'';
  }else if(S.prof.rasterPick==null&&!S.prof.sourceRasterIds?.length&&!S.prof.sourceLineIds?.length){
    const topo=S.rasters.find(r=>String(r.id)===String(S.topoRasterId))||S.rasters.find(r=>r===S.selRaster);
    rs.value=topo?String(topo.id):'';
  }
  const linhas=S.layers.filter(L=>L.gtype==='line'&&profLinhaTemZ(L));
  ls.innerHTML='<option value="">— escolha uma camada —</option>'+linhas.map(L=>
    `<option value="${esc(String(L.id))}">${esc(L.name)}${linhas.filter(x=>x.name===L.name).length>1?' · #'+esc(String(L.id)):''}</option>`).join('');
  if(oldPick){
    ls.value=[...ls.options].some(o=>String(o.value)===String(oldPick))?oldPick:'';
  }else ls.value='';
  ls.disabled=!linhas.length;
  if(S.prof.vectorPick==null&&!ls.value&&!S.prof.sourceLineIds?.length&&!S.prof.sourceRasterIds?.length){
    const active=linhas.find(L=>String(L.id)===String(S.selFeat?.layer?.id??S.activeId))||(linhas.length===1?linhas[0]:null);
    if(active)ls.value=String(active.id);
  }
  ls.title=linhas.length?'Escolha a fonte vetorial do perfil':'Nenhuma camada de linha com Z/cota';
  profRenderVectorSources();profRenderRasterSources();profRenderAxisChoices();
  profUpdateSourceMode(S.prof.sourceMode||(!S.rasters.length&&linhas.length?'vector':'raster'));
}
/* O eixo é uma feição de linha. As marcas usam os vértices dessa mesma
   geometria, inclusive em arquivos anteriores ao identificador do perfil. */
function profEixoSalvo(f){
  if(typeof f?.profileAxisName==='string')return true;
  const p=f?.props;
  return typeof p?.VERTICES==='string'&&typeof p.INICIO==='string'&&typeof p.FIM==='string'&&
    p.PERFIL===p.INICIO+'-'+p.FIM&&'COMPR_M' in p&&'Z_MIN' in p&&'Z_MAX' in p;
}
function profNomesDosVertices(f,n,cfg=f.profileDecor){
  if(cfg?.apelidos&&Object.keys(cfg.apelidos).length){
    const base=profNomesDosVertices(f,n,null);
    return base.map((nome,i)=>cfg.apelidos[i]||nome);
  }
  const p=f.props||{},nomes=String(p.VERTICES||'').split('-');
  if(nomes.length===n&&nomes.every(Boolean))return nomes;
  if(!f.profileAxisName&&n>2&&/^.+1$/.test(p.INICIO||'')){
    const prefixo=p.INICIO.slice(0,-1);
    return Array.from({length:n},(_,i)=>prefixo+(i+1));
  }
  return profRotulosVertices(f.profileAxisName||p.INICIO||'A',n);
}
// Normais no espaço de desenho (tela ou papel). Na dobra, a tangente é a
// bissetriz das duas direções unitárias, sem favorecer o segmento mais longo.
function profNormaisDosVertices(pontos){
  const normais=new Array(pontos.length);
  let anterior=null;
  for(let i=0;i<pontos.length;){
    const p=pontos[i];
    if(!p){normais[i++]=[0,-1];anterior=null;continue;}
    let j=i+1;
    while(j<pontos.length&&pontos[j]?.[0]===p[0]&&pontos[j][1]===p[1])j++;
    const q=pontos[j];
    let proxima=null;
    if(q){
      const dx=q[0]-p[0],dy=q[1]-p[1],d=Math.hypot(dx,dy);
      proxima=[dx/d,dy/d];
    }
    const tx=(anterior?.[0]||0)+(proxima?.[0]||0),ty=(anterior?.[1]||0)+(proxima?.[1]||0);
    const d=Math.hypot(tx,ty),alternativa=proxima||anterior||[1,0];
    const n=d>1e-8?[ty/d,-tx/d]:[alternativa[1],-alternativa[0]];
    for(;i<j;i++)normais[i]=n;
    anterior=proxima;
  }
  return normais;
}
function profNormaisNoMapa(parte){
  return profNormaisDosVertices(parte.map(ll=>{
    const p=map.project(ll,18);
    return [p.x,p.y];
  }));
}
function profEstacaNoMapa(ll,n,cor,pane,interativa){
  const x=8*n[0],y=8*n[1];
  const icon=L2.divIcon({className:'gm-profile-vertex gm-profile-station',iconSize:[18,18],iconAnchor:[9,9],tooltipAnchor:[0,0],
    html:'<svg width="18" height="18" viewBox="-9 -9 18 18" aria-hidden="true"><line class="gm-profile-tick" x1="'+(-x)+'" y1="'+(-y)+
      '" x2="'+x+'" y2="'+y+'" stroke="'+esc(cor)+'" stroke-width="2"/><circle r="3" fill="'+esc(cor)+'" stroke="white" stroke-width="1.25"/></svg>'});
  return L2.marker(ll,{pane,icon,interactive:interativa,keyboard:false});
}
function profRotuloDaEstaca(marca,texto,normal,pane,interativa,tamanho){
  const afastamento=Math.max(18,profAfastamentoDaEstaca(texto.textContent,normal,tamanho,10));
  marca.bindTooltip(texto,{permanent:true,interactive:interativa,direction:'center',
    offset:[normal[0]*afastamento,normal[1]*afastamento],pane,
    className:interativa?'prof-vert gm-profile-vertex':'prof-vert'});
  return marca;
}

function profMarcasDosVertices(partes,criar,todos=false){
  const total=partes.reduce((n,parte)=>n+parte.length,0);
  let k=0;
  if(total<=400)return partes.flatMap((parte,i)=>parte.map((ll,j)=>criar(ll,i,k++,j)));
  // Um eixo importado pode ter milhares de quebras. Crie os símbolos só ao
  // alcance da vista, mantendo os índices originais ao aproximar o mapa.
  const grupo=L2.featureGroup(),ativos=new Map();
  function atualiza(){
    const limites=map.getBounds().pad(.05),celulas=new Set(),vistos=new Set();
    let idx=0;
    partes.forEach((parte,i)=>parte.forEach((ll,j)=>{
      const id=idx++;
      if(!limites.contains(ll))return;
      if(!todos){
        const p=map.latLngToLayerPoint(ll),celula=Math.floor(p.x/18)+','+Math.floor(p.y/18);
        if(celulas.has(celula)&&j!==0&&j!==parte.length-1)return;
        celulas.add(celula);
      }
      vistos.add(id);
      if(!ativos.has(id))ativos.set(id,criar(ll,i,id,j).addTo(grupo));
    }));
    for(const [id,marca] of ativos)if(!vistos.has(id)){grupo.removeLayer(marca);ativos.delete(id);}
  }
  grupo.on('add',()=>{atualiza();map.on('moveend resize',atualiza);});
  grupo.on('remove',()=>{map.off('moveend resize',atualiza);grupo.clearLayers();ativos.clear();});
  return [grupo];
}
function profMarcasNoMapa(layers,L,f,idx,lls,st,R,paneRotulos){
  if(!profEixoSalvo(f))return;
  const partes=Array.isArray(lls[0]?.[0])?lls:[lls];
  const cfg=labelCfg(L),rotular=cfg.onMap!==false&&labelAtivo(L)&&labelText(L,f,idx)!=null;
  const css=rotular?labelCSS(cfg,Math.max(7,(+cfg.size||8)*1.35)):'';
  const decor=rotular&&f.profileDecor?profDadosDecoracao(L,f):null;
  const base=decor?null:profNomesDosVertices(f,partes.reduce((n,p)=>n+p.length,0));
  const nomes=decor?.vertices||base.map((nome,i)=>profNomeDaEstaca(nome,i,base.length));
  if(decor)layers.push(...profDecoraTrechosNoMapa(partes,decor.trechos,paneRotulos,css));
  const owners=partes.map((_,i)=>({L,f,idx,ringIndex:partes.length>1?i:null}));
  const normais=partes.map(profNormaisNoMapa);
  layers.push(...profMarcasDosVertices(partes,(ll,part,k,j)=>{
    const owner=owners[part],n=normais[part][j],marker=profEstacaNoMapa(ll,n,st.stroke||st.color,R.pane,true);
    marker._fidx=idx;
    marker._gmProfileOwner=owner;
    marker.on('add',()=>{const el=marker.getElement();if(el)el._gmProfileOwner=owner;});
    if(rotular&&nomes[k]){
      const text=document.createElement('span');text.textContent=nomes[k];text.style.cssText=css;text.style.whiteSpace='pre';
      profRotuloDaEstaca(marker,text,n,paneRotulos,true,Math.max(7,(+cfg.size||8)*1.35));
      marker.on('tooltipopen',({tooltip})=>{const el=tooltip.getElement();if(el)el._gmProfileOwner=owner;});
    }
    return marker;
  },rotular));
}
function profDonoDaMarca(event){
  const target=event?.originalEvent?.target||event?.target;
  const owner=target?.closest?.('.gm-profile-vertex')?._gmProfileOwner||event?.layer?._gmProfileOwner;
  if(!owner)return null;
  const {L,f,idx}=owner;
  return L.features[idx]===f&&S.layers.includes(L)&&L.visible!==false&&!treeGroupHidden(L)&&featureVisible(L,f)?owner:null;
}

function profLimpaPrevia(){
  const previa=S.prof?.preview;
  if(!previa)return;
  previa.parent.removeLayer(previa.group);
  previa.group.clearLayers();
  delete S.prof.preview;
}
function redrawProfPreview(){
  profLimpaPrevia();
  if(!S.prof.buf.length)return;
  const eixo=S.prof.axisSelection,fonte=eixo?.layer;
  if(fonte&&(!fonte.llayer||!S.layers.includes(fonte)||!featureVisible(fonte,eixo.feature)))return;
  const parent=fonte?fonte.llayer:S.drawLayer;
  const pane=fonte?panelDaCamada('L'+fonte.id):'alagis_desenho';
  const paneRotulos=fonte?panelDosRotulos('L'+fonte.id):'tooltipPane';
  const group=L2.layerGroup();
  const V=profRotulosVertices(null,S.prof.buf.length);
  L2.polyline(S.prof.buf,{pane,interactive:false,color:'#ff5252',weight:2,dashArray:'6 4'}).addTo(group);
  const normais=profNormaisNoMapa(S.prof.buf);
  profMarcasDosVertices([S.prof.buf],(ll,_,i)=>{
    const text=document.createElement('span');text.textContent=profNomeDaEstaca(V[i]||'',i,V.length);
    return profRotuloDaEstaca(profEstacaNoMapa(ll,normais[i],'#ff5252',pane,false),text,normais[i],paneRotulos,false,12);
  },true).forEach(marca=>group.addLayer(marca));
  group.addTo(parent);
  S.prof.preview={group,parent};
}
function profEncerraPrevia(){
  profLimpaPrevia();
  if(S.tool==='profile')setTool('select');
}
function resetProfile(rearm){
  profLeituraAtual?.abort();
  S.prof.selecaoMapa=profSelecaoDoMapa();
  // limpa TUDO: traçado, resultado, gráfico e textos — e (opcional) rearma o traçado
  profLimpaPrevia();delete S.prof.savedAxis;
  S.prof.buf=[]; S.prof.line=null; S.prof.result=null;S.prof.axisSelection=null;
  S.prof.revision=(S.prof.revision||0)+1;
  S.prof.axisPick='';const axisSelect=document.getElementById('prAxisVectorSel');if(axisSelect)axisSelect.value='';
  const cv=document.getElementById('profChart');
  if(cv){ const c=cv.getContext('2d'); c.clearRect(0,0,cv.width,cv.height); cv.style.display='none'; }
  document.getElementById('prOut').innerHTML='Nenhum perfil gerado.';
  document.getElementById('prBtns').style.display='none';
  const sb=document.getElementById('prStyleBox'),sl=document.getElementById('prStyleList');
  if(sb)sb.style.display='none';if(sl)sl.innerHTML='';
  S.prof.bishop=null;
  const bo=document.getElementById('bshOut'); if(bo) bo.innerHTML='Nenhuma análise executada.';
  if(typeof refreshBishopPanel==='function') refreshBishopPanel();
  if(rearm){
    setTool('profile');
    document.querySelectorAll('.mtool').forEach(b=>{ if(b.id!=='btnSnap'&&b.id!=='btnVertexGuides') b.classList.remove('on'); });
    map.getContainer().style.cursor='crosshair';
  } else {
    try{setTool('select');}catch(e){S.tool='select';map.getContainer().style.cursor='default';}
  }
}
function profResetProject(){
  document.querySelectorAll("dialog.pr-grade-dialog[open]").forEach(dlg=>dlg.close("cancel"));
  // IDs e eixo são locais ao arquivo: não reutilizar uma seleção do anterior.
  try{resetProfile(false);}catch(e){}
  profLiberaDownload('propriedades');profLiberaDownload('comando');
  const download=document.getElementById('prDownloadPNG');
  download.removeAttribute('href');download.setAttribute('aria-disabled','true');download.onclick=null;
  document.getElementById('profFotoOriginal')?.close();
  S.prof={buf:[],line:null,result:null,hist:[]};
  for(const id of ['prRasterSel','prVectorSel','prAxisVectorSel']){const el=document.getElementById(id);if(el){el.innerHTML='<option value="">— escolha uma fonte do projeto —</option>';el.value='';}}
  const name=document.getElementById('prName');if(name)name.value='A';
  document.getElementById('prStep').value='';
  profRenderRasterSources();profRenderVectorSources();
}
/* A resolução usada em um perfil pertence à fonte de cada série. */
let profLeituraAtual=null;
function profGradeValida(g){
  return g&&Number.isInteger(g.nc)&&g.nc>0&&Number.isInteger(g.nr)&&g.nr>0&&
    g.cs>0&&(g.csy??g.cs)>0&&Number.isFinite(g.xll)&&Number.isFinite(g.yll)&&g.z?.length===g.nc*g.nr;
}
function profGradeIntegral(r,g){
  const d=r.d;
  if(!profGradeValida(g)||g.resampled>1||g.native===false||g.ovr>0)return false;
  const img=d._img0;
  if(img)return g.nc===img.getWidth()&&g.nr===img.getHeight();
  const dims=d.srcDims||[d._W0,d._H0];
  if(dims[0]>0&&dims[1]>0&&(g.nc!==dims[0]||g.nr!==dims[1]))return false;
  if(g!==d)return g===d._full&&(g.native===true||g.nc===dims[0]&&g.nr===dims[1]);
  if(!d.fromProject)return true;
  // Arquivos antigos podiam marcar a própria prévia como nativa, inclusive
  // copiando suas dimensões para srcDims. Um indicador isolado não comprova o TIFF.
  return d.profileNativeGrid===true||
    (d.ovr===0&&d.previewMethod==='mean'&&d.resampled===1&&g.nc===dims[0]&&g.nr===dims[1])||
    (d.native===true&&(r._tinSourceId!=null||r._tinMethod||r.src?.kind==='geostatistics'));
}
function profResolucaoDaGrade(g,crs){
  const cy=g.csy||g.cs;
  if(crs===S.workCRS)return Math.min(g.cs,cy);
  const x=g.xll+g.nc*g.cs/2,y=g.yll+g.nr*cy/2;
  const p=reproj(crs,S.workCRS,x,y),a=reproj(crs,S.workCRS,x+g.cs,y),b=reproj(crs,S.workCRS,x,y+cy);
  return Math.min(Math.hypot(a[0]-p[0],a[1]-p[1]),Math.hypot(b[0]-p[0],b[1]-p[1]));
}
function profFonteComGrade(r,g,kind){
  const base=r.d,z=g.z,crs=g.crs||base.crs||r.crs||S.workCRS;
  const raster={id:r.id,name:r.name,d:g,crs,_exactClipRings:r._exactClipRings,
    noData:r.noData??base.noData,nodata:r.nodata??base.nodata,_nd:r._nd??base._nd};
  return {r,g,crs,kind,resolution:profResolucaoDaGrade(g,crs),
    current:()=>r.d===base&&g.z===z&&(g===base||base._full===g),
    async read(points,method){
      const fn=GeoMineLongitudinalComparison.rasterSampler(raster,{workCRS:S.workCRS,method,reproject:reproj,sampleTin:typeof tinSampleZ==='function'?tinSampleZ:undefined});
      return points.map(fn);
    }};
}
async function profAbreNativa(r,ctx){
  const d=r.d;
  if(d.tin)return profFonteComGrade(r,d,'tin');
  if(d._full&&profGradeIntegral(r,d._full)&&(!d._img0||
      projectNativeRasterLargestCurrentGrid(r)===d._full&&(!r._projectNativeBinding||projectNativeRasterSourceCurrent(r))))
    return profFonteComGrade(r,d._full,'native');
  if(!d._img0&&!d._tiff&&profGradeIntegral(r,d))return profFonteComGrade(r,d,'native');
  const reader=await GeoMineChannelDEM.prepare(r,{workCRS:S.workCRS,profileOriginal:true,signal:ctx.signal,
    isCurrent:ctx.current,onProgress:m=>{if(typeof m==='string')ctx.status?.(m);}});
  return {r,g:reader.grid,kind:'native',crs:reader.sourceCRS,resolution:reader.resolution,current:reader.isCurrent,close:reader.close,
    async read(points,method){
      if(method!=='near')return reader.sample(points);
      const z=new Array(points.length);
      for(let i=0;i<points.length;i+=2048){
        const cells=points.slice(i,i+2048).map(p=>{const cell=reader.locate(p);return cell&&[cell.col,cell.row];});
        const values=await reader.cells(cells);
        for(let j=0;j<values.length;j++)z[i+j]=values[j];
      }
      return z;
    }};
}
function profChecaLeitura(ctx){
  if(ctx.signal?.aborted||!ctx.current())throw new DOMException('O eixo, a fonte ou o projeto mudou.','AbortError');
}
function profEscolhaDaGrade(r,erro,ctx){
  profChecaLeitura(ctx);
  const dlg=document.createElement('dialog');
  dlg.className='pr-grade-dialog';dlg.setAttribute('aria-label','Resolução do perfil');
  dlg.innerHTML='<form method="dialog"><b></b><p class="pr-grade-msg"></p><p class="hint"></p><div class="pr-acoes">'+
    '<button class="tbtn gm-card-primary" type="button" data-perfil-original>Selecionar arquivo original</button>'+
    '<button class="tbtn" type="submit" value="preview">Usar grade reamostrada</button>'+
    '<button class="mini" type="submit" value="cancel">Cancelar</button></div></form>';
  dlg.querySelector('b').textContent=r.name||'MDT';
  const reason=erro?.code==='CHANNEL_NATIVE_MISSING'?'':erro?.message;
  dlg.querySelector('.pr-grade-msg').textContent='A resolução nativa está indisponível.'+(reason?' '+reason:'');
  const preview=profGradeValida(r.d);
  dlg.querySelector('.hint').textContent=preview?'Grade disponível no projeto · '+rasterMedidaDaCelula(r.d.cs,r.d.csy||r.d.cs,r.d.crs||r.crs||S.workCRS)+'. Esta escolha vale apenas para este cálculo.':'Selecione o GeoTIFF para continuar.';
  dlg.querySelector('[value=preview]').disabled=!preview;
  return new Promise(resolve=>{
    let result;
    const cancel=()=>{if(dlg.open)dlg.close('cancel');};
    const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cancel();}};
    dlg.addEventListener('close',()=>{
      document.removeEventListener('keydown',key,true);ctx.signal?.removeEventListener('abort',cancel);
      dlg.remove();resolve(result||dlg.returnValue||'cancel');
    },{once:true});
    dlg.querySelector('[data-perfil-original]').onclick=()=>{
      if(!ctx.current()){cancel();return;}
      dlg.close('select');
      // O seletor compartilhado recebe o gesto original também no Safari.
      result=GeoMineRasterSourceUI.choose(r,'raster',{preserveCommand:true}).then(ok=>ok?'linked':'retry',()=>'retry');
    };
    document.body.append(dlg);dlg.showModal();
    document.addEventListener('keydown',key,true);ctx.signal?.addEventListener('abort',cancel,{once:true});
  });
}
async function profResolveFonte(r,ctx,problema){
  if(ctx.gradesDoPerfil){
    profChecaLeitura(ctx);
    const grade=ctx.gradesDoPerfil.get(r);
    if(grade?.kind==='resampled'){
      if(!profGradeValida(r.d))throw Error('A grade reamostrada de “'+r.name+'” está indisponível.');
      return profFonteComGrade(r,r.d,'resampled');
    }
    try{
      if(problema)throw problema;
      return await profAbreNativa(r,ctx);
    }catch(e){
      if(e.name==='AbortError')throw e;
      const erro=Error('Não foi possível ler as cotas de “'+r.name+'”. '+e.message);
      erro.rasterDoPerfil=r;throw erro;
    }
  }
  for(;;){
    profChecaLeitura(ctx);
    if(!problema){
      try{return await profAbreNativa(r,ctx);}
      catch(e){if(e.name==='AbortError')throw e;problema=e;}
    }
    if(ctx.aprovadas?.get(r)===r.d)return profFonteComGrade(r,r.d,'resampled');
    const grade=r.d,imagem=grade._img0;
    const escolha=await profEscolhaDaGrade(r,problema,ctx);
    profChecaLeitura(ctx);
    if(escolha==='preview'){
      if(r.d!==grade||r.d._img0!==imagem){problema=null;continue;}
      ctx.aprovadas?.set(r,grade);
      return profFonteComGrade(r,grade,'resampled');
    }
    if(escolha==='linked')problema=null;
    else if(escolha!=='retry')throw new DOMException('Cálculo cancelado.','AbortError');
  }
}
function profOrigemDaSerie(fonte){
  const {g,crs,kind}=fonte;
  return {kind,cs:g.cs,csy:g.csy||g.cs,crs};
}
function profTextoDaOrigem(origem){
  if(origem.kind==='tin')return 'malha TIN original';
  return (origem.kind==='resampled'?'grade reamostrada':'grade nativa')+' · '+rasterMedidaDaCelula(origem.cs,origem.csy,origem.crs);
}
async function profComFontes(rasters,ctx,prepara,metodo){
  const fontes=[];
  try{
    for(const r of rasters){
      ctx.status?.('Conferindo a resolução de '+r.name+'…');
      fontes.push(await profResolveFonte(r,ctx));
    }
    for(;;){
      profChecaLeitura(ctx);
      const plano=prepara(fontes),series=[];
      let repetir=false;
      for(const [i,fonte] of fontes.entries()){
        profChecaLeitura(ctx);
        ctx.status?.('Lendo as cotas de '+fonte.r.name+'…');
        try{
          const z=await fonte.read(plano.pts,metodo);
          series.push({name:fonte.r.name,sourceKey:'R:'+fonte.r.id,z,method:metodo,gridSource:profOrigemDaSerie(fonte)});
        }catch(e){
          profChecaLeitura(ctx);
          if(e.name==='AbortError'||fonte.kind!=='native')throw e;
          fonte.close?.();fontes[i]=await profResolveFonte(fonte.r,ctx,e);
          repetir=true;break;
        }
      }
      if(repetir)continue;
      profChecaLeitura(ctx);
      if(fontes.some(f=>!f.current()))throw new DOMException('A fonte do MDT mudou.','AbortError');
      return {plano,series};
    }
  }finally{for(const fonte of fontes)fonte.close?.();}
}

async function profAmostraDoEixo(ptsCRS,rs,ls,opcoes,axisSelection,ctx){
  const manual=opcoes.step,mth=opcoes.method==='near'?'near':'bilinear',workCRS=S.workCRS;
  let csMin,step,prof;
  const sampled=await profComFontes(rs,ctx,fontes=>{
    csMin=fontes.reduce((min,f)=>Math.min(min,f.resolution),Infinity);
    step=manual>0?manual:fontes.length?csMin:1;
    if(!(step>0&&Number.isFinite(step)))throw Error('Resolução da fonte inválida para o perfil.');
    const vectorProfile=ls.length?sampleProfileLines(ptsCRS,ls,step,axisSelection):null;
    const p=GeoMineLongitudinalComparison.sample({points:ptsCRS,vectorProfile,step,method:mth,workCRS,
      exactStep:fontes.length>0,maxStations:Math.max(50000,Math.floor(500000/Math.max(1,rs.length+ls.length)))});
    if(!p)throw Error('O eixo precisa ter comprimento maior que zero.');
    return p;
  },mth);
  prof=sampled.plano;prof.series=sampled.series.concat(prof.series);
  if(rs.length)prof.source=ls.length?'comparacao':'raster';
  step=prof.effectiveStep||step;
  prof.samplingStep=step;
  prof.samplingOptions={method:mth,step:manual>0?manual:null};
  prof.vertices=ptsCRS.map(q=>[q[0],q[1]]);
  prof.vertDist=profDistVertices(ptsCRS);
  return {prof,csMin};
}

async function runProfile(){
  if(profExageroVertical(true)==null)return;
  profSyncEixoMapa();
  // Shortcuts such as the progressive line choose the DOM source directly.
  // Capture that choice before a panel refresh can restore the older pick.
  S.prof.rasterPick=document.getElementById('prRasterSel')?.value||'';
  S.prof.vectorPick=document.getElementById('prVectorSel')?.value||'';
  refreshProfPanel();
  profLeituraAtual?.abort();
  const profileState=S.prof,revision=S.prof.revision,project=S.projectId,workCRS=S.workCRS;
  const rs=profSelectedRasters(),ls=profSelectedLines();
  const missingR=profSourceMode()!=='vector'?(S.prof.sourceRasterIds||[]).concat(document.getElementById('prRasterSel')?.value||[]).filter(id=>!S.rasters.some(r=>String(r.id)===String(id))):[];
  const missingL=profSourceMode()!=='raster'?(S.prof.sourceLineIds||[]).concat(document.getElementById('prVectorSel')?.value||[]).filter(id=>!S.layers.some(L=>String(L.id)===String(id)&&profLinhaTemZ(L))):[];
  if(missingR.length||missingL.length){toast('Há fontes indisponíveis na comparação. Remova-as da lista ou carregue novamente as camadas.');return;}
  if(!rs.length&&!ls.length){toast('Selecione um raster ou ao menos uma camada vetorial 3D');return;}
  let ptsCRS=null,axisSelection=null;
  if(!S.prof.axisSelection&&S.prof.buf.length>=2){
    ptsCRS=S.prof.buf.map(([lat,lng])=>{const c=fromWGS(S.workCRS,lng,lat);return[c[0],c[1]];});
  }else if(S.tool!=='profile'){
    axisSelection=S.prof.axisSelection||profVectorAxisSelection(ls);
    if(axisSelection){
      const part=profVectorParts(axisSelection.layer.features[axisSelection.idx]).find(p=>p.partIdx===axisSelection.partIdx);
      ptsCRS=part.xy.map(pt=>reproj(axisSelection.layer.crs,S.workCRS,pt[0],pt[1]));
    }
  }
  if(!ptsCRS||ptsCRS.length<2){toast('Trace o eixo do perfil ou selecione uma linha');return;}
  const origem=axisSelection?.layer.features[axisSelection.idx],geometria=origem?.geom;
  const assinaturaInicial=origem&&profChaveDaGeometria(axisSelection.layer,origem);
  const controller=new AbortController(),progress=document.getElementById('prGradeProgresso');
  profLeituraAtual=controller;
  const current=()=>!controller.signal.aborted&&S.prof===profileState&&S.prof.revision===revision&&
    S.projectId===project&&S.workCRS===workCRS&&rs.every(r=>S.rasters.includes(r))&&ls.every(l=>S.layers.includes(l))&&
    (!axisSelection||S.layers.includes(axisSelection.layer)&&axisSelection.layer.features[axisSelection.idx]===origem&&origem.geom===geometria);
  const ctx={current,signal:controller.signal,status:msg=>{if(current())progress.textContent=msg;}};
  const VE=profExageroVertical(true),mth=document.getElementById('prMethod').value||'bilinear';
  let prof,csMin;
  try{
    const stepInput=document.getElementById('prStep'),manual=stepInput.valueAsNumber;
    if(stepInput.validity.badInput||stepInput.value!==''&&!(manual>0))
      throw Error('Informe um passo maior que zero ou deixe o campo vazio para usar a célula do MDT.');
    ({prof,csMin}=await profAmostraDoEixo(ptsCRS,rs,ls,{step:manual,method:mth},axisSelection,ctx));
  }catch(e){
    if(profLeituraAtual===controller)toast(e.name==='AbortError'?'Geração do perfil interrompida.':e.message);
    return;
  }finally{
    if(profLeituraAtual===controller){profLeituraAtual=null;progress.textContent='';}
  }
  if(origem&&profChaveDaGeometria(axisSelection.layer,origem)!==assinaturaInicial){toast('O eixo mudou durante a leitura das cotas.');return;}
  if(!prof.series.some(s=>s.z.some(Number.isFinite))){toast('O eixo não encontra cotas válidas nas fontes marcadas');return;}
  prof.nome=profNome();
  S.prof.bishop=null;
  S.prof.result=prof; S.prof.line=ptsCRS;
  S.prof.hist=S.prof.hist||[];
  if(!S.prof.hist.includes(prof.nome)) S.prof.hist.push(prof.nome);
  profSalvaLinha(prof,ptsCRS,VE,axisSelection);
  profMostraResultado(prof,rs,ls,csMin);
  // desarma a ferramenta: cliques no mapa não devem mais acrescentar vértices
  // ao traçado já processado (era isso que impedia gerar um segundo perfil)
  try{setTool('select');}catch(e){S.tool='select';map.getContainer().style.cursor='default';}
  toast('Perfil gerado. Para gerar outro, selecione a próxima linha ou toque em Traçar no mapa.');
}
function profMostraResultado(prof,rs,ls,csMin){
  const step=prof.samplingStep,mth=prof.method;
  profAtualizaEditorEstilos(prof);
  const RT=profRotulos(prof.nome);
  const _nv=(prof.vertDist||[]).length||2, _VL=profRotulosVertices(prof.nome,_nv);
  let out=`<b data-prof-titulo>${esc(profTituloGrafico(prof))}</b>`+
    (_nv>2? `\nVértices: <b>${_VL.join(' – ')}</b>`:'')+
    `\nExtensão: <b>${fmtLen(prof.total)}</b> · passo ${step.toLocaleString('pt-BR',{maximumSignificantDigits:6})} m · ${prof.dist.length} amostras`+
          (rs.length?` · amostragem <b>${mth==='near'?'crua':'bilinear'}</b>`:'')+
          (ls.length?` · <b>${ls.length} camada(s) vetorial(is) 3D</b>${rs.length?' · comparação com MDT':' · sem raster'} · vértices/interseções preservados`:'')+`\n`;
  rs.forEach((r,i)=>{
    const info=prof.series[i].gridSource;
    out+=esc(r.name)+' · <b>'+esc(profTextoDaOrigem(info))+'</b>\n';
    const declared=r.d?.srcCRS||r.srcCRS,interpreted=info.crs;
    if(declared&&declared!==interpreted)out+=`<span style="color:var(--amber)">${esc(r.name)}: o GeoTIFF declara ${esc(declared)}, mas a superfície está interpretada em ${esc(interpreted)} no mapa. Perfil calculado nessa mesma referência. Confira o CRS do projeto antes de usar coordenadas de localização.</span>\n`;
  });
  // aviso: passo muito menor que a célula não cria detalhe — só interpola
  if(rs.length&&step < csMin*0.5)
    out+=`<span style="color:var(--amber)">Passo (${step.toLocaleString('pt-BR',{maximumSignificantDigits:6})} m) menor que metade da célula (${csMin.toFixed(2)} m): os pontos extras são interpolação, não dado novo.</span>\n`;
  prof.series.forEach(sr=>{ let lo=Infinity,hi=-Infinity;for(const z of sr.z)if(Number.isFinite(z)){lo=Math.min(lo,z);hi=Math.max(hi,z);}
    if(Number.isFinite(lo)) out+=`${esc(sr.name)}: z <b>${lo.toFixed(1)}</b>–<b>${hi.toFixed(1)}</b> m · Δ ${(hi-lo).toFixed(1)} m${sr.method==='native-vector'?' · cotas da própria linha':sr.method==='intersections'?' · interpolação entre cruzamentos':sr.method==='mixed-vector'?' · cotas da linha e cruzamentos':''}\n`;
    else out+=`${esc(sr.name)}: fora da linha\n`; });
  document.getElementById('prOut').innerHTML=out;
  document.getElementById('prBtns').style.display='block';
  (function(){                                   // superfícies p/ o embasamento do GEO5
    const sf=document.getElementById('g5EmbSurf'); if(!sf||!prof||!prof.series) return;
    sf.innerHTML=prof.series.map(s=>'<option>'+esc(s.name)+'</option>').join('');
  })();
  refreshBishopPanel();
  if(typeof drawBishopFig==='function') drawBishopFig();   // limpa a figura da ruptura
}
/* Salva o alinhamento do perfil como camada de linha, no padrão do app.
   O eixo conserva sua camada ao regenerar, inclusive após renomear ou mover.
   Os atributos e as demais feições da camada continuam associados a ela.     */
function profAtributosDoEixo(prof,V){
  const par=V[0]+'-'+V[V.length-1];
  const props={PERFIL:par, INICIO:V[0], FIM:V[V.length-1],
    VERTICES:V.join('-'),                       // ex.: A-B-C-D-E
    COMPR_M:+(prof.total||0).toFixed(1),
    Z_MIN:null, Z_MAX:null};
  let lo=Infinity,hi=-Infinity;
  prof.series.forEach(sr=>{for(const z of sr.z)if(Number.isFinite(z)){lo=Math.min(lo,z);hi=Math.max(hi,z);}});
  if(Number.isFinite(lo)){props.Z_MIN=+lo.toFixed(2);props.Z_MAX=+hi.toFixed(2);}
  return props;
}
function profSalvaLinha(prof, ptsCRS, ve=profExageroVertical(true), eixo=S.prof.axisSelection){
  if(!ptsCRS||ptsCRS.length<2||ve==null)return null;
  const V=profRotulosVertices(prof.nome, ptsCRS.length);
  const par=`${V[0]}-${V[V.length-1]}`;
  const nome=/^[A-Za-z0-9]{1,3}$/.test(prof.nome)?`Perfil ${par}`:prof.nome;
  const props=profAtributosDoEixo(prof,V);
  const fields=[{name:'PERFIL',type:'C',length:20},{name:'INICIO',type:'C',length:5},
    {name:'FIM',type:'C',length:5},{name:'VERTICES',type:'C',length:60},
    {name:'COMPR_M',type:'N',length:12,decimal:1},
    {name:'Z_MIN',type:'N',length:12,decimal:2},{name:'Z_MAX',type:'N',length:12,decimal:2}];
  profLimpaPrevia();
  let saved=S.prof.savedAxis;
  const manterOrigem=!eixo&&saved?.result===prof;
  const fonte=manterOrigem?saved.fonte:eixo?.layer.features[eixo.idx],parte=manterOrigem?saved.parte:eixo?.partIdx;
  if(saved&&(saved.name!==prof.nome||!S.layers.includes(saved.layer)||!saved.layer.features.includes(saved.feature)||
    (saved.result!==prof&&(saved.fonte!==fonte||saved.parte!==parte))))saved=null;
  if(!saved&&eixo&&S.layers.includes(eixo.layer)&&profEixoSalvo(fonte)&&(fonte.profileAxisName===prof.nome||(!fonte.profileAxisName&&fonte.props.PERFIL===par))){
    saved={layer:eixo.layer,feature:fonte};
  }
  if(!saved)saved=profBuscaMesmaOrigem(eixo,prof.nome,ptsCRS);
  if(saved&&!canEditLayer(saved.layer))saved=null;
  let layer=saved?.layer;
  const crs=layer?.crs||S.workCRS;
  const geom=ptsCRS.map(([x,y])=>crs===S.workCRS?[x,y]:reproj(S.workCRS,crs,x,y));
  const feat={...saved?.feature,geom,multi:false,profileAxisName:prof.nome,profileChart:profDadosDoGrafico(prof,ve,S.prof.bishop),props:{...saved?.feature.props,...props}};
  feat.profilePngName=profArquivoParaEixo(prof.nome,saved?.feature);
  if(eixo&&fonte!==saved?.feature)feat.profileAxisSource={layerId:eixo.layer.id,idx:eixo.idx,partIdx:eixo.partIdx};
  if(saved){
    delete feat.zg;
    const idx=layer.features.indexOf(saved.feature);
    layer.features=layer.features.slice();layer.features[idx]=feat;
    const existing=new Set((layer.fields||[]).map(field=>field.name));
    layer.fields=[...(layer.fields||[]),...fields.filter(field=>!existing.has(field.name))];
    const axis=S.prof.axisSelection;
    if(axis?.layer===layer&&axis.idx===idx)axis.feature=feat;
    drawLayer(layer);
  }else{
    const usados=new Set(S.layers.map(L=>L.name));
    let nomeLivre=nome;
    for(let n=2;usados.has(nomeLivre);n++)nomeLivre=nome+' ('+n+')';
    layer=addLayer({name:nomeLivre,gtype:'line',crs,features:[feat],fields,color:'#ff5252',labelField:'PERFIL'});
    layer.sym.dash='6 4';drawLayer(layer);
  }
  S.prof.savedAxis={layer,feature:feat,name:prof.nome,result:prof,fonte:saved&&fonte===saved.feature?feat:fonte,parte};
  prof.axisSignature=profChaveDaGeometria(layer,feat);feat.profileChart.axisSignature=prof.axisSignature;
  prof.layerTitle=layer.name;
  const folha=profFolhaDecoracao(layer,feat);
  if(folha)prof.axisDecor=folha;else delete prof.axisDecor;
  drawProfChart(prof,ve);
  window.GeoMineSessionAutosave?.markDirty('perfil gerado');
  refreshUI();
  toast('Alinhamento '+(saved?'atualizado':'salvo')+' em “'+layer.name+'”');
  return layer;
}
/* O desenho de cada eixo leva suas próprias amostras, escala e simbologia no .ccmgis. */
function profDadosDoGrafico(prof,ve,bishop){
  const grafico={
    nome:prof.nome,layerTitle:prof.layerTitle,ve,total:prof.total,dist:prof.dist,vertDist:prof.vertDist,
    ...(prof.axisDecor?{axisDecor:prof.axisDecor}:{}),...(prof.axisSignature?{axisSignature:prof.axisSignature}:{}),
    ...(prof.samplingStep>0?{samplingStep:prof.samplingStep}:{}),
    ...(prof.samplingOptions?{samplingOptions:{...prof.samplingOptions}}:{}),
    series:prof.series.map((s,i)=>({name:s.name,sourceName:s.sourceName||s.name,sourceKey:s.sourceKey,z:s.z,...(s.gridSource?{gridSource:{...s.gridSource}}:{}),style:{...(s.style||profEstiloPadrao(i))}}))
  };
  if(bishop?.circle){
    const {FS,circle,xa,xb,dist,zb,zw}=bishop;
    grafico.bishop={FS,circle:{...circle},xa,xb,dist,zb,zw};
  }
  return grafico;
}

function profNomePNG(nome){
  return 'perfil_'+String(nome||'A').replace(/[^\w-]+/g,'_')+'.png';
}
function profArquivoParaEixo(nome,anterior){
  if(anterior?.profilePngName)return anterior.profilePngName;
  const base=profNomePNG(nome),usados=new Set();
  for(const layer of S.layers)if(layer.gtype==='line'){
    for(const f of layer.features)if(f!==anterior&&profEixoSalvo(f)){
      usados.add((f.profilePngName||profNomePNG(f.profileAxisName||f.props?.INICIO)).toLowerCase());
    }
  }
  let arquivo=base;
  for(let i=2;usados.has(arquivo.toLowerCase());i++)arquivo=base.slice(0,-4)+'_'+i+'.png';
  return arquivo;
}

async function profPNG(prof,ve){
  const cv=document.createElement('canvas');
  try{
    await document.fonts?.ready;
    if(drawProfChart(prof,ve,cv)==null)throw new Error('Gráfico indisponível');
    return await layoutPNG300(cv);
  }finally{cv.width=1;cv.height=1;}
}

function profSincronizaTituloAberto(){
  const salvo=S.prof?.savedAxis,prof=S.prof?.result;
  if(!prof||salvo?.result!==prof||salvo.layer.name===prof.layerTitle||
      !S.layers.includes(salvo.layer)||!salvo.layer.features.includes(salvo.feature))return;
  prof.layerTitle=salvo.layer.name;
  const resumo=document.querySelector('#prOut [data-prof-titulo]');
  if(resumo)resumo.textContent=prof.layerTitle;
  drawProfChart(prof,salvo.feature.profileChart?.ve??profExageroVertical());
}
function profAtualizaGraficoSalvo(prof,ve){
  const alvo=S.prof.savedAxis;
  if(alvo?.result!==prof||alvo.name!==prof.nome||!S.layers.includes(alvo.layer)||
     !alvo.layer.features.includes(alvo.feature)||!canEditLayer(alvo.layer))return;
  if(prof.axisSignature&&prof.axisSignature!==profChaveDaGeometria(alvo.layer,alvo.feature))return;
  alvo.feature.profileChart=profDadosDoGrafico(prof,ve,S.prof.bishop);
  profGuardaPNG(alvo.layer,alvo.feature);
  window.GeoMineSessionAutosave?.markDirty('gráfico do perfil');
  if(activeLayer()===alvo.layer)propRefresh();
}

function profDataURL(blob){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(reader.error||new Error('Falha ao ler a imagem'));
    reader.readAsDataURL(blob);
  });
}

// Reutiliza a imagem pronta nos redesenhos do dock. O compartilhamento no iPad
// precisa receber o arquivo dentro do toque, depois de encerrada a renderização.
const profImagens=new WeakMap();
function profArquivoDaCamada(layer,f,perfis){
  const varios=(perfis||layer.features.filter(profEixoSalvo)).length>1;
  const sufixo=varios?' - '+(f.props?.PERFIL||f.profileAxisName||'Perfil')+' #'+(layer.features.indexOf(f)+1):'';
  return profNomeDownload(layer.name+sufixo);
}
function profPngComCabecalho(g,titulo){
  return !!g.png&&g.pngTitle===titulo&&g.pngLayout==='cabecalho-camada';
}
function profDadosDaImagem(g,titulo,url){
  const campos={layerTitle:titulo,pngTitle:titulo,pngLayout:'cabecalho-camada',png:url};
  if(!g.dist?.length||!g.series?.length){
    campos.originalPng=g.originalPng||g.png;
    if(!g.originalPng&&g.pngTitle)campos.originalPngTitle=g.pngTitle;
  }
  return campos;
}
function profRegistraImagem(layer,f,grafico,titulo,url){
  if(f.profileChart!==grafico||layer.name!==titulo||!canEditLayer(layer)||profPngComCabecalho(grafico,titulo))return;
  Object.assign(grafico,profDadosDaImagem(grafico,titulo,url));
  window.GeoMineSessionAutosave?.markDirty('PNG do perfil');
}

// Um PNG antigo pode ser a única cópia de um perfil. Reconhece o título nas
// margens do modelo GeoMine antes de substituir texto na cópia de apresentação.
function profTituloNaMargem(ctx,w,h,texto){
  const k=w/860;
  if(!texto||h/k<165)return null;
  function manchas(y,altura,espaco){
    const dados=ctx.getImageData(0,y,w,altura).data,grupos=[];
    let ultima=-Infinity;
    for(let x=0;x<w;x++){
      let escuro=false;
      for(let j=0,i=x*4;j<altura;j++,i+=w*4){
        if(dados[i+3]>180&&Math.max(dados[i],dados[i+1],dados[i+2])<140){escuro=true;break;}
      }
      if(!escuro)continue;
      if(x-ultima>espaco)grupos.push({x,fim:x});else grupos.at(-1).fim=x;
      ultima=x;
    }
    return grupos;
  }
  const moldura=manchas(Math.round(18*k),1,1).find(g=>g.fim-g.x>w*.12&&Math.abs((g.fim+g.x)/2-450*k)<3*k);
  if(!moldura)return null;
  const base=manchas(Math.round(h-40*k),1,1).some(g=>Math.abs(g.x-moldura.x)<2*k&&Math.abs(g.fim-moldura.fim)<2*k);
  if(!base)return null;
  const centro=(moldura.x+moldura.fim)/2,largura=ctx.measureText(texto).width;
  for(const topo of [false,true]){
    const y=topo?0:Math.round(h-20*k),altura=Math.floor(k*(topo?16:18));
    const grupos=manchas(y,Math.max(1,altura),7*k);
    for(let i=0;i<grupos.length;i++){
      const {x,fim}=grupos[i],ancora=topo?(x+fim)/2:x;
      if(Math.abs(ancora-(topo?centro:moldura.x))>3*k||
          Math.abs(fim-x-largura)>Math.max(4*k,largura*.22))continue;
      return {x:x-k,fim:fim+k,y,altura};
    }
  }
  return null;
}
async function profPNGArquivado(grafico,titulo,f){
  const img=new Image();img.src=grafico.originalPng||grafico.png;
  await Promise.all([img.decode(),document.fonts?.ready]);
  const w=img.naturalWidth,h=img.naturalHeight,k=w/860,faixa=Math.max(1,Math.round(profAlturaCabecalho*k));
  const cv=document.createElement('canvas');
  try{
    cv.width=w;cv.height=h;
    const ctx=cv.getContext('2d');
    ctx.drawImage(img,0,0);ctx.font='600 '+(13*k)+'px Signika, sans-serif';
    const n=profPartesDoEixo(f)[0]?.length||2;
    const nomes=[grafico.originalPngTitle||(!grafico.originalPng&&grafico.pngTitle),grafico.axisDecor?.titulo,
      profTituloVertices(f.profileAxisName||f.props?.INICIO||'A',n)];
    for(const antigo of new Set(nomes.filter(Boolean))){
      const area=profTituloNaMargem(ctx,w,h,antigo);
      if(!area)continue;
      ctx.fillStyle='#fff';
      ctx.fillRect(Math.floor(area.x),area.y,Math.ceil(area.fim)-Math.floor(area.x)+1,area.altura);
      break;
    }
    const saida=document.createElement('canvas');
    try{
      const escala=Math.min(1,16384/w,16384/(h+faixa),Math.sqrt(16000000/(w*(h+faixa))));
      saida.width=Math.max(1,Math.floor(w*escala));saida.height=Math.max(1,Math.floor((h+faixa)*escala));
      const c=saida.getContext('2d');c.scale(escala,escala);c.fillStyle='#fff';c.fillRect(0,0,w,h+faixa);
      c.drawImage(cv,0,faixa);c.scale(k,k);profDesenhaCabecalho(c,titulo,w/k);
      return await layoutPNG300(saida);
    }finally{saida.width=saida.height=1;}
  }finally{cv.width=cv.height=1;}
}
function profImagem(grafico,titulo,f){
  const anterior=profImagens.get(grafico);
  if(anterior?.titulo===titulo)return anterior.promessa;
  const entrada={titulo};
  entrada.promessa=(async()=>{
    const amostras=grafico.series?.length&&grafico.dist?.length;
    if(typeof grafico.png==='string'&&(!amostras||profPngComCabecalho(grafico,titulo))){
      const prefix='data:image/png;base64,';
      if(!grafico.png.startsWith(prefix+'iVBORw0KGgo'))throw new Error('PNG do perfil inválido');
      if(profPngComCabecalho(grafico,titulo)){
        return {url:grafico.png,blob:new Blob([b64ToBytes(grafico.png.slice(prefix.length))],{type:'image/png'})};
      }
      const blob=await profPNGArquivado(grafico,titulo,f);
      return {blob,url:await profDataURL(blob)};
    }
    const blob=await profPNG({...grafico,layerTitle:titulo},grafico.ve);
    return {blob,url:await profDataURL(blob)};
  })().catch(e=>{
    if(profImagens.get(grafico)===entrada)profImagens.delete(grafico);
    throw e;
  });
  profImagens.set(grafico,entrada);
  return entrada.promessa;
}

async function profImagensParaGravar(){
  const imagens=new Map(),sessao=S.prof;
  for(const L of S.layers){
    if(L.gtype!=='line')continue;
    for(const f of L.features){
      if(S.prof!==sessao)return imagens;
      if(profEixoSalvo(f)&&!await GeoMinePerfilDinamico.aguardar(L,f))continue;
      const g=f.profileChart,titulo=L.name;
      if(!g||g.noValidSamples||profPngComCabecalho(g,titulo)||(!g.png&&(!g.series?.length||!g.dist?.length)))continue;
      try{
        const {url}=await profImagem(g,titulo,f);
        if(!imagens.has(L))imagens.set(L,new Map());
        imagens.get(L).set(f,{g,titulo,grafico:{...g,...profDadosDaImagem(g,titulo,url)}});
      }catch(e){
        console.warn('Não foi possível atualizar a imagem de “'+titulo+'” na cópia do projeto.',e);
      }
    }
  }
  return imagens;
}
function profFeicoesParaGravar(L,imagens){
  const prontas=imagens?.get(L);
  if(!prontas)return L.features;
  return L.features.map(f=>{
    const item=prontas.get(f);
    return item&&item.g===f.profileChart&&item.titulo===L.name?{...f,profileChart:item.grafico}:f;
  });
}

function profNomeDownload(nome){
  return String(nome||'Perfil').replace(/[\\/:*?"<>|\x00-\x1f]/g,'_')+'.png';
}
// Cada local mantém o arquivo publicado até a próxima imagem. O clique no link
// entrega o download ao navegador, inclusive quando o projeto está offline.
const profDownloads=new Map();
function profLiberaDownload(local){
  const anterior=profDownloads.get(local);
  if(!anterior)return;
  profDownloads.delete(local);
  if(anterior.usado)setTimeout(()=>URL.revokeObjectURL(anterior.url),60000);
  else URL.revokeObjectURL(anterior.url);
}
function profPreparaDownload(link,blob,nome,local){
  let item=profDownloads.get(local);
  if(!item||item.blob!==blob||item.nome!==nome){
    profLiberaDownload(local);
    const anexo=new File([blob],nome,{type:'application/octet-stream'});
    item={blob,nome,url:URL.createObjectURL(anexo),usado:false};
    profDownloads.set(local,item);
  }
  link.href=item.url;link.download=nome;link.title='Baixar em Downloads';
  link.onclick=()=>{item.usado=true;};
}
function profLinkPNG(blob,nome){
  const link=document.createElement('a');
  link.className='mini pr-baixar';link.textContent='Baixar PNG';
  profPreparaDownload(link,blob,nome,'propriedades');
  return link;
}

function profMostraFoto(url,nome){
  document.getElementById('profFotoOriginal')?.close();
  const dialog=document.createElement('dialog');
  dialog.id='profFotoOriginal';dialog.setAttribute('aria-label','Salvar em Fotos');
  dialog.innerHTML='<div class="modal-h"><b>Salvar em Fotos</b><button type="button" class="mini" autofocus>Fechar</button></div>'+
    '<div class="modal-b"><p class="hint">Mantenha a imagem pressionada e escolha “Salvar em Fotos” ou “Salvar Imagem”.</p></div>';
  const img=new Image();img.alt=nome;img.src=url;
  dialog.lastElementChild.append(img);
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.onclose=()=>dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}
function profAcaoFotos(acoes,imagem,nome){
  const ios=/iPad|iPhone|iPod/i.test(navigator.userAgent)||/Mac/i.test(navigator.platform)&&navigator.maxTouchPoints>1;
  const toque=ios||navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches;
  const arquivo=new File([imagem.blob],nome,{type:'image/png'}),dados={files:[arquivo]};
  let aceita=typeof navigator.share==='function';
  try{if(aceita&&typeof navigator.canShare==='function')aceita=navigator.canShare(dados);}catch{aceita=false;}
  if(!aceita&&!toque)return;
  const botao=document.createElement('button');botao.type='button';botao.className='mini';
  botao.textContent=ios||!aceita?'Salvar em Fotos':'Compartilhar';
  botao.onclick=async()=>{
    if(aceita){
      try{await navigator.share(dados);return;}
      catch(e){if(e?.name==='AbortError')return;}
    }
    if(botao.isConnected)profMostraFoto(imagem.url,nome);
  };
  acoes.append(botao);
}

// Guarda a imagem na mesma feição que já contém as amostras e a escala.
// Se o projeto for salvo enquanto o PNG codifica, essas amostras já estão no arquivo.
function profGuardaPNG(layer,f){
  const grafico=f.profileChart,sessao=S.prof,link=document.getElementById('prDownloadPNG');
  if(!grafico?.dist?.length||!grafico.series?.length)return;
  const titulo=layer.name;
  const atual=()=>S.prof===sessao&&S.layers.includes(layer)&&layer.features.includes(f)&&f.profileChart===grafico&&layer.name===titulo;
  const noComando=()=>sessao.savedAxis?.feature===f&&sessao.savedAxis.result===sessao.result;
  if(noComando()){
    link.removeAttribute('href');link.setAttribute('aria-disabled','true');link.title='Preparando PNG…';
  }
  Promise.resolve().then(async()=>{
    if(!atual())return;
    const {url,blob}=await profImagem(grafico,titulo,f);
    if(!atual())return;
    profRegistraImagem(layer,f,grafico,titulo,url);
    if(noComando()){
      profPreparaDownload(link,blob,profArquivoDaCamada(layer,f),'comando');
      link.removeAttribute('aria-disabled');
    }
  }).catch(e=>{if(atual()&&noComando())link.title='Falha ao preparar o PNG: '+e.message;});
}

async function profGraficoDoArquivo(arquivo){
  const url=await profDataURL(new Blob([arquivo],{type:'image/png'}));
  if(!url.startsWith('data:image/png;base64,iVBORw0KGgo'))throw new Error('O arquivo encontrado não é um PNG válido.');
  const img=new Image();img.src=url;await img.decode();
  return {png:url};
}

// Em arquivos antigos o nome da camada pode ter sido alterado depois da exportação.
function profNomeExportadoAnterior(f){
  if(f.profilePngName)return f.profilePngName;
  if(f.profileAxisName)return profNomePNG(f.profileAxisName);
  const p=f.props;
  if(p&&/^[A-Za-z]$/.test(p.INICIO))return profNomePNG(p.INICIO);
  return '';
}

async function profPNGDaPastaLocal(registro,nome,interativo){
  const pasta=registro.folder;
  if(await pasta.queryPermission({mode:'read'})!=='granted'){
    if(!interativo||await pasta.requestPermission({mode:'read'})!=='granted')return null;
  }
  let handle;
  try{handle=await pasta.getFileHandle(nome);}
  catch(e){if(e.name==='NotFoundError')return null;throw e;}
  // Uma pasta compartilhada por dois projetos pode conter dois "perfil_A.png" de origens diferentes.
  let encontrou=false;
  for await(const item of pasta.values()){
    if(item.kind!=='file'||!/\.(?:ccmgis|alagis|geocampo)$/i.test(item.name))continue;
    if(item.name!==registro.name)return null;
    encontrou=true;
  }
  return encontrou?handle.getFile():null;
}

const profImagensAnteriores=new WeakMap();
function profBuscaPNGAnterior(L,f,interativo){
  const anterior=profImagensAnteriores.get(f);
  if(anterior&&(!interativo||anterior.grafico||(anterior.interativo&&anterior.pendente)))return anterior.promessa;
  const sessao=S.prof,projeto=S.projectId,nome=profNomeExportadoAnterior(f);
  const entrada={pendente:true,interativo};
  entrada.promessa=(async()=>{
    if(!nome)throw Error('O eixo antigo não registra o nome do PNG. Escolha o arquivo já exportado.');
    if(S.layers.some(l=>l.gtype==='line'&&l.features.some(outro=>outro!==f&&profEixoSalvo(outro)&&
        profNomeExportadoAnterior(outro).toLowerCase()===nome.toLowerCase()))){
      throw Error('Há mais de um eixo com o nome de exportação '+nome+'. Escolha o PNG deste perfil.');
    }
    const registro=window.GeoMineProjectTabSession?.state?.().record;
    let arquivo=null;
    if(registro?.projectId===projeto&&registro.source?.kind!=='drive'&&registro.folder?.kind==='directory'){
      arquivo=await profPNGDaPastaLocal(registro,nome,interativo);
    }
    if(!arquivo)arquivo=await window.GeoMineDriveSave?.readProfileExport?.(projeto,nome,interativo);
    if(!arquivo)throw Error('O PNG '+nome+' não foi encontrado na pasta do projeto. Você pode vincular a cópia exportada.');
    const grafico=await profGraficoDoArquivo(arquivo);
    if(profImagensAnteriores.get(f)!==entrada||S.prof!==sessao||S.projectId!==projeto||!S.layers.includes(L)||!L.features.includes(f))return null;
    entrada.grafico=f.profileChart||grafico;
    if(!f.profileChart&&canEditLayer(L)){
      f.profileChart=grafico;
      window.GeoMineSessionAutosave?.markDirty('PNG original do perfil');
    }
    return entrada.grafico;
  })().finally(()=>{entrada.pendente=false;});
  profImagensAnteriores.set(f,entrada);
  return entrada.promessa;
}

function profFichaAnterior(corpo,L,f,atualizar){
  corpo.innerHTML='<div data-prof-antigo><div class="pr-acoes"><button type="button" class="mini pr-baixar" data-prof-baixar>Localizar PNG</button></div>'+
    '<div class="hint" role="status">Localizando a imagem salva na pasta do projeto…</div>'+
    '<div class="pr-acoes" data-prof-opcoes hidden><button type="button" class="mini" data-prof-vincular>Vincular PNG</button>'+
    '<button type="button" class="mini" data-prof-gerar>Gerar pelo eixo</button></div><input type="file" accept="image/png,.png" hidden></div>';
  const painel=corpo.firstElementChild,botao=painel.querySelector('[data-prof-baixar]'),status=painel.querySelector('[role=status]');
  const opcoes=painel.querySelector('[data-prof-opcoes]'),input=painel.querySelector('input');
  async function buscar(interativo){
    if(interativo){botao.disabled=true;status.textContent='Buscando o PNG do perfil…';}
    try{
      const grafico=await profBuscaPNGAnterior(L,f,interativo);
      if(!grafico||!painel.isConnected||activeLayer()!==L)return;
      atualizar(interativo);
    }catch(e){
      if(!painel.isConnected||(!interativo&&botao.disabled))return;
      if(e.code==='drive/authorization-needed'){
        botao.textContent='Acessar PNG no Drive';
        status.textContent='Autorize a leitura da imagem já exportada.';
      }else status.textContent=e.message;
      opcoes.hidden=false;
    }finally{if(interativo)botao.disabled=false;}
  }
  painel.querySelector('[data-prof-vincular]').onclick=()=>{if(canEditLayer(L,true))input.click();};
  input.onchange=()=>profVinculaPNG(L,f,input.files[0]);
  painel.querySelector('[data-prof-gerar]').onclick=()=>profGerarPeloEixo(L,f);
  botao.onclick=()=>buscar(true);
  buscar(false);
}

function profGerarPeloEixo(L,f){
  if(!S.layers.includes(L)||!L.features.includes(f)||!canEditLayer(L,true))return;
  document.querySelector('#ribCats [data-cat-id="topografia"]')?.click();
  document.querySelector('#ribbon [aria-label="Perfil Longitudinal"]')?.click();
  const inicio=f.props.INICIO||'A';
  const nome=f.profileAxisName||(/1$/.test(inicio)&&f.geom.length>2?inicio.slice(0,-1)+' · '+L.name:inicio);
  document.getElementById('prName').value=nome;
  profEscolheEixo(String(L.id)+':'+L.features.indexOf(f)+':0');
  profRenderAxisChoices();
  profUseVectorAxis();
  if(S.prof.axisSelection?.feature===f)S.prof.savedAxis={layer:L,feature:f,name:nome,fonte:f,parte:0};
}

async function profVinculaPNG(L,f,arquivo){
  if(!arquivo||!canEditLayer(L,true))return;
  const anterior=f.profileChart;
  try{
    const grafico=await profGraficoDoArquivo(arquivo);
    if(!S.layers.includes(L)||!L.features.includes(f)||f.profileChart!==anterior||!canEditLayer(L,true))return;
    grafico.axisSignature=profChaveDaGeometria(L,f);f.profileChart=grafico;
    window.GeoMineSessionAutosave?.markDirty('imagem do perfil');
    if(activeLayer()===L)propRefresh();
  }catch(e){toast('Falha ao vincular o PNG: '+e.message);}
}

/* O gráfico pertence à geometria e às fontes do próprio eixo, inclusive após
   reabrir o projeto. Uma leitura antiga nunca pode substituir uma edição nova. */
window.GeoMinePerfilDinamico=(()=>{
  const origens=new WeakMap(), trabalhos=new WeakMap();
  let painelAgendado=false;

  function avisar(L){
    if(painelAgendado||activeLayer()!==L||document.body.classList.contains('prop-dock-collapsed'))return;
    painelAgendado=true;
    requestAnimationFrame(()=>{painelAgendado=false;propRefresh();});
  }
  function fontesDoGrafico(g){
    if(!g?.series?.length)throw Error('Este perfil foi salvo como imagem. Escolha as fontes para calcular o gráfico na nova posição.');
    return g.series.map(serie=>{
      const chave=serie.sourceKey;
      let candidatas;
      if(chave?.startsWith('R:'))candidatas=S.rasters.filter(r=>'R:'+r.id===chave&&r.d);
      else if(chave?.startsWith('L:'))candidatas=S.layers.filter(l=>'L:'+l.id===chave&&l.gtype==='line');
      else{
        const nome=serie.sourceName||serie.name;
        candidatas=[...S.rasters.filter(r=>r.d),...S.layers.filter(l=>l.gtype==='line'&&profLinhaTemZ(l))].filter(o=>o.name===nome);
      }
      if(candidatas.length!==1){
        const erro=Error('Confira a fonte de “'+serie.name+'” para atualizar este perfil.');
        erro.definirFontes=true;throw erro;
      }
      return {serie,origem:candidatas[0]};
    });
  }
  function eixoVetorial(L,f,linhas){
    if(linhas.includes(L))return {layer:L,idx:L.features.indexOf(f),partIdx:0};
    const ref=f.profileAxisSource;
    const origem=ref&&linhas.find(l=>String(l.id)===String(ref.layerId));
    return origem?.features[ref.idx]?{layer:origem,idx:ref.idx,partIdx:ref.partIdx}:null;
  }
  async function recalcular(L,f,t){
    const g=t.grafico,projeto=S.projectId,sessao=S.prof,crs=S.workCRS;
    const partes=profPartesDoEixo(f);
    if(partes.length!==1||partes[0].length<2)throw Error('O perfil precisa de um traçado contínuo com pelo menos dois vértices.');
    const pontos=partes[0].map(([x,y])=>reproj(L.crs||crs,crs,x,y).slice(0,2));
    t.pontos=pontos;
    const fontes=fontesDoGrafico(g),rs=fontes.filter(o=>S.rasters.includes(o.origem)).map(o=>o.origem),
      ls=fontes.filter(o=>S.layers.includes(o.origem)).map(o=>o.origem);
    const atual=()=>!t.controller.signal.aborted&&trabalhos.get(f)===t&&S.prof===sessao&&
      S.projectId===projeto&&S.workCRS===crs&&f.profileChart===g&&S.layers.includes(L)&&L.features.includes(f)&&
      rs.every(r=>S.rasters.includes(r))&&ls.every(l=>S.layers.includes(l));
    const ctx={current:atual,signal:t.controller.signal,gradesDoPerfil:new Map(fontes.map(o=>[o.origem,o.serie.gridSource]))};
    const opcoes=g.samplingOptions||{step:g.samplingStep,method:g.method||'bilinear'};
    const {prof,csMin}=await profAmostraDoEixo(pontos,rs,ls,opcoes,eixoVetorial(L,f,ls),ctx);
    const series=new Map(prof.series.map(s=>[s.sourceKey,s]));
    prof.series=fontes.map(({origem,serie})=>{
      const s=series.get((rs.includes(origem)?'R:':'L:')+origem.id);
      return {...s,sourceName:origem.name,name:serie.name,style:serie.style};
    });
    // As cotas que o usuário escolheu para as anotações também pertencem à posição do eixo.
    const decor=f.profileDecor,rd=decor?.raster;
    let novasCotas;
    if(rd&&decor.fonte==='raster:'+rd.id&&(decor.z||decor.graus||decor.desnivel||decor.percentual)){
      const r=S.rasters.find(o=>String(o.id)===String(rd.id));
      if(r){
        const mesma=prof.series.find(s=>s.sourceKey==='R:'+r.id&&s.method==='bilinear'&&
          s.gridSource?.kind===rd.gridSource?.kind);
        if(mesma)novasCotas={cotas:prof.vertDist.map(d=>profCotaNaEstacao(prof.dist,mesma.z,d)),gridSource:mesma.gridSource};
        else{
          try{
            const leitura=await profComFontes([r],{...ctx,gradesDoPerfil:new Map([[r,rd.gridSource]])},()=>({pts:pontos}),'bilinear');
            novasCotas={cotas:leitura.series[0].z.map(z=>Number.isFinite(z)?z:null),gridSource:leitura.series[0].gridSource};
          }catch(e){profChecaLeitura(ctx);} // Uma anotação sem cota usa o traço de dado ausente.
        }
      }
    }
    profChecaLeitura(ctx);
    if(profChaveDaGeometria(L,f)!==t.assinatura){observar(L,f);return;}
    if(!canEditLayer(L))throw Error('Desbloqueie a camada para atualizar o perfil.');
    if(novasCotas&&f.profileDecor===decor)decor.raster={...rd,...novasCotas,geometria:t.assinatura};
    prof.nome=g.nome||f.profileAxisName||f.props?.INICIO||'A';
    prof.layerTitle=L.name;prof.axisSignature=t.assinatura;
    const atributos=profAtributosDoEixo(prof,profNomesDosVertices(f,pontos.length,null));
    const ve=g.ve>0?g.ve:2;
    const novo=profDadosDoGrafico(prof,ve,null);
    if(atributos.Z_MIN===null)novo.noValidSamples=true;
    Object.assign(f.props||={},atributos);
    f.profileChart=novo;
    const folha=profFolhaDecoracao(L,f);
    if(folha)novo.axisDecor=prof.axisDecor=folha;
    trabalhos.delete(f);
    const salvo=sessao.savedAxis;
    if(salvo?.feature===f&&(sessao.eixoEmAtualizacao===f||sessao.result&&salvo.result===sessao.result)){
      sessao.bishop=null;sessao.line=pontos;
      if(!novo.noValidSamples){
        delete sessao.eixoEmAtualizacao;
        salvo.result=sessao.result=prof;
        profMostraResultado(prof,rs,ls,csMin);
        drawProfChart(prof,ve);
      }else suspenderComando(f,'O eixo está fora das áreas com cotas válidas.');
    }
    if(!S._vtxDragging&&!(typeof ED!=='undefined'&&ED.drag)&&f.profileDecor)drawLayer(L);
    window.GeoMineSessionAutosave?.markDirty('perfil recalculado');
    avisar(L);
  }
  function suspenderComando(f,mensagem){
    const s=S.prof;
    if(s.savedAxis?.feature!==f||!(s.eixoEmAtualizacao===f||s.result&&s.result===s.savedAxis.result))return;
    s.eixoEmAtualizacao=f;s.result=null;s.bishop=null;
    for(const id of ['profChart','prBtns','prStyleBox'])document.getElementById(id).style.display='none';
    document.getElementById('prOut').textContent=mensagem;
    document.getElementById('bshOut').textContent='Nenhuma análise executada.';
    refreshBishopPanel();
  }
  function observar(L,f){
    if(!profEixoSalvo(f)||!S.layers.includes(L))return null;
    const g=f.profileChart,assinatura=profChaveDaGeometria(L,f);
    const origem=g?.axisSignature||f.profileArchiveAxis||origens.get(f)||assinatura;
    origens.set(f,origem);
    const anterior=trabalhos.get(f);
    if(assinatura===origem){
      if(anterior){
        anterior.controller.abort();trabalhos.delete(f);avisar(L);
        if(g?.series?.length&&canEditLayer(L)){
          const nomes=profNomesDosVertices(f,profPartesDoEixo(f)[0].length,null);
          Object.assign(f.props||={},profAtributosDoEixo(g,nomes));
        }
        const salvo=S.prof.savedAxis;
        if(S.prof.eixoEmAtualizacao===f&&salvo?.feature===f&&salvo.result?.axisSignature===assinatura){
          delete S.prof.eixoEmAtualizacao;
          S.prof.result=salvo.result;S.prof.line=salvo.result.vertices;
          document.getElementById('prBtns').style.display='block';
          document.getElementById('prOut').textContent='Extensão do perfil: '+fmtLen(g.total);
          profAtualizaEditorEstilos(salvo.result);drawProfChart(salvo.result,g.ve);
        }
      }
      return null;
    }
    if(anterior?.assinatura===assinatura&&anterior.grafico===g){
      const d=anterior.raster?.d;
      const desbloqueado=anterior.bloqueado&&canEditLayer(L);
      if(!desbloqueado&&(!d||d===anterior.grade&&d._img0===anterior.imagem&&d._full===anterior.integral))return anterior;
    }
    anterior?.controller.abort();
    // Arquivos anteriores à assinatura guardam a posição conhecida antes da primeira edição.
    if(g&&!g.axisSignature)g.axisSignature=origem;
    if(!g&&!f.profileArchiveAxis)f.profileArchiveAxis=origem;
    const controller=new AbortController();
    const t={assinatura,grafico:g,controller,prazo:anterior?.prazo||performance.now()+100};
    trabalhos.set(f,t);
    const mensagem='Atualizando o perfil para a nova posição…';
    if(!anterior||anterior.erro){suspenderComando(f,mensagem);avisar(L);}
    t.promessa=(async()=>{
      await new Promise(resolve=>{
        const timer=setTimeout(resolve,Math.max(0,t.prazo-performance.now()));
        controller.signal.addEventListener('abort',()=>{clearTimeout(timer);resolve();},{once:true});
      });
      t.prazo=0;
      if(controller.signal.aborted||!S.layers.includes(L)||!L.features.includes(f))return;
      try{
        if(!canEditLayer(L))throw Error('Desbloqueie a camada para atualizar o perfil.');
        await recalcular(L,f,t);
      }catch(e){
        if(controller.signal.aborted||trabalhos.get(f)!==t||!S.layers.includes(L)||!L.features.includes(f))return;
        t.erro=e.message||'Não foi possível ler as cotas do perfil.';
        t.bloqueado=!canEditLayer(L);
        if(!t.bloqueado&&g?.series?.length&&t.pontos){
          const total=profDistVertices(t.pontos).at(-1),nomes=profNomesDosVertices(f,t.pontos.length,null);
          Object.assign(f.props||={},profAtributosDoEixo({total,series:[]},nomes));
        }
        t.raster=e.rasterDoPerfil;
        t.definirFontes=e.definirFontes||!g?.series?.length;
        t.grade=t.raster?.d;t.imagem=t.grade?._img0;t.integral=t.grade?._full;
        suspenderComando(f,t.erro);avisar(L);
      }
    })();
    return t;
  }
  function camada(L){
    if(L?.gtype==='line')for(const f of L.features)if(f.profileChart||profEixoSalvo(f))observar(L,f);
  }
  async function aguardar(L,f){
    for(;;){
      const t=observar(L,f);
      if(!t)return true;
      await t.promessa;
      if(!S.layers.includes(L)||!L.features.includes(f)||trabalhos.get(f)===t)return false;
    }
  }
  function mostrar(corpo,L,f,t){
    const texto=t?.erro||(t?'Atualizando o perfil para a nova posição…':'O eixo está fora das áreas com cotas válidas.');
    if(corpo._perfilStatus===texto&&corpo._perfilTrabalho===t)return;
    delete corpo._perfilExibido;
    corpo._perfilStatus=texto;corpo._perfilTrabalho=t;
    const status=document.createElement('div');status.className='hint';status.setAttribute('role','status');status.textContent=texto;
    corpo.replaceChildren(status);
    if(!t?.erro||!canEditLayer(L))return;
    const botao=document.createElement('button');botao.type='button';botao.className='mini';
    botao.textContent=t.raster?'Localizar MDT':t.definirFontes?'Definir fontes do perfil':'Tentar novamente';
    botao.onclick=async()=>{
      if(t.raster&&!await GeoMineRasterSourceUI.choose(t.raster,'raster',{preserveCommand:true}))return;
      if(trabalhos.get(f)!==t||!S.layers.includes(L)||!L.features.includes(f))return;
      if(t.definirFontes)return profGerarPeloEixo(L,f);
      trabalhos.delete(f);observar(L,f);
    };
    corpo.append(botao);
  }
  return {observar,camada,aguardar,mostrar};
})();

const profEscolhaDaCamada=new WeakMap();
function profFichaDaCamada(host,L,perfis){
  const card=host.querySelector('[data-prof-ficha]');
  if(!card)return;
  const seletor=card.querySelector('[data-prof-escolha]');
  const selecionada=ppSelectedFeature(L)?.f;
  const anterior=profEscolhaDaCamada.get(L);
  let atual=anterior&&selecionada===anterior.selecionada?anterior.atual:selecionada;
  if(!perfis.includes(atual))atual=perfis[0];
  if(seletor){
    profEscolhaDaCamada.set(L,{selecionada,atual});
    const nomes=perfis.map(f=>(f.props?.PERFIL||f.profileAxisName)+' · #'+(L.features.indexOf(f)+1));
    if(nomes.length!==seletor.length||nomes.some((n,i)=>seletor.options[i].text!==n))
      seletor.replaceChildren(...nomes.map((n,i)=>new Option(n,String(i))));
    seletor.value=String(perfis.indexOf(atual));
    seletor.onchange=()=>{atual=perfis[+seletor.value];profEscolhaDaCamada.set(L,{selecionada,atual});mostrar(atual);};
  }
  mostrar(atual);

  function mostrar(f,avisar=false){
    const trabalho=GeoMinePerfilDinamico.observar(L,f);
    const corpo=card.querySelector('[data-prof-corpo]'),grafico=f.profileChart||profImagensAnteriores.get(f)?.grafico;
    corpo.dataset.profIndice=String(L.features.indexOf(f));
    profEditorDoEixo(card,L,f);
    if(trabalho||grafico?.noValidSamples){
      GeoMinePerfilDinamico.mostrar(corpo,L,f,trabalho);return;
    }
    delete corpo._perfilStatus;delete corpo._perfilTrabalho;
    const titulo=L.name,nome=profArquivoDaCamada(L,f,perfis);
    const exibido=corpo._perfilExibido;
    if(exibido?.f===f&&exibido.grafico===grafico&&exibido.titulo===titulo&&exibido.nome===nome)return;
    corpo._perfilExibido={f,grafico,titulo,nome};
    if(!grafico){
      profFichaAnterior(corpo,L,f,avisar=>mostrar(f,avisar));
      return;
    }
    corpo.innerHTML='<div class="hint" role="status">Preparando miniatura…</div>';
    const status=corpo.firstElementChild;
    profImagem(grafico,titulo,f).then(imagem=>{
      const {url,blob}=imagem;
      if(!status.isConnected||activeLayer()!==L||L.name!==titulo||(f.profileChart||profImagensAnteriores.get(f)?.grafico)!==grafico)return;
      if(GeoMinePerfilDinamico.observar(L,f))return;
      profRegistraImagem(L,f,grafico,titulo,url);
      const img=new Image();img.className='pr-miniatura';img.alt='Gráfico de '+L.name+' · '+(f.props?.PERFIL||grafico.nome);img.src=url;
      const acoes=document.createElement('div');acoes.className='pr-acoes';
      const baixar=profLinkPNG(blob,nome);acoes.append(baixar);
      profAcaoFotos(acoes,imagem,nome);
      corpo.replaceChildren(img,acoes);
      for(const s of grafico.series||[])if(s.gridSource){
        const info=document.createElement('div');info.className='hint';
        info.textContent=s.name+' · '+profTextoDaOrigem(s.gridSource);corpo.append(info);
      }
      if(avisar){
        const pronto=document.createElement('div');pronto.className='hint';pronto.setAttribute('role','status');
        pronto.textContent='Imagem pronta. Toque em Baixar PNG para salvar em Downloads.';
        corpo.append(pronto);baixar.focus({preventScroll:true});
      }
    }).catch(e=>{
      if(!status.isConnected)return;
      delete corpo._perfilExibido;
      status.textContent='Falha ao preparar a miniatura: '+e.message;
    });
  }
}

function bindProfPanel(){
  const sourceMode=document.getElementById('prSourceMode');
  if(sourceMode)sourceMode.onchange=()=>{
    const anterior=S.prof.sourceMode||'raster',proximo=sourceMode.value;
    const chaves=modo=>JSON.stringify([profSelectedRasters(modo).map(r=>r.id),profSelectedLines(modo).map(l=>l.id)]);
    const antes=chaves(anterior);
    // Commit a manually chosen source, or one already used in the chart, before hiding its picker.
    for(const [modo,id,lista,escolha] of [['raster','prRasterSel','sourceRasterIds','rasterPick'],['vector','prVectorSel','sourceLineIds','vectorPick']]){
      const sel=document.getElementById(id),v=sel.value;
      if(proximo===modo||proximo==='mixed'||(anterior!==modo&&anterior!=='mixed')||!v)continue;
      if(S.prof[escolha]===v||S.prof.result?.series.some(s=>s.sourceKey===(modo==='raster'?'R:':'L:')+v)){
        S.prof[lista]=[...new Set([...(S.prof[lista]||[]),v])];
        sel.value='';S.prof[escolha]='';
      }
    }
    profRenderRasterSources();profRenderVectorSources();profUpdateSourceMode(proximo);
    if(antes!==chaves(proximo))profInvalidateResult();
  };
  const importar=document.getElementById('btnPrImportTiff'),arquivo=document.getElementById('prTiffFile');
  importar.onclick=()=>arquivo.click();
  arquivo.onchange=async()=>{
    const f=arquivo.files?.[0];arquivo.value='';if(!f)return;
    const perfil=S.prof,projeto=S.projectId;importar.disabled=true;
    try{
      const r=await handleFiles([f],{elevationOnly:true});
      if(!r?.ok||S.projectId!==projeto||S.prof!==perfil||!r.rasterIds?.length)return;
      perfil.sourceRasterIds=[...new Set([...(perfil.sourceRasterIds||[]),...r.rasterIds.map(String)])];
      perfil.rasterPick='';document.getElementById('prRasterSel').value='';
      refreshProfPanel();profInvalidateResult();
    }finally{importar.disabled=false;}
  };
  const axisSelect=document.getElementById('prAxisVectorSel');if(axisSelect)axisSelect.onchange=()=>{
    profEscolheEixo(axisSelect.value);
  };
  const useAxis=document.getElementById('btnPrUseVectorAxis');if(useAxis)useAxis.onclick=profUseVectorAxis;
  { const add=document.getElementById('btnPrRasterAdd'),sel=document.getElementById('prRasterSel'),box=document.getElementById('prRasterChosen');
    if(sel)sel.onchange=()=>{S.prof.rasterPick=sel.value;profInvalidateResult();};
    if(add)add.onclick=()=>{const id=sel?.value;if(!id){toast('Escolha um MDT para comparar');return;}
      S.prof.sourceRasterIds=[...new Set([...(S.prof.sourceRasterIds||[]).map(String),String(id)])];
    profRenderRasterSources();profRenderVectorSources();sel.value='';S.prof.rasterPick='';profInvalidateResult();};
    if(box)box.onclick=e=>{const button=e.target.closest('.prRasterRemove');if(!button)return;
      S.prof.sourceRasterIds=(S.prof.sourceRasterIds||[]).filter(id=>String(id)!==String(button.dataset.id));
      if(sel.value===button.dataset.id)sel.value='';S.prof.rasterPick=sel.value;profRenderRasterSources();profRenderVectorSources();profUpdateSourceMode(profSourceMode());profInvalidateResult();}; }
  { const add=document.getElementById('btnPrVectorAdd'),sel=document.getElementById('prVectorSel'),box=document.getElementById('prVectorChosen');
    if(sel)sel.onchange=()=>{S.prof.vectorPick=sel.value;profInvalidateResult();};
    if(add)add.onclick=()=>{const id=sel&&sel.value;if(!id){toast('Escolha uma camada vetorial 3D');return;}
      const ids=new Set((S.prof.sourceLineIds||[]).map(String));ids.add(String(id));S.prof.sourceLineIds=[...ids];
      profDefaultVectorAxis(S.layers.find(L=>String(L.id)===String(id)));
      profRenderVectorSources();sel.value='';S.prof.vectorPick='';profInvalidateResult();};
    if(box)box.onclick=e=>{const b=e.target.closest('.prSrcRemove');if(!b)return;
      S.prof.sourceLineIds=(S.prof.sourceLineIds||[]).filter(id=>String(id)!==String(b.dataset.id));
      if(sel.value===b.dataset.id)sel.value='';S.prof.vectorPick=sel.value;profRenderVectorSources();profInvalidateResult();}; }
  document.getElementById('btnPrDraw').onclick=()=>{
    try{ refreshProfPanel(); }catch(e){}   // garante a lista de superfícies preenchida
    resetProfile(true);                 // zera perfil anterior E rearma o traçado
    if(window.matchMedia('(max-width:720px)').matches) document.getElementById('side').classList.remove('open');
    { const R=profRotulos(); toast(`Toque no mapa para os vértices do perfil (${R.a} → ${R.b}). Depois: Gerar perfil`); }
  };
  document.getElementById('btnPrClear').onclick=()=>{ resetProfile(false); toast('Perfil e traçado limpos'); };
  const campoVE=document.getElementById('prVE');
  campoVE.oninput=campoVE.onchange=()=>{
    const ve=profExageroVertical();
    if(ve!=null&&S.prof.result&&String(ve)!==document.getElementById('profChart').dataset.exagero)
      drawProfChart(S.prof.result,ve);
  };
  document.getElementById('btnPrRun').onclick=runProfile;
  for(const id of ['prMethod','prStep'])document.getElementById(id).addEventListener('input',profInvalidateResult);
  document.getElementById('btnPrNext').onclick=()=>{
    document.getElementById('prName').value=profProximaLetra();
    if(S.prof.preview)redrawProfPreview();
    toast('Perfil '+document.getElementById('prName').value);
  };
  document.getElementById('prName').addEventListener('input',()=>{
    if(S.prof.preview)redrawProfPreview();
    const p=S.prof.result;
    if(p){ p.nome=profNome(); drawProfChart(p); }
  });
  document.getElementById('btnPrCSV').onclick=()=>{
    const p=S.prof.result; if(!p)return;
    let csv='dist_m;'+p.series.map(sr=>sr.name.replace(/;/g,',')).join(';')+'\n';
    p.dist.forEach((t,k)=>{ csv+=t.toFixed(1)+';'+p.series.map(sr=>isNaN(sr.z[k])?'':sr.z[k].toFixed(2)).join(';')+'\n'; });
    download(new Blob([csv],{type:'text/csv'}), 'perfil_'+profNome().replace(/[^\w-]+/g,'_')+'.csv');
  };
  document.getElementById('btnPrPNG').onclick=async function(){
    const perfil=S.prof.result;
    if(!perfil||this.disabled)return;
    const ve=profExageroVertical(true);
    if(ve==null)return;
    const salvo=S.prof.savedAxis;
    const nome=salvo?.result===perfil?profArquivoDaCamada(salvo.layer,salvo.feature):profNomePNG(perfil.nome);
    this.disabled=true;
    try{
      const grafico=salvo?.result===perfil&&salvo.feature.profileChart;
      const blob=grafico?.series?.length&&grafico.ve===ve
        ?(await profImagem(grafico,salvo.layer.name,salvo.feature)).blob
        :await profPNG({...perfil},ve);
      if(S.prof.result!==perfil)return;
      const gravado=await download(blob,nome,{reportResult:true});
      if((gravado?.status==='written'||gravado?.status==='drive')&&salvo?.result===perfil&&S.layers.includes(salvo.layer)&&
         salvo.layer.features.includes(salvo.feature)&&canEditLayer(salvo.layer)){
        salvo.feature.profilePngName=gravado.name||nome;
        window.GeoMineSessionAutosave?.markDirty('arquivo do perfil');
      }
    }catch(e){
      toast('Falha ao exportar o perfil: '+e.message);
    }finally{this.disabled=false;}
  };
  { const eb=document.getElementById('g5Emb'), ebx=document.getElementById('g5EmbBox');
    if(eb&&ebx) eb.onchange=()=>{ ebx.style.display=eb.checked?'block':'none'; };
    const em=document.getElementById('g5EmbModo');
    if(em) em.onchange=()=>{
      const v=em.value;
      const val=document.getElementById('g5EmbVal'), sf=document.getElementById('g5EmbSurf');
      if(val) val.style.display=(v==='surf')?'none':'block';
      if(sf){ sf.style.display=(v==='surf')?'block':'none';
        const pr=S.prof&&S.prof.result;
        sf.innerHTML=(pr&&pr.series||[]).map(s=>'<option>'+esc(s.name)+'</option>').join(''); } };
  }
  { const a=document.getElementById('btnPrDXF'); if(a) a.onclick=()=>profDXF(false);
    const b=document.getElementById('btnPrDXFG5'); if(b) b.onclick=()=>profDXF(true); }
  document.getElementById('btnPrSaveLine').onclick=()=>{
    if(!S.prof.line||S.prof.line.length<2){ toast('Sem traçado'); return; }
    const pr=S.prof.result||{nome:profNome(), total:0, series:[]};
    profSalvaLinha(pr, S.prof.line);
    refreshUI(); toast('Linha do perfil salva como camada');
  };
}

function dxfCab(){ return ['0','SECTION','2','ENTITIES']; }
function dxfFim(L){ L.push('0','ENDSEC','0','EOF'); return L.join('\n'); }
function dxfPoli(L, pts, layer, fechada, z){
  if(!pts || pts.length<2) return;
  L.push('0','POLYLINE','8',layer,'66','1','70', fechada?'1':'0');
  pts.forEach(p=>{
    L.push('0','VERTEX','8',layer,
      '10',(+p[0]).toFixed(4), '20',(+p[1]).toFixed(4), '30',(z==null?0:+z).toFixed(4));
  });
  L.push('0','SEQEND','8',layer);
}
function dxfLinha(L,x1,y1,x2,y2,layer){
  L.push('0','LINE','8',layer,'10',(+x1).toFixed(4),'20',(+y1).toFixed(4),'30','0.0',
         '11',(+x2).toFixed(4),'21',(+y2).toFixed(4),'31','0.0');
}
function dxfTexto(L,t,x,y,h,layer,alinha){
  L.push('0','TEXT','8',layer,'10',(+x).toFixed(4),'20',(+y).toFixed(4),'30','0.0',
         '40',(+h).toFixed(3),'1',String(t));
  if(alinha===1||alinha===2){ L.push('72',String(alinha),
    '11',(+x).toFixed(4),'21',(+y).toFixed(4),'31','0.0'); }
}
/* nome de camada aceito por CAD/GEO5: sem espaços nem acentos */
function dxfLayerNome(s,i){
  const base=String(s||'sup').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/[^\w-]+/g,'_').replace(/^_+|_+$/g,'').slice(0,24) || 'sup';
  return String(i+1).padStart(2,'0')+'_'+base;
}
/* quebra a série em trechos contínuos (sem NaN) — o GEO5 não aceita lacunas */
function profTrechos(dist, z){
  const out=[]; let cur=null;
  for(let i=0;i<z.length;i++){
    if(isFinite(z[i])){ if(!cur){ cur=[]; out.push(cur); } cur.push([dist[i], z[i]]); }
    else cur=null;
  }
  return out.filter(t=>t.length>=2);
}

function profDXF(paraGeo5){
  const prof=S.prof && S.prof.result;
  if(!prof || !prof.series || !prof.series.length){ toast('Gere o perfil primeiro'); return; }
  const RT=profRotulos(prof.nome);
  const L=dxfCab();

  // extensão em cota, para eixos e grade
  let zmin=Infinity, zmax=-Infinity;
  prof.series.forEach(s=>s.z.forEach(v=>{ if(isFinite(v)){ if(v<zmin)zmin=v; if(v>zmax)zmax=v; } }));
  if(!isFinite(zmin)){ toast('O perfil não tem cotas válidas'); return; }

  let nTre=0, nLac=0, nFec=0;
  const gv=(id,d)=>{ const e=document.getElementById(id); if(!e) return d;
    const v=parseFloat(String(e.value).replace(',','.')); return isFinite(v)? v : d; };
  const gc=(id,d)=>{ const e=document.getElementById(id); return e? e.checked : d; };

  if(paraGeo5 && gc('g5Fecha',true)){
    /* MODELO FECHADO — é assim que o GEO5 cria a região de solo:
       terreno no topo, verticais nas duas pontas e base horizontal, tudo numa
       polilinha FECHADA. Só as linhas soltas não bastam: sem o contorno o
       programa não tem como delimitar a área.                              */
    const terreno=prof.series[0];
    const t0=profTrechos(prof.dist, terreno.z);
    if(!t0.length){ toast('A superfície de topo não tem cotas'); return; }
    const topo=t0.reduce((a,b)=>b.length>a.length?b:a);   // trecho mais longo
    const baseModo=(document.getElementById('g5BaseModo')||{}).value||'prof';
    const zmn0=Math.min(...topo.map(p=>p[1]));
    const zbase = (baseModo==='cota') ? gv('g5BaseVal', zmn0-20)
                                      : zmn0 - Math.abs(gv('g5BaseVal',20));
    const xA=topo[0][0], xB=topo[topo.length-1][0];
    const contorno=[...topo, [xB,zbase], [xA,zbase]];
    dxfPoli(L, contorno, '01_contorno_modelo', true, 0);   // FECHADA
    nFec++;
    // a interface de topo também sai solta, para o GEO5 usar como terreno
    dxfPoli(L, topo, '02_terreno', false, 0); nTre++;

    // demais superfícies do perfil viram interfaces internas
    for(let i=1;i<prof.series.length;i++){
      const s=prof.series[i];
      const tr=profTrechos(prof.dist, s.z);
      if(tr.length>1) nLac+=tr.length-1;
      tr.forEach(t=>{ dxfPoli(L, t, dxfLayerNome(s.name, i+2), false, 0); nTre++; });
    }
    // embasamento opcional
    if(gc('g5Emb',false)){
      const modo=(document.getElementById('g5EmbModo')||{}).value||'prof';
      let emb=null;
      if(modo==='prof'){ const d=Math.abs(gv('g5EmbVal',10));
        emb=topo.map(p=>[p[0], p[1]-d]); }
      else if(modo==='cota'){ const z=gv('g5EmbVal',0);
        emb=[[xA,z],[xB,z]]; }
      else {
        const nm=(document.getElementById('g5EmbSurf')||{}).value;
        const sr=prof.series.find(s=>s.name===nm);
        if(sr){ const tr=profTrechos(prof.dist, sr.z);
          if(tr.length) emb=tr.reduce((a,b)=>b.length>a.length?b:a); }
      }
      if(emb && emb.length>=2){
        // não deixar o embasamento abaixo da base do modelo
        emb=emb.map(p=>[p[0], Math.max(p[1], zbase+0.01)]);
        dxfPoli(L, emb, '90_embasamento', false, 0); nTre++;
      }
    }
    zmin=Math.min(zmin, zbase);
  } else {
    prof.series.forEach((s,i)=>{
      const layer=dxfLayerNome(s.name,i);
      const trechos=profTrechos(prof.dist, s.z);
      if(trechos.length>1) nLac+=trechos.length-1;
      trechos.forEach(t=>{ dxfPoli(L, t, layer, false, 0); nTre++; });
    });
  }

  if(!paraGeo5){
    // ---- eixos, grade e rótulos (só no desenho) ----
    const X0=0, X1=prof.total;
    const passoZ = (zmax-zmin)>60? 10 : (zmax-zmin)>25? 5 : (zmax-zmin)>10? 2 : 1;
    const z0=Math.floor(zmin/passoZ)*passoZ, z1=Math.ceil(zmax/passoZ)*passoZ;
    const passoX = X1>800? 100 : X1>400? 50 : X1>150? 20 : 10;
    const h=Math.max(0.8, (z1-z0)*0.022);        // altura de texto proporcional
    for(let z=z0; z<=z1+1e-6; z+=passoZ){
      dxfLinha(L, X0, z, X1, z, 'GRADE');
      dxfTexto(L, z.toFixed(0), X0-2, z-h*0.35, h, 'COTAS', 2);
    }
    for(let d=0; d<=X1+1e-6; d+=passoX){
      dxfLinha(L, d, z0, d, z1, 'GRADE');
      dxfTexto(L, d.toFixed(0), d, z0-h*1.6, h, 'PROGRESSIVA', 1);
    }
    dxfLinha(L, X0, z0, X1, z0, 'EIXOS');
    dxfLinha(L, X0, z0, X0, z1, 'EIXOS');
    {
      const VD=Array.isArray(prof.vertDist)?prof.vertDist:[];
      const VL=profRotulosVertices(prof.nome, VD.length||2);
      if(VD.length>2){
        const tot=prof.total||VD[VD.length-1]||1;
        VD.forEach((dv,i)=>dxfTexto(L, VL[i], X0+(X1-X0)*(dv/tot), z1+h*0.6, h*1.6, 'ROTULOS', 1));
      }else{
        dxfTexto(L, RT.a, X0, z1+h*0.6, h*1.6, 'ROTULOS', 1);
        dxfTexto(L, RT.b, X1, z1+h*0.6, h*1.6, 'ROTULOS', 1);
      }
      dxfTexto(L, profTituloGrafico(prof), (X0+X1)/2, z1+h*2.8, h*1.4, 'ROTULOS', 1);
    }
    prof.series.forEach((s,i)=>
      dxfTexto(L, s.name, X1+3, z1-i*h*1.5, h, 'LEGENDA', 0));
    dxfTexto(L, `extensao ${prof.total.toFixed(1)} m · passo ${(prof.dist[1]-prof.dist[0]).toFixed(1)} m`,
      X0, z0-h*3.4, h*0.85, 'LEGENDA', 0);
  }

  const _V=profRotulosVertices(prof.nome,(prof.vertDist||[]).length||2);
  const nome=`perfil_${_V[0]}-${_V[_V.length-1]}${paraGeo5?'_GEO5':''}.dxf`;
  download(new Blob([dxfFim(L)],{type:'application/dxf'}), nome);

  const aviso = nLac? ` · ${nLac} lacuna(s): a superfície ficou dividida em trechos` : '';
  toast(`⤓ ${nome} · ${nFec? 'contorno fechado + ':''}${nTre} polilinha(s)${aviso}`);
  if(paraGeo5 && nLac)
    setTimeout(()=>toast('⚠ O GEO5 espera interfaces contínuas — verifique as lacunas no CAD antes de importar'), 2600);
}

/* ---- grade do MDE <-> base64 (Float32) — para salvar o raster no projeto ---- */
/* Teto do que é GRAVADO no .ccmgis. Desde que o teto de desenho passou a
   acompanhar a memória do desktop, um raster nativo de 44 M células virava
   ~235 MB de base64 — o JSON estourava o limite de string do navegador e o
   salvamento falhava. A grade gravada volta a ser a de tela; a procedência
   (resampled/srcDims/src) fica registrada e os produtos releem o original. */
const SAVE_MAX_CELLS=12e6;
/* Estima o peso do projeto salvo para uma dada resolução-alvo (m/célula).
   Só os rasters dominam o tamanho; base64 ≈ 4 bytes/célula × 4/3. */
function estimaPesoMB(alvoCell){
  let cels=0;
  (S.rasters||[]).forEach(r=>{ const d=r.d; if(!d) return;
    let nc=d.nc, nr=d.nr;
    if(!['cava2-clipped','cava2-clipped-terrain','cava2-terrain-reference','geostatistics'].includes(r.src?.kind)&&alvoCell && d.cs && alvoCell>d.cs*1.01){ const f=Math.max(1,Math.round(alvoCell/d.cs));
      nc=Math.floor(nc/f); nr=Math.floor(nr/f); }
    cels+=nc*nr; });
  return cels*4*4/3/1048576;   // MB aproximados só dos rasters
}
/* Diálogo: escolher a resolução com que os MDT vão para o arquivo salvo. */
function escolheResolucaoSalvar(noCel){
  return new Promise(resolve=>{
    // menor célula entre os rasters (a resolução nativa mais fina)
    const cells=(S.rasters||[]).map(r=>r.d&&r.d.cs).filter(v=>v>0);
    const csMin=cells.length?Math.min(...cells):1;
    const pesoNativo=estimaPesoMB(null);
    // opções de resolução: nativa, e múltiplos que aliviam o arquivo
    const alvos=[
      {cell:null, rot:'Nativa (máxima qualidade)'},
      {cell:Math.max(csMin,0.5), rot:'0,5 m'},
      {cell:Math.max(csMin,1),   rot:'1 m'},
      {cell:Math.max(csMin,2),   rot:'2 m'},
      {cell:Math.max(csMin,5),   rot:'5 m'},
    ];
    // remove alvos redundantes (célula ≤ nativa) e duplicados
    const vistos=new Set(); const opts=[];
    for(const a of alvos){
      const key=a.cell==null?'nat':a.cell.toFixed(2);
      if(vistos.has(key)) continue;
      if(a.cell!=null && a.cell<=csMin*1.01 && key!=='nat') continue;
      vistos.add(key); opts.push(a);
    }
    const bg=document.createElement('div'); bg.className='modal-bg on';
    const linhas=opts.map((a,i)=>{
      const mb=estimaPesoMB(a.cell);
      const risco = mb>380? 'style="color:#e5534b"' : (mb>200?'style="color:var(--amber)"':'');
      const rec = noCel
        ? (a.cell && mb<=60 ? ' · recomendado p/ celular' : '')
        : ((!a.cell && mb<=380) ? ' · recomendado' : '');
      return `<label class="loel" style="display:flex;align-items:center;gap:10px;padding:9px 11px;
        border:1px solid var(--line);border-radius:8px;margin:5px 0;cursor:pointer">
        <input type="radio" name="resSalvar" value="${i}" style="accent-color:var(--amber)">
        <div style="flex:1"><b>${a.rot}</b>${rec}</div>
        <div ${risco} style="font-family:var(--mono);font-size:12px">~${mb.toFixed(0)} MB</div></label>`;
    }).join('');
    // rádio inicial: no celular, a menor resolução que caiba num arquivo leve
    let idxIni=0;
    if(noCel){ for(let i=0;i<opts.length;i++){ if(estimaPesoMB(opts[i].cell)<=60){ idxIni=i; break; } }
      if(idxIni===0 && opts.length>1) idxIni=Math.min(2,opts.length-1); }
    bg.innerHTML=`<div class="modal" style="width:min(460px,100%)">
      <div class="modal-h"><b>Resolução das superfícies ao salvar</b><div style="flex:1"></div>
        <span class="gset" id="resX" style="font-size:16px;cursor:pointer">✕</span></div>
      <div class="modal-b">
        <div class="hint" style="margin-bottom:8px">${noCel
          ? 'No <b>celular/tablet</b>, projetos grandes podem exigir muita memória durante o salvamento. '+
            'Reduza a resolução das superfícies para um arquivo leve — os rasters na tela <b>não</b> mudam, '+
            'e o perfil/volume relê o TIFF original quando precisar de precisão.'
          : 'O peso do projeto vem dos MDT. O navegador grava com segurança até <b>~380 MB</b>. '+
            'Escolha a resolução com que as superfícies vão para o arquivo — os rasters na tela <b>não</b> mudam.'}</div>
        ${linhas}
        <div style="display:flex;gap:8px;margin-top:12px">
          <button class="tbtn" id="resCancel" style="flex:1;justify-content:center">Cancelar</button>
          <button class="tbtn" id="resOk" style="flex:1;justify-content:center;background:var(--amber);color:#1a1206;font-weight:600">Salvar</button>
        </div>
      </div></div>`;
    document.body.appendChild(bg);
    { const rs=bg.querySelectorAll('input[name="resSalvar"]'); if(rs[idxIni]) rs[idxIni].checked=true; }
    const fim=(val)=>{ bg.remove(); resolve(val); };
    bg.querySelector('#resX').onclick=()=>fim(false);
    bg.querySelector('#resCancel').onclick=()=>fim(false);
    bg.addEventListener('click',e=>{ if(e.target===bg) fim(false); });
    bg.querySelector('#resOk').onclick=()=>{
      const i=+bg.querySelector('input[name="resSalvar"]:checked').value;
      fim(opts[i].cell);   // null = nativa
    };
  });
}
function f32ToB64(a){
  const u=new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  if(typeof u.toBase64==='function')return u.toBase64();
  let bin=''; for(let i=0;i<u.length;i+=8192) bin+=String.fromCharCode.apply(null,u.subarray(i,i+8192));
  return btoa(bin);
}
/* devolve a grade a gravar: reduz por média de bloco acima do teto */
function gradeParaSalvar(d){
  if(!d) return d;
  // resolução-alvo escolhida no diálogo de salvamento (metros por célula):
  // reduz cada MDT para ~esse tamanho de célula, aliviando o arquivo salvo.
  if(S._saveTargetCell && d.cs && S._saveTargetCell > d.cs*1.01){
    try{
      const f=Math.max(1, Math.round(S._saveTargetCell/d.cs));
      if(f>1){
        const gg=reduceGridFactor(d, f);          // média de blocos f×f
        gg.resampled=(d.resampled||1)*f;          // marca que NÃO é mais o bruto…
        gg.srcDims=d.srcDims||[d.nc,d.nr];         // …e guarda as dimensões nativas
        gg.native=false;                           // some com a marca de nativo:
        // assim, ao reabrir e gerar um perfil, precisaFonte() detecta resampled>1
        // e o app OFERECE buscar o GeoTIFF original (dado bruto) em vez de suavizar.
        if(typeof cmdLog==='function')
          cmdLog(`“salvar” reduziu ${d.nc}×${d.nr} (${d.cs.toFixed(2)} m) → ${gg.nc}×${gg.nr} (${gg.cs.toFixed(2)} m) · perfil pedirá o TIFF original`,'info');
        return gg;
      }
    }catch(e){}
  }
  if(d.nc*d.nr<=SAVE_MAX_CELLS) return d;
  try{
    const g=reduceGrid(d, SAVE_MAX_CELLS, 16000);
    if(g!==d){
      g.resampled=(d.resampled||1)*Math.round(d.nc/g.nc);
      g.srcDims=d.srcDims||[d.nc,d.nr];
      g.native=false;
      if(typeof cmdLog==='function')
        cmdLog(`grade gravada reduzida: ${d.nc}×${d.nr} → ${g.nc}×${g.nr} (limite do arquivo)`,'avisa');
    }
    return g;
  }catch(e){ return d; }
}
/* redução por FATOR inteiro exato (média de blocos f×f) — para a resolução-alvo */
function reduceGridFactor(g, f){
  f=Math.max(1,Math.round(f)); if(f<=1) return g;
  const nc=Math.max(2,Math.floor(g.nc/f)), nr=Math.max(2,Math.floor(g.nr/f));
  const z=new Float32Array(nc*nr);
  for(let r=0;r<nr;r++) for(let c=0;c<nc;c++){
    let sv=0,n=0;
    for(let sr=r*f; sr<Math.min(g.nr,(r+1)*f); sr++)
      for(let sc=c*f; sc<Math.min(g.nc,(c+1)*f); sc++){
        const v=g.z[sr*g.nc+sc]; if(!isNaN(v)){ sv+=v; n++; } }
    z[r*nc+c]= n? sv/n : NaN;
  }
  return {nc,nr,cs:g.cs*f, csy:(g.csy?g.csy*f:undefined), xll:g.xll,yll:g.yll,z};
}
function b64ToF32(b64){
  if(typeof Uint8Array.fromBase64==='function'){
    const u=Uint8Array.fromBase64(b64);if(u.byteLength%4)throw new RangeError('Grade Float32 incompleta.');return new Float32Array(u.buffer,u.byteOffset,u.byteLength/4);
  }
  const bin=atob(b64); const u=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i);
  return new Float32Array(u.buffer);
}

function b64ToU32(b64){
  if(typeof Uint8Array.fromBase64==='function'){
    const u=Uint8Array.fromBase64(b64);if(u.byteLength%4)throw new RangeError('Índices Uint32 incompletos.');return new Uint32Array(u.buffer,u.byteOffset,u.byteLength/4);
  }
  const bin=atob(b64), u=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  return new Uint32Array(u.buffer);
}
/* Triângulos que SOBREVIVEM ao filtro de aresta/recorte — é isso que se salva,
   assim o projeto reabre sem precisar reaplicar maxEdge/clip. */
function tinTriFiltrados(T){
  const I=T._idx||tinIndexBuild(T);
  const usados=new Set();
  (I.cells||[]).forEach(l=>{ if(l)l.forEach(t=>usados.add(t)); });
  const out=new Uint32Array(usados.size*3); let k=0;
  usados.forEach(t=>{ out[k++]=T.tri[3*t]; out[k++]=T.tri[3*t+1]; out[k++]=T.tri[3*t+2]; });
  return out;
}
