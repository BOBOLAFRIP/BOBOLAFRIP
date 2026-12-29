// Géométrie du circuit, sans aucun affichage : on peut la tester avec Node.
// Une position sur la piste = (s, d) : s = distance parcourue, d = écart au centre (+ à droite).
(function (HO) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  HO.mod = (a, n) => ((a % n) + n) % n;
  HO.clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  function smooth(arr, radius, passes) {
    const n = arr.length;
    for (let p = 0; p < passes; p++) {
      const src = arr.slice();
      for (let i = 0; i < n; i++) {
        let t = 0;
        for (let j = -radius; j <= radius; j++) t += src[HO.mod(i + j, n)];
        arr[i] = t / (2 * radius + 1);
      }
    }
    return arr;
  }

  HO.buildTrack = function (def) {
    const P = def.pts, n = P.length, fine = [];
    // 1. Courbe de Catmull-Rom échantillonnée finement
    for (let i = 0; i < n; i++) {
      const p0 = P[HO.mod(i - 1, n)], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
      for (let j = 0; j < 80; j++) {
        const t = j / 80, t2 = t * t, t3 = t2 * t;
        fine.push([0, 1, 2].map((c) => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t +
          (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t3)));
      }
    }
    // 2. Rééchantillonnage à pas constant
    const cum = [0];
    for (let i = 1; i <= fine.length; i++) cum.push(cum[i - 1] + len(sub(fine[i % fine.length], fine[i - 1])));
    const rough = cum[cum.length - 1], N = Math.round(rough / 3), X = [], Y = [], Z = [];
    for (let i = 0, k = 0; i < N; i++) {
      const s = (i / N) * rough;
      while (cum[k + 1] < s) k++;
      const f = (s - cum[k]) / (cum[k + 1] - cum[k]), a = fine[k], b = fine[(k + 1) % fine.length];
      X.push(a[0] + (b[0] - a[0]) * f); Y.push(a[1] + (b[1] - a[1]) * f); Z.push(a[2] + (b[2] - a[2]) * f);
    }
    [X, Y, Z].forEach((A) => smooth(A, 5, 2));
    const C = X.map((x, i) => [x, Y[i], Z[i]]);
    let L = 0;
    for (let i = 0; i < N; i++) L += len(sub(C[(i + 1) % N], C[i]));
    const step = L / N;
    // 3. Repère local : tangente T, droite R, haut U, courbure K (+ = virage à droite)
    const T = C.map((_, i) => norm(sub(C[(i + 1) % N], C[HO.mod(i - 1, N)])));
    const R0 = T.map((t) => norm(cross(t, [0, 1, 0])));
    const K = smooth(T.map((t, i) => dot(sub(T[(i + 1) % N], T[HO.mod(i - 1, N)]), R0[i]) / (2 * step)), 3, 2);
    const roll = smooth(K.map((k) => HO.clamp(k * 26, -0.3, 0.3)), 8, 2);
    const R = [], U = [];
    for (let i = 0; i < N; i++) {
      const u0 = cross(R0[i], T[i]), c = Math.cos(roll[i]), s = Math.sin(roll[i]);
      R.push([0, 1, 2].map((q) => R0[i][q] * c - u0[q] * s)); // l'intérieur du virage est plus bas
      U.push([0, 1, 2].map((q) => u0[q] * c + R0[i][q] * s));
    }
    const mix = (A, i, j, f) => [0, 1, 2].map((q) => A[i][q] + (A[j][q] - A[i][q]) * f);
    const track = {
      def, N, L, step, C, T, R, U, K, W: 11,
      curv(s) {
        const x = HO.mod(s, L) / step, i = Math.floor(x) % N, f = x - Math.floor(x);
        return K[i] + (K[(i + 1) % N] - K[i]) * f;
      },
      frame(s) {
        const x = HO.mod(s, L) / step, i = Math.floor(x) % N, j = (i + 1) % N, f = x - Math.floor(x);
        return { c: mix(C, i, j, f), t: norm(mix(T, i, j, f)), r: norm(mix(R, i, j, f)), u: norm(mix(U, i, j, f)) };
      },
      point(s, d, h) {
        const f = this.frame(s);
        return [0, 1, 2].map((q) => f.c[q] + f.r[q] * d + f.u[q] * h);
      },
    };
    // 4. Accélérateurs : au début des portions droites
    track.pads = [];
    for (let s = 150, side = 1; s < L - 60; s += 20) {
      let bend = 0;
      for (let a = -10; a < 60; a += 10) bend = Math.max(bend, Math.abs(track.curv(s + a)));
      if (bend < 0.0075) { track.pads.push({ s, d: side * 5 }); side = -side; s += 260; }
    }
    return track;
  };
})(typeof window !== 'undefined' ? (window.HO = window.HO || {}) : (globalThis.HO = globalThis.HO || {}));
