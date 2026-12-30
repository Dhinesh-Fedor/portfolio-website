// It is raining when you arrive. The sound starts with the first tap or key, because browsers
// keep a page silent until then.
import { asset } from '../lib/asset.js';
import { storm } from './storm.js';
import { allowed } from './sound.js';
import { level } from './weather.js';
import { active } from './deck.js';
import { cloth } from './roof.js';

const button = document.getElementById('rainBtn');
const canvas = document.getElementById('rain');
const ctx = canvas.getContext('2d');
const page = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

let raining = false, frame = 0, last = 0, drops = [], audio, gain, sleep, drying;

// "Rain against the window", recorded in England by Cori Samuel. The file is a
// 20-second loop with a little extra at the end, so the join falls inside it.
const LOOP = 20, INSET = 0.2;
const makeSound = async () => {
  const mine = (audio = new AudioContext({ sampleRate: 32000 }));
  gain = new GainNode(audio, { gain: 0 });
  gain.connect(audio.destination);
  try {
    const file = await fetch(asset('sounds/rain.mp3'));
    const buffer = await mine.decodeAudioData(await file.arrayBuffer());
    if (mine !== audio) return; // stopped before it loaded
    const source = new AudioBufferSourceNode(audio, { buffer, loop: true, loopStart: INSET, loopEnd: INSET + LOOP });
    source.connect(gain);
    source.start(0, INSET);
  } catch { /* offline: the rain is still there to look at */ }
};


const FINE = 1; // the drops are too thin to draw at less than full size
// Far, middle and near. Far drops are many, faint and slow; near ones are few and quick.
// All of them are small, so the moon, the hills and the house stay in plain view behind them.
const DEPTHS = [
  { long: 7, wide: 1.2, speed: 420, seen: .65 },
  { long: 11, wide: 1.4, speed: 600, seen: .8 },
  { long: 16, wide: 1.6, speed: 860, seen: .8 },
];
const ORDER = [0, 1, 0, 2, 0, 1]; // how the depths take turns, so thinning the rain thins them all alike
const NIGHT = '185, 200, 230', EVENING = '214, 224, 240';

// One streak per colour: nothing at the top, brightest near the bottom, soft at the sides.
const streaks = {};
const streak = (colour) => {
  if (streaks[colour]) return streaks[colour];
  const one = document.createElement('canvas');
  one.width = 8; one.height = 64;
  const c = one.getContext('2d'), along = c.createLinearGradient(0, 0, 0, 64);
  along.addColorStop(0, `rgba(${colour}, 0)`); along.addColorStop(.75, `rgba(${colour}, .75)`); along.addColorStop(.95, `rgba(${colour}, 1)`); along.addColorStop(1, `rgba(${colour}, 0)`);
  c.fillStyle = along; c.fillRect(0, 0, 8, 64);
  c.globalCompositeOperation = 'destination-in';
  const across = c.createLinearGradient(0, 0, 8, 0);
  across.addColorStop(0, '#0000'); across.addColorStop(.5, '#000'); across.addColorStop(1, '#0000');
  c.fillStyle = across; c.fillRect(0, 0, 8, 64);
  return (streaks[colour] = one);
};

let splashes = [];
const size = () => {
  canvas.width = Math.round(innerWidth * FINE);
  canvas.height = Math.round(innerHeight * FINE);
  splashes = [];
  drops = Array.from({ length: Math.min(440, innerWidth / 2.6) }, (_, i) => ({
    depth: ORDER[i % ORDER.length], x: Math.random() * (innerWidth + 120), y: Math.random() * innerHeight,
    pace: 0.85 + Math.random() * 0.3, land: Math.random(),
  }));
};

// The card in front of you is out in the rain too: drops that meet its top edge splash there.
let ledge;
const findLedge = () => {
  const card = active().front();
  const box = !card.matches('header, footer') && card.getBoundingClientRect();
  ledge = box && { left: box.left + 22, right: box.right - 22, top: box.top };
};
for (const name of ['deck', 'project']) addEventListener(name, () => { ledge = undefined; }); // not while it moves
addEventListener('settled', findLedge);

// Never faster than about 50 times a second, however fast the screen is, and 30 behind something you are reading.
const sky = document.getElementById('sky');
const fall = (now) => {
  const reading = sky.classList.contains('resting');
  if (now - last < (reading ? 30 : 15)) { frame = requestAnimationFrame(fall); return; }
  const dt = Math.min(50, now - last) / 1000, w = canvas.width / FINE, h = canvas.height / FINE;
  last = now;
  const colour = page.dataset.theme === 'light' && !page.classList.contains('intro') ? EVENING : NIGHT, image = streak(colour);
  const wind = 0.09 + 0.045 * Math.sin(now / 5200) + 0.02 * Math.sin(now / 1900); // it never blows quite the same
  const falling = drops.length * level(); // fewer drops as it eases
  const ground = !reading && !page.classList.contains('intro'); // the grass is only in plain view when nothing is read over it
  ctx.setTransform(FINE, 0, 0, FINE, 0, 0);
  ctx.clearRect(0, 0, w, h);
  // Leaning the whole sheet leans every drop.
  ctx.setTransform(FINE, 0, -wind * FINE, FINE, wind * h * FINE, 0);
  for (let depth = 0; depth < DEPTHS.length; depth++) {
    const { long, wide, speed, seen } = DEPTHS[depth];
    ctx.globalAlpha = reading && depth === 2 ? seen * .5 : seen; // the big ones keep out of the way of the words
    for (let i = 0; i < falling; i++) {
      const d = drops[i];
      if (d.depth !== depth) continue;
      const above = d.y;
      d.y += speed * d.pace * dt;
      const x = d.x + wind * (h - d.y); // where it really is, once the sheet leans
      if (ledge && above <= ledge.top && d.y > ledge.top && x > ledge.left && x < ledge.right) {
        if (splashes.length < 60) splashes.push({ x, y: ledge.top - 1, big: depth + 1, age: 0 });
        d.y = -Math.random() * 80; d.x = Math.random() * (w + 60) - 30;
        continue;
      }
      // The umbrella: drops burst on it, and none fall underneath.
      const top = cloth(x);
      if (d.y > top) {
        if (above <= top && splashes.length < 60) splashes.push({ x, y: top - 1, big: 1, age: 0 });
        d.y = -Math.random() * 80; d.x = Math.random() * (w + 60) - 30;
        continue;
      }
      const floor = ground && depth ? h * (depth === 2 ? .96 + d.land * .08 : .93 + d.land * .07) : h + long;
      if (d.y > floor) {
        if (floor < h && splashes.length < 40) splashes.push({ x: d.x + wind * (h - floor), y: floor, big: depth, age: 0 });
        d.y = -Math.random() * 80; d.x = Math.random() * (w + 60) - 30; d.land = Math.random();
        continue;
      }
      const l = long * d.pace;
      ctx.drawImage(image, d.x - wide / 2, d.y - l, wide, l);
    }
  }
  // Where they land: a small ring in the wet grass, and two specks thrown up.
  ctx.setTransform(FINE, 0, 0, FINE, 0, 0);
  if (splashes.length) {
    ctx.strokeStyle = ctx.fillStyle = `rgb(${colour})`;
    ctx.lineWidth = .6;
    for (const s of splashes) {
      s.age += dt / .3;
      if (s.age >= 1) continue;
      const r = (.8 + s.age * 2.2) * (.6 + s.big * .4), up = Math.sin(s.age * Math.PI) * 3 * (.5 + s.big * .4);
      ctx.globalAlpha = (1 - s.age) * .7;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, r, r * .32, 0, 0, 7); ctx.stroke();
      ctx.fillRect(s.x - r * .8, s.y - up, .8, .8); ctx.fillRect(s.x + r * .7, s.y - up * .8, .8, .8);
    }
    splashes = splashes.filter((s) => s.age < 1);
  }
  frame = requestAnimationFrame(fall);
};

// What you see, separate from what you hear, so the opening can rain silently.
export const showRain = () => {
  if (calm.matches) return;
  clearTimeout(drying);
  cancelAnimationFrame(frame);
  size();
  canvas.classList.add('on');
  last = performance.now();
  frame = requestAnimationFrame(fall);
};
export const hideRain = () => {
  if (raining) return showRain();
  canvas.classList.remove('on');
  drying = setTimeout(() => {
    cancelAnimationFrame(frame);
    canvas.width = canvas.height = 0; // gives the memory back
    drops = [];
  }, 1500);
};

// Softer while the words are being typed, and following how hard it rains.
const loudness = () => (page.classList.contains('intro') ? 0.7 : 1.1 * level());
export const play = () => {
  if (!raining || !allowed()) return;
  clearTimeout(sleep);
  if (!audio) makeSound();
  audio.resume().catch(() => {});
  gain.gain.setTargetAtTime(loudness(), audio.currentTime, 0.8);
  storm(true);
};

const set = (on) => {
  raining = on;
  page.classList.toggle('raining', on);
  button.setAttribute('aria-checked', on);
  storm(on);
  if (on) { play(); showRain(); return; }
  hideRain();
  if (!audio) return;
  gain.gain.setTargetAtTime(0, audio.currentTime, 0.4);
  clearTimeout(sleep);
  sleep = setTimeout(() => { audio.close(); audio = undefined; }, 2500); // frees the decoded sound
};

button.addEventListener('click', () => set(!raining));
export const startRain = () => { if (!raining) set(true); };
const GESTURES = ['pointerup', 'touchend', 'keydown', 'click'];
const onGesture = () => {
  if (!allowed()) return;
  GESTURES.forEach((name) => removeEventListener(name, onGesture));
  if (!audio) play();
};
GESTURES.forEach((name) => addEventListener(name, onGesture, { passive: true }));

// Phones fire resize when the address bar slides, so only react to a new width.
let width = innerWidth;
addEventListener('resize', () => {
  if (innerWidth === width) return;
  width = innerWidth;
  if (canvas.width) size();
});
addEventListener('weather', () => {
  if (raining && audio) gain.gain.setTargetAtTime(loudness(), audio.currentTime, 0.6);
});
addEventListener('themechange', () => { if (canvas.width) size(); });
document.addEventListener('visibilitychange', () => { if (raining && audio) document.hidden ? audio.suspend() : audio.resume(); });

set(true);
