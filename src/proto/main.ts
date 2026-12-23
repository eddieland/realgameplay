import '@fontsource/lilita-one/index.css'
import * as THREE from 'three'
import { castShot } from './castshot.ts'
import { makeStage } from './stage.ts'

declare global { interface Window { __ready?: boolean; __info?: unknown; __err?: string } }

const q = new URLSearchParams(location.search)
const host = document.getElementById('stage')!
await document.fonts.load('40px "Lilita One"')
const t0 = performance.now()
const st = makeStage(host)
if (q.get('shot') === 'cast') {
  castShot(st, q)
  st.draw()
}
window.__info = { ms: Math.round(performance.now() - t0), calls: st.renderer.info.render.calls, tris: st.renderer.info.render.triangles }
window.__ready = true
void THREE
