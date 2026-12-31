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
// ---- Du premier lancement à la vitesse de croisière, sur des appareils simulés. note = milliards d'opérations par seconde ; un pixel en Maximum en coûte environ 5 000 (ordre de grandeur, aucun vrai appareil ici)
require('../js/options.js'); require('../js/puissance.js'); const GFX = () => new Function('return ' + require('fs').readFileSync(require('path').join(__dirname, '../js/main.js'), 'utf8').match(/const GFX = (\{[\s\S]*?\} \});/)[1].replace(/\};?$/, '}'))();
const AP = {
  iphone: { tel: true, puce: 'Apple GPU', maxTex: 16384, score: 1250, ecran: [430, 932], dpr: 3, js: 5 }, ipad: { tel: true, puce: 'Apple GPU', maxTex: 16384, score: 2900, ecran: [1032, 1376], dpr: 2, js: 4 }, ipad11: { tel: true, puce: 'Apple GPU', maxTex: 16384, score: 2900, ecran: [834, 1210], dpr: 2, js: 4 },
  vieux: { tel: true, puce: 'Apple GPU', maxTex: 8192, score: 230, ecran: [375, 667], dpr: 2, js: 12 }, android: { tel: true, puce: 'Adreno (TM) 610', modeste: true, mem: 4, maxTex: 8192, score: 150, ecran: [412, 915], dpr: 2.625, js: 15 }, pc: { tel: false, puce: 'ANGLE (NVIDIA GeForce RTX 3060)', mem: 8, maxTex: 16384, score: 7000, ecran: [1920, 1080], dpr: 1, js: 4 },
};
// o.score remplace la note pendant la partie (appareil chaud, économie d'énergie) ; hz = écran, eco = 30 images imposées
function vie(a, save, o) {
  o = o || {}; const app = {}, G = GFX(), [w, h] = a.ecran, v = [w, h, a.dpr], g = o.g || {}; const relit = () => HO.etalonner(app, G, save, a, v, 4, o.now || 1e12); let tier = relit(); const k0 = save.chute && save.gfx === 'auto' ? save.chute.n : 0, s = { tier, q: g.res || HO.depart(app, save.gfx, tier, ...v, { chute: k0 }), chg: 0, haut: 0, app, G }; s.q0 = s.q; s.tier0 = s.tier;
  const R = HO.makeRegie(), E = HO.makeEcran(), P = 1 / (o.eco ? 30 : o.hz || 60), px = (q) => w * h * HO.finesse(app, ...v, q) ** 2, cout = { low: 0.4, mid: 0.6, high: 1 }, b = app.tel ? HO.base(app, ...v) : 0; let T = 0, der = -1, tr = 0; s.px0 = px(s.q); s.traces = [];
  const gpu = () => px(s.q) * 5e3 * cout[s.tier] / 1e9 / (typeof o.score === 'function' ? o.score(T) : o.score || a.score); while (T < (o.dure || 180)) { const w0 = Math.max(a.js / 1000, gpu()), dt = Math.max(P, Math.ceil(w0 / P - 1e-6) * P); T += dt; const neuf = T - der > 0.4 ? (der = T, tr = Math.max(w0, gpu() + 0.002)) : 0; E.image(dt, tr, 0);
    const c = R.image(dt, { tier: s.tier, q: s.q, auto: save.gfx === 'auto', fixe: g.res !== undefined, cap: 0, travail: neuf, eco: E.eco, max: 1, min: b ? (s.tier === 'low' ? 0.75 : app.fort ? 1.2 : 0.9) / b : 0, depart: b ? Math.min(1, 1.275 / b) : 0, monte: save.gfx === 'auto' && s.tier !== 'high' && !app.modeste ? { low: 'mid', mid: 'high' }[s.tier] : '' }); if (c) { if (c.monte) { s.monte = c.monte; continue; } if (c.q > s.q) s.haut++; s.chg++; s.tier = c.tier; s.q = c.q; s.traces.push([Math.round(T), c.tier, +c.q.toFixed(2)]); } }
  s.px = px(s.q); s.ms = 1000 * Math.max(a.js / 1000, gpu()); s.eco = E.eco; s.hz = E.hz; s.g = HO.effectif(G[s.tier], s.tier, g, app); return s;
}
const AVANT = 548 * 1188; // pixels de la version d'avant sur l'iPhone 15 Pro Max, en Moyen
{ const r = vie(AP.iphone, { gfx: 'auto' }); assert(r.tier0 === 'high' && r.app.fort && r.px0 > 2.5 * AVANT, 'iPhone 15 Pro Max : nettement mieux dès le premier lancement ' + JSON.stringify([r.tier0, r.px0])); assert(r.tier === 'high' && r.px >= r.px0 && r.ms < 16.7, 'iPhone : tient ' + JSON.stringify(r.traces)); assert(r.g.veg[0] === 42000 && r.g.tex === 2048 && r.G.high.tex === 4096); assert(HO.effectif(r.G.high, 'high', { tex: 2, vue: 3 }, r.app).tex === 4096 && HO.effectif(r.G.high, 'high', { vue: 3 }, r.app).vue === 3400); }
{ const r = vie(AP.ipad, { gfx: 'auto' }); assert(r.tier0 === 'high' && r.px0 > 3.9e6 && r.g.tex === 4096, 'iPad Pro M5 : ' + JSON.stringify([r.tier0, r.px0, r.g.tex])); assert(r.px > 5.6e6 && r.ms < 16.7, 'iPad : monte jusqu’à la finesse de l’écran ' + JSON.stringify(r.traces)); assert(vie(AP.ipad11, { gfx: 'auto' }).px > 4e6); }
{ const f = (a, q) => { const app = {}; HO.etalonner(app, GFX(), { gfx: 'high' }, a, [...a.ecran, a.dpr], 4, 0); const k = HO.finesse(app, ...a.ecran, a.dpr, q); return a.ecran.map((c) => Math.round(c * k)).join('x'); }; assert.strictEqual(f(AP.iphone, 1), '1290x2796'); assert.strictEqual(f(AP.ipad, 1), '2064x2752'); assert.strictEqual(f({ ...AP.iphone, score: 0 }, 1), '1290x2796', 'même sans mesure'); assert.strictEqual(f(AP.vieux, 1), '563x1001'); }
{ const r = vie(AP.iphone, { gfx: 'high' }); assert(r.q0 === 1 && r.tier === 'high' && r.ms < 24, 'Maximum à la main : part de la finesse de l’écran ' + JSON.stringify(r.traces)); }
{ const r = vie({ ...AP.iphone, score: 400 }, { gfx: 'auto' }); assert(r.app.fort && r.ms < 24, 'mesuré au ralenti, et vraiment lent : redescend ' + JSON.stringify([r.ms, r.traces])); }
{ const r = vie(AP.iphone, { gfx: 'auto', plafond: { t: 'mid', d: 1e12 - 1e6 } }); assert(r.tier0 === 'mid'); } // js/main.js efface une fois ce plafond des anciennes règles
for (const n of ['vieux', 'android']) { const r = vie(AP[n], { gfx: 'auto' }), l = n === 'android'; assert(!r.app.fort && r.tier0 === (l ? 'low' : 'mid') && r.px0 <= w0(AP[n]) * 1.01, n + ' : la prudence d’avant ' + JSON.stringify([r.tier0, r.px0])); assert(HO.crans('high', {}, r.app).tex <= 1 && HO.crans('high', { tex: 2, vue: 3 }, r.app).tex === 2 && HO.crans('high', { vue: 3 }, r.app).vue === 3); }
function w0(a) { return a.ecran[0] * a.ecran[1] * (Math.min(a.dpr, 1.5) * 0.85) ** 2; }
{ const r = vie(AP.pc, { gfx: 'auto' }); assert(r.tier0 === 'high' && r.q0 === 1 && r.chg === 0, 'PC : rien ne change'); }
// Chaleur : la puce perd 45 % pendant deux minutes, puis les retrouve. On descend, on remonte, sans va-et-vient
{ const r = vie(AP.iphone, { gfx: 'auto' }, { dure: 900, score: (t) => (t > 120 && t < 240 ? 560 : 1250) }); assert(r.tier === 'high' && r.ms < 16.7 && r.chg < 16, 'chaleur : ' + JSON.stringify(r.traces)); }
// Une marge trompeuse (le travail mesuré est optimiste) : les essais s'espacent, puis s'arrêtent
{ const R = HO.makeRegie(), s = { tier: 'high', q: 0.7, auto: true, max: 1 }; let T = 0, n = 0; while (T < 3600) { const dt = s.q > 0.72 ? 1 / 45 : 1 / 60; T += dt; const c = R.image(dt, { ...s, travail: Math.random() < 0.04 ? 0.006 : 0 }); if (c) { n++; Object.assign(s, c); } } assert(n <= 12 && Math.abs(s.q - 0.7) < 0.01, 'pas d’oscillation : ' + n + ' ' + s.q); }
// Une image de 16,7 ms ne prouve pas la marge : sans mesure du travail, ou avec un travail de 15 ms, rien ne monte
for (const tr of [0, 0.015]) { const R = HO.makeRegie(); for (let i = 0; i < 6000; i++) assert(!R.image(1 / 60, { tier: 'mid', q: 0.6, auto: true, max: 1, monte: 'high', travail: i % 25 ? 0 : tr })); }
{ const r = vie({ ...AP.iphone, ecran: [390, 844], score: 1000, puce: 'Apple GPU', mem: 4 }, { gfx: 'auto' }); assert(!r.app.fort && r.tier === 'mid' && r.monte === 'high', 'puissant mais 4 Go : Moyen, et Maximum proposé si la marge est prouvée'); }
// Économie d'énergie : reconnue, et ce n'est pas de la lenteur. Écran à 120 Hz : rien ne descend, rien ne s'emballe
{ const r = vie(AP.iphone, { gfx: 'auto' }, { eco: true, dure: 60 }); assert(r.eco && r.chg === 0, 'économie d’énergie'); const l = vie(AP.iphone, { gfx: 'high' }, { score: 700, dure: 6 }); assert(!l.eco, 'lent à 30 images/s : ce n’est pas de l’économie'); const h = vie({ ...AP.iphone, score: 2400 }, { gfx: 'auto' }, { hz: 120, dure: 90 }); assert(h.hz === 120 && !h.eco && h.tier === 'high' && h.px >= h.px0 && h.ms < 8.4, '120 Hz : ' + JSON.stringify(h.traces)); }

// Le jeu avance au même pas à 30, 60, 120 ou 240 images/s : même course, même saut
{ for (const f of ['land', 'cite', 'arsenal', 'adv-core', 'powers', 'blindage', 'verrou', 'fauna', 'folk']) require(`../js/${f}.js`); const I = HO.makeIsland(), l = [30, 60, 120, 144, 240].map((hz) => { const G = HO.newAdventure(I, null, true), p = G.p, x = p.x, y = p.y, z = p.z, dt = 1 / hz, n = Math.max(1, Math.ceil(dt * 75)); let top = 0; for (let i = 0; i < hz * 3; i++) for (let k = 0; k < n; k++) { HO.stepAdventure(G, { mx: 1, mz: 0, run: true, cast: -1, jump: i === hz && !k, aim: { x: 0, y: 0, z: 9 } }, dt / n); top = Math.max(top, p.y - y); G.ev.length = 0; } return [Math.hypot(p.x - x, p.z - z), top]; }); for (const [d, s] of l) assert(Math.abs(d / l[1][0] - 1) < 0.01 && Math.abs(s / l[1][1] - 1) < 0.03, 'vitesse selon l’écran : ' + JSON.stringify(l)); }

// ---- La mesure elle-même : horloge à la milliseconde, puce qui se réveille lentement, onglet caché
(async () => {
  const mesure = async (note, o) => { o = o || {}; let T = 0, cache = false; const tir = (c, n) => { const k = o.reveil ? Math.min(1, 0.3 + T / 400) : 1, t = c * c * n * 120 / 1e6 / (note * k) + 0.7; const a = T; T += t; if (o.cache && T > o.cache) cache = true; const r = o.grain || 0.1; return Math.floor(T / r) * r - Math.floor(a / r) * r; }; const s = await HO.mesurer(tir, { now: () => T, visible: () => !cache, souffle: async () => { T += 1; } }); return { s, T }; };
  for (const n of [2, 60, 230, 1250, 2900, 12000]) for (const o of [{}, { grain: 1 }, { grain: 1, reveil: 1 }]) { const r = await mesure(n, o); assert(r.s > n * 0.78 && r.s < n * 1.25 && (n < 10 || r.T < 1400), `note ${n} lue ${r.s} en ${r.T} ms ${JSON.stringify(o)}`); }
  assert.strictEqual((await mesure(1250, { cache: 300 })).s, 0, 'page cachée : pas de note');
  assert.deepStrictEqual([0, 60, 300, 600, 1250, 2900].map(HO.classe), [-1, 0, 1, 2, 3, 4]);

  // ---- Page relancée faute de mémoire : toujours plus léger, jamais plus de trois crans, et la marque ne ment pas
  for (const [n, a, gfx] of [['iphone', AP.iphone, 'high'], ['iphone', AP.iphone, 'auto'], ['ipad', AP.ipad, 'high'], ['vieux', AP.vieux, 'mid'], ['android', AP.android, 'auto'], ['pc', AP.pc, 'high']]) {
    const save = { gfx }, G = GFX(), app = {}, v = [...a.ecran, a.dpr]; let tier; const pese = () => { tier = HO.etalonner(app, G, save, a, v, 4, 5e11); return HO.lourdeur(app, tier, HO.depart(app, save.gfx, tier, ...v, { chute: save.chute ? save.chute.n : 0 }), HO.effectif(G[tier], tier, {}, app), v, 4); }; let m = pese(); const l = [m];
    for (let i = 0; i < 5; i++) { HO.tomber(save, { m }, 5e11, pese); const k = pese(); assert(k < m * 0.9 || save.chute.n === 3, `${n} : plus léger après chaque arrêt ${l} ${k}`); m = k; l.push(m); } assert(save.chute.n === 3 && tier === 'low' && save.gfx === 'auto' && m < (n === 'pc' ? 560 : 480), `${n} ${l}`); if (n === 'iphone' && gfx === 'high') assert(l[0] < 1400 && l[0] > 1000, 'iPhone au maximum : ' + l);
    save.gfx = 'high'; delete save.chute; pese(); assert(tier === 'high' && app.fort === (n === 'iphone' || n === 'ipad'), 'le joueur peut réessayer');
  }
  const J = (d) => JSON.stringify({ d, m: 1 }); assert(HO.lireGarde(J(1e6), 1e6 + 1e5) && !HO.lireGarde(J(1e6), 1e6 + 2e5) && !HO.lireGarde('{', 1) && !HO.lireGarde(null, 1) && !HO.lireGarde('3', 1));

  // ---- Verdict du test
  const V = (o) => HO.verdict({ image: 16.7, js: 4, gpu: 8, eco: false, cap: 0, q: 1, tier: 'high', gfx: 'auto', fort: true, foule: 1, vue: 2, ...o });
  assert(/écran/.test(V({}).limite) && !V({}).regl); assert(V({ q: 0.7, gpu: 7 }).regl.res > 0.8); assert(V({ q: 0.7, gpu: 6, tier: 'mid' }).regl.gfx === 'high'); { const r = V({ image: 33.3, gpu: 28 }); assert(r.limite === 'carte graphique' && r.regl.res === 0.7, JSON.stringify(r)); } assert.deepStrictEqual(V({ image: 90, gpu: 88, q: 1 }).regl, { gfx: 'mid', res: 0.55 }); assert(V({ image: 30, js: 26, gpu: 12 }).limite === 'processeur' && V({ image: 30, js: 26, gpu: 12 }).regl.foule === 0 && V({ image: 30, js: 26, gpu: 12, foule: 0 }).regl.vue === 1);
  assert(/énergie/.test(V({ image: 33.3, eco: true }).limite) && !V({ image: 33.3, eco: true }).regl); assert(/choisie/.test(V({ image: 33.3, cap: 30 }).limite)); assert(V({ image: 200, gpu: 190, q: 0.5, tier: 'low' }).regl === null);
  console.log('OK', JSON.stringify(lent));
})().catch((e) => { console.error(e); process.exit(1); });
