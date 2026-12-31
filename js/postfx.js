// Rendu final : occlusion, lumière volumétrique, halo, profondeur de champ, anticrénelage et étalonnage.
// Tout effet réglé à zéro est sauté. L'étalonnage tient dans une table de couleurs 3D préparée par js/looks.js.
(function (HO) {
  const T3 = window.THREE, AA = HO.AA;
  HO.makePost = function (renderer) {
    const cam = new T3.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new T3.Scene(), quad = new T3.Mesh(new T3.PlaneGeometry(2, 2)); quad.frustumCulled = false; sc.add(quad);
    const vs = 'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}';
    const mat = (u, f, extra) => new T3.ShaderMaterial(Object.assign({ uniforms: u, vertexShader: vs, fragmentShader: f, depthTest: false, depthWrite: false }, extra)), U = (v) => ({ value: v }), V2 = () => U(new T3.Vector2());
    const px = V2(), nf = V2(), Z = U(null), OK = 'vec3 ok(vec3 c){return vec3(c.r>0.?min(c.r,60.):0.,c.g>0.?min(c.g,60.):0.,c.b>0.?min(c.b,60.):0.);}', LIN = 'uniform sampler2D z;uniform vec2 nf;float lin(float d){return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}', LU = 'float lu(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}'; // un pixel invalide ne doit pas s'étaler

    // ---- Halo. L'alpha transporte la luminosité moyenne du voisinage, qui sert au contraste local
    const down = mat({ s: U(null), px: V2(), th: U(0) }, `varying vec2 q;uniform sampler2D s;uniform vec2 px;uniform float th;${OK}${LU}
      vec4 T=vec4(0.);float W=0.;
      void g(vec2 o,float k){vec4 t=texture2D(s,q+o*px);if(th>0.){vec3 c=ok(t.rgb);float l=lu(c),m=max(c.r,max(c.g,c.b));k/=1.+l*.5;t=vec4(min(c,vec3(9.))*smoothstep(th,th+.9,m),l/(1.+l));}T+=t*k;W+=k;}
      void main(){g(vec2(0.),4.);g(vec2(-1.,-1.),1.);g(vec2(1.,-1.),1.);g(vec2(-1.,1.),1.);g(vec2(1.,1.),1.);gl_FragColor=T/W;}`);
    const up = mat({ s: U(null), px: V2(), k: U(1) }, `varying vec2 q;uniform sampler2D s;uniform vec2 px;uniform float k;
      vec4 g(float x,float y){return texture2D(s,q+vec2(x,y)*px);}
      void main(){vec4 c=(g(-1.,0.)+g(1.,0.)+g(0.,-1.)+g(0.,1.)+2.*(g(-.5,-.5)+g(.5,-.5)+g(-.5,.5)+g(.5,.5)))/12.;gl_FragColor=vec4(k*c.rgb,c.a);}`, { transparent: true, blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneFactor, blendSrcAlpha: T3.OneFactor, blendDstAlpha: T3.ZeroFactor });

    // ---- Occlusion ambiante à demi-définition, déduite de la seule profondeur
    const pj = U(new T3.Vector4()), occ = mat({ z: Z, nf, px: V2(), pj, R: U(1.2), fr: U(0) }, `varying vec2 q;uniform vec2 px;uniform vec4 pj;uniform float R,fr;${LIN}
      // Le centre d'un pixel réduit tombe entre quatre pixels de profondeur : le petit décalage lève l'ambiguïté
      vec3 V(vec2 u){u+=.25*px;float l=lin(texture2D(z,u).r);return vec3((u*2.-1.+pj.zw)*l/pj.xy,l);}
      void main(){float d=texture2D(z,q).r;if(d>=1.){gl_FragColor=vec4(1.,9e3,0.,1.);return;}vec3 p=V(q);if(p.z>140.){gl_FragColor=vec4(1.,p.z,0.,1.);return;}
        vec3 r=V(q+vec2(px.x,0.))-p,l=p-V(q-vec2(px.x,0.)),u=V(q+vec2(0.,px.y))-p,b=p-V(q-vec2(0.,px.y)),n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(b.z)?u:b));if(dot(n,p)>0.)n=-n;
        vec2 g=mod(floor(gl_FragCoord.xy),4.);float bay=fract((g.x*5.+g.y*7.+mod(g.x*g.y,3.)*3.+.5)/16.+fr*.618),a=6.2832*fract((g.x+g.y*4.)*.0625*7.+fr*.754),S=0.,rad=min(R*pj.y*.5/p.z,.16),R2=R*R,bias=.015+.0025*p.z;
        for(int i=0;i<TAPS;i++){float k=(float(i)+bay)/float(TAPS),t=k*15.7+a;vec3 v=V(q+vec2(cos(t)*pj.x/pj.y,sin(t))*rad*(k*k*.7+k*.3+.02))-p;float vv=dot(v,v),f=max(1.-vv/R2,0.);S+=f*f*max((dot(v,n)-bias)/(.03+vv),0.);}
        float o=max(0.,1.-S*R*1.7/float(TAPS));gl_FragColor=vec4(mix(o,1.,smoothstep(70.,140.,p.z)),p.z,0.,1.);}`, { defines: { TAPS: 10 } });
    const occB = mat({ s: U(null), px: V2() }, `varying vec2 q;uniform sampler2D s;uniform vec2 px;
      void main(){vec2 c=texture2D(s,q).rg,a=vec2(0.);for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){vec2 t=texture2D(s,q+vec2(float(x),float(y))*px).rg;float k=.001+step(abs(t.g-c.g),.04*c.g+.06);a+=vec2(t.r*k,k);}gl_FragColor=vec4(a.x/a.y,c.g,0.,1.);}`);

    // ---- Lumière volumétrique : on avance le long de chaque rayon et on additionne la lumière diffusée par la brume,
    // en consultant la shadow map pour que tours, arches et astéroïdes découpent de vrais faisceaux.
    const mats = (n) => Array.from({ length: n }, () => new T3.Matrix4()), cols = (n) => Array.from({ length: n }, () => new T3.Color(0, 0, 0));
    const vol = mat({ z: { value: null }, sh: { value: null }, shM: { value: new T3.Matrix4() }, shOn: { value: 0 }, inv: { value: new T3.Matrix4() }, eye: { value: new T3.Vector3() }, sunD: { value: new T3.Vector3() }, sunC: { value: new T3.Color() },
      hp: { value: new T3.Vector3() }, hd: { value: new T3.Vector3(0, 0, -1) }, arch: { value: mats(3) }, archC: { value: cols(3) }, t: { value: 0 } }, `#include <packing>
      varying vec2 q;uniform sampler2D z;uniform ${HO.repli.ombres ? 'sampler2D' : 'highp sampler2DShadow'} sh;uniform mat4 shM,inv,arch[3];uniform vec3 archC[3],eye,sunD,sunC,hp,hd;uniform float shOn,t;
      float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
        return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
      void main(){vec4 w=inv*vec4(q*2.-1.,texture2D(z,q).r*2.-1.,1.);vec3 ray=w.xyz/w.w-eye;float len=length(ray);ray/=len;len=min(len,150.);
        float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),dt=len/float(STEPS);
        float mu=dot(ray,sunD),g=.5,phase=.3+(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)*.28;vec3 L=vec3(0.);float od=0.;
        for(int i=0;i<STEPS;i++){vec3 p=eye+ray*dt*(float(i)+jit);
          float dens=.45+1.1*n3(p*.055+vec3(t*.12,0.,t*.05));float T=exp(-od);od+=dens*dt*.0022;
          vec4 s=shM*vec4(p,1.);vec3 c=s.xyz/s.w;float edge=smoothstep(0.,.08,min(min(c.x,1.-c.x),min(c.y,1.-c.y)));
          float lit=c.z<1.&&edge>0.?${HO.repli.ombres ? 'step(c.z-.0008,unpackRGBAToDepth(texture2D(sh,c.xy)))' : 'textureLod(sh,vec3(c.xy,c.z-.0008),0.)'}:.22;lit=mix(.22,lit,edge*shOn);
          vec3 add=sunC*lit*phase*.0009;
          vec3 v=p-hp;float vl=length(v),cone=smoothstep(.9,.985,dot(v,hd)/max(vl,.01));add+=vec3(.75,.86,1.)*cone*.011/(1.+vl*vl*.006);
          for(int k=0;k<3;k++){vec3 a=(arch[k]*vec4(p,1.)).xyz;float r=length(vec2(length(a.xy)-12.6,a.z))+max(0.,-a.y-1.);add+=archC[k]*.085/(1.+r*r*1.4);}
          L+=add*dens*T*dt;}
        gl_FragColor=vec4(L,exp(-od));}`, { defines: { STEPS: 20 } });
    const soft = mat({ s: { value: null }, px: { value: new T3.Vector2() } }, `varying vec2 q;uniform sampler2D s;uniform vec2 px;
      void main(){vec4 c=vec4(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=texture2D(s,q+vec2(float(x),float(y))*px*1.3);gl_FragColor=c/9.;}`);
    // ---- Rayons du soleil pour les niveaux sans lumière volumétrique : le ciel visible est étiré depuis le soleil
    const ray = mat({ z: Z, sun: V2(), c: U(new T3.Color()), k: U(0), asp: U(1) }, `varying vec2 q;uniform sampler2D z;uniform vec2 sun;uniform vec3 c;uniform float k,asp;
      void main(){vec2 d=(sun-q)*.75/18.,e=(sun-q)*vec2(asp,1.);float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),s=0.,w=1.;
        for(int i=0;i<18;i++){vec2 u=q+d*(float(i)+j);s+=w*step(1.,texture2D(z,u).r);w*=.94;}s/=11.2;float l=length(e);gl_FragColor=vec4(c*k*s*s*(.055/(.12+l*l*1.6))*smoothstep(1.5,.2,l),1.);}`);

    // ---- Assemblage dans la lumière d'origine : occlusion, lumière indirecte tracée, brume. Partagé avec l'étalonnage final
    const com = { s: U(null), z: Z, nf, gi: U(null), giOn: U(0), gpx: V2(), ao: U(null), aoK: U(0), apx: V2(), v: U(null), vOn: U(0) };
    const COMP = `uniform sampler2D s,gi,ao,v;uniform float giOn,aoK,vOn;uniform vec2 gpx,apx;${LIN}${OK}${LU}
      // Lumière indirecte tracée : déjà lissée, agrandie en respectant les contours : quatre points suffisent
      vec3 bounce(vec2 u,float l){vec2 f=u/gpx-.5,i=floor(f);f-=i;vec3 a=vec3(0.);float w=0.;for(int y=0;y<2;y++)for(int x=0;x<2;x++){vec2 o=vec2(float(x),float(y)),m=mix(1.-f,f,o);vec4 t=texture2D(gi,(i+o+.5)*gpx);float k=(m.x*m.y+.02)/(.02+abs(t.a-l)/l);a+=t.rgb*k;w+=k;}return a/w;}
      float shade(vec2 u,float l){vec2 f=u/apx-.5,i=floor(f);f-=i;float a=0.,w=0.;for(int y=0;y<2;y++)for(int x=0;x<2;x++){vec2 o=vec2(float(x),float(y)),t=texture2D(ao,(i+o+.5)*apx).rg,m=mix(1.-f,f,o);float k=(m.x*m.y+.02)/(.01+abs(t.g-l)/l);a+=t.r*k;w+=k;}return a/w;}
      vec3 comp(vec3 c,vec2 u){if(giOn+aoK>0.){float d=texture2D(z,u).r;if(d<1.){float l=lin(d),o=1.;vec3 g=vec3(1.);if(giOn>.5)g=mix(g,bounce(u,l),.85);
            if(aoK>0.){o=shade(u,l);o=mix(o,1.,smoothstep(.9,4.,lu(c))*.8);o=giOn>.5?mix(1.,o,aoK*.75*smoothstep(.25,.8,lu(g))):mix(1.,o,aoK);}c*=g*mix(vec3(o),vec3(1.),(1.-o)*o*vec3(.45,.3,.2));}}
        if(vOn>.5){vec4 m=texture2D(v,u);c=c*m.a+m.rgb;}return c;}`;
    const cmp = mat(com, `varying vec2 q;${COMP}void main(){gl_FragColor=vec4(comp(ok(texture2D(s,q).rgb),q),1.);}`);
    const COC = 'uniform vec3 foc;float coc(float l){float k=clamp(1.-foc.x/l,0.,1.);return foc.y*k*k*(3.-2.*k)*(l>3000.?.45:1.);}'; // foc = distance où le flou commence, force, rayon

    // ---- Profondeur de champ : seul le lointain se trouble, un premier plan net ne bave jamais dessus
    const foc = U(new T3.Vector3()), dA = mat({ s: U(null), z: Z, nf, px, foc }, `varying vec2 q;uniform sampler2D s;uniform vec2 px;${LIN}${COC}${OK}
      void main(){vec4 a=vec4(0.);for(int y=0;y<2;y++)for(int x=0;x<2;x++){vec2 u=q+(vec2(float(x),float(y))-.5)*px*1.;float k=coc(lin(texture2D(z,u).r));vec3 c=ok(texture2D(s,u).rgb);a+=vec4(c/(1.+max(c.r,max(c.g,c.b))*.25)*k,k);}gl_FragColor=a*.25;}`);
    const dB = mat({ s: U(null), z: Z, nf, px, asp: U(1), foc }, `varying vec2 q;uniform sampler2D s;uniform float asp;${LIN}${COC}
      void main(){float k=coc(lin(texture2D(z,q).r));if(k<.01){gl_FragColor=vec4(0.);return;}vec4 a=texture2D(s,q);float j=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        for(int i=1;i<20;i++){float r=sqrt(float(i)/19.),t=float(i)*2.39996+j;a+=texture2D(s,q+vec2(cos(t)*asp,sin(t))*r*k*foc.z);}a.rgb/=max(a.a,1e-4);gl_FragColor=vec4(a.rgb/max(1.-max(a.r,max(a.g,a.b))*.25,.05),1.);}`);

    // ---- Dernière touche, ajoutée à la passe qui écrit à l'écran : grain, tramage contre les dégradés en bandes, bandes noires
    const g0 = { tx: U(null), gr: U(new T3.Vector4()), bar: U(0) }, LAST = `uniform sampler2D tx;uniform vec4 gr;uniform float bar;
      vec3 last(vec3 c){if(abs(q.y-.5)>.5-bar)return vec3(0.);float n=texture2D(tx,gl_FragCoord.xy/256./gr.w+gr.xy).r-.5,l=dot(c,vec3(.3,.6,.1));return c+n*(gr.z*(.35+l*(1.-l)*3.)+.008);}`;
    { const N = 256, a = new Uint8Array(N * N * 4), r = new Float32Array(N * N), f = new Float32Array(N * N); let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; for (let i = 0; i < N * N; i++) r[i] = rnd();
      // Rouge : bruit sans basses fréquences (le grain ne fait pas de taches). Vert : traces et poussières sur l'objectif
      const spot = (x, y, R, k, edge) => { for (let j = Math.floor(y - R); j <= y + R; j++) for (let i = Math.floor(x - R); i <= x + R; i++) { if (i < 0 || j < 0 || i >= N || j >= N) continue; const d = Math.hypot(i - x, j - y) / R; if (d < 1) f[j * N + i] += k * Math.min(1, (1 - d) * edge) * (0.55 + 0.45 * d * d); } };
      for (let i = 0; i < 70; i++) spot(rnd() * N, rnd() * N, 2 + Math.pow(rnd(), 3) * 26, 0.1 + rnd() * 0.3, 5); for (let i = 0; i < 26; i++) spot(rnd() * N, rnd() * N, 20 + rnd() * 50, 0.12, 1); for (let i = 0; i < 260; i++) spot(rnd() * N, rnd() * N, 1.3, 0.5 * rnd(), 2);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, w = (dx, dy) => r[((y + dy + N) % N) * N + (x + dx + N) % N], h = r[i] - (w(1, 0) + w(-1, 0) + w(0, 1) + w(0, -1)) * 0.2; a[i * 4] = Math.max(0, Math.min(255, 128 + (h - 0.1) * 170)); a[i * 4 + 1] = Math.min(255, f[i] * 255); a[i * 4 + 3] = 255; }
      const t = g0.tx.value = new T3.DataTexture(a, N, N); t.wrapS = t.wrapT = T3.RepeatWrapping; t.magFilter = t.minFilter = T3.LinearFilter; t.needsUpdate = true; }

    // ---- Étalonnage : netteté, flou lointain, halo, contraste local, encre, puis table de couleurs
    const F = Object.assign({ px, b: U(null), bOn: U(0), df: U(null), foc, comp: U(1), lut: U(null), net: U(0), clar: U(0), halo: U(new T3.Vector4()), vig: U(0.6), ca: U(0), ink: U(new T3.Vector4()), speed: U(0), hit: U(0), fade: U(1), toLdr: U(0) }, com, g0);
    const fin = mat(F, `varying vec2 q;uniform sampler2D b,df;uniform highp sampler3D lut;uniform vec2 px;uniform vec4 halo,ink;uniform float speed,hit,fade,comp,bOn,net,clar,vig,ca,toLdr;${COMP.replace('vec3 comp(', 'vec3 mixIn(')}${COC}${LAST}
      float t1(vec2 o){float l=lu(ok(texture2D(s,q+o*px).rgb));return l/(1.+l);}
      void main(){vec2 d=q-.5;float r=dot(d,d);vec3 c;float k=speed*smoothstep(.03,.4,r)*.085+hit*.012;
        if(k>.0005){c=vec3(0.);for(int i=0;i<7;i++){float f=float(i)/6.;vec2 o=q-d*k*f;c+=vec3(texture2D(s,o-d*k*.25).r,texture2D(s,o).g,texture2D(s,o+d*k*.18).b);}c/=7.;}
        else if(ink.y>0.){ // Dessin : chaque pixel prend la couleur du quart de voisinage le plus uni, ce qui aplatit les matières sans toucher aux contours
          c=vec3(0.);float W=0.;for(int i=0;i<4;i++){vec2 g=vec2(i<2?1.:-1.,i==0||i==2?1.:-1.)*max(1.,.0011/px.y);vec3 a=ok(texture2D(s,q+g*.5*px).rgb),b=ok(texture2D(s,q+g*vec2(2.2,.6)*px).rgb),e=ok(texture2D(s,q+g*vec2(.6,2.2)*px).rgb),f=ok(texture2D(s,q+g*2.2*px).rgb),m=(a+b+e+f)*.25;
            float l=lu(m),v=abs(lu(a)-l)+abs(lu(b)-l)+abs(lu(e)-l)+abs(lu(f)-l),w=1./pow(.02+v/(l+.02),4.);c+=m*w;W+=w;}c/=W;}
        else{c=ok(texture2D(s,q).rgb);
          // Netteté adaptative : forte dans les zones douces, retenue près des contours francs, donc sans liseré
          if(net>0.){float l=lu(c),m=l/(1.+l),n=t1(vec2(0.,1.)),e=t1(vec2(1.,0.)),o=t1(vec2(0.,-1.)),w=t1(vec2(-1.,0.)),lo=min(m,min(min(n,e),min(o,w))),hi=max(m,max(max(n,e),max(o,w))),a=-sqrt(clamp(min(lo,1.-hi)/max(hi,1e-3),0.,1.))*mix(.06,.2,net),x=clamp((m+a*(n+e+o+w))/(1.+4.*a),lo*.92,min(hi*1.06,.985));c*=clamp((x/(1.-x)+1e-4)/(l+1e-4),.4,2.2);}
          if(ca>0.){vec2 o=d*r*ca;c.r=min(texture2D(s,q+o).r,60.);c.b=min(texture2D(s,q-o).b,60.);}}
        if(comp>.5)c=mixIn(c,q);
        if(foc.y>0.){vec4 t=texture2D(df,q);c=mix(c,t.rgb,t.a*smoothstep(.03,.3,coc(lin(texture2D(z,q).r))));}
        if(bOn>.5){vec4 t=texture2D(b,q);if(clar>0.){float l=lu(c);l/=1.+l;c*=pow(clamp((l+.03)/(t.a+.03),.65,2.),clar);}vec3 g=t.rgb*halo.rgb;if(halo.w>0.)g*=1.+halo.w*texture2D(tx,vec2(q.x,q.y*.6)).g*3.5;c+=g;}
        c*=1.-vig*r*(1.+r*.6);
        if(ink.y>0.){float l=lu(c),n=ink.y,g=log2(l+.02)*n,f=fract(g);g=(floor(g)+smoothstep(.28,.72,f))/n;float m=max(exp2(g)-.02,.0),sh=smoothstep(.16,.03,m);vec2 u=mat2(.7071,-.7071,.7071,.7071)*gl_FragCoord.xy*ink.w;m*=1.-.4*sh*smoothstep(.1,-.1,length(fract(u)-.5)-.62*sh);c*=mix(1.,m/max(l,1e-3),ink.z);}
        // Encre : seul le bord d'un objet devant autre chose est tracé ; un brin d'herbe, fin des deux côtés, y échappe
        if(ink.x>0.){vec2 o=px*max(1.,.0021/px.y);float e=texture2D(z,q).r,m=max(1.-e,2e-5),l=lin(e);vec2 a=vec2(texture2D(z,q+vec2(o.x,0.)).r,texture2D(z,q-vec2(o.x,0.)).r)-e,g=vec2(texture2D(z,q+vec2(0.,o.y)).r,texture2D(z,q-vec2(0.,o.y)).r)-e;
          float n=max(a.x+a.y-2.*max(min(a.x,a.y),0.),g.x+g.y-2.*max(min(g.x,g.y),0.))/m;c*=1.-ink.x*smoothstep(.05,.16,n)*mix(1.,.45,smoothstep(25.,220.,l))*smoothstep(4.,1.2,lu(c));}
        c=texture(lut,log2(1.+max(c,0.)*100.)/11.2294*(32./33.)+.5/33.).rgb;c*=fade;
        if(toLdr>.5){c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*.005;gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114)));}else gl_FragColor=vec4(last(c),1.);}`);
    const smE = mat({ s: U(null), px }, AA.edges), smW = mat({ s: U(null), px }, AA.weights, { defines: { SEEK: 8 } }), smB = mat(Object.assign({ s: U(null), w: U(null), px }, g0), AA.blend(LAST)), fx = mat(Object.assign({ s: U(null), px }, g0), AA.fxaa(LAST)), BRUT = 'vec3 last(vec3 c){return c;}', smB2 = mat({ s: U(null), w: U(null), px }, AA.blend(BRUT)), fx2 = mat({ s: U(null), px }, AA.fxaa(BRUT)), agr = mat(Object.assign({ s: U(null), px, vif: U(0) }, g0), AA.agrandir(LAST)); // suivis d'un agrandissement : la dernière touche attend la taille de l'écran
    const taa = mat({ s: U(null), h: U(null), z: Z, inv: U(new T3.Matrix4()), prev: U(new T3.Matrix4()), corps: U(new T3.Matrix4()), moi: U(new T3.Vector4(0, -1e4, 0, 0)), px, jit: V2(), frais: U(1), mvA: U(Array.from({ length: AA.VIVANTS }, () => new T3.Vector4())), mvB: U(Array.from({ length: AA.VIVANTS }, () => new T3.Vector4())) }, AA.taa);
    // Habitants, animaux et ennemis proches : l'accumulation suit leur pas au lieu de les laisser baver
    const was = new WeakMap(), near = Array.from({ length: AA.VIVANTS }, () => ({ d: 1e9, o: null, dx: 0, dy: 0, dz: 0, r: 0, h: 0, b: 0 })); let nears = 0;

    // ---- Tampons, créés à la première utilisation
    let w = 0, h = 0, oW = 0, oH = 0, key = '', main, B = {}, lv = [], hist = 0, n = 0, mode = 'fxaa', auto = true, last = null; const HF = T3.HalfFloatType, LUM = HO.lumiere(renderer), RG = LUM.format && !HO.repli.duo ? { type: HF, format: T3.RGFormat } : { type: HF }, D3 = new T3.Vector3(), E3 = new T3.Vector3(), M = new T3.Matrix4(), M2 = new T3.Matrix4(), vp = new T3.Matrix4(), body = { now: new T3.Matrix4(), was: new T3.Matrix4(), root: null }, talk = { k: 0, on: false };
    const U8 = { type: T3.UnsignedByteType }, petit = (k, m) => Math.min(k, Math.sqrt(m / (w * h))); // part de l'image, sans dépasser m points : au-delà, un écran très fin ne montre plus la différence
    const buf = (id, k, type, near) => B[id] || (B[id] = new T3.WebGLRenderTarget(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k)), Object.assign({ type: HF, depthBuffer: false }, type || 0, near ? { minFilter: T3.NearestFilter, magFilter: T3.NearestFilter } : 0)));
    const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(sc, cam); count++; }; let count = 0;
    const BUDGET = HO.BUDGET;
    const P = { net: 0.35, clar: 0.2, ao: 0.8, flou: 0, gros: 1, grain: 0, halo: 0.5, vig: 0.7, bandes: 0, ca: 0, rayons: 1, ink: 0, pose: 0, trame: 0, seuil: 0.95, teinte: [1, 1, 1], sale: 0, calme: false };
    const api = {
      fin: F, vol: vol.uniforms, P, get mode() { return mode; }, get passes() { return count; }, get cible() { return main; }, aa: 'auto', petit: false, leger: false,
      lut(t) { F.lut.value = t; },
      // Anticrénelage retenu : choix du joueur, ou selon le niveau. TAA se passe de multi-échantillonnage
      sortie: (W, H, r, echelle, max) => (api.leger ? [W, H].map((x) => Math.max(2, Math.round(x * r))) : HO.sortie(W, H, r, window.devicePixelRatio, echelle, max)), // js/gpu.js ; à passer à size() en dernier
      size(W, H, samples, steps, volScale, oW2, oH2) {
        oW = oW2 || W; oH = oH2 || H;
        mode = api.aa !== 'auto' ? api.aa : api.petit || api.leger ? 'fxaa' : 'smaa'; if (mode === 'taa' || mode === 'aucun' || HO.repli.lisse) samples = 0;
        const k = [W, H, samples, steps, volScale, mode].join(); if (k === key) return; key = k; w = W; h = H; if (main) main.dispose(); for (const i in B) B[i].dispose(); B = {}; lv.forEach((x) => x.dispose()); Z.value = com.gi.value = null; // sinon l'ancien tampon serait recréé
        if (vol.defines.STEPS !== steps && steps) { vol.defines.STEPS = steps; vol.needsUpdate = true; } const seek = samples > 2 ? 12 : 8; if (smW.defines.SEEK !== seek) { smW.defines.SEEK = seek; smW.needsUpdate = true; }
        api.steps = steps; api.vs = volScale; api.samples = samples; px.value.set(1 / W, 1 / H); taa.uniforms.frais.value = 1;
        main = new T3.WebGLRenderTarget(W, H, Object.assign({ samples, depthTexture: new T3.DepthTexture(W, H, T3.UnsignedIntType) }, HO.repli.feuilles ? { type: HF } : LUM)); // js/gpu.js : l'essai a pu refuser les bords doux dans une cible sans transparence
        lv = []; for (let i = 0; i < 5; i++) { W = Math.max(2, W >> 1); H = Math.max(2, H >> 1); lv.push(new T3.WebGLRenderTarget(W, H, { type: HF, depthBuffer: false })); }
        for (const m of [occ, occB, fin].concat(mode === 'smaa' ? [smE, smW, smB, smB2] : mode === 'fxaa' ? [fx, fx2] : mode === 'taa' ? [cmp, taa] : [], [agr])) { quad.material = m; renderer.compile(sc, cam); } // prêts avant la première image
      },
      cut() { taa.uniforms.frais.value = 1; }, // téléportation, changement de plan
      // Pilote (pour l'accumulation) et conversation en cours (gros plan)
      track(root, on, dt) { body.root = root; talk.on = on; talk.k += ((on ? 1 : 0) - talk.k) * Math.min(1, (dt || 0) * 4); if (talk.k < 0.01 && !on) talk.k = 0; },
      vivants(eye, ...lists) {
        nears = 0; if (mode !== 'taa') return;
        for (const l of lists) if (l) for (const o of l) {
          const d = Math.hypot(o.x - eye.x, o.y - eye.y, o.z - eye.z); if (!(d < 32)) continue; let q = was.get(o); if (!q) was.set(o, q = { x: o.x, y: o.y, z: o.z });
          let dx = q.x - o.x, dy = q.y - o.y, dz = q.z - o.z; if (dx * dx + dy * dy + dz * dz > 1) dx = dy = dz = 0; q.x = o.x; q.y = o.y; q.z = o.z;
          let i = nears; if (i === near.length) { if (d >= near[--i].d) continue; } else nears++; const e = near[i]; while (i > 0 && near[i - 1].d > d) { near[i] = near[i - 1]; i--; } near[i] = e; const s = o.sp && HO.SPECIES && HO.SPECIES[o.sp], foe = !s && o.kind && o.hp !== undefined;
          e.d = d; e.o = o; e.dx = dx; e.dy = dy; e.dz = dz; e.r = s ? Math.max(0.3, s.r * 1.7) : foe ? (o.r || 0.8) * 1.3 : 0.75; e.h = s ? s.h * 1.7 + 0.2 : foe ? 4 : 2.2; e.b = foe ? e.r : 0;
        }
      },
      render(scene, camera, sun, rt) {
        const pm = camera.projectionMatrix, e = pm.elements, isT = mode === 'taa', tu = taa.uniforms; count = 0; n = (n + 1) % 4096; nf.value.set(camera.near, camera.far); pj.value.set(e[0], e[5], e[8], e[9]);
        // Décalage d'une fraction de pixel, retiré aussitôt : le reste du jeu ne le voit jamais
        renderer.autoClear = true; renderer.setRenderTarget(main); HO.couverture = main.samples > 0; const e8 = e[8], e9 = e[9]; if (isT) { const j = AA.jitter[n % 16]; tu.jit.value.set(j[0], j[1]); e[8] -= 2 * j[0] / w; e[9] -= 2 * j[1] / h; M.copy(camera.projectionMatrixInverse); camera.projectionMatrixInverse.copy(pm).invert(); }
        renderer.render(scene, camera); if (main.samples) HO.jette(renderer, main, true); HO.couverture = false; if (isT) { e[8] = e8; e[9] = e9; camera.projectionMatrixInverse.copy(M); }
        Z.value = main.depthTexture; let src = main.texture;
        const g = rt && rt.run(main.depthTexture, camera); com.giOn.value = g ? 1 : 0; if (g) { com.gi.value = g; com.gpx.value.set(1 / g.image.width, 1 / g.image.height); }
        com.aoK.value = P.ao; if (P.ao > 0) { const q = petit(0.5, BUDGET), a = buf('aoA', q, RG, true), b = buf('aoB', q, RG, true); com.apx.value.set(1 / a.width, 1 / a.height); occ.uniforms.px.value.copy(com.apx.value); occB.uniforms.px.value.copy(com.apx.value); occ.uniforms.R.value = g ? 0.7 : 1.4; occ.uniforms.fr.value = isT ? n % 16 : 0; pass(occ, a); occB.uniforms.s.value = a.texture; pass(occB, b); com.ao.value = b.texture; }
        const eye = E3.setFromMatrixPosition(camera.matrixWorld); com.vOn.value = 0;
        const map = sun.castShadow && sun.shadow.map; if (api.steps && map) { // sans carte, une lecture comparée est refusée et la passe entière sauterait
          const u = vol.uniforms; u.z.value = main.depthTexture; u.sh.value = map ? map.texture : null; u.shOn.value = map ? 1 : 0; u.shM.value.copy(sun.shadow.matrix); const q = petit(api.vs, BUDGET), a = buf('vA', q), b = buf('vB', q);
          u.inv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); u.eye.value.copy(eye); pass(vol, a); soft.uniforms.s.value = a.texture; soft.uniforms.px.value.set(1 / a.width, 1 / a.height); pass(soft, b); com.v.value = b.texture; com.vOn.value = 1;
        } else if (P.rayons > 0) {
          D3.copy(vol.uniforms.sunD.value).multiplyScalar(1000).add(eye).applyMatrix4(camera.matrixWorldInverse); const front = D3.z < 0; D3.applyMatrix4(pm); const edge = Math.max(Math.abs(D3.x), Math.abs(D3.y)), k = front ? Math.max(0, Math.min(1, (1.7 - edge) / 0.7)) : 0;
          if (k > 0) { const a = buf('rA', 0.25), b = buf('rB', 0.25), u = ray.uniforms; u.sun.value.set(D3.x * 0.5 + 0.5, D3.y * 0.5 + 0.5); u.c.value.copy(vol.uniforms.sunC.value); u.k.value = k * P.rayons * 0.27; u.asp.value = w / h; pass(ray, a); soft.uniforms.s.value = a.texture; soft.uniforms.px.value.set(1 / a.width, 1 / a.height); pass(soft, b); com.v.value = b.texture; com.vOn.value = 1; }
        }
        // Le flou lointain et l'accumulation ont besoin de l'image assemblée ; sinon l'étalonnage s'en charge
        const fo = foc.value, amount = Math.max(P.flou, talk.k * 0.9 * P.gros), dof = amount > 0.01; D3.setFromMatrixPosition(body.root ? body.root.matrixWorld : camera.matrixWorld); const net = Math.max(7, D3.distanceTo(eye) + 2.4); fo.set(P.flou > 0 ? 34 + (net - 34) * talk.k : net, dof ? Math.min(1, P.flou + talk.k * 0.9 * P.gros) : 0, 0.013 * (0.5 + amount));
        F.comp.value = 1; com.s.value = src; if (isT || dof) { const a = buf('hdr', 1, LUM); pass(cmp, a); src = a.texture; F.comp.value = 0; }
        const lit = src; // le halo part de l'image non accumulée : une lame qui bouge garde son éclat
        if (isT) {
          // Tout est compté depuis l'oeil : à 2 km de l'origine, la carte graphique arrondit au centième de pixel et l'image accumulée glisse
          vp.copy(camera.matrixWorld).setPosition(0, 0, 0); tu.inv.value.multiplyMatrices(vp, camera.projectionMatrixInverse); vp.invert().premultiply(pm); if (last) tu.prev.value.multiply(M2.makeTranslation(eye.x - last.x, eye.y - last.y, eye.z - last.z)); if (last && last.distanceTo(eye) > 9) tu.frais.value = 1; if (!last) last = new T3.Vector3(); last.copy(eye);
          const o = body.root; if (o) { o.updateMatrixWorld(); body.now.copy(o.matrixWorld); tu.corps.value.copy(body.was).multiply(M2.copy(body.now).invert()).multiply(M2.makeTranslation(eye.x, eye.y, eye.z)).premultiply(M2.makeTranslation(-eye.x, -eye.y, -eye.z)); tu.moi.value.set(body.now.elements[12] - eye.x, body.now.elements[13] - eye.y, body.now.elements[14] - eye.z, 0.85); body.was.copy(body.now); }
          for (let i = 0; i < near.length; i++) { const q = near[i], on = i < nears; tu.mvA.value[i].set(on ? q.o.x - eye.x : 0, on ? q.o.y - q.b - eye.y : 0, on ? q.o.z - eye.z : 0, on ? q.r : 0); tu.mvB.value[i].set(q.dx, q.dy, q.dz, q.h); }
          const a = buf('h' + hist, 1), b = buf('h' + (hist ^= 1), 1); tu.s.value = src; tu.h.value = a.texture; pass(taa, b); tu.frais.value = 0; tu.prev.value.copy(vp); src = b.texture;
        }
        const bl = P.halo > 0 || P.clar > 0; F.bOn.value = bl ? 1 : 0;
        if (bl) {
          let t = lit, tw = w, th = h; lv.forEach((x, i) => { down.uniforms.s.value = t; down.uniforms.px.value.set(1 / tw, 1 / th); down.uniforms.th.value = i ? 0 : P.seuil; pass(down, x); t = x.texture; tw = x.width; th = x.height; });
          renderer.autoClear = false; for (let i = lv.length - 1; i > 0; i--) { up.uniforms.s.value = lv[i].texture; up.uniforms.px.value.set(1 / lv[i].width, 1 / lv[i].height); up.uniforms.k.value = 0.85; pass(up, lv[i - 1]); } renderer.autoClear = true; F.b.value = lv[0].texture;
        }
        if (dof) { const a = buf('dA', 0.5), b = buf('dB', 0.5); dA.uniforms.s.value = src; pass(dA, a); dB.uniforms.s.value = a.texture; dB.uniforms.asp.value = h / w; pass(dB, b); F.df.value = b.texture; }
        F.s.value = src; F.net.value = Math.min(1, P.net * (isT ? 1.7 : 1)); F.clar.value = P.clar; F.halo.value.set(P.teinte[0], P.teinte[1], P.teinte[2], P.sale).multiplyScalar(P.halo); F.halo.value.w = P.sale; F.vig.value = P.vig; F.ca.value = P.ca * 0.05; F.ink.value.set(P.ink, P.pose, P.trame, 240 / h); g0.bar.value = P.bandes * 0.13 * Math.min(1, w / h / 1.6); const t = P.calme ? 0 : n; g0.gr.value.set((t * 0.7548) % 1, (t * 0.5698) % 1, P.grain * 0.28, Math.max(1, oH / 1000)); const plus = oW !== w || oH !== h; agr.uniforms.vif.value = 0.12 + 0.6 * P.net; // réglé caméra en mouvement : au-dessus, une image calculée à 65 % scintille plus en ville qu’une image à pleine définition
        if (mode === 'smaa' || mode === 'fxaa') {
          const a = buf('ldr', 1, U8); F.toLdr.value = 1; pass(fin, a);
          const fini = plus ? buf('fini', 1, U8) : null; agr.uniforms.s.value = plus ? fini.texture : null;
          if (mode === 'fxaa') { const m = plus ? fx2 : fx; m.uniforms.s.value = a.texture; pass(m, fini); }
          else { const x = buf('eA', 1, U8), y = buf('eB', 1, U8); smE.uniforms.s.value = a.texture; pass(smE, x); smW.uniforms.s.value = x.texture; pass(smW, y); const m = plus ? smB2 : smB; m.uniforms.s.value = a.texture; m.uniforms.w.value = y.texture; pass(m, fini); }
        } else { const a = plus ? buf('ldr', 1, U8) : null; F.toLdr.value = plus ? 1 : 0; agr.uniforms.s.value = plus ? a.texture : null; pass(fin, a); }
        if (plus) pass(agr, null);
      },
    };
    return api;
  };
})(window.HO);
