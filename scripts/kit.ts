// `pnpm capture kit [scene]`: the art kit's gallery (kit.html), built apart from the site into a
// scratch folder and shot at phone size, each scene at its own moment. It holds the kit to its
// budget, and says what each scene cost.

import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

import { chromium } from 'playwright'
import { build } from 'vite'

import { serve } from './serve.ts'

/** Shadow pass included. */
export const BUDGET = { triangles: 300_000, calls: 100 }

export async function captureKit(root: string, out: string, only?: string): Promise<string[]> {
  const dist = join(root, 'node_modules', '.cache', 'kit-gallery')
  await build({ root, logLevel: 'warn', build: { outDir: dist, emptyOutDir: true, sourcemap: false, rolldownOptions: { input: join(root, 'kit.html') } } })
  mkdirSync(out, { recursive: true })
  const { url, close } = await serve(dist)
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const failures: string[] = []
  try {
    let scenes = only ? [only] : ['run']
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
      await page.screenshot({ path: join(out, `${name}.png`), animations: 'disabled' })
      const left = await page.evaluate(() => window.kit!.close())
      if (left) problems.push('something was left on the stage after it closed')
      await page.close()
      console.log(`${problems.length ? 'FAIL' : 'ok  '} ${name}  ${Math.round(cost.triangles / 1000)}k triangles, ${cost.calls} draws, loaded in ${Math.round(cost.loaded)} ms, first picture at ${Math.round(cost.opened)} ms`)
      failures.push(...problems.map((p) => `${name}: ${p}`))
    }
  } finally {
    await browser.close()
    close()
  }
  return failures
}
