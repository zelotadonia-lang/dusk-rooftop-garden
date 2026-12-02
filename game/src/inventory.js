// inventory.js — the player's purse, seed pouch and harvest basket.
// Seeds are bought with coins and spent by planting; harvests sell the
// moment they are picked, so the basket is a record of the season's work
// and the coin count is the score the market stall keeps.

import { CROPS, harvestPayout } from './crops.js';

/** The starting purse: enough for a first row, never enough for all of it. */
export function createInventory() {
  return {
    coins: 20,
    earned: 0,
    harvested: 0,
    seeds: { lettuce: 2, strawberry: 1, tomato: 1, chili: 0, pumpkin: 0 },
    basket: { lettuce: 0, strawberry: 0, tomato: 0, chili: 0, pumpkin: 0 },
  };
}

/** Buy one seed of a crop. Returns false when the purse is short. */
export function buySeed(inv, cropKey) {
  const def = CROPS[cropKey];
  if (!def || inv.coins < def.cost) return false;
  inv.coins -= def.cost;
  inv.seeds[cropKey] += 1;
  return true;
}

/** Take one seed out of the pouch to plant. False when none is left. */
export function spendSeed(inv, cropKey) {
  if (!inv.seeds[cropKey] || inv.seeds[cropKey] <= 0) return false;
  inv.seeds[cropKey] -= 1;
  return true;
}

/**
 * Sell a harvested crop at once. The basket keeps the count, the purse
 * keeps the coins, and the season's earnings keep the running total.
 */
export function sellHarvest(inv, cropKey, season) {
  const payout = harvestPayout(cropKey, season);
  inv.basket[cropKey] += payout.count;
  inv.coins += payout.coins;
  inv.earned += payout.coins;
  inv.harvested += payout.count;
  return payout;
}

/**
 * Fill a Night Market order from the harvest basket. The basket keeps
 * the fruit only when the order cannot be filled; a filled order pays
 * its reward — the stall price plus the customer's bonus — into the
 * purse and the season's earnings. Returns the reward, or null when
 * the basket is short.
 */
export function fillOrder(inv, order) {
  if (!order || order.filled) return null;
  if (!inv.basket[order.crop] || inv.basket[order.crop] < order.count) return null;
  inv.basket[order.crop] -= order.count;
  inv.coins += order.reward;
  inv.earned += order.reward;
  order.filled = true;
  return order.reward;
}

/** Total seeds in the pouch, for the inventory header. */
export function seedTotal(inv) {
  return Object.values(inv.seeds).reduce((n, c) => n + c, 0);
}

/** Total fruit in the basket, for the inventory header. */
export function basketTotal(inv) {
  return Object.values(inv.basket).reduce((n, c) => n + c, 0);
}
