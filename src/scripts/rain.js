// No recording: the sound is random noise, filtered until it is soft.
// Nothing here is allocated until someone asks for rain.
const button = document.getElementById('rainBtn');
const canvas = document.getElementById('rain');
const ctx = canvas.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

let raining = false, frame = 0, last = 0, drops = [], audio, gain, sleep;

const makeSound = () => {
  audio = new AudioContext();
  gain = audio.createGain();
  gain.gain.value = 0;
  const rate = audio.sampleRate, len = rate * 4, fade = rate >> 2;
  const buffer = audio.createBuffer(1, len, rate), d = buffer.getChannelData(0);
  let low = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    low = (low + 0.03 * white) / 1.03;
    d[i] = white * 0.16 + low * 2.2;
  }
  // single drops landing nearby
  for (let n = 0; n < 260; n++) {
    const at = (Math.random() * (len - 1500)) | 0, f = 900 + Math.random() * 2600, v = Math.random() ** 3 * 0.35;
    for (let i = 0; i < 1400; i++) d[at + i] += Math.sin((i / rate) * f * 6.283) * Math.exp(-i / 210) * v;
  }
  // blend the end into the start, so the loop has no seam
  for (let i = 0; i < fade; i++) d[i] = d[i] * Math.sqrt(i / fade) + d[len - fade + i] * Math.sqrt(1 - i / fade);

  const source = new AudioBufferSourceNode(audio, { buffer, loop: true, loopEnd: (len - fade) / rate });
  source
    .connect(new BiquadFilterNode(audio, { type: 'lowpass', frequency: 5200 }))
    .connect(new BiquadFilterNode(audio, { type: 'highpass', frequency: 180 }))
    .connect(gain)
    .connect(audio.destination);
  source.start();
};

const size = () => {
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  drops = Array.from({ length: Math.min(150, innerWidth / 6) }, () => ({
    x: Math.random() * (innerWidth + 80), y: Math.random() * innerHeight, near: Math.random(),
  }));
};

const fall = (now) => {
  const dt = Math.min(50, now - last) / 1000, { width: w, height: h } = canvas;
  last = now;
  ctx.clearRect(0, 0, w, h);
  for (const d of drops) {
    const speed = 620 + d.near * 620, length = 10 + d.near * 18;
    d.y += speed * dt;
    d.x -= speed * 0.08 * dt;
    if (d.y > h + 30) { d.y = -30; d.x = Math.random() * (w + 80); }
    ctx.strokeStyle = '#a9c2c6';
    ctx.globalAlpha = 0.12 + d.near * 0.26;
    ctx.lineWidth = 0.7 + d.near * 0.7;
    ctx.beginPath();
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x + length * 0.08, d.y - length);
    ctx.stroke();
  }
  frame = requestAnimationFrame(fall);
};

const set = (on) => {
  raining = on;
  button.setAttribute('aria-pressed', on);
  button.textContent = on ? 'Stop the rain' : 'Let it rain';
  cancelAnimationFrame(frame);
  clearTimeout(sleep);
  if (on) {
    if (!audio) makeSound();
    audio.resume();
    gain.gain.setTargetAtTime(0.3, audio.currentTime, 0.8);
    if (!calm.matches) { size(); last = performance.now(); frame = requestAnimationFrame(fall); }
  } else {
    gain.gain.setTargetAtTime(0, audio.currentTime, 0.4);
    sleep = setTimeout(() => audio.suspend(), 2500);
    canvas.width = canvas.height = 0; // gives the memory back
    drops = [];
  }
};

button.addEventListener('click', () => set(!raining));
// Phones fire resize when the address bar slides, so only react to a new width.
let width = innerWidth;
addEventListener('resize', () => {
  if (innerWidth === width) return;
  width = innerWidth;
  if (raining && !calm.matches) size();
});
document.addEventListener('visibilitychange', () => { if (raining) document.hidden ? audio.suspend() : audio.resume(); });
