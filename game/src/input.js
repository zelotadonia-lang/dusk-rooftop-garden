// input.js — mouse and keyboard, and nothing else. Clicks are resolved
// against the same rectangles render.js draws, so what you see is what
// you can touch: beds, seed rows, tool buttons, the End Day button.
// Keyboard mirrors every tool, so the game plays without a mouse too.

import { bedRects, orderRects, PANEL, TOOLBAR, END_DAY_BTN } from './render.js';
import { CROP_ORDER } from './crops.js';

function inside(px, py, rect) {
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

/** Which bed, if any, a canvas point falls on. */
export function bedAt(px, py) {
  const rects = bedRects();
  for (let i = 0; i < rects.length; i++) {
    if (inside(px, py, rects[i])) return i;
  }
  return -1;
}

/** Which seed row, if any, a canvas point falls on. */
function seedRowAt(px, py) {
  const y0 = PANEL.y + 164 + 44;
  for (let i = 0; i < CROP_ORDER.length; i++) {
    const rowY = y0 + i * 26;
    if (px >= PANEL.x && px <= PANEL.x + PANEL.w && py >= rowY - 17 && py <= rowY + 7) return i;
  }
  return -1;
}

/** Which order card, if any, a canvas point falls on. */
function orderAt(px, py) {
  const rects = orderRects();
  for (let i = 0; i < rects.length; i++) {
    if (inside(px, py, rects[i])) return i;
  }
  return -1;
}

/** Which tool button, if any, a canvas point falls on. */
function toolAt(px, py) {
  const modes = ['plant', 'water', 'compost', 'harvest', 'shoo'];
  let bx = TOOLBAR.x;
  for (const mode of modes) {
    if (inside(px, py, { x: bx, y: TOOLBAR.y, w: 132, h: TOOLBAR.h })) return mode;
    bx += 142;
  }
  return null;
}

/**
 * Apply the tool in hand to one bed. Returns a message for the toolbar
 * line, or '' when the click did nothing at all.
 */
export function useToolOnBed(state, actions, index) {
  if (state.tool === 'plant') return actions.plantBed(index);
  if (state.tool === 'water') return actions.waterBed(index);
  if (state.tool === 'compost') return actions.compostBed(index);
  if (state.tool === 'harvest') return actions.harvestBed(index);
  if (state.tool === 'shoo') return actions.shooBed(index);
  return '';
}

/**
 * One canvas click. On the title screen any click begins the game; in
 * play, clicks land on seed rows, tool buttons, the End Day button, or
 * a bed under the current tool.
 */
export function handleClick(state, actions, px, py) {
  if (state.screen === 'title') {
    actions.startGame();
    return;
  }
  const seedRow = seedRowAt(px, py);
  if (seedRow >= 0) {
    state.selectedSeed = CROP_ORDER[seedRow];
    state.tool = 'plant';
    state.message = `${CROP_ORDER[seedRow]} seed in hand — click an empty bed.`;
    return;
  }
  const tool = toolAt(px, py);
  if (tool) {
    state.tool = tool;
    state.message = toolMessage(tool, state);
    return;
  }
  if (inside(px, py, END_DAY_BTN)) {
    actions.endDay();
    return;
  }
  const order = orderAt(px, py);
  if (order >= 0) {
    const msg = actions.fillOrder(order);
    if (msg) state.message = msg;
    return;
  }
  const bed = bedAt(px, py);
  if (bed >= 0) {
    const msg = useToolOnBed(state, actions, bed);
    if (msg) state.message = msg;
  }
}

function toolMessage(tool, state) {
  if (tool === 'plant') return 'Planting — click an empty bed to sow the selected seed.';
  if (tool === 'water') return 'Watering can in hand — click a bed to water it.';
  if (tool === 'compost') return 'Compost in hand — click a bed to feed its soil (3 coins).';
  if (tool === 'shoo') return 'Shooing — click a bed to chase its slug away.';
  return 'Harvesting — click a ripe crop to pick it.';
}

/** Keyboard: number keys pick seeds, letters pick tools, Space ends the day. */
export function handleKey(state, actions, key) {
  if (state.screen === 'title') {
    actions.startGame();
    return;
  }
  const n = Number.parseInt(key, 10);
  if (n >= 1 && n <= CROP_ORDER.length) {
    state.selectedSeed = CROP_ORDER[n - 1];
    state.tool = 'plant';
    state.message = `${CROP_ORDER[n - 1]} seed in hand — click an empty bed.`;
    return;
  }
  const lower = key.toLowerCase();
  if (lower === 'w') {
    state.tool = 'water';
    state.message = toolMessage('water', state);
  } else if (lower === 'c') {
    state.tool = 'compost';
    state.message = toolMessage('compost', state);
  } else if (lower === 'h') {
    state.tool = 'harvest';
    state.message = toolMessage('harvest', state);
  } else if (lower === 'x') {
    state.tool = 'shoo';
    state.message = toolMessage('shoo', state);
  } else if (key === ' ') {
    actions.endDay();
  }
}

/** Wire the canvas and the keyboard to the game state. */
export function bindInput(canvas, state, actions) {
  const toCanvas = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };
  canvas.addEventListener('mousemove', (event) => {
    const p = toCanvas(event);
    state.pointer.x = p.x;
    state.pointer.y = p.y;
    state.pointer.inside = true;
    state.hoverBed = bedAt(p.x, p.y);
  });
  canvas.addEventListener('mouseleave', () => {
    state.pointer.inside = false;
    state.hoverBed = -1;
  });
  canvas.addEventListener('click', (event) => {
    const p = toCanvas(event);
    state.pointer.x = p.x;
    state.pointer.y = p.y;
    handleClick(state, actions, p.x, p.y);
  });
  window.addEventListener('keydown', (event) => {
    if (event.key === ' ') event.preventDefault();
    handleKey(state, actions, event.key);
  });
}
