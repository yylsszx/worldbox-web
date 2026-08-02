// 背景音乐：<audio> 无缝循环。浏览器 autoplay 策略要求先有用户手势，
// 故在首次 pointerdown 时启动，之后由顶栏按钮手动开关。
const audio = new Audio('assets/audio/bgm.mp3');
audio.loop = true;
audio.volume = 0.5;
window.__audio = audio; // 供自动化验证

export function initAudio() {
  const btn = document.getElementById('btn-sound');
  const start = () => {
    audio.play().catch(() => {});
    window.removeEventListener('pointerdown', start);
    window.removeEventListener('touchstart', start);
  };
  window.addEventListener('pointerdown', start);
  window.addEventListener('touchstart', start);
  btn.addEventListener('click', () => {
    if (audio.paused) { audio.play().catch(() => {}); btn.textContent = '🔊'; }
    else { audio.pause(); btn.textContent = '🔇'; }
  });
}
