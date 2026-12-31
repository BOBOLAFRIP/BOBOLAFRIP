// Puissance de l'appareil : mesure de la carte graphique, définition et niveau qui en découlent, mémoire estimée, garde contre les pages relancées faute de mémoire, cadence de l'écran, verdict de l'essai.
// Aucun affichage : tests/regie.js et tests/options.js essaient tout cela dans Node, devant des appareils simulés.
(function (HO) {
  HO.VERSION = '6.2';
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), JOUR = 864e5, RANG = ['low', 'mid', 'high'], med = (l) => { const s = l.slice().sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };

  // ---- Mesure. Un shader lourd dans une cible en demi-flottant ; la note est un nombre de milliards d'opérations par seconde vraiment obtenues.
  // Repères, d'après les puissances publiées et un rendement de 40 à 80 % (à confirmer par les cartes « Tester mon appareil ») : téléphone d'entrée de gamme 60 à 200, iPhone 12 environ 600, iPhone 15 Pro Max 900 à 1700, iPad Pro M5 2000 et plus
  const SEUILS = [90, 420, 850, 2000], NOMS = ['modeste', 'moyen', 'puissant', 'très puissant', 'exceptionnel'], OPS = 120; // OPS : additions et multiplications d'un tour du shader, comme les comptent les puissances publiées
  HO.classe = (s) => (s > 0 ? SEUILS.filter((x) => s >= x).length : -1); HO.nomClasse = (c) => NOMS[c] || 'non mesuré';
  // tir(côté, tours) dessine et attend la fin : renvoie des millisecondes, parfois arrondies à la milliseconde. Une carte graphique au repos tourne au ralenti : on répète en plusieurs tailles et on garde les meilleurs tirs
  HO.mesurer = async (tir, o) => {
    const t0 = o.now(), T = [256, 512, 768], l = []; let n = 1e6, fond = 9, i = 0; tir(8, 1); for (let k = 0; k < 3; k++) fond = Math.min(fond, tir(8, 1)); await o.souffle();
    while (o.now() - t0 < (o.duree || 950) && l.length < 24) {
      if (!o.visible()) return 0; const c = T[i++ % 3], tours = clamp(Math.round(n / (c * c)), 1, 6000), fait = c * c * tours, t = tir(c, tours) - fond;
      if (t < 12 && tours < 6000) { n = fait * (t < 2 ? 8 : 2.5); if (i % 3 === 0) await o.souffle(); continue; } // trop court pour une horloge grossière
      l.push(fait * OPS / Math.max(t, 1) / 1e6); if (t > 350) break; n = fait * clamp(26 / t, 0.2, 2.5); await o.souffle();
    }
    if (!l.length || !o.visible()) return 0; return med(l.sort((a, b) => b - a).slice(0, 3));
  };
  HO.sonderGPU = async (gl, etat) => {
    const vs = '#version 300 es\nout vec2 q;void main(){q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(q*2.-1.,0.,1.);}', fs = `#version 300 es
      precision highp float;precision highp int;precision highp sampler2D;in vec2 q;uniform int n;uniform sampler2D m;out vec4 o;
      void main(){vec4 a=vec4(q,q.yx+.3),b=vec4(.2),c=a*.3,d=a.wzyx;for(int i=0;i<n;i++){vec4 t=textureLod(m,a.xy*.37+c.zw,0.);b=b*.5+t*.4;a=a*b+vec4(.31,.17,.23,.41);c=c*b.yzwx+a.wxyz*.3;d=d*b.zwxy+c;a=a.yzwx*.6+d*b*.2;c=c.wxyz*.7+t*.1;d=d*.8+a*b.wzyx;b=clamp(b+d*.01,-.9,.9);}o=a+c+d;}`;
    const vue = { v: true }, oeil = () => { if (document.hidden) vue.v = false; }, sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }; let p, tx, cible, fb, va; document.addEventListener('visibilitychange', oeil); oeil();
    try {
      p = gl.createProgram(); const A = sh(gl.VERTEX_SHADER, vs), B = sh(gl.FRAGMENT_SHADER, fs); gl.attachShader(p, A); gl.attachShader(p, B); gl.linkProgram(p); gl.deleteShader(A); gl.deleteShader(B); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return 0;
      const N = 512, d = new Uint8Array(N * N * 4); for (let i = 0, g = 1; i < d.length; i++) { g = (g * 16807) % 2147483647; d[i] = g & 255; }
      gl.activeTexture(gl.TEXTURE0); tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      cible = gl.createTexture(); fb = gl.createFramebuffer(); va = gl.createVertexArray(); gl.bindTexture(gl.TEXTURE_2D, cible); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 768, 768, 0, gl.RGBA, gl.HALF_FLOAT, null); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, cible, 0);
      let F = gl.FLOAT, r = new Float32Array(4); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 768, 768, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); F = gl.UNSIGNED_BYTE; r = new Uint8Array(4); }
      gl.bindTexture(gl.TEXTURE_2D, tx); gl.useProgram(p); gl.bindVertexArray(va); for (const k of [gl.DEPTH_TEST, gl.BLEND, gl.CULL_FACE, gl.SCISSOR_TEST, gl.STENCIL_TEST]) gl.disable(k); gl.colorMask(true, true, true, true); gl.uniform1i(gl.getUniformLocation(p, 'm'), 0); const un = gl.getUniformLocation(p, 'n');
      // Lire un pixel oblige à attendre la fin du dessin : c'est la seule attente que tous les navigateurs respectent dans une même tâche
      const tir = (c, n) => { const t = performance.now(); gl.viewport(0, 0, c, c); gl.uniform1i(un, n); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(c >> 1, c >> 1, 1, 1, gl.RGBA, F, r); return performance.now() - t; };
      while (gl.getError() && !gl.isContextLost()); tir(8, 1); if (gl.getError()) { F = gl.UNSIGNED_BYTE; r = new Uint8Array(4); tir(8, 1); if (gl.getError()) return 0; } // cible en octets : une lecture refusée n'attendrait rien, et la mesure enverrait des dessins sans fin
      const s = await HO.mesurer(tir, { now: () => performance.now(), visible: () => vue.v, souffle: () => new Promise((k) => setTimeout(k, 0)), duree: etat && etat.duree }); return gl.isContextLost() ? 0 : Math.round(s);
    } catch (e) { return 0; } finally { document.removeEventListener('visibilitychange', oeil); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindVertexArray(null); gl.useProgram(null); for (const t of [tx, cible]) if (t) gl.deleteTexture(t); if (fb) gl.deleteFramebuffer(fb); if (va) gl.deleteVertexArray(va); if (p) gl.deleteProgram(p); }
  };

  // ---- L'appareil. Safari ne dit ni la puce ni la mémoire : la mesure donne la classe, la taille d'écran d'un appareil Apple récent garantit un minimum (au cas où il serait en économie d'énergie pendant la mesure)
  const POMMES = { '393x852': 3, '430x932': 3, '402x874': 3, '420x912': 3, '440x956': 3, '1032x1376': 4, '834x1210': 4 }; // iPhone 14 Pro et suivants, iPad Pro M4 et M5 : 6 Go de mémoire au moins
  // o = { tel, mem: gigaoctets annoncés ou undefined, maxTex, puce, modeste, score, ecran: [largeur, hauteur] }. fort = un téléphone ou une tablette qui a droit à tout
  HO.appareil = (o) => {
    const e = o.ecran || [0, 0], pomme = o.tel && /Apple/.test(o.puce || ''), min = pomme ? POMMES[Math.min(...e) + 'x' + Math.max(...e)] || 0 : 0; let c = HO.classe(o.score); if (o.modeste) c = Math.min(c, 1); else if (min) c = Math.max(c, min);
    const mem = o.mem || (!o.tel ? 8 : min || c >= 4 ? 8 : c >= 3 ? 6 : 4), fort = o.tel && c >= 3 && mem >= 6; return { tel: !!o.tel, mem, maxTex: o.maxTex, score: o.score || 0, classe: c, fort, tout: fort, modeste: !!o.modeste, budget: fort ? (c >= 4 && mem >= 8 ? 1900 : mem >= 8 ? 1150 : 900) : o.tel ? 700 : Infinity }; // budget de mémoire graphique que le mode Auto s'autorise, en Mo
  };

  // ---- Définition. 100 % = la finesse de l'écran sur un appareil puissant ; un appareil faible ou inconnu garde l'ancienne limite
  HO.base = (app, w, h, dpr) => Math.min(Math.min(dpr || 1, !app.tel ? 2 : app.fort ? 4 : app.classe === 2 ? 2 : 1.5), Math.sqrt(6e6 / (w * h)));
  HO.finesse = (app, w, h, dpr, q) => { const b = HO.base(app, w, h, dpr); return Math.max(0.1, Math.min(b * q, Math.max(b * Math.min(q, 1), Math.sqrt((!app.tel ? 8.3e6 : app.fort ? 6e6 : 3.6e6) / (w * h))))); }; // au-dessus de 100 %, la mémoire de l'appareil borne le gain
  // Part de 100 % par où commencer. Un pixel en Moyen coûte 0,7 à 0,8 fois un pixel en Maximum (rendu logiciel, forêt, ville et lac ; pas mesuré sur un vrai appareil)
  const COUT = { low: 0.4, mid: 0.7, high: 1 };
  HO.depart = (app, gfx, tier, w, h, dpr, o) => {
    const b = HO.base(app, w, h, dpr), plein = w * h * b * b, part = (px) => clamp(Math.sqrt(px / plein), 0.3, 1), k = o && o.chute === 1 ? 0.7 : 1; if (o && o.tenu > 0) return part(o.tenu); if (!app.tel) return 1; // tenue depuis la dernière chute, qui l'efface : déjà allégée
    if (app.classe < 2) return 0.85 * Math.sqrt(k); if (gfx === 'high' && app.fort) return 1; // « Maximum » demandé à la main : on part de la finesse de l'écran, la qualité automatique redescend si besoin
    return part(clamp(app.score * 2100, app.fort ? (app.classe > 3 ? 4.4e6 : 2.2e6) : 0.8e6, 6e6) / COUT[tier] * k);
  };
  // Sur un écran très fin, deux échantillons par pixel suffisent, et la mémoire est divisée par deux
  HO.echantillons = (app, px, dpr, veut, max) => Math.min(veut, max, px > 3.6e6 || (app.tel && dpr >= 2 && px > 1.5e6) ? 2 : 4);
  // Niveau du mode Auto. haut = niveau que le jeu a vu tenir, plafond = niveau qui s'est montré trop lourd, chute = crans perdus faute de mémoire
  HO.niveauAuto = (app, o, now) => {
    let t = app.tel ? (app.modeste || app.classe === 0 ? 'low' : app.tout ? 'high' : 'mid') : app.modeste ? 'mid' : 'high'; const r = (x) => RANG.indexOf(x), c = o.plafond, n = (o.chute && o.chute.n) || 0;
    if (r(o.haut) > r(t) && !app.modeste) t = o.haut; if (c && r(c.t) >= 0 && now - c.d < Math.min(7, c.n ? 2 * c.n - 1 : 7) * JOUR && r(c.t) < r(t)) t = c.t; if (n >= 3) return 'low'; if (n === 2) return RANG[Math.max(0, r(t) - 1)]; return t;
  };

  // Image affichée [largeur, hauteur] pour un calcul à r pixels par point (HO.sortie, js/gpu.js). Un appareil puissant garde la finesse de son écran tant que le calcul en fournit la moitié dans chaque sens ;
  // le Léger se passe de l'agrandissement
  HO.affiche = (app, t, w, h, d, r) => { const fin = app.tel ? app.fort : !app.modeste; return t === 'low' ? [w, h].map((x) => Math.max(2, Math.round(x * r))) : HO.sortie(w, h, r, d, fin ? 0.5 : 0.6, fin ? 8.4e6 : 6e6); };

  // ---- Mémoire graphique estimée, en Mo. Constantes relevées en comptant chaque texture, tampon et modèle créés par le jeu (rendu logiciel). w × h = image calculée ; o.sortie = pixels affichés, qui comptent triple
  HO.memoire = (g, w, h, ms, o) => {
    const px = w * h, n = Math.min(1792, g.tex >> 1), m = Math.min(1792, (o.relief || g.tex) >> 1), cote = 1 << Math.ceil(Math.log2(g.ombres || 1)), sortie = o.sortie || px, part = (k) => Math.min(k * k * px, HO.BUDGET || 5.2e5); // g = réglages en vigueur ; part : cibles réduites, plafonnées par js/gpu.js
    const par = 8 + 8 * (ms > 1 ? ms : 0) + 4 + (o.smaa ? 12 : 4) + (sortie > px * 1.01 ? 4 : 0) + 2.67 + 4; // image et profondeur, échantillons, image assemblée, anticrénelage, agrandissement, halo, flou lointain
    return Math.round((px * par + 8 * part(0.5) + (g.vol ? 16 * part(g.brume) : g.rayons ? px : 0) + 32 * part(g.rt || 0) + 7.4 * part(g.eau) + sortie * 12 + (n * n + m * m) * 4 * 1.334 * 14 + (o.ciel || 1024) ** 2 * 48 + (g.ombres ? cote * cote * 4 : 0)) / 1e6 + [300, 245, 170][o.leger || 0]);
  };

  HO.lourdeur = (app, t, q, g, [w, h, d], msaa) => { const f = HO.finesse(app, w, h, d, q), leger = app.tel && !app.fort, s = HO.affiche(app, t, w, h, d, f); return HO.memoire(g, w * f, h * f, HO.echantillons(app, w * h * f * f, d, g.msaa, msaa), { smaa: !leger && t !== 'low', sortie: s[0] * s[1], relief: leger ? Math.min(2048, g.tex) : g.tex, ciel: g.ciel, leger: !leger ? 0 : t === 'low' ? 2 : 1 }); };

  // ---- Tout assembler : remplit app, ajuste les lignes des niveaux et renvoie le niveau en vigueur. o = ce que l'on sait de l'appareil (voir HO.appareil), vue = [largeur, hauteur, DPR]
  HO.etalonner = (app, GFX, save, o, vue, msaa, now) => {
    if (save.chute && !(now - save.chute.d < 7 * JOUR)) delete save.chute; const n = save.chute && save.gfx === 'auto' ? save.chute.n : 0; delete app.texA; Object.assign(app, HO.appareil(o), n > 1 ? { fort: false, budget: 700 } : 0); const f = app.fort;
    if (app.tel) { Object.assign(GFX.low, { ciel: 512 }); Object.assign(GFX.mid, { ciel: f ? 1024 : 768, herbe: f ? 16000 : 12000 }); Object.assign(GFX.high, { tex: f ? 4096 : 2048, herbe: f ? 42000 : 31000 }); } // petit écran, puce ordinaire : même image, bien moins de mémoire
    if (save.gfx !== 'auto') return save.gfx; const t = HO.niveauAuto(app, save, now); if (!app.tel && n !== 1) return t;
    let c = HO.crans(t, {}, app).tex; const pese = (x) => { app.texA = x; return HO.lourdeur(app, t, 1, HO.effectif(GFX[t], t, {}, app), vue, msaa); }; if (f) while (c > 1 && pese(c) > app.budget) c--; if (n === 1 && c > (f ? 1 : 0)) c--; app.texA = c; return t; // Auto ne prend les textures Hautes que si tout tient dans son budget, à la finesse de l'écran
  };

  // ---- Garde : une marque tenue à jour tant que le jeu est à l'écran. Retrouvée au démarrage, elle dit que la page est morte sans prévenir (Safari la relance quand la mémoire manque)
  HO.lireGarde = (s, now) => { try { const v = JSON.parse(s); return v && Number.isFinite(v.d) && Math.abs(now - v.d) < 18e4 ? v : null; } catch (e) { return null; } }; // plus vieille que trois minutes : batterie vide ou navigateur fermé, on n'en conclut rien
  // Un cran plus bas que ce qui est tombé : memoire(n) = Mo qu'utiliserait Auto avec n crans de moins. Jamais plus de trois
  // Retour en Auto ; pese() refait les réglages avec save.chute et renvoie leur mémoire
  HO.tomber = (save, vif, now, pese) => { const c = save.chute; let n = Math.min(3, (c && now - c.d < 7 * JOUR ? c.n : 0) + 1); save.gfx = 'auto'; delete save.tenu; delete save.haut; for (;; n++) { save.chute = { n, d: now }; const m = pese(); if (n >= 3 || !(vif.m > 0) || m <= vif.m * 0.88) return save.chute; } };

  // ---- Cadence. Dit à combien d'images par seconde l'écran tourne, et si l'appareil en impose 30 alors qu'il travaille peu (économie d'énergie)
  HO.makeEcran = () => {
    let l = [], eco = false, vus = 0, hz = 0; return { get eco() { return eco; }, get hz() { return hz; }, neuf() { l = []; vus = 0; eco = false; },
      image(dt, travail, cap) { // travail = secondes de calcul et de dessin d'une image, 0 si inconnu ; cap = limite choisie par le joueur
        if (!(dt < 0.2) || cap > 0.02) { l = []; return; } l.push(dt); if (l.length < 40) return; const m = med(l), pres = l.filter((x) => Math.abs(x - m) < 0.004).length / l.length, v = pres > 0.85 && Math.abs(m - 1 / 30) < 0.0015 && travail > 0 && travail < 0.0165; l.sort((a, b) => a - b); const bas = 1 / l[4]; hz = [30, 60, 90, 120, 144, 240].reduce((a, b) => (Math.abs(b - bas) < Math.abs(a - bas) ? b : a)); vus = v ? vus + 1 : 0; eco = vus > 1; l = [];
      } };
  };
  // Travail d'une image : du début du calcul à la fin du dessin, vu par une barrière que l'on interroge entre deux tâches. Une image sur quelques-unes suffit
  HO.makeSonde = (gl) => {
    let f = null, t0 = 0, der = -1e9; const C = typeof MessageChannel === 'undefined' ? null : new MessageChannel(), o = { travail: 0, neuf: 0, js: 0 }, fin = () => { gl.deleteSync(f); f = null; };
    if (C) C.port1.onmessage = () => { if (!f) return; const s = gl.clientWaitSync(f, 0, 0), t = performance.now(); if (s === gl.ALREADY_SIGNALED || s === gl.CONDITION_SATISFIED) { fin(); if (!document.hidden) o.travail = o.neuf = (t - t0) / 1000; } else if (s === gl.WAIT_FAILED || t - t0 > 400) fin(); else C.port2.postMessage(0); };
    return Object.assign(o, { image(debut, tous) { const t = performance.now(); o.js = (t - debut) / 1000; if (!C || f || t - der < tous || gl.isContextLost()) return; der = t; t0 = debut; f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!f) return; gl.flush(); C.port2.postMessage(0); }, prend() { const v = o.neuf; o.neuf = 0; return v; } });
  };

  // ---- Verdict de l'essai. m = { ips, image: durée médiane, js, gpu (ms), hz, eco, cap, q, tier, gfx, fort, foule, vue } ; renvoie ce qui limite, une phrase, et les réglages à appliquer (ou null)
  HO.verdict = (m) => {
    const P = 1000 / 60, plus = Math.max(m.js, m.gpu), i = m.image, res = (x) => clamp(Math.round(x * 20) / 20, 0.5, 1), pc = (x) => `${Math.round(x * 100)}\u00a0%`, dessous = { high: 'mid', mid: 'low' }[m.tier], NOM = { low: 'Léger', mid: 'Moyen', high: 'Maximum' };
    if (m.eco && plus < 18) return { limite: 'économie d’énergie', txt: 'Coupe le mode économie d’énergie de ton appareil (Réglages, Batterie), puis refais le test.', regl: null };
    if (i < P * 1.1 || (m.cap && i < 1000 / m.cap * 1.15)) {
      const k = P * 0.8 / Math.max(m.gpu, 0.5), limite = m.cap && i > 900 / m.cap ? `limite choisie (${m.cap} images/s)` : 'limite de l’écran';
      if (m.js < P * 0.7) { if (m.tier !== 'high' && !m.modeste && k > (m.fort === false ? 2.4 : 1.8)) { const t = m.tier === 'low' ? 'mid' : 'high', r = res(m.q * Math.sqrt(k / 1.7)); return r > 0.96 ? { limite, txt: `Il reste de la marge : passe en ${NOM[t]}.`, regl: { gfx: t } } : { limite, txt: `Il reste de la marge : passe en ${NOM[t]}, à ${pc(r)} de résolution.`, regl: { gfx: t, res: r } }; } const r = res(Math.min(1, m.q * Math.sqrt(k))); if (m.q < 0.97 && r > m.q + 0.04) return { limite, txt: `Il reste de la marge : monte la résolution à ${pc(r)}.`, regl: { res: r } }; }
      return { limite, txt: 'Rien à changer : c’est le bon réglage pour ton appareil.', regl: null };
    }
    if (m.js > m.gpu) { if (m.foule > 0) return { limite: 'processeur', txt: 'Le calcul prend trop de temps : réduis la foule.', regl: { foule: m.foule > 1 ? 1 : 0 } }; if (m.vue > 0) return { limite: 'processeur', txt: 'Le calcul prend trop de temps : raccourcis la distance de vue.', regl: { vue: m.vue - 1 } }; return { limite: 'processeur', txt: 'Tout est déjà au plus léger pour le processeur.', regl: null }; }
    const k = P * 0.88 / m.gpu, r = m.q * Math.sqrt(k); if (r >= 0.5 && r < m.q - 0.03) return { limite: 'carte graphique', txt: `Le dessin prend trop de temps : baisse la résolution à ${pc(Math.floor(r * 20) / 20)}.`, regl: { res: Math.floor(r * 20) / 20 } };
    if (r >= m.q - 0.03) return { limite: 'carte graphique', txt: 'À la limite, mais jouable : rien à changer.', regl: null };
    return dessous ? { limite: 'carte graphique', txt: `Le dessin prend trop de temps : passe en ${NOM[dessous]}, à ${pc(res(r / 0.77))} de résolution.`, regl: { gfx: dessous, res: res(r / 0.77) } } : { limite: 'carte graphique', txt: 'Le dessin prend trop de temps : baisse la résolution à 50\u00a0%.', regl: m.q > 0.52 ? { res: 0.5 } : null };
  };
})(typeof window === 'undefined' ? (globalThis.HO = globalThis.HO || {}) : (window.HO = window.HO || {}));
