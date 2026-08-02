import { W, H, MAX_VILLAGE, T_WATER, T_DEEP, T_LAVA, T_STONE, T_SNOW } from './constants.js';
import { S } from './state.js';
import { clamp, rnd, dist2 } from './utils.js';
import { RACES, SMART } from './races.js';
import { burst } from './particles.js';
import { logEvent } from './log.js';

export function joinVillage(e) {
  if (e.type !== 'creature' || !RACES[e.race] || RACES[e.race].diet === 'carn') return;
  let best = null, bd = 1e9;
  for (const v of S.villages) {
    if (v.race !== e.race) continue;
    const d = dist2(v.x, v.y, e.x, e.y);
    if (d < bd) { bd = d; best = v; }
  }
  if (best && bd < 18 * 18) { e.village = best.id; return; }
  if (S.villages.length >= MAX_VILLAGE) return;
  const v = {
    id: S.nextVillage++, race: e.race, color: RACES[e.race].color,
    x: e.x, y: e.y, pop: 1, buildings: [], buildCd: 3,
  };
  const hall = { x: Math.round(e.x), y: Math.round(e.y), race: e.race, hall: true, hp: 50 };
  S.buildings.push(hall); v.buildings.push(hall);
  S.villages.push(v);
  logEvent('🏘️ ' + RACES[e.race].name + '族建立了新村庄');
  e.village = v.id;
}
export function tickVillages(dt) {
  const counts = {};
  for (const e of S.entities) if (e.type === 'creature' && e.village != null) counts[e.village] = (counts[e.village] || 0) + 1;
  for (const v of S.villages) {
    v.pop = counts[v.id] || 0;
    v.buildCd -= dt;
    if (v.pop >= 3 && v.buildings.length < 6 && v.buildCd <= 0 && SMART.includes(v.race)) {
      v.buildCd = 8 + Math.random() * 6;
      // 找一个成年闲逛村民当建造者
      let builder = null;
      for (const e of S.entities) {
        if (e.type === 'creature' && e.race === v.race && e.village === v.id &&
            e.age >= e.mature && e.state === 'wander') { builder = e; break; }
      }
      let bx = 0, by = 0, found = false;
      for (let i = 0; i < 24 && !found; i++) {
        bx = clamp(Math.round(v.x + rnd(-5, 5)), 1, W - 2);
        by = clamp(Math.round(v.y + rnd(-5, 5)), 1, H - 2);
        const tt = S.tiles[by * W + bx];
        if (tt === T_WATER || tt === T_DEEP || tt === T_LAVA || tt === T_STONE || tt === T_SNOW) continue;
        if (S.buildings.some(b => b.x === bx && b.y === by)) continue;
        found = true;
      }
      if (!found) continue;
      const goal = { x: bx, y: by };
      if (builder) { builder.state = 'build'; builder.tx = bx; builder.ty = by; builder.target = null; }
      else { finishBuild(v, goal); }
    }
  }
}
export function finishBuild(v, pos) {
  const b = { x: pos.x, y: pos.y, race: v.race, hall: false, hp: 40 };
  S.buildings.push(b); v.buildings.push(b);
}
export function damageBuilding(x, y, dmg) {
  for (let i = S.buildings.length - 1; i >= 0; i--) {
    const b = S.buildings[i];
    if (Math.abs(b.x - x) <= 1.2 && Math.abs(b.y - y) <= 1.2) {
      b.hp -= dmg;
      if (b.hp <= 0) {
        burst(b.x, b.y, '#b08050', 6);
        const v = S.villages.find(vv => vv.buildings.includes(b));
        if (v) v.buildings = v.buildings.filter(xx => xx !== b);
        S.buildings.splice(i, 1);
      }
    }
  }
}
