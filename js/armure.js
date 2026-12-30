// Armure de nanites : une coque articulée modelée en code, qui coule du cœur de poitrine jusqu'aux doigts, puis referme le casque.
// Règles dans js/blindage.js ; ici, seulement l'image. Chaque point connaît l'instant où la marée l'atteint (aT) : le shader fait le reste.
(function (HO) {
  const T3 = window.THREE, S = Math.sin, C = Math.cos, PI = Math.PI, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, soft = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const V = (x, y, z) => new T3.Vector3(x, y, z), DOWN = V(0, -1, 0);
  // Petits vecteurs en tableaux : la forge n'a lieu qu'une fois, au chargement
  const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(a[0], a[1], a[2]), nor = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], arr = (v) => [v.x, v.y, v.z];
  const CORE = [0, 1.335, 0.168], HEAD = [0, 1.71, 0.045]; // cœur de poitrine ; centre du casque
  // Matières (aR.x) et dessins de surface (aR.y)
  const SOUS = 0, MAIN = 1, BIS = 2, LUM = 3, ACIER = 4, VERRE = 5, RANGS = 40;

  // ---------------------------------------------------------------- Marée : quand atteint-elle ce point ? (0 : cœur, 0.7 : bas du casque, 0.93 : visière)
  function maree(R, os, p) {
    if (os === 'head' || os === 'neck' && p[1] > 1.6) { // le casque se ferme de la nuque vers le visage
      const d = nor(sub(p, HEAD)), v = d[2] * 0.62 + d[1] * 0.3; return 0.70 + 0.21 * soft(-0.75, 0.72, v); }
    if (/^(arm|fore|hand|f\d)/.test(os)) { const s = os.slice(-2), A = arr(R['arm' + s]), F = arr(R['fore' + s]), H = arr(R['hand' + s]), l1 = len(sub(F, A)), l2 = len(sub(H, F)), bas = /^arm/.test(os), av = /^fore/.test(os), O = bas ? A : av ? F : H, D = nor(bas ? sub(F, A) : av ? sub(H, F) : sub(arr(R['f31' + s]), H)); return clamp(0.18 + 0.6 * ((bas ? 0 : av ? l1 : l1 + l2) + dot(sub(p, O), D)), 0.12, 0.68); }
    const dy = p[1] - CORE[1], th = Math.atan2(Math.abs(p[0]), p[2] - 0.012), arc = th * 0.17 * (1 - 0.6 * soft(0.95, 0.5, p[1])); return Math.min(0.68, 0.03 + 0.48 * Math.hypot(arc, dy)); }

  // ---------------------------------------------------------------- Surfaces de base
  const clef = (K, t) => { let i = 0; while (i < K.length - 2 && K[i + 1][0] < t) i++; const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(K.length - 1, i + 2)], h = c[0] - b[0], u = clamp((t - b[0]) / h, 0, 1), u2 = u * u, u3 = u2 * u; return b.map((_, j) => { const s = (c[j] - b[j]) / h; let m1 = i ? (c[j] - a[j]) / (c[0] - a[0]) : s, m2 = d !== c ? (d[j] - b[j]) / (d[0] - b[0]) : s; if (m1 * s <= 0) m1 = 0; if (m2 * s <= 0) m2 = 0; return (2 * u3 - 3 * u2 + 1) * b[j] + (u3 - 2 * u2 + u) * m1 * h + (3 * u2 - 2 * u3) * c[j] + (u3 - u2) * m2 * h; }); }; // pentes bornées : pas de bosse entre deux clés
  const sup = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
  const surf = (P, c) => ({ P, c, n(u, v) { const e = 1e-3, a = sub(P(u + e, v), P(u - e, v)), b = sub(P(u, v + e), P(u, v - e)), n = nor(cross(a, b)); return dot(n, sub(P(u, v), c(u, v))) < 0 ? [-n[0], -n[1], -n[2]] : n; } });
  // Membre : tube autour d'un os, dessiné comme s'il pendait (z devant, x vers le dehors). K : t, dehors, dedans, devant, derrière, carrure
  function membre(R, A, B, K, sg, part) {
    const a = arr(R[A]), d = sub(arr(R[B]), a), l = len(d), q = new T3.Quaternion().slerp(new T3.Quaternion().setFromUnitVectors(V(...d).multiplyScalar(1 / l), DOWN), part === undefined ? 1 : part).invert(), F = arr(V(0, 0, 1).applyQuaternion(q)), O = arr(V(sg, 0, 0).applyQuaternion(q)), D = arr(V(0, -1, 0).applyQuaternion(q));
    const o = K && surf((u, t) => { const k = clef(K, t), e = 2 / k[5], s = S(u), c = C(u); return add(add(add(a, D, l * t), O, (s > 0 ? k[1] : k[2]) * sup(s, e)), F, (c > 0 ? k[3] : k[4]) * sup(c, e)); }, (u, t) => add(a, D, l * t)); return Object.assign(o || {}, { a, F, O, D, l });
  }
  // Tronc : y, demi-largeur, z devant, z derrière, carrures avant et arrière
  const TORSE = [[0.842, 0.02, 0.03, -0.02, 2, 2], [0.86, 0.055, 0.075, -0.075, 2, 2], [0.9, 0.112, 0.1, -0.105, 2.2, 2.2], [0.95, 0.15, 0.11, -0.118, 2.3, 2.4], [1.0, 0.153, 0.108, -0.108, 2.3, 2.3], [1.06, 0.138, 0.106, -0.088, 2.3, 2.3], [1.12, 0.134, 0.112, -0.084, 2.3, 2.3], [1.2, 0.147, 0.128, -0.1, 2.4, 2.4], [1.29, 0.172, 0.148, -0.116, 2.6, 2.6], [1.37, 0.188, 0.15, -0.12, 2.7, 2.7], [1.43, 0.186, 0.132, -0.114, 2.5, 2.6], [1.48, 0.155, 0.104, -0.098, 2.2, 2.4], [1.515, 0.108, 0.088, -0.08, 2, 2.1], [1.545, 0.076, 0.085, -0.064, 2, 2], [1.565, 0.067, 0.08, -0.056, 2, 2], [1.575, 0.071, 0.084, -0.06, 2, 2], [1.588, 0.067, 0.082, -0.054, 2, 2]];
  const JUPE = [[0.78, 0.25, 0.165, -0.178, 2.3, 2.4], [0.86, 0.237, 0.153, -0.165, 2.3, 2.4], [0.93, 0.211, 0.133, -0.145, 2.3, 2.4], [1.0, 0.163, 0.112, -0.114, 2.3, 2.3], [1.04, 0.15, 0.108, -0.1, 2.3, 2.3]];
  const tour = (K) => surf((u, y) => { const k = clef(K, y), s = S(u), c = C(u), e = 2 / (c > 0 ? k[4] : k[5]); return [k[1] * sup(s, e), y, 0.012 + (c > 0 ? k[2] - 0.012 : 0.012 - k[3]) * sup(c, e)]; }, (u, y) => [0, y, 0.012]), tronc = tour(TORSE), jupe = tour(JUPE);
  // Casque : intersection adoucie de plans, donc des facettes nettes. l : angle vers l'oreille, f : 0 devant, 90° au sommet, 180° derrière
  const PLANS = [[1, 0, 0.02, 0.103], [0, 1, 0, 0.13], [0.72, 0.69, -0.08, 0.142], [0, 0.55, 0.835, 0.158], [0.56, 0, 0.83, 0.131], [0.5, 0.42, 0.757, 0.144], [0.5, -0.36, 0.787, 0.137], [0, -0.55, 0.835, 0.17], [0.87, -0.42, 0.26, 0.114], [0, 0.1, -1, 0.126], [0.62, 0.12, -0.775, 0.13], [0.35, 0.66, -0.66, 0.145], [0.3, -0.6, -0.74, 0.115], [0, -1, 0, 0.14]].map(([x, y, z, d]) => { const n = nor([x, y, z]); return [n[0] / d, n[1] / d, n[2] / d]; });
  const casqueR = (d, p) => { let s = 0; for (const n of PLANS) { s += Math.pow(Math.max(0, n[0] * d[0] + n[1] * d[1] + n[2] * d[2]), p); if (n[0]) s += Math.pow(Math.max(0, -n[0] * d[0] + n[1] * d[1] + n[2] * d[2]), p); } return Math.pow(s, -1 / p); };
  const casque = surf((l, f) => { const d = [S(l), C(l) * S(f), C(l) * C(f)]; return add(HEAD, d, casqueR(d, 24)); }, () => HEAD), oreille = (sg) => surf((u, v) => { const d = nor([sg, v, u]); return add(HEAD, d, casqueR(d, 24)); }, () => HEAD);

  // ---------------------------------------------------------------- Forge : nappes de points, plaques à bord biseauté, ailerons
  function forge(R, noms) {
    const id = {}; noms.forEach((n, i) => { id[n] = i; }); const out = { p: [], n: [], o: [], uv: [], w: [], si: [], sw: [], r: [], t: [], ao: [], i: [] }; let graine = 1, nv = 0; const rnd = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; }, tops = [];
    // rows[j][i] : { p, n vers dehors, o vers le corps, ao, k : bord de tranche }. W : os rigide ou fonction de mélange
    function nappe(rows, W, role, st, late, limit, libre) {
      const J = rows.length, I = rows[0].length, all = rows.flat(), seed = rnd(), at = (j, i) => rows[j][i]; for (let j = 0; j < J; j++) { let x = 0; for (let i = 0; i < I; i++) { const v = at(j, i); if (i) x += len(sub(v.b || v.p, at(j, i - 1).b || at(j, i - 1).p)); v.x = x; } for (let i = 0; i < I; i++) at(j, i).w = x; } for (let i = 0; i < I; i++) { let y = 0; for (let j = 0; j < J; j++) { const v = at(j, i); if (j) y += len(sub(v.b || v.p, at(j - 1, i).b || at(j - 1, i).p)); v.y = y; } for (let j = 0; j < J; j++) at(j, i).h = y; }
      const F = []; let sens = 0; for (let j = 0; j < J - 1; j++) for (let i = 0; i < I - 1; i++) { const a = at(j, i), b = at(j, i + 1), c = at(j + 1, i + 1), d = at(j + 1, i); for (const t of len(sub(a.p, c.p)) < len(sub(b.p, d.p)) ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) { const n = cross(sub(t[1].p, t[0].p), sub(t[2].p, t[0].p)); if (len(n) < 1e-9) continue; for (const v of t) sens += dot(n, v.n); F.push({ t, n }); } }
      if (sens < 0) for (const f of F) { f.t = [f.t[0], f.t[2], f.t[1]]; f.n = f.n.map((x) => -x); }
      const lieu = new Map(), cle = (p) => ((Math.round(p[0] * 2e4) + 4e4) * 1e5 + Math.round(p[1] * 2e4) + 2e4) * 1e5 + Math.round(p[2] * 2e4) + 4e4; for (const v of all) { const k = cle(v.p); let c = lieu.get(k); if (!c) lieu.set(k, c = []); v.c = c; } for (const f of F) { f.u = nor(f.n); for (const v of f.t) if (v.c[v.c.length - 1] !== f) v.c.push(f); }
      let mid = [0, 0, 0]; for (const v of all) mid = add(mid, v.b || v.p, 1 / all.length); const os = typeof W === 'string' ? W : Array.isArray(W) ? W[0][0] : null, tm = os ? maree(R, os, mid) : 0;
      for (const f of F) for (const v of f.t) { let n = [0, 0, 0]; for (const g of v.c) if (dot(g.u, f.u) > (limit || 0.8)) { n[0] += g.n[0]; n[1] += g.n[1]; n[2] += g.n[2]; } n = nor(n); let q; for (const d of v.d || (v.d = [])) if (dot(d.n, n) > 0.9995) q = d.q;
        if (q === undefined) { q = nv++; v.d.push({ n, q }); const w = typeof W === 'function' ? W(v) : Array.isArray(W) ? W : [[W, 1]], s = w.reduce((x, y) => x + y[1], 0), b = v.b || v.p, o = v.o || [0, 0, 0], tv = maree(R, os || w.reduce((x, y) => (y[1] > x[1] ? y : x))[0], b); out.p.push(...v.p); out.n.push(...n); out.o.push(...o); out.uv.push(v.x, v.y); out.w.push(libre ? 9 : v.w, libre ? 9 : v.h); for (let i = 0; i < 4; i++) { out.si.push(w[i] ? id[w[i][0]] : 0); out.sw.push(w[i] ? w[i][1] / s : 0); } out.r.push(role, st || 0, seed, late === undefined ? 0 : 1); const ta = late === undefined ? tv : mix(tv, tm, 0.6) + late; out.t.push(os === 'head' ? Math.max(0.701, ta) : Math.min(0.699, ta)); /* le corps reste sous 0,7 : seul le casque s'ouvre pour parler */ out.ao.push(v.ao === undefined ? 1 : v.ao); }
        out.i.push(q); }
      if (late !== undefined) for (const v of all) tops.push(v.b || v.p); else for (const v of all) v.sous = 1;
    }
    // Tube fermé du collant : us points autour, vs le long
    const tube = (s, u0, v0, v1, us, vs, W, role, st, enfle) => { const rows = []; for (let j = 0; j <= vs; j++) { const r = [], v = mix(v0, v1, j / vs); for (let i = 0; i <= us; i++) { const u = u0 + i / us * PI * 2, n = s.n(u, v); r.push({ p: add(s.P(u, v), n, enfle || 0), n, o: n.map((x) => x * 0.014), u, v, ao: 0.62 }); } rows.push(r); } nappe(rows, W, role || SOUS, st || 0, undefined, 0.5); };
    // Plaque : u et v sont des bornes ou des fonctions de l'autre bord ; coin : coins coupés, en mètres ; relief(a, b) : hauteur ajoutée
    function plaque(s, o) {
      const f = (x, t) => (typeof x === 'function' ? x(t) : x), brut = (a, b) => { const u0 = f(o.u[0], b), v0 = f(o.v[0], a); return [u0 + (f(o.u[1], b) - u0) * a, v0 + (f(o.v[1], a) - v0) * b]; }, long = (g) => { let l = 0, q = g(0); for (let i = 1; i <= 6; i++) { const r = g(i / 6); l += len(sub(r, q)); q = r; } return l; };
      const W = long((t) => s.P(...brut(t, 0.5))), H = long((t) => s.P(...brut(0.5, t))), h = o.h || 0.012, bv = o.bv || 0.0034, sk = o.fond === undefined ? 0.006 : o.fond, cc = o.coin || 0, cx = cc / W, cy = cc / H;
      const lignes = (L, n) => { const e = Math.min(0.2, bv / L), l = [[0, -1], [0, 0], [e, 1]]; if (cc) l.push([Math.min(0.45, cc / L), 1]); const a = l[l.length - 1][0]; for (let i = 1; i < n; i++) l.push([mix(a, 1 - a, i / n), 1]); for (let i = (cc ? 4 : 3) - 1; i >= 0; i--) l.push([1 - l[i][0], l[i][1]]); return l; };
      const A = lignes(W, o.nx || 4), B = lignes(H, o.ny || 4), rows = B.map(([b, kb]) => A.map(([a, ka]) => { let b2 = b; if (cc) { const c0 = cy * Math.max(0, 1 - Math.min(a, 1 - a) / cx), k0 = o.coins ? o.coins[a < 0.5 ? 0 : 1] : 1, k1 = o.coins ? o.coins[a < 0.5 ? 3 : 2] : 1; b2 = c0 * k0 + b * (1 - c0 * (k0 + k1)); }
        const [u, v] = brut(a, b2), base = s.P(u, v), n = s.n(u, v), k = Math.min(ka, kb), re = o.relief ? o.relief(a, b2) : 0, z = k < 0 ? -sk : k ? h + re : Math.max(0, h - bv * 0.9) + re; return { p: add(base, n, z), b: base, n, o: n.map((x) => x * (z + 0.012)), ao: k < 0 ? 0.3 : k ? 1 : 0.85 }; }));
      nappe(rows, o.os, o.m === undefined ? MAIN : o.m, o.st || 0, o.t || 0.05, o.lim);
    }
    // Aileron : polygone convexe épais, bords biseautés. org, X, Y, N : repère
    function aile(pts, org, X, Y, ep, bv, os, m, st, t) {
      const N = nor(cross(X, Y)), c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]), at = (p, z) => add(add(add(org, X, p[0]), Y, p[1]), N, z), M = at(c, 0), L = pts.concat([pts[0]]), inn = L.map((p) => { const d = [c[0] - p[0], c[1] - p[1]], l = Math.hypot(...d); return [p[0] + d[0] / l * bv, p[1] + d[1] / l * bv]; });
      const rang = (P, z, e) => P.map((p) => { const q = at(p, z), o = sub(q, org); return { p: q, b: org, n: nor(add(sub(q, M), N, Math.sign(z) * 0.2)), o: o, ao: e }; }), co = L.map(() => c); nappe([rang(co, ep / 2, 1), rang(inn, ep / 2, 1), rang(L, 0.0004, 0.9), rang(inn, -ep / 2, 1), rang(co, -ep / 2, 1)], os, m, st || 0, t || 0.08, 0.9, true);
    }

    // ---- Collant de nanites
    const lisse = (L) => (v) => { const y = v.v; let i = 0; while (i < L.length - 1 && y > L[i][1]) i++; if (i === L.length - 1 || !i && y < L[0][1] - L[0][2]) return [[L[i][0], 1]]; const k = soft(L[i][1] - L[i][2], L[i][1] + L[i][2], y); return [[L[i][0], 1 - k], [L[i + 1][0], k]]; };
    const dosW = (v) => { const y = v.v, a = soft(0.95, 1.05, y), b = soft(1.08, 1.21, y), c = soft(1.27, 1.42, y), d = soft(1.52, 1.585, y); return [['hips', 1 - a], ['spine', a * (1 - b)], ['torso', b * (1 - c)], ['chest', c * (1 - d) || c * (1 - d)], ['neck', d]].filter((q) => q[1] > 0.004).slice(-4); };
    tube(tronc, PI, 0.842, 1.585, 24, 22, dosW);
    for (const sg of [1, -1]) {
      const s = sg > 0 ? '.L' : '.R', bi = (a, b, t0, t1) => (v) => { const k = soft(t0, t1, v.v); return [[a + s, 1 - k], [b + s, k]].filter((q) => q[1] > 0.004); };
      const bras = membre(R, 'arm' + s, 'fore' + s, [[-0.3, 0.008, 0.008, 0.008, 0.008, 2], [-0.22, 0.045, 0.03, 0.045, 0.045, 2], [0, 0.064, 0.05, 0.062, 0.062, 2.1], [0.3, 0.06, 0.05, 0.06, 0.058, 2.2], [0.6, 0.051, 0.047, 0.052, 0.054, 2.2], [0.85, 0.047, 0.046, 0.048, 0.05, 2.1], [1, 0.047, 0.047, 0.048, 0.049, 2], [1.1, 0.04, 0.04, 0.041, 0.042, 2], [1.16, 0.027, 0.027, 0.028, 0.029, 2], [1.19, 0.004, 0.004, 0.004, 0.004, 2]], sg);
      const avant = membre(R, 'fore' + s, 'hand' + s, [[-0.19, 0.004, 0.004, 0.004, 0.004, 2], [-0.16, 0.027, 0.027, 0.028, 0.029, 2], [-0.1, 0.04, 0.04, 0.041, 0.042, 2], [0, 0.048, 0.047, 0.048, 0.05, 2.1], [0.25, 0.053, 0.048, 0.051, 0.051, 2.3], [0.6, 0.046, 0.043, 0.044, 0.044, 2.4], [0.9, 0.036, 0.036, 0.038, 0.038, 2.5], [1.04, 0.032, 0.032, 0.036, 0.036, 2.5]], sg);
      const cuisse = membre(R, 'thigh' + s, 'shin' + s, [[-0.2, 0.012, 0.01, 0.012, 0.02, 2], [-0.08, 0.056, 0.05, 0.062, 0.07, 2.2], [0.06, 0.08, 0.078, 0.088, 0.09, 2.3], [0.3, 0.08, 0.077, 0.09, 0.088, 2.3], [0.6, 0.07, 0.066, 0.079, 0.075, 2.3], [0.85, 0.06, 0.057, 0.066, 0.064, 2.3], [1.0, 0.058, 0.056, 0.06, 0.062, 2.1], [1.08, 0.048, 0.046, 0.05, 0.052, 2], [1.12, 0.032, 0.03, 0.034, 0.035, 2], [1.135, 0.004, 0.004, 0.004, 0.004, 2]], sg);
      const tibia = membre(R, 'shin' + s, 'foot' + s, [[-0.13, 0.004, 0.004, 0.004, 0.004, 2], [-0.115, 0.032, 0.03, 0.034, 0.035, 2], [-0.075, 0.048, 0.046, 0.05, 0.052, 2], [0, 0.058, 0.056, 0.06, 0.063, 2.1], [0.05, 0.057, 0.055, 0.058, 0.066, 2.3], [0.25, 0.057, 0.053, 0.052, 0.073, 2.3], [0.5, 0.05, 0.046, 0.047, 0.063, 2.3], [0.75, 0.041, 0.038, 0.043, 0.05, 2.3], [0.95, 0.039, 0.036, 0.046, 0.045, 2.3], [1.04, 0.039, 0.037, 0.048, 0.045, 2.3]], sg);
      tube(bras, PI, -0.3, 1.19, 12, 11, (v) => { const k = 0.5 + 0.5 * soft(-0.25, 0.05, v.v); return [['arm' + s, k], ['sh' + s, 1 - k]].filter((q) => q[1] > 0.004); });
      tube(avant, PI, -0.19, 1.04, 12, 10, (v) => bi('fore', 'hand', 0.86, 1.06)(v));
      tube(cuisse, PI, -0.2, 1.135, 14, 13, (v) => { const k = soft(-0.25, 0.14, v.v); return [['thigh' + s, k], ['hips', 1 - k]].filter((q) => q[1] > 0.004); });
      tube(tibia, PI, -0.13, 1.04, 14, 12, (v) => bi('shin', 'foot', 0.92, 1.06)(v));

      const r2 = (a) => 1 - Math.abs(a * 2 - 1); // arête au milieu
      // ---- Pied : coque couchée du talon à la pointe
      const pf = arr(R['foot' + s]), dx = (R['toes' + s].x - pf[0]) / (R['toes' + s].z - pf[2]), PIED = [[-0.086, 0.002, 0.04, 2], [-0.08, 0.022, 0.082, 2.6], [-0.064, 0.036, 0.104, 2.8], [-0.03, 0.043, 0.118, 2.8], [0.02, 0.044, 0.118, 2.7], [0.07, 0.047, 0.098, 2.7], [0.12, 0.052, 0.077, 2.8], [0.165, 0.053, 0.063, 2.9], [0.205, 0.048, 0.056, 2.9], [0.228, 0.042, 0.05, 2.8], [0.241, 0.028, 0.04, 2.6], [0.246, 0.002, 0.024, 2]];
      const pied = surf((u, z) => { const k = clef(PIED, z), e = 2 / k[3], c = C(u), y0 = 0.026; return [pf[0] + dx * (z - pf[2]) + sg * k[1] * sup(S(u), e), y0 + (c > 0 ? k[2] - y0 : (y0 - 0.001) * Math.min(1, k[1] / 0.02)) * sup(c, c > 0 ? 2 / 2.3 : 2 / 5), z]; }, (u, z) => [pf[0] + dx * (z - pf[2]), 0.03, z]), piedW = (v) => { const k = soft(0.125, 0.18, v.p[2]); return [['foot' + s, 1 - k], ['toes' + s, k]].filter((q) => q[1] > 0.004); };
      tube(pied, PI, -0.086, 0.246, 14, 13, piedW, ACIER);
      plaque(pied, { u: [-1.5, 1.5], v: [0.17, (a) => 0.228 + 0.006 * r2(a)], h: 0.009, coin: 0.006, nx: 4, ny: 3, os: 'toes' + s, m: MAIN, relief: (a) => 0.005 * (1 - Math.abs(a * 2 - 1)) });
      plaque(pied, { u: [-1.45, 1.45], v: [(a) => 0.094 - 0.03 * Math.abs(a * 2 - 1), (a) => 0.163 - 0.012 * Math.abs(a * 2 - 1)], h: 0.01, nx: 4, ny: 2, os: 'foot' + s, m: BIS, relief: (a) => 0.006 * (1 - Math.abs(a * 2 - 1)) });
      plaque(pied, { u: [-1.0, 1.0], v: [(a) => 0.028 - 0.012 * Math.abs(a * 2 - 1), (a) => 0.088 - 0.03 * Math.abs(a * 2 - 1)], h: 0.012, nx: 4, ny: 2, os: 'foot' + s, m: MAIN, relief: (a) => 0.008 * (1 - Math.abs(a * 2 - 1)) });
      for (const k of [1, -1]) plaque(pied, { u: k > 0 ? [0.5, 1.78] : [-1.78, -0.5], v: k > 0 ? [-0.08, (a) => 0.022 + 0.035 * a] : [-0.08, (a) => 0.057 - 0.035 * a], h: 0.011, coin: 0.014, coins: k > 0 ? [1, 1, 0, 0] : [1, 1, 0, 0], nx: 3, ny: 3, os: 'foot' + s, m: MAIN });

      // ---- Jambe
      plaque(tibia, { u: [(b) => -1.28 + 0.12 * b, (b) => 1.28 - 0.12 * b], v: [(a) => 0.13 - 0.09 * r2(a), (a) => 0.92 + 0.05 * r2(a)], h: 0.015, coin: 0.012, coins: [0, 0, 1, 1], nx: 4, ny: 6, os: 'shin' + s, m: MAIN, st: 1, relief: (a, b) => 0.018 * r2(a) * (1 - 0.55 * b) });
      for (const k of [1, -1]) plaque(tibia, { u: k > 0 ? [(b) => 1.38 - 0.12 * b, (b) => 3.09 - 0.1 * b] : [(b) => -3.09 + 0.1 * b, (b) => -1.38 + 0.12 * b], v: [(a) => 0.12 + 0.06 * (k > 0 ? a : 1 - a), (a) => 0.78 - 0.1 * (k > 0 ? a : 1 - a)], h: 0.013, coin: 0.014, nx: 4, ny: 5, os: 'shin' + s, m: k > 0 ? BIS : MAIN, st: k > 0 ? 2 : 0, relief: (a, b) => 0.008 * S(b * PI) });
      plaque(tibia, { u: [(b) => 1.62 + 0.2 * b, (b) => 4.66 - 0.2 * b], v: [(a) => 0.72 + 0.09 * r2(a), 0.97], h: 0.011, coin: 0.008, nx: 6, ny: 2, os: 'shin' + s, m: ACIER });
      const genou = surf((u, t) => { const h = 0.062 + 0.006 * C(t * 9), p = add(add(add(tibia.a, tibia.D, tibia.l * t), tibia.O, h * S(u) * 0.95), tibia.F, h * C(u) * 1.02); return p; }, (u, t) => add(tibia.a, tibia.D, tibia.l * t));
      plaque(genou, { u: [(b) => -0.8 - 0.36 * S(b * PI), (b) => 0.8 + 0.36 * S(b * PI)], v: [(a) => -0.14 - 0.025 * r2(a), (a) => 0.045 + 0.075 * r2(a)], h: 0.017, coin: 0.012, nx: 4, ny: 4, os: [['thigh' + s, 0.45], ['shin' + s, 0.55]], m: BIS, st: 3, relief: (a, b) => 0.014 * r2(a) * S(b * PI) });
      plaque(cuisse, { u: [-1.35, (b) => 0.52 + 0.4 * b], v: [(a) => 0.29 - 0.09 * a, (a) => 0.76 + 0.1 * a], h: 0.014, coin: 0.016, nx: 6, ny: 5, os: 'thigh' + s, m: MAIN, relief: (a) => 0.01 * soft(0, 0.8, a) });
      plaque(cuisse, { u: [(b) => 0.62 + 0.4 * b, (b) => 2.1 - 0.05 * b], v: [(a) => 0.2 + 0.02 * a, (a) => 0.85 - 0.12 * a], h: 0.018, coin: 0.018, nx: 4, ny: 6, os: 'thigh' + s, m: MAIN, st: 4, relief: (a, b) => 0.008 * S(b * PI) });
      plaque(cuisse, { u: [(b) => 2.19 - 0.05 * b, (b) => 3.95 - 0.15 * b], v: [(a) => 0.15 + 0.1 * a, (a) => 0.76 - 0.05 * a], h: 0.013, coin: 0.014, nx: 5, ny: 5, os: 'thigh' + s, m: ACIER, st: 2, relief: (a, b) => 0.006 * S(b * PI) });

      // ---- Bras : épaulière à trois lames, puis canon d'avant-bras
      const dome = (f, kx) => { const m = membre(R, 'arm' + s, 'fore' + s, null, sg, f), c = add(add(m.a, m.D, 0.012), m.O, -0.004); return surf((l, g) => { const x = C(l) * S(g) * 0.088 * kx, y = C(l) * C(g) * 0.082 * kx, z = S(l) * 0.092 * kx, q = Math.pow(Math.pow(Math.abs(x / 0.088), 2.6) + Math.pow(Math.abs(y / 0.082), 2.6) + Math.pow(Math.abs(z / 0.092), 2.6), -1 / 2.6); return add(add(add(c, m.O, x * q * kx), m.D, -y * q * kx), m.F, z * q * kx); }, () => c); };
      plaque(dome(0.7, 1.1), { u: [-1.18, 1.18], v: [(a) => -0.86 + 0.25 * Math.abs(a * 2 - 1), (a) => 1.12 + 0.26 * r2(a)], h: 0.014, coin: 0.022, nx: 6, ny: 6, os: [['sh' + s, 0.42], ['arm' + s, 0.58]], m: MAIN, st: 5, relief: (a, b) => 0.02 * r2(a) * soft(0.0, 0.8, b) + 0.006 * b });
      plaque(dome(0.86, 1.0), { u: [-1.05, 1.05], v: [1.0, (a) => 1.66 + 0.26 * r2(a)], h: 0.013, coin: 0.014, nx: 6, ny: 3, os: [['sh' + s, 0.2], ['arm' + s, 0.8]], m: BIS, relief: (a) => 0.014 * r2(a) });
      plaque(bras, { u: [0.02, 3.12], v: [(a) => 0.4 - 0.08 * r2(a), (a) => 0.76 + 0.1 * r2(a)], h: 0.013, coin: 0.012, nx: 6, ny: 3, os: 'arm' + s, m: MAIN, relief: (a) => 0.01 * r2(a) });
      plaque(bras, { u: [-1.75, -0.08], v: [0.3, 0.78], h: 0.009, coin: 0.014, nx: 3, ny: 3, os: 'arm' + s, m: ACIER, relief: (a, b) => 0.005 * S(b * PI) });
      plaque(avant, { u: [(b) => 0.08 - 0.1 * b, (b) => 2.6 + 0.1 * b], v: [(a) => 0.12 - 0.17 * r2(a), (a) => 0.97 - 0.03 * r2(a)], h: 0.017, coin: 0.012, coins: [0, 0, 1, 1], nx: 6, ny: 6, os: 'fore' + s, m: MAIN, st: 1, relief: (a, b) => 0.017 * r2(a) * (1 - 0.35 * b) + 0.005 * S(b * PI) });
      plaque(avant, { u: [(b) => 2.72 + 0.1 * b, (b) => 6.24 - 0.12 * b], v: [(a) => 0.2 + 0.05 * r2(a), 0.94], h: 0.011, coin: 0.016, nx: 6, ny: 4, os: 'fore' + s, m: BIS, st: 2 });

      // ---- Main : paume en coque, phalanges articulées
      const h0 = R['hand' + s], ph = ['f21', 'f31', 'f41', 'f51'].map((n) => R[n + s]), pn = ph[0].clone().sub(h0).cross(ph[3].clone().sub(h0)).normalize(); if (pn.y > 0) pn.negate(); const up = arr(pn.clone().negate()), k0 = ph[0].clone().add(ph[1]).add(ph[2]).add(ph[3]).multiplyScalar(0.25), hd = nor(sub(arr(k0), arr(h0))), hl = k0.distanceTo(h0), ac = nor(cross(hd, up)), cote = Math.sign(dot(ac, sub(arr(ph[0]), arr(ph[3])))) || 1, X = ac.map((x) => x * cote);
      const PAUME = [[-0.14, 0.031, 0.026, 2.6], [0.1, 0.033, 0.021, 2.8], [0.5, 0.041, 0.019, 3.2], [0.9, 0.044, 0.016, 3.4], [1.06, 0.041, 0.012, 3]], paume = surf((u, t) => { const k = clef(PAUME, t), e = 2 / k[3]; return add(add(add(arr(h0), hd, hl * t), X, k[1] * sup(S(u), e)), up, k[2] * sup(C(u), e)); }, (u, t) => add(arr(h0), hd, hl * t));
      tube(paume, PI, -0.14, 1.06, 12, 5, () => [['hand' + s, 1]], SOUS); plaque(paume, { u: [-1.35, 1.35], v: [(a) => 0.02 + 0.05 * r2(a), (a) => 0.86 + 0.1 * r2(a)], h: 0.007, bv: 0.003, coin: 0.008, nx: 4, ny: 3, os: 'hand' + s, m: MAIN, st: 3, relief: (a) => 0.004 * r2(a) });
      plaque(paume, { u: [PI - 0.62, PI + 0.62], v: [0.42, 0.86], h: 0.003, bv: 0.002, coin: 0.009, nx: 2, ny: 2, os: 'hand' + s, m: LUM, st: 2 });
      for (const f of '12345') for (const k of '123') { const n = `f${f}${k}${s}`, a = arr(R[n]), b = k < 3 ? arr(R[`f${f}${+k + 1}${s}`]) : null, d = nor(b ? sub(b, a) : sub(a, arr(R[`f${f}2${s}`]))), l = b ? len(sub(b, a)) : f === '1' ? 0.028 : 0.023, sd = nor(cross(d, up)), dz = nor(cross(sd, d)).map((x) => x * (dot(cross(sd, d), up) < 0 ? -1 : 1)), r = (f === '1' ? 0.0142 : f === '5' ? 0.0106 : 0.0122) * (1.08 - 0.08 * k), N = 8, rows = [[-0.22, 0.55], [0.0, 1], [0.72, 0.98], [k === '3' ? 1 : 0.98, k === '3' ? 0.5 : 0.72]].map(([t, q], j) => Array.from({ length: N + 1 }, (_, i) => { const u = (i + 0.5) / N * PI * 2, e = 2 / 3.2, c = C(u), n2 = nor(add(sd.map((x) => x * S(u)), dz, c)), p = add(add(add(a, d, l * t), sd, r * q * sup(S(u), e)), dz, r * q * (c > 0 ? 1.12 : 0.9) * sup(c, e)); return { p, n: n2, o: n2.map((x) => x * r * 0.6), ao: j === 0 ? 0.35 : 0.9 }; })); const bout = add(a, d, l * (k === '3' ? 1.12 : 0.98)); rows.push(Array.from({ length: N + 1 }, () => ({ p: bout, n: d, o: [0, 0, 0], ao: 0.6 }))); nappe(rows, n, ACIER, 6, undefined, 0.72); }

      // ---- Buste, un côté
      const U = (a, b) => (sg > 0 ? [a, b] : [(t) => -(typeof b === 'function' ? b(t) : b), (t) => -(typeof a === 'function' ? a(t) : a)]), M = (f) => (sg > 0 ? f : (a) => f(1 - a)), co = (c) => (sg > 0 ? c : [c[1], c[0], c[3], c[2]]), re = (f) => (sg > 0 ? f : (a, b) => f(1 - a, b));
      // pectoral en aile : il s'écarte du cœur et remonte vers l'épaule
      plaque(tronc, { u: U((b) => 0.1 + 0.2 * Math.max(0, 1 - Math.abs(b - 0.46) * 2.4), 1.36), v: [M((a) => 1.456 - 0.02 * a), M((a) => 1.248 + 0.055 * a)], h: 0.017, coin: 0.02, coins: co([0, 1, 1, 0]), nx: 6, ny: 6, os: 'chest', m: MAIN, st: 7, relief: re((a, b) => 0.013 * Math.min(1, b / 0.66) * Math.min(1, (1.12 - b) / 0.46) * soft(-0.15, 0.3, a) * soft(1.1, 0.72, a)) });
      // trapèzes, montants du col
      plaque(tronc, { u: U((b) => 0.36 + 0.08 * b, 1.5), v: [M((a) => 1.532 - 0.022 * a), M((a) => 1.464 - 0.012 * a)], h: 0.013, coin: 0.01, nx: 4, ny: 3, os: 'chest', m: BIS });
      plaque(tronc, { u: U(1.58, 2.94), v: [M((a) => 1.506 + 0.022 * a), M((a) => 1.462 + 0.01 * a)], h: 0.013, coin: 0.006, nx: 4, ny: 2, os: 'chest', m: BIS });
      // flanc : trois lames obliques
      for (let i = 0; i < 3; i++) plaque(tronc, { u: U((b) => 0.62 + 0.03 * i + (i ? 0 : 0.14 * (1 - b)), (b) => 2.0 + 0.1 * b), v: [M((a) => (i ? 1.216 : 1.222) - i * 0.064 + 0.062 * a), M((a) => 1.16 - i * 0.064 + 0.062 * a)], h: 0.014 - i * 0.001, bv: 0.0035, coin: 0.012, nx: 5, ny: 2, os: i ? [['torso', 0.6 - i * 0.2], ['spine', 0.4 + i * 0.2]] : [['chest', 0.4], ['torso', 0.6]], m: i === 1 ? BIS : MAIN, relief: re((a) => 0.006 * S(a * PI)) });
      // Jupe de lames : évasée, elle pend de la ceinture et suit un peu la cuisse
      for (const [u0, u1, y1, m, st, kc] of [[0.6, 1.2, 0.862, BIS, 0, 0.5], [1.27, 2.02, 0.848, MAIN, 7, 0.42], [2.09, 2.8, 0.826, ACIER, 2, 0.26]]) plaque(jupe, { u: U((b) => u0 + 0.04 * b, (b) => u1 - 0.03 * b), v: [M((a) => 0.99), M((a) => y1 - 0.018 * r2(a))], h: 0.012, coin: 0.018, coins: co([0, 0, 1, 1]), nx: 4, ny: 3, os: [['hips', 1 - kc], ['thigh' + s, kc]], m, st, relief: re((a, b) => 0.007 * r2(a) * (0.4 + 0.6 * b)) });
      plaque(tronc, { u: U(0.4, 1.66), v: [M((a) => 1.034 + 0.008 * a), M(() => 0.996)], h: 0.015, bv: 0.003, coin: 0.008, nx: 5, ny: 1, os: [['hips', 0.7], ['spine', 0.3]], m: ACIER });
      plaque(tronc, { u: U(1.72, 2.94), v: [M((a) => 1.042 - 0.008 * a), M(() => 0.996)], h: 0.015, bv: 0.003, coin: 0.008, nx: 5, ny: 1, os: [['hips', 0.7], ['spine', 0.3]], m: ACIER });
      // reins : deux lames qui suivent la colonne
      for (let i = 0; i < 2; i++) plaque(tronc, { u: U((b) => 2.08 + 0.1 * b, 2.92), v: [M((a) => (i ? 1.118 : 1.206) + 0.01 * a), M((a) => (i ? 1.05 : 1.128) + 0.0 * a)], h: 0.013, coin: 0.012, nx: 4, ny: 2, os: i ? 'spine' : 'torso', m: i ? MAIN : ACIER, relief: re((a, b) => 0.005 * S(a * PI)) });
      // dos : omoplate, puis bloc de poussée
      plaque(tronc, { u: U((b) => 1.62 + 0.36 * b, (b) => 2.94 - 0.02 * b), v: [M((a) => 1.45 + 0.006 * a), M((a) => 1.29 - 0.075 * a)], h: 0.017, coin: 0.02, nx: 6, ny: 5, os: 'chest', m: MAIN, st: 7, relief: re((a, b) => 0.01 * Math.min(1, b / 0.6) * Math.min(1, (1.15 - b) / 0.55)) });
      const bx = sg * 0.082, bloc = surf((u, t) => { const k = clef([[0, 0.022, 0.012, 2.6], [0.12, 0.034, 0.03, 3.2], [0.5, 0.037, 0.036, 3.2], [0.85, 0.031, 0.031, 3], [1, 0.026, 0.026, 2.6]], t), e = 2 / k[3]; return [bx + sg * 0.018 * (1 - t) + sg * k[1] * sup(S(u), e), mix(1.455, 1.225, t), mix(-0.135, -0.142, t) - k[2] * sup(C(u), e)]; }, (u, t) => [bx + sg * 0.018 * (1 - t), mix(1.455, 1.225, t), -0.138]);
      { const rows = []; for (let j = 0; j <= 6; j++) rows.push(Array.from({ length: 13 }, (_, i) => { const u = i / 12 * PI * 2, t = j / 6, p = bloc.P(u, t), n = bloc.n(u, t); return { p, n, o: [p[0] * 0, 0, Math.min(0, p[2] + 0.1)], ao: 0.7 }; })); nappe(rows, 'chest', ACIER, 0, 0.05, 0.7); }
      plaque(bloc, { u: [-1.15, 1.15], v: [(a) => 0.1 - 0.06 * r2(a), (a) => 0.66 + 0.1 * r2(a)], h: 0.009, coin: 0.01, nx: 4, ny: 4, os: 'chest', m: MAIN, st: 1, t: 0.07, relief: (a) => 0.007 * r2(a) });
      plaque(bloc, { u: [-1.05, 1.05], v: [0.8, 0.93], h: 0.005, bv: 0.002, coin: 0.004, nx: 2, ny: 2, os: 'chest', m: LUM, st: 1, t: 0.08 });
      { const o = [bx + sg * 0.035, 1.4, -0.15], X2 = nor([sg * 0.62, 0.5, -0.6]), Y2 = nor(cross(X2, nor([sg * 0.5, 0.1, 0.85]))), y2 = Y2[1] > 0 ? Y2.map((x) => -x) : Y2; aile([[-0.02, -0.028], [0.05, -0.03], [0.112, -0.006], [0.112, 0.006], [0.04, 0.062], [-0.02, 0.1]], o, X2, y2, 0.018, 0.007, 'chest', ACIER, 0, 0.1); aile([[0.03, -0.037], [0.052, -0.037], [0.118, -0.0115], [0.118, -0.004], [0.05, -0.029]], o, X2, y2, 0.008, 0.002, 'chest', LUM, 1, 0.12); }

      // ---- Casque, un côté
      const g = PI / 180, tete = (o) => plaque(casque, Object.assign({ os: 'head', bv: 0.003 }, o, { u: U(o.u[0], o.u[1]), v: o.v.map((f) => (typeof f === 'function' ? M(f) : f)), coins: o.coins && co(o.coins), relief: o.relief && re(o.relief) })), fente = (a) => (-13 + 31 * Math.pow(a, 0.9)) * g;
      tete({ u: [(b) => 0.014 + 0.176 * soft(0.06, 0.3, b), (b) => 1.08 - 0.06 * Math.abs(b - 0.4)], v: [(a) => (30 + 9 * a) * g, (a) => (178 - 20 * a) * g], h: 0.01, coin: 0.01, coins: [0, 1, 1, 1], nx: 6, ny: 10, m: MAIN, st: 11 });
      tete({ u: [0.2, (b) => 1.14 - 0.2 * b], v: [(a) => (182 - 19 * a) * g, (a) => (238 - 2 * a) * g], h: 0.01, coin: 0.01, nx: 5, ny: 4, m: BIS, st: 2, t: 0.03 });
      tete({ u: [(b) => 0.72 - 0.12 * b, (b) => 1.24 - 0.12 * b], v: [(a) => (-24 + 28 * a) * g, (a) => (-72 - 14 * a) * g], h: 0.014, coin: 0.01, nx: 4, ny: 4, m: MAIN });
      { const o = oreille(sg); plaque(o, { u: [(b) => -0.42 - 0.14 * S(b * PI), (b) => 0.36 + 0.14 * S(b * PI)], v: [0.42, -0.5], h: 0.015, coin: 0.018, nx: 3, ny: 3, os: 'head', m: BIS, st: 8, t: 0.06 }); const c0 = add(o.P(-0.1, 0.02), [sg, 0, 0], 0.012), X2 = nor([sg * 0.03, 0.42, -0.9]); aile([[-0.018, -0.012], [0.05, -0.012], [0.088, 0.001], [0.085, 0.008], [0.045, 0.012], [-0.018, 0.012]], c0, X2, nor(cross(X2, [sg, 0, 0])), 0.012, 0.004, 'head', MAIN, 0, 0.09); }
    }

    // ---- Axe du corps
    const r2 = (a) => 1 - Math.abs(a * 2 - 1), g = PI / 180;
    const hex = surf((u, v) => add([CORE[0], CORE[1], tronc.P(0, CORE[1])[2] - 0.004], [u, v, -(u * u + v * v) * 1.5], 1), () => [0, CORE[1], 0]);
    // logement du cœur : hexagone pointe en bas, bordé d'acier
    { const an = (i, r) => { const a = i / 6 * PI * 2 + PI / 2; return [C(a) * r * 0.94, S(a) * r]; }, rang = (r, z, n, ao) => Array.from({ length: 7 }, (_, i) => { const [x, y] = an(i, r), b = hex.P(x, y); return { p: add(b, [0, 0, 1], z), n: nor([x * n, y * n, 0.02]), o: [0, 0, z + 0.02], b, ao }; }); nappe([rang(0.062, -0.01, 1, 0.4), rang(0.061, 0.018, 1, 0.9), rang(0.056, 0.026, 1, 1), rang(0.044, 0.026, 1, 1), rang(0.037, 0.015, -1, 0.5)], 'chest', ACIER, 0, 0.0, 0.85);
      nappe([rang(0.038, 0.0155, 1, 1), rang(0.019, 0.019, 1, 1), rang(0.0002, 0.021, 1, 1)].map((r) => r.map((v) => Object.assign(v, { n: [0, 0, 1] }))), 'chest', LUM, 5, 0.0, 0.5); }
    plaque(tronc, { u: [(b) => -0.36 + 0.24 * b, (b) => 0.36 - 0.24 * b], v: [(a) => 1.262 - 0.012 * r2(a), 1.142], h: 0.017, coin: 0.01, coins: [1, 1, 0, 0], nx: 4, ny: 4, os: [['chest', 0.4], ['torso', 0.6]], m: BIS, st: 1, relief: (a) => 0.008 * r2(a) });
    plaque(tronc, { u: [-0.4, 0.4], v: [(a) => 1.472 - 0.016 * r2(a), (a) => 1.415 - 0.02 * r2(a)], h: 0.013, coin: 0.01, nx: 4, ny: 2, os: 'chest', m: ACIER, relief: (a) => 0.006 * r2(a) });
    // abdomen : chevrons
    for (let i = 0; i < 3; i++) for (const k of [1, -1]) plaque(tronc, { u: k > 0 ? [0.03, 0.72 - 0.05 * i] : [-0.72 + 0.05 * i, -0.03], v: [(a) => 1.13 - i * 0.043 + 0.034 * (k > 0 ? a : 1 - a), (a) => 1.094 - i * 0.043 + 0.034 * (k > 0 ? a : 1 - a)], h: 0.011, bv: 0.003, nx: 3, ny: 1, os: [['torso', 0.5 - i * 0.2], ['spine', 0.5 + i * 0.2]], m: i === 1 ? ACIER : MAIN });
    // boucle, pagne
    plaque(tronc, { u: [(b) => -0.34 + 0.12 * b, (b) => 0.34 - 0.12 * b], v: [(a) => 1.028 - 0.018 * r2(a) + 0.02, (a) => 0.99 - 0.022 * r2(a)], h: 0.02, coin: 0.006, nx: 4, ny: 2, os: [['hips', 0.7], ['spine', 0.3]], m: BIS, st: 0 });
    plaque(jupe, { u: [(b) => -0.46 + 0.2 * b, (b) => 0.46 - 0.2 * b], v: [(a) => 0.978 - 0.014 * r2(a), (a) => 0.862 - 0.03 * r2(a)], h: 0.014, coin: 0.01, nx: 4, ny: 3, os: 'hips', m: MAIN, relief: (a) => 0.008 * r2(a) });
    plaque(jupe, { u: [(b) => PI - 0.27 + 0.1 * b, (b) => PI + 0.27 - 0.1 * b], v: [0.99, (a) => 0.83 - 0.03 * r2(a)], h: 0.016, coin: 0.012, coins: [0, 0, 1, 1], nx: 4, ny: 4, os: 'hips', m: MAIN, st: 1, relief: (a) => 0.01 * r2(a) });
    // colonne : vertèbres en chevron et leur filet de lumière
    for (let i = 0; i < 8; i++) { const y = 1.475 - i * 0.0575, o = i < 3 ? 'chest' : i < 5 ? 'torso' : i < 7 ? 'spine' : 'hips', l = 0.17 + 0.02 * S(i); plaque(tronc, { u: [PI - l, PI + l], v: [(a) => y - 0.012 * r2(a), (a) => y - 0.044 - 0.014 * r2(a)], h: 0.02, coin: 0.006, nx: 2, ny: 1, os: o, m: i % 2 ? ACIER : BIS, st: 9, relief: (a) => 0.008 * r2(a) }); }
    // col relevé, ouvert devant
    { const col = surf((u, t) => { const k = Math.pow(0.5 - 0.5 * C(u), 0.8), w = mix(0.084, 0.092, t), y = 1.53 + (0.036 + 0.052 * k) * t - 0.012 * (1 - k); return [w * S(u), y, 0.014 + (C(u) > 0 ? mix(0.092, 0.104, t) : mix(0.078, 0.09, t)) * C(u)]; }, (u, t) => [0, 1.54, 0.014]); for (const [a, b] of [[0.12, 1.5], [1.6, 2.98], [3.3, 4.68], [4.78, 6.16]]) plaque(col, { u: [a, b], v: [1, 0], h: 0.007, bv: 0.003, fond: 0.005, coin: 0.008, nx: 5, ny: 2, os: [['chest', 0.6], ['neck', 0.4]], m: a > 1.5 && a < 4 ? MAIN : BIS }); }

    // ---- Casque, au centre
    { const rows = []; for (let j = 0; j <= 18; j++) rows.push(Array.from({ length: 13 }, (_, i) => { const l = mix(-1.55, 1.55, i / 12), f = mix(-110, 250, j / 18) * g, n = casque.n(l, f); return { p: add(HEAD, sub(casque.P(l, f), HEAD), 0.985), n, o: n.map((x) => x * 0.012), ao: 0.5 }; })); nappe(rows, 'head', VERRE, 0, undefined, 0.6); }
    const fente = (a) => (-13 + 31 * Math.pow(Math.abs(a * 2 - 1), 0.9)) * g, ep = (a) => (3.6 - 2.6 * Math.pow(Math.abs(a * 2 - 1), 1.6)) * g, tete = (o) => plaque(casque, Object.assign({ os: 'head', bv: 0.003 }, o));
    tete({ u: [-1.0, 1.0], v: [(a) => (29 + 5 * Math.abs(a * 2 - 1)) * g, (a) => fente(a) + ep(a)], h: 0.007, bv: 0.002, nx: 14, ny: 3, m: VERRE, st: 0, t: 0.06 });
    tete({ u: [-1.0, 1.0], v: [(a) => fente(a) + ep(a) + 0.03, (a) => fente(a) - ep(a) - 0.03], h: 0.0035, bv: 0.001, nx: 14, ny: 1, m: LUM, st: 4, t: 0.07 });
    tete({ u: [(b) => -1.0 + 0.32 * b, (b) => 1.0 - 0.32 * b], v: [(a) => fente(a) - ep(a), (a) => (-31 + 5 * Math.abs(a * 2 - 1)) * g], h: 0.008, bv: 0.002, nx: 14, ny: 3, m: VERRE, st: 0, t: 0.06 });
    tete({ u: [(b) => -0.62 + 0.12 * b, (b) => 0.62 - 0.12 * b], v: [(a) => (-33 + 5 * Math.abs(a * 2 - 1)) * g, -69 * g], h: 0.014, coin: 0.008, coins: [0, 0, 1, 1], nx: 6, ny: 4, m: BIS, st: 10, t: 0.05, relief: (a) => 0.005 * r2(a) });
    tete({ u: [(b) => -0.165 * soft(-0.1, 0.55, b), (b) => 0.165 * soft(-0.1, 0.55, b)], v: [47 * g, 122 * g], h: 0.012, bv: 0.0028, nx: 4, ny: 7, m: ACIER, st: 1, t: 0.05, relief: (a, b) => 0.014 * r2(a) * (0.2 + 0.8 * b) });
    tete({ u: [(b) => -0.17 + 0.02 * b, (b) => 0.17 - 0.02 * b], v: [124 * g, 226 * g], h: 0.011, coin: 0.004, nx: 4, ny: 6, m: ACIER, st: 0, t: 0.04, relief: (a, b) => 0.013 * r2(a) * (1 - 0.6 * b) });

    // Souffles et halos : origine, sens, rayon, longueur, os, groupe (0 semelle, 1 paume, 2 dos, 3 poing)
    out.feux = []; for (const s of ['.L', '.R']) { const sg = s === '.L' ? 1 : -1, h0 = arr(R['hand' + s]), m = arr(R['f31' + s]), pn = R['f21' + s].clone().sub(R['hand' + s]).cross(R['f51' + s].clone().sub(R['hand' + s])).normalize(); if (pn.y > 0) pn.negate(); const n = arr(pn), c = add(h0, sub(m, h0), 0.62); for (const z of [0.0, 0.135]) out.feux.push([[R['foot' + s].x + (z - 0.01) * 0.094 * sg, 0.004, z], [0, -1, z ? 0.75 : 0.6], z ? 0.03 : 0.034, z ? 0.34 : 0.5, z ? 'toes' + s : 'foot' + s, 0]); out.feux.push([add(c, n, 0.02), n, 0.022, 0.3, 'hand' + s, 1], [[sg * 0.1, 1.226, -0.146], [0, -1, -0.18], 0.027, 0.5, 'chest', 2], [add(add(h0, sub(m, h0), 0.95), n, 0.03), n, 0.085, 0, 'hand' + s, 3]); }
    // Creux : le collant s'assombrit sous les plaques voisines
    const boite = new Map(), kk = (x, y, z) => `${x},${y},${z}`, pas = 0.03; for (const p of tops) { const k = kk(...p.map((x) => Math.floor(x / pas))); if (!boite.has(k)) boite.set(k, 0); boite.set(k, boite.get(k) + 1); }
    for (let i = 0; i < out.t.length; i++) if (!out.r[i * 4 + 3] && out.r[i * 4 + 1] !== 6) { const p = out.p.slice(i * 3, i * 3 + 3).map((x) => Math.floor(x / pas)); let n = 0; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) n += boite.get(kk(p[0] + x, p[1] + y, p[2] + z)) || 0; out.ao[i] = mix(0.95, 0.42, clamp(n / 40, 0, 1)); }
    // Triangles rangés par tranches d'arrivée : pendant la marée, on ne dessine que ceux qu'elle a déjà atteints
    { const L = []; for (let i = 0; i < out.i.length; i += 3) { const f = out.i.slice(i, i + 3), k = Math.floor(Math.min(...f.map((q) => out.t[q])) * RANGS); (L[k] || (L[k] = [])).push(...f); } let n = 0; out.rang = []; for (let k = 0; k < RANGS; k++) { n += L[k] ? L[k].length : 0; out.rang.push(n); } out.i = L.flat(); }
    return out;
  }
  HO.armureForge = forge; let moule = null; // la forge ne sert qu'une fois : les tableaux survivent aux changements de qualité

  // ---------------------------------------------------------------- Shaders
  const OUT = `float nH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    // nid d'abeille : centre de la cellule, distance au bord (1 au bord)
    vec3 nHex(vec2 p){const vec2 s=vec2(1.,1.7320508);vec4 c=floor(vec4(p,p-vec2(.5,1.))/s.xyxy)+.5;vec4 h=vec4(p-c.xy*s,p-(c.zw+.5)*s);vec4 r=dot(h.xy,h.xy)<dot(h.zw,h.zw)?vec4(h.xy,c.xy):vec4(h.zw,c.zw+.5);vec2 a=abs(r.xy);return vec3(r.zw,2.*max(a.x,dot(a,vec2(.5,.8660254))));}`;
  const FRONT = 'uniform float uF,uH;float nF(float t){return t>.7?min(uF,uH):uF;}';
  // Un point sort du corps, dépasse un peu, puis se cale ; les plaques arrivent après le film
  const POSE = `float nL=nF(aT)-aT;float nG=clamp(nL/mix(.05,.06,aR.w),0.,1.);nG=nG<=0.?0.:1.+2.4*pow(nG-1.,3.)+1.4*pow(nG-1.,2.);
    transformed-=aP*(1.-nG);float nR=exp(-pow((nL-.02)/.022,2.));transformed+=normal*nR*(.006+.007*sin(position.y*95.+position.x*70.+uT*26.)*(1.-aR.w));`;

  function matiere(u) {
    const m = HO.kit.mat('nanite', { roughness: 0.4, metalness: 1, clearcoat: 0.4, clearcoatRoughness: 0.38, envMapIntensity: 1.25 }, {
      uniforms: u, vPars: 'attribute float aT;attribute vec3 aP;attribute vec4 aR;attribute vec2 aW;varying float vT;flat varying vec4 vR;varying vec2 vW;uniform float uT;' + FRONT, vPos: POSE + 'vT=aT;vR=aR;vW=aW;',
      pars: 'varying float vT;flat varying vec4 vR;varying vec2 vW;uniform float uT,uE,uLum,uCo;uniform vec3 uA,uB,uC,uL;' + FRONT + OUT,
      couleur: `vec2 q=vUv,w=vW;float rl=floor(vR.x+.5),st=floor(vR.y+.5),sd=vR.z,pl=vR.w,ed=min(min(q.x,w.x-q.x),min(q.y,w.y-q.y)),px=length(fwidth(q))+1e-6;
        vec3 ce=nHex((q+sd*3.)/.0105);float hc=nH(ce.xy),nl=nF(vT)-vT-hc*.03,gr=clamp(nl/.022,0.,1.);if(nl<0.||ce.z>gr*1.25)discard;
        // dégâts : des plaques de cellules manquent, le métal se fend
        float dm=1.-uE,tr=1.,cr=0.;if(dm>.02){float fd=ff3(P*4.6+sd*1.3)+(hc-.5)*.06;tr=fd-mix(.2,.52,dm)*smoothstep(.02,.15,dm);if(pl>.5&&tr<0.&&rl<4.5&&!(rl==3.&&st==5.))discard;cr=(1.-smoothstep(.004,.004+.02*dm,abs(ff3(P*13.+7.)-.47)))*smoothstep(.0,.3,dm)*smoothstep(.16,.10,tr);}
        float jeune=1.-smoothstep(0.,.075,nl),mil=abs(q.x-w.x*.5),fine=1.-smoothstep(.0002,.0005,px),br=mix(.5,nn3(vec3(q.x*1100.,q.y*22.,sd*9.)),1.-smoothstep(.0004,.0016,px));
        vec3 ca=rl<.5?uC*.75:rl<1.5?uA:rl<2.5?uB:rl<3.5?vec3(.02):rl<4.5?mix(uC,vec3(.16,.165,.175),.55):uC*.18;
        float ra=rl<.5?.52:rl<1.5?.44:rl<2.5?.42:rl<3.5?.3:rl<4.5?.47:.1,me=rl>4.5?.35:rl<.5?.8:1.,lu=0.,hb=0.;
        // rainures : un liseré le long du bord, puis le dessin propre à la plaque
        float lg=pl>.5&&min(w.x,w.y)>.035&&rl<4.5&&rl!=3.?1.-smoothstep(.0006,.0006+px,abs(ed-.0085)):0.,lm=0.;
        if(st==1.&&pl>.5&&rl<2.5){float a=smoothstep(.012,.02,q.y-w.y*.2)*smoothstep(.012,.02,w.y*.78-q.y);lm=(1.-smoothstep(.0013,.0013+px,mil))*a;lg=max(lg*(1.-a*step(mil,.012)),(1.-smoothstep(.0008,.0008+px,abs(mil-.0045)))*a);}
        if(st==2.&&rl<2.5){vec2 c=(q-w*.5)/w;float in1=smoothstep(.27,.25,abs(c.x))*smoothstep(.3,.28,abs(c.y)),f=abs(fract((q.y+abs(q.x-w.x*.5)*.7)/.0105)-.5);lg=max(lg,in1*smoothstep(.16,.16+px*95.,f));}
        if(st==3.){float d=abs(q.y-w.y*.5+mil*.8);lg=max(lg,1.-smoothstep(.0007,.0007+px,abs(d-.006)));}
        if(st==4.){float d=q.y-w.y*.62+q.x*.7;ca=mix(ca,uB,smoothstep(0.,px+.0003,d));lg=max(lg,1.-smoothstep(.0008,.0008+px,abs(d)));}
        if(st==5.&&rl<2.5){float d=mil*.9+q.y-w.y*.72;ca=mix(ca,uB,smoothstep(-.0002,px,abs(d)-.0)*step(0.,d)*step(d,.014));lg=max(lg,1.-smoothstep(.0008,.0008+px,min(abs(d),abs(d-.014))));lm=(1.-smoothstep(.001,.001+px,abs(d-.02)))*step(.012,ed);}
        if(st==7.){float d=q.y-w.y*.7+abs(q.x-w.x*.5)*.35;ca=mix(ca,uB,step(0.,d)*step(d,.012));lg=max(lg,1.-smoothstep(.0008,.0008+px,min(abs(d),abs(d-.012))));}
        if(st==8.){vec2 c=abs(q-w*.5);float d=max(c.x,dot(c,vec2(.5,.866)));lm=1.-smoothstep(.0014,.0014+px,abs(d-.021));lg=max(lg,step(d,.0165)*smoothstep(.2,.2+px*120.,abs(fract((q.x+q.y*.5)/.008)-.5)));}
        if(st==9.){lm=(1.-smoothstep(.0016,.0016+px,mil))*step(.004,ed);}
        if(st==10.){vec2 c=vec2(mil,q.y);float a=step(.02,c.x)*step(c.x,.046)*step(w.y*.3,q.y)*step(q.y,w.y*.72);lg=max(lg*(1.-a),a*smoothstep(.18,.18+px*110.,abs(fract((q.y-c.x*.6)/.0088)-.5)));}
        if(st==6.)ca=mix(uC*1.3,uB,.16);
        if(st==11.){float d=q.x-w.x*.62-(q.y-w.y*.5)*.22;ca=mix(ca,uB,step(abs(d),.0055)*.9);lg=max(lg,1.-smoothstep(.0008,.0008+px,abs(abs(d)-.0055)));}
        // microcellules, visibles de près ; usure sur les arêtes
        vec3 mc=nHex((q+sd)/.0031);float mj=smoothstep(.84,1.,mc.z)*fine,mt=(nH(mc.xy)-.5)*fine;
        float us=pl>.5&&rl<4.5&&rl!=3.?smoothstep(.0032,.0002,ed+(N1-.42)*.014+N2*.0012)*.6+smoothstep(.80,.86,nn3(vec3(P.x*150.+P.z*90.,P.y*700.,P.z*130.)))*smoothstep(.55,.68,N1)*.2:0.;
        ca*=mix(.78,1.12,br)*mix(.82,1.1,N1)*(1.+mt*.22);ca=mix(ca,vec3(.5,.5,.51)*mix(.7,1.,br),us*(rl<.5?0.:.8));
        if(rl<.5){vec3 tx=nHex((q+sd)/.0085);float bo=smoothstep(.8,.92,tx.z)*(1.-smoothstep(.002,.006,px));ca*=1.-.6*bo;hb-=bo*.0008;ra+=.1*bo;}
        lg*=1.-lm;ca*=1.-.82*lg;hb-=lg*.0006*(1.-smoothstep(.00025,.0006,px))+mj*.00012;ra=mix(ra+(br-.5)*.14+mt*.1,.24,us*.5);
        if(rl==3.){vec2 c=q/w-.5;if(st==5.)lu=0.;else lu=st==4.?1.5*smoothstep(.0,.25,.5-abs(c.x))*smoothstep(1.06,1.17,nF(.9)):st==2.?.35:st==1.&&pl>.5?mix(.12,.8,smoothstep(.5,.2,abs(c.y)))*mix(.55,1.,step(.25,abs(fract(q.x/.0085)-.5))):.8;}
        lu=max(lu,lm*.9);
        // film jeune : métal liquide clair, cellules qui basculent
        ca=mix(ca,vec3(.62,.64,.68),jeune*.85);ra=mix(ra,.13,jeune);me=mix(me,1.,jeune);
        ca*=1.-.8*cr;ca=mix(ca,vec3(.03),pl>.5?smoothstep(.05,.0,tr)*step(.02,dm)*step(0.,tr):0.);
        diffuseColor.rgb=ca;`,
      fin: 'reflectedLight.directSpecular/=1.+.75*max(reflectedLight.directSpecular.r,max(reflectedLight.directSpecular.g,reflectedLight.directSpecular.b));', // soleil de face : l'éclat plafonne, les plaques ne blanchissent pas
      rugo: 'roughnessFactor=clamp(ra+cr*.4,.05,1.);', metal: 'metalnessFactor=me*(1.-cr);',
      relief: `normal=bumpN(normal,-vViewPosition,hb-cr*.0012);{vec3 tl=vec3(hc,nH(ce.yx+3.1),nH(ce.xy+7.7))-.5;normal=normalize(normal+tl*(jeune*jeune*2.2*(1.-.5*pl)+mt*.10*pl));}`,
      emis: `{float vie=uLum*(dm>.3?.55+.45*step(.35,nn3(vec3(uT*11.,sd*7.,1.))):1.),fr=exp(-max(nl,0.)*55.)*(1.-smoothstep(.09,.13,nl)),jo=pl*exp(-pow((nF(vT)-vT-.105)/.022,2.));vec3 bl=mix(uL,vec3(1.),.25);
        totalEmissiveRadiance+=uL*vie*lu*1.9+bl*fr*(1.3+2.6*smoothstep(.55,1.,ce.z/max(gr*1.25,.01)))*step(nl,.13)+uL*jo*(smoothstep(.004,.0,ed)*step(.0002,ed)*2.4+lg*1.8+.12);
        if(pl>.5&&dm>.02&&tr>0.)totalEmissiveRadiance+=mix(uL,vec3(1.,.35,.08),.7)*smoothstep(.02,.0,tr)*(.3+nn3(vec3(P*60.+uT*2.)))*.9*smoothstep(.02,.15,dm)+vec3(1.,.4,.1)*cr*.5*dm;
        if(rl==3.&&st==5.){vec2 c=vRest.xy-vec2(${CORE[0].toFixed(3)},${CORE[1].toFixed(3)});float hx=max(abs(c.y)*.866+abs(c.x)*.5,abs(c.x)),ax=abs(c.x),vv=c.y-ax*.8,em=0.;for(int i=0;i<3;i++){float f=float(i);em+=(1.-smoothstep(.0026,.0044,abs(vv+.0178-f*.0125)))*smoothstep(.0235-f*.006,.0215-f*.006,ax)*(.8+.2*sin(uT*3.1+f*1.3));} // trois chevrons, comme la visière
          float h2=1.-smoothstep(.0008,.0018,abs(hx-.0315));
          totalEmissiveRadiance=(uL*(em*2.4+h2*1.5+.12)+vec3(1.)*em*smoothstep(.02,.0,ax)*1.9)*uLum*(1.+uCo*2.5);}}`,
    }, 0.4);
    m.shadowSide = T3.DoubleSide; // la semelle seule laissait un liseré de soleil sous le pied
    return m;
  }
  // Ombre portée : même marée que l'image, sinon la partie absente assombrirait le corps
  const ombre = (u, vetement) => HO.patch(new T3.MeshDepthMaterial({ depthPacking: T3.RGBADepthPacking }), vetement ? 'ombre-habit' : 'ombre-nanite', { uniforms: u, vPars: `attribute float aT;varying float vT;uniform float uT;${vetement ? '' : 'attribute vec3 aP;attribute vec4 aR;'}${FRONT}`, vert: { begin_vertex: `@\n vT=aT;${vetement ? '' : '{vec3 normal=vec3(0.);' + POSE + '}'}` }, fPars: 'varying float vT;' + FRONT, frag: { map_fragment: `@\n if(nF(vT)${vetement ? '>vT+.03' : '<vT+.015'})discard;` } });
  // Habits, peau et cheveux : la marée les ronge cellule par cellule, là où l'armure est déjà posée
  function ronge(m, u, serre) {
    const f = m.onBeforeCompile, k = m.customProgramCacheKey() + '-nano' + serre; m.onBeforeCompile = (s) => {
      f(s); Object.assign(s.uniforms, { uF: u.uF, uH: u.uH, uL: u.uL }); const put = (t, a, b) => { if (!t.includes(a)) throw new Error('shader : ' + a); return t.replace(a, b); };
      s.vertexShader = 'attribute float aT;varying float nvT;' + FRONT + '\n' + put(s.vertexShader, '#include <begin_vertex>', `#include <begin_vertex>\n nvT=aT;transformed-=normal*smoothstep(-.02,.035,nF(aT)-aT)*${serre.toFixed(3)};`);
      s.fragmentShader = 'varying float nvT;uniform vec3 uL;' + FRONT + '\n' + put(put(s.fragmentShader, '#include <map_fragment>', 'float nA=nF(nvT)-nvT-.012-hh3(floor(vRest*210.)+.5)*.03;if(nA>0.)discard;\n#include <map_fragment>'), '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=uL*smoothstep(-.012,0.,nA)*1.6;');
    }; m.customProgramCacheKey = () => k;
  }

  // ---------------------------------------------------------------- Énergie : souffles, poings, rayon, essaim
  const PEAU = '#include <common>\n#include <skinning_pars_vertex>\n', PLI = '\n#include <skinbase_vertex>\n#include <skinning_vertex>\n', FIN = '\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n', add3 = { transparent: true, depthWrite: false, blending: T3.AdditiveBlending };
  const pieces = (g, L, sk) => { const P = [], K = [], si = [], sw = [], X = {}; for (const k in L[0].at) X[k] = []; for (const q of L) { P.push(...q.p); for (const k in X) X[k].push(...q.at[k]); const w = q.w || [[q.os, 1]]; for (let i = 0; i < q.p.length / 3; i++) for (let j = 0; j < 4; j++) { si.push(w[j] ? w[j][0] : 0); sw.push(w[j] ? w[j][1] : 0); } } g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); for (const k in X) g.setAttribute(k, new T3.Float32BufferAttribute(X[k], X[k].length / (P.length / 3))); g.setAttribute('skinIndex', new T3.Uint8BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T3.Float32BufferAttribute(sw, 4)); if (sk) g.setIndex(sk); return g; };
  function souffles(M, noms, u) { // tous les jets et halos en un seul appel de dessin
    const L = [], I = []; let n = 0; const N = 12; for (const [o, d0, r, l, os, gr] of M.feux) { const d = nor(d0), a = nor(cross(d, Math.abs(d[2]) > 0.8 ? [1, 0, 0] : [0, 0, 1])), b = cross(d, a), p = [], q = [], c = [], nn = []; const J = gr === 3 ? 7 : 5;
      for (let j = 0; j < J; j++) for (let i = 0; i <= N; i++) { const u0 = i / N * PI * 2, t = j / (J - 1), x = gr === 3 ? S(t * PI) * r : r * (1 + 0.35 * S(t * PI)) * Math.pow(1 - t, 0.7), y = gr === 3 ? -C(t * PI) * r : t * l; const v = add(add(add([0, 0, 0], a, C(u0) * x), b, S(u0) * x), d, y); p.push(...o); q.push(...v); nn.push(...(gr === 3 ? nor(v) : add(a.map((e) => e * C(u0)), b, S(u0)))); c.push(t, gr, u0, gr === 3 ? r : l); }
      for (let j = 0; j < J - 1; j++) for (let i = 0; i < N; i++) { const k = n + j * (N + 1) + i; I.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); } n += J * (N + 1); L.push({ p, at: { aD: q, aC: c, aN: nn }, os: noms.indexOf(os) }); }
    return new T3.SkinnedMesh(pieces(new T3.BufferGeometry(), L, I), new T3.ShaderMaterial(Object.assign({ side: T3.DoubleSide, uniforms: { uG: u.uG, uL: u.uL, uT: u.uT }, vertexShader: PEAU + `attribute vec3 aD,aN;attribute vec4 aC;uniform vec4 uG;uniform float uT;varying vec3 vC;varying float vK;varying float vF;
      void main(){float k=aC.y<.5?uG.x:aC.y<1.5?uG.y:aC.y<2.5?uG.z:uG.w;vK=k;vC=aC.xyz;float fl=aC.y<2.5?k*(.75+.25*sin(uT*61.+aC.y*2.+position.x*30.))*(1.+.12*sin(uT*97.+aC.z*2.)):(.75+.45*k);vec3 transformed=position+aD*fl*step(.01,k);
      vec3 objectNormal=aN;${PLI} vec4 mv=modelViewMatrix*vec4(transformed,1.);mat4 sm=bindMatrixInverse*(boneMatX*skinWeight.x)*bindMatrix;vec3 n=normalize(normalMatrix*mat3(sm)*objectNormal);vF=abs(dot(n,normalize(-mv.xyz)));gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `uniform vec3 uL;uniform float uT;varying vec3 vC;varying float vK,vF;void main(){if(vK<.01)discard;vec3 c;if(vC.y>2.5)c=mix(uL,vec3(1.),.15)*vK*(pow(vF,4.)*.4+pow(vF,16.)*1.3)*(.8+.2*sin(uT*37.+vC.z*3.));else{float y=vC.x,on=.72+.28*sin(y*34.-uT*46.);c=mix(vec3(1.),uL,smoothstep(0.,.35,y))*pow(1.-y,2.)*vF*vF*on*vK*1.9;}gl_FragColor=vec4(c,1.);${FIN}}` }, add3)));
  }
  function faisceau(u) { // rayon de poitrine : gaine, âme blanche, éclat au départ et à l'impact. Axe z, longueur dans uD
    const g = [], c = [], I = []; let n = 0; const N = 14, tube = (r, k) => { for (let j = 0; j <= 10; j++) for (let i = 0; i <= N; i++) { const a = i / N * PI * 2; g.push(C(a) * r, S(a) * r, 0); c.push(j / 10, k, a, 0); } nappe(11); }, boule = (r, z, k) => { for (let j = 0; j <= 6; j++) for (let i = 0; i <= N; i++) { const a = i / N * PI * 2, b = j / 6 * PI; g.push(S(b) * C(a) * r, S(b) * S(a) * r, C(b) * r); c.push(z, k, a, 0); } nappe(7); }, nappe = (J) => { for (let j = 0; j < J - 1; j++) for (let i = 0; i < N; i++) { const k = n + j * (N + 1) + i; I.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); } n += J * (N + 1); };
    tube(0.095, 0); tube(0.03, 1); boule(0.13, 0, 2); boule(0.4, 1, 2); const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.Float32BufferAttribute(g, 3)); geo.setAttribute('aC', new T3.Float32BufferAttribute(c, 4)); geo.setIndex(I);
    const m = new T3.Mesh(geo, new T3.ShaderMaterial(Object.assign({ side: T3.DoubleSide, uniforms: { uD: u.uD, uRay: u.uRay, uL: u.uL, uT: u.uT }, vertexShader: `attribute vec4 aC;uniform float uD,uRay,uT;varying vec4 vC;varying float vF;void main(){vC=aC;vec3 p=position;float z=aC.x*uD,w=smoothstep(0.,.35,z);if(aC.y<1.5)p.xy*=uRay*mix(.35,1.,w)*(1.+.13*sin(z*5.-uT*60.)+.08*sin(z*13.-uT*95.));else p*=(.5+.5*uRay)*(1.+.12*sin(uT*50.));vec3 n=aC.y<1.5?vec3(cos(aC.z),sin(aC.z),0.):normalize(position);
      vec4 mv=modelViewMatrix*vec4(p+vec3(0.,0.,z),1.);vF=abs(dot(normalize(normalMatrix*n),normalize(-mv.xyz)));vC.w=z;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `uniform vec3 uL;uniform float uRay,uT;varying vec4 vC;varying float vF;void main(){vec3 c;if(vC.y<.5)c=uL*pow(vF,2.)*(.7+.35*sin(vC.w*9.-uT*70.+vC.z*2.))*1.1;else if(vC.y<1.5)c=mix(uL,vec3(1.),.6)*pow(vF,1.2)*2.2;else c=mix(uL,vec3(1.),.3)*(pow(vF,3.)*.45+pow(vF,14.)*1.6);gl_FragColor=vec4(c*uRay,1.);${FIN}}` }, add3)));
    m.frustumCulled = false; m.visible = false; return m;
  }
  function essaim(M, u) { // éclats de nanites qui précèdent le front, puis se posent
    const L = [], I = [], B = [], g = []; for (let i = 0; i < M.t.length; i++) if (!M.r[i * 4 + 3] && M.r[i * 4 + 1] !== 6) B.push(i); let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, N = 190; let n = 0;
    for (let k = 0; k < N; k++) { const i = B[Math.floor(rnd() * B.length)], p = M.p.slice(i * 3, i * 3 + 3), nn = M.n.slice(i * 3, i * 3 + 3), w = [0, 1, 2, 3].map((j) => [M.si[i * 4 + j], M.sw[i * 4 + j]]), sd = rnd(), d = sub(p, M.t[i] > 0.7 ? [0, 1.5, 0] : CORE), f = nor(add(d, nn, -dot(d, nn))), q = { p: [], at: { aN: [], aF: [], aV: [] }, w }; for (const [x, y] of [[1, 0], [0.5, 0.87], [-0.5, 0.87], [-1, 0], [-0.5, -0.87], [0.5, -0.87]]) { q.p.push(...p); q.at.aN.push(...nn, M.t[i]); q.at.aF.push(...f); q.at.aV.push(x, y, sd); } I.push(n, n + 1, n + 2, n, n + 2, n + 3, n, n + 3, n + 4, n, n + 4, n + 5); n += 6; L.push(q); }
    return new T3.SkinnedMesh(pieces(new T3.BufferGeometry(), L, I), new T3.ShaderMaterial({ side: T3.DoubleSide, uniforms: { uF: u.uF, uH: u.uH, uL: u.uL, uT: u.uT }, vertexShader: PEAU + `attribute vec4 aN;attribute vec3 aF,aV;uniform float uT;varying float vX;varying vec3 vN2,vP2;${FRONT}
      void main(){float s=aV.z,x=clamp((nF(aN.w)-aN.w+.085)/.15,0.,1.),h=sin(x*3.1416);vX=x;vec3 nn=aN.xyz,b=cross(nn,aF);float a=uT*(5.+9.*s)+s*40.;vec3 e1=normalize(aF*cos(a)+nn*sin(a)),e2=normalize(b*cos(a*.7)+cross(e1,b)*sin(a*.7));
      vec3 transformed=position+nn*(.012+h*(.03+.085*s))+aF*(x-.6)*(.10+.16*s)+b*h*(fract(s*17.)-.5)*.09+(e1*aV.x+e2*aV.y)*(.0045+.0065*fract(s*7.))*h;vec3 objectNormal=cross(e1,e2);${PLI} vec4 mv=modelViewMatrix*vec4(transformed,1.);vP2=mv.xyz;vN2=normalMatrix*objectNormal;gl_Position=h<.02?vec4(2.,2.,2.,1.):projectionMatrix*mv;}`,
      fragmentShader: `uniform vec3 uL;varying float vX;varying vec3 vN2,vP2;void main(){vec3 n=normalize(vN2),v=normalize(-vP2);float f=abs(dot(n,v));vec3 r=reflect(-v,n);vec3 c=mix(vec3(.10,.11,.13),vec3(.95,1.,1.05),smoothstep(-.1,.8,r.y))*.8+uL*(pow(1.-f,2.)*.8+.9*smoothstep(.55,.2,vX));gl_FragColor=vec4(c,1.);${FIN}}` }));
  }

  // ---------------------------------------------------------------- Montage sur le pilote
  // b : corps (makeBody) ; o.fx : groupe en repère monde ; o.absorbe : pièces rigides avalées [{ o, t }]
  HO.makeArmure = function (b, o) {
    const { rest, sk, root, B } = b, noms = HO.CAST.pilote.bones.map((x) => x[0]), M = moule || (moule = forge(rest, noms)), u = { uF: { value: -1 }, uH: { value: 2 }, uT: { value: 0 }, uE: { value: 1 }, uLum: { value: 1 }, uRay: { value: 0 }, uCo: { value: 0 }, uA: { value: new T3.Color() }, uB: { value: new T3.Color() }, uC: { value: new T3.Color() }, uL: { value: new T3.Color() }, uG: { value: new T3.Vector4() }, uD: { value: 10 } };
    const geo = new T3.BufferGeometry(), at = (n, a, k, K, nm) => geo.setAttribute(n, new T3.BufferAttribute(new (K || Float32Array)(a), k, !!nm)); at('position', M.p, 3); at('normal', M.n, 3); at('uv', M.uv, 2); at('aW', M.w, 2); at('aP', M.o, 3); at('aR', M.r, 4); at('aT', M.t, 1); at('aO', M.ao, 1); at('skinIndex', M.si, 4, Uint8Array); at('skinWeight', M.sw, 4); geo.setIndex(M.i);
    const coque = new T3.SkinnedMesh(geo, matiere(u)); coque.name = 'armure'; coque.frustumCulled = false; coque.castShadow = coque.receiveShadow = true; coque.customDepthMaterial = ombre(u, false); coque.visible = false; root.add(coque); coque.bind(sk, new T3.Matrix4());
    const feu = souffles(M, noms, u), vols = essaim(M, u), jet = faisceau(u), CW = V(0, 0, 0), VW = V(0, 0, 0), ZZ = V(0, 0, 1); for (const m of [feu, vols]) { m.frustumCulled = false; m.visible = false; root.add(m); m.bind(sk, new T3.Matrix4()); } o.fx.add(jet); const coeur = V(...CORE).setZ(CORE[2] + 0.02).sub(rest.chest);
    // Habits : même champ d'arrivée, calculé sur leur propre forme
    const habits = [], tete = ['peau', 'yeux', 'sourcils', 'cils', 'cheveux'], od = []; /* une matière d'ombre par habit : partagée, elle changerait de programme en pleine marée */ coque.material.addEventListener('dispose', () => { coque.customDepthMaterial.dispose(); od.forEach((x) => x.dispose()); }); /* le parcours de la scène ne voit pas ces matières d'ombre */ root.traverse((m) => { if (!m.isSkinnedMesh || m === coque || m === feu || m === vols) return; const p = m.geometry.attributes.position, si = m.geometry.attributes.skinIndex, t = new Float32Array(p.count), v = [0, 0, 0], T = tete.includes(m.name); for (let i = 0; i < p.count; i++) { v[0] = p.getX(i); v[1] = p.getY(i); v[2] = p.getZ(i); t[i] = T ? Math.max(0.701, maree(rest, 'head', [v[0], Math.max(1.586, v[1]), v[2]])) : maree(rest, noms[si.getX(i)], v); } m.geometry.setAttribute('aT', new T3.BufferAttribute(t, 1)); let fin = 0; for (const x of t) fin = Math.max(fin, x); ronge(m.material, u, T ? 0.004 : 0.022); if (m.castShadow && !m.material.alphaTest) od.push(m.customDepthMaterial = ombre(u, true)); habits.push({ m, T, fin: fin + 0.05, ombre: m.castShadow }); });
    let casq = 1, e = 1, ray = 0, der = -1, change = 0; const cibles = [[u.uA, 'a'], [u.uB, 'b'], [u.uC, 'c'], [u.uL, 'lum']], col = new T3.Color(), gris = new T3.Color(), teinte = (i, k) => { const t = HO.TEINTES[i] || HO.TEINTES[0]; for (const [v, n] of cibles) { col.set(t[n]); if (n === 'a' || n === 'c') { const y = col.r * 0.3 + col.g * 0.55 + col.b * 0.15, mn = n === 'a' ? 0.05 : 0.02; if (y < mn) col.multiplyScalar(mn / Math.max(y, 0.002)); } /* un métal trop sombre ne montrerait plus ses formes */ if (n === 'b') { const y = col.r * 0.3 + col.g * 0.55 + col.b * 0.15; col.lerp(gris.setRGB(y, y * 1.01, y * 1.04), 0.6); } /* seconde plaque : titane à peine teinté */ v.value.lerp(col, k); } };
    teinte(0, 1); const api = {
      coque, u, get k() { return u.uF.value; }, tire: 0,
      update(p, dt, t, G, vole) {
        const a = p.arm, k = a ? clamp(a.k, 0, 1) : 0, F = k <= 0 ? -1 : k * 1.18, parle = !!(G && G.folk && G.folk.who) && !p.dead; u.uT.value = t % 1000; u.uF.value = F; casq = clamp(casq + (parle ? -dt : dt) / 0.55, 0, 1); u.uH.value = casq >= 1 ? 2 : 0.68 + 0.52 * casq;
        if (a) { if (der !== a.teinte) { change = der < 0 || k <= 0 ? 0 : 1; der = a.teinte; if (!change) teinte(der, 1); } if (change > 0) { change -= dt; teinte(der, change > 0 ? Math.min(1, dt * 6) : 1); } e += (clamp(a.e === undefined ? 1 : a.e, 0, 1) - e) * Math.min(1, dt * 5); ray += (clamp(a.ray || 0, 0, 1) - ray) * Math.min(1, dt * 14); } u.uE.value = e; u.uRay.value = ray; u.uCo.value = Math.max(ray, a ? 0.7 * clamp(a.charge || 0, 0, 1) : 0); u.uLum.value = 1 + (a && a.choc > 0 ? 1.4 * Math.min(1, a.choc) : 0); /* le cœur s'emplit avant le tir ; un coup reçu fait briller les filets */
        const plein = k >= 0.999, ferme = plein && casq >= 1; coque.visible = k > 0; const HT = Math.min(F, u.uH.value); geo.setDrawRange(0, k <= 0 || ferme ? Infinity : M.rang[clamp(Math.floor((HT > 0.7 ? HT : Math.min(F, 0.7)) * RANGS), 0, RANGS - 1)]); for (const h of habits) { h.m.visible = h.T ? !ferme : !plein && F < h.fin; /* rongé en entier : plus rien à dessiner */ if (h.ombre) h.m.castShadow = h.T && h.m.material.alphaTest ? F < 0.75 || casq < 0.5 : true; }
        for (const q of o.absorbe) { const s = 1 - soft(q.t, q.t + q.d, q.tete ? Math.min(F, u.uH.value) : F); q.o.visible = s > 0.02; q.o.scale.setScalar(Math.max(0.02, s)); }
        api.tire = soft(0.12, 0.42, F); const g = u.uG.value, on = k > 0.7 ? 1 : 0, j = on && (vole || (a && a.vol)) ? 1 : 0, q = Math.min(1, dt * 12); g.x += (j - g.x) * q; g.z += (j - g.z) * q; g.y += (j * 0.75 - g.y) * q; g.w = Math.max(g.w - dt * 3.5, on && a ? clamp(a.poing || 0, 0, 1) : 0); feu.visible = g.x + g.y + g.w > 0.02; vols.visible = k > 0 && (k < 1 || (casq > 0 && casq < 1));
        jet.visible = ray > 0.02 && k > 0.2 && root.visible; if (jet.visible || k > 0) B.chest.updateWorldMatrix(true, false), CW.copy(coeur).applyMatrix4(B.chest.matrixWorld);
        if (jet.visible) { const sx = S(p.face), cz = C(p.face); const c = a && a.but && (a.but.x || a.but.y || a.but.z) ? a.but : p.aim; VW.set(c.x, c.y, c.z).sub(CW); /* but : là où les règles arrêtent le rayon */ let d = VW.length(); if (d < 0.8 || (VW.x * sx + VW.z * cz) / d < 0.1) { VW.set(sx, -0.02, cz); d = 30; } VW.normalize(); d = Math.min(d, 70); jet.position.copy(CW); jet.quaternion.setFromUnitVectors(ZZ, VW); u.uD.value = d; }
      },
      // Prête la lumière mobile du monde au cœur pendant la pose et le rayon
      lueur(l) { const k = u.uF.value, w = k <= 0 ? 0 : Math.max(k < 1.17 ? S(clamp(k / 1.17, 0, 1) * PI) : 0, ray); if (w < 0.02) return; l.position.lerp(VW.set(CW.x + S(root.rotation.y) * 0.5, CW.y, CW.z + C(root.rotation.y) * 0.5), w); l.color.lerp(u.uL.value, w); l.intensity = mix(l.intensity, 2.2 + 2 * ray, w); },
    };
    return api;
  };
})(window.HO);
