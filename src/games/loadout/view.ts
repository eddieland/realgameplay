// Loadout Lane on a canvas: the road in perspective, seen from just behind and above the runner,
// drawn flat with the thick dark outline of the card pictures. It only reads the run; what moves
// for show (chunks, floating numbers, the shake) lives here and is driven by the run's events.

import { EDGE, GUN_W, PLAYER_W, progress, roadEnd, type Run, type RunEvent, upgradeCost, weapon } from './sim.ts'

const INK = '#1b1530'
const FONT = "'Lilita One', system-ui, sans-serif"
const CAM_BACK = 4 // camera distance behind the runner
const FAR = 70
const BLOCK_H = 0.55
const BLOCK_DEEP = 0.3
const BLOCK_COLORS = ['#ff4d5e', '#a05cff', '#3aa0ff', '#ff8a2a']

interface Chunk {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  color: string
  size: number
  life: number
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

export function makeView(canvas: HTMLCanvasElement): View {
  const g = canvas.getContext('2d')!
  let w = 1
  let h = 1
  let dpr = 1
  let clock = 0
  let shake = 0
  const flashes = new Map<number, number>()
  const chunks: Chunk[] = []
  const floats: Float[] = []

  // The camera, set each frame.
  let f = 1
  let horizon = 0
  let camUp = 2 // camera height, set from the stage's shape; the road is 2 wide
  let camZ = 0
  let camX = 0

  /** Screen point of a world point, and the scale there (pixels per world unit). */
  function P(x: number, y: number, z: number): [number, number, number] {
    const dz = Math.max(0.05, z - camZ)
    const s = f / dz
    return [w / 2 + (x - camX) * s, horizon + (camUp - y) * s, s]
  }

  const lw = (s: number) => clamp(s * 0.03, 1 * dpr, 3.5 * dpr)

  function poly(points: [number, number][], fill: string, line = 0): void {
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

  /** A flat quad on the ground between z0 and z1, x0 to x1. */
  function groundQuad(x0: number, x1: number, z0: number, z1: number, fill: string): void {
    const a = P(x0, 0, z0)
    const b = P(x1, 0, z0)
    const c = P(x1, 0, z1)
    const d = P(x0, 0, z1)
    poly(
      [
        [a[0], a[1]],
        [b[0], b[1]],
        [c[0], c[1]],
        [d[0], d[1]],
      ],
      fill,
    )
  }

  function text(str: string, x: number, y: number, size: number, fill = '#fff'): void {
    g.font = `${Math.round(size)}px ${FONT}`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.lineJoin = 'round'
    g.lineWidth = Math.max(2, size * 0.24)
    g.strokeStyle = INK
    g.strokeText(str, x, y)
    g.fillStyle = fill
    g.fillText(str, x, y)
  }

  function burst(x: number, y: number, z: number, color: string, n: number, power = 1): void {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random()
      chunks.push({
        x,
        y,
        z,
        vx: Math.cos(a) * (0.6 + Math.random()) * power,
        vy: (1.5 + Math.random() * 2) * power,
        vz: (Math.random() * 2 + 1) * power,
        color,
        size: 0.05 + Math.random() * 0.06,
        life: 0.7 + Math.random() * 0.4,
      })
    }
  }

  const blockColor = (id: number) => BLOCK_COLORS[id % BLOCK_COLORS.length]!
  const LADDER_COLORS = ['#36d96b', '#7ad94a', '#c8dc3c', '#ffd23f', '#ffa53a', '#ff7a3a', '#ff4d5e', '#ff5fc8', '#a05cff']
  const ladderColor = (i: number) => LADDER_COLORS[i % LADDER_COLORS.length]!

  // ---- Things on the road --------------------------------------------------------------------

  function drawBlock(run: Run, id: number): void {
    const k = run.blocks.find((b) => b.id === id)
    if (!k || k.hp <= 0) return
    const ladder = k.ladder !== undefined
    const height = ladder ? BLOCK_H * 1.7 : BLOCK_H
    const hw = ladder ? EDGE + 0.27 : k.w / 2
    const color = ladder ? ladderColor(k.ladder!) : blockColor(k.id)
    const [lx, by, s] = P(k.x - hw, 0, k.z)
    const [rx, ty] = P(k.x + hw, height, k.z)
    const [blx, bty] = P(k.x - hw, height, k.z + BLOCK_DEEP)
    const [brx] = P(k.x + hw, height, k.z + BLOCK_DEEP)
    const line = lw(s)
    poly(
      [
        [lx, ty],
        [rx, ty],
        [brx, bty],
        [blx, bty],
      ],
      shade(color, 0.25),
      line,
    )
    poly(
      [
        [lx, ty],
        [rx, ty],
        [rx, by],
        [lx, by],
      ],
      color,
      line,
    )
    const hit = flashes.get(k.id)
    if (hit !== undefined && clock - hit < 0.07) {
      g.globalAlpha = 0.55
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
    const face = by - ty
    if (ladder) {
      text(`×${k.ladder! + 2}`, (lx + rx) / 2, ty + face * 0.38, face * 0.5)
      text(k.hp.toLocaleString('en-US'), (lx + rx) / 2, ty + face * 0.78, face * 0.26)
    } else {
      text(String(k.hp), (lx + rx) / 2, (ty + by) / 2 + face * 0.04, face * 0.6)
    }
  }

  function drawGun(run: Run, id: number): void {
    const gun = run.guns.find((q) => q.id === id)
    if (!gun || gun.taken) return
    const bob = Math.sin(clock * 4 + id) * 0.04
    const [sx, sy, s] = P(gun.x, 0, gun.z)
    // Shadow, a pad, and the gun floating over it.
    g.fillStyle = 'rgb(27 21 48 / 0.25)'
    g.beginPath()
    g.ellipse(sx, sy, (GUN_W / 2) * s, (GUN_W / 6) * s, 0, 0, Math.PI * 2)
    g.fill()
    const [, gy] = P(gun.x, 0.22 + bob, gun.z)
    const wpn = weapon(gun.tier)
    drawGunShape(sx, gy, GUN_W * s, wpn.color, lw(s))
    const hit = flashes.get(gun.id)
    // The tier badge, with a ring that fills as the gun takes damage toward the next tier.
    const [, badgeY] = P(gun.x, 0.62 + bob, gun.z)
    const r = Math.max(7 * dpr, 0.11 * s)
    g.beginPath()
    g.arc(sx, badgeY, r, 0, Math.PI * 2)
    g.fillStyle = hit !== undefined && clock - hit < 0.07 ? '#fff' : wpn.color
    g.fill()
    g.lineWidth = lw(s)
    g.strokeStyle = INK
    g.stroke()
    const charge = gun.charge / upgradeCost(gun.tier)
    if (charge > 0) {
      g.beginPath()
      g.arc(sx, badgeY, r + lw(s) * 1.6, -Math.PI / 2, -Math.PI / 2 + charge * Math.PI * 2)
      g.lineWidth = lw(s) * 1.6
      g.strokeStyle = '#fff'
      g.stroke()
    }
    text(String(gun.tier), sx, badgeY + r * 0.06, r * 1.3)
  }

  /** A side-on toy gun, `size` wide, centred on (x, y). */
  function drawGunShape(x: number, y: number, size: number, color: string, line: number): void {
    const u = size / 40
    const pts: [number, number][] = [
      [-20, -6],
      [16, -6],
      [16, 1],
      [-2, 1],
      [-6, 12],
      [-14, 12],
      [-11, 1],
      [-20, 1],
    ]
    poly(
      pts.map(([px, py]) => [x + px * u, y + py * u]),
      color,
      line,
    )
    poly(
      [
        [x + 16 * u, y - 4.5 * u],
        [x + 22 * u, y - 4.5 * u],
        [x + 22 * u, y - 0.5 * u],
        [x + 16 * u, y - 0.5 * u],
      ],
      shade(color, -0.25),
      line,
    )
  }

  function drawPlayer(run: Run): void {
    const [sx, sy, s] = P(run.x, 0, run.z)
    const lost = run.phase === 'lost'
    g.fillStyle = 'rgb(27 21 48 / 0.25)'
    g.beginPath()
    g.ellipse(sx, sy, PLAYER_W * 0.6 * s, PLAYER_W * 0.2 * s, 0, 0, Math.PI * 2)
    g.fill()
    const line = lw(s)
    const stride = run.phase === 'running' ? Math.sin(run.time * 18) : 0
    const bodyW = PLAYER_W * s
    const [, hip] = P(run.x, 0.16, run.z)
    const [, shoulder] = P(run.x, 0.42, run.z)
    const [, headY] = P(run.x, 0.5, run.z)
    // Legs.
    for (const side of [-1, 1]) {
      const lift = side * stride * 0.05 * s
      g.fillStyle = '#2a3b8f'
      g.lineWidth = line
      g.strokeStyle = INK
      g.beginPath()
      g.roundRect(sx + side * bodyW * 0.22 - bodyW * 0.14, hip - lift * 0.5, bodyW * 0.28, sy - hip - Math.abs(lift), bodyW * 0.1)
      g.fill()
      g.stroke()
    }
    // Body.
    g.fillStyle = lost ? '#9aa3b8' : '#3aa0ff'
    g.beginPath()
    g.roundRect(sx - bodyW / 2, shoulder, bodyW, hip - shoulder + bodyW * 0.1, bodyW * 0.28)
    g.fill()
    g.stroke()
    // Head.
    g.fillStyle = '#ffcf9e'
    g.beginPath()
    g.arc(sx, headY, bodyW * 0.32, 0, Math.PI * 2)
    g.fill()
    g.stroke()
    g.fillStyle = '#5a3a22'
    g.beginPath()
    g.arc(sx, headY - bodyW * 0.06, bodyW * 0.3, Math.PI * 1.05, Math.PI * 1.95)
    g.fill()
    // The gun, held up in front: we see its back end.
    const wpn = weapon(run.tier)
    const gw = bodyW * (0.36 + run.tier * 0.03)
    g.fillStyle = wpn.color
    g.beginPath()
    g.roundRect(sx + bodyW * 0.18, shoulder + bodyW * 0.05, gw, gw * 0.7, gw * 0.18)
    g.fill()
    g.stroke()
  }

  function drawBullet(x: number, z: number, tier: number): void {
    const [sx, sy, s] = P(x, 0.32, z)
    const r = Math.max(2 * dpr, 0.045 * s)
    g.beginPath()
    g.arc(sx, sy, r, 0, Math.PI * 2)
    g.fillStyle = weapon(tier).color
    g.fill()
    g.lineWidth = Math.max(1, r * 0.45)
    g.strokeStyle = INK
    g.stroke()
  }

  // ---- The road ------------------------------------------------------------------------------

  function drawWorld(run: Run): void {
    // Sky.
    const sky = g.createLinearGradient(0, 0, 0, horizon)
    sky.addColorStop(0, '#57b8f5')
    sky.addColorStop(1, '#c8ecff')
    g.fillStyle = sky
    g.fillRect(0, 0, w, horizon + 1)
    // Hills on the horizon, drifting a little with you.
    g.fillStyle = '#7fd38a'
    g.beginPath()
    g.moveTo(0, horizon + 1)
    for (let x = 0; x <= w; x += w / 24) {
      const t = x / w + camX * 0.05
      g.lineTo(x, horizon - (Math.sin(t * 9) * 0.5 + Math.sin(t * 23) * 0.25 + 0.9) * w * 0.035)
    }
    g.lineTo(w, horizon + 1)
    g.fill()
    // Ground, with bands that run past to show the speed.
    g.fillStyle = '#4fbf5a'
    g.fillRect(0, horizon, w, h - horizon)
    const near = camZ + 0.3
    const far = camZ + FAR
    for (let z = Math.floor(near / 6) * 6; z < far; z += 6) groundQuad(-12, 12, Math.max(z, near), z + 3, '#47b152')
    // Road, curbs, lane lines.
    groundQuad(-1, 1, near, far, '#c9c3da')
    for (let z = Math.floor(near / 2) * 2; z < far; z += 2) {
      const red = Math.round(z / 2) % 2 === 0 ? '#ff4d5e' : '#fff'
      groundQuad(-1.13, -1, Math.max(z, near), z + 2, red)
      groundQuad(1, 1.13, Math.max(z, near), z + 2, red)
    }
    for (let z = Math.floor(near / 4) * 4; z < far; z += 4) {
      groundQuad(-0.32, -0.28, Math.max(z, near), z + 1.6, '#fff')
      groundQuad(0.28, 0.32, Math.max(z, near), z + 1.6, '#fff')
    }
    // Road edges.
    for (const x of [-1.13, 1.13]) {
      const a = P(x, 0, near)
      const b = P(x, 0, far)
      g.beginPath()
      g.moveTo(a[0], a[1])
      g.lineTo(b[0], b[1])
      g.lineWidth = 2.5 * dpr
      g.strokeStyle = INK
      g.stroke()
    }
    // The finish line, and the ladder's floor.
    if (run.length > near - 2 && run.length < far) {
      for (let i = 0; i < 10; i++) {
        for (let j = 0; j < 2; j++) {
          groundQuad(-1 + i * 0.2, -0.8 + i * 0.2, run.length + j * 0.3, run.length + (j + 1) * 0.3, (i + j) % 2 ? '#fff' : INK)
        }
      }
    }
    if (roadEnd(run) > near) groundQuad(-1, 1, Math.max(run.length + 0.6, near), Math.min(roadEnd(run), far), '#ffe28a')
    // Fade the far end into the sky.
    const haze = g.createLinearGradient(0, horizon - 1, 0, horizon + h * 0.06)
    haze.addColorStop(0, 'rgb(200 236 255 / 0.9)')
    haze.addColorStop(1, 'rgb(200 236 255 / 0)')
    g.fillStyle = haze
    g.fillRect(0, horizon - 1, w, h * 0.06)
  }

  function drawHud(run: Run): void {
    // Progress along the road: a bar under the header, with the finish marked.
    const bw = Math.min(w * 0.62, 260 * dpr)
    const bx = (w - bw) / 2
    const by = 14 * dpr
    const bh = 10 * dpr
    g.lineWidth = 2.5 * dpr
    g.strokeStyle = INK
    g.fillStyle = 'rgb(255 255 255 / 0.6)'
    g.beginPath()
    g.roundRect(bx, by, bw, bh, bh / 2)
    g.fill()
    const p = progress(run)
    if (p > 0) {
      g.fillStyle = run.z >= run.length ? '#ffd23f' : '#36d96b'
      g.beginPath()
      g.roundRect(bx, by, Math.max(bh, bw * p), bh, bh / 2)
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
    // Your gun, under the bar.
    const wpn = weapon(run.tier)
    drawGunShape(bx + 14 * dpr, by + bh + 20 * dpr, 30 * dpr, wpn.color, 2 * dpr)
    g.font = `${Math.round(15 * dpr)}px ${FONT}`
    g.textAlign = 'left'
    g.textBaseline = 'middle'
    g.lineWidth = 4 * dpr
    g.strokeStyle = INK
    g.strokeText(wpn.name, bx + 36 * dpr, by + bh + 20 * dpr)
    g.fillStyle = '#fff'
    g.fillText(wpn.name, bx + 36 * dpr, by + bh + 20 * dpr)
    if (run.z >= run.length && run.phase === 'running') text(`×${run.mult}`, w - bx, by + bh + 22 * dpr, 26 * dpr, '#ffd23f')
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
        if (e.t === 'hit') flashes.set(e.id, clock)
        else if (e.t === 'gun-up') {
          flashes.set(e.id, clock)
          const gun = run.guns.find((q) => q.id === e.id)
          if (gun) floats.push({ text: 'UP!', x: gun.x, z: gun.z, age: 0, color: '#ffd23f' })
        } else if (e.t === 'break') {
          const ladder = e.ladder !== undefined
          const color = ladder ? ladderColor(e.ladder!) : blockColor(e.id)
          burst(e.x, BLOCK_H / 2, e.z, color, ladder ? 26 : 14, ladder ? 1.4 : 1)
          floats.push({ text: ladder ? `×${e.ladder! + 2}` : `+${e.value}`, x: ladder ? run.x : e.x, z: e.z, age: 0, color: ladder ? '#ffd23f' : '#fff' })
          if (ladder) shake = Math.max(shake, 0.25)
        } else if (e.t === 'lost') {
          shake = 0.5
          burst(e.x, 0.3, e.z + 0.2, '#3aa0ff', 18, 1.2)
        }
      }
    },

    draw(run, dt) {
      clock += dt
      camZ = run.z - CAM_BACK
      camX += (run.x * 0.35 - camX) * Math.min(1, dt * 8)
      // The road fills the width at the runner's feet (0.86 down); the camera rises until the
      // horizon sits about 0.3 down, as in the ads, so a tall phone looks down more steeply.
      f = 1.84 * w
      camUp = clamp((0.56 * h * CAM_BACK) / f, 1.6, 3)
      horizon = 0.86 * h - (f * camUp) / CAM_BACK
      shake = Math.max(0, shake - dt)
      g.save()
      if (shake > 0) g.translate((Math.random() - 0.5) * shake * 24 * dpr, (Math.random() - 0.5) * shake * 24 * dpr)

      drawWorld(run)

      // Everything on the road, far to near.
      const items: { z: number; draw: () => void }[] = []
      const near = camZ + 0.6
      const far = camZ + FAR
      for (const k of run.blocks) if (k.hp > 0 && k.z > near && k.z < far) items.push({ z: k.z, draw: () => drawBlock(run, k.id) })
      for (const q of run.guns) if (!q.taken && q.z > near && q.z < far) items.push({ z: q.z, draw: () => drawGun(run, q.id) })
      for (const b of run.bullets) items.push({ z: b.z, draw: () => drawBullet(b.x, b.z, b.tier) })
      items.push({ z: run.z, draw: () => drawPlayer(run) })
      for (const c of chunks) {
        items.push({
          z: c.z,
          draw: () => {
            const [sx, sy, s] = P(c.x, c.y, c.z)
            const size = Math.max(2 * dpr, c.size * s)
            g.globalAlpha = clamp(c.life * 2, 0, 1)
            g.fillStyle = c.color
            g.fillRect(sx - size / 2, sy - size / 2, size, size)
            g.lineWidth = Math.max(1, size * 0.15)
            g.strokeStyle = INK
            g.strokeRect(sx - size / 2, sy - size / 2, size, size)
            g.globalAlpha = 1
          },
        })
      }
      items.sort((a, b) => b.z - a.z)
      for (const it of items) it.draw()

      // Numbers that float up from what broke.
      for (const fl of floats) {
        const [sx, sy, s] = P(fl.x, 0.7 + fl.age * 1.2, fl.z)
        g.globalAlpha = clamp(1.6 - fl.age * 1.6, 0, 1)
        text(fl.text, sx, sy, Math.max(16 * dpr, Math.min(48 * dpr, 0.3 * s)), fl.color)
        g.globalAlpha = 1
      }

      g.restore()
      drawHud(run)

      // Move what is only for show.
      for (const c of chunks) {
        c.x += c.vx * dt
        c.y += c.vy * dt
        c.z += c.vz * dt
        c.vy -= 9 * dt
        if (c.y < 0) {
          c.y = 0
          c.vy *= -0.3
        }
        c.life -= dt
      }
      for (let i = chunks.length - 1; i >= 0; i--) if (chunks[i]!.life <= 0) chunks.splice(i, 1)
      for (const fl of floats) fl.age += dt
      for (let i = floats.length - 1; i >= 0; i--) if (floats[i]!.age > 1) floats.splice(i, 1)
      for (const [id, t] of flashes) if (clock - t > 0.2) flashes.delete(id)
    },
  }
}

/** A #rrggbb colour mixed toward white (amount > 0) or the outline colour (amount < 0). */
function shade(color: string, amount: number): string {
  const to = amount > 0 ? [255, 255, 255] : [0x1b, 0x15, 0x30]
  const a = Math.abs(amount)
  const rgb = [1, 3, 5].map((i, j) => Math.round(parseInt(color.slice(i, i + 2), 16) * (1 - a) + to[j]! * a))
  return `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}
