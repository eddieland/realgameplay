// The material of the whole world: glossy vinyl with a coloured rim, saturated shade, and an ink
// line drawn by an inverted hull. One shader patch, so skinned, instanced and still forms agree.
import * as THREE from 'three'

export const INK = new THREE.Color('#1b1030')
export const shared = {
  uRimDir: { value: new THREE.Vector3(0.2, 0.7, -1).normalize() }, // world; set per shot
  uRim: { value: new THREE.Color('#9fe8ff') },
  uRes: { value: new THREE.Vector2(390, 844) },
  uHaze: { value: new THREE.Color('#7fd4ff') },
  uHazeAt: { value: new THREE.Vector2(26, 95) },
  uInk: { value: 1 },
  uT: { value: 0 },
}

export type Kind = 'plain' | 'eye' | 'mouth' | 'lane'
export interface ToyOpts { kind?: Kind; crowd?: boolean; coat?: number; rim?: number; uniforms?: Record<string, { value: unknown }>; transparent?: boolean; bindScale?: number }

// The crowd's limbs: rotated in the vertex shader from the skin weights, no skeleton per body.
export const CROWD_PARS = /* glsl */ `
attribute vec4 aLimb; attribute float aPan; attribute vec4 aAnim; // phase, stride, arms up, lean
uniform vec3 uShoulder; uniform vec3 uHip;
vec3 rx(vec3 p, float a){ float c=cos(a), s=sin(a); return vec3(p.x, c*p.y - s*p.z, s*p.y + c*p.z); }
vec3 rz(vec3 p, float a){ float c=cos(a), s=sin(a); return vec3(c*p.x - s*p.y, s*p.x + c*p.y, p.z); }
vec3 limbs(vec3 p, float w){
  float a = aAnim.x, st = aAnim.y, up = aAnim.z;
  vec3 sl = vec3(uShoulder.x,uShoulder.yz)*w, sr = vec3(-uShoulder.x,uShoulder.yz)*w, hl = vec3(uHip.x,uHip.yz)*w, hr = vec3(-uHip.x,uHip.yz)*w;
  vec3 o = p * (1. - dot(aLimb, vec4(1.)));
  o += aLimb.x * (sl + rz(rx(p - sl, -.5*up + sin(a)*st*.7), up*(1.9 + .35*sin(a*1.+.5))));
  o += aLimb.y * (sr + rz(rx(p - sr, -.5*up - sin(a)*st*.7), -up*(1.9 + .35*cos(a))));
  o += aLimb.z * (hl + rx(p - hl, -sin(a)*st*1.1));
  o += aLimb.w * (hr + rx(p - hr, sin(a)*st*1.1));
  o.y += w * aPan * .05 * abs(sin(a + .7)) * st;
  // the belly jiggles: a travelling bulge, and the body leans into the run
  float b = 1. + w * .06 * sin(a*2. + p.y*5.);
  o.xz *= mix(1., b, step(.05, p.y));
  o = rz(rx(o, aAnim.w), sin(a)*.09*st);
  return o;
}`

const patchVertex = (s: string, crowd: boolean) => {
  let v = s.replace('#include <common>', `#include <common>
    attribute vec3 aMat; varying vec3 vMat; varying vec3 vBind; varying vec3 vW;
    #ifdef EYE
      attribute vec3 aEye; attribute vec3 aEyeC; attribute vec3 aEyeR; varying vec3 vEye; varying float vAsp; uniform vec2 uEyeS; varying vec2 vUp;
    #endif
    #ifdef MOUTH
      attribute vec2 aM; varying vec2 vM;
    #endif
    ${crowd ? CROWD_PARS : ''}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
    vMat = aMat; vBind = position;
    #ifdef EYE
      vEye = aEye; vAsp = aEyeR.y / aEyeR.x;
      transformed = aEyeC + (transformed - aEyeC) * vec3(mix(uEyeS.x, uEyeS.y, step(0., aEye.z)));
    #endif
    #ifdef MOUTH
      vM = aM;
    #endif
    ${crowd ? 'transformed = limbs(transformed, 1.);' : ''}`)
    .replace('#include <project_vertex>', `#include <project_vertex>
    { vec4 wp = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        wp = instanceMatrix * wp;
      #endif
      vW = (modelMatrix * wp).xyz; }`)
  if (crowd) v = v.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = normalize(limbs(objectNormal, 0.));')
  return v
}

const EYE = /* glsl */ `
  { vec2 e = vEye.xy; float side = vEye.z; float inn = e.x * side;
    int i = side > 0. ? 1 : 0;
    float up = i == 1 ? uLidU.y : uLidU.x;
    vec2 q = (e - uLook * .42) * vec2(1., vAsp);
    float d = length(q), w = fwidth(d) + .004;
    vec3 white = mix(vec3(.80,.84,1.), vec3(1.), smoothstep(-.9,.5,e.y));
    vec3 c = white;
    vec3 iris = mix(uIris * 1.7 + .08, uIris * .55, smoothstep(-.45, .45, q.y));
    iris += uIris * .8 * smoothstep(.25, .5, d) * smoothstep(.1, -.5, q.y);
    c = mix(c, vec3(.022,.012,.05), 1. - smoothstep(uIrisR, uIrisR + w, d));
    c = mix(c, iris, 1. - smoothstep(uIrisR - .09 - w, uIrisR - .09, d));
    c = mix(c, vec3(.012,.006,.03), 1. - smoothstep(uPupil, uPupil + w, d));
    float g1 = length((q - vec2(-.17,.24)) / vec2(1.,1.1)), g2 = length(q - vec2(.2,-.2));
    glint = max(1. - smoothstep(.15, .15 + w, g1), .9 * (1. - smoothstep(.075, .075 + w, g2)));
    glint *= step(d, uIrisR + .12);
    c = mix(c, vec3(1.), glint);
    // wet lower rim when the tears come
    c = mix(c, vec3(.75,.95,1.), uWet * smoothstep(-.45,-.8, e.y + .12*sin(e.x*6.+uT*9.)));
    float edge = mix(1.25, -1.05, up) + uSlant * inn * .55 - .28 * e.x * e.x * (1. - up);
    float low = mix(-1.3, .5, uLidL) + .3 * e.x * e.x * uLidL * 1.6;
    float fe = fwidth(e.y) + .004;
    c *= mix(vec3(1.), vec3(.55,.5,.85), .8 * smoothstep(edge - .34, edge - .02, e.y) * step(.02, up + abs(uSlant)));
    glint *= 1. - smoothstep(edge - .08, edge, e.y);
    float lid = max(smoothstep(edge - fe, edge, e.y), 1. - smoothstep(low, low + fe, e.y));
    float line = max(smoothstep(edge - .13 - fe, edge - .13, e.y), 1. - smoothstep(low + .1, low + .1 + fe, e.y));
    c = mix(c, vec3(.022,.012,.05), line);
    vec3 skin = mix(uLidCol, uLidCol * vec3(.75,.55,.7), .5 * smoothstep(edge + .35, edge, e.y) * step(low + .1, e.y));
    c = mix(c, skin, lid); glint *= 1. - lid;
    diffuseColor.rgb = c; }`

const MOUTH = /* glsl */ `
  { vec2 p = vM; vec4 m = uMouth; vec4 m2 = uMouth2; // width, open, smile, skew | teeth top, teeth bottom, tongue, squareness
    vec3 dd; float inside_y = 0., upY = 0., loY = 0.;
    float e = .01;
    for (int i = 0; i < 3; i++) {
      vec2 s = p + (i == 1 ? vec2(e,0.) : i == 2 ? vec2(0.,e) : vec2(0.));
      float x = clamp(s.x / m.x, -.97, .97);
      float cv = m.z * (x*x - .45) + m.w * x + uWob * .05 * sin(x * 9. + uT * 14.);
      float tp = pow(max(1. - pow(abs(x), 2. + m2.w * 6.), 0.), .5);
      float share = clamp(.34 - m.z * .5, .06, .7);
      float u = cv + m.y * share * tp, l = cv - m.y * (1. - share) * tp;
      float d = max(s.y - u, l - s.y);
      float ox = abs(s.x) - m.x * .97;
      if (ox > 0.) d = length(vec2(ox, max(d, 0.)));
      if (i == 0) { dd.x = d; upY = u; loY = l; } else if (i == 1) dd.y = d; else dd.z = d;
    }
    float gl = abs(p.x) < m.x * .97 - e ? clamp(length(dd.yz - dd.x) / e, 1., 2.6) : 1.;
    float d = dd.x / gl, w = .7 * length(fwidth(p)) + .002;
    float T = .045 * uMThick;
    float a = 1. - smoothstep(T, T + w, d);
    vec3 c = mix(vec3(.30,.0,.07), vec3(.10,.0,.05), smoothstep(loY, upY, p.y));
    float tw = p.x / m.x;
    float tg = length((p - vec2(m.w*.3, loY - .02)) / vec2(m.x * .62, max(m.y * .52, .001) * m2.z + .0001));
    c = mix(c, mix(vec3(1.,.22,.33), vec3(.75,.05,.2), smoothstep(.3,1.,tg)), (1. - smoothstep(1., 1.+fwidth(tg), tg)) * step(.01, m2.z));
    float cc = m.z * (tw*tw - .45) + m.w * tw, sh = clamp(.34 - m.z * .5, .06, .7); float th = cc + m.y * sh - m2.x, bh = cc - m.y * (1. - sh) + m2.y;
    float tt = max(step(.001, m2.x) * smoothstep(th - w, th, p.y), step(.001, m2.y) * (1. - smoothstep(bh, bh + w, p.y)));
    float gap = uGap * (1. - smoothstep(.016, .016 + w, abs(p.x - .03))) * step(loY + m2.y, p.y);
    float n = uTeethN; float gr = n > 0. ? 1. - smoothstep(.012, .012 + w, abs(fract(p.x * n + .5) - .5) / n) : 0.;
    vec3 tc = mix(vec3(1.,.99,.93), vec3(.78,.74,.88), smoothstep(-.02, -.09, d) * .0 + gr * .75 + .35 * smoothstep(upY - .02, upY - .09, p.y) * 0.);
    c = mix(c, tc, tt * (1. - gap));
    if (m2.x > 0. && m2.y > 0. && th < bh) c = mix(c, vec3(.35,.2,.4), 1. - smoothstep(.012, .012 + w, abs(p.y - .5*(upY+loY))));
    c = mix(c, vec3(.022,.012,.05), smoothstep(-T * .5 - w, -T * .5, d));
    diffuseColor = vec4(c, a);
    if (a < .01) discard; }`

const LANE = /* glsl */ `
  { vec2 t = vec2(vW.x, vW.z - uScroll) / 1.25; vec2 id = floor(t), f = fract(t) - .5;
    float ck = mod(id.x + id.y, 2.);
    vec3 a = vec3(.06,.008,.42), b = vec3(.125,.02,.66);
    vec3 c = mix(a, b, ck);
    float ed = max(abs(f.x), abs(f.y)), w = fwidth(ed) + .002;
    float bev = smoothstep(.43 - w, .43 + w, ed) * (1. - smoothstep(.475, .475 + w, ed));
    float lit = (f.x + -f.y) > 0. ? 1. : -1.;
    c = mix(c, lit > 0. ? c * 1.7 + .05 : c * .5, bev * .8);
    c = mix(c, vec3(.03,.0,.2), smoothstep(.475, .475 + w, ed));
    float far = smoothstep(18., 70., -vViewPosition.z * -1.);
    diffuseColor.rgb = mix(c, mix(a, b, .5), far * .8); tileRough = mix(.3, .4, ck); }`

export function toy(o: ToyOpts = {}): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, clearcoat: o.coat ?? 0.6, clearcoatRoughness: 0.16, envMapIntensity: o.kind === 'lane' ? 0.22 : 0.55 })
  const kind = o.kind ?? 'plain'
  if (kind === 'lane') { m.specularIntensity = 0.45; m.clearcoat = 0.12 }
  if (kind === 'mouth' || o.transparent) { m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2 }
  m.defines = { ...m.defines, ...(kind === 'eye' ? { EYE: 1 } : kind === 'mouth' ? { MOUTH: 1 } : kind === 'lane' ? { LANE: 1 } : {}) }
  const rim = { value: o.rim ?? 1 }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uRimK: rim }, o.uniforms)
    s.vertexShader = patchVertex(s.vertexShader, o.crowd ?? false)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vMat; varying vec3 vBind; varying vec3 vW;
        uniform vec3 uRimDir, uRim, uHaze; uniform vec2 uHazeAt; uniform float uRimK, uT;
        #ifdef EYE
          varying vec3 vEye; varying float vAsp; uniform vec2 uLook, uLidU; uniform float uLidL, uSlant, uPupil, uIrisR, uWet; uniform vec3 uIris, uLidCol;
        #endif
        #ifdef MOUTH
          varying vec2 vM; uniform vec4 uMouth, uMouth2; uniform float uWob, uGap, uTeethN, uMThick;
        #endif
        #ifdef LANE
          uniform float uScroll;
        #endif`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float glint = 0., tileRough = .3;
        #ifdef EYE
          ${EYE}
        #endif
        #ifdef MOUTH
          ${MOUTH}
        #endif
        #ifdef LANE
          ${LANE}
        #endif
        if (vMat.z > .5 && vMat.z < 1.5) { float s = vBind.x * 5.2; float w = fwidth(s); diffuseColor.rgb *= mix(vec3(1.), vec3(.05,.16,.62), smoothstep(.25-w,.25+w, abs(fract(s)-.5))); }
        if (vMat.z > 1.5 && vMat.z < 2.5) { vec2 s = vBind.xy * 14.; vec2 w = fwidth(s) ; vec2 k = smoothstep(vec2(.25)-w, vec2(.25)+w, abs(fract(s)-.5)); diffuseColor.rgb = mix(vec3(.95,.97,1.), diffuseColor.rgb, .5*k.x + .5*k.y); }
      `)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = vMat.x;
        #ifdef EYE
          roughnessFactor = .12;
        #endif
        #ifdef LANE
          roughnessFactor = tileRough;
        #endif`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y;')
      .replace('#include <opaque_fragment>', `
        { vec3 V = normalize(vViewPosition); float nv = 1. - max(dot(normal, V), 0.);
          vec3 rd = normalize((viewMatrix * vec4(uRimDir, 0.)).xyz);
          float r = smoothstep(.45, .85, nv) * smoothstep(-.25, .6, dot(normal, rd));
          #if !defined(LANE) && !defined(MOUTH)
            outgoingLight += uRimK * r * uRim * (.35 + .65 * diffuseColor.rgb);
          #endif
          outgoingLight += glint;
          float L = dot(outgoingLight, vec3(.3,.55,.15));
          outgoingLight = max(mix(vec3(L), outgoingLight, 1.3), 0.);
          outgoingLight = mix(outgoingLight, uHaze, .72 * smoothstep(uHazeAt.x, uHazeAt.y, length(vViewPosition)));
        }
        #include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => `toy-${kind}-${o.crowd ?? false}`
  return m
}

/** The ink line. `width` is in the model's own units after scaling, held between 1.1 and 4.6 px. */
export function ink(width = 0.02, o: { crowd?: boolean; eye?: Record<string, { value: unknown }>; uniforms?: Record<string, { value: unknown }>; max?: number; color?: string } = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    defines: { ...(o.eye ? { EYE: 1 } : {}), ...(o.crowd ? { CROWD: 1 } : {}) },
    uniforms: { ...shared, uW: { value: width }, uMax: { value: o.max ?? 4.2 }, uCol: { value: o.color ? new THREE.Color(o.color) : INK }, ...o.uniforms, ...o.eye },
    vertexShader: /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>
      uniform float uW, uMax, uInk; uniform vec2 uRes; varying float vD;
      #ifdef EYE
        attribute vec3 aEye; attribute vec3 aEyeC; uniform vec2 uEyeS;
      #endif
      #ifdef CROWD
        ${CROWD_PARS}
      #endif
      void main() {
        #include <beginnormal_vertex>
        #ifdef CROWD
          objectNormal = limbs(objectNormal, 0.);
        #endif
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        #ifdef EYE
          transformed = aEyeC + (transformed - aEyeC) * vec3(mix(uEyeS.x, uEyeS.y, step(0., aEye.z)));
        #endif
        #ifdef CROWD
          transformed = limbs(transformed, 1.);
        #endif
        #include <skinning_vertex>
        #include <project_vertex>
        float px = -mvPosition.z * 2. / (projectionMatrix[1][1] * uRes.y);
        float t = clamp(uW, 1.1 * px, uMax * px) * uInk;
        mvPosition.xyz -= normalize(transformedNormal) * t; // three flips normals on back faces
        vD = -mvPosition.z;
        gl_Position = projectionMatrix * mvPosition;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uCol, uHaze; uniform vec2 uHazeAt; varying float vD;
      void main() { gl_FragColor = vec4(mix(uCol, uHaze, .8 * smoothstep(uHazeAt.x, uHazeAt.y, vD)), 1.);
        #include <colorspace_fragment>
      }`,
  })
}

/** Depth for the crowd's shadow, limbs and all. */
export function crowdDepth(uniforms: Record<string, { value: unknown }>): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${CROWD_PARS}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed = limbs(transformed, 1.);')
  }
  return m
}

/** A studio to reflect: blue above, pink at the horizon, violet below, and soft boxes for highlights. */
export function studio(r: THREE.WebGLRenderer): THREE.Texture {
  const s = new THREE.Scene()
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 d; void main(){ float y = normalize(d).y;
      vec3 c = mix(vec3(1.,.62,.55), vec3(.25,.62,1.), smoothstep(0.,.55,y));
      c = mix(c, vec3(.34,.14,.62), smoothstep(.05,-.25,y));
      gl_FragColor = vec4(c * .85, 1.); }`,
  })))
  const lamp = (x: number, y: number, z: number, w: number, h: number, c: string, k: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }))
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m)
  }
  lamp(-18, 26, 22, 20, 13, '#fff3dd', 9)
  lamp(24, 18, 14, 6, 22, '#ffd9f0', 4)
  lamp(0, 14, -30, 40, 7, '#8fe9ff', 4)
  lamp(-28, 6, -8, 5, 20, '#c9a0ff', 3)
  const p = new THREE.PMREMGenerator(r)
  const t = p.fromScene(s, 0.02).texture
  p.dispose()
  return t
}

/** The key, warm from the front left, and the shade, violet from below. The one shadow is the key's. */
export function lights(scene: THREE.Scene, map = 2048, reach = 7) {
  const sun = new THREE.DirectionalLight('#ffefd2', 2.9); sun.castShadow = true; sun.shadow.mapSize.set(map, map); sun.shadow.radius = 4; sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0004
  const hemi = new THREE.HemisphereLight('#a5dcff', '#b43cff', 0.55)
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 70 })
  scene.add(sun, sun.target, hemi)
  return sun
}
