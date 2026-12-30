// Moteur de sons : joue les enregistrements de js/sons.js, placés dans l'espace. Qui joue quoi et quand : js/bruitages.js.
// Chaîne : voix -> effets, ambiance ou musique -> compresseur -> limiteur -> arrondi des crêtes -> volume général.
(function (HO) {
  const A = HO.audio = { on: true }, { clamp } = HO, HZ = 32000, RESERVE = 40e6; // mémoire gardée pour les sons décodés, en octets
  // Familles : voix simultanées, priorité, distance où le son est entier, portée
  const FAM = { pas: [4, 1, 4, 45], corps: [4, 2, 5, 50], arme: [5, 3, 5, 60], impact: [7, 3, 6, 80], casse: [9, 3, 13, 170], gros: [5, 6, 22, 900], pouvoir: [9, 5, 12, 260], ennemi: [8, 4, 7, 90], armure: [8, 4, 6, 60], ui: [4, 7, 1, 9], bete: [6, 1, 6, 120], lieu: [6, 0, 9, 220], engin: [4, 1, 8, 110] };
  let ac = null, dec = null, dort = false, somme, maitre, bus, creux, sourd, echo, blanc, voix = [], tour = 0, charge = 0, baisseT = 0; const lits = {}, banque = {}, dernier = {}, L = A.oreille = { x: 0, y: 0, z: 0, rx: 1, rz: 0, dedans: 0, lent: 1, lieu: 'plaine' };
  const son = () => (HO.OPT && HO.OPT.son) || { general: 1, effets: 1, ambiance: 1, musique: 0.6 }, courbe = (v) => Math.pow(clamp(+v || 0, 0, 1), 1.5), vise = (q, v, t) => q.setTargetAtTime(v, ac.currentTime, t);

  // ---------------------------------------------------------------- Mise en route, au premier geste
  A.start = function () {
    if (ac) { reprend(); return; } const K = window.AudioContext || window.webkitAudioContext; if (!K) return; try { ac = new K(); } catch (e) { return; } A.ac = ac;
    const gain = (v, vers) => { const g = ac.createGain(); g.gain.value = v; if (vers) g.connect(vers); return g; }, comp = (s, k, r, a, d) => { const c = ac.createDynamicsCompressor(); c.threshold.value = s; c.knee.value = k; c.ratio.value = r; c.attack.value = a; c.release.value = d; return c; };
    maitre = A.master = gain(0, ac.destination); const doux = ac.createWaveShaper(), n = 4096, T = new Float32Array(n + 1); for (let i = 0; i <= n; i++) { const x = (i / n * 2 - 1) * 2, a = Math.abs(x); T[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.25 * Math.tanh((a - 0.7) / 0.25)); } doux.curve = T; doux.connect(maitre); // jamais au-delà de 0,95, même sous un immeuble qui tombe
    const pre = gain(0.5, doux), lim = comp(-5, 0, 20, 0.001, 0.09), serre = comp(-10, 12, 2.2, 0.005, 0.2), post = gain(0.72, lim), bas = ac.createBiquadFilter(), sub = ac.createBiquadFilter(); lim.connect(pre); serre.connect(post); bas.type = 'lowshelf'; bas.frequency.value = 130; bas.gain.value = -4; sub.type = 'highpass'; sub.frequency.value = 38; bas.connect(sub); sub.connect(serre); somme = gain(1, bas); // les infrasons d'une explosion, muets sur un téléphone, ne mangent pas le reste
    creux = gain(1, somme); sourd = ac.createBiquadFilter(); sourd.type = 'lowpass'; sourd.frequency.value = 20000; sourd.connect(creux); bus = { effets: gain(1, somme), ambiance: gain(1, sourd), musique: gain(0.5, creux) };
    echo = { entree: gain(1), a: null, i: 0, nom: '' }; echo.v = [0, 1].map(() => { const c = ac.createConvolver(), g = gain(0, bus.effets); echo.entree.connect(c); c.connect(g); return { c, g }; });
    const D = window.OfflineAudioContext || window.webkitOfflineAudioContext; try { dec = new D(1, 32, HZ); } catch (e) { dec = ac; } // décodés à 32 kHz : un quart de mémoire en moins
    const vide = ac.createBufferSource(); vide.buffer = ac.createBuffer(1, 64, ac.sampleRate); vide.connect(maitre); vide.start(0); // débloque le son sur iPhone
    A.mute(A.on); reglages(true); apporte('js/sons.js', () => setTimeout(() => apporte('js/musique.js'), 9000)); reprend();
  };
  const reprend = () => { if (ac && !dort && !document.hidden && ac.state !== 'running') { const p = ac.resume(); if (p && p.catch) p.catch(() => {}); } };
  for (const e of ['pointerup', 'touchend', 'keydown']) document.addEventListener(e, reprend, { passive: true, capture: true }); // après un appel ou une alarme, le premier geste rend le son
  function apporte(src, suite) { const s = document.createElement('script'); s.src = src; s.async = true; s.onload = () => { charge++; if (suite) suite(); }; s.onerror = () => { if (suite) suite(); }; document.head.appendChild(s); } // une balise et non fetch : marche aussi en ouvrant le fichier
  A.pret = () => !!(ac && charge); A.mute = (on) => { A.on = on; if (ac) vise(maitre.gain, on && !dort ? courbe(son().general) : 0, 0.03); };
  let arret = 0; A.sleep = (z) => { dort = z; if (!ac) return; clearTimeout(arret); if (z || document.hidden) { vise(maitre.gain, 0, 0.012); arret = setTimeout(() => { if (dort || document.hidden) ac.suspend().catch(() => {}); }, 70); } else { reprend(); A.mute(A.on); } }; // fondu court : couper net claquerait
  document.addEventListener('visibilitychange', () => A.sleep(dort)); // onglet caché : silence, sans oublier si le jeu était en pause
  const vu = {}; function reglages(force) { const o = son(); for (const k of ['general', 'effets', 'ambiance', 'musique']) { const v = +o[k]; if (!force && vu[k] === v) continue; vu[k] = v; if (k === 'general') A.mute(A.on); else vise(bus[k].gain, courbe(v), 0.06); } }

  // ---------------------------------------------------------------- Banque : chaque son n'est décodé qu'au premier besoin, le plus ancien s'en va quand la mémoire est pleine
  let octets = 0, encours = 0; const file = [];
  const case_ = (cle, i) => { const S = HO.SONS && HO.SONS[cle]; if (!S || !S[i]) return null; const b = banque[cle] || (banque[cle] = S.map(() => null)); return b[i] || (b[i] = { cle, i, b: null, d: 0, t: 0, att: null, faux: false }); };
  function demande(q, vite) { if (q.b || q.att || q.faux) return; q.att = []; if (vite) file.unshift(q); else file.push(q); pompe(); }
  // La compression abîme un peu les deux bouts d'une boucle : la fin se fond en 15 ms vers ce qui précède le début, le retour ne claque pas
  function raccord(d, T, sr) { const n = Math.floor(sr * 0.015), a = Math.round(T[0] * sr) - n, b = Math.round(T[1] * sr) - n; if (a < 0 || b + n >= d.length) return; for (let i = 0; i < n; i++) { const w = (i + 1) / n; d[b + i] += (d[a + i] - d[b + i]) * w; } }
  function pompe() {
    while (encours < 3 && file.length) {
      const q = file.shift(); encours++; let fait = false; const s = atob(HO.SONS[q.cle][q.i]), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i);
      const fin = (b) => { if (fait) return; fait = true; encours--; const w = q.att; q.att = null; if (b) { q.b = b; q.t = ac.currentTime; octets += b.length * 4; const d = b.getChannelData(0), T = HO.SONS_BOUCLES[q.cle]; if (T) raccord(d, T, b.sampleRate); let i = 0; while (i < d.length && Math.abs(d[i]) < 0.012) i++; q.d = Math.max(0, i / b.sampleRate - 0.002); A.nDec = (A.nDec || 0) + 1; for (const f of w) f(q); range(); } else q.faux = true; pompe(); }; // q.d : le silence ajouté par la compression est sauté
      try { const p = dec.decodeAudioData(u.buffer, fin, () => fin(null)); if (p && p.catch) p.catch(() => fin(null)); } catch (e) { fin(null); }
    }
  }
  function range() { if (octets < RESERVE) return; const t = ac.currentTime, l = []; for (const k in banque) for (const q of banque[k]) if (q && q.b && t - q.t > 6) l.push(q); l.sort((a, b) => a.t - b.t); for (const q of l) { if (octets < RESERVE * 0.8) break; octets -= q.b.length * 4; q.b = null; } }
  A.memoire = () => octets; A.attente = () => encours + file.length; A.voix = () => voix.reduce((n, v) => n + (v.mort ? 0 : 1), 0); A.prepare = (...cles) => { for (const c of cles) { const S = HO.SONS && HO.SONS[c]; if (S) S.forEach((_, i) => demande(case_(c, i))); } };
  function tire(cle) { const S = HO.SONS && HO.SONS[cle]; if (!S) return -1; let i = Math.floor(Math.random() * S.length); const d = dernier[cle]; if (S.length > 1 && d && (i === d[0] || (S.length > 3 && i === d[1]))) i = (i + 1 + (((i + 1) % S.length) === d[0] && S.length > 2 ? 1 : 0)) % S.length; if (d) { d[1] = d[0]; d[0] = i; } else dernier[cle] = [i, -1]; return i; } // jamais deux fois de suite la même prise

  // ---------------------------------------------------------------- Espace : force, côté, sourdine et retard selon la distance
  const E = { g: 1, pan: 0, f: 0, d: 0, w: 0 };
  function place(x, y, z, plein, portee) {
    const dx = x - L.x, dy = y - L.y, dz = z - L.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), h = Math.sqrt(dx * dx + dz * dz); E.d = d; E.g = d > portee ? 0 : (d <= plein ? 1 : plein / (plein + (d - plein) * 1.15)) * clamp((portee - d) / (portee * 0.3), 0, 1);
    E.pan = h < 0.3 ? 0 : clamp((dx * L.rx + dz * L.rz) / h * Math.min(1, h / 5) * 0.85, -0.9, 0.9); E.f = d > plein * 2.5 ? Math.max(700, 17000 / (1 + (d - plein * 2.5) / (plein * 4))) : 0; if (L.dedans > 0.5 && d > 7) { E.f = Math.min(E.f || 1100, 1100); E.g *= 0.6; } E.w = clamp(0.35 + d / 60, 0.35, 1.3);
  }
  const cote = (v) => { if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = v; return { n: p, met: (q) => vise(p.pan, q, 0.06) }; } const p = ac.createPanner(); p.panningModel = 'equalpower'; const met = (q) => p.setPosition(q, 0, 1 - Math.abs(q)); met(v); return { n: p, met }; };
  function libre(v, t) { v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.vol, t); v.g.gain.linearRampToValueAtTime(0, t + 0.04); try { v.s.stop(t + 0.05); } catch (e) { /* déjà finie */ } v.mort = true; }
  function admise(fam, vol) { // trop de voix : la plus faible des moins importantes laisse sa place, sinon ce son est ignoré
    const F = FAM[fam], max = A.max || 30, t = ac.currentTime; let n = 0, N = 0, a = null, b = null; for (const v of voix) { if (v.mort) continue; N++; const u = v.vol * (1 - 0.6 * clamp((t - v.t) / 1.5, 0, 1)); if (v.fam === fam) { n++; if (!a || u < a.u) { a = v; v.u = u; } } if (v.pr <= F[1] && (!b || v.pr < b.pr || (v.pr === b.pr && u < (b.u || 0)))) { b = v; v.u = u; } }
    if (n >= F[0]) { if (a.u > vol * 1.3) return false; libre(a, t); } else if (N >= max) { if (!b) return false; libre(b, t); } return true;
  }
  // o : f famille, v force, r hauteur, x y z lieu, dt retard, sec sans écho, i prise imposée, bus ; rend vrai si le son part ou va partir
  A.joue = function (cle, o) {
    if (!ac || ac.state !== 'running' || !HO.SONS) return false; const fam = o.f || 'corps', F = FAM[fam], ou = o.x !== undefined; let g = o.v === undefined ? 1 : o.v; if (ou) { place(o.x, o.y, o.z, F[2], F[3]); g *= E.g; } if (g < 0.012) return false;
    const i = o.i === undefined ? tire(cle) : o.i, q = i < 0 ? null : case_(cle, i); if (!q || q.faux) return false; const t0 = ac.currentTime; if (!q.b) demande(q, true); if (!q.b) { if (q.att) q.att.push(() => { const r = ac.currentTime - t0, d = o.dt || 0; if (r < d + (fam === 'gros' || fam === 'pouvoir' || o.tard ? 0.6 : 0.16)) { const c = Object.assign({}, o); c.i = i; c.dt = Math.max(0, d - r); A.joue(cle, c); } }); return true; } // arrivé trop tard pour coller au geste : on s'en passe
    if (!admise(fam, g)) return false; const s = ac.createBufferSource(), v = ac.createGain(), p = ou ? cote(E.pan) : null, t = t0 + (o.dt || 0) + (fam === 'gros' && ou && E.d > 30 ? Math.min(1.1, E.d / 340) : 0), vol = g * (0.86 + Math.random() * 0.24), sortie = bus[o.bus || (fam === 'lieu' || fam === 'bete' ? 'ambiance' : 'effets')]; q.t = t0;
    s.buffer = q.b; s.playbackRate.value = (o.r || 1) * (o.fixe ? 1 : 0.95 + Math.random() * 0.1) * L.lent; v.gain.value = vol; let n = s; const fl = Math.min(E.f && ou ? E.f : 20000, o.lp || 20000); if (fl < 15000) { const b = ac.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = fl; b.Q.value = 0.4; n.connect(b); n = b; } n.connect(v); if (p) { v.connect(p.n); p.n.connect(sortie); } else v.connect(sortie);
    let w = null; if (!o.sec && fam !== 'ui') { w = ac.createGain(); w.gain.value = ou ? E.w : 0.4; v.connect(w); w.connect(echo.entree); }
    const e = { s, g: v, fam, pr: F[1], vol, t, mort: false }; voix.push(e); s.onended = () => { e.mort = true; v.disconnect(); if (p) p.n.disconnect(); if (w) w.disconnect(); }; s.start(t, q.d); A.nJoue = (A.nJoue || 0) + 1; if (A.trace) A.trace(cle, vol, t); return true;
  };

  // ---------------------------------------------------------------- Boucles : redemandées à chaque passage, elles s'éteignent seules quand on cesse. id : une par source
  A.lit = function (id, cle, v, o) {
    if (!ac || !HO.SONS || ac.state !== 'running') return null; let q = lits[id]; o = o || O; let pan = 0, f = o.lp || 20000; if (o.x !== undefined) { place(o.x, o.y, o.z, o.plein || 7, o.portee || 60); v *= E.g; pan = E.pan; if (E.f) f = Math.min(f, E.f); }
    if (q && q.cle !== cle) { if (q.vol > 0.002) { q.vu = tour - 1; v = 0; } else { coupe(id); q = null; } } if (!q) { if (v < 0.006) return null; const e = case_(cle, o.i || 0); if (!e || e.faux) return null; if (!e.b) { demande(e, false); return null; }
      const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), p = cote(pan), B = HO.SONS_BOUCLES[cle]; s.buffer = e.b; b.type = 'lowpass'; b.frequency.value = f; b.Q.value = 0.3; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(p.n); p.n.connect(bus[o.bus || 'ambiance']); q = lits[id] = { cle, q: e, s, b, g, p, vol: 0, r: 1, f, pan, vu: tour, muet: 0, fini: false }; if (A.trace) A.trace(cle, v, ac.currentTime);
      if (B) { s.loop = true; s.loopStart = B[0]; s.loopEnd = B[1]; s.start(ac.currentTime, o.debut ? 0.12 : B[0] + Math.random() * (B[1] - B[0]) * 0.95); } else { s.start(ac.currentTime, e.d); s.onended = () => { q.fini = true; }; } }
    q.vu = tour; q.q.t = ac.currentTime; const k = o.t || 0.12, r = (o.r || 1) * L.lent; if (Math.abs(v - q.vol) > 0.004 + q.vol * 0.03 || (v === 0 && q.vol > 0)) { q.vol = v; vise(q.g.gain, v, k); } if (Math.abs(r - q.r) > 0.006) { q.r = r; vise(q.s.playbackRate, r, 0.1); } if (Math.abs(f / q.f - 1) > 0.06) { q.f = f; vise(q.b.frequency, f, 0.1); } if (Math.abs(pan - q.pan) > 0.03) { q.pan = pan; q.p.met(pan); } return q;
  };
  const O = {}; function coupe(id) { const q = lits[id]; delete lits[id]; try { q.s.stop(); } catch (e) { /* déjà arrêtée */ } q.g.disconnect(); q.p.n.disconnect(); }
  // Fin d'un passage : boucles oubliées, réglages, voix terminées
  A.passe = function (dt) {
    if (!ac) return; reglages(); for (const id in lits) { const q = lits[id]; if (q.vu !== tour && q.vol > 0) { q.vol = 0; vise(q.g.gain, 0, id === 'musique' ? 0.9 : 0.16); q.muet = 0; } if (q.vol === 0) { q.muet += dt; if (q.fini || q.muet > (id === 'musique' ? 4 : 1.1)) coupe(id); } else q.muet = 0; } tour++;
    let n = 0; for (const v of voix) if (!v.mort) voix[n++] = v; voix.length = n; if (baisseT > 0 && (baisseT -= dt) <= 0) vise(creux.gain, 1, 0.7);
  };
  A.lits = lits; A.baisse = (k, t) => { if (!ac) return; vise(creux.gain, 1 - k, 0.03); baisseT = Math.max(baisseT, t); }; A.sourdine = (f) => { if (ac && Math.abs((A._f || 0) / f - 1) > 0.05) { A._f = f; vise(sourd.frequency, f, 0.25); } };

  // ---------------------------------------------------------------- Écho : quatre lieux, réponses calculées une fois. Durée, premier retour, brillance, niveau
  const LIEUX = { plaine: [1.5, 0.09, 0.12, 0.1], rue: [1.1, 0.028, 0.3, 0.3], salle: [0.75, 0.008, 0.38, 0.4], rocher: [1.9, 0.045, 0.2, 0.26] }, rep = {};
  function reponse(nom) { if (rep[nom]) return rep[nom]; const [T, pre, br] = LIEUX[nom], sr = ac.sampleRate, n = Math.floor(T * sr), b = ac.createBuffer(2, n, sr); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c), p = Math.floor(pre * sr); let y = 0; for (let i = p; i < n; i++) { const k = (i - p) / (n - p), a = br * (1 - 0.75 * k); y += a * ((Math.random() * 2 - 1) * Math.exp(-5.5 * k) * Math.min(1, (i - p) / 90 + 0.2) - y); d[i] = y; } for (let j = 0; j < 5; j++) { const i = p + Math.floor((j * 0.021 + Math.random() * 0.012) * sr); if (i < n) d[i] += (Math.random() < 0.5 ? -1 : 1) * 0.5 / (j + 1); } } return (rep[nom] = b); }
  A.lieu = function (nom) { if (!ac || echo.nom === nom || !LIEUX[nom]) return; echo.nom = nom; const a = echo.v[echo.i], b = echo.v[echo.i = 1 - echo.i]; b.c.buffer = reponse(nom); vise(a.g.gain, 0, 0.3); vise(b.g.gain, LIEUX[nom][3], 0.3); };

  // ---------------------------------------------------------------- Ancienne interface : les autres fichiers appellent A.fx(nom, valeur), et peuvent encore ajouter des sons simples avec A.more
  const FX = A.sons = {}, vus = {}, now = () => ac.currentTime, busy = (k, d) => { const t = now(); if (t < (vus[k] || 0) + d) return true; vus[k] = t; return false; }; A.busy = busy;
  const bruit = () => { if (!blanc) { blanc = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = blanc.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return blanc; };
  function env(g, t, len, vol, doux) { if (doux) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + doux); } else g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); }
  function tone(f, t, len, type, vol, to, dest, doux) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); env(g, t, len, vol, doux); o.connect(g); g.connect(dest || bus.effets); o.start(t); o.stop(t + len + 0.03); }
  function puff(t, len, f, vol, type, to, dest) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = bruit(); b.type = type || 'highpass'; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len); env(g, t, len, vol); s.connect(b); b.connect(g); g.connect(dest || bus.effets); s.start(t, Math.random() * 0.3); s.stop(t + len); }
  A.more = (make) => { const o = make(tone, puff, now, busy); for (const k in o) if (!FX[k]) FX[k] = o[k]; }; // un enregistrement l'emporte sur un son calculé
  A.fx = (n, a) => { if (ac && ac.state === 'running' && FX[n]) FX[n](a); };
})(window.HO);
