// Armure de nanites : l'enfiler, la retirer, ce qu'elle change. Aucun affichage (le dessin est dans js/armure.js, boutons et jauge dans js/parure.js).
(function (HO) {
  // Teintes : plaque principale, plaque secondaire, sous-couche, lumière
  HO.TEINTES = [
    { name: 'Braise', a: '#a8401a', b: '#5e6672', c: '#23262c', lum: '#7fe9ff' },
    { name: 'Nuit', a: '#1a2130', b: '#5b6675', c: '#0e1014', lum: '#5fb4ff' },
    { name: 'Givre', a: '#c9d3da', b: '#5d7f9c', c: '#2b3138', lum: '#8ffcff' },
    { name: 'Jade', a: '#12463a', b: '#a98a4a', c: '#1a1d1c', lum: '#8dffb0' },
  ];
  const { clamp } = HO, hyp = HO.hyp, NEXUS = 27, MET = 1.7, OTE = 1.2; // durées, en secondes
  // coups encaissés, repos après une rupture, délai avant réparation, réparation complète (s) ; rayon : charge, tir, extinction, énergie, intégrité, recharge, portée
  const A = HO.ARMURE = { coups: 6, repos: 12, delai: 5, repare: 14, charge: 0.4, tir: 1.1, fin: 0.2, mana: 30, use: 0.08, recharge: 3.5, portee: 48 };
  // p.arm : on = voulue, k = part du corps couverte (0 à 1), e = intégrité (0 à 1), ray = rayon de poitrine (0 à 1), teinte
  //   charge = lueur avant le tir, but = bout du rayon, poing = coup porté, vol = propulseurs, choc = coup reçu et brise = rupture (1 puis s'éteignent), cd = repos restant
  HO.newArmure = (o) => { o = o && typeof o === 'object' ? o : {}; const t = o.teinte | 0, e = +o.e, cd = clamp(+o.cd || 0, 0, A.repos); return { on: !!o.on && !cd, k: 0, e: e >= 0 && e <= 1 ? (o.on ? Math.max(e, 0.2) : e) : 1, ray: 0, teinte: HO.TEINTES[t] ? t : 0, charge: 0, but: { x: 0, y: 0, z: 0 }, poing: 0, vol: false, choc: 0, brise: 0, cd, touche: false, calme: 9, tir: 0, recharge: 0, tic: 0, belier: 0, plein: false, nexus: null }; };
  HO.packArmure = (a) => (a ? { on: a.on, e: Math.round(a.e * 100) / 100, teinte: a.teinte, cd: a.cd > 0 ? Math.ceil(a.cd) : undefined } : undefined);
  HO.coupsArmure = (a) => A.coups * (a.nexus ? 1.5 : 1);
  // Force du porteur (0 à 1) : elle grandit pendant que l'armure se forme
  HO.force = (G) => { const a = G.p.arm; return a ? a.k : 0; };
  // Multiplie les dégâts ; le Gardien, lui, résiste mieux
  HO.poids = (G, f) => 1 + HO.force(G) * (f.kind === 'boss' && !G.sand ? 0.35 : 1);
  const recule = (G, r, v) => { const p = G.p; for (const f of G.foes) { if (f.hp <= 0 || f.kind !== 'drone') continue; const dx = f.x - p.x, dz = f.z - p.z, d = hyp(dx, dz) || 1; if (d > r || Math.abs(f.y - p.y - 1) > 4) continue; f.vx = dx / d * v; f.vz = dz / d * v; f.stun = Math.max(f.stun, 0.4); f.st = 'idle'; } };

  // Un coup reçu use l'armure à la place des cœurs. Vrai : le coup est paré
  HO.encaisse = function (G, x, z, n) {
    const p = G.p, a = p.arm; if (!a || a.k < 0.3 || (!a.on && a.k < 0.6)) return false; if (G.talk || G.dome > 0 || p.safe > 0 || p.inv > 0 || p.dead) return true;
    const lourd = G.boss && G.boss.hp > 0 ? 1.5 : 1, dx = p.x - x, dz = p.z - z, d = hyp(dx, dz) || 1; if (!G.sand) a.e = Math.max(0, a.e - n * lourd / HO.coupsArmure(a) / Math.max(0.5, a.k)); // en bac à sable, elle ne s'use pas
    a.calme = 0; a.choc = 1; p.inv = 0.85; p.vx += dx / d * 3.5; p.vz += dz / d * 3.5; recule(G, 2.6, 9); G.ev.push(['encaisse', { x: p.x - dx / d * 0.35, y: p.y + 1.15, z: p.z - dz / d * 0.35 }, a.e]);
    if (a.e < 0.004) { a.e = 0; a.on = a.plein = false; a.brise = 1; a.cd = A.repos; a.tir = a.ray = a.charge = 0; p.inv = 1.4; recule(G, 8, 13); G.ev.push(['brise', { x: p.x, y: p.y + 1, z: p.z }], ['say', 'L’armure se brise !'], ['save']); }
    return true;
  };
  // Réception lourde : le sol craque ; en bac à sable, il se creuse et ce qui est autour cède
  HO.atterrit = function (G, v, on) {
    const p = G.p; if (v < 13.5 || p.mv === 5 && p.atk > 0) return; const r = clamp(1.6 + (v - 13) * 0.16, 1.7, 4.2);
    G.ev.push(['impact', { x: p.x, y: p.y, z: p.z, r }]); if (G.sand) return HO.blast(G, p.x, p.y + 0.2, p.z, r, 2 + (v - 13) * 0.3, { dig: on ? 0 : 0.5 + (v - 13) * 0.05, burn: 0.3, mine: true, k: 40 });
    G.ev.push(['boom', { x: p.x, y: p.y + 0.2, z: p.z, r: r * 0.8, k: 40 }]); if (!on && v > 15.5) HO.dig(G, p.x, p.z, r * 0.8, 0.14, 0.75); for (const f of G.foes) if (f.hp > 0) { const dx = f.x - p.x, dz = f.z - p.z, d = hyp(dx, dz) || 1; if (d < r + f.r && Math.abs(f.y - p.y - 1) < 2.5) HO.hitFoe(G, f, 1, dx / d, dz / d, 13); }
  };
  // Dernier coup d'un enchaînement : une onde de choc part devant
  HO.onde = function (G, sx, sz) {
    const p = G.p, x = p.x + sx * 1.6, z = p.z + sz * 1.6, y = p.y + 0.5; G.ev.push(['onde', { x, y, z }]);
    if (G.sand) return HO.blast(G, x, y, z, 4.4, 5, { mine: true, k: 41, dig: p.ground && !p.on ? 0.5 : 0 }); G.ev.push(['boom', { x, y, z, r: 3.6, k: 41 }]);
    for (const f of G.foes) if (f.hp > 0) { const dx = f.x - x, dz = f.z - z, d = hyp(dx, dz) || 1; if (d < 4.6 + f.r && Math.abs(f.y - p.y - 1) < 3) HO.hitFoe(G, f, 1, dx / d, dz / d, 15); }
  };

  // Distance à laquelle un trait (x, y, z vers dx, dy, dz) entre dans un obstacle élargi de m ; -1 s'il passe à côté
  function entre(s, x, y, z, dx, dy, dz, m) {
    let a = 0, b = 1e3; const tranche = (o, d, l, h) => { if (Math.abs(d) < 1e-6) return o > l && o < h; const u = (l - o) / d, v = (h - o) / d; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); return a <= b; };
    if (!tranche(y, dy, s.y0 - m, s.y1 + m)) return -1; const X = x - s.x, Z = z - s.z;
    if (s.t === 'box') { const c = Math.cos(s.yaw), q = Math.sin(s.yaw); return tranche(X * c - Z * q, dx * c - dz * q, -s.hx - m, s.hx + m) && tranche(X * q + Z * c, dx * q + dz * c, -s.hz - m, s.hz + m) ? a : -1; }
    const r = s.r + m, A = dx * dx + dz * dz, B = X * dx + Z * dz, C = X * X + Z * Z - r * r, D = B * B - A * C; if (A < 1e-6) return C < 0 ? a : -1; if (D < 0) return -1; const w = Math.sqrt(D); a = Math.max(a, (-B - w) / A); b = Math.min(b, (w - B) / A); return a <= b ? a : -1;
  }
  // Rayon de poitrine : traverse tout ce qui casse, jusqu'au sol, à un obstacle protégé ou à bout de portée (a.touche : il a atteint quelque chose)
  function tire(G) {
    const p = G.p, I = G.I, a = p.arm, b = a.but, sx = Math.sin(p.face), sz = Math.cos(p.face), x = p.x + sx * 0.25, y = p.y + 1.3, z = p.z + sz * 0.25; let dx = p.aim.x - x, dy = p.aim.y - y, dz = p.aim.z - z, d = hyp(dx, dy, dz), L = A.portee; if (!p.aimed || d < 1 || dx * sx + dz * sz < 0) { dx = sx; dy = 0; dz = sz; d = 1; } dx /= d; dy /= d; dz /= d; a.touche = false;
    const sol = (t) => { const v = y + dy * t, q = HO.floorAt(G, x + dx * t, z + dz * t, v + 0.4); return q[0] > v && (!q[1] || !!q[1].gone); };
    for (let t = 0.8; t < L; t += 0.8) if (sol(t)) { let u = t - 0.8, v = t; for (let i = 0; i < 5; i++) { const m = (u + v) / 2; if (sol(m)) v = m; else u = m; } L = v; a.touche = true; }
    const h = hyp(dx, dz), casse = []; if (h > 0.05) for (const s of I.along(x, z, dx / h, dz / h, L * h + 12)) { if (s.dead || s.gone || s.ball) continue; const ok = HO.tendre(G, s), e = entre(s, x, y, z, dx, dy, dz, ok ? 0.4 : 0); if (e < 0 || e > L) continue; if (ok) casse.push([e, s]); else { L = e; a.touche = true; } }
    b.x = x + dx * L; b.y = y + dy * L; b.z = z + dz * L; let pres = null;
    for (const [e, s] of casse) if (e <= L) { if (!pres || e < pres[0]) pres = [e, s]; HO.wound(G, s, G.sand ? 4 : 1, dx, dz, G.sand ? 5 : 2.5); }
    for (const f of G.foes) if (f.hp > 0) { const u = clamp((f.x - x) * dx + (f.y - y) * dy + (f.z - z) * dz, 0, L + f.r); if (hyp(x + dx * u - f.x, y + dy * u - f.y, z + dz * u - f.z) < f.r + 0.6) HO.hitFoe(G, f, f.kind === 'boss' && !G.sand ? 0.3 : 1, dx, dz, 7); }
    if (HO.perce) HO.perce(G, x, y, z, dx, dy, dz, L); // engins et passants
    if (G.sand && pres) HO.blast(G, x + dx * pres[0], y + dy * pres[0], z + dz * pres[0], 2, 3, { quiet: true, mine: true }); // le premier obstacle éclate plus largement
    const g = I.height(b.x, b.z); if (!a.touche || g < -100) return; if (G.sand) HO.blast(G, b.x, b.y, b.z, 2, 3, { quiet: true, mine: true, dig: b.y - g < 1.6 ? 0.45 : 0, burn: 1 }); else if (b.y - g < 0.8) HO.dig(G, b.x, b.z, 1.3, 0.16, 1);
  }

  HO.stepArmure = function (G, inp, dt) {
    const p = G.p, a = p.arm || (p.arm = HO.newArmure()), say = (t) => G.ev.push(['deny'], ['say', t]); let lutte = false; for (let i_0 = 0, l_1 = G.foes; i_0 < l_1.length; i_0++) { const f = l_1[i_0]; if (f.hp > 0 && f.aware) lutte = true; }
    const nx = G.found.has(NEXUS); if (nx && a.nexus === false) { a.e = 1; a.cd = 0; G.ev.push(['nexus'], ['say', 'Nexus : armure renforcée']); } a.nexus = nx;
    if (inp.suit) { // l'appui ne compte qu'une fois, même si l'image est découpée en plusieurs pas
      inp.suit = false; if (p.dead || G.talk) { /* sans effet */ } else if (!a.on && a.cd > 0) say(`Armure prête dans ${Math.ceil(a.cd)}\u00a0s`); else { a.on = !a.on; if (!a.on) a.tir = 0; G.ev.push(['armure', a.on], ['save']); } }
    if (p.dead && a.on) { a.on = false; a.e = Math.max(a.e, 0.6); }
    a.k = clamp(a.k + (a.on ? dt / MET : -dt / (a.brise > 0 ? 0.35 : OTE)), 0, 1); a.choc = Math.max(0, a.choc - dt * 2.4); a.brise = a.on ? 0 : Math.max(0, a.brise - dt * 0.8); a.recharge = Math.max(0, a.recharge - dt);
    if (a.k >= 1 && !a.plein) { a.plein = true; recule(G, 6, 8); G.ev.push(['verrou']); } else if (!a.on) a.plein = false;
    a.poing = p.atk > 0 ? Math.max(a.poing - dt * 2.5, 0.35 * a.k) : Math.max(0, a.poing - dt * 2.5);
    // Rupture : les nanites se refont, puis l'armure peut revenir à moitié solide. Le reste se répare hors combat
    a.calme += dt; if (a.cd > 0) { a.cd = Math.max(0, a.cd - dt * (nx ? 1.4 : 1)); a.e = 0.5 * (1 - a.cd / A.repos); if (!a.cd) G.ev.push(['prete'], ['say', 'Armure prête']); } else if (G.sand) a.e = 1; else if (a.calme > A.delai && !lutte && !a.tir) a.e = Math.min(1, a.e + dt / A.repare * (nx ? 1.8 : 1) * (a.on ? 1 : 1.5));

    if (inp.ray) {
      inp.ray = false; if (p.dead || G.talk || a.tir > 0 || p.cast || p.climb) { /* sans effet */ } else if (!a.on || a.k < 0.9) say('Mets d’abord ton armure'); else if (a.recharge > 0) G.ev.push(['deny']); else if (!G.sand && p.mana < A.mana) say('Pas assez d’énergie'); else if (p.swim) say('Pas dans l’eau'); else if (!G.sand && a.e <= A.use + 0.02) say('Armure trop abîmée pour tirer');
      else { a.tir = A.charge + A.tir + A.fin; a.tic = 0; a.touche = false; if (!G.sand) { p.mana -= A.mana; a.e -= A.use; a.calme = 0; } p.atk = p.buf = 0; if (p.roll) p.roll = null; G.ev.push(['rayonne']); }
    }
    if (a.tir > 0) { // bien campé, ou suspendu en l'air, le pilote fait face à la cible
      a.tir = Math.max(0, a.tir - dt); if (p.dead || a.k < 0.6 || p.swim) a.tir = 0; const t = A.charge + A.tir + A.fin - a.tir; if (inp.aim) { p.aim.x = inp.aim.x; p.aim.y = inp.aim.y; p.aim.z = inp.aim.z; p.aimed = true; }
      a.charge = a.tir > 0 ? clamp(t / A.charge, 0, 1) : 0; a.ray = a.tir > 0 ? clamp((t - A.charge) / 0.08, 0, 1) * clamp(a.tir / A.fin, 0, 1) : 0; inp.atk = inp.dash = inp.jump = false; inp.cast = -1;
      if (!p.ride) { if (p.aimed) { let d = Math.atan2(p.aim.x - p.x, p.aim.z - p.z) - p.face; d = Math.atan2(Math.sin(d), Math.cos(d)); p.face += d * Math.min(1, dt * 16); } inp.mx = inp.mz = 0; inp.hold = false; if (!p.ground && !p.verrou) { p.vy *= Math.exp(-6 * dt); p.vy += 21 * dt; } if (a.ray > 0) { p.vx -= Math.sin(p.face) * 5 * dt; p.vz -= Math.cos(p.face) * 5 * dt; } }
      if (a.ray > 0.5 && (a.tic -= dt) <= 0) { a.tic = 0.1; tire(G); } if (a.tir <= 0) { a.recharge = A.recharge * (G.sand ? 0.3 : 1); const b = a.but; if (!p.dead && a.touche && G.I.height(b.x, b.z) > -100) { if (G.sand) HO.blast(G, b.x, b.y, b.z, 3.6, 8, { dig: 0.9, burn: 1, k: 31, mine: true }); else G.ev.push(['boom', { x: b.x, y: b.y, z: b.z, r: 2, k: 31 }]); } }
    } else a.ray = a.charge = 0;
    a.vol = a.k > 0.3 && !p.dead && (p.fly || (a.tir > 0 && !p.ground && !p.ride && !p.swim) || !!(p.roll && p.roll.up) || (!p.ground && p.jumps === 2 && p.vy > 1));
    // Épaule en avant : l'esquive bouscule les sentinelles ; en bac à sable, elle passe à travers les murs, comme un vol rapide
    if (a.k > 0.7 && !p.dead && (p.roll || (G.sand && p.fly && p.speed > 15)) && (a.belier -= dt) <= 0) { a.belier = 0.08; recule(G, 2, 14); const v = hyp(p.vx, p.vz) || 1; if (G.sand && v > 5) { const x = p.x + p.vx / v * 1.3, z = p.z + p.vz / v * 1.3, l = G.I.touch(x, z); for (const s of l) if (!s.dead && !s.ball && !s.gone && s.y0 < p.y + 1.8 && s.y1 > p.y + 0.6 && hyp(s.x - x, s.z - z) < (s.r || Math.max(s.hx, s.hz)) + 0.8) { HO.blast(G, x, p.y + 1, z, 1.7, 5, { quiet: true, mine: true }); break; } } }
  };
})(typeof window !== 'undefined' ? (window.HO = window.HO || {}) : (globalThis.HO = globalThis.HO || {}));
