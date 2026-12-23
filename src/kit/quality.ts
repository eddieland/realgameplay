// Steps the picture down when frames run slow, and never back up: a phone that is hot stays hot,
// and a game that keeps changing its mind looks worse than one that is a little soft.

export interface Quality {
  /** Device pixels a CSS pixel, at most. */
  pixels: number
  shadow: number
}
export const STEPS: readonly Quality[] = [
  { pixels: 2, shadow: 2048 },
  { pixels: 1.6, shadow: 1024 },
  { pixels: 1.25, shadow: 1024 },
  { pixels: 1, shadow: 512 },
]

export class Governor {
  step = 0
  private seen: number[] = []
  private wait = 40

  /** Tell it how long a frame took, in milliseconds. True when the quality just changed. */
  frame(ms: number): boolean {
    // Not a slow frame but a stall: a tab coming back, a shader compiling.
    if (ms > 400) return false
    if (this.wait > 0) {
      this.wait--
      return false
    }
    this.seen.push(ms)
    if (this.seen.length < 50) return false
    const middle = this.seen.sort((a, b) => a - b)[25]!
    this.seen = []
    if (middle < 21 || this.step >= STEPS.length - 1) return false
    this.step += middle > 40 && this.step < STEPS.length - 2 ? 2 : 1
    this.wait = 30
    return true
  }
}
