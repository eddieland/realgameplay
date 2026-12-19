import { O, outline, svg } from '../art.ts'
import type { GameInfo } from '../../shell/types.ts'

const coins = [
  [104, 86],
  [118, 84],
  [111, 74],
  [126, 92],
  [98, 96],
  [114, 96],
]
  .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="#ffd23f" ${outline(2)}/>`)
  .join('')

export const info: GameInfo = {
  slug: 'pins',
  title: 'Pin Panic',
  pitch: 'Pull the pins in the right order so the gold reaches the knight and the lava does not.',
  caption: '99% FAIL THIS LEVEL',
  howTo: [
    'Tap a pin to pull it out. Things fall.',
    'Lava burns. Water and lava make stone.',
    'Get the gold down to the knight, and keep the knight safe.',
  ],
  colors: { sky: '#2b2450', ground: '#4a3f86', accent: '#ffd23f' },
  art: svg(
    '#2b2450',
    `<path d="M22 50 H138 V190 H22 Z" fill="#ffffff" fill-opacity="0.12" ${O}/>` +
      `<path d="M80 50 V112" ${O}/>` +
      `<path d="M30 112 Q30 64 52 70 Q74 58 74 112 Z" fill="#ff6a2a" ${O}/>` +
      coins +
      `<path d="M10 112 H76 M84 112 H150" stroke="#ffd23f" stroke-width="6" stroke-linecap="round"/><path d="M10 112 H76 M84 112 H150" stroke="#1b1530" stroke-width="1.5" stroke-opacity="0.5"/>` +
      `<circle cx="10" cy="112" r="6" fill="none" stroke="#ffd23f" stroke-width="4"/><circle cx="150" cy="112" r="6" fill="none" stroke="#ffd23f" stroke-width="4"/>` +
      `<path d="M66 186 V168 Q66 152 80 152 Q94 152 94 168 V186 Z" fill="#b9c2d6" ${O}/><path d="M71 166 H89" stroke="#1b1530" stroke-width="3"/>`,
  ),
}
