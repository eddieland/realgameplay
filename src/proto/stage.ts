// The camera, the light and the renderer that every shot shares.
import * as THREE from 'three'
import { G, studio } from './mat.ts'

export type Stage = {
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  sun: THREE.DirectionalLight
  /** World directions the rims come from. */
  rim: THREE.Vector3
  cool: THREE.Vector3
  look(from: THREE.Vector3, at: THREE.Vector3, fov: number, roll?: number): void
  shadowAt(x: number, z: number, r: number): void
  draw(): void
}

export function makeStage(host: HTMLElement): Stage {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true })
  renderer.setPixelRatio(Math.min(2, devicePixelRatio))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1.0
  host.append(renderer.domElement)
  const scene = new THREE.Scene()
  scene.environment = studio(renderer)
  scene.environmentIntensity = 0.62
  scene.fog = new THREE.Fog(0xffc48a, 38, 190)
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 260)
  scene.add(camera)
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.7)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.035
  sun.shadow.radius = 5
  scene.add(sun, sun.target)
  scene.add(new THREE.HemisphereLight(0xbcd8ff, 0xe8a878, 0.9))
  const size = () => {
    const w = host.clientWidth, h = host.clientHeight
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  size()
  addEventListener('resize', size)
  const st: Stage = {
    renderer, scene, camera, sun, rim: new THREE.Vector3(0.45, 0.55, -1), cool: new THREE.Vector3(-1, 0.15, -0.25),
    look(from, at, fov, roll = 0) {
      camera.position.copy(from)
      camera.up.set(0, 1, 0)
      camera.lookAt(at)
      camera.rotateZ(roll)
      if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix() }
      camera.updateMatrixWorld()
    },
    shadowAt(x, z, r) {
      sun.position.set(x - 5.5, 12, z + 7.5)
      sun.target.position.set(x, 0, z)
      const c = sun.shadow.camera
      if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 40; c.updateProjectionMatrix() }
    },
    draw() {
      G.uRimDir.value.copy(st.rim).normalize().transformDirection(camera.matrixWorldInverse)
      G.uCoolDir.value.copy(st.cool).normalize().transformDirection(camera.matrixWorldInverse)
      renderer.render(scene, camera)
    },
  }
  return st
}
