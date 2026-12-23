import assert from 'node:assert/strict'
import { test } from 'node:test'

import { rng } from '../rng.ts'
import { arrive, bot, demand, GATE, good, newAd, newRun, radius, type Run, share, SIDE, start, STEP, step, through } from './sim.ts'

function play(run: Run, hands: (run: Run) => number): Run {
  start(run)
  for (let i = 0, to = 0; i < 60 * 90 && run.phase !== 'won' && run.phase !== 'lost'; i++) {
    if (i % 10 === 0) to = hands(run)
    step(run, STEP, to)
  }
  return run
}
/** Someone half watching the ad: at one row in three they drift wherever, late. */
function sloppy(seed: number): (run: Run) => number {
  const r = rng(seed), picks = new Map<number, number | null>()
  return (run) => {
    const row = run.rows.find((q) => !q.done && q.z > run.z)
    if (!row) return 0
    if (!picks.has(row.z)) picks.set(row.z, r() < 0.34 ? (r() < 0.5 ? -SIDE : SIDE) : null)
    return picks.get(row.z) ?? bot(run)
  }
}

test('a crowd takes the sum of the gates it stands in', () => {
  assert.ok(Math.abs(share(0, 2, -9, 0) - 0.5) < 1e-9)
  const pair = [{ id: 0, op: '×' as const, value: 3, x: -SIDE, home: 0, fed: 0 }, { id: 1, op: '+' as const, value: -20, x: SIDE, home: 0, fed: 0 }]
  assert.equal(through(pair, 10, -SIDE), 30)
  assert.equal(through(pair, 10, SIDE), 0)
  const both = through(pair, 60, 0)
  assert.ok(both > 40 && both < 120, `in the middle: ${both}`)
  assert.ok(radius(100) > radius(10) && radius(9999) < 2.5 && GATE > 1)
})

test('gumballs turn a bad gate into a good one', () => {
  const run = newAd()
  run.rows[0]!.gates[1]!.value = -4
  start(run)
  const events = []
  while (!run.rows[0]!.done) events.push(...step(run, STEP, SIDE))
  assert.ok(events.some((e) => e.t === 'fed' && e.turned))
  assert.ok(good(run.rows[0]!.gates[1]!) && run.n > 14)
})

test('the ad steers into the worse gate, and it hurts', () => {
  const run = newAd()
  start(run)
  while (!run.rows[0]!.done) step(run, STEP, SIDE, false)
  assert.ok(run.n >= 1 && run.n <= 3, `left ${run.n}`)
})

test('the same seed is the same run', () => {
  const a = play(newRun(7, 42), bot), b = play(newRun(7, 42), bot)
  assert.deepEqual(a, b)
  assert.notDeepEqual(newRun(7, 42).rows, newRun(7, 43).rows)
})

test('a good player clears every level, and idling stops working', () => {
  const table: string[] = [], wins: number[] = []
  for (const level of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20, 30]) {
    let casual = 0, idle = 0, need = 0, crowd = 0
    const seeds = 8
    for (let s = 0; s < seeds; s++) {
      const seed = level + s * 137, run = newRun(level, seed)
      const best = arrive(run, bot), fresh = () => structuredClone(run)
      need += run.foes / best / seeds
      crowd += best / seeds
      assert.equal(play(fresh(), bot).phase, 'won', `level ${level}, seed ${seed}`)
      if (play(fresh(), () => 0).phase === 'won') idle++
      for (let k = 0; k < 4; k++) if (play(fresh(), sloppy(s * 10 + k)).phase === 'won') casual++
    }
    wins.push(casual / seeds / 4)
    table.push(`${String(level).padStart(2)}  needs ${(need * 100).toFixed(0)}% of a good run (${crowd.toFixed(0)})   casual wins ${((casual / seeds / 4) * 100).toFixed(0)}%   idle wins ${idle}/${seeds}`)
    if (level >= 3) assert.equal(idle, 0, `idling clears level ${level}`)
  }
  console.log(table.join('\n'))
  for (let l = 1; l < 40; l++) assert.ok(demand(l + 1) > demand(l) && demand(l + 1) - demand(l) < 0.08 && demand(l) < 0.85)
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length
  assert.ok(mean(wins.slice(0, 4)) > mean(wins.slice(-4)) + 0.1, 'later levels ask for more')
  assert.ok(wins[0]! >= 0.6, 'level 1 forgives')
})
