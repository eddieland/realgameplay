// Sculpting with signed distance fields: primitives blended into one form, meshed with surface nets,
// then projected back on the true surface so a coarse grid still gives a smooth, sculpted look.
// Each primitive belongs to a bone, so a sculpt comes out skinned. Occlusion is baked into colour.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type V = [number, number, number]
export type Field = (x: number, y: number, z: number) => number
export type Prim = { f: Field; lo: V; hi: V; b: number; k?: number; sub?: boolean }
export type Paint = number | ((x: number, y: number, z: number, n: V) => THREE.Color)
export type Part = {
  prims: Prim[]
  k: number
  cell: number
  color: Paint
  rough?: number
  metal?: number
  sss?: number
  clear?: number
  disp?: Field
  weights?: (x: number, y: number, z: number) => [number, number][]
  /** How far bone influence reaches past the nearest primitive. */
  soft?: number
}

const rotOf = (r?: V) => {
  if (!r) return null
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r)).elements
  return m
}

function placed(c: V, r: V | undefined, half: V, f: Field, b: number, o: Partial<Prim> = {}): Prim {
  const m = rotOf(r)
  const rad = Math.hypot(...half)
  const e: V = m ? [rad, rad, rad] : half
  const g: Field = m
    ? (x, y, z) => {
        x -= c[0]; y -= c[1]; z -= c[2]
        return f(m[0]! * x + m[1]! * y + m[2]! * z, m[4]! * x + m[5]! * y + m[6]! * z, m[8]! * x + m[9]! * y + m[10]! * z)
      }
    : (x, y, z) => f(x - c[0], y - c[1], z - c[2])
  return { f: g, lo: [c[0] - e[0], c[1] - e[1], c[2] - e[2]], hi: [c[0] + e[0], c[1] + e[1], c[2] + e[2]], b, ...o }
}

export const ell = (b: number, c: V, r: V, rot?: V, o?: Partial<Prim>): Prim =>
  placed(c, rot, r, (x, y, z) => {
    const a = x / r[0], d = y / r[1], e = z / r[2]
    const k0 = Math.sqrt(a * a + d * d + e * e)
    const p = a / r[0], q = d / r[1], s = e / r[2]
    const k1 = Math.sqrt(p * p + q * q + s * s)
    return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1
  }, b, o)

export const box = (b: number, c: V, h: V, r: number, rot?: V, o?: Partial<Prim>): Prim =>
  placed(c, rot, h, (x, y, z) => {
    const qx = Math.abs(x) - h[0] + r, qy = Math.abs(y) - h[1] + r, qz = Math.abs(z) - h[2] + r
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r
  }, b, o)

export const torus = (b: number, c: V, R: number, r: number, rot?: V, o?: Partial<Prim>): Prim =>
  placed(c, rot, [R + r, r, R + r], (x, y, z) => Math.hypot(Math.hypot(x, z) - R, y) - r, b, o)

/** A capsule with a radius at each end. */
export function cap(b: number, p: V, q: V, ra: number, rb: number, o: Partial<Prim> = {}): Prim {
  const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2]
  const l2 = dx * dx + dy * dy + dz * dz || 1e-9
  const f: Field = (x, y, z) => {
    x -= p[0]; y -= p[1]; z -= p[2]
    const t = Math.min(1, Math.max(0, (x * dx + y * dy + z * dz) / l2))
    return Math.hypot(x - dx * t, y - dy * t, z - dz * t) - (ra + (rb - ra) * t)
  }
  const lo: V = [0, 0, 0], hi: V = [0, 0, 0]
  for (let i = 0; i < 3; i++) {
    lo[i] = Math.min(p[i]! - ra, q[i]! - rb)
    hi[i] = Math.max(p[i]! + ra, q[i]! + rb)
  }
  return { f, lo, hi, b, ...o }
}

/** A chain of capsules through points: [x, y, z, radius]. `b` is a bone, or one for each segment. */
export function chain(b: number | number[], pts: [number, number, number, number][], o: Partial<Prim> = {}): Prim[] {
  const out: Prim[] = []
  for (let i = 0; i + 1 < pts.length; i++) {
    const p = pts[i]!, q = pts[i + 1]!
    out.push(cap(Array.isArray(b) ? b[Math.min(i, b.length - 1)]! : b, [p[0], p[1], p[2]], [q[0], q[1], q[2]], p[3], q[3], o))
  }
  return out
}

/** A smooth curve of capsules through a few control points. */
export function curl(b: number | number[], pts: [number, number, number, number][], n = 8, o: Partial<Prim> = {}): Prim[] {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])))
  const out: [number, number, number, number][] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n, v = c.getPoint(t), s = t * (pts.length - 1), j = Math.min(pts.length - 2, Math.floor(s))
    out.push([v.x, v.y, v.z, THREE.MathUtils.lerp(pts[j]![3], pts[j + 1]![3], s - j)])
  }
  const bones = Array.isArray(b) ? out.slice(1).map((_, i) => b[Math.min(b.length - 1, Math.floor((i / n) * b.length))]!) : b
  return chain(bones, out, o)
}

export const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / (k || 1e-9)
  return Math.min(a, b) - h * h * k * 0.25
}

export function fieldOf(part: Part): Field {
  const add = part.prims.filter((p) => !p.sub), sub = part.prims.filter((p) => p.sub)
  return (x, y, z) => {
    let d = 1e9
    for (const p of add) d = smin(d, p.f(x, y, z), p.k ?? part.k)
    if (part.disp) d += part.disp(x, y, z)
    for (const p of sub) d = -smin(-d, p.f(x, y, z), p.k ?? part.k)
    return d
  }
}

type Raw = { pos: number[]; nor: number[]; col: number[]; mat: number[]; si: number[]; sw: number[]; idx: number[] }

function net(part: Part, field: Field, occ: Field, aoR: number, out: Raw): void {
  const c = part.cell
  const lo: V = [1e9, 1e9, 1e9], hi: V = [-1e9, -1e9, -1e9]
  for (const p of part.prims) {
    if (p.sub) continue
    for (let i = 0; i < 3; i++) {
      lo[i] = Math.min(lo[i]!, p.lo[i]!)
      hi[i] = Math.max(hi[i]!, p.hi[i]!)
    }
  }
  const pad = c * 2 + (part.disp ? 0.04 : 0) + part.k * 0.3
  for (let i = 0; i < 3; i++) { lo[i]! -= pad; hi[i]! += pad }
  const nx = Math.ceil((hi[0] - lo[0]) / c) + 1, ny = Math.ceil((hi[1] - lo[1]) / c) + 1, nz = Math.ceil((hi[2] - lo[2]) / c) + 1
  const g = new Float32Array(nx * ny * nz)
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k)
  const S = 4
  for (let k = 0; k < nz; k += S) for (let j = 0; j < ny; j += S) for (let i = 0; i < nx; i += S) {
    const m = field(lo[0] + (i + 1.5) * c, lo[1] + (j + 1.5) * c, lo[2] + (k + 1.5) * c)
    const far = Math.abs(m) > c * 7.5
    for (let kk = k; kk < Math.min(nz, k + S); kk++) for (let jj = j; jj < Math.min(ny, j + S); jj++) for (let ii = i; ii < Math.min(nx, i + S); ii++)
      g[at(ii, jj, kk)] = far ? m : field(lo[0] + ii * c, lo[1] + jj * c, lo[2] + kk * c)
  }
  const vid = new Int32Array(nx * ny * nz).fill(-1)
  const base = out.pos.length / 3
  let count = 0
  const add = part.prims.filter((p) => !p.sub)
  const e = c * 0.35
  const n: V = [0, 0, 0]
  const grad = (x: number, y: number, z: number) => {
    n[0] = field(x + e, y, z) - field(x - e, y, z)
    n[1] = field(x, y + e, z) - field(x, y - e, z)
    n[2] = field(x, y, z + e) - field(x, y, z - e)
    const l = Math.hypot(...n) || 1
    n[0] /= l; n[1] /= l; n[2] /= l
    return l / (2 * e)
  }
  const soft = part.soft ?? 0.04
  const col = new THREE.Color()
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0, sx = 0, sy = 0, sz = 0, m = 0
    for (let q = 0; q < 8; q++) if (g[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]! < 0) mask |= 1 << q
    if (mask === 0 || mask === 255) continue
    for (let q = 0; q < 8; q++) for (const bit of [1, 2, 4]) {
      if (q & bit) continue
      const r = q | bit
      if (((mask >> q) & 1) === ((mask >> r) & 1)) continue
      const a = g[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]!, b = g[at(i + (r & 1), j + ((r >> 1) & 1), k + (r >> 2))]!
      const t = a / (a - b)
      sx += (q & 1) + (bit === 1 ? t : 0); sy += ((q >> 1) & 1) + (bit === 2 ? t : 0); sz += (q >> 2) + (bit === 4 ? t : 0)
      m++
    }
    let x = lo[0] + (i + sx / m) * c, y = lo[1] + (j + sy / m) * c, z = lo[2] + (k + sz / m) * c
    for (let it = 0; it < 2; it++) {
      const s = Math.max(0.5, grad(x, y, z))
      const d = Math.max(-c, Math.min(c, field(x, y, z) / s))
      x -= n[0] * d; y -= n[1] * d; z -= n[2] * d
    }
    grad(x, y, z)
    vid[at(i, j, k)] = base + count++
    out.pos.push(x, y, z)
    out.nor.push(n[0], n[1], n[2])
    let ao = 0
    for (const [h, w] of [[0.18, 0.5], [0.45, 0.3], [1, 0.2]] as const) {
      const r = h * aoR
      ao += w * Math.min(1, Math.max(0, (r - occ(x + n[0] * r, y + n[1] * r, z + n[2] * r)) / r))
    }
    ao = 1 - 0.85 * ao
    if (typeof part.color === 'number') col.set(part.color)
    else col.copy(part.color(x, y, z, n))
    const soft1 = part.sss ?? 0
    out.col.push(col.r * ao ** (0.85 - 0.55 * soft1), col.g * ao ** (1.15 - 0.1 * soft1), col.b * ao ** 1.1)
    out.mat.push(part.rough ?? 0.45, part.metal ?? 0, part.sss ?? 0, part.clear ?? 0)
    const w = new Map<number, number>()
    if (part.weights) for (const [b, v] of part.weights(x, y, z)) w.set(b, v)
    else {
      let min = 1e9
      const ds = add.map((p) => { const d = p.f(x, y, z); if (d < min) min = d; return d })
      ds.forEach((d, q) => { const v = Math.exp(-(d - min) / soft); if (v > 0.02) w.set(add[q]!.b, Math.max(w.get(add[q]!.b) ?? 0, v)) })
    }
    const top = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4)
    const tot = top.reduce((a, b) => a + b[1], 0) || 1
    for (let q = 0; q < 4; q++) { out.si.push(top[q]?.[0] ?? 0); out.sw.push((top[q]?.[1] ?? 0) / tot) }
  }
  const quad = (a: number, b: number, cc: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || cc < 0 || d < 0) return
    if (flip) out.idx.push(a, cc, b, a, d, cc)
    else out.idx.push(a, b, cc, a, cc, d)
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = g[at(i, j, k)]! < 0
    if (a !== g[at(i + 1, j, k)]! < 0) quad(vid[at(i, j - 1, k - 1)]!, vid[at(i, j, k - 1)]!, vid[at(i, j, k)]!, vid[at(i, j - 1, k)]!, !a)
    if (a !== g[at(i, j + 1, k)]! < 0) quad(vid[at(i - 1, j, k - 1)]!, vid[at(i - 1, j, k)]!, vid[at(i, j, k)]!, vid[at(i, j, k - 1)]!, !a)
    if (a !== g[at(i, j, k + 1)]! < 0) quad(vid[at(i - 1, j - 1, k)]!, vid[at(i, j - 1, k)]!, vid[at(i, j, k)]!, vid[at(i - 1, j, k)]!, !a)
  }
}

/** Mesh parts into one geometry. `occluders` are more parts that darken these without being drawn. */
export function sculpt(parts: Part[], o: { ao?: number; occluders?: Part[]; lod?: number } = {}): THREE.BufferGeometry {
  if (o.lod) parts = parts.map((p) => ({ ...p, cell: p.cell * o.lod! }))
  const raw: Raw = { pos: [], nor: [], col: [], mat: [], si: [], sw: [], idx: [] }
  const all = [...parts, ...(o.occluders ?? [])].map((p) => {
    const f = fieldOf(p)
    const lo: V = [1e9, 1e9, 1e9], hi: V = [-1e9, -1e9, -1e9]
    for (const q of p.prims) if (!q.sub) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i]!, q.lo[i]!); hi[i] = Math.max(hi[i]!, q.hi[i]!) }
    return { f, lo, hi }
  })
  const occ: Field = (x, y, z) => {
    let d = 1e9
    for (const p of all) {
      const bx = Math.max(p.lo[0] - x, x - p.hi[0], 0), by = Math.max(p.lo[1] - y, y - p.hi[1], 0), bz = Math.max(p.lo[2] - z, z - p.hi[2], 0)
      if (Math.hypot(bx, by, bz) > d) continue
      d = Math.min(d, p.f(x, y, z))
    }
    return d
  }
  parts.forEach((p, i) => net(p, all[i]!.f, occ, o.ao ?? 0.35, raw))
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(raw.pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(raw.nor, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(raw.col, 3))
  g.setAttribute('aMat', new THREE.Float32BufferAttribute(raw.mat, 4))
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(raw.si, 4))
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(raw.sw, 4))
  g.setIndex(raw.idx)
  return g
}

/** The front surface z at each (x, y) of a field, sampled to a grid for quick lookups. */
export function heightmap(f: Field, x0: number, x1: number, y0: number, y1: number, zMax: number, n = 56) {
  const g = new Float32Array((n + 1) * (n + 1))
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * j) / n
    let z = zMax
    for (let s = 0; s < 60 && z > 0; s++) { const d = f(x, y, z); if (d < 0.0008) break; z -= d * 0.8 }
    g[i + (n + 1) * j] = Math.max(0, z)
  }
  return (x: number, y: number) => {
    const u = Math.min(n - 0.001, Math.max(0, ((x - x0) / (x1 - x0)) * n)), v = Math.min(n - 0.001, Math.max(0, ((y - y0) / (y1 - y0)) * n))
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, w = n + 1
    return (g[i + w * j]! * (1 - a) + g[i + 1 + w * j]! * a) * (1 - b) + (g[i + w * (j + 1)]! * (1 - a) + g[i + 1 + w * (j + 1)]! * a) * b
  }
}

const A = new THREE.Color(), B = new THREE.Color()
/** Mix two hex colours in linear light. The result is shared: use it at once. */
export const mixc = (a: number, b: number, t: number) => A.set(a).lerp(B.set(b), Math.min(1, Math.max(0, t)))
export const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

export type Sheet = {
  /** u in [-1, 1] across, v in [0, 1] along. */
  at: (u: number, v: number) => V
  nu: number; nv: number
  thick: number
  out: (u: number, v: number) => THREE.Color
  in: (u: number, v: number) => THREE.Color
  bone: number
  rough?: number; sss?: number; clear?: number
}

/** A thin bent sheet with two sides and a rolled edge: leaves, capes, ribbons. */
export function sheet(s: Sheet): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], mat: number[] = [], si: number[] = [], sw: number[] = [], idx: number[] = []
  const W = s.nu + 1, H = s.nv + 1
  const P = (i: number, j: number) => new THREE.Vector3(...s.at(-1 + (2 * i) / s.nu, j / s.nv))
  const N = (i: number, j: number) => {
    const u = -1 + (2 * i) / s.nu, v = j / s.nv, e = 1e-3
    const a = new THREE.Vector3(...s.at(u + e, v)).sub(new THREE.Vector3(...s.at(u - e, v))), b = new THREE.Vector3(...s.at(u, v + e)).sub(new THREE.Vector3(...s.at(u, v - e)))
    const n = a.cross(b)
    return n.lengthSq() < 1e-16 ? new THREE.Vector3(0, 0, 1) : n.normalize()
  }
  for (const f of [1, -1]) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const edge = Math.min(i, s.nu - i, j, s.nv - j) === 0 ? 0 : 1
    const p = P(i, j).addScaledVector(N(i, j), (f * edge * s.thick) / 2)
    pos.push(p.x, p.y, p.z)
    const c = (f > 0 ? s.out : s.in)(-1 + (2 * i) / s.nu, j / s.nv)
    col.push(c.r, c.g, c.b); mat.push(s.rough ?? 0.45, 0, s.sss ?? 0, s.clear ?? 0); si.push(s.bone, 0, 0, 0); sw.push(1, 0, 0, 0)
  }
  for (let q = 0; q < 2; q++) for (let j = 0; j < s.nv; j++) for (let i = 0; i < s.nu; i++) {
    const a = q * W * H + j * W + i, b = a + 1, c = a + W, d = c + 1
    if (q === 0) idx.push(a, b, d, a, d, c); else idx.push(a, d, b, a, c, d)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setAttribute('aMat', new THREE.Float32BufferAttribute(mat, 4))
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4))
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export function merge(...gs: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(gs)
  if (!g) throw new Error('cannot merge')
  return g
}
