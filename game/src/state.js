// Letterfall — the game state and nothing else.
// One job: hold every fact about a round (board, tray, score, timer) and
// offer the small helpers that read or reset it. Rules live in sim.js,
// drawing lives in render.js; this file never decides and never draws.

import {
  COLS, ROWS, ROUND_SECONDS, MAX_STRIKES, GOLD_CHANCE, drawLetter, mulberry32,
} from './config.js';

let nextTileId = 1;

// A tile: one letter sitting in one column. `row` is a float while the tile
// is still falling and an integer once it has landed. `picked` means the
// player has put it in the word tray; `gold` tiles double a word's score.
export function makeTile(letter, gold, row) {
  return {
    id: nextTileId++,
    letter,
    gold,
    row,
    falling: row < 0 || !Number.isInteger(row),
    picked: false,
    bornAt: 0,
  };
}

export function freshState(seed) {
  return {
    seed,
    rng: mulberry32(seed),
    screen: 'title', // 'title' | 'play' | 'end'
    columns: Array.from({ length: COLS }, () => []),
    tray: [], // picked tiles, in the order the player chose them
    score: 0,
    combo: 0,
    bestChain: 0,
    strikes: 0,
    timeLeft: ROUND_SECONDS,
    elapsed: 0,
    foundWords: [], // newest first, { word, points, chained }
    lastWord: '', // last accepted word, for the chain rule
    longestWord: '',
    wordsFound: 0,
    banner: null, // { text, kind: 'good'|'bad'|'chain', until }
    particles: [], // { x, y, vx, vy, color, life }
    shakeUntil: 0,
    spawnInMs: 1200,
    lastTickSecond: -1,
    gameOverReason: '',
    muted: false,
    demoTime: 0, // drives the animated board behind the title screen
    clouds: [
      { x: 60, y: 70, s: 1.0, v: 6 },
      { x: 420, y: 46, s: 0.7, v: 9 },
      { x: 700, y: 96, s: 1.2, v: 5 },
      { x: 240, y: 130, s: 0.55, v: 11 },
    ],
    now: 0, // seconds since boot, advanced by the main loop
  };
}

// The word currently sitting in the tray, as a plain string.
export function trayWord(state) {
  return state.tray.map((t) => t.letter).join('');
}

// How many settled tiles a column holds (falling tiles do not count yet).
export function settledCount(column) {
  return column.filter((t) => !t.falling).length;
}

// Is any column stacked up to the top row? That ends the round.
export function anyColumnFull(state) {
  return state.columns.some((col) => settledCount(col) >= ROWS);
}

// The lowest settled, unpicked tile in any column carrying `letter`.
// Keyboard play uses this: typing a letter grabs its lowest tile.
export function lowestTileWithLetter(state, letter) {
  let best = null;
  for (let c = 0; c < state.columns.length; c++) {
    const col = state.columns[c];
    for (let i = col.length - 1; i >= 0; i--) {
      const tile = col[i];
      if (!tile.falling && !tile.picked && tile.letter === letter) {
        if (best === null || tile.row > best.tile.row) {
          best = { tile, col: c };
        }
        break; // the lowest match in this column is the last settled one
      }
    }
  }
  return best;
}

// Put every picked tile back on the board (Esc / clearing the tray).
export function clearTray(state) {
  for (const tile of state.tray) tile.picked = false;
  state.tray = [];
}

// Drop one letter from the end of the tray (Backspace).
export function popTray(state) {
  const tile = state.tray.pop();
  if (tile) tile.picked = false;
  return tile;
}

// Show a feedback banner for `seconds` seconds.
export function showBanner(state, text, kind, seconds) {
  state.banner = { text, kind, until: state.now + seconds };
}

// Reset everything for a fresh round, keeping the mute setting and clouds.
export function resetRound(state) {
  const seed = (state.seed + 7919) >>> 0;
  const fresh = freshState(seed);
  fresh.muted = state.muted;
  fresh.clouds = state.clouds;
  fresh.screen = 'play';
  // Pre-fill the board so the round opens busy, not empty: 2-3 settled
  // tiles per column, drawn from the seeded rng so replays match.
  for (let c = 0; c < COLS; c++) {
    const n = 2 + Math.floor(fresh.rng() * 2);
    for (let i = 0; i < n; i++) {
      const tile = makeTile(drawLetter(fresh.rng), fresh.rng() < GOLD_CHANCE, ROWS - 1 - i);
      tile.falling = false;
      fresh.columns[c].push(tile);
    }
  }
  return fresh;
}

export { MAX_STRIKES };
