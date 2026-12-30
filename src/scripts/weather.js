// One journey, top to bottom. The sky clouds over as you leave the first screen, the rain is heaviest beside
// the story about it and stays with you to the very end, where the clouds part and the moon is full.
const page = document.documentElement;
const sky = document.getElementById('sky');
const find = (selector) => document.querySelector(selector);
const [about, study, work, record, questions, contact] = ['#about', '#education', '#work', '.record', '#questions', '#contact'].map(find);
const clamp = (x) => Math.min(1, Math.max(0, x));

let rain = 0.65, way = 0, queued = false;
export const level = () => rain; // how hard it is raining, 0 to 1
export const journey = () => way; // how far down the page you are, 0 to 1

const look = () => {
  queued = false;
  const tall = innerHeight, here = tall / 2;
  const at = (el, part = 0) => { const box = el.getBoundingClientRect(); return box.top + box.height * part; };
  const points = [[-scrollY, 0.65], [at(about, 0.5), 1], [at(study, 0.5), 0.9], [at(work, 0.3), 0.8], [at(record), 0.7], [at(questions), 0.6], [at(contact), 0.6]];
  const next = points.findIndex(([y]) => y > here);
  let now = 0.6;
  if (next === 0) now = 0.65;
  if (next > 0) {
    const [y0, a] = points[next - 1], [y1, b] = points[next];
    now = a + ((b - a) * (here - y0)) / (y1 - y0);
  }
  const left = clamp(scrollY / (tall * 0.55)), back = clamp(1 - at(contact) / (tall * 0.6));
  const away = left * (1 - back), far = clamp(scrollY / (page.scrollHeight - tall || 1));
  if (Math.abs(now - rain) < 0.005 && Math.abs(far - way) < 0.002 && sky.style.getPropertyValue('--away') === away.toFixed(2)) return;
  rain = now;
  way = far;
  sky.style.setProperty('--away', away.toFixed(2));
  sky.style.setProperty('--way', far.toFixed(3));
  sky.style.setProperty('--gather', (away * clamp(rain * 1.6)).toFixed(2));
  sky.classList.toggle('resting', away > 0.9); // nothing moves back there while you are reading
  page.classList.toggle('cleared', back > 0.6);
  dispatchEvent(new Event('weather'));
};
const soon = () => { if (!queued) { queued = true; requestAnimationFrame(look); } };
addEventListener('scroll', soon, { passive: true });
addEventListener('resize', soon);
look();
