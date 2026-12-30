// Everything here is a card, and nothing scrolls inside one. There are two rows of them: the page itself,
// and, once you go in through a window, the projects. Both are swiped the same way, by this file.
// On a phone, what a card has no room for waits behind its tabs (see tabs.js).
import { small, arrange, onTab, firstTab } from './tabs.js';

const page = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const inside = () => page.classList.contains('open');

// Makes a card's contents smaller until all of it shows.
const fit = (card) => {
  const over = () => card.scrollHeight > card.clientHeight + 2;
  card.classList.remove('tall');
  card.style.removeProperty('--fit');
  for (let size = .96; over() && size > .68; size -= .04) card.style.setProperty('--fit', size.toFixed(2));
  if (!over()) return;
  card.style.removeProperty('--fit');
  card.classList.add('tall');
};
// A demo can say more than it did a moment ago.
const grown = new ResizeObserver((all) => new Set(all.map((e) => e.target.closest('.fitted'))).forEach((card) => {
  if (card && !card.classList.contains('tall') && card.scrollHeight > card.clientHeight + 2) fit(card);
}));

const makeDeck = (box, partSelector, event) => {
  const partsOf = [...box.querySelectorAll(partSelector)];
  const deck = { box, cards: [], parts: [], at: 0, aim: 0 };
  let width = 1, left = -1e4, queued = false, still;

  const measure = () => {
    width = box.clientWidth || width;
    deck.cards = [...box.querySelectorAll('header, .band, footer')].filter((card) => !small.matches || card.id !== 'education');
    deck.parts = deck.cards.map((card) => partsOf.findIndex((p) => p.contains(card)));
    box.querySelectorAll('.fitted').forEach((el) => { el.classList.remove('fitted', 'tall'); el.style.removeProperty('--fit'); });
    for (const card of deck.cards) {
      card.classList.add('fitted');
      fit(card);
      for (const inner of card.querySelectorAll('.wrap, .leaf, .demo')) grown.observe(inner);
    }
  };
  // Which part is in front, 1.5 being halfway from the second to the third. A phone goes from Me straight to Work.
  deck.place = () => {
    const i = Math.max(0, Math.min(deck.cards.length - 1, Math.floor(deck.at))), a = deck.parts[i] ?? 0, b = deck.parts[i + 1] ?? a;
    return a + (b - a) * (deck.at - i);
  };
  deck.front = () => deck.cards[deck.aim];
  deck.last = () => deck.cards.length - 1;
  deck.find = (el) => deck.cards.findIndex((c) => c.contains(el) || el.contains(c));
  deck.go = (to, now) => {
    deck.aim = Math.min(deck.last(), Math.max(0, to));
    left = performance.now();
    box.scrollTo({ left: deck.aim * width, behavior: now || calm.matches ? 'instant' : 'smooth' });
    if (now) { deck.at = deck.aim; dispatchEvent(new Event(event)); }
    soon();
  };
  // Measured once a frame at most, and never in between: asking the browser again and again is what makes a swipe stutter.
  const look = () => { queued = false; deck.at = box.scrollLeft / width; dispatchEvent(new Event(event)); };
  const settle = () => {
    // A slow computer can pause halfway. Being sent somewhere is not over until you are there.
    const lost = Math.abs(deck.at - deck.aim) > .01 && performance.now() - left < 1500;
    if (lost || Math.abs(deck.at - Math.round(deck.at)) > .01) { still = setTimeout(settle, 140); return; }
    deck.aim = Math.round(deck.at);
    dispatchEvent(new Event('settled'));
  };
  const soon = () => {
    clearTimeout(still);
    still = setTimeout(settle, 140);
    if (!queued) { queued = true; requestAnimationFrame(look); }
  };
  box.addEventListener('scroll', soon, { passive: true });
  // Another size can mean other cards: stay with what you were reading.
  deck.refit = () => {
    const part = deck.parts[deck.aim];
    measure();
    if (!deck.cards.length) return;
    deck.go(Math.max(0, deck.parts.findIndex((p) => p >= part)), true);
  };
  measure();
  return deck;
};

onTab(fit);
export const main = makeDeck(document.getElementById('deck'), 'header, .band, footer', 'deck');
export const rooms = makeDeck(document.getElementById('projects'), '.band', 'project');
export const END = 5; // the last part of the page
export const spot = main.place;
export const active = () => (inside() ? rooms : main);

// What happens past the first and the last project is up to project.js.
let beyond = () => {};
export const onBeyond = (then) => { beyond = then; };
export const turn = (by) => {
  const deck = active(), to = deck.aim + by;
  if (inside() && (to < 0 || to > deck.last())) beyond(by); else deck.go(to);
};

const refit = () => { arrange(); main.refit(); rooms.refit(); };
addEventListener('resize', refit);
document.fonts.ready.then(refit); // the real letters are not the size of the stand-ins

// Links to a part turn to its card.
document.addEventListener('click', (e) => {
  const hash = e.target.closest?.('a[href^="#"]')?.getAttribute('href');
  const target = hash?.length > 1 && document.querySelector(hash);
  if (!target) return;
  e.preventDefault();
  const card = target.closest('.band');
  if (card) { firstTab(card); fit(card); } // the house means the room, not whatever tab was left open
  main.go(main.find(target));
});

const busy = () => page.classList.contains('intro');
// Only a very short window, like a phone on its side, ever has more on a card than it can show. Then it scrolls first.
const canMove = (el, dir) => el.classList.contains('tall') && (dir > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 4 : el.scrollTop > 2);
let pushed = 0, lastWheel = 0, locked = 0, moving = false;
addEventListener('wheel', (e) => {
  if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // zooming, or a real sideways swipe
  if (busy()) return;
  const now = performance.now(), dir = Math.sign(e.deltaY), fresh = now - lastWheel > 180, card = active().front();
  lastWheel = now;
  if (fresh) { pushed = 0; moving = false; }
  if (canMove(card, dir)) { moving = true; return; }
  e.preventDefault();
  if (moving || now < locked) return;
  pushed += e.deltaY;
  if (Math.abs(pushed) < 30) return;
  pushed = 0;
  locked = now + 650;
  moving = true; // the rest of this push does nothing more
  turn(dir);
}, { capture: true, passive: false });

addEventListener('keydown', (e) => {
  if (busy() || e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('input, textarea, select')) return;
  if (e.key === ' ' && e.target.closest?.('button, a, summary, [role=button]')) return;
  const back = ['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key) || (e.key === ' ' && e.shiftKey);
  if (back || ['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) { if (!e.repeat) turn(back ? -1 : 1); }
  else if (e.key === 'Home') active().go(0);
  else if (e.key === 'End') active().go(active().last());
  else return;
  e.preventDefault();
}, { capture: true });

// The open sky, the menu and the signs don't move with the cards, so a swipe that begins there is passed on.
let from;
const begin = (x, y, target) => { from = !busy() && (!active().box.contains(target) || target.closest('nav')) ? { x, y } : undefined; };
const finish = (x, y) => {
  if (from && Math.abs(x - from.x) > 45 && Math.abs(x - from.x) > Math.abs(y - from.y)) turn(x < from.x ? 1 : -1);
  from = undefined;
};
addEventListener('touchstart', (e) => begin(e.touches[0].clientX, e.touches[0].clientY, e.target), { passive: true });
addEventListener('touchend', (e) => finish(e.changedTouches[0].clientX, e.changedTouches[0].clientY), { passive: true });
addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.target.closest('#sky') && e.target.id !== 'moon') begin(e.clientX, e.clientY, e.target); });
addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') finish(e.clientX, e.clientY); });

main.go(0, true);
