// Qualité automatique devant des appareils simulés : combien de temps avant une image fluide, et où elle s'arrête.
require('../js/regie.js'); const HO = globalThis.HO, assert = require('assert');
// fixe = calcul par sommet et par appel, pix = par pixel (à pleine définition), poids = part de chaque niveau, cale = cadence imposée
function essai(o) {
  const R = HO.makeRegie(), s = { tier: o.tier, q: o.q || 0.85, auto: o.auto !== false }, K = { high: 1, mid: 0.45, low: 0.18 }; let T = 0, fluide = 0, chg = 0;
  while (T < (o.dure || 60)) { const ms = o.fixe * K[s.tier] + o.pix * K[s.tier] * s.q * s.q, dt = Math.max(o.cale || 1 / 60, ms / 1000); T += dt; const c = R.image(dt, s); if (c) { chg++; if (T < 40) fluide = T; Object.assign(s, c); } }
  return Object.assign(s, { fluide: +fluide.toFixed(1), chg, ms: o.fixe * K[s.tier] + o.pix * K[s.tier] * s.q * s.q });
}
let r = essai({ tier: 'mid', fixe: 5, pix: 10 }); assert(r.chg === 0, 'appareil rapide : rien ne change');
r = essai({ tier: 'mid', fixe: 100, pix: 900 }); assert(r.tier === 'low' && r.fluide < 12, 'téléphone à 3 images/s : ' + JSON.stringify(r)); const lent = r;
r = essai({ tier: 'mid', fixe: 20, pix: 3000 }); assert(r.tier === 'low' && r.q < 0.5, 'moins d’une image/s : ' + JSON.stringify(r));
r = essai({ tier: 'mid', fixe: 90, pix: 10 }); assert(r.tier === 'low' && r.q > 0.8, 'freiné par les triangles : le niveau baisse, pas la netteté : ' + JSON.stringify(r));
r = essai({ tier: 'mid', fixe: 5, pix: 100 }); assert(r.tier === 'mid' && r.q < 0.85 && r.ms < 25, 'freiné par les pixels : ' + JSON.stringify(r));
r = essai({ tier: 'mid', fixe: 2, pix: 2, cale: 1 / 30 }); assert(r.tier === 'mid' && r.q === 0.85, 'économie d’énergie à 30 images/s : ' + JSON.stringify(r));
r = essai({ tier: 'high', q: 1, fixe: 90, pix: 10, auto: false }); assert(r.tier === 'high', 'niveau choisi par le joueur : gardé');
{ const R = HO.makeRegie(), s = { tier: 'mid', q: 0.85, auto: true }; for (let i = 0; i < 400; i++) assert(!R.image(i % 90 === 50 ? 30 : 1 / 60, s), 'onglet caché : pas de baisse'); }
r = essai({ tier: 'mid', fixe: 20, pix: 9000 }); assert(r.tier === 'low', 'plusieurs secondes par image : ' + JSON.stringify(r));
console.log('OK', JSON.stringify(lent));
