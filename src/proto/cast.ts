// The cast. Everyone here is ours: Clem Dash, a courier with a comet of orange hair; Crouton, her
// toast-square puppy; Baron Rutabad, a rutabaga who thinks he is a king; and his Beetniks, beets in berets.
import * as THREE from 'three'
import { Face, FACES, type Expr, type FaceSpec } from './face.ts'
import { limbDepth, toy, type Limbs } from './mat.ts'
import { Biped, bi, type Joints, type Pose } from './rig.ts'
import { box, cap, chain, curl, ell, fieldOf, heightmap, merge, mixc, sculpt, sheet, ss, torus, type Part, type Prim, type V } from './sdf.ts'

const flipV = (p: V): V => [-p[0], p[1], p[2]]

/** A chunky cartoon hand: palm, three fat fingers on their own bone, a thumb. */
function hand(side: 1 | -1, wrist: V, knuckle: V, s: number): Prim[] {
  const h = bi(side > 0 ? 'handL' : 'handR'), g = bi(side > 0 ? 'fingL' : 'fingR')
  const W = side > 0 ? wrist : flipV(wrist), K = side > 0 ? knuckle : flipV(knuckle)
  const L = Math.hypot(K[0] - W[0], K[1] - W[1]), ux = (K[0] - W[0]) / L, uy = (K[1] - W[1]) / L
  const nx = side > 0 ? uy : -uy, ny = side > 0 ? -ux : ux // toward the palm
  const at = (u: number, z: number, n: number): V => [W[0] + (ux * u + nx * n) * s, W[1] + (uy * u + ny * n) * s, W[2] + z * s]
  const rz = Math.atan2(uy, ux)
  const out: Prim[] = [ell(h, at(0.62, 0, 0), [0.72 * s, 0.42 * s, 0.68 * s], [0, 0, rz]), cap(h, at(0.2, 0.45, 0), at(0.85, 1.12, 0.12), 0.3 * s, 0.27 * s, { k: 0.2 * s })]
  for (const z of [-0.5, 0, 0.5]) {
    const l = z === 0 ? 1.08 : 0.92
    out.push(cap(h, at(0.9, z * 0.85, 0), at(1.15, z, 0), 0.3 * s, 0.31 * s, { k: 0.14 * s }), cap(g, at(1.15, z, 0), at(1.15 + l * 0.5, z * 1.22, 0.05), 0.31 * s, 0.29 * s, { k: 0.05 * s }), cap(g, at(1.15 + l * 0.5, z * 1.22, 0.05), at(1.15 + l, z * 1.36, 0.22), 0.29 * s, 0.27 * s, { k: 0.05 * s }))
  }
  return out
}

/** A leaf: a bowed blade folded along its rib, with a ruffled edge. */
function leaf(b: number, at: V, len: number, w: number, tilt: number, turn: number, bow: number, c: [number, number]): THREE.BufferGeometry {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, turn, 0, 'YXZ'))
  const p = new THREE.Vector3()
  const col = (k: number) => (u: number, v: number) => mixc(c[0], c[1], (0.15 + v * 0.75) * k + (Math.abs(u) < 0.2 ? 0.35 : 0) - 0.12 * Math.abs(u)).clone()
  return sheet({
    bone: b, nu: len < 0.7 ? 4 : 10, nv: len < 0.7 ? 8 : 16, thick: w * 0.16, rough: 0.38, sss: 0.6, clear: 0.6, out: col(1), in: col(0.7),
    at: (u, v) => {
      const W = w * (v < 0.22 ? 0.16 + 0.1 * v : 0.18 + 0.82 * Math.sin(Math.PI * Math.min(1, (v - 0.22) / 0.78) ** 0.62) ** 0.75) * (v > 0.995 ? 0.05 : 1)
      const a = bow * v * 1.6, y = (len * Math.sin(a || 1e-4)) / (bow * 1.6 || 1e-4), z = (len * (1 - Math.cos(a))) / (bow * 1.6 || 1e-4)
      const ruff = v > 0.2 ? Math.abs(u) ** 2 * w * 0.12 * Math.sin(v * 26 + u * 2) : 0
      p.set(u * W, y - Math.sin(a) * (Math.abs(u) * W * 0.35 + ruff), z + Math.cos(a) * (Math.abs(u) * W * 0.35 + ruff)).applyMatrix4(m)
      return [at[0] + p.x, at[1] + p.y, at[2] + p.z]
    },
  })
}

const headWeights = (w: FaceSpec['weights'], B: { index(n: string): number }) => (x: number, y: number, z: number): [number, number][] => {
  const [a, l, r] = w(x, y, z), rest = Math.max(0, 1 - a - l - r)
  return [[B.index('head'), rest], [B.index('jaw'), a], [B.index('cheekL'), l], [B.index('cheekR'), r]]
}
const faceWeights = (my: number, u: number, cx: number, cy: number, cr: number, zf: number): FaceSpec['weights'] => (x, y, z) => {
  const f = ss(-zf * 0.5, zf * 0.6, z)
  let a = ss(my + u * 0.32, my - u * 0.55, y) * f
  const g = (s: number) => Math.exp(-(((x * s - cx) / cr) ** 2) - ((y - cy) / cr) ** 2) * f
  let l = g(1) * 0.9, r = g(-1) * 0.9
  const t = a + l + r
  if (t > 1) { a /= t; l /= t; r /= t }
  return [a, l, r]
}

export class Actor {
  readonly rig: Biped
  face!: Face
  constructor(j: Joints) { this.rig = new Biped(j) }
  get group(): THREE.Group { return this.rig.group }
  addFace(s: FaceSpec): Face {
    const { rig } = this, j = rig.j
    this.face = new Face(s, rig.by.jaw!, [rig.by.cheekL!, rig.by.cheekR!], j.jaw, [j.cheek, flipV(j.cheek)])
    this.face.group.position.set(-j.head[0], -j.head[1], -j.head[2])
    rig.by.head!.add(this.face.group)
    return this.face
  }
  act(p: Pose, e: Expr): void { this.rig.pose(p); this.face.set(e) }
}

// ---------------------------------------------------------------------------------------------- Clem

export const SKIN = 0xffc59a, HAIR = 0xff6a1a
export function makeClem(): Actor {
  const j: Joints = {
    hips: [0, 0.54, 0], chest: [0, 0.7, 0], head: [0, 1.06, 0.02], jaw: [0, 1.28, 0.1], cheek: [0.25, 1.34, 0.3],
    shoulder: [0.24, 0.95, 0], elbow: [0.4, 0.79, 0], wrist: [0.55, 0.64, 0], knuckle: [0.62, 0.57, 0],
    socket: [0.13, 0.5, 0], knee: [0.14, 0.31, 0], ankle: [0.15, 0.13, 0],
    extra: [
      { name: 'pony0', at: [0, 1.86, -0.3], parent: 'head' }, { name: 'pony1', at: [0, 2.12, -0.66], parent: 'pony0' }, { name: 'pony2', at: [0, 1.82, -1.0], parent: 'pony1' },
      { name: 'lick', at: [0.05, 1.98, 0.08], parent: 'head' }, { name: 'pack', at: [0, 0.8, -0.22], parent: 'chest' },
    ],
  }
  const a = new Actor(j), R = a.rig, B = (n: string) => R.index(n), H = B('head')
  const both = (f: (s: 1 | -1) => Prim[]): Prim[] => [...f(1), ...f(-1)]
  const my = 1.275, U = 0.17
  const weights = faceWeights(my, U, 0.25, 1.36, 0.13, 0.4)
  const head: Part = {
    k: 0.14, cell: 0.026, color: SKIN, rough: 0.48, sss: 1, clear: 0.22, weights: headWeights(weights, R),
    prims: [
      ell(H, [0, 1.58, 0], [0.455, 0.45, 0.42]), ...both((s) => [ell(H, [0.2 * s, 1.355, 0.15], [0.245, 0.2, 0.25])]), ell(H, [0, 1.225, 0.19], [0.17, 0.115, 0.17]),
      ell(H, [0, 1.435, 0.455], [0.075, 0.06, 0.085], [-0.5, 0, 0], { k: 0.06 }),
      ...both((s) => [ell(H, [0.475 * s, 1.44, -0.03], [0.055, 0.115, 0.085], [0, -0.4 * s, 0.15 * s], { k: 0.04 }), ell(H, [0.515 * s, 1.445, 0.0], [0.03, 0.06, 0.045], undefined, { sub: true, k: 0.03 })]),
      ...both((s) => [ell(H, [0.175 * s, 1.545, 0.5], [0.15, 0.18, 0.09], undefined, { sub: true, k: 0.1 })]),
    ],
  }
  const hairC = (x: number, y: number, z: number) => mixc(0xf2480a, 0xffa42c, ss(1.35, 2.2, y + 0.25 * z) * 0.75 + 0.09 * Math.sin(x * 30 + y * 7) + ss(-0.6, -1.15, z) * 0.5)
  const st = { k: 0.03 }
  const scalp: Part = { k: 0.05, cell: 0.032, color: hairC, metal: -5, rough: 0.36, clear: 0.55, sss: 0.35, prims: [
      ell(H, [0, 1.65, -0.07], [0.505, 0.46, 0.47]), ell(H, [0, 1.42, 0.52], [0.46, 0.47, 0.44], undefined, { sub: true, k: 0.12 }),
  ] }
  const hair: Part = {
    k: 0.05, cell: 0.034, color: hairC, metal: -5, rough: 0.36, clear: 0.55, sss: 0.35,
    prims: [
      // the big sweep over the forehead, in fat locks that fan out from the parting
      ...[[2.12, 0.18, -0.5, 1.86, 0.02, 0.12], [2.1, 0.31, -0.56, 1.72, 0.14, 0.125], [2.03, 0.4, -0.545, 1.6, 0.26, 0.105], [1.955, 0.45, -0.42, 1.63, 0.37, 0.075]].flatMap(([y, z, ex, ey, ez, r], i) =>
        curl(H, [[0.17, 2.0, 0.12 + i * 0.05, 0.05], [-0.06 - i * 0.01, y!, z!, r!], [-0.34, (y! + ey!) / 2 + 0.05, (z! + ez!) / 2 + 0.03, r! * 0.95], [ex!, ey!, ez!, 0.028]], 9, st)),
      ...[[2.08, 0.16, 0.52, 1.82, 0.04, 0.11], [2.02, 0.28, 0.575, 1.66, 0.14, 0.1], [1.96, 0.35, 0.5, 1.66, 0.27, 0.075]].flatMap(([y, z, ex, ey, ez, r], i) =>
        curl(H, [[0.16, 2.0, 0.12 + i * 0.06, 0.05], [0.29 + i * 0.015, y!, z!, r!], [0.44, (y! + ey!) / 2 + 0.05, (z! + ez!) / 2 + 0.02, r! * 0.9], [ex!, ey!, ez!, 0.028]], 8, st)),
      ...both((s) => curl(H, [[0.47 * s, 1.62, 0.05, 0.08], [0.51 * s, 1.42, 0.09, 0.065], [0.45 * s, 1.27, 0.17, 0.028]], 5, st)),
      ...both((s) => curl(H, [[0.25 * s, 1.62, -0.3, 0.17], [0.29 * s, 1.32, -0.36, 0.13], [0.4 * s, 1.1, -0.36, 0.028]], 6, { k: 0.07 })),
      ...curl(H, [[0, 1.62, -0.34, 0.18], [0, 1.28, -0.42, 0.14], [0.04, 1.06, -0.42, 0.028]], 6, { k: 0.07 }),
      ...curl(B('lick'), [[0.04, 1.96, 0.1, 0.08], [0.1, 2.14, 0.12, 0.06], [0.02, 2.26, 0.2, 0.028]], 5, st),
      ...curl(B('lick'), [[-0.02, 1.98, 0.02, 0.07], [-0.1, 2.12, 0.02, 0.05], [-0.2, 2.18, 0.08, 0.028]], 5, st),
      // the comet
      ...curl([B('pony0'), B('pony1'), B('pony2')], [[0, 1.88, -0.36, 0.11], [0, 2.16, -0.62, 0.2], [0, 2.06, -0.98, 0.22], [0, 1.68, -1.16, 0.15], [0.02, 1.42, -1.08, 0.028]], 12, st),
      ...both((s) => curl([B('pony0'), B('pony1'), B('pony2')], [[0.04 * s, 1.88, -0.36, 0.09], [0.17 * s, 2.12, -0.6, 0.15], [0.2 * s, 1.98, -0.94, 0.15], [0.17 * s, 1.72, -1.02, 0.1], [0.22 * s, 1.5, -1.0, 0.028]], 11, st)),
      ...curl([B('pony0'), B('pony1'), B('pony2')], [[0, 1.92, -0.34, 0.08], [0, 2.32, -0.58, 0.13], [0, 2.34, -0.92, 0.12], [0, 2.14, -1.2, 0.07], [0.0, 1.98, -1.32, 0.028]], 11, st),
      ...curl([B('pony0'), B('pony1'), B('pony1')], [[0, 1.85, -0.36, 0.08], [0, 1.98, -0.62, 0.12], [0, 1.8, -0.86, 0.1], [0, 1.6, -0.86, 0.028]], 8, st),
    ],
  }
  const tie: Part = { k: 0.03, cell: 0.026, color: 0xffd21f, rough: 0.35, clear: 0.9, prims: [torus(B('pony0'), [0, 1.9, -0.37], 0.13, 0.055, [-0.85, 0, 0]), ...both((s) => [ell(B('pony0'), [0.17 * s, 1.95, -0.36], [0.085, 0.075, 0.075], [0, 0, 0.5 * s])])] }
  // puffer jacket: fat rings round the body and down the sleeves
  const ring = (t: number) => -0.02 * Math.sqrt(Math.abs(Math.sin(t)))
  const jacket: Part = {
    k: 0.06, cell: 0.03, color: (x, y) => mixc(0x0089b8, 0x16d6d2, ss(0.55, 1.05, y + Math.abs(x) * 0.2)), rough: 0.36, clear: 0.8,
    disp: (x, y) => (Math.abs(x) > 0.27 && y > 0.6 ? ring(((Math.abs(x) - 0.27) * 0.72 - (y - 0.93) * 0.7) * 27) : ring((y - 0.56) * 25)),
    prims: [
      ell(bi('chest'), [0, 0.86, 0], [0.255, 0.22, 0.2]), ell(bi('hips'), [0, 0.68, 0.01], [0.27, 0.17, 0.22]),
      ...both((s) => [cap(bi(s > 0 ? 'armL' : 'armR'), [0.2 * s, 0.96, 0], [0.4 * s, 0.79, 0], 0.11, 0.105), cap(bi(s > 0 ? 'foreL' : 'foreR'), [0.4 * s, 0.79, 0], [0.5 * s, 0.69, 0], 0.105, 0.105)]),
    ],
  }
  const wool = (b: number, c: V, R0: number, r: number, n: number, rot: V): Prim[] => {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot))
    return Array.from({ length: n }, (_, i) => {
      const t = (i / n) * Math.PI * 2, p = new THREE.Vector3(Math.cos(t) * R0, (i % 2) * r * 0.3, Math.sin(t) * R0).applyMatrix4(m)
      return ell(b, [c[0] + p.x, c[1] + p.y, c[2] + p.z], [r, r, r])
    })
  }
  const cream: Part = {
    k: 0.04, cell: 0.032, color: 0xfff0d2, rough: 0.75, sss: 0.5,
    prims: [...wool(bi('chest'), [0, 1.02, -0.01], 0.185, 0.078, 11, [0.38, 0, 0]), ...both((s) => wool(bi(s > 0 ? 'foreL' : 'foreR'), [0.515 * s, 0.675, 0], 0.095, 0.06, 9, [0, 0, 0.785 * s]))],
  }
  const skin: Part = {
    k: 0.04, cell: 0.024, color: SKIN, rough: 0.48, sss: 1, clear: 0.22,
    prims: [cap(bi('chest'), [0, 0.98, -0.02], [0, 1.18, -0.06], 0.11, 0.12), ...both((s) => [...hand(s, j.wrist, j.knuckle, 0.098), cap(bi(s > 0 ? 'thighL' : 'thighR'), [0.13 * s, 0.5, 0], [0.14 * s, 0.31, 0], 0.085, 0.075)])],
  }
  const shorts: Part = { k: 0.05, cell: 0.036, color: 0x5a2bb8, rough: 0.6, clear: 0.2, prims: [ell(bi('hips'), [0, 0.53, 0], [0.235, 0.12, 0.2]), ...both((s) => [cap(bi(s > 0 ? 'thighL' : 'thighR'), [0.13 * s, 0.5, 0], [0.14 * s, 0.4, 0], 0.12, 0.125)])] }
  const socks: Part = { k: 0.02, cell: 0.034, color: 0xffffff, metal: -3, rough: 0.7, prims: both((s) => [cap(bi(s > 0 ? 'shinL' : 'shinR'), [0.14 * s, 0.3, 0], [0.15 * s, 0.16, 0], 0.082, 0.085)]) }
  const boots: Part = { k: 0.06, cell: 0.034, color: (_x, y) => mixc(0xe01e3c, 0xff5a4a, ss(0.05, 0.25, y)), rough: 0.28, clear: 1, prims: both((s) => { const b = bi(s > 0 ? 'footL' : 'footR'); return [ell(b, [0.155 * s, 0.13, 0.12], [0.125, 0.105, 0.17]), ell(b, [0.15 * s, 0.14, -0.02], [0.11, 0.11, 0.12]), torus(b, [0.15 * s, 0.215, -0.01], 0.085, 0.035, undefined, { k: 0.02 })] }) }
  const soles: Part = { k: 0.01, cell: 0.026, color: 0xfff4e2, rough: 0.5, clear: 0.4, prims: both((s) => { const b = bi(s > 0 ? 'footL' : 'footR'); return [ell(b, [0.162 * s, 0.055, 0.13], [0.138, 0.062, 0.195], undefined, { k: 0.02 }), ell(b, [0.155 * s, 0.055, -0.04], [0.118, 0.062, 0.15], undefined, { k: 0.02 })] }) }
  const pk = B('pack')
  const pack: Part = { k: 0.05, cell: 0.036, color: (_x, y) => mixc(0xff9d00, 0xffd52e, ss(0.6, 1.05, y)), rough: 0.36, clear: 0.8, prims: [box(pk, [0, 0.8, -0.33], [0.24, 0.23, 0.14], 0.11), ell(pk, [0, 0.68, -0.47], [0.17, 0.1, 0.07])] }
  const flap: Part = { k: 0.03, cell: 0.026, color: 0xff4f5e, rough: 0.36, clear: 0.8, prims: [box(pk, [0, 1.0, -0.34], [0.25, 0.075, 0.165], 0.07), ...both((s) => [cap(pk, [0.15 * s, 1.0, -0.47], [0.15 * s, 0.86, -0.49], 0.03, 0.03, { k: 0.02 }), ...curl(bi('chest'), [[0.15 * s, 0.7, -0.18, 0.03], [0.17 * s, 0.98, 0.02, 0.032], [0.16 * s, 0.86, 0.2, 0.032], [0.17 * s, 0.66, 0.16, 0.03]], 8, { k: 0.01 })])] }
  const paw: Part = { k: 0.01, cell: 0.017, color: 0xfff4e2, rough: 0.35, clear: 0.8, prims: [ell(pk, [0, 0.78, -0.49], [0.062, 0.05, 0.03]), ...[[-0.075, 0.835], [-0.03, 0.868], [0.03, 0.868], [0.075, 0.835]].map(([x, y]) => ell(pk, [x!, y!, -0.485], [0.024, 0.03, 0.025]))] }
  const zip: Part = { k: 0.01, cell: 0.02, color: 0xffd21f, rough: 0.3, clear: 1, prims: [...chain([bi('chest'), bi('hips')], [[0, 0.98, 0.2, 0.012], [0, 0.82, 0.235, 0.012], [0, 0.62, 0.245, 0.012]]), ell(bi('chest'), [0, 0.9, 0.235], [0.024, 0.036, 0.02])] }

  const headGeo = sculpt([head], { occluders: [hair, scalp], ao: 0.22 })
  const bodyGeo = sculpt([scalp, hair, tie, jacket, cream, skin, shorts, socks, boots, soles, pack, flap, paw, zip], { occluders: [head], ao: 0.2, lod: 1.15 })
  const hf = fieldOf(head)
  const f = a.addFace({
    unit: U, zAt: heightmap(hf, -0.45, 0.45, 0.98, 1.95, 0.7), front: 0.2, mouth: [0, my], jaw: { at: j.jaw, drop: 0.115 }, weights,
    eyes: { c: [0.168, 1.55, 0.325], r: [0.155, 0.185, 0.12], yaw: 0.2 }, iris: [0x0b8f7a, 0x3df0b0], lid: 0xffbd92, lash: 0x4a1a12,
    brow: { color: 0xb02c06, r: 0.04, x0: 0.06, x1: 0.33, y: 1.785, lift: 0.06, over: 0.07 }, lip: { r: 0.0145, color: 0xf08468 },
    tooth: { color: 0xfffaf0, n: 8, h: 0.5 }, inside: 0x7a0c24, blush: [0.27, 1.37, 0.12, 0.42], nose: [1.44, 0.07, 0.5, 0.55],
  })
  const hm = R.skin(headGeo, toy({ face: f.u, env: 0.8 }))
  hm.renderOrder = 0
  R.skin(bodyGeo, toy())
  return a
}

// ---------------------------------------------------------------------------------------------- Baron Rutabad

export function makeBaron(): Actor {
  const j: Joints = {
    hips: [0, 0.85, 0], chest: [0, 0.95, 0], head: [0, 1.0, 0], jaw: [0, 1.4, 0.4], cheek: [0.68, 1.72, 0.85],
    shoulder: [1.12, 1.7, 0], elbow: [1.52, 1.3, 0], wrist: [1.9, 0.92, 0], knuckle: [2.05, 0.77, 0],
    socket: [0.42, 0.75, 0], knee: [0.47, 0.48, 0], ankle: [0.5, 0.24, 0],
    extra: [{ name: 'leaf0', at: [0, 3.05, 0], parent: 'head' }, { name: 'leaf1', at: [0, 3.05, 0], parent: 'head' }, { name: 'crown', at: [0.1, 3.1, 0.25], parent: 'head' }, { name: 'cape', at: [0, 2.0, -0.6], parent: 'chest' }],
  }
  const a = new Actor(j), R = a.rig, H = bi('head'), J = bi('jaw')
  const both = (f: (s: 1 | -1) => Prim[]): Prim[] => [...f(1), ...f(-1)]
  const my = 1.52, U = 0.5
  const weights = faceWeights(my, U, 0.68, 1.75, 0.34, 1.0)
  const root = (x: number, y: number, z: number) => {
    const t = y + 0.1 * Math.sin(x * 4.2 + 1) + 0.07 * Math.sin(z * 6 + x * 3) + 0.05 * Math.sin(x * 13)
    const c = mixc(0xffdf9a, 0xc62fb0, ss(1.72, 2.12, t)).clone()
    return c.lerp(new THREE.Color(0x6a1cc0), ss(2.2, 3.1, y) * 0.85)
  }
  const body: Part = {
    k: 0.38, cell: 0.075, color: root, rough: 0.42, sss: 0.8, clear: 0.45, weights: headWeights(weights, R),
    disp: (x, y, z) => { const r = (c: number, w: number) => 0.035 * Math.exp(-(((y - c + 0.04 * Math.sin(x * 3 + z * 2)) / w) ** 2)); return r(2.74, 0.035) + r(2.93, 0.03) + 0.6 * r(1.08, 0.03) },
    prims: [
      ell(H, [0, 2.15, -0.05], [1.17, 1.02, 1.02]), ell(H, [0, 1.52, 0.1], [1.16, 0.72, 0.98]), ell(H, [0, 2.98, -0.05], [0.42, 0.2, 0.4]),
      ell(H, [0, 1.12, 0.62], [0.52, 0.27, 0.42]), ...both((s) => [ell(H, [0.62 * s, 1.68, 0.72], [0.36, 0.32, 0.34], undefined, { k: 0.2 })]),
      ell(H, [0, 1.98, 1.12], [0.27, 0.23, 0.3], [0.35, 0, 0], { k: 0.12 }), ...both((s) => [ell(H, [0.2 * s, 1.93, 1.06], [0.12, 0.1, 0.13], undefined, { k: 0.08 })]),
      ...both((s) => [ell(H, [0.4 * s, 2.32, 1.12], [0.32, 0.32, 0.16], undefined, { sub: true, k: 0.16 })]),
      cap(H, [0, 0.95, -0.1], [0, 0.62, -0.15], 0.55, 0.22),
    ],
  }
  const whisk: Part = {
    k: 0.04, cell: 0.045, color: (_x, y) => mixc(0xb5651d, 0xffd27a, ss(0.6, 1.05, y)), rough: 0.5, sss: 0.4, clear: 0.3,
    prims: [...curl(J, [[0, 0.98, 0.92, 0.09], [0.0, 0.78, 1.06, 0.07], [0.06, 0.6, 1.04, 0.045], [0.16, 0.58, 1.12, 0.012]], 8), ...both((s) => curl(J, [[0.17 * s, 1.0, 0.9, 0.07], [0.24 * s, 0.84, 1.04, 0.05], [0.36 * s, 0.76, 1.03, 0.03], [0.42 * s, 0.84, 1.06, 0.01]], 7))],
  }
  const l0 = R.index('leaf0'), l1 = R.index('leaf1')
  const G: [number, number] = [0x0a7a34, 0x9cf23a]
  const leaves = [
    leaf(l0, [0, 2.95, -0.12], 1.5, 0.36, -0.12, 0.2, 0.45, G), leaf(l1, [0.12, 2.98, -0.05], 1.35, 0.33, 0.35, 1.35, 0.75, G), leaf(l0, [-0.12, 2.98, -0.05], 1.4, 0.33, 0.3, -1.3, 0.8, G),
    leaf(l1, [0.1, 2.98, -0.2], 1.2, 0.3, 0.4, 2.5, 0.7, G), leaf(l0, [-0.12, 2.98, -0.2], 1.25, 0.3, 0.35, 3.8, 0.7, G),
  ]
  const cr = R.index('crown'), tl: V = [0.22, 0, -0.16]
  const M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...tl))
  const cp = (ang: number, r: number, y: number): V => { const p = new THREE.Vector3(Math.sin(ang) * r, y, Math.cos(ang) * r).applyMatrix4(M); return [0.06 + p.x, 3.12 + p.y, 0.2 + p.z] }
  const crown: Part = {
    k: 0.05, cell: 0.042, color: 0xffb400, rough: 0.2, metal: 0.75, clear: 1,
    prims: [torus(cr, cp(0, 0, 0), 0.4, 0.07, tl), torus(cr, cp(0, 0, 0.12), 0.39, 0.055, tl), ...Array.from({ length: 6 }, (_, i) => { const t = (i / 6) * Math.PI * 2; return [cap(cr, cp(t, 0.4, 0.08), cp(t, 0.5, 0.42), 0.12, 0.03), ell(cr, cp(t, 0.51, 0.47), [0.065, 0.065, 0.065])] }).flat()],
  }
  const gems: Part = { k: 0.01, cell: 0.034, color: (x) => mixc(0xff1f5a, 0x18d6ff, Math.sin(x * 11) > 0.2 ? 1 : 0), rough: 0.1, clear: 1, prims: Array.from({ length: 6 }, (_, i) => ell(cr, cp((i / 6) * Math.PI * 2 + 0.52, 0.46, 0.08), [0.065, 0.065, 0.065])) }
  const cb = R.index('cape')
  // A heavy cape: a high collar that flares behind the head, then folds down to the floor.
  const capeAt = (u: number, v: number): V => {
    const y = v < 0.24 ? 2.95 - v * 5.2 : 1.7 - (v - 0.24) * 1.95
    const an = u * (v < 0.24 ? 1.75 + v * 0.5 : 1.87 - (v - 0.24) * 0.25)
    const col = Math.max(0, 1 - v / 0.24), low = Math.max(0, (v - 0.24) / 0.76)
    const r = 1.3 + col ** 1.4 * 0.62 + low * 0.42 + low * 0.1 * Math.cos(an * 7)
    const tip = v < 0.24 ? col * 0.35 * Math.abs(u) ** 3 : 0
    return [Math.sin(an) * r, y + tip - (v > 0.9 ? 0.05 * Math.cos(an * 7) : 0), -0.05 - Math.cos(an) * r * 0.92]
  }
  const cape = sheet({ bone: cb, nu: 56, nv: 22, thick: 0.1, rough: 0.45, clear: 0.4, at: capeAt,
    in: (u, v) => mixc(0x5a24d8, 0x2b0f7a, v * 0.9 + 0.15 * Math.cos(u * 13)).clone().lerp(new THREE.Color(0xffb400), v > 0.95 ? 1 : 0), out: (u, v) => mixc(0xff4766, 0x9c0a38, v * 0.8 + 0.12 * Math.cos(u * 13)).clone() })
  const armC = (x: number) => mixc(0xd23ab4, 0x7a22c4, ss(1.1, 2.0, Math.abs(x)))
  const arms: Part = { k: 0.1, cell: 0.065, color: (x) => armC(x), rough: 0.42, sss: 0.7, clear: 0.45, prims: both((s) => [cap(bi(s > 0 ? 'armL' : 'armR'), [1.0 * s, 1.78, 0], [1.52 * s, 1.3, 0], 0.27, 0.22), cap(bi(s > 0 ? 'foreL' : 'foreR'), [1.52 * s, 1.3, 0], [1.9 * s, 0.92, 0], 0.22, 0.25), ...hand(s, j.wrist, j.knuckle, 0.265)]) }
  const cuffs: Part = { k: 0.04, cell: 0.05, color: 0xffb400, rough: 0.2, metal: 0.75, clear: 1, prims: both((s) => [torus(bi(s > 0 ? 'foreL' : 'foreR'), [1.8 * s, 1.02, 0], 0.25, 0.075, [0, 0, 0.785 * s])]) }
  const legs: Part = { k: 0.06, cell: 0.05, color: 0xffffff, metal: -4, rough: 0.5, clear: 0.4, prims: both((s) => [cap(bi(s > 0 ? 'thighL' : 'thighR'), [0.42 * s, 0.82, 0], [0.47 * s, 0.48, 0], 0.27, 0.26), cap(bi(s > 0 ? 'shinL' : 'shinR'), [0.47 * s, 0.48, 0], [0.5 * s, 0.34, 0], 0.25, 0.15)]) }
  const boots: Part = { k: 0.1, cell: 0.05, color: (_x, y) => mixc(0x1a0b3a, 0x43208a, ss(0, 0.5, y)), rough: 0.22, clear: 1, prims: both((s) => { const b = bi(s > 0 ? 'footL' : 'footR'); return [ell(b, [0.5 * s, 0.2, 0.1], [0.24, 0.2, 0.32]), ...curl(b, [[0.52 * s, 0.16, 0.3, 0.17], [0.55 * s, 0.14, 0.55, 0.11], [0.56 * s, 0.28, 0.68, 0.05], [0.55 * s, 0.38, 0.6, 0.03]], 7), ell(b, [0.5 * s, 0.09, 0.02], [0.24, 0.1, 0.34])] }) }
  const bodyGeo = sculpt([body], { occluders: [whisk, crown], ao: 0.55 })
  const rest = merge(sculpt([whisk, crown, gems, arms, cuffs, legs, boots], { occluders: [body], ao: 0.5 }), ...leaves, cape)
  const f = a.addFace({
    unit: U, zAt: heightmap(fieldOf(body), -1.15, 1.15, 0.7, 3.1, 1.7, 64), front: 0.45, mouth: [0, my], jaw: { at: j.jaw, drop: 0.34 }, weights,
    eyes: { c: [0.385, 2.3, 0.9], r: [0.33, 0.34, 0.24], yaw: 0.24 }, iris: [0xd81e2a, 0xffb01a], white: 0xfff3c4, lid: 0x9a2cc0, lash: 0x3a0d52,
    brow: { color: 0x1b7a34, r: 0.125, x0: 0.02, x1: 0.82, y: 2.68, lift: 0.17, mono: true }, lip: { r: 0.045, color: 0xe88a6a },
    tooth: { color: 0xfff0c0, n: 7, h: 0.5, gold: 2, tusk: 0.35 }, inside: 0x5a0828, blush: [0.7, 1.72, 0.3, 0.5], nose: [1.95, 0.24, 0.75, 0],
  })
  R.skin(bodyGeo, toy({ face: f.u, env: 0.85 }))
  R.skin(rest, toy())
  return a
}

// ---------------------------------------------------------------------------------------------- Crouton

export function makeCrouton(): Actor {
  const j: Joints = {
    hips: [0, 0.13, -0.02], chest: [0, 0.18, 0], head: [0, 0.27, 0.0], jaw: [0, 0.4, 0.08], cheek: [0.13, 0.42, 0.17],
    shoulder: [0.09, 0.2, 0.08], elbow: [0.12, 0.14, 0.1], wrist: [0.14, 0.07, 0.11], knuckle: [0.145, 0.03, 0.12],
    socket: [0.09, 0.12, -0.05], knee: [0.12, 0.08, -0.03], ankle: [0.12, 0.04, 0],
    extra: [{ name: 'earL', at: [0.22, 0.68, 0], parent: 'head' }, { name: 'earR', at: [-0.22, 0.68, 0], parent: 'head' }, { name: 'tail', at: [0, 0.18, -0.14], parent: 'hips' }],
  }
  const a = new Actor(j), R = a.rig, H = bi('head')
  const both = (f: (s: 1 | -1) => Prim[]): Prim[] => [...f(1), ...f(-1)]
  const toast = (x: number, y: number, z: number) => {
    const q = [Math.abs(x) / 0.25, Math.abs(y - 0.5) / 0.215, Math.abs(z) / 0.2].sort((p, r) => r - p)
    return mixc(0xffcb62, 0xc0651a, ss(0.62, 1.0, q[1]!) * 0.95)
  }
  const my = 0.4, U = 0.082
  const weights = faceWeights(my, U, 0.13, 0.44, 0.06, 0.2)
  const head: Part = {
    k: 0.06, cell: 0.0155, rough: 0.5, sss: 0.7, clear: 0.3, weights: headWeights(weights, R),
    color: (x, y, z) => { const m = Math.hypot(x / 0.14, (y - 0.425) / 0.1), c = toast(x, y, z).clone(); return z > 0.12 ? c.lerp(new THREE.Color(0xfff0d0), 1 - ss(0.75, 1.05, m)) : c },
    prims: [box(H, [0, 0.5, 0], [0.245, 0.21, 0.195], 0.105), ell(H, [0, 0.425, 0.185], [0.13, 0.085, 0.09]), ...both((s) => [ell(H, [0.11 * s, 0.55, 0.23], [0.07, 0.085, 0.035], undefined, { sub: true, k: 0.04 })])],
  }
  const ears: Part = { k: 0.03, cell: 0.018, color: (_x, y) => mixc(0x8a3d0e, 0xc8701e, ss(0.4, 0.7, y)), rough: 0.5, sss: 0.5, clear: 0.35, prims: both((s) => { const b = R.index(s > 0 ? 'earL' : 'earR'); return [ell(b, [0.265 * s, 0.655, 0], [0.07, 0.05, 0.08]), ell(b, [0.315 * s, 0.56, 0.02], [0.05, 0.12, 0.085], [0, 0, 0.22 * s])] }) }
  const body: Part = { k: 0.05, cell: 0.018, color: (_x, y, z) => mixc(0xc8701e, z > 0.05 ? 0xfff0d0 : 0xffc254, ss(0.02, 0.2, y)), rough: 0.5, sss: 0.7, clear: 0.3, prims: [ell(bi('hips'), [0, 0.14, -0.04], [0.14, 0.12, 0.14]), ell(bi('chest'), [0, 0.2, 0.01], [0.12, 0.12, 0.12]), ...both((s) => [cap(bi(s > 0 ? 'armL' : 'armR'), [0.09 * s, 0.2, 0.08], [0.12 * s, 0.14, 0.1], 0.05, 0.047), cap(bi(s > 0 ? 'foreL' : 'foreR'), [0.12 * s, 0.14, 0.1], [0.14 * s, 0.07, 0.11], 0.047, 0.045), ell(bi(s > 0 ? 'handL' : 'handR'), [0.142 * s, 0.045, 0.125], [0.055, 0.045, 0.062]), ell(bi(s > 0 ? 'footL' : 'footR'), [0.12 * s, 0.04, 0.03], [0.055, 0.042, 0.085]), cap(bi(s > 0 ? 'thighL' : 'thighR'), [0.09 * s, 0.12, -0.05], [0.12 * s, 0.06, -0.02], 0.06, 0.05)]), ...curl(R.index('tail'), [[0, 0.17, -0.16, 0.035], [0, 0.26, -0.24, 0.035], [0.02, 0.35, -0.22, 0.02]], 5)] }
  const collar: Part = { k: 0.01, cell: 0.016, color: 0xff3d5a, rough: 0.35, clear: 0.9, prims: [torus(bi('chest'), [0, 0.275, 0.01], 0.115, 0.026)] }
  const tag: Part = { k: 0.01, cell: 0.014, color: 0xffc21a, rough: 0.2, metal: 0.7, clear: 1, prims: [ell(bi('chest'), [0, 0.225, 0.145], [0.035, 0.035, 0.016])] }
  const nose: Part = { k: 0.03, cell: 0.012, color: 0x2a0f18, rough: 0.18, clear: 1, prims: [ell(H, [0, 0.482, 0.272], [0.034, 0.02, 0.022]), ell(H, [0, 0.468, 0.275], [0.016, 0.02, 0.018])] }
  const f = a.addFace({
    unit: U, zAt: heightmap(fieldOf(head), -0.24, 0.24, 0.28, 0.72, 0.35), front: 0.1, mouth: [0, my], jaw: { at: j.jaw, drop: 0.055 }, weights,
    eyes: { c: [0.108, 0.555, 0.17], r: [0.078, 0.093, 0.06], yaw: 0.12 }, iris: [0x3a1608, 0xa8541c], lid: 0xf0a848, lash: 0x5a260a,
    brow: { color: 0x8a3d0e, r: 0.016, x0: 0.05, x1: 0.155, y: 0.662, lift: 0.016, over: 0.012 }, lip: { r: 0.007, color: 0x9a4a28 },
    tooth: { color: 0xffffff, n: 6, h: 0.3 }, inside: 0x7a0c24, blush: [0.17, 0.45, 0.05, 0.5], nose: [0.47, 0.01, 0, 0],
  })
  R.skin(sculpt([head], { occluders: [ears], ao: 0.1 }), toy({ face: f.u, env: 0.8 }))
  R.skin(sculpt([ears, body, collar, tag, nose], { occluders: [head], ao: 0.1 }), toy())
  return a
}

// ---------------------------------------------------------------------------------------------- Beetniks

export const BEET: Limbs = { armX: 0.34, armY: 0.55, legX: 0.15, legY: 0.22, top: 1.1 }

function beetGeo(shock: boolean): THREE.BufferGeometry {
  const both = (f: (s: 1 | -1) => Prim[]): Prim[] => [...f(1), ...f(-1)]
  // Bones 0-4 here are body, left arm, right arm, left leg, right leg: they become `aLimb`.
  const [mr, mc]: [V, V] = shock ? [[0.11, 0.13, 0.12], [0, 0.52, 0.34]] : [[0.2, 0.085, 0.12], [0, 0.545, 0.345]]
  const body: Part = {
    k: 0.12, cell: 0.066, rough: 0.34, sss: 0.7, clear: 0.7, color: (_x, y) => mixc(0xc8108a, 0xff48a6, ss(0.4, 0.88, y)),
    prims: [ell(0, [0, 0.55, 0], [0.37, 0.34, 0.33]), ell(0, [0, 0.82, -0.01], [0.28, 0.23, 0.25]), ell(0, [0, 0.67, 0.34], [0.075, 0.06, 0.08], undefined, { k: 0.04 }), ell(0, mc, mr, undefined, { sub: true, k: 0.03 })],
  }
  const throat: Part = { k: 0.01, cell: 0.055, color: 0x4a0a3a, rough: 0.6, prims: [ell(0, [0, mc[1], 0.2], [mr[0] * 1.12, mr[1] * 1.15, 0.1])] }
  const tongue: Part = { k: 0.02, cell: 0.05, color: 0xff7a9c, rough: 0.4, sss: 1, prims: [ell(0, [0.02, mc[1] - mr[1] * 0.72, 0.27], [mr[0] * 0.55, mr[1] * 0.4, 0.07])] }
  // Beatniks wear stripes.
  const jersey: Part = { k: 0.05, cell: 0.056, color: 0xffffff, metal: -1, rough: 0.6, clear: 0.15, prims: [ell(0, [0, 0.42, -0.005], [0.375, 0.245, 0.345]), ell(0, [0, 0.76, 0.1], [0.55, 0.265, 0.55], [-0.12, 0, 0], { sub: true, k: 0.02 })] }
  const sleeves: Part = { k: 0.03, cell: 0.05, color: 0xffffff, metal: -2, rough: 0.6, clear: 0.15, prims: both((s) => chain(s > 0 ? 1 : 2, [[0.3 * s, 0.5, 0, 0.09], [0.42 * s, 0.42, 0.03, 0.078]])) }
  const limbs: Part = { k: 0.04, cell: 0.056, color: (_x, y) => mixc(0xa00a78, 0xff2f98, ss(0.1, 0.6, y)), rough: 0.36, sss: 0.7, clear: 0.6, soft: 0.01, prims: [...both((s) => [...chain(s > 0 ? 1 : 2, [[0.42 * s, 0.42, 0.03, 0.06], [0.5 * s, 0.36, 0.06, 0.09]]), cap(s > 0 ? 1 : 2, [0.5 * s, 0.38, 0.09], [0.46 * s, 0.36, 0.17], 0.045, 0.04), cap(s > 0 ? 3 : 4, [0.15 * s, 0.26, 0], [0.16 * s, 0.1, 0], 0.075, 0.07)])] }
  const shoes: Part = { k: 0.04, cell: 0.06, color: 0x2b1266, rough: 0.25, clear: 1, prims: both((s) => [ell(s > 0 ? 3 : 4, [0.165 * s, 0.065, 0.05], [0.1, 0.07, 0.15])]) }
  const goatee: Part = { k: 0.02, cell: 0.036, color: 0x6a0a58, rough: 0.5, clear: 0.3, prims: curl(0, [[0, 0.41, 0.33, 0.035], [0, 0.34, 0.39, 0.026], [0.03, 0.29, 0.42, 0.006]], 4) }
  const eyes: Part = { k: 0.01, cell: 0.046, color: 0xfffbe6, rough: 0.15, clear: 1, prims: both((s) => [ell(0, [0.13 * s, 0.77, 0.225], shock ? [0.135, 0.165, 0.09] : [0.125, 0.125, 0.09])]) }
  const pupils: Part = { k: 0.005, cell: 0.018, color: 0x16061f, rough: 0.1, clear: 1, prims: both((s) => (shock ? [ell(0, [0.125 * s, 0.77, 0.305], [0.03, 0.035, 0.018])] : [ell(0, [0.105 * s, 0.75, 0.302], [0.05, 0.055, 0.02])])) }
  const teeth: Part = {
    k: 0.004, cell: 0.03, color: 0xfff6d8, rough: 0.2, clear: 1,
    prims: shock ? [box(0, [0.035, 0.625, 0.315], [0.045, 0.045, 0.026], 0.018)] : [[0.13, 0.036, 0.03], [0.048, 0.044, 0.04], [-0.04, 0.036, 0.028], [-0.12, 0.038, 0.046]].map(([x, w, h]) => box(0, [x!, 0.6 - h! * 0.6, 0.325 - x! * x! * 1.2], [w!, h!, 0.024], 0.018)),
  }
  const lids: Part = { k: 0.02, cell: 0.042, color: 0x5a0a4e, rough: 0.35, clear: 0.6, prims: both((s) => (shock ? [cap(0, [0.05 * s, 1.0, 0.2], [0.2 * s, 0.96, 0.18], 0.03, 0.022)] : [cap(0, [0.03 * s, 0.83, 0.31], [0.24 * s, 0.94, 0.2], 0.052, 0.038)])) }
  const beret: Part = { k: 0.05, cell: 0.062, color: (_x, y) => mixc(0x170a4a, 0x3f22b0, ss(0.95, 1.12, y)), rough: 0.5, clear: 0.35, prims: [ell(0, [0.06, 1.05, -0.03], [0.33, 0.085, 0.3], [0.1, 0, -0.22]), torus(0, [0.0, 0.985, 0], 0.2, 0.045, [0.1, 0, -0.16]), cap(0, [0.08, 1.1, -0.03], [0.1, 1.19, -0.03], 0.025, 0.03)] }
  const L: [number, number] = [0x118a3c, 0xa4f03c]
  const leaves = [leaf(0, [-0.08, 1.02, -0.08], 0.55, 0.12, 0.2, -1.2, 0.6, L), leaf(0, [-0.02, 1.02, -0.1], 0.45, 0.11, 0.4, 2.8, 0.7, L)]
  const g = merge(sculpt([body, throat, tongue, jersey, sleeves, limbs, shoes, goatee, eyes, pupils, teeth, lids, beret], { ao: 0.16, lod: 1.25 }), ...leaves)
  const si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight')
  const out = new Float32Array(si.count * 4)
  for (let i = 0; i < si.count; i++) for (let q = 0; q < 4; q++) { const b = si.getComponent(i, q); if (b > 0) out[i * 4 + b - 1]! += sw.getComponent(i, q) }
  g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight')
  g.setAttribute('aLimb', new THREE.Float32BufferAttribute(out, 4))
  return g
}

export type Beet = { x: number; y: number; z: number; yaw: number; tilt?: V; s: number; sq?: number; phase: number; run: number; raise: number; wob: number; shock: boolean }

export class Crowd {
  readonly group = new THREE.Group()
  private readonly m: THREE.InstancedMesh[]
  constructor(readonly max: number) {
    this.m = [false, true].map((sh) => {
      const g = beetGeo(sh)
      g.setAttribute('iAnim', new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4))
      const m = new THREE.InstancedMesh(g, toy({ limbs: BEET }), max)
      m.customDepthMaterial = limbDepth(BEET)
      m.castShadow = m.receiveShadow = true
      m.frustumCulled = false
      this.group.add(m)
      return m
    })
  }
  set(list: Beet[]): void {
    const n = [0, 0], q = new THREE.Quaternion(), e = new THREE.Euler(), M = new THREE.Matrix4()
    for (const b of list) {
      const k = b.shock ? 1 : 0, m = this.m[k]!, i = n[k]!++
      e.set(b.tilt?.[0] ?? 0, b.yaw + (b.tilt?.[1] ?? 0), b.tilt?.[2] ?? 0, 'YXZ')
      const s = b.sq ?? 1, w = 1 / Math.sqrt(s)
      M.compose(new THREE.Vector3(b.x, b.y, b.z), q.setFromEuler(e), new THREE.Vector3(b.s * w, b.s * s, b.s * w))
      m.setMatrixAt(i, M)
      ;(m.geometry.getAttribute('iAnim') as THREE.InstancedBufferAttribute).setXYZW(i, b.phase, b.run, b.raise, b.wob)
    }
    this.m.forEach((m, k) => { m.count = n[k]!; m.visible = n[k]! > 0; m.instanceMatrix.needsUpdate = true; m.geometry.getAttribute('iAnim').needsUpdate = true })
  }
}

export { FACES }
