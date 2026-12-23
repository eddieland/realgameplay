// The cast. Midge Mustard (hero), Big Broth (the villain), the Skillets (his goons) and Brenda (a hen, not soup).
import * as THREE from 'three'
import { type Prim, Sculpt, ball, both, box, form, lathe, limb, mix, puck, raw, ring, sstep, tube } from './sdf.ts'
import { Rig } from './rig.ts'
import { crowdDepth, ink, toy } from './toon.ts'

const C = { skin: '#ffbe95', blush: '#ff6a63', hair: '#ff1f7d', hairTip: '#ff7ac0', coat: '#ffe100', coatLo: '#ffc000', white: '#fff8ea', teal: '#00c2c7', blue: '#1668ff', boot: '#ff3b30' }

// ---------------------------------------------------------------- Midge Mustard
export function midge(): Rig {
  const s = new Sculpt(); s.res = 0.03; s.slack = 0.0017
  s.bone('hips', 'root', [0, 0.42, 0]).bone('chest', 'hips', [0, 0.62, 0]).bone('head', 'chest', [0, 0.84, 0.02]).bone('jaw', 'head', [0, 0.98, 0.1])
    .bone('browR', 'head', [-0.18, 1.35, 0.4]).bone('browL', 'head', [0.18, 1.35, 0.4])
    .bone('puffR', 'head', [-0.4, 1.4, -0.12]).bone('puffL', 'head', [0.4, 1.44, -0.12]).bone('quiff', 'head', [0.02, 1.56, 0.2])
    .bone('armR', 'chest', [-0.25, 0.72, 0]).bone('foreR', 'armR', [-0.42, 0.6, 0]).bone('handR', 'foreR', [-0.58, 0.49, 0])
    .bone('armL', 'chest', [0.25, 0.72, 0]).bone('foreL', 'armL', [0.42, 0.6, 0]).bone('handL', 'foreL', [0.58, 0.49, 0])
    .bone('fingR', 'handR', [-0.67, 0.44, 0.02]).bone('fingL', 'handL', [0.67, 0.44, 0.02])
    .bone('legR', 'hips', [-0.13, 0.38, 0]).bone('shinR', 'legR', [-0.14, 0.24, 0.01]).bone('footR', 'shinR', [-0.15, 0.1, 0])
    .bone('legL', 'hips', [0.13, 0.38, 0]).bone('shinL', 'legL', [0.14, 0.24, 0.01]).bone('footL', 'shinL', [0.15, 0.1, 0])

  const H = { bone: 'head', k: 0.12 }
  const head: Prim[] = [
    ball([0, 1.24, 0], [0.43, 0.38, 0.4], H),
    ...both((q) => ball([q * 0.2, 1.05, 0.14], [0.215, 0.18, 0.22], { bone: 'head', k: 0.14 })),
    ball([0, 0.99, 0.16], [0.21, 0.14, 0.2], { bone: 'jaw', k: 0.14 }),
    ball([0, 0.93, 0.23], [0.085, 0.06, 0.08], { bone: 'jaw', k: 0.1 }),
    ball([0, 1.13, 0.42], [0.062, 0.052, 0.062], { bone: 'head', k: 0.05 }),
    ...both((q) => ball([q * 0.425, 1.12, -0.0], [0.055, 0.1, 0.075], { bone: 'head', k: 0.05, rot: [0, q * 0.4, q * -0.2] })),
  ]
  const skinTone = (x: number, y: number, z: number) => {
    const ch = Math.exp(-((Math.abs(x) - 0.27) ** 2 * 60 + (y - 1.06) ** 2 * 90)) * (z > 0.05 ? 1 : 0)
    const nose = Math.exp(-(x * x * 220 + (y - 1.13) ** 2 * 260)) * (z > 0.36 ? 0.7 : 0)
    return mix(C.skin, C.blush, Math.max(ch * 0.75, nose))
  }
  s.layer(skinTone, [head, limb([0, 0.8, 0], [0, 0.95, 0.02], 0.11, 0.11, { bone: 'head', k: 0.05 })], { res: 0.026, rough: 0.42 })
  // freckles
  s.layer('#e0603c', both((q) => [[0.2, 1.085], [0.27, 1.11], [0.255, 1.045]].map(([x, y]) => ball([q * x!, y!, 0.355 - x! * 0.18 + (x === 0.2 ? 0.02 : 0)], [0.015, 0.015, 0.02], { bone: 'head' }))).flat(), { res: 0.008, ao: 0 })
  // Hair: a cap cut open for the face, a fat side-swept fringe, a rogue quiff, and two wildly different pom-poms.
  // Combed from a centre parting out to each pom-pom: the strands fan round the hair ties.
  const groove = (x: number, y: number, z: number) => {
    const a = Math.atan2(y - 1.43, z + 0.13), d = Math.hypot(y - 1.43, z + 0.13)
    return 0.0085 * Math.sin(a * 15 + (x > 0 ? 1 : 0)) * sstep(0.03, 0.2, d) * (z < 0.24 ? 1 : 0.35) + 0.035 * Math.exp(-((x / 0.022) ** 2)) * (z < 0.12 ? 1 : 0)
  }
  const hairTone = (x: number, y: number, _z: number) => mix(C.hair, C.hairTip, sstep(1.42, 1.7, y + Math.abs(x) * 0.12) * 0.7)
  s.layer(hairTone, [
    ball([0, 1.3, -0.05], [0.475, 0.395, 0.46], { bone: 'head' }), ...both((q) => limb([q * 0.34, 1.4, -0.13], [q * 0.46, 1.44, -0.13], 0.12, 0.05, { bone: 'head', k: 0.12 })),
    ball([0, 1.12, -0.2], [0.42, 0.27, 0.32], { bone: 'head', k: 0.1 }),
    ball([0.0, 1.11, 0.56], [0.40, 0.385, 0.47], { bone: 'head', k: 0.04, sub: true }),
    tube([[0.2, 1.6, 0.2, 0.1], [0.02, 1.57, 0.36, 0.105], [-0.17, 1.47, 0.42, 0.085], [-0.31, 1.33, 0.36, 0.035]], { bone: 'head', k: 0.05 }),
    tube([[0.18, 1.58, 0.24, 0.1], [0.28, 1.5, 0.33, 0.085], [0.38, 1.34, 0.28, 0.03]], { bone: 'head', k: 0.04 }),
    tube([[0.12, 1.62, 0.2, 0.09], [0.06, 1.51, 0.42, 0.07], [-0.02, 1.4, 0.46, 0.022]], { bone: 'head', k: 0.03 }),
    ...both((q) => tube([[q * 0.42, 1.25, 0.1, 0.07], [q * 0.45, 1.08, 0.12, 0.05], [q * 0.42, 0.98, 0.17, 0.015]], { bone: 'head', k: 0.05 })),
    // the crest: two rolls thrown over from her left
    tube([[0.3, 1.55, 0.02, 0.09], [0.12, 1.66, 0.06, 0.125], [-0.1, 1.68, 0.08, 0.115], [-0.29, 1.58, 0.06, 0.05]], { bone: 'head', k: 0.05 }),
    tube([[0.27, 1.56, -0.14, 0.08], [0.08, 1.67, -0.12, 0.11], [-0.14, 1.65, -0.1, 0.09], [-0.28, 1.55, -0.1, 0.04]], { bone: 'head', k: 0.05 }),
  ], { res: 0.024, rough: 0.3, disp: groove })
  const pom = (q: 1 | -1, c: readonly [number, number, number], r: number, bone: string): Prim[] => {
    const out = [ball(c, r * 0.82, { bone, k: 0.05 })]
    for (let i = 0; i < 15; i++) {
      const y = 1 - (2 * (i + 0.5)) / 15, a = i * 2.39996, R = Math.sqrt(1 - y * y)
      out.push(ball([c[0] + Math.cos(a) * R * r * 0.62 * q, c[1] + y * r * 0.62, c[2] + Math.sin(a) * R * r * 0.62], r * 0.47, { bone, k: 0.035 }))
    }
    return out
  }
  s.layer(hairTone, [pom(-1, [-0.62, 1.58, -0.14], 0.255, 'puffR')], { rough: 0.3, res: 0.028 })
  s.layer(hairTone, [pom(1, [0.57, 1.54, -0.14], 0.165, 'puffL')], { rough: 0.3 })
  s.layer(C.teal, [ring([-0.445, 1.44, -0.13], 0.062, 0.042, { bone: 'puffR', rot: [0, 0, 0.9] }), ring([0.45, 1.44, -0.13], 0.055, 0.038, { bone: 'puffL', rot: [0, 0, -0.9] })], { rough: 0.2, res: 0.016 })
  // A gold fork through the lot. It is a hairpin; do not ask.
  s.layer('#ffc81f', [limb([0.02, 1.62, 0.1], [0.2, 1.86, 0.06], 0.022, 0.026, { bone: 'quiff' }), ball([0.232, 1.9, 0.055], [0.075, 0.055, 0.03], { bone: 'quiff', k: 0.03, rot: [0, 0, -0.64] }), ...[-1, 0, 1].map((i) => limb([0.245 + i * 0.05, 1.925 - i * 0.038, 0.055], [0.325 + i * 0.054, 2.03 - i * 0.04, 0.05], 0.0185, 0.013, { bone: 'quiff', k: 0.012 }))], { res: 0.013, metal: 0.7, rough: 0.16, ao: 0.3 })
  // An ink socket, so the whites pop off the skin.
  s.layer('#1b1030', both((q) => ball([q * 0.15, 1.195, 0.312], [0.148, 0.174, 0.078], { bone: 'head', rot: [-0.04, q * 0.27, 0] })), { res: 0.024, ao: 0, rough: 0.5 })
  // Brows
  s.layer('#a3064e', [tube([[-0.285, 1.335, 0.385, 0.02], [-0.18, 1.365, 0.45, 0.033], [-0.085, 1.345, 0.465, 0.026]], { bone: 'browR' }), tube([[0.285, 1.335, 0.385, 0.02], [0.18, 1.365, 0.45, 0.033], [0.085, 1.345, 0.465, 0.026]], { bone: 'browL' })], { res: 0.014, rough: 0.5, ao: 0 })
  // The puffer: three fat tyres and a collar to hide in.
  const coat = (_x: number, y: number, _z: number) => mix(C.coatLo, C.coat, sstep(0.36, 0.62, y))
  s.layer(coat, [
    ball([0, 0.45, 0], [0.305, 0.115, 0.265], { bone: 'hips', k: 0.025 }), ball([0, 0.585, 0], [0.32, 0.12, 0.28], { bone: 'chest', k: 0.025 }),
    ball([0, 0.715, 0], [0.29, 0.115, 0.25], { bone: 'chest', k: 0.025 }), ring([0, 0.835, 0.02], 0.17, 0.085, { bone: 'chest', k: 0.03 }),
    ball([0, 0.8, -0.23], [0.2, 0.15, 0.13], { bone: 'chest', k: 0.03 }),
  ], { rough: 0.24 })
  for (const q of [1, -1] as const) {
    const n = q > 0 ? 'L' : 'R'
    s.layer(coat, [ball([q * 0.29, 0.695, 0], [0.115, 0.115, 0.12], { bone: `arm${n}`, k: 0.02 }), ball([q * 0.395, 0.62, 0], [0.105, 0.11, 0.115], { bone: `arm${n}`, k: 0.02 }), ball([q * 0.49, 0.555, 0], [0.095, 0.105, 0.11], { bone: `fore${n}`, k: 0.02 })], { rough: 0.24, soft: 0.05 })
    s.layer(C.teal, [ring([q * 0.545, 0.515, 0], 0.062, 0.03, { bone: `fore${n}`, rot: [0, 0, q * 0.96] })], { res: 0.014, rough: 0.3 })
    // Mitts of hands: four real digits, the index on its own bone so it can point.
    s.layer(C.skin, [
      ball([q * 0.575, 0.495, 0], 0.058, { bone: `hand${n}`, k: 0.04 }),
      ball([q * 0.625, 0.46, 0.0], [0.082, 0.062, 0.086], { bone: `hand${n}`, k: 0.03, rot: [0, 0, q * -0.6] }),
      limb([q * 0.67, 0.43, 0.045], [q * 0.79, 0.36, 0.05], 0.034, 0.032, { bone: `fing${n}`, k: 0.02 }),
      limb([q * 0.675, 0.415, -0.015], [q * 0.755, 0.345, -0.02], 0.037, 0.035, { bone: `hand${n}`, k: 0.012 }), limb([q * 0.66, 0.41, -0.07], [q * 0.71, 0.345, -0.095], 0.034, 0.031, { bone: `hand${n}`, k: 0.012 }),
      limb([q * 0.6, 0.47, 0.07], [q * 0.655, 0.505, 0.15], 0.036, 0.034, { bone: `hand${n}`, k: 0.03 }),
    ], { res: 0.0135, rough: 0.42 })
    // Trousers, turn-ups, and boots two sizes too big.
    s.layer(C.blue, [limb([q * 0.12, 0.38, 0], [q * 0.14, 0.25, 0.01], 0.13, 0.115, { bone: `leg${n}`, k: 0.05 }), limb([q * 0.14, 0.25, 0.01], [q * 0.148, 0.18, 0], 0.112, 0.1, { bone: `shin${n}`, k: 0.05 })], { rough: 0.5 })
    s.layer('#7ad0ff', [ring([q * 0.148, 0.175, 0], 0.085, 0.032, { bone: `shin${n}` })], { res: 0.017, rough: 0.5 })
    s.layer(C.boot, [ball([q * 0.155, 0.1, 0.1], [0.118, 0.1, 0.145], { bone: `foot${n}`, k: 0.06 }), ball([q * 0.15, 0.12, -0.03], [0.1, 0.12, 0.11], { bone: `foot${n}`, k: 0.06 }), box([q * 0.15, -0.06, 0.05], [0.3, 0.1, 0.4], 0.01, { bone: `foot${n}`, sub: true, k: 0.01 })], { rough: 0.2 })
    s.layer(C.white, [raw([q * 0.155, 0.032, 0.045], [0.145, 0.034, 0.225], (x, y, z) => { const d = Math.hypot(x / 0.72, z * (z > 0 ? 0.92 : 1)) - 0.19; const v = Math.abs(y) - 0.012; return Math.hypot(Math.max(d + 0.02, 0), Math.max(v, 0)) + Math.min(Math.max(d + 0.02, v), 0) - 0.02 }, { bone: `foot${n}` }),
      ...[0, 1].map((i) => limb([q * 0.155 - 0.05, 0.185 - i * 0.012, 0.075 + i * 0.05], [q * 0.155 + 0.05, 0.185 - i * 0.012, 0.075 + i * 0.05], 0.014, 0.014, { bone: `foot${n}` }))], { res: 0.013, rough: 0.35 })
  }
  // Zip, and on her back the badge she sewed herself: a fried egg.
  s.layer(C.teal, [ball([0, 0.735, 0.255], [0.036, 0.036, 0.026], { bone: 'chest' }), ball([0, 0.6, 0.283], [0.038, 0.038, 0.026], { bone: 'chest' }), ball([0, 0.455, 0.268], [0.038, 0.038, 0.026], { bone: 'hips' })], { res: 0.013, rough: 0.15 })
  s.layer('#ffffff', [raw([0.0, 0.625, -0.265], [0.2, 0.17, 0.045], (x, y, z) => { const a = Math.atan2(y, x); const d = Math.hypot(x, y * 1.12) - 0.145 - 0.022 * Math.sin(a * 3 + 0.6) - 0.014 * Math.sin(a * 5); return Math.hypot(Math.max(d + 0.03, 0), z) - 0.03 }, { bone: 'chest' })], { res: 0.013, rough: 0.2 })
  s.layer('#ff7a00', [ball([0.02, 0.635, -0.295], [0.066, 0.064, 0.035], { bone: 'chest' })], { res: 0.012, rough: 0.12 })

  return new Rig(s, {
    head, eyes: { at: [0.15, 1.195, 0.325], r: [0.132, 0.158, 0.085], yaw: 0.27, pitch: -0.04 }, iris: '#00a35c', lid: '#ffab84',
    mouth: { at: [0, 0.985], half: [0.23, 0.165], from: 0.6 }, gap: 1, thick: 0.62, jawDrop: 0.09, browUnit: 0.1,
  }, { ink: 0.0135, coat: 0.55 })
}

// ---------------------------------------------------------------- Big Broth
export function broth(): Rig {
  const s = new Sculpt(); s.res = 0.04; s.slack = 0.0018
  const RED = '#ff3a2d', DARK = '#c4122f'
  s.bone('hips', 'root', [0, 0.4, 0]).bone('chest', 'hips', [0, 0.85, 0]).bone('head', 'chest', [0, 1.3, 0.2]).bone('jaw', 'head', [0, 1.3, 0.3])
    .bone('browR', 'head', [-0.17, 1.66, 0.52]).bone('browL', 'head', [0.17, 1.66, 0.52]).bone('pot', 'head', [0, 1.72, 0.1])
    .bone('armR', 'chest', [-0.72, 1.16, 0]).bone('foreR', 'armR', [-1.02, 0.86, 0.06]).bone('handR', 'foreR', [-1.18, 0.5, 0.14])
    .bone('armL', 'chest', [0.72, 1.16, 0]).bone('foreL', 'armL', [1.02, 0.86, 0.06]).bone('handL', 'foreL', [1.18, 0.5, 0.14])
    .bone('legR', 'hips', [-0.3, 0.32, 0]).bone('legL', 'hips', [0.3, 0.32, 0]).bone('belly', 'hips', [0, 0.7, 0.3])
  const tone = (x: number, y: number, z: number) => {
    const c = mix(DARK, RED, sstep(0.3, 1.25, y))
    const n = Math.exp(-(x * x * 70 + (y - 1.47) ** 2 * 80)) * sstep(0.55, 0.68, z) * 0.8, ch = Math.exp(-((Math.abs(x) - 0.33) ** 2 * 40 + (y - 1.36) ** 2 * 50)) * 0.6 * sstep(0.25, 0.4, z)
    return c.lerp(new THREE.Color('#ff7a4d'), sstep(1.2, 1.7, y) * 0.35).lerp(new THREE.Color('#e4003f'), Math.max(n, ch) * 0.8)
  }
  const head: Prim[] = [
    ball([0, 1.6, 0.2], [0.36, 0.32, 0.34], { bone: 'head', k: 0.14 }),
    ...both((q) => ball([q * 0.3, 1.34, 0.3], [0.21, 0.2, 0.23], { bone: 'head', k: 0.14 })),
    ball([0, 1.24, 0.36], [0.44, 0.23, 0.31], { bone: 'jaw', k: 0.12 }),
    ball([0, 1.13, 0.42], [0.33, 0.17, 0.27], { bone: 'jaw', k: 0.12 }),
    ...both((q) => ball([q * 0.09, 1.09, 0.64], [0.09, 0.08, 0.07], { bone: 'jaw', k: 0.07 })),
    ball([0, 1.475, 0.62], [0.125, 0.105, 0.13], { bone: 'head', k: 0.05 }), ...both((q) => ball([q * 0.1, 1.445, 0.58], [0.075, 0.065, 0.08], { bone: 'head', k: 0.04 })),
    ...both((q) => ball([q * 0.39, 1.52, 0.12], [0.075, 0.13, 0.09], { bone: 'head', k: 0.05, rot: [0, q * 0.5, q * -0.35] })),
    ...both((q) => ball([q * 0.17, 1.49, 0.47], [0.15, 0.055, 0.07], { bone: 'head', k: 0.05, rot: [0, 0, q * -0.2] })),
  ]
  s.layer(tone, [head, limb([0, 1.05, 0.05], [0, 1.4, 0.18], 0.36, 0.3, { bone: 'chest', k: 0.12 })], { res: 0.032 })
  const torso: Prim[] = [ball([0, 0.92, 0], [0.76, 0.48, 0.5], { bone: 'chest', k: 0.2 }), ball([0, 0.62, 0.13], [0.7, 0.44, 0.56], { bone: 'belly', k: 0.2 }), ball([0, 0.42, 0], [0.56, 0.24, 0.44], { bone: 'hips', k: 0.16 }), ...both((q) => ball([q * 0.55, 1.13, 0], [0.33, 0.27, 0.32], { bone: 'chest', k: 0.16 }))]
  // A string vest under the apron.
  s.layer('#fff4df', torso, { rough: 0.6 })
  for (const q of [1, -1] as const) {
    const n = q > 0 ? 'L' : 'R'
    s.layer(tone, [ball([q * 0.72, 1.14, 0], [0.24, 0.24, 0.24], { bone: `arm${n}`, k: 0.1 }), limb([q * 0.78, 1.1, 0], [q * 1.0, 0.88, 0.05], 0.2, 0.16, { bone: `arm${n}`, k: 0.08 }), limb([q * 1.05, 0.8, 0.07], [q * 1.15, 0.56, 0.12], 0.24, 0.18, { bone: `fore${n}`, k: 0.1 }),
      ball([q * 1.19, 0.4, 0.16], [0.19, 0.18, 0.2], { bone: `hand${n}`, k: 0.05 }),
      ...[0, 1, 2].map((i) => tube([[q * 1.27, 0.35, 0.28 - i * 0.125, 0.076], [q * 1.24, 0.23, 0.3 - i * 0.125, 0.076], [q * 1.13, 0.2, 0.29 - i * 0.12, 0.07]], { bone: `hand${n}`, k: 0.02 })).flat(),
      limb([q * 1.07, 0.42, 0.28], [q * 1.1, 0.27, 0.38], 0.085, 0.075, { bone: `hand${n}`, k: 0.05 })], { res: 0.044, soft: 0.06 })
    s.layer('#ffcf1f', [ring([q * 1.265, 0.31, 0.28 - 0.125], 0.078, 0.03, { bone: `hand${n}`, rot: [0.1, 0, 0.2] })], { res: 0.02, metal: 0.85, rough: 0.2 })
    s.layer('#1a53ff', [limb([q * 0.3, 0.36, 0], [q * 0.32, 0.16, 0.02], 0.24, 0.2, { bone: `leg${n}`, k: 0.06 })], { rough: 0.6 })
    s.layer('#23123f', [ball([q * 0.33, 0.1, 0.12], [0.2, 0.13, 0.28], { bone: `leg${n}`, k: 0.05 }), box([q * 0.33, -0.1, 0.1], [0.4, 0.1, 0.5], 0.01, { bone: `leg${n}`, sub: true, k: 0.01 })], { rough: 0.18 })
    // Brows like two slugs.
    s.layer('#2a0b2e', [tube([[q * 0.33, 1.68, 0.44, 0.045], [q * 0.2, 1.7, 0.53, 0.068], [q * 0.055, 1.655, 0.56, 0.06]], { bone: `brow${n}` })], { res: 0.022, rough: 0.5, ao: 0 })
  }
  // The butcher's apron, laid over the belly, stripes and all; a gingham neckerchief.
  const grown = torso.map((p) => ({ ...p, f: (x: number, y: number, z: number) => p.f(x, y, z) - 0.028, lo: p.lo.map((v) => v - 0.03) as never, hi: p.hi.map((v) => v + 0.03) as never }))
  s.layer('#ffffff', [grown, raw([0, 0, 0], 3, (x, y, z) => -Math.max(-(z - 0.02), Math.abs(x) - (y > 0.95 ? 0.36 : 0.36 + 0.3 * sstep(0.95, 0.75, y)), y - 1.16, 0.26 - y), { sub: true, k: 0.03 })], { pat: 1, rough: 0.45, grow: 0.05 })
  s.layer('#ff2f6b', [ring([0, 1.08, 0.17], 0.36, 0.085, { bone: 'chest', rz: 0.4, rot: [0.18, 0, 0] }), ball([0, 0.98, 0.6], [0.1, 0.09, 0.07], { bone: 'chest', k: 0.04 }), limb([-0.03, 0.96, 0.62], [-0.16, 0.8, 0.66], 0.05, 0.075, { bone: 'chest', k: 0.03 }), limb([0.03, 0.96, 0.62], [0.17, 0.82, 0.66], 0.05, 0.075, { bone: 'chest', k: 0.03 })], { pat: 2, rough: 0.45 })
  // An underbite with a gold one.
  s.layer('#fff6dc', [box([-0.22, 1.275, 0.635], [0.058, 0.085, 0.045], 0.035, { bone: 'jaw', rot: [-0.1, -0.35, 0.1] })], { res: 0.018, rough: 0.15 })
  s.layer('#ffc21a', [box([0.22, 1.29, 0.635], [0.062, 0.1, 0.045], 0.035, { bone: 'jaw', rot: [-0.1, 0.35, -0.1] })], { res: 0.018, metal: 0.9, rough: 0.16 })
  return new Rig(s, {
    head, eyes: { at: [0.165, 1.575, 0.47], r: [0.115, 0.115, 0.08], yaw: 0.2 }, iris: '#ffb300', lid: '#b30a35',
    mouth: { at: [0, 1.27], half: [0.4, 0.235], from: 1.1 }, thick: 0.6, jawDrop: 0.14, browUnit: 0.12,
  }, { ink: 0.02, coat: 0.4 })
}

/** Broth's hat: a copper stockpot the size of a bus, still cooking. Origin at its base. */
export function stockpot() {
  const r0 = 0.03
  const copper = '#ff7a2e'
  const R = (y: number) => 0.44 + 0.03 * Math.sin(y * 3)
  const g = form(r0, (s) => {
    s.layer((_x, y) => mix('#c2410c', copper, sstep(0, 0.4, y)), [
      lathe([0, 0.27, 0], [0.56, 0.32, 0.56], (r, y) => { const w = Math.abs(r - R(y)) - 0.018, v = Math.max(-0.27 - y, y - 0.27); const wall = Math.hypot(Math.max(w, 0), Math.max(v, 0)) + Math.min(Math.max(w, v), 0) - 0.016; const fl = Math.max(r - 0.44, Math.abs(y + 0.25) - 0.02); return Math.min(wall, fl) }),
    ], { metal: 0.55, rough: 0.2 })
    s.layer('#ffc25a', [ring([0, 0.55, 0], 0.465, 0.045), ring([0, 0.05, 0], 0.45, 0.032), ...both((q) => [tube([[q * 0.47, 0.42, 0.12, 0.034], [q * 0.63, 0.44, 0.1, 0.036], [q * 0.63, 0.44, -0.1, 0.036], [q * 0.47, 0.42, -0.12, 0.034]], { k: 0.03 }), [ball([q * 0.47, 0.42, 0.13], 0.055, { k: 0.02 }), ball([q * 0.47, 0.42, -0.13], 0.055, { k: 0.02 })]].flat())], { metal: 0.6, rough: 0.18 })
    s.layer('#ff9d00', [lathe([0, 0.44, 0], [0.45, 0.05, 0.45], (r, y, a) => Math.max(r - 0.43, Math.abs(y - 0.012 * Math.sin(r * 26 + a * 2)) - 0.03)), ...[[0.2, 0.25, 0.07], [-0.25, 0.12, 0.05], [-0.1, 0.32, 0.055], [0.3, -0.05, 0.05], [0.05, -0.3, 0.07]].map(([x, z, r]) => ball([x!, 0.465, z!], r!, { k: 0.05 }))], { rough: 0.08 })
    s.layer('#23c552', [ball([-0.28, 0.5, 0.18], [0.09, 0.03, 0.06], { rot: [0.3, 0.5, 0.2] }), ball([0.1, 0.5, 0.36], [0.07, 0.025, 0.05], { rot: [0.3, -0.5, 0.2] })], { res: 0.016 })
    s.layer('#ff5a1f', [ring([0.27, 0.5, 0.2], 0.05, 0.035, { rot: [0.5, 0, 0.4] })], { res: 0.018 })
  })
  return toyMesh(g, 0.02, { coat: 0.8 })
}
export function ladle() {
  return toyMesh(form(0.034, (s) => {
    s.layer('#d9e6ff', [tube([[0, -0.35, 0, 0.05], [0, 1.2, 0, 0.05], [0.0, 1.35, 0.05, 0.055], [0, 1.4, 0.2, 0.06]], { k: 0.04 }), lathe([0, 1.32, 0.52], 0.36, (r, y) => { const d = Math.hypot(r, y) - 0.32; return Math.max(Math.abs(d) - 0.03, y - 0.06) }, { k: 0.05 })], { metal: 0.75, rough: 0.16 })
    s.layer('#ff2f6b', [limb([0, -0.45, 0], [0, 0.15, 0], 0.085, 0.07)], { rough: 0.2 })
  }), 0.02, { coat: 0.8 })
}

export function toyMesh(g: THREE.BufferGeometry, w: number, o: { coat?: number; rim?: number; cast?: boolean; max?: number } = {}) {
  const r = new THREE.Group(), m = new THREE.Mesh(g, toy({ coat: o.coat ?? 0.6, rim: o.rim ?? 1 }))
  m.castShadow = o.cast ?? true; m.receiveShadow = true
  r.add(m, new THREE.Mesh(g, ink(w, { max: o.max ?? 4.2 })))
  return r
}

// ---------------------------------------------------------------- Brenda
export function brenda(): Rig {
  const s = new Sculpt(); s.res = 0.03
  s.bone('body', 'root', [0, 0.3, 0]).bone('head', 'body', [0, 0.6, 0.05]).bone('jaw', 'head', [0, 0.68, 0.22]).bone('browR', 'head', [-0.1, 0.92, 0.18]).bone('browL', 'head', [0.1, 0.92, 0.18])
    .bone('wingR', 'body', [-0.24, 0.42, 0]).bone('wingL', 'body', [0.24, 0.42, 0]).bone('comb', 'head', [0, 0.94, 0])
  const head: Prim[] = [ball([0, 0.74, 0.04], [0.21, 0.22, 0.2], { bone: 'head', k: 0.1 }), ball([0, 0.655, 0.1], [0.17, 0.12, 0.14], { bone: 'jaw', k: 0.1 })]
  const white = (_x: number, y: number, _z: number) => mix('#ffd9c0', '#ffffff', sstep(0.1, 0.45, y))
  s.layer(white, [head, ball([0, 0.33, 0], [0.31, 0.27, 0.32], { bone: 'body', k: 0.14 }), limb([0, 0.45, 0.02], [0, 0.65, 0.04], 0.2, 0.17, { bone: 'body', k: 0.1 }),
    ...[-1, 0, 1].map((i) => limb([i * 0.05, 0.4, -0.22], [i * 0.12, 0.66 - Math.abs(i) * 0.07, -0.42], 0.09, 0.055, { bone: 'body', k: 0.04 }))], { rough: 0.5 })
  for (const q of [1, -1] as const) {
    const n = q > 0 ? 'L' : 'R'
    s.layer(white, [ball([q * 0.36, 0.38, 0], [0.15, 0.09, 0.13], { bone: `wing${n}`, k: 0.03, rot: [0, 0, q * -0.3] }), ...[0, 1, 2].map((i) => limb([q * 0.4, 0.37, 0.06 - i * 0.06], [q * (0.56 - i * 0.03), 0.33 - i * 0.03, 0.07 - i * 0.08], 0.05, 0.034, { bone: `wing${n}`, k: 0.02 }))], { rough: 0.5, res: 0.017 })
    s.layer('#7a4a2a', [tube([[q * 0.15, 0.915, 0.17, 0.012], [q * 0.09, 0.93, 0.2, 0.018], [q * 0.035, 0.915, 0.21, 0.014]], { bone: `brow${n}` })], { res: 0.01, ao: 0 })
    s.layer('#ff9a00', [limb([q * 0.12, 0.12, 0.02], [q * 0.13, 0.02, 0.03], 0.03, 0.03), ...[-1, 0, 1].map((i) => limb([q * 0.13, 0.02, 0.03], [q * 0.13 + i * 0.06, 0.02, 0.12], 0.026, 0.02, { k: 0.02 }))], { res: 0.013 })
  }
  s.layer('#ff1f45', [ball([0, 0.97, 0.07], [0.04, 0.075, 0.06], { bone: 'comb', k: 0.03 }), ball([0, 1.0, -0.02], [0.045, 0.1, 0.06], { bone: 'comb', k: 0.03 }), ball([0, 0.96, -0.11], [0.04, 0.075, 0.055], { bone: 'comb', k: 0.03 }), ...both((q) => ball([q * 0.035, 0.57, 0.24], [0.035, 0.065, 0.03], { bone: 'jaw', k: 0.02 }))], { res: 0.015, rough: 0.25 })
  s.layer('#ffab00', [ball([0, 0.725, 0.24], [0.085, 0.052, 0.07], { bone: 'head', k: 0.03 }), limb([0, 0.722, 0.25], [0, 0.69, 0.365], 0.052, 0.016, { bone: 'head', k: 0.03 }), box([0, 0.65, 0.3], [0.2, 0.045, 0.2], 0.01, { bone: 'head', sub: true, k: 0.015 })], { res: 0.012, rough: 0.2 })
  s.layer('#ff7a00', [ball([0, 0.685, 0.235], [0.068, 0.035, 0.06], { bone: 'jaw', k: 0.03 }), limb([0, 0.683, 0.25], [0, 0.675, 0.33], 0.034, 0.014, { bone: 'jaw', k: 0.03 })], { res: 0.012, rough: 0.2 })
  // Pearls. She has standards.
  s.layer('#eaf6ff', Array.from({ length: 15 }, (_, i) => { const a = (i / 15) * Math.PI * 2; return ball([Math.sin(a) * 0.205, 0.53 - Math.cos(a) * 0.025, 0.045 + Math.cos(a) * 0.2], 0.034, { bone: 'body', k: 0.001 }) }), { res: 0.013, rough: 0.08 })
  return new Rig(s, { head: [...head], eyes: { at: [0.105, 0.8, 0.165], r: [0.092, 0.105, 0.06], yaw: 0.35 }, iris: '#ff7a00', lid: '#00c8d6', mouth: { at: [0, 0.3], half: [0.01, 0.01], from: 0.6 }, jawDrop: 0.09, browUnit: 0.06 }, { ink: 0.012 })
}

// ---------------------------------------------------------------- The Skillets
export const GOON = { uShoulder: { value: new THREE.Vector3(0.3, 0.46, 0) }, uHip: { value: new THREE.Vector3(0.14, 0.2, 0) } }
function goonSculpt(mood: 'mean' | 'scared', lod: number) {
  const s = new Sculpt(); s.res = 0.036; s.lod = lod; s.slack = 0.009
  s.bone('armL', 'root', [0.3, 0.46, 0]).bone('armR', 'root', [-0.3, 0.46, 0]).bone('legL', 'root', [0.14, 0.2, 0]).bone('legR', 'root', [-0.14, 0.2, 0]).bone('pan', 'root', [0, 0.8, 0])
  const mean = mood === 'mean'
  s.layer((_x, y) => mix('#d4103f', '#ff4a35', sstep(0.15, 0.7, y)), [
    ball([0, 0.36, 0], [0.33, 0.25, 0.27], { k: 0.12 }), ball([0, 0.63, 0], [0.31, 0.27, 0.27], { k: 0.12 }), ball([0, 0.48, 0.12], [0.27, 0.13, 0.2], { k: 0.1 }), ball([0, 0.63, 0.28], [0.06, 0.05, 0.06], { k: 0.03 }),
  ])
  for (const q of [1, -1] as const) {
    const n = q > 0 ? 'L' : 'R'
    s.layer('#ff3b35', [limb([q * 0.28, 0.47, 0], [q * 0.44, 0.3, 0.05], 0.085, 0.065, { bone: `arm${n}`, k: 0.04 }), ball([q * 0.47, 0.25, 0.07], [0.09, 0.09, 0.09], { bone: `arm${n}`, k: 0.03 }), limb([q * 0.44, 0.25, 0.13], [q * 0.42, 0.29, 0.17], 0.035, 0.03, { bone: `arm${n}`, k: 0.02 })], { res: 0.04 })
    s.layer('#1a4dff', [limb([q * 0.14, 0.24, 0], [q * 0.15, 0.13, 0], 0.12, 0.1, { bone: `leg${n}` })], { rough: 0.5 })
    s.layer('#241046', [ball([q * 0.155, 0.075, 0.06], [0.115, 0.085, 0.165], { bone: `leg${n}` })], { rough: 0.18 })
    // Eyes and brows are modelled, for a crowd has one material.
    const ey = mean ? 0.7 : 0.72, r = mean ? 0.088 : 0.112
    s.layer('#ffffff', [ball([q * 0.115, ey, 0.225], [r, r * 1.1, 0.06])], { res: 0.03, rough: 0.12, ao: 0.4 })
    s.layer('#120722', [ball([q * (mean ? 0.095 : 0.11), ey - (mean ? 0.005 : 0), 0.272], mean ? [0.04, 0.046, 0.026] : [0.028, 0.032, 0.026])], { res: 0.012, rough: 0.05, ao: 0 })
    s.layer('#2a0b2e', [mean ? tube([[q * 0.23, 0.85, 0.2, 0.026], [q * 0.13, 0.8, 0.28, 0.038], [q * 0.035, 0.735, 0.3, 0.032]]) : tube([[q * 0.22, 0.83, 0.2, 0.02], [q * 0.13, 0.88, 0.24, 0.028], [q * 0.05, 0.92, 0.24, 0.022]])], { res: 0.017, ao: 0 })
  }
  if (mean) {
    s.layer('#3a0018', [ball([0, 0.5, 0.29], [0.17, 0.065, 0.05])], { res: 0.02, ao: 0, rough: 0.6 })
    s.layer('#fff4d6', [box([-0.095, 0.5, 0.335], [0.034, 0.05, 0.022], 0.018), box([0.03, 0.487, 0.345], [0.028, 0.036, 0.022], 0.018), box([0.115, 0.505, 0.33], [0.032, 0.055, 0.022], 0.018)], { res: 0.013, ao: 0, rough: 0.15 })
  } else {
    s.layer('#3a0018', [ball([0, 0.475, 0.28], [0.12, 0.13, 0.06])], { res: 0.02, ao: 0, rough: 0.6 })
    s.layer('#ff5a78', [ball([0, 0.4, 0.315], [0.075, 0.05, 0.035])], { res: 0.014, ao: 0 })
    s.layer('#fff4d6', [box([-0.05, 0.565, 0.32], [0.032, 0.035, 0.02], 0.014)], { res: 0.012, ao: 0 })
  }
  // The saucepan helmet, handle and all.
  s.layer('#9fc4ff', [lathe([0, 0.92, -0.02], [0.36, 0.17, 0.36], (r, y) => { const R = 0.315 - y * 0.12; return puck(R, 0.15, 0.05)(r, y) }, { bone: 'pan', rot: [-0.12, 0, 0.1] }), ring([0, 0.795, -0.03], 0.325, 0.03, { bone: 'pan', k: 0.03, rot: [-0.12, 0, 0.1] }), limb([-0.3, 0.92, -0.1], [-0.4, 0.95, -0.16], 0.03, 0.03, { bone: 'pan', k: 0.02 })], { metal: 0.65, rough: 0.2, res: 0.034 })
  s.layer('#ffb800', [limb([-0.42, 0.955, -0.17], [-0.72, 1.03, -0.33], 0.05, 0.062, { bone: 'pan' })], { rough: 0.2 })
  // Neckerchief, and a wooden spoon in one fist.
  s.layer('#1f6bff', [ring([0, 0.33, 0.02], 0.27, 0.05, { rz: 0.24 }), limb([0.0, 0.31, 0.28], [0.07, 0.2, 0.31], 0.035, 0.055, { k: 0.02 })], { rough: 0.4 })
  s.layer('#ffb35c', [limb([0.47, 0.22, 0.0], [0.51, 0.24, 0.42], 0.028, 0.026, { bone: 'armL' }), ball([0.52, 0.245, 0.5], [0.075, 0.04, 0.11], { bone: 'armL', k: 0.03 })], { res: 0.02, rough: 0.5 })
  const g = s.build(), I = g.getAttribute('skinIndex'), W = g.getAttribute('skinWeight'), n = I.count, limbs = new Float32Array(n * 4), pan = new Float32Array(n)
  for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const b = I.getComponent(i, j), w = W.getComponent(i, j); if (b >= 1 && b <= 4) limbs[i * 4 + b - 1]! += w; if (b === 5) pan[i]! += w }
  g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight')
  g.setAttribute('aLimb', new THREE.BufferAttribute(limbs, 4)); g.setAttribute('aPan', new THREE.BufferAttribute(pan, 1))
  return g
}

export interface Body { x: number; y: number; z: number; ry: number; rx?: number; rz?: number; s: number; sq?: number; phase: number; stride: number; up: number; lean?: number; tint?: THREE.Color }
export class Crowd {
  group = new THREE.Group()
  private fill: THREE.InstancedMesh; private line: THREE.InstancedMesh; private anim: THREE.InstancedBufferAttribute
  constructor(mood: 'mean' | 'scared', public max: number, lod = 1) {
    const g = goonSculpt(mood, lod); this.anim = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); g.setAttribute('aAnim', this.anim)
    this.fill = new THREE.InstancedMesh(g, toy({ crowd: true, coat: 0.5, uniforms: GOON }), max); this.fill.castShadow = lod === 1; this.fill.receiveShadow = true; this.fill.customDepthMaterial = crowdDepth(GOON)
    this.line = new THREE.InstancedMesh(g, ink(0.02, { crowd: true, uniforms: GOON }), max); this.line.instanceMatrix = this.fill.instanceMatrix
    this.fill.frustumCulled = this.line.frustumCulled = false; this.group.add(this.fill, this.line)
  }
  set(b: Body[]) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), n = Math.min(b.length, this.max)
    for (let i = 0; i < n; i++) {
      const o = b[i]!, sq = o.sq ?? 1
      m.compose(new THREE.Vector3(o.x, o.y, o.z), q.setFromEuler(e.set(o.rx ?? 0, o.ry, o.rz ?? 0, 'YXZ')), new THREE.Vector3(o.s / Math.sqrt(sq), o.s * sq, o.s / Math.sqrt(sq)))
      this.fill.setMatrixAt(i, m); this.anim.setXYZW(i, o.phase, o.stride, o.up, o.lean ?? 0)
      this.fill.setColorAt(i, o.tint ?? new THREE.Color(1, 1, 1))
    }
    this.fill.count = this.line.count = n; this.group.visible = n > 0
    this.fill.instanceMatrix.needsUpdate = true; this.anim.needsUpdate = true; if (this.fill.instanceColor) this.fill.instanceColor.needsUpdate = true
  }
}
