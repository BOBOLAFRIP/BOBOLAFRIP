// Textures PBR fabriquées en code : relief (normal map), rugosité/métal (roughness/metalness map), transparence (alpha map).
(function (HO) {
  const T3 = window.THREE, cache = {}, N = 256;

  // Bruit qui se raccorde sur les bords, pour pouvoir répéter la texture
  function noise(cells, seed) {
    const g = new Float32Array(cells * cells); let s = seed * 7919 + 1;
    for (let i = 0; i < g.length; i++) { s = (s * 16807) % 2147483647; g[i] = s / 2147483647; }
    return (u, v) => {
      const x = u * cells, y = v * cells, i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
      const q = (m, n) => g[((n % cells) + cells) % cells * cells + ((m % cells) + cells) % cells];
      return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b;
    };
  }
  const fbm = (base, oct, seed) => { const n = []; for (let o = 0; o < oct; o++) n.push(noise(base << o, seed + o)); return (u, v) => { let a = 0.5, s = 0; for (const f of n) { s += a * f(u, v); a *= 0.5; } return s; }; };
  const step = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

  function tex(data, repeat) {
    const t = new T3.DataTexture(data, N, N, T3.RGBAFormat); t.wrapS = t.wrapT = T3.RepeatWrapping; t.magFilter = T3.LinearFilter; t.minFilter = T3.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 8; if (repeat) t.repeat.set(repeat[0], repeat[1]); t.userData = { shared: true }; t.needsUpdate = true; return t;
  }
  // Hauteur (u, v) -> carte de normales ; surf (u, v, hauteur) -> [rugosité, métal]
  function relief(height, strength, surf, repeat) {
    const H = new Float32Array(N * N), n = new Uint8Array(N * N * 4), r = new Uint8Array(N * N * 4), w = (i) => (i + N) % N;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) H[y * N + x] = height((x + 0.5) / N, (y + 0.5) / N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4, dx = (H[y * N + w(x - 1)] - H[y * N + w(x + 1)]) * strength, dy = (H[w(y - 1) * N + x] - H[w(y + 1) * N + x]) * strength, l = Math.hypot(dx, dy, 1);
      n[i] = (dx / l * 0.5 + 0.5) * 255; n[i + 1] = (dy / l * 0.5 + 0.5) * 255; n[i + 2] = (1 / l * 0.5 + 0.5) * 255; n[i + 3] = 255;
      const s = surf((x + 0.5) / N, (y + 0.5) / N, H[y * N + x]); r[i] = 255; r[i + 1] = s[0] * 255; r[i + 2] = s[1] * 255; r[i + 3] = 255;
    }
    return { normalMap: tex(n, repeat), roughnessMap: tex(r, repeat), metalnessMap: null };
  }
  const box = (u, v, x0, x1, y0, y1, b) => step(x0, x0 + b, u) * step(x1, x1 - b, u) * step(y0, y0 + b, v) * step(y1, y1 - b, v);

  const MAKE = {
    asphalt() { // granulats et fissures, un motif tous les 5 m
      const a = fbm(32, 3, 3), b = fbm(4, 4, 11), c = fbm(5, 4, 23);
      return relief((u, v) => a(u, v) * 0.75 + b(u, v) * 0.35 - 0.22 * step(0.008, 0, Math.abs(c(u, v) - 0.47)), 2.6, (u, v, h) => [0.62 + 0.36 * (1 - h), 0], [0.2, 0.2]);
    },
    panel() { // plaques de métal rivetées
      const a = fbm(8, 4, 5);
      return relief((u, v) => {
        const e = Math.min(u % 0.5, 0.5 - u % 0.5, v, 1 - v); let h = step(0, 0.02, e);
        for (const x of [0.06, 0.44, 0.56, 0.94]) for (const y of [0.07, 0.5, 0.93]) h += 0.7 * step(0.018, 0.006, Math.hypot(u - x, v - y));
        return h + a(u, v) * 0.12;
      }, 2.4, (u, v, h) => [0.22 + 0.4 * a(u, v), 0.95], [0.25, 0.25]);
    },
    facade() { // une fenêtre en retrait par motif
      const a = fbm(16, 3, 9);
      return relief((u, v) => 1 - box(u, v, 0.14, 0.86, 0.2, 0.8, 0.05) * 0.9 + 0.25 * box(u, v, 0, 1, 0, 0.07, 0.02) + a(u, v) * 0.1 * (1 - box(u, v, 0.14, 0.86, 0.2, 0.8, 0.02)), 3,
        (u, v) => (box(u, v, 0.17, 0.83, 0.23, 0.77, 0.02) > 0.5 ? [0.07, 0.85] : [0.55 + 0.3 * a(u, v), 0.25]));
    },
    rock() { const a = fbm(4, 6, 31), b = fbm(9, 4, 47); return relief((u, v) => a(u, v) * 1.6 - 0.7 * step(0.42, 0.3, b(u, v)), 6, (u, v, h) => [0.75 + 0.2 * a(u, v), 0.05], [3, 2]); },
    flakes() { let s = 99; const f = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; return relief(() => f(), 0.9, () => [0.35, 0.8], [3.2, 3.2]); },
    carbon() { // tissage 2 x 2
      return relief((u, v) => { const x = Math.floor(u * 16), y = Math.floor(v * 16), a = u * 16 - x, b = v * 16 - y; return ((x + y) >> 1) % 2 ? Math.sin(a * Math.PI) : Math.sin(b * Math.PI); }, 1.1, () => [0.4, 0.2], [5, 5]);
    },
    tread() { return relief((u, v) => { const g = Math.abs(((u * 4 + Math.abs(v - 0.5) * 2) % 1) - 0.5); return step(0.06, 0.12, g); }, 3, () => [0.85, 0], [3, 3]); },
  };
  HO.tex = (name) => cache[name] || (cache[name] = MAKE[name]());
  HO.pbr = (name, o) => { const t = HO.tex(name); return Object.assign({ normalMap: t.normalMap, roughnessMap: t.roughnessMap, metalnessMap: t.roughnessMap, roughness: 1, metalness: 1 }, o); };

  // Grillage hexagonal pour l'alpha map des clôtures
  HO.meshAlpha = () => cache.mesh || (cache.mesh = (() => {
    const d = new Uint8Array(N * N * 4), k = 4, rows = 4;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const px = x / N * k, py = y / N * rows; let a = 9, b = 9; // deux plus proches centres d'un pavage décalé
      for (let j = Math.floor(py) - 1; j <= Math.floor(py) + 2; j++) for (let i = -1; i <= k + 1; i++) { const q = Math.hypot(px - i - (((j % 2) + 2) % 2) * 0.5, (py - j) * 0.87); if (q < a) { b = a; a = q; } else if (q < b) b = q; }
      const v = step(0.16, 0.09, b - a) * 255, i = (y * N + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
    }
    return tex(d);
  })());

  // Téléphone : grandes images des personnages réduites de moitié (HO.leger 1 = seulement les plus grandes, 2 = petits appareils).
  // Cheveux et cils restent entiers : le détour par un canevas noircirait leurs bords transparents
  HO.taille = (img, nom) => {
    const w = img.naturalWidth, h = img.naturalHeight; if (!HO.leger || w * h <= (HO.leger > 1 ? 5e5 : 2e6) || /^(h_|cheveux|barbe|sourcils|cils)/.test(nom)) return img;
    const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = w >> 1; c.height = h >> 1; x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height); return c;
  };

  // Ajoute du code aux shaders PBR de Three.js sans les réécrire
  HO.patch = function (mat, key, o) {
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, o.uniforms || {});
      for (const k of ['0', '1']) { const u = s.uniforms['mA' + k]; if (!u || !u.value || u.value.layer === undefined) continue; s.uniforms['mL' + k] = { value: u.value.layer }; if (k === '0') { s.uniforms.mTA = { value: u.value.tex }; s.uniforms.mTB = { value: s.uniforms.mB0.value.tex }; } delete s.uniforms['mA' + k]; delete s.uniforms['mB' + k]; } // matières peintes : étage du tableau
      s.vertexShader = (o.vPars || '') + '\n' + s.vertexShader; s.fragmentShader = (o.fPars || '') + '\n' + s.fragmentShader;
      const put = (src, map) => { for (const k in map || {}) { const at = `#include <${k}>`; if (!src.includes(at)) throw new Error('shader : ' + k); src = src.replace(at, map[k].replace('@', at)); } return src; };
      s.vertexShader = put(s.vertexShader, o.vert); s.fragmentShader = put(s.fragmentShader, o.frag);
    };
    mat.customProgramCacheKey = () => key; return mat;
  };
})(window.HO);
