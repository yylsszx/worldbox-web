import { W, H, T_FOREST, T_GRASS, T_WATER, T_DEEP, T_STONE, T_SAND, T_SNOW, T_LAVA, T_DIRT } from '../core/constants.js';
import { S } from '../core/state.js';
import { repaintTile } from '../world/tiles.js';
import { damageBuilding } from '../entities/villages.js';

export function ignite(x, y) {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  if (S.fires.size > 900) return; // 火焰数量上限，防止性能退化
  const ti = y * W + x, tt = S.tiles[ti];
  if (tt !== T_FOREST && tt !== T_GRASS) return;
  const k = x + ',' + y;
  if (S.fires.has(k)) return;
  S.fires.set(k, { x, y, hp: 6 + Math.random() * 5 });
}
export function tickFires(dt) {
  const toDel = [];
  for (const [k, f] of S.fires) {
    f.hp -= dt;
    const tt = S.tiles[f.y * W + f.x];
    if (tt === T_WATER || tt === T_DEEP || tt === T_STONE || tt === T_SAND || tt === T_SNOW || tt === T_LAVA || f.hp <= 0) {
      if (tt === T_FOREST && f.hp <= 0) { S.tiles[f.y * W + f.x] = T_DIRT; repaintTile(f.x, f.y); }
      toDel.push(k); continue;
    }
    // 蔓延
    if (Math.random() < 0.25) {
      const nx = f.x + (Math.random() * 3 - 1.5) | 0, ny = f.y + (Math.random() * 3 - 1.5) | 0;
      ignite(nx, ny);
    }
    // 烧建筑
    damageBuilding(f.x, f.y, 4 * dt);
    // 生物灼伤已由 tickEntity 的 fires.has 检查处理，避免 O(火焰×实体) 热点
  }
  for (const k of toDel) S.fires.delete(k);
}
