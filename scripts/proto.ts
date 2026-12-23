// Stills of the look prototype. `tsx scripts/proto.ts out.png "t=2&variant=win"` renders one moment;
// with no arguments it renders the eight stills to the folder in PROTO_OUT. Needs `vite --port 5183`.
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'

const BASE = process.env.PROTO_URL ?? 'http://localhost:5183/proto.html'
const STILLS: [string, string][] = [
  ['1-hook', 't=0.9'], ['2-hero-face', 't=3.9&close=clem'], ['3-villain', 't=1.2&close=baron'], ['4-panic', 't=3.7'],
  ['5-hit', 't=5.6'], ['6-payoff', 't=8.4'], ['7-fail', 't=7.6&variant=fail'], ['8-cast', 'shot=lineup'],
]
const args = process.argv.slice(2)
const jobs: [string, string][] = []
if (args.length >= 2) for (let i = 0; i + 1 < args.length; i += 2) jobs.push([args[i]!, args[i + 1]!])
else {
  const out = process.env.PROTO_OUT ?? '.captures/proto'
  mkdirSync(out, { recursive: true })
  for (const [n, s] of STILLS) if (!args[0] || n.startsWith(args[0])) jobs.push([`${out}/${n}.png`, s])
}
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const scale = Number(process.env.SCALE ?? 2)
for (const [file, query] of jobs) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: scale })
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GPU stall')) console.log(m.type(), m.text().slice(0, 1500)) })
  let dead = false
  page.on('pageerror', (e) => { dead = true; console.log('exception', e.message, e.stack?.slice(0, 600)) })
  await page.goto(`${BASE}?still=1&${query}`)
  while (!dead && !(await page.evaluate(() => window.__ready === true))) await page.waitForTimeout(150)
  if (dead) break
  await page.screenshot({ path: file, timeout: 120000 })
  console.log(file, JSON.stringify(await page.evaluate(() => window.__info)))
  await page.close()
}
await browser.close()
