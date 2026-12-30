// The walk. Someone goes ahead with the lantern, the cat keeps close to them and the dog comes after.
// When it rains the umbrella goes up and the three of them huddle under it. When it stops, it is rolled up under an arm.
// They only move, and this only works, while there is somewhere to get to.
import { main, rooms, spot, END } from './deck.js';
import { isInside } from './project.js';
import { meow, readyMeow } from './meow.js';
import { bark, readyBark } from './bark.js';
import { roof } from './roof.js';

const page = document.documentElement, $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const glow = document.querySelector('#light .glow'), dark = document.querySelector('#light .dark');
const company = $('company'), lantern = $('lantern'), umbrella = $('umbrella'), body = document.querySelector('#you .body');

// The two picture sheets of each, 8 across. The first is there from the start, the second comes once the page has settled.
const RUN = 24, SETTLE = 40, REST = 48, TURN = 72, LOOK = 80, HABIT = 88, CALL = 112, WALK = 24, SETTLED = 9, UP = 4;
// A stride is how far one round of steps really goes, for the size they are drawn, so no foot slides. In heights of the dog.
const walker = (el, more) => ({
  el, fig: el.querySelector('.fig'), first: el.querySelector('.early'), more: el.querySelector('.more'), ready: false,
  x: -160, v: 0, pace: 0, runs: false, step: 0, still: 0, settle: SETTLED, up: 0, rest: 0, face: 1, turn: 1, frame: -1, blinks: true, twitches: false, act: null, ...more,
});
const you = walker($('you'), { stride: .46, rate: 2.7, leap: .98, quick: 2.9, slow: 5, every: 3 });
const cat = walker($('follower'), { behind: 1.1, close: .70, stride: .29, rate: 3.2, leap: .75, quick: 3.4, slow: 5, every: 2 });
const dog = walker($('dog'), { behind: 1.96, close: 1.24, stride: .36, rate: 2.9, leap: .94, quick: 3.1, slow: 4, every: 1 });
const pets = [cat, dog], all = [you, cat, dog];

let tall = 80, width = innerWidth, height = innerHeight, from = 0, to = 0, ground = 0, last = 0, running = false, swing = 0, pull = 0, pace = 0;
let wet = page.classList.contains('raining'), open = wet ? 1 : 0, huddle = open; // the umbrella, and how close together they are
const measure = () => {
  width = innerWidth; height = innerHeight;
  tall = parseFloat(getComputedStyle(dog.el).height);
  const sign = $('next').getBoundingClientRect(), group = tall * 2.62;
  from = Math.max(width - sign.right, 0) + sign.width + group + 6;
  to = Math.max(sign.left - tall * .34, from);
  // The road only ever goes forward, and it starts clear of the signs. A phone has room for one spot, so there the world goes by instead.
  from = width < 600 ? to : Math.min(width < 821 ? from + 60 : Math.max(from, width * .36), to);
};
// At the end they all look at the moon, wherever on the screen it is. If that is back the way they came, the two behind
// run on past, everyone turns round, and the umbrella leans the other way, so that nothing is between them and it.
const moon = document.querySelector('#sky > .moon canvas');
let about = 1, lean = 1;
const face = () => {
  if (!page.classList.contains('put-out')) { about = 1; return; }
  const { left, width: wide } = moon.getBoundingClientRect();
  about = left + wide / 2 < target() - tall * .8 ? -1 : 1;
};
// Where the lantern stands. The last stop leaves room for all three beside it.
const target = () => page.classList.contains('put-out') && width > 820 ? Math.min(to, width - tall * 2.3) : from + (to - from) * Math.min(1, Math.max(0, (spot() - 1) / (END - 1)));
const travelled = () => (main.at + (isInside() ? rooms.at : 0)) * tall * 2.6; // the ground goes by as you swipe
// A body at a run is longer than one sitting, so going forward they hang back a little.
const after = (p, near = huddle) => (p.behind + (p.close - p.behind) * near + (you.turn > 0 ? .24 * Math.min(1, you.pace / 2) : 0)) * tall;

const show = (p) => {
  let f;
  if (Math.abs(p.turn) < 1) f = TURN + Math.min(7, Math.floor((1 - Math.abs(p.turn)) * 8));
  else if (p.settle <= 0) f = p.runs ? RUN + Math.floor(p.step * 16) % 16 : Math.floor(p.step * WALK) % WALK;
  else if (p.settle < SETTLED) f = SETTLE - 1 + Math.ceil(p.settle);
  else if (p.up > 0 && p.ready) f = p.up >= UP ? LOOK + 4 + [0, 1, 2, 3, 2, 1][Math.floor(p.rest / 4) % 6] : LOOK - 1 + Math.ceil(p.up);
  else if (p.act) f = p.act.frames[p.act.at];
  else {
    f = p.rest % 24;
    if (!p.blinks && f > 15 && f < 19) f = f < 18 ? 15 : 19;
    if (!p.twitches && f > 7 && f < 11) f = f < 10 ? 7 : 11;
    f += REST;
  }
  if (f === p.frame) return;
  const later = f >= LOOK, was = p.frame >= LOOK, sheet = later ? p.more : p.first, n = later ? f - LOOK : f;
  if (later !== was || p.frame < 0) { p.first.style.visibility = later ? 'hidden' : 'visible'; p.more.style.visibility = later ? 'visible' : 'hidden'; }
  p.frame = f;
  sheet.style.backgroundPosition = `${(n % 8) / 7 * 100}% ${Math.floor(n / 8) / (later ? 4 : 9) * 100}%`;
};
// One moment in the life of a walker. True while there is still something to do.
const live = (p, own, passed, left, dt) => {
  const moved = own + passed, going = Math.abs(moved) > .12, sky = page.classList.contains('put-out'); // at the end they all look up
  p.pace += (Math.abs(moved) / tall / dt - p.pace) * Math.min(1, dt * 12);
  if (going) {
    p.still = 0; p.act = null;
    // They face the way you are heading, and turn round to walk back. A last small shuffle isn't worth turning for.
    if (Math.abs(passed) > .4) p.face = Math.sign(passed); else if (Math.abs(left) > tall * .26) p.face = Math.sign(left);
    const most = p.stride * p.rate; // faster than they can walk, they run
    p.runs = p.pace > most * (p.runs ? .85 : 1.2);
    if (p.settle > 0) p.settle = Math.max(0, p.settle - dt * 50);
    else p.step = (p.step + Math.min(Math.abs(moved) / tall / (p.runs ? p.leap : p.stride), dt * (p.runs ? p.quick : p.rate))) % 1;
  } else if ((p.still += dt) > .06) {
    p.runs = false;
    if (p.settle <= 0 && p.step > .06 && p.step < .96) p.step = Math.min(.98, p.step + dt * 2.2); // finish the step first
    else { p.step = 0; p.face = about; p.settle = Math.min(SETTLED, p.settle + dt * 24); }
  }
  p.up = Math.min(UP, Math.max(0, p.up + (sky && p.settle >= SETTLED && !p.act ? dt : -dt) * 9));
  p.turn += Math.min(dt * 6, Math.max(-dt * 6, p.face - p.turn));
  show(p);
  return going || p.settle < SETTLED || p.turn !== p.face || (sky ? p.up < UP && !p.act : p.up > 0);
};
// Gathers speed and loses it again, instead of starting and stopping dead.
// "along" is the pace of the one they keep up with, so they neither fall behind nor get walked into.
const move = (p, gap, most, dt, along = 0) => {
  let want = Math.min(most, Math.max(-most, along + gap / tall * p.slow));
  if (want * along < 0 && Math.abs(along) > .2) want = 0; // wait for them, don't back off
  const push = 17 * dt;
  p.v += Math.min(push, Math.max(-push, want - p.v));
  let by = p.v * tall * dt;
  if (Math.abs(gap) < .5 && Math.abs(p.v) < .3) { by = gap; p.v = 0; }
  p.x += by;
  return by;
};
// How far round the person is in a picture, and so where their hands are: the same sums as in tools/pets.c.
const UNIT = 1.0667, YAW = .6, smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const yawOf = (f) => {
  const k = (f - HABIT + .5) / 24;
  return f >= TURN && f < LOOK ? YAW + .46 * (f - TURN + 1) / 8 : f >= HABIT && f < CALL ? YAW + .4 * smooth(0, .32, k) * smooth(1, .68, k) : YAW;
};
const across = (x, z, yaw) => (x * Math.cos(yaw) - z * Math.sin(yaw)) * UNIT; // from the middle of them, in heights of the dog
const HAND = across(.335, .185, YAW), LEAN = -17, WIDE = 1.344 * UNIT, EDGE = .65, DOME = .40;
const beside = (p, near) => about > 0 ? you.x - after(p, near) : you.x + after(p, near) - 2 * HAND * tall;
const place = () => {
  for (const p of pets) p.el.style.transform = `translateX(${p.x.toFixed(1)}px)`, p.fig.style.scale = p.turn < 0 ? '-1 1' : '1 1';
  const deck = isInside() ? rooms : main, between = Math.abs(deck.at - Math.round(deck.at)) * 2, at = spot();
  const side = you.turn < 0 ? -1 : 1, yaw = yawOf(you.frame), hand = across(.335, .185, yaw), lamp = you.x, middle = lamp - HAND * tall, light = middle + side * hand * tall; // it changes sides when they turn
  const beat = 4 * Math.PI * you.step, stepping = you.settle <= 0, bounce = you.runs ? .034 : .021;
  const rise = stepping ? bounce * .8 * UNIT * tall * Math.cos(beat - (you.runs ? 2.9 : 1.7)) : 0;
  body.style.scale = `${side} 1`;
  you.el.style.transform = `translateX(${lamp.toFixed(1)}px)`;
  lantern.style.transform = `translate(${((hand - HAND) * tall).toFixed(1)}px, ${rise.toFixed(1)}px) rotate(${(side * swing).toFixed(2)}deg)`;
  // The umbrella goes wherever the other hand does. It always leans back over the two behind.
  if (open > 0) {
    const chest = stepping ? (you.runs ? .070 : .022) : .005, bob = stepping ? -bounce * Math.cos(beat - (you.runs ? 2.26 : 1)) : 0;
    const x = middle + side * across(chest + .035, -.205, yaw) * tall, y = (.965 + bob) * UNIT * tall, tip = LEAN * open * lean + swing * .22, frame = Math.round(open * 9);
    umbrella.style.transform = `translate(${x.toFixed(1)}px, ${(-y).toFixed(1)}px) rotate(${tip.toFixed(2)}deg)`;
    umbrella.style.backgroundPosition = `${(frame % 8) / 7 * 100}% ${frame > 7 ? 100 : 0}%`;
    const r = tip * Math.PI / 180, big = smooth(.25, 1, open);
    roof.x = x + Math.sin(r) * EDGE * UNIT * tall; roof.y = height - 6 - y - Math.cos(r) * EDGE * UNIT * tall;
    roof.half = WIDE * tall * Math.cos(r) * big; roof.slope = Math.tan(r); roof.dome = DOME * UNIT * tall;
  } else roof.half = 0;
  // Between two stops the light is only a flame.
  const size = 1 - .62 * Math.sin(Math.min(1, between) * Math.PI / 2), out = Math.min(1, Math.max(0, (at - END + .7) / .5));
  glow.style.transform = `translateX(${light.toFixed(1)}px) scale(${size.toFixed(3)})`;
  glow.style.opacity = ((.55 + .45 * Math.min(1, at)) * (1 - out)).toFixed(3);
};

// Which coat: the hand up under the umbrella, or the umbrella rolled up under the arm. The second is fetched the first time the rain is stopped.
let dry = false;
const dress = (now) => {
  if (now === dry || (now && !you.dry)) return;
  dry = now;
  company.classList.toggle('dry', dry);
  you.frame = -1;
  [you.first, you.more] = dry ? you.dry : you.wet;
  for (const sheet of [...you.wet, ...spare]) sheet.style.visibility = 'hidden';
  show(you);
};
const shelter = (dt) => {
  if (wet && dry) dress(false);
  open = Math.min(1, Math.max(0, open + (wet ? dt : -dt) * 2.4));
  lean += (about - lean) * Math.min(1, dt * 4);
  if (Math.abs(about - lean) < .004) lean = about;
  huddle += ((wet ? 1 : 0) - huddle) * Math.min(1, dt * 5);
  if (Math.abs(huddle - (wet ? 1 : 0)) < .004) huddle = wet ? 1 : 0;
  if (!wet && open === 0) dress(true);
  umbrella.classList.toggle('gone', open === 0 && dry);
  return lean !== about || (wet ? open < 1 || huddle < 1 : open > 0 || huddle > 0);
};

const tick = (now) => {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
  face();
  const goal = target(), went = travelled(), passed = went - ground; ground = went;
  const far = Math.abs(goal - you.x) / tall, by = move(you, goal - you.x, far > 5 ? 4 : 2.9, dt);
  let busy = Math.abs(goal - you.x) > .4 || Math.abs(passed) > .1;
  if (shelter(dt)) busy = true;
  if (live(you, by, passed, goal - you.x, dt)) busy = true;
  // The lantern hangs like a real one: speeding up or stopping sets it swinging, and so does every step.
  const speed = Math.max(-5, Math.min(5, (by + passed) / tall / dt)), kick = (speed - pace) * 26 + (you.settle <= 0 ? 130 * Math.sin(2 * Math.PI * you.step) * dt : 0); pace = speed;
  pull += kick - (swing * 62 + pull * 2.6) * dt; swing = Math.max(-26, Math.min(26, swing + pull * dt));
  if (Math.abs(swing) > .25 || Math.abs(pull) > 2) busy = true;
  for (const p of pets) {
    const gap = beside(p) - p.x;
    if (live(p, move(p, gap, 4.6, dt, you.v), passed, beside(p, wet ? 1 : 0) - p.x, dt)) busy = true;
  }
  place();
  if (busy) requestAnimationFrame(tick); else running = false;
};
const wake = () => {
  page.classList.toggle('put-out', spot() > END - .4);
  if (page.classList.contains('intro')) return;
  if (calm.matches) { // no moving about: they are simply there
    open = huddle = wet ? 1 : 0; dress(!wet); umbrella.classList.toggle('gone', !wet);
    face(); lean = about; you.x = target();
    for (const p of pets) p.x = beside(p);
    for (const p of all) { Object.assign(p, { settle: SETTLED, act: null, turn: about, face: about, up: page.classList.contains('put-out') ? UP : 0 }); show(p); }
    ground = travelled(); place();
    return;
  }
  if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); }
};

// What they do besides standing there. Each is a row of pictures, and how many beats each picture lasts.
const run = (from, n) => Array.from({ length: n }, (_, i) => from + i);
const habit = (every) => ({ frames: run(HABIT, 24), every, at: 0, beat: 0 }); // a hat tipped or a nod, a paw washed, a head tilted
const glance = () => { const back = run(CALL, 8); return { frames: [...back, ...Array(14).fill(CALL + 7), ...back.toReversed()], every: 1, at: 0, beat: 0 }; }; // are they still there?
const act = (p, what) => { if (p.ready && p.settle >= SETTLED && !calm.matches) { p.act = what; show(p); if (p === you) place(); } };
// At rest they breathe, blink and move their tails, each at a pace of its own: the dog pants, the cat takes its time, a person takes longer.
let beat = 0;
setInterval(() => {
  if (calm.matches || document.hidden || page.classList.contains('intro')) return;
  beat++;
  for (const p of all) {
    if (p.act) { if (++p.act.beat % p.act.every) continue; if (++p.act.at >= p.act.frames.length) p.act = null; }
    else if (beat % p.every) continue;
    else if (++p.rest % 24 === 0) {
      p.blinks = Math.random() < .6; p.twitches = Math.random() < .4;
      if (p.ready && p.up <= 0 && p.settle >= SETTLED && Math.random() < (p === dog ? .07 : .16)) p.act = p === you ? (Math.random() < .5 ? glance() : habit(1)) : habit(2);
    }
    if (p.settle >= SETTLED) { show(p); if (p === you && p.act && !running) place(); }
  }
  if (page.classList.contains('put-out') && !running && all.some((p) => p.ready && !p.act && p.up < UP)) wake();
}, 60);

const greet = (p, button, then) => button.addEventListener('click', () => {
  p.el.classList.remove('hop'); void p.el.offsetWidth; p.el.classList.add('hop');
  then();
});
greet(you, $('hello'), () => act(you, habit(1)));
greet(cat, cat.el, () => { meow(); act(cat, { frames: [...run(CALL, 8), REST, REST, ...run(HABIT, 24)], every: 2, at: 0, beat: 0 }); });
greet(dog, dog.el, () => { bark(); act(dog, { frames: [REST, ...run(CALL, 8), ...run(CALL, 8), REST, REST, ...run(HABIT, 24).flatMap((f) => [f, f])], every: 1, at: 0, beat: 0 }); });
cat.el.addEventListener('pointerenter', readyMeow);
dog.el.addEventListener('pointerenter', readyBark);

// Pictures that can wait. Resolves once they can be shown without a flash.
const fetched = (sheet) => {
  const urls = [...getComputedStyle(sheet).backgroundImage.matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1]);
  return urls.reduce((tried, url) => tried.catch(() => { const i = new Image(); i.src = url; return i.decode(); }), Promise.reject(new Error('none yet')));
};
you.wet = [you.first, you.more];
const spare = [...document.querySelectorAll('#you .spare')];
let asked = false;
const fetchDry = () => {
  if (asked) return;
  asked = true;
  company.classList.add('both');
  Promise.all(spare.map(fetched)).catch(() => {}).then(() => { you.dry = spare; if (!wet) wake(); });
};
const later = () => { company.classList.add('later'); for (const p of all) fetched(p.more).then(() => { p.ready = true; }, () => {}); };
const soon = window.requestIdleCallback ?? ((then) => setTimeout(then, 200));
if (document.readyState === 'complete') soon(later); else addEventListener('load', () => soon(later));
$('rainBtn').addEventListener('pointerenter', fetchDry);
addEventListener('themechange', () => { for (const p of all) p.frame = -1, show(p); });

for (const name of ['deck', 'project']) addEventListener(name, wake);
addEventListener('weather', () => dark.style.setProperty('--away', $('sky').style.getPropertyValue('--away')));
addEventListener('resize', () => { measure(); wake(); });
// When the opening ends they come running in out of the dark, and again each time it is played. And the rain may stop, or start.
let hidden = page.classList.contains('intro');
new MutationObserver(() => {
  const now = page.classList.contains('intro'), rains = page.classList.contains('raining');
  if (rains !== wet) { wet = rains; if (!wet) fetchDry(); wake(); }
  if (now !== hidden) { hidden = now; if (!now) { you.x = -tall; pets.forEach((p, i) => { p.x = -tall * (2 + i * .8); }); for (const p of all) p.v = 0; wake(); } }
}).observe(page, { attributeFilter: ['class'] });
measure();
you.x = target();
dark.style.setProperty('--away', $('sky').style.getPropertyValue('--away'));
if (page.classList.contains('open')) pets.forEach((p) => { p.x = beside(p); });
ground = travelled();
all.forEach(show);
wake();
