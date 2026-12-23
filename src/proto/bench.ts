import * as THREE from 'three'
import { Crowd, brenda, broth, ladle, midge, stockpot } from './cast.ts'
import { E, type Rig } from './rig.ts'
import { lights, shared } from './toon.ts'

export function bench(r: THREE.WebGLRenderer, env: THREE.Texture, view: string, _stage: HTMLElement) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#38b6ff'); scene.environment = env
  const sun = lights(scene); sun.position.set(-3, 6, 5); Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 4, bottom: -2 })
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: '#6a3cf0', roughness: 0.4 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor)
  const cam = new THREE.PerspectiveCamera(30, r.domElement.clientWidth / r.domElement.clientHeight, 0.1, 100)
  const look = (p: [number, number, number], at: [number, number, number]) => { cam.position.set(...p); cam.lookAt(...at) }
  shared.uRimDir.value.set(0.4, 0.6, -1).normalize()
  const put = (g: Rig, x: number, ry: number) => { g.root.position.x = x; g.root.rotation.y = ry; scene.add(g.root); return g }
  if (view === 'midge' || view === 'midgeface') {
    const a = midge(); put(a, 0, 0); a.express(E({ mouth: [0.6, 0.35, 0.5, 0], teeth: [0.1, 0], tongue: 0.8 })); if (view === 'midge') { a.root.position.x = -0.7; const b = midge(); put(b, 0.75, Math.PI * 0.8); b.express(E({})) }
    if (view === 'midge') look([0, 1.5, 9], [0, 0.95, 0]); else look([0.5, 1.4, 4.4], [0, 1.2, 0])
  } else if (view === 'broth') {
    const a = broth(); put(a, 0, -0.1); a.express(E({ up: [0.35, 0.35], slant: -0.5, mouth: [0.85, 0.16, 0.35, 0.12], tilt: [-0.25, -0.25] })); a.b.pot!.add(stockpot()); const l = ladle(); l.position.set(-1.6, 0.9, 0.3); scene.add(l); look([0.6, 1.8, 10.5], [0, 1.2, 0])
  } else {
    const c = new Crowd('mean', 4), d = new Crowd('scared', 4); c.set([{ x: -0.7, y: 0, z: 0, ry: 0.2, s: 1, phase: 1, stride: 1, up: 0 }, { x: -0.6, y: 1.4, z: 0, ry: Math.PI - 0.5, s: 1, phase: 1, stride: 0.5, up: 0 }]); d.set([{ x: 0.7, y: 0, z: 0, ry: -0.2, s: 1, phase: 2, stride: 1, up: 1 }]); scene.add(c.group, d.group)
    const b = brenda(); put(b, 0.7, 0.4); b.root.position.y = 1.4; b.express(E({ up: [0.25, 0.25], jaw: 1, pupil: 0.2, iris: 0.4 })); look([0, 1.6, 8], [0, 1.2, 0])
  }
  return () => r.render(scene, cam)
}
