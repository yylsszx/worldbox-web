import { W, H, T_LAVA } from './core/constants.js';
import { S } from './core/state.js';
import { ignite, tickFires } from './events/fires.js';
import { tickRains } from './events/weather.js';
import { tickVillages } from './entities/villages.js';
import { tickEntity } from './entities/creatures.js';
import { tickMeteor, tickTornado, tickVolcano } from './events/disasters.js';
import { updateParticles } from './render/particles.js';
import { render } from './render/render.js';
import { buildToolbar, initBrushUI, initNewMapUI, initTopBarUI, initPediaUI, setSpeed, updateStats, initCombatUI, initTips } from './ui/ui.js';
import { genWorld } from './world/world.js';
import { initAudio } from './ui/audio.js';
import { initLogUI } from './ui/log.js';
import { initMinimap } from './ui/minimap.js';
import './ui/input.js';

function tick(dt) {
  S.time += dt;
  // 苹果再生（被摘走的果树随时间恢复）
  for (const [k, t] of S.apples) {
    if (t <= dt) S.apples.delete(k);
    else S.apples.set(k, t - dt);
  }
  tickFires(dt);
  tickRains(dt);
  for (let i = 0; i < S.volcanoes.length; i++) tickVolcano(S.volcanoes[i], dt);
  // 天灾缓存：每 tick 收集一次，供所有生物的威胁扫描共用
  // （原实现每个生物 decide() 都全量扫实体表，O(实体²) 热点）
  S.disasters.length = 0;
  for (const e of S.entities) {
    if (!e.dead && (e.type === 'tornado' || e.type === 'volcano' || e.type === 'meteor')) S.disasters.push(e);
  }
  for (let i = S.entities.length - 1; i >= 0; i--) {
    const e = S.entities[i];
    if (e.dead) { S.entities.splice(i, 1); continue; }
    e.px = e.x; e.py = e.y; // 记录上一 tick 位置，渲染层据此做平滑插值（消除 1× 跳格）
    if (e.type === 'meteor') tickMeteor(e, dt);
    else if (e.type === 'tornado') tickTornado(e, dt);
    // 火山实体只负责渲染（喷发节奏由 S.volcanoes 数组驱动）；
    // 原实现把它也交给 tickVolcano，cd 为 NaN 白跑且永不结束
    else if (e.type === 'volcano') { /* no-op：见上 */ }
    else tickEntity(e, dt);
    if (e.dead) S.entities.splice(i, 1);
  }
  tickVillages(dt);
  // 熔岩偶尔点燃附近
  if (Math.random() < 0.02) {
    const i = (Math.random() * W * H) | 0;
    if (S.tiles[i] === T_LAVA) {
      const x = i % W, y = (i / W) | 0;
      ignite(x + (Math.random() * 3 - 1.5) | 0, y + (Math.random() * 3 - 1.5) | 0);
    }
  }
}

let last = performance.now(), fpsAcc = 0, fpsN = 0, acc = 0;
function loop(ts) {
  requestAnimationFrame(loop);
  const rdt = Math.min(0.05, (ts - last) / 1000); last = ts;
  fpsAcc += rdt; fpsN++;
  if (fpsAcc >= 0.5) { S.fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }
  // 时间累加器：1× 速度 = 每秒 1 个逻辑 tick，8× = 每秒 8 个
  if (!S.paused) {
    acc += rdt * S.speed;
    let g = 0;
    while (acc >= 1 && g < 12) { tick(1); acc -= 1; g++; }
    if (g >= 12) acc = 0; // 防螺旋
  }
  updateParticles(rdt);
  render(rdt, acc);
}

/* ---------------- 启动 ---------------- */
buildToolbar();
initBrushUI();
initNewMapUI();
genWorld('', 'classic', 'medium'); // 默认 500×500 大陆
setSpeed(1);
initAudio();
initLogUI();
initTopBarUI();
initCombatUI();
initTips();
initPediaUI();
initMinimap();
requestAnimationFrame(loop);
setInterval(updateStats, 300);
// 调试/自动化验证钩子
window.__S = S;
