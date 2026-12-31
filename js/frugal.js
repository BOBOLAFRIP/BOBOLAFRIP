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
})(window.HO);
