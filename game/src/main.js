// Harbor Cup Soccer — the bootstrap.
//
// Wires the match, the painter, the pad and the sound together and
// runs the frame loop. With ?shot= in the URL it poses one frozen
// scene for the screenshots instead of playing; without it, it
// plays a full match from the title screen.
import { TUNE } from './config.js';
import { makeRng } from './random.js';
import { makePad } from './input.js';
import { makeMatch } from './world.js';
import { makePainter } from './render.js';
import { makeAudio } from './sound.js';
import { stageScene } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '1', 10) || 1;
const shot = params.get('shot');

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');

const rng = makeRng(seed);
const match = makeMatch(rng);
const painter = makePainter(canvas);
const pad = makePad(canvas);
const audio = makeAudio();

pad.attach();
window.addEventListener('keydown', () => audio.ensure(), { once: true });
window.addEventListener('mousedown', () => audio.ensure(), { once: true });

function syncStatus() {
  statusEl.textContent = match.state.message;
}

function playSound(name) {
  if (name === 'kick') audio.kick();
  else if (name === 'save') audio.save();
  else if (name === 'bar') audio.bar();
  else if (name === 'cheer') audio.cheer();
  else if (name === 'whistle') audio.whistle(match.state.phase === 'done');
}

if (shot) {
  // A staged scene: pose it, paint one frame, say ready.
  stageScene(match, shot);
  painter.draw(match);
  syncStatus();
  window.__shotReady = true;
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    match.update(dt, pad);
    pad.endFrame();
    painter.draw(match);
    syncStatus();
    for (const ev of match.takeEvents()) playSound(ev);
    requestAnimationFrame(frame);
  }
  painter.draw(match);
  syncStatus();
  requestAnimationFrame(frame);
}
