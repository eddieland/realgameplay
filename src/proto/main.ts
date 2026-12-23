import '@fontsource/lilita-one/index.css'
import { castShot, lineup } from './castshot.ts'
import { G } from './mat.ts'
import { makeStage } from './stage.ts'
import { Story, type Variant } from './story.ts'

declare global { interface Window { __ready?: boolean; __info?: unknown; __seek?: (t: number, v: Variant, close?: string | null) => void } }

const q = new URLSearchParams(location.search), host = document.getElementById('stage')!
await document.fonts.load('40px "Lilita One"')
const t0 = performance.now(), st = makeStage(host), shot = q.get('shot')
if (shot === 'cast') castShot(st, q)
else if (shot === 'lineup') lineup(st, host)
else {
  const story = new Story(st, host), variant = (q.get('variant') ?? 'win') as Variant, still = q.has('t')
  const frame = (t: number) => { G.uTime.value = t; story.at(t, variant, q.get('close')); st.draw() }
  window.__seek = (t, v, close) => { G.uTime.value = t; story.at(t, v, close); st.draw(); Object.assign(window.__info as object, { calls: st.renderer.info.render.calls, tris: st.renderer.info.render.triangles }) }
  if (still) { frame(Number(q.get('t'))); frame(Number(q.get('t'))) } else {
    // The reel: win, then fail, then again.
    const go = (now: number) => {
      const t = ((now - t0) / 1000) % 20
      G.uTime.value = t
      story.at(t % 10, q.has('variant') ? variant : t < 10 ? 'win' : 'fail', q.get('close'))
      st.draw()
      requestAnimationFrame(go)
    }
    requestAnimationFrame(go)
  }
}
const top: [number, number, number, boolean][] = []
st.scene.traverseVisible((o) => { const m = o as import('three').InstancedMesh; if (m.isMesh) { const n = (m.geometry.index?.count ?? m.geometry.getAttribute('position').count) / 3; top.push([Math.round(n * (m.isInstancedMesh ? m.count : 1)), Math.round(n), m.isInstancedMesh ? m.count : 1, m.castShadow]) } })
if (q.has('top')) console.warn(JSON.stringify(top.sort((a, b) => b[0] - a[0]).slice(0, 22)))
window.__info = { ms: Math.round(performance.now() - t0), calls: st.renderer.info.render.calls, tris: st.renderer.info.render.triangles }
window.__ready = true
