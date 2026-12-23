// Ten seconds, directed: the want, the threat, the panic, then the hit and the payoff, or the fail.
// Everything is a function of t, so any moment renders exactly the same twice.
import * as THREE from 'three'
import { Crowd, FACES, makeBaron, makeClem, makeCrouton, type Beet } from './cast.ts'
import { mix, type Expr } from './face.ts'
import { toy } from './mat.ts'
import { Block, coinGeo, GEO, makeCage, makeGun, makeHand, makePopper, Pool } from './props.ts'
import type { Pose } from './rig.ts'
import type { V } from './sdf.ts'
import type { Stage } from './stage.ts'
import { INK, Label, painted } from './text.ts'
import { ground, makeWorld } from './world.ts'

export type Variant = 'win' | 'fail'
const PI = Math.PI, S = Math.sin, C = Math.cos
const c01 = (x: number) => Math.min(1, Math.max(0, x))
const k = (t: number, a: number, b: number) => c01((t - a) / (b - a))
const ss = (t: number, a: number, b: number) => { const x = k(t, a, b); return x * x * (3 - 2 * x) }
const back = (x: number, s = 1.9) => 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const lv = (a: V, b: V, t: number): V => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
const ring = (t: number, f = 16, d = 5) => (t < 0 ? 0 : S(t * f) * Math.exp(-t * d)) // a spring let go at 0
const rnd = (i: number, q = 1) => { const v = S(i * 127.1 + q * 311.7) * 43758.5453; return v - Math.floor(v) }
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

const HERO_Z = -7.6, BLOCK_Z = -11.2, HIT = 5.25, SLAM = 6.15
const BEET_JUICE = [0xff2f9c, 0xff6cc0, 0xd01a9a]

export class Story {
  private readonly clem = makeClem()
  private readonly baron = makeBaron()
  private readonly pup = makeCrouton()
  private readonly crowd = new Crowd(40)
  private readonly world
  private readonly gun = makeGun()
  private readonly popper = makePopper()
  private readonly popper2 = makePopper()
  private readonly cage = makeCage()
  private readonly hand = makeHand()
  private readonly good = new Block(0x3a18d8, 0x9a5aff, 0x2a0f9c)
  private readonly bad = new Block(0x0a9a4a, 0x7af05a, 0x067a3c)
  private readonly flash = [0, 1, 2, 3].map(() => new THREE.Sprite(new THREE.SpriteMaterial({ map: painted('burst'), transparent: true, depthWrite: false, toneMapped: false, fog: false })))
  private readonly beam: THREE.Mesh
  private readonly lines: THREE.Sprite
  private readonly tag = { foe: new Label(), me: new Label(), pop: [new Label(), new Label(), new Label()] }
  private readonly pool: Record<'chunk' | 'drop' | 'puddle' | 'puff' | 'coin' | 'pellet' | 'shard' | 'paper' | 'heart' | 'blob', Pool>
  private readonly mound: THREE.Mesh
  private readonly cap: HTMLDivElement
  private readonly tint: HTMLDivElement

  constructor(private readonly st: Stage, host: HTMLElement) {
    const { scene, camera } = st
    this.world = makeWorld(scene)
    const g = new THREE.Group()
    g.add(this.clem.group, this.baron.group, this.pup.group, this.crowd.group, this.gun, this.popper2, this.cage, this.good.group, this.bad.group, ...this.flash, this.tag.foe, this.tag.me, ...this.tag.pop)
    scene.add(g)
    this.clem.rig.by.handR!.add(this.popper)
    this.popper.position.set(0.02, 0.09, 0.02)
    const glossy = (o: Parameters<typeof toy>[0] = {}) => toy(o)
    this.pool = {
      chunk: new Pool(GEO.chunk(), glossy(), 160), drop: new Pool(GEO.drop(), glossy({ rim: 1.4 }), 70, false), puddle: new Pool(GEO.puddle(), glossy(), 60),
      puff: new Pool(GEO.puff(), glossy({ coat: false }), 60, false), coin: new Pool(coinGeo(), glossy({ plain: { rough: 0.2, metal: 0.35, clear: 1 }, color: 0xffc814, emissive: 0x3a1c00 }), 130),
      pellet: new Pool(GEO.pellet(), glossy({ plain: { rough: 0.2, clear: 1 }, color: 0xb6ff2a, emissive: 0x5ab800 }), 40, false),
      shard: new Pool(GEO.shard(), glossy({ plain: { rough: 0.12, sss: 0.6, clear: 1 } }), 60), paper: new Pool(GEO.confetti(), glossy({ plain: { rough: 0.4, clear: 0.5 }, side: THREE.DoubleSide }), 120, false),
      heart: new Pool(GEO.heart(), glossy(), 24, false),
      blob: new Pool(new THREE.CircleGeometry(1, 24).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: painted('glow'), color: 0x3a0f2a, transparent: true, opacity: 0.62, depthWrite: false }), 60, false),
    }
    this.pool.blob.mesh.renderOrder = 1
    for (const p of Object.values(this.pool)) scene.add(p.mesh)
    const fuse = new THREE.MeshBasicMaterial({ map: painted('beam'), color: 0xfff08a, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })
    this.beam = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 5.5).translate(0, 2.75, 0), fuse)
    scene.add(this.beam)
    this.lines = new THREE.Sprite(new THREE.SpriteMaterial({ map: painted('lines'), transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }))
    this.lines.renderOrder = 15
    camera.add(this.lines, this.hand)
    this.mound = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.42, 12, 30).rotateX(PI / 2), toy({ plain: { rough: 0.8, sss: 0.3 }, color: 0xa8542a }))
    this.mound.scale.y = 0.75
    this.mound.castShadow = this.mound.receiveShadow = true
    scene.add(this.mound)
    this.tint = document.createElement('div')
    this.tint.style.cssText = 'position:absolute;inset:0;pointer-events:none'
    this.cap = document.createElement('div')
    this.cap.style.cssText = 'position:absolute;left:0;right:0;top:7.5%;text-align:center;font:400 46px/1.02 "Lilita One",sans-serif;color:#fff;-webkit-text-stroke:11px #1b1030;paint-order:stroke fill;filter:drop-shadow(0 5px 0 #1b1030);pointer-events:none;padding:0 10px'
    host.append(this.tint, this.cap)
  }

  // -------------------------------------------------------------------------------------------- poses

  /** A big loose run: feet wheel round, hips bounce, the chest leans in. */
  private run(ph: number, lean = 0.26): Pose {
    const p = this.clem.rig.rest()
    const b = Math.abs(S(ph))
    p.hips = [0.03 * S(ph), 0.53 + 0.11 * b, 0]
    p.sq = 0.93 + 0.13 * b
    p.hipR = [lean * 0.5, 0.22 * S(ph), 0.06 * S(ph)]
    p.chestR = [lean * 0.7, -0.4 * S(ph), 0]
    p.headR = [-lean * 0.7, 0.2 * S(ph), 0.05 * S(ph * 2)]
    p.headSq = 1.03 - 0.07 * C(ph * 2)
    for (const [i, q] of [[0, ph], [1, ph + PI]] as const) {
      const f = i ? -1 : 1
      p.foot[i] = [0.14 * f, 0.13 + 0.3 * Math.max(0, C(q)) ** 1.2, 0.42 * S(q)]
      p.footR[i] = 0.75 * Math.max(0, -S(q)) + 0.35 * C(q) - 0.2
      p.hand[i] = [0.5 * f, 0.74 + 0.16 * S(q) * -1, -0.42 * S(q)]
      p.elbow[i] = [0.6 * f, -0.2, -1]
      p.curl[i] = 1.2
    }
    const w = (o: number) => S(ph * 2 - o)
    p.extra = { pony0: [0.18 * w(0.5) - 0.1, 0.2 * S(ph - 0.4), 0], pony1: [0.3 * w(1.1), 0.24 * S(ph - 0.9), 0], pony2: [0.38 * w(1.7), 0.2 * S(ph - 1.4), 0], lick: [0.4 * w(0.8), 0, 0.2 * S(ph)], pack: [0.1 * w(0.7), 0, 0.06 * S(ph)] }
    return p
  }

  /** Both hands on the Big Mash. `kick` is recoil. */
  private aim(kick: number, t: number): Pose {
    const p = this.clem.rig.rest()
    p.hips = [0, 0.47 - 0.05 * kick, -0.06 - 0.13 * kick]
    p.hipR = [-0.12 - 0.12 * kick, 0, 0]
    p.sq = 1 - 0.1 * kick
    p.chestR = [-0.06 - 0.16 * kick, 0.1, 0]
    p.headR = [0.16, 0, 0.05]
    p.headSq = 1 - 0.1 * kick
    p.foot = [[0.26, 0.13, 0.32], [-0.3, 0.13, -0.38]]
    p.footR = [0, 0.1]
    const g: V = [-0.14, 0.7 + 0.05 * kick, 0.42 - 0.2 * kick]
    p.hand = [[g[0] + 0.09, g[1] - 0.03, g[2] + 0.42], [g[0] - 0.08, g[1] - 0.06, g[2] - 0.1]]
    p.elbow = [[1, -0.8, 0.1], [-1, -0.5, -0.6]]
    p.curl = [1.1, 1.3]
    this.gun.position.set(...g)
    this.gun.rotation.set(-0.12 * kick - 0.02, 0, 0.08 * S(t * 30) * kick)
    const j = S(t * 34)
    p.extra = { pony0: [-0.35 + 0.1 * j, 0, 0.05 * j], pony1: [-0.3 - 0.1 * j, 0, 0], pony2: [-0.3 + 0.14 * j, 0, 0], lick: [-0.5 + 0.2 * j, 0, 0] }
    return p
  }

  private bpose(t: number, laugh: number): Pose {
    const p = this.baron.rig.rest()
    const l = S(t * 15) * laugh
    p.sq = 1 + 0.035 * S(t * 3) + 0.045 * l
    p.headSq = 1 + 0.04 * l
    p.hipR = [-0.1 * laugh, 0.06 * S(t * 2.1), 0.03 * S(t * 2.6)]
    p.headR = [-0.04 * laugh, 0, 0.05 * S(t * 2.3)]
    p.hand = [[1.12, 2.0 + 0.07 * S(t * 2.3), 1.25], [-1.42, 1.05, 0.35]]
    p.elbow = [[1, -1, -0.3], [-1.4, 0.2, -0.4]]
    p.curl = [1.25, 0.9]
    p.handR = [[0, 0, 0], [0, 0, 0.4]]
    p.extra = { leaf0: [0.06 * S(t * 3.1), 0, 0.08 * S(t * 2.7)], leaf1: [0.07 * S(t * 2.6 + 1), 0, 0.09 * S(t * 3.3 + 2)], crown: [0.04 * l, 0, 0.03 * S(t * 3)], cape: [0.04 * S(t * 2), 0.03 * S(t * 1.7), 0] }
    return p
  }

  private pup1(t: number): Pose {
    const p = this.pup.rig.rest()
    const s = S(t * 14)
    p.sq = 1 + 0.03 * s
    p.headR = [-0.14, 0.12 * S(t * 3.1), 0.1 * S(t * 4.3)]
    p.headSq = 1 + 0.03 * s
    p.hand = [[0.15, 0.3 + 0.02 * s, 0.27], [-0.15, 0.3 - 0.02 * s, 0.27]]
    p.extra = { earL: [0, 0, 0.16 * S(t * 7)], earR: [0, 0, -0.16 * S(t * 7 + 1)], tail: [0, 0.5 * S(t * 11), 0] }
    return p
  }

  // -------------------------------------------------------------------------------------------- the reel

  at(t: number, variant: Variant, close?: string | null): void {
    const { clem, baron, pup, gun, popper, cage, st, pool } = this
    const win = variant === 'win', mashing = win && t >= 4.95 && t < 6.75
    const V = v3
    this.world.tick(t, st.camera)

    // Slow motion: the crowd's clock runs slow in the panic and at the moment of the hit.
    const w = t < 3.4 ? t : t < 4.7 ? 3.4 + (t - 3.4) * 0.28 : t < HIT ? 3.764 + (t - 4.7) * 0.8 : 4.2 + (t - HIT) * 0.62
    const hook = t < 1.7

    // ---- Clem
    let hp: Pose, he: Expr, hx = 0, hz = 0, hy = 0, yaw = PI, hs = 1
    popper.visible = t > 1.7 && !mashing && !(win && t > 4.9)
    gun.visible = true
    this.popper2.visible = !hook
    if (hook) {
      // Skidding to a stop, reaching after him, looking back at us.
      hp = clem.rig.rest()
      const q = t * 13, look = back(ss(t, -0.3, 0.5))
      yaw = 2.05
      hx = -0.42
      hp.hips = [0, 0.5 + 0.02 * S(q), 0]
      hp.hipR = [0.1, 0, -0.08]
      hp.sq = 1 + 0.03 * S(q)
      hp.chestR = [0.02, -0.42 * look, 0.08]
      hp.headR = [0.02, -1.12 * look, 0.14 + 0.04 * S(q)]
      hp.headSq = 1.03 + 0.035 * S(q)
      hp.foot = [[0.2, 0.13, 0.34], [-0.2, 0.13, -0.3]]
      hp.footR = [-0.1, 0.35]
      hp.hand = [[0.86, 1.2 + 0.05 * S(q), 0.42], [-0.42, 0.98 + 0.03 * S(q), 0.36]]
      hp.elbow = [[0, -1, 0], [-1, -0.6, 0]]
      hp.curl = [-0.15, 0.1]
      hp.handR = [[0, 0.6, 0], [0, 0, 0]]
      hp.extra = { pony0: [0.1 * S(q * 0.5), 0.15, 0.1], pony1: [0.12 * S(q * 0.5 - 0.6), 0.1, 0], pony2: [0.16 * S(q * 0.5 - 1.2), 0, 0] }
      he = mix(FACES.panic, FACES.heartbreak, ss(t, 1.15, 1.5), { gx: 0.15, wobP: t * 22 })
      this.setPop(0)
    } else if (t < 3.4) {
      const r = t - 1.7
      hp = this.run(r * 15)
      hz = -r * 4.1
      hx = lerp(-0.75, 0.55, ss(t, 2.25, 2.9)) - 0.5 * ring(t - 2.9, 12, 6)
      hp.hipR[2] += 0.3 * (ss(t, 2.2, 2.5) - ss(t, 2.6, 2.95))
      // the popper goes out in front, straight-armed
      hp.hand[1] = [-0.3, 0.98 + 0.05 * S(r * 30), 0.62]
      hp.elbow[1] = [-0.6, -1, 0]
      hp.headR[1] += 0.55 * S(r * 2) + 0.3
      he = mix(FACES.fierce, FACES.gasp, ss(t, 3.0, 3.35))
    } else if (win ? t < 4.75 : t < SLAM) {
      // Spun round to us, scream first.
      const q = t * 34, a = ss(t, 3.4, 3.62), up = back(a, 3)
      hp = clem.rig.rest()
      hz = HERO_Z + 0.5 * (1 - a)
      hx = lerp(0.55, -0.1, a)
      yaw = lerp(PI, 0.22, a)
      const j = 0.018 * S(q)
      hp.hips = [j, 0.5 + 0.1 * (1 - a), 0]
      hp.sq = lerp(0.8, 1.07, up) + 0.02 * S(q)
      hp.chestR = [-0.1, 0.1 * S(q * 0.5), 0.05]
      hp.headR = [-0.1, -0.12, 0.1 * S(t * 9)]
      hp.headSq = lerp(0.8, 1.1, up) + 0.025 * S(q + 1)
      hp.headUp = 0.05
      hp.hand = [[0.42 + j, 1.08, 0.34], [-0.42 + j, 1.06, 0.34]]
      hp.elbow = [[1, -0.8, 0], [-1, -0.8, 0]]
      hp.curl = [0.25, 0.35]
      hp.point = [[0.1, 1, -0.12], [-0.1, 1, -0.12]]
      hp.foot = [[0.2, 0.13, 0.05], [-0.22, 0.13 + 0.05 * Math.max(0, S(q * 0.5)), 0]]
      hp.knee = [[-0.5, 0, 1], [0.5, 0, 1]]
      hp.extra = { pony0: [0.5 * ring(t - 3.5) - 0.1, 0.1 * S(q * 0.5), 0], pony1: [0.6 * ring(t - 3.56), 0, 0.1 * S(q * 0.5)], pony2: [0.7 * ring(t - 3.62), 0, 0.1 * S(q * 0.5)], lick: [0.3 * S(q), 0, 0.3 * S(q * 0.7)] }
      he = mix(FACES.gasp, FACES.panic, ss(t, 3.42, 3.6), { wobP: t * 30, gx: 0.05 + 0.09 * S(t * 16), jawX: 0.05 * S(q) })
      if (!win && t > 4.7) {
        // the small gun: click. click. She looks up: a shadow.
        const u = ss(t, 5.35, 5.6)
        hp.point = [t > 5.3 ? null : hp.point![0], null]
        hp.hand[1] = lv([-0.53, 1.3, 0.24], [-0.42, 1.0, 0.55], ss(t, 4.7, 4.9))
        hp.headR = lv(hp.headR, [-0.42, 0, 0], u)
        he = mix(mix(FACES.panic, FACES.heartbreak, ss(t, 4.75, 5.0)), FACES.gasp, u, { gy: 0.6 * u })
      }
    } else if (mashing) {
      const f = t - HIT, shot = f < 0 ? 0 : Math.exp(-((f * 1.0) % 0.24) * 13)
      hp = this.aim(f < 0 ? -0.5 * ss(t, 5.0, 5.2) : shot, t)
      hx = lerp(0.6, 0.26, ss(t, 4.75, 5.1)); hz = lerp(HERO_Z, -8.9, ss(t, 4.75, 5.1))
      hy = 0.8 * S(PI * k(t, 4.8, 5.1))
      yaw = PI - 0.12
      hp.headR = [0.02, -1.3, 0.12]
      hp.chestR[1] = -0.42
      he = mix(FACES.fierce, FACES.joy, 0.28 + 0.25 * shot, { lidTilt: 0.35, browTilt: -0.7, teethL: 0.7, gx: -0.35, jaw: 0.7, bot: 0.6, top: 0.12 })
    } else if (win) {
      // Reunited.
      const q = (t - 6.75) * 9, b = Math.abs(S(q))
      hp = clem.rig.rest()
      hx = -0.12; hz = -12.2
      yaw = 0.16 + 0.12 * S(q)
      hy = 0.16 * b * (1 - ss(t, 9.0, 9.5))
      hp.sq = 0.92 + 0.15 * b
      hp.hips[1] = 0.52
      hp.hipR = [0, 0, 0.07 * S(q)]
      hp.chestR = [-0.1, 0.12, 0]
      hp.headR = [-0.08, 0.02, 0.2]
      hp.headSq = 1.04 - 0.06 * b
      hp.hand = [[0.5, 0.74 + 0.03 * b, 0.36], [0.12, 0.93 + 0.03 * b, 0.62]]
      hp.point = [null, [1, 0.25, 0.1]]
      hp.elbow = [[1, -0.6, -0.4], [-1, -0.9, 0]]
      hp.handR = [[0, 0, 0.3], [0, 0, 0]]
      hp.curl = [0.7, 0.8]
      hp.foot = [[0.2, 0.13, 0], [-0.2, 0.13, 0]]
      hp.extra = { pony0: [0.2 * S(q * 2 - 0.4), 0.3 * S(q), 0], pony1: [0.25 * S(q * 2 - 1), 0.2 * S(q - 0.5), 0], pony2: [0.3 * S(q * 2 - 1.6), 0, 0], lick: [0.4 * S(q * 2 - 1), 0, 0] }
      he = mix(FACES.joy, FACES.smug, ss(t, 9.0, 9.25), { gx: 0.12 })
      gun.position.set(-1.28, 0.5, -11.9); gun.rotation.set(-1.1, 0.5, 0.25)
    } else {
      // Flat. Only the head and one reaching arm stick out.
      const q = t - SLAM, sq = 1 - 0.25 * Math.exp(-q * 6) * C(q * 22)
      hp = clem.rig.rest()
      hx = -0.1; hz = HERO_Z + 0.35; yaw = 0
      hp.hips = [0, 0.16, -0.62]; hp.hipR = [1.35, 0, 0]; hp.sq = 0.92
      hp.chestR = [0.05, 0, 0]
      hp.headR = [-1.32 + 0.04 * S(t * 5), 0.1 * S(t * 2.2), 0.08]
      hp.headSq = 0.8 * sq
      hp.headUp = 0.05
      hp.hand = [[0.72, 0.14, 0.5 + 0.07 * Math.max(0, S(t * 5))], [-0.72, 0.1, 0.3]]
      hp.elbow = [[1, 0.6, 0], [-1, 0.6, 0]]
      hp.curl = [-0.1 + 0.4 * Math.max(0, S(t * 10)), 0.3]
      hp.foot = [[0.25, 0.2, -1.9], [-0.25, 0.2, -1.9]]
      hp.extra = { pony0: [-0.9, 0, 0.2], pony1: [-0.5, 0, 0.2], pony2: [-0.4, 0, 0] }
      he = mix(FACES.squashed, FACES.heartbreak, ss(t, 7.0, 7.3) * 0.55, { wobP: t * 24, puff: 0.7, cheek: 1.5, gx: 0.25, tears: 1 })
      popper.visible = false
    }
    clem.group.position.set(hx, hy, hz); clem.group.rotation.set(0, yaw, 0); clem.group.scale.setScalar(hs)
    clem.act(hp, he)
    clem.group.updateMatrixWorld(true)
    if (mashing) { gun.position.applyMatrix4(clem.group.matrixWorld); gun.rotation.y = yaw }

    // ---- the Baron, his cage, the pup
    let bp = this.bpose(t, 1), be: Expr = mix(FACES.gloat, FACES.gloat, 0, { jaw: 0.8 + 0.25 * S(t * 15), bot: 0.62 + 0.12 * S(t * 15) }), bx = 0, by = 0, bz = 0, byaw = 0, bs = 1
    let caged = true, cx = 0, cy = 0, cz = 0
    if (hook) { bx = 0.12; bz = -5.2; byaw = 0; by = 0.25; be = mix(be, FACES.sneer, ss(t, 1.1, 1.35)) }
    else if (t < 3.4) { bx = 0.1; bz = -25 + (t - 1.7) * 2; const q = t * 6; bp.hipR[2] = 0.1 * S(q); bp.foot[0]![1] += 0.25 * Math.max(0, S(q)); bp.foot[1]![1] += 0.25 * Math.max(0, -S(q)) }
    else if (t < HIT || (!win && t < SLAM)) { bx = 0.55; bz = -15.4 + (w - 3.4) * 1.2; bs = 1.2 }
    if (win && t >= HIT && t < 6.75) {
      const u = t - HIT, hit = ring(u - 0.25, 20, 3.2)
      bx = 0.62; bz = -14.2 - 1.1 * ss(t, HIT + 0.2, 6.3); by = 0.55 * S(PI * k(t, HIT + 0.25, 6.4)); bs = 1.12
      bp.hipR = [-0.36 * ss(t, HIT + 0.15, 5.7), 0, 0.12 * hit]
      bp.sq = 1 + 0.18 * hit; bp.headSq = 1 - 0.16 * hit
      bp.hand = [[1.95, 2.75, 0.2], [-2.0, 2.45, 0.5]]; bp.curl = [1.2, -0.3]
      bp.foot = [[0.72, 0.3, 0.75], [-0.72, 0.55, 0.95]]; bp.footR = [-0.7, -0.8]
      bp.extra.leaf0 = [-0.35, 0, 0.3 * hit]; bp.extra.leaf1 = [-0.3, 0, -0.3 * hit]; bp.extra.crown = [-0.35 * ss(t, 5.4, 5.8), 0, 0.3]
      be = mix(FACES.sneer, FACES.shock, ss(t, HIT + 0.1, HIT + 0.22), { wobP: t * 40, wob: 0.06 })
    } else if (win && t >= 6.75) {
      // Replanted: back in the ground where he grew.
      const q = t - 6.75
      caged = false
      bx = 0.98; bz = -17.0; by = -0.9 + 0.12 * ring(q, 18, 4); byaw = -0.3; bs = 1.05
      bp = this.bpose(t, 0)
      bp.headR = [0.04, 0.12 * S(t * 2.4), 0.16 + 0.08 * S(t * 3.1)]
      bp.hand = [[1.5, 1.75, 0.75], [-1.5, 1.72, 0.7]]; bp.elbow = [[1, 0.6, -0.4], [-1, 0.6, -0.4]]; bp.curl = [0.5, 0.5]
      bp.extra.crown = [0.1, 0, 0.45]
      be = mix(FACES.dazed, FACES.dazed, 0, { gx: 0.3 * C(t * 5), gy: 0.3 * S(t * 5), wobP: t * 5 })
    } else if (!win && t >= 5.3) {
      const u = k(t, 5.45, SLAM), q = t - SLAM
      if (q < 0) {
        bx = lerp(0.15, -0.1, u); bz = lerp(-16, HERO_Z - 0.75, u); by = 7.5 * S(PI * Math.min(1, u * 0.92 + 0.02)) * (u > 0 ? 1 : 0); bs = 1.1
        bp.sq = u > 0 ? 1.12 : 0.8; bp.foot = [[0.8, 0.5, 0.5], [-0.8, 0.5, 0.5]]; bp.hand[1] = [-1.9, 2.4, 0.4]
      } else {
        const b = 0.32 * Math.exp(-q * 4.5) * C(q * 17)
        bx = -0.1; bz = HERO_Z - 0.95; by = 0.3; bs = 1.02; byaw = 0.04
        bp.sq = 0.9 - b; bp.headSq = 1 - b * 0.6
        bp.hips = [0, 0.72, 0]
        bp.foot = [[1.05, 0.32, 0.95], [-1.05, 0.32, 0.95]]; bp.footR = [-0.55, -0.55]; bp.knee = [[0.7, 1, 0.4], [-0.7, 1, 0.4]]
        bp.headR = [0.14, 0.0, 0.06 * S(t * 2)]
        bp.hand = [[1.35, 2.15, 1.2], [-1.22, 1.72, 1.22]]; bp.elbow = [[1, -1, 0], [-1.2, -0.3, 0.2]]; bp.curl = [1.25, 1.1]
        be = mix(FACES.shock, FACES.smug, ss(t, SLAM + 0.12, SLAM + 0.4), { gy: q > 0.3 ? -0.5 : 0, gx: 0, mw: 1.3, bot: 0.36, cheek: 0.8 })
      }
    }
    baron.group.position.set(bx, by, bz); baron.group.rotation.set(0, byaw, 0); baron.group.scale.setScalar(bs)
    baron.act(bp, be)
    baron.group.updateMatrixWorld(true)
    const sw = 0.13 * S(t * 3.4)
    if (caged) {
      const h = baron.rig.by.fingL!.getWorldPosition(V(0, 0, 0))
      cx = h.x + 0.05; cy = h.y + 0.04; cz = h.z + 0.12
      cage.rotation.set(0.05 * S(t * 2.7), 0, sw * (win && t > HIT ? 5 : 1)); cage.position.set(cx, cy, cz)
    } else { cage.position.set(-1.5, 1.27, -14.6); cage.rotation.set(1.45, 0.4, 0.5); cage.position.y = 0.62 }
    cage.scale.setScalar(1.22 * bs)
    cage.updateMatrixWorld(true)
    let pp = this.pup1(t), pe = mix(FACES.heartbreak, FACES.gasp, 0.5 + 0.5 * S(t * 5) > 0.75 ? 0.4 : 0, { wobP: t * 20, wob: 0.05, gx: -0.12 })
    const pg = pup.group
    if (caged) {
      const o = V(0, -1.28, 0.03).applyMatrix4(cage.matrixWorld)
      pg.position.copy(o); pg.quaternion.copy(cage.quaternion); pg.scale.setScalar(1.32 * 1.22 * bs)
      if (hook || t > 3.4) pp.headR[1] -= 0.25
    } else {
      const o = clem.group.localToWorld(V(0.36, 0.72, 0.42))
      pg.position.copy(o); pg.rotation.set(-0.06, yaw - 0.3, -0.14 + 0.1 * S(t * 9)); pg.scale.setScalar(1.12)
      pp.hand = [[0.15, 0.2, 0.2], [-0.14, 0.24, 0.24]]
      pp.headR = [-0.1, 0, -0.16 + 0.1 * S(t * 13)]
      pp.extra.tail = [0, 1.1 * S(t * 40), 0]
      pe = mix(FACES.joy, FACES.joy, 0, { mw: 1.25, bot: 0.62, tongue: 1.6, lidL: 0.3 })
    }
    pup.act(pp, pe)

    this.crowdAt(t, w, win, hook)
    this.fx(t, w, win, hook, V(hx, hy, hz), V(bx, by, bz), mashing)

    // ---- blocks, pickup
    const show = !hook
    const n = Math.max(0, t < 2.1 ? 99 : t < 3.35 ? 99 - Math.floor((t - 2.1) / 0.13) * 7 : 36)
    const gone = win && t >= 4.98
    this.good.group.visible = show && !gone && !(!win && t > SLAM); this.bad.group.visible = show && t < 6.7 && !(!win && t > SLAM)
    this.good.group.position.set(1.12, 0, BLOCK_Z); this.bad.group.position.set(-1.12, 0, BLOCK_Z)
    const beat = t > 2.1 && t < 3.35 ? Math.exp(-(((t - 2.1) % 0.13) * 22)) : win && t > 4.75 ? 0.9 : 0
    this.good.say(String(n), beat); this.bad.say('5', 0.08 * Math.max(0, S(t * 5)))
    const lift = 2.2 + 0.1 * S(t * 3)
    this.popper2.position.set(-1.12, lift - 0.25, BLOCK_Z + 0.1); this.popper2.rotation.set(0.5, t * 1.5, 1.1); this.popper2.scale.setScalar(1.9)
    this.popper2.visible = this.bad.group.visible
    gun.scale.setScalar(1)
    if (!mashing && !(win && t > 6.75)) {
      gun.visible = show
      gun.position.set(1.12, lift - 0.1, BLOCK_Z + 0.1); gun.rotation.set(-0.35, t < 4.7 || !win ? 1.25 + 0.5 * S(t * 1.6) : 1.2, 0.1); gun.scale.setScalar(1.42 + 0.05 * S(t * 6))
      if (!win && t > SLAM) { gun.position.set(1.12, 0.16, HERO_Z + 1.72); gun.rotation.set(0.05, 1.0, 1.35); gun.scale.setScalar(0.82) }
    }
    this.beam.visible = show && !mashing && !(win && t > 4.9) && !(!win && t > SLAM)
    this.beam.position.set(1.12, 1.35, BLOCK_Z - 0.35); this.beam.quaternion.set(0, 0, 0, 1)
    this.mound.visible = win && t >= 6.75
    this.mound.position.set(bx, 0.02, bz + 0.05)

    this.camera(t, win, close, V(hx, hy, hz), V(bx, by, bz))
    this.words(t, win, close, V(hx, hy, hz), V(bx, by, bz))
    this.pointer(t, win, close)
    for (const p of Object.values(pool)) p.end()
  }

  private setPop(_n: number): void {}

  // -------------------------------------------------------------------------------------------- crowd

  private readonly dead: { x: number; z: number; y: number; t: number; i: number }[] = []
  private crowdAt(t: number, w: number, win: boolean, hook: boolean): void {
    const list: Beet[] = []
    this.dead.length = 0
    const N = 30
    for (let i = 0; i < N; i++) {
      const row = Math.floor(i / 5), col = (i % 5) - 2
      const s = 0.92 + rnd(i, 3) * 0.34, ph = t * (hook ? 13 : 13 * (t > 3.4 && t < 4.7 ? 0.35 : 1)) + rnd(i, 4) * 6.28
      let x = col * 0.82 + (rnd(i, 1) - 0.5) * 0.5, z = -row * 1.35 - rnd(i, 2) * 0.9, y = 0.13 * Math.abs(S(ph)) * s, yaw = (rnd(i, 5) - 0.5) * 0.7 - x * 0.12
      if (hook) {
        // Close round their boss, jeering at us.
        if (i >= 16) continue
        const a = (i / 15) * 2 - 1
        x = a * 2.05 + (rnd(i, 6) - 0.5) * 0.25; z = -4.3 - (i % 3) * 1.15 - Math.abs(a) * 0.4; if (Math.abs(x) < 1.15) z = i === 9 || i === 6 ? -3.4 - (i % 2) * 0.7 : -8
        if (i === 9) x = 0.62; if (i === 6) x = 0.0
        list.push({ x, y: y * 1.6, z, yaw: -x * 0.12 + 0.35 * S(t * 3 + i * 2), tilt: [0, 0, 0.14 * S(t * 7 + i * 1.7)], s: i === 6 ? 1.05 : i === 9 ? 0.82 : s, phase: ph, run: 0.55, raise: 1.5 + 0.9 * S(ph * 0.5 + i), wob: 1.2, shock: false })
        continue
      }
      z += -19.2 + w * 1.75
      if (t > 3.4 && i < 3) { // the keenest ones are already at her heels
        x = [-1.3, 1.42, -1.75][i]!; z = HERO_Z - [1.5, 1.75, 2.9][i]! + (w - 3.4) * 0.6
      }
      if (win && t >= HIT) {
        const td = 0.05 + Math.max(0, (-10.5 - z)) * 0.05 + rnd(i, 7) * 0.12, u = t - HIT - td
        if (u > 0) {
          if (t > 6.75) { if (i % 4 === 0) this.dead.push({ x: x * 1.25, y: 0, z: z * 0.6 - 7.2, t: 9, i }); continue }
          const vx = x * 1.1 + (rnd(i, 8) - 0.5) * 4.0, vy = 6.2 + rnd(i, 9) * 5.4, vz = -1.0 - rnd(i, 10) * 3 + (i % 4 === 0 ? 6 : 0)
          const X = x + vx * u, Y = 0.35 + vy * u - 8.5 * u * u, Z = z + vz * u
          this.dead.push({ x, y: 0.6, z, t: u, i })
          if (Y < 0) { this.dead.push({ x: X, y: 0, z: Z, t: u, i: i + 50 }); continue }
          list.push({ x: X, y: Y, z: Z, yaw, tilt: [(-4 - rnd(i, 11) * 5) * u, 0, (rnd(i, 12) - 0.5) * 9 * u], s, sq: 1 + 0.35 * Math.exp(-u * 9) * C(u * 30), phase: i * 2 + t * 25, run: 0.8, raise: 2.4, wob: 1.6, shock: true })
          continue
        }
      }
      if (win && t > 6.75) continue
      if (!win && t > SLAM) {
        // They gather round to laugh.
        if (i >= 13) continue
        const a = (i / 12) * 2 - 1
        x = a * 2.15; z = HERO_Z - 1.6 - (1 - a * a) * 1.8 - (i % 2) * 0.5; if (Math.abs(a) > 0.72) z += 1.5
        y = 0.28 * Math.abs(S(t * 9 + i)) * s
        list.push({ x, y, z, yaw: -x * 0.32, s, phase: t * 18 + i, run: 0.3, raise: 2.1 + 0.4 * S(t * 18 + i), wob: 1.2, shock: false })
        continue
      }
      // Pour round the blocks, then lean in with arms out.
      const near = c01((z + 14) / 3)
      if (t < 3.4 && z > BLOCK_Z - 1.2 && z < BLOCK_Z + 1) x = Math.abs(x) < 1.1 ? x * 0.15 : Math.sign(x) * 2.05
      list.push({ x, y, z, yaw, tilt: [0.14 + 0.16 * near, 0, 0], s, phase: ph, run: 1, raise: 0.9 + near * 1.4 + 0.5 * S(ph * 0.5), wob: 1, shock: false })
    }
    for (const b of list) if (b.y < 1.5) this.pool.blob.put(b.x, 0.025, b.z, [0.5 * b.s * (1 - b.y * 0.4), 1, 0.45 * b.s * (1 - b.y * 0.4)])
    this.crowd.set(list)
  }

  // -------------------------------------------------------------------------------------------- effects

  private fx(t: number, _w: number, win: boolean, hook: boolean, h: THREE.Vector3, b: THREE.Vector3, mashing: boolean): void {
    const { pool, clem, st } = this
    pool.blob.put(h.x, 0.028, h.z, [0.55, 1, 0.5]); pool.blob.put(b.x, 0.024, b.z, [Math.max(0.3, 1.7 - b.y * 0.1), 1, Math.max(0.3, 1.5 - b.y * 0.1)])
    for (const f of this.flash) f.visible = false

    // dust off her heels
    if (t > 1.75 && t < 3.5) for (let i = 0; i < 9; i++) {
      const born = 1.75 + Math.floor((t - 1.75) / 0.09 - i) * 0.09, u = t - born
      if (born < 1.75 || u > 0.7) continue
      const z = -(born - 1.7) * 4.1 + 0.2
      pool.puff.put(h.x + (rnd(i + born * 50) - 0.5) * 0.5, 0.12 + u * 0.7, z + u * 0.7, (0.55 * u + 0.12) * (1 - ss(u, 0.35, 0.7)), [u * 3, i, 0], 0xffe9c4)
    }
    // a trail of coins to the right answer
    if (t > 1.7 && t < 3.4) for (let i = 0; i < 9; i++) {
      const z = -3.6 - i * 0.85, x = lerp(-0.75, 1.12, ss(i, 0.5, 6)), got = c01((h.z + 0.35 - z) * -2.2 + 1)
      if (h.z > z - 0.1) pool.coin.put(x, 0.45 + 0.08 * S(t * 6 - i * 0.7), z, 0.95, [0, t * 3.4 - i * 0.5, 0])
      else if (got > 0) pool.coin.put(x, 0.5 + (1 - got) * 1.6, z, 0.95 * got, [0, t * 20, 0])
    }
    // the Popper: pips that do not do much
    if (t > 2.05 && t < 3.4) for (let i = 0; i < 4; i++) {
      const u = ((t - 2.05) % 0.13) / 0.13, d = (u + i) / 4
      const m = clem.rig.by.handR!.getWorldPosition(v3(0, 0, 0))
      pool.pellet.put(lerp(m.x, 1.1, d), lerp(m.y + 0.05, 0.85, d), lerp(m.z - 0.3, BLOCK_Z + 0.5, d), 0.7)
      if (i === 0 && u < 0.6) this.star(0, m.x, m.y + 0.02, m.z - 0.34, 0.4 * (1 - u))
    }
    if (t > 2.1 && t < 3.4) for (let i = 0; i < 12; i++) {
      const u = (t * 1.7 + rnd(i)) % 1
      pool.shard.put(1.1 + (rnd(i, 2) - 0.5) * 2.6 * u, 0.8 + 2.4 * u * rnd(i, 3) - 2.2 * u * u, BLOCK_Z + 0.5 + 1.6 * u * rnd(i, 4), 0.42 * (1 - u), [u * 9, i, u * 7], i % 2 ? 0x9a5aff : 0x5a2af0)
    }
    // tears and sweat
    const eyes = [1, -1].map((s) => clem.face.group.localToWorld(clem.face.eyeAt(s)))
    const cry = hook ? ss(t, 1.15, 1.4) : !win && t > SLAM + 0.5 ? 1 : 0
    const right = v3(1, 0, 0).applyQuaternion(st.camera.quaternion)
    if (cry > 0) for (let i = 0; i < 26; i++) {
      const s = i % 2 ? 1 : -1, e = eyes[i % 2 ? 0 : 1]!, u = (t * 1.5 + i / 26) % 1, dir = s * (0.75 + 0.5 * rnd(i))
      const x = dir * u * 0.95, y = 0.02 + 1.25 * u - 2.3 * u * u, a = Math.atan2(1.25 - 4.6 * u, dir * 0.95)
      pool.drop.put(e.x + right.x * x, e.y + y, e.z + right.z * x + 0.1, [(0.16 + 0.42 * u) * cry * c01(u * 6), 0.5 * cry * c01(u * 6), (0.16 + 0.42 * u) * cry], [0, 0, a + PI / 2 + PI], 0x55c4ff)
    }
    if ((hook && t < 1.2) || (t > 3.45 && t < 4.75) || (!win && t < 5.5 && t > 4.7)) {
      const hd = clem.face.group.localToWorld(v3(0, 1.62, 0.1))
      for (let i = 0; i < 12; i++) {
        const u = (t * 1.5 + i / 12) % 1, a = -0.25 + (i / 11) * (PI + 0.5), r = 0.52 + 0.5 * u
        pool.drop.put(hd.x + right.x * C(a) * r, hd.y + S(a) * r * 0.85 + 0.1 - 0.3 * u * u, hd.z + right.z * C(a) * r + 0.12, 0.5 * S(PI * u), [0, 0, a - PI / 2 + PI], 0x6fd2ff)
      }
    }

    // ---- the hit
    if (win && t > 4.95 && t < 6) for (let i = 0; i < 40; i++) {
      const u = t - 4.98, vx = (rnd(i) - 0.5) * 7, vy = 1 + rnd(i, 2) * 3.6, y = 0.3 + rnd(i, 4) * 1.1 + vy * u - 9 * u * u
      if (u > 0 && y > 0.05) pool.shard.put(1.12 + (rnd(i, 5) - 0.5) * 1.5 + vx * u, y, BLOCK_Z + (rnd(i, 3) - 0.2) * 5 * u, 0.5 + rnd(i, 6) * 0.8, [u * 9 + i, u * 6, i], [0x9a5aff, 0x5a2af0, 0xc79aff][i % 3])
    }
    const fire = t - HIT
    if (win && mashing && fire > 0) {
      const m = this.gun.localToWorld(v3(0, 0.13, 1.12)), aim = v3(b.x, 1.9 + b.y, b.z + 0.9), q = (fire % 0.24) / 0.24
      if (q < 0.62) this.star(0, m.x, m.y, m.z, 1.75 * (1 - q * 0.8), q * 9 + Math.floor(fire / 0.24) * 1.3)
      for (let i = 0; i < 6; i++) {
        const d = (q + i) / 6 * 1.2
        if (d > 1 || d < 0.06) continue
        const p = m.clone().lerp(aim, d)
        pool.pellet.put(p.x + 0.12 * S(i * 9), p.y + 0.12 * C(i * 7), p.z, 2.1, [Math.atan2(-(aim.y - m.y), Math.hypot(aim.x - m.x, aim.z - m.z)) * -1, Math.atan2(aim.x - m.x, aim.z - m.z), 0])
      }
      if (fire > 0.22) { this.star(1, aim.x, aim.y - 0.1, aim.z + 0.5, 2.7 * (0.7 + 0.3 * S(fire * 40)), fire * 7); this.star(2, aim.x - 1.5, aim.y - 1.1, aim.z + 1.2, 1.5 * (0.5 + 0.5 * C(fire * 33)), -fire * 9) }
      for (let i = 0; i < 12; i++) { const u = (fire * 1.6 + rnd(i)) % 1; if (fire > 0.15) pool.puff.put(m.x + (rnd(i, 2) - 0.5) * 1.1 * u + 0.1, m.y + 0.1 + u * 0.8, m.z - 0.3 + rnd(i, 3) * 0.8 * u, 0.5 * S(PI * u) * 0.8, [i, u * 3, 0], i % 3 ? 0xfff2dc : 0xffd08a) }
    }
    for (const d of this.dead) {
      const col = BEET_JUICE[d.i % 3]!
      if (d.i >= 50 || d.t > 5) { pool.puddle.put(d.x, 0.03, d.z, [0.55 + rnd(d.i) * 0.5, 1, 0.5 + rnd(d.i) * 0.4], [0, d.i, 0], col); if (d.t > 5) continue }
      if (d.i < 50) pool.puddle.put(d.x, 0.03, d.z, [ss(d.t, 0, 0.12) * 0.95, 1, ss(d.t, 0, 0.12) * 0.95], [0, d.i, 0], col)
      if (d.i < 50) for (let j = 0; j < 5; j++) {
        const a = rnd(d.i * 9 + j) * 6.28, v = 1.5 + rnd(d.i * 7 + j, 2) * 3.2, vy = 2.5 + rnd(d.i * 5 + j, 3) * 5
        const y = d.y + vy * d.t - 8 * d.t * d.t
        if (y > 0) pool.chunk.put(d.x + C(a) * v * d.t, y, d.z + S(a) * v * d.t + 0.4 * d.t, (0.25 + rnd(j + d.i) * 0.42) * (1 + 0.4 * Math.exp(-d.t * 8)), [d.t * 8 + j, d.t * 5, j], BEET_JUICE[j % 3])
      }
    }
    // coins: out of the Baron, then everywhere
    if (win && t > HIT + 0.2) {
      const early = t < 6.75, n = early ? 44 : 78
      for (let i = 0; i < n; i++) {
        let x: number, y: number, z: number
        if (early) {
          const u = t - HIT - 0.2 - rnd(i, 7) * 0.45
          if (u < 0) continue
          x = b.x + (rnd(i) - 0.5) * 8 * u; y = 1.4 + (2 + rnd(i, 2) * 6) * u - 8 * u * u; z = b.z + 1 + (1 + rnd(i, 3) * 4) * u
          if (y < 0.25) y = 0.25
        } else {
          const land = i % 3 === 0, u = ((t - 6.75) * 0.62 + rnd(i, 5)) % 1
          x = (rnd(i) - 0.5) * 4.6; z = -9.9 - rnd(i, 3) * 7; y = land ? 0.09 : 5.6 - u * 5.6
          if (land && Math.abs(x) < 0.7) x += 1.1 * Math.sign(x)
          if (!land && z > -12.6) z -= 3.2
        }
        const flat = y < 0.3
        pool.coin.put(x, y, z, 0.62 + rnd(i, 9) * 0.35, flat ? [PI / 2 + (rnd(i, 4) - 0.5) * 0.3, 0, i] : [rnd(i) * 3 + t * 4, t * (5 + rnd(i, 8) * 4) + i, 0])
      }
    }
    if (win && t > 6.75) {
      for (let i = 0; i < 90; i++) { const u = ((t - 6.75) * 0.33 + rnd(i, 2)) % 1; pool.paper.put((rnd(i) - 0.5) * 4.4 + 0.25 * S(t * 3 + i), 5 - u * 5, -12.6 - rnd(i, 3) * 4.5, 0.75, [t * 4 + i, t * 3 + i * 2, i], [0xff3f62, 0x28c8ff, 0xffd21f, 0x7ae83a, 0xb05aff][i % 5]) }
      for (let i = 0; i < 7; i++) { const u = ((t - 6.75) * 0.7 + i / 7) % 1; pool.heart.put(h.x + 0.35 + (i % 2 ? 0.55 : -0.95) + 0.12 * S(u * 9 + i), 1.35 + u * 1.5, h.z + 0.35, 0.95 * S(PI * Math.min(1, u * 1.15)) + 0.001, [0, 0.4 * S(t * 4 + i), 0.25 * S(t * 3 + i)]) }
      // birds would be the usual thing: he sees little carrots. Coins will do.
      for (let i = 0; i < 5; i++) { const a = t * 3.2 + (i / 5) * 6.283; pool.coin.put(b.x + C(a) * 1.5, 3.0 + 0.12 * S(a * 2), b.z - 0.1 + S(a) * 1.1, 0.95, [0, a * 2, 0]) }
      const q = t - 6.75
      if (q < 0.8) for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; pool.puff.put(b.x + C(a) * (1.3 + q * 1.8), 0.25 + q * 0.5, b.z + S(a) * (1.3 + q * 1.8), (0.7 + 0.5 * rnd(i)) * (1 - q / 0.8), [i, 0, 0], 0xe8b07a) }
    }
    // ---- the fail
    if (!win && t > SLAM) {
      const q = t - SLAM
      if (q < 0.9) for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283, r = 1.5 + 2.6 * (1 - Math.exp(-q * 4)); if (S(a) * r < 0.5) pool.puff.put(b.x + C(a) * r, 0.25 + q * 0.6, b.z + 0.4 + S(a) * r, (0.9 + 0.7 * rnd(i)) * (1 - q / 0.9), [i, q, 0], 0xffe3b8) }
      if (q < 0.7) this.star(3, b.x, 0.9, b.z + 1.2, 3.6 * (1 - q / 0.7), q)
    }
    if (!win && t > 5.3 && t < SLAM) { const u = k(t, 5.35, SLAM); pool.blob.put(h.x, 0.05, h.z - 0.3, [2.6 * u, 1, 2.2 * u]); pool.blob.put(h.x, 0.055, h.z - 0.3, [2.0 * u, 1, 1.7 * u]) }
  }

  private star(i: number, x: number, y: number, z: number, s: number, r = 0): void {
    const f = this.flash[i]!
    f.visible = s > 0.02
    f.position.set(x, y, z); f.scale.setScalar(s); f.material.rotation = r
  }

  // -------------------------------------------------------------------------------------------- camera, words, hand

  private camera(t: number, win: boolean, close: string | null | undefined, h: THREE.Vector3, b: THREE.Vector3): void {
    const { st } = this, V = v3
    let from = V(0, 2, 5), at = V(0, 1.5, 0), fov = 45, roll = 0, sh = 0
    if (t < 1.7) {
      const u = ss(t, 0, 1.6)
      from = V(0.5 - 0.1 * u, 2.75, 4.5 - 0.35 * u); at = V(0.12, 1.42, -3); fov = 48; roll = -0.02
      sh = 0.02 * Math.abs(S(t * 9))
    } else if (t < 3.4) {
      const u = ss(t, 1.7, 2.1)
      from = V(h.x * 0.5 + 0.2, 4.0 - 0.25 * u, h.z + 5.0 - 0.3 * u); at = V(h.x * 0.25, 1.15, h.z - 3.4); fov = 50 + 3 * S(t * 2); roll = -h.x * 0.03
      sh = 0.012
    } else if (win ? t < 4.75 : t < SLAM) {
      const u = back(ss(t, 3.4, 3.8), 1.2), d = ss(t, 3.8, 4.75)
      from = V(lerp(1.2, 0.3, u) - 0.1 * d, lerp(2.5, 2.55, u), HERO_Z + lerp(4.6, 3.6, u) - 0.3 * d); at = V(0.12, lerp(1.2, 1.78, u), HERO_Z - 1); fov = 50; roll = 0.06 * u
      sh = 0.012
      if (!win && t > 5.3) { const q = ss(t, 5.35, 5.8); from.y -= 0.9 * q; from.z += 0.5 * q; at.y += 0.75 * q; fov += 6 * q }
    } else if (win && t < 6.75) {
      const u = ss(t, 4.75, 5.1), f = t - HIT
      from = V(lerp(0.4, 1.95, u), lerp(1.5, 2.1, u), lerp(-5.1, -5.0, u) + 0.3 * ss(t, 5.3, 6.6)); at = V(0.08, 1.68, -12.2); fov = 52; roll = 0.05
      sh = f > 0 ? 0.035 + 0.05 * Math.exp(-(f % 0.24) * 14) : 0.01
    } else if (win) {
      const u = back(ss(t, 6.75, 7.2), 1.3), d = ss(t, 7.2, 9.6)
      from = V(0.2 - 0.2 * d, lerp(3.6, 3.35, u), -12.2 + lerp(6.2, 4.1, u) + 0.35 * d); at = V(0.14, lerp(1.0, 1.42, u), -13.2); fov = 46; roll = -0.03
    } else {
      const q = t - SLAM, d = ss(t, SLAM + 0.1, SLAM + 0.7), e = ss(t, 7.0, 9.5)
      from = V(lerp(0.3, 0.8, d) - 0.2 * e, lerp(0.8, 1.95, d) - 0.1 * e, HERO_Z + lerp(3.6, 5.9, d) - 0.5 * e); at = V(0.36, lerp(1.7, 1.78, d) - 0.1 * e, HERO_Z - 0.6); fov = 48; roll = 0.03
      sh = 0.3 * Math.exp(-q * 5)
    }
    st.rim.set(0.5, 0.6, -1); st.cool.set(-1, 0.15, -0.35)
    if (close) {
      const a = close === 'clem' ? this.clem : close === 'pup' ? this.pup : this.baron
      const f = a.face.group, s = close === 'clem' ? 1 : close === 'pup' ? 0.42 : 2.35
      const eye = f.localToWorld(V(...a.face.s.eyes.c).setX(0)), m = f.localToWorld(V(a.face.s.mouth[0], a.face.s.mouth[1], a.face.s.eyes.c[2]))
      const c = eye.add(m).multiplyScalar(0.5)
      from = c.clone().add(V(0.22 * s, 0.03 * s, 2.0 * s)); at = c.clone().add(V(0.0, 0.12 * s, 0)); fov = 46; roll = 0.04; sh = 0
      st.shadowAt(c.x, c.z, s > 2 ? 4.6 : 2.6)
    } else { const x = (h.x + b.x) / 2; st.shadowAt(x * 0.5, t < 1.7 ? -3 : t < 3.4 ? h.z - 4.2 : t < 6.75 ? h.z - 3.6 : h.z - 1.2, t < 1.7 ? 7.5 : 8) }
    const n = (i: number) => sh * (S(t * 71 + i * 9) + 0.6 * S(t * 113 + i * 5))
    from.add(V(n(1), n(2), 0)); at.add(V(n(3), n(4), 0))
    st.look(from, at, fov, roll)
    const big = t > 3.5 && t < 4.75 ? 0.85 : win && t > HIT && t < 6.6 ? 0.65 : !win && t > SLAM && t < SLAM + 0.5 ? 0.9 : 0
    this.lines.visible = big > 0 && !close
    this.lines.material.opacity = big * (0.75 + 0.25 * S(t * 60))
    const hh = 2 * Math.tan((fov * PI) / 360)
    this.lines.position.set(0, 0, -1); this.lines.scale.set(hh * 0.86, hh * 1.18, 1); this.lines.material.rotation = Math.floor(t * 14) * 0.7
    this.tint.style.background = `radial-gradient(ellipse 75% 62% at 50% 52%, transparent 62%, ${win && t > 6.75 ? 'rgba(255,150,40,.24)' : t > 3.4 && t < 4.75 || (!win && t > 4.7) ? 'rgba(110,0,70,.5)' : 'rgba(60,10,90,.26)'} 130%)`
  }

  private words(t: number, win: boolean, close: string | null | undefined, h: THREE.Vector3, b: THREE.Vector3): void {
    const { foe, me, pop } = this.tag
    foe.visible = me.visible = false
    for (const p of pop) p.visible = false
    this.cap.style.display = close ? 'none' : ''
    const say = (html: string, t0: number, rot: number, big = 1) => {
      const u = t - t0
      this.cap.innerHTML = html
      this.cap.style.transform = `rotate(${rot}deg) scale(${((u < 0.3 ? back(c01(u / 0.3), 2.4) : 1 + 0.015 * S(t * 7)) * big).toFixed(3)})`
    }
    const Y = (s: string, c = '#ffd21f') => `<span style="color:${c}">${s}</span>`
    if (t < 1.7) say(`He took my<br>${Y('PUPPY!')}`, -0.2, -3)
    else if (t < 3.4) say(`Get the ${Y('BIG', '#7ae83a')} one!`, 1.7, 2)
    else if (win ? t < 4.75 : t < SLAM) say(t < 4.7 || win ? `${Y('RUN?!', '#ff4a5e')}` : `No. No no ${Y('NO', '#ff4a5e')}`, t < 4.7 || win ? 3.4 : 4.7, -4, t < 4.7 || win ? 1.45 : 1)
    else if (win && t < 6.75) say(`Eat ${Y('MASH!', '#7ae83a')}`, HIT - 0.1, -4, 1.15)
    else if (win) say(t < 9 ? `Good ${Y('BOY!')}` : `Your ${Y('turn')}`, t < 9 ? 6.85 : 9, 2, 1.2)
    else say(`One. More.<br>${Y('INCH.', '#ff4a5e')}`, SLAM + 0.5, 2)
    if (close) return
    if (t > 1.7 && t < 3.4) {
      foe.position.set(-1.5, 2.25, h.z - 9.5); foe.say('x500', INK.red, 0.95)
    } else if (win && t >= HIT && t < 6.75) {
      const f = t - HIT, n = Math.max(0, 5000 - Math.floor(f / 0.12) * 437)
      foe.position.set(b.x - 1.72, 3.75, b.z + 0.6); foe.say(String(n), INK.red, 1.2 * (1 + 0.25 * Math.exp(-(f % 0.12) * 20)), 0.05 * S(t * 40))
      pop.forEach((p, i) => { const u = (f * 1.5 + i / 3) % 1; if (f > 0.15) { p.position.set([1.0, -1.0, 0.95][i]! + 0.25 * S(i * 5 + Math.floor(f * 1.5 + i / 3)), [2.5, 1.9, 1.0][i]! + u * 1.3, -11.6 - i * 0.6); p.say(['-437', '-99', '-250'][i]!, i === 1 ? INK.white : INK.gold, 0.56 * back(Math.min(1, u * 5)) * (1 - ss(u, 0.75, 1)), 0.16 * (i - 1)) } })
    } else if (win && t > 6.95 && t < 8.95) {
      me.position.set(h.x + 0.42, 0.22 + 0.04 * S(t * 5), h.z + 0.8); me.say('+5000', INK.gold, 0.42 * back(ss(t, 6.95, 7.2), 2.6))
    } else if (!win && t > SLAM + 0.4) {
      foe.position.set(b.x + 1.28, 3.02, b.z + 0.9); foe.say('1 HP', INK.red, 0.56 * (1 + 0.08 * S(t * 8)), 0.04 * S(t * 3))
    }
  }

  private pointer(t: number, win: boolean, close?: string | null): void {
    const { hand, st } = this
    let x = 0, y = 0, press = 0, on = false, rot = 0.28
    if (t > 1.85 && t < 3.4) { on = true; const u = ss(t, 2.25, 2.9); x = lerp(-0.5, 0.36, u) + 0.06 * ring(t - 2.9, 14, 6); y = -0.66 + 0.04 * S(t * 4); press = 1 }
    else if (t > 3.7 && t < (win ? 4.95 : 5.6)) { on = true; const u = win ? ss(t, 4.3, 4.75) : ss(t, 4.3, 4.65) - 1.6 * ss(t, 4.72, 4.95); x = 0.05 + 0.06 * S(t * 38) * (1 - ss(t, 4.2, 4.3)) + 0.5 * u; y = -0.7 + 0.03 * S(t * 31); press = win || t < 4.75 ? 1 : 0; rot = 0.28 + (win ? 0 : 0.7 * ss(t, 4.75, 5)) }
    else if (win && t > 9) { on = true; x = 0.3; y = -0.74; press = Math.max(0, S((t - 9) * 9)) }
    else if (!win && t > 7.6) { on = true; x = 0.62 + 0.03 * S(t * 26); y = -0.8 + 0.02 * S(t * 33); press = 0; rot = 0.5 }
    hand.visible = on && !close
    if (!on) return
    const d = 0.9, hh = Math.tan((st.camera.fov * PI) / 360) * d, s = hh * 0.36 * (1 - 0.1 * press)
    hand.position.set(x * hh * st.camera.aspect, y * hh, -d)
    hand.scale.setScalar(s)
    hand.rotation.set(-0.35 - 0.2 * press, -0.25, rot)
  }

  /** Rolling ground outside the road, for things that fall there. */
  static ground = ground
}
