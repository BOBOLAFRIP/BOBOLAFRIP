// Le continent, sans affichage : relief, biomes, routes, gouffres, lieux et végétation.
// Tout est calculé à la demande, par parcelles de 38,4 m, à partir de fonctions fixes : rien n'est stocké d'avance.
(function (HO) {
  const clamp = HO.clamp = (x, a, b) => Math.max(a, Math.min(b, x)); HO.mod = (a, n) => ((a % n) + n) % n;
  const hyp = (a, b) => Math.sqrt(a * a + b * b), WATER = 1.2, S = Math.sin, K = Math.cos;
  HO.hyp = (a, b, c) => Math.sqrt(c === undefined ? a * a + b * b : a * a + b * b + c * c); // Math.hypot est bien plus lent et réserve un tableau à chaque appel : on calcule des milliers de distances par image
  const ease = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
  const rng = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const hash = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), p = hash(i, j), q = hash(i + 1, j), r = hash(i, j + 1), s = hash(i + 1, j + 1), m = p + (q - p) * a; return m + (r + (s - r) * a - m) * b; };
  const fbm = (x, y) => vn(x, y) * 0.5 + vn(x * 2.1 + 7, y * 2.1) * 0.27 + vn(x * 4.3, y * 4.3 + 3) * 0.15 + vn(x * 9, y * 9) * 0.08;
  Object.assign(HO, { maths: { ease, mix, rng, hash, vn, fbm } });

  // Mobilier et sous-bois cassables : [résistance, matière des débris, bois]
  HO.MEUBLES = { tonneau: [1, 'wood', 1], caisse: [1, 'wood', 1], charrette: [2, 'wood', 1], foin: [1, 'wood', 1], cloture: [0.7, 'wood', 1], etal: [1.5, 'wood', 1], puits: [4, 'stone'], jarre: [0.5, 'stone'], panneau: [0.7, 'wood', 1], banc: [0.8, 'wood', 1], linge: [0.5, 'wood', 1], potager: [0.8, 'earth'], brasero: [1.2, 'metal'], enclume: [3, 'metal'], fontaine: [5, 'stone'], etendard: [1, 'wood', 1], totem: [2, 'wood', 1], buches: [1.5, 'wood', 1], filet: [0.6, 'wood', 1], creuset: [5, 'metal'], barque: [1.5, 'wood', 1], buisson: [0.4, 'leaf', 1], tronc: [2, 'wood', 1], souche: [2, 'wood', 1] };

  // ---- Géographie. Le vieux centre (forêt) est entouré de deux couronnes de régions
  HO.BIOMES = ['Forêt d’automne', 'Dunes d’Ashkar', 'Hautes neiges', 'Terres de cendre', 'Marais luisants', 'Plateaux de prisme'];
  const FOR = 0, SAB = 1, NEI = 2, CEN = 3, MAR = 4, PRI = 5, polar = (deg, r) => [Math.round(K(deg * Math.PI / 180) * r), Math.round(S(deg * Math.PI / 180) * r)];
  const A = [[0, SAB], [60, MAR], [120, FOR], [180, PRI], [240, NEI], [300, CEN]].map(([a, b]) => [...polar(a, 620), b]), B = [[10, SAB], [43, FOR], [76, MAR], [109, CEN], [142, FOR], [175, SAB], [208, PRI], [241, NEI], [274, NEI], [307, CEN], [340, PRI]].map(([a, b]) => [...polar(a, 1540), b]), SEEDS = [[0, 0, FOR]].concat(A, B);
  // Montagnes et volcans posés à la main : x, z, rayon, hauteur, volcan
  const PEAKS = [[B[8][0] + 190, B[8][1] - 60, 230, 150], [B[7][0] - 170, B[7][1] + 130, 190, 105], [A[4][0] - 190, A[4][1] - 90, 180, 95], [B[3][0] + 10, B[3][1] + 190, 210, 120, 1], [A[5][0] + 180, A[5][1] - 60, 130, 62, 1], [B[9][0] + 170, B[9][1] + 140, 150, 70, 1]];

  const w6 = new Float32Array(6);
  function biome(x, z) { // poids des six régions en ce point (tableau réutilisé)
    const a = x + 190 * (vn(x * 0.0055 + 3, z * 0.0055) - 0.5) + 44 * (vn(x * 0.024, z * 0.024 + 9) - 0.5), b = z + 190 * (vn(x * 0.0055 + 40, z * 0.0055 + 7) - 0.5) + 44 * (vn(x * 0.024 + 60, z * 0.024) - 0.5); let m = 1e9; w6.fill(0);
    for (let i = 0; i < SEEDS.length; i++) { const q = SEEDS[i]; dS[i] = hyp(a - q[0], b - q[1]) - (i ? 0 : 60); if (dS[i] < m) m = dS[i]; }
    let t = 0; for (let i = 0; i < SEEDS.length; i++) { const w = 1 - (dS[i] - m) / 110; if (w > 0) { w6[SEEDS[i][2]] += w * w; t += w * w; } } for (let i = 0; i < 6; i++) w6[i] /= t; return w6;
  }
  const dS = new Float32Array(SEEDS.length), ridge = (x, z) => 1 - Math.abs(2 * fbm(x, z) - 1);
  function wild(x, z) { // relief naturel, avant routes et lieux
    const w = biome(x, z), a = w[0], b = w[1], c = w[2], d = w[3], e = w[4], f = w[5], F = fbm(x * 0.0085 + 5, z * 0.0085 + 9), fine = 0.8 * fbm(x * 0.12, z * 0.12); let h = 0;
    if (a > 0.004) h += a * (4.4 + 23 * (F - 0.43) + 70 * Math.max(0, fbm(x * 0.0062 + 90, z * 0.0062) - 0.6));
    if (b > 0.004) h += b * (3.4 + 9 * (F - 0.42) + 9 * Math.pow(1 - Math.abs(2 * vn(x * 0.02 + 2 * vn(x * 0.011, z * 0.011), z * 0.0075) - 1), 2.2));
    if (c > 0.004) h += c * (9 + 78 * Math.pow(ridge(x * 0.0042 + 11, z * 0.0042), 3) + 6 * F);
    if (d > 0.004) h += d * (6 + 24 * Math.pow(ridge(x * 0.009, z * 0.009 + 31), 3) + 5 * (F - 0.4));
    if (e > 0.004) h += e * (0.75 + 7.5 * (fbm(x * 0.021 + 13, z * 0.021) - 0.47));
    if (f > 0.004) { const q = F * 6.2, i = Math.floor(q); h += f * (2.5 + 4.6 * (i + ease(0.72, 1, q - i)) - 6); }
    for (let i_0 = 0, l_1 = PEAKS; i_0 < l_1.length; i_0++) { const p = l_1[i_0]; const D = hyp(x - p[0], z - p[1]) / p[2]; if (D >= 1) continue; const n = 0.8 + 0.4 * fbm(x * 0.022, z * 0.022); if (p[4]) { const C = 0.17; h += D > C ? p[3] * Math.pow(1 - (D - C) / (1 - C), 1.7) * mix(1, n, ease(C, 0.5, D)) : p[3] * mix(0.66, 1, ease(0.55, 1, D / C)); } else h += p[3] * Math.pow(1 - D, 1.45) * n * (0.75 + 0.5 * ridge(x * 0.013, z * 0.013)); }
    return h + fine;
  }
  const lava = HO.lavaAt = (x, z) => { for (let i_2 = 0, l_3 = PEAKS; i_2 < l_3.length; i_2++) { const p = l_3[i_2]; if (p[4] && hyp(x - p[0], z - p[1]) < p[2] * 0.125 + 2 * vn(x * 0.3, z * 0.3)) return true; } return false; };

  // ---- Bords : le continent flotte, et quelques gouffres le percent. rim > 0 sur la terre ferme
  const coast = (a) => 2190 + 62 * S(a * 3 + 1) + 34 * S(a * 7) + 16 * S(a * 13 + 2) + 7 * S(a * 31), oldEdge = (x, z) => { const a = Math.atan2(z, x); return 106 + 7 * S(a * 3 + 1) + 4 * S(a * 7) + 2 * S(a * 13 + 2); }, PITS = [];
  function rim(x, z) {
    const r = hyp(x, z); let k = r < 1900 ? 200 : coast(Math.atan2(z, x)) - r; if (r < 240) { const d = 66 - hyp(x - 118, z - 98); if (d > -200) k = Math.min(k, -Math.min(r - oldEdge(x, z), d)); } // le gouffre des îlots garde l'ancien rivage
    else for (let i_4 = 0, l_5 = PITS; i_4 < l_5.length; i_4++) { const p = l_5[i_4]; const dx = x - p[0], dz = z - p[1], d = hyp(dx, dz); if (d < p[2] + 200) { const a = Math.atan2(dz, dx); k = Math.min(k, d - p[2] * (1 + 0.13 * S(a * 3 + p[3]) + 0.07 * S(a * 7 + p[3] * 2))); } } return k;
  }

  // ---- Lieux du continent : chacun abrite un sanctuaire, qui offre une arme ou un pouvoir
  const SITES = [
    [A[0], 'city', 'Cité d’Ashkar', 44], [A[1], 'marsh', 'Hutte des Lucioles', 26], [A[2], 'village', 'Village de Brumeval', 36], [A[3], 'citadel', 'Citadelle de Prisme', 34], [A[4], 'fort', 'Fort Givremont', 38], [A[5], 'forge', 'Forge de Cendrelune', 28],
    [B[0], 'bones', 'Ossuaire du Léviathan', 34], [B[1], 'tree', 'L’Arbre-Monde', 34], [B[2], 'sunken', 'Temple englouti', 30], [B[3], 'watch', 'Vigie du mont Brasier', 18], [B[4], 'blades', 'Cimetière des lames', 36], [B[5], 'obelisks', 'Les Trois Obélisques', 28], [B[6], 'garden', 'Jardin de verre', 30], [B[7], 'cloister', 'Monastère du Silence', 32], [B[8], 'watch', 'Refuge de la Dent', 18], [B[9], 'arena', 'Arène des Titans', 34], [B[10], 'dome', 'Observatoire', 28]];
  // La ville : cinq pâtés de maisons sur cinq, en damier aligné sur les axes. rues = décalage de l'axe des six rues, dans les deux sens
  const CITE = HO.CITE = { id: 27, name: 'Port-Altaïr', x: 340, z: 180, y: 0, pas: 40, rues: [-100, -60, -20, 20, 60, 100], chaussee: 3.6, trottoir: 5.6, demi: 106, R: 152 };
  const MIDS = ['de l’Aube', 'du Vent', 'de la Pluie', 'des Braises', 'des Racines', 'du Mirage', 'des Échos', 'du Givre', 'du Corbeau', 'du Crépuscule'];
  const ROADS = [], sites = [];
  (function lay() {
    const r1 = rng(90210), add = (p, type, name, R) => { const s = { id: sites.length, name, type, x: p[0], z: p[1], y: 0, R, biome: 0 }; let h = 0; for (let i = 0; i < 9; i++) h += wild(s.x + (i ? K(i) * R * 0.6 : 0), s.z + (i ? S(i) * R * 0.6 : 0)) / 9; s.y = type === 'sunken' ? 0.45 : Math.max(h, WATER + 1.5); const w = biome(s.x, s.z); s.biome = w.indexOf(Math.max(...w)); sites.push(s); return s; };
    const road = (a, b, ya) => { const L = hyp(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(L / 44)), p = [], nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, ph = r1() * 9; for (let i = 0; i <= n; i++) { const t = i / n, w = S(t * Math.PI) * (26 * S(t * 7 + ph) + 14 * S(t * 17 + ph * 2)), x = mix(a[0], b[0], t) + nx * w, z = mix(a[1], b[1], t) + nz * w; p.push([x, z, Math.max(wild(x, z), WATER + 1.5)]); } if (ya !== undefined) p[0][2] = ya; for (let k = 0; k < 4; k++) for (let i = 1; i < n; i++) p[i][2] = Math.max(WATER + 1.4, (p[i - 1][2] + p[i][2] * 1.5 + p[i + 1][2]) / 3.5); ROADS.push(p); return p; };
    for (const [p, t, n, R] of SITES) add(p, t, n, R); const C = sites.slice(0, 6), D = sites.slice(6, 17);
    [[[76, 3], 8], [[13, 71], 4.5], [[-13, 71], 4.5], [[-76, 6], 7], [[-22, -76], 14], [[22, -76], 14]].forEach(([p, y], i) => road(p, [C[i].x, C[i].z], y)); C.forEach((c, i) => { const n = C[(i + 1) % 6]; road([c.x, c.z], [n.x, n.z]); });
    D.forEach((d, i) => { const c = C.slice().sort((a, b) => hyp(a.x - d.x, a.z - d.z) - hyp(b.x - d.x, b.z - d.z))[0], p = road([c.x, c.z], [d.x, d.z]); if (i < 10) { const m = p[p.length >> 1], q = p[(p.length >> 1) + 1], l = hyp(q[0] - m[0], q[1] - m[1]); add([m[0] - (q[1] - m[1]) / l * 17, m[1] + (q[0] - m[0]) / l * 17], 'altar', `Sanctuaire ${MIDS[i]}`, 11); } });
    for (const r of ROADS) for (const q of [r[0], r[r.length - 1]]) for (const s of sites) if (hyp(q[0] - s.x, q[1] - s.z) < 1) q[2] = s.y;
    for (let n = 0; PITS.length < 9 && n < 900; n++) { const [x, z] = polar(r1() * 360, 380 + r1() * 1560), R = 48 + r1() * 62; let ok = PITS.every((p) => hyp(p[0] - x, p[1] - z) > p[2] + R + 160) && sites.every((s) => hyp(s.x - x, s.z - z) > s.R + R + 45) && PEAKS.every((s) => hyp(s[0] - x, s[1] - z) > s[2] + R); for (const r of ROADS) for (let i_6 = 0, l_7 = r; i_6 < l_7.length; i_6++) { const q = l_7[i_6]; if (hyp(q[0] - x, q[1] - z) < R * 1.25 + 40) ok = false; } if (ok) PITS.push([x, z, R, r1() * 6]); }
    // La ville vient en dernier : le hasard des autres lieux ne bouge pas
    { const c = add([CITE.x, CITE.z], 'ville', CITE.name, CITE.R); CITE.y = c.y; for (const [p, s] of [[[CITE.x + 20, CITE.z + CITE.demi + 30], sites[1]], [[CITE.x + CITE.demi + 30, CITE.z - 20], sites[0]]]) { const r = road(p, [s.x, s.z], c.y); r[r.length - 1][2] = s.y; } }
  })();

  // ---- Grille de parcelles
  const C = 32, CELL = 1.2, CW = C * CELL, NC = 128, HALF = NC * CW / 2; HO.LAND = { C, CELL, CW, NC, HALF, PEAKS, PITS, ROADS, SEEDS };
  HO.makeLand = function (home) { // home : { shape, road, edge } du vieux centre
    const grid = new Array(NC * NC).fill(null), segs = new Map(), key = (i, j) => j * NC + i, cc = (v) => clamp(Math.floor((v + HALF) / CW), 0, NC - 1), solids = [], TREES = ['tree', 'pine', 'dead'];
    const spread = (x0, z0, x1, z1, f) => { for (let j = cc(z0); j <= cc(z1); j++) for (let i = cc(x0); i <= cc(x1); i++) f(i, j); };
    for (const r of ROADS) for (let i = 0; i < r.length - 1; i++) { const a = r[i], b = r[i + 1], P = 13; spread(Math.min(a[0], b[0]) - P, Math.min(a[1], b[1]) - P, Math.max(a[0], b[0]) + P, Math.max(a[1], b[1]) + P, (u, v) => { const k = key(u, v); if (!segs.has(k)) segs.set(k, { s: [], p: [] }); segs.get(k).s.push(a, b); }); }
    for (const s of sites) { const P = s.R + 18; spread(s.x - P, s.z - P, s.x + P, s.z + P, (u, v) => { const k = key(u, v); if (!segs.has(k)) segs.set(k, { s: [], p: [] }); segs.get(k).p.push(s); }); }
    let rh = 0; const roadD = (q, x, z) => { let best = 1e9; const s = q.s; for (let i = 0; i < s.length; i += 2) { const a = s[i], b = s[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1), d = hyp(x - a[0] - dx * t, z - a[1] - dz * t); if (d < best) { best = d; rh = mix(a[2], b[2], t); } } return best; };
    function height0(x, z) { // hauteur d'origine en tout point
      const r = hyp(x, z), w = ease(86, 138, r); let h = w < 1 ? home.shape(x, z) : 0; if (w > 0) h = mix(h, wild(x, z), w);
      if (r > 72) { const q = segs.get(key(cc(x), cc(z))); if (q) { const d = roadD(q, x, z); if (d < 11) h = mix(rh + 0.18 * vn(x * 0.3, z * 0.3), h, ease(3, 11, d)); for (let i_8 = 0, l_9 = q.p; i_8 < l_9.length; i_8++) { const s = l_9[i_8]; h = mix(s.y, h, ease(s.R, s.R + 15, hyp(x - s.x, z - s.z))); } } }
      const e = rim(x, z); if (e < 45) { h = mix(Math.max(h, WATER + 2.4), h, ease(14, 45, e)); h -= 3 * ease(9, -1, e); if (e < 0) h = mix(h, -96, Math.pow(clamp(-e / 15, 0, 1), 0.8)) + 7 * (vn(x * 0.25, z * 0.25) - 0.5) * clamp(-e / 4, 0, 1); } return h;
    }
    function road0(x, z) { const rue = HO.routeVille && HO.routeVille(x, z); if (rue !== undefined) return rue; if (HO.CITE && !HO.routeVille && Math.max(Math.abs(x - HO.CITE.x), Math.abs(z - HO.CITE.z)) < HO.CITE.demi) return 0.9; const r = hyp(x, z); let v = r < 104 ? home.road(x, z) : 0; if (r > 72) { const q = segs.get(key(cc(x), cc(z))), j = 1.6 * (vn(x * 0.4, z * 0.4) - 0.5); if (q) { v = Math.max(v, 1 - ease(1.6, 3.8, roadD(q, x, z) + j)); for (let i_a = 0, l_b = q.p; i_a < l_b.length; i_a++) { const s = l_b[i_a]; const d = hyp(x - s.x, z - s.z); v = Math.max(v, 0.85 * (1 - ease(s.R * 0.55, s.R * 0.8, d + j * 4)) * (1 - 0.95 * ease(0.42, 0.56, vn(x * 0.13 + 7, z * 0.13) * 0.75 + j * 0.08 + 0.13) * ease(6, 10, d))); } } if (lava(x, z)) v = 3; } return v; }

    // Parcelle : hauteurs (H, H0 partagée tant que rien n'est creusé), chemin, trous, obstacles possédés et obstacles à portée
    const cell = (i, j) => { const k = key(i, j); return grid[k] || (grid[k] = { i, j, x: i * CW - HALF, z: j * CW - HALF, H: null, H0: null, road: null, hole: null, wet: 0, far: rimSafe(i, j), own: [], touch: [], gen: false, ready: false }); };
    const rimSafe = (i, j) => rim((i + 0.5) * CW - HALF, (j + 0.5) * CW - HALF) > 95;
    // Une parcelle se calcule en quelques millisecondes : rangée par rangée si on s'y prend d'avance (devance), d'un coup si quelqu'un la demande tout de suite
    function rangs(c, n) { const e = c.pre || (c.pre = { H: new Float32Array(C * C), R: new Float32Array(C * C), j: 0, wet: 0 }), H = e.H, R = e.R; for (; n > 0 && e.j < C; n--, e.j++) for (let i = 0; i < C; i++) { const q = e.j * C + i, x = c.x + i * CELL, z = c.z + e.j * CELL; H[q] = height0(x, z); R[q] = road0(x, z); if (H[q] < WATER) e.wet++; } if (e.j < C) return false; c.wet = e.wet; c.H = c.H0 = H; c.road = c.road0 = R; c.pre = null; return true; }
    const fill = (c) => { rangs(c, C); return c; };
    // Prépare le sol autour de (x, z), quatre rangées par image, du plus proche au plus lointain : animaux, foule et relief n'ont plus à l'attendre
    const ANNEAU = []; for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) if (hyp(i, j) < 5.6) ANNEAU.push([i, j]); ANNEAU.sort((a, b) => hyp(a[0], a[1]) - hyp(b[0], b[1])); let da = -1, dn = 0;
    function devance(x, z, n) { const a = cc(x), b = cc(z), k = key(a, b); if (k !== da) { da = k; dn = 0; } for (; dn < ANNEAU.length; dn++) { const i = a + ANNEAU[dn][0], j = b + ANNEAU[dn][1]; if (i < 0 || j < 0 || i >= NC || j >= NC) continue; const c = cell(i, j); if (!c.H) { rangs(c, n || 4); return true; } } return false; }
    const ci = (v) => (v < 0 ? 0 : v >= NC * C ? NC * C - 1 : v), full = (i, j) => { const c = cell(i >> 5, j >> 5); return c.H ? c : fill(c); };
    const vert = (F, i, j) => { i = ci(i); j = ci(j); return full(i, j)[F][(j & 31) * C + (i & 31)]; };
    function at(F, x, z) { // interpolation sur les deux triangles de la maille
      const u = (x + HALF) / CELL, v = (z + HALF) / CELL, i = ci(Math.floor(u)), j = ci(Math.floor(v)), a = u - i, b = v - j, p = i & 31, q = j & 31; let A, B, D, E;
      if (p < 31 && q < 31) { const c = full(i, j)[F], k = q * C + p; A = c[k]; B = c[k + 1]; D = c[k + C]; E = c[k + C + 1]; } else { A = vert(F, i, j); B = vert(F, i + 1, j); D = vert(F, i, j + 1); E = vert(F, i + 1, j + 1); }
      return a + b <= 1 ? A + (B - A) * a + (D - A) * b : E + (D - E) * (1 - a) + (B - E) * (1 - b);
    }
    const hAt = (x, z) => at('H', x, z), roadAt = (x, z) => at('road', x, z), inside = (x, z) => { const c = grid[key(cc(x), cc(z))]; return (c && c.far) || rim(x, z) > 0.5; };
    const nearV = (x, z) => [ci(Math.round((x + HALF) / CELL)), ci(Math.round((z + HALF) / CELL))], holeAt = (x, z) => { const c = grid[key(cc(x), cc(z))]; if (c && !c.hole && !c.edgeHole) return false; const [i, j] = nearV(x, z), d = full(i, j); return !!d.hole && d.hole[(j & 31) * C + (i & 31)] === 1; };
    const height = (x, z) => (inside(x, z) && !holeAt(x, z) ? hAt(x, z) : -500), slope = (x, z) => hyp(hAt(x + 0.6, z) - hAt(x - 0.6, z), hAt(x, z + 0.6) - hAt(x, z - 0.6)) / 1.2;
    const PROF = [[0, -0.4], [1.5, -5], [10, -14], [28, -27], [50, -40], [75, -54], [95, -70], [1e9, -72]], bottom = (x, z) => { const e = Math.max(0, rim(x, z)); let i = 1; while (PROF[i][0] < e) i++; const a = PROF[i - 1], b = PROF[i]; return a[1] + (b[1] - a[1]) * (e - a[0]) / (b[0] - a[0]); };
    const wet = (x, z) => { const r = hyp(x, z); if (r < 100 && hyp(x - 3, z - 14) >= 42) return false; const q_c = nearV(x, z), i = q_c[0], j = q_c[1], c = full(i, j); return c.wet > 0 && c.H0[(j & 31) * C + (i & 31)] < WATER + 0.3; };
    // Modifie un sommet : la parcelle garde alors une copie de l'original
    function edit(i, j) { const c = full(i, j); if (c.H === c.H0) { I.edited.add(c); c.H = c.H0.slice(); c.road = c.road0.slice(); } return c; }

    // ---- Obstacles : rangés par parcelle, retrouvés par voisinage
    let stamp = 0; const span = (s) => s.r || hyp(s.hx, s.hz);
    function put(s) { s.id = solids.length; solids.push(s); if (s.y0 === undefined) { s.y0 = s.y - s.r; s.y1 = s.y + s.r; s.ball = true; } const c = cell(cc(s.x), cc(s.z)), P = span(s) + 2.2 + (s.mv ? 2 : 0); c.own.push(s); s.c = c; spread(s.x - P, s.z - P, s.x + P, s.z + P, (i, j) => { const d = cell(i, j); d.touch.push(s); d.fin = null; }); if (home.added) home.added(s); return s; }
    function parcelle(x, z) { const c = cell(cc(x), cc(z)); if (!c.ready) { c.ready = true; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (c.i + i >= 0 && c.j + j >= 0 && c.i + i < NC && c.j + j < NC) grow(cell(c.i + i, c.j + j)); } return c; }
    // Ce qui peut se trouver à moins de 2,2 m d'un point : chaque parcelle est redécoupée en 36 cases de 6,4 m, triées à la première visite. En ville une parcelle compte plus de cent obstacles, interrogés cent fois par image
    const FI = 6, FW = CW / FI;
    function touch(x, z) {
      const c = parcelle(x, z), f = c.fin || (c.fin = new Array(FI * FI).fill(null)), i = clamp(Math.floor((x - c.x) / FW), 0, FI - 1), j = clamp(Math.floor((z - c.z) / FW), 0, FI - 1), k = j * FI + i; return f[k] || (c.touch.length < 9 ? c.touch : (f[k] = trie(c, i, j)));
    }
    function trie(c, i, j) { // à part : écrite dans touch, la fonction du tri réservait de la mémoire à chacun de ses mille appels par image, même sans rien trier
      const u = c.x + (i + 0.5) * FW, v = c.z + (j + 0.5) * FW; return c.touch.filter((s) => { let a = s.r || 0, b = a, m = 2.2 + FW / 2 + (s.mv ? 2 : 0); if (!s.r) { const e = Math.abs(K(s.yaw || 0)), g = Math.abs(S(s.yaw || 0)); a = s.hx * e + s.hz * g; b = s.hx * g + s.hz * e; m += 1; } return Math.abs((s.bx === undefined ? s.x : s.bx) - u) <= a + m && Math.abs((s.bz === undefined ? s.z : s.bz) - v) <= b + m; });
    }
    function near(x, z, r) { const a = cc(x - r), b = cc(x + r), c = cc(z - r), d = cc(z + r); if (a === b && c === d) return parcelle(x, z).touch.slice(); const o = [], n = ++stamp; for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const q = parcelle((i + 0.5) * CW - HALF, (j + 0.5) * CW - HALF).touch; for (let k = 0; k < q.length; k++) { const s = q[k]; if (s.st !== n) { s.st = n; o.push(s); } } } return o; }
    function along(x, z, dx, dz, L, sac) { const o = sac || []; o.length = 0; /* sac : la liste de l'appelant, réutilisée */ const n = ++stamp; let last = -1; for (let t = 0; t <= L; t += 12) { const u = x + dx * t, v = z + dz * t, k = key(cc(u), cc(v)); if (k === last) continue; last = k; for (const s of parcelle(u, v).touch) if (s.st !== n) { s.st = n; o.push(s); } } return o; }

    // ---- Constructions
    // Chaque pièce porte son rôle (role), le style de la région (sty) et un tirage (v) : js/decor.js en déduit poutres, fenêtres, tuiles…
    // La pièce et son décor disparaissent donc ensemble.
    const TINT = [[0.55, 0.5, 0.42], [0.86, 0.62, 0.38], [0.62, 0.66, 0.74], [0.26, 0.22, 0.22], [0.42, 0.48, 0.38], [0.56, 0.48, 0.7]], NONE = [0, 0, 0], WOOD = [0.3, 0.18, 0.1], rnd = rng(777), PI = Math.PI;
    const cyl = (kind, x, z, r, y0, y1, col, o) => put(Object.assign({ t: 'cyl', kind, x, z, r, y0, y1, col: col || TINT[0], emi: NONE }, o)), box = (kind, x, y, z, hx, hy, hz, yaw, col, o) => put(Object.assign({ t: 'box', kind, x, z, hx, hz, yaw: yaw || 0, y0: y - hy, y1: y + hy, col: col || TINT[0], emi: NONE }, o)), on = (a, b) => { (a.up = a.up || []).push(b); return b; };
    const loc = (x, z, a, u, v) => [x + u * K(a) + v * S(a), z - u * S(a) + v * K(a)];
    let sty = 0, taken = []; // style et emplacements déjà pris du lieu en construction
    const offRoad = (x, z, r) => { const q = segs.get(key(cc(x), cc(z))); return !q || !q.s.length || roadD(q, x, z) > r; };
    const clear = (x, z, r, road) => offRoad(x, z, r + (road === undefined ? 2 : road)) && taken.every((t) => hyp(t[0] - x, t[1] - z) > t[2] + r);
    const take = (x, z, r) => { taken.push([x, z, r]); return [x, z]; };
    // Place libre sur un cercle, au plus près de l'angle voulu ; f reçoit le lacet qui regarde le centre
    function seat(s, a, R, r, f, road) { for (let i = 0; i < 24; i++) { const b = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.09, x = s.x + K(b) * R, z = s.z + S(b) * R; if (!clear(x, z, r, road)) continue; take(x, z, r); return f(x, z, -b - PI / 2); } return null; }
    function wall(x0, z0, x1, z1, y, rows, col, th, o) {
      const L = hyp(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 3.4)), w = L / n / 2, a = -Math.atan2(z1 - z0, x1 - x0);
      for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = mix(x0, x1, t), z = mix(z0, z1, t); let low = null; if (!offRoad(x, z, 2.2)) continue; // la route garde sa brèche
        for (let r = 0; r < rows; r++) { const b = box('block', x, y + 1 + r * 2.4 - (r ? 0 : 0.2), z, w - 0.01, r ? 1.18 : 1.4, th || 0.62, a, col, Object.assign({ role: 'rempart', sty, rang: r, haut: r === rows - 1, no: i, v: rnd() }, o)); if (low) on(low, b); low = b; }
        for (const k of [-0.5, 0.5]) { const q_d = loc(x, z, a, k * w, 0), X = q_d[0], Z = q_d[1]; on(low, box('block', X, low.y1 + 0.38, Z, w * 0.27, 0.4, (th || 0.62) * 0.9, a, col, { role: 'merlon', sty })); } } }
    function tower(x, z, y, r, n, col, top, o) {
      let low = null; take(x, z, r + 0.6); for (let i = 0; i < n; i++) { const d = cyl('drum', x, z, r * (1 - i * 0.035), y - (i ? 0 : 0.8) + i * 2.9, y + (i + 1) * 2.9, col, Object.assign({ role: 'tour', sty, rang: i, haut: i === n - 1, v: rnd() }, o)); if (low) on(low, d); low = d; }
      const Y = low.y1, R = low.r; if (top) on(low, cyl('cone', x, z, R * (top === 'dome' ? 1.08 : 1.3), Y, Y + (top === 'dome' ? R * 1.25 : top === 'cristal' ? r * 2.6 : r * 2.3), col, { role: top === 'cone' ? 'fleche' : top, sty, v: rnd() }));
      else { const m = Math.max(6, Math.round(R * 2.6)); for (let i = 0; i < m; i++) { const a = i / m * 2 * PI; on(low, box('block', x + K(a) * R * 1.0, Y + 0.55, z + S(a) * R * 1.0, R * 1.75 / m, 0.6, 0.26, -a + PI / 2, col, { role: 'merlon', sty })); } } return low; }
    // Maison creuse où l'on peut entrer : murs, façade percée d'une porte, linteau, toit posé sur les murs
    const PENTE = [0.95, 0, 1.45, 0.62, 1.05, 1.2];
    function house(x, z, y, a, o) {
      const { w, d, h } = o, c = TINT[sty], v = rnd(), T = 0.22, g = 0.72, e = { sty, v, h, toit: o.toit }, stilt = o.pilotis || 0, base = y + stilt; let floor = null; take(x, z, Math.max(w, d) + 0.6);
      if (stilt) { floor = box('block', x, y + stilt / 2 - 0.4, z, w + 0.9, stilt / 2 + 0.4, d + 0.9, a, WOOD, { role: 'ponton', sty, v }); for (let i = 1; i < Math.round(stilt / 0.4); i++) { const [X, Z] = loc(x, z, a, 0, d + 0.9 + 0.42 * (Math.round(stilt / 0.4) - i) - 0.2); box('block', X, y - 0.2 + i * 0.2, Z, 0.8, 0.2 + i * 0.2, 0.22, a, WOOD, { role: 'marche', sty }); } }
      const B = (u, q, hx, hz, y0, y1, f, more) => { const q_e = loc(x, z, a, u, q), X = q_e[0], Z = q_e[1], b = box('block', X, base + (y0 + y1) / 2, Z, hx, (y1 - y0) / 2, hz, a, c, Object.assign({ role: 'mur', f }, e, more)); if (floor) on(floor, b); return b; };
      const dh = Math.min(2.3, h - 0.4), f = (w - g) / 2, back = B(0, -d, w, T, -0.3, h, 2), l = B(-w + T, 0, T, d - T, -0.3, h, 3), r = B(w - T, 0, T, d - T, -0.3, h, 1), a1 = B(-g - f, d, f, T, -0.3, h, 0, { porte: 1 }); B(g + f, d, f, T, -0.3, h, 0, { porte: 2 }); on(a1, B(0, d, g, T, dh, h, 0, { linteau: 1 }));
      const k = PENTE[sty] * w / 2, flat = o.toit === 'plat', t = flat ? box('block', x, base + h + 0.15, z, w + 0.12, 0.15, d + 0.12, a, c, { role: 'terrasse', sty, v }) : box('prism', x, base + h + k, z, w + 0.3, k, d + 0.45, a, [[0.36, 0.13, 0.07], [0.5, 0.3, 0.2], [0.6, 0.65, 0.75], [0.12, 0.11, 0.12], [0.3, 0.24, 0.1], [0.3, 0.22, 0.45]][sty], { role: 'toit', sty, v, w, d }); on(l, t); on(r, t); on(back, t);
      if (o.coupole) on(t, cyl('cone', x, z, Math.min(w, d) * 0.74, t.y1 - 0.05, t.y1 + Math.min(w, d) * 0.86, c, { role: 'dome', sty, v })); return t; }
    const ringOf = (n, R, f, a0) => { for (let i = 0; i < n; i++) { const a = (a0 || 0) + i / n * 6.2832; f(a, i, K(a) * R, S(a) * R); } };
    // Mobilier : un seul volume cassable par objet
    const FURN = { tonneau: [0.36, 0.95], caisse: [0.45, 0.8], charrette: [0.75, 1.05, 1.25], foin: [0.75, 1.2, 0.75], etal: [1.35, 1, 0.55], puits: [1.05, 1], jarre: [0.34, 0.85], panneau: [0.1, 2.3], banc: [0.85, 0.5, 0.24], linge: [1.9, 2, 0.08], potager: [1.7, 0.3, 1.15], brasero: [0.36, 1.05], enclume: [0.42, 0.85], fontaine: [2.1, 0.75], etendard: [0.12, 5.2], totem: [0.3, 3.2], buches: [0.95, 1, 0.42], filet: [1.5, 1.9, 0.08], creuset: [1.15, 1.25], barque: [0.6, 0.6, 1.7] };
    const furn = (kind, x, z, y, a, k) => { const q = FURN[kind], o = { sty, v: rnd() }; k = k || 1; return q.length < 3 ? cyl(kind, x, z, q[0] * k, y - 0.15, y + q[1] * k, WOOD, Object.assign(o, { turn: a || 0, k })) : box(kind, x, y + q[1] * k / 2 - 0.08, z, q[0] * k, q[1] * k / 2 + 0.08, q[2] * k, a || 0, WOOD, Object.assign(o, { k })); };
    const stand = (s, kind, a, R, r, k, road) => seat(s, a, R, r, (x, z, w) => furn(kind, x, z, s.y, w, k), road);
    const heap = (s, a, R, n) => seat(s, a, R, 1.3, (x, z) => { for (let i = 0; i < n; i++) furn(rnd() < 0.5 ? 'tonneau' : 'caisse', x + K(i * 2.3) * 0.72 * (i ? 1 : 0), z + S(i * 2.3) * 0.72 * (i ? 1 : 0), s.y, rnd() * 3, 0.75 + rnd() * 0.35); });
    function fence(x0, z0, x1, z1, y) { const L = hyp(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 2.2)), a = -Math.atan2(z1 - z0, x1 - x0); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = mix(x0, x1, t), z = mix(z0, z1, t); if (offRoad(x, z, 2.6)) box('cloture', x, y + 0.45, z, L / n / 2, 0.55, 0.07, a, WOOD, { sty, v: rnd() }); } }
    // Potager clos, à côté d'une maison
    const garden = (s, a, R) => seat(s, a, R, 2.7, (x, z, w) => { furn('potager', x, z, s.y, w); const p = [[-2.3, -1.75], [2.3, -1.75], [2.3, 1.75], [-2.3, 1.75]].map(([u, v]) => loc(x, z, w, u, v)); for (const i of [0, 1, 3]) fence(p[i][0], p[i][1], p[(i + 1) % 4][0], p[(i + 1) % 4][1], s.y); });
    // Porte monumentale : deux piles et un linteau
    function gate(x, z, y, a, w, h, col) { const p = [-1, 1].map((k) => { const [X, Z] = loc(x, z, a, k * (w + 0.8), 0); return box('block', X, y + h / 2 - 0.3, Z, 0.8, h / 2 + 0.3, 0.95, a, col, { role: 'pile', sty, v: rnd() }); }), t = box('block', x, y + h + 0.6, z, w + 1.9, 0.6, 1.1, a, col, { role: 'arche', sty, v: rnd() }); for (const q of p) on(q, t); return t; }
    const palm = (x, z, y, k, R) => { const t = cyl('tree', x, z, 0.24 * k, y - 0.4, y + 5.6 * k, [0.28, 0.19, 0.11], { k, turn: (R || rnd)() * 6.28, warm: (R || rnd)(), sp: 4, feu: [0.12, 0.3, 0.05] }); put({ t: 'sph', kind: 'leaves', x, z, y: y + 6 * k, r: 1.7 * k, col: [0.12, 0.26, 0.05], emi: NONE, of: t }); };
    const BUILD = {
      ville(s, c) { // les immeubles sont dans js/cite.js, la voirie dans js/rues.js
        const ctx = { put, cyl, box, on, seat, clear, take, furn, FURN, stand, lampAt: (x, z, y) => lampAt(x, z, y), rnd, s, c, solides: () => solids, solids }; if (HO.batirVille) HO.batirVille(ctx);
        if (HO.villeRues) HO.villeRues(ctx, s);
      },
      city(s, c) {
        tower(s.x - 11, s.z - 7, s.y, 2.6, 7, c, 'dome'); stand(s, 'fontaine', 0.55, 9.5, 2.3, 1, 1.4);
        ringOf(5, 17.5, (a, i) => seat(s, a, 17.5, 3.6, (x, z, w) => house(x, z, s.y, w, { w: 2.9, d: 2.5, h: i % 2 ? 3.1 : 5, toit: 'plat', coupole: i % 2 })), 0.75);
        ringOf(11, 31.5, (a, i) => seat(s, a, 31.5, 4.6, (x, z, w) => house(x, z, s.y, w, { w: 3.3 + rnd() * 1.1, d: 2.8 + rnd() * 1.1, h: [3.2, 5.4, 4.3][i % 3], toit: 'plat', coupole: i % 3 === 0 })), 0.28);
        ringOf(7, 11.5, (a) => stand(s, 'etal', a, 11.5, 1.6), 0.2); ringOf(8, 23.5, (a) => seat(s, a, 23.5, 1, (x, z) => palm(x, z, s.y, 0.9 + rnd() * 0.45)), 0.5);
        ringOf(7, 24.5, (a, i) => (i % 2 ? heap(s, a, 24.5, 3) : seat(s, a, 24.5, 1, (x, z) => { for (let k = 0; k < 3; k++) furn('jarre', x + K(k * 2.1) * 0.5, z + S(k * 2.1) * 0.5, s.y, 0, 0.8 + rnd() * 0.6); })), 0.9); ringOf(3, 14.5, (a) => stand(s, 'charrette', a, 14.5, 1.5), 1.5);
        ringOf(6, 38, (a) => stand(s, 'etendard', a, 38, 0.5, 1, 1), 0.6); ringOf(4, 40.5, (a) => seat(s, a, 40.5, 1.2, (x, z) => palm(x, z, s.y, 1 + rnd() * 0.5)), 0.2);
      },
      village(s, c) {
        seat(s, 2.6, 29, 3.4, (x, z) => { taken.pop(); tower(x, z, s.y, 2.5, 3, c, 'cone', { moulin: 1 }); });
        ringOf(8, 20.5, (a, i) => seat(s, a, 20.5, 4.1, (x, z, w) => house(x, z, s.y, w + (rnd() - 0.5) * 0.3, { w: 2.8 + rnd() * 0.8, d: 2.6 + rnd() * 0.7, h: i % 3 === 1 ? 5.1 : 2.9 })), 0.35);
        ringOf(6, 31, (a, i) => seat(s, a, 31, 4.1, (x, z, w) => house(x, z, s.y, w + (rnd() - 0.5) * 0.5, { w: 2.7 + rnd() * 0.7, d: 2.7 + rnd() * 0.9, h: i % 3 === 2 ? 5 : 2.8 })), 0.1);
        stand(s, 'puits', 0.4, 8.4, 1.3, 1, 1.2); ringOf(4, 10.2, (a) => stand(s, 'etal', a, 10.2, 1.6, 1, 1.6), 0.9); ringOf(8, 13.4, (a) => seat(s, a, 13.4, 0.4, (x, z) => lampAt(x, z, s.y), 1), 0.2);
        ringOf(6, 14.4, (a, i) => (i % 3 === 0 ? stand(s, 'charrette', a, 14.4, 1.5) : i % 3 === 1 ? heap(s, a, 14.4, 4) : stand(s, 'banc', a, 13.4, 1)), 0.55); ringOf(5, 26, (a) => garden(s, a, 26), 0.6); ringOf(4, 25.5, (a) => stand(s, 'linge', a, 25.5, 1.9), 1.1);
        ringOf(5, 25.5, (a) => seat(s, a, 25.5, 1.4, (x, z, w) => { furn('foin', x, z, s.y, w); furn('foin', x + 1.1, z + 1, s.y, w + 1, 0.8); }), 0.2); ringOf(5, 27, (a) => stand(s, 'buches', a, 27, 1.1), 2); ringOf(4, 34.5, (a) => stand(s, 'panneau', a, 34.5, 0.3, 1, 0.3), 0.1); ringOf(9, 35.2, (a) => seat(s, a, 35.2, 2.4, (x, z, w) => { const p = loc(x, z, w, -3.3, 0), q = loc(x, z, w, 3.3, 0); fence(p[0], p[1], q[0], q[1], s.y); }), 0.3);
      },
      fort(s, c) {
        const R = 25, P = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; P.forEach(([u, v], i) => { tower(s.x + u * R, s.z + v * R, s.y, 3.1, 4, c, i % 2 ? 'cone' : null); const n = P[(i + 1) % 4], q = [s.x + u * R, s.z + v * R], e = [s.x + n[0] * R, s.z + n[1] * R], f = (t) => [mix(q[0], e[0], t), mix(q[1], e[1], t)], w = (a, b) => { const A1 = f(a), B1 = f(b); wall(A1[0], A1[1], B1[0], B1[1], s.y, 2, c, 0.9); }; w(0.07, 0.415); w(0.585, 0.93); const m = f(0.5); gate(m[0], m[1], s.y, Math.atan2(m[0] - s.x, m[1] - s.z), 3.2, 5.6, c); take(m[0], m[1], 4); });
        const k = tower(s.x - 9, s.z - 8, s.y, 4.4, 6, c); on(k, cyl('cone', s.x - 9, s.z - 8, 3.3, k.y1, k.y1 + 6, c, { role: 'fleche', sty, v: 0.4 }));
        for (const [a, r, q] of [[-0.7, 15, 1], [0.75, 15.5, 0], [2.3, 15, 0]]) seat(s, a, r, 4.4, (x, z, w) => house(x, z, s.y, w, { w: 3.3, d: 2.9, h: q ? 5 : 3 }));
        ringOf(4, 8, (a) => stand(s, 'brasero', a, 8, 0.6, 1, 1), 0.8); ringOf(4, 19.5, (a, i) => (i % 2 ? heap(s, a, 19.5, 4) : stand(s, 'buches', a, 19.5, 1.2)), 0.4); ringOf(6, 12, (a) => stand(s, 'etendard', a, 12, 0.5), 0.2); stand(s, 'charrette', 1.9, 11, 1.6); stand(s, 'foin', 1.3, 20, 1.2); stand(s, 'enclume', 0.2, 11, 0.8);
      },
      citadel(s, c) {
        ringOf(6, 25, (a, i, u, v) => tower(s.x + u, s.z + v, s.y, 2.1, 3 + (i % 3) * 2, c, 'cristal')); ringOf(6, 25, (a) => { const p = (q) => [s.x + K(q) * 24.5, s.z + S(q) * 24.5], A1 = p(a + 0.11), B1 = p(a + 0.42), E = p(a + 0.62), F = p(a + 0.94), m = p(a + 0.523); wall(A1[0], A1[1], B1[0], B1[1], s.y, 2, c); wall(E[0], E[1], F[0], F[1], s.y, 2, c); gate(m[0], m[1], s.y, Math.atan2(m[0] - s.x, m[1] - s.z), 1.75, 5, c); });
        ringOf(5, 14, (a, i, u, v) => { if (clear(s.x + u, s.z + v, 1.4, 1)) { take(s.x + u, s.z + v, 1.4); gem(s.x + u, s.z + v, s.y, 2.6 + (i % 2) * 1.6, i % 2 ? 0 : 4); } }, 0.5); ringOf(3, 15.5, (a) => seat(s, a, 15.5, 4.2, (x, z, w) => house(x, z, s.y, w, { w: 2.9, d: 2.7, h: 3.2 })), 1.1); ringOf(6, 8.5, (a) => stand(s, 'totem', a, 8.5, 0.5, 1, 0.8), 0.3);
      },
      forge(s, c) {
        tower(s.x - 15, s.z + 8, s.y, 2, 4, c, null, { four: 1 }); seat(s, 4.1, 13.5, 5.2, (x, z, w) => house(x, z, s.y, w, { w: 4.4, d: 3.7, h: 4.2, cuve: 1 })); seat(s, 2.9, 17, 4, (x, z, w) => house(x, z, s.y, w, { w: 3, d: 2.8, h: 3 })); seat(s, -0.75, 15, 3.4, (x, z) => { taken.pop(); tower(x, z, s.y, 2.7, 6, c, null, { four: 1 }); });
        for (let i = 0; i < 9; i++) { const x = s.x + K(i * 0.7) * 21.5, z = s.z + S(i * 0.7) * 21.5; if (clear(x, z, 0.8, 1)) gem(x, z, s.y, 1 + rnd(), 1); } wall(s.x + 5, s.z + 15, s.x + 17, s.z + 7, s.y, 2, c);
        stand(s, 'creuset', 1.9, 9, 1.4); ringOf(3, 7.5, (a) => stand(s, 'enclume', a, 7.5, 0.7, 1, 1), 0.3); ringOf(4, 11.5, (a) => stand(s, 'brasero', a, 11.5, 0.6), 0.7); heap(s, 0.2, 13, 4); heap(s, 3.4, 10, 3); stand(s, 'charrette', 1, 11, 1.6); ringOf(4, 24, (a) => stand(s, 'etendard', a, 24, 0.5), 0.5);
      },
      marsh(s) {
        ringOf(5, 14.5, (a) => seat(s, a, 14.5, 1.5, (x, z) => shroom(x, z, s.y, 4 + rnd() * 3), 0.8), 0.6); ringOf(6, 19.5, (a, i) => seat(s, a, 19.5, 4.2, (x, z, w) => house(x, z, s.y, w, { w: 2.5, d: 2.3, h: 2.6, pilotis: i % 2 ? 1.2 : 0.8 })), 0.2);
        ringOf(8, 9, (a) => seat(s, a, 9, 0.4, (x, z) => lampAt(x, z, s.y), 0.8), 0.1); ringOf(4, 11.5, (a, i) => stand(s, i % 2 ? 'filet' : 'barque', a, 11.5, 1.6), 0.5); ringOf(4, 24.5, (a) => stand(s, 'totem', a, 24.5, 0.5, 1, 1), 0.4); heap(s, 2.1, 12, 3); heap(s, 5.3, 13, 4); stand(s, 'brasero', 4.2, 6, 0.6, 1, 0.9);
      },
      bones(s) { for (let i = 0; i < 9; i++) for (const k of [-1, 1]) cyl('rib', s.x - 20 + i * 5, s.z + k * (6.5 - Math.abs(i - 4) * 0.55), 0.55, s.y - 1, s.y + 10 - Math.abs(i - 4) * 1.1, [0.8, 0.74, 0.62], { turn: k > 0 ? 0 : PI, k: 1.15 - Math.abs(i - 4) * 0.12 }); box('block', s.x + 27, s.y + 2.1, s.z, 4.2, 2.3, 1.9, 0, [0.42, 0.38, 0.29], { role: 'crane', sty, v: 0 }); for (let i = 0; i < 6; i++) rock(s.x + 27 + K(i) * 7.5, s.z + S(i) * 6.5, s.y, 0.7 + rnd()); ringOf(5, 14, (a) => stand(s, 'totem', a, 14, 0.5), 0.8); ringOf(4, 9, (a) => stand(s, 'brasero', a, 9, 0.6, 1, 1), 1.2); },
      tree(s) { const t = cyl('tree', s.x, s.z - 6, 3.6, s.y - 1, s.y + 46, [0.2, 0.13, 0.1], { k: 9.5, turn: 1, warm: 0.2 }); put({ t: 'sph', kind: 'leaves', x: s.x, z: s.z - 6, y: s.y + 56, r: 22, col: [0.75, 0.16, 0.08], emi: NONE, of: t }); ringOf(9, 25, (a, i, u, v) => cyl('pillar', s.x + u, s.z + v, 0.7, s.y - 1, s.y + (i % 3 ? 5.4 : 2)), 0.2); ringOf(6, 15, (a, i, u, v) => shroom(s.x + u, s.z + v - 6, s.y, 1 + rnd()), 0.7); ringOf(5, 21, (a) => stand(s, 'totem', a, 21, 0.6), 0.5); ringOf(4, 13, (a) => stand(s, 'banc', a, 13, 1), 1); },
      sunken(s) { const H = [7.5, 7.5, 3, 7.5, 1.5], p = []; ringOf(16, 21, (a, i, u, v) => p.push(cyl('pillar', s.x + u, s.z + v, 0.85, s.y - 1, s.y + H[i % 5]))); p.forEach((q, i) => { const n = p[(i + 1) % 16]; if (q.y1 - s.y > 7 && n.y1 - s.y > 7) { const a = -Math.atan2(n.z - q.z, n.x - q.x), t = box('block', (q.x + n.x) / 2, q.y1 + 0.55, (q.z + n.z) / 2, hyp(n.x - q.x, n.z - q.z) / 2 + 0.55, 0.45, 0.8, a, TINT[4], { role: 'architrave', sty, v: rnd() }); on(q, t); on(n, t); } }); ringOf(4, 11, (a, i, u, v) => box('block', s.x + u, s.y + 1.4, s.z + v, 2.6, 1.7, 0.7, -a + PI / 2, TINT[4], { role: 'fresque', sty, v: rnd() }), 0.4); tower(s.x - 6, s.z - 12, s.y, 2.6, 3, TINT[4]); ringOf(6, 26, (a, i, u, v) => shroom(s.x + u, s.z + v, s.y, 1.6 + rnd() * 1.4), 0.4); },
      watch(s, c) { tower(s.x - 6, s.z - 5, s.y, 2.5, 5, c, 'cone'); wall(s.x - 12, s.z + 6, s.x - 2, s.z + 12, s.y, 1, c); heap(s, -0.6, 7, 4); lampAt(s.x + 5, s.z + 6, s.y); seat(s, 0.5, 11.5, 3.6, (x, z, w) => house(x, z, s.y, w, { w: 2.7, d: 2.4, h: 2.7 })); stand(s, 'brasero', 1.7, 6, 0.6); stand(s, 'buches', -0.2, 9, 1.1); stand(s, 'etendard', -1.4, 10, 0.5); },
      blades(s) { for (let i = 0; i < 23; i++) { const a = i * 2.4, r = 8 + 5.2 * Math.sqrt(i), k = i % 6 === 0 ? 2.3 : 0.8 + rnd() * 0.7; box('blade', s.x + K(a) * r, s.y + 2.7 * k, s.z + S(a) * r, 0.42 * k, 3.4 * k, 0.14 * k, rnd() * 3, [0.5, 0.52, 0.58], { k, lean: (rnd() - 0.5) * 0.5 }); } ringOf(6, 12, (a) => stand(s, 'etendard', a, 12, 0.6), 0.9); ringOf(4, 7.5, (a) => stand(s, 'brasero', a, 7.5, 0.6, 1, 1), 0.3); },
      obelisks(s, c) { ringOf(3, 15, (a, i, u, v) => { let low = null; for (let k = 0; k < 6; k++) { const w = 1.9 - k * 0.2, b = box('block', s.x + u, s.y + 1.6 + k * 3.4, s.z + v, w, k ? 1.68 : 2.2, w, a, c, { role: 'obelisque', sty, rang: k, v: rnd() }); if (low) on(low, b); low = b; } on(low, cyl('cone', s.x + u, s.z + v, 1.35, low.y1, low.y1 + 2.4, c, { role: 'pointe', sty })); }, 0.5); ringOf(10, 22, (a, i, u, v) => cyl('pillar', s.x + u, s.z + v, 0.55, s.y - 1, s.y + (i % 2 ? 1.6 : 4.2))); ringOf(6, 9, (a) => stand(s, 'jarre', a, 9, 0.5, 1.4, 1), 0.2); ringOf(5, 25, (a) => seat(s, a, 25, 1, (x, z) => palm(x, z, s.y, 0.9 + rnd() * 0.5)), 0.4); },
      garden(s) { for (let i = 0; i < 20; i++) { const a = i * 2.4, r = 9 + 3.9 * Math.sqrt(i); gem(s.x + K(a) * r, s.z + S(a) * r, s.y, i % 5 ? 1.2 + rnd() * 1.6 : 4 + rnd() * 2, i % 3 ? 4 : 0); } },
      cloister(s, c) {
        const p = []; ringOf(20, 19, (a, i, u, v) => { p.push(i % 5 ? cyl('pillar', s.x + u, s.z + v, 0.6, s.y - 1, s.y + 4.6) : null); }); p.forEach((q, i) => { const n = p[(i + 1) % 20]; if (!q || !n) return; const a = -Math.atan2(n.z - q.z, n.x - q.x), t = box('block', (q.x + n.x) / 2, q.y1 + 0.5, (q.z + n.z) / 2, hyp(n.x - q.x, n.z - q.z) / 2 + 0.3, 0.42, 0.55, a, c, { role: 'architrave', sty, v: rnd() }); on(q, t); on(n, t); });
        for (const [x, z] of [[-9, -25], [12, -24]]) { const w = Math.atan2(-x, -z); house(s.x + x, s.z + z, s.y, w, { w: x < 0 ? 4.2 : 3.5, d: 3.4, h: x < 0 ? 5 : 3.6 }); } tower(s.x - 25.5, s.z - 2, s.y, 2.4, 6, c, 'cone', { cloche: 1 }); ringOf(6, 10, (a, i, u, v) => lampAt(s.x + u, s.z + v, s.y), 0.3); ringOf(5, 14, (a) => stand(s, 'banc', a, 14, 1), 0.5); stand(s, 'puits', 0.9, 12, 1.3); stand(s, 'buches', -1.9, 13, 1.2);
      },
      arena(s, c) { ringOf(18, 26, (a, i, u, v) => { if (i % 6 === 0) return; const b = box('block', s.x + u, s.y + 1.6, s.z + v, 4.1, 1.9, 1, -a + PI / 2, c, { role: 'gradin', sty, rang: 0, v: rnd() }), d = box('block', s.x + u * 1.04, s.y + 4.7, s.z + v * 1.04, 4.1, 1.18, 0.7, -a + PI / 2, c, { role: 'gradin', sty, rang: 1, v: rnd() }); on(b, d); }); ringOf(6, 28.5, (a, i, u, v) => tower(s.x + u, s.z + v, s.y, 1.7, 3, c, null, { four: 1 }), 0.35); ringOf(8, 14, (a, i, u, v) => gem(s.x + u, s.z + v, s.y, 0.8, 1), 0.2); ringOf(6, 20.5, (a) => stand(s, 'etendard', a, 20.5, 0.6), 0.5); ringOf(6, 17, (a) => stand(s, 'brasero', a, 17, 0.6, 1.3), 0.9); },
      dome(s, c) { tower(s.x - 10, s.z - 7, s.y, 4.6, 4, c, 'dome', { observe: 1 }); ringOf(5, 20, (a, i, u, v) => tower(s.x + u, s.z + v, s.y, 1.4, 5 + i % 2, c, 'cristal'), 0.9); ringOf(7, 13, (a, i, u, v) => { if (clear(s.x + u, s.z + v, 0.8, 1)) gem(s.x + u, s.z + v, s.y, 1 + rnd(), 4); }, 0.2); ringOf(5, 8, (a) => stand(s, 'totem', a, 8, 0.5, 1, 1), 0.6); },
      altar(s, c) { // trois visages : mur en ruine, porte monumentale, cercle de trilithes
        const p = [], g = s.id % 3; ringOf(6, 8, (a, i, u, v) => p.push(cyl('pillar', s.x + u, s.z + v, g === 2 ? 0.55 : 0.45, s.y - 1, s.y + (g === 2 ? 4.4 : i % 2 ? 4.2 : 2.2))), 0.3);
        if (g === 1) { gate(s.x, s.z - 9.5, s.y, 0, 1.9, 5, c); wall(s.x - 8.2, s.z - 9.5, s.x - 3.7, s.z - 9.5, s.y, 1, c); } else if (!g) { wall(s.x - 5, s.z - 9.5, s.x - 1.6, s.z - 9.5, s.y, 2, c); wall(s.x - 1.6, s.z - 9.5, s.x + 5, s.z - 9.5, s.y, 1, c); }
        else for (const i of [0, 2, 4]) { const q = p[i], n = p[i + 1], t = box('block', (q.x + n.x) / 2, q.y1 + 0.45, (q.z + n.z) / 2, hyp(n.x - q.x, n.z - q.z) / 2 + 0.75, 0.45, 0.62, -Math.atan2(n.z - q.z, n.x - q.x), c, { role: 'architrave', sty, v: rnd() }); on(q, t); on(n, t); }
        ringOf(3, 5.6, (a) => stand(s, sty === 1 ? 'jarre' : 'brasero', a, 5.6, 0.5, sty === 1 ? 1.3 : 0.9, 1), 0.8); ringOf(2, 9.6, (a) => stand(s, sty > 3 ? 'totem' : 'etendard', a, 9.6, 0.5, 1, 1), 0.7); },
    };
    const lampAt = (x, z, y) => { const c = cyl('lamp', x, z, 0.1, y - 0.1, y + 1.9, [0.3, 0.33, 0.38]); put({ t: 'sph', kind: 'glow', x, z, y: y + 1.6, r: 0.17, col: NONE, emi: [5, 2.8, 1.1], of: c }); };
    const GEM = [[0.1, 0.85, 1], [1, 0.42, 0.1], [0.55, 1, 0.2], [1, 0.25, 0.6], [0.6, 0.3, 1]], gem = (x, z, y, k, t, R) => { const c = GEM[t]; return cyl('crystal', x, z, 0.45 * k, y - 0.4 * k, y + 2.1 * k, c.map((q) => q * 0.5), { k, turn: (R || rnd)() * 6.28, tint: c, emi: c.map((q) => q * 1.1) }); };
    const shroom = (x, z, y, k, R) => { const c = cyl('shroom', x, z, 0.22 * k, y - 0.3, y + 1.9 * k, [0.5, 0.6, 0.6], { k, turn: (R || rnd)() * 6.28 }); put({ t: 'sph', kind: 'cap', x, z, y: y + 1.75 * k, r: 0.8 * k, col: [0.1, 0.4, 0.45], emi: [0.15, 1.5, 1.4], of: c }); }, rock = (x, z, y, r, R) => cyl('rock', x, z, r * 0.85, y - 1, y + r * 0.8, [0.34, 0.31, 0.3], { size: r, turn: (R || rnd)() * 6.28 });
    for (const s of sites) { s.first = solids.length; sty = s.biome; taken = [[s.x, s.z + (s.type === 'tree' ? 9 : 0), 3.6]]; BUILD[s.type](s, TINT[s.biome]); const g = s.stele = cyl('stele', s.x, s.z + (s.type === 'tree' ? 9 : 0), 0.95, s.y - 0.3, s.y + 1.1, TINT[s.biome]); g.site = s; }

    // Arbres : sp = espèce (0 érable, 1 chêne tors, 2 bouleau, 3 saule, 4 palmier, 5 arbre de cristal), feu = teinte des feuilles
    const RED = [0.75, 0.16, 0.08], GOLD = [0.8, 0.42, 0.08], SPEC = [{ r: 0.38, h: 5.2, y: 5.9, c: 2.5 }, { r: 0.62, h: 4.6, y: 5.6, c: 3.4, feu: [0.5, 0.2, 0.05] }, { r: 0.2, h: 7.6, y: 7.2, c: 1.7, feu: [0.85, 0.55, 0.1] }, { r: 0.5, h: 5, y: 5.2, c: 3, feu: [0.2, 0.36, 0.12] }, null, { r: 0.26, h: 4.4, y: 5, c: 1.7, feu: [0.6, 0.25, 0.9] }];
    const plant = (sp, x, z, y, k, R) => { if (sp === 4) return palm(x, z, y, k, R); const q = SPEC[sp], turn = R() * 6.28, warm = R(), t = cyl('tree', x, z, q.r * k, y - 0.5, y + q.h * k, sp === 2 ? [0.55, 0.52, 0.46] : [0.2, 0.13, 0.1], { k, turn, warm, sp, feu: q.feu }); put({ t: 'sph', kind: 'leaves', x, z, y: y + q.y * k, r: q.c * k, col: sp ? q.feu : warm < 0.72 ? RED : GOLD, emi: sp === 5 ? [0.3, 0.1, 0.5] : NONE, of: t }); };
    // Végétation d'une parcelle, tirée d'une graine propre : toujours la même quand on revient
    function grow(c) {
      if (c.gen) return; c.gen = true; const cx = c.x + CW / 2, cz = c.z + CW / 2; if (hyp(cx, cz) < 84 || hyp(cx, cz) > 2290) return; const R = rng(1 + Math.floor(hash(c.i + 11, c.j + 5) * 2e9)); for (let i = 0; i < 3; i++) R(); const w = Array.from(biome(cx, cz)), q = segs.get(key(c.i, c.j)), lush = ease(0.3, 0.62, fbm(cx * 0.013 + 50, cz * 0.013)), mine = [];
      const spot = (r, ok, f) => { for (let t = 0; t < 3; t++) { const x = c.x + R() * CW, z = c.z + R() * CW; if (hyp(x, z) < 116 || rim(x, z) < 4 + r) continue; if (q && (roadD(q, x, z) < 3.4 + r || q.p.some((s) => hyp(s.x - x, s.z - z) < s.R + 3 + r))) continue; if (mine.some((m) => hyp(m[0] - x, m[1] - z) < m[2] + r + 0.9)) continue; const y = height0(x, z), sl = hyp(height0(x + 0.8, z) - y, height0(x, z + 0.8) - y) / 0.8; if (!ok(y, sl) || lava(x, z)) continue; mine.push([x, z, r]); f(x, z, y); return; } };
      const many = (n, r, ok, f) => { const k = Math.floor(n) + (R() < n % 1 ? 1 : 0); for (let i = 0; i < k; i++) spot(r, ok, f); }, dry = (y, s) => y > WATER + 0.7 && s < 0.8, any = (y) => y > WATER - 1.5, birch = vn(cx * 0.021 + 4, cz * 0.021 + 70); // les bouleaux poussent en bosquets
      many(w[0] * (0.25 + 0.7 * lush), 2.6, dry, (x, z, y) => plant(1, x, z, y, 1 + R() * 0.7, R));
      many(w[0] * (1.4 + 5.4 * lush), 1.6, dry, (x, z, y) => plant(R() < (birch > 0.58 ? 0.75 : 0.08) ? 2 : 0, x, z, y, 0.8 + R() * 0.9, R));
      many(w[4] * (0.9 + 1.6 * lush), 2.4, (y, s) => y > WATER + 0.25 && s < 0.8, (x, z, y) => plant(3, x, z, y, 0.9 + R() * 0.7, R));
      many(w[1] * (0.35 + 1.7 * ease(0.55, 1, lush)), 1.4, (y, s) => dry(y, s * 1.4) && y < 9, (x, z, y) => plant(4, x, z, y, 0.85 + R() * 0.6, R));
      many(w[5] * (0.5 + 1.8 * lush), 1.5, dry, (x, z, y) => plant(5, x, z, y, 0.9 + R() * 0.9, R));
      many(w[2] * (1 + 6 * lush), 1.5, (y, s) => dry(y, s * 0.8) && y < 74, (x, z, y) => { const k = 0.8 + R() * 0.9; cyl('pine', x, z, 0.34 * k, y - 0.5, y + 8.2 * k, [0.12, 0.17, 0.15], { k, turn: R() * 6.28, sp: R() < 0.45 ? 1 : 0 }); });
      many(w[3] * 1.7 + w[4] * 0.7 + w[1] * 0.4, 1, dry, (x, z, y) => { const k = 0.8 + R() * 0.8; cyl('dead', x, z, 0.3 * k, y - 0.5, y + 4.6 * k, [0.06, 0.05, 0.05], { k, turn: R() * 6.28, sec: w[1] > 0.4 }); });
      many(w[1] * 1.1, 1.2, dry, (x, z, y) => { const k = 0.7 + R() * 0.9; cyl('cactus', x, z, 0.34 * k, y - 0.4, y + 3.4 * k, [0.2, 0.34, 0.2], { k, turn: R() * 6.28 }); });
      many(w[1] * 0.22 + w[3] * 0.25 + w[5] * 0.2, 2.6, dry, (x, z, y) => { const k = 0.8 + R() * 1.5; cyl('spire', x, z, 1.5 * k, y - 1.2, y + 6.5 * k, TINT[w[1] > 0.4 ? 1 : w[3] > 0.4 ? 3 : 5], { k, turn: R() * 6.28 }); });
      many(w[4] * 3 + w[0] * 0.6, 1, (y, s) => y > WATER - 0.5 && s < 0.8, (x, z, y) => shroom(x, z, y, w[4] > 0.4 && R() < 0.22 ? 2.6 + R() * 3.4 : 0.6 + R() * 1.4, R));
      many(1 + w[2] * 0.8 + w[3] * 0.8 + w[5] * 0.4 + w[1] * 0.2, 1.4, any, (x, z, y) => rock(x, z, y, 0.6 + Math.pow(R(), 2) * 3, R));
      many(w[5] * 3 + w[0] * 0.2 + w[3] * 0.7 + w[2] * 0.25, 1, (y) => y > WATER + 0.3, (x, z, y) => gem(x, z, y, w[5] > 0.4 && R() < 0.2 ? 2.2 + R() * 2.6 : 0.6 + R() * 1.2, w[3] > 0.4 ? 1 : w[5] > 0.4 ? (R() < 0.6 ? 4 : 0) : 0, R));
      // Sous-bois cassable : on traverse les buissons, on enjambe souches et troncs couchés
      const main = w.indexOf(Math.max(...w)); many(w[0] * (1 + 2.6 * lush) + w[4] * 1.8 + w[2] * 0.5 + w[1] * 0.4, 0.9, dry, (x, z, y) => { const k = 0.7 + R() * 0.8; put({ t: 'sph', kind: 'buisson', x, z, y: y + 0.4 * k, r: 0.5 * k, y0: y - 0.2, y1: y + 0.9 * k, col: [[0.3, 0.16, 0.05], [0.3, 0.26, 0.12], [0.3, 0.36, 0.4], [0.1, 0.08, 0.07], [0.08, 0.2, 0.08], [0.25, 0.14, 0.35]][main], emi: NONE, k, turn: R() * 6.28, v: R(), sty: main, mou: true }); });
      many(w[0] * 0.7 + w[4] * 0.6 + w[2] * 0.3, 1.8, (y, s) => dry(y, s * 2), (x, z, y) => { const k = 0.8 + R() * 0.7; box('tronc', x, y + 0.2 * k, z, 1.7 * k, 0.34 * k, 0.32 * k, R() * 3.14, [0.2, 0.13, 0.1], { k, v: R(), sty: main }); });
      many(w[0] * 0.6 + w[4] * 0.3 + w[3] * 0.3 + w[2] * 0.2, 0.8, dry, (x, z, y) => { const k = 0.7 + R() * 0.7; cyl('souche', x, z, 0.42 * k, y - 0.2, y + 0.55 * k, [0.2, 0.13, 0.1], { k, turn: R() * 6.28, v: R(), sty: main }); });
    }

    const I = { edited: new Set(), n: C * NC, C, NC, CW, HALF, cell: CELL, WATER, sites, solids, put, touch, near, along, height, slope, inside, rim, bottom, wet, hAt, roadAt, height0, road0, biome, vert, edit, holeAt, full, devance, chunk: (i, j) => cell(i, j), peek: (i, j) => grid[key(i, j)], cc, grow, lavaAt: lava, lava: (x, z) => roadAt(x, z) > 2.4 && hyp(x, z) > 200,
      // hauteur actuelle d'un sommet, sans fabriquer la parcelle si elle n'existe pas encore (pour le relief lointain)
      peekH(i, j) { i = ci(i); j = ci(j); const c = grid[key(i >> 5, j >> 5)]; return c && c.H ? c.H[(j & 31) * C + (i & 31)] : height0(i * CELL - HALF, j * CELL - HALF); }, peekR(i, j) { i = ci(i); j = ci(j); const c = grid[key(i >> 5, j >> 5)]; return c && c.H ? c.road[(j & 31) * C + (i & 31)] : road0(i * CELL - HALF, j * CELL - HALF); },
      hole(i, j) { const c = edit(i, j); if (!c.hole) { c.hole = new Uint8Array(C * C); for (const [a, b] of [[-1, 0], [0, -1], [-1, -1], [1, 0], [0, 1], [1, 1], [1, -1], [-1, 1]]) cell(clamp(c.i + a, 0, NC - 1), clamp(c.j + b, 0, NC - 1)).edgeHole = true; } c.hole[(j & 31) * C + (i & 31)] = 1; },
      // Oublie les hauteurs intactes des parcelles lointaines
      trim(x, z, r) { let n = 0; da = -1; for (const c of grid) if (c && c.H && c.H === c.H0 && hyp(c.x + CW / 2 - x, c.z + CW / 2 - z) > r) { c.H = c.H0 = c.road = c.road0 = null; n++; } return n; },
      // Remet le terrain et les objets d'origine, partout ou dans un cercle
      heal(x, z, r) { const back = []; for (const c of grid) { if (!c) continue; const all = r === undefined, d = all ? 0 : hyp(c.x + CW / 2 - x, c.z + CW / 2 - z); if (!all && d > r + 28) continue; if (c.H !== c.H0) { if (all) { c.H = c.H0;  c.road = c.road0; c.hole = null; } else for (let q = 0; q < C * C; q++) if (hyp(c.x + (q & 31) * CELL - x, c.z + (q >> 5) * CELL - z) < r) { c.H[q] = c.H0[q]; c.road[q] = c.road0[q]; if (c.hole) c.hole[q] = 0; } } if (all) c.edgeHole = false; for (let i_f = 0, l_g = c.own; i_f < l_g.length; i_f++) { const s = l_g[i_f]; if (all || hyp(s.x - x, s.z - z) < r) { if (s.dead || (s.gone && s.gone.size)) back.push(s); s.dead = false; s.hurt = 0; if (s.gone) s.gone.clear(); } } } if (r === undefined) I.edited = new Set(); return back; } };
    return I;
  };
})(typeof window !== 'undefined' ? (window.HO = window.HO || {}) : (globalThis.HO = globalThis.HO || {}));
// Sous Node (tests), la ville se charge avec le continent ; dans la page, index.html s'en occupe
if (typeof window === 'undefined' && typeof require === 'function') for (const f of ['./cite.js', './rues.js']) try { require(f); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }
