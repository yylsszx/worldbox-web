'use strict';
/* ============================================================
   WorldBox Web — 上帝沙盒模拟（纯前端，无依赖）
   核心：瓦片世界 / 生物 AI / 村庄王国 / 神之灾害 / 粒子渲染
   ============================================================ */

/* ---------------- 常量 ---------------- */
const W = 240, H = 240;                       // 瓦片数
const T_DEEP = 0, T_WATER = 1, T_SAND = 2, T_GRASS = 3,
      T_FOREST = 4, T_STONE = 5, T_SNOW = 6, T_LAVA = 7, T_DIRT = 8;
const TILE_NAMES = ['深水','浅水','沙地','草地','森林','石山','雪地','熔岩','焦土'];
const MAX_ENT = 1300;                          // 实体上限
const MAX_VILLAGE = 48;                        // 村庄上限
const SAVE_KEY = 'worldbox_web_save_v1';

const TILE_COLORS = {
  [T_DEEP]:  [22, 52, 92],   // 深水
  [T_WATER]: [36, 92, 148],  // 浅水
  [T_SAND]:  [214, 192, 128],
  [T_GRASS]: [96, 148, 62],
  [T_FOREST]:[52, 112, 44],
  [T_STONE]: [128, 128, 136],
  [T_SNOW]:  [224, 232, 242],
  [T_LAVA]:  [214, 72, 20],
  [T_DIRT]:  [96, 68, 48],
};
// 每个地形的噪点色（深浅各 2 档）
const TILE_SHADE = {
  [T_DEEP]:  [[12,36,70],[28,62,106],[14,44,82]],
  [T_WATER]: [[26,78,128],[46,106,166],[30,86,138]],
  [T_SAND]:  [[196,176,116],[232,210,142],[206,186,126]],
  [T_GRASS]: [[84,134,54],[108,162,70],[90,142,58]],
  [T_FOREST]:[[42,98,38],[62,126,50],[48,104,42]],
  [T_STONE]: [[114,114,122],[142,142,150],[122,122,130]],
  [T_SNOW]:  [[206,216,228],[242,246,252],[214,224,236]],
  [T_LAVA]:  [[198,64,16],[230,84,24],[240,120,30]],
  [T_DIRT]:  [[84,60,42],[108,76,54],[92,66,46]],
};

/* ---------------- 全局状态 ---------------- */
const S = {
  tiles: new Uint8Array(W * H),
  entities: [], buildings: [], villages: [],
  fires: new Map(),       // "x,y" -> {x,y,hp}
  volcanoes: [],          // {x,y,cd}
  rains: [],              // {x,y,r,life}
  particles: [], lfx: [], // 粒子 / 闪电特效
  cam: { x: W / 2, y: H / 2, zoom: 3.4, shake: 0 },
  tool: 'grass', brush: 4, brushShape: 'square', tip: '',
  paused: false, speed: 1, time: 0, seed: 1,
  fps: 60, nextId: 1, nextVillage: 1,
  spawnCd: {},            // 工具出生冷却
};
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
const off = document.createElement('canvas');   // 瓦片离屏画布
off.width = W * 8; off.height = H * 8;
const octx = off.getContext('2d');

/* ---------------- 工具函数 ---------------- */
const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
const dist2 = (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };
const rnd = (a, b) => a + Math.random() * (b - a);

// 确定性伪随机 (x,y,k) -> [0,1)
function rnd2(x, y, k) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(k, 1274126177) ^ S.seed;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const a = rnd2(xi, yi, 1), b = rnd2(xi + 1, yi, 1), c = rnd2(xi, yi + 1, 1), d = rnd2(xi + 1, yi + 1, 1);
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, oct) {
  let s = 0, amp = 0.5, f = 1, tot = 0;
  for (let i = 0; i < oct; i++) { s += amp * vnoise(x * f, y * f); tot += amp; amp *= 0.5; f *= 2; }
  return s / tot;
}
const tileAt = (x, y) => {
  const ix = x | 0, iy = y | 0;
  if (ix < 0 || iy < 0 || ix >= W || iy >= H) return T_DEEP;
  return S.tiles[iy * W + ix];
};
const inBounds = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

/* ---------------- 种族定义 ---------------- */
const RACES = {
  human:  { name: '人类', color: '#5b8def', skin: '#f0c8a4', hair: ['#3a2a18','#6b4a2a','#a08050','#c9c4bc'], speed: 1.15, maxHp: 22, atk: 3, lifespan: 110, mature: 18, preg: 14, mateCd: 35, diet: 'omn', war: ['orc'] },
  elf:    { name: '精灵', color: '#3fbf7f', skin: '#f3e3c8', hair: ['#d9b31f','#c8a11a','#e8d55f','#f0e8c0'], speed: 1.25, maxHp: 20, atk: 3, lifespan: 170, mature: 22, preg: 16, mateCd: 40, diet: 'omn', war: ['orc','dwarf'] },
  dwarf:  { name: '矮人', color: '#e0a34e', skin: '#ecc9a8', hair: ['#7a4a20','#b06028','#c9c2b0','#5a4020'], speed: 0.95, maxHp: 32, atk: 4, lifespan: 140, mature: 20, preg: 14, mateCd: 38, diet: 'omn', war: ['orc','elf'] },
  orc:    { name: '兽人', color: '#8fc74f', skin: '#7fae5c', hair: ['#2a4a1a','#3a5c22','#556b2f'], speed: 1.12, maxHp: 30, atk: 5, lifespan: 95, mature: 16, preg: 12, mateCd: 30, diet: 'omn', war: ['human','elf','dwarf'] },
  sheep:  { name: '羊',   color: '#e6e6e6', skin: '#f5f5f0', speed: 0.85, maxHp: 10, atk: 0, lifespan: 75, mature: 10, preg: 12, mateCd: 26, diet: 'herb' },
  cow:    { name: '牛',   color: '#a07850', skin: '#8a6240', speed: 0.78, maxHp: 26, atk: 1, lifespan: 85, mature: 12, preg: 16, mateCd: 30, diet: 'herb' },
  wolf:   { name: '狼',   color: '#9a9aa2', skin: '#8a8a92', speed: 1.7,  maxHp: 15, atk: 4, lifespan: 80, mature: 10, preg: 10, mateCd: 22, diet: 'carn' },
  dragon: { name: '龙',   color: '#d64545', skin: '#c03030', speed: 1.55, maxHp: 220, atk: 24, lifespan: 999, mature: 60, preg: 90, mateCd: 150, diet: 'carn', big: true },
};
const SMART = ['human', 'elf', 'dwarf', 'orc'];

// a 是否会攻击 b
function isEnemy(a, b) {
  if (a === b) return false;
  if (a.type === 'corpse' || b.type === 'corpse') return false;
  if (a.type === 'meteor' || a.type === 'tornado' || a.type === 'volcano') return true; // 天灾
  if (b.type === 'dragon') return false; // 谁也不会主动攻击龙(除龙)
  if (a.type === 'dragon') return true;  // 龙攻击一切
  if (a.type !== 'creature') return false;
  if (b.type !== 'creature') return false;
  if (a.race === b.race) return false;
  const r1 = a.race, r2 = b.race;
  const R = RACES[r1];
  if (R.diet === 'carn') return true;                          // 狼/龙捕食一切
  if (R.diet === 'omn' && (r2 === 'sheep' || r2 === 'cow')) return a.hunger < 62; // 饿时狩猎
  if (R.war && R.war.includes(r2)) return true;                // 种族战争
  return false;
}

/* ---------------- 世界生成 ---------------- */
function genWorld() {
  S.seed = (Math.random() * 1e9) | 0;
  const t = S.tiles;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const e = fbm(x * 0.055, y * 0.055, 4);
    const m = fbm(x * 0.085 + 37.3, y * 0.085 + 91.7, 3);
    // 岛屿边缘下沉
    const ed = Math.min(Math.min(x, W - 1 - x), Math.min(y, H - 1 - y)) / 16;
    const h = e * clamp(ed, 0.25, 1) + (1 - clamp(ed, 0.25, 1)) * 0.22;
    if (h < 0.40) t[y * W + x] = h < 0.30 ? T_DEEP : T_WATER;
    else if (h < 0.44) t[y * W + x] = T_SAND;
    else if (h < 0.50) t[y * W + x] = T_GRASS;
    else if (h < 0.72) t[y * W + x] = m > 0.48 ? T_FOREST : T_GRASS;
    else if (h < 0.80) t[y * W + x] = m > 0.6 ? T_FOREST : T_GRASS;
    else if (h < 0.86) t[y * W + x] = T_STONE;
    else t[y * W + x] = T_SNOW;
  }
  S.entities = []; S.buildings = []; S.villages = [];
  S.fires = new Map(); S.volcanoes = []; S.rains = [];
  S.particles = []; S.lfx = []; S.time = 0;
  S.nextId = 1; S.nextVillage = 1;
  S.cam.x = W / 2; S.cam.y = H / 2; S.cam.zoom = Math.min(innerWidth, innerHeight) / 240;
  buildTileData();
  toast('新世界已生成（' + W + '×' + H + '）— 从左侧选择生物工具开始创造生命');
}

/* ---------------- 瓦片渲染 ---------------- */
function putPx(d, wpx, x, y, c) {
  const o = (y * wpx + x) * 4;
  d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
}
// 全图生成（ImageData 一次写入）
function buildTileData() {
  const img = octx.createImageData(off.width, off.height);
  const d = img.data, t = S.tiles;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ti = y * W + x, tt = t[ti];
    const base = TILE_COLORS[tt], sh = TILE_SHADE[tt];
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
      const o = ((y * 8 + j) * off.width + x * 8 + i) * 4;
      d[o] = base[0]; d[o + 1] = base[1]; d[o + 2] = base[2]; d[o + 3] = 255;
    }
    const px = x * 8, py = y * 8;
    const n = 4 + (rnd2(x, y, 7) * 3 | 0);
    for (let k = 0; k < n; k++) {
      const c = sh[(rnd2(x, y, k) * 3) | 0];
      putPx(d, off.width, px + (rnd2(x, y, k + 50) * 6 | 0), py + (rnd2(x, y, k + 90) * 6 | 0), c);
    }
    if (tt === T_FOREST) { // 三棵小树
      for (let k = 0; k < 3; k++) {
        const tx = px + 1 + (rnd2(x, y, k + 10) * 4 | 0), ty = py + 1 + (rnd2(x, y, k + 30) * 3 | 0);
        putPx(d, off.width, tx + 1, ty + 2, [70, 50, 30]); putPx(d, off.width, tx, ty + 2, [70, 50, 30]);
        putPx(d, off.width, tx, ty, [36, 92, 40]); putPx(d, off.width, tx + 1, ty, [36, 92, 40]);
        putPx(d, off.width, tx, ty + 1, [36, 92, 40]); putPx(d, off.width, tx + 1, ty + 1, [36, 92, 40]);
        putPx(d, off.width, tx - 1, ty + 1, [44, 104, 44]); putPx(d, off.width, tx + 2, ty + 1, [44, 104, 44]);
      }
    } else if (tt === T_STONE) {
      putPx(d, off.width, px + 3, py + 2, [176, 176, 184]); putPx(d, off.width, px + 4, py + 2, [176, 176, 184]);
      putPx(d, off.width, px + 3, py + 3, [176, 176, 184]); putPx(d, off.width, px + 4, py + 3, [176, 176, 184]);
      putPx(d, off.width, px + 2, py + 4, [96, 96, 104]); putPx(d, off.width, px + 5, py + 4, [96, 96, 104]);
    } else if (tt === T_LAVA) {
      putPx(d, off.width, px + 3, py + 4, [255, 200, 60]); putPx(d, off.width, px + 5, py + 5, [255, 180, 40]);
    } else if (tt === T_SNOW) {
      putPx(d, off.width, px + 5, py + 2, [255, 255, 255]); putPx(d, off.width, px + 2, py + 5, [240, 248, 255]);
    }
  }
  octx.putImageData(img, 0, 0);
}
// 单瓦片重绘（2d 方式，用于画笔编辑后）
function repaintTile(x, y) {
  const tt = S.tiles[y * W + x];
  const base = TILE_COLORS[tt], sh = TILE_SHADE[tt];
  const px = x * 8, py = y * 8;
  octx.fillStyle = 'rgb(' + base.join(',') + ')';
  octx.fillRect(px, py, 8, 8);
  const n = 4 + (rnd2(x, y, 7) * 3 | 0);
  for (let k = 0; k < n; k++) {
    octx.fillStyle = 'rgb(' + sh[(rnd2(x, y, k) * 3) | 0].join(',') + ')';
    octx.fillRect(px + (rnd2(x, y, k + 50) * 6 | 0), py + (rnd2(x, y, k + 90) * 6 | 0), 2, 2);
  }
  if (tt === T_FOREST) {
    for (let k = 0; k < 3; k++) {
      const tx = px + 1 + (rnd2(x, y, k + 10) * 4 | 0), ty = py + 1 + (rnd2(x, y, k + 30) * 3 | 0);
      octx.fillStyle = 'rgb(70,50,30)'; octx.fillRect(tx, ty + 2, 2, 1);
      octx.fillStyle = 'rgb(36,92,40)'; octx.fillRect(tx - 1, ty, 4, 2);
      octx.fillStyle = 'rgb(44,104,44)'; octx.fillRect(tx, ty - 1, 2, 1);
    }
  } else if (tt === T_STONE) {
    octx.fillStyle = 'rgb(176,176,184)'; octx.fillRect(px + 3, py + 2, 2, 2);
    octx.fillStyle = 'rgb(96,96,104)'; octx.fillRect(px + 2, py + 4, 4, 1);
  } else if (tt === T_LAVA) {
    octx.fillStyle = 'rgb(255,200,60)'; octx.fillRect(px + 3, py + 4, 1, 1);
    octx.fillStyle = 'rgb(255,180,40)'; octx.fillRect(px + 5, py + 5, 1, 1);
  } else if (tt === T_SNOW) {
    octx.fillStyle = '#fff'; octx.fillRect(px + 5, py + 2, 1, 1);
  }
}
function repaintRect(x0, y0, x1, y1) {
  x0 = clamp(x0 | 0, 0, W - 1); y0 = clamp(y0 | 0, 0, H - 1);
  x1 = clamp(x1 | 0, 0, W - 1); y1 = clamp(y1 | 0, 0, H - 1);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) repaintTile(x, y);
}

/* ---------------- 地形工具 ---------------- */
function applyTerrain(cx, cy, r, type) {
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

/* ---------------- 实体 ---------------- */
function spawnCreature(race, x, y) {
  if (S.entities.length >= MAX_ENT) return null;
  const R = RACES[race];
  const e = {
    id: S.nextId++, type: 'creature', race,
    x: clamp(x, 0.5, W - 0.5), y: clamp(y, 0.5, H - 0.5),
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
function spawnCorpse(x, y, race) {
  if (S.entities.length >= MAX_ENT) return;
  S.entities.push({
    id: S.nextId++, type: 'corpse', race,
    x, y, hp: 1, food: 40, decay: 90, age: 0,
  });
}
function killEntity(e, silent) {
  if (e.type === 'creature') {
    const t = tileAt(e.x, e.y);
    if (t !== T_WATER && t !== T_DEEP && t !== T_LAVA && !silent) spawnCorpse(e.x, e.y, e.race);
    // 出生点小血粒子
    burst(e.x, e.y, RACES[e.race] ? RACES[e.race].color : '#888', 4);
  }
  e.dead = true;
}

/* ---------------- 村庄 ---------------- */
function joinVillage(e) {
  if (e.type !== 'creature' || !RACES[e.race] || RACES[e.race].diet === 'carn') return;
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
    x: e.x, y: e.y, pop: 1, buildings: [], buildCd: 3,
  };
  const hall = { x: Math.round(e.x), y: Math.round(e.y), race: e.race, hall: true, hp: 50 };
  S.buildings.push(hall); v.buildings.push(hall);
  S.villages.push(v);
  e.village = v.id;
}
function tickVillages(dt) {
  const counts = {};
  for (const e of S.entities) if (e.type === 'creature' && e.village != null) counts[e.village] = (counts[e.village] || 0) + 1;
  for (const v of S.villages) {
    v.pop = counts[v.id] || 0;
    v.buildCd -= dt;
    if (v.pop >= 3 && v.buildings.length < 6 && v.buildCd <= 0 && SMART.includes(v.race)) {
      v.buildCd = 8 + Math.random() * 6;
      // 找一个成年闲逛村民当建造者
      let builder = null;
      for (const e of S.entities) {
        if (e.type === 'creature' && e.race === v.race && e.village === v.id &&
            e.age >= e.mature && e.state === 'wander') { builder = e; break; }
      }
      let bx = 0, by = 0, found = false;
      for (let i = 0; i < 24 && !found; i++) {
        bx = clamp(Math.round(v.x + rnd(-5, 5)), 1, W - 2);
        by = clamp(Math.round(v.y + rnd(-5, 5)), 1, H - 2);
        const tt = S.tiles[by * W + bx];
        if (tt === T_WATER || tt === T_DEEP || tt === T_LAVA || tt === T_STONE || tt === T_SNOW) continue;
        if (S.buildings.some(b => b.x === bx && b.y === by)) continue;
        found = true;
      }
      if (!found) continue;
      const goal = { x: bx, y: by };
      if (builder) { builder.state = 'build'; builder.tx = bx; builder.ty = by; builder.target = null; }
      else { finishBuild(v, goal); }
    }
  }
}
function finishBuild(v, pos) {
  const b = { x: pos.x, y: pos.y, race: v.race, hall: false, hp: 40 };
  S.buildings.push(b); v.buildings.push(b);
}
function damageBuilding(x, y, dmg) {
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

/* ---------------- 粒子 / 特效 ---------------- */
function burst(x, y, color, n, spd) {
  if (S.particles.length > 1600) return;
  spd = spd || 1;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, v = rnd(0.5, 2.6) * spd;
    S.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.4, life: rnd(0.3, 0.9), t: 0, color, size: rnd(0.06, 0.18), grav: 1 });
  }
}
function smoke(x, y, color, n) {
  if (S.particles.length > 1600) return;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, v = rnd(0.2, 1.2);
    S.particles.push({ x: x + rnd(-0.3, 0.3), y: y + rnd(-0.3, 0.3), vx: Math.cos(a) * v, vy: -rnd(0.3, 1), life: rnd(0.6, 1.6), t: 0, color, size: rnd(0.15, 0.4), grav: -0.2 });
  }
}
function spark(x, y, color, n) { // 火星上飘
  if (S.particles.length > 1600) return;
  for (let i = 0; i < n; i++) {
    S.particles.push({ x: x + rnd(-0.2, 0.2), y: y + rnd(-0.2, 0.2), vx: rnd(-0.4, 0.4), vy: -rnd(0.3, 1.4), life: rnd(0.4, 1.2), t: 0, color, size: rnd(0.05, 0.12), grav: -0.1 });
  }
}
function updateParticles(dt) {
  const ps = S.particles;
  for (let i = ps.length - 1; i >= 0; i--) {
    const p = ps[i];
    p.t += dt; if (p.t >= p.life) { ps.splice(i, 1); continue; }
    p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt;
  }
}

/* ---------------- 实体 AI ---------------- */
function entitiesNear(x, y, r) {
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
    const dx = o.x - e.x, dy = o.y - e.y, d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}
function nearestForest(e, r) {
  // 植物食物源：森林浆果 或 草地野果/草
  let bx = -1, by = -1, bd = r * r;
  for (let i = 0; i < 26; i++) {
    const x = clamp(e.x + rnd(-r, r), 0, W - 1), y = clamp(e.y + rnd(-r, r), 0, H - 1);
    const t = S.tiles[y * W + x];
    if (t !== T_FOREST && t !== T_GRASS) continue;
    const d = (x - e.x) ** 2 + (y - e.y) ** 2;
    if (d < bd) { bd = d; bx = x; by = y; }
  }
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

function decide(e) {
  const R = RACES[e.race];
  // 威胁处理：弱小的逃跑，能打的进攻
  const threat = nearestThreat(e, 8);
  if (threat) {
    const tAtk = RACES[threat.race] ? RACES[threat.race].atk : 99;
    if (R.atk === 0 || R.atk < tAtk * 0.7 || e.hp < e.maxHp * 0.32) {
      e.state = 'flee'; e.target = threat; return;
    }
    e.state = 'attack'; e.target = threat; return;
  }
  // 狩猎/觅食
  if (e.hunger < 45) {
    if (R.diet === 'carn') {
      const prey = nearestPrey(e, 12);
      if (prey) { e.state = 'attack'; e.target = prey; return; }
    } else if (R.diet === 'omn' && e.hunger < 30) {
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
  // 繁殖
  if (e.age >= e.mature && e.mateCd <= 0 && !e.pregnant) {
    const mate = nearestMate(e, 12);
    if (mate && S.entities.length < MAX_ENT - 4) { e.state = 'mate'; e.target = mate; return; }
  }
  // 游荡
  e.state = 'wander';
}

function moveToward(e, dx, dy, spd, dt) {
  if (dx === 0 && dy === 0) return;
  const d = Math.hypot(dx, dy);
  e.dir = Math.atan2(dy, dx);
  let s = spd * dt;
  const t = tileAt(e.x, e.y);
  if (t === T_WATER || t === T_DEEP) s *= 0.45;
  else if (t === T_SNOW) s *= 0.85;
  else if (t === T_FOREST) s *= 0.92;
  e.x += (dx / d) * s; e.y += (dy / d) * s;
  e.x = clamp(e.x, 0.2, W - 0.2); e.y = clamp(e.y, 0.2, H - 0.2);
}

function tickEntity(e, dt) {
  if (e.type === 'corpse') { // 尸体腐烂
    e.decay -= dt; e.age += dt;
    if (e.decay <= 0) e.dead = true;
    return;
  }
  if (e.type === 'meteor') { tickMeteor(e, dt); return; }
  if (e.type === 'tornado') { tickTornado(e, dt); return; }
  if (e.type === 'volcano') { tickVolcano(e, dt); return; }

  const R = RACES[e.race];
  // 基础状态
  e.age += dt; e.mateCd -= dt; e.thinkCd -= dt; e.anim += dt;
  if (e.pregnant) {
    e.pregT += dt;
    if (e.pregT >= R.preg) {
      e.pregnant = false;
      const b = spawnCreature(e.race, e.x + rnd(-1, 1), e.y + rnd(-1, 1));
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
  // 幼体成长
  if (e.age < 0) { e.age += dt; if (e.age >= 0) { e.child = false; e.age = Math.min(e.age, 0.01); } }

  if (e.hp <= 0) { killEntity(e); return; }

  // 决策
  if (e.thinkCd <= 0) {
    e.thinkCd = rnd(1.2, 3);
    if (!e.child) decide(e);
    else e.state = 'wander';
  }

  const spd = R.speed * (e.child ? 0.7 : 1);
  switch (e.state) {
    case 'wander': {
      if (Math.random() < 0.18) e.dir += rnd(-1.1, 1.1);
      // 水里挣扎回岸
      const t2 = tileAt(e.x, e.y);
      if (t2 === T_WATER || t2 === T_DEEP) {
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
      if (ttt === T_DEEP && !RACES[e.race].big) { e.dir += Math.PI + rnd(-0.4, 0.4); }
      else if (!inBounds(nx | 0, ny | 0)) e.dir += Math.PI;
      else if (ttt === T_STONE && Math.random() < 0.5) e.dir += rnd(-1.5, 1.5);
      e.x = clamp(e.x + Math.cos(e.dir) * spd * dt, 0.2, W - 0.2);
      e.y = clamp(e.y + Math.sin(e.dir) * spd * dt, 0.2, H - 0.2);
      break;
    }
    case 'seekFood': {
      const dx = e.tx - e.x, dy = e.ty - e.y;
      if (dx * dx + dy * dy < 1.2) { e.state = 'eat'; e.eatT = 2.5; }
      else moveToward(e, dx, dy, spd, dt);
      break;
    }
    case 'seekCorpse': {
      const c = e.target;
      if (!c || c.dead) { e.state = 'wander'; break; }
      const dx = c.x - e.x, dy = c.y - e.y;
      if (dx * dx + dy * dy < 1.2) { e.state = 'eat'; e.eatT = 2.5; }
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
      if (e.eatT <= 0) { e.hunger = Math.min(100, e.hunger + 30); e.state = 'wander'; }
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
          if (o.hp <= 0) killEntity(o);
        }
      } else if (d2v > 1.6) moveToward(e, o.x - e.x, o.y - e.y, spd, dt);
      else {
        e.atkCd = (e.atkCd || 0) - dt;
        if (e.atkCd <= 0) {
          e.atkCd = 0.9;
          if (o.type === 'creature') {
            o.hp -= R.atk;
            burst(o.x, o.y, '#e04040', 2);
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
        if (Math.random() < 0.5) e.pregnant = true; else o.pregnant = true;
        if (e.pregnant) e.pregT = 0; else o.pregT = 0;
        burst((e.x + o.x) / 2, (e.y + o.y) / 2, '#ffb0d0', 5);
        e.state = 'wander';
      }
      break;
    }
    case 'build': {
      const dx = e.tx - e.x, dy = e.ty - e.y;
      if (dx * dx + dy * dy < 1.2) {
        const v = S.villages.find(vv => vv.id === e.village);
        if (v) finishBuild(v, { x: e.tx | 0, y: e.ty | 0 });
        e.state = 'wander';
      } else moveToward(e, dx, dy, spd, dt);
      break;
    }
  }
}

/* ---------------- 天灾实体 ---------------- */
function spawnMeteor(x, y) {
  S.entities.push({ id: S.nextId++, type: 'meteor', x, y: -6, targetY: y, vy: 0, dead: false });
}
function tickMeteor(e, dt) {
  e.vy += 6 * dt; e.y += e.vy * dt;
  smoke(e.x, e.y, '#ff8844', 2);
  if (e.y >= e.targetY) {
    e.dead = true;
    explode(e.x, e.y, rnd(4, 7), 22);
  }
}
function explode(x, y, r, dmg) {
  burst(x, y, '#ff7733', 26, 2);
  burst(x, y, '#ffcc44', 14, 2);
  smoke(x, y, '#555', 8);
  S.cam.shake = Math.min(2, S.cam.shake + 1.2);
  for (const e of entitiesNear(x, y, r + 2)) {
    if (e.type === 'creature') {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < r + 2) { e.hp -= dmg * (1 - d / (r + 2)); if (e.hp <= 0) killEntity(e); }
    }
  }
  for (const b of [...S.buildings]) {
    if (Math.hypot(b.x - x, b.y - y) < r + 1) damageBuilding(b.x, b.y, 999);
  }
  const x0 = clamp(Math.round(x - r), 0, W - 1), x1 = clamp(Math.round(x + r), 0, W - 1);
  const y0 = clamp(Math.round(y - r), 0, H - 1), y1 = clamp(Math.round(y + r), 0, H - 1);
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    const dx = xx - x, dy = yy - y;
    if (dx * dx + dy * dy <= r * r) {
      const ti = yy * W + xx, tt = S.tiles[ti];
      if (tt === T_FOREST || tt === T_GRASS || tt === T_DIRT) S.tiles[ti] = T_DIRT;
      else if (tt === T_WATER || tt === T_DEEP) S.tiles[ti] = T_SAND;
    }
  }
  repaintRect(x0, y0, x1, y1);
  for (let i = 0; i < r; i++) {
    const fx = clamp(Math.round(x + rnd(-r, r)), 0, W - 1), fy = clamp(Math.round(y + rnd(-r, r)), 0, H - 1);
    ignite(fx, fy);
  }
}
function lightning(x, y) {
  S.lfx.push({ x, y, t: 0.3 });
  S.cam.shake = Math.min(2, S.cam.shake + 0.4);
  for (const e of entitiesNear(x, y, 2.2)) {
    if (e.type === 'creature') { e.hp -= 14; if (e.hp <= 0) killEntity(e); }
  }
  for (const b of [...S.buildings]) if (Math.hypot(b.x - x, b.y - y) < 2) damageBuilding(b.x, b.y, 18);
  const x0 = clamp(x - 2, 0, W - 1), x1 = clamp(x + 2, 0, W - 1);
  const y0 = clamp(y - 2, 0, H - 1), y1 = clamp(y + 2, 0, H - 1);
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) ignite(xx, yy);
}
function spawnTornado(x, y) {
  S.entities.push({ id: S.nextId++, type: 'tornado', x, y, dir: Math.random() * 6.28, life: rnd(22, 38), dead: false });
}
function tickTornado(e, dt) {
  e.life -= dt;
  e.dir += rnd(-0.5, 0.5) * dt * 2;
  e.x += Math.cos(e.dir) * 2.1 * dt;
  e.y += Math.sin(e.dir) * 2.1 * dt;
  e.x = clamp(e.x, 1, W - 1); e.y = clamp(e.y, 1, H - 1);
  spark(e.x, e.y, '#c8c8d8', 2);
  for (const o of entitiesNear(e.x, e.y, 2.4)) {
    if (o.type === 'creature') {
      o.hp -= 3 * dt;
      const dx = o.x - e.x, dy = o.y - e.y, d = Math.hypot(dx, dy) || 0.1;
      o.x += (dx / d) * 1.8 * dt; o.y += (dy / d) * 1.8 * dt;
      if (o.hp <= 0) killEntity(o);
    }
  }
  for (const b of [...S.buildings]) if (Math.hypot(b.x - e.x, b.y - e.y) < 1.6) damageBuilding(b.x, b.y, 30 * dt);
  const x0 = clamp(Math.round(e.x - 1), 0, W - 1), x1 = clamp(Math.round(e.x + 1), 0, W - 1);
  const y0 = clamp(Math.round(e.y - 1), 0, H - 1), y1 = clamp(Math.round(e.y + 1), 0, H - 1);
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    const ti = yy * W + xx;
    if (S.tiles[ti] === T_FOREST) { S.tiles[ti] = T_DIRT; repaintTile(xx, yy); }
  }
  if (e.life <= 0) e.dead = true;
}
function spawnVolcano(x, y) {
  const r = 3;
  const x0 = clamp(Math.round(x - r), 0, W - 1), x1 = clamp(Math.round(x + r), 0, W - 1);
  const y0 = clamp(Math.round(y - r), 0, H - 1), y1 = clamp(Math.round(y + r), 0, H - 1);
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    const dx = xx - x, dy = yy - y, d = dx * dx + dy * dy;
    if (d <= 1.2) S.tiles[yy * W + xx] = T_LAVA;
    else if (d <= 9) S.tiles[yy * W + xx] = T_STONE;
    else if (d <= r * r && (S.tiles[yy * W + xx] === T_FOREST || S.tiles[yy * W + xx] === T_GRASS)) S.tiles[yy * W + xx] = T_DIRT;
  }
  repaintRect(x0, y0, x1, y1);
  for (const b of [...S.buildings]) if (Math.hypot(b.x - x, b.y - y) < r + 1) damageBuilding(b.x, b.y, 999);
  for (const e of entitiesNear(x, y, r + 1)) if (e.type === 'creature') { e.hp -= 20; if (e.hp <= 0) killEntity(e); }
  S.volcanoes.push({ x, y, cd: rnd(4, 9) });
  S.cam.shake = Math.min(2, S.cam.shake + 0.8);
  smoke(x, y, '#444', 12);
}
function tickVolcano(v, dt) {
  v.cd -= dt;
  if (v.cd <= 0) {
    v.cd = rnd(5, 12);
    spark(v.x, v.y - 1, '#ff7733', 10);
    burst(v.x, v.y, '#ff4400', 8, 1.5);
    smoke(v.x, v.y, '#444', 6);
    for (const e of entitiesNear(v.x, v.y, 2.5)) if (e.type === 'creature') { e.hp -= 10; if (e.hp <= 0) killEntity(e); }
    const x0 = clamp(v.x - 2, 0, W - 1), x1 = clamp(v.x + 2, 0, W - 1);
    const y0 = clamp(v.y - 2, 0, H - 1), y1 = clamp(v.y + 2, 0, H - 1);
    for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) if (Math.random() < 0.5) ignite(xx, yy);
  }
}
function earthquake() {
  S.cam.shake = Math.min(2.5, S.cam.shake + 1.8);
  for (let i = 0; i < 14; i++) {
    const x = rnd(4, W - 4), y = rnd(4, H - 4), r = rnd(2, 4);
    const x0 = clamp(Math.round(x - r), 0, W - 1), x1 = clamp(Math.round(x + r), 0, W - 1);
    const y0 = clamp(Math.round(y - r), 0, H - 1), y1 = clamp(Math.round(y + r), 0, H - 1);
    for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
      if ((xx - x) ** 2 + (yy - y) ** 2 > r * r) continue;
      const ti = yy * W + xx, tt = S.tiles[ti];
      if (tt === T_WATER || tt === T_DEEP) { if (Math.random() < 0.35) S.tiles[ti] = T_SAND; }
      else if (tt === T_SAND) { if (Math.random() < 0.3) S.tiles[ti] = T_WATER; }
      else if (tt === T_STONE || tt === T_SNOW) { if (Math.random() < 0.3) S.tiles[ti] = T_GRASS; }
      else if (tt === T_FOREST) { if (Math.random() < 0.3) S.tiles[ti] = T_GRASS; }
      if (Math.random() < 0.2) damageBuilding(xx, yy, 25);
    }
    repaintRect(x0, y0, x1, y1);
  }
  for (const e of S.entities) if (e.type === 'creature') e.hp -= rnd(0, 3);
}

/* ---------------- 火焰 ---------------- */
function ignite(x, y) {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  if (S.fires.size > 900) return; // 火焰数量上限，防止性能退化
  const ti = y * W + x, tt = S.tiles[ti];
  if (tt !== T_FOREST && tt !== T_GRASS) return;
  const k = x + ',' + y;
  if (S.fires.has(k)) return;
  S.fires.set(k, { x, y, hp: 6 + Math.random() * 5 });
}
function tickFires(dt) {
  const toDel = [];
  for (const [k, f] of S.fires) {
    f.hp -= dt;
    const tt = S.tiles[f.y * W + f.x];
    if (tt === T_WATER || tt === T_DEEP || tt === T_STONE || tt === T_SAND || tt === T_SNOW || tt === T_LAVA || f.hp <= 0) {
      if (tt === T_FOREST && f.hp <= 0) { S.tiles[f.y * W + f.x] = T_DIRT; repaintTile(f.x, f.y); }
      toDel.push(k); continue;
    }
    // 蔓延
    if (Math.random() < 0.25) {
      const nx = f.x + (Math.random() * 3 - 1.5) | 0, ny = f.y + (Math.random() * 3 - 1.5) | 0;
      ignite(nx, ny);
    }
    // 烧建筑
    damageBuilding(f.x, f.y, 4 * dt);
    // 生物灼伤已由 tickEntity 的 fires.has 检查处理，避免 O(火焰×实体) 热点
  }
  for (const k of toDel) S.fires.delete(k);
}
function rainAt(x, y, r) {
  S.rains.push({ x, y, r, life: 6 });
}
function tickRains(dt) {
  for (let i = S.rains.length - 1; i >= 0; i--) {
    const rn = S.rains[i];
    rn.life -= dt;
    // 灭火
    for (const [k, f] of S.fires) {
      if ((f.x - rn.x) ** 2 + (f.y - rn.y) ** 2 <= rn.r * rn.r) S.fires.delete(k);
    }
    // 疗伤 + 草地恢复
    for (const e of entitiesNear(rn.x, rn.y, rn.r)) {
      if (e.type === 'creature') { e.hp = Math.min(e.maxHp, e.hp + 1.5 * dt); e.infection = 0; }
    }
    const x0 = clamp(Math.round(rn.x - rn.r), 0, W - 1), x1 = clamp(Math.round(rn.x + rn.r), 0, W - 1);
    const y0 = clamp(Math.round(rn.y - rn.r), 0, H - 1), y1 = clamp(Math.round(rn.y + rn.r), 0, H - 1);
    for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
      const ti = yy * W + xx;
      if (S.tiles[ti] === T_DIRT && Math.random() < 0.12 * dt) { S.tiles[ti] = T_GRASS; repaintTile(xx, yy); }
    }
    if (rn.life <= 0) S.rains.splice(i, 1);
  }
}
function virusAt(x, y, r) {
  for (const e of entitiesNear(x, y, r)) {
    if (e.type === 'creature') e.infection = 12;
  }
  burst(x, y, '#6fbf3f', 10);
}

/* ---------------- 工具执行 ---------------- */
function brushAt(wx, wy, tool) {
  const now = performance.now();
  const cd = S.spawnCd;
  switch (tool) {
    case 'grass': applyTerrain(wx, wy, S.brush, T_GRASS); break;
    case 'forest': applyTerrain(wx, wy, S.brush, T_FOREST); break;
    case 'water': applyTerrain(wx, wy, S.brush, T_WATER); break;
    case 'deep': applyTerrain(wx, wy, S.brush, T_DEEP); break;
    case 'sand': applyTerrain(wx, wy, S.brush, T_SAND); break;
    case 'stone': applyTerrain(wx, wy, S.brush, T_STONE); break;
    case 'snow': applyTerrain(wx, wy, S.brush, T_SNOW); break;
    case 'lava': applyTerrain(wx, wy, S.brush, T_LAVA); break;
    case 'dirt': applyTerrain(wx, wy, S.brush, T_DIRT); break;
    case 'human': case 'elf': case 'dwarf': case 'orc': {
      const gap = cd[tool] || 0;
      if (now - gap < 160) break; cd[tool] = now;
      spawnCreature(tool, wx + rnd(-S.brush, S.brush), wy + rnd(-S.brush, S.brush));
      break;
    }
    case 'sheep': case 'cow': case 'wolf': {
      const gap = cd[tool] || 0;
      if (now - gap < 150) break; cd[tool] = now;
      for (let i = 0; i < 2; i++) spawnCreature(tool, wx + rnd(-S.brush, S.brush), wy + rnd(-S.brush, S.brush));
      break;
    }
    case 'dragon': {
      const gap = cd[tool] || 0;
      if (now - gap < 700) break; cd[tool] = now;
      spawnCreature(tool, wx, wy);
      break;
    }
    case 'meteor': {
      const gap = cd[tool] || 0;
      if (now - gap < 320) break; cd[tool] = now;
      spawnMeteor(wx + rnd(-S.brush, S.brush), wy + rnd(-S.brush, S.brush));
      break;
    }
    case 'lightning': {
      const gap = cd[tool] || 0;
      if (now - gap < 260) break; cd[tool] = now;
      lightning(wx + rnd(-S.brush, S.brush), wy + rnd(-S.brush, S.brush));
      break;
    }
    case 'tornado': spawnTornado(wx, wy); break;
    case 'earthquake': earthquake(); break;
    case 'volcano': spawnVolcano(wx, wy); break;
    case 'virus': {
      const gap = cd[tool] || 0;
      if (now - gap < 500) break; cd[tool] = now;
      virusAt(wx, wy, S.brush + 2);
      break;
    }
    case 'fire': {
      const r = S.brush;
      for (let i = 0; i < r * 2; i++) {
        ignite(Math.round(wx + rnd(-r, r)), Math.round(wy + rnd(-r, r)));
      }
      break;
    }
    case 'rain': rainAt(wx, wy, S.brush + 3); break;
    case 'heal': {
      for (const e of entitiesNear(wx, wy, S.brush + 2)) {
        if (e.type === 'creature') { e.hp = e.maxHp; e.infection = 0; e.hunger = Math.max(e.hunger, 80); }
      }
      burst(wx, wy, '#7dff9f', 6);
      break;
    }
    case 'erase': {
      for (let i = S.entities.length - 1; i >= 0; i--) {
        const e = S.entities[i];
        if (dist2(e.x, e.y, wx, wy) <= (S.brush + 1) * (S.brush + 1)) {
          e.dead = true; // 防止被其他实体 target 引用成幽灵目标
          S.entities.splice(i, 1);
        }
      }
      for (let i = S.buildings.length - 1; i >= 0; i--) {
        const b = S.buildings[i];
        if (dist2(b.x, b.y, wx, wy) <= (S.brush + 1) * (S.brush + 1)) {
          const v = S.villages.find(vv => vv.buildings.includes(b));
          if (v) v.buildings = v.buildings.filter(xx => xx !== b);
          S.buildings.splice(i, 1);
        }
      }
      break;
    }
  }
}

/* ---------------- 主循环 ---------------- */
function tick(dt) {
  S.time += dt;
  tickFires(dt);
  tickRains(dt);
  for (let i = 0; i < S.volcanoes.length; i++) tickVolcano(S.volcanoes[i], dt);
  for (let i = S.entities.length - 1; i >= 0; i--) {
    const e = S.entities[i];
    if (e.dead) { S.entities.splice(i, 1); continue; }
    tickEntity(e, dt);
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
  render(rdt);
}

/* ---------------- 渲染 ---------------- */
function render(rdt) {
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

  // 瓦片
  ctx.drawImage(off, 0, 0, off.width, off.height, 0, 0, W, H);

  // 火焰
  for (const [, f] of S.fires) {
    const fx = f.x + 0.5 + Math.sin(performance.now() * 0.02 + f.x * 7) * 0.1;
    const fy = f.y + 0.4 + Math.sin(performance.now() * 0.03 + f.y * 9) * 0.08;
    const a = 0.55 + Math.sin(performance.now() * 0.05 + f.x + f.y) * 0.25;
    ctx.fillStyle = 'rgba(255,140,30,' + a.toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(fx, fy, 0.38, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,80,' + a.toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(fx, fy, 0.18, 0, 6.29); ctx.fill();
  }
  // 熔岩脉动
  {
    const vx0 = Math.max(0, cam.x - cw / 2 / z - 1) | 0, vx1 = Math.min(W - 1, cam.x + cw / 2 / z + 1) | 0;
    const vy0 = Math.max(0, cam.y - ch / 2 / z - 1) | 0, vy1 = Math.min(H - 1, cam.y + ch / 2 / z + 1) | 0;
    for (let y = vy0; y <= vy1; y++) for (let x = vx0; x <= vx1; x++) {
      if (S.tiles[y * W + x] !== T_LAVA) continue;
      const a = 0.4 + Math.sin(performance.now() * 0.008 + x * 3 + y * 5) * 0.3;
      ctx.fillStyle = 'rgba(255,190,60,' + a.toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(x + 0.5, y + 0.6, 0.25, 0, 6.29); ctx.fill();
    }
  }

  // 建筑
  for (const b of S.buildings) {
    const px = b.x + 0.5, py = b.y + 0.62;
    const c = RACES[b.race] ? RACES[b.race].color : '#aaa';
    ctx.fillStyle = '#8a6a48';
    ctx.fillRect(px - 0.3, py - 0.12, 0.6, 0.3);
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(px - 0.36, py - 0.1); ctx.lineTo(px, py - 0.42); ctx.lineTo(px + 0.36, py - 0.1);
    ctx.closePath(); ctx.fill();
    if (b.hall) {
      ctx.strokeStyle = c; ctx.lineWidth = 0.06;
      ctx.beginPath(); ctx.moveTo(px, py - 0.42); ctx.lineTo(px, py - 0.75); ctx.stroke();
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.moveTo(px, py - 0.75); ctx.lineTo(px + 0.14, py - 0.62); ctx.lineTo(px, py - 0.52); ctx.closePath(); ctx.fill();
    }
  }

  // 实体
  for (const e of S.entities) {
    if (e.type === 'corpse') {
      ctx.strokeStyle = 'rgba(90,60,40,0.9)'; ctx.lineWidth = 0.08;
      ctx.beginPath(); ctx.moveTo(e.x - 0.25, e.y); ctx.lineTo(e.x + 0.25, e.y); ctx.stroke();
      continue;
    }
    if (e.type === 'meteor') {
      ctx.fillStyle = '#ff8844';
      ctx.beginPath(); ctx.arc(e.x, e.y, 0.55, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#ffdd66';
      ctx.beginPath(); ctx.arc(e.x, e.y, 0.3, 0, 6.29); ctx.fill();
      continue;
    }
    if (e.type === 'tornado') {
      ctx.strokeStyle = 'rgba(180,180,200,0.75)'; ctx.lineWidth = 0.18;
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) {
        const a = i / 8 * 6.28, rr = (0.35 + i * 0.09) * (1 + Math.sin(i * 2 + performance.now() * 0.02) * 0.3);
        const px = e.x + Math.cos(a) * rr, py = e.y + i * 0.22;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      continue;
    }
    if (e.type === 'volcano') continue;
    if (e.type !== 'creature') continue;
    const R = RACES[e.race];
    const s = e.child ? 0.62 : 1;
    const r = (R.big ? 1.5 : R.race === 'wolf' ? 0.6 : R.race === 'sheep' || R.race === 'cow' ? 0.66 : 0.52) * s;
    if (r * z < 0.5) continue;
    const px = e.x, py = e.y;
    // 身体
    ctx.fillStyle = R.color;
    ctx.beginPath(); ctx.arc(px, py, r, 0, 6.29); ctx.fill();
    // 头/特征
    if (R.big) { // 龙：翅膀
      const w1 = Math.sin(e.anim * 6) * 0.5;
      ctx.fillStyle = '#a02020';
      ctx.beginPath(); ctx.moveTo(px - 0.3, py - 0.4); ctx.lineTo(px - 1.1, py - 0.8 - w1); ctx.lineTo(px - 0.5, py + 0.1); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(px + 0.3, py - 0.4); ctx.lineTo(px + 1.1, py - 0.8 + w1); ctx.lineTo(px + 0.5, py + 0.1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = R.skin;
      ctx.beginPath(); ctx.arc(px, py - 0.25, 0.4, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px - 0.15, py - 0.3, 0.09, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.arc(px + 0.15, py - 0.3, 0.09, 0, 6.29); ctx.fill();
    } else if (e.race === 'wolf') {
      ctx.fillStyle = '#3a3a44';
      ctx.beginPath(); ctx.moveTo(px - 0.3, py - 0.5); ctx.lineTo(px - 0.45, py - 0.95); ctx.lineTo(px - 0.05, py - 0.5); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(px + 0.3, py - 0.5); ctx.lineTo(px + 0.45, py - 0.95); ctx.lineTo(px + 0.05, py - 0.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#222';
      ctx.beginPath(); ctx.arc(px - 0.12, py - 0.1, 0.07, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.arc(px + 0.12, py - 0.1, 0.07, 0, 6.29); ctx.fill();
    } else if (e.race === 'sheep' || e.race === 'cow') {
      ctx.fillStyle = R.skin;
      ctx.beginPath(); ctx.arc(px, py - r * 0.9, r * 0.75, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#222';
      ctx.beginPath(); ctx.arc(px - 0.1, py - r * 0.95, 0.06, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.arc(px + 0.1, py - r * 0.95, 0.06, 0, 6.29); ctx.fill();
    } else { // 人形种族
      const face = R.skin;
      ctx.fillStyle = face;
      ctx.beginPath(); ctx.arc(px, py - r * 0.8, r * 0.62, 0, 6.29); ctx.fill();
      if (e.race === 'elf') { // 尖耳
        ctx.fillStyle = face;
        ctx.beginPath(); ctx.moveTo(px - r * 0.6, py - r * 0.9); ctx.lineTo(px - r * 1.05, py - r * 1.25); ctx.lineTo(px - r * 0.15, py - r * 1.05); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(px + r * 0.6, py - r * 0.9); ctx.lineTo(px + r * 1.05, py - r * 1.25); ctx.lineTo(px + r * 0.15, py - r * 1.05); ctx.closePath(); ctx.fill();
      } else if (e.race === 'dwarf') { // 胡子
        ctx.fillStyle = '#8a6a48';
        ctx.beginPath(); ctx.arc(px, py - r * 0.2, r * 0.5, 0, 6.29); ctx.fill();
      }
      const hc = R.hair[(e.sex === 'f' ? 1 : 0) % R.hair.length] || R.hair[0];
      ctx.fillStyle = hc;
      ctx.beginPath(); ctx.arc(px, py - r * 1.15, r * 0.4, 0, 6.29); ctx.fill();
      // 村庄势力点
      if (e.village != null) {
        const v = S.villages.find(vv => vv.id === e.village);
        if (v) { ctx.fillStyle = v.color; ctx.beginPath(); ctx.arc(px, py - r * 1.6, r * 0.28, 0, 6.29); ctx.fill(); }
      }
    }
    // 感染
    if (e.infection > 0) {
      ctx.strokeStyle = 'rgba(120,220,60,0.8)'; ctx.lineWidth = 0.07;
      ctx.beginPath(); ctx.arc(px, py, r + 0.12, 0, 6.29); ctx.stroke();
    }
    // 血条
    if (e.hp < e.maxHp * 0.98 && e.type === 'creature') {
      const w = r * 1.8, h = 0.09;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(px - w / 2, py - r - 0.42, w, h);
      ctx.fillStyle = e.hp > e.maxHp * 0.5 ? '#5bd75b' : '#e05555';
      ctx.fillRect(px - w / 2, py - r - 0.42, w * clamp(e.hp / e.maxHp, 0, 1), h);
    }
  }

  // 粒子
  for (const p of S.particles) {
    const a = 1 - p.t / p.life;
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;

  // 甘霖雨滴
  for (const rn of S.rains) {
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
  if (mouse.in && !panning) {
    const z2 = cam.zoom;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.5 / z2;
    ctx.setLineDash([3 / z2, 2.5 / z2]);
    if (S.brushShape === 'square') {
      ctx.strokeRect(mouse.x - S.brush - 0.5, mouse.y - S.brush - 0.5, S.brush * 2 + 1, S.brush * 2 + 1);
    } else {
      ctx.beginPath(); ctx.arc(mouse.x, mouse.y, S.brush + 0.5, 0, 6.29); ctx.stroke();
    }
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
    let px = sx, py = 0;
    ctx.moveTo(sx, 0);
    for (let k = 1; k <= 6; k++) {
      ctx.lineTo(sx + rnd(-14, 14), py + ch * k / 6);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(160,220,255,' + clamp(L.t / 0.3, 0, 1).toFixed(2) + ')';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (L.t <= 0) S.lfx.splice(i, 1);
  }
}

/* ---------------- 输入 ---------------- */
let drawing = false, erasing = false, panning = false, panBySpace = false, lastPan = null, spaceDown = false;
let lastBrush = 0;
let mouse = { x: 0, y: 0, in: false }; // 鼠标世界坐标，用于画笔范围预览

function screenToWorld(sx, sy) {
  // sx/sy 为 CSS 像素，先转为物理像素再换算
  const c = S.cam, dpr = cv.width / cv.clientWidth;
  return {
    x: (sx * dpr - cv.width / 2) / c.zoom + c.x,
    y: (sy * dpr - cv.height / 2) / c.zoom + c.y,
  };
}
function onDown(e) {
  const sx = e.clientX - cv.getBoundingClientRect().left, sy = e.clientY - cv.getBoundingClientRect().top;
  const w = screenToWorld(sx, sy);
  mouse.x = w.x; mouse.y = w.y; mouse.in = true;
  lastPan = null;
  if (e.button === 1 || (spaceDown && e.button === 0)) {
    panning = true; panBySpace = spaceDown && e.button === 0; lastPan = { sx, sy }; return;
  }
  void w;
  if (e.button === 2) { erasing = true; S.tip = ''; brushAt(w.x, w.y, 'erase'); return; }
  drawing = true;
  brushAt(w.x, w.y, S.tool);
  lastBrush = performance.now();
}
function onMove(e) {
  const sx = e.clientX - cv.getBoundingClientRect().left, sy = e.clientY - cv.getBoundingClientRect().top;
  const w = screenToWorld(sx, sy);
  mouse.x = w.x; mouse.y = w.y; mouse.in = true;
  if (panning && lastPan) {
    const c = S.cam, dpr = cv.width / cv.clientWidth;
    c.x -= (sx - lastPan.sx) * dpr / c.zoom; c.y -= (sy - lastPan.sy) * dpr / c.zoom;
    lastPan = { sx, sy };
    return;
  }
  const now = performance.now();
  if ((drawing || erasing) && now - lastBrush > 26) {
    brushAt(w.x, w.y, erasing ? 'erase' : S.tool);
    lastBrush = now;
  }
}
function onUp(e) {
  if (e.button === 1) { panning = false; panBySpace = false; lastPan = null; }
  else if (e.button === 0) { drawing = false; panning = false; panBySpace = false; lastPan = null; }
  else if (e.button === 2) erasing = false;
}
cv.addEventListener('mousedown', onDown);
window.addEventListener('mousemove', onMove);
window.addEventListener('mouseup', onUp);
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => {
  e.preventDefault();
  // Chrome 等浏览器在按住 Shift 滚轮时把滚动量放到 deltaX（横向），
  // deltaY 为 0，若只用 deltaY 判断会导致缩放方向永远相同（只能放大）。
  const dy = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
  if (e.shiftKey) {
    const c = S.cam;
    const f = dy > 0 ? 0.88 : 1.14;
    c.zoom = clamp(c.zoom * f, 1.5, 14);
  } else {
    S.brush = clamp(S.brush + (dy > 0 ? -1 : 1), 1, 50);
    document.getElementById('brush-size').textContent = S.brush;
    document.getElementById('brush-range').value = S.brush;
  }
}, { passive: false });
cv.addEventListener('mouseleave', () => { mouse.in = false; });
window.addEventListener('keydown', e => {
  if (e.code === 'KeyP') { e.preventDefault(); togglePause(); } // 暂停改为 P，空格专用于平移
  if (e.key === '1') setSpeed(1);
  if (e.key === '2') setSpeed(2);
  if (e.key === '3') setSpeed(4);
  if (e.key === '4') setSpeed(8);
  if (e.code === 'Space') { e.preventDefault(); spaceDown = true; }
});
window.addEventListener('keyup', e => {
  if (e.code === 'Space') {
    spaceDown = false;
    // 空格一松开平移立即失效（即使鼠标仍按住），仅限空格发起的平移，中键平移不受影响
    if (panBySpace) { panning = false; panBySpace = false; lastPan = null; }
  }
});
window.addEventListener('resize', resize);

function resize() {
  cv.width = cv.clientWidth * devicePixelRatio;
  cv.height = cv.clientHeight * devicePixelRatio;
}
resize();

/* ---------------- UI / 存档 ---------------- */
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.add('hidden'), 2600);
}
const GROUPS = [
  { title: '地形', tools: [
    { id: 'grass', ico: '🌱', name: '草地', desc: '绘制草地' },
    { id: 'forest', ico: '🌲', name: '森林', desc: '绘制森林（食物来源）' },
    { id: 'water', ico: '💧', name: '浅水', desc: '绘制浅水' },
    { id: 'deep', ico: '🌊', name: '深水', desc: '绘制深水' },
    { id: 'sand', ico: '🏖️', name: '沙地', desc: '绘制沙地' },
    { id: 'stone', ico: '⛰️', name: '山', desc: '绘制石山' },
    { id: 'snow', ico: '❄️', name: '雪地', desc: '绘制雪地' },
    { id: 'lava', ico: '🌋', name: '熔岩', desc: '绘制熔岩（灼烧生物）' },
    { id: 'dirt', ico: '🟫', name: '焦土', desc: '绘制烧焦土地' },
  ]},
  { title: '生物', tools: [
    { id: 'human', ico: '👤', name: '人类', desc: '放置人类 — 会建村、发展、战争' },
    { id: 'elf', ico: '🧝', name: '精灵', desc: '放置精灵' },
    { id: 'dwarf', ico: '🧔', name: '矮人', desc: '放置矮人' },
    { id: 'orc', ico: '👹', name: '兽人', desc: '放置兽人（好战）' },
    { id: 'sheep', ico: '🐑', name: '羊', desc: '放置羊群' },
    { id: 'cow', ico: '🐄', name: '牛', desc: '放置牛群' },
    { id: 'wolf', ico: '🐺', name: '狼', desc: '放置狼群（捕食者）' },
    { id: 'dragon', ico: '🐉', name: '巨龙', desc: '放置巨龙（毁灭者）' },
  ]},
  { title: '灾害', tools: [
    { id: 'meteor', ico: '☄️', name: '陨石', desc: '召唤陨石雨轰炸' },
    { id: 'lightning', ico: '⚡', name: '闪电', desc: '雷击目标（可点燃森林）' },
    { id: 'tornado', ico: '🌪️', name: '龙卷风', desc: '召唤龙卷风横扫' },
    { id: 'earthquake', ico: '💥', name: '地震', desc: '引发全图地震' },
    { id: 'volcano', ico: '🌋', name: '火山', desc: '创造活火山' },
    { id: 'virus', ico: '🦠', name: '瘟疫', desc: '散播瘟疫' },
    { id: 'fire', ico: '🔥', name: '天火', desc: '点燃区域内森林草地' },
    { id: 'rain', ico: '🌧️', name: '甘霖', desc: '降雨灭火疗伤复苏土地' },
  ]},
  { title: '神术', tools: [
    { id: 'heal', ico: '💚', name: '治愈', desc: '治愈区域内的生物' },
    { id: 'erase', ico: '🧹', name: '抹除', desc: '清除生物与建筑（也可右键）' },
  ]},
];
function buildToolbar() {
  const host = document.getElementById('tool-groups');
  host.innerHTML = '';
  for (const g of GROUPS) {
    const gd = document.createElement('div'); gd.className = 'group';
    const t = document.createElement('div'); t.className = 'gtitle'; t.textContent = g.title;
    const btns = document.createElement('div'); btns.className = 'gbtns';
    for (const tool of g.tools) {
      const b = document.createElement('button');
      b.className = 'tool'; b.dataset.tool = tool.id;
      b.innerHTML = '<span class="t-ico">' + tool.ico + '</span><span>' + tool.name + '</span>';
      b.title = tool.desc;
      b.addEventListener('click', () => selectTool(tool.id));
      if (tool.id === S.tool) b.classList.add('active');
      btns.appendChild(b);
    }
    gd.appendChild(t); gd.appendChild(btns);
    host.appendChild(gd);
  }
  // 存档按钮
  document.querySelectorAll('.tool[data-tool]').forEach(b => {
    const id = b.dataset.tool;
    if (!['save', 'load', 'new'].includes(id)) return;
    b.addEventListener('click', () => {
      if (id === 'save') saveGame();
      if (id === 'load') loadGame();
      if (id === 'new') { if (confirm('确定要重新生成世界吗？当前世界将被覆盖。')) { genWorld(); } }
    });
  });
}
function selectTool(id) {
  S.tool = id;
  document.querySelectorAll('.tool').forEach(b => b.classList.toggle('active', b.dataset.tool === id));
  const g = GROUPS.flatMap(x => x.tools).find(x => x.id === id);
  S.tip = g ? g.desc : '';
  document.getElementById('tip').textContent = S.tip;
}
function setSpeed(n) {
  S.speed = n; S.paused = false;
  document.querySelectorAll('.spd').forEach(b => b.classList.toggle('active', +b.dataset.spd === n));
  document.getElementById('btn-pause').classList.remove('active');
  document.getElementById('btn-pause').textContent = '⏸️';
}
function togglePause() {
  S.paused = !S.paused;
  const b = document.getElementById('btn-pause');
  b.classList.toggle('active', S.paused);
  b.textContent = S.paused ? '▶️' : '⏸️';
}
function setBrushShape(sh) {
  S.brushShape = sh;
  document.getElementById('shape-square').classList.toggle('active', sh === 'square');
  document.getElementById('shape-circle').classList.toggle('active', sh === 'circle');
}
function initBrushUI() {
  const range = document.getElementById('brush-range');
  range.value = S.brush;
  document.getElementById('brush-size').textContent = S.brush;
  range.addEventListener('input', () => {
    S.brush = clamp(+range.value, 1, 50);
    document.getElementById('brush-size').textContent = S.brush;
  });
  setBrushShape(S.brushShape);
  document.getElementById('shape-square').addEventListener('click', () => setBrushShape('square'));
  document.getElementById('shape-circle').addEventListener('click', () => setBrushShape('circle'));
}
function updateStats() {
  const c = { human: 0, elf: 0, dwarf: 0, orc: 0, sheep: 0, cow: 0, wolf: 0, dragon: 0 };
  for (const e of S.entities) if (e.type === 'creature' && c[e.race] !== undefined) c[e.race]++;
  document.getElementById('st-pop').textContent = S.entities.filter(e => e.type === 'creature').length;
  document.getElementById('st-human').textContent = c.human;
  document.getElementById('st-elf').textContent = c.elf;
  document.getElementById('st-dwarf').textContent = c.dwarf;
  document.getElementById('st-orc').textContent = c.orc;
  document.getElementById('st-village').textContent = S.villages.length;
  document.getElementById('st-time').textContent = (S.time / 60 | 0) + '年';
  document.getElementById('st-fps').textContent = S.fps;
}

/* ---------------- 存档 ---------------- */
function saveGame() {
  try {
    const data = {
      v: 1, seed: S.seed, time: S.time,
      nextId: S.nextId, nextVillage: S.nextVillage,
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
      villages: S.villages,
      fires: Array.from(S.fires.values()),
      volcanoes: S.volcanoes,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    toast('✅ 世界已保存到浏览器');
  } catch (err) {
    toast('⚠️ 保存失败: ' + err.message);
  }
}
function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) { toast('⚠️ 没有找到存档'); return; }
    const d = JSON.parse(raw);
    if (!d.tiles || d.tiles.length !== W * H) { toast('⚠️ 存档数据损坏'); return; }
    S.tiles = Uint8Array.from(d.tiles);
    S.seed = d.seed; S.time = d.time;
    S.nextId = d.nextId; S.nextVillage = d.nextVillage;
    S.entities = []; S.buildings = []; S.villages = [];
    S.fires = new Map(); S.volcanoes = []; S.rains = [];
    S.particles = []; S.lfx = [];
    const byId = {};
    for (const o of d.entities) {
      const e = {
        id: o.id, type: o.type, race: o.race, x: o.x, y: o.y, dir: o.dir || 0,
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
    S.villages = d.villages || [];
    // JSON 反序列化后村庄与建筑的引用断裂，重建关联
    for (const v of S.villages) {
      v.buildings = S.buildings.filter(b => b.race === v.race && Math.abs(b.x - v.x) <= 7 && Math.abs(b.y - v.y) <= 7);
    }
    for (const f of (d.fires || [])) S.fires.set(f.x + ',' + f.y, f);
    S.volcanoes = d.volcanoes || [];
    buildTileData();
    toast('✅ 存档已读取');
  } catch (err) {
    toast('⚠️ 读取失败: ' + err.message);
  }
}

/* ---------------- 启动 ---------------- */
buildToolbar();
initBrushUI();
genWorld();
setSpeed(1);
requestAnimationFrame(loop);
setInterval(updateStats, 300);
// 调试/自动化验证钩子
window.__S = S;
