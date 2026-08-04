import { W, H, SIZES, setWorldSize, T_DEEP, T_WATER, T_SAND, T_GRASS, T_FOREST, T_STONE, T_SNOW, T_LAVA } from '../core/constants.js';
import { S, off, zoomLimits } from '../core/state.js';
import { fbm, clamp } from '../core/utils.js';
import { buildTileData } from './tiles.js';
import { toast } from '../core/notify.js';

// 地图模板：不同参数产生不同地貌（多样化的种子世界）
export const TEMPLATES = {
  classic: {
    name: '大陆', freq: 0.055, freq2: 0.085,
    sea: 0.40, sand: 0.44, grass: 0.50, forest: 0.72, forest2: 0.80, stone: 0.86,
    forestN: 0.48, forestN2: 0.60, ring: false, mountainBias: 0, style: 'classic',
  },
  archipelago: {
    name: '群岛', freq: 0.075, freq2: 0.115,
    sea: 0.46, sand: 0.50, grass: 0.56, forest: 0.74, forest2: 0.82, stone: 0.88,
    forestN: 0.50, forestN2: 0.62, ring: false, mountainBias: 0, style: 'classic',
  },
  ring: {
    name: '环形岛', freq: 0.055, freq2: 0.085,
    sea: 0.42, sand: 0.46, grass: 0.52, forest: 0.74, forest2: 0.82, stone: 0.86,
    forestN: 0.48, forestN2: 0.60, ring: true, mountainBias: 0, style: 'classic',
  },
  mountains: {
    name: '山地', freq: 0.05, freq2: 0.08,
    sea: 0.30, sand: 0.34, grass: 0.44, forest: 0.60, forest2: 0.66, stone: 0.72,
    forestN: 0.42, forestN2: 0.54, ring: false, mountainBias: 0.10, style: 'classic',
  },
  frozen: {
    name: '冰原', freq: 0.055, freq2: 0.085,
    sea: 0.44, sand: 0, grass: 0, forest: 0, forest2: 0, stone: 0,
    forestN: 0.5, forestN2: 0.6, ring: false, mountainBias: 0, style: 'frozen',
  },
  scorched: {
    name: '熔岩带', freq: 0.055, freq2: 0.085,
    sea: 0.50, sand: 0, grass: 0, forest: 0, forest2: 0, stone: 0,
    forestN: 0.5, forestN2: 0.6, ring: false, mountainBias: 0, style: 'scorched',
  },
};

// 字符串种子 -> 稳定整数（FNV-1a）
export function seedNum(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function genWorld(seed, template, size) {
  const n = (size && SIZES[size]) || SIZES.medium;
  setWorldSize(n, n);
  S.w = W; S.h = H;
  S.tiles = new Uint8Array(W * H);
  off.width = W * 8; off.height = H * 8;
  S.seed = (seed != null && String(seed) !== '') ? seedNum(String(seed)) : (Math.random() * 1e9) | 0;
  const tp = TEMPLATES[template] || TEMPLATES.classic;
  const t = S.tiles;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const e = fbm(x * tp.freq, y * tp.freq, 4);
    const m = fbm(x * tp.freq2 + 37.3, y * tp.freq2 + 91.7, 3);
    // 岛屿边缘下沉
    const ed = Math.min(Math.min(x, W - 1 - x), Math.min(y, H - 1 - y)) / 16;
    let h = e * clamp(ed, 0.25, 1) + (1 - clamp(ed, 0.25, 1)) * 0.22;
    if (tp.ring) {
      // 环形岛：环带（|d-0.5| 小处）抬升，中心与外缘下沉
      const dx = (x - W / 2) / (W / 2), dy = (y - H / 2) / (H / 2);
      const d = Math.hypot(dx, dy);
      const ring = Math.min(1, Math.abs(d - 0.5) / 0.28);
      h = h * 0.55 + (1 - ring) * 0.55;
    }
    h += tp.mountainBias;

    let tt;
    if (tp.style === 'frozen') {
      tt = h < tp.sea ? (h < tp.sea - 0.1 ? T_DEEP : T_WATER)
           : h < 0.52 ? T_GRASS : T_SNOW;
    } else if (tp.style === 'scorched') {
      tt = h < tp.sea ? (h < tp.sea - 0.1 ? T_DEEP : T_WATER)
           : h < 0.72 ? T_LAVA : T_STONE;
    } else {
      if (h < tp.sea) tt = h < tp.sea - 0.1 ? T_DEEP : T_WATER;
      else if (h < tp.sand) tt = T_SAND;
      else if (h < tp.grass) tt = T_GRASS;
      else if (h < tp.forest) tt = m > tp.forestN ? T_FOREST : T_GRASS;
      else if (h < tp.forest2) tt = m > tp.forestN2 ? T_FOREST : T_GRASS;
      else if (h < tp.stone) tt = T_STONE;
      else tt = T_SNOW;
    }
    t[y * W + x] = tt;
  }
  S.entities = []; S.buildings = []; S.villages = [];
  S.fires = new Map(); S.apples = new Map(); S.volcanoes = []; S.rains = [];
  S.particles = []; S.lfx = []; S.time = 0;
  S.nextId = 1; S.nextVillage = 1;
  S.cam.x = W / 2; S.cam.y = H / 2; S.cam.zoom = zoomLimits().min; // 初始即全图，四周留 10px
  buildTileData();
  toast('新世界已生成（' + W + '×' + H + '，' + tp.name + '，种子 ' + S.seed + '）');
  return S.seed;
}
