// Textures 4K (4096 x 4096) peintes par la carte graphique au chargement.
// Pour chaque matière : A = couleur + rugosité, B = normale + hauteur. Tout se raccorde sur les bords.
(function (HO) {
  const T3 = window.THREE;
  const LIB = `precision highp float;precision highp int;varying vec2 q;uniform int kind;uniform float px;
    uint hu(uvec2 v){v=v*1664525u+1013904223u;v.x+=v.y*1664525u;v.y+=v.x*1664525u;v^=v>>16u;v.x+=v.y*1664525u;v.y+=v.x*1664525u;return v.x^(v.y>>16u);}
    float hs(vec2 p,float per){return float(hu(uvec2(mod(p,per)))>>8u)/16777215.;}
    float vn(vec2 u,float per){vec2 p=u*per,i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hs(i,per),hs(i+vec2(1,0),per),f.x),mix(hs(i+vec2(0,1),per),hs(i+vec2(1,1),per),f.x),f.y);}
    float fb(vec2 u,float per,int n){float a=.5,s=0.;for(int i=0;i<n;i++){s+=a*vn(u,per);a*=.52;per*=2.;}return s;}
    vec3 vo(vec2 u,float per){vec2 p=u*per,i=floor(p),f=p-i;vec2 d=vec2(9.);float id=0.;
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);float h=hs(i+g,per);vec2 o=g+.15+.7*vec2(h,hs(i+g+57.,per))-f;float r=dot(o,o);if(r<d.x){d.y=d.x;d.x=r;id=h;}else d.y=min(d.y,r);}
      return vec3(sqrt(d),id);}
    float ss(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}
    // Herbe rase, terre et cailloux
    float hSol(vec2 u){vec3 p=vo(u,22.),g=vo(u+.37,64.);float peb=ss(.42,.12,p.x)*step(.86,p.z)*.4+ss(.4,.1,g.x)*step(.55,g.z)*.2;
      float st=vn(u+vec2(0.,fb(u,12.,3)*.05),1024.)*vn(u,190.);return fb(u,8.,9)*.6+peb+st*.16;}
    // Roche stratifiée et fissurée
    float hRoche(vec2 u){vec2 w=u+.03*vec2(fb(u,6.,4),fb(u+.5,6.,4));vec3 a=vo(w,7.),b=vo(w+.2,19.);float s=fb(w*vec2(1.,3.),5.,9);
      return s*1.1+ss(0.,.13,a.y-a.x)*.32+ss(0.,.1,b.y-b.x)*.13+fb(u,96.,5)*.16;}
    // Dalles taillées avec joints et cercles gravés
    vec3 slab(vec2 u){vec2 p=u*vec2(4.,8.);p.x+=.5*mod(floor(p.y),2.);vec2 i=floor(p),f=p-i;vec2 e=min(f,1.-f)/vec2(4.,8.)*8.;return vec3(min(e.x,e.y),hs(i,8.),0.);}
    float carve(vec2 u){vec2 c=fract(u*2.)-.5;float r=length(c),a=atan(c.y,c.x);float k=ss(.006,.002,abs(r-.36))+ss(.006,.002,abs(r-.31));k+=ss(.004,.001,abs(r-.335+.012*sin(a*12.)));return clamp(k,0.,1.);}
    float hPierre(vec2 u){vec3 s=slab(u);float edge=ss(.0,.05+.03*vn(u,40.),s.x);return edge*(.7+.12*s.y)+fb(u,14.,9)*.34-ss(.62,.8,fb(u+.3,20.,6))*.28-carve(u)*.12*edge;}
    float H(vec2 u){return kind==0?hSol(u):kind==1?hRoche(u):hPierre(u);}`;
  const COLOR = `${LIB}
    void main(){vec2 u=q;float h=H(u);vec3 c;float r;
      if(kind==0){float m=fb(u+.13,10.,7);vec3 p=vo(u,22.);float peb=ss(.42,.2,p.x)*step(.86,p.z);
        c=mix(vec3(.10,.075,.045),vec3(.085,.16,.055),ss(.3,.52,m));c=mix(c,vec3(.17,.24,.07),ss(.45,.75,fb(u,64.,5)));c*=.7+.7*vn(u,1024.);c=mix(c,vec3(.15,.13,.11)*(.4+.6*p.z),peb);r=mix(.95,.7,peb);c*=.55+.75*h;}
      else if(kind==1){float s=fb(u*vec2(1.,3.),5.,8);c=mix(vec3(.17,.135,.12),vec3(.33,.28,.25),ss(.25,.7,s));c=mix(c,vec3(.30,.19,.13),ss(.5,.72,fb(u+.7,9.,6))*.55);c=mix(c,vec3(.12,.17,.08),ss(.55,.75,fb(u+.2,16.,6))*.6);c*=.55+.5*h;r=.82-.15*vn(u,256.);}
      else{vec3 s=slab(u);float ed=ss(.0,.06,s.x),st=fb(u+.6,11.,7);c=mix(vec3(.42,.37,.29),vec3(.54,.49,.4),s.y);c*=.72+.5*fb(u,30.,7);c=mix(c,vec3(.13,.17,.08),ss(.5,.74,st)*.6);c=mix(vec3(.07,.075,.05),c,ed);
        float g=carve(u)*ed;c=mix(c,vec3(.75,.48,.14),g*.75);r=mix(mix(.72,.38,ss(.3,.6,fb(u,18.,5))),.3,g);}
      gl_FragColor=vec4(sqrt(c),r);}`; // racine carrée : plus de finesse dans les teintes sombres
  const RELIEF = `${LIB}
    void main(){vec2 u=q;float e=px,h=H(u),k=kind==0?.030:kind==1?.045:.022;
      vec2 g=vec2(H(u-vec2(e,0.))-H(u+vec2(e,0.)),H(u-vec2(0.,e))-H(u+vec2(0.,e)))/(2.*e)*k;vec3 n=normalize(vec3(g,1.));gl_FragColor=vec4(n*.5+.5,clamp(h*.7,0.,1.));}`;

  let cache = null;
  // size = définition des couleurs, relief = définition du relief ; done() quand tout est peint, étape par étape
  HO.paint4k = async function (renderer, size, relief, progress) {
    const max = renderer.capabilities.maxTextureSize; size = Math.min(size, max); relief = Math.min(relief, max);
    if (cache && cache.size === size && cache.reliefSize === relief) return cache;
    if (cache) cache.dispose();
    const cam = new T3.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new T3.Scene(), quad = new T3.Mesh(new T3.PlaneGeometry(2, 2)); quad.frustumCulled = false; sc.add(quad);
    const mat = (f) => new T3.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { kind: { value: 0 }, px: { value: 1 / 1024 } }, vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: f });
    const mats = [mat(COLOR), mat(RELIEF)], rts = [], out = { size, reliefSize: relief, dispose() { rts.forEach((r) => r.dispose()); cache = null; } }, names = ['sol', 'roche', 'pierre'];
    let step = 0; const total = 6;
    for (let k = 0; k < 3; k++) for (let j = 0; j < 2; j++) {
      const n = j ? relief : size, rt = new T3.WebGLRenderTarget(n, n, { generateMipmaps: true, minFilter: T3.LinearMipmapLinearFilter, magFilter: T3.LinearFilter, wrapS: T3.RepeatWrapping, wrapT: T3.RepeatWrapping, depthBuffer: false });
      rt.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); rt.texture.generateMipmaps = false; rts.push(rt);
      quad.material = mats[j]; mats[j].uniforms.kind.value = k; mats[j].uniforms.px.value = 1 / n; rt.scissorTest = true;
      const tiles = Math.max(1, n / 1024), ts = n / tiles; renderer.autoClear = false; // par carreaux, pour ne jamais bloquer la carte graphique
      for (let y = 0; y < tiles; y++) {
        for (let x = 0; x < tiles; x++) { rt.scissor.set(x * ts, y * ts, ts, ts); if (y === tiles - 1 && x === tiles - 1) rt.texture.generateMipmaps = true; renderer.setRenderTarget(rt); renderer.render(sc, cam); }
        if (progress) progress((step + (y + 1) / tiles) / total); await new Promise((r) => setTimeout(r, 0));
      }
      renderer.setRenderTarget(null); renderer.autoClear = true; step++; (out[names[k]] = out[names[k]] || {})[j ? 'b' : 'a'] = rt.texture;
    }
    mats.forEach((m) => m.dispose()); quad.geometry.dispose(); cache = out; return out;
  };

  // Applique une matière 4K à un matériau PBR, projetée sur les trois axes du monde (aucune couture)
  HO.MATTER = `
    uniform sampler2D mA0,mB0,mA1,mB1;uniform float mS0,mS1;
    void mTri(sampler2D A,sampler2D B,vec3 p,vec3 n,out vec4 a,out vec3 nn,out float h){
      vec3 w=pow(abs(n),vec3(6.));w/=w.x+w.y+w.z;a=vec4(0.);vec3 t=vec3(0.);h=0.;vec2 dx,dy;
      vec3 px=dFdx(p),py=dFdy(p);
      if(w.x>.02){vec4 b=textureGrad(B,p.zy,px.zy,py.zy);a+=w.x*textureGrad(A,p.zy,px.zy,py.zy);vec3 k=b.xyz*2.-1.;t+=w.x*vec3(0.,k.y,k.x);h+=w.x*b.w;}
      if(w.y>.02){vec4 b=textureGrad(B,p.xz,px.xz,py.xz);a+=w.y*textureGrad(A,p.xz,px.xz,py.xz);vec3 k=b.xyz*2.-1.;t+=w.y*vec3(k.x,0.,k.y);h+=w.y*b.w;}
      if(w.z>.02){vec4 b=textureGrad(B,p.xy,px.xy,py.xy);a+=w.z*textureGrad(A,p.xy,px.xy,py.xy);vec3 k=b.xyz*2.-1.;t+=w.z*vec3(k.x,k.y,0.);h+=w.z*b.w;}
      a.rgb*=a.rgb;nn=normalize(n+t);}`;
})(window.HO);
