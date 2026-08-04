import { W, H, T_DIRT, T_GRASS } from '../core/constants.js';
import { S } from '../core/state.js';
import { clamp } from '../core/utils.js';
import { repaintTile } from '../world/tiles.js';
import { entitiesNear } from '../entities/creatures.js';
import { burst } from '../render/particles.js';

export function rainAt(x, y, r) {
  S.rains.push({ x, y, r, life: 6 });
}
export function tickRains(dt) {
  for (let i = S.rains.length - 1; i >= 0; i--) {
    const rn = S.rains[i];
    rn.life -= dt;
    // 灭火
    for (const [k, f] of S.fires) {
      if ((f.x - rn.x) ** 2 + (f.y - rn.y) ** 2 <= rn.r * rn.r) S.fires.delete(k);
    }
    // 疗伤 + 草地恢复
    for (const e of entitiesNear(rn.x, rn.y, rn.r)) {
      if (e.type === 'creature') { e.hp = Math.min(e.maxHp, e.hp + 1.5 * dt); e.infection = 0; }
    }
    const x0 = clamp(Math.round(rn.x - rn.r), 0, W - 1), x1 = clamp(Math.round(rn.x + rn.r), 0, W - 1);
    const y0 = clamp(Math.round(rn.y - rn.r), 0, H - 1), y1 = clamp(Math.round(rn.y + rn.r), 0, H - 1);
    for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
      const ti = yy * W + xx;
      if (S.tiles[ti] === T_DIRT && Math.random() < 0.12 * dt) { S.tiles[ti] = T_GRASS; repaintTile(xx, yy); }
    }
    if (rn.life <= 0) S.rains.splice(i, 1);
  }
}
export function virusAt(x, y, r) {
  for (const e of entitiesNear(x, y, r)) {
    if (e.type === 'creature') e.infection = 12;
  }
  burst(x, y, '#6fbf3f', 10);
}
