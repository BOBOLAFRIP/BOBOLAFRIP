// Vérifie circuits et équilibrage sans navigateur : node tests/sim.js
const assert = require('assert');
require('../js/data.js'); require('../js/track.js'); require('../js/physics.js');
const HO = globalThis.HO, fmt = (t) => t.toFixed(1).padStart(6);

for (const def of HO.TRACKS) {
  const tr = HO.buildTrack(def), kmax = Math.max(...tr.K.map(Math.abs));
  // Deux portions éloignées ne doivent se croiser qu'avec de la hauteur entre elles
  let clear = 1e9;
  for (let i = 0; i < tr.N; i += 2) for (let j = i + 2; j < tr.N; j += 2) {
    if (Math.min(j - i, tr.N - j + i) * tr.step < 90) continue;
    const h = Math.hypot(tr.C[i][0] - tr.C[j][0], tr.C[i][2] - tr.C[j][2]), v = Math.abs(tr.C[i][1] - tr.C[j][1]);
    if (h < 30) { clear = Math.min(clear, v); }
  }
  console.log(`\n${def.name}: ${tr.L.toFixed(0)} m, rayon mini ${(1 / kmax).toFixed(0)} m, ${tr.pads.length} accélérateurs, passage sous pont ${clear > 1e8 ? '-' : clear.toFixed(0) + ' m'}`);
  assert(1 / kmax > 30, 'virage trop serré'); assert(clear > 14, 'la route se croise'); assert(tr.pads.length >= 2);

  for (const level of HO.LEVELS) {
    // Un « joueur » robot correct mais sans élastique, pour situer la difficulté
    const race = HO.newRace(tr, HO.specOf(HO.CARS[0], {}), level), me = race.cars[0];
    me.line = { bias: 1, phase: 2, nerve: 1.0, save: 0.5 };
    let hits = 0;
    while (race.cars.some((c) => !c.finish) && race.time < 400) {
      HO.stepRace(race, HO.think(me, race.cars, tr, race.time), 1 / 120, 0.4);
      for (const c of race.cars) { assert(Number.isFinite(c.dist + c.d + c.v), 'valeur invalide'); assert(Math.abs(c.d) < tr.W + 1.5); if (c.hit > 0.95) hits++; }
    }
    assert(race.cars.every((c) => c.finish), 'une voiture ne finit pas');
    console.log(' ', level.name.padEnd(7), race.order.map((c) => c.name.slice(0, 4) + fmt(c.finish)).join(' '), '| meilleur tour', fmt(me.best), '| gros chocs', hits);
  }
}

// Un humain au clavier : touches tout ou rien, 0,15 s de réaction, freinage tardif, drift et nitro parfois
console.log('\nJoueur au clavier (Comète de base)');
for (const def of HO.TRACKS) for (const level of HO.LEVELS) {
  const tr = HO.buildTrack(def), race = HO.newRace(tr, HO.specOf(HO.CARS[0], {}), level), me = race.cars[0], lag = [];
  let walls = 0, was = false, held = 0;
  while (!me.finish && race.time < 400) {
    const L = 14 + me.v * 0.5, k = tr.curv(me.s + L), course = me.psi + Math.atan2(me.side, Math.max(5, me.v)) + me.steer * 0.12; // il anticipe un peu
    const e = Math.atan2(HO.clamp(k * 500, -5, 5) - me.d, L) - course + k * me.v * 0.32;
    held = Math.abs(e) > 0.09 ? Math.sign(e) : Math.abs(e) < 0.04 ? 0 : held;
    const near = Math.abs(tr.curv(me.s + 45)), i = { steer: held, brake: near > 0.0105 && me.v > 66, gas: true, drift: near > 0.0105 && me.v > 45, nitro: me.nitro > 0.3 && near < 0.004 };
    lag.push(i); HO.stepRace(race, lag.length > 18 ? lag.shift() : { steer: 0, gas: true }, 1 / 120, 0.4);
    if (me.scrape > 0.9 && !was) walls++; was = me.scrape > 0;
  }
  console.log(' ', def.name.padEnd(18), level.name.padEnd(7), fmt(me.finish), 'place', race.order.indexOf(me) + 1, '| barrières touchées', walls, '| drift', me.driftTotal.toFixed(0));
  assert(me.finish, 'le joueur ne finit pas');
}
console.log('\nOK');
