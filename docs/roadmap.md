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
| `loadout` | Loadout Lane | A runner: shoot number blocks, pick up guns that upgrade as you shoot them. | Soon |
| `gates` | Gate Rush | Steer a crowd through add, multiply and subtract gates; crowd against crowd at the end. | Soon |
| `pins` | Pin Panic | Pull pins in order so gold reaches the hero and lava does not. | Soon |
| `tower` | Power Climb | A hero with a number takes on rooms with smaller numbers and grows. | Soon |
| `pick` | Pick One | Two choices, one saves the day. A scene a level. | Soon |
| `merge` | Merge Army | Merge equal soldiers into stronger ones, then march. | Soon |
| `shield` | Line Guard | Draw one line to shelter the fire from the rain, then survive the timer. | Soon |
| `pipes` | Flow Fix | Turn pipe pieces until water runs from the tap to the tub. | Soon |
| `fish` | Bigger Fish | Eat smaller numbers, avoid bigger ones. | Soon |

## Next for the shell

- Sound: a small synth helper in the shell (blips, coins, a fail sting) so games share one voice
  and one mute.
- The end card: the "Level complete / Try again" overlay every ad ends on, as a shell call.
- A best-score line on each card once games save one.
