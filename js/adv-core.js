// Règles de l'aventure, sans affichage : île, collisions, ennemis, quête. Testé par tests/adv.js.
(function (HO) {
  const clamp = HO.clamp = (x, a, b) => Math.max(a, Math.min(b, x)); HO.mod = (a, n) => ((a % n) + n) % n;
  const hyp = Math.hypot, WATER = 1.2;
  const ease = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
  const rng = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const hash = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = ease(0, 1, x - i), b = ease(0, 1, y - j); return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b); };
  const fbm = (x, y) => vn(x, y) * 0.5 + vn(x * 2.1 + 7, y * 2.1) * 0.27 + vn(x * 4.3, y * 4.3 + 3) * 0.15 + vn(x * 9, y * 9) * 0.08;

  // ---- Lieux et chemins [x, z, hauteur, rayon plat]
  const PLACE = HO.PLACES = { camp: [0, 62, 4.5, 13], ruines: [-60, 6, 7, 15], poste: [62, 2, 8, 15], temple: [0, -66, 14, 21], dock: [64, 56, 5.5, 7] };
  HO.PLACE_NAMES = { camp: 'Camp du naufrage', ruines: 'Cercle des monolithes', poste: 'Avant-poste des sentinelles', temple: 'Temple du Phare', dock: 'Îlots suspendus' };
  const ROADS = HO.ROADS = [
    [[0, 62, 4.5], [-22, 42, 4.2], [-36, 18, 4.6], [-60, 6, 7]], [[0, 62, 4.5], [30, 48, 4.4], [42, 20, 4.4], [62, 2, 8]],
    [[0, 62, 4.5], [34, 64, 5], [64, 56, 5.5]], [[-36, 18, 4.6], [-26, -18, 5.5], [0, -40, 9], [0, -66, 14]], [[42, 20, 4.4], [32, -14, 5], [0, -40, 9]]];
  const edge = (x, z) => { const a = Math.atan2(z, x); return 106 + 7 * Math.sin(a * 3 + 1) + 4 * Math.sin(a * 7) + 2 * Math.sin(a * 13 + 2); };
  function onRoad(x, z) { // distance au chemin le plus proche, et sa hauteur
    let best = 1e9, h = 0;
    for (const r of ROADS) for (let i = 0; i < r.length - 1; i++) {
      const a = r[i], b = r[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1), d = hyp(x - a[0] - dx * t, z - a[1] - dz * t);
      if (d < best) { best = d; h = mix(a[2], b[2], t); }
    }
    return [best, h];
  }
  function shape(x, z) {
    let h = 3.6 + 6 * (fbm(x * 0.02 + 5, z * 0.02 + 9) - 0.3) + 0.8 * fbm(x * 0.12, z * 0.12);
    for (const [bx, bz, r, k] of [[-50, -58, 24, 27], [48, -58, 21, 19], [-76, 52, 17, 11], [30, 86, 11, 6], [-88, -18, 13, 10], [92, -26, 12, 9]]) { const d = hyp(x - bx, z - bz) / r; h += k * Math.exp(-d * d) * (0.75 + 0.5 * fbm(x * 0.09, z * 0.09)); }
    h = mix(-3.2, h, ease(11, 27, hyp(x - 3, (z - 14) * 1.05) + 4 * (vn(x * 0.09, z * 0.09) - 0.5)));
    const [d, rh] = onRoad(x, z); h = mix(rh + 0.18 * vn(x * 0.3, z * 0.3), h, ease(3, 10, d));
    for (const k in PLACE) { const p = PLACE[k]; h = mix(p[2], h, ease(p[3], p[3] + 9, hyp(x - p[0], z - p[1]))); }
    return h - 3 * ease(edge(x, z) - 9, edge(x, z) + 1, hyp(x, z));
  }

  HO.makeIsland = function () {
    const size = 240, n = 161, cell = size / (n - 1), H = new Float32Array(n * n), road = new Float32Array(n * n), rnd = rng(4242);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * cell - size / 2, z = j * cell - size / 2; H[j * n + i] = shape(x, z); road[j * n + i] = 1 - ease(1.6, 3.8, onRoad(x, z)[0] + 1.6 * (vn(x * 0.4, z * 0.4) - 0.5)); }
    const inside = (x, z) => hyp(x, z) < edge(x, z) - 0.5;
    const at = (A, x, z) => { const u = clamp((x + size / 2) / cell, 0, n - 1.001), v = clamp((z + size / 2) / cell, 0, n - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = j * n + i;
      return a + b <= 1 ? A[q] + (A[q + 1] - A[q]) * a + (A[q + n] - A[q]) * b : A[q + n + 1] + (A[q + n] - A[q + n + 1]) * (1 - a) + (A[q + 1] - A[q + n + 1]) * (1 - b); };
    const height = (x, z) => (inside(x, z) ? at(H, x, z) : -500), slope = (x, z) => hyp(at(H, x + 0.6, z) - at(H, x - 0.6, z), at(H, x, z + 0.6) - at(H, x, z - 0.6)) / 1.2;

    // ---- Obstacles. type : cyl (r), box (hx, hz, yaw), sph (décor seulement). col et emi servent au ray tracing.
    const solids = [], put = (o) => { o.id = solids.length; solids.push(o); return o; }, STONE = [0.42, 0.38, 0.32], NONE = [0, 0, 0];
    const cyl = (kind, x, z, r, y0, y1, col, emi, o) => put(Object.assign({ t: 'cyl', kind, x, z, r, y0, y1, col: col || STONE, emi: emi || NONE }, o));
    const box = (kind, x, y, z, hx, hy, hz, yaw, col, emi, o) => put(Object.assign({ t: 'box', kind, x, z, hx, hz, yaw: yaw || 0, y0: y - hy, y1: y + hy, col: col || STONE, emi: emi || NONE }, o));
    const RUNES = HO.RUNES = [[0.1, 0.85, 1], [1, 0.42, 0.1], [0.55, 1, 0.2], [1, 0.25, 0.6]];
    // Cercle des monolithes
    const [rx, rz, ry] = PLACE.ruines; cyl('floor', rx, rz, 11, ry - 1, ry + 0.25);
    const stones = RUNES.map((c, i) => { const a = i * Math.PI / 2 + Math.PI / 4; return box('rune', rx + Math.cos(a) * 7, ry + 1.9, rz + Math.sin(a) * 7, 0.65, 1.9, 0.35, -a + Math.PI / 2, [0.2, 0.2, 0.22], c.map((q) => q * 0.7), { rune: i }); });
    const altar = cyl('altar', rx, rz, 0.9, ry, ry + 1.05);
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + 0.13; if (i === 0 || i === 1 || i === 11) continue; const h = [5.4, 5.4, 2.2, 5.4, 1.3, 5.4, 3.4, 5.4, 5.4][i % 9]; cyl('pillar', rx + Math.cos(a) * 12.5, rz + Math.sin(a) * 12.5, 0.62, ry - 1, ry + h); }
    // Avant-poste : caisses, murets et bouclier
    const [px, pz, py] = PLACE.poste, METAL = [0.3, 0.33, 0.38]; cyl('floor', px, pz, 8, py - 1, py + 0.2, METAL);
    for (const [x, z, w, d, h, a] of [[-7, -8, 2.4, 0.4, 1, 0.3], [8, -6, 2.6, 0.4, 1, -0.7], [-9, 5, 0.9, 0.9, 0.9, 0.2], [-8.6, 6.8, 0.7, 0.7, 0.7, 0.8], [9, 7, 2.2, 0.4, 1, 0.8], [2, -11, 1, 1, 1, 0.4]]) box('crate', px + x, py + h, pz + z, w, h, d, a, METAL, NONE);
    for (const a of [0.6, 2.5, 4.2]) cyl('mast', px + Math.cos(a) * 11, pz + Math.sin(a) * 11, 0.3, py - 1, py + 7, METAL, [1.4, 0.25, 0.1]);
    // Temple
    const [tx, tz, ty] = PLACE.temple; cyl('floor', tx, tz, 17, ty - 1.5, ty + 0.3);
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283 + 0.224; if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.42) continue; cyl('pillar', tx + Math.cos(a) * 18.6, tz + Math.sin(a) * 18.6, 0.8, ty - 1, ty + 7.5); }
    const shrine = cyl('altar', tx, tz + 9, 1.1, ty, ty + 1.25), gate = { x: tx, z: tz - 13.5, y: ty + 0.3 };
    for (const s of [-1, 1]) box('gate', tx + s * 3.4, ty + 3, tz - 13.5, 0.7, 3.2, 0.7, 0, STONE, [0.1, 0.5, 0.6]);
    // Camp : vaisseau échoué, feu, caisses
    const [cx, cz, cy] = PLACE.camp; box('ship', cx - 6.5, cy + 1.1, cz + 6, 2, 1.5, 4.6, 0.7, [0.55, 0.16, 0.12], NONE);
    const fire = { x: cx + 1.5, z: cz - 1, y: cy }; put({ t: 'sph', kind: 'flame', x: fire.x, z: fire.z, y: cy + 0.5, r: 0.45, col: NONE, emi: [5, 2, 0.5] });
    box('crate', cx + 6, cy + 0.6, cz + 5, 0.6, 0.6, 0.6, 0.4, METAL); box('crate', cx + 7.2, cy + 0.45, cz + 4, 0.45, 0.45, 0.45, 1, METAL);
    const npc = { x: cx + 3.6, z: cz - 2.6, y: cy }; cyl('npc', npc.x, npc.z, 0.5, cy, cy + 1.7, [0.7, 0.5, 0.2]);
    // Îlots : on saute de l'un à l'autre au-dessus du vide
    const isles = []; let ix = 74.6, iz = 66.6, iy = 3.2;
    [[5.5, 3.5, 0.4, 2.6], [6, 3, 1.3, 2.3], [5.6, -3.6, 1.4, 2.2], [6.6, -2.6, 0.6, 2.2, 1], [5.6, 4.4, 1.5, 2.1], [2, 7, 1.5, 2.1], [-4.6, 5.6, 1.2, 2.2, 1], [-6.2, 3.4, 1.5, 2.2], [-8, 1.5, 1, 4.2]].forEach(([dx, dz, dy, r, mv], i) => {
      ix += dx; iz += dz; iy += dy; isles.push(cyl('isle', ix, iz, r, iy - 1.2, iy, [0.35, 0.33, 0.25], NONE, { bx: ix, bz: iz, mv: mv ? 1.5 : 0, ph: i * 1.3, vx: 0, vz: 0 })); });
    const top = isles[isles.length - 1];

    // ---- Végétation et rochers, à l'écart des chemins et des lieux
    const freeAt = (x, z, r) => { if (!inside(x * 1.05, z * 1.05) || onRoad(x, z)[0] < 3 + r) return false; for (const k in PLACE) if (hyp(x - PLACE[k][0], z - PLACE[k][1]) < PLACE[k][3] + 3 + r) return false; for (const s of solids) if (hyp(x - s.x, z - s.z) < (s.r || 2) + r + 1.2) return false; return true; };
    const scatter = (count, r, ok, make) => { for (let i = 0, k = 0; k < count && i < count * 60; i++) { const x = (rnd() - 0.5) * 216, z = (rnd() - 0.5) * 216, y = height(x, z); if (y > -100 && freeAt(x, z, r) && ok(y, slope(x, z))) { make(x, z, y); k++; } } };
    scatter(95, 1.6, (y, s) => y > WATER + 0.9 && s < 0.75, (x, z, y) => { const k = 0.8 + rnd() * 0.7, warm = rnd(); cyl('tree', x, z, 0.38 * k, y - 0.5, y + 5.2 * k, [0.2, 0.13, 0.1], NONE, { k, turn: rnd() * 6.28, warm }); put({ t: 'sph', kind: 'leaves', x, z, y: y + 5.9 * k, r: 2.5 * k, col: warm < 0.72 ? [0.75, 0.16, 0.08] : [0.8, 0.42, 0.08], emi: NONE }); });
    scatter(34, 1, (y, s) => y > WATER + 0.15 && y < 5.5 && s < 0.8, (x, z, y) => { const k = 0.6 + rnd() * 1.5; cyl('shroom', x, z, 0.22 * k, y - 0.3, y + 1.9 * k, [0.5, 0.6, 0.6], NONE, { k, turn: rnd() * 6.28 }); put({ t: 'sph', kind: 'cap', x, z, y: y + 1.75 * k, r: 0.8 * k, col: [0.1, 0.4, 0.45], emi: [0.15, 1.5, 1.4] }); });
    scatter(75, 1.4, (y) => y > WATER - 2, (x, z, y) => { const r = 0.6 + Math.pow(rnd(), 2) * 2.4; cyl('rock', x, z, r * 0.85, y - 1, y + r * 0.8, [0.34, 0.31, 0.3], NONE, { size: r, turn: rnd() * 6.28 }); });
    scatter(22, 1, (y, s) => y > WATER + 0.3, (x, z, y) => { const k = 0.7 + rnd() * 1.1, c = RUNES[Math.floor(rnd() * 2)]; cyl('crystal', x, z, 0.45 * k, y - 0.4, y + 2.1 * k, c.map((q) => q * 0.5), c.map((q) => q * 1.1), { k, turn: rnd() * 6.28, tint: c }); });

    // ---- Éclats à ramasser
    const shards = [], sh = (x, z, y) => shards.push({ id: shards.length, x, z, y: (y === undefined ? Math.max(height(x, z), WATER) : y) + 0.9 });
    for (const r of ROADS) for (let i = 0; i < r.length - 1; i++) sh(mix(r[i][0], r[i + 1][0], 0.55) + (i % 2 ? 1.6 : -1.6), mix(r[i][1], r[i + 1][1], 0.55));
    for (const i of [1, 3, 5, 7]) sh(isles[i].x, isles[i].z, isles[i].y1);
    scatter(12, 0.4, (y, s) => s < 0.6 && y > WATER, (x, z) => sh(x, z));

    return { size, n, cell, H, road, WATER, height, slope, inside, edge, solids, stones, altar, shrine, gate, fire, npc, isles, shards, at,
      hearts: [{ id: 'ruines', x: rx, z: rz, y: ry + 1.9 }, { id: 'poste', x: px, z: pz, y: py + 1.3 }, { id: 'dock', x: top.x, z: top.z, y: top.y1 + 1.2, on: top }] };
  };

  // ---- Partie
  const R = 0.38, TALL = 1.7;
  HO.newAdventure = function (I, old) {
    old = old || {};
    const G = { I, t: 0, ev: [], q: { met: !!old.met, hearts: Object.assign({}, old.hearts), placed: !!old.placed, boss: !!old.boss, done: !!old.done }, shards: new Set(old.shards || []), ups: Math.min(old.ups || 0, 3), check: HO.PLACES[old.check] ? old.check : 'camp', foes: [], shots: [], waves: [], puzzle: { state: old.hearts && old.hearts.ruines ? 'won' : 'idle', seq: [], step: 0, t: 0, lit: -1 }, talk: null,
      p: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: Math.PI, hp: 5, max: 5, ground: false, jumps: 0, coyote: 0, atk: 0, combo: 0, safe: 0, dead: 0, swim: false, on: null, speed: 0 } };
    if (!G.q.hearts.poste) { const [x, z, y] = HO.PLACES.poste; for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.5; G.foes.push(foe(x + Math.cos(a) * 6, y + 1.5, z + Math.sin(a) * 6, 'drone')); } }
    for (const [x, z] of [[-30, -14], [20, -28], [38, 34]]) G.foes.push(foe(x, I.height(x, z) + 1.5, z, 'drone'));
    if (G.q.placed && !G.q.boss) callBoss(G);
    G.p.max = 5 + (G.ups > 0 ? 1 : 0) + (G.ups > 2 ? 2 : 0); spawn(G); return G;
  };
  // Orso transforme les éclats : [éclats réunis, effet]
  HO.UPS = [[6, 'un cœur de vie en plus'], [14, 'une lame deux fois plus tranchante'], [24, 'deux cœurs de vie en plus']];
  HO.packAdventure = (G) => ({ met: G.q.met, hearts: G.q.hearts, placed: G.q.placed, boss: G.q.boss, done: G.q.done, shards: [...G.shards], ups: G.ups, check: G.check });
  const foe = (x, y, z, kind) => ({ kind, x, y, z, hx: x, hy: y, hz: z, vx: 0, vz: 0, hp: kind === 'boss' ? 18 : 3, max: kind === 'boss' ? 18 : 3, r: kind === 'boss' ? 1.7 : 0.55, cd: 1.5 + Math.random(), st: 'idle', t: 0, face: 0, flash: 0, stun: 0, aware: false, n: 0 });
  function callBoss(G) { const [x, z, y] = HO.PLACES.temple; G.foes = G.foes.filter((f) => f.kind !== 'boss'); const b = foe(x, y + 9, z - 4, 'boss'); b.hy = y + 2.1; b.cd = 3; G.foes.push(b); G.boss = b; G.ev.push(['boss']); }
  function spawn(G) {
    const P = HO.PLACES[G.check], p = G.p, off = { camp: [0, -5], ruines: [9, 1], poste: [-10, 9], temple: [0, 15], dock: [-4, 0] }[G.check];
    Object.assign(p, { x: P[0] + off[0], z: P[1] + off[1], vx: 0, vy: 0, vz: 0, hp: p.max, dead: 0, safe: 1.5, atk: 0, ground: true, on: null }); p.y = floor(G, p.x, p.z, P[2] + 3)[0]; p.face = Math.atan2(-p.x, -p.z);
    p.lx = p.x; p.ly = p.y; p.lz = p.z; G.shots.length = G.waves.length = 0;
  }
  function floor(G, x, z, y) { // sol le plus haut sous les pieds
    let g = G.I.height(x, z), on = null;
    for (const s of G.I.solids) {
      if (s.t === 'sph' || s.y1 > y + 0.55 || s.y1 <= g) continue;
      if (s.t === 'cyl') { if (hyp(x - s.x, z - s.z) > s.r + 0.12) continue; } else { const c = Math.cos(s.yaw), q = Math.sin(s.yaw), dx = x - s.x, dz = z - s.z; if (Math.abs(dx * c - dz * q) > s.hx + 0.12 || Math.abs(dx * q + dz * c) > s.hz + 0.12) continue; }
      g = s.y1; on = s;
    }
    return [g, on];
  }
  function push(G, p, r, tall) { // écarte des murs, troncs et rochers
    for (const s of G.I.solids) {
      if (s.t === 'sph' || p.y + tall < s.y0 || p.y + 0.5 > s.y1) continue;
      const dx = p.x - s.x, dz = p.z - s.z;
      if (s.t === 'cyl') { const d = hyp(dx, dz), m = s.r + r; if (d < m) { const k = d > 1e-4 ? m / d : 0; p.x = s.x + (k ? dx * k : m); p.z = s.z + dz * k; } continue; }
      const c = Math.cos(s.yaw), q = Math.sin(s.yaw), a = dx * c - dz * q, b = dx * q + dz * c, ox = s.hx + r - Math.abs(a), oz = s.hz + r - Math.abs(b);
      if (ox <= 0 || oz <= 0) continue;
      const na = ox < oz ? Math.sign(a || 1) * (s.hx + r) : a, nb = ox < oz ? b : Math.sign(b || 1) * (s.hz + r); p.x = s.x + na * c + nb * q; p.z = s.z - na * q + nb * c;
    }
  }
  function hurt(G, x, z, n) {
    const p = G.p; if (p.safe > 0 || p.dead) return;
    p.hp -= n; p.safe = 1.1; const d = hyp(p.x - x, p.z - z) || 1; p.vx += (p.x - x) / d * 9; p.vz += (p.z - z) / d * 9; p.vy = Math.max(p.vy, 4); p.ground = false; G.ev.push(['hurt']);
    if (p.hp <= 0) { p.dead = 2.4; G.ev.push(['dead']); }
  }

  // Ce que le bouton Action ferait maintenant
  HO.advAction = function (G) {
    const p = G.p, I = G.I, q = G.q, near = (o, r) => hyp(o.x - p.x, o.z - p.z) < r && Math.abs((o.y !== undefined ? o.y : o.y0) - p.y) < 3.5; if (p.dead) return null;
    if (near(I.npc, 2.8)) return { id: 'npc', name: 'Parler' };
    for (const h of I.hearts) if (!q.hearts[h.id] && near(h, 2.4) && heartFree(G, h.id)) return { id: 'heart', h, name: 'Prendre le cœur' };
    if (!q.hearts.ruines && G.puzzle.state !== 'won') {
      if (G.puzzle.state === 'input') for (const s of I.stones) if (near(s, 2.4)) return { id: 'rune', s, name: 'Toucher la rune' };
      if (G.puzzle.state !== 'show' && near(I.altar, 2.6)) return { id: 'altar', name: 'Écouter les runes' };
    }
    if (!q.placed && near(I.shrine, 3) && Object.keys(q.hearts).length === 3) return { id: 'shrine', name: 'Poser les cœurs' };
    if (q.boss && !q.done && near(I.gate, 3.2)) return { id: 'gate', name: 'Franchir le portail' };
    if (near(I.fire, 2.4) && p.hp < p.max) return { id: 'fire', name: 'Se reposer' };
    return null;
  };
  const heartFree = HO.heartFree = (G, id) => (id === 'ruines' ? G.puzzle.state === 'won' : id === 'poste' ? !G.foes.some((f) => f.kind === 'drone' && f.hp > 0 && hyp(f.hx - HO.PLACES.poste[0], f.hz - HO.PLACES.poste[1]) < 12) : true);

  // Objectif courant et lieux à montrer
  HO.advGoal = function (G) {
    const q = G.q, I = G.I, n = Object.keys(q.hearts).length;
    if (!q.met) return { text: 'Parle à Orso, près du feu', to: [I.npc] };
    if (n < 3) return { text: `Trouve les cœurs d’étoile (${n}\u00a0sur\u00a03)`, to: I.hearts.filter((h) => !q.hearts[h.id]).map((h) => (h.id === 'dock' && !(G.p.on && G.p.on.kind === 'isle') && hyp(G.p.x, G.p.z) < 99 ? { x: I.isles[0].x, z: I.isles[0].z, y: I.isles[0].y1 + 1 } : h)) };
    if (!q.placed) return { text: 'Porte les cœurs au Temple du Phare', to: [{ x: I.shrine.x, z: I.shrine.z, y: I.shrine.y1 + 0.6 }] };
    if (!q.boss) return { text: 'Vaincs le Gardien', to: G.boss ? [G.boss] : [] };
    if (!q.done) return { text: 'Franchis le portail', to: [{ x: I.gate.x, z: I.gate.z, y: I.gate.y + 2 }] };
    return { text: `Explore l’île (${G.shards.size} éclats sur ${I.shards.length})`, to: [] };
  };

  const TALK = {
    first: ['Tiens, un pilote vivant ! J’ai vu ton vaisseau tomber du ciel. Moi, c’est Orso, gardien de cette île.', 'Ton moteur est mort, mais le vieux portail du temple peut te ramener chez toi. Il lui faut trois cœurs d’étoile.', 'Le premier dort au cercle des monolithes, à l’ouest. Écoute les runes, puis réponds-leur dans le même ordre.', 'Le deuxième est tenu par des sentinelles, à l’est. Ta lame suffira si tu bouges sans arrêt.', 'Le dernier flotte au bout des îlots, au sud-est. Saute deux fois pour aller plus loin. Et reviens te reposer au feu !'],
    hearts: ['Il te manque encore des cœurs. Suis les repères lumineux, et rapporte-moi des éclats : j’en fais des merveilles.'],
    temple: ['Trois cœurs ! Je n’y croyais plus. Porte-les au temple, tout au nord. Méfie-toi : le Gardien ne dort que d’un œil.'],
    boss: ['Quand le Gardien frappe le sol, saute par-dessus l’onde. Puis frappe-le : il met du temps à se relever.'],
    gate: ['Le Phare brille à nouveau, grâce à toi. Le portail t’attend, pilote.'], done: ['Encore là ? L’île est à toi. Il reste peut-être des éclats cachés.'] };
  function act(G) {
    const a = HO.advAction(G), q = G.q, P = G.puzzle; if (!a) return;
    if (a.id === 'npc') { const n = Object.keys(q.hearts).length; G.ev.push(['talk', 'Orso', TALK[!q.met ? 'first' : q.done ? 'done' : q.boss ? 'gate' : q.placed ? 'boss' : n === 3 ? 'temple' : 'hearts']]); 
      const lines = G.ev[G.ev.length - 1][2].slice(); let got = false; while (q.met && G.ups < 3 && G.shards.size >= HO.UPS[G.ups][0]) { lines.unshift(`Tes éclats ont servi : voici ${HO.UPS[G.ups][1]} !`); G.ups++; got = true; if (G.ups === 1) G.p.max++; if (G.ups === 3) G.p.max += 2; }
      if (got) { G.p.hp = G.p.max; G.ev.push(['good']); } else if (q.met && G.ups < 3) lines.push(`Avec ${HO.UPS[G.ups][0]} éclats, je peux te fabriquer ${HO.UPS[G.ups][1]}. Tu en as ${G.shards.size}.`);
      G.ev.find((e) => e[0] === 'talk')[2] = lines; q.met = true; G.ev.push(['save']); }
    if (a.id === 'heart') { q.hearts[a.h.id] = true; G.ev.push(['heart', a.h], ['save']); }
    if (a.id === 'altar') { let last = -1; P.seq = Array.from({ length: 4 }, () => { let k; do k = Math.floor(Math.random() * 4); while (k === last); last = k; return k; }); P.state = 'show'; P.t = 0; P.step = 0; P.lit = -1; G.ev.push(['say', 'Regarde l’ordre des runes']); }
    if (a.id === 'rune') {
      P.lit = a.s.rune; P.glow = 0.5; G.ev.push(['rune', a.s.rune]);
      if (P.seq[P.step] !== a.s.rune) { P.state = 'idle'; G.ev.push(['wrong'], ['say', 'Mauvais ordre. Écoute encore les runes']); }
      else if (++P.step === P.seq.length) { P.state = 'won'; G.ev.push(['good'], ['say', 'Les runes s’éveillent !']); }
    }
    if (a.id === 'shrine') { q.placed = true; G.ev.push(['good'], ['save'], ['say', 'Le Gardien se réveille !']); callBoss(G); }
    if (a.id === 'gate') { q.done = true; G.ev.push(['save'], ['end']); }
    if (a.id === 'fire') { G.p.hp = G.p.max; G.ev.push(['rest'], ['say', 'Tu reprends des forces']); }
  }

  // inp : { mx, mz (direction voulue, longueur 0 à 1), run, jump, atk, act } ; jump, atk, act sont vrais une seule fois par appui
  HO.stepAdventure = function (G, inp, dt) {
    const p = G.p, I = G.I, P = G.puzzle; G.t += dt; p.safe = Math.max(0, p.safe - dt);
    for (const s of I.isles) if (s.mv) { const a = Math.sin(G.t * 0.7 + s.ph) * s.mv, nx = s.bx + a, nz = s.bz + a * 0.5; s.vx = (nx - s.x) / dt; s.vz = (nz - s.z) / dt; s.x = nx; s.z = nz; }
    if (p.dead) { p.dead -= dt; if (p.dead <= 0) { spawn(G); if (G.q.placed && !G.q.boss) callBoss(G); G.ev.push(['spawn']); } }

    // Déplacement
    const L = hyp(inp.mx, inp.mz), k = L > 1 ? 1 / L : 1, sp = p.dead ? 0 : (inp.run ? 8.4 : 5.8) * (p.swim ? 0.55 : 1) * (p.atk > 0 ? 0.45 : 1), wx = inp.mx * k * sp, wz = inp.mz * k * sp, grip = p.ground ? 12 : 4.5;
    p.vx += (wx - p.vx) * Math.min(1, dt * grip); p.vz += (wz - p.vz) * Math.min(1, dt * grip);
    const turn = (to, r) => { let d = to - p.face; d = Math.atan2(Math.sin(d), Math.cos(d)); p.face += d * Math.min(1, dt * r); };
    if (L > 0.1 && p.atk <= 0 && !p.dead) turn(Math.atan2(inp.mx, inp.mz), 12);
    p.coyote = p.ground ? 0.12 : p.coyote - dt; if (p.ground || p.swim) p.jumps = 0;
    if (inp.jump && !p.dead) {
      if (p.coyote > 0 || p.swim) { p.vy = 8.4; p.ground = false; p.coyote = 0; p.jumps = 1; G.ev.push(['jump', 1]); }
      else if (p.jumps < 2) { p.vy = 8; p.jumps = 2; G.ev.push(['jump', 2]); }
    }
    p.vy -= 21 * dt; const ox = p.x, oz = p.z, wasY = p.y, carry = p.ground && p.on && p.on.mv ? p.on : null;
    p.x += (p.vx + (carry ? carry.vx : 0)) * dt; p.z += (p.vz + (carry ? carry.vz : 0)) * dt; p.y += p.vy * dt; push(G, p, R, TALL);
    // Pentes trop raides : on glisse au lieu de grimper
    const h0 = I.height(ox, oz), h1 = I.height(p.x, p.z), run = hyp(p.x - ox, p.z - oz);
    if (h1 > p.y && h1 - h0 > run * 1.35 && run > 1e-5 && h0 > -100) { const e = 0.6, gx = I.at(I.H, ox + e, oz) - I.at(I.H, ox - e, oz), gz = I.at(I.H, ox, oz + e) - I.at(I.H, ox, oz - e), g = hyp(gx, gz) || 1, up = ((p.x - ox) * gx + (p.z - oz) * gz) / g; if (up > 0) { p.x -= gx / g * up; p.z -= gz / g * up; } }
    const [g, on] = floor(G, p.x, p.z, Math.max(p.y, wasY)); const was = p.ground, fall = p.vy;
    if (p.y <= g || (was && p.vy <= 0 && p.y - g < 0.35)) { p.y = g; p.vy = 0; p.ground = true; p.on = on; if (!was && fall < -7) G.ev.push(['land', -fall]); } else { p.ground = false; p.on = null; }
    p.swim = false; if (g < I.WATER - 1.05 && p.y < I.WATER - 1.0 && I.inside(p.x, p.z)) { p.swim = true; p.y += (I.WATER - 1.05 - p.y) * Math.min(1, dt * 9); p.vy = Math.max(p.vy, 0); }
    p.speed = hyp(p.vx, p.vz);
    if (p.ground && !p.on && I.slope(p.x, p.z) < 0.7) { p.lx = p.x; p.ly = p.y; p.lz = p.z; }
    if (p.y < -28 && !p.dead) { p.hp--; G.ev.push(['fell']); if (p.hp <= 0) { p.dead = 0.01; } else { const dock = p.x > 60 && p.z > 40; p.x = dock ? HO.PLACES.dock[0] : p.lx; p.z = dock ? HO.PLACES.dock[1] : p.lz; if (!I.inside(p.x * 1.06, p.z * 1.06)) { p.x *= 0.93; p.z *= 0.93; } p.y = floor(G, p.x, p.z, 40)[0]; p.vx = p.vy = p.vz = 0; p.safe = 1.2; } }

    // Attaque : on vise l'ennemi proche
    p.atk = Math.max(0, p.atk - dt);
    if (inp.atk && p.atk < 0.1 && !p.dead) {
      p.combo = G.t - (p.lastAtk || -9) < 0.8 ? (p.combo + 1) % 3 : 0; p.lastAtk = G.t; p.atk = 0.4; p.hitDone = false; G.ev.push(['swing', p.combo]);
      let best = 5.5, tgt = null; for (const f of G.foes) { const d = hyp(f.x - p.x, f.z - p.z) - f.r; if (f.hp > 0 && d < best) { best = d; tgt = f; } } if (tgt) { p.face = Math.atan2(tgt.x - p.x, tgt.z - p.z); if (best > 1.2) { p.vx += Math.sin(p.face) * 5; p.vz += Math.cos(p.face) * 5; } }
    }
    if (p.atk > 0 && p.atk < 0.27 && !p.hitDone) {
      p.hitDone = true;
      for (const f of G.foes) {
        const dx = f.x - p.x, dz = f.z - p.z, d = hyp(dx, dz); if (f.hp <= 0 || d - f.r > 2.3 || Math.abs(f.y - p.y - 1) > 2.4 + f.r || (dx * Math.sin(p.face) + dz * Math.cos(p.face)) < -0.1 * d) continue;
        f.hp -= (p.combo === 2 ? 2 : 1) * (G.ups > 1 ? 2 : 1); f.flash = 0.18; f.aware = true; if (f.kind === 'drone') { f.stun = 0.5; f.vx = dx / d * 9; f.vz = dz / d * 9; f.st = 'idle'; }
        G.ev.push(['hit', f]);
        if (f.hp <= 0) { G.ev.push(['kill', f]); if (f.kind === 'boss') { G.q.boss = true; G.waves.length = G.shots.length = 0; G.ev.push(['save'], ['say', 'Le Phare se rallume !']); } else if (hyp(f.hx - 62, f.hz - 2) < 12 && heartFree(G, 'poste')) G.ev.push(['good'], ['say', 'Le bouclier tombe !']); }
      }
      for (const s of G.shots) if (hyp(s.x - p.x, s.z - p.z) < 2.6 && !s.mine) { s.mine = true; s.vx *= -1.6; s.vz *= -1.6; s.vy = 0; G.ev.push(['parry', s]); } // renvoyer un tir
    }
    if (inp.act && !p.dead) act(G);

    // Énigme des runes
    if (P.state === 'show') { P.t += dt; const i = Math.floor((P.t - 0.6) / 0.75); if (i >= P.seq.length) { P.state = 'input'; P.lit = -1; G.ev.push(['say', 'À toi : touche les runes']); } else if (i >= 0) { const f = (P.t - 0.6) / 0.75 - i; if (f < 0.72 && P.lit < 0) { P.lit = P.seq[i]; G.ev.push(['rune', P.lit]); } if (f >= 0.72) P.lit = -1; } }
    else if (P.glow > 0) { P.glow -= dt; if (P.glow <= 0) P.lit = -1; }

    foes(G, dt);

    // Ramassage et points de passage
    for (const s of I.shards) if (!G.shards.has(s.id) && hyp(s.x - p.x, s.z - p.z) < 1.4 && Math.abs(s.y - p.y - 0.9) < 1.8) { G.shards.add(s.id); G.ev.push(['shard', s], ['save']); }
    for (const id in HO.PLACES) { const c = HO.PLACES[id]; if (G.check !== id && p.ground && !p.dead && hyp(p.x - c[0], p.z - c[1]) < c[3]) { G.check = id; G.ev.push(['place', id], ['save']); } }
  };

  function foes(G, dt) {
    const p = G.p, I = G.I, low = (x, z) => Math.max(I.height(x, z), I.WATER);
    for (const f of G.foes) {
      if (f.hp <= 0) continue;
      f.flash = Math.max(0, f.flash - dt); f.t += dt; const dx = p.x - f.x, dz = p.z - f.z, d = hyp(dx, dz) || 1, boss = f.kind === 'boss', see = !p.dead && d < (boss ? 40 : f.aware ? 24 : 14) && Math.abs(p.y - f.y) < 9;
      if (see) f.aware = true; else if (d > 26) f.aware = false;
      if (f.stun > 0) { f.stun -= dt; f.vx *= Math.exp(-4 * dt); f.vz *= Math.exp(-4 * dt); f.x += f.vx * dt; f.z += f.vz * dt; continue; }
      let tx = 0, tz = 0, hy = boss ? f.hy : low(f.x, f.z) + 1.5 + Math.sin(f.t * 2) * 0.15; f.cd -= dt;
      if (see) f.face = Math.atan2(dx, dz);
      if (f.st === 'idle') {
        if (see) { const want = boss ? 7 : 6, r = (d - want) * 0.8, s = Math.sin(f.t * 0.6 + f.hx) > 0 ? 1 : -1, v = boss ? 3 : 3.4; tx = dx / d * clamp(r, -v, v) - dz / d * s * v * 0.7; tz = dz / d * clamp(r, -v, v) + dx / d * s * v * 0.7;
          if (f.cd <= 0) { f.st = boss ? ['slam', 'volley', 'charge'][f.n++ % 3] : 'aim'; f.tm = boss ? (f.st === 'slam' ? 1 : 0.8) : 0.65; f.ax = dx / d; f.az = dz / d; G.ev.push(['warn', f]); }
        } else { tx = (f.hx + Math.cos(f.t * 0.4) * 3 - f.x) * 0.6; tz = (f.hz + Math.sin(f.t * 0.4) * 3 - f.z) * 0.6; }
      } else if (f.st === 'aim' || f.st === 'volley') {
        if ((f.tm -= dt) <= 0) { const m = f.st === 'volley' ? 2 : 0, base = Math.atan2(dx, dz); for (let i = -m; i <= m; i++) { const a = base + i * 0.26; G.shots.push({ x: f.x + Math.sin(a) * f.r, y: f.y, z: f.z + Math.cos(a) * f.r, vx: Math.sin(a) * 11.5, vz: Math.cos(a) * 11.5, vy: (p.y + 1 - f.y) / d * 11.5, t: 0 }); } G.ev.push(['shoot', f]); f.st = 'idle'; f.cd = boss ? 1.6 - 0.6 * (1 - f.hp / f.max) : 1.9 + Math.random() * 0.8; }
      } else if (f.st === 'slam') { // monte, puis s'écrase : une onde part au ras du sol
        f.tm -= dt; if (f.tm > 0.18) hy = f.hy + 2.6; else hy = f.hy - 1; if (f.tm <= 0) { G.waves.push({ x: f.x, z: f.z, y: HO.PLACES.temple[2] + 0.3, r: 1.5, hit: false }); G.ev.push(['slam', f]); f.st = 'rest'; f.tm = 2.1; }
      } else if (f.st === 'rest') { hy = f.hy - 0.75; if ((f.tm -= dt) <= 0) { f.st = 'idle'; f.cd = 0.9; } }
      else if (f.st === 'charge') { f.tm -= dt; if (f.tm > 0) { f.ax = dx / d; f.az = dz / d; tx = -f.ax * 2; tz = -f.az * 2; } else { tx = f.ax * 17; tz = f.az * 17; hy = f.hy - 0.5; if (f.tm < -0.85) { f.st = 'idle'; f.cd = 1.1; } } }
      const a = Math.min(1, dt * (f.st === 'charge' ? 9 : 4)); f.vx += (tx - f.vx) * a; f.vz += (tz - f.vz) * a; f.x += f.vx * dt; f.z += f.vz * dt; f.y += (hy - f.y) * Math.min(1, dt * (f.st === 'slam' && f.tm < 0.18 ? 16 : 4));
      if (boss) { const [cx, cz] = HO.PLACES.temple, q = hyp(f.x - cx, f.z - cz); if (q > 13) { f.x = cx + (f.x - cx) / q * 13; f.z = cz + (f.z - cz) / q * 13; } }
      else { const t = { x: f.x, y: f.y - 0.5, z: f.z }; push(G, t, f.r, 1); f.x = t.x; f.z = t.z; const h = hyp(f.x - f.hx, f.z - f.hz); if (h > 18) { f.x = f.hx + (f.x - f.hx) / h * 18; f.z = f.hz + (f.z - f.hz) / h * 18; } }
      if (d < f.r + R + 0.1 && Math.abs(f.y - p.y - 0.9) < f.r + 0.9 && (boss ? f.st !== 'rest' : true)) hurt(G, f.x, f.z, 1);
    }
    for (const s of G.shots) {
      s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.t > 3.2 || s.y < I.height(s.x, s.z)) s.gone = true;
      if (s.mine) { for (const f of G.foes) if (f.hp > 0 && !s.gone && hyp(f.x - s.x, f.z - s.z) < f.r + 0.5) { f.hp = Math.max(f.kind === 'boss' ? 1 : 0, f.hp - 1); f.flash = 0.18; s.gone = true; G.ev.push(['hit', f]); if (f.hp <= 0) { G.ev.push(['kill', f]); if (heartFree(G, 'poste') && !G.q.hearts.poste) G.ev.push(['good']); } } }
      else if (hyp(s.x - p.x, s.z - p.z) < 0.62 && Math.abs(s.y - p.y - 0.9) < 1.1) { hurt(G, s.x - s.vx, s.z - s.vz, 1); s.gone = true; }
      if (!s.gone) for (const w of I.solids) if (w.t === 'cyl' && s.y > w.y0 && s.y < w.y1 && hyp(s.x - w.x, s.z - w.z) < w.r) s.gone = true;
      if (s.gone) G.ev.push(['pop', s]);
    }
    if (G.shots.some((s) => s.gone)) G.shots = G.shots.filter((s) => !s.gone);
    for (const w of G.waves) { w.r += 11 * dt; const d = hyp(p.x - w.x, p.z - w.z); if (!w.hit && Math.abs(d - w.r) < 0.6 && p.y < w.y + 0.55) { w.hit = true; hurt(G, w.x, w.z, 1); } }
    G.waves = G.waves.filter((w) => w.r < 17);
  }
})(typeof window !== 'undefined' ? (window.HO = window.HO || {}) : (globalThis.HO = globalThis.HO || {}));
