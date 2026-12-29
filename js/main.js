// Chargement, caméra, commandes, interface et boucle de l'aventure.
(function (HO) {
  const T3 = window.THREE, $ = (i) => document.getElementById(i), { clamp, mod } = HO, calm = matchMedia('(prefers-reduced-motion:reduce)').matches, body = document.body;
  const KEY = 'hors-orbite-v1', save = { sound: true, gfx: 'auto', adv: null, time: 0 };
  try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* stockage indisponible */ }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* idem */ } };

  // ---- Niveaux graphiques. tex = définition des textures, rt = définition du ray tracing, herbe = nombre de brins
  const GFX = {
    low: { name: 'Léger', ombres: 1024, miroir: 0, pas: 0, brume: 0, rt: 0, herbe: 6000, tex: 1024, parts: 800, msaa: 0, txt: 'Textures 1K, sans ray tracing.' },
    mid: { name: 'Moyen', ombres: 1024, miroir: 0.35, pas: 8, brume: 0.25, rt: 0.33, herbe: 16000, tex: 2048, parts: 2000, msaa: 2, txt: 'Textures 2K et ray tracing allégé.' },
    high: { name: 'Maximum', ombres: 2048, miroir: 0.5, pas: 18, brume: 0.5, rt: 0.5, herbe: 42000, tex: 4096, parts: 4000, msaa: 4, txt: 'Textures 4K et ray tracing complet. Demande une bonne carte graphique.' } };
  if (save.gfx !== 'auto' && !GFX[save.gfx]) save.gfx = 'auto';
  let renderer; T3.ColorManagement.legacyMode = false;
  const fail = (t) => { body.dataset.screen = 'load'; $('loadMsg').textContent = t; };
  try { renderer = new T3.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' }); if (!renderer.capabilities.isWebGL2) throw 0; } catch (e) { return fail('Ce jeu a besoin de WebGL 2. Essaie un navigateur récent, ou active l’accélération graphique.'); }
  $('view').addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (save.gfx === 'high' || save.gfx === 'auto') { save.gfx = 'low'; store(); } fail('La carte graphique a manqué de mémoire. Recharge la page : le jeu repartira en qualité Léger.'); ready = false; });
  renderer.toneMapping = T3.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T3.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  const camera = new T3.PerspectiveCamera(58, 1, 0.1, 6500); camera.layers.enable(HO.ONLY_MAIN = 1);
  const post = HO.makePost(renderer), mirror = HO.makeMirror(renderer), rt = HO.makeRT(renderer), I = HO.makeIsland();
  let coarse = matchMedia('(pointer:coarse)').matches; body.classList.toggle('touch', coarse);
  const auto = () => (save.gfx !== 'auto' ? save.gfx : coarse ? 'mid' : 'high');
  let tier = auto(), quality = coarse ? 0.85 : 1, ready = false, redraw = false, screen = 'load', built = '', world, sparks, G = HO.newAdventure(I, save.adv), hero, orso;
  const show = (s) => { screen = s; body.dataset.screen = s; };
  function size() {
    const w = innerWidth, h = innerHeight, r = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2) * quality, g = GFX[tier], W = Math.max(2, Math.round(w * r)), H = Math.max(2, Math.round(h * r));
    renderer.setPixelRatio(1); renderer.setSize(W, H, false); post.size(W, H, g.msaa, g.pas, g.brume || 0.25); mirror.size(W * g.miroir, H * g.miroir); rt.size(W, H, g.rt); camera.aspect = w / h; redraw = true;
    if (world) { world.shadows(g.ombres); if (!sparks || sparks.max !== g.parts) { if (sparks) sparks.dispose(); sparks = HO.makeParticles(world.scene, g.parts); } }
  }

  // ---- Construction de l'île
  const foes = new Map(), shotM = [], waveM = [];
  async function load() {
    const g = GFX[tier], relief = coarse ? Math.min(2048, g.tex) : g.tex, id = tier; built = id; ready = false; show('load'); $('loadMsg').textContent = `Peinture des textures ${g.tex} × ${g.tex}…`;
    await new Promise((r) => setTimeout(r, 40)); if (world) { world.dispose(); if (sparks) sparks.dispose(); sparks = null; world = null; foes.clear(); shotM.length = waveM.length = 0; }
    const tex = await HO.paint4k(renderer, g.tex, relief, (k) => { document.querySelector('#bar u').style.width = `${k * 85}%`; }); $('loadMsg').textContent = 'L’île sort des nuages…'; await new Promise((r) => setTimeout(r, 40));
    world = HO.buildIsland(renderer, I, tex, g, mirror, rt);
    await HO.loadCast(renderer, tex, rt); hero = HO.makePerson({ cloth: '#a89c86', plate: '#b8501c', glow: '#5fe6ff', scarf: '#c22f2a' }); orso = HO.makePerson({ npc: true, cloth: '#6d5230', plate: '#8a7a55', glow: '#ffb84d' }); world.scene.add(hero.root, hero.scarf, orso.root); for (const k of ['drone', 'boss']) { const m = HO.makeFoe(k); m.root.visible = false; world.scene.add(m.root); } /* modèles cachés : leurs shaders sont prêts avant le premier combat */
    const lamp = (c) => new T3.MeshStandardMaterial({ color: '#000', emissive: c, emissiveIntensity: 4 }), sg = new T3.SphereGeometry(0.17, 14, 10), wg = new T3.TorusGeometry(1, 0.035, 8, 90).rotateX(Math.PI / 2), hot = lamp('#ff5a26'), cool = lamp('#5fe6ff');
    for (let i = 0; i < 24; i++) { const m = new T3.Mesh(sg, hot); m.visible = false; m.userData = { hot, cool }; world.scene.add(m); shotM.push(m); } for (let i = 0; i < 3; i++) { const m = new T3.Mesh(wg, hot); m.visible = false; world.scene.add(m); waveM.push(m); }
    size(); mapBase(); cam.init = false; $('gfxT').textContent = GFX[tier].txt; document.querySelector('#bar u').style.width = '95%'; await new Promise((r) => setTimeout(r, 30)); menuCam(0); last = performance.now(); tick(0.016); document.querySelector('#bar u').style.width = '100%'; ready = true; perf.n = perf.t = perf.before = 0; perf.skip = 40; toMenu();
  }

  // ---- Commandes
  const keys = new Set(), hit = { jump: false, atk: false, act: false }, stick = { x: 0, y: 0, id: null }, look = { x: 0, y: 0, idle: 9 }, MAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'run', ShiftRight: 'run' }, TAP = { Space: 'jump', KeyJ: 'atk', KeyE: 'act', Enter: 'act', KeyK: 'jump' };
  const playing = () => screen === 'play', free = () => { try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) { /* sans effet */ } };
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'KeyM' && !e.repeat) { HO.audio.start(); return sound(); } if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) return playing() ? pause(true) : screen === 'pause' && pause(false);
    if (!playing()) return; if (TAP[e.code]) { e.preventDefault(); if (!e.repeat) { if (talk.on) nextLine(); else hit[TAP[e.code]] = true; } } if (MAP[e.code]) { keys.add(MAP[e.code]); e.preventDefault(); }
  });
  addEventListener('keyup', (e) => keys.delete(MAP[e.code])); addEventListener('blur', () => keys.clear()); addEventListener('contextmenu', (e) => e.preventDefault()); document.addEventListener('visibilitychange', () => { if (document.hidden && playing()) pause(true); });
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !coarse) { coarse = true; body.classList.add('touch'); } }, true);
  // Souris ou doigt sur la vue : regarder autour
  const view = $('view'); let drag = null, locked = false;
  view.addEventListener('pointerdown', (e) => { if (!playing()) return; if (talk.on) return nextLine(); if (e.pointerType === 'mouse') { if (locked) { if (e.button === 0) hit.atk = true; return; } try { const p = view.requestPointerLock && view.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (x) { /* capture refusée : on garde le glisser */ } } if (!drag) { drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, mouse: e.pointerType === 'mouse', t: performance.now() }; try { view.setPointerCapture(e.pointerId); } catch (x) { /* idem */ } } });
  addEventListener('pointermove', (e) => { if (locked && playing()) { look.x += e.movementX * 0.0026; look.y += e.movementY * 0.0022; look.idle = 0; return; } if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y, k = drag.mouse ? 0.005 : 0.0075; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy); look.x += dx * k; look.y += dy * k * 0.8; look.idle = 0; });
  const drop = (e) => { if (drag && e.pointerId === drag.id) { if (drag.mouse && !locked && drag.moved < 5 && performance.now() - drag.t < 250) hit.atk = true; drag = null; } }; addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === view; if (was && !locked && playing() && !talk.on) pause(true); });
  view.addEventListener('wheel', (e) => { cam.dist = clamp(cam.dist + Math.sign(e.deltaY) * 0.5, 2.6, 8); }, { passive: true });

  // Joystick : il naît sous le pouce, n'importe où dans la zone gauche
  const zone = $('zone'), base = $('stick'), knob = base.firstElementChild, REACH = 50;
  const tilt = (e) => { let x = e.clientX - stick.cx, y = e.clientY - stick.cy; const l = Math.hypot(x, y); if (l > REACH) { x *= REACH / l; y *= REACH / l; } const m = Math.min(1, l / REACH), dead = 0.12, k = l ? Math.max(0, m - dead) / (1 - dead) / Math.min(l, REACH) : 0; stick.x = x * k; stick.y = y * k; knob.style.transform = `translate(${x}px,${y}px)`; };
  const letGo = (e) => { if (e && e.pointerId !== stick.id) return; stick.id = null; stick.x = stick.y = 0; knob.style.transform = base.style.transform = ''; base.classList.remove('on'); };
  zone.addEventListener('pointerdown', (e) => { if (stick.id !== null) return; e.preventDefault(); stick.id = e.pointerId; base.style.transform = ''; const r = base.getBoundingClientRect(), hx = r.left + r.width / 2, hy = r.top + r.height / 2; stick.cx = Math.max(e.clientX, 70); stick.cy = Math.min(e.clientY, innerHeight - 70); base.style.transform = `translate(${stick.cx - hx}px,${stick.cy - hy}px)`; base.classList.add('on'); try { zone.setPointerCapture(e.pointerId); } catch (x) { /* sans effet */ } tilt(e); });
  zone.addEventListener('pointermove', (e) => { if (e.pointerId === stick.id) tilt(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(n, letGo);
  for (const b of document.querySelectorAll('#touch button')) { b.addEventListener('pointerdown', (e) => { e.preventDefault(); hit[b.dataset.k] = true; b.classList.add('on'); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => b.classList.remove('on')); }
  let padWas = {};
  function input(dt) {
    let x = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0) + stick.x, y = (keys.has('up') ? 1 : 0) - (keys.has('down') ? 1 : 0) - stick.y, run = keys.has('run') || Math.hypot(stick.x, stick.y) > 0.85, pads = [];
    try { pads = navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) { /* manette refusée */ }
    for (const p of pads) if (p && p.connected && p.buttons.length > 7) { const a = (i) => (Math.abs(p.axes[i] || 0) > 0.15 ? p.axes[i] : 0), B = (n, k) => { const v = p.buttons[n].pressed; if (v && !padWas[n]) { if (talk.on) nextLine(); else if (k === 'pause') pause(true); else hit[k] = true; } padWas[n] = v; }; x += a(0); y -= a(1); look.x += a(2) * dt * 2.8; look.y += a(3) * dt * 2; if (a(2) || a(3)) look.idle = 0; run = run || p.buttons[7].pressed || Math.hypot(a(0), a(1)) > 0.9; B(0, 'jump'); B(2, 'atk'); B(1, 'act'); B(3, 'act'); B(9, 'pause'); }
    const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), o = { mx: s * y - c * x, mz: c * y + s * x, run, jump: hit.jump, atk: hit.atk, act: hit.act, side: x }; hit.jump = hit.atk = hit.act = false; if (talk.on) o.mx = o.mz = o.jump = o.atk = o.act = 0; return o;
  }

  // ---- Caméra
  const cam = { yaw: Math.PI, pitch: 0.24, dist: 4.6, cur: 4.6, y: 0, init: false, shake: 0 }, P3 = new T3.Vector3(), D3 = new T3.Vector3();
  function blocked(x, y, z) { if (I.inside(x, z) && y < I.height(x, z) + 0.28) return true; if (y < I.WATER + 0.2 && I.height(x, z) < I.WATER && I.inside(x, z)) return true; for (const s of I.solids) { if (s.t === 'sph' || s.kind === 'npc' || y < s.y0 || y > s.y1 + 0.2 || (s.t === 'cyl' && s.r < 0.7)) continue; const dx = x - s.x, dz = z - s.z; if (s.t === 'cyl' ? Math.hypot(dx, dz) < s.r + 0.2 : Math.abs(dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw)) < s.hx + 0.2 && Math.abs(dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw)) < s.hz + 0.2) return true; } return false; }
  function follow(dt, inp) {
    const p = G.p; look.idle += dt; cam.yaw -= look.x; cam.pitch = clamp(cam.pitch + look.y, -0.5, 1.25); look.x = look.y = 0;
    if (look.idle > (coarse ? 0.5 : 1.6) && p.speed > 1.5 && inp) cam.yaw -= clamp(inp.side, -1, 1) * dt * (coarse ? 1.5 : 0.8); // la caméra accompagne les virages
    if (!cam.init) { cam.init = true; cam.y = p.y; cam.cur = cam.dist; } cam.y += (p.y - cam.y) * Math.min(1, dt * (Math.abs(p.y - cam.y) > 3 ? 20 : 9)); cam.shake = Math.max(0, cam.shake - dt * 2.2);
    const tall = camera.aspect < 1 ? 1.25 : 1, cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), tx = p.x, ty = cam.y + 1.5, tz = p.z; let want = cam.dist * tall; const fx = -Math.sin(cam.yaw) * cp, fz = -Math.cos(cam.yaw) * cp;
    for (let d = 0.5; d <= want; d += 0.25) if (blocked(tx + fx * d, ty + sp * d, tz + fz * d)) { want = Math.max(0.7, d - 0.35); break; }
    cam.cur += (want - cam.cur) * Math.min(1, dt * (want < cam.cur ? 22 : 3.5)); const j = calm ? 0 : cam.shake * 0.16, r = () => (Math.random() - 0.5) * j;
    camera.position.set(tx + fx * cam.cur + r(), ty + sp * cam.cur + r(), tz + fz * cam.cur + r()); camera.up.set(0, 1, 0); camera.lookAt(tx - fx * 2, ty + 0.12 - sp * 1.2, tz - fz * 2); camera.fov = (camera.aspect < 1 ? 68 : 56) + clamp(p.speed - 6, 0, 3) * 1.5; camera.clearViewOffset(); camera.updateProjectionMatrix();
  }
  let orbit = 2.65;
  function menuCam(dt) { orbit += calm ? 0 : dt * 0.035; const f = I.fire, w = innerWidth, h = innerHeight, tall = w <= 700 && h > w, r = tall ? 11 : 8.6; camera.position.set(f.x + Math.sin(orbit) * r, 0, f.z + Math.cos(orbit) * r); camera.position.y = Math.max(f.y + 2.4, I.height(camera.position.x, camera.position.z) + 1); camera.up.set(0, 1, 0); camera.lookAt(f.x, f.y + 1.9, f.z); camera.fov = tall ? 62 : 50; if (tall) camera.setViewOffset(w, h, 0, h * 0.22, w, h); else camera.setViewOffset(w, h, -Math.min(200, w * 0.18), 0, w, h); camera.updateProjectionMatrix(); }

  // ---- Interface
  const press = (b, on) => b.setAttribute('aria-pressed', on), set = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; }, ui = (id, fn) => $(id).addEventListener('click', (e) => { HO.audio.start(); HO.audio.fx('click'); fn(e); });
  $('gfx').innerHTML = '<button data-id="auto">Auto</button>' + Object.entries(GFX).map(([k, g]) => `<button data-id="${k}">${g.name}</button>`).join('');
  let sure = 0; function toMenu() { const old = save.adv && (save.adv.met || save.adv.done); $('go').textContent = old ? 'Continuer' : 'Partir à l’aventure'; $('fresh').hidden = !old; $('fresh').textContent = 'Nouvelle partie'; sure = 0; for (const b of $('gfx').children) press(b, b.dataset.id === save.gfx); $('gfxT').textContent = GFX[tier].txt; hushTalk(); show('menu'); free(); if (hero && hero.scarf) hero.scarf.pts = null; }
  function play() { G = HO.newAdventure(I, save.adv); foes.forEach((m) => { world.scene.remove(m.root); HO.freeFoe(m); }); foes.clear(); cam.yaw = G.p.face; cam.pitch = 0.22; cam.init = false; rt.cut(); hero.scarf.pts = null; lifeKey = ''; keys.clear(); show('play'); HO.audio.sleep(false); last = performance.now(); if (document.activeElement) document.activeElement.blur(); say(HO.PLACE_NAMES[G.check], 2.4); }
  function pause(on) { if (on && playing()) { show('pause'); free(); HO.audio.sleep(true); letGo(); $('resume').focus(); } else if (!on && screen === 'pause') { show('play'); HO.audio.sleep(false); last = performance.now(); keys.clear(); document.activeElement.blur(); } }
  ui('go', play); ui('fresh', () => { if (!sure++) { $('fresh').textContent = 'Effacer la partie et recommencer ?'; return; } save.adv = null; save.time = 0; store(); play(); }); ui('resume', () => pause(false)); ui('quit', () => { HO.audio.sleep(false); toMenu(); }); ui('pauseB', () => pause(true)); ui('stay', () => { show('play'); last = performance.now(); }); ui('back', toMenu);
  ui('gfx', (e) => { const b = e.target.closest('button'); if (!b) return; save.gfx = b.dataset.id; store(); tier = auto(); quality = coarse ? 0.85 : 1; Object.assign(perf, { n: 0, t: 0, before: 0, done: false }); for (const q of $('gfx').children) press(q, q === b); if (built !== tier) load().catch(oops); else { size(); $('gfxT').textContent = GFX[tier].txt; } });
  const icon = () => { $('snd').innerHTML = `<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3z"/>${save.sound ? '<path d="M15 8.5a5 5 0 0 1 0 7M17.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2"/>' : '<path d="m15 9 6 6m0-6-6 6" stroke="currentColor" stroke-width="2"/>'}</svg>`; }, sound = () => { save.sound = !save.sound; HO.audio.mute(save.sound); icon(); store(); }; HO.audio.on = save.sound; icon(); $('snd').addEventListener('click', () => { HO.audio.start(); sound(); $('snd').blur(); });

  const talk = { on: false, lines: [], i: 0, n: 0 }; function hushTalk() { talk.on = false; $('talk').classList.remove('on'); body.classList.remove('talking'); }
  function openTalk(who, lines) { Object.assign(talk, { on: true, lines, i: 0, n: 0 }); $('talk').firstElementChild.textContent = who; $('talk').classList.add('on'); body.classList.add('talking'); letGo(); }
  function nextLine() { const l = talk.lines[talk.i]; if (talk.n < l.length) { talk.n = l.length; return; } if (++talk.i >= talk.lines.length) return hushTalk(); talk.n = 0; } $('next').addEventListener('click', (e) => { e.stopPropagation(); nextLine(); });
  let sayT = 0; const say = (t, d) => { $('msg').textContent = t; $('msg').className = 'on'; sayT = d || 2; };
  const baseMap = document.createElement('canvas'); baseMap.width = baseMap.height = 240; function mapBase() { world.map(baseMap.getContext('2d'), 240); }
  let lifeKey = '', acting; const mc = $('map').getContext('2d'), marks = [];
  function hud(dt) {
    const p = G.p, k = p.hp + '/' + p.max; if (k !== lifeKey) { lifeKey = k; $('life').innerHTML = Array.from({ length: p.max }, (_, i) => `<i class="${i < p.hp ? '' : 'off'}"></i>`).join(''); }
    set('nHeart', `${Object.keys(G.q.hearts).length} sur 3`); set('nShard', String(G.shards.size)); const goal = HO.advGoal(G); set('goal', goal.text); if (sayT > 0 && (sayT -= dt) <= 0) $('msg').className = '';
    acting = talk.on ? null : HO.advAction(G); set('act', acting ? (coarse ? acting.name : `E  ${acting.name}`) : ''); $('act').className = acting ? 'on' : ''; document.querySelector('[data-k=act]').classList.toggle('can', !!acting);
    const b = G.boss && G.boss.hp > 0 && !G.q.boss ? G.boss : null; $('boss').className = b ? 'on' : ''; if (b) $('boss').querySelector('u').style.width = `${b.hp / b.max * 100}%`;
    while (marks.length < goal.to.length) { const d = document.createElement('div'); $('marks').append(d); marks.push(d); }
    marks.forEach((d, i) => { const o = goal.to[i], far = o && Math.hypot(o.x - p.x, o.z - p.z); d.hidden = !o || far < 4 || o === G.boss; if (d.hidden) return; P3.set(o.x, (o.y !== undefined ? o.y : o.y0) + 1.6, o.z).project(camera); let x = P3.x, y = P3.y; if (P3.z > 1) { x = -x * 4; y = -1; } const m = Math.max(Math.abs(x) / 0.88, Math.abs(y) / 0.78, 1); x /= m; y /= m; d.style.transform = `translate(${(x * 0.5 + 0.5) * innerWidth}px,${(0.5 - y * 0.5) * innerHeight}px) translate(-50%,-100%)`; const t = `${Math.round(far)} m`; if (d.textContent !== t) d.textContent = t; });
    mc.clearRect(0, 0, 240, 240); mc.drawImage(baseMap, 0, 0); const at = (o) => [(o.x / 250 + 0.5) * 240, (o.z / 250 + 0.5) * 240]; mc.fillStyle = '#ffc05a'; mc.strokeStyle = '#2a1a05'; mc.lineWidth = 2; for (const o of goal.to) { const [x, y] = at(o); mc.beginPath(); mc.moveTo(x, y - 11); mc.lineTo(x + 8, y); mc.lineTo(x, y + 11); mc.lineTo(x - 8, y); mc.closePath(); mc.fill(); mc.stroke(); }
    const [x, y] = at(p); mc.save(); mc.translate(x, y); mc.rotate(-p.face); mc.fillStyle = '#fff'; mc.beginPath(); mc.moveTo(0, 13); mc.lineTo(9, -9); mc.lineTo(0, -4); mc.lineTo(-9, -9); mc.closePath(); mc.fill(); mc.stroke(); mc.restore();
    if (talk.on) { const l = talk.lines[talk.i], was = Math.floor(talk.n); talk.n = Math.min(l.length, talk.n + dt * 46); const t = l.slice(0, Math.floor(talk.n)); if (Math.floor(talk.n) !== was && was % 3 === 0) HO.audio.fx('talk'); const q = $('talk').children[1]; if (q.textContent !== t) q.textContent = t; const nx = talk.i === talk.lines.length - 1 ? 'Fermer' : 'Suite'; set('next', nx); }
    const v = $('veil'), o = Math.max(0, +v.style.opacity - dt * 1.6, p.hp === 1 ? 0.35 : 0); v.style.opacity = o;
  }

  // ---- Événements du jeu : sons, particules, messages
  const C = (r, g, b) => new T3.Color(r, g, b), CO = { ice: C(1.2, 5, 6.5), hot: C(8, 2.4, 0.7), gold: C(7, 4, 1.1), dust: C(0.16, 0.13, 0.1), smoke: C(0.07, 0.06, 0.06), drop: C(0.25, 0.32, 0.34), fly: C(1.6, 3.2, 0.7), leaf: C(0.5, 0.13, 0.04) }, rnd = () => Math.random() - 0.5;
  const burst = (x, y, z, n, sp, c, a, life, f) => { for (let i = Math.ceil(n * Math.min(1, sparks.max / 2500)); i > 0; i--) { const t = Math.random() * 6.283, u = rnd() * 2, r = Math.sqrt(1 - u * u) * sp * (0.4 + Math.random() * 0.6); sparks.emit(x, y, z, Math.cos(t) * r, u * sp * 0.8 + sp * 0.35, Math.sin(t) * r, c, a, life * (0.6 + Math.random() * 0.6), f); } };
  function events() {
    const fx = HO.audio.fx, p = G.p;
    for (const [n, a, b] of G.ev) {
      if (n === 'talk') { openTalk(a, b); continue; } if (n === 'say') { say(a); continue; } if (n === 'save') { save.adv = HO.packAdventure(G); store(); continue; } if (n === 'place') { say(HO.PLACE_NAMES[a], 2.6); continue; }
      fx(n, n === 'land' ? a : a && typeof a === 'object' ? undefined : a);
      if (n === 'jump') { if (a === 2) burst(p.x, p.y + 0.9, p.z, 26, 3, CO.ice, 0, 0.4, [0.04, 0, 0.8, 0]); else burst(p.x, p.y + 0.1, p.z, 8, 1.6, CO.dust, 0.25, 0.6, [0.12, 0.5, 0, 0]); } if (n === 'land') { burst(p.x, p.y + 0.1, p.z, 14, 2.4, CO.dust, 0.3, 0.7, [0.15, 0.7, 0, 0]); cam.shake = Math.max(cam.shake, clamp((a - 9) / 14, 0, 0.6)); }
      if (n === 'hit') { burst(a.x, a.y, a.z, 30, 9, CO.ice, 0, 0.45, [0.03, 0, 1, 10]); cam.shake = Math.max(cam.shake, 0.4); freeze = 0.05; } if (n === 'kill') { burst(a.x, a.y, a.z, a.kind === 'boss' ? 400 : 90, a.kind === 'boss' ? 16 : 9, CO.hot, 0, 1, [0.05, 0, 1, 9]); burst(a.x, a.y, a.z, a.kind === 'boss' ? 90 : 22, 4, CO.smoke, 0.6, 1.5, [0.4, 1.8, 0, -0.5]); cam.shake = a.kind === 'boss' ? 1.6 : 0.8; const m = foes.get(a); if (m) { world.scene.remove(m.root); HO.freeFoe(m); foes.delete(a); } }
      if (n === 'hurt' || n === 'fell') { $('veil').style.opacity = 0.85; cam.shake = 0.9; if (n === 'fell') { fx('hurt'); rt.cut(); cam.init = false; } } if (n === 'dead') say('Tu t’effondres…', 2.2); if (n === 'spawn') { rt.cut(); cam.init = false; cam.yaw = p.face; hero.scarf.pts = null; } if (n === 'slam') { for (let i = 0; i < 70; i++) { const t = i / 70 * 6.283; sparks.emit(a.x + Math.cos(t) * 1.4, HO.PLACES.temple[2] + 0.5, a.z + Math.sin(t) * 1.4, Math.cos(t) * 9, 1.5 + Math.random() * 3, Math.sin(t) * 9, CO.dust, 0.35, 0.9, [0.3, 1.4, 0, 1]); } cam.shake = 1.1; }
      if (n === 'pop') burst(a.x, a.y, a.z, 12, 4, a.mine ? CO.ice : CO.hot, 0, 0.35, [0.03, 0, 1, 6]); if (n === 'shard') burst(a.x, a.y, a.z, 26, 4, CO.ice, 0, 0.7, [0.035, 0, 0.6, 2]); if (n === 'heart') { burst(a.x, a.y, a.z, 180, 8, CO.gold, 0, 1.4, [0.05, 0, 0.7, 2]); say('Cœur d’étoile récupéré !', 2.8); } if (n === 'boss') { cam.shake = 1.2; }
      if (n === 'end') { free(); hushTalk(); $('endP').textContent = `Le portail t’emporte au-delà des nuages. Aventure bouclée en ${Math.max(1, Math.round(save.time / 60))} min, avec ${G.shards.size} éclats sur ${I.shards.length}.`; show('end'); $('stay').focus(); }
    }
    G.ev.length = 0;
  }
  let stepD = 0, fireT = 0;
  function ambience(dt) { // poussière, feu, gerbes, lucioles, feuilles
    const p = G.p, many = (r) => { const n = r * dt * Math.min(1, sparks.max / 2500); return Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); };
    if (playing()) { stepD += p.speed * dt; const wet = I.inside(p.x, p.z) && I.height(p.x, p.z) < I.WATER - 0.05 && p.y < I.WATER; if (stepD > 1.9 && (p.ground || p.swim)) { stepD = 0; HO.audio.fx('step', p.on ? 'pierre' : 'herbe'); burst(p.x, wet ? I.WATER : p.y + 0.05, p.z, wet ? 22 : 5, wet ? 2.6 : 0.8, wet ? CO.drop : CO.dust, wet ? 0.3 : 0.2, 0.5, wet ? [0.04, 0.1, 0.4, 9] : [0.1, 0.4, 0, 0]); } if (!p.ground && p.jumps === 2 && p.vy > 1) for (let i = many(90); i > 0; i--) sparks.emit(p.x + rnd() * 0.25, p.y + 0.95, p.z + rnd() * 0.25, rnd(), -4, rnd(), CO.ice, 0, 0.25, [0.04, 0, 0.5, 0]); }
    const f = I.fire, X = camera.position; if (Math.hypot(X.x - f.x, X.z - f.z) < 60) { for (let i = many(70); i > 0; i--) sparks.emit(f.x + rnd() * 0.5, f.y + 0.25, f.z + rnd() * 0.5, rnd() * 0.5, 1.6 + Math.random(), rnd() * 0.5, Math.random() < 0.5 ? CO.hot : CO.gold, 0, 0.55, [0.2, -0.12, 0, -1]); for (let i = many(9); i > 0; i--) sparks.emit(f.x, f.y + 0.6, f.z, rnd(), 2.5 + Math.random() * 2, rnd(), CO.hot, 0, 2, [0.02, 0, 0.3, -1]); for (let i = many(5); i > 0; i--) sparks.emit(f.x, f.y + 1.1, f.z, rnd() * 0.4, 1.4, rnd() * 0.4, CO.smoke, 0.25, 3, [0.25, 1.3, 0, -0.5]); }
    for (let i = many(20); i > 0; i--) { const x = X.x + rnd() * 34, z = X.z + rnd() * 34, y = I.height(x, z); if (y > -50) sparks.emit(x, Math.max(y, I.WATER) + 0.4 + Math.random() * 2.4, z, rnd() * 0.6, rnd() * 0.4, rnd() * 0.6, CO.fly, 0, 3.4, [0.035, 0, 0, -0.03]); } for (let i = many(5); i > 0; i--) { const x = X.x + rnd() * 30, z = X.z + rnd() * 30; sparks.emit(x, X.y + 4 + Math.random() * 3, z, 1.6, -0.5, 0.8, CO.leaf, 0.9, 5, [0.05, 0, 0, 0.12]); }
    fireT = clamp(1 - Math.hypot(X.x - f.x, X.z - f.z) / 14, 0, 1); HO.audio.scene({ fight: playing() && G.foes.some((q) => q.hp > 0 && q.aware), high: clamp((X.y - 6) / 25, 0, 1), fire: fireT });
  }

  // ---- Boucle
  let last = performance.now(), freeze = 0; const perf = { n: 0, t: 0, before: 0, done: false, skip: 40 }, npc = { x: I.npc.x, y: I.npc.y, z: I.npc.z, face: 0, speed: 0, ground: true, vy: 0 }, idle = { ground: true, speed: 0, vy: 0, atk: 0, safe: 0, hp: 5, max: 5, dead: 0, combo: 0 };
  function tick(dt) {
    const p = G.p; let me = p, gdt = dt; if (freeze > 0) { freeze -= dt; gdt = dt * 0.12; }
    if (playing() || screen === 'end') { const inp = input(dt); if (screen === 'end') inp.mx = inp.mz = inp.jump = inp.atk = inp.act = 0; const n = Math.max(1, Math.ceil(gdt * 75)); for (let i = 0; i < n; i++) { HO.stepAdventure(G, inp, gdt / n); inp.jump = inp.atk = inp.act = false; } if (playing()) save.time += dt; events(); follow(dt, inp); }
    else { Object.assign(idle, { x: I.fire.x - 1.9, z: I.fire.z - 0.4, face: 1.35 }); idle.y = I.height(idle.x, idle.z); me = idle; menuCam(dt); }
    const t = performance.now() / 1000; hero.pose(me, gdt, t); npc.face += (Math.atan2(me.x - npc.x, me.z - npc.z) - npc.face) * Math.min(1, dt * 2); npc.talk = talk.on && talk.n < talk.lines[talk.i].length; orso.pose(npc, dt, t + 2);
    for (const f of G.foes) if (f.hp > 0) { let m = foes.get(f); if (!m) { m = HO.makeFoe(f.kind); foes.set(f, m); world.scene.add(m.root); } m.pose(f, gdt, t); if (f.kind === 'drone' && f.st === 'aim') sparks.emit(f.x + Math.sin(f.face) * 0.5 + rnd(), f.y + rnd(), f.z + Math.cos(f.face) * 0.5 + rnd(), 0, 0, 0, CO.hot, 0, 0.2, [0.03, 0, 0, 0]); }
    shotM.forEach((m, i) => { const s = G.shots[i]; m.visible = !!s; if (s) { m.position.set(s.x, s.y, s.z); m.material = s.mine ? m.userData.cool : m.userData.hot; sparks.emit(s.x, s.y, s.z, rnd(), rnd(), rnd(), s.mine ? CO.ice : CO.hot, 0, 0.3, [0.06, -0.02, 0, 0]); } }); waveM.forEach((m, i) => { const w = G.waves[i]; m.visible = !!w; if (w) { m.position.set(w.x, w.y + 0.22, w.z); m.scale.set(w.r, 5, w.r); } });
    const aur = world.aura; aur.position.set(me.x, me.y + 1.4, me.z); aur.intensity += ((me.atk > 0 ? 5 : 0) - aur.intensity) * Math.min(1, dt * 14);
    // Ce que les rayons doivent voir bouger
    const mv = [[me.x, me.y + 0.8, me.z, 0.27, 0.8, [0.6, 0.4, 0.25], me.atk > 0 ? [0.3, 1.4, 1.7] : [0, 0, 0]], [npc.x, npc.y + 0.85, npc.z, 0.3, 0.85, [0.25, 0.25, 0.15], [0, 0, 0]]]; for (const f of G.foes) if (f.hp > 0) mv.push([f.x, f.y, f.z, f.r, 0, [0.2, 0.2, 0.22], f.st === 'idle' ? [0.5, 0.08, 0.03] : [2.5, 0.5, 0.15]]); for (const s of G.shots) mv.push([s.x, s.y, s.z, 0.2, 0, [0, 0, 0], s.mine ? [1, 5, 6] : [7, 2, 0.6]]); for (const h of I.hearts) if (!G.q.hearts[h.id]) mv.push([h.x, h.y, h.z, 0.45, 0, [0, 0, 0], [6, 3.4, 0.9]]); for (const s of I.isles) mv.push([s.x, s.y1 - 0.6, s.z, s.r, 0.6, [0.14, 0.17, 0.07], [0, 0, 0]]);
    mv.sort((a, b) => Math.hypot(a[0] - me.x, a[2] - me.z) - Math.hypot(b[0] - me.x, b[2] - me.z)); rt.moving(mv);
    world.aim(me.x, me.y, me.z); ambience(gdt); sparks.update(gdt); camera.updateMatrixWorld(); world.update(gdt, camera, G); if (playing()) hud(dt); draw(gdt);
  }
  function draw(dt) {
    const v = post.vol, nearLake = Math.hypot(camera.position.x - 3, camera.position.z - 14) < 85 && camera.position.y > I.WATER; v.hp.value.set(0, -9999, 0); v.sunD.value.copy(world.sunDir); v.sunC.value.copy(world.sun.color).multiplyScalar(2.2); v.t.value += dt || 0;
    mirror.uniforms.mirrorOn.value = GFX[tier].miroir && nearLake ? 1 : 0; world.water.visible = true; if (mirror.uniforms.mirrorOn.value) mirror.render(world.scene, camera, [3, I.WATER, 14], [0, 1, 0]); renderer.shadowMap.needsUpdate = true; post.fin.speed.value = 0; post.fin.hit.value = calm ? 0 : clamp(cam.shake - 0.5, 0, 1); post.render(world.scene, camera, world.sun, rt);
  }
  function frame(now) {
    requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; if (!ready) return; if (screen === 'pause') { if (redraw) { redraw = false; draw(0); } return; }
    tick(clamp(raw, 0, 0.05));
    // Qualité automatique : définition d'abord, puis niveau ; retour en arrière si ça ne change rien
    if (perf.skip > 0) { perf.skip--; return; } if (perf.done || raw > 0.25) return; perf.t += raw; if (++perf.n < 50) return; const avg = perf.t / perf.n; perf.n = perf.t = 0;
    if (perf.before && avg > perf.before * 0.94) { quality /= 0.8; perf.done = true; size(); } else if (avg > 0.024 && quality > 0.6) { perf.before = avg; quality *= 0.8; size(); } else if (avg > 0.024 && save.gfx === 'auto' && tier !== 'low') { tier = tier === 'high' ? 'mid' : 'low'; perf.before = 0; quality = 0.85; size(); } else perf.before = 0;
  }
  addEventListener('resize', size); const oops = (e) => { console.error(e); fail('Le décor n’a pas pu se charger. Recharge la page pour réessayer.'); };
  HO.debug = { get G() { return G; }, camera, get hero() { return hero; }, get orso() { return orso; }, npc, get foes() { return foes; }, get cam() { return cam; }, get world() { return world; }, get screen() { return screen; }, get quality() { return `${tier} ${quality.toFixed(2)}`; }, get info() { return renderer.info; }, stick, keys, hit, rt, post, mirror, draw, tick, I };
  requestAnimationFrame(frame); load().catch(oops);
})(window.HO);
