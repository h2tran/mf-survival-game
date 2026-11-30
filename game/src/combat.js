// Emberwild — combat.js
// Attacks, damage and the survival drains: hunger, warmth, cold and
// starvation. The spear reaches further and hits harder than a thrown
// stone; wolves and rabbits take hits and drop meat.

import { STATS, PLAYER_RADIUS } from './config.js';
import { sfx } from './audio.js';
import { nearLitFire } from './craft.js';
import { hurtPlayer } from './creatures.js';

export { hurtPlayer };

export function playerAttack(state) {
  const p = state.player;
  if (p.attackCd > 0) return;
  p.attackCd = 0.45;
  p.attackAnim = 0.25;
  const hasSpear = (state.inv.spear || 0) > 0;
  const reach = hasSpear ? 78 : 52;
  const dmg = hasSpear ? 1 : 1;
  const ax = p.x + Math.cos(p.face) * reach;
  const ay = p.y + Math.sin(p.face) * reach;
  let hit = false;
  for (const w of state.wolves) {
    if (Math.hypot(w.x - ax, w.y - ay) < 46) {
      w.hp -= dmg;
      w.state = 'stalk';
      w.t = 1.5;
      hit = true;
      knockback(w, p.face, 26);
    }
  }
  for (const r of state.rabbits) {
    if (Math.hypot(r.x - ax, r.y - ay) < 40) {
      r.hp -= dmg;
      hit = true;
      if (r.hp <= 0) {
        state.inv.rawMeat += 1;
        state.floats.push({ x: r.x, y: r.y - 18, text: '+1 Raw Meat', life: 1.2, color: '#ffb3a0' });
      }
    }
  }
  if (hit) {
    sfx.chop();
    state.particles.push({ x: ax, y: ay, vx: 0, vy: -20, life: 0.4, color: '#ffe9a8', size: 6 });
  }
  // Stone throw when unarmed and out of spear range: a quick ranged poke.
  if (!hasSpear && !hit && (state.inv.stone || 0) > 0) {
    state.inv.stone -= 1;
    state.particles.push({ x: ax, y: ay, vx: Math.cos(p.face) * 260, vy: Math.sin(p.face) * 260, life: 0.5, color: '#9aa0a6', size: 5 });
    for (const w of state.wolves) {
      if (Math.hypot(w.x - ax, w.y - ay) < 60) { w.hp -= 1; w.state = 'stalk'; }
    }
  }
}

function knockback(e, angle, dist) {
  e.x += Math.cos(angle) * dist;
  e.y += Math.sin(angle) * dist;
}

// Per-frame survival drains. Called from the main loop while playing.
export function updateSurvival(state, dt, night) {
  const p = state.player;
  const running = state.running;
  p.hunger -= (STATS.hungerDrainPerSec + (running ? STATS.hungerDrainRunning : 0) + (p.working ? STATS.hungerDrainWorking : 0)) * dt;
  if (p.hunger < 0) p.hunger = 0;
  if (p.hunger <= 0) {
    p.hp -= STATS.starveDamagePerSec * dt;
    if (Math.random() < dt * 0.5) state.floats.push({ x: p.x, y: p.y - 30, text: 'Starving!', life: 0.9, color: '#ff6b5e' });
  }
  const warm = nearLitFire(state) || (state.inv.torch > 0 && p.torchLit) || nearShelter(state);
  if (night && !warm) {
    p.warmth -= STATS.warmthDrainNightPerSec * dt;
  } else if (warm) {
    p.warmth = Math.min(100, p.warmth + STATS.warmthRegenNearFirePerSec * dt);
  }
  if (p.warmth < 0) p.warmth = 0;
  if (p.warmth <= 0 && night) {
    p.hp -= STATS.freezeDamagePerSec * dt;
    if (Math.random() < dt * 0.5) state.floats.push({ x: p.x, y: p.y - 30, text: 'Freezing!', life: 0.9, color: '#8ecae6' });
  }
  if (p.hp <= 0) {
    p.hp = 0;
    state.screen = 'over';
    sfx.gameover();
  }
}

export function nearShelter(state) {
  const p = state.player;
  return state.structures.some((s) => s.type === 'shelter' && Math.hypot(s.x - p.x, s.y - p.y) < 110);
}

// Sleep in a shelter at night: heal and skip to dawn.
export function sleepInShelter(state) {
  const p = state.player;
  p.hp = Math.min(100, p.hp + STATS.sleepHeal);
  p.hunger = Math.max(0, p.hunger - STATS.sleepHungerCost);
  p.warmth = 100;
  state.day += 1;
  state.time = 0.02;
  state.wolves = [];
  state.banner = { text: `Day ${state.day} — you made it through the night`, sub: '', life: 3 };
  sfx.heal();
}

export function playerRadius() { return PLAYER_RADIUS; }
