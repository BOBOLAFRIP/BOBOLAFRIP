// Boucle de jeu, menus, compteurs, caméra et commandes.
(function (HO) {
  const T3 = window.THREE, $ = (i) => document.getElementById(i), { clamp, mod } = HO;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
  const rankTxt = (n) => (n === 1 ? 'er' : 'e');

  // ---- Sauvegarde (dans ce navigateur)
  const KEY = 'hors-orbite-v1';
  const save = { credits: 0, car: 'comete', owned: ['comete'], paint: {}, up: {}, track: 'helios', level: 'normal', best: {}, sound: true, gfx: 'auto' };
  try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* stockage indisponible */ }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* idem */ } };
  if (!HO.CARS.some((c) => c.id === save.car)) save.car = 'comete';
  if (!HO.TRACKS.some((t) => t.id === save.track)) save.track = 'helios';
  if (!HO.LEVELS.some((l) => l.id === save.level)) save.level = 'normal';
  const carOf = (id) => HO.CARS.find((c) => c.id === id), upOf = (id) => save.up[id] || {}, paintOf = (id) => save.paint[id] || carOf(id).color;
  let shown = save.car; // voiture affichée au garage, pas forcément achetée

  // ---- Moteur 3D
  let renderer;
  T3.ColorManagement.legacyMode = false;
  try { renderer = new T3.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' }); if (!renderer.capabilities.isWebGL2) throw 0; }
  catch (e) { $('loadMsg').textContent = 'Ce jeu a besoin de WebGL 2. Essaie avec un navigateur récent, ou active l’accélération graphique.'; return; }
  renderer.toneMapping = T3.NoToneMapping;
  const camera = new T3.PerspectiveCamera(62, 1, 0.1, 6500), post = HO.makePost(renderer);
  let coarse = matchMedia('(pointer:coarse)').matches; if (coarse) document.body.classList.add('touch');
  // Niveaux graphiques. ombres = taille de la shadow map, miroir et brume = définition relative, pas = précision de la brume
  const GFX = { low: { name: 'Léger', ombres: 0, miroir: 0, pas: 0, brume: 0, parts: 1000, msaa: 0 }, mid: { name: 'Moyen', ombres: 1024, miroir: 0.35, pas: 10, brume: 0.25, parts: 2500, msaa: 2 }, high: { name: 'Maximum', ombres: 2048, miroir: 0.5, pas: 22, brume: 0.5, parts: 6000, msaa: 4 } };
  if (save.gfx !== 'auto' && !GFX[save.gfx]) save.gfx = 'auto';
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T3.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; camera.layers.enable(HO.ONLY_MAIN);
  const mirror = HO.makeMirror(renderer);
  let tier = save.gfx !== 'auto' ? save.gfx : coarse ? 'mid' : 'high', quality = coarse ? 0.85 : 1;
  const size = () => {
    const w = innerWidth, h = innerHeight, r = Math.min(devicePixelRatio || 1, coarse ? 1.6 : 2) * quality;
    renderer.setPixelRatio(1); renderer.setSize(Math.max(2, Math.round(w * r)), Math.max(2, Math.round(h * r)), false);
    const g = GFX[tier], W = renderer.domElement.width, H = renderer.domElement.height;
    post.size(W, H, g.msaa, g.pas, g.brume || 0.25); mirror.size(W * g.miroir, H * g.miroir); mirror.uniforms.mirrorOn.value = g.miroir ? 1 : 0;
    camera.aspect = w / h; camera.updateProjectionMatrix(); redraw = true;
    if (world) { world.shadows(g.ombres); if (!sparks || sparks.max !== g.parts) { if (sparks) sparks.dispose(); sparks = HO.makeParticles(world.scene, g.parts); } }
  };

  let redraw = false, world, track, race, meshes = [], hero, sparks, screen = 'load', state = 'menu', count = 0, sayT = 0;
  const show = (s) => { screen = s; document.body.dataset.screen = s; };

  function loadTrack(id) {
    if (world && world.track.def.id === id) return;
    if (world) { meshes.forEach((m) => m.dispose()); meshes = []; hero = null; world.dispose(); sparks = null; }
    track = HO.buildTrack(HO.TRACKS.find((t) => t.id === id));
    world = HO.buildWorld(renderer, track, mirror);
    document.documentElement.style.setProperty('--a', track.def.a); document.documentElement.style.setProperty('--b', track.def.b);
    HO.audio.song(HO.TRACKS.indexOf(track.def)); drawMapBase(); size();
  }
  function clearCars() { meshes.forEach((m) => { world.scene.remove(m.root); m.dispose(); }); meshes = []; hero = null; }
  function addCar(car, paint, neon) { const m = HO.makeCar(car, paint, neon); m.root.matrixAutoUpdate = false; world.scene.add(m.root); meshes.push(m); return m; }

  // ---- Menu
  const press = (b, on) => b.setAttribute('aria-pressed', on);
  function outline(def) {
    const xs = def.pts.map((p) => p[0]), zs = def.pts.map((p) => p[2]), x0 = Math.min(...xs), z0 = Math.min(...zs), k = 84 / Math.max(Math.max(...xs) - x0, Math.max(...zs) - z0);
    const C = HO.buildTrack(def).C.filter((_, i) => i % 12 === 0);
    return 'M' + C.map((p) => `${((p[0] - x0) * k + 8).toFixed(1)} ${((p[2] - z0) * k + 8).toFixed(1)}`).join('L') + 'Z';
  }
  $('tracks').innerHTML = HO.TRACKS.map((t) => `<button data-id="${t.id}" style="--c:${t.a}"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="${outline(t)}"/></svg><b>${t.name}</b><span>${t.desc}</span><span class="rec"></span></button>`).join('');
  $('levels').innerHTML = HO.LEVELS.map((l) => `<button data-id="${l.id}">${l.name}</button>`).join('');
  $('gfx').innerHTML = `<button data-id="auto">Auto</button>` + Object.entries(GFX).map(([k, g]) => `<button data-id="${k}">${g.name}</button>`).join('');
  $('paints').innerHTML = HO.PAINTS.map((p, i) => `<button data-c="${p}" style="--c:${p}" aria-label="Peinture ${i + 1}"></button>`).join('');

  function menu() {
    const car = carOf(shown), own = save.owned.includes(shown), up = upOf(shown), sp = HO.specOf(car, up);
    $('credits').textContent = save.credits.toLocaleString('fr-FR');
    for (const b of $('tracks').children) { press(b, b.dataset.id === save.track); const r = save.best[b.dataset.id]; b.querySelector('.rec').textContent = r ? `Meilleur tour ${fmt(r)}` : ''; }
    for (const b of $('levels').children) press(b, b.dataset.id === save.level);
    for (const b of $('gfx').children) press(b, b.dataset.id === save.gfx);
    for (const b of $('paints').children) press(b, b.dataset.c === paintOf(shown));
    $('carName').textContent = car.name; $('carDesc').textContent = car.desc;
    $('stats').innerHTML = [['Vitesse', (sp.vmax - 60) / 34], ['Accélération', (sp.acc - 16) / 24], ['Adhérence', (sp.grip * sp.turn - 4) / 7.5], ['Nitro', (sp.nitro - 0.5) / 1.35]]
      .map(([n, v]) => `<div class="stat"><span>${n}</span><i><u style="width:${clamp(v * 100, 5, 100).toFixed(0)}%"></u></i></div>`).join('');
    $('ups').innerHTML = HO.UPGRADES.map((u) => {
      const l = up[u.id] || 0, cost = HO.UPGRADE_COST[l];
      return `<div class="up"><div><b>${u.name}</b><span>${u.desc}</span><em>${[0, 1, 2].map((i) => `<s class="${i < l ? 'on' : ''}"></s>`).join('')}</em></div><button data-up="${u.id}" aria-label="Améliorer : ${u.name}" ${!own || cost === undefined || cost > save.credits ? 'disabled' : ''}>${cost === undefined ? 'Au max' : cost.toLocaleString('fr-FR')}</button></div>`;
    }).join('');
    $('go').textContent = own ? 'Courir' : save.credits >= car.price ? `Acheter pour ${car.price.toLocaleString('fr-FR')}` : `Il manque ${(car.price - save.credits).toLocaleString('fr-FR')} crédits`;
    $('go').disabled = !own && save.credits < car.price;
  }
  function tab(garage) { for (const [t, p, on] of [['tabRace', 'paneRace', !garage], ['tabGarage', 'paneGarage', garage]]) { $(t).setAttribute('aria-selected', on); $(p).hidden = !on; } }
  function heroCar() { clearCars(); hero = addCar(carOf(shown), paintOf(shown), track.def.a); }
  function toMenu() { state = 'menu'; race = null; loadTrack(save.track); heroCar(); menu(); show('menu'); HO.audio.sleep(false); }
  const ui = (el, fn) => el.addEventListener('click', (e) => { HO.audio.start(); HO.audio.click(); fn(e); });

  ui($('tabRace'), () => { tab(false); if (!save.owned.includes(shown)) { shown = save.car; heroCar(); menu(); } });
  ui($('tabGarage'), () => tab(true));
  ui($('tracks'), (e) => { const b = e.target.closest('button'); if (!b || b.dataset.id === save.track) return; save.track = b.dataset.id; store(); loadTrack(save.track); heroCar(); menu(); });
  ui($('levels'), (e) => { const b = e.target.closest('button'); if (b) { save.level = b.dataset.id; store(); menu(); } });
  ui($('gfx'), (e) => {
    const b = e.target.closest('button'); if (!b) return;
    save.gfx = b.dataset.id; tier = save.gfx !== 'auto' ? save.gfx : coarse ? 'mid' : 'high'; quality = coarse ? 0.85 : 1; Object.assign(perf, { n: 0, t: 0, before: 0, done: false }); store(); size(); menu();
  });
  ui($('paints'), (e) => { const b = e.target.closest('button'); if (b) { save.paint[shown] = b.dataset.c; hero.setPaint(b.dataset.c); store(); menu(); } });
  const swap = (k) => () => { const i = HO.CARS.findIndex((c) => c.id === shown); shown = HO.CARS[mod(i + k, HO.CARS.length)].id; if (save.owned.includes(shown)) { save.car = shown; store(); } heroCar(); menu(); };
  ui($('prevCar'), swap(-1)); ui($('nextCar'), swap(1));
  ui($('ups'), (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const u = save.up[shown] = Object.assign({}, upOf(shown)), l = u[b.dataset.up] || 0, cost = HO.UPGRADE_COST[l];
    if (cost > save.credits || cost === undefined) return;
    save.credits -= cost; u[b.dataset.up] = l + 1; store(); menu();
    const again = document.querySelector(`[data-up="${b.dataset.up}"]`); if (again && !again.disabled) again.focus({ preventScroll: true });
  });
  ui($('go'), () => {
    if (!save.owned.includes(shown)) { const c = carOf(shown); if (save.credits < c.price) return; save.credits -= c.price; save.owned.push(shown); save.car = shown; store(); menu(); return; }
    startRace();
  });
  ui($('resume'), () => pause(false)); ui($('restart'), startRace); ui($('quit'), toMenu); ui($('again'), startRace); ui($('back'), () => { tab(true); toMenu(); });
  ui($('pauseB'), () => pause(true));
  const sndIcon = () => { $('snd').innerHTML = `<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3z"/>${save.sound ? '<path d="M15 8.5a5 5 0 0 1 0 7M17.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2"/>' : '<path d="m15 9 6 6m0-6-6 6" stroke="currentColor" stroke-width="2"/>'}</svg>`; };
  const sound = () => { save.sound = !save.sound; HO.audio.mute(save.sound); sndIcon(); store(); };
  HO.audio.on = save.sound; sndIcon(); $('snd').addEventListener('click', () => { HO.audio.start(); sound(); $('snd').blur(); });

  // ---- Course
  function startRace() {
    HO.audio.start(); HO.audio.sleep(false); loadTrack(save.track); clearCars();
    const id = save.car; shown = id;
    race = HO.newRace(track, HO.specOf(carOf(id), upOf(id)), HO.LEVELS.find((l) => l.id === save.level));
    addCar(carOf(id), paintOf(id), track.def.a);
    HO.RIVALS.forEach((r) => addCar(HO.CARS[r.car], r.color, r.color));
    state = 'count'; count = 3.6; cam.init = false; lastRank = 0; $('drift').textContent = ''; $('msg').className = ''; $('best').textContent = ''; keys.clear(); show('race');
    if (document.activeElement) document.activeElement.blur();
  }
  function pause(on) {
    if (on && screen === 'race' && state !== 'over') { show('pause'); HO.audio.sleep(true); $('resume').focus(); }
    else if (!on && screen === 'pause') { show('race'); HO.audio.sleep(false); last = performance.now(); keys.clear(); if (document.activeElement) document.activeElement.blur(); }
  }
  const say = (t, d) => { $('msg').textContent = t; $('msg').className = 'on'; sayT = d || 1.6; };

  function finish() {
    state = 'over';
    const me = race.cars[0], rank = race.order.indexOf(me), lv = race.level;
    // Ceux qui roulent encore : temps d'arrivée estimé
    const rows = race.order.map((c) => ({ c, t: c.finish || race.time + (HO.LAPS * track.L - c.dist) / Math.max(40, track.L * HO.LAPS / race.time) })).sort((a, b) => a.t - b.t);
    const prize = Math.round(HO.PRIZES[rank] * lv.pay), style = Math.min(600, Math.round(me.driftTotal / 12));
    const old = save.best[track.def.id], record = me.best && (!old || me.best < old);
    if (record) save.best[track.def.id] = me.best;
    save.credits += prize + style; store();
    setTimeout(() => {
      if (state !== 'over') return;
      $('endT').textContent = rank === 0 ? 'Victoire !' : rank < 3 ? `Podium, ${rank + 1}e place` : `${rank + 1}e place`;
      $('endP').textContent = `${track.def.name}, meilleur tour ${fmt(me.best)}${record ? ', nouveau record' : ''}`;
      $('table').innerHTML = rows.map((r, i) => `<li class="${r.c.player ? 'me' : ''}"><span>${i + 1}</span><span>${r.c.name}</span><span>${fmt(r.t)}</span></li>`).join('');
      $('gain').textContent = `+${prize.toLocaleString('fr-FR')} crédits de course, +${style.toLocaleString('fr-FR')} de drift`;
      show('end'); if (rank < 3) HO.audio.win(); $('again').focus();
    }, 1700);
  }

  // ---- Commandes
  const keys = new Set(), MAP = { ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'drift', ShiftLeft: 'nitro', ShiftRight: 'nitro', KeyN: 'nitro' };
  let camMode = 0;
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyM' && !e.repeat) { HO.audio.start(); return sound(); }
    if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) return pause(screen === 'race');
    if (screen !== 'race') return;
    if (e.code === 'KeyC' && !e.repeat) camMode = 1 - camMode;
    const k = MAP[e.code]; if (k) { keys.add(k); e.preventDefault(); if (coarse) { coarse = false; document.body.classList.remove('touch'); } }
  });
  addEventListener('keyup', (e) => { const k = MAP[e.code]; if (k) keys.delete(k); });
  addEventListener('blur', () => keys.clear());
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !coarse) { coarse = true; document.body.classList.add('touch'); } }, true);
  for (const b of $('touch').children) {
    const k = b.dataset.k, off = () => { keys.delete(k); b.classList.remove('on'); };
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); keys.add(k); b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (x) { /* sans effet */ } });
    b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
  }
  function input() {
    const i = { gas: keys.has('gas') || (coarse && !keys.has('brake')), brake: keys.has('brake'), steer: (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0), drift: keys.has('drift'), nitro: keys.has('nitro') };
    let pads = []; try { pads = navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) { /* manette refusée */ }
    for (const p of pads) if (p && p.connected && p.buttons.length > 7) {
      const x = p.axes[0] || 0, B = (n) => p.buttons[n] && p.buttons[n].value > 0.2;
      if (Math.abs(x) > 0.12) i.steer = x; if (B(7)) i.gas = true; if (B(6)) i.brake = true; if (B(0) || B(5)) i.drift = true; if (B(2) || B(1)) i.nitro = true;
    }
    return i;
  }

  // ---- Compteurs
  const set = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
  const mapC = $('map').getContext('2d'); let mapP, mapT, lastRank = 0;
  function drawMapBase() {
    const xs = track.C.map((c) => c[0]), zs = track.C.map((c) => c[2]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), k = 260 / Math.max(x1 - x0, z1 - z0);
    mapT = (p) => [150 + (p[0] - (x0 + x1) / 2) * k, 150 + (p[2] - (z0 + z1) / 2) * k];
    mapP = new Path2D(); track.C.forEach((c, i) => { if (i % 5 === 0) mapP.lineTo(...mapT(c)); }); mapP.closePath();
  }
  function hud(dt) {
    const me = race.cars[0], rank = race.order.indexOf(me) + 1;
    set('rank', String(rank)); set('rankS', rankTxt(rank)); set('lapN', String(clamp(me.lap, 1, HO.LAPS))); set('time', fmt(me.finish || race.time));
    set('kmh', String(Math.round(Math.abs(me.v) * 3.6)));
    $('arc').style.strokeDasharray = `${clamp(Math.abs(me.v) / 112 * 100, 0, 100)} 200`; $('nArc').style.strokeDasharray = `${me.nitro * 100} 200`; $('speed').className = me.nitro > 0.98 ? 'full' : '';
    set('drift', me.drift && me.driftPts > 20 ? `Drift ${Math.round(me.driftPts)}` : '');
    if (lastRank && rank < lastRank && state === 'race' && race.time > 4 && sayT <= 0) say(rank === 1 ? 'En tête !' : `${rank}e place`, 1); lastRank = rank;
    if (sayT > 0) { sayT -= dt; if (sayT <= 0) $('msg').className = ''; }
    mapC.clearRect(0, 0, 300, 300); mapC.lineJoin = 'round';
    mapC.strokeStyle = '#05080fb0'; mapC.lineWidth = 17; mapC.stroke(mapP); mapC.strokeStyle = '#ffffffcc'; mapC.lineWidth = 6; mapC.stroke(mapP);
    for (let i = race.cars.length - 1; i >= 0; i--) {
      const c = race.cars[i], [x, y] = mapT(track.frame(c.s).c); mapC.beginPath(); mapC.arc(x, y, i ? 8 : 13, 0, 7);
      mapC.fillStyle = i ? c.rival.color : '#fff'; mapC.fill(); mapC.strokeStyle = '#05080f'; mapC.lineWidth = 4; mapC.stroke();
    }
  }

  // ---- Placement et caméra
  const v3 = () => new T3.Vector3(), cam = { init: false, psi: 0, dist: 7, shake: 0, up: v3(), roll: 0 }, tF = v3(), tR = v3(), tU = v3(), P = v3(), F = v3(), Q = v3(), vel = v3(), smoke = {}, hot = new T3.Color(9, 4.2, 1.1), mist = new T3.Color(0.05, 0.065, 0.08), ember = new T3.Color(0.5, 1.8, 6);
  function place(c, m) {
    const f = track.frame(c.s), cs = Math.cos(c.psi), sn = Math.sin(c.psi);
    const t = [0, 1, 2].map((i) => f.t[i] * cs + f.r[i] * sn), r = [0, 1, 2].map((i) => f.r[i] * cs - f.t[i] * sn);
    c.pos = [0, 1, 2].map((i) => f.c[i] + f.r[i] * c.d + f.u[i] * 0.02); c.F = t; c.R = r; c.U = f.u; c.fr = f;
    HO.basis({ c: c.pos, t, r, u: f.u }, m.root.matrix); m.root.matrixWorldNeedsUpdate = true;
  }
  function chase(dt) {
    const me = race.cars[0], f = me.fr, push = me.boosting ? 1 : me.padT > 0 ? 0.7 : 0;
    const want = me.psi * 0.45 + (me.v > 5 ? Math.atan2(me.side, Math.max(5, me.v)) * 0.35 : 0);
    if (!cam.init) { cam.init = true; cam.psi = want; cam.dist = 7; cam.up.set(...f.u); cam.push = 0; cam.shake = 0; }
    cam.psi += (want - cam.psi) * Math.min(1, dt * 5); cam.push += (push - cam.push) * Math.min(1, dt * 3.5);
    cam.up.lerp(tU.set(...f.u), Math.min(1, dt * 6)).normalize();
    const cs = Math.cos(cam.psi), sn = Math.sin(cam.psi); tF.set(...f.t).multiplyScalar(cs).addScaledVector(tR.set(...f.r), sn);
    P.set(...me.pos);
    cam.shake = Math.max(0, cam.shake - dt * 2.5); if (me.hit > 0.3) cam.shake = Math.max(cam.shake, me.hit);
    const sp = clamp(me.v / 80, 0, 1.2), portrait = camera.aspect < 1, sh = calm ? 0 : cam.shake * 0.35 + cam.push * 0.03 + sp * sp * 0.012;
    if (camMode) {
      camera.position.copy(P).addScaledVector(F.set(...me.F), 0.2).addScaledVector(cam.up, 1.32); Q.copy(P).addScaledVector(F, 24).addScaledVector(cam.up, 0.9);
    } else {
      const back = 6.3 + sp * 0.9 + cam.push * 1.5 + (portrait ? 1.8 : 0);
      camera.position.copy(P).addScaledVector(tF, -back).addScaledVector(cam.up, 2.35 + (portrait ? 0.7 : 0)); Q.copy(P).addScaledVector(tF, 11).addScaledVector(cam.up, 1.0);
    }
    camera.position.x += (Math.random() - 0.5) * sh; camera.position.y += (Math.random() - 0.5) * sh;
    camera.up.copy(cam.up); camera.lookAt(Q); camera.clearViewOffset();
    camera.fov = (portrait ? 74 : 58) + sp * 13 + cam.push * 11; camera.updateProjectionMatrix();
    vel.set(...f.t).multiplyScalar(me.v);
    post.fin.speed.value = calm ? 0 : clamp((sp - 0.55) * 0.8, 0, 0.45) + cam.push * 0.75; post.fin.hit.value = calm ? 0 : cam.shake;
  }
  // Tout ce que les voitures projettent. Débits par seconde, donc identiques à 30 ou 120 images par seconde.
  function effects(c, i, dt) {
    if (i && Math.abs(c.dist - race.cars[0].dist) > 80) return;
    const [x, y, z] = c.pos, sp = c.v, rnd = () => Math.random() - 0.5, rich = sparks.max / 6000;
    const at = (r, u, t) => [x + c.R[0] * r + c.U[0] * u + c.F[0] * t, y + c.R[1] * r + c.U[1] * u + c.F[1] * t, z + c.R[2] * r + c.U[2] * u + c.F[2] * t];
    const go = (r, u, t) => [c.R[0] * r + c.U[0] * u + c.F[0] * t, c.R[1] * r + c.U[1] * u + c.F[1] * t, c.R[2] * r + c.U[2] * u + c.F[2] * t];
    const many = (rate) => { const n = rate * rich * dt; return Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); };
    if (c.scrape && sp > 8) { const w = Math.sign(c.d); for (let k = many(700); k > 0; k--) sparks.emit(...at(w * 1.05, 0.2 + Math.random() * 0.6, rnd() * 4), ...go(-w * Math.random() * 11, 1 + Math.random() * 8, sp * (0.35 + Math.random() * 0.6)), hot, 0, 0.35 + Math.random() * 0.6, [0.03, 0, 1, 15]); }
    if (c.drift) {
      const s = smoke[i + track.def.id] || (smoke[i + track.def.id] = new T3.Color(i ? c.rival.color : track.def.a).multiplyScalar(0.07).addScalar(0.045));
      for (const w of [-0.95, 0.95]) for (let k = many(110); k > 0; k--) sparks.emit(...at(w + rnd() * 0.3, 0.2, -1.5 - Math.random() * sp * dt), ...go(rnd() * 3, 0.8 + Math.random() * 1.6, sp * 0.3), s, 0.3, 0.7 + Math.random() * 0.6, [0.35, 2.1, 0, -0.8]);
    }
    if (sp > 25) for (const w of [-0.95, 0.95]) for (let k = many(sp * 1.1); k > 0; k--) sparks.emit(...at(w + rnd() * 0.25, 0.1, -1.7 - Math.random() * sp * dt), ...go(w * 1.5 + rnd() * 2.5, 1.5 + Math.random() * 2.5, sp * 0.45), mist, 0.05, 0.3 + Math.random() * 0.3, [0.05, 0.7, 0, 5]); // gerbes d'eau
    if (c.boosting) for (const w of [-0.42, 0.42]) for (let k = many(150); k > 0; k--) sparks.emit(...at(w, 0.36, -2.8 - Math.random() * sp * dt), ...go(rnd() * 3, rnd() * 3, sp * 0.5), ember, 0, 0.2 + Math.random() * 0.35, [0.035, 0, 0.6, 0]);
  }

  // Phares, lueur de nitro, zone d'ombre et sources de la lumière volumétrique
  const back = [];
  function lights(c) {
    const { head, jet, sun } = world, v = post.vol, at = (o, r, u, t) => o.set(...[0, 1, 2].map((i) => c.pos[i] + c.R[i] * r + c.U[i] * u + c.F[i] * t));
    at(head.position, 0, 0.75, 2.1); at(head.target.position, 0, -0.6, 26); at(jet.position, 0, 0.7, -3.4);
    jet.intensity += ((c.boosting ? 7 : 0) - jet.intensity) * 0.2; world.aim(c.pos, c.F);
    v.hp.value.copy(head.position); v.hd.value.set(...c.F); v.sunD.value.copy(world.sunDir); v.sunC.value.copy(sun.color); v.t.value += 0.016;
    back.length = 0; back.push(...world.arches); const near = (a) => { const q = mod(a.s - c.s + 14, track.L); return q; };
    back.sort((a, b) => near(a) - near(b)); for (let i = 0; i < 3; i++) { v.arch.value[i].copy(back[i].inv); v.archC.value[i].copy(back[i].c).multiplyScalar(clamp((230 - near(back[i])) / 60, 0, 1) * clamp(near(back[i]) / 6, 0, 1)); }
    lights.plane = c;
  }
  function draw() {
    const c = lights.plane;
    if (GFX[tier].miroir && c) mirror.render(world.scene, camera, c.fr.c, c.fr.u);
    renderer.shadowMap.needsUpdate = true; post.render(world.scene, camera, world.sun);
  }

  // ---- Boucle
  let last = performance.now(), spin = 0.6;
  const perf = { n: 0, t: 0, before: 0, done: false };
  function sim(dt) {
    if (state === 'count') {
      const a = Math.ceil(count); count -= dt; const b = Math.ceil(count);
      if (b !== a && b <= 3 && b > 0) HO.audio.beep(false);
      if (count <= 0) { state = 'race'; HO.audio.beep(true); sayT = 0; } else { set('count', count > 3 ? '' : String(b)); return; }
    }
    set('count', race.time < 0.8 && state === 'race' ? 'Go !' : '');
    const n = Math.max(1, Math.ceil(dt * 120)), inp = input(), me = race.cars[0];
    for (let i = 0; i < n; i++) HO.stepRace(race, inp, dt / n, 0.4);
    me.braking = inp.brake && !me.finish;
    if (me.padHit) { me.padHit = false; HO.audio.pad(); }
    if (me.hit > 0.32 && !me.hitS) { me.hitS = true; HO.audio.hit(me.hit); } else if (me.hit < 0.1) me.hitS = false;
    if (me.bump) { HO.audio.hit(me.bump * 0.7); cam.shake = Math.max(cam.shake, me.bump * 0.6); me.bump = 0; }
    if (me.lastDrift > 60) say(`Drift +${Math.round(me.lastDrift / 12)} crédits`); me.lastDrift = 0;
    if (me.newLap) { me.newLap = false; if (me.lap > 1 && me.lap <= HO.LAPS) { say(me.lap === HO.LAPS ? 'Dernier tour !' : `Tour en ${fmt(me.lastLap)}`, 2.2); } if (me.best) set('best', `Meilleur ${fmt(me.best)}`); }
    if (me.finish && state === 'race') { say('Arrivée !', 2); finish(); }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000; last = now; const dt = clamp(raw, 0, 0.05);
    if (!world || screen === 'load') return;
    if (screen === 'pause') { if (redraw) { redraw = false; draw(); } return; }
    if (race) {
      sim(dt); race.cars.forEach((c, i) => { place(c, meshes[i]); meshes[i].pose(c, dt); effects(c, i, dt); });
      chase(dt); lights(race.cars[0]); hud(dt); HO.audio.drive(race.cars[0], state === 'race' || state === 'count');
    } else {
      spin += calm ? 0 : dt * 0.22;
      const c = { s: 6, d: 0, psi: 0, v: 0, steer: 0.5, slip: 0 }; place(c, hero); hero.pose(c, dt);
      const f = c.fr, w = innerWidth, h = innerHeight, low = w <= 700 && h > w, r = low ? 11 : 6.6;
      P.set(...c.pos); tF.set(...f.t); tR.set(...f.r); tU.set(...f.u);
      camera.position.copy(P).addScaledVector(tF, Math.cos(spin) * r).addScaledVector(tR, Math.sin(spin) * r).addScaledVector(tU, 1.55); camera.up.copy(tU);
      camera.lookAt(Q.copy(P).addScaledVector(tU, low ? 0.9 : 0.62)); camera.fov = low ? 58 : 44;
      if (low) camera.setViewOffset(w, h, 0, h * 0.3, w, h); else camera.setViewOffset(w, h, -Math.min(205, w * 0.23), 0, w, h);
      camera.updateProjectionMatrix(); vel.set(0, 0, 0); post.fin.speed.value = 0; post.fin.hit.value = 0;
      lights(c); HO.audio.drive(c, false);
    }
    sparks.update(dt); world.update(dt, camera, vel); camera.updateMatrixWorld(); draw();
    // Qualité automatique : on baisse la définition si l'image saccade
    // et on revient en arrière si ça ne change rien (téléphone bridé à 30 images par seconde)
    if (perf.done || raw > 0.2) return;
    perf.t += raw;
    if (++perf.n < 50) return;
    const avg = perf.t / perf.n; perf.n = perf.t = 0;
    if (perf.before && avg > perf.before * 0.94) { quality /= 0.8; perf.done = true; size(); }
    else if (avg > 0.023 && quality > 0.6) { perf.before = avg; quality *= 0.8; size(); }
    else if (avg > 0.023 && save.gfx === 'auto' && tier !== 'low') { tier = tier === 'high' ? 'mid' : 'low'; perf.before = 0; quality = 0.85; size(); }
    else perf.before = 0;
  }
  addEventListener('resize', size);
  HO.debug = { get race() { return race; }, get state() { return state; }, get screen() { return screen; }, get quality() { return `${tier} ${quality.toFixed(2)}`; }, get info() { return renderer.info; }, get world() { return world; }, get sparks() { return sparks; }, post, mirror, draw, save, keys };

  tab(false);
  const boot = () => requestAnimationFrame(() => setTimeout(() => { toMenu(); last = performance.now(); requestAnimationFrame(frame); }, 30));
  const wait = document.fonts && document.fonts.load ? Promise.race([document.fonts.load('italic 700 40px Kanit'), new Promise((r) => setTimeout(r, 1500))]) : Promise.resolve();
  wait.then(boot, boot);
})(window.HO);
