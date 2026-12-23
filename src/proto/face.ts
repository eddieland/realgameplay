// A face that acts. The head is a sculpt with soft jaw and cheek bones; the mouth is a real hole cut in
// it (shader) with rolled lips, teeth and a tongue behind; eyes have lids that slide over them; brows are
// tapered tubes riding on the brow line. An expression is a flat record of numbers, so any two can be mixed.
import * as THREE from 'three'
import { toy, type EyeU, type FaceU } from './mat.ts'
import type { V } from './sdf.ts'

const EXPR = {
  lidU: 0.1, lidL: 0, lidTilt: 0, lidAsym: 0, eyeW: 1, eyeH: 1, eyeAsym: 0, gx: 0, gy: 0, iris: 1, pupil: 1, shine: 0, tears: 0, cross: 0,
  browY: 0, browTilt: 0, browArch: 0.3, browAsym: 0, browIn: 0,
  mw: 1, top: 0.02, bot: 0.05, smile: 0.2, skew: 0, mx: 0, my: 0, exp: 0.5, wob: 0, wobP: 0, lip: 1,
  teethU: 0, teethL: 0, tongue: 0.4, jaw: 0, jawX: 0, cheek: 0, puff: 0, blush: 0.55, nose: 0,
}
export type Expr = typeof EXPR
const E = (o: Partial<Expr>): Expr => ({ ...EXPR, ...o })

export const FACES = {
  calm: E({ smile: 0.25, bot: 0.03 }),
  joy: E({ lidU: 0.04, lidL: 0.34, eyeH: 1.06, iris: 1.14, pupil: 1.25, shine: 1, browY: 0.75, browArch: 1, mw: 1.32, top: 0.05, bot: 0.78, smile: 0.46, exp: 0.42, teethU: 1, tongue: 1, jaw: 0.75, cheek: 1, blush: 1 }),
  panic: E({ lidU: -0.1, eyeW: 1.1, eyeH: 1.24, eyeAsym: 0.1, iris: 0.62, pupil: 0.62, browY: 1.2, browTilt: 0.95, browArch: 0.5, mw: 1.12, top: 0.32, bot: 0.92, smile: -0.35, exp: 0.4, wob: 0.07, teethU: 0.75, teethL: 0.55, tongue: 0.9, jaw: 1.35, blush: 0.4, my: -0.02 }),
  gasp: E({ lidU: -0.05, eyeW: 1.05, eyeH: 1.16, iris: 0.8, pupil: 0.75, browY: 1.05, browTilt: 0.5, browArch: 1, mw: 0.62, top: 0.34, bot: 0.62, smile: 0, exp: 0.5, tongue: 0.6, jaw: 0.9 }),
  smug: E({ lidU: 0.46, lidL: 0.26, lidAsym: 0.1, gx: 0.25, iris: 0.95, browY: 0.2, browTilt: -0.2, browArch: 0.8, browAsym: 0.75, mw: 1.15, top: 0.02, bot: 0.3, smile: 0.42, skew: 0.2, mx: 0.1, exp: 0.6, teethU: 0.9, cheek: 0.75, blush: 0.8 }),
  fierce: E({ lidU: 0.3, lidL: 0.24, lidTilt: 0.55, iris: 0.9, pupil: 0.85, browY: -0.25, browTilt: -1, browArch: 0.35, mw: 1.3, top: 0.13, bot: 0.24, smile: 0.05, skew: 0.14, exp: 0.28, teethU: 1, teethL: 1, jaw: 0.15, cheek: 0.55, blush: 0.75 }),
  heartbreak: E({ lidU: 0.16, lidL: 0.16, lidTilt: -0.6, iris: 1.16, pupil: 1.3, shine: 1, tears: 1, gy: 0.12, browY: 0.65, browTilt: 1.25, browArch: 0.15, mw: 1.0, top: 0.14, bot: 0.24, smile: -0.72, exp: 0.42, wob: 0.09, teethU: 0.25, tongue: 0.7, jaw: 0.35, cheek: 0.3, blush: 1.1, nose: 0.6 }),
  squashed: E({ lidU: 0.04, lidL: 0.1, lidAsym: 0.3, eyeW: 1.22, eyeH: 0.95, eyeAsym: 0.24, iris: 0.56, pupil: 0.55, gx: 0.12, cross: 0.3, tears: 1, browY: 0.5, browTilt: 1, mw: 0.92, top: 0.2, bot: 0.36, smile: -0.5, exp: 0.4, wob: 0.13, teethU: 0.5, tongue: 1, jaw: 0.1, cheek: 1.7, puff: 1, blush: 1.3, nose: 0.6 }),
  gloat: E({ lidU: 0.34, lidL: 0.3, lidTilt: 0.3, iris: 0.85, browY: 0.1, browTilt: -0.7, browArch: 0.7, browAsym: 0.25, mw: 1.3, top: 0.06, bot: 0.66, smile: 0.6, exp: 0.4, teethU: 1, teethL: 0.5, tongue: 0.9, jaw: 0.8, cheek: 0.9 }),
  sneer: E({ lidU: 0.44, lidL: 0.2, lidTilt: 0.3, iris: 0.85, gy: -0.12, browY: 0, browTilt: -0.55, browArch: 0.7, browAsym: 0.6, mw: 1.25, top: 0.03, bot: 0.4, smile: 0.45, skew: 0.14, mx: 0.05, exp: 0.5, teethU: 0.9, teethL: 0.4, jaw: 0.1, cheek: 0.7 }),
  shock: E({ lidU: -0.1, eyeW: 1.12, eyeH: 1.32, eyeAsym: 0.14, iris: 0.5, pupil: 0.6, browY: 1.5, browTilt: 0.5, browArch: 1, mw: 0.85, top: 0.35, bot: 0.8, smile: -0.1, exp: 0.42, teethU: 0.5, teethL: 0.5, tongue: 1, jaw: 1.3, cheek: -0.2 }),
  dazed: E({ lidU: 0.42, lidL: 0.1, lidAsym: 0.35, eyeAsym: 0.12, iris: 0.6, pupil: 0.7, cross: 0.45, browY: 0.7, browTilt: 0.8, browAsym: 0.5, mw: 1.1, top: 0.05, bot: 0.3, smile: -0.2, skew: -0.25, wob: 0.16, teethU: 0.6, tongue: 1, jaw: 0.4 }),
}
export type FaceName = keyof typeof FACES

export function mix(a: Expr, b: Expr, t: number, extra: Partial<Expr> = {}): Expr {
  const o = { ...a }
  for (const k of Object.keys(a) as (keyof Expr)[]) o[k] = a[k] + (b[k] - a[k]) * t
  return Object.assign(o, extra)
}

export type FaceSpec = {
  unit: number // half width of a neutral mouth; other sizes follow
  zAt: (x: number, y: number) => number
  front: number
  mouth: [number, number]
  jaw: { at: V; drop: number }
  weights: (x: number, y: number, z: number) => [number, number, number] // jaw, cheek left, cheek right
  eyes: { c: V; r: V; yaw: number }
  iris: [number, number]
  white?: number
  lid: number
  lash: number
  brow: { color: number; r: number; x0: number; x1: number; y: number; lift: number; mono?: boolean; over?: number }
  lip: { r: number; color: number }
  tooth: { color: number; n: number; h: number; gold?: number; tusk?: number }
  inside: number
  blush: [number, number, number, number]
  nose: [number, number, number, number]
}

/** A tube through n points that is rebuilt every frame. */
class Tube {
  readonly geo = new THREE.BufferGeometry()
  private readonly m = 10
  constructor(private readonly n: number, private readonly closed: boolean) {
    const { m } = this
    const idx: number[] = []
    for (let i = 0; i < (closed ? n : n - 1); i++) for (let j = 0; j < m; j++) {
      const a = i * m + j, b = i * m + ((j + 1) % m), c = ((i + 1) % n) * m + j, d = ((i + 1) % n) * m + ((j + 1) % m)
      idx.push(a, b, c, b, d, c)
    }
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * m * 3), 3))
    this.geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(n * m * 3), 3))
    this.geo.setIndex(idx)
  }
  /** `flat` squeezes the tube toward the surface it lies on. */
  set(pts: THREE.Vector3[], r: (i: number) => number, flat = 1): void {
    const { n, m } = this
    const P = this.geo.getAttribute('position') as THREE.BufferAttribute, N = this.geo.getAttribute('normal') as THREE.BufferAttribute
    const t = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3(), z = new THREE.Vector3(0, 0, 1)
    for (let i = 0; i < n; i++) {
      const a = pts[this.closed ? (i + n - 1) % n : Math.max(0, i - 1)]!, b = pts[this.closed ? (i + 1) % n : Math.min(n - 1, i + 1)]!
      t.subVectors(b, a).normalize()
      u.crossVectors(z, t).normalize()
      w.crossVectors(t, u).normalize()
      for (let j = 0; j < m; j++) {
        const an = (j / m) * Math.PI * 2, c = Math.cos(an), s = Math.sin(an), k = i * m + j, R = r(i)
        P.setXYZ(k, pts[i]!.x + (u.x * c + w.x * s * flat) * R, pts[i]!.y + (u.y * c + w.y * s * flat) * R, pts[i]!.z + (u.z * c + w.z * s * flat) * R)
        N.setXYZ(k, u.x * c * flat + w.x * s, u.y * c * flat + w.y * s, u.z * c * flat + w.z * s)
      }
    }
    P.needsUpdate = N.needsUpdate = true
  }
}

const LIP = 44, COLS = 5

export class Face {
  readonly u: FaceU
  readonly group = new THREE.Group()
  private readonly eyes: { g: THREE.Group; ball: THREE.Mesh; up: THREE.Object3D; low: THREE.Object3D; u: EyeU }[] = []
  private readonly lip = new Tube(LIP, true)
  private readonly brows: Tube[] = []
  private readonly teeth: THREE.BufferGeometry[] = []
  private readonly tongue: THREE.Mesh
  private readonly bag: THREE.Mesh
  private readonly tmp = new THREE.Vector3()

  constructor(readonly s: FaceSpec, private readonly jaw: THREE.Bone, private readonly cheeks: [THREE.Bone, THREE.Bone], private readonly jawRest: V, private readonly cheekRest: [V, V]) {
    this.u = {
      uMouth: { value: new THREE.Vector4() }, uOpen: { value: new THREE.Vector4() }, uWob: { value: new THREE.Vector2() },
      uBlush: { value: new THREE.Vector4(...s.blush) }, uNose: { value: new THREE.Vector4(...s.nose) }, uFront: { value: s.front }, uIn: { value: new THREE.Color(s.inside) },
    }
    for (const side of [1, -1]) {
      const g = new THREE.Group()
      g.position.set(s.eyes.c[0] * side, s.eyes.c[1], s.eyes.c[2])
      g.rotation.y = s.eyes.yaw * side
      const u: EyeU = {
        uGaze: { value: new THREE.Vector4(0, 0, 0.5, 0.5) }, uIris: { value: new THREE.Color(s.iris[0]) }, uIris2: { value: new THREE.Color(s.iris[1]) },
        uWhite: { value: new THREE.Color(s.white ?? 0xfffaf2) }, uWet: { value: new THREE.Vector4(0, 0, 1, 0) },
      }
      const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), toy({ eye: u, plain: { rough: 0.22, clear: 1, sss: 0.12 }, rim: 0.4, env: 0.7 }))
      const lids = [1, -1].map((v) => {
        // Half a shell with a rolled edge; turning it about the eye's centre opens and closes it.
        const shell = new THREE.SphereGeometry(1.07, 32, 10, 0, Math.PI * 2, 0, Math.PI / 2)
        const roll = new THREE.TorusGeometry(1.07, v > 0 ? 0.085 : 0.05, 8, 40)
        roll.rotateX(Math.PI / 2)
        const o = new THREE.Group()
        const a = new THREE.Mesh(shell, toy({ plain: { rough: 0.5, sss: 1, clear: 0.15 }, color: s.lid, env: 0.7 }))
        const b = new THREE.Mesh(roll, toy({ plain: { rough: 0.4, sss: 0.6, clear: 0.3 }, color: v > 0 ? s.lash : s.lid, env: 0.7 }))
        o.add(a, b)
        o.rotation.order = 'ZXY'
        if (v < 0) o.scale.y = -1
        return o
      })
      g.add(ball, lids[0]!, lids[1]!)
      this.group.add(g)
      this.eyes.push({ g, ball, up: lids[0]!, low: lids[1]!, u })
    }
    const lipM = new THREE.Mesh(this.lip.geo, toy({ plain: { rough: 0.35, sss: 1, clear: 0.5 }, color: s.lip.color }))
    const browMat = toy({ plain: { rough: 0.45, clear: 0.35 }, color: s.brow.color })
    this.group.add(lipM)
    for (let i = 0; i < (s.brow.mono ? 1 : 2); i++) {
      const t = new Tube(s.brow.mono ? 25 : 13, false)
      this.brows.push(t)
      this.group.add(new THREE.Mesh(t.geo, browMat))
    }
    const toothM = toy({ plain: { rough: 0.25, clear: 1, sss: 0.25 }, vertexColors: true, rim: 0 })
    for (let k = 0; k < 2; k++) {
      const g = this.teethGeo(k === 1)
      this.teeth.push(g)
      this.group.add(new THREE.Mesh(g, toothM))
    }
    const tg = new THREE.SphereGeometry(1, 28, 18)
    const p = tg.getAttribute('position')
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - 0.28 * Math.exp(-((p.getX(i) / 0.16) ** 2)) * Math.max(0, p.getY(i)))
    tg.computeVertexNormals()
    this.tongue = new THREE.Mesh(tg, toy({ plain: { rough: 0.45, sss: 1, clear: 0.35 }, color: 0xff5a78, rim: 0 }))
    this.group.add(this.tongue)
    // the dark behind the teeth: only its far side is drawn
    const bg = new THREE.SphereGeometry(1, 28, 20), bc: number[] = [], bp = bg.getAttribute('position'), c1 = new THREE.Color(s.inside), c0 = new THREE.Color(s.inside).multiplyScalar(0.22), cc = new THREE.Color()
    for (let i = 0; i < bp.count; i++) { cc.copy(c0).lerp(c1, Math.min(1, Math.max(0, bp.getZ(i) * 1.1 + 0.75 - bp.getY(i) * 0.3))); bc.push(cc.r, cc.g, cc.b) }
    bg.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3))
    this.bag = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }))
    this.group.add(this.bag)
    this.group.traverse((o) => { o.frustumCulled = false; o.receiveShadow = true })
    for (const y of this.eyes) y.g.traverse((o) => { o.receiveShadow = false })
  }

  // A bar of rounded teeth, x in [-1, 1]; its points are placed on the mouth each frame.
  private teethGeo(low: boolean): THREE.BufferGeometry {
    const cols = this.s.tooth.n * COLS + 1, rows = 9
    const g = new THREE.BufferGeometry(), idx: number[] = [], col: number[] = []
    const c = new THREE.Color(this.s.tooth.color), gap = new THREE.Color(this.s.tooth.color).multiply(new THREE.Color(0.62, 0.42, 0.4)), gold = new THREE.Color(0xffb71a)
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const isGap = i % COLS === 0
      const t = Math.min(this.s.tooth.n - 1, Math.floor(i / COLS))
      const k = isGap ? gap : t === this.s.tooth.gold ? gold : c
      col.push(k.r, k.g, k.b)
      if (i + 1 < cols && j + 1 < rows) { const a = i * rows + j, b = a + 1, d = a + rows, e = d + 1; low ? idx.push(a, d, b, b, d, e) : idx.push(a, b, d, b, e, d) }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(cols * rows * 3), 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(cols * rows * 3), 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.setIndex(idx)
    return g
  }

  /** Carry a point of the resting head along with the jaw and the cheeks. */
  skin(p: THREE.Vector3): THREE.Vector3 {
    const w = this.s.weights(p.x, p.y, p.z)
    const o = this.tmp.copy(p), q = new THREE.Vector3()
    const add = (b: THREE.Bone, r: V, k: number) => {
      if (k < 0.001) return
      q.set(p.x - r[0], p.y - r[1], p.z - r[2]).multiply(b.scale).applyQuaternion(b.quaternion)
      q.x += r[0] + (b.position.x - b.userData.r.x); q.y += r[1] + (b.position.y - b.userData.r.y); q.z += r[2] + (b.position.z - b.userData.r.z)
      o.addScaledVector(q.sub(p), k)
    }
    add(this.jaw, this.jawRest, w[0]); add(this.cheeks[0], this.cheekRest[0], w[1]); add(this.cheeks[1], this.cheekRest[1], w[2])
    return p.copy(o)
  }

  set(e: Expr): void {
    const { s, u } = this, U = s.unit
    // Bones first: the rest rides on them.
    const jr = this.jaw.userData.r as THREE.Vector3
    this.jaw.position.set(jr.x + e.jawX * U, jr.y - e.jaw * s.jaw.drop, jr.z)
    this.jaw.scale.set(1 - e.jaw * 0.07 + e.puff * 0.12, 1 + e.jaw * 0.1, 1)
    this.cheeks.forEach((c, i) => {
      const r = c.userData.r as THREE.Vector3, k = e.cheek
      c.position.set(r.x + (i ? -1 : 1) * k * U * 0.1, r.y + k * U * 0.26, r.z + k * U * 0.16)
      c.scale.setScalar(1 + k * 0.16 + e.puff * 0.25)
    })

    // Mouth
    const mx = s.mouth[0] + e.mx * U, my = s.mouth[1] + e.my * U, w = U * e.mw
    const T = Math.max(0.012, e.top) * U, B = Math.max(0.012, e.bot) * U
    const c = (a: number) => my + U * (e.smile * (a * a - 0.35) + e.skew * a + e.wob * Math.sin(a * 8 + e.wobP) * (1 - a * a))
    const pr = (a: number) => Math.max(0, 1 - a * a) ** e.exp
    u.uMouth.value.set(mx, my, w, e.exp)
    u.uOpen.value.set(T, B, e.smile * U, e.skew * U)
    u.uWob.value.set(e.wob * U, e.wobP)
    u.uBlush.value.w = s.blush[3] * e.blush * 1.4
    u.uNose.value.z = s.nose[2] * (1 + e.nose)
    const lr = s.lip.r * e.lip
    const pts: THREE.Vector3[] = []
    for (let i = 0; i < LIP; i++) {
      const a = (i / LIP) * Math.PI * 2, x = Math.cos(a), up = Math.sin(a) >= 0
      const X = mx + x * w, Y = c(x) + (up ? T : -B) * pr(x)
      pts.push(this.skin(new THREE.Vector3(X, Y, s.zAt(X, Y) - lr * 0.15)).clone())
    }
    this.lip.set(pts, (i) => lr * (0.72 + 0.28 * Math.abs(Math.sin((i / LIP) * Math.PI * 2)) + (i > LIP / 2 ? 0.25 : 0)))

    // Teeth
    const rows = 9, cols = s.tooth.n * COLS + 1
    this.teeth.forEach((g, k) => {
      const up = k === 0, show = up ? e.teethU : e.teethL
      const P = g.getAttribute('position') as THREE.BufferAttribute
      const v = new THREE.Vector3()
      for (let i = 0; i < cols; i++) {
        const x = (-1 + (2 * i) / (cols - 1)) * 0.97, gap = i % COLS === 0, mid = 1 - Math.abs(((i % COLS) / COLS) * 2 - 1)
        const t = Math.min(s.tooth.n - 1, Math.floor(i / COLS)), tusk = s.tooth.tusk && !up && (t === 1 || t === s.tooth.n - 2) ? s.tooth.tusk : 0
        const X = mx + x * w, edge = c(x) + (up ? T : -B) * pr(x)
        const room = (T + B) * pr(x)
        const h = Math.min(room * (tusk ? 1.3 : up ? 0.62 : 0.4) + lr, s.tooth.h * U * show * (0.72 + 0.28 * pr(x) + tusk * mid * 1.6)) * (gap ? 0.86 : 1)
        for (let j = 0; j < rows; j++) {
          const q = j / (rows - 1) // 0 at the gum, round over the tip, back up behind
          const down = q < 0.75 ? q / 0.75 : 1 - (q - 0.75) / 0.25
          const Y = edge + (up ? 1 : -1) * (lr * 0.6 - down * (h + lr * 0.6))
          const zb = s.zAt(X, edge) - U * 0.13 - x * x * U * 0.06
          v.set(X, Y, zb - (gap ? U * 0.05 : 0) - (q > 0.55 ? ((q - 0.55) / 0.45) ** 2 * U * 0.18 : 0))
          if (!up) { this.skin(v); v.y += 0 }
          P.setXYZ(i * rows + j, v.x, v.y, v.z)
        }
      }
      P.needsUpdate = true
      g.computeVertexNormals()
      const N = g.getAttribute('normal') // turned forward, or the tips would mirror the dark
      for (let i = 0; i < N.count; i++) { v.set(N.getX(i), N.getY(i) * 0.35, Math.max(0.35, N.getZ(i))).normalize(); N.setXYZ(i, v.x, v.y, v.z) }
    })
    const top = c(0) + T, low = this.skin(new THREE.Vector3(mx, c(0) - B, s.zAt(mx, c(0) - B))).y
    this.bag.position.set(mx, (top + U * 0.3 + low) / 2, s.zAt(mx, my) - U * 0.5)
    this.bag.scale.set(w * 1.02, (top + U * 0.3 - low) / 2, U * 1.0)
    this.bag.visible = T + B > U * 0.18
    const tp = this.skin(new THREE.Vector3(mx, c(0) - B * 0.95, s.zAt(mx, c(0) - B * 0.8)))
    this.tongue.visible = T + B > U * 0.18
    this.tongue.position.set(tp.x, tp.y + B * 0.12 * e.tongue, tp.z - U * 0.6)
    this.tongue.scale.set(w * 0.6, Math.max(0.02, B * 0.4 * (0.6 + 0.5 * e.tongue)), U * 0.4)

    // Eyes
    this.eyes.forEach((y, i) => {
      const side = i === 0 ? 1 : -1, sy = 1 + side * e.eyeAsym
      y.g.scale.set(s.eyes.r[0] * e.eyeW * sy, s.eyes.r[1] * e.eyeH * sy, s.eyes.r[2] * (0.9 + 0.1 * e.eyeH))
      const R = 0.56 * e.iris
      y.u.uGaze.value.set(e.gx * 0.6 - side * (0.05 + e.cross) * 0.9, e.gy * 0.6, R, 0.52 * e.pupil)
      y.u.uWet.value.set(e.shine, e.tears, 1, 0)
      const lu = Math.min(1, Math.max(-0.2, e.lidU + side * e.lidAsym))
      // 0 is open (the shell tipped back over the eye), 1 is shut
      y.up.rotation.set(-1.12 + lu * 1.5, 0, side * (e.lidTilt * 0.5 - 0.24))
      y.low.rotation.set(1.22 - (e.lidL - side * e.lidAsym * 0.2) * 1.25, 0, side * e.cheek * 0.1)
    })

    // Brows
    const eyeZ = (x: number, y: number) => {
      const a = (Math.abs(x) - s.eyes.c[0]) / (s.eyes.r[0] * 1.1 * e.eyeW), b = (y - s.eyes.c[1]) / (s.eyes.r[1] * 1.1 * e.eyeH)
      const q = 1 - a * a - b * b
      return q > 0 ? s.eyes.c[2] + Math.sqrt(q) * s.eyes.r[2] * 1.1 : 0
    }
    const bp = (side: number, t: number) => {
      const x = (s.brow.x0 + (s.brow.x1 - s.brow.x0) * t) * (1 - 0) - e.browIn * U * 0.1 * (1 - t)
      const L = s.brow.lift
      let y = s.brow.y + e.browY * L + side * e.browAsym * L * 0.9 + e.browArch * L * (1 - (2 * t - 1.1) ** 2) * 0.55 - L * 0.25 * t + e.browTilt * L * (0.75 - 1.5 * t)
      return new THREE.Vector3(x * side, y, Math.max(s.zAt(x * side, y), eyeZ(x * side, y)) + s.brow.r * 0.5 + (s.brow.over ?? 0) * Math.max(0, Math.min(1, (y - s.brow.y) / s.brow.lift)))
    }
    if (s.brow.mono) {
      const L: THREE.Vector3[] = []
      for (let i = 0; i < 25; i++) { const a = (i - 12) / 12; const p = bp(a < 0 ? -1 : 1, Math.abs(a)); L.push(p) }
      const mid = (L[11]!.y + L[13]!.y) / 2
      for (const [i, k] of [[10, 0.3], [11, 0.7], [12, 1], [13, 0.7], [14, 0.3]] as const) L[i]!.y += (mid - L[i]!.y) * k
      this.brows[0]!.set(L, (i) => { const a = Math.abs(i - 12) / 12; return s.brow.r * (0.72 + 0.5 * Math.sin(Math.min(1, a * 1.6) * Math.PI) - 0.55 * a ** 6 - 0.15 * a) }, 0.7)
    } else this.brows.forEach((b, i) => {
      const L: THREE.Vector3[] = []
      for (let j = 0; j < 13; j++) L.push(bp(i === 0 ? 1 : -1, j / 12))
      b.set(L, (j) => s.brow.r * 1.1 * Math.min(1, Math.sin(Math.PI * Math.min(0.985, 0.03 + (j / 12) * 0.96)) ** 0.55 * (1.12 - 0.35 * (j / 12))), 0.75)
    })
  }

  /** Where tears start and sweat flies from, in the face's space. */
  eyeAt(side: number): THREE.Vector3 { return new THREE.Vector3(this.s.eyes.c[0] * side, this.s.eyes.c[1] - this.s.eyes.r[1] * 0.75, this.s.eyes.c[2] + this.s.eyes.r[2] * 0.8) }
}
