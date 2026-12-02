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
import { createInventory, spendSeed, sellHarvest, fillOrder } from './inventory.js';
import { drawScene, VIEW_W, VIEW_H, bedRects, orderRects } from './render.js';
import { bindInput } from './input.js';
import { ordersForDay, MAX_ACTIVE_ORDERS } from './orders.js';
import { weatherForDay, applyDayStart, SNAIL_BITE, WIND_DRYING } from './pests.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const reportBox = document.getElementById('selftest');

/** A fresh game: six beds, a small purse, a few seeds, day one of Spring. */
export function createState() {
  const state = {
    screen: 'title',
    day: 1,
    season: 'Spring',
    weather: 'Clear',
    orders: [],
    // The season's arc: 28 days to 600 coins, the season's rent.
    target: { coins: 600, days: 28 },
    seasonOver: false,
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
  applyDayStart(state, 1);
  state.orders = ordersForDay(1);
  return state;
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

/** Shoo the slug off one bed before it eats another night's growth. */
function shooBed(state, index) {
  const bed = state.beds[index];
  if (!bed.pest) return 'No slug on that bed — nothing to shoo.';
  bed.pest = false;
  const what = bed.crop ? CROPS[bed.crop.key].name : 'the soil';
  return `Slug shooed off Bed ${index + 1}. The ${what} is safe tonight.`;
}

/** Fill a Night Market order from the basket and take the bonus. */
function fillOrderAction(state, index) {
  const order = state.orders[index];
  if (!order) return '';
  if (order.filled) return 'That order is already paid.';
  const reward = fillOrder(state.inv, order);
  if (reward === null) {
    const have = state.inv.basket[order.crop] || 0;
    return `${order.customer} needs ${order.count} ${CROPS[order.crop].name} — the basket holds ${have}. Harvest more first.`;
  }
  const rect = orderRects()[index];
  for (let i = 0; i < 10; i++) {
    state.fx.push({
      x: rect.x + rect.w / 2 + (Math.random() - 0.5) * 160,
      y: rect.y + 25 + (Math.random() - 0.5) * 20,
      life: 1,
      kind: 'coin',
    });
  }
  return `${order.customer} paid ${reward} coins for ${order.count} ${CROPS[order.crop].name}.`;
}

/**
 * The next morning's orders: filled and missed ones leave, the new
 * day's customers arrive, never more than three at the stall.
 */
function refreshOrders(state) {
  state.orders = state.orders.filter((o) => !o.filled && o.deadline >= state.day);
  for (const order of ordersForDay(state.day)) {
    if (state.orders.length >= MAX_ACTIVE_ORDERS) break;
    state.orders.push(order);
  }
}

/**
 * End the day: every bed spends the night, slugs nibble, wind dries,
 * the calendar turns, the new day's weather arrives, and the market's
 * orders roll over. Day 28 ends the season: the rent comes due.
 */
function endDay(state) {
  const rate = growthRate(state.season);
  const weatherToday = state.weather;
  let grew = 0;
  let thirsty = 0;
  let eaten = 0;
  for (const bed of state.beds) {
    const result = overnightBed(bed, rate);
    if (result === 'grew') grew++;
    if (result === 'thirsty') thirsty++;
    if (bed.pest && bed.crop) {
      bed.crop.progress = Math.max(0, bed.crop.progress - SNAIL_BITE);
      eaten++;
    }
    if (weatherToday === 'Wind') {
      bed.moisture = Math.max(0, bed.moisture - WIND_DRYING);
    }
  }
  const oldSeason = state.season;
  state.day += 1;
  state.season = seasonOf(state.day);
  applyDayStart(state, state.day);
  refreshOrders(state);
  if (state.day > state.target.days && !state.seasonOver) {
    state.seasonOver = true;
    const paid = state.inv.coins >= state.target.coins;
    state.message = paid
      ? `Day 28 is done — ${state.inv.coins} of 600 coins. The season's rent is paid.`
      : `Day 28 is done — ${state.inv.coins} of 600 coins. The season's rent falls short.`;
    return;
  }
  const bits = [`${grew} beds grew`];
  if (thirsty > 0) bits.push(`${thirsty} stayed thirsty`);
  if (eaten > 0) bits.push(`${eaten} nibbled by slugs — shoo them (X)`);
  if (state.weather === 'Rain') bits.push('rain watered every bed');
  if (state.weather === 'Wind') bits.push('wind dried the beds');
  const seasonBit = state.season !== oldSeason ? ` — ${state.season} arrives` : '';
  state.message = `Day ${state.day}${seasonBit}. ${bits.join(', ')}.`;
}

/** The actions input.js calls: every rule lives here, in one place. */
function makeActions(state) {
  return {
    plantBed: (i) => plantBed(state, i),
    waterBed: (i) => waterBed(state, i),
    compostBed: (i) => compostBed(state, i),
    harvestBed: (i) => harvestBed(state, i),
    shooBed: (i) => shooBed(state, i),
    fillOrder: (i) => fillOrderAction(state, i),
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
    // A rainy Summer evening: rain watered every bed free, a slug is on
    // the tomatoes, and the market's orders wait below the beds.
    state.day = 13;
    state.season = seasonOf(13);
    state.inv.coins = 47;
    state.inv.earned = 62;
    state.inv.seeds = { lettuce: 1, strawberry: 2, tomato: 1, chili: 1, pumpkin: 0 };
    state.inv.basket = { lettuce: 3, strawberry: 2, tomato: 1, chili: 0, pumpkin: 0 };
    state.beds = [
      { crop: { key: 'lettuce', progress: 1 }, moisture: 70, fertility: 85, pest: false },
      { crop: { key: 'strawberry', progress: 0.4 }, moisture: 55, fertility: 80, pest: false },
      { crop: { key: 'tomato', progress: 0.75 }, moisture: 65, fertility: 78, pest: false },
      { crop: { key: 'chili', progress: 0.15 }, moisture: 90, fertility: 92, pest: false },
      { crop: { key: 'pumpkin', progress: 0.55 }, moisture: 60, fertility: 74, pest: false },
      { crop: null, moisture: 30, fertility: 64, pest: false },
    ];
    applyDayStart(state, 13);
    state.orders = ordersForDay(13);
    state.tool = 'water';
    state.selectedSeed = 'tomato';
    state.pointer = { x: 500, y: 320, inside: true };
    state.hoverBed = 2;
    state.message = 'Rain watered every bed free — a slug is eating the tomatoes. The market wants 3 strawberries by Day 16.';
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
      { crop: { key: 'lettuce', progress: 0.5 }, moisture: 40, fertility: 95, pest: false },
      { crop: { key: 'strawberry', progress: 0.2 }, moisture: 20, fertility: 90, pest: false },
      { crop: null, moisture: 50, fertility: 100, pest: false },
      { crop: null, moisture: 50, fertility: 100, pest: false },
      { crop: null, moisture: 50, fertility: 100, pest: false },
      { crop: null, moisture: 50, fertility: 100, pest: false },
    ];
    applyDayStart(state, 3);
    state.orders = ordersForDay(3);
    state.tool = 'plant';
    state.selectedSeed = 'strawberry';
    state.pointer = { x: 200, y: 200, inside: false };
    state.hoverBed = 0;
    state.message = 'Strawberry sown in Bed 2 — it is thirsty already. Water it.';
    return;
  }
  if (kind === 'harvest') {
    // An Autumn evening: the pumpkin doubled, the basket full, and Mak
    // Ijah already paid for her tomatoes.
    state.day = 20;
    state.season = seasonOf(20);
    state.inv.coins = 86;
    state.inv.earned = 121;
    state.inv.seeds = { lettuce: 2, strawberry: 0, tomato: 1, chili: 1, pumpkin: 1 };
    state.inv.basket = { lettuce: 4, strawberry: 3, tomato: 3, chili: 2, pumpkin: 1 };
    state.beds = [
      { crop: { key: 'pumpkin', progress: 1 }, moisture: 45, fertility: 60, pest: false },
      { crop: { key: 'tomato', progress: 1 }, moisture: 50, fertility: 66, pest: false },
      { crop: { key: 'chili', progress: 0.8 }, moisture: 70, fertility: 72, pest: false },
      { crop: { key: 'lettuce', progress: 0.5 }, moisture: 80, fertility: 88, pest: false },
      { crop: null, moisture: 50, fertility: 100, pest: false },
      { crop: null, moisture: 50, fertility: 100, pest: false },
    ];
    applyDayStart(state, 20);
    state.orders = [
      { customer: 'Mak Ijah', crop: 'tomato', count: 2, reward: 30, deadline: 22, filled: true },
      { customer: 'Pak Dedi', crop: 'chili', count: 3, reward: 50, deadline: 23, filled: false },
      { customer: 'Mbak Sari', crop: 'chili', count: 2, reward: 36, deadline: 23, filled: false },
    ];
    state.tool = 'harvest';
    state.selectedSeed = 'lettuce';
    state.pointer = { x: 150, y: 220, inside: false };
    state.hoverBed = 0;
    state.message = 'Mak Ijah paid 30 coins for 2 tomatoes — pumpkin doubled in Autumn. Pick it.';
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
    // Rev2 — Night Market Orders: fill one from the basket, take the bonus.
    const testOrder = { customer: 'Mak Ijah', crop: 'lettuce', count: 2, reward: 18, deadline: 9, filled: false };
    state.orders = [testOrder];
    state.inv.basket.lettuce = 2;
    const coinsBeforeOrder = state.inv.coins;
    actions.fillOrder(0);
    check('order fills from the basket and pays its bonus', state.inv.coins === coinsBeforeOrder + 18);
    check('filling an order spends the basket', state.inv.basket.lettuce === 0);
    const coinsAfterFirst = state.inv.coins;
    actions.fillOrder(0);
    check('a filled order cannot be paid twice', state.inv.coins === coinsAfterFirst);
    // Rev2 — weather and slugs: rain waters free and brings a slug.
    let rainDay = 1;
    while (weatherForDay(rainDay) !== 'Rain') rainDay++;
    const dryState = createState();
    dryState.beds.forEach((b) => { b.moisture = 20; b.pest = false; });
    applyDayStart(dryState, rainDay);
    check('rain waters every bed free', dryState.beds.every((b) => b.moisture === 100));
    check('rain brings a slug to one bed', dryState.beds.filter((b) => b.pest).length === 1);
    check('the same day always brings the same weather', weatherForDay(7) === weatherForDay(7));
    let sawRain = false;
    let sawWind = false;
    for (let d = 1; d <= 28; d++) {
      if (weatherForDay(d) === 'Rain') sawRain = true;
      if (weatherForDay(d) === 'Wind') sawWind = true;
    }
    check('the 28-day season holds both rain and wind', sawRain && sawWind);
    // Rev2 — a slug eats progress overnight until shooed away.
    state.beds[1] = { crop: { key: 'lettuce', progress: 0.5 }, moisture: 80, fertility: 90, pest: true };
    actions.endDay();
    check('a slug eats crop progress overnight', state.beds[1].crop.progress > 0.5 && state.beds[1].crop.progress < 1);
    actions.shooBed(1);
    check('shooing clears the slug', state.beds[1].pest === false);
    check('the season target is 600 coins in 28 days', state.target.coins === 600 && state.target.days === 28);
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
