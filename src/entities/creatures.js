import { W, H, MAX_ENT, PER_HOUSE, APPLE_GROW, T_DEEP, T_WATER, T_LAVA, T_STONE, T_FOREST, T_SNOW, T_GRASS } from '../core/constants.js';
import { S } from '../core/state.js';
import { clamp, rnd, dist2, tileAt, inBounds } from '../core/utils.js';
import { RACES, SMART, isEnemy } from './races.js';
import { joinVillage, finishBuild } from './villages.js';
import { burst, smoke } from '../render/particles.js';
import { hitFx } from '../render/fx.js';
import { ignite } from '../events/fires.js';
import { sfx } from '../ui/audio.js';

export function spawnCreature(race, x, y, parentId) {
  if (S.entities.length >= MAX_ENT) return null;
  const R = RACES[race];
  const e = {
    id: S.nextId++, type: 'creature', race,
    x: clamp(x, 0.5, W - 0.5), y: clamp(y, 0.5, H - 0.5),
    px: clamp(x, 0.5, W - 0.5), py: clamp(y, 0.5, H - 0.5), // 渲染插值用上一位置
    parentId: parentId || 0, // 血亲约束：避免近亲繁殖
    dir: Math.random() * 6.283, hp: R.maxHp, maxHp: R.maxHp,
    hunger: rnd(55, 90), age: R.mature * rnd(0.9, 1.1), ageMax: R.lifespan * rnd(0.8, 1.3),
    mature: R.mature * rnd(0.9, 1.1), sex: Math.random() < 0.5 ? 'f' : 'm',
    pregnant: false, pregT: 0, mateCd: rnd(5, R.mateCd), thinkCd: rnd(0.5, 2.5),
    state: 'wander', target: null, tx: 0, ty: 0,
    village: null, infection: 0, child: false, anim: Math.random() * 6.28,
  };
  S.entities.push(e);
  joinVillage(e);
  return e;
}
export function spawnCorpse(x, y, race) {
  if (S.entities.length >= MAX_ENT) return;
  S.entities.push({
    id: S.nextId++, type: 'corpse', race,
    x, y, px: x, py: y, hp: 1, food: 40, decay: 90, age: 0,
  });
}
export function killEntity(e, silent) {
  if (e.dead) return;
  if (e.type === 'creature') {
    const t = tileAt(e.x, e.y);
    if (t !== T_WATER && t !== T_DEEP && t !== T_LAVA && !silent) spawnCorpse(e.x, e.y, e.race);
    // 出生点小血粒子
    burst(e.x, e.y, RACES[e.race] ? RACES[e.race].color : '#888', 4);
  }
  sfx('pop');
  e.dead = true;
}

export function entitiesNear(x, y, r) {
  // 遍历全部（实体量级可接受，提前跳出）
  const r2 = r * r, out = [];
  for (const e of S.entities) {
    const dx = e.x - x, dy = e.y - y;
    if (dx * dx + dy * dy <= r2) out.push(e);
  }
  return out;
}
function nearestThreat(e, r) {
  let best = null, bd = r * r;
  for (const o of S.entities) {
    if (o.dead || o === e || o.type !== 'creature') continue;
    const dx = o.x - e.x, dy = o.y - e.y, d = dx * dx + dy * dy;
    if (d < bd && isEnemy(o, e)) { bd = d; best = o; }
  }
  return best;
}
function nearestPrey(e, r) {
  let best = null, bd = r * r;
  for (const o of S.entities) {
    if (o.dead || o === e || o.type !== 'creature') continue;
    const dx = o.x - e.x, dy = o.y - e.y, d = dx * dx + dy * dy;
    if (d < bd && isEnemy(e, o)) { bd = d; best = o; }
  }
  return best;
}
function nearestMate(e, r) {
  let best = null, bd = r * r;
  for (const o of S.entities) {
    if (o.dead || o === e || o.type !== 'creature' || o.race !== e.race || o.sex === e.sex) continue;
    if (o.age < o.mature || o.pregnant || o.child) continue;
    if (o.hp < o.maxHp * 0.3) continue; // 濒死不繁殖
    // 血亲约束：不找父母/子女/同胞
    if (o.parentId === e.id || e.parentId === o.id || (o.parentId && o.parentId === e.parentId)) continue;
    const dx = o.x - e.x, dy = o.y - e.y, d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}
function nearestForest(e, r) {
  // 植物食物源：优先找有苹果的树，其次森林/草地野果
  let bx = -1, by = -1, bd = r * r;
  let fx = -1, fy = -1, fd = r * r;
  for (let i = 0; i < 40; i++) {
    const x = clamp(Math.round(e.x + rnd(-r, r)), 0, W - 1);
    const y = clamp(Math.round(e.y + rnd(-r, r)), 0, H - 1);
    const t = S.tiles[y * W + x];
    if (t === T_FOREST && !S.apples.has(x + ',' + y)) { // 有苹果的树
      const d = (x - e.x) ** 2 + (y - e.y) ** 2;
      if (d < fd) { fd = d; fx = x; fy = y; }
    }
    if (t === T_FOREST || t === T_GRASS) {
      const d = (x - e.x) ** 2 + (y - e.y) ** 2;
      if (d < bd) { bd = d; bx = x; by = y; }
    }
  }
  if (fx >= 0) return { x: fx, y: fy };
  return bx < 0 ? null : { x: bx, y: by };
}
function nearestCorpse(e, r) {
  let best = null, bd = r * r;
  for (const o of S.entities) {
    if (o.dead || o.type !== 'corpse') continue;
    const dx = o.x - e.x, dy = o.y - e.y, d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}

// 村庄拥挤判定：人口已超过房屋承载（需建房扩容后才能继续繁殖）
function isOvercrowded(e) {
  if (e.village == null) return false;
  const v = S.villages.find(vv => vv.id === e.village);
  return v ? v.pop >= v.buildings.length * PER_HOUSE : false;
}

// 最近的同类（群居判断）
function nearestKindred(e, r) {
  let best = null, bd = r * r;
  for (const o of S.entities) {
    if (o.dead || o === e || o.type !== 'creature' || o.race !== e.race) continue;
    const dx = o.x - e.x, dy = o.y - e.y, d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}
function decide(e) {
  const R = RACES[e.race];
  // 灾害威胁：附近的天灾一律逃离（龙卷风/火山/陨石）
  for (const o of S.entities) {
    if (o.dead || (o.type !== 'tornado' && o.type !== 'volcano' && o.type !== 'meteor')) continue;
    const dx = o.x - e.x, dy = o.y - e.y;
    if (dx * dx + dy * dy < 49) { e.state = 'flee'; e.target = o; return; }
  }
  // 威胁处理：弱小的逃跑，能打的进攻
  const threat = nearestThreat(e, 8);
  if (threat) {
    const tAtk = RACES[threat.race] ? RACES[threat.race].atk : 99;
    if (R.atk === 0 || R.atk < tAtk * 0.7 || e.hp < e.maxHp * 0.32) {
      e.state = 'flee'; e.target = threat; return;
    }
    e.state = 'attack'; e.target = threat; return;
  }
  // 狩猎/觅食（阈值较高，生物会主动出去找苹果/野果/猎物，不会原地饿死）
  if (e.hunger < 70) {
    if (R.diet === 'carn') {
      const prey = nearestPrey(e, 12);
      if (prey) { e.state = 'attack'; e.target = prey; return; }
    } else if (R.diet === 'omn' && e.hunger < 50) {
      const prey = nearestPrey(e, 10);
      if (prey) { e.state = 'attack'; e.target = prey; return; }
    }
    const corpse = nearestCorpse(e, 14);
    if (corpse) { e.state = 'seekCorpse'; e.target = corpse; return; }
    if (R.diet !== 'carn') {
      const f = nearestForest(e, 14);
      if (f) { e.state = 'seekFood'; e.tx = f.x + 0.5; e.ty = f.y + 0.5; e.target = null; return; }
    }
  }
  // 繁殖（村庄拥挤时抑制，先扩容建房才能继续增长）
  if (e.age >= e.mature && e.mateCd <= 0 && !e.pregnant && !isOvercrowded(e)) {
    const mate = nearestMate(e, 12);
    if (mate && S.entities.length < MAX_ENT - 4) { e.state = 'mate'; e.target = mate; return; }
  }
  // 群居：羊/牛/狼/熊趋向最近的同类（形成群落，不散开太远）
  if (e.race !== 'dragon' && !SMART.includes(e.race)) {
    const kindred = nearestKindred(e, 12);
    if (kindred && dist2(kindred.x, kindred.y, e.x, e.y) > 4) {
      e.state = 'follow'; e.target = kindred; return;
    }
  }
  // 游荡
  e.state = 'wander';
}

function moveToward(e, dx, dy, spd, dt) {
  if (dx === 0 && dy === 0) return;
  const d = Math.hypot(dx, dy);
  e.dir = Math.atan2(dy, dx);
  let s = spd * dt;
  const cur = tileAt(e.x, e.y);
  const curInWater = cur === T_WATER || cur === T_DEEP;
  const big = !!RACES[e.race].big;
  // 地形对移动的影响：浅水可涉水（大幅减速）、深水挣扎、雪地/山地/森林减速
  if (curInWater) s *= 0.3;
  else if (cur === T_SNOW) s *= 0.8;
  else if (cur === T_STONE) s *= 0.72;
  else if (cur === T_FOREST) s *= 0.92;
  const nx = e.x + (dx / d) * s, ny = e.y + (dy / d) * s;
  const nt = tileAt(nx, ny);
  // 深水（海/大湖）是非龙生物的硬障碍：沿岸边滑动绕过，避免被河困死
  if (!big && !curInWater && nt === T_DEEP) {
    const nxOnly = e.x + (dx / d) * s;
    const nyOnly = e.y + (dy / d) * s;
    if (tileAt(nxOnly, e.y) !== T_DEEP) { e.x = clamp(nxOnly, 0.2, W - 0.2); return; }
    if (tileAt(e.x, nyOnly) !== T_DEEP) { e.y = clamp(nyOnly, 0.2, H - 0.2); }
    return;
  }
  e.x = clamp(nx, 0.2, W - 0.2); e.y = clamp(ny, 0.2, H - 0.2);
}

export function tickEntity(e, dt) {
  if (e.type === 'corpse') { // 尸体腐烂
    e.decay -= dt; e.age += dt;
    if (e.decay <= 0) e.dead = true;
    return;
  }
  const R = RACES[e.race];
  // 基础状态
  e.age += dt; e.mateCd -= dt; e.thinkCd -= dt; e.anim += dt;
  if (e.pregnant) {
    e.pregT += dt;
    if (e.pregT >= R.preg) {
      e.pregnant = false;
      const b = spawnCreature(e.race, e.x + rnd(-1, 1), e.y + rnd(-1, 1), e.id);
      if (b) { b.age = -rnd(2, 5); b.child = true; b.hp = Math.max(2, R.maxHp * 0.4); }
    }
  }
  // 饥饿
  e.hunger -= 0.32 * dt * (R.diet === 'carn' ? 0.9 : 1);
  if (e.hunger <= 0) { e.hp -= 2.2 * dt; e.hunger = 0; }
  // 环境伤害
  const t = tileAt(e.x, e.y);
  if (t === T_LAVA) e.hp -= 8 * dt;
  const fk = Math.round(e.x) + ',' + Math.round(e.y);
  if (S.fires.has(fk)) e.hp -= 2.5 * dt;
  // 瘟疫
  if (e.infection > 0) {
    e.infection -= dt; e.hp -= 1.6 * dt;
    if (Math.random() < 0.05) {
      const ns = entitiesNear(e.x, e.y, 2);
      for (const o of ns) if (o.type === 'creature' && o !== e && o.infection <= 0 && Math.random() < 0.3) o.infection = 12;
    }
  }
  // 自然恢复
  if (e.hunger > 60 && e.infection <= 0) e.hp = Math.min(e.maxHp, e.hp + 0.06 * dt * (R.maxHp / 22));
  // 衰老
  if (e.age > e.ageMax) e.hp -= 1.5 * dt;
  // 幼体成年（年龄已在上面累加一次，这里只判断是否跨过 0 岁）
  if (e.child && e.age >= 0) { e.child = false; e.age = Math.max(0.01, e.age); }

  if (e.hp <= 0) { killEntity(e); return; }

  // 决策（建造/进食中的村民专心完成，不被反复打断）
  if (e.thinkCd <= 0) {
    e.thinkCd = rnd(1.2, 3);
    if (!e.child && e.state !== 'build' && e.state !== 'eat') decide(e);
    else if (e.child) e.state = 'wander';
  }

  const spd = R.speed * (e.child ? 0.7 : 1);
  switch (e.state) {
    case 'follow': { // 聚群：跟随最近的同类
      const o = e.target;
      if (!o || o.dead || o.race !== e.race) { e.state = 'wander'; break; }
      const d2v = dist2(o.x, o.y, e.x, e.y);
      if (d2v < 2) { e.state = 'wander'; break; }
      moveToward(e, o.x - e.x, o.y - e.y, spd, dt);
      break;
    }
    case 'wander': {
      if (Math.random() < 0.18) e.dir += rnd(-1.1, 1.1);
      const t2 = tileAt(e.x, e.y);
      const inWater = t2 === T_WATER || t2 === T_DEEP;
      // 水里挣扎回岸
      if (inWater) {
        let gx = 0, gy = 0;
        for (let a = 0; a < 8; a++) {
          const nx = e.x + Math.cos(a * 0.785) * 4, ny = e.y + Math.sin(a * 0.785) * 4;
          if (inBounds(nx | 0, ny | 0)) {
            const nt = S.tiles[(ny | 0) * W + (nx | 0)];
            if (nt !== T_WATER && nt !== T_DEEP) { gx += Math.cos(a * 0.785); gy += Math.sin(a * 0.785); }
          }
        }
        if (gx || gy) { e.dir = Math.atan2(gy, gx); }
        else e.dir += 0.3;
      }
      const nx = e.x + Math.cos(e.dir) * spd * dt, ny = e.y + Math.sin(e.dir) * spd * dt;
      const ttt = tileAt(nx, ny);
      // 陆地上的非龙生物不踏入深水（海/大湖）；浅水可涉水；水中生物继续挣扎回岸不受限
      if (!inWater && !RACES[e.race].big && ttt === T_DEEP) { e.dir += Math.PI + rnd(-0.4, 0.4); }
      else if (!inBounds(nx | 0, ny | 0)) e.dir += Math.PI;
      else if (ttt === T_STONE && Math.random() < 0.5) e.dir += rnd(-1.5, 1.5);
      e.x = clamp(e.x + Math.cos(e.dir) * spd * dt, 0.2, W - 0.2);
      e.y = clamp(e.y + Math.sin(e.dir) * spd * dt, 0.2, H - 0.2);
      break;
    }
    case 'seekFood': {
      const dx = e.tx - e.x, dy = e.ty - e.y;
      if (dx * dx + dy * dy < 1.2) { e.state = 'eat'; e.eatT = 2.5; e.foodX = Math.floor(e.tx); e.foodY = Math.floor(e.ty); }
      else moveToward(e, dx, dy, spd, dt);
      break;
    }
    case 'seekCorpse': {
      const c = e.target;
      if (!c || c.dead) { e.state = 'wander'; break; }
      const dx = c.x - e.x, dy = c.y - e.y;
      if (dx * dx + dy * dy < 1.2) { e.state = 'eat'; e.eatT = 2.5; e.foodX = Math.floor(c.x); e.foodY = Math.floor(c.y); }
      else moveToward(e, dx, dy, spd, dt);
      break;
    }
    case 'eat': {
      e.eatT -= dt;
      if (e.target && e.target.type === 'corpse' && !e.target.dead) {
        e.target.food -= 18 * dt;
        e.hunger += 18 * dt;
        if (e.target.food <= 0) e.target.dead = true;
      }
      if (e.eatT <= 0) {
        let gain = 20;
        const fx = e.foodX, fy = e.foodY;
        if (fx !== undefined && S.tiles[fy * W + fx] === T_FOREST && !S.apples.has(fx + ',' + fy)) { // 树上有苹果：采走，等再生
          S.apples.set(fx + ',' + fy, APPLE_GROW);
          gain += 30;
        }
        e.hunger = Math.min(100, e.hunger + gain);
        e.state = 'wander';
      }
      break;
    }
    case 'attack': {
      const o = e.target;
      if (!o || o.dead) { e.state = 'wander'; break; }
      const d2v = dist2(o.x, o.y, e.x, e.y);
      if (e.race === 'dragon' && d2v > 3.5) { // 巨龙远程喷火
        e.atkCd = (e.atkCd || 0) - dt;
        if (e.atkCd <= 0) {
          e.atkCd = 1.0;
          burst(o.x, o.y, '#ff7733', 8, 1.3);
          smoke(o.x, o.y, '#555', 2);
          for (let i = 0; i < 2; i++) ignite(Math.round(o.x + rnd(-1, 1)), Math.round(o.y + rnd(-1, 1)));
          o.hp -= 10;
          o.hurtT = 0.22;
          hitFx(e, o, 10);
          sfx('hit');
          if (o.hp <= 0) killEntity(o);
        }
      } else if (d2v > 1.6) moveToward(e, o.x - e.x, o.y - e.y, spd, dt);
      else {
        e.atkCd = (e.atkCd || 0) - dt;
        if (e.atkCd <= 0) {
          e.atkCd = 0.9;
          if (o.type === 'creature') {
            o.hp -= R.atk;
            o.hurtT = 0.22;
            hitFx(e, o, R.atk);
            sfx('hit');
            if (o.hp <= 0) killEntity(o);
          }
          if (o.type === 'corpse') { o.food -= 25; }
        }
      }
      break;
    }
    case 'flee': {
      const o = e.target;
      if (!o || o.dead) { e.state = 'wander'; break; }
      const dx = e.x - o.x, dy = e.y - o.y;
      moveToward(e, dx, dy, spd * 1.15, dt);
      break;
    }
    case 'mate': {
      const o = e.target;
      if (!o || o.dead) { e.state = 'wander'; break; }
      const d2v = dist2(o.x, o.y, e.x, e.y);
      if (d2v > 1.1) moveToward(e, o.x - e.x, o.y - e.y, spd, dt);
      else {
        e.mateCd = R.mateCd * rnd(0.8, 1.2);
        o.mateCd = R.mateCd * rnd(0.8, 1.2);
        if (e.sex === 'f') e.pregnant = true; else o.pregnant = true; // 只有雌性怀孕
        if (e.pregnant) e.pregT = 0; else o.pregT = 0;
        burst((e.x + o.x) / 2, (e.y + o.y) / 2, '#ffb0d0', 5);
        e.state = 'wander';
      }
      break;
    }
    case 'build': {
      e.buildT = (e.buildT || 0) + dt;
      if (e.buildT > 25) { e.buildT = 0; e.state = 'wander'; break; } // 长时间到不了则放弃，村庄重派
      const dx = e.tx - e.x, dy = e.ty - e.y;
      if (dx * dx + dy * dy < 1.2) {
        e.buildT = 0;
        const v = S.villages.find(vv => vv.id === e.village);
        if (v) finishBuild(v, { x: e.tx | 0, y: e.ty | 0 });
        e.state = 'wander';
      } else moveToward(e, dx, dy, spd, dt);
      break;
    }
  }
}
