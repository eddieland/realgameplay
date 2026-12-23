// A biped whose limbs are solved from where the hands and feet should be, and stretch when they cannot
// reach: cartoon limbs. Bones are flat under the character, so every one can squash without shearing others.
import * as THREE from 'three'
import type { V } from './sdf.ts'

const Y = new THREE.Vector3(0, 1, 0)
const v3 = (p: V) => new THREE.Vector3(...p)
export const quat = (r: V) => new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2], 'YXZ'))

export type Joints = {
  hips: V; chest: V; head: V; jaw: V; cheek: V
  shoulder: V; elbow: V; wrist: V; knuckle: V
  socket: V; knee: V; ankle: V
  extra?: { name: string; at: V; parent: 'head' | 'chest' | string }[]
}

export type Pose = {
  hips: V; hipR: V; sq: number // squash: 1 rest, below 1 flat, above 1 tall
  chestR: V; headR: V; headSq: number; headUp: number
  hand: [V, V]; handR: [V, V]; elbow: [V, V]; curl: [number, number]; handS: [number, number]
  foot: [V, V]; footR: [number, number]; knee: [V, V]
  extra: Record<string, V>
  /** Where the fingers point, if not along the forearm. */
  point?: [V | null, V | null]
}

export const BONES = ['hips', 'chest', 'head', 'jaw', 'cheekL', 'cheekR', 'armL', 'foreL', 'handL', 'fingL', 'armR', 'foreR', 'handR', 'fingR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'] as const
export type BoneName = (typeof BONES)[number]
export const bi = (n: BoneName) => BONES.indexOf(n)

export class Biped {
  readonly group = new THREE.Group()
  readonly bones: THREE.Bone[] = []
  readonly by: Record<string, THREE.Bone> = {}
  readonly skeleton: THREE.Skeleton
  constructor(readonly j: Joints) {
    const flip = (p: V): V => [-p[0], p[1], p[2]]
    const place = (n: string, at: V, aim?: V, parent?: THREE.Bone, parentAt?: V) => {
      const b = new THREE.Bone()
      b.name = n
      b.position.set(...at)
      if (parentAt) b.position.sub(v3(parentAt))
      if (aim) b.quaternion.setFromUnitVectors(Y, v3(aim).sub(v3(at)).normalize())
      b.userData.r = b.position.clone()
      b.userData.q = b.quaternion.clone()
      b.userData.at = v3(at)
      ;(parent ?? this.group).add(b)
      this.bones.push(b)
      this.by[n] = b
      return b
    }
    place('hips', j.hips); place('chest', j.chest)
    const head = place('head', j.head)
    place('jaw', j.jaw, undefined, head, j.head)
    place('cheekL', j.cheek, undefined, head, j.head); place('cheekR', flip(j.cheek), undefined, head, j.head)
    for (const [s, f] of [['L', (p: V) => p], ['R', flip]] as const) {
      place(`arm${s}`, f(j.shoulder), f(j.elbow)); place(`fore${s}`, f(j.elbow), f(j.wrist))
      const h = place(`hand${s}`, f(j.wrist), f(j.knuckle))
      const g = new THREE.Bone()
      g.name = `fing${s}`
      g.position.set(0, v3(j.wrist).distanceTo(v3(j.knuckle)), 0)
      g.userData.r = g.position.clone()
      h.add(g); this.bones.push(g); this.by[g.name] = g
    }
    for (const [s, f] of [['L', (p: V) => p], ['R', flip]] as const) {
      place(`thigh${s}`, f(j.socket), f(j.knee)); place(`shin${s}`, f(j.knee), f(j.ankle)); place(`foot${s}`, f(j.ankle))
    }
    for (const e of j.extra ?? []) {
      const p = this.by[e.parent]!, at = p.userData.at as THREE.Vector3
      place(e.name, e.at, undefined, p, [at.x, at.y, at.z])
    }
    this.group.updateMatrixWorld(true)
    this.skeleton = new THREE.Skeleton(this.bones)
  }
  index(name: string): number { return this.bones.indexOf(this.by[name]!) }

  skin(geo: THREE.BufferGeometry, mat: THREE.Material, shadow = true): THREE.SkinnedMesh {
    const m = new THREE.SkinnedMesh(geo, mat)
    this.group.add(m)
    m.bind(this.skeleton, new THREE.Matrix4())
    m.frustumCulled = false
    m.castShadow = shadow
    m.receiveShadow = true
    return m
  }

  private limb(a: string, b: string, A: THREE.Vector3, target: THREE.Vector3, hint: THREE.Vector3, l1: number, l2: number): THREE.Vector3 {
    const d = new THREE.Vector3().subVectors(target, A)
    let L = d.length()
    const st = Math.max(1, L / ((l1 + l2) * 0.985)), a1 = l1 * st, a2 = l2 * st
    L = Math.max(L, Math.abs(a1 - a2) + 0.01)
    d.normalize()
    const x = (a1 * a1 - a2 * a2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, a1 * a1 - x * x))
    const side = hint.clone().addScaledVector(d, -hint.dot(d)).normalize()
    const E = A.clone().addScaledVector(d, x).addScaledVector(side, h)
    const set = (n: string, p: THREE.Vector3, q: THREE.Vector3, s: number) => {
      const o = this.by[n]!
      o.position.copy(p)
      // The bend stays in the plane of the limb, so sleeves do not twist.
      const dir = q.clone().sub(p).normalize()
      o.quaternion.setFromUnitVectors((o.userData.dir ??= Y.clone().applyQuaternion(o.userData.q)) as THREE.Vector3, dir).multiply(o.userData.q as THREE.Quaternion)
      o.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s))
    }
    set(a, A, E, st); set(b, E, target, st)
    return E
  }

  pose(p: Pose): void {
    const { j, by } = this
    const s = p.sq, w = 1 / Math.sqrt(s)
    const hq = quat(p.hipR), cq = hq.clone().multiply(quat(p.chestR)), nq = cq.clone().multiply(quat(p.headR))
    const H = v3(p.hips)
    const S = new THREE.Vector3(w, s, w)
    const off = (from: V, to: V, q: THREE.Quaternion) => v3(to).sub(v3(from)).multiply(S).applyQuaternion(q)
    by.hips!.position.copy(H); by.hips!.quaternion.copy(hq); by.hips!.scale.copy(S)
    const C = H.clone().add(off(j.hips, j.chest, hq))
    by.chest!.position.copy(C); by.chest!.quaternion.copy(cq); by.chest!.scale.copy(S)
    const N = C.clone().add(off(j.chest, j.head, cq))
    N.y += p.headUp
    const hs = p.headSq, hw = 1 / Math.sqrt(hs)
    by.head!.position.copy(N); by.head!.quaternion.copy(nq); by.head!.scale.set(hw, hs, hw)
    ;(['L', 'R'] as const).forEach((side, i) => {
      const f = i === 0 ? 1 : -1, m = (q: V): V => [q[0] * f, q[1], q[2]]
      const sh = C.clone().add(off(j.chest, m(j.shoulder), cq))
      const T = v3(p.hand[i]!)
      this.limb(`arm${side}`, `fore${side}`, sh, T, v3(p.elbow[i]!), v3(j.shoulder).distanceTo(v3(j.elbow)), v3(j.elbow).distanceTo(v3(j.wrist)))
      const h = by[`hand${side}`]!
      h.position.copy(T)
      // A hand follows its forearm, then turns by its own amount.
      const fore = by[`fore${side}`]!
      const rel = (fore.userData.q as THREE.Quaternion).clone().invert().multiply(h.userData.q as THREE.Quaternion)
      const hr = p.handR[i]!
      h.quaternion.copy(fore.quaternion).multiply(rel).multiply(quat([hr[0], hr[1] * f, hr[2] * f]))
      const pt = p.point?.[i]
      if (pt) h.quaternion.setFromUnitVectors(v3(m(j.knuckle)).sub(v3(m(j.wrist))).normalize(), v3(pt).normalize()).multiply(h.userData.q as THREE.Quaternion).multiply(quat([hr[0], hr[1] * f, hr[2] * f]))
      h.scale.setScalar(p.handS[i]!)
      by[`fing${side}`]!.rotation.set(0, 0, -f * p.curl[i]!)
      const so = H.clone().add(off(j.hips, m(j.socket), hq))
      const A = v3(p.foot[i]!)
      this.limb(`thigh${side}`, `shin${side}`, so, A, v3(p.knee[i]!), v3(j.socket).distanceTo(v3(j.knee)), v3(j.knee).distanceTo(v3(j.ankle)))
      by[`foot${side}`]!.position.copy(A)
      by[`foot${side}`]!.quaternion.copy(quat([p.footR[i]!, f * 0.12, 0]))
    })
    for (const [k, r] of Object.entries(p.extra)) by[k]?.rotation.set(...r)
  }

  rest(): Pose {
    const j = this.j, f = (p: V): V => [-p[0], p[1], p[2]]
    return {
      hips: [...j.hips], hipR: [0, 0, 0], sq: 1, chestR: [0, 0, 0], headR: [0, 0, 0], headSq: 1, headUp: 0,
      hand: [[...j.wrist], f(j.wrist)], handR: [[0, 0, 0], [0, 0, 0]], elbow: [[0.4, -0.4, -1], [-0.4, -0.4, -1]], curl: [0.25, 0.25], handS: [1, 1],
      foot: [[...j.ankle], f(j.ankle)], footR: [0, 0], knee: [[0.1, 0, 1], [-0.1, 0, 1]], extra: {},
    }
  }
}
