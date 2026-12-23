// Loadout Lane on the art kit: the Duke has Dumpling and runs, dropping blocks behind him; Milo runs
// after them with whatever gun he has. The rules (sim.ts) say what happened; this acts it out.
// Scenes are beats in story time, so slow motion, a pause and a screenshot all keep them whole.

import * as THREE from 'three'

import { type Body, type Kit, type Shot, type Stage, type V3, type Word } from '../../kit/index.ts'
import { calm, clamp, damp, ease, lerp } from '../juice.ts'
import { gunOf, lookOf } from './arsenal.ts'
import { power } from './bot.ts'
import { at, Crate, DEEP, Prize, short, WIDE } from './lane.ts'
import { reaction } from './reaction.ts'
import { MAX_TIER, type Run, type RunEvent, SPEED, weapon } from './sim.ts'

const PI = Math.PI
/** How far ahead of Milo the Duke runs, which is as far as the lane is built. */
const LEAD = 24
/** Working views: over Milo's right shoulder, high enough to see past his hair. */
const RUN: Shot = { at: [0.85, 4.5, 6.3], to: [0.45, 1.15, -5.2], fov: 52 }
const LADDER: Shot = { at: [1.6, 4.1, 6.6], to: [1.0, 1.4, -5], fov: 54, roll: -0.03 }
const CLOSER: Shot = { at: [1.3, 2.3, 4.7], to: [0.15, 1.35, -2], fov: 52, roll: -0.07 }

/** Where the picture is in its story. The stage carries it as `data-beat`, for the screenshots. */
export type Beat = 'hook' | 'demo' | 'run' | 'upgrade' | 'ladder' | 'win' | 'reunion' | 'loss' | 'floor'

export interface View {
  /** The level, waiting. `again` skips the introductions. */
  reset(run: Run, again: boolean): void
  begin(): void
  events(run: Run, events: readonly RunEvent[]): void
  /** `dt` is story time. */
  frame(run: Run, dt: number): void
}

export function makeView(kit: Kit, st: Stage, el: HTMLElement, over: () => void): View {
  const { fx, rig } = st
  const milo = kit.actor(st, 'milo'), duke = kit.actor(st, 'grumbo'), pup = kit.actor(st, 'dumpling')
  const mob = kit.crowd(st, 90)
  const hand = kit.cursor(st)
  const eye = new THREE.Object3D()
  st.scene.add(eye)
  st.span = 9
  const face = reaction(st, milo, el)

  let crates = new Map<number, Crate>(), prizes = new Map<number, Prize>()
  let guards: Body[] = []
  const words: { word: Word; age: number; life: number; at: THREE.Vector3; size: number }[] = []
  let beat: Beat = 'hook'
  let t = 0
  let x = 0
  let turn = 0
  let armed = 0
  let nerves = 0
  let hush = 0
  let puff = 0
  let recoil = 0
  let chase = LEAD
  let dukeX = 0
  let sulk = 0
  let passed = 0
  let flight: { from: THREE.Vector3; t: number } | null = null
  const muzzle = new THREE.Vector3(), v = new THREE.Vector3()

  const go = (b: Beat): void => {
    beat = b
    face.on = b === 'run' || b === 'ladder' || b === 'demo'
    el.dataset.beat = b
  }
  /** Shout, and stop shouting: the lane needs the top of the picture back. */
  const shout = (html: string, seconds: number, tilt = -3): void => {
    st.caption(html, tilt)
    hush = seconds
  }
  /** Take a breath: slower, if motion is welcome. */
  const slow = (pace: number, seconds: number): void => {
    if (!calm()) st.slow(pace, seconds)
  }
  const float = (text: string, p: V3, size: number, color: 'gold' | 'green' | 'white' | 'red', life = 0.9): void => {
    let w = words.find((q) => q.age >= q.life)
    if (!w) {
      if (words.length >= 4) w = words.reduce((a, b) => (a.age / a.life > b.age / b.life ? a : b))
      else words.push((w = { word: kit.word(st, '0', { size: 1, max: 7 }), age: 0, life: 0, at: new THREE.Vector3(), size: 1 }))
    }
    w.word.set(text, color)
    w.word.bounce(1.2)
    w.word.object.visible = true
    w.at.set(...p)
    Object.assign(w, { age: 0, life, size })
  }

  function arm(tier: number): void {
    armed = tier
    milo.arm(gunOf(kit, tier))
  }
  function grab(): void {
    pup.object.rotation.set(0, 0, 0)
    pup.object.scale.setScalar(0.8)
    duke.hold(pup.object)
    flight = null
  }
  function clearLane(): void {
    for (const c of crates.values()) c.leave()
    for (const p of prizes.values()) p.leave()
    crates = new Map()
    prizes = new Map()
    for (const w of words) {
      w.age = w.life
      w.word.object.visible = false
    }
  }

  function reset(run: Run, again: boolean): void {
    clearLane()
    mob.clear()
    fx.clear()
    st.slow(1, 0)
    st.vignette(0.4)
    t = x = nerves = puff = sulk = dukeX = passed = hush = 0
    chase = LEAD
    // Everyone where the story starts, out of sight of where it ended.
    for (const a of [milo, duke]) {
      a.object.visible = true
      a.object.rotation.set(0, 0, 0)
      a.look(null)
    }
    milo.object.position.set(0, 0, 0)
    milo.object.scale.setScalar(1)
    rig.anchor.set(0, 0, 0)
    arm(run.tier)
    grab()
    pup.play('idle').feel('heartbreak')
    guards = Array.from({ length: 9 }, (_, i) => mob.add(0, 0, { yaw: 0, scale: 1.1, phase: i * 1.7 }))
    hand.hide()
    if (again) {
      duke.object.scale.setScalar(1.35)
      demo()
      rig.cut(RUN)
      st.caption('AGAIN! <b>FASTER!</b>')
      return
    }
    // He has the dog. Milo has a popgun.
    go('hook')
    chase = 4.4
    turn = 0
    duke.object.scale.setScalar(1.12)
    duke.play('laugh')
    milo.play('flee').feel('scream')
    st.vignette(0.65)
    st.caption(run.level === 1 ? 'HE STOLE <b>DUMPLING!</b>' : run.level % 2 ? 'HE TOOK HIM <b class="bad">AGAIN!</b>' : 'NOT THE <b>DOG!</b>', -2)
    const a: Shot = { at: [0.45, 1.05, 5.0], to: [0.15, 1.85, 0], fov: 61, roll: 0.05 }
    rig.cut(a)
    if (!calm()) rig.move({ at: [0.38, 1.0, 4.4], to: [0.15, 1.9, 0], fov: 61, roll: -0.03 }, 1.5)
    st.script([
      [0.7, () => milo.feel('panic')],
      [1.15, () => milo.feel('scream')],
      [1.55, () => {
        demo()
        rig.move(RUN, calm() ? 0.01 : 0.75)
        st.caption('DRAG TO <b>SAVE HIM</b>')
      }],
    ])
  }

  /** The hand shows how it is done. It is not good at it. */
  function demo(): void {
    go('demo')
    t = 0
    st.vignette(0.4)
    turn = PI
    milo.play('run', { speed: 0.8 }).feel('grit')
    duke.play('run', { speed: 0.8 }).feel('evil')
  }
  /** Where the hand has dragged him to by now, in road units. */
  function lesson(): number {
    const u = t % 4.6
    let to = 0, down = true
    if (u < 0.5) down = false
    else if (u < 1.3) to = lerp(0, 0.62, ease.inOutCubic((u - 0.5) / 0.8))
    else if (u < 1.9) to = 0.62
    else if (u < 2.35) to = lerp(0.62, -0.82, ease.inOutCubic((u - 1.9) / 0.45))
    else if (u < 3.3) to = -0.82 + 0.09 * Math.sin(u * 34)
    else if (u < 3.8) to = lerp(-0.82, 0, ease.inOutCubic((u - 3.3) / 0.5))
    else down = false
    // Past the end of its swipe the hand loses its grip, and shakes about it.
    if (nerves < 0 && u < 1.9) {
      face.mood('calm')
      if (nerves > -1) milo.feel('grit')
      nerves = -1
    }
    hand.press(down)
    hand.to(-0.16 + to * 0.42, -0.72 + (u > 2.35 && u < 3.3 ? 0.05 * Math.sin(u * 41) : 0) + (down ? 0 : 0.08))
    if (u > 1.9 && u < 3.3) {
      if (nerves <= 0) milo.feel('scream')
      face.mood('bad')
      nerves = 0.2
    }
    return to
  }

  function begin(): void {
    st.script([])
    go('run')
    hand.hide()
    hush = 0
    st.caption('')
    st.vignette(0.35)
    turn = PI
    t = 0
    duke.play('run').feel('evil')
    milo.play('run').feel('grit')
    rig.move(RUN, calm() ? 0.01 : 0.45)
  }

  /** The lane, as far as the Duke has got. */
  function build(run: Run): void {
    const upTo = beat === 'hook' ? 0 : run.z + Math.min(LEAD, chase + 1)
    const wall = run.blocks.findIndex((b) => b.ladder !== undefined && b.hp > 0)
    for (const [i, b] of run.blocks.entries()) {
      const due = b.ladder === undefined ? b.z < upTo : wall >= 0 && i <= wall + 1 && b.z < upTo
      if (!due || b.hp <= 0 || crates.has(b.id) || b.z < run.z - 1) continue
      crates.set(b.id, new Crate(kit, st, b, b.hp > power(run.tier) * 2.4))
      // A few Nappers come with it, to get in the way.
      if (b.ladder === undefined && i % 2 === 0) for (let k = 0; k < 3; k++) mob.add(b.x * WIDE + (b.x > 0 ? -1 : 1) * (1.2 + k * 0.7), at(b.z) - 1.6 - (k % 2) * 0.8, { scale: 0.86 })
    }
    for (const g of run.guns) if (g.z < upTo && !g.taken && !prizes.has(g.id) && g.z > run.z - 1) prizes.set(g.id, new Prize(kit, st, g))
  }

  /** Out of the lane once it is behind him. */
  function tidy(run: Run): void {
    for (const [id, c] of crates) if (c.rule.z < run.z - 4) {
      c.leave()
      crates.delete(id)
    }
    for (const [id, p] of prizes) if (p.rule.z < run.z - 3) {
      p.leave()
      prizes.delete(id)
    }
  }

  function events(run: Run, list: readonly RunEvent[]): void {
    for (const e of list) {
      switch (e.t) {
        case 'shot': {
          milo.shoot(muzzle)
          if (recoil <= 0 && beat !== 'upgrade') {
            recoil = 0.09
            fx.muzzle(muzzle, 0.16 + 0.035 * run.tier)
            if (run.tier > 4) rig.shake(0.05)
          }
          break
        }
        case 'hit': {
          const c = crates.get(e.id)
          if (!c) break
          c.hit(0.45)
          if (puff <= 0) {
            puff = 0.07
            const o = c.thing.object.position
            const px = c.rule.ladder === undefined ? o.x : x * WIDE
            fx.muzzle([px + (Math.sin(t * 40) * 0.3), 0.8 + 0.2 * Math.cos(t * 31), o.z + 0.75], 0.26)
            fx.chunks([px, 0.9, o.z + 0.7], { count: 2, speed: 3.5, size: 0.08, color: lookOf(run.tier).colors })
          }
          break
        }
        case 'break':
          broke(run, e)
          break
        case 'gun-up':
          prizes.get(e.id)?.better()
          break
        case 'equip':
          equip(run, e.tier, e.tier === MAX_TIER)
          break
        case 'finish':
          go('ladder')
          rig.move(LADDER, calm() ? 0.01 : 0.7)
          rig.shake(0.5)
          shout('HIS <b class="bad">LAST STAND!</b>', 1.6)
          duke.play('loom')
          milo.feel('rage')
          break
        case 'won':
          win(run, e.mult)
          break
        case 'lost':
          lose(run)
          break
      }
    }
    for (const p of prizes.values()) if (list.some((e) => e.t === 'hit') || p.rule.charge > 0) p.hit()
  }

  function broke(run: Run, e: RunEvent & { t: 'break' }): void {
    const c = crates.get(e.id), p: V3 = [e.x * WIDE, 1, at(e.z) - DEEP]
    c?.burst()
    crates.delete(e.id)
    const close = e.ladder === undefined && e.z - run.z < 3.2
    pup.feel('joy')
    sulk = 0.9
    if (e.ladder !== undefined) {
      const last = e.ladder >= 6
      fx.coins([x * WIDE, 1.2, p[2] - 1], 14 + e.ladder * 2, milo.object)
      float(`×${e.ladder + 2}`, [-0.95, 2.6, p[2] + 1], 0.95 + e.ladder * 0.05, last ? 'red' : 'gold', 1.1)
      rig.shake(0.35 + e.ladder * 0.05)
      rig.punch(0.6)
      duke.play('hit').feel(last ? 'panic' : 'rage').bump(0.3)
      return
    }
    fx.coins([p[0], 1, p[2] - 2], 7, milo.object)
    float(`+${short(e.value)}`, [p[0], 2, p[2]], 0.46, 'gold', 0.7)
    rig.shake(close ? 0.6 : 0.3)
    duke.feel('rage')
    // Whoever stood behind it goes with it.
    for (const b of mob.bodies) if (!guards.includes(b) && b.mood === 'charge' && Math.hypot(b.x - p[0], b.z - p[2]) < 2.3) mob.launch(b, (b.x - p[0]) * 3 + Math.sin(b.phase) * 3, 6 + 2 * Math.cos(b.phase), -10)
    if (close) {
      slow(0.3, 0.5)
      rig.punch(0.8)
      st.lines(0.5, 0.4)
      shout('PHEW!', 0.9, 3)
      milo.feel('joy')
      face.mood('good')
      nerves = 0.9
    }
  }

  function equip(run: Run, tier: number, best: boolean): void {
    arm(tier)
    const p = milo.object.position
    for (const [id, g] of prizes) if (g.rule.taken) {
      g.leave()
      prizes.delete(id)
    }
    el.dataset.gun = String(tier)
    go('upgrade')
    t = 0
    milo.play('jump').feel(best ? 'want' : 'joy').bump(0.35)
    nerves = 1.5
    turn = -0.55 // round to show us, and back
    face.mood('good')
    slow(0.22, 0.6)
    st.flash(0.22)
    st.lines(0.7, 0.5)
    rig.punch(0.7)
    if (!calm() && run.z < run.length) rig.move(CLOSER, 0.28, ease.outCubic)
    fx.ring([p.x, 0.06, p.z], 2, '#ff9a2f', true, 0.35)
    fx.chunks([p.x, 1, p.z], { count: 12, speed: 5, size: 0.07, push: [0, 2, -9] })
    shout(`<b>${weapon(tier).name}!</b>`, 1.1, -4)
  }

  // The two endings.

  function win(run: Run, mult: number): void {
    go('win')
    t = 0
    const z = milo.object.position.z
    for (const p of prizes.values()) p.leave()
    prizes.clear()
    milo.play('shoot').feel('joy')
    st.caption('GIVE HIM <b>BACK!</b>', -4)
    hush = 0
    slow(0.3, 1.5)
    st.flash(0.5)
    st.lines(0.6, 1)
    rig.shake(0.8)
    // One in the stomach, and the hand opens.
    pup.object.getWorldPosition(v)
    const from = v.clone()
    duke.hold(null)
    st.scene.add(pup.object)
    pup.object.position.copy(from)
    pup.object.scale.setScalar(1.3)
    pup.play('jump').feel('joy')
    flight = { from, t: 0 }
    duke.play('hit').feel('scream', { cross: 0.8 }).bump(0.5)
    fx.impact([duke.object.position.x, 2.2, duke.object.position.z + 1.2], 1.1)
    fx.coins([duke.object.position.x, 2, duke.object.position.z + 1], 24)
    for (const b of mob.bodies) if (b.mood === 'charge') mob.launch(b)
    rig.move({ at: [1.3, 2.3, 6.8], to: [0.9, 2.2, -4], fov: 58, roll: -0.05 }, calm() ? 0.01 : 0.5)
    st.script([
      [1.0, () => {
        go('reunion')
        clearLane()
        mob.clear()
        guards = []
        st.flash(1)
        flight = null
        rig.anchor.x = 0
        milo.object.position.set(0, 0, z)
        x = 0
        turn = 0
        milo.object.rotation.y = 0.1
        milo.arm(null).play('cheer', { fade: 0 }).feel('joy')
        milo.look(null)
        pup.object.position.set(0.95, 0, z + 0.35)
        pup.object.rotation.set(0, -0.3, 0)
        pup.object.scale.setScalar(1.2)
        pup.play('cheer').feel('joy')
        duke.object.position.set(1.95, 0, z - 4)
        duke.object.rotation.y = -0.25
        duke.object.scale.setScalar(0.68)
        duke.play('cry', { fade: 0 })
        for (const [i, dx] of [-1.4, -2.2, 3.6, -3].entries()) mob.add(dx, z - 5.4 - (i % 2), { mood: 'flee' })
        st.caption('GOOD <b class="good">BOY!!</b>')
        st.vignette(0.3)
        rig.cut({ at: [0.35, 1.0, 4.9], to: [0.5, 1.55, 0], fov: 56, roll: 0.05 })
        if (!calm()) rig.move({ at: [0.45, 1.15, 4.4], to: [0.48, 1.5, 0], fov: 55, roll: -0.03 }, 2.2)
        fx.rain([0, 0, z - 0.5], 26)
        fx.coins([0.3, 0.8, z - 1.6], 24)
        float(`×${mult}`, [1.25, 2.95, z - 0.5], 0.62, 'gold', 9)
      }],
      [2.1, () => {
        fx.rain([0, 0, z - 0.5], 20)
        fx.coins([1.4, 0.6, z - 1.4], 14)
      }],
      [3.0, over],
    ])
    void run
  }

  function lose(run: Run): void {
    go('loss')
    t = 0
    const z = milo.object.position.z
    const hit = [...crates.values()].find((c) => c.rule.hp > 0 && c.rule.ladder === undefined && Math.abs(c.rule.z - run.z) < 0.6 && Math.abs(c.rule.x - run.x) < 0.5)
    const left = hit?.rule.hp ?? 1
    hit?.thing.hit(3)
    milo.play('fall').feel('scream').bump(0.6)
    slow(0.22, 0.6)
    st.flash(0.6)
    rig.shake(1)
    rig.punch(1)
    st.caption('<b class="bad">BONK!</b>', 4)
    fx.impact([milo.object.position.x, 1.2, z - 0.4], 0.7, ['#ffe23d', '#ffffff', '#ff5fb4'])
    duke.play('laugh')
    st.script([
      [0.62, () => milo.feel('dizzy')],
      [1.05, () => {
        // Flat out, reaching, while the Duke enjoys it.
        go('floor')
        t = 0
        clearLane()
        mob.clear()
        guards = []
        st.flash(0.8)
        x = 0
        turn = 0
        rig.anchor.x = 0
        milo.arm(null)
        milo.object.position.set(0, 0, z)
        milo.object.rotation.y = 0.3
        milo.play('crawl', { fade: 0 })
        duke.object.position.set(-0.75, 0, z - 5.4)
        duke.object.rotation.y = 0.15
        duke.object.scale.setScalar(0.95)
        duke.play('laugh', { fade: 0 })
        pup.feel('heartbreak')
        for (const dx of [-3, -2.2, 1.7, 2.6]) mob.add(dx, z - 4.6 + Math.abs(dx) * 0.3)
        st.caption('SO <b class="bad">CLOSE!</b>', 2)
        st.vignette(0.8)
        rig.cut({ at: [0.1, 2.7, 5.5], to: [0.08, 1.15, -0.9], fov: 56 })
        // And the block, with what was left of it.
        dropped = { word: String(left), t: -0.85, hit: false }
      }],
      [4.0, over],
    ])
  }
  /** The last block, on its way to the back of his head. */
  let dropped: { word: string; t: number; hit: boolean } | null = null
  let tail: Crate | null = null

  function frame(run: Run, dt: number): void {
    t += dt
    recoil -= dt
    puff -= dt
    nerves -= dt
    sulk -= dt
    if (hush > 0 && (hush -= dt) <= 0) st.caption('')
    const p = milo.object.position
    const live = beat === 'run' || beat === 'upgrade' || beat === 'ladder' || beat === 'demo' || beat === 'hook'

    if (live) {
      x = beat === 'demo' ? damp(x, lesson(), 14, dt) : beat === 'hook' ? 0 : t < 0.4 && run.time < 0.5 ? damp(x, run.x, 16, dt) : run.x
      if (beat === 'hook') hand.hide()
      const was = p.x
      p.set(x * WIDE, 0, at(run.z))
      // He leans into it, and looks where he is thrown.
      const side = dt > 0 ? clamp((p.x - was) / dt / 9, -1, 1) : 0
      milo.object.rotation.y = damp(milo.object.rotation.y, turn - side * 0.55, 13, dt)
      milo.object.rotation.z = damp(milo.object.rotation.z, side * 0.16, 12, dt)
      // It lags a swerve a little, but never so far that he leaves the picture.
      const mid = p.x * (beat === 'ladder' ? 1 : 0.88)
      rig.anchor.x = clamp(damp(rig.anchor.x, mid, 11, dt), mid - 0.55, mid + 0.55)
      rig.anchor.z = p.z
      if (beat === 'upgrade' && t > 0.24) {
        const late = run.z >= run.length
        turn = PI
        go(late ? 'ladder' : 'run')
        rig.move(late ? LADDER : RUN, calm() ? 0.01 : 0.55)
      }
      build(run)
      tidy(run)
      act(run)
      lead(run, dt)
      nappers(run, dt)
      shots(run)
    }
    for (const c of crates.values()) c.update(dt, live && c.rule.z < run.z - 0.4)
    for (const g of prizes.values()) g.update(dt, g.rule.tier > run.tier, g.rule.z < run.z - 0.3)
    for (const w of words) {
      if (w.age >= w.life) continue
      w.age += dt
      const u = w.age / w.life, held = w.life > 5
      w.word.object.visible = u < 1
      w.word.object.position.set(w.at.x, w.at.y + (held ? 0 : 0.9 * ease.outCubic(u)), w.at.z)
      w.word.object.scale.setScalar(w.size * (held ? 1 + 0.04 * Math.sin(t * 7) : u > 0.75 ? (1 - u) * 4 : 1))
      w.word.face(rig.camera, 0.1)
    }
    if (beat === 'win' && flight) {
      flight.t += dt
      const u = clamp(flight.t / 1.0, 0, 1), o = pup.object
      o.position.set(lerp(flight.from.x, p.x + 0.7, u), lerp(flight.from.y, 1.3, u) + 2.2 * 4 * u * (1 - u) * 0.6, lerp(flight.from.z, p.z - 0.3, u))
      o.rotation.set(0.2, 0, 0.5 * Math.sin(flight.t * 7))
      v.copy(o.position).setY(o.position.y + 0.6).sub(rig.camera.position).multiplyScalar(1.14).add(rig.camera.position)
      fx.star(v.x, v.y, v.z, 1.15, '#ffd23f')
      if (recoil <= 0) {
        recoil = 0.1
        fx.muzzle(milo.shoot(muzzle), 0.5)
      }
    }
    if ((beat === 'loss' && t > 0.45) || (beat === 'floor' && dropped?.hit)) stars()
    if (beat === 'floor') floor(run, dt)
  }

  /** What Milo makes of it. We are behind him, so he tells us over his shoulder. */
  function act(run: Run): void {
    if (beat === 'hook' || beat === 'demo') return void milo.look(beat === 'demo' ? duke.object : null)
    const ahead = [...crates.values()].filter((c) => c.rule.ladder === undefined && Math.abs(c.rule.x - run.x) < 0.33 && c.rule.z > run.z).sort((a, b) => a.rule.z - b.rule.z)[0]
    const gap = ahead ? ahead.rule.z - run.z : 99
    if (ahead && gap < 7 && ahead.rule.hp > power(run.tier) * (gap / SPEED) * 0.8 && nerves <= 0) {
      milo.feel('scream')
      nerves = 0.35
      face.mood('bad')
    } else if (nerves <= 0) {
      nerves = 0.3
      milo.feel(run.tier >= 5 ? 'smug' : 'grit')
      face.mood('calm')
    }
    // Close enough to feel the draught.
    for (const c of crates.values()) if (c.rule.ladder === undefined && c.rule.z <= run.z && c.rule.z > passed) {
      passed = c.rule.z
      if (Math.abs(c.rule.x - run.x) > 0.47) continue
      shout('TOO <b class="bad">CLOSE!</b>', 0.9, 3)
      slow(0.3, 0.4)
      rig.punch(0.7)
      milo.feel('panic')
      fx.burst([milo.object.position.x, 1.6, milo.object.position.z], { count: 8, color: '#8fe0ff', size: 0.06, speed: 3 })
      face.mood('bad')
      nerves = 0.9
    }
    const prize = [...prizes.values()].find((g) => g.rule.tier > run.tier && g.rule.z > run.z && g.rule.z < run.z + 12)
    if (beat === 'upgrade') milo.look(rig.camera)
    else if (prize && beat === 'run') {
      eye.position.set(prize.stand.object.position.x + 0.5, 1.2, prize.stand.object.position.z)
      milo.look(eye)
    } else milo.look(null)
  }

  /** The Duke, ahead of everything, dropping it. */
  function lead(run: Run, dt: number): void {
    const o = duke.object
    const wall = run.blocks.find((b) => b.ladder !== undefined && b.hp > 0)
    if (beat === 'hook') {
      o.position.set(-1.05, 0, -chase)
      o.rotation.y = 0
      place()
      return
    }
    let want = LEAD, big = 1.35, to = 1.1 * Math.sin(st.time * 0.8)
    if (run.z >= run.length - 9) {
      // Backs to the wall: he stands behind the second one, and hops back as they go.
      const z = wall ? Math.min(wall.z + 3.5, run.length + 8 + 8 * 3.5) + 2.6 : run.z + 9
      want = Math.min(LEAD, z - run.z)
      big = 1.15
      to = 0.1
    }
    chase = damp(chase, want, beat === 'demo' ? 5 : run.z >= run.length ? 7 : 3, dt)
    dukeX = damp(dukeX, to, 3, dt)
    o.position.set(dukeX, 0, at(run.z) - chase)
    o.rotation.y = 0.12 * Math.sin(st.time * 1.3)
    o.scale.setScalar(damp(o.scale.x, big, 4, dt))
    if (sulk <= 0 && sulk > -0.1) {
      sulk = -1
      duke.feel(beat === 'ladder' ? 'rage' : 'evil')
      pup.feel('heartbreak')
    }
    place()
  }
  function place(): void {
    const o = duke.object.position, tight = beat === 'hook' ? 1 : 1.25
    for (const [i, b] of guards.entries()) {
      if (b.mood !== 'charge') continue
      const s = i % 2 ? 1 : -1
      b.x = o.x * 0.5 + s * tight * (1.35 + Math.floor(i / 2) * 0.62)
      b.z = o.z + (beat === 'hook' ? 1.6 : 0.4) - (i % 3) * 0.8
    }
  }

  function nappers(run: Run, dt: number): void {
    const p = milo.object.position
    for (const b of mob.bodies) {
      if (b.mood !== 'charge' || guards.includes(b)) continue
      if (beat !== 'demo') b.z += 1.9 * dt
      if (b.z > p.z + 6) b.mood = 'gone'
      else if (Math.abs(b.x - p.x) < 0.75 && Math.abs(b.z - p.z) < 0.8) {
        // Bowled over.
        mob.launch(b, (b.x > p.x ? 1 : -1) * 6, 6, -11)
        rig.shake(0.2)
      } else for (const s of run.bullets) if (Math.abs(s.x * WIDE - b.x) < 0.5 && Math.abs(at(s.z) - b.z) < 0.5) {
        if (Math.sin(b.phase * 9) > 0) mob.splat(b, fx)
        else mob.launch(b, (b.x > 0 ? 1 : -1) * (3 + Math.abs(Math.sin(b.phase * 5)) * 3), 6 + Math.abs(Math.sin(b.phase * 3)) * 3, -12)
        break
      }
    }
  }

  function shots(run: Run): void {
    if (run.phase !== 'running') return
    for (const [i, b] of run.bullets.entries()) {
      const look = lookOf(b.tier), u = clamp((b.z - b.from - 0.3) / 5, 0, 1)
      fx.ball(lerp(muzzle.x + (b.x - x) * WIDE * 0.5, b.x * WIDE, u), lerp(muzzle.y, 0.8, u), Math.min(at(b.z) - 0.5, muzzle.z), look.ball, look.colors[(Math.floor(b.from * 7) + i) % look.colors.length]!)
    }
  }

  function stars(): void {
    const h = milo.headAt(v)
    for (let i = 0; i < 5; i++) {
      const a = t * 4 + (i * PI * 2) / 5
      fx.star(h.x + Math.cos(a) * 0.75, h.y + 0.55 + 0.1 * Math.sin(a * 2), h.z + Math.sin(a) * 0.45, 0.13)
    }
  }

  function floor(run: Run, dt: number): void {
    const p = milo.object.position
    if (puff <= 0) {
      puff = 0.14
      fx.tears(milo.headAt(v), 1, 0.3)
    }
    if (!dropped) return
    dropped.t += dt
    if (dropped.t > 0 && !tail) {
      const n = Number(dropped.word)
      tail = new Crate(kit, st, { id: -1, x: 0, z: 0, w: 1, hp: n, max: Math.max(n, 1) * 1.6 }, true)
      crates.set(-1, tail)
      tail.hit(0)
    }
    if (tail) {
      const o = tail.thing.object.position
      o.x = p.x - 0.05
      o.z = p.z - 0.95
      if (tail.down) o.y = 0.62
      if (tail.down && !dropped.hit) {
        dropped.hit = true
        milo.feel('dizzy').bump(0.9)
        rig.shake(0.7)
        fx.impact([p.x, 1.3, p.z - 0.3], 0.7, ['#ffe23d', '#ffffff'])
        st.caption('…<b class="bad">OW.</b>', 2)
      }
    }
    void run
  }

  return {
    reset(run, again) {
      dropped = tail = null
      delete el.dataset.gun
      reset(run, again)
    },
    begin,
    events,
    frame,
  }
}
