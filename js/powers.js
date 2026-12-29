// Règles de la destruction et de la magie, sans affichage. Testé par tests/sand.js.
(function (HO) {
  const hyp = Math.hypot, { clamp } = HO, rnd = () => Math.random() - 0.5;
  // Résistance de chaque objet ; en aventure, ce qui sert à la quête est protégé
  const HP = { tree: 2, shroom: 1, rock: 3, crystal: 1.5, pillar: 4, crate: 1, mast: 2, lamp: 0.5, altar: 5, rune: 4, gate: 7, ship: 6, isle: 4, flame: 1 }, KEEP = { altar: 1, rune: 1, gate: 1, isle: 1, floor: 1, flame: 1, npc: 1 }, TALL = { tree: 1, pillar: 1, mast: 1, lamp: 1, rune: 1, gate: 1 };
  HO.POWERS = [{ id: 'meteore', name: 'Météore', cost: 25, cd: 1.1, T: 0.8, at: 0.44 }, { id: 'trou', name: 'Trou noir', cost: 45, cd: 5, T: 0.8, at: 0.4 }, { id: 'rayon', name: 'Rayon', cost: 8, cd: 0.3, T: 9, at: 0.22, hold: true }, { id: 'seisme', name: 'Séisme', cost: 30, cd: 2.5, T: 1.05, at: 0.46 }, { id: 'levitation', name: 'Lévitation', cost: 12, cd: 0.4, T: 0.55, at: 0.2 }, { id: 'cataclysme', name: 'Cataclysme', cost: 100, cd: 12, T: 2.3, at: 1.6 }];

  const total = (I) => I.total || (I.total = I.solids.reduce((n, s) => n + (HP[s.kind] ? 1 : s.gone ? s.count / 4 : 0), 0));
  HO.ruined = (G) => Math.min(100, Math.round((G.broken + (G.dug || 0) / 900) / total(G.I) * 100));

  // Creuse le sol. Au-delà de l'épaisseur de l'île, le trou débouche dans le vide
  HO.dig = function (G, x, z, r, depth, burn) {
    const I = G.I, R = r * 1.35, half = I.size / 2, i0 = clamp(Math.floor((x - R + half) / I.cell), 0, I.n - 1), i1 = clamp(Math.ceil((x + R + half) / I.cell), 0, I.n - 1), j0 = clamp(Math.floor((z - R + half) / I.cell), 0, I.n - 1), j1 = clamp(Math.ceil((z + R + half) / I.cell), 0, I.n - 1); if (i0 >= i1 || j0 >= j1) return;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const q = j * I.n + i; if (I.hole[q]) continue; const vx = i * I.cell - half, vz = j * I.cell - half, w = 1 + 0.12 * Math.sin(vx * 2.3 + vz) + 0.1 * Math.sin(vz * 3.1 - vx * 1.7), d = hyp(vx - x, vz - z) / (r * w); if (d > 1.35 || hyp(vx - I.npc.x, vz - I.npc.z) < 2.6) continue;
      if (!G.sand && I.solids.some((s) => s.gone && hyp(vx - s.x, vz - s.z) < s.r + 1.5)) continue;
      let h = I.H[q] - (d < 1 ? depth * Math.pow(1 - d * d, 1.15) : 0); h += Math.min(depth * 0.13, Math.max(0, I.H0[q] + 0.8 - h)) * Math.exp(-Math.pow((d - 1.1) / 0.13, 2)); // rebord, jamais plus haut que 0,8 m if (!G.sand) h = Math.max(h, I.H0[q] - 1.5);
      const b = I.bottom(vx, vz) - 6; if (h <= b) { h = b; I.hole[q] = 1; G.pierced = true; } G.dug = (G.dug || 0) + Math.max(0, I.H[q] - h); I.H[q] = h; if (burn) I.road[q] = Math.max(I.road[q], Math.min(2, 1 + (1.15 - d) * burn));
    }
    const D = G.dirty; G.dirty = D ? [Math.min(D[0], i0), Math.min(D[1], j0), Math.max(D[2], i1), Math.max(D[3], j1)] : [i0, j0, i1, j1];
    // Ce qui perd son appui tombe
    for (const s of I.solids) { if (s.dead || !HP[s.kind] || s.kind === 'isle' || s.kind === 'flame' || Math.abs(s.x - x) > R + 1 || Math.abs(s.z - z) > R + 1) continue; if (I.height(s.x, s.z) < s.y0 - 0.1) HO.breakSolid(G, s, rnd(), rnd(), 0.5); }
    if (G.sand) for (const s of I.solids) if (s.gone && hyp(s.x - x, s.z - z) < s.r + R) tiles(G, s, x, z, r * 0.9);
  };
  function tiles(G, s, x, z, r) { // dalles touchées par un cercle
    for (const g of s.rings) for (let k = 0; k < g.n; k++) { const t = g.base + k; if (s.gone.has(t)) continue; const a = (k + 0.5) / g.n * 6.28319, m = g.n > 1 ? (g.a + g.b) / 2 : 0, tx = s.x + Math.cos(a) * m, tz = s.z + Math.sin(a) * m; if (hyp(tx - x, tz - z) < r + 0.7) { s.gone.add(t); G.broken += 0.25; G.ev.push(['tile', s, t, tx, tz]); } }
  }

  HO.breakSolid = function (G, s, dx, dz, f, whole) {
    if (s.dead || !HP[s.kind] || (!G.sand && KEEP[s.kind])) return false; s.dead = true; G.broken++; const l = hyp(dx, dz) || 1; dx /= l; dz /= l; if (s.kind === 'flame') { G.I.fire.out = true; G.ev.push(['snuff', s]); return true; }
    if (whole) return true; if (TALL[s.kind] && f < 6) { const h = (s.kind === 'tree' ? 1.35 : 1) * (s.y1 - s.y0); G.falls.push({ s, dx, dz, th: 0.03, w: 0.25 + f * 0.22, L: h, dy: 0, vy: 0 }); G.ev.push(['crack', s]); } else G.ev.push(['shatter', s, dx, dz, f, 0]);
    if (s.kind === 'ship') G.spells.push({ k: 9, t: 0, x: s.x, y: s.y0 + 1, z: s.z }); return true;
  };
  function wound(G, s, n, dx, dz, f) { if (s.dead || !HP[s.kind] || (!G.sand && KEEP[s.kind])) return; s.hurt = (s.hurt || 0) + n; const m = HP[s.kind] * (s.kind === 'rock' ? clamp(s.size, 0.5, 2.5) : 1); if (s.hurt >= m) HO.breakSolid(G, s, dx, dz, f); else G.ev.push(['chip', s]); }
  const span = (s) => s.r || Math.max(s.hx, s.hz);

  // Onde de choc : casse, projette, creuse. o = { dig, burn, quiet }
  HO.blast = function (G, x, y, z, r, n, o) {
    o = o || {}; const I = G.I, p = G.p; if (!o.quiet) G.ev.push(['boom', { x, y, z, r, k: o.k }]);
    for (const s of I.solids) { if (s.dead || s.t === 'sph' && s.kind !== 'flame') continue; if (s.gone) { if (G.sand && n >= 1 && Math.abs(y - s.y1) < r && hyp(s.x - x, s.z - z) < s.r + r) tiles(G, s, x, z, r * 0.75); continue; } const dx = s.x - x, dz = s.z - z, d = Math.max(0, hyp(dx, dz) - span(s)), y0 = s.y0 === undefined ? s.y - s.r : s.y0, y1 = s.y1 === undefined ? s.y + s.r : s.y1, v = y < y0 ? y0 - y : y > y1 ? y - y1 : 0; if (d > r || v > r) continue; const k = 1 - 0.6 * Math.max(d, v) / r; wound(G, s, n * k, dx || rnd(), dz || rnd(), n * k); }
    for (const f of G.foes) { const dx = f.x - x, dz = f.z - z, d = hyp(dx, dz, f.y - y) - f.r; if (f.hp > 0 && d < r) HO.hitFoe(G, f, Math.max(1, Math.round(Math.min(n, 5) * (1 - 0.5 * Math.max(0, d) / r))), dx / (hyp(dx, dz) || 1), dz / (hyp(dx, dz) || 1), 14); }
    const px = p.x - x, pz = p.z - z, pd = hyp(px, pz); if (!o.quiet && n > 4 && pd < r * 1.2 && Math.abs(p.y - y) < r && !p.dead && !p.cast) { const k = 1 - pd / (r * 1.2); p.vx += px / (pd || 1) * 13 * k; p.vz += pz / (pd || 1) * 13 * k; p.vy = Math.max(p.vy, 10 * k); p.ground = false; } // le souffle pousse, sans blesser
    if (o.dig) HO.dig(G, x, z, r * 0.9, o.dig, o.burn);
  };
  // La lame entaille aussi le décor
  HO.cut = function (G, m, sx, sz) {
    const p = G.p, I = G.I; if (m.smash && !p.hits.has(G)) { p.hits.add(G); HO.blast(G, p.x + sx * 1.7, p.y + 0.2, p.z + sz * 1.7, 2.6, 3, { dig: 0.55 }); return; }
    if (m.smash) return; for (const s of I.solids) { if (s.dead || p.hits.has(s) || s.t === 'sph' || s.gone || s.y0 > p.y + 2.2 || s.y1 < p.y + 0.2) continue; const dx = s.x - p.x, dz = s.z - p.z, d = hyp(dx, dz); if (d - span(s) > 1.9 || (!m.all && dx * sx + dz * sz < 0.3 * d)) continue; p.hits.add(s); G.ev.push(['clash', { x: p.x + dx / (d || 1) * Math.min(d, 1.5), y: p.y + 1.1, z: p.z + dz / (d || 1) * Math.min(d, 1.5) }]); const side = p.mv === 1 ? -1 : 1; wound(G, s, m.dmg * 0.8, sx * 0.6 + sz * side, sz * 0.6 - sx * side, 1.5); }
  };

  // ---- Lévitation
  const size = (s) => (s.kind === 'rock' ? s.size : s.kind === 'tree' ? 1.5 * s.k : s.t === 'box' ? Math.max(s.hx, s.hz) : 0.9);
  function loosen(G, s, st) { const o = { s, x: s.x, y: (s.y0 + s.y1) / 2, z: s.z, vx: 0, vy: 0, vz: 0, ax: rnd(), az: rnd(), w: 0.4 + Math.random(), ang: 0, size: size(s), st, t: 0 }; o.cx = o.x; o.cy = o.y; o.cz = o.z; const l = hyp(o.ax, o.az) || 1; o.ax /= l; o.az /= l; G.loose.push(o); return o; }
  function grab(G, a) {
    const I = G.I; let best = 3.2, hit = null; for (const s of I.solids) { if (s.dead || s.t === 'sph' || s.gone || !HP[s.kind] || (!G.sand && KEEP[s.kind]) || s.kind === 'isle') continue; const d = hyp(s.x - a.x, s.z - a.z) - span(s); if (d < best && a.y > s.y0 - 2 && a.y < s.y1 + 3) { best = d; hit = s; } }
    let o; if (hit) { HO.breakSolid(G, hit, 1, 0, 9, true); if (hit.kind === 'ship') G.spells = G.spells.filter((q) => q.k !== 9); o = loosen(G, hit, 'held'); } else { const y = Math.max(I.height(a.x, a.z), -60); o = { s: null, x: a.x, y, z: a.z, vx: 0, vy: 0, vz: 0, ax: 1, az: 0, w: 0.7, ang: 0, size: 1.5, st: 'held', t: 0, cx: 0, cy: 0, cz: 0 }; G.loose.push(o); HO.dig(G, a.x, a.z, 2.4, 1.9, 0.25); } G.p.held = o; G.ev.push(['grab', o]);
  }
  HO.throwHeld = function (G) { const p = G.p, o = p.held, a = p.aim; if (!o) return; p.held = null; const d = hyp(a.x - o.x, a.y - o.y, a.z - o.z) || 1, v = 40; o.st = 'thrown'; o.t = 0; o.vx = (a.x - o.x) / d * v; o.vy = (a.y - o.y) / d * v + 9 * d / v; o.vz = (a.z - o.z) / d * v; o.w = 7; p.face = Math.atan2(a.x - p.x, a.z - p.z); p.cast = { k: 4, t: 0, done: true, toss: true }; G.ev.push(['throw', o]); };
  HO.dropHeld = (G) => { const o = G.p.held; if (o) { o.st = 'fall'; G.p.held = null; } };

  function release(G, k) {
    const p = G.p, a = Object.assign({}, p.aim), y = G.I.height(a.x, a.z), fl = y < -100 ? a.y : Math.max(y, a.y); G.ev.push(['cast', k, a]);
    if (k === 0) G.spells.push({ k, x: a.x, y: fl, z: a.z, t: 0, T: 0.95, size: 1 });
    if (k === 1) G.spells.push({ k, x: a.x, y: fl + 3.2, z: a.z, t: 0, T: 4.4, n: 0 });
    if (k === 3) G.spells.push({ k, x: p.x, y: p.y, z: p.z, t: 0, r: 1.5, hit: new Set(), n: 0, fis: Array.from({ length: 6 }, (_, i) => p.face + i * 1.047 + rnd() * 0.5) });
    if (k === 4) grab(G, a); if (k === 5) G.spells.push({ k, x: a.x, y: fl, z: a.z, t: 0, n: 0 });
  }

  HO.stepRuin = function (G, inp, dt) {
    const p = G.p, I = G.I, PW = HO.POWERS; if (inp.aim) Object.assign(p.aim, inp.aim); p.mana = G.sand ? 100 : Math.min(100, p.mana + 13 * dt); for (let i = 0; i < 6; i++) p.cd[i] = Math.max(0, p.cd[i] - dt * (G.sand ? 2.2 : 1));
    const face = (r) => { let d = Math.atan2(p.aim.x - p.x, p.aim.z - p.z) - p.face; d = Math.atan2(Math.sin(d), Math.cos(d)); p.face += d * Math.min(1, dt * r); };
    if (inp.cast >= 0 && !p.dead && !p.cast && !p.climb) { const k = inp.cast, w = PW[k]; p.sel = k; if (p.held) HO.throwHeld(G); else if (p.cd[k] > 0) G.ev.push(['deny']); else if (p.mana < w.cost) G.ev.push(['deny'], ['say', 'Pas assez d’énergie']); else { p.mana -= w.cost; p.cd[k] = w.cd + w.T * (w.hold ? 0 : 1); p.cast = { k, t: 0, done: false }; p.atk = 0; p.roll = null; G.ev.push(['charge', k]); } }
    const c = p.cast; if (c) {
      const w = PW[c.k]; c.t += dt; face(12); if (c.k === 5 || c.k === 3) { p.vx *= Math.exp(-8 * dt); p.vz *= Math.exp(-8 * dt); if (!c.done) p.vy = Math.max(p.vy, 0); }
      if (!c.done && c.t >= w.at) { c.done = true; if (!w.hold) release(G, c.k); else { c.held = true; G.ev.push(['cast', c.k, p.aim]); } }
      if (w.hold) { if (c.done) { p.mana -= (G.sand ? 0 : 31) * dt; c.tick = (c.tick || 0) - dt; if (c.tick <= 0) { c.tick = 0.07; const a = p.aim; HO.blast(G, a.x, a.y, a.z, 1.5, 1.1, { quiet: true, dig: I.height(a.x, a.z) > a.y - 1.5 ? 0.42 : 0, burn: 1 }); } } if (c.t > 0.3 && (!inp.beam || p.mana <= 0 || p.dead || c.t > w.T)) p.cast = null; } else if (c.t >= w.T || p.dead) p.cast = null;
    }

    for (const s of G.spells) {
      s.t += dt;
      if (s.k === 0 && s.t >= s.T) { s.gone = true; const h = I.height(s.x, s.z); HO.blast(G, s.x, h < -100 ? s.y : Math.max(h, Math.min(s.y, h + 9)), s.z, 6.4 * s.size, 9, { k: 0, dig: 3.1 * s.size * s.size, burn: 1 }); }
      if (s.k === 1) { // attire tout, puis implose
        const R = 11 * Math.min(1, s.t * 0.9); s.n -= dt; if (s.n <= 0 && s.t < s.T - 0.3) { s.n = 0.09; let b = R, q = null; for (const o of I.solids) { if (o.dead || o.t === 'sph' || o.gone || !HP[o.kind] || (!G.sand && KEEP[o.kind])) continue; const d = hyp(o.x - s.x, o.z - s.z) - span(o); if (d < b && Math.abs((o.y0 + o.y1) / 2 - s.y) < 13) { b = d; q = o; } } if (q) { HO.breakSolid(G, q, 1, 0, 9, true); if (q.kind !== 'flame') loosen(G, q, 'suck').to = s; G.ev.push(['crack', q]); } HO.dig(G, s.x + rnd() * 3, s.z + rnd() * 3, 5.4, 0.16, 0.2); }
        if (G.sand) for (const o of I.solids) if (o.gone && hyp(o.x - s.x, o.z - s.z) < o.r + 7) tiles(G, o, s.x, s.z, Math.min(6, s.t * 2)); for (const f of G.foes) { const dx = s.x - f.x, dz = s.z - f.z, d = hyp(dx, dz); if (f.hp > 0 && d < 13 && f.kind === 'drone') { f.stun = 0.2; f.vx += dx / (d || 1) * 60 * dt; f.vz += dz / (d || 1) * 60 * dt; f.y += (s.y - f.y) * dt * 2; if (d < 1.6) HO.hitFoe(G, f, 9, 0, 0, 0); } }
        if (s.t >= s.T) { s.gone = true; HO.blast(G, s.x, s.y - 2.4, s.z, 8, 8, { k: 1, dig: 1.6, burn: 0.5 }); }
      }
      if (s.k === 3) { // onde qui court au sol, avec des failles
        s.r += 23 * dt; for (const o of I.solids) { if (o.dead || s.hit.has(o) || o.t === 'sph' || o.gone || o.kind === 'isle') continue; const dx = o.x - s.x, dz = o.z - s.z; if (hyp(dx, dz) - span(o) < s.r && Math.abs(o.y0 - s.y) < 11) { s.hit.add(o); wound(G, o, 5 * (1 - s.r / 42), dx, dz, 2); } }
        for (const f of G.foes) { const dx = f.x - s.x, dz = f.z - s.z, d = hyp(dx, dz); if (f.hp > 0 && !s.hit.has(f) && d < s.r) { s.hit.add(f); HO.hitFoe(G, f, 3, dx / (d || 1), dz / (d || 1), 13); } }
        while (s.n < s.r && s.n < 25) { s.n += 1.3; s.fis.forEach((a, i) => { s.fis[i] = a + rnd() * 0.22; HO.dig(G, s.x + Math.sin(a) * (s.n + 1.5), s.z + Math.cos(a) * (s.n + 1.5), 1.75, 1.5, 0.8); }); } if (s.r > 27) s.gone = true;
      }
      if (s.k === 5) { while (s.n < 18 && s.t > s.n * 0.2) { s.n++; const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 30, x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r; if (I.inside(x, z)) G.spells.push({ k: 0, x, y: Math.max(I.height(x, z), -40), z, t: 0, T: 0.9 + Math.random() * 0.3, size: 0.75 + Math.random() * 0.55 }); } if (s.t > 4) { s.gone = true; G.spells.push({ k: 0, x: s.x, y: s.y, z: s.z, t: 0, T: 1.5, size: 2.5 }); G.ev.push(['doom']); } }
      if (s.k === 9 && s.t > 0.15) { s.gone = true; HO.blast(G, s.x, s.y, s.z, 7, 6, { k: 0, dig: 1.8, burn: 1 }); }
    }
    if (G.spells.some((s) => s.gone)) G.spells = G.spells.filter((s) => !s.gone);

    // Objets qui basculent
    for (const f of G.falls) {
      const s = f.s, g = I.height(s.x, s.z), low = g - s.y0 - f.dy; if (low < -0.6) { f.vy -= 21 * dt; f.dy = Math.max(f.dy + f.vy * dt, g > -100 ? g - s.y0 : -999); }
      f.w += 1.5 * 21 / f.L * Math.sin(Math.max(f.th, 0.05)) * dt; f.th += f.w * dt; const h = Math.sin(f.th) * f.L, tx = s.x + f.dx * h, tz = s.z + f.dz * h, ty = s.y0 + f.dy + Math.cos(f.th) * f.L; if (f.dy < -90) { f.gone = true; continue; }
      if ((f.th > 0.5 && ty <= I.height(tx, tz) + 0.25) || f.th > 2.6) { f.gone = true; G.ev.push(['shatter', s, f.dx, f.dz, 2, f.th, f.dy]); for (let k = 0.35; k <= 1; k += 0.32) HO.blast(G, s.x + f.dx * h * k, ty + 0.5, s.z + f.dz * h * k, 1.3, 1.7, { quiet: true }); }
    }
    if (G.falls.some((f) => f.gone)) G.falls = G.falls.filter((f) => !f.gone);
    // Objets qui volent : attirés, portés ou lancés
    for (const o of G.loose) {
      o.t += dt; o.ang += o.w * dt;
      if (o.st === 'held') { const up = 2.2 + o.size, x = p.x + Math.sin(p.face) * (1.9 + o.size), z = p.z + Math.cos(p.face) * (1.9 + o.size), k = Math.min(1, dt * 5); o.x += (x - o.x) * k; o.y += (p.y + up + Math.sin(o.t * 2) * 0.15 - o.y) * k; o.z += (z - o.z) * k; continue; }
      if (o.st === 'suck') { const s = o.to; if (s.gone) { o.st = 'fall'; continue; } const dx = s.x - o.x, dy = s.y - o.y, dz = s.z - o.z, d = hyp(dx, dy, dz) || 1, a = 34 + 60 / d; o.vx += (dx / d * a - dz / d * 15) * dt; o.vy += dy / d * a * dt; o.vz += (dz / d * a + dx / d * 15) * dt; const e = Math.exp(-1.3 * dt); o.vx *= e; o.vy *= e; o.vz *= e; o.w += dt * 3; if (d < 1.3) { o.gone = true; G.ev.push(['gulp', o]); } }
      else o.vy -= (o.st === 'thrown' ? 18 : 21) * dt;
      o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (o.y < -90) o.gone = true; if (o.gone || o.st === 'suck') continue;
      let hit = o.y - o.size * 0.4 < I.height(o.x, o.z); if (!hit && o.st === 'thrown') { hit = G.foes.some((f) => f.hp > 0 && hyp(f.x - o.x, f.y - o.y, f.z - o.z) < f.r + o.size + 0.3) || I.solids.some((s) => !s.dead && s.t !== 'sph' && !s.gone && s.kind !== 'npc' && o.y > s.y0 && o.y < s.y1 && hyp(s.x - o.x, s.z - o.z) < span(s) + o.size * 0.6); }
      if (hit) { o.gone = true; G.ev.push(['smash', o]); if (o.st === 'thrown') HO.blast(G, o.x, o.y, o.z, 2.6 + o.size, 5, { dig: 0.8 + o.size * 0.4, k: 4 }); }
    }
    if (G.loose.some((o) => o.gone)) G.loose = G.loose.filter((o) => !o.gone);
  };
})(typeof window !== 'undefined' ? window.HO : globalThis.HO);
