import { S, cv, input, zoomLimits } from '../core/state.js';
import { clamp, dist2 } from '../core/utils.js';
import { brushAt } from './tools.js';
import { togglePause, setSpeed, selectEntity } from './ui.js';

function screenToWorld(sx, sy) {
  // sx/sy 为 CSS 像素，先转为物理像素再换算
  const c = S.cam, dpr = cv.width / cv.clientWidth;
  return {
    x: (sx * dpr - cv.width / 2) / c.zoom + c.x,
    y: (sy * dpr - cv.height / 2) / c.zoom + c.y,
  };
}
// 右键擦除时光标用自绘橡皮擦（data URI SVG，热点在擦除头）
// 注意：SVG 属性用双引号，encodeURIComponent 会编码成 %22，避免与外层 url('...') 的单引号冲突
const ERASER = (() => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">' +
    '<rect x="3" y="11" width="15" height="8" rx="2.5" fill="#f29cb6" stroke="#8a4a5e" stroke-width="1.4"/>' +
    '<rect x="18" y="11" width="4" height="8" rx="1.5" fill="#e6e6e6" stroke="#8a4a5e" stroke-width="1.2"/>' +
    '<path d="M3 16h14" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".75"/></svg>';
  return "url('data:image/svg+xml," + encodeURIComponent(svg) + "') 19 15, crosshair";
})();
// 画布光标随交互状态切换：
//   默认十字 crosshair · 空格按住抓手 grab · 平移拖拽握紧 grabbing
//   右键擦除橡皮擦 · 悬停可点选对象手型 pointer
function updateCursor(hover) {
  let cur = 'crosshair';
  if (input.panning) cur = 'grabbing';
  else if (input.spaceDown) cur = 'grab';
  else if (input.erasing) cur = ERASER;
  else if (hover) cur = 'pointer';
  cv.style.cursor = cur;
}
function onDown(e) {
  const sx = e.clientX - cv.getBoundingClientRect().left, sy = e.clientY - cv.getBoundingClientRect().top;
  const w = screenToWorld(sx, sy);
  input.mouse.x = w.x; input.mouse.y = w.y; input.mouse.in = true;
  input.lastPan = null;
  if (e.button === 1 || (input.spaceDown && e.button === 0)) {
    input.panning = true; input.panBySpace = input.spaceDown && e.button === 0; input.lastPan = { sx, sy }; updateCursor(); return;
  }
  void w;
  if (e.button === 2) { input.erasing = true; S.tip = ''; brushAt(w.x, w.y, 'erase'); updateCursor(); return; }
  // 左键：点击命中实体/建筑则选中查看，否则清除选中并正常使用工具
  const hit = pickEntity(w.x, w.y);
  if (hit) { selectEntity(hit); updateCursor(); return; }
  selectEntity(null);
  input.drawing = true;
  brushAt(w.x, w.y, S.tool);
  input.lastBrush = performance.now();
  updateCursor();
}
// 点击拾取：优先最近的生物，其次建筑
function pickEntity(wx, wy) {
  let best = null, bd = 0.75 * 0.75;
  for (const e of S.entities) {
    if (e.type !== 'creature') continue;
    const d = dist2(e.x, e.y, wx, wy);
    if (d < bd) { bd = d; best = e; }
  }
  if (best) return best;
  for (const b of S.buildings) {
    if (Math.abs(b.x + 0.5 - wx) < 0.6 && Math.abs(b.y + 0.62 - wy) < 0.6) return b;
  }
  return null;
}
function onMove(e) {
  const sx = e.clientX - cv.getBoundingClientRect().left, sy = e.clientY - cv.getBoundingClientRect().top;
  const w = screenToWorld(sx, sy);
  input.mouse.x = w.x; input.mouse.y = w.y;
  // 仅当光标在画布内才算悬停画布（避免移出画布后 mouseleave 被立刻覆盖）
  const r0 = cv.getBoundingClientRect();
  input.mouse.in = e.clientX >= r0.left && e.clientX <= r0.right && e.clientY >= r0.top && e.clientY <= r0.bottom;
  if (input.panning && input.lastPan) {
    const c = S.cam, dpr = cv.width / cv.clientWidth;
    c.x -= (sx - input.lastPan.sx) * dpr / c.zoom; c.y -= (sy - input.lastPan.sy) * dpr / c.zoom;
    input.lastPan = { sx, sy };
    updateCursor();
    return;
  }
  const now = performance.now();
  if ((input.drawing || input.erasing) && now - input.lastBrush > 26) {
    brushAt(w.x, w.y, input.erasing ? 'erase' : S.tool);
    input.lastBrush = now;
  }
  const hover = !input.drawing && !input.erasing && pickEntity(w.x, w.y);
  updateCursor(!!hover);
}
function onUp(e) {
  if (e.button === 1) { input.panning = false; input.panBySpace = false; input.lastPan = null; }
  else if (e.button === 0) { input.drawing = false; input.panning = false; input.panBySpace = false; input.lastPan = null; }
  else if (e.button === 2) input.erasing = false;
  updateCursor();
}
cv.addEventListener('mousedown', onDown);
window.addEventListener('mousemove', onMove);
window.addEventListener('mouseup', onUp);
cv.addEventListener('contextmenu', e => e.preventDefault());
/* ---------------- 触屏支持 ----------------
   单指 = 画笔绘制 / 点选实体（与鼠标左键一致）；
   双指 = 平移 + 捏合缩放（转捏合时立即停笔，避免误画）。
   鼠标指针不走这套（early-return），避免与 mouse 事件重复处理。 */
const tp = new Map(); // pointerId -> {x,y}
let pinch = null;
cv.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse') return;
  try { cv.setPointerCapture(e.pointerId); } catch (err) { /* 老浏览器无碍 */ }
  tp.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (tp.size === 2) {
    input.drawing = false;
    const v = [...tp.values()];
    pinch = { d: Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y), mx: (v[0].x + v[1].x) / 2, my: (v[0].y + v[1].y) / 2 };
    return;
  }
  if (tp.size > 2) return;
  const r = cv.getBoundingClientRect();
  const w = screenToWorld(e.clientX - r.left, e.clientY - r.top);
  input.mouse.x = w.x; input.mouse.y = w.y; input.mouse.in = true;
  const hit = pickEntity(w.x, w.y);
  if (hit) { selectEntity(hit); updateCursor(); return; }
  selectEntity(null);
  input.drawing = true;
  brushAt(w.x, w.y, S.tool);
  input.lastBrush = performance.now();
  updateCursor();
});
cv.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse' || !tp.has(e.pointerId)) return;
  tp.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && tp.size >= 2) {
    const v = [...tp.values()];
    const d = Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y);
    const mx = (v[0].x + v[1].x) / 2, my = (v[0].y + v[1].y) / 2;
    if (pinch.d > 0 && d > 0) {
      const { min, max } = zoomLimits();
      S.cam.zoom = clamp(S.cam.zoom * (d / pinch.d), min, max);
    }
    const dpr = cv.width / cv.clientWidth;
    S.cam.x -= (mx - pinch.mx) * dpr / S.cam.zoom;
    S.cam.y -= (my - pinch.my) * dpr / S.cam.zoom;
    pinch.d = d; pinch.mx = mx; pinch.my = my;
    return;
  }
  const r = cv.getBoundingClientRect();
  const w = screenToWorld(e.clientX - r.left, e.clientY - r.top);
  input.mouse.x = w.x; input.mouse.y = w.y; input.mouse.in = true;
  const now = performance.now();
  if (input.drawing && now - input.lastBrush > 26) {
    brushAt(w.x, w.y, S.tool);
    input.lastBrush = now;
  }
});
const tpEnd = (e) => {
  if (e.pointerType === 'mouse') return;
  tp.delete(e.pointerId);
  if (pinch && tp.size < 2) pinch = null;
  if (tp.size === 0) { input.drawing = false; input.mouse.in = false; updateCursor(); }
};
cv.addEventListener('pointerup', tpEnd);
cv.addEventListener('pointercancel', tpEnd);
cv.addEventListener('wheel', e => {
  e.preventDefault();
  // 滚轮默认缩放视角（Chrome 下 Shift 滚轮会把量放到 deltaX，需兼容）；
  // 画笔大小改用右下角滑块调节
  const dy = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
  const c = S.cam;
  const f = dy > 0 ? 0.88 : 1.14;
  const { min, max } = zoomLimits();
  c.zoom = clamp(c.zoom * f, min, max);
}, { passive: false });
cv.addEventListener('mouseleave', () => { input.mouse.in = false; updateCursor(); });
window.addEventListener('keydown', e => {
  const tag = e.target && e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return; // 输入框聚焦时不抢快捷键
  if (e.code === 'KeyP') { e.preventDefault(); togglePause(); } // 暂停改为 P，空格专用于平移
  if (e.key === '1') setSpeed(1);
  if (e.key === '2') setSpeed(2);
  if (e.key === '3') setSpeed(4);
  if (e.key === '4') setSpeed(8);
  if (e.code === 'KeyF') { // 聚焦：跳转到选中对象 / 首个村庄
    const t = S.selected || S.villages[0];
    if (t) {
      S.cam.x = t.x; S.cam.y = t.y;
      S.cam.zoom = clamp(Math.max(S.cam.zoom, 4), zoomLimits().min, zoomLimits().max);
    }
  }
  if (e.code === 'Space') { e.preventDefault(); input.spaceDown = true; updateCursor(); }
});
window.addEventListener('keyup', e => {
  if (e.code === 'Space') {
    input.spaceDown = false;
    // 空格一松开平移立即失效（即使鼠标仍按住），仅限空格发起的平移，中键平移不受影响
    if (input.panBySpace) { input.panning = false; input.panBySpace = false; input.lastPan = null; }
    updateCursor();
  }
});
window.addEventListener('resize', resize);

function resize() {
  cv.width = cv.clientWidth * devicePixelRatio;
  cv.height = cv.clientHeight * devicePixelRatio;
}
// 工具栏换行/面板展开会改变 stage 尺寸，需随其同步画布物理尺寸，
// 否则 screenToWorld 的坐标映射会失真（点击/绘制打不准）
new ResizeObserver(resize).observe(document.getElementById('stage'));
