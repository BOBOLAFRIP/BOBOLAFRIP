// Conduite, rivaux et collisions, sans affichage (testé par tests/sim.js).
(function (HO) {
  const { clamp, mod } = HO;

  HO.newCar = function (spec, o) {
    return Object.assign({
      spec, dist: 0, s: 0, d: 0, psi: 0, v: 0, side: 0, steer: 0, yaw: 0, drift: 0, driftPts: 0, driftTotal: 0,
      nitro: 0.5, boosting: false, padT: 0, hit: 0, scrape: 0, finish: 0, lapStart: 0, best: 0, lap: 0, pace: 1,
    }, o);
  };

  const yawMax = (c) => c.spec.turn * Math.min(1, Math.abs(c.v) / 16) * (1.45 - 0.62 * clamp(c.v / 80, 0, 1.2));

  // inp : { gas, brake, steer (-1 gauche … +1 droite), drift, nitro }
  HO.stepCar = function (c, inp, dt, track, assist) {
    const sp = c.spec, k = track.curv(c.s);
    c.steer += (clamp(inp.steer, -1, 1) - c.steer) * Math.min(1, dt * 7);

    // Nitro et moteur
    c.boosting = !!inp.nitro && c.nitro > 0 && c.v > 8;
    if (c.boosting) c.nitro = Math.max(0, c.nitro - dt * 0.34 / sp.nitro);
    c.padT = Math.max(0, c.padT - dt);
    const push = c.boosting ? 1 : c.padT > 0 ? 0.8 : 0;
    const top = sp.vmax * c.pace * (1 + 0.26 * push), acc = sp.acc * (1 + 0.9 * push);
    if (inp.brake) c.v -= (c.v > 0 ? 52 : 14) * dt;
    else if (inp.gas || push) c.v += c.v < top ? acc * (1 - Math.pow(Math.max(0, c.v) / top, 2.2)) * dt : 0;
    else c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 7 * dt);
    if (c.v > top) c.v += (top - c.v) * Math.min(1, dt * 0.9);
    c.v = Math.max(c.v, -14);

    // Drift : on le lance en braquant, on le tient tant que la touche est enfoncée
    if (!c.drift && inp.drift && Math.abs(c.steer) > 0.25 && c.v > 24) { c.drift = Math.sign(c.steer); c.driftPts = 0; }
    if (c.drift && (!inp.drift || c.v < 16)) { c.drift = 0; c.driftTotal += c.driftPts; c.lastDrift = c.driftPts; }

    const ym = yawMax(c);
    let yaw = c.drift ? ym * 1.3 * (c.drift * 0.5 + c.steer * 0.72) : ym * c.steer * Math.sign(c.v || 1);
    if (assist) { // aide du joueur : suit un peu la courbe et se recentre quand on lâche la direction
      yaw += assist * k * c.v;
      if (!c.drift && Math.abs(c.psi) < 1.2 && c.v > 5) yaw -= assist * 4 * (1 - Math.abs(c.steer)) * (c.psi + Math.atan2(c.side, Math.max(5, c.v)));
    }
    c.yaw = yaw;

    // La voiture tourne, son élan continue tout droit : c'est ce qui crée la glisse
    const dy = yaw * dt, v0 = c.v;
    c.v += c.side * dy;
    c.side -= v0 * dy;
    const grip = c.drift ? sp.grip * 0.36 : sp.grip, lost = c.side * (1 - Math.exp(-grip * dt));
    c.side -= lost;
    const back = Math.abs(lost) * (c.drift ? 0.55 : 0.25) * Math.min(1, Math.abs(c.side) / Math.max(12, c.v));
    if (c.v > 0) c.v += back;

    const slip = Math.atan2(-c.side, Math.max(6, c.v));
    if (c.drift) {
      const q = clamp(Math.abs(slip) * 2.2, 0, 1) * dt;
      c.driftPts += q * c.v * 2.4;
      c.nitro = Math.min(1, c.nitro + q * 0.3);
    }
    c.slip = slip;

    // Déplacement dans le repère de la piste
    const along = c.v * Math.cos(c.psi) - c.side * Math.sin(c.psi);
    const lat = c.v * Math.sin(c.psi) + c.side * Math.cos(c.psi);
    const ds = along / Math.max(0.35, 1 - k * c.d);
    c.dist += ds * dt;
    c.d += lat * dt;
    c.psi += (yaw - k * ds) * dt;
    if (c.psi > Math.PI) c.psi -= 2 * Math.PI; else if (c.psi < -Math.PI) c.psi += 2 * Math.PI;

    // Barrières
    c.hit = Math.max(0, c.hit - dt * 3);
    c.scrape = Math.max(0, c.scrape - dt * 5);
    const edge = track.W - 1.15;
    if (Math.abs(c.d) > edge) {
      const w = Math.sign(c.d), out = lat * w;
      c.d = w * edge;
      if (out > 0) {
        const fwd = Math.abs(along);
        c.hit = Math.max(c.hit, clamp(out / 26, 0, 1)); c.scrape = 1;
        const keep = Math.max(0.55, 1 - out * 0.011), nAlong = along * keep, nLat = -out * 0.22 * w;
        if (c.psi * w > 0 && c.psi * w < 1.4 && fwd > 5) c.psi *= 0.72; // on redresse seulement si le nez pointe vers le mur
        c.v = nAlong * Math.cos(c.psi) + nLat * Math.sin(c.psi);
        c.side = -nAlong * Math.sin(c.psi) + nLat * Math.cos(c.psi);
        if (c.drift && out > 14) { c.drift = 0; c.driftPts = 0; c.lastDrift = 0; }
      }
    }
    c.s = mod(c.dist, track.L);

    // Accélérateurs au sol
    for (const p of track.pads) {
      if (Math.abs(p.d - c.d) < 2.7 && mod(c.s - p.s, track.L) < 9 && c.padT < 0.6 && c.v > 5) {
        c.padT = 1.1; c.padHit = true; c.v = Math.max(c.v, sp.vmax * 0.9); c.nitro = Math.min(1, c.nitro + 0.08);
      }
    }
  };

  // Rivaux : ils utilisent exactement la même physique que le joueur
  HO.think = function (c, cars, track, time) {
    const look = 10 + c.v * 0.4;
    // Allure possible dans les virages à venir
    let vOk = 999, sharp = 0;
    for (let a = 0; a < 40 + c.v * 1.7; a += 8) {
      const k = Math.abs(track.curv(c.s + a));
      if (a < 30) sharp = Math.max(sharp, k);
      const corner = Math.min(999, (0.82 * c.spec.turn * (c.line.nerve)) / Math.max(k, 1e-4));
      vOk = Math.min(vOk, Math.sqrt(corner * corner + 2 * 40 * a));
    }
    // Trajectoire : corde à l'intérieur du virage, avec une petite personnalité
    const kA = track.curv(c.s + look * 1.2);
    let want = clamp(kA * 700, -5.5, 5.5) + c.line.bias * (1 - Math.min(1, Math.abs(kA) * 120)) + Math.sin(time * 0.3 + c.line.phase) * 1.2;
    for (const o of cars) {
      if (o === c) continue;
      const gap = o.dist - c.dist;
      if (gap > 0 && gap < 16 + Math.max(0, c.v - o.v) && Math.abs(o.d - c.d) < 2.8) want = o.d + (c.d >= o.d ? 3.6 : -3.6) * (Math.abs(o.d) > 6 ? -Math.sign(o.d) * Math.sign(c.d - o.d || 1) : 1);
    }
    want = clamp(want, -track.W + 2.6, track.W - 2.6);
    const course = c.psi + Math.atan2(c.side, Math.max(5, c.v));
    const need = track.curv(c.s + c.v * 0.12) * c.v + 3.2 * (Math.atan2(want - c.d, look) - course);
    const steer = clamp(need / Math.max(0.15, yawMax(c)), -1, 1);
    const straight = Math.abs(track.curv(c.s + 60)) < 0.003 && sharp < 0.003;
    if (c.useN) c.useN = c.nitro > 0.02 && vOk > c.v + 8; else c.useN = straight && c.nitro > c.line.save;
    c.nitro = Math.min(1, c.nitro + 0.00045); // petite recharge : ils driftent moins que toi
    return { gas: c.v < vOk, brake: c.v > vOk + 5, steer, drift: sharp > 0.011 && c.v > 45 && Math.abs(steer) > 0.85, nitro: c.useN };
  };

  HO.collide = function (cars) {
    for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j], x = b.dist - a.dist, y = b.d - a.d, lx = 4.5, ly = 2.15;
      if (Math.abs(x) >= lx || Math.abs(y) >= ly) continue;
      const ox = lx - Math.abs(x), oy = ly - Math.abs(y);
      if (oy < ox) { // choc de côté
        const w = y >= 0 ? 1 : -1;
        a.d -= w * oy / 2; b.d += w * oy / 2;
        a.side -= w * 2.2; b.side += w * 2.2;
        a.bump = b.bump = Math.max(0.25, Math.min(1, Math.abs(a.side - b.side) / 20));
      } else { // choc par l'arrière
        const w = x >= 0 ? 1 : -1, back = w > 0 ? a : b, front = w > 0 ? b : a, dv = Math.max(0, back.v - front.v);
        a.dist -= w * ox / 2; b.dist += w * ox / 2;
        back.v -= dv * 0.75; front.v += dv * 0.45;
        a.bump = b.bump = Math.max(0.2, Math.min(1, dv / 25));
      }
    }
  };

  // Une course complète, joueur en cars[0]
  HO.newRace = function (track, playerSpec, level) {
    const cars = [HO.newCar(playerSpec, { name: 'Toi', player: true })];
    HO.RIVALS.forEach((r, i) => {
      const spec = HO.specOf(HO.CARS[r.car], {});
      spec.vmax = 78; spec.acc = 28; // rivaux à égalité : seul leur talent change
      cars.push(HO.newCar(spec, {
        name: r.name, rival: r, base: r.skill * level.pace, pace: r.skill * level.pace,
        line: { bias: [-4, 4, -1.5, 3, 0][i], phase: i * 1.7, nerve: 0.93 + 0.1 * r.skill * level.pace, save: 0.45 + i * 0.1 },
      }));
    });
    const slots = [5, 0, 1, 2, 3, 4]; // le joueur part dernier
    cars.forEach((c, i) => { c.dist = -10 - slots[i] * 8; c.d = slots[i] % 2 ? 4.2 : -4.2; c.s = mod(c.dist, track.L); });
    return { track, cars, time: 0, level, order: cars.slice(), done: false };
  };

  HO.stepRace = function (race, inp, dt, assist) {
    const { track, cars } = race, me = cars[0];
    race.time += dt;
    for (const c of cars) {
      let i = inp;
      if (!c.player || c.finish) {
        c.line = c.line || { bias: 0, phase: 0, nerve: 0.9, save: 2 };
        i = HO.think(c, cars, track, race.time);
        if (!c.player) { // élastique doux : la course reste serrée
          const gap = me.dist - c.dist;
          c.pace = c.base * (1 + clamp(gap / 260, -0.07, 0.05));
        }
        if (c.finish) { i.nitro = false; i.gas = c.v < 45; }
      }
      HO.stepCar(c, i, dt, track, c.player && !c.finish ? assist : 0);
    }
    HO.collide(cars);
    for (const c of cars) {
      c.s = mod(c.dist, track.L);
      const lap = Math.floor(c.dist / track.L) + 1;
      if (lap > c.lap) {
        if (c.lap > 0) {
          const t = race.time - c.lapStart;
          c.lastLap = t; if (!c.best || t < c.best) c.best = t;
        }
        c.lap = lap; c.lapStart = race.time; c.newLap = true;
        if (lap > HO.LAPS && !c.finish) c.finish = race.time;
      }
    }
    race.order.sort((a, b) => (a.finish && b.finish ? a.finish - b.finish : a.finish ? -1 : b.finish ? 1 : b.dist - a.dist));
  };
})(typeof window !== 'undefined' ? (window.HO = window.HO || {}) : (globalThis.HO = globalThis.HO || {}));
