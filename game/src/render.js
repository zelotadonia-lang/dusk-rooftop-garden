// render.js — everything the player sees, drawn on one canvas.
// The beds are the hero: big, warm soil against the dusk teal, plants
// you can read at every stage. The right rail carries the two named
// systems (Season Calendar, Water & Soil Ledger) and the inventories,
// so a single screenshot shows the whole game at once.

import { CROPS, CROP_ORDER, stageOf, stageName, seedLine, isRipe } from './crops.js';
import { calendarRows, seasonNote, seasonDay, daysLeftInSeason } from './seasons.js';
import { bedWarning, COMPOST_COST } from './watering.js';
import { basketTotal, seedTotal } from './inventory.js';
import { orderLine } from './orders.js';
import { weatherNote } from './pests.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const COLORS = {
  skyTop: '#241a33',
  skyMid: '#4a2c4d',
  skyLow: '#b4552d',
  soil: '#3a2a1e',
  soilEdge: '#5a4030',
  bedGreen: '#1d3a2f',
  panel: '#22382e',
  panelEdge: '#3d5c48',
  cream: '#f7ead2',
  creamDim: '#d9c8a8',
  amber: '#f2a541',
  amberSoft: '#ffcf7d',
  terracotta: '#c96f4a',
  leaf: '#7dc383',
  danger: '#e85d6a',
  ink: '#14100c',
};

const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "system-ui, -apple-system, 'Segoe UI', sans-serif";

/** Bed rectangles, shared with input hit-testing. */
export function bedRects() {
  const rects = [];
  const x0 = 24;
  const y0 = 88;
  const w = 248;
  const h = 236;
  const gapX = 16;
  const gapY = 16;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      rects.push({
        x: x0 + col * (w + gapX),
        y: y0 + row * (h + gapY),
        w,
        h,
      });
    }
  }
  return rects;
}

/** Night Market order cards, in the strip the shorter beds freed up. */
export function orderRects() {
  const rects = [];
  for (let i = 0; i < 3; i++) {
    rects.push({ x: 24 + i * (248 + 16), y: 596, w: 248, h: 52 });
  }
  return rects;
}

export const PANEL = { x: 824, y: 88, w: 432, h: 556 };
export const END_DAY_BTN = { x: 1064, y: 656, w: 192, h: 48 };
export const TOOLBAR = { x: 24, y: 656, w: 1000, h: 48 };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, font, color, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

function bar(ctx, x, y, w, h, frac, fill, bg) {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
}

/** The dusk sky, market string lights, and the stall roofs below the beds. */
function drawSky(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, COLORS.skyTop);
  g.addColorStop(0.45, COLORS.skyMid);
  g.addColorStop(0.75, COLORS.skyLow);
  g.addColorStop(1, '#7a3a20');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Early stars, only high up where the sky is still dark.
  ctx.fillStyle = 'rgba(247,234,210,0.8)';
  const stars = [[90, 26], [300, 18], [520, 30], [760, 16], [980, 28], [1180, 20], [180, 44], [640, 40]];
  for (const [sx, sy] of stars) {
    ctx.fillRect(sx, sy, 2, 2);
  }
  // String lights across the top, swaying almost imperceptibly.
  ctx.strokeStyle = 'rgba(20,16,12,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 8);
  for (let x = 0; x <= VIEW_W; x += 80) {
    ctx.lineTo(x, 8 + 10 * Math.sin(x / 160));
  }
  ctx.stroke();
  for (let x = 40; x < VIEW_W; x += 80) {
    const y = 18 + 10 * Math.sin(x / 160);
    const glow = 0.7 + 0.3 * Math.sin(time * 2 + x);
    ctx.fillStyle = `rgba(255,207,125,${glow.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stall roofs along the bottom edge, behind the toolbar.
  ctx.fillStyle = '#2a1a24';
  for (let x = -20; x < VIEW_W; x += 150) {
    ctx.beginPath();
    ctx.moveTo(x, VIEW_H);
    ctx.lineTo(x + 28, VIEW_H - 26);
    ctx.lineTo(x + 122, VIEW_H - 26);
    ctx.lineTo(x + 150, VIEW_H);
    ctx.closePath();
    ctx.fill();
  }
}

/** Top bar: title, day and season, today's weather, and the coin purse. */
function drawTopBar(ctx, state) {
  ctx.fillStyle = 'rgba(20,16,12,0.55)';
  ctx.fillRect(0, 0, VIEW_W, 64);
  text(ctx, 'Rooftop Harvest at Dusk', 24, 42, `700 30px ${SERIF}`, COLORS.cream);
  const season = state.season;
  text(ctx, `Day ${state.day} · ${season} ${seasonDay(state.day)}/7 · ${state.weather}`, 640, 40, `600 20px ${SANS}`, COLORS.amberSoft, 'center');
  text(ctx, `${state.inv.coins} / ${state.target.coins} coins`, 1256, 40, `700 22px ${SANS}`, COLORS.amber, 'right');
  text(ctx, `the rooftop garden above the night market — ${state.target.coins} coins by Day ${state.target.days} pays the season's rent`, 24, 58, `13px ${SANS}`, COLORS.creamDim);
}

/** One plant, drawn at its growth stage, swaying gently with the time. */
function drawPlant(ctx, crop, cx, baseY, size, time) {
  const def = CROPS[crop.key];
  const stage = stageOf(crop);
  const sway = Math.sin(time * 1.4 + cx * 0.05) * (stage >= 2 ? 3 : 1);
  ctx.save();
  ctx.translate(cx + sway, baseY);
  if (stage === 0) {
    // Seeds: three dots pressed into the soil.
    ctx.fillStyle = def.fruit;
    for (const dx of [-14, 0, 14]) {
      ctx.beginPath();
      ctx.arc(dx, -4, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (stage === 1) {
    // Sprout: two small leaves.
    ctx.strokeStyle = def.leaf;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -16);
    ctx.stroke();
    ctx.fillStyle = def.leaf;
    ctx.beginPath();
    ctx.ellipse(-9, -14, 10, 5, -0.5, 0, Math.PI * 2);
    ctx.ellipse(9, -14, 10, 5, 0.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Bush: layered leaves, then buds, then fruit at the ripe stage.
    const s = size * (stage === 2 ? 0.55 : stage === 3 ? 0.8 : 1);
    ctx.fillStyle = def.leaf;
    for (const [dx, dy, r] of [[-s * 0.5, -s * 0.35, s * 0.42], [s * 0.5, -s * 0.35, s * 0.42], [0, -s * 0.7, s * 0.5]]) {
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#2e5d43';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -s * 0.5);
    ctx.stroke();
    if (stage === 3) {
      ctx.fillStyle = COLORS.cream;
      for (const [dx, dy] of [[-s * 0.4, -s * 0.55], [s * 0.35, -s * 0.75], [0, -s * 0.4]]) {
        ctx.beginPath();
        ctx.arc(dx, dy, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (stage === 4) {
      ctx.fillStyle = def.fruit;
      const fruits = crop.key === 'pumpkin'
        ? [[0, -s * 0.35, s * 0.42]]
        : [[-s * 0.45, -s * 0.5, s * 0.2], [s * 0.4, -s * 0.6, s * 0.2], [0, -s * 0.85, s * 0.2]];
      for (const [dx, dy, r] of fruits) {
        ctx.beginPath();
        ctx.arc(dx, dy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

/** One bed: soil, plant, moisture and fertility bars, and its warning. */
function drawBed(ctx, bed, rect, index, state) {
  const hovered = state.hoverBed === index;
  ctx.fillStyle = COLORS.bedGreen;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  ctx.strokeStyle = hovered ? COLORS.amber : COLORS.panelEdge;
  ctx.lineWidth = hovered ? 3 : 1.5;
  ctx.stroke();
  // Soil mound, ringed amber when the crop is ripe and ready to pick.
  ctx.fillStyle = COLORS.soil;
  roundRect(ctx, rect.x + 14, rect.y + 56, rect.w - 28, rect.h - 96, 10);
  ctx.fill();
  ctx.strokeStyle = bed.crop && isRipe(bed.crop) ? COLORS.amber : COLORS.soilEdge;
  ctx.lineWidth = bed.crop && isRipe(bed.crop) ? 2.5 : 1.5;
  ctx.stroke();
  text(ctx, `Bed ${index + 1}`, rect.x + 16, rect.y + 28, `700 16px ${SANS}`, COLORS.cream);
  if (bed.crop) {
    const def = CROPS[bed.crop.key];
    text(ctx, `${def.name} · ${stageName(bed.crop)}`, rect.x + rect.w - 16, rect.y + 28, `14px ${SANS}`, COLORS.creamDim, 'right');
    drawPlant(ctx, bed.crop, rect.x + rect.w / 2, rect.y + rect.h - 62, 52, state.time);
  } else {
    text(ctx, 'Empty — pick a seed below', rect.x + rect.w / 2, rect.y + 150, `italic 15px ${SERIF}`, COLORS.creamDim, 'center');
  }
  if (bed.pest) {
    // A slug on the soil: a pale body, a terracotta shell, two eye stalks.
    const sx = rect.x + rect.w - 42;
    const sy = rect.y + 74;
    ctx.fillStyle = '#c9b18a';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b4552d';
    ctx.beginPath();
    ctx.arc(sx - 2, sy - 6, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a3a20';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx - 2, sy - 6, 4.5, 0, Math.PI * 1.5);
    ctx.stroke();
    ctx.strokeStyle = '#c9b18a';
    ctx.beginPath();
    ctx.moveTo(sx + 12, sy - 2);
    ctx.lineTo(sx + 15, sy - 9);
    ctx.moveTo(sx + 8, sy - 3);
    ctx.lineTo(sx + 10, sy - 10);
    ctx.stroke();
  }
  // Water & Soil Ledger, per bed: two thin bars under the soil.
  const barY = rect.y + rect.h - 44;
  text(ctx, 'Water', rect.x + 16, barY + 11, `12px ${SANS}`, COLORS.creamDim);
  bar(ctx, rect.x + 66, barY, 70, 9, bed.moisture / 100, '#5aa7d6', '#233026');
  text(ctx, 'Soil', rect.x + 148, barY + 11, `12px ${SANS}`, COLORS.creamDim);
  bar(ctx, rect.x + 186, barY, 46, 9, bed.fertility / 100, '#b98a4a', '#233026');
  const warning = bedWarning(bed);
  if (warning) {
    text(ctx, warning, rect.x + rect.w / 2, rect.y + rect.h - 8, `12px ${SANS}`, COLORS.danger, 'center');
  }
}

/** The Season Calendar: four seasons, the current one lit, bonuses named. */
function drawCalendar(ctx, state) {
  const x = PANEL.x;
  let y = PANEL.y;
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, x, y, PANEL.w, 148, 12);
  ctx.fill();
  text(ctx, 'Season Calendar', x + 16, y + 28, `700 17px ${SANS}`, COLORS.cream);
  text(ctx, `${daysLeftInSeason(state.day)} days left in ${state.season}`, x + PANEL.w - 16, y + 28, `13px ${SANS}`, COLORS.amberSoft, 'right');
  const rows = calendarRows(state.day);
  const cw = (PANEL.w - 32 - 3 * 10) / 4;
  rows.forEach((row, i) => {
    const cx = x + 16 + i * (cw + 10);
    ctx.fillStyle = row.current ? '#3d5c48' : '#1d2f26';
    roundRect(ctx, cx, y + 42, cw, 56, 8);
    ctx.fill();
    ctx.strokeStyle = row.current ? COLORS.amber : COLORS.panelEdge;
    ctx.lineWidth = row.current ? 2 : 1;
    ctx.stroke();
    text(ctx, row.name, cx + cw / 2, y + 66, `700 14px ${SANS}`, row.current ? COLORS.amberSoft : COLORS.creamDim, 'center');
    text(ctx, row.rate < 1 ? 'half speed' : 'full sun', cx + cw / 2, y + 86, `12px ${SANS}`, COLORS.creamDim, 'center');
  });
  text(ctx, seasonNote(state.season), x + 16, y + 128, `italic 14px ${SERIF}`, COLORS.creamDim);
}

/** Seed pouch and harvest basket, side by side in one panel. */
function drawInventory(ctx, state) {
  const x = PANEL.x;
  const y = PANEL.y + 164;
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, x, y, PANEL.w, 216, 12);
  ctx.fill();
  text(ctx, `Seed pouch · ${seedTotal(state.inv)} seeds`, x + 16, y + 28, `700 17px ${SANS}`, COLORS.cream);
  CROP_ORDER.forEach((key, i) => {
    const rowY = y + 44 + i * 26;
    const def = CROPS[key];
    const selected = state.selectedSeed === key;
    if (selected) {
      ctx.fillStyle = '#3d5c48';
      roundRect(ctx, x + 8, rowY - 17, PANEL.w - 16, 24, 6);
      ctx.fill();
    }
    ctx.fillStyle = def.fruit;
    ctx.beginPath();
    ctx.arc(x + 26, rowY - 5, 6, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, `${i + 1}`, x + 44, rowY, `12px ${SANS}`, COLORS.creamDim);
    text(ctx, seedLine(key), x + 62, rowY, `14px ${SANS}`, COLORS.cream);
    text(ctx, `× ${state.inv.seeds[key]}`, x + PANEL.w - 16, rowY, `700 14px ${SANS}`, COLORS.amberSoft, 'right');
  });
  const by = y + 184;
  text(ctx, `Harvest basket · ${basketTotal(state.inv)} picked · ${state.inv.earned} coins earned`, x + 16, by, `700 14px ${SANS}`, COLORS.cream);
}

/** Water & Soil Ledger: the whole garden's water and soil at a glance. */
function drawLedger(ctx, state) {
  const x = PANEL.x;
  const y = PANEL.y + 396;
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, x, y, PANEL.w, 160, 12);
  ctx.fill();
  text(ctx, 'Water & Soil Ledger', x + 16, y + 28, `700 17px ${SANS}`, COLORS.cream);
  text(ctx, 'water carries between days', x + PANEL.w - 16, y + 28, `12px ${SANS}`, COLORS.creamDim, 'right');
  const avgWater = state.beds.reduce((n, b) => n + b.moisture, 0) / state.beds.length;
  const avgSoil = state.beds.reduce((n, b) => n + b.fertility, 0) / state.beds.length;
  text(ctx, 'Garden water', x + 16, y + 62, `14px ${SANS}`, COLORS.cream);
  bar(ctx, x + 140, y + 50, 180, 12, avgWater / 100, '#5aa7d6', '#1d2f26');
  text(ctx, `${Math.round(avgWater)}%`, x + 330, y + 62, `700 14px ${SANS}`, COLORS.cream, 'left');
  text(ctx, 'Garden soil', x + 16, y + 92, `14px ${SANS}`, COLORS.cream);
  bar(ctx, x + 140, y + 80, 180, 12, avgSoil / 100, '#b98a4a', '#1d2f26');
  text(ctx, `${Math.round(avgSoil)}%`, x + 330, y + 92, `700 14px ${SANS}`, COLORS.cream, 'left');
  text(ctx, `Compost restores a bed for ${COMPOST_COST} coins — press C, then click a bed.`, x + 16, y + 128, `13px ${SANS}`, COLORS.creamDim);
  text(ctx, 'Dry beds stall growth. Water before the day ends.', x + 16, y + 148, `13px ${SANS}`, COLORS.creamDim);
}

/** Tonight's Orders: the stall crowd's asks, with what the basket holds. */
function drawOrders(ctx, state) {
  text(ctx, "Tonight's Orders", 24, 590, `700 13px ${SANS}`, COLORS.cream);
  text(ctx, weatherNote(state.weather), 800, 590, `12px ${SANS}`, COLORS.creamDim, 'right');
  const rects = orderRects();
  for (let i = 0; i < 3; i++) {
    const rect = rects[i];
    const order = state.orders[i];
    if (!order) {
      ctx.fillStyle = '#1d2f26';
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 8);
      ctx.fill();
      text(ctx, 'No order — the market sleeps', rect.x + rect.w / 2, rect.y + 32, `italic 13px ${SERIF}`, COLORS.creamDim, 'center');
      continue;
    }
    ctx.fillStyle = order.filled ? '#4a3a1a' : COLORS.panel;
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 8);
    ctx.fill();
    ctx.strokeStyle = order.filled ? COLORS.amber : COLORS.panelEdge;
    ctx.lineWidth = order.filled ? 2 : 1;
    ctx.stroke();
    const have = state.inv.basket[order.crop] || 0;
    if (order.filled) {
      text(ctx, order.customer, rect.x + 12, rect.y + 20, `700 13px ${SANS}`, COLORS.cream);
      text(ctx, 'Paid ✓', rect.x + rect.w - 12, rect.y + 20, `700 12px ${SANS}`, COLORS.amber, 'right');
      text(ctx, `Paid ${order.reward} coins for ${order.count} ${CROPS[order.crop].name}`, rect.x + 12, rect.y + 40, `12px ${SANS}`, COLORS.amberSoft);
    } else {
      text(ctx, order.customer, rect.x + 12, rect.y + 20, `700 13px ${SANS}`, COLORS.cream);
      text(ctx, `have ${have}/${order.count}`, rect.x + rect.w - 12, rect.y + 20, `12px ${SANS}`, have >= order.count ? COLORS.amber : COLORS.creamDim, 'right');
      text(ctx, orderLine(order), rect.x + 12, rect.y + 40, `12px ${SANS}`, COLORS.creamDim);
    }
  }
}

/** The watering can, drawn at the pointer when the water tool is in hand. */
function drawWateringCan(ctx, px, py) {
  ctx.save();
  ctx.translate(px, py);
  ctx.fillStyle = COLORS.terracotta;
  ctx.beginPath();
  ctx.moveTo(-16, -6);
  ctx.lineTo(14, -6);
  ctx.lineTo(20, 14);
  ctx.lineTo(-10, 14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8a4a30';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(34, -12);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-20, 2, 10, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.fillStyle = '#5aa7d6';
  for (const [dx, dy] of [[30, -6], [36, 2], [28, 8]]) {
    ctx.beginPath();
    ctx.arc(dx, dy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Tool row, seed picker hint, and the End Day button. */
function drawToolbar(ctx, state) {
  const tools = [
    ['plant', 'Plant (1–5)'],
    ['water', 'Water (W)'],
    ['compost', 'Compost (C)'],
    ['harvest', 'Harvest (H)'],
    ['shoo', 'Shoo (X)'],
  ];
  let bx = TOOLBAR.x;
  for (const [mode, label] of tools) {
    const w = 132;
    const active = state.tool === mode;
    ctx.fillStyle = active ? COLORS.amber : COLORS.panel;
    roundRect(ctx, bx, TOOLBAR.y, w, TOOLBAR.h, 8);
    ctx.fill();
    ctx.strokeStyle = active ? COLORS.amberSoft : COLORS.panelEdge;
    ctx.lineWidth = active ? 2 : 1;
    ctx.stroke();
    text(ctx, label, bx + w / 2, TOOLBAR.y + 30, `700 14px ${SANS}`, active ? COLORS.ink : COLORS.cream, 'center');
    bx += w + 10;
  }
  // End Day button.
  ctx.fillStyle = COLORS.terracotta;
  roundRect(ctx, END_DAY_BTN.x, END_DAY_BTN.y, END_DAY_BTN.w, END_DAY_BTN.h, 8);
  ctx.fill();
  text(ctx, 'End day  →  (Space)', END_DAY_BTN.x + END_DAY_BTN.w / 2, END_DAY_BTN.y + 30, `700 15px ${SANS}`, COLORS.cream, 'center');
}

/** The title screen: the garden at dusk, the named systems, the crop table. */
function drawTitle(ctx, state) {
  drawSky(ctx, state.time);
  // A quiet garden behind the title: three beds with plants at stages.
  const rects = bedRects();
  const demo = [
    { crop: { key: 'lettuce', progress: 1 }, moisture: 80, fertility: 90 },
    { crop: { key: 'tomato', progress: 0.55 }, moisture: 60, fertility: 80 },
    { crop: { key: 'pumpkin', progress: 0.3 }, moisture: 70, fertility: 85 },
    { crop: { key: 'strawberry', progress: 1 }, moisture: 75, fertility: 88 },
    { crop: { key: 'chili', progress: 0.8 }, moisture: 55, fertility: 70 },
    { crop: null, moisture: 50, fertility: 100 },
  ];
  rects.forEach((rect, i) => drawBed(ctx, demo[i], rect, i, { ...state, hoverBed: -1 }));
  ctx.fillStyle = 'rgba(20,16,12,0.86)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'Rooftop Harvest at Dusk', VIEW_W / 2, 150, `700 54px ${SERIF}`, COLORS.cream, 'center');
  text(ctx, 'a rooftop garden above the night market, played one day at a time — 28 days to 600 coins, the season\'s rent', VIEW_W / 2, 192, `italic 20px ${SERIF}`, COLORS.amberSoft, 'center');
  const lines = [
    'Water & Soil Ledger — water and soil carry between days; dry beds stall growth.',
    'Season Calendar — strawberry pays in Spring, tomato in Summer, pumpkin doubles in Autumn.',
    'Lettuce 2 days · Strawberry 3 · Tomato 4 · Chili 5 · Pumpkin 6 — plant now or wait for the season.',
    'Night Market Orders — Mak Ijah and the stall crowd pay extra for baskets, by a deadline.',
    'Weather & Slugs — rain waters free and brings slugs; wind dries beds fast; shoo them with X.',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, VIEW_W / 2, 268 + i * 34, `17px ${SANS}`, COLORS.cream, 'center');
  });
  text(ctx, 'Click a bed to plant · W to water · Space to end the day', VIEW_W / 2, 452, `700 18px ${SANS}`, COLORS.amber, 'center');
  text(ctx, 'Click anywhere to begin', VIEW_W / 2, 500, `italic 18px ${SERIF}`, COLORS.creamDim, 'center');
}

/** The whole play screen: sky, top bar, beds, orders, right rail, toolbar. */
function drawPlay(ctx, state) {
  drawSky(ctx, state.time);
  drawTopBar(ctx, state);
  // The message line lives under the top bar now: the orders strip took
  // its old spot below the beds.
  text(ctx, state.message, 24, 82, `italic 15px ${SERIF}`, COLORS.amberSoft);
  const rects = bedRects();
  state.beds.forEach((bed, i) => drawBed(ctx, bed, rects[i], i, state));
  drawOrders(ctx, state);
  drawCalendar(ctx, state);
  drawInventory(ctx, state);
  drawLedger(ctx, state);
  drawToolbar(ctx, state);
  // Rain streaks while the sky is wet.
  if (state.weather === 'Rain') {
    ctx.strokeStyle = 'rgba(180,210,240,0.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 48; i++) {
      const rx = (i * 173 + state.time * 140) % VIEW_W;
      const ry = (i * 89 + state.time * 300) % VIEW_H;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4, ry + 14);
      ctx.stroke();
    }
  }
  // Water droplets while watering, gold sparks when an order pays.
  for (const drop of state.fx) {
    if (drop.kind === 'coin') {
      ctx.fillStyle = `rgba(242,165,65,${drop.life.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(drop.x, drop.y, 3 + drop.life * 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(90,167,214,0.9)';
      ctx.beginPath();
      ctx.arc(drop.x, drop.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (state.tool === 'water' && state.pointer.inside) {
    drawWateringCan(ctx, state.pointer.x, state.pointer.y);
  }
}

/** One frame, title or play, plus the watering can on the cursor. */
export function drawScene(ctx, state) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (state.screen === 'title') drawTitle(ctx, state);
  else drawPlay(ctx, state);
}
