import assert from 'node:assert/strict'
import { test } from 'node:test'

import { BLOCK_W, EDGE, LANES, newRun, PLAYER_W, roadEnd, type Run, type RunEvent, start, STEP, step, WEAPONS } from './sim.ts'

/** Play until the run ends or `seconds` pass, steering with `steer`. */
function play(run: Run, steer: (run: Run) => number, seconds = 120): RunEvent[] {
  start(run)
  const all: RunEvent[] = []
  for (let t = 0; t < seconds && run.phase === 'running'; t += STEP) all.push(...step(run, STEP, steer(run)))
  return all
}

/** A fair player: heads for the open lane of the next row, and for a gun when one is open. */
function bot(run: Run): number {
  if (run.z >= run.length) return 0
  const ahead = run.blocks.filter((b) => b.ladder === undefined && b.hp > 0 && b.z > run.z + 0.2 && b.z < run.z + 14)
  const nextZ = Math.min(...ahead.map((b) => b.z))
  const blocked = (x: number) => ahead.some((b) => b.z < nextZ + 3 && Math.abs(b.x - x) < 0.1)
  const open = LANES.filter((x) => !blocked(x))
  const gun = run.guns.find((g) => !g.taken && g.z > run.z && g.z < run.z + 12 && open.includes(g.x as (typeof LANES)[number]))
  if (gun) return gun.x
  return open.sort((a, b) => Math.abs(a - run.x) - Math.abs(b - run.x))[0] ?? run.x
}

test('a level is the same every time', () => {
  assert.deepEqual(newRun(3), newRun(3))
  assert.notDeepEqual(newRun(3).blocks, newRun(4).blocks)
})

test('every row leaves an open lane you fit through', () => {
  for (let level = 1; level <= 20; level++) {
    const run = newRun(level)
    const rows = new Map<number, number[]>()
    for (const b of run.blocks) if (b.ladder === undefined) rows.set(b.z, [...(rows.get(b.z) ?? []), b.x])
    for (const [z, xs] of rows) {
      assert.ok(xs.length < LANES.length, `level ${level}, row at ${z} is closed`)
      const open = LANES.filter((x) => !xs.includes(x))
      for (const x of open) assert.ok(Math.abs(x) <= EDGE && xs.every((b) => Math.abs(b - x) >= BLOCK_W / 2 + PLAYER_W / 2), `level ${level}, row at ${z}`)
    }
  }
})

test('the run waits for you to start', () => {
  const run = newRun(1)
  assert.deepEqual(step(run, STEP, 0), [])
  assert.equal(run.z, 0)
})

test('shooting a block down scores its number', () => {
  const run = newRun(1)
  const target = run.blocks.find((b) => b.ladder === undefined)!
  // Clear the road but for this one block, and stand in its lane far enough back to break it.
  run.blocks = [target]
  run.guns = []
  run.x = target.x
  const events = play(run, () => target.x, 6)
  assert.equal(target.hp, 0)
  assert.equal(run.score, target.max)
  assert.ok(events.some((e) => e.t === 'break' && e.id === target.id))
})

test('running into a block ends the run', () => {
  const run = newRun(1)
  const target = run.blocks.find((b) => b.ladder === undefined)!
  target.hp = target.max = 10_000
  run.blocks = [target]
  run.guns = []
  run.x = target.x
  const events = play(run, () => target.x, 10)
  assert.equal(run.phase, 'lost')
  assert.ok(events.some((e) => e.t === 'lost'))
  assert.ok(run.z < target.z)
})

test('shooting a gun raises its tier, and running over it swaps you up', () => {
  const run = newRun(1)
  const gun = run.guns[0]!
  const before = gun.tier
  run.blocks = []
  run.guns = [gun]
  run.x = gun.x
  const events = play(run, () => gun.x, 5)
  assert.ok(events.some((e) => e.t === 'gun-up'), 'the gun went up')
  assert.ok(gun.taken)
  assert.ok(run.tier > before, `tier ${run.tier}, gun started at ${before}`)
})

test('the ladder: each wall broken raises the multiplier, the first unbroken one ends the run', () => {
  const run = newRun(1)
  run.blocks = run.blocks.filter((b) => b.ladder !== undefined)
  run.guns = []
  run.tier = 4
  const events = play(run, () => 0)
  assert.equal(run.phase, 'won')
  const won = events.find((e) => e.t === 'won')
  assert.ok(won && won.t === 'won')
  assert.ok(run.mult >= 2, `multiplier ${run.mult}`)
  const broken = run.blocks.filter((b) => b.hp === 0).length
  assert.equal(run.mult, broken + 1)
})

test('breaking every wall takes you to the end of the road at ×10', () => {
  const run = newRun(1)
  run.blocks = run.blocks.filter((b) => b.ladder !== undefined)
  run.guns = []
  run.tier = WEAPONS.length
  play(run, () => 0)
  assert.equal(run.phase, 'won')
  assert.equal(run.mult, 10)
  assert.ok(run.z >= roadEnd(run))
})

test('the same steering gives the same run', () => {
  const a = newRun(5)
  const b = newRun(5)
  play(a, bot)
  play(b, bot)
  assert.deepEqual(a, b)
})

test('a fair player clears the first levels, picks up guns, and reaches the ladder', () => {
  for (let level = 1; level <= 6; level++) {
    const run = newRun(level)
    play(run, bot)
    assert.equal(run.phase, 'won', `level ${level}: ${run.phase} at z ${run.z.toFixed(1)} of ${run.length}`)
    assert.ok(run.tier >= 3, `level ${level}: ended with tier ${run.tier}`)
    assert.ok(run.score > 0 && run.mult >= 2, `level ${level}: ${run.score} × ${run.mult}`)
  }
})

test('after the first few levels, standing still is not a strategy', () => {
  let lost = 0
  for (let level = 4; level <= 13; level++) {
    const run = newRun(level)
    play(run, () => 0)
    if (run.phase === 'lost') lost++
  }
  assert.ok(lost >= 7, `only ${lost} of 10 levels lost by standing in the middle (seven at least)`)
})
