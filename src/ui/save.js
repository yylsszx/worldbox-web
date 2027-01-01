import { W, H, SAVE_KEY, setWorldSize } from '../core/constants.js';
import { S, off } from '../core/state.js';
import { buildTileData } from '../world/tiles.js';
import { toast } from '../core/notify.js';

// 村庄序列化：leader 存为 id（实体引用直接存会因 target 链成环，导致
// “战斗中保存”必失败），buildings 存为全局建筑数组的下标（精确还原归属，
// 旧版按 7 格半径就近认领会把王国外围建筑错配/丢失）。
function dumpVillages() {
  return S.villages.map(v => ({
    id: v.id, race: v.race, color: v.color, name: v.name,
    x: v.x, y: v.y, pop: v.pop, buildCd: v.buildCd, stage: v.stage || 0,
    ruinT: v.ruinT || 0,
    buildingIdx: v.buildings.map(b => S.buildings.indexOf(b)),
    leaderId: v.leader ? v.leader.id : null,
  }));
}
export function saveGame() {
  try {
    const data = {
      v: 3, seed: S.seed, time: S.time,
      w: S.w, h: S.h,
      nextId: S.nextId, nextVillage: S.nextVillage,
      combat: S.combat,
      tiles: Array.from(S.tiles),
      entities: S.entities.map(e => ({
        id: e.id, type: e.type, race: e.race, x: e.x, y: e.y, dir: e.dir,
        hp: e.hp, maxHp: e.maxHp, hunger: e.hunger, age: e.age, ageMax: e.ageMax,
        mature: e.mature, sex: e.sex, pregnant: e.pregnant, pregT: e.pregT,
        mateCd: e.mateCd, thinkCd: e.thinkCd, state: e.state,
        tx: e.tx, ty: e.ty, targetId: e.target ? e.target.id : null,
        village: e.village, infection: e.infection, child: e.child,
        food: e.food, decay: e.decay, eatT: e.eatT || 0,
      })),
      buildings: S.buildings,
      villages: dumpVillages(),
      fires: Array.from(S.fires.values()),
      volcanoes: S.volcanoes,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    toast('✅ 世界已保存到浏览器');
  } catch (err) {
    toast('⚠️ 保存失败: ' + err.message);
  }
}
export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) { toast('⚠️ 没有找到存档'); return; }
    const d = JSON.parse(raw);
    // 尺寸：优先存档记录的尺寸；旧存档（无 w/h 字段）回退 240×240
    setWorldSize(d.w || 240, d.h || 240);
    S.w = W; S.h = H;
    off.width = W * 8; off.height = H * 8;
    if (!d.tiles || d.tiles.length !== W * H) { toast('⚠️ 存档数据损坏'); return; }
    S.tiles = Uint8Array.from(d.tiles);
    S.seed = d.seed; S.time = d.time;
    S.nextId = d.nextId; S.nextVillage = d.nextVillage;
    S.entities = []; S.buildings = []; S.villages = [];
    S.fires = new Map(); S.apples = new Map(); S.volcanoes = []; S.rains = [];
    S.particles = []; S.lfx = []; S.fx = [];
    S.disasters = [];
    const byId = {};
    for (const o of d.entities) {
      const e = {
        id: o.id, type: o.type, race: o.race, x: o.x, y: o.y, px: o.x, py: o.y, dir: o.dir || 0,
        hp: o.hp, maxHp: o.maxHp, hunger: o.hunger, age: o.age, ageMax: o.ageMax,
        mature: o.mature, sex: o.sex, pregnant: o.pregnant, pregT: o.pregT,
        mateCd: o.mateCd, thinkCd: o.thinkCd, state: o.state || 'wander',
        tx: o.tx || 0, ty: o.ty || 0, target: null,
        village: o.village, infection: o.infection || 0, child: o.child,
        food: o.food, decay: o.decay, eatT: o.eatT || 0, anim: Math.random() * 6.28, dead: false,
      };
      S.entities.push(e); byId[e.id] = e;
    }
    for (const o of d.entities) if (o.targetId != null && byId[o.targetId]) byId[o.id].target = byId[o.targetId];
    S.buildings = d.buildings || [];
    // v3 存档：按下标精确还原村庄建筑归属与首领引用
    S.villages = (d.villages || []).map(o => {
      const v = {
        id: o.id, race: o.race, color: o.color, name: o.name,
        x: o.x, y: o.y, pop: o.pop, buildCd: o.buildCd, stage: o.stage || 0,
        ruinT: o.ruinT || 0, buildings: [], leader: null,
      };
      if (Array.isArray(o.buildingIdx)) {
        for (const bi of o.buildingIdx) if (S.buildings[bi]) v.buildings.push(S.buildings[bi]);
      } else if (Array.isArray(o.buildings)) {
        // 旧版（v2）存档回退：按坐标就近认领同种族建筑
        for (const b of S.buildings) {
          if (b.race === v.race && Math.abs(b.x - v.x) <= 14 && Math.abs(b.y - v.y) <= 14) v.buildings.push(b);
        }
      }
      if (o.leaderId != null && byId[o.leaderId]) v.leader = byId[o.leaderId];
      else if (o.leader && byId[o.leader.id]) v.leader = byId[o.leader.id];
      return v;
    });
    for (const f of (d.fires || [])) S.fires.set(f.x + ',' + f.y, f);
    S.volcanoes = d.volcanoes || [];
    // 交战模式：v2 起三态；v1 存档的 peace 是旧默认（普通行为），映射为 normal
    S.combat = d.v >= 2
      ? (d.combat === 'normal' || d.combat === 'peace' || d.combat === 'frenzy' ? d.combat : 'normal')
      : (d.combat === 'frenzy' ? 'frenzy' : 'normal');
    // 换世界后旧选中对象已失效，清空选中与详情面板
    S.selected = null;
    const ip = document.getElementById('info-panel');
    if (ip) ip.classList.add('hidden');
    window.dispatchEvent(new CustomEvent('combatchange')); // 刷新顶栏交战模式按钮
    buildTileData();
    toast('✅ 存档已读取');
  } catch (err) {
    toast('⚠️ 读取失败: ' + err.message);
  }
}
