// The cast sheet: one character per window, each lit and framed on its own.
import * as THREE from 'three'
import { B, H, M, floppy, loom, v3 } from './acts.ts'
import { Crowd, brenda, broth, midge, stockpot } from './cast.ts'
import { type Expr } from './rig.ts'
import { lights, shared } from './toon.ts'

export function bench(r: THREE.WebGLRenderer, env: THREE.Texture, view: string, stage: HTMLElement) {
  const W = stage.clientWidth, Ht = stage.clientHeight
  const scene = new THREE.Scene(); scene.environment = env; scene.environmentIntensity = 1
  const sun = lights(scene, 1024, 2.6); shared.uRimDir.value.set(0.5, 0.6, -1).normalize()
  const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 100)
  const back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, s: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = vec4(position.xy, 1., 1.); }', fragmentShader: 'varying vec2 v; uniform vec3 a, b; uniform float s; void main(){ vec2 p = v * vec2(s, 1.) + vec2(0., .1); float r = length(p); float k = smoothstep(-.1, .1, sin(atan(p.y, p.x) * 14.)); gl_FragColor = vec4(mix(mix(b, a, .35 + .3 * k), a, smoothstep(.1, 1.5, r)), 1.);\n#include <colorspace_fragment>\n}' })); back.renderOrder = -10; back.frustumCulled = false
  scene.add(back); r.autoClear = false
  const mi = midge(), br = broth(), he = brenda(), pot = stockpot(), goon = new Crowd('mean', 1); br.b.pot!.add(pot); scene.add(mi.root, br.root, he.root, goon.group)
  const label = (x: number, y: number, w: number, t: string, s = 22, c = '#fff') => { const d = document.createElement('div'); d.textContent = t; d.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;text-align:center;font:400 ${s}px/1 "Lilita One";color:${c};-webkit-text-stroke:${s * 0.26}px #1b1030;paint-order:stroke fill;text-shadow:0 3px 0 #1b1030`; stage.appendChild(d) }
  const win = (x: number, y: number, w: number, h: number, a: string, b: string, who: THREE.Object3D, from: THREE.Vector3, at: THREE.Vector3, fov: number) => {
    for (const o of [mi.root, br.root, he.root, goon.group]) o.visible = o === who
    back.material.uniforms.a!.value.set(a); back.material.uniforms.b!.value.set(b); back.material.uniforms.s!.value = w / h
    cam.fov = fov; cam.aspect = w / h; cam.position.copy(from); cam.lookAt(at); cam.updateProjectionMatrix(); shared.uRes.value.set(w, h)
    sun.position.set(-3, 6, 6).normalize().multiplyScalar(20).add(at); sun.target.position.copy(at)
    r.setViewport(x, Ht - y - h, w, h); r.setScissor(x, Ht - y - h, w, h); r.setScissorTest(true); r.clear(); r.render(scene, cam)
  }
  const moods: [string, Expr, string, string, (p: number) => void][] = [
    ['PANIC', M.panic, '#0034e0', '#25c9ff', () => { for (const q of [1, -1] as const) { const n = q > 0 ? 'L' : 'R'; mi.reach(`arm${n}`, `fore${n}`, `hand${n}`, v3(q * 0.62, 1.0, 0.36), v3(q, -0.8, 0), new THREE.Euler(0.2, 0, q * 1.5)) } }],
    ['SMUG', M.smug, '#ff3d00', '#ffd000', () => { mi.b.head!.rotation.set(-0.08, 0.12, -0.14) }],
    ['JOY', M.joy, '#00a843', '#c8ff2e', () => { mi.b.head!.rotation.z = 0.1; mi.reach('armL', 'foreL', 'handL', v3(0.62, 1.05, 0.34), v3(1, -0.6, 0), new THREE.Euler(0, 0, 1.5)) }],
    ['HEARTBREAK', M.heartbreak, '#3a0ea8', '#a04cff', () => { mi.b.head!.rotation.set(0.12, -0.1, 0.12); mi.b.puffR!.rotation.z = 0.45; mi.b.puffL!.rotation.z = -0.45 }],
  ]
  const cw = W / 2, ch = Ht * 0.315, by = ch * 2, bh = Ht - by
  if (view === 'cast') {
    moods.forEach(([n], i) => label((i % 2) * cw, Math.floor(i / 2) * ch + ch - 27, cw, n))
    label(0, by + 9, W, 'MIDGE’S PROBLEMS', 26, '#ffe100')
    for (const [i, n] of ['BIG BROTH', 'A SKILLET', 'BRENDA'].entries()) label([0, W * 0.44, W * 0.72][i]!, Ht - 30, [W * 0.44, W * 0.28, W * 0.28][i]!, n, i ? 18 : 22)
  }
  return (t: number) => {
    shared.uT.value = 1.3 + t
    moods.forEach(([, e, a, b, act], i) => {
      mi.reset(); mi.root.rotation.y = i % 2 ? -0.16 : 0.16; floppy(mi, 1 + i, 0.5); act(t); mi.express(e)
      win((i % 2) * cw, Math.floor(i / 2) * ch, cw, ch, a, b, mi.root, v3(0, 1.32, 5.2), v3(0, 1.2, 0), 21)
    })
    br.reset(); br.root.rotation.y = 0.12; loom(br, 1); br.reach('armR', 'foreR', 'handR', v3(-1.05, 0.62, 0.5), v3(-1, 0.1, -0.5), new THREE.Euler(0, 0.4, 0)); br.reach('armL', 'foreL', 'handL', v3(1.05, 0.62, 0.5), v3(1, 0.1, -0.5), new THREE.Euler(0, -0.4, 0)); br.express(B.gloat)
    win(0, by, W * 0.44, bh, '#c80032', '#ff8a00', br.root, v3(0, 1.5, 10), v3(0, 1.12, 0), 19)
    goon.set([{ x: 0, y: 0, z: 0, ry: 0.25, s: 1, phase: 0.6, stride: 0.6, up: 0.15 }]); win(W * 0.44, by, W * 0.28, bh, '#0050d8', '#3fd8ff', goon.group, v3(-0.1, 0.9, 7), v3(-0.02, 0.58, 0), 21)
    he.reset(); he.root.rotation.y = -0.3; he.b.wingL!.rotation.z = 0.5; he.b.wingR!.rotation.z = -0.5; he.express(H.proud); win(W * 0.72, by, W * 0.28, bh, '#e0006a', '#ff9ad0', he.root, v3(0, 0.75, 7), v3(0.02, 0.56, 0), 20)
  }
}
