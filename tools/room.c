// Renders the room beside "Does the sky change, or do I?": the lamp, the desk, the violin and the cat.
//   cc -O3 -march=native -ffast-math -pthread tools/room.c -o room -lm
//   ./room room|sit|tail|nap WIDTH SAMPLES THREADS OUT        (see tools/render.sh)
// Lamplight and window light are kept apart, so one run gives every mix: midnight or evening, lamp on or off.
// Distances are in hundredths of the page's drawing (600 by 470), so things drawn over it line up.
#include <pthread.h>
#include <stdatomic.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "draw.h"

static const V EYE = {3, 5.48f, 14};
#define DESK .78f
// The point that appears at (x, y) in the drawing, z in front of the wall.
static V at(float x, float y, float z) {
  float s = (EYE.z - z) / EYE.z;
  return v(EYE.x + (x / 100 - EYE.x) * s, EYE.y + ((470 - y) / 100 - EYE.y) * s, z);
}
static float len(V a) { return sqrtf(dot(a, a)); }
static float box(V p, V b) {
  float x = fabsf(p.x) - b.x, y = fabsf(p.y) - b.y, z = fabsf(p.z) - b.z;
  float X = fmaxf(x, 0), Y = fmaxf(y, 0), Z = fmaxf(z, 0);
  return sqrtf(X * X + Y * Y + Z * Z) + fminf(fmaxf(x, fmaxf(y, z)), 0);
}
static float ball(V p, V r) { V a = v(p.x / r.x, p.y / r.y, p.z / r.z), b = v(a.x / r.x, a.y / r.y, a.z / r.z); float k = len(a); return k * (k - 1) / (len(b) + 1e-6f); }
static float stick(V p, V a, V b, float r0, float r1) { V pa = sub(p, a), ba = sub(b, a); float h = clampf(dot(pa, ba) / dot(ba, ba), 0, 1); return len(sub(pa, mul(ba, h))) - mixf(r0, r1, h); }
static float blend(float a, float b, float k) { float h = fmaxf(k - fabsf(a - b), 0) / k; return fminf(a, b) - h * h * k * .25f; }
static float tube(V p, float r, float h) { float a = hypotf(p.x, p.z) - r, b = fabsf(p.y) - h; return fminf(fmaxf(a, b), 0) + hypotf(fmaxf(a, 0), fmaxf(b, 0)); }

enum { NONE, WALL, FRAME, SILL, CLOTH, BRASS, TABLE, SHADE, STAND, CASE, SCREEN, KEYS, CHINA, COFFEE, BOOK1, BOOK2, BOOK3, PAPER, VARNISH, EBONY, FUR, PINK, RODS };
static int job;
static _Thread_local int part; // what this thread is looking at: 0 room, 1 sitting cat, 2 its tail, 3 sleeping cat
static V sitHead, napHead;

static float cat(V p, int pose, int *m) {
  float d = box(sub(p, v(1.52f, 2.3f, .35f)), v(.70f, .85f, .35f)); // nowhere near it
  *m = FUR;
  if (d > .15f) return d;
  if (pose == 2) { // the tail hangs over the sill
    static const float path[7][2] = {{172, 283}, {184, 285}, {194, 291}, {199, 301}, {199, 312}, {194, 322}, {186, 330}};
    d = 9;
    for (int i = 0; i < 6; i++) d = blend(d, stick(p, at(path[i][0], path[i][1], .42f + .03f * i), at(path[i + 1][0], path[i + 1][1], .45f + .03f * i), .066f - .003f * i, .063f - .003f * i), .03f);
  } else if (pose == 1) {
    d = ball(sub(p, at(145, 262, .22f)), v(.375f, .31f, .25f));
    d = blend(d, ball(sub(p, at(145, 240, .27f)), v(.255f, .27f, .20f)), .14f);
    for (int s = -1; s < 2; s += 2) {
      d = blend(d, stick(p, at(145 + s * 11, 250, .43f), at(145 + s * 12, 284, .46f), .078f, .062f), .05f);
      d = blend(d, ball(sub(p, at(145 + s * 12.5f, 286, .52f)), v(.082f, .05f, .10f)), .03f);
      d = blend(d, ball(sub(p, at(145 + s * 30, 281, .38f)), v(.13f, .085f, .17f)), .05f);
    }
    V h = sitHead;
    float k = ball(sub(p, h), v(.325f, .275f, .27f));
    k = blend(k, ball(sub(p, add(h, v(0, -.095f, .19f))), v(.125f, .085f, .10f)), .07f);
    for (int s = -1; s < 2; s += 2) {
      k = blend(k, ball(sub(p, add(h, v(s * .15f, -.10f, .10f))), v(.14f, .11f, .13f)), .06f);
      V a = sub(p, add(h, v(s * .185f, .16f, 0))); a.z *= 1.9f;
      float e = stick(a, v(0, 0, 0), v(s * .095f, .205f, 0), .115f, .014f);
      e = fmaxf(e, -stick(sub(a, v(s * .008f, -.01f, .13f)), v(0, 0, 0), v(s * .08f, .165f, -.03f), .075f, .004f));
      k = blend(k, e * .6f, .035f);
    }
    d = blend(d, k, .05f);
  } else {
    d = ball(sub(p, at(155, 266, .20f)), v(.565f, .285f, .27f));
    d = blend(d, ball(sub(p, at(186, 268, .24f)), v(.27f, .25f, .26f)), .1f);
    static const float path[5][2] = {{211, 276}, {200, 283}, {182, 286}, {163, 286}, {147, 285}};
    for (int i = 0; i < 4; i++) d = blend(d, stick(p, at(path[i][0], path[i][1], .40f + .035f * i), at(path[i + 1][0], path[i + 1][1], .435f + .035f * i), .07f - .004f * i, .066f - .004f * i), .025f);
    V h = napHead;
    float k = ball(sub(p, h), v(.285f, .225f, .24f));
    k = blend(k, ball(sub(p, add(h, v(0, -.085f, .17f))), v(.115f, .075f, .09f)), .06f);
    for (int s = -1; s < 2; s += 2) {
      k = blend(k, ball(sub(p, add(h, v(s * .13f, -.08f, .09f))), v(.13f, .10f, .12f)), .06f);
      V a = sub(p, add(h, v(s * .185f, .14f, 0))); a.z *= 1.9f;
      k = blend(k, stick(a, v(0, 0, 0), v(s * .075f, .17f, 0), .10f, .012f) * .6f, .035f);
    }
    d = blend(d, k, .03f);
  }
  *m = FUR;
  if (d < .08f) d += .013f * (noise(p.x * 42, p.y * 17, p.z * 42) - .5f) + .011f * (noise(p.x * 95, p.y * 38, p.z * 95) - .5f);
  return d;
}

static V violin(V p) { // into the violin's own space: y along the neck, z out from the wall
  V o = at(486, 92, .1f);
  float x = p.x - o.x, y = -(p.y - o.y), c = .43837f, s = .89879f;
  return v(x * c + y * s, y * c - x * s, p.z);
}
static float outline(float x, float y) {
  float d = hypotf(x * .97f, y - .065f) - .215f;
  d = blend(d, hypotf(x * .90f, y - .425f) - .270f, .10f);
  d = blend(d, fmaxf(fabsf(x) - .145f, fabsf(y - .24f) - .16f), .03f);
  for (int s = -1; s < 2; s += 2) d = -blend(-d, hypotf(x - s * .282f, y - .232f) - .122f, .02f);
  return d;
}
static V LAMP = {4.79f, 2.55f, .50f};
static V MUG;

#define PUT(e, id) do { float q_ = (e); if (q_ < d) { d = q_; *m = id; } } while (0)
static float scene(V p, int *m) {
  float d = 1e9f; int k;
  if (part) return cat(p, part, m);
  // wall with the window opening
  float hole = box(sub(p, v(2.05f, 3.06f, 0)), v(1.35f, 1.18f, 3));
  PUT(fmaxf(p.z, -hole), WALL);
  if (p.z < .8f && p.x < 4) {
    V w = sub(p, v(2.05f, 3.06f, 0));
    PUT(fmaxf(box(w, v(1.47f, 1.30f, .07f)), -box(w, v(1.35f, 1.18f, 1))) - .008f, FRAME);
    PUT(fminf(box(sub(w, v(0, 0, -.12f)), v(.042f, 1.18f, .05f)), box(sub(w, v(0, .04f, -.12f)), v(1.35f, .042f, .05f))) - .006f, FRAME);
    PUT(box(sub(p, v(2.05f, 1.755f, .25f)), v(1.70f, .045f, .33f)) - .012f, SILL);
    PUT(box(sub(p, v(2.05f, 1.63f, .06f)), v(1.58f, .08f, .06f)) - .01f, SILL);
    for (int s = 0; s < 2; s++) {
      float y = clampf((4.44f - p.y) / 2.5f, 0, 1.05f), in = s ? 3.06f + .38f * powf(y, 2.1f) : 1.04f - .38f * powf(y, 2.1f), out = s ? 3.70f : .40f;
      float mid = (in + out) / 2, half = fabsf(in - out) / 2, u = (p.x - mid) / half;
      float fold = .052f * sinf(u * 13 + .6f * sinf(p.y * 1.7f + s)) + .02f * sinf(u * 29 + p.y);
      float bottom = 1.93f + .035f * sinf(u * 9 + s);
      float c = fmaxf(fmaxf(fabsf(p.z - .23f - fold) - .03f, fabsf(p.x - mid) - half), fmaxf(p.y - 4.44f, bottom - p.y));
      PUT(c * .5f, CLOTH);
    }
    PUT(stick(p, v(.28f, 4.44f, .23f), v(3.82f, 4.44f, .23f), .033f, .033f), RODS);
    PUT(fminf(len(sub(p, v(.26f, 4.44f, .23f))), len(sub(p, v(3.84f, 4.44f, .23f)))) - .062f, RODS);
  } else if (p.x < 4.6f) PUT(fmaxf(p.z - .68f, p.x < 4 ? .1f : p.x - 3.9f), NONE); // curtains and sill are close
  PUT(box(sub(p, v(3, DESK - .1f, 1.4f)), v(4.5f, .1f, 1.7f)), TABLE);
  // the lamp
  V q = sub(p, v(LAMP.x, 0, LAMP.z));
  float near = tube(sub(q, v(0, 1.9f, 0)), .62f, 1.2f);
  if (near < .25f) {
    PUT(tube(sub(q, v(0, DESK + .03f, 0)), .27f, .022f) - .014f, STAND);
    PUT(ball(sub(q, v(0, DESK + .07f, 0)), v(.13f, .07f, .13f)), STAND);
    PUT(tube(sub(q, v(0, 1.6f, 0)), .026f, .85f), STAND);
    PUT(len(sub(q, v(0, 1.28f, 0))) - .05f, STAND);
    float R = mixf(.54f, .285f, clampf((q.y - 2.18f) / .74f, 0, 1));
    PUT(fmaxf(fabsf(hypotf(q.x, q.z) - R) - .008f, fabsf(q.y - 2.55f) - .37f) * .8f, SHADE);
  } else PUT(near, NONE);
  // the laptop
  V a = at(287, 404, .34f), l = sub(p, v(a.x, DESK, a.z));
  float lap = box(sub(l, v(0, .45f, .5f)), v(.95f, .6f, .75f));
  if (lap < .2f) {
    PUT(box(sub(l, v(0, .030f, .50f)), v(.845f, .016f, .50f)) - .012f, CASE);
    float bed = box(sub(l, v(0, .060f, .37f)), v(.72f, .008f, .26f));
    if (bed < .05f) { float x = fabsf(fmodf(l.x + 7.2f, .11f) - .055f), z = fabsf(fmodf(l.z + 1.09f, .104f) - .052f); PUT(fmaxf(bed, fmaxf(x - .046f, z - .043f)) * .8f, KEYS); } else PUT(bed, KEYS);
    V t = sub(l, v(0, .05f, .0f)); float c = cosf(.13f), s = sinf(.13f); t = v(t.x, t.y * c - t.z * s, t.z * c + t.y * s);
    PUT(box(sub(t, v(0, .47f, 0)), v(.835f, .46f, .012f)) - .012f, CASE);
    PUT(box(sub(t, v(0, .475f, .022f)), v(.785f, .405f, .004f)), SCREEN);
  } else PUT(lap, NONE);
  // the mug
  q = sub(p, MUG);
  near = len(sub(q, v(.1f, .24f, 0))) - .5f;
  if (near < .15f) {
    float cup = fmaxf(tube(sub(q, v(0, .245f, 0)), .225f, .225f) - .018f, -tube(sub(q, v(0, .32f, 0)), .205f, .27f));
    PUT(cup, CHINA);
    float R = hypotf(q.x - .25f, q.y - .25f) - .125f;
    PUT(fmaxf(hypotf(R, q.z) - .032f, .22f - hypotf(q.x, q.z)), CHINA);
    PUT(tube(sub(q, v(0, .38f, 0)), .207f, .01f), COFFEE);
  } else PUT(near, NONE);
  // three books
  static const struct { float x, y, w, turn, tall; } books[3] = {{481, 0, .60f, .03f, .115f}, {474, 1, .575f, -.05f, .115f}, {477, 2, .50f, .06f, .105f}};
  V stack = at(480, 452, 1.35f); stack.y = DESK;
  near = box(sub(p, add(stack, v(0, .18f, -.35f))), v(.68f, .24f, .5f));
  if (near < .15f) for (int i = 0; i < 3; i++) {
    V b = sub(p, v(stack.x + (books[i].x - 480) / 100, DESK + .062f + .121f * i, stack.z - .37f));
    float c = cosf(books[i].turn), s = sinf(books[i].turn); b = v(b.x * c + b.z * s, b.y, b.z * c - b.x * s);
    float cover = box(b, v(books[i].w, .056f, .37f)) - .003f;
    cover = fmaxf(cover, -box(sub(b, v(.03f, 0, -.05f)), v(books[i].w + .02f, .043f, .38f)));
    PUT(cover, BOOK1 + i);
    PUT(box(sub(b, v(-.005f, 0, -.02f)), v(books[i].w - .02f, .043f, .33f)), PAPER);
  } else PUT(near, NONE);
  // the violin
  q = violin(p);
  near = box(sub(q, v(0, -.05f, .1f)), v(.36f, .85f, .16f));
  if (near < .15f) {
    float o = outline(q.x, q.y), arch = .045f * (1 - step3(-.16f, 0, o));
    PUT((fmaxf(o, fabsf(q.z - .11f) - .055f - (q.z > .11f ? arch : 0)) - .008f) * .8f, VARNISH);
    PUT(fmaxf(fmaxf(o - .012f, -o - .03f), fminf(fabsf(q.z - .17f), fabsf(q.z - .05f)) - .008f), VARNISH);
    float up = clampf((.24f - q.y) / .84f, 0, 1);
    PUT(box(sub(q, v(0, -.18f, .235f - .015f * up)), v(.050f - .014f * up, .42f, .013f)) - .006f, EBONY);
    PUT(box(sub(q, v(0, -.38f, .20f)), v(.030f, .24f, .03f)) - .01f, VARNISH);
    PUT(box(sub(q, v(0, -.67f, .20f)), v(.034f, .09f, .035f)) - .012f, VARNISH);
    PUT(stick(q, v(-.05f, -.775f, .20f), v(.05f, -.775f, .20f), .058f, .058f) * .9f, VARNISH);
    for (int i = 0; i < 2; i++) PUT(stick(q, v(-.125f, -.62f - .08f * i, .20f), v(.125f, -.64f - .08f * i, .20f), .017f, .017f), EBONY);
    PUT(box(sub(q, v(0, .345f, .225f)), v(.085f, .008f, .035f)) - .003f, PAPER);
    PUT(box(sub(q, v(0, .52f, .235f)), v(.042f - .02f * clampf((q.y - .42f) / .2f, 0, 1), .105f, .008f)) - .006f, EBONY);
  } else PUT(near, NONE);
  (void)k;
  return d;
}

typedef struct { uint32_t s; } Dice;
static float roll(Dice *r) { r->s ^= r->s << 13; r->s ^= r->s >> 17; r->s ^= r->s << 5; return (r->s >> 8) * (1 / 16777216.f); }

static float walk(V o, V d, float end, int *m) {
  float t = .004f;
  for (int i = 0; i < 150 && t < end; i++) {
    V p = add(o, mul(d, t));
    if (!part && p.z < -.28f) return -2; // out of the window
    if (p.z > 14.5f || p.x < -6 || p.x > 13 || p.y > 9) return -1;
    float e = scene(p, m);
    if (e < .0012f) return t;
    t += fmaxf(e * .85f, .0015f);
  }
  return -1;
}
static float occluders(V p, int *m) { // for sprites, the room still casts its shadows
  int keep = part, k; part = 0; float d = scene(p, m); part = keep;
  if (keep) { float e = cat(p, keep, &k); if (e < d) { d = e; *m = k; } if (keep == 1 || keep == 2) { e = cat(p, 3 - keep, &k); if (e < d) d = e, *m = k; } }
  else { float e = cat(p, 1, &k); if (e < d) { d = e; *m = k; } }
  return d;
}
static int seen(V o, V to) {
  V d = sub(to, o); float end = len(d), t = .012f; d = mul(d, 1 / end);
  for (int i = 0; i < 70 && t < end - .02f; i++) {
    int m; float e = occluders(add(o, mul(d, t)), &m);
    if (e < .001f) { if (m == SHADE) { t += .06f; continue; } return 0; } // the shade lets light through
    t += fmaxf(e * .9f, .006f);
  }
  return 1;
}

static V paint(V p, V *n, int m, float *gloss, V *glow) {
  float g = fbm(p.x * 6, p.y * 6, p.z * 6, 4);
  *gloss = 0; *glow = v(0, 0, 0);
  switch (m) {
    case WALL: { float s = fbm(p.x * 26, p.y * 26, 1, 3); n->x += (s - .5f) * .10f; n->y += (g - .5f) * .08f; return mul(hex(0xc99a7c), .90f + .16f * g); }
    case FRAME: return mul(hex(0x8a5b43), .80f + .35f * fbm(p.x * 3, p.y * 3, p.z * 20, 4));
    case SILL: *gloss = .05f; return mul(hex(0xa06f50), .74f + .5f * fbm(p.x * 2.2f, 4, p.z * 26, 4));
    case CLOTH: { float w = noise(p.x * 130, p.y * 130, 0); return mul(hex(0x8c4438), .82f + .22f * w + .15f * g); }
    case RODS: *gloss = .25f; return hex(0x8a673f);
    case TABLE: {
      float ring = fbm(p.x * .55f + 3, 1, p.z * 5.5f, 4), line = fabsf(fmodf(ring * 13 + 20, 1.f) - .5f) * 2, plank = fabsf(fmodf(p.z + .12f, .78f) - .39f);
      *gloss = .09f; V c = mix(hex(0x6d4029), hex(0xa2683f), .25f + .5f * line * .7f + .35f * noise(p.x * 3, 2, p.z * 60));
      return mul(c, (plank > .384f ? .45f : 1) * (.86f + .28f * g)); }
    case SHADE: { float y = clampf((p.y - 2.18f) / .74f, 0, 1), weave = noise(p.x * 60, p.y * 60, p.z * 60); float hot = expf(-powf((y - .42f) * 2.1f, 2));
      *glow = mul(v(1.02f, 1.00f, .80f), (.42f + .55f * hot) * (.93f + .10f * weave) * (y < .03f || y > .97f ? .6f : 1)); return hex(0xd9bd8c); }
    case STAND: *gloss = .22f; return hex(0x4a3524);
    case CASE: *gloss = .07f; return hex(0x55514f);
    case SCREEN: *gloss = .045f; *glow = v(.006f, .013f, .017f); return hex(0x0b1216);
    case KEYS: return hex(0x1d1b1c);
    case CHINA: *gloss = .06f; return hex(0xeadfcb);
    case COFFEE: *gloss = .06f; return hex(0x2e170c);
    case BOOK1: return mul(hex(0xb98e45), .85f + .25f * g);
    case BOOK2: return mul(hex(0x47696b), .85f + .25f * g);
    case BOOK3: return mul(hex(0xa04d38), .85f + .25f * g);
    case PAPER: return mul(hex(0xe2d3b4), .75f + .3f * noise(p.x * 2, p.y * 160, p.z * 2));
    case EBONY: *gloss = .08f; return hex(0x1b1412);
    case VARNISH: {
      V q = violin(p); float o = outline(q.x, q.y); *gloss = .10f;
      V c = mix(hex(0x7a3114), hex(0xb9602a), .25f + .6f * noise(q.x * 44, q.y * 2.4f, 1) * .6f + .4f * (1 - step3(-.22f, -.02f, o)));
      if (q.z > .14f && fabsf(o + .022f) < .004f) c = hex(0x24110a);
      float fx = fabsf(q.x) - .125f - .035f * sinf((q.y - .30f) * 13), fy = fabsf(q.y - .30f);
      if (q.z > .14f && ((fabsf(fx) < .011f && fy < .095f) || hypotf(fabsf(q.x) - .098f, q.y - .205f) < .018f || hypotf(fabsf(q.x) - .152f, q.y - .395f) < .021f)) c = hex(0x120806);
      return c; }
    case FUR: {
      int nap = part == 3 || (!part); V h = part == 3 ? napHead : sitHead, r = sub(p, h); (void)nap;
      float strand = noise(p.x * 80, p.y * 26, p.z * 80), soft = fbm(p.x * 5, p.y * 5, p.z * 5, 3);
      V orange = mix(hex(0xc87830), hex(0xe9a55c), .55f * strand + .45f * soft), dark = hex(0x9c521f), cream = mix(hex(0xe9d4b4), hex(0xfff2dc), strand);
      float band = 0, white = 0, head = len(v(r.x / .36f, r.y / .33f, r.z / .36f));
      if (part == 2) band = step3(.35f, .75f, sinf(p.x * 9 + p.y * 34 + soft * 3));
      else if (head < 1.05f && r.y < .42f) {
        band = r.y > .06f ? step3(.45f, .85f, cosf(r.x * 52)) * step3(.17f, .10f, fabsf(r.x)) * step3(.05f, .10f, r.y) : 0; // the marks on its forehead
        band = fmaxf(band, step3(.4f, .8f, sinf(r.y * 48 + 1 + fabsf(r.x) * 9)) * step3(.19f, .25f, fabsf(r.x)) * step3(.10f, .02f, r.y));
        white = step3(1.15f, .85f, len(v(r.x / .165f, (r.y + .11f) / .115f, 0)) + .25f * (soft - .5f)) * (r.z > 0);
        for (int s = -1; s < 2; s += 2) { float ex = r.x - s * (.20f + .04f), ey = r.y - .25f; if (part != 3 && r.z > .015f && r.z < .10f && hypotf(ex * 1.25f, ey * .72f) < .062f) return mix(hex(0xd98f78), orange, .25f); }
      } else {
        band = step3(.30f, .75f, sinf((part == 3 ? p.x * 21 - p.y * 5 : p.y * 26 + fabsf(r.x) * 7) + soft * 5)) * (part == 3 ? 1 : step3(.10f, .22f, fabsf(r.x)));
        if (part != 3) white = step3(1.2f, .85f, len(v(r.x / .17f, (r.y + .45f) / .30f, 0)) + .3f * (soft - .5f)) * (r.z > -.05f);
        if (part != 3 && r.y < -.63f) white = fmaxf(white, step3(.27f, .22f, fabsf(r.x)) * step3(-.62f, -.67f, r.y));
      }
      return mix(mix(orange, dark, band * .72f), cream, white); }
  }
  return v(.5f, .5f, .5f);
}
static V normal(V p, float e) {
  int k;
  float a = scene(add(p, v(e, -e, -e)), &k), b = scene(add(p, v(-e, -e, e)), &k), c = scene(add(p, v(-e, e, -e)), &k), d = scene(add(p, v(e, e, e)), &k);
  return norm(v(a - b - c + d, -a - b + c + d, -a + b - c + d));
}
// Light arriving straight from the lamp, and straight from the window.
static void direct(V p, V n, Dice *r, float *lamp, float *sky) {
  V a = add(LAMP, v((roll(r) - .5f) * .42f, (roll(r) - .5f) * .46f, (roll(r) - .5f) * .42f)), to = sub(a, p);
  float d2 = dot(to, to), up = fabsf(to.y) / sqrtf(d2), face = dot(n, to) / sqrtf(d2);
  *lamp = *sky = 0;
  if (part) face = (face + .3f) / 1.3f;
  if (face > 0 && seen(add(p, mul(n, .012f)), a)) *lamp = face * (.50f + 1.15f * up * up) * 3.1f / (d2 + .10f);
  a = v(2.05f + (roll(r) - .5f) * 2.6f, 3.06f + (roll(r) - .5f) * 2.3f, -.2f); to = sub(a, p); d2 = dot(to, to); face = dot(n, to) / sqrtf(d2);
  if (part) face = (face + .3f) / 1.3f;
  if (face > 0 && -to.z > 0 && seen(add(p, mul(n, .012f)), a)) *sky = face * (-to.z / sqrtf(d2)) * 1.9f / (d2 + .05f);
}
static V aim(V n, Dice *r) { // a random way out, more often straight on
  float a = 6.2832f * roll(r), z = 1 - 2 * roll(r), s = sqrtf(fmaxf(0, 1 - z * z));
  return norm(add(n, v(s * cosf(a), s * sinf(a), z)));
}
static float room0(V p) { return .20f + .10f * clampf(p.z, 0, 2); } // the rest of the room, behind you

static int shoot(V o, V d, Dice *r, V *lamp, V *sky) {
  int m = NONE; float t = walk(o, d, 20, &m);
  if (t < 0) return 0;
  V p = add(o, mul(d, t)), n = normal(p, part ? .006f : .0025f), glow; float gloss, L, S;
  if (dot(n, d) > 0) n = mul(n, -1);
  V c = paint(p, &n, m, &gloss, &glow); n = norm(n);
  direct(p, n, r, &L, &S);
  V a = mul(c, L), b = mul(c, S);
  // one bounce, so colour from the wall and desk reaches the shadows
  int keep = part, k = NONE; V w = aim(n, r), from = add(p, mul(n, .014f));
  part = 0; float u = walk(from, w, 9, &k);
  if (u > 0) {
    V q = add(from, mul(w, u)), qn = normal(q, .004f), g2; float gl; if (dot(qn, w) > 0) qn = mul(qn, -1);
    V qc = paint(q, &qn, k, &gl, &g2); qn = norm(qn); direct(q, qn, r, &L, &S); L = fminf(L, 1.1f); S = fminf(S, 1.1f);
    a = add(a, tint(c, add(mul(qc, L), mul(g2, .8f)))); b = add(b, tint(c, mul(qc, S + room0(q) * .5f))); a = add(a, tint(c, mul(qc, room0(q) * .85f)));
  } else if (u > -1.5f) { b = add(b, mul(c, room0(p))); a = add(a, mul(c, room0(p) * .8f)); }
  else b = add(b, mul(c, .55f));
  if (gloss > 0) { // polish
    float edge = powf(1 - fabsf(dot(n, d)), 5), k2 = gloss + (1 - gloss) * edge * .6f;
    V rd = sub(d, mul(n, 2 * dot(d, n))); rd = norm(add(rd, mul(aim(n, r), .07f)));
    u = walk(from, rd, 9, &k);
    if (u > 0) { V q = add(from, mul(rd, u)), qn = normal(q, .004f), g2; float gl; V qc = paint(q, &qn, k, &gl, &g2); direct(q, norm(qn), r, &L, &S); L = fminf(L, 1.5f); a = add(a, mul(add(mul(qc, L), g2), k2)); b = add(b, mul(qc, k2 * (S + room0(q)))); }
    else if (u < -1.5f) b = add(b, mul(v(1, 1, 1), k2 * 1.3f));
  }
  part = keep;
  *lamp = add(a, glow); *sky = m == SCREEN ? add(b, glow) : b;
  if (m == SHADE) *sky = add(*sky, mul(c, .05f));
  return 1;
}

static int W, Hh, samples;
static float *warm, *cool, *cover;
static atomic_int nextRow;
static void *work(void *unused) {
  (void)unused; part = job;
  for (int j; (j = atomic_fetch_add(&nextRow, 1)) < Hh;) for (int i = 0; i < W; i++) {
    Dice r = {(uint32_t)(hash(i, j, 77) * 4e9f) | 1}; V a = {0}, b = {0}; int hits = 0, k = j * W + i;
    for (int q = 0; q < 6; q++) roll(&r);
    for (int s = 0; s < samples; s++) {
      if (part && s == 6 && !hits) break; // empty air around a sprite
      V to = v((i + roll(&r)) / W * 6, 4.7f - (j + roll(&r)) / Hh * 4.7f, 0), x, y;
      if (!shoot(add(EYE, mul(norm(sub(to, EYE)), 11)), norm(sub(to, EYE)), &r, &x, &y)) continue;
      a = add(a, v(fminf(x.x, 3), fminf(x.y, 3), fminf(x.z, 3))); b = add(b, v(fminf(y.x, 3), fminf(y.y, 3), fminf(y.z, 3))); hits++;
    }
    cover[k] = (float)hits / samples;
    if (hits) { a = mul(a, 1.f / hits); b = mul(b, 1.f / hits); }
    memcpy(warm + 3 * k, &a, 12); memcpy(cool + 3 * k, &b, 12);
  }
  return 0;
}
static void save(const char *out, const char *name, V lamp, V sky) {
  char file[512]; snprintf(file, sizeof file, "%s-%s.pam", out, name);
  FILE *f = fopen(file, "wb"); if (!f) { perror(file); exit(1); }
  fprintf(f, "P7\nWIDTH %d\nHEIGHT %d\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n", W, Hh);
  const float *l = &lamp.x, *s = &sky.x;
  for (int k = 0; k < W * Hh; k++) {
    for (int c = 0; c < 3; c++) fputc((int)(clampf(curve(warm[3 * k + c] * l[c] + cool[3 * k + c] * s[c]), 0, 1) * 254 + hash(k, c, 3)), f);
    fputc((int)(cover[k] * 255 + .5f), f);
  }
  fclose(f);
}
int main(int n, char **a) {
  if (n < 6) { fprintf(stderr, "usage: room room|sit|tail|nap WIDTH SAMPLES THREADS OUT\n"); return 1; }
  job = !strcmp(a[1], "sit") ? 1 : !strcmp(a[1], "tail") ? 2 : !strcmp(a[1], "nap") ? 3 : 0;
  W = atoi(a[2]); Hh = W * 470 / 600; samples = atoi(a[3]);
  int threads = clampf(atoi(a[4]), 1, 32);
  warm = calloc((size_t)W * Hh * 3, 4); cool = calloc((size_t)W * Hh * 3, 4); cover = calloc((size_t)W * Hh, 4);
  if (!warm || !cool || !cover) return 1;
  sitHead = at(145, 214, .36f); napHead = at(113, 266, .46f); MUG = at(109, 424, .86f); MUG.y = DESK;
  pthread_t t[32];
  for (int i = 0; i < threads; i++) pthread_create(&t[i], 0, work, 0);
  for (int i = 0; i < threads; i++) pthread_join(t[i], 0);
  V bulb = v(1.18f, .73f, .38f), night = v(.085f, .125f, .215f), dusk = v(.42f, .47f, .62f), none = v(0, 0, 0);
  save(a[5], "night", bulb, night); save(a[5], "night-off", none, mul(night, 2.1f));
  save(a[5], "dusk", mul(bulb, .95f), dusk); save(a[5], "dusk-off", none, mul(dusk, 1.35f));
  return 0;
}
