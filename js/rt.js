// Ray tracing logiciel : les rayons sont lancés dans un shader, contre un arbre de volumes (BVH)
// qui décrit l'île (relief, troncs, rochers, colonnes, cristaux) et les personnages.
// 1. Lumière indirecte : un rayon par pixel et par image, accumulé dans le temps puis lissé.
// 2. Reflets : dalles polies, cristaux, visière et eau relancent un rayon dans leur matériau.
(function (HO) {
  const T3 = window.THREE, DYN = 14;
  HO.RT_LIB = `
    #ifndef RT_LIB
    #define RT_LIB
    uniform highp sampler2D rtT;uniform sampler2D rtH;uniform samplerCube rtSky;uniform int rtN,rtBase,rtDn;uniform vec4 rtDa[${DYN}],rtDb[${DYN}];uniform vec3 rtDe[${DYN}],rtSun,rtSunC,rtAmb;uniform float rtSize,rtSkyK,rtOn;
    vec4 rtF(int i){return texelFetch(rtT,ivec2(i&255,i>>8),0);}
    vec4 rtGround(vec2 p){return texture2D(rtH,p/rtSize+.001953);}
    float rtSph(vec3 o,vec3 d,float r,out vec3 n){float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;if(h<0.)return -1.;h=sqrt(h);float t=-b-h;n=(o+d*t)/r;return t;}
    float rtBox(vec3 o,vec3 d,vec3 h,out vec3 n){vec3 m=1./d,k=abs(m)*h,a=-m*o-k,b=-m*o+k;float t=max(max(a.x,a.y),a.z),f=min(min(b.x,b.y),b.z);if(t>f||f<0.)return -1.;n=-sign(d)*step(a.yzx,a.xyz)*step(a.zxy,a.xyz);return t;}
    float rtCyl(vec3 o,vec3 d,vec2 rh,out vec3 n){float a=dot(d.xz,d.xz),b=dot(o.xz,d.xz),c=dot(o.xz,o.xz)-rh.x*rh.x,t=-1.;
      float h=b*b-a*c;if(h>0.&&a>1e-6){t=(-b-sqrt(h))/a;float y=o.y+d.y*t;if(t>0.&&abs(y)<rh.y){n=vec3(o.x+d.x*t,0.,o.z+d.z*t)/rh.x;return t;}}
      t=(-sign(d.y)*rh.y-o.y)/(abs(d.y)<1e-5?1e-5:d.y);vec2 q=o.xz+d.xz*t;if(t>0.&&dot(q,q)<rh.x*rh.x){n=vec3(0.,-sign(d.y),0.);return t;}return -1.;}
    float rtPrim(int i,vec3 ro,vec3 rd,out vec3 n){vec4 a=rtF(rtBase+i*4),b=rtF(rtBase+i*4+1);vec3 o=ro-a.xyz;n=vec3(0.,1.,0.);
      if(a.w<.5){float c=cos(b.w),s=sin(b.w);vec3 oo=o,dd=rd;oo.xz=vec2(o.x*c-o.z*s,o.x*s+o.z*c);dd.xz=vec2(rd.x*c-rd.z*s,rd.x*s+rd.z*c);float t=rtBox(oo,dd,b.xyz,n);n.xz=vec2(n.x*c+n.z*s,-n.x*s+n.z*c);return t;}
      if(a.w<1.5)return rtSph(o,rd,b.x,n);return rtCyl(o,rd,b.xy,n);}
    // Renvoie la distance (ou -1), la normale, la couleur et la lumière émise
    float rtTrace(vec3 ro,vec3 rd,float tm,out vec3 n,out vec3 al,out vec3 em){
      float best=tm;int id=-1;vec3 m;n=vec3(0.,1.,0.);al=vec3(0.);em=vec3(0.);rd+=vec3(equal(rd,vec3(0.)))*1e-5;vec3 inv=1./rd;int i=0;
      for(int k=0;k<RT_STEPS;k++){if(i>=rtN)break;vec4 a=rtF(i*2),b=rtF(i*2+1);vec3 p=(a.xyz-ro)*inv,q=(b.xyz-ro)*inv,lo=min(p,q),hi=max(p,q);float t0=max(max(lo.x,lo.y),lo.z),t1=min(min(hi.x,hi.y),hi.z);
        if(t1>=max(t0,0.)&&t0<best){if(b.w>=0.){float t=rtPrim(int(b.w),ro,rd,m);if(t>.001&&t<best){best=t;n=m;id=int(b.w);}}i++;}else i=int(a.w);}
      if(id>=0){al=rtF(rtBase+id*4+2).rgb;em=rtF(rtBase+id*4+3).rgb;}
      for(int k=0;k<${DYN};k++){if(k>=rtDn)break;float t=rtDb[k].w<.5?rtSph(ro-rtDa[k].xyz,rd,rtDa[k].w,m):rtCyl(ro-rtDa[k].xyz,rd,vec2(rtDa[k].w,rtDb[k].w),m);if(t>.001&&t<best){best=t;n=m;al=rtDb[k].rgb;em=rtDe[k];id=1000;}}
      float t=.12,pt=0.;for(int k=0;k<RT_GROUND;k++){vec3 p=ro+rd*t;if(t>best)break;float h=p.y-rtGround(p.xz).r;if(rd.y>0.&&h>30.)break;if(h<0.){t=mix(pt,t,.5);p=ro+rd*t;h=p.y-rtGround(p.xz).r;if(h>0.)t+=(t-pt)*.5;vec4 g=rtGround((ro+rd*t).xz);
          best=t;id=2000;float e=1.5;n=normalize(vec3(rtGround(p.xz-vec2(e,0.)).r-rtGround(p.xz+vec2(e,0.)).r,2.*e,rtGround(p.xz-vec2(0.,e)).r-rtGround(p.xz+vec2(0.,e)).r));al=abs(g.gba);em=vec3(0.);break;}pt=t;t+=max(.22+t*.05,h*.7);}
      return id>=0?best:-1.;}
    float rtShade(vec3 p,vec3 l){vec3 a,b,c;return rtTrace(p,l,60.,a,b,c)>0.?0.:1.;}
    vec3 rtLight(vec3 p,vec3 n,vec3 al,vec3 em){float d=max(dot(n,rtSun),0.);
      #ifdef RT_SHADOW
      if(d>0.)d*=rtShade(p+n*.03,rtSun);
      #endif
      return al*(rtSunC*d*.32+rtAmb*(.55+.45*n.y))+em;}
    vec3 rtReflect(vec3 p,vec3 d){vec3 n,al,em;float t=rtTrace(p,d,90.,n,al,em);vec3 sky=textureCube(rtSky,d).rgb*rtSkyK;return t<0.?sky:mix(sky,rtLight(p+d*t,n,al,em),exp(-t*.006));}
    #endif`;

  // ---- Arbre de volumes, parcouru sans pile grâce à un lien « suivant »
  function bvh(prims) {
    const nodes = [], order = prims.map((_, i) => i), bb = (p) => { const r = p.t === 'box' ? Math.hypot(p.h[0], p.h[2]) : p.h[0], y = p.t === 'sph' ? p.h[0] : p.h[1]; return [p.c[0] - r, p.c[1] - y, p.c[2] - r, p.c[0] + r, p.c[1] + y, p.c[2] + r]; }, B = prims.map(bb);
    (function make(a, b) {
      const m = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = a; i < b; i++) for (let k = 0; k < 3; k++) { m[k] = Math.min(m[k], B[order[i]][k]); m[k + 3] = Math.max(m[k + 3], B[order[i]][k + 3]); }
      const me = nodes.push({ m, prim: b - a === 1 ? order[a] : -1 }) - 1;
      if (b - a > 1) { const ax = m[3] - m[0] > m[5] - m[2] ? 0 : 2, part = order.slice(a, b).sort((i, j) => B[i][ax] + B[i][ax + 3] - B[j][ax] - B[j][ax + 3]); part.forEach((v, i) => { order[a + i] = v; }); const h = (a + b) >> 1; make(a, h); make(h, b); }
      nodes[me].skip = nodes.length;
    })(0, prims.length);
    return nodes;
  }

  HO.makeRT = function (renderer) {
    const dyn = (f) => Array.from({ length: DYN }, f), U = { rtT: { value: null }, rtH: { value: null }, rtSky: { value: null }, rtN: { value: 0 }, rtBase: { value: 0 }, rtDn: { value: 0 }, rtDa: { value: dyn(() => new T3.Vector4()) }, rtDb: { value: dyn(() => new T3.Vector4()) }, rtDe: { value: dyn(() => new T3.Vector3()) }, rtSun: { value: new T3.Vector3(0, 1, 0) }, rtSunC: { value: new T3.Color() }, rtAmb: { value: new T3.Color() }, rtSize: { value: 1 }, rtSkyK: { value: 1 }, rtOn: { value: 0 } };
    const cam = new T3.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new T3.Scene(), quad = new T3.Mesh(new T3.PlaneGeometry(2, 2)); quad.frustumCulled = false; sc.add(quad);
    const mat = (u, f, d) => new T3.ShaderMaterial({ depthTest: false, depthWrite: false, defines: d || {}, uniforms: Object.assign(u, U), vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: f });
    const cu = { z: { value: null }, hist: { value: null }, inv: { value: new T3.Matrix4() }, prev: { value: new T3.Matrix4() }, eye: { value: new T3.Vector3() }, prevEye: { value: new T3.Vector3() }, px: { value: new T3.Vector2() }, fr: { value: 0 }, fresh: { value: 1 } };
    // Résultat : rgb = lumière reçue / ciel dégagé (1 = rien autour), a = distance à la caméra
    const gi = mat(cu, `${HO.RT_LIB}
      varying vec2 q;uniform sampler2D z,hist;uniform mat4 inv,prev;uniform vec3 eye,prevEye;uniform vec2 px;uniform float fr,fresh;
      vec3 P(vec2 u){vec4 w=inv*vec4(u*2.-1.,texture2D(z,u).r*2.-1.,1.);return w.xyz/w.w;}
      float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      void main(){if(texture2D(z,q).r>=1.){gl_FragColor=vec4(1.,1.,1.,900.);return;}
        vec3 p=P(q);float dist=length(p-eye);if(dist>110.){gl_FragColor=vec4(1.,1.,1.,dist);return;}
        vec3 r=P(q+vec2(px.x,0.))-p,l=p-P(q-vec2(px.x,0.)),u=P(q+vec2(0.,px.y))-p,b=p-P(q-vec2(0.,px.y));
        vec3 n=normalize(cross(dot(r,r)<dot(l,l)?r:l,dot(u,u)<dot(b,b)?u:b));if(dot(n,p-eye)>0.)n=-n;
        float a=6.2831853*fract(ign(gl_FragCoord.xy)+fr*.61803399),c=fract(ign(gl_FragCoord.yx+31.7)+fr*.75487767),s=sqrt(c);
        vec3 t=normalize(abs(n.y)<.9?cross(n,vec3(0.,1.,0.)):cross(n,vec3(1.,0.,0.))),bt=cross(n,t),d=normalize(t*cos(a)*s+bt*sin(a)*s+n*sqrt(1.-c));
        vec3 hn,al,em;float h=rtTrace(p+n*(.04+dist*.003),d,16.,hn,al,em);vec3 M=vec3(1.);
        if(h>0.){vec3 lit=al*(rtSunC*max(dot(hn,rtSun),0.)*.22+rtAmb*.5)+em;M=mix(min(lit/max(dot(rtAmb,vec3(.333)),.05),vec3(6.)),vec3(1.),smoothstep(6.,16.,h));}
        vec4 k=prev*vec4(p,1.);vec2 v=k.xy/k.w*.5+.5;float w=1.;
        if(fresh<.5&&k.w>0.&&v.x>0.&&v.x<1.&&v.y>0.&&v.y<1.){vec4 o=texture2D(hist,v);float e=length(p-prevEye);if(abs(o.a-e)<.04*e+.12){w=.07;M=mix(o.rgb,M,w);}}
        if(w>.5)M=mix(vec3(.85),M,.35);
        // Borné : un seul résultat invalide resterait dans l'accumulation et s'étendrait à chaque image
        gl_FragColor=vec4(clamp(M,0.,8.),dist);}`, { RT_STEPS: 90, RT_GROUND: 9 });
    const blur = mat({ s: { value: null }, px: { value: new T3.Vector2() } }, `varying vec2 q;uniform sampler2D s;uniform vec2 px;
      void main(){vec4 c=texture2D(s,q);vec3 a=c.rgb;float w=1.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){if(x==0&&y==0)continue;vec4 t=texture2D(s,q+vec2(float(x),float(y))*px);float k=exp(-abs(t.a-c.a)/(.03*c.a+.05))*exp(-float(x*x+y*y)*.18);a+=t.rgb*k;w+=k;}gl_FragColor=vec4(a/w,c.a);}`);
    let cle = '', A, B, C1, C2, tex, keep = null, on = false, frame = 0; const vp = new T3.Matrix4();
    const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(sc, cam); };
    return {
      uniforms: U, defines: { RT_STEPS: 90, RT_GROUND: 26 }, get on() { return on; }, get texture() { return C2 && C2.texture; },
      size(w, h, scale) {
        const k = [w, h, scale].join(); if (k === cle) return; cle = k;
        for (const x of [A, B, C1, C2]) if (x) x.dispose(); A = B = C1 = C2 = null; on = scale > 0; scale = Math.min(scale, Math.sqrt(HO.BUDGET / (w * h))); U.rtOn.value = on ? 1 : 0; cu.fresh.value = 1; if (!on) return;
        const mk = () => new T3.WebGLRenderTarget(Math.max(4, Math.round(w * scale)), Math.max(4, Math.round(h * scale)), { type: T3.HalfFloatType, depthBuffer: false }); A = mk(); B = mk(); C1 = mk(); C2 = mk();
      },
      // prims : { t, c: centre, h: demi-tailles, yaw, col, emi }
      scene(prims, ground, sizeM, sky, sun, sunC, amb) {
        const nodes = bvh(prims), n = nodes.length * 2, W = 256, rows = 16, same = tex && U.rtH.value === ground, d = same ? tex.image.data : new Float32Array(W * rows * 4);
        nodes.forEach((o, i) => { d.set([o.m[0], o.m[1], o.m[2], o.skip, o.m[3], o.m[4], o.m[5], o.prim], i * 8); });
        prims.forEach((p, i) => d.set([...p.c, { box: 0, sph: 1, cyl: 2 }[p.t], ...p.h, p.yaw || 0, ...p.col, 0, ...p.emi, 0], (n + i * 4) * 4));
        keep = { d, n, prims }; if (!same) { if (tex) tex.dispose(); tex = new T3.DataTexture(d, W, rows, T3.RGBAFormat, T3.FloatType); } tex.needsUpdate = true;
        U.rtT.value = tex; U.rtH.value = ground; U.rtSky.value = sky; U.rtN.value = nodes.length; U.rtBase.value = n; U.rtSize.value = sizeM; U.rtSun.value.copy(sun); U.rtSunC.value.copy(sunC); U.rtAmb.value.copy(amb); if (!same) cu.fresh.value = 1;
      },
      // Personnages et objets mobiles : [x, y, z, rayon, demi-hauteur (0 = sphère), couleur, émission]
      moving(list) { const n = U.rtDn.value = Math.min(DYN, list.length); for (let i = 0; i < n; i++) { const o = list[i]; U.rtDa.value[i].set(o[0], o[1], o[2], o[3]); U.rtDb.value[i].set(o[5][0], o[5][1], o[5][2], o[4]); U.rtDe.value[i].set(o[6][0], o[6][1], o[6][2]); } },
      // Objet détruit : son volume disparaît des rayons
      kill(id) { if (!keep) return; let hit = false; keep.prims.forEach((p, i) => { if (p.id !== id) return; const o = (keep.n + i * 4) * 4; for (let k = 4; k < 7; k++) keep.d[o + k] = 0; hit = true; }); if (hit) tex.needsUpdate = true; },
      cut() { cu.fresh.value = 1; },
      run(depth, camera) {
        if (!on || !tex) return null; [A, B] = [B, A]; cu.z.value = depth; cu.hist.value = B.texture; cu.px.value.set(1 / A.width, 1 / A.height); cu.fr.value = frame = (frame + 1) % 1024; cu.inv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); cu.eye.value.copy(camera.position);
        pass(gi, A); cu.fresh.value = 0; cu.prev.value.copy(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); cu.prevEye.value.copy(camera.position);
        const b = blur.uniforms; b.s.value = A.texture; b.px.value.set(1 / A.width, 1 / A.height); pass(blur, C1); b.s.value = C1.texture; b.px.value.multiplyScalar(2.6); pass(blur, C2); return C2.texture;
      },
    };
  };
})(window.HO);
