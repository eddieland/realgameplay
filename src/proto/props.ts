// Things in the world: the gun, the blocks, the cage, coins, the cursor hand, and pools of instanced bits.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { toy } from './mat.ts'
import { box, cap, chain, curl, ell, mixc, sculpt, ss, torus, type Part, type Prim, type V } from './sdf.ts'
import { INK, word, type Ink } from './text.ts'

const both = (f: (s: 1 | -1) => Prim[]): Prim[] => [...f(1), ...f(-1)]
const QX: V = [Math.PI / 2, 0, 0]

export function solid(parts: Part[], ao = 0.2, mat = toy()): THREE.Mesh {
  const g = sculpt(parts, { ao })
  g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight')
  const m = new THREE.Mesh(g, mat)
  m.castShadow = m.receiveShadow = true
  return m
}

/** The Big Mash. Its barrel points along +z; the grip is at the origin. */
export function makeGun(): THREE.Mesh {
  const blue: Part = { k: 0.06, cell: 0.026, color: (_x, y, z) => mixc(0x3a2ce0, 0x28c8ff, ss(-0.05, 0.3, y + z * 0.12)), rough: 0.22, clear: 1, prims: [box(0, [0, 0.12, 0.06], [0.145, 0.15, 0.3], 0.11), ell(0, [0, 0.13, -0.26], [0.13, 0.14, 0.12]), ...both((s) => [ell(0, [0.13 * s, 0.1, 0.12], [0.05, 0.09, 0.2])])] }
  const gold: Part = { k: 0.02, cell: 0.026, color: 0xffb70a, rough: 0.16, metal: 0.65, clear: 1, prims: [cap(0, [0, 0.13, 0.32], [0, 0.13, 0.68], 0.125, 0.14), torus(0, [0, 0.13, 0.36], 0.14, 0.05, QX), torus(0, [0, 0.13, 0.48], 0.14, 0.045, QX), torus(0, [0, 0.13, 0.6], 0.145, 0.045, QX), ...both((s) => [ell(0, [0.17 * s, 0.1, 0.0], [0.03, 0.06, 0.06])])] }
  const flare: Part = { k: 0.03, cell: 0.026, color: (_x, _y, z) => mixc(0xff7a00, 0xff2a5a, ss(0.72, 0.92, z)), rough: 0.2, clear: 1, prims: [cap(0, [0, 0.13, 0.7], [0, 0.13, 0.84], 0.14, 0.2), torus(0, [0, 0.13, 0.9], 0.17, 0.055, QX), ell(0, [0, 0.13, 1.0], [0.14, 0.14, 0.2], undefined, { sub: true, k: 0.02 })] }
  const bore: Part = { k: 0.01, cell: 0.03, color: 0x1a0630, rough: 0.5, prims: [ell(0, [0, 0.13, 0.8], [0.15, 0.15, 0.05])] }
  const tank: Part = { k: 0.02, cell: 0.024, color: (_x, y) => mixc(0x37d60a, 0xeaff5a, ss(0.24, 0.5, y)), rough: 0.08, sss: 1, clear: 1, prims: [cap(0, [0, 0.36, -0.1], [0, 0.36, 0.2], 0.115, 0.115)] }
  const caps: Part = { k: 0.01, cell: 0.024, color: 0xff2a5a, rough: 0.2, clear: 1, prims: [torus(0, [0, 0.36, -0.13], 0.1, 0.045, QX), torus(0, [0, 0.36, 0.23], 0.1, 0.045, QX), cap(0, [0, 0.36, 0.05], [0, 0.36, 0.05], 0.119, 0.119, { k: 0.001 }), ...curl(0, [[0.06, 0.4, 0.24, 0.028], [0.16, 0.42, 0.32, 0.026], [0.17, 0.27, 0.38, 0.026], [0.1, 0.2, 0.4, 0.03]], 7)] }
  const grip: Part = { k: 0.03, cell: 0.026, color: 0x7a1ae0, rough: 0.35, clear: 0.7, prims: [cap(0, [0, 0.02, -0.06], [0, -0.2, -0.13], 0.07, 0.075), cap(0, [0, 0.0, 0.3], [0, -0.16, 0.32], 0.062, 0.07), torus(0, [0, -0.04, 0.06], 0.075, 0.02, [0, 0, Math.PI / 2])] }
  return solid([blue, gold, flare, bore, tank, caps, grip], 0.14)
}

/** The Popper: a sad little pea shooter, held in a hand (barrel along +y). */
export function makePopper(): THREE.Mesh {
  return solid([
    { k: 0.03, cell: 0.016, color: 0x7fe0b0, rough: 0.35, clear: 0.8, prims: [cap(0, [0, 0.02, 0], [0, 0.2, 0], 0.045, 0.036), cap(0, [0, 0.0, 0], [-0.1, -0.02, 0], 0.036, 0.034)] },
    { k: 0.01, cell: 0.016, color: 0xff9d3a, rough: 0.35, clear: 0.8, prims: [torus(0, [0, 0.21, 0], 0.034, 0.018), ell(0, [0, 0.235, 0], [0.028, 0.028, 0.028])] },
  ], 0.06)
}

/** A slab of jelly in a frame, with a number on it. */
export class Block {
  readonly group = new THREE.Group()
  private readonly face: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  readonly body: THREE.Mesh
  constructor(a: number, b: number, frame: number, readonly w = 1.75, readonly h = 1.45) {
    const W = w / 2, H = h / 2
    this.body = solid([
      { k: 0.03, cell: 0.055, color: (_x, y) => mixc(a, b, ss(0, h, y)), rough: 0.16, sss: 0.55, clear: 1, prims: [box(0, [0, H, 0], [W - 0.05, H - 0.05, 0.4], 0.16)] },
      { k: 0.05, cell: 0.05, color: frame, rough: 0.25, clear: 1, prims: [
        ...chain(0, [[-W + 0.1, 0.1, 0.33, 0.1], [W - 0.1, 0.1, 0.33, 0.1], [W - 0.1, h - 0.1, 0.33, 0.1], [-W + 0.1, h - 0.1, 0.33, 0.1], [-W + 0.1, 0.1, 0.33, 0.1]]),
      ] },
      { k: 0.01, cell: 0.036, color: 0xffd23a, rough: 0.18, metal: 0.6, clear: 1, prims: [[-1, 0], [1, 0], [-1, 1], [1, 1]].map(([x, y]) => ell(0, [x! * (W - 0.1), y ? h - 0.1 : 0.1, 0.42], [0.075, 0.075, 0.05])) },
    ], 0.3)
    this.face = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }))
    this.face.position.set(0, H + 0.02, 0.425)
    this.group.add(this.body, this.face)
  }
  say(n: string, bump = 0, ink: Ink = INK.white): void {
    const w = word(n, ink), k = Math.min(1.15, (this.w * 1.02) / w.a) * (1 + bump * 0.35)
    if (this.face.material.map !== w.t) { this.face.material.map = w.t; this.face.material.needsUpdate = true }
    this.face.scale.set(k * w.a, k, 1)
    this.group.scale.set(1 + bump * 0.1, 1 - bump * 0.14, 1 + bump * 0.1)
  }
}

/** Gold bars, a dome and a ring to hold it by (the ring is the origin). */
export function makeCage(): THREE.Group {
  const gs: THREE.BufferGeometry[] = [], M = new THREE.Matrix4()
  const add = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0) => gs.push(g.applyMatrix4(M.makeRotationX(rx).setPosition(x, y, z)))
  const R = 0.52, top = -0.42, bot = -1.3
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a)
    const cv = new THREE.CatmullRomCurve3([[R * c, bot, R * s], [R * c, top, R * s], [R * 0.8 * c, top + 0.22, R * 0.8 * s], [0.04 * c, top + 0.36, 0.04 * s]].map((p) => new THREE.Vector3(...(p as V))))
    gs.push(new THREE.TubeGeometry(cv, 12, 0.021, 6))
  }
  add(new THREE.TorusGeometry(R, 0.055, 10, 40), 0, bot, 0, Math.PI / 2); add(new THREE.TorusGeometry(R, 0.04, 10, 40), 0, top, 0, Math.PI / 2)
  add(new THREE.CylinderGeometry(R, R * 1.04, 0.09, 40), 0, bot - 0.03, 0); add(new THREE.SphereGeometry(0.09, 16, 12), 0, top + 0.38, 0); add(new THREE.TorusGeometry(0.11, 0.032, 10, 24), 0, -0.02 + 0.03, 0)
  const g = mergeGeometries(gs.map((x) => x.toNonIndexed()))!
  const m = new THREE.Mesh(g, toy({ plain: { rough: 0.16, metal: 0.7, clear: 1 }, color: 0xffb41a }))
  m.castShadow = true
  const o = new THREE.Group()
  o.add(m)
  return o
}

export function coinGeo(): THREE.BufferGeometry {
  const p = [[0, 0.055], [0.17, 0.055], [0.185, 0.085], [0.235, 0.085], [0.255, 0.05], [0.255, -0.05], [0.235, -0.085], [0.185, -0.085], [0.17, -0.055], [0, -0.055]].map(([x, y]) => new THREE.Vector2(x!, y!)).reverse()
  const l = new THREE.LatheGeometry(p, 22).rotateX(Math.PI / 2).toNonIndexed()
  const s = new THREE.Shape()
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.055 : 0.125; if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r) }
  const e = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }).translate(0, 0, -0.07)
  const g = mergeGeometries([l, e.index ? e.toNonIndexed() : e])!
  return g
}

/** The hand that shows you the move, with an ink outline. It lives in front of the camera. */
export function makeHand(): THREE.Group {
  const glove: Part = { k: 0.05, cell: 0.028, color: 0xffffff, rough: 0.35, clear: 0.7, sss: 0.3, prims: [
    ell(0, [0.02, -0.42, 0], [0.22, 0.24, 0.13]), ...chain(0, [[-0.1, -0.35, 0.02, 0.095], [-0.05, -0.12, 0.02, 0.09], [0, 0.0, 0.03, 0.082]], { k: 0.06 }),
    ...[[0.06, -0.2], [0.17, -0.25], [0.26, -0.33]].flatMap(([x, y]) => chain(0, [[x! - 0.02, y! - 0.08, 0.0, 0.085], [x!, y! + 0.02, 0.07, 0.08], [x!, y! - 0.08, 0.14, 0.072]], { k: 0.025 })),
    ...chain(0, [[-0.14, -0.5, 0.02, 0.09], [-0.27, -0.36, 0.06, 0.08], [-0.29, -0.24, 0.09, 0.068]], { k: 0.05 }),
  ] }
  const cuff: Part = { k: 0.04, cell: 0.03, color: (_x, y) => mixc(0xff2a5a, 0xff7a4a, ss(-0.85, -0.6, y)), rough: 0.25, clear: 1, prims: [cap(0, [0.03, -0.66, 0], [0.05, -0.84, 0], 0.16, 0.17), torus(0, [0.03, -0.64, 0], 0.13, 0.06)] }
  const m = solid([glove, cuff], 0.12)
  m.castShadow = m.receiveShadow = false
  const line = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ color: 0x1b1030, side: THREE.BackSide }))
  line.material.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position+normal*.03;') }
  const g = new THREE.Group()
  g.add(line, m)
  g.traverse((o) => { o.frustumCulled = false })
  return g
}

/** A pool of one shape. Fill it every frame with `put`, then `end`. */
export class Pool {
  readonly mesh: THREE.InstancedMesh
  private n = 0
  private readonly o = new THREE.Object3D()
  private readonly c = new THREE.Color()
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, readonly max: number, shadow = true) {
    this.mesh = new THREE.InstancedMesh(geo, mat, max)
    this.mesh.setColorAt(0, this.c.set(0xffffff))
    this.mesh.castShadow = shadow
    this.mesh.receiveShadow = shadow
    this.mesh.frustumCulled = false
  }
  put(x: number, y: number, z: number, s: number | V, r: V = [0, 0, 0], color = 0xffffff): void {
    if (this.n >= this.max) return
    this.o.position.set(x, y, z); this.o.rotation.set(...r)
    if (typeof s === 'number') this.o.scale.setScalar(s); else this.o.scale.set(...s)
    this.o.updateMatrix()
    this.mesh.setMatrixAt(this.n, this.o.matrix)
    this.mesh.setColorAt(this.n++, this.c.set(color))
  }
  end(): void {
    this.mesh.count = this.n
    this.mesh.visible = this.n > 0
    this.mesh.instanceMatrix.needsUpdate = true
    this.mesh.instanceColor!.needsUpdate = true
    this.n = 0
  }
}

const bare = (parts: Part[], ao = 0.2) => { const g = sculpt(parts, { ao }); g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); return g }
export const GEO = {
  chunk: () => bare([{ k: 0.1, cell: 0.115, color: 0xffffff, rough: 0.12, sss: 0.8, clear: 1, prims: [ell(0, [0, 0, 0], [0.2, 0.15, 0.17]), ell(0, [0.12, 0.08, 0.03], [0.11, 0.1, 0.1]), ell(0, [-0.1, -0.04, 0.09], [0.1, 0.09, 0.1])] }]),
  drop: () => bare([{ k: 0.08, cell: 0.045, color: 0xffffff, rough: 0.06, sss: 0.3, clear: 1, prims: [ell(0, [0, 0, 0], [0.13, 0.13, 0.13]), cap(0, [0, 0.05, 0], [0, 0.3, 0], 0.1, 0.01)] }]),
  puddle: () => bare([{ k: 0.14, cell: 0.085, color: 0xffffff, rough: 0.08, sss: 0.7, clear: 1, prims: [ell(0, [0, 0, 0], [0.5, 0.06, 0.45]), ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 6.283 + (i % 2) * 0.2, d = 0.55 + ((i * 7) % 5) * 0.07, r = 0.09 + ((i * 3) % 4) * 0.025; return [cap(0, [Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35], [Math.cos(a) * d, 0, Math.sin(a) * d], 0.05, 0.035), ell(0, [Math.cos(a) * d, 0, Math.sin(a) * d], [r, 0.055, r])] }).flat()] }]),
  puff: () => bare([{ k: 0.12, cell: 0.13, color: 0xffffff, rough: 0.8, sss: 0.6, prims: [ell(0, [0, 0, 0], [0.32, 0.3, 0.3]), ell(0, [0.24, 0.06, 0.05], [0.2, 0.19, 0.2]), ell(0, [-0.22, 0.02, 0.08], [0.22, 0.2, 0.2]), ell(0, [0.03, 0.22, -0.03], [0.22, 0.2, 0.22]), ell(0, [0.05, -0.1, 0.2], [0.2, 0.18, 0.18])] }], 0.3),
  heart: () => bare([{ k: 0.07, cell: 0.05, color: 0xff2f62, rough: 0.12, sss: 0.7, clear: 1, prims: both((s) => [cap(0, [0.1 * s, 0.08, 0], [0, -0.14, 0], 0.115, 0.035)]) }]),
  confetti: () => { const g = new THREE.PlaneGeometry(0.13, 0.2, 1, 5), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) p.setZ(i, 0.05 * Math.sin(p.getY(i) * 16)); g.computeVertexNormals(); return g },
  pellet: () => new THREE.CapsuleGeometry(0.075, 0.3, 6, 12).rotateX(Math.PI / 2),
  shard: () => new RoundedBoxGeometry(0.3, 0.3, 0.3, 1, 0.06),
}
