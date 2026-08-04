import { S } from '../core/state.js';
import { rnd } from '../core/utils.js';

export function burst(x, y, color, n, spd) {
  if (S.particles.length > 1600) return;
  spd = spd || 1;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, v = rnd(0.5, 2.6) * spd;
    S.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.4, life: rnd(0.3, 0.9), t: 0, color, size: rnd(0.06, 0.18), grav: 1 });
  }
}
export function smoke(x, y, color, n) {
  if (S.particles.length > 1600) return;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, v = rnd(0.2, 1.2);
    S.particles.push({ x: x + rnd(-0.3, 0.3), y: y + rnd(-0.3, 0.3), vx: Math.cos(a) * v, vy: -rnd(0.3, 1), life: rnd(0.6, 1.6), t: 0, color, size: rnd(0.15, 0.4), grav: -0.2 });
  }
}
export function spark(x, y, color, n) { // 火星上飘
  if (S.particles.length > 1600) return;
  for (let i = 0; i < n; i++) {
    S.particles.push({ x: x + rnd(-0.2, 0.2), y: y + rnd(-0.2, 0.2), vx: rnd(-0.4, 0.4), vy: -rnd(0.3, 1.4), life: rnd(0.4, 1.2), t: 0, color, size: rnd(0.05, 0.12), grav: -0.1 });
  }
}
export function updateParticles(dt) {
  const ps = S.particles;
  for (let i = ps.length - 1; i >= 0; i--) {
    const p = ps[i];
    p.t += dt; if (p.t >= p.life) { ps.splice(i, 1); continue; }
    p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt;
  }
}
