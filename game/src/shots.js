// Emberwild — shots.js
// ?shot= staging: each named scene plays the real rules forward from a
// fresh seeded world for a fixed number of steps with a simple autopilot,
// so the frame is what real play looks like and the same seed always
// gives the same frame. main.js renders once, then sets
// document.title to `shot:<name> ready`.

import { craft } from './craft.js';
import { spawnNightWolves } from './creatures.js';
import { nearestResource, gatherHit } from './gather.js';

// Configure a fresh state for the named scene. Returns the number of
// fixed 1/60s steps to simulate before the frame is taken.
export function applyShot(state, name) {
  const p = state.player;
  const cx = state.world.clearing.x, cy = state.world.clearing.y;
  // A camp at the clearing centre for every scene that needs one.
  const buildCamp = () => {
    p.x = cx; p.y = cy + 40;
    p.face = -Math.PI / 2;
    state.structures.push({ type: 'campfire', x: cx - 60, y: cy + 10, lit: true, hp: 5 });
    state.structures.push({ type: 'shelter', x: cx + 90, y: cy - 30, lit: false, hp: 5 });
    state.stats.built = 2;
  };
  if (name === 'dawn') {
    state.day = 2; state.time = 0.08;
    state.inv = { wood: 12, stone: 8, fiber: 4, berries: 6, rawMeat: 1, cookedMeat: 2, torch: 1, spear: 1, herb: 2, bandage: 1 };
    buildCamp();
    // Ash chops the nearest pine just north of camp.
    const tree = state.world.trees.reduce((a, b) => (Math.hypot(b.x - cx, b.y - (cy - 120)) < Math.hypot(a.x - cx, a.y - (cy - 120)) ? b : a));
    p.x = tree.x; p.y = tree.y + 70;
    p.face = -Math.PI / 2;
    state.shotTarget = { kind: 'tree', obj: tree };
    // One wolf watches from the treeline.
    state.wolves.push({
      x: cx + 420, y: cy - 260, hp: 3, maxHp: 3, state: 'stalk', t: 3,
      biteCd: 0, dir: Math.PI, alpha: false, growled: true,
    });
    state.rabbits.push({ x: cx - 200, y: cy + 160, vx: 0, vy: 0, hp: 1, dir: 0, hop: 0, wanderT: 2 });
    return 150;
  }
  if (name === 'night') {
    state.day = 3; state.time = 0.78;
    state.inv = { wood: 9, stone: 6, fiber: 3, berries: 4, rawMeat: 2, cookedMeat: 1, torch: 1, spear: 1, herb: 1, bandage: 0 };
    p.hp = 82; p.hunger = 45; p.warmth = 70; p.torchLit = true;
    buildCamp();
    p.x = cx; p.y = cy + 60;
    // Two wolves closing in on the firelight.
    state.wolves.push(
      { x: cx - 190, y: cy - 120, hp: 3, maxHp: 3, state: 'circle', t: 2, biteCd: 0, dir: 0.5, alpha: false, growled: true },
      { x: cx + 230, y: cy + 140, hp: 2, maxHp: 3, state: 'lunge', t: 0.5, biteCd: 0, dir: Math.PI, alpha: false, growled: true },
    );
    state.banner = null;
    return 30;
  }
  if (name === 'gather') {
    state.day = 1; state.time = 0.3;
    state.inv = { wood: 8, stone: 5, fiber: 3, berries: 4, rawMeat: 0, cookedMeat: 0, torch: 0, spear: 0, herb: 1, bandage: 0 };
    p.hp = 96; p.hunger = 78; p.warmth = 100;
    // Ash picks berries from a bush at the clearing's edge.
    const bush = state.world.bushes.reduce((a, b) => (Math.hypot(b.x - cx, b.y - cy) < Math.hypot(a.x - cx, a.y - cy) ? b : a));
    p.x = bush.x; p.y = bush.y + 60;
    p.face = -Math.PI / 2;
    state.shotTarget = { kind: 'bush', obj: bush };
    state.rabbits.push({ x: cx + 150, y: cy + 120, vx: 0, vy: 0, hp: 1, dir: 0, hop: 0, wanderT: 2 });
    return 40;
  }
  if (name === 'craft') {
    state.day = 2; state.time = 0.5;
    state.inv = { wood: 11, stone: 7, fiber: 6, berries: 5, rawMeat: 1, cookedMeat: 0, torch: 0, spear: 0, herb: 2, bandage: 0 };
    buildCamp();
    p.x = cx; p.y = cy + 80;
    state.craftOpen = true;
    state.wolves.push({
      x: cx + 480, y: cy - 200, hp: 3, maxHp: 3, state: 'stalk', t: 4,
      biteCd: 0, dir: Math.PI, alpha: false, growled: true,
    });
    state.banner = { text: 'Wolves approach!', sub: 'Stay near the fire — or fight.', life: 3.5 };
    return 10;
  }
  throw new Error(`unknown shot: ${name}`);
}

// Autopilot for staging ticks: walk to the shot target and work it,
// or stand by the fire and face the nearest wolf.
export function autopilotInput(state) {
  const keys = new Set();
  const pressed = new Set();
  const p = state.player;
  const target = state.shotTarget;
  if (target && target.obj) {
    const d = Math.hypot(target.obj.x - p.x, target.obj.y - p.y);
    if (d > 70) {
      const a = Math.atan2(target.obj.y - p.y, target.obj.x - p.x);
      if (Math.cos(a) > 0.3) keys.add('KeyD');
      if (Math.cos(a) < -0.3) keys.add('KeyA');
      if (Math.sin(a) > 0.3) keys.add('KeyS');
      if (Math.sin(a) < -0.3) keys.add('KeyW');
    } else {
      pressed.add('KeyE');
    }
  } else if (state.wolves.length > 0) {
    const w = state.wolves[0];
    p.face = Math.atan2(w.y - p.y, w.x - p.x);
    if (Math.hypot(w.x - p.x, w.y - p.y) < 90) pressed.add('Space');
  }
  return { keys, pressed, mouse: { x: 0, y: 0, clicked: false, down: false } };
}

export { spawnNightWolves, craft, nearestResource, gatherHit };
