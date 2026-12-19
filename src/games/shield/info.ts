import { O, svg } from '../art.ts'
import type { GameInfo } from '../../shell/types.ts'

const drops = [
  [24, 52],
  [48, 64],
  [70, 50],
  [96, 62],
  [120, 52],
  [140, 68],
  [36, 84],
  [108, 86],
  [60, 92],
  [132, 96],
]
  .map(([x, y]) => `<path d="M${x} ${y} l-4 10" stroke="#8fd3ff" stroke-width="3" stroke-linecap="round"/>`)
  .join('')

export const info: GameInfo = {
  slug: 'shield',
  title: 'Line Guard',
  pitch: 'Draw one line to keep the rain off the campfire. Then hold on for ten seconds.',
  caption: 'DRAW TO SAVE THE FIRE',
  howTo: [
    'Draw one line with your finger or the mouse. You only get one.',
    'When you let go, the rain starts. Your line falls and rolls like anything else.',
    'Keep the fire burning until the timer runs out.',
  ],
  colors: { sky: '#23305e', ground: '#3d2d4f', accent: '#ff8a2a' },
  art: svg(
    '#23305e',
    drops +
      `<path d="M28 132 Q80 96 132 132" fill="none" stroke="#1b1530" stroke-width="10" stroke-linecap="round"/><path d="M28 132 Q80 96 132 132" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>` +
      `<rect y="176" width="160" height="24" fill="#3d2d4f"/><path d="M0 176 H160" ${O}/>` +
      `<path d="M58 180 L102 168 M58 168 L102 180" stroke="#8a5a32" stroke-width="8" stroke-linecap="round"/>` +
      `<path d="M80 128 Q98 150 92 166 Q80 174 68 166 Q62 150 80 128 Z" fill="#ff8a2a" ${O}/><path d="M80 146 Q88 158 84 166 Q80 170 76 166 Q72 158 80 146 Z" fill="#ffd23f"/>`,
  ),
}
