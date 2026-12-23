// One material for everything: glossy toy plastic or soft warm skin, chosen per vertex by `aMat`
// (roughness, metalness, skin softness, clear coat), with a coloured rim light from the low sun.
import * as THREE from 'three'

export const G = {
  uRimDir: { value: new THREE.Vector3(0.3, 0.5, -1) },
  uRimCol: { value: new THREE.Color(0xffc27a).multiplyScalar(1.5) },
  uCoolDir: { value: new THREE.Vector3(-1, 0.1, -0.3) },
  uCoolCol: { value: new THREE.Color(0x4aa8ff).multiplyScalar(0.55) },
  uTime: { value: 0 },
}

export type FaceU = {
  uMouth: { value: THREE.Vector4 } // x, y, half width, exponent
  uOpen: { value: THREE.Vector4 } // top, bottom, smile, skew
  uWob: { value: THREE.Vector2 }
  uBlush: { value: THREE.Vector4 } // x, y, radius, strength
  uNose: { value: THREE.Vector4 } // y, radius, strength, freckles
  uFront: { value: number }
  uIn: { value: THREE.Color }
}
export type EyeU = {
  uGaze: { value: THREE.Vector4 } // x, y, iris radius, pupil fraction
  uIris: { value: THREE.Color }
  uIris2: { value: THREE.Color }
  uWhite: { value: THREE.Color }
  uWet: { value: THREE.Vector4 } // shine, tears, upper shade, unused
}

const rep = (s: string, a: string, b: string) => {
  if (!s.includes(a)) throw new Error(`shader chunk missing: ${a}`)
  return s.replace(a, b)
}

export type Limbs = { armY: number; armX: number; legY: number; legX: number; top: number }

const limbGlsl = (l: Limbs) => `
attribute vec4 aLimb; attribute vec4 iAnim;
vec3 rotX(vec3 p, float a){ float c=cos(a), s=sin(a); return vec3(p.x, c*p.y-s*p.z, s*p.y+c*p.z); }
vec3 rotZ(vec3 p, float a){ float c=cos(a), s=sin(a); return vec3(c*p.x-s*p.y, s*p.x+c*p.y, p.z); }
// iAnim: phase, run amount, arm raise, wobble
vec3 limb(vec3 p, float isN){
  float ph=iAnim.x, run=iAnim.y;
  vec3 aL=vec3(${l.armX.toFixed(3)},${l.armY.toFixed(3)},0.)*isN, aR=aL*vec3(-1.,1.,1.), lL=vec3(${l.legX.toFixed(3)},${l.legY.toFixed(3)},0.)*isN, lR=lL*vec3(-1.,1.,1.);
  vec3 o=p;
  o=mix(o, rotX(rotZ(p-aL, iAnim.z+.25*sin(ph*1.+.6)), sin(ph)*.8*run)+aL, aLimb.x);
  o=mix(o, rotX(rotZ(p-aR,-iAnim.z-.25*sin(ph*1.+2.)),-sin(ph)*.8*run)+aR, aLimb.y);
  o=mix(o, rotX(p-lL,-sin(ph)*1.1*run)+lL+vec3(0.,max(0.,cos(ph))*.10*run,0.)*isN, aLimb.z);
  o=mix(o, rotX(p-lR, sin(ph)*1.1*run)+lR+vec3(0.,max(0.,-cos(ph))*.10*run,0.)*isN, aLimb.w);
  float h=clamp(p.y/${l.top.toFixed(3)},0.,1.5)*(isN>.5?1.:0.);
  o.x+=sin(ph+1.)*.10*h*h*iAnim.w; o.z+=sin(ph*2.+.5)*.05*h*h*iAnim.w;
  return o;
}`

export type ToyOpts = {
  face?: FaceU
  eye?: EyeU
  limbs?: Limbs
  plain?: { rough: number; metal?: number; sss?: number; clear?: number }
  vertexColors?: boolean
  color?: number
  map?: THREE.Texture
  side?: THREE.Side
  env?: number
  coat?: boolean
  rim?: number
  emissive?: number
  transparent?: boolean
}

export function toy(o: ToyOpts = {}): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({
    vertexColors: o.vertexColors ?? !o.plain, color: o.color ?? 0xffffff, map: o.map ?? null, roughness: 1, metalness: 0,
    clearcoat: o.coat === false ? 0 : 1, clearcoatRoughness: 0.12, envMapIntensity: o.env ?? 1, side: o.side ?? THREE.FrontSide,
    emissive: o.emissive ?? 0, transparent: o.transparent ?? false,
  })
  if (o.face) { m.side = THREE.DoubleSide; m.shadowSide = THREE.FrontSide }
  const p = o.plain
  m.customProgramCacheKey = () => ['toy', !!o.face, !!o.eye, JSON.stringify(o.limbs ?? 0), JSON.stringify(p ?? 0), o.rim ?? 1].join('|')
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, G, o.face, o.eye)
    let v = s.vertexShader, f = s.fragmentShader
    v = rep(v, '#include <common>', `#include <common>
      ${p ? '' : 'attribute vec4 aMat;'} varying vec4 vMat; varying vec3 vRest; ${o.limbs ? limbGlsl(o.limbs) : ''}`)
    v = rep(v, '#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      ${o.limbs ? 'objectNormal=limb(objectNormal,0.);' : ''}`)
    v = rep(v, '#include <begin_vertex>', `#include <begin_vertex>
      vMat=${p ? `vec4(${p.rough.toFixed(3)},${(p.metal ?? 0).toFixed(3)},${(p.sss ?? 0).toFixed(3)},${(p.clear ?? 0).toFixed(3)})` : 'aMat'}; vRest=position;
      ${o.limbs ? 'transformed=limb(position,1.);' : ''}`)
    f = rep(f, '#include <common>', `#include <common>
      varying vec4 vMat; varying vec3 vRest; uniform vec3 uRimDir,uRimCol,uCoolDir,uCoolCol; uniform float uTime; float gInside=0., gStrand=0.; vec3 gGlow=vec3(0.);
      ${o.face ? 'uniform vec4 uMouth,uOpen,uBlush,uNose; uniform vec2 uWob; uniform float uFront; uniform vec3 uIn;' : ''}
      ${o.eye ? 'uniform vec4 uGaze,uWet; uniform vec3 uIris,uIris2,uWhite;' : ''}`)
    if (o.face) f = rep(f, '#include <color_fragment>', `#include <color_fragment>
      {
        vec2 q=vRest.xy; float u=(q.x-uMouth.x)/uMouth.z;
        if(vRest.z>uFront && abs(u)<1.){
          float pr=pow(1.-u*u,uMouth.w), c=uMouth.y+uOpen.z*(u*u-.35)+uOpen.w*u+uWob.x*sin(u*8.+uWob.y)*(1.-u*u);
          if(q.y<c+uOpen.x*pr && q.y>c-uOpen.y*pr) discard;
        }
        if(gl_FrontFacing){
          if(vRest.z>0.){
            vec2 b=vec2(abs(q.x)-uBlush.x,q.y-uBlush.y);
            float k=exp(-dot(b,b)/(uBlush.z*uBlush.z))*uBlush.w*vMat.z;
            diffuseColor.rgb*=mix(vec3(1.),vec3(1.12,.42,.40),k);
            vec2 n=vec2(q.x,q.y-uNose.x); float nk=exp(-dot(n,n)/(uNose.y*uNose.y))*uNose.z*vMat.z;
            diffuseColor.rgb*=mix(vec3(1.),vec3(1.1,.45,.38),nk);
            if(uNose.w>0.){ // freckles
              float s=uBlush.z*.42; float fr=0.;
              vec2 o3[5]; o3[0]=vec2(-.5,.25); o3[1]=vec2(.35,.55); o3[2]=vec2(.1,-.35); o3[3]=vec2(-.95,-.25); o3[4]=vec2(.95,-.1);
              for(int i=0;i<5;i++) fr=max(fr,smoothstep(s*.27,s*.12,length(b+vec2(.02,-.012)-o3[i]*s*1.3)));
              diffuseColor.rgb*=mix(vec3(1.),vec3(.72,.45,.33),fr*uNose.w);
            }
          }
        } else { gInside=1.; float d=clamp((uFront*2.2-vRest.z)/(uFront*2.6),0.,1.); diffuseColor.rgb=uIn*mix(1.,.25,d); }
      }`)
    if (o.eye) f = rep(f, '#include <color_fragment>', `#include <color_fragment>
      {
        vec2 q=vRest.xy; vec2 g=uGaze.xy; vec2 d2=(q-g)*vec2(1.+.35*abs(g.x),1.+.35*abs(g.y)); float r=length(d2), R=uGaze.z, a=max(fwidth(r)*1.1,.004);
        vec3 w=uWhite*mix(1.,.80,smoothstep(.55,1.05,length(q))); w=mix(w,uWhite*vec3(.60,.66,.86),smoothstep(.30,1.0,q.y)*uWet.z);
        float an=atan(d2.y,d2.x);
        vec3 ir=mix(uIris,uIris2,smoothstep(.35*R,-.95*R,d2.y)); ir*=.88+.12*sin(an*22.)*smoothstep(uGaze.w*R,R*.8,r);
        ir*=mix(.30,1.,smoothstep(R,R*.80,r));
        ir=mix(vec3(.018,.010,.03),ir,smoothstep(uGaze.w*R-a,uGaze.w*R+a,r));
        w=mix(ir,w,smoothstep(R-a,R+a,r));
        // painted catch lights, so the eye is alive in any light
        vec2 h1=q-g*.82-vec2(-.33,.40)*R*1.15, h2=q-g*.9-vec2(.34,-.42)*R; float wb=1.+.12*sin(uTime*17.+q.x*9.)*uWet.y;
        float l1=smoothstep(.29*R*wb+a,.29*R*wb-a,length(h1*vec2(1.,.86))), l2=smoothstep(.13*R*wb+a,.13*R*wb-a,length(h2));
        float l3=uWet.x*smoothstep(.17*R+a,.17*R-a,length(q-g*.9-vec2(.42,.22)*R));
        float hl=max(max(l1,l2),l3)*step(.0,vRest.z);
        diffuseColor.rgb=mix(w,vec3(1.),hl); gGlow+=vec3(1.)*hl*.75;
        // tear pooled on the lower lid
        float tr=uWet.y*smoothstep(-.58,-.66,q.y+.06*sin(q.x*7.+uTime*6.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.88,1.),tr*.85); gGlow+=vec3(.2,.4,.5)*tr*.5;
      }`)
    if (!p) f = rep(f, '#include <color_fragment>', `#include <color_fragment>
      if(vMat.y<-.5){ // striped cloth, drawn here so the edges stay crisp: 1 round the body, 2 round the arms, 3 socks, 4 down the legs
        float k=floor(-vMat.y+.5), q=k<1.5?vRest.y*9.2:k<2.5?abs(vRest.x)*10.5:k<3.5?vRest.y*16.7:(abs(vRest.x)-.47)*8.+.25, w=fwidth(q);
        float s=smoothstep(.25-w,.25+w,abs(fract(q)-.5)); float lum=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));
        vec3 a=k<2.5?vec3(1.,.92,.78):k<3.5?vec3(1.,.9,.76):vec3(1.,.52,.01), b=k<2.5?vec3(.025,.012,.2):k<3.5?vec3(1.,.07,.1):vec3(.02,.006,.15);
        if(k<4.5) diffuseColor.rgb=mix(a,b,s)*lum;
        else { // hair: fine strands that follow each lock
          float fr=smoothstep(-.05,.12,vRest.z), pony=smoothstep(-.40,-.56,vRest.z);
          float a1=atan(vRest.z-.02,vRest.y-1.52)*15., a2=atan(vRest.x,1.98-vRest.y)*11., a3=vRest.x*24.+(vRest.y-1.9)*3.;
          float c=mix(mix(a2,a3,pony),a1,fr);
          gStrand=.55*sin(c)+.3*sin(c*2.7+1.3)+.2*sin(c*5.9+.4); gStrand*=1.-smoothstep(1.2,2.6,fwidth(c)*5.9);
          diffuseColor.rgb*=1.+.13*gStrand;
        }
      }`)
    if (!p) f = rep(f, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if(vMat.y<-4.5){
        vec3 px=dFdx(vViewPosition), py=dFdy(vViewPosition); vec3 r1=cross(py,normal), r2=cross(normal,px); float dt=dot(px,r1);
        float h=gStrand*.0075; vec3 g=sign(dt)*(dFdx(h)*r1+dFdy(h)*r2); normal=normalize(abs(dt)*normal+g*faceDirection);
      }`)
    f = rep(f, '#include <roughnessmap_fragment>', 'float roughnessFactor=vMat.x;')
    f = rep(f, '#include <metalnessmap_fragment>', 'float metalnessFactor=max(0.,vMat.y);')
    f = rep(f, '#include <lights_physical_fragment>', `#include <lights_physical_fragment>
      #ifdef USE_CLEARCOAT
      material.clearcoat=vMat.w*(1.-gInside);
      #endif`)
    f = rep(f, '#include <lights_fragment_end>', `#include <lights_fragment_end>
      {
        vec3 Vn=normalize(vViewPosition); float nv=saturate(dot(normal,Vn));
        #if NUM_DIR_LIGHTS > 0
          // light bleeding round the terminator: warm and red, as through skin
          float nl=dot(normal,directionalLights[0].direction);
          float wr=saturate((nl+.6)/1.6); float ex=max(wr*wr*.9-saturate(nl)*.9,0.);
          reflectedLight.directDiffuse+=ex*directionalLights[0].color*diffuseColor.rgb*vec3(1.1,.68,.56)*vMat.z*RECIPROCAL_PI*1.5;
          reflectedLight.directDiffuse+=ex*directionalLights[0].color*diffuseColor.rgb*(1.-vMat.z)*RECIPROCAL_PI*.35;
        #endif
        float fr=pow(1.-nv,2.6);
        float rim=fr*smoothstep(-.15,.75,dot(normal,uRimDir)), cool=fr*smoothstep(-.1,.8,dot(normal,uCoolDir));
        totalEmissiveRadiance+=(uRimCol*rim*(.35+diffuseColor.rgb*.9)+uCoolCol*cool*(.4+diffuseColor.rgb))*(1.-gInside)*${(o.rim ?? 1).toFixed(2)};
        totalEmissiveRadiance+=vMat.z*pow(1.-nv,2.)*diffuseColor.rgb*vec3(.34,.17,.13)*(1.-gInside);
        totalEmissiveRadiance+=gGlow+gInside*diffuseColor.rgb*.35;
      }`)
    s.vertexShader = v
    s.fragmentShader = f
  }
  return m
}

/** The depth pass of an animated instanced crowd, so its shadows move with it. */
export function limbDepth(l: Limbs): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })
  m.onBeforeCompile = (s) => {
    s.vertexShader = rep(rep(s.vertexShader, '#include <common>', `#include <common>\n${limbGlsl(l)}`), '#include <begin_vertex>', 'vec3 transformed=limb(position,1.);')
  }
  return m
}

/** A little photo studio in a sunset, for reflections: soft boxes, a warm horizon, a cool sky. */
export function studio(renderer: THREE.WebGLRenderer): THREE.Texture {
  const s = new THREE.Scene()
  const dome = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 p; void main(){ float y=p.y;
      vec3 c=mix(vec3(1.0,.62,.36),vec3(.28,.58,1.05),smoothstep(-.02,.55,y)); c=mix(c,vec3(.45,.42,.22),smoothstep(.02,-.25,y)); c*=mix(1.,.62,smoothstep(-.2,-1.,y));
      gl_FragColor=vec4(c*.95,1.); }`,
  }))
  s.add(dome)
  const soft = (x: number, y: number, z: number, w: number, h: number, c: number, i: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }))
    m.position.set(x, y, z)
    m.lookAt(0, 0, 0)
    s.add(m)
  }
  soft(-7, 9, 8, 7, 5, 0xfff4e0, 9)
  soft(9, 5, 5, 2.4, 8, 0xbfe4ff, 4)
  soft(3, 6, -10, 12, 4, 0xffc890, 5)
  soft(-10, 3, -4, 2, 7, 0x8fd0ff, 4)
  const pm = new THREE.PMREMGenerator(renderer)
  const t = pm.fromScene(s, 0.02).texture
  pm.dispose()
  return t
}
