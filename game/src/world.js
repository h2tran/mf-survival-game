// Emberwild — world.js
// World generation (seeded) and the day/night cycle: sky colours, sun
// position, darkness, and whether it is night.

import { WORLD_W, WORLD_H, SKY_KEYS } from './config.js';
import { mulberry32, range, pick } from './random.js';

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const world = {
    seed, trees: [], rocks: [], bushes: [], tufts: [], flowers: [],
    grass: [], pond: { x: 1850, y: 1150, r: 170 },
    clearing: { x: 1200, y: 800, r: 260 },
  };
  // Pine forest: dense at the edges, sparse in the central clearing.
  for (let i = 0; i < 150; i++) {
    const x = range(rng, 60, WORLD_W - 60);
    const y = range(rng, 60, WORLD_H - 60);
    const dc = Math.hypot(x - world.clearing.x, y - world.clearing.y);
    if (dc < world.clearing.r && rng() < 0.85) continue;
    if (Math.hypot(x - world.pond.x, y - world.pond.y) < world.pond.r + 40) continue;
    world.trees.push({
      x, y, s: range(rng, 0.8, 1.35), hp: 3, maxHp: 3,
      hue: pick(rng, [0, 1, 2]), sway: rng() * Math.PI * 2,
    });
  }
  for (let i = 0; i < 42; i++) {
    const x = range(rng, 80, WORLD_W - 80);
    const y = range(rng, 80, WORLD_H - 80);
    if (Math.hypot(x - world.pond.x, y - world.pond.y) < world.pond.r + 20) continue;
    world.rocks.push({ x, y, s: range(rng, 0.7, 1.3), hp: 3, maxHp: 3 });
  }
  for (let i = 0; i < 26; i++) {
    const x = range(rng, 100, WORLD_W - 100);
    const y = range(rng, 100, WORLD_H - 100);
    world.bushes.push({ x, y, berries: 3, maxBerries: 3, regrow: 0 });
  }
  for (let i = 0; i < 70; i++) {
    world.tufts.push({ x: range(rng, 60, WORLD_W - 60), y: range(rng, 60, WORLD_H - 60), fiber: 1 });
  }
  for (let i = 0; i < 34; i++) {
    world.flowers.push({
      x: range(rng, 80, WORLD_W - 80), y: range(rng, 80, WORLD_H - 80),
      herb: 1, color: pick(rng, ['#e86a8a', '#f2d16b', '#b388eb', '#ffffff']),
    });
  }
  for (let i = 0; i < 260; i++) {
    world.grass.push({
      x: range(rng, 40, WORLD_W - 40), y: range(rng, 40, WORLD_H - 40),
      s: range(rng, 0.6, 1.4), ph: rng() * Math.PI * 2,
    });
  }
  return world;
}

// --- Day / night ---------------------------------------------------------
// t in [0,1): 0 dawn, 0.25 noon, 0.5 dusk, 0.75 midnight.
export function isNight(t) { return t > 0.55 && t < 0.97; }
export function isDusk(t) { return t >= 0.45 && t <= 0.58; }
export function dayPart(t) {
  if (t < 0.12) return 'Dawn';
  if (t < 0.42) return 'Day';
  if (t < 0.58) return 'Dusk';
  return 'Night';
}

function hexLerp(a, b, k) {
  const pa = [1, 3, 5].map((i) => parseInt(a.substr(i, 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.substr(i, 2), 16));
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * k));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

export function skyColors(t) {
  let i = 0;
  while (i < SKY_KEYS.length - 2 && SKY_KEYS[i + 1].t <= t) i++;
  const a = SKY_KEYS[i], b = SKY_KEYS[i + 1];
  const k = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t || 1)));
  return {
    top: hexLerp(a.top, b.top, k),
    mid: hexLerp(a.mid, b.mid, k),
    ground: hexLerp(a.ground, b.ground, k),
  };
}

// 0 in full daylight, ~0.62 at deep night.
export function darkness(t) {
  if (t < 0.5) return 0;
  if (t < 0.62) return ((t - 0.5) / 0.12) * 0.45;
  if (t < 0.9) return 0.45 + Math.sin((t - 0.62) / 0.28 * Math.PI) * 0.17;
  return Math.max(0, 0.45 * (1 - (t - 0.9) / 0.1));
}

// Sun/moon position on the HUD dial: angle around a circle.
export function dialAngle(t) { return -Math.PI / 2 + t * Math.PI * 2; }
