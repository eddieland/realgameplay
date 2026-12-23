// The town of Nod: houses in nightcaps, moon lamps, puffball trees, a lane of vinyl tiles up to a
// pillow fort. One stretch of street that repeats, near and far, and a backdrop that follows.

import * as THREE from 'three'

import { rng } from '../../games/rng.ts'
import type { Bundle } from '../format.ts'
import { STRETCH } from '../world.ts'
import { bands, merge, put, rbox, skin, sweep, turn, type Place } from './geo.ts'
import { ball, blend, both, CANDY, fade, GOLD, LACQUER, MATTE, sculpt, VINYL, type Sdf, type V3 } from './sdf.ts'
import { thin } from './thin.ts'

const { PI, sin, cos, max } = Math

function nightcap(r: number, h: number, lean: number, a: string, b: string): THREE.BufferGeometry {
  const curve: V3[] = [[0, 0, 0], [lean * 0.05, h * 0.45, 0], [lean * 0.4, h * 0.85, 0], [lean * 0.95, h * 0.82, 0.05], [lean * 1.2, h * 0.5, 0.1]]
  const g = bands(sweep(curve, (u) => r * (1 - 0.88 * u ** 0.75), 0, VINYL, 24, 12), 12, 4, a, b)
  return merge(g, skin(new THREE.TorusGeometry(r * 0.97, r * 0.17, 8, 26).rotateX(PI / 2), '#fff7ff', VINYL), skin(new THREE.SphereGeometry(r * 0.24, 14, 10).translate(...curve.at(-1)!), '#fff7ff', VINYL))
}

function house(wall: string, wallB: string, capA: string, capB: string, h: number, lean: number): THREE.BufferGeometry {
  const win = (x: number, y: number): THREE.BufferGeometry => merge(
    put(rbox(0.92, 1.02, 0.2, 0.1, '#ffffff', LACQUER, 1), { p: [x, y, 1.52] }),
    put(rbox(0.68, 0.78, 0.2, 0.09, fade('#ffb03a', '#fff2a0', y - 0.4, y + 0.4), [0.2, 0, 0.3, 0.45], 2), { p: [x, y, 1.56] }),
    put(rbox(0.08, 0.8, 0.1, 0.03, '#ffffff', LACQUER, 1), { p: [x, y, 1.66] }),
    put(rbox(1.05, 0.16, 0.36, 0.07, capA, LACQUER, 2), { p: [x, y - 0.56, 1.6] }),
  )
  return merge(
    put(rbox(3.1, h, 3, 0.42, fade(wallB, wall, 0, h), LACQUER, 3), { p: [0, h / 2, 0] }),
    put(nightcap(1.78, 3.4, lean, capA, capB), { p: [0, h - 0.05, 0] }),
    win(-0.72, h - 1.05), win(0.72, h - 1.05),
    put(rbox(0.95, 1.6, 0.3, 0.3, fade('#ff2f78', '#ff7ab0', 0, 1.6), LACQUER, 3), { p: [0, 0.72, 1.46] }),
    skin(new THREE.SphereGeometry(0.08, 10, 8).translate(0.28, 0.75, 1.66), '#ffd23f', GOLD),
  )
}

function tree(seed: number, a: string, b: string): THREE.BufferGeometry {
  const r = rng(seed)
  const f: Sdf[] = [ball([0, 2.2, 0], 0.95)]
  for (let i = 0; i < 8; i++) { const t = i * 2.4; f.push(ball([cos(t) * 0.75, 1.9 + r() * 1.0, sin(t) * 0.75], 0.5 + r() * 0.25)) }
  return merge(
    sculpt(blend(0.14, ...f), [-1.8, 0.6, -1.8], [1.8, 3.8, 1.8], { cell: 0.215, paint: fade(b, a, 1.1, 3.1), mat: LACQUER, ao: 0.5 }),
    sweep([[0, -0.1, 0], [0.05, 0.6, 0], [0, 1.6, 0]], (u) => 0.24 - 0.08 * u, fade('#8a3a6e', '#d9739a', 0, 1.4), LACQUER, 6, 10),
  )
}

function bush(a: string, b: string): THREE.BufferGeometry {
  return sculpt(both(0.05, blend(0.12, ball([0, 0.35, 0], 0.55), ball([0.55, 0.25, 0.1], 0.42), ball([-0.55, 0.28, -0.05], 0.45), ball([0.15, 0.3, 0.4], 0.38)), (_x, y) => -0.1 - y), [-1.1, -0.2, -0.8], [1.1, 1, 0.9], { cell: 0.175, paint: fade(b, a, -0.1, 0.8), mat: LACQUER, ao: 0.35 })
}

function lamp(s: number): THREE.BufferGeometry {
  const moon = new THREE.Shape()
  moon.absarc(0, 0, 0.42, PI * 0.35, PI * 1.65, false)
  moon.absarc(0.2, 0, 0.33, PI * 1.5, PI * 0.5, true)
  const g = new THREE.ExtrudeGeometry(moon, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.06, bevelSegments: 3, curveSegments: 14 })
  return merge(
    turn([[0.3, 0], [0.28, 0.12], [0.12, 0.2], [0.075, 0.4], [0.07, 2.6]], fade('#4a1ec9', '#8a4dff', 0, 2.6), LACQUER, 14, 2),
    sweep([[0, 2.5, 0], [0, 3.1, 0], [-s * 0.3, 3.45, 0], [-s * 0.75, 3.4, 0], [-s * 0.85, 3.1, 0]], () => 0.07, '#8a4dff', LACQUER, 18, 8),
    put(skin(g, '#ffe36a', [0.3, 0, 0.3, 0.75]), { p: [-s * 0.85, 2.6, -0.06], r: [0, s > 0 ? 0 : PI, 0.3] }),
  )
}

function cloud(seed: number): THREE.BufferGeometry {
  const r = rng(seed)
  const f: Sdf[] = []
  for (let i = 0; i < 7; i++) f.push(ball([(i - 3) * 0.75, (1 - Math.abs(i - 3) / 3.4) * 0.8 * (0.6 + r() * 0.5), (r() - 0.5) * 0.6], 0.62 + 0.45 * (1 - Math.abs(i - 3) / 3.2)))
  return sculpt(blend(0.25, ...f), [-3.6, -1.4, -1.8], [3.6, 2.8, 1.8], { cell: 0.24, paint: fade('#ffa6cf', '#ffffff', -0.8, 0.5), mat: [0.8, 0, 0.5, 0.18], ao: 0.5 })
}

function fort(): THREE.BufferGeometry {
  // Stacked pillows with nightcap towers and a crescent on top.
  const pillow = (w: number, h: number, d: number, a: string, b: string): THREE.BufferGeometry =>
    sculpt((x, y, z) => { const u = Math.min(1, Math.abs(x) / w), v = Math.min(1, Math.abs(z) / d); const t = h * (1 - 0.55 * u ** 3) * (1 - 0.55 * v ** 3); const q = max(Math.abs(x) - w, Math.abs(z) - d); return Math.hypot(max(q + 0.4, 0), max(Math.abs(y) - t + 0.4, 0)) + Math.min(0, max(q + 0.4, Math.abs(y) - t + 0.4)) - 0.4 }, [-w - 0.5, -h - 0.4, -d - 0.5], [w + 0.5, h + 0.4, d + 0.5], { cell: 0.42, paint: fade(b, a, -h, h), mat: VINYL, ao: 0.6 })
  const tower = (x: number, z: number, h: number, lean: number): THREE.BufferGeometry[] => {
    const out: THREE.BufferGeometry[] = []
    const cols: [string, string][] = [['#ff9ad8', '#d83aa8'], ['#b98aff', '#6a2ae0'], ['#8ad8ff', '#2a86ff']]
    for (let i = 0; i < h; i++) { const c = cols[i % 3]!; out.push(put(turn([[0, -0.75], [1.5, -0.7], [2.0, -0.3], [2.05, 0.2], [1.6, 0.7], [0, 0.78]], fade(c[1], c[0], -0.7, 0.7), VINYL, 20, 2), { p: [x, 0.7 + i * 1.45, z] })) }
    out.push(put(nightcap(1.75, 4, lean, '#5b22e0', '#ffe04a'), { p: [x, h * 1.45 + 0.1, z] }))
    return out
  }
  return merge(
    put(pillow(8, 1.7, 4, '#ff8ac8', '#c81e96'), { p: [0, 1.6, 0] }), put(pillow(6.6, 1.6, 3.4, '#a87aff', '#5a1fd0'), { p: [0.4, 4.6, 0], r: [0, 0, 0.04] }), put(pillow(5, 1.5, 3, '#7ad0ff', '#1f6cf0'), { p: [-0.3, 7.4, 0], r: [0, 0, -0.05] }),
    ...tower(-7.5, 1, 6, -2.6), ...tower(7.5, 1, 7, 2.6), put(nightcap(3.4, 7, 4, '#ff2f78', '#fff0c0'), { p: [0, 8.7, 0] }),
  )
}

const tmp = new THREE.Color()

/** Things to trip over: what stops the front of the picture from being bare. */
function lolly(a: string, b: string): THREE.BufferGeometry {
  const disc = turn([[0, -0.09], [0.3, -0.09], [0.38, -0.05], [0.4, 0], [0.38, 0.05], [0.3, 0.09], [0, 0.09]], (p, _n, o) => o.set(sin(Math.atan2(p.z, p.x) * 3 + Math.hypot(p.x, p.z) * 16) > 0 ? a : b), LACQUER, 30, 2)
  return merge(put(disc, { p: [0, 1.25, 0], r: [PI / 2, 0, 0] }), sweep([[0, -0.1, 0], [0, 0.5, 0], [0, 0.95, 0]], () => 0.045, '#ffffff', LACQUER, 3, 8))
}
function daisy(a: string): THREE.BufferGeometry {
  const petals = Array.from({ length: 6 }, (_, i) => skin(new THREE.SphereGeometry(0.1, 7, 5).scale(1, 0.45, 0.7).translate(0.13, 0, 0).rotateY((i / 6) * PI * 2), a, LACQUER))
  return put(merge(...petals, skin(new THREE.SphereGeometry(0.08, 8, 6).translate(0, 0.03, 0), '#ffd23f', LACQUER)), { p: [0, 0.2, 0], r: [0.5, 0, 0] })
}
function blocks(): THREE.BufferGeometry {
  return merge(put(rbox(0.62, 0.62, 0.62, 0.1, fade('#ff2f78', '#ff8ab8', -0.3, 0.3), LACQUER, 2), { p: [0, 0.31, 0], r: [0, 0.3, 0] }), put(rbox(0.56, 0.56, 0.56, 0.1, fade('#1f7bff', '#6fe9ff', -0.3, 0.3), LACQUER, 2), { p: [0.66, 0.28, 0.12], r: [0, -0.4, 0] }), put(rbox(0.5, 0.5, 0.5, 0.09, fade('#ff9d00', '#ffe23d', -0.3, 0.3), LACQUER, 2), { p: [0.32, 0.86, 0.06], r: [0, 0.8, 0] }))
}

/** One stretch: z from 0 to -STRETCH, the lane's top at y = 0. */
function stretch(): { street: THREE.BufferGeometry; treats: THREE.BufferGeometry } {
  const parts: THREE.BufferGeometry[] = []
  // Small round things: thinned with the rest they come out as shards.
  const treats: THREE.BufferGeometry[] = []
  const add = (g: THREE.BufferGeometry, o: Place): void => void parts.push(put(g, o))
  const tile = (a: string, b: string): THREE.BufferGeometry => rbox(7.1, 0.5, 2.32, 0.12, (p, _n, o) => void o.set(a).lerp(tmp.set(b), 0.5 + 0.5 * cos(p.x * 0.7)), [0.24, 0, 0.6, 0], 1)
  const tiles = [tile('#b78cff', '#e3b8ff'), tile('#8a66ff', '#c08cff')]
  const kerb = (a: string, b: string): THREE.BufferGeometry => rbox(0.72, 0.72, 2.3, 0.27, fade(b, a, -0.3, 0.3), LACQUER, 2)
  const kerbs = [kerb('#ff5f9e', '#e0125e'), kerb('#ffffff', '#ffd6ee')]
  const chev = merge(put(rbox(1.0, 0.1, 0.3, 0.045, '#fff2a8', VINYL, 1), { p: [-0.32, 0, 0], r: [0, 0.75, 0] }), put(rbox(1.0, 0.1, 0.3, 0.045, '#fff2a8', VINYL, 1), { p: [0.32, 0, 0], r: [0, -0.75, 0] }))
  const stud = turn([[0.13, 0], [0.12, 0.05], [0.07, 0.075], [0, 0.08]], '#ffd23f', GOLD, 10, 1)
  const dot = turn([[0.42, 0], [0.38, 0.035], [0, 0.04]], '#ffc6ec', VINYL, 20, 1)
  const n = Math.round(STRETCH / 2.4)
  for (let i = 0; i < n; i++) {
    const z = -1.2 - i * 2.4
    add(tiles[i % 2]!, { p: [0, -0.25, z] })
    for (const s of [1, -1]) {
      add(kerbs[(i + (s > 0 ? 1 : 0)) % 2]!, { p: [s * 3.95, 0.02, z] })
      treats.push(put(stud, { p: [s * 3.2, 0, z + 0.85] }))
    }
    if (i % 3 === 1) add(chev, { p: [0, 0, z] })
    else if (i % 3 === 2) for (const s of [1, -1]) treats.push(put(dot, { p: [s * 1.9, -0.005, z], s: i % 2 ? 1 : 0.7 }))
  }
  // The lawn, striped like mown grass, and the shade under whatever stands on it.
  const lawn = new THREE.PlaneGeometry(170, STRETCH, 2, 30).rotateX(-PI / 2).translate(0, -0.42, -STRETCH / 2)
  parts.push(skin(lawn, (p, _n, o) => void o.set('#2fc98a').lerp(tmp.set('#8cee6a'), 0.5 + 0.5 * sin((p.z / STRETCH) * PI * 10)), [0.8, 0, 0.2, 0]))
  const shadow = (x: number, z: number, r: number): void => void parts.push(skin(new THREE.CircleGeometry(r, 18).rotateX(-PI / 2).translate(x, -0.405, z), '#1c9c7a', MATTE))

  const looks: [string, string, string, string][] = [['#ffe07a', '#ff9d3a', '#ff2f78', '#fff3e0'], ['#7fe6ff', '#2a8cff', '#ffcf1f', '#fff8e0'], ['#ffa6cf', '#ff4f9a', '#5b22e0', '#c9a0ff'], ['#9ff5c0', '#1fbf96', '#ff6a2a', '#fff0d8']]
  const homes = looks.map((l, i) => thin(house(...l, 3.1 + (i % 2) * 0.9, i % 2 ? 1.9 : -1.9), 800, 0.06))
  const trees = [tree(3, '#8cf06a', '#0f9f7c'), tree(8, '#5fe8b0', '#0a86a0'), tree(11, '#ffd05a', '#ff6a5a')].map((g) => thin(g, 420, 0.08))
  const bushes = [bush('#7bea6e', '#0a9a78'), bush('#ff9ad0', '#d42a8c')].map((g) => thin(g, 150, 0.06))
  const lamps = [lamp(1), lamp(-1)].map((g) => thin(g, 420, 0.03))
  const sweets = [lolly('#ff2f78', '#ffffff'), lolly('#25c8ff', '#fff27a')].map((g) => thin(g, 420, 0.004))
  const flowers = [daisy('#ffffff'), daisy('#ff9ad0'), daisy('#8ad8ff')].map((g) => thin(g, 130, 0.02))
  const toys = thin(blocks(), 420, 0.02)
  const r = rng(7)
  const step = STRETCH / 4
  for (let i = 0; i < 4; i++) for (const s of [1, -1]) {
    const z = -2.5 - i * step - (s > 0 ? 3 : 0), k = s > 0 ? 1 : 0
    const hx = s * (8.6 + (i % 2)), tx = s * (6.6 + ((i * 7) % 3) * 0.5)
    add(homes[(i * 3 + k) % 4]!, { p: [hx, -0.4, z], r: [0, -s * (PI / 2 - 0.45), 0], s: 1.12 })
    shadow(hx, z, 2.6)
    add(trees[(i + k) % 3]!, { p: [tx, -0.4, z - 4.2], r: [0, i * 1.3, 0], s: 0.95 + (i % 3) * 0.12 })
    shadow(tx, z - 4.2, 1.25)
    add(trees[(i + 2) % 3]!, { p: [s * 13.5, -0.4, z - 2], r: [0, i, 0], s: 1.7 })
    for (let q = 0; q < 3; q++) add(bushes[(i + q) % 4 === 0 ? 1 : 0]!, { p: [s * (5.5 + (q % 2) * 0.35), -0.42, z - q * 2.9 + 1.4], r: [0, q * 2 + i, 0], s: 0.85 + 0.2 * (q % 2) })
    if (i % 2 === 0) add(lamps[s > 0 ? 0 : 1]!, { p: [s * 4.75, -0.3, z - 6.6] })
    else add(toys, { p: [s * 4.9, -0.4, z - 6.3], r: [0, i + s, 0], s: 0.95 })
    for (let q = 0; q < 2; q++) treats.push(put(sweets[(i + q + k) % 2]!, { p: [s * (4.62 + 0.1 * q), -0.4, z - 1.2 - q * 3.6], r: [0, s * -0.35, 0.1 * (q ? 1 : -1)], s: 0.9 + r() * 0.35 }))
    for (let q = 0; q < 7; q++) add(flowers[Math.floor(r() * 3)]!, { p: [s * (4.55 + r() * 1.4), -0.4, z - r() * step], r: [0, r() * 6, 0], s: 0.8 + r() * 0.7 })
  }
  // Bunting over the lane.
  for (const z of [-9, -9 - STRETCH / 2]) {
    // High enough that it never hangs across a face at the end of the lane.
    const sag = (u: number): V3 => [(u - 0.5) * 13, 8.9 - 0.9 * sin(u * PI), z]
    parts.push(sweep([0, 0.25, 0.5, 0.75, 1].map(sag), () => 0.045, '#fff', VINYL, 12, 5))
    for (let i = 1; i < 12; i++) parts.push(put(turn([[0, -0.62], [0.1, -0.4], [0.27, -0.08], [0.24, 0], [0, 0.01]], CANDY[i % 4]!, LACQUER, 8, 1), { p: sag(i / 12), s: [1, 1, 0.35] }))
  }
  return { street: merge(...parts), treats: thin(merge(...treats), 5200, 0.02) }
}

/** Sprinkles: the lane is a cake, and an empty foreground is a dull one. Too small to be thinned. */
function sprinkles(): THREE.BufferGeometry {
  const r = rng(12)
  return merge(...Array.from({ length: 60 }, (_, i) => put(skin(new THREE.CapsuleGeometry(0.04, 0.13, 1, 6), CANDY[i % 6]!, LACQUER), { p: [(r() - 0.5) * 6.6, 0.03, -r() * STRETCH], r: [PI / 2, 0, r() * PI], s: 0.8 + r() * 0.6 })))
}

/** What the lane runs to, laid out around a camera at the origin looking along -z. */
function backdrop(): THREE.BufferGeometry {
  const parts = [put(fort(), { p: [0, -0.5, -98], s: 1.5 })]
  const hill = (x: number, z: number, r: number, a: string, b: string): void => void parts.push(skin(new THREE.SphereGeometry(r, 30, 14, 0, PI * 2, 0, PI / 2).scale(1, 0.5, 0.6).translate(x, -1.2, z), fade(b, a, -1, r * 0.5), MATTE))
  hill(-30, -94, 22, '#6fe0a8', '#1a9a90')
  hill(32, -98, 26, '#5fd0c8', '#1a7ab0')
  hill(-52, -116, 40, '#8ab4ff', '#6a6ae8')
  hill(56, -121, 42, '#a0a8ff', '#8a5fe0')
  for (const [i, [x, y, z, s]] of ([[-17, 17, -68, 2.4], [15, 24, -81, 3], [-26, 31, -101, 4], [30, 14, -94, 2.6], [4, 38, -116, 4.4], [-9, 26, -126, 3.4]] as const).entries()) parts.push(put(cloud(i + 2), { p: [x, y, z], s }))
  return merge(...parts)
}

export function town(): Bundle {
  const { street, treats } = stretch()
  return { nodes: { near: thin(merge(thin(street, 14000, 0.14), treats, sprinkles())), far: thin(merge(street, treats), 5000, 0.9), back: thin(backdrop(), 7000, 0.9) }, grids: {} }
}
