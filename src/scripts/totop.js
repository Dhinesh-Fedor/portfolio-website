const button = document.getElementById('toTop');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let queued = false;
const flying = () => button.classList.contains('flying');

const update = () => {
  queued = false;
  if (flying()) return;
  const page = document.documentElement;
  button.classList.toggle('show', scrollY > innerHeight * 0.4);
  button.style.setProperty('--lit', Math.min(1, scrollY / (page.scrollHeight - innerHeight || 1)).toFixed(2));
};
addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });

button.addEventListener('click', async () => {
  if (flying()) return;
  document.getElementById('top').focus({ preventScroll: true });
  if (calm.matches) return scrollTo({ top: 0, behavior: 'instant' });
  // From here on it is hidden in its corner, so nothing is left there when the flight ends.
  button.classList.add('flying');
  button.classList.remove('show');
  scrollTo({ top: 0, behavior: 'smooth' });
  await button.animate(
    [
      { transform: 'none', opacity: 1, visibility: 'visible' },
      { transform: `translate(-26px, ${-innerHeight * 0.45}px) scale(.8)`, opacity: 1, visibility: 'visible', offset: 0.55 },
      { transform: `translate(6px, ${-innerHeight}px) scale(.4)`, opacity: 0, visibility: 'visible' },
    ],
    { duration: 1500, easing: 'cubic-bezier(.3, 0, .6, 1)' },
  ).finished.catch(() => {});
  // A long page may still be on its way up.
  if (scrollY > 0) await new Promise((done) => { addEventListener('scrollend', done, { once: true }); setTimeout(done, 1000); });
  button.classList.remove('flying');
  update();
});
update();
