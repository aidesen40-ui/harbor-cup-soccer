// Keyboard and pointer input. Held keys steer the controlled player;
// one-shot presses (confirm, pause, pass, shoot) are collected as bit
// flags and consumed once by the loop, so a press landing between two
// frames is neither lost nor counted twice. Clicking the pitch passes
// toward that spot; a click anywhere confirms on the title / full-time
// screens.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_PASS = 4;
export const ACTION_SHOOT = 8;

const KEYS_UP = new Set(['ArrowUp', 'KeyW']);
const KEYS_DOWN = new Set(['ArrowDown', 'KeyS']);
const KEYS_LEFT = new Set(['ArrowLeft', 'KeyA']);
const KEYS_RIGHT = new Set(['ArrowRight', 'KeyD']);
const KEYS_CONFIRM = new Set(['Enter']);
const KEYS_PAUSE = new Set(['KeyP', 'Escape']);
const KEYS_PASS = new Set(['Space']);
const KEYS_SHOOT = new Set(['KeyX', 'KeyK']);
const KEYS_SPRINT = new Set(['ShiftLeft', 'ShiftRight']);

export function createInput(canvas) {
  const held = { up: false, down: false, left: false, right: false, sprint: false };
  let queued = 0;
  /** Last click in canvas pixels, or null. The loop turns it into pitch coordinates. */
  let click = null;

  window.addEventListener('keydown', (event) => {
    if (KEYS_UP.has(event.code)) held.up = true;
    else if (KEYS_DOWN.has(event.code)) held.down = true;
    else if (KEYS_LEFT.has(event.code)) held.left = true;
    else if (KEYS_RIGHT.has(event.code)) held.right = true;
    else if (KEYS_SPRINT.has(event.code)) held.sprint = true;
    else if (KEYS_PASS.has(event.code)) { if (!event.repeat) queued |= ACTION_PASS; }
    else if (KEYS_SHOOT.has(event.code)) { if (!event.repeat) queued |= ACTION_SHOOT; }
    else if (KEYS_CONFIRM.has(event.code)) { if (!event.repeat) queued |= ACTION_CONFIRM; }
    else if (KEYS_PAUSE.has(event.code)) { if (!event.repeat) queued |= ACTION_PAUSE; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (KEYS_UP.has(event.code)) held.up = false;
    else if (KEYS_DOWN.has(event.code)) held.down = false;
    else if (KEYS_LEFT.has(event.code)) held.left = false;
    else if (KEYS_RIGHT.has(event.code)) held.right = false;
    else if (KEYS_SPRINT.has(event.code)) held.sprint = false;
  });
  // A key let go while the tab is hidden never sends keyup: drop everything on blur.
  window.addEventListener('blur', () => {
    held.up = held.down = held.left = held.right = held.sprint = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    queued |= ACTION_CONFIRM;
  });

  return {
    /** Steering direction {x, y}, normalised, from the held movement keys. */
    direction() {
      const x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      const y = (held.down ? 1 : 0) - (held.up ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    sprinting() {
      return held.sprint;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = queued;
      queued = 0;
      return taken;
    },
    /** The last click in canvas pixels since the last call, or null. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
