// Halo lumineux, flou de vitesse et étalonnage final.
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
    const fin = mat({ s: { value: null }, b: { value: null }, speed: { value: 0 }, hit: { value: 0 }, fade: { value: 1 } }, `varying vec2 q;uniform sampler2D s,b;uniform float speed,hit,fade;
      vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){vec2 d=q-vec2(.5,.52);float r=dot(d,d);vec3 c;
        float k=speed*smoothstep(.03,.4,r)*.085+hit*.012;
        if(k>.0005){c=vec3(0.);for(int i=0;i<7;i++){float f=float(i)/6.;vec2 o=q-d*k*f;
            c+=vec3(texture2D(s,o-d*k*.25).r,texture2D(s,o).g,texture2D(s,o+d*k*.18).b);}c/=7.;}
        else c=texture2D(s,q).rgb;
        c+=texture2D(b,q).rgb*.62;
        c*=1.-r*.75;
        c=aces(c*1.02);
        c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
        gl_FragColor=vec4(c*fade,1.);}`);
    let main, lv = [], w = 0, h = 0;
    const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(sc, cam); };
    return {
      fin: fin.uniforms,
      size(W, H, samples) {
        if (W === w && H === h && main && main.samples === samples) return;
        w = W; h = H; if (main) main.dispose(); lv.forEach((x) => x.dispose());
        main = new T3.WebGLRenderTarget(W, H, { type: T3.HalfFloatType, samples });
        lv = []; for (let i = 0; i < 5; i++) { W = Math.max(2, W >> 1); H = Math.max(2, H >> 1); lv.push(new T3.WebGLRenderTarget(W, H, { type: T3.HalfFloatType, depthBuffer: false })); }
      },
      render(scene, camera) {
        renderer.autoClear = true; renderer.setRenderTarget(main); renderer.render(scene, camera);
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
