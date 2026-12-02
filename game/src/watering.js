// watering.js — water and soil, the two ledgers that carry between days.
// A bed is not a slot that resets each morning: its moisture and its
// fertility persist, dry beds stall growth, and compost is the only way
// to put fertility back. Watering is a tool in the player's hand, not a
// button that waters everything at once.

import { CROPS } from './crops.js';

export const WATER_PER_CAN = 45;
export const MOISTURE_NEEDED_TO_GROW = 25;
export const DAILY_MOISTURE_LOSS = 25;
export const DAILY_FERTILITY_LOSS = 5;
export const COMPOST_COST = 3;
export const COMPOST_FERTILITY = 40;
export const PLANT_FERTILITY_COST = 5;

/** A fresh bed: empty, half-wet, full of life in the soil, slug-free. */
export function emptyBed() {
  return { crop: null, moisture: 50, fertility: 100, pest: false };
}

/** Pour the can on one bed. Returns false when the bed is already soaked. */
export function waterBed(bed) {
  if (!bed || bed.moisture >= 100) return false;
  bed.moisture = Math.min(100, bed.moisture + WATER_PER_CAN);
  return true;
}

/** Work compost into one bed. Costs coins; the caller checks the purse. */
export function compostBed(bed) {
  if (!bed) return false;
  bed.fertility = Math.min(100, bed.fertility + COMPOST_FERTILITY);
  return true;
}

/** Put a seed in the ground. The soil gives a little of itself to start it. */
export function plantIn(bed, cropKey) {
  if (!bed || bed.crop) return false;
  bed.crop = { key: cropKey, progress: 0 };
  bed.fertility = Math.max(0, bed.fertility - PLANT_FERTILITY_COST);
  return true;
}

/** Pull a ripe crop out of its bed. The bed keeps its water and soil. */
export function clearBed(bed) {
  if (!bed) return null;
  const crop = bed.crop;
  bed.crop = null;
  return crop;
}

/**
 * One night passes for a bed. A planted crop drinks and grows only when
 * the soil is wet enough; a thirsty bed stalls and the plant waits.
 * Returns 'grew', 'thirsty' or 'rested'.
 */
export function overnightBed(bed, growthRate) {
  if (!bed.crop) {
    bed.moisture = Math.max(0, bed.moisture - 10);
    return 'rested';
  }
  if (bed.moisture < MOISTURE_NEEDED_TO_GROW) {
    bed.moisture = Math.max(0, bed.moisture - 10);
    return 'thirsty';
  }
  const defDays = CROPS[bed.crop.key].days;
  bed.crop.progress = Math.min(1, bed.crop.progress + (growthRate / defDays));
  bed.moisture = Math.max(0, bed.moisture - DAILY_MOISTURE_LOSS);
  bed.fertility = Math.max(0, bed.fertility - DAILY_FERTILITY_LOSS);
  return 'grew';
}

/** A bed too poor to plant in warns the player before the seed is wasted. */
export function bedWarning(bed) {
  if (!bed) return '';
  if (bed.pest) return 'A slug is eating this crop — shoo it (X).';
  if (bed.fertility < 20) return 'Soil is spent — compost this bed.';
  if (bed.moisture < MOISTURE_NEEDED_TO_GROW) return 'Soil is dry — water this bed.';
  return '';
}
