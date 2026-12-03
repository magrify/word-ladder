# Word Ladder

Turn the start word into the target word, one letter at a time. Every rung of
the ladder must be a real word, and only one letter may change at each step.
Eight levels, short climbs first: MAKE to TAKE, DARK to DAWN, on up to FIRE to
RAIN. Each level has a par, the fewest steps possible, and the game proves that
par itself with a breadth-first search over its own 1,120-word dictionary when
it loads, so a level that cannot be solved is never offered.

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080. No build step, no dependencies, no network:
the game is plain static files under `game/`.

Click a letter tile (or use the arrow keys) to choose which letter to change,
then click a letter on the on-screen keyboard or type on a real keyboard. A
word outside the dictionary does not count. Undo steps back a rung. A hint
shows the next letter of a shortest ladder and costs points.

## Scoring

120 points for finishing a level, minus 15 for every step over par, minus 15
per hint, minus a point for every 10 seconds on the clock. Three stars for
finishing at par, two for within two steps over.

## Layout

- `game/index.html` — the page, styles included
- `game/src/main.js` — the game: ladder rules, search, scoring, screens
- `game/src/words.js` — the dictionary and the level set
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to the
  output directory and writes the dossier summary
- `serve.ts` — the local server above
