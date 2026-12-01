// Keyboard + pointer input. Held keys produce a normalised direction vector;
// Space or a held mouse button means firing. One-shot actions (confirm,
// pause, mute) are queued as bit flags and consumed once by the game loop, so
// a press between two frames is never lost and never counted twice.
import { FIELD_W, FIELD_H } from './config.js';

export const ACT = {
  CONFIRM: 1,
  PAUSE: 2,
  MUTE: 4,
};

const KEYMAP = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  Space: 'fire',
};

export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  let mouseDown = false;
  let mouseX = FIELD_W / 2;
  let mouseY = FIELD_H - 100;
  let mouseTime = -Infinity;
  let lastNow = 0;

  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD_W, rect.height / FIELD_H);
    const ox = (rect.width - FIELD_W * scale) / 2;
    const oy = (rect.height - FIELD_H * scale) / 2;
    return {
      x: (clientX - rect.left - ox) / scale,
      y: (clientY - rect.top - oy) / scale,
    };
  }

  function onKeyDown(e) {
    if (e.repeat) return;
    const action = KEYMAP[e.code];
    if (action) {
      held.add(action);
      if (action === 'fire') queued |= ACT.CONFIRM;
      e.preventDefault();
      return;
    }
    if (e.code === 'Enter') {
      queued |= ACT.CONFIRM;
      e.preventDefault();
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      queued |= ACT.PAUSE;
      e.preventDefault();
    } else if (e.code === 'KeyM') {
      queued |= ACT.MUTE;
    }
  }

  function onKeyUp(e) {
    const action = KEYMAP[e.code];
    if (action) held.delete(action);
  }

  function onPointerMove(e) {
    const p = toField(e.clientX, e.clientY);
    mouseX = p.x;
    mouseY = p.y;
    mouseTime = performance.now();
  }

  function onPointerDown(e) {
    const p = toField(e.clientX, e.clientY);
    mouseX = p.x;
    mouseY = p.y;
    mouseTime = performance.now();
    mouseDown = true;
    queued |= ACT.CONFIRM;
    e.preventDefault();
  }

  function onPointerUp() {
    mouseDown = false;
  }

  function onBlur() {
    held.clear();
    mouseDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);

  return {
    // Direction vector from held keys, normalised (diagonals keep unit length).
    move() {
      let x = 0;
      let y = 0;
      if (held.has('left')) x -= 1;
      if (held.has('right')) x += 1;
      if (held.has('up')) y -= 1;
      if (held.has('down')) y += 1;
      const len = Math.hypot(x, y);
      if (len > 1) {
        x /= len;
        y /= len;
      }
      return { x, y };
    },
    firing() {
      return held.has('fire') || mouseDown;
    },
    mouse() {
      const now = performance.now();
      lastNow = now;
      return {
        x: mouseX,
        y: mouseY,
        active: now - mouseTime < 2500,
      };
    },
    // Take the queued one-shot actions and clear the queue.
    takeActions() {
      const out = queued;
      queued = 0;
      return out;
    },
    // For autopilot / tests: pretend the pointer sits at the player.
    setMouse(x, y) {
      mouseX = x;
      mouseY = y;
      mouseTime = performance.now();
    },
    now() {
      return lastNow;
    },
  };
}
