// Draws the moon in its real phase. Average lunar month, counted from the
// new moon of 6 January 2000, 18:14 UTC. Good to within about a day.
const MONTH = 29.530588853;
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
const ageNow = () => ((((Date.now() - NEW_MOON) / 864e5) % MONTH) + MONTH) % MONTH;

const PHASES = ['new moon', 'waxing crescent', 'first quarter', 'waxing gibbous', 'full moon', 'waning gibbous', 'last quarter', 'waning crescent'];
// New, full and the quarters are moments, so they only get about a day either side.
const phaseName = (age) => {
  const quarter = (age / MONTH) * 4, nearest = Math.round(quarter);
  return Math.abs(quarter - nearest) < 0.14 ? PHASES[(nearest % 4) * 2] : PHASES[Math.floor(quarter) * 2 + 1];
};

const $ = (id) => document.getElementById(id);
const canvas = $('moon'), ctx = canvas.getContext('2d');
// Only as many pixels as this screen can use.
const N = Math.round(Math.min(520, Math.max(300, canvas.clientWidth * Math.min(devicePixelRatio || 1, 2))));
const R = N / 2 - 1;
canvas.width = canvas.height = N;

const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const hash = (x, y, z) => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const ease = (t) => t * t * (3 - 2 * t);
const noise = (x, y, z) => {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  const u = ease(x - X), v = ease(y - Y), w = ease(z - Z);
  const layer = (c) => mix(
    mix(hash(X, Y, c), hash(X + 1, Y, c), u),
    mix(hash(X, Y + 1, c), hash(X + 1, Y + 1, c), u), v);
  return mix(layer(Z), layer(Z + 1), w);
};

// Dark seas, roughly where the real ones are: x, y (up), radius, depth
const SEAS = [[-.30, .52, .30, .9], [.27, .45, .19, .9], [.46, .17, .23, 1], [.80, .29, .10, 1],
  [-.68, .18, .30, .75], [-.60, -.12, .24, .7], [-.22, -.34, .20, .7], [-.56, -.38, .13, .85],
  [.73, -.08, .16, .75], [.52, -.25, .11, .75], [.02, .20, .13, .5], [0, .80, .16, .35]];

// Height and brightness of the surface: worked out once, then only relit.
const height = new Float32Array(N * N), albedo = new Float32Array(N * N);

const buildSurface = () => {
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i - N / 2) / R, y = -(j - N / 2) / R, r2 = x * x + y * y;
    if (r2 > 1.02) continue;
    const z = Math.sqrt(Math.max(0, 1 - r2)), k = j * N + i;
    const at = (f) => noise(x * f + 99, y * f + 99, z * f + 99);
    const n = at(3) * .5 + at(8) * .3 + at(22) * .2, fine = at(55);
    let sea = 0;
    for (const [sx, sy, sr, depth] of SEAS)
      sea = Math.max(sea, depth * (1 - step(sr * .72, sr * 1.18, Math.hypot(x - sx, y - sy) + (n - .5) * .26)));
    albedo[k] = .82 + (n - .5) * .24 + (fine - .5) * .08 - sea * .37;
    height[k] = n * .035 + fine * .003 * (1 - sea * .7);
  }
  // Craters: a seeded scatter, plus Tycho, Copernicus and Kepler
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const craters = [[-.13, -.68, .045], [-.34, .16, .04], [-.61, .13, .025]];
  for (let i = 0; i < 130; i++) {
    const a = random() * 6.283, d = Math.sqrt(random()) * .97;
    craters.push([Math.cos(a) * d, Math.sin(a) * d, .008 + random() ** 5 * .055]);
  }
  for (const [cx, cy, cr] of craters) {
    const i0 = N / 2 + cx * R, j0 = N / 2 - cy * R, reach = cr * R * 1.6;
    const len = Math.hypot(cx, cy) || 1, ux = cx / len, uy = cy / len;
    const squash = Math.max(.25, Math.sqrt(Math.max(0, 1 - len * len)));
    for (let j = Math.max(0, (j0 - reach) | 0); j < Math.min(N, j0 + reach); j++)
      for (let i = Math.max(0, (i0 - reach) | 0); i < Math.min(N, i0 + reach); i++) {
        const dx = (i - i0) / R, dy = -(j - j0) / R;
        const d = Math.hypot((dx * ux + dy * uy) / squash, dy * ux - dx * uy) / cr;
        if (d > 1.6) continue;
        const rim = Math.exp(-(((d - 1) * 5) ** 2)), bowl = d < 1 ? 1 - d * d : 0;
        height[j * N + i] += cr * (rim * .16 - bowl * .22);
        albedo[j * N + i] += rim * .05 - bowl * .04;
      }
  }
};

const drawGrid = (angle) => {
  const line = (point, color, w) => {
    ctx.beginPath();
    for (let t = -90; t <= 90; t += 3) {
      const [x, y] = point((t * Math.PI) / 180);
      ctx.lineTo(N / 2 + x * R, N / 2 - y * R);
    }
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke();
  };
  for (let d = -75; d <= 75; d += 15) {
    const q = (d * Math.PI) / 180;
    line((t) => [Math.sin(q) * Math.cos(t), Math.sin(t)], '#c9d8d580', 1);
    line((t) => [Math.sin(t) * Math.cos(q), Math.sin(q)], '#c9d8d580', 1);
  }
  const side = angle < Math.PI ? 1 : -1; // the edge between day and night
  line((t) => [side * Math.cos(angle) * Math.cos(t), Math.sin(t)], '#f2dc9a', N / 130);
};

const draw = (age, underneath) => {
  const start = performance.now();
  const angle = (age / MONTH) * 2 * Math.PI, sunX = Math.sin(angle), sunZ = -Math.cos(angle);
  const image = ctx.createImageData(N, N), px = image.data;
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
    const x = (i - N / 2) / R, y = (j - N / 2) / R, r = Math.sqrt(x * x + y * y);
    if (r > 1) continue;
    const k = j * N + i, o = k * 4;
    const slope = (height[k + 1] - height[k - 1]) * R * .22;
    const facing = x * sunX + Math.sqrt(1 - r * r) * sunZ;
    const light = step(-.03, .42, facing - slope * sunX) * step(-.08, .12, facing);
    const v = albedo[k] * (.035 + light * .98) * (underneath ? .42 : 1);
    px[o] = v * 252; px[o + 1] = v * 249; px[o + 2] = v * 232 + 7;
    px[o + 3] = 255 * Math.min(1, ((1 - r) * R) / 1.5);
  }
  ctx.putImageData(image, 0, 0);
  if (underneath) drawGrid(angle);

  const lit = Math.round((1 - Math.cos(angle)) * 50);
  $('hAge').textContent = age.toFixed(1);
  $('hAngle').textContent = `${Math.round((angle * 180) / Math.PI)}°`;
  $('hLit').textContent = `${lit}%`;
  $('hTime').textContent = `${Math.max(1, Math.round(performance.now() - start))} ms`;
  return lit;
};

let age = ageNow(), underneath = false, tonight = true, queued = false;

const paint = () => {
  queued = false;
  const lit = draw(age, underneath), name = phaseName(age);
  const text = `${tonight ? 'Tonight’s moon' : 'The moon'}: ${name}, about ${lit}% lit`;
  $('moonText').textContent = text;
  canvas.setAttribute('aria-label', text);
  $('tonight').disabled = tonight;
};
const repaint = () => { if (!queued) { queued = true; requestAnimationFrame(paint); } };

$('hoodBtn').addEventListener('click', () => {
  underneath = !underneath;
  $('hood').hidden = !underneath;
  $('hoodBtn').setAttribute('aria-expanded', underneath);
  $('hoodBtn').textContent = underneath ? 'Cover it back up' : 'Look underneath';
  repaint();
});
$('age').addEventListener('input', (e) => { age = +e.target.value; tonight = false; repaint(); });
$('tonight').addEventListener('click', () => { age = ageNow(); tonight = true; $('age').value = age; repaint(); });

$('age').value = age;
buildSurface();
paint();
