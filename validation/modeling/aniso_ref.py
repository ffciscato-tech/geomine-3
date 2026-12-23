#!/usr/bin/env python3
"""Campo gaussiano anisotrópico (Cholesky) para testar a rodada automática: esférico, alcances 200/80/25 m,
eixo maior az 30° horizontal, pepita 25% da variância. Grava aniso_fixture.js."""
import json, numpy as np
rng = np.random.default_rng(7)
n = 1800
x = rng.uniform(0, 900, n); y = rng.uniform(0, 900, n); z = rng.uniform(0, 40, n)
az = np.deg2rad(30.0); a1, a2, a3 = 220.0, 60.0, 20.0; c0, c = 0.25, 0.75
u = np.array([np.sin(az), np.cos(az), 0.0]); v = np.array([-np.cos(az), np.sin(az), 0.0]); w = np.array([0, 0, 1.0])
D = np.stack([x, y, z], 1); d = D[:, None, :] - D[None, :, :]
hr = np.sqrt((d @ u / a1) ** 2 + (d @ v / a2) ** 2 + (d @ w / a3) ** 2)
sph = np.where(hr < 1, 1 - 1.5 * hr + 0.5 * hr ** 3, 0.0)
C = c * sph + c0 * np.eye(n)
Lc = np.linalg.cholesky(C + 1e-9 * np.eye(n))
val = Lc @ rng.standard_normal(n)
val = val - val.min() + 0.1
fx = {"x": x.round(3).tolist(), "y": y.round(3).tolist(), "z": z.round(3).tolist(), "v": val.round(5).tolist(), "truth": {"az": 30, "dip": 0, "a1": a1, "a2": a2, "a3": a3, "nugget_frac": c0, "var": float(val.var())}}
open("aniso_fixture.js", "w").write("var AN=" + json.dumps(fx) + ";\n"); print("aniso_fixture.js ok var", val.var())
