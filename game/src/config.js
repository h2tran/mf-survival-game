// Emberwild — config.js
// Every tunable number for the game lives here: world size, day length,
// stat drains, gathering yields and the crafting recipes.

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const WORLD_W = 2400;
export const WORLD_H = 1600;

export const DAY_LENGTH = 150; // seconds per full day
export const WIN_DAY = 6; // survive to the dawn of day 6

export const PLAYER_SPEED = 210;
export const PLAYER_RUN_SPEED = 330;
export const PLAYER_RADIUS = 18;

export const STATS = {
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  hungerDrainPerSec: 0.55,
  hungerDrainRunning: 1.15,
  hungerDrainWorking: 0.9,
  warmthDrainNightPerSec: 1.6,
  warmthRegenNearFirePerSec: 6,
  starveDamagePerSec: 2.5,
  freezeDamagePerSec: 2,
  berryHunger: 16,
  berryHeal: 5,
  cookedHunger: 38,
  cookedHeal: 8,
  bandageHeal: 30,
  sleepHeal: 40,
  sleepHungerCost: 20,
};

export const WOLF = {
  hp: 3,
  stalkRange: 420,
  lungeRange: 190,
  biteDamage: 12,
  biteCooldown: 1.4,
  speed: 150,
  lungeSpeed: 320,
  alphaHp: 6,
  alphaDamage: 18,
};

export const RABBIT = { hp: 1, speed: 170, fleeRange: 160 };

// Inventory slots shown in the hotbar, in order.
export const HOTBAR = [
  'wood', 'stone', 'fiber', 'berries',
  'rawMeat', 'cookedMeat', 'torch', 'spear',
];

export const ITEM_NAMES = {
  wood: 'Wood', stone: 'Stone', fiber: 'Fiber', berries: 'Berries',
  rawMeat: 'Raw Meat', cookedMeat: 'Cooked Meat', torch: 'Torch',
  spear: 'Spear', herb: 'Herb', bandage: 'Bandage',
};

// Crafting / building recipes. cost is paid from the inventory;
// placeable recipes drop a structure into the world at the player.
export const RECIPES = [
  {
    id: 'campfire', name: 'Campfire', desc: 'Light + warmth. Cook meat nearby.',
    cost: { wood: 5, stone: 3 }, placeable: true, key: 'Q',
  },
  {
    id: 'torch', name: 'Torch', desc: 'Portable light. Keeps the cold off.',
    cost: { wood: 1, fiber: 1 }, item: 'torch',
  },
  {
    id: 'spear', name: 'Spear', desc: 'Long reach, real damage. Wolves fear it.',
    cost: { wood: 2, stone: 1 }, item: 'spear',
  },
  {
    id: 'shelter', name: 'Shelter', desc: 'Sleep here at night: heal + skip to dawn.',
    cost: { wood: 10, fiber: 4 }, placeable: true,
  },
  {
    id: 'bandage', name: 'Bandage', desc: 'Heals 30 health. Needs herbs.',
    cost: { fiber: 2, herb: 1 }, item: 'bandage',
  },
  {
    id: 'cook', name: 'Cook Meat', desc: 'Roast raw meat at a lit campfire.',
    cost: { rawMeat: 1 }, item: 'cookedMeat', needsFire: true,
  },
];

export const OBJECTIVES = [
  { text: 'Gather wood', check: (s) => s.stats.woodGathered, target: 5, hint: 'Press E at a pine' },
  { text: 'Build a campfire', check: (s) => s.stats.built, target: 1, hint: 'C or Q — 5 wood + 3 stone' },
  { text: 'Craft a spear', check: (s) => (s.inv.spear > 0 || s.stats.spearsMade > 0 ? 1 : 0), target: 1, hint: 'C — 2 wood + 1 stone' },
  { text: 'Survive to the dawn of day 6', check: (s) => s.day - 1, target: 5, hint: 'Sleep in a shelter to skip the night' },
];

// Sky keyframes over one day: t 0 = dawn, 0.25 = noon, 0.5 = dusk, 0.75 = midnight.
export const SKY_KEYS = [
  { t: 0.0, top: '#f7b267', mid: '#ffd9a0', ground: '#7a9a52' },
  { t: 0.18, top: '#7ec8e3', mid: '#bfe8f5', ground: '#86a860' },
  { t: 0.38, top: '#5aa9e6', mid: '#a8d8f0', ground: '#8aa864' },
  { t: 0.5, top: '#e2725b', mid: '#f7b267', ground: '#6f8f4e' },
  { t: 0.62, top: '#2c3e6b', mid: '#5b4a7a', ground: '#4c5a3a' },
  { t: 0.8, top: '#0d1b3e', mid: '#1c2f57', ground: '#3a4a30' },
  { t: 1.0, top: '#f7b267', mid: '#ffd9a0', ground: '#7a9a52' },
];
