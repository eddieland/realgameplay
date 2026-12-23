// The ad: ten seconds, cut like one. Everything is a pure function of t, so any moment can be drawn alone.
import * as THREE from 'three'
import { B, H, M, floppy, hold, loom, run, v3 } from './acts.ts'
import { type Body, Crowd, brenda, broth, ladle, midge, stockpot } from './cast.ts'
import { type Bit, Num, Swarm, broccoliGeo, burstGeo, cannon, carrotGeo, cloudGeo, coinGeo, coinHull, cursor, dropGeo, forkGeo, glow, jelly, kerbGeo, land, lens, mashGeo, puffGeo, shaker, sky, splatGeo } from './props.ts'
import { blend } from './rig.ts'
import { sstep } from './sdf.ts'
import { lights, shared } from './toon.ts'

const rnd = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }
const clamp = (x: number) => Math.min(1, Math.max(0, x))
const out = (x: number) => 1 - (1 - clamp(x)) ** 3
const back = (x: number) => { x = clamp(x); return 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2 }
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const bounce = (t: number, at: number) => (t < at ? 0 : Math.exp(-(t - at) * 7) * Math.cos((t - at) * 22))

export function director(r: THREE.WebGLRenderer, env: THREE.Texture, stage: HTMLElement, variant: 'win' | 'fail') {
  const only = new URLSearchParams(location.search).get('shot')
  const W = stage.clientWidth, Hh = stage.clientHeight
  const scene = new THREE.Scene(); scene.environment = env
  const cam = new THREE.PerspectiveCamera(50, W / Hh, 0.1, 400); scene.add(cam)
  const sun = lights(scene, 2048, 8)
  const S = sky(), L = lens(), scroll = { value: 0 }; L.u.uAsp.value = W / Hh
  scene.add(S.mesh, land(scroll), L.mesh)

  // ------------------------------------------------------------ the set
  const place = (n: number, seed: number, near: number, far: number, size: [number, number], sink = 0): Bit[] => Array.from({ length: n }, (_, i) => {
    const side = i % 2 ? 1 : -1, z = 8 - (i / n) * 100 - rnd(i, seed) * 6, x = side * (near + Math.pow(rnd(i, seed + 1), 1.4) * (far - near)), s = lerp(size[0], size[1], rnd(i, seed + 2)), d = Math.max(0, Math.abs(x) - 3.3)
    const y = -0.25 + sstep(0, 14, d) * (1.4 + 1.5 * Math.sin(z * 0.16 + (x > 0 ? 1.3 : 0)) + 1.1 * Math.sin(x * 0.22 + z * 0.09)) + sstep(10, 60, d) * 5
    return { x, y: y - sink, z, s, r: [0, rnd(i, seed + 3) * 6, (rnd(i, seed + 4) - 0.5) * 0.15] }
  })
  const add = (g: THREE.BufferGeometry, bits: Bit[], o: ConstructorParameters<typeof Swarm>[2]) => { const s = new Swarm(g, Math.max(1, bits.length), o); s.set(bits); scene.add(s.group); return s }
  add(broccoliGeo(1), place(30, 5, 6.2, 30, [0.8, 1.7]), { ink: 0.05, cast: true, inkMax: 3.4 })
  add(carrotGeo(), place(18, 9, 4.9, 14, [0.55, 0.95], 0.1), { ink: 0.045, cast: true, inkMax: 3.4 })
  add(forkGeo(), [{ x: -8.5, y: 0, z: -26, s: 1.5, r: [0.1, 0.4, 0.18] }, { x: 9.5, y: 0, z: -40, s: 1.8, r: [0, -0.4, -0.2] }], { ink: 0.05 })
  add(mashGeo(), [{ x: -27, y: -1, z: -84, s: 2.1, r: [0, 0.4, 0] }, { x: 24, y: -2, z: -92, s: 2.6, r: [0, 2, 0] }, { x: 58, y: -1, z: -96, s: 2, r: [0, 3, 0] }, { x: -62, y: -1, z: -96, s: 2.3, r: [0, 5, 0] }], { ink: 0.1, inkMax: 2.4, inkColor: '#5b2aa8' })
  add(cloudGeo(), [[-15, 19, -70, 2.2], [17, 24, -80, 2.8], [-30, 34, -90, 3.4], [32, 14, -70, 2.0], [-7, 42, -95, 2.6], [40, 42, -95, 3.4]].map(([x, y, z, s]) => ({ x: x!, y: y!, z: z!, s: s! })), { ink: 0.1, inkMax: 2, inkColor: '#3d7dff', rim: 0.4 })
  add(kerbGeo(), Array.from({ length: 110 }, (_, i) => ({ x: i % 2 ? 3.25 : -3.25, y: 0, z: 9 - Math.floor(i / 2) * 1.36, s: 1.12, c: Math.floor(i / 2) % 2 ? '#ff2f7d' : '#ffffff' })), { ink: 0.035 })

  // ------------------------------------------------------------ the players
  const mi = midge(), br = broth(), he = brenda(), pot = stockpot(), scoop = ladle(), gun = cannon(), salt = shaker()
  const potHome = new THREE.Group(); potHome.add(pot); scene.add(mi.root, br.root, he.root, potHome, scoop, gun, salt)
  const mean = new Crowd('mean', 26), scared = new Crowd('scared', 22), horde = new Crowd('mean', 40, 1.7); scene.add(mean.group, scared.group, horde.group)
  const easy = jelly('#3df0ff', '#0068ff'), hard = jelly('#ff6a8a', '#e00045'); scene.add(easy, hard)
  const nEasy = new Num('10'), nHard = new Num('90'), count = new Num('1'), hp = new Num('999'), pop1 = new Num('+99', '#5dff3a'), pop2 = new Num('0', '#ffe100'), pop3 = new Num('0', '#ffe100'), bawk = new Num('BAWK!', '#ffe100')
  scene.add(nEasy, nHard, count, hp, pop1, pop2, pop3, bawk)
  const drops = new Swarm(dropGeo(), 130, { ink: 0.1, coat: 1 }), coins = new Swarm(coinGeo(), 90, { ink: 0.03, coat: 1, hull: coinHull() }), puffs = new Swarm(puffGeo(), 40, { ink: 0.07, inkColor: '#4a2a8a' }), splats = new Swarm(splatGeo(), 40, { coat: 0.4, ink: 0.02, inkMax: 2.5 }), corns = new Swarm(dropGeo(), 40, { mat: glow('#ffe95a', 1.4), ink: 0.12, inkColor: '#ff5a00' })
  scene.add(drops.group, coins.group, puffs.group, splats.group, corns.group)
  const star = (c1: string, c2: string, n: number) => { const g = new THREE.Group(), a = new THREE.Mesh(burstGeo(n), glow(c1)), b = new THREE.Mesh(a.geometry, glow(c2)); b.scale.setScalar(0.62); b.position.z = 0.15; const k = new THREE.Mesh(a.geometry, glow('#1b1030')); k.scale.setScalar(1.1); k.position.z = -0.1; g.add(k, a, b); scene.add(g); return g }
  const flash = star('#ffb300', '#fffbe0', 9), bang = star('#ff2f4f', '#ffe600', 13), prize = star('#ffe100', '#ffffff', 14)
  const hand = cursor(); cam.add(hand)

  // ------------------------------------------------------------ the caption, in the ad's own voice
  const cap = document.createElement('div')
  cap.style.cssText = 'position:absolute;left:0;right:0;top:5.2%;text-align:center;font:400 46px/0.98 "Lilita One",sans-serif;color:#fff;-webkit-text-stroke:11px #1b1030;paint-order:stroke fill;text-shadow:0 5px 0 #1b1030;letter-spacing:.3px;pointer-events:none;padding:0 14px'
  stage.appendChild(cap)
  let said = ''
  const say = (html: string, t: number, at: number, y = 5.2) => { if (html !== said) { cap.innerHTML = html; said = html } cap.style.top = `${y}%`; const k = 0.6 + 0.4 * back((t - at) / 0.22); cap.style.transform = `scale(${k * (1 + 0.012 * Math.sin(t * 9))}) rotate(-2deg)` }

  // ------------------------------------------------------------ helpers
  const D: { drops: Bit[]; coins: Bit[]; puffs: Bit[]; splats: Bit[]; corns: Bit[]; mean: Body[]; scared: Body[]; horde: Body[] } = { drops: [], coins: [], puffs: [], splats: [], corns: [], mean: [], scared: [], horde: [] }
  const shot = (p: THREE.Vector3, at: THREE.Vector3, fov: number, shake: number, t: number, roll = 0) => {
    const n = (k: number) => Math.sin(t * 47 + k * 9) * 0.6 + Math.sin(t * 83 + k * 5) * 0.4
    cam.position.copy(p).add(v3(n(1), n(2), 0).multiplyScalar(shake)); cam.up.set(Math.sin(roll), Math.cos(roll), 0); cam.lookAt(at.clone().add(v3(n(3), n(4), 0).multiplyScalar(shake * 1.4))); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld()
  }
  const face = (o: THREE.Object3D, k = 1) => { o.quaternion.copy(cam.quaternion); o.rotateY(0.16 * k); o.rotateX(-0.1) }
  const key = (x: number, y: number, z: number, reach: number, dir = v3(-4, 7.5, 6)) => { sun.target.position.set(x, y, z); sun.position.copy(dir.normalize().multiplyScalar(30)).add(sun.target.position); Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach }); sun.shadow.camera.updateProjectionMatrix() }
  const num = (n: Num, x: number, y: number, z: number, s: number) => { n.visible = s > 0.001; n.position.set(x, y, z); n.scale.setScalar(Math.max(s, 0.001)); if (n.visible) face(n) }
  const spray = (o: THREE.Vector3, n: number, t: number, seed: number, c: string, v = 5, size = 0.16, dir = v3(0, 0.6, 0)) => {
    if (t < 0 || t > 1.4) return
    for (let i = 0; i < n; i++) {
      const a = rnd(i, seed) * 6.283, e = rnd(i, seed + 1), k = v * (0.45 + 0.75 * rnd(i, seed + 2)), vel = v3(Math.cos(a) * k * (1 - e * 0.5), (0.4 + e) * k, Math.sin(a) * k * (1 - e * 0.5)).addScaledVector(dir, k)
      const p = o.clone().addScaledVector(vel, t); p.y -= 7 * t * t; if (p.y < 0.03) continue
      vel.y -= 14 * t
      D.drops.push({ x: p.x, y: p.y, z: p.z, q: new THREE.Quaternion().setFromUnitVectors(v3(0, 0, 1), vel.normalize()), s: size * (0.5 + rnd(i, seed + 3)) * (1 - 0.4 * t), c })
    }
  }
  const steam = (o: THREE.Vector3, t: number, s: number, n = 6) => { for (let i = 0; i < n; i++) { const k = (t * 0.55 + i / n) % 1; D.puffs.push({ x: o.x + Math.sin(i * 5 + k * 3) * s * 0.35, y: o.y + k * s * 1.5, z: o.z + Math.cos(i * 4) * s * 0.3 - s * 0.2, s: s * 0.3 * Math.sin(Math.min(1, k * 1.15) * Math.PI) ** 0.6, r: [i, k * 2, 0] }) } }
  const setPot = (inPot: 'hen' | 'both', t: number) => {
    br.root.updateMatrixWorld(true); potHome.matrixAutoUpdate = true
    br.b.pot!.matrixWorld.decompose(potHome.position, potHome.quaternion, potHome.scale); potHome.updateMatrixWorld(true)
    const k = potHome.scale.x, at = v3(inPot === 'hen' ? -0.05 : 0.2, 0.44 + 0.025 * Math.sin(t * 9), 0.14).applyMatrix4(potHome.matrixWorld)
    he.root.position.copy(at); he.root.quaternion.copy(potHome.quaternion)
    return k
  }
  const flap = (t: number, k: number) => { he.b.wingL!.rotation.z = 0.95 + Math.sin(t * 26) * 0.75 * k; he.b.wingR!.rotation.z = -0.95 - Math.sin(t * 26 + 0.4) * 0.75 * k; he.b.head!.rotation.set(0, Math.sin(t * 13) * 0.18 * k, Math.sin(t * 17) * 0.14 * k); he.b.comb!.rotation.x = Math.sin(t * 26) * 0.2 * k; he.b.body!.scale.set(1 - 0.05 * Math.sin(t * 26) * k, 1 + 0.06 * Math.sin(t * 26) * k, 1) }
  /** The boss, holding his ladle in his left hand (screen right). */
  const boss = (x: number, z: number, s: number, ry: number, t: number, grip: THREE.Vector3, tilt: THREE.Euler, rest = v3(-1.02, 0.5, 0.35)) => {
    br.root.position.set(x, 0, z); br.root.rotation.y = ry; br.root.scale.setScalar(s); br.root.visible = true; loom(br, t)
    br.reach('armL', 'foreL', 'handL', grip, v3(1, -0.6, -0.2), new THREE.Euler(-0.4, 0, 0)); br.reach('armR', 'foreR', 'handR', rest, v3(-1, 0.1, -0.5), new THREE.Euler(0, 0.3, 0))
    br.root.updateMatrixWorld(true)
    const at = new THREE.Vector3().setFromMatrixPosition(br.b.handL!.matrixWorld); scoop.visible = true; scoop.scale.setScalar(s * 0.95)
    scoop.position.copy(at); scoop.quaternion.copy(br.root.quaternion).multiply(new THREE.Quaternion().setFromEuler(tilt)); scoop.translateY(0.2 * s); scoop.translateX(0.03 * s); scoop.translateZ(0.12 * s)
  }
  const crowdAt = (n: number, f: (i: number, col: number, row: number) => Partial<Body>, cols = 5): Body[] => Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / cols), col = (i % cols) - (cols - 1) / 2
    return { x: col * 1.05 + (rnd(i, 1) - 0.5) * 0.5, y: 0, z: -row * 1.05 + (rnd(i, 2) - 0.5) * 0.5, ry: (rnd(i, 3) - 0.5) * 0.5, s: 0.92 + rnd(i, 4) * 0.28, phase: rnd(i, 5) * 6.28, stride: 1, up: 0, ...f(i, col, row) }
  })

  // ------------------------------------------------------------ the shots
  function hook(t: number) {
    say('HE’S COOKING<br><span style="color:#ffe100">BRENDA!!</span>', t, 0.1)
    const k = sstep(0, 1.9, t)
    shot(v3(0.4 - 0.1 * k, 1.3, 5.3 - 0.6 * k), v3(0.12, 3.35, -4), 52, 0.012 + 0.05 * Math.abs(bounce(t, 0.35)), t, -0.03)
    boss(0.75, -15.5, 4, -0.06, t, v3(1.3, 0.95, 0.75), new THREE.Euler(0.25, 0.3, 0.12))
    br.express(blend(B.gloat, B.laugh, sstep(0.9, 1.2, t))); br.b.head!.rotation.x = 0.16 - 0.12 * sstep(0.9, 1.3, t)
    setPot('hen', t); he.root.scale.setScalar(3.3); flap(t, 1); he.express(H.panic); he.root.rotateY(-0.25); he.root.visible = true
    steam(v3(0.2, 8.6, -15.8), t, 2.2)
    spray(v3(0.75, 8.8, -14.7), 16, (t * 1.3) % 1.1, 3, '#ff9d00', 3.4, 0.42)
    // Midge looks back at us, and points at the obvious.
    mi.root.position.set(-0.3, 0, 0.35); mi.root.rotation.y = Math.PI - 0.75; const hop = Math.abs(Math.sin(t * 11)) * 0.06
    mi.b.hips!.position.y += hop; mi.b.hips!.scale.set(1 - hop * 0.6, 1 + hop, 1 - hop * 0.6); mi.b.hips!.rotation.x = -0.08; mi.b.chest!.rotation.y = -0.35; mi.b.head!.rotation.set(0.0, -1.15, 0.1 + 0.03 * Math.sin(t * 30))
    mi.b.legL!.rotation.x = -0.25; mi.b.legR!.rotation.x = 0.25; floppy(mi, t * 11, 0.8)
    mi.reach('armL', 'foreL', 'handL', v3(0.46, 0.9 + hop, 0.62), v3(0.5, -1, 0), new THREE.Euler(0, -0.6, 0.95, 'YXZ')); mi.b.fingL!.scale.setScalar(1.4)
    mi.reach('armR', 'foreR', 'handR', v3(-0.52, 0.72 + hop, 0.2), v3(-1, -0.6, 0), new THREE.Euler(0, 0, 0.6))
    mi.express(blend(M.shock, M.panic, sstep(1.0, 1.4, t)))
    mi.u.uLook.value.set(0.15 + 0.3 * sstep(0.7, 0.8, t) * sstep(1.3, 1.2, t), 0.1)
    D.mean.push(...crowdAt(15, (i, col, row) => ({ x: col * 1.15 + 0.3 + (rnd(i, 1) - 0.5) * 0.4, z: -5.4 - row * 1.25 + (rnd(i, 2) - 0.5) * 0.4, y: Math.abs(Math.sin(t * 7 + i)) * 0.25, phase: t * 7 + i, stride: 0.5, up: i % 3 === 0 ? 1 : 0.25 })))
    D.horde.push(...crowdAt(28, (i, col, row) => ({ x: col * 1.2 + (rnd(i, 1) - 0.5) * 0.5, z: -9.6 - row * 1.3, y: Math.abs(Math.sin(t * 7 + i * 2)) * 0.25, phase: t * 7 + i, stride: 0.5, up: i % 2 }), 6))
    sweat(t, 0.9)
    bawk.set('BAWK!', '#ffe100'); num(hp, 1.45, 2.75, -11.9, 1.85 * (1 + 0.04 * Math.sin(t * 9))); num(count, -0.1, 2.15 + hop, 0.2, 0.46); num(bawk, 2.42, 9.7, -13, 0.8 * (1 + 0.1 * Math.sin(t * 24))); bawk.rotateZ(-0.16)
    key(-0.2, 1, -3.5, 9)
  }
  const headAt = () => { mi.root.updateMatrixWorld(true); return new THREE.Vector3().setFromMatrixPosition(mi.b.head!.matrixWorld).add(v3(0, 0.35 * mi.root.scale.y, 0)) }
  const sweat = (t: number, k: number) => {
    const h = headAt()
    for (let i = 0; i < 7; i++) { const u = (t * 1.9 + i / 7) % 1, a = -2.6 + i * 0.86, d = 0.5 + u * 0.75, up = cam.up; void up
      const dir = v3(Math.sin(a), Math.cos(a) * 0.9 + 0.2, 0.15).normalize(), p = h.clone().addScaledVector(dir, d); p.y -= u * u * 0.35
      D.drops.push({ x: p.x, y: p.y, z: p.z, q: new THREE.Quaternion().setFromUnitVectors(v3(0, 0, 1), dir), s: 0.02 + 0.09 * k * Math.sin(Math.min(1, u * 1.1 + 0.1) * Math.PI), c: '#6fe6ff' }) }
  }
  const lane = (t: number, greedy: boolean) => {
    // Shot two: the lane, two jellies, and the prize behind them.
    const u = t - 1.9, z = -5.2 * u, x = lerp(0, greedy ? 1.45 : -1.45, sstep(0.55, 1.15, u) - 0.0) + (greedy ? 0 : 0.9 * sstep(0.35, 0.6, u) * sstep(0.95, 0.65, u))
    say(greedy ? 'BIG NUMBER =<br><span style="color:#ff5a7a">GOOD?</span>' : 'GET THE<br><span style="color:#ffe100">PEPPERMINATOR</span>', t, 1.95)
    const c = sstep(0, 2.1, u)
    shot(v3(x * 0.5 + 0.1, 3.6 - 0.5 * c, z + 7.6 - 0.8 * c), v3(x * 0.42, 1.85, z - 5.5), 52, 0.015, t, 0.02)
    mi.root.position.set(x, 0, z); mi.root.rotation.y = Math.PI + (sstep(0.4, 0.8, u) * sstep(1.3, 0.9, u)) * (greedy ? -0.5 : 0.5); run(mi, t * 13)
    mi.b.head!.rotation.y = -1.05 * sstep(1.5, 1.7, u) * sstep(2.2, 2.05, u); mi.express(greedy ? M.smug : blend(M.calm, M.joy, sstep(1.4, 1.7, u)))
    const pull = Math.max(0, bounce(u * 1, 0) * 0)
    mi.reach('armR', 'foreR', 'handR', v3(-0.3, 0.74 + pull, 0.55), v3(-1, -0.5, 0), new THREE.Euler(0, 0.9, 0.4)); mi.root.updateMatrixWorld(true)
    salt.visible = true; salt.position.copy(v3(-0.3, 0.76, 0.68).applyMatrix4(mi.root.matrixWorld)); salt.rotation.y = Math.PI
    const bz = -15.6, left = greedy ? 10 : Math.max(0, 10 - Math.floor(clamp((u - 1.0) / 1.0) * 10)), right = greedy ? 90 - Math.floor(clamp((u - 1.0) / 1.0) * 9) : 90
    const beat = (h: boolean) => (h && u > 1 ? 0.06 * Math.sin(u * 60) : 0)
    for (const [b, n, X, v, hit] of [[easy, nEasy, -1.4, left, !greedy], [hard, nHard, 1.4, right, greedy]] as const) {
      const w = beat(hit) + 0.03 * Math.sin(t * 6 + X); b.visible = v > 0; b.position.set(X, 0, bz); b.scale.set(1.12 * (1 + w), 1.25 * (1 - w), 1.12 * (1 + w)); b.rotation.y = X * -0.08
      n.set(String(v)); num(n, X * 0.97, 1.1, bz + 1.5, v > 0 ? 1.75 * (1 + Math.abs(w) * 2) : 0); n.quaternion.copy(cam.quaternion)
    }
    if (left === 0) { spray(v3(-1.55, 1.1, bz), 40, u - 2.0, 11, '#19c8ff', 5, 0.4); D.puffs.push({ x: -1.55, y: 1, z: bz, s: 1.6 }) }
    gun.visible = true; gun.position.set(0, 3.5 + 0.15 * Math.sin(t * 4), bz - 2.6); gun.rotation.set(0.25, t * 1.6 + 0.6, 0.2); gun.scale.setScalar(1.75)
    prize.visible = true; prize.position.set(0, 3.7, bz - 5); prize.scale.setScalar(2.7 + 0.12 * Math.sin(t * 8)); prize.rotation.z = t * 0.7
    for (let i = 0; i < 6; i++) { const k = ((t * 2.2 + i / 6) % 1), X = lerp(x + 0.3, greedy ? 1.4 : -1.4, k), Z = lerp(z - 1, bz + 1, k); D.corns.push({ x: X, y: 0.8 - 0.3 * k, z: Z, s: 0.17, r: [0, Math.PI, 0] }) }
    flash.visible = Math.sin(t * 60) > -0.2; flash.position.set(x + 0.3, 0.8, z - 1.05); flash.scale.setScalar(0.26); flash.rotation.z = t * 40
    if (greedy) spray(v3(1.55, 1.3, bz + 1), 10, (t * 3) % 1 * 0.6, 5, '#ff4a72', 3, 0.18, v3(0, 0.3, 1.2))
    void count
    boss(0.3, -40, 3.6, 0, t, v3(1.25, 0.95, 0.75), new THREE.Euler(0.2, 0.3, 0)); br.express(B.gloat); setPot('hen', t); he.root.visible = true; he.root.scale.setScalar(3); he.express(H.panic); flap(t, 1)
    steam(v3(0.3, 8.8, -40), t, 2.4, 4)
    D.horde.push(...crowdAt(35, (i, col, row) => ({ x: col * 1.15 + (rnd(i, 1) - 0.5) * 0.4, z: -20.5 - row * 1.4 + u * 0.8, y: Math.abs(Math.sin(t * 8 + i)) * 0.15, phase: t * 9 + i, up: i % 3 === 0 ? 1 : 0 }), 5))
    // The cursor drags, dithers, then commits.
    const hx = lerp(0, greedy ? 0.24 : -0.24, sstep(0.55, 1.1, u)) + (greedy ? 0 : 0.2 * sstep(0.3, 0.5, u) * sstep(0.95, 0.65, u))
    hand.visible = true; hand.position.set(hx + 0.12, -0.78 + 0.02 * Math.sin(t * 5), -2.2); hand.scale.setScalar(0.27 * (1 - 0.08 * sstep(0.2, 0.35, u))); hand.rotation.set(-0.45, -0.25, 0.35)
    key(x, 1, z - 4, 9)
  }
  function panic(t: number, u: number, hit: boolean) {
    say('NO NO NO<br><span style="color:#ffe100">NO NO NO</span>', t, 4.1)
    const z = 5.5 * u - 20, sway = Math.sin(t * 6) * 0.1
    shot(v3(0.35 + sway * 0.4, 0.8, z + 3.3 - 0.3 * u), v3(0.1, 1.85, z - 0.6), 60, 0.02, t, 0.07 + 0.03 * Math.sin(t * 5))
    mi.root.position.set(0.0 + sway, 0, z); run(mi, t * 17, 1.05, 0.12); mi.b.head!.rotation.x = -0.1; mi.b.head!.scale.setScalar(1.06)
    // Arms up, all pretence gone.
    for (const q of [1, -1] as const) { const n = q > 0 ? 'L' : 'R', f = Math.sin(t * 23 + q); mi.reach(`arm${n}`, `fore${n}`, `hand${n}`, v3(q * (0.72 + 0.05 * f), 1.22 + 0.13 * f * q, 0.24), v3(q, -0.6, 0.2), new THREE.Euler(0.15, q * -0.9, q * (1.75 + 0.3 * f), 'YXZ')); mi.b[`fing${n}`]!.scale.setScalar(0.95); mi.b[`fing${n}`]!.rotation.z = 0; mi.b[`hand${n}`]!.scale.multiplyScalar(1.3) }
    mi.express(M.panic); mi.u.uLook.value.set(0.25 * Math.sin(t * 9), 0.05); sweat(t, 1.15)
    for (let i = 0; i < 6; i++) { const k = (t * 2.4 + i / 6) % 1; D.puffs.push({ x: -0.2 + (i % 2 ? 0.35 : -0.35) * (1 + k), y: 0.12 + k * 0.3, z: z - 0.4 - k * 1.3, s: 0.24 * (1 - k * 0.6) }) }
    D.mean.push(...crowdAt(20, (i, col, row) => ({ x: col * 1.02 + (rnd(i, 1) - 0.5) * 0.35, z: z - 1.75 - row * 1.0 - Math.abs(col) * 0.12, y: Math.abs(Math.sin(t * 13 + i * 2)) * 0.22, phase: t * 13 + i * 2, stride: 1.1, up: i % 4 === 1 ? 0.2 : 1, lean: 0.22, ry: -col * 0.08 }), 5))
    D.horde.push(...crowdAt(25, (i, col, row) => ({ x: col * 1.1, z: z - 6.4 - row * 1.1, y: Math.abs(Math.sin(t * 12 + i)) * 0.2, phase: t * 13 + i, up: 1 }), 5))
    const sw = sstep(0.9, 1.6, u)
    boss(0.3, z - 12.5, 3.65, 0, t, v3(lerp(0.95, 0.5, sw), lerp(1.95, 1.5, sw), lerp(0.4, 0.9, sw)), new THREE.Euler(lerp(-0.3, 1.5, sw), 0, -0.25)); br.express(B.roar); setPot('hen', t); he.root.scale.setScalar(2.9); he.root.visible = true; he.express(H.panic); flap(t, 1); steam(v3(0.2, 7.9, z - 12.8), t, 1.8, 4)
    L.u.uLines.value = 0.75; L.u.uC.value.set(0.5, 0.5); key(0, 1, z - 2.5, 7)
    if (hit) { const k = u - 1.6; void k }
  }
  function blast(t: number) {
    const u = t - 5.7, k = out(u / 1.6)
    say(`<span style="color:#ffe100">PEPPER</span><br>THIS!!`, t, 5.75)
    shot(v3(0.5 - 0.3 * k, 1.05, 5.2 - 0.5 * k), v3(0.16, 2.3, -3.5), 54, 0.05, t, -0.07)
    mi.root.position.set(-0.34 - 0.04 * Math.sin(t * 70), 0, 0.5); mi.root.rotation.y = 1.86; mi.b.hips!.rotation.x = -0.14; mi.b.chest!.rotation.x = -0.06; const kick = 0.5 + 0.5 * Math.sin(t * 70)
    mi.b.legL!.rotation.set(-0.55, 0, 0.18); mi.b.legR!.rotation.set(0.5, 0, -0.18); mi.b.head!.rotation.set(-0.06, -1.3, 0.1); mi.b.hips!.position.y -= 0.02; mi.b.hips!.scale.y = 1 - 0.05 * kick; floppy(mi, t * 30, 1.2)
    gun.visible = true; gun.scale.setScalar(0.86); hold(mi, gun, kick); mi.root.updateMatrixWorld(true); gun.applyMatrix4(mi.root.matrixWorld)
    mi.express(M.grit)
    const muz = v3(0, 0.12, 1.42).applyMatrix4(gun.matrixWorld.compose(gun.position, gun.quaternion, gun.scale)), aim = v3(0, 0, 1).applyQuaternion(gun.quaternion)
    flash.visible = true; flash.position.copy(muz); face(flash, 0); flash.rotateZ(Math.floor(t * 30) * 1.7); flash.scale.setScalar(0.62 + 0.22 * kick)
    for (let i = 0; i < 26; i++) { const q = (t * 3.1 + i / 26) % 1, sp = v3((rnd(i, 1) - 0.5) * 0.9, (rnd(i, 2) - 0.25) * 0.65, 0), p = muz.clone().addScaledVector(aim, q * 15).addScaledVector(sp, q * 3); D.corns.push({ x: p.x, y: p.y, z: p.z, s: [0.1, 0.1, 0.2], q: gun.quaternion.clone() }) }
    // Bodies: each is hit at its own moment and flies its own way.
    for (let i = 0; i < 18; i++) {
      const col = (i % 4) - 1.5, row = Math.floor(i / 4), at = row * 0.26 + rnd(i, 7) * 0.22 - 0.25, x0 = 1.0 + col * 0.62 + row * 0.1 + (rnd(i, 1) - 0.5) * 0.4, z0 = -2.6 - row * 1.0 + (rnd(i, 2) - 0.5) * 0.4, q = u - at
      if (q < 0) { D.scared.push({ x: x0, y: Math.abs(Math.sin(t * 9 + i)) * 0.1, z: z0, ry: rnd(i, 3) * 0.6 - 0.3, s: 1.1, phase: t * 14 + i, stride: 0.7, up: 1 }); continue }
      const vx = (i % 2 ? 1 : -1) * (0.7 + rnd(i, 8) * 1.7), vy = 5.4 + rnd(i, 9) * 5, vz = (rnd(i, 10) - 0.7) * 3.5, y = vy * q - 6.2 * q * q
      if (y > -0.2) D.scared.push({ x: x0 + vx * q, y: Math.max(0, y), z: z0 + vz * q, ry: (rnd(i, 11) - 0.5) * 1.5, rx: 0.5 * Math.sin(q * 6 + i), rz: (i % 2 ? -1 : 1) * q * (2 + rnd(i, 12) * 5), s: 1.12, phase: q * 30, stride: 1.4, up: 1, sq: 1 + 0.35 * Math.exp(-q * 5) })
      if (i % 3 === 0) D.splats.push({ x: x0 * 1.1, y: 0.0, z: z0, s: [0.8 * back(q * 5), 0.7, 0.8 * back(q * 5)], r: [0, i, 0], c: '#ff2a1f' })
      spray(v3(x0, 0.7, z0), 7, q, i + 40, '#ff3322', 5.2, 0.24)
      for (let c = 0; c < 1; c++) { const X = x0 + (rnd(i, 20 + c) - 0.5) * 5 * q, Y = 0.6 + (6 + rnd(i, 22 + c) * 4) * q - 6 * q * q; if (Y > 0) D.coins.push({ x: X, y: Y, z: z0 + (rnd(i, 24 + c) - 0.2) * 4 * q, s: 0.75, r: [q * 5, q * 9 + i, 0] }) }
    }
    boss(0.2, -15.5, 3.75, 0.0, t, v3(1.2, 1.7, 0.5), new THREE.Euler(-0.2, 0, -0.5), v3(-1.0, 1.65, 0.6)); br.express(B.shock); setPot('hen', t); he.root.visible = true; he.root.scale.setScalar(3.4); he.express(H.panic); flap(t, 1); br.b.belly!.scale.set(1.08 + 0.06 * Math.sin(t * 50), 0.95, 1.1)
    num(pop1, -0.62, 3.75 + 0.3 * out(u * 2), -1.6, 0.85 * back(u * 4)); pop1.set('×99', '#5dff3a')
    num(pop2, 1.2, 2.55 + 0.35 * k, -2.6, 0.8 * back((u - 0.15) * 4)); pop2.set('-25', '#ffe100')
    num(hp, 0.5, 0, 0, 0)
    L.u.uLines.value = 0.45; L.u.uC.value.set(0.5, 0.5); key(-0.2, 1, -3, 8)
  }
  /** The cannon rides her shoulder, muzzle up behind her head. */
  const sling = () => { gun.visible = true; gun.scale.setScalar(0.85); gun.position.set(-0.5, 0.78, -0.02); gun.rotation.set(-0.95, 2.6, 0, 'YXZ'); mi.reach('armR', 'foreR', 'handR', v3(-0.47, 0.6, 0.2), v3(-1, -0.6, 0), new THREE.Euler(0, 0.4, 0.7)); mi.root.updateMatrixWorld(true); gun.applyMatrix4(mi.root.matrixWorld) }
  function topple(t: number) {
    const u = (t - 7.4), k = out(u / 1.0)
    say(`<span style="color:#ffe100">TASTY?</span>`, t, 7.4)
    shot(v3(0.4, 1.4, 6.5 - 0.8 * k), v3(0.2, 5.2, -5), 56, 0.09 * (1 - k) + 0.01, t, 0.05)
    mi.root.position.set(-0.35, Math.abs(Math.sin(t * 5)) * 0.05, 1.7); mi.root.rotation.y = 0.18; mi.b.hips!.rotation.y = 0.12 * Math.sin(t * 5); mi.b.legL!.rotation.x = -0.5; mi.b.legR!.rotation.x = 0.45; mi.b.shinR!.rotation.x = 0.4; mi.b.head!.rotation.set(-0.04, -0.12, 0.08); floppy(mi, t * 5, 0.8); mi.express(M.smug)
    sling()
    boss(0.2, -7.5, 4.3, 0, t, v3(1.5, 1.7, 0.2), new THREE.Euler(-0.3, 0, -0.9), v3(-1.5, 1.6, 0.2)); br.root.rotation.x = -0.35 * k; br.root.position.y = 1.0 * Math.sin(k * 2.6); br.express(B.shock); br.b.belly!.scale.set(0.95 + 0.1 * Math.sin(u * 40) * (1 - k), 1, 0.72)
    setPot('hen', t); potHome.position.y += 3.2 * k; potHome.rotation.z += 0.7 * k; he.root.position.set(-0.6 - 1.0 * k, 10.2 + 3 * k, -5.5 + 2 * k); he.root.rotation.set(0.2, 0.3, 0.5 * k); he.root.scale.setScalar(2.4); he.root.visible = true; he.express(H.panic); flap(t, 1.2)
    bang.visible = true; bang.position.set(0.35, 3.0, -4.4); bang.scale.setScalar(2.1 * back(u * 5)); bang.rotation.z = 0.2
    pop2.set('-999', '#ffe100'); num(pop2, 0.35, 3.05, -3.2, 1.35 * back(u * 4))
    for (let i = 0; i < 60; i++) { const a = rnd(i, 1) * 6.28, v = 3 + rnd(i, 2) * 6, y = 4 + (3 + rnd(i, 3) * 7) * u - 5 * u * u; if (y > 0.1) D.coins.push({ x: 0.2 + (Math.cos(a) * 0.8 + Math.sign(Math.cos(a)) * 0.45) * v * u, y, z: -5 + Math.sin(a) * v * u * 0.7, s: 1.1, r: [u * 6 + i, u * 5 + i, 0] }) }
    spray(v3(0.2, 9, -7), 30, u, 77, '#ff9d00', 6, 0.6); L.u.uFlash.value = 0.8 * (1 - clamp(u * 7)); L.u.uLines.value = 0.6; key(0, 3, -4, 10)
  }
  function glory(t: number) {
    const u = t - 8.3, k = out(u / 0.6)
    say(`BRENDA<br><span style="color:#5dff3a">SAVED!!</span>`, t, 8.35)
    shot(v3(0.35 - 0.15 * u, 0.85, 3.35 - 0.35 * k), v3(0.02, 1.36, 0), 52, 0.006, t, -0.04)
    const hop = Math.abs(Math.sin(t * 8)) * 0.12, land = 0.1 * bounce(t, 8.55)
    mi.root.position.set(-0.05, hop, 0); mi.root.rotation.y = 0.12 + 0.1 * Math.sin(t * 4); mi.b.hips!.scale.set(1 - hop * 0.5 + land, 1 + hop * 0.6 - land, 1 - hop * 0.5 + land); mi.b.head!.rotation.set(-0.04, 0, 0.1 * Math.sin(t * 8)); floppy(mi, t * 8, 1); mi.b.legL!.rotation.z = 0.12; mi.b.legR!.rotation.z = -0.12
    mi.reach('armL', 'foreL', 'handL', v3(0.6, 1.2, 0.12), v3(1, -0.5, 0), new THREE.Euler(0, 0, 1.7)); mi.express(M.joy)
    // The cannon across her hip; Brenda has taken the seat she feels she is owed.
    gun.visible = true; gun.scale.setScalar(0.66); gun.position.set(-0.36, 0.33, 0.44); gun.rotation.set(-0.22, 1.2, 0, 'YXZ'); mi.reach('armR', 'foreR', 'handR', v3(-0.42, 0.3, 0.5), v3(-1, -0.2, -0.3), new THREE.Euler(0, 0.5, 0.9)); mi.root.updateMatrixWorld(true); gun.applyMatrix4(mi.root.matrixWorld)
    boss(1.95, -7.5, 2.1, -0.35, t * 0.4, v3(1.2, 0.3, 0.6), new THREE.Euler(1.4, 0, 0.6), v3(-1.2, 0.25, 0.6)); br.root.position.y = -0.3; br.root.rotation.set(-0.25, -0.3, -0.16); br.b.head!.rotation.set(0.15, 0, 0.3 * Math.sin(t * 3)); br.express(B.out); scoop.visible = false; setPot('hen', t); potHome.rotateZ(-0.3); potHome.translateY(-0.12)
    he.root.visible = true; he.root.scale.setScalar(0.72); he.root.position.copy(v3(0.02, 1.56, 0.02).applyMatrix4(mi.root.matrixWorld)); he.root.position.y += (1 - back((u + 0.05) / 0.3)) * 1.6; he.root.rotation.set(0, -0.1, 0.06 * Math.sin(t * 8)); flap(t * 0.5, 0.5); he.express(H.proud)
    for (let i = 0; i < 80; i++) { const s = (t * (0.45 + rnd(i, 4) * 0.3) + rnd(i, 5)) % 1, X = (rnd(i, 1) - 0.5) * 6, Z = -3.6 + rnd(i, 3) * 4.6; if (Z > 0.2 && Math.abs(X) < 0.9) continue; D.coins.push({ x: X, y: 4.6 - s * 4.8, z: Z, s: 0.72, r: [t * 5 + i, t * 6 + i * 2, 0] }) }
    for (let i = 0; i < 10; i++) D.coins.push({ x: (rnd(i, 31) - 0.5) * 4.4, y: 0.06, z: -0.4 - rnd(i, 32) * 2.4, s: 0.8, r: [Math.PI / 2, 0, i] })
    D.scared.push(...crowdAt(6, (i, col) => ({ x: col * 1.0 - 0.4, z: -7.5 - (i % 2), ry: Math.PI + col * 0.4, phase: t * 16 + i, stride: 1.2, up: 1, y: Math.abs(Math.sin(t * 13 + i)) * 0.2 }), 6))
    num(pop1, 0.98, 0.62, 0.55, 0); pop1.set('+999', '#5dff3a')
    L.u.uC.value.set(0.5, 0.55); key(0, 1, -0.5, 5)
  }
  function bonk(t: number, u: number) {
    // The ladle arrives. Everything stops for it.
    const k = out(u / 0.22)
    say('<span style="color:#ff5a7a">OH.</span>', t, 5.7)
    shot(v3(0.7, 0.95, 4.1), v3(0, 1.1, 0), 50, 0.14 * Math.exp(-u * 5), t, -0.05)
    mi.root.position.set(0, 0, 0); mi.root.scale.set(1 + 0.55 * k, 1 - 0.58 * k + 0.1 * bounce(u, 0.15), 1 + 0.4 * k); mi.b.legL!.rotation.z = 0.7; mi.b.legR!.rotation.z = -0.7; mi.b.armL!.rotation.z = 0.5; mi.b.armR!.rotation.z = -0.5; mi.b.head!.rotation.z = 0.12; mi.express({ ...M.dead, look: [0.5 * Math.sin(u * 9), 0.4], up: [0.1, 0.35], eye: [1.25, 0.95] })
    scoop.visible = true; scoop.scale.setScalar(2.4); scoop.rotation.set(0.25, 0, Math.PI - 0.16); scoop.position.set(0.5, 4.72 + 1.6 * (1 - k), -0.62); bang.visible = true; bang.position.set(0, 1.5, -1.9); bang.scale.setScalar(2.0 * back(u * 6)); bang.rotation.z = 0.3
    for (let i = 0; i < 6; i++) { const a = t * 4 + i * 1.05; D.coins.push({ x: Math.cos(a) * 1.05, y: 1.05, z: Math.sin(a) * 0.9 + 0.1, s: 0.42, r: [0, a * 2, 0] }) }
    D.mean.push(...crowdAt(12, (i, col, row) => ({ x: col * 1.0 + (col > 0 ? 0.6 : -0.6), z: -1.7 - row * 1.1, y: Math.abs(Math.sin(t * 10 + i)) * 0.3, phase: t * 10 + i, stride: 0.5, up: 1 }), 6)); for (let i = 0; i < 8; i++) { const a = 3.3 + i * 0.4; D.puffs.push({ x: Math.cos(a) * (0.9 + k * 0.6), y: 0.15, z: Math.sin(a) * 0.8 + 0.1, s: 0.34 * (1 - 0.4 * clamp(u)) }) }
    pop2.set('-1', '#ff5a7a'); num(pop2, 0.95, 1.95 + 0.3 * k, 0.4, 0.6 * back(u * 4)); L.u.uFlash.value = 0.9 * (1 - clamp(u * 9)); L.u.uLines.value = 0.5; key(0, 1, -1, 6)
  }
  function soup(t: number, u: number) {
    // Two heads in a pot. One of them blames the other.
    const k = sstep(0, 2.6, u)
    say(u < 1.2 ? 'ONE JOB,<br>MIDGE.' : 'NOW IT’S SOUP<br><span style="color:#ff5a7a">FOR TWO</span>', t, u < 1.2 ? 6.8 : 7.95)
    shot(v3(0.35, 12.3 - 0.4 * k, 10.6 - 1.2 * k), v3(0.03, 8.5, -1), 48, 0.006, t, -0.03 + 0.03 * k)
    boss(0, -1.5, 4.2, 0.03, t, v3(1.35, 1.3, 0.4), new THREE.Euler(0, 0, -0.4), v3(-1.35, 1.75, 0.55)); br.express(blend(B.laugh, B.smug, sstep(0.9, 1.3, u))); br.b.head!.rotation.set(-0.08, 0, 0.03 * Math.sin(t * 6))
    setPot('both', t); const bob = 0.05 * Math.sin(t * 5)
    he.root.visible = true; he.root.scale.setScalar(2.1); he.root.position.add(v3(0.1, 0.35 - bob, 0.35)); he.root.rotation.set(0, -0.35, -0.08); he.express(H.glare); he.b.wingL!.rotation.z = -0.4; he.b.wingR!.rotation.z = 0.4
    mi.root.scale.setScalar(1.45); mi.root.position.copy(v3(-0.2, 0.44, 0.2).applyMatrix4(potHome.matrixWorld)).add(v3(0.0, -0.22 + bob, 0.1)); mi.root.rotation.y = 0.12; mi.b.head!.rotation.set(0.05, 0.05, 0.1 + 0.02 * Math.sin(t * 20)); mi.express(M.heartbreak); floppy(mi, t * 4, 0.3)
    mi.b.puffR!.rotation.z = 0.5; mi.b.puffL!.rotation.z = -0.5
    for (const q of [1, -1] as const) { const n = q > 0 ? 'L' : 'R'; mi.reach(`arm${n}`, `fore${n}`, `hand${n}`, v3(q * 0.42, 0.93, 0.5), v3(q, -0.4, 0), new THREE.Euler(1.2, -q * 1.3, 0)) }
    // Tears by the pint; salt from above.
    const h = headAt(); for (let i = 0; i < 12; i++) { const s = (t * 1.6 + i / 12) % 1, q = i % 2 ? 1 : -1; D.drops.push({ x: h.x + q * (0.27 + 0.42 * s), y: h.y - 0.02 + 0.55 * s - 1.35 * s * s, z: h.z + 0.55 + 0.2 * s, s: 0.13, c: '#6fe6ff', q: new THREE.Quaternion().setFromUnitVectors(v3(0, 0, 1), v3(q * 0.42, 0.55 - 2.7 * s, 0.2).normalize()) }) }
    steam(v3(0, 9.4, -2.6), t, 1.9, 7); spray(v3(0.6, 9.2, -0.4), 8, (t * 1.1) % 0.8, 9, '#ff9d00', 2, 0.2)
    L.u.uVig.value = 0.75; key(0, 8, -1, 5)
  }

  const objs = [mi.root, br.root, he.root, potHome, scoop, gun, salt, easy, hard, nEasy, nHard, count, hp, pop1, pop2, pop3, bawk, flash, bang, prize, hand]
  return (t: number) => {
    shared.uT.value = t
    for (const o of objs) o.visible = false
    mi.reset(); br.reset(); he.reset(); mi.root.visible = potHome.visible = br.root.visible = true
    gun.scale.setScalar(1); L.u.uLines.value = 0; L.u.uFlash.value = 0; L.u.uVig.value = 0.2
    for (const k in D) (D as Record<string, unknown[]>)[k]!.length = 0
    if (t < 1.9) hook(t)
    else if (t < 4.1) lane(t, variant === 'fail')
    else if (t < 5.7) panic(t, t - 4.1, variant === 'fail')
    else if (variant === 'fail') { if (t < 6.8) { bonk(t, t - 5.7); br.root.visible = potHome.visible = false } else soup(t, t - 6.8) }
    else if (t < 7.4) blast(t)
    else if (t < 8.3) topple(t)
    else glory(t)
    // Close-ups of the same moment, for looking at faces.
    if (only === 'face') { const h = headAt(), d = v3(0.12, 0.05, 1); shot(h.clone().addScaledVector(d, 2.6).add(v3(0, -0.05, 0)), h.clone().add(v3(0.02, 0.16, 0)), 42, 0, t); hand.visible = false; D.coins = D.coins.filter((c) => c.z < -0.8) }
    if (only === 'villain') { const h = new THREE.Vector3().setFromMatrixPosition(br.b.head!.matrixWorld); shot(h.clone().add(v3(-1.5, -1.6, 11.5)), h.clone().add(v3(0, 1.35, 0)), 46, 0, t, 0.04); mi.root.visible = hp.visible = count.visible = false; D.drops.length = Math.min(D.drops.length, 16) }
    if (only) cap.style.display = 'none'
    drops.set(D.drops); coins.set(D.coins); puffs.set(D.puffs); splats.set(D.splats); corns.set(D.corns); mean.set(D.mean); scared.set(D.scared); horde.set(D.horde)
    S.mesh.position.copy(cam.position); S.u.uSun.value.set(br.root.position.x - cam.position.x, 5 - cam.position.y + 2, br.root.position.z - cam.position.z).normalize()
    r.render(scene, cam)
    if (location.search.includes('census')) { const m = new Map<string, number>(); scene.traverseVisible((o) => { const x = o as THREE.InstancedMesh; if (x.isMesh) { const n = (x.geometry.getIndex()?.count ?? 0) / 3, k = `${n} x ${x.isInstancedMesh ? x.count : 1}${x.castShadow ? ' +shadow' : ''}`; m.set(k, (m.get(k) ?? 0) + 1) } }); console.warn([...m].map(([k, v]) => `${k} (${v})`).join(' | ')) }
  }
}
