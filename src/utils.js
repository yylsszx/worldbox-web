import { W, H, T_DEEP } from './constants.js';
import { S } from './state.js';

export const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
export const dist2 = (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };
export const rnd = (a, b) => a + Math.random() * (b - a);

// 确定性伪随机 (x,y,k) -> [0,1)
export function rnd2(x, y, k) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(k, 1274126177) ^ S.seed;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
export function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const a = rnd2(xi, yi, 1), b = rnd2(xi + 1, yi, 1), c = rnd2(xi, yi + 1, 1), d = rnd2(xi + 1, yi + 1, 1);
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, oct) {
  let s = 0, amp = 0.5, f = 1, tot = 0;
  for (let i = 0; i < oct; i++) { s += amp * vnoise(x * f, y * f); tot += amp; amp *= 0.5; f *= 2; }
  return s / tot;
}
export const tileAt = (x, y) => {
  const ix = x | 0, iy = y | 0;
  if (ix < 0 || iy < 0 || ix >= W || iy >= H) return T_DEEP;
  return S.tiles[iy * W + ix];
};
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
