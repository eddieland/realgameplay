// The kit's rules: poses blend without a jump, a bake is the same every time and sane, the
// quality only ever steps down.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { test } from 'node:test'
import { inflateRawSync } from 'node:zlib'

import { Mesh, type BufferGeometry } from 'three'

import { ACTS, actOf, type ActName } from './acts.ts'
import { Pet, Toy } from './actor.ts'
import { ASSETS, bake, sources } from './bake/bake.ts'
import { hands } from './bake/hands.ts'
import { make } from './bake/recipes.ts'
import { CAST } from './cast.ts'
import { FEEL } from './face.ts'
import { pack, unpack, type Bundle } from './format.ts'
import { dot } from './fx.ts'
import { mixPose, stand } from './pose.ts'
import { Governor, STEPS } from './quality.ts'
import { Word } from './words.ts'

const root = join(import.meta.dirname, '..', '..')
const dir = await bake(root)
const open = (name: string): Bundle => unpack(inflateRawSync(readFileSync(join(dir, `${name}.bin`))))
const tris = (g: BufferGeometry): number => g.index!.count / 3

test('a blend starts and ends exactly on its poses', () => {
  const a = stand({ lift: 0.3, l: { p: [1, 0, 0], shape: 'fist' } }), b = stand({ lean: 0.5, l: { p: [0, 1, 0], shape: 'open' } })
  assert.deepEqual(mixPose(a, b, 0).l.p, a.l.p)
  assert.deepEqual(mixPose(a, b, 1), b)
  const mid = mixPose(a, b, 0.5)
  assert.ok(Math.abs(mid.lift - 0.15) < 1e-9 && Math.abs(mid.lean - 0.25) < 1e-9)
})

test('every act gives a finite pose at any time, for people and pets', () => {
  const finite = (x: unknown): boolean => (typeof x === 'number' ? Number.isFinite(x) : typeof x !== 'object' || x === null || Object.values(x).every(finite))
  for (const name of Object.keys(ACTS) as ActName[]) for (const pet of [false, true]) for (const t of [0, 0.01, 0.4, 1, 7.3, 600]) assert.ok(finite(actOf(name, pet).at(t)), `${name} at ${t}`)
})

test('going from any act to any other, nobody jumps', () => {
  const hand = open('hands').nodes
  const milo = new Toy(CAST.milo, open('milo'), hand)
  const at = (): number[] => {
    let p: ArrayLike<number> = []
    milo.object.traverse((o) => {
      if (o.name === 'limbs') p = (o as Mesh).geometry.getAttribute('position').array
    })
    assert.equal(p.length, 18 * 12 * 4 * 3)
    // The middle of each ring: a ring may turn on its axis, which nobody sees.
    const out: number[] = []
    for (let i = 0; i < p.length; i += 36) for (let c = 0; c < 3; c++) out.push(Array.from({ length: 12 }, (_, j) => p[i + j * 3 + c]!).reduce((n, x) => n + x, 0) / 12)
    return out
  }
  for (const [a, b] of [['run', 'cheer'], ['cheer', 'cry'], ['flee', 'fall'], ['fall', 'idle'], ['crawl', 'run']] as const) {
    milo.play(a)
    for (let i = 0; i < 40; i++) milo.update(1 / 60)
    const before = at()
    milo.play(b)
    milo.update(1 / 240)
    const after = at()
    const jump = Math.max(...before.map((x, i) => Math.abs(x - after[i]!)))
    assert.ok(jump < 0.06, `${a} to ${b} jumped ${jump.toFixed(2)}`)
    assert.ok(after.every(Number.isFinite))
  }
})

test('a one-shot goes back to what loops, and a fall stays down', () => {
  const pup = new Pet(CAST.dumpling, open('dumpling'))
  pup.play('run').play('jump')
  for (let i = 0; i < 200; i++) pup.update(1 / 60)
  assert.equal(pup.playing, 'run')
  pup.play('fall')
  for (let i = 0; i < 200; i++) pup.update(1 / 60)
  assert.equal(pup.playing, 'fall')
})

test('every feeling is a face of its own', () => {
  const seen = new Set(Object.values(FEEL).map((e) => JSON.stringify(e)))
  assert.equal(seen.size, Object.keys(FEEL).length)
})

test('packing keeps a model', () => {
  const { nodes, grids } = hands()
  const back = unpack(pack(nodes, grids))
  for (const [name, g] of Object.entries(nodes)) {
    const p = g.getAttribute('position'), q = back.nodes[name]!.getAttribute('position')
    assert.deepEqual([...back.nodes[name]!.index!.array], [...g.index!.array])
    for (let i = 0; i < p.array.length; i++) assert.ok(Math.abs(p.array[i]! - q.array[i]!) < 1e-3)
  }
})

test('a bake is the same bytes every time', () => {
  for (const name of ['hands', 'guns', 'props'] as const) assert.ok(Buffer.from(make(name)).equals(readFileSync(join(dir, `${name}.bin`))), name)
})

test('a bake is known by everything it was made with, inside the kit or not', () => {
  const src = join(root, 'src'), used = sources(join(src, 'kit')).map((f) => relative(src, f).replaceAll('\\', '/'))
  for (const f of ['games/rng.ts', 'kit/cast.ts', 'kit/surface.ts', 'kit/world.ts', 'kit/bake/geo.ts', 'kit/bake/glyph.ts', 'kit/bake/recipes.ts']) assert.ok(used.includes(f), f)
})

test('a number says all its digits, however long it grows', () => {
  const glyphs = open('words'), word = new Word(glyphs, '+60', { max: 3 })
  const drawn = (): number => (word.object.children[0] as Mesh).geometry.drawRange.count
  const whole = (s: string): number => [...s].reduce((n, ch) => n + glyphs.nodes[ch]!.index!.count, 0)
  for (const s of ['+1500000', '+7', '+123456789']) {
    word.set(s)
    assert.equal(drawn(), whole(s), s)
  }
})

/** Edges that do not have a triangle on both sides, after joining vertices that share a place. */
function openEdges(g: BufferGeometry): number {
  const p = g.getAttribute('position'), id = new Map<string, number>(), I = g.index!.array
  const at = Array.from({ length: p.count }, (_, i) => {
    const k = `${p.getX(i)},${p.getY(i)},${p.getZ(i)}`
    if (!id.has(k)) id.set(k, id.size)
    return id.get(k)!
  })
  const edges = new Map<string, number>()
  for (let i = 0; i < I.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]] as const) {
    const u = at[I[i + a]!]!, v = at[I[i + b]!]!
    if (u === v) continue
    edges.set(u < v ? `${u},${v}` : `${v},${u}`, (edges.get(u < v ? `${u},${v}` : `${v},${u}`) ?? 0) + (u < v ? 1 : -1))
  }
  return [...edges.values()].filter((n) => n !== 0).length
}

test('the models are sane: closed where they are sculpted, and within their triangles', () => {
  const most: Record<string, number> = { milo: 18000, grumbo: 21000, dumpling: 7000, nappers: 6000, hands: 4000, words: 26 * 900, guns: 12500, props: 24000, bills: 36000, snow: 36000 }
  for (const name of ASSETS) {
    const { nodes } = open(name)
    const sum = Object.values(nodes).reduce((n, g) => n + tris(g), 0)
    assert.ok(sum <= most[name]!, `${name} has ${sum} triangles`)
    for (const [n, g] of Object.entries(nodes)) {
      const v = g.getAttribute('position').count
      assert.ok(tris(g) > 0 && v > 0 && g.index!.array.every((i) => i < v), `${name}/${n}`)
    }
  }
  for (const [name, node] of [['milo', 'head'], ['grumbo', 'head'], ['dumpling', 'head'], ['hands', 'open'], ['hands', 'fist']] as const) assert.equal(openEdges(open(name).nodes[node]!), 0, `${name}/${node} has a hole`)
})

/** A device: what a frame takes at each step of the quality. */
const run = (g: Governor, ms: number | readonly number[], n: number): void => {
  for (let i = 0; i < n; i++) g.frame(typeof ms === 'number' ? ms : ms[g.step]!)
}

test('quality steps down when frames are slow, not up when they are quick again, and forgives a stall', () => {
  const good = new Governor()
  run(good, 16.7, 1000)
  assert.equal(good.step, 0)
  for (let i = 0; i < 20; i++) good.frame(900)
  assert.equal(good.step, 0)
  const slow = new Governor()
  run(slow, [40, 34, 30, 26], 100)
  assert.equal(slow.step, 1)
  run(slow, [40, 34, 30, 26], 2000)
  assert.equal(slow.step, STEPS.length - 1)
  run(slow, 8, 2000)
  assert.equal(slow.step, STEPS.length - 1)
})

test('a softer picture that is no quicker is taken back', () => {
  // A browser that draws 30 frames a second, whatever is in them.
  const capped = new Governor()
  run(capped, 33.4, 2000)
  assert.equal(capped.step, 0)
  let changed = false
  for (let i = 0; i < 5000; i++) changed = capped.frame(33.4) || changed
  assert.equal(changed, false, 'it settles')
  // The same browser on a slow phone: the first step helps, the others do not.
  const both = new Governor()
  run(both, [39, 33.4, 33.4, 33.4], 2000)
  assert.equal(both.step, 1)
  // It still steps down if things get worse later.
  run(capped, [66, 50, 50, 40], 2000)
  assert.equal(capped.step, STEPS.length - 1)
})

test('a busier scene does not send a slow phone back to the best picture', () => {
  // It settled at the softest step in a quiet scene. What the others took then says nothing now.
  const phone = new Governor()
  const quiet = [30, 26, 23, 20]
  run(phone, quiet, 2000)
  assert.equal(phone.step, STEPS.length - 1)
  const busy = quiet.map((ms) => ms * 1.6)
  for (let i = 0; i < 2000; i++) {
    phone.frame(busy[phone.step]!)
    assert.equal(phone.step, STEPS.length - 1)
  }
})

test('shadows and glows are made of pixels the kit keeps, not of a canvas a graphics reset would wipe', () => {
  // (There is no canvas here to draw on.)
  const { data, width } = dot([[0, 0.8], [0.5, 0.4], [1, 0]], [46, 8, 110]).image as { data: Uint8Array; width: number }
  const at = (x: number) => [...data.subarray(((width / 2) * width + x) * 4, ((width / 2) * width + x) * 4 + 4)]
  assert.deepEqual(at(width / 2).slice(0, 3), [46, 8, 110])
  assert.ok(Math.abs(at(width / 2)[3]! / 255 - 0.8) < 0.02, 'solid in the middle')
  assert.ok(Math.abs(at(width * 0.75)[3]! / 255 - 0.4) < 0.02, 'half way')
  assert.ok(at(0)[3]! < 4 && data[3] === 0, 'gone at the edge')
})
