// Règles de l'aventure, sans affichage : île, collisions, ennemis, quête. Testé par tests/adv.js.
(function (HO) {
  const { clamp } = HO, { ease, mix, rng, vn, fbm } = HO.maths, hyp = HO.hyp, WATER = 1.2;

  // ---- Lieux et chemins [x, z, hauteur, rayon plat]
  const PLACE = HO.PLACES = { camp: [0, 62, 4.5, 13], ruines: [-60, 6, 7, 15], poste: [62, 2, 8, 15], temple: [0, -66, 14, 21], dock: [64, 56, 5.5, 7] };
  HO.PLACE_NAMES = { camp: 'Camp du naufrage', ruines: 'Cercle des monolithes', poste: 'Avant-poste des sentinelles', temple: 'Temple du Phare', dock: 'Îlots suspendus' };
  const ROADS = HO.ROADS = [
    [[0, 62, 4.5], [-22, 42, 4.2], [-36, 18, 4.6], [-60, 6, 7]], [[0, 62, 4.5], [30, 48, 4.4], [42, 20, 4.4], [62, 2, 8]],
    [[0, 62, 4.5], [34, 64, 5], [64, 56, 5.5]], [[-36, 18, 4.6], [-26, -18, 5.5], [0, -40, 9], [0, -66, 14]], [[42, 20, 4.4], [32, -14, 5], [0, -40, 9]]];
  const edge = (x, z) => { const a = Math.atan2(z, x); return 106 + 7 * Math.sin(a * 3 + 1) + 4 * Math.sin(a * 7) + 2 * Math.sin(a * 13 + 2); };
  function onRoad(x, z) { // distance au chemin le plus proche, et sa hauteur
    let best = 1e9, h = 0;
    for (let i_0 = 0, l_1 = ROADS; i_0 < l_1.length; i_0++) { const r = l_1[i_0]; for (let i = 0; i < r.length - 1; i++) {
      const a = r[i], b = r[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1), d = hyp(x - a[0] - dx * t, z - a[1] - dz * t);
      if (d < best) { best = d; h = mix(a[2], b[2], t); }
    } }
    return [best, h];
  }
  function shape(x, z) {
    let h = 3.6 + 6 * (fbm(x * 0.02 + 5, z * 0.02 + 9) - 0.3) + 0.8 * fbm(x * 0.12, z * 0.12);
    for (let i_2 = 0, l_3 = [[-50, -58, 24, 27], [48, -58, 21, 19], [-76, 52, 17, 11], [30, 86, 11, 6], [-88, -18, 13, 10], [92, -26, 12, 9]]; i_2 < l_3.length; i_2++) { const vi_2 = l_3[i_2], bx = vi_2[0], bz = vi_2[1], r = vi_2[2], k = vi_2[3]; const d = hyp(x - bx, z - bz) / r; h += k * Math.exp(-d * d) * (0.75 + 0.5 * fbm(x * 0.09, z * 0.09)); }
    h = mix(-3.2, h, ease(11, 27, hyp(x - 3, (z - 14) * 1.05) + 4 * (vn(x * 0.09, z * 0.09) - 0.5)));
    const q_4 = onRoad(x, z), d = q_4[0], rh = q_4[1]; h = mix(rh + 0.18 * vn(x * 0.3, z * 0.3), h, ease(3, 10, d));
    for (const k in PLACE) { const p = PLACE[k]; h = mix(p[2], h, ease(p[3], p[3] + 9, hyp(x - p[0], z - p[1]))); }
    return h;
  }

  HO.makeIsland = function () {
    const rnd = rng(4242), L = HO.makeLand({ shape, road: (x, z) => 1 - ease(1.6, 3.8, onRoad(x, z)[0] + 1.6 * (vn(x * 0.4, z * 0.4) - 0.5)) }), { height, slope } = L, inside = (x, z) => hyp(x, z) < edge(x, z) - 0.5;

    // ---- Obstacles. type : cyl (r), box (hx, hz, yaw), sph (décor seulement). col et emi servent au ray tracing.
    const solids = [], put = (o) => { o.home = true; solids.push(L.put(o)); return o; }, STONE = [0.42, 0.38, 0.32], NONE = [0, 0, 0];
    const cyl = (kind, x, z, r, y0, y1, col, emi, o) => put(Object.assign({ t: 'cyl', kind, x, z, r, y0, y1, col: col || STONE, emi: emi || NONE }, o));
    const box = (kind, x, y, z, hx, hy, hz, yaw, col, emi, o) => put(Object.assign({ t: 'box', kind, x, z, hx, hz, yaw: yaw || 0, y0: y - hy, y1: y + hy, col: col || STONE, emi: emi || NONE }, o));
    const RUNES = HO.RUNES = [[0.1, 0.85, 1], [1, 0.42, 0.1], [0.55, 1, 0.2], [1, 0.25, 0.6], [0.6, 0.3, 1]];
    // Cercle des monolithes
    const [rx, rz, ry] = PLACE.ruines; cyl('floor', rx, rz, 11, ry - 1, ry + 0.25);
    const stones = RUNES.slice(0, 4).map((c, i) => { const a = i * Math.PI / 2 + Math.PI / 4; return box('rune', rx + Math.cos(a) * 7, ry + 1.9, rz + Math.sin(a) * 7, 0.65, 1.9, 0.35, -a + Math.PI / 2, [0.2, 0.2, 0.22], c.map((q) => q * 0.7), { rune: i }); });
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
    const freeAt = (x, z, r) => { if (!inside(x * 1.05, z * 1.05) || onRoad(x, z)[0] < 3 + r) return false; for (const k in PLACE) if (hyp(x - PLACE[k][0], z - PLACE[k][1]) < PLACE[k][3] + 3 + r) return false; for (let i_5 = 0, l_6 = solids; i_5 < l_6.length; i_5++) { const s = l_6[i_5]; if (hyp(x - s.x, z - s.z) < (s.r || 2) + r + 1.2) return false; } return true; };
    const scatter = (count, r, ok, make) => { for (let i = 0, k = 0; k < count && i < count * 60; i++) { const x = (rnd() - 0.5) * 216, z = (rnd() - 0.5) * 216, y = height(x, z); if (y > -100 && freeAt(x, z, r) && ok(y, slope(x, z))) { make(x, z, y); k++; } } };
    scatter(95, 1.6, (y, s) => y > WATER + 0.9 && s < 0.75, (x, z, y) => { const k = 0.8 + rnd() * 0.7, warm = rnd(), c = cyl('tree', x, z, 0.38 * k, y - 0.5, y + 5.2 * k, [0.2, 0.13, 0.1], NONE, { k, turn: rnd() * 6.28, warm }); put({ t: 'sph', kind: 'leaves', x, z, y: y + 5.9 * k, r: 2.5 * k, col: warm < 0.72 ? [0.75, 0.16, 0.08] : [0.8, 0.42, 0.08], emi: NONE, of: c }); });
    scatter(34, 1, (y, s) => y > WATER + 0.15 && y < 5.5 && s < 0.8, (x, z, y) => { const k = 0.6 + rnd() * 1.5, c = cyl('shroom', x, z, 0.22 * k, y - 0.3, y + 1.9 * k, [0.5, 0.6, 0.6], NONE, { k, turn: rnd() * 6.28 }); put({ t: 'sph', kind: 'cap', x, z, y: y + 1.75 * k, r: 0.8 * k, col: [0.1, 0.4, 0.45], emi: [0.15, 1.5, 1.4], of: c }); });
    scatter(75, 1.4, (y) => y > WATER - 2, (x, z, y) => { const r = 0.6 + Math.pow(rnd(), 2) * 2.4; cyl('rock', x, z, r * 0.85, y - 1, y + r * 0.8, [0.34, 0.31, 0.3], NONE, { size: r, turn: rnd() * 6.28 }); });
    scatter(22, 1, (y, s) => y > WATER + 0.3, (x, z, y) => { const k = 0.7 + rnd() * 1.1, c = RUNES[Math.floor(rnd() * 2)]; cyl('crystal', x, z, 0.45 * k, y - 0.4, y + 2.1 * k, c.map((q) => q * 0.5), c.map((q) => q * 1.1), { k, turn: rnd() * 6.28, tint: c }); });

    // ---- Éclats à ramasser
    const shards = [], sh = (x, z, y) => shards.push({ id: shards.length, x, z, y: (y === undefined ? Math.max(height(x, z), WATER) : y) + 0.9 });
    for (const r of ROADS) for (let i = 0; i < r.length - 1; i++) sh(mix(r[i][0], r[i + 1][0], 0.55) + (i % 2 ? 1.6 : -1.6), mix(r[i][1], r[i + 1][1], 0.55));
    for (const i of [1, 3, 5, 7]) sh(isles[i].x, isles[i].z, isles[i].y1);
    scatter(12, 0.4, (y, s) => s < 0.6 && y > WATER, (x, z) => sh(x, z));

    const homeShards = shards.length; for (const p of L.sites) for (let i = 0; i < 3; i++) { const a = p.id + i * 2.1, R = p.R * (p.type === 'altar' ? 0.95 : 1.1); sh(p.x + Math.cos(a) * R, p.z + Math.sin(a) * R); }
    // Toits de Port-Altaïr : à la fin, car les numéros des éclats sont dans les sauvegardes
    for (const e of (HO.CITE && HO.CITE.eclats) || []) sh(...e);
    // Lanternes le long des chemins
    for (const r of ROADS) for (let i = 0; i < r.length - 1; i++) { const a = r[i], b = r[i + 1], l = hyp(b[0] - a[0], b[1] - a[1]), k = Math.floor(l / 15); for (let j = 1; j < k; j++) { const t = j / k, side = j % 2 ? 3 : -3, x = a[0] + (b[0] - a[0]) * t - (b[1] - a[1]) / l * side, z = a[1] + (b[1] - a[1]) * t + (b[0] - a[0]) / l * side, y = height(x, z), c = cyl('lamp', x, z, 0.1, y - 0.1, y + 1.9, METAL); put({ t: 'sph', kind: 'glow', x, z, y: y + 1.6, r: 0.17, col: NONE, emi: [5, 2.8, 1.1], of: c }); } }
    for (const s of solids.slice()) if (s.kind === 'mast') put({ t: 'sph', kind: 'glow', x: s.x, z: s.z, y: s.y1 + 0.1, r: 0.26, col: NONE, emi: [5, 1.3, 0.5], of: s });
    // Les sols de pierre sont faits de dalles, cassables une par une
    for (const s of solids) if (s.kind === 'floor') { const w = 2.4, m = Math.ceil((s.r + 0.7) / w), W = (s.r + 0.7) / m; s.rings = []; s.gone = new Set(); let base = 0; for (let i = 0; i < m; i++) { const c = i ? Math.round(6.2832 * (i + 0.5) * W / 2.8) : 1; s.rings.push({ a: i * W, b: (i + 1) * W, n: c, base }); base += c; } s.count = base; }
    const tile = (s, x, z) => { const d = hyp(x - s.x, z - s.z), i = Math.min(s.rings.length - 1, Math.floor(d / s.rings[0].b)), r = s.rings[i]; return r.base + Math.floor(HO.mod(Math.atan2(z - s.z, x - s.x), 6.28319) / 6.28319 * r.n) % r.n; };

    return Object.assign(L, { home: solids, homeShards, tile, reset() { fire.out = false; return L.heal(); }, stones, altar, shrine, gate, fire, npc, isles, shards,
      hearts: [{ id: 'ruines', x: rx, z: rz, y: ry + 1.9 }, { id: 'poste', x: px, z: pz, y: py + 1.3 }, { id: 'dock', x: top.x, z: top.z, y: top.y1 + 1.2, on: top }] });
  };

  // ---- Partie
  const R = 0.38, TALL = 1.7;
  HO.newAdventure = function (I, old, sand) {
    const back = I.edited; I.reset(); old = sand ? { met: 1, hearts: { ruines: 1, poste: 1, dock: 1 }, placed: 1, boss: 1, done: 1 } : old || {};
    const G = { I, sand: !!sand, t: 0, ev: [], broken: 0, falls: [], loose: [], spells: [], shells: [], lifts: [], slow: 0, dome: 0, dirty: back && back.size ? new Set(back) : null, found: new Set((old.found || []).filter((i) => I.sites[i])), camps: new Map(), clear: new Set(), here: null, campT: 0, q: { met: !!old.met, hearts: Object.assign({}, old.hearts), placed: !!old.placed, boss: !!old.boss, done: !!old.done }, shards: new Set(old.shards || []), ups: Math.min(old.ups || 0, 3), check: HO.PLACES[old.check] || I.sites[old.check] ? old.check : 'camp', foes: [], shots: [], waves: [], puzzle: { state: old.hearts && old.hearts.ruines ? 'won' : 'idle', seq: [], step: 0, t: 0, lit: -1 }, talk: null,
      p: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: Math.PI, hp: 5, max: 5, ground: false, jumps: 0, coyote: 0, atk: 0, combo: 0, safe: 0, dead: 0, swim: false, on: null, speed: 0, mv: 0, mt: 0, buf: 0, hits: new Set(), lastAtk: -9, roll: null, cdDash: 0, air: 0, inv: 0, climb: null, fly: false, fuel: 1.5, mana: 100, cd: new Array(24).fill(0), wep: 0, ride: false, aimed: false, cast: null, sel: 0, aim: { x: 0, y: 0, z: 0 } } };
    if (sand || !G.q.hearts.poste) { const [x, z, y] = HO.PLACES.poste; for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.5; G.foes.push(foe(x + Math.cos(a) * 6, y + 1.5, z + Math.sin(a) * 6, 'drone')); } }
    for (const [x, z] of [[-30, -14], [20, -28], [38, 34]]) G.foes.push(foe(x, I.height(x, z) + 1.5, z, 'drone'));
    if (G.q.placed && !G.q.boss) callBoss(G); if (HO.known && HO.known(G).w.has(old.wep)) G.p.wep = old.wep;
    if (HO.newArmure) G.p.arm = HO.newArmure(old.arm);
    G.p.max = 5 + (G.ups > 0 ? 1 : 0) + (G.ups > 2 ? 2 : 0); spawn(G); return G;
  };
  // Orso transforme les éclats : [éclats réunis, effet]
  HO.UPS = [[6, 'un cœur de vie en plus'], [14, 'une lame deux fois plus tranchante'], [24, 'deux cœurs de vie en plus']];
  HO.packAdventure = (G) => ({ met: G.q.met, hearts: G.q.hearts, placed: G.q.placed, boss: G.q.boss, done: G.q.done, shards: [...G.shards], ups: G.ups, check: G.check, found: [...G.found], wep: G.p.wep, arm: HO.packArmure && HO.packArmure(G.p.arm) });
  const foe = (x, y, z, kind) => ({ kind, x, y, z, hx: x, hy: y, hz: z, vx: 0, vz: 0, hp: kind === 'boss' ? 18 : 3, max: kind === 'boss' ? 18 : 3, r: kind === 'boss' ? 1.7 : 0.55, cd: 1.5 + Math.random(), st: 'idle', t: 0, face: 0, flash: 0, stun: 0, aware: false, n: 0 });
  function callBoss(G, at) { const [x, z, y] = G.arena = at || HO.PLACES.temple; G.foes = G.foes.filter((f) => f.kind !== 'boss'); const b = foe(x, y + 9, z - 4, 'boss'); b.hy = y + 2.1; b.cd = 3; G.foes.push(b); G.boss = b; G.ev.push(['boss']); }
  function spawn(G) {
    const p = G.p, site = G.I.sites[G.check], P = site ? [site.stele.x, site.stele.z, site.y] : HO.PLACES[G.check], off = site ? [1.5, 3.4] : { camp: [0, -5], ruines: [9, 1], poste: [-10, 9], temple: [0, 15], dock: [-4, 0] }[G.check];
    p.ride = p.verrou = p.doux = false; Object.assign(p, { x: P[0] + off[0], z: P[1] + off[1], vx: 0, vy: 0, vz: 0, hp: p.max, dead: 0, safe: 1.5, atk: 0, ground: true, on: null }); p.y = floor(G, p.x, p.z, P[2] + 3)[0]; if (p.y < -100) land(G); p.face = site ? Math.atan2(P[0] - p.x, P[1] - p.z) : Math.atan2(-p.x, -p.z);
    p.lx = p.x; p.ly = p.y; p.lz = p.z; G.shots.length = G.waves.length = 0; p.roll = p.climb = p.cast = null; p.fly = false; if (HO.dropHeld) HO.dropHeld(G);
  }
  // Voyage immédiat vers un lieu connu
  HO.travel = function (G, id) { G.check = id; const hp = G.p.hp; spawn(G); G.p.hp = hp; if (G.q.placed && !G.q.boss && !G.sand) callBoss(G); G.ev.push(['jumped'], ['place', id]); };
  HO.equip = function (G, k) { const p = G.p; if (!HO.known(G).w.has(k)) { G.ev.push(['deny'], ['say', 'Cette arme attend dans un sanctuaire']); return false; } if (p.wep === k) return true; p.wep = k; p.atk = 0; p.buf = 0; p.mv = 0; G.ev.push(['equip', k]); return true; };
  // Les gardiens des lieux n'existent que lorsqu'on approche
  const CALM = new Set(['city', 'citadel', 'forge', 'cloister', 'dome', 'marsh']); // lieux habités : les sentinelles rôdent dehors
  const BAND = { city: 3, fort: 6, citadel: 3, forge: 3, bones: 4, sunken: 4, watch: 3, blades: 5, obelisks: 4, garden: 3, cloister: 3, arena: 7, dome: 3, altar: 2, marsh: 2, tree: 3, village: 0 };
  function camps(G, dt) {
    const p = G.p, I = G.I; if ((G.campT -= dt) > 0) return; G.campT = 0.4; let here = null; if (Math.abs(p.x) + Math.abs(p.z) < 150) { G.here = null; return; }
    for (let i_7 = 0, l_8 = I.sites; i_7 < l_8.length; i_7++) { const s = l_8[i_7]; const d = hyp(s.x - p.x, s.z - p.z), c = G.camps.get(s.id); if (d < s.R + 12) here = s;
      if (!c && d < 110 && !G.clear.has(s.id)) { const n = HO.QUIET && HO.QUIET.has(s.id) ? 0 : BAND[s.type] || 0, l = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + s.id, R = CALM.has(s.type) ? s.R + 22 : s.R * 0.42 + 2, x = s.x + Math.cos(a) * R, z = s.z + Math.sin(a) * R; if (CALM.has(s.type) && I.rim(x, z) < 6) continue; const f = foe(x, Math.max(I.height(x, z), I.WATER) + 1.5, z, 'drone'); if (i === 0 && n > 3) { f.big = true; f.hp = f.max = 9; f.r = 1; } l.push(f); G.foes.push(f); } G.camps.set(s.id, l); }
      if (c && d > 200) { if (c.length && !c.some((f) => f.hp > 0)) G.clear.add(s.id); G.foes = G.foes.filter((f) => !c.includes(f)); G.camps.delete(s.id); }
      const q = s.stele; if (!G.found.has(s.id) && hyp(q.x - p.x, q.z - p.z) < 3.4 && Math.abs(p.y - s.y) < 4) { G.found.add(s.id); if (!G.sand) { G.check = s.id; p.hp = p.max; } G.ev.push(['gift', s, HO.GIFTS && HO.GIFTS[s.id]], ['save']); } }
    if (here !== G.here) { G.here = here; if (here) G.ev.push(['place', here.id]); }
  }
  function land(G) { const p = G.p, x = p.x, z = p.z; for (let i = 0; i < 900; i++) { const a = i * 2.4, r = 0.6 * Math.sqrt(i) * 2; p.x = x + Math.cos(a) * r; p.z = z + Math.sin(a) * r; if (G.I.rim(p.x, p.z) > 4) { p.y = floor(G, p.x, p.z, 60)[0]; if (p.y > -9 && (i > 400 || p.y < G.I.height(p.x, p.z) + 4)) return; /* pas sur un toit */ } } p.x = x; p.z = z; p.y = 30; } // sol encore debout le plus proche
  function floor(G, x, z, y) { // sol le plus haut sous les pieds
    let g = G.I.height(x, z), on = null;
    for (let i_9 = 0, l_a = G.I.touch(x, z); i_9 < l_a.length; i_9++) { const s = l_a[i_9];
      if (s.dead || s.t === 'sph' || s.y1 > y + 0.55 || s.y1 <= g) continue;
      if (s.t === 'cyl') { if (hyp(x - s.x, z - s.z) > s.r + (s.gone ? 0.7 : 0.12) || (s.gone && s.gone.has(G.I.tile(s, x, z)))) continue; } else { const c = Math.cos(s.yaw), q = Math.sin(s.yaw), dx = x - s.x, dz = z - s.z; if (Math.abs(dx * c - dz * q) > s.hx + 0.12 || Math.abs(dx * q + dz * c) > s.hz + 0.12) continue; }
      g = s.y1; on = s;
    }
    return [g, on];
  }
  HO.floorAt = floor;
  function push(G, p, r, tall) { // écarte des murs, troncs et rochers ; renvoie l'obstacle touché
    let touch = null;
    for (let i_b = 0, l_c = G.I.touch(p.x, p.z); i_b < l_c.length; i_b++) { const s = l_c[i_b];
      if (s.dead || s.t === 'sph' || s.gone || p.y + tall < s.y0 || p.y + 0.5 > s.y1) continue;
      const dx = p.x - s.x, dz = p.z - s.z;
      if (s.t === 'cyl') { const d = hyp(dx, dz), m = s.r + r; if (d < m) { if (p.verrou && s.y0 > p.y + 0.9) { p.y = s.y0 - tall - 0.01; if (p.vy > 0) p.vy = 0; continue; } const k = d > 1e-4 ? m / d : 0; p.x = s.x + (k ? dx * k : m); p.z = s.z + dz * k; touch = s; } continue; }
      const c = Math.cos(s.yaw), q = Math.sin(s.yaw), a = dx * c - dz * q, b = dx * q + dz * c, ox = s.hx + r - Math.abs(a), oz = s.hz + r - Math.abs(b);
      if (ox <= 0 || oz <= 0) continue;
      if ((s.bat !== undefined || p.verrou) && s.y0 > p.y + 0.9) { p.y = s.y0 - tall - 0.01; if (p.vy > 0) p.vy = 0; continue; } // plafond d'un immeuble : on s'y cogne au lieu d'être poussé dehors
      const na = ox < oz ? Math.sign(a || 1) * (s.hx + r) : a, nb = ox < oz ? b : Math.sign(b || 1) * (s.hz + r); p.x = s.x + na * c + nb * q; p.z = s.z - na * q + nb * c; touch = s;
    }
    return touch;
  }
  // Habitants, foule et circulation n'avancent qu'une fois par image : le pilote, lui, est calculé en plusieurs petits pas. G.vie = durée à leur donner (0 : pas maintenant), réglée par js/main.js
  HO.vie = (G, dt) => (G.vie === undefined ? dt : G.vie);
  HO.force = () => 0; HO.poids = () => 1; // sans armure ; js/blindage.js les remplace
  function hurt(G, x, z, n) {
    if (HO.encaisse && HO.encaisse(G, x, z, n)) return; // l'armure prend le coup
    const p = G.p; if (G.sand || G.talk || G.dome > 0 || p.safe > 0 || p.inv > 0 || p.dead) return; p.roll = p.cast = null;
    if (HO.debloque) HO.debloque(G, 'coup'); p.hp -= n; p.safe = 1.1; const d = hyp(p.x - x, p.z - z) || 1; p.vx += (p.x - x) / d * 9; p.vz += (p.z - z) / d * 9; p.vy = Math.max(p.vy, 4); p.ground = false; G.ev.push(['hurt']);
    if (p.hp <= 0) { p.dead = 2.4; G.ev.push(['dead']); }
  }

  // Frappes : T durée, h0-h1 lame dangereuse, c enchaînement possible, s0-s1 pas en avant
  const SWORD = [{ T: 0.56, h0: 0.17, h1: 0.3, c: 0.34, dmg: 1, s0: 0.1, s1: 0.26, step: 5 }, { T: 0.52, h0: 0.13, h1: 0.26, c: 0.32, dmg: 1, s0: 0.07, s1: 0.22, step: 4.5 }, { T: 0.68, h0: 0.15, h1: 0.42, c: 0.46, dmg: 2, s0: 0.12, s1: 0.4, step: 3.5, all: true }, { T: 0.86, h0: 0.37, h1: 0.46, c: 0.64, dmg: 3, s0: 0.2, s1: 0.4, step: 4.5, smash: true }, { T: 0.5, h0: 0.12, h1: 0.28, c: 0.3, dmg: 1, s0: 0.05, s1: 0.2, step: 3 }, { T: 0.9, h0: 0.16, h1: 8, c: 9.3, dmg: 2, s0: 0, s1: 0, step: 0 }];
  const moves = (p) => (HO.WEAPONS ? HO.WEAPONS[p.wep].m : SWORD);
  HO.hitFoe = function (G, f, n, dx, dz, kick) {
    if (G.p.arm && G.p.atk > 0 && f.hp > 0) G.p.arm.poing = G.p.arm.k; // éclat dans les poings
    if (f.hp <= 0) return; f.hp -= n; f.flash = 0.18; f.aware = true; if (f.kind === 'drone') { f.stun = 0.5; f.vx = dx * kick; f.vz = dz * kick; f.st = 'idle'; } G.ev.push(['hit', f, n]); if (f.hp > 0) return; G.ev.push(['kill', f]); if (G.sand) return;
    if (f.kind === 'boss') { G.q.boss = true; G.waves.length = G.shots.length = 0; G.ev.push(['save'], ['say', 'Le Phare se rallume !']); } else if (hyp(f.hx - 62, f.hz - 2) < 12 && !G.q.hearts.poste && heartFree(G, 'poste')) G.ev.push(['good'], ['say', 'Le bouclier tombe !']);
  };
  HO.sandFoes = (G, boss) => { const p = G.p, y = p.y; if (boss) { const [x, z] = [p.x + Math.sin(p.face) * 9, p.z + Math.cos(p.face) * 9]; callBoss(G, [x, z, Math.max(G.I.height(x, z), y - 2)]); } else for (let i = 0; i < 6; i++) { const a = p.face + (i - 2.5) * 0.4, f = foe(p.x + Math.sin(a) * 11, y + 4, p.z + Math.cos(a) * 11, 'drone'); f.aware = true; G.foes.push(f); } G.foes = G.foes.filter((f) => f.hp > 0); };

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
    if (!I.fire.out && near(I.fire, 2.4) && p.hp < p.max) return { id: 'fire', name: 'Se reposer' };
    const pet = HO.petAction && HO.petAction(G), who = pet && HO.folkAction && HO.folkAction(G); if (!who) return pet || null;
    // Un animal et un habitant à portée : celui que le pilote regarde. Une bête qui le suit, ou un objet de quête, ne vole jamais la place
    const s = (o) => { const x = o.x - p.x, z = o.z - p.z, d = hyp(x, z) || 1; return d - (x * Math.sin(p.face) + z * Math.cos(p.face)) / d; }; return who.id === 'folk' && !(pet.a.follow > 0) && s(pet.a) + 0.4 < s(who.v) ? pet : null;
  };
  // Espace insécable devant la ponctuation double et dans les guillemets
  HO.fr = (t) => String(t).replace(/ ([:;?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
  const heartFree = HO.heartFree = (G, id) => (id === 'ruines' ? G.puzzle.state === 'won' : id === 'poste' ? !G.foes.some((f) => f.kind === 'drone' && f.hp > 0 && hyp(f.hx - HO.PLACES.poste[0], f.hz - HO.PLACES.poste[1]) < 12) : true);

  // Objectif courant et lieux à montrer
  HO.advGoal = function (G) {
    const next = () => { const p = G.p; let b = 1e9, s = null; for (const q of G.I.sites) { const d = hyp(q.x - p.x, q.z - p.z); if (!G.found.has(q.id) && d < b) { b = d; s = q; } } return s ? [{ x: s.stele.x, z: s.stele.z, y: s.y + 2.2 }] : []; };
    if (G.sand) return { text: `Objets détruits : ${HO.ruined ? HO.ruined(G) : 0}`, to: G.boss && G.boss.hp > 0 ? [G.boss] : [] };
    const q = G.q, I = G.I, n = Object.keys(q.hearts).length;
    if (!q.met) return { text: 'Parle à Orso, près du feu', to: [I.npc] };
    if (n < 3) return { text: `Trouve les cœurs d’étoile (${n}\u00a0sur\u00a03)`, to: I.hearts.filter((h) => !q.hearts[h.id]).map((h) => (h.id === 'dock' && !(G.p.on && G.p.on.kind === 'isle') && hyp(G.p.x, G.p.z) < 99 ? { x: I.isles[0].x, z: I.isles[0].z, y: I.isles[0].y1 + 1 } : h)) };
    if (!q.placed) return { text: 'Porte les cœurs au Temple du Phare', to: [{ x: I.shrine.x, z: I.shrine.z, y: I.shrine.y1 + 0.6 }] };
    if (!q.boss) return { text: 'Vaincs le Gardien', to: G.boss ? [G.boss] : [] };
    if (!q.done) return { text: 'Franchis le portail', to: [{ x: I.gate.x, z: I.gate.z, y: I.gate.y + 2 }] };
    return { text: `Explore le continent (${G.found.size} sanctuaires sur ${I.sites.length})`, to: next() };
  };

  const TALK = {
    first: ['Tiens, un pilote vivant ! J’ai vu ton vaisseau tomber du ciel. Moi, c’est Orso, gardien de cette île.', 'Ton moteur est mort, mais le vieux portail du temple peut te ramener chez toi. Il lui faut trois cœurs d’étoile.', 'Le premier dort au cercle des monolithes, à l’ouest. Écoute les runes, puis réponds-leur dans le même ordre.', 'Le deuxième est tenu par des sentinelles, à l’est. Ta lame suffira si tu bouges sans arrêt.', 'Le dernier flotte au bout des îlots, au sud-est. Saute deux fois pour aller plus loin. Et reviens te reposer au feu !', 'Ce cristal sur ta poitrine ? Une armure de nanites. Enfile-la : ta force doublera. Et loin à l’est, dans la grande ville de Port-Altaïr, le Nexus saura la renforcer.'],
    hearts: ['Il te manque encore des cœurs. Suis les repères lumineux, et rapporte-moi des éclats : j’en fais des merveilles.'],
    temple: ['Trois cœurs ! Je n’y croyais plus. Porte-les au temple, tout au nord. Méfie-toi : le Gardien ne dort que d’un œil.'],
    boss: ['Quand le Gardien frappe le sol, saute par-dessus l’onde. Puis frappe-le : il met du temps à se relever.'],
    gate: ['Le Phare brille à nouveau, grâce à toi. Le portail t’attend, pilote.'], done: ['Encore là ? L’île est à toi. Il reste peut-être des éclats cachés.'] };
  const SAND = [['Ah, te voilà d’humeur destructrice ! Casse ce que tu veux, ma magie rebâtira l’île.', 'Moi, je me protège. Vise ailleurs, tout de même.'], ['Ta lame, Brise-Monde, dormait dans ton dos depuis le premier jour. Elle canalise six pouvoirs.', 'Creuse assez profond près du bord et tu verras les nuages à travers le sol.'], ['Soulève un arbre avec la Lévitation et lance-le sur une colonne. Je ne m’en lasse pas.']];
  function act(G) {
    if (HO.actFauna && HO.actFauna(G)) return; // caresser un animal
    const a = HO.advAction(G), q = G.q, P = G.puzzle; if (!a) return; if (G.sand) { G.said = ((G.said || 0) + 1); return void G.ev.push(['talk', 'Orso', SAND[(G.said - 1) % 3]]); }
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
    const p = G.p, I = G.I, P = G.puzzle, MOVES = moves(p), W = HO.WEAPONS ? HO.WEAPONS[p.wep] : { reach: 2.5 }; G.t += dt; if (HO.GIFTS) camps(G, dt); p.safe = Math.max(0, p.safe - dt); if (HO.stepArmure) HO.stepArmure(G, inp, dt);
    if (HO.stepVerrou) HO.stepVerrou(G, inp, dt); // vol bloqué : js/verrou.js
    const F = HO.force(G);
    for (let i_d = 0, l_e = I.isles; i_d < l_e.length; i_d++) { const s = l_e[i_d]; if (s.mv) { const a = Math.sin(G.t * 0.7 + s.ph) * s.mv, nx = s.bx + a, nz = s.bz + a * 0.5; s.vx = (nx - s.x) / dt; s.vz = (nz - s.z) / dt; s.x = nx; s.z = nz; } }
    if (p.dead) { p.dead -= dt; if (p.dead <= 0) { spawn(G); if (G.q.placed && !G.q.boss) callBoss(G); G.ev.push(['spawn']); } }

    // Déplacement. mx, mz = direction voulue ; un geste (roulade, frappe, sort) peut prendre la main
    if (inp.ride && !p.dead && !p.climb && !p.swim) { p.ride = !p.ride; p.atk = 0; p.roll = null; if (p.ride) { p.vy = Math.max(p.vy, 3); } G.ev.push(['ride', p.ride]); } if (p.dead) p.ride = false;
    const L = hyp(inp.mx, inp.mz), k = L > 1 ? 1 / L : 1, turn = (to, r) => { let d = to - p.face; d = Math.atan2(Math.sin(d), Math.cos(d)); p.face += d * Math.min(1, dt * r); };
    p.inv = Math.max(0, p.inv - dt); p.cdDash = Math.max(0, p.cdDash - dt); p.buf = inp.atk ? 0.35 : Math.max(0, p.buf - dt); { const cuve = 1.5 + 3.5 * F; if (p.cuve !== cuve) { p.fuel *= cuve / (p.cuve || cuve); p.cuve = cuve; } /* l'armure agrandit le réservoir : il reste aussi plein qu'avant */ if (p.ground || p.swim) { p.air = 0; p.fuel = Math.min(cuve, p.fuel + dt * 2 * (1 + F)); } }
    if (p.ride) { surf(G, inp, dt, L, k, turn); } else {
    if (inp.dash && !p.dead && p.cdDash <= 0 && !p.climb && (p.ground || p.swim || p.air < 1)) { // roulade au sol, élan en l'air ; coupe la frappe en cours
      const a = L > 0.1 ? Math.atan2(inp.mx, inp.mz) : p.face, up = !p.ground && !p.swim; if (up) p.air++; p.roll = { t: 0, T: up ? 0.28 : 0.58, dx: Math.sin(a), dz: Math.cos(a), up }; p.face = a; p.atk = 0; p.buf = 0; if (p.cast && !p.cast.held) p.cast = null; p.cdDash = p.roll.T + 0.12; p.inv = 0.4; G.ev.push(['dash', up]);
    }
    const mv = p.atk > 0 ? MOVES[p.mv] : null, grab = p.climb;
    if (grab) { // se hisse : d'abord en haut, puis en avant
      grab.t += dt; const e = Math.min(1, grab.t / grab.T), u = ease(0, 0.7, e), f = ease(0.45, 1, e); p.x = mix(grab.x0, grab.x1, f); p.z = mix(grab.z0, grab.z1, f); p.y = mix(grab.y0, grab.y1, u); p.vx = p.vz = p.vy = 0; if (e >= 1) { p.climb = null; p.ground = true; p.vx = Math.sin(p.face) * 3; p.vz = Math.cos(p.face) * 3; } p.speed = 0;
    } else {
      const can = !p.swim && !p.ground && (!p.roll || p.verrou) && !p.dead; p.fly = can && (p.verrou || !!inp.hold) && p.coyote < 0 && (p.vy < 3 || p.fly) && !(mv && p.mv === 5) && (G.sand || p.fuel > 0 || p.verrou);
      const sp = p.dead ? 0 : (inp.run ? 8.4 : 5.8) * (1 + 0.25 * F) * (p.swim ? 0.55 : 1) * (p.fly ? (G.sand ? 1.9 : 1.15) * (1 + 0.55 * F) : 1) * (mv ? 0.22 : 1) * (p.cast ? 0.4 : 1), grip = p.ground ? 12 : p.fly ? 3.5 : 4.5; let wx = inp.mx * k * sp, wz = inp.mz * k * sp, g1 = grip;
      if (mv && mv.step && p.mt > mv.s0 && p.mt < mv.s1) { const v = mv.run ? mv.step : p.tgt ? clamp((hyp(p.tgt.x - p.x, p.tgt.z - p.z) - p.tgt.r - W.reach * 0.4) * 9, 0, 9.5) : mv.step; wx += Math.sin(p.face) * v; wz += Math.cos(p.face) * v; g1 = 26; } // pas d'attaque
      p.vx += (wx - p.vx) * Math.min(1, dt * g1); p.vz += (wz - p.vz) * Math.min(1, dt * g1);
      if (p.roll) { const r = p.roll; r.t += dt; const v = r.up ? 17 * (1 - 0.35 * r.t / r.T) : 11 * (1 - 0.55 * Math.pow(r.t / r.T, 2)); p.vx = r.dx * v; p.vz = r.dz * v; if (r.up) p.vy = Math.max(p.vy, 0.6); if (r.t >= r.T) p.roll = null; }
      if (L > 0.1 && !mv && !p.cast && !p.roll && !p.dead) turn(Math.atan2(inp.mx, inp.mz), 11);
      p.coyote = p.ground ? 0.12 : p.coyote - dt; if (p.ground || p.swim) p.jumps = 0;
      if (inp.jump && !p.dead && !(mv && p.mt < mv.h1)) {
        if (p.coyote > 0 || p.swim) { p.vy = 8.4 * (1 + 0.27 * F); p.ground = false; p.coyote = 0; p.jumps = 1; p.atk = 0; p.roll = null; G.ev.push(['jump', 1]); }
        else if (p.jumps < 2) { p.vy = 8 * (1 + 0.27 * F); p.jumps = 2; G.ev.push(['jump', 2]); }
      }
      if (p.fly && p.verrou) { p.vy += (p.vol.v - p.vy) * Math.min(1, dt * 9); p.fuel = Math.max(0, p.fuel - dt * p.vol.use); } else if (p.fly) { p.vy += (mix(G.sand ? 8.5 : 3, L > 0.3 ? cap(p, sp) : G.sand ? 11 : 6, F) - p.vy) * Math.min(1, dt * 5); p.fuel -= dt; if (!p.jumps) p.jumps = 1; } else p.vy -= 21 * dt; if (mv && p.mv === 5) p.vy = p.mt < 0.16 ? 1.5 : -27;
      const ox = p.x, oz = p.z, wasY = p.y, carry = p.ground && p.on && p.on.mv ? p.on : null;
      p.x += (p.vx + (carry ? carry.vx : 0)) * dt; p.z += (p.vz + (carry ? carry.vz : 0)) * dt; p.y += p.vy * dt; const wall = push(G, p, R, TALL);
      // Pentes trop raides : on glisse au lieu de grimper
      const h0 = I.height(ox, oz), h1 = I.height(p.x, p.z), run = hyp(p.x - ox, p.z - oz); let steep = false;
      if (h1 > p.y && h1 - h0 > run * 1.35 && run > 1e-5 && h0 > -100) { const e = 0.6, gx = I.hAt(ox + e, oz) - I.hAt(ox - e, oz), gz = I.hAt(ox, oz + e) - I.hAt(ox, oz - e), g = hyp(gx, gz) || 1, up = ((p.x - ox) * gx + (p.z - oz) * gz) / g; if (up > 0) { p.x -= gx / g * up; p.z -= gz / g * up; steep = true; } }
      // Rebord à portée de main : on s'y hisse
      if (!p.ground && !p.swim && (!p.verrou || p.vol.vide) && L > 0.3 && p.vy < 5 && !p.dead && !mv && (wall || steep)) { const ux = inp.mx / L, uz = inp.mz / L; let tx, tz, ty = -1e3; if (wall && wall.kind !== 'npc' && (wall.t === 'box' || wall.r > 0.45) && (wall.x - p.x) * ux + (wall.z - p.z) * uz > 0) { tx = p.x + ux * 0.75; tz = p.z + uz * 0.75; ty = wall.y1; } else if (steep) { tx = p.x + ux * 0.9; tz = p.z + uz * 0.9; ty = I.height(tx, tz); } if (ty - p.y > 0.4 && ty - p.y < 1.75) { p.climb = { t: 0, T: 0.3 + (ty - p.y) * 0.16, x0: p.x, y0: p.y, z0: p.z, x1: tx, y1: ty, z1: tz }; p.face = Math.atan2(ux, uz); p.roll = null; G.ev.push(['climb']); } }
      const q_f = floor(G, p.x, p.z, Math.max(p.y, wasY)), g = q_f[0], on = q_f[1]; const was = p.ground, fall = p.vy;
      if (p.y <= g || (was && p.vy <= 0 && p.y - g < 0.35)) { p.y = g; p.vy = 0; p.ground = true; p.on = on; if (!was && fall < -7) { G.ev.push(['land', -fall]); if (F > 0.5) HO.atterrit(G, -fall, on); } if (mv && p.mv === 5 && p.mt < 9) { p.mt = 9; p.atk = 0.42; if (HO.blast) { const [a, R1, n, dig] = mv.hit || [0.7, 3.6, 4, 0.9]; HO.blast(G, p.x + Math.sin(p.face) * a, p.y, p.z + Math.cos(p.face) * a, R1, n, { dig, mine: true, k: 40 + p.wep }); } } } else { p.ground = false; p.on = null; }
      p.swim = false; if (I.wet(p.x, p.z) && g < I.WATER - 1.05 && p.y < I.WATER - 1.0 && I.inside(p.x, p.z)) { p.swim = true; p.y += (I.WATER - 1.05 - p.y) * Math.min(1, dt * 9); p.vy = Math.max(p.vy, 0); }
      p.speed = hyp(p.vx, p.vz);
    } }
    if (p.ground && !p.on && !p.ride && I.slope(p.x, p.z) < 0.7) { p.lx = p.x; p.ly = p.y; p.lz = p.z; }
    if (G.I.lava(p.x, p.z) && p.ground && !p.ride) hurt(G, p.x - p.vx, p.z - p.vz, 1);
    if (p.y < -28 && I.height(p.x, p.z) < -100 && !p.dead) { if (!G.sand) p.hp--; G.ev.push(['fell']); if (p.hp <= 0) { p.dead = 0.01; } else { const dock = p.x > 60 && p.z > 40 && hyp(p.x, p.z) < 200 && !G.sand; p.x = dock ? HO.PLACES.dock[0] : p.lx; p.z = dock ? HO.PLACES.dock[1] : p.lz; for (let n = 0; n < 12 && I.rim(p.x, p.z) < 6; n++) { const e = 2, gx = I.rim(p.x + e, p.z) - I.rim(p.x - e, p.z), gz = I.rim(p.x, p.z + e) - I.rim(p.x, p.z - e), g = hyp(gx, gz) || 1; p.x += gx / g * 1.5; p.z += gz / g * 1.5; } p.y = floor(G, p.x, p.z, dock ? 40 : I.height(p.x, p.z) + 2)[0]; if (p.y < -9) land(G); p.vx = p.vy = p.vz = 0; p.safe = 1.2; p.roll = p.cast = null; p.atk = 0; } }

    // Frappes : élan, coupe, retour. L'appui est gardé en mémoire pour enchaîner sans à-coup
    if (p.atk > 0) { p.mt += dt; if (!(p.mv === 5 && p.mt < 9)) p.atk = Math.max(0, p.atk - dt); }
    if (p.buf > 0 && !p.dead && !p.ride && !p.roll && !p.climb && !p.cast && !p.swim && (p.atk <= 0 || p.mt >= MOVES[p.mv].c)) {
      if (p.held && HO.throwHeld) { p.buf = 0; HO.throwHeld(G); } else {
        const chain = G.t - p.lastAtk < MOVES[p.mv].T + 0.5; p.mv = p.ground ? (chain && p.mv < 4 ? (p.mv + 1) % 4 : 0) : (p.verrou ? inp.bas : (chain && p.mv === 4) || p.vy < -8) ? 5 : 4; const m = MOVES[p.mv]; p.combo = p.mv; p.lastAtk = G.t; p.mt = 0; p.atk = m.T; p.buf = 0; p.hits.clear(); if (p.mv === 4 && !p.verrou) p.vy = Math.max(p.vy, 3.5);
        if (m.lift && p.ground) p.vy = Math.max(p.vy, m.lift * 0.5); let best = W.far ? 0 : 3.5 + W.reach; p.tgt = null; for (const f of G.foes) { const dx = f.x - p.x, dz = f.z - p.z, d = hyp(dx, dz) - f.r; if (f.hp > 0 && Math.abs(f.y - p.y - 1) < 4 && d < best) { best = d; p.tgt = f; } } G.ev.push(['swing', p.mv]);
      }
    }
    if (p.atk > 0) {
      const m = MOVES[p.mv]; if (p.mt < m.h1) { if (p.tgt && p.tgt.hp > 0) turn(Math.atan2(p.tgt.x - p.x, p.tgt.z - p.z), 17); else if (m.shot && p.aimed) turn(Math.atan2(p.aim.x - p.x, p.aim.z - p.z), 22); else if (L > 0.2) turn(Math.atan2(inp.mx, inp.mz), 9); }
      if (m.shot && p.mt >= m.h0 && !p.hits.has(p)) { p.hits.add(p); HO.fire(G, m.shot); }
      if (!m.shot && p.mt >= m.h0 && p.mt <= m.h1) { if (m.re) { const n = Math.floor((p.mt - m.h0) / m.re); if (n !== p.re) { p.re = n; p.hits.clear(); } }
        const reach = m.reach || W.reach, arc = m.arc === undefined ? (W.arc === undefined ? -0.1 : W.arc * 0.7) : m.arc;
        const sx = Math.sin(p.face), sz = Math.cos(p.face);
        for (const f of G.foes) { const dx = f.x - p.x, dz = f.z - p.z, d = hyp(dx, dz); if (f.hp <= 0 || p.hits.has(f) || d - f.r > reach || Math.abs(f.y - p.y - 1) > 2.6 + f.r || (!m.all && dx * sx + dz * sz < arc * d && d > f.r + 0.6)) continue; p.hits.add(f); HO.hitFoe(G, f, m.dmg * (G.ups > 1 ? 2 : 1) * HO.poids(G, f), dx / (d || 1), dz / (d || 1), (m.kick || 9) * (1 + 0.6 * F)); if (m.lift && f.kind === 'drone') f.y += 1.2; }
        for (const q of G.shots) if (hyp(q.x - p.x, q.z - p.z) < reach + 0.3 && !q.mine) { q.mine = true; q.vx *= -1.6; q.vz *= -1.6; q.vy = 0; G.ev.push(['parry', q]); } // renvoyer un tir
        if (HO.cut) HO.cut(G, m, sx, sz);
      }
      if (F > 0.5 && p.mv === 3 && !m.shot && p.mt >= m.h1 && p.onde !== p.lastAtk) { p.onde = p.lastAtk; HO.onde(G, Math.sin(p.face), Math.cos(p.face)); } // dernier coup d'un enchaînement
    }
    if (inp.act && !p.dead) act(G);

    // Énigme des runes
    if (P.state === 'show') { P.t += dt; const i = Math.floor((P.t - 0.6) / 0.75); if (i >= P.seq.length) { P.state = 'input'; P.lit = -1; G.ev.push(['say', 'À toi : touche les runes']); } else if (i >= 0) { const f = (P.t - 0.6) / 0.75 - i; if (f < 0.72 && P.lit < 0) { P.lit = P.seq[i]; G.ev.push(['rune', P.lit]); } if (f >= 0.72) P.lit = -1; } }
    else if (P.glow > 0) { P.glow -= dt; if (P.glow <= 0) P.lit = -1; }

    foes(G, G.slow > 0 ? dt * 0.12 : dt); if (HO.stepRuin) HO.stepRuin(G, inp, dt);

    // Ramassage et points de passage
    for (let i_g = 0, l_h = I.shards; i_g < l_h.length; i_g++) { const s = l_h[i_g]; if (Math.abs(s.x - p.x) < 1.4 && !G.shards.has(s.id) && hyp(s.x - p.x, s.z - p.z) < 1.4 && Math.abs(s.y - p.y - 0.9) < 1.8) { G.shards.add(s.id); G.ev.push(['shard', s], ['save']); } }
    for (const id in HO.PLACES) { const c = HO.PLACES[id]; if (G.check !== id && p.ground && !p.dead && hyp(p.x - c[0], p.z - c[1]) < c[3]) { G.check = id; G.ev.push(['place', id], ['save']); } }
  };

  // Vol en armure : presque à plat en avançant ; lever ou baisser les yeux fait monter ou plonger
  function cap(p, sp) { const dx = p.aim.x - p.x, dy = p.aim.y - p.y - 1.4, dz = p.aim.z - p.z, d = hyp(dx, dy, dz); return 2.5 + (p.aimed && d > 1 ? clamp((dy / d + 0.24) * sp * 1.1, -12, 12) : 0); }

  // Planche stellaire : glisse au-dessus du sol et de l'eau, plane au-dessus des gouffres
  function surf(G, inp, dt, L, k, turn) {
    const p = G.p, I = G.I, top = (inp.run ? 36 : 25) * (p.cast ? 0.7 : 1), sx = Math.sin(p.face), sz = Math.cos(p.face); p.fly = false; p.atk = 0; p.swim = false; p.roll = null; p.climb = null;
    if (L > 0.1) { const to = Math.atan2(inp.mx, inp.mz); let d = to - p.face; d = Math.atan2(Math.sin(d), Math.cos(d)); p.lean = (p.lean || 0) + (clamp(d * 1.6, -0.7, 0.7) - (p.lean || 0)) * Math.min(1, dt * 6); turn(to, 3.6); } else p.lean = (p.lean || 0) * Math.exp(-5 * dt);
    const v = L > 0.1 ? top * Math.min(1, L) : 0, e = Math.min(1, dt * (L > 0.1 ? 2.2 : 1.1)); p.vx += (sx * v - p.vx) * e; p.vz += (sz * v - p.vz) * e; if (inp.dash && p.cdDash <= 0) { p.vx += sx * 22; p.vz += sz * 22; p.cdDash = 1.4; G.ev.push(['dash', true]); }
    const ox = p.x, oz = p.z, sp = hyp(p.vx, p.vz); p.x += p.vx * dt; p.z += p.vz * dt; const wall = push(G, p, R + 0.15, TALL); if (wall && sp > 12) { const l = hyp(p.x - ox, p.z - oz) / dt, f = Math.max(0.2, l / (sp || 1)); p.vx *= f; p.vz *= f; }
    if (I.rim(p.x, p.z) < -60) { p.x = ox; p.z = oz; p.vx *= -0.4; p.vz *= -0.4; } // au large, les nuages renvoient vers la côte
    const g0 = floor(G, p.x, p.z, p.y + 1.2)[0], ah = I.height(p.x + p.vx * 0.12, p.z + p.vz * 0.12), h = Math.max(g0, ah > g0 && ah < p.y + 5 ? ah : -500), g = I.wet(p.x, p.z) ? Math.max(h, I.WATER) : h, want = g > -100 ? g + 0.55 : Math.max(p.lastG || p.y, p.y - 40 * dt) ;
    if (g > -100) p.lastG = g + 0.55; if (inp.jump && p.y - want < 0.8) { p.vy = 11; G.ev.push(['jump', 2]); } if (inp.hold && G.sand) p.vy += (15 - p.vy) * Math.min(1, dt * 3); else p.vy -= 19 * dt; p.y += p.vy * dt;
    if (p.y < want) { const up = want - p.y; p.y += up * Math.min(1, dt * 16); if (up > 1.2) p.y = want - 1.2; p.vy = Math.max(p.vy, 0); p.ground = true; } else p.ground = p.y - want < 0.3; p.on = null; p.air = 0; p.jumps = 0; p.coyote = 0; p.speed = hyp(p.vx, p.vz);
  }

  function foes(G, dt) {
    const p = G.p, I = G.I, low = (x, z) => { const h = I.height(x, z); return h < -100 ? 4 : I.wet(x, z) ? Math.max(h, I.WATER) : h; };
    for (let i_i = 0, l_j = G.foes; i_i < l_j.length; i_i++) { const f = l_j[i_i];
      if (f.hp <= 0) continue;
      f.flash = Math.max(0, f.flash - dt); f.t += dt; const dx = p.x - f.x, dz = p.z - f.z, d = hyp(dx, dz) || 1, boss = f.kind === 'boss', see = !p.dead && d < (boss ? 40 : f.aware ? 24 : 14) && Math.abs(p.y - f.y) < 9;
      if (see) f.aware = true; else if (d > 26) f.aware = false;
      if (f.stun > 0) { f.stun -= dt; f.vx *= Math.exp(-4 * dt); f.vz *= Math.exp(-4 * dt); f.x += f.vx * dt; f.z += f.vz * dt; continue; }
      let tx = 0, tz = 0, hy = boss ? f.hy : low(f.x, f.z) + 1.5 + Math.sin(f.t * 2) * 0.15; f.cd -= dt * (1 + (boss ? 0.6 : -0.35) * HO.force(G)); // devant l'armure, une sentinelle hésite et le Gardien s'acharne
      if (see) f.face = Math.atan2(dx, dz);
      if (f.st === 'idle') {
        if (see) { const want = boss ? 7 : 6 + 2.5 * HO.force(G), r = (d - want) * 0.8, s = Math.sin(f.t * 0.6 + f.hx) > 0 ? 1 : -1, v = boss ? 3 : 3.4; tx = dx / d * clamp(r, -v, v) - dz / d * s * v * 0.7; tz = dz / d * clamp(r, -v, v) + dx / d * s * v * 0.7;
          if (f.cd <= 0) { f.st = boss ? ['slam', 'volley', 'charge'][f.n++ % 3] : 'aim'; f.tm = boss ? (f.st === 'slam' ? 1 : 0.8) : 0.65; f.ax = dx / d; f.az = dz / d; G.ev.push(['warn', f]); }
        } else { tx = (f.hx + Math.cos(f.t * 0.4) * 3 - f.x) * 0.6; tz = (f.hz + Math.sin(f.t * 0.4) * 3 - f.z) * 0.6; }
      } else if (f.st === 'aim' || f.st === 'volley') {
        if ((f.tm -= dt) <= 0) { const m = f.st === 'volley' ? 2 : 0, base = Math.atan2(dx, dz); for (let i = -m; i <= m; i++) { const a = base + i * 0.26; G.shots.push({ x: f.x + Math.sin(a) * f.r, y: f.y, z: f.z + Math.cos(a) * f.r, vx: Math.sin(a) * 11.5, vz: Math.cos(a) * 11.5, vy: (p.y + 1 - f.y) / d * 11.5, t: 0 }); } G.ev.push(['shoot', f]); f.st = 'idle'; f.cd = boss ? 1.6 - 0.6 * (1 - f.hp / f.max) : 1.9 + Math.random() * 0.8; }
      } else if (f.st === 'slam') { // monte, puis s'écrase : une onde part au ras du sol
        f.tm -= dt; if (f.tm > 0.18) hy = f.hy + 2.6; else hy = f.hy - 1; if (f.tm <= 0) { G.waves.push({ x: f.x, z: f.z, y: G.arena[2] + 0.3, r: 1.5, hit: false }); G.ev.push(['slam', f]); f.st = 'rest'; f.tm = 2.1; }
      } else if (f.st === 'rest') { hy = f.hy - 0.75; if ((f.tm -= dt * (1 + 0.4 * HO.force(G))) <= 0) { f.st = 'idle'; f.cd = 0.9; } }
      else if (f.st === 'charge') { f.tm -= dt; if (f.tm > 0) { f.ax = dx / d; f.az = dz / d; tx = -f.ax * 2; tz = -f.az * 2; } else { tx = f.ax * 17; tz = f.az * 17; hy = f.hy - 0.5; if (f.tm < -0.85) { f.st = 'idle'; f.cd = 1.1; } } }
      const a = Math.min(1, dt * (f.st === 'charge' ? 9 : 4)); f.vx += (tx - f.vx) * a; f.vz += (tz - f.vz) * a; f.x += f.vx * dt; f.z += f.vz * dt; f.y += (hy - f.y) * Math.min(1, dt * (f.st === 'slam' && f.tm < 0.18 ? 16 : 4));
      if (boss) { const [cx, cz] = G.arena, q = hyp(f.x - cx, f.z - cz); if (q > 13) { f.x = cx + (f.x - cx) / q * 13; f.z = cz + (f.z - cz) / q * 13; } }
      else { const t = { x: f.x, y: f.y - 0.5, z: f.z }; push(G, t, f.r, 1); f.x = t.x; f.z = t.z; const h = hyp(f.x - f.hx, f.z - f.hz); if (h > 18) { f.x = f.hx + (f.x - f.hx) / h * 18; f.z = f.hz + (f.z - f.hz) / h * 18; } }
      if (d < f.r + R + 0.1 && Math.abs(f.y - p.y - 0.9) < f.r + 0.9 && (boss ? f.st !== 'rest' : true)) hurt(G, f.x, f.z, 1);
    }
    for (let i_m = 0, l_n = G.shots; i_m < l_n.length; i_m++) { const s = l_n[i_m];
      s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.t > 3.2 || s.y < I.height(s.x, s.z)) s.gone = true;
      if (s.mine) { for (const f of G.foes) if (f.hp > 0 && !s.gone && hyp(f.x - s.x, f.z - s.z) < f.r + 0.5) { s.gone = true; HO.hitFoe(G, f, f.kind === 'boss' && !G.sand ? clamp(f.hp - 1, 0, 1) : 1, 0, 0, 0); } }
      else if (hyp(s.x - p.x, s.z - p.z) < 0.62 && Math.abs(s.y - p.y - 0.9) < 1.1) { hurt(G, s.x - s.vx, s.z - s.vz, 1); s.gone = true; }
      if (!s.gone) for (let i_k = 0, l_l = I.touch(s.x, s.z); i_k < l_l.length; i_k++) { const w = l_l[i_k]; if (!w.dead && w.t === 'cyl' && s.y > w.y0 && s.y < w.y1 && hyp(s.x - w.x, s.z - w.z) < w.r) s.gone = true; }
      if (s.gone) G.ev.push(['pop', s]);
    }
    if (G.shots.some((s) => s.gone)) G.shots = G.shots.filter((s) => !s.gone);
    for (let i_o = 0, l_p = G.waves; i_o < l_p.length; i_o++) { const w = l_p[i_o]; w.r += 11 * dt; const d = hyp(p.x - w.x, p.z - w.z); if (!w.hit && Math.abs(d - w.r) < 0.6 && p.y < w.y + 0.55) { w.hit = true; hurt(G, w.x, w.z, 1); } }
    G.waves = G.waves.filter((w) => w.r < 17);
  }
})(typeof window !== 'undefined' ? (window.HO = window.HO || {}) : (globalThis.HO = globalThis.HO || {}));
