// Rues de Port-Altaïr : node tests/rues.js — voies libres, meubles posés, dessinés et cassables, sol creusable
const assert = require('assert'), fs = require('fs'), path = require('path'); require('../js/land.js'); require('../js/arsenal.js'); require('../js/adv-core.js'); require('../js/rues.js'); require('../js/powers.js');
const HO = globalThis.HO, C = HO.CITE, hyp = Math.hypot, S = Math.sin, K = Math.cos, src = fs.readFileSync(path.join(__dirname, '../js/voirie.js'), 'utf8'), I = HO.makeIsland(), J = HO.makeIsland(), site = I.sites[C.id];
const miens = (I) => I.near(C.x, C.z, 230).filter((s) => HO.MOBILIER[s.kind] && hyp(s.x - C.x, s.z - C.z) < 215), L = miens(I), sig = (l) => l.map((s) => s.kind + s.x.toFixed(3) + s.z.toFixed(3) + s.y0.toFixed(3)).sort().join();
assert(L.length > 600, 'mobilier absent : ' + L.length); assert.strictEqual(sig(L), sig(miens(J)), 'la ville change d’une partie à l’autre');

// Chaque sorte de meuble est dessinée ; toutes sont posées (les enseignes attendent les immeubles)
const vus = new Set(L.map((s) => s.kind)); for (const k in HO.MOBILIER) { if (k !== 'enseigne' || HO.batirVille) assert(vus.has(k), 'jamais posé : ' + k); assert(new RegExp('\\b' + k + '(:|\\()').test(src), 'jamais dessiné : ' + k); }

// Emprise au sol, seulement ce qui gêne un passant (entre 0,2 et 2,1 m)
const Y = site.y, gene = I.near(C.x, C.z, 230).filter((s) => !s.gone && s.y0 < Y + 2.1 && s.y1 > Y + 0.2 && s.kind !== 'leaves' && s.t !== 'sph'), G0 = new Map(), cle = (i, j) => i * 4096 + j;
for (const s of gene) { const R = (s.r || hyp(s.hx, s.hz)) + 0.1; for (let i = Math.floor((s.x - R) / 4); i <= (s.x + R) / 4; i++) for (let j = Math.floor((s.z - R) / 4); j <= (s.z + R) / 4; j++) { const k = cle(i, j); if (!G0.has(k)) G0.set(k, []); G0.get(k).push(s); } }
const pris = (u, v, m) => { const x = C.x + u, z = C.z + v; return (G0.get(cle(Math.floor(x / 4), Math.floor(z / 4))) || []).find((s) => { const dx = x - s.x, dz = z - s.z; if (s.t !== 'box') return hyp(dx, dz) < s.r + m; const c = K(s.yaw), n = S(s.yaw); return Math.abs(dx * c - dz * n) < s.hx + m && Math.abs(dx * n + dz * c) < s.hz + m; }); };
let n = 0; const libre = (u, v, q) => { n++; const s = pris(u, v, 0.02); assert(!s, `${q} encombré(e) par ${s && s.kind} en ${u.toFixed(1)}, ${v.toFixed(1)}`); };
for (const a of C.rues) for (let t = -103.4; t <= 103.4; t += 0.25) for (let e = -3.5; e <= 3.51; e += 0.5) { libre(a + e, t, 'chaussée'); libre(t, a + e, 'chaussée'); }
for (let t = 103; t < 140; t += 0.25) for (let e = -3.5; e <= 3.51; e += 0.5) { libre(20 + e, t, 'entrée sud'); libre(t, -20 + e, 'entrée est'); }
// Trottoirs : bande libre de 1,4 m du côté des façades, d'un carrefour à l'autre
for (const a of C.rues) for (let j = 0; j < 5; j++) for (let t = -14.2; t <= 14.2; t += 0.2) for (const k of [-1, 1]) for (let e = 4.2; e <= 5.61; e += 0.2) { const c = -80 + 40 * j; libre(a + k * e, c + t, 'trottoir'); libre(c + t, a + k * e, 'trottoir'); }
// Grand-place : quatre accès jusqu'à la stèle, et un tour complet autour d'elle
for (let r = 2.6; r < 14.4; r += 0.2) for (let e = -1; e <= 1.01; e += 0.25) for (const [p, q] of [[r, e], [-r, e], [e, r], [e, -r]]) libre(p, q, 'accès à la stèle');
for (let a = 0; a < 6.28; a += 0.05) for (const r of [2.4, 3.2, 4, 4.8]) libre(S(a) * r, K(a) * r, 'tour de la stèle');

// Le sol suit le plan : route dure sur la chaussée, gazon ouvert aux herbes, rien hors de la ville
assert.strictEqual(HO.solVille(C.x + 20, C.z), 'rue'); assert.strictEqual(HO.solVille(C.x + 24.6, C.z), 'trottoir'); assert.strictEqual(HO.solVille(C.x + 5, C.z), 'place'); assert.strictEqual(HO.solVille(C.x + 80, C.z + 80), 'gare'); assert.strictEqual(HO.solVille(C.x - 33, C.z + 10), 'pelouse'); assert.strictEqual(HO.solVille(C.x + 160, C.z), null); assert.strictEqual(HO.routeVille(C.x + 160, C.z), undefined);
for (const l of site.lampes) assert(l.lx >= 0 && l.lx < 12 && l.ly >= 0 && l.ly < 16, 'lampe hors de la texture'); assert.strictEqual(new Set(site.lampes.map((l) => l.lx + ',' + l.ly)).size, site.lampes.length, 'deux lampes sur la même case');

// Bac à sable : tout casse, ce qui est porté tombe, la chaussée se creuse
const G = HO.newAdventure(I, null, true), casse = (s) => { for (let i = 0; i < 60 && !s.dead; i++) HO.breakSolid(G, s, 1, 0, 9, true); }, une = (k) => L.find((s) => s.kind === k && !s.dead);
for (const k of vus) { const s = une(k); if (!s) continue; casse(s); assert(s.dead, 'incassable : ' + k); }
const lampe = site.lampes.find((s) => !s.dead); casse(lampe); assert(lampe.dead, 'lampadaire incassable');
{ const f = L.filter((s) => s.kind === 'fronton'); for (const p of L.filter((s) => s.kind === 'pylone')) casse(p); assert(f.every((s) => s.dead), 'le fronton flotte sans ses jambes'); assert(L.filter((s) => s.kind === 'arceau').every((s) => s.dead), 'l’anneau flotte sans ses mâts'); }
{ const x = C.x + 20, z = C.z + 40, h = I.height(x, z); for (let i = 0; i < 6; i++) HO.dig(G, x, z, 4, 0.8, 0); assert(I.height(x, z) < h - 1.5, 'la chaussée ne se creuse pas'); }
console.log(`rues : ${L.length} meubles, ${vus.size} sortes, ${site.lampes.length} lampes, ${n} points de passage libres — OK`);
