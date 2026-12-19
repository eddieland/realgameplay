import { label, O, outline, road, svg } from '../art.ts'
import type { GameInfo } from '../../shell/types.ts'

const gun = `<path d="M94 132 H130 V141 H112 L108 152 H100 L103 141 H94 Z" fill="#ffd23f" ${O}/><path d="M130 134 H138" ${O}/>`
const shots = [158, 140, 122].map((y) => `<circle cx="80" cy="${y}" r="2.5" fill="#fff6b0" ${outline(1.5)}/>`).join('')

export const info: GameInfo = {
  slug: 'loadout',
  title: 'Loadout Lane',
  pitch: 'Run the lane, shoot the number blocks, and grab every gun on the way: each one is better than the last.',
  caption: 'ONLY 1% GET THE GOLD GUN',
  howTo: [
    'Drag left and right to change lanes. You fire on your own.',
    'Shoot a block down to zero to break it. Its number is its health.',
    'Run over a gun to swap up. Shoot a gun first to upgrade it.',
    'Reach the end with the strongest gun you can.',
  ],
  colors: { sky: '#7fd1ff', ground: '#4fbf5a', accent: '#ffd23f' },
  load: () => import('./game.ts'),
  art: svg(
    '#7fd1ff',
    `<rect y="86" width="160" height="114" fill="#4fbf5a"/>${road(86, 18, '#c9c3da')}` +
      `<path d="M80 92 V100 M80 108 V118" stroke="#fff" stroke-width="2"/>` +
      `<rect x="50" y="94" width="26" height="22" rx="3" fill="#ff4d5e" ${O}/>${label(63, 105, '25', 13)}` +
      `<rect x="84" y="94" width="26" height="22" rx="3" fill="#a05cff" ${O}/>${label(97, 105, '40', 13)}` +
      gun +
      shots +
      `<rect x="72" y="178" width="16" height="16" rx="5" fill="#3aa0ff" ${O}/><circle cx="80" cy="172" r="7" fill="#ffcf9e" ${O}/>`,
  ),
}
