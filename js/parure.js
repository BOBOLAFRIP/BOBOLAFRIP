// Armure à l'écran : boutons, jauge, teintes de l'arsenal, sons, éclats, lumière et recul de caméra. Les règles sont dans js/blindage.js, le dessin dans js/armure.js.
(function (HO) {
  const { clamp } = HO, T3 = window.THREE, $ = (i) => document.getElementById(i), S = Math.sin;
  // Buste en trois tons pour choisir la teinte
  const BUSTE = (t) => `<svg viewBox="0 0 64 60" aria-hidden="true"><g fill="${t.c}"><path d="M23 4h18l5 12-3 10 13 6 5 28H3l5-28 13-6-3-10z"/></g><g fill="${t.a}"><path d="M25 3h14l3 9-10 4-10-4zM22 15l8 3v8l-7-3zM42 15l-8 3v8l7-3zM15 33l15-3v7l-6 6 4 5-2 11H16zM49 33l-15-3v7l6 6-4 5 2 11h10z"/></g><g fill="${t.b}"><path d="M2 46l3-13 9-4-1 14zM62 46l-3-13-9-4 1 14zM26 27l6 2 6-2-1 3H27z"/></g><g fill="${t.lum}"><path d="M23 17l7 2.600v1.700l-7-2.600zM41 17l-7 2.600v1.700l7-2.600zM32 37l5 6-5 7-5-7z"/></g></svg>`;

  HO.makeParure = function (o) {
    const IC = HO.ICONS, set = (e, k, v) => { if (e[k] !== v) e[k] = v; }, bS = $('suitB'), bR = $('rayB'), row = $('row'), jauge = $('suit'), barre = jauge.querySelector('u'), save = o.save, lum = HO.TEINTES.map((t) => new T3.Color(t.lum)), vif = lum.map((c) => c.clone().multiplyScalar(5)), acier = new T3.Color(0.5, 0.52, 0.56);
    let grain = 0, attente = 0, etat = '', niveau = -1, cdS = -1, cdR = -1; bS.innerHTML = IC.suit + '<u></u><kbd>N</kbd>'; bR.innerHTML = IC.ray + '<u></u><kbd>X</kbd>'; jauge.insertAdjacentHTML('afterbegin', IC.suit); const uS = bS.querySelector('u'), uR = bR.querySelector('u');
    const cle = (pc, tel) => (o.tactile() ? tel : pc), arm = () => o.G().p.arm, fx = (n, a) => HO.audio.fx(n, a);
    const secoue = (k) => { o.cam.shake = Math.max(o.cam.shake, k); };
    const vu = (n) => { if ((save.armure || 0) < n) { save.armure = n; o.store(); } };
    return {
      recul: 0,
      // Nouvelle partie, ou monde rebâti : la teinte choisie suit le pilote, l'armure portée aussi
      neuf(avant) { const a = arm(), q = avant && avant.arm; if (HO.TEINTES[save.teinte]) a.teinte = save.teinte; else save.teinte = a.teinte; if (q) { a.on = q.on; a.k = q.k; a.plein = q.plein; } grain = Math.round(a.k * 18); attente = 0; etat = ''; },
      // Retour au menu : rien ne reste allumé dans le décor, ni rayon ni mise en place à moitié faite
      range() { const a = arm(); if (a) { a.tir = a.ray = a.charge = a.choc = a.brise = 0; a.k = a.on ? 1 : 0; a.plein = a.on; } },
      // Vrai si l'événement est entièrement traité ici
      ev(n, a) {
        const p = o.G().p, t = p.arm && p.arm.teinte;
        if (n === 'armure') { if (!save.armure) o.say('', 0.01); vu(1); fx(n, a); if (a) { o.burst(p.x, p.y + 1.25, p.z, 14, 1.8, vif[t], 0, 0.5, [0.016, 0, 1, -1]); secoue(0.25); } return true; }
        if (n === 'verrou') { fx(n); secoue(0.35); o.burst(p.x, p.y + 0.12, p.z, 16, 3.4, vif[t], 0, 0.4, [0.022, 0, 1, 6]); if ((save.armure || 0) < 2) { vu(2); o.say(cle('X : rayon de poitrine', 'Nouveau : rayon de poitrine'), 2.6); } return true; }
        if (n === 'encaisse') { fx(n); secoue(0.5); o.burst(a.x, a.y, a.z, 26, 6, vif[t], 0, 0.35, [0.03, 0, 1, 8]); return true; }
        if (n === 'brise') { fx(n); secoue(1.1); o.burst(a.x, a.y, a.z, 120, 9, vif[t], 0, 0.7, [0.035, 0, 1, 9]); o.burst(a.x, a.y, a.z, 60, 6, acier, 0.9, 1.4, [0.05, 0, 0.6, 11]); return true; }
        if (n === 'impact') { fx(n); secoue(clamp(a.r * 0.22, 0.4, 0.9)); return true; }
        if (n === 'onde') { fx(n); secoue(0.7); return true; }
        if (n === 'nexus') { fx(n); o.burst(p.x, p.y + 1, p.z, 140, 7, vif[t], 0, 1.3, [0.045, 0, 0.7, 2]); return true; }
        if (n === 'prete' || n === 'rayonne') { fx(n); return true; }
        return false;
      },
      // À chaque image : grains qui s'assemblent, lumière du front de nanites, recul de la caméra
      image(dt, aura) {
        const G = o.G(), p = G.p, a = p.arm; if (!a) return; const g = Math.round(a.k * 18); if (g !== grain && !a.brise) { grain = g; fx('grain', a.k); } if (a.brise) grain = g;
        const bouge = a.k > 0 && a.k < 1 ? S(a.k * Math.PI) : 0, feu = Math.max(a.charge * 0.7, a.ray), w = o.calme ? 0 : bouge * 0.95 + feu * 0.5 + a.k * 0.25; this.recul += (w - this.recul) * Math.min(1, dt * 7);
        const e = Math.max(bouge * 1.5, feu * 1.4, a.choc > 0.6 ? 1.3 : 0); if (e > 0.02) { aura.color.lerp(lum[a.teinte], Math.min(1, e)); aura.intensity = Math.max(aura.intensity, e); aura.position.set(p.x + S(p.face) * 0.95, p.y + 1.25, p.z + Math.cos(p.face) * 0.95); }
      },
      hud(dt, parle) {
        const G = o.G(), p = G.p, a = p.arm, mis = a.on && a.k > 0.5, k = (a.on ? 1 : 0) + (mis ? 2 : 0) + ((save.armure || 0) < 1 ? 4 : 0) + (a.cd > 0 ? 8 : 0) + 16 * a.teinte + (!G.sand && (p.mana < HO.ARMURE.mana || a.e <= HO.ARMURE.use + 0.02) ? 256 : 0) + (a.nexus ? 512 : 0);
        if (k !== etat) { etat = k; bS.setAttribute('aria-pressed', a.on); bS.className = k & 4 ? 'neuf' : ''; bR.hidden = !mis; row.classList.toggle('arme', mis); bR.className = k & 256 ? 'low' : ''; jauge.hidden = !mis || G.sand; const l = HO.TEINTES[a.teinte].lum; row.style.setProperty('--lum', l); jauge.style.setProperty('--lum', l); jauge.style.setProperty('--n', HO.coupsArmure(a)); }
        const e = Math.round(a.e * 100); if (e !== niveau) { niveau = e; barre.style.width = e + '%'; jauge.setAttribute('aria-valuenow', e); jauge.classList.toggle('bas', e < 35); }
        const c1 = Math.round(a.cd / HO.ARMURE.repos * 40) / 40, c2 = Math.round(clamp(a.recharge / HO.ARMURE.recharge, 0, 1) * 40) / 40; if (c1 !== cdS) { cdS = c1; uS.style.transform = `scaleY(${c1})`; } if (c2 !== cdR) { cdR = c2; uR.style.transform = `scaleY(${c2})`; }
        // Première fois : on dit comment la mettre, deux fois au plus
        if ((save.armure || 0) < 1 && !a.on && !parle && !p.dead) { const t = attente; attente += dt; if ((t < 7 && attente >= 7) || (t < 60 && attente >= 60)) { if (o.libre()) o.say(cle('N : armure', 'Touche le bouton armure'), 3); else attente = t; } }
      },
      // Arsenal : quatre teintes
      remplit() { const a = arm(); $('aTxt').textContent = cle('N la met ou la retire, à tout moment. X tire le rayon de poitrine.', 'Le bouton armure la met ou la retire, à tout moment. Une fois portée, un second bouton tire le rayon de poitrine.'); $('aList').innerHTML = HO.TEINTES.map((t, i) => `<button data-t="${i}" style="--l:${t.lum}" aria-pressed="${i === a.teinte}">${BUSTE(t)}<b>${t.name}</b></button>`).join(''); },
      teinte(i) { const G = o.G(); G.p.arm.teinte = save.teinte = i; if (!G.sand) G.ev.push(['save']); o.store(); for (const b of $('aList').children) b.setAttribute('aria-pressed', +b.dataset.t === i); },
    };
  };
})(window.HO);
