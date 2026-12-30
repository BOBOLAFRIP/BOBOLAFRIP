// Règles des animaux, sans affichage : territoires, troupeaux, humeurs, fuite, vol, nage. Testé par tests/fauna.js.
// Chaque animal ne porte qu'un état, une vitesse et une phase d'allure ; js/bestiary.js en déduit les gestes.
(function (HO) {
  const { clamp } = HO, { mix, rng, vn } = HO.maths, hyp = Math.hypot, TAU = 6.2832, rnd = () => Math.random() - 0.5, turn = (d) => Math.atan2(Math.sin(d), Math.cos(d));

  // h : hauteur de patte, r : rayon, w et v : pas et course (m/s), shy : distance de fuite, hp : bac à sable, m : inertie
  const D = { kind: 'sol', h: 0.8, r: 0.35, w: 1, v: 9, shy: 10, hp: 3, m: 1, rot: 3, pet: true, wade: 0.2, steep: 0.95, graze: 0.5, rest: 0.18, curious: 0.35 };
  const SP = HO.SPECIES = {};
  const S = (id, o) => { SP[id] = Object.assign({ id }, D, o); };
  S('cerf', { h: 1.0, r: 0.42, w: 1.1, v: 12, shy: 15, hp: 5, graze: 0.55, curious: 0.25, voix: 'brame' }); S('loup', { h: 0.72, r: 0.36, w: 1.15, v: 11, shy: 9, hp: 5, graze: 0.12, rest: 0.28, howl: true, hunt: true, voix: 'loup' });
  S('renard', { h: 0.36, r: 0.2, w: 0.85, v: 8.5, shy: 9, hp: 3, graze: 0.2, rest: 0.25, hunt: true, curious: 0.6, voix: 'renard' }); S('fennec', { h: 0.24, r: 0.15, w: 0.7, v: 7.5, shy: 8, hp: 2, graze: 0.3, rest: 0.25, curious: 0.7, voix: 'renard' });
  S('ours', { h: 1.0, r: 0.75, w: 1.0, v: 8.5, shy: 4, hp: 14, m: 3.5, rot: 2, graze: 0.3, rest: 0.35, curious: 0.1, brave: true, voix: 'ours' }); S('sanglier', { h: 0.45, r: 0.36, w: 0.8, v: 9, shy: 7, hp: 6, m: 1.6, graze: 0.65, brave: true, curious: 0.15, voix: 'groin' });
  S('bouquetin', { h: 0.66, r: 0.38, w: 0.9, v: 9, shy: 11, hp: 5, steep: 1.25, graze: 0.5, voix: 'chevre' }); S('dromadaire', { h: 1.5, r: 0.62, w: 1.25, v: 9.5, shy: 4.5, hp: 10, m: 2.6, rot: 1.8, graze: 0.35, rest: 0.35, curious: 0.5, voix: 'chameau' });
  S('lapin', { kind: 'bond', h: 0.13, r: 0.12, w: 0.9, v: 7.5, shy: 9, hp: 1, m: 0.6, rot: 6, graze: 0.6, curious: 0.45, hop: [0.42, 1.7], prey: true }); S('grenouille', { kind: 'bond', h: 0.05, r: 0.1, w: 0.5, v: 3, shy: 5, hp: 1, m: 0.5, rot: 6, graze: 0, rest: 0.5, curious: 0.2, hop: [0.35, 1.1], wade: 9, amphi: true, voix: 'coa' });
  S('salamandre', { h: 0.17, r: 0.3, w: 0.55, v: 4.2, shy: 6, hp: 4, graze: 0.1, rest: 0.55, curious: 0.35, steep: 1.6, lent: true }); S('lezard', { h: 0.09, r: 0.14, w: 0.5, v: 5.5, shy: 7, hp: 1, graze: 0.05, rest: 0.65, curious: 0.3, steep: 1.8, dart: true, lent: true });
  S('tortue', { h: 0.13, r: 0.26, w: 0.16, v: 0.35, shy: 0, hp: 6, m: 1.5, rot: 0.7, graze: 0.4, rest: 0.4, curious: 0.2, wade: 9, amphi: true, lent: true }); S('colosse', { h: 1.7, r: 2.9, w: 0.75, v: 1.1, shy: 0, hp: 60, m: 60, rot: 0.22, graze: 0.3, rest: 0.25, curious: 0, wade: 1.4, steep: 0.7, geant: true, voix: 'colosse' });
  S('prisme', { h: 0.72, r: 0.45, w: 0.8, v: 7.5, shy: 4, hp: 7, m: 1.8, graze: 0.5, rest: 0.25, curious: 0.7, voix: 'prisme' });
  S('mesange', { kind: 'oiseau', h: 0.07, r: 0.06, w: 0.5, v: 8.5, shy: 6, hp: 1, m: 0.3, rot: 8, pet: false, alt: 6, curious: 0.4, hop: [0.16, 0.3], voix: 'mesange' }); S('corbeau', { kind: 'oiseau', h: 0.2, r: 0.14, w: 0.5, v: 9.5, shy: 9, hp: 2, m: 0.5, rot: 5, pet: false, alt: 11, voix: 'corbeau' });
  S('heron', { kind: 'oiseau', h: 0.85, r: 0.2, w: 0.45, v: 9, shy: 12, hp: 3, m: 0.7, rot: 2, pet: false, alt: 10, wade: 0.55, voix: 'heron' }); S('grue', { kind: 'oiseau', h: 1.0, r: 0.22, w: 0.6, v: 13, shy: 16, hp: 3, m: 0.7, rot: 1.2, pet: false, alt: 30, wade: 0.4, voix: 'grue' });
  S('aigle', { kind: 'oiseau', h: 0.38, r: 0.25, w: 0.4, v: 11, shy: 14, hp: 4, m: 0.8, rot: 1.6, pet: false, alt: 26, plane: true, voix: 'aigle' }); S('carpe', { kind: 'poisson', h: 0, r: 0.12, w: 0.7, v: 4, shy: 5, hp: 1, m: 0.5, rot: 4, pet: false });
  // Bêtes de village (tame) : elles restent près des maisons, se laissent approcher et ne craignent que les coups. robes : teintes possibles
  S('chien', { h: 0.5, r: 0.26, w: 1.0, v: 9, shy: 1.3, hp: 4, graze: 0.12, rest: 0.3, curious: 1, tame: true, voix: 'ouaf', robes: [null, [0.42, 0.42, 0.46], [1.25, 1.15, 0.95], [0.75, 0.6, 0.55]] }); S('chat', { h: 0.25, r: 0.13, w: 0.7, v: 7.5, shy: 1.6, hp: 2, rot: 5, graze: 0, rest: 0.5, curious: 0.6, tame: true, voix: 'miaou', robes: [null, [1.35, 0.95, 0.6], [0.35, 0.36, 0.4], [1.3, 1.3, 1.3]] });
  S('chevre', { h: 0.56, r: 0.36, w: 0.85, v: 7.5, shy: 1.4, hp: 5, steep: 1.1, graze: 0.6, rest: 0.25, curious: 0.5, tame: true, voix: 'chevre', robes: [null, [0.6, 0.55, 0.55], [1.1, 1.0, 0.9]] }); S('poule', { h: 0.17, r: 0.13, w: 0.45, v: 4.2, shy: 1.5, hp: 1, m: 0.5, rot: 7, graze: 0.85, rest: 0, curious: 0.1, tame: true, voix: 'cot', robes: [null, [2.1, 2.3, 2.7], [0.4, 0.36, 0.36], null] });
  const TINTS = { neige: [1.5, 1.5, 1.52], cendre: [0.42, 0.38, 0.4], prisme: [1.05, 0.85, 1.35] };

  // Qui vit où : [espèce, fréquence, nombre mini, maxi, robe]
  const LIFE = [
    [['cerf', 3, 3, 5], ['lapin', 2.6, 3, 5], ['renard', 1.3, 1, 2], ['sanglier', 1.5, 2, 4], ['mesange', 2, 6, 8], ['corbeau', 0.8, 3, 5], ['aigle', 0.6, 1, 1]],
    [['dromadaire', 2.6, 2, 4], ['fennec', 1.8, 2, 3], ['lezard', 2, 2, 4], ['aigle', 0.8, 1, 1], ['corbeau', 0.4, 2, 4]],
    [['loup', 2, 3, 4], ['bouquetin', 2.4, 3, 5], ['ours', 1, 1, 2], ['lapin', 1.3, 2, 4, 'neige'], ['renard', 0.7, 1, 2, 'neige'], ['aigle', 0.5, 1, 1], ['corbeau', 0.5, 2, 4]],
    [['salamandre', 3, 2, 4], ['corbeau', 1, 2, 5], ['bouquetin', 0.6, 2, 3, 'cendre'], ['lezard', 0.8, 2, 3, 'cendre']],
    [['heron', 2.4, 1, 3], ['grenouille', 2.2, 3, 6], ['tortue', 1.5, 2, 3], ['colosse', 0.5, 1, 1], ['mesange', 0.8, 5, 7], ['grue', 1, 3, 5]],
    [['prisme', 3, 2, 4], ['lapin', 1, 2, 4, 'prisme'], ['grue', 0.8, 3, 5], ['mesange', 1, 5, 7, 'prisme'], ['renard', 0.4, 1, 2, 'prisme']]];
  // Autour du camp : de quoi faire vivre le vieux centre sans gêner la quête
  const HOME = [['chien', 3.5, 51, 1, 2], ['cerf', 10, 36, 4, 5], ['lapin', -5, 44, 3, 5], ['poule', -4, 63, 3, 3], ['mesange', 7, 44, 6], ['carpe', 4, 16, 5], ['heron', 20, 34, 1], ['corbeau', -47, 22, 3], ['aigle', 10, 20, 1], ['renard', -40, 60, 1], ['tortue', -16, 28, 2], ['sanglier', 46, -34, 2], ['grenouille', 14, 36, 3]];
  // Et dans les villages : [espèce, nombre]
  const VILLAGE = { 0: [['chevre', 3], ['chat', 1], ['poule', 3], ['chien', 1]], 1: [['poule', 3], ['chat', 1], ['chien', 1]], 2: [['chien', 1], ['poule', 4], ['chevre', 3], ['chat', 1]], 3: [['chat', 2], ['chien', 1]], 5: [['chien', 1], ['poule', 3], ['chat', 1]], 13: [['chevre', 3], ['chat', 1]], 14: [['chien', 1]], 16: [['chat', 1], ['chien', 1]] };
  const CELL = 58, NEAR = 78, FAR = 132, DROP = 160, SLOTS = HO.FAUNA_SLOTS = 64, WATER = 1.2;

  const state = (G) => G.fauna || (G.fauna = { list: [], groups: new Map(), cool: new Map(), free: Array.from({ length: SLOTS }, (_, i) => SLOTS - 1 - i), ev: [], max: HO.FAUNA_MAX || 26, scan: 0, fresh: true, id: 0, t: 0, pass: 40, k: 1, still: 0, sky: { x: 0, y: 95, z: 0, a: 0, ax: 0, az: 0, set: false, song: 30, roll: 0 } });
  HO.faunaMax = (G, n) => { HO.FAUNA_MAX = n; if (G) state(G).max = n; };

  // ---- Terrain
  const ground = (G, x, z) => G.I.height(x, z);
  function fit(G, sp, x, z) { const I = G.I, h = I.height(x, z); if (h < -100 || I.rim(x, z) < 4) return false; if (sp.kind === 'poisson') return I.wet(x, z) && h < WATER - 0.55; if (HO.lavaAt(x, z) || (I.lava(x, z) && sp.id !== 'salamandre')) return false; if (h < WATER && I.wet(x, z)) return h > WATER - sp.wade; return I.slope(x, z) < sp.steep; }
  const free = (G, x, z, r) => { // ni mur, ni rocher, ni dalle (les pattes suivent le sol nu) à moins de r
    const h = ground(G, x, z); for (const s of G.I.touch(x, z)) { if (s.dead || s.t === 'sph' || s.gone && s.kind !== 'floor' || s.y1 < h + 0.08 || s.y0 > h + 1.5) continue; const dx = x - s.x, dz = z - s.z; if (s.t === 'cyl') { if (hyp(dx, dz) < s.r + r) return false; } else { const c = Math.cos(s.yaw), q = Math.sin(s.yaw); if (Math.abs(dx * c - dz * q) < s.hx + r && Math.abs(dx * q + dz * c) < s.hz + r) return false; } } return true; };
  const DN = [0, 0]; function down(I, x, z) { DN[0] = (I.hAt(x - 1, z) - I.hAt(x + 1, z)) / 2; DN[1] = (I.hAt(x, z - 1) - I.hAt(x, z + 1)) / 2; return DN; }
  function spot(G, sp, x, z, R, R0, rand) { for (let i = 0; i < 26; i++) { const a = rand() * TAU, d = mix(R0 || 0, R, Math.sqrt(rand())), u = x + Math.cos(a) * d, v = z + Math.sin(a) * d; if (fit(G, sp, u, v) && (sp.kind === 'poisson' || (free(G, u, v, sp.r + 0.45) && (sp.tame || sp.id === 'salamandre' || G.I.roadAt(u, v) < 0.6)))) return [u, v]; } return null; }
  function push(G, a, sp) { for (const s of G.I.touch(a.x, a.z)) { if (s.dead || s.t === 'sph' || (s.gone && s.kind !== 'floor') || a.y + sp.h * 1.4 < s.y0 || a.y + 0.08 > s.y1) continue; const r = sp.r * 0.9, dx = a.x - s.x, dz = a.z - s.z; if (s.t === 'cyl') { const d = hyp(dx, dz), m = s.r + r; if (d < m && d > 1e-4 && m - d < 1.5) { a.x = s.x + dx * m / d; a.z = s.z + dz * m / d; a.stuck += 1; } continue; } const c = Math.cos(s.yaw), q = Math.sin(s.yaw), u = dx * c - dz * q, w = dx * q + dz * c, ox = s.hx + r - Math.abs(u), oz = s.hz + r - Math.abs(w); if (ox <= 0 || oz <= 0) continue; const na = ox < oz ? Math.sign(u || 1) * (s.hx + r) : u, nb = ox < oz ? w : Math.sign(w || 1) * (s.hz + r); a.x = s.x + na * c + nb * q; a.z = s.z - na * q + nb * c; a.stuck += 1; } }

  // S'écarte des pieds du pilote et des habitants, sans jamais les bloquer
  function gens(G, a, sp, dt) { const p = G.p, k = Math.min(1, dt * 5), one = (o, m) => { const dx = a.x - o.x, dz = a.z - o.z; if (dx > m || dx < -m || dz > m || dz < -m) return; const d = hyp(dx, dz); if (d < m && d > 1e-3 && Math.abs(o.y - a.y) < 1.5) { a.x += dx / d * (m - d) * k; a.z += dz / d * (m - d) * k; } }; if (!p.ride) one(p, sp.r + 0.38); if (sp.tame && G.folk && G.folk.active) for (const v of G.folk.active) one(v, sp.r + 0.36); }

  // ---- Naissance et départ
  function make(G, F, g, i, x, z) {
    const sp = SP[g.sp], R = g.rand, slot = F.free.pop(); if (slot === undefined) return null; const y = ground(G, x, z), young = i > 1 && i === g.n0 - 1 && ['cerf', 'dromadaire', 'sanglier', 'bouquetin', 'prisme', 'chevre'].includes(g.sp);
    const a = { id: ++F.id, sp: g.sp, g, i, slot, x, y, z, a: R() * TAU, v: 0, vx: 0, vy: 0, vz: 0, w: 0, ph: R(), st: 'idle', t: 0.5 + R() * 4, T: 1, to: 0, gx: x, gz: z, hasGoal: false, sees: 0, scan: R() * 0.3, trust: sp.tame ? 1 : 0, bold: 0.7 + R() * 0.5, size: young ? (g.sp === 'sanglier' ? 0.5 : 0.62) : 0.92 + R() * 0.14, young, male: g.sp === 'cerf' ? i === 0 : g.sp !== 'bouquetin' || i === 0, seed: R(), tint: sp.robes ? sp.robes[Math.floor(R() * sp.robes.length)] : g.tint, grow: 0, gone: 0, hp: sp.hp, air: false, up: 0, tum: 0, tw: 0, hitT: 0, stuck: 0, dev: 0, follow: 0, look: null, lx: 0, ly: 0, lz: 0, fly: 0, flap: 1, pitch: 0, roll: 0, hop: 0, hopH: 0, perch: null, depth: -0.5 - R() * 0.4, swim: false, flash: 0, ch: 0, spk: 4 + R() * 20 };
    if (sp.kind === 'poisson') { a.st = 'nage'; a.y = Math.max(y + 0.25, WATER + a.depth); } if (g.vol) { a.st = 'vol'; a.fly = 1; a.y = g.y; a.a = g.a; a.vx = Math.sin(g.a) * sp.v; a.vz = Math.cos(g.a) * sp.v; } F.list.push(a); g.m.push(a); return a;
  }
  function drop(F, a) { const i = F.list.indexOf(a); if (i >= 0) { F.list.splice(i, 1); F.free.push(a.slot); } const j = a.g.m.indexOf(a); if (j >= 0) a.g.m.splice(j, 1); }
  function group(G, F, key, sp, x, z, n, tint, rand, o) {
    const g = Object.assign({ key, sp, x, z, x0: x, z0: z, n0: n, m: [], tint: tint ? TINTS[tint] : null, robe: tint, rand, goal: 4 + rand() * 12, alarm: 0, vol: false, y: 0, a: rand() * TAU, air: 0, water: null, t: 0, cx: x, cz: z, hunt: 12 + rand() * 30, howl: 25 + rand() * 60, turn: rand() < 0.5 ? 1 : -1, ph: rand() * TAU }, o); const s = SP[sp];
    for (let i = 0; i < n; i++) { const q = g.vol ? [x + rnd() * 6, z + rnd() * 6] : spot(G, s, x, z, s.geant ? 1 : 3 + n * (s.r * 2.2 + 0.7), 0, rand); if (q) make(G, F, g, i, q[0], q[1]); } if (!g.m.length) return null;
    if (s.kind === 'sol' && !s.geant) for (let i = 0; i < 14 && !g.water; i++) { const a = i / 14 * TAU, d = 8 + i * 1.6, u = x + Math.cos(a) * d, v = z + Math.sin(a) * d; if (G.I.wet(u, v)) { const h = ground(G, u, v); if (h > WATER - 0.1 && h < WATER + 0.25) g.water = [u, v]; } }
    F.groups.set(key, g); return g;
  }
  const mill = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + 77; h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
  const CAND = [];
  function scan(G, F) { // peuple les territoires voisins, oublie les lointains
    const p = G.p, I = G.I, k = clamp(F.max / 30, 0.6, 1.2); let n = F.list.length;
    for (const [key, g] of F.groups) { if (!g.m.length) { F.groups.delete(key); if (g.lost) F.cool.set(key, F.t + 55); continue; } const d = hyp(g.cx - p.x, g.cz - p.z); if (d > DROP + (g.vol ? 60 : 0)) { for (const a of g.m.slice()) drop(F, a); F.groups.delete(key); } }
    n = F.list.length; CAND.length = 0; const near = F.fresh ? 12 : NEAR;
    if (hyp(p.x, p.z) < 240) HOME.forEach((h, i) => { const key = 'h' + i, d = hyp(h[1] - p.x, h[2] - p.z); if (!F.groups.has(key) && !(F.cool.get(key) > F.t) && d < FAR + 40 && (F.fresh || d > near)) CAND.push([F.fresh ? i * 4 : d, key, h[1], h[2], h]); });
    for (const s of I.sites) { const V = VILLAGE[s.id]; if (!V || hyp(s.x - p.x, s.z - p.z) > FAR + 40) continue; V.forEach((v, i) => { const key = 'd' + s.id + '_' + i; if (F.groups.has(key) || F.cool.get(key) > F.t) return; const r = rng(mill(s.id + 7, i + 3)); r(); const b = (i / V.length + s.id * 0.37 + r() * 0.12) * TAU, D = s.R * (0.16 + 0.22 * r()), x = s.x + Math.cos(b) * D, z = s.z + Math.sin(b) * D, d = hyp(x - p.x, z - p.z); if (F.fresh || d > 68) CAND.push([d - 90, key, x, z, [v[0], x, z, v[1], 5], r]); }); }
    const ci = Math.floor(p.x / CELL), cj = Math.floor(p.z / CELL); for (let j = cj - 3; j <= cj + 3; j++) for (let i = ci - 3; i <= ci + 3; i++) { const key = i + ',' + j; if (F.groups.has(key) || F.cool.get(key) > F.t) continue; const r = rng(mill(i, j)); r(); const x = (i + 0.2 + r() * 0.6) * CELL, z = (j + 0.2 + r() * 0.6) * CELL, d = hyp(x - p.x, z - p.z); if (d < near || d > FAR || hyp(x, z) < 128 || r() > 0.8) continue; CAND.push([d, key, x, z, null, r]); }
    CAND.sort((a, b) => a[0] - b[0]); let made = 0;
    for (const [, key, x, z, h, r0] of CAND) { if (n >= F.max - 1 || made > (F.fresh ? 40 : 1)) break; let sp, c, tint, rand = r0, X = x, Z = z;
      if (h) { sp = h[0]; c = h[3]; if (!rand) rand = rng(mill(HOME.indexOf(h), 9)); } else { const w = I.biome(x, z); let b = 0; for (let i = 1; i < 6; i++) if (w[i] > w[b]) b = i; const T = LIFE[b]; let t = 0; for (const e of T) t += e[1]; let q = rand() * t, e = T[0]; for (const f of T) { if ((q -= f[1]) <= 0) { e = f; break; } } sp = e[0]; c = e[2] + Math.floor(rand() * (e[3] - e[2] + 1)); tint = e[4]; let lake = null; if (rand() < 0.75) for (let i = 0; i < 6 && !lake; i++) { const u = x + rnd() * 44, v = z + rnd() * 44; if (I.wet(u, v) && ground(G, u, v) < WATER - 0.7) lake = [u, v]; } if (lake && !SP[sp].amphi && sp !== 'heron') { sp = 'carpe'; c = 5; tint = null; X = lake[0]; Z = lake[1]; } }
      const s = SP[sp], solo = sp === 'aigle'; if (!solo && !h) { const near2 = I.sites.some((q) => hyp(q.x - X, q.z - Z) < q.R * 0.8); if (near2) { F.cool.set(key, F.t + 1e6); continue; } } const at = solo ? [X, Z] : spot(G, s, X, Z, h ? h[4] || 10 : 20, 0, rand) || (h && s.tame ? spot(G, s, X, Z, 22, 0, rand) : null); if (!at || (solo && ground(G, X, Z) < -100)) { F.cool.set(key, F.t + 30); continue; }
      c = Math.max(1, Math.round(c * (c > 2 && !s.tame ? k : 1))); c = Math.min(c, F.max - n); const g = group(G, F, key, sp, at[0], at[1], c, tint, rand, solo ? { vol: true, y: ground(G, X, Z) + s.alt, air: 1e9 } : null); if (!g) { F.cool.set(key, F.t + 30); continue; } if (sp === 'cerf' && g.m.length > 1) { /* un mâle, des biches, un faon */ } n += g.m.length; made++; }
    if (F.fresh) for (const a of F.list) a.grow = 1; F.fresh = false;
  }

  // ---- Peur. HO.scare(G, x, z, r) : tout ce qui entend s'enfuit
  function flee(G, a, x, z, t) { const sp = SP[a.sp]; if (a.st === 'ko' || a.gone) return; if (sp.kind === 'oiseau') { if (a.g.air <= 0) { a.g.air = 9 + a.seed * 8; a.g.alarm = Math.atan2(a.x - x, a.z - z); G.fauna.ev.push(['envol', a]); } if (!a.fly) { a.st = 'envol'; a.t = a.i * 0.05 + a.seed * 0.25; } return; } if (sp.kind === 'poisson') { a.to = Math.atan2(a.x - x, a.z - z); a.ch = 1.4; return; } if (sp.geant || sp.shy === 0) { a.st = 'tapi'; a.t = 2 + a.seed; a.v *= 0.3; return; }
    if (a.st !== 'fuite') { G.fauna.ev.push(['fuite', a]); a.dev = 0; } a.st = 'fuite'; a.t = Math.max(a.st === 'fuite' ? a.t : 0, t || 2.6 + a.seed * 1.8); a.to = Math.atan2(a.x - x, a.z - z) + (a.seed - 0.5) * 0.9; a.trust = Math.max(0, a.trust - 0.6); a.follow = 0; }
  const scare = HO.scare = (G, x, z, r) => { const F = G.fauna; if (!F) return; for (const a of F.list) { const d = hyp(a.x - x, a.z - z) + (a.fly ? 14 : 0); if (d < r) flee(G, a, x, z, 2.5 + (1 - d / r) * 3); } };
  // Renversé : il roule, se relève et file. Au bac à sable, un coup très fort le change en lumière
  function knock(G, a, dx, dz, f, n) {
    const sp = SP[a.sp], F = G.fauna; if (a.gone || a.hitT > 0) return; const d = hyp(dx, dz) || 1, k = f / Math.max(0.6, sp.m); a.hitT = 0.25; a.flash = 0.2; a.trust = 0; a.follow = 0; F.ev.push(['choc', a, dx / d, dz / d]);
    if (G.sand) { a.hp -= n; if (a.hp <= 0) { a.gone = 1e-3; a.vx = dx / d * k * 0.4; a.vz = dz / d * k * 0.4; a.g.lost = true; F.ev.push(['lueur', a]); return; } } if (sp.geant) { a.st = 'tapi'; a.t = 3; return; }
    a.vx = dx / d * k; a.vz = dz / d * k; a.vy = Math.min(9, 2.2 + k * 0.35); a.air = true; a.tw = (3.5 + k * 0.55) * (dx * Math.cos(a.a) - dz * Math.sin(a.a) > 0 ? -1 : 1); a.st = 'ko'; a.fly = 0; a.perch = null; a.t = 0.9 + a.seed * 0.7; a.rage = sp.brave && n < 4;
  }
  HO.knockBeast = knock;
  const hurtAt = (G, x, y, z, r, n) => { const F = G.fauna; if (!F) return; for (const a of F.list) { const sp = SP[a.sp], dx = a.x - x, dz = a.z - z, d = Math.max(0, hyp(dx, dz) - sp.r); if (d < r && Math.abs(a.y + sp.h * 0.6 - y) < r + sp.h) knock(G, a, dx || rnd(), dz || rnd(), 4 + Math.min(n, 9) * (1.3 - 0.7 * d / r), n * (1 - 0.6 * d / r)); } };
  if (HO.blast) {
    const blast = HO.blast, cut = HO.cut;
    HO.blast = function (G, x, y, z, r, n, o) { blast(G, x, y, z, r, n, o); if (!G.fauna) return; hurtAt(G, x, y, z, r + 0.4, n); const q = o && o.quiet; scare(G, x, z, q ? r + 7 : r * 3.2 + 14); };
    HO.cut = function (G, m, sx, sz) { cut(G, m, sx, sz); const F = G.fauna, p = G.p; if (!F) return; const w = HO.WEAPONS[p.wep], R = m.reach || w.reach, arc = m.arc === undefined ? (w.arc === undefined ? 0.3 : w.arc) : m.arc; for (const a of F.list) { const sp = SP[a.sp], dx = a.x - p.x, dz = a.z - p.z, d = hyp(dx, dz); if (d < R + 9 && d >= R + sp.r) flee(G, a, p.x, p.z); if (d > R + sp.r || p.hits.has(a) || a.y > p.y + 2.6 || a.y + sp.h * 1.6 < p.y - 0.4 || (!m.all && dx * sx + dz * sz < arc * d && d > sp.r + 0.6)) continue; p.hits.add(a); knock(G, a, dx * 0.7 + sx, dz * 0.7 + sz, 5 + m.dmg * 1.6, m.dmg); G.ev.push(['clash', { x: p.x + dx * 0.7, y: a.y + sp.h * 0.8, z: p.z + dz * 0.7 }]); } };
  }

  // ---- Humeurs
  const habit = (G, F, a, sp) => { // que faire maintenant ?
    const g = a.g, r = Math.random(); a.look = null; a.hasGoal = false; if (a.follow > 0) { a.st = 'suit'; a.t = 1; return; }
    if (a.st === 'marche' || a.st === 'boit' || a.st === 'suit') { if (g.water && a.st === 'marche' && a.drink) { a.drink = false; a.st = 'boit'; a.t = 4 + Math.random() * 5; return; } a.st = Math.random() < sp.graze ? 'broute' : 'idle'; a.t = 2.5 + Math.random() * 6; return; }
    if (sp.howl && g.howl < 0 && a.i === 0) { g.howl = 50 + Math.random() * 70; for (const b of g.m) if (b.st !== 'fuite' && b.st !== 'ko') { b.st = 'hurle'; b.t = 5 + b.seed * 2; b.T = b.i * 0.9; } F.ev.push(['hurle', a]); return; }
    if (r < 0.42) { walkTo(G, a, sp, Math.random); return; } if (r < 0.42 + sp.graze * 0.45) { a.st = 'broute'; a.t = 5 + Math.random() * 9; return; } if (r < 0.62 + sp.rest * 0.8 && Math.random() < sp.rest * 1.6) { a.st = Math.random() < 0.35 ? 'dort' : 'couche'; a.t = 12 + Math.random() * 20; return; } if (r > 0.93 && !sp.lent && !sp.geant && a.sp !== 'grenouille') { a.st = 'gratte'; a.t = 2.4; return; } a.st = 'idle'; a.t = 2 + Math.random() * 5;
  };
  function walkTo(G, a, sp, R) { const g = a.g; let q = null; if (g.water && R() < 0.16) { q = g.water; a.drink = true; } else q = spot(G, sp, g.x, g.z, 3 + g.m.length * (sp.r * 2 + 0.8) + (sp.geant ? 18 : sp.tame ? 5 : 3), 0, R); if (!q) { a.st = 'idle'; a.t = 2; return; } a.gx = q[0]; a.gz = q[1]; a.hasGoal = true; a.st = 'marche'; a.t = 22; }
  function sense(G, F, a, sp) { // toutes les 0,2 s : danger, curiosité, proie
    const p = G.p, g = a.g, dx = p.x - a.x, dz = p.z - a.z, d = hyp(dx, dz), fast = p.speed > 4.5 || p.ride || p.atk > 0 || p.fly; if (p.dead) return;
    if (d < 15 && p.speed < 1.2 && !p.cast && p.atk <= 0) a.trust = Math.min(1, a.trust + 0.035); else if (d < 12 && fast) a.trust = Math.max(0, a.trust - 0.03);
    const shy = sp.shy * a.bold * (fast ? (p.ride ? 1.25 : 1) : p.speed > 1 ? 0.55 : 0.16) * (1 - a.trust * 0.75) * (a.follow > 0 ? 0 : 1) * (a.st === 'curieux' ? 0.5 : 1);
    if (d < shy && Math.abs(p.y - a.y) < 7) { flee(G, a, p.x, p.z); for (const b of g.m) if (b !== a && hyp(b.x - a.x, b.z - a.z) < 16 && b.trust < 0.7) { if (b.st !== 'fuite') { flee(G, b, p.x, p.z); } } return; }
    if (d < sp.shy * 1.9 && (a.st === 'broute' || a.st === 'idle' || a.st === 'marche') && Math.random() < 0.12) { a.st = 'alerte'; a.t = 1.4 + Math.random() * 1.8; a.look = p; a.v *= 0.5; if (Math.random() < 0.3 && sp.voix) F.ev.push(['voix', a]); return; }
    if ((a.st === 'idle' || a.st === 'alerte') && d < 9) a.look = p;
    if (F.still > 2.5 && d < 17 && d > 2.6 + sp.r && sp.curious && a.st !== 'curieux' && a.st !== 'dort' && a.st !== 'pet' && Math.random() < 0.02 * sp.curious * (1 + a.trust * 2) && !g.m.some((b) => b.st === 'curieux')) { a.st = 'curieux'; a.t = 16; a.look = p; }
    if (sp.hunt && g.hunt < 0 && a.i === 0 && (a.st === 'idle' || a.st === 'marche')) { g.hunt = 30 + Math.random() * 40; let best = null, m = 26; for (const b of F.list) if (SP[b.sp].prey && b.st !== 'fuite' && !b.fly) { const e = hyp(b.x - a.x, b.z - a.z); if (e < m) { m = e; best = b; } } if (best) { a.st = 'guette'; a.t = 7; a.prey = best; } }
  }

  // ---- Au sol
  const OK = (G, a, sp, ang, L) => { const x = a.x + Math.sin(ang) * L, z = a.z + Math.cos(ang) * L; return fit(G, sp, x, z) && (sp.kind === 'poisson' || free(G, x, z, sp.r * 0.8)); };
  function steer(G, a, sp, ang, dt, want) { // cap voulu, évite l'eau, le vide et la pente ; vitesse et virage selon l'inertie
    if ((a.sees -= dt) <= 0) { a.sees = 0.12 + a.seed * 0.06; const L = 0.8 + sp.r + a.v * 0.45; a.dev = 0; if (!OK(G, a, sp, ang, L)) { let f = 0; for (let i = 1; i < 6 && !f; i++) { const s = (a.seed < 0.5 ? 1 : -1) * i * 0.55; if (OK(G, a, sp, ang + s, L)) f = s; else if (OK(G, a, sp, ang - s, L)) f = -s; } if (f) a.dev = f; else { a.dev = 3.14; a.stuck += 3; } } if (a.stuck > 8) { a.dev += (a.seed < 0.5 ? 1 : -1) * 1.1; } a.stuck *= 0.6; }
    const e = turn(ang + a.dev - a.a), rot = sp.rot * (sp.geant ? 1 : 1 + 0.5 * Math.min(1, a.v / sp.v)), w = clamp(e * 3.2, -rot, rot); a.w += (w - a.w) * Math.min(1, dt * 7); a.a += a.w * dt; const slow = Math.abs(e) > 1.2 ? 0.35 : 1; want *= slow; const acc = want > a.v ? sp.v * 1.1 + 1 : sp.v * 1.4 + 1; a.v += clamp(want - a.v, -acc * dt, acc * dt);
  }
  const STR = (sp, v) => sp.h * 2.3 * Math.pow(Math.max(0.02, v * v / (9.8 * sp.h)), 0.3) * (sp.lent ? 1.05 : 1.12); // foulée selon la vitesse (règle d'Alexander)
  HO.beastStride = STR;
  function walkStep(G, F, a, sp, dt) {
    const p = G.p, g = a.g; a.t -= dt; let want = 0, ang = a.a;
    switch (a.st) {
      case 'marche': { const dx = a.gx - a.x, dz = a.gz - a.z, d = hyp(dx, dz); ang = Math.atan2(dx, dz); want = d > 14 ? sp.w * 2.4 : sp.w * (0.85 + a.seed * 0.3); if (d < 0.6 + sp.r || a.t < 0) { a.st = 'marche'; habit(G, F, a, sp); want = 0; } break; }
      case 'fuite': { want = sp.v * (0.85 + a.seed * 0.15) * (a.young ? 0.9 : 1); ang = a.to; if (a.t < 0) { a.st = 'alerte'; a.t = 1.5 + a.seed * 2; a.look = p; const d = hyp(a.x - g.x0, a.z - g.z0); if (a.i === 0) { if (d < 45) { g.x = a.x; g.z = a.z; } else { g.x = g.x0; g.z = g.z0; } } } break; }
      case 'curieux': { const dx = p.x - a.x, dz = p.z - a.z, d = hyp(dx, dz); ang = Math.atan2(dx, dz); a.look = p; want = d > 1.5 + sp.r ? Math.min(sp.w, 0.25 + d * 0.12) * (Math.sin(F.t * 0.8 + a.seed * 9) > -0.6 ? 1 : 0) : 0; if (a.t < 0 || F.still <= 0) { a.st = 'idle'; a.t = 2; } break; }
      case 'suit': { const dx = p.x - a.x, dz = p.z - a.z, d = hyp(dx, dz); a.follow -= dt; ang = Math.atan2(dx, dz); a.look = p; want = d > 3.2 + sp.r ? clamp((d - 2.6) * 1.3, sp.w * 0.6, sp.v * 0.92) : 0; if (a.follow <= 0 || d > 40) { a.follow = 0; g.x = a.x; g.z = a.z; a.st = 'idle'; a.t = 3; } break; }
      case 'guette': { const b = a.prey; if (!b || b.gone || a.t < 0) { a.st = 'idle'; a.t = 2; break; } const dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz); ang = Math.atan2(dx, dz); a.look = b; want = sp.w * 0.7; if (d < 8) { a.st = 'chasse'; a.t = 3.2; flee(G, b, a.x, a.z, 4.5); } break; }
      case 'chasse': { const b = a.prey; if (!b || b.gone || a.t < 0) { a.st = 'alerte'; a.t = 2.5; a.prey = null; break; } ang = Math.atan2(b.x - a.x, b.z - a.z); a.look = b; b.to = ang + Math.sin(F.t * 3 + b.seed * 6) * 0.9; b.t = Math.max(b.t, 1); want = Math.min(sp.v, b.v * 0.95 + 0.5); break; }
      case 'charge': { const dx = p.x - a.x, dz = p.z - a.z, d = hyp(dx, dz); ang = Math.atan2(dx, dz); a.look = p; want = sp.v * 0.9; if (d < sp.r + 0.8 && Math.abs(p.y - a.y) < 1.5) { if (!(p.inv > 0) && !(G.dome > 0) && !p.dead) { p.vx += dx / (d || 1) * 9; p.vz += dz / (d || 1) * 9; p.vy = Math.max(p.vy, 3.5); p.ground = false; } F.ev.push(['bouscule', a]); a.st = 'alerte'; a.t = 2; a.look = p; } else if (a.t < 0) { a.st = 'alerte'; a.t = 1.5; } break; }
      case 'pet': { a.look = p; ang = a.a + clamp(turn(Math.atan2(p.x - a.x, p.z - a.z) - a.a), -0.9, 0.9) * 0.3; if (a.t < 0) { if (sp.shy && !sp.geant && a.sp !== 'cerf') { a.follow = sp.tame ? 45 : 22; a.st = 'suit'; a.t = 1; } else { a.st = 'idle'; a.t = 3; } } break; }
      case 'alerte': if (a.look) { const d = turn(Math.atan2((a.look.x || 0) - a.x, (a.look.z || 0) - a.z) - a.a); if (Math.abs(d) > 1.3) ang = a.a + d * 0.5; } if (a.t < 0) habit(G, F, a, sp); break;
      case 'debout': if (a.t < 0) { a.st = 'fuite'; a.t = 2.5 + a.seed; if (a.rage) { a.rage = false; a.st = 'charge'; a.t = 3; F.ev.push(['voix', a]); } } break;
      case 'broute': if (sp.kind !== 'bond' && Math.sin(F.t * 0.55 + a.seed * 20) > 0.72) { want = sp.w * 0.35; } if (a.t < 0) habit(G, F, a, sp); break;
      default: if (a.t < 0) habit(G, F, a, sp);
    }
    // Garde ses distances avec les siens
    if (want > 0) for (const b of g.m) if (b !== a && !b.fly) { const dx = a.x - b.x, dz = a.z - b.z, d = hyp(dx, dz), m = (sp.r * 2.1 + 0.25) * (a.size + b.size) / 2; if (d < m && d > 1e-3) { const k = (m - d) * 0.5 * Math.min(1, dt * 6); a.x += dx / d * k; a.z += dz / d * k; } }
    if (sp.dart && want > 0 && a.st === 'marche') want = Math.sin(F.t * 1.7 + a.seed * 30) > 0.1 ? sp.v * 0.45 : 0; // le lézard file, s'arrête, repart
    if (want < 0.02 && a.v < 0.05 && Math.abs(turn(ang - a.a)) < 0.1) { a.v = 0; a.w *= 0.8; } else steer(G, a, sp, ang, dt, want);
    let v = a.v; if (sp.kind === 'bond') { // bonds : l'élan vient par à-coups, calé sur la phase
      const run = clamp((a.v - 1.2) / 3, 0, 1), L = mix(sp.hop[0], sp.hop[1], run) * a.size, rate = Math.max(1.4 + run * 1.8, a.v / L), rest = (1 - run) * 0.42; if (a.v > 0.04 || a.ph > 0.001) { const q = a.ph; a.ph += rate * dt * (q < rest && a.v < 0.04 ? 0 : 1); if (a.ph >= 1) { a.ph = a.v > 0.04 ? a.ph % 1 : 0; } } a.hop = clamp((a.ph - rest) / (1 - rest), 0, 1); v = a.ph > rest ? a.v / (1 - rest) * (run > 0 ? 1 : 1) : 0; a.hopH = 4 * a.hop * (1 - a.hop) * mix(0.08, 0.14, run) * (a.sp === 'grenouille' ? 1.3 : 1) * a.size;
    } else a.ph = (a.ph + a.v * dt / STR(sp, a.v) / a.size) % 1;
    const nx = a.x + Math.sin(a.a) * v * dt, nz = a.z + Math.cos(a.a) * v * dt; if (v > 0) { if (fit(G, sp, nx, nz) || !fit(G, sp, a.x, a.z)) { a.x = nx; a.z = nz; } else { a.v *= 0.5; a.stuck += 2; a.to += 0.6 * (a.seed < 0.5 ? 1 : -1); if (a.st === 'marche') a.t -= 1; } push(G, a, sp); }
    if (!sp.geant && a.st !== 'charge') gens(G, a, sp, dt); settle(G, a, sp, dt);
  }
  function settle(G, a, sp, dt) { // colle au sol ; si le sol s'est dérobé, il tombe
    const h = ground(G, a.x, a.z); a.swim = false; let y = h; if (sp.amphi && G.I.wet(a.x, a.z) && h < WATER - sp.h * 1.2) { y = WATER - sp.h * 0.9; a.swim = true; } if (h < -100 || a.y > y + 0.35) { a.st = 'ko'; a.t = 0.5; a.air = true; a.vx = Math.sin(a.a) * a.v; a.vz = Math.cos(a.a) * a.v; a.vy = 0; a.tw = 1.2; return; } a.y += (y - a.y) * Math.min(1, dt * 16);
  }
  function tumble(G, F, a, sp, dt) {
    if (a.air) { a.vy -= 20 * dt; a.x += a.vx * dt; a.z += a.vz * dt; a.y += a.vy * dt; a.tum += a.tw * dt; const h = ground(G, a.x, a.z); if (h > -100 && a.y < h && a.y > h - 3) { a.y = h; if (a.vy < -5) { a.vy *= -0.28; a.vx *= 0.6; a.vz *= 0.6; a.tw *= 0.7; F.ev.push(['chute', a]); } else { a.air = false; a.vy = 0; } if (h < WATER - 0.4 && G.I.wet(a.x, a.z) && !a.swim) { a.swim = true; F.ev.push(['plouf', a, 1]); } } else if (a.y < -60) { a.gone = 1; a.g.lost = true; } push(G, a, sp); return; }
    a.vx *= 1 - Math.min(1, dt * 4); a.vz *= 1 - Math.min(1, dt * 4); a.x += a.vx * dt; a.z += a.vz * dt; const v = hyp(a.vx, a.vz), side = Math.round(a.tum / Math.PI) * Math.PI; a.tum += clamp(a.tw, -1, 1) * v * 1.4 * dt; const rest = Math.abs(turn(a.tum)) > 0.6 ? 1.45 * Math.sign(turn(a.tum)) : 0; void side; a.tum = turn(a.tum); a.tum += (rest - a.tum) * Math.min(1, dt * 5) * (v < 2 ? 1 : 0.2); push(G, a, sp); settle(G, a, sp, dt); if (a.air) return; a.t -= dt; if (a.t < 0) { a.st = 'debout'; a.t = 0.75; a.v = 0; a.vx = a.vz = 0; a.to = Math.atan2(a.x - G.p.x, a.z - G.p.z); }
  }

  // ---- Oiseaux
  function guide(G, F, g, dt) { // le point que suit la volée
    const sp = SP[g.sp], p = G.p; g.t += dt; if (g.vol && g.pass) { g.a += Math.sin(g.t * 0.13 + g.ph) * 0.05 * dt; g.cx += Math.sin(g.a) * sp.v * dt; g.cz += Math.cos(g.a) * sp.v * dt; const h = Math.max(ground(G, g.cx, g.cz), WATER); g.y += (Math.max(h > -100 ? h + 26 : 30, 26) + Math.sin(g.t * 0.3) * 2 - g.y) * Math.min(1, dt * 0.3); return; }
    if (g.air > 0) { g.air -= dt; const R = sp.plane ? 19 + 6 * Math.sin(g.t * 0.07 + g.ph) : 13 + 5 * Math.sin(g.t * 0.31), w = sp.v * 0.8 / R * g.turn, ex = g.alarm && g.air > 6 && !sp.plane ? Math.sin(g.alarm) * 22 : 0, ez = g.alarm && g.air > 6 && !sp.plane ? Math.cos(g.alarm) * 22 : 0; g.ph += w * dt; g.px = (g.px || 0) + (ex - (g.px || 0)) * Math.min(1, dt * 0.6); g.pz = (g.pz || 0) + (ez - (g.pz || 0)) * Math.min(1, dt * 0.6); g.cx = g.x + g.px + Math.cos(g.ph) * R; g.cz = g.z + g.pz + Math.sin(g.ph) * R; const h = Math.max(ground(G, g.cx, g.cz), WATER - 0.2, ground(G, g.x, g.z)); g.y = Math.max(h, 0) + sp.alt * (0.8 + 0.25 * Math.sin(g.t * 0.23 + g.turn));
      if (g.air <= 0 && !sp.plane) { const q = spot(G, sp, g.x0 + rnd() * 26, g.z0 + rnd() * 26, 12, 0, Math.random) || [g.x0, g.z0]; if (hyp(q[0] - p.x, q[1] - p.z) < sp.shy + 6) { g.air = 4; } else { g.x = q[0]; g.z = q[1]; for (const a of g.m) if (a.fly && a.st === 'vol') { a.st = 'pose'; const s = spot(G, sp, g.x, g.z, 1.5 + g.m.length * (sp.r * 2 + 0.55), 0, Math.random) || q; a.gx = s[0]; a.gz = s[1]; a.perch = null; } g.goal = 16 + Math.random() * 26; } } }
    else if ((g.goal -= dt) < 0) { g.air = 12 + Math.random() * 16; g.alarm = 0; let lead = null; for (const a of g.m) if (!a.fly && a.st !== 'ko') { a.st = 'envol'; a.t = a.i * 0.12 + a.seed * 0.3; lead = a; } if (lead) F.ev.push(['envol', lead]); }
  }
  function birdStep(G, F, a, sp, dt) {
    const g = a.g, p = G.p; a.t -= dt;
    if (a.st === 'envol') { if (a.t < 0) { a.st = 'vol'; a.vy = 3.4; a.vx = Math.sin(a.a) * 2; a.vz = Math.cos(a.a) * 2; a.up = 0.8; } else { a.v = 0; settle(G, a, sp, dt); return; } }
    if (a.st === 'vol' || a.st === 'pose') {
      a.fly = Math.min(1, a.fly + dt * 3.2); a.up = Math.max(0, a.up - dt); let tx, ty, tz, v = sp.v; const h = Math.max(ground(G, a.x, a.z), G.I.wet(a.x, a.z) ? WATER : -100);
      if (a.st === 'vol') { const lead = g.vol && g.pass ? g.a : Math.atan2(-Math.sin(g.ph) * g.turn, Math.cos(g.ph) * g.turn), s = a.i ? (a.i % 2 ? 1 : -1) : 0, k = Math.ceil(a.i / 2); let ox, oz, oy; if (a.sp === 'grue') { ox = s * k * 2.1; oz = -k * 1.9; oy = -k * 0.12 + Math.sin(F.t * 0.9 + a.seed * 9) * 0.35; } else { const e = F.t * 0.5 + a.seed * 40; ox = Math.sin(e) * (0.8 + g.m.length * 0.28); oz = Math.cos(e * 0.73) * (1.2 + g.m.length * 0.3); oy = Math.sin(e * 1.31) * 1.3; if (sp.plane) ox = oz = oy = 0; } const c = Math.cos(lead), q = Math.sin(lead); tx = g.cx + ox * c + oz * q; tz = g.cz - ox * q + oz * c; ty = g.y + oy; }
      else { tx = a.gx; tz = a.gz; const s = a.perch; if (s && s.dead) { a.st = 'vol'; g.air = 6; return; } ty = s ? s.y1 : Math.max(ground(G, tx, tz), -20); const d = hyp(tx - a.x, tz - a.z); ty += clamp(d * 0.32, 0, 9); v = clamp(d * 1.3, 1.1, sp.v); if (d < 0.35 && a.y - ty < 0.5) { a.fly = 0; a.st = 'idle'; a.t = 1 + Math.random() * 4; a.v = 0; a.y = ty; a.vx = a.vy = a.vz = 0; a.pitch = a.roll = 0; F.ev.push(['pose', a]); return; } if (d > 60 || (hyp(p.x - tx, p.z - tz) < sp.shy * 0.8 && p.speed > 3)) { a.st = 'vol'; g.air = Math.max(g.air, 6); } }
      let dx = tx - a.x, dy = ty - a.y, dz = tz - a.z; const d = hyp(dx, dy, dz) || 1, chase = a.st === 'vol' ? clamp(0.75 + d * 0.09, 0.7, 1.45) : 1, V = v * chase; if (h > -100 && a.y < h + 1.6 && a.st === 'vol') dy = Math.max(dy, d * 0.8); const k = Math.min(1, dt * (a.st === 'pose' ? 3.4 : 1.7)), ux = dx / d * V, uy = clamp(dy / d * V, -5, 4.2), uz = dz / d * V, ow = Math.atan2(a.vx, a.vz); a.vx += (ux - a.vx) * k; a.vz += (uz - a.vz) * k; a.vy += (uy + (a.up > 0 ? 2.4 : 0) - a.vy) * k; a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt; if (h > -100 && a.y < h) a.y = h;
      const hv = hyp(a.vx, a.vz), na = hv > 0.4 ? Math.atan2(a.vx, a.vz) : a.a, da = turn(na - ow); a.a += turn(na - a.a) * Math.min(1, dt * 9); a.roll += (clamp(-da / Math.max(dt, 1e-3) * hv * 0.075, -1.05, 1.05) - a.roll) * Math.min(1, dt * 3.5); a.pitch += (clamp(Math.atan2(a.vy, hv + 0.5), -0.7, 0.8) - a.pitch) * Math.min(1, dt * 5); a.v = hv;
      const need = a.st === 'pose' && d < 5 ? 1.25 : a.up > 0 ? 1.4 : a.vy > 0.6 ? 1.05 : a.sp === 'mesange' ? (Math.sin(F.t * 5.5 + a.seed * 30) > -0.25 ? 1 : 0) : sp.plane ? (Math.sin(F.t * 0.35 + a.seed * 9) > 0.86 ? 0.8 : 0) : a.sp === 'corbeau' ? (Math.sin(F.t * 0.9 + a.seed * 20) > -0.55 ? 0.85 : 0) : a.vy < -1 ? 0 : 0.8; a.flap += (need - a.flap) * Math.min(1, dt * (a.sp === 'mesange' ? 16 : 5)); return;
    }
    a.fly = Math.max(0, a.fly - dt * 5); const s = a.perch; if (s) { if (s.dead) { a.perch = null; flee(G, a, a.x + 1, a.z); } a.v = 0; return; }
    let want = 0, ang = a.a; if (a.st === 'marche') { const dx = a.gx - a.x, dz = a.gz - a.z, d = hyp(dx, dz); ang = Math.atan2(dx, dz); want = sp.w; if (d < 0.25 || a.t < 0) { a.st = 'broute'; a.t = 2 + Math.random() * 4; } } else if (a.t < 0) { const r = Math.random(); if (r < 0.4) { const q = spot(G, sp, g.x, g.z, 1.5 + g.m.length * (sp.r * 2 + 0.6), 0, Math.random); if (q) { a.gx = q[0]; a.gz = q[1]; a.st = 'marche'; a.t = 9; } else a.t = 2; } else if (r < 0.75) { a.st = 'broute'; a.t = 2 + Math.random() * 6; } else { a.st = r < 0.88 ? 'idle' : 'gratte'; a.t = 2 + Math.random() * 4; } }
    if (want > 0 || a.v > 0.02) steer(G, a, sp, ang, dt, want); else { a.v = 0; a.w = 0; } if (sp.hop) { if (a.v > 0.05) { a.ph = (a.ph + dt * a.v / sp.hop[0]) % 1; a.hopH = 4 * a.ph * (1 - a.ph) * 0.05; } else { a.hopH *= 0.7; } } else a.ph = (a.ph + a.v * dt / STR(sp, a.v)) % 1; const nx = a.x + Math.sin(a.a) * a.v * dt, nz = a.z + Math.cos(a.a) * a.v * dt; if (fit(G, sp, nx, nz)) { a.x = nx; a.z = nz; } else a.v = 0; push(G, a, sp); const h = ground(G, a.x, a.z); if (h < -100 || a.y > h + 0.4) { flee(G, a, a.x + 1, a.z); a.st = 'vol'; g.air = Math.max(g.air, 8); a.vy = 2; } else a.y += (h - a.y) * Math.min(1, dt * 14);
  }

  // ---- Poissons : un banc qui tourne, et parfois un saut
  function fishStep(G, F, a, sp, dt) {
    const g = a.g, I = G.I; a.t -= dt; if (a.air) { a.vy -= 11 * dt; a.y += a.vy * dt; a.x += Math.sin(a.a) * a.v * dt; a.z += Math.cos(a.a) * a.v * dt; a.pitch = Math.atan2(a.vy, a.v); if (a.y < WATER - 0.12 && a.vy < 0) { a.air = false; F.ev.push(['plouf', a, 0.6]); a.vy = -1; } if (a.y < ground(G, a.x, a.z) - 0.1) a.y = ground(G, a.x, a.z); return; }
    const e = F.t * 0.21 * g.turn + g.ph + a.i * 0.35 + Math.sin(F.t * 0.3 + a.seed * 9) * 0.4, R = 2.4 + a.seed * 2 + Math.sin(F.t * 0.17 + g.ph) * 1.2, tx = g.x + Math.cos(e) * R, tz = g.z + Math.sin(e) * R; let ang = Math.atan2(tx - a.x, tz - a.z), want = sp.w * (0.7 + 0.5 * Math.min(1.4, hyp(tx - a.x, tz - a.z) * 0.5)); if (a.ch > 0) { a.ch -= dt; ang = a.to; want = sp.v; } steer(G, a, sp, ang, dt, want); const nx = a.x + Math.sin(a.a) * a.v * dt, nz = a.z + Math.cos(a.a) * a.v * dt; if (fit(G, sp, nx, nz)) { a.x = nx; a.z = nz; } else a.a += dt * 4 * (a.seed < 0.5 ? 1 : -1); const b = ground(G, a.x, a.z), y = clamp(WATER + a.depth + Math.sin(F.t * 0.4 + a.seed * 20) * 0.12, b + 0.18, WATER - 0.16); a.vy = (y - a.y) * 1.5; a.y += a.vy * dt; a.pitch += (clamp(a.vy * 0.6, -0.4, 0.4) - a.pitch) * Math.min(1, dt * 4); a.ph += dt * (1.1 + a.v * 1.1); a.roll = 0;
    if (a.t < 0) { a.t = 9 + Math.random() * 26; const L = 2.2; if (!I.wet(a.x, a.z) || b < -100) { a.gone = 1; return; } if (fit(G, sp, a.x + Math.sin(a.a) * L, a.z + Math.cos(a.a) * L)) { a.air = true; a.v = 2.1; a.vy = 4.3; a.y = WATER - 0.1; F.ev.push(['plouf', a, 0.4]); } }
  }

  // ---- La baleine des nuées et son petit : un grand tour lent, entre les îles et les nuages
  function sky(G, F, dt) { const s = F.sky, p = G.p; if (!s.set) { s.set = true; s.ax = p.x; s.az = p.z; s.a = 2.2; s.y = 78; } const k = Math.min(1, dt * 0.03); s.ax += (p.x - s.ax) * k; s.az += (p.z - s.az) * k; if (hyp(p.x - s.ax, p.z - s.az) > 420) { s.ax = p.x; s.az = p.z; } const R = 175 + 40 * Math.sin(F.t * 0.021); s.a += 6.5 / R * dt; const x = s.ax + Math.cos(s.a) * R, z = s.az + Math.sin(s.a) * R; s.vx = (x - s.x) / Math.max(dt, 1e-3); s.vz = (z - s.z) / Math.max(dt, 1e-3); s.x = x; s.z = z; s.y = 74 + 13 * Math.sin(F.t * 0.045) + clamp(p.y * 0.5, 0, 40); s.vy = 13 * 0.045 * Math.cos(F.t * 0.045); s.ph = F.t * 0.16; if ((s.song -= dt) < 0) { s.song = 38 + Math.random() * 50; F.ev.push(['baleine', s]); } }

  // ---- Pas de temps
  HO.stepFauna = function (G, dt) {
    const F = state(G), p = G.p, slow = G.slow > 0 ? 0.12 : 1; F.k = slow; dt = Math.min(dt, 0.05) * slow; if (dt <= 0) return; F.t += dt; F.still = p.speed < 0.6 && !(p.atk > 0) && !p.cast && !p.dead ? F.still + dt : 0;
    if (F.lx === undefined || hyp(p.x - F.lx, p.z - F.lz) > 25) { F.fresh = true; F.scan = 0; F.sky.set = F.sky.set && F.lx !== undefined && hyp(p.x - F.lx, p.z - F.lz) < 420; for (const a of F.list.slice()) if (hyp(a.x - p.x, a.z - p.z) > DROP) drop(F, a); for (const [k, g] of F.groups) if (!g.m.length) F.groups.delete(k); } F.lx = p.x; F.lz = p.z;
    if ((F.scan -= dt) <= 0) { F.scan = 0.5; scan(G, F); if ((F.pass -= 0.5) < 0) { F.pass = 70 + Math.random() * 60; const n = Math.min(F.max < 20 ? 3 : 7, F.max + 3 - F.list.length, F.free.length); if (n > 2) { const a = Math.random() * TAU, x = p.x - Math.sin(a) * 135 + Math.cos(a) * rnd() * 90, z = p.z - Math.cos(a) * 135 - Math.sin(a) * rnd() * 90; group(G, F, 'v' + F.id, 'grue', x, z, n, null, Math.random, { vol: true, pass: true, a, y: Math.max(ground(G, x, z), 0) + 34, air: 1e9, cx: x, cz: z }); F.ev.push(['passage', { x, y: 40, z }]); } } }
    sky(G, F, dt);
    for (const g of F.groups.values()) { const sp = SP[g.sp]; g.hunt -= dt; g.howl -= dt; if (sp.kind === 'oiseau') guide(G, F, g, dt); else { let x = 0, z = 0; for (const a of g.m) { x += a.x; z += a.z; } if (g.m.length) { g.cx = x / g.m.length; g.cz = z / g.m.length; } if ((g.goal -= dt) < 0) { g.goal = 25 + Math.random() * 30; const q = spot(G, sp, g.x0, g.z0, sp.geant ? 34 : sp.tame ? 8 : 24, 0, Math.random); if (q) { g.x = q[0]; g.z = q[1]; for (const a of g.m) if (a.st === 'broute' || a.st === 'idle') a.t = Math.min(a.t, a.seed * 4); } } } }
    for (let i = F.list.length - 1; i >= 0; i--) {
      const a = F.list[i], sp = SP[a.sp]; a.grow = Math.min(1, a.grow + dt * 1.4); a.hitT = Math.max(0, a.hitT - dt); a.flash = Math.max(0, a.flash - dt); if (a.gone) { a.gone += dt / 1.1; a.x += a.vx * dt; a.z += a.vz * dt; a.y += dt * 0.5; if (a.gone >= 1) drop(F, a); continue; }
      for (const s of G.spells) if ((s.k === 1 || s.k === 7) && !sp.geant) { const dx = s.x - a.x, dz = s.z - a.z, d = hyp(dx, dz); if (d < 11 && d > 0.4) { if (a.st !== 'ko') { a.st = 'ko'; a.air = true; a.vy = 3; a.tw = 5; a.fly = 0; } a.air = true; a.t = 1; const c = s.k === 7 ? 1 : 0.35; a.vx += (dx / d * 26 - dz / d * 26 * c) * dt; a.vz += (dz / d * 26 + dx / d * 26 * c) * dt; a.vy += (a.y < s.y + 5 ? 30 : 8) * dt; const m = hyp(a.vx, a.vz); if (m > 13) { a.vx *= 13 / m; a.vz *= 13 / m; } } } else if (s.k === 9 && !s.hit.has(a) && sp.kind !== 'oiseau' && !sp.geant) { const u = (a.x - s.x) * s.dx + (a.z - s.z) * s.dz, v = -(a.x - s.x) * s.dz + (a.z - s.z) * s.dx; if (Math.abs(v) < 13 && u > 0 && u < s.r + 1) { s.hit.add(a); knock(G, a, s.dx, s.dz, 15, 2); } }
      if (a.st === 'ko') { tumble(G, F, a, sp, dt); continue; } if ((a.scan -= dt) < 0 && !a.fly && a.st !== 'pet' && a.st !== 'debout' && a.st !== 'charge' && a.st !== 'fuite') { a.scan = 0.2; sense(G, F, a, sp); }
      a.spk -= dt; if (a.spk < 0) { a.spk = 9 + Math.random() * 26; if (sp.voix && !sp.howl) F.ev.push(['voix', a]); }
      if (sp.kind === 'oiseau') birdStep(G, F, a, sp, dt); else if (sp.kind === 'poisson') fishStep(G, F, a, sp, dt); else walkStep(G, F, a, sp, dt);
    }
    if (F.ev.length > 60) F.ev.splice(0, F.ev.length - 60);
  };

  // ---- Caresser
  HO.petAction = function (G) { const F = G.fauna, p = G.p; if (!F || p.ride || p.swim || p.speed > 3.5 || p.atk > 0) return null; let best = null, m = 1e9; for (const a of F.list) { const sp = SP[a.sp]; if (!sp.pet || a.gone || a.fly || a.swim || a.st === 'ko' || a.st === 'fuite' || a.st === 'debout' || a.st === 'charge' || a.st === 'pet') continue; const d = hyp(a.x - p.x, a.z - p.z) - sp.r; if (d < 1.6 && d < m && Math.abs(a.y - p.y) < 1.6) { m = d; best = a; } } return best && !(HO.folkAction && HO.folkAction(G)) ? { id: 'pet', a: best, name: 'Caresser' } : null; }; // parler à quelqu'un passe avant
  HO.actFauna = function (G) { const q = HO.advAction(G); if (!q || q.id !== 'pet') return false; const a = q.a, p = G.p; a.st = 'pet'; a.t = 2.6; a.trust = 1; a.v = 0; a.look = p; p.face = Math.atan2(a.x - p.x, a.z - p.z); G.fauna.ev.push(['pet', a]); return true; };
  HO.makeBeast = make; void vn; void down;
})(globalThis.HO);
