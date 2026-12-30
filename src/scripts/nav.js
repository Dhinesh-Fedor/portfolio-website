// The menu stays with you, and marks the card you are on. Its lantern comes on, and stays on.
import { spot } from './deck.js';
import { small } from './tabs.js';

const nav = document.querySelector('nav');
const all = [...nav.querySelectorAll('.path a')];
// Which screen each lantern stands for. A phone has no Study card, so it has no lantern for one.
let links, stops;
const list = () => {
  links = all.filter((a) => !small.matches || a.hash !== '#education');
  stops = links.map((a) => all.indexOf(a) + 1);
  all.forEach((a) => a.removeAttribute('aria-current'));
  was = undefined;
};

let was;
const settle = () => {
  const at = spot(), now = Math.round(at);
  nav.classList.toggle('scrolled', at > 0.05);
  const mine = stops.findLastIndex((stop) => stop <= now);
  if (mine !== was) links.forEach((a, i) => (i === mine ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  was = mine;
  links[mine]?.classList.add('been');
};
addEventListener('deck', settle);
small.addEventListener('change', () => { list(); settle(); });
list();
settle();
