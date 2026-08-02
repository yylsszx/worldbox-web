import { S, cv, input } from './state.js';
import { clamp } from './utils.js';
import { brushAt } from './tools.js';
import { togglePause, setSpeed } from './ui.js';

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
  input.mouse.x = w.x; input.mouse.y = w.y; input.mouse.in = true;
  input.lastPan = null;
  if (e.button === 1 || (input.spaceDown && e.button === 0)) {
    input.panning = true; input.panBySpace = input.spaceDown && e.button === 0; input.lastPan = { sx, sy }; return;
  }
  void w;
  if (e.button === 2) { input.erasing = true; S.tip = ''; brushAt(w.x, w.y, 'erase'); return; }
  input.drawing = true;
  brushAt(w.x, w.y, S.tool);
  input.lastBrush = performance.now();
}
function onMove(e) {
  const sx = e.clientX - cv.getBoundingClientRect().left, sy = e.clientY - cv.getBoundingClientRect().top;
  const w = screenToWorld(sx, sy);
  input.mouse.x = w.x; input.mouse.y = w.y; input.mouse.in = true;
  if (input.panning && input.lastPan) {
    const c = S.cam, dpr = cv.width / cv.clientWidth;
    c.x -= (sx - input.lastPan.sx) * dpr / c.zoom; c.y -= (sy - input.lastPan.sy) * dpr / c.zoom;
    input.lastPan = { sx, sy };
    return;
  }
  const now = performance.now();
  if ((input.drawing || input.erasing) && now - input.lastBrush > 26) {
    brushAt(w.x, w.y, input.erasing ? 'erase' : S.tool);
    input.lastBrush = now;
  }
}
function onUp(e) {
  if (e.button === 1) { input.panning = false; input.panBySpace = false; input.lastPan = null; }
  else if (e.button === 0) { input.drawing = false; input.panning = false; input.panBySpace = false; input.lastPan = null; }
  else if (e.button === 2) input.erasing = false;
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
    c.zoom = clamp(c.zoom * f, 0.6, 14);
  } else {
    S.brush = clamp(S.brush + (dy > 0 ? -1 : 1), 1, 50);
    document.getElementById('brush-size').textContent = S.brush;
    document.getElementById('brush-range').value = S.brush;
  }
}, { passive: false });
cv.addEventListener('mouseleave', () => { input.mouse.in = false; });
window.addEventListener('keydown', e => {
  if (e.code === 'KeyP') { e.preventDefault(); togglePause(); } // 暂停改为 P，空格专用于平移
  if (e.key === '1') setSpeed(1);
  if (e.key === '2') setSpeed(2);
  if (e.key === '3') setSpeed(4);
  if (e.key === '4') setSpeed(8);
  if (e.code === 'Space') { e.preventDefault(); input.spaceDown = true; }
});
window.addEventListener('keyup', e => {
  if (e.code === 'Space') {
    input.spaceDown = false;
    // 空格一松开平移立即失效（即使鼠标仍按住），仅限空格发起的平移，中键平移不受影响
    if (input.panBySpace) { input.panning = false; input.panBySpace = false; input.lastPan = null; }
  }
});
window.addEventListener('resize', resize);

function resize() {
  cv.width = cv.clientWidth * devicePixelRatio;
  cv.height = cv.clientHeight * devicePixelRatio;
}
resize();
