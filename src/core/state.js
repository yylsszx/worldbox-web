import { W, H } from './constants.js';

// 全局可变状态：模拟数据 + 相机 + 当前工具
export const S = {
  tiles: new Uint8Array(W * H),
  w: W, h: H,               // 当前世界尺寸（生成/读取时更新）
  entities: [], buildings: [], villages: [],
  fires: new Map(),       // "x,y" -> {x,y,hp}
  apples: new Map(),      // "x,y" -> 剩余再生 tick（被摘走的果树）
  volcanoes: [],          // {x,y,cd}
  rains: [],              // {x,y,r,life}
  particles: [], lfx: [], // 粒子 / 闪电特效
  disasters: [],          // 本 tick 的天灾实体缓存（龙卷风/火山/陨石），供威胁扫描共用
  cam: { x: W / 2, y: H / 2, zoom: 3.4, shake: 0 },
  tool: 'grass', brush: 2, tip: '',
  combat: 'normal',         // 交战模式：normal 普通(默认,兽人/熊/狼/龙交战) / peace 和平(生物互不攻击) / frenzy 狂暴(异族皆敌)
  paused: false, speed: 1, time: 0, seed: 1,
  fx: [],                   // 战斗特效：dmg(浮动伤害) / slash(挥砍) / claw(爪痕) / ring(震荡环) / boom(爆闪)
  fps: 60, nextId: 1, nextVillage: 1,
  spawnCd: {},            // 工具出生冷却
  selected: null,         // 当前选中查看的实体/建筑
};

// 画布上下文（脚本以 module 方式 defer 加载，DOM 已就绪）
export const cv = document.getElementById('cv');
export const ctx = cv.getContext('2d');
export const off = document.createElement('canvas');   // 瓦片离屏画布
off.width = W * 8; off.height = H * 8;
export const octx = off.getContext('2d');

// 输入状态：跨模块共享的可变对象（ESM 的 import 绑定只读，故用对象承载）
export const input = {
  mouse: { x: 0, y: 0, in: false }, // 鼠标世界坐标，用于画笔范围预览
  drawing: false, erasing: false, panning: false, panBySpace: false,
  spaceDown: false, lastPan: null, lastBrush: 0,
};

// 缩放范围（随画布与世界尺寸动态变化）：
//   下限 = 全地图可见且四周各留 10px 间距
//   上限 = 放大到约 20×20 瓦片颗粒度（视野高约 20 瓦片）
// 画布物理尺寸用 clientWidth × devicePixelRatio 计算，避免依赖 resize() 时机
export function zoomLimits() {
  const dpr = window.devicePixelRatio || 1;
  const pw = cv.clientWidth * dpr || cv.width, ph = cv.clientHeight * dpr || cv.height;
  const min = Math.max(0.08, Math.min((pw - 20 * dpr) / S.w, (ph - 20 * dpr) / S.h));
  const max = Math.max(min * 1.05, Math.min(pw, ph) / 20);
  return { min, max };
}
