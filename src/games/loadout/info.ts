import { INK, label, O, outline, road, svg } from '../art.ts'
import type { GameInfo } from '../../shell/types.ts'

const thin = outline(2)
const eye = (x: number, y: number, r: number, iris: string, look = 0) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" ${thin}/><circle cx="${x + look}" cy="${y}" r="${r * 0.45}" fill="${iris}"/><circle cx="${x + look}" cy="${y}" r="${r * 0.22}" fill="${INK}"/>`

/** The Duke at the end of the lane, very pleased, with somebody else's dog. */
const duke =
  `<path d="M52 128 Q50 96 80 96 Q110 96 108 128 Z" fill="#6a22d8" ${O}/><path d="M72 97 L80 112 L88 97" fill="none" stroke="#fff0f4" stroke-width="5"/>` +
  `<path d="M103 108 Q116 104 120 92" fill="none" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><path d="M103 108 Q116 104 120 92" fill="none" stroke="#6a22d8" stroke-width="7.5" stroke-linecap="round"/>` +
  `<path d="M60 62 Q46 58 50 44 Q58 52 68 54 Z M100 62 Q114 58 110 44 Q102 52 92 54 Z" fill="#ffb45c" ${O}/>` +
  `<path d="M56 74 L41 68 L55 86 Z M104 74 L119 68 L105 86 Z" fill="#e0203f" ${O}/>` +
  `<path d="M57 74 Q57 53 80 53 Q103 53 103 74 Q107 102 80 102 Q53 102 57 74 Z" fill="#ff3a4e" ${O}/>` +
  eye(70, 70, 6.5, '#8fd400') + eye(90, 70, 6.5, '#8fd400') +
  `<path d="M60 60 L77 67 M100 60 L83 67" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>` +
  `<ellipse cx="80" cy="78" rx="8" ry="5" fill="#c90f44" ${thin}/>` +
  `<path d="M63 84 Q80 90 97 84 Q94 97 80 97 Q66 97 63 84 Z" fill="#fff2c4" ${thin}/><path d="M80 87 V96 M71 86 V95 M89 86 V95" ${thin}/>`
const pup =
  `<path d="M108 76 Q104 86 109 90 M133 76 Q137 86 132 90" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M108 76 Q104 86 109 90 M133 76 Q137 86 132 90" fill="none" stroke="#ff9a45" stroke-width="4.5" stroke-linecap="round"/>` +
  `<path d="M108 82 Q108 68 118 66 Q120 60 123 66 Q133 68 133 82 Q133 95 120.5 95 Q108 95 108 82 Z" fill="#fff0d8" ${O}/>` +
  `<circle cx="115.5" cy="80" r="3" fill="${INK}"/><circle cx="125.5" cy="80" r="3" fill="${INK}"/><path d="M117 90 Q120.5 86 124 90" fill="none" ${thin}/><path d="M113 84 V90 M128 84 V90" stroke="#38bdf8" stroke-width="3" stroke-linecap="round"/>`
const block = (x: number, y: number, n: string, fill: string) => `<rect x="${x}" y="${y}" width="34" height="26" rx="5" fill="${fill}" ${O}/><rect x="${x + 4}" y="${y + 4}" width="26" height="18" rx="3" fill="none" stroke="#fff" stroke-width="2"/>${label(x + 17, y + 13.5, n, 17)}`
/** Milo, clear of the card's tag, who has just seen the size of him. */
const milo =
  `<g transform="translate(39 3) scale(0.92)"><path d="M57 216 Q57 184 78 184 Q99 184 99 216 Z" fill="#ffcf1f" ${O}/>` +
  `<path d="M51 157 Q49 134 78 134 Q107 134 105 157 Q104 188 78 188 Q52 188 51 157 Z" fill="#c9683c" ${O}/>` +
  `<path d="M47 158 Q40 118 76 120 Q92 121 101 112 Q112 104 106 97 Q124 100 120 118 Q117 134 107 140 Q111 148 108 158 Q100 142 84 142 Q60 141 47 158 Z" fill="#2f6bff" ${O}/><path d="M62 130 Q84 128 104 117" fill="none" stroke="#7fdcff" stroke-width="4" stroke-linecap="round"/>` +
  eye(67, 156, 9, '#8a3a0a', 1) + eye(90, 156, 9, '#8a3a0a', 1) +
  `<path d="M56 143 L70 141 M88 141 L101 143" stroke="#1c2fc0" stroke-width="4" stroke-linecap="round"/>` +
  `<ellipse cx="78" cy="176" rx="9.5" ry="8" fill="#5a0f2a" ${thin}/><path d="M72 180 Q78 175 84 180 Q78 186 72 180 Z" fill="#ff5a7a"/></g>` +
  // The popgun, such as it is.
  `<g transform="translate(200 -30) scale(-1 1)"><path d="M112 176 L134 166 L139 177 L122 185 L124 196 L114 197 Z" fill="#2fd6b4" ${O}/><circle cx="142" cy="169" r="5" fill="#e08a4a" ${thin}/></g>`

export const info: GameInfo = {
  slug: 'loadout',
  title: 'Loadout Lane',
  pitch: 'Duke Grumbo stole your dog. Run the lane, shoot the number blocks, and grab every bigger gun on the way to getting him back.',
  caption: 'ONLY 1% GET THE GOLD GUN',
  howTo: [
    'Drag left and right to change lanes. You fire on your own.',
    'Shoot a block down to zero to break it, or go round it. Its number is its health. Red ones are too tough for your gun.',
    'Run over a gun to swap up. The green number is its power: shoot the gun first and it goes up. One weaker than yours pays gold instead.',
    'Break the Duke’s walls at the end. Every one multiplies your score.',
  ],
  colors: { sky: '#ff9ccf', ground: '#8a5cf0', accent: '#ffd23f' },
  load: () => import('./game.ts'),
  art: svg('#7fc8ff', `<circle cx="80" cy="84" r="64" fill="#ff9ccf"/><rect y="104" width="160" height="96" fill="#5fd06a"/>${road(104, 34, '#8a5cf0')}${duke}${pup}${block(8, 112, '25', '#1f7bff')}${block(47, 112, '99', '#ff3a4e')}${milo}`),
}
