export const RACES = {
  human:  { name: '人类', color: '#5b8def', skin: '#f0c8a4', hair: ['#3a2a18','#6b4a2a','#a08050','#c9c4bc'], speed: 1.15, maxHp: 22, atk: 3, lifespan: 110, mature: 18, preg: 14, mateCd: 35, diet: 'omn', war: ['orc'] },
  elf:    { name: '精灵', color: '#3fbf7f', skin: '#f3e3c8', hair: ['#d9b31f','#c8a11a','#e8d55f','#f0e8c0'], speed: 1.25, maxHp: 20, atk: 3, lifespan: 170, mature: 22, preg: 16, mateCd: 40, diet: 'omn', war: ['orc','dwarf'] },
  dwarf:  { name: '矮人', color: '#e0a34e', skin: '#ecc9a8', hair: ['#7a4a20','#b06028','#c9c2b0','#5a4020'], speed: 0.95, maxHp: 32, atk: 4, lifespan: 140, mature: 20, preg: 14, mateCd: 38, diet: 'omn', war: ['orc','elf'] },
  orc:    { name: '兽人', color: '#8fc74f', skin: '#7fae5c', hair: ['#2a4a1a','#3a5c22','#556b2f'], speed: 1.12, maxHp: 30, atk: 5, lifespan: 95, mature: 16, preg: 12, mateCd: 30, diet: 'omn', war: ['human','elf','dwarf'] },
  sheep:  { name: '羊',   color: '#e6e6e6', skin: '#f5f5f0', speed: 0.85, maxHp: 10, atk: 0, lifespan: 75, mature: 10, preg: 12, mateCd: 26, diet: 'herb' },
  cow:    { name: '牛',   color: '#a07850', skin: '#8a6240', speed: 0.78, maxHp: 26, atk: 1, lifespan: 85, mature: 12, preg: 16, mateCd: 30, diet: 'herb' },
  wolf:   { name: '狼',   color: '#9a9aa2', skin: '#8a8a92', speed: 1.7,  maxHp: 15, atk: 4, lifespan: 80, mature: 10, preg: 10, mateCd: 22, diet: 'carn' },
  rabbit: { name: '兔',   color: '#c99a72', skin: '#e2c9a6', speed: 1.05, maxHp: 6, atk: 0, lifespan: 55, mature: 5, preg: 7, mateCd: 18, diet: 'herb' },
  fox:    { name: '狐狸', color: '#d9743a', skin: '#e8a05e', speed: 1.6,  maxHp: 12, atk: 3, lifespan: 85, mature: 11, preg: 11, mateCd: 26, diet: 'carn' },
  bear:   { name: '熊',   color: '#6b4a32', skin: '#7a5a3e', speed: 0.85, maxHp: 75, atk: 9, lifespan: 120, mature: 16, preg: 24, mateCd: 42, diet: 'carn' },
  elephant: { name: '象', color: '#8a7f6d', skin: '#a09482', speed: 0.7, maxHp: 130, atk: 4, lifespan: 150, mature: 18, preg: 40, mateCd: 60, diet: 'herb' },
  dragon: { name: '龙',   color: '#d64545', skin: '#c03030', speed: 1.55, maxHp: 220, atk: 24, lifespan: 999, mature: 60, preg: 90, mateCd: 150, diet: 'carn', big: true },
};
export const SMART = ['human', 'elf', 'dwarf', 'orc'];

// a 是否会攻击 b
export function isEnemy(a, b) {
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
  if (R.diet === 'omn' && (r2 === 'sheep' || r2 === 'cow' || r2 === 'rabbit')) return a.hunger < 62; // 饿时狩猎
  if (R.war && R.war.includes(r2)) return true;                // 种族战争
  return false;
}
