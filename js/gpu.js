// Économies pour les puces graphiques « à tuiles » (iPhone, iPad, Android) : elles calculent vite, mais chaque tampon relu ou écrit
// en mémoire coûte cher et chauffe. Même image, moins d'octets : ombres lues par le matériel, tampons jetés dès qu'ils ont servi, couleurs sur 4 octets.
(function (HO) {
  const T3 = window.THREE;

  // ---- Chemins de secours. Une puce que personne n'a pu essayer (celles d'Apple surtout) ne doit jamais donner une image noire : chaque économie est essayée
  // au démarrage sur quelques pixels, et celle qui rend un mauvais résultat est remplacée par l'ancienne méthode, plus lourde mais éprouvée.
  // ombres : carte de profondeur comparée par le matériel. couleur : 11, 11 et 10 bits flottants. duo : deux demi-flottants. feuilles : bords doux des feuillages dans une cible sans transparence.
  // jette : tampons rendus sans être écrits. lisse : multi-échantillonnage, abandonné seulement si l'image reste noire après tout le reste
  const SECOURS = ['ombres', 'couleur', 'duo', 'feuilles', 'jette', 'lisse'], R = HO.repli = {}, etat = HO.gpuEtat = { repli: [], erreur: '', essai: 0 };
  const replie = (k) => { if (R[k]) return; R[k] = true; etat.repli.push(k); if (k === 'ombres') T3.ShaderChunk.shadowmap_pars_fragment = OMBRE0; };
  HO.panne = (t) => { if (!etat.erreur) { etat.erreur = String(t).replace(/\s+/g, ' ').trim().slice(0, 260); console.error('carte graphique : ' + t); } }; // la première erreur est la bonne ; la carte « Tester mon appareil » l'affiche

  // ---- Carte graphique. L'image finale est toujours posée par une passe plein écran : la page n'a besoin ni de profondeur, ni de pochoir, ni de transparence.
  // save.secours = { g: puce, v: version du jeu, n: 1 ou 2 }, écrit par HO.enSecours quand la première image est sortie noire. save.essaiGpu = replis forcés, pour les tests
  HO.makeRenderer = (canvas, save) => {
    const o = { alpha: false, depth: false, stencil: false, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' }, gl = canvas.getContext('webgl2', o); if (!gl) throw 0;
    if (!gl.getExtension('EXT_color_buffer_float')) gl.getExtension('EXT_color_buffer_half_float'); // sans cette demande, dessiner en flottant est interdit
    const nom = (() => { try { const e = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch (e) { return ''; } })(), pomme = /Apple/.test(nom);
    // Un shader refusé laisserait un objet absent ou noir sans rien dire : le premier refus est retenu
    const lu = gl.getProgramParameter; gl.getProgramParameter = function (p, k) { const v = lu.call(gl, p, k); if (k === gl.LINK_STATUS && v === false && !gl.isContextLost() && p !== null) { let t = ''; try { t = [gl.getProgramInfoLog(p), ...(gl.getAttachedShaders(p) || []).map((s) => gl.getShaderInfoLog(s))].filter(Boolean).join(' '); } catch (e) { /* sans détail */ } etat.refus = (etat.refus || 0) + 1; HO.panne('shader ' + (t || 'refusé')); } return v; };
    // Sans précision écrite, une texture se lit en « lowp ». Sur une puce Apple, tout lire en pleine précision ne coûte rien
    if (pomme) { const f = gl.shaderSource; gl.shaderSource = (s, t) => f.call(gl, s, t.replace(/^#version 300 es\s*\n/, (v) => v + 'precision highp sampler2D;precision highp sampler3D;precision highp samplerCube;precision highp sampler2DArray;precision highp sampler2DShadow;\n')); }
    const r = new T3.WebGLRenderer(Object.assign({ canvas, context: gl }, o)), c = save && save.secours, n = c && c.g === nom && c.v === HO.VERSION ? c.n : 0; etat.n = n; etat.puce = nom; if (n) etat.cause = String(c.t || ''); // ce qui avait raté avant la relance
    if (pomme) R.jette = true; // sous Metal, l'avis arrive après la fin du dessin : il ne gagne rien, et Safari a eu des images qui clignotent (WebKit 280799) puis plusieurs millisecondes de calcul par avis (WebKit 328158)
    if (n) for (const k of SECOURS.slice(0, n > 1 ? 6 : 5)) replie(k); else { for (const k of (save && save.essaiGpu) || []) if (SECOURS.includes(k)) replie(k); verifie(r); }
    if (!R.ombres) ombres(r); r.setOpaqueSort(ordre); return r;
  };
  // Image noire malgré l'essai : note qu'il faut tout remplacer au prochain chargement. Renvoie faux quand il n'y a plus rien à tenter
  HO.enSecours = (save) => { if (etat.n >= 2 || !etat.puce) return false; save.secours = { g: etat.puce, v: HO.VERSION, n: etat.n + 1, t: etat.erreur || etat.cause || '' }; return true; };
  // L'image à l'écran, juste après son dessin : renvoie '' si elle ressemble à une image, sinon ce qui ne va pas. Cinq lignes de pixels suffisent.
  // scene = la cible du décor, avant les effets : la brume et le halo peuvent éclairer un écran où le décor manque
  HO.regarde = (renderer, scene) => {
    const gl = renderer.getContext();
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, a = new Uint8Array(w * 4); const lo = [255, 255, 255], hi = [0, 0, 0]; if (gl.isContextLost() || document.hidden || w < 8) return ''; const err = gl.getError(); renderer.state.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); // pour le moteur et pour de vrai
    for (const y of [0.22, 0.36, 0.5, 0.64, 0.78]) { gl.readPixels(0, Math.floor(h * y), w, 1, gl.RGBA, gl.UNSIGNED_BYTE, a); if (gl.getError()) return ''; for (let i = 0; i < a.length; i += 4) for (let k = 0; k < 3; k++) { const v = a[i + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } }
    if (err && err !== gl.CONTEXT_LOST_WEBGL) HO.panne('erreur WebGL ' + err);
    const f = scene && renderer.properties.get(scene).__webglFramebuffer; if (f) {
      const l = scene.width, b = new Float32Array(l * 4); let n = 0, noir = 0, faux = 0, bas = 1e9, haut = 0; renderer.state.bindFramebuffer(gl.FRAMEBUFFER, f); for (const y of [0.22, 0.5, 0.78]) { gl.readPixels(0, Math.floor(scene.height * y), l, 1, gl.RGBA, gl.FLOAT, b); if (gl.getError()) { n = 0; break; } for (let i = 0; i < b.length; i += 4) { const v = b[i] + b[i + 1] + b[i + 2]; n++; if (!Number.isFinite(v)) { faux++; continue; } if (v < 1e-4) noir++; if (v < bas) bas = v; if (v > haut) haut = v; } }
      renderer.state.bindFramebuffer(gl.FRAMEBUFFER, null); if (n && faux > n / 3) return 'décor non fini'; if (n && noir + faux > n * 0.97) return 'décor noir'; if (n && haut - bas < haut * 0.02) return 'décor uni'; if (n && faux > n / 200) HO.panne(`pixels non finis : ${(100 * faux / n).toFixed(1)} %`); }
    return Math.max(...hi) < 6 ? 'image noire' : Math.max(...hi.map((v, k) => v - lo[k])) < 4 ? 'image unie' : '';
  };

  // ---- L'essai : les vraies cibles, le vrai moteur et le vrai filtre d'ombre, sur 16 × 16 points. Tous les résultats vont dans une planche de 8 bits, lue une seule fois
  function verifie(r) {
    const gl = r.getContext(), t0 = performance.now(), jeter = [], sc = new T3.Scene(), cam = new T3.Camera(), P = T3.WebGLRenderTarget, HF = { type: T3.HalfFloatType }, garde = [r.autoClear, HO.couverture], K = {}; let e = 0; sc.matrixWorldAutoUpdate = false;
    try {
      const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], 3)); geo.setIndex([0, 1, 2, 2, 1, 3]); jeter.push(geo);
      const VS = 'in vec3 position;uniform vec4 b;uniform float z;out vec2 u;void main(){u=position.xy;gl_Position=vec4(mix(b.xy,b.zw,u)*2.-1.,z,1.);}', T = 'precision highp float;precision highp sampler2D;in vec2 u;out vec4 o;';
      const mat = (f, x, z, uni, plus) => { const m = new T3.RawShaderMaterial(Object.assign({ glslVersion: T3.GLSL3, vertexShader: VS, fragmentShader: T + f, side: T3.DoubleSide, uniforms: Object.assign({ b: { value: new T3.Vector4(...x) }, z: { value: z } }, uni) }, plus)); jeter.push(m); return m; };
      const plein = (x, z, c, plus) => mat('uniform vec4 c;void main(){o=c;}', x, z, { c: { value: new T3.Vector4(...c) } }, plus), lit = (x, s, k, lod) => mat('uniform sampler2D s;uniform vec4 k;uniform float l;void main(){o=vec4((textureLod(s,u,l)*k).rgb,1.);}', x, 0, { s: { value: s }, k: { value: new T3.Vector4(...k) }, l: { value: lod || 0 } }, { depthTest: false, depthWrite: false });
      const dessine = (cible, ...ms) => { sc.children.length = 0; ms.forEach((m, i) => { const o = new T3.Mesh(geo, m); o.frustumCulled = false; o.renderOrder = i; sc.children.push(o); }); r.autoClear = cible !== planche; r.setRenderTarget(cible); r.render(sc, cam); };
      const W = 32, H = 32, planche = new P(W, H, { depthBuffer: false, minFilter: T3.NearestFilter, magFilter: T3.NearestFilter }), cible = (n, x) => { const t = new P(n, n, x); jeter.push(t); return t; }; jeter.push(planche); r.setRenderTarget(planche); r.clear();
      const cadre = (i, j, l) => [i / 8, j / 8, (i + (l || 1)) / 8, (j + 1) / 8], stade = (...k) => { const x = gl.getError(); if (x) { e = x; for (const q of k) K[q] = false; } }; while (gl.getError() && !gl.isContextLost()); // une case de la planche fait 4 × 4 points
      // 1. Ombre : un cache à mi-largeur, puis sept lectures (caché, éclairé, devant le cache, bord, et le filtre du jeu)
      if (!R.ombres) { const c = carte(r, { x: 8, y: 8 }); jeter.push(c); dessine(c, plein([0, 0, 0.5, 1], -0.4, [1, 1, 1, 1]));
        dessine(planche, mat('uniform highp sampler2DShadow s;' + FILTRE + `void main(){int k=int(u.x*8.);vec2 t=vec2(8.);float v=k==0?textureLod(s,vec3(.2,.5,.5),0.):k==1?textureLod(s,vec3(.8,.5,.5),0.):k==2?textureLod(s,vec3(.2,.5,.2),0.):k==3?textureLod(s,vec3(.5,.5,.5),0.):getShadow(s,t,0.,1.,vec4(k==4?.5:k==5?.19:k==6?.81:.5625,.5,.5,1.));o=vec4(v,0.,0.,1.);}`, cadre(0, 0, 8), 0, { s: { value: c.texture } }, { depthTest: false, depthWrite: false })); K.ombres = true; stade('ombres'); }
      // 2. Couleur sur 4 octets : multi-échantillonnée avec une valeur négative et un bord de feuillage, puis réduite comme le reflet. La résolution doit survivre à l'avis « tampon inutile »
      const L = HO.lumiere(r); if (L.format) { K.couleur = K.feuilles = K.duo = true; if (!R.jette) K.jette = true;
        const max = Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, gl.R11F_G11F_B10F, gl.SAMPLES)[0] || 0), scene = (d) => [plein([0, 0, 1, 1], 0.9, [1, 1, 4, 1]), plein([0, 0, 0.25, 1], 0.2, [6, 2, -3, 1]), plein([0, 0, 0.25, 1], 0.6, [0, 0, 0, 1]), ...[1, 0.5, 0].map((a, i) => plein([0.25 * (i + 1), 0, 0.25 * (i + 2), 1], 0.1 + d, [0, 8, 0, a], { alphaTest: 0.5, alphaToCoverage: true }))], k = [1 / 8, 1 / 8, 1 / 8, 1];
        [max, 2].forEach((n, i) => { const t = cible(16, Object.assign({ samples: n, depthTexture: new T3.DepthTexture(16, 16, T3.UnsignedIntType) }, L)); jeter.push(t.depthTexture); HO.couverture = true; dessine(t, ...scene(0)); HO.couverture = false; dessine(planche, lit(cadre(0, 1 + i, 4), t.texture, k)); stade('couleur', 'feuilles');
          if (!R.jette) { HO.jette(r, t, true); dessine(planche, lit(cadre(4, 1 + i, 4), t.texture, k)); HO.couverture = true; dessine(t, ...scene(0.05)); HO.couverture = false; HO.jette(r, t, true); dessine(planche, lit(cadre(0, 3 + i, 4), t.texture, k), lit(cadre(4, 3 + i, 1), t.depthTexture, [1, 0, 0, 1])); stade('jette'); } });
        const m = cible(16, Object.assign({ generateMipmaps: true, minFilter: T3.LinearMipmapLinearFilter }, L)); dessine(m, plein([0, 0, 0.5, 1], 0, [8, 0, 4, 1])); if (!R.jette) HO.jette(r, m); dessine(planche, lit(cadre(0, 5), m.texture, k, 4)); stade('couleur');
        const d = cible(16, Object.assign({}, HF, { format: T3.RGFormat, depthBuffer: false })); dessine(d, plein([0, 0, 1, 1], 0, [0.5, 90, 0, 1])); dessine(planche, lit(cadre(1, 5), d.texture, [1, 0.01, 1, 1])); stade('duo'); } else R.jette = true; // sans ces cibles, l'avis n'a pas pu être essayé
      const px = new Uint8Array(W * H * 4); r.readRenderTargetPixels(planche, 0, 0, W, H, px); if (gl.isContextLost()) return; stade('ombres', 'couleur');
      const vu = (i, j) => [0, 1, 2].map((c) => { let s = 0; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) s += px[((j * 4 + y) * W + i * 4 + x) * 4 + c]; return Math.round(s / 16); }) /* moyenne de la case : une puce peut répartir les bords doux par points mélangés */, pres = (a, ...b) => b.every((v, i) => Math.abs(a[i] - v) < 8), milieu = (v, a, b) => v >= a && v <= b; etat.vu = () => Array.from({ length: 6 }, (_, j) => Array.from({ length: 8 }, (_, i) => vu(i, j).join(' ')).join(' | ')).join('\n'); // pour le diagnostic
      const quatre = (i, j) => [pres(vu(i, j), 191, 64, 0), pres(vu(i + 1, j), 0, 255, 0) && milieu(vu(i + 2, j)[1], 70, 230) && pres(vu(i + 3, j), 32, 32, 128)];
      if (K.ombres) { const v = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => vu(i, 0)[0]); K.ombres = v[0] < 8 && v[1] > 247 && v[2] > 247 && milieu(v[3], 90, 165) && milieu(v[4], 90, 165) && v[5] < 8 && v[6] > 247 && milieu(v[7], 150, 190); }
      if (K.couleur !== undefined) { const a = quatre(0, 1), b = quatre(0, 2); K.couleur = K.couleur && a[0] && b[0] && pres(vu(0, 5), 128, 0, 64); K.feuilles = K.feuilles && a[1] && b[1]; if (K.duo) K.duo = pres(vu(1, 5), 128, 230, 0); if (!K.couleur) K.jette = false; /* rien de sûr à comparer */ if (K.jette) K.jette = [[4, 1], [4, 2], [0, 3], [0, 4]].every(([i, j]) => String(quatre(i, j)) === String(quatre(0, j > 2 ? j - 2 : j)) ) && vu(4, 3)[0] > 100 && vu(4, 4)[0] > 100; }
    } catch (x) { for (const k of SECOURS.slice(0, 5)) K[k] = false; etat.essaiErreur = String(x); } finally { r.autoClear = garde[0]; HO.couverture = garde[1]; r.setRenderTarget(null); for (const x of jeter) x.dispose(); etat.essai = Math.round((performance.now() - t0) * 10) / 10; for (const k in K) if (!K[k]) replie(k); if (R.couleur) lum = null; if (etat.refus) { etat.essaiErreur = etat.erreur; etat.erreur = ''; etat.refus = 0; } /* un shader d'essai refusé a déjà son remplaçant */ while (gl.getError() && !gl.isContextLost()); if (e && !etat.essaiErreur) etat.essaiErreur = 'WebGL ' + e; }
  }

  // Ordre des objets pleins : le sol, que tout le reste cache par endroits et dont le shader est le plus cher, passe après eux ;
  // les feuillages découpés passent en dernier, sinon la puce ne peut plus deviner ce qui sera caché
  const rang = (m) => m.userData.rang || (m.alphaTest > 0 ? 2 : 0), ordre = (a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || rang(a.material) - rang(b.material) || a.material.id - b.material.id || a.z - b.z || a.id - b.id;

  // ---- Ombres. La profondeur est comparée par la carte graphique elle-même : quatre lectures donnent exactement le filtre 4 × 4 de PCFSoftShadowMap,
  // qui en demandait seize. La carte n'a plus de couleur du tout : 4 octets par point au lieu de 8, et rien à dépaqueter
  const OMBRE0 = T3.ShaderChunk.shadowmap_pars_fragment, FILTRE = `float getShadow(highp sampler2DShadow m,vec2 s,float bias,float r,vec4 c){c.xyz/=c.w;c.z+=bias;if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.)return 1.;
      vec2 u=c.xy*s+.5,f=fract(u),i=floor(u)-1.5,w0=2.-f,w1=1.+f,p0=(i+1./w0)/s,p1=(i+2.+f/w1)/s;
      return (textureLod(m,vec3(p0,c.z),0.)*w0.x*w0.y+textureLod(m,vec3(p1.x,p0.y,c.z),0.)*w1.x*w0.y+textureLod(m,vec3(p0.x,p1.y,c.z),0.)*w0.x*w1.y+textureLod(m,vec3(p1,c.z),0.)*w1.x*w1.y)/9.;}
      `;
  { const C = T3.ShaderChunk, k = 'shadowmap_pars_fragment', a = 'uniform sampler2D directionalShadowMap[', b = 'vec2 cubeToUV('; if (!C[k].includes(a) || !C[k].includes(b)) throw new Error('ombres : three.js a changé');
    C[k] = C[k].replace(a, 'uniform highp sampler2DShadow directionalShadowMap[').replace(b, FILTRE + b); }
  // Une lampe trop loin pour éclairer un pixel n'y coûte plus rien : trois lampes suivent le joueur, presque tout l'écran est hors de leur portée
  { const C = T3.ShaderChunk, k = 'lights_fragment_begin', a = 'RE_Direct( directLight, geometry, material, reflectedLight );', i = C[k].indexOf(a); if (i < C[k].indexOf('NUM_POINT_LIGHTS') || i > C[k].indexOf('NUM_SPOT_LIGHTS')) throw new Error('lampes : three.js a changé'); C[k] = C[k].slice(0, i) + 'if(directLight.visible)' + C[k].slice(i); }
  function carte(renderer, n) {
    const gl = renderer.getContext(), P = renderer.properties, d = new T3.DepthTexture(n.x, n.y, T3.UnsignedIntType, undefined, undefined, undefined, T3.LinearFilter, T3.LinearFilter), t = new T3.WebGLRenderTarget(n.x, n.y, { depthTexture: d }), cur = renderer.getRenderTarget();
    renderer.setRenderTarget(t); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0); gl.deleteTexture(P.get(t.texture).__webglTexture);
    renderer.state.bindTexture(gl.TEXTURE_2D, P.get(d).__webglTexture); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); renderer.state.unbindTexture();
    t.texture = d; renderer.setRenderTarget(cur); return t; // les matériaux liront directement la profondeur
  }
  function ombres(renderer) {
    const S = renderer.shadowMap, rendre = S.render;
    S.render = function (lights, scene, camera) { if (S.enabled) for (const l of lights) if (l.isDirectionalLight && l.shadow.map === null) { l.shadow.map = carte(renderer, l.shadow.mapSize); l.shadow.camera.updateProjectionMatrix(); S.needsUpdate = true; } rendre.call(S, lights, scene, camera); };
  }

  HO.BUDGET = 5.2e5; // points au plus pour l'occlusion, les faisceaux et la lumière indirecte : la demi-définition d'un écran de 1920 × 1080

  // ---- Définition affichée [largeur, hauteur] pour une page de W × H points calculée à r pixels par point. Un écran très fin reçoit plus de pixels que le jeu n'en calcule :
  // la dernière passe (AA.agrandir) les invente le long des contours, pour une fraction du prix. echelle = part calculée au moins (0,6), max = pixels affichés au plus
  HO.sortie = (W, H, r, dpr, echelle, max) => { const k = Math.min(dpr || 1, r / (echelle || 0.6), Math.sqrt((max || 6e6) / (W * H))), o = k < r * 1.08 ? r : k; return [Math.max(2, Math.round(W * o)), Math.max(2, Math.round(H * o))]; };

  // ---- Tampons jetés : sans cet avis, une puce à tuiles écrit en mémoire tout ce qu'elle vient de calculer, même ce que personne ne relira
  HO.jette = (renderer, t, couleur) => {
    if (R.jette) return; const gl = renderer.getContext(), p = renderer.properties.get(t), f = p.__webglMultisampledFramebuffer || p.__webglFramebuffer; if (!f) return;
    renderer.state.bindFramebuffer(gl.FRAMEBUFFER, f); gl.invalidateFramebuffer(gl.FRAMEBUFFER, couleur ? [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT] : [gl.DEPTH_ATTACHMENT]);
  };

  // ---- Couleur sur 4 octets (11, 11 et 10 bits flottants) là où la transparence ne sert pas : moitié moins de mémoire et d'échanges.
  // Le tramage de la dernière passe couvre la différence. Renvoie de quoi créer une cible, ou le demi-flottant habituel si l'appareil refuse
  let lum = null; HO.lumiere = (renderer) => (R.couleur ? { type: T3.HalfFloatType } : lum || (lum = cherche(renderer)));
  const cherche = (renderer) => {
    const gl = renderer.getContext(), HF = { type: T3.HalfFloatType }; let ok = !!gl.getExtension('EXT_color_buffer_float'); if (!ok) return HF;
    const t = gl.createTexture(), f = gl.createFramebuffer(); renderer.state.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R11F_G11F_B10F, 4, 4, 0, gl.RGB, gl.HALF_FLOAT, null); renderer.state.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; const n = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.R11F_G11F_B10F, gl.SAMPLES); ok = ok && !!n && n[0] >= 4; renderer.state.bindFramebuffer(gl.FRAMEBUFFER, null); renderer.state.unbindTexture(); gl.deleteFramebuffer(f); gl.deleteTexture(t); while (gl.getError()); 
    return ok ? { type: T3.HalfFloatType, format: 'RGB', internalFormat: 'R11F_G11F_B10F' } : HF;
  };
})(window.HO);
