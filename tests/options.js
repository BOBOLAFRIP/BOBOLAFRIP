// Options : mélange niveau + choix du joueur, bornes, vieilles sauvegardes, limite d'images par seconde et qualité automatique.
require('../js/options.js'); require('../js/regie.js'); const HO = globalThis.HO, assert = require('assert'), fs = require('fs'), path = require('path'), src = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const PC = { tel: false, mem: 8, maxTex: 16384 }, TEL = { tel: true, mem: 4, maxTex: 8192 }, VIEUX = { tel: true, mem: 2, maxTex: 4096 };
const GFX = new Function('return ' + src('js/main.js').match(/const GFX = (\{[\s\S]*?\} \});/)[1].replace(/\};?$/, '}'))();

// ---- Sans choix, un niveau reste exactement ce qu'il était
for (const [k, gl] of [['low', 0], ['mid', 0.25], ['high', 0.5]]) {
  const g = GFX[k], e = HO.effectif(g, k, {}, PC); for (const c in g) if (c !== 'brume') assert.deepStrictEqual(e[c], g[c], `${k}.${c}`);
  assert.strictEqual(e.eau, g.miroir, k + ' miroir'); assert.strictEqual(e.vol, g.pas, k + ' pas'); assert.strictEqual(e.brume, gl || 0.25, k + ' brume'); assert.strictEqual(e.veg[0], g.herbe, k + ' herbe'); assert.strictEqual(e.veg[1], { low: 24, mid: 34, high: 44 }[k]); assert.strictEqual(e.veg[2], { low: 2, mid: 3, high: 4 }[k]);
  assert(Math.abs(e.veg[3] - Math.max(1.1, Math.min(2.4, g.herbe / 12000))) < 0.01 && Math.abs(e.veg[4] - Math.min(g.pres * 0.62, 72)) < 0.7, k + ' plantes'); assert.strictEqual(e.demi, 62); assert.strictEqual(e.pasO, 1);
}
assert.strictEqual(HO.effectif(GFX.high, 'high', {}, TEL).tex, 2048, 'téléphone en Maximum : 2048'); assert.strictEqual(HO.effectif(GFX.mid, 'mid', {}, TEL).veg[0], 12000); assert.strictEqual(HO.effectif(GFX.low, 'low', {}, TEL).rayons, 0); assert.strictEqual(HO.effectif(GFX.low, 'low', {}, PC).rayons, 1);

// ---- Un choix ne change que sa part, et les champs d'où les autres fichiers déduisent leurs modèles ne bougent jamais
for (const t of ['low', 'mid', 'high']) for (const k in HO.CRANS) for (let i = 0; i < HO.CRANS[k].length; i++) {
  const b = HO.effectif(GFX[t], t, {}, PC), e = HO.effectif(GFX[t], t, HO.choisir(t, {}, k, i, PC), PC), sien = Object.keys(HO.CRANS[k][i]); assert.deepStrictEqual(e[sien[0]], HO.CRANS[k][i][sien[0]]); for (const c in b) if (!sien.includes(c)) assert.deepStrictEqual(e[c], b[c], `${t} ${k} touche ${c}`); for (const c of ['name', 'miroir', 'pas', 'herbe', 'msaa']) assert.strictEqual(e[c], GFX[t][c]);
}
{ let g = HO.choisir('mid', {}, 'ombres', 3, PC); assert.deepStrictEqual(g, { ombres: 3 }); g = HO.choisir('mid', g, 'rt', 0, PC); assert.deepStrictEqual(g, { ombres: 3, rt: 0 }); g = HO.choisir('mid', g, 'ombres', 2, PC); assert.deepStrictEqual(g, { rt: 0 }, 'revenir au cran du niveau efface le choix'); g = HO.choisir('mid', g, 'res', 1, PC); assert.strictEqual(g.res, 1, 'la définition choisie reste imposée'); assert.strictEqual(HO.crans('low', g, PC).rt, 0); assert.strictEqual(HO.crans('high', g, PC).ombres, 3); }

// ---- Aucun réglage ne met un téléphone à genoux
assert.strictEqual(HO.effectif(GFX.high, 'high', { tex: 2, vue: 3 }, TEL).tex, 2048); assert.strictEqual(HO.crans('high', { vue: 3 }, TEL).vue, 2); assert.strictEqual(HO.effectif(GFX.mid, 'mid', { tex: 2 }, VIEUX).tex, 1024); assert.strictEqual(HO.effectif(GFX.high, 'high', { tex: 2 }, { tel: false, mem: 8, maxTex: 1024 }).tex, 2048); assert.strictEqual(HO.effectif(GFX.high, 'high', { tex: 2 }, PC).tex, 4096);

// ---- Sauvegardes : vieilles, vides, abîmées
const O = HO.OPT, neuf = JSON.stringify(O); for (const s of [undefined, {}, { gfx: 'mid' }, { gfx: 'high', opt: null }, { opt: 3 }, { opt: [] }, { opt: 'x' }]) { HO.lireOptions(s); assert.strictEqual(JSON.stringify(O), neuf, 'valeurs d’origine : ' + JSON.stringify(s)); } assert.deepStrictEqual(HO.ecrireOptions(), {});
HO.lireOptions({ opt: { foule: 99, son: { general: -4, effets: 'fort', musique: 7, pirate: 1 }, verrou: 'non', g: { res: 40, tex: 12, ombres: -3, rt: 'x', vue: null, veg: NaN, brume: 1.4, inconnu: 5 }, perso: { b: 'ultra', g: { rt: 1 } }, autoq: 0, cadence: 17, fov: 900, secousse: -1, sens: Infinity, boutons: 50, calme: 'oui', intrus: 1 } });
assert.deepStrictEqual(JSON.parse(JSON.stringify(O)), { foule: 2, son: { general: 0, effets: 1, ambiance: 1, musique: 1 }, verrou: true, g: { res: 1.25, tex: 2, ombres: 0, brume: 1 }, perso: null, autoq: true, cadence: 0, compteur: false, fov: 20, secousse: 0, sens: 1, inverse: false, boutons: 1.25, calme: null });
{ const o = { foule: 0, son: { general: 0.5, effets: 0.25, ambiance: 0, musique: 0.1 }, verrou: false, g: { res: 0.7, rt: 2 }, perso: { b: 'auto', g: { rt: 2 } }, autoq: false, cadence: 30, compteur: true, fov: -5, secousse: 0.5, sens: 0.6, inverse: true, boutons: 0.9, calme: true }; HO.lireOptions({ opt: o }); const e = HO.ecrireOptions(); assert.deepStrictEqual(e, o, 'aller et retour'); HO.lireOptions({ opt: JSON.parse(JSON.stringify(e)) }); assert.deepStrictEqual(HO.ecrireOptions(), o); e.g.rt = 0; assert.strictEqual(O.g.rt, 2, 'la sauvegarde est une copie'); }
HO.defautOptions('g', 'perso', 'son', 'foule'); assert(O.foule === 1 && O.son.musique === 0.6 && !O.perso && !Object.keys(O.g).length && O.cadence === 30); O.son.effets = 0; HO.defautOptions('son'); assert.strictEqual(O.son.effets, 1, 'les valeurs d’origine ne sont pas partagées'); HO.lireOptions({});

// ---- Limite d'images par seconde : la moyenne tient, aucune image sautée quand l'écran va déjà à cette vitesse
const rythme = (ecran, ips, dure = 20) => { const c = HO.makeCadence(), l = []; let t = 0, gigue = 1, der = 0; while (t < dure * 1000) { t += 1000 / ecran; gigue = (gigue * 16807) % 2147483647; const now = t + (gigue / 2147483647 - 0.5) * 0.6; if (c(now, ips)) { l.push(now - der); der = now; } } return { ips: l.length / dure, max: Math.max(...l.slice(5)) }; };
for (const [e, i, a, b, m] of [[60, 0, 59, 61, 18], [60, 60, 59, 60.5, 34.5], [60, 30, 29.5, 30.5, 34.5], [59.94, 60, 59, 60.5, 18], [120, 60, 59, 61, 18], [120, 30, 29, 31, 35], [144, 60, 58, 61, 22], [144, 30, 29, 31, 36], [90, 30, 29, 31, 35], [90, 60, 58, 61, 23], [75, 60, 58, 61, 28], [40, 60, 39, 41, 26], [240, 30, 29, 31, 38]]) { const r = rythme(e, i); assert(r.ips >= a && r.ips <= b && r.max < m, `écran ${e} Hz, limite ${i} : ${JSON.stringify(r)}`); }

// ---- Qualité automatique : la limite n'est pas de la lenteur, les choix du joueur ne bougent pas
function essai(o) { const R = HO.makeRegie(), s = { tier: o.tier || 'mid', q: o.q || 0.85, auto: o.auto !== false, fixe: !!o.fixe, cap: o.cap ? 1 / o.cap : 0 }, K = { high: 1, mid: 0.45, low: 0.18 }; let T = 0, chg = 0; while (T < 90) { const ms = (o.fixeMs + o.pix * s.q * s.q) * K[s.tier], pas = o.cap ? Math.max(1000 / o.cap, Math.ceil(ms / (1000 / 60)) * 1000 / 60) : ms, dt = Math.max(1 / 60, pas / 1000) + (o.gigue ? Math.sin(T * 99) * 0.002 : 0); T += dt; const c = R.image(dt, s); if (c) { chg++; Object.assign(s, c); } } return Object.assign(s, { chg }); }
let r = essai({ fixeMs: 10, pix: 10, cap: 30 }); assert.strictEqual(r.chg, 0, 'limite à 30 : rien ne baisse'); r = essai({ fixeMs: 10, pix: 10, cap: 30, gigue: 1 }); assert.strictEqual(r.chg, 0, 'limite à 30 avec gigue'); r = essai({ fixeMs: 10, pix: 10, cap: 60, gigue: 1 }); assert.strictEqual(r.chg, 0, 'limite à 60');
r = essai({ fixeMs: 60, pix: 160, cap: 30 }); assert(r.q < 0.85 || r.tier === 'low', 'vraiment lent malgré la limite : ' + JSON.stringify(r));
r = essai({ fixeMs: 20, pix: 100, fixe: true, q: 1 }); assert(r.q === 1 && r.tier === 'low', 'définition choisie : seul le niveau baisse : ' + JSON.stringify(r)); r = essai({ fixeMs: 20, pix: 300, fixe: true, q: 1.25, auto: false }); assert(r.q === 1.25 && r.tier === 'mid' && r.chg === 0, 'tout est choisi : rien ne bouge'); r = essai({ fixeMs: 100, pix: 9000, fixe: true, q: 1 }); assert(r.q === 1 && r.tier === 'low');

// ---- Le panneau : chaque réglage déclaré existe, chaque cran a son nom
{ const p = src('js/reglages.js'); for (const k in HO.CRANS) { const m = new RegExp(`k: '${k}'[^\\n]*?ch: \\[([^\\]]*)\\]`).exec(p); assert(m && m[1].split(',').length === HO.CRANS[k].length, 'crans nommés : ' + k); } for (const m of p.matchAll(/\{ o: '(\w+)'/g)) assert(m[1] in O, 'option connue : ' + m[1]); assert(!/—/.test(p)); }
console.log('OK');
