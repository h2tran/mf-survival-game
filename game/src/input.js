// Emberwild — input.js
// Keyboard + mouse state. Keys are tracked by code so WASD and arrows
// both work; `pressed` fires once per keydown for action keys.

export function createInput() {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, clicked: false, down: false };
  const input = { keys, pressed, mouse };

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!keys.has(e.code)) pressed.add(e.code);
    keys.add(e.code);
  }
  function onKeyUp(e) { keys.delete(e.code); }
  function onMouseMove(e) {
    const r = e.target.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (1280 / r.width);
    mouse.y = (e.clientY - r.top) * (800 / r.height);
  }
  function onMouseDown(e) { mouse.down = true; mouse.clicked = true; onMouseMove(e); }
  function onMouseUp() { mouse.down = false; }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  const canvas = document.getElementById('game');
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  return input;
}

export function wasPressed(input, code) {
  return input.pressed.has(code);
}

export function isDown(input, code) {
  return input.keys.has(code);
}

// Call once per frame after the game has read input.
export function endFrame(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}

export function moveVector(input) {
  let x = 0, y = 0;
  if (isDown(input, 'KeyA') || isDown(input, 'ArrowLeft')) x -= 1;
  if (isDown(input, 'KeyD') || isDown(input, 'ArrowRight')) x += 1;
  if (isDown(input, 'KeyW') || isDown(input, 'ArrowUp')) y -= 1;
  if (isDown(input, 'KeyS') || isDown(input, 'ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) { x *= 0.7071; y *= 0.7071; }
  return { x, y };
}
