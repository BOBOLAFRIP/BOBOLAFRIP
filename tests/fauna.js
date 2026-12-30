// Faune : peuple les biomes, promène, effraie, bouscule et caresse les animaux sans affichage : node tests/fauna.js
const assert = require('assert'); require('../js/land.js'); require('../js/arsenal.js'); require('../js/adv-core.js'); require('../js/powers.js'); require('../js/fauna.js');
const HO = globalThis.HO, I = HO.makeIsland(), dt = 1 / 60; let s = 7; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const still = { mx: 0, mz: 0, cast: -1 }, seen = {}, evs = {}; let cost = 0, steps = 0;
const check = (G) => { const F = G.fauna; assert(F.list.length <= HO.FAUNA_SLOTS && F.list.length + F.free.length === HO.FAUNA_SLOTS, 'places perdues'); assert(new Set(F.list.map((a) => a.slot)).size === F.list.length, 'place partagée'); for (const a of F.list) { assert(Number.isFinite(a.x + a.y + a.z + a.a + a.v + a.ph + a.tum + a.pitch + a.roll), `${a.sp} ${a.st} : valeurs folles`); seen[a.sp] = seen[a.sp] || {}; seen[a.sp][a.st] = 1; } for (const e of F.ev) evs[e[0]] = (evs[e[0]] || 0) + 1; F.ev.length = 0; };
const run = (G, n, inp, each) => { for (let i = 0; i < n; i++) { HO.stepAdventure(G, Object.assign({}, still, inp), dt); G.ev.length = 0; const t = process.hrtime.bigint(); HO.stepFauna(G, dt); cost += Number(process.hrtime.bigint() - t) / 1e6; steps++; check(G); if (each) each(i); } };
// Camp : paisible, personne ne s'agite au départ
let G = HO.newAdventure(I, {}); HO.faunaMax(G, 26); run(G, 60, {}); let F = G.fauna; console.log('camp', F.list.map((a) => a.sp).join(' ')); assert(F.list.length > 12); assert(!F.list.some((a) => a.st === 'fuite'), 'on fuit dès le départ');
const bad = {}; run(G, 60 * 90, {}, () => { for (const a of F.list) { const sp = HO.SPECIES[a.sp]; if (sp.kind === 'sol' && a.st !== 'ko') { const h = I.height(a.x, a.z); if (h < 1.2 - sp.wade - 0.3 && I.wet(a.x, a.z)) bad[a.sp] = (bad[a.sp] || 0) + 1; if (h < -100) bad.vide = 1; } } }); console.log('noyades', bad); assert(!Object.keys(bad).length, 'animal dans l’eau ou le vide');
// Chaque biome a ses habitants, et rien n'apparaît sous le nez du joueur
for (const site of I.sites) { HO.travel(G, site.id); run(G, 60 * 12, {}); }
{ G = HO.newAdventure(I, {}, false); F = null; run(G, 30, {}); F = G.fauna; const old = new Set(F.list); let pops = 0; run(G, 60 * 40, { mx: 0.3, mz: 1, run: true }, (i) => { for (const a of F.list) if (!old.has(a)) { old.add(a); if (Math.hypot(a.x - G.p.x, a.z - G.p.z) < 55 && a.y < 25) pops++; } }); assert(pops === 0, `${pops} apparitions en vue`); }
const kinds = Object.keys(seen).sort(); console.log(kinds.length, 'espèces :', kinds.map((k) => `${k}[${Object.keys(seen[k]).join(',')}]`).join(' ')); assert(kinds.length >= 18);
// Peur, chute, relevé
G = HO.newAdventure(I, {}, true); HO.faunaMax(G, 26); run(G, 30, {}); F = G.fauna; const d = F.list.find((a) => a.sp === 'cerf'), d0 = Math.hypot(d.x - G.p.x, d.z - G.p.z); HO.scare(G, d.x - 3, d.z, 10); assert(d.st === 'fuite'); const x0 = d.x, z0 = d.z; run(G, 120, {}); assert(Math.hypot(d.x - x0, d.z - z0) > 9, 'fuite trop courte'); void d0;
HO.knockBeast(G, d, 1, 0, 8, 1); assert(d.st === 'ko'); run(G, 240, {}); assert(d.st !== 'ko' && d.st !== 'debout', 'ne se relève pas'); const n0 = F.list.length; HO.blast(G, d.x, d.y + 0.5, d.z, 6, 30, { dig: 1 }); run(G, 120, {}); assert(!F.list.includes(d) && evs.lueur, 'pas dissous'); void n0;
// Le sol s'ouvre dessous : il tombe, sans planter
const c = F.list.find((a) => HO.SPECIES[a.sp].kind === 'sol'); HO.dig(G, c.x, c.z, 5, 40, 0); run(G, 400, {});
// Caresse
G = HO.newAdventure(I, {}); run(G, 30, {}); F = G.fauna; const r = F.list.find((a) => a.sp === 'renard') || F.list.find((a) => HO.SPECIES[a.sp].pet); Object.assign(G.p, { x: r.x + 1, z: r.z, y: r.y, speed: 0 }); r.st = 'idle'; r.t = 9; r.trust = 1; const q = HO.advAction(G) || HO.petAction(G); assert(q && q.id === 'pet', 'pas de caresse'); assert(HO.petAction(G).name === 'Caresser');
// Tempête de pouvoirs : rien ne casse
G = HO.newAdventure(I, null, true); HO.faunaMax(G, 40); run(G, 30, {}); F = G.fauna; for (let k = 0; k < 24; k++) { const a = F.list[k % F.list.length]; run(G, 90, { cast: k, aim: { x: a.x, y: a.y, z: a.z }, beam: true }); }
console.log('évènements', evs, 'coût', (cost / steps).toFixed(3), 'ms par pas'); console.log('OK');
