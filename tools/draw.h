// Points, noise and colour, shared by place.c and room.c.
#pragma once
#include <math.h>
#include <stdint.h>

typedef struct { float x, y, z; } V;
static inline V v(float x, float y, float z) { return (V){x, y, z}; }
static inline V add(V a, V b) { return v(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline V sub(V a, V b) { return v(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline V mul(V a, float s) { return v(a.x * s, a.y * s, a.z * s); }
static inline V tint(V a, V b) { return v(a.x * b.x, a.y * b.y, a.z * b.z); }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V norm(V a) { return mul(a, 1 / sqrtf(dot(a, a) + 1e-12f)); }
static inline float clampf(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
static inline float mixf(float a, float b, float t) { return a + (b - a) * t; }
static inline V mix(V a, V b, float t) { return add(mul(a, 1 - t), mul(b, t)); }
static inline float step3(float a, float b, float x) { float t = clampf((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
static V hex(uint32_t c) { // sRGB to linear light
  float p[3];
  for (int i = 0; i < 3; i++) { float s = ((c >> (16 - 8 * i)) & 255) / 255.f; p[i] = s <= .04045f ? s / 12.92f : powf((s + .055f) / 1.055f, 2.4f); }
  return v(p[0], p[1], p[2]);
}

// ---- noise
static inline float hash(int x, int y, int z) {
  uint32_t h = (uint32_t)x * 374761393u + (uint32_t)y * 668265263u + (uint32_t)z * 1274126177u;
  h = (h ^ (h >> 13)) * 1274126177u;
  return (h ^ (h >> 16)) * (1 / 4294967296.f);
}
static float noise(float x, float y, float z) {
  float X = floorf(x), Y = floorf(y), Z = floorf(z), u = x - X, w = y - Y, t = z - Z;
  int i = X, j = Y, k = Z;
  u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w); t = t * t * (3 - 2 * t);
#define L(c) mixf(mixf(hash(i, j, c), hash(i + 1, j, c), u), mixf(hash(i, j + 1, c), hash(i + 1, j + 1, c), u), w)
  return mixf(L(k), L(k + 1), t);
#undef L
}
static float fbm(float x, float y, float z, int n) {
  float s = 0, a = .5f, t = 0;
  for (int i = 0; i < n; i++) { s += a * noise(x, y, z); t += a; a *= .5f; float q = x * 1.6f + z * 1.2f; z = z * 1.6f - x * 1.2f + 7; x = q + 3; y = y * 2 + 5; }
  return s / t;
}
static float curve(float x) { x = fmaxf(0, x); x = x < .6f ? x : .6f + .4f * (1 - expf(-(x - .6f) / .4f)); return x <= .0031308f ? 12.92f * x : 1.055f * powf(x, 1 / 2.4f) - .055f; }
