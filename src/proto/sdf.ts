// Sculpting in code: a form is a list of smooth-blended distance primitives, each on a bone.
// Every layer is one colour and is meshed on its own (surface nets, then pushed on to the true
// surface), so colour edges are real edges; all layers of a character go into one geometry.
import * as THREE from 'three'
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js'

await MeshoptSimplifier.ready

export type V3 = readonly [number, number, number]
type Fn = (x: number, y: number, z: number) => number
export interface Prim { f: Fn; lo: V3; hi: V3; bone: string; k: number; sub: boolean }
interface PO { bone?: string; k?: number; sub?: boolean; rot?: V3 }

const P = (f: Fn, c: V3, r: V3 | number, o: PO = {}): Prim => {
  const R = typeof r === 'number' ? [r, r, r] : r
  return {
    f, bone: o.bone ?? 'root', k: o.k ?? 0.06, sub: o.sub ?? false,
    lo: [c[0] - R[0]!, c[1] - R[1]!, c[2] - R[2]!], hi: [c[0] + R[0]!, c[1] + R[1]!, c[2] + R[2]!],
  }
}
/** World to local: move to `c`, undo `rot`. */
const local = (c: V3, rot: V3 | undefined, g: Fn): Fn => {
  if (!rot) return (x, y, z) => g(x - c[0], y - c[1], z - c[2])
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])).elements
  return (x, y, z) => {
    x -= c[0]; y -= c[1]; z -= c[2]
    return g(m[0]! * x + m[1]! * y + m[2]! * z, m[4]! * x + m[5]! * y + m[6]! * z, m[8]! * x + m[9]! * y + m[10]! * z)
  }
}
export const ball = (c: V3, r: V3 | number, o: PO = {}): Prim => {
  const [a, b, d] = typeof r === 'number' ? [r, r, r] : r
  const g: Fn = (x, y, z) => {
    const k0 = Math.hypot(x / a, y / b, z / d)
    const k1 = Math.hypot(x / (a * a), y / (b * b), z / (d * d))
    return k1 < 1e-9 ? -Math.min(a, b, d) : (k0 * (k0 - 1)) / k1
  }
  return P(local(c, o.rot, g), c, o.rot ? Math.max(a, b, d) : [a, b, d], o)
}
export const limb = (a: V3, b: V3, ra: number, rb: number, o: PO = {}): Prim => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], bb = bx * bx + by * by + bz * bz
  const m = Math.max(ra, rb)
  return P((x, y, z) => {
    x -= a[0]; y -= a[1]; z -= a[2]
    const h = Math.min(1, Math.max(0, (x * bx + y * by + z * bz) / bb))
    return Math.hypot(x - bx * h, y - by * h, z - bz * h) - (ra + (rb - ra) * h)
  }, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
  [Math.abs(bx) / 2 + m, Math.abs(by) / 2 + m, Math.abs(bz) / 2 + m], o)
}
/** A chain of limbs through points `[x, y, z, r]`. */
export const tube = (pts: readonly (readonly [number, number, number, number])[], o: PO = {}): Prim[] =>
  pts.slice(1).map((q, i) => { const p = pts[i]!; return limb([p[0], p[1], p[2]], [q[0], q[1], q[2]], p[3], q[3], o) })
export const box = (c: V3, h: V3, r: number, o: PO = {}): Prim => {
  const g: Fn = (x, y, z) => {
    x = Math.abs(x) - h[0] + r; y = Math.abs(y) - h[1] + r; z = Math.abs(z) - h[2] + r
    return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r
  }
  return P(local(c, o.rot, g), c, o.rot ? Math.hypot(...h) : h, o)
}
/** A ring round the local y axis. `rx`/`rz` make it oval. */
export const ring = (c: V3, R: number, r: number, o: PO & { rz?: number } = {}): Prim => {
  const s = (o.rz ?? R) / R
  return P(local(c, o.rot, (x, y, z) => Math.hypot(Math.hypot(x, z / s) - R, y) - r), c, Math.max(R, R * s) + r, o)
}
/** Anything turned on the local y axis: `g(radius, height, angle)`. */
export const lathe = (c: V3, bound: V3 | number, g: (r: number, y: number, a: number) => number, o: PO = {}): Prim =>
  P(local(c, o.rot, (x, y, z) => g(Math.hypot(x, z), y, Math.atan2(z, x))), c, bound, o)
export const raw = (c: V3, bound: V3 | number, g: Fn, o: PO = {}): Prim => P(local(c, o.rot, g), c, bound, o)
/** A rounded cylinder for `lathe`. */
export const puck = (R: number, h: number, r: number) => (q: number, y: number) => {
  const a = q - R + r, b = Math.abs(y) - h + r
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r
}
export const both = (f: (s: 1 | -1) => Prim | Prim[]): Prim[] => [f(1), f(-1)].flat()

export type Tint = (x: number, y: number, z: number) => THREE.Color
export interface LayerOpts { res?: number; rough?: number; metal?: number; pat?: number; disp?: Fn; soft?: number; ao?: number; grow?: number }
interface Layer extends Required<Omit<LayerOpts, 'disp'>> { color: THREE.Color | Tint; prims: Prim[]; disp: Fn | undefined }

export const fieldOf = (prims: Prim[], disp?: Fn): Fn => {
  const n = prims.length
  return (x, y, z) => {
    let d = 1e3
    for (let i = 0; i < n; i++) {
      const p = prims[i]!
      const k = p.k
      if (p.sub) {
        const e = -p.f(x, y, z), h = Math.max(k - Math.abs(d - e), 0) / k
        d = Math.max(d, e) + (h * h * k) / 4
      } else {
        // Far from this one's box: its distance cannot matter to the blend.
        const bx = Math.max(p.lo[0] - x, x - p.hi[0], 0), by = Math.max(p.lo[1] - y, y - p.hi[1], 0), bz = Math.max(p.lo[2] - z, z - p.hi[2], 0)
        if (bx + by + bz > d + k && bx * bx + by * by + bz * bz > (d + k) * (d + k)) continue
        const e = p.f(x, y, z), h = Math.max(k - Math.abs(d - e), 0) / k
        d = Math.min(d, e) - (h * h * k) / 4
      }
    }
    return disp ? d + disp(x, y, z) : d
  }
}

function nets(f: Fn, lo: V3, hi: V3, s: number) {
  const nx = Math.ceil((hi[0] - lo[0]) / s) + 1, ny = Math.ceil((hi[1] - lo[1]) / s) + 1, nz = Math.ceil((hi[2] - lo[2]) / s) + 1
  const g = new Float32Array(nx * ny * nz)
  // Skip ahead where the surface is far: distances are good enough to bound the next cells.
  for (let k = 0, i = 0; k < nz; k++) for (let j = 0; j < ny; j++) {
    let skip = 0, last = 0
    for (let q = 0; q < nx; q++, i++) {
      if (skip > 0) { skip--; g[i] = last; continue }
      const d = f(lo[0] + q * s, lo[1] + j * s, lo[2] + k * s)
      g[i] = last = d
      skip = Math.floor((Math.abs(d) * 0.6) / s) - 2
    }
  }
  const pos: number[] = [], idx: number[] = []
  const at = new Int32Array(nx * ny * nz).fill(-1)
  const C = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1]
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = i + nx * (j + ny * k)
    let m = 0
    for (let c = 0; c < 8; c++) if (g[o + C[c]!]! < 0) m |= 1 << c
    if (m === 0 || m === 255) continue
    let x = 0, y = 0, z = 0, n = 0
    for (let c = 0; c < 8; c++) for (const b of [1, 2, 4]) {
      if (c & b) continue
      const e = c | b
      if (((m >> c) & 1) === ((m >> e) & 1)) continue
      const u = g[o + C[c]!]!, v = g[o + C[e]!]!, t = u / (u - v)
      x += (c & 1) + (b === 1 ? t : 0); y += ((c >> 1) & 1) + (b === 2 ? t : 0); z += ((c >> 2) & 1) + (b === 4 ? t : 0); n++
    }
    at[o] = pos.length / 3
    pos.push(lo[0] + (i + x / n) * s, lo[1] + (j + y / n) * s, lo[2] + (k + z / n) * s)
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return
    if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d)
  }
  const X = 1, Y = nx, Z = nx * ny
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = i + nx * (j + ny * k), v = g[o]! < 0
    if (v !== g[o + X]! < 0) quad(at[o - Y - Z]!, at[o - Z]!, at[o]!, at[o - Y]!, !v)
    if (v !== g[o + Y]! < 0) quad(at[o - X - Z]!, at[o - X]!, at[o]!, at[o - Z]!, !v)
    if (v !== g[o + Z]! < 0) quad(at[o - X - Y]!, at[o - Y]!, at[o]!, at[o - X]!, !v)
  }
  return { pos, idx }
}

export interface BoneDef { name: string; parent: string | null; at: V3 }

export class Sculpt {
  bones: BoneDef[] = [{ name: 'root', parent: null, at: [0, 0, 0] }]
  layers: Layer[] = []
  res = 0.03
  lod = 1
  /** How far, in model units, the thinned mesh may stray from the sculpted one. */
  slack = 0.0022
  bone(name: string, parent: string, at: V3) { this.bones.push({ name, parent, at }); return this }
  layer(color: string | number | Tint, prims: (Prim | Prim[])[], o: LayerOpts = {}) {
    this.layers.push({
      color: typeof color === 'function' ? color : new THREE.Color(color), prims: prims.flat(),
      res: (o.res ?? this.res) * this.lod, rough: o.rough ?? 0.38, metal: o.metal ?? 0, pat: o.pat ?? 0, disp: o.disp, soft: o.soft ?? 0.035, ao: o.ao ?? 1, grow: o.grow ?? 0,
    })
    return this
  }
  index(name: string) { const i = this.bones.findIndex((b) => b.name === name); if (i < 0) throw new Error(`no bone ${name}`); return i }

  build(): THREE.BufferGeometry {
    const fields = this.layers.map((l) => fieldOf(l.prims, l.disp))
    const boxes = this.layers.map((l) => {
      const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]
      for (const p of l.prims) if (!p.sub) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i]!, p.lo[i]!); hi[i] = Math.max(hi[i]!, p.hi[i]!) }
      return { lo, hi }
    })
    const pos: number[] = [], nor: number[] = [], col: number[] = [], mat: number[] = [], si: number[] = [], sw: number[] = [], idx: number[] = []
    const c = new THREE.Color()
    this.layers.forEach((l, li) => {
      const f = fields[li]!, b = boxes[li]!, m = l.res * 2.5 + l.grow
      const { pos: p, idx: q } = nets(f, [b.lo[0]! - m, b.lo[1]! - m, b.lo[2]! - m], [b.hi[0]! + m, b.hi[1]! + m, b.hi[2]! + m], l.res)
      const e = l.res * 0.25, P: number[] = [], N: number[] = [], K: number[] = [], SI: number[] = [], SW: number[] = []
      const near = l.prims.filter((x) => !x.sub).map((x) => ({ p: x, b: this.index(x.bone) }))
      const w = new Float64Array(this.bones.length)
      for (let i = 0; i < p.length; i += 3) {
        let x = p[i]!, y = p[i + 1]!, z = p[i + 2]!, nx = 0, ny = 0, nz = 1
        for (let s = 0; s < 3; s++) {
          nx = f(x + e, y, z) - f(x - e, y, z); ny = f(x, y + e, z) - f(x, y - e, z); nz = f(x, y, z + e) - f(x, y, z - e)
          const n = Math.hypot(nx, ny, nz) || 1
          const g = n / (2 * e)
          nx /= n; ny /= n; nz /= n
          if (s === 2) break
          const d = Math.max(-l.res, Math.min(l.res, f(x, y, z) / Math.max(g, 0.5))) * 0.9
          x -= nx * d; y -= ny * d; z -= nz * d
        }
        P.push(x, y, z); N.push(nx, ny, nz)
        // Occlusion baked from the whole sculpt, so creases and overlaps are dark and saturated.
        let occ = 0
        const u = 0.05
        for (let s = 1; s <= 4; s++) {
          const h = u * s * 1.3, X = x + nx * h, Y = y + ny * h, Z = z + nz * h
          let d = h
          for (let j = 0; j < fields.length; j++) {
            const bb = boxes[j]!
            if (X < bb.lo[0]! - h || Y < bb.lo[1]! - h || Z < bb.lo[2]! - h || X > bb.hi[0]! + h || Y > bb.hi[1]! + h || Z > bb.hi[2]! + h) continue
            d = Math.min(d, fields[j]!(X, Y, Z))
          }
          occ += (h - Math.max(d, 0)) / h / s
        }
        const ao = 1 - Math.min(1, occ / 2.08) * 0.75 * l.ao
        c.copy(typeof l.color === 'function' ? l.color(x, y, z) : l.color)
        K.push(c.r * Math.pow(ao, 0.75), c.g * Math.pow(ao, 1.2), c.b * Math.pow(ao, 0.95))
        w.fill(0)
        for (const r of near) w[r.b] = Math.max(w[r.b]!, Math.exp(-Math.max(-0.2, r.p.f(x, y, z)) / l.soft))
        const top = [...w.keys()].sort((A, B) => w[B]! - w[A]!).slice(0, 4)
        let sum = 0
        for (const t of top) sum += w[t]!
        for (let t = 0; t < 4; t++) { SI.push(top[t] ?? 0); SW.push((w[top[t] ?? 0] ?? 0) / sum) }
      }
      // Thin it out: flat runs collapse, silhouettes and colour stay.
      const at = new Float32Array(P), attr = new Float32Array(K.length * 2)
      for (let i = 0; i < K.length; i += 3) { attr.set([N[i]!, N[i + 1]!, N[i + 2]!, K[i]!, K[i + 1]!, K[i + 2]!], i * 2) }
      const err = (this.slack * this.lod * this.lod) / MeshoptSimplifier.getScale(at, 3)
      const [thin] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(q), at, 3, attr, 6, [0.02, 0.02, 0.02, 0.09, 0.09, 0.09], null, 0, err)
      const seen = new Map<number, number>()
      for (const i of thin) {
        let n = seen.get(i)
        if (n === undefined) {
          n = pos.length / 3; seen.set(i, n)
          for (let c = 0; c < 3; c++) { pos.push(P[i * 3 + c]!); nor.push(N[i * 3 + c]!); col.push(K[i * 3 + c]!) }
          for (let c = 0; c < 4; c++) { si.push(SI[i * 4 + c]!); sw.push(SW[i * 4 + c]!) }
          mat.push(l.rough, l.metal, l.pat)
        }
        idx.push(n)
      }
      if (globalThis.location?.search.includes('count')) console.warn('tris', li, q.length / 3, thin.length / 3)
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.setAttribute('aMat', new THREE.Float32BufferAttribute(mat, 3))
    if (this.bones.length > 1) {
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4))
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4))
    }
    g.setIndex(idx)
    return g
  }
}
/** One still form, no bones. */
export const form = (res: number, make: (s: Sculpt) => void, thin = 1) => { const s = new Sculpt(); s.res = res; s.slack = res * 0.06 * thin; make(s); return s.build() }

export const mix = (a: string, b: string, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, t)))
export const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
