# Roadmap

## v0: the launcher and the shell (this commit)

- The launcher: one card per game, styled like the ad it answers, two columns on a phone.
- A page per game at `/<slug>` under the common header: back, title, level and score, restart,
  sound, how to play. Pauses when the tab hides or the help sheet opens.
- Games load on demand, each its own chunk. A game not built yet shows its card, its pitch and
  its steps.
- CI: typecheck, tests, build, screenshots.

## The games

A first list, in launcher order. Each is a mechanic the ads share, made into its own game.

| Slug | Title | The mechanic | Status |
| --- | --- | --- | --- |
| `loadout` | Loadout Lane | Broke: a runner that shoots bills to nothing, picks up guns that upgrade as you shoot them, and gets the dog back. | Playable, tells the premise |
| `gates` | Gate Rush | Evicted in the snow: steer a crowd through add, multiply and subtract gates; crowd against crowd at the end; get the house back. | Playable, tells the premise |
| `pins` | Pin Panic | Pull pins in order so gold reaches the hero and lava does not. | Soon |
| `tower` | Power Climb | A hero with a number takes on rooms with smaller numbers and grows. | Soon |
| `pick` | Pick One | Two choices, one saves the day. A scene a level. | Soon |
| `merge` | Merge Army | Merge equal soldiers into stronger ones, then march. | Soon |
| `shield` | Line Guard | Draw one line to shelter the fire from the rain, then survive the timer. | Soon |
| `pipes` | Flow Fix | Turn pipe pieces until water runs from the tap to the tub. | Soon |
| `fish` | Bigger Fish | Eat smaller numbers, avoid bigger ones. | Soon |

## v1: Loadout Lane

- The runner with the guns: canvas 2D in pseudo-3D, rules in `loadout/sim.ts` with tests (a bot
  must clear the early levels, standing still must lose the later ones), a ladder of walls at the
  end that multiplies the score, the level and best saved.
- `src/games/rng.ts` (seeded levels) and `src/games/sfx.ts` (a small synth that follows the
  site's mute), for every game.

## v2: what every game shares

- The end card, as a shell call (`ctx.end`): the title, the score counting up, stars, a line of
  the game's own and the big green button. Loadout Lane ends on it.
- The best score and the level reached on each card (`level` and `best`, the two saves every
  game shares: `src/games/progress.ts`).
- `src/games/flow.ts`, the level flow (ready, running, won or lost, next or again), and
  `src/games/juice.ts`, the feel (easing, a spring, shake, particles, floating numbers, outlined
  text, the canvas fit and the frame loop). More sounds in `sfx.ts`.
- A game's screenshots live in its folder (`shots.ts`), and `pnpm frames <slug>` films a game
  frame by frame with its own bot playing.

## The art kit

- The games should look like the ads they answer: glossy toy 3D with characters who act. `src/kit/` is
  the shared layer ([art-kit.md](art-kit.md)): Milo, Dumpling, Duke Grumbo and the Nappers, guns, blocks,
  numbers, effects, a camera and dressed sets, sculpted in code at build time.
- Loadout Lane is the first game remade on it: the Duke runs ahead with Dumpling and drops the blocks,
  Milo's face has a picture of its own (`loadout/reaction.ts`), and a win and a loss are scenes. The
  `film` event on its stage steps the clock by hand, so its screenshots are of exact moments.
  Later levels run faster, slide blocks between lanes and close whole rows, and no lane is safe from end to end.
- The premise ([premise.md](premise.md)) ties them together. The table above says which games tell it.
- Next: the other games. Still to add as they need them: more of the
  cast, more sets, gates and gems.
