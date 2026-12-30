// Renders the place behind the site: mountains, forest, meadow and house, lit for midnight or for early evening.
//   cc -O3 -march=native -ffast-math -pthread tools/place.c -o place -lm
//   ./place land|cloud night|dusk WIDTH SAMPLES THREADS OUT        (see tools/render.sh)
// Rays are walked through a height map and a few distance fields. Nothing here runs in the browser.
#include <math.h>
#include <pthread.h>
#include <stdatomic.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "draw.h"

static float noised(float x, float y, float *dx, float *dy) {
  float X = floorf(x), Y = floorf(y), u = x - X, w = y - Y;
  int i = X, j = Y;
  float a = hash(i, j, 0), b = hash(i + 1, j, 0), c = hash(i, j + 1, 0), d = hash(i + 1, j + 1, 0);
  float su = u * u * u * (u * (u * 6 - 15) + 10), sw = w * w * w * (w * (w * 6 - 15) + 10);
  float du = 30 * u * u * (u * (u - 2) + 1), dw = 30 * w * w * (w * (w - 2) + 1), k = a - b - c + d;
  *dx = du * (b - a + k * sw); *dy = dw * (c - a + k * su);
  return a + (b - a) * su + (c - a) * sw + k * su * sw;
}
// Detail fades where the slope is already steep, which is roughly what water does to rock.
static float eroded(float x, float y, int n) {
  float s = 0, a = .5f, sx = 0, sy = 0;
  for (int i = 0; i < n; i++) {
    float dx, dy, h = noised(x, y, &dx, &dy);
    sx += dx; sy += dy;
    s += a * h / (1 + sx * sx + sy * sy);
    a *= .5f;
    float q = 1.6f * x - 1.2f * y; y = 1.2f * x + 1.6f * y; x = q;
  }
  return s;
}

// ---- the mountains: land is pushed up while rivers cut it down, until ridges and valleys appear
#define GX 1084
#define GZ 640
#define CELL 8.f
#define X0 (-GX * CELL / 2)
#define Z0 1750.f
static float *rock, *river; // height, and how much water passes through
static const float *sortBy;
static int byHeight(const void *a, const void *b) { float x = sortBy[*(const int *)a], y = sortBy[*(const int *)b]; return (x > y) - (x < y); }
static void carve(float *h, float *area, int w, int d, float cell, int years, float keep) {
  int n = w * d, *order = malloc(n * sizeof *order), *to = malloc(n * sizeof *to);
  float *far = malloc(n * sizeof *far), *lift = malloc(n * sizeof *lift);
  if (!order || !to || !far || !lift) exit(1);
  static const struct { float x, z, wide, tall; } peaks[] = {{-1010, 4500, 760, 1.f}, {-2350, 4700, 640, .62f}, {250, 5000, 620, .60f}, {1500, 4500, 700, .74f}, {2700, 5000, 700, .66f}, {-3500, 5000, 640, .55f}, {-100, 3300, 420, .16f}, {-2000, 3100, 520, .20f}, {1900, 3100, 480, .20f}};
  for (int k = 0; k < n; k++) {
    float x = X0 + (k % w) * cell, z = Z0 + (k / w) * cell, u = 0;
    float bx = x + 420 * (fbm(x / 700, 3, z / 700, 3) - .5f), bz = z + 420 * (fbm(x / 700, 9, z / 700, 3) - .5f);
    for (unsigned i = 0; i < sizeof peaks / sizeof *peaks; i++) { float a = (bx - peaks[i].x) / peaks[i].wide, b = (bz - peaks[i].z) / peaks[i].wide; u = fmaxf(u, peaks[i].tall * expf(-(a * a + b * b) * .75f)); }
    lift[k] = (u + .22f * step3(2300, 3900, z)) * (.7f + .6f * fbm(x / 260, 5, z / 260, 4)) * step3(1750, 2500, z);
    order[k] = k;
  }
  for (int y = 0; y < years; y++) {
    sortBy = h; qsort(order, n, sizeof *order, byHeight);
    for (int k = 0; k < n; k++) {
      int i = k % w, j = k / w; float best = 0; to[k] = k; far[k] = cell; area[k] = cell * cell;
      if (!i || !j || i == w - 1 || j == d - 1) continue;
      for (int b = -1; b < 2; b++) for (int a = -1; a < 2; a++) if (a || b) { float run = cell * (a && b ? 1.41421f : 1), fall = (h[k] - h[k + a + b * w]) / run; if (fall > best) { best = fall; to[k] = k + a + b * w; far[k] = run; } }
    }
    for (int q = n - 1; q >= 0; q--) { int k = order[q]; if (to[k] != k) area[to[k]] += area[k]; }
    for (int q = 0; q < n; q++) {
      int k = order[q], t = to[k], i = k % w, j = k / w;
      if (!i || !j || i == w - 1 || j == d - 1) { h[k] = 0; continue; }
      float up = h[k] + lift[k] * 9;
      if (t == k) { h[k] = up; continue; }
      float cut = .03f * powf(area[k], .46f) / far[k] * keep;
      up = (up + cut * h[t]) / (1 + cut);
      h[k] = fminf(up, h[t] + far[k] * (1.25f + .7f * hash(i / 3, j / 3, 4))); // too steep to stand
    }
  }
  free(order); free(to); free(far); free(lift);
}
static void raiseMountains(void) {
  int w = GX / 2, d = GZ / 2;
  float *h = malloc(w * d * 4), *a = malloc(w * d * 4);
  rock = malloc(GX * GZ * 4); river = malloc(GX * GZ * 4);
  if (!h || !a || !rock || !river) exit(1);
  for (int k = 0; k < w * d; k++) h[k] = 6 * hash(k % w, k / w, 1);
  carve(h, a, w, d, CELL * 2, 170, 1);
  for (int j = 0; j < GZ; j++) for (int i = 0; i < GX; i++) {
    float x = fminf(i / 2.f, w - 1.01f), z = fminf(j / 2.f, d - 1.01f); int I = x, J = z; x -= I; z -= J;
    rock[j * GX + i] = mixf(mixf(h[J * w + I], h[J * w + I + 1], x), mixf(h[(J + 1) * w + I], h[(J + 1) * w + I + 1], x), z) + 5 * hash(i, j, 2);
  }
  carve(rock, river, GX, GZ, CELL, 34, 1);
  float most = 0; // the highest peak should just fit in the picture
  for (int k = 0; k < GX * GZ; k++) most = fmaxf(most, rock[k] / (Z0 + (k / GX) * CELL));
  for (int k = 0; k < GX * GZ; k++) { rock[k] *= .158f / most; river[k] = logf(river[k] / (CELL * CELL)); }
  free(h); free(a);
}
// Smooth between grid points, so close slopes don't look like tiles.
static float grid(const float *g, float x, float z) {
  x = (x - X0) / CELL; z = (z - Z0) / CELL;
  if (x < 1 || z < 1 || x > GX - 3 || z > GZ - 3) return 0;
  int i = x, j = z; x -= i; z -= j;
  float s = 0, wx[4] = {(1 - x) * (1 - x) * (1 - x) / 6, (3 * x * x * x - 6 * x * x + 4) / 6, (-3 * x * x * x + 3 * x * x + 3 * x + 1) / 6, x * x * x / 6};
  float wz[4] = {(1 - z) * (1 - z) * (1 - z) / 6, (3 * z * z * z - 6 * z * z + 4) / 6, (-3 * z * z * z + 3 * z * z + 3 * z + 1) / 6, z * z * z / 6};
  for (int b = 0; b < 4; b++) for (int a = 0; a < 4; a++) s += wx[a] * wz[b] * g[(j + b - 1) * GX + i + a - 1];
  return s;
}

// ---- the ground
#define HOUSE_X -.4f
#define HOUSE_Z 60.f
#define EYE 2.9f
static float meadow(float x, float z) {
  float d = hypotf(x - HOUSE_X - 1, (z - HOUSE_Z) * .8f);
  float roll = (fbm(x / 34, 0, z / 34, 3) - .5f) * 3.2f + .0006f * fminf(x * x, 4900) * step3(14, 60, fabsf(x));
  return roll * step3(7, 26, d) - .012f * fmaxf(0, z - 75);
}
static float land(float x, float z, int n) {
  float h = z < 420 ? meadow(x, z) : meadow(x, 420);
  if (z > 110) {
    float k = step3(110, 620, z);
    h += k * (74 * fbm(x / 330 + 4.3f, 0, z / 420, n > 7 ? 5 : 3) - 22) * (1 + .25f * step3(120, 700, fabsf(x)));
  }
  if (z > Z0) {
    float g = grid(rock, x, z), rough = step3(20, 160, g);
    h = h * (1 - step3(Z0, 2700, z)) + g;
    if (n > 7 && g > 5) h += rough * (26 * (eroded(x / 95, z / 95, n > 10 ? 6 : 4) - .3f) + 5 * fabsf(noise(x / 14, z / 14, 2) - .5f));
  }
  return h;
}
// Far forest: one cone per cell, as part of the height map.
static float forest(float x, float z, float *shade) {
  *shade = 1;
  if (z < 270 || z > 1750) return 0;
  float cover = fbm(x / 120 + 9, 0, z / 120, 3), best = 0;
  float grow = step3(.36f, .5f, cover + .2f * step3(200, 500, z)) * step3(270, 330, z);
  if (grow <= 0) return 0;
  const float c = 5.2f;
  int i = floorf(x / c), k = floorf(z / c);
  for (int b = -1; b < 2; b++) for (int a = -1; a < 2; a++) {
    float r1 = hash(i + a, k + b, 5), r2 = hash(i + a, k + b, 6), r3 = hash(i + a, k + b, 7);
    if (r3 > .35f + grow) continue;
    float d = hypotf(x - (i + a + r1) * c, z - (k + b + r2) * c), tall = (6 + 9 * r3 + 4 * r1) * (.4f + .6f * grow);
    d *= .72f + .6f * noise(x * 1.9f, 0, z * 1.9f);
    float t = tall - d * 3.9f;
    t -= .9f * (1 - t / tall) * fmodf(fmaxf(t, 0) * .9f + r1, 1.f); // rows of branches
    if (t > best) { best = t; *shade = .45f + .75f * t / tall; }
  }
  return best;
}

// ---- pines close enough to see their branches
typedef struct { float x, y, z, h, r; int id; } Tree;
static Tree trees[1500];
static int treeCount;
static void plant(void) {
  for (int i = 0; i < 9000 && treeCount < 1500; i++) {
    float z = 76 + 270 * powf(hash(i, 1, 9), .62f), side = hash(i, 2, 9) < .5f ? -1 : 1, edge = z * .6f;
    float open = z < 150 ? z * .17f : z * .17f * (1 - step3(150, 185, z)); // a clearing for the house
    float x = side * (open + (edge * 1.06f - open) * powf(hash(i, 3, 9), z < 150 ? .8f : 1));
    float h = (4.6f + 6.2f * hash(i, 4, 9)) * (z > 105 ? 1.15f : 1);
    int ok = z > 165 || fbm(x / 16, 0, z / 16, 2) > .43f;
    for (int k = 0; k < treeCount; k++) if (hypotf(trees[k].x - x, trees[k].z - z) < 2.1f) ok = 0;
    if (ok) trees[treeCount++] = (Tree){x, land(x, z, 9) - .15f, z, h, h * (.17f + .05f * hash(i, 5, 9)), i};
  }
}
static int needles(const Tree *t, V p, float *deep) {
  float y = (p.y - t->y) / t->h, dx = p.x - t->x, dz = p.z - t->z, r = sqrtf(dx * dx + dz * dz);
  if (y < 0 || y > 1) return 0;
  if (r < .018f * t->h * (1.1f - y)) { *deep = .25f; return 2; }
  if (y < .06f) return 0;
  float a = atan2f(dz, dx), rows = 9 + t->id % 4, q = (y + r * .06f) * rows + .5f * noise(a * 1.3f + 9, t->id, 0), row = floorf(q), in = q - row;
  float full = t->r * powf(1 - y, .82f) * (.62f + .75f * noise(a * 2.6f + 20, row * 3, t->id));
  float reach = full * (1.08f - .62f * in);
  if (r > reach) return 0;
  *deep = clampf(r / (reach + .01f), 0, 1);
  return noise(p.x * 8, p.y * 11, p.z * 8) > .30f + .34f * *deep * *deep;
}
static float hitTree(const Tree *t, V o, V d, float stride, float *deep, int *kind) {
  float ox = o.x - t->x, oz = o.z - t->z, R = t->r * 1.3f;
  float a = d.x * d.x + d.z * d.z, b = ox * d.x + oz * d.z, c = ox * ox + oz * oz - R * R, q = b * b - a * c;
  if (q <= 0) return -1;
  q = sqrtf(q);
  float t0 = fmaxf(0, (-b - q) / a), t1 = (-b + q) / a;
  for (float s = t0 + stride * .5f; s < t1; s += stride) if ((*kind = needles(t, add(o, mul(d, s)), deep))) return s;
  return -1;
}

// ---- the house, in its own space: x along the front, z towards the hills, 1 unit = 1 m
enum { NONE, GROUND, WALL, GABLE, ROOF, STONE, GLASS, WOOD, DOOR, SIGN, LEAF, TRUNK, FLOWER };
static float box(V p, V b) {
  float x = fabsf(p.x) - b.x, y = fabsf(p.y) - b.y, z = fabsf(p.z) - b.z;
  float X = fmaxf(x, 0), Y = fmaxf(y, 0), Z = fmaxf(z, 0);
  return sqrtf(X * X + Y * Y + Z * Z) + fminf(fmaxf(x, fmaxf(y, z)), 0);
}
static const float TURN = .16f;
static V inHouse(V p) {
  p = sub(p, v(HOUSE_X, 0, HOUSE_Z));
  float c = cosf(TURN), s = sinf(TURN);
  return v(p.x * c + p.z * s, p.y, p.z * c - p.x * s);
}
// Two sloping boards meeting at a ridge. `u` runs across the ridge, `w` along it.
static float gableRoof(float u, float y, float w, float half, float eave, float rise, float len, float thick) {
  float s = rise / half, k = 1 / sqrtf(1 + s * s), a = fabsf(u);
  float off = (y - (eave + rise - a * s)) * k;
  float along = (a * 1 - (y - eave - rise) * s) * k; // distance down the slope
  float full = sqrtf(half * half + rise * rise) + .42f;
  float dx = fabsf(off) - thick, dy = fmaxf(along - full, -along - .02f), dz = fabsf(w) - len;
  return fmaxf(dx, fmaxf(dy, dz));
}
static float house(V p, int *m) {
  float best = 1e9f, d;
#define PUT(e, id) do { d = (e); if (d < best) { best = d; *m = id; } } while (0)
  // the long part
  float gab = fmaxf(box(sub(p, v(-1.35f, 2.3f, 1.9f)), v(2.65f, 2.3f, 1.9f)), (p.y - (4.55f - fabsf(p.z - 1.9f) * 1.02f)) * .7f);
  PUT(gab, WALL);
  float shingle = .022f * (fmodf((hypotf(p.z - 1.9f, p.y - 4.6f)) * 3.6f, 1.f));
  PUT(gableRoof(p.z - 1.9f, p.y, p.x + 1.35f, 1.9f, 2.68f, 1.95f, 2.98f, .07f) - shingle, ROOF);
  // the front part with the door
  float front = fmaxf(box(sub(p, v(2.3f, 2.4f, 1.0f)), v(1.62f, 2.4f, 2.2f)), (p.y - (4.75f - fabsf(p.x - 2.3f) * 1.24f)) * .63f);
  PUT(front, GABLE);
  shingle = .022f * (fmodf((hypotf(p.x - 2.3f, p.y - 4.8f)) * 3.6f, 1.f));
  PUT(gableRoof(p.x - 2.3f, p.y, p.z - 1.0f, 1.62f, 2.78f, 2.05f, 2.5f, .07f) - shingle, ROOF);
  PUT(box(sub(p, v(-2.55f, 4.7f, 2.3f)), v(.36f, 1.25f, .36f)) - .02f, STONE);
  PUT(box(sub(p, v(-2.55f, 5.95f, 2.3f)), v(.45f, .08f, .45f)), STONE);
  PUT(box(sub(p, v(0, .1f, 1.7f)), v(4.02f, .2f, 2.02f)), STONE);
  PUT(box(sub(p, v(2.3f, .1f, -1.45f)), v(.85f, .12f, .4f)), STONE);
  for (int i = 0; i < 2; i++) {
    V q = sub(p, v(-2.85f + 1.95f * i, 1.62f, 0));
    PUT(box(q, v(.6f, .62f, .03f)), GLASS);
    float frame = fmaxf(box(q, v(.7f, .72f, .07f)), -box(q, v(.59f, .61f, .3f)));
    PUT(frame, WOOD);
    PUT(fminf(box(q, v(.035f, .62f, .05f)), box(q, v(.6f, .035f, .05f))), WOOD);
    PUT(box(sub(q, v(0, -.86f, -.2f)), v(.74f, .12f, .15f)), WOOD);
    V f = sub(q, v(0, -.68f, -.2f));
    if (fabsf(f.x) < .9f && fabsf(f.y) < .5f && fabsf(f.z) < .6f) PUT((box(f, v(.68f, .06f, .1f)) - .13f * noise(f.x * 9, f.y * 9 + 5 * i, f.z * 9)) * .5f, FLOWER);
  }
  V r = sub(p, v(2.3f, 3.35f, -1.2f));
  float ring = hypotf(r.x, r.y);
  PUT(fmaxf(ring - .36f, fabsf(r.z) - .03f), GLASS);
  PUT(fmaxf(fabsf(ring - .4f) - .06f, fabsf(r.z) - .07f), WOOD);
  PUT(fmaxf(fminf(fabsf(r.x), fabsf(r.y)) - .025f, fmaxf(ring - .38f, fabsf(r.z) - .05f)), WOOD);
  V e = sub(p, v(2.3f, 0, -1.2f));
  float arch = e.y < 1.6f ? fabsf(e.x) - .56f : hypotf(e.x, e.y - 1.6f) - .56f;
  PUT(fmaxf(fmaxf(arch, -e.y), fabsf(e.z) - .05f), DOOR);
  PUT(fmaxf(fmaxf(fabsf(arch - .07f) - .07f, -e.y), fabsf(e.z) - .1f), WOOD);
  return best;
}
// The signpost stands nearer. Its words are real text, laid over it by the page.
static const V POST = {5.55f, 0, 40};
static float signpost(V p, int *m) {
  V q = sub(p, v(POST.x, meadow(POST.x, POST.z), POST.z));
  float a = box(sub(q, v(0, .85f, .1f)), v(.075f, 1.0f, .06f)), taper = q.x > 1.3f ? (q.x - 1.3f) * 1.25f : 0;
  float b = box(sub(q, v(.1f, 1.5f, 0)), v(1.62f, .43f - fminf(taper, .42f), .045f)) * .7f;
  *m = SIGN;
  return fminf(a, b);
}
static float things(V p, int *m) {
  float d = 1e9f;
  V q = inHouse(p);
  float far = box(sub(q, v(0, 3, 1.5f)), v(4.6f, 3.4f, 3.4f));
  if (far > .6f) { d = far; *m = NONE; } else d = house(q, m);
  int s; float e = box(sub(p, v(POST.x, 1, POST.z)), v(2, 2.6f, .4f));
  if (e < .5f) e = signpost(p, &s); else s = NONE;
  if (e < d) { d = e; *m = s; }
  return d;
}

// ---- light
typedef struct { V sun, sunColor, up, side, hazeFar, hazeNear, lamp; float fog, expose; } Light;
static Light L;
static void setLight(int night) {
  if (night) L = (Light){norm(v(.80f, .50f, -.06f)), v(.74f, .92f, 1.25f), v(.036f, .056f, .096f), v(.018f, .026f, .046f),
    hex(0x26384f), hex(0x18232f), v(1.55f, .86f, .36f), 1 / 9000.f, 1.f};
  // The sun has just gone down behind you: the last of it is on the peaks, and everything else is in blue shade.
  else L = (Light){norm(v(-.84f, .34f, -.42f)), v(1.02f, .52f, .29f), v(.125f, .175f, .275f), v(.105f, .11f, .14f),
    hex(0x6f7a90), hex(0x435168), v(1.55f, .86f, .36f), 1 / 8500.f, 1.f};
}
static int isNight;

static float reachLand(V o, V d, float t, float end, int trees2, int n, float *shade) {
  float last = t;
  for (int i = 0; i < 1100 && t < end; i++) {
    V p = add(o, mul(d, t));
    if (p.y > 1000 && d.y > 0) return -1;
    float sh = 1, g = land(p.x, p.z, n), gap = p.y - g;
    if (trees2 && gap < 22) gap -= forest(p.x, p.z, &sh);
    if (gap < .0004f * t) {
      float a = last, b = t;
      for (int k = 0; k < 6; k++) { float c = (a + b) / 2; V q = add(o, mul(d, c)); float s2; if (q.y - land(q.x, q.z, n) - (trees2 ? forest(q.x, q.z, &s2) : 0) < .0004f * c) { b = c; sh = trees2 ? s2 : 1; } else a = c; }
      *shade = sh;
      return b;
    }
    last = t;
    t += fmaxf(gap * (t > 1300 ? .42f : .3f), .0014f * t + .01f);
  }
  return -1;
}
static float shadow(V p, V n, float t) {
  V o = add(p, mul(n, .03f + .0008f * t));
  float s = 1;
  if (t < 220) {
    float u = .05f; int m;
    for (int i = 0; i < 40 && u < 26; i++) { float d = things(add(o, mul(L.sun, u)), &m); if (d < .004f) return 0; s = fminf(s, 9 * d / u); u += fmaxf(d, .05f); }
    for (int i = 0; i < treeCount; i++) { float q; int k; if (fabsf(trees[i].x - p.x) < 30 && fabsf(trees[i].z - p.z) < 30 && hitTree(&trees[i], o, L.sun, .3f, &q, &k) > .35f) return s * .18f; }
  } else {
    float u = .01f * t;
    for (int i = 0; i < 26; i++) { V q = add(o, mul(L.sun, u)); float d = q.y - land(q.x, q.z, 6); if (d < 0) return 0; s = fminf(s, 14 * d / u); u += fmaxf(d * .6f, .012f * t); }
  }
  return clampf(s, 0, 1);
}
static float closed(V p, V n) { // how enclosed a point is
  float a = 0, w = 1; int m;
  for (int i = 1; i < 5; i++) { float h = .16f * i * i * .6f; a += w * fmaxf(0, h - things(add(p, mul(n, h)), &m)); w *= .55f; }
  return clampf(1 - .9f * a, .25f, 1);
}
static V fromHouse(V q) { float c = cosf(TURN), s = sinf(TURN); return add(v(q.x * c - q.z * s, q.y, q.x * s + q.z * c), v(HOUSE_X, 0, HOUSE_Z)); }
static float lamps(V p, V n) {
  static const V at[4] = {{-2.85f, 1.6f, -.25f}, {-.9f, 1.6f, -.25f}, {2.3f, 3.35f, -1.5f}, {2.3f, 2.5f, -1.6f}};
  static const float power[4] = {2.3f, 2.3f, .5f, 1.7f};
  float s = 0;
  V q = inHouse(p);
  for (int i = 0; i < 4; i++) {
    V to = sub(fromHouse(at[i]), p);
    float d2 = dot(to, to), out = clampf((at[i].z + .5f - q.z) / 1.2f, 0, 1);
    s += power[i] * out * (clampf(dot(n, mul(to, 1 / sqrtf(d2))), 0, 1) * .8f + .2f) / (.7f + d2 * .55f);
  }
  return s;
}

// One ray. Adds what the sky lights and what the lamps light separately, so the page can switch the lamps off.
static int shoot(V o, V d, V *plain, V *lit) {
  float t = 1e9f, u = 24, shade = 1, deep = 1; int m = NONE, mm = NONE; const Tree *tree = 0;
  for (int i = 0; i < 160 && u < 90; i++) { float e = things(add(o, mul(d, u)), &mm); if (e < .0006f * u * .5f) { t = u; m = mm; break; } u += fmaxf(e * .8f, .006f); }
  for (int i = 0; i < treeCount; i++) {
    int k; float q, s = hitTree(&trees[i], o, d, fmaxf(.085f, trees[i].z * .0009f), &q, &k);
    if (s > 0 && s < t) { t = s; tree = &trees[i]; m = k == 2 ? TRUNK : LEAF; deep = q; }
  }
  float g = reachLand(o, d, 20, fminf(t, 9000), 1, 11, &shade);
  if (g > 0 && g < t) { t = g; m = GROUND; }
  if (m == NONE) return 0;

  V p = add(o, mul(d, t)), n, c = v(.5f, .5f, .5f), glow = v(0, 0, 0);
  float ao = 1, lampy = 1, wrap = 0;
  if (m == GROUND) {
    float e = fmaxf(.02f, t * (t > 1200 ? .0011f : .0006f)), s2; int k = t > 1200 ? 12 : 9;
#define H(X, Z) (land(X, Z, k) + forest(X, Z, &s2) * .55f)
    n = norm(v(H(p.x - e, p.z) - H(p.x + e, p.z), 2 * e, H(p.x, p.z - e) - H(p.x, p.z + e)));
#undef H
    float wood = forest(p.x, p.z, &s2);
    if (wood > .2f || shade != 1) { c = mix(v(.028f, .046f, .029f), v(.056f, .074f, .036f), hash(floorf(p.x / 5.2f), floorf(p.z / 5.2f), 3)); ao = shade * (.6f + .8f * noise(p.x * 2.6f, p.y * 2.6f, p.z * 2.6f)); wrap = .3f; }
    else if (t < 900) {
      float big = fbm(p.x / 9, 0, p.z / 9, 4), fine = noise(p.x * 14, 0, p.z * 5), tuft = fbm(p.x * 2.2f, 0, p.z * .9f, 3);
      c = mix(v(.066f, .092f, .030f), v(.150f, .150f, .062f), step3(.3f, .75f, big));
      c = mul(c, .55f + .5f * fine + .55f * tuft);
      n = norm(add(n, v((fine - .5f) * .7f, 0, (tuft - .5f) * .9f)));
      float along = HOUSE_Z - 1.6f - p.z, mid = 2.15f + 1.9f * sinf(along * .15f) - along * .075f; // the path to the door
      float w = .62f + .02f * along + .35f * (tuft - .5f), off = fabsf(p.x - mid);
      if (along > -.3f) { float k2 = 1 - step3(w * .75f, w * 1.15f, off); c = mix(c, mul(v(.27f, .215f, .150f), .6f + .7f * noise(p.x * 5, 1, p.z * 3)), k2); }
      ao = closed(p, v(0, 1, 0));
      for (int i = 0; i < treeCount; i++) { if (fabsf(trees[i].x - p.x) > 5 || fabsf(trees[i].z - p.z) > 5) continue; float r = hypotf(trees[i].x - p.x, trees[i].z - p.z) / trees[i].r; if (r < 1.6f) ao *= mixf(.4f, 1, step3(0, 1.6f, r)); }
      wrap = .25f;
    } else {
      float rough = fbm(p.x / 45, p.y / 30, p.z / 45, 5), wet = grid(river, p.x, p.z), high = grid(rock, p.x, p.z);
      float band = noise(p.x / 300, (p.y + .12f * p.x) / 9, p.z / 300); // layers in the stone
      c = mul(mix(v(.100f, .097f, .096f), v(.235f, .215f, .195f), .65f * rough + .35f * band), .75f + .4f * noise(p.x / 7, p.y / 7, p.z / 7));
      c = mul(c, 1 - .30f * step3(1.5f, 5, wet));
      float green = step3(.52f, .74f, n.y + .25f * (rough - .5f)) * (1 - step3(150, 300, high + 150 * (rough - .5f)));
      c = mix(c, mul(v(.050f, .066f, .034f), .7f + .7f * noise(p.x / 11, p.y / 11, p.z / 11)), green);
      float snow = step3(.60f, .74f, n.y + .30f * (rough - .5f) + .040f * fminf(wet, 5)) * step3(300, 520, high + 190 * (rough - .5f) + 16 * wet);
      c = mix(c, v(.70f, .74f, .80f), snow * .92f);
    }
    if (t > 90) lampy = 0;
  } else if (m == LEAF || m == TRUNK) {
    V out = norm(v(p.x - tree->x, .35f * tree->r, p.z - tree->z));
    n = norm(add(out, v(noise(p.x * 7, p.y * 7, p.z * 7) - .5f, noise(p.x * 7 + 40, p.y * 7, p.z * 7) - .3f, noise(p.x * 7, p.y * 7 + 40, p.z * 7) - .5f)));
    float v1 = noise(p.x * 5, p.y * 5, p.z * 5);
    c = m == TRUNK ? v(.060f, .045f, .034f) : mul(mix(v(.026f, .050f, .030f), v(.058f, .080f, .036f), v1), .8f + .5f * hash(tree->id, 8, 8));
    ao = .25f + .85f * deep * deep; wrap = .2f; lampy = .5f;
  } else {
    float e = .004f; int k;
#define T(X, Y, Z) things(add(p, v(X, Y, Z)), &k)
    n = norm(v(T(e, 0, 0) - T(-e, 0, 0), T(0, e, 0) - T(0, -e, 0), T(0, 0, e) - T(0, 0, -e)));
#undef T
    V q = inHouse(p);
    float grain = fbm(q.x * 3, q.y * 3, q.z * 3, 4), damp = step3(1.1f, .1f, q.y);
    if (m == WALL || m == GABLE) { c = mix(v(.42f, .36f, .29f), v(.52f, .46f, .38f), grain); c = mul(c, (1 - .35f * damp) * (.86f + .28f * noise(q.x * 22, q.y * 22, q.z * 22))); }
    if (m == ROOF) { float row = floorf((4.7f - q.y) * 5), tile = hash(floorf((q.x + q.z) * 3.4f + .5f * ((int)row & 1)), row, 2); c = mul(mix(v(.150f, .075f, .055f), v(.215f, .115f, .085f), tile), .7f + .5f * grain); c = mix(c, v(.08f, .10f, .05f), .45f * step3(.55f, .8f, grain)); }
    if (m == STONE) { float s = hash(floorf(q.x * 4 + .5f * ((int)floorf(q.y * 6) & 1)), floorf(q.y * 6), floorf(q.z * 4)); c = mul(v(.25f, .235f, .215f), .6f + .7f * s); }
    if (m == WOOD) c = mul(v(.33f, .27f, .21f), .7f + .5f * grain);
    if (m == DOOR) c = mul(v(.27f, .085f, .045f), (.75f + .4f * grain) * (fabsf(fmodf(q.x * 5 + 40, 1.f) - .5f) > .45f ? .5f : 1));
    if (m == SIGN) { float g2 = noise(p.x * 1.4f, p.y * 26, 3); c = mul(v(.50f, .37f, .24f), .74f + .34f * g2); }
    if (m == FLOWER) c = noise(q.x * 14, q.y * 14, q.z * 14) > .55f ? v(.42f, .075f, .055f) : v(.06f, .10f, .035f);
    ao = closed(p, n);
    if (m == GLASS) {
      float inside = .72f + .5f * noise(q.x * 2.4f, q.y * 2.1f, 4);
      glow = mul(L.lamp, inside * .72f * (1.05f - .28f * fabsf(q.y - 1.75f)));
      c = v(.045f, .055f, .065f); lampy = 0;
    }
  }
  float face = clampf((dot(n, L.sun) + wrap) / (1 + wrap), 0, 1), sh = face > 0 ? shadow(p, n, t) : 0;
  V light = add(mul(L.sunColor, face * sh * (m == LEAF ? ao : 1)), mul(add(mul(L.up, .5f + .5f * n.y), mul(L.side, .6f - .4f * n.y)), ao));
  V seen = tint(c, light);
  if (isNight) { float grey = dot(seen, v(.25f, .60f, .15f)); seen = mix(seen, mul(v(.80f, 1.0f, 1.24f), grey), .55f); } // eyes lose colour in moonlight
  V base = seen, lamp = add(tint(c, mul(L.lamp, lampy > 0 ? lampy * lamps(p, n) * mixf(ao, 1, .3f) : 0)), glow);
  if (m == GLASS) base = add(base, mul(L.up, .16f)); // a little sky in the panes
  // Air: more of it further away, and thicker low in the valleys.
  float low = expf(-fmaxf(0, p.y + 10) / 85), far = 1 - expf(-t * L.fog * (1 + 4.2f * low * step3(500, 2400, t)));
  V haze = mix(L.hazeNear, L.hazeFar, step3(300, 4000, t));
  *plain = mix(base, haze, far);
  *lit = add(*plain, mul(lamp, 1 - far));
  return 1;
}

// ---- pictures
static int W, Hh, samples, isCloud;
static float *pic, *bright;
static atomic_int nextRow;

// Cloud seen from below: walk through a layer of thinning noise, and see how much light gets through it.
static float thick(V p) {
  float y = (p.y - 900) / 520;
  if (y < 0 || y > 1) return 0;
  V q = v(p.x / 900 + 3.1f, p.y / 620, p.z / 900 + 8.4f);
  float shape = fbm(q.x, q.y, q.z, 3), d = shape + .46f * (fbm(q.x * 4.3f, q.y * 4.3f, q.z * 4.3f, 5) - .5f);
  return clampf((d - .44f) * 6.5f, 0, 1) * step3(0, .16f, y) * step3(1, .45f, y);
}
static void cloud(float sx, float sy, float jitter, float out[4]) {
  float up = .16f + (1 - sy) * .62f;
  V d = norm(v((sx - .5f) * 1.5f, up, 1));
  float t0 = 900 / d.y, t1 = fminf(1420 / d.y, t0 + 2600), ds = (t1 - t0) / 46, see = 1;
  V got = v(0, 0, 0), low = isNight ? hex(0x0b1119) : hex(0x2f3c54), high = isNight ? hex(0x2b3950) : hex(0x7f8294), warm = isNight ? hex(0x33425a) : hex(0xc0957c);
  for (float t = t0 + ds * jitter; t < t1 && see > .02f; t += ds) {
    V p = mul(d, t);
    float a = thick(p);
    if (a <= .01f) continue;
    float through = 0;
    for (int k = 1; k < 5; k++) through += thick(add(p, mul(v(.5f * (isNight ? 1 : -1), .62f, isNight ? .3f : -.5f), 75.f * k)));
    float l = expf(-through * .95f), k = 1 - expf(-a * ds * .0052f);
    got = add(got, mul(mix(low, mix(high, warm, .35f * l), l * .92f + .08f * a), see * k));
    see *= 1 - k;
  }
  float edge = step3(1, .66f, sy + .16f * (fbm(sx * 5, 0, 3, 3) - .5f));
  out[0] = got.x * edge; out[1] = got.y * edge; out[2] = got.z * edge; out[3] = (1 - see) * edge;
}
static void *work(void *unused) {
  (void)unused;
  for (int j; (j = atomic_fetch_add(&nextRow, 1)) < Hh;) for (int i = 0; i < W; i++) {
    float s4[4] = {0}, b4[3] = {0};
    for (int s = 0; s < samples; s++) {
      float ax = (i + (s + hash(i, j, s)) / samples) / W, ay = (j + hash(i, j, s + 50)) / Hh;
      if (isCloud) { float o[4]; cloud(ax, ay, hash(i, j, s + 90), o); for (int k = 0; k < 4; k++) s4[k] += o[k]; continue; }
      V a, b;
      if (!shoot(v(0, EYE, 0), norm(v((ax - .5f) * 1.2f, (235 - ay * 340) / 1200, 1)), &a, &b)) continue;
      s4[0] += fminf(a.x, 1.6f); s4[1] += fminf(a.y, 1.6f); s4[2] += fminf(a.z, 1.6f); s4[3] += 1;
      b4[0] += fminf(b.x, 1.6f); b4[1] += fminf(b.y, 1.6f); b4[2] += fminf(b.z, 1.6f);
    }
    float *o = pic + (j * W + i) * 4, *q = bright + (j * W + i) * 4, a = s4[3];
    for (int k = 0; k < 3; k++) { o[k] = a > 0 ? curve(s4[k] / a * L.expose) : 0; q[k] = a > 0 ? curve(b4[k] / a * L.expose) : 0; }
    o[3] = q[3] = a / samples;
  }
  return 0;
}
static void save(const char *name, const float *p) {
  FILE *f = fopen(name, "wb");
  if (!f) { perror(name); exit(1); }
  fprintf(f, "P7\nWIDTH %d\nHEIGHT %d\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n", W, Hh);
  for (int i = 0; i < W * Hh * 4; i++) fputc((int)(clampf(p[i], 0, 1) * 255 + hash(i, 3, 3)), f); // the random part hides banding
  fclose(f);
}
int main(int n, char **a) {
  if (n < 7) { fprintf(stderr, "usage: place land|cloud night|dusk WIDTH SAMPLES THREADS OUT\n"); return 1; }
  isCloud = !strcmp(a[1], "cloud"); isNight = !strcmp(a[2], "night");
  W = atoi(a[3]); samples = atoi(a[4]); int threads = clampf(atoi(a[5]), 1, 32);
  Hh = isCloud ? W * 420 / 1440 : W * 340 / 1440;
  pic = calloc((size_t)W * Hh * 4, 4); bright = calloc((size_t)W * Hh * 4, 4);
  if (!pic || !bright) return 1;
  setLight(isNight);
  if (!isCloud) { raiseMountains(); plant(); }
  pthread_t t[32];
  for (int i = 0; i < threads; i++) pthread_create(&t[i], 0, work, 0);
  for (int i = 0; i < threads; i++) pthread_join(t[i], 0);
  char name[512];
  snprintf(name, sizeof name, "%s.pam", a[6]); save(name, pic);
  if (!isCloud) { snprintf(name, sizeof name, "%s-lit.pam", a[6]); save(name, bright); }
  return 0;
}
