#!/usr/bin/env python3
"""Referência numérica (numpy) para a suíte do módulo GEOSTAT: mesmas definições do JS."""
import json, math
import numpy as np
rng = np.random.default_rng(42)
N = 600
x = rng.uniform(0, 1000, N); y = rng.uniform(0, 600, N); z = rng.uniform(0, 60, N)
# campo com anisotropia (mais contínuo ao longo do azimute 30°): soma de cossenos aleatórios
az0 = math.radians(30); u = np.array([math.sin(az0), math.cos(az0)]); w = np.array([math.cos(az0), -math.sin(az0)])
f = np.zeros(N)
for k in range(40):
    ku = rng.normal(0, 1 / 200.0); kw = rng.normal(0, 1 / 60.0); kz = rng.normal(0, 1 / 15.0); ph = rng.uniform(0, 2 * math.pi)
    f += np.cos(2 * math.pi * (ku * (x * u[0] + y * u[1]) + kw * (x * w[0] + y * w[1]) + kz * z) + ph)
v = 1.2 + 0.35 * f / math.sqrt(20) + rng.normal(0, 0.12, N)
v = np.maximum(v, 0.01)
def stats(a):
    a = np.sort(a); n = len(a); m = a.mean(); sd = a.std(ddof=1)
    q = lambda p: float(np.quantile(a, p, method='linear'))
    sk = float(((a - m) ** 3).mean() / a.std(ddof=0) ** 3); ku = float(((a - m) ** 4).mean() / a.std(ddof=0) ** 4 - 3)
    return dict(n=n, min=float(a[0]), max=float(a[-1]), mean=float(m), median=q(.5), sd=float(sd), var=float(sd * sd), cv=float(sd / m),
                q1=q(.25), q3=q(.75), p10=q(.10), p90=q(.90), skew=sk, kurt=ku, sum=float(a.sum()))
def hist(a, bins, lo, hi):
    c, e = np.histogram(a, bins=bins, range=(lo, hi)); return dict(edges=e.tolist(), counts=c.tolist())
def dirvec(az, dip):
    a, d = math.radians(az), math.radians(dip); return np.array([math.sin(a) * math.cos(d), math.cos(a) * math.cos(d), -math.sin(d)])
def variogram(lag, nlags, ltol, az=0, dip=0, atol=90, band=float('inf')):
    dx = x[:, None] - x[None, :]; dy = y[:, None] - y[None, :]; dz = z[:, None] - z[None, :]
    h = np.sqrt(dx * dx + dy * dy + dz * dz); iu = np.triu_indices(N, 1)
    dx, dy, dz, h = dx[iu], dy[iu], dz[iu], h[iu]; dv2 = ((v[:, None] - v[None, :]) ** 2)[iu]
    ok = h > 0
    if atol < 90:
        d = dirvec(az, dip); cosang = np.abs(dx * d[0] + dy * d[1] + dz * d[2]) / np.where(h > 0, h, 1)
        ok &= cosang >= math.cos(math.radians(atol)) - 1e-12
        if np.isfinite(band):
            perp = np.sqrt(np.maximum(h * h - (h * cosang) ** 2, 0)); ok &= perp <= band
    k = np.rint(h / lag).astype(int); ok &= (k >= 1) & (k <= nlags) & (np.abs(h - k * lag) <= ltol * lag + 1e-9)
    H, G, C = [], [], []
    for kk in range(1, nlags + 1):
        m = ok & (k == kk); n = int(m.sum())
        H.append(float(h[m].mean()) if n else None); G.append(float(dv2[m].sum() / (2 * n)) if n else None); C.append(n)
    return dict(h=H, g=G, n=C)
def variomap(lag, nlags, naz, ztol):
    dx = x[:, None] - x[None, :]; dy = y[:, None] - y[None, :]; dz = z[:, None] - z[None, :]; iu = np.triu_indices(N, 1)
    dx, dy, dz = dx[iu], dy[iu], dz[iu]; dv2 = ((v[:, None] - v[None, :]) ** 2)[iu]
    hh = np.sqrt(dx * dx + dy * dy); ok = (np.abs(dz) <= ztol) & (hh > 0)
    azp = (np.degrees(np.arctan2(dx, dy)) + 360) % 180    # dobrado 0..180 (simétrico)
    ia = np.floor(azp / (180.0 / naz)).astype(int) % naz; k = np.rint(hh / lag).astype(int)
    ok &= (k >= 1) & (k <= nlags)
    G = np.full((naz, nlags), np.nan); Cn = np.zeros((naz, nlags), int)
    for a in range(naz):
        for kk in range(1, nlags + 1):
            m = ok & (ia == a) & (k == kk); n = int(m.sum())
            if n: G[a, kk - 1] = dv2[m].sum() / (2 * n); Cn[a, kk - 1] = n
    return dict(naz=naz, nlags=nlags, g=[None if np.isnan(t) else float(t) for t in G.ravel()], n=Cn.ravel().tolist())
def rotmat(ang1, ang2, ang3, anis1, anis2):
    a = math.radians(90 - ang1) if 0 <= ang1 <= 360 else math.radians(-ang1); b = -math.radians(ang2); t = math.radians(ang3)
    sa, ca, sb, cb, st, ct = math.sin(a), math.cos(a), math.sin(b), math.cos(b), math.sin(t), math.cos(t)
    f1, f2 = 1 / max(anis1, 1e-20), 1 / max(anis2, 1e-20)
    return [[cb * ca, cb * sa, -sb], [f1 * (-ct * sa + st * sb * ca), f1 * (ct * ca + st * sb * sa), f1 * (st * cb)], [f2 * (st * sa + ct * sb * ca), f2 * (-st * ca + ct * sb * sa), f2 * (ct * cb)]]
def gam_struct(typ, hr):
    if typ == 'sph': return 1.5 * hr - 0.5 * hr ** 3 if hr < 1 else 1.0
    if typ == 'exp': return 1 - math.exp(-3 * hr)
    if typ == 'gau': return 1 - math.exp(-3 * hr * hr)
def gam_model(model, dx, dy, dz):
    g = model['c0'] if (dx or dy or dz) else 0.0
    for s in model['st']:
        R = rotmat(model['ang1'], model['ang2'], model['ang3'], s['a2'] / s['a1'], s['a3'] / s['a1'])
        p = [sum(R[i][j] * c for j, c in enumerate((dx, dy, dz))) for i in range(3)]
        hr = math.sqrt(p[0] ** 2 + p[1] ** 2 + p[2] ** 2) / s['a1']; g += s['c'] * gam_struct(s['type'], hr)
    return g
model = dict(c0=0.02, ang1=30, ang2=0, ang3=0, st=[dict(type='sph', c=0.08, a1=250, a2=90, a3=20), dict(type='exp', c=0.04, a1=600, a2=300, a3=40)])
tests_model = []
for (dx, dy, dz) in [(0, 0, 0), (100, 0, 0), (0, 100, 0), (0, 0, 10), (86.6, 50, 0), (50, -86.6, 0), (150, 260, 30), (1000, 1000, 100)]:
    tests_model.append(dict(d=[dx, dy, dz], g=gam_model(model, dx, dy, dz)))
fx = dict(x=x.round(3).tolist(), y=y.round(3).tolist(), z=z.round(3).tolist(), v=v.round(5).tolist())
x, y, z, v = np.array(fx['x']), np.array(fx['y']), np.array(fx['z']), np.array(fx['v'])   # usa os valores arredondados (iguais ao JS)
fx.update(stats=stats(v), hist=hist(v, 20, float(v.min()), float(v.max())), hist_fixed=hist(v, 12, 0.5, 2.0),
          logstats=stats(np.log(v)),
          omni=variogram(40, 15, .5), dir30=variogram(40, 15, .5, az=30, dip=0, atol=22.5, band=50), dir120=variogram(40, 15, .5, az=120, dip=0, atol=22.5, band=50),
          vert=variogram(5, 10, .5, az=0, dip=90, atol=45), vmap=variomap(40, 12, 36, 10), model=model, model_tests=tests_model, variance=float(v.var(ddof=1)))
# scatter: correlação entre v e uma segunda variável derivada
v2 = (0.6 * v + rng.normal(0, 0.1, N)).round(5); fx['v2'] = v2.tolist()
sl, ic = np.polyfit(v, v2, 1); r = float(np.corrcoef(v, v2)[0, 1]); fx['scatter'] = dict(slope=float(sl), intercept=float(ic), r=r)
open('geostat_fixture.js', 'w').write('var GS=' + json.dumps(fx) + ';\n'); print('fixture ok; stats:', {k: round(v_, 4) for k, v_ in fx['stats'].items() if k in ('n','mean','sd','skew')}, '| omni γ:', [round(g, 4) for g in fx['omni']['g'][:5]])
