// Économies par image : mêmes résultats qu'avant, même jeu à 60, 90 et 120 images par seconde : node tests/frugal.js
const assert = require('assert'), path = require('path'), R = path.join(__dirname, '..'); global.window = global; const dit = console.warn; console.warn = () => {}; global.THREE = require(R + '/vendor/three.min.js'); console.warn = dit; global.HO = {};
for (const f of ['options', 'land', 'cite', 'arsenal', 'adv-core', 'rues', 'powers', 'blindage', 'verrou', 'fauna', 'folk', 'trafic', 'voyageurs', 'geo', 'frugal', 'voyage']) require(`${R}/js/${f}.js`);
const HO = global.HO, T3 = global.THREE; let s = 7; const graine = (n) => { s = n; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }; graine(7);

// Distances : la racine simple donne la même valeur que Math.hypot, au dernier chiffre près
for (let i = 0; i < 2000; i++) { const a = (Math.random() - 0.5) * 2000, b = (Math.random() - 0.5) * 2000, c = (Math.random() - 0.5) * 90; assert(Math.abs(HO.hyp(a, b) - Math.hypot(a, b)) < 1e-9 && Math.abs(HO.hyp(a, b, c) - Math.hypot(a, b, c)) < 1e-9); }

// Sol préparé d'avance : exactement le même sol
{ const A = HO.makeIsland(), B = HO.makeIsland(); let k = 0; for (let i = 0; i < 300; i++) A.devance(-300 + i * 2, 120, 4); for (let i = 0; i < 4000; i++) { const x = -300 + Math.random() * 600, z = 40 + Math.random() * 160; if (A.height(x, z) !== B.height(x, z) || A.wet(x, z) !== B.wet(x, z)) k++; } assert(!k, `${k} hauteurs changées par la préparation`); }

// Le pas de calcul suit l'écran : saut, course et distance identiques à 60, 90 et 120 images par seconde (mêmes tranches que js/main.js)
{ const res = {}; for (const hz of [60, 90, 120]) {
  graine(11); const I = HO.makeIsland(), G = HO.newAdventure(I, null, true), p = G.p, dt = 1 / hz, n = Math.ceil(dt * 75), va = (inp, t) => { let haut = -1e9; for (let i = 0; i < Math.round(t * hz); i++) for (let j = 0; j < n; j++) { HO.stepAdventure(G, inp, dt / n); inp.jump = false; G.ev.length = 0; haut = Math.max(haut, p.y); } return haut; };
  va({ mx: 0, mz: 0, cast: -1 }, 1); const y0 = p.y, haut = va({ mx: 0, mz: 0, cast: -1, jump: true }, 1.2) - y0; const x0 = p.x, z0 = p.z; va({ mx: 0, mz: -1, run: true, cast: -1 }, 1.5); res[hz] = [haut, Math.hypot(p.x - x0, p.z - z0)]; }
  for (const hz of [90, 120]) { assert(Math.abs(res[hz][0] / res[60][0] - 1) < 0.02, `saut à ${hz} : ${res[hz][0]} contre ${res[60][0]}`); assert(Math.abs(res[hz][1] / res[60][1] - 1) < 0.03, `course à ${hz} : ${res[hz][1]} contre ${res[60][1]}`); }
  console.log('Saut', Object.values(res).map((r) => r[0].toFixed(3)).join(' / '), 'm ; course', Object.values(res).map((r) => r[1].toFixed(2)).join(' / '), 'm (60 / 90 / 120)'); }

// Horloge arrondie à la milliseconde : le rythme retrouvé tremble dix fois moins, et le temps total reste juste
for (const hz of [60, 90, 120]) { const L = HO.lisseur(); let av = 0, tot = 0, a = 0, b = 0, n = 0; for (let i = 1; i < 1200; i++) { const t = Math.round(i / hz * 1000) / 1000, raw = t - av; av = t; const d = L(raw); tot += d; if (i > 200) { a = Math.max(a, Math.abs(raw - 1 / hz)); b = Math.max(b, Math.abs(d - 1 / hz)); n++; } } assert(b < 0.0002, `${hz} : écart ${b}`); assert(Math.abs(tot - av) < 0.004, `${hz} : dérive ${tot - av}`); }
{ const L = HO.lisseur(); for (let i = 0; i < 100; i++) L(1 / 60); assert.strictEqual(L(0.25), 0.25); let t = 0; for (let i = 0; i < 200; i++) t = L(1 / 30); assert(Math.abs(t - 1 / 30) < 1e-4, 'passage à 30 images par seconde'); for (let i = 0; i < 200; i++) t = L(1 / 120); assert(Math.abs(t - 1 / 120) < 1e-4, 'passage à 120'); }

// Matrices : la passe unique rend les mêmes places que three.js, y compris un objet caché qui se montre
{ const monte = () => { const S = new T3.Scene(), g = new T3.Group(), b = new T3.Object3D(), m = new T3.Mesh(), i = new T3.InstancedMesh(new T3.BoxGeometry(), new T3.MeshBasicMaterial(), 2), f = HO.fige(new T3.Mesh()); g.add(b); b.add(m); S.add(g, i, f); return { S, g, b, m, i, f }; }, A = monte(), B = monte(), bouge = (o, k) => { o.g.position.set(k, 2, 3); o.g.rotation.y = k; o.b.position.y = k * 2; o.m.position.x = 1; o.g.visible = k % 3 !== 1; o.i.position.x = k > 4 ? 1 : 0; };
  for (let k = 0; k < 9; k++) { bouge(A, k); bouge(B, k); A.S.updateMatrixWorld(); HO.matrices(B.S); for (const n of ['g', 'i', 'f'].concat(A.g.visible ? ['b', 'm'] : [])) assert.deepStrictEqual(Array.from(A[n].matrixWorld.elements), Array.from(B[n].matrixWorld.elements), `${n} à ${k}`); } }

// Lueurs : un seul passage par image, et les matières ordinaires gardent le leur
assert.strictEqual(new T3.ShaderMaterial({ transparent: true, side: T3.DoubleSide }).forceSinglePass, true); assert.strictEqual(new T3.MeshStandardMaterial().forceSinglePass, false);

// Une ombre par groupe rigide : mêmes triangles, au même endroit, et seulement dans la passe d'ombre
{ const m = new T3.MeshStandardMaterial(), g = new T3.Group(), a = new T3.Mesh(new T3.BoxGeometry(1, 2, 3), m), b = new T3.Mesh(new T3.SphereGeometry(1, 6, 5).toNonIndexed(), m), c = new T3.Mesh(new T3.BoxGeometry(), m); a.position.set(1, 2, 3); b.rotation.y = 1; b.scale.setScalar(2); a.castShadow = b.castShadow = true; g.add(a, b, c);
  const tri = (l) => { const o = [], v = new T3.Vector3(); for (const q of l) { q.updateMatrix(); const P = q.geometry.attributes.position, X = q.geometry.index; for (let i = 0; i < (X || P).count; i++) o.push(...v.fromBufferAttribute(P, X ? X.getX(i) : i).applyMatrix4(q.matrix).toArray().map((e) => e.toFixed(4))); } return o; };
  const avant = tri([a, b]), forme = HO.uneOmbre(g), s = g.children[3]; assert.deepStrictEqual(tri([s]), avant); assert(!a.castShadow && !b.castShadow && s.castShadow); let vu = null; const rend = { shadowMap: { render() { vu = s.layers.test(); } } }; HO.guetteOmbre(rend); assert.strictEqual(s.layers.test(), false); rend.shadowMap.render(); assert.strictEqual(vu, true); assert.strictEqual(s.layers.test(), false);
  const h = new T3.Group().add(a.clone()); h.children[0].castShadow = true; assert.strictEqual(HO.uneOmbre(h, forme), forme); assert.strictEqual(h.children[1].geometry, forme); }

// Voile de voyage : fermé avant le travail, levé quand le sol est prêt et les images courtes, jamais bloqué
{ const F = []; global.requestAnimationFrame = (f) => F.push(f); const vrai = global.setTimeout, T = []; global.setTimeout = (f, ms) => { T.push([f, ms]); return T.length; }; global.clearTimeout = (i) => { if (i) T[i - 1] = null; };
  const doc = { createElement: () => ({ style: {}, setAttribute() {}, append() {} }), body: { append() {} } }, V = HO.makeVoyage(doc); let fait = 0, sol = false; V.pars('Port-Altaïr', () => fait++); assert(V.on && !fait, 'le travail attend le voile'); assert(V.image(0.016, () => true), 'rien ne se lève avant le travail'); F.shift()(); F.shift()(); assert.strictEqual(fait, 1); T[0][0](); assert.strictEqual(fait, 1, 'le voyage n’a lieu qu’une fois');
  V.image(0.4, () => sol); for (let i = 0; i < 9; i++) assert(V.image(0.016, () => sol), 'le sol manque encore'); sol = true; let k = 0; while (V.image(0.016, () => sol)) k++; assert(k < 4 && !V.on);
  V.pars('', () => {}); F.shift()(); F.shift()(); k = 0; while (V.image(0.2, () => false)) k++; assert(k < 20, 'appareil lent : le voile se lève quand même'); V.pars('', () => {}); F.shift()(); F.shift()(); for (const t of T) if (t && t[1] > 3000) t[0](); assert(!V.on, 'partie en pause : le voile s’ouvre');
  for (let i = 0; i < 200; i++) V.image(0.066, () => true); V.pars('', () => {}); F.shift()(); F.shift()(); k = 0; while (V.image(0.066, () => true)) k++; assert(k < 6, 'à 15 images par seconde, le voile n’attend pas une image courte'); // appareil lent mais régulier
  V.pars('', () => {}); assert(V.ferme); V.leve(); assert(V.on, 'le travail d’abord'); F.shift()(); F.shift()(); assert(!V.ferme); V.leve(); assert(!V.on, 'une pause ouvre le voile');
  V.pars('', () => { fait = 99; }); V.tombe(); assert(!V.on); while (F.length) F.shift()(); assert(fait !== 99, 'contexte perdu : le voyage n’a pas lieu'); global.setTimeout = vrai; }
console.log('Économies : tout est identique');
