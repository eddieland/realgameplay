// Helpers for the card pictures: flat shapes with a thick dark outline, the way the ads draw them.
// Plain strings, no DOM, so a game's info.ts stays data. viewBox 0 0 160 200; the caption covers
// the top 44 units, so keep what matters below that.

export const INK = '#1b1530'

/** The outline every shape gets. */
export const outline = (width = 3): string => `stroke="${INK}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`
export const O = outline()

export function svg(background: string, body: string): string {
  return `<svg viewBox="0 0 160 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><rect width="160" height="200" fill="${background}"/>${body}</svg>`
}

/** A number or a word in the chunky face, outlined so it reads on anything. */
export function label(x: number, y: number, text: string, size = 16, fill = '#fff'): string {
  return `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" dominant-baseline="central" fill="${fill}" stroke="${INK}" stroke-width="4" paint-order="stroke" font-family="'Lilita One', system-ui, sans-serif">${text}</text>`
}

/** A road running away from the viewer, from a narrow far end to the bottom edge. */
export function road(top: number, farHalf: number, fill: string): string {
  return `<path d="M${80 - farHalf} ${top} H${80 + farHalf} L156 203 H4 Z" fill="${fill}" ${O}/>`
}

/** A small round person seen from behind, as the crowd and runner games draw them. */
export function person(x: number, y: number, fill: string, r = 5): string {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${outline(2)}/>`
}

/** A fish facing right (or left), with a number on its side. */
export function fish(x: number, y: number, size: number, fill: string, n: number, left = false): string {
  const d = left ? -1 : 1
  const tail = `M${x - d * size * 0.9} ${y} L${x - d * size * 1.5} ${y - size * 0.55} L${x - d * size * 1.5} ${y + size * 0.55} Z`
  const eye = `<circle cx="${x + d * size * 0.5}" cy="${y - size * 0.15}" r="${Math.max(1.5, size * 0.1)}" fill="${INK}"/>`
  return `<path d="${tail}" fill="${fill}" ${O}/><ellipse cx="${x}" cy="${y}" rx="${size}" ry="${size * 0.62}" fill="${fill}" ${O}/>${eye}${label(x - d * size * 0.15, y + size * 0.12, String(n), Math.round(size * 0.62))}`
}

/** Spots for a crowd: a loose, fixed scatter around (x, y), front rows lower. */
export function crowd(x: number, y: number, count: number, fill: string, spread = 22): string {
  let out = ''
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996
    const r = Math.sqrt((i + 0.5) / count) * spread
    out += person(Math.round(x + Math.cos(a) * r * 1.3), Math.round(y + Math.sin(a) * r * 0.6), fill, 4.5)
  }
  return out
}
