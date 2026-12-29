// Personnages modélisés et animés en code : pilote, Orso, sentinelles et Gardien.
(function (HO) {
  const T3 = window.THREE, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lathe = (p, n) => new T3.LatheGeometry(p.map((q) => new T3.Vector2(q[0], q[1])), n || 20), cap = (r, l) => new T3.CapsuleGeometry(r, l, 6, 14).translate(0, -l / 2, 0);
  const phys = (o) => new T3.MeshPhysicalMaterial(o), lamp = (c, k) => { const m = new T3.MeshStandardMaterial({ color: '#000', emissive: c, emissiveIntensity: k }); m.userData.light = true; return m; };

  HO.makePerson = function (o) {
    const root = new T3.Group(), hips = new T3.Group(), chest = new T3.Group(), head = new T3.Group(); root.add(hips); hips.position.y = 0.92; hips.add(chest); chest.position.y = 0.08; chest.add(head); head.position.y = 0.6;
    const cloth = phys({ color: o.cloth, roughness: 0.8, normalMap: HO.tex('carbon').normalMap, normalScale: new T3.Vector2(0.5, 0.5) }), plate = phys({ color: o.plate, metalness: 0.35, roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.15 }), dark = phys({ color: '#1b1d24', roughness: 0.6, metalness: 0.3 }), glow = lamp(o.glow, 2.6);
    const put = (p, g, m, x, y, z, rx, ry, rz) => { const q = new T3.Mesh(g, m); q.position.set(x || 0, y || 0, z || 0); q.rotation.set(rx || 0, ry || 0, rz || 0); p.add(q); return q; };
    put(hips, lathe([[0.001, -0.12], [0.15, -0.1], [0.185, 0], [0.165, 0.12], [0.001, 0.14]]), cloth).scale.z = 0.8; put(hips, new T3.TorusGeometry(0.172, 0.028, 8, 24), dark, 0, 0.07, 0, Math.PI / 2).scale.y = 0.82;
    for (const k of [-1, 1]) put(hips, new T3.BoxGeometry(0.09, 0.12, 0.07), dark, k * 0.17, 0, 0.04);
    put(chest, lathe([[0.001, 0], [0.155, 0.02], [0.2, 0.22], [0.215, 0.38], [0.16, 0.5], [0.07, 0.55], [0.001, 0.56]]), cloth).scale.z = 0.72; put(chest, lathe([[0.17, 0.2], [0.225, 0.26], [0.235, 0.4], [0.17, 0.51], [0.1, 0.54]], 24), plate).scale.z = 0.76; put(chest, new T3.CylinderGeometry(0.045, 0.045, 0.03, 16), glow, 0, 0.36, 0.178, Math.PI / 2);
    if (o.npc) { // Orso : barbe, chapeau, longue cape et bâton
      const hair = phys({ color: '#d9d4c8', roughness: 0.95 }), skin = phys({ color: '#9a6242', roughness: 0.65 }); put(head, new T3.SphereGeometry(0.13, 24, 18), skin, 0, 0.08, 0).scale.set(1, 1.1, 1); put(head, new T3.ConeGeometry(0.115, 0.3, 14), hair, 0, -0.06, 0.07, Math.PI - 0.25); put(head, new T3.SphereGeometry(0.03, 10, 8), skin, 0, 0.07, 0.14); for (const k of [-1, 1]) { put(head, new T3.SphereGeometry(0.016, 8, 8), dark, k * 0.05, 0.11, 0.122); put(head, new T3.BoxGeometry(0.06, 0.014, 0.02), hair, k * 0.05, 0.145, 0.122, 0, 0, k * -0.2); }
      put(head, lathe([[0.32, 0.17], [0.3, 0.19], [0.14, 0.2], [0.12, 0.32], [0.04, 0.38], [0.001, 0.385]], 28), phys({ color: '#7d5a2c', roughness: 0.9, side: T3.DoubleSide })); put(chest, new T3.CylinderGeometry(0.2, 0.42, 1.15, 22, 4, true, Math.PI * 0.62, Math.PI * 1.76 - 1), phys({ color: '#3f5a4a', roughness: 0.9, side: T3.DoubleSide, normalMap: HO.tex('carbon').normalMap }), 0, -0.1, -0.02);
    } else {
      put(head, new T3.SphereGeometry(0.165, 32, 24), plate, 0, 0.1, 0).scale.set(0.95, 1.05, 1.05); const visor = phys({ color: '#0a1820', metalness: 0.9, roughness: 0.04, clearcoat: 1, envMapIntensity: 1.8, emissive: o.glow, emissiveIntensity: 0.12 }); put(head, new T3.SphereGeometry(0.15, 32, 20, 0, 6.3, 0, 1.75), visor, 0, 0.085, 0.045, Math.PI / 2 - 0.05).scale.set(0.95, 1.0, 0.8); for (const k of [-1, 1]) { put(head, new T3.CylinderGeometry(0.05, 0.05, 0.05, 16), dark, k * 0.155, 0.09, 0, 0, 0, Math.PI / 2); put(head, new T3.CylinderGeometry(0.022, 0.022, 0.056, 12), glow, k * 0.158, 0.09, 0, 0, 0, Math.PI / 2); }
      put(chest, new T3.BoxGeometry(0.27, 0.34, 0.13), dark, 0, 0.3, -0.21); for (const k of [-1, 1]) { put(chest, new T3.CapsuleGeometry(0.062, 0.24, 6, 14), plate, k * 0.105, 0.3, -0.29); put(chest, new T3.CylinderGeometry(0.035, 0.055, 0.07, 14), dark, k * 0.105, 0.09, -0.29); }
    }
    const limb = (parent, x, y, z, r1, l1, r2, l2, arm) => { const a = new T3.Group(), b = new T3.Group(); a.position.set(x, y, z); parent.add(a); a.add(b); b.position.y = -l1; put(a, cap(r1, l1), cloth); put(b, cap(r2, l2), arm ? cloth : dark); if (arm) { put(a, new T3.SphereGeometry(r1 * 1.75, 18, 12, 0, 6.3, 0, 1.7), plate, 0, 0.012, 0); put(b, new T3.CylinderGeometry(r2 * 1.35, r2 * 1.15, l2 * 0.62, 14), plate, 0, -l2 * 0.5, 0); put(b, new T3.SphereGeometry(0.052, 12, 10), dark, 0, -l2 - 0.03, 0); } else { put(b, new T3.CylinderGeometry(r2 * 1.32, r2 * 1.1, l2 * 0.6, 14), plate, 0, -l2 * 0.48, 0.008); put(b, new T3.SphereGeometry(r2 * 1.25, 12, 10), dark, 0, 0, 0.02); put(b, new T3.CapsuleGeometry(0.055, 0.13, 6, 12), dark, 0, -l2 - 0.02, 0.055, Math.PI / 2).scale.set(1.05, 1, 0.8); } return { a, b }; };
    const L = [limb(hips, -0.1, -0.05, 0, 0.078, 0.38, 0.062, 0.38), limb(hips, 0.1, -0.05, 0, 0.078, 0.38, 0.062, 0.38)], A = [limb(chest, -0.245, 0.44, 0, 0.053, 0.25, 0.046, 0.24, 1), limb(chest, 0.245, 0.44, 0, 0.053, 0.25, 0.046, 0.24, 1)];
    // Lame d'énergie et sa traînée
    let blade, trail; const hand = new T3.Group(); A[0].b.add(hand); hand.position.y = -0.3;
    if (o.npc) { put(hand, new T3.CylinderGeometry(0.02, 0.028, 1.7, 10), phys({ color: '#5b3d22', roughness: 0.85 }), 0, 0.02, 0.05); put(hand, new T3.IcosahedronGeometry(0.07, 0), glow, 0, 0.92, 0.05); }
    [hips, chest, head, hand, ...L.flatMap((q) => [q.a, q.b]), ...A.flatMap((q) => [q.a, q.b])].forEach(HO.merge);
    if (!o.npc) {
      blade = new T3.Group(); hand.add(blade); const hm = phys({ color: '#2a2d36', metalness: 0.8, roughness: 0.3 }), bm = lamp(o.glow, 4.5); blade.add(new T3.Mesh(new T3.CylinderGeometry(0.02, 0.024, 0.2, 10), hm)); const e = new T3.Mesh(new T3.CylinderGeometry(0.006, 0.026, 0.95, 8).translate(0, 0.58, 0), bm); e.scale.z = 0.45; blade.add(e); blade.rotation.x = Math.PI / 2;
      trail = new T3.Mesh(new T3.RingGeometry(0.75, 1.75, 40, 1, 0, 2.6), new T3.ShaderMaterial({ transparent: true, depthWrite: false, side: T3.DoubleSide, blending: T3.AdditiveBlending, uniforms: { c: { value: new T3.Color(o.glow) }, k: { value: 0 } }, vertexShader: 'varying vec3 o;void main(){o=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 o;uniform vec3 c;uniform float k;void main(){float a=atan(o.y,o.x)/2.6,r=(length(o.xy)-.75);float s=smoothstep(k-.75,k,a)*step(a,k);gl_FragColor=vec4(c*2.5*s*r*r*smoothstep(1.7,1.,k),1.);}' })); trail.visible = false; root.add(trail);
    }
    // Écharpe : une chaîne simulée derrière le cou
    let scarf; const SN = 9; if (!o.npc) { const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(new Float32Array(SN * 6), 3)); const ix = []; for (let i = 0; i < SN - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); scarf = new T3.Mesh(g, phys({ color: o.scarf, roughness: 0.85, side: T3.DoubleSide })); scarf.castShadow = true; scarf.frustumCulled = false; scarf.pts = null; put(head, new T3.TorusGeometry(0.1, 0.042, 8, 20), phys({ color: o.scarf, roughness: 0.9 }), 0, -0.07, 0, Math.PI / 2).castShadow = true; }

    let ph = 0, amp = 0, air = 0, lean = 0, show = 0, blink = 0; const v = new T3.Vector3(), w = new T3.Vector3();
    return {
      root, scarf,
      pose(p, dt, t) {
        const sp = p.speed || 0, S = Math.sin, run = clamp(sp / 8, 0, 1), sw = p.atk > 0 ? 1 - p.atk / 0.4 : -1; ph += dt * (3 + sp * 1.35) * (sp > 0.3 ? 1 : 0); const ease = (a, b, k) => a + (b - a) * Math.min(1, dt * k);
        amp = ease(amp, p.ground || p.swim ? clamp(sp / 6, 0, 1.15) : 0.15, 10); air = ease(air, p.ground || p.swim ? 0 : 1, 12); lean = ease(lean, run * 0.24 + (p.swim ? 0.9 : 0), 7);
        root.position.set(p.x, p.y, p.z); root.rotation.y = p.face; const idle = 1 - Math.min(1, amp), br = S(t * 1.8) * idle;
        hips.position.y = 0.92 - 0.05 * amp + Math.abs(S(ph)) * 0.07 * amp - air * 0.03; hips.rotation.set(lean, S(ph) * 0.1 * amp, 0); chest.rotation.set(-lean * 0.25 + br * 0.018, -S(ph) * 0.2 * amp, 0); head.rotation.set(-lean * 0.6 - br * 0.02, S(t * 0.6) * 0.15 * idle, 0);
        L.forEach((q, i) => { const a = ph + i * Math.PI, f = S(a); q.a.rotation.x = -(f * 0.82 * amp + 0.12 * amp) * (1 - air) - air * (i ? 0.95 : 0.25) + 0.02 * idle; q.b.rotation.x = (Math.max(0, S(a - 1.25)) * 1.35 * amp + 0.12 * amp) * (1 - air) + air * (i ? 1.25 : 0.7); });
        A.forEach((q, i) => { const f = S(ph + (1 - i) * Math.PI), k = i ? 1 : -1; q.a.rotation.set(-f * 0.75 * amp - air * 0.4 + br * 0.03, 0, k * (0.1 + air * 0.75 + 0.05 * idle)); q.b.rotation.x = -(0.15 + 0.95 * amp + air * 0.3); });
        if (o.npc) { A[0].a.rotation.set(-0.55, 0, -0.12); A[0].b.rotation.x = -0.75; hand.rotation.x = 1.3; root.rotation.y = p.face; }
        if (blade) {
          show = p.atk > 0 ? 0.7 : Math.max(0, show - dt); blade.visible = show > 0; blade.scale.setScalar(clamp(show * 6, 0.01, 1));
          if (sw >= 0) { const k = clamp(sw * 1.7, 0, 1), e = 1 - Math.pow(1 - k, 3), d = p.combo === 1 ? -1 : 1; if (p.combo === 2) { A[0].a.rotation.set(-2.9 + e * 2.5, 0, -0.1); chest.rotation.x = -0.25 + e * 0.6; } else { A[0].a.rotation.set(-1.45, d * (1.35 - e * 2.7), -0.15); chest.rotation.y = d * (0.65 - e * 1.3); } A[0].b.rotation.x = -0.15;
            trail.visible = true; trail.material.uniforms.k.value = e * 1.25 + Math.max(0, sw - 0.6); trail.position.set(0, 1.15, 0); if (p.combo === 2) trail.rotation.set(0, -Math.PI / 2, -0.5, 'YXZ'); else trail.rotation.set(-Math.PI / 2, d < 0 ? Math.PI : 0, d < 0 ? -1.87 : -2.87, 'XYZ'); } else trail.visible = false;
          blink += dt; root.visible = !(p.safe > 0 && p.hp < p.max && S(blink * 38) > 0.35); if (p.dead > 0) { hips.rotation.x = Math.min(1.45, (2.4 - p.dead) * 4); hips.position.y = Math.max(0.25, 0.92 - (2.4 - p.dead) * 2.2); }
        }
        if (scarf) {
          const c = Math.cos(p.face), s = S(p.face), bx = p.x - s * 0.1, by = p.y + hips.position.y + 0.6 - lean * 0.1, bz = p.z - c * 0.1; if (!scarf.pts || Math.hypot(scarf.pts[0][0] - bx, scarf.pts[0][2] - bz) > 3) scarf.pts = Array.from({ length: SN }, (_, i) => [bx - s * i * 0.1, by - i * 0.05, bz - c * i * 0.1]);
          const P = scarf.pts, at = scarf.geometry.attributes.position; P[0] = [bx, by, bz]; for (let i = 1; i < SN; i++) { const q = P[i], r = P[i - 1]; q[1] -= dt * (1.5 - run * 1.1); q[0] += (Math.sin(t * 5 + i * 0.9) * 0.25 + 0.45) * dt * (0.4 + run) - s * dt * 0.5; q[2] += (Math.cos(t * 4 + i) * 0.25 + 0.2) * dt - c * dt * 0.5; const dx = q[0] - r[0], dy = q[1] - r[1], dz = q[2] - r[2], l = Math.hypot(dx, dy, dz) || 1, k = 0.105 / l; q[0] = r[0] + dx * k; q[1] = r[1] + dy * k; q[2] = r[2] + dz * k; }
          for (let i = 0; i < SN; i++) { const w2 = 0.055 + i * 0.006; at.setXYZ(i * 2, P[i][0] - c * w2, P[i][1], P[i][2] + s * w2); at.setXYZ(i * 2 + 1, P[i][0] + c * w2, P[i][1] + 0.02, P[i][2] - s * w2); } at.needsUpdate = true; scarf.geometry.computeVertexNormals(); scarf.visible = root.visible;
        }
      },
    };
  };

  HO.makeFoe = function (kind) {
    const boss = kind === 'boss', root = new T3.Group(), spin = new T3.Group(), s = boss ? 1.7 : 0.55, shell = phys({ color: boss ? '#c9b48a' : '#59616e', metalness: 0.75, roughness: 0.35, normalMap: HO.tex('panel').normalMap, clearcoat: 0.5 }), dark = phys({ color: '#14161b', metalness: 0.7, roughness: 0.4 }), eye = lamp('#ff4a22', 4), flash = [shell, dark];
    const put = (p, g, m, x, y, z, rx, ry, rz) => { const q = new T3.Mesh(g, m); q.position.set(x || 0, y || 0, z || 0); q.rotation.set(rx || 0, ry || 0, rz || 0); p.add(q); return q; }, body = new T3.Group(); root.add(body, spin);
    put(body, new T3.SphereGeometry(0.72, 32, 24), dark); put(body, new T3.SphereGeometry(0.86, 32, 16, 0, 6.3, 0, 1.15), shell, 0, 0.02, -0.04, -0.35); put(body, new T3.SphereGeometry(0.84, 32, 12, 0, 6.3, 2.2, 1), shell, 0, -0.03, 0); put(body, new T3.TorusGeometry(0.36, 0.07, 10, 32), shell, 0, 0.05, 0.64); put(body, new T3.SphereGeometry(0.29, 24, 16), eye, 0, 0.05, 0.52);
    for (let i = 0; i < (boss ? 6 : 3); i++) { const a = i / (boss ? 6 : 3) * 6.283, h = new T3.Group(); h.rotation.y = a; spin.add(h); put(h, new T3.BoxGeometry(0.1, boss ? 0.95 : 0.5, 0.36), shell, 1.12, 0, 0, 0, 0, 0.25); put(h, new T3.BoxGeometry(0.04, boss ? 0.7 : 0.32, 0.07), eye, 1.19, 0, 0.14, 0, 0, 0.25); h.children.slice().forEach((c) => { c.updateMatrix(); c.applyMatrix4(new T3.Matrix4().makeRotationY(a)); spin.add(c); }); spin.remove(h); }
    if (boss) { for (const k of [-1, 1]) put(body, new T3.ConeGeometry(0.13, 0.95, 10), shell, k * 0.5, 0.86, -0.1, -0.35, 0, k * -0.5); put(body, new T3.ConeGeometry(0.3, 0.8, 8), dark, 0, -0.95, 0, Math.PI); }
    HO.merge(body); HO.merge(spin); root.scale.setScalar(s);
    return { root, eye, pose(f, dt, t) { root.position.set(f.x, f.y, f.z); root.rotation.y = f.face; const w = f.st === 'aim' || f.st === 'volley' || f.st === 'charge' || f.st === 'slam'; spin.rotation.y += dt * (w ? 11 : 1.8); body.rotation.x = f.st === 'rest' ? 0.35 : Math.sin(t * 1.5) * 0.05; body.rotation.z = f.stun > 0 ? Math.sin(t * 30) * 0.25 : 0; eye.emissiveIntensity = f.st === 'rest' ? 0.7 : w ? 7 + 4 * Math.sin(t * 30) : 3.2; for (const m of flash) { m.emissive.set('#ffffff'); m.emissiveIntensity = f.flash > 0 ? 1.4 : 0; } } };
  };
})(window.HO);
