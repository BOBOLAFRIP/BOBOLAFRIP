// Décor de l'aventure : ciel, relief, lac, végétation, ruines, îlots. Tout part des données de adv-core.js.
(function (HO) {
  const T3 = window.THREE, col = (c) => new T3.Color(c), V = (x, y, z) => new T3.Vector3(x, y, z), rng = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const NOISE = `float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
    float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}`;
  const SUN = V(-0.62, 0.36, 0.52).normalize(), SUNC = col('#ffc48a'), FOG = new T3.Color(0.36, 0.33, 0.36);

  function skyBox(k) { // crépuscule au-dessus d'une mer de nuages
    return new T3.Mesh(new T3.BoxGeometry(10, 10, 10), new T3.ShaderMaterial({ side: T3.BackSide, depthWrite: false, uniforms: { sun: { value: SUN }, k: { value: k } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 sun;uniform float k;${NOISE}
        void main(){vec3 n=normalize(d);float s=max(dot(n,sun),0.),y=n.y;
          vec3 c=mix(vec3(.62,.34,.24),vec3(.10,.24,.34),smoothstep(-.02,.32,y));c=mix(c,vec3(.018,.055,.125),smoothstep(.22,.85,y));c=mix(c,vec3(1.,.5,.22),pow(s,6.)*.55*smoothstep(.6,-.05,y));
          vec3 w=n*3.+vec3(fbm(n*2.),fbm(n*2.+9.),0.)*1.4;float neb=fbm(w*1.3);c+=vec3(.05,.22,.26)*pow(smoothstep(.42,.85,neb),1.6)*smoothstep(.1,.6,y);c+=vec3(.35,.12,.16)*pow(smoothstep(.5,.9,fbm(w*1.7+20.)),2.)*smoothstep(.05,.5,y);
          vec2 p=n.xz/(abs(y)+.12);float cl=smoothstep(.5,.85,fbm(vec3(p*1.1,2.)))*smoothstep(.0,.12,y)*smoothstep(.75,.2,y);c=mix(c,mix(vec3(.55,.3,.27),vec3(1.5,.8,.42),pow(s,3.)+.15),cl*.65);
          if(y<.03){vec2 q=n.xz/max(.03-y,.012)*.35;float f=fbm(vec3(q*1.6,5.)),g=fbm(vec3(q*1.6+sun.xz*.18,5.));vec3 sea=mix(vec3(.17,.19,.27),vec3(.85,.52,.4),clamp(.45+(f-g)*5.,0.,1.))*(.55+.7*f);c=mix(c,sea,smoothstep(.03,-.10,y));}
          c+=vec3(1.,.72,.42)*(pow(s,1200.)*14.+pow(s,60.)*.55);gl_FragColor=vec4(c*k,1.);}` }));
  }
  function planet() {
    const g = new T3.Group(), R = 900;
    g.add(new T3.Mesh(new T3.SphereGeometry(R, 64, 48), new T3.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { l: { value: SUN } }, vertexShader: 'varying vec3 n,o,v;void main(){o=normalize(position);n=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);v=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `varying vec3 n,o,v;uniform vec3 l;${NOISE}
        void main(){float w=fbm(o*vec3(2.,5.,2.)+3.),b=sin((o.y+w*.22)*17.)*.5+.5;vec3 c=mix(vec3(.12,.38,.42),vec3(.75,.66,.5),b);c=mix(c,vec3(.95,.5,.3),smoothstep(.6,.95,fbm(o*vec3(4.,16.,4.)+w*2.))*.6);
          float d=smoothstep(-.1,.9,dot(n,l)),r=pow(clamp(1.-dot(n,v),0.,1.),3.);gl_FragColor=vec4(c*d*.95+vec3(.3,.6,.65)*r*(d+.05),clamp(d*1.6+r*.4+.12,0.,1.)*smoothstep(-.35,.25,normalize(-v).y+.18));}` })));
    const ring = new T3.Mesh(new T3.RingGeometry(R * 1.32, R * 2.2, 160, 1), new T3.ShaderMaterial({ transparent: true, side: T3.DoubleSide, depthWrite: false, vertexShader: 'varying vec3 o;void main(){o=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 o;${NOISE}void main(){float r=(length(o)/${R}.-1.32)/.88,n=n3(vec3(r*46.,1.,1.))*.6+n3(vec3(r*130.,4.,1.))*.4;gl_FragColor=vec4(mix(vec3(.55,.62,.6),vec3(.95,.8,.6),n)*.75,smoothstep(0.,.06,r)*(1.-smoothstep(.86,1.,r))*n*(1.-.85*smoothstep(.03,0.,abs(r-.62)))*.7);}` }));
    ring.rotation.set(1.25, 0.35, 0); g.add(ring); g.position.copy(V(0.3, 0.32, -0.9).normalize().multiplyScalar(3800)); return g;
  }
  function stars(rand) {
    const p = [], c = []; for (let i = 0; i < 1800; i++) { const y = 0.12 + rand() * 0.88, a = rand() * 6.283, r = Math.sqrt(1 - y * y), b = (0.12 + Math.pow(rand(), 5) * 1.6) * Math.min(1, y * 1.8); p.push(Math.cos(a) * r * 4600, y * 4600, Math.sin(a) * r * 4600); c.push(b, b * 0.95, b * 0.85); }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(c, 3));
    return new T3.Points(g, new T3.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, fog: false, transparent: true, depthWrite: false, blending: T3.AdditiveBlending }));
  }

  // Assemble des géométries (positions, normales, uv) en une seule
  const join = HO.joinGeo = function (list) {
    const P = [], N = [], U = []; for (let g of list) { if (g.index) g = g.toNonIndexed(); P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); if (g.attributes.uv) U.push(...g.attributes.uv.array); else for (let i = 0; i < g.attributes.position.count; i++) U.push(0, 0); }
    const o = new T3.BufferGeometry(); o.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new T3.Float32BufferAttribute(N, 3)); o.setAttribute('uv', new T3.Float32BufferAttribute(U, 2)); return o;
  };
  const lathe = (pts, seg) => new T3.LatheGeometry(pts.map((p) => new T3.Vector2(p[0], p[1])), seg || 24);

  HO.buildIsland = function (renderer, I, tex, g3, mirror, rt) {
    const scene = new T3.Scene(), rand = rng(77), junk = [], add = (o) => { scene.add(o); return o; }, solid = (o) => { o.castShadow = o.receiveShadow = true; return add(o); }, time = { value: 0 }, M = new T3.Matrix4(), Q = new T3.Quaternion(), E = new T3.Euler();
    const cube = (size, type, mip, ...objs) => { const t = new T3.WebGLCubeRenderTarget(size, { type: T3.HalfFloatType, generateMipmaps: mip, minFilter: mip ? T3.LinearMipmapLinearFilter : T3.LinearFilter }), c = new T3.CubeCamera(0.1, 6500, t), s = new T3.Scene(); objs.forEach((o) => s.add(o)); objs[0].renderOrder = -10; c.update(renderer, s); objs[0].geometry.dispose(); objs[0].material.dispose(); junk.push(t); return t; };
    const far = new T3.Group(); far.add(planet(), stars(rand));
    scene.background = cube(1024, 0, false, skyBox(1)).texture; const envC = cube(256, 0, true, skyBox(1), far), pm = new T3.PMREMGenerator(renderer), env = pm.fromCubemap(envC.texture); pm.dispose(); junk.push(env); scene.environment = env.texture; add(far);
    scene.fog = new T3.FogExp2(FOG, 0.0036);
    const sun = add(new T3.DirectionalLight(SUNC, 3)); add(sun.target); const SH = 62; Object.assign(sun.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 1, far: 420 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
    add(new T3.HemisphereLight('#8fc3d6', '#7a4a30', 0.28));
    const fireL = add(new T3.PointLight('#ff8a3a', 3, 22, 1.5)), aura = add(new T3.PointLight('#7fe9ff', 0, 12, 1.6)); fireL.position.set(I.fire.x, I.fire.y + 1.2, I.fire.z);

    // ---- Carte du relief partagée avec la carte graphique : hauteur + couleur du sol
    const n = I.n, hd = new Uint16Array(n * n * 4), half = T3.DataUtils.toHalfFloat, tint = (x, z) => {
      const h = I.at(I.H, x, z), s = I.slope(x, z), r = I.at(I.road, x, z); let c = [0.09, 0.15, 0.05]; if (s > 0.8) c = [0.2, 0.17, 0.15]; if (h < I.WATER + 0.55) c = [0.24, 0.2, 0.13]; if (r > 0.4) c = [0.2, 0.14, 0.08];
      for (const k in HO.PLACES) { const p = HO.PLACES[k]; if (k !== 'camp' && k !== 'dock' && Math.hypot(x - p[0], z - p[1]) < { ruines: 11.5, poste: 8.5, temple: 17.5 }[k]) c = [0.2, 0.15, 0.1]; if (k === 'camp' && Math.hypot(x - I.fire.x, z - I.fire.z) < 2.6) c = [0.2, 0.14, 0.08]; } return c; };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * I.cell - I.size / 2, z = j * I.cell - I.size / 2, q = (j * n + i) * 4, c = tint(x, z); hd[q] = half(I.inside(x, z) ? I.H[j * n + i] : -60); hd[q + 1] = half(c[0]); hd[q + 2] = half(c[1]); hd[q + 3] = half(c[2]); }
    const ground = new T3.DataTexture(hd, n, n, T3.RGBAFormat, T3.HalfFloatType); ground.magFilter = ground.minFilter = T3.LinearFilter; ground.needsUpdate = true; junk.push(ground);
    const gsize = { value: I.size * n / (n - 1) }; // les centres de pixels tombent sur les sommets

    // ---- Matériaux 4K. shine > 0 : reflets par ray tracing
    function matter(key, a, b, sa, sb, o, extra, shine) {
      const m = new T3.MeshStandardMaterial(Object.assign({ roughness: 1, metalness: 0 }, o)); if (shine) Object.assign(m.defines, rt.defines);
      return HO.patch(m, key, { uniforms: Object.assign({ mA0: { value: tex[a].a }, mB0: { value: tex[a].b }, mA1: { value: tex[b].a }, mB1: { value: tex[b].b }, mS0: { value: 1 / sa }, mS1: { value: 1 / sb }, kT: time }, shine ? rt.uniforms : {}),
        vPars: 'varying vec3 vWP,vWN;attribute float road;varying float vRoad;', vert: { defaultnormal_vertex: '@\n vWN=inverseTransformDirection(transformedNormal,viewMatrix);vRoad=road;', project_vertex: '@\n vec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n wq=instanceMatrix*wq;\n#endif\n vWP=(modelMatrix*wq).xyz;' },
        fPars: `varying vec3 vWP,vWN;varying float vRoad;uniform float kT;${HO.MATTER}${NOISE}${shine ? HO.RT_LIB : ''}`,
        frag: { map_fragment: `vec3 wn=normalize(vWN),mN;vec4 mA;float mH;mTri(mA0,mB0,vWP*mS0,wn,mA,mN,mH);${extra || ''} diffuseColor.rgb*=mA.rgb;`, roughnessmap_fragment: 'float roughnessFactor=mA.a;', normal_fragment_maps: 'normal=normalize((viewMatrix*vec4(mN,0.)).xyz);',
          lights_fragment_end: `@${shine ? `\n if(rtOn>.5&&length(vViewPosition)<70.){vec3 vd=normalize(vWP-cameraPosition),rn=normalize(mix(wn,mN,.35)),rd=reflect(vd,rn);if(dot(rd,wn)<0.)rd=reflect(rd,wn);
            float gl=(1.-smoothstep(.25,.75,mA.a))*${shine.toFixed(2)},fr=mix(.07,1.,pow(1.-saturate(dot(-vd,rn)),4.));if(gl>.01)reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,min(rtReflect(vWP+wn*.03,rd),vec3(6.))*fr,gl);}` : ''}` } });
    }
    const rockM = matter('roche', 'roche', 'roche', 7, 7, { color: '#ffffff' }), stoneM = matter('pierre', 'pierre', 'pierre', 4.5, 4.5, { color: '#b3a48f' }), barkM = matter('ecorce', 'roche', 'roche', 2.6, 2.6, { color: '#8a6248' });
    const floorM = matter('dalle', 'pierre', 'pierre', 5.5, 5.5, { color: '#a3957f' }, 'mA.a*=.62;', 1);

    // ---- Relief
    { const P = [], N = [], R = [], X = [], ok = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        let x = i * I.cell - I.size / 2, z = j * I.cell - I.size / 2, y = I.H[j * n + i]; const r = Math.hypot(x, z), e = I.edge(x, z); ok.push(r < e); if (r >= e) { const k = e / r; x *= k; z *= k; y = I.at(I.H, x, z) - 0.6; }
        P.push(x, y, z); const h = I.cell, a = I.at(I.H, x - h, z) - I.at(I.H, x + h, z), b = I.at(I.H, x, z - h) - I.at(I.H, x, z + h), l = Math.hypot(a, 2 * h, b); N.push(a / l, 2 * h / l, b / l); R.push(I.road[j * n + i]); }
      for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; if (ok[a] || ok[b] || ok[c]) X.push(a, c, b); if (ok[b] || ok[c] || ok[d]) X.push(b, c, d); }
      const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(N, 3)); g.setAttribute('road', new T3.Float32BufferAttribute(R, 1)); g.setIndex(X);
      const m = matter('sol', 'sol', 'roche', 5, 8, { color: '#ffffff' }, `
        float big=fbm(vWP*.045),st=smoothstep(.86,.68,wn.y+(mH-.4)*.18);
        mA.rgb*=mix(vec3(.72,.95,.85),vec3(1.5,1.12,.62),smoothstep(.35,.62,big));
        vec3 dirt=mix(vec3(.13,.085,.05),vec3(.3,.21,.13),mH)*(.7+.6*big);mA=mix(mA,vec4(dirt+mA.rgb*.35,.85),smoothstep(.3,.62,vRoad+(mH-.45)*.5));
        if(st>.01){vec4 a1;vec3 n1;float h1;mTri(mA1,mB1,vWP*mS1,wn,a1,n1,h1);mA=mix(mA,a1,st);mN=normalize(mix(mN,n1,st));}
        float sh=smoothstep(${(I.WATER + 0.75).toFixed(2)},${(I.WATER + 0.15).toFixed(2)},vWP.y+(big-.5));mA=mix(mA,vec4(mix(vec3(.30,.24,.15),vec3(.12,.10,.07),smoothstep(.5,.1,vWP.y-${I.WATER.toFixed(1)}))*(.6+.8*mH),.45),sh*.85);`);
      solid(new T3.Mesh(g, m)); }
    { // Dessous de l'île
      const P = [], X = [], seg = 120, lv = [[1, -0.4], [0.985, -5], [0.9, -14], [0.72, -27], [0.5, -40], [0.27, -54], [0.06, -70]]; lv.forEach(([k, y], j) => { for (let i = 0; i <= seg; i++) { const a = (i % seg) / seg * 6.28319, e = I.edge(Math.cos(a), Math.sin(a)), w = j ? 1 + 0.13 * Math.sin(a * 9 + j * 2) * Math.cos(a * 5 - j) : 1, r = e * k * w, c = Math.cos(a) * r, s = Math.sin(a) * r; P.push(c, j ? y + 5 * Math.sin(a * 6 + j) : I.at(I.H, c, s) - 0.45, s); } });
      for (let j = 0; j < lv.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; X.push(a, a + 1, b, a + 1, b + 1, b); } const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setIndex(X); g.computeVertexNormals(); add(new T3.Mesh(g, matter('dessous', 'roche', 'roche', 14, 14, { color: '#d8c4b8', side: T3.DoubleSide }))); }

    // ---- Lac : réflexion planaire, profondeur, écume et vaguelettes
    const water = add(new T3.Mesh(new T3.CircleGeometry(42, 64).rotateX(-Math.PI / 2), new T3.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: Object.assign({ t: time, H: { value: ground }, S: gsize, sky: { value: envC.texture }, sunD: { value: SUN }, sunC: { value: SUNC }, fogC: { value: FOG } }, mirror.uniforms),
      vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
      fragmentShader: `varying vec3 w;uniform sampler2D H,mirror;uniform samplerCube sky;uniform mat4 mirrorM;uniform vec3 sunD,sunC,fogC;uniform float t,S,mirrorOn;${NOISE}
        float wv(vec2 p){return n3(vec3(p*1.1,t*.5))*.6+n3(vec3(p*2.9+4.,t*.8))*.28+n3(vec3(p*7.,t*1.3))*.12;}
        void main(){float dep=w.y-texture2D(H,w.xz/S+.5).r;if(dep<0.)discard;vec3 vd=w-cameraPosition;float dist=length(vd);vd/=dist;float e=.06,k=wv(w.xz);
          vec3 n=normalize(vec3(k-wv(w.xz+vec2(e,0.)),e*(2.4+dist*.05),k-wv(w.xz+vec2(0.,e))));vec3 r=reflect(vd,n);r.y=abs(r.y);vec3 c=textureCube(sky,r).rgb;
          if(mirrorOn>.5){vec4 m=mirrorM*vec4(w,1.);c=texture2D(mirror,clamp(m.xy/m.w+n.xz*.09*min(1.,14./dist),.002,.998)).rgb;}
          float f=.03+.97*pow(1.-clamp(dot(-vd,n),0.,1.),4.);vec3 deep=mix(vec3(.05,.24,.23),vec3(.008,.05,.075),smoothstep(.1,2.6,dep));
          vec3 o=mix(deep,min(c,vec3(6.)),clamp(f+.06,0.,1.));o+=sunC*pow(max(dot(r,sunD),0.),420.)*9.;
          float foam=smoothstep(.34,.0,dep+(n3(vec3(w.xz*2.4,t*.4))-.5)*.35)*smoothstep(.35,.6,n3(vec3(w.xz*6.,t*.6)));o=mix(o,vec3(.85,.8,.74),foam*.7);
          float fg=1.-exp(-dist*dist*.0036*.0036);gl_FragColor=vec4(mix(o,fogC,fg),clamp(.35+dep*.75+f+foam,0.,.985));}` }))); water.position.set(3, I.WATER, 14); water.layers.set(HO.ONLY_MAIN); water.renderOrder = 1;

    // ---- Herbe : des milliers de brins qui suivent le joueur, plantés et agités par la carte graphique
    const grass = g3.herbe ? (() => {
      const g = new T3.InstancedBufferGeometry(), S = 46, off = new Float32Array(g3.herbe * 4); for (let i = 0; i < g3.herbe; i++) off.set([rand() * S, rand() * S, rand(), rand()], i * 4);
      g.setAttribute('position', new T3.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -0.75, 0.45, 0, 0.75, 0.45, 0, 0, 1, 0], 3)); g.setAttribute('normal', new T3.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]); g.setAttribute('aOff', new T3.InstancedBufferAttribute(off, 4)); g.instanceCount = g3.herbe;
      const u = { C: { value: V(0, 0, 0) }, kT: time, gH: { value: ground }, gS: gsize }, m = HO.patch(new T3.MeshStandardMaterial({ roughness: 0.75, side: T3.DoubleSide, envMapIntensity: 0.7 }), 'herbe', { uniforms: u,
        vPars: `attribute vec4 aOff;uniform vec3 C;uniform float kT,gS;uniform sampler2D gH;varying vec3 vG;`,
        vert: { begin_vertex: `vec2 b=mod(aOff.xy-C.xz,${S}.)-${S / 2}.+C.xz;vec4 gd=texture2D(gH,b/gS+.5);float hh=(.22+.42*aOff.z*aOff.z)*smoothstep(1.25,1.6,gd.b/max(gd.g,.01))*smoothstep(${S / 2}.,${S / 2 - 7}.,length(b-C.xz));
          float a=aOff.w*6.283,y=position.y;vec3 transformed=vec3(b.x+cos(a)*position.x*.022,gd.r-.02+y*hh,b.y+sin(a)*position.x*.022);
          float wi=sin(kT*1.7+b.x*.35+b.y*.22)+.5*sin(kT*3.9+b.x*1.3+aOff.z*6.);vec2 lean=vec2(.9,.45)*wi*.10+vec2(cos(a*3.),sin(a*3.))*.16;vec2 pd=b-C.xz;float pl=length(pd);lean+=pd/max(pl,.05)*smoothstep(.95,.2,pl)*.55*step(abs(gd.r-C.y),.6);
          transformed.xz+=lean*y*y*hh*1.6;if(hh<.03)transformed=vec3(0.,-900.,0.);vG=mix(vec3(.035,.075,.03),mix(vec3(.20,.30,.07),vec3(.42,.36,.10),aOff.z),y);` },
        fPars: 'varying vec3 vG;', frag: { map_fragment: 'diffuseColor.rgb=vG;', normal_fragment_begin: '@\n normal=normalize(vNormal);geometryNormal=normal;' } });
      const o = add(new T3.Mesh(g, m)); o.frustumCulled = false; o.receiveShadow = true; o.layers.set(HO.ONLY_MAIN); return { o, u }; })() : null;

    // ---- Instances de la végétation et des ruines
    const kinds = {}; I.solids.forEach((s) => { (kinds[s.kind] = kinds[s.kind] || []).push(s); }); const all = (k) => kinds[k] || [];
    const inst = (geo, mat, list, place, o) => { const m = new T3.InstancedMesh(geo, mat, Math.max(1, list.length)); m.count = list.length; list.forEach((s, i) => { const [x, y, z, ry, sx, sy, sz, rx, rz] = place(s, i); M.compose(V(x, y, z), Q.setFromEuler(E.set(rx || 0, ry || 0, rz || 0)), V(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz)); m.setMatrixAt(i, M); if (o && o.tint) m.setColorAt(i, o.tint(s)); }); m.frustumCulled = false; if (!(o && o.ghost)) m.castShadow = m.receiveShadow = true; return add(m); };
    { // Arbres : tronc courbe, houppier en cartes de feuilles découpées par alpha map
      const g = new T3.CylinderGeometry(0.16, 0.42, 6, 10, 14).translate(0, 2.6, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 + 0.7 * Math.exp(-Math.max(0, y + 0.2) * 2.4) * (0.6 + 0.4 * Math.cos(a * 5)); p.setX(i, p.getX(i) * f + Math.sin(y * 0.55) * 0.26); p.setZ(i, p.getZ(i) * f + Math.cos(y * 0.4) * 0.16 - 0.16); } g.computeVertexNormals();
      const parts = [g]; for (let i = 0; i < 5; i++) { const b = new T3.CylinderGeometry(0.03, 0.1, 2, 6).translate(0, 1, 0).rotateZ(0.95).rotateY(i * 1.26 + 0.3).translate(0.1, 3.7 + i * 0.3, 0); parts.push(b); }
      inst(join(parts), barkM, all('tree'), (s) => [s.x, s.y0 + 0.5, s.z, s.turn, s.k]);
      const P = [], N = [], U = []; for (let i = 0; i < 120; i++) { const a = i * 2.39996, y = 1 - 2 * (i + 0.5) / 120, r = Math.sqrt(1 - y * y), lump = 1.75 + 0.55 * Math.sin(a * 3 + y * 4), c = V(Math.cos(a) * r * lump * 1.2, y * lump * 0.72, Math.sin(a) * r * lump * 1.2), nn = c.clone().normalize(), t = V(rand() - 0.5, rand() - 0.5, rand() - 0.5).cross(nn).normalize(), b = nn.clone().cross(t).addScaledVector(nn, 0.45), w = 0.72 + rand() * 0.35;
        const q = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]; for (const [u, v] of q) { P.push(c.x + (t.x * u + b.x * v) * w, 5.9 + c.y + (t.y * u + b.y * v) * w, c.z + (t.z * u + b.z * v) * w); const m = nn.clone().multiplyScalar(0.85).add(V(0, 0.35, 0)).normalize(); N.push(m.x, m.y, m.z); U.push(u * 0.5 + 0.5, v * 0.5 + 0.5); } }
      const lg = new T3.BufferGeometry(); lg.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); lg.setAttribute('normal', new T3.Float32BufferAttribute(N, 3)); lg.setAttribute('uv', new T3.Float32BufferAttribute(U, 2));
      const cv = document.createElement('canvas'); cv.width = cv.height = 512; const x = cv.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 46; i++) { const a = rand() * 6.28, r = Math.sqrt(rand()) * 185; x.save(); x.translate(256 + Math.cos(a) * r, 256 + Math.sin(a) * r); x.rotate(a + rand() - 0.5); const v = 150 + rand() * 105 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.moveTo(-44, 0); x.quadraticCurveTo(0, -27, 50, 0); x.quadraticCurveTo(0, 27, -44, 0); x.fill(); x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 3; x.beginPath(); x.moveTo(-40, 0); x.lineTo(44, 0); x.stroke(); x.restore(); }
      const at = new T3.CanvasTexture(cv); at.anisotropy = 4; junk.push(at);
      const leaf = HO.patch(new T3.MeshStandardMaterial({ alphaMap: at, map: at, alphaTest: 0.3, side: T3.DoubleSide, roughness: 0.6, envMapIntensity: 0.6 }), 'feuille', { uniforms: { kT: time, sD: { value: SUN }, sC: { value: SUNC } }, vPars: 'uniform float kT;varying vec3 vW;', vert: { begin_vertex: '@\n {vec3 b=instanceMatrix[3].xyz;float w=sin(kT*1.3+b.x*.4+position.y)*.09+sin(kT*3.1+position.x*2.+b.z)*.035;transformed.xz+=w;transformed.y+=w*.4;}', project_vertex: '@\n vW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;' },
        fPars: 'varying vec3 vW;uniform vec3 sD,sC;', frag: { normal_fragment_begin: '@\n normal=normalize(vNormal);geometryNormal=normal;', emissivemap_fragment: 'totalEmissiveRadiance+=diffuseColor.rgb*sC*pow(max(dot(normalize(vW-cameraPosition),sD),0.),3.)*.9;' } });
      const pal = ['#d23c1c', '#e8641e', '#b82626', '#f09a2c', '#e07a1e'].map(col); inst(lg, leaf, all('tree'), (s) => [s.x, s.y0 + 0.5, s.z, s.turn, s.k], { tint: (s) => pal[s.warm < 0.72 ? Math.floor(s.warm * 4.1) : 3 + (s.id % 2)] }); }
    { // Champignons lumineux
      inst(lathe([[0.3, -0.3], [0.17, 0.2], [0.13, 1.1], [0.2, 1.75]], 14), new T3.MeshStandardMaterial({ color: '#7f9c94', roughness: 0.7, emissive: '#0c5a58', emissiveIntensity: 0.25, side: T3.DoubleSide }), all('shroom'), (s) => [s.x, s.y0 + 0.3, s.z, s.turn, s.k]);
      inst(lathe([[0.16, 1.72], [0.62, 1.6], [0.95, 1.55], [0.98, 1.64], [0.78, 1.95], [0.4, 2.18], [0.001, 2.26]], 28), HO.patch(new T3.MeshPhysicalMaterial({ color: '#1b7f86', roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.2, side: T3.DoubleSide }), 'chapeau', { uniforms: { kT: time }, vPars: 'varying vec3 vL;', vert: { begin_vertex: '@\n vL=position;' }, fPars: 'varying vec3 vL;uniform float kT;', frag: { emissivemap_fragment: `float un=smoothstep(1.7,1.56,vL.y)*smoothstep(.1,.5,length(vL.xz)),a9=atan(vL.z,vL.x);vec2 c9=fract(vec2(a9*2.2,vL.y*7.))-.5;totalEmissiveRadiance+=vec3(.08,.95,.88)*(un*(1.1+.7*sin(a9*40.))+smoothstep(.3,.16,length(c9))*step(1.68,vL.y)*1.4)*(1.+.2*sin(kT*1.6));` } }), all('shroom'), (s) => [s.x, s.y0 + 0.3, s.z, s.turn, s.k]); }
    { // Rochers et cristaux
      const g = new T3.IcosahedronGeometry(1, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.86 + 0.13 * Math.sin(x * 3.1 + 2) * Math.cos(y * 2.7) + 0.1 * Math.sin(z * 5.3 + x * 4) + 0.04 * Math.sin(y * 13 + z * 9); p.setXYZ(i, x * k, y * k, z * k); } HO.smooth(g, 0.3);
      inst(g, rockM, all('rock'), (s) => [s.x, s.y1 - s.size * 0.72, s.z, s.turn, s.size, s.size * 0.88, s.size]);
      const cr = [[0, 0, 0, 0, 0.3, 2.1], [0.3, 0.35, 0.1, 0.5, 0.2, 1.4], [-0.32, 0.3, 0.12, 2.5, 0.19, 1.25], [0.05, -0.42, 0.1, 4.2, 0.16, 1.1], [0.1, 0.4, -0.3, 1.5, 0.14, 0.9]].map(([x, tilt, z, a, r, h], i) => join([new T3.CylinderGeometry(r * 0.86, r, h * 0.78, 6, 1, true).translate(0, h * 0.39, 0), new T3.ConeGeometry(r * 0.86, h * 0.24, 6, 1, true).translate(0, h * 0.9, 0)]).rotateX(i ? 0.42 : 0).rotateY(a).translate(x, -0.1, z)); const cg = join(cr); cg.deleteAttribute('normal'); cg.computeVertexNormals();
      for (const k of [0, 1]) { const c = HO.RUNES[k]; const m = new T3.MeshPhysicalMaterial({ color: new T3.Color(c[0] * 0.5, c[1] * 0.5, c[2] * 0.5), roughness: 0.08, clearcoat: 1, envMapIntensity: 1.6 }); Object.assign(m.defines, rt.defines);
        HO.patch(m, 'cristal', { uniforms: Object.assign({ cE: { value: new T3.Color(...c) }, kT: time }, rt.uniforms), vPars: 'varying vec3 vWP,vWN,vL;', vert: { defaultnormal_vertex: '@\n vWN=inverseTransformDirection(transformedNormal,viewMatrix);', project_vertex: '@\n vL=position;vWP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;' }, fPars: `varying vec3 vWP,vWN,vL;uniform vec3 cE;uniform float kT;${NOISE}${HO.RT_LIB}`,
          frag: { emissivemap_fragment: 'vec3 cv=normalize(cameraPosition-vWP),cn=normalize(vWN);float ed=pow(1.-abs(dot(cv,cn)),2.);totalEmissiveRadiance+=cE*(.22+.7*smoothstep(1.4,0.,vL.y)+ed*.8+.5*smoothstep(.55,.75,n3(vWP*5.+cv*2.)))*(1.+.15*sin(kT*2.+vWP.x));', lights_fragment_end: '@\n if(rtOn>.5&&length(vViewPosition)<40.){float fr=mix(.12,1.,pow(1.-saturate(dot(cv,cn)),3.));reflectedLight.indirectSpecular=min(rtReflect(vWP+cn*.05,reflect(-cv,cn)),vec3(6.))*fr;}' } });
        inst(cg, m, all('crystal').filter((s) => s.tint === c), (s) => [s.x, s.y0 + 0.4, s.z, s.turn, s.k]); } }
    { // Ruines
      const pl = all('pillar'), shaft = new T3.CylinderGeometry(0.86, 1, 1, 20, 6, false); { const p = shaft.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = Math.hypot(p.getX(i), p.getZ(i)) > 0.5 ? 1 - 0.07 * Math.abs(Math.sin(a * 5)) : 1; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } HO.smooth(shaft.index ? (shaft.copy(shaft.toNonIndexed()), shaft.index = null, shaft) : shaft, 0.5); }
      inst(shaft, stoneM, pl, (s) => [s.x, (s.y0 + s.y1) / 2, s.z, s.id, s.r, s.y1 - s.y0, s.r, 0, (s.y1 - s.y0) < 5 ? 0.03 : 0]); const base = join([new T3.CylinderGeometry(1.35, 1.5, 0.35, 8), new T3.CylinderGeometry(1.15, 1.3, 0.25, 20).translate(0, 0.28, 0)]);
      inst(base, stoneM, pl, (s) => [s.x, s.y0 + 1.15, s.z, 0.39, s.r]); inst(base, stoneM, pl.filter((s) => s.y1 - s.y0 > 6), (s) => [s.x, s.y1 - 0.1, s.z, 0.39, s.r, s.r, s.r, Math.PI]);
      for (const s of all('floor')) { solid(new T3.Mesh(new T3.CylinderGeometry(s.r, s.r, s.y1 - s.y0, 72), floorM)).position.set(s.x, (s.y0 + s.y1) / 2, s.z); solid(new T3.Mesh(new T3.CylinderGeometry(s.r + 0.7, s.r + 0.9, s.y1 - s.y0, 72), stoneM)).position.set(s.x, (s.y0 + s.y1) / 2 - 0.13, s.z); }
      for (const s of all('altar')) { const h = s.y1 - s.y0; solid(new T3.Mesh(lathe([[0.001, 0], [s.r * 1.25, 0], [s.r * 1.2, 0.18], [s.r * 0.72, 0.3], [s.r * 0.66, h - 0.3], [s.r, h - 0.12], [s.r, h], [0.001, h]], 32), floorM)).position.set(s.x, s.y0, s.z); }
      for (const s of all('gate')) { const o = solid(new T3.Mesh(new T3.BoxGeometry(s.hx * 2, s.y1 - s.y0, s.hz * 2), stoneM)); o.position.set(s.x, (s.y0 + s.y1) / 2, s.z); } }
    // Anneau du portail et son voile
    const G = I.gate, ring = solid(new T3.Mesh(new T3.TorusGeometry(3.1, 0.38, 10, 48), stoneM)), glowRing = add(new T3.Mesh(new T3.TorusGeometry(2.78, 0.07, 8, 64), new T3.MeshStandardMaterial({ color: '#000', emissive: '#4fe3ff', emissiveIntensity: 0.15 }))); ring.position.set(G.x, G.y + 3, G.z); glowRing.position.copy(ring.position);
    const veil = add(new T3.Mesh(new T3.CircleGeometry(2.75, 48), new T3.ShaderMaterial({ transparent: true, depthWrite: false, side: T3.DoubleSide, blending: T3.AdditiveBlending, uniforms: { t: time, o: { value: 0 } }, vertexShader: 'varying vec2 q;void main(){q=(uv-.5)*2.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 q;uniform float t,o;${NOISE}void main(){float r=length(q),a=atan(q.y,q.x);float n=fbm(vec3(r*3.-t*.8,sin(a+r*4.-t)*1.4,cos(a+r*4.-t)*1.4));gl_FragColor=vec4((mix(vec3(.05,.5,.8),vec3(1.,.75,.4),smoothstep(.45,.8,n))*(n*1.6)+vec3(.3,.9,1.)*pow(r,6.))*o,1.);}` }))); veil.position.copy(ring.position);
    // Phare : colonne de lumière, visible de toute l'île après le Gardien
    const beam = (c, r, h) => { const o = new T3.Mesh(new T3.CylinderGeometry(r, r, h, 20, 1, true).translate(0, h / 2, 0), new T3.ShaderMaterial({ transparent: true, depthWrite: false, side: T3.DoubleSide, blending: T3.AdditiveBlending, uniforms: { c: { value: new T3.Color(...c) }, o: { value: 1 } }, vertexShader: 'varying vec3 n,v;varying float y;void main(){y=uv.y;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec3 n,v;varying float y;uniform vec3 c;uniform float o;void main(){gl_FragColor=vec4(c*pow(abs(dot(n,v)),2.5)*pow(1.-y,1.6)*o,1.);}' })); o.layers.set(HO.ONLY_MAIN); return add(o); };
    const pharos = beam([0.5, 1.6, 2], 1.4, 170); pharos.position.set(G.x, G.y + 6, G.z); pharos.visible = false;

    // ---- Runes, caisses, mâts, bouclier
    const glyph = (i) => { const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 128, 256); x.strokeStyle = '#fff'; x.lineWidth = 9; x.lineCap = 'round'; x.translate(64, 110); x.beginPath(); [() => { x.arc(0, 0, 34, 0, 6.3); x.moveTo(0, -60); x.lineTo(0, 60); }, () => { x.moveTo(-36, 32); x.lineTo(0, -40); x.lineTo(36, 32); x.closePath(); x.moveTo(0, 50); x.lineTo(0, 4); }, () => { x.moveTo(-34, -40); x.lineTo(34, 40); x.moveTo(34, -40); x.lineTo(-34, 40); x.moveTo(0, -58); x.lineTo(0, 58); }, () => { x.moveTo(-34, -20); x.quadraticCurveTo(0, -70, 34, -20); x.quadraticCurveTo(0, 30, -34, -20); x.moveTo(0, 6); x.lineTo(0, 58); }][i](); x.stroke(); const t = new T3.CanvasTexture(c); junk.push(t); return t; };
    const runes = I.stones.map((s, i) => { const o = solid(new T3.Mesh(new T3.BoxGeometry(s.hx * 2, s.y1 - s.y0, s.hz * 2), stoneM)); o.position.set(s.x, (s.y0 + s.y1) / 2, s.z); o.rotation.y = s.yaw; const c = new T3.Color(...HO.RUNES[i]), m = new T3.MeshStandardMaterial({ color: '#000', emissive: c, emissiveMap: glyph(i), alphaMap: glyph(i), transparent: true, side: T3.DoubleSide, depthWrite: false }); for (const k of [-1, 1]) { const f = add(new T3.Mesh(new T3.PlaneGeometry(1.15, 2.3), m)); f.position.set(s.x + Math.sin(s.yaw) * k * (s.hz + 0.02), s.y0 + 2, s.z + Math.cos(s.yaw) * k * (s.hz + 0.02)); f.rotation.y = s.yaw + (k < 0 ? Math.PI : 0); } return m; });
    const metal = new T3.MeshStandardMaterial(HO.pbr('panel', { color: '#8a93a0', roughness: 1 })), lampR = new T3.MeshStandardMaterial({ color: '#000', emissive: '#ff5a2a', emissiveIntensity: 3 });
    for (const s of all('crate')) { const o = solid(new T3.Mesh(new T3.BoxGeometry(s.hx * 2, s.y1 - s.y0, s.hz * 2), metal)); o.position.set(s.x, (s.y0 + s.y1) / 2, s.z); o.rotation.y = s.yaw; const e = add(new T3.Mesh(new T3.BoxGeometry(s.hx * 2 + 0.03, 0.05, s.hz * 2 + 0.03), lampR)); e.position.set(s.x, s.y1 - 0.18, s.z); e.rotation.y = s.yaw; }
    inst(join([new T3.CylinderGeometry(0.1, 0.24, 8, 8), new T3.CylinderGeometry(0.4, 0.4, 0.5, 8).translate(0, -3, 0)]), metal, all('mast'), (s) => [s.x, (s.y0 + s.y1) / 2, s.z, 0, 1]); inst(new T3.SphereGeometry(0.26, 16, 12), lampR, all('mast'), (s) => [s.x, s.y1 + 0.1, s.z, 0, 1], { ghost: true });
    const ph = I.hearts[1], shield = add(new T3.Mesh(new T3.SphereGeometry(2, 40, 24), new T3.ShaderMaterial({ transparent: true, depthWrite: false, side: T3.DoubleSide, blending: T3.AdditiveBlending, uniforms: { t: time }, vertexShader: 'varying vec3 n,v,o;void main(){o=position;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec3 n,v,o;uniform float t;void main(){float f=pow(1.-abs(dot(n,v)),2.);float g=smoothstep(.9,1.,sin(o.y*14.-t*3.))+smoothstep(.96,1.,sin(atan(o.z,o.x)*12.+o.y*3.));gl_FragColor=vec4(vec3(1.,.28,.1)*(f*1.1+g*.25),1.);}' }))); shield.position.set(ph.x, ph.y, ph.z);

    // ---- Vaisseau échoué, feu de camp, lanternes
    { const s = all('ship')[0], g = new T3.Group(), hull = new T3.MeshPhysicalMaterial({ color: '#c9402a', metalness: 0.5, roughness: 0.45, normalMap: HO.tex('panel').normalMap, clearcoat: 0.6, clearcoatRoughness: 0.2, side: T3.DoubleSide }), pale = new T3.MeshStandardMaterial(HO.pbr('panel', { color: '#d9d2c4' })), dark = new T3.MeshStandardMaterial({ color: '#15171c', metalness: 0.6, roughness: 0.4 }), put = (geo, m, x, y, z, rx, ry, rz) => { const o = new T3.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, rz || 0); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
      put(lathe([[0.001, -5.4], [0.35, -5.1], [0.95, -3.6], [1.45, -1], [1.5, 1.4], [1.2, 3.4], [0.95, 4]], 28), hull, 0, 0, 0, Math.PI / 2).scale.set(1.15, 1, 0.8); put(new T3.SphereGeometry(1, 24, 16), new T3.MeshPhysicalMaterial({ color: '#08121a', metalness: 0.8, roughness: 0.05, clearcoat: 1 }), 0, 0.72, -1.7).scale.set(0.8, 0.62, 1.5);
      for (const k of [-1, 1]) { put(new T3.BoxGeometry(3.4, 0.14, 1.9), pale, k * 2.4, -0.15, 1.6, 0, k * -0.35, k * 0.12); put(new T3.CylinderGeometry(0.5, 0.42, 2.4, 18), dark, k * 1.35, 0.1, 3, Math.PI / 2); put(new T3.TorusGeometry(0.42, 0.06, 8, 24), pale, k * 1.35, 0.1, 4.22); put(new T3.BoxGeometry(0.1, 1.4, 1.1), hull, k * 0.8, 1.2, 3, 0.4, 0, k * -0.3); }
      g.position.set(s.x, s.y0 + 1.1, s.z); g.rotation.set(-0.16, s.yaw, 0.2, 'YXZ'); add(g); }
    { const g = new T3.CylinderGeometry(0.09, 0.11, 1.2, 8); for (let i = 0; i < 5; i++) { const o = solid(new T3.Mesh(g, barkM)); o.position.set(I.fire.x, I.fire.y + 0.22, I.fire.z); o.rotation.set(1.15, i * 1.257, 0, 'YXZ'); } inst(new T3.DodecahedronGeometry(0.2, 1), rockM, Array.from({ length: 10 }, (_, i) => i), (i) => [I.fire.x + Math.cos(i * 0.628) * 0.85, I.fire.y + 0.06, I.fire.z + Math.sin(i * 0.628) * 0.85, i, 1]); }
    const lamps = []; for (const r of HO.ROADS) for (let i = 0; i < r.length - 1; i++) { const a = r[i], b = r[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.floor(L / 15); for (let j = 1; j < k; j++) { const t = j / k, side = j % 2 ? 3 : -3, x = a[0] + (b[0] - a[0]) * t - (b[1] - a[1]) / L * side, z = a[1] + (b[1] - a[1]) * t + (b[0] - a[0]) / L * side; lamps.push({ x, z, y: I.height(x, z) }); } }
    inst(join([new T3.CylinderGeometry(0.05, 0.08, 1.5, 7).translate(0, 0.65, 0), new T3.CylinderGeometry(0.17, 0.17, 0.05, 6).translate(0, 1.42, 0), new T3.ConeGeometry(0.22, 0.16, 6).translate(0, 1.84, 0)]), metal, lamps, (s) => [s.x, s.y, s.z, 0, 1]); inst(new T3.CylinderGeometry(0.11, 0.11, 0.32, 8), new T3.MeshStandardMaterial({ color: '#000', emissive: '#ffb45e', emissiveIntensity: 3.2 }), lamps, (s) => [s.x, s.y + 1.6, s.z, 0, 1], { ghost: true });

    // ---- Îlots, cœurs d'étoile et éclats
    const isleG = new T3.IcosahedronGeometry(1, 4); { const p = isleG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z) || 1, k = 1 + 0.12 * Math.sin(Math.atan2(z, x) * 5 + y * 3); if (y > -0.12) { const e = Math.min(1, r * 1.35); p.setXYZ(i, x / r * e * 1.04, 0.03 * (1 - e), z / r * e * 1.04); } else p.setXYZ(i, x * k, y * 1.5 * k - 0.05, z * k); } HO.smooth(isleG, 0.55); }
    const isleM = matter('ilot', 'sol', 'roche', 5, 7, { color: '#ffffff' }, 'vec4 a1;vec3 n1;float h1;mTri(mA1,mB1,vWP*mS1,wn,a1,n1,h1);float st=smoothstep(.85,.6,wn.y);mA=mix(mA*vec4(1.25,1.1,.8,1.),a1,st);mN=normalize(mix(mN,n1,st));'), isles = I.isles.map((s) => { const o = solid(new T3.Mesh(isleG, isleM)); o.scale.set(s.r, s.r * 0.85, s.r); o.rotation.y = 0; o.position.set(s.x, s.y1, s.z); return o; });
    const heartG = new T3.OctahedronGeometry(0.42, 0), hearts = I.hearts.map((h) => { const g = new T3.Group(), gold = new T3.MeshPhysicalMaterial({ color: '#5a3a08', emissive: '#ffb02e', emissiveIntensity: 2.1, roughness: 0.1, clearcoat: 1 }); const a = new T3.Mesh(heartG, gold), b = new T3.Mesh(heartG, gold), r = new T3.Mesh(new T3.TorusGeometry(0.75, 0.025, 8, 48), new T3.MeshStandardMaterial({ color: '#000', emissive: '#ffe0a0', emissiveIntensity: 2.6 })); b.rotation.set(0.6, 0.8, 0.8); g.add(a, b, r); g.userData = { r }; g.position.set(h.x, h.y, h.z); add(g); const l = beam([1.5, 0.75, 0.2], 0.5, 60); l.position.set(h.x, h.y, h.z); return { g, l, h }; });
    const shardM = new T3.MeshPhysicalMaterial({ color: '#0c4a5a', emissive: '#38d8ff', emissiveIntensity: 1.7, roughness: 0.1, clearcoat: 1 }), shards = add(new T3.InstancedMesh(new T3.OctahedronGeometry(0.2, 0).scale(1, 1.7, 1), shardM, I.shards.length)); shards.frustumCulled = false; shards.castShadow = true;

    // ---- Description de la scène pour les rayons
    const prims = I.solids.filter((s) => s.kind !== 'isle' && s.kind !== 'npc').map((s) => (s.t === 'sph' ? { t: 'sph', c: [s.x, s.y, s.z], h: [s.r, s.r, s.r], col: s.col, emi: s.emi } : s.t === 'cyl' ? { t: 'cyl', c: [s.x, (s.y0 + s.y1) / 2, s.z], h: [s.r, (s.y1 - s.y0) / 2, 0], col: s.col, emi: s.emi } : { t: 'box', c: [s.x, (s.y0 + s.y1) / 2, s.z], h: [s.hx, (s.y1 - s.y0) / 2, s.hz], yaw: s.yaw, col: s.col, emi: s.emi }));
    lamps.forEach((l) => prims.push({ t: 'sph', c: [l.x, l.y + 1.6, l.z], h: [0.17, 0, 0], col: [0, 0, 0], emi: [5, 2.8, 1.1] })); all('mast').forEach((s) => prims.push({ t: 'sph', c: [s.x, s.y1 + 0.1, s.z], h: [0.26, 0, 0], col: [0, 0, 0], emi: [5, 1.3, 0.5] }));
    rt.scene(prims, ground, gsize.value, envC.texture, SUN, SUNC.clone().multiplyScalar(3), new T3.Color(0.2, 0.22, 0.26));

    return {
      scene, sun, sunDir: SUN, aura, water, veil, prims: prims.length,
      shadows(size) { sun.castShadow = size > 0; if (size && sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } },
      aim(x, y, z) { const c = V(x, y, z), px = 2 * SH / sun.shadow.mapSize.x, r = V(0, 1, 0).cross(SUN).normalize(), u = SUN.clone().cross(r); c.addScaledVector(r, -(c.dot(r) % px)).addScaledVector(u, -(c.dot(u) % px)); sun.target.position.copy(c); sun.position.copy(c).addScaledVector(SUN, 210); },
      update(dt, camera, A) { // A = partie en cours
        time.value += dt; const t = time.value, P = A.puzzle; far.position.copy(camera.position); if (grass) grass.u.C.value.set(A.p.x, A.p.y, A.p.z);
        fireL.intensity = 3 + Math.sin(t * 11) * 0.5 + Math.sin(t * 23) * 0.35; I.isles.forEach((s, i) => { if (s.mv) isles[i].position.set(s.x, s.y1, s.z); });
        runes.forEach((m, i) => { const w = P.lit === i ? 5 : P.state === 'won' ? 2.2 : 0.5; m.emissiveIntensity += (w - m.emissiveIntensity) * Math.min(1, dt * 12); });
        for (const o of hearts) { const got = A.q.hearts[o.h.id], free = HO.heartFree(A, o.h.id); o.g.visible = !got && free || !got && o.h.id === 'poste'; o.l.visible = !got; o.g.position.y = o.h.y + Math.sin(t * 1.6) * 0.12; o.g.rotation.y = t; o.g.userData.r.rotation.set(t * 0.9, t * 0.6, 0);
          if (got && A.q.placed) { const i = hearts.indexOf(o), a = t * 0.6 + i * 2.094; o.g.visible = true; o.g.position.set(I.shrine.x + Math.cos(a) * 0.8, I.shrine.y1 + 1 + Math.sin(t * 2 + i) * 0.1, I.shrine.z + Math.sin(a) * 0.8); o.g.scale.setScalar(0.6); } else o.g.scale.setScalar(1); }
        shield.visible = !HO.heartFree(A, 'poste') && !A.q.hearts.poste; glowRing.material.emissiveIntensity = A.q.boss ? 4 : A.q.placed ? 1 : 0.15; const vo = veil.material.uniforms.o; vo.value += ((A.q.boss ? 1 : 0) - vo.value) * Math.min(1, dt); veil.visible = vo.value > 0.01; pharos.visible = A.q.boss;
        I.shards.forEach((s, i) => { const k = A.shards.has(s.id) ? 0 : 1; M.compose(V(s.x, s.y + Math.sin(t * 2 + i) * 0.1, s.z), Q.setFromEuler(E.set(0, t * 1.8 + i, 0)), V(k, k, k)); shards.setMatrixAt(i, M); }); shards.instanceMatrix.needsUpdate = true;
      },
      // Mini-carte vue du dessus
      map(ctx, w) { const im = ctx.createImageData(w, w); for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const x = (i / w - 0.5) * 250, z = (j / w - 0.5) * 250, q = (j * w + i) * 4; if (!I.inside(x, z) || Math.hypot(x, z) > 119) continue; const h = I.at(I.H, x, z), l = 0.75 + (I.at(I.H, x + 2, z + 2) - I.at(I.H, x - 2, z - 2)) * -0.09 + h * 0.012, r = I.at(I.road, x, z); let c = I.slope(x, z) > 0.85 ? [128, 110, 100] : [86, 116, 62]; if (h < I.WATER) c = [46, 118, 132]; if (r > 0.45) c = [206, 168, 112]; im.data.set([c[0] * l, c[1] * l, c[2] * l, 255], q); } ctx.putImageData(im, 0, 0); },
      dispose() { scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.isSkinnedMesh) o.skeleton.dispose(); }); if (sun.shadow.map) sun.shadow.map.dispose(); junk.forEach((x) => x.dispose()); },
    };
  };
})(window.HO);
