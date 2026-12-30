// Rues de Port-Altaïr, sans affichage : plan du sol (chaussées, trottoirs, place, parc, gare) et mobilier cassable.
// Coordonnées locales : (u, v) = (x, z) moins le centre de la ville. Le dessin est dans js/voirie.js. Testé par tests/rues.js.
(function (HO) {
  const C = HO.CITE, hyp = Math.hypot, abs = Math.abs, S = Math.sin, K = Math.cos, PI = Math.PI, mod = (a, n) => ((a % n) + n) % n;
  // [résistance, matière des débris, bois, bascule d'un bloc]
  const MOBILIER = { lampadaire: [1, 'metal', 0, 1], luciole: [0.6, 'metal', 0, 1], assise: [0.8, 'wood', 1], poubelle: [0.5, 'metal'], borne: [0.6, 'metal'], terminal: [0.8, 'metal'], abri: [1.6, 'metal'], bac: [1, 'stone'], vase: [2, 'stone'], tablee: [0.6, 'wood', 1], echoppe: [1.5, 'wood', 1], kiosque: [2.5, 'metal'], enseigne: [0.6, 'metal'], reclame: [1.2, 'metal', 0, 1], pylone: [3, 'metal'], fronton: [3, 'metal'], arceau: [1.5, 'metal'], vasque: [2, 'stone'], bassin: [5, 'stone'], haie: [0.7, 'leaf', 1], massif: [0.4, 'leaf', 1], toboggan: [1, 'metal'], balancoire: [1, 'metal'], ressort: [0.4, 'metal'], manege: [1, 'metal'], navette: [5, 'metal'], vigie: [4, 'metal', 0, 1], conteneur: [2, 'metal'], balise: [0.3, 'metal'] };
  Object.assign(HO.MEUBLES, MOBILIER); HO.MOBILIER = MOBILIER;

  // ---- Plan du sol, le même que dans le shader de js/voirie.js
  const VERT = { '1,2': 1, '1,3': 2 }, bloc = (u, v) => { const i = Math.floor((u + 100) / 40), j = Math.floor((v + 100) / 40); return i < 0 || j < 0 || i > 4 || j > 4 ? '' : i + ',' + j; };
  const coin = (a, b) => { const p = 1.4 - a, q = 1.4 - b; return 1.4 - hyp(Math.max(p, 0), Math.max(q, 0)) - Math.min(Math.max(p, q), 0); };
  // Distance à la bordure : négative sur la chaussée, positive sur le trottoir
  function bordure(u, v) {
    const o = Math.max(abs(u), abs(v)) - 103.6; if (o > 0) return coin(o, Math.min(v > 0 ? abs(u - 20) - 3.6 : 99, u > 0 ? abs(v + 20) - 3.6 : 99));
    return coin(abs(mod(u, 40) - 20) - 3.6, abs(mod(v, 40) - 20) - 3.6);
  }
  const allee = (n, a, b) => { const r = hyp(a, b), c = Math.min(abs(a), abs(b)); return n === 1 ? (r > 5 && r < 6.9) || (r > 5 && c < 1.15) : r < 7.7 || c < 1.15; };
  // Nature du sol : 'rue', 'trottoir', 'dalle' (cours), 'place', 'gare', 'allee', 'pelouse', ou null hors de la ville
  HO.solVille = function (x, z) {
    const u = x - C.x, v = z - C.z, m = Math.max(abs(u), abs(v)); if (m > 146) return null; const k = bordure(u, v); if (m > 103.6) return k > 2 ? null : k < 0 ? 'rue' : 'trottoir';
    if (k < 0) return 'rue'; if (k < 2) return 'trottoir'; const b = bloc(u, v), n = VERT[b]; if (!n) return b === '2,2' ? 'place' : b === '4,4' ? 'gare' : 'dalle';
    return allee(n, mod(u + 20, 40) - 20, mod(v + 20, 40) - 20) ? 'allee' : 'pelouse';
  };
  // Valeur de chemin lue par js/land.js : tout ce qui est dur repousse herbes et fougères
  HO.routeVille = (x, z) => { const s = abs(x - C.x) < 146 && abs(z - C.z) < 146 ? HO.solVille(x, z) : null; return s ? (s === 'pelouse' ? 0 : 0.9) : undefined; };
  // Fenêtre de sol (herbe, rayons, mini-carte) : [rouge, vert, bleu]
  const TEINTE = { rue: [0.055, 0.058, 0.066], trottoir: [0.2, 0.195, 0.19], dalle: [0.14, 0.138, 0.14], place: [0.22, 0.2, 0.18], gare: [0.12, 0.122, 0.13], allee: [0.3, 0.24, 0.17], pelouse: [0.05, 0.13, 0.052] };
  HO.TEINTES_VILLE = TEINTE; HO.teinteVille = (x, z) => { const s = HO.solVille(x, z); return s && TEINTE[s]; };

  // ---- Noms des boutiques et réclames : l'ordre donne la case de l'atlas dessiné par js/voirie.js
  HO.ENSEIGNES = ['BOULANGERIE DU PHARE', 'CAFÉ DES BRUMES', 'L’ENCRIER', 'AU FIL DU VENT', 'TORRÉFACTION 27', 'FLEURS D’ASHKAR', 'NOUILLES STELLAIRES', 'ATELIER VOLTA', 'PHARMACIE', 'HÔTEL ALTAÏR', 'LE NUAGE AFFINÉ', 'OPTIQUE PRISME', 'LA BONNE SOUDURE', 'CINÉMA LE HALO', 'POISSONS DU CIEL', 'CHEZ LUCIOLE', 'PLANCHES & VOLTIGE', 'LE PETIT CRATÈRE', 'DISQUES ORBITE', 'BAINS DE LUMIÈRE', 'GLACES GIVREMONT', 'TISSUS MIRAGE', 'LE DERNIER QUAI', 'HORLOGERIE LENTE', 'JOUETS COMÈTE', 'BAR LE ZÉNITH', 'ÉPICERIE BRUMEVAL', 'STUDIO NÉON', 'RÉPARE-DRONES', 'THÉ & TEMPÊTES', 'PORT-ALTAÏR', 'GARE DES NAVETTES'];
  HO.RECLAMES = 8;

  // ---- Mobilier : appelé par land.js une fois les immeubles posés
  HO.villeRues = function (ctx, s) {
    const { put, cyl, box, on, take } = ctx, solids = ctx.solides ? ctx.solides() : ctx.solids, X = C.x, Z = C.z, Y = s.y, NO = [0, 0, 0], r = HO.maths.rng(27182), GRIS = [0.2, 0.21, 0.24], PIERRE = [0.4, 0.38, 0.36], BOIS = [0.3, 0.18, 0.1], FEUILLE = [0.08, 0.17, 0.06], premier = solids ? solids.length : 0; for (let i = 0; i < 5; i++) r();
    const pris = (C.portes || []).map((q) => [q.x + S(q.a) * 1.3 - X, q.z + K(q.a) * 1.3 - Z, 1.5]), libre = (u, v, R) => pris.every((q) => hyp(q[0] - u, q[1] - v) > q[2] + R), note = (u, v, R) => { pris.push([u, v, R]); take(X + u, Z + v, R); };
    const rond = (k, u, v, R, h, col, o) => { note(u, v, R); return cyl(k, X + u, Z + v, R, Y - 0.1, Y + h, col || GRIS, Object.assign({ v: r(), turn: 0 }, o)); };
    const cube = (k, u, v, hx, h, hz, a, col, o) => { note(u, v, Math.min(hx, hz) + 0.2); return box(k, X + u, Y + h / 2 - 0.05, Z + v, hx, h / 2 + 0.05, hz, a || 0, col || GRIS, Object.assign({ v: r() }, o)); };
    const fleurs = (u, v) => { note(u, v, 0.85); return put({ t: 'sph', kind: 'massif', x: X + u, z: Z + v, y: Y + 0.2, r: 0.8, y0: Y - 0.1, y1: Y + 0.5, col: FEUILLE, emi: NO, turn: r() * 6.28, v: r(), mou: true }); }; // on traverse les fleurs
    // Arbre : mêmes données que la végétation, donc même dessin
    const SP = [{ r: 0.38, h: 5.2, y: 5.9, c: 2.5 }, { r: 0.62, h: 4.6, y: 5.6, c: 3.4, feu: [0.5, 0.2, 0.05] }, { r: 0.2, h: 7.6, y: 7.2, c: 1.7, feu: [0.85, 0.55, 0.1] }, { r: 0.5, h: 5, y: 5.2, c: 3, feu: [0.2, 0.36, 0.12] }];
    const arbre = (sp, u, v, k, o) => { const q = SP[sp], warm = r(), t = cyl('tree', X + u, Z + v, q.r * k, Y - (o && o.pot ? 0 : 0.5), Y + q.h * k, sp === 2 ? [0.55, 0.52, 0.46] : [0.2, 0.13, 0.1], Object.assign({ k, turn: r() * 6.28, warm, sp, feu: q.feu }, o)); note(u, v, q.r * k + 0.5); put({ t: 'sph', kind: 'leaves', x: X + u, z: Z + v, y: Y + q.y * k, r: q.c * k, col: sp ? q.feu : warm < 0.72 ? [0.75, 0.16, 0.08] : [0.8, 0.42, 0.08], emi: NO, of: t }); return t; };
    // Lampadaires : leur numéro est leur case dans la texture d'allumage du shader (js/voirie.js)
    const lampes = s.lampes = [], lampe = (k, u, v, a, lx, ly, R, h) => { const l = rond(k, u, v, R, h, GRIS, { turn: a, emi: NO }); l.lx = lx; l.ly = ly; lampes.push(l); return l; };

    // ---- Rues : axe i, tronçon j, côté k. La bande de mobilier longe la bordure sur 60 cm, le reste du trottoir est libre
    for (let f = 0; f < 2; f++) for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
      const av = j === 5 && (f ? i === 2 : i === 3); if (j === 5 && !av) continue; const a = C.rues[i], c = -80 + 40 * j;
      for (const k of [-1, 1]) {
        const P = (t, e) => (f ? [c + t, a + k * e] : [a + k * e, c + t]), yaw = f ? (k > 0 ? 0 : PI) : k * PI / 2, side = k > 0 ? i : i - 1, voisin = side < 0 || side > 4 || av ? '' : f ? j + ',' + side : side + ',' + j, ouvert = voisin === '2,2' || voisin === '4,4' || VERT[voisin];
        { const [u, v] = P(8 * k, 3.95); lampe('lampadaire', u, v, yaw, j * 2 + (k > 0 ? 1 : 0), f * 6 + i, 0.11, 5.6); }
        const objet = (kind, t) => {
          const [u, v] = P(t, 3.92); if (kind === 'arbre') { if (libre(u, v, 0.6)) arbre(2, u, v, 0.74 + r() * 0.14, { grille: 1 }); return; }
          const large = { abri: 1.7, assise: 0.85, bac: 0.8, terminal: 0.42 }[kind] || 0.3; if (!libre(u, v, large)) return;
          if (kind === 'abri') cube('abri', u, v, 1.7, 2.45, 0.12, yaw); else if (kind === 'assise') cube('assise', u, v, 0.8, 0.46, 0.21, yaw, BOIS); else if (kind === 'bac') cube('bac', u, v, 0.75, 0.62, 0.23, yaw, PIERRE); else if (kind === 'terminal') cube('terminal', u, v, 0.36, 2.05, 0.09, yaw); else if (kind === 'poubelle') rond('poubelle', u, v, 0.21, 0.95, GRIS, { turn: yaw }); else if (kind === 'reclame') rond('reclame', u, v, 0.16, 3.1, GRIS, { turn: yaw + PI / 2 }); };
        if (av) { objet('arbre', -k * 2); objet('bac', k * 3); continue; } const beau = i === 2 || i === 3;
        if (beau) { for (const t of [-11.4, 3.3]) objet('arbre', t * k); objet('assise', -8.2 * k); objet('poubelle', -6.6 * k); objet(r() < 0.5 ? 'bac' : 'terminal', 5.9 * k); if (r() < 0.6) objet('reclame', -3 * k); }
        else { const q = r(), t0 = -8 * k; objet(q < 0.3 ? 'abri' : q < 0.62 ? 'reclame' : 'terminal', t0); objet('poubelle', t0 - 2.5 * k); if (!ouvert || r() < 0.5) { objet(r() < 0.6 ? 'bac' : 'assise', 4.6 * k); objet(r() < 0.5 ? 'assise' : 'bac', -4.4 * k); } objet('bac', 11 * k); if (r() < 0.6) objet('assise', -11.4 * k); }
      }
      // Potelets aux carrefours, le long de l'arrondi
      if (!f && i > 0 && i < 5 && j > 0 && j < 5) for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (const w of [0.32, 1.25]) rond('borne', a + p * (5 - 1.06 * K(w)), C.rues[j] + q * (5 - 1.06 * S(w)), 0.09, 0.92);
    }

    // ---- Grand-place : anneau de lumière porté par quatre pylônes, vasques en couronne ouverte sur les quatre axes
    { const pyl = [0, 1, 2, 3].map((i) => { const a = PI / 4 + i * PI / 2; return cube('pylone', K(a) * 9.4, S(a) * 9.4, 0.3, 8.1, 0.3, -a, GRIS, { fin: 1 }); }), n = 16, h = 9.4 * Math.tan(PI / n);
      for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 2 * PI, b = box('arceau', X + K(a) * 9.4, Y + 8.3, Z + S(a) * 9.4, h, 0.3, 0.34, -a + PI / 2, GRIS, { v: r(), emi: [0.6, 2.2, 2.6] }); on(pyl[i >> 2], b); }
      for (let q = 0; q < 4; q++) for (let i = 0; i < 4; i++) { const a = PI / 4 + q * PI / 2 + (i - 1.5) * 0.226; cube('vasque', K(a) * 6.2, S(a) * 6.2, 0.7, 0.62, 0.5, -a + PI / 2, PIERRE, { bout: i === 0 ? -1 : i === 3 ? 1 : 0 }); }
      for (const [p, q] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { const v = rond('vase', p * 12.5, q * 12.5, 0.95, 0.62, PIERRE); on(v, arbre(0, p * 12.5, q * 12.5, 0.8 + r() * 0.12, { pot: 1 })); cube('assise', p * 10.3, q * 10.3, 0.8, 0.46, 0.21, Math.atan2(-p, -q), BOIS); rond('poubelle', p * 11.4, q * 9.4, 0.21, 0.95); }
      let m = 0; for (const q of [-1, 1]) { for (const u of [-8.4, -4.9, 4.9, 8.4]) cube('echoppe', u, q * 12.7, 1.4, 1, 0.55, q > 0 ? PI : 0, BOIS, { no: m++ }); for (const v of [-7.6, -4.2, 4.2, 7.6]) rond('tablee', q * 12.2, v, 0.85, 0.76, BOIS, { turn: r() * 6 }); cube('terminal', q * 13.4, 2.7, 0.36, 2.05, 0.09, q * PI / 2); } }

    // ---- Parc : bassin et jardins au sud de l'allée, aire de jeux au nord
    for (const [n, pu, pv] of [[0, -40, 0], [1, -40, 40]]) {
      for (const [p, q] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { lampe('luciole', pu + p * 8, pv + q * 8, Math.atan2(-p, -q), (q > 0 ? 2 : 0) + (p > 0 ? 1 : 0), 12 + n, 0.08, 3.3);
        for (const t of [4.9, 10.6]) { const L = 2.75; cube('haie', pu + p * 13.9, pv + q * t, L, 0.95, 0.36, PI / 2, FEUILLE); cube('haie', pu + p * t, pv + q * 13.9, L, 0.95, 0.36, 0, FEUILLE); } }
      const pose = (sp, u, v, k) => { if (libre(pu + u, pv + v, 0.9)) arbre(sp, pu + u, pv + v, k); };
      if (!n) { rond('bassin', pu, pv, 4.5, 0.42, PIERRE, { emi: NO }); for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; cube('assise', pu + K(a) * 7.55, pv + S(a) * 7.55, 0.8, 0.46, 0.21, Math.atan2(-K(a), -S(a)), BOIS); for (const e of [-0.42, 0.42]) fleurs(pu + K(a + e) * 8.6, pv + S(a + e) * 8.6); }
        pose(3, 10.2, -4.6, 0.95); pose(3, -4.4, 10.8, 0.85); pose(0, -10.6, -5, 0.95); pose(1, 11, 11, 0.8); pose(2, -11.3, 11.2, 0.9); pose(2, -9.6, 11.9, 0.75); pose(0, -11.4, -11.2, 0.85); pose(0, 5, -11, 0.8); pose(2, 11.6, -10.8, 0.85); pose(0, 10.8, 5.2, 0.8); }
      else { cube('toboggan', pu - 2.9, pv - 2.4, 0.5, 1.5, 1.9, 0.5, GRIS); cube('balancoire', pu + 3.1, pv - 2.2, 1.75, 2.3, 0.35, -0.6, GRIS); rond('manege', pu + 2.2, pv + 3, 1.15, 0.5, GRIS); for (const [u, v] of [[-3.6, 2.2], [-2.1, 4]]) rond('ressort', pu + u, pv + v, 0.32, 0.8, GRIS, { turn: r() * 6 });
        for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; cube('assise', pu + K(a) * 8.6, pv + S(a) * 8.6, 0.8, 0.46, 0.21, Math.atan2(-K(a), -S(a)), BOIS); fleurs(pu + K(a + 0.45) * 9.4, pv + S(a + 0.45) * 9.4); }
        pose(1, -10.8, -10.6, 0.8); pose(0, 10.9, -10.9, 0.95); pose(0, 11.1, 5, 0.8); pose(0, -5, 11, 0.85); pose(2, 5.2, 11.4, 0.9); pose(2, 11.4, 11.4, 0.85); pose(2, -11.4, 4.9, 0.9); pose(0, -11, 10.9, 0.85); pose(0, 4.8, -11.3, 0.75); } }

    // ---- Gare des navettes : deux navettes garées, balises, mât de contrôle, conteneurs
    { const u = 80, v = 80; for (const p of [-1, 1]) cube('navette', u + p * 9.4, v - 9.2, 1.45, 2.5, 3.3, Math.atan2(-p, 1), [0.6, 0.6, 0.62], { no: p > 0 ? 1 : 0 }); rond('vigie', u - 11.6, v + 11.4, 0.8, 14.5, GRIS);
      for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * 2 * PI; rond('balise', u + K(a) * 7.9, v + S(a) * 7.9, 0.13, 0.22, GRIS, { emi: [2.2, 1.1, 0.3] }); }
      [[11.6, 11.9, 0], [11.6, 10.1, 0.06], [8.9, 12.2, 0.9]].forEach(([a, b, t], i) => cube('conteneur', u + a, v + b, 1.2, 1.35, 0.75, t, GRIS, { no: i })); for (const [p, q] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) lampe('luciole', u + p * 13.4, v + q * 5, 0, (q > 0 ? 2 : 0) + (p > 0 ? 1 : 0), 14, 0.08, 3.3); cube('kiosque', u, v + 12.6, 1.7, 3, 0.95, PI, GRIS, { no: 31 }); cube('assise', u - 4.4, v + 13.2, 0.8, 0.46, 0.21, PI, BOIS); cube('assise', u + 4.4, v + 13.2, 0.8, 0.46, 0.21, PI, BOIS); }

    // ---- Portes de la ville, à cheval sur les deux avenues venues de la campagne
    for (const [u, v, a] of [[20, 131, 0], [131, -20, PI / 2]]) { const q = [-1, 1].map((k) => cube('pylone', u + K(a) * k * 6.5, v - S(a) * k * 6.5, 0.55, 7.4, 0.55, a, GRIS, { porte: k })), t = box('fronton', X + u, Y + 8.05, Z + v, 7.3, 0.7, 0.4, a, GRIS, { v: r(), emi: [0.4, 1.4, 1.6] }); for (const p of q) on(p, t); }

    // ---- Ceinture verte entre la ville et la campagne ; les deux avenues restent dégagées
    for (let n = 0, t = 0; n < 78 && t < 900; t++) { const a = r() * 2 * PI, R = 112 + r() * 36, u = K(a) * R * 1.02, v = S(a) * R * 1.02, m = Math.max(abs(u), abs(v)); if (m < 110 || hyp(u, v) > 149 || (v > 90 && abs(u - 20) < 9.5) || (u > 90 && abs(v + 20) < 9.5) || !libre(u, v, 3.2)) continue; const q = r(); arbre(q < 0.5 ? 0 : q < 0.72 ? 2 : q < 0.9 ? 1 : 3, u, v, 0.8 + r() * 0.5); n++; }

    // ---- Enseignes en drapeau : perpendiculaires aux façades, au-dessus des têtes ; elles tombent avec leur étage
    if (solids) { let no = 0; const murs = []; for (let i = s.first || 0; i < premier; i++) { const b = solids[i]; if (b.t !== 'box' || b.hy < 1.6 || b.y0 > Y + 5.4 || b.y1 < Y + 8.4) continue; const c = abs(K(b.yaw)), n = abs(S(b.yaw)); if (c > 0.02 && n > 0.02) continue; murs.push([b, b.x - X, b.z - Z, c > 0.5 ? b.hx : b.hz, c > 0.5 ? b.hz : b.hx]); }
      for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { if (i + ',' + j === '2,2' || i + ',' + j === '4,4' || VERT[i + ',' + j]) continue; const cu = -80 + 40 * i, cv = -80 + 40 * j;
        for (let q = 0; q < 4; q++) { const du = [0, 1, 0, -1][q], dv = [1, 0, -1, 0][q]; for (const t of [-10.5, 10.5]) { let best = null, bd = 6; for (const m of murs) { const lat = du ? m[2] - cv : m[1] - cu, w = du ? m[4] : m[3], face = du ? (m[1] - cu) * du + m[3] : (m[2] - cv) * dv + m[4], recul = 14.6 - face; if (recul > -0.5 && recul < bd && w > 1.5) { const p = Math.max(lat - w + 0.5, Math.min(lat + w - 0.5, t)); if (abs(p - t) < 5) { bd = recul; best = [m, p, face]; } } }
          if (!best || r() < 0.2) continue; const h = 1.35 + 0.35 * r(), e = best[2] + 0.68, w = box('enseigne', X + cu + (du ? du * e : best[1]), Y + 5.1 + h, Z + cv + (dv ? dv * e : best[1]), 0.42, h, 0.09, Math.atan2(du, dv) + PI / 2, GRIS, { v: r(), no: no++ % 30, emi: [0.5, 0.4, 0.3] }); on(best[0][0], w); } } } }

    // ---- Cours d'immeubles : arbres en pot, tablées, bancs et bacs là où il reste de la place, à l'écart des murs, des portes et des escaliers
    if (solids) { const q = HO.maths.rng(5150), pres = solids.slice(s.first || 0, premier).filter((b) => b.role === 'cite' && b.y0 < Y + 2.6 && b.y1 > Y + 0.4 && b.f !== 'cour'), loin = (b, x, z) => { const dx = x - b.x, dz = z - b.z; if (b.t === 'cyl') return hyp(dx, dz) - b.r; const c = K(b.yaw), n = S(b.yaw); return hyp(Math.max(0, abs(dx * c - dz * n) - b.hx), Math.max(0, abs(dx * n + dz * c) - b.hz)); };
      for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const k = i + ',' + j; if (k === '2,2' || k === '4,4' || VERT[k]) continue; const cu = -80 + 40 * i, cv = -80 + 40 * j, ici = (b) => abs(b.x - X - cu) < 21 && abs(b.z - Z - cv) < 21, voisins = pres.filter(ici), dessus = solids.slice(s.first || 0, premier).filter((b) => b.role === 'cite' && b.f !== 'cour' && b.kind !== 'mobilier' && ici(b)); let n = 0;
        for (let t = 0; t < 90 && n < 9; t++) { const u = cu + (q() - 0.5) * 25.2, v = cv + (q() - 0.5) * 25.2, d = voisins.reduce((m, b) => Math.min(m, loin(b, X + u, Z + v) - (b.kind === 'marches' ? 0.9 : 0)), 99); if (d < 1.95 || dessus.some((b) => loin(b, X + u, Z + v) < 0.6)) continue; /* ni dans un rez-de-chaussée ouvert, ni sous un surplomb */ const o = q();
          if (o < 0.36 && d > 2.5) { if (!libre(u, v, 1.7)) continue; const p = rond('vase', u, v, 0.95, 0.62, PIERRE); on(p, arbre(q() < 0.5 ? 2 : 0, u, v, 0.52 + q() * 0.14, { pot: 1 })); } else if (o < 0.6 && d > 2.4) { if (!libre(u, v, 1.6)) continue; rond('tablee', u, v, 0.85, 0.76, BOIS, { turn: q() * 6 }); }
          else if (o < 0.82) { if (!libre(u, v, 1.4)) continue; cube('assise', u, v, 0.8, 0.46, 0.21, Math.floor(q() * 4) * PI / 2, BOIS); } else { if (!libre(u, v, 1.4)) continue; cube('bac', u, v, 0.75, 0.62, 0.23, q() < 0.5 ? 0 : PI / 2, PIERRE); } n++; } } }
  };
})(typeof window !== 'undefined' ? (window.HO = window.HO || {}) : (globalThis.HO = globalThis.HO || {}));
