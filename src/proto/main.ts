// proto.html?t=2.5&variant=win draws one moment; without `t` it plays. `view=<name>` is the workbench.
import '@fontsource/lilita-one'
import * as THREE from 'three'
import { shared, studio } from './toon.ts'

declare global { interface Window { ready?: boolean; stats?: unknown } }
const q = new URLSearchParams(location.search)
const stage = document.getElementById('stage')!
const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
const W = stage.clientWidth, H = stage.clientHeight
r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(W, H)
r.toneMapping = THREE.NoToneMapping // clipping keeps the colour; a film curve would grey it
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap
shared.uRes.value.set(W, H)
stage.appendChild(r.domElement)
await document.fonts.load('80px "Lilita One"')
const t0 = performance.now()
const env = studio(r)

let frame: (t: number) => void
if (q.has('view')) {
  const { bench } = await import('./bench.ts')
  frame = bench(r, env, q.get('view')!, stage)
} else {
  const { director } = await import('./direct.ts')
  frame = director(r, env, stage, q.get('variant') === 'fail' ? 'fail' : 'win')
}
const built = performance.now() - t0
if (q.has('t') || q.has('view')) {
  frame(Number(q.get('t') ?? 0))
  r.getContext().finish()
  window.stats = { built: Math.round(built), calls: r.info.render.calls, tris: r.info.render.triangles }
  window.ready = true
} else {
  const s = performance.now()
  r.setAnimationLoop(() => frame(((performance.now() - s) / 1000) % 10))
  window.ready = true
}
