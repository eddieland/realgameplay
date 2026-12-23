import { crowd, label, O, outline, road, svg } from '../art.ts'
import type { GameInfo } from '../../shell/types.ts'

export const info: GameInfo = {
  slug: 'gates',
  title: 'Gate Rush',
  pitch: 'Steer your crowd through the right gates to multiply it, then pile into the crowd at the end.',
  caption: 'WHICH GATE WOULD YOU PICK?',
  howTo: [
    'Drag left and right to steer the crowd.',
    'Blue gates add or multiply. Red gates take away.',
    'At the end, your crowd and theirs cancel out one for one. Have more.',
  ],
  load: () => import('./game.ts'),
  colors: { sky: '#8fd3ff', ground: '#46c3a3', accent: '#3aa0ff' },
  art: svg(
    '#8fd3ff',
    `<rect y="64" width="160" height="136" fill="#46c3a3"/>${road(64, 22, '#7b86d9')}` +
      `<path d="M18 96 H78 V134 H18 Z" fill="#3aa0ff" fill-opacity="0.85" ${O}/>${label(48, 115, '×3', 22)}` +
      `<path d="M82 96 H142 V134 H82 Z" fill="#ff4d5e" fill-opacity="0.85" ${O}/>${label(112, 115, '−20', 20)}` +
      `<path d="M18 92 V138 M78 92 V138 M82 92 V138 M142 92 V138" ${outline(5)}/>` +
      crowd(80, 172, 16, '#3aa0ff'),
  ),
}
