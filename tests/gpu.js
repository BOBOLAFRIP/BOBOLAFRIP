// Économies de js/gpu.js : le filtre d'ombre en quatre lectures vaut celui de three.js en seize, les définitions affichées restent dans les bornes.
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..'), ok = (c, t) => { if (!c) { console.error('KO', t); process.exitCode = 1; } };
global.window = global; global.self = global; window.HO = {}; const T = window.THREE = require(path.join(R, 'vendor/three.min.js')); (0, eval)(fs.readFileSync(path.join(R, 'js/gpu.js'), 'utf8')); const HO = window.HO;

// Les morceaux de three.js retouchés sont bien là
const S = T.ShaderChunk.shadowmap_pars_fragment, L = T.ShaderChunk.lights_fragment_begin;
ok(S.includes('uniform highp sampler2DShadow directionalShadowMap[') && !S.includes('uniform sampler2D directionalShadowMap['), 'carte comparée'); ok(S.split('float getShadow(').length === 3, 'deux getShadow'); ok(L.split('if(directLight.visible)RE_Direct').length === 2, 'lampes hors de portée');

// Filtre d'ombre : même calcul qu'en GLSL, sur une carte de 0 et de 1 tirée au hasard
let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, N = 32, M = Array.from({ length: N * N }, () => (rnd() < 0.5 ? 0 : 1)), at = (x, y) => M[Math.max(0, Math.min(N - 1, y)) * N + Math.max(0, Math.min(N - 1, x))], mix = (a, b, k) => a + (b - a) * k;
const seize = (u, v) => { const x = u * N + 0.5, y = v * N + 0.5, fx = x - Math.floor(x), fy = y - Math.floor(y), i = Math.floor(x) - 1, j = Math.floor(y) - 1, wx = [1 - fx, 1, 1, fx], wy = [1 - fy, 1, 1, fy]; let t = 0; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) t += wx[a] * wy[b] * at(i - 1 + a, j - 1 + b); return t / 9; };
const lin = (x, y) => { x -= 0.5; y -= 0.5; const i = Math.floor(x), j = Math.floor(y); return mix(mix(at(i, j), at(i + 1, j), x - i), mix(at(i, j + 1), at(i + 1, j + 1), x - i), y - j); };
const quatre = (u, v) => { const x = u * N + 0.5, y = v * N + 0.5, i = Math.floor(x) - 1.5, j = Math.floor(y) - 1.5, fx = x - Math.floor(x), fy = y - Math.floor(y), a = 2 - fx, b = 1 + fx, c = 2 - fy, d = 1 + fy, X0 = i + 1 / a, X1 = i + 2 + fx / b, Y0 = j + 1 / c, Y1 = j + 2 + fy / d; return (lin(X0, Y0) * a * c + lin(X1, Y0) * b * c + lin(X0, Y1) * a * d + lin(X1, Y1) * b * d) / 9; };
let pire = 0; for (let i = 0; i < 4000; i++) { const u = 0.1 + rnd() * 0.8, v = 0.1 + rnd() * 0.8; pire = Math.max(pire, Math.abs(seize(u, v) - quatre(u, v))); } ok(pire < 1e-9, 'filtre ' + pire);

// Définition affichée : jamais plus fine que l'écran, jamais moins que le calcul, budget tenu, pas d'agrandissement pour rien
for (const [w, h, d] of [[430, 932, 3], [1032, 1376, 2], [834, 1210, 2], [1920, 1080, 1], [3840, 2160, 1], [360, 640, 4]]) for (let r = 0.3; r <= d; r += 0.1) { const [W, H] = HO.sortie(w, h, r, d); ok(W >= Math.round(w * r) && H >= Math.round(h * r), 'moins que le calcul ' + [w, h, r]); ok(W <= Math.round(w * Math.max(d, r)), 'plus que l\'écran ' + [w, h, r]); ok(W * H <= 6.01e6 || W === Math.round(w * r), 'budget ' + [w, h, r, W, H]); ok(Math.abs(W / H - w / h) < 0.01, 'proportions'); ok(W === Math.round(w * r) || W >= w * r * 1.07, 'pour rien'); }
ok(HO.sortie(430, 932, 1.8, 3).join() === '1290,2796', 'iPhone net'); ok(HO.sortie(1920, 1080, 1, 1).join() === '1920,1080', 'PC inchangé');

// Chemins de secours : la mémoire d'une image noire ne vaut que pour la même puce et la même version, et s'arrête après deux essais
{ const E = HO.gpuEtat, sv = {}; HO.VERSION = 'v'; ok(E.repli.length === 0 && !E.erreur, 'rien par défaut'); E.n = 0; E.puce = ''; ok(!HO.enSecours(sv) && !sv.secours, 'puce inconnue : pas de relance sans fin'); E.puce = 'P'; ok(HO.enSecours(sv) && sv.secours.n === 1 && sv.secours.g === 'P' && sv.secours.v === 'v', 'premier secours'); E.n = 1; ok(HO.enSecours(sv) && sv.secours.n === 2, 'second secours'); E.n = 2; ok(!HO.enSecours(sv), 'plus rien à tenter');
  const c = console.error; console.error = () => {}; HO.panne('un\n  deux'); HO.panne('trois'); console.error = c; ok(E.erreur === 'un deux', 'la première erreur est gardée'); E.n = 0; ok(HO.enSecours(sv) && sv.secours.t === 'un deux', 'la cause survit à la relance'); }
// Les anciennes méthodes sont toujours dans les shaders, prêtes à servir
{ const p = fs.readFileSync(path.join(R, 'js/postfx.js'), 'utf8'), g = fs.readFileSync(path.join(R, 'js/gpu.js'), 'utf8'); ok(p.includes('unpackRGBAToDepth(texture2D(sh,c.xy))') && g.includes('shadowmap_pars_fragment = OMBRE0'), 'ombre empaquetée'); }
if (!process.exitCode) console.log('OK gpu');
