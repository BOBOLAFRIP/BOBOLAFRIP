// La circulation de Port-Altaïr : files à droite, feux, freinage devant le joueur, toit où l'on tient debout, coups, routes coupées : node tests/trafic.js
const assert = require('assert'); for (const f of ['land', 'arsenal', 'adv-core', 'powers', 'folk', 'trafic']) require(`../js/${f}.js`);
const HO = globalThis.HO, I = HO.makeIsland(), V = HO.CITE, hyp = Math.hypot, dt = 1 / 30; let s = 11; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
let G = HO.newAdventure(I), p = G.p, vus = {}, T; HO.TRAFIC.quota = HO.TRAFIC.QUOTA.high;
const step = (o) => { HO.stepAdventure(G, Object.assign({ mx: 0, mz: 0, cast: -1 }, o), dt); for (const e of G.ev) vus[e[0]] = (vus[e[0]] || 0) + 1; G.ev.length = 0; T = G.trafic; for (const c of T.autos) assert(Number.isFinite(c.x + c.y + c.z + c.face + c.roll + c.pitch + c.v), 'engin invalide'); for (const v of T.pas) assert(Number.isFinite(v.x + v.y + v.z + v.face), 'passant invalide'); assert(Number.isFinite(p.x + p.y + p.z)); };
const run = (n, f, o) => { for (let i = 0; i < n; i++) { step(o); if (f) f(i); } }, put = (x, z, y) => { Object.assign(p, { x, z, y: y === undefined ? HO.floorAt(G, x, z, I.height(x, z) + 0.5)[0] : y, vx: 0, vy: 0, vz: 0, dead: 0, safe: 9, ground: y === undefined }); p.hp = p.max; if (T) { T.px = x; T.pz = z; } };
const sol = (c) => !c.m.vol && c.st === 'route', roule = () => T.autos.filter(sol);

// Loin de la ville : rien ne tourne
run(5); assert.strictEqual(T.autos.length + T.pas.length, 0, 'de la circulation loin de la ville');
HO.travel(G, 27); assert(hyp(p.x - V.x, p.z - V.z) < 14, 'arrivée hors de la grand-place'); run(2);
assert(roule().length >= 12, `${roule().length} voitures`); assert(T.autos.filter((c) => c.m.vol).length >= 6, 'trop peu d’engins volants'); assert(T.pas.length >= 14, `${T.pas.length} passants`);

// Deux minutes de circulation : à droite, sur la chaussée, sans se rentrer dedans, et sans bouchon éternel
let cote = 0, faux = 0, choc = 0, bouge = new Map(), pietons = 0, chaussee = 0, rouge = 0, k0 = 0;
run(3600, (i) => {
  for (const c of roule()) { bouge.set(c.id, (bouge.get(c.id) || 0) + c.v * dt); k0 += c.v < 0.2 ? 1 : 0; if (c.seg.rue) { const u = (c.x - c.seg.x) * -c.seg.dz + (c.z - c.seg.z) * c.seg.dx; Math.abs(u) < 0.9 ? cote++ : faux++; } const dx = Math.min(...V.rues.map((r) => Math.abs(c.x - V.x - r))), dz = Math.min(...V.rues.map((r) => Math.abs(c.z - V.z - r))); if (Math.min(dx, dz) + c.m.W / 2 > V.chaussee + 0.25 && Math.max(dx, dz) > 9) chaussee++; }
  if (i % 5 === 0) { const l = roule(); for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) { const A = l[a], B = l[b]; if (Math.abs(A.x - B.x) > 10 || Math.abs(A.z - B.z) > 10) continue; for (const u of [-0.34, 0, 0.34]) for (const w of [-0.34, 0, 0.34]) if (hyp(A.x + Math.sin(A.face) * u * A.m.L - B.x - Math.sin(B.face) * w * B.m.L, A.z + Math.cos(A.face) * u * A.m.L - B.z - Math.cos(B.face) * w * B.m.L) < (A.m.W + B.m.W) * 0.42) { choc++; if (process.env.DBG) console.log(i, A.m.id, B.m.id, A.seg.rue ? 'rue' : 'carr' + A.seg.q + A.seg.d, B.seg.rue ? 'rue' : 'carr' + B.seg.q + B.seg.d, A.s.toFixed(1), B.s.toFixed(1)); } } }
  for (const v of T.pas) { if (!v.route) { const dx = Math.min(...V.rues.map((r) => Math.abs(v.x - V.x - r))), dz = Math.min(...V.rues.map((r) => Math.abs(v.z - V.z - r))); if (Math.min(dx, dz) < V.chaussee) pietons++; } else rouge++; }
});
const tot = [...bouge.values()].reduce((a, b) => a + b, 0) / (3600 * dt * roule().length); console.log('allure moyenne', tot.toFixed(1), 'm/s ; à l’arrêt', (k0 / 3600 / roule().length * 100).toFixed(0) + ' %', '; contacts', choc, '; traversées', rouge);
assert(faux / (cote + faux) < 0.01, `${faux} positions hors de la file sur ${cote}`); assert(chaussee < 60, `${chaussee} positions hors de la chaussée`); assert(choc < 4, `${choc} collisions entre voitures`); assert(tot > 2.2, 'la ville est bouchée'); assert(rouge > 100, 'personne ne traverse'); assert(pietons < 200, `${pietons} passants sur la chaussée`);

// Le joueur au milieu de la file : tout le monde s'arrête, personne ne le touche
for (const g of [7 * 4, 14 * 4 + 1]) { const r = HO.TRAFIC.RUES[g], q = HO.TRAFIC.sur(r, 20), x = q.x, z = q.z; put(x, z); let min = 9; run(1500, () => { assert(hyp(p.x - x, p.z - z) < 0.5, 'le joueur a été bousculé'); for (const c of roule()) { const dx = x - c.x, dz = z - c.z, a = Math.abs(dx * Math.sin(c.face) + dz * Math.cos(c.face)) - c.m.L / 2, b = Math.abs(dx * Math.cos(c.face) - dz * Math.sin(c.face)) - c.m.W / 2; min = Math.min(min, Math.max(a, b)); } }); assert(min > 0.25, `une voiture s'arrête à ${min.toFixed(2)} m`); }
assert(vus.klaxon > 0, 'personne ne klaxonne'); assert.strictEqual(p.hp, p.max, 'le joueur a été blessé');

// Sur un toit : on est emporté sans glisser ni tomber ; on ne traverse pas la tôle
const taxi = roule().find((c) => c.m.id === 'taxi' && c.d2 < 90) || roule().find((c) => c.m.id === 'citadine'); put(taxi.x, taxi.z, taxi.y + taxi.m.H + 0.03); let tient = 0; run(450, () => { if (T.sur === taxi) tient++; }); assert(tient > 420, `resté ${tient} images sur le toit`); assert(hyp(p.x - taxi.x, p.z - taxi.z) < 1.4);
run(4, null, { jump: true, mx: 1, mz: 0 }); { let c = null; for (let i = 0; i < 900 && !c; i++) { step(); c = roule().find((q) => q.seg.rue && q.v < 0.05 && q.att === 1); } assert(c, 'aucune voiture au feu'); const nx = Math.cos(c.face), nz = -Math.sin(c.face); put(c.x + nx * 2.4, c.z + nz * 2.4); let dedans = 0; run(40, () => { const dx = p.x - c.x, dz = p.z - c.z; if (Math.abs(dx * Math.sin(c.face) + dz * Math.cos(c.face)) < c.m.L / 2 - 0.1 && Math.abs(dx * nx + dz * nz) < c.m.W / 2 - 0.1 && p.y < c.y + 0.4) dedans++; }, { mx: -nx, mz: -nz, run: true }); assert.strictEqual(dedans, 0, 'le joueur traverse la voiture'); }
// Sur un engin volant
{ put(V.x + 1, V.z + 4); run(30); const c = T.autos.find((q) => q.m.vol && q.st === 'route'); put(c.x, c.z, c.y + c.m.H + 0.03); let n = 0; run(300, () => { if (T.sur === c) n++; }); assert(n > 270, `resté ${n} images sur l'engin volant`); assert(p.y > V.y + 9); }

// Temps figé : tout ralentit
put(V.x + 1, V.z + 4); run(60); G.slow = 5; { const a = roule().map((c) => [c, c.x, c.z]); run(30); let m = 0; for (const [c, x, z] of a) m = Math.max(m, hyp(c.x - x, c.z - z)); assert(m < 1.6, `une voiture a fait ${m} m dans le temps figé`); } G.slow = 0;

// Explosion : l'engin part en tonneau, brûle, saute, disparaît ; un autre revient plus tard
{ run(30); const c = roule().filter((q) => q.m.hp < 6).sort((a, b) => a.d2 - b.d2)[0], id = c.id; HO.blast(G, c.x + 1, c.y, c.z, 6, 9, {}); assert.strictEqual(c.st, 'epave'); run(30 * 16); assert(!T.autos.some((q) => q.id === id), 'l’épave est encore là'); run(30 * 40); assert(roule().length >= 9, `il ne reste que ${roule().length} voitures`); assert(vus.tole > 0); }
// L'arme cabosse la tôle ; la lévitation soulève, puis lance
{ let c = null; for (let i = 0; i < 900 && !c; i++) { step(); c = roule().find((q) => q.v < 0.05 && q.seg.rue); } put(c.x + Math.cos(c.face) * 2, c.z - Math.sin(c.face) * 2); p.face = Math.atan2(c.x - p.x, c.z - p.z); const hp = c.hp; step({ atk: true }); run(40); assert(c.hp < hp || c.st === 'epave', 'l’épée ne touche pas la voiture'); }
{ const g = HO.newAdventure(I, null, true); G = g; p = G.p; HO.travel(G, 27); run(5); let c = null; for (let i = 0; i < 900 && !c; i++) { step(); c = roule().find((q) => q.v < 0.05 && q.m.m < 2 && q.d2 < 60); } put(c.x + 5, c.z + 5); step({ cast: 4, aim: { x: c.x, y: c.y + 0.7, z: c.z } }); run(40, null, { aim: { x: c.x, y: c.y + 0.7, z: c.z } }); assert(p.held && p.held.auto === c, 'la voiture n’est pas soulevée'); assert(c.y > V.y + 1); step({ cast: 4, aim: { x: p.x + 20, y: V.y, z: p.z } }); run(3); assert.strictEqual(c.st, 'epave'); assert(!p.held); run(200); }

// Rue détruite : les voitures s'envolent ou la contournent, aucune ne reste dans le trou
{ const r = HO.TRAFIC.RUES[14 * 4], q = HO.TRAFIC.sur(r, 13), x = q.x, z = q.z; put(x + 14, z + 14); HO.dig(G, x, z, 5, 4, 1); run(1800, () => { for (const c of roule()) assert(hyp(c.x - x, c.z - z) > 2.5 || c.y > V.y - 1, 'une voiture roule dans le cratère'); }); assert(roule().length >= 6, 'plus personne ne circule'); }
// On s'éloigne : tout est rendu
put(V.x + 400, V.z); run(3); assert.strictEqual(T.autos.length + T.pas.length, 0, 'la ville tourne encore, loin d’elle');
{ G = HO.newAdventure(I); p = G.p; HO.travel(G, 27); run(60); const t0 = process.hrtime.bigint(); run(3000); const ms = Number(process.hrtime.bigint() - t0) / 1e6 / 3000; const st = HO.stepTrafic; let c = 0; HO.stepTrafic = st; for (let i = 0; i < 2000; i++) { const a = process.hrtime.bigint(); st(G, dt); c += Number(process.hrtime.bigint() - a); } console.log(`un pas de jeu : ${ms.toFixed(3)} ms, dont circulation ${(c / 2000 / 1e6).toFixed(3)} ms`); }
console.log('trafic : ok');
