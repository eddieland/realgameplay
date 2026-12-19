import { label, O, outline, svg } from '../art.ts'
import type { GameInfo } from '../../shell/types.ts'

const LEVEL: Record<number, string> = { 1: '#3aa0ff', 2: '#36d96b', 4: '#a05cff', 8: '#ff8a2a' }
const units: [number, number, number][] = [
  [0, 0, 1],
  [1, 0, 1],
  [2, 0, 2],
  [0, 1, 4],
  [2, 1, 2],
  [1, 2, 8],
  [2, 2, 1],
]
const tiles = [0, 1, 2]
  .flatMap((r) => [0, 1, 2].map((c) => `<rect x="${26 + c * 38}" y="${70 + r * 38}" width="32" height="32" rx="5" fill="#ffffff" fill-opacity="0.35" ${outline(2)}/>`))
  .join('')
const army = units
  .map(([c, r, n]) => `<circle cx="${42 + c * 38}" cy="${86 + r * 38}" r="11" fill="${LEVEL[n]}" ${O}/>${label(42 + c * 38, 87 + r * 38, String(n), 12)}`)
  .join('')

export const info: GameInfo = {
  slug: 'merge',
  title: 'Merge Army',
  pitch: 'Drop two of the same soldier together to make a stronger one, then send the army at the wall.',
  caption: 'MERGE TO WIN!',
  howTo: [
    'Buy soldiers into the grid.',
    'Drag one onto another of the same level to merge them into the next.',
    'Press Fight. Whatever is on the grid marches.',
  ],
  colors: { sky: '#6ad1a0', ground: '#3d9e74', accent: '#a05cff' },
  art: svg(
    '#6ad1a0',
    tiles + army + `<path d="M64 52 Q80 40 96 52" fill="none" ${O}/><path d="M92 46 L97 53 L89 55" fill="none" ${O}/>` + `<rect y="186" width="160" height="14" fill="#3d9e74"/>`,
  ),
}
