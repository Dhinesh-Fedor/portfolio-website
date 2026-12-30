// Lightning, and the thunder that follows it.
// On a clear night there is a silent flicker far behind the mountains. When it rains, the storm is here.
import { asset } from '../lib/asset.js';
import { allowed } from './sound.js';
import { level } from './weather.js';

const page = document.documentElement;
const sky = document.getElementById('sky');
const bolt = document.getElementById('bolt');
const flash = document.getElementById('flash');
const sheet = document.getElementById('sheet');
const pane = document.getElementById('paneflash');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

let ctx, out, sounds, closing;

const silence = (after) => {
  clearTimeout(closing);
  closing = setTimeout(() => { ctx?.close(); ctx = undefined; }, after); // frees the decoded sound
};

const open = () => {
  if (!allowed()) return false;
  if (!ctx) {
    ctx = new AudioContext({ sampleRate: 24000 });
    out = new GainNode(ctx);
    out.connect(ctx.destination);
    sounds = {};
  }
  out.gain.cancelScheduledValues(ctx.currentTime);
  out.gain.setTargetAtTime(0.85, ctx.currentTime, 0.05);
  ctx.resume().catch(() => {});
  silence(30000);
  return true;
};

const load = (kind) => (sounds[kind] ??= fetch(asset(`sounds/thunder-${kind}.mp3`)).then((f) => f.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).catch(() => null));
const ready = () => { if (open()) { load('near'); load('far'); } };

const roll = (buffer, delay) => {
  const clap = new AudioBufferSourceNode(ctx, { buffer, playbackRate: 0.9 + Math.random() * 0.16 }); // never quite the same twice
  clap.connect(out);
  clap.start(ctx.currentTime + delay);
};

// A line that keeps breaking in the middle.
const crack = (x1, y1, x2, y2, sway) => {
  let points = [[x1, y1], [x2, y2]];
  for (let s = sway; s > 3; s /= 2) {
    points = points.flatMap((p, i) => {
      const q = points[i + 1];
      return q ? [p, [(p[0] + q[0]) / 2 + (Math.random() - 0.5) * s, (p[1] + q[1]) / 2 + (Math.random() - 0.5) * s * 0.4]] : [p];
    });
  }
  return points;
};
const path = (points) => 'M' + points.map((p) => p.map(Math.round).join(' ')).join('L');

const shape = (el, kind, x, top, ground, lean) => {
  const main = crack(x, top, x + (Math.random() - 0.5) * lean, ground, (ground - top) * 0.3);
  let d = path(main);
  for (const at of [0.35, 0.6]) {
    const [bx, by] = main[Math.floor(main.length * at)], side = Math.random() < 0.5 ? -1 : 1, reach = (ground - top) * 0.2;
    d += path(crack(bx, by, bx + side * reach * 0.7, by + reach, reach * 0.35));
  }
  el.dataset.kind = kind;
  el.querySelectorAll('path').forEach((p) => p.setAttribute('d', d));
  return el;
};

// It falls behind the hills, somewhere near the middle.
const draw = (kind) => {
  const w = sky.clientWidth, h = sky.clientHeight, wide = w > 820;
  const ground = h - document.querySelector('.hills').clientHeight * 0.36;
  const x = w * (wide ? 0.42 + Math.random() * 0.1 : 0.15 + Math.random() * 0.7);
  return shape(bolt, kind, x, kind === 'near' ? 0 : ground - h * 0.3, ground, w * 0.12);
};

// Two soft pulses, well under the rate that can trouble people who are sensitive to flashing.
const PULSE = [0, 1, 0.25, 0.8, 0], AT = [0, 0.08, 0.3, 0.55, 1];
const pulse = (el, peak, duration) => el.animate({ opacity: PULSE.map((o) => o * peak), offset: AT }, { duration, easing: 'ease-out' });

export const strike = async (kind, loud = true) => {
  // Have the sound ready first, so the thunder follows the flash and not the download.
  const buffer = loud && open() ? await Promise.race([load(kind), new Promise((r) => setTimeout(r, 1500))]) : null;
  const near = kind === 'near';
  if (!calm.matches) {
    pulse(draw(kind), sky.classList.contains('resting') ? 0.5 : near ? 1 : 0.75, 850);
    pulse(sheet, near ? 1 : 0.7, 1100);
    pulse(flash, near ? 0.24 : loud ? 0.12 : 0, 900);
    pulse(pane, near ? 0.7 : 0.4, 900);
  }
  if (buffer && ctx) roll(buffer, near ? 0.12 : 0.35);
};

let raining = false, next;
const between = (a, b) => (a + Math.random() * (b - a)) * 1000;
const plan = (ms) => {
  clearTimeout(next);
  next = setTimeout(() => {
    if (!document.hidden && !page.classList.contains('intro')) {
      if (raining && level() > 0.4) strike(Math.random() < 0.45 ? 'near' : 'far');
      else if (!raining && !sky.classList.contains('resting') && page.dataset.theme !== 'light') strike('far', false);
    }
    plan(raining ? between(8, 17) : between(9, 18));
  }, ms);
};

// Called again when sound becomes possible or the opening ends, to start from a fresh count.
export const storm = (on) => {
  raining = on;
  if (on) { ready(); plan(3500); return; }
  plan(between(9, 18));
  if (!ctx) return;
  out.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
  silence(2500);
};

document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });
plan(4000);
