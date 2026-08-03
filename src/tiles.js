import {
  W, H, TILE_COLORS, TILE_SHADE,
  T_FOREST, T_STONE, T_LAVA, T_SNOW, T_WATER, T_DEEP, T_GRASS, T_SAND, T_DIRT,
} from './constants.js';
import { S, off, octx } from './state.js';
import { clamp, rnd2 } from './utils.js';

function putPx(d, wpx, x, y, c) {
  const o = (y * wpx + x) * 4;
  d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
}
// 单个瓦片的像素内容（ImageData 写入；ox/oy 为瓦片左上角像素坐标）。
// 全图生成与单瓦片重绘共用此逻辑，保证编辑后与周边一致。
function drawTile(d, wpx, ox, oy, x, y) {
  const tt = S.tiles[y * W + x];
  const base = TILE_COLORS[tt], sh = TILE_SHADE[tt];
  // 底色
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) putPx(d, wpx, ox + i, oy + j, base);
  // 噪点
  const n = 4 + (rnd2(x, y, 7) * 3 | 0);
  for (let k = 0; k < n; k++) {
    const c = sh[(rnd2(x, y, k) * 3) | 0];
    putPx(d, wpx, ox + (rnd2(x, y, k + 50) * 6 | 0), oy + (rnd2(x, y, k + 90) * 6 | 0), c);
  }
  // 地形装饰
  if (tt === T_FOREST) {
    // 精细森林：树冠有光照层次（右上亮/左下暗/顶高光）+ 树干投影
    for (let k = 0; k < 4; k++) {
      const tx = ox + 1 + (rnd2(x, y, k + 10) * 4 | 0), ty = oy + 1 + (rnd2(x, y, k + 30) * 3 | 0);
      const big = k < 2;
      // 树干 + 地面投影
      putPx(d, wpx, tx, ty + 3, [50, 36, 20]); putPx(d, wpx, tx + 1, ty + 3, [66, 48, 28]);
      putPx(d, wpx, tx - 1, ty + 3, [30, 66, 28]);
      // 树冠
      putPx(d, wpx, tx, ty, [42, 102, 44]); putPx(d, wpx, tx + 1, ty, [52, 116, 50]);
      putPx(d, wpx, tx, ty + 1, [36, 90, 38]); putPx(d, wpx, tx + 1, ty + 1, [46, 106, 46]);
      if (big) {
        putPx(d, wpx, tx - 1, ty, [36, 94, 40]); putPx(d, wpx, tx + 2, ty, [56, 122, 52]);
        putPx(d, wpx, tx, ty - 1, [58, 126, 54]); putPx(d, wpx, tx + 1, ty - 1, [48, 110, 48]);
        putPx(d, wpx, tx - 1, ty + 1, [32, 82, 36]); putPx(d, wpx, tx + 2, ty + 1, [38, 92, 40]);
      } else {
        putPx(d, wpx, tx - 1, ty, [34, 88, 38]); putPx(d, wpx, tx + 2, ty, [46, 104, 46]);
      }
    }
  } else if (tt === T_STONE) {
    putPx(d, wpx, ox + 3, oy + 1, [190, 190, 198]); putPx(d, wpx, ox + 4, oy + 1, [190, 190, 198]);
    putPx(d, wpx, ox + 3, oy + 2, [172, 172, 180]); putPx(d, wpx, ox + 4, oy + 2, [172, 172, 180]);
    putPx(d, wpx, ox + 3, oy + 3, [150, 150, 158]); putPx(d, wpx, ox + 5, oy + 3, [150, 150, 158]);
    putPx(d, wpx, ox + 2, oy + 4, [110, 110, 118]); putPx(d, wpx, ox + 5, oy + 4, [110, 110, 118]);
    putPx(d, wpx, ox + 1, oy + 5, [96, 96, 104]); putPx(d, wpx, ox + 6, oy + 5, [96, 96, 104]);
  } else if (tt === T_GRASS) {
    if (rnd2(x, y, 3) < 0.6) putPx(d, wpx, ox + (rnd2(x, y, 5) * 6 | 0), oy + (rnd2(x, y, 6) * 6 | 0), [240, 200, 90]);
    if (rnd2(x, y, 8) < 0.5) putPx(d, wpx, ox + (rnd2(x, y, 9) * 6 | 0), oy + (rnd2(x, y, 11) * 6 | 0), [150, 190, 90]);
  } else if (tt === T_LAVA) {
    putPx(d, wpx, ox + 3, oy + 4, [255, 200, 60]); putPx(d, wpx, ox + 5, oy + 5, [255, 180, 40]);
    putPx(d, wpx, ox + 1, oy + 2, [255, 160, 30]); putPx(d, wpx, ox + 6, oy + 1, [255, 160, 30]);
  } else if (tt === T_SNOW) {
    putPx(d, wpx, ox + 5, oy + 2, [255, 255, 255]); putPx(d, wpx, ox + 2, oy + 5, [240, 248, 255]);
    if (rnd2(x, y, 4) < 0.6) putPx(d, wpx, ox + 6, oy + 6, [230, 240, 252]);
  } else if (tt === T_WATER || tt === T_DEEP) {
    if (rnd2(x, y, 7) < 0.35) putPx(d, wpx, ox + (rnd2(x, y, 12) * 6 | 0), oy + (rnd2(x, y, 13) * 6 | 0), [150, 190, 235]);
  } else if (tt === T_SAND) {
    for (let k = 0; k < 2; k++) putPx(d, wpx, ox + (rnd2(x, y, k + 20) * 6 | 0), oy + (rnd2(x, y, k + 40) * 6 | 0), [240, 226, 160]);
  } else if (tt === T_DIRT) { // 烧焦焦土：炭块 + 灰烬
    if (rnd2(x, y, 3) < 0.5) putPx(d, wpx, ox + (rnd2(x, y, 5) * 6 | 0), oy + (rnd2(x, y, 6) * 6 | 0), [38, 32, 26]);
    if (rnd2(x, y, 8) < 0.4) putPx(d, wpx, ox + (rnd2(x, y, 9) * 6 | 0), oy + (rnd2(x, y, 11) * 6 | 0), [72, 62, 48]);
    putPx(d, wpx, ox + 2, oy + 5, [52, 44, 34]);
    putPx(d, wpx, ox + 6, oy + 2, [110, 96, 74]);
  }
}
// 全图生成（ImageData 一次写入）
export function buildTileData() {
  const img = octx.createImageData(off.width, off.height);
  const d = img.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) drawTile(d, off.width, x * 8, y * 8, x, y);
  octx.putImageData(img, 0, 0);
}
// 单瓦片重绘（复用 drawTile，与全图生成完全一致）
export function repaintTile(x, y) {
  const img = octx.createImageData(8, 8);
  drawTile(img.data, 8, 0, 0, x, y);
  octx.putImageData(img, x * 8, y * 8);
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
