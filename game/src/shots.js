// Letterfall — deterministic staging for screenshots.
// One job: take a fresh state and arrange it into the exact scene one
// screenshot needs (title, play, combo, cover or end). It never draws and
// never simulates; the main loop keeps ticking from the staged state, so
// every banner here is given a very long life.

import { COLS, ROWS } from './config.js';
import { makeTile, showBanner } from './state.js';
import { spawnTile } from './sim.js';

// Fill every column with settled tiles. `stacks` holds one string per
// column, read bottom to top: the first letter lands on the bottom row.
// A few tiles are gold, on a fixed pattern so replays match.
function fillBoard(state, stacks) {
  for (let c = 0; c < COLS; c++) {
    const stack = stacks[c] || '';
    for (let i = 0; i < stack.length; i++) {
      const gold = (c + i) % 5 === 2;
      const tile = makeTile(stack[i], gold, ROWS - 1 - i);
      tile.falling = false;
      state.columns[c].push(tile);
    }
  }
}

// Pick settled, unpicked tiles spelling `word` into the tray, in order.
function stageTray(state, word) {
  for (const letter of word) {
    let found = null;
    for (let c = 0; c < COLS && found === null; c++) {
      for (const tile of state.columns[c]) {
        if (!tile.falling && !tile.picked && tile.letter === letter) {
          found = tile;
          break;
        }
      }
    }
    if (found !== null) {
      found.picked = true;
      state.tray.push(found);
    }
  }
}

// A busy mid-round board for the play/combo/end shots.
function busyBoard(state) {
  fillBoard(state, ['CAT', 'SUN', 'RAIN', 'DOG', 'GOLD', 'PLAY', 'STAR']);
  spawnTile(state);
  spawnTile(state);
}

export function applyShot(state, shot) {
  switch (shot) {
    case 'title': {
      state.screen = 'title';
      state.demoTime = 2.4;
      return state;
    }
    case 'play': {
      state.screen = 'play';
      busyBoard(state);
      stageTray(state, 'CAT');
      state.score = 120;
      state.elapsed = 52;
      state.timeLeft = 98;
      state.foundWords = [
        { word: 'rain', points: 48, chained: true },
        { word: 'sun', points: 24, chained: false },
      ];
      state.lastWord = 'rain';
      state.wordsFound = 2;
      state.longestWord = 'rain';
      showBanner(state, '+48 PTS · "RAIN"', 'good', 3600);
      return state;
    }
    case 'combo': {
      state.screen = 'play';
      fillBoard(state, ['NEST', 'TIGE', 'CAT', 'RAIN', 'WORD', 'GOLD', 'FUN']);
      spawnTile(state);
      spawnTile(state);
      stageTray(state, 'NEST');
      state.score = 486;
      state.combo = 2;
      state.bestChain = 2;
      state.elapsed = 89;
      state.timeLeft = 61;
      state.foundWords = [
        { word: 'nest', points: 96, chained: true },
        { word: 'tiger', points: 120, chained: true },
        { word: 'cat', points: 18, chained: false },
      ];
      state.lastWord = 'nest';
      state.wordsFound = 3;
      state.longestWord = 'tiger';
      showBanner(state, 'CHAIN x3! +96 PTS', 'chain', 3600);
      return state;
    }
    case 'cover': {
      state.screen = 'play';
      // A different arrangement from play/combo, and deliberately short
      // stacks: at most 4 settled tiles per column plus a single falling
      // tile, so the cover can never read as a game-over screen.
      fillBoard(state, ['CHAI', 'WORD', 'GOLD', 'PLAY', 'NEST', 'FUN', 'STAR']);
      spawnTile(state);
      stageTray(state, 'CHAIN');
      state.score = 312;
      state.combo = 1;
      state.elapsed = 46;
      state.timeLeft = 104;
      state.foundWords = [
        { word: 'chain', points: 84, chained: true },
        { word: 'word', points: 42, chained: false },
        { word: 'gold', points: 36, chained: false },
      ];
      state.lastWord = 'chain';
      state.wordsFound = 3;
      state.longestWord = 'chain';
      showBanner(state, 'CHAIN x2! +84 PTS · "CHAIN"', 'chain', 3600);
      return state;
    }
    case 'end': {
      state.screen = 'end';
      // Settled tiles only: the end screen freezes the board, so a
      // falling tile would hang above it, stuck over the HUD.
      fillBoard(state, ['CAT', 'SUN', 'RAIN', 'DOG', 'GOLD', 'PLAY', 'STAR']);
      state.score = 642;
      state.wordsFound = 9;
      state.bestChain = 3;
      state.longestWord = 'tiger';
      state.strikes = 1;
      state.gameOverReason = "Time's up! The letters stopped falling.";
      return state;
    }
    default:
      return state;
  }
}
