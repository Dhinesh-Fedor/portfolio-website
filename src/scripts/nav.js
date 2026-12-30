// The menu stays with you, and marks the part of the page you are in.
const nav = document.querySelector('nav');
const links = [...nav.querySelectorAll('.path a')];

const mark = (id) => {
  links.forEach((a) => (a.hash === `#${id}` ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
};
// One part has no link of its own, so it counts towards the one before it.
const partOf = (el) => (el.matches('.record') ? 'work' : el.id);
const spy = new IntersectionObserver((seen) => seen.forEach((s) => s.isIntersecting && mark(partOf(s.target))), { rootMargin: '-35% 0px -64% 0px' });
for (const id of ['top', ...links.map((a) => a.hash.slice(1))]) spy.observe(document.getElementById(id));
document.querySelectorAll('.record').forEach((el) => spy.observe(el));

// How far the light has travelled: 0 at the first moon, 1 at the last, and exactly on a moon when its part begins.
const parts = links.map((a) => document.getElementById(a.hash.slice(1)));
let queued = false;
const settle = () => {
  queued = false;
  nav.classList.toggle('scrolled', scrollY > 24);
  const line = innerHeight * 0.35, tops = parts.map((el) => el.getBoundingClientRect().top - line);
  const next = tops.findIndex((y) => y > 0);
  const at = next === 0 ? 0 : next < 0 ? parts.length - 1 : next - 1 + tops[next - 1] / (tops[next - 1] - tops[next]);
  nav.style.setProperty('--at', (at / (parts.length - 1)).toFixed(3));
};
const soon = () => { if (!queued) { queued = true; requestAnimationFrame(settle); } };
addEventListener('scroll', soon, { passive: true });
addEventListener('resize', soon);
settle();
