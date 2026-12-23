// `pnpm capture kit [scene]`: the art kit's gallery (kit.html), built apart from the site into a
// scratch folder and shot at phone size, each scene at its own moment. It holds the kit to its
// budget, and says what each scene cost. `game` is not a scene but the docs' example in the shell.

import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

import { chromium, type Browser } from 'playwright'
import { build } from 'vite'

import { serve } from './serve.ts'

/** Shadow pass included. */
export const BUDGET = { triangles: 300_000, calls: 100 }

export async function captureKit(root: string, out: string, only?: string): Promise<string[]> {
  const dist = join(root, 'node_modules', '.cache', 'kit-gallery')
  await build({ root, logLevel: 'warn', build: { outDir: dist, emptyOutDir: true, sourcemap: false, rolldownOptions: { input: join(root, 'kit.html') } } })
  mkdirSync(out, { recursive: true })
  const { url, close } = await serve(dist)
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'] })
  const failures: string[] = []
  try {
    let scenes = only === 'game' ? [] : only ? [only] : ['run']
    for (let i = 0; i < scenes.length; i++) {
      const scene = scenes[i]!, name = `kit-${scene}-phone`, problems: string[] = []
      const page = await browser.newPage({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2 })
      page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`))
      page.on('pageerror', (e) => problems.push(`exception: ${e.message}`))
      await page.goto(`${url}/kit.html?still&quality=0&scene=${scene}`)
      await page.waitForFunction(() => window.kit !== undefined, null, { timeout: 60000 })
      const cost = await page.evaluate(() => ({ ...window.kit!.moment(), loaded: window.kit!.loaded, opened: window.kit!.opened, sheet: window.kit!.sheet, scenes: window.kit!.scenes }))
      if (!only && i === 0) scenes = cost.scenes
      if (!cost.sheet && (cost.triangles > BUDGET.triangles || cost.calls > BUDGET.calls)) problems.push('over the budget')
      problems.push(...cost.wrong)
      await page.screenshot({ path: join(out, `${name}.png`), animations: 'disabled' })
      if (scene === 'cast') {
        const shot = () => page.screenshot({ animations: 'disabled' })
        const before = await shot()
        await page.evaluate(() => window.kit!.blink())
        if (!before.equals(await shot())) problems.push('it looks different after the WebGL context was lost and came back')
      }
      const left = await page.evaluate(() => window.kit!.close())
      if (left) problems.push('something was left on the stage after it closed')
      await page.close()
      console.log(`${problems.length ? 'FAIL' : 'ok  '} ${name}  ${Math.round(cost.triangles / 1000)}k triangles, ${cost.calls} draws, loaded in ${Math.round(cost.loaded)} ms, first picture at ${Math.round(cost.opened)} ms`)
      failures.push(...problems.map((p) => `${name}: ${p}`))
    }
    if (!only || only === 'game') failures.push(...(await captureGame(browser, url, out)))
  } finally {
    await browser.close()
    close()
  }
  return failures
}

declare const gc: () => void

/** The example game, through the shell: what goes wrong between the two. */
async function captureGame(browser: Browser, url: string, out: string): Promise<string[]> {
  const problems: string[] = []
  const open = async (before: string) => {
    const page = await browser.newPage({ viewport: { width: 390, height: 780 } })
    page.on('pageerror', (e) => problems.push(`exception: ${e.message}`))
    await page.addInitScript(before)
    return page
  }

  // One shape fails to download, once.
  const page = await open(`
    window.drew = []
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (kind, o) {
      if (kind.startsWith('webgl')) window.drew.push(new WeakRef(this))
      return get.call(this, kind, o)
    }`)
  await page.route('**/kit-milo*', (r) => r.abort(), { times: 1 })
  await page.goto(`${url}/kit.html?game`)
  await page.click('[data-retry]')
  // Help opens before the first frame: there is a picture behind it all the same.
  await page.click('[data-act="help"]')
  // (`waitForSelector` would keep hold of the canvas, and count as a leak below.)
  const works = await page.locator('.kit canvas').waitFor({ timeout: 30000 }).then(() => true, () => false)
  await page.screenshot({ path: join(out, 'kit-game-phone.png') })
  if (!works) problems.push('Try again did not start the game after a download failed')
  else {
    await page.click('[data-close]')
    for (let i = 0; i < 5; i++) {
      await page.waitForTimeout(600)
      await page.click('[data-act="restart"]')
    }
    await page.waitForTimeout(600)
    await page.evaluate(() => window.leave!())
    const alive = await page.evaluate(async () => {
      for (let i = 0; i < 5; i++) {
        await new Promise((done) => setTimeout(done, 100))
        gc()
      }
      return (window as unknown as { drew: WeakRef<object>[] }).drew.filter((x) => x.deref()).length
    })
    if (alive) problems.push(`${alive} of 6 renderers were still in memory after the game was left`)
  }
  await page.close()

  const bare = await open('HTMLCanvasElement.prototype.getContext = () => null')
  await bare.goto(`${url}/kit.html?game`)
  const said = await bare.waitForSelector('[data-retry]', { timeout: 30000 }).then(() => bare.locator('.stage').textContent(), () => null)
  await bare.screenshot({ path: join(out, 'kit-game-no-webgl-phone.png') })
  if (!said?.includes('WebGL')) problems.push(`without WebGL the stage says ${said}`)
  await bare.close()

  console.log(`${problems.length ? 'FAIL' : 'ok  '} kit-game-phone`)
  return problems.map((p) => `kit-game-phone: ${p}`)
}
