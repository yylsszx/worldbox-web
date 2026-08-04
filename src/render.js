import { W, H, T_LAVA, T_FOREST, T_WATER, T_DEEP } from './constants.js';
import { S, cv, ctx, off, input } from './state.js';
import { clamp, rnd } from './utils.js';
import { RACES } from './races.js';
import { SPRITES, buildingSprite, VOLCANO, FIRE_SPRITES, DUST, CROWN } from './sprites.js';

export function render(rdt, alpha) {
  if (alpha === undefined) alpha = 0;
  const cw = cv.width, ch = cv.height;
  ctx.fillStyle = '#0b1119';
  ctx.fillRect(0, 0, cw, ch);
  const cam = S.cam;
  ctx.save();
  let shx = 0, shy = 0;
  if (cam.shake > 0) { cam.shake = Math.max(0, cam.shake - rdt * 4); shx = rnd(-1, 1) * cam.shake * 6; shy = rnd(-1, 1) * cam.shake * 6; }
  ctx.translate(cw / 2 + shx, ch / 2 + shy);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  const z = cam.zoom;

  // 瓦片（硬边像素风）
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(off, 0, 0, off.width, off.height, 0, 0, W, H);

  const fine = z > 2; // 低 zoom 俯瞰时简化细节
  // 火焰（像素 sprite 多帧 + 光晕）
  for (const [, f] of S.fires) {
    const fx = f.x + 0.5 + Math.sin(performance.now() * 0.02 + f.x * 7) * 0.1;
    const fy = f.y + 0.4 + Math.sin(performance.now() * 0.03 + f.y * 9) * 0.08;
    if (fine) {
      const a = 0.5 + Math.sin(performance.now() * 0.05 + f.x + f.y) * 0.25;
      ctx.fillStyle = 'rgba(255,110,20,' + (a * 0.3).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(fx, fy, 0.5, 0, 6.29); ctx.fill();
    }
    const fr = FIRE_SPRITES[Math.floor(performance.now() * 0.012 + f.x * 1.7 + f.y * 2.3) % FIRE_SPRITES.length];
    ctx.drawImage(fr, fx - 0.42, fy - 0.42, 0.84, 0.84);
  }
  if (fine) { // 熔岩脉动（双层不同相位，模拟流动）
    const vx0 = Math.max(0, cam.x - cw / 2 / z - 1) | 0, vx1 = Math.min(W - 1, cam.x + cw / 2 / z + 1) | 0;
    const vy0 = Math.max(0, cam.y - ch / 2 / z - 1) | 0, vy1 = Math.min(H - 1, cam.y + ch / 2 / z + 1) | 0;
    for (let y = vy0; y <= vy1; y++) for (let x = vx0; x <= vx1; x++) {
      if (S.tiles[y * W + x] !== T_LAVA) continue;
      const t = performance.now();
      const a = 0.4 + Math.sin(t * 0.008 + x * 3 + y * 5) * 0.3;
      ctx.fillStyle = 'rgba(255,190,60,' + a.toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(x + 0.5, y + 0.6, 0.25, 0, 6.29); ctx.fill();
      const a2 = 0.25 + Math.sin(t * 0.013 + x * 7 + y * 3) * 0.2;
      ctx.fillStyle = 'rgba(255,90,20,' + a2.toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(x + 0.3, y + 0.7, 0.18, 0, 6.29); ctx.fill();
    }
  }
  // 海洋波光：斜向波纹随时间流动，浅水/深水不同亮度（放大时逐瓦片，俯瞰抽稀省性能）
  if (fine) {
    const t = performance.now();
    const step = z > 4 ? 1 : 2;
    const wx0 = Math.max(0, cam.x - cw / 2 / z - 2) | 0, wx1 = Math.min(W - 1, cam.x + cw / 2 / z + 2) | 0;
    const wy0 = Math.max(0, cam.y - ch / 2 / z - 2) | 0, wy1 = Math.min(H - 1, cam.y + ch / 2 / z + 2) | 0;
    for (let y = wy0; y <= wy1; y += step) for (let x = wx0; x <= wx1; x += step) {
      const tt = S.tiles[y * W + x];
      if (tt !== T_WATER && tt !== T_DEEP) continue;
      const ph = Math.sin(t * 0.0022 + x * 0.72 + y * 1.28);
      if (ph < 0.2) continue;
      const a = (ph * 0.55) * (tt === T_WATER ? 0.55 : 0.38);
      ctx.fillStyle = tt === T_WATER ? 'rgba(198,218,252,' + a.toFixed(2) + ')' : 'rgba(150,182,230,' + a.toFixed(2) + ')';
      ctx.fillRect(x + 0.12 + ph * 0.15, y + 0.18 + ((x * 0.37) % 0.28), 0.18, 0.1);
    }
  }

  // 森林苹果（放大时可见；被摘走的树不显示，等待再生）
  if (fine) {
    const ax0 = Math.max(0, cam.x - cw / 2 / z - 1) | 0, ax1 = Math.min(W - 1, cam.x + cw / 2 / z + 1) | 0;
    const ay0 = Math.max(0, cam.y - ch / 2 / z - 1) | 0, ay1 = Math.min(H - 1, cam.y + ch / 2 / z + 1) | 0;
    for (let y = ay0; y <= ay1; y++) for (let x = ax0; x <= ax1; x++) {
      if (S.tiles[y * W + x] !== T_FOREST) continue;
      if (S.apples.has(x + ',' + y)) continue;
      ctx.fillStyle = '#e23c2a';
      ctx.fillRect(x + 0.3, y + 0.35, 0.15, 0.15);
      ctx.fillRect(x + 0.62, y + 0.58, 0.15, 0.15);
    }
  }

  // 建筑（像素小屋，屋顶按种族色；议事厅随文明阶段变大并挂旗）
  for (const b of S.buildings) {
    const spr = buildingSprite(b.race, b.hall);
    let stage = 0;
    if (b.hall) {
      const v = S.villages.find(vv => vv.buildings.includes(b));
      stage = v ? (v.stage || 0) : 0;
    }
    const size = b.hall ? 1.2 + stage * 0.15 : 0.9;
    ctx.drawImage(spr, b.x + 0.5 - size / 2, b.y + 0.62 - size + 0.1, size, size);
    if (b.hall && stage >= 2) { // 城镇以上：顶旗
      const fx = b.x + 0.5, fy = b.y + 0.62 - size + 0.05;
      ctx.fillStyle = RACES[b.race] ? RACES[b.race].color : '#fff';
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + size * 0.32, fy + size * 0.12); ctx.lineTo(fx, fy + size * 0.24); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#3a2612'; ctx.lineWidth = 0.03;
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy + size * 0.24); ctx.stroke();
    }
    if (b.hall && stage >= 3) { // 王国：金色描边
      ctx.strokeStyle = '#e8c15a'; ctx.lineWidth = 0.05;
      ctx.strokeRect(b.x + 0.5 - size / 2, b.y + 0.62 - size + 0.1, size, size);
    }
  }

  // 实体
  for (const e of S.entities) {
    if (e.type === 'corpse') { // 像素骨架横躺
      ctx.fillStyle = '#6b4a35';
      ctx.fillRect(e.x - 0.2, e.y - 0.06, 0.12, 0.12);
      ctx.fillRect(e.x - 0.05, e.y - 0.06, 0.3, 0.12);
      ctx.fillRect(e.x - 0.05, e.y + 0.08, 0.1, 0.1);
      ctx.fillRect(e.x + 0.1, e.y + 0.08, 0.1, 0.1);
      continue;
    }
    if (e.type === 'meteor') {
      const mx = e.px + (e.x - e.px) * alpha, my = e.py + (e.y - e.py) * alpha;
      const t = performance.now();
      // 炽热尾迹：白芯 → 橙 → 红，沿下落方向递减（运动模糊）
      for (let i = 0; i < 6; i++) {
        const off = i * 0.6;
        const a = Math.max(0.05, 0.6 - i * 0.1);
        const col = i < 2 ? '255,238,205' : i < 4 ? '255,140,50' : '255,70,20';
        ctx.fillStyle = 'rgba(' + col + ',' + a.toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(mx, my - off, 0.55 - i * 0.07, 0, 6.29); ctx.fill();
      }
      // 陨石块：深灰多边形（顶点由 id 伪随机固定），缓慢自旋 + 熔岩裂纹脉动
      const s = 0.62;
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(e.id * 0.7 + t * 0.006);
      ctx.beginPath();
      for (let k = 0; k < 7; k++) {
        const ang = k / 7 * 6.28, rr = s * (0.78 + 0.25 * Math.abs(Math.sin(e.id * 3 + k * 1.7)));
        const px = Math.cos(ang) * rr, py = Math.sin(ang) * rr;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = '#3a2f2c'; ctx.fill();
      ctx.strokeStyle = '#241b18'; ctx.lineWidth = 0.05; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,120,40,' + (0.45 + Math.sin(t * 0.02 + e.id) * 0.3).toFixed(2) + ')';
      ctx.lineWidth = 0.08;
      ctx.beginPath(); ctx.moveTo(-0.22, 0); ctx.lineTo(0.08, -0.14); ctx.lineTo(0.28, 0.04); ctx.stroke();
      ctx.restore();
      continue;
    }
    if (e.type === 'tornado') {
      const mx = e.px + (e.x - e.px) * alpha, my = e.py + (e.y - e.py) * alpha;
      const t = performance.now();
      // 底部旋转沙尘（扩散椭圆，两圈反向错相）
      ctx.drawImage(DUST, mx - 0.75, my - 0.12, 1.5, 0.5);
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = 'rgba(150,130,110,' + (0.13 - k * 0.03).toFixed(2) + ')';
        ctx.beginPath();
        ctx.ellipse(mx, my + 0.05, 0.95 + k * 0.32, 0.36, t * 0.004 + k * 2.1, 0, 6.29);
        ctx.fill();
      }
      // 旋转漏斗云：顶部细窄 → 底部宽阔，层间转速递增，明暗渐变
      const segs = 8;
      for (let i = 0; i < segs; i++) {
        const yy = my - 1.2 + i / (segs - 1) * 1.1;
        const rw = (0.08 + (i / segs) * 0.68) * (1 + Math.sin(i * 1.7 + t * 0.013) * 0.12);
        const v = 160 - i * 10;
        ctx.strokeStyle = 'rgba(' + (v + 40) + ',' + (v + 18) + ',' + v + ',' + (0.6 - i * 0.03).toFixed(2) + ')';
        ctx.lineWidth = 0.16 + i * 0.02;
        ctx.beginPath();
        const sp = 10;
        for (let k = 0; k <= sp; k++) {
          const a = k / sp * 6.28 + t * 0.018 * (1 + i * 0.22);
          const rr = rw * (0.5 + 0.5 * Math.sin(a + i));
          const px = mx + Math.cos(a) * rr, py = yy + Math.sin(a) * rr;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      // 顶部云盖
      ctx.fillStyle = 'rgba(175,170,165,0.5)';
      ctx.beginPath(); ctx.ellipse(mx, my - 1.2, 0.62, 0.28, 0, 0, 6.29); ctx.fill();
      continue;
    }
    if (e.type === 'volcano') {
      ctx.drawImage(VOLCANO, e.x - 0.8, e.y - 0.75, 1.6, 1.5);
      const gp = 0.5 + Math.sin(performance.now() * 0.012 + e.x * 3) * 0.35;
      ctx.fillStyle = 'rgba(255,120,30,' + Math.max(0.15, gp).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(e.x, e.y - 0.5, 0.2, 0, 6.29); ctx.fill();
      continue;
    }
    if (e.type !== 'creature') continue;
    const R = RACES[e.race];
    if (!R) continue; // 旧存档中已删除种族的实体安全跳过
    const s = e.child ? 0.62 : 1;
    const r = (R.big ? 1.5
      : R.race === 'wolf' ? 0.6
      : R.race === 'sheep' || R.race === 'cow' ? 0.66
      : R.race === 'bear' ? 0.95
      : 0.52) * s;
    if (r * z < 0.5) continue;
    // 脚下阴影（仅龙保留，其他生物去掉以减少视觉干扰）
    if (R.big && r * z > 1.2) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath(); ctx.ellipse(e.x, e.y + r * 0.6, r * 0.95, r * 0.38, 0, 0, 6.29); ctx.fill();
    }
    const bob = Math.sin(e.anim * 2.4) * (R.big ? 0.09 : 0.035);
    const px = e.px + (e.x - e.px) * alpha, py = (e.py + (e.y - e.py) * alpha) + bob;
    // 像素 sprite（预渲染，硬边放大；按朝向镜像）
    const spr = SPRITES[e.race][e.sex] || SPRITES[e.race].m;
    const ss = (R.big ? 2.4 : 1.3) * s;
    if (Math.cos(e.dir) < 0) {
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(-1, 1);
      ctx.drawImage(spr, -ss / 2, -ss / 2, ss, ss);
      ctx.restore();
    } else {
      ctx.drawImage(spr, px - ss / 2, py - ss / 2, ss, ss);
    }
    // 村庄势力点
    if (e.village != null) {
      const v = S.villages.find(vv => vv.id === e.village);
      if (v) { ctx.fillStyle = v.color; ctx.beginPath(); ctx.arc(px, py - ss * 0.72, 0.13, 0, 6.29); ctx.fill(); }
    }
    // 感染
    if (e.infection > 0) {
      ctx.strokeStyle = 'rgba(120,220,60,0.8)'; ctx.lineWidth = 0.07;
      ctx.beginPath(); ctx.arc(px, py, ss / 2 + 0.12, 0, 6.29); ctx.stroke();
    }
    // 血条（受伤才显示；受击瞬间闪白高亮）
    if (e.hp < e.maxHp * 0.98) {
      if (e.hurtT > 0) e.hurtT -= rdt;
      const w = ss * 1.7, h = 0.13;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(px - w / 2, py - ss / 2 - 0.16, w, h);
      const hp = clamp(e.hp / e.maxHp, 0, 1);
      ctx.fillStyle = hp > 0.5 ? '#5bd75b' : hp > 0.25 ? '#e0b13a' : '#e05555';
      ctx.fillRect(px - w / 2 + 0.02, py - ss / 2 - 0.14, (w - 0.04) * hp, h - 0.04);
      if (e.hurtT > 0) { // 刚挨打：血条闪白
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px - w / 2 + 0.02, py - ss / 2 - 0.14, (w - 0.04) * hp, h - 0.04);
        ctx.globalAlpha = 1;
      }
    }
  }

  // 选中高亮
  if (S.selected) {
    const s = S.selected;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 0.08;
    if (s.type === 'creature') {
      ctx.beginPath(); ctx.arc(s.x, s.y, 0.62, 0, 6.29); ctx.stroke();
    } else if (s.hall !== undefined) {
      ctx.strokeRect(s.x + 0.5 - 0.5, s.y + 0.62 - 0.7, 1.0, 0.8);
    }
  }

  // 村庄名（放大视角时显示，字随 zoom 反向缩放保持屏幕大小）
  if (z > 3.5 && S.villages.length) {
    ctx.font = (12 / z) + 'px sans-serif';
    ctx.textAlign = 'center';
    for (const v of S.villages) {
      ctx.fillStyle = v.color;
      ctx.fillText(v.name || '', v.x + 0.5, v.y - 1.5);
    }
    ctx.textAlign = 'left';
  }

  // 王国首领皇冠（放大视角时显示）
  if (z > 2) {
    for (const v of S.villages) {
      const L = v.leader;
      if (L && !L.dead) ctx.drawImage(CROWN, L.x - 0.3, L.y - 1.15, 0.6, 0.6);
    }
  }

  // 战斗特效（浮动伤害 / 挥砍 / 爪痕 / 震荡环 / 龙炎爆）
  for (let i = S.fx.length - 1; i >= 0; i--) {
    const f = S.fx[i];
    f.t += rdt;
    if (f.t >= f.life) { S.fx.splice(i, 1); continue; }
    const p = f.t / f.life, a = 1 - p;
    if (f.kind === 'dmg') {
      ctx.globalAlpha = Math.min(1, a * 1.5);
      ctx.font = 'bold ' + (11 / z) + 'px sans-serif'; // 缩放取反，保持屏幕大小
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(15,8,0,0.85)'; ctx.lineWidth = 2.4 / z;
      ctx.strokeText(f.txt, f.x, f.y - p * 0.85);
      ctx.fillStyle = f.color;
      ctx.fillText(f.txt, f.x, f.y - p * 0.85);
      ctx.textAlign = 'left';
    } else if (f.kind === 'slash') {
      ctx.globalAlpha = a;
      ctx.strokeStyle = f.color; ctx.lineWidth = 0.13;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 0.4 + p * 0.4, f.dir - 1.2, f.dir + 0.7 + p * 0.5);
      ctx.stroke();
    } else if (f.kind === 'claw') {
      ctx.globalAlpha = a;
      ctx.strokeStyle = f.color; ctx.lineWidth = 0.07;
      for (let k = -1; k <= 1; k++) {
        const d = f.dir + k * 0.42;
        ctx.beginPath();
        ctx.moveTo(f.x + Math.cos(f.dir) * 0.15, f.y + Math.sin(f.dir) * 0.15);
        ctx.lineTo(f.x + Math.cos(d) * (0.3 + p * 0.18), f.y + Math.sin(d) * (0.3 + p * 0.18));
        ctx.stroke();
      }
    } else if (f.kind === 'ring') {
      ctx.globalAlpha = a;
      ctx.strokeStyle = f.color; ctx.lineWidth = 0.11;
      ctx.beginPath(); ctx.arc(f.x, f.y, 0.14 + p * 0.55, 0, 6.29); ctx.stroke();
    } else if (f.kind === 'boom') {
      ctx.globalAlpha = a;
      ctx.strokeStyle = f.color; ctx.lineWidth = 0.28;
      ctx.beginPath(); ctx.arc(f.x, f.y, 0.2 + p * 1.0, 0, 6.29); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  // 粒子
  for (const p of S.particles) {
    if (!fine && p.size * z < 0.5) continue;
    const a = 1 - p.t / p.life;
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;

  // 甘霖雨滴
  if (fine) for (const rn of S.rains) {
    for (let i = 0; i < 6; i++) {
      const a = rnd(0, 6.28), rr = Math.sqrt(Math.random()) * rn.r;
      ctx.strokeStyle = 'rgba(120,180,255,0.35)'; ctx.lineWidth = 0.05;
      ctx.beginPath();
      ctx.moveTo(rn.x + Math.cos(a) * rr, rn.y + Math.sin(a) * rr);
      ctx.lineTo(rn.x + Math.cos(a) * rr, rn.y + Math.sin(a) * rr + 0.3);
      ctx.stroke();
    }
  }
  // 画笔范围预览（鼠标在画布上且非平移时显示，虚线圈/框示意笔刷）
  if (input.mouse.in && !input.panning) {
    const z2 = cam.zoom;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.5 / z2;
    ctx.setLineDash([3 / z2, 2.5 / z2]);
    ctx.strokeRect(input.mouse.x - S.brush - 0.5, input.mouse.y - S.brush - 0.5, S.brush * 2 + 1, S.brush * 2 + 1);
    ctx.setLineDash([]);
  }
  ctx.restore();

  // 闪电特效（屏幕空间）
  for (let i = S.lfx.length - 1; i >= 0; i--) {
    const L = S.lfx[i];
    L.t -= rdt;
    const sx = (L.x - cam.x) * z + cw / 2, sy = (L.y - cam.y) * z + ch / 2;
    ctx.strokeStyle = 'rgba(255,255,255,' + clamp(L.t / 0.3, 0, 1).toFixed(2) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    const pts = [[sx, 0]];
    for (let k = 1; k <= 6; k++) {
      const nx = sx + rnd(-14, 14), ny = ch * k / 6;
      ctx.lineTo(nx, ny); pts.push([nx, ny]);
    }
    ctx.stroke();
    // 像素节点
    ctx.fillStyle = 'rgba(255,255,255,' + clamp(L.t / 0.3, 0, 1).toFixed(2) + ')';
    for (const [nx, ny] of pts) ctx.fillRect(nx - 1.5, ny - 1.5, 3, 3);
    ctx.strokeStyle = 'rgba(160,220,255,' + clamp(L.t / 0.3, 0, 1).toFixed(2) + ')';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (L.t <= 0) S.lfx.splice(i, 1);
  }
}
