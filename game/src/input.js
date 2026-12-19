// input.js — keyboard and mouse flight controls. Arrows bank and pitch,
// W/S work the throttle, A/D the rudder, SPACE sprays, mouse steers gently.

export function makeInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, active: false };
  const pressed = new Set();

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    mouse.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    mouse.active = true;
  });
  canvas.addEventListener('mouseleave', () => { mouse.active = false; });

  const down = (...codes) => codes.some((c) => keys.has(c));
  return {
    // Continuous control axes for the flight model, each -1..1.
    axes() {
      let roll = (down('ArrowRight') ? 1 : 0) - (down('ArrowLeft') ? 1 : 0);
      let pitch = (down('ArrowUp') ? 1 : 0) - (down('ArrowDown') ? 1 : 0);
      if (mouse.active && roll === 0) roll = Math.max(-1, Math.min(1, mouse.x * 1.5));
      if (mouse.active && pitch === 0) pitch = Math.max(-1, Math.min(1, -mouse.y * 1.25));
      return {
        roll, pitch,
        rudder: (down('KeyD') ? 1 : 0) - (down('KeyA') ? 1 : 0),
        throttle: (down('KeyW', 'ShiftLeft', 'ShiftRight') ? 1 : 0) - (down('KeyS', 'ControlLeft') ? 1 : 0),
        spray: down('Space'),
      };
    },
    // One-shot key presses since the last frame (Enter, P, R, M...).
    takePressed() {
      const out = [...pressed];
      pressed.clear();
      return out;
    },
  };
}
