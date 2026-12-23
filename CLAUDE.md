# CLAUDE.md

Guidance for Claude Code (and other agents) working in this repository.

## What this is

realgameplay: playable versions of the fake mobile games from social media ads (run through the
gates, pull the pins, grab the bigger gun). One site: a launcher, and one page per game under a
common header. Vite, TypeScript 7, pnpm, no framework: the UI is plain DOM. A game may bring its
own renderer (canvas 2D, three.js) as a dependency of its own chunk.

**The premise** ([docs/premise.md](docs/premise.md)): the ads themselves are the world. Milo is stuck inside
them, a giant cursor hand plays him terribly, and you are the first to play him right. Every story, set,
prop, caption and end card serves it.

## Commands

```bash
pnpm install
pnpm dev
pnpm typecheck
pnpm test         # node:test through tsx: every src/**/*.test.ts
pnpm build
pnpm capture      # after a build: screenshots of every shot, desktop and phone (`pnpm capture gates`: one game's)
pnpm capture kit  # the art kit's gallery at phone size, with what each scene costs (no `pnpm build` needed)
pnpm frames gates # after a build: a game at phone size, frame by frame, its own bot playing
```

pnpm is pinned by `packageManager`. Its settings are in `pnpm-workspace.yaml`: `allowBuilds` must
name every dependency with an install script, allowed or not. Node 26 (`.nvmrc`).

## Layout

- **src/main.ts** - The single page: `/` is the launcher, `/<slug>` a game. In-site links change the
  page without a reload. `vercel.json` sends every path to `index.html`.
- **src/router.ts** - Paths to pages, and the slugs a game may not take.
- **src/launcher/** - The launcher (`home.ts`): the hero and one card per game; the missing page.
- **src/changelog/** - What changed for a player, in the ad voice: a starburst in the launcher's top bar
  (`door.ts`) opens "WE ACTUALLY UPDATED IT" (`updates.ts`, loaded when pressed). `plugin.ts` makes the words
  when the site is built, from the titles of merged pull requests (the rest of a shallow clone is
  fetched, as this repo is public; no git, no starburst). `overrides.json`, by pull request number, says
  it better where a title does not speak to a player, or leaves it out with `null`; an entry can be
  written before its pull request merges. The dot is what is newer than `realgameplay:news`.
- **src/shell/** - Everything around a game. `types.ts` is the contract (`GameInfo`, `GameModule`,
  `MountGame`, `GameContext`); `play.ts` a game's page (header, stage, help sheet, restart, sound, pausing);
  `header.ts` the common header; `endcard.ts` the end card (`ctx.end`); `placeholder.ts` the page
  of a game that is not built yet; `saved.ts` the browser's storage.
- **src/games/** - One folder per game, named by its slug: `info.ts` (a `GameInfo`, plain data)
  and, once built, `game.ts` (default export: a `MountGame`), `shots.ts` (its screenshots) and
  whatever else it needs. `registry.ts` lists them in launcher order. Shared by every game:
  `art.ts` (card pictures), `rng.ts` (seeded levels), `sfx.ts` (sounds), `flow.ts` (the level
  flow and the end card), `progress.ts` (the `level` and `best` saves), `juice.ts` (the feel).
- **src/kit/** - The art kit: the cast, the crowd, guns, blocks, numbers, effects, light, camera and
  dressed sets, in three.js, for any game (`index.ts` is the way in; `docs/art-kit.md` shows it).
  Everything is modelled in code: `bake/` sculpts the shapes in Node when they are first needed
  (`bake/plugin.ts`, cached in `node_modules/.cache/kit`), and the page only unpacks them. Never
  import `bake/` from the page, or the kit from `info.ts` or the launcher.
- **kit.html, src/kit/gallery/** - The kit's scenes, for development (`pnpm dev`, `/kit.html`) and
  captures. Not part of the built site. `/kit.html?game` is the docs' example in the shell.
- **scripts/capture.ts** - The only thing that looks at the page. Run it after any visual change
  and open the screenshots in `.captures/`. The site's shots are in it; a game's are in its own
  `shots.ts` (helpers: `scripts/shots.ts`). `scripts/frames.ts` films one game frame by frame.
- **docs/** - The premise, how to add a game, the art kit, the look, the roadmap. Keep them true when the code changes.

## Rules

- **Genre, not copies.** A game here takes the mechanic the ads share (gates that multiply a crowd,
  pins that release lava) and makes its own game of it. Never a recreation of a specific game: no
  real game's name, characters, art, levels, music or sounds, and no logos or footage from real ads.
  Captions are our own lines in the ad voice. Nothing from a real brand on anything in a game.
- **A game is a folder.** It touches the shell only through `GameContext`. It cleans up with
  `ctx.signal` (and `destroy` for what a signal cannot hold). It works in any portrait stage from
  9:16 to a tall phone, with touch and with a mouse, and pauses when told.
- **`types.ts` changes additively.** Every game depends on it.
- **The launcher stays small.** A game's code and its dependencies load only from its `load`
  (`() => import('./game.ts')`), never from `info.ts`.
- **Title a pull request in words a player can read**: it goes on the site as it is. Start one a player never
  sees with `chore:`, `ci:`, `docs:`, `test:`, `refactor:` or `build:`. No commit hash on the site.
- **Look:** `docs/look.md`. The launcher speaks in the ad voice; the header stays quiet; a game looks
  like the ad, and is held to the checklist there from phone captures.
- **The kit's budget:** 300k triangles and 100 draw calls in a busy scene, shadows included
  (`pnpm capture kit` fails over it). Its characters are the site's own; add to the cast in the kit,
  not in a game.
