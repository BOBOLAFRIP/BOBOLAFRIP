// Règles de la destruction, des projectiles et de la magie, sans affichage. Testé par tests/sand.js.
(function (HO) {
  const hyp = Math.hypot, { clamp } = HO, { ease, mix } = HO.maths, rnd = () => Math.random() - 0.5;
  // Résistance de chaque objet ; en aventure, ce qui sert à la quête est protégé
  const HP = { tree: 2, pine: 2, dead: 1.5, cactus: 1.5, shroom: 1, rock: 3, spire: 6, crystal: 1.5, pillar: 4, crate: 1, mast: 2, lamp: 0.5, altar: 5, stele: 5, rune: 4, gate: 7, ship: 6, isle: 4, flame: 1, block: 3, drum: 5, cone: 2, prism: 2, blade: 6, rib: 3 };
  const KEEP = { altar: 1, stele: 1, rune: 1, gate: 1, isle: 1, floor: 1, flame: 1, npc: 1 }, TALL = { tree: 1, pine: 1, dead: 1, cactus: 1, pillar: 1, mast: 1, lamp: 1, rune: 1, gate: 1, blade: 1, rib: 1, spire: 1 }, WOOD = { tree: 1, pine: 1, dead: 1, cactus: 1, shroom: 1, prism: 1 };
  for (const k in HO.MEUBLES) if (HO.MEUBLES[k][3]) TALL[k] = 1; // mâts et lampadaires basculent d'un bloc
  for (const k in HO.MEUBLES) { const m = HO.MEUBLES[k]; HP[k] = m[0]; if (m[2]) WOOD[k] = 1; } TALL.etendard = TALL.totem = TALL.panneau = 1;
  for (const k in HO.BATI) HP[k] = HO.BATI[k][0];
  const span = (s, x, z) => (s.bat !== undefined && z !== undefined ? HO.prise(s, x, z) : s.r || Math.max(s.hx, s.hz)), solid = (s) => !s.dead && !s.ball && !s.gone && HP[s.kind], loose1 = (G, s) => solid(s) && (G.sand || !KEEP[s.kind]), hard = (s) => HP[s.kind] * (s.kind === 'rock' ? clamp(s.size, 0.5, 2.5) : s.k > 2 ? s.k / 1.5 : 1);
  HO.ruined = (G) => Math.round(G.broken);

  // ---- Terrain
  function setH(G, i, j, h, road) { const I = G.I, c = I.edit(i, j), q = (j & 31) * 32 + (i & 31), D = G.dirty || (G.dirty = new Set()); if (h !== null) c.H[q] = h; if (road !== undefined) c.road[q] = Math.max(c.road[q], road); D.add(c); const a = i & 31, b = j & 31; if (a < 2 || b < 2 || a > 29 || b > 29) for (const u of a < 2 ? [-1, 0] : a > 29 ? [1, 0] : [0]) for (const v of b < 2 ? [-1, 0] : b > 29 ? [1, 0] : [0]) if (u || v) D.add(I.chunk(clamp(c.i + u, 0, I.NC - 1), clamp(c.j + v, 0, I.NC - 1))); }
  const zone = (I, x, z, R, f) => { const i0 = Math.floor((x - R + I.HALF) / I.cell), i1 = Math.ceil((x + R + I.HALF) / I.cell), j0 = Math.floor((z - R + I.HALF) / I.cell), j1 = Math.ceil((z + R + I.HALF) / I.cell); for (let j = Math.max(0, j0); j <= Math.min(I.n - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(I.n - 1, i1); i++) f(i, j, i * I.cell - I.HALF, j * I.cell - I.HALF); };
  const dug = (I, i, j) => { const c = I.full(i, j); return !!c.hole && c.hole[(j & 31) * 32 + (i & 31)] === 1; };
  // Creuse le sol. Au-delà de l'épaisseur du continent, le trou débouche dans le vide
  HO.dig = function (G, x, z, r, depth, burn) {
    const I = G.I, R = r * 1.35, centre = hyp(x, z) < 150, safe = !G.sand && centre ? I.home.filter((s) => s.gone && hyp(s.x - x, s.z - z) < s.r + R + 2) : null;
    zone(I, x, z, R, (i, j, vx, vz) => {
      if (dug(I, i, j)) return; const w = 1 + 0.12 * Math.sin(vx * 2.3 + vz) + 0.1 * Math.sin(vz * 3.1 - vx * 1.7), d = hyp(vx - x, vz - z) / (r * w); if (d > 1.35 || (centre && hyp(vx - I.npc.x, vz - I.npc.z) < 2.6)) return;
      if (safe && safe.some((s) => hyp(vx - s.x, vz - s.z) < s.r + 1.5)) return; const H = I.vert('H', i, j), H0 = I.vert('H0', i, j);
      let h = H - (d < 1 ? depth * Math.pow(1 - d * d, 1.15) : 0); h += Math.min(depth * 0.13, Math.max(0, H0 + 0.8 - h)) * Math.exp(-Math.pow((d - 1.1) / 0.13, 2)); // rebord, jamais plus haut que 0,8 m
      if (!G.sand) h = Math.max(h, H0 - (centre ? 1.5 : 12)); if (I.rim(vx, vz) < 0) return;
      const b = I.bottom(vx, vz) - 6; if (h <= b) { h = b; I.hole(i, j); G.pierced = true; } setH(G, i, j, h, burn ? Math.min(2, 1 + (1.15 - d) * burn) : undefined);
    });
    // Ce qui perd son appui tombe
    for (const s of I.near(x, z, R + 1)) { if (s.gone) { if (G.sand && hyp(s.x - x, s.z - z) < s.r + R) tiles(G, s, x, z, r * 0.9); continue; } if (!solid(s) || s.kind === 'isle' || s.kind === 'flame' || s.aloft || Math.abs(s.x - x) > R + 1 || Math.abs(s.z - z) > R + 1) continue; if (s.y0 < I.vert('H0', Math.round((s.x + I.HALF) / I.cell), Math.round((s.z + I.HALF) / I.cell)) + 0.6 && I.height(s.x, s.z) < s.y0 - 0.1) HO.breakSolid(G, s, rnd(), rnd(), 0.5); }
  };
  // Soulève le sol en douceur : f(vx, vz) = hauteur ajoutée
  HO.raise = function (G, x, z, R, T, f, burn) { const I = G.I, v = []; zone(I, x, z, R, (i, j, vx, vz) => { const a = f(vx, vz); if (a > 0.05 && !dug(I, i, j) && I.rim(vx, vz) > 2 && !(hyp(vx - I.npc.x, vz - I.npc.z) < 4) && !(!G.sand && hyp(vx, vz) < 150)) { const h = I.vert('H', i, j); v.push(i, j, h, h + a); } }); if (!v.length) return; G.lifts.push({ v, t: 0, T, burn }); for (const s of I.near(x, z, R)) if (loose1(G, s) && s.kind !== 'isle' && f(s.x, s.z) > 1) HO.breakSolid(G, s, s.x - x, s.z - z, 1); };
  function tiles(G, s, x, z, r) { // dalles touchées par un cercle
    for (const g of s.rings) for (let k = 0; k < g.n; k++) { const t = g.base + k; if (s.gone.has(t)) continue; const a = (k + 0.5) / g.n * 6.28319, m = g.n > 1 ? (g.a + g.b) / 2 : 0, tx = s.x + Math.cos(a) * m, tz = s.z + Math.sin(a) * m; if (hyp(tx - x, tz - z) < r + 0.7) { s.gone.add(t); G.broken += 0.25; G.ev.push(['tile', s, t, tx, tz]); } }
  }

  // ---- Objets
  HO.breakSolid = function (G, s, dx, dz, f, whole) {
    if (s.dead || !HP[s.kind] || (!G.sand && KEEP[s.kind])) return false; s.dead = true; G.broken++; const l = hyp(dx, dz) || 1; dx /= l; dz /= l; if (s.kind === 'flame') { G.I.fire.out = true; G.ev.push(['snuff', s]); return true; }
    if (s.up) for (const u of s.up) if (!u.dead && G.loose.length < 70) { u.dead = true; G.broken++; const o = loosen(G, u, 'fall'); o.wait = 0.06 + Math.random() * 0.12; o.vx = dx * Math.min(f, 6) * 0.5 * Math.random(); o.vz = dz * Math.min(f, 6) * 0.5 * Math.random(); G.ev.push(['crack', u]); topple(G, u, dx, dz, f); } else HO.breakSolid(G, u, dx, dz, f); // ce qui reposait dessus s'écroule
    if (whole) return true; if (TALL[s.kind] && f < 6) { const h = (s.kind === 'tree' ? 1.35 : 1) * (s.y1 - s.y0); G.falls.push({ s, dx, dz, th: 0.03, w: 0.25 + f * 0.22, L: h, dy: 0, vy: 0 }); G.ev.push(['crack', s]); } else G.ev.push(['shatter', s, dx, dz, f, 0]);
    if (s.kind === 'ship') G.spells.push({ k: 99, t: 0, x: s.x, y: s.y0 + 1, z: s.z }); return true;
  };
  function topple(G, s, dx, dz, f) { if (s.up) for (const u of s.up) if (!u.dead) { u.dead = true; G.broken++; if (G.loose.length < 70) { const o = loosen(G, u, 'fall'); o.wait = 0.14 + Math.random() * 0.2; o.vx = dx * 1.5 * Math.random() + rnd(); o.vz = dz * 1.5 * Math.random() + rnd(); G.ev.push(['crack', u]); } else G.ev.push(['shatter', u, dx, dz, f, 0]); topple(G, u, dx, dz, f); } }
  function wound(G, s, n, dx, dz, f) { if (s.dead || !HP[s.kind] || (!G.sand && KEEP[s.kind])) return; s.hurt = (s.hurt || 0) + n; if (s.hurt >= hard(s)) HO.breakSolid(G, s, dx, dz, f); else G.ev.push(['chip', s]); }

  HO.wound = wound; HO.tendre = (G, s) => !!loose1(G, s); // ce que l'armure peut casser
  // Onde de choc : casse, projette, creuse. o = { dig, burn, quiet, k (couleur), max (dégâts) }
  HO.blast = function (G, x, y, z, r, n, o) {
    o = o || {}; const F = HO.force(G); if (F > 0 && (G.sand || o.mine)) { n *= 1 + F; if (G.sand) { r = Math.min(r * (1 + 0.3 * F), r + 5); if (o.dig) o = Object.assign({}, o, { dig: o.dig * (1 + 0.25 * F) }); } } // plus fort et plus large en armure
    const I = G.I, p = G.p; if (!o.quiet) G.ev.push(['boom', { x, y, z, r, k: o.k, col: o.col }]);
    for (const s of I.near(x, z, r)) { if (s.dead || (s.ball && s.kind !== 'flame')) continue; if (s.gone) { if (G.sand && n >= 1 && Math.abs(y - s.y1) < r && hyp(s.x - x, s.z - z) < s.r + r) tiles(G, s, x, z, r * 0.75); continue; } const dx = s.x - x, dz = s.z - z, d = Math.max(0, hyp(dx, dz) - span(s, x, z)), v = y < s.y0 ? s.y0 - y : y > s.y1 ? y - s.y1 : 0; if (d > r || v > r) continue; const k = 1 - 0.6 * Math.max(d, v) / r; wound(G, s, n * k, dx || rnd(), dz || rnd(), n * k); }
    for (const f of G.foes) { const dx = f.x - x, dz = f.z - z, d = hyp(dx, dz, f.y - y) - f.r; if (f.hp > 0 && d < r) HO.hitFoe(G, f, Math.max(1, Math.round(Math.min(n, o.max || 5) * (1 - 0.5 * Math.max(0, d) / r))) * (o.mine ? HO.poids(G, f) : 1), dx / (hyp(dx, dz) || 1), dz / (hyp(dx, dz) || 1), 14); }
    const px = p.x - x, pz = p.z - z, pd = hyp(px, pz); if (!o.quiet && !o.mine && n > 4 && pd < r * 1.2 && Math.abs(p.y - y) < r && !p.dead && !p.cast && !(G.dome > 0)) { const k = 1 - pd / (r * 1.2); p.vx += px / (pd || 1) * 13 * k; p.vz += pz / (pd || 1) * 13 * k; p.vy = Math.max(p.vy, 10 * k); p.ground = false; } // le souffle pousse, sans blesser
    if (o.dig) HO.dig(G, x, z, r * 0.9, o.dig, o.burn);
  };
  // L'arme entaille aussi le décor
  HO.cut = function (G, m, sx, sz) {
    const p = G.p, I = G.I, w = HO.WEAPONS[p.wep]; if ((m.hit || m.smash) && !p.hits.has(G)) { p.hits.add(G); const [a, r, n, dig] = m.hit || [1.7, 2.6, 3, 0.55]; HO.blast(G, p.x + sx * a, p.y + (dig ? 0.2 : 1.1), p.z + sz * a, r, n, { dig, burn: dig > 1.5 ? 0.4 : 0, mine: true, quiet: !dig, k: 40 + p.wep, max: Math.min(m.dmg, 5) }); if (m.smash) return; }
    if (m.smash) return; const F = HO.force(G), dur = G.sand ? F : 0, R = (m.reach || w.reach) - 0.6 + 0.6 * dur, arc = m.arc === undefined ? (w.arc === undefined ? 0.3 : w.arc) : m.arc;
    for (const s of I.near(p.x, p.z, R)) { if (s.dead || p.hits.has(s) || s.ball || s.gone || s.y0 > p.y + 2.2 || s.y1 < p.y + 0.2) continue; const dx = s.x - p.x, dz = s.z - p.z, d = hyp(dx, dz); if (d - span(s, p.x, p.z) > R || (!m.all && dx * sx + dz * sz < arc * d && d > span(s, p.x, p.z) + 0.5)) continue; p.hits.add(s); if (p.arm) p.arm.poing = p.arm.k; G.ev.push(['clash', { x: p.x + dx / (d || 1) * Math.min(d, R * 0.8), y: p.y + 1.1, z: p.z + dz / (d || 1) * Math.min(d, R * 0.8) }]); const side = p.mv === 1 ? -1 : 1; wound(G, s, m.dmg * 0.8 * (w.wood && WOOD[s.kind] ? w.wood : 1) * (1 + F + dur), sx * 0.6 + sz * side, sz * 0.6 - sx * side, 1.5 + 3 * dur); if (dur > 0.5 && !p.hits.has(HO)) { p.hits.add(HO); HO.blast(G, p.x + dx / (d || 1) * Math.min(d, R), p.y + 1.2, p.z + dz / (d || 1) * Math.min(d, R), 2.2, m.dmg * 1.6, { quiet: true, mine: true }); } }
  };

  // ---- Projectiles : flèches, plasma, disques, hache, bombes de lave, orbes
  const SHELL = HO.SHELL = { arrow: { v: 64, g: 5, r: 2.1, n: 3, dig: 0.35, burn: 0.3, max: 2, life: 2.6 }, plasma: { v: 32, g: 0, r: 4.6, n: 8, dig: 1.4, burn: 1, max: 4, life: 4 }, nova: { v: 25, g: 0, r: 8.4, n: 14, dig: 3.2, burn: 1, max: 6, life: 5 }, disc: { v: 36, g: 0, n: 2.2, max: 1, back: 0.62, life: 5 }, axe: { v: 32, g: 0, n: 6, max: 3, back: 0.7, life: 5 }, bomb: { v: 0, g: 15, r: 3.8, n: 7, dig: 1.1, burn: 1, max: 3, life: 8 }, orb: { v: 38, g: 0, r: 3, n: 5, dig: 0.6, burn: 0.3, max: 2, life: 4 } };
  HO.shell = (G, k, x, y, z, vx, vy, vz) => { const o = { k, x, y, z, vx, vy, vz, t: 0, hits: new Set() }; if (G.shells.length < 40) G.shells.push(o); return o; };
  HO.fire = function (G, shot) {
    const p = G.p, [k, n] = shot, K = SHELL[k], a = p.aim, sx = Math.sin(p.face), sz = Math.cos(p.face), x = p.x + sx * 0.8, y = p.y + 1.4, z = p.z + sz * 0.8; let dx = a.x - x, dy = a.y - y, dz = a.z - z, d = hyp(dx, dy, dz); if (!p.aimed || d < 1 || dx * sx + dz * sz < 0) { dx = sx; dy = 0.02; dz = sz; d = 1; } dy = dy / d + K.g * Math.min(d, 60) / (2 * K.v * K.v); dx /= d; dz /= d;
    for (let i = 0; i < n; i++) { const e = (i - (n - 1) / 2) * 0.13, c = Math.cos(e), s = Math.sin(e); HO.shell(G, k, x, y, z, (dx * c + dz * s) * K.v, dy * K.v, (dz * c - dx * s) * K.v); } G.ev.push(['fire', k]);
  };
  function shells(G, dt) {
    const p = G.p, I = G.I; for (const o of G.shells) {
      const K = SHELL[o.k]; o.t += dt; if (K.back && (o.ret || o.t > K.back)) { if (!o.ret) { o.ret = true; o.hits.clear(); } const dx = p.x - o.x, dy = p.y + 1.2 - o.y, dz = p.z - o.z, d = hyp(dx, dy, dz) || 1, v = K.v * 1.25, e = Math.min(1, dt * 9); o.vx += (dx / d * v - o.vx) * e; o.vy += (dy / d * v - o.vy) * e; o.vz += (dz / d * v - o.vz) * e; if (d < 1.3) { o.gone = true; G.ev.push(['catch', o]); continue; } } else o.vy -= K.g * dt;
      o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (o.t > K.life || o.y < -90) { o.gone = true; continue; }
      let boom = false; for (const f of G.foes) if (f.hp > 0 && !o.hits.has(f) && hyp(f.x - o.x, f.y - o.y, f.z - o.z) < f.r + 0.55) { o.hits.add(f); if (K.r) boom = true; else { const l = hyp(o.vx, o.vz) || 1; HO.hitFoe(G, f, K.max * (G.ups > 1 ? 2 : 1) * HO.poids(G, f), o.vx / l, o.vz / l, 10); } }
      if (!boom) for (const s of I.touch(o.x, o.z)) if (!s.dead && !s.ball && !s.gone && s.kind !== 'npc' && !o.hits.has(s) && o.y > s.y0 && o.y < s.y1 + 0.2 && hyp(s.x - o.x, s.z - o.z) < span(s, o.x, o.z) + 0.35) { o.hits.add(s); if (K.r) { boom = true; break; } const dx = s.x - o.x, dz = s.z - o.z; G.ev.push(['clash', { x: o.x, y: o.y, z: o.z }]); wound(G, s, K.n, o.vx, o.vz, 3); if (!s.dead && !o.ret) { const l = hyp(dx, dz) || 1, k = (o.vx * dx + o.vz * dz) / l; if (k > 0) { o.vx -= 2 * k * dx / l; o.vz -= 2 * k * dz / l; } } }
      const h = I.height(o.x, o.z), w = I.wet(o.x, o.z) && h < I.WATER ? I.WATER : h; if (o.y < w + 0.1) { if (K.r) boom = true; else { o.y = w + 0.3; o.vy = Math.abs(o.vy) * 0.5; } }
      if (boom) { o.gone = true; HO.blast(G, o.x, o.y, o.z, K.r, K.n, { dig: o.y < h + K.r * 0.7 ? K.dig : 0, burn: K.burn, k: 30 + Object.keys(SHELL).indexOf(o.k), max: K.max, mine: K.r < 5 }); }
    } if (G.shells.some((o) => o.gone)) G.shells = G.shells.filter((o) => !o.gone);
  }

  // ---- Lévitation
  const size = (s) => (s.kind === 'rock' ? s.size : s.kind === 'tree' || s.kind === 'pine' ? 1.5 * s.k : s.t === 'box' ? Math.max(s.hx, s.hz) : s.kind === 'drum' ? s.r : s.k > 2 ? s.k * 0.6 : 0.9);
  function loosen(G, s, st) { const o = { s, x: s.x, y: (s.y0 + s.y1) / 2, z: s.z, vx: 0, vy: 0, vz: 0, ax: rnd(), az: rnd(), w: 0.4 + Math.random(), ang: 0, size: size(s), st, t: 0 }; o.cx = o.x; o.cy = o.y; o.cz = o.z; const l = hyp(o.ax, o.az) || 1; o.ax /= l; o.az /= l; if (s.bat !== undefined && o.size > 3) o.w *= 0.4; G.loose.push(o); return o; }
  function grab(G, a) {
    const I = G.I, F = HO.force(G); let best = 3.2 + 1.8 * F, hit = null; for (const s of I.near(a.x, a.z, 4 + 2 * F)) { if (!loose1(G, s) || s.kind === 'isle') continue; const d = hyp(s.x - a.x, s.z - a.z) - span(s, a.x, a.z) + (a.y < s.y0 ? s.y0 - a.y : a.y > s.y1 ? a.y - s.y1 : 0) * 0.6; if (d < best && a.y > s.y0 - 2 && a.y < s.y1 + 3) { best = d; hit = s; } }
    let o; if (hit) { HO.breakSolid(G, hit, 1, 0, 9, true); if (hit.kind === 'ship') G.spells = G.spells.filter((q) => q.k !== 99); o = loosen(G, hit, 'held'); } else { const y = Math.max(I.height(a.x, a.z), -60); o = { s: null, x: a.x, y, z: a.z, vx: 0, vy: 0, vz: 0, ax: 1, az: 0, w: 0.7, ang: 0, size: 1.5 + 0.9 * F, st: 'held', t: 0, cx: 0, cy: 0, cz: 0 }; G.loose.push(o); HO.dig(G, a.x, a.z, 2.4 + 1.2 * F, 1.9 + 0.7 * F, 0.25); } G.p.held = o; G.ev.push(['grab', o]);
  }
  HO.throwHeld = function (G) { const p = G.p, o = p.held, a = p.aim; if (!o) return; p.held = null; const d = hyp(a.x - o.x, a.y - o.y, a.z - o.z) || 1, v = 40 * (1 + 0.55 * HO.force(G)); o.st = 'thrown'; o.t = 0; o.vx = (a.x - o.x) / d * v; o.vy = (a.y - o.y) / d * v + 9 * d / v; o.vz = (a.z - o.z) / d * v; o.w = 7; p.face = Math.atan2(a.x - p.x, a.z - p.z); p.cast = { k: 4, t: 0, done: true, toss: true }; G.ev.push(['throw', o]); };
  HO.dropHeld = (G) => { const o = G.p.held; if (o) { o.st = 'fall'; G.p.held = null; } };

  // ---- Lancer d'un pouvoir
  function release(G, k) {
    const p = G.p, I = G.I, a = Object.assign({}, p.aim), y = I.height(a.x, a.z), fl = y < -100 ? a.y : Math.max(y, a.y); let dx = a.x - p.x, dz = a.z - p.z; const l = hyp(dx, dz) || 1; dx /= l; dz /= l; G.ev.push(['cast', k, a]); const S = (o) => { G.spells.push(Object.assign({ k, x: a.x, y: fl, z: a.z, t: 0, n: 0, dx, dz }, o)); return G.spells[G.spells.length - 1]; };
    if (k === 0) S({ T: 0.95, size: 1 }); if (k === 1) S({ y: fl + 3.2, T: 4.4 }); if (k === 3) S({ x: p.x, y: p.y, z: p.z, r: 1.5, hit: new Set(), fis: Array.from({ length: 6 }, (_, i) => p.face + i * 1.047 + rnd() * 0.5) }); if (k === 4) grab(G, a); if (k === 5) S({});
    if (k === 6) S({ hit: new Set() }); if (k === 7) S({ T: 8.5, w: 0 }); if (k === 8) S({ x: p.x, y: p.y, z: p.z }); if (k === 9) S({ x: p.x, y: p.y, z: p.z, r: 2, hit: new Set() }); if (k === 11) S({ T: 10, y: fl + 19 });
    if (k === 12) { const cx = a.x, cz = a.z; HO.raise(G, cx, cz, 10, 0.45, (x, z) => { const u = (x - cx) * dx + (z - cz) * dz, v = -(x - cx) * dz + (z - cz) * dx; return 5.6 * ease(2.3, 1.2, Math.abs(u)) * ease(8.6, 7, Math.abs(v)); }, 0.1); G.ev.push(['rise', a, 9]); }
    if (k === 13) { HO.raise(G, a.x, a.z, 19, 1.5, (x, z) => { const d = hyp(x - a.x, z - a.z) / 19; return d < 1 ? 17 * Math.pow(1 - d * d, 1.7) * (0.85 + 0.3 * HO.maths.fbm(x * 0.2, z * 0.2)) : 0; }, 0.1); G.ev.push(['rise', a, 17]); }
    if (k === 14) S({ x: p.x + dx * 2.5, z: p.z + dz * 2.5, y: p.y, w: 0 });
    if (k === 15) { HO.blast(G, a.x, fl + 0.5, a.z, 7.6, 8, { quiet: true, dig: 0.4, max: 4 }); for (let i = 0; i < 15; i++) { const b = i * 2.4, r = i ? 2.2 + 1.35 * Math.sqrt(i) : 0; G.ev.push(['spike', a.x + Math.cos(b) * r, a.z + Math.sin(b) * r, i ? 1.6 + Math.random() * 1.6 : 4.4, 15, b]); } G.ev.push(['rise', a, 7]); }
    if (k === 16) { HO.raise(G, a.x, a.z, 15, 1.1, (x, z) => { const d = hyp(x - a.x, z - a.z) / 15; return d < 0.18 ? 7.4 : d < 1 ? 11 * Math.pow(1 - (d - 0.18) / 0.82, 1.4) : 0; }, 1.4); S({ T: 6.4 }); G.ev.push(['rise', a, 14]); }
    if (k === 17) S({ b: [] });
    if (k === 18) { HO.blast(G, p.x, p.y + 0.5, p.z, 3.2, 4, { quiet: true, max: 2 }); G.ev.push(['warp', { x: p.x, y: p.y, z: p.z }]); const s = I.height(a.x, a.z) > -100 ? 0 : 6; p.x = a.x - dx * (0.7 + s); p.z = a.z - dz * (0.7 + s); p.y = Math.max(HO.floorAt(G, p.x, p.z, a.y + 2.5)[0], a.y - 1.2); p.vx = p.vz = 0; p.vy = 0; p.ground = false; HO.blast(G, p.x, p.y + 0.5, p.z, 3.2, 4, { quiet: true, max: 2 }); G.ev.push(['warp', { x: p.x, y: p.y, z: p.z }], ['jumped']); }
    if (k === 19) { G.slow = 7; G.ev.push(['say', 'Le temps se fige']); } if (k === 20) G.dome = 9; if (k === 21) { G.spells = G.spells.filter((s) => s.k !== 21); S({ T: 11 }); }
    if (k === 22) HO.rebuild(G, p.x, p.z, 46); if (k === 23) S({ y: fl + 12, T: 3.4 });
  }
  // Un immeuble revient en entier, et rien ne revient sans ce qui le porte
  function entiers(I, back) {
    const vus = new Set(), leve = (s) => { s.dead = false; s.hurt = 0; back.push(s); }, B = HO.CITE && HO.CITE.bats; let n = 0;
    for (let i = 0; i < back.length; i++) { const b = back[i].bat; if (b === undefined || vus.has(b) || !B[b]) continue; vus.add(b); const q = B[b]; if (q.nom !== 'cour') for (const s of I.heal(q.x, q.z, Math.max(q.w, q.d))) back.push(s); for (const s of I.near(q.x, q.z, 16)) if (s.bat === b && s.dead) leve(s); }
    if (back.some((s) => s.role === 'cite' || HO.MEUBLES && HO.MEUBLES[s.kind])) do { n = 0; for (const s of I.solids) if (s.dead && s.up && s.up.some((u) => !u.dead)) { leve(s); n++; } } while (n); return back;
  }
  HO.rebuild = function (G, x, z, r) { const I = G.I, back = entiers(I, I.heal(x, z, r)), set = new Set(back), q = G.p; q.climb = null; q.y = Math.max(q.y, I.height(q.x, q.z)); G.falls = G.falls.filter((f) => !set.has(f.s)); G.loose = G.loose.filter((o) => { if (!set.has(o.s)) return true; if (G.p.held === o) G.p.held = null; return false; }); G.lifts = G.lifts.filter((l) => hyp(l.v[0] * I.cell - I.HALF - x, l.v[1] * I.cell - I.HALF - z) > r); if (hyp(x - I.fire.x, z - I.fire.z) < r) I.fire.out = false; G.broken = Math.max(0, G.broken - back.length); const D = G.dirty || (G.dirty = new Set()); r += 16; for (let j = I.cc(z - r) - 1; j <= I.cc(z + r) + 1; j++) for (let i = I.cc(x - r) - 1; i <= I.cc(x + r) + 1; i++) if (i >= 0 && j >= 0 && i < I.NC && j < I.NC) D.add(I.chunk(i, j)); G.ev.push(['revive', back, x, z, r - 16]); };

  // Attire un objet proche vers un centre mobile (trou noir, tornade, supernova)
  function pull(G, s, R, st, H) { let b = R, q = null; for (const o of G.I.near(s.x, s.z, R)) { if (!loose1(G, o)) continue; const d = hyp(o.x - s.x, o.z - s.z) - span(o); if (d < b && Math.abs((o.y0 + o.y1) / 2 - s.y) < H) { b = d; q = o; } } if (!q || G.loose.length > 60) return; HO.breakSolid(G, q, 1, 0, 9, true); if (q.kind !== 'flame') loosen(G, q, st).to = s; G.ev.push(['crack', q]); }
  const foesIn = (G, x, z, r, f) => { for (const q of G.foes) if (q.hp > 0) { const dx = q.x - x, dz = q.z - z, d = hyp(dx, dz); if (d < r + q.r) f(q, dx / (d || 1), dz / (d || 1), d); } };
  const bolt = (G, x0, y0, z0, x1, y1, z1, w) => G.ev.push(['bolt', [x0, y0, z0, x1, y1, z1], w || 1]);

  // Les habitants réagissent aux explosions ; trombe, vague et crevasse n'en font pas : on les prévient ici
  const stir = (G, x, y, z, r) => { const F = G.folk; if (F && F.active.length && F.bangs.length < 24) F.bangs.push({ x, y, z, r, n: 3, t: 0 }); };
  HO.stepRuin = function (G, inp, dt) {
    const p = G.p, I = G.I, PW = HO.POWERS; if (inp.aim) { Object.assign(p.aim, inp.aim); p.aimed = true; } p.mana = G.sand ? 100 : Math.min(100, p.mana + 13 * dt); for (let i = 0; i < PW.length; i++) if (p.cd[i] > 0) p.cd[i] = Math.max(0, p.cd[i] - dt * (G.sand ? 2.2 : 1)); G.slow = Math.max(0, G.slow - dt); G.dome = Math.max(0, G.dome - dt);
    const face = (r) => { let d = Math.atan2(p.aim.x - p.x, p.aim.z - p.z) - p.face; d = Math.atan2(Math.sin(d), Math.cos(d)); p.face += d * Math.min(1, dt * r); };
    if (inp.cast >= 0 && !p.dead && !p.cast && !p.climb) { const k = inp.cast, w = PW[k]; if (!HO.known(G).p.has(k)) G.ev.push(['deny'], ['say', 'Ce pouvoir dort encore dans un sanctuaire']); else { p.sel = k; if (p.held) HO.throwHeld(G); else if (p.cd[k] > 0) G.ev.push(['deny']); else if (p.mana < w.cost) G.ev.push(['deny'], ['say', 'Pas assez d’énergie']); else { p.mana -= w.cost; p.cd[k] = w.cd + w.T * (w.hold ? 0 : 1); p.cast = { k, t: 0, done: false }; p.atk = 0; p.roll = null; G.ev.push(['charge', k]); } } }
    const c = p.cast; if (c) {
      const w = PW[c.k]; c.t += dt; face(12); if ((w.pose === 5 || w.pose === 3) && !p.ride) { p.vx *= Math.exp(-8 * dt); p.vz *= Math.exp(-8 * dt); if (!c.done) p.vy = Math.max(p.vy, 0); }
      if (!c.done && c.t >= w.at) { c.done = true; if (!w.hold) release(G, c.k); else { c.held = true; G.ev.push(['cast', c.k, p.aim]); } }
      if (w.hold) { if (c.done) { p.mana -= (G.sand ? 0 : 31) * dt; c.tick = (c.tick || 0) - dt; if (c.tick <= 0) { const a = p.aim; if (c.k === 2) { c.tick = 0.07; HO.blast(G, a.x, a.y, a.z, 1.5, 1.1, { quiet: true, dig: I.height(a.x, a.z) > a.y - 1.5 ? 0.42 : 0, burn: 1 }); } else { c.tick = 0.1; const dx = a.x - p.x, dy = a.y - p.y - 1.4, dz = a.z - p.z, d = hyp(dx, dy, dz) || 1; for (const q of [3, 6.5, 10.5, 15]) if (q < d + 3) HO.blast(G, p.x + dx / d * q, p.y + 1.4 + dy / d * q, p.z + dz / d * q, 1.1 + q * 0.17, 1.15, { quiet: true, dig: 0.05, burn: 1 }); } } } if (c.t > 0.3 && (!inp.beam || p.mana <= 0 || p.dead || c.t > w.T)) p.cast = null; } else if (c.t >= w.T || p.dead) p.cast = null;
    }

    for (const s of G.spells) {
      s.t += dt; const h = I.height(s.x, s.z), g = h < -100 ? s.y : h;
      if (s.k === 0 && s.t >= s.T) { s.gone = true; HO.blast(G, s.x, h < -100 ? s.y : Math.max(h, Math.min(s.y, h + 9)), s.z, 6.4 * s.size, 9, { k: 0, dig: 3.1 * s.size * s.size, burn: 1 }); }
      if (s.k === 1) { // attire tout, puis implose
        const R = 11 * Math.min(1, s.t * 0.9); s.n -= dt; if (s.n <= 0 && s.t < s.T - 0.3) { s.n = 0.09; pull(G, s, R, 'suck', 13); HO.dig(G, s.x + rnd() * 3, s.z + rnd() * 3, 5.4, 0.16, 0.2); }
        if (G.sand) for (const o of I.near(s.x, s.z, 7)) if (o.gone && hyp(o.x - s.x, o.z - s.z) < o.r + 7) tiles(G, o, s.x, s.z, Math.min(6, s.t * 2)); foesIn(G, s.x, s.z, 13, (f, dx, dz, d) => { if (f.kind !== 'drone') return; f.stun = 0.2; f.vx -= dx * 60 * dt; f.vz -= dz * 60 * dt; f.y += (s.y - f.y) * dt * 2; if (d < 1.6) HO.hitFoe(G, f, 9, 0, 0, 0); });
        if (s.t >= s.T) { s.gone = true; HO.blast(G, s.x, s.y - 2.4, s.z, 8, 8, { k: 1, dig: 1.6, burn: 0.5 }); }
      }
      if (s.k === 3) { // onde qui court au sol, avec des failles
        s.r += 23 * dt; for (const o of I.near(s.x, s.z, s.r)) { if (!solid(o) || s.hit.has(o) || o.kind === 'isle') continue; const dx = o.x - s.x, dz = o.z - s.z; if (hyp(dx, dz) - span(o) < s.r && Math.abs(o.y0 - s.y) < 11) { s.hit.add(o); wound(G, o, 5 * (1 - s.r / 42), dx, dz, 2); } }
        foesIn(G, s.x, s.z, s.r, (f, dx, dz) => { if (!s.hit.has(f)) { s.hit.add(f); HO.hitFoe(G, f, 3, dx, dz, 13); } });
        while (s.n < s.r && s.n < 25) { s.n += 1.3; s.fis.forEach((a, i) => { s.fis[i] = a + rnd() * 0.22; HO.dig(G, s.x + Math.sin(a) * (s.n + 1.5), s.z + Math.cos(a) * (s.n + 1.5), 1.75, 1.5, 0.8); }); } if (s.r > 27) s.gone = true;
      }
      if (s.k === 5) { while (s.n < 18 && s.t > s.n * 0.2) { s.n++; const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 30, x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r; if (I.inside(x, z)) G.spells.push({ k: 0, x, y: Math.max(I.height(x, z), -40), z, t: 0, T: 0.9 + Math.random() * 0.3, size: 0.75 + Math.random() * 0.55 }); } if (s.t > 4) { s.gone = true; G.spells.push({ k: 0, x: s.x, y: s.y, z: s.z, t: 0, T: 1.5, size: 2.5 }); G.ev.push(['doom']); } }
      if (s.k === 6) { while (!s.gone && s.t > s.n * 0.08) { // l'éclair saute de proche en proche
          if (!s.n) { bolt(G, s.x + 9, s.y + 60, s.z - 6, s.x, s.y, s.z, 2); HO.blast(G, s.x, s.y + 0.4, s.z, 3.4, 6, { k: 6, dig: 0.8, burn: 1, max: 4 }); s.y += 1; } else { let b = 14, q = null; for (const f of G.foes) if (f.hp > 0 && !s.hit.has(f)) { const d = hyp(f.x - s.x, f.z - s.z) - 5; if (d < b) { b = d; q = f; } } if (!q) for (const o of I.near(s.x, s.z, 14)) if (loose1(G, o) && !s.hit.has(o) && o.kind !== 'isle') { const d = hyp(o.x - s.x, o.z - s.z); if (d < b) { b = d; q = o; } } if (!q || s.n > 9) { s.gone = true; break; } s.hit.add(q); const y = q.y1 !== undefined ? (q.y0 + q.y1) / 2 : q.y; bolt(G, s.x, s.y, s.z, q.x, y, q.z); if (q.hp !== undefined) HO.hitFoe(G, q, 3, 0, 0, 0); else wound(G, q, 5, q.x - s.x, q.z - s.z, 3); s.x = q.x; s.y = y; s.z = q.z; } s.n++; } }
      if (s.k === 7) { const v = 7.5; s.x += s.dx * v * dt + Math.sin(s.t * 2.3) * 3 * dt; s.z += s.dz * v * dt + Math.cos(s.t * 1.9) * 3 * dt; s.y = g < -50 ? s.y : g; s.n -= dt; if (s.n <= 0 && s.t < s.T - 0.6) { s.n = 0.1; if ((s.w = (s.w || 0) + 1) % 4 === 1) stir(G, s.x, s.y + 1, s.z, 4.5); pull(G, s, 6.5, 'whirl', 14); HO.dig(G, s.x, s.z, 3, 0.05, 0.2); } if (G.sand) for (const o of I.near(s.x, s.z, 4)) if (o.gone && hyp(o.x - s.x, o.z - s.z) < o.r + 4) tiles(G, o, s.x, s.z, 2.5); foesIn(G, s.x, s.z, 7, (f, dx, dz) => { if (f.kind !== 'drone') return; f.stun = 0.4; f.vx += (-dx * 20 - dz * 40) * dt * 3; f.vz += (-dz * 20 + dx * 40) * dt * 3; f.y = Math.min(f.y + 9 * dt, g + 12); if ((f.spun = (f.spun || 0) + dt) > 0.7) { f.spun = 0; HO.hitFoe(G, f, 1, dx, dz, 12); } }); if (s.t >= s.T) s.gone = true; }
      if (s.k === 8) { while (s.n < 17 && s.t > s.n * 0.035) { s.n++; for (const e of s.n > 5 ? [-1, 0, 1] : [0]) { const d = 1.4 + s.n * 1.35, x = s.x + s.dx * d - s.dz * e * s.n * 0.2, z = s.z + s.dz * d + s.dx * e * s.n * 0.2; if (I.height(x, z) < -100) continue; G.ev.push(['spike', x + rnd() * 0.5, z + rnd() * 0.5, 0.7 + s.n * 0.08 + Math.random() * 0.5, 8, Math.atan2(s.dx, s.dz)]); HO.blast(G, x, I.height(x, z) + 0.8, z, 1.7, 2.2, { quiet: true, max: 1 }); foesIn(G, x, z, 2.2, (f) => { if (f.kind === 'drone') { f.stun = 3.2; f.ice = 3.2; f.vx = f.vz = 0; } }); } } if (s.n >= 17) s.gone = true; }
      if (s.k === 9) { s.r += 17 * dt; const cx = s.x + s.dx * s.r, cz = s.z + s.dz * s.r; if (s.r > (s.w || 0)) { s.w = s.r + 4; for (const e of [-8, 0, 8]) { const x = cx - s.dx * 2 - s.dz * e, z = cz - s.dz * 2 + s.dx * e; stir(G, x, I.height(x, z) + 1, z, 4.5); } } for (const o of I.near(cx, cz, 14)) { if (!loose1(G, o) || s.hit.has(o) || o.kind === 'isle') continue; const u = (o.x - s.x) * s.dx + (o.z - s.z) * s.dz, v = -(o.x - s.x) * s.dz + (o.z - s.z) * s.dx; if (Math.abs(v) > 13 || u > s.r + span(o) || u < s.r - 4) continue; s.hit.add(o); if (hard(o) < 9) { HO.breakSolid(G, o, s.dx, s.dz, 9, true); if (o.kind !== 'flame' && G.loose.length < 60) { const q = loosen(G, o, 'fall'); q.vx = s.dx * 17; q.vz = s.dz * 17; q.vy = 5 + Math.random() * 4; q.w = 3; } else G.ev.push(['shatter', o, s.dx, s.dz, 6, 0]); } else wound(G, o, 6, s.dx, s.dz, 3); } for (const f of G.foes) if (f.hp > 0 && !s.hit.has(f)) { const u = (f.x - s.x) * s.dx + (f.z - s.z) * s.dz, v = -(f.x - s.x) * s.dz + (f.z - s.z) * s.dx; if (Math.abs(v) < 13 && Math.abs(u - s.r) < 3) { s.hit.add(f); HO.hitFoe(G, f, 3, s.dx, s.dz, 20); } } if (s.r > 52) s.gone = true; }
      if (s.k === 11) { s.n -= dt; if (s.n <= 0) { s.n = 0.22 + Math.random() * 0.25; let x = s.x + rnd() * 30, z = s.z + rnd() * 30; const f = G.foes.filter((q) => q.hp > 0 && hyp(q.x - s.x, q.z - s.z) < 17); if (f.length && Math.random() < 0.6) { x = f[0].x; z = f[0].z; } else if (Math.random() < 0.65) { const q = I.near(x, z, 6).filter((o) => loose1(G, o)); if (q.length) { x = q[0].x; z = q[0].z; } } const y = I.height(x, z); if (y > -100) { bolt(G, x + rnd() * 6, s.y, z + rnd() * 6, x, y, z, 1.4); HO.blast(G, x, y + 0.6, z, 2.9, 5, { k: 6, dig: 0.55, burn: 1, max: 3, mine: true }); } } if (s.t >= s.T) s.gone = true; }
      if (s.k === 14) { while (s.n < 46 && s.t * 34 > s.n) { s.n += 1.5; s.w = clamp(s.w + rnd() * 0.5, -1.6, 1.6); const x = s.x + s.dx * s.n - s.dz * s.w, z = s.z + s.dz * s.n + s.dx * s.w; if (I.height(x, z) < -100) { s.n = 99; break; } stir(G, x, I.height(x, z) + 1, z, 2.2); HO.dig(G, x, z, 2.5, 3.4, 0.9); G.ev.push(['rift', x, z]); foesIn(G, x, z, 3, (f, dx, dz) => { if (f.rift !== s) { f.rift = s; HO.hitFoe(G, f, 3, dx, dz, 10); } }); } if (s.n >= 46) s.gone = true; }
      if (s.k === 16) { s.n -= dt; if (s.t > 1 && s.n <= 0 && s.t < s.T - 0.4) { s.n = 0.2; const a = Math.random() * 6.283, v = 5 + Math.random() * 10; HO.shell(G, 'bomb', s.x, g + 1.4, s.z, Math.cos(a) * v, 15 + Math.random() * 7, Math.sin(a) * v); G.ev.push(['spew', { x: s.x, y: g + 1, z: s.z }]); } if (s.t >= s.T) s.gone = true; }
      if (s.k === 17) { while (s.n < 16 && s.t > s.n * 0.09) { const a = s.n * 2.4, r = s.n ? 2.1 * Math.sqrt(s.n) : 0; s.n++; s.b.push({ x: s.x + Math.cos(a) * r, z: s.z + Math.sin(a) * r, t: 0 }); } for (const b of s.b) if (!b.done && (b.t += dt) > 0.42) { b.done = true; const y = I.height(b.x, b.z); if (y > -100) { HO.blast(G, b.x, y + 0.5, b.z, 2.5, 6, { k: 17, dig: 0.6, max: 3, mine: true }); G.ev.push(['stuck', b.x, y, b.z]); } } if (s.n >= 16 && s.b.every((b) => b.done)) s.gone = true; }
      if (s.k === 21) { s.x = p.x; s.y = p.y + 1.1; s.z = p.z; s.n -= dt; if (s.n <= 0) { s.n = 0.12; for (const o of I.near(p.x, p.z, 3.4)) if (loose1(G, o) && hyp(o.x - p.x, o.z - p.z) - span(o) < 3.4 && o.y0 < p.y + 2.4 && o.y1 > p.y + 0.4) wound(G, o, 1.2, o.x - p.x, o.z - p.z, 2); foesIn(G, p.x, p.z, 3.6, (f, dx, dz) => { if (Math.abs(f.y - p.y - 1) < 3 && (f.orb || 0) < G.t) { f.orb = G.t + 0.5; HO.hitFoe(G, f, 1, dx, dz, 9); } }); } if (s.t >= s.T || p.dead) { s.gone = true; if (!p.dead) for (let i = 0; i < 8; i++) { const a = i * 0.785 + s.t * 3, x = p.x + Math.cos(a) * 2.6, y = p.y + 1.6, z = p.z + Math.sin(a) * 2.6, dx = p.aim.x - x, dy = p.aim.y - y, dz = p.aim.z - z, d = hyp(dx, dy, dz) || 1; HO.shell(G, 'orb', x, y, z, dx / d * 38 + rnd() * 4, dy / d * 38 + 2, dz / d * 38 + rnd() * 4); } } }
      if (s.k === 23) { s.n -= dt; if (s.n <= 0 && s.t < s.T - 0.4) { s.n = 0.07; pull(G, s, 22 * Math.min(1, s.t), 'suck', 30); } if (s.t >= s.T) { s.gone = true; HO.blast(G, s.x, Math.max(g, s.y - 12) + 1, s.z, 27, 40, { k: 23, dig: 9, burn: 1, max: 9 }); G.ev.push(['doom']); } }
      if (s.k === 99 && s.t > 0.15) { s.gone = true; HO.blast(G, s.x, s.y, s.z, 7, 6, { k: 0, dig: 1.8, burn: 1 }); }
    }
    if (G.spells.some((s) => s.gone)) G.spells = G.spells.filter((s) => !s.gone);
    if (G.dome > 0) { G.domeN = (G.domeN || 0) - dt; const R = 4; if (G.domeN <= 0) { G.domeN = 0.12; for (const o of I.near(p.x, p.z, R)) if (loose1(G, o) && hyp(o.x - p.x, o.z - p.z) - span(o) < R && o.y0 < p.y + 4 && o.y1 > p.y + 0.3) wound(G, o, 2.4, o.x - p.x, o.z - p.z, 6); } foesIn(G, p.x, p.z, R, (f, dx, dz) => { if (f.kind === 'boss' || Math.abs(f.y - p.y) > 4) return; if ((f.orb || 0) < G.t) { f.orb = G.t + 0.5; HO.hitFoe(G, f, 1, dx, dz, 16); } }); for (const q of G.shots) if (!q.mine && hyp(q.x - p.x, q.y - p.y - 1, q.z - p.z) < R) { q.mine = true; q.vx *= -1.5; q.vz *= -1.5; q.vy = 0; G.ev.push(['parry', q]); } }
    for (const l of G.lifts) { l.t += dt; const e = ease(0, 1, l.t / l.T); for (let i = 0; i < l.v.length; i += 4) setH(G, l.v[i], l.v[i + 1], mix(l.v[i + 2], l.v[i + 3], e), l.burn ? 0.6 + l.burn : undefined); if (l.t >= l.T) l.gone = true; } if (G.lifts.some((l) => l.gone)) G.lifts = G.lifts.filter((l) => !l.gone);
    shells(G, dt);

    // Objets qui basculent
    for (const f of G.falls) {
      const s = f.s, g = I.height(s.x, s.z), low = g - s.y0 - f.dy; if (low < -0.6) { f.vy -= 21 * dt; f.dy = Math.max(f.dy + f.vy * dt, g > -100 ? g - s.y0 : -999); }
      f.w += 1.5 * 21 / f.L * Math.sin(Math.max(f.th, 0.05)) * dt; f.th += f.w * dt; const h = Math.sin(f.th) * f.L, tx = s.x + f.dx * h, tz = s.z + f.dz * h, ty = s.y0 + f.dy + Math.cos(f.th) * f.L; if (f.dy < -90) { f.gone = true; continue; }
      if ((f.th > 0.5 && ty <= I.height(tx, tz) + 0.25) || f.th > 2.6) { f.gone = true; G.ev.push(['shatter', s, f.dx, f.dz, 2, f.th, f.dy]); const big = f.L > 20 ? 4 : 1.3; for (let k = 0.35; k <= 1; k += big > 2 ? 0.13 : 0.32) HO.blast(G, s.x + f.dx * h * k, ty + 0.5, s.z + f.dz * h * k, big, big > 2 ? 6 : 1.7, { quiet: big < 2, dig: big > 2 ? 0.7 : 0 }); }
    }
    if (G.falls.some((f) => f.gone)) G.falls = G.falls.filter((f) => !f.gone);
    // Objets qui volent : attirés, portés ou lancés
    for (const o of G.loose) {
      if (o.wait > 0) { o.wait -= dt; continue; } o.t += dt; o.ang += o.w * dt;
      if (o.st === 'held') { const up = 2.2 + o.size, x = p.x + Math.sin(p.face) * (1.9 + o.size), z = p.z + Math.cos(p.face) * (1.9 + o.size), k = Math.min(1, dt * 5); o.x += (x - o.x) * k; o.y += (p.y + up + Math.sin(o.t * 2) * 0.15 - o.y) * k; o.z += (z - o.z) * k; continue; }
      if (o.st === 'suck') { const s = o.to; if (s.gone) { o.st = 'fall'; continue; } const dx = s.x - o.x, dy = s.y - o.y, dz = s.z - o.z, d = hyp(dx, dy, dz) || 1, a = 34 + 60 / d; o.vx += (dx / d * a - dz / d * 15) * dt; o.vy += dy / d * a * dt; o.vz += (dz / d * a + dx / d * 15) * dt; const e = Math.exp(-1.3 * dt); o.vx *= e; o.vy *= e; o.vz *= e; o.w += dt * 3; if (d < 1.3) { o.gone = true; G.ev.push(['gulp', o]); } }
      else if (o.st === 'whirl') { const s = o.to, a = Math.atan2(o.z - s.z, o.x - s.x) + dt * (5 - Math.min(3, o.size)), r = 1.6 + Math.min(6, (o.y - s.y) * 0.34 + o.size), k = Math.min(1, dt * 5), nx = s.x + Math.cos(a) * r, nz = s.z + Math.sin(a) * r; o.vx = (nx - o.x) * k / dt; o.vz = (nz - o.z) * k / dt; o.vy = 5 - o.size * 0.7; o.w = 5; if (s.gone || o.t > 3 + o.size * 0.4) { o.st = 'thrown'; o.t = 0; const l = hyp(o.vx, o.vz) || 1; o.vx *= 17 / l; o.vz *= 17 / l; o.vy = 6; } }
      else o.vy -= (o.st === 'thrown' ? 18 : 21) * dt;
      o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (o.y < -90) o.gone = true; if (o.gone || o.st === 'suck' || o.st === 'whirl') continue;
      let hit = o.y - o.size * 0.4 < I.height(o.x, o.z); if (!hit && o.st === 'thrown') { hit = G.foes.some((f) => f.hp > 0 && hyp(f.x - o.x, f.y - o.y, f.z - o.z) < f.r + o.size + 0.3) || I.touch(o.x, o.z).some((s) => !s.dead && !s.ball && !s.gone && s.kind !== 'npc' && o.y > s.y0 && o.y < s.y1 && hyp(s.x - o.x, s.z - o.z) < span(s, o.x, o.z) + o.size * 0.6); }
      if (!hit && o.st === 'fall' && o.s && o.s.bat !== undefined && o.vy < -4) for (const s of I.touch(o.x, o.z)) if (!s.dead && s.bat !== undefined && s.y1 - s.y0 > 2 && s.y1 > o.y - (o.s.y1 - o.s.y0) * 0.5 && s.y0 < o.y && HO.dansMur(s, o.x, o.z)) { hit = true; wound(G, s, o.size > 3 ? 1.4 : 0.3, o.vx, o.vz, 3); break; } // un étage s'écrase sur ce qui tient encore dessous, et l'abîme
      if (!hit && HO.percute && o.vx * o.vx + o.vy * o.vy + o.vz * o.vz > 30) hit = HO.percute(G, o); // un véhicule sur la trajectoire
      if (hit) { o.gone = true; G.ev.push(['smash', o]); if (o.st === 'fall' && o.size > 1.2 && HO.fracas) HO.fracas(G, o); if (o.st === 'thrown') HO.blast(G, o.x, o.y, o.z, 2.6 + o.size, 5, { dig: 0.8 + o.size * 0.4, k: 4 }); }
    }
    if (G.loose.some((o) => o.gone)) G.loose = G.loose.filter((o) => !o.gone);
  };
})(typeof window !== 'undefined' ? window.HO : globalThis.HO);
