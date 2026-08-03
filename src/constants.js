// 世界常量：地图尺寸 / 瓦片类型 / 实体上限 / 存档标识
export let W = 240, H = 240;                       // 瓦片数（动态，生成世界时可改）
export const SIZES = { small: 300, medium: 500, large: 800 }; // 地图大小三档
export function setWorldSize(w, h) { W = w; H = h; }
export const T_DEEP = 0, T_WATER = 1, T_SAND = 2, T_GRASS = 3,
      T_FOREST = 4, T_STONE = 5, T_SNOW = 6, T_LAVA = 7, T_DIRT = 8;
export const TILE_NAMES = ['深水','浅水','沙地','草地','森林','石山','雪地','熔岩','焦土'];
export const MAX_ENT = 1300;                          // 实体上限
export const MAX_VILLAGE = 48;                        // 村庄上限
export const PER_HOUSE = 4;                           // 每栋房屋可承载人口（村庄拥挤阈值）
export const APPLE_GROW = 40;                         // 苹果被采后再生的 tick 数
export const STAGES = [                               // 文明阶段（按村庄人口阈值）
  { name: '部落', min: 0 },
  { name: '村庄', min: 8 },
  { name: '城镇', min: 20 },
  { name: '王国', min: 40 },
];
export const SAVE_KEY = 'worldbox_web_save_v1';

export const TILE_COLORS = {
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
export const TILE_SHADE = {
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
