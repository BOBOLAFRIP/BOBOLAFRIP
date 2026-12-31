// Qualité automatique : la définition d'abord, puis le niveau, vers le bas dès que l'image ralentit, vers le haut quand la marge est prouvée. Aucun affichage : tests/regie.js l'essaie dans Node.
(function (HO) {
  const LENT = 0.024, PENIBLE = 0.05, FIXE = 1 / 30, SOUS = { high: 'mid', mid: 'low' }, VISE = 0.78 / 60, SAUT = 1.7, JUSTE = 0.0182, BUT = 0.0145; // VISE : travail d'une image à ne pas dépasser en montant ; SAUT : ce que coûte un niveau de plus
  // Entre JUSTE et LENT (42 à 55 images par seconde), le jeu est jouable mais pas fluide : la définition seule descend, par petits pas, jusqu'à un travail de BUT secondes par image. Si moins de pixels n'allège rien, elle est rendue
  // image(durée, état) reçoit chaque image ; état = { tier, q, auto, fixe, cap }. fixe = définition choisie par le joueur, on n'y touche pas ; cap = durée d'image imposée par la limite d'images par seconde. Renvoie { tier, q } quand il faut changer, sinon null
  // Pour monter, il faut en plus : travail = secondes de calcul et de dessin d'une image, quand on vient d'en mesurer une (une image de 16,7 ms ne prouve rien : c'est l'écran qui attend) ; max = définition la plus haute ;
  // monte = niveau au-dessus, s'il est permis. La réponse { …, monte } annonce qu'il tiendrait : le monde n'est rebâti qu'au menu. min et depart remplacent le plancher et la définition d'arrivée d'un niveau
  HO.makeRegie = function () {
    let n = 0, t = 0, wait = 1, avant = 0, q0 = 1, essais = 0, repos = 20, gel = 0;
    let tr = [], aise = 0, dort = 6, essai = null, mur = 9, patience = 30, dit = false, net = 0 /* définition la plus haute déjà vue : en dessous, 60 images par seconde suffisent pour remonter, même sur un écran à 120 */, mou = 0, doux = null, bloc = 0, paix = 30; // mou : secondes passées juste sous 60 ; doux : baisse légère à juger ; bloc, paix : attente quand elle n'a servi à rien ; montée : derniers travaux mesurés, secondes d'aisance, attente avant d'essayer, essai en cours, définition qui s'est montrée trop lourde
    const out = (tier, q, w) => { wait = w; tr = []; return { tier, q }; }, rate = (q) => { mur = Math.min(mur, q); dort = Math.max(dort, patience); patience *= 2.5; aise = 0; };
    function monter(s, m, d) {
      if (dort > 0 && (dort -= d) <= 0) mur = 9; if (essai && (essai.t += d) > 15) essai = null; if (!s.max || essai || dort > 0 || patience > 1200 || m > Math.max(0.0195, (s.cap || 0) * 1.1) || tr.length < 5) return null;
      const c = tr.slice().sort((a, b) => b - a)[1], but = m < 0.0125 && s.q >= net * 0.97 ? m * 0.85 : Math.max(VISE, (s.cap || 0) * 0.6), k = but / c, haut = Math.min(s.max, mur * 0.97); if (k < 1.12) { aise = 0; return null; } if ((aise += d) < 4) return null; // le plus long de tous ne compte pas : une image isolée peut trébucher ; un écran à 120 Hz bien suivi le reste
      if (!s.fixe && s.q < haut * 0.97) { aise = 0; const q = Math.min(haut, s.q * Math.min(1.25, Math.sqrt(k))); essai = { de: s.q, a: q, t: 0 }; return out(s.tier, q, 0.5); }
      if (s.monte && !dit && aise > 10 && k > SAUT) { dit = true; aise = 0; return { tier: s.tier, q: s.q, monte: s.monte }; } return null;
    }
    function viser(s, m, d) {
      if (bloc > 0) bloc -= d; if (s.fixe || s.cap > 0.0175) { mou = 0; doux = null; return null; }
      const l = tr.slice().sort((a, b) => a - b), w = l.length > 1 ? l[l.length >> 1] : 0; // travail médian ; 0 : pas encore mesuré
      if (doux && (w || (doux.t += d) > 6)) { const e = doux; doux = null; if (m > JUSTE && m > e.m * (1 - 0.3 * (1 - (s.q / e.de) ** 2))) { bloc = paix; paix = Math.min(120, paix * 3); mou = 0; return out(s.tier, e.de, 0.6); } } // le calcul ou les triangles freinent, pas les pixels : on rend la netteté
      if (m <= JUSTE) { mou = 0; return null; } if (bloc > 0 || doux) return null; const bas = Math.max(s.min || 0, 0.55); if (s.q <= bas * 1.01) return null;
      if ((mou += d) < 2 || (!w && mou < 6)) return null; if (w && w < 0.0155) return null; mou = 0; // peu de travail et pourtant des images longues : ce sont des à-coups, pas un manque de puissance
      const q = Math.max(bas, s.q * Math.max(0.8, Math.min(0.92, Math.sqrt(BUT / (w || m))))); doux = { de: s.q, w, m, t: 0 }; mur = Math.min(mur, s.q); dort = Math.max(dort, patience); aise = 0; return out(s.tier, q, 0.5); // jamais entre 93 et 99 % : l'agrandissement net n'y sert pas et l'image serait plus molle
    }
    return {
      neuf(w) { n = t = avant = essais = 0; wait = w === undefined ? 1 : w; repos = 20; tr = []; aise = 0; dort = 6; essai = null; mur = 9; patience = 30; dit = false; net = 0; mou = bloc = 0; doux = null; paix = 30; },
      image(dt, s) {
        const min = s.min || (s.tier === 'low' ? 0.5 : 0.6), arrive = s.depart || 0.85;
        if (!(dt < 1.5)) { // une seule : onglet revenu au premier plan ; trois de suite : appareil à l'agonie
          n = t = 0; tr = []; aise = 0; if (++gel > 2 && s.auto && s.tier !== 'low') { gel = 0; return out('low', s.fixe ? s.q : arrive * 0.8, 0.6); } wait = Math.max(wait, gel > 2 ? 0 : 0.5); return null;
        }
        gel = 0; net = Math.max(net, s.q);
        if (wait > 0) { wait -= dt; return null; } if (s.travail > 0) { tr.push(s.travail); if (tr.length > 8) tr.shift(); }
        t += dt; n++; if (n < 50 && (t < 1.5 || n < 4)) return null; // appareil très lent : une seconde et demie suffit pour juger
        const m = t / n, d = t, bas = s.auto && SOUS[s.tier], was = avant, lourd = tr.length > 1 && Math.min(...tr) > 0.02, impose = Math.abs(m - FIXE) < 0.0012 && !lourd; n = t = avant = 0; // lourd : le travail mesuré explique à lui seul la lenteur
        if (essai && !s.fixe && m > Math.max(0.0185, (s.cap || 0) * 1.12)) { const e = essai; essai = null; rate(e.a); return out(s.tier, e.de, 0.6); } // la marge n'y était pas : on revient d'où l'on vient, et l'on attend de plus en plus longtemps
        if (m <= Math.max(LENT, (s.cap || 0) * 1.18)) { essais = 0; return viser(s, m, d) || monter(s, m, d); }
        mou = 0; doux = null; aise = 0; if (!impose) { mur = Math.min(mur, s.q); dort = Math.max(dort, patience); }
        if (was && m > was * 0.94) { // moins de pixels n'a rien changé
          const cale = impose && Math.abs(was - FIXE) < 0.0012; // 30 images/s imposées (économie d'énergie) : rien à gagner
          if (!cale || essais > 1) { essais = 0; if (bas && !cale) return out(bas, q0, 0.6); const w = repos; repos = Math.min(300, repos * 3); return s.q === q0 ? (wait = w, null) : out(s.tier, q0, w); }
        }
        if (impose && (s.eco || (tr.length > 1 && tr.slice().sort((a, b) => a - b)[tr.length >> 1] < 0.0165))) return null; // l'appareil impose 30 images/s et travaille peu : baisser n'y changerait rien
        if (s.fixe) { if (bas && !impose) return out(bas, s.q, 0.6); wait = repos; repos = Math.min(300, repos * 3); return null; } // seul le niveau peut baisser ; à 30 images/s pile, c'est l'appareil qui les impose
        if (bas && m > PENIBLE) { essais = 0; return out(bas, Math.min(s.q, arrive), 0.6); } // trop lent pour y aller par petits pas
        if (s.q > min) { if (!essais++) q0 = s.q; avant = m; return out(s.tier, s.q * 0.8, 0.4); }
        essais = 0; if (bas) return out(bas, arrive, 0.6); wait = repos; repos = Math.min(300, repos * 3); return null; // tout est au plus bas
      },
    };
  };
})(typeof window === 'undefined' ? (globalThis.HO = globalThis.HO || {}) : (window.HO = window.HO || {}));
