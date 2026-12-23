// Loadout Lane's screenshots: the level waiting, a few seconds of a run, and the end card.

import { atLevel, endCard, phase, type Shot } from '../../../scripts/shots.ts'

export const shots: Shot[] = [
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
      await atLevel(page, 'loadout', 4)
      await page.waitForSelector('.lo-canvas')
      await page.locator('.stage').click()
      const card = await endCard(page, 40000)
      await page.waitForTimeout(500)
      const now = await phase(page)
      const problems = now === card ? [] : [`the end card says ${card} in phase ${now}`]
      if (!(await page.locator('.end-btn').isVisible())) problems.push('the end card has no button')
      return problems
    },
  },
]
