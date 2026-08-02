import { S } from './state.js';
import { clamp } from './utils.js';
import { toast } from './notify.js';
import { saveGame, loadGame } from './save.js';
import { genWorld } from './world.js';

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

export function buildToolbar() {
  const host = document.getElementById('tool-groups');
  host.innerHTML = '';
  for (const g of GROUPS) {
    const gd = document.createElement('div'); gd.className = 'group';
    const t = document.createElement('div'); t.className = 'gtitle'; t.textContent = g.title;
    const btns = document.createElement('div'); btns.className = 'gbtns';
    for (const tool of g.tools) {
      const b = document.createElement('button');
      b.className = 'tool'; b.dataset.tool = tool.id;
      b.innerHTML = '<span class="t-ico">' + tool.ico + '</span><span>' + tool.name + '</span>';
      b.title = tool.desc;
      b.addEventListener('click', () => selectTool(tool.id));
      if (tool.id === S.tool) b.classList.add('active');
      btns.appendChild(b);
    }
    gd.appendChild(t); gd.appendChild(btns);
    host.appendChild(gd);
  }
  // 存档按钮
  document.querySelectorAll('.tool[data-tool]').forEach(b => {
    const id = b.dataset.tool;
    if (!['save', 'load', 'new'].includes(id)) return;
    b.addEventListener('click', () => {
      if (id === 'save') saveGame();
      if (id === 'load') loadGame();
      if (id === 'new') { if (confirm('确定要重新生成世界吗？当前世界将被覆盖。')) { regenerate(); } }
    });
  });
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
}
export function togglePause() {
  S.paused = !S.paused;
  const b = document.getElementById('btn-pause');
  b.classList.toggle('active', S.paused);
  b.textContent = S.paused ? '▶️' : '⏸️';
}
export function setBrushShape(sh) {
  S.brushShape = sh;
  document.getElementById('shape-square').classList.toggle('active', sh === 'square');
  document.getElementById('shape-circle').classList.toggle('active', sh === 'circle');
}
// 按当前种子 + 模板重新生成世界；种子留空则随机并回填实际种子
function regenerate() {
  const inp = document.getElementById('seed-input');
  const s = genWorld(inp.value.trim(), document.getElementById('template-select').value);
  if (!inp.value.trim()) inp.value = s;
}
export function initSeedUI() {
  document.getElementById('btn-seed').addEventListener('click', regenerate);
  document.getElementById('seed-input').addEventListener('keydown', e => {
    if (e.key === 'Enter') regenerate();
  });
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
}
