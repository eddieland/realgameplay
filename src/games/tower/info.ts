import { label, O, outline, svg } from '../art.ts'
import type { GameInfo } from '../../shell/types.ts'

const rooms = [
  [72, 146, 5],
  [110, 146, 32],
  [72, 108, 18],
  [110, 108, 90],
  [72, 70, 40],
  [110, 70, 250],
]
  .map(
    ([x, y, n]) =>
      `<rect x="${x}" y="${y}" width="34" height="34" fill="#f2d3a6" ${O}/><circle cx="${x! + 17}" cy="${y! + 24}" r="7" fill="#ff4d5e" ${outline(2)}/>${label(x! + 17, y! + 9, String(n), 11)}`,
  )
  .join('')

export const info: GameInfo = {
  slug: 'tower',
  title: 'Power Climb',
  pitch: 'Your hero has a number. Take on rooms with smaller numbers, add theirs to yours, and climb.',
  caption: 'CAN YOU BEAT 250?',
  howTo: [
    'Drag your hero into a room in the tower.',
    'If your number is bigger, you win and add theirs to yours. If not, you lose.',
    'Clear every room. The order is the whole puzzle.',
  ],
  colors: { sky: '#9fe3ff', ground: '#6fcf6a', accent: '#ff4d5e' },
  art: svg(
    '#9fe3ff',
    `<rect y="182" width="160" height="18" fill="#6fcf6a"/>` +
      `<path d="M64 64 L107 46 L150 64 Z" fill="#a05cff" ${O}/><rect x="68" y="64" width="78" height="120" fill="#c98f55" ${O}/>` +
      rooms +
      `<rect x="14" y="168" width="44" height="14" fill="#c98f55" ${O}/>` +
      `<rect x="28" y="148" width="16" height="20" rx="5" fill="#3aa0ff" ${O}/><circle cx="36" cy="141" r="7" fill="#ffcf9e" ${O}/>` +
      label(36, 124, '12', 18),
  ),
}
