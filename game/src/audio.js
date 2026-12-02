// Letterfall — every sound the game makes, synthesized with WebAudio.
// One job: tiny bleeps and jingles with no audio files at all, so the game
// stays offline and under the size cap. Nothing here touches the DOM.

// Lazily created on the first user gesture; browsers block audio before one.
let audioCtx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function ctx() {
  if (audioCtx === null) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

// One short oscillator note: frequency, start delay, length, shape, volume.
function note(freq, delay, dur, type, vol) {
  if (muted) return;
  const ac = ctx();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const t0 = ac.currentTime + delay;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

// A tile pops into the tray.
export function playPop() {
  note(620, 0, 0.09, 'triangle', 0.16);
  note(930, 0.03, 0.08, 'triangle', 0.1);
}

// A valid word: a rising arpeggio, one note per letter.
export function playWord(letters) {
  const scale = [523, 587, 659, 784, 880, 1047, 1175, 1319];
  for (let i = 0; i < letters; i++) {
    note(scale[i % scale.length], i * 0.07, 0.16, 'sine', 0.18);
  }
  note(1568, letters * 0.07, 0.3, 'sine', 0.12);
}

// A chain word: the arpeggio climbs a little higher and faster.
export function playChain(letters) {
  const scale = [659, 784, 880, 1047, 1175, 1319, 1568, 1760];
  for (let i = 0; i < letters; i++) {
    note(scale[i % scale.length], i * 0.055, 0.15, 'triangle', 0.16);
  }
}

// An invalid word: a low buzz.
export function playBuzz() {
  note(140, 0, 0.22, 'sawtooth', 0.14);
  note(110, 0.05, 0.22, 'sawtooth', 0.12);
}

// The last-seconds warning tick.
export function playTick() {
  note(980, 0, 0.05, 'square', 0.06);
}

// A new tile lands on the board: a soft thud (quiet, so it never annoys).
export function playLand() {
  note(180, 0, 0.06, 'sine', 0.05);
}

// The round is over: a short closing jingle.
export function playGameOver() {
  note(392, 0, 0.22, 'triangle', 0.16);
  note(330, 0.18, 0.22, 'triangle', 0.16);
  note(262, 0.36, 0.4, 'triangle', 0.16);
}

// The title screen's start button.
export function playStart() {
  note(523, 0, 0.1, 'triangle', 0.15);
  note(784, 0.08, 0.14, 'triangle', 0.15);
  note(1047, 0.16, 0.22, 'triangle', 0.15);
}
