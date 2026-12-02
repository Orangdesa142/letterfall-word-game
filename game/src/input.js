// Letterfall — mouse and keyboard input.
// One job: turn clicks and key presses into game actions (pick a tile,
// submit a word, start over, mute). It never draws and never simulates;
// it calls into sim.js and asks render.js where the buttons are.

import { pickTile, submitTray } from './sim.js';
import { clearTray, popTray, resetRound, lowestTileWithLetter } from './state.js';
import { setMuted, playStart } from './audio.js';
import {
  tileAtPoint, submitButtonRect, clearButtonRect, startButtonRect,
  againButtonRect, muteButtonRect, pointInRect,
} from './render.js';

// `box` is a one-field object { current } holding the live state, so the
// main loop can swap the whole state (restart) without re-wiring listeners.
export function attachInput(canvas, box) {
  canvas.addEventListener('click', (ev) => {
    const rect = canvas.getBoundingClientRect();
    const x = (ev.clientX - rect.left) * (canvas.width / rect.width);
    const y = (ev.clientY - rect.top) * (canvas.height / rect.height);
    handleClick(box, x, y);
  });

  window.addEventListener('keydown', (ev) => {
    const state = box.current;
    // NOTE: no 'M' shortcut for mute here on purpose — M is a playable
    // letter (MOM, MAP, HAM...), so muting stays on the clickable 🔊 button.
    if (state.screen === 'title' || state.screen === 'end') {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        startGame(box);
      }
      return;
    }
    if (ev.key === 'Enter') {
      submitTray(state);
    } else if (ev.key === 'Backspace') {
      popTray(state);
    } else if (ev.key === 'Escape') {
      clearTray(state);
    } else if (/^[a-zA-Z]$/.test(ev.key)) {
      // Type a letter: grab its lowest free tile on the board.
      const found = lowestTileWithLetter(state, ev.key.toUpperCase());
      if (found) pickTile(state, found.tile);
    }
  });
}

function startGame(box) {
  box.current = resetRound(box.current);
  playStart();
}

function handleClick(box, x, y) {
  const state = box.current;
  if (pointInRect(x, y, muteButtonRect())) {
    state.muted = !state.muted;
    setMuted(state.muted);
    return;
  }
  if (state.screen === 'title') {
    if (pointInRect(x, y, startButtonRect())) startGame(box);
    return;
  }
  if (state.screen === 'end') {
    if (pointInRect(x, y, againButtonRect())) startGame(box);
    return;
  }
  // Play screen: the SUBMIT / CLEAR buttons first, then the board.
  if (pointInRect(x, y, submitButtonRect())) {
    submitTray(state);
    return;
  }
  if (pointInRect(x, y, clearButtonRect())) {
    clearTray(state);
    return;
  }
  const tile = tileAtPoint(state, x, y);
  if (tile) {
    // Clicking a picked tile puts it back; otherwise it joins the tray.
    if (tile.picked) {
      const i = state.tray.indexOf(tile);
      if (i >= 0) state.tray.splice(i, 1);
      tile.picked = false;
    } else {
      pickTile(state, tile);
    }
  }
}
