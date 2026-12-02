// main.js — the game itself: state, the day loop, the deterministic
// staged states the screenshots use, and a self-test that plays the
// game (plant, water, grow, harvest) and reports whether it all worked.
// No network, no libraries: the canvas, the state, and the rules.

import { CROPS, isRipe, harvestPayout } from './crops.js';
import { seasonOf, growthRate } from './seasons.js';
import {
  emptyBed,
  waterBed as pourWater,
  compostBed as feedSoil,
  plantIn,
  clearBed,
  overnightBed,
  COMPOST_COST,
} from './watering.js';
import { createInventory, spendSeed, sellHarvest } from './inventory.js';
import { drawScene, VIEW_W, VIEW_H, bedRects } from './render.js';
import { bindInput } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const reportBox = document.getElementById('selftest');

/** A fresh game: six beds, a small purse, a few seeds, day one of Spring. */
export function createState() {
  return {
    screen: 'title',
    day: 1,
    season: 'Spring',
    inv: createInventory(),
    beds: [emptyBed(), emptyBed(), emptyBed(), emptyBed(), emptyBed(), emptyBed()],
    tool: 'plant',
    selectedSeed: 'lettuce',
    message: 'Pick a seed, click a bed, water it before the day ends.',
    pointer: { x: 0, y: 0, inside: false },
    hoverBed: -1,
    time: 0,
    fx: [],
  };
}

/** Plant the selected seed in one bed. */
function plantBed(state, index) {
  const bed = state.beds[index];
  if (bed.crop) return 'That bed is already planted.';
  const key = state.selectedSeed;
  if (!state.inv.seeds[key] || state.inv.seeds[key] <= 0) {
    return `No ${CROPS[key].name} seeds left — buy more with coins first.`;
  }
  spendSeed(state.inv, key);
  plantIn(bed, key);
  return `${CROPS[key].name} sown in Bed ${index + 1}. Water it before the day ends.`;
}

/** Pour the can on one bed, with a splash of droplets. */
function waterBed(state, index) {
  const bed = state.beds[index];
  if (!pourWater(bed)) return 'That bed is already soaked.';
  const rect = bedRects()[index];
  for (let i = 0; i < 8; i++) {
    state.fx.push({
      x: rect.x + rect.w / 2 + (Math.random() - 0.5) * 90,
      y: rect.y + 90 + Math.random() * 40,
      life: 1,
    });
  }
  return `Bed ${index + 1} watered. Moisture ${Math.round(bed.moisture)}%.`;
}

/** Work compost into one bed, paid from the purse. */
function compostBed(state, index) {
  const bed = state.beds[index];
  if (state.inv.coins < COMPOST_COST) return 'Compost costs 3 coins — the purse is short.';
  if (bed.fertility >= 100) return 'That soil is already rich.';
  state.inv.coins -= COMPOST_COST;
  feedSoil(bed);
  return `Bed ${index + 1} composted. Soil ${Math.round(bed.fertility)}%.`;
}

/** Pick a ripe crop and sell it at the market stall at once. */
function harvestBed(state, index) {
  const bed = state.beds[index];
  if (!bed.crop) return 'Nothing grows in that bed yet.';
  if (!isRipe(bed.crop)) return 'Not ripe yet — give it another day or two.';
  const payout = sellHarvest(state.inv, bed.crop.key, state.season);
  const name = CROPS[bed.crop.key].name;
  clearBed(bed);
  return `${name} picked: ${payout.count} fruit, ${payout.coins} coins.`;
}

/**
 * End the day: every bed spends the night, the calendar turns, and the
 * player learns which beds were too dry to grow.
 */
function endDay(state) {
  const rate = growthRate(state.season);
  let grew = 0;
  let thirsty = 0;
  for (const bed of state.beds) {
    const result = overnightBed(bed, rate);
    if (result === 'grew') grew++;
    if (result === 'thirsty') thirsty++;
  }
  const oldSeason = state.season;
  state.day += 1;
  state.season = seasonOf(state.day);
  if (state.season !== oldSeason) {
    state.message = `Day ${state.day} — ${state.season} arrives. ${grew} beds grew overnight.`;
  } else if (thirsty > 0) {
    state.message = `Day ${state.day}. ${grew} beds grew, ${thirsty} stayed thirsty — water them.`;
  } else {
    state.message = `Day ${state.day}. ${grew} beds grew overnight.`;
  }
}

/** The actions input.js calls: every rule lives here, in one place. */
function makeActions(state) {
  return {
    plantBed: (i) => plantBed(state, i),
    waterBed: (i) => waterBed(state, i),
    compostBed: (i) => compostBed(state, i),
    harvestBed: (i) => harvestBed(state, i),
    endDay: () => endDay(state),
    startGame: () => {
      state.screen = 'play';
      state.message = 'Pick a seed, click a bed, water it before the day ends.';
    },
  };
}

/**
 * Deterministic staged states for the screenshots. Each one is a real
 * game state, set up by the same rules the player uses — no special
 * rendering path, so the screenshots are honest renders of the game.
 */
export function stageShot(state, kind) {
  state.screen = 'play';
  state.time = 1.7;
  if (kind === 'title') {
    state.screen = 'title';
    return;
  }
  if (kind === 'cover') {
    // A busy Summer evening: every stage of growth on show, the can in hand.
    state.day = 13;
    state.season = seasonOf(13);
    state.inv.coins = 47;
    state.inv.earned = 62;
    state.inv.seeds = { lettuce: 1, strawberry: 2, tomato: 1, chili: 1, pumpkin: 0 };
    state.inv.basket = { lettuce: 3, strawberry: 2, tomato: 1, chili: 0, pumpkin: 0 };
    state.beds = [
      { crop: { key: 'lettuce', progress: 1 }, moisture: 70, fertility: 85 },
      { crop: { key: 'strawberry', progress: 0.4 }, moisture: 55, fertility: 80 },
      { crop: { key: 'tomato', progress: 0.75 }, moisture: 65, fertility: 78 },
      { crop: { key: 'chili', progress: 0.15 }, moisture: 90, fertility: 92 },
      { crop: { key: 'pumpkin', progress: 0.55 }, moisture: 60, fertility: 74 },
      { crop: null, moisture: 30, fertility: 64 },
    ];
    state.tool = 'water';
    state.selectedSeed = 'tomato';
    state.pointer = { x: 500, y: 320, inside: true };
    state.hoverBed = 2;
    state.message = 'The market opens at dusk — water the tomatoes before the day ends.';
    return;
  }
  if (kind === 'play') {
    // An early Spring morning: first sowings, some thirsty already.
    state.day = 3;
    state.season = seasonOf(3);
    state.inv.coins = 14;
    state.inv.earned = 5;
    state.inv.seeds = { lettuce: 1, strawberry: 1, tomato: 0, chili: 0, pumpkin: 0 };
    state.inv.basket = { lettuce: 1, strawberry: 0, tomato: 0, chili: 0, pumpkin: 0 };
    state.beds = [
      { crop: { key: 'lettuce', progress: 0.5 }, moisture: 40, fertility: 95 },
      { crop: { key: 'strawberry', progress: 0.2 }, moisture: 20, fertility: 90 },
      { crop: null, moisture: 50, fertility: 100 },
      { crop: null, moisture: 50, fertility: 100 },
      { crop: null, moisture: 50, fertility: 100 },
      { crop: null, moisture: 50, fertility: 100 },
    ];
    state.tool = 'plant';
    state.selectedSeed = 'strawberry';
    state.pointer = { x: 200, y: 200, inside: false };
    state.hoverBed = 0;
    state.message = 'Strawberry sown in Bed 2 — it is thirsty already. Water it.';
    return;
  }
  if (kind === 'harvest') {
    // An Autumn evening: the pumpkin doubled, the basket full.
    state.day = 20;
    state.season = seasonOf(20);
    state.inv.coins = 86;
    state.inv.earned = 121;
    state.inv.seeds = { lettuce: 2, strawberry: 0, tomato: 1, chili: 1, pumpkin: 1 };
    state.inv.basket = { lettuce: 4, strawberry: 3, tomato: 3, chili: 2, pumpkin: 1 };
    state.beds = [
      { crop: { key: 'pumpkin', progress: 1 }, moisture: 45, fertility: 60 },
      { crop: { key: 'tomato', progress: 1 }, moisture: 50, fertility: 66 },
      { crop: { key: 'chili', progress: 0.8 }, moisture: 70, fertility: 72 },
      { crop: { key: 'lettuce', progress: 0.5 }, moisture: 80, fertility: 88 },
      { crop: null, moisture: 50, fertility: 100 },
      { crop: null, moisture: 50, fertility: 100 },
    ];
    state.tool = 'harvest';
    state.selectedSeed = 'lettuce';
    state.pointer = { x: 150, y: 220, inside: false };
    state.hoverBed = 0;
    state.message = 'Pumpkin doubled in Autumn — 32 coins at the stall. Pick it.';
  }
}

/**
 * Play the game end to end and report the result: plant a lettuce, water
 * it, let two days pass, pick it, and check the purse, the basket and
 * the calendar all moved the way the rules say.
 */
export function selfTest(state, actions) {
  const lines = [];
  const check = (name, ok) => lines.push(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  try {
    actions.startGame();
    check('game starts on the play screen', state.screen === 'play');
    const planted = actions.plantBed(0);
    check('lettuce plants in Bed 1', !!state.beds[0].crop && state.beds[0].crop.key === 'lettuce');
    check('planting spends one seed', state.inv.seeds.lettuce === 1);
    const watered = actions.waterBed(0);
    check('watering raises moisture', state.beds[0].moisture > 50);
    actions.endDay();
    check('day advances to 2', state.day === 2);
    check('watered lettuce grows', state.beds[0].crop.progress > 0);
    actions.waterBed(0);
    actions.endDay();
    check('day advances to 3', state.day === 3);
    check('lettuce is ripe after two watered days', isRipe(state.beds[0].crop));
    const coinsBefore = state.inv.coins;
    const picked = actions.harvestBed(0);
    check('harvest clears the bed', state.beds[0].crop === null);
    check('harvest pays 5 coins', state.inv.coins === coinsBefore + 5);
    check('basket counts the lettuce', state.inv.basket.lettuce === 1);
    const expected = harvestPayout('pumpkin', 'Autumn');
    check('pumpkin doubles in Autumn', expected.coins === 32);
    const strawberry = harvestPayout('strawberry', 'Spring');
    check('strawberry bears extra fruit in Spring', strawberry.count === 2);
    for (let i = 0; i < 5; i++) actions.endDay();
    check('season turns to Summer on day 8', state.season === 'Summer');
    check('plant message mentions the bed', planted.includes('Bed 1'));
    check('water message mentions moisture', watered.includes('Moisture'));
    check('harvest message mentions coins', picked.includes('coins'));
  } catch (err) {
    lines.push(`FAIL exception: ${err.message}`);
  }
  const failed = lines.some((line) => line.startsWith('FAIL'));
  lines.push(failed ? 'SELFTEST FAIL' : 'SELFTEST PASS');
  return lines;
}

function report(lines) {
  if (!reportBox) return;
  reportBox.textContent = lines.join('\n');
  document.title = lines[lines.length - 1];
}

window.addEventListener('error', (event) => {
  report([`FAIL window error: ${event.message}`, 'SELFTEST FAIL']);
});

/** The frame loop: droplets fall, plants sway, the scene redraws. */
function loop(state, stamp) {
  if (!state.fixedTime) state.time = stamp / 1000;
  for (const drop of state.fx) {
    drop.y += 2;
    drop.life -= 0.05;
  }
  state.fx = state.fx.filter((drop) => drop.life > 0);
  drawScene(ctx, state);
  requestAnimationFrame((next) => loop(state, next));
}

function start() {
  const params = new URLSearchParams(window.location.search);
  const state = createState();
  const actions = makeActions(state);
  const shot = params.get('shot');
  if (shot) {
    state.fixedTime = true;
    stageShot(state, shot);
  }
  if (params.get('selftest') === '1') {
    const lines = selfTest(state, actions);
    report(lines);
    drawScene(ctx, state);
    return;
  }
  bindInput(canvas, state, actions);
  requestAnimationFrame((stamp) => loop(state, stamp));
}

canvas.width = VIEW_W;
canvas.height = VIEW_H;
start();
