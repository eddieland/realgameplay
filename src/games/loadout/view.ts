// Loadout Lane on a canvas: the road in perspective, seen from just behind and above the runner.
// It reads like a toy 3D render in the family look: solid boxes with a lit top, a shaded side and
// the thick dark outline, a runner seen from behind with the gun up, tracers and a muzzle flash,
// trees and clouds, and the far end fading into the sky. It only reads the run; what moves for
// show (chunks, sparks, rings, floating numbers, the shake, the lean) lives here and is driven by
// the run's events.

import { EDGE, GUN_W, PLAYER_W, progress, roadEnd, type Run, type RunEvent, upgradeCost, weapon } from './sim.ts'

const INK = '#1b1530'
const HAZE = '#c8ecff'
const FONT = "'Lilita One', system-ui, sans-serif"
const CAM_BACK = 4 // camera distance behind the runner
const FAR = 70
const BLOCK_H = 0.55
const BLOCK_DEEP = 0.3
const CURB = 0.05 // the kerb's height
const SHOT_Y = 0.43 // the height bullets fly at: the gun's
const GUN_X = 0.13 // where the runner holds the gun, right of the middle
const BLOCK_COLORS = ['#ff4d5e', '#a05cff', '#3aa0ff', '#ff8a2a']
const LADDER_COLORS = ['#36d96b', '#7ad94a', '#c8dc3c', '#ffd23f', '#ffa53a', '#ff7a3a', '#ff4d5e', '#ff5fc8', '#a05cff']
const CONFETTI = ['#ffd23f', '#ff4d5e', '#36d96b', '#3aa0ff', '#ff5fc8', '#fff']
const SKIN = '#ffcf9e'
const HAIR = '#5a3a22'
const SHIRT = '#3aa0ff'
const PANTS = '#2a3b8f'
const SHOE = '#2b2540'

/** Clouds: where each sits across the sky (x), how high (0 top, 1 the horizon), size, drift. */
const CLOUDS = [
  { x: 0.05, y: 0.42, s: 1, v: 1 },
  { x: 0.42, y: 0.22, s: 0.8, v: 0.7 },
  { x: 0.7, y: 0.55, s: 1.25, v: 1.2 },
  { x: 1.05, y: 0.33, s: 0.9, v: 0.9 },
  { x: 1.3, y: 0.62, s: 0.7, v: 1.4 },
]

type V2 = [number, number]
type V3 = [number, number, number]
type Fill = string | CanvasGradient
type Prop = 'tree' | 'pine' | 'bush' | 'rock'

/** A picture drawn once. It starts as its canvas and becomes a bitmap once the browser has made
 * one, which is much quicker to draw. */
interface Pic {
  img: CanvasImageSource
}

function pic(canvas: HTMLCanvasElement): Pic {
  const p: Pic = { img: canvas }
  if (typeof createImageBitmap === 'function') {
    createImageBitmap(canvas).then(
      (bmp) => (p.img = bmp),
      () => {},
    )
  }
  return p
}

// Scenery pictures, in three sizes: small ones for the many far off, already in the haze (a few
// steps of it), a middle one, and a large one for the few up close. Each is so many pixels to a
// unit of a prop's size; the picture is 1.625 units wide, 1.8125 tall, with the foot 1.59 down.
const SPRITE_U = [64, 128, 280] as const
const HAZE_STEPS = 8
const SPRITE_W = 1.625
const SPRITE_H = 1.8125
const SPRITE_FOOT = 1.59375

interface Chunk {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  rot: number
  vr: number
  color: string
  size: number
  life: number
}

interface Spark {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  life: number
  color: string
}

interface Ring {
  x: number
  z: number
  age: number
  color: string
  size: number
}

interface Float {
  text: string
  x: number
  z: number
  age: number
  color: string
}

export interface View {
  resize(cssWidth: number, cssHeight: number): void
  events(run: Run, events: RunEvent[]): void
  draw(run: Run, dt: number): void
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** A fixed pseudo-random number in [0, 1) for each n: the scenery is the same every run. */
function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

export function makeView(canvas: HTMLCanvasElement): View {
  let g = canvas.getContext('2d')!
  let w = 1
  let h = 1
  let dpr = 1
  let clock = 0
  let shake = 0
  let lastShot = -1
  let equipped = -1
  let prevX = 0
  let lean = 0
  const flashes = new Map<number, number>()
  const chunks: Chunk[] = []
  const sparks: Spark[] = []
  const rings: Ring[] = []
  const floats: Float[] = []

  // The camera, set each frame.
  let f = 1
  let horizon = 0
  let camUp = 2 // camera height, set from the stage's shape; the road is 2 wide
  let camZ = 0
  let camX = 0

  /** Screen point of a world point, and the scale there (pixels per world unit). */
  function P(x: number, y: number, z: number): V3 {
    const dz = Math.max(0.05, z - camZ)
    const s = f / dz
    return [w / 2 + (x - camX) * s, horizon + (camUp - y) * s, s]
  }

  const lw = (s: number) => clamp(s * 0.03, 1 * dpr, 3.5 * dpr)

  /** How far into the haze a point at z is, 0 to about 0.85. */
  const fogAt = (z: number) => clamp((z - camZ - 16) / (FAR - 16), 0, 1) ** 1.3 * 0.85
  const fog = (color: string, z: number) => mix(color, HAZE, fogAt(z))
  /** A fill for something on the ground that runs far off: the colour, into the haze up the screen. */
  function fogFill(color: string): CanvasGradient {
    const [, clear] = P(0, 0, camZ + 16)
    const grad = g.createLinearGradient(0, horizon, 0, clear)
    for (const dz of [FAR, 55, 42, 32, 24, 16]) {
      const [, y] = P(0, 0, camZ + dz)
      grad.addColorStop(clamp((y - horizon) / (clear - horizon), 0, 1), mix(color, HAZE, fogAt(camZ + dz)))
    }
    return grad
  }

  function poly(points: V2[], fill: Fill, line = 0): void {
    g.beginPath()
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    g.closePath()
    g.fillStyle = fill
    g.fill()
    if (line) {
      g.lineWidth = line
      g.strokeStyle = INK
      g.lineJoin = 'round'
      g.stroke()
    }
  }

  /** A face given by world points. */
  function face(points: V3[], fill: Fill, line = 0): void {
    poly(
      points.map(([x, y, z]) => {
        const p = P(x, y, z)
        return [p[0], p[1]]
      }),
      fill,
      line,
    )
  }

  /** A flat quad on the ground (or at height y) between z0 and z1, x0 to x1. */
  function groundQuad(x0: number, x1: number, z0: number, z1: number, fill: Fill, y = 0): void {
    face(
      [
        [x0, y, z0],
        [x1, y, z0],
        [x1, y, z1],
        [x0, y, z1],
      ],
      fill,
    )
  }

  /** A solid box: the sides the camera can see, the lit top, then the front. Returns the front
   * face's screen rectangle. */
  function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string, line: number, front?: Fill) {
    if (camX < x0) face([[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], shade(color, -0.3), line)
    if (camX > x1) face([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], shade(color, -0.3), line)
    if (camUp > y1) face([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], shade(color, 0.32), line)
    const [lx, by] = P(x0, y0, z0)
    const [rx, ty] = P(x1, y1, z0)
    poly(
      [
        [lx, ty],
        [rx, ty],
        [rx, by],
        [lx, by],
      ],
      front ?? color,
      line,
    )
    return { lx, rx, ty, by }
  }

  /** A soft shadow on the ground under a footprint. */
  function shadow(x0: number, x1: number, z0: number, z1: number, alpha = 0.2): void {
    groundQuad(x0 - 0.03, x1 + 0.09, z0 - 0.04, z1 + 0.22, `rgb(27 21 48 / ${alpha})`)
  }

  function ellipse(x: number, y: number, rx: number, ry: number, fill: Fill, line = 0): void {
    g.beginPath()
    g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2)
    g.fillStyle = fill
    g.fill()
    if (line) {
      g.lineWidth = line
      g.strokeStyle = INK
      g.stroke()
    }
  }

  function text(str: string, x: number, y: number, size: number, fill = '#fff'): void {
    g.font = `${Math.round(size)}px ${FONT}`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.lineJoin = 'round'
    g.lineWidth = Math.max(2, size * 0.24)
    g.strokeStyle = INK
    g.strokeText(str, x, y + size * 0.07)
    g.strokeText(str, x, y)
    g.fillStyle = fill
    g.fillText(str, x, y)
  }

  function burst(x: number, y: number, z: number, colors: string[], n: number, power = 1): void {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random()
      chunks.push({
        x,
        y,
        z,
        vx: Math.cos(a) * (0.6 + Math.random()) * power,
        vy: (1.5 + Math.random() * 2) * power,
        vz: (Math.random() * 2 + 1) * power,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 16,
        color: colors[i % colors.length]!,
        size: 0.05 + Math.random() * 0.07,
        life: 0.7 + Math.random() * 0.5,
      })
    }
    if (chunks.length > 260) chunks.splice(0, chunks.length - 260)
  }

  function spray(x: number, y: number, z: number, n: number, color = '#fff6b0'): void {
    for (let i = 0; i < n; i++) {
      sparks.push({
        x,
        y,
        z,
        vx: (Math.random() - 0.5) * 4,
        vy: 0.5 + Math.random() * 2.5,
        vz: -1 - Math.random() * 3,
        life: 0.12 + Math.random() * 0.14,
        color,
      })
    }
    if (sparks.length > 160) sparks.splice(0, sparks.length - 160)
  }

  const blockColor = (id: number) => BLOCK_COLORS[id % BLOCK_COLORS.length]!
  const ladderColor = (i: number) => LADDER_COLORS[i % LADDER_COLORS.length]!
  const recent = (id: number, span: number) => {
    const t = flashes.get(id)
    return t === undefined ? 0 : clamp(1 - (clock - t) / span, 0, 1)
  }

  // ---- Things on the road --------------------------------------------------------------------

  function drawBlock(run: Run, id: number): void {
    const k = run.blocks.find((b) => b.id === id)
    if (!k || k.hp <= 0) return
    const ladder = k.ladder !== undefined
    // A hit makes it jump a little.
    const pop = recent(k.id, 0.12)
    const height = (ladder ? BLOCK_H * 1.7 : BLOCK_H) * (1 + pop * 0.06)
    const hw = (ladder ? EDGE + 0.27 : k.w / 2) * (1 + pop * 0.07)
    const base = ladder ? ladderColor(k.ladder!) : blockColor(k.id)
    const color = fog(base, k.z)
    const x0 = k.x - hw
    const x1 = k.x + hw
    const [, , s] = P(k.x, 0, k.z)
    const line = lw(s)
    shadow(x0, x1, k.z, k.z + BLOCK_DEEP)
    const [, top] = P(0, height, k.z)
    const [, bottom] = P(0, 0, k.z)
    const front = g.createLinearGradient(0, top, 0, bottom)
    front.addColorStop(0, shade(color, 0.14))
    front.addColorStop(0.55, color)
    front.addColorStop(1, shade(color, -0.16))
    const { lx, rx, ty, by } = box(x0, x1, 0, height, k.z, k.z + BLOCK_DEEP, color, line, front)
    const fw = rx - lx
    const fh = by - ty
    // A shine along the top and a glint in the corner, as on a glossy toy block.
    const inset = Math.min(fw, fh) * 0.09
    g.fillStyle = 'rgb(255 255 255 / 0.28)'
    g.beginPath()
    g.roundRect(lx + inset, ty + inset, fw - inset * 2, fh * 0.16, fh * 0.08)
    g.fill()
    g.fillStyle = 'rgb(255 255 255 / 0.7)'
    g.beginPath()
    g.roundRect(lx + inset * 1.3, ty + inset * 1.3, Math.max(1, fw * 0.08), fh * 0.08, fh * 0.04)
    g.fill()
    if (ladder) {
      // Bricks: the ladder's steps are walls.
      g.strokeStyle = 'rgb(27 21 48 / 0.16)'
      g.lineWidth = line * 0.7
      g.beginPath()
      for (let r = 1; r < 3; r++) {
        const y = ty + (fh * r) / 3
        g.moveTo(lx, y)
        g.lineTo(rx, y)
      }
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 8; c++) {
          const x = lx + (fw * (c + (r % 2) * 0.5)) / 8
          if (x <= lx + 1 || x >= rx - 1) continue
          g.moveTo(x, ty + (fh * r) / 3)
          g.lineTo(x, ty + (fh * (r + 1)) / 3)
        }
      }
      g.stroke()
    }
    // Cracks as it wears down.
    const worn = 1 - k.hp / k.max
    if (worn > 0.3) {
      g.strokeStyle = 'rgb(27 21 48 / 0.55)'
      g.lineWidth = Math.max(1, line * 0.6)
      g.lineCap = 'round'
      g.beginPath()
      const cracks = worn > 0.65 ? 3 : 2
      for (let i = 0; i < cracks; i++) {
        const corner = (k.id + i) % 4
        let x = corner % 2 ? rx : lx
        let y = corner < 2 ? ty : by
        const dx = corner % 2 ? -1 : 1
        const dy = corner < 2 ? 1 : -1
        g.moveTo(x, y)
        for (let j = 0; j < 3; j++) {
          x += dx * fw * (0.07 + hash(k.id * 9 + i * 3 + j) * 0.08)
          y += dy * fh * (0.08 + hash(k.id * 7 + i * 5 + j) * 0.12)
          g.lineTo(x + (j % 2 ? dx : -dx) * fw * 0.03, y)
        }
      }
      g.stroke()
      g.lineCap = 'butt'
    }
    if (pop > 0.5) {
      // A light flash, so a stream of hits does not wash the block out.
      g.globalAlpha = 0.4 * (pop - 0.5)
      poly(
        [
          [lx, ty],
          [rx, ty],
          [rx, by],
          [lx, by],
        ],
        '#fff',
      )
      g.globalAlpha = 1
    }
    if (ladder) {
      text(`×${k.ladder! + 2}`, (lx + rx) / 2, ty + fh * 0.38, fh * 0.5)
      text(k.hp.toLocaleString('en-US'), (lx + rx) / 2, ty + fh * 0.78, fh * 0.26)
    } else {
      text(String(k.hp), (lx + rx) / 2, (ty + by) / 2 + fh * 0.04, fh * 0.6)
    }
  }

  function drawGun(run: Run, id: number): void {
    const gun = run.guns.find((q) => q.id === id)
    if (!gun || gun.taken) return
    const bob = Math.sin(clock * 4 + id) * 0.04
    const [sx, sy, s] = P(gun.x, 0, gun.z)
    const wpn = weapon(gun.tier)
    const color = fog(wpn.color, gun.z)
    const line = lw(s)
    // A glowing pad, a beam of light, and the gun turning a little over it.
    const pulse = 0.5 + Math.sin(clock * 5 + id) * 0.5
    ellipse(sx, sy, (GUN_W * 0.62) * s, (GUN_W * 0.2) * s, shade(color, -0.15), line)
    ellipse(sx, sy - GUN_W * 0.02 * s, (GUN_W * 0.62) * s * (0.55 + pulse * 0.3), (GUN_W * 0.2) * s * (0.55 + pulse * 0.3), shade(color, 0.35))
    const [, beamTop] = P(gun.x, 1.1, gun.z)
    const beam = g.createLinearGradient(0, sy, 0, beamTop)
    beam.addColorStop(0, rgba(wpn.color, 0.45))
    beam.addColorStop(1, rgba(wpn.color, 0))
    g.fillStyle = beam
    g.fillRect(sx - GUN_W * 0.5 * s, beamTop, GUN_W * s, sy - beamTop)
    const [, gy] = P(gun.x, 0.24 + bob, gun.z)
    g.save()
    g.translate(sx, gy)
    g.rotate(Math.sin(clock * 2 + id) * 0.12)
    g.scale(Math.cos(clock * 1.6 + id) > 0 ? 1 : -1, 1) // it turns around now and then
    drawGunShape(0, 0, GUN_W * s, gun.tier, line, color)
    g.restore()
    // The tier badge, with a ring that fills as the gun takes damage toward the next tier.
    const [, badgeY] = P(gun.x, 0.66 + bob, gun.z)
    const r = Math.max(7 * dpr, 0.11 * s) * (1 + recent(gun.id, 0.15) * 0.25)
    g.beginPath()
    g.arc(sx, badgeY, r, 0, Math.PI * 2)
    g.fillStyle = recent(gun.id, 0.07) > 0 ? '#fff' : color
    g.fill()
    g.lineWidth = line
    g.strokeStyle = INK
    g.stroke()
    const charge = gun.charge / upgradeCost(gun.tier)
    if (charge > 0) {
      g.beginPath()
      g.arc(sx, badgeY, r + line * 1.6, -Math.PI / 2, -Math.PI / 2 + charge * Math.PI * 2)
      g.lineWidth = line * 1.6
      g.strokeStyle = '#fff'
      g.stroke()
    }
    text(String(gun.tier), sx, badgeY + r * 0.02, r * 1.3)
  }

  /** A side-on toy gun, `size` wide, centred on (x, y), pointing right. More barrels, more
   * barrels drawn. */
  function drawGunShape(x: number, y: number, size: number, tier: number, line: number, color = weapon(tier).color): void {
    const u = size / 44
    const at = (pts: V2[]): V2[] => pts.map(([px, py]) => [x + px * u, y + py * u])
    const barrels = weapon(tier).barrels
    const dark = shade(color, -0.35)
    // Barrels, behind the body.
    const rows = barrels === 1 ? [-6.5] : barrels === 2 ? [-8, -3] : [-9, -5, -1]
    for (const by of rows) {
      poly(at([[8, by - 1.6], [24, by - 1.6], [24, by + 1.6], [8, by + 1.6]]), dark, line)
      poly(at([[22, by - 2.2], [25, by - 2.2], [25, by + 2.2], [22, by + 2.2]]), shade(color, -0.1), line)
    }
    // Magazine.
    poly(at([[0, 0], [6, 0], [7.5, 10], [1.5, 10]]), dark, line)
    // Body, stock and grip.
    const body = g.createLinearGradient(0, y - 9 * u, 0, y + 12 * u)
    body.addColorStop(0, shade(color, 0.3))
    body.addColorStop(0.4, color)
    body.addColorStop(1, shade(color, -0.2))
    poly(
      at([
        [-22, -6],
        [-17, -9],
        [11, -9],
        [13, -7],
        [13, 1],
        [-3, 1],
        [-6, 12],
        [-13, 12],
        [-10, 1],
        [-22, 2],
      ]),
      body,
      line,
    )
    // Sight and a shine along the top.
    poly(at([[3, -12], [7, -12], [7, -9], [3, -9]]), dark, line)
    g.strokeStyle = 'rgb(255 255 255 / 0.6)'
    g.lineWidth = Math.max(1, 1.4 * u)
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(x - 15 * u, y - 7 * u)
    g.lineTo(x + 9 * u, y - 7 * u)
    g.stroke()
    g.lineCap = 'butt'
  }

  function drawPlayer(run: Run): void {
    const [sx, sy, s] = P(run.x, 0, run.z)
    const lost = run.phase === 'lost'
    const running = run.phase === 'running'
    const line = lw(s)
    ellipse(sx, sy, PLAYER_W * 0.62 * s, PLAYER_W * 0.2 * s, 'rgb(27 21 48 / 0.25)')
    const phase = run.time * 18
    const stride = running ? Math.sin(phase) : 0
    const bounce = running ? Math.abs(Math.cos(phase)) * 0.025 : Math.sin(clock * 2.5) * 0.004
    const shirt = lost ? '#9aa3b8' : SHIRT
    // Local frame: pixels, origin at the feet, a world unit is s; y up is negative.
    const X = (v: number) => v * s
    const Y = (v: number) => -v * s
    g.save()
    g.translate(sx, sy)
    g.rotate(lost ? 0.18 : lean)
    g.lineJoin = 'round'
    g.lineWidth = line
    g.strokeStyle = INK
    const rr = (x: number, y: number, ww: number, hh: number, r: number, fill: Fill) => {
      g.beginPath()
      g.roundRect(X(x - ww / 2), Y(y + hh), X(ww), X(hh), X(r))
      g.fillStyle = fill
      g.fill()
      g.stroke()
    }
    const hip = 0.17 + bounce
    /** An arm along a path: sleeve, then skin, both outlined. */
    const arm = (pts: V2[]) => {
      const path = () => {
        g.beginPath()
        pts.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))))
      }
      g.lineCap = 'round'
      g.lineJoin = 'round'
      g.strokeStyle = INK
      g.lineWidth = X(0.06) + line * 2
      path()
      g.stroke()
      g.strokeStyle = SKIN
      g.lineWidth = X(0.06)
      g.stroke()
      g.strokeStyle = shirt
      g.beginPath()
      g.moveTo(X(pts[0]![0]), Y(pts[0]![1]))
      g.lineTo(X(pts[1]![0]), Y(pts[1]![1]))
      g.stroke()
      g.lineCap = 'butt'
      g.strokeStyle = INK
      g.lineWidth = line
    }
    const shoulder = 0.41 + bounce
    // Legs and shoes: the foot going forward lifts off the road.
    for (const side of [-1, 1]) {
      const lift = Math.max(0, side * stride) * 0.075
      rr(side * 0.055, lift + 0.03, 0.068, hip - lift - 0.02, 0.03, lift > 0.01 ? shade(PANTS, -0.15) : PANTS)
      rr(side * 0.058, lift, 0.085, 0.05, 0.022, SHOE)
      g.strokeStyle = 'rgb(255 255 255 / 0.85)'
      g.lineWidth = Math.max(1, line * 0.6)
      g.beginPath()
      g.moveTo(X(side * 0.058 - 0.03), Y(lift + 0.012))
      g.lineTo(X(side * 0.058 + 0.03), Y(lift + 0.012))
      g.stroke()
      g.strokeStyle = INK
      g.lineWidth = line
    }
    arm([
      [-0.09, shoulder - 0.04],
      [-0.15, shoulder - 0.1],
      [0.05, shoulder - 0.06],
    ])
    // Shorts and the shirt, lit from the left.
    rr(0, hip - 0.03, 0.2, 0.08, 0.035, PANTS)
    const torso = g.createLinearGradient(X(-0.12), 0, X(0.12), 0)
    torso.addColorStop(0, shade(shirt, 0.2))
    torso.addColorStop(0.5, shirt)
    torso.addColorStop(1, shade(shirt, -0.2))
    rr(0, hip + 0.02, 0.23, shoulder - hip - 0.02, 0.07, torso)
    // A stripe down the back.
    g.fillStyle = 'rgb(255 255 255 / 0.85)'
    g.fillRect(X(-0.014), Y(shoulder - 0.03), X(0.028), X(shoulder - hip - 0.05))
    // The gun, held up at the right shoulder: we see its back end and the barrels going away.
    const wpn = weapon(run.tier)
    const gx = GUN_X
    const gy = shoulder + 0.005
    const gw = 0.1 + run.tier * 0.008
    const tips: V2[] = []
    const n = wpn.barrels
    for (let i = 0; i < n; i++) {
      const bx = gx + (i - (n - 1) / 2) * 0.026
      rr(bx, gy + 0.025, 0.02, 0.06, 0.008, shade(wpn.color, -0.35))
      tips.push([bx, gy + 0.085])
    }
    // The right arm, elbow out, reaches up to the grip; the left hand steadies it.
    arm([
      [0.1, shoulder - 0.04],
      [0.175, shoulder - 0.085],
      [gx + 0.02, gy - 0.03],
    ])
    const back = g.createLinearGradient(0, Y(gy + 0.04), 0, Y(gy - 0.04))
    back.addColorStop(0, shade(wpn.color, 0.3))
    back.addColorStop(1, shade(wpn.color, -0.15))
    rr(gx, gy - 0.04, gw, 0.08, 0.02, back)
    rr(gx, gy + 0.035, 0.024, 0.018, 0.005, shade(wpn.color, -0.35))
    for (const [hx, hy] of [
      [gx - gw / 2, gy - 0.02],
      [gx + gw / 2 - 0.005, gy - 0.03],
    ] as V2[]) {
      g.beginPath()
      g.arc(X(hx), Y(hy), X(0.028), 0, Math.PI * 2)
      g.fillStyle = SKIN
      g.fill()
      g.stroke()
    }
    // The flash at the barrels, for a moment after each shot.
    if (running && clock - lastShot < 0.06) {
      const k = 1 - (clock - lastShot) / 0.06
      for (const [tx, ty] of tips) drawFlash(X(tx), Y(ty + 0.03), X(0.07) * (0.6 + k * 0.6), wpn.color)
    }
    // Head from behind: ears, then mostly hair.
    const hy = shoulder + 0.085
    const hr = 0.075
    for (const side of [-1, 1]) {
      g.beginPath()
      g.arc(X(side * hr * 0.97), Y(hy - 0.012), X(0.017), 0, Math.PI * 2)
      g.fillStyle = SKIN
      g.fill()
      g.stroke()
    }
    g.beginPath()
    g.arc(0, Y(hy), X(hr), 0, Math.PI * 2)
    g.fillStyle = SKIN
    g.fill()
    g.beginPath()
    g.arc(0, Y(hy), X(hr), Math.PI * 0.78, Math.PI * 2.22)
    g.closePath()
    g.fillStyle = HAIR
    g.fill()
    g.beginPath()
    g.arc(0, Y(hy), X(hr), 0, Math.PI * 2)
    g.stroke()
    g.strokeStyle = 'rgb(255 255 255 / 0.3)'
    g.lineWidth = Math.max(1, X(0.014))
    g.lineCap = 'round'
    g.beginPath()
    g.arc(0, Y(hy), X(hr * 0.68), Math.PI * 1.15, Math.PI * 1.45)
    g.stroke()
    g.lineCap = 'butt'
    g.restore()
  }

  /** A star of light at (x, y), radius r, in screen pixels. */
  function drawFlash(x: number, y: number, r: number, color: string): void {
    g.save()
    g.globalCompositeOperation = 'lighter'
    const glow = g.createRadialGradient(x, y, 0, x, y, r * 1.6)
    glow.addColorStop(0, rgba(color, 0.7))
    glow.addColorStop(1, rgba(color, 0))
    g.fillStyle = glow
    g.fillRect(x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2)
    g.restore()
    const pts: V2[] = []
    const turn = Math.random() * Math.PI
    for (let i = 0; i < 12; i++) {
      const a = turn + (i / 12) * Math.PI * 2
      const rad = i % 2 ? r * 0.42 : r * (0.85 + Math.random() * 0.3)
      pts.push([x + Math.cos(a) * rad, y + Math.sin(a) * rad])
    }
    poly(pts, '#fff6b0', Math.max(1, r * 0.1))
    ellipse(x, y, r * 0.3, r * 0.3, '#fff')
  }

  function drawBullet(x: number, z: number, from: number, tier: number): void {
    // Bullets fly from the runner's middle; the gun is drawn at the shoulder, so a tracer starts
    // there and eases onto its true line within the first few units.
    const off = (at: number) => GUN_X * clamp(1 - (at - from - 0.3) / 3, 0, 1) ** 2
    const tail = Math.max(z - 0.6, from + 0.3)
    const [hx, hy, s] = P(x + off(z), SHOT_Y, z)
    const [tx, ty] = P(x + off(tail), SHOT_Y, tail)
    const r = Math.max(1.6 * dpr, 0.032 * s)
    const color = fog(weapon(tier).color, z)
    g.lineCap = 'round'
    g.strokeStyle = INK
    g.lineWidth = r * 2 + Math.max(2, r * 0.8)
    g.beginPath()
    g.moveTo(tx, ty)
    g.lineTo(hx, hy)
    g.stroke()
    g.strokeStyle = color
    g.lineWidth = r * 2
    g.stroke()
    if (r < 2.5 * dpr) {
      g.lineCap = 'butt'
      return
    }
    g.strokeStyle = '#fff'
    g.lineWidth = r * 0.8
    g.beginPath()
    g.moveTo((tx + hx * 2) / 3, (ty + hy * 2) / 3)
    g.lineTo(hx, hy)
    g.stroke()
    g.lineCap = 'butt'
  }

  // ---- Scenery -------------------------------------------------------------------------------

  /** A prop drawn flat on the screen: its foot at (sx, sy), u pixels to a unit of its size, its
   * colours `haze` of the way into the haze. Variant picks one of a few shapes of the kind. */
  function propShape(kind: Prop, sx: number, sy: number, u: number, variant: number, haze: number, line: number): void {
    const c = (color: string) => mix(color, HAZE, haze)
    const at = (dx: number, dy: number): V2 => [sx + dx * u, sy - dy * u]
    const ground = (dx: number, r: number) => ellipse(sx + dx * u, sy, r * u, r * 0.3 * u, 'rgb(27 21 48 / 0.18)')
    const circles = (list: V3[], color: string, light: string) => {
      g.strokeStyle = INK
      g.lineWidth = line * 2
      for (const [cx, cy, r] of list) {
        g.beginPath()
        g.arc(...at(cx, cy), r * u, 0, Math.PI * 2)
        g.stroke()
      }
      g.fillStyle = color
      for (const [cx, cy, r] of list) {
        g.beginPath()
        g.arc(...at(cx, cy), r * u, 0, Math.PI * 2)
        g.fill()
      }
      g.fillStyle = light
      for (const [cx, cy, r] of list) {
        const [px, py] = at(cx, cy)
        g.beginPath()
        g.arc(px - r * u * 0.18, py - r * u * 0.2, r * u * 0.55, 0, Math.PI * 2)
        g.fill()
      }
    }
    const trunk = (hw: number, top: number) => {
      const [tl, tt] = at(-hw, top)
      g.fillStyle = c('#8a5a3c')
      g.fillRect(tl, tt, hw * 2 * u, sy - tt)
      g.lineWidth = line
      g.strokeStyle = INK
      g.strokeRect(tl, tt, hw * 2 * u, sy - tt)
    }
    if (kind === 'tree') {
      ground(0.05, 0.45)
      trunk(0.06, 0.6)
      const tilt = (variant - 1) * 0.1
      circles(
        [
          [tilt - 0.24, 0.72, 0.3],
          [tilt + 0.26, 0.76, 0.3],
          [tilt, 1.02, 0.38],
        ],
        c('#2fa84a'),
        c('#58c964'),
      )
    } else if (kind === 'pine') {
      ground(0.05, 0.38)
      trunk(0.05, 0.3)
      for (let i = 0; i < 3; i++) {
        const y0 = 0.22 + i * 0.34
        const hw = 0.42 - i * 0.1
        const [lx, ly] = at(-hw, y0)
        const [rx, ry] = at(hw, y0)
        const [px, py] = at(0, y0 + 0.58)
        poly([[lx, ly], [rx, ry], [px, py]], c('#1e8f56'), line)
        poly([[lx + (px - lx) * 0.25, ly], [sx, ly], [px, py]], c('#34b06a'))
      }
    } else if (kind === 'bush') {
      ground(0, 0.32)
      circles(
        [
          [-0.17, 0.1, 0.15],
          [0.16, 0.1, 0.14],
          [0, 0.17, 0.18],
        ],
        c('#3aa94c'),
        c('#62cf68'),
      )
    } else {
      ground(0.03, 0.22)
      poly([at(-0.2, 0), at(-0.16, 0.12), at(-0.04, 0.2), at(0.12, 0.16), at(0.2, 0)], c('#a9a3bd'), line)
      poly([at(-0.14, 0.12), at(-0.04, 0.18), at(0.04, 0.1), at(-0.08, 0.07)], c('#d2cee0'))
    }
  }

  /** A prop at (x, z), from its cached picture: one draw each. */
  function drawProp(kind: Prop, x: number, z: number, size: number, seed: number): void {
    const [sx, sy, s] = P(x, 0, z)
    const u = s * size
    const reach = 0.9 * u
    if (sx < -reach || sx > w + reach || u < 3) return
    const variant = kind === 'tree' ? Math.floor(hash(seed) * 3) : 0
    const tier = u > SPRITE_U[1] * 1.1 ? 2 : u > SPRITE_U[0] * 1.1 ? 1 : 0
    // The haze only shows on the small ones: it starts about where props get that small.
    const haze = tier ? 0 : Math.round((fogAt(z) / 0.85) * HAZE_STEPS)
    g.drawImage(sprite(kind, variant, tier, haze).img, sx - SPRITE_W * 0.5 * u, sy - SPRITE_FOOT * u, SPRITE_W * u, SPRITE_H * u)
  }

  const sprites = new Map<string, Pic>()
  /** A prop's picture, drawn once. */
  function sprite(kind: Prop, variant: number, tier: 0 | 1 | 2, haze: number): Pic {
    const key = `${kind}${variant}${tier}${haze}`
    let spr = sprites.get(key)
    if (!spr) {
      const u = SPRITE_U[tier]
      const art = document.createElement('canvas')
      art.width = Math.ceil(SPRITE_W * u)
      art.height = Math.ceil(SPRITE_H * u)
      const main = g
      g = art.getContext('2d')!
      // Up close the outline is held to about what the road's things get.
      propShape(kind, art.width / 2, SPRITE_FOOT * u, u, variant, (haze / HAZE_STEPS) * 0.85, tier === 2 ? u * 0.016 : u * 0.027)
      g = main
      spr = pic(art)
      sprites.set(key, spr)
    }
    return spr
  }

  /** The props along both sides between near and far: the same ones at the same z every run. */
  function scenery(items: { z: number; draw: () => void }[], near: number, far: number): void {
    const SLOT = 2.4
    for (let i = Math.max(0, Math.floor(near / SLOT)); i * SLOT < far; i++) {
      for (const side of [-1, 1]) {
        const key = i * 2 + (side > 0 ? 1 : 0)
        const r1 = hash(key)
        const r2 = hash(key + 1000)
        const z = (i + hash(key + 2000)) * SLOT
        const size = 0.85 + hash(key + 3000) * 0.5
        if (z > near && z < far) {
          let kind: Prop | null = null
          let x = 0
          if (r1 < 0.36) [kind, x] = ['tree', side * (1.9 + r2 * 3.5)]
          else if (r1 < 0.58) [kind, x] = ['pine', side * (2 + r2 * 4)]
          else if (r1 < 0.84) [kind, x] = ['bush', side * (1.5 + r2 * 1.1)]
          else if (r1 < 0.94) [kind, x] = ['rock', side * (1.45 + r2 * 2)]
          if (kind) {
            const k = kind
            items.push({ z, draw: () => drawProp(k, x, z, size, key) })
          }
        }
        // A second, farther row of trees, to fill the land out to the hills.
        const z2 = (i + hash(key + 4000)) * SLOT
        if (i % 2 === 0 && z2 > near && z2 < far) {
          const x2 = side * (6 + hash(key + 5000) * 6)
          const k: Prop = hash(key + 6000) < 0.5 ? 'tree' : 'pine'
          items.push({ z: z2, draw: () => drawProp(k, x2, z2, size * 1.2, key + 7) })
        }
      }
    }
  }

  /** A canvas to draw a layer into once. */
  function layer(width: number, height: number, paint: () => void): HTMLCanvasElement {
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.ceil(width))
    c.height = Math.max(1, Math.ceil(height))
    const main = g
    g = c.getContext('2d')!
    paint()
    g = main
    return c
  }

  // The sky and the hills only change with the stage's size: drawn once for it.
  let backdrop: { key: string; sky: Pic; hills: Pic; margin: number; top: number } | null = null

  function paintBackdrop() {
    const key = `${w}x${h}`
    if (backdrop?.key === key) return backdrop
    const sky = layer(w, horizon + 1, () => {
      const grad = g.createLinearGradient(0, 0, 0, horizon)
      grad.addColorStop(0, '#3fa6f0')
      grad.addColorStop(0.7, '#8fd3ff')
      grad.addColorStop(1, HAZE)
      g.fillStyle = grad
      g.fillRect(0, 0, w, horizon + 1)
      // The sun's glow, high on the right.
      const sunX = w * 0.8
      const sunY = horizon * 0.42
      const glow = g.createRadialGradient(sunX, sunY, 0, sunX, sunY, w * 0.45)
      glow.addColorStop(0, 'rgb(255 250 220 / 0.85)')
      glow.addColorStop(0.15, 'rgb(255 250 220 / 0.35)')
      glow.addColorStop(1, 'rgb(255 250 220 / 0)')
      g.fillStyle = glow
      g.fillRect(0, 0, w, horizon)
      ellipse(sunX, sunY, w * 0.06, w * 0.06, '#ffe45c', 2 * dpr)
      ellipse(sunX - w * 0.012, sunY - w * 0.012, w * 0.03, w * 0.03, '#fff6b0')
    })
    // Mountains far off, then the hills: wider than the stage, to slide a little as you steer.
    const margin = Math.ceil(w * 0.05)
    const tall = Math.ceil(w * 0.13)
    const top = horizon - tall
    const hills = layer(w + margin * 2, tall + 2, () => {
      const ridge = (color: string, height: number, freq: number, line: number) => {
        g.beginPath()
        g.moveTo(0, tall + 2)
        for (let x = 0; x <= w + margin * 2 + 1; x += w / 40) {
          const t = (x - margin) / w
          const y = Math.abs(Math.sin(t * freq)) * 0.6 + Math.sin(t * freq * 2.7 + 1) * 0.25 + 0.6
          g.lineTo(x, tall - y * w * height)
        }
        g.lineTo(w + margin * 2, tall + 2)
        g.closePath()
        g.fillStyle = color
        g.fill()
        if (line) {
          g.lineWidth = line
          g.strokeStyle = 'rgb(27 21 48 / 0.3)'
          g.stroke()
        }
      }
      ridge('#a9d3ee', 0.075, 5, 0)
      ridge('#7fd38a', 0.035, 9, 1.5 * dpr)
    })
    for (const old of [backdrop?.sky, backdrop?.hills]) if (old?.img instanceof ImageBitmap) old.img.close()
    backdrop = { key, sky: pic(sky), hills: pic(hills), margin, top }
    return backdrop
  }

  function drawSky(): void {
    const bg = paintBackdrop()
    g.drawImage(bg.sky.img, 0, 0)
    // Clouds, drifting.
    const span = w * 1.6
    for (const c of CLOUDS) {
      const cx = ((((c.x * span + clock * w * 0.012 * c.v - camX * w * 0.04) % span) + span) % span) - w * 0.3
      const cy = horizon * c.y
      const r = w * 0.055 * c.s
      const parts = (fill: boolean) => {
        g.beginPath()
        g.roundRect(cx - 1.7 * r, cy - 0.1 * r, 3.4 * r, 0.8 * r, 0.4 * r)
        g.moveTo(cx - 0.25 * r, cy)
        g.arc(cx - 0.9 * r, cy, 0.65 * r, 0, Math.PI * 2)
        g.moveTo(cx + 0.9 * r, cy - 0.35 * r)
        g.arc(cx, cy - 0.35 * r, 0.9 * r, 0, Math.PI * 2)
        g.moveTo(cx + 1.5 * r, cy - 0.05 * r)
        g.arc(cx + 0.9 * r, cy - 0.05 * r, 0.6 * r, 0, Math.PI * 2)
        if (fill) g.fill()
        else g.stroke()
      }
      g.strokeStyle = 'rgb(27 21 48 / 0.35)'
      g.lineWidth = 2.5 * dpr
      parts(false)
      g.fillStyle = '#fff'
      parts(true)
      g.fillStyle = '#dcefff'
      g.beginPath()
      g.roundRect(cx - 1.5 * r, cy + 0.28 * r, 3 * r, 0.42 * r, 0.2 * r)
      g.fill()
    }
    g.drawImage(bg.hills.img, -bg.margin - clamp(camX * 0.04 * w, -bg.margin, bg.margin), bg.top)
  }

  function drawWorld(run: Run): void {
    drawSky()
    // Ground, with bands that run past to show the speed.
    g.fillStyle = '#4fbf5a'
    g.fillRect(0, horizon, w, h - horizon)
    const near = camZ + 0.3
    const far = camZ + FAR
    // A band spans the whole width at any depth, so a plain strip draws it.
    for (let z = Math.floor(near / 6) * 6; z < far; z += 6) {
      const [, y0] = P(0, 0, Math.max(z, near))
      const [, y1] = P(0, 0, z + 3)
      g.fillStyle = fog('#47b152', z)
      g.fillRect(0, y1, w, Math.min(h, y0) - y1)
    }
    // A shadow where the grass meets the kerb.
    groundQuad(-1.24, -1.13, near, far, 'rgb(27 21 48 / 0.12)')
    groundQuad(1.13, 1.24, near, far, 'rgb(27 21 48 / 0.12)')
    // The road, darker toward its edges.
    const asphalt = g.createLinearGradient(0, horizon, 0, h)
    asphalt.addColorStop(0, '#d6d1e6')
    asphalt.addColorStop(1, '#bdb6d2')
    groundQuad(-1, 1, near, far, asphalt)
    groundQuad(-1, -0.88, near, far, 'rgb(27 21 48 / 0.06)')
    groundQuad(0.88, 1, near, far, 'rgb(27 21 48 / 0.06)')
    // Lane lines.
    for (let z = Math.floor(near / 4) * 4; z < far; z += 4) {
      const c = fog('#ffffff', z)
      groundQuad(-0.32, -0.28, Math.max(z, near), z + 1.6, c)
      groundQuad(0.28, 0.32, Math.max(z, near), z + 1.6, c)
    }
    // Kerbs, raised a little: red the whole way (the face toward the road, then the top), with
    // the white pieces laid on.
    const redTop = fogFill('#ff4d5e')
    const redSide = fogFill(shade('#ff4d5e', -0.3))
    for (const x of [-1, 1]) {
      face([[x, 0, near], [x, CURB, near], [x, CURB, far], [x, 0, far]], redSide)
      groundQuad(x < 0 ? -1.13 : 1, x < 0 ? -1 : 1.13, near, far, redTop, CURB)
    }
    for (let z = Math.floor(near / 4) * 4 + 2; z < far; z += 4) {
      const z0 = Math.max(z, near)
      if (z + 2 <= z0) continue
      const top = fog('#ffffff', z)
      const side = shade(top, -0.3)
      face([[-1, 0, z0], [-1, CURB, z0], [-1, CURB, z + 2], [-1, 0, z + 2]], side)
      face([[1, 0, z0], [1, CURB, z0], [1, CURB, z + 2], [1, 0, z + 2]], side)
      groundQuad(-1.13, -1, z0, z + 2, top, CURB)
      groundQuad(1, 1.13, z0, z + 2, top, CURB)
    }
    // Outlines along the kerbs.
    g.lineWidth = 2.5 * dpr
    g.strokeStyle = INK
    g.lineCap = 'round'
    for (const [x, y] of [
      [-1.13, CURB],
      [1.13, CURB],
      [-1.13, 0],
      [1.13, 0],
    ] as V2[]) {
      const a = P(x, y, near)
      const b = P(x, y, far)
      g.globalAlpha = y ? 1 : 0.5
      g.beginPath()
      g.moveTo(a[0], a[1])
      g.lineTo(b[0], b[1])
      g.stroke()
    }
    g.globalAlpha = 1
    g.lineCap = 'butt'
    // The finish line, and the ladder's floor.
    if (run.length > near - 2 && run.length < far) {
      for (let i = 0; i < 10; i++) {
        for (let j = 0; j < 2; j++) {
          groundQuad(-1 + i * 0.2, -0.8 + i * 0.2, run.length + j * 0.3, run.length + (j + 1) * 0.3, (i + j) % 2 ? '#fff' : INK)
        }
      }
    }
    if (roadEnd(run) > near) {
      const z0 = Math.max(run.length + 0.6, near)
      const z1 = Math.min(roadEnd(run), far)
      if (z1 > z0) {
        groundQuad(-1, 1, z0, z1, fog('#ffe28a', z0))
        for (let i = 0; i < 9; i++) {
          const z = run.length + 8 + i * 3.5 - 1.6
          if (z > z0 && z + 0.12 < z1) groundQuad(-1, 1, z, z + 0.12, 'rgb(255 255 255 / 0.7)')
        }
      }
    }
    // Fade the far end into the sky.
    const haze = g.createLinearGradient(0, horizon - 1, 0, horizon + h * 0.08)
    haze.addColorStop(0, 'rgb(200 236 255 / 0.95)')
    haze.addColorStop(1, 'rgb(200 236 255 / 0)')
    g.fillStyle = haze
    g.fillRect(0, horizon - 1, w, h * 0.08)
  }

  /** Flags on poles either side of the finish line. */
  function drawFinishFlags(run: Run): void {
    for (const side of [-1, 1]) {
      const x = side * 1.32
      const z = run.length
      const [, , s] = P(x, 0, z)
      const line = lw(s)
      shadow(x - 0.04, x + 0.04, z - 0.04, z + 0.04)
      box(x - 0.035, x + 0.035, 0, 1.25, z - 0.035, z + 0.035, fog('#ffffff', z), line)
      // The flag waves toward the road.
      const pts: V3[] = []
      for (let i = 0; i <= 6; i++) {
        const t = i / 6
        pts.push([x - side * t * 0.5, 1.22 + Math.sin(clock * 6 + t * 4) * 0.03 * t, z])
      }
      for (let i = 6; i >= 0; i--) {
        const t = i / 6
        pts.push([x - side * t * 0.5, 0.92 + Math.sin(clock * 6 + t * 4) * 0.03 * t, z])
      }
      face(pts, fog('#ffffff', z), line)
      // Its checks.
      for (let i = 0; i < 6; i++) {
        for (let j = 0; j < 3; j++) {
          if ((i + j) % 2) continue
          const t0 = i / 6
          const t1 = (i + 1) / 6
          const wv = (t: number) => Math.sin(clock * 6 + t * 4) * 0.03 * t
          const ya = 0.92 + j * 0.1
          face(
            [
              [x - side * t0 * 0.5, ya + wv(t0), z],
              [x - side * t1 * 0.5, ya + wv(t1), z],
              [x - side * t1 * 0.5, ya + 0.1 + wv(t1), z],
              [x - side * t0 * 0.5, ya + 0.1 + wv(t0), z],
            ],
            INK,
          )
        }
      }
    }
  }

  function drawHud(run: Run): void {
    // Progress along the road: a bar under the header, with the finish marked.
    const bw = Math.min(w * 0.62, 260 * dpr)
    const bx = (w - bw) / 2
    const by = 14 * dpr
    const bh = 12 * dpr
    g.lineWidth = 2.5 * dpr
    g.strokeStyle = INK
    g.fillStyle = 'rgb(27 21 48 / 0.35)'
    g.beginPath()
    g.roundRect(bx, by, bw, bh, bh / 2)
    g.fill()
    const p = progress(run)
    if (p > 0) {
      const fill = run.z >= run.length ? '#ffd23f' : '#36d96b'
      g.fillStyle = fill
      g.beginPath()
      g.roundRect(bx, by, Math.max(bh, bw * p), bh, bh / 2)
      g.fill()
      g.fillStyle = 'rgb(255 255 255 / 0.45)'
      g.beginPath()
      g.roundRect(bx + bh * 0.4, by + bh * 0.2, Math.max(0, bw * p - bh * 0.8), bh * 0.25, bh * 0.12)
      g.fill()
    }
    g.beginPath()
    g.roundRect(bx, by, bw, bh, bh / 2)
    g.stroke()
    const fx = bx + bw * (run.length / roadEnd(run))
    g.beginPath()
    g.moveTo(fx, by - 3 * dpr)
    g.lineTo(fx, by + bh + 3 * dpr)
    g.stroke()
    // Your gun, under the bar: it pops when you swap up.
    const wpn = weapon(run.tier)
    const pop = equipped >= 0 ? clamp(1 - (clock - equipped) / 0.35, 0, 1) : 0
    const gy = by + bh + 22 * dpr
    g.save()
    g.translate(bx + 18 * dpr, gy)
    g.scale(1 + pop * 0.5, 1 + pop * 0.5)
    drawGunShape(0, 0, 34 * dpr, run.tier, 2 * dpr)
    g.restore()
    g.font = `${Math.round(16 * dpr)}px ${FONT}`
    g.textAlign = 'left'
    g.textBaseline = 'middle'
    g.lineJoin = 'round'
    g.lineWidth = 4.5 * dpr
    g.strokeStyle = INK
    g.strokeText(wpn.name, bx + 42 * dpr, gy + 1.5 * dpr)
    g.strokeText(wpn.name, bx + 42 * dpr, gy)
    g.fillStyle = '#fff'
    g.fillText(wpn.name, bx + 42 * dpr, gy)
    if (run.z >= run.length && run.phase === 'running') text(`×${run.mult}`, w - bx, by + bh + 22 * dpr, 28 * dpr, '#ffd23f')
  }

  return {
    resize(cssWidth, cssHeight) {
      dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.max(1, Math.round(cssWidth * dpr))
      canvas.height = Math.max(1, Math.round(cssHeight * dpr))
      w = canvas.width
      h = canvas.height
    },

    events(run, events) {
      for (const e of events) {
        if (e.t === 'shot') lastShot = clock
        else if (e.t === 'hit') {
          flashes.set(e.id, clock)
          const k = run.blocks.find((b) => b.id === e.id)
          const q = k ? null : run.guns.find((b) => b.id === e.id)
          if (k) spray(k.x + (Math.random() - 0.5) * Math.min(k.w, 0.5) * 0.7, SHOT_Y, k.z - 0.02, 3)
          else if (q) spray(q.x, 0.3, q.z, 2, weapon(q.tier).color)
        } else if (e.t === 'gun-up') {
          flashes.set(e.id, clock)
          const gun = run.guns.find((q) => q.id === e.id)
          if (gun) {
            floats.push({ text: 'UP!', x: gun.x, z: gun.z, age: 0, color: '#ffd23f' })
            rings.push({ x: gun.x, z: gun.z, age: 0, color: weapon(gun.tier).color, size: 0.5 })
            spray(gun.x, 0.3, gun.z, 8, weapon(gun.tier).color)
          }
        } else if (e.t === 'break') {
          const ladder = e.ladder !== undefined
          const color = ladder ? ladderColor(e.ladder!) : blockColor(e.id)
          burst(e.x, BLOCK_H / 2, e.z, [color, shade(color, 0.3), shade(color, -0.2)], ladder ? 30 : 16, ladder ? 1.4 : 1)
          rings.push({ x: ladder ? run.x : e.x, z: e.z, age: 0, color: '#fff', size: ladder ? 1.6 : 0.6 })
          floats.push({ text: ladder ? `×${e.ladder! + 2}` : `+${e.value}`, x: ladder ? run.x : e.x, z: e.z, age: 0, color: ladder ? '#ffd23f' : '#fff' })
          if (ladder) shake = Math.max(shake, 0.25)
        } else if (e.t === 'equip') {
          equipped = clock
          rings.push({ x: run.x, z: run.z, age: 0, color: weapon(e.tier).color, size: 0.8 })
          burst(run.x, 0.4, run.z, [weapon(e.tier).color, '#fff', '#ffd23f'], 14, 0.8)
        } else if (e.t === 'won') {
          burst(run.x, 0.6, run.z + 1, CONFETTI, 48, 1.6)
        } else if (e.t === 'lost') {
          shake = 0.5
          burst(e.x, 0.3, e.z + 0.2, [SHIRT, shade(SHIRT, 0.3), '#fff'], 18, 1.2)
          rings.push({ x: e.x, z: e.z + 0.1, age: 0, color: '#ff4d5e', size: 0.9 })
        }
      }
    },

    draw(run, dt) {
      clock += dt
      camZ = run.z - CAM_BACK
      camX += (run.x * 0.35 - camX) * Math.min(1, dt * 8)
      // Lean into a turn.
      if (dt > 0) {
        const vx = (run.x - prevX) / dt
        lean += (clamp(vx * 0.06, -0.22, 0.22) - lean) * Math.min(1, dt * 12)
      }
      prevX = run.x
      // The road fills the width at the runner's feet (0.86 down); the camera rises until the
      // horizon sits about 0.3 down, as in the ads, so a tall phone looks down more steeply.
      f = 1.84 * w
      camUp = clamp((0.56 * h * CAM_BACK) / f, 1.6, 3)
      horizon = 0.86 * h - (f * camUp) / CAM_BACK
      shake = Math.max(0, shake - dt)
      g.save()
      if (shake > 0) g.translate((Math.random() - 0.5) * shake * 24 * dpr, (Math.random() - 0.5) * shake * 24 * dpr)

      drawWorld(run)

      // Rings on the ground, under everything standing on it.
      for (const r of rings) {
        const t = r.age / 0.45
        const [sx, sy, s] = P(r.x, 0.02, r.z)
        const rad = (0.2 + t * 1.2) * r.size * s
        g.globalAlpha = clamp(1 - t, 0, 1)
        g.beginPath()
        g.ellipse(sx, sy, rad, rad * 0.32, 0, 0, Math.PI * 2)
        g.lineWidth = Math.max(2 * dpr, 0.06 * s * (1 - t))
        g.strokeStyle = r.color
        g.stroke()
        g.globalAlpha = 1
      }

      // Everything on the road and beside it, far to near.
      const items: { z: number; draw: () => void }[] = []
      const near = camZ + 0.6
      const far = camZ + FAR
      scenery(items, near, far)
      if (run.length > near && run.length < far) items.push({ z: run.length, draw: () => drawFinishFlags(run) })
      for (const k of run.blocks) if (k.hp > 0 && k.z > near && k.z < far) items.push({ z: k.z, draw: () => drawBlock(run, k.id) })
      for (const q of run.guns) if (!q.taken && q.z > near && q.z < far) items.push({ z: q.z, draw: () => drawGun(run, q.id) })
      for (const b of run.bullets) items.push({ z: b.z, draw: () => drawBullet(b.x, b.z, b.from, b.tier) })
      items.push({ z: run.z, draw: () => drawPlayer(run) })
      for (const c of chunks) {
        if (c.z <= camZ + 0.3) continue
        items.push({
          z: c.z,
          draw: () => {
            const [sx, sy, s] = P(c.x, c.y, c.z)
            const size = Math.max(2 * dpr, c.size * s)
            g.save()
            g.globalAlpha = clamp(c.life * 2, 0, 1)
            g.translate(sx, sy)
            g.rotate(c.rot)
            g.fillStyle = c.color
            g.fillRect(-size / 2, -size / 2, size, size)
            g.fillStyle = 'rgb(255 255 255 / 0.35)'
            g.fillRect(-size / 2, -size / 2, size, size * 0.35)
            g.lineWidth = Math.max(1, size * 0.15)
            g.strokeStyle = INK
            g.strokeRect(-size / 2, -size / 2, size, size)
            g.restore()
          },
        })
      }
      items.sort((a, b) => b.z - a.z)
      for (const it of items) it.draw()

      // Sparks, glowing.
      g.save()
      g.globalCompositeOperation = 'lighter'
      g.lineCap = 'round'
      for (const sp of sparks) {
        if (sp.z <= camZ + 0.3) continue
        const [ax, ay, s] = P(sp.x, sp.y, sp.z)
        const [bx, by] = P(sp.x - sp.vx * 0.03, sp.y - sp.vy * 0.03, sp.z - sp.vz * 0.03)
        g.globalAlpha = clamp(sp.life * 6, 0, 1)
        g.strokeStyle = sp.color
        g.lineWidth = Math.max(1.5 * dpr, 0.025 * s)
        g.beginPath()
        g.moveTo(bx, by)
        g.lineTo(ax, ay)
        g.stroke()
      }
      g.restore()

      // Numbers that float up from what broke.
      for (const fl of floats) {
        if (fl.z - camZ < 2) continue // gone past the camera
        const [sx, sy, s] = P(fl.x, 0.7 + fl.age * 1.2, fl.z)
        const pop = 1 + Math.max(0, 1 - fl.age * 7) * 0.5
        g.globalAlpha = clamp(1.6 - fl.age * 1.6, 0, 1)
        text(fl.text, sx, sy, Math.max(16 * dpr, Math.min(48 * dpr, 0.3 * s)) * pop, fl.color)
        g.globalAlpha = 1
      }

      g.restore()

      // A flash of light when you swap up.
      if (equipped >= 0 && clock - equipped < 0.2) {
        g.fillStyle = `rgb(255 255 255 / ${0.35 * (1 - (clock - equipped) / 0.2)})`
        g.fillRect(0, 0, w, h)
      }
      drawHud(run)

      // Move what is only for show.
      for (const c of chunks) {
        c.x += c.vx * dt
        c.y += c.vy * dt
        c.z += c.vz * dt
        c.rot += c.vr * dt
        c.vy -= 9 * dt
        if (c.y < 0) {
          c.y = 0
          c.vy *= -0.3
          c.vr *= 0.5
        }
        c.life -= dt
      }
      for (let i = chunks.length - 1; i >= 0; i--) if (chunks[i]!.life <= 0) chunks.splice(i, 1)
      for (const sp of sparks) {
        sp.x += sp.vx * dt
        sp.y += sp.vy * dt
        sp.z += sp.vz * dt
        sp.vy -= 6 * dt
        sp.life -= dt
      }
      for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i]!.life <= 0) sparks.splice(i, 1)
      for (const r of rings) r.age += dt
      for (let i = rings.length - 1; i >= 0; i--) if (rings[i]!.age > 0.45) rings.splice(i, 1)
      for (const fl of floats) fl.age += dt
      for (let i = floats.length - 1; i >= 0; i--) if (floats[i]!.age > 1) floats.splice(i, 1)
      for (const [id, t] of flashes) if (clock - t > 0.2) flashes.delete(id)
    },
  }
}

// ---- Colour -----------------------------------------------------------------------------------

const parsed = new Map<string, [number, number, number]>()
function rgbOf(color: string): [number, number, number] {
  let c = parsed.get(color)
  if (!c) {
    c = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)) as [number, number, number]
    parsed.set(color, c)
  }
  return c
}

const mixed = new Map<string, string>()
/** Two #rrggbb colours mixed, t of the way from a to b (in steps of 1/32, so it can be cached). */
function mix(a: string, b: string, t: number): string {
  const q = Math.round(clamp(t, 0, 1) * 32)
  if (q === 0) return a
  if (q === 32) return b
  const key = `${a}${b}${q}`
  let out = mixed.get(key)
  if (!out) {
    const ca = rgbOf(a)
    const cb = rgbOf(b)
    out = `#${ca.map((v, i) => Math.round(v + (cb[i]! - v) * (q / 32)).toString(16).padStart(2, '0')).join('')}`
    mixed.set(key, out)
  }
  return out
}

/** A #rrggbb colour mixed toward white (amount > 0) or the outline colour (amount < 0). */
const shade = (color: string, amount: number): string => (amount > 0 ? mix(color, '#ffffff', amount) : mix(color, INK, -amount))

const rgba = (color: string, alpha: number): string => {
  const [r, g, b] = rgbOf(color)
  return `rgb(${r} ${g} ${b} / ${alpha})`
}
