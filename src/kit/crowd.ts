// Hundreds of Nappers: two draws for the ones near enough to have faces, two for the rest. Each is
// a `Body` the game moves; the wobble, the hop, the flight and the splat are done here.

import * as THREE from 'three'

import { rng } from '../games/rng.ts'
import type { Model } from './format.ts'
import type { Fx } from './fx.ts'
import { toyMaterial } from './material.ts'

export interface Body {
  x: number
  y: number
  z: number
  yaw: number
  scale: number
  /** What it is up to. At `rest` it only breathes. `launch` sets `fly`; it lands as a splat. */
  mood: 'charge' | 'flee' | 'fly' | 'rest' | 'gone'
  phase: number
  tint: THREE.Color
  vx: number
  vy: number
  vz: number
  spin: number
  turn: number
  /** 1 is itself; `hit` flattens it for a moment. */
  squash: number
}

const TINTS = ['#ffffff', '#ffd0e0', '#ffc0a0', '#ffffff', '#ffe0ff'].map((c) => new THREE.Color(c))
/** One at rest is this much thinner from front to back: nobody sees it, but the shader does, and keeps it still. */
const SLIM = 0.96
const JAM = ['#ff2f6e', '#ff5aa0', '#ff2f9a']
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3()

export class Crowd {
  readonly object = new THREE.Group()
  readonly bodies: Body[] = []
  /** Nearer to the camera than this they have faces. */
  sharp = 11
  private readonly meshes: Record<'charge' | 'chargeFar' | 'flee' | 'fleeFar', THREE.InstancedMesh>
  private readonly random = rng(99)
  private readonly max: number
  private t = 0

  constructor(model: Model, max = 200, near = 20) {
    this.max = max
    const mat = toyMaterial({ side: THREE.DoubleSide }, {
      key: 'crowd',
      vert: `#ifdef USE_INSTANCING
        { // Jelly: the higher up, the further behind. Feet shuffle, fists shake; not at rest (see SLIM).
          float up = step(0.98, length(instanceMatrix[2].xyz) / length(instanceMatrix[0].xyz));
          float still = 0.15 + 0.85 * up;
          float ph = instanceMatrix[3].x * 2.3 + float(gl_InstanceID) * 1.7;
          float h = max(0.0, position.y - 0.1);
          transformed.x += sin(uTime * mix(2.0, 10.0, up) + ph) * 0.08 * h * h * still;
          transformed.z += cos(uTime * mix(2.0, 8.0, up) + ph) * 0.06 * h * h * still;
          float foot = 1.0 - smoothstep(0.08, 0.24, position.y);
          transformed.z += up * foot * sign(position.x) * sin(uTime * 15.0 + ph) * 0.16;
          float arm = smoothstep(0.42, 0.56, abs(position.x)) * (1.0 - smoothstep(0.9, 1.0, position.y));
          transformed.y += up * arm * sin(uTime * 17.0 + ph + sign(position.x)) * 0.09;
        }
        #endif`,
    })
    const make = (k: string, n: number, cast: boolean): THREE.InstancedMesh => {
      const o = new THREE.InstancedMesh(model[k]!, mat, n)
      o.frustumCulled = false
      o.castShadow = cast
      o.receiveShadow = true
      o.setColorAt(0, TINTS[0]!)
      o.count = 0
      this.object.add(o)
      return o
    }
    this.meshes = { charge: make('charge', near, false), chargeFar: make('chargeFar', max, false), flee: make('flee', near, false), fleeFar: make('fleeFar', max, false) }
  }

  get alive(): number {
    return this.bodies.reduce((n, b) => n + (b.mood === 'gone' || b.mood === 'fly' ? 0 : 1), 0)
  }

  add(x: number, z: number, o: Partial<Body> = {}): Body {
    const r = this.random
    const b: Body = { x, y: 0, z, yaw: 0, scale: 0.92 + r() * 0.22, mood: 'charge', phase: r() * 6.3, tint: TINTS[Math.floor(r() * 5)]!, vx: 0, vy: 0, vz: 0, spin: 0, turn: 0, squash: 1, ...o }
    const gap = this.bodies.findIndex((c) => c.mood === 'gone')
    if (gap >= 0) this.bodies[gap] = b
    else if (this.bodies.length < this.max) this.bodies.push(b)
    return b
  }
  /** A mob, `wide` across, its front row at `z`, jostling. */
  mob(n: number, z: number, wide: number, x = 0): Body[] {
    const r = this.random
    return Array.from({ length: n }, (_, i) => {
      const row = Math.floor(i / wide)
      return this.add(x + ((i % wide) - (wide - 1) / 2) * 0.95 + (row % 2) * 0.45 + (r() - 0.5) * 0.3, z - row * 0.85 - r() * 0.35, { yaw: (r() - 0.5) * 0.5 })
    })
  }
  /** Off the ground, screaming, to end as jam. */
  launch(b: Body, vx = (this.random() - 0.5) * 6, vy = 5 + this.random() * 5, vz = -2 - this.random() * 5): void {
    Object.assign(b, { mood: 'fly', vx, vy, vz, turn: (this.random() - 0.5) * 14 })
  }
  /** Gone, now, where it stands: a puddle, drops and a bit of hat. */
  splat(b: Body, fx: Fx): void {
    const c = JAM[Math.floor(this.random() * 3)]!
    fx.splat(b.x, b.z, b.scale * (0.75 + this.random() * 0.5), c)
    fx.burst([b.x, b.y + 0.5, b.z], { color: [c, '#ff9ac0'], count: 7, speed: 4.5, size: 0.1 })
    b.mood = 'gone'
  }
  /** A hit it survives. */
  hit(b: Body): void {
    b.squash = 0.55
  }
  clear(): void {
    this.bodies.length = 0
  }

  /** `eye` is the camera: the nearest get faces and better hats. */
  update(dt: number, fx: Fx, eye: THREE.Vector3): void {
    this.t += dt
    const n = { charge: 0, chargeFar: 0, flee: 0, fleeFar: 0 }
    for (const b of this.bodies) {
      if (b.mood === 'gone') continue
      b.squash += (1 - b.squash) * (1 - Math.exp(-dt * 12))
      let hop = 0, sq = b.squash
      if (b.mood === 'fly') {
        b.vy -= 17 * dt
        b.x += b.vx * dt
        b.y += b.vy * dt
        b.z += b.vz * dt
        b.spin += b.turn * dt
        if (b.y < 0 && b.vy < 0) {
          b.y = 0
          this.splat(b, fx)
          continue
        }
        sq *= 1.12
      } else if (b.mood === 'rest') sq *= 0.86 + 0.05 * Math.sin(this.t * 2.2 + b.phase)
      else {
        hop = Math.abs(Math.sin(this.t * (b.mood === 'flee' ? 11 : 7.5) + b.phase))
        sq *= 0.88 + 0.22 * hop
      }
      const scared = b.mood === 'flee' || b.mood === 'fly'
      const d = Math.hypot(b.x - eye.x, b.y - eye.y, b.z - eye.z)
      let k: keyof typeof n = scared ? 'flee' : 'charge'
      if (d > this.sharp || n[k] >= this.meshes[k].instanceMatrix.count) k = `${k}Far` as const
      const mesh = this.meshes[k], i = n[k]
      if (i >= mesh.instanceMatrix.count) continue
      n[k]++
      const w = b.scale / Math.sqrt(sq), y = b.y + hop * 0.32 * b.scale
      const rock = b.mood === 'rest' ? 0.12 : Math.sin(this.t * 7.5 + b.phase) * 0.13
      mesh.setMatrixAt(i, m.compose(p.set(b.x, y, b.z), q.setFromEuler(e.set(b.mood === 'fly' ? b.spin : 0.1 * hop - 0.1, b.yaw, b.mood === 'fly' ? b.spin * 0.6 : rock, 'YXZ')), s.set(w, b.scale * sq, b.mood === 'rest' ? w * SLIM : w)))
      mesh.setColorAt(i, b.tint)
      fx.shade(b.x, b.z, 0.62 * b.scale * Math.max(0.3, 1.1 - y * 0.25))
    }
    for (const k of Object.keys(n) as (keyof typeof n)[]) {
      const o = this.meshes[k]
      o.count = n[k]
      o.visible = n[k] > 0
      o.instanceMatrix.needsUpdate = true
      if (o.instanceColor) o.instanceColor.needsUpdate = true
    }
  }
  dispose(): void {
    this.object.removeFromParent()
    for (const o of Object.values(this.meshes)) o.dispose()
  }
}
