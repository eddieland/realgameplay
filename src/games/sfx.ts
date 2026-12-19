// A few synthesised sounds any game can use: blips, pops, a chime, a fail and a win. No files.
// It follows the site's sound switch and goes quiet when the run ends. Browsers only allow audio
// after a tap or a key, so call `unlock()` from one.

import type { GameSound } from '../shell/types.ts'

export type SoundName = 'shot' | 'hit' | 'pop' | 'up' | 'equip' | 'fail' | 'win'

export interface Synth {
  unlock(): void
  play(name: SoundName): void
}

/** The shortest gap between two of the same sound, so a stream of hits does not turn into noise. */
const GAP: Partial<Record<SoundName, number>> = { shot: 0.07, hit: 0.05, pop: 0.04 }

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
      }
    },
  }
}
