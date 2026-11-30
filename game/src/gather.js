// Emberwild — gather.js
// Gathering interactions: chop pines, mine rocks, pick berries, pull
// fiber, pick herbs. Each resource takes hits; a finished gather drops
// items into the inventory with floating "+1 Wood" text.

import { sfx } from './audio.js';

export function nearestResource(state, maxDist) {
  const p = state.player;
  let best = null, bestD = maxDist;
  const consider = (list, type, d) => {
    for (const r of list) {
      if (r.hp !== undefined && r.hp <= 0) continue;
      if (r.berries !== undefined && r.berries <= 0) continue;
      if (r.fiber !== undefined && r.fiber <= 0) continue;
      if (r.herb !== undefined && r.herb <= 0) continue;
      const dist = Math.hypot(r.x - p.x, r.y - p.y);
      if (dist < d && dist < bestD) { bestD = dist; best = { kind: type, obj: r, dist }; }
    }
  };
  consider(state.world.trees, 'tree', 95);
  consider(state.world.rocks, 'rock', 95);
  consider(state.world.bushes, 'bush', 90);
  consider(state.world.tufts, 'tuft', 80);
  consider(state.world.flowers, 'flower', 80);
  return best;
}

export function resourceLabel(res) {
  if (!res) return null;
  return {
    tree: 'Chop pine — E',
    rock: 'Mine rock — E',
    bush: 'Pick berries — E',
    tuft: 'Gather fiber — E',
    flower: 'Pick herb — E',
  }[res.kind];
}

// One gather swing. Returns true when something was collected.
export function gatherHit(state, res) {
  const p = state.player;
  if (!res) return false;
  p.working = true;
  p.workTimer = 0.35;
  p.face = Math.atan2(res.obj.y - p.y, res.obj.x - p.x);
  const add = (item, n, label) => {
    state.inv[item] = (state.inv[item] || 0) + n;
    state.floats.push({ x: p.x, y: p.y - 30, text: `+${n} ${label}`, life: 1, color: '#ffe9a8' });
    sfx.pickup();
  };
  if (res.kind === 'tree') {
    res.obj.hp -= 1;
    sfx.chop();
    state.particles.push({ x: res.obj.x, y: res.obj.y - 20, vx: 0, vy: -30, life: 0.5, color: '#8a5a2b', size: 4 });
    if (res.obj.hp <= 0) { add('wood', 3, 'Wood'); state.stats.woodGathered += 3; }
    return true;
  }
  if (res.kind === 'rock') {
    res.obj.hp -= 1;
    sfx.chop();
    if (res.obj.hp <= 0) { add('stone', 2, 'Stone'); state.stats.stoneGathered += 2; }
    return true;
  }
  if (res.kind === 'bush') {
    res.obj.berries -= 1;
    if (res.obj.berries <= 0) res.obj.regrow = 45;
    add('berries', 2, 'Berries');
    return true;
  }
  if (res.kind === 'tuft') {
    res.obj.fiber = 0;
    add('fiber', 1, 'Fiber');
    return true;
  }
  if (res.kind === 'flower') {
    res.obj.herb = 0;
    add('herb', 1, 'Herb');
    return true;
  }
  return false;
}

// Berry bushes regrow over time.
export function updateRegrow(state, dt) {
  for (const b of state.world.bushes) {
    if (b.berries <= 0 && b.regrow > 0) {
      b.regrow -= dt;
      if (b.regrow <= 0) b.berries = b.maxBerries;
    }
  }
}
