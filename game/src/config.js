// Letterfall — shared constants and the seeded random number generator.
// One job: every number the rest of the game agrees on lives here, so a
// balance tweak never means hunting through the simulation or the renderer.

// Canvas and board geometry.
export const CANVAS_W = 960;
export const CANVAS_H = 600;
export const COLS = 7;
export const ROWS = 6;
export const TILE = 58;
export const TILE_GAP = 6;
export const BOARD_X = 28;
export const BOARD_Y = 84;
export const BOARD_W = COLS * TILE + (COLS - 1) * TILE_GAP;
export const BOARD_H = ROWS * TILE + (ROWS - 1) * TILE_GAP;
export const DANGER_Y = BOARD_Y - 10;

// Side panel (found words + hints) sits to the right of the board.
export const PANEL_X = BOARD_X + BOARD_W + 20;
export const PANEL_W = CANVAS_W - PANEL_X - 24;

// Tray strip at the bottom of the screen.
export const TRAY_Y = BOARD_Y + BOARD_H + 16;
export const TRAY_H = 64;

// Round rules.
export const ROUND_SECONDS = 150;
export const MAX_STRIKES = 3;
export const MIN_WORD_LEN = 3;
export const GOLD_CHANCE = 0.09;

// Falling speed: a new tile spawns every SPAWN_START_MS, shrinking toward
// SPAWN_MIN_MS as the round clock runs down. Fall speed in pixels/second.
export const SPAWN_START_MS = 2600;
export const SPAWN_MIN_MS = 1100;
export const FALL_SPEED = 150;
export const FALL_SPEED_LATE = 235;

// Scrabble-style letter values, shown in the corner of every tile.
export const LETTER_VALUES = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1,
  M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8,
  Y: 4, Z: 10,
};

// Weighted letter bag: vowels and common consonants turn up more often, so
// real words are usually buildable from what is on the board.
export const LETTER_BAG =
  'AAAAAAAAABBCCDDDDEEEEEEEEEEEEFFGGGHHIIIIIIIIIJKLLLLMMNNNNNNOOOOOOOOPPQRRRRRRSSSSTTTTTTUUUUVVWWXYYZ';

// Tile face colours, one per letter family, so the board reads at a glance.
export const TILE_COLORS = {
  A: '#ff8a80', B: '#ffb74d', C: '#fff176', D: '#aed581', E: '#81c784',
  F: '#4db6ac', G: '#4fc3f7', H: '#64b5f6', I: '#7986cb', J: '#ba68c8',
  K: '#f06292', L: '#ffab91', M: '#dce775', N: '#a1887f', O: '#ffd54f',
  P: '#90caf9', Q: '#ce93d8', R: '#80cbc4', S: '#c5e1a5', T: '#ffe082',
  U: '#b39ddb', V: '#ef9a9a', W: '#9ccc65', X: '#80deea', Y: '#fff59d',
  Z: '#f48fb1',
};
export const GOLD_TILE = '#ffd700';
export const GOLD_EDGE = '#b8860b';

// Small deterministic PRNG (mulberry32) so ?seed= replays the same board.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Read the seed from the page URL (?seed=42) or fall back to the clock.
export function seedFromUrl() {
  try {
    const raw = new URLSearchParams(window.location.search).get('seed');
    const n = raw === null ? NaN : Number.parseInt(raw, 10);
    return Number.isFinite(n) ? n >>> 0 : (Date.now() % 2147483647);
  } catch {
    return (Date.now() % 2147483647);
  }
}

// Pick one letter from the weighted bag with the given random function.
export function drawLetter(rng) {
  return LETTER_BAG[Math.floor(rng() * LETTER_BAG.length)];
}

// Length bonus: a 3-letter word pays its letters once, longer words pay more.
export function lengthBonus(wordLen) {
  return Math.max(1, wordLen - 2);
}
