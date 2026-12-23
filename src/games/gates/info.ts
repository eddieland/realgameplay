import { INK, label, O, outline, road, svg } from '../art.ts'
import type { GameInfo } from '../../shell/types.ts'

const thin = outline(2)
/** The last donut, and what is left of the sky around it. */
const sprinkles = [[-19, -9, 30], [-9, -20, 80], [6, -21, 10], [19, -12, 120], [22, 3, 60], [14, 17, 20], [-2, 22, 95], [-17, 15, 140], [-23, 3, 70]] as const
const candy = ['#ffcf1f', '#25c8ff', '#35e07a', '#ff8a1f', '#ffffff']
const donut =
  `<g transform="translate(80 78)"><circle r="33" fill="#ffc06a" ${O}/><path d="M-30 0 Q-30 -30 0 -30 Q30 -30 30 0 Q29 14 22 15 Q17 27 9 23 Q1 32 -7 24 Q-16 27 -20 16 Q-30 14 -30 0 Z" fill="#ff5fb4" ${thin}/><circle r="10" fill="#8fd3ff" ${O}/>` +
  sprinkles.map(([x, y, a], i) => `<path d="M-2.5 0 H2.5" transform="translate(${x} ${y}) rotate(${a})" stroke="${candy[i % 5]}" stroke-width="3.4" stroke-linecap="round"/>`).join('') + `</g>`
const gate = (x: number, text: string, fill: string, bad: boolean) => {
  const eye = (dx: number, s: number) => `<circle cx="${x + dx}" cy="101" r="7" fill="#fff" ${thin}/><circle cx="${x + dx}" cy="103" r="${bad ? 2.4 : 3.6}" fill="${INK}"/><path d="M${x + dx - 6} ${bad ? 95 - s * 3 : 92 + s} L${x + dx + 6} ${bad ? 95 + s * 3 : 92 - s}" ${outline(3)}/>`
  return `<path d="M${x - 32} 108 H${x + 32} V150 H${x - 32} Z" fill="${fill}" fill-opacity="0.85" ${O}/><path d="M${x - 32} 104 V153 M${x + 32} 104 V153" ${outline(8)}/><path d="M${x - 32} 104 V153 M${x + 32} 104 V153" stroke="#fff" stroke-width="3.5" stroke-dasharray="5 4"/>${eye(-9, 1)}${eye(9, -1)}${label(x, 131, text, 24)}`
}
/** An Errand from behind: blue, in a courier's cap, with a parcel. */
const errand = (x: number, y: number) =>
  `<ellipse cx="${x}" cy="${y}" rx="10" ry="12" fill="#25a8ff" ${thin}/><path d="M${x - 8} ${y - 6} Q${x} ${y - 20} ${x + 8} ${y - 6} Z" fill="#2ee08a" ${thin}/><path d="M${x} ${y - 12} V${y - 7}" stroke="#fff" stroke-width="3.5"/><rect x="${x - 4.5}" y="${y - 1}" width="9" height="8" rx="1.5" fill="#ffb55e" ${outline(1.5)}/>`

export const info: GameInfo = {
  slug: 'gates',
  title: 'Gate Rush',
  pitch: 'Duke Grumbo took the last donut. Steer your crowd through the right gates, make it enormous, and go and get it back.',
  caption: 'WHY WOULD YOU PICK THAT GATE',
  howTo: [
    'Drag left and right to steer the crowd.',
    'Your gumballs feed the gate you are lined up with. Red ones climb four times as fast.',
    'A red number smaller than your crowd is a bargain if you line up early. A little bigger can be too, if you are there first. A lot bigger is a trap.',
    'At the end the two crowds cancel out, one for one. Have more than the red number.',
  ],
  colors: { sky: '#8fd3ff', ground: '#8a5cf0', accent: '#ff5fb4' },
  load: () => import('./game.ts'),
  art: svg(
    '#8fd3ff',
    `<circle cx="80" cy="84" r="62" fill="#ff9ccf"/><rect y="112" width="160" height="88" fill="#5fd06a"/>${road(112, 40, '#8a5cf0')}${donut}` +
      gate(43, '×5', '#1f8bff', false) + gate(117, '−13', '#ff2f4e', true) +
      [[62, 170], [98, 168], [80, 172], [48, 182], [112, 182], [70, 187], [92, 188]].map(([x, y]) => errand(x!, y!)).join(''),
  ),
}
