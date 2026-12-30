// Ambiances d'image : dix étalonnages, leurs réglages, et le panneau « Image » du menu et de la pause.
(function (HO) {
  const T3 = window.THREE, N = 33, TOP = 11.2294, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  // c = couleurs : ex exposition, co contraste, wb balance [r, v, b], sat, vib (couleurs ternes surtout), nb noir et blanc [poids], lampe = balance des feux et des fenêtres,
  //     pied = éclaircie des ombres, bas/haut = teinte des ombres et des lumières, noir = voile dans les ombres, blanc = plafond, gam = gamma
  // v = curseurs, le reste : ca aberration, seuil et teinte du halo, sale objectif, ink contours, pose aplats, trame points
  const LOOKS = HO.LOOKS = [
    { id: 'naturel', name: 'Naturel', c: { ex: 1.02, co: 1.13, vib: 0.2, sat: 1.01, bas: [-0.01, 0, 0.014], haut: [0.004, 0.002, 0] }, v: { net: 0.4, clar: 0.3, ao: 0.85, halo: 0.42, vig: 0.5 } },
    { id: 'cinema', name: 'Cinéma', c: { ex: 0.88, co: 1.2, wb: [1.04, 1, 0.96], sat: 0.84, vib: 0.1, bas: [-0.06, 0.022, 0.058], haut: [0.07, 0.014, -0.07], noir: 0.014 }, v: { net: 0.3, clar: 0.3, ao: 0.9, flou: 0.22, halo: 0.45, grain: 0.22, vig: 0.85, bandes: 0.8 }, ca: 0.14, teinte: [1.1, 0.95, 0.85] },
    { id: 'eclatant', name: 'Éclatant', c: { ex: 1.12, co: 1.14, sat: 1.2, vib: 0.5, bas: [-0.01, 0, 0.022], haut: [0.004, 0.006, 0.004] }, v: { net: 0.55, clar: 0.38, ao: 0.85, halo: 0.5, vig: 0.3 } },
    { id: 'onirique', name: 'Onirique', c: { ex: 0.96, co: 0.9, wb: [1.03, 0.99, 1.04], sat: 0.96, vib: 0.25, bas: [0.03, 0.005, 0.05], haut: [0.03, 0, 0.02], noir: 0.035, gam: 1.02 }, v: { net: 0.1, clar: 0, ao: 0.65, flou: 0.45, halo: 0.78, vig: 0.25 }, seuil: 0.42, teinte: [1.05, 0.93, 1.05], ca: 0.1 },
    { id: 'crepuscule', name: 'Crépuscule', c: { ex: 0.84, co: 1.1, wb: [1.16, 0.95, 0.88], sat: 1, vib: 0.18, bas: [0.012, -0.02, 0.055], haut: [0.06, 0.012, -0.06] }, v: { net: 0.35, clar: 0.25, ao: 0.85, halo: 0.75, vig: 0.75 }, seuil: 0.7, teinte: [1.35, 0.85, 0.6], sale: 0.6 },
    { id: 'froid', name: 'Froid', c: { ex: 0.97, co: 1.12, wb: [0.87, 1, 1.15], sat: 0.72, vib: 0.05, bas: [-0.02, 0.006, 0.035], haut: [-0.012, 0.006, 0.02] }, v: { net: 0.5, clar: 0.42, ao: 0.95, halo: 0.35, vig: 0.65 }, teinte: [0.75, 0.95, 1.25] },
    { id: 'nuit', name: 'Nuit claire', c: { ex: 0.36, co: 1.12, wb: [0.66, 0.92, 1.4], sat: 0.66, vib: 0.1, bas: [-0.012, 0.004, 0.03], haut: [-0.03, 0.005, 0.03], gam: 1.06, lampe: [1.5, 0.95, 0.6] }, v: { net: 0.35, clar: 0.3, ao: 0.8, halo: 0.85, grain: 0.12, vig: 0.9 }, seuil: 0.8, teinte: [0.8, 0.95, 1.15], vitres: [3.6, 1.55, 0.5] },
    { id: 'retro', name: 'Rétro', c: { ex: 1.1, co: 1, wb: [1.05, 1.02, 0.86], sat: 0.7, vib: 0, bas: [0.002, 0.026, 0.034], haut: [0.035, 0.026, -0.065], noir: 0.075, blanc: 0.95 }, v: { net: 0.1, clar: 0.1, ao: 0.7, halo: 0.55, grain: 0.42, vig: 1 }, seuil: 0.6, teinte: [1.5, 0.75, 0.45], sale: 0.8, ca: 0.28 },
    { id: 'noirblanc', name: 'Noir et blanc', c: { ex: 1, co: 1.32, nb: [0.52, 0.42, 0.06], bas: [0, 0, 0.004], haut: [0.006, 0.002, -0.004] }, v: { net: 0.5, clar: 0.45, ao: 1, halo: 0.45, grain: 0.42, vig: 0.95 }, teinte: [1, 1, 1] },
    { id: 'bd', name: 'Bande dessinée', c: { ex: 1.12, co: 1.05, sat: 1.12, vib: 0.4, haut: [0.012, 0.008, -0.02], noir: 0.01 }, v: { net: 0.2, clar: 0.15, ao: 0.5, halo: 0.25, vig: 0.15 }, ink: 0.92, pose: 0.9, trame: 0.8 },
  ];
  const SL = HO.SLIDERS = [['net', 'Netteté'], ['clar', 'Relief local'], ['ao', 'Ombres de contact'], ['flou', 'Flou du lointain'], ['halo', 'Halo lumineux'], ['grain', 'Grain'], ['vig', 'Vignette'], ['bandes', 'Bandes cinéma']];
  const AAS = [['auto', 'Auto'], ['smaa', 'SMAA'], ['taa', 'TAA'], ['aucun', 'Aucun']], AAT = { smaa: 'SMAA : contours lissés, image très nette.', taa: 'TAA : le plus stable en mouvement, image un peu plus douce.', aucun: 'Aucun lissage, le plus rapide.', fxaa: 'Lissage rapide en une passe.' };

  // ---- Une couleur de la scène (lumière linéaire) vers une couleur d'écran
  const curve = (x) => clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0, 1), gamma = (x) => (x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055), W0 = [1, 1, 1], Z0 = [0, 0, 0];
  function grade(L, r, g, b, o) {
    const c = L.c, w = c.wb || W0, ex = c.ex * 1.02, bas = c.bas || Z0, haut = c.haut || Z0, q = c.lampe, e = q ? sm(1.4, 3.4, r) * sm(1.5, 3, r / Math.max(b, 1e-4)) : 0, v = (i) => ex * (e ? w[i] + (q[i] - w[i]) * e : w[i]); let R = r * v(0), G = g * v(1), B = b * v(2);
    if (c.nb) R = G = B = R * c.nb[0] + G * c.nb[1] + B * c.nb[2];
    if (c.co !== 1) { const k = (x) => 0.18 * Math.pow(x / 0.18, c.co); R = k(R); G = k(G); B = k(B); }
    { const p = 1 + (c.pied === undefined ? 1.4 : c.pied) * Math.exp(-Math.max(R, G, B) / 0.055); R *= p; G *= p; B *= p; } // une ombre reste lisible : le bas de la courbe est relevé, le noir reste noir
    // La courbe par canal fait virer les couleurs vives ; on en garde la moitié et on préserve la teinte pour le reste
    const m = Math.max(R, G, B, 1e-6), t = curve(m), hi = sm(0.75, 1, t) * 0.55, a = 0.45, f = (x) => { const h = x / m * t; return curve(x) * (1 - a) + (h + (t - h) * hi) * a; }; R = gamma(f(R)); G = gamma(f(G)); B = gamma(f(B));
    let l = R * 0.3 + G * 0.59 + B * 0.11; const s = Math.max(R, G, B) - Math.min(R, G, B), k = (c.sat === undefined ? 1 : c.sat) * (1 + (c.vib || 0) * (1 - s) * (1 - s) * sm(0.0, 0.12, s));
    const lo = (1 - l) * (1 - l) * sm(0, 0.12, l), up = l * l * (1 - sm(0.9, 1, l) * 0.6), n = c.noir || 0, top = c.blanc || 1; o[0] = l + (R - l) * k + bas[0] * lo * 2 + haut[0] * up * 1.6; o[1] = l + (G - l) * k + bas[1] * lo * 2 + haut[1] * up * 1.6; o[2] = l + (B - l) * k + bas[2] * lo * 2 + haut[2] * up * 1.6;
    for (let i = 0; i < 3; i++) o[i] = n + Math.pow(clamp(o[i], 0, 1), 1 / (c.gam || 1)) * (top - n); return o;
  }
  const cache = {};
  function table(L) { if (cache[L.id]) return cache[L.id]; const d = cache[L.id] = new Float32Array(N * N * N * 3), o = [0, 0, 0], ax = Array.from({ length: N }, (_, i) => (Math.pow(2, i / (N - 1) * TOP) - 1) / 100); let p = 0; for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) { grade(L, ax[r], ax[g], ax[b], o); d[p++] = o[0]; d[p++] = o[1]; d[p++] = o[2]; } return d; }
  // Pastille d'une ambiance : ciel, feuillage, pierre et couchant passés dans son étalonnage
  const swatch = (L) => 'linear-gradient(100deg,' + [[0.05, 0.12, 0.22], [0.16, 0.32, 0.45], [0.6, 0.42, 0.24], [1.5, 0.5, 0.14], [0.35, 0.06, 0.03]].map((c, i) => { const o = grade(L, c[0], c[1], c[2], [0, 0, 0]).map((x) => Math.round(x * 255)); return `rgb(${o}) ${i * 25}%`; }).join() + ')';

  HO.makeLooks = function (post, x) { // x : save, store, calm, resize, redraw, say, show, screen, eco, click, camera
    const $ = (i) => document.getElementById(i), S = x.save.img = Object.assign({ look: 'naturel', force: 1, aa: 'auto', v: {} }, x.save.img && typeof x.save.img === 'object' ? x.save.img : 0); if (!S.v || typeof S.v !== 'object') S.v = {};
    if (!AAS.some((a) => a[0] === S.aa)) S.aa = 'auto'; S.force = Number.isFinite(S.force) ? clamp(S.force, 0, 1) : 1; for (const k in S.v) if (!Number.isFinite(S.v[k])) delete S.v[k]; let from = 'menu', fresh = 0, shown = '';
    const tex = new T3.Data3DTexture(new Uint16Array(N * N * N * 4), N, N, N); tex.type = T3.HalfFloatType; tex.format = T3.RGBAFormat; tex.minFilter = tex.magFilter = T3.LinearFilter; tex.unpackAlignment = 8; post.lut(tex);
    const look = () => LOOKS.find((l) => l.id === S.look) || LOOKS[0], base = LOOKS[0], mix = (a, b) => a + (b - a) * S.force;
    // Valeur d'un curseur : celle du joueur, sinon celle de l'ambiance. Un téléphone part sans les effets coûteux
    const def = (k) => { const v = mix(base.v[k] || 0, look().v[k] || 0); return x.eco().includes(k) ? 0 : v; }, val = (k) => (S.v[k] === undefined ? def(k) : clamp(S.v[k], 0, 1));
    function bake() { const L = look(), key = L.id + S.force; if (key === shown) return; shown = key; const a = table(base), b = table(L), d = tex.image.data, h = T3.DataUtils.toHalfFloat, k = S.force; for (let i = 0, j = 0; i < a.length; i += 3, j += 4) { d[j] = h(a[i] + (b[i] - a[i]) * k); d[j + 1] = h(a[i + 1] + (b[i + 1] - a[i + 1]) * k); d[j + 2] = h(a[i + 2] + (b[i + 2] - a[i + 2]) * k); d[j + 3] = 15360; } tex.needsUpdate = true; }
    function apply() {
      const L = look(), P = post.P, w = L.teinte || W0; bake(); for (const [k] of SL) P[k] = val(k); P.halo *= 1.1; P.vig *= 1.3; P.ca = (L.ca || 0) * S.force; P.seuil = mix(0.95, L.seuil || 0.95); P.teinte = w.map((c) => mix(1, c)); P.sale = (L.sale || 0) * S.force; P.ink = (L.ink || 0) * S.force; P.pose = L.pose && S.force > 0.05 ? L.pose : 0; P.trame = (L.trame || 0) * S.force; P.rayons = x.eco().includes('flou') ? 0 : 1; P.calme = x.calm; if (HO.vitrines) HO.vitrines.value = (L.vitres || W0).map((c, i) => (L.vitres ? mix(1, c) : 1)); P.gros = x.eco().includes('flou') || S.v.flou === 0 ? 0 : 1; /* gros plan des dialogues */ fresh = 20;
    }
    let late = 0; const keep = () => { clearTimeout(late); late = setTimeout(x.store, 250); };
    function choose(id) { S.look = id; S.v = {}; apply(); paint(); keep(); }
    function smooth(aa) { S.aa = post.aa = aa; x.resize(); apply(); paint(); keep(); }

    // ---- Panneau
    const el = $('image'), pc = (v) => Math.round(v * 100);
    el.innerHTML = `<header><h2>Image</h2><button id="imgX">Terminé</button></header><div id="looks" role="group" aria-label="Ambiance">${LOOKS.map((l) => `<button data-id="${l.id}"><i style="background:${swatch(l)}"></i>${l.name}</button>`).join('')}</div>
      <div class="sl"><label for="s-force">Intensité</label><output></output><input id="s-force" type="range" min="0" max="100"></div>
      <h3>Anticrénelage</h3><div class="seg" id="aas">${AAS.map((a) => `<button data-id="${a[0]}">${a[1]}</button>`).join('')}</div><p class="hint" id="aaT"></p>
      <h3>Effets</h3>${SL.map(([k, n]) => `<div class="sl"><label for="s-${k}">${n}</label><output></output><input id="s-${k}" type="range" min="0" max="100"></div>`).join('')}
      <button id="imgR">Remettre par défaut</button><p class="hint k">Touche I : ambiance suivante, même en jeu.</p>`;
    const slide = (k) => { const i = $('s-' + k), v = pc(k === 'force' ? S.force : val(k)); if (+i.value !== v) i.value = v; i.style.setProperty('--v', v + '%'); const o = i.previousElementSibling, t = v ? v + ' %' : k === 'force' ? '0 %' : 'Non'; if (o.textContent !== t) o.textContent = t; };
    function paint() { for (const b of $('looks').children) b.setAttribute('aria-pressed', b.dataset.id === look().id); for (const b of $('aas').children) b.setAttribute('aria-pressed', b.dataset.id === S.aa); $('aaT').textContent = (S.aa === 'auto' ? 'Choisi selon ton appareil. ' : '') + AAT[post.mode]; slide('force'); for (const [k] of SL) slide(k); $('imgN').textContent = look().name; }
    el.addEventListener('input', (e) => { const k = e.target.id.slice(2), v = e.target.value / 100; if (k === 'force') S.force = v; else S.v[k] = v; apply(); if (k === 'force') paint(); else slide(k); keep(); });
    $('looks').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { x.click(); choose(b.dataset.id); } }); $('aas').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { x.click(); smooth(b.dataset.id); } });
    $('imgR').addEventListener('click', () => { x.click(); S.force = 1; S.look = 'naturel'; S.v = {}; smooth('auto'); });
    // En pause, la vue se décale pour que le panneau ne cache pas le pilote
    const shift = (on) => { const c = x.camera, w = innerWidth, h = innerHeight, tall = w <= 700 && h > w; if (on) c.setViewOffset(w, h, tall ? 0 : -Math.min(190, w * 0.24), tall ? h * 0.2 : 0, w, h); else c.clearViewOffset(); c.updateProjectionMatrix(); };
    const open = () => { from = x.screen(); x.show('image'); paint(); fresh = 20; el.scrollTop = 0; const on = $('looks').querySelector('[aria-pressed=true]'); on.focus({ preventScroll: true }); if (on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, close = () => { if (from === 'pause') { shift(false); x.redraw(); } x.show(from); (from === 'pause' ? $('imgP') : $('imgB')).focus(); };
    $('imgB').addEventListener('click', () => { x.click(); open(); }); $('imgP').addEventListener('click', () => { x.click(); open(); }); $('imgX').addEventListener('click', () => { x.click(); close(); });
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return; const s = x.screen();
      if (e.code === 'Escape' && s === 'image') { e.stopPropagation(); return close(); }
      if (e.code === 'KeyI' && (s === 'play' || s === 'menu' || s === 'pause' || s === 'image')) { const i = LOOKS.indexOf(look()); choose(LOOKS[(i + (e.shiftKey ? LOOKS.length - 1 : 1)) % LOOKS.length].id); if (s === 'play') x.say(look().name, 1.2); }
    }, true);
    post.aa = S.aa; apply();
    return { apply, paint, open, close, choose, smooth, get state() { return S; }, get paused() { return from === 'pause'; }, val,
      // En pause, on ne redessine que si un réglage vient de changer (quelques images de plus pour l'accumulation)
      redraw() { if (fresh <= 0) return false; fresh -= post.mode === 'taa' ? 1 : 10; shift(true); return true; } };
  };
})(window.HO);
