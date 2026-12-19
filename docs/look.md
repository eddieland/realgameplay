# The look

## The launcher speaks like the ads

The ads have a voice, and the launcher answers in it: thick dark outlines (`#1b1530`), a chunky
rounded display face (Lilita One, served with the site), white capitals with a heavy outline and a
drop for every caption, loud flat colour, and a big green button. It is affectionate, not a copy:
no real ad's layout, logo, footage or line.

- The page is a deep violet (`#140f2b`). The colour is in the cards.
- A card is the ad in miniature: the picture with its caption on top, then the title, the pitch,
  and the button. Soon cards have a grey button that says Peek; playable ones a green Play that throbs.
- Card pictures are flat SVG built in code (`src/games/art.ts`): simple shapes, the 3-unit outline,
  big numbers in the display face. No gradients, no photos, no emoji.
- Motion is small: a card lifts on hover, the Play button throbs. Reduced motion turns it off.

## The header stays quiet

Over a game the game is the loud thing. The header is one dark bar: back, the title in the display
face, the readouts as pills (the level in yellow), then restart, sound and how to play as plain
icons. The help sheet is the one place the shell gets loud again, with the caption on top.

## Every game

- Portrait. On a phone the stage is the screen under the header; on a wider screen a 9:16 column
  with the game's own colours around it.
- Touch first. Big targets; drag and tap, never hover.
- In the family: the outline colour, the display face for numbers and captions, and loud flat
  colour suit every game. How each game draws (canvas, three.js) is its own call.
