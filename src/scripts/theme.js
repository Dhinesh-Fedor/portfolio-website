// Dark is midnight. Light is early evening, as the moon comes up. Your choice is remembered.
const page = document.documentElement;
const button = document.getElementById('theme');

const apply = (theme) => {
  page.dataset.theme = theme;
  button.setAttribute('aria-checked', theme === 'light');
  document.querySelector('meta[name=theme-color]').content = theme === 'light' ? '#1f3049' : '#020407';
  dispatchEvent(new Event('themechange'));
};

const swap = () => apply(page.dataset.theme === 'light' ? 'dark' : 'light');
button.addEventListener('click', async () => {
  // The light changes slowly, all of it together.
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const fade = document.startViewTransition(swap);
    fade.ready.catch(() => {}); // the window changed size in the middle: then it simply switches
    await fade.updateCallbackDone;
  }
  else swap();
  try { localStorage.setItem('theme', page.dataset.theme); } catch { /* storage is off */ }
});
apply(page.dataset.theme || 'dark');
