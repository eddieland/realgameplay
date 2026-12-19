import { label, O, svg } from '../art.ts'
import type { GameInfo } from '../../shell/types.ts'

const grid = [0, 1, 2, 3]
  .flatMap((r) => [0, 1, 2, 3].map((c) => `<rect x="${20 + c * 30}" y="${58 + r * 30}" width="30" height="30" fill="#ffffff" fill-opacity="${(r + c) % 2 ? 0.18 : 0.3}"/>`))
  .join('')
const path = 'M35 50 V103 H95 V133 H125 V170'

export const info: GameInfo = {
  slug: 'pipes',
  title: 'Flow Fix',
  pitch: 'Turn the pipe pieces until the water can get from the tap to the tub. Before it floods.',
  caption: 'FIX IT IN 3 MOVES',
  howTo: [
    'Tap a pipe piece to turn it.',
    'Open the tap when you think the path is whole.',
    'Fewer turns, more stars.',
  ],
  colors: { sky: '#c9b8ff', ground: '#8f7bdc', accent: '#3aa0ff' },
  art: svg(
    '#c9b8ff',
    `<path d="M20 58 H140 V178 H20 Z" fill="#8f7bdc" ${O}/>` +
      grid +
      `<path d="${path}" fill="none" stroke="#1b1530" stroke-width="16" stroke-linejoin="round"/><path d="${path}" fill="none" stroke="#9aa3b8" stroke-width="10" stroke-linejoin="round"/>` +
      `<path d="${path}" fill="none" stroke="#3aa0ff" stroke-width="5" stroke-linejoin="round" stroke-dasharray="78 400"/>` +
      `<rect x="24" y="40" width="22" height="12" rx="3" fill="#9aa3b8" ${O}/>` +
      `<path d="M106 170 H146 L140 192 H112 Z" fill="#fff" ${O}/>` +
      `<circle cx="110" cy="118" r="13" fill="none" stroke="#ffd23f" stroke-width="3" stroke-dasharray="60 30"/>` +
      label(110, 118, '↻', 13, '#ffd23f'),
  ),
}
