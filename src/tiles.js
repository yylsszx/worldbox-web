import {
  W, H, TILE_COLORS, TILE_SHADE,
  T_FOREST, T_STONE, T_LAVA, T_SNOW, T_WATER, T_DEEP,
} from './constants.js';
import { S, off, octx } from './state.js';
import { clamp, rnd2 } from './utils.js';

function putPx(d, wpx, x, y, c) {
  const o = (y * wpx + x) * 4;
  d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
}
// 全图生成（ImageData 一次写入）
export function buildTileData() {
  const img = octx.createImageData(off.width, off.height);
  const d = img.data, t = S.tiles;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ti = y * W + x, tt = t[ti];
    const base = TILE_COLORS[tt], sh = TILE_SHADE[tt];
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
      const o = ((y * 8 + j) * off.width + x * 8 + i) * 4;
      d[o] = base[0]; d[o + 1] = base[1]; d[o + 2] = base[2]; d[o + 3] = 255;
    }
    const px = x * 8, py = y * 8;
    const n = 4 + (rnd2(x, y, 7) * 3 | 0);
    for (let k = 0; k < n; k++) {
      const c = sh[(rnd2(x, y, k) * 3) | 0];
      putPx(d, off.width, px + (rnd2(x, y, k + 50) * 6 | 0), py + (rnd2(x, y, k + 90) * 6 | 0), c);
    }
    if (tt === T_FOREST) { // 三棵小树
      for (let k = 0; k < 3; k++) {
        const tx = px + 1 + (rnd2(x, y, k + 10) * 4 | 0), ty = py + 1 + (rnd2(x, y, k + 30) * 3 | 0);
        putPx(d, off.width, tx + 1, ty + 2, [70, 50, 30]); putPx(d, off.width, tx, ty + 2, [70, 50, 30]);
        putPx(d, off.width, tx, ty, [36, 92, 40]); putPx(d, off.width, tx + 1, ty, [36, 92, 40]);
        putPx(d, off.width, tx, ty + 1, [36, 92, 40]); putPx(d, off.width, tx + 1, ty + 1, [36, 92, 40]);
        putPx(d, off.width, tx - 1, ty + 1, [44, 104, 44]); putPx(d, off.width, tx + 2, ty + 1, [44, 104, 44]);
      }
    } else if (tt === T_STONE) {
      putPx(d, off.width, px + 3, py + 2, [176, 176, 184]); putPx(d, off.width, px + 4, py + 2, [176, 176, 184]);
      putPx(d, off.width, px + 3, py + 3, [176, 176, 184]); putPx(d, off.width, px + 4, py + 3, [176, 176, 184]);
      putPx(d, off.width, px + 2, py + 4, [96, 96, 104]); putPx(d, off.width, px + 5, py + 4, [96, 96, 104]);
    } else if (tt === T_LAVA) {
      putPx(d, off.width, px + 3, py + 4, [255, 200, 60]); putPx(d, off.width, px + 5, py + 5, [255, 180, 40]);
    } else if (tt === T_SNOW) {
      putPx(d, off.width, px + 5, py + 2, [255, 255, 255]); putPx(d, off.width, px + 2, py + 5, [240, 248, 255]);
    }
  }
  octx.putImageData(img, 0, 0);
}
// 单瓦片重绘（2d 方式，用于画笔编辑后）
export function repaintTile(x, y) {
  const tt = S.tiles[y * W + x];
  const base = TILE_COLORS[tt], sh = TILE_SHADE[tt];
  const px = x * 8, py = y * 8;
  octx.fillStyle = 'rgb(' + base.join(',') + ')';
  octx.fillRect(px, py, 8, 8);
  const n = 4 + (rnd2(x, y, 7) * 3 | 0);
  for (let k = 0; k < n; k++) {
    octx.fillStyle = 'rgb(' + sh[(rnd2(x, y, k) * 3) | 0].join(',') + ')';
    octx.fillRect(px + (rnd2(x, y, k + 50) * 6 | 0), py + (rnd2(x, y, k + 90) * 6 | 0), 2, 2);
  }
  if (tt === T_FOREST) {
    for (let k = 0; k < 3; k++) {
      const tx = px + 1 + (rnd2(x, y, k + 10) * 4 | 0), ty = py + 1 + (rnd2(x, y, k + 30) * 3 | 0);
      octx.fillStyle = 'rgb(70,50,30)'; octx.fillRect(tx, ty + 2, 2, 1);
      octx.fillStyle = 'rgb(36,92,40)'; octx.fillRect(tx - 1, ty, 4, 2);
      octx.fillStyle = 'rgb(44,104,44)'; octx.fillRect(tx, ty - 1, 2, 1);
    }
  } else if (tt === T_STONE) {
    octx.fillStyle = 'rgb(176,176,184)'; octx.fillRect(px + 3, py + 2, 2, 2);
    octx.fillStyle = 'rgb(96,96,104)'; octx.fillRect(px + 2, py + 4, 4, 1);
  } else if (tt === T_LAVA) {
    octx.fillStyle = 'rgb(255,200,60)'; octx.fillRect(px + 3, py + 4, 1, 1);
    octx.fillStyle = 'rgb(255,180,40)'; octx.fillRect(px + 5, py + 5, 1, 1);
  } else if (tt === T_SNOW) {
    octx.fillStyle = '#fff'; octx.fillRect(px + 5, py + 2, 1, 1);
  }
}
export function repaintRect(x0, y0, x1, y1) {
  x0 = clamp(x0 | 0, 0, W - 1); y0 = clamp(y0 | 0, 0, H - 1);
  x1 = clamp(x1 | 0, 0, W - 1); y1 = clamp(y1 | 0, 0, H - 1);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) repaintTile(x, y);
}
// 地形工具：覆盖一片区域并淹水/除火
export function applyTerrain(cx, cy, r, type) {
  const x0 = clamp(Math.round(cx - r), 0, W - 1), x1 = clamp(Math.round(cx + r), 0, W - 1);
  const y0 = clamp(Math.round(cy - r), 0, H - 1), y1 = clamp(Math.round(cy + r), 0, H - 1);
  const sq = S.brushShape === 'square';
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x - cx, dy = y - cy;
    const hit = sq ? Math.abs(dx) <= r && Math.abs(dy) <= r : dx * dx + dy * dy <= r * r;
    if (hit) {
      S.tiles[y * W + x] = type;
      if (type === T_WATER || type === T_DEEP) { // 水淹建筑
        for (let i = S.buildings.length - 1; i >= 0; i--) {
          const b = S.buildings[i];
          if (b.x === x && b.y === y) {
            const v = S.villages.find(vv => vv.buildings.includes(b));
            if (v) v.buildings = v.buildings.filter(xx => xx !== b);
            S.buildings.splice(i, 1);
          }
        }
      }
      if (type === T_WATER || type === T_DEEP || type === T_LAVA) S.fires.delete(x + ',' + y);
    }
  }
  repaintRect(x0, y0, x1, y1);
}
