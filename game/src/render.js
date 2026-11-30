// Emberwild — render.js
// All canvas drawing: the world (ground, pond, trees, rocks, bushes),
// entities (Ash, wolves, rabbits), structures, night lighting, and the
// HUD (health / hunger / warmth bars, day dial, hotbar, objectives,
// craft panel, banners and prompts). One art style throughout.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, HOTBAR, ITEM_NAMES, RECIPES, OBJECTIVES } from './config.js';
import { skyColors, darkness, dialAngle, dayPart, isNight } from './world.js';
import { nearestResource, resourceLabel } from './gather.js';
import { recipeAvailable, nearLitFire } from './craft.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawGame(ctx, state, tNow) {
  const sky = skyColors(state.time);
  ctx.fillStyle = sky.ground;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const cam = state.camera;
  const shx = (Math.random() - 0.5) * (state.shake || 0);
  const shy = (Math.random() - 0.5) * (state.shake || 0);
  ctx.save();
  ctx.translate(-cam.x + shx, -cam.y + shy);

  drawGround(ctx, state, sky);
  drawPond(ctx, state);
  drawTuftsAndFlowers(ctx, state);
  drawBushes(ctx, state);
  drawRocks(ctx, state);

  // Y-sorted drawables: trees, structures, rabbits, wolves, player.
  const drawables = [];
  for (const tr of state.world.trees) if (tr.hp > 0) drawables.push({ y: tr.y, f: () => drawTree(ctx, tr, tNow) });
  for (const s of state.structures) drawables.push({ y: s.y, f: () => drawStructure(ctx, s, tNow) });
  for (const r of state.rabbits) drawables.push({ y: r.y, f: () => drawRabbit(ctx, r, tNow) });
  for (const w of state.wolves) drawables.push({ y: w.y, f: () => drawWolf(ctx, w, tNow) });
  drawables.push({ y: state.player.y, f: () => drawPlayer(ctx, state, tNow) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.f();

  drawParticles(ctx, state);
  drawFloats(ctx, state);
  ctx.restore();

  drawLighting(ctx, state);
  // Stars at night, fixed on the sky (screen space, deterministic).
  if (darkness(state.time) > 0.2) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 70; i++) {
      const sx = ((i * 373) % 1280);
      const sy = ((i * 911) % 420);
      const r = 0.8 + (i % 3) * 0.5;
      ctx.globalAlpha = 0.35 + ((i * 7) % 10) / 16;
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  drawHUD(ctx, state);
  if (state.banner && state.banner.life > 0) drawBanner(ctx, state);
  if (state.craftOpen) drawCraftPanel(ctx, state);
  if (state.screen === 'title') drawTitle(ctx, state);
  if (state.screen === 'pause') drawPause(ctx);
  if (state.screen === 'over') drawGameOver(ctx, state);
  if (state.screen === 'win') drawVictory(ctx, state);
  if (state.damageFlash > 0) {
    ctx.fillStyle = `rgba(200,30,20,${state.damageFlash * 0.35})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function drawGround(ctx, state, sky) {
  const cam = state.camera;
  // Soft ground gradient + mottled patches.
  const g = ctx.createLinearGradient(0, cam.y, 0, cam.y + VIEW_H);
  g.addColorStop(0, sky.ground);
  g.addColorStop(1, '#5d7a42');
  ctx.fillStyle = g;
  ctx.fillRect(cam.x - 20, cam.y - 20, VIEW_W + 40, VIEW_H + 40);
  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  for (let i = 0; i < 40; i++) {
    const x = ((i * 173) % WORLD_W) - 40;
    const y = ((i * 311) % WORLD_H) - 40;
    ctx.beginPath(); ctx.ellipse(x, y, 60 + (i % 5) * 14, 34 + (i % 3) * 10, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Grass tufts.
  ctx.strokeStyle = 'rgba(30,60,25,0.55)';
  ctx.lineWidth = 2;
  for (const gr of state.world.grass) {
    if (gr.x < cam.x - 20 || gr.x > cam.x + VIEW_W + 20 || gr.y < cam.y - 20 || gr.y > cam.y + VIEW_H + 20) continue;
    const sway = Math.sin(gr.ph + state.time * 20) * 2;
    ctx.beginPath();
    ctx.moveTo(gr.x, gr.y);
    ctx.lineTo(gr.x - 3 + sway, gr.y - 9 * gr.s);
    ctx.moveTo(gr.x, gr.y);
    ctx.lineTo(gr.x + 3 + sway, gr.y - 10 * gr.s);
    ctx.stroke();
  }
}

function drawPond(ctx, state) {
  const p = state.world.pond;
  ctx.fillStyle = '#4d8fb5';
  ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.ellipse(p.x - 30, p.y - 18, p.r * 0.55, p.r * 0.3, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7a9a52';
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r + 4, p.r * 0.72 + 4, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'italic 15px Georgia';
  ctx.fillText('Stillwater Pond', p.x - 62, p.y + 4);
}

function drawTuftsAndFlowers(ctx, state) {
  for (const t of state.world.tufts) {
    if (t.fiber <= 0) continue;
    ctx.strokeStyle = '#c9a86a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(t.x, t.y); ctx.lineTo(t.x - 4, t.y - 14);
    ctx.moveTo(t.x, t.y); ctx.lineTo(t.x, t.y - 16);
    ctx.moveTo(t.x, t.y); ctx.lineTo(t.x + 4, t.y - 14);
    ctx.stroke();
  }
  for (const f of state.world.flowers) {
    if (f.herb <= 0) continue;
    ctx.fillStyle = f.color;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * 5, f.y + Math.sin(a) * 5, 3.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#f2d16b';
    ctx.beginPath(); ctx.arc(f.x, f.y, 3, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBushes(ctx, state) {
  for (const b of state.world.bushes) {
    ctx.fillStyle = '#3f7a34';
    ctx.beginPath(); ctx.arc(b.x - 12, b.y, 16, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(b.x + 12, b.y, 16, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(b.x, b.y - 10, 18, 0, Math.PI * 2); ctx.fill();
    if (b.berries > 0) {
      ctx.fillStyle = '#c0392b';
      for (let i = 0; i < b.berries; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.5;
        ctx.beginPath(); ctx.arc(b.x + Math.cos(a) * 12, b.y - 6 + Math.sin(a) * 8, 4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

function drawRocks(ctx, state) {
  for (const r of state.world.rocks) {
    if (r.hp <= 0) continue;
    ctx.fillStyle = '#8d9299';
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 26 * r.s, 18 * r.s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a9adb3';
    ctx.beginPath();
    ctx.ellipse(r.x - 5 * r.s, r.y - 6 * r.s, 14 * r.s, 9 * r.s, 0, 0, Math.PI * 2);
    ctx.fill();
    if (r.hp < r.maxHp) drawHpPips(ctx, r.x, r.y - 26 * r.s, r.hp, r.maxHp);
  }
}

function drawHpPips(ctx, x, y, hp, max) {
  for (let i = 0; i < max; i++) {
    ctx.fillStyle = i < hp ? '#ffd27a' : 'rgba(0,0,0,0.35)';
    ctx.fillRect(x - 12 + i * 9, y, 7, 5);
  }
}

function drawTree(ctx, tr, tNow) {
  const sway = Math.sin(tNow / 900 + tr.sway) * 2;
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(tr.x - 5, tr.y - 10, 10, 26);
  const greens = ['#2e6b34', '#357a3a', '#2a5d2e'];
  ctx.fillStyle = greens[tr.hue];
  for (let i = 0; i < 3; i++) {
    const w = (44 - i * 11) * tr.s;
    const y = tr.y - 14 - i * 24 * tr.s;
    ctx.beginPath();
    ctx.moveTo(tr.x - w / 2 + sway * (i + 1) * 0.3, y);
    ctx.lineTo(tr.x + sway * (i + 1) * 0.3, y - 34 * tr.s);
    ctx.lineTo(tr.x + w / 2 + sway * (i + 1) * 0.3, y);
    ctx.closePath(); ctx.fill();
  }
  if (tr.hp < tr.maxHp) drawHpPips(ctx, tr.x, tr.y - 108 * tr.s, tr.hp, tr.maxHp);
}

function drawStructure(ctx, s, tNow) {
  if (s.type === 'campfire') {
    ctx.fillStyle = '#7a7d84';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(s.x + Math.cos(a) * 16, s.y + Math.sin(a) * 8, 7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(s.x - 14, s.y - 4); ctx.lineTo(s.x + 14, s.y + 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s.x + 14, s.y - 4); ctx.lineTo(s.x - 14, s.y + 2); ctx.stroke();
    if (s.lit) {
      const fl = Math.sin(tNow / 90) * 4;
      ctx.fillStyle = '#ff7b2f';
      ctx.beginPath();
      ctx.moveTo(s.x - 12, s.y - 2);
      ctx.quadraticCurveTo(s.x - 6, s.y - 30 - fl, s.x, s.y - 16);
      ctx.quadraticCurveTo(s.x + 6, s.y - 30 - fl, s.x + 12, s.y - 2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd27a';
      ctx.beginPath();
      ctx.moveTo(s.x - 6, s.y - 2);
      ctx.quadraticCurveTo(s.x, s.y - 18 - fl, s.x + 6, s.y - 2);
      ctx.closePath(); ctx.fill();
    }
  } else {
    // Shelter: a lean-to of poles and hide.
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(s.x - 34, s.y + 10); ctx.lineTo(s.x, s.y - 44); ctx.lineTo(s.x + 34, s.y + 10); ctx.stroke();
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath();
    ctx.moveTo(s.x - 38, s.y + 12);
    ctx.lineTo(s.x, s.y - 46);
    ctx.lineTo(s.x + 38, s.y + 12);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a06a35';
    ctx.beginPath();
    ctx.moveTo(s.x - 26, s.y + 10);
    ctx.lineTo(s.x, s.y - 30);
    ctx.lineTo(s.x + 26, s.y + 10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(s.x, s.y + 8, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawRabbit(ctx, r, tNow) {
  const hop = r.hop > 0 ? -Math.sin((r.hop / 0.18) * Math.PI) * 8 : 0;
  ctx.fillStyle = '#d8cbb8';
  ctx.beginPath(); ctx.ellipse(r.x, r.y + hop, 13, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(r.x + 11, r.y - 4 + hop, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d8cbb8';
  ctx.beginPath(); ctx.ellipse(r.x + 8, r.y - 14 + hop, 2.5, 7, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(r.x + 13, r.y - 14 + hop, 2.5, 7, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(r.x + 13, r.y - 5 + hop, 1.6, 0, Math.PI * 2); ctx.fill();
}

function drawWolf(ctx, w, tNow) {
  const dark = isNight(0.7) ? 0 : 0;
  void dark;
  const bob = Math.sin(tNow / 160 + w.x) * 1.5;
  ctx.save();
  ctx.translate(w.x, w.y + bob);
  ctx.rotate(w.dir);
  const fur = w.alpha ? '#3a3f4a' : '#5a5f6a';
  ctx.fillStyle = fur;
  ctx.beginPath(); ctx.ellipse(0, 0, 26, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(24, -2, 11, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(18, -10); ctx.lineTo(22, -20); ctx.lineTo(27, -10); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(28, -10); ctx.lineTo(32, -20); ctx.lineTo(36, -10); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(34, -4); ctx.lineTo(46, 0); ctx.lineTo(34, 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a8f9a';
  ctx.beginPath(); ctx.ellipse(-22, 0, 12, 7, 0.5, 0, Math.PI * 2); ctx.fill();
  if (w.alpha) {
    ctx.fillStyle = '#c0392b';
    ctx.beginPath(); ctx.moveTo(-6, -10); ctx.lineTo(0, -18); ctx.lineTo(6, -10); ctx.closePath(); ctx.fill();
  }
  // Red eyes — visible in the dark.
  ctx.fillStyle = '#ff2e1f';
  ctx.beginPath(); ctx.arc(26, -6, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(26, 2, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (w.hp < w.maxHp) drawHpPips(ctx, w.x, w.y - 30, w.hp, w.maxHp);
}

function drawPlayer(ctx, state, tNow) {
  const p = state.player;
  const blink = p.invuln > 0 && Math.floor(tNow / 90) % 2 === 0;
  if (blink) return;
  const walk = (Math.abs(p.vx) + Math.abs(p.vy)) > 10 ? Math.sin(tNow / 110) * 3 : 0;
  ctx.save();
  ctx.translate(p.x, p.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 12, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak (teal) + hood.
  ctx.fillStyle = '#1f7a6d';
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.quadraticCurveTo(14, -10, 13, 12);
  ctx.lineTo(-13, 12);
  ctx.quadraticCurveTo(-14, -10, 0, -26);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#17635a';
  ctx.beginPath(); ctx.arc(0, -16, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath(); ctx.arc(0, -15, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1f7a6d';
  ctx.beginPath(); ctx.arc(0, -19, 7, Math.PI, 0); ctx.fill();
  // Satchel.
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(-16, -4, 7, 9);
  // Spear in hand when owned; swing anim on attack.
  const swing = p.attackAnim > 0 ? Math.sin((0.25 - p.attackAnim) / 0.25 * Math.PI) * -0.9 : 0;
  const reach = (state.inv.spear || 0) > 0;
  ctx.save();
  ctx.rotate(p.face + swing + Math.PI / 2);
  if (reach) {
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, -34); ctx.stroke();
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath(); ctx.moveTo(0, -46); ctx.lineTo(-5, -32); ctx.lineTo(5, -32); ctx.closePath(); ctx.fill();
  } else if ((state.inv.torch || 0) > 0 && p.torchLit) {
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, -14); ctx.stroke();
    ctx.fillStyle = '#ff9b2f';
    ctx.beginPath(); ctx.arc(0, -18, 6 + Math.sin(tNow / 90) * 1.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // Working (gather) bob.
  if (p.working) ctx.translate(0, walk * 0.5);
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life * 2);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

function drawFloats(ctx, state) {
  ctx.font = 'bold 15px Georgia';
  ctx.textAlign = 'center';
  for (const f of state.floats) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawLighting(ctx, state) {
  const d = darkness(state.time);
  if (d <= 0.01 && !state.structures.some((s) => s.type === 'campfire' && s.lit)) {
    // Still draw a soft vignette in daylight.
  }
  if (d <= 0.01) return;
  const cam = state.camera;
  const px = state.player.x - cam.x;
  const py = state.player.y - cam.y;
  const overlay = document.createElement('canvas');
  overlay.width = VIEW_W; overlay.height = VIEW_H;
  const octx = overlay.getContext('2d');
  octx.fillStyle = `rgba(8,12,38,${d})`;
  octx.fillRect(0, 0, VIEW_W, VIEW_H);
  octx.globalCompositeOperation = 'destination-out';
  const cut = (x, y, r) => {
    const g = octx.createRadialGradient(x, y, 10, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    octx.fillStyle = g;
    octx.beginPath(); octx.arc(x, y, r, 0, Math.PI * 2); octx.fill();
  };
  cut(px, py, 150);
  if (state.inv.torch > 0 && state.player.torchLit) cut(px, py, 260);
  for (const s of state.structures) {
    if (s.type === 'campfire' && s.lit) cut(s.x - cam.x, s.y - cam.y, 280);
  }
  ctx.drawImage(overlay, 0, 0);
  // Warm tint around fires.
  for (const s of state.structures) {
    if (s.type !== 'campfire' || !s.lit) continue;
    const x = s.x - cam.x, y = s.y - cam.y;
    const g = ctx.createRadialGradient(x, y, 10, x, y, 240);
    g.addColorStop(0, 'rgba(255,150,50,0.22)');
    g.addColorStop(1, 'rgba(255,150,50,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, 240, 0, Math.PI * 2); ctx.fill();
  }
}

function bar(ctx, x, y, w, h, frac, color, label, value) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 6, y - 6, w + 66, h + 12, 8); ctx.fill();
  ctx.fillStyle = '#222';
  roundRect(ctx, x, y, w, h, 5); ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x, y, Math.max(0, w * frac), h, 5); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px Georgia';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + w + 8, y + h - 2);
  ctx.fillText(String(Math.ceil(value)), x + w + 34, y + h - 2);
}

function drawHUD(ctx, state) {
  const p = state.player;
  // Top-left stat bars.
  bar(ctx, 16, 16, 180, 16, p.hp / 100, '#d94f3d', '♥', p.hp);
  bar(ctx, 16, 46, 180, 16, p.hunger / 100, '#e8a13c', '🍖', p.hunger);
  bar(ctx, 16, 76, 180, 16, p.warmth / 100, '#4fa8d8', '🔥', p.warmth);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px Georgia';
  ctx.fillText('Ash — the forager', 16, 116);

  // Top-centre day + sun/moon dial.
  const cx = VIEW_W / 2, cy = 40;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, cx - 110, 12, 220, 56, 10); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px Georgia';
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${state.day} — ${dayPart(state.time)}`, cx, 34);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, 52, 9, 0, Math.PI * 2); ctx.stroke();
  const a = dialAngle(state.time);
  const sx = cx + Math.cos(a) * 9, sy = 52 + Math.sin(a) * 9;
  ctx.fillStyle = isNight(state.time) ? '#e8e4c8' : '#ffd94d';
  ctx.beginPath(); ctx.arc(sx, sy, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.textAlign = 'left';

  // Right-side objectives.
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, VIEW_W - 268, 12, 252, 118, 10); ctx.fill();
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 14px Georgia';
  ctx.fillText('Survive the Emberwild', VIEW_W - 254, 34);
  ctx.fillStyle = '#fff';
  ctx.font = '13px Georgia';
  let oy = 54;
  let shown = 0;
  for (const o of OBJECTIVES) {
    const done = o.check(state) >= o.target;
    if (done && shown >= 2) continue;
    ctx.fillStyle = done ? '#8fd694' : '#fff';
    ctx.fillText(`${done ? '✓' : '○'} ${o.text} ${o.check(state)}/${o.target}`, VIEW_W - 254, oy);
    oy += 18;
    shown++;
    if (shown >= 3) break;
  }
  ctx.fillStyle = '#cfe3ff';
  ctx.font = 'italic 12px Georgia';
  const hint = currentHint(state);
  if (hint) ctx.fillText(hint, VIEW_W - 254, oy + 4);

  // Bottom hotbar.
  const slotW = 64, gap = 8;
  const totalW = HOTBAR.length * slotW + (HOTBAR.length - 1) * gap;
  let hx = (VIEW_W - totalW) / 2;
  const hy = VIEW_H - 66;
  ctx.font = 'bold 13px Georgia';
  for (let i = 0; i < HOTBAR.length; i++) {
    const item = HOTBAR[i];
    const sel = state.selected === i;
    ctx.fillStyle = sel ? 'rgba(255,210,122,0.9)' : 'rgba(0,0,0,0.6)';
    roundRect(ctx, hx, hy, slotW, 52, 8); ctx.fill();
    ctx.strokeStyle = sel ? '#ffd27a' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = sel ? 3 : 1;
    roundRect(ctx, hx, hy, slotW, 52, 8); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = '22px serif';
    ctx.fillText(itemIcon(item), hx + slotW / 2, hy + 26);
    ctx.font = '11px Georgia';
    ctx.fillText(ITEM_NAMES[item], hx + slotW / 2, hy + 42);
    const count = state.inv[item] || 0;
    if (count > 0) {
      ctx.fillStyle = '#ffd27a';
      ctx.font = 'bold 13px Georgia';
      ctx.textAlign = 'right';
      ctx.fillText(String(count), hx + slotW - 6, hy + 14);
      ctx.textAlign = 'center';
    }
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '10px Georgia';
    ctx.textAlign = 'left';
    ctx.fillText(String(i + 1), hx + 5, hy + 12);
    hx += slotW + gap;
  }
  ctx.textAlign = 'left';

  // Contextual prompt above the hotbar.
  const res = nearestResource(state, 110);
  const label = resourceLabel(res);
  const shelter = state.structures.find((s) => s.type === 'shelter' && Math.hypot(s.x - p.x, s.y - p.y) < 110);
  let prompt = label;
  if (shelter && isNight(state.time)) prompt = 'Sleep in the shelter — E (skip to dawn, heal)';
  else if (state.wolves.length > 0) prompt = 'Wolves! Space to attack — stay near the fire';
  if (prompt) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    const w = ctx.measureText(prompt).width + 24;
    roundRect(ctx, (VIEW_W - w) / 2, VIEW_H - 104, w, 26, 8); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px Georgia';
    ctx.textAlign = 'center';
    ctx.fillText(prompt, VIEW_W / 2, VIEW_H - 86);
    ctx.textAlign = 'left';
  }
  // Toast message.
  if (state.toast) {
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    const w = ctx.measureText(state.toast).width + 24;
    roundRect(ctx, (VIEW_W - w) / 2, 84, w, 26, 8); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 14px Georgia';
    ctx.textAlign = 'center';
    ctx.fillText(state.toast, VIEW_W / 2, 102);
    ctx.textAlign = 'left';
  }
  // Controls footnote.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '12px Georgia';
  ctx.fillText('WASD move · Shift run · E gather · Space attack · Q campfire · C craft · F eat · Esc pause', 16, VIEW_H - 12);
}

function itemIcon(item) {
  return {
    wood: '🪵', stone: '🪨', fiber: '🌾', berries: '🫐',
    rawMeat: '🥩', cookedMeat: '🍖', torch: '🔥', spear: '🔱',
  }[item] || '•';
}

function currentHint(state) {
  for (const o of OBJECTIVES) {
    if (o.check(state) < o.target) return o.hint;
  }
  return 'Hold on until dawn of day 6!';
}

function drawBanner(ctx, state) {
  const b = state.banner;
  const a = Math.min(1, b.life);
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(120,20,10,0.75)';
  ctx.fillRect(0, VIEW_H / 2 - 52, VIEW_W, 64);
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 34px Georgia';
  ctx.textAlign = 'center';
  ctx.fillText(b.text, VIEW_W / 2, VIEW_H / 2 - 14);
  if (b.sub) {
    ctx.fillStyle = '#fff';
    ctx.font = 'italic 16px Georgia';
    ctx.fillText(b.sub, VIEW_W / 2, VIEW_H / 2 + 12);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawCraftPanel(ctx, state) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const pw = 560, ph = 420;
  const px = (VIEW_W - pw) / 2, py = (VIEW_H - ph) / 2;
  ctx.fillStyle = '#2c2118';
  roundRect(ctx, px, py, pw, ph, 14); ctx.fill();
  ctx.strokeStyle = '#ffd27a';
  ctx.lineWidth = 2;
  roundRect(ctx, px, py, pw, ph, 14); ctx.stroke();
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 22px Georgia';
  ctx.textAlign = 'center';
  ctx.fillText('Craft & Build', VIEW_W / 2, py + 36);
  ctx.font = '13px Georgia';
  ctx.fillStyle = '#cfe3ff';
  ctx.fillText('Click a recipe to make it · C or Esc to close', VIEW_W / 2, py + 58);
  ctx.textAlign = 'left';
  state.craftButtons = [];
  let ry = py + 78;
  for (const r of RECIPES) {
    const ok = recipeAvailable(state, r);
    ctx.fillStyle = ok ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.05)';
    roundRect(ctx, px + 20, ry, pw - 40, 48, 8); ctx.fill();
    ctx.fillStyle = ok ? '#fff' : '#999';
    ctx.font = 'bold 15px Georgia';
    ctx.fillText(`${r.name}${r.key ? `  [${r.key}]` : ''}`, px + 34, ry + 20);
    ctx.font = '12px Georgia';
    ctx.fillStyle = '#cfe3ff';
    ctx.fillText(r.desc, px + 34, ry + 38);
    const cost = Object.entries(r.cost).map(([k, n]) => `${n} ${ITEM_NAMES[k] || k}`).join(' + ');
    ctx.fillStyle = ok ? '#8fd694' : '#e88';
    ctx.textAlign = 'right';
    ctx.fillText(cost, px + pw - 34, ry + 20);
    ctx.fillText(ok ? 'Ready' : 'Need more', px + pw - 34, ry + 38);
    ctx.textAlign = 'left';
    state.craftButtons.push({ id: r.id, x: px + 20, y: ry, w: pw - 40, h: 48 });
    ry += 56;
  }
}

function panel(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const pw = 620, ph = 380;
  const px = (VIEW_W - pw) / 2, py = (VIEW_H - ph) / 2;
  ctx.fillStyle = '#241a12';
  roundRect(ctx, px, py, pw, ph, 16); ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  roundRect(ctx, px, py, pw, ph, 16); ctx.stroke();
  ctx.fillStyle = accent;
  ctx.font = 'bold 40px Georgia';
  ctx.textAlign = 'center';
  ctx.fillText(title, VIEW_W / 2, py + 70);
  ctx.fillStyle = '#fff';
  ctx.font = '17px Georgia';
  let y = py + 120;
  for (const line of lines) {
    ctx.fillText(line, VIEW_W / 2, y);
    y += 30;
  }
  ctx.textAlign = 'left';
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(10,16,30,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 72px Georgia';
  ctx.textAlign = 'center';
  ctx.fillText('EMBERWILD', VIEW_W / 2, 220);
  ctx.fillStyle = '#ff9b2f';
  ctx.font = 'italic 22px Georgia';
  ctx.fillText('Gather. Build. Survive five nights.', VIEW_W / 2, 262);
  ctx.fillStyle = '#fff';
  ctx.font = '16px Georgia';
  ctx.fillText('You are Ash, a forager lost in the pine wilds. The wolves come at dusk.', VIEW_W / 2, 320);
  ctx.fillText('Chop wood, pick berries, raise a campfire — and live to see the dawn of day 6.', VIEW_W / 2, 348);
  // Start button.
  const bw = 260, bh = 58;
  const bx = (VIEW_W - bw) / 2, by = 420;
  ctx.fillStyle = '#e8a13c';
  roundRect(ctx, bx, by, bw, bh, 12); ctx.fill();
  ctx.fillStyle = '#241a12';
  ctx.font = 'bold 22px Georgia';
  ctx.fillText('▶  Start Surviving', VIEW_W / 2, by + 38);
  state.startButton = { x: bx, y: by, w: bw, h: bh };
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '14px Georgia';
  ctx.fillText('WASD move · E gather · Space attack · Q campfire · C craft · F eat', VIEW_W / 2, 540);
  ctx.fillText('Or press Enter to begin', VIEW_W / 2, 566);
  ctx.textAlign = 'left';
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px Georgia';
  ctx.textAlign = 'center';
  ctx.fillText('Paused', VIEW_W / 2, VIEW_H / 2 - 10);
  ctx.font = '17px Georgia';
  ctx.fillText('Esc to resume · the wild waits for no one', VIEW_W / 2, VIEW_H / 2 + 30);
  ctx.textAlign = 'left';
}

function drawGameOver(ctx, state) {
  panel(ctx, 'The wild claims you…', [
    `You survived ${state.day - 1} day${state.day - 1 === 1 ? '' : 's'} in the Emberwild.`,
    `Wood gathered: ${state.stats.woodGathered} · Stone: ${state.stats.stoneGathered}`,
    `Structures built: ${state.stats.built} · Wolves driven off: ${state.stats.wolvesDriven}`,
    '',
    'Press R to try again',
  ], '#d94f3d');
}

function drawVictory(ctx, state) {
  panel(ctx, 'You survived the Emberwild!', [
    'Dawn breaks on day 6. The wolves are gone, the fire is warm,',
    'and Ash walks out of the pines — alive.',
    '',
    `Wood gathered: ${state.stats.woodGathered} · Wolves driven off: ${state.stats.wolvesDriven}`,
    'Press R to play again',
  ], '#ffd27a');
}
