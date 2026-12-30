// Going in through a window, and coming back out. The projects are cards too, so you can swipe from one to the next.
// The address follows you, so a project can be shared, and the browser's own back button works.
import { main, rooms, onBeyond } from './deck.js';
import { firstTab } from './tabs.js';

const page = document.documentElement;
const projects = [...document.querySelectorAll('#projects .project')];
const glow = document.getElementById('glow');
const work = document.getElementById('work');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const HOME = page.dataset.home, TAB = page.dataset.tab;
const addressOf = (i) => `${HOME}work/${projects[i].dataset.slug}/`;
const here = () => projects.findIndex((p) => location.pathname.replace(/\/$/, '').endsWith(`/work/${p.dataset.slug}`));

export const isInside = () => page.classList.contains('open');
export const current = () => (isInside() ? Math.round(rooms.place()) : -1);

const name = (i) => { document.title = i < 0 ? TAB : `${projects[i].dataset.name} · ${TAB.split(' · ')[0]}`; };
const show = (i) => {
  main.go(main.find(work), true); // whichever way you came, Work is what is outside
  page.classList.add('open');
  projects.forEach(firstTab);
  rooms.refit();
  rooms.go(rooms.find(projects[i]), true);
  name(i);
};

let trip = 0;
const fade = (el, from, to, duration) => el.animate([{ opacity: from }, { opacity: to }], { duration, easing: 'ease-out' }).finished.catch(() => {});
// The window you pressed grows until it is the card.
const enter = async (i, pane) => {
  const mine = ++trip;
  if (calm.matches || !pane) { show(i); if (!calm.matches) fade(rooms.front(), 0, 1, 260); return; }
  const card = main.front(), to = card.getBoundingClientRect(), box = pane.getBoundingClientRect();
  Object.assign(glow.style, { visibility: 'visible', left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px` });
  const small = `translate(${box.left - to.left}px, ${box.top - to.top}px) scale(${box.width / to.width}, ${box.height / to.height})`;
  const others = card.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: 'ease-out', fill: 'forwards' });
  await glow.animate([{ transform: small, opacity: 1 }, { transform: 'none', opacity: .5 }], { duration: 380, easing: 'cubic-bezier(.3, 0, .2, 1)', fill: 'forwards' }).finished.catch(() => {});
  if (mine === trip) { show(i); fade(rooms.front(), 0, 1, 260); await fade(glow, .5, 0, 260); }
  others.cancel();
  if (mine === trip) { glow.style.visibility = ''; glow.getAnimations().forEach((a) => a.cancel()); }
};
const out = async (to = main.find(work)) => {
  const was = projects[current()]?.dataset.slug;
  trip++;
  glow.style.visibility = '';
  main.go(to, true);
  page.classList.remove('open');
  name(-1);
  dispatchEvent(new Event('project'));
  const link = document.querySelector(`[data-open="${was}"]`);
  if (!calm.matches) fade(main.front(), 0, 1, 300);
  link?.focus({ preventScroll: true });
};
const leave = (to) => { history.pushState(null, '', HOME); out(to); };

// Before the first project is the Work card; after the last one, whatever follows Work.
onBeyond((by) => leave(by < 0 ? undefined : main.find(work) + 1));

document.addEventListener('click', (e) => {
  const link = e.target.closest?.('a');
  if (!link) return;
  if (link.dataset.open) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; // they want a new tab
    e.preventDefault();
    const i = projects.findIndex((p) => p.dataset.slug === link.dataset.open);
    history.pushState(null, '', addressOf(i));
    enter(i, link.querySelector('.window'));
  } else if (isInside() && link.getAttribute('href')?.startsWith('#')) leave(); // the menu; deck.js takes it from there
}, { capture: true });
addEventListener('popstate', () => { const i = here(); if (i >= 0) enter(i); else if (isInside()) out(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && isInside()) leave(); });
// Swiping to another project moves the address along, without filling up the back button.
addEventListener('settled', () => {
  const i = current();
  if (i < 0 || i === here()) return;
  history.replaceState(null, '', addressOf(i));
  name(i);
});

if (here() >= 0) show(here());
