import * as THREE from 'three'
import { Crowd, FACES, makeBaron, makeClem, makeCrouton } from './cast.ts'
import type { FaceName } from './face.ts'
import type { Stage } from './stage.ts'

/** Every character on a turntable: ?shot=cast&who=clem&face=joy&yaw=0.4&zoom=face */
export function castShot(st: Stage, q: URLSearchParams): void {
  const who = q.get('who') ?? 'clem', yaw = Number(q.get('yaw') ?? 0.35)
  st.scene.background = new THREE.Color(0x4fc3e8)
  st.scene.fog = null
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 40), new THREE.MeshStandardMaterial({ color: 0xffc46b, roughness: 0.6 }))
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  st.scene.add(floor)
  const faces = (q.get('face') ?? 'calm').split(',') as FaceName[]
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  const head = q.get('zoom') === 'face'
  if (who === 'beet') {
    const c = new Crowd(8)
    c.set([-0.55, 0.55].map((x, i) => ({ x, y: 0, z: 0, yaw, s: 1, phase: i * 2 + 1, run: 1, raise: 0.8, wob: 1, shock: i === 1 })))
    st.scene.add(c.group)
    st.look(V(0, 1.1, 5), V(0, 0.7, 0), 38)
    st.shadowAt(0, 0, 4)
    return
  }
  const make = { clem: makeClem, baron: makeBaron, crouton: makeCrouton }[who]!
  const H = { clem: 2.2, baron: 4.2, crouton: 0.8 }[who]!, F = { clem: 1.5, baron: 2.0, crouton: 0.5 }[who]!, S = { clem: 1.15, baron: 3, crouton: 0.62 }[who]!
  const cols = faces.length > 1 ? 2 : 1, rows = Math.ceil(faces.length / cols)
  const list = head ? faces : faces.slice(0, 1)
  const a = make()
  st.scene.add(a.group)
  a.group.rotation.y = yaw
  const p = a.rig.rest()
  p.headR = [Number(q.get('nod') ?? 0), Number(q.get('turn') ?? 0), 0]
  st.shadowAt(0, 0, H)
  const w = st.renderer.domElement.clientWidth, h = st.renderer.domElement.clientHeight
  if (!head) { a.act(p, FACES[list[0]!]); st.look(V(0, H * 0.62, H * 2.5), V(0, H * 0.5, 0), 34); return }
  st.renderer.autoClear = false
  st.renderer.setScissorTest(true)
  list.forEach((f, i) => {
    const W = w / cols, HH = h / rows
    st.renderer.setViewport((i % cols) * W, h - HH * (1 + Math.floor(i / cols)), W, HH)
    st.renderer.setScissor((i % cols) * W, h - HH * (1 + Math.floor(i / cols)), W, HH)
    st.camera.aspect = W / HH; st.camera.updateProjectionMatrix()
    a.act(p, FACES[f])
    st.look(V(0, F + S * 0.1, S * 3.6), V(0, F, 0), (2 * Math.atan((S * 0.5) / Math.min(1, W / HH) / (S * 3.6)) * 180) / Math.PI)
    st.renderer.clear()
    st.draw()
  })
}

/** One poster: Clem four ways, then the others. */
export function lineup(st: Stage, host: HTMLElement): void {
  const { scene, renderer } = st, w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  const sweep = (a: string, b: string) => {
    const c = document.createElement('canvas'), g = c.getContext('2d')!
    c.width = 256; c.height = 256
    const f = g.createRadialGradient(128, 110, 10, 128, 128, 190)
    f.addColorStop(0, a); f.addColorStop(1, b)
    g.fillStyle = f; g.fillRect(0, 0, 256, 256)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
    return t
  }
  const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 48).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: 0x2a0a4a, opacity: 0.32 }))
  floor.receiveShadow = true
  scene.fog = null
  scene.add(floor)
  renderer.autoClear = false
  renderer.setScissorTest(true)
  const say = (text: string, x: number, y: number, size: number, color = '#fff') => {
    const d = document.createElement('div')
    d.textContent = text
    d.style.cssText = `position:absolute;left:${x}px;top:${y}px;transform:translate(-50%,-50%) rotate(-2deg);white-space:nowrap;font:400 ${size}px/1 "Lilita One",sans-serif;color:${color};-webkit-text-stroke:${size * 0.24}px #1b1030;paint-order:stroke fill;filter:drop-shadow(0 ${size * 0.1}px 0 #1b1030)`
    host.append(d)
  }
  const pane = (x: number, y: number, W: number, H: number, bg: THREE.Texture, from: THREE.Vector3, at: THREE.Vector3, fov: number) => {
    renderer.setViewport(x, h - y - H, W, H); renderer.setScissor(x, h - y - H, W, H)
    st.camera.aspect = W / H; st.camera.fov = 0
    scene.background = bg
    st.look(from, at, fov)
    renderer.clear()
    st.draw()
  }
  const clem = makeClem(), wob = 7
  scene.add(clem.group)
  const F = Math.round(h * 0.29), W = w / 2
  const looks: [FaceName, string, string, string, number][] = [['joy', 'joy', '#ffe27a', '#ff8a1f', 0.25], ['panic', 'panic', '#c8b0ff', '#5a22c8', -0.15], ['smug', 'smug', '#a8ffd8', '#0a9a8a', 0.35], ['heartbreak', 'heartbreak', '#a8dcff', '#1f5ad0', -0.3]]
  looks.forEach(([f, name, a, b, yaw], i) => {
    const p = clem.rig.rest()
    p.headR = [f === 'heartbreak' ? 0.06 : -0.04, 0, [0.1, -0.06, -0.14, 0.12][i]!]
    p.headSq = f === 'panic' ? 1.1 : f === 'heartbreak' ? 0.97 : 1.02
    if (f === 'joy') { p.hand = [[0.55, 1.02, 0.34], [-0.55, 1.02, 0.34]]; p.point = [[0.1, 1, 0], [-0.1, 1, 0]]; p.curl = [1.5, 1.5] }
    if (f === 'panic') { p.hand = [[0.42, 1.08, 0.34], [-0.42, 1.06, 0.34]]; p.point = [[0.1, 1, -0.12], [-0.1, 1, -0.12]]; p.elbow = [[1, -0.8, 0], [-1, -0.8, 0]] }
    if (f === 'smug') p.hand = [[0.34, 0.6, 0.12], [-0.34, 0.6, 0.12]]
    p.extra = { lick: [0, 0, 0.1 * i] }
    clem.group.rotation.y = yaw
    clem.act(p, { ...FACES[f], wobP: wob })
    st.shadowAt(0, 0, 2.4)
    pane((i % 2) * W, Math.floor(i / 2) * F, W, F, sweep(a, b), V(0.1, 1.62, 3.9), V(0, 1.47, 0), 24.5)
    say(name, (i % 2) * W + W / 2, Math.floor(i / 2) * F + F - 19, 25)
  })
  scene.remove(clem.group)
  const baron = makeBaron(), pup = makeCrouton(), crowd = new Crowd(4)
  const bp = baron.rig.rest()
  bp.hand = [[1.75, 2.75, 0.4], [-1.38, 1.05, 0.4]]; bp.elbow = [[1, -0.6, -0.2], [-1.4, 0.2, -0.4]]; bp.curl = [0.2, 0.9]; bp.point = [[0.2, 1, 0], null]
  baron.act(bp, { ...FACES.gloat, gx: 0 }); baron.group.position.set(-0.05, 0, -1.2)
  const pp = pup.rig.rest()
  pp.extra = { earL: [0, 0, 0.3], earR: [0, 0, -0.1], tail: [0, 0.4, 0] }; pp.headR = [-0.06, 0, 0.14]
  pup.act(pp, FACES.joy); pup.group.position.set(1.2, 0, 1.55); pup.group.scale.setScalar(1.7); pup.group.rotation.y = -0.25
  crowd.set([{ x: -1.25, y: 0, z: 1.2, yaw: 0.3, s: 1.08, phase: 1.2, run: 0.5, raise: 1.6, wob: 0.6, shock: false }])
  scene.add(baron.group, pup.group, crowd.group)
  st.shadowAt(0, 0, 4.5)
  pane(0, F * 2, w, h - F * 2, sweep('#ffb0d8', '#b01a8a'), V(0, 2.2, 10.2), V(0, 1.82, 0), 25.5)
  say('Clem Dash', w / 2, F, 34, '#ffd21f'); say('Baron Rutabad', w * 0.5, F * 2 + 20, 27, '#ffd21f'); say('a Beetnik', w * 0.23, h - 22, 25); say('Crouton', w * 0.78, h - 22, 25)
}
