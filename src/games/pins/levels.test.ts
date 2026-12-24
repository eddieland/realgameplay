import assert from 'node:assert/strict'
import { test } from 'node:test'
import { flip, LEVELS } from './levels.ts'
import { type Level, newRun, play, type Pull, type Run } from './sim.ts'

const solved = (level: Level, gap?: number): Run => play(newRun(level), level.solve.map(([p, after], i) => gap && i ? [p, gap] : [p, after] as Pull))
const orders = (pins: readonly string[]): string[][] => pins.length < 2 ? [[...pins]] : pins.flatMap((p, i) => orders(pins.filter((_, j) => j !== i)).map((rest) => [p, ...rest]))

test('every level can be solved: patiently, in a hurry that waits for things to settle, and in a mirror', () => {
  assert.equal(LEVELS.length, 15)
  for (const [i, level] of LEVELS.entries()) for (const way of [level, flip(level)]) for (const gap of [undefined, 2.5]) {
    const run = solved(way, gap)
    assert.equal(run.phase, 'won', `level ${i + 1} (${level.idea}), ${gap ?? 'when still'}${way === level ? '' : ', mirrored'}: ate ${run.eaten} of ${run.need}`)
  }
})

test('the first level cannot be lost, whatever is pulled', () => {
  for (const order of orders(LEVELS[0]!.pins.map((p) => p.id))) for (const gap of [0.1, 1, undefined]) {
    assert.equal(play(newRun(LEVELS[0]!), order.map((p) => [p, gap])).phase, 'won')
  }
})

test('pulling whatever is next is mostly a way to lose', () => {
  let hard = 0
  for (const [i, level] of LEVELS.entries()) {
    if (!i) continue
    let won = 0, tried = 0
    for (const order of orders(level.pins.map((p) => p.id))) for (const gap of [1, 2, undefined]) {
      tried++
      if (play(newRun(level), order.map((p) => [p, gap])).phase === 'won') won++
    }
    const luck = won / tried
    assert.ok(luck <= (level.pins.length > 2 ? 0.34 : 0.5), `level ${i + 1} (${level.idea}) is won by luck ${Math.round(luck * 100)} times in 100`)
    if (luck < 0.35) hard++
  }
  assert.ok(hard >= 9, `only ${hard} levels want a thought`)
})
