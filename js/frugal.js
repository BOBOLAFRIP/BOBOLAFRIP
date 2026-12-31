// Économies de chaque image : ce que three.js recalcule sans raison quand presque tout le décor est immobile.
(function (HO) {
  // Matrices de toute la scène, une fois par image. Le moteur les referait à chaque passe (vue, puis reflet) et pour les réserves cachées :
  // sentinelles et habitants en attente, 1 000 objets et leurs os. Un objet caché ne garde à jour que sa propre place, le reste suit dès qu'il se montre.
  HO.matrices = function (scene) {
    scene.matrixAutoUpdate = false; const l = scene.children;
    for (let i = 0; i < l.length; i++) {
      const o = l[i]; if (!o.matrixAutoUpdate && !o.matrixWorldNeedsUpdate && !o.children.length) continue;
      if (o.visible) { if (o.isInstancedMesh && !o.children.length) { const p = o.position, q = o.quaternion, k = o.scale; if (o.place0 && p.x === 0 && p.y === 0 && p.z === 0 && q.w === 1 && k.x === 1 && k.y === 1) continue; o.place0 = p.x === 0 && p.y === 0 && p.z === 0 && q.w === 1 && k.x === 1 && k.y === 1; } o.updateMatrixWorld(false); }
      else if (o.matrixAutoUpdate && o.children.length) { o.updateMatrix(); o.matrixWorld.copy(o.matrix); o.matrixWorldNeedsUpdate = true; }
    }
  };
  // Un objet posé pour de bon : sa place est calculée ici, puis plus jamais
  HO.fige = (o) => { o.updateMatrix(); o.matrixAutoUpdate = false; o.matrixWorldNeedsUpdate = true; return o; };
  // L'ombre n'a que faire des matières : les pièces d'un groupe rigide s'y projettent en un seul maillage, vu de la passe d'ombre et d'elle seule.
  // Vingt-deux sentinelles y prenaient 132 dessins, il en reste 44. Rend la forme, à passer telle quelle au groupe suivant du même modèle
  let ombre = false; HO.guetteOmbre = (renderer) => { const M = renderer.shadowMap, r = M.render; M.render = function () { ombre = true; try { return r.apply(M, arguments); } finally { ombre = false; } }; };
  HO.uneOmbre = function (groupe, forme) {
    const l = groupe.children.filter((o) => o.isMesh && o.castShadow); if (!l.length) return null;
    if (!forme) {
      let n = 0, k = 0; for (const o of l) { n += o.geometry.attributes.position.count; k += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; } const P = new Float32Array(n * 3), X = n > 65535 ? new Uint32Array(k) : new Uint16Array(k), v = new THREE.Vector3(); n = k = 0;
      for (const o of l) { const p = o.geometry.attributes.position, x = o.geometry.index; o.updateMatrix(); for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(o.matrix).toArray(P, (n + i) * 3); if (x) for (let i = 0; i < x.count; i++) X[k++] = n + x.getX(i); else for (let i = 0; i < p.count; i++) X[k++] = n + i; n += p.count; }
      forme = new THREE.BufferGeometry(); forme.setAttribute('position', new THREE.BufferAttribute(P, 3)); forme.setIndex(new THREE.BufferAttribute(X, 1));
    }
    const m = new THREE.Mesh(forme, l[0].material); m.layers.test = () => ombre; m.castShadow = m.receiveShadow = true; for (const o of l) o.castShadow = false; groupe.add(HO.fige(m)); return forme;
  };
  // Images des personnages (base64) : dépliées toutes à la fois, elles prenaient 150 Mo d'un coup, au moment où un téléphone est déjà le plus chargé, puis les gardaient.
  // Deux de front au plus, envoyées aussitôt à la carte graphique, puis oubliées : seule sa copie sert ensuite
  // Chromium garde en réserve toute balise image déjà dépliée (210 Mo ici) : il reçoit donc des calques, déjà retournés, qui se ferment aussitôt. Ailleurs, la balise vidée suffit
  const calques = typeof createImageBitmap === 'function' && /Chrome\/\d/.test(navigator.userAgent), calque = async (s) => {
    if (!calques) return null; try { const q = atob(s.slice(s.indexOf(',') + 1)), u = new Uint8Array(q.length); for (let i = 0; i < u.length; i++) u[i] = q.charCodeAt(i); return await createImageBitmap(new Blob([u], { type: s.slice(5, s.indexOf(';')) }), { imageOrientation: 'flipY', premultiplyAlpha: 'none' }); } catch (e) { return null; }
  };
  HO.imprime = async function (renderer, D, an, tex) {
    const noms = Object.keys(D), suite = async () => {
      while (noms.length) {
        const k = noms.shift(), b = await calque(D[k]), i = b || new Image(); if (!b) { await new Promise((ok, no) => { i.onload = ok; i.onerror = () => no(new Error('texture ' + k)); i.src = D[k]; }); try { await i.decode(); } catch (e) { /* l'envoi la décodera */ } } D[k] = '';
        const c = HO.taille(i, k), t = new THREE.Texture(c); t.flipY = !b; t.anisotropy = an; t.encoding = /N$/.test(k) ? THREE.LinearEncoding : THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; renderer.initTexture(t); tex[k] = t;
        t.image = { width: c.width, height: c.height }; if (b) b.close(); else { i.onload = i.onerror = null; i.removeAttribute('src'); } if (c !== i) c.width = c.height = 0; // Safari ne rend un canevas ou une image que vidés
      }
    }; await Promise.all([suite(), suite()]);
  };
  // Durée d'une image, sans le tremblement de l'horloge : Safari l'arrondit à la milliseconde, donc 8, 8, 9 ms à 120 images par seconde, et tout avance par à-coups de 12 %.
  // On retient le rythme de l'écran et on rend petit à petit l'écart : le temps total reste juste. Une vraie image longue passe telle quelle
  HO.lisseur = function () {
    let p = 1 / 60, du = 0; return (raw) => {
      if (!(raw > 0) || raw > 0.1) { du = 0; return raw; } const k = Math.max(1, Math.round(raw / p)), e = raw - k * p; if (Math.abs(e) > 0.0022) { p += (Math.min(raw, 0.034) - p) * 0.2; return raw; }
      p += (raw / k - p) * 0.05; du += raw - k * p; const c = Math.max(-0.0004, Math.min(0.0004, du * 0.1)); du -= c; return k * p + c;
    };
  };
  // Une matière transparente visible des deux côtés était dessinée deux fois (dos puis face) en changeant deux fois de programme : dix appels de trop par image.
  // Nos lueurs et nos bouffées s'ajoutent sans écrire de profondeur : un seul passage donne la même image, et moitié moins de shaders à préparer
  if (typeof THREE !== 'undefined' && THREE.ShaderMaterial) Object.defineProperty(THREE.ShaderMaterial.prototype, 'forceSinglePass', { configurable: true, get: () => true, set() { /* la valeur par défaut du moteur est ignorée */ } });
})(typeof window === 'undefined' ? (globalThis.HO = globalThis.HO || {}) : window.HO);
