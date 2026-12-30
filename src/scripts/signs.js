// The signposts. Each says where it points: the next card of the page, or, inside a project, the next one there.
import { turn, main, rooms, active } from './deck.js';
import { isInside } from './project.js';

const page = document.documentElement;
const NAMES = ['Home', 'Me', 'Study', 'Work', 'On paper', 'Contact'];
const projects = [...document.querySelectorAll('#projects .project')].map((p) => p.dataset.sign);
const next = document.getElementById('next'), back = document.getElementById('back'), meet = document.getElementById('meet');

const nameOf = (i) => {
  const deck = active(), names = deck === main ? NAMES : projects;
  if (i < 0) return deck === main ? '' : 'All work';
  if (i > deck.last()) return deck === main ? '' : NAMES[4];
  return names[deck.parts[i]];
};
const write = (sign, text) => {
  sign.classList.toggle('gone', !text);
  if (!text || sign.textContent === text) return;
  sign.firstElementChild.textContent = text;
  sign.setAttribute('aria-label', `Go to ${text}`);
};
let was;
const settle = () => {
  const deck = active(), i = Math.max(0, Math.min(deck.last(), Math.round(deck.at))), now = `${isInside()} ${i} ${deck.last()}`;
  if (now === was) return;
  was = now;
  const home = !isInside() && deck.parts[i] === 0;
  page.classList.toggle('home', home);
  write(back, nameOf(i - 1));
  write(next, home ? '' : nameOf(i + 1)); // the first screen has a sign of its own
};
meet.lastElementChild.textContent = matchMedia('(pointer: coarse)').matches ? 'swipe' : 'scroll';
for (const sign of [next, meet]) sign.addEventListener('click', () => turn(1));
back.addEventListener('click', () => turn(-1));
for (const name of ['deck', 'project', 'resize']) addEventListener(name, settle);
settle();
