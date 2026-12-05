// Letterfall — everything the player sees, drawn on one canvas.
// One job: turn the state into pixels. It never simulates, never reads
// input, never decides a score; it only paints what the state already says.

import {
  CANVAS_W, CANVAS_H, COLS, ROWS, TILE, TILE_GAP, BOARD_X, BOARD_Y,
  BOARD_W, BOARD_H, DANGER_Y, PANEL_X, PANEL_W, TRAY_Y, TRAY_H,
  TILE_COLORS, GOLD_TILE, GOLD_EDGE, LETTER_VALUES, MAX_STRIKES,
  ROUND_SECONDS,
} from './config.js';
import { trayWord, settledCount } from './state.js';
import { rowTopY } from './sim.js';

export { ROUND_SECONDS };

// ------------------------------------------------------------------ buttons

export function muteButtonRect() { return { x: 844, y: 12, w: 96, h: 40 }; }
export function startButtonRect() { return { x: 350, y: 470, w: 260, h: 64 }; }
export function againButtonRect() { return { x: 350, y: 478, w: 260, h: 60 }; }
export function submitButtonRect() { return { x: 480, y: 478, w: 150, h: 64 }; }
export function clearButtonRect() { return { x: 644, y: 478, w: 110, h: 64 }; }

export function pointInRect(x, y, r) {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}

// ------------------------------------------------------------------ helpers

// A path for a rectangle with rounded corners, ready for fill or stroke.
function roundedPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.arcTo(x + w, y, x + w, y + rad, rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  ctx.lineTo(x + rad, y + h);
  ctx.arcTo(x, y + h, x, y + h - rad, rad);
  ctx.lineTo(x, y + rad);
  ctx.arcTo(x, y, x + rad, y, rad);
  ctx.closePath();
}

// Darken a #rrggbb colour by multiplying each channel by `factor`.
function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

// One puffy cloud: three overlapping white ellipses.
function paintCloud(ctx, cx, cy, s, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 34 * s, 16 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(cx - 24 * s, cy + 5 * s, 22 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + 26 * s, cy + 5 * s, 24 * s, 13 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Wrap `text` into lines that fit `maxWidth` at the current font.
function wrapLines(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(trial).width <= maxWidth || line === '') {
      line = trial;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

function mmss(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// ------------------------------------------------------------------ backdrop

let backdrop = null;
let backdropReady = false;

function loadBackdrop() {
  if (backdrop !== null) return;
  backdrop = new Image();
  backdrop.onload = () => { backdropReady = true; };
  backdrop.src = 'assets/bg.jpg';
}

// The sky: the photo when it has loaded, otherwise a painted fallback.
function paintSky(state, ctx) {
  loadBackdrop();
  if (backdropReady) {
    ctx.drawImage(backdrop, 0, 0, CANVAS_W, CANVAS_H);
  } else {
    const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    sky.addColorStop(0, '#aee3ff');
    sky.addColorStop(0.6, '#d8f1ff');
    sky.addColorStop(1, '#fff3c4');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    // A warm sun in the top-right corner.
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(892, 62, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,217,77,0.35)';
    ctx.beginPath();
    ctx.arc(892, 62, 48, 0, Math.PI * 2);
    ctx.fill();
    // Rolling green hills along the bottom.
    ctx.fillStyle = '#7ec850';
    ctx.beginPath();
    ctx.moveTo(0, 560);
    ctx.quadraticCurveTo(240, 500, 480, 556);
    ctx.quadraticCurveTo(720, 600, 960, 540);
    ctx.lineTo(960, 600);
    ctx.lineTo(0, 600);
    ctx.closePath();
    ctx.fill();
  }
  for (const cloud of state.clouds) {
    paintCloud(ctx, cloud.x, cloud.y, cloud.s, 0.85);
  }
}

// ------------------------------------------------------------------ HUD

function paintHud(state, ctx) {
  roundedPath(ctx, 12, 8, 936, 58, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fill();
  ctx.textBaseline = 'alphabetic';

  // Score, far left.
  ctx.fillStyle = '#5a6b7a';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SCORE', 28, 30);
  ctx.fillStyle = '#1f2d3d';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillText(String(state.score), 28, 56);

  // Clock.
  ctx.fillStyle = '#5a6b7a';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.fillText('TIME', 218, 30);
  ctx.fillStyle = state.timeLeft <= 10 ? '#d32f2f' : '#1f2d3d';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillText(mmss(state.timeLeft), 218, 56);

  // Chain multiplier.
  ctx.fillStyle = '#5a6b7a';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.fillText('CHAIN', 348, 30);
  ctx.fillStyle = state.combo > 0 ? '#ef6c00' : '#9aa7b3';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillText(state.combo > 0 ? `x${state.combo + 1}` : '—', 348, 56);

  // Strikes: three dots, filled red for each strike taken.
  ctx.fillStyle = '#5a6b7a';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.fillText('STRIKES', 478, 30);
  for (let i = 0; i < MAX_STRIKES; i++) {
    const cx = 500 + i * 30;
    ctx.beginPath();
    ctx.arc(cx, 46, 9, 0, Math.PI * 2);
    if (i < state.strikes) {
      ctx.fillStyle = '#d32f2f';
      ctx.fill();
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#b0bec5';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  // Sound toggle, top right.
  const m = muteButtonRect();
  roundedPath(ctx, m.x, m.y, m.w, m.h, 10);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#90a4ae';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#37474f';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.muted ? '♪ MUTED' : '♪ SOUND', m.x + m.w / 2, m.y + 26);
  ctx.textAlign = 'left';
}

// ------------------------------------------------------------------ board

function columnX(c) {
  return BOARD_X + c * (TILE + TILE_GAP);
}

function paintTile(ctx, tile, x, y) {
  const face = tile.gold ? GOLD_TILE : (TILE_COLORS[tile.letter] || '#cfd8dc');
  // A slightly offset darker copy reads as a drop shadow.
  roundedPath(ctx, x + 2, y + 3, TILE, TILE, 10);
  ctx.fillStyle = shade(face, 0.72);
  ctx.fill();
  roundedPath(ctx, x, y, TILE, TILE, 10);
  ctx.fillStyle = face;
  ctx.fill();
  if (tile.gold) {
    ctx.strokeStyle = GOLD_EDGE;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  if (tile.picked) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  // The letter, centred.
  ctx.fillStyle = tile.gold ? '#6d4c00' : '#1f2d3d';
  ctx.font = 'bold 32px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tile.letter, x + TILE / 2, y + TILE / 2 + 1);
  // Gold tiles pay double: say so on the face.
  if (tile.gold) {
    ctx.fillStyle = '#6d4c00';
    ctx.font = 'bold 11px Arial, sans-serif';
    ctx.fillText('×2', x + TILE / 2, y + 13);
  }
  // Scrabble value in the bottom-right corner.
  ctx.fillStyle = 'rgba(31,45,61,0.75)';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(LETTER_VALUES[tile.letter] || 1), x + TILE - 6, y + TILE - 7);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function paintBoard(state, ctx) {
  // The whole board jolts sideways for a moment after a wrong word.
  let jolt = 0;
  if (state.now < state.shakeUntil) {
    jolt = Math.sin(state.now * 40) * 5;
  }
  ctx.save();
  ctx.translate(jolt, 0);

  roundedPath(ctx, 16, 58, 466, 392, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.fill();

  // Column guides: faint vertical strips the tiles fall through.
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let c = 0; c < COLS; c++) {
    ctx.fillRect(columnX(c), BOARD_Y, TILE, BOARD_H);
  }

  // The red dashed danger line near the top of the board.
  ctx.strokeStyle = '#d32f2f';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(BOARD_X, DANGER_Y);
  ctx.lineTo(BOARD_X + BOARD_W, DANGER_Y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#d32f2f';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('⚠ DANGER', BOARD_X + BOARD_W, DANGER_Y - 5);
  ctx.textAlign = 'left';

  // Tiles, column by column.
  for (let c = 0; c < COLS; c++) {
    for (const tile of state.columns[c]) {
      const lift = tile.picked ? 7 : 0;
      paintTile(ctx, tile, columnX(c), rowTopY(tile.row) - lift);
    }
  }
  ctx.restore();

  // Particles burst above the board, fading as their life runs out.
  for (const p of state.particles) {
    const alpha = Math.max(0, Math.min(1, p.life / (p.maxLife || 1)));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
    ctx.restore();
  }
}

// ------------------------------------------------------------------ side panel

function paintSidePanel(state, ctx) {
  roundedPath(ctx, PANEL_X, 58, PANEL_W, 392, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fill();

  const left = PANEL_X + 18;
  const right = PANEL_X + PANEL_W - 18;
  let y = 88;

  ctx.fillStyle = '#ef6c00';
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✦ THE CHAIN TWIST ✦', PANEL_X + PANEL_W / 2, y);
  ctx.textAlign = 'left';
  y += 22;

  ctx.fillStyle = '#37474f';
  ctx.font = '14px Arial, sans-serif';
  const rules = [
    'Start your next word with the last letter of the word before it to build a chain — the multiplier climbs x2, x3, x4…',
    'Gold tiles double a word\'s points.',
    'Example chain: CAT → TIGER → RAIN → NEST',
    'Words need 3+ letters and must be real words. 3 wrong words end the round.',
  ];
  for (const rule of rules) {
    for (const line of wrapLines(ctx, rule, right - left)) {
      ctx.fillText(line, left, y);
      y += 18;
    }
    y += 4;
  }
  y += 6;

  ctx.fillStyle = '#1f2d3d';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillText('WORDS FOUND', left, y);
  y += 24;

  if (state.foundWords.length === 0) {
    ctx.fillStyle = '#90a4ae';
    ctx.font = 'italic 14px Arial, sans-serif';
    ctx.fillText('No words yet — find your first!', left, y);
  } else {
    ctx.font = '14px Arial, sans-serif';
    state.foundWords.slice(0, 5).forEach((entry, i) => {
      const label = `${i + 1}. ${entry.word.toUpperCase()}`;
      ctx.fillStyle = entry.chained ? '#ef6c00' : '#37474f';
      ctx.fillText(label, left, y);
      ctx.fillStyle = entry.chained ? '#ef6c00' : '#2e7d32';
      ctx.font = 'bold 14px Arial, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`+${entry.points}`, right, y);
      ctx.textAlign = 'left';
      ctx.font = '14px Arial, sans-serif';
      y += 22;
    });
  }
}

// ------------------------------------------------------------------ tray + hint

function paintTray(state, ctx) {
  roundedPath(ctx, 16, TRAY_Y, 452, TRAY_H, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fill();

  ctx.fillStyle = '#5a6b7a';
  ctx.font = 'bold 12px Arial, sans-serif';
  ctx.fillText('WORD TRAY — click tiles or type letters', 28, TRAY_Y + 18);

  // Eight letter slots; filled ones glow yellow-orange.
  const word = trayWord(state);
  for (let i = 0; i < 8; i++) {
    const sx = 28 + i * (44 + 8);
    const sy = TRAY_Y + 24;
    roundedPath(ctx, sx, sy, 44, 44, 8);
    if (i < word.length) {
      ctx.fillStyle = '#ffca28';
      ctx.fill();
      ctx.strokeStyle = '#ff8f00';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#1f2d3d';
      ctx.font = 'bold 26px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(word[i], sx + 22, sy + 23);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#cfd8dc';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  // SUBMIT is green once a word of 3+ letters is ready, grey before that.
  const ready = word.length >= 3;
  const sub = submitButtonRect();
  roundedPath(ctx, sub.x, sub.y, sub.w, sub.h, 12);
  ctx.fillStyle = ready ? '#43a047' : '#b0bec5';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SUBMIT ⏎', sub.x + sub.w / 2, sub.y + sub.h / 2 + 1);
  ctx.textBaseline = 'alphabetic';

  const clr = clearButtonRect();
  roundedPath(ctx, clr.x, clr.y, clr.w, clr.h, 12);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#d32f2f';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#d32f2f';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CLEAR', clr.x + clr.w / 2, clr.y + clr.h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  // Hint card, bottom right: every line stays inside its own panel.
  roundedPath(ctx, 764, 470, 188, 80, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fill();
  ctx.strokeStyle = '#cfd8dc';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#78909c';
  ctx.font = '12px Arial, sans-serif';
  const hints = [
    'Enter submit · ⌫ undo',
    'Esc clears the tray',
    'Chain: next word starts',
    'with the last letter!',
  ];
  hints.forEach((line, i) => {
    ctx.fillText(line, 776, 470 + 20 + i * 15);
  });
}

// ------------------------------------------------------------------ banner

function paintBanner(state, ctx) {
  const banner = state.banner;
  if (!banner || state.now >= banner.until) return;
  const colors = {
    good: '#2e7d32',
    bad: '#d32f2f',
    chain: '#ef6c00',
  };
  const color = colors[banner.kind] || '#37474f';
  ctx.font = 'bold 24px Arial, sans-serif';
  let width = ctx.measureText(banner.text).width;
  if (width > BOARD_W - 40) {
    ctx.font = 'bold 20px Arial, sans-serif';
    width = ctx.measureText(banner.text).width;
  }
  const pillW = Math.min(width + 36, BOARD_W - 8);
  const pillX = 249 - pillW / 2;
  roundedPath(ctx, pillX, 76, pillW, 44, 22);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(banner.text, 249, 99);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

// ------------------------------------------------------------------ title screen

function paintTitle(state, ctx) {
  paintSky(state, ctx);

  // A lively demo board sways gently behind the panel.
  roundedPath(ctx, 16, 58, 466, 392, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fill();
  const demo = ['CATDOG', 'SUNRAIN', 'GOLDFUN', 'PLAYNEST', 'WORDSTAR', 'CHAINUP', 'TIGEROW'];
  for (let c = 0; c < COLS; c++) {
    const sway = Math.sin(state.demoTime * 1.2 + c * 0.9) * 4;
    const letters = demo[c] || 'LETTER';
    for (let r = 0; r < 4; r++) {
      const letter = letters[r % letters.length];
      paintTile(ctx, { letter, gold: r === 1 && c % 3 === 0, picked: false }, columnX(c) + sway, rowTopY(ROWS - 1 - r));
    }
  }

  // Frosted panel with an orange frame.
  roundedPath(ctx, 150, 48, 660, 404, 18);
  ctx.fillStyle = 'rgba(255,255,255,0.94)';
  ctx.fill();
  ctx.strokeStyle = '#ff8f00';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ef6c00';
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.fillText('LETTERFALL', 480, 128);
  ctx.fillStyle = '#37474f';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillText('Catch falling letters. Build words. Chain them!', 480, 162);

  ctx.fillStyle = '#1f2d3d';
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.fillText('HOW TO PLAY', 480, 198);
  ctx.fillStyle = '#455a64';
  ctx.font = '15px Arial, sans-serif';
  const rules = [
    'Letters fall and stack in 7 columns — don\'t let a column reach the red danger line.',
    'Click tiles or type letters to build a word in the tray, then SUBMIT. Words need 3+ letters and must be real.',
    'Chain twist: start with the last letter of the previous word — the multiplier climbs x2, x3, x4…',
    'Gold tiles ×2 double a word\'s points. 3 wrong words end the round.',
    'You have 2:30 on the clock. Good luck!',
  ];
  rules.forEach((line, i) => {
    ctx.fillText(line, 480, 224 + i * 22);
  });

  const start = startButtonRect();
  roundedPath(ctx, start.x, start.y, start.w, start.h, 12);
  ctx.fillStyle = '#43a047';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('▶ START', start.x + start.w / 2, start.y + start.h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#78909c';
  ctx.font = '13px Arial, sans-serif';
  ctx.fillText('or press Enter', 480, start.y + start.h + 20);

  // The sound toggle floats on the sky, top right.
  const m = muteButtonRect();
  roundedPath(ctx, m.x, m.y, m.w, m.h, 10);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#90a4ae';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#37474f';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillText(state.muted ? '♪ MUTED' : '♪ SOUND', m.x + m.w / 2, m.y + 26);
  ctx.textAlign = 'left';
}

// ------------------------------------------------------------------ end screen

function paintEnd(state, ctx) {
  paintSky(state, ctx);
  paintBoard(state, ctx);

  // Dim everything, then lift the result panel out of the dark.
  ctx.fillStyle = 'rgba(20,30,45,0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  roundedPath(ctx, 230, 70, 500, 400, 18);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#ff8f00';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ef6c00';
  ctx.font = 'bold 44px Arial, sans-serif';
  ctx.fillText('ROUND OVER!', 480, 140);
  ctx.fillStyle = '#455a64';
  ctx.font = '16px Arial, sans-serif';
  ctx.fillText(state.gameOverReason || 'The round has ended.', 480, 172);

  ctx.fillStyle = '#5a6b7a';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillText('FINAL SCORE', 480, 212);
  ctx.fillStyle = '#2e7d32';
  ctx.font = 'bold 58px Arial, sans-serif';
  ctx.fillText(String(state.score), 480, 272);

  ctx.fillStyle = '#37474f';
  ctx.font = '17px Arial, sans-serif';
  const stats = [
    `Words found: ${state.wordsFound}`,
    `Best chain: x${state.bestChain + 1}`,
    `Longest word: ${state.longestWord ? state.longestWord.toUpperCase() : '—'}`,
    `Strikes: ${state.strikes}/${MAX_STRIKES}`,
  ];
  stats.forEach((line, i) => {
    ctx.fillText(line, 480, 308 + i * 26);
  });

  const again = againButtonRect();
  roundedPath(ctx, again.x, again.y, again.w, again.h, 12);
  ctx.fillStyle = '#43a047';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('↻ PLAY AGAIN', again.x + again.w / 2, again.y + again.h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
  // White text here: the hint sits on the dimmed backdrop, not the panel.
  ctx.fillStyle = '#ffffff';
  ctx.font = '13px Arial, sans-serif';
  ctx.fillText('or press Enter', 480, again.y + again.h + 20);
  ctx.textAlign = 'left';
}

// ------------------------------------------------------------------ entry point

export function draw(state, ctx) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  if (state.screen === 'title') {
    paintTitle(state, ctx);
    return;
  }
  if (state.screen === 'end') {
    paintEnd(state, ctx);
    return;
  }
  paintSky(state, ctx);
  paintHud(state, ctx);
  paintBoard(state, ctx);
  paintSidePanel(state, ctx);
  paintTray(state, ctx);
  paintBanner(state, ctx);
}

// Which tile, if any, sits under a canvas point (board tiles only).
export function tileAtPoint(state, x, y) {
  for (let c = 0; c < COLS; c++) {
    const col = state.columns[c];
    for (let i = col.length - 1; i >= 0; i--) {
      const tile = col[i];
      const tx = columnX(c);
      const ty = rowTopY(tile.row) - (tile.picked ? 7 : 0);
      if (x >= tx && x < tx + TILE && y >= ty && y < ty + TILE) {
        return tile;
      }
    }
  }
  return null;
}

// Keep the linter honest: settledCount is part of this module's contract
// with the board (falling tiles are skipped by callers that need it).
export function settledTilesIn(state, c) {
  return settledCount(state.columns[c]);
}
