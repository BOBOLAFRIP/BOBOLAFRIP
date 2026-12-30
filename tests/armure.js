// Armure : enfiler et retirer en chemin, force, coups encaissés, rupture, repos, rayon, sauvegardes, dans les deux modes : node tests/armure.js
const assert = require('assert'); require('../js/land.js'); require('../js/arsenal.js'); require('../js/adv-core.js'); require('../js/powers.js'); require('../js/blindage.js');
const HO = globalThis.HO, I = HO.makeIsland(), dt = 1 / 60; let s = 11; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
let seen = {}; const run = (G, n, o) => { for (let i = 0; i < n; i++) { HO.stepAdventure(G, Object.assign({ mx: 0, mz: 0, cast: -1 }, o, i ? { suit: false, ray: false, jump: false, atk: false, dash: false, cast: -1 } : null), dt); assert(Number.isFinite(G.p.x + G.p.y + G.p.z + G.p.arm.k + G.p.arm.e), 'valeur invalide'); for (const e of G.ev) (seen[e[0]] = seen[e[0]] || []).push(e[1]); G.ev.length = 0; } };
const drone = (x, y, z, hp) => ({ kind: 'drone', x, y, z, hx: x, hy: y, hz: z, vx: 0, vz: 0, hp, max: hp, r: 0.55, cd: 99, st: 'idle', t: 0, face: 0, flash: 0, stun: 99, aware: false, n: 0 });
const neuf = (sand, old) => { const G = HO.newAdventure(I, old, sand); G.foes = []; seen = {}; run(G, 30, {}); return G; }, mis = (sand, old) => { const G = neuf(sand, old); run(G, 130, { suit: true }); assert.equal(G.p.arm.k, 1); assert.equal(HO.force(G), 1); return G; };
const coup = (G) => { G.p.inv = G.p.safe = 0; HO.encaisse(G, G.p.x + 1, G.p.z, 1); run(G, 1, {}); };
for (const sand of [false, true]) {
  // Mise en place, demi-tour en chemin, retrait
  let G = neuf(sand), a = G.p.arm; assert(!a.on && a.k === 0 && HO.force(G) === 0); run(G, 50, { suit: true }); assert(a.on && a.k > 0.4 && a.k < 0.6, 'ne se forme pas'); assert(!seen.verrou); const k = a.k; run(G, 20, { suit: true }); assert(!a.on && a.k < k && a.k > 0, 'demi-tour impossible'); run(G, 100, { suit: true }); assert(a.on && a.k === 1 && seen.verrou.length === 1); run(G, 90, { suit: true }); assert(a.k === 0 && !a.on); assert.deepEqual(seen.armure, [true, false, true, false]);
  // Un seul appui, même découpé en plusieurs pas avec le même objet
  { const inp = { mx: 0, mz: 0, cast: -1, suit: true }; for (let i = 0; i < 4; i++) HO.stepAdventure(G, inp, 0.012); assert(a.on, 'l’appui compte plusieurs fois'); }
  // Force : lame, course, saut
  const frappe = (g) => { const p = g.p, f = drone(p.x + Math.sin(p.face) * 1.5, p.y + 1, p.z + Math.cos(p.face) * 1.5, 50); g.foes = [f]; run(g, 34, { atk: true }); g.foes = []; return 50 - f.hp; }, vite = (g) => { run(g, 40, { mx: 1, run: true }); return g.p.speed; }, haut = (g) => { run(g, 40, {}); const y = g.p.y; let m = 0; run(g, 1, { jump: true }); for (let i = 0; i < 60; i++) { run(g, 1, {}); m = Math.max(m, g.p.y - y); } return m; };
  const A = neuf(sand), l0 = [frappe(A), haut(A), vite(A)], B = mis(sand), l1 = [frappe(B), haut(B), vite(B)]; assert.equal(l1[0], l0[0] * 2, 'dégâts'); assert(l1[1] / l0[1] > 1.45 && l1[1] / l0[1] < 1.75, 'saut ' + l1[1] / l0[1]); assert(Math.abs(l1[2] / l0[2] - 1.25) < 0.04, 'course');
  // Dernier coup d'un enchaînement : l'onde ; réception lourde : l'impact
  seen = {}; for (let i = 0; i < 4; i++) run(B, i === 3 ? 60 : 24, { atk: true }); assert(seen.onde && seen.onde.length === 1, 'pas d’onde'); B.p.y += 12; B.p.ground = false; run(B, 90, {}); assert(seen.impact, 'pas d’impact');
  // Vol plus long et plus rapide
  const vol = (g) => { const p = g.p; Object.assign(p, { x: 0, z: 62 }); p.y = I.height(0, 62); run(g, 60, {}); run(g, 20, { jump: true }); let n = 0, v = 0; for (let i = 0; i < 600; i++) { run(g, 1, { hold: true, mx: 0.7, run: true }); if (p.fly) { n++; v = Math.max(v, p.speed); } } return [n / 60, v]; }, v0 = vol(neuf(sand)), v1 = vol(mis(sand)); assert(v1[1] > v0[1] * 1.5, 'vol pas plus rapide'); if (!sand) assert(v1[0] > v0[0] * 2, 'vol pas plus long ' + v0 + ' / ' + v1);
  // Rayon : pas sans armure, traverse, coûte de l'énergie en aventure seulement
  G = neuf(sand); run(G, 20, { ray: true }); assert(seen.deny && !G.p.arm.tir); G = mis(sand); { const p = G.p, x = Math.sin(p.face), z = Math.cos(p.face), l = [4, 8, 12].map((d) => drone(p.x + x * d, p.y + 1.3, p.z + z * d, 4)); G.foes = l; const aim = { x: p.x + x * 14, y: p.y + 1.3, z: p.z + z * 14 }, m = p.mana; seen = {}; let r = 0; run(G, 1, { ray: true, aim }); for (let i = 0; i < 130; i++) { run(G, 1, { aim, mx: 1, atk: true }); r = Math.max(r, p.arm.ray); } assert(seen.rayonne && r === 1 && l.every((f) => f.hp <= 0), 'le rayon ne traverse pas'); assert(p.arm.ray === 0); assert(sand ? p.arm.e === 1 : p.arm.e < 0.93); if (!sand) assert(m - 30 + 13 * 2.3 >= p.mana - 1); G.foes = []; }
  // Coups reçus
  G = mis(sand); a = G.p.arm; const hp = G.p.hp; for (let i = 0; i < 5; i++) coup(G); assert.equal(G.p.hp, hp, 'cœur perdu en armure'); assert.equal(seen.encaisse.length, 5); assert(!seen.brise);
  if (sand) { for (let i = 0; i < 20; i++) coup(G); assert(a.on && !seen.brise, 'se brise en bac à sable'); } else {
    assert(Math.abs(a.e - 1 / 6) < 0.02); coup(G); assert(seen.brise && !a.on && a.e < 0.01, 'devait se briser au sixième coup'); run(G, 30, {}); assert.equal(a.k, 0); assert.equal(G.p.hp, hp);
    run(G, 60, { suit: true }); assert(!a.on && seen.deny, 'revient sans repos'); run(G, 600, {}); assert(!a.on && a.cd > 0); run(G, 60, {}); assert(seen.prete && a.cd === 0); run(G, 110, { suit: true }); assert(a.on && a.k === 1 && a.e >= 0.5 && a.e < 0.8, 'reprise ' + a.e);
    run(G, 60 * 16, {}); assert.equal(a.e, 1, 'réparation'); coup(G); const e = a.e; G.foes = [Object.assign(drone(G.p.x + 9, G.p.y + 1, G.p.z, 3), { aware: true })]; run(G, 60 * 7, {}); assert(a.e <= e + 1e-6, 'se répare en plein combat'); G.foes = [];
    // Sans armure, ou presque : les cœurs
    G = neuf(false); const tir = (g) => { g.p.inv = g.p.safe = 0; g.shots = [{ x: g.p.x + 1, y: g.p.y + 0.9, z: g.p.z, vx: -9, vy: 0, vz: 0, t: 0 }]; const h = g.p.hp; run(g, 20, {}); return h - g.p.hp; }; assert.equal(tir(G), 1); G = mis(false); assert.equal(tir(G), 0); assert(G.p.arm.e < 0.9);
    // Le sanctuaire Nexus
    G = mis(false); G.found.add(27); run(G, 2, {}); assert(seen.nexus, 'pas de message du Nexus'); for (let i = 0; i < 8; i++) coup(G); assert(G.p.arm.on, 'Nexus : neuf coups'); coup(G); assert(!G.p.arm.on); const G2 = neuf(false, JSON.parse(JSON.stringify(HO.packAdventure(G)))); assert(!seen.nexus);
    // Sauvegardes : neuve, ancienne, abîmée
    G = mis(false); G.p.arm.teinte = 2; coup(G); const o = JSON.parse(JSON.stringify(HO.packAdventure(G))), R = HO.newAdventure(I, o); assert(R.p.arm.on && R.p.arm.k === 0 && R.p.arm.teinte === 2 && Math.abs(R.p.arm.e - 5 / 6) < 0.01, 'sauvegarde'); run(R, 120, {}); assert.equal(R.p.arm.k, 1); delete o.arm; assert(!HO.newAdventure(I, o).p.arm.on); for (const arm of [null, 7, 'x', { on: 1, e: 'q', teinte: 99 }, { e: -3, teinte: -1 }]) { const q = HO.newAdventure(I, Object.assign({}, o, { arm })).p.arm; assert(q.e >= 0 && q.e <= 1 && HO.TEINTES[q.teinte]); }
    // Mort : elle se retire ; pendant un dialogue : rien ne bouge
    G = mis(false); G.p.dead = 2; run(G, 5, {}); assert(!G.p.arm.on); G = neuf(false); G.talk = true; run(G, 5, { suit: true }); assert(!G.p.arm.on);
  }
}
// Bac à sable : la même frappe casse bien plus, un lancer part plus loin
{ const casse = (g) => { const t = I.home.filter((o) => o.kind === 'rock' && o.size > 1)[0], p = g.p; Object.assign(p, { x: t.x + t.r + 1, z: t.z, face: -Math.PI / 2 }); p.y = I.height(p.x, p.z); let n = 0; while (!t.dead && n < 40) { p.face = Math.atan2(t.x - p.x, t.z - p.z); run(g, 40, { atk: true }); n++; } return n; }, n0 = casse(neuf(true)), n1 = casse(mis(true)); assert(n1 < n0, `rocher : ${n0} coups, ${n1} en armure`); console.log(`Rocher brisé en ${n0} coup(s), ${n1} en armure`);
  const lance = (g) => { const p = g.p; HO.dig(g, p.x + 3, p.z, 0.1, 0); p.aim = { x: p.x + 5, y: p.y, z: p.z }; p.aimed = true; run(g, 60, { cast: 4 }); assert(p.held); p.aim = { x: p.x + 40, y: p.y + 20, z: p.z }; HO.throwHeld(g); const o = g.loose[g.loose.length - 1]; return Math.hypot(o.vx, o.vz); }; assert(lance(mis(true)) > lance(neuf(true)) * 1.4); }
console.log('OK');
