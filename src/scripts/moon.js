import { journey } from './weather.js';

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

const sky = document.getElementById('sky');
const $ = (id) => document.getElementById(id);
const canvas = $('moon'), ctx = canvas.getContext('2d');
// Only as many pixels as this screen can use.
const N = Math.round(Math.min(matchMedia('(pointer: coarse)').matches ? 420 : 520, Math.max(300, canvas.clientWidth * Math.min(devicePixelRatio || 1, 2))));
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

// `fresh` craters are brighter at the rim and darker inside, so new hits are easy to see.
const addCrater = (cx, cy, cr, fresh = 1) => {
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
      albedo[j * N + i] += (rim * .05 - bowl * .04) * fresh;
    }
};

// Built in short slices, so a slow phone stays responsive while it happens.
const buildSurface = async () => {
  let slice = performance.now();
  for (let j = 0; j < N; j++) {
    if (performance.now() - slice > 10) {
      await new Promise((r) => setTimeout(r));
      slice = performance.now();
    }
    for (let i = 0; i < N; i++) {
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
  }
  // Craters: a seeded scatter, plus Tycho, Copernicus and Kepler
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const craters = [[-.13, -.68, .045], [-.34, .16, .04], [-.61, .13, .025]];
  for (let i = 0; i < 130; i++) {
    const a = random() * 6.283, d = Math.sqrt(random()) * .97;
    craters.push([Math.cos(a) * d, Math.sin(a) * d, .008 + random() ** 5 * .055]);
  }
  craters.forEach((c) => addCrater(...c));
};

// The moon rocks slowly, as the real one does. `turn` is [sideways, up and down] in radians.
const toSurface = ([x, y, z], [a, b]) => {
  const x1 = x * Math.cos(a) + z * Math.sin(a), z1 = z * Math.cos(a) - x * Math.sin(a);
  return [x1, y * Math.cos(b) + z1 * Math.sin(b)];
};
const toScreen = ([x, y, z], [a, b]) => {
  const z1 = z * Math.cos(b) + y * Math.sin(b);
  return [x * Math.cos(a) - z1 * Math.sin(a), y * Math.cos(b) - z * Math.sin(b)];
};

const drawGrid = (angle, turn) => {
  const css = getComputedStyle(canvas), grid = css.getPropertyValue('--grid'), edge = css.getPropertyValue('--accent');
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
    line((t) => toScreen([Math.sin(q) * Math.cos(t), Math.sin(t), Math.cos(q) * Math.cos(t)], turn), grid, 1);
    line((t) => toScreen([Math.sin(t) * Math.cos(q), Math.sin(q), Math.cos(t) * Math.cos(q)], turn), grid, 1);
  }
  const side = angle < Math.PI ? 1 : -1; // the edge between day and night
  line((t) => [side * Math.cos(angle) * Math.cos(t), Math.sin(t)], edge, N / 130);
};

// The same lighting as `shadeSlowly` below, done by the graphics chip so the moon can keep moving.
const SHADER = `precision highp float;
uniform sampler2D surface; uniform vec2 sun, turn; uniform float size, dim, day;
void main() {
  float R = size / 2. - 1.;
  vec2 p = (gl_FragCoord.xy - size / 2.) / R;
  float r = length(p);
  if (r > 1.) { gl_FragColor = vec4(0.); return; }
  float z = sqrt(1. - r * r);
  vec2 c = cos(turn), s = sin(turn);
  float z1 = z * c.x - p.x * s.x;
  vec2 q = vec2(p.x * c.x + z * s.x, p.y * c.y + z1 * s.y);
  q *= min(1., .985 / max(length(q), .001));
  vec4 t = texture2D(surface, vec2(.5 + q.x * R / size, .5 - q.y * R / size));
  float facing = p.x * sun.x + z * sun.y;
  float light = smoothstep(-.03, .42, facing - (t.g - .5) * sun.x) * smoothstep(-.08, .12, facing);
  float v = t.r * 1.25 * (.035 + light * .98) * dim, edge = min(1., (1. - r) * R / 1.5);
  float a = day > .5 ? clamp(v * 1.08 - .02, 0., 1.) * edge : edge;
  vec3 color = day > .5 ? vec3(1., .988, .953) : min(vec3(1.), v * vec3(.988, .976, .91) + vec3(0., 0., .027));
  gl_FragColor = vec4(color * a, a);
}`;
let chip = null;
const setUpChip = () => {
  const screen = document.createElement('canvas');
  screen.width = screen.height = N;
  const gl = screen.getContext('webgl', { antialias: false, depth: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, 'attribute vec2 at; void main() { gl_Position = vec4(at, 0., 1.); }'], [gl.FRAGMENT_SHADER, SHADER]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, 'at');
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [name, value] of [['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE'], ['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR']])
    gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${name}`], gl[value]);
  const [sun, turnAt, size, dim, day] = ['sun', 'turn', 'size', 'dim', 'day'].map((name) => gl.getUniformLocation(program, name));
  gl.uniform1f(size, N);
  screen.addEventListener('webglcontextlost', () => { chip = null; growing = 0; repaint(); });
  return {
    // Brightness and slope of every point; sent again only when there is a new crater.
    load() {
      const data = new Uint8Array(N * N * 4);
      for (let k = 1; k < N * N - 1; k++) {
        data[k * 4] = Math.min(255, Math.max(0, albedo[k] * 204));
        data[k * 4 + 1] = Math.min(255, Math.max(0, ((height[k + 1] - height[k - 1]) * R * .22 + .5) * 255));
        data[k * 4 + 3] = 255;
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    },
    shade(angle, underneath, isDay, turn) {
      gl.uniform2f(sun, Math.sin(angle), -Math.cos(angle));
      gl.uniform2f(turnAt, ...turn);
      gl.uniform1f(dim, underneath ? .42 : 1);
      gl.uniform1f(day, isDay ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      ctx.clearRect(0, 0, N, N);
      ctx.drawImage(screen, 0, 0);
    },
  };
};

// For devices without WebGL: the same picture, standing still.
const shadeSlowly = (angle, underneath, day) => {
  const sunX = Math.sin(angle), sunZ = -Math.cos(angle);
  const image = ctx.createImageData(N, N), px = image.data;
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
    const x = (i - N / 2) / R, y = (j - N / 2) / R, r = Math.sqrt(x * x + y * y);
    if (r > 1) continue;
    const k = j * N + i, o = k * 4;
    const slope = (height[k + 1] - height[k - 1]) * R * .22;
    const facing = x * sunX + Math.sqrt(1 - r * r) * sunZ;
    const light = step(-.03, .42, facing - slope * sunX) * step(-.08, .12, facing);
    const v = albedo[k] * (.035 + light * .98) * (underneath ? .42 : 1);
    if (day) {
      px[o] = 255; px[o + 1] = 252; px[o + 2] = 243;
      px[o + 3] = 255 * Math.min(1, v * 1.08 - .02) * Math.min(1, ((1 - r) * R) / 1.5);
      continue;
    }
    px[o] = v * 252; px[o + 1] = v * 249; px[o + 2] = v * 232 + 7;
    px[o + 3] = 255 * Math.min(1, ((1 - r) * R) / 1.5);
  }
  ctx.putImageData(image, 0, 0);
};

const draw = (age, underneath, turn) => {
  const angle = (age / MONTH) * 2 * Math.PI;
  // By day the unlit part is the same blue as the sky, so only the lit part is drawn. The opening is always at night.
  const page = document.documentElement;
  const day = page.dataset.theme === 'light' && !page.classList.contains('intro');
  if (chip) chip.shade(angle, underneath, day, turn);
  else shadeSlowly(angle, underneath, day);
  if (underneath) drawGrid(angle, turn);
};

const report = (age, ms) => {
  const angle = (age / MONTH) * 2 * Math.PI;
  const lit = Math.round((1 - Math.cos(angle)) * 50);
  $('hAge').textContent = age.toFixed(1);
  $('hAngle').textContent = `${Math.round((angle * 180) / Math.PI)}°`;
  $('hLit').textContent = `${lit}%`;
  $('hTime').textContent = `${Math.max(1, Math.round(ms))} ms`;
  return lit;
};

let note = '', noteTimer, hits = 0;
let age = ageNow(), underneath = false, tonight = true, queued = false, ready = false;
let shown = age, turn = [0, 0]; // what is on screen right now

// Tonight’s phase at the top of the page, and full by the bottom, whatever tonight looks like.
const waxed = () => age + (MONTH / 2 - age) * ease(journey());

const paint = () => {
  queued = false;
  const start = performance.now();
  if (!growing) shown = waxed();
  draw(shown, underneath, turn);
  const lit = report(age, performance.now() - start), name = phaseName(age);
  const text = `${tonight ? 'Tonight’s moon' : 'The moon'}: ${name}, ${lit}% lit`;
  $('moonText').textContent = note || text;
  canvas.setAttribute('aria-label', `${text}. Press to add a crater.`);
  $('tonight').disabled = tonight;
};

// It fills with light, from new to tonight's phase, and then keeps slowly turning.
// Thirty times a second is plenty while it grows, half that once it only turns, and it rests whenever it is off the screen.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const GROW = 4500;
let growing = 0, inView = false, loop = 0, last = 0, clock = 0;
const move = (now) => {
  loop = 0;
  if (!chip || !inView || sky.classList.contains('resting') || document.hidden || calm.matches) return;
  loop = requestAnimationFrame(move);
  if (now - last < (growing ? 30 : 64)) return;
  clock += Math.min(90, now - last);
  last = now;
  turn = [.2 * Math.sin(clock / 4200), .07 * Math.sin(clock / 6100)];
  if (clock >= GROW) growing = 0;
  shown = growing ? age * ease(clock / GROW) : waxed();
  draw(shown, underneath, turn);
};
const wake = () => { if (ready && !loop) loop = requestAnimationFrame(move); };
new IntersectionObserver(([e]) => { inView = e.isIntersecting; wake(); }).observe(canvas);
document.addEventListener('visibilitychange', wake);
calm.addEventListener('change', wake);

const repaint = () => { if (ready && !queued) { queued = true; requestAnimationFrame(paint); } };

$('hoodBtn').addEventListener('click', () => {
  underneath = !underneath;
  $('hood').hidden = !underneath;
  $('words').hidden = underneath;
  $('hoodBtn').setAttribute('aria-expanded', underneath);
  $('hoodBtn').textContent = underneath ? 'Cover it back up' : 'Look underneath';
  repaint();
});
// It belongs to the first screen: once you have left, the moon is covered again.
addEventListener('settled', () => { if (underneath && !document.documentElement.classList.contains('home')) $('hoodBtn').click(); });
$('age').addEventListener('input', (e) => { growing = 0; age = +e.target.value; tonight = false; repaint(); });
$('tonight').addEventListener('click', () => { age = ageNow(); tonight = true; $('age').value = age; repaint(); });

// Poke the moon and it keeps the mark until the page is reloaded.
const REMARKS = ['That crater is yours now.', 'Another one. The moon is keeping count.', 'The moon has asked you to stop.',
  'Astronomers are updating their maps.', 'Reload the page and it heals. It won’t forget, though.'];
const hit = (x, y) => {
  if (!ready || Math.hypot(x, y) > 0.97) return;
  addCrater(...toSurface([x, y, Math.sqrt(1 - x * x - y * y)], turn), 0.035 + Math.random() * 0.035, 6);
  chip?.load();
  const angle = (age / MONTH) * 2 * Math.PI;
  const dark = x * Math.sin(angle) - Math.sqrt(1 - x * x - y * y) * Math.cos(angle) < 0;
  note = dark ? 'You hit the dark side. Nobody saw that.' : REMARKS[Math.min(hits++, REMARKS.length - 1)];
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => { note = ''; repaint(); }, 4000);
  repaint();
};
canvas.addEventListener('click', (e) => {
  const box = canvas.getBoundingClientRect();
  hit(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2);
});
canvas.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  hit(Math.random() * 1.2 - 0.6, Math.random() * 1.2 - 0.6);
});

addEventListener('themechange', repaint);
// As you swipe it waxes, a few times a second; without a graphics chip, once you have stopped.
let nudge;
addEventListener('weather', () => {
  wake();
  if (!chip) clearTimeout(nudge); else if (nudge) return;
  if (!ready || growing || Math.abs(waxed() - shown) < .04) return;
  nudge = setTimeout(() => { nudge = undefined; repaint(); }, chip ? 60 : 260);
});

$('age').value = age;
buildSurface().then(() => {
  ready = true;
  chip = setUpChip();
  chip?.load();
  if (chip && !calm.matches) { growing = 1; shown = 0; }
  paint();
  wake();
  canvas.classList.add('ready');
});
