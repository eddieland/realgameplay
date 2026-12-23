// A few synthesised sounds any game can use: blips, pops, a chime, a fail and a win, and a note
// that climbs with a combo. No files.
// It follows the site's sound switch and goes quiet when the run ends. Browsers only allow audio
// after a tap or a key, so call `unlock()` from one.

import type { GameSound } from '../shell/types.ts'

export type SoundName =
  | 'shot'
  | 'hit'
  | 'pop'
  | 'up'
  | 'equip'
  | 'fail'
  | 'win'
  | 'tap'
  | 'tick'
  | 'coin'
  | 'whoosh'
  | 'boom'
  | 'splash'
  | 'wrong'
  | 'star'

export interface Synth {
  unlock(): void
  play(name: SoundName): void
  /** One note of a rising scale: step 0, 1, 2... climbs a pentatonic ladder. For combos and counts. */
  note(step: number): void
}

/** The shortest gap between two of the same sound, so a stream of hits does not turn into noise. */
const GAP: Partial<Record<SoundName, number>> = { shot: 0.07, hit: 0.05, pop: 0.04, tap: 0.03, tick: 0.03, coin: 0.04, splash: 0.08, boom: 0.08 }

/** A major pentatonic ladder from C5, in semitones: it never sounds wrong however fast it climbs. */
const LADDER = [0, 2, 4, 7, 9]

export function synth(sound: GameSound, signal: AbortSignal): Synth {
  let ac: AudioContext | null = null
  const last = new Map<SoundName, number>()
  signal.addEventListener('abort', () => void ac?.close().catch(() => {}), { once: true })

  function tone(freq: number, to: number, dur: number, type: OscillatorType, vol: number, delay = 0): void {
    if (!ac) return
    const t = ac.currentTime + delay
    const osc = ac.createOscillator()
    const gain = ac.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t)
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur)
    gain.gain.setValueAtTime(vol, t)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc.connect(gain).connect(ac.destination)
    osc.start(t)
    osc.stop(t + dur + 0.02)
  }

  return {
    unlock() {
      if (signal.aborted || typeof AudioContext === 'undefined') return
      ac ??= new AudioContext()
      if (ac.state === 'suspended') void ac.resume().catch(() => {})
    },
    play(name) {
      if (sound.muted || !ac || ac.state !== 'running') return
      const now = ac.currentTime
      if (now - (last.get(name) ?? -1) < (GAP[name] ?? 0)) return
      last.set(name, now)
      switch (name) {
        case 'shot':
          return tone(900, 500, 0.04, 'square', 0.025)
        case 'hit':
          return tone(220, 140, 0.05, 'square', 0.04)
        case 'pop':
          return tone(520, 1200, 0.12, 'triangle', 0.18)
        case 'up':
          tone(660, 660, 0.08, 'square', 0.06)
          return tone(990, 990, 0.1, 'square', 0.06, 0.07)
        case 'equip':
          ;[523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.12, 'square', 0.07, i * 0.06))
          return
        case 'fail':
          return tone(300, 60, 0.6, 'sawtooth', 0.15)
        case 'win':
          ;[523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.18, 'triangle', 0.18, i * 0.09))
          return
        case 'tap':
          return tone(700, 520, 0.05, 'triangle', 0.12)
        case 'tick':
          return tone(1400, 1100, 0.03, 'square', 0.03)
        case 'coin':
          tone(1319, 1319, 0.07, 'square', 0.05)
          return tone(1760, 1760, 0.14, 'square', 0.05, 0.06)
        case 'whoosh':
          return tone(240, 900, 0.18, 'sine', 0.1)
        case 'boom':
          tone(160, 36, 0.4, 'sawtooth', 0.2)
          return tone(90, 30, 0.5, 'sine', 0.3)
        case 'splash':
          tone(900, 240, 0.16, 'triangle', 0.1)
          return tone(520, 180, 0.22, 'sine', 0.1, 0.04)
        case 'wrong':
          tone(220, 196, 0.14, 'square', 0.07)
          return tone(165, 147, 0.22, 'square', 0.07, 0.12)
        case 'star':
          tone(1047, 1047, 0.09, 'triangle', 0.14)
          return tone(1568, 1568, 0.2, 'triangle', 0.14, 0.08)
      }
    },
    note(step) {
      if (sound.muted || !ac || ac.state !== 'running') return
      const n = Math.max(0, Math.min(24, Math.floor(step)))
      const semis = LADDER[n % LADDER.length]! + 12 * Math.floor(n / LADDER.length)
      const f = 523.25 * 2 ** (semis / 12)
      tone(f, f, 0.12, 'triangle', 0.14)
    },
  }
}
