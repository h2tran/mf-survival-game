// Emberwild — craft.js
// Inventory, recipes and building placement. Crafting spends resources
// from the inventory; placeable recipes drop a structure into the world
// at the player's feet.

import { RECIPES } from './config.js';
import { sfx } from './audio.js';

export function emptyInventory() {
  return {
    wood: 0, stone: 0, fiber: 0, berries: 0, rawMeat: 0,
    cookedMeat: 0, torch: 0, spear: 0, herb: 0, bandage: 0,
  };
}

export function canAfford(inv, cost) {
  return Object.entries(cost).every(([item, n]) => (inv[item] || 0) >= n);
}

export function payCost(inv, cost) {
  for (const [item, n] of Object.entries(cost)) inv[item] -= n;
}

export function nearLitFire(state) {
  const p = state.player;
  return state.structures.some(
    (s) => s.type === 'campfire' && s.lit && Math.hypot(s.x - p.x, s.y - p.y) < 150,
  );
}

export function recipeAvailable(state, recipe) {
  if (!canAfford(state.inv, recipe.cost)) return false;
  if (recipe.needsFire && !nearLitFire(state)) return false;
  if (recipe.id === 'spear' && state.inv.spear > 0) return false;
  return true;
}

// Craft or build. Returns a message string, or null when it cannot run.
export function craft(state, recipeId) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return null;
  if (!recipeAvailable(state, recipe)) {
    return recipe.needsFire && !nearLitFire(state)
      ? 'Need a lit campfire nearby!'
      : 'Not enough materials.';
  }
  payCost(state.inv, recipe.cost);
  const p = state.player;
  if (recipe.placeable) {
    const type = recipe.id === 'shelter' ? 'shelter' : 'campfire';
    state.structures.push({
      type, x: p.x + Math.cos(p.face) * 46, y: p.y + Math.sin(p.face) * 46 + 10,
      lit: type === 'campfire', hp: 5,
    });
    state.stats.built += 1;
    if (type === 'campfire') sfx.fire(); else sfx.build();
    state.floats.push({ x: p.x, y: p.y - 34, text: `Built a ${recipe.name}!`, life: 1.4, color: '#ffd27a' });
    return `${recipe.name} built!`;
  }
  state.inv[recipe.item] = (state.inv[recipe.item] || 0) + 1;
  if (recipe.id === 'spear') state.stats.spearsMade += 1;
  sfx.craft();
  state.floats.push({ x: p.x, y: p.y - 34, text: `Crafted ${recipe.name}`, life: 1.2, color: '#bfe8ff' });
  return `${recipe.name} crafted!`;
}

// Eat the best food on hand: cooked meat first, then berries.
export function eatFood(state) {
  const p = state.player;
  if (state.inv.cookedMeat > 0) {
    state.inv.cookedMeat -= 1;
    state.player.hunger = Math.min(100, state.player.hunger + 38);
    state.player.hp = Math.min(100, state.player.hp + 8);
    sfx.eat();
    state.floats.push({ x: p.x, y: p.y - 30, text: '+38 Hunger', life: 1, color: '#ffb3a0' });
    return 'Ate cooked meat. Delicious.';
  }
  if (state.inv.berries > 0) {
    state.inv.berries -= 1;
    state.player.hunger = Math.min(100, state.player.hunger + 16);
    state.player.hp = Math.min(100, state.player.hp + 5);
    sfx.eat();
    state.floats.push({ x: p.x, y: p.y - 30, text: '+16 Hunger', life: 1, color: '#ffb3a0' });
    return 'Ate berries.';
  }
  return 'No food! Pick berries from bushes.';
}

export function useBandage(state) {
  if ((state.inv.bandage || 0) <= 0) return 'No bandages. Craft one (2 fiber + 1 herb).';
  if (state.player.hp >= 100) return 'Already at full health.';
  state.inv.bandage -= 1;
  state.player.hp = Math.min(100, state.player.hp + 30);
  sfx.heal();
  return 'Bandaged up. +30 health.';
}
