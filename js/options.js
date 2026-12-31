// Réglages lus en direct par tout le jeu : foule, sons, commandes, image. Le panneau d'options (js/reglages.js) écrit ici, les autres fichiers lisent à chaque image.
// Aucun affichage : tests/options.js essaie dans Node le mélange niveau + choix du joueur, les bornes et les vieilles sauvegardes.
(function (HO) {
  const DEFAUT = {
    foule: 1, // quantité de passants et de voyageurs : 0 (peu) à 2 (énormément)
    son: { general: 1, effets: 1, ambiance: 1, musique: 0.6 },
    verrou: true, // Sauter peut se bloquer
    g: {}, // graphismes choisis à la main, par-dessus le niveau : { res: 0.5 à 1.25, et un numéro de cran par réglage de CRANS }
    perso: null, // dernier mélange personnel { b: niveau de départ, g }, pour y revenir après avoir essayé un niveau tout fait
    autoq: true, // la qualité peut baisser seule quand l'image ralentit
    cadence: 0, // images par seconde au plus, 0 = sans limite
    compteur: false, // affiche les images par seconde
    fov: 0, secousse: 1, sens: 1, inverse: false, // caméra : degrés ajoutés au champ, part des tremblements, sensibilité, axe vertical
    boutons: 1, // taille des boutons tactiles
    calme: null, // moins de mouvements : null = comme le système
  };
  const BORNES = { foule: [0, 2], fov: [-10, 20], secousse: [0, 1], sens: [0.25, 2.5], boutons: [0.8, 1.25] }, CADENCES = [0, 30, 60], RANG = ['low', 'mid', 'high'], clamp = (x, a, b) => Math.max(a, Math.min(b, x)), objet = (o) => !!o && typeof o === 'object' && !Array.isArray(o);

  // ---- Crans de chaque réglage. Les champs portent des noms à eux (eau, vol, veg…) : `miroir`, `pas`, `herbe` et `name` restent ceux du niveau, d'où d'autres fichiers déduisent leurs modèles et leurs shaders
  const CRANS = HO.CRANS = {
    tex: [{ tex: 1024 }, { tex: 2048 }, { tex: 4096 }],
    ombres: [{ ombres: 0, demi: 62, pasO: 0 }, { ombres: 1024, demi: 38, pasO: 2 }, { ombres: 1024, demi: 62, pasO: 1 }, { ombres: 2048, demi: 62, pasO: 1 }], // carte, demi-côté couvert en mètres, refaite toutes les n images
    vue: [{ vue: 900, detail: 0.85, pres: 78, loin: 300 }, { vue: 1500, detail: 1, pres: 100, loin: 460 }, { vue: 2400, detail: 1.25, pres: 130, loin: 680 }, { vue: 3400, detail: 1.5, pres: 165, loin: 900 }],
    veg: [{ veg: [0, 24, 2, 0, 48] }, { veg: [6000, 24, 2, 1.1, 48] }, { veg: [16000, 34, 3, 1.33, 62] }, { veg: [42000, 44, 4, 2.4, 72] }], // touffes, côté du carré, brins par touffe, densité et portée des plantes basses
    reflets: [{ eau: 0, eauTous: false }, { eau: 0.35, eauTous: false }, { eau: 0.5, eauTous: true }], // définition du miroir des lacs, refait à chaque image ou une fois sur deux
    rt: [{ rt: 0 }, { rt: 0.33 }, { rt: 0.5 }],
    brume: [{ vol: 0, rayons: 0, brume: 0.25 }, { vol: 0, rayons: 1, brume: 0.25 }, { vol: 8, rayons: 1, brume: 0.25 }, { vol: 18, rayons: 1, brume: 0.5 }],
    parts: [{ parts: 900 }, { parts: 2200 }, { parts: 4500 }],
  };
  const TELV = [null, null, [12000, 34, 3, 1.1, 62], [31000, 44, 4, 2.4, 72]]; // petit écran : moins de brins pour la même image
  const NIVEAUX = { low: { tex: 0, ombres: 2, vue: 0, veg: 1, reflets: 0, rt: 0, brume: 1, parts: 0 }, mid: { tex: 1, ombres: 2, vue: 1, veg: 2, reflets: 1, rt: 1, brume: 2, parts: 1 }, high: { tex: 2, ombres: 3, vue: 2, veg: 3, reflets: 2, rt: 2, brume: 3, parts: 2 } };

  // app = { tel: téléphone ou tablette, mem: gigaoctets, maxTex, fort: téléphone ou tablette assez puissant pour tout (js/puissance.js), texA: textures qu'Auto s'autorise }
  // Cran le plus haut qu'un niveau tout fait prend de lui-même : au-delà, un téléphone ordinaire risque de manquer de mémoire. À la main, tout est permis sur tous les appareils : le panneau avertit, et la garde de js/puissance.js relance plus bas si la page tombe
  const prudent = HO.prudent = (k, app) => { const n = CRANS[k].length - 1; if (k === 'tex') return app.fort ? 2 : app.tel ? (app.mem <= 2 ? 0 : 1) : app.mem <= 2 ? 1 : 2; return k === 'vue' && app.tel && !app.fort ? n - 1 : n; };
  // Cran de chaque réglage : choix du joueur, sinon celui du niveau
  const crans = HO.crans = (tier, g, app) => { const o = {}, base = NIVEAUX[tier] || NIVEAUX.mid; for (const k in CRANS) { const b = k === 'brume' && tier === 'low' && app.tel ? 0 : k === 'tex' && app.texA !== undefined ? Math.min(base[k], app.texA) : base[k]; o[k] = g && g[k] !== undefined ? g[k] : Math.min(b, prudent(k, app)); } return o; };
  // Réglages en vigueur : la ligne du niveau (js/main.js), complétée et corrigée par les crans
  HO.effectif = (ligne, tier, g, app) => { const c = crans(tier, g, app), o = Object.assign({}, ligne); for (const k in c) Object.assign(o, CRANS[k][c[k]]); if (app.tel && !app.fort && TELV[c.veg]) o.veg = TELV[c.veg]; return o; };
  // Un cran choisi. Revenir à celui du niveau efface le choix ; la définition, elle, reste imposée tant qu'on ne rechoisit pas un niveau
  HO.choisir = (tier, g, k, v, app) => { const o = Object.assign({}, g); o[k] = v; if (k !== 'res') { const b = crans(tier, {}, app)[k]; if (v === b) delete o[k]; } return triG(o); };
  const triG = (g) => { const o = {}; if (!objet(g)) return o; if (Number.isFinite(g.res)) o.res = clamp(Math.round(g.res * 20) / 20, 0.5, 1.25); for (const k in CRANS) if (Number.isFinite(g[k])) o[k] = clamp(Math.round(g[k]), 0, CRANS[k].length - 1); return o; };

  // ---- Sauvegarde : seuls les écarts avec les valeurs d'origine sont écrits ; à la lecture, tout ce qui est faux est ramené dans les bornes ou ignoré
  const OPT = HO.OPT = Object.assign({}, DEFAUT, { son: Object.assign({}, DEFAUT.son), g: {} });
  const net = (k, v, d) => {
    if (k === 'g') return triG(v); if (k === 'perso') return objet(v) && (v.b === 'auto' || RANG.includes(v.b)) && Object.keys(triG(v.g)).length ? { b: v.b, g: triG(v.g) } : null; if (k === 'calme') return typeof v === 'boolean' ? v : null; if (k === 'cadence') return CADENCES.includes(v) ? v : d;
    if (objet(d)) { const o = {}; for (const i in d) o[i] = Number.isFinite(objet(v) ? v[i] : NaN) ? clamp(v[i], 0, 1) : d[i]; return o; }
    if (typeof d === 'boolean') return typeof v === 'boolean' ? v : d; if (typeof d === 'number') { const b = BORNES[k] || [0, Infinity]; return Number.isFinite(v) ? clamp(v, b[0], b[1]) : d; } return v === undefined ? d : v;
  };
  HO.lireOptions = (save) => { const s = save && objet(save.opt) ? save.opt : {}; for (const k in DEFAUT) OPT[k] = net(k, s[k], DEFAUT[k]); return OPT; };
  HO.ecrireOptions = () => { const o = {}; for (const k in DEFAUT) if (JSON.stringify(OPT[k]) !== JSON.stringify(DEFAUT[k])) o[k] = JSON.parse(JSON.stringify(OPT[k])); return o; };
  HO.defautOptions = (...cles) => { for (const k of cles) OPT[k] = net(k, undefined, DEFAUT[k]); };

  // ---- Limite d'images par seconde : dit s'il faut dessiner à cet instant. Le retard n'est pas rattrapé, l'avance d'une fraction de milliseconde est tolérée
  HO.makeCadence = () => { let du = -1e9; return (now, ips) => { if (!ips) return true; const per = 1000 / ips; if (now < du - 1.5) return false; du = now - du > per ? now + per : du + per; return true; }; };
})(typeof window === 'undefined' ? (globalThis.HO = globalThis.HO || {}) : (window.HO = window.HO || {}));
