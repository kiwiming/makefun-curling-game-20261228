// Mouse and keyboard, translated into stage coordinates. The main loop
// decides what a press means — a menu button, the start of a weight
// charge, or the sweepers being called on — from the state of the game.

import { STAGE_W, STAGE_H } from './render.js';

export function makeInput(canvas, handlers) {
  const state = {
    mouseX: STAGE_W / 2,
    mouseY: STAGE_H / 2,
    mouseDown: false,
    spaceDown: false,
    keys: new Set(),
  };

  function toStage(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * STAGE_W,
      y: ((event.clientY - rect.top) / rect.height) * STAGE_H,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = toStage(event);
    state.mouseX = p.x;
    state.mouseY = p.y;
    handlers.onMove?.(p.x, p.y);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toStage(event);
    state.mouseX = p.x;
    state.mouseY = p.y;
    state.mouseDown = true;
    canvas.setPointerCapture?.(event.pointerId);
    handlers.onPress?.(p.x, p.y);
  });
  canvas.addEventListener('pointerup', (event) => {
    const p = toStage(event);
    state.mouseDown = false;
    handlers.onRelease?.(p.x, p.y);
  });
  canvas.addEventListener('pointerleave', () => {
    state.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    state.keys.add(key);
    if (key === ' ') {
      state.spaceDown = true;
      event.preventDefault();
      handlers.onSpaceDown?.();
    }
    handlers.onKey?.(key);
  });
  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    state.keys.delete(key);
    if (key === ' ') {
      state.spaceDown = false;
      handlers.onSpaceUp?.();
    }
  });

  return state;
}

export function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}
