// « Tester mon appareil » : une quinzaine de secondes sur un chemin de caméra toujours pareil, aux réglages en vigueur, puis une carte à lire, à capturer et à envoyer.
// Le verdict et le conseil se calculent dans js/puissance.js (HO.verdict).
(function (HO) {
  const $ = (i) => document.getElementById(i), fr = (v, n) => (Number.isFinite(v) ? v.toFixed(n) : '0').replace('.', ','), esp = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '\u00a0'), med = (l, k) => { const s = l.slice().sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * (k === undefined ? 0.5 : k)))] : 0; };
  const CHAUFFE = 1.5, CHEMIN = 10, FIN = 3, EC = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  HO.makeEssai = function (x) { // x : gl, camera, renderer, chrono, ecran, APP, OPT, save, puce, show, blocked, tier, nom, eff, infos, qualite, tick, pret, G, feu, lieu, sol, regie, calme
    const el = $('essai'), px = new Uint8Array(4), cam0 = {}; let on = false, de = 'menu', fini = null, t = 0, L = null, sec = -1, cache = false; document.addEventListener('visibilitychange', () => { cache = true; }); // une image restée derrière un autre onglet ne compte pas
    el.innerHTML = '<div id="cours" role="status"><b>Test en cours</b><span></span><button id="essaiX">Arrêter</button></div><div id="carte" hidden></div>'; const temps = el.querySelector('span');
    // En jeu, le test tourne autour du pilote : c'est là que l'on veut savoir ce qui rame. Au menu, autour du feu de camp
    async function lance(d, fin) {
      de = d; fini = fin; if (d === 'menu') { await x.pret('menu'); } else await x.pret('pause'); const c = x.camera; cam0.p = c.position.clone(); cam0.q = c.quaternion.clone(); cam0.f = c.fov; $('carte').hidden = true; $('cours').hidden = false; sec = -1; t = 0; L = { dt: [], js: [], gpu: [], des: [], tri: [] }; on = true; c.clearViewOffset(); x.show('essai'); $('essaiX').focus({ preventScroll: true });
    }
    // Un tour complet, le regard au large ; la caméra se rapproche quand un mur la gêne
    const pied = () => (de === 'menu' ? x.feu : x.G().p);
    function vue(dt, idle) {
      const o = pied(), c = x.camera, a = (t / (CHAUFFE + CHEMIN)) * Math.PI * 2 + 0.6; let r = 7, X, Y, Z; for (; r > 0.8; r -= 0.7) { X = o.x + Math.sin(a) * r; Z = o.z + Math.cos(a) * r; Y = Math.max(o.y + 2.2, x.sol(X, Z) + 1.6); if (!x.blocked(X, Y, Z)) break; }
      const v = a + 0.9 + Math.sin(a * 2) * 0.5; c.position.set(X, Y, Z); c.up.set(0, 1, 0); c.lookAt(X + Math.sin(v) * 20, Y - 1.5, Z + Math.cos(v) * 20); c.fov = c.aspect < 1 ? 68 : 56; c.clearViewOffset(); c.updateProjectionMatrix(); return de === 'menu' ? idle : o;
    }
    function image(raw) {
      if (!on) return; const I = x.renderer.info, bloque = t > CHAUFFE + CHEMIN || L.dt.length > 1500, dt = Math.min(raw, 0.05), t0 = performance.now(); const vrai = !cache && raw < 8; cache = false; if (vrai) t += Math.min(raw, 2.5); I.autoReset = false; I.reset(); try { x.tick(dt); } finally { I.autoReset = true; } const t1 = performance.now(), dl = I.render.calls, tl = I.render.triangles;
      if (bloque) { x.gl.readPixels(0, 0, 1, 1, x.gl.RGBA, x.gl.UNSIGNED_BYTE, px); const t2 = performance.now(); L.gpu.push(t2 - x.chrono.d); } // lire un pixel attend la fin du dessin : durée vraie, sans la synchronisation de l'écran
      else if (t > CHAUFFE && vrai) { L.dt.push(raw); L.js.push(t1 - t0); L.des.push(dl); L.tri.push(tl); }
      const reste = Math.max(1, Math.ceil(CHAUFFE + CHEMIN + FIN - t)); if (reste !== sec) { sec = reste; temps.textContent = `Ne touche à rien : ${reste} s`; }
      if ((t > CHAUFFE + CHEMIN + FIN && L.gpu.length > 3) || L.gpu.length > 40) conclure();
    }
    function pose() { on = false; const c = x.camera; c.position.copy(cam0.p); c.quaternion.copy(cam0.q); c.fov = cam0.f; c.updateProjectionMatrix(); c.updateMatrixWorld(); x.regie.neuf(); x.ecran.neuf(); }
    function sort(r) { if (on) pose(); const f = fini; fini = null; if (f) f(r || null); }
    function mesures() {
      const tri = L.dt.slice().sort((a, b) => a - b).slice(0, Math.ceil(L.dt.length * 0.95)), image = Math.max(med(L.dt), tri.reduce((a, b) => a + b, 0) / tri.length) * 1000 /* 45 images/s sur un écran à 60 Hz : deux images à 16,7 ms et une à 33 ; la médiane seule n'y verrait rien */, moy = L.dt.reduce((a, b) => a + b, 0) / L.dt.length, js = med(L.js), gpu = med(L.gpu.slice(1)), pres = L.dt.filter((d) => Math.abs(d - 1 / 30) < 0.0025).length / L.dt.length, i = x.infos(), bas = 1 / med(L.dt, 0.08), hz = [30, 60, 90, 120, 144, 240].reduce((a, b) => (Math.abs(b - bas) < Math.abs(a - bas) ? b : a)), cap = x.OPT.cadence;
      const m = { ips: 1 / moy, lent: 1 / med(L.dt, 0.95), image, js, gpu, hz, cap, eco: !cap && pres > 0.85 && Math.max(js, gpu) < 18, q: Math.round(i.part / i.max * 1000) / 1000 /* part vraiment obtenue : au-dessus de 100 %, l'appareil peut borner le choix */, tier: x.tier(), gfx: x.save.gfx, fort: x.APP.tel ? x.APP.fort : undefined, modeste: x.APP.modeste, foule: x.OPT.foule, vue: i.vue, dessins: med(L.des), triangles: med(L.tri), i }; return Object.assign(m, HO.verdict(m));
    }
    function conclure() {
      const m = mesures(), i = m.i, A = x.APP, o = pied(), lieu = de === 'menu' ? 'Camp, depuis le menu' : x.lieu(o.x, o.z) || `En chemin (${Math.round(o.x)}, ${Math.round(o.z)})`; pose(); x.dernier = m; const d = new Date();
      const L1 = [['Calcul', `${fr(m.js, 1)} ms par image`], ['Dessin', `${fr(m.gpu, 1)} ms par image`], ['Image calculée', `${i.w} × ${i.h}, ${Math.round(m.q * 100)} %`], ['Image affichée', `${i.oW} × ${i.oH}`], ['Niveau', `${x.nom(m.tier)}${m.gfx === 'auto' ? ' (Auto)' : ''}`], ['Réglages', i.crans], ['Dessins, triangles', `${esp(m.dessins)}, ${esp(m.triangles)}`], ['Mémoire graphique', `environ ${esp(i.mem)} Mo`]];
      const L2 = [['Carte graphique', x.puce || 'inconnue'], ['Puissance', A.classe < 0 ? 'non mesurée' : `${A.score ? `note ${esp(A.score)}` : 'sans note'}, ${HO.nomClasse(A.classe)} (classe ${A.classe}${A.fort ? '' : ', prudent'})`], ['Écran', `${innerWidth} × ${innerHeight}, DPR ${fr(devicePixelRatio || 1, 2).replace(/,?0+$/, '')}, ${m.hz > 30 ? `${m.hz} Hz` : 'cadence inconnue'}${m.eco ? ' (économie)' : ''}`], ['Lieu', lieu], ['Version', `${HO.VERSION}, ${d.toLocaleDateString('fr-FR')}${x.save.chute ? `, chute ${x.save.chute.n}` : ''}${x.OPT.autoq ? '' : ', auto coupé'}`]]; const E = HO.gpuEtat; if (E && (E.repli.length || E.erreur)) L2.push([E.repli.length ? 'Dessin de secours' : 'Erreur de dessin', [E.repli.join(', '), E.erreur || E.cause].filter(Boolean).join(' ; ')]); const dl = (l) => `<dl>${l.map(([a, b]) => `<dt>${a}</dt><dd>${EC(b)}</dd>`).join('')}</dl>`;
      $('carte').innerHTML = `<div class="tete"><p class="ips"><b>${m.ips < 10 ? fr(m.ips, 1) : Math.round(m.ips)}</b> images/s</p><p>Au plus lent : ${m.lent < 10 ? fr(m.lent, 1) : Math.round(m.lent)}<br>Limité par : <strong>${m.limite}</strong></p></div><p class="conseil">${m.txt}</p><div class="cols">${dl(L1)}${dl(L2)}</div><div class="bas">${m.regl ? '<button class="main" id="essaiA">Appliquer le conseil</button>' : ''}<button id="essaiR">Refaire</button><button id="essaiF">Fermer</button></div>`;
      $('cours').hidden = true; $('carte').hidden = false; $('carte').scrollTop = 0; if (m.regl) $('essaiA').onclick = () => sort(m.regl); $('essaiR').onclick = () => { const f = fini; lance(de, f); }; $('essaiF').onclick = () => sort(null); (m.regl ? $('essaiA') : $('essaiF')).focus({ preventScroll: true });
    }
    $('essaiX').addEventListener('click', () => sort(null));
    addEventListener('keydown', (e) => { if (e.code === 'Escape' && fini && document.body.dataset.screen === 'essai') { e.stopPropagation(); e.preventDefault(); sort(null); } }, true);
    return { get on() { return on; }, lance, vue, image, sort };
  };
})(window.HO);
