// Voile de voyage : arriver dans une région, c'est y faire naître la ville, la foule et le sol d'un coup (jusqu'à 0,4 s d'un seul tenant).
// Le voile se ferme avant, laisse passer ce travail, attend que le sol soit là et que les images s'enchaînent, puis se lève.
(function (HO) {
  const LEVE = 0.4, MAX = 2.6; // secondes : le voile qui se lève ; attente la plus longue, quoi qu'il arrive
  HO.makeVoyage = function (doc) {
    const el = doc.createElement('div'), nom = doc.createElement('p'); el.id = 'voyage'; el.setAttribute('role', 'status'); el.append(nom);
    el.style.cssText = 'position:fixed;inset:0;z-index:20;display:none;place-items:center;pointer-events:none;background:radial-gradient(circle at 50% 42%,#1d3a47,#0b181f 72%);color:#f3e7cf';
    nom.style.cssText = 'margin:0;padding:0 24px;font-family:inherit;font-size:clamp(20px,5vw,30px);text-align:center;letter-spacing:.02em'; doc.body.append(el);
    let on = false, n = 0, bon = 0, t = 0, fin = 0, secours = 0;
    const leve = () => { clearTimeout(secours); on = false; el.style.transition = `opacity ${LEVE}s ease-out`; el.style.opacity = 0; clearTimeout(fin); fin = setTimeout(() => { el.style.display = 'none'; }, LEVE * 1000 + 60); };
    const api = {
      get on() { return on; },
      // Ferme le voile, laisse le navigateur le peindre, puis seulement fait le travail lourd
      pars(texte, fais) {
        if (on) return; on = true; n = bon = t = 0; clearTimeout(fin); nom.textContent = texte || ''; el.style.transition = 'none'; el.style.opacity = 1; el.style.display = 'grid';
        let fait = false; const va = () => { if (fait) return; fait = true; t = 0; n = 1; secours = setTimeout(leve, MAX * 1000 + 1500); /* mis en pause ou contexte perdu : plus d'image, le voile s'ouvre quand même */ fais(); }; requestAnimationFrame(() => requestAnimationFrame(va)); setTimeout(va, 250); // onglet en veille : pas d'image, mais le voyage a lieu
      },
      // À chaque image dessinée sous le voile ; pret() dit si le sol est en place. Rend true tant que le voile cache le jeu
      image(raw, pret) {
        if (!on) return false; if (!n) return true; t += Math.min(raw, 0.5); n++; bon = pret() && raw < 0.05 ? bon + 1 : 0; if (n < 4 || (bon < 3 && t < MAX)) return true;
        leve(); return false;
      },
    }; return api;
  };
})(typeof window === 'undefined' ? (globalThis.HO = globalThis.HO || {}) : window.HO);
