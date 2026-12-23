#!/usr/bin/env python3
"""Referência numpy da krigagem ordinária de blocos (mesmo modelo/rotação GSLIB) → krig_fixture.js."""
import json, numpy as np
rng = np.random.default_rng(3)
ns = 40
sx = rng.uniform(0, 200, ns).round(4); sy = rng.uniform(0, 200, ns).round(4); sz = rng.uniform(0, 30, ns).round(4); sv = rng.lognormal(0, 0.5, ns).round(6); sh = rng.integers(0, 8, ns)
model = {"c0": 0.1, "ang1": 30.0, "ang2": 10.0, "ang3": 0.0, "st": [{"type": "sph", "c": 0.6, "a1": 120.0, "a2": 60.0, "a3": 20.0}, {"type": "exp", "c": 0.3, "a1": 300.0, "a2": 150.0, "a3": 40.0}]}
def rotmat(a1, a2, a3, an1, an2):
    a = np.deg2rad(90 - a1 if 0 <= a1 <= 360 else -a1); b = np.deg2rad(-a2); t = np.deg2rad(a3)
    sa, ca, sb, cb, st, ct = np.sin(a), np.cos(a), np.sin(b), np.cos(b), np.sin(t), np.cos(t); f1, f2 = 1 / an1, 1 / an2
    return np.array([[cb*ca, cb*sa, -sb], [f1*(-ct*sa + st*sb*ca), f1*(ct*ca + st*sb*sa), f1*(st*cb)], [f2*(st*sa + ct*sb*ca), f2*(-st*ca + ct*sb*sa), f2*(ct*cb)]])
def struct(t, hr):
    if t == 'exp': return 1 - np.exp(-3 * hr)
    if t == 'gau': return 1 - np.exp(-3 * hr * hr)
    return np.where(hr >= 1, 1.0, 1.5 * hr - 0.5 * hr ** 3)
sill = model["c0"] + sum(s["c"] for s in model["st"])
def cov(d):  # d: (...,3)
    d = np.asarray(d, float); g = np.full(d.shape[:-1], model["c0"])
    for s in model["st"]:
        R = rotmat(model["ang1"], model["ang2"], model["ang3"], s["a2"]/s["a1"], s["a3"]/s["a1"]); p = d @ R.T
        g = g + s["c"] * struct(s["type"], np.linalg.norm(p, axis=-1) / s["a1"])
    out = sill - g; zero = np.all(d == 0, axis=-1); return np.where(zero, sill, out)
search = {"r1": 150.0, "r2": 80.0, "r3": 30.0, "ang1": 30.0, "ang2": 10.0, "ang3": 0.0, "minN": 3, "maxN": 12, "maxPerHole": 0, "octant": False, "maxPerOct": 0, "minOct": 0}
T = rotmat(search["ang1"], search["ang2"], search["ang3"], search["r2"]/search["r1"], search["r3"]/search["r1"])
S = np.stack([sx, sy, sz], 1); SU = S @ T.T
blocks = [(50, 60, 10, 10, 10, 5), (120, 140, 20, 10, 10, 5), (190, 20, 5, 20, 20, 10), (100, 100, 15, 10, 10, 5)]
disc = (4, 4, 2)
def discpts(dx, dy, dz):
    return np.array([[dx*((a+.5)/disc[0]-.5), dy*((b+.5)/disc[1]-.5), dz*((c+.5)/disc[2]-.5)] for a in range(disc[0]) for b in range(disc[1]) for c in range(disc[2])])
exp_blocks = []
for (bx, by, bz, dx, dy, dz) in blocks:
    bu = T @ np.array([bx, by, bz]); d = np.linalg.norm(SU - bu, axis=1); idx = np.argsort(d); idx = [i for i in idx if d[i] <= search["r1"]][:search["maxN"]]
    n = len(idx); pts = discpts(dx, dy, dz) + np.array([bx, by, bz])
    K = np.ones((n+1, n+1)); K[n, n] = 0
    for i in range(n):
        for j in range(n): K[i, j] = cov(S[idx[i]] - S[idx[j]])
    b = np.ones(n+1)
    for i in range(n): b[i] = cov(S[idx[i]][None, :] - pts).mean()
    lam = np.linalg.solve(K, b)
    CBB = cov(pts[:, None, :] - pts[None, :, :]).mean()
    est = float(lam[:n] @ sv[idx]); mu = float(lam[n]); kv = float(CBB - lam[:n] @ b[:n] - mu)
    exp_blocks.append({"bx": bx, "by": by, "bz": bz, "dx": dx, "dy": dy, "dz": dz, "n": n, "est": est, "kv": kv, "ke": (CBB - kv) / CBB, "mu": mu, "cbb": float(CBB), "idx": [int(i) for i in idx], "dmin": float(d[idx[0]])})
# validação cruzada (ponto, exclui a própria amostra) nas 5 primeiras amostras
cv = []
for t in range(5):
    d = np.linalg.norm(SU - SU[t], axis=1); idx = [i for i in np.argsort(d) if i != t and d[i] <= search["r1"]][:search["maxN"]]
    n = len(idx); K = np.ones((n+1, n+1)); K[n, n] = 0
    for i in range(n):
        for j in range(n): K[i, j] = cov(S[idx[i]] - S[idx[j]])
    b = np.ones(n+1)
    for i in range(n): b[i] = cov(S[idx[i]] - S[t])
    lam = np.linalg.solve(K, b); est = float(lam[:n] @ sv[idx]); kv = float(sill - lam[:n] @ b[:n] - lam[n])
    cv.append({"est": est, "kv": kv, "n": n})
# covariâncias de referência
cov_pts = [[0, 0, 0], [10, 0, 0], [0, 50, 0], [0, 0, 15], [40, 30, -10]]
fx = {"sx": sx.round(4).tolist(), "sy": sy.round(4).tolist(), "sz": sz.round(4).tolist(), "sv": sv.round(6).tolist(), "sh": sh.tolist(), "model": model, "search": search, "disc": disc, "blocks": exp_blocks, "cv": cv, "sill": sill, "cov": [[p, float(cov(np.array(p)))] for p in cov_pts]}
open("krig_fixture.js", "w").write("var KR=" + json.dumps(fx) + ";\n"); print("krig_fixture.js ok; blocks:", [(b["n"], round(b["est"], 4), round(b["kv"], 5)) for b in exp_blocks])
