import { S } from '../core/state.js';
import { burst } from './particles.js';

// 各族专属攻击特效：color 命中主色、kind 命中特效样式、sparks 命中火花数
export const ATK_STYLE = {
  human:  { color: '#e8ecff', kind: 'slash', sparks: 4 },   // 刀光
  elf:    { color: '#6bffb0', kind: 'slash', sparks: 6 },   // 魔光
  dwarf:  { color: '#ffd27a', kind: 'ring',  sparks: 6 },   // 锤击震荡环
  orc:    { color: '#d8452e', kind: 'slash', sparks: 8 },   // 血雾刀光
  wolf:   { color: '#ffffff', kind: 'claw',  sparks: 3 },   // 爪痕
  bear:   { color: '#d8a878', kind: 'ring',  sparks: 7 },   // 重击震荡
  dragon: { color: '#ff8c3a', kind: 'boom',  sparks: 10 },  // 龙炎爆闪
  sheep:  { color: '#e6e6e6', kind: 'spark', sparks: 2 },
  cow:    { color: '#c9a37a', kind: 'spark', sparks: 2 },
};

// 命中反馈：受击者头顶浮动伤害数字 + 攻击者种族专属特效 + 命中火花
export function hitFx(e, o, dmg) {
  const st = ATK_STYLE[e.race] || { color: '#ffd0d0', kind: 'spark', sparks: 3 };
  if (S.fx.length > 120) S.fx.splice(0, S.fx.length - 120);
  // 重击(≥10)伤害数字用醒目暖色
  S.fx.push({
    kind: 'dmg', x: o.x, y: o.y - 0.3, t: 0, life: 0.9,
    txt: String(Math.round(dmg)), color: dmg >= 10 ? '#ff6a4a' : st.color,
  });
  S.fx.push({
    kind: st.kind, x: o.x, y: o.y, t: 0, life: 0.38, color: st.color,
    dir: Math.atan2(o.y - e.y, o.x - e.x),
  });
  burst(o.x, o.y, st.color, st.sparks, 1.1);
}
