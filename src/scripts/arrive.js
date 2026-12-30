// The room holds still while nobody can see it. The sky does the same (see weather.js).
import { main, rooms } from './deck.js';

const rest = new IntersectionObserver((entries) => entries.forEach((e) => e.target.classList.toggle('resting', !e.isIntersecting)));
document.querySelectorAll('#room').forEach((el) => rest.observe(el));

// As the light opens, it finds the words one after another, from the top. On the Work card the windows come on, one by one.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const WORDS = '#room, h2, .lead, .start, .rest p, h3, dl > div, li, .item > p, .when, .name, .proof, .tell p, .go, .frame, .group li, #hobbies button';
const ease = 'cubic-bezier(.2, .7, .3, 1)';
export const reveal = (card) => {
  if (calm.matches || !card.matches('.band')) return;
  const all = [...card.querySelectorAll(WORDS)], words = all.filter((el) => !all.some((up) => up !== el && up.contains(el)) && el.offsetWidth);
  const gap = Math.min(55, 480 / words.length);
  words.forEach((el, i) => el.animate([{ opacity: 0, translate: '0 12px' }, { opacity: 1, translate: '0 0' }], { duration: 480, delay: i * gap, easing: ease, fill: 'backwards' }));
  card.querySelectorAll('.window').forEach((el, i) => el.animate([{ filter: 'brightness(.16)' }, { filter: 'brightness(.16)', offset: .55 }, { filter: 'brightness(1.25)', offset: .72 }, { filter: 'none' }], { duration: 900, delay: 160 + i * 170, fill: 'backwards' }));
};
for (const [deck, event] of [[main, 'deck'], [rooms, 'project']]) {
  let was = Math.round(deck.at);
  addEventListener(event, () => { const now = Math.round(deck.at); if (now !== was) { was = now; reveal(deck.cards[now]); } });
}
document.addEventListener('click', (e) => { const tab = e.target.closest?.('.tabs button'); if (tab) reveal(tab.closest('.band')); });
