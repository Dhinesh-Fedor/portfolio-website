// Dark is midnight. Light is early evening, as the moon comes up. Your choice is remembered.
const page = document.documentElement;
const button = document.getElementById('theme');

const apply = (theme) => {
  page.dataset.theme = theme;
  button.setAttribute('aria-checked', theme === 'light');
  document.querySelector('meta[name=theme-color]').content = theme === 'light' ? '#1f3049' : '#020407';
  dispatchEvent(new Event('themechange'));
};

button.addEventListener('click', () => {
  apply(page.dataset.theme === 'light' ? 'dark' : 'light');
  try { localStorage.setItem('theme', page.dataset.theme); } catch { /* storage is off */ }
});
apply(page.dataset.theme || 'dark');
