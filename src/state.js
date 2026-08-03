import { W, H } from './constants.js';

// 全局可变状态：模拟数据 + 相机 + 当前工具
export const S = {
  tiles: new Uint8Array(W * H),
  w: W, h: H,               // 当前世界尺寸（生成/读取时更新）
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
