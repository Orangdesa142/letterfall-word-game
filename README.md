# Letterfall

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Orangdesa142/letterfall-word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Orangdesa142/letterfall-word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**Letterfall** is a fast, bright word game: letters rain from the sky and stack
up in seven columns. Catch them into words before any column reaches the red
danger line — and chain your words together for big multipliers.

## How to play

- **Catch letters:** click letter tiles (or type letters on your keyboard) to
  put them in the word tray, then press **Enter** or click **SUBMIT**.
- **Words:** 3 or more letters, and they must be real words from the game's
  dictionary. A wrong word costs one of your three strikes.
- **The chain twist:** start a word with the **last letter** of the previous
  word (CAT → TIGER → RAIN → NEST) to raise your combo multiplier: x2, x3,
  x4… Gold **×2** tiles double a whole word's points.
- **The clock:** you have 2:30. The letters fall faster as time runs out.
  The round ends when the timer hits zero, a column hits the danger line,
  or you collect three strikes.

## Controls

| Key / Click | Action |
| --- | --- |
| Click a tile / type a letter | Add it to the word tray |
| Click a picked tile | Put it back on the board |
| Enter / SUBMIT button | Submit the word |
| Backspace | Remove the last tray letter |
| Esc / CLEAR button | Empty the tray |
| M | Mute / unmute |

## Run it

Serve `game/` with any static server — no build step, no network needed:

```sh
node serve.ts
# open http://localhost:8080
```

Screenshot staging (deterministic, same seed every time):

```sh
# ?shot=title | play | combo | end — see shots.json
http://localhost:8080/?shot=play&seed=7
```

## Files

- `game/index.html` — the page and canvas
- `game/src/config.js` — constants, seeded RNG, letter values
- `game/src/words.js` — the dictionary (~780 everyday English words)
- `game/src/audio.js` — WebAudio bleeps and jingles (no audio files)
- `game/src/state.js` — the round's state
- `game/src/sim.js` — falling tiles, scoring, chains, game over
- `game/src/input.js` — mouse + keyboard
- `game/src/render.js` — all canvas drawing
- `game/src/shots.js` — screenshot staging
- `game/src/main.js` — boot + game loop
- `main.ts` — the hand-in program (copies `game/` + `screenshots/`, writes `dossier.json`)

<sub>Entered on [make.fun](https://make.fun/?ref=1eqdtd88&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
