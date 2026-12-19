// `pnpm capture [name]`: after `pnpm build`, serve dist/, open each shot in headless Chromium,
// write screenshots to .captures/, and fail on a console error, an exception, or a page that
// did not draw what it should. A new game gets a shot here.

import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'

import { chromium, type Page } from 'playwright'

const DIST = join(import.meta.dirname, '..', 'dist')
const OUT = join(import.meta.dirname, '..', '.captures')
const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.map': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
}

interface Shot {
  name: string
  path: string
  /** The whole page, not only the window. */
  full?: boolean
  /** Do something in the page first; return anything that went wrong. */
  play?: (page: Page) => Promise<string[] | void>
}

const SHOTS: Shot[] = [
  {
    name: 'home',
    path: '/',
    full: true,
    play: async (page) => {
      const cards = await page.locator('.card').count()
      const games = await page.evaluate(() => window.realgameplay!.games().length)
      return cards === games ? [] : [`${cards} cards for ${games} games`]
    },
  },
  {
    name: 'game-soon',
    path: '/gates',
    play: async (page) => {
      const title = await page.locator('.gamebar .title').textContent()
      const problems = title === 'Gate Rush' ? [] : [`header title is ${title}`]
      if (!(await page.locator('.soon-stage .stamp').isVisible())) problems.push('no "not built yet" stage')
      return problems
    },
  },
  {
    name: 'help',
    path: '/pins',
    play: async (page) => {
      await page.click('[data-act="help"]')
      await page.waitForTimeout(150)
      if (!(await page.locator('.sheet').isVisible())) return ['the help sheet did not open']
    },
  },
  {
    name: 'back-to-home',
    path: '/fish',
    play: async (page) => {
      await page.click('.gamebar .back')
      await page.waitForTimeout(200)
      const route = await page.evaluate(() => window.realgameplay!.route().page)
      return route === 'home' ? [] : [`back went to ${route}`]
    },
  },
  {
    name: 'loadout-ready',
    path: '/loadout',
    play: async (page) => {
      await page.waitForSelector('.lo-canvas')
      const phase = await page.locator('.stage').getAttribute('data-phase')
      return phase === 'ready' ? [] : [`the run is ${phase} before anyone touched it`]
    },
  },
  {
    name: 'loadout-run',
    path: '/loadout',
    play: async (page) => {
      await page.waitForSelector('.lo-canvas')
      const box = (await page.locator('.stage').boundingBox())!
      const y = box.y + box.height * 0.75
      await page.mouse.move(box.x + box.width / 2, y)
      await page.mouse.down()
      // Over to the right lane (x 0.6 at 0.42 of the stage's width a unit): the open one on level 1.
      await page.mouse.move(box.x + box.width * (0.5 + 0.6 * 0.42), y, { steps: 8 })
      await page.waitForTimeout(2600)
      await page.mouse.up()
      const phase = await page.locator('.stage').getAttribute('data-phase')
      const score = await page.locator('.gamebar .score').textContent()
      const problems = phase === 'running' ? [] : [`the run is ${phase} after a few seconds`]
      if (!score || score.trim() === '0') problems.push('nothing scored in a few seconds')
      return problems
    },
  },
  {
    name: 'loadout-end',
    path: '/loadout',
    play: async (page) => {
      // Level 4 standing still in the middle runs into a block after about 12 seconds.
      await page.evaluate(() => localStorage.setItem('realgameplay:loadout:level', '4'))
      await page.reload()
      await page.waitForSelector('.lo-canvas')
      await page.locator('.stage').click()
      await page.waitForSelector('.lo-end:not([hidden])', { timeout: 40000 })
      await page.waitForTimeout(500)
      const phase = await page.locator('.stage').getAttribute('data-phase')
      return phase === 'won' || phase === 'lost' ? [] : [`the end card is up in phase ${phase}`]
    },
  },
  {
    name: 'missing',
    path: '/no-such-game',
    play: async (page) => {
      const route = await page.evaluate(() => window.realgameplay!.route().page)
      return route === 'missing' ? [] : [`an unknown path is ${route}`]
    },
  },
]

const VIEWPORTS = [
  { label: 'desktop', width: 1440, height: 900, deviceScaleFactor: 2 },
  { label: 'phone', width: 390, height: 844, deviceScaleFactor: 3 },
]

function serve(): Promise<{ url: string; close: () => void }> {
  const server = createServer((req, res) => {
    const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0]!)).replace(/^(\.\.[/\\])+/, '')
    let file = join(DIST, path)
    // As vercel.json does: a file if there is one, otherwise the page.
    if (!file.startsWith(DIST) || !existsSync(file) || statSync(file).isDirectory()) file = join(DIST, 'index.html')
    res.setHeader('content-type', TYPES[extname(file)] ?? 'application/octet-stream')
    createReadStream(file).pipe(res)
  })
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address()
      const port = typeof addr === 'object' && addr ? addr.port : 0
      resolve({ url: `http://127.0.0.1:${port}`, close: () => server.close() })
    })
  })
}

async function main(): Promise<void> {
  if (!existsSync(join(DIST, 'index.html'))) throw new Error('Run `pnpm build` first.')
  mkdirSync(OUT, { recursive: true })
  const only = process.argv[2]
  const { url, close } = await serve()
  const browser = await chromium.launch()
  const failures: string[] = []
  try {
    for (const vp of VIEWPORTS) {
      for (const shot of SHOTS.filter((s) => !only || s.name === only)) {
        const name = `${shot.name}-${vp.label}`
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          deviceScaleFactor: vp.deviceScaleFactor,
          isMobile: vp.label === 'phone',
          hasTouch: vp.label === 'phone',
        })
        const page = await context.newPage()
        const problems: string[] = []
        page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`))
        page.on('pageerror', (e) => problems.push(`exception: ${e.message}`))
        await page.goto(url + shot.path)
        await page.waitForFunction(() => window.realgameplay !== undefined, null, { timeout: 15000 })
        await page.evaluate(() => document.fonts.ready)
        await page.waitForTimeout(300)
        problems.push(...((await shot.play?.(page)) ?? []))
        await page.screenshot({ path: join(OUT, `${name}.png`), fullPage: shot.full ?? false, animations: 'disabled' })
        await context.close()
        console.log(`${problems.length ? 'FAIL' : 'ok  '} ${name}`)
        for (const p of problems) failures.push(`${name}: ${p}`)
      }
    }
  } finally {
    await browser.close()
    close()
  }
  if (failures.length) {
    console.error(failures.join('\n'))
    process.exit(1)
  }
}

await main()
