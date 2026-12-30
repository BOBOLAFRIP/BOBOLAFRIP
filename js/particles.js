// Particules calculées par la carte graphique : le processeur n'écrit que la naissance,
// le vertex shader calcule ensuite trajectoire, freinage, turbulence, étirement et fondu.
(function (HO) {
  const T3 = window.THREE, F = 16;
  HO.makeParticles = function (scene, max) { // max = places réservées ; taille(n) en utilise moins
    const TOUT = max, data = new Float32Array(max * F), buf = new T3.InstancedInterleavedBuffer(data, F, 1); buf.setUsage(T3.DynamicDrawUsage);
    for (let i = 0; i < max; i++) data[i * F + 3] = -1e5;
    const g = new T3.InstancedBufferGeometry(); g.instanceCount = max;
    g.setAttribute('position', new T3.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    ['aPos', 'aVel', 'aCol', 'aFx'].forEach((n, i) => g.setAttribute(n, new T3.InterleavedBufferAttribute(buf, 4, i * 4)));
    const mat = new T3.ShaderMaterial({
      transparent: true, depthWrite: false, side: T3.DoubleSide, blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneMinusSrcAlphaFactor, uniforms: { t: { value: 0 } },
      vertexShader: `attribute vec4 aPos,aVel,aCol,aFx;uniform float t;varying vec2 q;varying vec4 c;varying float soft,gra;
        // aPos.w naissance, aVel.w durée, aCol.w opacité (0 = lumière pure), aFx = taille, grossissement, étirement, poids
        void main(){float age=t-aPos.w,k=age/aVel.w;q=position.xy;c=vec4(0.);soft=aCol.w;
          if(age<0.||k>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
          float drag=mix(2.4,.7,step(.01,aFx.z)),e=exp(-drag*age);
          vec3 p=aPos.xyz+aVel.xyz*(1.-e)/drag;p.y-=.5*aFx.w*age*age;
          vec3 v=aVel.xyz*e;v.y-=aFx.w*age;
          float h=fract(sin(dot(aPos.xyz,vec3(12.9,78.2,37.7)))*43758.5)*6.28;
          gra=aFx.y>0.?h+age*.6:-1.;
          p+=vec3(sin(h+age*5.),cos(h*1.7+age*4.),sin(h*2.3+age*4.5))*.35*age*(1.+aFx.y);
          vec4 mv=viewMatrix*vec4(p,1.);vec3 vv=mat3(viewMatrix)*v;
          float size=aFx.x+aFx.y*sqrt(k);vec2 dir=length(vv.xy)>.01?normalize(vv.xy):vec2(1.,0.);
          float st=aFx.z*length(vv.xy)*.02;
          float a=h;vec2 o=aFx.z>.01?dir*position.x*(size+st)+vec2(-dir.y,dir.x)*position.y*size
                                    :mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy*size;
          mv.xy+=o;float f=(1.-k)*(1.-k*.4)*smoothstep(0.,.08,k+step(.01,aFx.z));
          f*=smoothstep(.6,2.6,-mv.z);c=vec4(aCol.rgb*f*(soft>0.?soft*1.25:1.),aCol.w*f);gl_Position=projectionMatrix*mv;
          // Une bouffée est rapprochée de l'oeil en profondeur seulement : le sol ne la tranche plus net
          if(soft>0.){vec4 d=projectionMatrix*vec4(mv.xyz*(1.-min(.5,size*1.4/max(-mv.z,.1))),1.);gl_Position.z=d.z/d.w*gl_Position.w;}}`,
      fragmentShader: `varying vec2 q;varying vec4 c;varying float soft,gra;
        void main(){float r=dot(q,q);if(r>1.)discard;float a=(1.-r);
          // Fumée et poussière : bord fondu et bosses irrégulières, sinon une bouffée proche est un disque net
          if(soft>0.&&gra>=0.)a*=a*clamp(1.25+.55*sin(q.x*4.1+gra)*sin(q.y*3.7+gra*1.7)+.3*sin(q.x*9.+q.y*3.+gra*2.3),0.,1.9);else a*=soft>0.?a:a*a;gl_FragColor=vec4(c.rgb*a,c.a*a);}`,
    });
    const mesh = new T3.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 4; scene.add(mesh);
    let head = 0, lo = max, hi = 0, wrapped = false;
    return {
      get max() { return max; }, taille(n) { max = Math.min(n, TOUT); g.instanceCount = max; if (head >= max) head = 0; },
      // f = [taille, grossissement, étirement, poids], c = couleur, a = opacité
      emit(x, y, z, vx, vy, vz, c, a, life, f) {
        const i = head * F; lo = Math.min(lo, head); hi = Math.max(hi, head); if (++head >= max) { head = 0; wrapped = true; }
        data[i] = x; data[i + 1] = y; data[i + 2] = z; data[i + 3] = mat.uniforms.t.value; data[i + 4] = vx; data[i + 5] = vy; data[i + 6] = vz; data[i + 7] = life;
        data[i + 8] = c.r; data[i + 9] = c.g; data[i + 10] = c.b; data[i + 11] = a; data[i + 12] = f[0]; data[i + 13] = f[1]; data[i + 14] = f[2]; data[i + 15] = f[3];
      },
      update(dt) {
        mat.uniforms.t.value += dt; if (hi < lo) return;
        if (wrapped) { buf.updateRange.offset = 0; buf.updateRange.count = max * F; } else { buf.updateRange.offset = lo * F; buf.updateRange.count = (hi - lo + 1) * F; }
        buf.needsUpdate = true; lo = TOUT; hi = 0; wrapped = false;
      },
      dispose() { scene.remove(mesh); g.dispose(); mat.dispose(); },
    };
  };
})(window.HO);
