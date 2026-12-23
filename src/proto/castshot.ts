import * as THREE from 'three'
import { Crowd, FACES, makeBaron, makeClem, makeCrouton } from './cast.ts'
import type { FaceName } from './face.ts'
import type { Stage } from './stage.ts'

/** Every character on a turntable: ?shot=cast&who=clem&face=joy&yaw=0.4&zoom=face */
export function castShot(st: Stage, q: URLSearchParams): void {
  const who = q.get('who') ?? 'clem', yaw = Number(q.get('yaw') ?? 0.35)
  st.scene.background = new THREE.Color(0x4fc3e8)
  st.scene.fog = null
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 40), new THREE.MeshStandardMaterial({ color: 0xffc46b, roughness: 0.6 }))
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  st.scene.add(floor)
  const faces = (q.get('face') ?? 'calm').split(',') as FaceName[]
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  const head = q.get('zoom') === 'face'
  if (who === 'beet') {
    const c = new Crowd(8)
    c.set([-0.55, 0.55].map((x, i) => ({ x, y: 0, z: 0, yaw, s: 1, phase: i * 2 + 1, run: 1, raise: 0.8, wob: 1, shock: i === 1 })))
    st.scene.add(c.group)
    st.look(V(0, 1.1, 5), V(0, 0.7, 0), 38)
    st.shadowAt(0, 0, 4)
    return
  }
  const make = { clem: makeClem, baron: makeBaron, crouton: makeCrouton }[who]!
  const H = { clem: 2.2, baron: 4.2, crouton: 0.8 }[who]!, F = { clem: 1.5, baron: 2.0, crouton: 0.5 }[who]!, S = { clem: 1.15, baron: 3, crouton: 0.62 }[who]!
  const cols = faces.length > 1 ? 2 : 1, rows = Math.ceil(faces.length / cols)
  const list = head ? faces : faces.slice(0, 1)
  const a = make()
  st.scene.add(a.group)
  a.group.rotation.y = yaw
  const p = a.rig.rest()
  p.headR = [Number(q.get('nod') ?? 0), Number(q.get('turn') ?? 0), 0]
  st.shadowAt(0, 0, H)
  const w = st.renderer.domElement.clientWidth, h = st.renderer.domElement.clientHeight
  if (!head) { a.act(p, FACES[list[0]!]); st.look(V(0, H * 0.62, H * 2.5), V(0, H * 0.5, 0), 34); return }
  st.renderer.autoClear = false
  st.renderer.setScissorTest(true)
  list.forEach((f, i) => {
    const W = w / cols, HH = h / rows
    st.renderer.setViewport((i % cols) * W, h - HH * (1 + Math.floor(i / cols)), W, HH)
    st.renderer.setScissor((i % cols) * W, h - HH * (1 + Math.floor(i / cols)), W, HH)
    st.camera.aspect = W / HH; st.camera.updateProjectionMatrix()
    a.act(p, FACES[f])
    st.look(V(0, F + S * 0.1, S * 3.6), V(0, F, 0), (2 * Math.atan((S * 0.5) / Math.min(1, W / HH) / (S * 3.6)) * 180) / Math.PI)
    st.renderer.clear()
    st.draw()
  })
}

export function lineup(_st: Stage, _host: HTMLElement): void {}
