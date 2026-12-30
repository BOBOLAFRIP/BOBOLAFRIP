// La circulation de Port-Altaïr, sans affichage : voitures, tram, scooters, engins volants, robots et passants. Testé par tests/trafic.js.
(function (HO) {
  const hyp = Math.hypot, S = Math.sin, C = Math.cos, { clamp } = HO, { mix, rng } = HO.maths, V = HO.CITE, NR = V.rues.length, PAS = V.pas;

  // ---------------------------------------------------------------- Modèles
  // L, W, H : taille ; c : hauteur du capot ; t0, t1 : début et fin du toit ; v : allure ; hp : solidité ; m : masse ; n : part dans la rue
  const MODELES = [
    { id: 'citadine', L: 3.5, W: 1.72, H: 1.46, c: 0.82, t0: -1.2, t1: 0.75, v: 8.5, hp: 4, m: 1, n: 6 },
    { id: 'camionnette', L: 4.9, W: 1.96, H: 2.2, c: 1.15, t0: -2.4, t1: 1.5, v: 7.5, hp: 7, m: 1.7, n: 2.4 },
    { id: 'taxi', L: 4.4, W: 1.86, H: 1.5, c: 0.86, t0: -1.5, t1: 0.95, v: 9.5, hp: 5, m: 1.2, n: 3 },
    { id: 'tram', L: 9.4, W: 2.34, H: 2.86, c: 2.86, t0: -4.7, t1: 4.7, v: 6.5, hp: 16, m: 4, n: 1.2 },
    { id: 'scooter', L: 1.9, W: 0.74, H: 1.5, c: 0.8, t0: -0.45, t1: 0.25, v: 9.5, hp: 1.6, m: 0.4, n: 2.6 },
    { id: 'robot', L: 0.92, W: 0.62, H: 0.94, c: 0.94, t0: -0.46, t1: 0.46, v: 1.35, hp: 1, m: 0.3, n: 0 },
    { id: 'coupe', L: 4.6, W: 2.2, H: 1.25, c: 0.72, t0: -1.1, t1: 0.9, v: 15, hp: 4, m: 1, n: 0, vol: 3 },
    { id: 'aerobus', L: 7.2, W: 2.9, H: 2.2, c: 1.9, t0: -3.2, t1: 2.2, v: 11, hp: 11, m: 3, n: 0, vol: 1 },
  ], ROBOT = 5;
  // Nombre d'engins, de volants et de passants selon le niveau d'images
  const QUOTA = { low: [14, 7, 62], mid: [20, 10, 94], high: [26, 13, 130] }; // ceux qui ne marchent pas sur un trottoir sont dans js/voyageurs.js
  const TEINTES = 12, ETAGES = [13, 20.5, 28]; // couloirs aériens au-dessus de la chaussée

  // ---------------------------------------------------------------- Réseau : chaque rue porte deux files, on roule à droite
  const DX = [1, 0, -1, 0], DZ = [0, 1, 0, -1], R0 = 7, VOIE = 1.8, ax = (i) => V.x + V.rues[i], az = (j) => V.z + V.rues[j], RUES = [], CARR = [];
  const voisin = (n, d) => { const i = n % NR + DX[d], j = Math.floor(n / NR) + DZ[d]; return i < 0 || j < 0 || i >= NR || j >= NR ? -1 : j * NR + i; };
  for (let n = 0; n < NR * NR; n++) for (let d = 0; d < 4; d++) { const b = voisin(n, d), x = ax(n % NR), z = az(Math.floor(n / NR)); RUES.push(b < 0 ? null : { rue: true, a: n, b, d, dx: DX[d], dz: DZ[d], x: x + DX[d] * R0 - DZ[d] * VOIE, z: z + DZ[d] * R0 + DX[d] * VOIE, L: PAS - 2 * R0, vol: [] }); }
  // Traversée d'un carrefour : tout droit, ou quart de cercle à droite (rayon court) et à gauche (rayon long)
  for (let n = 0; n < NR * NR; n++) for (let d = 0; d < 4; d++) for (let e = 0; e < 4; e++) { const q = (e - d + 4) % 4, x = ax(n % NR), z = az(Math.floor(n / NR)); if (q === 2 || !RUES[n * 4 + e] || voisin(n, (d + 2) % 4) < 0) { CARR.push(null); continue; } const s = q === 1 ? 1 : -1, r = R0 - VOIE * s, rx = -DZ[d], rz = DX[d]; CARR.push({ n, d, e, q, dx: DX[d], dz: DZ[d], x: x - DX[d] * R0 + rx * VOIE, z: z - DZ[d] * R0 + rz * VOIE, L: q ? r * Math.PI / 2 : 2 * R0, r, s, cx: x - DX[d] * R0 + rx * R0 * s, cz: z - DZ[d] * R0 + rz * R0 * s, out: RUES[n * 4 + e] }); }
  const O = { x: 0, z: 0 };
  function sur(g, s) { // point d'un tronçon, écrit dans O
    if (g.rue || !g.q) { O.x = g.x + g.dx * s; O.z = g.z + g.dz * s; return; } const a = s / g.r, k = g.r * g.s, rx = -g.dz, rz = g.dx; O.x = g.cx - rx * k * C(a) + g.dx * g.r * S(a); O.z = g.cz - rz * k * C(a) + g.dz * g.r * S(a);
  }
  const long = (c, s) => { if (s < 0) { if (c.prev) sur(c.prev, c.prev.L + s); else sur(c.seg, s); } else if (s > c.seg.L && c.next) sur(c.next, s - c.seg.L); else sur(c.seg, s); };
  // Feux : vert huit secondes pour un axe, deux secondes de rouge partout, puis l'autre axe
  const CYCLE = 20, VERT = 8; const vert = (t, n, d) => { const u = (t + (n % 3) * 3.3 + (d % 2 ? CYCLE / 2 : 0)) % CYCLE; return u < VERT ? VERT - u : 0; };

  // ---------------------------------------------------------------- État
  const neuf = () => ({ autos: [], pas: [], t: 0, on: false, r: rng(4711), tick: 0, sur: null, tenu: null, quota: HO.TRAFIC.quota, trace: {}, casse: -1, px: 0, pz: 0, cor: 0, id: 0, deuil: 0, booms: [], surRue: [] });
  const pick = (T, f) => { let s = 0; for (const m of MODELES) s += f(m); let k = T.r() * s; for (let i = 0; i < MODELES.length; i++) { k -= f(MODELES[i]); if (k <= 0) return i; } return 0; };
  // Chaussée praticable ? ni trou, ni bosse, ni gravats, ni meuble au milieu
  function libre(G, x, z, y, w) {
    const I = G.I, h = I.height(x, z); if (Math.abs(h - y) > 0.55) return false;
    for (const s of I.touch(x, z)) { if (s.dead || s.gone || s.t === 'sph' || s.kind === 'floor' || s.y0 > y + 2.4 || s.y1 < y + 0.3) continue; const dx = x - s.x, dz = z - s.z; if (s.t === 'cyl') { if (hyp(dx, dz) < s.r + w) return false; } else { const c = C(s.yaw), q = S(s.yaw); if (Math.abs(dx * c - dz * q) < s.hx + w && Math.abs(dx * q + dz * c) < s.hz + w) return false; } } return true;
  }
  function rueLibre(G, g) { const T = G.trafic; if (g.vu !== T.cor || g.qui !== G) { g.vu = T.cor; g.qui = G; g.ok = true; for (let s = 0; s <= g.L && g.ok; s += 3.25) { sur(g, s); g.ok = libre(G, O.x, O.z, V.y, 0.7); } g.vol.length = 0; } return g.ok; }
  // Couloir aérien dégagé ? une passerelle entre deux tours peut le couper
  function cielLibre(G, g, e, y) { const T = G.trafic; rueLibre(G, g); if (g.vol[e] === undefined) { let ok = true; for (let s = -4; s <= g.L + 4 && ok; s += 3) { sur(g, s); for (const o of G.I.touch(O.x, O.z)) { if (o.dead || o.gone || o.y0 > y + 2.6 || o.y1 < y - 1.4) continue; const dx = O.x - o.x, dz = O.z - o.z, r = o.r || 0; if (o.r ? hyp(dx, dz) < r + 1.7 : Math.abs(dx * C(o.yaw) - dz * S(o.yaw)) < o.hx + 1.7 && Math.abs(dx * S(o.yaw) + dz * C(o.yaw)) < o.hz + 1.7) { ok = false; break; } } } g.vol[e] = ok; } return g.vol[e]; }
  const cote = (e, d) => V.y + ETAGES[e] + (d % 2 ? 3.4 : 0); // les deux axes ne volent pas à la même hauteur : ils se croisent sans feu
  function suite(G, c) { // tronçon suivant
    const g = c.seg, T = G.trafic; if (!g.rue) return g.out; let s = 0, best = null; for (let q = 0; q < 4; q++) { if (q === 2) continue; const e = (g.d + q) % 4, b = CARR[g.b * 16 + g.d * 4 + e]; if (!b) continue; if (c.m.vol ? !cielLibre(G, b.out, c.et, cote(c.et, e)) : !rueLibre(G, b.out)) continue; const w = q === 0 ? (c.m.L > 6 ? 5 : 2.2) : q === 1 ? 1.2 : 1; s += w; if (T.r() * s < w) best = b; } return best;
  }
  function creer(G, vol, first) { // fait naître un engin hors de la vue proche
    const T = G.trafic, p = G.p, k = pick(T, (m) => (vol ? m.vol || 0 : m.n)), m = MODELES[k], lo = first ? 13 : vol ? 85 : 58, hi = vol ? 190 : 112; if (k === 3 && T.autos.some((o) => o.k === 3 && o.st === 'route')) return null;
    for (let n = 0; n < 14; n++) { const g = RUES[Math.floor(T.r() * RUES.length)]; if (!g) continue; const s = m.L / 2 + T.r() * Math.max(0, g.L - m.L - (vol ? 0 : 2)), e = Math.floor(T.r() * ETAGES.length); sur(g, s); const d = hyp(O.x - p.x, O.z - p.z); if (d < lo || d > hi) continue; if (vol ? !cielLibre(G, g, e, cote(e, g.d)) : !rueLibre(G, g)) continue; sur(g, s); if (T.autos.some((o) => (o.m.vol ? 1 : 0) === (vol ? 1 : 0) && hyp(o.x - O.x, o.z - O.z) < (o.m.L + m.L) / 2 + 3)) continue; const vx = O.x, vz = O.z;
      const c = { id: ++T.id, k, m, seg: g, prev: null, next: null, s, v: m.v * 0.6, st: 'route', et: e, x: vx, z: vz, y: vol ? cote(e, g.d) : V.y, y0: V.y, face: Math.atan2(g.dx, g.dz), pitch: 0, roll: 0, hp: m.hp, t: 0, k1: first ? 1 : 0, col: Math.floor(T.r() * 997), rnd: T.r(), al: 0.86 + T.r() * 0.28, pass: -1, stop: 1e9, vu: T.r() * 0.3, wheel: 0, steer: 0, brake: 0, att: 0, choc: 0, alarme: 0, feu: 0, dis: 0, wy: 0, wp: 0, wr: 0, vx: 0, vy: 0, vz: 0, d2: d, kl: 3 + T.r() * 5 };
      c.next = suite(G, c); if (!c.next) continue; T.autos.push(c); return c; } return null;
  }

  // ---------------------------------------------------------------- Conduite
  const FREIN = 4.5;
  // Ce qui se trouve dans le couloir de l'engin, le long de sa trajectoire : distance libre devant le pare-chocs
  function devant(G, c, x, z, r, L) { const w = c.m.W / 2 + r, dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz > (L + c.m.L) * (L + c.m.L)) return 1e9; const f = c.m.L / 2; if (dx * S(c.face) + dz * C(c.face) < -0.2) return 1e9; for (let t = 0.4; t <= f + L; t += 0.9) { long(c, c.s + t); if (hyp(O.x - x, O.z - z) < w) return Math.max(0, t - f - r - 0.5); } return 1e9; }
  function passage(T, c) { // peut-on s'engager dans le carrefour ? feu vert, croisement vide, et de la place de l'autre côté
    const b = c.next; if (!b || b.rue) return true; if (vert(T.t, b.n, b.d) < 1.2) return false;
    for (const o of T.autos) { if (o === c || o.m.vol || o.st !== 'route') continue; if (o.seg === b.out && o.s - o.m.L / 2 < c.m.L + 2.5) return false; if (o.pass !== b.n) continue; const w = o.seg.rue ? o.next : o.seg; if (w.rue || w.n !== b.n) { if (o.seg !== b.out) continue; return false; } if (w.d === b.d) { if (w !== b && (o.seg.rue || o.s < o.m.L / 2 + 4.5)) return false; continue; } if ((w.d + 2) % 4 === b.d && w.q !== 3 && b.q !== 3) continue; return false; } return true;
  }
  function rouler(G, c, dt) {
    const T = G.trafic, m = c.m, p = G.p, vol = !!m.vol; let g = c.seg, gap = 1e9, but = m.v * c.al; const look = c.v * c.v / 9 + 4.5; c.att = 0;
    // Allure dans les virages, freinée à temps
    if (!g.rue && g.q) but = Math.min(but, vol ? 8.5 : g.q === 1 ? 3.9 : 5.2); else if (g.rue && c.next && c.next.q) { const vt = vol ? 8.5 : c.next.q === 1 ? 3.9 : 5.2; but = Math.min(but, Math.sqrt(vt * vt + 2 * 3 * Math.max(0, g.L - c.s - m.L / 2 + 1))); }
    for (const o of T.autos) { if (o === c || (o.m.vol ? 1 : 0) !== (vol ? 1 : 0) || o.st === 'tenue' || o.st === 'envol') continue; if (o.st !== 'route') { if (!vol && Math.abs(o.y - c.y) < 2) { const q = devant(G, c, o.x, o.z, 1, look); if (q < gap) { gap = q; c.att = 2; } } continue; } if (vol && Math.abs(o.y - c.y) > 2.4) continue; let q = 1e9; const e = (o.m.L + m.L) / 2 + (vol ? 5 : 1.5); if (o.seg === g) { if (o.s > c.s) q = o.s - c.s - e; } else if (o.seg === c.next) q = g.L - c.s + o.s - e; else if (g.rue && c.next && o.seg === c.next.out) q = g.L - c.s + c.next.L + o.s - e; if (q < gap) { gap = q; c.att = 0; } }
    if (!vol) {
      if (g.rue) { if (c.pass !== g.b) { const q = g.L - c.s - m.L / 2 - 1.9; // arrêt à la ligne, avant le passage piéton
        if (q < c.v * c.v / (2 * FREIN) + 2.5) { if (c.next && passage(T, c)) c.pass = g.b; else if (q < gap) { gap = q; c.att = 1; } } } }
      if (c.stop < 1e8) { const q = Math.max(0, c.stop - (c.s - c.stopS)); if (q < gap) { gap = q; c.att = 2; } }
      if ((c.vu -= dt) < 0) { c.vu = 0.3; c.stop = 1e9; for (let t = m.L / 2 + 0.6; t < m.L / 2 + look + 3; t += 1.3) { long(c, c.s + t); if (!libre(G, O.x, O.z, c.y0, 0.55)) { c.stop = t - m.L / 2 - 1.6; c.stopS = c.s; break; } } }
      // Piétons : on ralentit pour quiconque est sur la chaussée devant soi
      if (c.d2 < 90) { const F = G.folk; if (F) for (const v of F.active) { if (Math.abs(v.x - c.x) > 16 || Math.abs(v.z - c.z) > 16) continue; const q = devant(G, c, v.x, v.z, 0.55, look); if (q < gap) { gap = q; c.att = 3; } } const B = G.fauna; if (B) for (const a of B.list) { if (a.fly || Math.abs(a.x - c.x) > 14 || Math.abs(a.z - c.z) > 14) continue; const q = devant(G, c, a.x, a.z, 0.4, look); if (q < gap) gap = q; } for (const v of T.surRue) { if (Math.abs(v.x - c.x) > 16 || Math.abs(v.z - c.z) > 16) continue; const q = devant(G, c, v.x, v.z, 0.5, look); if (q < gap) { gap = q; c.att = 3; } } }
    }
    if (!p.dead && T.sur !== c && p.y < c.y + m.H - 0.25 && p.y + 1.7 > c.y - (vol ? 1 : 0.4)) { const q = devant(G, c, p.x + p.vx * 0.25, p.z + p.vz * 0.25, 0.8, look); if (q < gap) { gap = q; c.att = 4; } }
    if (c.alarme > 0) { c.alarme -= dt; but = 0; } if (gap < 1e8) but = Math.min(but, gap < 0.15 ? 0 : Math.sqrt(2 * FREIN * Math.max(0, gap - 0.1)) * 0.92);
    const was = c.v; if (but < c.v) c.v = Math.max(but, c.v - (gap < 2.5 ? 16 : 7) * dt); else c.v = Math.min(but, c.v + (vol ? 5 : m.m > 2 ? 1.9 : 3.1) * dt); if (c.v < 0.02) c.v = 0; const acc = (c.v - was) / dt; c.brake += ((acc < -0.6 || (c.v < 0.3 && gap < 1e8) ? 1 : 0) - c.brake) * Math.min(1, dt * 12);
    if (c.v < 0.2 && (c.att > 1)) c.wait = (c.wait || 0) + dt; else c.wait = Math.max(0, (c.wait || 0) - dt * 2);
    if (c.att === 4 && c.wait > c.kl) { c.wait = 0; c.kl = 4 + T.r() * 6; if (!vol) bruit(G, 'klaxon', c); } if (c.att === 2 && c.wait > 2.6) { envol(c); return; }
    const ds = c.v * dt; c.s += ds; c.wheel += ds; if (c.s > g.L) { c.s -= g.L; c.prev = g; c.seg = g = c.next; c.next = suite(G, c); if (!c.next) { if (vol && c.et < ETAGES.length - 1) { c.et++; c.next = suite(G, c); } if (!c.next) { envol(c); return; } } } if (g.rue && c.pass >= 0 && c.pass === g.a && c.s > m.L / 2 + 0.4) c.pass = -1;
    // Pose : la caisse suit ses deux essieux, elle coupe donc un peu les virages comme un vrai véhicule long
    const e = m.L * 0.32; long(c, c.s + e); const fx = O.x, fz = O.z; long(c, c.s - e); const rx = O.x, rz = O.z, f0 = c.face; c.x = (fx + rx) / 2; c.z = (fz + rz) / 2; c.face = Math.atan2(fx - rx, fz - rz); let df = c.face - f0; if (df > 3.2) df -= 6.2832; else if (df < -3.2) df += 6.2832; const turn = dt > 0 ? df / dt : 0;
    if (vol) { const y = cote(c.et, g.rue ? g.d : c.s > g.L * 0.4 ? g.e : g.d) + 0.18 * S(T.t * 1.3 + c.rnd * 9) + (T.sur === c ? -0.25 : 0); const dy = (y - c.y) * Math.min(1, dt * 1.6); c.y += dy; c.roll += (clamp(-turn * 0.62, -0.5, 0.5) - c.roll) * Math.min(1, dt * 4); c.pitch += (clamp(-acc * 0.02 - dy / Math.max(dt, 1e-3) * 0.05, -0.2, 0.2) - c.pitch) * Math.min(1, dt * 4); }
    else { if ((c.ty = (c.ty || 0) - dt) < 0) { c.ty = c.d2 < 45 ? 0.1 : 0.5; const I = G.I, a = I.height(fx, fz), b = I.height(rx, rz), y = Math.max((a + b) / 2, I.height(c.x, c.z) - 0.4); if (y < c.y0 - 1.1) return epave(G, c, 0, 0, 0.6); c.y0 = y; c.tp = clamp(Math.atan2(b - a, 2 * e), -0.3, 0.3); } if (G.lifts.length) c.y0 = Math.max(c.y0, G.I.height(c.x, c.z)); /* le sol se soulève sous lui */ c.y += (c.y0 - c.y) * Math.min(1, dt * 14); c.pitch += (c.tp - acc * 0.0075 - c.pitch) * Math.min(1, dt * 9); c.roll += (clamp(turn * c.v * (m.id === 'scooter' ? -0.075 : 0.011), -0.5, 0.5) - c.roll) * Math.min(1, dt * 7); if (c.choc > 0) { c.choc = Math.max(0, c.choc - dt * 1.6); c.roll += S(c.choc * 40) * c.choc * 0.03; } }
    c.steer += (clamp(c.v > 0.3 ? turn * m.L * 0.62 / c.v : 0, -0.6, 0.6) - c.steer) * Math.min(1, dt * 8);
  }
  // Voie coupée : l'engin rentre ses roues et s'en va par les airs
  function envol(c) { c.st = 'envol'; c.t = 0; c.pass = -1; c.vy = 0; }
  function monter(G, c, dt) { c.t += dt; c.vy = Math.min(9, c.vy + 5 * dt); c.y += c.vy * dt; const f = clamp((c.t - 1.4) / 2, 0, 1); c.v += (15 * f - c.v) * Math.min(1, dt * 1.5); c.x += S(c.face) * c.v * dt; c.z += C(c.face) * c.v * dt; c.pitch += (-0.16 * f - c.pitch) * Math.min(1, dt * 2); c.roll *= Math.exp(-3 * dt); c.wheel += c.v * dt; if (c.t > 7) c.dis = Math.min(1, c.dis + dt); if (c.dis >= 1) c.gone = true; }

  // ---------------------------------------------------------------- Coups, tonneaux, incendie
  const bruit = (G, n, c) => { const p = G.p, d = hyp(p.x - c.x, p.y - c.y, p.z - c.z); if (d < 70) G.ev.push([n, clamp(1 - d / 70, 0.05, 1), c]); };
  function epave(G, c, dx, dz, f) { // l'engin n'obéit plus : il part en tonneau
    const T = G.trafic, k = Math.min(11, f) / Math.sqrt(c.m.m), l = hyp(dx, dz) || 1; if (c.st === 'epave') { c.vx += dx / l * k * 0.7; c.vz += dz / l * k * 0.7; c.vy += k * 0.4; return; }
    c.st = 'epave'; c.t = 0; c.pass = -1; c.y = Math.max(c.y, c.y0 - 0.5); c.vx = S(c.face) * c.v * 0.7 + dx / l * k * 1.05; c.vz = C(c.face) * c.v * 0.7 + dz / l * k * 1.05; c.vy = c.m.vol ? 0.5 : 2.2 + k * 0.5; const a = Math.atan2(dx, dz) - c.face; c.wr = -S(a) * k * 0.62 + (T.r() - 0.5) * 2; c.wp = C(a) * k * 0.28 + (T.r() - 0.5); c.wy = (T.r() - 0.5) * k * 0.5; c.feu = c.feu || 1.1 + T.r() * 2.2; c.sol = 0; G.broken = (G.broken || 0) + 1; if (T.sur === c) T.sur = null; bruit(G, 'tole', c);
  }
  function frappe(G, c, n, dx, dz, f) { if (c.st === 'tenue' || c.gone) return; if (c.st === 'epave') { epave(G, c, dx, dz, f); return; } c.hp -= n; c.choc = 1; c.alarme = Math.max(c.alarme, 1.6 + c.rnd); if (c.hp <= 0) epave(G, c, dx, dz, f); else { c.v *= 0.3; bruit(G, 'tole', c); } }
  function rouleBoule(G, c, dt) {
    const I = G.I, s = c.to; c.t += dt; if (s && !s.gone) { // happé par un trou noir ou une tornade
      const dx = s.x - c.x, dy = s.y + (s.k === 7 ? 3 + c.t * 2 : 0) - c.y, dz = s.z - c.z, d = hyp(dx, dy, dz) || 1, a = 30 + 50 / d; c.vx += (dx / d * a - dz / d * 17) * dt; c.vy += dy / d * a * dt; c.vz += (dz / d * a + dx / d * 17) * dt; const e = Math.exp(-1.2 * dt); c.vx *= e; c.vy *= e; c.vz *= e; c.wr += dt * 3; if (s.k !== 7 && d < 2.2) { c.dis = Math.min(1, c.dis + dt * 5); if (c.dis >= 1) c.gone = true; } if (s.k === 7 && c.t > 2.4 + c.rnd) c.to = null;
    } else c.vy -= 19 * dt;
    c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.face += c.wy * dt; c.roll += c.wr * dt; c.pitch += c.wp * dt; if (c.y < -90) { c.gone = true; return; }
    for (const o of I.touch(c.x, c.z)) { if (o.dead || o.gone || o.t === 'sph' || o.kind === 'floor' || c.y + 1 < o.y0 || c.y + 0.4 > o.y1) continue; const dx = c.x - o.x, dz = c.z - o.z, r = 0.9; if (o.t === 'cyl') { const d = hyp(dx, dz) || 1, q = o.r + r - d; if (q > 0) { c.x += dx / d * q; c.z += dz / d * q; mur(G, c, dx / d, dz / d); } continue; } const cc = C(o.yaw), sc = S(o.yaw), a = dx * cc - dz * sc, b = dx * sc + dz * cc, ox = o.hx + r - Math.abs(a), oz = o.hz + r - Math.abs(b); if (ox <= 0 || oz <= 0) continue; if (ox < oz) { const g = Math.sign(a || 1); c.x += g * ox * cc; c.z -= g * ox * sc; mur(G, c, g * cc, -g * sc); } else { const g = Math.sign(b || 1); c.x += g * oz * sc; c.z += g * oz * cc; mur(G, c, g * sc, g * cc); } }
    const g = HO.floorAt(G, c.x, c.z, c.y + 0.6)[0]; if (c.y <= g && !(s && !s.gone)) { c.y = g; if (c.bombe) { c.bombe = false; c.feu = 0.01; } if (c.vy < -3) { bruit(G, 'tole', c); c.eclat = 1; c.vy *= -0.32; c.wr *= 0.6; c.wp *= 0.4; c.vx *= 0.7; c.vz *= 0.7; } else { c.vy = 0; c.sol = 1; const e = Math.exp(-3.4 * dt); c.vx *= e; c.vz *= e; c.wy *= e; const R = Math.round(c.roll / Math.PI) * Math.PI, k = Math.min(1, dt * 7); c.roll += (R - c.roll) * k; c.wr *= 1 - k; c.pitch += (0 - c.pitch) * k; c.wp *= 1 - k; } }
    // Le feu couve, puis la batterie saute
    if (c.feu > 0 && (c.feu -= dt) <= 0 && !c.saute) { c.saute = true; G.trafic.booms.push(c); c.vy = Math.max(c.vy, 4.5); c.wr += (G.trafic.r() - 0.5) * 5; c.sol = 0; } if (c.saute && c.t > 7.5 + c.rnd * 3) { c.dis = Math.min(1, c.dis + dt * 0.9); if (c.dis >= 1) c.gone = true; }
  }
  function mur(G, c, nx, nz) { const v = c.vx * nx + c.vz * nz; if (v >= 0) return; if (v < -5) { bruit(G, 'tole', c); c.eclat = 1; if (c.bombe) { c.bombe = false; c.feu = 0.01; } } c.vx -= 1.4 * v * nx; c.vz -= 1.4 * v * nz; c.wy += v * 0.2; }

  // ---------------------------------------------------------------- Le joueur contre les engins : on peut monter dessus, jamais passer au travers
  const toit = (m, a) => (a > m.t0 - 0.15 && a < m.t1 + 0.15 ? m.H : m.c);
  function contact(G, dt) {
    const T = G.trafic, p = G.p, was = T.sur; T.sur = null; if (p.dead || p.climb) return;
    for (const c of T.autos) {
      if (c.d2 > 9 || c.st === 'tenue' || c.st === 'epave') continue; const m = c.m, s = S(c.face), q = C(c.face), dx = p.x - c.x, dz = p.z - c.z, a = dx * s + dz * q, b = dx * q - dz * s, A = m.L / 2, B = m.W / 2, r = 0.34; if (Math.abs(a) > A + r || Math.abs(b) > B + r || p.y > c.y + m.H + 0.7 || p.y + 1.7 < c.y) continue;
      const top = c.y + toit(m, a), on = Math.abs(a) < A + 0.1 && Math.abs(b) < B + 0.12; if (p.ride) { if (on && p.y > top - 0.9 && p.y < top + 0.5) { p.y = top + 0.5; p.vy = Math.max(p.vy, 0); continue; } } else if (on && p.vy <= 0.5 && p.y > top - 0.42 && p.y < top + (was === c ? 0.5 : Math.max(0.08, -p.vy * dt * 1.5))) { if (p.vy < -7) G.ev.push(['land', -p.vy]); p.y = top; p.vy = 0; p.ground = true; p.on = c; p.coyote = 0.12; T.sur = c; c.la = a; c.lb = b; continue; }
      if (p.y > top - 0.3) continue; const oa = A + r - Math.abs(a), ob = B + r - Math.abs(b); let na = a, nb = b; if (p.y > c.y + m.c - 0.3) { const mid = (m.t0 + m.t1) / 2, h = (m.t1 - m.t0) / 2 + r, u = h - Math.abs(a - mid); if (u <= 0) continue; if (u < ob) na = mid + Math.sign(a - mid || 1) * h; else nb = Math.sign(b || 1) * (B + r); } else if (oa < ob) na = Math.sign(a || 1) * (A + r); else nb = Math.sign(b || 1) * (B + r);
      if (na > a && c.v > 0.5) c.v = Math.min(c.v, 0.6); p.x = c.x + na * s + nb * q; p.z = c.z + na * q - nb * s; const nx = (na - a) * s + (nb - b) * q, nz = (na - a) * q - (nb - b) * s, l = hyp(nx, nz) || 1, vn = (p.vx * nx + p.vz * nz) / l; if (vn < 0) { if (vn < -9 && c.choc <= 0) { frappe(G, c, p.ride ? 1.2 : 0.4, -nx, -nz, 2); } p.vx -= nx / l * vn; p.vz -= nz / l * vn; }
    }
  }
  // Emporté par le véhicule : la place sur le toit est gardée dans son repère
  function emporte(G, c, x, z, f) { const p = G.p, s = S(f), q = C(f), a = (p.x - x) * s + (p.z - z) * q, b = (p.x - x) * q - (p.z - z) * s, S1 = S(c.face), C1 = C(c.face); p.x = c.x + a * S1 + b * C1; p.z = c.z + a * C1 - b * S1; p.face += Math.atan2(S(c.face - f), C(c.face - f)); }

  // ---------------------------------------------------------------- Pouvoirs du joueur
  function pouvoirs(G, dt) {
    const T = G.trafic, p = G.p; for (const s of G.spells) { if (s.k !== 1 && s.k !== 23 && s.k !== 7 && s.k !== 9 && s.k !== 3) continue; const R = s.k === 1 ? 12 * Math.min(1, s.t) : s.k === 23 ? 24 * Math.min(1, s.t) : s.k === 7 ? 7 : 0; for (const c of T.autos) { if (c.gone || c.mq === s || c.st === 'tenue') continue; const dx = c.x - s.x, dz = c.z - s.z, d = hyp(dx, dz); if (R) { if (d > R || Math.abs(c.y - s.y) > 16) continue; c.mq = s; if (c.st !== 'epave') epave(G, c, -dx, -dz, 3); c.to = s; c.t = 0; } else if (s.k === 9) { const u = dx * s.dx + dz * s.dz, v = -dx * s.dz + dz * s.dx; if (Math.abs(v) < 13 && Math.abs(u - s.r) < 3 && c.y < s.y + 7) { c.mq = s; frappe(G, c, 9, s.dx, s.dz, 15); } } else if (d < s.r && Math.abs(c.y - s.y) < 2) { c.mq = s; frappe(G, c, 4 * (1 - s.r / 42), dx, dz, 5); } } }
    if (G.dome > 0) for (const c of T.autos) { const dx = c.x - p.x, dz = c.z - p.z; if (hyp(dx, dz) < 4.4 + c.m.L * 0.25 && Math.abs(c.y - p.y) < 4 && !(c.dm > T.t) && c.st !== 'tenue') { c.dm = T.t + 0.5; frappe(G, c, 2, dx, dz, 9); } }
    // Lévitation : un véhicule porté au bout du bras, puis lancé
    const o = p.held; if (o && o.auto) { const c = o.auto; o.t += dt; const x = p.x + S(p.face) * (2.4 + c.m.L * 0.4), z = p.z + C(p.face) * (2.4 + c.m.L * 0.4), k = Math.min(1, dt * 5); o.x += (x - o.x) * k; o.y += (p.y + 2.3 + S(o.t * 2) * 0.15 - o.y) * k; o.z += (z - o.z) * k; c.x = o.x; c.y = o.y; c.z = o.z; c.face += dt * 0.5; c.roll = 0.22 * S(o.t * 1.3); c.pitch = 0.16 * S(o.t * 0.9 + 1); T.tenu = o; }
    if (T.tenu && p.held !== T.tenu) { const q = T.tenu, c = q.auto; T.tenu = null; c.st = 'route'; c.v = 0; epave(G, c, q.vx, q.vz, 1); c.vx = q.vx * 0.8; c.vy = q.vy * 0.8; c.vz = q.vz * 0.8; c.wr = 3; c.wp = 2.4; c.feu = 6; c.bombe = q.st === 'thrown'; }
  }
  // Avant le pas de jeu : si la lévitation vise un véhicule, c'est lui qu'elle prend, pas une motte de terre
  function saisir(G, dt) { const p = G.p, c = p.cast, T = G.trafic; if (!c || c.k !== 4 || c.done || c.toss || p.held || !HO.POWERS || c.t + dt < HO.POWERS[4].at) return; let b = 2.4, r = null; for (const q of T.autos) { if (q.gone || q.saute || q.m.m > (HO.force(G) > 0.5 ? 9 : 3.5)) continue; /* le tram : en armure seulement */ const d = hyp(q.x - p.aim.x, q.z - p.aim.z) - q.m.L * 0.42 + Math.max(0, Math.abs(p.aim.y - q.y - 0.7) - 1); if (d < b) { b = d; r = q; } } if (!r) return; c.done = true; r.st = 'tenue'; r.pass = -1; p.held = { s: null, auto: r, x: r.x, y: r.y, z: r.z, vx: 0, vy: 0, vz: 0, ax: 1, az: 0, w: 0, ang: 0, size: 1.8, st: 'held', t: 0 }; if (T.sur === r) T.sur = null; bruit(G, 'souleve', r); }

  // ---------------------------------------------------------------- Passants et robots livreurs : ils font le tour des pâtés de maisons et traversent aux feux
  const PN = 33, BORD = 15.4, bx = (i) => V.x + V.rues[i] + PAS / 2, SENS = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // côté d : on marche vers SENS[d], le trottoir est à gauche du centre
  // Ligne à suivre sur un trottoir, contournant lampadaires et bancs : écart au centre du pâté, et hauteur du sol
  function trace(G, b, d, w) {
    const T = G.trafic, k = b * 8 + d * 2 + w; let q = T.trace[k]; if (q && (q.cor === T.cor || T.bud < 1)) return q; /* après une destruction, les trottoirs se refont peu à peu : pas d'à-coup */ T.bud = Math.max(0, T.bud - 1); q = q || { o: new Float32Array(PN), y: new Float32Array(PN), ok: new Uint8Array(PN) }; q.cor = T.cor; T.trace[k] = q; const i = b % 5, j = Math.floor(b / 5), X = bx(i), Z = bx(j) - V.x + V.z, [ux, uz] = SENS[d], ox = uz, oz = -ux, pref = w ? 15.85 : 15.02; let was = pref;
    for (let n = 0; n < PN; n++) { const u = -BORD + n * (2 * BORD / (PN - 1)); let best = 1e9, bo = was, by = V.y; for (let m = 0; m < 6; m++) { const o = 14.8 + (w ? 5 - m : m) * 0.26, e = Math.abs(o - was) * 1.2 + Math.abs(o - pref) * 0.7; if (e >= best) continue; const x = X + ux * u + ox * o, z = Z + uz * u + oz * o, f = HO.floorAt(G, x, z, V.y + 0.5)[0]; if (Math.abs(f - V.y) > 0.5 || !vide(G, x, z, f, 0.36)) continue; best = e; bo = o; by = f; } q.ok[n] = best < 1e8 ? 1 : 0; q.o[n] = was = bo; q.y[n] = by; }
    for (let r = 0; r < 2; r++) for (let n = 1; n < PN - 1; n++) q.o[n] = (q.o[n - 1] + 2 * q.o[n] + q.o[n + 1]) / 4; return q;
  }
  function vide(G, x, z, y, r) { for (const s of G.I.touch(x, z)) { if (s.dead || s.gone || s.t === 'sph' || s.kind === 'floor' || s.y0 > y + 1.8 || s.y1 < y + 0.25) continue; const dx = x - s.x, dz = z - s.z; if (s.t === 'cyl') { if (hyp(dx, dz) < s.r + r) return false; } else { const c = C(s.yaw), q = S(s.yaw); if (Math.abs(dx * c - dz * q) < s.hx + r && Math.abs(dx * q + dz * c) < s.hz + r) return false; } } return true; }
  // Affluence d'un pâté : la grand-place et ses voisins attirent, les bords de la ville sont calmes
  const POIDS = Array.from({ length: 25 }, (_, b) => { const d = Math.max(Math.abs(b % 5 - 2), Math.abs(Math.floor(b / 5) - 2)); return b === 24 ? 0.9 : [1, 0.8, 0.38][d]; });
  // Qui marche là : genre, allure, et ce qu'il porte
  function quidam(v, r) { const q = r(); v.genre = q < 0.76 ? 'ville' : q < 0.85 ? 'vieux' : q < 0.93 ? 'ouvrier' : 'enfant'; const u = r(); v.al = v.genre === 'vieux' ? 0.72 + 0.2 * u : v.genre === 'enfant' ? 1.3 + 0.5 * u : u < 0.07 ? 2.7 + r() * 0.5 : 1.02 + 0.62 * r(); if (v.genre === 'ouvrier' && r() < 0.45) { v.tient = 'caisse'; v.al = 1.05; } }
  function passant(G, first) {
    const T = G.trafic, p = G.p, vu = !first && HO.FOULE && HO.FOULE.cache; let nr = 0; for (const o of T.pas) if (o.robot) nr++; const robot = nr < Math.min(5, 2 + Math.floor(T.quota[2] / 30));
    for (let n = 0; n < 12; n++) { const b = Math.floor(T.r() * 25), d = Math.floor(T.r() * 4), sens = T.r() < 0.5 ? 1 : -1, w = T.r() < 0.8 ? (sens > 0 ? 1 : 0) : (sens > 0 ? 0 : 1), u = T.r() * PN | 0, i = b % 5, j = Math.floor(b / 5), X = bx(i) + SENS[d][0] * (u - 16) * 0.96 + SENS[d][1] * BORD, Z = V.z - V.x + bx(j) + SENS[d][1] * (u - 16) * 0.96 - SENS[d][0] * BORD, e = hyp(X - p.x, Z - p.z); if (e < (first ? 5 : vu ? 20 : 48) || e > 92 || T.r() > POIDS[b] * (e < 42 ? 1 : e < 66 ? 0.6 : 0.3)) continue; const q = trace(G, b, d, w); if (!q.ok[u]) continue; if (vu ? !vu(G, X, V.y, Z) : false) continue;
      const v = { id: ++T.id, b, d, w, s: u * 2 * BORD / (PN - 1), sens: robot ? 1 : sens, robot, x: X, y: V.y, z: Z, face: 0, v: 0, al: 1.35, corps: Math.floor(T.r() * 997), rnd: T.r(), ph: T.r() * 6, act: 'marche', wait: 0, peur: 0, t: 0, route: false, k1: first || vu ? 1 : 0, d2: e, vx: 0, vz: 0, vy: 0, lat: 0, dis: 0, wheel: 0, lag: 0 }; v.face = Math.atan2(SENS[d][0] * v.sens, SENS[d][1] * v.sens); if (!robot) quidam(v, T.r); T.pas.push(v);
      if (!robot && v.genre !== 'ouvrier' && v.al < 2 && T.r() < 0.42) { const c = Object.assign({}, v, { id: ++T.id, corps: Math.floor(T.r() * 997), rnd: T.r(), ph: T.r() * 6, chef: v, w: 1 - w, vs: undefined, lot: null }); quidam(c, T.r); if (c.genre === 'ouvrier') c.genre = 'ville'; c.tient = undefined; v.al = Math.min(v.al, c.al, c.genre === 'enfant' ? 1.15 : 1.35); T.pas.push(c); } // on se promène souvent à deux
      return v; } return null;
  }
  // Le second d'une paire marche à hauteur du premier, sur l'autre moitié du trottoir
  function suivre(G, v) { const c = v.chef; if (c.gone || c.act === 'tombe' || c.act === 'terre' || c.chef || c.poste) { v.chef = null; v.choix = undefined; return; } v.b = c.b; v.d = c.d; v.sens = c.sens; v.w = 1 - c.w; v.vers = c.vers; if (c.route) v.off = c.off + (c.w ? -0.8 : 0.8); v.route = c.route; v.s = c.s; v.choix = undefined; v.hors = Math.max(v.hors || 0, c.hors || 0); if (c.peur > v.peur) v.peur = c.peur; }
  function marcher(G, v, dt) {
    const T = G.trafic, p = G.p; v.t += dt; if (v.k1 < 1) v.k1 = Math.min(1, v.k1 + dt * 1.6);
    if (v.chef) suivre(G, v); if (v.vise && (v.wait <= 0 || v.peur > 0)) v.vise = v.geste = null;
    if (v.act === 'tombe') { v.vy -= 19 * dt; v.x += v.vx * dt; v.y += v.vy * dt; v.z += v.vz * dt; if (!vide(G, v.x, v.z, v.y, 0.3)) { v.x -= v.vx * dt; v.z -= v.vz * dt; v.vx = v.vz = 0; } const g = HO.floorAt(G, v.x, v.z, v.y + 0.7)[0]; if (v.y <= g && v.vy < 0) { v.y = g; v.act = 'terre'; v.t = 0; } if (v.y < -60) v.gone = true; return; }
    if (v.act === 'terre') { if (v.t > 1.9) { v.act = 'marche'; v.peur = 4; v.hors = 1; } return; }
    if (v.alerte > 0 && (v.alerte -= dt) <= 0) peur(v, v.ax, v.az, 3 + v.rnd * 3); if (v.peur > 0) v.peur -= dt; if (v.wait > 0 && v.peur <= 0) { v.wait -= dt; v.v *= Math.exp(-9 * dt); v.act = v.v < 0.2 && v.geste || 'debout'; if (v.vise) tourne(v, Math.atan2(v.vise.x - v.x, v.vise.z - v.z), dt); return; }
    const fuit = v.peur > 0 && !v.robot, but = fuit ? 4.1 : v.robot && v.peur > 0 ? 0 : v.al, [ux, uz] = SENS[v.d], i = v.b % 5, j = Math.floor(v.b / 5), X = bx(i), Z = V.z - V.x + bx(j); let tx, tz, ty, sx = ux, sz = uz;
    // Quelqu'un devant : on se décale, ou on attend
    let frein = 1, vers = 0; const near = (x, z, r, q, q1) => { const dx = x - v.x, dz = z - v.z, a = dx * S(v.face) + dz * C(v.face), b = dx * C(v.face) - dz * S(v.face); if (a > 0 && a < 1.9 && Math.abs(b) < r) { vers += b > 0 ? -1 : 1; if (a < 0.8) frein = Math.min(frein, q === undefined ? 0.25 : Math.abs(angle(q - v.face)) < 1 ? q1 < 0.15 && a < 0.62 ? 0 : 0.5 : 0.4); } }; if (v.d2 < 40) { if (Math.abs(p.y - v.y) < 1.6) near(p.x, p.z, 0.62); if (v.d2 < 32) for (const o of v.vs || T.pas) if (o !== v && !o.gone && o.chef !== v && v.chef !== o && Math.abs(o.x - v.x) < 2 && Math.abs(o.z - v.z) < 2) near(o.x, o.z, 0.46, o.face, o.v || 0); } v.lat += (clamp(vers, -1, 1) * 0.42 - v.lat) * Math.min(1, dt * 3);
    v.v += (but * frein - v.v) * Math.min(1, dt * 5); v.act = v.v > 0.15 ? (fuit ? 'course' : 'marche') : 'debout';
    if (v.route) { // sur le passage
      v.s += v.v * dt; const L = 2 * (PAS / 2 - BORD); if (v.chef) v.s = Math.min(v.s, L - 0.01); else if (v.s >= L) { v.route = false; v.b = v.vers; v.s = 0; v.dem = !v.chef && T.r() < 0.45; } const o = mix(v.off, 13.6 + v.rnd * 0.5 - 0.25, clamp(Math.min(v.s, L - v.s) / 1.1, 0, 1)) + v.lat; /* sur les bandes blanches */ tx = X + ux * (BORD + v.s) + uz * o; tz = Z + uz * (BORD + v.s) - ux * o; if (v.b === v.vers) { const q = trace(G, v.b, v.d, v.w); tx = v.x; tz = v.z; ty = q.y[0]; } else ty = HO.floorAt(G, tx, tz, V.y + 0.5)[0]; if (ty < V.y - 1) { v.route = false; v.gone = v.d2 > 30; v.wait = 3; ty = v.y; tx = v.x; tz = v.z; }
    } else {
      const q = trace(G, v.b, v.d, v.w), e = 2 * BORD / (PN - 1); v.s += v.v * dt * v.sens; const f = clamp(v.s / e, 0, PN - 1), n = Math.min(PN - 2, Math.floor(f)), k = f - n, m = clamp(n + (v.sens > 0 ? 2 : 0), 0, PN - 1); if (!q.ok[m] && !v.hors) { v.s -= v.v * dt * v.sens; v.sens *= -1; v.wait = 0.8; v.face += 3.14159; }
      const o = mix(q.o[n], q.o[n + 1], k) + v.lat * (v.w ? 1 : -1) * 0.8, u = v.s - BORD; tx = X + ux * u + uz * o; tz = Z + uz * u - ux * o; ty = mix(q.y[n], q.y[n + 1], k); sx *= v.sens; sz *= v.sens;
      if (v.chef) v.s = clamp(v.s, 0, 2 * BORD); else if (v.s <= 0 && v.sens < 0) { v.d = (v.d + 3) % 4; v.s = 2 * BORD; const i2 = i + SENS[v.d][0], j2 = j + SENS[v.d][1]; if (T.r() < 0.4 && i2 >= 0 && j2 >= 0 && i2 < 5 && j2 < 5) { v.sens = 1; v.w = 1; v.choix = 1; } } // au coin : on tourne, ou on va attendre au passage
      if (!v.chef && v.s >= 2 * BORD && v.sens > 0) { const i2 = i + SENS[v.d][0], j2 = j + SENS[v.d][1], ok = i2 >= 0 && j2 >= 0 && i2 < 5 && j2 < 5; if (!ok) v.choix = 0; else if (v.choix === undefined) v.choix = ok && T.r() < 0.42 ? 1 : 0; if (v.choix) { v.s = 2 * BORD - (v.chef ? 0 : v.rnd * 0.9); if (vert(T.t, carrefour(i, j, v.d), v.d) > (v.genre === 'vieux' ? 6.6 : 4.6) || v.peur > 0) { v.route = true; v.s = 0; v.vers = j2 * 5 + i2; v.off = o; v.choix = undefined; } else { v.v *= Math.exp(-9 * dt); v.act = 'debout'; if ((v.pat = (v.pat || 0) + dt) > 14) { v.pat = 0; v.choix = 0; } } } else { v.choix = undefined; v.d = (v.d + 1) % 4; v.s = 0; } }
    }
    if (v.chef) v.dem = false; else if (v.dem && !v.route && v.s < 0.4) { v.dem = false; v.d = (v.d + 3) % 4; v.sens = -1; v.w = 0; v.s = 2 * BORD; } else v.dem = false;
    const k = v.hors ? Math.min(1, dt * 2.2) : Math.min(1, dt * 7), ox = v.x, oz = v.z; v.x += (tx - v.x) * k; v.z += (tz - v.z) * k; v.y += (ty - v.y) * Math.min(1, dt * 12); if (v.hors && hyp(tx - v.x, tz - v.z) < 0.3) v.hors = 0; const mx = v.x - ox, mz = v.z - oz, sp = hyp(mx, mz); if (sp > 0.2 * dt) { let a = Math.atan2(mx, mz) - v.face; a = Math.atan2(S(a), C(a)); v.face += a * Math.min(1, dt * 8); } v.ph += sp; v.wheel += sp;
  }
  const angle = (a) => Math.atan2(S(a), C(a)), tourne = (v, a, dt) => { v.face += angle(a - v.face) * Math.min(1, dt * 5); };
  const carrefour = (i, j, d) => { const a = d === 0 ? [i + 1, j] : d === 1 ? [i + 1, j + 1] : d === 2 ? [i, j + 1] : [i, j]; return a[1] * NR + a[0]; };
  const peur = (v, x, z, T) => { if (v.act === 'tombe' || v.act === 'terre') return; if (v.peur <= 0 && !v.robot && !v.route) { const [ux, uz] = SENS[v.d], a = (v.x - x) * ux + (v.z - z) * uz; if (a * v.sens < 0) { v.sens *= -1; v.face += 3.14159; } } v.peur = Math.max(v.peur, T); v.wait = 0; };

  // ---------------------------------------------------------------- Pas de jeu
  const cible = (T) => { const f = HO.OPT ? HO.OPT.foule : 1; return Math.round(T.quota[2] * (f < 1 ? 0.35 + 0.65 * f : Math.min(2, f))); };
  function peupler(G, first) {
    const T = G.trafic, [a, b, c] = T.quota; let n = 0, v = 0; for (const o of T.autos) if (o.st === 'route' || o.st === 'envol') { if (o.m.vol) v++; else n++; } const max = first ? 99 : 1; for (let i = 0; i < max && n < a - Math.ceil(T.deuil); i++) if (creer(G, false, first)) n++; else if (i > a * 3) break; for (let i = 0; i < max && v < b; i++) if (creer(G, true, first)) v++; else if (i > b * 3) break; for (let i = 0; i < (first ? 260 : 3) && T.pas.length < cible(T); i++) if (!passant(G, first) && i > c * 2) break;
    if (T.pas.length > cible(T) + 2) for (let i = T.pas.length - 1, k = first ? 999 : 4; i >= 0 && k > 0 && T.pas.length > cible(T); i--) { const v = T.pas[i], F = HO.FOULE; if (!v.robot && (first || (F && F.cache ? F.cache(G, v.x, v.y, v.z) : v.d2 > 70))) { v.gone = true; T.pas.splice(i, 1); k--; } } // moins de monde demandé : on retire d'abord ceux qu'on ne voit pas
    else if (!first && HO.FOULE && T.pas.length) { const i = Math.floor(T.r() * T.pas.length), v = T.pas[i]; if (!v.robot && !v.chef && v.d2 > 74 && !T.pas.some((o) => o.chef === v) && HO.FOULE.cache(G, v.x, v.y, v.z)) { v.gone = true; T.pas.splice(i, 1); } } // les lointains cachés reviennent plus près
  }
  HO.stepTrafic = function (G, dt) {
    const p = G.p, dc = hyp(p.x - V.x, p.z - V.z); let T = G.trafic; if (!T) T = G.trafic = neuf(); if (dc > V.R + (T.on ? 130 : 95)) { if (T.on) { T.on = false; T.autos.length = T.pas.length = 0; T.sur = T.tenu = null; T.trace = {}; if (p.held && p.held.auto) p.held = null; } return; }
    const saut = hyp(p.x - T.px, p.z - T.pz) > 45, first = !T.on || saut; T.px = p.x; T.pz = p.z; if (first) { T.on = true; T.cor++; T.autos = T.autos.filter((c) => c.st === 'tenue'); T.pas.length = 0; T.quota = HO.TRAFIC.quota; T.deuil = 0; peupler(G, true); }
    const vrai = dt; if (G.slow > 0) dt *= 0.12; T.t += dt; if (T.deuil > 0) T.deuil = Math.max(0, T.deuil - vrai / 14);
    if ((T.tick -= vrai) <= 0) { T.tick = 0.4; const n = (G.broken || 0) + G.I.edited.size * 1000; if (n !== T.casse) { T.casse = n; T.cor++; } peupler(G, false); }
    T.bud = Math.min(1, (T.bud || 0) + vrai * 16); const s = T.sur; let sx, sz, sf; if (s) { sx = s.x; sz = s.z; sf = s.face; }
    let mort = false; for (const c of T.autos) { c.d2 = hyp(c.x - p.x, c.z - p.z); if (c.k1 < 1) c.k1 = Math.min(1, c.k1 + dt * 1.5); if (c.st === 'route') { rouler(G, c, dt); if (c.d2 > (c.m.vol ? 215 : 128)) c.gone = true; } else if (c.st === 'envol') monter(G, c, dt); else if (c.st === 'epave') rouleBoule(G, c, dt); if (c.gone) { mort = true; if (c.st === 'epave') T.deuil += 1; } }
    if (s && !s.gone && s.st !== 'epave') emporte(G, s, sx, sz, sf); if (mort) { T.autos = T.autos.filter((c) => !c.gone); if (T.sur && T.sur.gone) T.sur = null; }
    pouvoirs(G, dt); if (T.booms.length) { const l = T.booms; T.booms = []; for (const c of l) HO.blast(G, c.x, c.y + 0.6, c.z, 3.6 + c.m.m * 0.3, 4.5, { burn: 0.6, mine: true, max: 3 }); }
    contact(G, vrai); let vire = false; T.surRue.length = 0; for (const v of T.pas) { if (v.route || v.peur > 0) T.surRue.push(v); v.d2 = hyp(v.x - p.x, v.z - p.z); if (v.d2 > 104) { v.gone = vire = true; continue; } if (v.d2 < 20) { marcher(G, v, dt + (v.lag || 0)); v.lag = 0; } else if ((v.lag = (v.lag || 0) + dt) > (v.d2 < 45 ? 0.045 : 0.14) || v.act === 'tombe') { const l = v.lag; v.lag = 0; marcher(G, v, l); } if (v.gone) vire = true; if (v.d2 < 0.62 && !p.dead && Math.abs(p.y - v.y) < 1.4 && v.act !== 'terre' && v.act !== 'tombe') { v.hors = 1; const k = (0.62 - v.d2) / (v.d2 || 1) * 0.5; v.x -= (p.x - v.x) * k; v.z -= (p.z - v.z) * k; p.x += (p.x - v.x) * k; p.z += (p.z - v.z) * k; } if (p.atk > 0 && !p.dead && v.d2 < 5) peur(v, p.x, p.z, 3); } if (vire) T.pas = T.pas.filter((v) => !v.gone);
  };
  // Souffle d'une explosion : engins et passants
  function souffle(G, x, y, z, r, n) {
    const T = G.trafic; if (!T || !T.on || !T.autos.length && !T.pas.length) return; for (const c of T.autos) { const dx = c.x - x, dz = c.z - z, dy = Math.max(0, Math.abs(c.y + c.m.H / 2 - y) - c.m.H / 2); if (Math.abs(dx) > r + 5 || Math.abs(dz) > r + 5) continue; const a = clamp(-dx * S(c.face) - dz * C(c.face), -c.m.L / 2, c.m.L / 2), b = clamp(-dx * C(c.face) + dz * S(c.face), -c.m.W / 2, c.m.W / 2), d = hyp(dx + a * S(c.face) + b * C(c.face), dz + a * C(c.face) - b * S(c.face), dy); if (d < r) frappe(G, c, n * (1 - 0.6 * d / r), dx || 0.1, dz, 3 + Math.min(n, 12) * 0.8 * (1 - 0.5 * d / r)); }
    if (n < 0.8) return; for (const v of T.pas) { const dx = v.x - x, dz = v.z - z, d = hyp(dx, dz); if (d > r + 16) continue; if (d < r + 0.8 && Math.abs(v.y + 0.8 - y) < r + 2) { if (v.robot) { casseRobot(G, v, dx, dz, n); continue; } if (v.act === 'terre' || v.act === 'tombe') continue; const k = 1 - d / (r + 0.8) * 0.6; v.act = 'tombe'; v.t = 0; v.vx = dx / (d || 1) * 7 * k; v.vz = dz / (d || 1) * 7 * k; v.vy = 4 + 3 * k; v.face = Math.atan2(-dx, -dz); v.route = false; } else if (v.robot) peur(v, x, z, 3 + v.rnd * 3); else { v.alerte = 0.05 + d * 0.022 + v.rnd * 0.4; v.ax = x; v.az = z; } }
  }
  // Un débris en vol rencontre un engin ; un pan d'immeuble qui touche terre secoue tout autour
  HO.percute = function (G, o) { const T = G.trafic; if (!T || !T.on) return false; for (const c of T.autos) { if (c.gone || c.st === 'tenue' || Math.abs(c.x - o.x) > 9 || Math.abs(c.z - o.z) > 9 || o.y - o.size * 0.5 > c.y + c.m.H || o.y + o.size * 0.5 < c.y) continue; const dx = c.x - o.x, dz = c.z - o.z, a = clamp(-dx * S(c.face) - dz * C(c.face), -c.m.L / 2, c.m.L / 2); if (hyp(dx + a * S(c.face), dz + a * C(c.face)) > c.m.W / 2 + o.size * 0.55) continue; frappe(G, c, 1.5 + o.size * 1.5, o.vx || dx, o.vz || dz, 3 + o.size * 2); return o.st === 'thrown' || o.size < 1; } return false; };
  HO.fracas = function (G, o) { const F = G.folk, r = Math.min(o.size, 9) * 0.7; souffle(G, o.x, o.y, o.z, r, 1 + o.size * 0.5); if (F && F.active.length && F.bangs.length < 24) F.bangs.push({ x: o.x, y: o.y, z: o.z, r, n: 1, t: 0 }); };
  // Rayon de l'armure : il troue les engins et fait fuir les passants. Ce trait va de (x, y, z) vers (dx, dy, dz), sur L mètres
  HO.perce = function (G, x, y, z, dx, dy, dz, L) {
    const T = G.trafic, loin = (o, h) => { const u = clamp((o.x - x) * dx + (o.y + h - y) * dy + (o.z - z) * dz, 0, L); return hyp(x + dx * u - o.x, y + dy * u - o.y - h, z + dz * u - o.z); };
    if (T && T.on) { for (const c of T.autos) { if (c.gone || c.st === 'tenue' || T.sur === c || c.st === 'epave' && c.mr > T.t) continue; let d = 1e9; for (const e of [-0.33, 0, 0.33]) d = Math.min(d, loin({ x: c.x + S(c.face) * e * c.m.L, y: c.y, z: c.z + C(c.face) * e * c.m.L }, c.m.H / 2)); if (d < c.m.W / 2 + 0.5) { c.mr = T.t + 0.5; frappe(G, c, G.sand ? 3 : 1.2, dx, dz, 5); } }
      for (const v of T.pas) { const d = loin(v, 0.9); if (d < 0.7 && v.robot) casseRobot(G, v, dx, dz, 4); else if (d < 4) peur(v, x, z, 4); } }
    const F = G.folk; if (F && F.bangs.length < 20) for (const v of F.active) if (v.st === 'job' && loin(v, 0.9) < 3) { F.bangs.push({ x: v.x - dx * 4, y: v.y + 0.8, z: v.z - dz * 4, r: 0.6, n: 0.5, t: 0 }); break; }
  };
  function casseRobot(G, v, dx, dz, n) { if (v.gone) return; const T = G.trafic; v.gone = true; const c = { id: v.id, k: ROBOT, m: MODELES[ROBOT], st: 'route', x: v.x, y: v.y, y0: v.y, z: v.z, face: v.face, v: v.v, pitch: 0, roll: 0, hp: 0, t: 0, k1: 1, col: v.corps, rnd: v.rnd, wheel: 0, steer: 0, brake: 0, choc: 0, alarme: 0, feu: 0.6 + v.rnd, dis: 0, d2: v.d2, pass: -1, seg: null }; T.autos.push(c); epave(G, c, dx, dz, 3 + Math.min(8, n)); }

  // ---------------------------------------------------------------- Branchement
  HO.TRAFIC = { vide, peur, bx, BORD, PN, quidam, MODELES, QUOTA, TEINTES, ETAGES, RUES, CARR, ROBOT, quota: QUOTA.mid, vert, sur: (g, s) => { sur(g, s); return O; }, frappe, trace, SENS, R0, VOIE };
  const base = { step: HO.stepAdventure, blast: HO.blast, rebuild: HO.rebuild, cut: HO.cut };
  HO.stepAdventure = function (G, inp, dt) { if (G.trafic && G.trafic.on) saisir(G, dt); base.step(G, inp, dt); const t = HO.vie(G, dt); if (t) HO.stepTrafic(G, t); };
  if (base.rebuild) HO.rebuild = function (G) { const o = base.rebuild.apply(this, arguments), T = G.trafic; if (T && T.on) { for (const c of T.autos) if (!c.gone && c.st !== 'tenue') { const y = G.I.height(c.x, c.z); c.y0 = Math.max(c.y0, y); c.y = Math.max(c.y, y); } for (const v of T.pas) { v.y = Math.max(v.y, G.I.height(v.x, v.z)); if ((v.act === 'terre' || v.act === 'tombe') && !vide(G, v.x, v.z, v.y, 0)) v.gone = true; } } return o; };
  if (base.blast) HO.blast = function (G, x, y, z, r, n) { const o = base.blast.apply(this, arguments), F = HO.force && (G.sand || (arguments[6] && arguments[6].mine)) ? HO.force(G) : 0; souffle(G, x, y, z, r, n * (1 + F)); return o; };
  if (base.cut) HO.cut = function (G, m, sx, sz) { // l'arme entaille aussi la tôle
    base.cut.apply(this, arguments); const T = G.trafic, p = G.p; if (!T || !T.on || m.smash) return; const w = HO.WEAPONS[p.wep], R = m.reach || w.reach, arc = m.arc === undefined ? (w.arc === undefined ? 0.3 : w.arc) : m.arc, fort = 1 + 0.7 * HO.force(G);
    for (const c of T.autos) { if (c.d2 > R + 6 || c.gone || c.st === 'tenue' || p.hits.has(c) || c.y > p.y + 2.4 || c.y + c.m.H < p.y + 0.1) continue; const dx = c.x - p.x, dz = c.z - p.z, a = clamp(-dx * S(c.face) - dz * C(c.face), -c.m.L / 2, c.m.L / 2), ex = dx + a * S(c.face), ez = dz + a * C(c.face), d = hyp(ex, ez); if (d - c.m.W / 2 > R - 0.3 || (!m.all && ex * sx + ez * sz < arc * d && d > c.m.W / 2 + 0.6)) continue; p.hits.add(c); G.ev.push(['clash', { x: p.x + ex * 0.7, y: p.y + 1, z: p.z + ez * 0.7, mat: 'metal' }]); frappe(G, c, m.dmg * 0.8 * fort, sx + ex * 0.1, sz + ez * 0.1, (3 + m.dmg * 1.4) * fort); }
    for (const v of T.pas) if (v.robot && !v.gone && v.d2 < R && !p.hits.has(v)) { p.hits.add(v); casseRobot(G, v, v.x - p.x, v.z - p.z, m.dmg * fort); }
  };
  if (HO.audio && HO.audio.more) HO.audio.more((tone, puff, now, busy) => ({ // moteurs, avertisseur, tôle froissée ; a : volume selon la distance
    klaxon: (a) => { if (busy('klaxon', 0.5)) return; const t = now(); for (const d of [0, 0.19]) { tone(415, t + d, 0.15, 'square', 0.045 * a, 405, null, 0.01); tone(523, t + d, 0.15, 'triangle', 0.1 * a, 518, null, 0.01); } },
    tole: (a) => { if (busy('tole', 0.09)) return; const t = now(); puff(t, 0.22, 1500, 0.42 * a, 'bandpass', 500); puff(t + 0.05, 0.3, 3200, 0.16 * a, 'highpass'); tone(190, t, 0.3, 'square', 0.07 * a, 70); tone(870 + Math.random() * 300, t, 0.5, 'triangle', 0.05 * a, 700); },
    souleve: (a) => { const t = now(); tone(70, t, 1.1, 'sine', 0.35 * a, 150, null, 0.3); puff(t, 0.9, 500, 0.12 * a, 'bandpass', 1800); },
    moteur: ([a, v, haut]) => { const t = now(); if (haut) { tone(118 + v * 5, t, 0.62, 'sawtooth', 0.012 * a, 112 + v * 5, null, 0.26); puff(t, 0.62, 700 + v * 40, 0.05 * a, 'bandpass', 620 + v * 40); } else { tone(72 + v * 13, t, 0.62, 'triangle', 0.05 * a, 70 + v * 13, null, 0.28); tone(290 + v * 46, t, 0.62, 'sine', 0.011 * a, 285 + v * 46, null, 0.28); if (v > 1) puff(t, 0.6, 420 + v * 30, 0.028 * a, 'lowpass', 380); } },
  }));
})(typeof window !== 'undefined' ? window.HO : globalThis.HO);
