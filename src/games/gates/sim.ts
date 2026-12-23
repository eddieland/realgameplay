// Gate Rush, the rules: no picture, no clock, no chance outside the seed. A blob of helpers runs down
// a road (metres, z grows ahead), throwing gumballs as it goes. A gate that is hit climbs, so a bad
// gate is only one nobody has believed in yet. Whoever is in a gate when it passes gets its sum, so a
// wide blob can take two at once, and a wide blob cannot step round everything.

import { rng, type Rng } from '../rng.ts'

export const STEP = 1 / 60
export const SPEED = 6.4
/** Half the road, less the kerb. */
export const ROAD = 3.3
/** Half a gate, and where the two of a pair stand. */
export const GATE = 1.55, SIDE = 1.65
const STRAFE = 11, RANGE = 13, BALL = 24, RATE = 7
/** Hits that take a multiplier one up. */
const CLIMB = 9, TOP = 5
/** A pair trades places when the crowd is this near, and takes this long about it. */
export const SWAP_AT = 7.5, SWAP_FOR = 0.42
export const START = 10
const FIRST = 17, GAP = 9.6

export interface Gate {
  id: number
  op: '×' | '+'
  /** For `+`, below zero takes away. */
  value: number
  x: number
  /** Where it stands before it moves. */
  home: number
  fed: number
}
export interface Hazard {
  id: number
  kind: 'mob' | 'roller'
  x: number
  /** Half its width. */
  w: number
  /** Nappers left in a mob; how much of what it touches a roller takes, in percent. */
  k: number
}
export interface Row {
  z: number
  move: 'still' | 'slide' | 'swap'
  gates: Gate[]
  hazard: Hazard | null
  /** Seconds since a swap began, or -1. */
  swapping: number
  done: boolean
}
export interface Ball { x: number; z: number; from: number }
export interface Run {
  level: number
  seed: number
  rows: Row[]
  length: number
  /** The Duke's crowd at the end. */
  foes: number
  foes0: number
  n: number
  x: number
  z: number
  time: number
  phase: 'ready' | 'running' | 'clash' | 'won' | 'lost'
  balls: Ball[]
  reload: number
  shot: number
  owed: number
}
export type RunEvent =
  | { t: 'throw' }
  | { t: 'fed'; id: number; x: number; z: number; turned: boolean; up: boolean }
  | { t: 'thinned'; id: number; x: number; z: number }
  | { t: 'swap'; z: number }
  | { t: 'gate'; ids: number[]; before: number; after: number; z: number }
  | { t: 'hurt'; id: number; kind: Hazard['kind']; lost: number; x: number; z: number }
  | { t: 'finish' }
  | { t: 'clash'; k: number }
  | { t: 'won'; left: number; stars: 1 | 2 | 3 }
  | { t: 'lost'; short: number; early: boolean }

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
/** How wide a crowd this big stands: half of it. */
export const radius = (n: number): number => Math.min(2.25, 0.28 + 0.2 * Math.sqrt(Math.max(0, n)))
export const good = (g: Gate): boolean => g.op === '×' || g.value >= 0

/** The share of a round crowd at `x` that stands between `a` and `b`. */
export function share(x: number, r: number, a: number, b: number): number {
  const cum = (v: number) => {
    const u = clamp((v - x) / r, -1, 1)
    return 0.5 + (u * Math.sqrt(1 - u * u) + Math.asin(u)) / Math.PI
  }
  return Math.max(0, cum(b) - cum(a))
}

/** What a crowd of `n` at `x` comes out of a row's gates as. */
export function through(gates: readonly Gate[], n: number, x: number): number {
  const r = radius(n)
  let out = n
  for (const g of gates) {
    const f = share(x, r, g.x - GATE, g.x + GATE)
    out += g.op === '×' ? n * f * (g.value - 1) : g.value * f
  }
  return Math.max(0, Math.round(out))
}
export function hurt(h: Hazard, n: number, x: number): number {
  const r = radius(n)
  if (h.kind === 'roller') return Math.round(n * share(x, r, h.x - h.w, h.x + h.w) * (h.k / 100))
  // A mob comes at whoever is near: it only misses a crowd that is clear of it.
  const over = clamp((Math.min(x + r, h.x + h.w) - Math.max(x - r, h.x - h.w)) / 0.9, 0, 1)
  return Math.min(n, Math.round(h.k * over))
}

function layRow(r: Rng, level: number, i: number, z: number, id: () => number, n: number, last: Row['move']): { row: Row; best: number } {
  const plus = (lo: number, hi: number) => Math.max(3, Math.round(n * (lo + r() * (hi - lo))))
  const left = r() < 0.5 ? -1 : 1
  const gate = (op: Gate['op'], value: number, side: number): Gate => ({ id: id(), op, value, x: side * SIDE, home: side * SIDE, fed: 0 })
  const row: Row = { z, move: 'still', gates: [], hazard: null, swapping: -1, done: false }
  // The first rows say it plainly: a good one and a bad one.
  const roll = r()
  if (i === 0) row.gates = [gate('+', plus(0.8, 1.3), left), gate('+', -plus(0.3, 0.5), -left)]
  else if (level >= 3 && i % 3 === 2) {
    // Something in the way, on one side of the road.
    const roller = level >= 5 && r() < 0.5
    row.hazard = roller ? { id: id(), kind: 'roller', x: left * 1.85, w: 1.35, k: 60 } : { id: id(), kind: 'mob', x: left * 1.75, w: 1.2, k: plus(0.35, 0.6) }
    return { row, best: n }
  } else if (level >= 2 && roll < 0.3) row.gates = [gate('×', 2, left), gate('+', plus(0.5, 0.9), -left)]
  else if (roll < 0.55) row.gates = [gate('×', 2, left), gate('+', -plus(0.4, 0.9), -left)]
  else if (roll < 0.8) row.gates = [gate('+', plus(0.45, 0.7), left), gate('+', plus(0.2, 0.35), -left)]
  else row.gates = [gate('+', plus(0.4, 0.8), left), gate('+', -plus(0.5, 0.9), -left)]
  if (level >= 4 && i > 1 && last === 'still' && r() < Math.min(0.75, 0.3 + level * 0.04)) {
    row.move = level >= 6 && r() < 0.55 ? 'swap' : 'slide'
    if (row.move === 'slide') row.gates = [row.gates.find(good)!]
  }
  const best = Math.max(...row.gates.map((g) => (g.op === '×' ? n * g.value : n + g.value + 6)))
  return { row, best: Math.min(best, 400) }
}

function lay(level: number, seed: number): Run {
  const r = rng(seed * 7919 + level * 31)
  const count = Math.min(8, 3 + Math.ceil(level / 2)), rows: Row[] = []
  let ids = 0, n = START, last: Row['move'] = 'still'
  for (let i = 0; i < count; i++) {
    const { row, best } = layRow(r, level, i, FIRST + i * GAP, () => ids++, n, last)
    rows.push(row)
    n = Math.round(best)
    last = row.move
  }
  return { level, seed, rows, length: FIRST + count * GAP + 3, foes: 1, foes0: 1, n: START, x: 0, z: 0, time: 0, phase: 'ready', balls: [], reload: 0, shot: 0, owed: 0 }
}

/** How much of what a good player brings the Duke has: 1 would leave no room at all. */
export const demand = (level: number): number => 0.3 + 0.52 * (1 - Math.exp(-(level - 1) / 7))

/** Play a copy to the end of the road with somebody's hands on it. */
export function arrive(run: Run, hands: (run: Run) => number): number {
  const c = structuredClone(run)
  c.phase = 'running'
  // Six decisions a second are plenty, and a level is up at once.
  for (let i = 0, to = 0; c.phase === 'running'; i++) {
    if (i % 10 === 0) to = hands(c)
    step(c, STEP, to)
  }
  return c.n
}

/** A level: the Duke's crowd is measured against a good run at it, so every seed is fair, and standing
 *  still is never enough once the player knows the game. */
export function newRun(level: number, seed = level): Run {
  for (let k = 0; ; k++) {
    const run = lay(level, seed + k * 1009)
    const best = arrive(run, bot), lazy = arrive(run, () => 0)
    run.foes = run.foes0 = Math.max(5, Math.round(best * demand(level)))
    if (k > 30 || (best > START && (level < 3 || lazy < run.foes * 0.95))) return run
  }
}
/** The ad: fourteen helpers, one very good gate, one very bad one. */
export function newAd(): Run {
  const run = lay(1, 1)
  run.n = 14
  run.rows = [{ z: 15.5, move: 'still', swapping: -1, done: false, hazard: null, gates: [{ id: 0, op: '×', value: 5, x: -SIDE, home: -SIDE, fed: 0 }, { id: 1, op: '+', value: -13, x: SIDE, home: SIDE, fed: 0 }] }]
  run.length = 400
  run.foes = run.foes0 = 60
  return run
}
export const start = (run: Run): void => {
  if (run.phase === 'ready') run.phase = 'running'
}

export function step(run: Run, dt: number, to: number, feed = true): RunEvent[] {
  const out: RunEvent[] = []
  if (run.phase === 'clash') return clash(run, dt, out)
  if (run.phase !== 'running') return out
  run.time += dt
  const was = run.z, edge = Math.max(0.3, ROAD - radius(run.n) * 0.75)
  run.z += SPEED * dt
  run.x += clamp(clamp(to, -edge, edge) - run.x, -STRAFE * dt, STRAFE * dt)

  for (const row of run.rows) {
    if (row.done || row.z < run.z - 1) continue
    if (row.move === 'slide') for (const g of row.gates) g.x = g.home * Math.cos(run.time * 1.7)
    if (row.move === 'swap') {
      if (row.swapping < 0 && row.z - run.z < SWAP_AT) {
        row.swapping = 0
        out.push({ t: 'swap', z: row.z })
      }
      if (row.swapping >= 0) {
        row.swapping += dt
        const u = clamp(row.swapping / SWAP_FOR, 0, 1), e = u * u * (3 - 2 * u)
        for (const g of row.gates) g.x = g.home * (1 - 2 * e)
      }
    }
  }

  // Gumballs: from anywhere in the front of the crowd, straight ahead.
  run.reload -= dt
  if (feed && run.reload <= 0 && run.z < run.length - 2) {
    run.reload += 1 / RATE
    const k = run.shot++
    run.balls.push({ x: run.x + Math.sin(k * 2.4) * radius(run.n) * 0.45, z: run.z + 0.6, from: run.z })
    out.push({ t: 'throw' })
  }
  const worth = 1 + Math.floor(run.n / 22)
  run.balls = run.balls.filter((b) => {
    const from = b.z
    b.z += BALL * dt
    for (const row of run.rows) {
      if (row.done || row.z <= from || row.z > b.z) continue
      const g = row.gates.find((q) => Math.abs(q.x - b.x) < GATE)
      if (g) {
        const bad = !good(g)
        let up = true
        g.fed++
        if (g.op === '+') g.value += worth
        else if ((up = g.fed % CLIMB === 0 && g.value < TOP)) g.value++
        out.push({ t: 'fed', id: g.id, x: b.x, z: row.z, turned: bad && good(g), up })
        return false
      }
      const h = row.hazard
      if (h && Math.abs(h.x - b.x) < h.w && h.k > 0) {
        if (h.kind === 'mob') h.k = Math.max(0, h.k - worth)
        out.push({ t: 'thinned', id: h.id, x: b.x, z: row.z })
        return false
      }
    }
    return b.z - b.from < RANGE
  })

  for (const row of run.rows) {
    if (row.done || row.z > run.z || row.z <= was - 1) continue
    row.done = true
    const before = run.n
    if (row.hazard) {
      const lost = hurt(row.hazard, run.n, run.x)
      if (!lost) continue
      run.n -= lost
      out.push({ t: 'hurt', id: row.hazard.id, kind: row.hazard.kind, lost, x: row.hazard.x, z: row.z })
    } else {
      run.n = through(row.gates, run.n, run.x)
      const r = radius(before)
      out.push({ t: 'gate', ids: row.gates.filter((g) => share(run.x, r, g.x - GATE, g.x + GATE) > 0.12).map((g) => g.id), before, after: run.n, z: row.z })
    }
    if (run.n <= 0) {
      run.phase = 'lost'
      out.push({ t: 'lost', short: run.foes, early: true })
      return out
    }
  }
  if (run.z >= run.length) {
    run.phase = 'clash'
    run.balls = []
    out.push({ t: 'finish' })
  }
  return out
}

/** Crowd into crowd, one for one, until one of them is out. */
function clash(run: Run, dt: number, out: RunEvent[]): RunEvent[] {
  run.x += clamp(-run.x, -4 * dt, 4 * dt)
  const total = Math.min(run.foes0, run.foes0 - run.foes + run.n)
  run.owed += dt * Math.max(8, total / 2.2)
  const k = Math.min(Math.floor(run.owed), run.n, run.foes)
  if (k <= 0) return out
  run.owed -= k
  run.n -= k
  run.foes -= k
  out.push({ t: 'clash', k })
  if (run.foes <= 0 && run.n > 0) {
    run.phase = 'won'
    const over = run.n / run.foes0
    out.push({ t: 'won', left: run.n, stars: over >= 0.75 ? 3 : over >= 0.3 ? 2 : 1 })
  } else if (run.n <= 0) {
    run.phase = 'lost'
    out.push({ t: 'lost', short: Math.max(1, run.foes), early: false })
  }
  return out
}

/** A good player, for the tests, for filming, and to measure the Duke against: for the next row, the
 *  place that leaves the most of us, counting what the gumballs will add on the way. */
export function bot(run: Run): number {
  const row = run.rows.find((q) => !q.done && q.z > run.z)
  if (!row) return 0
  const eta = (row.z - run.z) / SPEED, late = row.move === 'swap'
  const at = (g: Gate) => (row.move === 'slide' ? g.home * Math.cos((run.time + eta) * 1.7) : late ? -g.home : g.x)
  const worth = 1 + Math.floor(run.n / 22), hits = Math.max(0, Math.min(eta, RANGE / SPEED) - 0.4) * RATE * (row.move === 'still' ? 0.95 : 0.45)
  let best = -1, to = 0
  for (let i = 0; i <= 24; i++) {
    const x = -2.7 + i * 0.225
    let n = run.n
    if (row.hazard) {
      const h = row.hazard, on = Math.abs(h.x - x) < h.w && h.kind === 'mob'
      n -= hurt(on ? { ...h, k: Math.max(0, h.k - worth * hits) } : h, n, x)
    } else n = through(row.gates.map((g) => {
      const fed = Math.abs(at(g) - x) < GATE ? hits : 0
      return { ...g, x: at(g), value: g.op === '+' ? g.value + worth * fed : Math.min(TOP, g.value + Math.floor(((g.fed % CLIMB) + fed) / CLIMB)) }
    }), n, x)
    const score = n - Math.abs(x - run.x) * 0.02
    if (score > best) {
      best = score
      to = x
    }
  }
  return to
}
