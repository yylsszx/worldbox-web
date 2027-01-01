import { W, H, MAX_VILLAGE, PER_HOUSE, STAGES, T_WATER, T_DEEP, T_LAVA, T_STONE, T_SNOW } from '../core/constants.js';
import { S } from '../core/state.js';
import { clamp, rnd, dist2 } from '../core/utils.js';
import { RACES, SMART } from './races.js';
import { burst } from '../render/particles.js';
import { logEvent } from '../ui/log.js';

const MAX_HOUSES = [6, 10, 15, 22]; // 各文明阶段房屋上限
function stageOf(pop) {
  let s = 0;
  for (let i = STAGES.length - 1; i > 0; i--) if (pop >= STAGES[i].min) { s = i; break; }
  return s;
}

// 村庄命名（中文风格，按种族取名）
const VILLAGE_NAMES = {
  human: ['格林', '橡木', '河谷', '白石', '晨露', '金穗', '风车', '杉木'],
  elf: ['银叶', '月影', '翡翠', '星语', '晨雾', '流萤', '青苔', '夜歌'],
  dwarf: ['铁炉', '石锤', '熔岩', '金矿', '深岩', '锻火', '矿脉', '铜须'],
  orc: ['血牙', '裂颅', '骨堆', '战吼', '碎骨', '黑石', '屠场', '角裂'],
};
function villageName(race) {
  const pool = VILLAGE_NAMES[race] || VILLAGE_NAMES.human;
  return pool[(Math.random() * pool.length) | 0] + '村';
}

export function joinVillage(e) {
  if (e.type !== 'creature' || !RACES[e.race] || RACES[e.race].diet === 'carn' || !SMART.includes(e.race)) return;
  let best = null, bd = 1e9;
  for (const v of S.villages) {
    if (v.race !== e.race) continue;
    const d = dist2(v.x, v.y, e.x, e.y);
    if (d < bd) { bd = d; best = v; }
  }
  if (best && bd < 18 * 18) { e.village = best.id; return; }
  if (S.villages.length >= MAX_VILLAGE) return;
  const v = {
    id: S.nextVillage++, race: e.race, color: RACES[e.race].color,
    name: villageName(e.race),
    x: e.x, y: e.y, pop: 1, buildings: [], buildCd: 3, stage: 0, leader: null,
  };
  const hall = { x: Math.round(e.x), y: Math.round(e.y), race: e.race, hall: true, hp: 50 };
  S.buildings.push(hall); v.buildings.push(hall);
  S.villages.push(v);
  logEvent('🏘️ ' + RACES[e.race].name + '族建立了「' + v.name + '」');
  e.village = v.id;
}
export function tickVillages(dt) {
  const counts = {}, members = {};
  for (const e of S.entities) if (e.type === 'creature' && e.village != null) {
    counts[e.village] = (counts[e.village] || 0) + 1;
    (members[e.village] = members[e.village] || []).push(e);
  }
  for (const v of S.villages) {
    v.pop = counts[v.id] || 0;
    // 王国首领：最年长的成年文明成员（人口≥3），死亡/离村则重选
    if (v.leader && (v.leader.dead || v.leader.village !== v.id)) v.leader = null;
    if (!v.leader && SMART.includes(v.race) && v.pop >= 3) {
      let best = null, maxAge = 0;
      for (const e of (members[v.id] || [])) {
        if (!e.dead && e.age >= e.mature && e.age > maxAge) { best = e; maxAge = e.age; }
      }
      v.leader = best;
      if (best) logEvent('👑 ' + RACES[v.race].name + '族的「' + v.name + '」选出首领');
    }
    // 文明阶段推进/回落
    const ns = stageOf(v.pop);
    if (ns !== (v.stage || 0)) {
      if (ns > (v.stage || 0)) logEvent('🏰 ' + RACES[v.race].name + '族建立了' + STAGES[ns].name);
      else logEvent('💀 ' + RACES[v.race].name + '族的' + STAGES[(v.stage || 0)].name + '衰落为' + STAGES[ns].name);
      v.stage = ns;
    }
    // 废弃村庄：人口归零后建筑随时间逐渐坍塌，最终整村荒废。
    // 不再让“鬼村”永久占用村庄名额（MAX_VILLAGE），30 个 tick 拆一栋，
    // 期间新投放的同族生物仍可入村复兴。
    if (v.pop === 0 && v.buildings.length) {
      v.ruinT = (v.ruinT || 0) + dt;
      if (v.ruinT >= 30) {
        v.ruinT = 0;
        const b = v.buildings.shift();
        const bi = S.buildings.indexOf(b);
        if (bi >= 0) S.buildings.splice(bi, 1);
        burst(b.x, b.y, '#b08050', 6);
      }
    } else v.ruinT = 0;
    v.buildCd -= dt;
    // 拥挤驱动建房：人口达到房屋承载即扩建（与繁殖抑制同阈值，避免卡死）
    if (v.pop >= v.buildings.length * PER_HOUSE && v.buildings.length < MAX_HOUSES[v.stage] && v.buildCd <= 0 && SMART.includes(v.race)) {
      v.buildCd = 5 + Math.random() * 6;
      // 找一个成年闲逛村民当建造者
      let builder = null;
      for (const e of S.entities) {
        if (e.type === 'creature' && e.race === v.race && e.village === v.id &&
            e.age >= e.mature && e.state === 'wander') { builder = e; break; }
      }
      const spot = findBuildSpot(v);
      if (!spot) continue;
      if (builder) { builder.state = 'build'; builder.tx = spot.x; builder.ty = spot.y; builder.target = null; }
      else finishBuild(v, spot);
    }
  }
}
// 从现有建筑（优先议事厅）向外找合法空地，形成城镇蔓延；近处被地形围住时逐级扩大
function findBuildSpot(v) {
  const anchors = v.buildings;
  if (!anchors.length) return null;
  for (const radius of [4, 8, 12]) {
    for (let i = 0; i < 30; i++) {
      const a = anchors[(Math.random() * anchors.length) | 0];
      const ang = Math.random() * 6.283;
      const r = Math.random() * radius;
      const bx = (a.x + Math.cos(ang) * r) | 0;
      const by = (a.y + Math.sin(ang) * r) | 0;
      if (bx < 1 || by < 1 || bx >= W - 1 || by >= H - 1) continue;
      const tt = S.tiles[by * W + bx];
      if (tt === T_WATER || tt === T_DEEP || tt === T_LAVA || tt === T_STONE || tt === T_SNOW) continue;
      if (S.buildings.some(b => b.x === bx && b.y === by)) continue;
      return { x: bx, y: by };
    }
  }
  return null;
}
export function finishBuild(v, pos) {
  const b = { x: pos.x, y: pos.y, race: v.race, hall: false, hp: 40 };
  S.buildings.push(b); v.buildings.push(b);
}
export function damageBuilding(x, y, dmg) {
  for (let i = S.buildings.length - 1; i >= 0; i--) {
    const b = S.buildings[i];
    if (Math.abs(b.x - x) <= 1.2 && Math.abs(b.y - y) <= 1.2) {
      b.hp -= dmg;
      if (b.hp <= 0) {
        burst(b.x, b.y, '#b08050', 6);
        const v = S.villages.find(vv => vv.buildings.includes(b));
        if (v) v.buildings = v.buildings.filter(xx => xx !== b);
        S.buildings.splice(i, 1);
      }
    }
  }
}
