// crops.js — the five crops of Rooftop Harvest at Dusk: what each one is,
// how many days it needs, what it sells for, and which season rewards it.
// Every crop keeps its own schedule, so the choice of what to plant now
// against what the season rewards is a real decision, not a reskin.

export const CROP_ORDER = ['lettuce', 'strawberry', 'tomato', 'chili', 'pumpkin'];

export const CROPS = {
  lettuce: {
    key: 'lettuce',
    name: 'Lettuce',
    days: 2,
    cost: 2,
    value: 5,
    leaf: '#8fce7d',
    fruit: '#b8e39a',
    bonusSeason: null,
    bonusNote: '',
  },
  strawberry: {
    key: 'strawberry',
    name: 'Strawberry',
    days: 3,
    cost: 3,
    value: 8,
    leaf: '#5da85f',
    fruit: '#e85d6a',
    bonusSeason: 'Spring',
    bonusNote: '+1 in Spring',
  },
  tomato: {
    key: 'tomato',
    name: 'Tomato',
    days: 4,
    cost: 4,
    value: 11,
    leaf: '#4e8f4a',
    fruit: '#e4572e',
    bonusSeason: 'Summer',
    bonusNote: '+1 in Summer',
  },
  chili: {
    key: 'chili',
    name: 'Chili',
    days: 5,
    cost: 5,
    value: 14,
    leaf: '#3f7d46',
    fruit: '#d7263d',
    bonusSeason: null,
    bonusNote: '',
  },
  pumpkin: {
    key: 'pumpkin',
    name: 'Pumpkin',
    days: 6,
    cost: 6,
    value: 16,
    leaf: '#6da24f',
    fruit: '#f08a24',
    bonusSeason: 'Autumn',
    bonusNote: 'double in Autumn',
  },
};

/** Growth stages a plant shows on its bed, from seed to ready. */
export const STAGE_NAMES = ['Seed', 'Sprout', 'Growing', 'Mature', 'Ready'];

/**
 * A planted crop's growth stage, 0 to 4. Progress runs 0 to 1 across the
 * crop's own day count; the last stage means ripe and ready to pick.
 */
export function stageOf(crop) {
  if (!crop) return -1;
  if (crop.progress >= 1) return 4;
  return Math.min(3, Math.floor(crop.progress * 4));
}

/** Whether a planted crop is ripe enough to harvest. */
export function isRipe(crop) {
  return !!crop && crop.progress >= 1;
}

/** Human-readable stage label for a planted crop. */
export function stageName(crop) {
  const stage = stageOf(crop);
  return stage < 0 ? 'Empty' : STAGE_NAMES[stage];
}

/**
 * What one harvest pays, in coins and in fruit counted. The season bonus
 * applies only in the named season: strawberry and tomato bear one extra
 * fruit, pumpkin sells for double in Autumn.
 */
export function harvestPayout(cropKey, season) {
  const def = CROPS[cropKey];
  if (!def) return { count: 0, coins: 0 };
  if (def.bonusSeason && season === def.bonusSeason) {
    if (cropKey === 'pumpkin') return { count: 1, coins: def.value * 2 };
    return { count: 2, coins: def.value * 2 };
  }
  return { count: 1, coins: def.value };
}

/** Short planting advice shown beside each seed in the inventory. */
export function seedLine(cropKey) {
  const def = CROPS[cropKey];
  const bonus = def.bonusNote ? ` — ${def.bonusNote}` : '';
  return `${def.name} · ${def.days} days · ${def.cost} coins${bonus}`;
}
