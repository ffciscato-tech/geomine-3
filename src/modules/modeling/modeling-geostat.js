(function(root){
'use strict';
const views=()=>root.GeoMineGeology.blockViews;
const fmt=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:6});
const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number=v=>Number.isFinite(v)?fmt.format(v):'Sem dado';
const visible=o=>o&&treeNodeShown({o});
// index: posição do bloco no modelo, que pode guardar só parte da grade.
function regular(layer,index){
  if(!views().isLayer(layer)||!visible(layer)||(layer.sym?.opacity??1)<=0||!Number.isInteger(index)||index<0)return null;
  const m=views().modelOf(layer);
  if(!m||!views().data(m).on[index])return null;
  const B=root.GeoMineBlockModel,cell=B.cellAt(m,index),i=cell%m.nx,j=Math.floor(cell/m.nx)%m.ny,k=Math.floor(cell/(m.nx*m.ny));
  const attrs=B.storedFields(m).map(a=>{
    const raw=B.reader(m,a.value)(index),v=root.GeoMineModeling.graphics.noData(m,a.value).has(raw)?NaN:raw;
    const option=m.palette[a.value]?.items?.find(c=>c.value===v);
    return {label:a.label,value:option?.label&&option.label!==String(v)?number(v)+' · '+option.label:v,unit:a.unit};
  });
  return {id:cell+1,key:nodeKey('L',layer.id),name:layer.name,ijk:[i+1,j+1,k+1],
    center:[m.ox+(i+.5)*m.dx,m.oy+(j+.5)*m.dy,m.oz+(k+.5)*m.dz],
    size:[m.dx,m.dy,m.dz],crs:m.crs||S.workCRS,attrs};
}
function looseSource(s){
  if(!s||s.mesh?.positions?.length||!visible(s)||(s.opa??1)<=0)return null;
  if(s._blocos?.length)return s._blocos;
  if(!s._salvo?.some(p=>p.t==='blocos'))return null;
  return root.GeoMineSolidAttributes.shape(s)?.boxes||null;
}
function valid(b){
  return b&&Number.isFinite(b.x)&&Number.isFinite(b.y)&&Number.isFinite(b.z)&&
    [b.dx,b.dy,b.dz].every(v=>Number.isFinite(v)&&v>0);
}
function loose(s,index,geometry){
  if(!visible(s)||(s.opa??1)<=0||!Number.isInteger(index)||index<0)return null;
  const b=geometry||looseSource(s)?.[index];if(!valid(b))return null;
  const source=s._blocos?.[index],same=source&&['x','y','z','dx','dy','dz'].every(k=>Math.abs(source[k]-b[k])<1e-5);
  return {id:index+1,key:nodeKey('S',s.id),name:s.nome||s.name,crs:S.workCRS,
    center:[b.x,b.y,b.z],size:[b.dx,b.dy,b.dz],
    attrs:Object.entries(b.attrs||(same&&source.attrs)||{}).map(([label,value])=>({label,value}))};
}
function atXY(x,y,crs,{cava=false}={}){
  if(![x,y].every(Number.isFinite))return [];
  const hits=[];
  for(const l of S.layers||[]){
    if(!views().isLayer(l)||!visible(l)||(l.sym?.opacity??1)<=0)continue;
    const m=views().modelOf(l);if(!m)continue;
    const target=m.crs||S.workCRS;
    const [mx,my]=crs===target?[x,y]:reproj(crs,target,x,y);
    const i=Math.floor((mx-m.ox)/m.dx),j=Math.floor((my-m.oy)/m.dy);
    if(i>=0&&j>=0&&i<m.nx&&j<m.ny){
      const hit=regular(l,views().planIndex(m,i,j));if(hit)hits.push(hit);
    }
  }
  // O contexto da Cava desenha as camadas regulares. Os sólidos de Cubagem têm uma camada Leaflet própria.
  if(!cava){
    const [mx,my]=crs===S.workCRS?[x,y]:reproj(crs,S.workCRS,x,y);
    for(const s of S.solidos||[]){
      if(!s._camada2D||!map.hasLayer(s._camada2D))continue;
      const list=looseSource(s);if(!list)continue;
      let index=-1,roof=-Infinity;
      for(let i=0;i<list.length;i++){
        const b=list[i];if(!b||Math.abs(mx-b.x)>b.dx/2||Math.abs(my-b.y)>b.dy/2||!valid(b))continue;
        const top=b.z+b.dz/2;if(top>roof){roof=top;index=i;}
      }
      const hit=loose(s,index);if(hit)hits.push(hit);
    }
  }
  const rank=hit=>{const i=(S.stack||[]).indexOf(hit.key);return i<0?Infinity:i;};
  return hits.sort((a,b)=>rank(a)-rank(b));
}
function html(hit){
  if(!hit)return '';
  const tr=(k,v)=>'<tr><th scope="row">'+safe(k)+'</th><td>'+safe(v)+'</td></tr>';
  const {center:c,size:d}=hit;
  let rows=hit.ijk?tr('Índices I, J, K',hit.ijk.join(', ')):'';
  rows+=tr('Centro E / N (m)',c.slice(0,2).map(number).join(' / '))+tr('Cota do centro (m)',number(c[2]))+
    tr('Base / topo (m)',number(c[2]-d[2]/2)+' / '+number(c[2]+d[2]/2))+tr('Dimensões X × Y × Z (m)',d.map(number).join(' × '));
  if(hit.crs)rows+=tr('CRS',hit.crs);
  for(const a of hit.attrs){
    const v=typeof a.value==='number'?number(a.value):a.value==null||a.value===''?'Sem dado':String(a.value);
    rows+=tr(a.label+(a.unit?' ('+a.unit+')':''),v);
  }
  return '<section class="gm-block-info"><strong>'+safe(hit.name)+'</strong><div>Bloco '+safe(hit.id)+'</div><table>'+rows+'</table></section>';
}
function open(host,hits){
  if(!Array.isArray(hits))hits=hits?[hits]:[];
  const old=host?.querySelector('.gm-block-info-card');if(old)old.remove();
  if(!host||!hits.length)return;
  const card=document.createElement('aside');card.className='gm-block-info-card';
  card.setAttribute('aria-label','Informações do bloco');
  const close=document.createElement('button');close.type='button';close.textContent='×';close.title=close.ariaLabel='Fechar informações';
  close.onclick=()=>card.remove();card.append(close);
  card.insertAdjacentHTML('beforeend',hits.map(html).join(''));host.append(card);
}
root.GeoMineBlockInfo=Object.freeze({regular,loose,atXY,html,open});
})(window);

/* GeoMine — estatística, variografia, estimativa e relatório dos compósitos.
   Adaptado do aplicativo MODELAGEM 3D da CCM (módulo GEOSTAT2 v2.11, 07/09/2026): o cálculo é o
   mesmo e continua conferido com numpy (modeling-geostat.test.cjs). O que mudou é a ligação: as
   amostras, o modelo de blocos, os arquivos e o painel vêm do GeoMine pelo objeto `host`
   (modeling-workspace.js), e a estimativa ganhou ID² e vizinho mais próximo com a mesma busca. */
(function(root){
'use strict';
root.GeoMineModelGeostat=function(host){
  var compLayers = [], bmodel = null, saveName = '';
  function $(id) { return document.getElementById(id); }
  function compLayerById(id) { for (var i = 0; i < compLayers.length; i++) if (String(compLayers[i].id) === String(id)) return compLayers[i]; return null; }
  function compNum(v) { if (typeof v === 'number') return v; var t = String(v == null ? '' : v).trim(); if (!t) return NaN; return +t.replace(',', '.'); }
  function compRowPasses() { return true; }
  function compIsNumericCol(rows, c) { var n = 0; for (var i = 0; i < rows.length; i++) { var v = rows[i][c]; if (v == null || v === '') continue; if (!isFinite(compNum(v))) return false; n++; } return n > 0; }
  function setFileNote(msg, kind) { host.note(msg, kind); }
  function beginSave(name, mime, ext, go) { saveName = name; go(); }
  function finishSave(blob, msg) { host.download(blob, saveName); host.note(msg, 'ok'); }
  function projectSlug() { return host.slug(); }
  function surpacSlug(t) { return String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'var'; }
  function escHtml(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(v, d) { return v == null || !isFinite(v) ? '—' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  var BM = root.GeoMineBlockModel;
  function bmGetAttr(name) { return bmodel.attrs.filter(function (a) { return a.name === name; })[0] || null; }
  /* fn(x, y, z, posição, dx, dy, dz) para cada bloco ativo; a posição é o índice nos atributos do modelo. */
  function bmEachCell(m, fn) { for (var p = 0, n = BM.size(m), nxy = m.nx * m.ny; p < n; p++) { if (m.mask && !m.mask[p]) continue; var lin = BM.cellAt(m, p), k = Math.floor(lin / nxy), r = lin - k * nxy, j = Math.floor(r / m.nx), i = r - j * m.nx; fn(m.ox + (i + 0.5) * m.dx, m.oy + (j + 0.5) * m.dy, m.oz + (k + 0.5) * m.dz, p, m.dx, m.dy, m.dz); } }

  /* ------------------------------------------------------------ núcleo ---- */
  function gsQuantile(sorted, p) {
    var n = sorted.length; if (!n) return NaN; var pos = (n - 1) * p, lo = Math.floor(pos), hi = Math.ceil(pos);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  }
  function gsStats(v) {
    var a = Array.prototype.slice.call(v).filter(function (t) { return isFinite(t); }).sort(function (p, q) { return p - q; });
    var n = a.length; if (!n) return null;
    var sum = 0, i; for (i = 0; i < n; i++) sum += a[i];
    var mean = sum / n, m2 = 0, m3 = 0, m4 = 0, d;
    for (i = 0; i < n; i++) { d = a[i] - mean; m2 += d * d; m3 += d * d * d; m4 += d * d * d * d; }
    var varp = m2 / n, sd = n > 1 ? Math.sqrt(m2 / (n - 1)) : 0, sdp = Math.sqrt(varp);
    return { n: n, min: a[0], max: a[n - 1], mean: mean, median: gsQuantile(a, .5), sd: sd, var: sd * sd, cv: mean ? sd / mean : NaN,
      q1: gsQuantile(a, .25), q3: gsQuantile(a, .75), p10: gsQuantile(a, .10), p90: gsQuantile(a, .90),
      skew: sdp ? (m3 / n) / Math.pow(sdp, 3) : 0, kurt: sdp ? (m4 / n) / Math.pow(sdp, 4) - 3 : 0, sum: sum, sorted: a };
  }
  function gsHistogram(v, bins, lo, hi, logx) {
    var f = function (t) { return logx ? Math.log10(t) : t; }, L = f(lo), H = f(hi), w = (H - L) / bins, counts = new Array(bins).fill(0), edges = [], i;
    for (i = 0; i <= bins; i++) edges.push(logx ? Math.pow(10, L + i * w) : L + i * w);
    for (i = 0; i < v.length; i++) { var t = v[i]; if (!isFinite(t) || t < lo || t > hi || (logx && t <= 0)) continue; var k = Math.floor((f(t) - L) / w); if (k === bins) k = bins - 1; if (k >= 0 && k < bins) counts[k]++; }
    var cum = [], c = 0; for (i = 0; i < bins; i++) { c += counts[i]; cum.push(c); }
    return { edges: edges, counts: counts, cum: cum, total: c };
  }
  function gsScatterFit(x, y) {
    var n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, i;
    for (i = 0; i < x.length; i++) { if (!isFinite(x[i]) || !isFinite(y[i])) continue; n++; sx += x[i]; sy += y[i]; sxx += x[i] * x[i]; syy += y[i] * y[i]; sxy += x[i] * y[i]; }
    if (n < 2) return { n: n, r: NaN, slope: NaN, intercept: NaN };
    var mx = sx / n, my = sy / n, cxy = sxy / n - mx * my, vx = sxx / n - mx * mx, vy = syy / n - my * my;
    var slope = cxy / vx, r = cxy / Math.sqrt(vx * vy);
    return { n: n, r: r, r2: r * r, slope: slope, intercept: my - slope * mx, mx: mx, my: my };
  }
  function gsDirVec(az, dip) { var a = az * Math.PI / 180, d = dip * Math.PI / 180; return [Math.sin(a) * Math.cos(d), Math.cos(a) * Math.cos(d), -Math.sin(d)]; }
  /* rotação GSLIB (setrot): ang1 azimute do eixo maior, ang2 mergulho, ang3 rake; anis1 = a2/a1, anis2 = a3/a1 */
  function gsRotMat(ang1, ang2, ang3, anis1, anis2) {
    var a = (ang1 >= 0 && ang1 <= 360 ? (90 - ang1) : -ang1) * Math.PI / 180, b = -ang2 * Math.PI / 180, t = ang3 * Math.PI / 180;
    var sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), st = Math.sin(t), ct = Math.cos(t), f1 = 1 / Math.max(anis1, 1e-20), f2 = 1 / Math.max(anis2, 1e-20);
    return [[cb * ca, cb * sa, -sb], [f1 * (-ct * sa + st * sb * ca), f1 * (ct * ca + st * sb * sa), f1 * (st * cb)], [f2 * (st * sa + ct * sb * ca), f2 * (-st * ca + ct * sb * sa), f2 * (ct * cb)]];
  }
  function gsAxes(ang1, ang2, ang3) { var R = gsRotMat(ang1, ang2, ang3, 1, 1); return { major: R[0], semi: R[1], minor: R[2] }; }
  function gsStruct(type, hr) {
    if (type === 'exp') return 1 - Math.exp(-3 * hr);
    if (type === 'gau') return 1 - Math.exp(-3 * hr * hr);
    return hr < 1 ? 1.5 * hr - 0.5 * hr * hr * hr : 1;                 /* esférico */
  }
  /* γ do modelo para o vetor (dx,dy,dz) em coordenadas do dado */
  function gsModelGamma(model, dx, dy, dz) {
    if (!dx && !dy && !dz) return 0;
    var g = model.c0 || 0;
    (model.st || []).forEach(function (s) {
      if (!(s.c > 0)) return;
      var R = gsRotMat(model.ang1 || 0, model.ang2 || 0, model.ang3 || 0, s.a2 / s.a1, s.a3 / s.a1);
      var p0 = R[0][0] * dx + R[0][1] * dy + R[0][2] * dz, p1 = R[1][0] * dx + R[1][1] * dy + R[1][2] * dz, p2 = R[2][0] * dx + R[2][1] * dy + R[2][2] * dz;
      g += s.c * gsStruct(s.type, Math.sqrt(p0 * p0 + p1 * p1 + p2 * p2) / s.a1);
    });
    return g;
  }
  /* γ do modelo ao longo de um eixo principal ('major'|'semi'|'minor'|'omni') à distância h */
  function gsModelAlong(model, axis, h) {
    if (h <= 0) return 0;
    var g = model.c0 || 0;
    (model.st || []).forEach(function (s) { if (!(s.c > 0)) return; var a = axis === 'semi' ? s.a2 : axis === 'minor' ? s.a3 : axis === 'omni' ? Math.pow(s.a1 * s.a2 * s.a3, 1 / 3) : s.a1; g += s.c * gsStruct(s.type, h / a); });
    return g;
  }
  /* variogramas experimentais: várias direções numa passada só. dirs = [{az, dip, atol, band}] (atol 90 = omni) */
  function gsCloudNew(o) { return o ? { nh: o.nh, ng: o.ng, hmax: o.hmax, gmax: o.gmax, c: new Uint32Array(o.nh * o.ng) } : null; }
  function gsCloudAdd(C, h, g) { if (!C || h >= C.hmax || g >= C.gmax) return; C.c[Math.floor(h / C.hmax * C.nh) * C.ng + Math.floor(g / C.gmax * C.ng)]++; }
  function gsVariograms(P, lag, nlags, ltol, dirs, opts) {
    opts = opts || {}; var n = P.n, x = P.x, y = P.y, z = P.z, v = P.v, nd = dirs.length, i, j, d, CL = dirs.map(function () { return gsCloudNew(opts.cloud); }), cloudH = opts.cloud ? opts.cloud.hmax : 0;
    var acc = dirs.map(function (D) { return { g: new Float64Array(nlags), h: new Float64Array(nlags), c: new Uint32Array(nlags), vec: gsDirVec(D.az, D.dip), cosTol: Math.cos(Math.min(D.atol, 90) * Math.PI / 180) - 1e-12, band: isFinite(D.band) && D.band > 0 ? D.band : Infinity, omni: D.atol >= 90 }; });
    var hmax = Math.max(nlags * lag + ltol * lag, cloudH), tol = ltol * lag + 1e-9;
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
      var dx = x[j] - x[i], dy = y[j] - y[i], dz = z[j] - z[i], h2 = dx * dx + dy * dy + dz * dz;
      if (h2 === 0) continue;
      var h = Math.sqrt(h2); if (h > hmax) continue;
      var k = Math.round(h / lag), inLag = !(k < 1 || k > nlags || Math.abs(h - k * lag) > tol); if (!inLag && !cloudH) continue;
      var dv2 = (v[i] - v[j]) * (v[i] - v[j]);
      for (d = 0; d < nd; d++) {
        var A = acc[d];
        if (!A.omni) {
          var cs = Math.abs(dx * A.vec[0] + dy * A.vec[1] + dz * A.vec[2]) / h; if (cs < A.cosTol) continue;
          if (A.band < Infinity) { var perp = Math.sqrt(Math.max(h2 - h2 * cs * cs, 0)); if (perp > A.band) continue; }
        }
        if (CL[d]) gsCloudAdd(CL[d], h, dv2 / 2);
        if (inLag) { A.g[k - 1] += dv2; A.h[k - 1] += h; A.c[k - 1]++; }
      }
    }
    return acc.map(function (A, d) {
      var out = { az: dirs[d].az, dip: dirs[d].dip, atol: dirs[d].atol, h: [], g: [], n: [], cloud: CL[d] };
      for (var k = 0; k < nlags; k++) { var c = A.c[k]; out.n.push(c); out.h.push(c ? A.h[k] / c : null); out.g.push(c ? A.g[k] / (2 * c) : null); }
      return out;
    });
  }
  /* variograma downhole: só pares do mesmo furo (P.hole) */
  function gsVariogramDownhole(P, lag, nlags, ltol, opts) {
    opts = opts || {}; var by = {}, i, C = gsCloudNew(opts.cloud), cloudH = opts.cloud ? opts.cloud.hmax : 0, G = new Float64Array(nlags), Hs = new Float64Array(nlags), N = new Uint32Array(nlags), tol = ltol * lag + 1e-9, hmax = Math.max(nlags * lag + ltol * lag, cloudH);
    for (i = 0; i < P.n; i++) { var hid = P.hole ? P.hole[i] : ''; (by[hid] = by[hid] || []).push(i); }
    Object.keys(by).forEach(function (hid) { var idx = by[hid]; for (var a = 0; a < idx.length; a++) for (var b = a + 1; b < idx.length; b++) { var i1 = idx[a], j1 = idx[b], dx = P.x[j1] - P.x[i1], dy = P.y[j1] - P.y[i1], dz = P.z[j1] - P.z[i1], h = Math.sqrt(dx * dx + dy * dy + dz * dz); if (h === 0 || h > hmax) continue; var dv2 = (P.v[i1] - P.v[j1]) * (P.v[i1] - P.v[j1]); if (C) gsCloudAdd(C, h, dv2 / 2); var k = Math.round(h / lag); if (k < 1 || k > nlags || Math.abs(h - k * lag) > tol) continue; G[k - 1] += dv2; Hs[k - 1] += h; N[k - 1]++; } });
    var out = { az: null, dip: null, atol: null, downhole: true, h: [], g: [], n: [], cloud: C };
    for (var k = 0; k < nlags; k++) { var c = N[k]; out.n.push(c); out.h.push(c ? Hs[k] / c : null); out.g.push(c ? G[k] / (2 * c) : null); }
    return out;
  }
  /* passo mediano entre amostras consecutivas do mesmo furo (lag natural do downhole) */
  function gsMedianStep(P) { if (!P.hole) return 0; var by = {}, i, d = []; for (i = 0; i < P.n; i++) (by[P.hole[i]] = by[P.hole[i]] || []).push(i); Object.keys(by).forEach(function (h) { var idx = by[h]; for (var a = 1; a < idx.length; a++) { var p = idx[a - 1], q = idx[a]; d.push(Math.sqrt(Math.pow(P.x[q] - P.x[p], 2) + Math.pow(P.y[q] - P.y[p], 2) + Math.pow(P.z[q] - P.z[p], 2))); } }); if (!d.length) return 0; d.sort(function (a, b) { return a - b; }); return d[Math.floor(d.length / 2)]; }
  function gsHeat(t) { var hh = (240 - 240 * t) / 60, li = 0.42 + 0.18 * t, sa = 0.8, cc = (1 - Math.abs(2 * li - 1)) * sa, xq = cc * (1 - Math.abs(hh % 2 - 1)), mm = li - cc / 2, r1 = 0, g1 = 0, b1 = 0; if (hh < 1) { r1 = cc; g1 = xq; } else if (hh < 2) { r1 = xq; g1 = cc; } else if (hh < 3) { g1 = cc; b1 = xq; } else if (hh < 4) { g1 = xq; b1 = cc; } else { r1 = xq; b1 = cc; } return [Math.round((r1 + mm) * 255), Math.round((g1 + mm) * 255), Math.round((b1 + mm) * 255)]; }
  /* mapa variográfico no plano horizontal: naz setores de azimute (0–180, simétrico) × nlags */
  function gsVarioMap(P, lag, nlags, naz, ztol) {
    var n = P.n, x = P.x, y = P.y, z = P.z, v = P.v, G = new Float64Array(naz * nlags), C = new Uint32Array(naz * nlags), i, j, hmax = (nlags + 0.5) * lag, w = 180 / naz;
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
      var dz = z[j] - z[i]; if (Math.abs(dz) > ztol) continue;
      var dx = x[j] - x[i], dy = y[j] - y[i], hh = Math.sqrt(dx * dx + dy * dy); if (hh === 0 || hh > hmax) continue;
      var k = Math.round(hh / lag); if (k < 1 || k > nlags) continue;
      var azp = (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 180, ia = Math.floor(azp / w) % naz, idx = ia * nlags + (k - 1), dv = v[i] - v[j];
      G[idx] += dv * dv; C[idx]++;
    }
    var g = new Array(naz * nlags); for (i = 0; i < g.length; i++) g[i] = C[i] ? G[i] / (2 * C[i]) : null;
    return { naz: naz, nlags: nlags, lag: lag, g: g, n: Array.prototype.slice.call(C) };
  }
  /* mapa variográfico num plano qualquer: u = eixo "para cima", r = eixo "para a direita" (unitários);
     entram os pares cuja distância ao plano (|h·(u×r)|) ≤ tol; ângulo medido de u para r, dobrado em 0–180 */
  function gsVarioMapPlane(P, lag, nlags, naz, tol, u, r) {
    var w = [u[1] * r[2] - u[2] * r[1], u[2] * r[0] - u[0] * r[2], u[0] * r[1] - u[1] * r[0]];
    var n = P.n, x = P.x, y = P.y, z = P.z, v = P.v, G = new Float64Array(naz * nlags), C = new Uint32Array(naz * nlags), i, j, hmax = (nlags + 0.5) * lag, sw = 180 / naz;
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
      var dx = x[j] - x[i], dy = y[j] - y[i], dz = z[j] - z[i];
      if (Math.abs(dx * w[0] + dy * w[1] + dz * w[2]) > tol) continue;
      var hu = dx * u[0] + dy * u[1] + dz * u[2], hr = dx * r[0] + dy * r[1] + dz * r[2], hh = Math.sqrt(hu * hu + hr * hr); if (hh === 0 || hh > hmax) continue;
      var k = Math.round(hh / lag); if (k < 1 || k > nlags) continue;
      var ang = (Math.atan2(hr, hu) * 180 / Math.PI + 360) % 180, ia = Math.floor(ang / sw) % naz, idx = ia * nlags + (k - 1), dv = v[i] - v[j];
      G[idx] += dv * dv; C[idx]++;
    }
    var g = new Array(naz * nlags); for (i = 0; i < g.length; i++) g[i] = C[i] ? G[i] / (2 * C[i]) : null;
    return { naz: naz, nlags: nlags, lag: lag, g: g, n: Array.prototype.slice.call(C) };
  }
  /* azimute em 0–180° e mergulho assinado (positivo = para baixo nesse azimute) */
  function gsAzDip(vec) { var dip = -Math.asin(Math.max(-1, Math.min(1, vec[2]))) * 180 / Math.PI, az = (Math.atan2(vec[0], vec[1]) * 180 / Math.PI + 360) % 360; if (az >= 180) { az -= 180; dip = -dip; } az = Math.round(az * 10) / 10; if (az >= 180) az = 0; return { az: az, dip: Math.round(dip * 10) / 10 }; }
  /* gsDirVec e gsAzDip usam mergulho positivo para baixo; ang2 (GSLIB, e o que a krigagem lê) é negativo para baixo.
     Toda passagem de uma direção para o modelo troca o sinal aqui. */
  function gsAng2(dip) { return dip ? -dip : 0; }
  /* rake (ang3) que leva o eixo semi-maior de gsAxes(ang1, ang2, ·) para a direção d (busca em 0,1°) */
  function gsSolveRake(ang1, ang2, d) {
    var best = 0, bv = -1, t;
    function score(t3) { var s = gsAxes(ang1, ang2, t3).semi; return Math.abs(s[0] * d[0] + s[1] * d[1] + s[2] * d[2]); }
    for (t = -90; t <= 90; t += 1) { var v = score(t); if (v > bv) { bv = v; best = t; } }
    for (t = best - 1; t <= best + 1; t += 0.1) { var v2 = score(t); if (v2 > bv) { bv = v2; best = t; } }
    return Math.round(best * 10) / 10;
  }
  /* SSE ponderado (n/h) de um modelo 1-D c0 + c·struct(h/a) contra um variograma experimental */
  function gsSse1D(E, c0, c, a, type) { var s = 0; for (var k = 0; k < E.h.length; k++) { if (E.g[k] == null || !(E.n[k] > 0)) continue; var d = c0 + c * gsStruct(type, E.h[k] / a) - E.g[k]; s += E.n[k] / Math.max(E.h[k], 1e-9) * d * d; } return s; }
  /* alcance por busca áurea, com pepita e patamar fixos */
  function gsFitRange(E, c0, c, type, amin, amax) {
    var gr = 0.6180339887, lo = amin, hi = amax, x1 = hi - gr * (hi - lo), x2 = lo + gr * (hi - lo), f1 = gsSse1D(E, c0, c, x1, type), f2 = gsSse1D(E, c0, c, x2, type);
    for (var it = 0; it < 60 && hi - lo > 1e-3 * amax; it++) { if (f1 < f2) { hi = x2; x2 = x1; f2 = f1; x1 = hi - gr * (hi - lo); f1 = gsSse1D(E, c0, c, x1, type); } else { lo = x1; x1 = x2; f1 = f2; x2 = lo + gr * (hi - lo); f2 = gsSse1D(E, c0, c, x2, type); } }
    var a = (lo + hi) / 2; return { a: a, sse: gsSse1D(E, c0, c, a, type) };
  }
  /* ajuste omnidirecional (c0, c, a) por busca coordenada — a pepita "do omni" */
  function gsFitOmni(E, variance, type, c0fixed) {
    type = type || 'sph'; var hs = E.h.filter(function (h) { return h != null; }), hmax = hs.length ? Math.max.apply(null, hs) : 1, fixed = c0fixed != null && isFinite(c0fixed);
    var m = { c0: fixed ? c0fixed : 0.1 * variance, c: fixed ? Math.max(variance - c0fixed, 1e-6 * variance) : 0.9 * variance, a: hmax / 2 }, best = gsSse1D(E, m.c0, m.c, m.a, type), step = 0.5;
    for (var it = 0; it < 120; it++) {
      var improved = false;
      ['c0', 'c', 'a'].forEach(function (p) {
        if (fixed && p === 'c0') return;
        var cur = m[p] > 0 ? m[p] : 1e-6 * variance;
        [cur * (1 + step), cur / (1 + step), p === 'c0' ? 0 : cur].forEach(function (cand) {
          if (p === 'a' && (cand < hmax / 200 || cand > hmax * 4)) return;
          var old = m[p]; m[p] = cand; var s = gsSse1D(E, m.c0, m.c, m.a, type); if (s < best - 1e-18) { best = s; improved = true; } else m[p] = old;
        });
      });
      if (!improved) { step *= 0.5; if (step < 1e-3) break; }
    }
    m.sse = best; m.type = type; m.fixed = fixed; return m;
  }
  /* rodada automática: pepita pelo omni; varre azimutes × mergulhos, ajusta o alcance de cada direção (pepita e
     patamar fixos) e toma a de maior alcance como eixo maior; depois varre o plano perpendicular para o semi-maior */
  function gsAutoModel(P, p, prog) {
    var t0 = performance.now(), Q = P;
    if (P.n > (p.maxN || 6000)) {                                   /* amostra aleatória (determinística) para a varredura */
      var keep = [], step = P.n / (p.maxN || 6000), acc = 0; for (var i = 0; i < P.n; i++) { acc += 1; if (acc >= step) { acc -= step; keep.push(i); } }
      Q = { n: keep.length, x: Float64Array.from(keep, function (i) { return P.x[i]; }), y: Float64Array.from(keep, function (i) { return P.y[i]; }), z: Float64Array.from(keep, function (i) { return P.z[i]; }), v: Float64Array.from(keep, function (i) { return P.v[i]; }) };
    }
    var variance = gsStats(Q.v).var, omni = gsVariograms(Q, p.lag, p.nlags, p.ltol, [{ az: 0, dip: 0, atol: 90 }])[0];
    var fo = p.c0 != null && isFinite(p.c0) ? { c0: p.c0, c: variance - p.c0, a: NaN, type: p.type || 'sph', fixed: true } : gsFitOmni(omni, variance, p.type || 'sph'), c0 = Math.max(0, Math.min(fo.c0, 0.95 * variance)), c = Math.max(variance - c0, 1e-12);
    var hmax = p.lag * p.nlags, amin = p.lag / 2, amax = hmax * 3, dirs = [], dips = p.searchDip ? [-60, -45, -30, -15, 0, 15, 30, 45, 60] : [0], azStep = p.azStep || 15;
    dips.forEach(function (dip) { for (var az = 0; az < 180; az += azStep) dirs.push({ az: az, dip: dip, atol: p.atol, band: p.band }); });
    var E = gsVariograms(Q, p.lag, p.nlags, p.ltol, dirs), scan = [], best = null;
    E.forEach(function (e, i) {
      var pairs = e.n.reduce(function (s, q) { return s + q; }, 0), lagsOk = e.n.filter(function (q) { return q >= 10; }).length;
      var f = pairs >= 100 && lagsOk >= Math.max(3, Math.ceil(p.nlags / 2)) ? gsFitRange(e, c0, c, p.type || 'sph', amin, amax) : null;
      var row = { az: dirs[i].az, dip: dirs[i].dip, a: f ? f.a : null, pairs: pairs, sse: f ? f.sse : null }; scan.push(row);
      if (f && (!best || f.a > best.a)) best = row;
    });
    if (!best) return null;
    /* refino em torno da melhor direção (passo 5°) */
    var dirsR = [], seen = {}; for (var da = -10; da <= 10; da += 5) for (var dd = (p.searchDip ? -10 : 0); dd <= (p.searchDip ? 10 : 0); dd += 5) { var ra = ((best.az + da) % 180 + 180) % 180, rd = Math.max(-60, Math.min(60, best.dip + dd)), key = ra + '/' + rd; if (seen[key] || (da === 0 && dd === 0)) continue; seen[key] = 1; dirsR.push({ az: ra, dip: rd, atol: p.atol, band: p.band }); }
    if (dirsR.length) gsVariograms(Q, p.lag, p.nlags, p.ltol, dirsR).forEach(function (e, i) { var pairs = e.n.reduce(function (s, q) { return s + q; }, 0), lagsOk = e.n.filter(function (q) { return q >= 10; }).length; var f = pairs >= 100 && lagsOk >= Math.max(3, Math.ceil(p.nlags / 2)) ? gsFitRange(e, c0, c, p.type || 'sph', amin, amax) : null; var row = { az: dirsR[i].az, dip: dirsR[i].dip, a: f ? f.a : null, pairs: pairs, sse: f ? f.sse : null, fine: true }; scan.push(row); if (f && f.a > best.a) best = row; });
    var major = gsDirVec(best.az, best.dip), M = gsAzDip(major); major = gsDirVec(M.az, M.dip);
    /* plano perpendicular ao eixo maior: base (pv, qv) */
    var tmp = Math.abs(major[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], pv = [major[1] * tmp[2] - major[2] * tmp[1], major[2] * tmp[0] - major[0] * tmp[2], major[0] * tmp[1] - major[1] * tmp[0]], pn = Math.hypot(pv[0], pv[1], pv[2]); pv = [pv[0] / pn, pv[1] / pn, pv[2] / pn];
    var qv = [major[1] * pv[2] - major[2] * pv[1], major[2] * pv[0] - major[0] * pv[2], major[0] * pv[1] - major[1] * pv[0]];
    var dirs2 = [], vecs2 = []; for (var ph = 0; ph < 180; ph += 15) { var cph = Math.cos(ph * Math.PI / 180), sph = Math.sin(ph * Math.PI / 180), dv = [cph * pv[0] + sph * qv[0], cph * pv[1] + sph * qv[1], cph * pv[2] + sph * qv[2]], ad = gsAzDip(dv); dirs2.push({ az: ad.az, dip: ad.dip, atol: p.atol, band: p.band }); vecs2.push(dv); }
    var E2 = gsVariograms(Q, p.lag, p.nlags, p.ltol, dirs2), semiBest = null, scan2 = [];
    E2.forEach(function (e, i) { var pairs = e.n.reduce(function (s, q) { return s + q; }, 0), lagsOk = e.n.filter(function (q) { return q >= 10; }).length; var f = pairs >= 60 && lagsOk >= Math.max(3, Math.ceil(p.nlags / 3)) ? gsFitRange(e, c0, c, p.type || 'sph', amin, amax) : null; var row = { rake: i * 15, az: dirs2[i].az, dip: dirs2[i].dip, a: f ? f.a : null, pairs: pairs }; scan2.push(row); if (f && (!semiBest || f.a > semiBest.a)) semiBest = { row: row, vec: vecs2[i] }; });
    var semi = semiBest ? semiBest.vec : pv, minor = [major[1] * semi[2] - major[2] * semi[1], major[2] * semi[0] - major[0] * semi[2], major[0] * semi[1] - major[1] * semi[0]];
    var ang2 = gsAng2(M.dip), ang3 = gsSolveRake(M.az, ang2, semi), ax = gsAxes(M.az, ang2, ang3), dmn = gsAzDip(ax.minor);
    var E3 = gsVariograms(Q, p.lag, p.nlags, p.ltol, [{ az: dmn.az, dip: dmn.dip, atol: p.atol, band: p.band }])[0], f3 = gsFitRange(E3, c0, c, p.type || 'sph', amin, amax);
    var a1 = best.a, a2 = Math.min(semiBest ? semiBest.row.a : a1, a1), a3 = Math.min(f3.a, a2);
    return { c0: c0, c: c, variance: variance, ang1: M.az, ang2: ang2, ang3: ang3, st: [{ type: p.type || 'sph', c: c, a1: a1, a2: a2, a3: a3 }], omniFit: fo, scan: scan, scan2: scan2, best: best, semi: semiBest ? semiBest.row : null, minorFit: { az: dmn.az, dip: dmn.dip, a: f3.a }, n: Q.n, ms: performance.now() - t0 };
  }
  /* ajuste por busca coordenada (mínimos quadrados ponderados por n/h) nas 3 direções principais */
  function gsFit(exp, model, opts) {
    opts = opts || {}; var m = JSON.parse(JSON.stringify(model)), axes = ['major', 'semi', 'minor'];
    function sse(mm) {
      var s = 0; axes.forEach(function (ax) { var E = exp[ax]; if (!E) return; for (var k = 0; k < E.h.length; k++) { if (E.g[k] == null || !(E.n[k] > 0)) continue; var w = E.n[k] / Math.max(E.h[k], 1e-9), d = gsModelAlong(mm, ax, E.h[k]) - E.g[k]; s += w * d * d; } }); return s;
    }
    var params = [['c0']]; m.st.forEach(function (s, i) { params.push(['st', i, 'c'], ['st', i, 'a1'], ['st', i, 'a2'], ['st', i, 'a3']); });
    function get(mm, p) { return p.length === 1 ? mm[p[0]] : mm.st[p[1]][p[2]]; }
    function set(mm, p, val) { if (p.length === 1) mm[p[0]] = val; else mm.st[p[1]][p[2]] = val; }
    var best = sse(m), step = 0.5, it;
    for (it = 0; it < (opts.iters || 80); it++) {
      var improved = false;
      params.forEach(function (p) {
        if (opts.fixNugget && p[0] === 'c0') return;
        var cur = get(m, p); if (!(cur > 0)) cur = 1e-6;
        [cur * (1 + step), cur / (1 + step)].forEach(function (cand) {
          if (p[2] === 'a2' && cand > m.st[p[1]].a1) return; if (p[2] === 'a3' && cand > m.st[p[1]].a2) return;
          var old = get(m, p); set(m, p, cand); var s = sse(m); if (s < best - 1e-15) { best = s; improved = true; } else set(m, p, old);
        });
      });
      if (!improved) { step *= 0.5; if (step < 1e-3) break; }
    }
    m.sse = best; return m;
  }
  function gsExportModel(model, varName) {
    var lines = ['Modelo de variograma — ' + (varName || 'variável'), 'Eixo maior: azimute ' + model.ang1 + '°, mergulho ' + model.ang2 + '° (negativo para baixo), rake ' + model.ang3 + '°', 'Efeito pepita C0 = ' + model.c0.toFixed(5)];
    var f = 'γ(h) = ' + model.c0.toFixed(5);
    model.st.forEach(function (s, i) {
      var nm = s.type === 'sph' ? 'Sph' : s.type === 'exp' ? 'Exp' : 'Gau';
      lines.push('Estrutura ' + (i + 1) + ': ' + nm + '  C = ' + s.c.toFixed(5) + '  alcances (maior, semi-maior, menor) = ' + s.a1.toFixed(1) + ', ' + s.a2.toFixed(1) + ', ' + s.a3.toFixed(1) + ' m');
      f += ' + ' + s.c.toFixed(5) + '·' + nm + '(h; ' + s.a1.toFixed(1) + ', ' + s.a2.toFixed(1) + ', ' + s.a3.toFixed(1) + ')';
    });
    lines.push('Patamar total C0 + ΣC = ' + (model.c0 + model.st.reduce(function (s, q) { return s + q.c; }, 0)).toFixed(5), f);
    var gs = [model.st.length + '   ' + model.c0.toFixed(6) + '                    -nst, nugget effect'];
    model.st.forEach(function (s) { gs.push((s.type === 'sph' ? 1 : s.type === 'exp' ? 2 : 3) + '   ' + s.c.toFixed(6) + '   ' + model.ang1 + '   ' + model.ang2 + '   ' + model.ang3 + '     -it,cc,ang1,ang2,ang3'); gs.push('         ' + s.a1.toFixed(2) + '   ' + s.a2.toFixed(2) + '   ' + s.a3.toFixed(2) + '     -a_hmax, a_hmin, a_vert'); });
    return { text: lines.join('\n'), gslib: gs.join('\n'), json: JSON.stringify({ variable: varName || '', c0: model.c0, ang1: model.ang1, ang2: model.ang2, ang3: model.ang3, structures: model.st, convention: 'GSLIB: ang1 azimute do eixo maior (horário do Norte), ang2 mergulho, ang3 rake; alcance efetivo (esférico) / prático (exp e gau)' }, null, 2) };
  }

  /* ---------------------------------------------------- dados do compósito -- */
  function gsSamples(L, col, opts) {
    opts = opts || {}; var rows = L.rows, map = L.map, x = [], y = [], z = [], v = [], ex = [], hl = [], hasHole = map.hole >= 0;
    rows.forEach(function (r) {
      var px = compNum(r[map.x]), py = compNum(r[map.y]), pz = compNum(r[map.z]); if (!isFinite(px) || !isFinite(py) || !isFinite(pz)) return;
      if (!compRowPasses(L, px, py, pz)) return;
      var t = compNum(r[col]); if (!isFinite(t) || (opts.noNeg && t < 0)) return;
      if (opts.col2 !== undefined) { var t2 = compNum(r[opts.col2]); if (!isFinite(t2) || (opts.noNeg && t2 < 0)) return; ex.push(t2); }
      if (opts.log) { if (!(t > 0)) return; t = Math.log(t); }
      x.push(px); y.push(py); z.push(pz); v.push(t); if (hasHole) hl.push(r[map.hole] == null ? '' : String(r[map.hole]));
    });
    return { n: v.length, x: Float64Array.from(x), y: Float64Array.from(y), z: Float64Array.from(z), v: Float64Array.from(v), v2: Float64Array.from(ex), hole: hasHole ? hl : null };
  }
  function gsNumericCols(L) { var out = []; for (var c = 0; c < L.cols.length; c++) { if (c === L.map.x || c === L.map.y || c === L.map.z || c === L.map.hole || (L.aux && L.aux.indexOf(c) >= 0)) continue; if (compIsNumericCol(L.rows, c)) out.push(c); } return out; }
  function gsFmt(v, d) { return (v == null || !isFinite(v)) ? '—' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }); }

  /* --------------------------------------------------------------- UI ------ */
  var gsState = { models: {}, modelKey: '', model: { c0: 0, ang1: 0, ang2: 0, ang3: 0, st: [{ type: 'sph', c: 1, a1: 100, a2: 100, a3: 100 }] }, exp: null, map1: null, map2: null, scan: null, P: null, var: '' };
  function gsPanel() { return host.panel(); }
  function gsRenameDialog() {
    var L = compLayerById($('gsComp').value); if (!L) return; var ov = $('gsRenOv');
    if (!ov) { ov = document.createElement('div'); ov.id = 'gsRenOv'; ov.style.cssText = 'position:absolute;inset:0;background:rgba(13,17,22,.55);z-index:5;display:flex;align-items:center;justify-content:center'; gsPanel().appendChild(ov); }
    var keep = [L.map.x, L.map.y, L.map.z];
    ov.innerHTML = '<div style="background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:16px 18px;max-height:80vh;overflow:auto;min-width:340px"><b>Renomear variáveis — ' + escHtml(L.name) + '</b><div class="note" style="margin-top:4px">Os nomes valem no painel, nas exportações e no projeto salvo.</div>' +
      L.cols.map(function (c, i) { return '<div class="field" style="margin-top:6px"><label>' + escHtml(c) + (i === L.map.hole ? ' (furo)' : keep.indexOf(i) >= 0 ? ' (coordenada)' : '') + '</label><input class="gsRenIn" data-i="' + i + '" type="text" value="' + escHtml(c) + '" style="width:100%;padding:6px 7px;background:var(--panel-2);border:1px solid var(--line);border-radius:6px;color:var(--text);font-size:12px"></div>'; }).join('') +
      '<div style="display:flex;gap:8px;margin-top:12px"><button class="ghost" id="gsRenCancel" style="flex:1;margin:0">Cancelar</button><button class="btn" id="gsRenOk" style="flex:1;margin:0">✔ Aplicar</button></div></div>';
    ov.style.display = 'flex';
    $('gsRenCancel').addEventListener('click', function () { ov.style.display = 'none'; });
    $('gsRenOk').addEventListener('click', function () {
      var names = L.cols.slice(), seen = {}; ov.querySelectorAll('.gsRenIn').forEach(function (e) { var i = +e.getAttribute('data-i'), v = (e.value || '').trim() || L.cols[i]; while (seen[v]) v += '_'; seen[v] = 1; names[i] = v; });
      L.cols = names; ov.style.display = 'none'; gsRefreshComp(); host.changed(); gsShowTab(gsState.tab || 'stat'); setFileNote('Variáveis renomeadas: ' + names.join(', '), 'ok');
    });
  }
  function gsCurrentLayer() { var L = compLayerById($('gsComp') ? $('gsComp').value : ''); if (!L) setFileNote('Crie ou escolha um compósito na aba Compósitos.', 'warn'); return L; }
  function gsRefreshComp() {
    var sel = $('gsComp'); if (!sel) return; var keep = sel.value; sel.innerHTML = '';
    compLayers.forEach(function (L) { var o = document.createElement('option'); o.value = L.id; o.textContent = L.name + ' (' + L.n + ' pts)'; sel.appendChild(o); });
    if (!sel.options.length) { var e = document.createElement('option'); e.value = ''; e.textContent = '(nenhum compósito)'; sel.appendChild(e); }
    sel.value = keep; if (sel.selectedIndex < 0 && sel.options.length) sel.selectedIndex = 0;
    gsRefreshVars(); if (typeof kgRefresh === 'function' && $('gsComp')) kgRefresh();
  }
  function gsRefreshVars() {
    var L = compLayerById($('gsComp').value), ids = ['gsVar', 'gsVarY', 'gsHVar', 'gsVarX']; ids.forEach(function (id) { var s = $(id); if (!s) return; var keep = s.value; s.innerHTML = ''; if (!L) return; gsNumericCols(L).forEach(function (c) { var o = document.createElement('option'); o.value = String(c); o.textContent = L.cols[c]; s.appendChild(o); }); s.value = keep; if (s.selectedIndex < 0 && s.options.length) s.selectedIndex = id === 'gsVarY' ? Math.min(1, s.options.length - 1) : 0; if ((id === 'gsHVar' || id === 'gsVarX') && $('gsVar') && $('gsVar').value !== '' && !keep) s.value = $('gsVar').value; });
  }
  function gsOpen(tab) {
    gsPanel(); gsShowTab(tab || 'stat');
  }
  function gsInput(id, label, html) { return '<div class="field" style="margin-top:6px"><label>' + label + '</label>' + html.replace('{id}', 'id="' + id + '"') + '</div>'; }
  function gsRange(id, label, min, max, step, val, unit) { return '<div class="field" style="margin-top:6px"><label>' + label + ' <span id="' + id + 'V" style="color:var(--accent)">' + val + (unit || '') + '</span></label><input id="' + id + '" type="range" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '" style="width:100%"></div>'; }
  function gsBindRange(id, unit, fn) { var r = $(id); if (!r) return; r.addEventListener('input', function () { $(id + 'V').textContent = r.value + (unit || ''); fn(); }); }
  function gsSavePng(cv, name, caption) { if (typeof gsReportAdd === 'function') gsReportAdd(cv, caption || (typeof gsCardCaption === 'function' ? gsCardCaption(cv) : name)); cv.toBlob(function (blob) { beginSave(name, 'image/png', '.png', function () { finishSave(blob, 'Imagem salva'); }); }); }
  function gsSaveText(text, name, mime, ext) { beginSave(name, mime, ext, function () { finishSave(new Blob([text], { type: mime }), 'Arquivo salvo'); }); }
  function gsCopy(text) { if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { setFileNote('Copiado para a área de transferência.', 'ok'); }); }
  function gsBlankModel() { return { c0: 0, ang1: 0, ang2: 0, ang3: 0, st: [{ type: 'sph', c: 1, a1: 100, a2: 100, a3: 100 }] }; }
  /* cada compósito + variável guarda o próprio modelo de variograma */
  function gsUseModel(L, col) {
    var k = L.id + '|' + col; if (k === gsState.modelKey) return;
    gsState.model = gsState.models[k] = gsState.models[k] || gsBlankModel(); gsState.modelKey = k; gsState.scan = null; gsState.exp = null;
  }
  function gsShowTab(tab) {
    gsState.tab = tab; host.tab(tab);
    var ctl = $('gsCtl'), view = $('gsView');
    if (host.tabs[tab]) return host.tabs[tab](ctl, view);
    var L = compLayerById($('gsComp').value);
    if(tab==='report'){
      const column=parseInt($('gsVar').value,10);
      if(L&&column>=0){gsState.var=L.cols[column];gsUseModel(L,column);}
      ctl.onclick=ctl.oninput=null;
      return gsTabReport(L,column,$('gsNoNeg').checked,ctl,view);
    }
    if (!L) { host.empty(ctl, view); return; }
    var col = parseInt($('gsVar').value, 10), noNeg = $('gsNoNeg').checked;
    if (!(col >= 0)) { ctl.innerHTML = ''; view.innerHTML = '<div class="note">O compósito escolhido não tem coluna numérica para analisar.</div>'; return; }
    gsState.var = L.cols[col]; gsUseModel(L, col); ctl.onclick = ctl.oninput = null;
    if (tab === 'stat') return gsTabStat(L, col, noNeg, ctl, view);
    if (tab === 'hist') return gsTabHist(L, col, noNeg, ctl, view);
    if (tab === 'scat') return gsTabScat(L, col, noNeg, ctl, view);
    if (tab === 'matrix') return gsTabMatrix(L, col, noNeg, ctl, view);
    if (tab === 'cv') return gsTabCV(L, col, noNeg, ctl, view);
    if (tab === 'swath') return gsTabSwath(L, col, noNeg, ctl, view);
    return gsTabVario(L, col, noNeg, ctl, view);
  }
  /* --- estatística --- */
  function gsStatRows(s) { return [['n', s.n, 0], ['Mínimo', s.min, 4], ['Máximo', s.max, 4], ['Média', s.mean, 4], ['Mediana', s.median, 4], ['Desvio-padrão', s.sd, 4], ['Variância', s.var, 5], ['Coef. de variação', s.cv, 3], ['P10', s.p10, 4], ['Q1 (P25)', s.q1, 4], ['Q3 (P75)', s.q3, 4], ['P90', s.p90, 4], ['Assimetria', s.skew, 3], ['Curtose (excesso)', s.kurt, 3], ['Soma', s.sum, 3]]; }
  function gsTabStat(L, col, noNeg, ctl, view) {
    var cols = gsNumericCols(L), all = cols.map(function (c) { var P = gsSamples(L, c, { noNeg: noNeg }); return { name: L.cols[c], s: gsStats(P.v) }; });
    ctl.innerHTML = '<div class="note" style="margin-top:0">Estatística descritiva de todas as variáveis numéricas do compósito' + (noNeg ? ' (negativos ignorados)' : '') + '.</div>' +
      '<button class="ghost" id="gsStatCsv" style="margin-top:8px;width:100%">⤓ Relatório (CSV)</button><button class="ghost" id="gsStatTxt" style="margin-top:6px;width:100%">⤓ Relatório (TXT)</button><button class="ghost" id="gsStatCopy" style="margin-top:6px;width:100%">⎘ Copiar tabela</button>';
    var rows = gsStatRows(all[0] ? all[0].s : { }), html = '<table style="border-collapse:collapse;font-size:12px"><tr><th style="text-align:left;padding:4px 8px;border-bottom:1px solid var(--line)">Estatística</th>' + all.map(function (a) { return '<th style="padding:4px 8px;border-bottom:1px solid var(--line);color:var(--accent)">' + escHtml(a.name) + '</th>'; }).join('') + '</tr>';
    rows.forEach(function (r, ri) { html += '<tr><td style="padding:3px 8px;color:var(--dim)">' + r[0] + '</td>' + all.map(function (a) { var rr = gsStatRows(a.s)[ri]; return '<td style="padding:3px 8px;text-align:right">' + (a.s ? gsFmt(rr[1], rr[2]) : '—') + '</td>'; }).join('') + '</tr>'; });
    view.innerHTML = html + '</table>';
    var csv = ['Estatistica;' + all.map(function (a) { return a.name; }).join(';')].concat(rows.map(function (r, ri) { return r[0] + ';' + all.map(function (a) { return a.s ? String(gsStatRows(a.s)[ri][1]).replace('.', ',') : ''; }).join(';'); })).join('\n');
    $('gsStatCsv').addEventListener('click', function () { gsSaveText(csv, projectSlug() + '_' + surpacSlug(L.name) + '_estatistica.csv', 'text/csv', '.csv'); });
    $('gsStatTxt').addEventListener('click', function () { gsSaveText('Relatório estatístico — ' + L.name + '\n\n' + view.innerText, projectSlug() + '_' + surpacSlug(L.name) + '_estatistica.txt', 'text/plain', '.txt'); });
    $('gsStatCopy').addEventListener('click', function () { gsCopy(csv.replace(/;/g, '\t')); });
  }
  /* --- histograma --- */
  function gsAxes2D(ctx, W, H, pad, xr, yr, xl, yl, logx) {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H); ctx.strokeStyle = '#333a44'; ctx.fillStyle = '#333a44'; ctx.font = '11px Signika, sans-serif'; ctx.lineWidth = 1;
    var X = function (v) { var a = logx ? Math.log10(xr[0]) : xr[0], b = logx ? Math.log10(xr[1]) : xr[1], t = logx ? Math.log10(v) : v; return pad.l + (t - a) / (b - a) * (W - pad.l - pad.r); };
    var Y = function (v) { return H - pad.b - (v - yr[0]) / (yr[1] - yr[0]) * (H - pad.t - pad.b); };
    ctx.strokeStyle = '#333a44'; ctx.beginPath(); ctx.moveTo(pad.l, pad.t); ctx.lineTo(pad.l, H - pad.b); ctx.lineTo(W - pad.r, H - pad.b); ctx.stroke();
    var nt = 8, i; ctx.textAlign = 'center';
    for (i = 0; i <= nt; i++) { var v = logx ? Math.pow(10, Math.log10(xr[0]) + (Math.log10(xr[1]) - Math.log10(xr[0])) * i / nt) : xr[0] + (xr[1] - xr[0]) * i / nt, px = X(v); ctx.strokeStyle = '#e3e7ec'; ctx.beginPath(); ctx.moveTo(px, pad.t); ctx.lineTo(px, H - pad.b); ctx.stroke(); ctx.fillText(gsFmt(v, Math.abs(xr[1] - xr[0]) < 10 ? 2 : 0), px, H - pad.b + 14); }
    ctx.textAlign = 'right'; for (i = 0; i <= 5; i++) { var vy = yr[0] + (yr[1] - yr[0]) * i / 5, py = Y(vy); ctx.strokeStyle = '#e3e7ec'; ctx.beginPath(); ctx.moveTo(pad.l, py); ctx.lineTo(W - pad.r, py); ctx.stroke(); ctx.fillText(gsFmt(vy, yr[1] - yr[0] < 5 ? 2 : 0), pad.l - 6, py + 4); }
    ctx.textAlign = 'center'; ctx.fillStyle = '#111'; ctx.fillText(xl, (pad.l + W - pad.r) / 2, H - 6); ctx.save(); ctx.translate(12, (pad.t + H - pad.b) / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(yl, 0, 0); ctx.restore();
    return { X: X, Y: Y };
  }
  function gsTabHist(L, col, noNeg, ctl, view) {
    var P = gsSamples(L, col, { noNeg: noNeg }), s = gsStats(P.v); if (!s) { view.innerHTML = '<div class="note">Sem valores numéricos.</div>'; return; }
    ctl.innerHTML = gsInput('gsHVar', 'Variável', '<select {id} class="mini-sel" style="width:100%;padding:7px 6px;font-size:12px"></select>') + gsRange('gsBins', 'Nº de classes', 3, 100, 1, 20) + gsRange('gsBarW', 'Largura das barras', 20, 100, 5, 85, '%') +
      '<div class="params2" style="margin-top:6px">' + gsInput('gsXmin', 'X mín', '<input {id} type="number" step="any" value="' + s.min.toPrecision(5) + '">') + gsInput('gsXmax', 'X máx', '<input {id} type="number" step="any" value="' + s.max.toPrecision(5) + '">') + '</div>' +
      gsInput('gsYmax', 'Y máx (vazio = automático)', '<input {id} type="number" step="any" placeholder="auto">') +
      '<label class="row" style="margin-top:6px;font-size:12px"><input type="checkbox" id="gsLogX"> Escala X logarítmica</label>' +
      '<label class="row" style="margin-top:4px;font-size:12px"><input type="checkbox" id="gsCum"> Curva acumulada (%)</label>' +
      '<label class="row" style="margin-top:4px;font-size:12px"><input type="checkbox" id="gsMarks" checked> Linhas de média e mediana</label>' +
      '<label class="row" style="margin-top:4px;font-size:12px"><input type="checkbox" id="gsFreq"> Eixo Y em frequência (%)</label>' +
      gsInput('gsColor', 'Cor', '<input {id} type="color" value="#43a9bf">') +
      '<button class="ghost" id="gsHistPng" style="margin-top:10px;width:100%">⤓ PNG</button><button class="ghost" id="gsHistCsv" style="margin-top:6px;width:100%">⤓ Classes (CSV)</button>';
    view.innerHTML = '<canvas id="gsCv" width="900" height="460" style="max-width:100%;background:#fff;border-radius:6px"></canvas><div id="gsHistInfo" class="note" style="margin-top:6px"></div>';
    gsRefreshVars(); $('gsHVar').value = String(col); if ($('gsHVar').selectedIndex < 0 && $('gsHVar').options.length) $('gsHVar').selectedIndex = 0;
    var cv = $('gsCv'), ctx = cv.getContext('2d'), last = null;
    $('gsHVar').addEventListener('change', function () { var c2 = parseInt($('gsHVar').value, 10); if (!isFinite(c2)) return; P = gsSamples(L, c2, { noNeg: noNeg }); s = gsStats(P.v); if (!s) return; gsState.var = L.cols[c2]; $('gsXmin').value = s.min.toPrecision(5); $('gsXmax').value = s.max.toPrecision(5); draw(); });
    function draw() {
      var bins = +$('gsBins').value, bw = +$('gsBarW').value / 100, lo = +$('gsXmin').value, hi = +$('gsXmax').value, logx = $('gsLogX').checked, freq = $('gsFreq').checked;
      if (!(hi > lo)) return; if (logx && lo <= 0) lo = Math.max(1e-6, s.min > 0 ? s.min : 1e-6);
      var Hh = gsHistogram(P.v, bins, lo, hi, logx), ymaxIn = parseFloat($('gsYmax').value), sc = freq ? 100 / Math.max(Hh.total, 1) : 1, ymax = isFinite(ymaxIn) && ymaxIn > 0 ? ymaxIn : Math.max.apply(null, Hh.counts) * sc * 1.08 || 1;
      var W = cv.width, H = cv.height, pad = { l: 60, r: $('gsCum').checked ? 50 : 20, t: 18, b: 40 }, A = gsAxes2D(ctx, W, H, pad, [lo, hi], [0, ymax], gsState.var, freq ? 'Frequência (%)' : 'Contagem', logx);
      ctx.fillStyle = $('gsColor').value;
      for (var k = 0; k < bins; k++) { var x0 = A.X(Hh.edges[k]), x1 = A.X(Hh.edges[k + 1]), wfull = x1 - x0, wbar = wfull * bw, xb = x0 + (wfull - wbar) / 2, yv = Math.min(Hh.counts[k] * sc, ymax); ctx.fillRect(xb, A.Y(yv), wbar, A.Y(0) - A.Y(yv)); }
      if ($('gsMarks').checked) { [[s.mean, '#e0561f', 'média'], [s.median, '#1f9d55', 'mediana']].forEach(function (m, mi) { if (m[0] < lo || m[0] > hi || (logx && m[0] <= 0)) return; var px = A.X(m[0]); ctx.strokeStyle = m[1]; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(px, pad.t); ctx.lineTo(px, H - pad.b); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = m[1]; ctx.textAlign = 'left'; ctx.fillText(m[2] + ' ' + gsFmt(m[0], 3), px + 4, pad.t + 12 + 14 * mi); }); }
      if ($('gsCum').checked) { ctx.strokeStyle = '#d99a00'; ctx.lineWidth = 2; ctx.beginPath(); for (var q = 0; q < bins; q++) { var px2 = A.X(Hh.edges[q + 1]), py2 = H - pad.b - (Hh.cum[q] / Math.max(Hh.total, 1)) * (H - pad.t - pad.b); if (q === 0) ctx.moveTo(px2, py2); else ctx.lineTo(px2, py2); } ctx.stroke(); ctx.lineWidth = 1; ctx.fillStyle = '#b07d00'; ctx.textAlign = 'left'; for (var t = 0; t <= 4; t++) ctx.fillText((t * 25) + '%', W - pad.r + 4, H - pad.b - t / 4 * (H - pad.t - pad.b) + 4); }
      $('gsHistInfo').textContent = 'n = ' + s.n + ' · média ' + gsFmt(s.mean, 4) + ' · mediana ' + gsFmt(s.median, 4) + ' · desvio ' + gsFmt(s.sd, 4) + ' · CV ' + gsFmt(s.cv, 3) + ' · ' + Hh.total + ' valores nas classes';
      last = Hh;
    }
    ['gsBins', 'gsBarW'].forEach(function (id) { gsBindRange(id, id === 'gsBarW' ? '%' : '', draw); });
    ['gsXmin', 'gsXmax', 'gsYmax', 'gsLogX', 'gsCum', 'gsMarks', 'gsFreq', 'gsColor'].forEach(function (id) { $(id).addEventListener('input', draw); $(id).addEventListener('change', draw); });
    $('gsHistPng').addEventListener('click', function () { gsSavePng(cv, projectSlug() + '_hist_' + surpacSlug(gsState.var) + '.png'); });
    $('gsHistCsv').addEventListener('click', function () { if (!last) return; var t = 'de;ate;contagem;acumulado\n' + last.counts.map(function (c, k) { return [last.edges[k], last.edges[k + 1], c, last.cum[k]].join(';'); }).join('\n'); gsSaveText(t.replace(/\./g, ','), projectSlug() + '_hist_' + surpacSlug(gsState.var) + '.csv', 'text/csv', '.csv'); });
    draw();
  }
  /* --- scatterplot --- */
  function gsTabScat(L, col, noNeg, ctl, view) {
    ctl.innerHTML = gsInput('gsVarX', 'Variável X', '<select {id} class="mini-sel" style="width:100%;padding:7px 6px;font-size:12px"></select>') + gsInput('gsVarY', 'Variável Y', '<select {id} class="mini-sel" style="width:100%;padding:7px 6px;font-size:12px"></select>') +
      '<label class="row" style="margin-top:6px;font-size:12px"><input type="checkbox" id="gsSLogX"> X log</label><label class="row" style="margin-top:4px;font-size:12px"><input type="checkbox" id="gsSLogY"> Y log</label>' +
      '<label class="row" style="margin-top:4px;font-size:12px"><input type="checkbox" id="gsSReg" checked> Reta de regressão</label>' + gsRange('gsSPt', 'Tamanho do ponto', 1, 8, 0.5, 3, ' px') +
      '<button class="ghost" id="gsScatPng" style="margin-top:10px;width:100%">⤓ PNG</button><button class="ghost" id="gsScatCsv" style="margin-top:6px;width:100%">⤓ Pares (CSV)</button>';
    gsRefreshVars(); $('gsVarX').value = String(col); if ($('gsVarX').selectedIndex < 0 && $('gsVarX').options.length) $('gsVarX').selectedIndex = 0;
    view.innerHTML = '<canvas id="gsCv" width="900" height="520" style="max-width:100%;background:#fff;border-radius:6px"></canvas><div id="gsScatInfo" class="note" style="margin-top:6px"></div>';
    var cv = $('gsCv'), ctx = cv.getContext('2d'), P = null;
    function draw() {
      var colY = parseInt($('gsVarY').value, 10), colX = parseInt($('gsVarX').value, 10); if (!isFinite(colY) || !isFinite(colX)) return; col = colX;
      P = gsSamples(L, col, { noNeg: noNeg, col2: colY }); var X = P.v, Y = P.v2, lx = $('gsSLogX').checked, ly = $('gsSLogY').checked, fit = gsScatterFit(X, Y);
      var xs = gsStats(X), ys = gsStats(Y); if (!xs || !ys) return;
      var W = cv.width, H = cv.height, pad = { l: 64, r: 20, t: 18, b: 40 };
      var xr = [lx ? Math.max(xs.min, 1e-9) : xs.min, xs.max], yr = [ly ? Math.max(ys.min, 1e-9) : ys.min, ys.max];
      var A = gsAxes2D(ctx, W, H, pad, xr, yr, L.cols[col], L.cols[colY], lx); var Yf = function (v) { return ly ? (H - pad.b - (Math.log10(v) - Math.log10(yr[0])) / (Math.log10(yr[1]) - Math.log10(yr[0])) * (H - pad.t - pad.b)) : A.Y(v); };
      ctx.fillStyle = 'rgba(31,119,180,.7)'; var r = +$('gsSPt').value;
      for (var i = 0; i < P.n; i++) { if ((lx && X[i] <= 0) || (ly && Y[i] <= 0)) continue; ctx.beginPath(); ctx.arc(A.X(X[i]), Yf(Y[i]), r, 0, 6.283); ctx.fill(); }
      if ($('gsSReg').checked && isFinite(fit.slope) && !lx && !ly) { ctx.strokeStyle = '#e0561f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(A.X(xr[0]), A.Y(fit.intercept + fit.slope * xr[0])); ctx.lineTo(A.X(xr[1]), A.Y(fit.intercept + fit.slope * xr[1])); ctx.stroke(); ctx.lineWidth = 1; }
      $('gsScatInfo').textContent = 'n = ' + fit.n + ' · r = ' + gsFmt(fit.r, 4) + ' · r² = ' + gsFmt(fit.r2, 4) + ' · ' + L.cols[colY] + ' = ' + gsFmt(fit.slope, 4) + ' × ' + L.cols[col] + ' + ' + gsFmt(fit.intercept, 4);
    }
    ['gsVarX', 'gsVarY', 'gsSLogX', 'gsSLogY', 'gsSReg'].forEach(function (id) { $(id).addEventListener('change', draw); }); gsBindRange('gsSPt', ' px', draw);
    $('gsScatPng').addEventListener('click', function () { gsSavePng(cv, projectSlug() + '_scatter_' + surpacSlug(gsState.var) + '.png'); });
    $('gsScatCsv').addEventListener('click', function () { if (!P) return; var t = L.cols[col] + ';' + L.cols[parseInt($('gsVarY').value, 10)] + '\n'; for (var i = 0; i < P.n; i++) t += String(P.v[i]).replace('.', ',') + ';' + String(P.v2[i]).replace('.', ',') + '\n'; gsSaveText(t, projectSlug() + '_scatter.csv', 'text/csv', '.csv'); });
    draw();
  }
  /* --- variograma (v2.05): etapas — ① pepita no omni (90°) ou downhole, travável; ② mapas nos três planos dos
     eixos com limite de busca (zoom); ③ direcionais com mapa de calor da nuvem de pares e equação embaixo --- */
  var GS_COL = { omni: '#555b66', major: '#d62839', semi: '#1f9d55', minor: '#1f77b4' }, GS_LBL = { omni: 'Omnidirecional', major: 'Eixo maior', semi: 'Eixo semi-maior', minor: 'Eixo menor' };
  function gsCard(id, title, w, h, hint, lockKey) { return '<div class="gsCard" style="background:#fff;border:1px solid #d5dbe3;border-radius:8px;padding:6px;flex:none;width:' + (w + 12) + 'px;box-sizing:border-box"><div style="display:flex;align-items:center;gap:6px;margin-bottom:4px"><b style="font-size:11.5px;color:#222">' + title + '</b><span style="margin-left:auto;display:flex;gap:4px">' + (lockKey ? '<button class="ghost gsLock" data-k="' + lockKey + '" title="Travar este eixo: guarda o variograma com o lag e as tolerâncias atuais e não recalcula mais" style="margin:0;padding:2px 7px;font-size:10px">🔓 Travar</button>' : '') + '<button class="ghost gsPng" data-cv="' + id + '" style="margin:0;padding:2px 7px;font-size:10px">PNG</button></span></div><canvas id="' + id + '" width="' + w + '" height="' + h + '" style="display:block;background:#fff;max-width:100%"' + (hint ? ' title="' + hint + '"' : '') + '></canvas><div id="' + id + 'Sub" style="font:10px var(--mono);color:#334;margin-top:3px;min-height:24px;white-space:pre-wrap"></div></div>'; }
  function gsNeg(v) { return [-v[0], -v[1], -v[2]]; }
  function gsCross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function gsStName(t) { return t === 'sph' ? 'Sph' : t === 'exp' ? 'Exp' : 'Gau'; }
  /* equação do modelo ao longo de um eixo */
  function gsEqAlong(M, key) { var f = 'γ(h) = ' + (M.c0 || 0).toFixed(4); (M.st || []).forEach(function (s) { var a = key === 'semi' ? s.a2 : key === 'minor' ? s.a3 : key === 'omni' ? Math.pow(s.a1 * s.a2 * s.a3, 1 / 3) : s.a1; f += ' + ' + (+s.c).toFixed(4) + '·' + gsStName(s.type) + '(h / ' + (+a).toFixed(1) + ')'; }); return f; }
  function gsSec(title) { return '<div style="margin-top:10px;border-top:1px solid var(--line);padding-top:8px"><b style="color:var(--accent)">' + title + '</b></div>'; }
  function gsTabVario(L, col, noNeg, ctl, view) {
    var P = gsSamples(L, col, { noNeg: noNeg, log: false }), s = gsStats(P.v); if (!s || s.n < 10) { view.innerHTML = '<div class="note">Precisa de pelo menos 10 amostras válidas.</div>'; return; }
    var ext = Math.max(L.bounds.maxX - L.bounds.minX, L.bounds.maxY - L.bounds.minY), lag0 = Math.round(ext / 30) || 1, M = gsState.model, tm = {}, hasHole = L.map.hole >= 0 && P.hole;
    /* guess = valores de partida: só deixam de ser palpite com a busca automática, o ajuste ou a digitação das estruturas. */
    if (!(M.st[0].a1 > 0) || M.st[0].c === 1) { M.c0 = 0.1 * s.var; M.st = [{ type: 'sph', c: 0.9 * s.var, a1: Math.round(ext / 4), a2: Math.round(ext / 8), a3: Math.round((L.bounds.maxZ - L.bounds.minZ) / 3) || 5 }]; M.guess = true; }
    ctl.onclick = ctl.oninput = function (e) { var t = e.target.closest('button,input,select'); if (t && t.type !== 'checkbox' && t.type !== 'radio' && t.id !== 'gsMapMax' && t.id !== 'gsVPng') { if (e.type === 'input' && t.closest('#gsStBox')) delete M.guess; host.changed(); } };
    if (!isFinite(M.ang3)) M.ang3 = 0;
    var V = gsState.vario; if (!V || V.layer !== L.id || V.col !== col) V = gsState.vario = { layer: L.id, col: col, omni: null, locked: false, dir: { major: null, semi: null, minor: null } }; if (!V.dir) V.dir = { major: null, semi: null, minor: null };
    var autoOk = P.n <= 20000, dhLag = hasHole ? gsMedianStep(P) : 0;
    ctl.innerHTML =
      '<label class="row" style="font-size:12px"><input type="checkbox" id="gsVLog"> Transformar em log (lognormal)</label>' +
      '<label class="row" style="margin-top:4px;font-size:12px"><input type="checkbox" id="gsAuto"' + (autoOk ? ' checked' : '') + '> Recalcular ao mover as barras' + (autoOk ? '' : ' (n grande — use os botões)') + '</label>' +
      gsSec('① Pepita — omnidirecional ou downhole') +
      '<div class="params2" style="margin-top:4px"><label class="row" style="font-size:12px"><input type="radio" name="gsNugMode" value="omni" checked> Omni (90°)</label><label class="row" style="font-size:12px"' + (hasHole ? '' : ' title="o compósito não tem coluna de furo"') + '><input type="radio" name="gsNugMode" value="dh"' + (hasHole ? '' : ' disabled') + '> Downhole</label></div>' +
      gsRange('gsOLag', 'Lag do omni / downhole (m)', 0.5, Math.round(ext / 4), 0.5, lag0, ' m') + gsRange('gsONlag', 'Nº de lags', 3, 40, 1, 15) + gsRange('gsOLtol', 'Tolerância do lag', 10, 100, 5, 50, '%') +
      '<label class="row" style="margin-top:4px;font-size:12px"><input type="checkbox" id="gsOCloud" checked> Mapa de calor da nuvem de pares</label>' +
      '<div style="display:flex;gap:6px;margin-top:6px"><button class="btn" id="gsOmniBtn" style="flex:1;margin:0">▶ Desenvolver o omni</button><button class="ghost" id="gsOLock" style="flex:none;margin:0">🔓 Travar</button></div>' +
      '<div id="gsONote" class="note" style="margin-top:4px"></div>' +
      '<div class="field" style="margin-top:6px"><label>Pepita C0 — ajuste manual <span id="gsOC0V" style="color:var(--accent)"></span></label><div style="display:flex;gap:6px;align-items:center"><input id="gsOC0" type="range" min="0" max="' + (s.var * 0.98).toPrecision(4) + '" step="' + (s.var / 400).toPrecision(3) + '" value="' + M.c0.toPrecision(4) + '" style="flex:1"><input id="gsOC0N" type="number" step="any" min="0" value="' + M.c0.toPrecision(4) + '" style="width:86px;padding:5px"></div><div class="note" style="margin-top:2px">Com C0 fixo, o patamar fecha na variância (C = variância − C0) e só o alcance é reajustado; o C0 vai para o modelo e as estruturas são reescaladas para fechar. «Desenvolver o omni» volta ao automático.</div></div>' +
      gsSec('② Mapas variográficos — três planos') +
      gsRange('gsMapMax', 'Limite de busca (m) — zoom', Math.max(2, lag0), Math.round(ext), Math.max(1, Math.round(lag0 / 4)), Math.round(ext / 3), ' m') +
      '<div class="params2" style="margin-top:4px">' + gsInput('gsMapAz', 'Setores', '<input {id} type="number" min="8" max="72" value="36">') + gsInput('gsMapZ', 'Tol. ao plano (m)', '<input {id} type="number" step="any" min="0" value="' + Math.round((L.bounds.maxZ - L.bounds.minZ) / 6 || 5) + '">') + '</div>' +
      '<label class="row" style="margin-top:4px;font-size:12px"><input type="checkbox" id="gsMapSmooth" checked> Mancha interpolada (suavizada)</label>' +
      '<div class="params2" style="margin-top:4px">' + gsRange('gsAz', 'Azimute do eixo maior', 0, 179, 1, M.ang1, '°') + gsRange('gsDip', 'Mergulho do eixo maior (− para baixo)', -90, 90, 1, M.ang2, '°') + '</div>' + gsRange('gsRake', 'Giro do semi-maior (rake)', -90, 90, 1, M.ang3, '°') +
      '<div class="note" style="margin-top:2px">Clique nos mapas na faixa azul: maior/semi e maior/menor movem o eixo maior; semi/menor gira o semi-maior.</div>' +
      gsSec('③ Variogramas direcionais') +
      gsRange('gsLag', 'Lag (m)', Math.max(1, Math.round(lag0 / 10)), Math.round(ext / 4), Math.max(1, Math.round(lag0 / 20)), lag0, ' m') + gsRange('gsLtol', 'Tolerância do lag', 10, 100, 5, 50, '%') + gsRange('gsNlag', 'Nº de lags', 3, 40, 1, 15) +
      gsRange('gsAtol', 'Tolerância angular', 5, 90, 2.5, 22.5, '°') + gsInput('gsBand', 'Banda (m; vazio = sem limite)', '<input {id} type="number" step="any" min="0" value="' + Math.round(lag0 * 2) + '">') +
      '<label class="row" style="margin-top:4px;font-size:12px"><input type="checkbox" id="gsCloud" checked> Mapa de calor da nuvem de pares (densidade por distância — independe do lag)</label>' +
      '<button class="btn" id="gsCalc" style="margin-top:6px;width:100%">▶ Calcular direcionais + mapas</button>' +
      '<label class="row" style="margin-top:6px;font-size:12px"><input type="checkbox" id="gsSearchDip" checked> Busca inclui mergulhos (−60° a 60°)</label>' +
      gsInput('gsAutoType', 'Estrutura da busca', '<select {id} class="mini-sel" style="width:100%;padding:5px"><option value="sph">Esférico</option><option value="exp">Exponencial</option></select>') +
      '<button class="ghost" id="gsAutoBtn" style="margin-top:6px;width:100%">🤖 Buscar eixos automaticamente (usa a pepita da etapa ①)</button>' +
      gsSec('Modelo') + '<span class="note">patamar = variância ' + gsFmt(s.var, 5) + '</span>' +
      gsInput('gsC0', 'Efeito pepita C0', '<input {id} type="number" step="any" min="0" value="' + M.c0.toPrecision(4) + '">') + '<div id="gsStBox"></div>' +
      '<div style="display:flex;gap:6px;margin-top:6px"><button class="ghost" id="gsStAdd" style="flex:1;margin:0">＋ Estrutura</button><button class="ghost" id="gsStDel" style="flex:1;margin:0">－ Estrutura</button></div>' +
      '<button class="btn" id="gsFitBtn" style="margin-top:8px;width:100%">✦ Ajustar alcances / contribuições</button>' +
      '<label class="row" style="margin-top:4px;font-size:12px"><input type="checkbox" id="gsFixC0" checked> Manter C0 fixo no ajuste</label>' +
      '<button class="ghost" id="gsExp" style="margin-top:8px;width:100%">⤓ Exportar modelo (TXT + GSLIB + JSON)</button><button class="ghost" id="gsExpCsv" style="margin-top:6px;width:100%">⤓ Variogramas experimentais (CSV)</button><button class="ghost" id="gsVPng" style="margin-top:6px;width:100%">⤓ PNG (todos os cartões)</button>';
    view.innerHTML = '<div id="gsVInfo" class="note" style="margin:0 0 8px">① Desenvolva o omni (ou downhole) para achar a pepita e trave-o. ② Leia a tendência nos três mapas e clique na faixa azul. ③ Ajuste o lag dos direcionais — o mapa de calor mostra a nuvem de pares sem depender do lag.</div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-start">' + gsCard('gsV_omni', '① Omnidirecional / downhole — pepita', 460, 300) + gsCard('gsScan', 'Busca automática — alcance por direção', 300, 300) + '</div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px">' + gsCard('gsMap1', '② Plano maior / semi-maior', 300, 300, 'Clique para levar o eixo maior a essa direção') + gsCard('gsMap2', '② Plano maior / menor (tendência de mergulho)', 300, 300, 'Clique para levar o eixo maior a essa direção') + gsCard('gsMap3', '② Plano semi-maior / menor (⟂ ao maior)', 300, 300, 'Clique para girar o semi-maior') + '</div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px">' + ['major', 'semi', 'minor'].map(function (k) { return gsCard('gsV_' + k, '③ ' + GS_LBL[k], 440, 300, null, k); }).join('') + '</div>' +
      '<pre id="gsVFormula" style="font:11px var(--mono);color:var(--dim);white-space:pre-wrap;margin-top:8px"></pre>';
    var CV = {}; ['gsV_omni', 'gsScan', 'gsMap1', 'gsMap2', 'gsMap3', 'gsV_major', 'gsV_semi', 'gsV_minor'].forEach(function (id) { CV[id] = $(id); });
    function renderSt() {
      $('gsStBox').innerHTML = M.st.map(function (st, i) { return '<div style="border:1px solid var(--line-soft);border-radius:6px;padding:5px;margin-top:5px"><div style="display:flex;gap:4px;align-items:center"><span style="color:var(--dim);font-size:11px">Est. ' + (i + 1) + '</span><select class="mini-sel gsStType" data-i="' + i + '" style="flex:1;padding:4px"><option value="sph"' + (st.type === 'sph' ? ' selected' : '') + '>Esférico</option><option value="exp"' + (st.type === 'exp' ? ' selected' : '') + '>Exponencial</option><option value="gau"' + (st.type === 'gau' ? ' selected' : '') + '>Gaussiano</option></select><input class="gsStC" data-i="' + i + '" type="number" step="any" min="0" value="' + (+st.c).toPrecision(4) + '" title="Contribuição C" style="width:70px;padding:4px"></div><div class="params2" style="margin-top:4px"><input class="gsStA" data-i="' + i + '" data-k="a1" type="number" step="any" min="0.1" value="' + (+st.a1).toFixed(1) + '" title="Alcance eixo maior" style="padding:4px"><input class="gsStA" data-i="' + i + '" data-k="a2" type="number" step="any" min="0.1" value="' + (+st.a2).toFixed(1) + '" title="Alcance semi-maior" style="padding:4px"></div><input class="gsStA" data-i="' + i + '" data-k="a3" type="number" step="any" min="0.1" value="' + (+st.a3).toFixed(1) + '" title="Alcance menor" style="margin-top:4px;padding:4px;width:100%"><div style="font-size:10px;color:var(--dim)">C · alcances maior / semi-maior / menor (m)</div></div>'; }).join('');
      $('gsStBox').querySelectorAll('.gsStType').forEach(function (e) { e.addEventListener('change', function () { M.st[+e.getAttribute('data-i')].type = e.value; draw(); }); });
      $('gsStBox').querySelectorAll('.gsStC').forEach(function (e) { e.addEventListener('input', function () { M.st[+e.getAttribute('data-i')].c = +e.value || 0; draw(); }); });
      $('gsStBox').querySelectorAll('.gsStA').forEach(function (e) { e.addEventListener('input', function () { M.st[+e.getAttribute('data-i')][e.getAttribute('data-k')] = +e.value || 1; draw(); }); });
    }
    function PP() { var log = $('gsVLog').checked; if (!V.PP || V.PPlog !== log) { V.PP = log ? gsSamples(L, col, { noNeg: noNeg, log: true }) : P; V.PPlog = log; V.variance = gsStats(V.PP.v).var; } gsState.P = V.PP; return V.PP; }
    function params() { return { lag: +$('gsLag').value, ltol: +$('gsLtol').value / 100, nlags: +$('gsNlag').value, atol: +$('gsAtol').value, band: parseFloat($('gsBand').value) || Infinity, mapMax: +$('gsMapMax').value, mapAz: Math.max(8, +$('gsMapAz').value || 36), mapZ: +$('gsMapZ').value || 0, cloud: $('gsCloud').checked, olag: +$('gsOLag').value, onlags: +$('gsONlag').value, oltol: +$('gsOLtol').value / 100, ocloud: $('gsOCloud').checked, mode: (ctl.querySelector('input[name=gsNugMode]:checked') || {}).value || 'omni' }; }
    function setAngles(a1, a2, a3) {
      M.ang1 = Math.round(a1 * 10) / 10; M.ang2 = Math.round(a2 * 10) / 10; M.ang3 = Math.round(a3 * 10) / 10;
      $('gsAz').value = Math.round(M.ang1); $('gsAzV').textContent = M.ang1 + '°'; $('gsDip').value = Math.round(M.ang2); $('gsDipV').textContent = M.ang2 + '°'; $('gsRake').value = Math.round(M.ang3); $('gsRakeV').textContent = M.ang3 + '°';
    }
    function cloudOpts(lag, nlags, variance) { return { nh: 80, ng: 50, hmax: lag * nlags * 1.05, gmax: variance * 1.6 }; }
    function syncC0() { var t = M.c0.toPrecision(4); $('gsC0').value = t; $('gsOC0N').value = t; $('gsOC0').value = M.c0; $('gsOC0V').textContent = (V.variance ? (100 * M.c0 / V.variance).toFixed(0) + '% da variância' : ''); }
    function manualC0(val) {
      if (!(val >= 0)) val = 0; M.c0 = val; syncC0();
      if (V.omni) { var cc = Math.max(V.omni.variance - val, 1e-9), fr = gsFitRange(V.omni.E, val, cc, 'sph', V.omni.lag / 2, V.omni.lag * V.omni.nlags * 3), fit = { c0: val, c: cc, a: fr.a, sse: fr.sse, type: 'sph', fixed: true, closed: true }; V.omni.fit = fit; $('gsONote').innerHTML = (V.omni.mode === 'dh' ? 'Downhole' : 'Omni 90°') + ': ' + V.omni.pairs + ' pares · <b>C0 = ' + val.toFixed(5) + ' (manual)</b>, C = ' + fit.c.toFixed(5) + ' (patamar fechado na variância), a = ' + fit.a.toFixed(1) + ' m · C0 foi para o modelo e as estruturas foram reescaladas para fechar.'; drawOmni(); }
      var tot = M.st.reduce(function (q, st) { return q + (+st.c || 0); }, 0), alvo = Math.max((V.variance || s.var) - val, 1e-9); if (tot > 0) M.st.forEach(function (st) { st.c = st.c * alvo / tot; }); else if (M.st.length) M.st[0].c = alvo; renderSt();
      ['major', 'semi', 'minor'].forEach(function (k) { drawV(CV['gsV_' + k], k); }); $('gsVFormula').textContent = gsExportModel(M, gsState.var).text;
    }
    function calcOmni(force) {
      if (V.locked && !force) return;
      var p = params(), Q = PP(), t0 = performance.now(), E;
      if (p.mode === 'dh') E = gsVariogramDownhole(Q, p.olag, p.onlags, p.oltol, { cloud: p.ocloud ? cloudOpts(p.olag, p.onlags, V.variance) : null });
      else E = gsVariograms(Q, p.olag, p.onlags, p.oltol, [{ az: 0, dip: 0, atol: 90 }], { cloud: p.ocloud ? cloudOpts(p.olag, p.onlags, V.variance) : null })[0];
      var fit = gsFitOmni(E, V.variance, 'sph'), pairs = E.n.reduce(function (a, b) { return a + b; }, 0);
      V.omni = { E: E, fit: fit, mode: p.mode, lag: p.olag, nlags: p.onlags, variance: V.variance, pairs: pairs, ms: performance.now() - t0 };
      M.c0 = Math.max(0, Math.min(fit.c0, 0.95 * V.variance)); syncC0();
      $('gsONote').innerHTML = (p.mode === 'dh' ? 'Downhole' : 'Omni 90°') + ': ' + pairs + ' pares · ajuste ' + gsStName(fit.type) + ' — <b>C0 = ' + fit.c0.toFixed(5) + '</b> (' + (100 * fit.c0 / V.variance).toFixed(0) + '% da variância), C = ' + fit.c.toFixed(5) + ', a = ' + fit.a.toFixed(1) + ' m · C0 foi para o modelo.';
      drawOmni();
    }
    function calcDir() {
      var p = params(), Q = PP(), ax = gsAxes(M.ang1, M.ang2, M.ang3), t0 = performance.now();
      var dM = gsAzDip(ax.major), dS = gsAzDip(ax.semi), dm = gsAzDip(ax.minor);
      var keys = ['major', 'semi', 'minor'], dd = { major: dM, semi: dS, minor: dm }, todo = keys.filter(function (k) { return !(V.dir[k] && V.dir[k].locked); });
      if (todo.length) { var E = gsVariograms(Q, p.lag, p.nlags, p.ltol, todo.map(function (k) { return { az: dd[k].az, dip: dd[k].dip, atol: p.atol, band: p.band }; }), { cloud: p.cloud ? cloudOpts(p.lag, p.nlags, V.variance) : null }); todo.forEach(function (k, i) { V.dir[k] = { E: E[i], d: dd[k], lag: p.lag, nlags: p.nlags, atol: p.atol, ltol: p.ltol, band: p.band, locked: false }; }); }
      gsState.exp = { omni: V.omni ? V.omni.E : null, major: V.dir.major.E, semi: V.dir.semi.E, minor: V.dir.minor.E, variance: V.variance, lag: p.lag, log: V.PPlog, dirs: { major: V.dir.major.d, semi: V.dir.semi.d, minor: V.dir.minor.d } };
      var nl = 15, mlag = p.mapMax / nl;
      gsState.map1 = gsVarioMapPlane(Q, mlag, nl, p.mapAz, p.mapZ, ax.major, gsNeg(ax.semi));
      gsState.map2 = gsVarioMapPlane(Q, mlag, nl, p.mapAz, p.mapZ, ax.minor, ax.major);
      gsState.map3 = gsVarioMapPlane(Q, mlag, nl, p.mapAz, p.mapZ, ax.minor, gsNeg(ax.semi));
      $('gsVInfo').textContent = 'n = ' + Q.n + (V.PPlog ? ' (log)' : '') + ' · ' + (performance.now() - t0).toFixed(0) + ' ms · eixo maior az ' + dM.az + '°/' + dM.dip + '°, semi-maior az ' + dS.az + '°/' + dS.dip + '°, menor az ' + dm.az + '°/' + dm.dip + '° · pares por lag (maior): ' + V.dir.major.E.n.slice(0, 6).join(', ') + '…' + (V.omni ? '' : ' · ① omni ainda não desenvolvido') + (todo.length < 3 ? ' · travados: ' + keys.filter(function (k) { return V.dir[k].locked; }).map(function (k) { return GS_LBL[k].toLowerCase(); }).join(', ') : '');
      draw();
    }
    function schedule(which) { if (!$('gsAuto').checked) return; clearTimeout(tm[which]); tm[which] = setTimeout(which === 'omni' ? calcOmni : calcDir, 180); }
    function drawMap(cv, mp, upLbl, rightLbl, aUp, aRight) {
      var c = cv.getContext('2d'), W = cv.width, cx = W / 2, cy = W / 2, R = W / 2 - 26; c.fillStyle = '#fff'; c.fillRect(0, 0, W, W); c.font = '11px Signika, sans-serif';
      if (!mp) { c.fillStyle = '#556'; c.textAlign = 'center'; c.fillText('clique em Calcular', cx, cy); return; }
      var ref = Math.max(V.variance * 1.5, 1e-12), img = c.createImageData(W, W), px = img.data, sw = 180 / mp.naz, rk = R / mp.nlags;
      var gs = new Array(mp.naz * mp.nlags), sm = $('gsMapSmooth').checked;
      for (var a = 0; a < mp.naz; a++) for (var k = 0; k < mp.nlags; k++) { if (!sm) { gs[a * mp.nlags + k] = mp.g[a * mp.nlags + k]; continue; } var acc = 0, wacc = 0; for (var da = -1; da <= 1; da++) for (var dk = -1; dk <= 1; dk++) { var kk = k + dk; if (kk < 0 || kk >= mp.nlags) continue; var ii = (((a + da) % mp.naz) + mp.naz) % mp.naz * mp.nlags + kk, wgt = (da === 0 && dk === 0 ? 2 : 1) * mp.n[ii]; if (mp.g[ii] == null || !wgt) continue; acc += mp.g[ii] * wgt; wacc += wgt; } gs[a * mp.nlags + k] = wacc ? acc / wacc : null; }
      function gAt(a, k) { a = ((a % mp.naz) + mp.naz) % mp.naz; if (k < 0) k = 0; if (k >= mp.nlags) return null; return gs[a * mp.nlags + k]; }
      for (var yy = 0; yy < W; yy++) for (var xx = 0; xx < W; xx++) {
        var dx = xx + 0.5 - cx, dy = yy + 0.5 - cy, rr = Math.sqrt(dx * dx + dy * dy); if (rr > R) continue;
        var ang = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 180, fa = ang / sw - 0.5, fk = rr / rk - 0.5, a0 = Math.floor(fa), k0 = Math.floor(fk), ta = fa - a0, tk = fk - k0, sum = 0, wsum = 0;
        [[a0, k0, (1 - ta) * (1 - tk)], [a0 + 1, k0, ta * (1 - tk)], [a0, k0 + 1, (1 - ta) * tk], [a0 + 1, k0 + 1, ta * tk]].forEach(function (q) { var g = gAt(q[0], q[1]); if (g == null || q[2] <= 0) return; sum += g * q[2]; wsum += q[2]; });
        var o = (yy * W + xx) * 4;
        if (!wsum) { px[o] = 238; px[o + 1] = 240; px[o + 2] = 243; px[o + 3] = 255; continue; }
        var rgb = gsHeat(Math.min(sum / wsum / ref, 1)); px[o] = rgb[0]; px[o + 1] = rgb[1]; px[o + 2] = rgb[2]; px[o + 3] = 255;
      }
      c.putImageData(img, 0, 0);
      c.strokeStyle = '#cfd6df'; c.lineWidth = 1; for (var q = 1; q <= 4; q++) { c.beginPath(); c.arc(cx, cy, R * q / 4, 0, 6.283); c.stroke(); }
      var sc = R / (mp.nlags * mp.lag);
      if (aUp > 0 && aRight > 0) { c.strokeStyle = '#111'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(cx, cy, Math.min(aRight * sc, R * 1.4), Math.min(aUp * sc, R * 1.4), 0, 0, 6.283); c.stroke(); }
      c.strokeStyle = '#111'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx, cy - R); c.lineTo(cx, cy + R); c.stroke();
      c.strokeStyle = '#444'; c.lineWidth = 1; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(cx - R, cy); c.lineTo(cx + R, cy); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#111'; c.textAlign = 'center'; c.fillText(upLbl, cx, 11); c.textAlign = 'right'; c.fillText(rightLbl, cx + R + 22, cy - 5);
      c.fillStyle = '#556'; c.font = '10px Signika, sans-serif'; c.textAlign = 'left'; c.fillText('raio ' + (mp.nlags * mp.lag).toFixed(0) + ' m (anéis de ' + (mp.nlags * mp.lag / 4).toFixed(0) + ' m) · azul = γ baixo · elipse = alcances da est. 1', 4, W - 4);
    }
    function drawScan(cv) {
      var c = cv.getContext('2d'), W = cv.width, H = cv.height, S = gsState.scan; c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.font = '11px Signika, sans-serif'; c.textAlign = 'center';
      if (!S) { c.fillStyle = '#556'; c.fillText('rode a busca automática (etapa ③)', W / 2, H / 2); return; }
      var pad = { l: 40, r: 10, t: 16, b: 30 }, dips = [], azs = [], coarse = S.scan.filter(function (r) { return !r.fine; }); coarse.forEach(function (r) { if (dips.indexOf(r.dip) < 0) dips.push(r.dip); if (azs.indexOf(r.az) < 0) azs.push(r.az); }); dips.sort(function (a, b) { return a - b; }); azs.sort(function (a, b) { return a - b; });
      var amax = 0; coarse.forEach(function (r) { if (r.a != null && r.a > amax) amax = r.a; });
      var cw = (W - pad.l - pad.r) / azs.length, ch = (H - pad.t - pad.b) / dips.length;
      coarse.forEach(function (r) { var ix = azs.indexOf(r.az), iy = dips.length - 1 - dips.indexOf(r.dip); if (r.a == null) { c.fillStyle = '#eee'; } else { var t = r.a / amax; c.fillStyle = 'hsl(' + (240 * t) + ',80%,' + (60 - 18 * t) + '%)'; } c.fillRect(pad.l + ix * cw, pad.t + iy * ch, cw + 0.5, ch + 0.5); });
      var bx = pad.l + (S.best.az / 180 * azs.length + 0.5 * (S.best.fine ? 0 : 1)) * cw, by = pad.t + ((dips.length > 1 ? (dips[dips.length - 1] - S.best.dip) / (dips[dips.length - 1] - dips[0]) * (dips.length - 1) : 0) + 0.5) * ch; c.strokeStyle = '#111'; c.lineWidth = 2; c.beginPath(); c.arc(bx, by, Math.min(cw, ch) * 0.45, 0, 6.283); c.stroke();
      c.fillStyle = '#111'; c.textAlign = 'center'; azs.forEach(function (az, i) { if (i % 3 === 0) c.fillText(az + '°', pad.l + (i + 0.5) * cw, H - pad.b + 12); }); c.fillText('azimute', (pad.l + W - pad.r) / 2, H - 4);
      c.textAlign = 'right'; dips.forEach(function (d, i) { c.fillText(d + '°', pad.l - 4, pad.t + (dips.length - 1 - i + 0.5) * ch + 4); });
      c.save(); c.translate(10, (pad.t + H - pad.b) / 2); c.rotate(-Math.PI / 2); c.textAlign = 'center'; c.fillText('mergulho', 0, 0); c.restore();
      c.fillStyle = '#556'; c.font = '10px Signika, sans-serif'; c.textAlign = 'left'; c.fillText('azul = maior alcance · ○ eixo maior escolhido', pad.l, pad.t - 4);
    }
    function drawCloud(c, A, cloud, gm, hmax) {
      if (!cloud) return; var cw = (A.X(cloud.hmax) - A.X(0)) / cloud.nh, chh = (A.Y(0) - A.Y(cloud.gmax)) / cloud.ng;
      for (var ih = 0; ih < cloud.nh; ih++) { var mx = 0, ig; for (ig = 0; ig < cloud.ng; ig++) if (cloud.c[ih * cloud.ng + ig] > mx) mx = cloud.c[ih * cloud.ng + ig]; if (!mx) continue; var lmx = Math.log1p(mx);
      for (ig = 0; ig < cloud.ng; ig++) { var n = cloud.c[ih * cloud.ng + ig]; if (!n) continue; var t = Math.log1p(n) / lmx; c.fillStyle = 'rgba(' + Math.round(30 + 40 * (1 - t)) + ',' + Math.round(90 + 110 * (1 - t)) + ',' + Math.round(200 + 40 * (1 - t)) + ',' + (0.12 + 0.75 * t).toFixed(2) + ')'; c.fillRect(A.X(ih * cloud.hmax / cloud.nh), A.Y((ig + 1) * cloud.gmax / cloud.ng), cw + 0.6, chh + 0.6); } }
    }
    function drawOmni() {
      var cv = CV.gsV_omni, c = cv.getContext('2d'), O = V.omni, W = cv.width, H = cv.height, pad = { l: 56, r: 14, t: 16, b: 36 };
      var hmax = O ? O.lag * O.nlags * 1.05 : lag0 * 15, gm = (O ? O.variance : s.var) * 1.6, A = gsAxes2D(c, W, H, pad, [0, hmax], [0, gm], 'h (m)', 'γ(h)', false);
      if (!O) { c.fillStyle = '#556'; c.textAlign = 'center'; c.fillText('clique em “Desenvolver o omni”', W / 2, H / 2); $('gsV_omniSub').textContent = ''; return; }
      if (O.E.cloud) drawCloud(c, A, O.E.cloud, gm, hmax);
      c.strokeStyle = '#888'; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(pad.l, A.Y(O.variance)); c.lineTo(W - pad.r, A.Y(O.variance)); c.stroke(); c.setLineDash([]); c.fillStyle = '#666'; c.textAlign = 'right'; c.font = '10px Signika, sans-serif'; c.fillText('variância ' + gsFmt(O.variance, 4), W - pad.r - 2, A.Y(O.variance) - 3);
      var f = O.fit; c.strokeStyle = GS_COL.omni; c.lineWidth = 2; c.beginPath(); for (var h = 0; h <= hmax; h += hmax / 120) { var y = A.Y(Math.min(f.c0 + f.c * gsStruct(f.type, h / f.a), gm)); if (h === 0) c.moveTo(A.X(h), y); else c.lineTo(A.X(h), y); } c.stroke(); c.lineWidth = 1;
      c.fillStyle = '#e0561f'; c.beginPath(); c.arc(A.X(0), A.Y(Math.min(f.c0, gm)), 4, 0, 6.283); c.fill(); c.textAlign = 'left'; c.font = '10px Signika, sans-serif'; c.fillText('C0 ' + f.c0.toFixed(4), A.X(0) + 6, A.Y(f.c0) - 6);
      var pairs = 0; for (var k = 0; k < O.E.h.length; k++) { if (O.E.g[k] == null) continue; pairs += O.E.n[k]; var px = A.X(O.E.h[k]), py = A.Y(Math.min(O.E.g[k], gm)); c.fillStyle = GS_COL.omni; c.beginPath(); c.arc(px, py, 3.5, 0, 6.283); c.fill(); c.fillStyle = '#334'; c.font = '9px Signika, sans-serif'; c.textAlign = 'center'; c.fillText(O.E.n[k], px, py - 7); }
      $('gsV_omniSub').textContent = (O.mode === 'dh' ? 'downhole (pares do mesmo furo)' : 'omnidirecional, tolerância 90°') + ' · lag ' + O.lag + ' m · ' + pairs + ' pares\nγ(h) = ' + f.c0.toFixed(4) + ' + ' + f.c.toFixed(4) + '·' + gsStName(f.type) + '(h / ' + f.a.toFixed(1) + ')';
    }
    function drawV(cv, key) {
      var c = cv.getContext('2d'), E = gsState.exp, W = cv.width, H = cv.height, pad = { l: 56, r: 14, t: 16, b: 36 };
      var Dk = V.dir[key], hmax = Dk ? Dk.lag * Dk.nlags * 1.05 : (M.st[0].a1 * 1.5), gm = (E ? E.variance : s.var) * 1.6;
      var A = gsAxes2D(c, W, H, pad, [0, hmax], [0, gm], 'h (m)', 'γ(h)', false), colr = GS_COL[key], X = E && E[key];
      if (X && X.cloud) drawCloud(c, A, X.cloud, gm, hmax);
      if (E) { c.strokeStyle = '#888'; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(pad.l, A.Y(E.variance)); c.lineTo(W - pad.r, A.Y(E.variance)); c.stroke(); c.setLineDash([]); c.fillStyle = '#666'; c.textAlign = 'right'; c.font = '10px Signika, sans-serif'; c.fillText('variância ' + gsFmt(E.variance, 4), W - pad.r - 2, A.Y(E.variance) - 3); }
      c.strokeStyle = colr; c.lineWidth = 2; c.beginPath(); for (var h = 0; h <= hmax; h += hmax / 120) { var y = A.Y(Math.min(gsModelAlong(M, key, h), gm)); if (h === 0) c.moveTo(A.X(h), y); else c.lineTo(A.X(h), y); } c.stroke(); c.lineWidth = 1;
      var pairs = 0;
      if (X) { for (var k = 0; k < X.h.length; k++) { if (X.g[k] == null) continue; pairs += X.n[k]; var px = A.X(X.h[k]), py = A.Y(Math.min(X.g[k], gm)); c.fillStyle = colr; c.beginPath(); c.arc(px, py, 3.5, 0, 6.283); c.fill(); c.fillStyle = '#334'; c.font = '9px Signika, sans-serif'; c.textAlign = 'center'; c.fillText(X.n[k], px, py - 7); } }
      var d = Dk && Dk.d; $(cv.id + 'Sub').textContent = (d ? 'az ' + d.az + '° / mergulho ' + d.dip + '° · lag ' + Dk.lag + ' m × ' + Dk.nlags + ' · tol. ' + Dk.atol + '° · ' + pairs + ' pares' : 'sem cálculo') + '\n' + gsEqAlong(M, key);
    }
    function draw() {
      var st1 = M.st[0] || { a1: 0, a2: 0, a3: 0 };
      drawOmni(); drawMap(CV.gsMap1, gsState.map1, 'eixo maior', 'semi-maior', st1.a1, st1.a2); drawMap(CV.gsMap2, gsState.map2, 'eixo menor', 'eixo maior', st1.a3, st1.a1); drawMap(CV.gsMap3, gsState.map3, 'eixo menor', 'semi-maior', st1.a3, st1.a2); drawScan(CV.gsScan);
      ['major', 'semi', 'minor'].forEach(function (k) { drawV(CV['gsV_' + k], k); });
      $('gsMap1Sub').textContent = 'maior na vertical, semi-maior na horizontal · az ' + M.ang1 + '°, mergulho ' + M.ang2 + '°';
      $('gsMap2Sub').textContent = 'menor na vertical, maior na horizontal — mostra a tendência de mergulho';
      $('gsMap3Sub').textContent = 'seção ⟂ ao eixo maior · giro (rake) ' + M.ang3 + '°';
      $('gsVFormula').textContent = gsExportModel(M, gsState.var).text;
    }
    function clickAngle(cv, ev) { var r = cv.getBoundingClientRect(), x = (ev.clientX - r.left) * cv.width / r.width - cv.width / 2, y = (ev.clientY - r.top) * cv.height / r.height - cv.height / 2; return Math.atan2(x, -y); }
    function anyLocked() { var l = ['major', 'semi', 'minor'].filter(function (k) { return V.dir[k] && V.dir[k].locked; }); if (l.length) setFileNote('Eixo(s) travado(s): ' + l.map(function (k) { return GS_LBL[k].toLowerCase(); }).join(', ') + ' — mantêm a direção e o lag com que foram calculados; destrave para acompanhar.', 'warn'); }
    function moveMajor(d, keepVec) { anyLocked(); var ad = gsAzDip(d), newMajor = gsDirVec(ad.az, ad.dip), newSemi = gsCross(keepVec, newMajor); setAngles(ad.az, gsAng2(ad.dip), gsSolveRake(ad.az, gsAng2(ad.dip), newSemi)); calcDir(); }
    CV.gsMap1.addEventListener('click', function (ev) { var th = clickAngle(CV.gsMap1, ev), ax = gsAxes(M.ang1, M.ang2, M.ang3), u = ax.major, r = gsNeg(ax.semi); moveMajor([Math.cos(th) * u[0] + Math.sin(th) * r[0], Math.cos(th) * u[1] + Math.sin(th) * r[1], Math.cos(th) * u[2] + Math.sin(th) * r[2]], ax.minor); });
    CV.gsMap2.addEventListener('click', function (ev) { var th = clickAngle(CV.gsMap2, ev), ax = gsAxes(M.ang1, M.ang2, M.ang3), u = ax.minor, r = ax.major, d = [Math.cos(th) * u[0] + Math.sin(th) * r[0], Math.cos(th) * u[1] + Math.sin(th) * r[1], Math.cos(th) * u[2] + Math.sin(th) * r[2]], ad = gsAzDip(d), ang2 = gsAng2(ad.dip); setAngles(ad.az, ang2, gsSolveRake(ad.az, ang2, ax.semi)); calcDir(); });
    CV.gsMap3.addEventListener('click', function (ev) { var th = clickAngle(CV.gsMap3, ev), ax = gsAxes(M.ang1, M.ang2, M.ang3), u = ax.minor, r = gsNeg(ax.semi), d = [Math.cos(th) * u[0] + Math.sin(th) * r[0], Math.cos(th) * u[1] + Math.sin(th) * r[1], Math.cos(th) * u[2] + Math.sin(th) * r[2]]; setAngles(M.ang1, M.ang2, gsSolveRake(M.ang1, M.ang2, d)); calcDir(); });
    ['gsOLag', 'gsONlag', 'gsOLtol'].forEach(function (id) { gsBindRange(id, id === 'gsOLag' ? ' m' : id === 'gsOLtol' ? '%' : '', function () { schedule('omni'); }); });
    ctl.querySelectorAll('input[name=gsNugMode]').forEach(function (e) { e.addEventListener('change', function () { var dh = e.value === 'dh' && e.checked, lg = dh && dhLag > 0 && dhLag < ext / 4 ? Math.round(dhLag * 10) / 10 : lag0; $('gsOLag').value = lg; $('gsOLagV').textContent = lg + ' m'; if (V.locked) return; calcOmni(); }); }); $('gsOCloud').addEventListener('change', function () { if (!V.locked) calcOmni(); });
    $('gsOmniBtn').addEventListener('click', function () { calcOmni(true); });
    view.querySelectorAll('.gsLock').forEach(function (b) { var k = b.getAttribute('data-k'); function sync() { var on = V.dir[k] && V.dir[k].locked; b.textContent = on ? '🔒 Travado' : '🔓 Travar'; b.style.color = on ? 'var(--accent)' : ''; } b.addEventListener('click', function () { if (!V.dir[k]) calcDir(); if (!V.dir[k]) return; V.dir[k].locked = !V.dir[k].locked; sync(); if (!V.dir[k].locked) calcDir(); }); sync(); });
    $('gsOLock').addEventListener('click', function () { V.locked = !V.locked; $('gsOLock').textContent = V.locked ? '🔒 Travado' : '🔓 Travar'; $('gsOLock').style.color = V.locked ? 'var(--accent)' : ''; $('gsOLock').title = V.locked ? 'O omni não recalcula mais ao mexer nas barras (o gráfico sai limpo no PNG)' : 'Travar o omni depois de achar a pepita'; });
    ['gsLag', 'gsLtol', 'gsNlag', 'gsAtol', 'gsMapMax'].forEach(function (id) { gsBindRange(id, id === 'gsLag' || id === 'gsMapMax' ? ' m' : id === 'gsLtol' ? '%' : id === 'gsAtol' ? '°' : '', function () { schedule('dir'); }); });
    ['gsAz', 'gsDip', 'gsRake'].forEach(function (id) { gsBindRange(id, '°', function () { M.ang1 = +$('gsAz').value; M.ang2 = +$('gsDip').value; M.ang3 = +$('gsRake').value; schedule('dir'); }); });
    ['gsBand', 'gsMapZ', 'gsMapAz', 'gsCloud'].forEach(function (id) { $(id).addEventListener('change', function () { schedule('dir'); }); }); $('gsMapSmooth').addEventListener('change', draw);
    $('gsVLog').addEventListener('change', function () { V.locked = false; $('gsOLock').textContent = '🔓 Travar'; ['major', 'semi', 'minor'].forEach(function (k) { if (V.dir[k]) V.dir[k].locked = false; }); view.querySelectorAll('.gsLock').forEach(function (b) { b.textContent = '🔓 Travar'; b.style.color = ''; }); calcOmni(); calcDir(); });
    $('gsC0').addEventListener('input', function () { manualC0(+$('gsC0').value || 0); });
    $('gsOC0').addEventListener('input', function () { manualC0(+$('gsOC0').value || 0); });
    $('gsOC0N').addEventListener('input', function () { manualC0(+$('gsOC0N').value || 0); });
    $('gsCalc').addEventListener('click', calcDir);
    $('gsAutoBtn').addEventListener('click', function () {
      var p = params(), Q = PP(); $('gsVInfo').textContent = 'Busca automática em andamento…'; $('gsAutoBtn').disabled = true;
      setTimeout(function () {
        var res = null; try { res = gsAutoModel(Q, { lag: p.lag, nlags: p.nlags, ltol: p.ltol, atol: p.atol, band: p.band, searchDip: $('gsSearchDip').checked, type: $('gsAutoType').value, maxN: 6000, c0: V.omni ? M.c0 : null }); } catch (e) { setFileNote('Busca automática falhou: ' + e.message, 'warn'); }
        $('gsAutoBtn').disabled = false;
        if (!res) { $('gsVInfo').textContent = 'Busca automática: pares insuficientes — aumente o lag, a tolerância ou o nº de lags.'; return; }
        gsState.scan = res; ['major', 'semi', 'minor'].forEach(function (k) { if (V.dir[k]) V.dir[k].locked = false; }); view.querySelectorAll('.gsLock').forEach(function (b) { b.textContent = '🔓 Travar'; b.style.color = ''; }); M.c0 = res.c0; M.st = res.st.map(function (q) { return { type: q.type, c: q.c, a1: q.a1, a2: q.a2, a3: q.a3 }; }); setAngles(res.ang1, res.ang2, res.ang3); syncC0(); $('gsFixC0').checked = true; renderSt();
        calcDir();
        var fit = gsFit(gsState.exp, M, { fixNugget: true }); M.st = fit.st; delete M.guess; host.changed(); renderSt(); draw();
        /* No limite da busca o variograma não chegou ao patamar: o número é o teto, não um alcance medido. */
        var cap = p.lag * p.nlags * 3, reach = function (a) { return a >= cap * 0.98 ? 'acima de ' + cap.toFixed(0) + ' m (patamar não atingido)' : a.toFixed(0) + ' m'; };
        var top = res.scan.filter(function (r) { return r.a != null; }).sort(function (a, b) { return b.a - a.a; }).slice(0, 4).map(function (r) { return 'az ' + r.az + '°/' + r.dip + '° (' + (r.a >= cap * 0.98 ? '> ' + cap.toFixed(0) : r.a.toFixed(0)) + ' m)'; }).join(', ');
        $('gsVInfo').textContent = 'Busca automática (' + res.n + ' amostras, ' + res.ms.toFixed(0) + ' ms): pepita C0 = ' + res.c0.toFixed(5) + (V.omni ? ' (da etapa ①)' : ' (ajustada no omni)') + ' · eixo maior az ' + res.ang1 + '°/' + gsAng2(res.ang2) + '° alcance ' + reach(res.best.a) + ' · semi-maior ' + (res.semi ? reach(res.semi.a) : '—') + ' (giro ' + res.ang3 + '°) · menor ' + (res.minorFit.a > res.st[0].a3 * 1.001 ? 'limitado ao semi-maior, ' : '') + reach(res.st[0].a3) + ' · alcances do modelo após o ajuste: ' + M.st[0].a1.toFixed(0) + ' / ' + M.st[0].a2.toFixed(0) + ' / ' + M.st[0].a3.toFixed(0) + ' m · direções mais contínuas: ' + top + ' · ajuste final SSE ' + fit.sse.toExponential(2);
        var open = res.best.a >= cap * 0.98; setFileNote(open ? 'Busca automática concluída, mas o eixo maior não atinge o patamar dentro da distância analisada: aumente o lag ou confira a direção antes de estimar.' : 'Busca automática concluída — confira os cartões e refine à mão se precisar.', open ? 'warn' : 'ok');
      }, 30);
    });
    $('gsStAdd').addEventListener('click', function () { if (M.st.length >= 3) return; var l = M.st[M.st.length - 1]; M.st.push({ type: 'sph', c: l.c / 2, a1: l.a1 * 2, a2: l.a2 * 2, a3: l.a3 * 2 }); renderSt(); draw(); });
    $('gsStDel').addEventListener('click', function () { if (M.st.length > 1) { M.st.pop(); renderSt(); draw(); } });
    $('gsFitBtn').addEventListener('click', function () { if (!gsState.exp) { setFileNote('Calcule os variogramas antes do ajuste.', 'warn'); return; } var fit = gsFit(gsState.exp, M, { fixNugget: $('gsFixC0').checked }); M.c0 = fit.c0; M.st = fit.st; delete M.guess; syncC0(); if (V.omni && !$('gsFixC0').checked) { V.omni.fit = gsFitOmni(V.omni.E, V.omni.variance, 'sph', M.c0); } renderSt(); draw(); setFileNote('Ajuste concluído (SSE ponderado ' + fit.sse.toExponential(2) + ') — refine à mão se precisar.', 'ok'); });
    $('gsExp').addEventListener('click', function () { var ex = gsExportModel(M, gsState.var + (V.PPlog ? ' (log)' : '')); gsSaveText(ex.text + '\n\n--- GSLIB (kt3d) ---\n' + ex.gslib + '\n\n--- JSON ---\n' + ex.json, projectSlug() + '_variograma_' + surpacSlug(gsState.var) + '.txt', 'text/plain', '.txt'); gsCopy(ex.text); });
    $('gsExpCsv').addEventListener('click', function () { var E = gsState.exp; if (!E) return; var t = 'direcao;azimute;mergulho;lag_m;n_lag;h_medio;gamma;pares\n'; ['omni', 'major', 'semi', 'minor'].forEach(function (k) { if (!E[k]) return; var d = k === 'omni' ? { az: '', dip: '' } : E.dirs[k], lg = k === 'omni' ? (V.omni ? V.omni.lag : '') : (V.dir[k] ? V.dir[k].lag : ''); E[k].h.forEach(function (h, i) { if (h != null) t += (k === 'omni' && V.omni && V.omni.mode === 'dh' ? 'downhole' : k) + ';' + d.az + ';' + d.dip + ';' + String(lg).replace('.', ',') + ';' + (i + 1) + ';' + String(h.toFixed(3)).replace('.', ',') + ';' + String(E[k].g[i].toFixed(6)).replace('.', ',') + ';' + E[k].n[i] + '\n'; }); }); gsSaveText(t, projectSlug() + '_variogramas_' + surpacSlug(gsState.var) + '.csv', 'text/csv', '.csv'); });
    view.querySelectorAll('.gsPng').forEach(function (b) { b.addEventListener('click', function () { gsSavePng($(b.getAttribute('data-cv')), projectSlug() + '_' + b.getAttribute('data-cv').replace('gs', 'variograma_').toLowerCase() + '_' + surpacSlug(gsState.var) + '.png'); }); });
    $('gsVPng').addEventListener('click', function () { var rows = [[CV.gsV_omni, CV.gsScan], [CV.gsMap1, CV.gsMap2, CV.gsMap3], [CV.gsV_major, CV.gsV_semi, CV.gsV_minor]], HD = 20, SUB = 30, rowH = function (r) { return HD + Math.max.apply(null, r.map(function (cv) { return cv.height; })) + SUB + 12; }, out = document.createElement('canvas'); out.width = 3 * 450; out.height = rows.reduce(function (q, r) { return q + rowH(r); }, 0); var c = out.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, out.width, out.height); var y = 0; rows.forEach(function (r) { var x = 0; r.forEach(function (cv) { var card = cv.closest('.gsCard'), t = card ? card.querySelector('b').textContent : '', sub = ($(cv.id + 'Sub') ? $(cv.id + 'Sub').textContent : '').split('\n'); c.fillStyle = '#111'; c.font = 'bold 12px Signika, sans-serif'; c.textAlign = 'left'; c.fillText(t, x + 2, y + 14); c.drawImage(cv, x, y + HD); c.fillStyle = '#334'; c.font = '10px Signika, sans-serif'; sub.forEach(function (ln, li) { c.fillText(ln, x + 2, y + HD + cv.height + 12 + li * 12); }); x += cv.width + 10; }); y += rowH(r); }); gsSavePng(out, projectSlug() + '_variograma_' + surpacSlug(gsState.var) + '.png', 'Variografia — ' + gsState.var + ' (omni, busca, mapas e direcionais)'); });
    renderSt(); if (autoOk) { calcOmni(); calcDir(); } else draw();
  }
  /* --- matriz de correlação (v2.04): histogramas na diagonal, scatterplots abaixo, r acima --- */
  function gsMatrixData(L, cols, opts) {
    opts = opts || {}; var rows = L.rows, map = L.map, vals = cols.map(function () { return []; }), n = 0;
    rows.forEach(function (r) {
      var px = compNum(r[map.x]), py = compNum(r[map.y]), pz = compNum(r[map.z]); if (!isFinite(px) || !isFinite(py) || !isFinite(pz)) return;
      if (!compRowPasses(L, px, py, pz)) return; n++;
      cols.forEach(function (c, i) { var t = compNum(r[c]); if (!isFinite(t) || (opts.noNeg && t < 0)) t = NaN; if (opts.log) t = t > 0 ? Math.log10(t) : NaN; vals[i].push(t); });
    });
    var stats = vals.map(function (v) { return gsStats(Float64Array.from(v.filter(function (t) { return isFinite(t); }))); });
    var R = cols.map(function () { return cols.map(function () { return null; }); });
    for (var i = 0; i < cols.length; i++) for (var j = 0; j < cols.length; j++) { var f = gsScatterFit(vals[j], vals[i]); R[i][j] = { r: f.r, n: f.n, slope: f.slope, intercept: f.intercept }; }
    return { cols: cols, names: cols.map(function (c) { return L.cols[c]; }), vals: vals.map(function (v) { return Float64Array.from(v); }), stats: stats, R: R, n: n };
  }
  function gsCorrColor(r) { if (!isFinite(r)) return '#eee'; var t = Math.abs(r); return r >= 0 ? 'rgba(214,40,57,' + (0.08 + 0.72 * t) + ')' : 'rgba(31,119,180,' + (0.08 + 0.72 * t) + ')'; }
  function gsTabMatrix(L, col, noNeg, ctl, view) {
    var all = gsNumericCols(L), sel = all.slice(0, 8);
    ctl.innerHTML = '<div class="note" style="margin-top:0">Todas as variáveis numéricas, aos pares: <b>diagonal</b> = histograma, <b>abaixo</b> = scatterplot com reta, <b>acima</b> = coeficiente de correlação r (vermelho +, azul −).</div>' +
      '<div id="gsMxVars" style="margin-top:6px;max-height:170px;overflow:auto;border:1px solid var(--line);border-radius:6px;padding:4px">' + all.map(function (c) { return '<label class="row" style="font-size:12px"><input type="checkbox" class="gsMxV" value="' + c + '"' + (sel.indexOf(c) >= 0 ? ' checked' : '') + '> ' + escHtml(L.cols[c]) + '</label>'; }).join('') + '</div>' +
      gsRange('gsMxBins', 'Classes do histograma', 5, 60, 1, 20) + gsRange('gsMxPt', 'Tamanho do ponto', 1, 5, 0.5, 2, ' px') + gsRange('gsMxCell', 'Tamanho da célula', 90, 220, 10, 150, ' px') +
      '<label class="row" style="margin-top:6px;font-size:12px"><input type="checkbox" id="gsMxLog"> Escala log (todas)</label>' +
      '<label class="row" style="margin-top:4px;font-size:12px"><input type="checkbox" id="gsMxReg" checked> Reta de regressão</label>' +
      '<button class="ghost" id="gsMxPng" style="margin-top:10px;width:100%">⤓ PNG</button><button class="ghost" id="gsMxCsv" style="margin-top:6px;width:100%">⤓ Matriz de correlação (CSV)</button>';
    view.innerHTML = '<div id="gsMxInfo" class="note" style="margin:0 0 8px"></div><canvas id="gsCv" style="background:#fff;max-width:100%;border-radius:6px"></canvas>';
    var cv = $('gsCv'), ctx = cv.getContext('2d'), D = null;
    function draw() {
      var cols = Array.prototype.map.call(view.ownerDocument.querySelectorAll('.gsMxV:checked'), function (e) { return +e.value; }); if (cols.length < 1) { $('gsMxInfo').textContent = 'Marque ao menos uma variável.'; return; }
      var log = $('gsMxLog').checked, bins = +$('gsMxBins').value, pt = +$('gsMxPt').value, cell = +$('gsMxCell').value, reg = $('gsMxReg').checked, m = cols.length, lab = 64, W = lab + m * cell, H = lab + m * cell;
      D = gsMatrixData(L, cols, { noNeg: noNeg, log: log }); cv.width = W; cv.height = H; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.font = '11px Signika, sans-serif';
      for (var i = 0; i < m; i++) {
        var yi = lab + i * cell, si = D.stats[i];
        ctx.save(); ctx.translate(12, yi + cell / 2); ctx.rotate(-Math.PI / 2); ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.fillText(D.names[i] + (log ? ' (log10)' : ''), 0, 0); ctx.restore();
        ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.fillText(D.names[i] + (log ? ' (log10)' : ''), lab + i * cell + cell / 2, 14);
        if (si) { ctx.fillStyle = '#556'; ctx.font = '9px Signika, sans-serif'; ctx.fillText('n ' + si.n + ' · μ ' + gsFmt(si.mean, 3) + ' · σ ' + gsFmt(si.sd, 3), lab + i * cell + cell / 2, 26); ctx.font = '11px Signika, sans-serif'; }
        for (var j = 0; j < m; j++) {
          var xj = lab + j * cell, sj = D.stats[j], inner = 8, x0 = xj + inner, y0 = yi + inner, w = cell - 2 * inner, h = cell - 2 * inner;
          ctx.strokeStyle = '#d5dbe3'; ctx.strokeRect(xj + 0.5, yi + 0.5, cell, cell);
          if (!si || !sj) continue;
          if (i === j) {
            var Hh = gsHistogram(D.vals[i], bins, si.min, si.max, false), mx = Math.max.apply(null, Hh.counts) || 1;
            ctx.fillStyle = '#43a9bf'; for (var k = 0; k < bins; k++) { var bh = Hh.counts[k] / mx * h; ctx.fillRect(x0 + k * w / bins + 0.5, y0 + h - bh, w / bins - 1, bh); }
            ctx.fillStyle = '#333'; ctx.textAlign = 'left'; ctx.font = '9px Signika, sans-serif'; ctx.fillText(gsFmt(si.min, 2), x0, y0 + h + 8); ctx.textAlign = 'right'; ctx.fillText(gsFmt(si.max, 2), x0 + w, y0 + h + 8); ctx.font = '11px Signika, sans-serif';
          } else if (i > j) {
            var xs = D.vals[j], ys = D.vals[i], sxr = sj.max - sj.min || 1, syr = si.max - si.min || 1; ctx.fillStyle = 'rgba(31,119,180,.55)';
            for (var q = 0; q < xs.length; q++) { if (!isFinite(xs[q]) || !isFinite(ys[q])) continue; ctx.beginPath(); ctx.arc(x0 + (xs[q] - sj.min) / sxr * w, y0 + h - (ys[q] - si.min) / syr * h, pt, 0, 6.283); ctx.fill(); }
            var F = D.R[i][j]; if (reg && isFinite(F.slope)) { ctx.strokeStyle = '#e0561f'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x0, y0 + h - (F.intercept + F.slope * sj.min - si.min) / syr * h); ctx.lineTo(x0 + w, y0 + h - (F.intercept + F.slope * sj.max - si.min) / syr * h); ctx.stroke(); ctx.lineWidth = 1; }
          } else {
            var r = D.R[i][j].r; ctx.fillStyle = gsCorrColor(r); ctx.fillRect(xj + 1, yi + 1, cell - 1, cell - 1);
            ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.font = 'bold ' + Math.max(12, Math.min(22, cell / 6)) + 'px Signika, sans-serif'; ctx.fillText(isFinite(r) ? r.toFixed(2) : '—', xj + cell / 2, yi + cell / 2 + 6); ctx.font = '9px Signika, sans-serif'; ctx.fillStyle = '#334'; ctx.fillText('n = ' + D.R[i][j].n, xj + cell / 2, yi + cell / 2 + 20); ctx.font = '11px Signika, sans-serif';
          }
        }
      }
      var best = null; for (var a = 0; a < m; a++) for (var b = a + 1; b < m; b++) { var rr = D.R[b][a].r; if (isFinite(rr) && (!best || Math.abs(rr) > Math.abs(best.r))) best = { r: rr, a: D.names[a], b: D.names[b] }; }
      $('gsMxInfo').textContent = m + ' variáveis · ' + D.n + ' amostras' + (log ? ' · log10' : '') + (best ? ' · maior correlação: ' + best.a + ' × ' + best.b + ' (r = ' + best.r.toFixed(3) + ')' : '');
    }
    view.ownerDocument.querySelectorAll('.gsMxV').forEach(function (e) { e.addEventListener('change', draw); }); ['gsMxLog', 'gsMxReg'].forEach(function (id) { $(id).addEventListener('change', draw); });
    ['gsMxBins', 'gsMxPt', 'gsMxCell'].forEach(function (id) { gsBindRange(id, id === 'gsMxBins' ? '' : ' px', draw); });
    $('gsMxPng').addEventListener('click', function () { gsSavePng(cv, projectSlug() + '_matriz_correlacao.png'); });
    $('gsMxCsv').addEventListener('click', function () { if (!D) return; var t = 'variavel;' + D.names.join(';') + '\n'; D.names.forEach(function (nm, i) { t += nm + ';' + D.R[i].map(function (q) { return isFinite(q.r) ? q.r.toFixed(4).replace('.', ',') : ''; }).join(';') + '\n'; }); gsSaveText(t, projectSlug() + '_matriz_correlacao.csv', 'text/csv', '.csv'); });
    draw();
  }
  /* KRIG-START — v2.09: krigagem ordinária de blocos (worker autocontido) + validação cruzada.
     krigEngine('api') devolve as funções para teste; no worker roda '(' + krigEngine.toString() + ')()'. */
  function krigEngine(mode) {
    function rotMat(ang1, ang2, ang3, anis1, anis2) {
      var a = (ang1 >= 0 && ang1 <= 360 ? (90 - ang1) : -ang1) * Math.PI / 180, b = -ang2 * Math.PI / 180, t = ang3 * Math.PI / 180;
      var sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), st = Math.sin(t), ct = Math.cos(t), f1 = 1 / Math.max(anis1, 1e-20), f2 = 1 / Math.max(anis2, 1e-20);
      return [[cb * ca, cb * sa, -sb], [f1 * (-ct * sa + st * sb * ca), f1 * (ct * ca + st * sb * sa), f1 * (st * cb)], [f2 * (st * sa + ct * sb * ca), f2 * (-st * ca + ct * sb * sa), f2 * (ct * cb)]];
    }
    function structF(type, hr) { if (hr <= 0) return 0; if (type === 'exp') return 1 - Math.exp(-3 * hr); if (type === 'gau') return 1 - Math.exp(-3 * hr * hr); return hr >= 1 ? 1 : 1.5 * hr - 0.5 * hr * hr * hr; }
    function makeCov(model) {
      var sts = (model.st || []).filter(function (s) { return s.c > 0; }), sill = (model.c0 || 0) + sts.reduce(function (q, s) { return q + s.c; }, 0);
      var Rs = sts.map(function (s) { return rotMat(model.ang1 || 0, model.ang2 || 0, model.ang3 || 0, s.a2 / s.a1, s.a3 / s.a1); });
      return { sill: sill, c0: model.c0 || 0, cov: function (dx, dy, dz) {
        if (dx === 0 && dy === 0 && dz === 0) return sill;
        var g = model.c0 || 0;
        for (var i = 0; i < sts.length; i++) { var R = Rs[i], p0 = R[0][0] * dx + R[0][1] * dy + R[0][2] * dz, p1 = R[1][0] * dx + R[1][1] * dy + R[1][2] * dz, p2 = R[2][0] * dx + R[2][1] * dy + R[2][2] * dz; g += sts[i].c * structF(sts[i].type, Math.sqrt(p0 * p0 + p1 * p1 + p2 * p2) / sts[i].a1); }
        return sill - g;
      } };
    }
    /* Gauss com pivoteamento parcial; A é matriz n×n (array plano), b vetor; devolve x ou null */
    function solve(A, b, n) {
      var i, j, k, x = new Float64Array(n);
      for (k = 0; k < n; k++) {
        var p = k, mx = Math.abs(A[k * n + k]); for (i = k + 1; i < n; i++) { var v = Math.abs(A[i * n + k]); if (v > mx) { mx = v; p = i; } }
        if (mx < 1e-14) return null;
        if (p !== k) { for (j = 0; j < n; j++) { var t = A[k * n + j]; A[k * n + j] = A[p * n + j]; A[p * n + j] = t; } var tb = b[k]; b[k] = b[p]; b[p] = tb; }
        for (i = k + 1; i < n; i++) { var f = A[i * n + k] / A[k * n + k]; if (!f) continue; for (j = k; j < n; j++) A[i * n + j] -= f * A[k * n + j]; b[i] -= f * b[k]; }
      }
      for (i = n - 1; i >= 0; i--) { var s = b[i]; for (j = i + 1; j < n; j++) s -= A[i * n + j] * x[j]; x[i] = s / A[i * n + i]; }
      return x;
    }
    /* P: {sx,sy,sz,sv,sh (id do furo, inteiro), model, search{r1,r2,r3,ang1,ang2,ang3,minN,maxN,maxPerHole,octant,maxPerOct,minOct},
          bx,by,bz,bdx,bdy,bdz, disc{nx,ny,nz}, excludeSelf (validação cruzada: bloco i = amostra i), skip (Uint8Array opcional), onProgress} */
    function krige(P) {
      var S = P.search, C = makeCov(P.model), ns = P.sx.length, nb = P.bx.length, i, j, k;
      var T = rotMat(S.ang1 || 0, S.ang2 || 0, S.ang3 || 0, S.r2 / S.r1, S.r3 / S.r1), r1 = S.r1;
      var su = new Float64Array(ns), sv = new Float64Array(ns), sw = new Float64Array(ns);
      function tr(x, y, z, out, o) { out[o] = T[0][0] * x + T[0][1] * y + T[0][2] * z; out[o + 1] = T[1][0] * x + T[1][1] * y + T[1][2] * z; out[o + 2] = T[2][0] * x + T[2][1] * y + T[2][2] * z; }
      var tmp = [0, 0, 0], mn = [Infinity, Infinity, Infinity];
      for (i = 0; i < ns; i++) { tr(P.sx[i], P.sy[i], P.sz[i], tmp, 0); su[i] = tmp[0]; sv[i] = tmp[1]; sw[i] = tmp[2]; if (tmp[0] < mn[0]) mn[0] = tmp[0]; if (tmp[1] < mn[1]) mn[1] = tmp[1]; if (tmp[2] < mn[2]) mn[2] = tmp[2]; }
      var cs = r1, cells = {}, key = function (a, b, c) { return a + '|' + b + '|' + c; };
      for (i = 0; i < ns; i++) { var kk = key(Math.floor((su[i] - mn[0]) / cs), Math.floor((sv[i] - mn[1]) / cs), Math.floor((sw[i] - mn[2]) / cs)); (cells[kk] = cells[kk] || []).push(i); }
      var disc = P.disc || { nx: 1, ny: 1, nz: 1 }, nd = disc.nx * disc.ny * disc.nz, cbbCache = {};
      function discPts(dx, dy, dz) { var pts = []; for (var a = 0; a < disc.nx; a++) for (var b = 0; b < disc.ny; b++) for (var c = 0; c < disc.nz; c++) pts.push([dx * ((a + 0.5) / disc.nx - 0.5), dy * ((b + 0.5) / disc.ny - 0.5), dz * ((c + 0.5) / disc.nz - 0.5)]); return pts; }
      function cbb(dx, dy, dz) { var kc = dx + '|' + dy + '|' + dz; if (cbbCache[kc] != null) return cbbCache[kc]; var pts = discPts(dx, dy, dz), s = 0; for (var a = 0; a < pts.length; a++) for (var b = 0; b < pts.length; b++) s += C.cov(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1], pts[a][2] - pts[b][2]); cbbCache[kc] = s / (pts.length * pts.length); return cbbCache[kc]; }
      var est = new Float64Array(nb), kv = new Float64Array(nb), ke = new Float64Array(nb), sr = new Float64Array(nb), nsm = new Int32Array(nb), nhl = new Int32Array(nb), dmin = new Float64Array(nb), davg = new Float64Array(nb), lag = new Float64Array(nb);
      est.fill(NaN); kv.fill(NaN); ke.fill(NaN); sr.fill(NaN); dmin.fill(NaN); davg.fill(NaN); lag.fill(NaN);
      var maxN = S.maxN || 16, minN = S.minN || 1, mph = S.maxPerHole || 0, oct = !!S.octant, mpo = S.maxPerOct || 0, minOct = S.minOct || 0, tick = Math.max(1, Math.floor(nb / 50)), nEst = 0;
      var cand = [], Amat = new Float64Array((maxN + 1) * (maxN + 1)), bvec = new Float64Array(maxN + 1);
      for (var bi = 0; bi < nb; bi++) {
        if (P.skip && P.skip[bi]) continue;
        if (P.onProgress && bi % tick === 0) P.onProgress(bi, nb, nEst);
        var bx = P.bx[bi], by = P.by[bi], bz = P.bz[bi]; tr(bx, by, bz, tmp, 0); var bu = tmp[0], bv = tmp[1], bw = tmp[2];
        var ci = Math.floor((bu - mn[0]) / cs), cj = Math.floor((bv - mn[1]) / cs), ck = Math.floor((bw - mn[2]) / cs); cand.length = 0;
        for (var di = -1; di <= 1; di++) for (var dj = -1; dj <= 1; dj++) for (var dk = -1; dk <= 1; dk++) {
          var arr = cells[key(ci + di, cj + dj, ck + dk)]; if (!arr) continue;
          for (var a = 0; a < arr.length; a++) { var si = arr[a]; if (P.excludeSelf && si === bi) continue; if (P.excludeHole && P.sh && P.sh[si] >= 0 && P.sh[si] === P.sh[bi]) continue; var du = su[si] - bu, dv = sv[si] - bv, dw = sw[si] - bw, d = Math.sqrt(du * du + dv * dv + dw * dw); if (d <= r1) cand.push({ i: si, d: d, o: (du >= 0 ? 1 : 0) + (dv >= 0 ? 2 : 0) + (dw >= 0 ? 4 : 0) }); }
        }
        if (!cand.length) continue;
        cand.sort(function (p, q) { return p.d - q.d; });
        var sel = [], perHole = {}, perOct = [0, 0, 0, 0, 0, 0, 0, 0];
        for (a = 0; a < cand.length && sel.length < maxN; a++) {
          var cnd = cand[a], hid = P.sh ? P.sh[cnd.i] : -1;
          if (mph > 0 && hid >= 0) { if ((perHole[hid] || 0) >= mph) continue; }
          if (oct && mpo > 0) { if (perOct[cnd.o] >= mpo) continue; }
          sel.push(cnd); if (hid >= 0) perHole[hid] = (perHole[hid] || 0) + 1; perOct[cnd.o]++;
        }
        var n = sel.length; if (n < minN) continue;
        if (oct && minOct > 0) { var occ = 0; for (a = 0; a < 8; a++) if (perOct[a]) occ++; if (occ < minOct) continue; }
        if (P.method === 'idw' || P.method === 'nn') {
          /* mesma seleção de amostras da krigagem; distância no elipsoide de busca, em metros do eixo maior */
          var wsum = 0, esum = 0, dsm = 0, hset = {}, pw = P.power || 2;
          if (P.method === 'nn' || sel[0].d === 0) { esum = P.sv[sel[0].i]; wsum = 1; }
          else for (i = 0; i < n; i++) { var w = Math.pow(sel[0].d / sel[i].d, pw); wsum += w; esum += w * P.sv[sel[i].i]; }
          for (i = 0; i < n; i++) { dsm += sel[i].d; if (P.sh) hset[P.sh[sel[i].i]] = 1; }
          est[bi] = esum / wsum; nsm[bi] = n; nhl[bi] = P.sh ? Object.keys(hset).length : 0; dmin[bi] = sel[0].d; davg[bi] = dsm / n; nEst++; continue;
        }
        var bdx = P.bdx ? P.bdx[bi] : 0, bdy = P.bdy ? P.bdy[bi] : 0, bdz = P.bdz ? P.bdz[bi] : 0, pts = (bdx || bdy || bdz) ? discPts(bdx, bdy, bdz) : [[0, 0, 0]], CBB = (bdx || bdy || bdz) ? cbb(bdx, bdy, bdz) : C.sill;
        var m = n + 1;
        for (i = 0; i < n; i++) {
          var I = sel[i].i;
          for (j = i; j < n; j++) { var J = sel[j].i, cv = i === j ? C.sill : C.cov(P.sx[I] - P.sx[J], P.sy[I] - P.sy[J], P.sz[I] - P.sz[J]); Amat[i * m + j] = cv; Amat[j * m + i] = cv; }
          Amat[i * m + n] = 1; Amat[n * m + i] = 1;
          var s = 0; for (k = 0; k < pts.length; k++) s += C.cov(P.sx[I] - (bx + pts[k][0]), P.sy[I] - (by + pts[k][1]), P.sz[I] - (bz + pts[k][2])); bvec[i] = s / pts.length;
        }
        Amat[n * m + n] = 0; bvec[n] = 1;
        var A2 = Amat.slice(0, m * m), b2 = bvec.slice(0, m);
        /* copia compacta para o solver (Amat está em passo m) */
        var lam = solve(A2, b2, m); if (!lam) continue;
        var e = 0, cib = 0, dsum = 0, holes = {};
        for (i = 0; i < n; i++) { e += lam[i] * P.sv[sel[i].i]; cib += lam[i] * bvec[i]; dsum += sel[i].d; if (P.sh) holes[P.sh[sel[i].i]] = 1; }
        var mu = lam[n], v = CBB - cib - mu; if (v < 0 && v > -1e-9) v = 0;
        est[bi] = e; kv[bi] = v; ke[bi] = CBB > 0 ? (CBB - v) / CBB : NaN; var den = CBB - v + 2 * Math.abs(mu); sr[bi] = den > 0 ? (CBB - v + Math.abs(mu)) / den : NaN;
        nsm[bi] = n; nhl[bi] = P.sh ? Object.keys(holes).length : 0; dmin[bi] = sel[0].d; davg[bi] = dsum / n; lag[bi] = mu; nEst++;
      }
      if (P.onProgress) P.onProgress(nb, nb, nEst);
      return { est: est, kv: kv, ke: ke, sr: sr, ns: nsm, nh: nhl, dmin: dmin, davg: davg, mu: lag, nEst: nEst, sill: C.sill };
    }
    if (mode === 'api') return { rotMat: rotMat, structF: structF, makeCov: makeCov, solve: solve, krige: krige };
    self.onmessage = function (ev) {
      var P = ev.data, t0 = Date.now();
      P.onProgress = function (done, total, nEst) { if (Date.now() - t0 > 150) { t0 = Date.now(); self.postMessage({ type: 'progress', done: done, total: total, nEst: nEst }); } };
      try { var R = krige(P); self.postMessage({ type: 'done', res: R }, [R.est.buffer, R.kv.buffer, R.ke.buffer, R.sr.buffer, R.ns.buffer, R.nh.buffer, R.dmin.buffer, R.davg.buffer, R.mu.buffer]); }
      catch (e) { self.postMessage({ type: 'error', message: e.message || String(e) }); }
    };
  }
  function krigWorker() { return new Worker(URL.createObjectURL(new Blob(['(' + krigEngine.toString() + ')();'], { type: 'text/javascript' }))); }
  /* KRIG-END */
  /* KRIGUI-START — v2.09: krigagem ordinária no modelo de blocos, validação cruzada e swath plot */
  function kgLayer() { var L = compLayerById($('gsComp') ? $('gsComp').value : ''); if (!L) setFileNote('Crie ou escolha um compósito na aba Compósitos.', 'warn'); return L; }
  function kgRefresh() { kgShowModel(); kgMultInfo(); }
  function kgShowModel() {
    var M = gsState.model, box = $('kgModel'); if (!box) return;
    if (!kgHasModel()) { box.innerHTML = '<span style="color:var(--warn)">Sem modelo de variograma: ajuste em Variograma antes de krigar. O ID² e o vizinho mais próximo não precisam dele.</span>'; return; }
    box.textContent = gsExportModel(M, gsState.var || '').text.split('\n').slice(1).join(' · ');
    if (!$('kgR1').value || $('kgR1').dataset.guess) { delete $('kgR1').dataset.guess; var st = M.st.reduce(function (b, s) { return s.a1 > b.a1 ? s : b; }, M.st[0]); $('kgR1').value = (st.a1 * 1.0).toFixed(0); $('kgR2').value = (st.a2 * 1.0).toFixed(0); $('kgR3').value = (st.a3 * 1.0).toFixed(0); }
    var L = compLayerById($('gsComp').value); if (L && !$('kgOut').value) $('kgOut').value = 'ok_' + surpacSlug(L.cols[parseInt($('gsVar').value, 10)] || 'teor');
  }
  function kgMultInfo() {
    var box = $('kgMultInfo'); if (!box) return;
    if (typeof bmodel === 'undefined' || !bmodel) { box.innerHTML = '<span style="color:var(--warn)">Sem modelo de blocos: crie em Modelo de blocos.</span>'; return; }
    var mx = Math.max(1, parseInt($('kgMx').value, 10) || 1), my = Math.max(1, parseInt($('kgMy').value, 10) || 1), mz = Math.max(1, parseInt($('kgMz').value, 10) || 1), dx = bmodel.dx || 0, dy = bmodel.dy || 0, dz = bmodel.dz || 0;
    var f = function (v) { return fmt(v, v % 1 ? 2 : 0); };
    box.innerHTML = 'Bloco do modelo: <b>' + f(dx) + ' × ' + f(dy) + ' × ' + f(dz) + ' m</b>' + (bmodel.sub || bmodel.cells ? ' (bloco-pai; há sub-blocos)' : '') + ' → bloco krigado: <b style="color:var(--accent)">' + f(dx * mx) + ' × ' + f(dy * my) + ' × ' + f(dz * mz) + ' m</b>' + (mx * my * mz > 1 ? ' (' + (mx * my * mz) + ' blocos por painel)' : '');
  }
  function kgParams() {
    var M = gsState.model;
    var ang = function (id, v) { var e = $(id), n = e && e.value !== '' ? parseFloat(e.value) : NaN; return isFinite(n) ? n : v || 0; };
    return { method: $('kgMethod') ? $('kgMethod').value : 'ok', power: $('kgPow') ? Math.max(0.5, +$('kgPow').value || 2) : 2,
      r1: +$('kgR1').value || 0, r2: +$('kgR2').value || 0, r3: +$('kgR3').value || 0, ang1: ang('kgA1', M.ang1), ang2: ang('kgA2', M.ang2), ang3: ang('kgA3', M.ang3),
      minN: parseInt($('kgMinN').value, 10) || 1, maxN: parseInt($('kgMaxN').value, 10) || 16, maxPerHole: parseInt($('kgMaxHole').value, 10) || 0,
      octant: $('kgOct').checked, maxPerOct: parseInt($('kgMaxOct').value, 10) || 0, minOct: parseInt($('kgMinOct').value, 10) || 0,
      disc: { nx: Math.max(1, parseInt($('kgDx').value, 10) || 1), ny: Math.max(1, parseInt($('kgDy').value, 10) || 1), nz: Math.max(1, parseInt($('kgDz').value, 10) || 1) },
      mult: { x: Math.max(1, parseInt($('kgMx').value, 10) || 1), y: Math.max(1, parseInt($('kgMy').value, 10) || 1), z: Math.max(1, parseInt($('kgMz').value, 10) || 1) },
      out: ($('kgOut').value || '').trim() || 'ok', extra: $('kgExtra').checked, useRestr: $('kgUseRestr').checked, noNeg: $('gsNoNeg') ? $('gsNoNeg').checked : true,
      cls: { on: $('kgClass').checked, ke1: +$('kgKE1').value, h1: parseInt($('kgH1').value, 10) || 0, ke2: +$('kgKE2').value, h2: parseInt($('kgH2').value, 10) || 0 } };
  }
  /* amostras do compósito no formato do motor (com id inteiro de furo) */
  function kgSamples(L, col, noNeg) {
    var x = [], y = [], z = [], v = [], h = [], hmap = {}, nh = 0, map = L.map;
    L.rows.forEach(function (r) {
      var px = compNum(r[map.x]), py = compNum(r[map.y]), pz = compNum(r[map.z]), t = compNum(r[col]);
      if (!isFinite(px) || !isFinite(py) || !isFinite(pz) || !isFinite(t) || (noNeg && t < 0) || !compRowPasses(L, px, py, pz)) return;
      var hid = -1; if (map.hole >= 0) { var key = String(r[map.hole]); if (!(key in hmap)) hmap[key] = nh++; hid = hmap[key]; }
      x.push(px); y.push(py); z.push(pz); v.push(t); h.push(hid);
    });
    return { n: v.length, sx: Float64Array.from(x), sy: Float64Array.from(y), sz: Float64Array.from(z), sv: Float64Array.from(v), sh: map.hole >= 0 ? Int32Array.from(h) : null, nHoles: nh };
  }
  function kgHasModel() { var M = gsState.model; return !!(M && M.st && M.st[0].a1 > 0 && M.st[0].c !== 1 && !M.guess); }
  function kgCheck(needModel) {
    var M = gsState.model; if ((needModel || kgParams().method === 'ok') && !kgHasModel()) { setFileNote('Ajuste o modelo de variograma antes da krigagem.', 'warn'); return null; }
    var L = kgLayer(); if (!L) return null; var col = parseInt($('gsVar').value, 10); if (!(col >= 0)) { setFileNote('Escolha a variável.', 'warn'); return null; }
    var p = kgParams(); if (!(p.r1 > 0 && p.r2 > 0 && p.r3 > 0)) { setFileNote('Informe os três raios de busca (m).', 'warn'); return null; }
    if (p.maxPerHole > 0 && L.map.hole < 0) { setFileNote('Para limitar por furo, o compósito precisa da coluna de furo mapeada.', 'warn'); return null; }
    var S = kgSamples(L, col, p.noNeg); if (S.n < p.minN) { setFileNote('Amostras insuficientes (' + S.n + ').', 'warn'); return null; }
    return { L: L, col: col, p: p, S: S, M: JSON.parse(JSON.stringify(M)) };
  }
  function kgRunWorker(P, onProg, onDone, onErr) {
    var w = krigWorker();
    w.onmessage = function (e) { var d = e.data; if (d.type === 'progress') onProg(d.done, d.total, d.nEst); else if (d.type === 'done') { w.terminate(); onDone(d.res); } else { w.terminate(); onErr(d.message); } };
    w.onerror = function (e) { w.terminate(); onErr(e.message || 'erro no worker'); };
    w.postMessage(P);
    return { cancel: function () { w.terminate(); onErr('cancelada; os atributos anteriores foram conservados.'); } };
  }
  function kgClassify(p, ke, nh, est) { if (!isFinite(est)) return 0; if (ke >= p.cls.ke1 && nh >= p.cls.h1) return 1; if (ke >= p.cls.ke2 && nh >= p.cls.h2) return 2; return 3; }
  var KG_CLASS = { 0: 'não estimado', 1: 'medido', 2: 'indicado', 3: 'inferido' };
  var KG_METHOD = { ok: 'Krigagem ordinária', idw: 'Inverso da distância (ID²)', nn: 'Vizinho mais próximo' };
  var kgJob = null;
  function kgCancel() { if (kgJob) { kgJob.cancel(); kgJob = null; } }
  function kgRun() {
    var m = bmodel; if (!m) { setFileNote('Crie um modelo de blocos primeiro.', 'warn'); return; }
    if (kgJob) return;
    var C = kgCheck(); if (!C) return; var p = C.p, S = C.S, mult = p.mult, multi = mult.x > 1 || mult.y > 1 || mult.z > 1;
    /* painéis = múltiplos do bloco, alinhados à grade; sem múltiplos cada bloco é o seu painel. Só painéis com bloco vivo vão ao motor. */
    var gx = Math.ceil(m.nx / mult.x), gy = Math.ceil(m.ny / mult.y), gz = Math.ceil(m.nz / mult.z), gxy = gx * gy, nxy = m.nx * m.ny, targets;
    try { targets = p.useRestr ? (host.estimateDomainMask ? host.estimateDomainMask(m, p) : BM.active(m)) : null;
      /* só confere se cabe: o lugar no modelo é aberto na hora de gravar, para que cor, opacidade ou cancelar durante o cálculo não mexam nele */
      BM.hold(Object.assign({}, m, { attrs: [], vals: {} }), targets); }
    catch (e) { setFileNote(e.message || String(e), 'warn'); return; }
    /* só os blocos a estimar e o painel de cada um */
    var total, live = targets ? targets.length : BM.total(m), at = new Int32Array(live), own = new Int32Array(live), set = BM.cellSet(gxy * gz), q;
    for (q = 0; q < live; q++) { var id = targets ? targets[q] : q, k0 = Math.floor(id / nxy), r0 = id - k0 * nxy, j0 = Math.floor(r0 / m.nx), i0 = r0 - j0 * m.nx; own[q] = multi ? Math.floor(i0 / mult.x) + Math.floor(j0 / mult.y) * gx + Math.floor(k0 / mult.z) * gxy : id; set.add(own[q]); }
    var panels = set.list(), np = panels.length, rank = set.rank(), idsAtStart = m.ids, domainAtStart = m.blockDomain, maskAtStart = m.mask;
    if (!np) { setFileNote('Nenhum bloco passa pelas restrições do modelo.', 'warn'); return; }
    var bx = new Float64Array(np), by = new Float64Array(np), bz = new Float64Array(np), PX = m.dx * mult.x, PY = m.dy * mult.y, PZ = m.dz * mult.z;
    for (q = 0; q < np; q++) { var k1 = Math.floor(panels[q] / gxy), r1 = panels[q] - k1 * gxy, j1 = Math.floor(r1 / gx); bx[q] = m.ox + (r1 - j1 * gx + 0.5) * PX; by[q] = m.oy + (j1 + 0.5) * PY; bz[q] = m.oz + (k1 + 0.5) * PZ; }
    for (q = 0; q < live; q++) own[q] = rank(own[q]);
    var t0 = performance.now(), what = multi ? ' painéis de ' + mult.x + '×' + mult.y + '×' + mult.z + ' blocos' : ' blocos';
    function busy(on) { $('kgRun').disabled = on; $('kgCancel').hidden = !on; $('kgProg').style.display = on ? 'block' : 'none'; $('kgProgBar').style.width = '0%'; }
    busy(true); $('kgMsg').textContent = 'Estimando ' + fmt(np, 0) + what + ' com ' + fmt(S.n, 0) + ' amostras…';
    var P = { sx: S.sx, sy: S.sy, sz: S.sz, sv: S.sv, sh: S.sh, model: C.M, search: p, bx: bx, by: by, bz: bz, bdx: new Float64Array(np).fill(PX), bdy: new Float64Array(np).fill(PY), bdz: new Float64Array(np).fill(PZ), disc: p.disc, skip: null, method: p.method, power: p.power };
    kgJob = kgRunWorker(P, function (done, tot, nEst) { $('kgProgBar').style.width = (100 * done / tot).toFixed(1) + '%'; $('kgMsg').textContent = 'Estimando… ' + fmt(done, 0) + ' / ' + fmt(tot, 0) + what + ' (' + fmt(nEst, 0) + ' estimados)'; },
      function (R) {
        kgJob = null; busy(false);
        if (bmodel !== m) { $('kgMsg').textContent = 'O modelo de blocos mudou durante o cálculo; nada foi gravado.'; return; }
        if(p.useRestr&&(m.ids!==idsAtStart||m.blockDomain!==domainAtStart||m.mask!==maskAtStart)){
          setFileNote('As restrições mudaram durante o cálculo. Execute a estimativa novamente.','warn');return;
        }
        if(host.assaySourceCurrent&&!host.assaySourceCurrent(m,C.L)){
          setFileNote('A camada de origem ou o modelo mudou. Reabra os atributos da camada.','warn');return;
        }
        if(!R.nEst&&host.fromGraphicPicker?.(m,C.L)){setFileNote('Nenhum bloco foi estimado. Confira as amostras mínimas, as restrições e os raios da busca.','warn');return;}
        try { BM.hold(m, targets); } catch (e) { $('kgMsg').textContent = 'Nada foi gravado.'; setFileNote(e.message || String(e), 'warn'); return; }
        total = BM.size(m); for (var place = BM.locator(m), a = 0; a < live; a++) at[a] = place(targets ? targets[a] : a);
        var out = p.out, ok = p.method === 'ok', cls = [0, 0, 0, 0], mean = 0, cnt = 0, emin = Infinity, emax = -Infinity;
        /* bloco não estimado fica sem valor (NaN), nunca zero */
        function put(name, type, dec, get) {
          var field = bmGetAttr(name), v = new Float32Array(total).fill(NaN); if (!field) { field = { name: name }; m.attrs.push(field); } field.type = type; field.dec = dec;
          for (var q = 0; q < live; q++) if (isFinite(R.est[own[q]])) v[at[q]] = get(own[q]);
          m.vals[name] = v; return v;
        }
        var ev = put(out, 'real', 3, function (q) { return R.est[q]; });
        for (var q = 0; q < total; q++) if (isFinite(ev[q])) { cnt++; mean += ev[q]; if (ev[q] < emin) emin = ev[q]; if (ev[q] > emax) emax = ev[q]; }
        if (p.extra) {
          if (ok) { put(out + '_kv', 'real', 4, function (q) { return R.kv[q]; }); put(out + '_ke', 'real', 3, function (q) { return R.ke[q]; }); put(out + '_slope', 'real', 3, function (q) { return R.sr[q]; }); }
          put(out + '_ns', 'int', 0, function (q) { return R.ns[q]; }); put(out + '_nh', 'int', 0, function (q) { return R.nh[q]; }); put(out + '_dmin', 'real', 2, function (q) { return R.dmin[q]; }); put(out + '_davg', 'real', 2, function (q) { return R.davg[q]; });
        }
        var classed = ok && p.cls.on;
        if (classed) { var cv = put(out + '_classe', 'int', 0, function (q) { return kgClassify(p, R.ke[q], R.nh[q], R.est[q]); }); for (var w = 0; w < total; w++) if (isFinite(cv[w])) cls[cv[w]]++; }
        var secs = ((performance.now() - t0) / 1000).toFixed(1), pp = JSON.parse(JSON.stringify(p)); pp.cls.on = classed;
        gsState.krig = { modelId:m.id, compositeId:C.L.id, params: pp, out: out, layer: C.L.name, variable: C.L.cols[C.col], nSamples: S.n, nHoles: S.nHoles, total: BM.total(m), skipped: BM.total(m) - live, nEst: cnt, panels: np, panelsEst: R.nEst, mean: cnt ? mean / cnt : NaN, emin: emin, emax: emax, cls: cls, secs: secs, model: C.M, when: new Date().toLocaleString('pt-BR') };
        $('kgMsg').textContent = KG_METHOD[p.method] + ': ' + fmt(cnt, 0) + ' de ' + fmt(live, 0) + ' blocos estimados' + (multi ? ' em ' + fmt(R.nEst, 0) + what : '') + ' em ' + secs + ' s · média ' + (cnt ? gsFmt(mean / cnt, 4) : '—') + (classed ? ' · medido ' + fmt(cls[1], 0) + ', indicado ' + fmt(cls[2], 0) + ', inferido ' + fmt(cls[3], 0) : '') + '. Atributos gravados: ' + m.attrs.filter(function (x) { return x.name === out || x.name.indexOf(out + '_') === 0; }).map(function (x) { return x.name; }).join(', ') + '.';
        setFileNote(KG_METHOD[p.method] + ' concluída: ' + fmt(cnt, 0) + ' blocos em “' + out + '”.', cnt ? 'ok' : 'warn');
        host.estimated(m, gsState.krig);
      }, function (msg) { kgJob = null; busy(false); $('kgMsg').textContent = 'Não foi possível estimar: ' + msg; setFileNote('A estimativa falhou: ' + msg, 'warn'); });
  }
  /* --- validação cruzada --- */
  function gsTabCV(L, col, noNeg, ctl, view) {
    ctl.innerHTML = '<div class="note" style="margin-top:0">Estima cada amostra <b>excluindo ela mesma</b>, com o método e os parâmetros de busca da aba Estimativa. Mede viés, dispersão e o erro padronizado (deve ter média ≈ 0 e variância ≈ 1).</div>' +
      '<div class="params2" style="margin-top:8px"><button class="btn" id="gsCVRun" style="margin:0">▶ Rodar validação</button><button class="ghost" id="gsCVCsv" style="margin:0">⤓ CSV</button></div>' +
      '<label class="row" style="margin-top:6px;font-size:12px"><input type="checkbox" id="gsCVHole"> Excluir também o próprio furo (jackknife por furo)</label>' +
      '<div id="gsCVStats" style="margin-top:8px;font-size:12px"></div>';
    view.innerHTML = '<div id="gsCVInfo" class="note" style="margin:0 0 8px">Clique em «Rodar validação».</div><div style="display:flex;gap:10px;flex-wrap:wrap">' + gsCard('gsCV_sc', 'Validação cruzada — estimado × real', 460, 400) + gsCard('gsCV_h', 'Erro (estimado − real)', 400, 300) + gsCard('gsCV_z', 'Erro padronizado (erro / √variância)', 400, 300) + '</div>';
    var cur = gsState.cv && gsState.cv.layer === L.id && gsState.cv.col === col ? gsState.cv : null;
    function drawAll() {
      var R = gsState.cv; if (!R || R.layer !== L.id) return;
      var cv = $('gsCV_sc'), c = cv.getContext('2d'), W = cv.width, H = cv.height, pad = { l: 60, r: 16, t: 16, b: 40 }, lo = Math.min(R.stats.min, R.stats.emin), hi = Math.max(R.stats.max, R.stats.emax);
      var A = gsAxes2D(c, W, H, pad, [lo, hi], [lo, hi], 'estimado (' + R.variable + ')', 'real (' + R.variable + ')', false);
      c.strokeStyle = '#999'; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(A.X(lo), A.Y(lo)); c.lineTo(A.X(hi), A.Y(hi)); c.stroke(); c.setLineDash([]);
      c.fillStyle = 'rgba(31,119,180,.6)'; for (var i = 0; i < R.n; i++) { if (!isFinite(R.est[i])) continue; c.beginPath(); c.arc(A.X(R.est[i]), A.Y(R.tru[i]), 2.5, 0, 6.283); c.fill(); }
      c.strokeStyle = '#e0561f'; c.lineWidth = 2; c.beginPath(); c.moveTo(A.X(lo), A.Y(R.fit.intercept + R.fit.slope * lo)); c.lineTo(A.X(hi), A.Y(R.fit.intercept + R.fit.slope * hi)); c.stroke(); c.lineWidth = 1;
      c.fillStyle = '#111'; c.textAlign = 'left'; c.font = '11px Signika, sans-serif'; c.fillText('n = ' + R.stats.nEst + ' · r = ' + R.fit.r.toFixed(3) + ' · real = ' + R.fit.slope.toFixed(3) + '·est + ' + R.fit.intercept.toFixed(3), pad.l + 8, pad.t + 14);
      $('gsCV_scSub').textContent = 'reta laranja = regressão do real sobre o estimado (inclinação ≈ 1 = sem viés condicional) · tracejado = 1:1';
      function hist(id, vals, label, xlabel) { var cv2 = $(id), c2 = cv2.getContext('2d'), s = gsStats(vals); if (!s) return; var lim = Math.max(Math.abs(s.min), Math.abs(s.max)), Hh = gsHistogram(vals, 30, -lim, lim, false), mx = Math.max.apply(null, Hh.counts) || 1; var A2 = gsAxes2D(c2, cv2.width, cv2.height, { l: 50, r: 12, t: 14, b: 36 }, [-lim, lim], [0, mx * 1.08], xlabel, 'contagem', false); c2.fillStyle = '#43a9bf'; for (var k = 0; k < 30; k++) { var x0 = A2.X(Hh.edges[k]), x1 = A2.X(Hh.edges[k + 1]); c2.fillRect(x0 + 0.5, A2.Y(Hh.counts[k]), x1 - x0 - 1, A2.Y(0) - A2.Y(Hh.counts[k])); } c2.strokeStyle = '#e0561f'; c2.setLineDash([5, 4]); c2.beginPath(); c2.moveTo(A2.X(0), A2.Y(0)); c2.lineTo(A2.X(0), 14); c2.stroke(); c2.setLineDash([]); $(id + 'Sub').textContent = label + ': média ' + s.mean.toFixed(4) + ' · desvio ' + s.sd.toFixed(4) + ' · variância ' + s.var.toFixed(4); }
      hist('gsCV_h', R.err, 'erro', 'estimado − real'); hist('gsCV_z', R.z, 'erro padronizado', 'erro / √variância de krigagem');
      var st = R.stats; $('gsCVStats').innerHTML = '<table style="width:100%;border-collapse:collapse;font-size:11.5px">' + [['Amostras', st.n], ['Estimadas', st.nEst], ['Média real', st.meanT.toFixed(4).replace('.', ',')], ['Média estimada', st.meanE.toFixed(4).replace('.', ',')], ['Erro médio (viés)', st.me.toFixed(4).replace('.', ',')], ['Erro absoluto médio', st.mae.toFixed(4).replace('.', ',')], ['RMSE', st.rmse.toFixed(4).replace('.', ',')], ['Correlação r', R.fit.r.toFixed(4).replace('.', ',')], ['Inclinação real~est', R.fit.slope.toFixed(4).replace('.', ',')], ['Erro padronizado: média', gsFmt(st.zmean, 3)], ['Erro padronizado: variância', gsFmt(st.zvar, 3)]].map(function (r) { return '<tr><td style="padding:2px 4px;color:var(--dim);border-bottom:1px solid var(--line)">' + r[0] + '</td><td style="padding:2px 4px;text-align:right;border-bottom:1px solid var(--line)">' + r[1] + '</td></tr>'; }).join('') + '</table>';
      $('gsCVInfo').textContent = 'Validação cruzada de ' + R.variable + ' (' + R.layerName + '): ' + st.nEst + ' de ' + st.n + ' amostras estimadas · busca r ' + R.params.r1 + '/' + R.params.r2 + '/' + R.params.r3 + ' m, ' + R.params.minN + '–' + R.params.maxN + ' amostras' + (R.params.maxPerHole ? ', máx ' + R.params.maxPerHole + '/furo' : '') + (R.params.octant ? ', octantes' : '') + (R.excludeHole ? ' · excluindo o próprio furo' : '') + ' · ' + R.secs + ' s';
    }
    $('gsCVRun').addEventListener('click', function () {
      var C = kgCheck(); if (!C) return; var p = C.p, S = C.S, exHole = $('gsCVHole').checked && S.sh;
      $('gsCVInfo').textContent = 'Validando ' + S.n + ' amostras…'; var t0 = performance.now();
      var P = { sx: S.sx, sy: S.sy, sz: S.sz, sv: S.sv, sh: S.sh, model: C.M, search: p, bx: S.sx, by: S.sy, bz: S.sz, bdx: null, bdy: null, bdz: null, disc: { nx: 1, ny: 1, nz: 1 }, excludeSelf: true, excludeHole: !!exHole, method: p.method, power: p.power };
      kgRunWorker(P, function (d, tot) { $('gsCVInfo').textContent = 'Validando… ' + d + ' / ' + tot; }, function (R) {
        var n = S.n, err = [], z = [], est = [], tru = [], se = 0, sae = 0, sz = 0, sz2 = 0, nEst = 0, emin = Infinity, emax = -Infinity, mt = 0, me = 0;
        for (var i = 0; i < n; i++) { if (!isFinite(R.est[i])) continue; nEst++; var e = R.est[i] - S.sv[i]; err.push(e); est.push(R.est[i]); tru.push(S.sv[i]); se += e; sae += Math.abs(e); mt += S.sv[i]; me += R.est[i]; if (R.est[i] < emin) emin = R.est[i]; if (R.est[i] > emax) emax = R.est[i]; if (R.kv[i] > 0) { var zz = e / Math.sqrt(R.kv[i]); z.push(zz); sz += zz; sz2 += zz * zz; } }
        if (!nEst) { $('gsCVInfo').textContent = 'Nenhuma amostra pôde ser estimada: aumente os raios de busca ou reduza o mínimo de amostras.'; return; }
        var nz = z.length || NaN;
        var fit = gsScatterFit(Float64Array.from(est), Float64Array.from(tru)), sT = gsStats(S.sv);
        gsState.cv = { layer: L.id, layerName: L.name, col: C.col, variable: L.cols[C.col], n: n, est: R.est, kv: R.kv, tru: S.sv, err: Float64Array.from(err), z: Float64Array.from(z), fit: fit, params: p, excludeHole: !!exHole, secs: ((performance.now() - t0) / 1000).toFixed(1),
          stats: { n: n, nEst: nEst, meanT: mt / nEst, meanE: me / nEst, me: se / nEst, mae: sae / nEst, rmse: Math.sqrt(err.reduce(function (q, e) { return q + e * e; }, 0) / nEst), zmean: sz / nz, zvar: sz2 / nz - (sz / nz) * (sz / nz), min: sT.min, max: sT.max, emin: emin, emax: emax } };
        drawAll();
      }, function (msg) { $('gsCVInfo').textContent = 'Erro: ' + msg; });
    });
    $('gsCVCsv').addEventListener('click', function () { var R = gsState.cv; if (!R) return; var t = 'x;y;z;real;estimado;erro;variancia_krig\n', S = kgSamples(L, R.col, noNeg); for (var i = 0; i < R.n; i++) t += [S.sx[i], S.sy[i], S.sz[i], R.tru[i], isFinite(R.est[i]) ? R.est[i].toFixed(5) : '', isFinite(R.est[i]) ? (R.est[i] - R.tru[i]).toFixed(5) : '', R.kv && isFinite(R.kv[i]) ? R.kv[i].toFixed(6) : ''].join(';').replace(/\./g, ',') + '\n'; gsSaveText(t, projectSlug() + '_validacao_cruzada_' + surpacSlug(R.variable) + '.csv', 'text/csv', '.csv'); });
    view.querySelectorAll('.gsPng').forEach(function (b) { b.addEventListener('click', function () { gsSavePng($(b.getAttribute('data-cv')), projectSlug() + '_validacao_' + b.getAttribute('data-cv').replace('gsCV_', '') + '.png'); }); });
    if (cur) drawAll();
  }
  /* --- swath plot --- */
  // Screen and print share the same logical drawing. Pixel density is applied
  // once at the canvas boundary, so marks and type retain their proportions.
  const swAxes = {x: 'Leste', y: 'Norte', z: 'Cota'};
  const swInk = '#233f50', swMuted = '#536c7b', swGrid = '#dce5eb';
  const swSeries = [
    {key: 'mb', source: 'Blocos', color: '#b34144'},
    {key: 'ms', source: 'Amostras', color: '#176b9c'}
  ];
  const swNumbers = new Intl.NumberFormat('pt-BR', {maximumFractionDigits: 4});
  const swFont = 'Signika, system-ui, -apple-system, "Segoe UI", sans-serif';
  function swStep(span, count) {
    const raw = span / Math.max(1, count);
    if (!(raw > 0) || !Number.isFinite(raw)) return 1;
    const magnitude = Math.pow(10, Math.floor(Math.log10(raw)));
    const multiple = [1, 2, 2.5, 5, 10].find(unit => unit * magnitude >= raw);
    return (multiple || 10) * magnitude;
  }
  function swTicks(low, high, step) {
    const ticks = [];
    const first = Math.ceil(low / step - 1e-10), last = Math.floor(high / step + 1e-10);
    for (let n = 0; n <= last - first && n < 80; n++) ticks.push((first + n) * step);
    return ticks;
  }
  function swTickFormat(step) {
    const decimals = Math.min(12, Math.max(0, 1 - Math.floor(Math.log10(step))));
    return new Intl.NumberFormat('pt-BR', {maximumFractionDigits: decimals});
  }
  function swSummary(R) {
    let paired = 0, block = 0, sample = 0;
    for (const row of R.rows) if (Number.isFinite(row.mb) && Number.isFinite(row.ms)) {
      paired++; block += row.mb; sample += row.ms;
    }
    return {paired, block: paired ? swNumbers.format(block / paired) : '—',
      sample: paired ? swNumbers.format(sample / paired) : '—'};
  }
  function swPaint(cv, R, W, H, pixelRatio, print) {
    const pxW = Math.round(W * pixelRatio), pxH = Math.round(H * pixelRatio);
    if (cv.width !== pxW) cv.width = pxW;
    if (cv.height !== pxH) cv.height = pxH;
    const c = cv.getContext('2d');
    c.setTransform(pxW / W, 0, 0, pxH / H, 0, 0);
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
    const font = (size, weight = 400) => { c.font = weight + ' ' + size + 'px ' + swFont; };
    const label = (text, x, y, color = swMuted, align = 'left') => {
      c.textAlign = align; c.fillStyle = color; c.fillText(text, x, y);
    };
    const line = (x1,y1,x2,y2,color,weight) => {
      c.strokeStyle=color; c.lineWidth=weight; c.beginPath(); c.moveTo(x1,y1); c.lineTo(x2,y2); c.stroke();
    };
    const marker = (x,y,s,r) => {
      c.fillStyle=s.color;
      if (s.key === 'mb') c.fillRect(x-r,y-r,r*2,r*2);
      else {c.beginPath(); c.arc(x,y,r,0,2*Math.PI); c.fill();}
    };
    const gutter = print ? 24 : 8, right = W-gutter-2;
    let legendY = print ? 70 : 15;
    if (print) {
      font(22,650); label('Swath · Eixo ' + R.axis.toUpperCase() + ' · ' + swAxes[R.axis], gutter, 33, swInk);
    }
    font(print ? 13 : 11,550);
    let legendX = gutter;
    for (const s of swSeries) {
      let text = s.source+' · '+(s.key==='mb'?R.attr:R.variable);
      if (legendX > gutter && legendX+29+c.measureText(text).width > right) {
        legendX=gutter; legendY+=18;
      }
      while (text.length>2 && c.measureText(text).width > right-legendX-28) {
        text=text.slice(0,-2)+'…';
      }
      c.setLineDash(s.key==='ms'?[4,3]:[]);
      line(legendX,legendY-4,legendX+19,legendY-4,s.color,2);
      c.setLineDash([]); marker(legendX+10,legendY-4,s,2.6);
      label(text,legendX+25,legendY,swInk);
      legendX+=c.measureText(text).width+45;
    }
    let min=0, max=0, counts=0;
    for (const r of R.rows) {
      for (const s of swSeries) if (Number.isFinite(r[s.key])) {
        min=Math.min(min,r[s.key]); max=Math.max(max,r[s.key]);
      }
      counts=Math.max(counts,r.ns);
    }
    const step=swStep(max-min || 1,5);
    const yl=Math.floor(min/step)*step, yh=Math.ceil(max/step)*step || (min<0?0:step);
    const yLabels=swTickFormat(step), yt=swTicks(yl,yh,step);
    font(print?12:10.5);
    const left=Math.ceil(Math.max(26,...yt.map(v=>c.measureText(yLabels.format(v)).width),c.measureText(swNumbers.format(counts)).width))+gutter+7;
    const low=R.rows[0].c-R.w/2, high=R.rows[R.rows.length-1].c+R.w/2;
    const top=legendY+(print?42:31), histBottom=H-(print?78:41), histH=print?47:30;
    const histTop=histBottom-histH, bottom=histTop-(print?38:28);
    const X=v=>left+(v-low)/(high-low)*(right-left);
    const Y=v=>bottom-(v-yl)/(yh-yl)*(bottom-top);
    // Tick centres are physical coordinates. Select a readable step using the
    // actual font, including seven-digit UTM northings and decimal coordinates.
    let xs=swStep(high-low, Math.max(2, Math.floor((right-left)/48))), xf, xt;
    for(let attempt=0;attempt<10;attempt++) {
      xf=swTickFormat(xs); xt=swTicks(low,high,xs);
      const need=Math.max(0,...xt.map(v=>c.measureText(xf.format(v)).width))+14;
      if (xt.length<2 || xs*(right-left)/(high-low)>=need) break;
      xs=swStep(xs*1.02,1);
    }
    if (!xt.length) xt=[R.rows[Math.floor(R.rows.length/2)].c];
    c.lineCap='butt';
    for (const v of yt) {
      const y=Y(v);
      line(left,y,right,y,v===0?'#acbdc8':swGrid,v===0?1:.8);
      label(yLabels.format(v),left-7,y+3.5,swMuted,'right');
    }
    for (const v of xt) {
      const x=X(v);
      line(x,top,x,bottom,'#edf1f4',.8);
      line(x,histBottom,x,histBottom+3,'#aabdc8',1);
      const half=c.measureText(xf.format(v)).width/2;
      label(xf.format(v),Math.min(W-half-2,Math.max(half+2,x)),histBottom+16,swMuted,'center');
    }
    font(print?13:11,600);
    label('Teor médio',left,top-8,swInk);
    label('Amostras por fatia',left,histTop-7,swInk);
    font(print?12:10.5);
    if (counts>0) label(swNumbers.format(counts),left-7,histTop+4,swMuted,'right');
    label('0',left-7,histBottom+3,swMuted,'right');
    c.fillStyle='#f3f6f8'; c.fillRect(left,histTop,right-left,histH);
    const cellW=R.w*(right-left)/(high-low),barW=Math.min(cellW,Math.max(.75,cellW*.77));
    c.fillStyle='#95aaba';
    for (const r of R.rows) if (r.ns && counts) {
      const height=r.ns/counts*histH; c.fillRect(X(r.c)-barW/2,histBottom-height,barW,height);
    }
    line(left,histBottom,right,histBottom,'#aabdc8',1);
    for (const s of swSeries) {
      c.beginPath(); c.strokeStyle=s.color; c.lineWidth=print?2.6:2;
      c.lineJoin='round'; c.setLineDash(s.key==='ms'?[5,3]:[]);
      let last=null;
      for (const r of R.rows) {
        if (!Number.isFinite(r[s.key])) {last=null;continue;}
        const x=X(r.c), y=Y(r[s.key]);
        if (last===null || r.c-last>R.w*1.5) c.moveTo(x,y); else c.lineTo(x,y);
        last=r.c;
      }
      c.stroke(); c.setLineDash([]);
      const rad=cellW>8?(print?2.7:2.1):Math.max(1,Math.min(1.8,cellW*.3));
      for (const r of R.rows) if (Number.isFinite(r[s.key])) marker(X(r.c),Y(r[s.key]),s,rad);
    }
    font(print?13:11,550);
    label(swAxes[R.axis]+' (m) · Fatias de '+swNumbers.format(R.w)+' m',(left+right)/2,histBottom+33,swInk,'center');
    if (print) {
      const m=swSummary(R);
      line(gutter,H-32,W-gutter,H-32,swGrid,1);
      font(12);
      label(R.rows.length+' fatias · Médias nas '+m.paired+' fatias com ambos os dados:  Blocos '+m.block+'   ·   Amostras '+m.sample,
        gutter,H-12,swInk);
    }
  }
  function gsTabSwath(L, col, noNeg, ctl, view) {
    var hasBm = typeof bmodel !== 'undefined' && bmodel && bmodel.attrs && bmodel.attrs.length;
    var attrs = hasBm ? bmodel.attrs.filter(function (a) { return a.type !== 'str'; }).map(function (a) { return a.name; }) : [];
    var kg = gsState.krig && gsState.krig.out, bsz = hasBm ? Math.max(bmodel.dx || 0, bmodel.dy || 0, bmodel.dz || 0) : 10;
    ctl.innerHTML='<div class="gsSwControls"><p class="note" style="margin:0">Compare as médias dos blocos e das amostras em fatias de mesma largura nos três eixos.</p>'+
      '<fieldset class="gsSwInputs"><legend>Dados da comparação</legend>'+
      '<label class="field"><span>Atributo do modelo de blocos</span><select class="mini-sel" id="gsSwAttr">'+
        attrs.map(function(a){return '<option value="'+escHtml(a)+'"'+(a===kg?' selected':'')+'>'+escHtml(a)+'</option>';}).join('')+
      '</select></label>'+
      '<label class="field"><span>Variável do compósito</span><select class="mini-sel" id="gsSwVar"></select></label>'+
      '<label class="field"><span>Largura da fatia (m)</span><input id="gsSwW" type="number" step="any" min="0.1" value="'+(bsz*2||10)+'"></label>'+
      '<label class="row"><input type="checkbox" id="gsSwOnly">Desconsiderar blocos com valor zero</label></fieldset>'+
      '<div class="gsSwActions"><button type="button" class="btn" id="gsSwRun">Gerar gráficos X, Y e Z</button>'+
      '<button type="button" class="ghost" id="gsSwCsv" title="Exportar dados das fatias em CSV" aria-label="Exportar dados das fatias em CSV">CSV</button></div></div>';
    gsRefreshVars(); var sv = $('gsSwVar'); sv.innerHTML = ''; gsNumericCols(L).forEach(function (c) { var o = document.createElement('option'); o.value = String(c); o.textContent = L.cols[c]; sv.appendChild(o); }); sv.value = String(col);
    const swLabels={x:'Leste',y:'Norte',z:'Cota'};
    function swCard(ax){
      const id='gsSw_'+ax,title='Eixo '+ax.toUpperCase()+' · '+swLabels[ax];
      const download='Baixar gráfico do eixo '+ax.toUpperCase()+' em PNG';
      return '<section class="gsCard gsSwCard" data-axis="'+ax+'" aria-labelledby="'+id+'Title" hidden>'+
        '<div class="gsSwHead"><b id="'+id+'Title">'+title+'</b>'+
        '<button type="button" class="ghost gsPng gsSwPng" data-cv="'+id+'" title="'+download+'" aria-label="'+download+'">'+
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>PNG</button></div>'+
        '<div class="gsSwPlot"><canvas id="'+id+'" role="img" aria-label="Swath plot · '+title+'" aria-describedby="'+id+'Sub"></canvas></div>'+
        '<div id="'+id+'Sub" class="sw-summary"></div><p class="gsSwEmpty" hidden></p></section>';
    }
    view.innerHTML='<div class="gsSwLayout"><p class="gsSwStatus" id="gsSwInfo" role="status">'+
      (hasBm?'Escolha o atributo e gere os gráficos.':'Adicione um modelo de blocos com um atributo estimado para comparar as médias.')+
      '</p><div class="gsSwGrid" hidden>'+['x','y','z'].map(swCard).join('')+'</div></div>';
    function swCardState(ax,state,message){
      const grid=view.querySelector('.gsSwGrid'),card=grid.querySelector('[data-axis="'+ax+'"]');
      const ready=state==='ready',empty=state==='empty';
      card.hidden=!ready&&!empty;
      card.querySelector('.gsSwPlot').hidden=!ready;
      card.querySelector('.gsPng').hidden=!ready;
      card.querySelector('.sw-summary').hidden=!ready;
      const note=card.querySelector('.gsSwEmpty');
      note.hidden=!empty;
      note.textContent=empty?(message||'Sem dados nas fatias deste eixo.'):'';
      grid.hidden=!grid.querySelector('.gsSwCard:not([hidden])');
    }
    function compute(ax) {
      var attr = $('gsSwAttr').value, vcol = parseInt($('gsSwVar').value, 10), w = +$('gsSwW').value || 10, only = $('gsSwOnly').checked, vals = bmodel.vals[attr]; if (!vals) return null;
      var bins = Object.create(null);
      bmEachCell(bmodel, function (ex, ey, ez, lin) { var v = vals[lin]; if (!isFinite(v) || (only && v === 0)) return; var q = ax === 'x' ? ex : ax === 'y' ? ey : ez, k = Math.floor(q / w); var b = bins[k] = bins[k] || { nb: 0, sb: 0, ns: 0, ss: 0 }; b.nb++; b.sb += v; });
      var map = L.map; L.rows.forEach(function (r) { var px = compNum(r[map.x]), py = compNum(r[map.y]), pz = compNum(r[map.z]), t = compNum(r[vcol]); if (!isFinite(px) || !isFinite(py) || !isFinite(pz) || !isFinite(t) || (noNeg && t < 0) || !compRowPasses(L, px, py, pz)) return; var q = ax === 'x' ? px : ax === 'y' ? py : pz, k = Math.floor(q / w); var b = bins[k] = bins[k] || { nb: 0, sb: 0, ns: 0, ss: 0 }; b.ns++; b.ss += t; });
      var rows = []; for (const k of Object.keys(bins).map(Number).sort((a,b)=>a-b)) { var b = bins[k]; rows.push({ c: (k + 0.5) * w, nb: b.nb, mb: b.nb ? b.sb / b.nb : NaN, ns: b.ns, ms: b.ns ? b.ss / b.ns : NaN }); }
      return { axis: ax, w: w, attr: attr, variable: L.cols[vcol], rows: rows };
    }
    const swDrawn = new Map();
    function swFooter(R, summary) {
      const host = $('gsSw_' + R.axis + 'Sub');
      const count = document.createElement('span'), means = document.createElement('dl');
      count.textContent = swNumbers.format(R.rows.length) + (R.rows.length === 1 ? ' fatia' : ' fatias');
      host.title = 'Médias calculadas sobre as ' + summary.paired + ' fatias que contêm blocos e amostras.';
      for (const [name,value] of [['Blocos', summary.block], ['Amostras', summary.sample]]) {
        const term = document.createElement('dt'), data = document.createElement('dd');
        term.textContent = name; data.textContent = value; means.append(term, data);
      }
      host.replaceChildren(count, means);
    }
    function swScreen(cv, R) {
      const box=cv.getBoundingClientRect();
      if (box.width<1 || box.height<1) return;
      swPaint(cv,R,box.width,box.height,Math.min(3,Math.max(1,window.devicePixelRatio||1)),false);
    }
    function drawSw(R) {
      const cv=$('gsSw_'+R.axis);
      if (!R.rows.length) {
        swDrawn.delete(cv); swCardState(R.axis,'empty','Nenhuma fatia com dados para este eixo.'); return;
      }
      swCardState(R.axis,'ready');
      swFooter(R,swSummary(R)); swDrawn.set(cv,R); swScreen(cv,R);
    }
    function swExport(axis) {
      const R=swDrawn.get($('gsSw_'+axis));
      if (!R) return;
      const cv=document.createElement('canvas');
      swPaint(cv,R,840,520,3,true);
      gsSavePng(cv,projectSlug()+'_swath_'+axis+'.png','Swath · Eixo '+axis.toUpperCase()+' · '+swAxes[axis]+' — '+R.attr+' / '+R.variable+' · '+swNumbers.format(R.w)+' m');
    }
    // The workspace reuses its output panel when switching tabs. Dispose
    // observers at that boundary instead of retaining old canvases or results.
    if (typeof ResizeObserver!=='undefined') {
      const observer=new ResizeObserver(entries=>{
        for(const entry of entries) {
          const result=swDrawn.get(entry.target);
          if(result) swScreen(entry.target,result);
        }
      });
      for(const axis of ['x','y','z'])observer.observe($('gsSw_'+axis));
      const cleanup=new MutationObserver(()=>{
        if(view.contains($('gsSw_x')) && view.querySelector('#gsSw_x')===firstCanvas)return;
        observer.disconnect(); cleanup.disconnect(); swDrawn.clear();
      });
      const firstCanvas=$('gsSw_x');
      cleanup.observe(view,{childList:true});
    }
    function swMessage(Sw) {
      return Sw.attr+' × '+Sw.variable+' · Fatias de '+swNumbers.format(Sw.w)+' m';
    }
    $('gsSwCsv').disabled=true;
    $('gsSwRun').addEventListener('click', function () {
      if (!hasBm) return;
      const width=Number($('gsSwW').value),attr=$('gsSwAttr').value;
      if (!Number.isFinite(width) || width<0.1) {
        $('gsSwInfo').textContent='Informe uma largura de fatia de pelo menos 0,1 m.';
        $('gsSwW').focus(); return;
      }
      if (!bmodel.vals[attr] || $('gsSwVar').selectedIndex<0) {
        $('gsSwInfo').textContent='Escolha um atributo com valores estimados e uma variável do compósito.';return;
      }
      const out={};
      for(const axis of ['x','y','z']) {out[axis]=compute(axis);drawSw(out[axis]);}
      gsState.swath={layer:L.id,layerName:L.name,modelId:bmodel.id,attr,variable:L.cols[Number($('gsSwVar').value)],
        only:$('gsSwOnly').checked,noNeg,w:width,res:out};
      $('gsSwInfo').textContent=swMessage(gsState.swath);
      $('gsSwCsv').disabled=!Object.values(out).some(r=>r.rows.length);
    });
    $('gsSwCsv').addEventListener('click', function () { var Sw = gsState.swath; if (!Sw) return; var t = 'eixo;centro_m;n_blocos;media_blocos;n_amostras;media_amostras\n'; ['x', 'y', 'z'].forEach(function (ax) { var R = Sw.res[ax]; if (!R) return; R.rows.forEach(function (r) { t += [ax, r.c, r.nb, isFinite(r.mb) ? r.mb.toFixed(5) : '', r.ns, isFinite(r.ms) ? r.ms.toFixed(5) : ''].join(';').replace(/\./g, ',') + '\n'; }); }); gsSaveText(t, projectSlug() + '_swath_' + surpacSlug(Sw.attr) + '.csv', 'text/csv', '.csv'); });
    view.querySelectorAll('.gsPng').forEach(b=>b.addEventListener('click',()=>swExport(b.getAttribute('data-cv').slice(5))));
    const saved=gsState.swath;
    if (saved && saved.layer===L.id && hasBm && (saved.modelId==null || saved.modelId===bmodel.id) &&
        attrs.includes(saved.attr) && saved.variable===L.cols[col] && (saved.noNeg==null || saved.noNeg===noNeg)) {
      $('gsSwAttr').value=saved.attr; $('gsSwW').value=saved.w; $('gsSwOnly').checked=!!saved.only;
      for(const axis of ['x','y','z'])if(saved.res[axis])drawSw(saved.res[axis]);
      $('gsSwInfo').textContent=swMessage(saved); $('gsSwCsv').disabled=!swDrawn.size;
    }
    for(const id of ['gsSwAttr','gsSwVar','gsSwW','gsSwOnly']) {
      $(id).addEventListener('input',()=>{
        if(swDrawn.size)$('gsSwInfo').textContent=swMessage(gsState.swath)+' · Gere novamente para aplicar os parâmetros escolhidos.';
      });
    }
  }
  /* KRIGUI-END */
  /* REPORT-START — v2.09: relatório único em DOCX (figuras salvas no painel + tabelas) */
  var gsReport = { items: [], title: '', author: '' };
  function gsCrc32Tab() { if (gsCrc32Tab.t) return gsCrc32Tab.t; var t = new Uint32Array(256); for (var i = 0; i < 256; i++) { var c = i; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } gsCrc32Tab.t = t; return t; }
  function gsCrc32(u8) { var t = gsCrc32Tab(), c = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) c = t[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function gsUtf8(s) { return new TextEncoder().encode(s); }
  /* zip sem compressão (método 0) — suficiente para o Word/LibreOffice */
  function gsZipStore(files) {
    var parts = [], central = [], off = 0, d = new Date(), dosT = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF, dosD = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
    function u16(v) { return [v & 255, (v >>> 8) & 255]; } function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
    files.forEach(function (f) {
      var name = gsUtf8(f.name), data = f.data instanceof Uint8Array ? f.data : gsUtf8(f.data), crc = gsCrc32(data);
      var loc = new Uint8Array([].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(dosT), u16(dosD), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0)));
      parts.push(loc, name, data);
      central.push(new Uint8Array([].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(dosT), u16(dosD), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off))), name);
      off += loc.length + name.length + data.length;
    });
    var cdLen = central.reduce(function (q, c) { return q + c.length; }, 0);
    var end = new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(cdLen), u32(off), u16(0)));
    var all = parts.concat(central, [end]), total = all.reduce(function (q, c) { return q + c.length; }, 0), out = new Uint8Array(total), p = 0; all.forEach(function (c) { out.set(c, p); p += c.length; }); return out;
  }
  function gsXml(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  /* doc.blocks: {h1|h2|p|caption: texto} | {table:{head:[..], rows:[[..]]}} | {img:{png:Uint8Array,w,h,caption}} | {pagebreak:true} */
  /* Larguras das colunas de uma tabela do Word, em twips, pelo conteúdo. O Word e o LibreOffice partem um número ao
     meio quando a coluna é estreita: o número fica inteiro, e a letra diminui só se nem assim couber. Nome comprido no
     cabeçalho diminui até 2 pt para caber numa palavra só; se ainda não couber, a letra volta e ele quebra em duas
     linhas. As medidas são de uma letra larga, porque a Signika pode não estar no computador de quem abre. */
  function gsDocxTable(table,total=9000){
    const rows=[table.head,...table.rows].map(r=>table.head.map((_,i)=>String(r[i]??'')));
    const units=ch=>/[0-9]/.test(ch)?.64:/[.,:;'|!ijlI ()\[\]\/]/.test(ch)?.37:/[mwMW%−+—]/.test(ch)?.98:/[A-ZÀ-Þ]/.test(ch)?.75:.63;
    const measure=(text,size,bold)=>[...text].reduce((sum,ch)=>sum+units(ch),0)*size*10*(bold?1.12:1);
    const sum=list=>list.reduce((a,b)=>a+b,0),margin=200,first=rows[0].length>6?18:22;
    const word=(text,size,bold)=>Math.max(0,...text.split(/\s+/).map(w=>/^[\d.,−+-]+$/.test(w)?measure(w,size,bold):Math.min(measure(w,size,bold),total*.3)));
    const widest=(size,f,from=0)=>rows[0].map((_,i)=>margin+rows.reduce((m,r,ri)=>ri<from?m:Math.max(m,f(r[i],size,ri===0)),0));
    let size=first;
    while(size>first-4&&sum(widest(size,word))>total)size-=1;
    if(sum(widest(size,word))>total)for(size=first;size>12&&sum(widest(size,word,1))>total;)size-=1;
    const share=(list,weight)=>{const rest=total-sum(list),w=sum(weight);return list.map((v,i)=>v+(w>0?rest*weight[i]/w:rest/list.length));};
    const ideal=widest(size,measure),least=widest(size,word),body=widest(size,word,1),over=(a,b)=>a.map((v,i)=>Math.max(0,v-b[i]));
    const width=sum(ideal)<=total?share(ideal,ideal.map(()=>1)):sum(least)<=total?share(least,over(ideal,least))
      :sum(body)<=total?share(body,over(least,body)):body.map(w=>w*total/sum(body));
    const cols=width.map(Math.floor);cols[cols.length-1]+=total-sum(cols);
    return {size,cols};
  }
  function gsDocxBuild(doc) {
    var body = [], rels = [], media = [], rid = 10, imgId = 1, MAXW = 9000 * 635;   /* 9000 twips ≈ 15,9 cm em EMU */
    function run(text, opts) { opts = opts || {}; return '<w:r><w:rPr>' + (opts.b ? '<w:b/>' : '') + (opts.sz ? '<w:sz w:val="' + opts.sz + '"/>' : '') + (opts.color ? '<w:color w:val="' + opts.color + '"/>' : '') + '</w:rPr><w:t xml:space="preserve">' + gsXml(text) + '</w:t></w:r>'; }
    function para(text, style, opts) { var lines = String(text).split('\n'); return '<w:p><w:pPr>' + (style ? '<w:pStyle w:val="' + style + '"/>' : '') + (opts && opts.center ? '<w:jc w:val="center"/>' : '') + '</w:pPr>' + lines.map(function (l, i) { return (i ? '<w:r><w:br/></w:r>' : '') + run(l, opts); }).join('') + '</w:p>'; }
    doc.blocks.forEach(function (b) {
      if (b.h1 != null) body.push(para(b.h1, 'Heading1')); else if (b.h2 != null) body.push(para(b.h2, 'Heading2')); else if (b.title != null) body.push(para(b.title, 'Title', { center: true })); else if (b.sub != null) body.push(para(b.sub, 'Subtitle', { center: true }));
      else if (b.p != null) body.push(para(b.p, null, b.mono ? { sz: 18 } : null)); else if (b.caption != null) body.push(para(b.caption, 'Caption', { center: true }));
      else if (b.pagebreak) body.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
      else if (b.table) { var T = b.table, fit = gsDocxTable(T); body.push('<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/><w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(function (e) { return '<w:' + e + ' w:val="single" w:sz="4" w:space="0" w:color="D5E1E5"/>'; }).join('') + '</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:left w:w="90" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>' + fit.cols.map(function (w) { return '<w:gridCol w:w="' + w + '"/>'; }).join('') + '</w:tblGrid>' + [T.head].concat(T.rows).map(function (r, ri) { return '<w:tr><w:trPr><w:cantSplit/>' + (ri === 0 ? '<w:tblHeader/>' : '') + '</w:trPr>' + r.map(function (cell, ci) { return '<w:tc><w:tcPr><w:tcW w:w="' + fit.cols[ci] + '" w:type="dxa"/>' + (ri === 0 ? '<w:shd w:val="clear" w:color="auto" w:fill="184C5C"/>' : '') + '</w:tcPr><w:p><w:pPr><w:spacing w:before="20" w:after="20"/>' + (ci > 0 && ri > 0 ? '<w:jc w:val="right"/>' : '') + '</w:pPr>' + run(cell, { b: ri === 0, sz: fit.size, color: ri === 0 ? 'FFFFFF' : '203747' }) + '</w:p></w:tc>'; }).join('') + '</w:tr>'; }).join('') + '</w:tbl>'); body.push(para('', null)); }
      else if (b.img) { var im = b.img, id = rid++, name = 'image' + (imgId++) + '.png', cx = im.w * 9525, cy = im.h * 9525; if (cx > MAXW) { cy = Math.round(cy * MAXW / cx); cx = MAXW; } media.push({ name: name, data: im.png }); rels.push('<Relationship Id="rId' + id + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/' + name + '"/>');
        body.push('<w:p><w:pPr><w:jc w:val="center"/><w:keepNext/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + cx + '" cy="' + cy + '"/><wp:docPr id="' + id + '" name="' + name + '"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="' + id + '" name="' + name + '"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId' + id + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>');
        if (im.caption) body.push(para(im.caption, 'Caption', { center: true })); }
    });
    var NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"';
    var document = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ' + NS + '><w:body>' + body.join('') + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>';
    var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Signika" w:hAnsi="Signika" w:eastAsia="Signika" w:cs="Signika"/><w:sz w:val="24"/><w:color w:val="203747"/><w:lang w:val="pt-BR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="2400" w:after="240"/></w:pPr><w:rPr><w:b/><w:sz w:val="52"/><w:color w:val="184C5C"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:basedOn w:val="Normal"/><w:rPr><w:sz w:val="28"/><w:color w:val="46606B"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="360" w:after="120"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="34"/><w:color w:val="184C5C"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="28"/><w:color w:val="184C5C"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Caption"><w:name w:val="caption"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="40" w:after="200"/></w:pPr><w:rPr><w:sz w:val="20"/><w:color w:val="46606B"/></w:rPr></w:style></w:styles>';
    var files = [
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>' },
      { name: 'docProps/core.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>' + gsXml(doc.title || '') + '</dc:title><dc:creator>' + gsXml(doc.author || 'GeoMine') + '</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">' + new Date().toISOString() + '</dcterms:created></cp:coreProperties>' },
      { name: 'word/document.xml', data: document },
      { name: 'word/styles.xml', data: styles },
      { name: 'word/_rels/document.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' + rels.join('') + '</Relationships>' }
    ];
    media.forEach(function (m) { files.push({ name: 'word/media/' + m.name, data: m.data }); });
    return gsZipStore(files);
  }
  async function gsReportGoogleDocs(reportOrFactory){
    const drive=window.GeoMineDriveSave;
    if(!drive?.createReportDocument)throw Error('O Google Drive está indisponível para esta sessão do GeoMine.');
    return drive.createReportDocument(async()=>{
      const doc=await (typeof reportOrFactory==='function'?reportOrFactory():reportOrFactory);
      if(!doc?.blocks?.length)throw Error('Inclua dados no relatório antes de gerar o documento.');
      const mime='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      return {name:String(doc.title||'Relatório de modelagem geológica').trim(),blob:new Blob([gsDocxBuild(doc)],{type:mime})};
    });
  }
  /* figura vinda de um canvas → item do relatório */
  function gsReportAdd(cv, caption) {
    if (!cv || !cv.toBlob) return;
    var w = cv.width, h = cv.height, url = cv.toDataURL('image/png');
    cv.toBlob(function (blob) { if (!blob) return; blob.arrayBuffer().then(function (buf) { gsReport.items.push({ png: new Uint8Array(buf), w: w, h: h, caption: caption || '', url: url, when: new Date() }); setFileNote('Figura adicionada ao relatório (' + gsReport.items.length + '): ' + (caption || ''), 'ok'); var badge = $('gsRepBadge'); if (badge) badge.textContent = gsReport.items.length; }); }, 'image/png');
  }
  function gsCardCaption(cv) { var card = cv.closest ? cv.closest('.gsCard') : null, t = card ? card.querySelector('b') : null, sub = $(cv.id + 'Sub'); return gsCaptionText((t ? t.textContent : (gsState.tab || 'figura')) + (gsState.var ? ' — ' + gsState.var : '') + (sub && sub.textContent ? ' (' + sub.textContent.split('\n')[0] + ')' : '')); }
  /* O número da etapa só vale na tela, e a fonte do PDF não tem esse sinal nem o de perpendicular. */
  function gsCaptionText(text) { return text.replace(/^[①-⑳]\s*/, '').replace(/⟂/g, 'perpendicular'); }
  function gsReportImage(canvas,caption){
    const url=canvas.toDataURL('image/png');
    const data=atob(url.slice(url.indexOf(',')+1));
    const png=Uint8Array.from(data,ch=>ch.charCodeAt(0));
    return {url,png,w:canvas.width,h:canvas.height,caption};
  }
  function gsReportChart({title,xTitle,yTitle,points,kind,xlow,xhigh,ylow,yhigh},caption){
    // Desenhe em unidades tipográficas estáveis e amostre em alta resolução para o A4.
    const W=760,H=350,canvas=document.createElement('canvas');
    canvas.width=W*3;canvas.height=H*3;
    const ctx=canvas.getContext('2d');
    ctx.scale(3,3);ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);
    function label(text,x,y,size,align='left',bold=false,limit=W-60){
      ctx.fillStyle=bold?'#184c5c':'#40596b';ctx.font=(bold?'600 ':'400 ')+size+'px Signika, Arial, sans-serif';
      ctx.textAlign=align;ctx.fillText(text,x,y,limit);
    }
    function line(x0,y0,x1,y1,color,weight=1){
      ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);
      ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.stroke();
    }
    function extent(low,high){
      if(low!==high)return [low,high];
      const d=Math.abs(low)*.02||.5;
      return [low-d,high+d];
    }
    [xlow,xhigh]=extent(xlow,xhigh);[ylow,yhigh]=extent(ylow,yhigh);
    const xstep=swStep(xhigh-xlow,6);
    const ystep=kind==='bars'?Math.max(1,swStep(yhigh-ylow,5)):swStep(yhigh-ylow,5);
    const ymin=Math.floor(ylow/ystep)*ystep,ymax=Math.ceil(yhigh/ystep)*ystep;
    const xs=swTicks(xlow,xhigh,xstep),ys=swTicks(ymin,ymax,ystep);
    const xf=swTickFormat(xstep),yf=swTickFormat(ystep);
    ctx.font='400 13px Signika, Arial, sans-serif';
    const left=28+Math.max(25,...ys.map(v=>ctx.measureText(yf.format(v)).width)),right=W-32,top=72,bottom=H-56;
    const X=n=>left+(n-xlow)/(xhigh-xlow)*(right-left),Y=n=>bottom-(n-ymin)/(ymax-ymin)*(bottom-top);
    label(title,22,29,21,'left',true);
    label(yTitle,left,top-12,14,'left',true);
    for(const n of ys){line(left,Y(n),right,Y(n),'#d9e3e8');label(yf.format(n),left-8,Y(n)+4,13,'right');}
    for(const n of xs){label(xf.format(n),X(n),bottom+20,13,'center');}
    label(xTitle,(left+right)/2,H-8,15,'center',true);
    ctx.save();ctx.beginPath();ctx.rect(left-2,top-2,right-left+4,bottom-top+4);ctx.clip();
    if(kind==='scatter'){
      ctx.setLineDash([7,4]);line(X(xlow),Y(xlow),X(xhigh),Y(xhigh),'#ac522c',1.8);ctx.setLineDash([]);
    }
    ctx.fillStyle=kind==='scatter'?'rgba(25,99,132,.52)':'#27798a';
    if(kind==='line'){
      ctx.strokeStyle='#27798a';ctx.lineWidth=2.8;ctx.beginPath();
      points.forEach(([x,y],i)=>i?ctx.lineTo(X(x),Y(y)):ctx.moveTo(X(x),Y(y)));ctx.stroke();
    }
    for(const [x,y,edge] of points){
      if(kind==='bars'){
        const w=X(edge)-X(x);
        ctx.fillRect(X(x)+w*.045,Y(y),w*.91,Y(0)-Y(y));
      }else{
        ctx.beginPath();ctx.arc(X(x),Y(y),kind==='scatter'?2.1:3.4,0,Math.PI*2);ctx.fill();
      }
    }
    ctx.restore();line(left,bottom,right,bottom,'#93a5b2');
    return gsReportImage(canvas,caption);
  }
  function gsReportBuild(){
    const L=compLayerById($('gsComp')?.value),col=parseInt($('gsVar')?.value,10);
    const variable=L?.cols[col],noNeg=!!$('gsNoNeg')?.checked;
    const projectName=typeof S!=='undefined'?(S.currentProjectName||S.projectMeta?.name||''):'';
    const title=gsReport.title.trim()||('Relatório de modelagem geológica'+(projectName?' — '+projectName:''));
    const author=gsReport.author.trim();
    const blocks=[{title},{sub:[author,new Date().toLocaleDateString('pt-BR')].filter(Boolean).join(' · ')}];
    const enabled=id=>!!$(id)?.checked;
    const num=v=>v==null||!Number.isFinite(Number(v))?'—':swNumbers.format(Number(v));
    const section=name=>blocks.push({h1:++sectionNumber+'. '+name});
    const tab=(head,rows)=>blocks.push({table:{head,rows:rows.map(row=>row.map(x=>String(x??'—')))}});
    const image=im=>blocks.push({img:{...im,caption:'Figura '+(++figureNumber)+'. '+im.caption}});
    const statsOn=enabled('gsRepStat');
    const P=statsOn&&L&&variable?gsSamples(L,col,{noNeg}):null;
    const s=P?gsStats(P.v):null;
    const expectedModel=result=>!!bmodel&&(result?.modelId==null||String(result.modelId)===String(bmodel.id));
    const k=gsState.krig,cv=gsState.cv,sw=gsState.swath;
    const sameComp=k?.compositeId!=null?String(L?.id)===String(k.compositeId):L?.name===k?.layer;
    const estimate=enabled('gsRepKrig')&&k&&expectedModel(k)&&(!L||sameComp&&k.variable===variable)?k:null;
    const validation=enabled('gsRepCV')&&L&&cv?.layer===L.id&&cv.col===col?cv:null;
    const swath=enabled('gsRepSwath')&&L&&sw?.layer===L.id&&expectedModel(sw)?sw:null;
    const resource=enabled('gsRepRes')?host.resources?.():null;
    const variogram=enabled('gsRepVario')&&!!variable&&gsState.modelKey===L.id+'|'+col&&kgHasModel();
    let sectionNumber=0,figureNumber=0;
    section('Síntese e origem dos dados');
    if(L)blocks.push({p:'O compósito '+L.name+' contém '+num(L.rows.length)+' registros.'+
      (s?' Para '+variable+', '+num(s.n)+' registros com coordenadas e valor válidos entraram na análise. A média foi '+num(s.mean)+' e a mediana, '+num(s.median)+'.':'')});
    const info=[];
    if(projectName)info.push(['Projeto',projectName]);
    if(L){info.push(['Compósito',L.name]);if(L.crs)info.push(['Sistema de coordenadas',L.crs]);}
    const source=L?.source;
    if(source?.kind==='boreholes'){
      if(source.layers?.length)info.push(['Camada de sondagens',source.layers.join(', ')]);
      if(source.table)info.push(['Tabela de origem',source.table]);
      if(source.length!=null)info.push(['Suporte amostral',source.length>0?'Compósitos de '+num(source.length)+' m':'Intervalos originais de análise']);
      if(source.coverage>0)info.push(['Cobertura mínima',num(source.coverage)+' %']);
      if(source.lithology?.length)info.push(['Filtro litológico',source.lithology.join(', ')]);
    }
    if(variable)info.push(['Variável selecionada',variable]);
    if(bmodel)info.push(['Modelo de blocos',bmodel.name]);
    if(estimate)info.push(['Estimativa',KG_METHOD[estimate.params?.method||'ok']+' · '+estimate.out]);
    if(P?.hole){const ids=new Set(P.hole.filter(Boolean));if(ids.size)info.push(['Furos com valor válido para '+variable,num(ids.size)]);}
    if(info.length)tab(['Origem','Identificação'],info);
    if(!L&&!bmodel&&!gsReport.items.length)blocks.push({p:'O projeto ainda não contém compósitos, modelo de blocos ou figuras para relatar.'});
    if(statsOn&&L){
      section('Distribuição das amostras');
      blocks.push({p:'Cada registro com coordenadas e valor numérico válidos tem o mesmo peso nas estatísticas.'+
        (noNeg?' O filtro de valores negativos está ligado.':' Valores negativos são incluídos.')});
      if(s){
        const bins=s.min===s.max?1:Math.min(24,Math.max(4,Math.ceil(Math.log2(s.n)+1)));
        const spread=s.min===s.max?(Math.abs(s.min)*.02||.5):0;
        const lo=s.min-spread,hi=s.max+spread;
        const h=gsHistogram(P.v,bins,lo,hi,false);
        image(gsReportChart({title:'Distribuição de '+variable,xTitle:variable,yTitle:'Número de amostras',
          kind:'bars',xlow:lo,xhigh:hi,ylow:0,yhigh:Math.max(...h.counts),points:h.counts.map((count,i)=>[h.edges[i],count,h.edges[i+1]])},
          'Histograma de '+variable+' no compósito '+L.name+'. '+num(h.total)+' amostras em '+num(bins)+(bins===1?' classe.':' classes de mesma largura.')));
      }else if(variable){blocks.push({p:'Nenhum registro de '+variable+' atende ao filtro atual.'});}
      const cols=gsNumericCols(L);
      if(cols.length){
        const all=cols.map(i=>i===col?s:gsStats(gsSamples(L,i,{noNeg}).v));
        // Cabeçalhos extensos podem quebrar em duas linhas sem comprimir a folha A4.
        for(let i=0;i<cols.length;i+=4){
          const slice=cols.slice(i,i+4);
          const measures=gsStatRows({});
          tab(['Medida',...slice.map(c=>L.cols[c])],measures.map(([name],ri)=>[name,...slice.map((_,j)=>{
            const value=all[i+j];if(!value)return ri===0?'0':'—';
            const r=gsStatRows(value)[ri];return gsFmt(r[1],r[2]);
          })]));
        }
      }
    }
    if(variogram){
      section('Continuidade espacial');
      const m=gsState.model,ex=gsExportModel(m,variable);
      blocks.push({p:'O modelo de variograma de '+variable+' descreve a variação espacial por direção. O efeito pepita é '+num(m.c0)+
        ' e o patamar total é '+num(m.st.reduce((a,r)=>a+r.c,m.c0))+'.'});
      tab(['Estrutura','Contribuição','Alcance maior (m)','Intermediário (m)','Menor (m)'],
        m.st.map(r=>[({sph:'Esférica',exp:'Exponencial',gau:'Gaussiana'})[r.type]||r.type,num(r.c),num(r.a1),num(r.a2),num(r.a3)]));
      blocks.push({p:'Azimute '+num(m.ang1)+'°, mergulho '+num(m.ang2)+'° e rotação '+num(m.ang3)+'°.'});
      const omni=gsState.vario?.layer===L.id&&gsState.vario.col===col?gsState.vario.omni:null;
      if(omni?.fit)blocks.push({p:'Ajuste '+(omni.mode==='dh'?'ao longo do furo':'omnidirecional')+
        ' com passo de '+num(omni.lag)+' m e '+num(omni.pairs)+' pares.'});
      blocks.push({h2:'Parâmetros GSLIB (kt3d)'},{p:ex.gslib,mono:true});
    }
    if(estimate){
      const k=estimate,p=k.params||{},method=KG_METHOD[p.method||'ok']||p.method||'Estimativa';
      section('Estimativa do modelo de blocos');
      blocks.push({p:method+' para '+k.variable+' a partir de '+num(k.nSamples)+' amostras do compósito '+k.layer+
        (k.nHoles?' em '+num(k.nHoles)+' furos':'')+'. O atributo de saída é '+k.out+(k.when?' e a execução foi registrada em '+k.when:'')+'.'});
      const triple=(v,sep)=>v.map(num).join(sep);
      const rows=[['Raios de busca (m)',triple([p.r1,p.r2,p.r3],' / ')],
        ['Azimute, mergulho e rotação (°)',triple([p.ang1,p.ang2,p.ang3],' / ')],
        ['Amostras por estimativa (mín. / máx.)',triple([p.minN,p.maxN],' / ')],
        ['Máximo por furo',p.maxPerHole||'Sem limite'],
        ['Busca por octantes',p.octant?'Mín. '+num(p.minOct)+' octantes e máx. '+num(p.maxPerOct)+' amostras por octante':'Desligada']];
      if(p.disc)rows.push(['Discretização',triple([p.disc.nx,p.disc.ny,p.disc.nz],' × ')+' pontos']);
      if(p.mult)rows.push(['Múltiplos do bloco na estimativa',triple([p.mult.x,p.mult.y,p.mult.z],' × ')]);
      if(Number.isFinite(k.total)&&Number.isFinite(k.skipped))rows.push(['Blocos estimados / elegíveis',num(k.nEst)+' / '+num(k.total-k.skipped)]);
      if(p.method==='idw'&&p.power!=null)rows.push(['Potência',num(p.power)]);
      rows.push(['Média dos blocos estimados',num(k.mean)],['Mínimo / máximo',num(k.emin)+' / '+num(k.emax)]);
      if(k.secs!=null)rows.push(['Duração',num(k.secs)+' s']);
      tab(['Parâmetro','Valor'],rows);
      if(p.cls?.on&&k.cls){
        blocks.push({h2:'Classes atribuídas na estimativa'},{p:'A classe Medido requer eficiência ≥\u00a0'+num(p.cls.ke1)+' e ao menos '+num(p.cls.h1)+
          ' furos. A classe Indicado requer eficiência ≥\u00a0'+num(p.cls.ke2)+' e ao menos '+num(p.cls.h2)+' furos. Os demais blocos estimados recebem a classe Inferido.'});
        tab(['Classe','Blocos','Proporção (%)'],[1,2,3].map(c=>[KG_CLASS[c],num(k.cls[c]),k.nEst?num(100*k.cls[c]/k.nEst):'—']));
      }
    }
    if(validation){
      const c=validation,st=c.stats;
      section('Validação cruzada');
      blocks.push({p:'O método '+(KG_METHOD[c.params?.method||'ok']||'registrado')+' estima cada amostra excluindo '+(c.excludeHole?'todas as amostras do mesmo furo':'a própria amostra')+
        ' da vizinhança. O erro é o valor estimado menos o observado.'});
      tab(['Medida','Resultado'],[['Amostras estimadas / avaliadas',num(st.nEst)+' / '+num(st.n)],
        ['Média observada / estimada',num(st.meanT)+' / '+num(st.meanE)],['Erro médio',num(st.me)],['Erro absoluto médio',num(st.mae)],
        ['Raiz do erro quadrático médio (RMSE)',num(st.rmse)],['Correlação',num(c.fit?.r)],['Inclinação de observado em função de estimado',num(c.fit?.slope)],
        ['Erro padronizado (média / variância)',num(st.zmean)+' / '+num(st.zvar)]]);
      const pairs=[];let lo=Infinity,hi=-Infinity;
      for(let i=0;i<c.est.length;i++){
        const t=c.tru[i],e=c.est[i];if(!Number.isFinite(t)||!Number.isFinite(e))continue;
        pairs.push([t,e]);lo=Math.min(lo,t,e);hi=Math.max(hi,t,e);
      }
      if(pairs.length)image(gsReportChart({title:'Observado e estimado · '+variable,xTitle:'Valor observado',yTitle:'Valor estimado',
        points:pairs,kind:'scatter',xlow:lo,xhigh:hi,ylow:lo,yhigh:hi},'Validação de '+variable+'. Cada ponto corresponde a uma amostra estimada. A diagonal indica igualdade entre os dois valores.'));
    }
    if(swath&&Object.values(swath.res||{}).some(r=>r?.rows?.length)){
      section('Validação por fatias espaciais');
      blocks.push({p:'Os Swath plots comparam o atributo '+swath.attr+' dos blocos com '+swath.variable+' do compósito '+L.name+
        ' em fatias de '+num(swath.w)+' m. As curvas mostram a média de cada fatia e as barras indicam quantas amostras sustentam essa média.'+
        (swath.only?' Blocos com valor zero foram excluídos.':'')+(swath.noNeg?' Amostras com valor negativo foram excluídas.':'')});
      for(const axis of ['x','y','z']){
        const r=swath.res[axis];if(!r?.rows?.length)continue;
        const cv=document.createElement('canvas');swPaint(cv,r,840,520,3,true);
        image(gsReportImage(cv,'Swath do eixo '+axis.toUpperCase()+' ('+swAxes[axis]+'). '+r.attr+' nos blocos e '+r.variable+' nas amostras.'));
      }
    }
    if(resource){
      section('Tonelagem e teor de corte');
      blocks.push({p:resource.text});tab(resource.head,resource.rows);
      const raw=resource.raw;
      if(raw?.noDensity)blocks.push({p:num(raw.noDensity)+' blocos sem densidade válida ficaram fora do cálculo.'});
      const cuts=(raw?.rows||[]).filter(r=>Number.isFinite(r.cutoff)&&Number.isFinite(r.by?.total?.tonnes));
      if(cuts.length>1){
        const pts=cuts.map(r=>[r.cutoff,r.by.total.tonnes]);
        const max=pts.reduce((m,p)=>Math.max(m,p[1]),0);
        const div=max>=1e6?1e6:max>=1000?1000:1,unit=div===1e6?'Mt':div===1000?'mil t':'t';
        image(gsReportChart({title:'Tonelagem acima do corte',xTitle:resource.head[0],yTitle:'Tonelagem ('+unit+')',
          points:pts.map(([x,y])=>[x,y/div]),kind:'line',xlow:pts[0][0],xhigh:pts[pts.length-1][0],ylow:0,yhigh:max/div},
          'Tonelagem total dos blocos elegíveis cujo teor atinge ou supera cada corte.'));
      }
    }
    if(gsReport.items.length){
      section('Figuras selecionadas');for(const item of gsReport.items)image(item);
    }
    return {title,author,blocks};
  }
  let gsReportFontsReady;
  function gsLoadReportFonts(){
    if(!gsReportFontsReady){
      const encoded=JSON.parse(document.getElementById('gsPdfFonts').textContent);
      gsReportFontsReady=Promise.all([['regular.ttf','400'],['bold.ttf','700']].map(async([key,weight])=>{
        const font=new FontFace('Signika','url(data:font/ttf;base64,'+encoded[key]+')',{weight});
        document.fonts.add(await font.load());
      }));
    }
    return gsReportFontsReady;
  }
  function gsReportPDF(doc) {
    if (!window.pdfMake) {
      const script=document.createElement('script');
      script.textContent=document.getElementById('gsPdfEngine').textContent;
      document.head.append(script);
      script.remove();
    }
    const paper='#184C5C', rule='#D5E1E5';
    const styles={
      title:{fontSize:22,bold:true,color:paper,margin:[0,5,0,8]},
      sub:{fontSize:12,color:'#496371',margin:[0,0,0,5]},
      h1:{fontSize:17,bold:true,color:paper,margin:[0,14,0,6]},
      h2:{fontSize:14,bold:true,color:paper,margin:[0,10,0,4]},
      caption:{fontSize:10,color:'#405660',margin:[0,4,0,9]}
    };
    const content=[];
    let newPage=false;
    for(const b of doc.blocks){
      let node;
      if(b.pagebreak){newPage=true;continue;}
      if(b.table){
        const t=b.table;
        const cell=(v,i,header)=>({text:String(v??'—'),color:header?'white':'#25363D',bold:header,alignment:!header&&i>0&&/^[\d−+-][\d\s.,%−+-]*$/.test(String(v))?'right':'left'});
        node={table:{headerRows:1,keepWithHeaderRows:1,widths:t.head.map(()=>'*'),body:[t.head.map((v,i)=>cell(v,i,true)),...t.rows.map(row=>t.head.map((_,i)=>cell(row[i],i,false)))]},
          fontSize:t.head.length>6?9:10.5,margin:[0,3,0,10],
          layout:{fillColor:i=>!i?paper:i%2===0?'#F3F7F8':null,hLineWidth:i=>i?.45:0,hLineColor:()=>rule,vLineWidth:()=>0,paddingTop:()=>3,paddingBottom:()=>3}};
      }else if(b.img){
        node={unbreakable:true,margin:[0,6,0,5],stack:[{image:b.img.url,fit:[480,380],alignment:'center'},{text:b.img.caption||'',style:'caption'}]};
      }else{
        const k=['title','sub','h1','h2','p','caption'].find(k=>b[k]!=null);
        if(!k||!b[k])continue;
        node={text:String(b[k]),style:k==='p'?undefined:k,headlineLevel:k==='h1'?1:k==='h2'?2:undefined};
        if(k==='p')node.margin=[0,0,0,6];
      }
      if(newPage&&content.length)node.pageBreak='before';
      newPage=false;content.push(node);
    }
    const fonts={Signika:{normal:'regular.ttf',bold:'bold.ttf',italics:'regular.ttf',bolditalics:'bold.ttf'}};
    const layout={info:{title:doc.title,author:doc.author||'GeoMine'},pageSize:'A4',pageMargins:[51,54,51,48],
      defaultStyle:{font:'Signika',fontSize:12,color:'#24333C',lineHeight:1.15},styles,content,
      header:{columns:[{text:'GeoMine',bold:true,color:paper},{text:'Modelagem geológica',alignment:'right',color:'#536D75'}],fontSize:10,margin:[51,21,51,0]},
      footer:(page,total)=>({text:page+' / '+total,alignment:'right',fontSize:9,color:'#536D75',margin:[51,13,51,0]}),
      pageBreakBefore:(node,following)=>Boolean(node.headlineLevel&&!following.length)};
    const files=JSON.parse(document.getElementById('gsPdfFonts').textContent);
    return new Promise((resolve,reject)=>{
      const pdf=window.pdfMake.createPdf(layout,{},fonts,files);
      const stream=pdf.getStream(),chunks=[];
      stream.on('error',reject);
      stream.on('data',chunk=>chunks.push(chunk));
      stream.on('end',()=>resolve(new Blob(chunks,{type:'application/pdf'})));
      stream.end();
    });
  }
  function gsReportPreview(doc,box){
    const add=(el,tag,value)=>{const n=document.createElement(tag);if(value!=null)n.textContent=value;el.append(n);return n;};
    const article=document.createElement('article');article.className='gsRepPaper';
    add(article,'header','GeoMine  /  Modelagem geológica');
    for(const b of doc.blocks){
      if(b.pagebreak)continue;
      if(b.table){
        const wrap=add(article,'div');wrap.className='gsRepTableWrap';
        const t=add(wrap,'table'),head=add(add(t,'thead'),'tr'),body=add(t,'tbody');
        for(const value of b.table.head)add(head,'th',value).scope='col';
        for(const row of b.table.rows){const tr=add(body,'tr');for(const v of row)add(tr,'td',v);}
      }else if(b.img){
        const fig=add(article,'figure'),img=add(fig,'img');img.src=b.img.url;img.alt=b.img.caption||'Gráfico';img.width=b.img.w;img.height=b.img.h;
        if(b.img.caption)add(fig,'figcaption',b.img.caption);
      }else{
        const tags={title:'h1',h1:'h2',h2:'h3',sub:'div',p:'p',caption:'small'};
        for(const [kind,tag] of Object.entries(tags))if(b[kind]){const el=add(article,tag,b[kind]);el.className='gsRep-'+kind;}
      }
    }
    box.replaceChildren(article);
  }
  function gsTabReport(L, col, noNeg, ctl, view) {
    const sections=[['Stat','Estatística e distribuição'],['Vario','Variografia'],['Krig','Estimativa dos blocos'],['CV','Validação cruzada'],['Swath','Swath plots por eixo'],['Res','Tonelagem e teor de corte']];
    const selection=gsReport.sections||(gsReport.sections={});
    ctl.innerHTML='<div class="gsRepControls"><h3>Relatório de modelagem</h3>'+
      gsInput('gsRepTitle','Título','<input {id} type="text" maxlength="256" placeholder="Relatório de modelagem geológica">')+
      gsInput('gsRepAuthor','Autor ou empresa','<input {id} type="text" maxlength="200">')+
      '<fieldset><legend>Incluir no relatório</legend>'+sections.map(([key,label])=>
        '<label><input type="checkbox" id="gsRep'+key+'" '+(selection[key]===false?'':'checked')+'> '+label+'</label>').join('')+
      '</fieldset><div class="gsRepFormats"><button type="button" class="btn" id="gsRepPdf">Baixar PDF</button><button type="button" class="ghost" id="gsRepDocs">Criar no Google Docs</button></div>'+
      '<p id="gsRepStatus" role="status" aria-live="polite"></p><details><summary>Outras opções</summary><button class="ghost" id="gsRepGen">Baixar DOCX</button></details></div>';
    view.innerHTML='<div id="gsRepPreview"></div><details id="gsRepGallery" class="gsRepGallery"><summary id="gsRepCount"></summary><div id="gsRepList"></div><button class="ghost" id="gsRepClear">Limpar figuras adicionais</button></details>';
    const paper=$('gsRepPreview'),status=$('gsRepStatus'),title=$('gsRepTitle'),author=$('gsRepAuthor');
    title.value=gsReport.title||'';author.value=gsReport.author||'';
    function render(){
      try{if(paper.isConnected)gsReportPreview(gsReportBuild(),paper);}
      catch(err){paper.textContent='Não foi possível montar a prévia. '+(err.message||err);}
    }
    title.addEventListener('input',()=>{gsReport.title=title.value;});
    author.addEventListener('input',()=>{gsReport.author=author.value;});
    for(const input of [title,author])input.addEventListener('change',render);
    for(const [key] of sections)$('gsRep'+key).onchange=e=>{selection[key]=e.target.checked;render();};
    $('gsRepList').addEventListener('change',render);
    function list() {
      const box=$('gsRepList');box.replaceChildren();
      $('gsRepGallery').hidden=gsReport.items.length===0;
      $('gsRepCount').textContent='Figuras adicionais ('+gsReport.items.length+')';
      render();
      gsReport.items.forEach(function (it, i) {
        var row = document.createElement('div'); row.style.cssText = 'display:flex;gap:10px;align-items:center;background:var(--panel-2);border:1px solid var(--line);border-radius:8px;padding:6px';
        row.innerHTML = '<img src="' + it.url + '" style="width:160px;height:auto;background:#fff;border-radius:4px;flex:none"><div style="flex:1;min-width:0"><div style="font-size:11px;color:var(--dim)">Figura ' + (i + 1) + '</div><input type="text" class="gsRepCap" data-i="' + i + '" value="' + escHtml(it.caption) + '" style="width:100%;padding:5px 7px;background:var(--panel);border:1px solid var(--line);border-radius:6px;color:var(--text);font-size:12px"></div><span style="display:flex;flex-direction:column;gap:3px"><button class="ghost gsRepUp" data-i="' + i + '" style="margin:0;padding:2px 8px">▲</button><button class="ghost gsRepDn" data-i="' + i + '" style="margin:0;padding:2px 8px">▼</button><button class="ghost gsRepDel" data-i="' + i + '" style="margin:0;padding:2px 8px">✕</button></span>';
        box.appendChild(row);
      });
      box.querySelectorAll('.gsRepCap').forEach(function (e) { e.addEventListener('input', function () { gsReport.items[+e.getAttribute('data-i')].caption = e.value; }); });
      box.querySelectorAll('.gsRepUp').forEach(function (e) { e.addEventListener('click', function () { var i = +e.getAttribute('data-i'); if (i > 0) { var t = gsReport.items[i]; gsReport.items[i] = gsReport.items[i - 1]; gsReport.items[i - 1] = t; list(); } }); });
      box.querySelectorAll('.gsRepDn').forEach(function (e) { e.addEventListener('click', function () { var i = +e.getAttribute('data-i'); if (i < gsReport.items.length - 1) { var t = gsReport.items[i]; gsReport.items[i] = gsReport.items[i + 1]; gsReport.items[i + 1] = t; list(); } }); });
      box.querySelectorAll('.gsRepDel').forEach(function (e) { e.addEventListener('click', function () { gsReport.items.splice(+e.getAttribute('data-i'), 1); list(); var badge = $('gsRepBadge'); if (badge) badge.textContent = gsReport.items.length; }); });
    }
    $('gsRepClear').onclick=()=>{ gsReport.items=[];list();if($('gsRepBadge'))$('gsRepBadge').textContent='0'; };
    async function generate(button,format){
      button.disabled=true;status.textContent=format==='docs'?'Criando documento no Google Drive…':'Preparando arquivo…';
      try{
        if(format==='docs'){
          const file=await gsReportGoogleDocs(async()=>{await gsLoadReportFonts();return gsReportBuild();});
          const link=document.createElement('a');
          link.href=file.url;link.target='_blank';link.rel='noopener';link.textContent='Abrir no Google Docs';
          status.replaceChildren(document.createTextNode('Documento criado. '),link);
        }else{
          await gsLoadReportFonts();
          const doc=gsReportBuild(), pdf=format==='pdf';
          const blob=pdf?await gsReportPDF(doc):new Blob([gsDocxBuild(doc)],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
          host.download(blob,projectSlug()+'_relatorio_modelagem.'+format);
          status.textContent='Arquivo '+format.toUpperCase()+' pronto para download.';
        }
      }catch(err){ status.textContent=err?.message||String(err); }
      finally{button.disabled=false;}
    }
    for(const [id,format] of [['gsRepPdf','pdf'],['gsRepDocs','docs'],['gsRepGen','docx']]){
      const b=$(id);b.onclick=()=>generate(b,format);
    }
    gsLoadReportFonts().then(()=>{if(paper.isConnected)list();},()=>{if(paper.isConnected)list();});
  }
  /* REPORT-END */
  function gsKgFields() { return ['kgR1', 'kgR2', 'kgR3', 'kgMinN', 'kgMaxN', 'kgMaxHole', 'kgOct', 'kgMaxOct', 'kgMinOct', 'kgMethod', 'kgPow', 'kgA1', 'kgA2', 'kgA3', 'kgDx', 'kgDy', 'kgDz', 'kgMx', 'kgMy', 'kgMz', 'kgOut', 'kgExtra', 'kgUseRestr', 'kgClass', 'kgKE1', 'kgH1', 'kgKE2', 'kgH2']; }
  function gsKgSnapshot() { var o = {}; if (!$('kgR1')) return null; gsKgFields().forEach(function (id) { var e = $(id); if (e) o[id] = e.type === 'checkbox' ? e.checked : e.value; }); return o; }
  function gsKgRestore(o) { if (!o || !$('kgR1')) return; gsKgFields().forEach(function (id) { var e = $(id); if (e && id in o) { if (e.type === 'checkbox') e.checked = !!o[id]; else e.value = o[id]; } }); }
  function gsSnapshot() {
    var models = {}; Object.keys(gsState.models).forEach(function (k) { var M = gsState.models[k]; if (M.st && M.st[0].c !== 1 && !M.guess) models[k] = M; });
    return JSON.parse(JSON.stringify({ models: models, krigUi: gsKgSnapshot() || gsState.krigUi || null, krig: gsState.krig || null }));
  }
  function gsRestore(o) {
    kgCancel(); gsState.models = o && o.models && typeof o.models === 'object' ? o.models : {}; gsState.modelKey = ''; gsState.model = gsBlankModel(); gsState.krig = o && o.krig || null; gsState.krigUi = o && o.krigUi || null;
    gsState.exp = gsState.map1 = gsState.map2 = gsState.scan = gsState.vario = gsState.cv = gsState.swath = null; gsReport.items = []; gsReport.sections = {}; gsReport.title = ''; gsKgRestore(gsState.krigUi);
  }
  function gsRestoreForm() { gsKgRestore(gsState.krigUi); }
  function gsForget(id) { Object.keys(gsState.models).forEach(function (k) { if (k.split('|')[0] === String(id)) delete gsState.models[k]; }); gsState.modelKey = ''; }
  return {
    show: gsShowTab, open: gsOpen, refresh: gsRefreshComp, refreshVars: gsRefreshVars, rename: gsRenameDialog, numericCols: gsNumericCols,
    setComposites: function (list) { compLayers = list; }, setModel: function (m) { bmodel = m; },
    snapshot: gsSnapshot, restore: gsRestore, restoreForm: gsRestoreForm, addFigure: gsReportAdd, axes: gsAxes2D, savePng: gsSavePng, forget: gsForget, state: gsState,
    run: kgRun, cancel: kgCancel, refreshEstimate: kgRefresh, hasModel: kgHasModel, useModel: gsUseModel, classNames: KG_CLASS,
    /* núcleo numérico, exposto para os testes */
    core: { gsQuantile: gsQuantile, gsStats: gsStats, gsHistogram: gsHistogram, gsScatterFit: gsScatterFit, gsDirVec: gsDirVec, gsModelGamma: gsModelGamma, gsModelAlong: gsModelAlong, gsVariograms: gsVariograms, gsVarioMap: gsVarioMap, gsVarioMapPlane: gsVarioMapPlane, krigEngine: krigEngine, krigWorker: krigWorker, gsDocxBuild: gsDocxBuild }
  };
};
})(window);
