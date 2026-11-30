// Emberwild — creatures.js
// Wolf and rabbit AI. Wolves spawn at dusk in packs that grow each
// night (night 5 brings an alpha); they stalk, circle, lunge and bite.
// Rabbits wander and flee, and drop raw meat when hunted.

import { WOLF, RABBIT, WORLD_W, WORLD_H } from './config.js';
import { sfx } from './audio.js';

export function spawnRabbits(state, n) {
  for (let i = 0; i < n; i++) {
    state.rabbits.push({
      x: 300 + state.rng() * (WORLD_W - 600),
      y: 300 + state.rng() * (WORLD_H - 600),
      vx: 0, vy: 0, hp: RABBIT.hp, dir: 0, hop: 0, wanderT: state.rng() * 3,
    });
  }
}

// How many wolves tonight: one per night, plus an alpha on night 5.
export function wolvesForNight(day) {
  return { count: Math.min(day, 4), alpha: day >= 5 };
}

export function spawnNightWolves(state) {
  const { count, alpha } = wolvesForNight(state.day);
  const p = state.player;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + state.rng();
    const d = 620 + state.rng() * 160;
    state.wolves.push({
      x: Math.min(WORLD_W - 60, Math.max(60, p.x + Math.cos(a) * d)),
      y: Math.min(WORLD_H - 60, Math.max(60, p.y + Math.sin(a) * d)),
      hp: WOLF.hp, maxHp: WOLF.hp, state: 'stalk', t: 1 + state.rng() * 2,
      biteCd: 0, dir: 0, alpha: false, growled: false,
    });
  }
  if (alpha) {
    state.wolves.push({
      x: Math.min(WORLD_W - 60, Math.max(60, p.x + 700)),
      y: Math.min(WORLD_H - 60, Math.max(60, p.y - 300)),
      hp: WOLF.alphaHp, maxHp: WOLF.alphaHp, state: 'stalk', t: 2,
      biteCd: 0, dir: 0, alpha: true, growled: false,
    });
  }
  state.banner = { text: 'Wolves approach!', sub: 'Stay near the fire — or fight.', life: 3.5 };
  sfx.growl();
}

function moveToward(e, tx, ty, speed, dt) {
  const d = Math.hypot(tx - e.x, ty - e.y) || 1;
  e.x += ((tx - e.x) / d) * speed * dt;
  e.y += ((ty - e.y) / d) * speed * dt;
  e.dir = Math.atan2(ty - e.y, tx - e.x);
}

export function updateWolves(state, dt) {
  const p = state.player;
  const nearFire = state.structures.some(
    (s) => s.type === 'campfire' && s.lit && Math.hypot(s.x - p.x, s.y - p.y) < 170,
  );
  for (const w of state.wolves) {
    w.biteCd -= dt;
    w.t -= dt;
    const d = Math.hypot(p.x - w.x, p.y - w.y);
    if (!w.growled && d < 380) { w.growled = true; sfx.growl(); }
    if (w.state === 'stalk') {
      moveToward(w, p.x, p.y, WOLF.speed * 0.55, dt);
      if (d < WOLF.lungeRange + 40 || w.t <= 0) { w.state = 'circle'; w.t = 1.2 + state.rng() * 1.2; }
    } else if (w.state === 'circle') {
      const a = Math.atan2(w.y - p.y, w.x - p.x) + dt * 1.1;
      const r = 150;
      w.x = p.x + Math.cos(a) * r;
      w.y = p.y + Math.sin(a) * r;
      w.dir = Math.atan2(p.y - w.y, p.x - w.x);
      if (w.t <= 0) { w.state = 'lunge'; w.t = 0.7; }
    } else if (w.state === 'lunge') {
      moveToward(w, p.x, p.y, WOLF.lungeSpeed, dt);
      if (d < 34) {
        if (w.biteCd <= 0) {
          w.biteCd = WOLF.biteCooldown;
          hurtPlayer(state, w.alpha ? WOLF.alphaDamage : WOLF.biteDamage, 'wolf');
        }
        w.state = 'circle';
        w.t = 1.5 + state.rng();
      } else if (w.t <= 0) { w.state = 'stalk'; w.t = 2; }
    }
    // Wolves keep their distance from a lit campfire.
    if (nearFire) {
      const f = state.structures.find((s) => s.type === 'campfire' && s.lit);
      if (f && Math.hypot(w.x - f.x, w.y - f.y) < 130) {
        const a = Math.atan2(w.y - f.y, w.x - f.x);
        w.x = f.x + Math.cos(a) * 130;
        w.y = f.y + Math.sin(a) * 130;
      }
    }
    w.x = Math.min(WORLD_W - 40, Math.max(40, w.x));
    w.y = Math.min(WORLD_H - 40, Math.max(40, w.y));
  }
  // Dead wolves drop meat.
  const dead = state.wolves.filter((w) => w.hp <= 0);
  for (const w of dead) {
    state.inv.rawMeat += 1;
    state.stats.wolvesDriven += 1;
    state.floats.push({ x: w.x, y: w.y - 20, text: '+1 Raw Meat', life: 1.2, color: '#ffb3a0' });
    sfx.wolfDie();
  }
  state.wolves = state.wolves.filter((w) => w.hp > 0);
}

export function updateRabbits(state, dt) {
  const p = state.player;
  for (const r of state.rabbits) {
    r.wanderT -= dt;
    r.hop -= dt;
    const dp = Math.hypot(p.x - r.x, p.y - r.y);
    const dw = state.wolves.reduce((m, w) => Math.min(m, Math.hypot(w.x - r.x, w.y - r.y)), 9999);
    if (dp < RABBIT.fleeRange || dw < 140) {
      const fx = dp < dw ? p : state.wolves[0];
      const a = Math.atan2(r.y - fx.y, r.x - fx.x);
      r.x += Math.cos(a) * RABBIT.speed * dt;
      r.y += Math.sin(a) * RABBIT.speed * dt;
      r.dir = a;
      if (r.hop <= 0) r.hop = 0.18;
    } else if (r.wanderT <= 0) {
      r.wanderT = 2 + state.rng() * 3;
      r.dir = state.rng() * Math.PI * 2;
      r.x += Math.cos(r.dir) * 20;
      r.y += Math.sin(r.dir) * 20;
    }
    r.x = Math.min(WORLD_W - 40, Math.max(40, r.x));
    r.y = Math.min(WORLD_H - 40, Math.max(40, r.y));
  }
  state.rabbits = state.rabbits.filter((r) => r.hp > 0);
}

export function hurtPlayer(state, dmg, source) {
  const p = state.player;
  if (p.invuln > 0) return;
  p.hp -= dmg;
  p.invuln = 0.6;
  state.shake = 10;
  state.damageFlash = 0.45;
  state.floats.push({ x: p.x, y: p.y - 34, text: `-${dmg}`, life: 0.9, color: '#ff6b5e' });
  sfx.hurt();
}
