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
