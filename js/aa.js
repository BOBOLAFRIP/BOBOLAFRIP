// Anticrénelage. SMAA et FXAA lissent l'image finale, TAA accumule plusieurs images décalées d'une fraction de pixel.
// Les feuilles et les cheveux découpés profitent en plus du multi-échantillonnage (voir HO.couverture).
(function (HO) {
  const T3 = window.THREE;
  // ---- Découpe adoucie des textures ajourées : la transparence devient une part des échantillons du pixel.
  // Vaut pour tout matériau à alphaTest, seulement quand la cible en cours est multi-échantillonnée (HO.couverture).
  HO.couverture = false;
  const P = T3.Material.prototype, at = Object.getOwnPropertyDescriptor(P, 'alphaTest'), soft = (m) => HO.couverture && m._alphaTest > 0 && !m.transparent;
  Object.defineProperty(P, 'alphaTest', { configurable: true, get() { return soft(this) ? this._alphaTest + 2 : this._alphaTest; }, set(v) { at.set.call(this, v >= 2 ? v - 2 : v); } }); // +2 : signal lu par le shader
  Object.defineProperty(P, 'alphaToCoverage', { configurable: true, get() { return soft(this); }, set() { /* décidé ici */ } });
  T3.ShaderChunk.alphatest_fragment = `#ifdef USE_ALPHATEST
    #ifdef DEPTH_PACKING
      if(diffuseColor.a<mod(alphaTest,2.))discard;
    #else
      float aCouv=(diffuseColor.a-mod(alphaTest,2.))/max(fwidth(diffuseColor.a),1e-4)+.5;if(aCouv<(alphaTest>=2.?.06:.5))discard;
    #endif
  #endif`;
  T3.ShaderChunk.output_fragment += `
  #ifdef USE_ALPHATEST
    if(alphaTest>=2.)gl_FragColor.a=clamp(aCouv,0.,1.);
  #endif`;

  // ---- SMAA en trois passes. Recherche des bouts d'arête deux pixels à la fois ; l'aire couverte est calculée, sans texture
  const edges = `varying vec2 q;uniform sampler2D s;uniform vec2 px;
    float D(vec3 a,vec2 o){vec3 t=abs(a-texture2D(s,q+o*px).rgb);return max(max(t.r,t.g),t.b);}
    void main(){vec3 c=texture2D(s,q).rgb;vec2 d=vec2(D(c,vec2(-1.,0.)),D(c,vec2(0.,-1.))),e=step(.07,d);if(e.x+e.y==0.){gl_FragColor=vec4(0.);return;}
      float m=max(max(max(d.x,d.y),max(D(c,vec2(1.,0.)),D(c,vec2(0.,1.)))),max(D(c,vec2(-2.,0.)),D(c,vec2(0.,-2.))));gl_FragColor=vec4(e*step(.5*m,d),0.,1.);}`;
  const weights = `varying vec2 q;uniform sampler2D s;uniform vec2 px;
    // Les quatre bits d'un échantillon bilinéaire : proche, voisin, proche rang d'avant, voisin rang d'avant
    vec4 bits(float v){v=floor(v*32.+.5);vec4 b;b.x=step(20.5,v);v-=b.x*21.;b.y=step(6.5,v);v-=b.y*7.;b.z=step(2.5,v);v-=b.z*3.;b.w=step(.5,v);return b;}
    // Distance au bout de l'arête ; ax = axe suivi, up = rang d'avant, sg = sens
    float find(vec2 ax,vec2 up,float sg){vec2 e=vec2(1.,0.);float k=0.;
      for(int i=0;i<SEEK;i++){vec2 o=ax*(sg<0.?-.25-2.*k:1.25+2.*k)+up*.125;e=texture2D(s,q+o*px).rg;if(ax.y>.5)e=e.yx;if(e.g<.8281||e.r>0.)break;k+=1.;}
      if(k>=float(SEEK))return sg<0.?2.*k-1.:2.*k;
      vec4 c=bits(e.r),t=bits(e.g);float n=0.;
      if(sg<0.){if(t.x>0.)n=1.;if(n>0.&&t.y>0.&&c.x+c.z==0.)n=2.;return max(2.*k+n-1.,0.);}
      if(t.x>0.&&c.x+c.z==0.)n=1.;if(n>0.&&t.y>0.&&c.y+c.w==0.)n=2.;return 2.*k+n;}
    float G(float t,float d){t=min(t,d*.5);return t-t*t/d;}
    // Hauteur du bout : -1 marche de ce côté, +1 de l'autre, 0 aucune ou les deux
    vec2 H(float v){v=floor(v*4.+.5);return vec2(v==3.?-1.:v==1.?1.:0.,v==4.?1.:0.);}
    vec2 area(float l,float r,float e1,float e2){vec2 a=H(e1),b=H(e2);if(a.y>0.&&b.y==0.)a.x=-b.x;if(b.y>0.&&a.y==0.)b.x=-a.x;float d=l+r+1.;
      float x=abs(a.x)*.5*(G(l+1.,d)-G(l,d)),y=abs(b.x)*.5*(G(r+1.,d)-G(r,d));if(a.x*b.x>0.){float k=clamp(d/32.,0.,1.);x=mix(sqrt(x*2.)*.5,x,k);y=mix(sqrt(y*2.)*.5,y,k);}
      return vec2(a.x<0.?x:0.,a.x>0.?x:0.)+vec2(b.x<0.?y:0.,b.x>0.?y:0.);}
    void main(){vec2 e=texture2D(s,q).rg;vec4 w=vec4(0.);
      if(e.g>0.){vec2 X=vec2(1.,0.),Y=vec2(0.,-1.);float l=find(X,Y,-1.),r=find(X,Y,1.);w.rg=area(l,r,texture2D(s,q+vec2(-l,-.25)*px).r,texture2D(s,q+vec2(r+1.,-.25)*px).r);}
      if(e.r>0.){vec2 X=vec2(0.,1.),Y=vec2(-1.,0.);float l=find(X,Y,-1.),r=find(X,Y,1.);w.ba=area(l,r,texture2D(s,q+vec2(-.25,-l)*px).g,texture2D(s,q+vec2(-.25,r+1.)*px).g);}
      gl_FragColor=w;}`;
  const blend = (last) => `varying vec2 q;uniform sampler2D s,w;uniform vec2 px;${last}
    void main(){vec4 a;a.xz=texture2D(w,q).xz;a.y=texture2D(w,q+vec2(0.,px.y)).g;a.w=texture2D(w,q+vec2(px.x,0.)).a;vec3 c=texture2D(s,q).rgb;
      if(a.x+a.y+a.z+a.w>1e-4){vec2 o=vec2(a.w>a.z?a.w:-a.z,a.y>a.x?a.y:-a.x);if(abs(o.x)>abs(o.y))o.y=0.;else o.x=0.;float k=abs(o.x+o.y);vec3 n=texture2D(s,q+sign(o)*px).rgb;c=sqrt(mix(c*c,n*n,k));}
      gl_FragColor=vec4(last(c),1.);}`;

  // ---- FXAA : une seule passe, pour les téléphones. La luminosité arrive toute prête dans l'alpha
  const fxaa = (last) => `varying vec2 q;uniform sampler2D s;uniform vec2 px;${last}
    float L(float x,float y){return texture2D(s,q+vec2(x,y)*px).a;}
    void main(){vec4 m=texture2D(s,q);float n=L(0.,1.),b=L(0.,-1.),e=L(1.,0.),w=L(-1.,0.),hi=max(m.a,max(max(n,b),max(e,w))),lo=min(m.a,min(min(n,b),min(e,w))),R=hi-lo;
      if(R<max(.045,hi*.11)){gl_FragColor=vec4(last(m.rgb),1.);return;}
      float nw=L(-1.,1.),ne=L(1.,1.),sw=L(-1.,-1.),se=L(1.,-1.);
      bool H=abs(nw+sw-2.*w)+2.*abs(n+b-2.*m.a)+abs(ne+se-2.*e)>=abs(nw+ne-2.*n)+2.*abs(w+e-2.*m.a)+abs(sw+se-2.*b);
      float l1=H?b:w,l2=H?n:e,g1=abs(l1-m.a),g2=abs(l2-m.a),g=.25*max(g1,g2),av=.5*((g1>=g2?l1:l2)+m.a);vec2 st=(H?vec2(0.,1.):vec2(1.,0.))*(g1>=g2?-1.:1.),ax=(H?vec2(1.,0.):vec2(0.,1.))*px;
      vec2 u=q+st*.5*px;float d1=0.,d2=0.,e1=0.,e2=0.;bool f1=false,f2=false;
      for(int i=0;i<7;i++){float k=i<1?1.:i<5?2.:i<6?4.:8.;if(!f1){d1+=k;e1=texture2D(s,u-ax*(d1-.5*step(1.5,d1))).a-av;f1=abs(e1)>=g;}if(!f2){d2+=k;e2=texture2D(s,u+ax*(d2-.5*step(1.5,d2))).a-av;f2=abs(e2)>=g;}if(f1&&f2)break;}
      bool c=d1<d2;float o=((c?e1:e2)<0.)!=(m.a-av<0.)?.5-min(d1,d2)/(d1+d2):0.;
      float x=clamp(abs((2.*(n+b+e+w)+nw+ne+sw+se)/12.-m.a)/R,0.,1.);x=x*x*(3.-2.*x);o=max(o,x*x*.6);
      gl_FragColor=vec4(last(texture2D(s,q+st*o*px).rgb),1.);}`;

  // ---- TAA : l'image précédente est reprojetée grâce à la profondeur, puis ramenée aux couleurs voisines du pixel.
  // Le pilote (corps) et les êtres vivants proches (mvA : place et rayon, mvB : recul et hauteur) sont suivis, le reste du monde est supposé fixe.
  const VIVANTS = 12, taa = `varying vec2 q;uniform sampler2D s,h,z;uniform mat4 inv,prev,corps;uniform vec4 moi,mvA[${VIVANTS}],mvB[${VIVANTS}];uniform vec2 px,jit;uniform float frais;
    vec3 T(vec3 c){c=vec3(c.r>0.?c.r:0.,c.g>0.?c.g:0.,c.b>0.?c.b:0.);c=vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));return c/(1.+c.x*.2);}
    vec3 R(vec3 c){c/=max(1.-c.x*.2,.004);return max(vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z),0.);}
    void main(){vec2 o=vec2(0.);float d=texture2D(z,q).r;for(int i=0;i<9;i++){vec2 k=vec2(float(i%3)-1.,float(i/3)-1.)*px;float e=texture2D(z,q+k).r;if(e<d){d=e;o=k;}}
      vec4 w=inv*vec4((q+o)*2.-1.,d*2.-1.,1.);vec3 p=w.xyz/w.w,r=p-moi.xyz;if(length(r.xz)<moi.w&&r.y>.04&&r.y<2.2)p=(corps*vec4(p,1.)).xyz;
      float vif=0.;for(int i=0;i<${VIVANTS};i++){vec4 A=mvA[i],V=mvB[i];if(A.w<=0.)break;vec3 G=p-A.xyz;if(dot(G.xz,G.xz)<A.w*A.w&&G.y>.03&&G.y<V.w){p+=V.xyz;vif=dot(V.xyz,V.xyz)>1e-6?.45:.22;break;}} // corps vivants : suivis, et rafraîchis plus vite car leurs membres bougent
      vec4 k=prev*vec4(p,1.);vec2 v=k.xy/k.w*.5+.5-o,mv=(v-q)/px;float m=length(mv);
      vec3 a=vec3(0.),b=vec3(0.),mn=vec3(9.),mx=vec3(-9.),c=vec3(0.);float W=0.;
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y));vec3 t=T(texture2D(s,q+g*px).rgb);a+=t;b+=t*t;mn=min(mn,t);mx=max(mx,t);g-=jit;float n=exp(-2.29*dot(g,g));c+=t*n;W+=n;}
      c/=W;a/=9.;if(frais>.5||k.w<=0.||v.x<0.||v.y<0.||v.x>1.||v.y>1.){gl_FragColor=vec4(R(c),k.w);return;}
      // Ancienne image lue avec un filtre qui ne la ramollit pas (Catmull-Rom en cinq lectures, adouci : pur, il fait naître un damier)
      vec2 u=v/px,f=fract(u-.5),t=u-f;vec2 w0=f*(-.5+f*(1.-.5*f))*.6,w3=f*f*(-.5+.5*f)*.6,w1=mix(1.-f,1.+f*f*(-2.5+1.5*f),.6),w2=mix(f,f*(.5+f*(2.-1.5*f)),.6),g=w1+w2,t0=(t-1.)*px,t3=(t+2.)*px,t1=(t+w2/g)*px;
      vec4 H=texture2D(h,vec2(t1.x,t0.y))*g.x*w0.y+texture2D(h,vec2(t0.x,t1.y))*w0.x*g.y+texture2D(h,t1)*g.x*g.y+texture2D(h,vec2(t3.x,t1.y))*w3.x*g.y+texture2D(h,vec2(t1.x,t3.y))*g.x*w3.y;
      H/=g.x*w0.y+w0.x*g.y+g.x*g.y+w3.x*g.y+g.x*w3.y;vec3 x=T(max(H.rgb,0.));
      float go=clamp(m*.5,0.,1.);vec3 e=sqrt(max(b/9.-a*a,0.))*mix(1.3,.9,go),lo=max(mn,a-e),hi=min(mx,a+e);lo=min(lo,c);hi=max(hi,c);
      vec3 cc=.5*(lo+hi),ex=.5*(hi-lo)+1e-4,dl=x-cc,q3=abs(dl/ex);float far=max(q3.x,max(q3.y,q3.z));if(far>1.)x=cc+dl/far;
      float seen=step(H.a,k.w*.94-.15)*step(k.w,900.),B=mix(.07,.12,clamp(m/12.,0.,1.));B=mix(B,.4,max(seen*go,clamp((far-1.5)*.12,0.,.6)));
      if(r.y>.12&&dot(r-vec3(0.,1.1,0.),r-vec3(0.,1.1,0.))<4.4)B=max(B,.3);B=max(B,vif); // gestes et armes vont trop vite pour l'accumulation
      gl_FragColor=vec4(R(mix(x,c,B)),k.w);}`;
  // ---- Agrandissement : l'image calculée plus petite que l'écran est posée dessus sans flou ni marches d'escalier (principe de FSR 1, AMD, licence MIT).
  // Les quatre points voisins donnent la direction du contour, puis douze points sont pondérés le long de ce contour. Une zone unie sort après quatre lectures.
  const agrandir = (last) => `varying vec2 q;uniform sampler2D s;uniform vec2 px;uniform float vif;${last}
    float Y(vec3 c){return dot(c,vec3(.3,.6,.1));}
    ivec2 I,M;vec3 T(int x,int y){return texelFetch(s,clamp(I+ivec2(x,y),ivec2(0),M),0).rgb;}
    vec2 D=vec2(0.),A,L2;float L=0.,lob,clp,W=0.,V=0.;vec3 S=vec3(0.),B=vec3(0.);
    // Pente et netteté du contour autour d'un point : h haut, g gauche, c centre, d droite, b bas
    void sens(float w,float h,float g,float c,float d,float b){vec2 e=vec2(d-g,b-h),m=max(abs(vec2(d-c,b-c)),abs(vec2(c-g,c-h))),l=clamp(abs(e)/max(m,1e-4),0.,1.);D+=e*w;L+=dot(l*l,vec2(w));}
    void pose(vec3 c,vec2 o){vec2 v=vec2(dot(o,A),dot(o,vec2(-A.y,A.x)))*L2;float d=min(dot(v,v),clp),a=.4*d-1.,b=lob*d-1.,w=(1.5625*a*a-.5625)*b*b,g=exp(-.7*dot(o,o));S+=c*w;W+=w;B+=c*g;V+=g;}
    void main(){vec2 p=q/px-.5,b=floor(p),f=p-b;I=ivec2(b);M=textureSize(s,0)-1;vec3 e=T(0,0),g=T(1,0),j=T(0,1),k=T(1,1),lo=min(min(e,g),min(j,k)),hi=max(max(e,g),max(j,k)),c;
      if(max(max(hi.r-lo.r,hi.g-lo.g),hi.b-lo.b)<.016)c=mix(mix(e,g,f.x),mix(j,k,f.x),f.y);
      else{vec3 b0=T(0,-1),c0=T(1,-1),e0=T(-1,0),h0=T(2,0),i0=T(-1,1),l0=T(2,1),n0=T(0,2),o0=T(1,2);float ye=Y(e),yg=Y(g),yj=Y(j),yk=Y(k);
        sens((1.-f.x)*(1.-f.y),Y(b0),Y(e0),ye,yg,yj);sens(f.x*(1.-f.y),Y(c0),ye,yg,Y(h0),yk);sens((1.-f.x)*f.y,ye,Y(i0),yj,yk,Y(n0));sens(f.x*f.y,yg,yj,yk,Y(l0),Y(o0));
        float n=dot(D,D);A=n<3e-5?vec2(1.,0.):D*inversesqrt(n);L*=.5;L*=L;float et=1./max(abs(A.x),abs(A.y));L2=vec2(1.+(et-1.)*L,1.-.5*L);lob=.5-.29*L;clp=1./lob;
        pose(b0,vec2(0.,-1.)-f);pose(c0,vec2(1.,-1.)-f);pose(e0,vec2(-1.,0.)-f);pose(e,-f);pose(g,vec2(1.,0.)-f);pose(h0,vec2(2.,0.)-f);pose(i0,vec2(-1.,1.)-f);pose(j,vec2(0.,1.)-f);pose(k,vec2(1.)-f);pose(l0,vec2(2.,1.)-f);pose(n0,vec2(0.,2.)-f);pose(o0,vec2(1.,2.)-f);
        c=S/W;c+=(c-B/V)*vif;c=clamp(c,lo,hi);} // bornée par les quatre voisins : aucun liseré
      gl_FragColor=vec4(last(c),1.);}`;
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  HO.AA = { agrandir, VIVANTS, edges, weights, blend, fxaa, taa, jitter: Array.from({ length: 16 }, (_, i) => [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5]) };
})(window.HO);
