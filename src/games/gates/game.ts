// Gate Rush in the stage: the level flow, the input, the sound, and the rules run at a fixed step
// inside the kit's story time (slow motion slows the rules too). Before the first touch the fake
// cursor plays an ad of the game, very badly. The picture is view.ts.

import { type Kit, loadKit } from '../../kit/index.ts'
import type { MountGame } from '../../shell/types.ts'
import { levelFlow } from '../flow.ts'
import { buzz, clamp } from '../juice.ts'
import { synth } from '../sfx.ts'
import { bot, newAd, newRun, ROAD, type Run, type RunEvent, start, STEP, step } from './sim.ts'
import { makeView } from './view.ts'

let kit: Kit
export const ready = async (): Promise<void> => {
  kit = await loadKit({ cast: ['milo', 'grumbo'], crowd: true, worlds: ['nod'] })
}

const fmt = (n: number) => n.toLocaleString('en-US')
/** One take of the ad, in seconds. */
const TAKE = 5

const mount: MountGame = (ctx) => {
  const { stage: el, signal } = ctx
  const stage = kit.stage(ctx)
  const sfx = synth(ctx.sound, signal)
  let run: Run = newRun(1), ad: Run | null = null
  let adTime = 0
  let targetX = 0, keys = 0, acc = 0, since = 0
  let playing = false, paused = false
  /** The ending being acted out; the card comes after it, or at once if the player has seen enough. */
  let ending: (() => void) | null = null

  const over = (): void => {
    const f = ending
    ending = null
    f?.()
  }
  const view = makeView(kit, stage, el, over)

  const flow = levelFlow(ctx, {
    load(level, seed, f) {
      run = newRun(level, seed)
      ad = newAd()
      targetX = acc = since = adTime = 0
      ending = null
      view.reset(ad, run, f.attempt > 1)
    },
    autoplay(on) {
      playing = on
      if (on) begin()
    },
  })

  function begin(): void {
    if (!flow.begin()) return
    ad = null
    targetX = acc = 0
    start(run)
    view.begin(run)
    ctx.header.score(run.n)
    sfx.play('whoosh')
  }

  function handle(events: RunEvent[]): void {
    view.events(run, events)
    for (const e of events) {
      switch (e.t) {
        case 'throw':
          sfx.play('shot')
          break
        case 'fed':
          sfx.play(e.turned ? 'equip' : 'tick')
          if (e.turned) buzz(20)
          break
        case 'thinned':
          sfx.play('hit')
          break
        case 'swap':
          sfx.play('whoosh')
          break
        case 'gate':
          sfx.play(e.after >= e.before ? 'up' : 'wrong')
          buzz(e.after >= e.before ? 20 : 50)
          break
        case 'hurt':
          sfx.play('splash')
          buzz(45)
          break
        case 'finish':
          sfx.play('boom')
          break
        case 'clash':
          sfx.play('pop')
          break
        case 'won': {
          sfx.play('win')
          const { left, stars } = e
          ending = () => flow.win({ score: left, stars, note: `${fmt(left)} Errands left over. One donut. This will be a meeting.`, delay: 0 })
          break
        }
        case 'lost': {
          sfx.play('fail')
          buzz(60)
          const note = e.early ? 'Nobody left to carry you. If a red number is bigger than your crowd, stay out of it.' : `${fmt(e.short)} Nappers too many. A red number smaller than your crowd is a bargain: line up early and feed it.`
          const title = e.early ? 'Flattened!' : e.short <= run.foes0 * 0.15 ? 'So close!' : 'Not even close!'
          ending = () => flow.lose({ title, note, delay: 0 })
          break
        }
      }
    }
    ctx.header.score(run.n)
  }

  // Input: drag anywhere on the stage, or the arrow keys.
  let drag: { id: number; x0: number; t0: number } | null = null
  const on = <K extends keyof HTMLElementEventMap>(type: K, fn: (e: HTMLElementEventMap[K]) => void) => el.addEventListener(type, fn, { signal })
  on('pointerdown', (e) => {
    if ((e.target as Element).closest('button')) return
    sfx.unlock()
    if (ending && since > 1.2) return over()
    begin()
    if (run.phase !== 'running') return
    drag = { id: e.pointerId, x0: e.clientX, t0: targetX }
    el.setPointerCapture?.(e.pointerId)
  })
  on('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return
    const span = Math.max(1, el.clientWidth) / 7.4
    const want = drag.t0 + (e.clientX - drag.x0) / span
    targetX = clamp(want, -ROAD, ROAD)
    // Past the edge the finger takes its start along, so turning back answers at once.
    if (want !== targetX) drag.x0 = e.clientX - (targetX - drag.t0) * span
  })
  const release = (e: PointerEvent): void => {
    if (drag && e.pointerId === drag.id) drag = null
  }
  on('pointerup', release)
  on('pointercancel', release)
  document.addEventListener('keydown', (e) => {
    if (paused || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === 'ArrowLeft' || e.key === 'a') keys = -1
    else if (e.key === 'ArrowRight' || e.key === 'd') keys = 1
    else return
    sfx.unlock()
    begin()
    e.preventDefault()
  }, { signal })
  document.addEventListener('keyup', (e) => {
    if ((e.key === 'ArrowLeft' || e.key === 'a') && keys < 0) keys = 0
    if ((e.key === 'ArrowRight' || e.key === 'd') && keys > 0) keys = 0
  }, { signal })

  /** The ad, take after take, until someone cannot watch it any more. */
  function advertise(ad: Run, dt: number): void {
    if (el.dataset.beat !== 'demo') return
    start(ad)
    adTime += dt
    const to = view.lesson(adTime)
    acc += dt
    while (acc >= STEP) {
      acc -= STEP
      // It pulls up after the gate, to look at what it has done.
      if (adTime < 3.7) view.events(ad, step(ad, STEP, to))
    }
  }

  const running = stage.play((dt) => {
    if (ad) {
      advertise(ad, dt)
      view.frame(ad, dt)
      if (adTime > TAKE) {
        adTime = 0
        view.take((ad = newAd()))
      }
      return
    }
    if (keys) targetX = clamp(targetX + keys * 8 * dt, -ROAD, ROAD)
    acc += dt
    while (acc >= STEP) {
      acc -= STEP
      if (playing) targetX = bot(run)
      const events = step(run, STEP, targetX)
      if (events.length) handle(events)
    }
    if (ending) since += dt
    view.frame(run, dt)
  })

  // For screenshots: hold the clock and step it by hand, so a picture is of an exact moment however
  // slowly this machine draws. Runs for `seconds`, or up to a beat of the story, then draws once.
  on('film' as never, ((e: CustomEvent<{ seconds: number; until?: string }>) => {
    running.pause()
    const { seconds, until } = e.detail
    for (let i = Math.round(seconds * 60); i > 0 && (!until || el.dataset.beat !== until); i--) stage.step(1 / 60)
    stage.draw()
    el.dataset.cost = JSON.stringify(stage.cost)
  }) as never)

  return {
    pause() {
      paused = true
      running.pause()
      drag = null
      keys = 0
    },
    resume() {
      paused = false
      running.resume()
    },
    restart() {
      over() // a level already won stays won
      flow.restart()
    },
    destroy() {
      if (ending) {
        over()
        ctx.end.hide()
      }
      running.destroy()
      delete el.dataset.beat
      delete el.dataset.cost
    },
  }
}

export default mount
