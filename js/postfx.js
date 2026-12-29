// Halo lumineux, lumière volumétrique, flou de vitesse et étalonnage final.
(function (HO) {
  const T3 = window.THREE;
  HO.makePost = function (renderer) {
    const cam = new T3.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new T3.Scene(), quad = new T3.Mesh(new T3.PlaneGeometry(2, 2)); quad.frustumCulled = false; sc.add(quad);
    const vs = 'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}';
    const mat = (u, f, extra) => new T3.ShaderMaterial(Object.assign({ uniforms: u, vertexShader: vs, fragmentShader: f, depthTest: false, depthWrite: false }, extra));
    const down = mat({ s: { value: null }, px: { value: new T3.Vector2() }, th: { value: 0 } }, `varying vec2 q;uniform sampler2D s;uniform vec2 px;uniform float th;
      vec3 ok(vec3 c){return vec3(c.r>0.?min(c.r,6.):0.,c.g>0.?min(c.g,6.):0.,c.b>0.?min(c.b,6.):0.);} // un pixel invalide ne doit pas s'étaler
      vec3 g(vec2 o){vec3 c=ok(texture2D(s,q+o*px).rgb);if(th>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(th,th+.7,l);}return c;}
      void main(){gl_FragColor=vec4((g(vec2(0.))*4.+g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)))/8.,1.);}`);
    const up = mat({ s: { value: null }, px: { value: new T3.Vector2() }, k: { value: 1 } }, `varying vec2 q;uniform sampler2D s;uniform vec2 px;uniform float k;
      vec3 g(float x,float y){return texture2D(s,q+vec2(x,y)*px).rgb;}
      void main(){gl_FragColor=vec4(k*(g(-1.,0.)+g(1.,0.)+g(0.,-1.)+g(0.,1.)+2.*(g(-.5,-.5)+g(.5,-.5)+g(-.5,.5)+g(.5,.5)))/12.,1.);}`, { blending: T3.AdditiveBlending, transparent: true });
    // Lumière volumétrique : on avance le long de chaque rayon et on additionne la lumière diffusée par la brume,
    // en consultant la shadow map pour que tours, arches et astéroïdes découpent de vrais faisceaux.
    const mats = (n) => Array.from({ length: n }, () => new T3.Matrix4()), cols = (n) => Array.from({ length: n }, () => new T3.Color(0, 0, 0));
    const vol = mat({ z: { value: null }, sh: { value: null }, shM: { value: new T3.Matrix4() }, shOn: { value: 0 }, inv: { value: new T3.Matrix4() }, eye: { value: new T3.Vector3() }, sunD: { value: new T3.Vector3() }, sunC: { value: new T3.Color() },
      hp: { value: new T3.Vector3() }, hd: { value: new T3.Vector3(0, 0, -1) }, arch: { value: mats(3) }, archC: { value: cols(3) }, t: { value: 0 } }, `#include <packing>
      varying vec2 q;uniform sampler2D z,sh;uniform mat4 shM,inv,arch[3];uniform vec3 archC[3],eye,sunD,sunC,hp,hd;uniform float shOn,t;
      float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
        return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
      void main(){vec4 w=inv*vec4(q*2.-1.,texture2D(z,q).r*2.-1.,1.);vec3 ray=w.xyz/w.w-eye;float len=length(ray);ray/=len;len=min(len,150.);
        float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),dt=len/float(STEPS);
        float mu=dot(ray,sunD),g=.5,phase=.3+(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)*.28;vec3 L=vec3(0.);float od=0.;
        for(int i=0;i<STEPS;i++){vec3 p=eye+ray*dt*(float(i)+jit);
          float dens=.45+1.1*n3(p*.055+vec3(t*.12,0.,t*.05));float T=exp(-od);od+=dens*dt*.0022;
          vec4 s=shM*vec4(p,1.);vec3 c=s.xyz/s.w;float edge=smoothstep(0.,.08,min(min(c.x,1.-c.x),min(c.y,1.-c.y)));
          float lit=c.z<1.&&edge>0.?step(c.z-.0008,unpackRGBAToDepth(texture2D(sh,c.xy))):.22;lit=mix(.22,lit,edge*shOn);
          vec3 add=sunC*lit*phase*.0009;
          vec3 v=p-hp;float vl=length(v),cone=smoothstep(.9,.985,dot(v,hd)/max(vl,.01));add+=vec3(.75,.86,1.)*cone*.011/(1.+vl*vl*.006);
          for(int k=0;k<3;k++){vec3 a=(arch[k]*vec4(p,1.)).xyz;float r=length(vec2(length(a.xy)-12.6,a.z))+max(0.,-a.y-1.);add+=archC[k]*.085/(1.+r*r*1.4);}
          L+=add*dens*T*dt;}
        gl_FragColor=vec4(L,exp(-od));}`, { defines: { STEPS: 20 } });
    const soft = mat({ s: { value: null }, px: { value: new T3.Vector2() } }, `varying vec2 q;uniform sampler2D s;uniform vec2 px;
      void main(){vec4 c=vec4(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=texture2D(s,q+vec2(float(x),float(y))*px*1.3);gl_FragColor=c/9.;}`);
    const fin = mat({ s: { value: null }, b: { value: null }, v: { value: null }, vOn: { value: 0 }, gi: { value: null }, giOn: { value: 0 }, z: { value: null }, nf: { value: new T3.Vector2(0.1, 6500) }, gpx: { value: new T3.Vector2() }, speed: { value: 0 }, hit: { value: 0 }, fade: { value: 1 } }, `varying vec2 q;uniform sampler2D s,b,v,gi,z;uniform float speed,hit,fade,vOn,giOn;uniform vec2 nf,gpx;
      // Lumière indirecte tracée : agrandie en respectant les contours
      vec3 bounce(vec2 u){float d=texture2D(z,u).r;if(d>=1.)return vec3(1.);float l=nf.x*nf.y/(nf.y-d*(nf.y-nf.x));vec3 a=vec3(0.);float w=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec4 t=texture2D(gi,u+vec2(float(x),float(y))*gpx*.8);float k=1./(.02+abs(t.a-l)/l);a+=t.rgb*k;w+=k;}return a/w;}
      vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){vec2 d=q-vec2(.5,.52);float r=dot(d,d);vec3 c;
        float k=speed*smoothstep(.03,.4,r)*.085+hit*.012;
        if(k>.0005){c=vec3(0.);for(int i=0;i<7;i++){float f=float(i)/6.;vec2 o=q-d*k*f;
            c+=vec3(texture2D(s,o-d*k*.25).r,texture2D(s,o).g,texture2D(s,o+d*k*.18).b);}c/=7.;}
        else c=texture2D(s,q).rgb;
        if(giOn>.5)c*=mix(vec3(1.),bounce(q),.85);
        if(vOn>.5){vec4 m=texture2D(v,q);c=c*m.a+m.rgb;}
        c+=texture2D(b,q).rgb*.5;
        c*=1.-r*.75;
        c=aces(c*1.02);
        c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
        gl_FragColor=vec4(c*fade,1.);}`);
    let main, vA, vB, lv = [], w = 0, h = 0, key = '';
    const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(sc, cam); };
    return {
      fin: fin.uniforms, vol: vol.uniforms,
      size(W, H, samples, steps, volScale) {
        const k = [W, H, samples, steps, volScale].join(); if (k === key) return;
        key = k; w = W; h = H; for (const x of [main, vA, vB]) if (x) x.dispose(); fin.uniforms.z.value = fin.uniforms.gi.value = vol.uniforms.z.value = null; // sinon l'ancien tampon serait recréé
        if (vol.defines.STEPS !== steps && steps) { vol.defines.STEPS = steps; vol.needsUpdate = true; }
        const vt = () => new T3.WebGLRenderTarget(Math.max(2, Math.round(W * volScale)), Math.max(2, Math.round(H * volScale)), { type: T3.HalfFloatType, depthBuffer: false }); vA = steps ? vt() : null; vB = steps ? vt() : null; fin.uniforms.vOn.value = steps ? 1 : 0; lv.forEach((x) => x.dispose());
        main = new T3.WebGLRenderTarget(W, H, { type: T3.HalfFloatType, samples, depthTexture: new T3.DepthTexture(W, H, T3.UnsignedIntType) });
        lv = []; for (let i = 0; i < 5; i++) { W = Math.max(2, W >> 1); H = Math.max(2, H >> 1); lv.push(new T3.WebGLRenderTarget(W, H, { type: T3.HalfFloatType, depthBuffer: false })); }
      },
      render(scene, camera, sun, rt) {
        renderer.autoClear = true; renderer.setRenderTarget(main); renderer.render(scene, camera);
        const g = rt && rt.run(main.depthTexture, camera); fin.uniforms.giOn.value = g ? 1 : 0; if (g) { fin.uniforms.gi.value = g; fin.uniforms.z.value = main.depthTexture; fin.uniforms.gpx.value.set(1 / g.image.width, 1 / g.image.height); fin.uniforms.nf.value.set(camera.near, camera.far); }
        if (vA) {
          const u = vol.uniforms, map = sun.castShadow && sun.shadow.map; u.z.value = main.depthTexture; u.sh.value = map ? map.texture : null; u.shOn.value = map ? 1 : 0; u.shM.value.copy(sun.shadow.matrix);
          u.inv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); u.eye.value.copy(camera.position); pass(vol, vA);
          soft.uniforms.s.value = vA.texture; soft.uniforms.px.value.set(1 / vA.width, 1 / vA.height); pass(soft, vB); fin.uniforms.v.value = vB.texture;
        }
        let src = main;
        lv.forEach((t, i) => { down.uniforms.s.value = src.texture; down.uniforms.px.value.set(1 / src.width, 1 / src.height); down.uniforms.th.value = i ? 0 : 0.85; pass(down, t); src = t; });
        renderer.autoClear = false;
        for (let i = lv.length - 1; i > 0; i--) { up.uniforms.s.value = lv[i].texture; up.uniforms.px.value.set(1 / lv[i].width, 1 / lv[i].height); up.uniforms.k.value = 0.85; pass(up, lv[i - 1]); }
        fin.uniforms.s.value = main.texture; fin.uniforms.b.value = lv[0].texture; pass(fin, null);
        renderer.autoClear = true;
      },
    };
  };
})(window.HO);
