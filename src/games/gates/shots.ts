// Gate Rush's screenshots. Headless Chromium draws WebGL slowly, so nothing here waits on a clock on
// the wall: `film` steps the game's own, and each shot is a moment of the story.

import type { Page } from 'playwright'

import { atLevel, autoplay, endCard, phase, score, type Shot } from '../../../scripts/shots.ts'
import { newRun, reader } from './sim.ts'

/** The art kit's budget (docs/art-kit.md). */
const TRIANGLES = 300_000, DRAWS = 100

/** Move the story on by this many seconds, or up to a beat of it, and draw. Says which beat it is at. */
const film = (page: Page, seconds: number, until?: string): Promise<string> =>
  page.evaluate((detail) => {
    const stage = document.querySelector<HTMLElement>('.stage')!
    stage.dispatchEvent(new CustomEvent('film', { detail }))
    return stage.dataset.beat ?? ''
  }, { seconds, until })
const until = async (page: Page, beat: string, seconds: number): Promise<string[]> =>
  (await film(page, seconds, beat)) === beat ? [] : [`never got to "${beat}" in ${seconds} seconds of play`]

async function open(page: Page, level = 1): Promise<void> {
  // Take the clock on the game's first frame, from inside the page: a slow machine could be past the
  // hook by the time a call from here arrives.
  await page.addInitScript(() => {
    const timer = setInterval(() => {
      const stage = document.querySelector<HTMLElement>('.stage[data-beat]')
      stage?.dispatchEvent(new CustomEvent('film', { detail: { seconds: 0 } }))
      if (stage?.dataset.cost) clearInterval(timer)
    }, 8)
  })
  await atLevel(page, 'gates', level)
  await page.waitForSelector('.stage[data-cost]')
}
async function budget(page: Page): Promise<string[]> {
  const cost = JSON.parse((await page.locator('.stage').getAttribute('data-cost')) ?? '{}') as { triangles: number; calls: number }
  return cost.triangles <= TRIANGLES && cost.calls <= DRAWS ? [] : [`over the budget: ${cost.triangles} triangles, ${cost.calls} draws`]
}

/** The dearest picture of a stretch of play: one every so many seconds, up to a beat of the story. */
async function dearest(page: Page, every: number, beat: string, most: number): Promise<string[]> {
  const over = new Set<string>()
  for (let s = 0; s < most; s += every) {
    const at = await film(page, every, beat)
    for (const p of await budget(page)) over.add(`${p}, at "${at}"`)
    if (at === beat) return [...over]
  }
  return [...over, `never got to "${beat}" in ${most} seconds of play`]
}

export const shots: Shot[] = [
  {
    // The first second, before anyone touches it.
    name: 'gates-hook',
    path: '/gates',
    play: async (page) => {
      await open(page)
      const beat = await film(page, 1)
      return [...(beat === 'hook' ? [] : [`the hook is ${beat}`]), ...(await budget(page))]
    },
  },
  {
    // The hand has a ×5 in front of it, and other plans.
    name: 'gates-ad',
    path: '/gates',
    play: async (page) => {
      await open(page)
      const problems = await until(page, 'demo', 4)
      await film(page, 1.95)
      const now = await phase(page)
      if (now !== 'ready') problems.push(`the run is ${now} before anyone touched it`)
      return [...problems, ...(await budget(page))]
    },
  },
  {
    // A real finger, dragging.
    name: 'gates-run',
    path: '/gates',
    play: async (page) => {
      await open(page)
      const box = (await page.locator('.stage').boundingBox())!, y = box.y + box.height * 0.75
      await page.mouse.move(box.x + box.width / 2, y)
      await page.mouse.down()
      // To the gate with the better sign.
      await page.mouse.move(box.x + box.width * (0.5 + Math.sign(reader(newRun(1))) * 0.22), y, { steps: 5 })
      await film(page, 3)
      await page.mouse.up()
      const problems = (await phase(page)) === 'running' ? [] : [`the run is ${await phase(page)} after a few seconds`]
      if ((await score(page)) === 10) problems.push('no gate changed the crowd')
      return [...problems, ...(await budget(page))]
    },
  },
  {
    name: 'gates-clash',
    path: '/gates',
    play: async (page) => {
      await open(page, 6)
      await autoplay(page)
      const problems = await until(page, 'clash', 40)
      await film(page, 0.9)
      return [...problems, ...(await budget(page))]
    },
  },
  {
    // The bot plays the level through, to the donut.
    name: 'gates-win',
    path: '/gates',
    play: async (page) => {
      // A late level, for the biggest crowds there are, and what they cost all the way.
      await open(page, 20)
      await autoplay(page)
      const problems = [...(await dearest(page, 2, 'clash', 40)), ...(await dearest(page, 0.4, 'feast', 12))]
      await film(page, 1)
      return [...problems, ...(await budget(page))]
    },
  },
  {
    name: 'gates-loss',
    path: '/gates',
    play: async (page) => {
      // Level 4 and nobody steering.
      await open(page, 4)
      await page.keyboard.press('ArrowLeft')
      const problems = await until(page, 'floor', 60)
      await film(page, 2.6)
      return [...problems, ...(await budget(page))]
    },
  },
  {
    name: 'gates-end',
    path: '/gates',
    play: async (page) => {
      await open(page, 4)
      await page.keyboard.press('ArrowLeft')
      const problems = await until(page, 'floor', 60)
      await film(page, 5)
      const card = await endCard(page), now = await phase(page)
      if (now !== card || card !== 'lost') problems.push(`the end card says ${card} in phase ${now}`)
      if (!(await page.locator('.end-btn').isVisible())) problems.push('the end card has no button')
      return problems
    },
  },
]
