// Emberwild — main.js
// Game loop, screens and state wiring. Creates the world from a seed,
// runs the update/render loop, and handles ?shot= staging for
// screenshots (render once from a fresh seeded world, then set the
// document title so a headless run can verify the scene).

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, DAY_LENGTH, WIN_DAY, PLAYER_SPEED, PLAYER_RUN_SPEED, STATS } from './config.js';
import { mulberry32 } from './random.js';
import { createInput, wasPressed, isDown, moveVector, endFrame } from './input.js';
import { createWorld, isNight, isDusk } from './world.js';
import { nearestResource, gatherHit, updateRegrow } from './gather.js';
import { emptyInventory, craft, eatFood, useBandage, nearLitFire } from './craft.js';
import { spawnRabbits, spawnNightWolves, updateWolves, updateRabbits } from './creatures.js';
import { playerAttack, updateSurvival, sleepInShelter, nearShelter } from './combat.js';
import { ensureAudio, sfx, crackleTick } from './audio.js';
import { drawGame } from './render.js';
import { applyShot, autopilotInput } from './shots.js';

export function createState(seed) {
  const rng = mulberry32(seed);
  const world = createWorld(seed);
  const state = {
    seed, rng, world,
    player: {
      x: world.clearing.x, y: world.clearing.y + 40, vx: 0, vy: 0,
      face: -Math.PI / 2, hp: 100, hunger: 100, warmth: 100,
      attackCd: 0, attackAnim: 0, invuln: 0, workTimer: 0, working: false,
      torchLit: false, running: false,
    },
    inv: emptyInventory(),
    structures: [], wolves: [], rabbits: [], particles: [], floats: [],
    day: 1, time: 0.05, screen: 'title',
    camera: { x: 0, y: 0 },
    shake: 0, damageFlash: 0, selected: 0, craftOpen: false,
    banner: null, toast: null, toastT: 0, nightSpawned: false,
    stats: { woodGathered: 0, stoneGathered: 0, built: 0, wolvesDriven: 0, spearsMade: 0 },
    startButton: null, craftButtons: [], shotTarget: null,
  };
  spawnRabbits(state, 7);
  return state;
}

function clampCamera(state) {
  const p = state.player;
  state.camera.x = Math.min(WORLD_W - VIEW_W, Math.max(0, p.x - VIEW_W / 2));
  state.camera.y = Math.min(WORLD_H - VIEW_H, Math.max(0, p.y - VIEW_H / 2));
}

function showToast(state, text) {
  state.toast = text;
  state.toastT = 2.5;
}

function update(state, input, dt) {
  const p = state.player;
  // Timers.
  p.attackCd = Math.max(0, p.attackCd - dt);
  p.attackAnim = Math.max(0, p.attackAnim - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  p.workTimer = Math.max(0, p.workTimer - dt);
  p.working = p.workTimer > 0;
  state.shake = Math.max(0, state.shake - dt * 30);
  state.damageFlash = Math.max(0, state.damageFlash - dt);
  if (state.banner) state.banner.life -= dt;
  if (state.toastT > 0) { state.toastT -= dt; if (state.toastT <= 0) state.toast = null; }
  for (const pt of state.particles) { pt.x += (pt.vx || 0) * dt; pt.y += (pt.vy || 0) * dt; pt.life -= dt; }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  for (const f of state.floats) { f.y -= 26 * dt; f.life -= dt; }
  state.floats = state.floats.filter((f) => f.life > 0);

  if (state.screen !== 'play') return;

  // Clock.
  state.time += dt / DAY_LENGTH;
  if (state.time >= 1) {
    state.time -= 1;
    state.day += 1;
    state.nightSpawned = false;
    if (state.day >= WIN_DAY) {
      state.screen = 'win';
      sfx.victory();
      return;
    }
  }
  if (isDusk(state.time) && !state.nightSpawned) {
    state.nightSpawned = true;
    spawnNightWolves(state);
  }
  if ((state.inv.torch || 0) > 0 && isNight(state.time)) p.torchLit = true;
  if (!isNight(state.time)) p.torchLit = false;

  // Movement.
  const mv = moveVector(input);
  const running = (isDown(input, 'ShiftLeft') || isDown(input, 'ShiftRight')) && (mv.x !== 0 || mv.y !== 0);
  state.running = running;
  const speed = running ? PLAYER_RUN_SPEED : PLAYER_SPEED;
  p.vx = mv.x * speed;
  p.vy = mv.y * speed;
  p.x = Math.min(WORLD_W - 40, Math.max(40, p.x + p.vx * dt));
  p.y = Math.min(WORLD_H - 40, Math.max(40, p.y + p.vy * dt));
  if (mv.x !== 0 || mv.y !== 0) p.face = Math.atan2(mv.y, mv.x);
  clampCamera(state);

  // Actions.
  if (wasPressed(input, 'KeyE')) {
    const shelter = state.structures.find((s) => s.type === 'shelter' && Math.hypot(s.x - p.x, s.y - p.y) < 110);
    if (shelter && isNight(state.time)) {
      sleepInShelter(state);
      showToast(state, `Day ${state.day} — you slept through the night.`);
    } else if (p.workTimer <= 0) {
      // Staged scenes (?shot=) work their assigned target, so the frame
      // shows the intended action even when another resource is nearer.
      const staged = state.shotTarget
        && Math.hypot(state.shotTarget.obj.x - p.x, state.shotTarget.obj.y - p.y) < 110
        ? state.shotTarget : null;
      const res = staged || nearestResource(state, 110);
      if (res) gatherHit(state, res);
    }
  }
  if (wasPressed(input, 'Space')) playerAttack(state);
  if (wasPressed(input, 'KeyQ')) {
    const msg = craft(state, 'campfire');
    if (msg) showToast(state, msg);
  }
  if (wasPressed(input, 'KeyC')) {
    state.craftOpen = !state.craftOpen;
    sfx.click();
  }
  if (wasPressed(input, 'KeyF')) showToast(state, eatFood(state));
  if (wasPressed(input, 'KeyB')) showToast(state, useBandage(state));
  if (wasPressed(input, 'Escape')) {
    if (state.craftOpen) state.craftOpen = false;
    else state.screen = 'pause';
  }
  for (let i = 0; i < 8; i++) {
    if (wasPressed(input, `Digit${i + 1}`)) state.selected = i;
  }
  // Craft panel mouse clicks.
  if (state.craftOpen && input.mouse.clicked) {
    for (const b of state.craftButtons) {
      if (input.mouse.x >= b.x && input.mouse.x <= b.x + b.w && input.mouse.y >= b.y && input.mouse.y <= b.y + b.h) {
        const msg = craft(state, b.id);
        if (msg) showToast(state, msg);
        break;
      }
    }
  }

  updateWolves(state, dt);
  updateRabbits(state, dt);
  updateRegrow(state, dt);
  updateSurvival(state, dt, isNight(state.time));
  crackleTick(nearLitFire(state));
}

function resetGame(state) {
  const fresh = createState((Math.random() * 1e9) | 0);
  Object.assign(state, fresh, { screen: 'play' });
}

function init() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const shotName = params.get('shot');
  const seed = parseInt(params.get('seed') || '1', 10) || 1;
  const state = createState(seed);
  clampCamera(state);

  if (shotName) {
    // Staging mode: play the real rules forward, render once, report.
    try {
      const steps = applyShot(state, shotName);
      state.screen = 'play';
      clampCamera(state);
      for (let i = 0; i < steps; i++) {
        const fake = autopilotInput(state);
        update(state, fake, 1 / 60);
      }
      clampCamera(state);
      drawGame(ctx, state, 0);
      document.title = `shot:${shotName} ready`;
    } catch (err) {
      document.title = `shot:${shotName} error: ${err.message}`;
    }
    return;
  }

  const input = createInput();
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ensureAudio();
    if (state.screen === 'title') {
      if (wasPressed(input, 'Enter')) { state.screen = 'play'; sfx.click(); }
      if (input.mouse.clicked && state.startButton) {
        const b = state.startButton, m = input.mouse;
        if (m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h) {
          state.screen = 'play'; sfx.click();
        }
      }
      clampCamera(state);
    } else if (state.screen === 'pause') {
      if (wasPressed(input, 'Escape')) state.screen = 'play';
    } else if (state.screen === 'over' || state.screen === 'win') {
      if (wasPressed(input, 'KeyR')) resetGame(state);
    } else {
      update(state, input, dt);
    }
    drawGame(ctx, state, now);
    endFrame(input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

init();
