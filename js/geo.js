// Outils de géométrie : lissage des normales et fusion des pièces.
(function (HO) {
  const T3 = window.THREE;

  // Lisse les normales, sauf sur les arêtes plus vives que `limit` (cosinus)
  HO.smooth = function (g, limit) {
    g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, at = new Map(), out = new Float32Array(n.count * 3), key = (i) => [0, 1, 2].map((k) => Math.round(p.array[i * 3 + k] * 500)).join();
    for (let i = 0; i < p.count; i++) { const k = key(i); if (!at.has(k)) at.set(k, []); at.get(k).push(i); }
    for (const list of at.values()) for (const i of list) {
      const a = n.array, x = a[i * 3], y = a[i * 3 + 1], z = a[i * 3 + 2]; let X = 0, Y = 0, Z = 0;
      for (const j of list) if (x * a[j * 3] + y * a[j * 3 + 1] + z * a[j * 3 + 2] > limit) { X += a[j * 3]; Y += a[j * 3 + 1]; Z += a[j * 3 + 2]; }
      const l = Math.hypot(X, Y, Z) || 1; out[i * 3] = X / l; out[i * 3 + 1] = Y / l; out[i * 3 + 2] = Z / l;
    }
    n.array.set(out); n.needsUpdate = true; return g;
  };

  // Fusionne les pièces fixes par matériau (bien moins d'appels de dessin) et pose des UV en mètres
  HO.merge = function (group) {
    const by = new Map();
    for (const o of group.children.slice()) {
      if (!o.isMesh) continue;
      o.updateMatrix(); const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix);
      if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(g); group.remove(o);
    }
    for (const [m, gs] of by) {
      const P = [], N = [], U = [];
      for (const g of gs) {
        const p = g.attributes.position.array, n = g.attributes.normal.array;
        for (let i = 0; i < p.length; i += 3) {
          P.push(p[i], p[i + 1], p[i + 2]); N.push(n[i], n[i + 1], n[i + 2]); const t = i - (i % 9); // même projection pour tout le triangle
          const ax = Math.abs(n[t]), ay = Math.abs(n[t + 1]), az = Math.abs(n[t + 2]);
          if (ay >= ax && ay >= az) U.push(p[i], p[i + 2]); else if (ax >= az) U.push(p[i + 2], p[i + 1]); else U.push(p[i], p[i + 1]);
        }
        g.dispose();
      }
      const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(U, 2));
      const o = new T3.Mesh(g, m); o.castShadow = o.receiveShadow = !m.userData.light; group.add(o);
    }
  };
})(window.HO);
