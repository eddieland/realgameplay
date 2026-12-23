import assert from 'node:assert/strict'
import { test } from 'node:test'

import { arrive, bot, casual, GATE, good, lesson, mercy, newAd, newRun, radius, reader, type Run, share, SIDE, start, STEP, step, through } from './sim.ts'

function play(run: Run, hands: (run: Run) => number): Run {
  start(run)
  for (let i = 0, to = 0; i < 60 * 90 && run.phase !== 'won' && run.phase !== 'lost'; i++) {
    if (i % 10 === 0) to = hands(run)
    step(run, STEP, to)
  }
  return run
}
/** Always takes the gate whose sign says the least. */
const worst = (run: Run): number => {
  const row = run.rows.find((q) => !q.done && q.z > run.z), says = (g: Run['rows'][number]['gates'][number]) => (g.op === '×' ? run.n * (g.value - 1) : g.value)
  if (!row) return 0
  return row.hazard ? row.hazard.x : row.gates.reduce((a, b) => (says(b) < says(a) ? b : a)).x
}
/** The levels as they ship: the seed is the level's number. */
const LEVELS = Array.from({ length: 30 }, (_, i) => i + 1), shipped = LEVELS.map((level) => newRun(level))
const wins = (run: Run, hands: (run: Run) => number): boolean => play(structuredClone(run), hands).phase === 'won'

test('a crowd takes the sum of the gates it stands in', () => {
  assert.ok(Math.abs(share(0, 2, -9, 0) - 0.5) < 1e-9)
  const pair = [{ id: 0, op: '×' as const, value: 3, x: -SIDE, home: 0, fed: 0, red: false }, { id: 1, op: '+' as const, value: -20, x: SIDE, home: 0, fed: 0, red: false }]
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

test('the ad wins a gate over, then steers into the other one, and it hurts', () => {
  const run = newAd()
  start(run)
  while (!run.rows[0]!.done) step(run, STEP, lesson(run.time))
  assert.ok(run.rows[0]!.gates[0]!.value > 15, `the first gate says ${run.rows[0]!.gates[0]!.value}`)
  assert.ok(run.n >= 1 && run.n <= 4, `left ${run.n}`)
})

test('the same seed is the same run', () => {
  const a = play(newRun(7, 42), bot), b = play(newRun(7, 42), bot)
  assert.deepEqual(a, b)
  assert.notDeepEqual(newRun(7, 42).rows, newRun(7, 43).rows)
})

test('parking on any side of the road loses, and so does the worse gate', () => {
  for (const run of shipped) {
    for (const x of [-SIDE, 0, SIDE]) assert.ok(!wins(run, () => x), `standing at ${x} clears level ${run.level}`)
    assert.ok(!wins(run, worst), `the worse gates clear level ${run.level}`)
  }
})

test('going by the signs clears the first levels, and thinking beats parking everywhere', () => {
  for (const run of shipped) {
    if (run.level <= 5) assert.ok(wins(run, reader), `reading the signs loses level ${run.level}`)
    const best = arrive(run, bot), parked = Math.max(...[-SIDE, 0, SIDE].map((x) => arrive(run, () => x)))
    assert.ok(wins(run, bot) && best > parked * 1.25, `level ${run.level}: ${best} against ${parked}`)
  }
})

test('a red gate is worth feeding in a fair share of rows, if you are early', () => {
  let pairs = 0, red = 0, blue = 0, late = 0, close = 0
  for (const run of shipped) {
    const c = structuredClone(run)
    start(c)
    for (const row of c.rows) {
      const from = structuredClone(c), i = c.rows.indexOf(row)
      const stand = (hands: (r: Run) => number) => {
        const r = structuredClone(from)
        while (!r.rows[i]!.done && r.phase === 'running') step(r, STEP, hands(r))
        return r.n
      }
      if (row.move === 'still' && row.gates.length === 2) {
        const bad = row.gates.find((g) => g.red), ends = row.gates.map((g) => stand(() => g.x))
        if (bad) {
          pairs++
          const a = stand(() => bad.x), b = stand(() => -bad.x)
          if (a > b * 1.1) {
            red++
            // The last half second only: too few gumballs to turn it.
            if (stand((r) => (row.z - r.z > 3.4 ? -bad.x : bad.x)) < b) late++
          } else if (b > a * 1.1) blue++
        } else if (Math.min(...ends) > Math.max(...ends) * 0.7) close++
      }
      for (let k = 0, to = 0; !row.done && c.phase === 'running'; k++) {
        if (k % 10 === 0) to = bot(c)
        step(c, STEP, to)
      }
    }
  }
  console.log(`${pairs} red and blue pairs: red better in ${red}, blue in ${blue}; coming late to a good red one is worse than the safe one in ${late}; ${close} close blue pairs`)
  assert.ok(red > pairs * 0.25 && blue > pairs * 0.25)
  assert.ok(late > red * 0.8)
})

test('levels get harder without jumping about', () => {
  // Not the players the Duke was measured with.
  const rate = shipped.map((run) => Array.from({ length: 80 }, (_, i) => wins(run, casual(1000 + i))).filter(Boolean).length / 80)
  console.log(rate.map((r, i) => `${i + 1}: ${Math.round(r * 100)}%`).join('  '))
  for (const [i, r] of rate.entries()) assert.ok(Math.abs(r - mercy(i + 1)) < 0.25, `level ${i + 1}: ${r}, meant to be ${mercy(i + 1).toFixed(2)}`)
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length
  assert.ok(mean(rate.slice(0, 5)) > mean(rate.slice(10, 20)) + 0.08 && mean(rate.slice(10, 20)) >= mean(rate.slice(20)))
  assert.ok(rate[0]! >= 0.7, 'level 1 forgives')
})
