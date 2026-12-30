// Plan de Port-Altaïr, dessiné par-dessus la carte du monde et la mini-carte : rues, îlots, grand-place, parc et gare.
(function (HO) {
  const EAU = '#7fd6ea', PLACE = '2,2', PARC = new Set(['1,2', '1,3']), GARE = '4,4';
  // c : contexte 2D ; x, y : centre de la ville à l'écran ; k : pixels par mètre
  HO.planCite = function (c, x, y, k) {
    const V = HO.CITE, h = (V.rues[V.rues.length - 1] + V.trottoir) * k, n = V.rues.length - 1, m = (V.pas / 2 - V.chaussee) * k, b = m - 1.9 * k; c.save(); c.translate(x, y);
    c.fillStyle = '#39424b'; c.fillRect(-h, -h, h * 2, h * 2);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const id = i + ',' + j, X = (i * V.pas + V.rues[0] + V.pas / 2) * k, Y = (j * V.pas + V.rues[0] + V.pas / 2) * k; c.fillStyle = id === PLACE ? '#cfc4a8' : PARC.has(id) ? '#5f8f4e' : '#a3a8a8'; c.fillRect(X - m, Y - m, m * 2, m * 2);
      if (id === PLACE) { c.strokeStyle = EAU; c.lineWidth = Math.max(1, 1.1 * k); c.beginPath(); c.arc(X, Y, b * 0.5, 0, 6.3); c.stroke(); continue; }
      if (PARC.has(id)) { if (k > 0.4) { c.fillStyle = '#3f6b38'; for (let q = 0; q < 6; q++) { const a = q * 1.05 + i + j * 2; c.beginPath(); c.arc(X + Math.cos(a) * b * 0.62, Y + Math.sin(a) * b * 0.62, 2.2 * k, 0, 6.3); c.fill(); } } continue; }
      if (id === GARE) { c.fillStyle = '#59626b'; c.beginPath(); c.arc(X, Y, b, 0, 6.3); c.fill(); c.strokeStyle = '#ffc46a'; c.lineWidth = Math.max(1, 1.2 * k); c.beginPath(); c.arc(X, Y, b * 0.62, 0, 6.3); c.stroke(); continue; }
      c.fillStyle = (i * 3 + j * 5) % 4 ? '#e4e1d6' : '#cddde2'; c.strokeStyle = '#59616a'; c.lineWidth = Math.max(0.6, 0.5 * k); c.fillRect(X - b, Y - b, b * 2, b * 2); if (k > 0.3) c.strokeRect(X - b, Y - b, b * 2, b * 2);
    }
    if (k > 0.7) { c.strokeStyle = '#d8dcd6a0'; c.lineWidth = 0.35 * k; c.setLineDash([2.4 * k, 2.6 * k]); c.beginPath(); for (const r of V.rues) { c.moveTo(r * k, -h); c.lineTo(r * k, h); c.moveTo(-h, r * k); c.lineTo(h, r * k); } c.stroke(); }
    c.restore();
  };
})(window.HO = window.HO || {});
