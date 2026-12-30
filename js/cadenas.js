// Vol bloqué à l'écran : cadenas au-dessus de Sauter, Monter et Descendre, jauge du réservoir, aide. Les règles sont dans js/verrou.js.
(function (HO) {
  const { clamp } = HO, $ = (i) => document.getElementById(i), S = Math.sin;
  // Ouvert (.o) ou fermé (.f) selon la classe du bouton qui le porte
  const CAD = '<svg class="cad" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M6 10h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM12 13.500a1.700 1.700 0 0 0-1 3.100V19h2v-2.400a1.700 1.700 0 0 0-1-3.100z"/><g fill="none" stroke="currentColor" stroke-width="2.300" stroke-linecap="round"><path class="o" d="M7.800 5.200A4.200 4.200 0 0 1 16.200 5.700V10"/><path class="f" d="M7.800 10V6.700a4.200 4.200 0 0 1 8.400 0V10"/></g></svg>', FL = (d) => `<svg viewBox="0 0 24 12" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  if (HO.audio && HO.audio.more) HO.audio.more((tone, puff, now) => ({ // loquet qui claque, loquet qui lâche, turbine qui manque d'air
    bloque: (on) => { const t = now(); puff(t, 0.035, 2600, 0.3, 'bandpass', 1500); puff(t + (on ? 0.07 : 0.05), 0.06, on ? 1500 : 2100, on ? 0.42 : 0.22, 'bandpass', 500); if (on) puff(t + 0.09, 0.5, 420, 0.12, 'bandpass', 900); }, sec: () => { const t = now(); for (let i = 0; i < 3; i++) puff(t + i * 0.13, 0.08, 700 - i * 130, 0.3, 'bandpass', 260); } }));

  HO.makeCadenas = function (o) {
    const { hit, held, save, parure } = o, T = $('touch'), saut = T.querySelector('[data-k=jump]'), esq = T.querySelector('[data-k=dash]'), vib = (t) => { try { if (navigator.vibrate) navigator.vibrate(t); } catch (e) { /* sans vibreur */ } };
    saut.innerHTML = `${CAD}<span>Sauter</span>`; const mot = saut.lastChild;
    const cad = document.createElement('button'); cad.id = 'cadenas'; cad.setAttribute('aria-label', 'Bloquer le vol'); cad.innerHTML = `${CAD}<span>Bloquer</span>`;
    const pal = document.createElement('div'); pal.id = 'palier'; pal.innerHTML = `<b id="monte" role="button" aria-label="Monter">${FL('M5 9l7-6 7 6')}Monter</b><b id="descend" role="button" aria-label="Descendre">Descendre${FL('M5 3l7 6 7-6')}</b>`; T.append(cad, pal); const [up, down] = pal.children;
    const vol = document.createElement('div'); vol.id = 'vol'; vol.innerHTML = `${CAD}<b></b><i><u></u></i><span></span>`; $('hud').append(vol); const [, titre, jauge, aide] = vol.children, barre = jauge.firstChild;
    const actif = () => o.playing() && !o.talk.on, permis = () => HO.OPT.verrou !== false; let doigt = null, x0 = 0, y0 = 0, dep = 0, etat = -1, plein = -1, vole = 0, lu = '';

    // Sauter : un appui saute, garder vole, glisser jusqu'au cadenas bloque ; bloqué, un appui rend la main
    const tient = (on) => { T.classList.toggle('tient', on); cad.style.transform = ''; };
    const verrouille = () => { hit.bloque = 'oui'; held.fly = false; tient(false); vib(22); };
    const lache = (e) => { if (e && e.pointerId !== doigt) return; doigt = null; held.fly = false; saut.classList.remove('on'); tient(false); };
    saut.addEventListener('pointerdown', (e) => {
      e.preventDefault(); if (!actif() || doigt !== null) return; doigt = e.pointerId; x0 = e.clientX; y0 = e.clientY; saut.classList.add('on'); try { saut.setPointerCapture(e.pointerId); } catch (x) { /* sans effet */ }
      if (o.G().p.verrou) { hit.bloque = 'non'; vib(12); } else { hit.jump = held.fly = true; if (permis()) tient(true); }
    });
    saut.addEventListener('pointermove', (e) => {
      if (e.pointerId !== doigt || !T.classList.contains('tient')) return; const r = cad.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), monte = y0 - e.clientY;
      if (Math.hypot(dx, dy) < 40 && monte > 14) return verrouille(); if (monte > 74 && Math.abs(e.clientX - x0) < 60) return verrouille(); cad.style.transform = `scale(${(1 + 0.16 * clamp(monte / 60, 0, 1)).toFixed(3)})`; // il grossit à l'approche du doigt
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) saut.addEventListener(n, lache);
    cad.addEventListener('pointerdown', (e) => { e.preventDefault(); if (actif() && T.classList.contains('tient')) verrouille(); }); // un autre doigt peut aussi le toucher

    // Monter et Descendre : une seule bascule, le pouce peut glisser de l'une à l'autre
    let pd = null; const regle = (e) => { const r = pal.getBoundingClientRect(), h = e && e.clientY < r.top + r.height / 2; held.haut = !!e && h; held.bas = !!e && !h; up.classList.toggle('on', held.haut); down.classList.toggle('on', held.bas); };
    pal.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!actif() || pd !== null) return; pd = e.pointerId; try { pal.setPointerCapture(e.pointerId); } catch (x) { /* sans effet */ } regle(e); });
    pal.addEventListener('pointermove', (e) => { if (e.pointerId === pd) regle(e); }); const pose = (e) => { if (e && e.pointerId !== pd) return; pd = null; regle(null); }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pal.addEventListener(n, pose);

    return {
      // Pause, menu, dialogue, perte du focus : plus aucun doigt ne compte. Le vol bloqué, lui, attend la reprise
      lache() { hit.bloque = false; lache(); pose(); },
      ev(n, a) {
        if (n === 'bloque') { HO.audio.fx('bloque', a); if (a) { dep = 0.5; parure.cache(); if (save.saut !== 9) { save.saut = 9; o.store(); } } return true; }
        if (n === 'sec') { HO.audio.fx('sec'); if (o.tactile()) vib([40, 60, 40]); return true; }
        return false;
      },
      hud(dt) {
        const G = o.G(), p = G.p, on = !!p.verrou, ok = permis(), tel = o.tactile(), f = G.sand ? 1 : clamp(p.fuel / HO.reservoir(G), 0, 1), voit = !G.sand && (p.fly || on || f < 0.985) && !p.ride, bas = voit && f < HO.VERROU.alerte, k = (on ? 1 : 0) + (ok ? 2 : 0) + (voit ? 4 : 0) + (bas ? 8 : 0) + (p.fly ? 16 : 0) + (p.ride ? 32 : 0) + (tel ? 64 : 0) + (held.manette ? 128 : 0);
        if (!ok && T.classList.contains('tient')) tient(false);
        if (k !== etat) {
          etat = k; T.classList.toggle('bloque', on); T.classList.toggle('sans', !ok); saut.classList.toggle('jauge', voit); saut.classList.toggle('sec', bas); const m = on ? 'Débloquer' : 'Sauter'; if (mot.textContent !== m) mot.textContent = m; saut.setAttribute('aria-pressed', on); if (!on) pose();
          const voir = !tel && !p.ride && (on || voit || (p.fly && ok)), t = (l) => l.map(([c, q]) => `<kbd>${c}</kbd><em>${q}</em>`).join(''), M = held.manette; vol.className = (voir ? 'on' : '') + (on ? ' bloque' : '') + (bas ? ' sec' : '') + (ok ? '' : ' sans'); jauge.hidden = !voit; titre.textContent = on ? 'Vol bloqué' : p.fly && ok ? 'Vol' : 'Réservoir';
          const h = on ? t(M ? [['A', 'monter'], ['LT', 'descendre'], ['A + RB', 'débloquer']] : [['Espace', 'monter'], ['W', 'descendre'], ['B', 'débloquer']]) : p.fly && ok ? t(M ? [['RB', 'bloquer']] : [['B', 'bloquer']]) : ''; if (h !== lu) { lu = h; aide.innerHTML = h; }
        }
        const q = Math.round(f * 60) / 60; if (q !== plein) { plein = q; saut.style.setProperty('--f', q); barre.style.transform = `scaleX(${q})`; }
        if (dep > 0) { dep = Math.max(0, dep - dt); saut.style.transform = !o.calme && dep ? `scale(${(1 + 0.14 * S(dep / 0.5 * Math.PI)).toFixed(3)})` : ''; } // le bouton confirme d'un battement
        // Les deux premiers vols, une bulle dit comment lâcher le bouton
        vole = p.fly && !on ? vole + dt : 0; if (ok && vole > 0.35 && (save.saut || 0) < 2 && !o.talk.on && (innerHeight > 480 || !$('msg').className) && parure.libre()) { save.saut = (save.saut || 0) + 1; o.store(); if (tel) parure.montre(saut, 'Voler sans garder le doigt', 'Garde Sauter, glisse jusqu’au cadenas.', 7, innerHeight <= 480 ? esq : $('magic')); else parure.montre(vol, 'Rester en l’air', held.manette ? 'Garde A et appuie sur RB : le vol se bloque.' : 'Appuie sur B, sans garder Espace.', 7); }
      },
    };
  };
})(window.HO);
