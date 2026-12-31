// Affichage du continent : relief en tuiles de plus en plus grossières au loin, fenêtre de sol partagée avec
// la carte graphique (herbe, eau, ray tracing), lacs, mini-carte et carte du monde. Tout se construit au fil de la marche.
(function (HO) {
  const T3 = window.THREE, { clamp } = HO, N = 32, V1 = N + 1, NV = V1 * V1 + 4 * V1;
  // Couleurs du sol pour les rayons et l'herbe (vert dominant = herbe), et pour la carte
  const TINT = [[0.09, 0.15, 0.05], [0.42, 0.27, 0.135], [0.37, 0.42, 0.51], [0.05, 0.045, 0.05], [0.05, 0.1, 0.05], [0.13, 0.09, 0.2]], INK = [[86, 116, 62], [206, 160, 98], [214, 224, 236], [74, 66, 70], [54, 92, 74], [124, 102, 156]];
  HO.makeTerrain = function (I, scene, tier) {
    const W = 256, CW = I.CW, half = T3.DataUtils.toHalfFloat, hd = new Uint16Array(W * W * 4), at = new Array(64).fill(null), mapC = document.createElement('canvas'); mapC.width = mapC.height = W; const mc = mapC.getContext('2d'), im = mc.createImageData(N, N);
    const ground = new T3.DataTexture(hd, W, W, T3.RGBAFormat, T3.HalfFloatType); ground.magFilter = ground.minFilter = T3.LinearFilter; ground.wrapS = ground.wrapT = T3.RepeatWrapping; ground.needsUpdate = true; const gsize = { value: W * I.cell };

    // ---- Fenêtre de sol : 8 × 8 parcelles autour du joueur, rangées comme sur un tore
    const bio = (c) => { if (c.bio) return c.bio; const b = c.bio = new Float32Array(25 * 6); for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) b.set(I.biome(c.x + i * CW / 4, c.z + j * CW / 4), (j * 5 + i) * 6); return b; }, w = new Float32Array(6);
    const lerpBio = (b, m, u, v) => { const x = clamp(u * (m - 1), 0, m - 1.001), y = clamp(v * (m - 1), 0, m - 1.001), i = Math.floor(x), j = Math.floor(y), a = x - i, c = y - j, q = (j * m + i) * 6; for (let k = 0; k < 6; k++) w[k] = (b[q + k] * (1 - a) + b[q + 6 + k] * a) * (1 - c) + (b[q + m * 6 + k] * (1 - a) + b[q + m * 6 + 6 + k] * a) * c; return w; };
    const encre = [0, 0, 0], ENCRES = [[214, 176, 118], [70, 78, 94], [92, 142, 74], [176, 170, 162], [70, 56, 50], [255, 110, 30], [46, 118, 132]];
    const retouche = new Set(); function paint(c) {
      retouche.delete(c);
      I.full(c.i << 5, c.j << 5); const b = bio(c), ox = (c.i & 7) * N, oz = (c.j & 7) * N, home = Math.abs(c.x) < 140 && Math.abs(c.z) < 140, edge = !c.far;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const q = j * N + i, x = c.x + i * I.cell, z = c.z + j * I.cell, h = c.H[q], hx = i < N - 1 ? c.H[q + 1] : h * 2 - c.H[q - 1], hz = j < N - 1 ? c.H[q + N] : h * 2 - c.H[q - N], s = HO.hyp(hx - h, hz - h) / I.cell, r = c.road[q]; lerpBio(b, 5, i / N, j / N); let R = 0, G = 0, B = 0; for (let k = 0; k < 6; k++) if (w[k] > 0.003) { R += TINT[k][0] * w[k]; G += TINT[k][1] * w[k]; B += TINT[k][2] * w[k]; }
        const rue = HO.teinteVille && r <= 1.12 && Math.abs(h - c.H0[q]) < 0.25 && HO.teinteVille(x, z); // en ville : bitume, dallage ou gazon
        const wet = h < I.WATER + 0.55 && c.H0[q] < I.WATER + 0.55; if (s > 0.8) { R = 0.2 + R * 0.2; G = 0.17 + G * 0.2; B = 0.15 + B * 0.2; } if (wet) { R = 0.24; G = 0.2; B = 0.13; } if (r > 0.4) { R = 0.2 + R * 0.15; G = 0.14 + G * 0.1; B = 0.08 + B * 0.1; } if (r > 1.12) { R = 0.055; G = 0.045; B = 0.04; } if (r > 2.4) { R = 0.9; G = 0.2; B = 0.03; }
        if (rue) { R = rue[0]; G = rue[1]; B = rue[2]; }
        if (home) for (const f of I.home) if (f.gone && HO.hyp(x - f.x, z - f.z) < f.r + 0.5) { R = 0.2; G = 0.15; B = 0.1; }
        const o = ((oz + j) * W + ox + i) * 4, dry = h < I.WATER + 0.1 && c.H0[q] > I.WATER + 0.3, hole = c.hole && c.hole[q], out = edge && I.rim(x, z) < 0.5; hd[o] = half(out ? -60 : h); hd[o + 1] = half(R); hd[o + 2] = half(G); hd[o + 3] = half(dry || out || hole ? -Math.max(B, 0.02) : B); // bleu négatif = pas d'eau ici
        const l = Math.max(0.35, 0.8 - (hx - h + hz - h) * 0.16 + Math.min(0.35, Math.max(h, 0) * 0.006)); let e = encre; e[0] = e[1] = e[2] = 0; for (let k = 0; k < 6; k++) for (let m = 0; m < 3; m++) e[m] += INK[k][m] * w[k]; if (s > 0.9) { e[0] = e[0] * 0.4 + 70; e[1] = e[1] * 0.4 + 62; e[2] = e[2] * 0.4 + 60; } if (r > 0.45) e = ENCRES[0]; if (rue) e = rue === HO.TEINTES_VILLE.rue ? ENCRES[1] : rue === HO.TEINTES_VILLE.pelouse ? ENCRES[2] : ENCRES[3]; if (r > 1.12) e = ENCRES[4]; if (r > 2.4) e = ENCRES[5]; if (h < I.WATER && c.H0[q] < I.WATER) e = ENCRES[6]; const p = q * 4; im.data[p] = e[0] * l; im.data[p + 1] = e[1] * l; im.data[p + 2] = e[2] * l; im.data[p + 3] = out || hole ? 0 : 255;
      }
      mc.putImageData(im, ox, oz); at[(c.j & 7) * 8 + (c.i & 7)] = c; ground.needsUpdate = true;
    }

    // ---- Tuiles du relief
    const grid = [], SK = V1 * V1; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * V1 + i, b = a + 1, c = a + V1, d = c + 1; grid.push(a, c, b, b, c, d); }
    const ring = (k, i) => (k === 0 ? i : k === 1 ? N * V1 + i : k === 2 ? i * V1 : i * V1 + N), skirt = []; for (let k = 0; k < 4; k++) for (let i = 0; i < N; i++) { const a = ring(k, i), b = ring(k, i + 1), c = SK + k * V1 + i, d = c + 1; if (k === 0 || k === 3) skirt.push(a, b, c, b, d, c); else skirt.push(a, c, b, b, c, d); }
    const FULL = new T3.BufferAttribute(new Uint16Array(grid.concat(skirt)), 1), pool = [], tiles = new Map(), hs = new Float32Array((V1 + 2) * (V1 + 2)), h0 = new Float32Array(V1 * V1); let mat = null, wmat = null, shown = new Set(), builds = 0;
    const geo = () => { const g = pool.pop() || new T3.BufferGeometry(); if (!g.attributes.position) { for (const [n, k] of [['position', 3], ['normal', 3], ['road', 1], ['bio', 4], ['cry', 1]]) g.setAttribute(n, new T3.BufferAttribute(new Float32Array(NV * k), k)); g.boundingSphere = new T3.Sphere(); } return g; };
    function build(t) {
      const L = t.L, st = 1 << L, step = I.cell * st, i0 = t.i * N * st, j0 = t.j * N * st, x0 = i0 * I.cell - I.HALF, z0 = j0 * I.cell - I.HALF, size = N * step, E = V1 + 2, voidy = I.rim(x0 + size / 2, z0 + size / 2) < size * 0.75 + 40, g = t.g || (t.g = geo()), P = g.attributes.position.array, M = g.attributes.normal.array, R = g.attributes.road.array, B = g.attributes.bio.array, Y = g.attributes.cry.array;
      if (!L) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) I.full(clamp(t.i + a, 0, I.NC - 1) << 5, clamp(t.j + b, 0, I.NC - 1) << 5);
      for (let j = 0; j < E; j++) for (let i = 0; i < E; i++) hs[j * E + i] = I.peekH(i0 + (i - 1) * st, j0 + (j - 1) * st);
      const m = [5, 5, 9, 17, 33, 33][L]; let b; if (!L) b = bio(I.chunk(t.i, t.j)); else if (!(b = t.bio)) { b = t.bio = new Float32Array(m * m * 6); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) b.set(I.biome(x0 + i * size / (m - 1), z0 + j * size / (m - 1)), (j * m + i) * 6); }
      let lo = 1e9, hi = -1e9, gone = null, low = false, raide = 0; const chunk = L ? null : I.chunk(t.i, t.j);
      for (let j = 0; j < V1; j++) for (let i = 0; i < V1; i++) {
        const v = j * V1 + i, q = (j + 1) * E + i + 1, h = hs[q], x = x0 + i * step, z = z0 + j * step, a = hs[q - 1] - hs[q + 1], c = hs[q - E] - hs[q + E], l = 1 / HO.hyp(a, 2 * step, c); if (a * a + c * c > raide) raide = a * a + c * c; P[v * 3] = x; P[v * 3 + 1] = h; P[v * 3 + 2] = z; M[v * 3] = a * l; M[v * 3 + 1] = 2 * step * l; M[v * 3 + 2] = c * l;
        R[v] = L < 3 ? I.peekR(i0 + i * st, j0 + j * st) : I.lavaAt(x, z) ? 3 : 0; lerpBio(b, m, i / N, j / N); B[v * 4] = w[1]; B[v * 4 + 1] = w[2]; B[v * 4 + 2] = w[3]; B[v * 4 + 3] = w[4]; Y[v] = w[5]; if (h < lo) lo = h; if (h > hi) hi = h;
        const o = h0[v] = L ? h : I.vert('H0', i0 + i, j0 + j); if (o < I.WATER) low = true; if (voidy && I.rim(x, z) < -14.6) (gone || (gone = new Uint8Array(V1 * V1)))[v] = 1; if (!L && (chunk.hole || chunk.edgeHole) && I.holeAt(x, z)) (gone || (gone = new Uint8Array(V1 * V1)))[v] = 1;
      }
      const drop = step * (L ? 2.2 : 0.5) + L * 1.5; for (let k = 0; k < 4; k++) for (let i = 0; i < V1; i++) { const a = ring(k, i), v = SK + k * V1 + i; P[v * 3] = P[a * 3]; P[v * 3 + 1] = P[a * 3 + 1] - drop; P[v * 3 + 2] = P[a * 3 + 2]; for (let e = 0; e < 3; e++) M[v * 3 + e] = M[a * 3 + e]; R[v] = R[a]; for (let e = 0; e < 4; e++) B[v * 4 + e] = B[a * 4 + e]; Y[v] = Y[a]; }
      if (gone) { const X = [], no = (a) => a < SK ? gone[a] : gone[ring((a - SK) / V1 | 0, (a - SK) % V1)]; for (const S of [grid, skirt]) for (let i = 0; i < S.length; i += 3) if (!(no(S[i]) && no(S[i + 1]) && no(S[i + 2]))) X.push(S[i], S[i + 1], S[i + 2]); g.setIndex(X.length ? X : [0, 0, 0]); } else g.setIndex(FULL);
      for (const k in g.attributes) g.attributes[k].needsUpdate = true; g.boundingSphere.center.set(x0 + size / 2, (lo + hi) / 2, z0 + size / 2); g.boundingSphere.radius = HO.hyp(size * 0.71, (hi - lo) / 2 + drop);
      if (!t.m) { t.m = new T3.Mesh(g, mat); t.m.receiveShadow = true; t.m.visible = false; t.m.matrixAutoUpdate = false; scene.add(t.m); }
      if (low && !t.w && t.w !== 0) water(t, x0, z0, step); else if (!low) t.w = 0; t.m.castShadow = L < 2 && (raide > 0.36 * step * step || !!gone); /* le soleil est à 24° : un sol qui descend plus doucement ne porte pas d'ombre */ t.built = true; t.stale = false; builds++;
    }
    const champ = new T3.Frustum(), mv = new T3.Matrix4();
    function water(t, x0, z0, step) { // un lac = les mailles de 4 × 4 où le sol d'origine passe sous l'eau
      const P = [], D = [], k = 4; for (let j = 0; j < N; j += k) for (let i = 0; i < N; i += k) { let low = false; for (let b = 0; b <= k; b++) for (let a = 0; a <= k; a++) if (h0[(j + b) * V1 + i + a] < I.WATER) low = true; const x = x0 + i * step, z = z0 + j * step, s = k * step, cx = x + s / 2, cz = z + s / 2; if (!low || I.rim(cx, cz) < 4 || (HO.hyp(cx, cz) < 100 && HO.hyp(cx - 3, cz - 14) > 46)) continue; for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) { P.push(x + a * s, I.WATER, z + b * s); D.push(I.WATER - h0[(j + b * k) * V1 + i + a * k]); } }
      if (!P.length) { t.w = 0; return; } const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.computeBoundingSphere(); t.w = { P: g.attributes.position.array, D: Float32Array.from(D), s: g.boundingSphere }; lacsN = -1;
    }
    // Tous les lacs affichés tiennent dans un seul maillage : vingt dessins de quelques triangles n'en font plus qu'un
    let lacs = null, lacsN = -1; function reunit() {
      let n = 0, k = 0; for (const t of shown) if (t.w) { n += t.w.D.length; k = (k * 31 + t.k) % 2147483629; } if (k * 4096 + n === lacsN) return; lacsN = k * 4096 + n;
      if (!lacs || lacs.geometry.attributes.deep.count < n) { if (lacs) { scene.remove(lacs); lacs.geometry.dispose(); } const c = Math.ceil(n * 1.5 / 600) * 600 || 600, g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(new Float32Array(c * 3), 3)); g.setAttribute('deep', new T3.BufferAttribute(new Float32Array(c), 1)); g.boundingSphere = new T3.Sphere(); lacs = HO.fige(new T3.Mesh(g, wmat)); lacs.layers.set(HO.ONLY_MAIN); lacs.renderOrder = 1; scene.add(lacs); }
      const g = lacs.geometry, P = g.attributes.position, D = g.attributes.deep; let o = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const t of shown) if (t.w) { P.array.set(t.w.P, o * 3); D.array.set(t.w.D, o); o += t.w.D.length; const c = t.w.s.center, q = t.w.s.radius; x0 = Math.min(x0, c.x - q); x1 = Math.max(x1, c.x + q); z0 = Math.min(z0, c.z - q); z1 = Math.max(z1, c.z + q); }
      P.needsUpdate = D.needsUpdate = true; g.setDrawRange(0, n); lacs.visible = n > 0; if (n) { g.boundingSphere.center.set((x0 + x1) / 2, I.WATER, (z0 + z1) / 2); g.boundingSphere.radius = HO.hyp(x1 - x0, z1 - z0) / 2; }
    }
    const tile = (L, i, j) => { const k = L * 65536 + j * 256 + i; let t = tiles.get(k); if (!t) tiles.set(k, t = { k, L, i, j, x: (i + 0.5) * CW * (1 << L) - I.HALF, z: (j + 0.5) * CW * (1 << L) - I.HALF, s: CW * (1 << L), built: false, used: 0 }); return t; };
    const free = (t) => { if (t.m) scene.remove(t.m); if (t.g) { if (pool.length < 24) pool.push(t.g); else t.g.dispose(); } tiles.delete(t.k); };
    const TOP = 5; let far = tier.vue, K = tier.detail, turn = 0, left = 0, fini = false, ax = 1e9, ay = 0, az = 0, aci = -1; const T0 = () => performance.now();
    const can = () => T0() < left; function need(t) { if (!t.built || t.stale) { if (!can()) { fini = false; return t.built; } build(t); } return true; }
    function visit(t, x, y, z, out) {
      const d = HO.hyp(Math.max(0, Math.abs(t.x - x) - t.s / 2), Math.max(0, Math.abs(t.z - z) - t.s / 2), Math.max(0, y - 45) * 0.8); if (d > far) return; t.used = turn; const r = I.rim(t.x, t.z); if (r < -t.s * 0.75 - 20) return;
      if (t.L > 0 && d < t.s * K) { const kids = []; let ok = true; for (let q = 0; q < 4; q++) { const c = tile(t.L - 1, t.i * 2 + (q & 1), t.j * 2 + (q >> 1)); c.used = turn; kids.push(c); } kids.sort((a, b) => HO.hyp(a.x - x, a.z - z) - HO.hyp(b.x - x, b.z - z)); for (const c of kids) if (I.rim(c.x, c.z) >= -c.s * 0.75 - 20 && !need(c)) ok = false; if (ok) { for (const c of kids) visit(c, x, y, z, out); return; } }
      if (need(t)) out.add(t);
    }

    return {
      ground, gsize, tiles, mapC, get builds() { return builds; }, paint, portee(vue, detail) { far = vue; K = detail; fini = false; }, use(m, wm) { mat = m; wmat = wm; },
      // Met à jour ce qui est visible, sans dépasser ms millisecondes de calcul
      update(x, y, z, px, pz, ms) {
        const ci = I.cc(px - CW / 2), cj = I.cc(pz - CW / 2); if (fini && ci * 256 + cj === aci && Math.abs(x - ax) + Math.abs(y - ay) + Math.abs(z - az) < 1.5) return true; /* rien à refaire tant qu'on n'a pas bougé de 1,5 m : le choix des tuiles coûtait 40 Ko et un tri par image */ fini = true; ax = x; ay = y; az = z; aci = ci * 256 + cj;
        left = T0() + ms; const want = []; for (let j = -3; j <= 4; j++) for (let i = -3; i <= 4; i++) { const c = I.chunk(clamp(ci + i, 0, I.NC - 1), clamp(cj + j, 0, I.NC - 1)); if (at[(c.j & 7) * 8 + (c.i & 7)] !== c) want.push([HO.hyp(c.x + CW / 2 - px, c.z + CW / 2 - pz), c]); } want.sort((a, b) => a[0] - b[0]); for (const [d, c] of want) { if (!can() && d > 30) { fini = false; break; } paint(c); }
        for (const c of retouche) { if (at[(c.j & 7) * 8 + (c.i & 7)] === c) paint(c); else retouche.delete(c); if (!can()) break; } if (retouche.size) fini = false;
        turn++; const out = new Set(), n = I.NC >> TOP; const roots = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) roots.push(tile(TOP, i, j)); roots.sort((a, b) => HO.hyp(a.x - x, a.z - z) - HO.hyp(b.x - x, b.z - z)); for (const t of roots) visit(t, x, y, z, out);
        for (const t of shown) if (!out.has(t)) t.m.visible = false; for (const t of out) t.m.visible = true; shown = out; reunit();
        if (turn % 24 === 0) { for (const t of [...tiles.values()]) if (t.L < TOP && turn - t.used > (tiles.size > 700 ? 20 : 120)) free(t); I.trim(px, pz, far * 0.5); } return can();
      },
      // Sol modifié : la tuile fine et la fenêtre tout de suite, les tuiles grossières ensuite
      refresh(set) { fini = false; for (const c of set) { if (at[(c.j & 7) * 8 + (c.i & 7)] === c) retouche.add(c); /* le trou se creuse tout de suite, sa couleur et son herbe suivent, une parcelle par image */ const t = tiles.get(c.j * 256 + c.i); if (t && t.built) build(t); for (let L = 1; L <= 3; L++) { const u = tiles.get(L * 65536 + (c.j >> L) * 256 + (c.i >> L)); if (u && u.built) u.stale = true; } } },
      eauVue(cam) { cam.updateMatrixWorld(); champ.setFromProjectionMatrix(mv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const t of shown) if (t.w && champ.intersectsSphere(t.w.s)) return true; return false; }, // de l'eau dans le champ ?
      wetNear(x, z, r) { for (const c of at) if (c && c.wet > 12 && Math.abs(c.x + CW / 2 - x) < r && Math.abs(c.z + CW / 2 - z) < r) return true; return false; }, count: () => shown.size,
      // Carte du monde, peinte par lignes : n pixels de côté
      atlas(ctx, n, a, b) { const p = ctx.createImageData(n, b - a), S = I.HALF * 2, e = S / n; for (let j = a; j < b; j++) for (let i = 0; i < n; i++) { const x = (i + 0.5) * e - I.HALF, z = (j + 0.5) * e - I.HALF; if (I.rim(x, z) < 0.5) continue; const h = I.height0(x, z), q = ((j - a) * n + i) * 4, g = I.biome(x, z), l = clamp(0.82 + (h - I.height0(x + e * 0.6, z + e * 0.6)) * 0.055 + Math.min(0.4, h * 0.0026), 0.35, 1.35); let c = [0, 0, 0]; for (let k = 0; k < 6; k++) for (let m = 0; m < 3; m++) c[m] += INK[k][m] * g[k]; if (h < I.WATER) c = [46, 118, 132]; else if (I.lavaAt(x, z)) c = [255, 110, 30]; p.data[q] = c[0] * l; p.data[q + 1] = c[1] * l; p.data[q + 2] = c[2] * l; p.data[q + 3] = 255; } ctx.putImageData(p, 0, a); },
      dispose() { for (const g of pool) g.dispose(); if (lacs) lacs.geometry.dispose(); ground.dispose(); },
    };
  };

  // ---- Objets du décor, affichés par parcelle : modèles complets près du joueur, silhouettes au loin
  HO.makeProps = function (I, scene, near, far) {
    const looks = {}, parts = new Map(), M = new T3.Matrix4(), Q = new T3.Quaternion(), E = new T3.Euler(), P = new T3.Vector3(), S = new T3.Vector3(), D = new T3.Matrix4(), ZERO = new T3.Matrix4().makeScale(0, 0, 0), on = new Map(), queue = [], tous = []; let key = '', tidy = 0;
    function look(kind, geo, mat, place, o) { o = o || {};
      // Près et loin séparés : au-delà de `near`, plus rien n'atteint la carte d'ombre, inutile d'y envoyer ses triangles
      if (!o.lod && !o.ghost) { look(kind, geo, mat, place, Object.assign({}, o, { lod: 2 })); return look(kind, o.loin || geo, mat, place, Object.assign({}, o, { lod: 1 })); }
      const l = { geo, mat, place, tint: o.tint, ghost: o.ghost, lod: o.lod || 3, when: o.when, n: 0, cap: 0, own: [], m: null }; (looks[kind] = looks[kind] || []).push(l); grow(l, o.cap || 64); tous.push(l); return l; }
    // Modèle partagé, posé librement par js/decor.js ; ghost = ne projette pas d'ombre, only = caméra principale seulement
    const kits = [], kit = (geo, mat, o) => { const l = { geo, mat, tint: o.tint, ghost: o.ghost, lod: o.lod || 2, only: o.only, max: o.max, kit: true, n: 0, cap: 0, own: [], m: null }; kits.push(l); grow(l, o.cap || 64); tous.push(l); return l; };
    const profondeur = new T3.MeshDepthMaterial({ depthPacking: T3.RGBADepthPacking }); // une matière d'ombre pour tous les modèles pleins : un seul shader, prêt dès le chargement quel que soit l'ordre des dessins
    function grow(l, cap) { const m = new T3.InstancedMesh(l.geo, l.mat, cap), o = l.m; m.frustumCulled = false; m.count = l.n; if (l.tint) m.setColorAt(0, new T3.Color(1, 1, 1)); if (o) { m.instanceMatrix.array.set(o.instanceMatrix.array); if (l.tint) m.instanceColor.array.set(o.instanceColor.array); scene.remove(o); o.dispose(); } if (!l.ghost) { m.castShadow = !!(l.lod & 2); m.receiveShadow = true; } if (!l.mat.alphaTest) m.customDepthMaterial = profondeur; l.m = m; l.cap = cap; if (l.kit) m.receiveShadow = !l.only; if (l.only) m.layers.set(HO.ONLY_MAIN); m.onBeforeRender = () => { l.seen = true; if (l.nv >= 0) m.count = l.nv; }; m.onAfterRender = () => { if (l.nv >= 0) m.count = l.ns; }; l.nv = -1; scene.add(m); }
    const add = (l, s) => piece(l, l.place(s), l.tint && l.tint(s));
    function piece(l, a, c) { const i = l.n++; if (i >= l.cap) grow(l, l.cap * 2); const [x, y, z, ry, sx, sy, sz, rx, rz] = a; l.m.visible = true; M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx || 0, ry || 0, rz || 0)), S.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz)); l.m.setMatrixAt(i, M); if (l.tint) l.m.setColorAt(i, c); touche(l, i); l.m.count = l.n; l.nv = -1; return (l.own[i] = { l, i, m0: M.clone(), k: Math.max(Math.abs(S.x), Math.abs(S.y), Math.abs(S.z)) }); }
    // N'envoie à la carte graphique que les places changées
    const plage = (a, i, n) => { const r = a.updateRange, o = i * n; if (r.count < 0) { r.offset = o; r.count = n; } else { const e = Math.max(r.offset + r.count, o + n); r.offset = Math.min(r.offset, o); r.count = e - r.offset; } a.needsUpdate = true; }, touche = (l, i) => { plage(l.m.instanceMatrix, i, 16); if (l.tint) plage(l.m.instanceColor, i, 3); };
    const write = (p, m) => { if (p.l) { p.l.m.setMatrixAt(p.i, m); plage(p.l.m.instanceMatrix, p.i, 16); p.l.nv = -1; p.l.m.visible = true; p.l.m.count = p.l.n; } else { p.o.matrix.copy(m); p.o.matrixWorldNeedsUpdate = true; } };
    // Rend une pièce : la dernière prend sa place, la carte graphique ne dessine donc jamais de places vides
    const drop = (p) => { const l = p.l, i = p.i; if (l.own[i] !== p) return; const q = l.own.pop(), e = l.m.count = --l.n; l.nv = -1; if (q !== p) { l.m.instanceMatrix.array.copyWithin(i * 16, e * 16, e * 16 + 16); if (l.tint) l.m.instanceColor.array.copyWithin(i * 3, e * 3, e * 3 + 3); touche(l, i); q.i = i; l.own[i] = q; } if (!e && l.seen) l.m.visible = false; };
    // ---- Tri des pièces de chaque modèle : d'abord ce que la caméra voit, puis ce qui ne fait que projeter une ombre dans l'image, puis le reste. Le dessin et la carte d'ombre s'arrêtent en chemin.
    // Refait quand la caméra a bougé d'un mètre ou tourné de trois degrés ; la marge couvre l'écart entre deux tris
    const FR = new T3.Frustum(), MV = new T3.Matrix4(), ref = new Float64Array(16), SO = new T3.Vector3(), SR = new T3.Vector3(), SU = new T3.Vector3(), PL = new Float64Array(16); let cls = new Uint8Array(256);
    function echange(l, i, j) { const a = l.m.instanceMatrix.array, o = i * 16, e = j * 16; for (let k = 0; k < 16; k++) { const t = a[o + k]; a[o + k] = a[e + k]; a[e + k] = t; } if (l.tint) { const c = l.m.instanceColor.array; for (let k = 0; k < 3; k++) { const t = c[i * 3 + k]; c[i * 3 + k] = c[j * 3 + k]; c[j * 3 + k] = t; } } const p = l.own[i], q = l.own[j]; l.own[i] = q; l.own[j] = p; q.i = i; p.i = j; const t = cls[i]; cls[i] = cls[j]; cls[j] = t; touche(l, i); touche(l, j); }
    const separe = (l, a, v) => { let i = a, j = l.n - 1; for (;;) { while (i <= j && cls[i] <= v) i++; while (i < j && cls[j] > v) j--; if (i >= j) return i; echange(l, i, j); } };
    function trie(l, C, T, eau, pied, SH) {
      if (l.R === undefined) { l.geo.boundingSphere || l.geo.computeBoundingSphere(); const b = l.geo.boundingSphere; l.R = (b.center.length() + b.radius) * (l.mat.isShaderMaterial ? 6 : 1.05); } // une matière animée peut sortir de son modèle
      const n = l.n, a = l.m.instanceMatrix.array, ombre = l.m.castShadow; if (cls.length < n) cls = new Uint8Array(n * 2); let hors = 0;
      for (let i = 0; i < n; i++) {
        const o = i * 16 + 12, x = a[o], y = a[o + 1], z = a[o + 2], r = l.R * l.own[i].k, dx = x - C.x, dy = y - C.y, dz = z - C.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), m = r + 1.4 + d * 0.075; let v = 2;
        if (!l.max || d < l.max + r) {
          let e = true, w = eau !== null; const y2 = w ? 2 * eau - y : 0; for (let k = 0; k < 16 && (e || w); k += 4) { const g = PL[k] * x + PL[k + 2] * z + PL[k + 3]; if (e && g + PL[k + 1] * y < -m) e = false; if (w && g + PL[k + 1] * y2 < -m) w = false; } if (e || w) v = 0;
          else if (ombre) { const tx = x - T.x, ty = y - T.y, tz = z - T.z, s = SH + r + 2; if (Math.abs(tx * SR.x + ty * SR.y + tz * SR.z) < s && Math.abs(tx * SU.x + ty * SU.y + tz * SU.z) < s) { const L = Math.max(0, y + r - pied) / SO.y; v = 1; for (let k = 0; k < 16; k += 4) { const g = PL[k] * x + PL[k + 1] * y + PL[k + 2] * z + PL[k + 3]; if (Math.max(g, g - L * (PL[k] * SO.x + PL[k + 1] * SO.y + PL[k + 2] * SO.z)) < -m) { v = 2; break; } } } }
        }
        cls[i] = v; if (v) hors++;
      }
      l.nv = hors ? separe(l, 0, 0) : n; l.ns = ombre && l.nv < n ? separe(l, l.nv, 1) : l.nv; l.m.count = l.ns; l.m.visible = l.ns > 0 || !l.seen;
    }
    let cur = null; const sink = (l, x, y, z, ry, sx, sy, sz, rx, rz, c) => { A9[0] = x; A9[1] = y; A9[2] = z; A9[3] = ry; A9[4] = sx; A9[5] = sy; A9[6] = sz; A9[7] = rx; A9[8] = rz; let q = parts.get(cur.id); if (!q) parts.set(cur.id, q = []); q.push(piece(l, A9, c || WHITE)); }, A9 = new Array(9), WHITE = new T3.Color(1, 1, 1);
    const showS = (s, lod) => { if (s.dead) return; cur = s; if (api.dress) api.dress(s, lod, sink); const a = looks[s.kind]; if (!a) return; for (const l of a) if (l.lod & lod && (!l.when || l.when(s))) { let q = parts.get(s.id); if (!q) parts.set(s.id, q = []); q.push(add(l, s)); } }, dropS = (s) => { const q = parts.get(s.id); if (!q) return; const keep = []; for (const p of q) if (p.l) drop(p); else keep.push(p); if (keep.length) parts.set(s.id, keep); else parts.delete(s.id); };
    function set(c, lod) { const was = on.get(c); if (was === lod) return; if (was) for (const s of c.own) dropS(s); if (lod) { I.grow(c); for (const s of c.own) showS(s, lod); on.set(c, lod); } else on.delete(c); }
    const api = {
      portee(a, b) { if (a === near && b === far) return; near = a; far = b; key = ''; }, // distances changées en jeu : les parcelles sont revues au prochain passage
      look, kit, piece, drop, dress: null, fix(id, o) { o.updateMatrix(); o.matrixAutoUpdate = false; if (!parts.has(id)) parts.set(id, []); parts.get(id).push({ o, m0: o.matrix.clone() }); return o; },
      stream(x, z, ms) { // lod 2 = près, 1 = loin
        if (tidy < 9 && ++tidy === 9) { tidy = 0; for (const l of kits) if (!l.n && l.seen) l.m.visible = false; }
        const end = performance.now() + ms, ci = I.cc(x), cj = I.cc(z), k = ci + ',' + cj; if (k !== key) { key = k; const R = Math.ceil(far / I.CW), keep = new Set(); queue.length = 0; for (let j = Math.max(0, cj - R); j <= Math.min(I.NC - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(I.NC - 1, ci + R); i++) { const d = HO.hyp(i - ci, j - cj) * I.CW; if (d > far) continue; const c = I.chunk(i, j), w = d <= near ? 2 : d <= near + 30 && on.get(c) === 2 ? 2 : 1; keep.add(c); if (on.get(c) !== w) queue.push([d, c, w]); } for (const c of [...on.keys()]) if (!keep.has(c)) set(c, 0); queue.sort((a, b) => b[0] - a[0]); }
        while (queue.length && (performance.now() < end || queue[queue.length - 1][0] < near * 0.6)) { const [, c, w] = queue.pop(); set(c, w); } return !queue.length;
      },
      pose(id, m) { const q = parts.get(id); if (q) for (const p of q) write(p, D.multiplyMatrices(m, p.m0)); }, hide(id) { const q = parts.get(id); if (q) for (const p of q) write(p, ZERO); },
      revive(s) { const lod = on.get(s.c), q = parts.get(s.id); if (q) for (const p of q) write(p, p.m0); if (lod && !(q && q.some((p) => p.l))) showS(s, lod); }, reset() { for (const c of [...on.keys()]) { const w = on.get(c); set(c, 0); set(c, w); } for (const q of parts.values()) for (const p of q) if (p.o) write(p, p.m0); },
      // C = caméra, T = centre de la carte d'ombre (demi-côté SH), so = direction du soleil, eau = hauteur du miroir s'il est allumé
      voir(cam, T, so, SH, eau) {
        const C = cam.position, e = cam.projectionMatrix.elements, w = cam.matrixWorld.elements; let neuf = ref[15] !== (eau === null ? 1 : 2) || Math.abs(C.x - ref[0]) + Math.abs(C.y - ref[1]) + Math.abs(C.z - ref[2]) > 1.2 || Math.abs(T.x - ref[12]) + Math.abs(T.y - ref[13]) + Math.abs(T.z - ref[14]) > 1.6 || w[8] * ref[3] + w[9] * ref[4] + w[10] * ref[5] < 0.99863 || w[4] * ref[6] + w[5] * ref[7] + w[6] * ref[8] < 0.99863 || Math.abs(e[0] / ref[9] - 1) > 0.01 || Math.abs(e[5] / ref[10] - 1) > 0.01 || Math.abs(e[8] + e[9] - ref[11]) > 0.02;
        if (neuf) { ref[0] = C.x; ref[1] = C.y; ref[2] = C.z; for (let k = 0; k < 3; k++) { ref[3 + k] = w[8 + k]; ref[6 + k] = w[4 + k]; } ref[9] = e[0]; ref[10] = e[5]; ref[11] = e[8] + e[9]; ref[12] = T.x; ref[13] = T.y; ref[14] = T.z; ref[15] = eau === null ? 1 : 2; FR.setFromProjectionMatrix(MV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (let k = 0; k < 4; k++) { const p = FR.planes[k]; PL[k * 4] = p.normal.x; PL[k * 4 + 1] = p.normal.y; PL[k * 4 + 2] = p.normal.z; PL[k * 4 + 3] = p.constant; } SO.copy(so); SR.set(0, 1, 0).cross(so).normalize(); SU.copy(so).cross(SR); }
        for (const l of tous) if (l.n && (neuf || l.nv < 0)) trie(l, C, T, eau, T.y - 14, SH);
      },
      write, count: () => parts.size, far: () => on.size,
    }; return api;
  };
})(window.HO);
