// Letterfall — boot and the main loop.
// One job: build the state, wire the canvas and input, then run
// requestAnimationFrame forever: advance the simulation, draw the frame.

import { CANVAS_W, CANVAS_H, seedFromUrl } from './config.js';
import { freshState } from './state.js';
import { update } from './sim.js';
import { draw } from './render.js';
import { attachInput } from './input.js';
import { applyShot } from './shots.js';
import { setMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

// The seed comes from ?seed= when present; ?shot= stages a screenshot.
const params = new URLSearchParams(window.location.search);
const seed = seedFromUrl();
const shot = params.get('shot');

const box = { current: freshState(seed) };
box.current = applyShot(box.current, shot);
setMuted(box.current.muted);
attachInput(canvas, box);

// Pre-fill a little of the board on a real play start so the first seconds
// are not an empty sky: the loop only spawns over time.
let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(box.current, dt);
  draw(box.current, ctx);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
