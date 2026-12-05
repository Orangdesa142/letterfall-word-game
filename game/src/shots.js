// Letterfall — deterministic screenshot staging.
// One job: given a ?shot= name, bend a fresh state into the exact scene a
// screenshot needs (title, mid-game, chain moment, end screen), always with
// the same seed so the shot reproduces. The play-test agent opens these URLs.

import { COLS, ROWS } from './config.js';
import { makeTile, showBanner } from './state.js';
import { spawnTile } from './sim.js';

// Fill the board with a fixed, readable position: a few settled stacks
// spelling word starts, so the play shot looks busy, not empty.
function fillBoard(state, rng) {
  const stacks = [
    ['C', 'A', 'T', 'S'],
    ['D', 'O', 'G', 'S'],
    ['R', 'A', 'I', 'N'],
    ['S', 'U', 'N'],
    ['F', 'I', 'S', 'H'],
    ['B', 'E', 'S', 'T'],
    ['L', 'I', 'O', 'N'],
  ];
  for (let c = 0; c < COLS; c++) {
    const letters = stacks[c % stacks.length];
    for (let i = 0; i < letters.length; i++) {
      const tile = makeTile(letters[i], i === 0 && c % 3 === 0, ROWS - 1 - i);
      tile.falling = false;
      state.columns[c].push(tile);
    }
  }
  // A couple of tiles still in the air for motion.
  spawnTile(state);
  spawnTile(state);
}

// The cover board: a different, busier position than the play/combo shots,
// with tall stacks spelling other words so the cover reads as its own scene.
// Stacks stay at most 4 high on purpose: the two staged falling tiles plus
// the loop's first spawn can land before the screenshot is taken, and a
// 5-high column plus one landed tile (6 = ROWS) ends the round instantly —
// that is what turned the first cover attempt into an end screen.
function fillCoverBoard(state, rng) {
  const stacks = [
    ['C', 'H', 'A', 'I'],
    ['W', 'O', 'R', 'D'],
    ['G', 'O', 'L', 'D'],
    ['P', 'L', 'A', 'Y'],
    ['N', 'E', 'S', 'T'],
    ['F', 'U', 'N'],
    ['S', 'T', 'A', 'R'],
  ];
  for (let c = 0; c < COLS; c++) {
    const letters = stacks[c % stacks.length];
    for (let i = 0; i < letters.length; i++) {
      const tile = makeTile(letters[i], i === 0 && c % 2 === 0, ROWS - 1 - i);
      tile.falling = false;
      state.columns[c].push(tile);
    }
  }
  // One tile in the air for motion (a second one could land on a 4-high
  // column together with the loop's first spawn and end the round).
  spawnTile(state);
}

// Put `word`'s letters in the tray, picked from the board where possible.
function stageTrayWord(state, word) {
  for (const ch of word) {
    for (const col of state.columns) {
      const tile = col.find((t) => !t.falling && !t.picked && t.letter === ch);
      if (tile) {
        tile.picked = true;
        state.tray.push(tile);
        break;
      }
    }
  }
}

export function applyShot(state, shot) {
  if (!shot) return state;
  if (shot === 'title') {
    state.screen = 'title';
    state.demoTime = 2.4;
    return state;
  }
  if (shot === 'cover') {
    // The cover: a full play screen, not the title — busy board, a word in
    // the tray, HUD, chain panel and banner all visible at once.
    state.screen = 'play';
    fillCoverBoard(state, state.rng);
    stageTrayWord(state, 'CHAIN');
    state.score = 312;
    state.combo = 1;
    state.bestChain = 1;
    state.timeLeft = 104;
    state.elapsed = 46;
    state.foundWords = [
      { word: 'chain', points: 84, chained: true },
      { word: 'word', points: 42, chained: true },
      { word: 'gold', points: 36, chained: false },
    ];
    state.lastWord = 'chain';
    state.wordsFound = 3;
    state.longestWord = 'chain';
    showBanner(state, 'CHAIN x2!  +84 PTS  ·  "CHAIN"', 'chain', 9999);
    return state;
  }
  if (shot === 'play') {
    state.screen = 'play';
    fillBoard(state, state.rng);
    stageTrayWord(state, 'CAT');
    state.score = 120;
    state.timeLeft = 98;
    state.elapsed = 52;
    state.foundWords = [
      { word: 'sun', points: 24, chained: false },
      { word: 'rain', points: 48, chained: true },
    ];
    state.lastWord = 'rain';
    state.wordsFound = 2;
    state.longestWord = 'rain';
    showBanner(state, '+48 PTS  ·  "RAIN"', 'good', 9999);
    return state;
  }
  if (shot === 'combo') {
    state.screen = 'play';
    fillBoard(state, state.rng);
    stageTrayWord(state, 'NEST');
    state.score = 486;
    state.combo = 2;
    state.bestChain = 2;
    state.timeLeft = 61;
    state.elapsed = 89;
    state.foundWords = [
      { word: 'nest', points: 96, chained: true },
      { word: 'tiger', points: 120, chained: true },
      { word: 'cat', points: 18, chained: false },
    ];
    state.lastWord = 'nest';
    state.wordsFound = 3;
    state.longestWord = 'tiger';
    showBanner(state, 'CHAIN x3!  +96 PTS', 'chain', 9999);
    return state;
  }
  if (shot === 'end') {
    state.screen = 'end';
    fillBoard(state, state.rng);
    state.score = 642;
    state.wordsFound = 9;
    state.bestChain = 3;
    state.longestWord = 'tiger';
    state.strikes = 1;
    state.gameOverReason = "Time's up! The letters stopped falling.";
    return state;
  }
  return state;
}
