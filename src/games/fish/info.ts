import { fish, O, svg } from '../art.ts'
import type { GameInfo } from '../../shell/types.ts'

const bubbles = [
  [30, 60, 4],
  [36, 72, 2.5],
  [132, 150, 3],
  [126, 162, 5],
]
  .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#dff3ff" stroke-width="1.5"/>`)
  .join('')

export const info: GameInfo = {
  slug: 'fish',
  title: 'Bigger Fish',
  pitch: 'Eat the fish with smaller numbers to grow. Stay away from the ones with bigger numbers.',
  caption: 'EAT OR GET EATEN',
  howTo: [
    'Drag to swim.',
    'Touch a fish with a smaller number to eat it and add its number to yours.',
    'Touch a bigger one and it eats you.',
  ],
  colors: { sky: '#1e88e5', ground: '#0d3c7a', accent: '#ff8a2a' },
  art: svg(
    '#1e88e5',
    `<rect y="150" width="160" height="50" fill="#0d3c7a"/><path d="M0 186 Q20 176 40 186 T80 186 T120 186 T160 186 V200 H0 Z" fill="#e8c77c" ${O}/>` +
      bubbles +
      fish(108, 82, 28, '#a05cff', 60, true) +
      fish(52, 128, 18, '#ff8a2a', 24) +
      fish(124, 128, 12, '#36d96b', 8, true) +
      fish(96, 164, 13, '#ffd23f', 15),
  ),
}
