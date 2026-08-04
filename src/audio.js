// 音频：BGM（<audio> 无缝循环）+ 程序化音效（Web Audio 合成，无需外部文件）。
// 浏览器 autoplay 策略要求先有用户手势，首次交互后才启用音频。

const audio = new Audio('assets/audio/bgm.mp3');
audio.loop = true;
audio.volume = 0.5;
window.__audio = audio; // 供自动化验证

let actx = null;
let enabled = false;
let lastPop = 0, lastHit = 0, lastRoar = 0;

function ac() {
  if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
let _noise = null;
function getNoise() {
  if (!_noise) {
    const a = ac();
    const len = Math.floor(a.sampleRate * 0.5);
    const buf = a.createBuffer(1, len, a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    _noise = buf;
  }
  return _noise;
}
// 噪声 + 低通/高通滤波 + 指数衰减包络
function playNoise(type, freq, freqEnd, dur, gain) {
  const a = ac();
  const src = a.createBufferSource();
  src.buffer = getNoise();
  const filt = a.createBiquadFilter();
  filt.type = type; filt.frequency.value = freq;
  filt.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), a.currentTime + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(gain, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + dur);
  src.connect(filt); filt.connect(g); g.connect(a.destination);
  src.start(); src.stop(a.currentTime + dur + 0.05);
}
// 短振荡器音（正弦/方波）
function playTone(type, f0, f1, dur, gain) {
  const a = ac();
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, a.currentTime);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), a.currentTime + dur);
  g.gain.setValueAtTime(gain, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + dur);
  o.connect(g); g.connect(a.destination);
  o.start(); o.stop(a.currentTime + dur + 0.02);
}

export function sfx(name) {
  if (!enabled) return;
  try {
    switch (name) {
      case 'explode': playNoise('lowpass', 600, 60, 0.8, 0.5); break;     // 陨石爆炸
      case 'crack': playNoise('highpass', 1800, 300, 0.22, 0.3); break;   // 闪电
      case 'rumble': playNoise('lowpass', 130, 45, 1.2, 0.55); break;     // 地震
      case 'erupt': playNoise('lowpass', 360, 70, 1.0, 0.45); break;      // 火山
      case 'pop': {                                                        // 生物死亡（限流）
        if (performance.now() - lastPop < 90) return;
        lastPop = performance.now();
        playTone('sine', 230, 85, 0.15, 0.18);
        break;
      }
      case 'click': playTone('square', 820, 600, 0.06, 0.06); break;      // UI
      case 'grunt': case 'sheep': case 'cow': case 'wolf': case 'bear': case 'dragon': { // 生物叫声（限流）
        if (performance.now() - lastRoar < 180) return;
        lastRoar = performance.now();
        if (name === 'grunt') playTone('square', 420, 260, 0.12, 0.1);        // 人形短喊
        else if (name === 'sheep') playTone('sine', 760, 540, 0.22, 0.12);    // 羊咩
        else if (name === 'cow') playTone('square', 160, 110, 0.4, 0.16);     // 牛哞
        else if (name === 'wolf') playTone('sine', 380, 760, 0.5, 0.13);      // 狼嚎
        else if (name === 'bear') playTone('sawtooth', 130, 75, 0.55, 0.18);  // 熊吼
        else { playTone('square', 95, 55, 0.8, 0.22); playNoise('lowpass', 260, 50, 0.7, 0.2); } // 龙吼
        break;
      }
      case 'wind': playNoise('bandpass', 420, 90, 1.1, 0.22); break;          // 龙卷风呼啸
      case 'fire': playNoise('lowpass', 900, 500, 0.3, 0.13); break;          // 火焰
      case 'rain': playNoise('highpass', 2600, 900, 0.5, 0.08); break;        // 雨声
      case 'hit': {                                                        // 攻击命中（限流）
        if (performance.now() - lastHit < 70) return;
        lastHit = performance.now();
        playNoise('highpass', 900, 500, 0.07, 0.2);
        break;
      }
      case 'place': playTone('sine', 500, 700, 0.08, 0.1); break;         // 放置生物
    }
  } catch (e) { /* 音频不可用则静默 */ }
}

export function initAudio() {
  const btn = document.getElementById('btn-sound');
  const setIcon = on => {
    const ico = btn.querySelector('i');
    if (ico) ico.className = on ? 'fa-solid fa-volume-high' : 'fa-solid fa-volume-xmark';
  };
  setIcon(true);
  const start = () => {
    enabled = true;
    try { ac(); } catch (e) { /* noop */ }
    audio.play().catch(() => {});
    window.removeEventListener('pointerdown', start);
    window.removeEventListener('touchstart', start);
  };
  window.addEventListener('pointerdown', start);
  window.addEventListener('touchstart', start);
  btn.addEventListener('click', () => {
    if (audio.paused) { audio.play().catch(() => {}); setIcon(true); }
    else { audio.pause(); setIcon(false); }
  });
}
