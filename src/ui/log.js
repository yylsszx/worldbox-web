// 大事记：滚动记录文明大事（村庄建立/灾害/种族兴衰）
export function logEvent(msg) {
  const list = document.getElementById('el-list');
  if (!list) return;
  const el = document.createElement('div');
  el.className = 'el-item';
  el.textContent = msg;
  list.prepend(el);
  while (list.children.length > 12) list.lastChild.remove();
}
export function initLogUI() {
  const box = document.getElementById('event-log');
  box.addEventListener('click', () => box.classList.toggle('expanded'));
}
