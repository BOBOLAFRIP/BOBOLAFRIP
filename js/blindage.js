// Armure de nanites : l'enfiler, la retirer, ce qu'elle change. Aucun affichage (le dessin est dans js/armure.js).
(function (HO) {
  // Teintes : plaque principale, plaque secondaire, sous-couche, lumière
  HO.TEINTES = [
    { name: 'Braise', a: '#a8401a', b: '#727a86', c: '#23262c', lum: '#7fe9ff' },
    { name: 'Nuit', a: '#1a2130', b: '#5b6675', c: '#0e1014', lum: '#5fb4ff' },
    { name: 'Givre', a: '#c9d3da', b: '#5d7f9c', c: '#2b3138', lum: '#8ffcff' },
    { name: 'Jade', a: '#12463a', b: '#a98a4a', c: '#1a1d1c', lum: '#8dffb0' },
  ];
  const MET = 1.7, OTE = 1.2; // durées, en secondes
  // p.arm : on = voulue, k = part du corps couverte (0 à 1), e = intégrité (0 à 1), ray = rayon de poitrine (0 à 1), teinte
  HO.newArmure = (o) => ({ on: false, k: 0, e: 1, ray: 0, teinte: (o && o.teinte) || 0 });
  HO.stepArmure = function (G, inp, dt) {
    const p = G.p, a = p.arm || (p.arm = HO.newArmure());
    if (inp.suit && !p.dead) { a.on = !a.on; G.ev.push(['armure', a.on]); }
    a.k = Math.max(0, Math.min(1, a.k + (a.on ? dt / MET : -dt / OTE)));
  };
})(typeof window !== 'undefined' ? (window.HO = window.HO || {}) : (globalThis.HO = globalThis.HO || {}));
