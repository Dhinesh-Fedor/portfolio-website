import { toggleViolin } from './violin.js';
import { purr, hush } from './purr.js';
import { meow, readyMeow } from './meow.js';
import { flick, readySwitch } from './switch.js';

const root = document.getElementById('room');
const says = document.getElementById('roomSays');
const cat = document.getElementById('cat');
const pupils = root.querySelector('.pupils');
const lines = JSON.parse(root.dataset.lines);
const page = document.documentElement;
const violin = document.getElementById('violin');
const turn = { moon: 0, violin: 0, cat: 0, mug: 0, laptop: 0 };

const next = (thing) => lines[thing][turn[thing]++ % lines[thing].length];

// The cat purrs while the pointer rests on it, or a finger is held there, and stops the moment you leave.
// Left alone, it falls asleep; with the lamp off it falls asleep sooner.
let hovering = false, visible = false, bored, held;
const doze = () => {
  clearTimeout(bored);
  if (visible && !hovering && !violin.classList.contains('playing')) bored = setTimeout(() => cat.classList.add('asleep'), root.classList.contains('off') ? 900 : 6000);
};
const stroke = () => {
  hovering = true;
  clearTimeout(bored);
  cat.classList.remove('asleep');
  cat.classList.add('purring');
  purr();
};
const settle = () => {
  clearTimeout(held);
  hovering = false;
  cat.classList.remove('purring');
  hush();
  doze();
};
cat.addEventListener('pointerenter', (e) => {
  readyMeow();
  if (e.pointerType === 'touch') held = setTimeout(stroke, 300); // a tap is a click, a longer touch is a stroke
  else stroke();
});
for (const gone of ['pointerleave', 'pointercancel']) cat.addEventListener(gone, settle);
document.addEventListener('visibilitychange', () => { if (document.hidden) settle(); });

let refill, wobble;
const touch = {
  cat() {
    meow();
    cat.classList.remove('asleep', 'pet');
    cat.getBoundingClientRect(); // lets the wobble start again
    cat.classList.add('pet', 'meowing');
    clearTimeout(wobble);
    wobble = setTimeout(() => cat.classList.remove('pet', 'meowing'), 700);
    doze();
    return next('cat');
  },
  mug() {
    const line = next('mug');
    root.dataset.sips = turn.mug % 4;
    clearTimeout(refill);
    root.classList.toggle('pouring', turn.mug % 4 === 0);
    refill = setTimeout(() => root.classList.remove('pouring'), 2300);
    return line;
  },
  laptop: () => next('laptop'),
  // Touch the moon and a star falls past the window.
  moon() {
    root.classList.remove('wish');
    root.getBoundingClientRect();
    root.classList.add('wish');
    hangMoon();
    return next('moon');
  },
  violin() {
    const on = toggleViolin(() => { violin.classList.remove('playing'); doze(); });
    violin.classList.toggle('playing', on);
    if (on) cat.classList.remove('asleep'); // nobody sleeps through Paganini
    doze();
    return on ? next('violin') : lines.violinStop;
  },
  lamp() {
    const off = root.classList.toggle('off');
    flick(!off);
    page.classList.toggle('lights-out', off); // the house on the hill goes dark too
    if (!off) cat.classList.remove('asleep');
    doze();
    return lines[page.dataset.theme === 'light' ? 'lampByDay' : 'lamp'][off ? 'off' : 'on'];
  },
  window() {
    document.getElementById('rainBtn').click();
    return lines.window[page.classList.contains('raining') ? 'on' : 'off'];
  },
};

const use = (target) => {
  const thing = target.closest?.('[data-thing]')?.dataset.thing;
  if (thing) says.textContent = touch[thing]();
  return thing;
};
for (const reach of ['pointerover', 'touchstart', 'focusin']) root.addEventListener(reach, () => root.classList.add('near'), { once: true, passive: true });
root.addEventListener('click', (e) => use(e.target));
root.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && !e.repeat && use(e.target)) e.preventDefault();
});

// A small copy of the page's own moon, for the window.
const moon = document.getElementById('moon'), paneMoon = document.getElementById('paneMoon');
const hangMoon = () => {
  if (!moon.classList.contains('ready')) return;
  const small = document.createElement('canvas');
  small.width = small.height = 128;
  small.getContext('2d').drawImage(moon, 0, 0, 128, 128);
  paneMoon.setAttribute('href', small.toDataURL());
};
// A moment later, because the moon may still be growing or changing its light, and never during a swipe: copying it is slow.
let hanging;
const hangSoon = () => { clearTimeout(hanging); hanging = setTimeout(hangMoon, 700); };
addEventListener('settled', () => { if (visible) hangSoon(); });
addEventListener('deck', () => clearTimeout(hanging));
addEventListener('themechange', hangSoon);
moon.addEventListener('click', hangSoon);
moon.addEventListener('transitionend', hangSoon);

// The cat watches the pointer, but only while it is on screen.
const watch = (e) => {
  const box = cat.getBoundingClientRect();
  const dx = e.clientX - (box.left + box.width / 2), dy = e.clientY - (box.top + box.height * 0.27);
  const far = Math.max(60, Math.hypot(dx, dy));
  pupils.setAttribute('transform', `translate(${((dx / far) * 4).toFixed(1)} ${((dy / far) * 1.6).toFixed(1)})`);
};
new IntersectionObserver(([e]) => {
  visible = e.isIntersecting;
  if (visible) { readySwitch(); hangSoon(); }
  root.classList.toggle('away', !visible);
  if (visible) doze(); else settle();
  (e.isIntersecting ? addEventListener : removeEventListener)('pointermove', watch, { passive: true });
}).observe(root);
