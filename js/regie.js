// Qualité automatique : la définition d'abord, puis le niveau. Aucun affichage : tests/regie.js l'essaie dans Node.
(function (HO) {
  const LENT = 0.024, PENIBLE = 0.05, FIXE = 1 / 30, SOUS = { high: 'mid', mid: 'low' };
  // image(durée, état) reçoit chaque image ; état = { tier, q, auto, fixe, cap }. fixe = définition choisie par le joueur, on n'y touche pas ; cap = durée d'image imposée par la limite d'images par seconde. Renvoie { tier, q } quand il faut changer, sinon null
  HO.makeRegie = function () {
    let n = 0, t = 0, wait = 1, avant = 0, q0 = 1, essais = 0, repos = 20, gel = 0;
    const out = (tier, q, w) => { wait = w; return { tier, q }; };
    return {
      neuf(w) { n = t = avant = essais = 0; wait = w === undefined ? 1 : w; repos = 20; },
      image(dt, s) {
        if (!(dt < 1.5)) { // une seule : onglet revenu au premier plan ; trois de suite : appareil à l'agonie
          n = t = 0; if (++gel > 2 && s.auto && s.tier !== 'low') { gel = 0; return out('low', s.fixe ? s.q : 0.68, 0.6); } wait = Math.max(wait, gel > 2 ? 0 : 0.5); return null;
        }
        gel = 0;
        if (wait > 0) { wait -= dt; return null; }
        t += dt; n++; if (n < 50 && (t < 1.5 || n < 4)) return null; // appareil très lent : une seconde et demie suffit pour juger
        const m = t / n, bas = s.auto && SOUS[s.tier], was = avant; n = t = avant = 0;
        if (m <= Math.max(LENT, (s.cap || 0) * 1.18)) { essais = 0; return null; }
        if (was && m > was * 0.94) { // moins de pixels n'a rien changé
          const cale = Math.abs(m - FIXE) < 0.0012 && Math.abs(was - FIXE) < 0.0012; // 30 images/s imposées (économie d'énergie) : rien à gagner
          if (!cale || essais > 1) { essais = 0; if (bas && !cale) return out(bas, q0, 0.6); const w = repos; repos = Math.min(300, repos * 3); return s.q === q0 ? (wait = w, null) : out(s.tier, q0, w); }
        }
        if (s.fixe) { if (bas && Math.abs(m - FIXE) > 0.0012) return out(bas, s.q, 0.6); wait = repos; repos = Math.min(300, repos * 3); return null; } // seul le niveau peut baisser ; à 30 images/s pile, c'est l'appareil qui les impose
        if (bas && m > PENIBLE) { essais = 0; return out(bas, Math.min(s.q, 0.85), 0.6); } // trop lent pour y aller par petits pas
        if (s.q > (s.tier === 'low' ? 0.5 : 0.6)) { if (!essais++) q0 = s.q; avant = m; return out(s.tier, s.q * 0.8, 0.4); }
        essais = 0; if (bas) return out(bas, 0.85, 0.6); wait = repos; repos = Math.min(300, repos * 3); return null; // tout est au plus bas
      },
    };
  };
})(typeof window === 'undefined' ? (globalThis.HO = globalThis.HO || {}) : (window.HO = window.HO || {}));
