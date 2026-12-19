import { label, O, svg } from '../art.ts'
import type { GameInfo } from '../../shell/types.ts'

const ladder = `<path d="M38 150 V186 M52 150 V186 M38 158 H52 M38 168 H52 M38 178 H52" ${O}/>`
const banana = `<path d="M100 156 Q104 184 130 178 Q112 176 110 156 Z" fill="#ffe14d" ${O}/>`

export const info: GameInfo = {
  slug: 'pick',
  title: 'Pick One',
  pitch: 'Someone is stuck. Two things to choose from. Only one of them helps.',
  caption: 'ONLY A GENIUS PICKS RIGHT',
  howTo: [
    'Look at the trouble, then tap one of the two choices.',
    'Pick right and the scene plays out. Pick wrong and it plays out too.',
    'Every level is a new scene.',
  ],
  colors: { sky: '#ffe28a', ground: '#c98f55', accent: '#36d96b' },
  art: svg(
    '#ffe28a',
    `<rect y="70" width="160" height="66" fill="#c98f55"/><path d="M0 70 H160" ${O}/>` +
      `<path d="M52 70 V132 H108 V70" fill="#5a3a22" ${O}/>` +
      `<rect x="72" y="104" width="16" height="22" rx="5" fill="#ff4d5e" ${O}/><circle cx="80" cy="96" r="8" fill="#ffcf9e" ${O}/>` +
      `<path d="M76 99 Q80 96 84 99" fill="none" stroke="#1b1530" stroke-width="1.5"/>` +
      label(98, 84, '!', 18, '#ffd23f') +
      `<rect x="22" y="144" width="46" height="48" rx="8" fill="#fff" ${O}/><rect x="92" y="144" width="46" height="48" rx="8" fill="#fff" ${O}/>` +
      ladder +
      banana,
  ),
}
