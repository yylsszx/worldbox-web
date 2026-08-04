import {
  W, H, T_DIRT, T_SAND, T_WATER, T_DEEP, T_LAVA, T_STONE, T_FOREST, T_GRASS, T_SNOW,
} from '../core/constants.js';
import { S } from '../core/state.js';
import { clamp, rnd } from '../core/utils.js';
import { repaintRect, repaintTile } from '../world/tiles.js';
import { damageBuilding } from '../entities/villages.js';
import { burst, smoke, spark } from '../render/particles.js';
import { ignite } from './fires.js';
import { killEntity, entitiesNear } from '../entities/creatures.js';
import { sfx } from '../ui/audio.js';
import { logEvent } from '../ui/log.js';

export function spawnMeteor(x, y) {
  S.entities.push({ id: S.nextId++, type: 'meteor', x, y: -6, px: x, py: -6, targetY: y, vy: 40, dead: false });
}
export function tickMeteor(e, dt) {
  e.vy += 80 * dt; e.y += e.vy * dt; // 高速坠落
  smoke(e.x, e.y, '#ff8844', 2);
  if (e.y >= e.targetY) {
    e.dead = true;
    explode(e.x, e.y, rnd(4, 7), 22);
  }
}
function explode(x, y, r, dmg) {
  burst(x, y, '#ffcc44', 20, 2.4);
  burst(x, y, '#ff7733', 26, 2.2);
  smoke(x, y, '#3a3a3a', 14);
  // 冲击波环（fx 渲染层）
  S.fx.push({ kind: 'ring', x, y, t: 0, life: 0.45, color: '#fff0c8', dir: 0 });
  S.fx.push({ kind: 'boom', x, y, t: 0, life: 0.5, color: '#ff7a30', dir: 0 });
  // 烧红碎石块：上抛再落
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * 6.28, v = rnd(2, 5.5);
    S.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, life: rnd(0.8, 1.6), t: 0, color: Math.random() < 0.5 ? '#ff7733' : '#5a4a40', size: rnd(0.12, 0.28), grav: 1.2 });
  }
  // 烟尘柱上升
  for (let i = 0; i < 8; i++) {
    const a = rnd(-0.5, 0.5), v = rnd(1, 2.5);
    S.particles.push({ x: x + a, y, vx: a * 0.3, vy: -v, life: rnd(1, 2), t: 0, color: '#2c2c2c', size: rnd(0.3, 0.6), grav: -0.1 });
  }
  S.cam.shake = Math.min(2, S.cam.shake + 1.2);
  for (const e of entitiesNear(x, y, r + 2)) {
    if (e.type === 'creature') {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < r + 2) { e.hp -= dmg * (1 - d / (r + 2)); if (e.hp <= 0) killEntity(e); }
    }
  }
  for (const b of [...S.buildings]) {
    if (Math.hypot(b.x - x, b.y - y) < r + 1) damageBuilding(b.x, b.y, 999);
  }
  const x0 = clamp(Math.round(x - r), 0, W - 1), x1 = clamp(Math.round(x + r), 0, W - 1);
  const y0 = clamp(Math.round(y - r), 0, H - 1), y1 = clamp(Math.round(y + r), 0, H - 1);
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    const dx = xx - x, dy = yy - y;
    if (dx * dx + dy * dy <= r * r) {
      const ti = yy * W + xx, tt = S.tiles[ti];
      if (tt === T_FOREST || tt === T_GRASS || tt === T_DIRT) S.tiles[ti] = T_DIRT;
      else if (tt === T_WATER || tt === T_DEEP) S.tiles[ti] = T_SAND;
    }
  }
  repaintRect(x0, y0, x1, y1);
  for (let i = 0; i < r; i++) {
    const fx = clamp(Math.round(x + rnd(-r, r)), 0, W - 1), fy = clamp(Math.round(y + rnd(-r, r)), 0, H - 1);
    ignite(fx, fy);
  }
  sfx('explode');
  logEvent('☄️ 陨石坠落在 ' + Math.round(x) + ',' + Math.round(y) + ' 附近');
}
export function lightning(x, y) {
  sfx('crack');
  logEvent('⚡ 闪电轰击');
  S.lfx.push({ x, y, t: 0.3 });
  S.cam.shake = Math.min(2, S.cam.shake + 0.4);
  for (const e of entitiesNear(x, y, 2.2)) {
    if (e.type === 'creature') { e.hp -= 14; if (e.hp <= 0) killEntity(e); }
  }
  for (const b of [...S.buildings]) if (Math.hypot(b.x - x, b.y - y) < 2) damageBuilding(b.x, b.y, 18);
  const x0 = clamp(x - 2, 0, W - 1), x1 = clamp(x + 2, 0, W - 1);
  const y0 = clamp(y - 2, 0, H - 1), y1 = clamp(y + 2, 0, H - 1);
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) ignite(xx, yy);
}
export function spawnTornado(x, y) {
  sfx('wind');
  S.entities.push({ id: S.nextId++, type: 'tornado', x, y, px: x, py: y, dir: Math.random() * 6.28, life: rnd(22, 38), dead: false });
}
export function tickTornado(e, dt) {
  e.life -= dt;
  e.dir += rnd(-0.5, 0.5) * dt * 2;
  e.x += Math.cos(e.dir) * 2.1 * dt;
  e.y += Math.sin(e.dir) * 2.1 * dt;
  e.x = clamp(e.x, 1, W - 1); e.y = clamp(e.y, 1, H - 1);
  spark(e.x, e.y, '#c8c8d8', 2);
  // 吸起的碎屑：绕龙卷风旋转并甩出（草/土色）
  if (Math.random() < 0.5) {
    const a = Math.random() * 6.28;
    S.particles.push({ x: e.x + Math.cos(a) * 0.9, y: e.y, vx: Math.cos(a + 1.57) * 1.6, vy: -rnd(0.4, 1.2), life: rnd(0.4, 0.9), t: 0, color: Math.random() < 0.6 ? '#8a7a5a' : '#5a6a4a', size: rnd(0.08, 0.16), grav: 0.6 });
  }
  for (const o of entitiesNear(e.x, e.y, 2.4)) {
    if (o.type === 'creature') {
      o.hp -= 3 * dt;
      const dx = o.x - e.x, dy = o.y - e.y, d = Math.hypot(dx, dy) || 0.1;
      o.x += (dx / d) * 1.8 * dt; o.y += (dy / d) * 1.8 * dt;
      if (o.hp <= 0) killEntity(o);
    }
  }
  for (const b of [...S.buildings]) if (Math.hypot(b.x - e.x, b.y - e.y) < 1.6) damageBuilding(b.x, b.y, 30 * dt);
  const x0 = clamp(Math.round(e.x - 1), 0, W - 1), x1 = clamp(Math.round(e.x + 1), 0, W - 1);
  const y0 = clamp(Math.round(e.y - 1), 0, H - 1), y1 = clamp(Math.round(e.y + 1), 0, H - 1);
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    const ti = yy * W + xx;
    if (S.tiles[ti] === T_FOREST) { S.tiles[ti] = T_DIRT; repaintTile(xx, yy); }
  }
  if (e.life <= 0) e.dead = true;
}
export function spawnVolcano(x, y) {
  sfx('erupt');
  logEvent('🌋 火山在 ' + Math.round(x) + ',' + Math.round(y) + ' 喷发');
  const r = 3;
  const x0 = clamp(Math.round(x - r), 0, W - 1), x1 = clamp(Math.round(x + r), 0, W - 1);
  const y0 = clamp(Math.round(y - r), 0, H - 1), y1 = clamp(Math.round(y + r), 0, H - 1);
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    const dx = xx - x, dy = yy - y, d = dx * dx + dy * dy;
    if (d <= 1.2) S.tiles[yy * W + xx] = T_LAVA;
    else if (d <= 9) S.tiles[yy * W + xx] = T_STONE;
    else if (d <= r * r && (S.tiles[yy * W + xx] === T_FOREST || S.tiles[yy * W + xx] === T_GRASS)) S.tiles[yy * W + xx] = T_DIRT;
  }
  repaintRect(x0, y0, x1, y1);
  for (const b of [...S.buildings]) if (Math.hypot(b.x - x, b.y - y) < r + 1) damageBuilding(b.x, b.y, 999);
  for (const e of entitiesNear(x, y, r + 1)) if (e.type === 'creature') { e.hp -= 20; if (e.hp <= 0) killEntity(e); }
  S.entities.push({ id: S.nextId++, type: 'volcano', x, y, dead: false });
  S.volcanoes.push({ x, y, cd: rnd(4, 9) });
  S.cam.shake = Math.min(2, S.cam.shake + 0.8);
  smoke(x, y, '#444', 12);
}
export function tickVolcano(v, dt) {
  v.cd -= dt;
  if (v.cd <= 0) {
    v.cd = rnd(5, 12);
    spark(v.x, v.y - 1, '#ff7733', 16);
    burst(v.x, v.y, '#ff4400', 12, 1.8);
    burst(v.x, v.y, '#ffcc44', 6, 2.2);
    smoke(v.x, v.y, '#444', 9);
    for (const e of entitiesNear(v.x, v.y, 2.5)) if (e.type === 'creature') { e.hp -= 10; if (e.hp <= 0) killEntity(e); }
    const x0 = clamp(v.x - 2, 0, W - 1), x1 = clamp(v.x + 2, 0, W - 1);
    const y0 = clamp(v.y - 2, 0, H - 1), y1 = clamp(v.y + 2, 0, H - 1);
    for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) if (Math.random() < 0.5) ignite(xx, yy);
  }
}
export function earthquake() {
  sfx('rumble');
  logEvent('🌍 大地震袭来');
  S.cam.shake = Math.min(2.5, S.cam.shake + 1.8);
  for (let i = 0; i < 14; i++) {
    const x = rnd(4, W - 4), y = rnd(4, H - 4), r = rnd(2, 4);
    const x0 = clamp(Math.round(x - r), 0, W - 1), x1 = clamp(Math.round(x + r), 0, W - 1);
    const y0 = clamp(Math.round(y - r), 0, H - 1), y1 = clamp(Math.round(y + r), 0, H - 1);
    for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
      if ((xx - x) ** 2 + (yy - y) ** 2 > r * r) continue;
      const ti = yy * W + xx, tt = S.tiles[ti];
      if (tt === T_WATER || tt === T_DEEP) { if (Math.random() < 0.35) S.tiles[ti] = T_SAND; }
      else if (tt === T_SAND) { if (Math.random() < 0.3) S.tiles[ti] = T_WATER; }
      else if (tt === T_STONE || tt === T_SNOW) { if (Math.random() < 0.3) S.tiles[ti] = T_GRASS; }
      else if (tt === T_FOREST) { if (Math.random() < 0.3) S.tiles[ti] = T_GRASS; }
      if (Math.random() < 0.2) damageBuilding(xx, yy, 25);
    }
    repaintRect(x0, y0, x1, y1);
  }
  for (const e of S.entities) if (e.type === 'creature') e.hp -= rnd(0, 3);
}
