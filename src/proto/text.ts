// Fat outlined words and numbers, painted once and kept as textures.
import * as THREE from 'three'

export type Ink = { fill: [string, string]; line?: string; drop?: string }
export const INK = {
  white: { fill: ['#ffffff', '#dfe6ff'] } as Ink,
  gold: { fill: ['#fff27a', '#ffab00'] } as Ink,
  red: { fill: ['#ff8a7a', '#ff1f3d'] } as Ink,
  green: { fill: ['#e2ff7a', '#2fd63c'] } as Ink,
  blue: { fill: ['#c9fbff', '#19a8ff'] } as Ink,
}
const cache = new Map<string, { t: THREE.CanvasTexture; a: number }>()

export function word(text: string, ink: Ink = INK.white): { t: THREE.CanvasTexture; a: number } {
  const key = text + ink.fill.join() + (ink.line ?? '')
  const hit = cache.get(key)
  if (hit) return hit
  const S = 150, c = document.createElement('canvas'), g = c.getContext('2d')!
  const font = `${S}px "Lilita One", sans-serif`
  g.font = font
  const w = g.measureText(text).width
  c.width = Math.ceil(w + 76); c.height = 236
  g.font = font; g.textBaseline = 'middle'; g.textAlign = 'center'; g.lineJoin = 'round'
  const x = c.width / 2, y = 112, line = ink.line ?? '#1b1030'
  g.strokeStyle = g.fillStyle = line
  g.lineWidth = 50
  for (const d of [20, 14, 7, 0]) g.strokeText(text, x, y + d) // a thick outline that stands on a drop
  const f = g.createLinearGradient(0, y - S * 0.42, 0, y + S * 0.4)
  f.addColorStop(0, ink.fill[0]); f.addColorStop(1, ink.fill[1])
  g.fillStyle = f
  g.fillText(text, x, y)
  // a bevel: a bright upper edge, a glint across the top
  g.globalCompositeOperation = 'source-atop'
  g.save()
  g.beginPath(); g.rect(0, 0, c.width, y - S * 0.12); g.clip()
  g.lineWidth = 7; g.strokeStyle = 'rgba(255,255,255,.0)'
  g.globalAlpha = 0.4; g.fillStyle = '#fff'; g.fillText(text, x, y)
  g.restore()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  const o = { t, a: c.width / c.height }
  cache.set(key, o)
  return o
}

/** A number that floats in the world and always faces you. */
export class Label extends THREE.Sprite {
  constructor(top = true) {
    super(new THREE.SpriteMaterial({ transparent: true, depthTest: !top, depthWrite: false, toneMapped: false, fog: false }))
    this.renderOrder = 20
  }
  say(text: string, ink: Ink, h: number, tilt = 0): this {
    const w = word(text, ink)
    if (this.material.map !== w.t) { const first = !this.material.map; this.material.map = w.t; if (first) this.material.needsUpdate = true }
    this.material.rotation = tilt
    this.scale.set(h * w.a, h, 1)
    this.visible = h > 0.001
    return this
  }
}

/** Painted flashes: a cartoon star burst, a soft glow, speed lines. */
export function painted(kind: 'burst' | 'glow' | 'lines' | 'beam'): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')!
  g.translate(256, 256)
  if (kind === 'burst') {
    const star = (r: number, q: number, col: string, n = 11) => {
      g.beginPath()
      for (let i = 0; i < n * 2; i++) {
        const a = (i / (n * 2)) * Math.PI * 2, v = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1
        const d = i % 2 ? r * q : r * (0.72 + 0.28 * v)
        g.lineTo(Math.cos(a) * d, Math.sin(a) * d)
      }
      g.closePath(); g.fillStyle = col; g.fill()
    }
    star(250, 0.52, '#ff4a12'); star(212, 0.52, '#ff9d0a'); star(168, 0.54, '#ffe23a'); star(112, 0.6, '#fffbe0')
  } else if (kind === 'glow') {
    const f = g.createRadialGradient(0, 0, 0, 0, 0, 256)
    f.addColorStop(0, 'rgba(255,255,255,1)'); f.addColorStop(0.25, 'rgba(255,255,255,.55)'); f.addColorStop(0.6, 'rgba(255,255,255,.14)'); f.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = f; g.fillRect(-256, -256, 512, 512)
  } else if (kind === 'beam') {
    const f = g.createLinearGradient(0, 256, 0, -256)
    f.addColorStop(0, 'rgba(255,255,255,.95)'); f.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = f; g.fillRect(-256, -256, 512, 512)
    g.globalCompositeOperation = 'destination-in'
    const h = g.createLinearGradient(-256, 0, 256, 0)
    h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(0.5, 'rgba(0,0,0,1)'); h.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = h; g.fillRect(-256, -256, 512, 512)
  } else {
    for (let i = 0; i < 90; i++) {
      const v = (k: number) => Math.abs(Math.sin(i * k) * 43758.5453) % 1
      const a = (i / 90) * Math.PI * 2 + v(7.1) * 0.06, r0 = 165 + v(3.3) * 70, w = 0.004 + v(5.7) * 0.016
      g.beginPath(); g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a - w) * 370, Math.sin(a - w) * 370); g.lineTo(Math.cos(a + w) * 370, Math.sin(a + w) * 370)
      g.closePath(); g.fillStyle = 'rgba(255,255,255,.85)'; g.fill()
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
