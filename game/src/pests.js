// pests.js — weather and slugs: the two forces that push back on the
// garden. The weather of a day comes from its number alone — the same
// day always brings the same sky, so a player can plan around it and a
// screenshot always shows what the rules say.
//
// Rain waters every bed free, but it brings a slug onto one bed. Wind
// dries the beds out faster overnight. A slug nibbles a planted crop's
// progress each night until the player shoos it away. No randomness in
// the rules: Math.random never decides weather, slugs, or damage.

export const SNAIL_BITE = 0.2;
export const WIND_DRYING = 15;

/** Small deterministic hash of a day number plus a salt. */
function hashDay(day, salt) {
  let h = (day * 2654435761 + salt * 40503) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995) >>> 0;
  h ^= h >>> 15;
  return h >>> 0;
}

/**
 * The weather of a day: Rain on about 3 days in 10, Wind on about 2,
 * Clear the rest. Pure function of the day number.
 */
export function weatherForDay(day) {
  const roll = hashDay(day, 3) % 10;
  if (roll < 3) return 'Rain';
  if (roll < 5) return 'Wind';
  return 'Clear';
}

/** Which bed the rain brings a slug to: one bed, from the day number. */
export function slugBedForDay(day) {
  return hashDay(day, 7) % 6;
}

/** Plain-language note about what today's weather does to the garden. */
export function weatherNote(weather) {
  if (weather === 'Rain') return 'Rain — beds watered free, but slugs are out.';
  if (weather === 'Wind') return 'Wind — beds dry out faster tonight.';
  return 'Clear skies over the market.';
}

/**
 * What a new day's weather does when the day begins: rain soaks every
 * bed and leaves a slug on one of them. Returns the bed the slug landed
 * on, or -1 when the sky is dry.
 */
export function applyDayStart(state, day) {
  const weather = weatherForDay(day);
  state.weather = weather;
  if (weather !== 'Rain') return -1;
  for (const bed of state.beds) {
    bed.moisture = 100;
  }
  const slugBed = slugBedForDay(day);
  if (state.beds[slugBed]) state.beds[slugBed].pest = true;
  return slugBed;
}
