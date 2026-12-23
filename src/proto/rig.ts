// A character: one skinned sculpt, one ink hull, a shader face (eyes and mouth) and stretchy arms.
import * as THREE from 'three'
import { type Prim, Sculpt, type V3, fieldOf } from './sdf.ts'
import { ink, toy } from './toon.ts'

export interface Expr {
  up: [number, number]; low: number; slant: number; pupil: number; iris: number; look: [number, number]; eye: [number, number]; wet: number
  brow: [number, number]; tilt: [number, number] // brow height and inward tilt (+ = worried), right and left
  mouth: [number, number, number, number] // width, open, smile, skew
  teeth: [number, number]; tongue: number; square: number; wob: number; jaw: number; teethN: number
}
export const E = (o: Partial<Expr>): Expr => ({
  up: [0.12, 0.12], low: 0, slant: 0, pupil: 0.3, iris: 0.56, look: [0, 0], eye: [1, 1], wet: 0, brow: [0, 0], tilt: [0, 0],
  mouth: [0.5, 0, 0.3, 0], teeth: [0, 0], tongue: 0, square: 0, wob: 0, jaw: 0, teethN: 0, ...o,
})
const L = (a: number, b: number, t: number) => a + (b - a) * t
const L2 = (a: [number, number], b: [number, number], t: number): [number, number] => [L(a[0], b[0], t), L(a[1], b[1], t)]
export const blend = (a: Expr, b: Expr, t: number): Expr => t <= 0 ? a : t >= 1 ? b : {
  up: L2(a.up, b.up, t), low: L(a.low, b.low, t), slant: L(a.slant, b.slant, t), pupil: L(a.pupil, b.pupil, t), iris: L(a.iris, b.iris, t), look: L2(a.look, b.look, t),
  eye: L2(a.eye, b.eye, t), wet: L(a.wet, b.wet, t), brow: L2(a.brow, b.brow, t), tilt: L2(a.tilt, b.tilt, t),
  mouth: a.mouth.map((v, i) => L(v, b.mouth[i]!, t)) as Expr['mouth'], teeth: L2(a.teeth, b.teeth, t), tongue: L(a.tongue, b.tongue, t), square: L(a.square, b.square, t),
  wob: L(a.wob, b.wob, t), jaw: L(a.jaw, b.jaw, t), teethN: t < 0.5 ? a.teethN : b.teethN,
}

export interface FaceDef {
  head: Prim[]; disp?: (x: number, y: number, z: number) => number
  eyes: { at: V3; r: V3; yaw: number; pitch?: number }; iris: string; lid: string
  mouth: { at: [number, number]; half: [number, number]; from: number; res?: number; sx?: number }
  gap?: number; thick?: number; brows?: boolean; jawDrop: number; browUnit: number
}

export class Rig {
  root = new THREE.Group()
  b: Record<string, THREE.Bone> = {}
  rest: Record<string, THREE.Vector3> = {}
  body: THREE.SkinnedMesh
  u = {
    uLook: { value: new THREE.Vector2() }, uLidU: { value: new THREE.Vector2() }, uLidL: { value: 0 }, uSlant: { value: 0 }, uPupil: { value: 0.3 }, uIrisR: { value: 0.56 }, uWet: { value: 0 },
    uEyeS: { value: new THREE.Vector2(1, 1) }, uIris: { value: new THREE.Color() }, uLidCol: { value: new THREE.Color() },
    uMouth: { value: new THREE.Vector4() }, uMouth2: { value: new THREE.Vector4() }, uWob: { value: 0 }, uGap: { value: 0 }, uTeethN: { value: 0 }, uMThick: { value: 1 },
  }
  constructor(public s: Sculpt, public face: FaceDef, o: { ink: number; coat?: number; rim?: number }) {
    const geo = s.build()
    const list = s.bones.map((d) => {
      const b = new THREE.Bone(); b.name = d.name; this.b[d.name] = b
      const p = d.parent ? s.bones.find((q) => q.name === d.parent)! : null
      b.position.set(d.at[0] - (p?.at[0] ?? 0), d.at[1] - (p?.at[1] ?? 0), d.at[2] - (p?.at[2] ?? 0))
      this.rest[d.name] = b.position.clone()
      if (d.parent) this.b[d.parent]!.add(b)
      return b
    })
    this.root.add(list[0]!)
    this.root.updateMatrixWorld(true)
    const sk = new THREE.Skeleton(list)
    const add = (g: THREE.BufferGeometry, m: THREE.Material, cast = false) => {
      const x = new THREE.SkinnedMesh(g, m); x.bind(sk, new THREE.Matrix4()); x.frustumCulled = false; x.castShadow = cast; x.receiveShadow = cast; this.root.add(x); return x
    }
    this.body = add(geo, toy({ coat: o.coat ?? 0.6, rim: o.rim ?? 1 }), true)
    add(geo, ink(o.ink))
    this.u.uIris.value.set(face.iris); this.u.uLidCol.value.set(face.lid); this.u.uGap.value = face.gap ?? 0; this.u.uMThick.value = face.thick ?? 1
    // Eyes
    const eg = this.rigid(eyes(face), s.index('head'))
    add(eg, toy({ kind: 'eye', coat: 1, rim: 0.3, uniforms: this.u }))
    add(eg, ink(o.ink * 0.9, { eye: this.u }))
    add(this.patch(), toy({ kind: 'mouth', coat: 0, rim: 0, uniforms: this.u })).renderOrder = 2
  }
  private rigid(g: THREE.BufferGeometry, bone: number) {
    const n = g.getAttribute('position').count
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : bone)), 4))
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4))
    return g
  }
  /** The mouth: a sheet laid on the head's surface, following the jaw. */
  private patch() {
    const { head, disp, mouth } = this.face, f = fieldOf(head, disp)
    const N = 30, M = 26, pos: number[] = [], nor: number[] = [], m: number[] = [], si: number[] = [], sw: number[] = [], idx: number[] = []
    const H = this.s.index('head'), J = this.s.index('jaw'), e = 0.004
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
      const u = (i / N) * 2 - 1, v = (j / M) * 2 - 1
      const x = mouth.at[0] + u * mouth.half[0], y = mouth.at[1] + v * mouth.half[1]
      let z = mouth.from
      for (let s = 0; s < 60; s++) { const d = f(x, y, z); if (d < 0.003) break; z -= Math.max(d, 0.002) * 0.8; if (z < -1) break }
      let nx = f(x + e, y, z) - f(x - e, y, z), ny = f(x, y + e, z) - f(x, y - e, z), nz = f(x, y, z + e) - f(x, y, z - e)
      const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n
      pos.push(x + nx * 0.004, y + ny * 0.004, z + nz * 0.004); nor.push(nx, ny, nz); m.push(u * (mouth.sx ?? 1), (v * mouth.half[1]) / mouth.half[0] * (mouth.sx ?? 1))
      let a = 0, b = 0
      for (const p of head) { if (p.sub) continue; const w = Math.exp(-Math.max(-0.2, p.f(x, y, z)) / 0.035); if (p.bone === 'jaw') b = Math.max(b, w); else a = Math.max(a, w) }
      si.push(H, J, 0, 0); sw.push(a / (a + b), b / (a + b), 0, 0)
      if (i < N && j < M) { const o = j * (N + 1) + i; idx.push(o, o + 1, o + N + 2, o, o + N + 2, o + N + 1) }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(m, 2))
    const n = pos.length / 3
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n * 3).fill(1), 3)); g.setAttribute('aMat', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => (i % 3 ? 0 : 0.35)), 3))
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(idx)
    return g
  }
  /** Back to the rest pose; every frame is posed from scratch, so any moment can be drawn alone. */
  reset() {
    this.root.position.set(0, 0, 0); this.root.rotation.set(0, 0, 0); this.root.scale.set(1, 1, 1)
    for (const k in this.b) { const b = this.b[k]!; b.position.copy(this.rest[k]!); b.quaternion.identity(); b.scale.set(1, 1, 1) }
  }
  express(e: Expr) {
    const u = this.u
    u.uLook.value.set(...e.look); u.uLidU.value.set(e.up[0], e.up[1]); u.uLidL.value = e.low; u.uSlant.value = e.slant; u.uPupil.value = e.pupil; u.uIrisR.value = e.iris; u.uWet.value = e.wet
    u.uEyeS.value.set(...e.eye); u.uMouth.value.set(...e.mouth); u.uMouth2.value.set(e.teeth[0], e.teeth[1], e.tongue, e.square); u.uWob.value = e.wob; u.uTeethN.value = e.teethN
    const k = this.face.browUnit
    if (this.b.browR) { this.b.browR.position.y += e.brow[0] * k; this.b.browR.position.z += Math.max(0, e.brow[0]) * k * 0.45; this.b.browR.rotation.z = e.tilt[0] }
    if (this.b.browL) { this.b.browL.position.y += e.brow[1] * k; this.b.browL.position.z += Math.max(0, e.brow[1]) * k * 0.45; this.b.browL.rotation.z = -e.tilt[1] }
    this.b.jaw!.position.y -= e.jaw * this.face.jawDrop
  }
  /** Bend an arm (or leg) so its hand is at `target` in root space; it stretches rather than fall short. */
  reach(a: string, b: string, hand: string, target: THREE.Vector3, pole: THREE.Vector3, handRot?: THREE.Euler) {
    const A = this.b[a]!, B = this.b[b]!, H = this.b[hand]!
    this.root.updateMatrixWorld(true)
    const inv = new THREE.Matrix4().copy(this.root.matrixWorld).invert()
    const toRoot = (o: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).applyMatrix4(inv)
    const s = toRoot(A), l1 = this.rest[b]!.length(), l2 = this.rest[hand]!.length()
    const dir = target.clone().sub(s); let d = dir.length() || 1e-4; dir.normalize()
    const k = Math.max(1, d / ((l1 + l2) * 0.985)), a1 = l1 * k, a2 = l2 * k
    d = Math.max(d, Math.abs(a1 - a2) + 1e-3)
    const c = Math.min(1, Math.max(-1, (a1 * a1 + d * d - a2 * a2) / (2 * a1 * d)))
    const side = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize()
    const el = s.clone().addScaledVector(dir, c * a1).addScaledVector(side, Math.sqrt(1 - c * c) * a1)
    const rq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(inv))
    const parentQ = (o: THREE.Object3D) => { o.parent!.updateMatrixWorld(true); const q = new THREE.Quaternion(); o.parent!.getWorldQuaternion(q); return rq.clone().multiply(q) }
    const aim = (o: THREE.Object3D, restDir: THREE.Vector3, to: THREE.Vector3) => {
      const local = to.clone().applyQuaternion(parentQ(o).invert())
      o.quaternion.setFromUnitVectors(restDir.clone().normalize(), local.normalize())
    }
    A.scale.setScalar(k); H.scale.setScalar(1 / Math.sqrt(k)) // the whole sleeve swells as it stretches; the hand less so
    aim(A, this.rest[b]!, el.clone().sub(s)); A.updateMatrixWorld(true)
    aim(B, this.rest[hand]!, target.clone().sub(el)); B.updateMatrixWorld(true)
    if (handRot) H.quaternion.copy(parentQ(H).invert().multiply(new THREE.Quaternion().setFromEuler(handRot)))
  }
}

function eyes(f: FaceDef) {
  const S = new THREE.SphereGeometry(1, 36, 28), pos: number[] = [], nor: number[] = [], e: number[] = [], ec: number[] = [], er: number[] = [], idx: number[] = []
  const P = S.getAttribute('position') as THREE.BufferAttribute, v = new THREE.Vector3(), n = new THREE.Vector3()
  for (const side of [-1, 1]) {
    const o = pos.length / 3
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(f.eyes.pitch ?? 0, f.eyes.yaw * side, 0, 'YXZ'))
    const [rx, ry, rz] = f.eyes.r, c = [f.eyes.at[0] * side, f.eyes.at[1], f.eyes.at[2]] as const
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i)
      // The back half counts as lid, so no iris shows through at the edge.
      e.push(v.x, v.z < -0.02 ? 3 : v.y, side); ec.push(...c); er.push(rx, ry, rz)
      n.set(v.x / rx, v.y / ry, v.z / rz).normalize().applyQuaternion(q)
      v.set(v.x * rx, v.y * ry, v.z * rz).applyQuaternion(q)
      pos.push(c[0] + v.x, c[1] + v.y, c[2] + v.z); nor.push(n.x, n.y, n.z)
    }
    for (const i of S.getIndex()!.array) idx.push(o + i)
  }
  const g = new THREE.BufferGeometry(), N = pos.length / 3
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('aEye', new THREE.Float32BufferAttribute(e, 3)); g.setAttribute('aEyeC', new THREE.Float32BufferAttribute(ec, 3)); g.setAttribute('aEyeR', new THREE.Float32BufferAttribute(er, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(N * 3).fill(1), 3)); g.setAttribute('aMat', new THREE.Float32BufferAttribute(new Array(N * 3).fill(0), 3))
  g.setIndex(idx)
  return g
}
