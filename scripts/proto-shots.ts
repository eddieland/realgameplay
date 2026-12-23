// `tsx scripts/proto-shots.ts <out dir> name=query ...`: stills of proto.html at phone size, one page load each.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const [out, ...rest] = process.argv.slice(2)
const scale = Number(process.env.SCALE ?? 2)
const FINAL = ['1-hook=t=1.2', '2-hero-face=t=9.3&shot=face', '3-villain=t=0.8&shot=villain', '4-panic=t=4.9', '5-hit=t=6.5', '6-payoff=t=9.4', '7-fail=t=9.2&variant=fail', '8-cast=view=cast']
const shots = rest.length ? rest : FINAL
mkdirSync(out!, { recursive: true })
const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' })
await server.listen()
const url = server.resolvedUrls!.local[0]!
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: scale })
for (const s of shots) {
  const i = s.indexOf('='), name = s.slice(0, i), query = s.slice(i + 1), t = Date.now()
  const page = await ctx.newPage()
  page.on('console', (m) => !m.text().includes('ReadPixels') && (m.type() === 'error' || m.type() === 'warning') && console.log(name, m.type(), m.text().slice(0, 1500)))
  page.on('pageerror', (e) => console.log(name, 'exception', e.stack?.slice(0, 600)))
  await page.goto(`${url}proto.html?${query}`)
  await page.waitForFunction(() => window.ready === true, undefined, { timeout: 60000 }).catch((e) => console.log(name, String(e)))
  await page.screenshot({ path: join(out!, `${name}.png`), timeout: 120000 })
  console.log(name, JSON.stringify(await page.evaluate(() => window.stats)), `${Date.now() - t} ms`)
  await page.close()
}
await browser.close(); await server.close()
