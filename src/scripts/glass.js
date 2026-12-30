// Rain on the window of the room. Drops land on the glass, join up, and once one is heavy enough it runs,
// taking others with it and leaving a trail. Behind them, fine rain falls outside. When it stops, the glass dries.
// Drawn small, about 30 times a second, and only while the room is on screen.
const canvas = document.getElementById('glass'), ctx = canvas.getContext('2d');
const page = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const W = 278, H = 244, MOST = 130; // the window, in the units of the room's drawing
const rand = (a, b) => a + Math.random() * (b - a);

let beads = [], runs = [], visible = false, frame = 0, last = 0, due = 0;
const far = Array.from({ length: 46 }, () => ({ x: rand(0, W + 20), y: rand(-20, H), near: Math.random() }));

// A drop is a tiny lens: the world upside down, so dark above and bright below, with one spark from the lamp.
const lens = document.createElement('canvas');
lens.width = lens.height = 48;
{
  const c = lens.getContext('2d');
  c.beginPath(); c.arc(24, 24, 22, 0, 7); c.clip();
  const body = c.createLinearGradient(0, 2, 0, 46);
  body.addColorStop(0, '#1a2436b0'); body.addColorStop(.45, '#5c6f8f60'); body.addColorStop(.8, '#c9d8efb0'); body.addColorStop(1, '#f4f8ffd8');
  c.fillStyle = body; c.fillRect(0, 0, 48, 48);
  const rim = c.createRadialGradient(24, 22, 13, 24, 24, 22);
  rim.addColorStop(0, '#0000'); rim.addColorStop(1, '#0a101c70');
  c.fillStyle = rim; c.fillRect(0, 0, 48, 48);
  c.fillStyle = '#fff'; c.beginPath(); c.ellipse(16, 14, 4.500, 3, -.6, 0, 7); c.fill();
}
const drop = (x, y, r, tall = 1.12) => ctx.drawImage(lens, x - r, y - r * tall, r * 2, r * 2 * tall);

const land = (x, y, r) => {
  const near = beads.find((b) => Math.hypot(b.x - x, b.y - y) < b.r + r * .7);
  if (!near) { if (beads.length < MOST) beads.push({ x, y, r }); return; }
  near.r = Math.cbrt(near.r ** 3 + r ** 3);
  if (near.r > 3) { beads.splice(beads.indexOf(near), 1); runs.push({ ...near, v: 6, want: rand(30, 110), next: 0, tail: near.y }); }
};

const step = (dt, wet) => {
  due += wet ? dt * 26 : 0;
  while (due > 1) { due--; land(rand(4, W - 4), rand(2, H - 4), rand(.7, 1.300) + Math.random() ** 4 * 2.400); }
  for (const b of beads) b.r -= dt * (wet ? .012 : .16);
  // Every second or so a big one can't hold on any longer.
  if (wet && runs.length < 4 && Math.random() < dt * .9) {
    const big = beads.reduce((a, b) => (b.r > a.r && b.y < H * .6 ? b : a), { r: 1.800 });
    if (big.x) { beads.splice(beads.indexOf(big), 1); runs.push({ ...big, r: Math.max(big.r, 2.500), v: 4, want: rand(30, 110), next: 0, tail: big.y }); }
  }
  beads = beads.filter((b) => b.r > .45);
  for (const r of runs) {
    if (Math.random() < dt * 2.200) r.want = Math.random() < .3 ? 5 : rand(35, 150); // it sticks, then lets go
    r.v += (r.want - r.v) * Math.min(1, dt * 5);
    const fall = r.v * dt;
    r.y += fall;
    r.x += rand(-1, 1) * Math.min(.5, fall * .3);
    r.tail += (r.y - r.tail) * Math.min(1, dt * 2.500);
    if ((r.next -= fall) < 0) { r.next = rand(5, 13); beads.push({ x: r.x + rand(-.5, .5), y: r.y - r.r * 2, r: rand(.55, 1) }); r.r *= .985; }
    beads = beads.filter((b) => {
      const met = Math.abs(b.x - r.x) < b.r + r.r && b.y > r.y - r.r && b.y < r.y + r.r + b.r;
      if (met) r.r = Math.min(4.800, Math.cbrt(r.r ** 3 + b.r ** 3));
      return !met;
    });
  }
  runs = runs.filter((r) => r.y < H + 8);
};

const draw = (dt, wet) => {
  const k = canvas.width / W;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (wet) {
    ctx.strokeStyle = page.dataset.theme === 'light' ? '#dbe4f3' : '#aebfdd';
    for (const layer of [0, 1]) {
      ctx.globalAlpha = layer ? .34 : .2;
      ctx.lineWidth = layer ? .8 : .5;
      ctx.beginPath();
      for (const f of far) {
        if ((f.near > .6) !== !!layer) continue;
        const speed = 260 + f.near * 260, long = 7 + f.near * 9;
        f.y += speed * dt; f.x -= speed * .07 * dt;
        if (f.y > H + 16) { f.y = rand(-30, -4); f.x = rand(0, W + 20); }
        ctx.moveTo(f.x, f.y); ctx.lineTo(f.x + long * .07, f.y - long);
      }
      ctx.stroke();
    }
  }
  // The wet track behind each runner.
  for (const r of runs) {
    const track = ctx.createLinearGradient(0, r.tail - 14, 0, r.y);
    track.addColorStop(0, '#cfdcf200'); track.addColorStop(1, '#cfdcf248');
    ctx.globalAlpha = 1; ctx.fillStyle = track;
    ctx.fillRect(r.x - r.r * .55, r.tail - 14, r.r * 1.100, Math.max(0, r.y - r.tail + 14));
  }
  ctx.globalAlpha = .92;
  for (const b of beads) drop(b.x, b.y, b.r);
  for (const r of runs) drop(r.x, r.y, r.r, 1.15 + Math.min(.6, r.v / 180));
};

const tick = (now) => {
  frame = 0;
  const wet = page.classList.contains('raining');
  if (!visible || document.hidden || (!wet && !beads.length && !runs.length)) { if (!beads.length) ctx.clearRect(0, 0, W, H); return; }
  frame = requestAnimationFrame(tick);
  if (now - last < 30) return;
  const dt = Math.min(60, now - last) / 1000;
  last = now;
  step(dt, wet);
  draw(dt, wet);
};
const still = () => { const wet = page.classList.contains('raining'); if (!wet) beads = []; draw(0, false); };
const wake = () => { if (calm.matches) still(); else if (visible && !frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };

const size = () => {
  const wide = Math.round(canvas.clientWidth * Math.min(devicePixelRatio || 1, 2));
  if (!wide || canvas.width === wide) return;
  canvas.width = wide;
  canvas.height = Math.round((wide * H) / W);
};
new IntersectionObserver(([e]) => {
  visible = e.isIntersecting;
  if (!visible) return;
  size();
  // The rain was here before you looked.
  if (!beads.length && page.classList.contains('raining')) for (let i = 0; i < 95; i++) land(rand(4, W - 4), rand(2, H - 4), rand(.7, 1.300) + Math.random() ** 3 * 2.200);
  wake();
}).observe(canvas);
new MutationObserver(wake).observe(page, { attributeFilter: ['class'] });
document.addEventListener('visibilitychange', wake);
addEventListener('resize', () => { size(); wake(); });
