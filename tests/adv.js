// Un robot joue l'aventure du début à la fin : node tests/adv.js
const assert = require('assert'); require('../js/land.js'); require('../js/arsenal.js'); require('../js/adv-core.js'); require('../js/powers.js');
require('../js/blindage.js');
const HO = globalThis.HO, I = HO.makeIsland(), hyp = Math.hypot, dt = 1 / 60;
console.log(`Île : ${I.solids.length} obstacles, ${I.shards.length} éclats`);
for (const r of HO.ROADS) for (let i = 0; i < r.length - 1; i++) for (let t = 0; t <= 1; t += 0.05) { const x = r[i][0] + (r[i + 1][0] - r[i][0]) * t, z = r[i][1] + (r[i + 1][1] - r[i][1]) * t; assert(I.inside(x, z) && I.height(x, z) > I.WATER, 'chemin noyé'); assert(I.slope(x, z) < 1, 'chemin trop raide'); }

function play(seed, blinde) { // blinde : le robot garde l'armure dès qu'elle est disponible
  let s = seed; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const G = HO.newAdventure(I), p = G.p, st = { deaths: 0, falls: 0, hurt: 0 }, seen = {};
  const tick = (o) => { HO.stepAdventure(G, Object.assign({ mx: 0, mz: 0, run: true, suit: !!blinde && !p.arm.on && !p.arm.cd }, o), dt); for (const e of G.ev) { if (e[0] === 'dead') st.deaths++; if (e[0] === 'fell') st.falls++; if (e[0] === 'hurt') st.hurt++; if (e[0] === 'encaisse') st.pare = (st.pare || 0) + 1; if (e[0] === 'brise') st.brise = (st.brise || 0) + 1; if (e[0] === 'boss') st.boss = G.t; if (e[0] === 'say' && /Phare/.test(e[1])) st.duel = G.t - st.boss; seen[e[0]] = 1; } G.ev.length = 0; assert(Number.isFinite(p.x + p.y + p.z), 'position invalide'); assert(G.t < 1500, 'le robot est bloqué : ' + JSON.stringify([HO.advGoal(G).text, p.x, p.y, p.z])); };
  const dir = (x, z) => { const d = hyp(x - p.x, z - p.z) || 1; return { mx: (x - p.x) / d, mz: (z - p.z) / d }; };
  let cool = 0; const fight = (r) => { // frappe ce qui est proche, saute les ondes
    cool -= dt; const w = G.waves.some((w) => { const d = hyp(p.x - w.x, p.z - w.z) - w.r; return d > 0 && d < 2.6; }); let f = null, b = r; for (const q of G.foes) { const d = hyp(q.x - p.x, q.z - p.z); if (q.hp > 0 && d < b) { b = d; f = q; } }
    if (!f) return null; const hit = b - f.r < 2.1 && cool <= 0; if (hit) cool = 0.42; const wait = f.kind === 'boss' && f.st !== 'rest' && b < 5.5, o = dir(f.x, f.z), k = wait ? -0.6 : b - f.r < 1.2 ? 0 : 1; return { mx: o.mx * k, mz: o.mz * k, atk: hit, jump: w && p.ground }; };
  const go = (x, z, r) => { let n = 0, stuck = 0, lx = p.x, lz = p.z; while (hyp(x - p.x, z - p.z) > (r || 1)) { const o = fight(7) || dir(x, z); if (n++ % 60 === 59) { stuck = hyp(p.x - lx, p.z - lz) < 1 ? 40 : 0; lx = p.x; lz = p.z; } if (stuck-- > 0) { const a = 1.2; tick({ mx: o.mx * Math.cos(a) - o.mz * Math.sin(a), mz: o.mx * Math.sin(a) + o.mz * Math.cos(a), jump: stuck === 30 }); } else tick(o); } };
  // Itinéraire par les chemins
  const N = {}, key = (a) => a[0] + ',' + a[1]; for (const r of HO.ROADS) r.forEach((a, i) => { N[key(a)] = N[key(a)] || { a, to: [] }; if (i) { N[key(a)].to.push(key(r[i - 1])); N[key(r[i - 1])].to.push(key(a)); } });
  const travel = (x, z) => { const near = (x, z) => Object.keys(N).sort((a, b) => hyp(N[a].a[0] - x, N[a].a[1] - z) - hyp(N[b].a[0] - x, N[b].a[1] - z))[0], A = near(p.x, p.z), B = near(x, z), prev = { [A]: null }, Q = [A]; while (Q.length) { const k = Q.shift(); for (const t of N[k].to) if (!(t in prev)) { prev[t] = k; Q.push(t); } } const path = []; for (let k = B; k; k = prev[k]) path.unshift(N[k].a); const d = st.deaths; for (const a of path.slice(0, -1)) { go(a[0], a[1], 3); if (st.deaths > d) return travel(x, z); } go(x, z, 2.2); if (st.deaths > d) return travel(x, z); };
  const use = (id) => { for (let i = 0; i < 30; i++) tick({}); const a = HO.advAction(G); assert(a && a.id === id, `action attendue ${id}, obtenue ${a && a.id}`); tick({ act: true }); };
  const mark = (t) => console.log(`  ${(G.t / 60).toFixed(1)} min  ${t}`);

  go(I.npc.x, I.npc.z, 2); use('npc'); travel(-60, 6); use('altar'); while (G.puzzle.state === 'show') tick({});
  for (const k of G.puzzle.seq.slice()) { const m = I.stones[k], c = [m.x * 0.8 + I.altar.x * 0.2, m.z * 0.8 + I.altar.z * 0.2]; const from = Math.atan2(p.z - I.altar.z, p.x - I.altar.x), to = Math.atan2(m.z - I.altar.z, m.x - I.altar.x); const da = Math.atan2(Math.sin(to - from), Math.cos(to - from)); for (let i = 1; i <= 6; i++) go(I.altar.x + Math.cos(from + da * i / 6) * 4.6, I.altar.z + Math.sin(from + da * i / 6) * 4.6, 0.7); go(c[0], c[1], 1); use('rune'); }
  assert.equal(G.puzzle.state, 'won'); go(I.altar.x, I.altar.z, 1.9); use('heart'); mark('énigme des runes résolue');
  travel(62, 2); while (!HO.heartFree(G, 'poste')) tick(fight(40) || dir(62, 2)); go(62, 2, 1.8); use('heart'); mark('sentinelles vaincues');
  travel(64, 56);
  const hop = () => { go(72, 63.5, 1); for (const s of I.isles) { let n = 0; const y0 = p.y; while (!(p.ground && p.on === s)) { const o = dir(s.x, s.z), here = p.on, d = hyp(s.x - p.x, s.z - p.z); const rim = here ? hyp(p.x - here.x, p.z - here.z) > here.r - 0.5 : !I.inside(p.x + o.mx * 0.9, p.z + o.mz * 0.9); tick({ mx: d < 0.6 ? 0 : o.mx, mz: d < 0.6 ? 0 : o.mz, jump: (p.ground && rim) || (!p.ground && p.jumps === 1 && p.vy < 0.5 && d > s.r * 0.5) }); if (p.y < -20 || ++n > 900) { while (!p.ground) tick({}); return false; } } } return true; };
  let tries = 0; while (!hop()) assert(++tries < 12, 'îlots infranchissables'); go(I.hearts[2].x, I.hearts[2].z, 1.5); use('heart'); mark(`îlots franchis (${tries} chute(s))`);
  p.x = 64; p.z = 56; p.y = 8; go(I.npc.x, I.npc.z, 2); use('npc'); travel(0, -40); go(I.shrine.x, I.shrine.z + 2.2, 1); use('shrine'); mark('cœurs posés');
  let n = 0; while (!G.q.boss) { tick(fight(60) || dir(0, -60)); assert(++n < 60 * 400, 'boss invincible'); } mark('Gardien vaincu');
  go(I.gate.x, I.gate.z + 1, 2.2); use('gate'); assert(G.q.done && seen.end); mark(`fin — ${st.hurt} blessures, ${st.deaths} mort(s), ${G.shards.size} éclats, Gardien en ${st.duel.toFixed(0)} s${blinde ? `, ${st.pare || 0} coup(s) encaissé(s), ${st.brise || 0} rupture(s)` : ''}`);
  const again = HO.newAdventure(I, JSON.parse(JSON.stringify(HO.packAdventure(G)))); assert(again.q.done && again.shards.size === G.shards.size, 'sauvegarde');
}
for (const s of [7, 1234, 98765]) { console.log('Partie', s); play(s); play(s, true); } console.log('OK');
