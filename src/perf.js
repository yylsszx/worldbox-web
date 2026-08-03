// 顶部悬浮实时看板：帧率 / 实体 / 粒子 / 火焰（轻量采集，300ms 刷新，不碰每帧 DOM）
import { S } from './state.js';

export function initPerfUI() {
  const set = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.textContent = v;
  };
  setInterval(() => {
    set('pf-fps', S.fps);
    set('pf-entities', S.entities.length);
    set('pf-particles', S.particles.length);
    set('pf-fires', S.fires.size);
  }, 300);
}
