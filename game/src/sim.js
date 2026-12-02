// Letterfall — the rules: falling tiles, submitting words, chain scoring.
// One job: advance the simulation one tick at a time and decide what a
// submitted word is worth. It never draws and never reads input; the main
// loop calls update(), the input layer calls submitTray().

import {
  BOARD_Y, COLS, ROWS, TILE, TILE_GAP, GOLD_CHANCE, LETTER_VALUES,
  MIN_WORD_LEN, MAX_STRIKES, ROUND_SECONDS, SPAWN_START_MS, SPAWN_MIN_MS,
  FALL_SPEED, FALL_SPEED_LATE, drawLetter, lengthBonus,
} from './config.js';
import { WORDS } from './words.js';
import {
  makeTile, settledCount, clearTray, showBanner, anyColumnFull,
} from './state.js';
import {
  playPop, playWord, playChain, playBuzz, playTick, playLand, playGameOver,
} from './audio.js';

const DICTIONARY = new Set(WORDS);

// Pixel Y of the top of a tile sitting in `row` (row 0 is the top row).
export function rowTopY(row) {
  return BOARD_Y + row * (TILE + TILE_GAP);
}

// Spawn one falling tile in a random column that still has room.
export function spawnTile(state) {
  const roomy = [];
  for (let c = 0; c < COLS; c++) {
    if (state.columns[c].length < ROWS) roomy.push(c);
  }
  if (roomy.length === 0) return false;
  const col = roomy[Math.floor(state.rng() * roomy.length)];
  const letter = drawLetter(state.rng);
  const gold = state.rng() < GOLD_CHANCE;
  const tile = makeTile(letter, gold, -1.2);
  tile.bornAt = state.now;
  state.columns[col].push(tile);
  return true;
}

// The spawn gap shrinks as the round goes on: calm at first, hectic late.
export function spawnGapMs(state) {
  const t = 1 - state.timeLeft / ROUND_SECONDS;
  return SPAWN_START_MS + (SPAWN_MIN_MS - SPAWN_START_MS) * t;
}

// Move every falling tile down; land it when it reaches its stack slot.
function fallTiles(state, dt) {
  const speed = state.timeLeft < 45 ? FALL_SPEED_LATE : FALL_SPEED;
  for (const col of state.columns) {
    const settled = settledCount(col);
    // Falling tiles land in spawn order: the earliest one takes the lowest
    // free slot, the next one the slot above it, and so on.
    let fallIndex = 0;
    for (const tile of col) {
      if (!tile.falling) continue;
      const slot = ROWS - 1 - settled - fallIndex;
      fallIndex++;
      tile.row += (speed * dt) / (TILE + TILE_GAP);
      if (tile.row >= slot) {
        tile.row = slot;
        tile.falling = false;
        playLand();
      }
    }
  }
}

// Burst of coloured squares from a tile that just scored.
function burst(state, x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = state.rng() * Math.PI * 2;
    const sp = 60 + state.rng() * 160;
    state.particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 60,
      color,
      life: 0.7 + state.rng() * 0.4,
      maxLife: 1.1,
    });
  }
}

// Score a valid word: letter values x length bonus x chain multiplier,
// doubled again if any tile in it is gold.
export function scoreWord(state, word) {
  let base = 0;
  let gold = false;
  for (const tile of state.tray) {
    base += LETTER_VALUES[tile.letter] || 1;
    if (tile.gold) gold = true;
  }
  const chained = state.lastWord !== '' && word[0] === state.lastWord[state.lastWord.length - 1];
  if (chained) {
    state.combo += 1;
    state.bestChain = Math.max(state.bestChain, state.combo);
  } else {
    state.combo = 0;
  }
  const mult = 1 + state.combo;
  let points = base * lengthBonus(word.length) * mult;
  if (gold) points *= 2;
  return { points, chained, gold };
}

// The player pressed Enter (or SUBMIT): judge the tray's word.
export function submitTray(state) {
  if (state.screen !== 'play') return;
  const word = state.tray.map((t) => t.letter).join('').toLowerCase();
  if (word.length < MIN_WORD_LEN) {
    showBanner(state, `TOO SHORT — words need ${MIN_WORD_LEN}+ letters`, 'bad', 1.2);
    playBuzz();
    return;
  }
  if (!DICTIONARY.has(word)) {
    state.strikes += 1;
    state.shakeUntil = state.now + 0.45;
    showBanner(state, `"${word.toUpperCase()}" IS NOT A WORD  ·  STRIKE ${state.strikes}/3`, 'bad', 1.6);
    playBuzz();
    clearTray(state);
    if (state.strikes >= MAX_STRIKES) endRound(state, 'Three strikes — too many wrong words!');
    return;
  }
  const { points, chained, gold } = scoreWord(state, word);
  state.score += points;
  state.wordsFound += 1;
  if (word.length > state.longestWord.length) state.longestWord = word;
  state.lastWord = word;
  state.foundWords.unshift({ word, points, chained });
  if (state.foundWords.length > 5) state.foundWords.length = 5;

  // Explode the used tiles into particles, then remove them.
  for (const tile of state.tray) {
    const col = state.columns.findIndex((c) => c.includes(tile));
    const idx = col >= 0 ? state.columns[col].indexOf(tile) : 0;
    const cx = 28 + col * (TILE + TILE_GAP) + TILE / 2;
    const cy = rowTopY(ROWS - 1 - idx) + TILE / 2;
    burst(state, cx, cy, tile.gold ? '#ffd700' : '#ff8a80', 10);
  }
  for (const col of state.columns) {
    for (let i = col.length - 1; i >= 0; i--) {
      if (col[i].picked) col.splice(i, 1);
    }
  }
  state.tray = [];
  // Tiles above the gap drop: re-stack each column from the bottom.
  for (const col of state.columns) {
    col.forEach((tile, i) => {
      if (!tile.falling) tile.row = ROWS - 1 - i;
    });
  }
  if (chained) {
    showBanner(state, `CHAIN x${state.combo + 1}!  +${points} PTS`, 'chain', 1.8);
    playChain(word.length);
  } else {
    showBanner(state, `+${points} PTS  ·  "${word.toUpperCase()}"`, 'good', 1.4);
    playWord(word.length);
  }
  if (gold) showBanner(state, `GOLD TILE! +${points} PTS  ·  "${word.toUpperCase()}"`, 'chain', 1.8);
}

// Pick a settled tile into the tray (mouse click calls this directly).
export function pickTile(state, tile) {
  if (state.screen !== 'play' || tile.falling || tile.picked) return false;
  if (state.tray.length >= 8) return false;
  tile.picked = true;
  state.tray.push(tile);
  playPop();
  return true;
}

// End the round and freeze the board for the end screen.
export function endRound(state, reason) {
  if (state.screen === 'end') return;
  state.screen = 'end';
  state.gameOverReason = reason;
  state.tray = [];
  for (const col of state.columns) {
    for (const tile of col) tile.picked = false;
  }
  playGameOver();
}

// One simulation tick: timer, spawning, falling, particles, game-over checks.
export function update(state, dt) {
  state.now += dt;
  if (state.screen === 'title') {
    state.demoTime += dt;
    for (const c of state.clouds) {
      c.x += c.v * dt;
      if (c.x > 1000) c.x = -140;
    }
    return;
  }
  if (state.screen !== 'play') return;

  state.elapsed += dt;
  state.timeLeft = Math.max(0, ROUND_SECONDS - state.elapsed);
  const whole = Math.ceil(state.timeLeft);
  if (state.timeLeft <= 10 && whole !== state.lastTickSecond && state.timeLeft > 0) {
    state.lastTickSecond = whole;
    playTick();
  }
  if (state.timeLeft <= 0) {
    endRound(state, "Time's up! The letters stopped falling.");
    return;
  }

  state.spawnInMs -= dt * 1000;
  if (state.spawnInMs <= 0) {
    spawnTile(state);
    state.spawnInMs = spawnGapMs(state);
  }
  fallTiles(state, dt);

  for (const c of state.clouds) {
    c.x += c.v * dt;
    if (c.x > 1000) c.x = -140;
  }
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 320 * dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
  if (anyColumnFull(state)) {
    endRound(state, 'A column hit the danger line!');
  }
}
