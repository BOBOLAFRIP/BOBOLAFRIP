// Panneau d'options : Graphismes, Image, Son, Jeu. S'ouvre depuis le menu et depuis la pause, le jeu reste visible à côté et change aussitôt.
// La logique (crans, bornes, sauvegarde) vit dans js/options.js, les ambiances et l'anticrénelage dans js/looks.js.
(function (HO) {
  const $ = (i) => document.getElementById(i), pc = (v) => Math.round(v * 100) + '\u00a0%', espace = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
  const TABS = [['gra', 'Graphismes'], ['img', 'Image'], ['son', 'Son'], ['jeu', 'Jeu']], COUT = ['', 'Léger', 'Coût moyen', 'Coûte cher', 'Prend de la mémoire'];
  // Coûts mesurés en Moyen, en ville et au bord d'un lac, du cran le plus bas au plus haut : ombres 258 à 368 dessins et 1,1 à 1,7 M de triangles ; distance de vue 339 à 412 dessins et 1,4 à 2,1 M ;
  // herbe 1,5 à 2,1 M de triangles ; miroir d'un lac 275 à 370 dessins (Léger) ; ray tracing 3 passes et 2 Mo ; brume 2 passes ; particules 15 000 triangles au plus ; à 50 %, l'image se calcule en deux fois moins de temps
  const GRA = [
    { h: 'Netteté' },
    { k: 'res', t: 'Résolution', c: 3, curseur: [0.5, 1.25, 0.05] },
    { k: 'tex', t: 'Textures', c: 4, ch: ['Basses', 'Moyennes', 'Hautes'], d: ['39 Mo de mémoire graphique. Le sol est flou de près.', '157 Mo de mémoire graphique.', '480 Mo de mémoire graphique : pour un appareil puissant.'] },
    { h: 'Lumière' },
    { k: 'ombres', t: 'Ombres', c: 3, ch: ['Non', 'Basses', 'Moyennes', 'Hautes'], d: ['Plus aucune ombre portée du soleil.', 'Jusqu’à 38 m, refaites une image sur deux.', 'Jusqu’à 62 m, à chaque image.', 'Jusqu’à 62 m, deux fois plus fines.'] },
    { k: 'reflets', t: 'Reflets des lacs', c: 2, ch: ['Non', 'Simples', 'Nets'], d: ['L’eau ne reflète que le ciel.', 'Le paysage est redessiné une image sur deux, au bord de l’eau seulement.', 'Le paysage est redessiné à chaque image, au bord de l’eau seulement.'] },
    { k: 'rt', t: 'Ray tracing', c: 2, ch: ['Non', 'Allégé', 'Complet'], d: ['Ni lumière indirecte, ni reflets sur les dalles et les cristaux.', 'Lumière indirecte et reflets, calculés au tiers de la définition.', 'Lumière indirecte et reflets, calculés à demi-définition.'] },
    { k: 'brume', t: 'Brume et rayons de lumière', c: 2, ch: ['Non', 'Simples', 'Moyens', 'Riches'], d: ['Air parfaitement clair.', 'Rayons autour du soleil seulement.', 'Faisceaux découpés par les tours et les arbres.', 'Les mêmes faisceaux, plus fins : quatre fois plus de points, deux fois plus de pas.'] },
    { h: 'Monde' },
    { k: 'vue', t: 'Distance de vue', c: 3, ch: ['Courte', 'Moyenne', 'Longue', 'Extrême'], d: ['Décor jusqu’à 300 m, relief jusqu’à 900 m.', 'Décor jusqu’à 460 m, relief jusqu’à 1,5 km.', 'Décor jusqu’à 680 m, relief jusqu’à 2,4 km.', 'Décor jusqu’à 900 m, relief jusqu’à 3,4 km.'] },
    { k: 'veg', t: 'Herbe et plantes', c: 3, ch: ['Non', 'Légères', 'Normales', 'Denses'] },
    { k: 'parts', t: 'Particules', c: 1, ch: ['Peu', 'Normal', 'Beaucoup'], d: ['Braises, poussière et neige réduites au tiers.', 'Braises, poussière et neige presque complètes.', 'Explosions et tempêtes les plus fournies.'] },
    { o: 'foule', t: 'Foule', c: 2, ch: ['Peu', 'Normal', 'Beaucoup', 'Énormément'], v: [0, 1, 1.5, 2], d: 'Passants et voyageurs, surtout en ville : plus ils sont nombreux, plus l’appareil travaille. Change quand tu reprends la partie.' },
    { h: 'Fluidité' },
    { o: 'cadence', t: 'Images par seconde', ch: ['30', '60', 'Sans limite'], v: [30, 60, 0], d: ['Ménage la batterie et chauffe moins.', 'Suffit à un écran ordinaire.', 'Autant que l’écran et l’appareil le permettent.'] },
    { o: 'compteur', t: 'Afficher les images par seconde', oui: 1, d: 'Images par seconde et durée d’une image, dans un coin de l’écran.' },
  ];
  const JEU = [
    { h: 'Commandes' },
    { o: 'sens', t: 'Sensibilité de la caméra', curseur: [0.25, 2.5, 0.05], d: 'Souris, doigt et stick droit.' },
    { o: 'inverse', t: 'Inverser haut et bas', oui: 1, d: 'Pousser vers le haut fait regarder vers le bas.' },
    { o: 'verrou', t: 'Bloquer Sauter', oui: 1, d: '<span class="tel">Garde Sauter et glisse jusqu’au cadenas : tu voles sans laisser le doigt.</span><span class="pc">Touche B : tu voles sans garder Espace.</span>' },
    { o: 'boutons', t: 'Taille des boutons tactiles', curseur: [0.8, 1.25, 0.05], tel: 1 },
    { h: 'Caméra' },
    { o: 'fov', t: 'Champ de vision', c: 1, curseur: [-10, 20, 1], d: 'Plus large : on voit plus de décor, un peu plus petit.' },
    { o: 'secousse', t: 'Tremblements', curseur: [0, 1, 0.05], d: 'Coups, explosions et chutes font trembler la vue.' },
    { o: 'calme', t: 'Réduire les mouvements', oui: 1, d: 'Ni tremblement, ni caméra qui tourne au menu, ni grain animé.' },
  ];
  const SONS = [['general', 'Général', 'Tout ce que tu entends.'], ['effets', 'Effets', 'Coups, pas, pouvoirs, explosions.'], ['ambiance', 'Ambiance', 'Vent, feu, animaux, ville.'], ['musique', 'Musique', 'Suit l’exploration et les combats.']];
  const PRE = [['auto', 'Auto'], ['low', 'Léger'], ['mid', 'Moyen'], ['high', 'Maximum'], ['perso', 'Personnalisé']];

  HO.makeReglages = function (x) { // x : save, sauve, APP, looks, camera, calme, tactile, screen, show, redraw, click, tier, bati, niveau, regler, jeu, infos, reveil, muet, ferme
    const O = HO.OPT, el = $('image'), nom = (id) => (PRE.find((p) => p[0] === id) || PRE[0])[1]; let tab = 'gra', from = 'menu', fresh = 0, tard = 0;
    const tag = (r) => (r.c ? `<em class="c${r.c}">${COUT[r.c]}</em>` : ''), id = (r) => 'o-' + (r.k || r.o);
    const ligne = (r) => (r.h ? `<h3>${r.h}</h3>` : r.oui ? `<div class="o oui"><button id="${id(r)}" role="switch"><span>${r.t}</span><i></i></button><p class="hint">${r.d}</p></div>`
      : r.curseur ? `<div class="o${r.tel ? ' tel' : ''}"><div class="sl"><label for="${id(r)}">${r.t}${tag(r)}</label><output></output><input id="${id(r)}" type="range" min="${r.curseur[0]}" max="${r.curseur[1]}" step="${r.curseur[2]}"></div><p class="hint">${typeof r.d === 'string' ? r.d : ''}</p></div>`
        : `<div class="o" id="${id(r)}" role="group" aria-label="${r.t}"><b>${r.t}${tag(r)}</b><div class="seg">${r.ch.map((n, i) => `<button data-i="${i}">${n}</button>`).join('')}</div><p class="hint">${typeof r.d === 'string' ? r.d : ''}</p></div>`);
    el.innerHTML = `<header><h2>Options</h2><div id="onglets" role="tablist">${TABS.map((t) => `<button role="tab" id="t-${t[0]}" data-t="${t[0]}" aria-controls="p-${t[0]}">${t[1]}</button>`).join('')}</div><button id="imgX" aria-label="Fermer les options">Terminé</button></header><p id="appli" role="status">Application…</p>
      <section id="p-gra" role="tabpanel" aria-labelledby="t-gra"><div class="o" id="niv" role="group" aria-label="Qualité"><b>Qualité</b><div class="seg">${PRE.map((p) => `<button data-n="${p[0]}">${p[1]}</button>`).join('')}</div><p class="hint" id="nivT"></p><p class="hint alerte" id="memT" hidden></p><p class="hint alerte" id="ecoT" hidden>Mode économie d’énergie de l’appareil : 30 images par seconde au plus.</p></div>
        <div class="o oui"><button id="o-autoq" role="switch"><span>Qualité automatique</span><i></i></button><p class="hint" id="autoT"></p></div>
        <div class="o"><button id="testB">Tester mon appareil</button><p class="hint" id="testT"></p></div>${GRA.map(ligne).join('')}<button class="defaut" data-d="gra">Remettre Graphismes par défaut</button></section>
      <section id="p-img" role="tabpanel" aria-labelledby="t-img">${x.looks.html}<button class="defaut" data-d="img">Remettre Image par défaut</button></section>
      <section id="p-son" role="tabpanel" aria-labelledby="t-son"><div class="o oui"><button id="o-muet" role="switch"><span>Son</span><i></i></button><p class="hint">${x.APP.tel ? 'Aussi par le bouton haut-parleur, en haut de l’écran.' : 'Aussi par la touche M.'}</p></div>${SONS.map((s) => `<div class="o"><div class="sl"><label for="v-${s[0]}">${s[1]}</label><output></output><input id="v-${s[0]}" type="range" min="0" max="1" step="0.05"></div><p class="hint">${s[2]}</p></div>`).join('')}<button class="defaut" data-d="son">Remettre Son par défaut</button></section>
      <section id="p-jeu" role="tabpanel" aria-labelledby="t-jeu">${JEU.map(ligne).join('')}<button class="defaut" data-d="jeu">Remettre Jeu par défaut</button></section>`;
    { const b = $('o-boutons').closest('.o'); b.querySelector('.hint').outerHTML = '<div id="essaiB"><i>Sauter</i></div><p class="hint" id="tailleT"></p>'; }
    x.looks.monte();

    // ---- Affichage de l'état
    const press = (b, on) => b.setAttribute('aria-pressed', !!on), dit = (e, t) => { t = t.replace(/ ([:?!])/g, '\u00a0$1'); /* jamais un deux-points seul en tête de ligne */ if (e.textContent !== t) e.textContent = t; }, bascule = (i, on) => $(i).setAttribute('aria-checked', !!on);
    const glisse = (i, v, t) => { const e = $(i); if (+e.value !== v) e.value = v; e.style.setProperty('--v', (v - e.min) / (e.max - e.min) * 100 + '%'); e.setAttribute('aria-valuetext', t); dit(e.previousElementSibling, t); };
    const plantes = (v) => (v[0] ? `${espace(v[0])} touffes autour de toi, jusqu’à ${v[1] / 2} m.` : 'Sol nu : ni herbe, ni fleurs, ni petites plantes.');
    // Au-delà, « Frapper » toucherait le joystick ou la barre de pouvoirs ; écran couché, « Monter » toucherait la petite carte
    const plafondB = () => { const w = innerWidth, h = innerHeight; return h > w ? (w < 340 ? 1 : w < 380 ? 1.12 : 1.25) : h > 480 ? 1.25 : Math.min(w >= 740 ? 1.25 : w < 660 ? 1.05 : 1.12, Math.floor((h - 158) / ((h > 390 ? 199 : 185) + (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sb')) || 0)) * 100) / 100); }, tailleB = () => { const m = plafondB(); document.body.style.setProperty('--tb', Math.min(O.boutons, m)); dit($('tailleT'), O.boutons > m ? `Sur cet écran, ils s’arrêtent à ${pc(m)}.` : ''); };
    addEventListener('resize', tailleB);
    // 100 % = la finesse de l'écran, quand l'appareil peut la tenir
    const finesse = (n) => `Calculée en ${n.w} × ${n.h}${n.oW > n.w * 1.01 ? `, affichée en ${n.oW} × ${n.oH}` : ''}${n.part > 1.01 ? ' : plus fin que l’écran, puis réduit' : n.part > 0.985 ? ' : toute la finesse de ton écran' : ` : ${pc(n.part)} de la finesse de ton écran`}${n.borne || (n.q >= 1 && n.max < 0.985) ? ', le plus que cet appareil puisse tenir' : ''}.`;
    function paint() {
      const c = HO.crans(x.tier(), O.g, x.APP), perso = Object.keys(O.g).length > 0, n = x.infos(), base = nom(x.save.gfx), ici = nom(x.tier());
      for (const b of $('niv').querySelectorAll('button')) { const k = b.dataset.n; press(b, k === (perso ? 'perso' : x.save.gfx)); if (k === 'perso') b.hidden = !perso && !O.perso; }
      dit($('nivT'), (perso ? `Tes choix, par-dessus ${base === 'Auto' ? `Auto (${ici} en ce moment)` : base}.` : x.save.gfx === 'auto' ? `Choisi pour ton appareil : ${ici} en ce moment.` : { low: 'Pour un appareil modeste ou pour ménager la batterie.', mid: 'Bon équilibre pour un téléphone récent ou un ordinateur portable.', high: x.APP.fort ? (n.part > 0.985 ? 'Tout au plus beau, à la finesse de ton écran.' : 'Tout au plus beau. La résolution s’ajuste pour rester fluide.') : x.APP.tel ? 'Demande un téléphone très puissant.' : 'Demande une bonne carte graphique.' }[x.save.gfx]) + (n.chute ? ' La mémoire avait manqué : touche Auto pour réessayer au-dessus.' : '') + (x.bati() && x.bati() !== x.tier() ? ' Les façades et les matières fines du sol suivront au retour au menu.' : ''));
      bascule('o-autoq', O.autoq); dit($('autoT'), !O.autoq ? 'Rien ne baisse tout seul, même si l’image ralentit.' : O.g.res ? `Ta résolution est gardée. ${x.save.gfx === 'auto' ? 'Si l’image ralentit, seul le niveau peut baisser.' : 'Rien d’autre ne peut baisser.'}` : `Si l’image ralentit, la résolution baisse${x.save.gfx === 'auto' ? ', puis le niveau. Tes propres choix sont gardés' : ', jamais le niveau'}.`);
      const gros = x.APP.tel && n.mem > (x.APP.fort ? x.APP.budget * 1.15 : 800), eco = $('ecoT'); $('testB').hidden = false; // un mot plutôt qu'une interdiction
      dit($('testT'), `${x.APP.classe < 0 ? 'Puissance non mesurée.' : `Appareil ${HO.nomClasse(x.APP.classe)}, d’après sa mesure au chargement.`} Une quinzaine de secondes, à tes réglages actuels.`); eco.hidden = !n.eco; $('memT').hidden = !gros; if (gros) dit($('memT'), `Environ ${(n.mem / 1000).toFixed(1).replace('.', ',')} Go de mémoire graphique : si la page se relance toute seule, baisse les textures.`);
      for (const r of GRA.concat(JEU)) {
        if (r.h) continue; if (r.oui) { bascule(id(r), r.o === 'calme' ? x.calme() : O[r.o]); continue; }
        if (r.curseur) { const v = r.k ? n.q : O[r.o]; glisse(id(r), v, r.o === 'fov' ? `${n.fov + v}°` : r.o === 'secousse' && !v ? 'Non' : pc(v)); if (r.k) dit($(id(r)).closest('.o').lastElementChild, finesse(n)); continue; }
        const e = $(id(r)), i = r.k ? c[r.k] : r.v.reduce((a, v, j) => (Math.abs(v - O[r.o]) < Math.abs(r.v[a] - O[r.o]) ? j : a), 0); [...e.querySelectorAll('button')].forEach((b, j) => { press(b, j === i); });
        dit(e.lastElementChild, (r.k === 'veg' ? plantes(n.g.veg) : typeof r.d === 'string' ? r.d : r.d[i]) + (r.k && i > HO.prudent(r.k, x.APP) ? ' Lourd pour cet appareil : si la page se relance, le jeu repartira plus léger.' : ''));
      }
      tailleB(); bascule('o-muet', x.save.sound); for (const s of SONS) glisse('v-' + s[0], O.son[s[0]], O.son[s[0]] ? pc(O.son[s[0]]) : 'Muet');
      for (const t of TABS) { $('t-' + t[0]).setAttribute('aria-selected', t[0] === tab); $('t-' + t[0]).tabIndex = t[0] === tab ? 0 : -1; $('p-' + t[0]).hidden = t[0] !== tab; }
      x.looks.paint(); $('imgN').textContent = perso ? 'Personnalisé' : base;
    }

    // ---- Changer un réglage. Ce qui peut préparer un shader prévient d'abord : l'image se fige alors un court instant
    const LOURD = { rt: 1, brume: 1 }; let du = null; const attends = (fn) => { if (du) du(); const va = du = () => { if (du !== va) return; du = null; try { fn(); } finally { setTimeout(() => el.classList.remove('appli'), 60); } }; el.classList.add('appli'); setTimeout(va, 60); }; // du : le choix pas encore appliqué ; fermer le panneau l'applique d'abord
    const vif = () => { fresh = 24; x.redraw(); };
    function graphe(k, v) { const fais = () => { O.g = HO.choisir(x.tier(), O.g, k, v, x.APP); O.perso = Object.keys(O.g).length ? { b: x.save.gfx, g: O.g } : O.perso; x.regler(k); x.sauve(); paint(); vif(); }; if (LOURD[k]) attends(fais); else fais(); }
    function niveau(n) { attends(() => { const p = n === 'perso' && O.perso; x.niveau(p ? p.b : n, p ? p.g : {}); paint(); vif(); }); }
    function option(k, v) { const avant = O[k]; O[k] = v; x.jeu(k, avant); x.sauve(); paint(); vif(); }
    function aller(t, focus) { tab = t; el.scrollTop = 0; paint(); if (from === 'pause') x.reveil(t === 'son'); if (focus) $('t-' + t).focus({ preventScroll: true }); }

    el.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return; const o = b.closest('.o'), r = o && GRA.concat(JEU).find((q) => !q.h && id(q) === (o.id || b.id)); if (!b.closest('#looks,#aas')) x.click();
      if (b.dataset.t) return aller(b.dataset.t); if (b.id === 'imgX') return ferme(); if (b.id === 'testB') return tester(); if (b.dataset.n) return niveau(b.dataset.n); if (b.id === 'o-autoq') return option('autoq', !O.autoq); if (b.id === 'o-muet') { x.muet(); return paint(); }
      if (b.dataset.d) return defaut(b.dataset.d); if (!r) return; if (r.oui) return option(r.o, r.o === 'calme' ? !x.calme() : !O[r.o]); const i = +b.dataset.i; if (r.k) { if (b.getAttribute('aria-pressed') !== 'true') graphe(r.k, i); } else option(r.o, r.v[i]);
    });
    el.addEventListener('input', (e) => {
      const i = e.target.id, v = +e.target.value; if (i.startsWith('v-')) { O.son[i.slice(2)] = v; paint(); clearTimeout(tard); tard = setTimeout(() => { x.sauve(); x.click(); }, 180); return; }
      if (i === 'o-res') { O.g = HO.choisir(x.tier(), O.g, 'res', v, x.APP); O.perso = { b: x.save.gfx, g: O.g }; const n = x.infos(v); glisse(i, v, pc(v)); dit($(i).closest('.o').lastElementChild, finesse(n)); clearTimeout(tard); tard = setTimeout(() => { x.regler('res'); x.sauve(); paint(); vif(); }, 160); return; } // les tampons ne sont refaits qu'une fois le doigt posé
      if (i.startsWith('o-')) option(i.slice(2), v);
    });
    // Faire défiler en posant le doigt sur un curseur ne doit pas le régler : quand le navigateur prend le geste pour lui, la valeur d'avant revient
    let pris = null; el.addEventListener('pointerdown', (e) => { pris = e.pointerType !== 'mouse' && e.target.type === 'range' ? { e: e.target, v: e.target.value } : null; }, true);
    const rend = () => { const q = pris; pris = null; if (q && q.e.value !== q.v) { q.e.value = q.v; q.e.dispatchEvent(new Event('input', { bubbles: true })); } }; el.addEventListener('pointercancel', rend, true); el.addEventListener('pointerup', () => { pris = null; }, true);
    function defaut(t) { if (t === 'gra') { HO.defautOptions('g', 'perso', 'autoq', 'cadence', 'compteur', 'foule'); x.jeu('cadence'); return niveau('auto'); } if (t === 'img') x.looks.defaut(); if (t === 'son') HO.defautOptions('son'); if (t === 'jeu') { const f = O.fov; HO.defautOptions('sens', 'inverse', 'verrou', 'boutons', 'fov', 'secousse', 'calme'); x.jeu('fov', f); x.jeu('calme'); } x.sauve(); paint(); vif(); }

    // ---- Test de l'appareil (js/essai.js). Un seul geste applique les réglages conseillés, puis le panneau se ferme
    function tester() { if (du) du(); clearTimeout(tard); x.sauve(); if (from === 'pause') shift(false); x.essai(from, (r) => { x.show('image'); if (r) { for (const k in r) if (k === 'gfx') { x.niveau(r.gfx, {}); } else if (k === 'foule') O.foule = r.foule; else { O.g = HO.choisir(x.tier(), O.g, k, r[k], x.APP); O.perso = { b: x.save.gfx, g: O.g }; x.regler(k); } x.sauve(); return ferme(); } aller('gra'); vif(); $('testB').focus({ preventScroll: true }); }); }
    const infosEssai = () => { const c = HO.crans(x.tier(), O.g, x.APP), l = GRA.filter((r) => r.k && r.ch).map((r) => `${r.k === 'rt' ? 'ray tracing' : r.t.split(' ')[0].toLowerCase()} ${r.ch[c[r.k]].toLowerCase()}`); return Object.assign(x.infos(), { crans: l.join(', '), vue: c.vue }); };

    // ---- Clavier et manette : haut et bas d'un réglage à l'autre, gauche et droite dans le réglage
    const rangs = () => [[...$('onglets').children], ...[...$('p-' + tab).querySelectorAll('#looks,.seg,input,[role=switch],#testB,.defaut')].filter((e) => e.getClientRects().length).map((e) => (e.matches('input,button') ? [e] : [...e.querySelectorAll('button')].filter((b) => !b.hidden))), [$('imgX')]];
    const vise = (e) => { e.focus({ preventScroll: true }); const p = el.getBoundingClientRect(), q = (e.closest('.o') || e).getBoundingClientRect(), t = el.querySelector('header').getBoundingClientRect().bottom + 6; if (el.contains(e) && !e.closest('header')) { if (q.top < t) el.scrollTop += q.top - t; else if (q.bottom > p.bottom - 8) el.scrollTop += Math.min(q.bottom - p.bottom + 8, q.top - t); } if (e.closest('#looks')) e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
    function va(dx, dy) {
      const l = rangs(), a = document.activeElement, i = l.findIndex((r) => r.includes(a)); if (i < 0) return vise(l[0].find((b) => b.dataset.t === tab)); const r = l[i];
      if (dy) { const n = l[HO.mod(i + dy, l.length)]; return vise(n.find((b) => b.getAttribute('aria-pressed') === 'true' || b.getAttribute('aria-selected') === 'true') || n[0]); }
      if (a.type === 'range') { const v = HO.clamp(+a.value + dx * a.step * ((a.max - a.min) / a.step > 60 ? 5 : 1), +a.min, +a.max); if (v !== +a.value) { a.value = v; a.dispatchEvent(new Event('input', { bubbles: true })); } return; }
      const n = r[HO.clamp(r.indexOf(a) + dx, 0, r.length - 1)]; if (n !== a) { if (n.dataset.t) aller(n.dataset.t, true); vise(n); }
    }
    let depuis = 0, tenu = 0, sens = '';
    // p = manette, B(n) = bouton qui vient d'être enfoncé. Garder une direction la répète, après un tiers de seconde et quatre images : un appui bref ne compte jamais double sur un appareil lent
    function pad(p, B) {
      const st = (i) => p.axes[i] || 0, bas = (n) => p.buttons[n] && p.buttons[n].pressed, D = [bas(12) || st(1) < -0.6 ? 'h' : '', bas(13) || st(1) > 0.6 ? 'b' : '', bas(14) || st(0) < -0.6 ? 'g' : '', bas(15) || st(0) > 0.6 ? 'd' : ''].find(Boolean) || '', t = performance.now(), neuf = []; for (let n = 0; n < p.buttons.length; n++) neuf[n] = B(n);
      if (D !== sens) { sens = D; depuis = t + 320; tenu = 0; if (D) { document.body.classList.add('manette'); va(D === 'd' ? 1 : D === 'g' ? -1 : 0, D === 'b' ? 1 : D === 'h' ? -1 : 0); } } else if (D && ++tenu > 3 && t > depuis) { depuis = t + 75; if (D === 'g' || D === 'd' ? document.activeElement.type === 'range' : true) va(D === 'd' ? 1 : D === 'g' ? -1 : 0, D === 'b' ? 1 : D === 'h' ? -1 : 0); }
      if (neuf[4] || neuf[5]) { document.body.classList.add('manette'); aller(TABS[HO.mod(TABS.findIndex((q) => q[0] === tab) + (neuf[5] ? 1 : -1), 4)][0], true); }
      if (neuf[1] || neuf[8] || neuf[9]) return ferme(); if (neuf[0]) { const a = document.activeElement; if (el.contains(a) && a.tagName === 'BUTTON') a.click(); else va(0, 0); }
    }
    addEventListener('pointerdown', () => document.body.classList.remove('manette'), true);
    addEventListener('keydown', (e) => {
      if (x.screen() !== 'image' || e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'Escape' && !e.repeat) { e.stopPropagation(); e.preventDefault(); return ferme(); }
      const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.code]; if (d) { e.preventDefault(); va(d[0], d[1]); }
    }, true);

    // ---- Ouvrir, fermer. En pause, la vue se décale pour que le panneau ne cache pas le pilote
    const shift = (on) => { const c = x.camera, w = innerWidth, h = innerHeight, tall = w <= 700 && h > w; if (on) c.setViewOffset(w, h, tall ? 0 : -Math.min(200, w * 0.25), tall ? h * 0.24 : 0, w, h); else c.clearViewOffset(); c.updateProjectionMatrix(); };
    function open(t) { from = x.screen(); x.show('image'); if (t) tab = t; x.ouvre(); aller(tab); fresh = 24; $('t-' + tab).focus({ preventScroll: true }); }
    function ferme() { if (x.screen() !== 'image') return; if (du) du(); clearTimeout(tard); x.sauve(); if (from === 'pause') { shift(false); x.reveil(false); } x.ferme(from).then(() => { if (x.screen() === from) (from === 'pause' ? $('imgP') : $('imgB')).focus({ preventScroll: true }); }); }
    for (const b of ['imgB', 'imgP']) $(b).addEventListener('click', () => { x.click(); open(); });
    paint();
    return { paint, open, ferme, pad, infosEssai, aller, get tab() { return tab; }, get paused() { return from === 'pause'; }, vif,
      // En pause, on ne redessine que si un réglage vient de changer : quelques images de plus pour ce qui s'accumule (ray tracing, TAA)
      redraw(lent) { if (fresh <= 0) return false; fresh -= lent ? 1 : 10; shift(true); return true; } };
  };
})(window.HO);
