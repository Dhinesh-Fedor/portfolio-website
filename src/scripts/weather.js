// One journey, first screen to last. The sky clouds over as you leave the first one, the rain is heaviest beside
// the story about it and stays with you to the very end, where the clouds part and the moon is full.
import { spot, END } from './deck.js';

const page = document.documentElement;
const sky = document.getElementById('sky');
const clamp = (x) => Math.min(1, Math.max(0, x));
const RAIN = [0.65, 1, 0.9, 0.8, 0.7, 0.6]; // how hard it rains on each screen

let rain = RAIN[0], way = 0;
export const level = () => rain; // how hard it is raining, 0 to 1
export const journey = () => way; // how far along you are, 0 to 1

// These reach only the few things that use them (see @property in global.css), so nothing else is restyled.
const things = [sky, ...sky.querySelectorAll('.moon, .clouds, .land, .board'), document.getElementById('meet')], before = {};
const set = (name, value) => {
  if (before[name] === value) return;
  before[name] = value;
  things.forEach((el) => el.style.setProperty(name, value));
};

const look = () => {
  const at = Math.min(END, Math.max(0, spot())), i = Math.floor(at);
  const from = RAIN[i] ?? 0.6, to = RAIN[i + 1] ?? from;
  rain = from + (to - from) * (at - i);
  way = at / END;
  const left = clamp(at * 1.4), back = clamp((at - (END - 1)) * 1.4 - 0.4); // clear of cards on the first and the last
  const away = left * (1 - back);
  set('--away', away.toFixed(2));
  set('--way', way.toFixed(3));
  set('--gather', (away * clamp(rain * 1.6)).toFixed(2));
  sky.classList.toggle('soft', away > 0.35);
  sky.classList.toggle('resting', away > 0.9); // nothing moves back there while you are reading
  dispatchEvent(new Event('weather'));
};
addEventListener('deck', look);
look();
