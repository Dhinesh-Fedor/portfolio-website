// The opening: dark, rain, the moon, and one thought typed with a cursor.
// Then the cursor runs back from the last letter to the first while the page
// arrives around it. Plays on every visit. Browsers keep a page silent until it is pressed, so it waits
// for that first press and the rain, thunder and keys are all there from the start. After that anything skips it.
import { showRain, hideRain, startRain, play as playRain } from './rain.js';
import { strike as lightning } from './storm.js';
import { openKeys, closeKeys, strike } from './keys.js';
import { allowed } from './sound.js';
import { main } from './deck.js';

const page = document.documentElement;
const box = document.getElementById('opening');
const skip = document.getElementById('skip');
const prompt = document.getElementById('prompt');
const letters = [...box.querySelectorAll('i')];
const calm = matchMedia('(prefers-reduced-motion: reduce)');

let run = 0; // goes up whenever a scene ends, which cancels what was pending
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const cursorAt = (letter) => {
  box.querySelector('.at')?.classList.remove('at');
  letter?.classList.add('at');
};

const SKIP = ['pointerdown', 'keydown', 'wheel', 'touchmove'];
const onSkip = (e) => { if (!e.repeat) arrive(); };
const listen = (on) => SKIP.forEach((name) => (on ? addEventListener : removeEventListener)(name, onSkip, { passive: true }));

const arrive = async () => {
  const mine = ++run;
  listen(false);
  skip.hidden = prompt.hidden = true;
  page.classList.remove('intro');
  hideRain();
  playRain();
  const shown = letters.filter((l) => l.classList.contains('on')).reverse();
  for (const [i, letter] of shown.entries()) {
    letter.classList.remove('on');
    cursorAt(shown[i + 1]);
    if (i % 2 === 0) strike('back');
    await wait(12);
    if (mine !== run) return;
  }
  await wait(400);
  if (mine !== run) return;
  box.hidden = true;
  closeKeys();
};

// Resolves on the first press that lets the browser play sound. Scrolling, or Skip, goes straight to the page.
const invitation = () => new Promise((done) => {
  prompt.hidden = false;
  const presses = ['pointerup', 'touchend', 'keyup', 'click'], leave = ['wheel', 'touchmove'];
  const over = () => {
    presses.forEach((n) => removeEventListener(n, go));
    leave.forEach((n) => removeEventListener(n, away));
    prompt.hidden = true;
  };
  const away = () => { over(); arrive(); };
  const go = (e) => {
    if (skip.contains(e.target)) return away();
    if (allowed()) { over(); done(); }
  };
  presses.forEach((n) => addEventListener(n, go, { passive: true }));
  leave.forEach((n) => addEventListener(n, away, { passive: true }));
});

const play = async (delay) => {
  const mine = ++run;
  if (!document.getElementById('hood').hidden) document.getElementById('hoodBtn').click(); // the words are typed where it would be
  letters.forEach((l) => l.classList.remove('on'));
  cursorAt(null);
  box.hidden = false;
  page.classList.add('intro');
  showRain();
  skip.hidden = false;
  await wait(delay);
  if (mine !== run) return;
  if (!allowed()) await invitation();
  if (mine !== run) return;
  await Promise.race([openKeys(), wait(1500)]);
  if (mine !== run) return;
  playRain();
  const loud = page.classList.contains('raining'); // not if they stopped the rain
  lightning('near', loud); // the first thing you hear is the storm
  listen(true);
  await wait(1000);
  if (mine !== run) return;
  const secondLine = box.querySelector('.typed p + p i');
  for (const letter of letters) {
    if (letter === secondLine) lightning('far', loud);
    letter.classList.add('on');
    cursorAt(letter);
    strike();
    // People don't type evenly.
    await wait(letter.textContent === '.' ? 520 : 45 + Math.random() * 50);
    if (mine !== run) return;
    if (letter === letter.parentElement.lastElementChild && letter.textContent !== '.') {
      strike('space');
      await wait(30 + Math.random() * 30);
      if (mine !== run) return;
    }
  }
  await wait(800);
  if (mine === run) arrive();
};

window.introReady = true; // tells the safety timer in Base.astro we made it
if (page.classList.contains('intro')) play(300);

document.getElementById('again').addEventListener('click', () => {
  main.go(0, true);
  startRain(); // the beginning always has its storm
  if (!calm.matches) { openKeys(); play(900); }
  document.getElementById('top').focus({ preventScroll: true });
});
