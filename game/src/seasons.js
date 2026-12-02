// seasons.js — the Season Calendar: four seasons of seven days each,
// turning over the rooftop year after year. The calendar is a planning
// tool, not decoration: each crop's bonus season is marked on it, and
// winter slows everything to half speed, so planting late in Autumn is
// a bet the player can see coming.

export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const DAYS_PER_SEASON = 7;

/** Which season a day number falls in. Day 1 is the first day of Spring. */
export function seasonOf(day) {
  const index = Math.floor((day - 1) / DAYS_PER_SEASON) % SEASONS.length;
  return SEASONS[index];
}

/** The day inside its season, 1 to 7. */
export function seasonDay(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

/** Which year of the rooftop garden this day belongs to, starting at 1. */
export function yearOf(day) {
  return Math.floor((day - 1) / (DAYS_PER_SEASON * SEASONS.length)) + 1;
}

/** Growth multiplier for a season: winter sun is weak, the rest full. */
export function growthRate(season) {
  return season === 'Winter' ? 0.5 : 1;
}

/** Days left in the current season, counting today. */
export function daysLeftInSeason(day) {
  return DAYS_PER_SEASON - seasonDay(day) + 1;
}

/** One line per season for the calendar strip, with the current one marked. */
export function calendarRows(day) {
  const current = seasonOf(day);
  return SEASONS.map((name) => ({
    name,
    current: name === current,
    rate: growthRate(name),
  }));
}

/** Plain-language note about what the season does to the garden. */
export function seasonNote(season) {
  if (season === 'Spring') return 'Strawberries bear an extra fruit.';
  if (season === 'Summer') return 'Tomatoes bear an extra fruit.';
  if (season === 'Autumn') return 'Pumpkins sell for double.';
  return 'Cold soil: everything grows half as fast.';
}
