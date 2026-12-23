// Everything that is not alive: balloon numbers, jelly blocks, the pepper-mill cannon, the edible countryside, and the effects.
import * as THREE from 'three'
import { type Prim, Sculpt, ball, both, box, form, lathe, limb, mix, puck, raw, ring, sstep, tube } from './sdf.ts'
import { INK, ink, shared, toy } from './toon.ts'
import { toyMesh } from './cast.ts'

// ---------------------------------------------------------------- Balloon numbers
const glyphs = new Map<string, { g: THREE.BufferGeometry; k: THREE.BufferGeometry; w: number }>()
/** One glyph of the site's own face, inflated: its outline as a distance field, given a round profile, meshed. */
function glyph(ch: string) {
  const had = glyphs.get(ch); if (had) return had
  const S = 96, PAD = 18, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true })!
  const font = `${S}px "Lilita One"`; x.font = font
  const adv = x.measureText(ch).width, w = Math.ceil(adv) + PAD * 2, h = S + PAD * 2
  c.width = w; c.height = h; x.font = font; x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; x.fillText(ch, PAD, PAD + S * 0.86)
  const px = x.getImageData(0, 0, w, h).data, edge: [number, number][] = []
  const a = (i: number, j: number) => (i < 0 || j < 0 || i >= w || j >= h ? 0 : px[(j * w + i) * 4 + 3]! / 255)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const u = a(i, j); for (const [di, dj] of [[1, 0], [0, 1]] as const) { const v = a(i + di, j + dj); if ((u - 0.5) * (v - 0.5) < 0) { const t = (0.5 - u) / (v - u); edge.push([i + di * t, j + dj * t]) } }
  }
  const D = new Float32Array(w * h)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let m = 1e9; for (const e of edge) { const d = (e[0] - i) ** 2 + (e[1] - j) ** 2; if (d < m) m = d } D[j * w + i] = Math.sqrt(m) * (a(i, j) > 0.5 ? -1 : 1) / S }
  const at = (X: number, Y: number) => {
    const u = Math.min(w - 1.001, Math.max(0, X * S + PAD)), v = Math.min(h - 1.001, Math.max(0, S * 0.86 + PAD - Y * S)), i = Math.floor(u), j = Math.floor(v), f = u - i, k = v - j
    return (D[j * w + i]! * (1 - f) + D[j * w + i + 1]! * f) * (1 - k) + (D[(j + 1) * w + i]! * (1 - f) + D[(j + 1) * w + i + 1]! * f) * k
  }
  const R = 0.07, W = adv / S
  const s = new Sculpt(); s.res = 0.021; s.slack = 0.002
  s.layer('#ffffff', [raw([W / 2, 0.36, 0], [W / 2 + 0.03, 0.42, 0.15], (X, Y, Z) => {
    const d = at(X + W / 2, Y + 0.36) - 0.012, q = Math.max(d + R, 0), z = Math.max(Math.abs(Z) - 0.13 + R, 0)
    return Math.hypot(q, z) + Math.min(Math.max(d + R, Math.abs(Z) - 0.13 + R), 0) - R
  })], { rough: 0.16, ao: 0 })
  // Its ink is the same outline grown and set behind, so small holes fill in clean.
  const k = form(0.036, (z) => { z.layer('#ffffff', [raw([W / 2, 0.36, -0.05], [W / 2 + 0.13, 0.52, 0.11], (X, Y, Z) => { const d = at(X + W / 2, Y + 0.36) - 0.088, v = Math.abs(Z) - 0.1; return Math.min(Math.max(d, v), 0) + Math.hypot(Math.max(d, 0), Math.max(v, 0)) })], { ao: 0 }) }, 1.2)
  const out = { g: s.build(), k, w: W }
  glyphs.set(ch, out)
  return out
}
const words = new Map<string, THREE.BufferGeometry>()
function word(t: string, inked = false) {
  const had = words.get(t + inked); if (had) return had
  const pos: number[] = [], nor: number[] = [], col: number[] = [], mat: number[] = [], idx: number[] = []
  let x = 0
  for (const ch of t) {
    if (ch === ' ') { x += 0.25; continue }
    const { g: face, k: back, w } = glyph(ch), g = inked ? back : face, P = g.getAttribute('position'), N = g.getAttribute('normal'), o = pos.length / 3
    for (let i = 0; i < P.count; i++) { pos.push(P.getX(i) + x, P.getY(i) - 0.36, P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); const k = 0.80 + 0.2 * sstep(0.0, 0.5, P.getY(i)); col.push(k, k, k); mat.push(0.16, 0, 0) }
    for (const i of g.getIndex()!.array) idx.push(o + i)
    x += w + 0.015
  }
  for (let i = 0; i < pos.length; i += 3) pos[i]! -= x / 2
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aMat', new THREE.Float32BufferAttribute(mat, 3)); g.setIndex(idx)
  words.set(t + inked, g)
  return g
}
const INKED = new THREE.MeshBasicMaterial({ color: INK })
/** A fat number in the world. `set` it to a string and a colour; */
export class Num extends THREE.Group {
  private a: THREE.Mesh; private b: THREE.Mesh; private m = toy({ coat: 1, rim: 0.6 })
  constructor(t: string, color = '#ffffff') {
    super(); this.a = new THREE.Mesh(word(t), this.m); this.b = new THREE.Mesh(word(t, true), INKED); this.m.color.set(color); this.m.emissive.set(color).multiplyScalar(0.28); this.add(this.a, this.b)
  }
  set(t: string, color?: string) { this.a.geometry = word(t); this.b.geometry = word(t, true); if (color) { this.m.color.set(color); this.m.emissive.set(color).multiplyScalar(0.28) } }
}

// ---------------------------------------------------------------- Swarms
export interface Bit { x: number; y: number; z: number; r?: [number, number, number]; s: number | [number, number, number]; c?: string | THREE.Color; q?: THREE.Quaternion }
export class Swarm {
  group = new THREE.Group(); fill: THREE.InstancedMesh; line: THREE.InstancedMesh | null = null
  constructor(g: THREE.BufferGeometry, public max: number, o: { ink?: number; inkColor?: string; mat?: THREE.Material; cast?: boolean; coat?: number; rim?: number; inkMax?: number; hull?: THREE.BufferGeometry } = {}) {
    this.fill = new THREE.InstancedMesh(g, o.mat ?? toy({ coat: o.coat ?? 0.5, rim: o.rim ?? 1 }), max); this.fill.castShadow = o.cast ?? false; this.fill.receiveShadow = !o.mat; this.fill.frustumCulled = false; this.group.add(this.fill)
    this.fill.setColorAt(0, new THREE.Color(1, 1, 1))
    if (o.ink) { this.line = new THREE.InstancedMesh(o.hull ?? g, ink(o.ink, { ...(o.inkColor ? { color: o.inkColor } : {}), max: o.inkMax ?? 4.2 }), max); this.line.instanceMatrix = this.fill.instanceMatrix; this.line.frustumCulled = false; this.group.add(this.line) }
  }
  set(b: Bit[]) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), v = new THREE.Vector3(), p = new THREE.Vector3(), n = Math.min(this.max, b.length)
    for (let i = 0; i < n; i++) {
      const o = b[i]!
      if (typeof o.s === 'number') v.setScalar(o.s); else v.set(...o.s)
      this.fill.setMatrixAt(i, m.compose(p.set(o.x, o.y, o.z), o.q ?? q.setFromEuler(e.set(...(o.r ?? [0, 0, 0]), 'YXZ')), v)); this.fill.setColorAt(i, o.c ? c.set(o.c) : c.set(1, 1, 1))
    }
    this.fill.count = n; if (this.line) this.line.count = n
    this.group.visible = n > 0; this.fill.instanceMatrix.needsUpdate = true; this.fill.instanceColor!.needsUpdate = true
  }
}

// ---------------------------------------------------------------- Jelly blocks
export function jelly(hi: string, lo: string) {
  const g = form(0.07, (s) => {
    const fl = (r: number, y: number, a: number, R: number, h: number) => {
      // A square-ish mould with flutes, narrower at the top.
      const sq = R / Math.pow(Math.pow(Math.abs(Math.cos(a)), 7) + Math.pow(Math.abs(Math.sin(a)), 7), 1 / 7)
      const e = r - (sq * (1 - 0.055 * (y / h)) + 0.028 * Math.cos(a * 16)), b = 0.2, v = Math.abs(y) - h
      return (Math.hypot(Math.max(e + b, 0), Math.max(v + b, 0)) + Math.min(Math.max(e + b, v + b), 0) - b) * 0.85
    }
    s.layer((_x, y) => mix(lo, hi, sstep(0.1, 1.5, y)), [lathe([0, 0.72, 0], [1.12, 0.74, 1.12], (r, y, a) => fl(r, y, a, 0.98, 0.72))], { rough: 0.1 })
    s.layer((_x, y) => mix('#ffd9ec', '#ffffff', sstep(1.45, 1.75, y)), [raw([0, 1.6, 0], [0.72, 0.42, 0.72], (x, y, z) => { const a = Math.atan2(z, x), r = Math.hypot(x, z); const R = 0.62 * Math.sqrt(Math.max(0, 1 - Math.max(0, y + 0.16) / 0.56)) ; return Math.max((r - R - 0.05 * Math.cos(a * 7 + y * 9)) * 0.6, -0.2 - y) - 0.02 }, {})], { rough: 0.3 })
    s.layer('#ff0f3c', [ball([0, 2.02, 0], 0.17)], { rough: 0.06, res: 0.05 })
    s.layer('#1fa84a', tube([[0, 2.16, 0, 0.022], [0.06, 2.3, 0, 0.02], [0.18, 2.38, 0.02, 0.03]]), { res: 0.035 })
  })
  return toyMesh(g, 0.035, { coat: 1, rim: 1.4 })
}

// ---------------------------------------------------------------- The Pepperminator: a pepper mill with six barrels. Points +z, grip at the origin.
export function cannon() {
  const g = form(0.034, (s) => {
    const turned = (y: number) => 0.27 + 0.07 * Math.exp(-(((y - 0.28) / 0.17) ** 2)) - 0.085 * Math.exp(-(((y + 0.06) / 0.09) ** 2)) + 0.05 * Math.exp(-(((y + 0.32) / 0.16) ** 2))
    const R = Math.PI / 2
    s.layer((_x, _y, z) => mix('#00d7ff', '#0a7dff', sstep(0.5, -0.5, z)), [lathe([0, 0.12, 0.05], [0.4, 0.4, 0.56], (r, y) => { const w = r - turned(y), v = Math.abs(y) - 0.5; return (Math.hypot(Math.max(w + 0.07, 0), Math.max(v + 0.07, 0)) + Math.min(Math.max(w + 0.07, v + 0.07), 0) - 0.07) * 0.8 }, { rot: [R, 0, 0] })], { rough: 0.12 })
    s.layer('#ffc400', [ring([0, 0.12, 0.0], 0.235, 0.055, { rot: [R, 0, 0] }), ring([0, 0.12, 0.55], 0.3, 0.055, { rot: [R, 0, 0] }), ring([0, 0.12, -0.42], 0.27, 0.05, { rot: [R, 0, 0] })], { metal: 0.75, rough: 0.16 })
    const barrels: Prim[] = Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 + 0.3; return limb([Math.cos(a) * 0.185, 0.12 + Math.sin(a) * 0.185, 0.5], [Math.cos(a) * 0.185, 0.12 + Math.sin(a) * 0.185, 1.24], 0.074, 0.074, { k: 0.015 }) })
    s.layer('#e8eeff', [barrels], { metal: 0.8, rough: 0.14, ao: 1.2 })
    s.layer('#1b1030', Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 + 0.3; return ball([Math.cos(a) * 0.185, 0.12 + Math.sin(a) * 0.185, 1.305], [0.05, 0.05, 0.02]) }), { res: 0.022, ao: 0 })
    s.layer('#ff1f7d', [lathe([0, 0.12, 1.08], [0.32, 0.32, 0.08], (r, y) => puck(0.305, 0.06, 0.05)(r, y), { rot: [R, 0, 0] }), lathe([0, 0.12, 0.74], [0.32, 0.32, 0.08], (r, y) => puck(0.29, 0.05, 0.04)(r, y), { rot: [R, 0, 0] })], { rough: 0.14 })
    // The mill's knob and crank.
    s.layer('#ff1f7d', [ball([0, 0.12, -0.52], [0.24, 0.24, 0.13], { k: 0.05 }), ball([0, 0.12, -0.68], 0.12, { k: 0.06 })], { rough: 0.14 })
    s.layer('#ffc400', tube([[0.2, 0.12, -0.5, 0.036], [0.44, 0.12, -0.5, 0.036], [0.47, 0.3, -0.5, 0.036]], { k: 0.03 }), { metal: 0.75, rough: 0.16 })
    s.layer('#ffffff', [ball([0.48, 0.38, -0.5], [0.085, 0.1, 0.085])], { rough: 0.1 })
    // The hopper, heaped with corns.
    s.layer('#ffd800', [lathe([0, 0.56, 0.12], [0.32, 0.17, 0.32], (r, y) => { const Rr = 0.2 + (y + 0.15) * 0.36; return Math.max(Math.abs(r - Rr) - 0.03, Math.abs(y) - 0.13) * 0.8 - 0.012 }), ring([0, 0.7, 0.12], 0.3, 0.038)], { rough: 0.14 })
    s.layer('#5a2a3c', [ball([0, 0.66, 0.12], [0.27, 0.05, 0.27], { k: 0.02 }), ...Array.from({ length: 14 }, (_, i) => { const a = i * 2.4, r = 0.055 * Math.sqrt(i) * 1.25; return ball([Math.cos(a) * r, 0.75 - r * r * 0.9, 0.12 + Math.sin(a) * r], 0.066, { k: 0.008 }) })], { rough: 0.35, res: 0.03 })
    s.layer('#3a1b6e', [limb([0, -0.08, -0.12], [0, -0.32, -0.2], 0.062, 0.072, { k: 0.03 }), limb([0, -0.05, 0.42], [0, -0.27, 0.42], 0.058, 0.066, { k: 0.03 })], { rough: 0.3 })
  })
  return toyMesh(g, 0.018, { coat: 1, rim: 1.2 })
}
/** What she starts with: a salt shaker with ideas. */
export function shaker() {
  return toyMesh(form(0.022, (s) => {
    const R = Math.PI / 2
    s.layer('#eaf4ff', [lathe([0, 0, 0.08], [0.12, 0.12, 0.2], (r, y) => puck(0.085 + (0.17 - y) * 0.07, 0.17, 0.03)(r, y), { rot: [R, 0, 0] })], { rough: 0.1 })
    s.layer('#c4d4ee', [ball([0, 0, 0.27], [0.1, 0.1, 0.075])], { metal: 0.7, rough: 0.16 })
    s.layer('#1b1030', [[0, 0], [0.04, 0.03], [-0.04, 0.03], [0, -0.045]].map(([x, y]) => ball([x!, y!, 0.335], [0.013, 0.013, 0.012])), { res: 0.01, ao: 0 })
  }), 0.012, { coat: 1 })
}

// ---------------------------------------------------------------- Bits
export const coinGeo = () => form(0.022, (s) => {
  const star = (x: number, y: number) => Math.hypot(x, y) - (0.125 + 0.055 * Math.cos(Math.atan2(x, y) * 5))
  s.layer((x, y, z) => mix('#ff9d00', '#ffe23a', Math.max(sstep(0.004, -0.012, star(x, y)) * (Math.abs(z) > 0.03 ? 1 : 0), sstep(0.2, 0.225, Math.hypot(x, y)))), [raw([0, 0, 0], [0.33, 0.33, 0.08], (x, y, z) => {
    const r = Math.hypot(x, y), a = Math.abs(z), disc = Math.max(r - 0.27, a - 0.03), rim = Math.hypot(Math.max(Math.abs(r - 0.265) - 0.02, 0), Math.max(a - 0.03, 0)) - 0.034
    return Math.min(disc, rim, Math.max(star(x, y) * 0.7, a - 0.058))
  })], { metal: 0.2, rough: 0.18, ao: 0 })
}, 1.6)
/** The coin's ink is a plain disc's, so the star stays clean. */
export const coinHull = () => form(0.05, (s) => { s.layer('#ffffff', [lathe([0, 0, 0], [0.31, 0.31, 0.08], puck(0.298, 0.06, 0.03), { rot: [Math.PI / 2, 0, 0] })], { ao: 0 }) })
export const dropGeo = () => form(0.13, (s) => { s.layer('#ffffff', [ball([0, 0, 0], 0.5, { k: 0.3 }), limb([0, 0, 0], [0, 0, -1.1], 0.42, 0.05, { k: 0.2 })], { rough: 0.08, ao: 0 }) })
export const puffGeo = () => form(0.16, (s) => { s.layer('#ffffff', [ball([0, 0, 0], 0.62, { k: 0.12 }), ...Array.from({ length: 9 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 9, a = i * 2.4, r = Math.sqrt(1 - y * y); return ball([Math.cos(a) * r * 0.55, y * 0.55, Math.sin(a) * r * 0.55], 0.42, { k: 0.1 }) })], { rough: 0.7, ao: 0.6 }) })
export const splatGeo = () => form(0.075, (s) => {
  const p: Prim[] = [ball([0, 0, 0], [0.62, 0.1, 0.6], { k: 0.16 })]
  for (let i = 0; i < 11; i++) { const a = i * 0.571 + 0.25 * Math.sin(i * 7), r = 0.75 + 0.3 * Math.sin(i * 12.9); p.push(limb([0, 0, 0], [Math.cos(a) * r, 0, Math.sin(a) * r], 0.13, 0.07, { k: 0.14 }), ball([Math.cos(a) * r, 0, Math.sin(a) * r], [0.14, 0.08, 0.14], { k: 0.08 })) }
  s.layer('#ffffff', p, { rough: 0.05, ao: 0 })
})
/** A comic starburst, flat but bevelled, facing +z. */
export const burstGeo = (n = 9, deep = 0.45) => form(0.09, (s) => {
  s.layer('#ffffff', [raw([0, 0, 0], [1.15, 1.15, 0.12], (x, y, z) => { const a = Math.atan2(x, y), r = Math.hypot(x, y); const w = Math.abs((((a / Math.PI) * n) / 2 + 100) % 1 - 0.5) * 2; const R = (1 - deep) + deep * w * (0.75 + 0.35 * Math.sin(Math.round((a / Math.PI) * n / 2) * 5.1)); return Math.max((r - R) * 0.55, Math.abs(z) - 0.05) - 0.02 })], { ao: 0 })
})
export const glow = (c: string, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false })

// ---------------------------------------------------------------- The cursor: a cartoon hand that thinks it is helping
export function cursor() {
  const g = form(0.055, (s) => {
    s.layer('#ffffff', [ball([0.12, -0.92, 0], [0.42, 0.4, 0.2], { k: 0.12 }), limb([-0.12, -0.72, 0.02], [-0.03, -0.1, 0.04], 0.165, 0.135, { k: 0.06 }),
      limb([0.12, -0.7, 0.12], [0.14, -0.6, 0.2], 0.14, 0.14, { k: 0.05 }), limb([0.31, -0.76, 0.1], [0.33, -0.68, 0.17], 0.13, 0.13, { k: 0.05 }), limb([0.47, -0.88, 0.05], [0.48, -0.82, 0.12], 0.11, 0.11, { k: 0.05 }),
      limb([-0.22, -1.0, 0.05], [-0.4, -0.72, 0.1], 0.12, 0.105, { k: 0.08 })], { rough: 0.25 })
    s.layer('#ff1f7d', [ring([0.16, -1.3, 0], 0.27, 0.11, { rz: 0.17, rot: [0, 0, 0.1] })], { rough: 0.2 })
  })
  return toyMesh(g, 0.05, { coat: 0.6, rim: 0.4, cast: false, max: 5 })
}

// ---------------------------------------------------------------- The countryside
export const broccoliGeo = (seed: number) => form(0.2, (s) => {
  const p: Prim[] = [], N = 17
  for (let i = 0; i < N; i++) { const y = 1 - (1.35 * (i + 0.5)) / N, a = i * 2.4 + seed, r = Math.sqrt(1 - y * y); p.push(ball([Math.cos(a) * r * 1.12, 2.35 + y * 0.95, Math.sin(a) * r * 1.12], 0.5 + 0.09 * Math.sin(i * 3.1 + seed), { k: 0.07 })) }
  s.layer((_x, y) => mix('#007a3d', '#4bea2c', sstep(1.5, 3.5, y)), [ball([0, 2.35, 0], 0.98, { k: 0.07 }), ...p], { rough: 0.45, disp: (x, y, z) => 0.03 * Math.sin(x * 11) * Math.sin(y * 11) * Math.sin(z * 11) })
  s.layer((_x, y) => mix('#a9e34a', '#d9ff7a', sstep(0, 1.6, y)), [limb([0, -0.2, 0], [0, 1.0, 0], 0.42, 0.34, { k: 0.2 }), ...[0, 1, 2, 3].map((i) => limb([0, 0.9, 0], [Math.cos(i * 1.57 + seed) * 0.85, 1.85, Math.sin(i * 1.57 + seed) * 0.85], 0.24, 0.24, { k: 0.18 }))], { rough: 0.4 })
}, 2.6)
export const carrotGeo = () => form(0.13, (s) => {
  s.layer((_x, y) => mix('#ff4d00', '#ff9a1f', sstep(0, 1.6, y)), [lathe([0, 0.7, 0], [0.75, 1.05, 0.75], (r, y) => { const R = 0.62 + (y + 0.2) * 0.12 - Math.max(0, y - 0.55) ** 2 * 1.1; return Math.max(r - R + 0.035 * Math.max(0, Math.sin(y * 13)), y - 0.95) * 0.75 - 0.05 })], { rough: 0.25 })
  s.layer((_x, y) => mix('#009a4e', '#7dff3a', sstep(1.6, 3, y)), [0, 1, 2, 3, 4, 5, 6].map((i) => { const a = i * 0.9, r = i ? 0.75 : 0.1; return tube([[Math.cos(a) * 0.1, 1.5, Math.sin(a) * 0.1, 0.12], [Math.cos(a) * r * 0.55, 2.2, Math.sin(a) * r * 0.55, 0.19], [Math.cos(a) * r, 2.75 - (i ? 0.2 : -0.2), Math.sin(a) * r, 0.05]], { k: 0.05 }) }), { rough: 0.35 })
}, 2.4)
export const cloudGeo = () => form(0.42, (s) => {
  s.layer((_x, y) => mix('#ffb3dc', '#ffffff', sstep(-0.9, 0.7, y)), [[-2.3, -0.3, 0.8], [-1.2, 0.25, 1.15], [0.2, 0.55, 1.45], [1.6, 0.1, 1.1], [2.6, -0.35, 0.7]].map(([x, y, r]) => ball([x!, y!, 0], [r!, r! * 0.95, r! * 0.8], { k: 0.25 })).concat([box([0, -1.6, 0], [4, 0.75, 2], 0.1, { sub: true, k: 0.3 })]), { rough: 0.8, ao: 0.5 })
})
/** Mash mountains, with gravy. */
export const mashGeo = () => form(0.55, (s) => {
  const h = (r: number, a: number) => 7.5 * Math.exp(-r * r * 0.05) + 0.5 * Math.sin(a * 4 + r * 1.3) + 0.4 * Math.sin(a * 7 - r)
  s.layer((_x, y) => mix('#ffb86b', '#fff3c9', sstep(0, 6, y)), [raw([0, 3, 0], [8.4, 5.4, 8.4], (x, y, z) => { const r = Math.hypot(x, z); return Math.max((y + 3 - h(r, Math.atan2(z, x))) * 0.5, r - 8, -3.4 - y) })], { rough: 0.4 })
  s.layer((_x, y) => mix('#8a2a08', '#d9540f', sstep(2, 8, y)), [raw([0, 5.6, 0], [4.6, 3.4, 4.6], (x, y, z) => { const r = Math.hypot(x, z), a = Math.atan2(z, x); const reach = 2.5 + 1.5 * Math.max(0, Math.sin(a * 4 + 1)) ** 2; const H = h(r, a) + 0.28 * Math.sqrt(Math.max(0, 1 - (r / reach) ** 2)) - 0.12; return Math.max((y + 5.6 - H) * 0.5, r - reach, h(r, a) - 1 - (y + 5.6)) })], { rough: 0.08, res: 0.42 })
})
export const forkGeo = () => form(0.16, (s) => {
  s.layer('#dbe8ff', [limb([0, -1, 0], [0, 5, 0], 0.3, 0.2, { k: 0.2 }), ball([0, 5.9, 0], [0.95, 0.75, 0.22], { k: 0.3 }), ...[-0.72, -0.24, 0.24, 0.72].map((x) => limb([x, 6.1, 0], [x * 1.05, 7.9, 0.12], 0.17, 0.11, { k: 0.1 }))], { metal: 0.7, rough: 0.15 })
})
export const kerbGeo = () => form(0.09, (s) => { s.layer('#ffffff', [box([0, 0.1, 0], [0.24, 0.24, 0.6], 0.16)], { rough: 0.15, ao: 0 }) })

const withMat = (g: THREE.BufferGeometry, rough: number) => {
  const n = g.getAttribute('position').count
  g.setAttribute('aMat', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => (i % 3 ? 0 : rough)), 3))
  if (!g.getAttribute('color')) g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n * 3).fill(1), 3))
  return g
}
export function land(scroll: { value: number }) {
  const g = new THREE.Group()
  const lane = new THREE.PlaneGeometry(6.2, 170); lane.rotateX(-Math.PI / 2); lane.translate(0, 0, -70)
  const m = new THREE.Mesh(withMat(lane, 0.25), toy({ kind: 'lane', coat: 0.5, uniforms: { uScroll: scroll } })); m.receiveShadow = true; g.add(m)
  const G = new THREE.PlaneGeometry(150, 170, 90, 100); G.rotateX(-Math.PI / 2); G.translate(0, 0, -70)
  const P = G.getAttribute('position') as THREE.BufferAttribute, col: number[] = []
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i), d = Math.max(0, Math.abs(x) - 3.3)
    const y = -0.25 + sstep(0, 14, d) * (1.4 + 1.5 * Math.sin(z * 0.16 + (x > 0 ? 1.3 : 0)) + 1.1 * Math.sin(x * 0.22 + z * 0.09)) + sstep(10, 60, d) * 5
    P.setY(i, y)
    const c = mix('#16b83a', '#a6f51e', sstep(-1.2, 4.2, y) + 0.12 * Math.sin(z * 0.9)); col.push(c.r, c.g, c.b)
  }
  G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); G.computeVertexNormals()
  const l = new THREE.Mesh(withMat(G, 0.55), toy({ coat: 0.15, rim: 0.5 })); l.receiveShadow = true; g.add(l)
  return g
}
export function sky() {
  const u = { uSun: { value: new THREE.Vector3(0, 0.25, -1).normalize() }, uRay: { value: 0.5 }, uTop: { value: new THREE.Color('#0030e8') }, uMid: { value: new THREE.Color('#0a8dff') }, uLow: { value: new THREE.Color('#45dcff') }, uGlow: { value: new THREE.Color('#38d8ff') }, uT: shared.uT }
  const m = new THREE.Mesh(new THREE.SphereGeometry(160, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 uSun,uTop,uMid,uLow,uGlow; uniform float uRay,uT; void main(){ vec3 n = normalize(d);
      vec3 c = mix(uLow, uMid, smoothstep(.0,.24,n.y)); c = mix(c, uTop, smoothstep(.2,.75,n.y));
      vec3 r = normalize(cross(uSun, vec3(0.,1.,0.))), u = cross(r, uSun); vec2 p = vec2(dot(n,r), dot(n,u)); float a = atan(p.y,p.x), s = length(p);
      float ray = smoothstep(-.12,.12, sin(a*12. + uT*.5));
      c = mix(c, uGlow, (ray * .5 + .04) * uRay * (1. - smoothstep(.0,.85,s)) * step(0., dot(n,uSun)));
      c = mix(c, vec3(.75,1.,1.), .6 * uRay * (1. - smoothstep(.0,.36,s)));
      gl_FragColor = vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  })); m.renderOrder = -5; m.frustumCulled = false
  return { mesh: m, u }
}
/** Speed lines, vignette and flash: one sheet over the lens. */
export function lens() {
  const u = { uLines: { value: 0 }, uC: { value: new THREE.Vector2(0.5, 0.5) }, uFlash: { value: 0 }, uFlashC: { value: new THREE.Color('#fff') }, uVig: { value: 0.35 }, uAsp: { value: 0.5 }, uT: shared.uT, uVigC: { value: new THREE.Color('#2a0a6e') } }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 v; uniform float uLines,uFlash,uVig,uAsp,uT; uniform vec2 uC; uniform vec3 uFlashC,uVigC;
      float h(float n){ return fract(sin(n*127.1)*43758.5); }
      void main(){ vec2 p = v - uC; p.x *= uAsp; float r = length(p), a = (atan(p.y,p.x)/6.2832+.5)*84.; float k = floor(a), s = floor(uT*14.);
        float w = h(k + s*3.7), l = smoothstep(.5-.42*w, .5-.42*w+.06, .5 - abs(fract(a)-.5) ) * step(.45, w); float o = l * smoothstep(.26 + .22*h(k*1.7+s), .62, r) * uLines;
        vec2 q = v - .5; float vg = smoothstep(.35, .95, length(q*vec2(.9,1.05))*1.35) * uVig;
        vec4 c = vec4(uVigC, vg); c = mix(c, vec4(1.), o * .8); c = mix(c, vec4(uFlashC,1.), uFlash); gl_FragColor = c;
        #include <colorspace_fragment>
      }`,
  })); m.renderOrder = 50; m.frustumCulled = false
  return { mesh: m, u }
}
void both
