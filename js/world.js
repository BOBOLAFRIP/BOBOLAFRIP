// Décor : ciel, planète ou trou noir, route, barrières, arches, tours, astéroïdes.
(function (HO) {
  const T3 = window.THREE;
  const V = (a) => new T3.Vector3(a[0], a[1], a[2]);
  const col = (c) => new T3.Color(c);
  const rng = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  const NOISE = `
    float sq(float x){return x*x;}
    float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
      return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
    float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}`;
  const FOG = `uniform vec3 fogC;uniform float fogD;
    vec3 foggy(vec3 c,float dist){float f=exp(-dist*dist*fogD*fogD);return mix(fogC,c,f);}`;

  function skyMaterial(def, bands) {
    return new T3.ShaderMaterial({
      side: T3.BackSide, depthWrite: false,
      uniforms: { deep: { value: col(def.deep) }, c1: { value: col(def.cloud) }, c2: { value: col(def.cloud2) }, a: { value: col(def.a) }, b: { value: col(def.b) }, bands: { value: bands } },
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 deep,c1,c2,a,b;uniform float bands;${NOISE}
        void main(){vec3 n=normalize(d);
          vec3 w=n*2.2+vec3(fbm(n*2.+3.),fbm(n*2.+9.),fbm(n*2.+17.))*1.6;
          float f=fbm(w*1.3),g=fbm(w*2.4+20.);
          float belt=exp(-sq((n.y-.18-.25*n.x)*2.3));
          vec3 c=deep;
          c+=c1*pow(smoothstep(.32,.85,f),1.5)*(.35+1.5*belt);
          c+=c2*pow(smoothstep(.48,.9,g*f*1.9),2.)*belt*1.7;
          c*=mix(.55,1.,smoothstep(.2,.6,fbm(w*3.+40.)));
          if(bands>.5){ // lumières de studio, visibles seulement dans les reflets
            c+=a*3.*smoothstep(.06,.0,abs(n.y-.32))*smoothstep(-.1,.7,n.x);
            c+=b*3.*smoothstep(.06,.0,abs(n.y-.26))*smoothstep(-.1,.7,-n.x);
            c+=vec3(1.)*2.2*smoothstep(.12,.0,abs(n.y-.82));
          }
          gl_FragColor=vec4(c,1.);}`,
    });
  }

  function bake(renderer, def, bands, size, extra) {
    const rt = new T3.WebGLCubeRenderTarget(size, { type: T3.HalfFloatType, generateMipmaps: !!bands, minFilter: bands ? T3.LinearMipmapLinearFilter : T3.LinearFilter });
    const cam = new T3.CubeCamera(0.1, 6500, rt), sc = new T3.Scene(), geo = new T3.BoxGeometry(10, 10, 10), mat = skyMaterial(def, bands);
    const box = new T3.Mesh(geo, mat); box.renderOrder = -10; sc.add(box); if (extra) sc.add(extra);
    cam.update(renderer, sc);
    geo.dispose(); mat.dispose();
    return rt;
  }

  // Bande le long de la piste. prof = points [écart, hauteur, u] ; keep(i) permet de n'en garder que des morceaux
  function ribbon(track, prof, normalUp, keep) {
    const n = track.N, m = prof.length, pos = [], uv = [], nor = [], sid = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const q = i % n, c = track.C[q], r = track.R[q], u = track.U[q];
      for (const p of prof) {
        pos.push(c[0] + r[0] * p[0] + u[0] * p[1], c[1] + r[1] * p[0] + u[1] * p[1], c[2] + r[2] * p[0] + u[2] * p[1]);
        uv.push(p[2] === undefined ? p[0] : p[2], i * track.step);
        if (normalUp) { nor.push(u[0], u[1], u[2]); sid.push(r[0], r[1], r[2]); }
      }
      if (i < n && (!keep || keep(i))) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    }
    const g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2));
    if (normalUp) { g.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3)); g.setAttribute('side', new T3.Float32BufferAttribute(sid, 3)); }
    g.setIndex(idx);
    if (!normalUp) g.computeVertexNormals();
    return g;
  }

  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T3.CanvasTexture(c); t.encoding = T3.sRGBEncoding; t.anisotropy = 4;
    return t;
  }

  HO.basis = function (f, m) { // x = droite, y = haut, z = vers l'arrière
    return m.makeBasis(V(f.r), V(f.u), V(f.t).negate()).setPosition(f.c[0], f.c[1], f.c[2]);
  };

  HO.buildWorld = function (renderer, track, mirror) {
    const def = track.def, scene = new T3.Scene(), junk = [], rand = rng(def.id.length * 7919 + 13);
    const add = (o) => { scene.add(o); return o; };
    const bg = bake(renderer, def, 0, 1024); junk.push(bg); scene.background = bg.texture;
    const solid = (o) => { o.castShadow = o.receiveShadow = true; return add(o); }, mainOnly = (o) => { o.layers.set(HO.ONLY_MAIN); return o; };
    const canvas = (w, h, draw) => { const t = canvasTex(w, h, draw); junk.push(t); return t; };
    const glowing = (color, k, o) => new T3.MeshStandardMaterial(Object.assign({ color: '#000', emissive: color, emissiveIntensity: k, roughness: 0.4 }, o));

    const fogC = col(def.ground).multiplyScalar(0.75), fogD = 0.00125;
    scene.fog = new T3.FogExp2(fogC, fogD);
    const A = col(def.a), B = col(def.b), time = { value: 0 };
    const sunDir = new T3.Vector3(def.sky === 'belt' ? -0.6 : 0.5, 0.42, -0.75).normalize();
    const sun = add(new T3.DirectionalLight(col(def.planet[2]).lerp(col('#ffffff'), 0.15), 1.5)); add(sun.target);
    // Ombres : la zone couverte suit la voiture
    const SH = 95; Object.assign(sun.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 1, far: 1000 }); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.05;
    const head = add(new T3.SpotLight('#dbe9ff', 5, 95, 0.52, 0.8, 1)); add(head.target);
    const jet = add(new T3.PointLight('#4d9dff', 0, 16, 1.6));
    add(new T3.HemisphereLight(A.clone().lerp(col('#ffffff'), 0.5), B, 0.12));
    const fogU = { fogC: { value: fogC }, fogD: { value: fogD } };

    // ---- Route : asphalte mouillé (relief, rugosité, flaques) avec reflet planaire
    const W = track.W, gnd = col(def.ground);
    const road = HO.patch(new T3.MeshStandardMaterial(HO.pbr('asphalt', { color: gnd.clone().multiplyScalar(0.5).addScalar(0.045), metalness: 0, metalnessMap: null, normalScale: new T3.Vector2(0.9, 0.9), envMapIntensity: 0.55 })), 'road', {
      uniforms: Object.assign({ kA: { value: A }, kB: { value: B }, kT: time, kW: { value: W }, kL: { value: track.L } }, mirror.uniforms),
      vPars: 'attribute vec3 side;varying vec2 vR;varying vec3 vWP,vSide;',
      vert: { uv_vertex: '@\n vR=uv;vWP=position;vSide=mat3(viewMatrix)*side;' },
      fPars: `varying vec2 vR;varying vec3 vWP,vSide;uniform vec3 kA,kB,mirrorP,mirrorN;uniform float kT,kW,kL,mirrorOn;uniform mat4 mirrorM;uniform sampler2D mirror;${NOISE}
        float ln(float x,float w){float f=fwidth(x);return (1.-smoothstep(w,w+f*1.2,abs(x)))*min(1.,w*2./max(f,1e-4)+.15);}`,
      frag: {
        map_fragment: `float rd=vR.x,rs=vR.y,re=kW-abs(rd);
          vec3 wq=vec3(rd*.17,rs*.075,3.);float wn=n3(wq)*.55+n3(wq*2.3)*.3+n3(wq*5.1)*.15;
          float puddle=smoothstep(.5,.62,wn)*smoothstep(0.,1.2,re);
          float pulse=.55+1.6*pow(fract(rs/72.-kT*.9),10.);
          float paint=step(.55,fract(rs/9.))*(ln(rd-kW/3.,.1)+ln(rd+kW/3.,.1));
          diffuseColor.rgb*=.75+.5*n3(vec3(rd*.4,rs*.12,9.));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.68,.72),clamp(paint,0.,1.)*.85);
          bool start=rs<4.||rs>kL-1e-3;if(start)diffuseColor.rgb=vec3(mod(floor((rd+kW)/1.1)+floor(rs),2.)*.72+.02);`,
        roughnessmap_fragment: '@\n roughnessFactor=mix(roughnessFactor*.62,.05,puddle);',
        normal_fragment_maps: '@\n normal=normalize(mix(normal,geometryNormal,puddle*.94));',
        emissivemap_fragment: '@\n totalEmissiveRadiance+=(rd<0.?kA:kB)*ln(re-.42,.13)*2.4*pulse;',
        lights_fragment_end: `@
          reflectedLight.directSpecular=reflectedLight.directSpecular/(1.+reflectedLight.directSpecular*1.4)*.8; // le soleil brille sans brûler l'image
          { // les rampes de néon éclairent l'asphalte et accrochent son relief
            float dl=kW+.3+rd,dr=kW+.3-rd;vec3 sd=normalize(vSide);
            vec3 Ll=normalize(-sd*dl+geometryNormal*.95),Lr=normalize(sd*dr+geometryNormal*.95);
            reflectedLight.directDiffuse+=diffuseColor.rgb*pulse*7.*(kA*saturate(dot(normal,Ll))/(dl*.8+.35)+kB*saturate(dot(normal,Lr))/(dr*.8+.35));
          }
          if(mirrorOn>.5){
            float dist=length(vViewPosition),hgt=dot(vWP-mirrorP,mirrorN);
            float w=smoothstep(170.,60.,dist)*exp(-hgt*hgt*.1);
            vec4 m=mirrorM*vec4(vWP,1.);vec2 uvm=m.xy/m.w+(normal-geometryNormal).xy*vec2(.10,.2)*min(1.,9./dist);
            float lod=roughnessFactor*4.5,sm=roughnessFactor*.05;vec3 mc=vec3(0.);
            for(int i=-2;i<=2;i++)mc+=textureLod(mirror,clamp(uvm+vec2(0.,float(i)*sm),.002,.998),lod).rgb*.2;
            float fr=mix(.09,1.,pow(1.-saturate(dot(geometryNormal,geometry.viewDir)),3.5))*(1.-.55*roughnessFactor);
            reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,min(mc,vec3(8.))*fr,w);
          }`,
      },
    });
    const roadMesh = mainOnly(add(new T3.Mesh(ribbon(track, [[-W, 0], [-W / 2, 0], [0, 0], [W / 2, 0], [W, 0]], true), road))); roadMesh.frustumCulled = false; roadMesh.receiveShadow = true;
    const slab = new T3.MeshStandardMaterial(HO.pbr('panel', { color: gnd.clone().lerp(col('#8fa0b8'), 0.45), side: T3.DoubleSide }));
    mainOnly(solid(new T3.Mesh(ribbon(track, [[W, 0], [W + 0.5, 0], [W + 0.5, -0.7], [W * 0.45, -2.6], [-W * 0.45, -2.6], [-W - 0.5, -0.7], [-W - 0.5, 0], [-W, 0]]), slab)));

    // ---- Clôtures grillagées à l'extérieur des virages : la transparence vient d'une alpha map, l'ombre aussi
    const wire = HO.meshAlpha(); wire.repeat.set(0.7, 0.7);
    const fenceM = new T3.MeshStandardMaterial({ color: '#aab4c4', metalness: 0.9, roughness: 0.35, alphaMap: wire, alphaTest: 0.32, side: T3.DoubleSide });
    for (const side of [-1, 1]) {
      const near = (i) => { for (let j = -8; j <= 8; j += 4) if (track.K[HO.mod(i + j, track.N)] * -side > 0.007) return true; return false; };
      solid(new T3.Mesh(ribbon(track, [[side * (W + 0.45), 0.9, 0], [side * (W + 0.6), 3, 2.1], [side * (W + 0.2), 4.3, 3.45]], false, near), fenceM));
      add(new T3.Mesh(ribbon(track, [[side * (W + 0.2), 4.26], [side * (W + 0.2), 4.4]], false, near), glowing(side < 0 ? A : B, 1.6, { side: T3.DoubleSide })));
    }

    // ---- Barrières de verre au sommet lumineux
    for (const side of [-1, 1]) {
      const m = new T3.ShaderMaterial({
        transparent: true, depthWrite: false, side: T3.DoubleSide,
        uniforms: Object.assign({ c: { value: side < 0 ? A : B }, t: time }, fogU),
        vertexShader: 'varying vec2 q;varying float z;void main(){q=uv;vec4 p=modelViewMatrix*vec4(position,1.);z=-p.z;gl_Position=projectionMatrix*p;}',
        fragmentShader: `varying vec2 q;varying float z;uniform vec3 c;uniform float t;uniform vec3 fogC;uniform float fogD;
          void main(){float top=smoothstep(.86,.9,q.x),low=1.-smoothstep(.0,.06,q.x),post=step(.965,fract(q.y/6.));
            float pulse=.6+1.4*pow(fract(q.y/72.-t*.9),10.);
            float al=max(max(top,low*.7),max(post*.5,.05+.1*q.x));
            float f=exp(-z*z*fogD*fogD);
            gl_FragColor=vec4(mix(fogC,c*(top*2.1*pulse+low+.55),f),al*mix(.25,1.,f));}`,
      });
      add(new T3.Mesh(ribbon(track, [[side * (W + 0.25), 0, 0], [side * (W + 0.32), 1.05, 1]]), m)).renderOrder = 2;
      add(new T3.Mesh(ribbon(track, [[side * (W + 0.52), -0.25], [side * (W + 0.52), -0.5]]), glowing(side < 0 ? A : B, 1.2, { side: T3.DoubleSide })));
    }

    // ---- Accélérateurs
    const padMat = new T3.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T3.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: { t: time, c: { value: col('#ffffff').lerp(A, 0.6) } },
      vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 q;uniform float t;uniform vec3 c;void main(){float x=abs(q.x-.5)*2.;
        float k=fract(q.y*3.+x*.8-t*2.4);float ch=smoothstep(.45,.55,k)*(1.-smoothstep(.9,1.,k));
        float edge=smoothstep(.9,.94,x);gl_FragColor=vec4(c*(ch*1.7*(1.-edge)+edge*1.4+.12),1.);}`,
    });
    const padGeo = new T3.PlaneGeometry(4.6, 9).rotateX(-Math.PI / 2);
    for (const p of track.pads) {
      const f = track.frame(p.s + 4.5), m = mainOnly(add(new T3.Mesh(padGeo, padMat)));
      f.c = track.point(p.s + 4.5, p.d, 0.04); m.matrixAutoUpdate = false; HO.basis(f, m.matrix); m.renderOrder = 1;
    }

    // ---- Arches, dont un tunnel serré
    const archAt = [[0, 1]];
    for (let s = 190; s < track.L - 80; s += 210) archAt.push([s, archAt.length % 2]);
    const tun = track.pads[Math.floor(track.pads.length / 2)].s;
    for (let i = 0; i < 16; i++) archAt.push([tun + i * 9, i % 2]);
    const M = new T3.Matrix4(), S = new T3.Matrix4();
    const shell = solid(new T3.InstancedMesh(new T3.TorusGeometry(W + 2.3, 0.62, 8, 36, Math.PI), new T3.MeshStandardMaterial(HO.pbr('panel', { color: slab.color, side: T3.DoubleSide })), archAt.length)); shell.frustumCulled = false;
    const tubeG = new T3.TorusGeometry(W + 1.62, 0.13, 6, 44, Math.PI), arches = [], tubes = [A, B].map((c) => { const t = add(new T3.InstancedMesh(tubeG, glowing(c, 2.4), archAt.length)); t.count = 0; t.frustumCulled = false; return t; });
    archAt.forEach(([s, w], i) => {
      HO.basis(track.frame(s), M); M.multiply(S.makeTranslation(0, -0.6, 0));
      shell.setMatrixAt(i, M); tubes[w].setMatrixAt(tubes[w].count++, M);
      arches.push({ s, inv: M.clone().invert(), c: (w ? B : A) }); // pour la lumière volumétrique
    });

    // ---- Flèches dans les virages serrés : émissif + alpha map
    const chevrons = (bg, line, scan) => canvas(256, 192, (g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h); g.lineWidth = 26; g.strokeStyle = line; g.lineJoin = 'miter';
      for (const x of [58, 138]) { g.beginPath(); g.moveTo(x, 34); g.lineTo(x + 60, h / 2); g.lineTo(x, h - 34); g.stroke(); }
      g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
      if (scan) { g.fillStyle = 'rgba(0,0,0,.35)'; for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 2); }
    });
    const spots = [];
    for (let s = 0; s < track.L; s += 13) { const k = track.curv(s); if (Math.abs(k) > 0.0088) spots.push([s, Math.sign(k)]); }
    const signs = add(new T3.InstancedMesh(new T3.PlaneGeometry(4, 3), glowing(B, 1.9, { emissiveMap: chevrons('#0b0b0b', '#fff'), alphaMap: chevrons('#777', '#fff', true), transparent: true, side: T3.DoubleSide }), Math.max(1, spots.length)));
    spots.forEach(([s, w], i) => {
      const f = track.frame(s); f.c = track.point(s, -w * (W + 1.8), 2.9);
      HO.basis(f, M); M.multiply(S.makeRotationY(w * 0.45)).multiply(S.makeScale(w, 1, 1)); signs.setMatrixAt(i, M);
    });
    signs.count = spots.length; signs.frustumCulled = false;

    // ---- Distance libre jusqu'à la route
    const free = (x, y, z, r) => {
      for (let i = 0; i < track.N; i += 4) { const c = track.C[i]; if (Math.hypot(c[0] - x, (c[1] - y) * 0.8, c[2] - z) < r) return false; }
      return true;
    };

    // ---- Tours de la station
    const nT = { planet: 260, belt: 90, hole: 170 }[def.sky], towers = solid(new T3.InstancedMesh(new T3.BoxGeometry(1, 1, 1), HO.patch(new T3.MeshStandardMaterial(HO.pbr('facade', { color: gnd.clone().lerp(col('#a9b4c6'), 0.3), normalScale: new T3.Vector2(1.4, 1.4) })), 'tower', {
      uniforms: { kA: { value: A }, kB: { value: B } },
      vPars: 'varying vec3 vLp;varying vec2 vId;varying float vTop;',
      vert: { uv_vertex: `vec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vLp=position*sc;vLp.y-=sc.y*.5;vId=floor(instanceMatrix[3].xz);vTop=abs(normal.y);vUv=(vTop>.5?vLp.xz:abs(normal.x)>.5?vLp.zy:vLp.xy)/vec2(2.6,3.4);` },
      fPars: 'varying vec3 vLp;varying vec2 vId;varying float vTop;uniform vec3 kA,kB;float hw(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}',
      frag: {
        normal_fragment_maps: 'if(vTop<.5){\n@\n}',
        emissivemap_fragment: `float kk=hw(vId);vec2 wc=floor(vUv),wf=fract(vUv);vec3 neon=mix(kB,kA,step(.5,kk));
          if(vTop<.5){float on=step(.66,hw(wc+vId));vec2 e=smoothstep(vec2(.15,.21),vec2(.2,.26),wf)*smoothstep(vec2(.85,.79),vec2(.8,.74),wf);
            float lod=clamp(1.3-fwidth(vUv.y)*1.6,0.,1.);vec3 lit=mix(mix(kA,kB,step(.5,kk)),vec3(1.,.82,.55),step(.45,hw(wc.yy+kk)));
            float room=.55+.45*wf.y;totalEmissiveRadiance+=lit*mix(.1,on*e.x*e.y*room*(.5+1.1*hw(wc+3.)),lod)+neon*smoothstep(-1.2,-.9,vLp.y)*1.9;}
          else totalEmissiveRadiance+=neon*.12;`,
        output_fragment: 'outgoingLight*=smoothstep(-150.,-20.,vLp.y);\n@',
      },
    }), nT)); towers.instanceMatrix.setUsage(T3.StaticDrawUsage);
    let placed = 0;
    for (let tries = 0; placed < nT && tries < 6000; tries++) {
      const s = rand() * track.L, d = (rand() < 0.5 ? -1 : 1) * (30 + Math.pow(rand(), 1.6) * 230), c = track.point(s, d, 0);
      const w = 9 + rand() * 20, l = 9 + rand() * 20, top = c[1] - 25 + rand() * 95, h = 170;
      if (!free(c[0], Math.min(top, c[1]), c[2], W + 7 + Math.hypot(w, l) / 2)) continue;
      let under = true; // une tour ne doit pas traverser une route plus haute
      for (let i = 0; i < track.N; i += 4) { const q = track.C[i]; if (Math.hypot(q[0] - c[0], q[2] - c[2]) < W + 5 + Math.hypot(w, l) / 2) { under = false; break; } }
      if (!under) continue;
      const a = Math.atan2(track.frame(s).t[0], track.frame(s).t[2]);
      M.makeRotationY(a).scale(new T3.Vector3(w, h, l)).setPosition(c[0], top - h / 2, c[2]);
      towers.setMatrixAt(placed++, M);
    }
    towers.count = placed; towers.frustumCulled = false;

    // ---- Astéroïdes
    const nA = { planet: 60, belt: 420, hole: 240 }[def.sky];
    const rockMat = new T3.MeshStandardMaterial(HO.pbr('rock', { color: def.sky === 'belt' ? '#9a6f78' : '#767d99', normalScale: new T3.Vector2(1.5, 1.5) }));
    for (let g = 0; g < 3; g++) {
      const geo = new T3.IcosahedronGeometry(1, 3), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const k = 0.78 + 0.22 * Math.sin(x * 3.1 + g * 2) * Math.cos(y * 2.7 + g) + 0.16 * Math.sin(z * 5.3 + x * 4 + g * 5);
        p.setXYZ(i, x * k * (1 + g * 0.18), y * k * 0.8, z * k);
      }
      HO.smooth(geo, 0.4);
      const im = solid(new T3.InstancedMesh(geo, rockMat, nA / 3)); let k = 0;
      const e = new T3.Euler(), q = new T3.Quaternion();
      for (let tries = 0; k < nA / 3 && tries < 3000; tries++) {
        const s = rand() * track.L, d = (rand() < 0.5 ? -1 : 1) * (20 + Math.pow(rand(), 1.5) * 330), r = 1.5 + Math.pow(rand(), 4) * 34;
        const c = track.point(s, d, 0); c[1] += (rand() - 0.42) * 150;
        if (!free(c[0], c[1], c[2], W + 8 + r * 1.5)) continue;
        q.setFromEuler(e.set(rand() * 6, rand() * 6, rand() * 6));
        im.setMatrixAt(k++, M.compose(V(c), q, new T3.Vector3(r, r, r)));
      }
      im.count = k; im.frustumCulled = false;
    }

    // ---- Panneaux holographiques
    ['HORS ORBITE', 'NITRO +', 'KESSLER PNEUS', 'STATION 9', 'VIDE & FILS', 'GARAGE IO'].forEach((txt, i, all) => {
      let s = (i + 0.45) * track.L / all.length, side = i % 2 ? 1 : -1;
      const f = track.frame(s); f.c = track.point(s, side * (W + 13), 10);
      if (!free(f.c[0], f.c[1], f.c[2], W + 10)) return;
      const face = (bg, scan) => canvas(1024, 320, (g, w, h) => {
        g.fillStyle = bg; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#fff'; g.lineWidth = 10; g.strokeRect(12, 12, w - 24, h - 24);
        g.font = 'italic 700 150px Kanit, "Arial Narrow", sans-serif'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(txt, w / 2, h / 2 + 10, w - 90);
        if (scan) { g.fillStyle = 'rgba(0,0,0,.4)'; for (let y = 0; y < h; y += 8) g.fillRect(0, y, w, 3); }
      });
      const m = add(new T3.Mesh(new T3.PlaneGeometry(22, 6.9), glowing(i % 2 ? B : A, 1.7, { emissiveMap: face('#161616'), alphaMap: face('#444', true), transparent: true, side: T3.DoubleSide, depthWrite: false })));
      m.matrixAutoUpdate = false; HO.basis(f, m.matrix); m.matrix.multiply(S.makeRotationY(-side * 0.5));
    });

    // ---- Astre lointain, il suit la caméra
    const far = add(new T3.Group());
    const dirP = new T3.Vector3(...{ planet: [0.35, 0.17, -0.9], belt: [-0.55, 0.3, -0.75], hole: [0.12, 0.3, -0.95] }[def.sky]).normalize();
    const [p1, p2, p3] = def.planet.map(col);
    if (def.sky === 'hole') {
      const m = new T3.Mesh(new T3.PlaneGeometry(4200, 4200), new T3.ShaderMaterial({
        transparent: true, premultipliedAlpha: true, depthWrite: false, uniforms: { t: time, p1: { value: p1 }, p2: { value: p2 } },
        vertexShader: 'varying vec2 q;void main(){q=(uv-.5)*2.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec2 q;uniform float t;uniform vec3 p1,p2;${NOISE}
          vec3 disc(vec2 p,float squash,float inner){vec2 e=vec2(p.x,p.y/squash);float r=length(e),an=atan(e.y,e.x);
            float ring=smoothstep(inner,inner+.05,r)*(1.-smoothstep(inner+.12,.95,r));
            float n=.35+1.1*fbm(vec3(r*16.,sin(an)*1.6,cos(an)*1.6+t*.12)+r*4.);
            float dop=1.+.65*(-e.x/max(r,.01));
            return mix(p2,mix(p1,vec3(1.),.35),smoothstep(.62,inner,r))*ring*n*dop*2.4/(1.+r*2.);}
          void main(){float a=.32;vec2 p=mat2(cos(a),-sin(a),sin(a),cos(a))*q;float r=length(p);
            float hole=1.-smoothstep(.245,.255,r);
            vec3 c=mix(p1,vec3(1.),.4)*2.6*exp(-sq((r-.275)*62.));      // anneau de photons
            c+=p1*1.1*exp(-sq((r-.33)*17.))*(.4+.6*smoothstep(-.3,.3,p.y)); // disque courbé par la gravité
            c+=p2*.28*exp(-r*4.)*(1.-hole);
            vec3 d=disc(p,.17,.34);
            c=mix(c,vec3(0.),hole);
            float front=smoothstep(.02,-.02,p.y);
            c+=d*mix(1.-hole,1.,front);
            c*=1.-smoothstep(.8,1.,r);
            gl_FragColor=vec4(c,max(hole,clamp(max(d.r,c.r)*.6,0.,.9)*(1.-smoothstep(.8,1.,r))));}`,
      }));
      m.position.copy(dirP).multiplyScalar(3600); m.lookAt(0, 0, 0); m.renderOrder = -5; far.add(m);
    } else {
      const R = def.sky === 'planet' ? 1050 : 620, g = new T3.Group();
      g.add(new T3.Mesh(new T3.SphereGeometry(R, 64, 48), new T3.ShaderMaterial({
        uniforms: { p1: { value: p1 }, p2: { value: p2 }, p3: { value: p3 }, l: { value: new T3.Vector3(def.sky === 'belt' ? 0.9 : -0.85, 0.35, 0.5).normalize() }, air: { value: A } },
        vertexShader: 'varying vec3 n,o,v;void main(){o=normalize(position);n=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);v=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}',
        fragmentShader: `varying vec3 n,o,v;uniform vec3 p1,p2,p3,l,air;${NOISE}
          void main(){float w=fbm(o*vec3(2.,5.,2.)+3.);float b=sin((o.y+w*.22)*19.)*.5+.5;
            vec3 c=mix(p2,p1,b);c=mix(c,p3,smoothstep(.62,.95,fbm(o*vec3(4.,16.,4.)+w*2.))*.7);
            float d=smoothstep(-.15,.9,dot(n,l)),rim=pow(clamp(1.-dot(n,v),0.,1.),3.);
            gl_FragColor=vec4(c*(d*.95+.015)+air*rim*(d*.9+.12),1.);}`,
      })));
      const ring = new T3.Mesh(new T3.RingGeometry(R * 1.3, R * 2.15, 128, 1), new T3.ShaderMaterial({
        transparent: true, side: T3.DoubleSide, depthWrite: false, uniforms: { p1: { value: p1 }, p3: { value: p3 }, R: { value: R } },
        vertexShader: 'varying vec3 o;void main(){o=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec3 o;uniform vec3 p1,p3;uniform float R;${NOISE}
          void main(){float r=(length(o)/R-1.3)/.85;float n=n3(vec3(r*46.,1.,1.))*.6+n3(vec3(r*130.,4.,1.))*.4;
            float a=smoothstep(0.,.06,r)*(1.-smoothstep(.86,1.,r))*(n*.95)*(1.-.85*smoothstep(.03,.0,abs(r-.62)));
            gl_FragColor=vec4(mix(p1,p3,n)*.8,a*.85);}`,
      }));
      ring.rotation.set(1.22, 0.32, 0); g.add(ring);
      g.position.copy(dirP).multiplyScalar(3700); g.rotation.z = 0.2; far.add(g);
    }
    const sp = [], sc = [];
    for (let i = 0; i < 2600; i++) {
      const z = rand() * 2 - 1, a = rand() * 6.283, r = Math.sqrt(1 - z * z) * 4600, b = 0.25 + Math.pow(rand(), 5) * 2.4;
      sp.push(Math.cos(a) * r, z * 4600, Math.sin(a) * r);
      const c = col(rand() < 0.2 ? def.planet[0] : rand() < 0.3 ? '#a8c8ff' : '#ffffff'); sc.push(c.r * b, c.g * b, c.b * b);
    }
    const sg = new T3.BufferGeometry();
    sg.setAttribute('position', new T3.Float32BufferAttribute(sp, 3)); sg.setAttribute('color', new T3.Float32BufferAttribute(sc, 3));
    far.add(new T3.Points(sg, new T3.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, fog: false, transparent: true, depthWrite: false, blending: T3.AdditiveBlending })));

    // ---- Éclairage par image : ciel, planète et lumières de studio sont filmés puis préfiltrés selon la rugosité
    const envCube = bake(renderer, def, 1, 256, far), pm = new T3.PMREMGenerator(renderer), env = pm.fromCubemap(envCube.texture);
    pm.dispose(); junk.push(envCube, env); scene.environment = env.texture; add(far);

    // ---- Poussières étirées par la vitesse
    const nd = 300, dp = [], de = [];
    for (let i = 0; i < nd; i++) { const p = [rand() * 90, rand() * 44, rand() * 90]; dp.push(...p, ...p); de.push(0, 1); }
    const dg = new T3.BufferGeometry();
    dg.setAttribute('position', new T3.Float32BufferAttribute(dp, 3)); dg.setAttribute('end', new T3.Float32BufferAttribute(de, 1));
    const dust = mainOnly(add(new T3.LineSegments(dg, new T3.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T3.AdditiveBlending, uniforms: { vel: { value: new T3.Vector3() }, c: { value: A.clone().lerp(col('#fff'), 0.6) }, o: { value: 0 } },
      vertexShader: `attribute float end;uniform vec3 vel;varying float f;void main(){vec3 B=vec3(90.,44.,90.);vec3 p=mod(position-cameraPosition,B)-B*.5;
        f=(1.-end)*smoothstep(45.,25.,length(p))*smoothstep(3.,9.,length(p));p-=vel*end*.035;gl_Position=projectionMatrix*viewMatrix*vec4(p+cameraPosition,1.);}`,
      fragmentShader: 'varying float f;uniform vec3 c;uniform float o;void main(){gl_FragColor=vec4(c*f*o,1.);}',
    }))));
    dust.frustumCulled = false;

    return {
      scene, track, sun, sunDir, head, jet, arches,
      shadows(size) { if (sun.castShadow === size > 0 && sun.shadow.mapSize.x === size) return; sun.castShadow = size > 0; if (size) { sun.shadow.mapSize.set(size, size); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } },
      // Centre la zone d'ombre, calée sur la grille de pixels pour éviter le scintillement
      aim(p, fwd) {
        const c = new T3.Vector3(p[0] + fwd[0] * 45, p[1], p[2] + fwd[2] * 45), px = 2 * SH / (sun.shadow.mapSize.x || 1024), r = new T3.Vector3(0, 1, 0).cross(sunDir).normalize(), u = sunDir.clone().cross(r);
        c.addScaledVector(r, -(c.dot(r) % px)).addScaledVector(u, -(c.dot(u) % px)); sun.target.position.copy(c); sun.position.copy(c).addScaledVector(sunDir, 480);
      },
      update(dt, camera, vel) {
        time.value += dt; far.position.copy(camera.position);
        dust.material.uniforms.vel.value.copy(vel);
        dust.material.uniforms.o.value = Math.min(1, vel.length() / 70) * 0.7;
      },
      dispose() {
        scene.traverse((o) => {
          if (o.userData.keep) return;
          if (o.geometry) o.geometry.dispose();
          if (o.material) { o.material.dispose(); }
          if (o.isInstancedMesh) o.dispose();
        });
        if (sun.shadow.map) sun.shadow.map.dispose();
        junk.forEach((x) => x.dispose());
      },
    };
  };
})(window.HO);
