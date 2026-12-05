// Letterfall — everything the player sees, drawn on one canvas.
// One job: paint the current screen (sky, board, tiles, HUD, tray, panels)
// from the state. It never changes state and never reads input; the button
// rectangles it draws are exported so input.js can hit-test the same spots.

import {
  CANVAS_W, CANVAS_H, COLS, ROWS, TILE, TILE_GAP, BOARD_X, BOARD_Y,
  BOARD_W, BOARD_H, DANGER_Y, PANEL_X, PANEL_W, TRAY_Y, TRAY_H,
  TILE_COLORS, GOLD_TILE, GOLD_EDGE, LETTER_VALUES, MAX_STRIKES,
  ROUND_SECONDS,
} from './config.js';
import { trayWord, settledCount } from './state.js';
import { rowTopY } from './sim.js';

// ---- shared button rectangles (drawn here, hit-tested in input.js) ----
export function muteButtonRect() { return { x: CANVAS_W - 116, y: 12, w: 96, h: 40 }; }
export function startButtonRect() { return { x: CANVAS_W / 2 - 130, y: 470, w: 260, h: 64 }; }
export function againButtonRect() { return { x: CANVAS_W / 2 - 130, y: 478, w: 260, h: 60 }; }
export function submitButtonRect() { return { x: 480, y: TRAY_Y, w: 150, h: TRAY_H }; }
export function clearButtonRect() { return { x: 644, y: TRAY_Y, w: 110, h: TRAY_H }; }

export function pointInRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

// Which settled tile sits under a canvas point (for mouse clicks)?
export function tileAtPoint(state, x, y) {
  for (let c = 0; c < COLS; c++) {
    const tx = BOARD_X + c * (TILE + TILE_GAP);
    if (x < tx || x > tx + TILE) continue;
    for (const tile of state.columns[c]) {
      if (tile.falling) continue;
      const ty = rowTopY(tile.row);
      if (y >= ty && y <= ty + TILE) return tile;
    }
  }
  return null;
}

// ---- small drawing helpers ----
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

function drawCloud(ctx, x, y, s) {
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.ellipse(x, y, 52 * s, 20 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 30 * s, y + 6 * s, 30 * s, 14 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 32 * s, y + 6 * s, 32 * s, 15 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

// Generated sky artwork (local file, no network): painted when loaded, with
// the gradient below as the fallback while it loads.
const bgImage = new Image();
let bgReady = false;
bgImage.onload = () => { bgReady = true; };
bgImage.src = 'assets/bg.jpg';

function drawSky(ctx, state) {
  if (bgReady) {
    ctx.drawImage(bgImage, 0, 0, CANVAS_W, CANVAS_H);
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    g.addColorStop(0, '#7ec8f7');
    g.addColorStop(0.55, '#aee3ff');
    g.addColorStop(1, '#fff3c4');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    // Sun, top right (only in the fallback: the photo has its own sun).
    ctx.fillStyle = '#ffd93b';
    ctx.beginPath();
    ctx.arc(872, 66, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,59,0.55)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(872, 66, 46, 0, Math.PI * 2);
    ctx.stroke();
    // Rolling green hills along the very bottom.
    ctx.fillStyle = '#8ed081';
    ctx.beginPath();
    ctx.moveTo(0, 592);
    ctx.quadraticCurveTo(240, 556, 480, 588);
    ctx.quadraticCurveTo(720, 560, 960, 590);
    ctx.lineTo(960, 600);
    ctx.lineTo(0, 600);
    ctx.closePath();
    ctx.fill();
  }
  for (const c of state.clouds) drawCloud(ctx, c.x, c.y, c.s);
}

// ---- tiles ----
function drawTile(ctx, tile, x, y, lift) {
  const yy = y - (lift ? 7 : 0);
  const base = tile.gold ? GOLD_TILE : (TILE_COLORS[tile.letter] || '#90caf9');
  ctx.fillStyle = shade(base, 0.72);
  roundRect(ctx, x + 2, yy + 4, TILE, TILE, 12);
  ctx.fill();
  ctx.fillStyle = base;
  roundRect(ctx, x, yy, TILE, TILE, 12);
  ctx.fill();
  ctx.lineWidth = tile.picked ? 4 : 2;
  ctx.strokeStyle = tile.picked ? '#ffffff' : 'rgba(0,0,0,0.18)';
  roundRect(ctx, x + 1, yy + 1, TILE - 2, TILE - 2, 11);
  ctx.stroke();
  if (tile.gold) {
    ctx.fillStyle = GOLD_EDGE;
    ctx.font = 'bold 13px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('×2', x + 6, yy + 17);
  }
  ctx.fillStyle = tile.gold ? '#5a3d00' : '#20303f';
  ctx.font = 'bold 32px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tile.letter, x + TILE / 2, yy + TILE / 2 + 2);
  ctx.fillStyle = 'rgba(32,48,63,0.75)';
  ctx.font = 'bold 12px Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(LETTER_VALUES[tile.letter] || 1), x + TILE - 6, yy + TILE - 8);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
}

function drawBoard(ctx, state) {
  const shake = state.now < state.shakeUntil ? Math.sin(state.now * 55) * 5 : 0;
  ctx.save();
  ctx.translate(shake, 0);
  // Board panel.
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  roundRect(ctx, BOARD_X - 12, BOARD_Y - 26, BOARD_W + 24, BOARD_H + 40, 16);
  ctx.fill();
  // Danger line: fill a column up to here and the round ends.
  ctx.strokeStyle = '#e53935';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 7]);
  ctx.beginPath();
  ctx.moveTo(BOARD_X - 8, DANGER_Y);
  ctx.lineTo(BOARD_X + BOARD_W + 8, DANGER_Y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#e53935';
  ctx.font = 'bold 12px Arial, sans-serif';
  ctx.fillText('⚠ DANGER LINE', BOARD_X + BOARD_W - 108, DANGER_Y - 6);
  // Column guides.
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let c = 0; c < COLS; c++) {
    roundRect(ctx, BOARD_X + c * (TILE + TILE_GAP), BOARD_Y, TILE, BOARD_H, 10);
    ctx.fill();
  }
  // Tiles, bottom-up per column (index 0 sits on the floor).
  for (let c = 0; c < COLS; c++) {
    const tx = BOARD_X + c * (TILE + TILE_GAP);
    for (const tile of state.columns[c]) {
      drawTile(ctx, tile, tx, rowTopY(tile.row), tile.picked);
    }
  }
  ctx.restore();
  // Particles burst above the board.
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
  }
  ctx.globalAlpha = 1;
}

// ---- HUD, tray, side panel ----
function drawHud(ctx, state) {
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  roundRect(ctx, 12, 8, CANVAS_W - 24, 58, 14);
  ctx.fill();
  ctx.fillStyle = '#20303f';
  ctx.textAlign = 'left';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillText('SCORE', 28, 26);
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillText(String(state.score), 28, 54);
  const mins = Math.floor(state.timeLeft / 60);
  const secs = Math.floor(state.timeLeft % 60);
  const timeText = `${mins}:${String(secs).padStart(2, '0')}`;
  ctx.fillStyle = state.timeLeft <= 10 ? '#e53935' : '#20303f';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillText('TIME', 218, 26);
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillText(timeText, 218, 54);
  ctx.fillStyle = '#20303f';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillText('CHAIN', 348, 26);
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillStyle = state.combo > 0 ? '#e65100' : '#20303f';
  ctx.fillText(state.combo > 0 ? `x${state.combo + 1}` : '—', 348, 54);
  // Strikes: three dots that fill red.
  ctx.fillStyle = '#20303f';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillText('STRIKES', 478, 26);
  for (let i = 0; i < MAX_STRIKES; i++) {
    ctx.beginPath();
    ctx.arc(492 + i * 30, 44, 10, 0, Math.PI * 2);
    ctx.fillStyle = i < state.strikes ? '#e53935' : '#ffffff';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#e53935';
    ctx.stroke();
  }
  // Mute button.
  const m = muteButtonRect();
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, m.x, m.y, m.w, m.h, 10);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#7ec8f7';
  roundRect(ctx, m.x, m.y, m.w, m.h, 10);
  ctx.stroke();
  ctx.fillStyle = '#20303f';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.muted ? '🔇 MUTED' : '🔊 SOUND', m.x + m.w / 2, m.y + 26);
  ctx.textAlign = 'left';
}

function drawTray(ctx, state) {
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  roundRect(ctx, 16, TRAY_Y - 8, 452, TRAY_H + 16, 14);
  ctx.fill();
  ctx.fillStyle = '#20303f';
  ctx.font = 'bold 12px Arial, sans-serif';
  ctx.fillText('WORD TRAY — click tiles or type letters', 28, TRAY_Y + 8);
  const word = trayWord(state);
  for (let i = 0; i < 8; i++) {
    const x = 28 + i * 52;
    const y = TRAY_Y + 16;
    ctx.fillStyle = i < word.length ? '#ffe082' : 'rgba(255,255,255,0.8)';
    roundRect(ctx, x, y, 44, 44, 9);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = i < word.length ? '#e65100' : 'rgba(0,0,0,0.15)';
    roundRect(ctx, x, y, 44, 44, 9);
    ctx.stroke();
    if (i < word.length) {
      ctx.fillStyle = '#20303f';
      ctx.font = 'bold 26px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(word[i], x + 22, y + 31);
      ctx.textAlign = 'left';
    }
  }
  const s = submitButtonRect();
  ctx.fillStyle = word.length >= 3 ? '#43a047' : '#9e9e9e';
  roundRect(ctx, s.x, s.y, s.w, s.h, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SUBMIT ⏎', s.x + s.w / 2, s.y + 40);
  const c = clearButtonRect();
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, c.x, c.y, c.w, c.h, 12);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#e53935';
  roundRect(ctx, c.x, c.y, c.w, c.h, 12);
  ctx.stroke();
  ctx.fillStyle = '#e53935';
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.fillText('CLEAR', c.x + c.w / 2, c.y + 38);
  ctx.textAlign = 'left';
  // Hint panel: the four hint lines used to sit bare on the sky/hills
  // background and spill past the panel edge. They now live inside their
  // own frosted rounded panel, same style as the tray, with the lines
  // shortened so every line fits with margin. Panel: x 764..952, so the
  // text never reaches the right canvas edge (960).
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  roundRect(ctx, 764, TRAY_Y - 10, 188, 88, 14);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  roundRect(ctx, 764, TRAY_Y - 10, 188, 88, 14);
  ctx.stroke();
  ctx.fillStyle = '#5d6d7e';
  ctx.font = '12px Arial, sans-serif';
  ctx.fillText('Enter submit · ⌫ undo', 774, TRAY_Y + 12);
  ctx.fillText('Esc clears the tray', 774, TRAY_Y + 30);
  ctx.fillText('Chain: next word starts', 774, TRAY_Y + 48);
  ctx.fillText('with the last letter!', 774, TRAY_Y + 66);
}

function drawPanel(ctx, state) {
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  roundRect(ctx, PANEL_X, BOARD_Y - 26, PANEL_W, BOARD_H + 40, 16);
  ctx.fill();
  ctx.fillStyle = '#20303f';
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.fillText('✦ THE CHAIN TWIST ✦', PANEL_X + 18, BOARD_Y + 2);
  ctx.font = '14px Arial, sans-serif';
  ctx.fillStyle = '#37474f';
  const lines = [
    'Start your next word with the',
    'LAST letter of the last word',
    'to build a CHAIN. Each link',
    'raises the multiplier: x2, x3,',
    'x4… Gold tiles double a word!',
    '',
    'Example chain:',
    '  CAT → TIGER → RAIN → NEST',
    '',
    'Words must be 3+ letters and',
    'in the dictionary. 3 wrong',
    'words ends the round.',
  ];
  lines.forEach((line, i) => {
    ctx.fillText(line, PANEL_X + 18, BOARD_Y + 28 + i * 20);
  });
  const y0 = BOARD_Y + 28 + lines.length * 20 + 8;
  ctx.fillStyle = '#20303f';
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.fillText('WORDS FOUND', PANEL_X + 18, y0);
  ctx.font = 'bold 15px Arial, sans-serif';
  if (state.foundWords.length === 0) {
    ctx.fillStyle = '#78909c';
    ctx.font = '14px Arial, sans-serif';
    ctx.fillText('No words yet — find your first!', PANEL_X + 18, y0 + 26);
  } else {
    state.foundWords.forEach((entry, i) => {
      ctx.fillStyle = entry.chained ? '#e65100' : '#20303f';
      ctx.font = 'bold 15px Arial, sans-serif';
      ctx.fillText(`${i + 1}. ${entry.word.toUpperCase()}`, PANEL_X + 18, y0 + 26 + i * 22);
      ctx.textAlign = 'right';
      ctx.fillText(`+${entry.points}`, PANEL_X + PANEL_W - 18, y0 + 26 + i * 22);
      ctx.textAlign = 'left';
    });
  }
}

function drawBanner(ctx, state) {
  if (!state.banner || state.now > state.banner.until) return;
  const colors = { good: '#2e7d32', bad: '#c62828', chain: '#e65100' };
  const text = state.banner.text;
  // Keep the banner over the board only: centred on the whole canvas it
  // used to hide the side panel's "CHAIN TWIST" heading in screenshots.
  const cx = BOARD_X + BOARD_W / 2;
  let fontPx = 24;
  ctx.font = `bold ${fontPx}px Arial, sans-serif`;
  let w = ctx.measureText(text).width + 44;
  if (w > BOARD_W - 16) {
    fontPx = 20;
    ctx.font = `bold ${fontPx}px Arial, sans-serif`;
    w = Math.min(ctx.measureText(text).width + 44, BOARD_W - 16);
  }
  const x = cx - w / 2;
  const y = 76;
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  roundRect(ctx, x, y, w, 44, 22);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = colors[state.banner.kind] || '#2e7d32';
  roundRect(ctx, x, y, w, 44, 22);
  ctx.stroke();
  ctx.fillStyle = colors[state.banner.kind] || '#2e7d32';
  ctx.textAlign = 'center';
  ctx.fillText(text, cx, y + 30);
  ctx.textAlign = 'left';
}

// ---- title screen ----
function drawDemoBoard(ctx, state) {
  // A pre-filled, gently bobbing board behind the title panel.
  const letters = 'LETTERFALLCHAINWORDSGOLDPLAYFUNSKYRAINCATDOG';
  let k = 0;
  for (let c = 0; c < COLS; c++) {
    const n = 2 + ((c * 3 + 1) % 4);
    for (let i = 0; i < n; i++) {
      const bob = Math.sin(state.demoTime * 1.4 + c * 0.9 + i) * 3;
      const tile = {
        letter: letters[k % letters.length],
        gold: k % 11 === 5,
        picked: false,
        falling: false,
        row: ROWS - 1 - i,
      };
      k++;
      drawTile(ctx, tile, BOARD_X + c * (TILE + TILE_GAP), rowTopY(ROWS - 1 - i) + bob, false);
    }
  }
}

function drawTitle(ctx, state) {
  drawSky(ctx, state);
  drawDemoBoard(ctx, state);
  // Frosted panel so the demo board peeks out around the edges.
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  roundRect(ctx, 150, 48, CANVAS_W - 300, 404, 22);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#ffb300';
  roundRect(ctx, 150, 48, CANVAS_W - 300, 404, 22);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e65100';
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.fillText('LETTERFALL', CANVAS_W / 2, 128);
  ctx.fillStyle = '#20303f';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillText('Catch falling letters. Build words. Chain them!', CANVAS_W / 2, 160);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#37474f';
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.fillText('HOW TO PLAY', 190, 196);
  ctx.font = '15px Arial, sans-serif';
  const rules = [
    '• Letters rain down and stack up in 7 columns. Don\'t let any column',
    '   reach the red DANGER LINE.',
    '• Click tiles (or type letters) to build a word in the tray, then',
    '   SUBMIT. Words need 3+ letters and must be real words.',
    '• CHAIN TWIST: start a word with the last letter of the previous',
    '   word to raise your combo multiplier — x2, x3, x4…',
    '• Gold ×2 tiles double a word\'s points. 3 wrong words ends the game.',
    '• You have 2:30 on the clock. How many words can you chain?',
  ];
  rules.forEach((line, i) => ctx.fillText(line, 190, 220 + i * 22));
  const b = startButtonRect();
  ctx.fillStyle = '#43a047';
  roundRect(ctx, b.x, b.y, b.w, b.h, 16);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▶  START', b.x + b.w / 2, b.y + 41);
  ctx.font = '15px Arial, sans-serif';
  ctx.fillStyle = '#5d6d7e';
  ctx.fillText('or press Enter', b.x + b.w / 2, b.y + 84);
  ctx.textAlign = 'left';
  const m = muteButtonRect();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  roundRect(ctx, m.x, m.y, m.w, m.h, 10);
  ctx.fill();
  ctx.fillStyle = '#20303f';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.muted ? '🔇 MUTED' : '🔊 SOUND', m.x + m.w / 2, m.y + 26);
  ctx.textAlign = 'left';
}

// ---- end screen ----
function drawEnd(ctx, state) {
  drawSky(ctx, state);
  drawBoard(ctx, state);
  ctx.fillStyle = 'rgba(32,48,63,0.45)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  roundRect(ctx, 230, 70, CANVAS_W - 460, 400, 22);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#ffb300';
  roundRect(ctx, 230, 70, CANVAS_W - 460, 400, 22);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e65100';
  ctx.font = 'bold 44px Arial, sans-serif';
  ctx.fillText('ROUND OVER!', CANVAS_W / 2, 134);
  ctx.fillStyle = '#37474f';
  ctx.font = '16px Arial, sans-serif';
  ctx.fillText(state.gameOverReason, CANVAS_W / 2, 164);
  ctx.fillStyle = '#20303f';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillText('FINAL SCORE', CANVAS_W / 2, 206);
  ctx.font = 'bold 58px Arial, sans-serif';
  ctx.fillStyle = '#2e7d32';
  ctx.fillText(String(state.score), CANVAS_W / 2, 266);
  ctx.fillStyle = '#37474f';
  ctx.font = '17px Arial, sans-serif';
  const stats = [
    `Words found: ${state.wordsFound}`,
    `Best chain: ${state.bestChain > 0 ? `x${state.bestChain + 1}` : '—'}`,
    `Longest word: ${state.longestWord ? state.longestWord.toUpperCase() : '—'}`,
    `Strikes: ${state.strikes} / ${MAX_STRIKES}`,
  ];
  stats.forEach((line, i) => ctx.fillText(line, CANVAS_W / 2, 300 + i * 26));
  const b = againButtonRect();
  ctx.fillStyle = '#43a047';
  roundRect(ctx, b.x, b.y, b.w, b.h, 16);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText('↻  PLAY AGAIN', b.x + b.w / 2, b.y + 39);
  ctx.font = '15px Arial, sans-serif';
  ctx.fillStyle = '#5d6d7e';
  ctx.fillText('or press Enter', b.x + b.w / 2, b.y + 82);
  ctx.textAlign = 'left';
}

// ---- main entry point ----
export function draw(state, ctx) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  if (state.screen === 'title') {
    drawTitle(ctx, state);
    return;
  }
  if (state.screen === 'end') {
    drawEnd(ctx, state);
    return;
  }
  drawSky(ctx, state);
  drawHud(ctx, state);
  drawBoard(ctx, state);
  drawPanel(ctx, state);
  drawTray(ctx, state);
  drawBanner(ctx, state);
}

export { ROUND_SECONDS };
