// Matières peintes par la carte graphique au chargement : 14 surfaces, rangées dans deux tableaux de textures.
// A = couleur (racine carrée) + rugosité, B = normale + hauteur. Tout se raccorde sur les bords.
// Un tableau n'occupe qu'une entrée de shader : n'importe quel matériau peut mélanger toutes les matières.
(function (HO) {
  const T3 = window.THREE, MAX = 1792; // 14 × 2 × 1792² × 4 octets × 4/3 = 480 Mo
  const LIB = `precision highp float;precision highp int;precision highp sampler2D;in vec2 q;uniform float px;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
    #define TAU 6.2831853
    uint hu(uvec2 v){v=v*1664525u+1013904223u;v.x+=v.y*1664525u;v.y+=v.x*1664525u;v^=v>>16u;v.x+=v.y*1664525u;v.y+=v.x*1664525u;return v.x^(v.y>>16u);}
    float hs(vec2 p,vec2 per){return float(hu(uvec2(mod(p,per)))>>8u)/16777215.;}float hs(vec2 p,float per){return hs(p,vec2(per));}
    vec4 h4(vec2 p,vec2 per,float sd){p=mod(p,per);uvec4 v=uvec4(uint(p.x),uint(p.y),uint(sd),7u)*1664525u+1013904223u;v.x+=v.y*v.w;v.y+=v.z*v.x;v.z+=v.x*v.y;v.w+=v.y*v.z;v^=v>>16u;v.x+=v.y*v.w;v.y+=v.z*v.x;v.z+=v.x*v.y;v.w+=v.y*v.z;return vec4(v>>8u)/16777215.;}
    float vn(vec2 u,vec2 per){vec2 p=u*per,i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hs(i,per),hs(i+vec2(1,0),per),f.x),mix(hs(i+vec2(0,1),per),hs(i+vec2(1,1),per),f.x),f.y);}float vn(vec2 u,float per){return vn(u,vec2(per));}
    float fb(vec2 u,vec2 per,int n){float a=.5,s=0.;for(int i=0;i<n;i++){s+=a*vn(u,per);a*=.52;per*=2.;}return s;}float fb(vec2 u,float per,int n){return fb(u,vec2(per),n);}
    // Cellules : distances aux deux plus proches centres, identifiant, vecteur vers le centre
    vec3 vo(vec2 u,vec2 per,out vec2 c){vec2 p=u*per,i=floor(p),f=p-i;vec2 d=vec2(9.);float id=0.;c=vec2(0.);
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);float h=hs(i+g,per);vec2 o=g+.12+.76*vec2(h,hs(i+g+57.,per))-f;float r=dot(o,o);if(r<d.x){d.y=d.x;d.x=r;id=h;c=o;}else d.y=min(d.y,r);}
      return vec3(sqrt(d),fract(id*7.13));}
    vec3 vo(vec2 u,float per){vec2 c;return vo(u,vec2(per),c);}
    float ss(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}
    float crack(vec2 u,float per,float w,int n){return ss(w,0.,abs(fb(u,per,n)-.5));}
    vec3 pal(float k,vec3 a,vec3 b,vec3 c){return k<.5?mix(a,b,k*2.):mix(b,c,k*2.-1.);}`;
  // Semis d'objets : une graine par case, le plus haut gagne. Renvoie (hauteur, identifiant, abscisse, écart)
  const scat = (name, body) => `vec4 ${name}(vec2 u,float per,float sd){vec2 p=u*per,i=floor(p);vec4 b=vec4(-1.,0.,0.,0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=i+vec2(x,y);vec4 k=h4(g,vec2(per),sd);float a=k.z*TAU,ca=cos(a),sa=sin(a),r=fract(k.w*91.7);vec2 d=p-g-k.xy,q=vec2(ca*d.x+sa*d.y,ca*d.y-sa*d.x);float h=-1.,t=0.;${body}if(h>b.x)b=vec4(h,k.w,t,q.y);}return b;}`;
  const BRIN = scat('brin', 't=q.x/.96+.5;if(t>0.&&t<1.){float w=(.05+.05*r)*pow(1.-t,.6)*ss(-.05,.15,t),e=abs(q.y-(r-.5)*.9*t*t+.1*(r-.5))/w;if(e<1.)h=(.25+.75*ss(0.,.6,t)-.25*ss(.7,1.,t))*(.55+.45*k.w)*(1.-.35*e*e);}');
  // Gazon : brins fins, couchés par mèches dans un même sens
  const GAZON = scat('gazon', 'float a2=(vn(g/per+.03,5.)-.5)*9.+(k.z-.5)*2.3;ca=cos(a2);sa=sin(a2);q=vec2(ca*d.x+sa*d.y,ca*d.y-sa*d.x);t=q.x/1.0+.5;if(t>0.&&t<1.){float w=(.030+.030*r)*pow(1.-t,.55)*ss(-.05,.15,t),e=abs(q.y-(r-.5)*.8*t*t+.1*(r-.5))/w;if(e<1.)h=(.25+.75*ss(0.,.6,t)-.25*ss(.7,1.,t))*(.55+.45*k.w)*(1.-.35*e*e);}');
  const FEUILLE = scat('feuille', `float s=.30+.16*r;vec2 v=q/s;t=v.x;if(abs(v.x)<1.){float w=.52*(1.-v.x*v.x)*(1.+.05*sin(v.x*24.+k.w*9.))*(1.-.25*v.x),e=abs(v.y)/max(w,1e-3);if(e<1.){float ri=ss(.07,.0,abs(v.y)),ve=ss(.75,1.,sin((v.x+abs(v.y)*.9)*22.));h=.55+.25*sin(v.x*2.4+k.w*6.)+.32*e*e*(r-.25)+ri*.10+ve*.05*(1.-e)-.25*ss(.86,1.,e);t=ri*.6+ve*.35*(1.-e)+2.*ss(.8,1.,e);}}if(abs(v.y)<.035&&v.x>=1.&&v.x<1.5){h=.3;t=.6;}`);
  const CAILLOU = scat('caillou', 'float s=.16+.24*r*r;float an=atan(q.y,q.x);float R=s*(1.+.16*sin(an*2.+k.w*9.)+.09*sin(an*5.+k.x*20.));float e=length(q*vec2(1.,1.25))/R;if(e<1.){h=pow(1.-pow(e,2.6),.5)*(.5+.5*r);t=1.-e;}');
  const TREFLE = scat('trefle', 'float R=length(q)/.42;float an=atan(q.y,q.x),l=abs(cos(an*1.5));if(R<.35+.65*pow(l,.6)){h=.6+.4*k.w-.25*R*R+.12*l;t=ss(.12,.0,abs(R-.55-.1*l));}');
  const BRANCHE = scat('branche', 't=q.x/.98+.5;float c=q.y+.05*sin(q.x*9.+k.w*20.);float w=.022+.02*r;if(t>0.&&t<1.&&abs(c)<w)h=sqrt(1.-c*c/w/w)*.8;');
  const LICHEN = scat('lichen', 'float an=atan(q.y,q.x);float s=(.14+.3*r)*(1.+.16*sin(an*3.+k.w*30.)+.10*sin(an*7.+k.x*30.)+.08*sin(an*17.+k.y*30.));float e=length(q)/s;if(e<1.){h=1.-e*.5;t=ss(1.,.82,e)*(.5+.5*ss(.3,.9,e));}');

  // Chaque matière : k = relief (hauteur / largeur du motif), cav = ombre des creux, src = void M(vec2 u,out float h,out vec3 c,out float r)
  const MAT = {
    // Sous-bois : terreau, feuilles mortes, brindilles, mousse
    sol: { k: 0.026, cav: 0.9, lib: FEUILLE + CAILLOU + BRANCHE, src: `
      vec3 g=vo(u+.02*fb(u,20.,3),70.),g2=vo(u+.37,150.);float n=fb(u,6.,8),gr=ss(.75,.1,g.x)*.10+ss(.7,.1,g2.x)*.06;h=.10+n*.32+gr;c=mix(vec3(.055,.036,.022),vec3(.15,.10,.06),ss(.3,.75,n))*(.55+.5*g.z+.5*vn(u,700.)*g2.z);r=.96;
      float mo=ss(.50,.62,fb(u+.31,5.,6));float mh=fb(u,150.,3);h+=mo*(.05+.10*mh);c=mix(c,mix(vec3(.035,.06,.014),vec3(.15,.21,.045),ss(.25,.7,mh)),mo*.9);
      vec4 p=caillou(u,17.,3.);if(p.x>.0&&p.y>.72&&p.x*.24+.2>h){h=.2+p.x*.24;c=mix(vec3(.17,.155,.135),vec3(.28,.25,.21),fract(p.y*23.))*(.65+.5*fb(u,90.,3));r=.8;}
      vec4 b=branche(u,5.,8.);if(b.x>0.&&b.y>.45&&h<.62){h=.38+b.x*.20;c=mix(vec3(.09,.058,.036),vec3(.21,.15,.10),b.x*vn(u*vec2(1.),500.));r=.9;}
      for(int l=0;l<4;l++){vec4 f=feuille(u,9.,20.+float(l));float id=fract(f.y*17.3);if(f.x>0.&&id<.46-.30*mo){float H=.34+float(l)*.09+f.x*.16;if(H>h){h=H;vec3 k=pal(fract(f.y*53.),vec3(.36,.055,.020),vec3(.42,.175,.035),vec3(.165,.090,.048));c=k*(.62+.5*vn(u,220.))*(1.+.35*min(f.z,1.))*(f.z>2.?.6:1.);r=.62+.2*vn(u,90.);}}}` },
    // Falaise : strates en gradins, fissures, lichens
    roche: { k: 0.055, cav: 0.9, lib: LICHEN, src: `
      float wp=(fb(u,2.,5)-.5)*.16+(fb(u+.5,vec2(9.,14.),5)-.5)*.035;float y=u.y+wp;float s1=y*6.,b1=floor(s1),f1=s1-b1;float w1=hs(vec2(b1,3.),vec2(6.,99.));float s2=y*20.,b2=floor(s2),f2=s2-b2,w2=hs(vec2(b2,9.),vec2(20.,99.));float s3=y*64.+(fb(u,vec2(12.,30.),3)-.5)*2.,f3=fract(s3),w3=hs(vec2(floor(s3),5.),vec2(64.,99.));
      float led=ss(0.,.07,f1)*(1.-.55*f1),le2=ss(0.,.14,f2)*(1.-.45*f2)*ss(1.,.9,f2),le3=ss(0.,.3,f3)*ss(1.,.6,f3);
      vec2 cc;vec3 a=vo(vec2(u.x+w1*.61+.05*(fb(u,vec2(9.,5.),5)-.5),y),vec2(5.,3.),cc);vec3 a2=vo(vec2(u.x+w2*.4+.05*(fb(u,vec2(20.,11.),4)-.5),y),vec2(9.,10.),cc);float act=ss(.42,.55,fb(u+.9,vec2(4.,6.),4));
      float cr=mix(1.,ss(.0,.042,a.y-a.x),ss(.40,.56,fb(u+.55,vec2(3.,4.),5))),c2=mix(1.,ss(0.,.05,a2.y-a2.x),act),n=fb(u,8.,8),gn=fb(u,120.,4),ch=fb(u+.21,vec2(26.,17.),5);
      h=.24+(w1-.5)*.34+led*.24+(w2-.5)*.13+le2*.10+le3*.035*w3+(a.z-.5)*.15+(a2.z-.5)*.05*act+(n-.5)*.46+(ch-.5)*.20+(gn-.5)*.10;h-=(1.-cr)*.20+(1.-c2)*.09;
      float pit=ss(.34,.24,vn(u,58.))*ss(.5,.6,n);h-=pit*.08;h+=.06;
      c=pal(fract(w1*.75+w2*.35),vec3(.255,.200,.160),vec3(.330,.290,.250),vec3(.215,.200,.195));c*=.86+.28*w3;c=mix(c,vec3(.33,.205,.125),ss(.52,.74,fb(u+.7,vec2(3.,6.),6))*.6);c*=.66+.66*n;c*=.80+.40*gn;c*=mix(.58,1.,cr)*mix(.78,1.,c2)*(1.-.3*pit);r=.92-.10*gn;
      float hum=ss(.52,.74,fb(u+.2,vec2(11.,2.),5));c*=1.-.34*hum;
      float mo=ss(.57,.73,fb(u+.2,6.,6)+.16*f1*step(.4,w1)-.04);c=mix(c,mix(vec3(.05,.072,.022),vec3(.145,.18,.06),gn),mo*.75);h+=mo*.03*gn;
      for(int l=0;l<2;l++){vec4 li=lichen(u+.006*vec2(ch,n),l==0?8.:17.,40.+float(l));if(li.x>0.&&fract(li.y*31.)<.26){vec3 k=pal(fract(li.y*77.),vec3(.42,.41,.34),vec3(.38,.28,.09),vec3(.29,.32,.23));c=mix(c,k*(.55+.7*gn),li.z*ss(.30,.55,gn+li.z*.2)*.7);h+=li.z*.012;}}` },
    // Pierre de taille : traits de ciseau, arêtes ébréchées, mortier
    pierre: { k: 0.028, cav: 0.8, lib: CAILLOU, src: `
      vec2 p=u*vec2(4.,8.);p.x+=.5*mod(floor(p.y),2.);vec2 i=floor(p),f=p-i;vec4 k=h4(i,vec2(4.,8.),5.);vec2 e2=min(f,1.-f)*vec2(2.,1.);float e=min(e2.x,e2.y);
      float jag=(fb(u,26.,5)-.5)*.10;float co=length(max(vec2(.16)-e2,0.));float chip=ss(.60,.72,fb(u+.4,13.,5))*.10+k.w*.05*ss(.06,.16,co);float m=ss(.022,.052+chip*.5,e+jag*.55-chip);
      float an=(k.x-.5)*1.5+(k.y>.5?0.:1.4);vec2 d=vec2(cos(an)*f.x*2.+sin(an)*f.y,cos(an)*f.y-sin(an)*f.x*2.);float ci=vn(vec2(d.x*2.1+4.,d.y*.16+4.)*.1+k.xy,vec2(170.,170.));float dash=ss(.40,.62,vn(d*vec2(.9,.12)+k.zw*3.+2.,vec2(26.,37.)));ci=mix(.5,ci,dash);
      float n=fb(u,18.,7),gn=fb(u,170.,3),bow=ss(0.,.30,e);float fr=k.z>.80?ss(.018,.0,abs(e-.15))*ss(.42,.55,n):0.;float cra=k.w>.78?crack(u+k.xy,5.,.010,6)*ss(.05,.12,e):0.;vec4 t1=caillou(u,64.,7.),t2=caillou(u+.37,27.,9.);float pit=max(t1.x>0.&&t1.y>.62?t1.z*.8:0.,t2.x>0.&&t2.y>.80?t2.z:0.);
      float st=.52+.13*(k.z-.5)+.05*bow+(ci-.5)*.13+(n-.5)*.26+(gn-.5)*.06-pit*.08-fr*.11-cra*.20;float mor=.17+.20*fb(u,60.,4)+.05*vn(u,420.);h=mix(mor,st,m);
      c=pal(k.x,vec3(.40,.345,.265),vec3(.475,.42,.335),vec3(.40,.37,.325));c*=.62+.66*n;c*=.90+.24*ci;c*=.88+.24*gn;c=mix(c,vec3(.42,.285,.165),ss(.55,.75,fb(u+.17,7.,5))*.4);c*=1.-.40*cra-.35*fr-.25*pit;c+=vec3(.05,.045,.035)*ss(.18,.04,e)*m;
      vec3 mc=vec3(.215,.19,.155)*(.6+.7*vn(u,300.));c=mix(mc,c,ss(.2,.8,m));float mo=ss(.52,.72,fb(u+.6,6.,6)+.10*(1.-m));c=mix(c,mix(vec3(.05,.07,.02),vec3(.15,.18,.06),gn),mo*mix(.75,.42,m));r=mix(.95,mix(.80,.58,ss(.4,.65,n)),m);r=mix(r,.95,mo*.6);` },
    // Gazon : brins couchés, trèfle, feuilles tombées
    herbe: { k: 0.024, cav: 1, lib: GAZON + TREFLE + FEUILLE, src: `
      float n=fb(u,5.,6),pa=fb(u+.41,3.,5);h=.05+n*.14+.05*vn(u,160.);c=vec3(.060,.045,.026)*(.6+.8*vn(u,300.));r=.95;float tr=ss(.52,.60,pa);
      for(int l=0;l<26;l++){float L=float(l);vec4 b=gazon(u+.013*vec2(sin(L*7.),cos(L*5.)),l<8?15.:20.,L);if(b.x<0.||fract(b.y*13.7)<ss(.38,.28,n)*.7+tr*.35)continue;float H=.10+L*.0145+b.x*.32;if(H>h){h=H;float id=fract(b.y*37.);vec3 k=pal(id,vec3(.060,.125,.022),vec3(.115,.195,.036),vec3(.195,.235,.060));if(fract(b.y*91.)>.93)k=vec3(.30,.245,.115);c=k*(.46+.74*b.z)*(.72+.026*L)*(1.+.25*ss(.02,.0,abs(b.w)));r=.60+.15*id;}}
      if(tr>.02)for(int l=0;l<3;l++){vec4 b=trefle(u,34.,60.+float(l));if(b.x<0.||fract(b.y*7.7)>tr*.8)continue;float H=.34+float(l)*.05+b.x*.12;if(H>h){h=H;c=mix(vec3(.040,.115,.026),vec3(.075,.17,.042),b.y)*(.75+.4*b.x)+vec3(.10,.13,.08)*b.z*.5;r=.55;}}
      vec4 f=feuille(u,6.,90.);if(f.x>0.&&fract(f.y*17.3)<.24){float H=.46+f.x*.16;if(H>h){h=H;c=pal(fract(f.y*53.),vec3(.40,.060,.020),vec3(.46,.185,.032),vec3(.21,.11,.05))*(.7+.4*vn(u,200.))*(1.+.35*min(f.z,1.));r=.6;}}` },
    // Sable : rides du vent, grain fin
    sable: { k: 0.02, cav: 0.5, lib: CAILLOU, src: `
      float w=fb(u,2.,4),w2=fb(u+.6,vec2(4.,6.),4),w3=fb(u+.13,vec2(9.,15.),3);float P=u.y*21.+(w-.5)*3.4+(w2-.5)*1.7+(w3-.5)*.75;float ph=fract(P),ri=ph<.70?ss(0.,1.,ph/.70):ss(1.,0.,(ph-.70)/.30);float cut=ss(.33,.52,fb(u+.2+floor(P)*.071,vec2(5.,5.),4));float am=(.45+.55*ss(.28,.55,fb(u+.2,3.,4)))*mix(.55,1.,cut);
      float g1=vn(u,900.),g2=vn(u+.5,430.),n=fb(u,8.,6);h=.22+ri*.40*am+(n-.5)*.24+(g1-.5)*.07+(g2-.5)*.05;
      c=mix(vec3(.48,.285,.132),vec3(.64,.420,.215),ss(.1,.9,ri*am+.25*n));c*=.80+.34*g1*g2+.16*g1;c=mix(c,vec3(.20,.125,.075),ss(.80,.95,g2*.6+g1*.45)*.45*(1.2-ri));c=mix(c,vec3(.70,.58,.42),ss(.80,.93,vn(u+.2,700.))*.35);r=.93;
      vec4 p=caillou(u,24.,12.);if(p.x>0.&&p.y>.96){float H=h*.6+p.x*.25;if(H>h){h=H;c=pal(fract(p.y*99.),vec3(.40,.27,.17),vec3(.52,.43,.33),vec3(.25,.19,.15))*(.75+.4*g2);r=.7;}}` },
    // Neige : croûte sculptée par le vent, cristaux
    neige: { k: 0.020, cav: 0.5, lib: '', src: `
      float w=fb(u,2.,4),w2=fb(u+.6,vec2(3.,7.),4);float P=u.y*8.+(w-.5)*3.4+(w2-.5)*2.6,ph=fract(P),ri=ph<.80?ss(0.,1.,ph/.80):ss(1.,0.,(ph-.80)/.20);float am=.30+.70*ss(.36,.60,fb(u+.27,3.,5));float n=fb(u+.3,5.,7),m=fb(u+.1,24.,4),g=vn(u,620.),g2=vn(u+.4,300.);vec3 a=vo(u+.02*fb(u,12.,4),12.);float cr=ss(.022,.0,a.y-a.x)*ss(.54,.66,fb(u+.8,5.,4));
      h=.26+ri*.32*am+(n-.5)*.42+(m-.5)*.13+(g-.5)*.05+(g2-.5)*.05-cr*.03;c=mix(vec3(.405,.480,.600),vec3(.545,.585,.640),ss(.25,.70,h));c*=.93+.12*g*g2+.05*g;c=mix(c,vec3(.45,.54,.67),cr*.35);r=mix(.80,.50,ss(.45,.75,ri*am*.6+.5*n))+.1*(g-.5);` },
    // Lave refroidie : dalles craquelées, cordes, bulles
    basalte: { k: 0.045, cav: 0.9, lib: CAILLOU, src: `
      vec2 cc;vec2 w=u+.030*vec2(fb(u,5.,5),fb(u+.5,5.,5));vec3 a=vo(w,vec2(5.),cc),b=vo(w+.17,vec2(14.),cc);float e=a.y-a.x,e2=b.y-b.x;float cr=ss(.015,.13,e),c2=ss(.0,.06,e2);float n=fb(u,12.,8),gn=fb(u,130.,4);
      float rop=step(.45,a.z);float arc=length(fract(w*5.)-.5+vec2(a.z-.5,.6))*7.+(fb(u+.3,8.,4)-.5)*5.;float ro=pow(abs(sin(arc*3.1416)),.7)*rop*ss(.10,.30,e);
      vec4 p=caillou(u,46.,3.),p2=caillou(u+.3,90.,4.);float ve=max(p.x>0.&&p.y>.45?p.z:0.,p2.x>0.&&p2.y>.4?p2.z*.6:0.)*(1.-.7*rop);
      h=.40+(a.z-.5)*.16+ss(0.,.45,e)*.10+ro*.11+(n-.5)*.38+(gn-.5)*.10-ve*.20;h=mix(h,h-.05*(1.-c2)*(1.-rop),1.);h=mix(.02+.10*n,h,cr);
      c=pal(a.z,vec3(.034,.031,.033),vec3(.056,.050,.049),vec3(.075,.062,.055));c*=.55+.95*n;c=mix(c,vec3(.115,.052,.030),ss(.55,.75,fb(u+.6,6.,6))*.55);c=mix(c,vec3(.125,.12,.118),ss(.55,.8,fb(u+.9,9.,6))*ss(.4,.7,h)*.6);c*=1.+.45*ro;c*=mix(.35,1.,cr)*(1.-.45*ve);r=mix(.86,.50,ro*.7+.3*ss(.5,.7,n))+.1*(gn-.5);` },
    // Vase : flaques, mousse, racines
    boue: { k: 0.024, cav: 0.8, lib: BRIN + BRANCHE + CAILLOU, src: `
      float n=fb(u,4.,7),n2=fb(u+.3,17.,6),g=vn(u,340.);vec4 bu=caillou(u+.1,30.,5.);h=.12+n*.52+(n2-.5)*.26+(g-.5)*.03;h+=(bu.x>0.&&bu.y>.6)?bu.x*.06*ss(.55,.42,n):0.;
      c=mix(vec3(.050,.036,.022),vec3(.135,.098,.060),ss(.25,.65,h))*(.75+.5*n2);r=mix(.26,.74,ss(.30,.52,h));c*=.85+.3*g;
      vec4 b=branche(u,4.,9.);if(b.x>0.&&b.y>.5){float H=.31+b.x*.14;if(H>h){h=H;c=vec3(.095,.068,.044)*(.5+.8*b.x);r=.7;}}
      float mo=ss(.55,.66,n*.72+n2*.36);float mh=fb(u,120.,4);if(mo>0.){h+=mo*(.05+.14*mh);c=mix(c,mix(vec3(.022,.042,.010),vec3(.115,.165,.030),ss(.25,.72,mh)),mo);r=mix(r,.95,mo);}
      for(int l=0;l<4;l++){vec4 f=brin(u,17.,30.+float(l));if(f.x<0.||fract(f.y*13.7)>.10+.62*mo)continue;float H=.40+f.x*.24+.02*float(l);if(H>h){h=H;c=mix(vec3(.055,.085,.022),vec3(.20,.185,.075),fract(f.y*37.))*(.5+.7*f.z);r=.6;}}
      float W=.335;float ea=ss(W+.018,W-.002,h);if(h<W){float d=W-h;h=W-.004*vn(u,40.);c=mix(vec3(.050,.044,.028),vec3(.014,.020,.015),ss(0.,.10,d));}c*=1.-.25*ss(W+.06,W,h);r=mix(r,.055,ea);` },
    // Sol de cristal : facettes inclinées, éclats, veines
    cristal: { k: 0.05, cav: 0.6, lib: '', src: `
      vec2 c1,c2,c3;float n=fb(u,14.,7),gn=fb(u,150.,3);vec2 w=u+.02*(n-.5);vec3 a=vo(w,vec2(6.),c1),b=vo(w+.31,vec2(15.),c2),d=vo(w+.63,vec2(36.),c3);float e=a.y-a.x,e2=b.y-b.x,e3=d.y-d.x;float g1=fract(a.z*17.)*TAU,g2=fract(b.z*23.)*TAU,g3=fract(d.z*31.)*TAU;
      float A=.44+(a.z-.5)*.34+dot(c1,vec2(cos(g1),sin(g1)))*.40-.10*fract(a.z*41.)*floor(e*7.)*.3,B=.40+(b.z-.5)*.42+dot(c2,vec2(cos(g2),sin(g2)))*.42,C=.30+(d.z-.5)*.30+dot(c3,vec2(cos(g3),sin(g3)))*.30;h=C;float id=d.z,E=e3*.5;if(B>h&&fract(b.z*7.7)>.30){h=B;id=b.z;E=e2;}if(A*ss(0.,.05,e)>h&&fract(a.z*5.3)>.45){h=A;id=a.z;E=e;}
      h+=(n-.5)*.06+(gn-.5)*.02;c=pal(fract(id*3.7),vec3(.060,.040,.135),vec3(.175,.105,.260),vec3(.080,.110,.250));c*=.62+.76*n;c*=.65+.8*h;c+=vec3(.13,.11,.19)*ss(.08,.01,E);float ve=crack(u+.15,6.,.010,5);c=mix(c,vec3(.26,.25,.46),ve*.6);r=mix(.24,.48,fract(id*9.1))+.25*(gn-.4);
      float du=ss(.52,.64,fb(u+.7,4.,7));float hd=.34+.35*n+.14*gn;du*=ss(-.10,.06,hd-h+.12);h=mix(h,max(hd,h*.9),du);c=mix(c,mix(vec3(.060,.045,.085),vec3(.185,.135,.215),gn)*(.5+n),du*.92);r=mix(r,.92,du);` },
    // Chemin : terre tassée et cailloux enfoncés
    chemin: { k: 0.018, cav: 0.8, lib: CAILLOU + BRIN, src: `
      float n=fb(u,5.,7),g=vn(u,520.),g2=fb(u,110.,3);float cr=crack(u+.2,7.,.007,6)*ss(.45,.6,fb(u+.7,4.,4));h=.24+(n-.5)*.34+(g-.5)*.05+(g2-.5)*.13-cr*.09;c=mix(vec3(.155,.102,.060),vec3(.285,.200,.122),ss(.30,.70,n+.2*(g2-.5)));c*=.78+.44*g*g2+.16*g;c*=1.-.35*cr;r=.94;
      for(int l=0;l<4;l++){vec4 p=caillou(u+float(l)*.17,l==0?9.:l==1?17.:l==2?34.:62.,70.+float(l));if(p.x<0.||fract(p.y*13.)>(l==0?.30:.46))continue;float H=.20+p.x*(l==0?.38:l==1?.32:l==2?.27:.22)+(n-.5)*.3;if(H>h){h=H;c=pal(fract(p.y*37.),vec3(.20,.17,.14),vec3(.36,.31,.245),vec3(.275,.20,.145))*(.62+.62*fb(u+p.y,70.,4));r=.74;}}
      vec4 b=brin(u,12.,5.);if(b.x>0.&&fract(b.y*7.)>.80&&h<.42){h+=.05;c=vec3(.34,.27,.14)*(.6+.5*b.z);r=.8;}` },
    // Écorce : plaques verticales, fissures profondes, mousse
    ecorce: { k: 0.05, cav: 1, lib: '', src: `
      vec2 cc;float wx=(fb(u,vec2(5.,3.),5)-.5);vec2 w=u+vec2(.085*wx+.03*(fb(u+.2,vec2(24.,9.),3)-.5),0.);float X=w.x*9.,i=floor(X),f=X-i;float ed=1.,id=0.;
      for(int s=-1;s<=1;s++){float j=i+float(s),b=j+.5+(hs(vec2(j,0.),vec2(9.,1.))-.5)*.5+.75*(vn(vec2(u.y,hs(vec2(j,4.),vec2(9.,9.))),vec2(4.,7.))-.5);float D=abs(X-b);if(D<ed){ed=D;id=hs(vec2(j,2.),vec2(9.,5.));}}
      vec3 b=vo(vec2(w.x,u.y+.04*fb(u+.4,7.,4)),vec2(15.,5.),cc);float fi=ss(.0,.42,ed),f2=ss(0.,.10,b.y-b.x);float fib=fb(w,vec2(64.,5.),5),n=fb(u,vec2(12.,5.),7),g=fb(u,160.,3);float ec=fract(u.y*11.+b.z*5.+(n-.5)*4.);
      h=.08+fi*.44+(b.z-.5)*.14*fi+f2*.09*fi+(fib-.5)*.28+(n-.5)*.24+ec*.06*fi+(g-.5)*.05;c=mix(vec3(.038,.025,.017),mix(vec3(.170,.110,.072),vec3(.225,.172,.132),b.z),ss(.15,.72,h));c*=.62+.78*fib;c*=.82+.36*g;r=.93;
      float mo=ss(.56,.70,fb(u+.5,vec2(5.,3.),6));c=mix(c,mix(vec3(.040,.058,.015),vec3(.135,.17,.045),g),mo*.65);h+=mo*.04*g;c=mix(c,vec3(.27,.285,.23)*(.6+.7*g),ss(.64,.73,fb(u+.8,13.,5))*.55);` },
    // Planches : veines, nœuds, bouts décalés, clous
    planches: { k: 0.016, cav: 0.9, lib: '', src: `
      float y=u.y*6.,i=floor(y),f=y-i;vec4 k=h4(vec2(0.,i),vec2(1.,6.),3.);float x=fract(u.x+k.x),jx=min(x,1.-x);float e=min(f,1.-f),bo=x<.5?0.:1.;vec4 k2=h4(vec2(floor(x*1.),i),vec2(2.,6.),8.);
      vec2 kn=vec2(fract(k.y+.31),.32+.36*k.z);vec2 d=vec2(x-kn.x,(f-kn.y)/6.);float R=length(d*vec2(.55,1.));float no=ss(.055,.0,R);float ve=fb(vec2(u.x,(f+k.w*3.)/6.)+vec2(0.,no*.03*sign(d.y)),vec2(3.,60.),5),li=.5+.5*sin((f*9.+fb(u+k.y,vec2(3.,12.),4)*9.+no*7.+k.z*9.)*2.4);
      float fin=vn(u,vec2(24.,620.)),n=fb(u+k.zw,7.,5);float ga=ss(.012,.05,e)*ss(.0008,.004,jx);float fe=ss(.012,.0,abs(fb(u+k.xy,vec2(2.,26.),4)-.5))*step(.4,k.w);h=.52+(k.y-.5)*.12+(ve-.5)*.20+li*.05+(fin-.5)*.10-fe*.12+ss(0.,.2,e)*.05;h=mix(.04,h,ga);
      c=pal(k.z,vec3(.215,.130,.072),vec3(.285,.190,.112),vec3(.235,.195,.152));c*=.60+.50*ve+.28*li;c*=.82+.36*fin;c=mix(c,vec3(.070,.038,.021),ss(.026,.010,R)*.85);c=mix(c,vec3(.200,.190,.175),ss(.5,.7,n)*.45);c*=1.-.5*fe;c*=mix(.18,1.,ga);r=.80+.1*(fin-.5);
      for(int s=0;s<2;s++){vec2 q2=vec2((jx-.016),(f-(s==0?.24:.76))/6.);float D=length(q2);if(D<.0052){h=.62-D*8.;c=vec3(.085,.070,.062)*(.7+.6*n);r=.45;}else if(D<.012)c*=.62;}` },
    // Tuiles en écaille, rangées qui se recouvrent, vers le haut
    tuiles: { k: 0.04, cav: 0.9, lib: LICHEN, src: `
      float v=u.y*8.,R=floor(v),f=v-R;float X=u.x*10.+.5*mod(R,2.),i=floor(X),x=X-i-.5;float arc=.42*pow(abs(x*2.),2.4),y=f-arc;if(y<0.){R-=1.;X=u.x*10.+.5*mod(R,2.);i=floor(X);x=X-i-.5;y=f+1.-.42*pow(abs(x*2.),2.4);}
      vec4 k=h4(vec2(i,R+8.),vec2(10.,8.),11.);float n=fb(u,14.,7),g=fb(u,150.,3);float ed=ss(.5,.455,abs(x));float br=ss(.0,.05+.05*k.w,y+(fb(u,40.,4)-.5)*.10);h=.72-.36*y+.10*(1.-4.*x*x)+(k.x-.5)*.12+(k.y-.5)*x*.20+(n-.5)*.12+(g-.5)*.04;h=mix(h-.30,h,ed);h=mix(h-.12,h,br);
      c=pal(k.z,vec3(.235,.075,.042),vec3(.345,.120,.060),vec3(.270,.135,.085));c*=.66+.62*n;c*=.84+.32*g;c*=mix(1.,.62,ss(.75,1.15,y));c+=vec3(.06,.03,.02)*ss(.10,.02,y);c*=mix(.4,1.,ed);r=.78+.12*(g-.5);float mo=ss(.57,.70,fb(u+.3,6.,6)+.08*ss(.6,1.,y));c=mix(c,mix(vec3(.045,.06,.02),vec3(.15,.17,.055),g),mo*.8);h+=mo*.05*g;
      vec4 l=lichen(u,14.,6.);if(l.x>0.&&fract(l.y*31.)<.22)c=mix(c,vec3(.36,.34,.24)*(.6+.6*g),l.z*.7);` },
    // Enduit à la chaux : passes de taloche, faïençage, briques à nu
    enduit: { k: 0.012, cav: 0.7, lib: '', src: `
      float w=fb(u,4.,5),n=fb(u,9.,7),g=vn(u,420.),g2=fb(u,90.,4);float an=(vn(u,4.)-.5)*3.;float ta=fb(u+.05*vec2(w,-w),vec2(9.,34.),5);float cr=crack(u+.6,5.,.0035,6)*ss(.47,.56,fb(u+.1,3.,4)),su=ss(.5,.8,fb(u+.8,vec2(16.,2.),5));float na=ss(.655,.67,fb(u+.27,4.,7));
      h=.62+(ta-.5)*.26+(n-.5)*.22+(g2-.5)*.10+(g-.5)*.05-cr*.16;c=mix(vec3(.455,.385,.290),vec3(.560,.495,.390),ss(.3,.7,n))*(.84+.30*ta);c*=1.-.30*su;c*=.92+.16*g;c*=1.-.5*cr;r=.93;
      if(na>0.){vec2 p=u*vec2(12.,30.);p.x+=.5*mod(floor(p.y),2.);vec2 i=floor(p),f=p-i;float id=hs(i,vec2(12.,30.));vec2 q2=min(f,1.-f)*vec2(2.5,1.);float e=ss(.06,.20,min(q2.x,q2.y)+(g2-.5)*.2);float H=.12+e*.20+(g2-.5)*.12+(id-.5)*.08;vec3 b=mix(vec3(.24,.21,.17),mix(vec3(.27,.105,.06),vec3(.36,.17,.10),id),e)*(.6+.8*g2);h=mix(h,H,na);c=mix(c,b,na);}c*=1.-.35*ss(.60,.655,fb(u+.27,4.,7))*(1.-na);` },
  };
  const NAMES = HO.MATIERES = ['sol', 'roche', 'pierre', 'herbe', 'sable', 'neige', 'basalte', 'boue', 'cristal', 'chemin', 'ecorce', 'planches', 'tuiles', 'enduit'];
  const PAINT = (m) => `${LIB}${m.lib}void M(vec2 u,out float h,out vec3 c,out float r){${m.src}}
    void main(){float h,r;vec3 c;M(q,h,c,r);h=clamp(h,0.,1.);float a=floor(h*255.)/255.;o0=vec4(a,(h-a)*255.,0.,1.);o1=vec4(sqrt(clamp(c,0.,1.)),clamp(r,.04,1.));}`; // hauteur en deux octets (16 bits) : plus fine qu'un demi-flottant, et tout appareil sait l'écrire
  // Ombre des creux à trois échelles, puis relief
  const HAUT = 'uniform sampler2D S,C;float H(ivec2 p){ivec2 n=textureSize(S,0);vec2 v=texelFetch(S,ivec2(mod(vec2(p),vec2(n))),0).rg;return v.r+v.g/255.;}';
  const COLOR = `${LIB}${HAUT}uniform float cav;void main(){ivec2 p=ivec2(gl_FragCoord.xy);float h=H(p),o=0.;for(int s=0;s<3;s++){float R=(s==0?.0022:s==1?.007:.02)/px,m=0.;for(int i=0;i<8;i++){float a=(float(i)+float(s)*.33)*.7854;m+=max(H(p+ivec2(round(vec2(cos(a),sin(a))*max(R,1.))))-h,0.);}o+=m*.125*(s==0?2.2:s==1?1.7:1.3);}
      vec4 c=texelFetch(C,p,0);float k=exp(-o*cav*2.4);o0=vec4(c.rgb*sqrt(k),mix(c.a,max(c.a,.9),(1.-k)*step(.2,c.a)));o1=o0;}`;
  const RELIEF = `${LIB}${HAUT}uniform float k;void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec2 g=vec2(0.);for(int y=-1;y<=1;y++){float w=y==0?.5:.25;g.x+=w*(H(p+ivec2(-1,y))-H(p+ivec2(1,y)));g.y+=w*(H(p+ivec2(y,-1))-H(p+ivec2(y,1)));}vec3 n=normalize(vec3(g/(2.*px)*k,1.));o0=vec4(n*.5+.5,H(p));o1=o0;}`;
  // Réductions : la dispersion des normales perdues devient de la rugosité (plus de scintillement au loin)
  const MIP = `${LIB}uniform sampler2D S,C;uniform float nor;void main(){ivec2 p=ivec2(gl_FragCoord.xy)*2;vec4 a=vec4(0.);vec3 n=vec3(0.);float h=0.;ivec2 M=textureSize(S,0)-1;for(int i=0;i<4;i++){ivec2 t=min(p+ivec2(i&1,i>>1),M);vec4 b=texelFetch(S,t,0);n+=normalize(b.xyz*2.-1.);h+=b.a;vec4 c=texelFetch(C,t,0);a+=vec4(c.rgb*c.rgb,c.a*c.a*c.a*c.a);}
      n*=.25;a*=.25;h*=.25;float v=1.-min(length(n),1.);o0=nor>.5?vec4(normalize(n)*.5+.5,h):vec4(sqrt(a.rgb),pow(min(a.a+min(2.*v,.25),1.),.25));o1=o0;}`;
  // Bruit partagé : r, g = nuages indépendants, b, a = pente de vaguelettes
  const BRUIT = `${LIB}float V(vec2 u){return fb(u,9.,4);}void main(){float e=1./256.;o0=vec4(fb(q,4.,7),fb(q+.37,5.,7),V(q-vec2(e,0.))-V(q+vec2(e,0.)),V(q-vec2(0.,e))-V(q+vec2(0.,e)));o1=o0;}`;

  let cache = null;
  const mipBytes = (n) => { let b = 0; for (let s = n; ; s >>= 1) { b += s * s * 4; if (s <= 1) return b; } };
  // size = qualité demandée, relief = idem pour les normales ; peint case par case, pour ne jamais bloquer la carte graphique
  HO.paint4k = async function (renderer, size, relief, progress) {
    const gl = renderer.getContext(), fit = (n) => Math.min(MAX, n >> 1, renderer.capabilities.maxTextureSize), nA = fit(size), nB = fit(relief), an = Math.min(size > 2048 ? 8 : 4, /* 16 : jusqu’à un quart de l’image en plus dans le sol vu en biais, pour une différence que l’œil ne trouve pas */ renderer.capabilities.getMaxAnisotropy());
    if (cache && cache.size === nA && cache.reliefSize === nB && cache.an >= an) return cache;
    if (cache) cache.dispose();
    const cam = new T3.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new T3.Scene(), quad = new T3.Mesh(new T3.PlaneGeometry(2, 2)), near = { minFilter: T3.NearestFilter, magFilter: T3.NearestFilter, depthBuffer: false, generateMipmaps: false }; quad.frustumCulled = false; sc.add(quad);
    const mats = [], mat = (f, u) => { const m = new T3.RawShaderMaterial({ glslVersion: T3.GLSL3, depthTest: false, depthWrite: false, uniforms: Object.assign({ px: { value: 1 }, S: { value: null }, C: { value: null }, cav: { value: 1 }, k: { value: 1 }, nor: { value: 0 } }, u), vertexShader: 'in vec3 position;in vec2 uv;out vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: f }); mats.push(m); return m; };
    const wait = () => new Promise((r) => setTimeout(r, 0));
    // Tableau de textures créé à la main : on y recopie chaque étage de réduction
    const array = (n) => { const t = new T3.DataArrayTexture(null, 1, 1, 1), g = gl.createTexture(), T = gl.TEXTURE_2D_ARRAY, x = renderer.extensions.get('EXT_texture_filter_anisotropic'); renderer.state.bindTexture(T, g); gl.texStorage3D(T, Math.floor(Math.log2(n)) + 1, gl.RGBA8, n, n, NAMES.length); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.REPEAT); if (x) gl.texParameterf(T, x.TEXTURE_MAX_ANISOTROPY_EXT, an); const p = renderer.properties.get(t); p.__webglTexture = g; p.__webglInit = true; t.userData = { shared: true, gl: g }; return t; };
    const chain = (n) => { const l = []; for (let s = n; s >= 1; s >>= 1) l.push(new T3.WebGLRenderTarget(s, s, near)); return l; };
    while (gl.getError()); const TA = array(nA), TB = array(nB);
    if (gl.getError() === gl.OUT_OF_MEMORY && size > 512) { for (const t of [TA, TB]) { gl.deleteTexture(t.userData.gl); renderer.properties.remove(t); } renderer.state.unbindTexture(); return HO.paint4k(renderer, size >> 1, Math.min(relief, size >> 1), progress); } // pas assez de mémoire : matières deux fois moins fines plutôt qu'un sol noir
    const cA = chain(nA), cB = nB === nA ? chain(nB) : chain(nB), src = new Map(), rts = [...cA, ...cB]; for (const n of new Set([nA, nB])) { const r = new T3.WebGLMultipleRenderTargets(n, n, 2, near); src.set(n, r); rts.push(r); }
    const out = { size: nA, reliefSize: nB, an, A: TA, B: TB, bytes: (mipBytes(nA) + mipBytes(nB)) * NAMES.length, dispose() { for (const t of [TA, TB]) { gl.deleteTexture(t.userData.gl); renderer.properties.remove(t); } bruit.dispose(); cache = null; } };
    out.jette = () => bruit.dispose(); const bruit = new T3.WebGLRenderTarget(256, 256, { type: T3.HalfFloatType, generateMipmaps: true, minFilter: T3.LinearMipmapLinearFilter, magFilter: T3.LinearFilter, wrapS: T3.RepeatWrapping, wrapT: T3.RepeatWrapping, depthBuffer: false }); out.bruit = bruit.texture;
    const keep = renderer.autoClear; renderer.autoClear = false;
    const draw = (m, rt, tiles) => { quad.material = m; const n = rt.width, ts = n / tiles, l = []; for (let y = 0; y < tiles; y++) for (let x = 0; x < tiles; x++) l.push([x * ts, y * ts, ts, ts]); rt.scissorTest = tiles > 1; return async () => { for (let i = 0; i < l.length; i++) { rt.scissor.set(...l[i]); renderer.setRenderTarget(rt); renderer.render(sc, cam); if (tiles > 1 && i % tiles === tiles - 1) { gl.flush(); await wait(); } } rt.scissorTest = false; }; };
    const store = (rt, t, level, layer) => { renderer.setRenderTarget(rt); renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY, t.userData.gl); gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY, level, 0, 0, layer, 0, 0, rt.width, rt.height); };
    try {
      renderer.setRenderTarget(bruit); quad.material = mat(BRUIT); renderer.render(sc, cam); const mc = mat(COLOR), mr = mat(RELIEF), mm = mat(MIP);
      for (let i = 0; i < NAMES.length; i++) {
        const M = MAT[NAMES[i]], mp = mat(PAINT(M)); for (const [n, r] of src) await draw(mp, r, Math.max(1, Math.ceil(n / 512)))();
        const sA = src.get(nA), sB = src.get(nB); mc.uniforms.px.value = 1 / nA; mc.uniforms.cav.value = M.cav; mc.uniforms.S.value = sA.texture[0]; mc.uniforms.C.value = sA.texture[1]; await draw(mc, cA[0], Math.max(1, Math.ceil(nA / 1024)))();
        mr.uniforms.px.value = 1 / nB; mr.uniforms.k.value = M.k; mr.uniforms.S.value = sB.texture[0]; await draw(mr, cB[0], Math.max(1, Math.ceil(nB / 1024)))();
        const lod = Math.round(Math.log2(nA / nB)); // rugosité : on lit l'étage du relief le plus proche
        for (const [nor, ch, T] of [[0, cA, TA], [1, cB, TB]]) if (nor) { store(ch[0], T, 0, i); for (let l = 1; l < ch.length; l++) { mm.uniforms.nor.value = 1; mm.uniforms.S.value = mm.uniforms.C.value = ch[l - 1].texture; await draw(mm, ch[l], 1)(); store(ch[l], T, l, i); } }
        store(cA[0], TA, 0, i); for (let l = 1; l < cA.length; l++) { mm.uniforms.nor.value = 0; mm.uniforms.S.value = cB[Math.max(0, Math.min(cB.length - 1, l - 1 - lod))].texture; mm.uniforms.C.value = cA[l - 1].texture; await draw(mm, cA[l], 1)(); store(cA[l], TA, l, i); }
        out[NAMES[i]] = { a: { layer: i, tex: TA }, b: { layer: i, tex: TB } }; mp.dispose(); if (progress) progress((i + 1) / NAMES.length); await wait();
      }
    } finally { renderer.state.unbindTexture(); renderer.setRenderTarget(null); renderer.autoClear = keep; mats.forEach((m) => m.dispose()); rts.forEach((r) => r.dispose()); quad.geometry.dispose(); }
    cache = out; return out;
  };
  // Autre définition en cours de partie : les matières sont repeintes dans les mêmes objets, le monde et ses matériaux ne bougent pas.
  // Les anciennes sont rendues d'abord, sinon un téléphone devrait garder les deux jeux à la fois
  HO.repeint = async function (renderer, size, relief, progress) {
    const old = cache, gl = renderer.getContext(), P = renderer.properties; if (!old) return null; for (const t of [old.A, old.B]) { gl.deleteTexture(t.userData.gl); t.userData.gl = null; } renderer.state.unbindTexture(); cache = null;
    const neuf = await HO.paint4k(renderer, size, relief, progress); for (const [a, b] of [[old.A, neuf.A], [old.B, neuf.B]]) { P.get(a).__webglTexture = a.userData.gl = b.userData.gl; P.remove(b); }
    neuf.jette(); for (const k of ['size', 'reliefSize', 'an', 'bytes']) old[k] = neuf[k]; renderer.state.reset(); cache = old; return old;
  };

  // Applique une matière à un matériau PBR, projetée sur les trois axes du monde (aucune couture).
  // Les entrées mA0, mB0, mA1, mB1 désignent un étage du tableau : HO.patch les traduit.
  HO.MATTER = `
    uniform highp sampler2DArray mTA,mTB;uniform float mL0,mL1,mS0,mS1;
    #define mA0 mL0
    #define mB0 mL0
    #define mA1 mL1
    #define mB1 mL1
    void mTri(float A,float B,vec3 p,vec3 n,out vec4 a,out vec3 nn,out float h){
      vec3 w=pow(abs(n),vec3(8.));w/=w.x+w.y+w.z;a=vec4(0.);vec3 t=vec3(0.);h=0.;
      vec3 px=dFdx(p),py=dFdy(p);
      if(w.x>.02){vec3 q=vec3(p.zy,A);vec4 b=textureGrad(mTB,q,px.zy,py.zy);a+=w.x*textureGrad(mTA,q,px.zy,py.zy);vec3 k=b.xyz*2.-1.;t+=w.x*vec3(0.,k.y,k.x);h+=w.x*b.w;}
      if(w.y>.02){vec3 q=vec3(p.xz,A);vec4 b=textureGrad(mTB,q,px.xz,py.xz);a+=w.y*textureGrad(mTA,q,px.xz,py.xz);vec3 k=b.xyz*2.-1.;t+=w.y*vec3(k.x,0.,k.y);h+=w.y*b.w;}
      if(w.z>.02){vec3 q=vec3(p.xy,A);vec4 b=textureGrad(mTB,q,px.xy,py.xy);a+=w.z*textureGrad(mTA,q,px.xy,py.xy);vec3 k=b.xyz*2.-1.;t+=w.z*vec3(k.x,k.y,0.);h+=w.z*b.w;}
      a.rgb*=a.rgb;nn=normalize(n+t);}`;
})(window.HO);
