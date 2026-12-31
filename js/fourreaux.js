// Étuis : où et comment chaque arme se porte. Tout est décrit dans le corps au repos (x vers sa gauche, y haut, z devant, en mètres),
// puis fixé à un os : l'arme rangée suit ce corps au millimètre, sans retard.
(function (HO) {
  const T3 = window.THREE, S = Math.sin, C = Math.cos, PI = Math.PI, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, V = (x, y, z) => new T3.Vector3(x, y, z);
  // Matières du harnais : une seule matière de rendu, chaque sommet dit de quoi il est fait
  const CUIR = 0, ACIER = 1, BRONZE = 2, LUM = 3, GRAPHITE = 4, FIL = 5, TITANE = 6, LAQUE = 7;
  const PLAN = -0.3535; // face arrière du berceau posé sur les deux réservoirs du propulseur
  const DOS = [0, 0, 0.115]; // armure : le propulseur est avalé, le berceau se rapproche d'autant du dos

  const LAME = [0.2, 1.3, -0.2], rentre = (y) => y + LAME[2] * clamp((y - LAME[0]) / (LAME[1] - LAME[0]), 0, 1); // Brise-Monde : la lame rentre d'une main, l'étui reste au-dessus des mollets

  // os : os porteur ; r, l : p origine de l'arme, y direction de la lame, z normale ; pr : point saisi par la main ; tire, sort : course et sens pour quitter l'étui
  // pend : [y, z, angle] de la charnière à la ceinture, le fourreau se couche le long de la jambe quand le corps s'allonge (vol, nage, chute, roulade)
  // bout : [x, y] des extrémités qui dépassent des boîtes, pour ne pas les planter dans le sol en roulant
  // plie : hampe télescopique [y qui ne bouge pas, y qui suit, course] ; arm : décalage sous l'armure ; ecart : bras tenus plus loin des hanches ; repose : point du fourreau où la main se pose à l'arrêt (marche : et en marchant) ; boites : volumes que l'écharpe contourne
  HO.ETUI = [
    { os: 'chest', r: { p: [-0.2, 1.55, -0.384], y: [0.616, -0.788, 0], z: [0, 0, 1] }, pr: [0, -0.04, 0], tire: 0.22, sort: [0, -1, -0.35], arm: DOS, plie: [LAME], bout: [[0, -0.28]], boites: [[-0.08, 0.08, 0.1, 1.2, -0.02, 0.032]] },
    { os: 'chest', r: { p: [0.07, 1.0, -0.3865], y: [-0.574, 0.819, 0], z: [0, 0, 1] }, pr: [0, 0.45, 0], tire: 0.1, sort: [0, 0.2, -1], arm: [0, 0, 0.085], plie: [[0.45, 0.97, -0.36]], boites: [[-0.03, 0.03, -0.5, 0.6, -0.03, 0.03], [-0.33, 0.33, 0.58, 0.9, -0.16, 0.16]] },
    { os: 'chest', l: { p: [0.092, 1.377, -0.4], y: [-0.643, 0.766, 0], z: [0, 0, 1] }, pr: [0.035, -0.2, 0], tire: 0.08, sort: [0, 0, -1], arm: DOS, bout: [[-0.24, 0.89], [-0.24, -0.89]], boites: [[-0.17, -0.07, -0.29, 0.3, -0.045, 0.045], [-0.03, 0.08, -0.5, 0.5, -0.03, 0.03]] },
    { os: 'chest', r: { p: [0.22, 0.93, -0.3825], y: [-0.53, 0.848, 0], z: [0, 0, 1] }, pr: [0, 0.6, 0], tire: 0.1, sort: [0, 0.2, -1], arm: DOS, plie: [[-0.22, -0.84, 0.6], [0.76, 1.12, -0.34]], bout: [[0, 1.48], [0, -0.48]], boites: [[-0.03, 0.03, -0.45, 0.85, -0.03, 0.03]] },
    { os: 'hips', r: { p: [0.268, 1.04, 0.06], y: [0.14, -0.55, -0.85], z: [-1, 0, 0] }, l: { p: [-0.268, 1.04, 0.06], y: [-0.14, -0.55, -0.85], z: [-1, 0, 0] }, pr: [0, 0, 0], tire: 0.24, sort: [0, -1, 0], arm: [0.035, 0.01, 0.01], ecart: [0.42, 0.42], repose: 0.17, bout: [[0.17, 0.87]], pend: [0.998, 0.05, -0.72] },
    { os: 'chest', r: { p: [-0.006, 0.817, -0.383], y: [-0.309, 0.951, 0], z: [0, 0, 1] }, pr: [0, 0.55, 0], tire: 0.1, sort: [0, 0.2, -1], arm: DOS, plie: [[-0.13, -0.61, 0.46], [0.69, 1.1, -0.32]], boites: [[-0.03, 0.03, -0.3, 0.95, -0.03, 0.03], [0, 0.8, 0.75, 0.97, -0.02, 0.02]] },
    { os: 'chest', r: { p: [0.165, 1.051, -0.386], y: [-0.574, 0.819, 0], z: [0, 0, 1] }, pr: [0, 0.4, 0], tire: 0.1, sort: [0, 0.2, -1], arm: DOS, plie: [[0.43, 0.67, -0.25]], boites: [[-0.03, 0.03, -0.4, 0.45, -0.03, 0.03], [-0.3, 0.3, 0.42, 0.92, -0.04, 0.04]] },
    { os: 'hips', r: { p: [0.268, 1.04, 0.06], y: [0.1, -0.4, -0.91], z: [-1, 0, 0] }, pr: [0, -0.03, 0], tire: 0.3, sort: [0, -1, 0], arm: [0.035, 0.01, 0.01], ecart: [0, 0.3], repose: 0.18, marche: 1, bout: [[-0.075, 1.19], [0, -0.27]], pend: [0.998, 0.05, -0.45] },
    { worn: 1, ecart: [0.42, 0.42] },
    { os: 'hips', r: { p: [-0.03, 1.0, -0.178], y: [0.96, -0.28, 0], z: [0, 0, 1] }, pr: [0, -0.1, 0], tire: 0.08, sort: [0, -1, 0], arm: [0, 0, -0.03], plie: [[0.2, 0.4, -0.16], [-0.02, -0.17, 0.05]], ecart: [0.22, 0.22], boites: [[-0.04, 0.04, -0.2, 0.3, -0.035, 0.045]] },
    { worn: 1, fore: 1, ecart: [0.36, 0] },
    { os: 'chest', r: { p: [-0.13, 1.3, -0.38], y: [-0.174, 0.985, 0], z: [0, 0, 1] }, l: { p: [0.13, 1.3, -0.425], y: [0.174, 0.985, 0], z: [0, 0, 1] }, pr: [-0.225, 0, 0], tire: 0.05, sort: [-0.3, 0, -1], arm: DOS, boites: [[-0.3, 0.3, -0.3, 0.3, -0.03, 0.03]] }];

  // Repère de l'arme rangée, relatif à l'os ; k : part de l'armure déjà posée
  HO.repere = (e, m, out) => { const y = V(...m.y).normalize(), z = V(...m.z), x = V(0, 0, 0).crossVectors(y, z).normalize(); z.crossVectors(x, y); (out.q = out.q || new T3.Quaternion()).setFromRotationMatrix(new T3.Matrix4().makeBasis(x, y, z)); out.p0 = V(...m.p); const s = Math.sign(m.p[0]) || 1; out.d = V(...(e.arm || [0, 0, 0])); if (e.os === 'hips') out.d.x *= s; return out; };

  // ---------------------------------------------------------------- Atelier : assemble des pièces dans une seule géométrie
  function atelier() {
    const P = [], N = [], U = [], M = [], base = new T3.Matrix4(), o = new T3.Object3D(), m4 = new T3.Matrix4();
    const A = { base, put(g, id, x, y, z, rx, ry, rz) { o.position.set(x || 0, y || 0, z || 0); o.rotation.set(rx || 0, ry || 0, rz || 0); o.updateMatrix(); return A.pose(g, id, o.matrix); },
      pose(g, id, m) { if (g.index) g = g.toNonIndexed(); g.applyMatrix4(m4.multiplyMatrices(base, m || m4.identity())); const p = g.attributes.position.array, n = g.attributes.normal.array; for (let i = 0; i < p.length; i += 3) { P.push(p[i], p[i + 1], p[i + 2]); N.push(n[i], n[i + 1], n[i + 2]); M.push(id); const t = i - (i % 9), ax = Math.abs(n[t]), ay = Math.abs(n[t + 1]), az = Math.abs(n[t + 2]); if (ay >= ax && ay >= az) U.push(p[i], p[i + 2]); else if (ax >= az) U.push(p[i + 2], p[i + 1]); else U.push(p[i], p[i + 1]); } g.dispose(); return A; },
      fin() { const g = new T3.BufferGeometry(), at = (n, a, k) => g.setAttribute(n, new T3.Float32BufferAttribute(a, k)); at('position', P, 3); at('normal', N, 3); at('uv', U, 2); at('aM', M, 1); at('aO', new Float32Array(M.length).fill(1), 1); return g; } }; return A;
  }
  const maille = (rows, limit) => { const P = []; for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < rows[j].length - 1; i++) { const a = rows[j][i], b = rows[j][i + 1], c = rows[j + 1][i + 1], d = rows[j + 1][i]; P.push(...a, ...b, ...c, ...a, ...c, ...d); } const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); return HO.smooth(g, limit === undefined ? 0.7 : limit); };
  // Gaine : section arrondie le long de y. f(y) → [centre x, demi-largeur, demi-épaisseur]
  function gaine(ys, f, n, e) { const rows = ys.map((y, j) => { const [x, w, t] = f(y); return Array.from({ length: n + 1 }, (_, i) => { const a = i / n * PI * 2, s = S(a), c = C(a), q = 2 / (e || 2.6); return [x + w * Math.sign(c) * Math.pow(Math.abs(c), q), y, -t * Math.sign(s) * Math.pow(Math.abs(s), q)]; }); }); const bout = (r, y) => { const m = [0, 0, 0]; r.slice(1).forEach((p) => p.forEach((v, i) => { m[i] += v / (r.length - 1); })); m[1] = y; return r.map(() => m); }; return maille([bout(rows[0], ys[0]), ...rows, bout(rows[rows.length - 1], ys[ys.length - 1])], 0.55); }
  // Ruban de cuir : section plate le long d'une courbe ; n : normale au ruban
  function ruban(pts, nor, w, e, seg) { const cu = new T3.CatmullRomCurve3(pts.map((p) => V(...p))), k = seg || 14, rows = []; for (let i = 0; i <= k; i++) { const p = cu.getPoint(i / k), t = cu.getTangent(i / k), n = V(...(typeof nor === 'function' ? nor(i / k) : nor)); n.addScaledVector(t, -n.dot(t)).normalize(); const b = V(0, 0, 0).crossVectors(t, n); rows.push([[1, 1], [-1, 1], [-1, -1], [1, -1], [1, 1]].map(([x, y]) => p.clone().addScaledVector(b, x * w / 2).addScaledVector(n, y * e / 2).toArray())); } const c = (r) => { const m = [0, 1, 2].map((i) => (r[0][i] + r[2][i]) / 2); return r.map(() => m); }; return maille([c(rows[0]), ...rows, c(rows[k])], 0.85); }
  const suite = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));

  // ---------------------------------------------------------------- Pièces communes
  function outils(A) {
    const K = HO.kit, slab = (w, h, d, r, b) => K.slab(w, h, d, r, b, 2), lathe = K.lathe, tube = (p, r, n) => K.tube(p, r, n || 14);
    const rivet = (x, y, z, r, id, rx, ry) => A.put(lathe([[0.0001, 0], [r, 0], [r, r * 0.35], [r * 0.7, r * 0.62], [0.0001, r * 0.7]], 10), id === undefined ? BRONZE : id, x, y, z, rx === undefined ? -PI / 2 : rx, ry || 0);
    const point = (x, y, z, rz, rx) => A.put(new T3.BoxGeometry(0.0062, 0.0016, 0.0016), FIL, x, y, z, rx || 0, 0, rz || 0);
    const anneau = (r, y, h, e, id, x, z) => A.put(lathe([[r, -h / 2], [r + e, -h / 2 + e * 0.4], [r + e, h / 2 - e * 0.4], [r, h / 2]], 22), id, x || 0, y, z || 0);
    // Pince de hampe : mâchoire d'acier doublée de cuir, ouverte vers l'arrière ; zb : plan sur lequel elle est vissée
    const pince = (x, y, r, zb, arm) => { const R = r + 0.0065; A.put(new T3.TorusGeometry(r + 0.0032, 0.0032, 6, 18, 4.3).scale(1, 1, 4.2).rotateX(PI / 2).rotateY(-0.58 + PI), arm ? TITANE : CUIR, x, y, 0); A.put(new T3.TorusGeometry(R, 0.0045, 8, 20, 4.0).scale(1, 1, 2.4).rotateX(PI / 2).rotateY(-0.43 + PI), arm ? GRAPHITE : ACIER, x, y, 0); A.put(slab(0.034, 0.03, Math.max(0.006, zb - R + 0.004), 0.006, 0.002), arm ? GRAPHITE : ACIER, x, y, (zb + R - 0.004) / 2); for (const s of [-1, 1]) { rivet(x + s * (R + 0.003), y, -0.001, 0.0055, arm ? LUM : BRONZE, 0, 0); A.put(new T3.CylinderGeometry(0.0042, 0.0042, 0.03, 8), arm ? GRAPHITE : BRONZE, x + s * (R + 0.002), y, 0); } };
    return { slab, lathe, tube, rivet, point, anneau, pince };
  }
  // Berceau dorsal : deux traverses sanglées aux réservoirs, une platine et son rail. y0, y1 : rail le long de l'arme
  function berceau(A, O, arm, W, z, y0, y1, xr) {
    const { slab, rivet, point, anneau, lathe } = O; A.base.identity();
    if (arm) { // sous l'armure : une nervure sort de la colonne, entre les deux propulseurs
      A.put(slab(0.062, 0.25, 0.075, 0.02, 0.012), GRAPHITE, 0, 1.33, -0.187); A.put(slab(0.12, 0.05, 0.022, 0.014, 0.006), TITANE, 0, 1.405, -0.224); A.put(slab(0.12, 0.05, 0.022, 0.014, 0.006), TITANE, 0, 1.255, -0.224); for (const s of [-1, 1]) { A.put(slab(0.004, 0.2, 0.004, 0.0015, 0.001), LUM, s * 0.0312, 1.33, -0.205); for (const y of [1.255, 1.405]) rivet(s * 0.046, y, -0.2345, 0.006, GRAPHITE); }
    } else {
      for (const y of [1.429, 1.219]) { A.put(slab(0.272, 0.03, 0.013, 0.007, 0.003), ACIER, 0, y, PLAN + 0.006); for (const s of [-1, 1]) { anneau(0.0607, y, 0.03, 0.0042, CUIR, s * 0.115, -0.2803); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; if (C(a) > -0.75) for (const q of [-1, 1]) { const o = new T3.Matrix4().makeRotationY(a).setPosition(s * 0.115 + S(a) * 0.0651, y + q * 0.0105, -0.2803 + C(a) * 0.0651); A.pose(new T3.BoxGeometry(0.0075, 0.0015, 0.0014), FIL, o); } } rivet(s * 0.115, y, PLAN, 0.009); A.put(slab(0.03, 0.036, 0.006, 0.005, 0.0015), ACIER, s * 0.178, y, -0.281, 0, PI / 2); A.put(slab(0.018, 0.022, 0.008, 0.004, 0.0015), BRONZE, s * 0.1795, y, -0.281, 0, PI / 2); } }
      A.put(slab(0.1, 0.235, 0.01, 0.018, 0.003), CUIR, 0, 1.324, PLAN + 0.012); A.put(slab(0.062, 0.2, 0.012, 0.012, 0.003), ACIER, 0, 1.324, PLAN + 0.007); for (const s of [-1, 1]) for (let i = 0; i < 16; i++) point(s * 0.043, 1.324 + (i - 7.5) * 0.0135, PLAN + 0.0065, PI / 2);
    }
    A.base.copy(W); if (y1 > y0) { A.put(slab(0.03, y1 - y0, 0.012, 0.008, 0.003), arm ? GRAPHITE : ACIER, xr || 0, (y0 + y1) / 2, z - 0.004); A.put(slab(0.011, y1 - y0 - 0.03, 0.003, 0.004, 0.001), arm ? LUM : CUIR, xr || 0, (y0 + y1) / 2, z - 0.0108); for (const y of [y0 + 0.014, y1 - 0.014]) rivet(xr || 0, y, z - 0.01, 0.006, arm ? TITANE : BRONZE); }
  }
  // Fourreau fermé pour une lame de hanche ; ax(y) : milieu de la lame, w demi-largeur, t demi-épaisseur
  function fourreau(A, O, arm, y0, y1, ax, w, t, n) {
    const f = (e, d) => (y) => { const k = clamp((y - y1 + 0.09) / 0.09, 0, 1); return [ax(y), (w + e) * (1 - 0.45 * k * k), (t + d) * (1 - 0.25 * k * k)]; }, co = arm ? GRAPHITE : LAQUE, me = arm ? TITANE : BRONZE;
    A.pose(gaine(suite(y0, y1, n), f(0, 0), 14), co); A.pose(gaine([y0 - 0.006, y0 - 0.004, y0 + 0.028, y0 + 0.032], f(0.0045, 0.0045), 14), me); A.pose(gaine([y0 + 0.032, y0 + 0.04, y0 + 0.044], f(0.0025, 0.0025), 14), arm ? LUM : CUIR); A.pose(gaine(suite(y1 - 0.1, y1 + 0.006, 6), f(0.0035, 0.0035), 14), me); A.pose(gaine([y1 - 0.112, y1 - 0.108, y1 - 0.103, y1 - 0.1], f(0.005, 0.005), 14), arm ? LUM : BRONZE);
    if (!arm) for (const s of [-1, 1]) for (let y = y0 + 0.055; y < y1 - 0.12; y += 0.0125) O.point(ax(y) + (w - 0.007) * 1, y, s * (t * 0.86 + 0.0006), PI / 2 - (ax(y + 0.01) - ax(y - 0.01)) / 0.02);
  }

  // ---------------------------------------------------------------- Un étui par arme. W : repère de l'arme rangée (celui de droite, puis de gauche)
  const MONTE = {
    0(A, O, arm, W) { // fourreau ouvert : la lame repose sur un dos de cuir, trois griffes la tiennent, la pointe entre dans un bout de bronze
      const z = PLAN + 0.384; berceau(A, O, arm, W, z, 0.13, 0.66); const wd = (y) => 0.074 * Math.pow(clamp(1 - Math.pow(clamp((y - 0.95) / 0.5, 0, 1), 2), 0, 1), 0.6) - 0.012 * clamp((0.24 - y) / 0.09, 0, 1), ys = suite(0.15, 1.4, 30), H = rentre;
      A.pose(maille([ys.map((y) => [wd(y), H(y), 0.0235]), ys.map((y) => [wd(y), H(y), 0.0145]), ys.map((y) => [0, H(y), 0.0125]), ys.map((y) => [-wd(y), H(y), 0.0145]), ys.map((y) => [-wd(y), H(y), 0.0235]), ys.map((y) => [0, H(y), 0.0235]), ys.map((y) => [wd(y), H(y), 0.0235])], 0.75), arm ? GRAPHITE : CUIR); const bord = [...ys.map((y) => [wd(y), H(y), 0.0185]), ...ys.slice().reverse().map((y) => [-wd(y), H(y), 0.0185])]; A.pose(O.tube([...bord, bord[0]], 0.0052, 130), arm ? TITANE : BRONZE);
      if (!arm) for (const s of [-1, 1]) for (let y = 0.17; y < 1.2; y += 0.0165) O.point(s * (wd(y) - 0.0105), H(y), 0.0136, PI / 2 + s * (wd(y + 0.01) - wd(y - 0.01)) * -50);
      for (const u of [0.225, 0.6, 0.98]) { const w = wd(u), y = H(u); A.put(O.slab(w * 2 + 0.018, 0.03, 0.006, 0.006, 0.002), arm ? TITANE : ACIER, 0, y, 0.0255); for (const s of [-1, 1]) { A.pose(maille([...Array(9)].map((_, i) => { const a = i / 8 * 2.55, cx = s * (w + 0.0005 - 0.004), r = 0.0165; const px = cx + s * r * S(a) * 0.72, pz = 0.0065 + r * C(a), nx = s * S(a), nz = C(a), h = 0.0115 * (1 - 0.35 * i / 8), e = 0.0028; return [[px + nx * e, y - h, pz + nz * e], [px + nx * e, y + h, pz + nz * e], [px - nx * e, y + h, pz - nz * e], [px - nx * e, y - h, pz - nz * e], [px + nx * e, y - h, pz + nz * e]]; }), 0.8), arm ? GRAPHITE : ACIER); O.rivet(s * (w + 0.0085), y, 0.007, 0.0062, arm ? LUM : BRONZE, 0, 0); } O.rivet(0, y, 0.0125, 0.0055, arm ? LUM : BRONZE); }
      A.pose(gaine([1.2, 1.205, 1.26, 1.31, 1.355, 1.385, 1.4], (y) => [0, Math.max(0.012, 0.0665 * Math.pow(clamp(1 - Math.pow((y - 1.13) / 0.285, 2), 0, 1), 0.55)) + 0.004, 0.0165 - 0.006 * (y - 1.2) / 0.2], 18, 2.2).translate(0, LAME[2], 0.003), arm ? TITANE : BRONZE); A.put(O.slab(0.02, 0.09, 0.004, 0.008, 0.001), arm ? LUM : CUIR, 0, 1.265 + LAME[2], -0.0135); },
    1(A, O, arm, W) { const z = PLAN + 0.3865; berceau(A, O, arm, W, z, 0.1, 0.4); for (const y of [0.14, 0.35]) O.pince(0, y, 0.0245, z - 0.01, arm); },
    2(A, O, arm, W) { // carquois dans l'arc : la corde passe d'un côté, le bois de l'autre
      const z = PLAN + 0.4, q = -0.12, zc = 0.003; berceau(A, O, arm, W, z, -0.2, 0.2, q); A.base.copy(W); const co = arm ? GRAPHITE : CUIR, me = arm ? TITANE : BRONZE;
      A.put(O.lathe([[0.0001, -0.285], [0.018, -0.283], [0.03, -0.27], [0.034, -0.24], [0.0405, 0.18], [0.043, 0.235], [0.0395, 0.237], [0.037, 0.18], [0.0001, 0.17]], 20), co, q, 0, zc); for (const [y, r] of [[-0.215, 0.0345], [-0.02, 0.0376], [0.225, 0.0423]]) O.anneau(r, y, y > 0.2 ? 0.026 : 0.02, 0.0042, me, q, zc); O.anneau(0.0408, 0.17, 0.007, 0.003, arm ? LUM : FIL, q, zc); if (!arm) for (let y = -0.195; y < 0.16; y += 0.0125) for (const a of [-0.32, 0.32]) O.point(q + S(a) * (0.0375 + y * 0.012), y, zc - C(a) * (0.0382 + y * 0.012), PI / 2);
      A.put(O.slab(0.034, 0.075, 0.016, 0.008, 0.003), co, q, -0.115, zc - 0.0385); A.put(O.slab(0.036, 0.028, 0.018, 0.006, 0.003), arm ? TITANE : LAQUE, q, -0.09, zc - 0.0385); O.rivet(q, -0.096, zc - 0.0475, 0.0045, me);
      for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.4, r = i ? 0.022 : 0, x = q + C(a) * r, zz = zc + S(a) * r, h = 0.335 + 0.018 * S(i * 2.4); A.put(new T3.CylinderGeometry(0.0033, 0.0033, h - 0.15, 6), arm ? TITANE : LAQUE, x, (h + 0.15) / 2, zz); A.put(new T3.CylinderGeometry(0.0045, 0.0045, 0.012, 6), LUM, x, h, zz); for (let j = 0; j < 3; j++) { const b = a + j * 2.094; A.put(new T3.BoxGeometry(0.0125, 0.05, 0.0011), j ? FIL : BRONZE, x + C(b) * 0.0085, h - 0.042, zz + S(b) * 0.0085, 0, -b); } }
      for (const s of [-1, 1]) { const y = s * 0.15; A.put(O.slab(0.115, 0.018, 0.009, 0.004, 0.002), arm ? GRAPHITE : ACIER, -0.03, y, 0.03); O.pince(0.0495, y, 0.0195, 0.034, arm); } },
    3(A, O, arm, W) { const z = PLAN + 0.3825; berceau(A, O, arm, W, z, 0.12, 0.58); for (const y of [0.17, 0.52]) O.pince(0, y, 0.0205, z - 0.01, arm); },
    4(A, O, arm, W) { W.forEach((w, i) => { const s = i ? -1 : 1, ax = (y) => { const q = (y - 0.1) / 0.74; return 0.16 * q * q + 0.007; }; A.base.copy(w); fourreau(A, O, arm, 0.142, 0.868, ax, 0.0385, 0.0125, 18); attaches(A, O, arm, w, s, [[0.19, 0.045], [0.36, -0.055]], ax, 0.0385); }); },
    5(A, O, arm, W) { const z = PLAN + 0.383; berceau(A, O, arm, W, z, 0.33, 0.77); for (const y of [0.375, 0.73]) O.pince(0, y, 0.021, z - 0.01, arm); },
    6(A, O, arm, W) { const z = PLAN + 0.386; berceau(A, O, arm, W, z, 0.04, 0.36); for (const y of [0.08, 0.31]) O.pince(0, y, 0.0235, z - 0.01, arm); },
    7(A, O, arm, W) { const ax = (y) => { const q = (y - 0.125) / 1.02; return -0.075 * q * q + 0.001; }; A.base.copy(W[0]); fourreau(A, O, arm, 0.128, 1.185, ax, 0.0245, 0.0135, 26); attaches(A, O, arm, W[0], 1, [[0.2, 0.05], [0.4, -0.05]], ax, 0.0245); A.base.copy(W[0]); if (!arm) for (let i = 0; i < 7; i++) A.put(new T3.TorusGeometry(1, 0.0022, 5, 18).scale(ax(0.29) + 0.0275, 0.0165, 1).rotateX(PI / 2), FIL, ax(0.29), 0.265 + i * 0.0052, 0); },
    9(A, O, arm, W) { // deux passants de cuir au creux des reins
      if (!arm) ceinture(A, O); A.base.copy(W); const zb = 0.03; A.put(O.slab(0.075, 0.33, 0.012, 0.02, 0.003), arm ? GRAPHITE : CUIR, 0, 0.0, zb); if (!arm) for (const s of [-1, 1]) for (let i = 0; i < 23; i++) O.point(s * 0.031, (i - 11) * 0.0135, zb - 0.0065, PI / 2); for (const y of [-0.13, 0.12]) { O.anneau(0.0222, y, 0.03, 0.005, arm ? TITANE : CUIR); A.put(O.slab(0.05, 0.026, 0.012, 0.006, 0.002), arm ? TITANE : ACIER, 0, y, zb - 0.006); O.rivet(0.0305, y, zb - 0.007, 0.006, arm ? LUM : BRONZE); O.rivet(-0.0305, y, zb - 0.007, 0.006, arm ? LUM : BRONZE); } },
    11(A, O, arm, W) { berceau(A, O, arm, W[0], 0, 0, 0); W.forEach((w, i) => { const z = i ? PLAN + 0.425 : PLAN + 0.38; A.base.copy(w); A.put(O.slab(0.05, 0.17, 0.012, 0.012, 0.003), arm ? GRAPHITE : ACIER, 0, 0, z - 0.005); for (const y of [-0.055, 0.055]) { O.pince(0, y, 0.0175, z - 0.008, arm); if (i) for (const s of [-1, 1]) A.put(new T3.CylinderGeometry(0.0055, 0.007, z - 0.02, 8).rotateX(PI / 2), arm ? GRAPHITE : BRONZE, s * 0.013, y, (z + 0.02) / 2); } }); },
  };
  // Ceinturon : il suit le tour de taille du pilote, mesuré sur son manteau (rayon tous les 15°, du dos au nombril)
  const TAILLE = [0.137, 0.147, 0.162, 0.18, 0.196, 0.206, 0.215, 0.22, 0.22, 0.217, 0.205, 0.194, 0.19], tour = (a) => { const q = Math.abs(a) / PI * 12, i = Math.min(11, Math.floor(q)); return mix(TAILLE[12 - i], TAILLE[11 - i], q - i) + 0.003; }; // a : 0 devant, ±PI dans le dos
  function ceinture(A, O) {
    A.base.identity(); const Y = 1.0, n = 64, pt = (i, y, e) => { const a = i / n * PI * 2 - PI, r = tour(a) + e; return [S(a) * r, y, C(a) * r]; }, I = suite(0, n, n), h = 0.018; A.pose(maille([I.map((i) => pt(i, Y - h, 0)), I.map((i) => pt(i, Y - h, 0.0045)), I.map((i) => pt(i, Y + h, 0.0045)), I.map((i) => pt(i, Y + h, 0))], 0.6), CUIR);
    for (let i = 0; i < 96; i++) for (const y of [-0.0135, 0.0135]) { const a = (i + 0.5) / 96 * PI * 2 - PI, r = tour(a) + 0.0047; A.put(new T3.BoxGeometry(0.0065, 0.0015, 0.0014), FIL, S(a) * r, Y + y, C(a) * r, 0, a); }
    const z = tour(0) + 0.006; for (const x of [-0.024, 0.024]) A.put(O.slab(0.007, 0.05, 0.007, 0.003, 0.002), BRONZE, x, Y, z); for (const y of [-0.0225, 0.0225]) A.put(O.slab(0.054, 0.007, 0.007, 0.003, 0.002), BRONZE, 0, Y + y, z); A.put(O.slab(0.03, 0.005, 0.005, 0.002, 0.001), ACIER, 0.01, Y, z + 0.003); A.put(O.slab(0.012, 0.044, 0.006, 0.003, 0.002), CUIR, 0.05, Y, tour(0.27) + 0.002, 0, 0.27);
  }
  // Bélières : deux sangles de la ceinture au fourreau, avec leur boucle
  function attaches(A, O, arm, w, s, L, ax, hw) {
    for (const [y, dz] of L) { const p = V(ax(y) + hw * 0.6, y, 0).applyMatrix4(w); A.base.identity(); const an = Math.atan2(1, p.z * 1.6 + dz * 2), rt = tour(an) + 0.006, h = arm ? [s * 0.2, 1.0, p.z * 0.35 + dz * 0.5 + 0.01] : [s * S(an) * rt, 0.998, C(an) * rt], m = [mix(h[0], p.x, 0.6) + s * 0.012, mix(h[1], p.y, 0.45) + 0.012, mix(h[2], p.z, 0.5)]; A.pose(ruban([h, m, [p.x + s * 0.004, p.y + 0.004, p.z]], [s, 0.35, 0], 0.024, 0.0045, 10), arm ? GRAPHITE : CUIR); A.put(O.slab(0.03, 0.03, 0.007, 0.006, 0.002), arm ? TITANE : BRONZE, h[0], h[1], h[2], 0, arm ? PI / 2 : s * an);
      A.base.copy(w); const c = (e2) => (yy) => [ax(yy), hw + e2, 0.0135 + e2 + 0.002]; A.pose(gaine([y - 0.012, y - 0.01, y + 0.01, y + 0.012], c(0.004), 14), arm ? TITANE : CUIR); O.rivet(ax(y), y, -0.0195, 0.0065, arm ? LUM : BRONZE); }
  }

  // Géométrie de l'étui k, dans le repère de l'os
  HO.etui = function (k, arm, rest) {
    const e = HO.ETUI[k], f = MONTE[k]; if (!f) return null; const A = atelier(), W = ['r', 'l'].filter((s) => e[s]).map((s) => { const r = HO.repere(e, e[s], {}); return new T3.Matrix4().compose(arm ? r.p0.clone().add(r.d) : r.p0, r.q, V(1, 1, 1)); });
    f(A, outils(A), !!arm, k === 4 || k === 7 || k === 11 ? W : W[0]); const g = A.fin(); return g.translate(-rest[e.os].x, -rest[e.os].y, -rest[e.os].z);
  };
  HO.ceinturon = function (os, rest) { const A = atelier(); ceinture(A, outils(A)); return A.fin().translate(-rest[os].x, -rest[os].y, -rest[os].z); };
  // La matière du harnais. u : couleurs de l'armure ; col : lueur de l'arme ; n : part de nanites (0 cuir et acier, 1 graphite) ; cote : version dessinée
  HO.harnais = function (u, col, n, cote) {
    return HO.kit.mat('harnais', { roughness: 0.6, metalness: 0, side: T3.DoubleSide, clearcoat: 0.12, clearcoatRoughness: 0.5 }, { uniforms: { kC: col, uA: u.uA, uB: u.uB, uC: u.uC, uL: u.uL, uN: n, uS: { value: cote } }, vPars: 'attribute float aM;flat varying float vM;', vPos: 'vM=aM;', pars: 'flat varying float vM;uniform vec3 kC,uA,uB,uC,uL;uniform float uN,uS;',
      couleur: `float id=floor(vM+.5),nc=hh3(floor(P*230.)+.5)*.45+nn3(P*19.)*.55,nt=nc-(uN*1.1-.05);if(nt*uS<0.)discard;float gr=nn3(P*430.)*.6+nn3(P*900.)*.4,br=nn3(vec3(P.x*60.,P.y*700.,P.z*60.)),ro=.5,me=1.,re=0.;vec3 ca;
        if(id<.5){ca=vec3(.052,.0235,.0125)*mix(.6,1.5,N1)*(.75+.45*gr);ro=mix(.45,.8,N1);me=0.;re=gr*.00045+N1*.003;}
        else if(id<1.5){ca=vec3(.115,.13,.15)*mix(.45,1.3,N1)+.1*smoothstep(.7,.82,br)*smoothstep(.45,.7,N1);ro=mix(.26,.52,N1);re=N2*.0007;}
        else if(id<2.5){ca=vec3(.27,.145,.04)*mix(.4,1.25,N1);ro=mix(.22,.5,N1);re=N2*.0007;}
        else if(id<3.5){ca=vec3(.01);ro=.25;me=0.;}
        else if(id<4.5){ca=mix(vec3(.034,.036,.04),uC,.35)*mix(.7,1.2,N1)*(.8+.4*br);ro=.42;}
        else if(id<5.5){ca=vec3(.34,.25,.13)*mix(.7,1.2,N1);ro=.95;me=0.;}
        else if(id<6.5){ca=uA*mix(.72,1.08,N1)*(.85+.3*br);ro=.42;}
        else{ca=vec3(.021,.0125,.0105)*mix(.6,1.6,N1);ro=mix(.24,.42,N1);me=0.;re=gr*.0002;}
        diffuseColor.rgb=ca;`,
      rugo: 'roughnessFactor=ro;', metal: 'metalnessFactor=me;', relief: 'normal=bumpN(normal,-vViewPosition,re);',
      emis: 'if(id>2.5&&id<3.5)totalEmissiveRadiance+=uS>0.?kC*1.1:uL*1.6;if(uN>0.&&uN<1.)totalEmissiveRadiance+=uL*smoothstep(.07,0.,abs(nt))*1.4;' }, 0.3);
  };
})(window.HO);
