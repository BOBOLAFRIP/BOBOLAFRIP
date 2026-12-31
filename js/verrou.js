// Vol bloqué : le pilote reste en l'air sans garder Sauter. Règles seules, testées par tests/verrou.js ; boutons et jauge dans js/cadenas.js.
(function (HO) {
  const { clamp } = HO, { mix } = HO.maths, hyp = HO.hyp;
  // Carburant par seconde en aventure, sans armure puis en armure (Sauter gardé coûte 1) : surplace, vol à plat à pleine vitesse, montée.
  // Bloquer sert à voyager sans rien garder : 20 s de surplace, 8 s d'allure sans armure. Monter reste cher, sinon les îlots du quai et les toits se gagneraient sans sauter
  const VERROU = HO.VERROU = { place: [0.075, 0.12], plat: [0.185, 0.33], monte: [1, 0.85], coup: 0.25, alerte: 0.25, haut: 2.6 };
  HO.reservoir = (G) => 1.5 + 3.5 * HO.force(G); const cout = (k, F) => mix(VERROU[k][0], VERROU[k][1], F);

  // Sol, toit ou surface de l'eau sous un point
  function sol(G, x, z, y) { const g = HO.floorAt(G, x, z, y)[0]; return g > -100 && G.I.wet(x, z) ? Math.max(g, G.I.WATER) : g; }

  HO.debloque = function (G, cause) {
    const p = G.p; if (!p.verrou) return;
    if (cause === 'coup' && (p.fuel -= HO.reservoir(G) * VERROU.coup) > 0) return; // un coup vide un quart du réservoir et bouscule ; il ne fait tomber qu'à sec
    p.fuel = Math.max(0, p.fuel); p.verrou = p.fly = false; p.doux = cause === 'main' || cause === 'vide'; G.ev.push(['bloque', false, cause]);
  };
  function bloque(G) {
    const p = G.p, v = p.vol || (p.vol = {}); if (p.dead || p.climb || G.talk) return;
    if (p.ride) { p.ride = false; G.ev.push(['ride', false]); }
    const s = sol(G, p.x, p.z, p.y + 0.3); if (p.ground || p.swim) { p.vy = 8.4 * (1 + 0.27 * HO.force(G)); p.ground = false; p.on = null; p.atk = 0; p.roll = null; G.ev.push(['jump', 1]); } // depuis le sol : il décolle
    if (p.mv === 5) p.atk = 0; /* un plongeon s'arrête net */ p.coyote = 0; p.jumps = Math.max(p.jumps, 1); p.verrou = true; p.doux = false;
    Object.assign(v, { t: 0, y: Math.max(p.y + clamp(p.vy, -12, 8) * 0.12, s + VERROU.haut), marge: 1.2, v: 0, use: 0, tient: true, rase: 0, pose: false, vide: false, alerte: false }); G.ev.push(['bloque', true]);
  }

  // Avant le déplacement : décide de la vitesse verticale (p.vol.v) et de la consommation (p.vol.use), que js/adv-core.js applique.
  // inp.bloque : true bascule, 'oui' ou 'non' imposent ; inp.haut, inp.bas : gardés pour changer d'altitude
  HO.stepVerrou = function (G, inp, dt) {
    const p = G.p, ask = inp.bloque, permis = !HO.OPT || HO.OPT.verrou !== false; inp.bloque = false;
    if (p.verrou && !permis) HO.debloque(G, 'main'); else if (ask && permis) { if (!p.verrou) { if (ask !== 'non') bloque(G); } else if (ask !== 'oui') HO.debloque(G, 'main'); }
    if (p.doux) { // vol coupé : les réacteurs freinent la chute, sans gêner un plongeon ou un nouveau saut
      if (p.ground || p.swim || p.ride || p.climb || p.dead || p.fly || inp.jump || (p.atk > 0 && p.mv === 5)) p.doux = false; else p.vy = Math.max(p.vy, -clamp(6 + (p.y - sol(G, p.x, p.z, p.y + 0.3) - 1.5) * 0.9, 6, 17)); }
    if (!p.verrou) return;
    const v = p.vol; v.t += dt; const fini = p.dead ? 'mort' : G.talk ? 'parle' : p.ride ? 'planche' : p.climb ? 'rebord' : v.t > 0.5 && p.swim ? 'eau' : p.ground && (inp.bas || (p.mv === 5 && p.atk > 0) || v.pose || v.vide || v.rase > 5) ? 'sol' : ''; if (fini) return HO.debloque(G, fini);
    v.rase = Math.max(0, v.rase - dt * 2); if (p.ground) { v.rase++; v.tient = true; v.y = Math.max(v.y, p.y + (v.t < 1 ? VERROU.haut : v.marge)); p.ground = false; p.on = null; p.coyote = 0; p.vy = Math.max(2.9, Math.min(12, v.pente || 0)); } // une bosse ou un meuble frôlés ne coupent pas le vol : seul Descendre pose
    inp.jump = false; if (p.cdDash <= 0) p.air = 0; // sans retoucher terre, l'esquive en l'air revient
    const F = HO.force(G), max = HO.reservoir(G), s = sol(G, p.x, p.z, p.y + 0.3), h = p.y - s, vite = hyp(p.vx, p.vz), monte = mix(G.sand ? 8.5 : 4, G.sand ? 11 : 6, F), vide = !G.sand && p.fuel <= 0;
    let w = 0; if (inp.haut || inp.hold) v.pose = false; else if (inp.bas) v.pose = h < 0.8; /* relâché au ras du sol : il finit de se poser */ if (vide) w = -Math.min(4, 1.5 + h * 1.2); else if (v.pose) w = -2; else if (inp.haut || inp.hold) w = inp.bas ? 0 : monte; else if (inp.bas) w = -Math.min(G.sand ? 10 : 7, 1.8 + h * 1.3);
    else if (F > 0 && hyp(inp.mx, inp.mz) > 0.3 && p.aimed) { // en armure, lever ou baisser la vue fait monter ou plonger ; une vue à peu près droite garde l'altitude
      const dy = p.aim.y - p.y - 1.4, d = hyp(p.aim.x - p.x, dy, p.aim.z - p.z), c = d > 1 ? clamp((dy / d + 0.24) * vite * 1.1, -12, 12) : 0; w = Math.sign(c) * Math.max(0, Math.abs(c) - 2.5) * F; if (w < 0) w = Math.max(w, -Math.max(0, h - v.marge) * 3); if (Math.abs(w) < 0.05) w = 0; }
    if (p.vy === 0 && p.fly && v.v > 0.4) v.y = Math.min(v.y, p.y - 0.05); // plafond : on n'insiste pas
    if (w) { v.tient = false; v.v = w; }
    else {
      if (!v.tient) { v.tient = true; v.y = p.y + p.vy * 0.1; v.marge = clamp(h, 0.4, 1.2); }
      let y = v.y, w1 = Math.max(6, monte); v.pente = 0;
      if (vite > 1) for (let i_0 = 0, l_1 = [0.15, 0.45, 0.8]; i_0 < l_1.length; i_0++) { const t = l_1[i_0]; const a = G.I.height(p.x + p.vx * t, p.z + p.vz * t) + Math.max(0.8, v.marge); if (a > y) { y = a; v.pente = Math.max(v.pente, (a - p.y) / t); } } if (v.pente > 15) { const k = Math.exp(-dt * Math.min(6, (v.pente - 15) * 0.8)); p.vx *= k; p.vz *= k; } w1 = Math.max(w1, Math.min(16, v.pente)); // un flanc de montagne : il monte aussi vite que la pente le demande, au lieu de s'y poser, et ralentit si elle est trop raide
      if (vite > 1) for (let i_2 = 0, l_3 = [0.12, 0.4]; i_2 < l_3.length; i_2++) { const t = l_3[i_2]; const a = sol(G, p.x + p.vx * t, p.z + p.vz * t, p.y + 1.2); if (a - p.y < 2.6) y = Math.max(y, a + v.marge); } // une butte devant : on passe au-dessus, puis on reprend l'altitude choisie
      v.v = clamp((y - p.y) * 4.5, -5, w1); }
    v.vide = vide; v.use = G.sand || vide ? 0 : Math.max(mix(cout('place', F), cout('monte', F), v.v > 0.8 ? Math.min(4, v.v / monte) : 0), mix(cout('place', F), cout('plat', F), clamp(vite / (9.7 * (1 + 0.8 * F)), 0, 1)));
    if (!G.sand && !v.alerte && p.fuel < max * VERROU.alerte) { v.alerte = true; G.ev.push(['sec'], ['say', 'Réservoir presque vide']); }
    if (vide && !v.dit) { v.dit = true; G.ev.push(['say', 'Réservoir vide : tu redescends']); } else if (!vide) v.dit = false;
  };
})(typeof window !== 'undefined' ? (window.HO = window.HO || {}) : (globalThis.HO = globalThis.HO || {}));
