// Tout le son est synthétisé : moteur, pneus, nitro, musique synthwave.
(function (HO) {
  let ac, out, eng, noise, music, step = 0, next = 0, song = 0;
  const A = HO.audio = { on: true };
  const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);

  A.start = function () {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    ac = new C(); out = ac.createDynamicsCompressor(); const master = A.master = ac.createGain(); master.gain.value = A.on ? 0.8 : 0;
    out.connect(master); master.connect(ac.destination);
    const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noise = buf;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 3; const g = ac.createGain(); g.gain.value = 0; lp.connect(g); g.connect(out);
    const osc = [['sawtooth', 1], ['square', 0.5], ['sawtooth', 1.505]].map(([t, m]) => { const o = ac.createOscillator(), v = ac.createGain(); o.type = t; v.gain.value = t === 'square' ? 0.5 : 0.35; o.connect(v); v.connect(lp); o.start(); return [o, m]; });
    const loop = (type, f, q) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; v.gain.value = 0; s.connect(b); b.connect(v); v.connect(out); s.start(); return { b, v }; };
    eng = { osc, lp, g, wind: loop('bandpass', 700, 0.6), skid: loop('bandpass', 1500, 5), jet: loop('lowpass', 900, 1) };
    music = ac.createGain(); music.gain.value = 0.3; music.connect(out); next = ac.currentTime + 0.1;
    setInterval(tick, 60);
  };
  A.mute = (on) => { A.on = on; if (A.master) A.master.gain.setTargetAtTime(on ? 0.8 : 0, ac.currentTime, 0.03); };
  A.sleep = (z) => { if (ac) (z ? ac.suspend() : ac.resume()).catch(() => {}); };
  A.song = (i) => { song = i; };

  A.drive = function (c, live) { // appelé à chaque image
    if (!eng) return;
    const t = ac.currentTime, v = Math.abs(c.v), gears = [0, 16, 31, 47, 63, 200]; let k = 0; while (v > gears[k + 1]) k++;
    const f = k === 4 ? Math.min(1, (v - 63) / 45) : (v - gears[k]) / (gears[k + 1] - gears[k]), hzE = 52 + 74 * f + k * 9;
    const set = (p, x, s) => p.setTargetAtTime(x, t, s || 0.05);
    for (const [o, m] of eng.osc) set(o.frequency, hzE * m, 0.04);
    set(eng.lp.frequency, 320 + 1500 * f + (c.boosting ? 1300 : 0)); set(eng.g.gain, live ? 0.15 + 0.05 * f : 0, 0.1);
    set(eng.wind.v.gain, live ? Math.pow(v / 100, 2) * 0.22 : 0); set(eng.wind.b.frequency, 400 + v * 9);
    set(eng.skid.v.gain, live && c.drift ? 0.2 * Math.min(1, Math.abs(c.slip) * 2) : live && c.scrape ? 0.22 : 0, 0.03); set(eng.skid.b.frequency, c.drift ? 1300 + Math.abs(c.slip) * 900 : 3200);
    set(eng.jet.v.gain, live && (c.boosting || c.padT > 0) ? 0.4 : 0, 0.06);
  };
  function tone(f, t, len, type, vol, to, dest) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g); g.connect(dest || out); o.start(t); o.stop(t + len + 0.02);
  }
  function puff(t, len, f, vol, type, dest) {
    const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = type || 'highpass'; b.frequency.value = f;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); s.connect(b); b.connect(g); g.connect(dest || out); s.start(t, Math.random()); s.stop(t + len);
  }
  A.beep = (go) => ac && tone(go ? 880 : 440, ac.currentTime, go ? 0.6 : 0.22, 'square', 0.16);
  A.hit = (p) => { if (!ac) return; tone(130, ac.currentTime, 0.22, 'sine', 0.5 * p, 40); puff(ac.currentTime, 0.16, 900, 0.35 * p, 'lowpass'); };
  A.pad = () => { if (ac) { tone(330, ac.currentTime, 0.3, 'sawtooth', 0.09, 1320); } };
  A.click = () => ac && tone(620, ac.currentTime, 0.07, 'triangle', 0.14, 900);
  A.win = () => ac && [0, 4, 7, 12, 16].forEach((n, i) => tone(hz(64 + n), ac.currentTime + i * 0.11, 0.5, 'square', 0.1));

  const SONGS = [[[45, 45, 41, 43], [57, 60, 64, 69]], [[42, 38, 45, 40], [54, 57, 61, 66]], [[38, 46, 41, 36], [62, 65, 69, 74]]];
  function tick() {
    if (ac.state !== 'running') { next = ac.currentTime + 0.1; return; }
    if (next < ac.currentTime - 0.5) next = ac.currentTime + 0.05;
    while (next < ac.currentTime + 0.18) {
      const s16 = 60 / [118, 126, 122][song] / 4, i = step % 16, bar = Math.floor(step / 16), [roots, arp] = SONGS[song], root = roots[Math.floor(bar / 2) % 4], t = next;
      if (i % 4 === 0) tone(140, t, 0.17, 'sine', 0.95, 42, music);
      if (i % 8 === 4) { puff(t, 0.17, 1400, 0.5, 'highpass', music); tone(210, t, 0.09, 'triangle', 0.3, 120, music); }
      if (i % 2 === 0) puff(t, i % 4 === 2 ? 0.09 : 0.03, 8000, 0.18, 'highpass', music);
      if (i % 4) tone(hz(root - (i % 8 === 6 ? 0 : 12)), t, s16 * 1.1, 'sawtooth', 0.2, 0, music);
      if (bar % 8 > 1) tone(hz(arp[(i * 3 + bar) % 4] + (root - roots[0]) + (i % 8 > 5 ? 12 : 0)), t, 0.2, 'square', 0.05, 0, music);
      if (i === 0 && bar % 2 === 0) [0, 7, 12, 15].forEach((n) => tone(hz(root + 12 + n), t, s16 * 30, 'sawtooth', 0.032, 0, music));
      next += s16; step++;
    }
  }
})(window.HO);
