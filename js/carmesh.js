// Voitures modélisées en code : coque, vitrage, roues, feux, flammes de nitro.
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
  function merge(group) {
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
  }

  // Relie des sections [z, largeur épaule, largeur toit, bas, épaule, haut] en une coque à facettes
  function loft(st) {
    const sec = st.map(([z, w, t, b, s, h]) => [[-w * 0.9, b], [-w, b + (s - b) * 0.45], [-w * 0.97, s], [-t, h], [0, h + 0.015], [t, h], [w * 0.97, s], [w, b + (s - b) * 0.45], [w * 0.9, b]].map((p) => [p[0], p[1], z]));
    const v = [], n = sec[0].length, tri = (a, b, c) => v.push(...a, ...b, ...c);
    for (let i = 0; i < sec.length - 1; i++) for (let j = 0; j < n; j++) {
      const a = sec[i][j], b = sec[i][(j + 1) % n], c = sec[i + 1][j], d = sec[i + 1][(j + 1) % n];
      tri(a, c, b); tri(b, c, d);
    }
    for (let j = 1; j < n - 1; j++) { tri(sec[0][0], sec[0][j], sec[0][j + 1]); const e = sec[sec.length - 1]; tri(e[0], e[j + 1], e[j]); }
    const g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.Float32BufferAttribute(v, 3));
    return HO.smooth(g, 0.86);
  }

  let glowTex;
  const glow = () => glowTex || (glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new T3.CanvasTexture(c);
  })());

  HO.makeCar = function (car, paint, neon) {
    const root = new T3.Group(), body = new T3.Group(); root.add(body);
    const w = car.wide, l = car.low, mesh = (g, m, x, y, z, p) => { const o = new T3.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); (p || body).add(o); return o; };
    // Peinture en deux couches : paillettes métalliques dessous, vernis lisse dessus
    const paintM = new T3.MeshPhysicalMaterial({ color: paint, metalness: 0.62, roughness: 0.4, normalMap: HO.tex('flakes').normalMap, normalScale: new T3.Vector2(0.28, 0.28), clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.25, side: T3.DoubleSide });
    const lamp = (c, k) => { const m = new T3.MeshStandardMaterial({ color: '#000', emissive: c, emissiveIntensity: k, roughness: 0.3 }); m.userData.light = true; return m; };
    const dark = new T3.MeshPhysicalMaterial({ color: '#12141a', metalness: 0.3, roughness: 0.5, normalMap: HO.tex('carbon').normalMap, clearcoat: 0.7, clearcoatRoughness: 0.15 }); // carbone verni
    const glass = new T3.MeshStandardMaterial({ color: '#05070c', metalness: 0.9, roughness: 0.06, envMapIntensity: 2.2, side: T3.DoubleSide });
    const neonM = lamp(neon, 2.2);
    const white = lamp('#dfeaff', 3);
    const red = lamp('#ff1626', 2.6);

    mesh(loft([
      [-2.42, 0.66 * w, 0.4, 0.2, 0.33, 0.37], [-2.2, 0.94 * w, 0.66, 0.16, 0.44, 0.49], [-1.8, 1.0 * w, 0.78, 0.15, 0.68, 0.67 - l],
      [-1.1, 1.01 * w, 0.8, 0.15, 0.76, 0.74 - l], [-0.6, 0.95 * w, 0.78, 0.15, 0.68, 0.79 - l], [0.4, 0.95 * w, 0.8, 0.15, 0.72, 0.82 - l],
      [1.0, 1.05 * w, 0.84, 0.15, 0.8, 0.87 - l], [1.7, 1.07 * w, 0.86, 0.2, 0.8, 0.9 - l], [2.2, 1.0 * w, 0.84, 0.36, 0.78, 0.9 - l], [2.36, 0.94 * w, 0.8, 0.46, 0.72, 0.84 - l],
    ]), paintM);
    mesh(loft([
      [-0.85, 0.76, 0.7, 0.68 - l, 0.72 - l, 0.75 - l], [-0.05, 0.78, 0.56, 0.7, 0.8 - l, 1.14 - l], [0.55, 0.77, 0.55, 0.7, 0.84 - l, 1.17 - l],
      [1.2, 0.74, 0.52, 0.7, 0.86 - l, 1.06 - l], [1.9, 0.68, 0.5, 0.7, 0.86 - l, 0.91 - l],
    ]), glass);
    mesh(loft([[-0.02, 0.5, 0.42, 1.13 - l, 1.155 - l, 1.165 - l], [0.55, 0.5, 0.42, 1.16 - l, 1.185 - l, 1.195 - l], [1.12, 0.46, 0.4, 1.07 - l, 1.09 - l, 1.1 - l]]), paintM);

    // Bas de caisse, lame avant, diffuseur, prises d'air
    mesh(new T3.BoxGeometry(1.98 * w, 0.06, 0.5), dark, 0, 0.13, -2.18);
    mesh(new T3.BoxGeometry(1.7 * w, 0.2, 0.3), dark, 0, 0.3, 2.3);
    for (let i = -2; i <= 2; i++) mesh(new T3.BoxGeometry(0.03, 0.2, 0.4), dark, i * 0.3, 0.24, 2.4);
    mesh(new T3.BoxGeometry(1.0, 0.1, 0.1), dark, 0, 0.27, -2.4);
    for (const x of [-1, 1]) {
      mesh(new T3.BoxGeometry(0.08, 0.1, 1.9), dark, x * 0.95 * w, 0.17, -0.1);
      mesh(new T3.BoxGeometry(0.03, 0.035, 1.8), neonM, x * 1.0 * w, 0.14, -0.1);
      const hl = mesh(new T3.BoxGeometry(0.46, 0.035, 0.05), white, x * 0.66 * w, 0.475, -2.17); hl.rotation.set(0.2, -x * 0.42, x * 0.12);
      const h2 = mesh(new T3.BoxGeometry(0.24, 0.03, 0.05), white, x * 0.72 * w, 0.4, -2.2); h2.rotation.set(0.2, -x * 0.42, x * 0.12);
      const mir = mesh(new T3.BoxGeometry(0.24, 0.12, 0.13), paintM, x * 0.93, 0.93 - l, -0.42); mir.rotation.y = x * 0.2;
      const vent = mesh(new T3.BoxGeometry(0.05, 0.22, 0.42), dark, x * 1.0 * w, 0.56, 0.62); vent.rotation.y = x * 0.14;
      const pipe = mesh(new T3.CylinderGeometry(0.1, 0.1, 0.2, 12), dark, x * 0.42, 0.36, 2.44); pipe.rotation.x = Math.PI / 2;
    }
    mesh(new T3.BoxGeometry(1.74 * w, 0.26, 0.06), dark, 0, 0.65 - l * 0.5, 2.33);
    mesh(new T3.BoxGeometry(1.62 * w, 0.055, 0.05), red, 0, 0.7 - l * 0.5, 2.37);
    for (const x of [-1, 1]) mesh(new T3.BoxGeometry(0.05, 0.17, 0.05), red, x * 0.79 * w, 0.64 - l * 0.5, 2.37);

    // Aileron selon le modèle
    if (car.wing === 0) { const o = mesh(new T3.BoxGeometry(1.6, 0.05, 0.3), paintM, 0, 0.94, 2.2); o.rotation.x = 0.2; }
    else {
      const h = car.wing === 1 ? 1.16 : 1.32, ww = car.wing === 1 ? 1.8 : 2.05;
      const o = mesh(new T3.BoxGeometry(ww, 0.05, 0.42), car.wing === 1 ? paintM : dark, 0, h, 2.18); o.rotation.x = 0.14;
      for (const x of [-1, 1]) {
        mesh(new T3.BoxGeometry(0.05, h - 0.82, 0.24), dark, x * 0.58, (h + 0.84) / 2, 2.12);
        mesh(new T3.BoxGeometry(0.04, 0.24, 0.5), dark, x * ww / 2, h, 2.18);
      }
      if (car.wing === 2) { mesh(new T3.BoxGeometry(1.7, 0.02, 0.03), neonM, 0, h + 0.03, 2.4); mesh(new T3.BoxGeometry(0.05, 0.3, 0.9), dark, 0, 1.12, 1.4); }
    }

    // Roues
    const wheels = [], tyreG = new T3.CylinderGeometry(0.36, 0.36, 0.28, 24).rotateZ(Math.PI / 2), archG = new T3.CylinderGeometry(0.4, 0.4, 0.06, 24).rotateZ(Math.PI / 2);
    const ringG = new T3.TorusGeometry(0.27, 0.018, 6, 28).rotateY(Math.PI / 2), spokeG = new T3.BoxGeometry(0.03, 0.5, 0.06), tyre = new T3.MeshStandardMaterial({ color: '#0d0d10', roughness: 0.85, normalMap: HO.tex('tread').normalMap });
    const rim = new T3.MeshStandardMaterial({ color: '#b9c2cf', metalness: 0.95, roughness: 0.25 });
    for (const [x, z, front] of [[-1, -1.42, 1], [1, -1.42, 1], [-1, 1.42, 0], [1, 1.42, 0]]) {
      mesh(archG, dark, x * 1.0 * w, 0.37, z);
      const hub = new T3.Group(), spin = new T3.Group(); hub.position.set(x * 0.93 * w, 0.36, z); hub.add(spin); root.add(hub);
      mesh(tyreG, tyre, 0, 0, 0, spin); mesh(ringG, neonM, x * 0.145, 0, 0, spin);
      for (let i = 0; i < 5; i++) { const s = mesh(spokeG, rim, x * 0.135, 0, 0, spin); s.rotation.x = i * Math.PI / 5; }
      merge(spin); wheels.push({ hub, spin, front });
    }
    merge(body);

    // Ombre, halo au sol et flammes
    const flat = (sx, sz, color, op, blend, y) => {
      const o = mesh(new T3.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2), new T3.MeshBasicMaterial({ map: glow(), color, transparent: true, opacity: op, depthWrite: false, blending: blend, fog: false }), 0, y, 0, root);
      o.renderOrder = 1; o.layers.set(HO.ONLY_MAIN); return o;
    };
    flat(3.0, 6.2, '#000000', 0.8, T3.NormalBlending, 0.045);
    const under = flat(5, 8, new T3.Color(neon), 0.5, T3.AdditiveBlending, 0.06);
    const beam = flat(5.5, 13, '#cfe6ff', 0.16, T3.AdditiveBlending, 0.07); beam.position.z = -8;
    const flames = [], fg = new T3.ConeGeometry(0.13, 1, 10, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
    for (const x of [-0.42, 0.42]) for (const k of [1, 0.55]) {
      const o = mesh(fg, new T3.MeshBasicMaterial({ color: k === 1 ? new T3.Color(0.15, 0.7, 2.6) : new T3.Color(2, 2.3, 2.6), transparent: true, opacity: 0.8, blending: T3.AdditiveBlending, depthWrite: false, fog: false }), x, 0.36, 2.5);
      o.visible = false; flames.push([o, k]);
    }

    let roll = 0, pitch = 0, lastV = 0, flame = 0;
    return {
      root, setPaint: (c) => paintM.color.set(c),
      pose(c, dt) {
        const push = c.boosting ? 1 : c.padT > 0 ? 0.6 : 0, lat = HO.clamp((c.yaw || 0) * c.v / 60, -1.2, 1.2), acc = dt > 0 ? HO.clamp((c.v - lastV) / dt / 50, -1, 1) : 0;
        lastV = c.v; roll += (lat * 0.075 - roll) * Math.min(1, dt * 7); pitch += (acc * 0.035 + push * 0.012 - pitch) * Math.min(1, dt * 5);
        body.rotation.set(pitch, 0, roll); body.position.y = Math.sin(performance.now() * 0.05) * 0.004 * Math.min(1, c.v / 40);
        const st = -HO.clamp(c.steer * 0.42 - (c.slip || 0) * 0.5 * (c.drift ? 1 : 0.2), -0.6, 0.6);
        for (const q of wheels) { q.spin.rotation.x -= c.v * dt / 0.36; if (q.front) q.hub.rotation.y = st; }
        flame += (push - flame) * Math.min(1, dt * 10);
        for (const [o, k] of flames) { o.visible = flame > 0.05; o.scale.set(1 + flame * 0.3, 1 + flame * 0.3, flame * k * (1.9 + Math.random() * 0.8)); }
        under.material.opacity = 0.38 + 0.3 * flame;
        red.emissiveIntensity = c.braking ? 6 : 2.4;
      },
      dispose() { root.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); },
    };
  };

})(window.HO);
