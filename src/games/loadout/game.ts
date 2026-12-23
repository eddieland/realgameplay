// Loadout Lane in the stage: the level flow, the input, the sound, and the rules run at a fixed step
// inside the kit's story time (slow motion slows the rules too). The picture is view.ts.

import { loadKit, type Stage } from '../../kit/index.ts'
import type { MountGame } from '../../shell/types.ts'
import { levelFlow } from '../flow.ts'
import { buzz, clamp } from '../juice.ts'
import { synth } from '../sfx.ts'
import { bot } from './bot.ts'
import { EDGE, newRun, type Run, type RunEvent, start, STEP, step, weapon } from './sim.ts'
import { makeView } from './view.ts'

const kit = await loadKit({ cast: ['milo', 'grumbo', 'dumpling'], crowd: true, worlds: ['nod'] })

const fmt = (n: number) => n.toLocaleString('en-US')

const mount: MountGame = (ctx) => {
  const { stage: el, signal } = ctx
  let stage: Stage
  try {
    stage = kit.stage(ctx)
  } catch (err) {
    console.warn('No WebGL', err)
    el.innerHTML = '<p class="stage-note lo-note">Loadout Lane is drawn in 3D, and this browser has WebGL switched off or missing. Try another browser, or turn on hardware acceleration.</p>'
    return {}
  }

  const sfx = synth(ctx.sound, signal)
  let run: Run = newRun(1)
  let targetX = 0
  let keys = 0
  let acc = 0
  let playing = false
  /** The ending being acted out; the card comes after it, or at once if the player has seen enough. */
  let ending: (() => void) | null = null
  let since = 0

  const over = (): void => {
    const f = ending
    ending = null
    f?.()
  }
  const view = makeView(kit, stage, el, over)

  const flow = levelFlow(ctx, {
    load(level, _seed, f) {
      run = newRun(level)
      targetX = acc = since = 0
      ending = null
      view.reset(run, f.attempt > 1)
    },
    autoplay(on) {
      playing = on
      if (on) begin()
    },
  })

  function begin(): void {
    if (!flow.begin()) return
    start(run)
    targetX = 0
    view.begin()
    sfx.play('whoosh')
  }

  function handle(events: RunEvent[]): void {
    view.events(run, events)
    for (const e of events) {
      switch (e.t) {
        case 'shot':
          sfx.play('shot')
          break
        case 'hit':
          sfx.play('hit')
          break
        case 'break':
          sfx.play('pop')
          sfx.play('coin')
          buzz(18)
          break
        case 'gun-up':
          sfx.play('up')
          break
        case 'equip':
          sfx.play('equip')
          buzz(30)
          break
        case 'finish':
          sfx.play('boom')
          break
        case 'won': {
          sfx.play('win')
          const { total, score, mult } = e
          ending = () => flow.win({ score: total, stars: mult >= 7 ? 3 : mult >= 4 ? 2 : 1, note: `${fmt(score)} × ${mult}`, delay: 0 })
          break
        }
        case 'lost': {
          sfx.play('fail')
          buzz(60)
          const { name } = weapon(run.tier)
          ending = () => flow.lose({ note: `The ${name} wasn’t enough. Shoot a gun before you grab it: every hit makes it stronger.`, delay: 0 })
          break
        }
      }
    }
    ctx.header.score(run.score)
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
    const span = Math.max(1, el.clientWidth * 0.42)
    const want = drag.t0 + (e.clientX - drag.x0) / span
    targetX = clamp(want, -EDGE, EDGE)
    // Past the edge the finger takes its start along, so turning back answers at once.
    if (want !== targetX) drag.x0 = e.clientX - (targetX - drag.t0) * span
  })
  const release = (e: PointerEvent): void => {
    if (drag && e.pointerId === drag.id) drag = null
  }
  on('pointerup', release)
  on('pointercancel', release)
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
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

  const running = stage.play((dt) => {
    if (keys) targetX = clamp(targetX + keys * 2.4 * dt, -EDGE, EDGE)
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
      running.pause()
      drag = null
      keys = 0
    },
    resume: running.resume,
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
      delete el.dataset.gun
      delete el.dataset.cost
    },
  }
}

export default mount
