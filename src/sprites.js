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
      SR = RACES.sheep, CR = RACES.cow, WR = RACES.wolf, BR = RACES.dragon;

const humanM = canvasOf([
  '..HHHH..',
  '..HHHH..',
  '..SSSS..',
  '..EESE..',
  '.BBBBBB.',
  '.BBBBBB.',
  '..LLLL..',
  '..LLLL..',
], { H: HR.hair[0], S: HR.skin, E: '#2a2a2a', B: HR.color, L: '#5a5a5a' });
const humanF = canvasOf([
  '..HHHH..',
  '..HHHH..',
  '..SSSS..',
  '..EESE..',
  '.BBBBBB.',
  '.BBBBBB.',
  '..LLLL..',
  '..LLLL..',
], { H: HR.hair[1], S: HR.skin, E: '#2a2a2a', B: HR.color, L: '#5a5a5a' });

const elfM = canvasOf([
  'E..HH..E',
  'E.SSSS.E',
  '..SSSS..',
  '..EESE..',
  '.GGGGGG.',
  '.GGGGGG.',
  '..LLLL..',
  '..LLLL..',
], { E: ER.skin, H: ER.hair[0], S: ER.skin, G: ER.color, L: '#5a5a5a' });
const elfF = canvasOf([
  'E..HH..E',
  'E.SSSS.E',
  '..SSSS..',
  '..EESE..',
  '.GGGGGG.',
  '.GGGGGG.',
  '..LLLL..',
  '..LLLL..',
], { E: ER.skin, H: ER.hair[1], S: ER.skin, G: ER.color, L: '#5a5a5a' });

const dwarfM = canvasOf([
  '.HHHHHH.',
  '.HHHHHH.',
  '..SSSS..',
  '..EESE..',
  '.BBBBBB.',
  '.BBBBBB.',
  '.LLLLLL.',
  '.LLLLLL.',
], { H: DR.hair[0], S: DR.skin, E: '#2a2a2a', B: DR.color, L: '#4a4a4a' });
const dwarfF = canvasOf([
  '.HHHHHH.',
  '.HHHHHH.',
  '..SSSS..',
  '..EESE..',
  '.BBBBBB.',
  '.BBBBBB.',
  '.LLLLLL.',
  '.LLLLLL.',
], { H: DR.hair[1], S: DR.skin, E: '#2a2a2a', B: DR.color, L: '#4a4a4a' });

const orcM = canvasOf([
  '.GGGGGG.',
  '.GSSSSG.',
  '..EESE..',
  '.WWWWWW.',
  '..SSSS..',
  '..SSSS..',
  '..LLLL..',
  '..LLLL..',
], { G: OR.color, S: OR.skin, E: '#111111', W: '#eeeeee', L: '#4a4a4a' });
const orcF = canvasOf([
  '.GGGGGG.',
  '.GSSSSG.',
  '..EESE..',
  '.WWWWWW.',
  '..SSSS..',
  '..SSSS..',
  '..LLLL..',
  '..LLLL..',
], { G: OR.color, S: OR.skin, E: '#111111', W: '#eeeeee', L: '#4a4a4a' });

const sheep = canvasOf([
  '..wwww..',
  '.wwwwww.',
  '.wwwwww.',
  '..SSSS..',
  '..EEEE..',
  '.wwwwww.',
  '..LLLL..',
  '..LLLL..',
], { w: '#f2f0e8', S: '#3a3a3a', E: '#222222', L: '#999999' });

const cow = canvasOf([
  '.OO..OO.',
  '..SSSS..',
  '..SSSS..',
  '..EESE..',
  '.BBBBBB.',
  '.BBBBBB.',
  '..LLLL..',
  '..LLLL..',
], { O: '#e8d9b8', S: '#f0e8d8', E: '#222222', B: CR.color, L: '#5a4a3a' });

const wolf = canvasOf([
  '.d..d...',
  '.dd.dd..',
  '..SSSS..',
  '..EESE..',
  '.GGGGGG.',
  '.GGGGGG.',
  '..LLLL..',
  'd.......',
], { d: '#3a3a44', S: WR.skin, E: '#111111', G: WR.color, L: '#444444' });

const dragon = canvasOf([
  '..w.........',
  '....ww......',
  '..SSSS......',
  '..EESS......',
  '.bbbbbbbb...',
  '.bbbbbbbb...',
  '..bb..bb....',
  '..bb..bb....',
  '..dd..dd....',
  '..dd........',
  '..dd........',
], { w: '#d8d8d8', S: BR.skin, E: '#ffffff', b: BR.color, d: '#5a1010' });

export const SPRITES = {
  human: { m: humanM, f: humanF },
  elf: { m: elfM, f: elfF },
  dwarf: { m: dwarfM, f: dwarfF },
  orc: { m: orcM, f: orcF },
  sheep: { m: sheep, f: sheep },
  cow: { m: cow, f: cow },
  wolf: { m: wolf, f: wolf },
  dragon: { m: dragon, f: dragon },
};

/* ---------------- 建筑 / 火山 ---------------- */
const HOUSE_ROWS = [
  '..CCCC..',
  '.CCCCCC.',
  'BBBBBBBB',
  'BBWWWWBB',
  'BWWWWWWB',
  'BWWWWWWB',
  'BBWWWWBB',
  'BBBBBBBB',
];
const HALL_ROWS = [
  '..CCCCCC..',
  '.CCCCCCCC.',
  'CCCCCCCCCC',
  'BBBBBBBBBB',
  'BBWWWWWWBB',
  'BWWWWWWWWB',
  'BWWWWWWWWB',
  'BWWWWWWWWB',
  'BBWWWWWWBB',
  'BBBBBBBBBB',
];
const BUILD_CACHE = { house: {}, hall: {} };
export function buildingSprite(race, hall) {
  const color = RACES[race] ? RACES[race].color : '#aaa';
  const key = hall ? 'hall' : 'house';
  let c = BUILD_CACHE[key][race];
  if (!c) {
    c = canvasOf(hall ? HALL_ROWS : HOUSE_ROWS, { C: color, B: '#8a6a48', W: '#3a2c1e' });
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
