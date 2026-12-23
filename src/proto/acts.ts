// How they act: Midge's and Broth's expressions, and the body moves shared by the shots.
import * as THREE from 'three'
import { E, type Expr, type Rig } from './rig.ts'

export const M = {
  calm: E({ mouth: [0.42, 0.06, 0.3, 0.08], teeth: [0.05, 0] }),
  shock: E({ up: [0, 0], eye: [1.1, 1.16], pupil: 0.14, iris: 0.34, brow: [0.8, 1.0], tilt: [0.25, 0.35], mouth: [0.46, 0.72, -0.12, 0], teeth: [0.13, 0], tongue: 0.7, jaw: 0.7 }),
  panic: E({ up: [0, 0], eye: [1.2, 1.12], pupil: 0.1, iris: 0.27, brow: [1.0, 1.15], tilt: [0.5, 0.55], mouth: [0.74, 1.02, -0.04, 0.03], teeth: [0.15, 0.1], tongue: 0.95, jaw: 1.3, wob: 0.35, square: 0.45 }),
  grit: E({ up: [0.3, 0.26], low: 0.22, slant: 0.8, pupil: 0.24, brow: [-0.35, -0.3], tilt: [-0.42, -0.42], mouth: [0.74, 0.42, 0.22, 0.12], teeth: [0.21, 0.2], square: 0.7, teethN: 5 }),
  smug: E({ up: [0.5, 0.36], pupil: 0.3, look: [0.3, 0.05], brow: [-0.15, 0.75], tilt: [-0.12, 0.15], mouth: [0.5, 0.14, 0.24, 0.3], teeth: [0.11, 0] }),
  joy: E({ up: [0.02, 0.02], low: 0.42, pupil: 0.36, iris: 0.66, brow: [0.65, 0.75], tilt: [0.12, 0.12], mouth: [0.76, 0.88, 0.28, 0.02], teeth: [0.15, 0], tongue: 1.1, jaw: 0.75, square: 0.1 }),
  heartbreak: E({ up: [0.2, 0.2], low: 0.1, slant: -0.85, pupil: 0.44, iris: 0.72, look: [0, 0.2], wet: 1, brow: [0.45, 0.45], tilt: [0.62, 0.62], mouth: [0.5, 0.26, -0.3, 0], teeth: [0, 0], tongue: 0.6, wob: 0.3, square: 0.1, jaw: 0.3 }),
  dead: E({ up: [0.55, 0.42], pupil: 0.2, iris: 0.5, look: [0.1, 0.3], brow: [0.1, 0.3], tilt: [0.4, 0.2], mouth: [0.36, 0.0, -0.4, 0.1] }),
}
export const B = {
  gloat: E({ up: [0.3, 0.3], low: 0.2, slant: 0.6, pupil: 0.27, iris: 0.52, look: [-0.1, -0.35], tilt: [-0.2, -0.2], brow: [-0.05, 0.1], mouth: [0.88, 0.3, 0.42, 0.06], teeth: [0.15, 0.0], tongue: 0.7, jaw: 0.35, teethN: 3 }),
  laugh: E({ up: [0.25, 0.25], low: 0.5, slant: 0.5, pupil: 0.27, iris: 0.52, tilt: [-0.05, -0.05], brow: [0.5, 0.5], mouth: [0.95, 0.5, 0.5, 0], teeth: [0.17, 0], tongue: 0.9, jaw: 0.9, teethN: 3 }),
  smug: E({ up: [0.56, 0.44], low: 0.24, slant: 0.2, pupil: 0.28, iris: 0.52, look: [0.05, 0.5], tilt: [-0.05, 0.2], brow: [-0.05, 0.9], mouth: [0.85, 0.13, 0.4, 0.2], teeth: [0.1, 0], teethN: 3 }),
  shock: E({ up: [0, 0], eye: [1.45, 1.6], pupil: 0.13, iris: 0.27, look: [0, -0.35], tilt: [0.5, 0.5], brow: [1.0, 1.1], mouth: [0.52, 0.62, -0.15, 0], teeth: [0.1, 0.08], tongue: 0.8, jaw: 1.2, wob: 0.6 }),
  roar: E({ up: [0.2, 0.2], slant: 1, pupil: 0.18, iris: 0.4, look: [0, -0.3], tilt: [-0.35, -0.35], brow: [-0.1, -0.1], mouth: [0.95, 0.72, -0.2, 0], teeth: [0.15, 0.13], tongue: 0.8, jaw: 1.1, teethN: 3 }),
  out: E({ up: [0.62, 0.35], pupil: 0.12, iris: 0.3, look: [0.4, 0.5], tilt: [0.5, 0.3], brow: [0.4, 0.6], mouth: [0.6, 0.35, -0.5, 0.1], teeth: [0.08, 0], tongue: 1.2, jaw: 0.5 }),
}
export const H = {
  panic: E({ up: [0, 0], eye: [1.4, 1.6], pupil: 0.11, iris: 0.26, brow: [0.9, 0.9], tilt: [0.5, 0.5], jaw: 1.1, mouth: [0.01, 0, 0, 0] }),
  proud: E({ up: [0.42, 0.42], pupil: 0.36, iris: 0.62, brow: [0.5, 0.5], tilt: [0.1, 0.1], jaw: 0.4, mouth: [0.01, 0, 0, 0] }),
  glare: E({ up: [0.5, 0.5], low: 0.1, slant: 0.5, pupil: 0.24, iris: 0.5, look: [-0.75, 0.05], brow: [-0.35, -0.35], tilt: [-0.35, -0.35], jaw: 0, mouth: [0.01, 0, 0, 0] }),
}
export type Mood = Expr

/** Midge's run: a bouncing ball with legs. `p` is the stride's phase, `k` how hard she runs. */
export function run(r: Rig, p: number, k = 1, lean = 0.22) {
  const b = r.b, s = Math.sin(p), c = Math.cos(p), up = Math.abs(Math.cos(p)), land = Math.pow(1 - up, 2)
  b.hips!.position.y += (up * 0.13 - 0.02) * k
  b.hips!.scale.set(1 + 0.07 * land * k, 1 - 0.1 * land * k + 0.05 * up * k, 1 + 0.07 * land * k)
  b.hips!.rotation.set(lean * 0.5, s * 0.22 * k, s * 0.05 * k); b.chest!.rotation.set(lean * 0.5, -s * 0.34 * k, -s * 0.07 * k)
  b.head!.rotation.set(-lean * 0.8 + 0.05 * c, s * 0.12 * k, -s * 0.06 * k)
  for (const q of [1, -1] as const) {
    const n = q > 0 ? 'L' : 'R', a = s * q
    b[`leg${n}`]!.rotation.x = -a * 1.25 * k - 0.15; b[`shin${n}`]!.rotation.x = Math.max(0, -c * q * 1.5 + 0.35) * k; b[`foot${n}`]!.rotation.x = -a * 0.4 * k
    b[`arm${n}`]!.rotation.set(a * 1.15 * k, 0, -q * 0.35, 'ZXY'); b[`fore${n}`]!.rotation.set(-1.5 * k, q * 0.4, 0)
    b[`fing${n}`]!.scale.setScalar(0.72); b[`fing${n}`]!.rotation.z = -q * 0.8
  }
  floppy(r, p, k)
}
/** Whatever is soft lags behind the bounce. */
export function floppy(r: Rig, p: number, k = 1) {
  const b = r.b, l = Math.sin(2 * p - 1.1)
  b.puffR!.rotation.set(-0.12 * k, 0, -0.22 * l * k); b.puffL!.rotation.set(-0.12 * k, 0, 0.26 * l * k)
  b.puffR!.scale.setScalar(1 + 0.05 * l * k); b.puffL!.scale.setScalar(1 - 0.05 * l * k)
  b.quiff!.rotation.set(0.2 * l * k, 0, 0.15 * l * k)
}
export const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
/** Both hands on the cannon. `gun` sits in Midge's own space. */
export function hold(r: Rig, gun: THREE.Object3D, kick = 0) {
  gun.position.set(-0.2, 0.44 + kick * 0.03, 0.34 - kick * 0.16); gun.rotation.set(-kick * 0.12 - 0.05, 0.03, 0); gun.updateMatrix()
  const at = (x: number, y: number, z: number) => v3(x, y, z).multiply(gun.scale).applyMatrix4(new THREE.Matrix4().compose(gun.position, gun.quaternion, v3(1, 1, 1)))
  r.reach('armR', 'foreR', 'handR', at(-0.1, -0.12, -0.2), v3(-1, -0.4, -0.6), new THREE.Euler(0.3, 0.5, -1.7)); r.reach('armL', 'foreL', 'handL', at(0.16, -0.06, 0.4), v3(1, -0.6, 0), new THREE.Euler(0, -0.4, 1.5))
}
/** Broth's idle: breathing belly, jowls and all. */
export function loom(r: Rig, t: number, k = 1) {
  const b = r.b, s = Math.sin(t * 5)
  b.belly!.scale.set(1 + 0.03 * s * k, 1 - 0.03 * s * k, 1 + 0.05 * s * k); b.chest!.position.y += 0.015 * s * k
  b.head!.rotation.set(0.05, 0.04 * Math.sin(t * 2.1), 0.05 * Math.sin(t * 2.5) * k)
}
