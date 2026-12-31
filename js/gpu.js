// Économies pour les puces graphiques « à tuiles » (iPhone, iPad, Android) : elles calculent vite, mais chaque tampon relu ou écrit
// en mémoire coûte cher et chauffe. Même image, moins d'octets : ombres lues par le matériel, tampons jetés dès qu'ils ont servi, couleurs sur 4 octets.
(function (HO) {
  const T3 = window.THREE;

  // ---- Carte graphique. L'image finale est toujours posée par une passe plein écran : la page n'a besoin ni de profondeur, ni de pochoir, ni de transparence
  HO.makeRenderer = (canvas) => {
    const o = { alpha: false, depth: false, stencil: false, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' }, gl = canvas.getContext('webgl2', o); if (!gl) throw 0;
    const r = new T3.WebGLRenderer(Object.assign({ canvas, context: gl }, o)); ombres(r); r.setOpaqueSort(ordre); return r;
  };

  // Ordre des objets pleins : le sol, que tout le reste cache par endroits et dont le shader est le plus cher, passe après eux ;
  // les feuillages découpés passent en dernier, sinon la puce ne peut plus deviner ce qui sera caché
  const rang = (m) => m.userData.rang || (m.alphaTest > 0 ? 2 : 0), ordre = (a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || rang(a.material) - rang(b.material) || a.material.id - b.material.id || a.z - b.z || a.id - b.id;

  // ---- Ombres. La profondeur est comparée par la carte graphique elle-même : quatre lectures donnent exactement le filtre 4 × 4 de PCFSoftShadowMap,
  // qui en demandait seize. La carte n'a plus de couleur du tout : 4 octets par point au lieu de 8, et rien à dépaqueter
  { const C = T3.ShaderChunk, k = 'shadowmap_pars_fragment', a = 'uniform sampler2D directionalShadowMap[', b = 'vec2 cubeToUV('; if (!C[k].includes(a) || !C[k].includes(b)) throw new Error('ombres : three.js a changé');
    C[k] = C[k].replace(a, 'uniform highp sampler2DShadow directionalShadowMap[').replace(b, `float getShadow(highp sampler2DShadow m,vec2 s,float bias,float r,vec4 c){c.xyz/=c.w;c.z+=bias;if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.)return 1.;
      vec2 u=c.xy*s+.5,f=fract(u),i=floor(u)-1.5,w0=2.-f,w1=1.+f,p0=(i+1./w0)/s,p1=(i+2.+f/w1)/s;
      return (textureLod(m,vec3(p0,c.z),0.)*w0.x*w0.y+textureLod(m,vec3(p1.x,p0.y,c.z),0.)*w1.x*w0.y+textureLod(m,vec3(p0.x,p1.y,c.z),0.)*w0.x*w1.y+textureLod(m,vec3(p1,c.z),0.)*w1.x*w1.y)/9.;}
      ` + b); }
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
    const gl = renderer.getContext(), p = renderer.properties.get(t), f = p.__webglMultisampledFramebuffer || p.__webglFramebuffer; if (!f) return;
    renderer.state.bindFramebuffer(gl.FRAMEBUFFER, f); gl.invalidateFramebuffer(gl.FRAMEBUFFER, couleur ? [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT] : [gl.DEPTH_ATTACHMENT]);
  };

  // ---- Couleur sur 4 octets (11, 11 et 10 bits flottants) là où la transparence ne sert pas : moitié moins de mémoire et d'échanges.
  // Le tramage de la dernière passe couvre la différence. Renvoie de quoi créer une cible, ou le demi-flottant habituel si l'appareil refuse
  HO.lumiere = (renderer) => {
    const gl = renderer.getContext(), HF = { type: T3.HalfFloatType }; let ok = !!gl.getExtension('EXT_color_buffer_float'); if (!ok) return HF;
    const t = gl.createTexture(), f = gl.createFramebuffer(); renderer.state.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R11F_G11F_B10F, 4, 4, 0, gl.RGB, gl.HALF_FLOAT, null); renderer.state.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; const n = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.R11F_G11F_B10F, gl.SAMPLES); ok = ok && !!n && n[0] >= 4; renderer.state.bindFramebuffer(gl.FRAMEBUFFER, null); renderer.state.unbindTexture(); gl.deleteFramebuffer(f); gl.deleteTexture(t); while (gl.getError()); 
    return ok ? { type: T3.HalfFloatType, format: 'RGB', internalFormat: 'R11F_G11F_B10F' } : HF;
  };
})(window.HO);
