import { S } from './state.js';
import { clamp } from './utils.js';
import { toast } from './notify.js';
import { RACES } from './races.js';
import { logEvent } from './log.js';
import { saveGame, loadGame } from './save.js';
import { genWorld } from './world.js';
import { SPRITES, ICONS, VOLCANO, FIRE_SPRITES } from './sprites.js';

// 工具栏像素图标（生物复用游戏内 sprite，其余用 ICONS）
function makeToolIcon(id) {
  const c = document.createElement('canvas');
  c.className = 't-ico'; c.width = 20; c.height = 20;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  let src = null;
  if (SPRITES[id]) src = SPRITES[id].m;
  else if (id === 'volcano') src = VOLCANO;
  else if (id === 'fire') src = FIRE_SPRITES[0];
  else src = ICONS[id];
  if (src) g.drawImage(src, 0, 0, 20, 20);
  return c;
}

const GROUPS = [
  { title: '地形', tools: [
    { id: 'grass', ico: '🌱', name: '草地', desc: '绘制草地' },
    { id: 'forest', ico: '🌲', name: '森林', desc: '绘制森林（食物来源）' },
    { id: 'water', ico: '💧', name: '浅水', desc: '绘制浅水' },
    { id: 'deep', ico: '🌊', name: '深水', desc: '绘制深水' },
    { id: 'sand', ico: '🏖️', name: '沙地', desc: '绘制沙地' },
    { id: 'stone', ico: '⛰️', name: '山', desc: '绘制石山' },
    { id: 'snow', ico: '❄️', name: '雪地', desc: '绘制雪地' },
    { id: 'lava', ico: '🌋', name: '熔岩', desc: '绘制熔岩（灼烧生物）' },
    { id: 'dirt', ico: '🟫', name: '焦土', desc: '绘制烧焦土地' },
  ]},
  { title: '生物', tools: [
    { id: 'human', ico: '👤', name: '人类', desc: '放置人类 — 会建村、发展、战争' },
    { id: 'elf', ico: '🧝', name: '精灵', desc: '放置精灵' },
    { id: 'dwarf', ico: '🧔', name: '矮人', desc: '放置矮人' },
    { id: 'orc', ico: '👹', name: '兽人', desc: '放置兽人（好战）' },
    { id: 'sheep', ico: '🐑', name: '羊', desc: '放置羊群' },
    { id: 'cow', ico: '🐄', name: '牛', desc: '放置牛群' },
    { id: 'wolf', ico: '🐺', name: '狼', desc: '放置狼群（捕食者）' },
    { id: 'rabbit', ico: '🐇', name: '兔', desc: '放置兔子 — 繁殖快的小猎物' },
    { id: 'fox', ico: '🦊', name: '狐狸', desc: '放置狐狸 — 灵活的中型捕食者' },
    { id: 'bear', ico: '🐻', name: '熊', desc: '放置熊 — 强壮的大掠食者' },
    { id: 'elephant', ico: '🐘', name: '象', desc: '放置象 — 温和的巨型草食兽' },
    { id: 'dragon', ico: '🐉', name: '巨龙', desc: '放置巨龙（毁灭者）' },
  ]},
  { title: '灾害', tools: [
    { id: 'meteor', ico: '☄️', name: '陨石', desc: '召唤陨石雨轰炸' },
    { id: 'lightning', ico: '⚡', name: '闪电', desc: '雷击目标（可点燃森林）' },
    { id: 'tornado', ico: '🌪️', name: '龙卷风', desc: '召唤龙卷风横扫' },
    { id: 'earthquake', ico: '💥', name: '地震', desc: '引发全图地震' },
    { id: 'volcano', ico: '🌋', name: '火山', desc: '创造活火山' },
    { id: 'virus', ico: '🦠', name: '瘟疫', desc: '散播瘟疫' },
    { id: 'fire', ico: '🔥', name: '天火', desc: '点燃区域内森林草地' },
    { id: 'rain', ico: '🌧️', name: '甘霖', desc: '降雨灭火疗伤复苏土地' },
  ]},
  { title: '神术', tools: [
    { id: 'heal', ico: '💚', name: '治愈', desc: '治愈区域内的生物' },
    { id: 'erase', ico: '🧹', name: '抹除', desc: '清除生物与建筑（也可右键）' },
  ]},
];

// 存档作为独立模块（含存档按钮），与工具模块一起显示为 tab
const SAVE_GROUP = { title: '存档', tools: [
  { id: 'save', name: '保存', desc: '保存到浏览器' },
  { id: 'load', name: '读取', desc: '读取存档' },
  { id: 'new', name: '新世界', desc: '重新生成世界' },
]};
const ALL_GROUPS = [...GROUPS, SAVE_GROUP];
let activeGroup = GROUPS[0];

export function buildToolbar() {
  // 底部一行 = 模块 tab（地形/生物/灾害/神术/存档）
  const tabs = document.getElementById('tool-tabs');
  tabs.innerHTML = '';
  for (const g of ALL_GROUPS) {
    const tb = document.createElement('button');
    tb.className = 'tool-tab'; tb.textContent = g.title;
    tb.addEventListener('click', () => openGroup(g));
    tabs.appendChild(tb);
  }
  // 更多按钮：仅在 tab 一行放不下时显示被折叠的模块
  document.getElementById('more-btn').addEventListener('click', e => {
    e.stopPropagation();
    const panel = document.getElementById('tool-panel');
    if (panel.classList.contains('hidden')) showHiddenTabs();
    else panel.classList.add('hidden');
  });
  document.addEventListener('click', e => {
    const panel = document.getElementById('tool-panel');
    if (!panel.classList.contains('hidden') && !panel.contains(e.target) &&
        !e.target.closest('.tool-tab') && e.target.id !== 'more-btn') {
      panel.classList.add('hidden');
    }
  });
  new ResizeObserver(layoutToolbar).observe(document.getElementById('toolbar'));
  layoutToolbar();
  openGroup(GROUPS[0]); // 默认展开地形工具
}
// 点击某模块：在上方浮层展开该模块的全部工具
function openGroup(g) {
  activeGroup = g;
  const panel = document.getElementById('tool-panel');
  panel.innerHTML = '';
  const gd = document.createElement('div'); gd.className = 'group';
  const t = document.createElement('div'); t.className = 'gtitle'; t.textContent = g.title;
  const btns = document.createElement('div'); btns.className = 'gbtns';
  for (const tool of g.tools) {
    const b = document.createElement('button');
    b.className = 'tool'; b.dataset.tool = tool.id; b.title = tool.desc || '';
    b.appendChild(makeToolIcon(tool.id));
    const nm = document.createElement('span'); nm.textContent = tool.name;
    b.appendChild(nm);
    if (['save', 'load', 'new'].includes(tool.id)) {
      b.addEventListener('click', () => {
        if (tool.id === 'save') saveGame();
        if (tool.id === 'load') loadGame();
        if (tool.id === 'new') openNewMapModal();
      });
    } else {
      b.addEventListener('click', () => selectTool(tool.id));
      if (tool.id === S.tool) b.classList.add('active');
    }
    btns.appendChild(b);
  }
  gd.appendChild(t); gd.appendChild(btns);
  panel.appendChild(gd);
  document.querySelectorAll('#tool-tabs .tool-tab').forEach(tb => tb.classList.toggle('active', tb.textContent === g.title));
  panel.classList.remove('hidden');
}
// 模块 tab 单行排布：装不下的隐藏，由「更多」列出
function layoutToolbar() {
  const tabs = document.getElementById('tool-tabs');
  const moreBtn = document.getElementById('more-btn');
  const els = Array.from(tabs.children);
  if (!els.length) return;
  for (const el of els) el.style.display = ''; // 先全部显示测量
  const moreW = moreBtn.offsetWidth + 10;
  let used = 0, firstHidden = -1;
  for (let i = 0; i < els.length; i++) {
    const w = els[i].offsetWidth;
    if (firstHidden < 0 && used + w + moreW <= tabs.clientWidth) { used += w + 6; }
    else { if (firstHidden < 0) firstHidden = i; els[i].style.display = 'none'; }
  }
  moreBtn.classList.toggle('hidden', firstHidden < 0);
  moreBtn.dataset.firstHidden = firstHidden;
}
// 「更多」面板：列出被折叠的模块，点击展开其工具
function showHiddenTabs() {
  const firstHidden = +(document.getElementById('more-btn').dataset.firstHidden || -1);
  const panel = document.getElementById('tool-panel');
  panel.innerHTML = '';
  if (firstHidden < 0) { panel.classList.add('hidden'); return; }
  const gd = document.createElement('div'); gd.className = 'group';
  const t = document.createElement('div'); t.className = 'gtitle'; t.textContent = '更多模块';
  const btns = document.createElement('div'); btns.className = 'gbtns';
  for (let i = firstHidden; i < ALL_GROUPS.length; i++) {
    const g = ALL_GROUPS[i];
    const b = document.createElement('button');
    b.className = 'tool'; b.dataset.tool = 'tab:' + i; b.title = g.title;
    const nm = document.createElement('span'); nm.textContent = g.title;
    b.appendChild(nm);
    b.addEventListener('click', () => openGroup(g));
    btns.appendChild(b);
  }
  gd.appendChild(t); gd.appendChild(btns);
  panel.appendChild(gd);
  panel.classList.remove('hidden');
}
export function selectTool(id) {
  S.tool = id;
  document.querySelectorAll('.tool').forEach(b => b.classList.toggle('active', b.dataset.tool === id));
  const g = GROUPS.flatMap(x => x.tools).find(x => x.id === id);
  S.tip = g ? g.desc : '';
  document.getElementById('tip').textContent = S.tip;
}
export function setSpeed(n) {
  S.speed = n; S.paused = false;
  document.querySelectorAll('.spd').forEach(b => b.classList.toggle('active', +b.dataset.spd === n));
  document.getElementById('btn-pause').classList.remove('active');
  document.getElementById('btn-pause').textContent = '⏸️';
  document.getElementById('pause-tag').classList.add('hidden');
}
export function togglePause() {
  S.paused = !S.paused;
  const b = document.getElementById('btn-pause');
  b.classList.toggle('active', S.paused);
  b.textContent = S.paused ? '▶️' : '⏸️';
  document.getElementById('pause-tag').classList.toggle('hidden', !S.paused);
}
export function initTopBarUI() {
  document.getElementById('btn-pause').addEventListener('click', togglePause);
  document.querySelectorAll('.spd').forEach(b => b.addEventListener('click', () => setSpeed(+b.dataset.spd)));
}
function renderPedia(tab) {
  const body = document.getElementById('pp-body');
  if (tab === 'civil') { renderCivil(body); return; }
  let html = '<div class="pp-grid">';
  for (const g of GROUPS) {
    const match = (tab === 'terrain' && g.title === '地形')
      || (tab === 'disaster' && g.title === '灾害')
      || (tab === 'creature' && g.title === '生物');
    if (!match) continue;
    for (const t of g.tools) {
      html += '<div class="pp-card"><div class="pp-ico">' + t.ico + '</div><div class="pp-name">' + t.name + '</div><div class="pp-desc">' + t.desc + '</div>';
      if (tab === 'creature' && RACES[t.id]) {
        const R = RACES[t.id];
        const diet = R.diet === 'carn' ? '肉食' : R.diet === 'herb' ? '草食' : '杂食';
        html += '<div class="pp-stat">生命 ' + R.maxHp + ' · 攻击 ' + R.atk + ' · 速度 ' + R.speed + '</div>';
        html += '<div class="pp-stat">寿命 ' + R.lifespan + ' 岁 · 食性 ' + diet + '</div>';
      }
      html += '</div>';
    }
  }
  html += '</div>';
  body.innerHTML = html;
}
// 各族人口历史采样 + 趋势折线图
const HISTORY = [];
const RACE_SERIES = [['human', '#5b8def'], ['elf', '#3fbf7f'], ['dwarf', '#e0a34e'], ['orc', '#8fc74f']];
function sampleHistory(c) {
  HISTORY.push({ t: Math.round(S.time / 60), human: c.human, elf: c.elf, dwarf: c.dwarf, orc: c.orc });
  if (HISTORY.length > 150) HISTORY.shift();
}
function renderCivil(body) {
  if (HISTORY.length < 2) {
    body.innerHTML = '<div class="pp-desc">运行一段时间后，这里会显示各族人口趋势曲线，观察文明兴衰…</div>';
    return;
  }
  body.innerHTML = '<div class="pp-desc" style="margin-bottom:6px">各族人口趋势（横轴为年份，当前样本 ' + HISTORY.length + '）</div>';
  const cv = document.createElement('canvas');
  cv.width = 560; cv.height = 170;
  body.appendChild(cv);
  const g = cv.getContext('2d');
  g.fillStyle = '#0e1520'; g.fillRect(0, 0, cv.width, cv.height);
  const W = cv.width, H = cv.height, pad = 10;
  g.strokeStyle = '#223146'; g.lineWidth = 1;
  for (let k = 0; k <= 4; k++) {
    const y = pad + k / 4 * (H - pad * 2);
    g.beginPath(); g.moveTo(pad, y); g.lineTo(W - pad, y); g.stroke();
  }
  const max = Math.max(20, ...HISTORY.map(h => Math.max(h.human, h.elf, h.dwarf, h.orc)));
  for (const [race, col] of RACE_SERIES) {
    g.strokeStyle = col; g.lineWidth = 2;
    g.beginPath();
    HISTORY.forEach((h, i) => {
      const x = pad + i / (HISTORY.length - 1) * (W - pad * 2);
      const y = H - pad - (h[race] / max) * (H - pad * 2);
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    });
    g.stroke();
  }
  g.fillStyle = '#7f93ab'; g.font = '11px sans-serif';
  g.fillText('人类', 10, H - 2); g.fillText('精灵', 90, H - 2); g.fillText('矮人', 170, H - 2); g.fillText('兽人', 250, H - 2);
}
export function initPediaUI() {
  const panel = document.getElementById('pedia-panel');
  document.getElementById('btn-pedia').addEventListener('click', () => {
    panel.classList.toggle('hidden');
    if (!panel.classList.contains('hidden')) renderPedia('creature');
  });
  document.getElementById('pp-close').addEventListener('click', () => panel.classList.add('hidden'));
  document.querySelectorAll('.pp-tab').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.pp-tab').forEach(x => x.classList.toggle('active', x === b));
    renderPedia(b.dataset.tab);
  }));
}
export function setBrushShape(sh) {
  S.brushShape = sh;
  document.getElementById('shape-square').classList.toggle('active', sh === 'square');
  document.getElementById('shape-circle').classList.toggle('active', sh === 'circle');
}
// 新世界弹窗：种子 / 模板 / 大小，确认后生成
let lastSeed = '', lastTemplate = 'classic', curSize = 'medium';
function setNmSize(size) {
  curSize = size;
  document.querySelectorAll('.nm-size').forEach(b => b.classList.toggle('active', b.dataset.size === size));
}
function openNewMapModal() {
  document.getElementById('nm-seed').value = lastSeed;
  document.getElementById('nm-template').value = lastTemplate;
  setNmSize(curSize);
  document.getElementById('newmap-modal').classList.remove('hidden');
}
function closeNewMapModal() {
  document.getElementById('newmap-modal').classList.add('hidden');
}
export function initNewMapUI() {
  document.getElementById('btn-newmap').addEventListener('click', openNewMapModal);
  document.getElementById('nm-cancel').addEventListener('click', closeNewMapModal);
  document.getElementById('newmap-modal').addEventListener('click', e => { if (e.target.id === 'newmap-modal') closeNewMapModal(); });
  document.querySelectorAll('.nm-size').forEach(b => b.addEventListener('click', () => setNmSize(b.dataset.size)));
  document.getElementById('nm-ok').addEventListener('click', () => {
    lastSeed = document.getElementById('nm-seed').value.trim();
    lastTemplate = document.getElementById('nm-template').value;
    genWorld(lastSeed, lastTemplate, curSize);
    closeNewMapModal();
  });
}
const STATE_NAMES = {
  wander: '游荡', seekFood: '觅食', seekCorpse: '觅尸', eat: '进食',
  attack: '攻击', flee: '逃跑', mate: '求偶', build: '建造',
};
// 选中实体/建筑 → 右侧详情面板
export function selectEntity(sel) {
  S.selected = sel;
  const panel = document.getElementById('info-panel');
  if (!sel) { panel.classList.add('hidden'); return; }
  let html = '';
  if (sel.type === 'creature') {
    const R = RACES[sel.race];
    html = '<div class="ip-name">' + R.name + (sel.sex === 'f' ? ' ♀' : ' ♂') + '</div>';
    html += '<div class="ip-row"><span>状态</span><b>' + (STATE_NAMES[sel.state] || sel.state) + '</b></div>';
    html += '<div class="ip-row"><span>生命</span><b>' + Math.max(0, Math.round(sel.hp)) + '/' + sel.maxHp + '</b></div>';
    html += '<div class="ip-row"><span>饥饿</span><b>' + Math.round(sel.hunger) + '</b></div>';
    html += '<div class="ip-row"><span>年龄</span><b>' + (sel.age < 0 ? '幼体' : Math.round(sel.age) + '岁') + '</b></div>';
    if (sel.infection > 0) html += '<div class="ip-row"><span>瘟疫</span><b style="color:#8fe05a">已感染</b></div>';
    if (sel.village != null) {
      const v = S.villages.find(vv => vv.id === sel.village);
      if (v) html += '<div class="ip-row"><span>村庄</span><b>' + RACES[v.race].name + '村</b></div>';
    }
  } else if (sel.hall !== undefined) {
    const v = S.villages.find(vv => vv.buildings.includes(sel));
    const c = RACES[sel.race] ? RACES[sel.race].color : '#aaa';
    html = '<div class="ip-name" style="color:' + c + '">' + (sel.hall ? '🏛️ 议事厅' : '🏠 房屋') + '</div>';
    html += '<div class="ip-row"><span>耐久</span><b>' + Math.round(sel.hp) + '</b></div>';
    if (v) html += '<div class="ip-row"><span>村庄</span><b>' + RACES[v.race].name + '村 · ' + v.pop + '人 · ' + v.buildings.length + '屋</b></div>';
  }
  panel.innerHTML = html;
  panel.classList.remove('hidden');
}
export function initBrushUI() {
  const range = document.getElementById('brush-range');
  range.value = S.brush;
  document.getElementById('brush-size').textContent = S.brush;
  range.addEventListener('input', () => {
    S.brush = clamp(+range.value, 1, 50);
    document.getElementById('brush-size').textContent = S.brush;
  });
  setBrushShape(S.brushShape);
  document.getElementById('shape-square').addEventListener('click', () => setBrushShape('square'));
  document.getElementById('shape-circle').addEventListener('click', () => setBrushShape('circle'));
}
let raceAlive = {}; // 上次采样时的文明存活状态

export function updateStats() {
  const c = { human: 0, elf: 0, dwarf: 0, orc: 0, sheep: 0, cow: 0, wolf: 0, dragon: 0 };
  for (const e of S.entities) if (e.type === 'creature' && c[e.race] !== undefined) c[e.race]++;
  document.getElementById('st-pop').textContent = S.entities.filter(e => e.type === 'creature').length;
  document.getElementById('st-human').textContent = c.human;
  document.getElementById('st-elf').textContent = c.elf;
  document.getElementById('st-dwarf').textContent = c.dwarf;
  document.getElementById('st-orc').textContent = c.orc;
  document.getElementById('st-village').textContent = S.villages.length;
  document.getElementById('st-time').textContent = (S.time / 60 | 0) + '年';
  document.getElementById('st-fps').textContent = S.fps;
  document.getElementById('st-corpse').textContent = S.entities.filter(e => e.type === 'corpse').length;
  document.getElementById('st-build').textContent = S.buildings.length;
  sampleHistory(c);
  // 文明兴衰记录
  for (const r of ['human', 'elf', 'dwarf', 'orc']) {
    const now = c[r] > 0;
    if (raceAlive[r] && !now) logEvent('💀 ' + RACES[r].name + '族已经灭绝');
    raceAlive[r] = now;
  }
  // 荒废村庄清理
  for (let i = S.villages.length - 1; i >= 0; i--) {
    const v = S.villages[i];
    if (v.pop === 0 && v.buildings.length === 0) {
      S.villages.splice(i, 1);
      logEvent('🏚️ ' + RACES[v.race].name + '村已荒废');
    }
  }
  // 选中对象：失效清空，生物实时刷新状态
  if (S.selected) {
    const alive = S.selected.type === 'creature'
      ? S.entities.some(e => e === S.selected && !e.dead)
      : S.buildings.some(b => b === S.selected);
    if (!alive) selectEntity(null);
    else if (S.selected.type === 'creature') selectEntity(S.selected);
  }
}
