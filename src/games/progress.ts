// What every game saves, under the same two keys, so the launcher can show it on the card:
// `level` (the level you are on, from 1) and `best` (the best score in one level). Storage can
// hold anything (an old version, a hand edit), so every read is checked.

import type { GameStore } from '../shell/types.ts'

export interface Progress {
  /** The level to play next. From 1. */
  readonly level: number
  /** The best score in one level. 0 until there is one. */
  readonly best: number
  /** A level was won with this score: the next level is saved. True if the score is a new best. */
  won(score: number): boolean
  /** Go to a level without winning one (a level select, a test). */
  setLevel(level: number): void
}

const whole = (v: unknown, least: number): number => (typeof v === 'number' && Number.isFinite(v) && v >= least ? Math.floor(v) : least)

export function progress(store: GameStore): Progress {
  let level = whole(store.get<unknown>('level', 1), 1)
  let best = whole(store.get<unknown>('best', 0), 0)
  return {
    get level() {
      return level
    },
    get best() {
      return best
    },
    won(score) {
      level += 1
      store.set('level', level)
      const points = whole(score, 0)
      if (points <= best) return false
      best = points
      store.set('best', best)
      return true
    },
    setLevel(n) {
      level = whole(n, 1)
      store.set('level', level)
    },
  }
}
