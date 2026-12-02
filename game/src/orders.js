// orders.js — Night Market Orders: the stall crowd below the rooftop
// asks for baskets by name, and pays extra for them. An order names a
// customer, a crop, a count, a coin reward above the stall price, and
// the last day it can be filled. Fill it from the harvest basket —
// picking the crop only sells it at the stall price, the order pays
// the bonus. Miss the deadline and the order is gone.
//
// Orders are generated from the day number alone, so the same day
// always brings the same customers: no randomness in the rules.

import { CROPS, CROP_ORDER } from './crops.js';

export const ORDER_BONUS = 8;
export const MAX_ACTIVE_ORDERS = 3;

const CUSTOMERS = [
  'Mak Ijah',
  'Pak Dedi',
  'Mbak Sari',
  'Bang Ozi',
  'Nenek Wulan',
  'Kak Rina',
  'Mas Agus',
  'Bu Ratna',
];

/** Small deterministic hash of a day number plus a salt. */
function hashDay(day, salt) {
  let h = (day * 2654435761 + salt * 40503) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995) >>> 0;
  h ^= h >>> 15;
  return h >>> 0;
}

/**
 * The orders a day brings: two, sometimes three, each naming a
 * customer, a crop and a count, with a deadline two or three days out.
 */
export function ordersForDay(day) {
  const count = 2 + (hashDay(day, 50) % 2);
  const orders = [];
  for (let i = 0; i < count; i++) {
    const crop = CROP_ORDER[hashDay(day, 200 + i) % CROP_ORDER.length];
    const want = 1 + (hashDay(day, 300 + i) % 3);
    const reward = want * CROPS[crop].value + ORDER_BONUS;
    orders.push({
      customer: CUSTOMERS[hashDay(day, 100 + i) % CUSTOMERS.length],
      crop,
      count: want,
      reward,
      deadline: day + 2 + (hashDay(day, 400 + i) % 2),
      filled: false,
    });
  }
  return orders;
}

/** One line for an order card: what the customer wants and what it pays. */
export function orderLine(order) {
  const def = CROPS[order.crop];
  return `${order.count} × ${def.name} · ${order.reward} coins · by Day ${order.deadline}`;
}
