// 缩略小地图：地形 + 村庄 + 视野框，帮助上帝俯瞰全局
import { S, cv } from '../core/state.js';
import { W, H, TILE_COLORS } from '../core/constants.js';

const MW = 132, MH = 132;
export function initMinimap() {
  const c = document.getElementById('minimap');
  if (!c) return;
  const g = c.getContext('2d');
  const img = g.createImageData(MW, MH);
  const d = img.data;
  const draw = () => {
    // 地形缩略（每 2×2 一个采样）
    for (let y = 0; y < MH; y += 2) for (let x = 0; x < MW; x += 2) {
      const col = TILE_COLORS[S.tiles[((y / MH * H) | 0) * W + ((x / MW * W) | 0)]] || [0, 0, 0];
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
        const o = ((y + j) * MW + (x + i)) * 4;
        d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    // 村庄点
    for (const v of S.villages) {
      g.fillStyle = v.color;
      g.fillRect((v.x / W * MW) | 0, (v.y / H * MH) | 0, 3, 3);
    }
    // 视野框
    const z = S.cam.zoom;
    const vw = (cv.width / z) / W * MW, vh = (cv.height / z) / H * MH;
    const vx = (S.cam.x - cv.width / z / 2) / W * MW;
    const vy = (S.cam.y - cv.height / z / 2) / H * MH;
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.strokeRect(vx, vy, vw, vh);
  };
  draw();
  setInterval(draw, 400);
}
