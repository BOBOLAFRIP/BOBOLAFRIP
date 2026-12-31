// Sol du continent : mélange des matières peintes selon le biome, la pente, l'altitude, l'eau et les chemins.
(function (HO) {
  const T3 = window.THREE, f = (x) => x.toFixed(4), L = {}; HO.MATIERES.forEach((n, i) => { L[n] = i.toFixed(1); });
  // Taille d'un motif au sol en mètres, et liberté de rotation (radians) entre deux copies
  const S = { sol: [2.4, 6.3], herbe: [2.2, 6.3], sable: [3.4, 0.5], neige: [4.6, 0.7], basalte: [4.2, 6.3], boue: [3.2, 6.3], cristal: [3.4, 6.3], chemin: [2.6, 6.3] }, arg = (n) => `${L[n]},${f(1 / S[n][0])},${f(S[n][1])}`;
  HO.niveau = (g) => { const k = ['Léger', 'Moyen', 'Maximum'].indexOf(g.name); return k < 0 ? 2 : k; }; // 0 = téléphone modeste, 2 = parallaxe et scintillements complets

  // Grain fin des pierres et des bois tout près de l'œil (motif neutre de la croûte de neige)
  HO.GRAIN = (P) => `{float pr=smoothstep(5.5,1.2,length(vViewPosition));if(pr>.01){vec4 a2;vec3 n2;float h2;mTri(${L.neige},${L.neige},${P}*1.9,wn,a2,n2,h2);mN=normalize(mN+(n2-wn)*.7*pr);mA.rgb*=1.+(h2-.32)*1.3*pr;}}`;

  const PARS = (ql) => `
    #define QL ${ql}
    uniform highp sampler2D mBr;uniform vec3 sunD;vec2 gP,gX,gY,gT;vec4 mA;vec3 mN;float mH,gD,gK,gL,gS,gO=1.,gSnow=0.,gCry=0.;
    float nz(float v){return clamp((v-.515)*2.3+.5,0.,1.);}
    // Copie numéro i du motif : décalée et tournée au hasard ; b.xy = pente dans les axes du monde
    mat2 tourne(float L,float ro,float i,out vec2 o){vec3 k=fract(sin(vec3(i*12.9898+L*4.17,i*78.233+L*1.7,i*39.425+L*9.1))*4375.85);float a=(k.x-.5)*ro,c=cos(a),s=sin(a);o=k.yz;return mat2(c,s,-s,c);}
    void copie(float L,float s,float ro,float i,out vec4 a,out vec4 b){vec2 o;mat2 R=tourne(L,ro,i,o);vec3 q=vec3(R*gP*s+o,L);vec2 x=R*gX*s,y=R*gY*s;a=textureGrad(mTA,q,x,y);b=textureGrad(mTB,q,x,y);a.rgb*=a.rgb;b.xy=(b.xy*2.-1.)*R;}
    // Une matière sans répétition visible : la copie change le long d'un bruit doux, les deux se mêlent selon leur relief
    void nappe(float L,float s,float ro,out vec4 a,out vec4 b){float k=gK+L*.618,i=floor(k),g=k-i-.5;const float Z=${ql ? '.17' : '.08'};copie(L,s,ro,g<Z?i:i+1.,a,b);if(abs(g)<Z){vec4 c,d;copie(L,s,ro,i+1.,c,d);float t=smoothstep(-.45*Z,.45*Z,g+(d.a-b.a)*Z*.9);a=mix(a,c,t);b=mix(b,d,t);}}
    // Pose une matière sur les autres ; w = quantité, son relief décide du bord (creux = -1 : remplit d'abord les creux)
    void pose(float L,float s,float ro,float w,float dur,vec3 teinte,float creux){if(w<.006)return;vec4 a,b;nappe(L,s,ro,a,b);a.rgb*=teinte;float k=w>.994?1.:smoothstep(.5-dur,.5+dur,w+(creux<0.?(.5-mH)*.9+(b.a-.5)*.25:b.a-mH)*min(1.,4.2*w*(1.-w)));mA=mix(mA,a,k);mH=mix(mH,b.a,k);gT=mix(gT,b.xy,k);if(k>.5){gL=L;gS=s;}}
    float h1(vec2 i,float k){return h3(vec3(mod(i,331.),k*7.+1.));}`;

  const MAIN = (WATER) => `
    vec4 bi=vBio;mN=wn;mA=vec4(0.);mH=.5;gT=vec2(0.);gD=length(vWP-cameraPosition);gP=vWP.xz;gX=dFdx(gP);gY=dFdy(gP);gL=${L.sol};gS=.4;
    vec4 m0=texture2D(mBr,gP*.0231+.13),m1=texture2D(mBr,gP*mat2(.8,.6,-.6,.8)*.0049),m2=texture2D(mBr,gP*mat2(.6,-.8,.8,.6)*.0367+.4);gK=m0.g*9.+m1.g*4.;
    float big=nz(m1.r*.62+m2.r*.38),med=nz(m2.g),foret=clamp(1.-bi.x-bi.y-bi.z-bi.w-vCry,0.,1.);
    float pente=wn.y+(med-.5)*.05,st0=smoothstep(.87,.72,pente),plat=1.-st0;
    float route=smoothstep(.30,.72,vRoad+(m2.r-.515)*.55)*(1.-.0),burn0=smoothstep(1.02,1.75,vRoad);
    float eau=vWP.y-${f(WATER)},plage=smoothstep(.85,.12,eau+(med-.5)*.6)*smoothstep(.45,.75,wn.y)*(1.-burn0);
    vec3 roux=mix(vec3(.86,1.02,.92),vec3(1.30,1.10,.70),smoothstep(.35,.85,big));
    float pre=smoothstep(.385,.440,m2.g*.6+m1.g*.4+(m0.r-.515)*.10)*smoothstep(.70,.86,wn.y);
    #if QL>1
    // Parallaxe : on avance le long du regard dans le relief de la matière dominante
    if(gD<15.&&st0<.6){vec3 V=(cameraPosition-vWP)/gD;float q=bi.x,A=${L.sable},s=${f(1 / S.sable[0])},ro=${f(S.sable[1])},dp=.035;if(bi.y>q){q=bi.y;A=${L.neige};s=${f(1 / S.neige[0])};ro=${f(S.neige[1])};dp=.045;}if(bi.z>q){q=bi.z;A=${L.basalte};s=${f(1 / S.basalte[0])};ro=6.3;dp=.11;}if(bi.w>q){q=bi.w;A=${L.boue};s=${f(1 / S.boue[0])};ro=6.3;dp=.04;}if(vCry>q){q=vCry;A=${L.cristal};s=${f(1 / S.cristal[0])};ro=6.3;dp=.09;}if(foret>q){q=foret;A=${L.herbe};s=${f(1 / S.herbe[0])};ro=6.3;dp=.040;if(pre<.5){A=${L.sol};s=${f(1 / S.sol[0])};}}if(route>.5){A=${L.chemin};s=${f(1 / S.chemin[0])};ro=6.3;dp=.035;q=1.;}
      float k=gK+A*.618,i=floor(k),g=k-i-.5;if(g>0.)i+=1.;float Y=max(dot(V,wn),.22);mat2 R;vec2 o;dp*=smoothstep(15.,7.,gD)*smoothstep(0.,.22,abs(g))*smoothstep(.55,.85,q)*(1.-st0)*(1.-plage);if(dp>.002){R=tourne(A,ro,i,o)*s;float ni=.5*log2(max(abs(gX.x*gY.y-gX.y*gY.x),1e-12))+log2(s*float(textureSize(mTB,0).x));
        #define haut(P) textureLod(mTB,vec3(R*(P)+o,A),ni).a
        int n=int(mix(16.,7.,Y));float dz=1./float(n),z=1.,hp=0.,h=0.,zp=1.;vec2 st=-V.xz/Y*dp*dz,p=gP;for(int j=0;j<17;j++){h=haut(p);if(h>=z||j>=n)break;hp=h;zp=z;z-=dz;p+=st;}float a=h-z,b=zp-hp;p-=st*clamp(a/max(a+b,1e-3),0.,1.);gP=p;
        // Ombre fine du relief sur lui-même
        vec2 l=sunD.xz/max(sunD.y,.15)*dp;float h0=haut(p),oc=0.;for(int j=1;j<4;j++){float t=float(j)*.16;oc=max(oc,haut(p+l*t)-h0-t);}gO=1.-smoothstep(.0,.20,oc)*smoothstep(12.,6.,gD)*.8;}}
    #endif
    float gz=nz(m1.g);
    if(st0<.995&&route<.995){
      if(foret>.006){if(pre<.995)pose(${arg('sol')},1.,.2,mix(vec3(1.),roux,.5),1.);pose(${arg('herbe')},pre,.13,roux*1.18,1.);}
      if(bi.w>.006){float mo=smoothstep(.36,.62,m2.r*.75+m1.g*.25+(eau-.8)*.05);vec4 A0=mA;vec2 T0=gT;float H0=mH;pose(${arg('boue')},1.,.2,vec3(.95,1.02,.86),1.);pose(${arg('herbe')},mo*.97,.16,mix(vec3(.48,.80,.62),vec3(.80,.95,.62),big),1.);float k=smoothstep(.3,.7,bi.w+(m2.g-.515)*.5);mA=mix(A0,mA,k);gT=mix(T0,gT,k);mH=mix(H0,mH,k);}
      pose(${arg('sable')},clamp(bi.x+(med-.5)*.5*min(1.,4.*bi.x*(1.-bi.x)),0.,1.),.12,mix(vec3(.86,.78,.70),vec3(1.10,1.08,1.02),big),-1.);
      pose(${arg('basalte')},clamp(bi.z+(med-.5)*.5*min(1.,4.*bi.z*(1.-bi.z)),0.,1.),.12,mix(vec3(.75,.75,.80),vec3(1.35,1.18,1.08),big),1.);
      pose(${arg('cristal')},clamp(vCry+(med-.5)*.5*min(1.,4.*vCry*(1.-vCry)),0.,1.),.12,mix(mix(vec3(.38,.86,.92),vec3(1.05,1.,.98),smoothstep(.22,.55,big)),vec3(1.70,1.32,.98),smoothstep(.55,.85,nz(m1.g))),1.);
      if(vCry>.05)pose(${arg('herbe')},smoothstep(.47,.55,m1.g*.45+m2.r*.55)*vCry*smoothstep(.80,.92,wn.y)*.96,.16,mix(vec3(.75,.78,4.2),vec3(.62,1.15,3.6),big),1.);}
    // Chemins : terre tassée, teintée par la région, avec deux ornières
    if(route>.006&&st0<.995){pose(${arg('chemin')},route,.17,mix(mix(mix(vec3(.92,.90,.86),vec3(1.12,1.06,.95),big),vec3(1.55,1.38,1.12),bi.x),vec3(.42,.38,.40),bi.z)*mix(vec3(1.),vec3(.72,.76,1.55),vCry)*(1.-.35*bi.w),1.);float o=smoothstep(.15,.03,abs(vRoad-.84+(m0.r-.515)*.12))*route*(1.-burn0)*(.45+.55*med);mA.rgb*=1.-.46*o;mA.a=mix(mA.a,.66,o*.7);mH-=o*.12;gT*=1.-.6*o;}
    // Rivage : sable humide, vase au marais
    if(plage>.006&&st0<.995)pose(${arg('sable')},plage*.98*(1.-bi.w)*(1.-bi.y*.9)*(1.-bi.z)*(1.-vCry*.6),.14,vec3(.70,.70,.66),-1.);
    mN=normalize(wn+vec3(gT.x,0.,gT.y)*.95);
    // Falaises : strates projetées sur trois axes, colonnes décalées pour ne jamais se répéter
    float st=smoothstep(.40,.60,st0+(.5-mH)*.35*min(1.,4.*st0*(1.-st0)));
    // elles ondulent, penchent et changent d'épaisseur : le motif ne se relit plus d'un étage à l'autre
    if(st>.004){vec4 a1;vec3 n1;float r1;vec3 wr=normalize(wn*vec3(1.,.8,1.)),p=vWP*${f(1 / 7.5)};p.y+=(m1.g-.5)*1.5+(m2.g-.515)*.35+dot(vWP.xz,vec2(.011,-.008))+.24*sin(vWP.y*.19+m1.r*14.);
      #if QL>0
      float k=gK*.6+vWP.y*.01,i=floor(k),g=k-i-.5,o=fract(sin((g<.14?i:i+1.)*12.99)*437.5);mTri(${L.roche},${L.roche},p+vec3(o,0.,o),wr,a1,n1,r1);if(abs(g)<.14){vec4 a2;vec3 n2;float r2;o=fract(sin((i+1.)*12.99)*437.5);mTri(${L.roche},${L.roche},p+vec3(o,0.,o),wr,a2,n2,r2);float t=smoothstep(-.07,.07,g+(r2-r1)*.12);a1=mix(a1,a2,t);n1=normalize(mix(n1,n2,t));r1=mix(r1,r2,t);}
      #else
      mTri(${L.roche},${L.roche},p,wr,a1,n1,r1);
      #endif
      float bande=nz(texture2D(mBr,vec2((gP.x+gP.y)*.0021,vWP.y*.031)).r);a1.rgb*=mix(vec3(.70,.70,.74),vec3(1.22,1.14,1.04),bande);n1=normalize(n1-wr+wn);
      // Coulées sombres et grandes taches : la paroi varie à l'échelle du regard, pas seulement du motif
      vec2 cu=vec2(abs(wn.x)>abs(wn.z)?gP.y:gP.x,vWP.y);a1.rgb*=mix(.58,1.10,smoothstep(.41,.57,texture2D(mBr,cu*vec2(.047,.0041)+m1.r*.2).r))*mix(.72,1.16,nz(texture2D(mBr,cu*vec2(.0093,.0171)+.31).g));
      a1.rgb=mix(a1.rgb,dot(a1.rgb,vec3(.30,.52,.18))*mix(vec3(1.02,1.,.94),vec3(.92,1.06,1.30),bi.y),mix(.35*(1.-bi.x),.86,bi.y));
      a1.rgb*=mix(mix(mix(vec3(1.),vec3(1.9,1.12,.62),bi.x),vec3(.27,.245,.255),bi.z),vec3(.85,.72,1.45),vCry);a1.rgb=mix(a1.rgb,a1.rgb*vec3(.62,.80,.60),bi.w*.7);
      mA=mix(mA,a1,st);mN=normalize(mix(mN,n1,st));mH=mix(mH,r1,st);if(st>.5){gL=${L.roche};gS=${f(1 / 7.5)};gO=1.;}}
    // Neige : posée sur tout ce qui est assez plat, d'abord dans les creux
    if(bi.y>.006){float sn=bi.y*smoothstep(.52,.76,wn.y+(big-.5)*.10+(.5-mH)*.16)*(1.-.40*smoothstep(.45,.75,route));sn=clamp(sn+(med-.5)*.5*min(1.,4.*sn*(1.-sn)),0.,1.);vec3 T=vec3(gT,0.);vec4 A0=mA;float H0=mH;gT=vec2(0.);mA=vec4(0.);mH=.5;pose(${arg('neige')},1.,.1,mix(vec3(.80,.85,.92),vec3(.93,.92,.91),big),1.);float k=sn>.994?1.:smoothstep(.36,.64,sn+(.5-H0)*.9*min(1.,4.*sn*(1.-sn)));mA=mix(A0,mA,k);mN=normalize(mix(mN,normalize(wn+vec3(gT.x,0.,gT.y)),k));mH=mix(H0,mH,k);gSnow=k;}
    gCry=vCry*(1.-st)*(1.-route);
    #if QL>0
    // Grain fin tout près de l'œil
    float pres=smoothstep(7.,1.6,gD);if(pres>.01&&gL!=${L.herbe}){vec3 aw=abs(wn);vec2 u=gP,x=gX,y=gY;if(st>.5&&aw.y<max(aw.x,aw.z)){u=aw.x>aw.z?vWP.zy:vWP.xy;x=dFdx(u);y=dFdy(u);}float s=gS*(gL==${L.roche}?9.3:5.3);vec4 b=textureGrad(mTB,vec3(u.yx*s,gSnow>.5?${L.sable}:gL),x.yx*s,y.yx*s);vec2 t=(b.yx*2.-1.)*pres*(gSnow>.5?.22:.5);mN=normalize(mN+(st>.5&&aw.y<max(aw.x,aw.z)?(aw.x>aw.z?vec3(0.,t.y,t.x):vec3(t.x,t.y,0.)):vec3(t.x,0.,t.y)));mA.rgb*=1.+(b.a-.42)*(gSnow>.5?.12:.55)*pres;}
    #endif
    // Bord de l'eau : mouillé, plus sombre et plus lisse
    float mou=smoothstep(.42,.04,eau+(mH-.45)*.35)*smoothstep(-6.,-2.,eau)*(1.-burn0)*(1.-gSnow*.6);mA.rgb*=mix(1.,.46,mou);mA.a=mix(mA.a,.20+.25*mH,mou*.85);
    mA.rgb*=mix(1.,.86+.30*big,.6);
    // Terres de cendre : les fissures rougeoient par plaques
    if(bi.z>.01){float reg=smoothstep(.50,.70,m1.g*.5+m2.r*.5)*bi.z*(1.-st)*(1.-route*.96),c=abs(m0.r-.515),ve=smoothstep(.022,.003,c)*smoothstep(.30,.55,nz(m1.r));float cr=mix(smoothstep(.25,.05,mH),.022,smoothstep(12.,45.,gD)),fl=mix(smoothstep(.56,.34,mH),.36,smoothstep(14.,55.,gD));float bat=.78+.22*sin(kT*.9+m0.g*30.);hotE+=(vec3(3.4,.60,.06)*cr*reg*1.1+vec3(2.9,.50,.045)*fl*ve*bi.z*(1.-st)*(1.-route*.7))*bat;}
    if(gCry>.01)hotE+=vec3(.34,.16,1.05)*mix(smoothstep(.30,.12,mH),.05,smoothstep(12.,45.,gD))*gCry*(.55+.45*sin(kT*.7+m0.r*40.))*smoothstep(.45,.75,nz(m1.g));
    float burn=smoothstep(1.02,1.75,vRoad+(mH-.5)*.35)*mix(.25,1.,smoothstep(.25,.6,wn.y)),lv=smoothstep(2.1,2.55,vRoad+(m0.g-.515)*2.4*step(1.2,vRoad)+(m0.a+m0.b)*1.5)*smoothstep(.45,.75,wn.y);mA.rgb*=1.-.82*burn;mA.a=mix(mA.a,.95,burn);
    if(lv>.01){vec2 q=gP*.055+vec2(kT*.004,kT*.0025);float n=texture2D(mBr,q+(texture2D(mBr,gP*.021-kT*.0016).rg-.5)*.35).r,n2=texture2D(mBr,gP*.17+(n-.5)*.4-kT*.003).r;float cr=smoothstep(.33,.49,n*.62+n2*.38)*.96+.04*n2,fe=smoothstep(.026,.0,abs(n2-.515))*.55;hotE+=mix(mix(vec3(1.35,.17,.012),vec3(3.1,.66,.07),smoothstep(.40,.31,n*.55+n2*.45)),vec3(.20,.014,.003)*smoothstep(.62,.40,n)+vec3(2.4,.42,.05)*fe*smoothstep(.70,.45,n),cr)*lv;mA.rgb=mix(mA.rgb,vec3(.055,.045,.043)*(.4+1.2*texture2D(mBr,gP*.6+n).r),lv);mA.a=mix(mA.a,mix(.95,.55,cr),lv);}
    for(int i=0;i<6;i++){vec4 h=hot[i];if(h.w<.01)continue;float d=length(vWP.xz-h.xy)/h.z;if(d<1.25){float c=abs(fbm(vWP*1.1)-.5);float g=smoothstep(.075*h.w,.0,c)+smoothstep(.75,.0,d)*h.w*h.w*.55*(1.-mH);hotE+=vec3(5.,1.15,.18)*g*h.w*smoothstep(1.2,.5,d);}}
    if(wave.w>.01){float d=length(vWP.xz-wave.xy)-wave.z;hotE+=vec3(.25,2.2,1.5)*wave.w*(smoothstep(1.4,0.,abs(d))*.6+smoothstep(.03,0.,abs(fbm(vWP*.8)-.5))*smoothstep(.5,-1.,d)*smoothstep(-12.,-1.,d)*1.6);}`;

  // Grains de lumière : chaque case tient un petit miroir orienté au hasard, éclairé par le vrai soleil (ombres comprises)
  const END = (ql) => `
    reflectedLight.directDiffuse*=gO;reflectedLight.directSpecular*=gO*.3;reflectedLight.indirectDiffuse*=mix(.72,1.06,smoothstep(.05,.55,mH));
    reflectedLight.directSpecular*=1.-.62*gCry-.35*gSnow;float ecl=max(gSnow,gCry*.8);if(ecl>.05&&gD<${ql > 1 ? '34.' : ql ? '22.' : '12.'}){float lv2=exp2(floor(log2(max(gD/3.2,1.))));vec2 p=vWP.xz*mix(105.,48.,gCry)/lv2,i=floor(p);float a=h1(i,1.),b=h1(i,2.),c=h1(i,3.);vec3 H=normalize(inverseTransformDirection(directLight.direction,viewMatrix)+normalize(cameraPosition-vWP)),r=normalize(mN+vec3(a-.5,(c-.5)*.4,b-.5)*1.25);
      float g=pow(max(dot(r,H),0.),620.)*smoothstep(.46,.12,length(fract(p)-.5-(vec2(b,c)-.5)*.3));reflectedLight.directSpecular+=directLight.color*g*ecl*mix(vec3(1.9),vec3(2.2,1.6,3.4),gCry)*smoothstep(${ql > 1 ? '34.,20.' : ql ? '22.,12.' : '12.,7.'},gD);}`;

  HO.makeSol = (matter, tex, ql, WATER, u) => matter('sol' + ql, 'sol', 'roche', 5, 8, { color: '#ffffff' }, HO.solRues ? HO.solRues(MAIN(WATER), ql) : MAIN(WATER), 0, { nu: true, u: Object.assign({ mBr: { value: tex.bruit } }, HO.RUES_U, u), attr: 'attribute vec4 bio;attribute float cry;', pars: 'uniform vec4 hot[6],wave;varying vec4 vBio;varying float vCry;', lib: PARS(ql) + (HO.RUES_LIB || ''), end: END(ql) + (HO.RUES_FIN || ''), begin: '@\n vBio=bio;vCry=cry;if(wave.w>.01){float d=length(position.xz-wave.xy)-wave.z;transformed.y+=exp(-d*d*.35)*wave.w*1.1;}' });
})(window.HO);
