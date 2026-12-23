// The gallery page: `/kit.html?scene=hit`. Left alone it plays the scene over and over; a capture
// freezes it and asks for one moment, always the same one.

import '@fontsource/lilita-one/400.css'

import { loadKit, type Stage } from '../index.ts'
import { SCENES, type SceneName } from './scenes.ts'

const asked = new URLSearchParams(location.search)
const name = (asked.get('scene') ?? 'run') as SceneName
const scene = SCENES[name] ?? SCENES.run
const el = document.querySelector<HTMLElement>('#stage')!
const from = performance.now()

const kit = await loadKit({ cast: ['milo', 'grumbo', 'dumpling'], crowd: true, worlds: ['nod'] })
const loaded = performance.now() - from
await document.fonts.load('40px "Lilita One"')

let over = new AbortController()
let stage: Stage
function open(): void {
  over.abort()
  over = new AbortController()
  stage = kit.stage({ stage: el, signal: over.signal })
  stage.frame = scene.open(kit, stage)
}
open()

declare global {
  interface Window {
    kit?: {
      scenes: string[]
      sheet: boolean
      /** Play the scene to `t` seconds (its own moment, if not said), draw it, and say what it cost. */
      moment(t?: number): { triangles: number; calls: number; quality: string | undefined }
      loaded: number
      opened: number
      close(): number
    }
  }
}
const still = asked.has('still')
const loop = (): void => {
  const f = stage.frame!, mine = stage
  mine.play((dt) => {
    f(dt)
    if (mine.time < scene.at + 3) return
    open()
    loop()
  })
}
if (!still) {
  loop()
  const nav = document.createElement('nav')
  nav.innerHTML = Object.keys(SCENES).map((s) => `<a href="?scene=${s}">${s}</a>`).join('')
  document.body.append(nav)
}
let opened = 0
if (still) {
  stage!.step(0)
  stage!.draw()
  opened = performance.now() - from
}
window.kit = {
  scenes: Object.keys(SCENES),
  sheet: 'sheet' in scene,
  loaded,
  opened,
  moment(t = scene.at) {
    const n = Math.ceil(t * 60)
    for (let i = 0; i < n; i++) stage.step(1 / 60)
    stage.draw()
    return { ...stage.cost, quality: el.querySelector<HTMLElement>('.kit')?.dataset.quality }
  },
  close() {
    over.abort()
    return el.childElementCount
  },
}
