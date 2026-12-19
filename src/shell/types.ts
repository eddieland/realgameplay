// The contract between the shell (launcher, header, stage) and a game.
// A game is a folder in src/games/ with an `info.ts` (a GameInfo) and, once it is built, a
// `game.ts` whose default export is a MountGame. Change this file additively: every game uses it.

/** What the launcher and the header know about a game. Plain data, no DOM. */
export interface GameInfo {
  /** The URL path (`/gates`) and the folder name. Lowercase letters, digits and dashes. */
  slug: string
  /** As it reads on the card and in the header. */
  title: string
  /** One sentence: what you do. */
  pitch: string
  /** The line an ad would shout over the footage, in capitals. Short: it sits on the card. */
  caption: string
  /** Two to four short lines for the "How to play" sheet. */
  howTo: string[]
  /** `sky` and `ground` paint the card and the page behind the game; `accent` is the game's own colour. */
  colors: { sky: string; ground: string; accent: string }
  /** The card picture: SVG markup with viewBox 0 0 160 200 (see art.ts). The top 44 units sit under the caption. */
  art: string
  /** The game itself, loaded only when someone opens it. Absent until the game is built. */
  load?: () => Promise<{ default: MountGame }>
}

/** Start a game in `ctx.stage`. Called again (after `destroy`) on restart, unless the game has its own `restart`. */
export type MountGame = (ctx: GameContext) => RunningGame

/** What a started game offers the shell. All optional. */
export interface RunningGame {
  /** The tab was hidden or the help sheet opened: stop the clock and the sound. */
  pause?(): void
  resume?(): void
  /** Start over in place. Without it the shell destroys the game and mounts it again. */
  restart?(): void
  /** Let go of everything that `ctx.signal` does not already cover (a WebGL context, workers). */
  destroy?(): void
}

export interface GameContext {
  info: GameInfo
  /** The game's element. Portrait: 9:16 on a wide screen, the whole screen under the header on a phone.
   *  Its size can change at any time; watch it with a ResizeObserver. */
  stage: HTMLElement
  header: GameHeader
  sound: GameSound
  /** Saved in the browser, per game: best scores, the level reached. */
  store: GameStore
  /** Aborted when this run of the game ends (leaving, or a restart). Pass it to addEventListener. */
  signal: AbortSignal
  /** Back to the launcher. */
  exit(): void
}

/** The readouts in the common header. `null` hides one. */
export interface GameHeader {
  level(n: number | null): void
  score(value: string | number | null): void
}

export interface GameSound {
  readonly muted: boolean
  /** Called when the player switches sound on or off. Ends with the run. */
  onChange(fn: (muted: boolean) => void): void
}

export interface GameStore {
  get<T>(key: string, fallback: T): T
  set(key: string, value: unknown): void
}
