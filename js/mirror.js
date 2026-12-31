// Réflexion planaire : on filme la scène depuis l'autre côté de la route, à la position miroir de la caméra.
(function (HO) {
  const T3 = window.THREE;
  HO.ONLY_MAIN = 1; // calque des objets absents du miroir (la route elle-même, les halos au sol)
  HO.makeMirror = function (renderer) {
    const cam = new T3.PerspectiveCamera(), rt = new T3.WebGLRenderTarget(4, 4, Object.assign({ generateMipmaps: true, minFilter: T3.LinearMipmapLinearFilter }, HO.lumiere(renderer)));
    const n = new T3.Vector3(), p = new T3.Vector3(), t = new T3.Vector3(), pl = new T3.Plane(), c4 = new T3.Vector4(), q4 = new T3.Vector4();
    const u = { mirror: { value: rt.texture }, mirrorM: { value: new T3.Matrix4() }, mirrorP: { value: p }, mirrorN: { value: n }, mirrorOn: { value: 0 } };
    const flip = (v, dir) => v.addScaledVector(n, -2 * (dir ? v.dot(n) : v.dot(n) - p.dot(n)));
    return {
      uniforms: u,
      size(w, h) { const k = Math.min(1, Math.sqrt(HO.BUDGET / Math.max(1, w * h))); w *= k; h *= k; rt.setSize(Math.max(4, Math.round(w)), Math.max(4, Math.round(h))); },
      render(scene, camera, point, normal) {
        p.set(...point); n.set(...normal).normalize();
        cam.position.copy(camera.position); if (cam.position.dot(n) - p.dot(n) < 0.05) return; flip(cam.position);
        camera.getWorldDirection(t).add(camera.position); flip(t);
        cam.up.set(0, 1, 0).applyQuaternion(camera.quaternion); flip(cam.up, true); cam.lookAt(t); cam.updateMatrixWorld();
        cam.projectionMatrix.copy(camera.projectionMatrix);
        u.mirrorM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
        // Plan de coupe oblique : rien de ce qui est sous la route n'entre dans le reflet
        pl.setFromNormalAndCoplanarPoint(n, p).applyMatrix4(cam.matrixWorldInverse); c4.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);
        const e = cam.projectionMatrix.elements; q4.set((Math.sign(c4.x) + e[8]) / e[0], (Math.sign(c4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
        c4.multiplyScalar(2 / c4.dot(q4)); e[2] = c4.x; e[6] = c4.y; e[10] = c4.z + 1; e[14] = c4.w;
        cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
        renderer.setRenderTarget(rt); renderer.render(scene, cam); HO.jette(renderer, rt); renderer.setRenderTarget(null);
      },
    };
  };
})(window.HO);
