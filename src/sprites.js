import { RACES } from './races.js';

// 像素 sprite：字符网格 -> 小离屏 canvas（渲染时硬边缩放，营造像素风）
function canvasOf(rows, pal) {
  const h = rows.length, w = rows[0].length;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const img = g.createImageData(w, h);
  const hex = s => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
  const cache = {};
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = rows[y][x];
    if (k === '.') continue;
    const o = (y * w + x) * 4;
    let col = cache[k];
    if (!col) { col = hex(pal[k]); cache[k] = col; }
    img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

const HR = RACES.human, ER = RACES.elf, DR = RACES.dwarf, OR = RACES.orc,
      SR = RACES.sheep, CR = RACES.cow, WR = RACES.wolf, BR = RACES.dragon,
      BB = RACES.bear;

const humanM = canvasOf([
  '..HHHH....',
  '.HHHHHH...',
  '.SSSSSS...',
  '.SSSSSS...',
  '..EES.....',
  '.BBBBBBBB.',
  '.BBBBBBBB.',
  '.BB..BB...',
  '.LL..LL...',
  '..........',
], { H: HR.hair[0], S: HR.skin, E: '#2a2a2a', B: HR.color, L: '#5a5a5a' });
const humanF = canvasOf([
  '.HHHHHH...',
  '.HHHHHH...',
  '.SSSSSS...',
  '.SSSSSS...',
  '..EES.....',
  '.BBBBBBBB.',
  '.BBBBBBBB.',
  '.BB..BB...',
  '.LL..LL...',
  '..........',
], { H: HR.hair[1], S: HR.skin, E: '#2a2a2a', B: HR.color, L: '#5a5a5a' });

const elfM = canvasOf([
  'EE.HHHH...',
  'EE.HHHH...',
  '..SSSSSS..',
  '..SSSSSS..',
  '..EES.....',
  '.GGGGGGGG.',
  '.GGGGGGGG.',
  '.GG..GG...',
  '.LL..LL...',
  '..........',
], { E: ER.skin, H: ER.hair[0], S: ER.skin, G: ER.color, L: '#5a5a5a' });
const elfF = canvasOf([
  'EEHHHHHH..',
  'EEHHHHHH..',
  '..SSSSSS..',
  '..SSSSSS..',
  '..EES.....',
  '.GGGGGGGG.',
  '.GGGGGGGG.',
  '.GG..GG...',
  '.LL..LL...',
  '..........',
], { E: ER.skin, H: ER.hair[1], S: ER.skin, G: ER.color, L: '#5a5a5a' });

const dwarfM = canvasOf([
  '..HHHH....',
  '.HHHHHH...',
  '.SSSSSS...',
  '.SSSSSS...',
  '..EES.....',
  '.HHHHHH...',
  '.HHHHHH...',
  '.BBBBBBBB.',
  '.BB..BB...',
  '..........',
], { H: DR.hair[0], S: DR.skin, E: '#2a2a2a', B: DR.color, L: '#4a4a4a' });
const dwarfF = canvasOf([
  '..HHHH....',
  '.HHHHHH...',
  '.SSSSSS...',
  '.SSSSSS...',
  '..EES.....',
  '.BBBBBBBB.',
  '.BBBBBBBB.',
  '.BB..BB...',
  '.LL..LL...',
  '..........',
], { H: DR.hair[1], S: DR.skin, E: '#2a2a2a', B: DR.color, L: '#4a4a4a' });

const orcM = canvasOf([
  '..dddd....',
  '.dSSSSd...',
  '.GSSSSG...',
  '..ESSS....',
  'GWWWWWWW..',
  '.SSSSSSSS.',
  '.SSSSSSSS.',
  '.LL.LL....',
  '.LL.LL....',
  '..........',
], { d: OR.hair[0], G: OR.color, S: OR.skin, E: '#d03020', W: '#eeeeee', L: '#4a4a4a' });
const orcF = canvasOf([
  '..dddd....',
  '.ddSSdd...',
  '.GSSSSG...',
  '..ESSS....',
  'GWWWWWWW..',
  '.SSSSSSSS.',
  '.SSSSSSSS.',
  '.LL.LL....',
  '.LL.LL....',
  '..........',
], { d: OR.hair[0], G: OR.color, S: OR.skin, E: '#d03020', W: '#eeeeee', L: '#4a4a4a' });

const sheep = canvasOf([
  '.wwwwww...',
  'wwwwwwww..',
  'wwwwwwww..',
  'wSSwwwwww.',
  'wESwwwww..',
  '.LL.LL....',
  '.LL.LL....',
  '..........',
], { w: '#f2f0e8', S: '#3a3a3a', E: '#222222', L: '#999999' });

const cow = canvasOf([
  '.OO.......',
  '.OO.......',
  'FFFFFFFF..',
  'FEFFFFFF..',
  'BBBBBBBB..',
  '.LL.LL....',
  '.LL.LL....',
  '..........',
], { O: '#e8d9b8', F: '#f0e8d8', E: '#222222', B: CR.color, L: '#5a4a3a' });

const wolf = canvasOf([
  '.dd.dd....',
  '.dd.dd....',
  'SSSSSS....',
  'ESSSSS....',
  'GGGGGGGGdd',
  'GGGGGGGGdd',
  '.LL.LL....',
  '.LL.LL....',
], { d: '#3a3a44', S: WR.skin, E: '#111111', G: WR.color, L: '#444444' });

const bear = canvasOf([
  '.dd..dd...',
  '.dd..dd...',
  'SSSSSSSS..',
  'ESSSSSS...',
  'BBBBBBBBB.',
  'BBBBBBBBB.',
  '.LL.LL....',
  '.LL.LL....',
], { d: '#3a2a1a', S: BB.skin, E: '#1a1a1a', B: BB.color, L: '#3a2a1a' });

const dragon = canvasOf([
  '..d.d...........',
  '.dSdS...........',
  '.ESSS...........',
  '...SS...........',
  '..ww....ww......',
  '.wwww..wwww.....',
  '.bbbbbbbbbbbb...',
  '.bbbbbbbbbbbb...',
  '.bb.bb.bb.bb....',
  '.LL.LL.LL.LL....',
], { d: '#5a1010', S: BR.skin, E: '#ffffff', w: '#d8d8d8', b: BR.color, L: '#7a1a1a' });

export const SPRITES = {
  human: { m: humanM, f: humanF },
  elf: { m: elfM, f: elfF },
  dwarf: { m: dwarfM, f: dwarfF },
  orc: { m: orcM, f: orcF },
  sheep: { m: sheep, f: sheep },
  cow: { m: cow, f: cow },
  wolf: { m: wolf, f: wolf },
  bear: { m: bear, f: bear },
  dragon: { m: dragon, f: dragon },
};

/* ---------------- 建筑 / 火山 ---------------- */
const HOUSE_ROWS = [
  '..CCCCCC..',
  '.CCCCCCCC.',
  'CCCCCCCCCC',
  'BBBBBBBBBB',
  'BWWWWWWWWB',
  'BWDDWWDDWB',
  'BWDDWWDDWB',
  'BWWWWWWWWB',
  'BBBBBBBBBB',
];
const HALL_ROWS = [
  '..CCCCCCCC..',
  '.CCCCCCCCCC.',
  'CCCCCCCCCCCC',
  'CCCCCCCCCCCC',
  'BBBBBBBBBBBB',
  'BWWWWWWWWWWB',
  'BWDDDDDDDDWB',
  'BWDDDDDDDDWB',
  'BWDDDDDDDDWB',
  'BWWWWWWWWWWB',
  'BBBBBBBBBBBB',
];
const BUILD_CACHE = { house: {}, hall: {} };
export function buildingSprite(race, hall) {
  const color = RACES[race] ? RACES[race].color : '#aaa';
  const key = hall ? 'hall' : 'house';
  let c = BUILD_CACHE[key][race];
  if (!c) {
    c = canvasOf(hall ? HALL_ROWS : HOUSE_ROWS, { C: color, B: '#8a6a48', W: '#e8d9b8', D: '#5a3c22' });
    BUILD_CACHE[key][race] = c;
  }
  return c;
}

export const VOLCANO = canvasOf([
  '....MMMM....',
  '...MMMMMM...',
  '..MMMMMMMM..',
  '..MMMMMMMM..',
  'RRRRRRRRRRRR',
  'RRRRRRRRRRRR',
  '..RRR..RRR..',
  '...RR..RR...',
  '...RR..RR...',
], { M: '#ff7733', R: '#4a3a28' });

/* ---------------- 火焰 / 尘土 ---------------- */
const F0 = canvasOf([
  '..YY....',
  '.YYOOY..',
  '.YOOOY..',
  'YOOYOY..',
  'YOYOOY..',
  'OOYYOO..',
  'OOOOOO..',
  '........',
], { O: '#ff8c1e', Y: '#ffdc50' });
const F1 = canvasOf([
  '...YY...',
  '..YOO...',
  '.YOOOY..',
  'YOOOYY..',
  'YYOOOY..',
  'YOOYOO..',
  'OOOOOO..',
  '........',
], { O: '#ff8c1e', Y: '#ffdc50' });
const F2 = canvasOf([
  '.YY.....',
  'YOYOY...',
  'YOOOY...',
  'YOYYOO..',
  'OYOOOY..',
  'OOYOOO..',
  'OOOOOO..',
  '........',
], { O: '#ff8c1e', Y: '#ffdc50' });
export const FIRE_SPRITES = [F0, F1, F2];

export const DUST = canvasOf([
  '..cccc..',
  '.cccccc.',
  'cccccccc',
  'cccccccc',
  '.cccccc.',
  '..cccc..',
  '...cc...',
  '........',
], { c: '#7a6a58' });

/* ---------------- 工具栏图标（像素，与游戏风格统一） ---------------- */
const icon = (rows, pal) => canvasOf(rows, pal);
export const ICONS = {
  grass: icon([
    '..........',
    '..........',
    '....GG....',
    '...GGG....',
    '..GGGGG...',
    '..GGGGG...',
    '.GGGGGGG..',
    '.GGGGGGG..',
    'GGGGGGGGG.',
    'GGGGGGGGG.',
  ], { G: '#5aa844' }),
  forest: icon([
    '....FF....',
    '...FFFF...',
    '..FFFFFF..',
    '..FFFFFF..',
    '.FFFFFFFF.',
    '.FFFFFFFF.',
    '.....T....',
    '....TT....',
    '....TT....',
    '....TT....',
  ], { F: '#3f8a3a', T: '#6b4a2a' }),
  water: icon([
    'BBBBBBBBBB',
    'BBBBBBBBBB',
    'BBwBBBBBwB',
    'BBBBwBBBBB',
    'BBBBBBBBwB',
    'BwBBBBBBBB',
    'BBBBwBBBBB',
    'BBBBBBBBBB',
    'BBwBBBBBBB',
    'BBBBBBBBwB',
  ], { B: '#2f5f9e', w: '#9fc4e8' }),
  deep: icon([
    'DDDDDDDDDD',
    'DDDDDDDDDD',
    'DDDdDDDDDD',
    'DDDDDdDDDD',
    'DDdDDDDDDD',
    'DDDDDDDDDD',
    'DDDDDdDDDD',
    'DDdDDDDDDD',
    'DDDDDDDDDD',
    'DDDDDDDdDD',
  ], { D: '#1a3460', d: '#2a4676' }),
  sand: icon([
    'SSSSSSSSSS',
    'SSSSSSSSSS',
    'SSsSSSSsSS',
    'SSSSsSSSSS',
    'SSSSSSSSsS',
    'SsSSSSSSSS',
    'SSSSsSSSSS',
    'SSSSSSSSSS',
    'SSsSSSSsSS',
    'SSSSSSSSSS',
  ], { S: '#d6bf7e', s: '#efe0a8' }),
  stone: icon([
    '...GGGG...',
    '...GGGG...',
    '..GGGGGG..',
    '..GGGGGG..',
    '..GGGGGG..',
    '.GGGGGGGG.',
    '.GGGGGGGG.',
    '.GGGGGGGG.',
    'GGGGGGGGGG',
    'GGGGGGGGGG',
  ], { G: '#8a8a92' }),
  snow: icon([
    'WWWWWWWWWW',
    'WWWWWWWWWW',
    'WWWWWWWWWW',
    'WwWWWWWWwW',
    'WWWWWWWWWW',
    'WWwWWWWWWW',
    'WWWWWWWWWW',
    'WWWWwWWWWW',
    'WWWWWWWWWW',
    'WWWWWWWWWW',
  ], { W: '#c8d4e8', w: '#ffffff' }),
  lava: icon([
    '..........',
    '..........',
    '...YY.....',
    '..YLLY....',
    '..YLLLY...',
    '.YLLLLLY..',
    '.YLLLLLY..',
    'YLLLLLLLY.',
    'YLLLLLLLY.',
    'YLLLLLLLY.',
  ], { Y: '#ffcf3a', L: '#ff6a1e' }),
  dirt: icon([
    'DDDDDDDDDD',
    'DDDDDDDDDD',
    'DDdDDDDdDD',
    'DDDDDDDDDD',
    'DDcDDDDDDD',
    'DDDDDDcDDD',
    'DDDDDDDDDD',
    'DcDDDDDDDD',
    'DDDDDcDDDD',
    'DDDDDDDDDD',
  ], { D: '#5a4230', d: '#3a2c1e', c: '#6e5a42' }),
  meteor: icon([
    '..........',
    '...YY.....',
    '..YLLY....',
    '.YLLLLY...',
    '.YLLLLY...',
    '..YLLY....',
    '..YOOY....',
    '...OO.....',
    '...OO.....',
    '..........',
  ], { Y: '#ffd94a', L: '#ff8c1e', O: '#ff6a1e' }),
  lightning: icon([
    '..........',
    '.....W....',
    '....WW....',
    '...WW.....',
    '..WWW.....',
    '.WWW......',
    'WWW.......',
    '.WW.......',
    '.W........',
    '..........',
  ], { W: '#ffd94a' }),
  tornado: icon([
    '..........',
    '..........',
    '...CC.....',
    '..CCCC....',
    '.CCCCCC...',
    '.CCCCCC...',
    '..CCCC....',
    '..CCCC....',
    '...CC.....',
    '...C......',
  ], { C: '#b0a898' }),
  earthquake: icon([
    '..........',
    '..........',
    '..........',
    '..DD..DD..',
    '.DD..DD...',
    '..DD..DD..',
    '.DD..DD...',
    '..DD..DD..',
    '..........',
    '..........',
  ], { D: '#4a3626' }),
  virus: icon([
    '..........',
    '...c.c....',
    '....c.....',
    '..ccccc...',
    '...ccc....',
    '..ccccc...',
    '....c.....',
    '...c.c....',
    '..........',
    '..........',
  ], { c: '#5bbf3f' }),
  rain: icon([
    '..........',
    '..........',
    '..........',
    '..........',
    '.B..B..B..',
    '.B..B..B..',
    '.B..B..B..',
    '..........',
    '..........',
    '..........',
  ], { B: '#6fa8e8' }),
  heal: icon([
    '..........',
    '....GG....',
    '....GG....',
    '.GGGGGG...',
    '.GGGGGG...',
    '....GG....',
    '....GG....',
    '..........',
    '..........',
    '..........',
  ], { G: '#5fe08a' }),
  erase: icon([
    'RRRRRRRRRR',
    'R........R',
    'R.XXXXXX.R',
    'R.XX..XX.R',
    'R.XX..XX.R',
    'R.XXXXXX.R',
    'R........R',
    'RRRRRRRRRR',
    '..........',
    '..........',
  ], { R: '#8a6a48', X: '#e8d9c0' }),
  save: icon([
    '..........',
    '.SSSSSSSS.',
    '.SwwwwwwS.',
    '.SwwwwwwS.',
    '.SSSSSSSS.',
    '.SSSSSSSS.',
    '.SwwwwwwS.',
    '.SwwwwwwS.',
    '.SSSSSSSS.',
    '..........',
  ], { S: '#4a7fd9', w: '#1e2a3a' }),
  load: icon([
    '..YYYYYY..',
    '.YYYYYYYY.',
    'YYYYYYYYYY',
    'YYYYYYYYYY',
    'YYYYYYYYYY',
    'YYYYYYYYYY',
    'YYYYYYYYYY',
    'YYYYYYYYYY',
    'YYYYYYYYYY',
    'YYYYYYYYYY',
  ], { Y: '#e0b04e' }),
  new: icon([
    '..........',
    '.GGGGGGGG.',
    '.GwwwwwwG.',
    '.GwwGGwwG.',
    '.GwwGGwwG.',
    '.GwwGGwwG.',
    '.GwwGGwwG.',
    '.GwwwwwwG.',
    '.GGGGGGGG.',
    '..........',
  ], { G: '#2f5f9e', w: '#3f8a3a' }),
};

/* ---------------- 顶部 UI 图标（品牌 / 按钮） ---------------- */
export const TOP_ICONS = {
  logo: icon([
    '.....GGGG.......',
    '...GGGGGGGG.....',
    '..GGGGGGGGGG....',
    '.GGGbbGGGGGGG...',
    '.GGbbbbGGGGGGGG.',
    'GGGGbbbGGGGGGGGG',
    'GGGGGGGGGGGGGGGG',
    'GGGGGGGGGGGGGGGG',
    'GGGGGGGGGGGGGGGG',
    'GGGGGGGggGGGGGGG',
    '.GGGGGggGGGGGG..',
    '.GGGGggGGGGGGGG.',
    '..GGGGGGGGGG....',
    '...GGGGGGGG.....',
    '.....GGGG.......',
    '................',
  ], { G: '#4a8fd9', b: '#5aa844', g: '#3f8a3a' }),
  pedia: icon([
    '..YYYYY...',
    '.YYYYYYYY.',
    '.YBBBBBBY.',
    '.YBBBBBBY.',
    '.YBBBBBBY.',
    '.YBBBBBBY.',
    '.YBBBBBBY.',
    '.YYYYYYYY.',
    '..YYYYY...',
    '..........',
  ], { Y: '#8a5a2a', B: '#f2e6c8' }),
  soundOn: icon([
    '....OO....',
    '...OOOO...',
    '..OO.OO...',
    '..OO..OO..',
    '..OO..OO..',
    '..OO..OO..',
    '..OO.OO...',
    '...OOOO...',
    '....OO....',
    '..........',
  ], { O: '#4a7fd9' }),
  soundOff: icon([
    '....OO..XX',
    '...OOOO.XX',
    '..OO.OO.XX',
    '..OO..OOXX',
    '..OO..OX..',
    '..OO.XO...',
    '..OOX.O...',
    '...XOO....',
    '....OO....',
    '..........',
  ], { O: '#4a7fd9', X: '#c0392b' }),
  pause: icon([
    '..........',
    '..BBB.BBB.',
    '..BBB.BBB.',
    '..BBB.BBB.',
    '..BBB.BBB.',
    '..BBB.BBB.',
    '..BBB.BBB.',
    '..BBB.BBB.',
    '..BBB.BBB.',
    '..........',
  ], { B: '#3a2612' }),
  play: icon([
    '..........',
    '..GGG.....',
    '..GGGG....',
    '..GGGGG...',
    '..GGGGGG..',
    '..GGGGGG..',
    '..GGGGG...',
    '..GGGG....',
    '..GGG.....',
    '..........',
  ], { G: '#3f7a4f' }),
};

// 将像素图标绘制到指定尺寸的新 canvas（用于按钮等 UI 元素）
export function makeIconCanvas(src, size) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  if (src) g.drawImage(src, 0, 0, size, size);
  return c;
}

// 王国首领皇冠
export const CROWN = canvasOf([
  '.GGGGGG.',
  'GGGGGGGG',
  'GGGGGGGG',
  '.GGRGGG.',
  '..GGGG..',
  '...GG...',
  '........',
  '........',
], { G: '#ffd94a', R: '#d03020' });
