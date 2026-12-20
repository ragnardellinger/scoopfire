// Pilot input: keyboard for bank/climb, mouse position steers the
// aircraft centre and target altitude. This module only reports what
// the hands are doing; main.js decides what the bomber does about it.
export function createInput(canvas, viewW, viewH, hooks) {
  const keys = new Set();
  const mouse = { x: viewW / 2, y: viewH / 2, seen: false, down: false };

  const toView = (event) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - r.left) / r.width) * viewW;
    mouse.y = ((event.clientY - r.top) / r.height) * viewH;
    mouse.seen = true;
  };

  window.addEventListener('keydown', (event) => {
    const k = event.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) event.preventDefault();
    if (!keys.has(k)) hooks.onKey(k);
    keys.add(k);
    hooks.onInteract();
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointermove', toView);
  canvas.addEventListener('pointerdown', (event) => {
    toView(event);
    mouse.down = true;
    hooks.onInteract();
    hooks.onPointer();
  });
  window.addEventListener('pointerup', () => { mouse.down = false; });

  return {
    keys,
    mouse,
    down: (...names) => names.some((n) => keys.has(n)),
  };
}
