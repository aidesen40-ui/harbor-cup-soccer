// Keyboard + mouse for the harbour pitch. Tracks held keys, edge
// presses (Space to pass / start, X to shoot, P to pause) and
// click-to-pass points, all reported in canvas pixels.
export function makePad(canvas) {
  const held = new Set();
  const edge = new Set();
  let clickPoint = null;

  const CODE = {
    pass: ['Space'],
    shoot: ['KeyX'],
    pause: ['KeyP'],
  };

  function toCanvas(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * canvas.width) / r.width,
      y: ((e.clientY - r.top) * canvas.height) / r.height,
    };
  }

  function onDown(e) {
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (!e.repeat) edge.add(e.code);
    held.add(e.code);
  }
  function onUp(e) {
    held.delete(e.code);
  }
  function onClick(e) {
    clickPoint = toCanvas(e);
  }
  function onBlur() {
    held.clear();
    edge.clear();
  }

  return {
    attach() {
      window.addEventListener('keydown', onDown);
      window.addEventListener('keyup', onUp);
      window.addEventListener('blur', onBlur);
      canvas.addEventListener('mousedown', onClick);
    },
    // Movement axis from WASD or the arrow keys, -1..1 on each axis.
    axis() {
      let x = 0;
      let y = 0;
      if (held.has('ArrowLeft') || held.has('KeyA')) x -= 1;
      if (held.has('ArrowRight') || held.has('KeyD')) x += 1;
      if (held.has('ArrowUp') || held.has('KeyW')) y -= 1;
      if (held.has('ArrowDown') || held.has('KeyS')) y += 1;
      if (x !== 0 && y !== 0) {
        x *= Math.SQRT1_2;
        y *= Math.SQRT1_2;
      }
      return { x, y };
    },
    sprinting() {
      return held.has('ShiftLeft') || held.has('ShiftRight');
    },
    // Edge-triggered: true once per physical press, then consumed.
    pressed(kind) {
      for (const code of CODE[kind] || []) {
        if (edge.has(code)) {
          edge.delete(code);
          return true;
        }
      }
      return false;
    },
    anyMove() {
      return (
        held.has('ArrowLeft') ||
        held.has('ArrowRight') ||
        held.has('ArrowUp') ||
        held.has('ArrowDown') ||
        held.has('KeyA') ||
        held.has('KeyD') ||
        held.has('KeyW') ||
        held.has('KeyS')
      );
    },
    // The latest click on the pitch, or null. Consumed on read.
    takeClick() {
      const p = clickPoint;
      clickPoint = null;
      return p;
    },
    endFrame() {
      edge.clear();
    },
  };
}
