// Loadout Lane in the stage: the loop, the input, the overlays (ready, a new gun, the end card),
// the header readouts and saving the level reached.

import './loadout.css'

import type { MountGame } from '../../shell/types.ts'
import { synth } from '../sfx.ts'
import { EDGE, newRun, type Run, type RunEvent, start, STEP, step, weapon } from './sim.ts'
import { makeView } from './view.ts'

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const fmt = (n: number) => n.toLocaleString('en-US')

function must<T extends HTMLElement>(root: ParentNode, selector: string): T {
  const el = root.querySelector<T>(selector)
  if (!el) throw new Error(`missing ${selector}`)
  return el
}

const mount: MountGame = (ctx) => {
  const { stage, signal } = ctx
  stage.classList.add('lo')

  const canvas = document.createElement('canvas')
  canvas.className = 'lo-canvas'
  const ui = document.createElement('div')
  ui.className = 'lo-ui'
  ui.innerHTML = `
    <div class="lo-ready">
      <p class="lo-word lo-level"></p>
      <p class="lo-word lo-goal">Grab a better gun!</p>
      <div class="lo-hint" aria-hidden="true"><span class="lo-track"><span class="lo-finger"></span></span></div>
      <p class="lo-word lo-tip">Drag to start</p>
    </div>
    <p class="lo-word lo-toast" hidden></p>
    <div class="lo-end" hidden>
      <div class="lo-card" role="dialog" aria-live="polite">
        <p class="lo-word lo-title"></p>
        <p class="lo-sum"><span data-score></span> <span class="lo-x" data-mult></span></p>
        <p class="lo-total" data-total></p>
        <p class="lo-note" data-note></p>
        <button class="lo-btn" data-go></button>
      </div>
    </div>`
  stage.append(canvas, ui)

  const ready = must(ui, '.lo-ready')
  const toast = must(ui, '.lo-toast')
  const end = must(ui, '.lo-end')
  const go = must<HTMLButtonElement>(ui, '[data-go]')

  const view = makeView(canvas)
  const sfx = synth(ctx.sound, signal)
  void document.fonts?.load(`40px 'Lilita One'`).catch(() => {})

  let level = ctx.store.get('level', 1)
  let best = ctx.store.get('best', 0)
  let run: Run = newRun(level)
  let targetX = 0
  let keys = 0
  let shown = 0

  function reset(): void {
    run = newRun(level)
    targetX = 0
    must(ready, '.lo-level').textContent = `Level ${level}`
    ready.hidden = false
    end.hidden = true
    toast.hidden = true
    ctx.header.level(level)
    ctx.header.score(0)
    shown = 0
    stage.dataset.phase = run.phase
  }

  function begin(): void {
    if (run.phase !== 'ready') return
    start(run)
    ready.hidden = true
    stage.dataset.phase = run.phase
  }

  function say(text: string): void {
    toast.hidden = false
    toast.textContent = text
    toast.classList.remove('pop')
    void toast.offsetWidth // restart the animation
    toast.classList.add('pop')
  }

  function finish(won: boolean, total: number): void {
    stage.dataset.phase = run.phase
    const title = must(end, '.lo-title')
    title.textContent = won ? `Level ${level} clear!` : 'So close!'
    title.classList.toggle('lost', !won)
    must(end, '[data-score]').textContent = fmt(run.score)
    must(end, '[data-mult]').textContent = `×${run.mult}`
    must(end, '.lo-sum').hidden = !won
    must(end, '[data-total]').textContent = won ? fmt(total) : `${weapon(run.tier).name} wasn’t enough`
    must(end, '[data-total]').classList.toggle('small', !won)
    let note = `Best ${fmt(best)}`
    if (won) {
      if (total > best) {
        best = total
        ctx.store.set('best', best)
        note = 'New best!'
      }
      level += 1
      ctx.store.set('level', level)
    } else {
      note = 'Shoot the guns before you grab them: every hit makes them stronger.'
    }
    must(end, '[data-note]').textContent = note
    go.textContent = won ? 'Next level' : 'Try again'
    window.setTimeout(() => {
      if (signal.aborted || run.phase === 'ready') return
      end.hidden = false
      go.focus({ preventScroll: true })
    }, won ? 700 : 900)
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
          break
        case 'gun-up':
          sfx.play('up')
          break
        case 'equip':
          sfx.play('equip')
          say(`${weapon(e.tier).name}!`)
          break
        case 'finish':
          say('Break the walls!')
          break
        case 'won':
          sfx.play('win')
          finish(true, e.total)
          break
        case 'lost':
          sfx.play('fail')
          finish(false, 0)
          break
      }
    }
    if (run.score !== shown) {
      shown = run.score
      ctx.header.score(run.score)
    }
  }

  // Input: drag anywhere on the stage, or the arrow keys.
  let drag: { id: number; x0: number; t0: number } | null = null
  stage.addEventListener(
    'pointerdown',
    (e) => {
      if ((e.target as Element).closest('button')) return
      sfx.unlock()
      begin()
      if (run.phase !== 'running') return
      drag = { id: e.pointerId, x0: e.clientX, t0: targetX }
      stage.setPointerCapture?.(e.pointerId)
    },
    { signal },
  )
  stage.addEventListener(
    'pointermove',
    (e) => {
      if (!drag || e.pointerId !== drag.id) return
      targetX = clamp(drag.t0 + (e.clientX - drag.x0) / Math.max(1, stage.clientWidth * 0.42), -EDGE, EDGE)
    },
    { signal },
  )
  const release = (e: PointerEvent) => {
    if (drag && e.pointerId === drag.id) drag = null
  }
  stage.addEventListener('pointerup', release, { signal })
  stage.addEventListener('pointercancel', release, { signal })
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'ArrowLeft' || e.key === 'a') keys = -1
      else if (e.key === 'ArrowRight' || e.key === 'd') keys = 1
      else return
      sfx.unlock()
      begin()
      e.preventDefault()
    },
    { signal },
  )
  document.addEventListener(
    'keyup',
    (e) => {
      if ((e.key === 'ArrowLeft' || e.key === 'a') && keys < 0) keys = 0
      if ((e.key === 'ArrowRight' || e.key === 'd') && keys > 0) keys = 0
    },
    { signal },
  )
  go.addEventListener('click', () => reset(), { signal })

  // Size and loop.
  const fit = () => view.resize(stage.clientWidth, stage.clientHeight)
  const observer = new ResizeObserver(fit)
  observer.observe(stage)
  fit()

  let raf = 0
  let last = 0
  let acc = 0
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame)
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0
    last = now
    if (keys) targetX = clamp(targetX + keys * 2.4 * dt, -EDGE, EDGE)
    acc += dt
    while (acc >= STEP) {
      acc -= STEP
      const events = step(run, STEP, targetX)
      if (events.length) handle(events)
    }
    view.draw(run, dt)
  }
  const play = () => {
    if (raf) return
    last = 0
    raf = requestAnimationFrame(frame)
  }
  const stop = () => {
    cancelAnimationFrame(raf)
    raf = 0
    drag = null
    keys = 0
  }

  reset()
  play()

  return {
    pause: stop,
    resume: play,
    restart: reset,
    destroy() {
      stop()
      observer.disconnect()
      stage.classList.remove('lo')
      delete stage.dataset.phase
    },
  }
}

export default mount
