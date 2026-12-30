// Renders the company you keep on the walk: the cat from the room, a dog, the lantern, and whoever carries it,
// in a fedora and a long coat, with a violin on their back and an umbrella for all three.
//   cc -O3 -march=native -ffast-math -pthread tools/pets.c -o pets -lm
//   ./pets cat|dog|person|person-dry|umbrella|lantern night|dusk SAMPLES OUT.pam [FIRST COUNT]        (see tools/render.sh)
// Each has a skeleton, so any pose can turn into any other. The sheets are 8 across. The first is for every visit:
//   0-23 a walk, 24-39 a run, 40-47 from walking to resting, 48-71 resting, 72-79 turning towards you, to go back.
// The second is fetched later:
//   80-87 looking up, 88-111 a habit (a nod or the hat tipped, a paw washed, a head tilted), 112-119 a glance back, a meow or a bark.
// They face right, turned towards you. The person's hand holds the umbrella up; "person-dry" has it rolled up under an arm.
// The umbrella: 10 from rolled to open. The lantern: lit, then out.
#include <pthread.h>
#include <stdatomic.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "draw.h"

#define PI 3.14159265f
#define YAW .60f
enum { WALK = 24, RUN = 16, SETTLE = 8, REST = 24, TURN = 8, LOOK = 8, HABIT = 24, CALL = 8, ALL = 120 };
enum { CAT, DOG, YOU, LANTERN, UMBRELLA };
enum { FUR, NOSE, EYE, WHISKER, TONGUE, COLLAR, GOLD, IRON, GLASS, COAT, FELT, BAND, SCARF, SKIN, HAIR, BOOT, TROUSER, LEATHER, CASE, HORN, CLOTH };
static int who, dry, frames, samples, W, H; static float left, low, unit; // what a picture shows, and how many pixels to one of our units
static float moonlight, ambient;

static float len(V a) { return sqrtf(dot(a, a)); }
static float ball(V p, V r) { V a = v(p.x / r.x, p.y / r.y, p.z / r.z), b = v(a.x / r.x, a.y / r.y, a.z / r.z); float k = len(a); return k * (k - 1) / (len(b) + 1e-6f); }
static float along(V p, V a, V b) { V ba = sub(b, a); return clampf(dot(sub(p, a), ba) / (dot(ba, ba) + 1e-9f), 0, 1); }
static float stick(V p, V a, V b, float r0, float r1) { float h = along(p, a, b); return len(sub(p, mix(a, b, h))) - mixf(r0, r1, h); }
static float blend(float a, float b, float k) { float h = fmaxf(k - fabsf(a - b), 0) / k; return fminf(a, b) - h * h * k * .25f; }
static V tilt(V p, float a) { float c = cosf(a), s = sinf(a); return v(c * p.x + s * p.y, -s * p.x + c * p.y, p.z); } // nose up by a
static V turned(V p, float a) { float c = cosf(a), s = sinf(a); return v(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
static V bend(V a, V b, float l, float side) { // where the joint of a limb goes
  V d = sub(b, a); float D = len(d), h = sqrtf(fmaxf(l * l - D * D / 4, 0)), n = hypotf(d.x, d.y) + 1e-6f;
  return add(mul(add(a, b), .5f), v(-d.y / n * h * side, d.x / n * h * side, 0));
}

// ---- skeletons. Only numbers, so two can be mixed.
typedef struct {
  V pelvis, chest, head, hip[4], knee[4], heel[4], toe[4], tail[8], hand[2], elbow[2];
  float rp, rc, up, turn, roll, twist, ear[2], blink, pant, mouth, hem, pack;
} Rig;
static Rig rigs[ALL]; static float yaws[ALL], headSize = 1;
static Rig mixed(const Rig *a, const Rig *b, float t) { Rig r; const float *x = (const float *)a, *y = (const float *)b; float *z = (float *)&r; for (size_t i = 0; i < sizeof r / 4; i++) z[i] = mixf(x[i], y[i], t); return r; }

static void chain(V *out, V from, float a0, float a1, float seg, float wave, float phase, float side) { // a tail, or a scarf on the wind
  out[0] = from;
  for (int i = 1; i < 8; i++) { float k = i / 7.f, a = mixf(a0, a1, k) + wave * k * sinf(phase - i * .75f); out[i] = add(out[i - 1], mul(v(cosf(a), sinf(a), side * k * cosf(phase - i * .75f)), seg)); }
}
static V grip(const Rig *r) { return add(r->chest, v(.035f, .108f, -.205f)); } // the hand under the umbrella
static Rig stepping(float t) {
  Rig r = {0}; float a = 2 * PI * t;
  if (who == YOU) {
    float bob = -.021f * cosf(2 * a - 1.0f), late = -.021f * cosf(2 * a - 1.7f); // lowest just after a foot lands, highest as the other one passes
    r.pelvis = v(0, .42f + bob, 0); r.chest = v(.022f, .84f + bob, 0); r.twist = .036f * cosf(a); r.pack = .5f * sinf(2 * a - 2.4f); r.head = v(.050f, 1.090f + late * .8f, .008f * sinf(a)); r.up = -.03f + .02f * sinf(2 * a); r.turn = .16f; r.hem = sinf(a);
    for (int i = 0; i < 2; i++) {
      float u = fmodf(t + i * .5f, 1), x, y = .075f, pitch;
      if (u < .58f) { float k = u / .58f; x = mixf(.150f, -.150f, k); pitch = k < .15f ? mixf(.38f, 0, k / .15f) : k < .65f ? 0 : mixf(0, -.80f, (k - .65f) / .35f); y += k > .65f ? .055f * (k - .65f) / .35f : 0; }
      else { float k = (u - .58f) / .42f; x = mixf(-.150f, .150f, step3(0, 1, k)); y += .055f * (1 - k) + .050f * sinf(PI * k); pitch = mixf(-.80f, .38f, step3(.1f, .95f, k)); }
      r.hip[i] = v((i ? -1 : 1) * .024f * cosf(a), .42f + bob - (u > .58f ? .014f * sinf(PI * (u - .58f) / .42f) : 0), i ? -.072f : .072f); r.heel[i] = v(x, y, i ? -.068f : .068f); r.toe[i] = add(r.heel[i], v(.095f * cosf(pitch), -.036f + .095f * sinf(pitch), 0));
      r.knee[i] = bend(r.hip[i], r.heel[i], .190f, 1);
    }
    r.hand[0] = v(.335f, .715f, .185f); r.hand[0].y += late * .8f; float s = cosf(a - .35f); r.hand[1] = v(.03f + .19f * s, .53f + bob + .045f * s * s + .025f * fmaxf(s, 0), -.205f); if (!dry) r.hand[1] = grip(&r);
    chain(r.tail, v(-.07f, .945f + bob, .12f), PI * 1.06f, PI * .97f, .062f, .55f, a * 2, .25f);
  } else {
    int dog = who == DOG; float b1 = -.014f * cosf(2 * a - .7f - PI), b2 = -.014f * cosf(2 * a - .7f); // hips and chest fall in turn, like two balls bouncing
    r.pelvis = v(dog ? -.25f : -.235f, (dog ? .465f : .425f) + b2, .010f * sinf(a)); r.chest = v(.20f, (dog ? .485f : .430f) + b1, -.010f * sinf(a)); r.rp = dog ? .160f : .152f; r.rc = dog ? .182f : .156f;
    r.head = v(dog ? .40f : .375f, (dog ? .820f : .715f) + .014f * -cosf(2 * a - 1.5f - PI), .02f); r.up = (dog ? .04f : .01f) + .025f * sinf(2 * a - .5f); r.turn = .10f;
    static const float when[4] = {0, .5f, .75f, .25f}; // near hind, near front, far hind, far front: the order a real one walks in
    for (int i = 0; i < 4; i++) {
      int hind = i < 2; float u = fmodf(t + when[i], 1), x, y = .035f, k, reach = dog ? .150f : .140f, z = (i % 2 ? -1 : 1) * (dog ? .092f : .080f), fold = 0;
      if (u < .60f) { k = u / .60f; x = mixf(reach, -reach, k); fold = k > .8f ? (k - .8f) / .2f * .35f : 0; } else { k = (u - .60f) / .40f; x = mixf(-reach, reach, step3(0, 1, k)); y += (dog ? .090f : .075f) * sinf(PI * k); fold = mixf(.35f, 0, k) + .75f * sinf(PI * k); }
      float x0 = hind ? r.pelvis.x - .015f : r.chest.x + .015f;
      r.hip[i] = v(x0, (hind ? r.pelvis.y - .02f : r.chest.y - .045f) + (u < .6f ? .012f : -.012f) * sinf(PI * (u < .6f ? u / .6f : (u - .6f) / .4f)), z); r.toe[i] = v(x0 + x + (hind ? -.01f : .015f), y, z);
      r.heel[i] = add(r.toe[i], hind ? v(-.075f - .02f * fold, .095f + .035f * fold, 0) : v(-.022f - .055f * fold, .070f + .015f * fold, 0));
      r.knee[i] = bend(r.hip[i], r.heel[i], hind ? (dog ? .185f : .165f) : (dog ? .180f : .158f), hind ? 1 : -1);
    }
    for (int k = 0; k < 2; k++) r.ear[k] = .5f * sinf(2 * a - .8f + k * .3f);
    if (dog) { chain(r.tail, v(-.385f, .545f + b2, 0), 2.45f, 1.55f, .052f, .10f, a * 2, 0); for (int i = 1; i < 8; i++) r.tail[i].z = .16f * sinf(2 * a - i * .15f) * i / 7.f; r.pant = .75f + .25f * sinf(4 * a); }
    else chain(r.tail, v(-.365f, .485f + b2, 0), 2.75f, 1.05f, .078f, .32f, a, .10f);
  }
  return r;
}
// Two beats a cycle for a person, with both feet off the ground between them. The animals gallop: hind feet, front feet, and a jump.
static Rig running(float t) {
  Rig r = stepping(t); float a = 2 * PI * t;
  if (who == YOU) {
    float bob = -.034f * cosf(2 * a - 2.26f), late = -.034f * cosf(2 * a - 2.9f);
    r.pelvis = v(0, .405f + bob, 0); r.chest = v(.070f, .825f + bob, 0); r.head = v(.125f, 1.072f + late * .8f, .008f * sinf(a)); r.up = -.05f + .03f * sinf(2 * a); r.twist = .055f * cosf(a); r.hem = 1.7f * sinf(a); r.pack = .9f * sinf(2 * a - 3.2f);
    for (int i = 0; i < 2; i++) {
      float u = fmodf(t + i * .5f, 1), x, y = .075f, pitch;
      if (u < .36f) { float k = u / .36f; x = mixf(.200f, -.200f, k); pitch = k < .2f ? mixf(.25f, 0, k / .2f) : k < .55f ? 0 : mixf(0, -.95f, (k - .55f) / .45f); y += k > .55f ? .065f * (k - .55f) / .45f : 0; }
      else { float k = (u - .36f) / .64f; x = mixf(-.200f, .200f, step3(.05f, .95f, k)); y += .065f * (1 - k) + .165f * sinf(PI * powf(k, .8f)); pitch = k < .35f ? mixf(-.95f, -1.45f, k / .35f) : mixf(-1.45f, .25f, step3(.35f, 1, k)); }
      r.hip[i] = v((i ? -1 : 1) * .032f * cosf(a), .405f + bob, i ? -.072f : .072f); r.heel[i] = v(x, y, i ? -.066f : .066f); r.toe[i] = add(r.heel[i], v(.095f * cosf(pitch), -.036f + .095f * sinf(pitch), 0));
      r.knee[i] = bend(r.hip[i], r.heel[i], .192f, 1);
    }
    r.hand[0] = v(.335f, .715f + late * .8f, .185f); float s = cosf(a - .25f); r.hand[1] = dry ? v(.09f + .17f * s, .60f + bob + .07f * s, -.215f) : grip(&r);
    chain(r.tail, v(-.005f, .925f + bob, .12f), PI * 1.02f, PI * .98f, .062f, .75f, a * 2, .25f);
    return r;
  }
  int dog = who == DOG; float up = cosf(2 * PI * (t - .20f)), front = cosf(2 * PI * (t - .66f)), gather = sinf(2 * PI * (t - .02f));
  r.pelvis = v((dog ? -.25f : -.235f) + .035f * gather, (dog ? .475f : .435f) - .045f * up, 0); r.chest = v(.20f - .015f * gather, (dog ? .500f : .445f) - .050f * front, 0);
  r.head = v((dog ? .41f : .39f) - .010f * gather, (dog ? .815f : .700f) - .036f * cosf(2 * PI * (t - .74f)), .02f); r.up = -.02f + .07f * cosf(2 * PI * (t - .42f)); r.turn = .10f;
  static const float when[4] = {0, .90f, .55f, .44f};
  for (int i = 0; i < 4; i++) {
    int hind = i < 2; float u = fmodf(t + when[i], 1), x, y = .035f, k, reach = dog ? .215f : .200f, z = (i % 2 ? -1 : 1) * (dog ? .088f : .076f), fold;
    if (u < .32f) { k = u / .32f; x = mixf(reach, -reach, k); fold = k > .7f ? (k - .7f) / .3f * .4f : 0; } else { k = (u - .32f) / .68f; x = mixf(-reach, reach, step3(.08f, .92f, k)); y += (dog ? .150f : .130f) * sinf(PI * k); fold = mixf(.4f, 0, k) + 1.0f * sinf(PI * k); }
    float x0 = hind ? r.pelvis.x + .02f : r.chest.x + .015f;
    r.hip[i] = v(x0 - (hind ? .02f : 0), hind ? r.pelvis.y - .02f : r.chest.y - .045f, z); r.toe[i] = v(x0 + x, y, z);
    r.heel[i] = add(r.toe[i], hind ? v(-.075f - .02f * fold, .095f + .035f * fold, 0) : v(-.022f - .055f * fold, .070f + .015f * fold, 0));
    r.knee[i] = bend(r.hip[i], r.heel[i], hind ? (dog ? .190f : .170f) : (dog ? .185f : .163f), hind ? 1 : -1);
  }
  for (int k = 0; k < 2; k++) r.ear[k] = 1.0f * cosf(2 * PI * (t - .50f) + k * .25f) + (dog ? .35f : -.2f);
  if (dog) { chain(r.tail, v(r.pelvis.x - .135f, r.pelvis.y + .08f, 0), 2.75f, 2.35f, .054f, .35f, a, .05f); r.pant = 1.2f; }
  else chain(r.tail, v(r.pelvis.x - .130f, r.pelvis.y + .06f, 0), 2.95f, 2.45f, .078f, .45f, a, .05f);
  return r;
}
static Rig resting(float u, int f, float look) {
  Rig r = {0}; float a = 2 * PI * u, breath = sinf(a);
  r.blink = f == 17 ? 1 : f == 16 || f == 18 ? .5f : 0;
  if (who == YOU) {
    float b = .005f * breath; float sway = .012f * sinf(a); r.pelvis = v(sway * .4f, .425f, sway); r.chest = v(.005f, .845f + b, -sway * .4f); r.pack = .15f * breath; r.head = v(.030f - .03f * look, 1.097f + b * 1.3f, -sway * .5f); r.up = .02f + .012f * breath + .52f * look; r.turn = .34f - .12f * look; r.hem = .15f * breath;
    for (int i = 0; i < 2; i++) { r.hip[i] = v(sway * .4f, .42f, sway + (i ? -.072f : .072f)); r.heel[i] = v(i ? -.035f : .025f, .075f, i ? -.080f : .080f); r.toe[i] = add(r.heel[i], v(.092f, -.036f, i ? -.01f : .02f)); r.knee[i] = bend(r.hip[i], r.heel[i], .180f, 1); }
    r.hand[0] = v(.335f, .715f, .185f); r.hand[1] = dry ? v(.035f, .515f + b, -.215f) : grip(&r);
    chain(r.tail, v(-.07f, .945f + b, .13f), PI * 1.36f, PI * 1.43f, .052f, .20f, a, .10f);
    return r;
  }
  int dog = who == DOG; float b = .006f * breath, s = dog ? 1.10f : 1;
  r.pelvis = v(-.115f * s, .195f * s, 0); r.chest = v(.045f * s, .440f * s + b, 0); r.rp = .198f * s; r.rc = (.150f + .003f * breath) * s;
  r.head = v(.125f * s - .035f * look, (dog ? .735f : .725f) * s + b * 1.4f, .025f); r.up = .02f + .015f * breath + (dog ? .50f : .46f) * look; r.turn = .42f - .20f * look;
  for (int i = 0; i < 4; i++) {
    int hind = i < 2; float z = i % 2 ? -1 : 1;
    if (hind) { r.hip[i] = v(-.12f * s, .20f * s, z * .115f * s); r.knee[i] = v(.045f * s, .205f * s, z * .170f * s); r.heel[i] = v(-.035f * s, .060f, z * .175f * s); r.toe[i] = v(.105f * s, .036f, z * .185f * s); }
    else { r.hip[i] = v(.075f * s, .400f * s + b, z * .080f * s); r.knee[i] = v(.085f * s, .245f * s, z * .083f * s); r.heel[i] = v(.120f * s, .090f, z * .078f * s); r.toe[i] = v(.150f * s, .036f, z * .078f * s); }
  }
  if (dog) {
    for (int i = 0; i < 8; i++) { float k = i / 7.f, w = sinf(a * 3 - i * .3f); r.tail[i] = v(-.29f - .27f * k, .10f + .20f * k * k, .03f + .20f * k * w); }
    r.ear[0] = r.ear[1] = .08f * sinf(a); r.pant = .7f + .3f * sinf(a * 3);
  } else {
    for (int i = 0; i < 8; i++) { float k = i / 7.f, w = sinf(a - i * .55f); r.tail[i] = v(-.26f - .34f * sinf(k * 1.9f), .065f + k * k * (.10f + .09f * w), .02f + .30f * k * k); }
    r.ear[0] = f == 9 ? 1 : f == 8 || f == 10 ? .5f : 0;
  }
  return r;
}
static float bell(float k, float in, float out) { return step3(0, in, k) * step3(1, out, k); }
static Rig habit(int f) { // something each of them does now and then, and when you say hello
  Rig r = resting((float)f / HABIT, 0, 0); float k = (f + .5f) / HABIT, b = bell(k, .32f, .68f);
  if (who == YOU) {
    float nod = bell(k, .55f, .60f); if (!dry) b = 0; V up = v(.200f, 1.200f - .02f * nod, -.215f); r.hand[1] = add(mix(r.hand[1], up, b), v(.10f * sinf(PI * b), 0, -.05f * sinf(PI * b)));
    r.up -= .20f * nod; r.chest.x += .014f * nod; r.head.x += .022f * nod; r.blink = nod > .75f;
  } else if (who == CAT) {
    float lick = sinf(k * 6 * PI) * b; r.head = add(r.head, v(.020f * b, -.045f * b + .012f * lick, .03f * b)); r.up -= (.20f + .10f * lick) * b; r.roll = .16f * b; r.blink = b > .5f;
    V mouth = add(r.head, v(.215f, -.150f + .025f * lick, .115f)); r.toe[2] = mix(r.toe[2], mouth, b); r.heel[2] = mix(r.heel[2], add(mouth, v(-.045f, -.075f, .012f)), b); r.knee[2] = mix(r.knee[2], v(.190f, .330f, .125f), b);
  } else {
    r.roll = .42f * bell(k, .22f, .75f); r.head = add(r.head, v(.012f * b, .012f * b, .025f * b)); r.up += .05f * b; r.ear[0] += .25f * b; r.ear[1] -= .15f * b;
    V paw = v(.265f, .235f + .025f * sinf(k * 4 * PI), .100f); r.toe[2] = mix(r.toe[2], paw, b); r.heel[2] = mix(r.heel[2], add(paw, v(-.050f, .045f, 0)), b); r.knee[2] = mix(r.knee[2], v(.150f, .325f, .10f), b);
  }
  return r;
}
static Rig calling(int f) {
  Rig r = resting(0, 0, 0); float k = (f + .5f) / CALL, e = bell(k, .30f, .38f);
  if (who == YOU) { float g = step3(0, 1, (f + 1.f) / CALL); r.turn += 1.45f * g; r.up -= .10f * g; r.head.x -= .012f * g; r.twist = -.02f * g; } // back at the other two
  else if (who == CAT) { r.up += .24f * e; r.head.y += .012f * e; r.mouth = e; r.blink = e > .75f; }
  else { r.up += .30f * e; r.head = add(r.head, v(.030f * e, .026f * e, 0)); r.chest.y += .012f * e; r.pant = .5f + 2.6f * e; r.ear[0] = r.ear[1] = .55f * e; }
  return r;
}
static void setup(void) {
  headSize = who == YOU ? 1.10f : 1; for (int f = 0; f < ALL; f++) yaws[f] = who == LANTERN || who == UMBRELLA ? 0 : YAW;
  Rig stand = stepping(0), sit = resting(0, 0, 0);
  for (int f = 0, k; f < ALL; f++) {
    if ((k = f) < WALK) rigs[f] = stepping((float)k / WALK);
    else if ((k -= WALK) < RUN) rigs[f] = running((float)k / RUN);
    else if ((k -= RUN) < SETTLE) { float t = (k + 1) / (SETTLE + 1.f), e = t - 1; rigs[f] = mixed(&stand, &sit, mixf(step3(0, 1, t), 1 + 2.5f * e * e * e + 1.5f * e * e, t)); } // a little too far, and back
    else if ((k -= SETTLE) < REST) rigs[f] = resting((float)k / REST, k, 0);
    else if ((k -= REST) < TURN) { float t = (k + 1) / (float)TURN; rigs[f] = stepping(t * .30f); yaws[f] = mixf(YAW, who == YOU ? 1.06f : 1.50f, t); } // the lantern has to pass in front
    else if ((k -= TURN) < LOOK) rigs[f] = resting(k < 4 ? 0 : .08f * (k - 4), 0, k < 4 ? step3(0, 1, (k + 1) / 4.f) : 1);
    else if ((k -= LOOK) < HABIT) { rigs[f] = habit(k); if (who == YOU) yaws[f] = mixf(YAW, 1.0f, bell((k + .5f) / HABIT, .32f, .68f)); } // towards you
    else rigs[f] = calling(k - HABIT);
  }
  if (who == YOU) for (int f = 0; f < ALL; f++) for (int k = 0; k < 2; k++) {
    V sh = add(rigs[f].chest, v(-.005f + (k ? 1 : -1) * rigs[f].twist, 0, k ? -.155f : .155f)); V mid = bend(sh, rigs[f].hand[k], k ? .180f : .205f, -1); mid.z += k ? (dry ? -.02f : -.05f) : dry ? .065f : .03f; if (k && !dry) mid = add(sh, v(.090f, -.135f, -.065f)); rigs[f].elbow[k] = mid;
  }
}

// ---- which part was hit, so the coat's marks move with the body
static _Thread_local int frame, tag; static _Thread_local float tagAt; enum { BODY, LEG, TAIL, HEAD, EARS };
#define PART(dist, what) do { float e_ = dist; if (e_ < d) { d = e_; *m = what; } } while (0)

static V inHead(V p, const Rig *s) { V q = tilt(turned(sub(p, s->head), s->turn), s->up); float c = cosf(s->roll), n = sinf(s->roll); return mul(v(q.x, c * q.y - n * q.z, n * q.y + c * q.z), 1 / headSize); }
static float headOf(V p, const Rig *s, int *m, int *t) {
  V q = inHead(p, s), c = v(q.x, q.y, fabsf(q.z)); float side = q.z < 0 ? -1 : 1; int k = q.z < 0; float d, e; *m = FUR; *t = HEAD;
  if (who == CAT) {
    d = ball(q, v(.200f, .182f, .222f));
    d = blend(d, ball(sub(c, v(.090f, -.070f, .105f)), v(.100f, .085f, .098f)), .06f); // cheeks
    d = blend(d, ball(sub(c, v(.182f, -.072f, .034f)), v(.052f, .042f, .046f)), .025f); // where the whiskers grow
    d = blend(d, ball(sub(q, v(.165f, -.112f, 0)), v(.045f, .032f, .045f)), .03f);
    V a = sub(c, v(-.015f, .115f, .128f)); a.x += .25f * a.y * s->ear[k]; a.x *= 1.6f;
    e = stick(a, v(0, 0, 0), v(.01f, .165f, .055f), .088f, .010f);
    e = fmaxf(e, -stick(sub(a, v(.085f, .005f, .002f)), v(0, 0, 0), v(-.03f, .130f, .045f), .062f, .004f)) * .62f;
    if (e < d) *t = EARS;
    d = blend(d, e, .03f);
    if (s->mouth > .05f) d = fmaxf(d, -ball(sub(q, v(.205f, -.106f - .012f * s->mouth, 0)), v(.055f, .010f + .026f * s->mouth, .030f)));
    PART(ball(sub(q, v(.228f, -.044f, 0)), v(.017f, .013f, .021f)), NOSE);
    PART(ball(sub(c, v(.143f, .008f, .098f)), v(.057f, .062f, .060f)), EYE);
    for (int i = 0; i < 3; i++) { V w0 = v(.205f, -.066f - .008f * i, .060f), w1 = v(.150f, -.030f - .045f * i, .290f); PART(stick(c, w0, w1, .0036f, .0018f), WHISKER); }
  } else {
    d = ball(q, v(.195f, .180f, .192f));
    d = blend(d, ball(sub(q, v(.085f, .060f, 0)), v(.105f, .090f, .150f)), .05f);
    d = blend(d, stick(v(q.x, q.y * 1.08f, q.z * .92f), v(.10f, -.070f, 0), v(.250f, -.078f, 0), .110f, .080f), .06f);
    d = blend(d, ball(sub(c, v(.245f, -.092f, .035f)), v(.065f, .052f, .050f)), .03f);
    float open = .018f + .022f * s->pant; // a mouth, and what hangs out of it
    d = fmaxf(d, -(fmaxf(fabsf(q.y + .137f + (q.x - .2f) * .22f) - open * .45f, fmaxf(.165f - q.x, fabsf(q.z) - .075f))));
    d = blend(d, ball(sub(q, v(.200f, -.158f - open * .5f, 0)), v(.090f, .026f, .058f)), .012f);
    V u = sub(q, v(.262f, -.150f - .030f * s->pant, .004f)); PART(ball(u, v(.050f, .040f + .016f * s->pant, .036f)), TONGUE);
    float sw = s->ear[k];
    V a0 = v(-.030f, .115f, .150f), a1 = v(-.045f - .035f * sw, .000f, .212f + .02f * sw), a2 = v(-.030f - .085f * sw, -.125f + .03f * fabsf(sw), .208f + .03f * sw);
    e = blend(stick(v(c.x, c.y, c.z), a0, a1, .042f, .064f), stick(c, a1, a2, .064f, .070f), .03f);
    float n = (c.z - mixf(.150f, .213f, clampf((.115f - c.y) / .115f, 0, 1))); e = fmaxf(e, fabsf(n) - .024f) * .8f;
    if (e < d) *t = EARS;
    d = blend(d, e, .018f);
    PART(ball(sub(q, v(.322f, -.036f, 0)), v(.036f, .029f, .040f)), NOSE);
    PART(ball(sub(c, v(.150f, .038f, .084f)), v(.041f, .047f, .042f)), EYE);
  }
  (void)side; return d;
}
static float animal(V p, const Rig *s, int *m) {
  int dog = who == DOG; float d, e; *m = FUR; tag = BODY; tagAt = 0;
  d = stick(p, s->pelvis, s->chest, s->rp, s->rc);
  for (int i = 0; i < 4; i++) {
    int hind = i < 2; float r = dog ? .056f : .050f;
    e = stick(p, s->hip[i], s->knee[i], hind ? .102f : .082f, r * 1.12f);
    e = blend(e, stick(p, s->knee[i], s->heel[i], r * 1.12f, r * .80f), .035f);
    e = blend(e, stick(p, s->heel[i], add(s->toe[i], v(-.01f, .008f, 0)), r * .80f, r * .82f), .025f);
    V t = sub(p, add(s->toe[i], v(.018f, .004f, 0))); float paw = ball(t, v(.068f, .042f, .054f));
    paw = fmaxf(paw, -(stick(v(t.x, t.y, fabsf(t.z)), v(.05f, .0f, .018f), v(.09f, .03f, .018f), .005f, .005f)));
    e = blend(e, paw, .022f);
    if (e < d) { tag = LEG; tagAt = len(sub(p, s->toe[i])); }
    d = blend(d, e, .055f);
  }
  e = 9; float at = 0;
  for (int i = 0; i < 7; i++) { float k0 = i / 7.f, k1 = (i + 1) / 7.f, r0 = dog ? .046f + .018f * sinf(k0 * 2.6f) : .046f, r1 = dog ? .046f + .018f * sinf(k1 * 2.6f) : .046f; if (dog && i == 6) r1 = .022f; float g = stick(p, s->tail[i], s->tail[i + 1], r0, r1); if (g < e) at = (i + along(p, s->tail[i], s->tail[i + 1])) / 7; e = blend(e, g, .015f); }
  if (e < d) { tag = TAIL; tagAt = at; }
  d = blend(d, e, .035f);
  V throat = add(s->head, turned(v(-.045f, -.085f, 0), -s->turn)); e = stick(p, add(s->chest, v(.01f, .03f, 0)), throat, s->rc * .82f, dog ? .125f : .118f);
  if (e < d) tag = BODY;
  d = blend(d, e, .07f);
  int hm, ht; float h = headOf(p, s, &hm, &ht);
  if (hm != FUR && h < d) { *m = hm; return h; }
  if (h < d) tag = ht;
  d = blend(d, h, .035f);
  if (d < .05f) { float g = noise(p.x * 46, p.y * 46, p.z * 46), f = noise(p.x * 115, p.y * 80, p.z * 115); d += .005f * (g - .5f) + .0055f * (f - .5f); } // short, soft fur
  if (dog) { // a red collar with a tag
    V a = add(s->chest, v(.01f, .03f, 0)), ax = norm(sub(throat, a)), q = sub(p, mix(a, throat, .62f)); float y = dot(q, ax), r = len(sub(q, mul(ax, y))) - .139f;
    e = hypotf(fmaxf(fabsf(r) - .006f, 0), fmaxf(fabsf(y) - .017f, 0)) - .007f; if (e < d) { d = e; *m = COLLAR; }
    V fw = norm(sub(v(1, -.2f, .55f), mul(ax, dot(v(1, -.2f, .55f), ax)))); e = ball(sub(p, add(mix(a, throat, .62f), add(mul(fw, .158f), v(0, -.040f, 0)))), v(.024f, .026f, .024f)); if (e < d) { d = e; *m = GOLD; }
  }
  return d;
}

// ---- the one with the lantern
static float person(V p, const Rig *s, int *m) {
  float d = 9, e; *m = COAT;
  for (int i = 0; i < 2; i++) {
    PART(fmaxf(blend(stick(p, s->hip[i], s->knee[i], .072f, .058f), stick(p, s->knee[i], s->heel[i], .058f, .046f), .03f), p.y - .30f), TROUSER);
    V ax = norm(sub(s->toe[i], s->heel[i])); V a = add(s->heel[i], v(0, -.022f, 0));
    e = stick(p, a, add(s->toe[i], mul(ax, .012f)), .053f, .045f); e = blend(e, stick(p, add(s->heel[i], mul(norm(sub(s->knee[i], s->heel[i])), .050f)), a, .056f, .053f), .02f); PART(e, BOOT);
  }
  V c = s->chest, q = sub(p, v(mixf(s->pelvis.x, c.x, clampf((p.y - s->pelvis.y) / (c.y - s->pelvis.y), 0, 1.1f)), c.y - .845f, 0)); // stands up straight in here
  float R = hypotf(q.x, q.z * .92f), turnAt = atan2f(q.z, q.x);
  float skirt = clampf((.590f - q.y) / .32f, 0, 1.1f), kick = s->hem * .030f * skirt;
  float rr = hypotf(q.x + .018f * skirt - kick, q.z * .90f), wide = .128f + .046f * skirt * (1.15f - .15f * skirt) + .007f * skirt * sinf(turnAt * 7 + s->hem * 1.2f);
  float coat = fmaxf(rr - wide, fmaxf(q.y - .600f, .225f + .010f * sinf(turnAt * 3 + s->hem) - q.y)) * .82f;
  for (int i = 0; i < 2; i++) coat = blend(coat, fmaxf(stick(p, s->hip[i], s->knee[i], .090f, .084f), .215f - q.y), .06f); // the cloth goes over the knees
  { float gap = .004f + .11f * step3(.50f, .22f, q.y); coat = fmaxf(coat, -fmaxf(fabsf(q.z - .012f) - gap * .5f, fmaxf(q.y - .50f, .04f - q.x)) * .8f); } // it hangs open in front
  coat = fmaxf(coat, -fmaxf(rr - wide + .022f, q.y - .32f)); // it is hollow at the hem
  float torso = blend(ball(sub(q, v(0, .775f, 0)), v(.135f, .155f, .172f)), ball(sub(q, v(.004f, .640f, 0)), v(.128f, .120f, .148f)), .08f);
  coat = blend(coat, torso, .035f);
  for (int k = 0; k < 2; k++) {
    V sh = add(c, v(-.005f + (k ? 1 : -1) * s->twist, .000f, k ? -.140f : .140f)); e = blend(stick(p, sh, s->elbow[k], .070f, .058f), stick(p, s->elbow[k], mix(s->elbow[k], s->hand[k], .80f), .058f, .053f), .03f);
    coat = blend(coat, e, .028f);
    PART(stick(p, mix(s->elbow[k], s->hand[k], .72f), mix(s->elbow[k], s->hand[k], .84f), .058f, .060f), LEATHER);
    V h = sub(p, s->hand[k]); e = ball(h, v(.042f, .046f, .040f)); e = blend(e, ball(sub(h, v(.018f, .022f, .022f)), v(.022f, .016f, .016f)), .012f); if (!k) e = blend(e, ball(sub(h, v(.012f, -.024f, .012f)), v(.030f, .020f, .034f)), .010f); PART(e, SKIN);
  }
  if (coat < .05f) coat += .0045f * (noise(p.x * 60, p.y * 60, p.z * 60) - .5f) + .006f * (fbm(q.x * 7, q.y * 3, q.z * 7, 2) - .5f);
  PART(coat, COAT);
  // belt and buttons
  e = fmaxf(hypotf(q.x + .002f, q.z * .90f) - .1395f, fabsf(q.y - .588f) - .019f) * .8f; PART(e, LEATHER);
  PART(ball(sub(v(q.x, q.y, q.z), v(.139f, .588f, .020f)), v(.012f, .025f, .024f)), GOLD);
  for (int i = 0; i < 2; i++) for (int k = 0; k < 2; k++) PART(ball(sub(q, v(i ? .134f : .126f, i ? .690f : .780f, k ? .062f : -.022f)), v(.012f, .015f, .015f)), GOLD);
  // the violin, in its case, on their back
  { V a = v(-.215f, .505f, .03f), b = v(-.225f, 1.02f, -.03f), k = v((q.x + .215f) * 1.55f - .215f, q.y, q.z + s->pack * .10f * (.98f - q.y));
    e = stick(k, a, v(-.215f, .60f, .02f), .118f, .104f); e = blend(e, stick(k, v(-.215f, .67f, .01f), v(-.22f, .72f, .0f), .092f, .082f), .035f); e = blend(e, stick(k, v(-.22f, .78f, 0), b, .046f, .040f), .06f); e *= .72f;
    if (e < .03f) e = fmaxf(e, -(fabsf(q.x + .238f) - .0022f)); PART(e, CASE); }
  if (dry) { // the umbrella, rolled up and tucked under the arm
    V a = add(c, v(.215f, -.105f, .205f)), b = add(c, v(-.420f, -.245f, .215f)); float h = along(p, a, b), wrap = .030f + .016f * sinf(PI * clampf((h - .16f) / .80f, 0, 1));
    e = len(sub(p, mix(a, b, h))) - (h < .16f ? .013f : wrap); if (e < .03f && h > .16f) e += .004f * sinf(atan2f(p.z - mix(a, b, h).z, p.y - mix(a, b, h).y) * 5 + h * 16); if (e * .8f < d) { d = e * .8f; *m = h < .16f ? LEATHER : h > .52f && h < .58f ? LEATHER : CLOTH; }
    V k = sub(p, add(a, v(.012f, -.030f, 0))); PART(fmaxf(hypotf(hypotf(k.x, k.y) - .032f, k.z) - .013f, -k.x - .012f), LEATHER); }
  // the scarf: round the neck, and one long end
  V n = sub(p, add(c, v(.010f, .108f, 0))); float ring = hypotf(hypotf(n.x * 1.02f, n.z * .92f) - .088f, n.y * .80f + .10f * n.x) - .053f;
  ring = blend(ring, ball(sub(n, v(-.035f, -.028f, .112f)), v(.052f, .050f, .044f)), .02f);
  float loose = 9, at = 0; for (int i = 0; i < 7; i++) { V a = s->tail[i], b = s->tail[i + 1], w = p; float h = along(p, a, b), z = mixf(a.z, b.z, h); w.z = z + (p.z - z) * 1.75f; float g = stick(w, a, b, .040f + .002f * i, .042f + .002f * i) * .62f; if (g < loose) at = (i + h) / 7; loose = blend(loose, g, .012f); }
  if (at > .93f) loose = fmaxf(loose, .010f - fabsf(fmodf(fabsf(p.y * 60 + p.x * 20), 1.f) - .5f) * .04f);
  if (ring < .04f || loose < .04f) { float knit = .0045f * sinf((p.y * .8f + p.x * .55f) * 190) * sinf((p.x * .8f - p.y * .55f) * 95); ring += knit; loose += knit; }
  if (fminf(ring, loose) < d) { tagAt = loose < ring ? at : 0; }
  PART(blend(ring, loose, .03f), SCARF);
  // the head
  float body = d; int was = *m; d = 9;
  V h = inHead(p, s), f = v(h.x, h.y, fabsf(h.z));
  e = ball(h, v(.156f, .160f, .150f)); e = blend(e, ball(sub(f, v(.070f, -.062f, .060f)), v(.085f, .075f, .080f)), .05f); e = blend(e, ball(sub(h, v(.163f, -.022f, 0)), v(.024f, .022f, .022f)), .022f); e = blend(e, ball(sub(f, v(-.010f, -.018f, .150f)), v(.024f, .034f, .016f)), .012f); PART(e, SKIN);
  e = ball(h, v(.170f, .172f, .163f)); e = fmaxf(e, fmaxf(h.x - .030f + .9f * fmaxf(0, -h.y - .005f) + (f.z > .1f ? .018f : 0), -h.y - .125f)); e = blend(e, ball(sub(h, v(.100f, .108f, .030f)), v(.050f, .030f, .070f)), .02f); e = blend(e, ball(sub(f, v(.040f, .020f, .138f)), v(.024f, .052f, .020f)), .02f); if (e < .03f) e += .006f * sinf(h.y * 60 + h.z * 130 + h.x * 40); PART(e * .8f, HAIR);
  PART(ball(sub(f, v(.143f, -.012f, .062f)), v(.021f, .039f, .029f)), EYE);
  // the fedora
  V t = tilt(sub(h, v(-.012f, .104f, 0)), .05f); float B = hypotf(t.x * .96f, t.z * 1.04f), curl = -.030f * step3(.12f, .27f, t.x) + .034f * step3(-.10f, -.26f, t.x) + .020f * step3(.12f, .25f, fabsf(t.z));
  float brim = (hypotf(fmaxf(B - .240f, 0), fmaxf(fabsf(t.y - curl) - .004f, 0)) - .0075f) * .75f;
  float high = .158f + .022f * step3(-.10f, .12f, t.x) - .050f * expf(-t.z * t.z * 420) * step3(.16f, .02f, fabsf(t.x)), rad = .168f - .24f * fmaxf(t.y, 0) * fmaxf(t.y, 0) * 2.2f - .030f * expf(-powf((t.x - .085f) * 12, 2)) * step3(.08f, .19f, t.y) * step3(.03f, .09f, fabsf(t.z));
  float crown = fmaxf(B - rad, fmaxf(t.y - high, -t.y - .02f)); crown = crown < 0 ? crown : crown; crown = (blend(crown, ball(sub(t, v(0, .080f, 0)), v(.140f, .080f, .140f)), .02f)) * .72f;
  e = blend(brim, crown, .022f); if (e < d) { d = e; *m = t.y > curl + .012f && t.y < .058f + curl * .3f && B < .186f ? BAND : FELT; }
  { V a = sub(t, v(.015f, .040f, .172f)); PART(stick(v(a.x, a.y, a.z * 2.4f), v(0, 0, 0), v(-.075f, .135f, .012f), .017f, .004f) * .5f, HORN); } // a feather in the band
  d *= headSize; if (body < d) { d = body; *m = was; }
  return d;
}
static float disc(V p, float y, float r, float h) { float a = hypotf(p.x, p.z) - r, b = fabsf(p.y - y) - h; return fminf(fmaxf(a, b), 0) + hypotf(fmaxf(a, 0), fmaxf(b, 0)) - .012f; }
static float lantern(V p, int *m) {
  float d = disc(p, .06f, .23f, .045f); d = fminf(d, disc(p, .13f, .17f, .03f)); d = fminf(d, disc(p, .66f, .17f, .02f));
  float r = hypotf(p.x, p.z), cone = fmaxf((r - .20f + (p.y - .69f) * .85f) * .75f, fmaxf(.69f - p.y, p.y - .85f)); d = fminf(d, cone);
  d = fminf(d, disc(p, .87f, .055f, .03f));
  for (int i = 0; i < 4; i++) { float a = PI / 4 + i * PI / 2 + .3f; d = fminf(d, stick(p, v(.19f * cosf(a), .13f, .19f * sinf(a)), v(.17f * cosf(a), .66f, .17f * sinf(a)), .014f, .014f)); }
  float ring = hypotf(hypotf(p.x, p.y - .97f) - .13f, p.z) - .014f; d = fminf(d, ring);
  *m = IRON; float g = ball(sub(p, v(0, .39f, 0)), v(.165f, .27f, .165f)); g = fmaxf(g, fabsf(p.y - .39f) - .24f);
  if (g < d) { *m = GLASS; return g; }
  return d;
}

#define ROUND 1.20f
static _Thread_local float opened; // 0 rolled up, 1 open
static float umbrella(V p, int *m) { // the hand is at 0, and it stands straight up from there
  float d = 9, e, R = hypotf(p.x, p.z), at = atan2f(p.z, p.x), rib = fabsf(cosf(at * 4)); *m = CLOTH; // eight ribs
  float wide = mixf(.085f, ROUND, opened), tall = sqrtf(1.64f - wide * wide) * mixf(.62f, 1.0f, opened), k = R / wide, y = 1 - p.y;
  float shape = tall * powf(k + 1e-4f, mixf(1.0f, 2.0f, opened)) + .050f * opened * k * k * (1 - rib), slope = tall / wide * mixf(1, 2 * k, opened);
  e = (fabsf(y - shape) - .006f) / sqrtf(1 + slope * slope); e = fmaxf(e, (k - 1 + .070f * opened * (1 - rib)) * wide * .8f); // the edge curves in between the ribs
  if (opened < .15f) e = fminf(e, stick(p, v(0, .98f, 0), v(0, .20f, 0), .022f, .050f));
  PART(e * .55f, CLOTH);
  PART(stick(p, v(0, -.17f, 0), v(0, .99f, 0), .013f, .013f), IRON); PART(stick(p, v(0, .99f, 0), v(0, 1.075f, 0), .015f, .006f), GOLD);
  PART(stick(p, v(0, -.17f, 0), v(0, .02f, 0), .021f, .021f), LEATHER);
  V h = sub(p, v(.045f, -.17f, 0)); PART(fmaxf(hypotf(hypotf(h.x, h.y) - .045f, h.z) - .019f, h.y), LEATHER);
  return d;
}
static float scene(V p, int *m) { return who == UMBRELLA ? umbrella(p, m) : who == LANTERN ? lantern(p, m) : who == YOU ? person(p, &rigs[frame], m) : animal(p, &rigs[frame], m); }

static V eye(V r, float blink) { // r is out from the middle of the eye, in its own size
  float a = hypotf(r.z, r.y);
  if (who == YOU) { if (blink > .3f) return fabsf(r.y + .15f) < .22f ? hex(0x2a1710) : hex(0xb07a55); return hypotf(r.y - .42f, r.z - .25f) < .34f ? v(2, 2, 2) : hex(0x160d0a); }
  if (blink > .3f && fabsf(r.y + .1f * r.z * r.z) > (blink > .8f ? .10f : -1) && (blink > .8f || r.y > .05f)) return who == CAT ? hex(0xb96a2b) : hex(0x7a4a2c);
  if (hypotf(r.y - .40f, r.z - .30f) < .24f || hypotf(r.y + .38f, r.z + .28f) < .10f) return v(2.2f, 2.2f, 2.2f);
  if (who == DOG) return a > .80f ? hex(0x120b08) : mix(hex(0x150c08), hex(0x4a2813), step3(.05f, -.6f, r.y));
  return a > .90f ? hex(0x1a100a) : hypotf(r.z * 1.35f, r.y) < .62f ? hex(0x0a0806) : mix(hex(0xd9d65a), hex(0x7fa03c), step3(-.5f, .7f, r.y));
}
static V colour(V p, int m, float *gloss) {
  const Rig *s = &rigs[frame]; float weave = noise(p.x * 75, p.y * 75, p.z * 75); *gloss = 0;
  float strand = noise(p.x * 60, p.y * 110, p.z * 110), soft = fbm(p.x * 6 + 3, p.y * 6, p.z * 6, 3); V r = inHead(p, s), c = v(r.x, r.y, fabsf(r.z));
  switch (m) {
    case NOSE: *gloss = .35f; return who == CAT ? hex(0xc9786a) : hex(0x17110f);
    case TONGUE: *gloss = .2f; return mix(hex(0xe07a78), hex(0xb9504f), step3(.006f, .0f, fabsf(r.z - .004f)));
    case WHISKER: return hex(0xfff6e6);
    case COLLAR: return mul(hex(0xc23a26), .85f + .3f * weave);
    case GOLD: *gloss = .5f; return hex(0xe0a840);
    case EYE: { *gloss = .25f; V e = who == CAT ? v((c.x - .143f) / .057f, (c.y - .008f) / .062f, (r.z < 0 ? -1 : 1) * (c.z - .098f) / .060f) : who == DOG ? v(0, (c.y - .038f) / .047f, (r.z < 0 ? -1 : 1) * (c.z - .084f) / .042f) : v(0, (c.y + .012f) / .039f, (r.z < 0 ? -1 : 1) * (c.z - .062f) / .029f); return eye(e, s->blink); }
    case COAT: {
      V q = sub(p, v(mixf(s->pelvis.x, s->chest.x, clampf((p.y - s->pelvis.y) / (s->chest.y - s->pelvis.y), 0, 1.1f)), s->chest.y - .845f, 0));
      V a = mul(mix(hex(0x55708f), hex(0x6d88a5), weave), .82f + .30f * soft); float seam = 1;
      if (q.x > .05f && fabsf(q.z - .020f - (q.y > .62f ? .045f : .010f)) < .0045f) seam = .55f; // where it closes
      if (fabsf(q.z - .15f) < .075f && fabsf(q.y - .485f + (q.x) * .1f) < .005f && q.x > -.08f && q.x < .15f) seam = .55f; // a pocket
      float strap = fabsf((q.y - .72f) * .75f + (q.z + .01f) * .66f); if (q.y > .60f && q.y < .90f && fabsf(q.z) < .155f && strap < .017f) return mul(hex(0x6b4226), .8f + .4f * weave);
      return mul(a, seam); }
    case CLOTH: {
      if (who == YOU) return mul(hex(0xd4932f), .72f + .45f * weave);
      float a = atan2f(p.z, p.x) * 4 / PI, R = hypotf(p.x, p.z), seam = fabsf(a - roundf(a)); V c0 = mix(hex(0xe5a53c), hex(0xcf8628), (int)floorf(a + 8) % 2 ? 1 : 0); // two shades, turn about
      if (R > .05f && seam * R < .006f) c0 = mul(c0, .55f); if (opened > .9f && R > ROUND * .905f && R < ROUND * .925f) c0 = hex(0xf2deb0); return mul(c0, .80f + .22f * weave + .12f * soft); }
    case FELT: return mul(mix(hex(0x7c5636), hex(0x9a7048), weave), .85f + .25f * soft);
    case BAND: return hex(0x33201a);
    case HORN: return mix(hex(0xe8b04a), hex(0xfff0c8), step3(.0f, .8f, strand));
    case SCARF: { V a = mul(hex(0xc8452a), .72f + .45f * weave); if ((tagAt > .70f && tagAt < .78f) || (tagAt > .84f && tagAt < .92f)) a = mul(hex(0xf2d9a6), .75f + .4f * weave); return a; }
    case BOOT: { *gloss = .10f; float low = 1; for (int i = 0; i < 2; i++) { V ax = norm(sub(s->toe[i], s->heel[i])), up = v(-ax.y, ax.x, 0), q = sub(p, s->heel[i]); if (fabsf(p.z - s->heel[i].z) < .065f && dot(q, up) < -.052f) low = .35f; } return mul(hex(0x7a4a2b), low * (.85f + .3f * soft)); }
    case TROUSER: return mul(hex(0x4a4038), .8f + .35f * weave);
    case LEATHER: *gloss = .08f; return mul(hex(0x5f3a22), .8f + .4f * weave);
    case CASE: *gloss = .14f; return mul(hex(0x4b2c22), .8f + .4f * soft);
    case HAIR: return mul(hex(0x2b1a13), .7f + .7f * noise(r.x * 30, r.y * 12, r.z * 90));
    case SKIN: {
      V a = hex(0xc9997a); if (len(sub(p, s->head)) > .30f) return a;
      float blush = expf(-(powf((c.y + .064f) * 26, 2) + powf((c.z - .106f) * 24, 2))) * (r.x > .04f); a = mix(a, hex(0xd46a4c), .55f * blush);
      if (r.x > .06f) { float w = c.z / .040f; if (w < 1 && fabsf(c.y + .084f - .016f * w * w) < .0052f) return hex(0x6d3327); // a small smile
        if (fabsf(c.z - .057f) < .026f && fabsf(c.y - .052f + .30f * (c.z - .062f) + 9 * powf(c.z - .062f, 2)) < .0058f) return hex(0x2b1a13); }
      return a; }
  }
  V ba = sub(s->chest, s->pelvis), ax = norm(ba), up = v(-ax.y, ax.x, 0), q = sub(p, s->pelvis); float h = dot(q, ba) / dot(ba, ba), w = dot(q, up); // along the back, and out from the belly
  if (who == CAT) { // the same coat as in room.c
    if (s->mouth > .05f && tag == HEAD && ball(sub(r, v(.205f, -.106f - .012f * s->mouth, 0)), v(.055f, .012f + .026f * s->mouth, .032f)) < .003f) return r.x > .19f && r.y < -.112f ? hex(0xc9605c) : hex(0x5a2320);
    V orange = mix(hex(0xcf7c30), hex(0xf0ad62), .5f * strand + .5f * soft), dark = hex(0x9a4f1d), cream = mix(hex(0xf0dcbc), hex(0xfff6e4), strand); float band = 0, white = 0;
    if (tag == EARS || tag == HEAD) {
      if (tag == EARS && r.x > .012f && r.y > .13f && hypotf((c.z - .155f) * 1.2f, (r.y - .185f) * .75f) < .042f) return mix(hex(0xe09a86), orange, .15f);
      band = r.y > .055f ? step3(.35f, .75f, cosf(r.z * 74)) * step3(.115f, .07f, c.z) * step3(.055f, .085f, r.y) : step3(.35f, .75f, sinf(r.y * 60 + 1)) * step3(.135f, .165f, c.z) * step3(.10f, .05f, r.x);
      white = step3(1.12f, .85f, hypotf(c.z / .092f, (r.y + .088f) / .060f)) * (r.x > .06f);
      if (r.x > .17f && ((fabsf(r.z) < .0042f && r.y < -.055f && r.y > -.082f) || (r.y < -.075f && fabsf(r.y + .082f + .010f * sinf(c.z / .042f * PI)) < .0046f && c.z < .042f))) return hex(0x6f3a24);
    } else if (tag == TAIL) band = step3(.0f, .5f, sinf(tagAt * 34)), white = 0;
    else if (tag == LEG) { white = step3(.095f, .070f, tagAt + (soft - .5f) * .03f); band = step3(.2f, .7f, sinf(tagAt * 44 + soft * 3)) * step3(.12f, .16f, tagAt); }
    else { band = step3(.15f, .65f, sinf(h * 17 + soft * 3.5f)) * step3(-.03f, .05f, w); white = step3(-.055f, -.100f, w + (soft - .5f) * .05f) * step3(.0f, .35f, h); }
    return mix(mix(orange, dark, band * .78f), cream, white);
  }
  V white = mix(hex(0xe6d9c2), hex(0xfffaf0), .6f * strand + .4f * soft), brown = mix(hex(0x8a5230), hex(0xbd7f4c), .5f * strand + .5f * soft), dark = mix(hex(0x51301e), hex(0x774a2e), strand);
  if (tag == EARS) return dark;
  if (tag == HEAD) {
    if (r.x > .165f && r.y < -.10f && fabsf(r.y + .137f + (r.x - .2f) * .22f) < .022f) return hex(0x3a1c18);
    if (r.x > .10f && hypotf((c.z - .082f) * 1.0f, (r.y - .108f) * 1.6f) < .024f) return mix(white, brown, .25f);
    float blaze = step3(.050f, .034f, c.z + (soft - .5f) * .03f - .03f * step3(.10f, .17f, r.y)), muzzle = step3(.135f, .180f, r.x - (r.y + .03f) * .55f + (soft - .5f) * .04f);
    return mix(brown, white, fmaxf(blaze * (r.x > 0), muzzle)); }
  if (tag == TAIL) return mix(brown, white, step3(.62f, .74f, tagAt + (soft - .5f) * .1f));
  if (tag == LEG) return mix(white, brown, step3(.21f, .30f, tagAt + (soft - .5f) * .06f) * (p.x < s->pelvis.x + .14f));
  return mix(white, brown, step3(-.02f, .055f, w + (soft - .5f) * .11f) * step3(1.18f, .90f, h + (soft - .5f) * .25f));
}

typedef struct { uint32_t s; } Dice;
static float roll(Dice *r) { r->s ^= r->s << 13; r->s ^= r->s >> 17; r->s ^= r->s << 5; return (r->s >> 8) * (1 / 16777216.f); }
static float march(V o, V d, float end, int *m) { float t = .01f; for (int i = 0; i < 140 && t < end; i++) { float e = scene(add(o, mul(d, t)), m); if (e < .0011f) return t; t += fmaxf(e * .80f, .0014f); } return -1; }
static V normal(V p, float e) { int k; float a = scene(add(p, v(e, -e, -e)), &k), b = scene(add(p, v(-e, -e, e)), &k), c = scene(add(p, v(-e, e, -e)), &k), d = scene(add(p, v(e, e, e)), &k); return norm(v(a - b - c + d, -a - b + c + d, -a + b - c + d)); }

static int shoot(V o, V d, Dice *r, V *out) {
  int m, k; float t = march(o, d, 4.5f, &m); if (t < 0) return 0;
  V p = add(o, mul(d, t)); int part = tag; float where = tagAt; V n = normal(p, .004f), from = add(p, mul(n, .018f)); if (dot(n, d) > 0) n = mul(n, -1);
  V flame = hex(0xffb765), moon = v(.60f, .74f, 1.0f), sum;
  if (who == LANTERN) {
    int lit = frame == 0;
    if (m == GLASS) { float y = (p.y - .34f) / .20f, x = p.x * .94f - .0f * p.z, core = expf(-(x * x / .0035f + (y > 0 ? y * y * .9f : y * y * 7))), halo = expf(-(p.x * p.x / .03f + y * y * .5f)), edge = powf(1 - fabsf(dot(n, d)), 3);
      *out = lit ? add(mul(v(1.0f, .80f, .42f), core * 2.2f), mul(v(1.0f, .50f, .15f), .28f + .75f * halo)) : add(v(.012f, .015f, .02f), mul(moon, (.05f + edge * .35f) * moonlight * 2)); return 1; }
    V c = mul(hex(0x6a5a48), .7f + .5f * fbm(p.x * 9, p.y * 9, p.z * 9, 3)), in = norm(sub(v(0, .38f, 0), p)), L = norm(v(.35f, .8f, .5f)), h = norm(sub(L, d));
    sum = mul(tint(c, moon), (fmaxf(0, dot(n, L)) * 1.3f + ambient) * moonlight * 1.5f); sum = add(sum, mul(moon, powf(fmaxf(0, dot(n, h)), 40) * .5f * moonlight));
    if (lit) sum = add(sum, tint(c, mul(flame, .16f + 1.5f * fmaxf(0, dot(n, in)))));
    *out = sum; return 1;
  }
  tag = part; tagAt = where; float gloss; V c = colour(p, m, &gloss);
  // the lantern is ahead of them, the moon is high, and a little of the sky comes round from behind
  V A = add(who == YOU ? v(.66f, .60f, .50f) : who == UMBRELLA ? v(.35f, .45f, 1.95f) : v(1.20f, .60f, .85f), mul(v(roll(r) - .5f, roll(r) - .5f, roll(r) - .5f), .34f)), to = sub(A, p); float D = len(to); to = mul(to, 1 / D);
  float wrap = m == SKIN || m == FUR ? .40f : .22f, warm = clampf((dot(n, to) + wrap) / (1 + wrap), 0, 1); if (warm > 0 && march(from, to, D, &k) > 0) warm *= .20f;
  V M = norm(v(.15f + (roll(r) - .5f) * .3f, 1, .55f + (roll(r) - .5f) * .3f)); float cool = clampf((dot(n, M) + .25f) / 1.25f, 0, 1); if (cool > 0 && march(from, M, 2, &k) > 0) cool *= .18f;
  V L = norm(v(-.75f, .55f, -.45f)); float back = fmaxf(0, dot(n, L)) * powf(1 - fabsf(dot(n, d)), 1.5f);
  float a = 6.2832f * roll(r), z = 1 - 2 * roll(r), q = sqrtf(fmaxf(0, 1 - z * z)); V w = norm(add(n, v(q * cosf(a), q * sinf(a), z))); float hit = march(from, w, .45f, &k);
  float open = hit > 0 ? .15f + .5f * hit : w.y < -.6f ? .3f : 1;
  sum = mul(tint(c, flame), warm * (who == YOU ? 1.55f : 2.5f) / (D * D + .42f) + .085f * open);
  sum = add(sum, mul(tint(c, moon), cool * moonlight * 1.1f + ambient * open * moonlight * 1.1f));
  sum = add(sum, mul(add(mul(moon, .35f), tint(c, moon)), back * moonlight * 4.2f));
  if (gloss > 0) { V h = norm(sub(to, d)), g = norm(sub(M, d)); float sh = m == EYE ? 60 : 24; sum = add(sum, add(mul(flame, gloss * warm * powf(fmaxf(0, dot(n, h)), sh) * 1.6f), mul(moon, gloss * powf(fmaxf(0, dot(n, g)), sh) * moonlight * 2))); }
  *out = sum; return 1;
}
static float *image; static int first; static atomic_int next;
static void *work(void *u) {
  (void)u; int across = frames < 8 ? frames : 8;
  for (int j; (j = atomic_fetch_add(&next, 1)) < H * frames;) {
    int y = j / frames, f = j % frames; frame = first + f; opened = step3(0, 1, frame / 9.f); float cy = cosf(yaws[frame]), sy = sinf(yaws[frame]);
    for (int x = 0; x < W; x++) {
      Dice r = {(uint32_t)(hash(x, y, 5) * 4e9f) | 1}; for (int i = 0; i < 6; i++) roll(&r);
      V sum = {0}; int hits = 0;
      for (int s = 0; s < samples; s++) {
        if (s == 8 && !hits) break;
        float X = left + (x + roll(&r)) / unit, Y = low + (H - y - roll(&r)) / unit; V d = norm(v(0, -.08f, -1)), o = v(X, Y + .16f, 2), c;
        V O = v(cy * o.x + sy * o.z, o.y, -sy * o.x + cy * o.z), Q = v(cy * d.x + sy * d.z, d.y, -sy * d.x + cy * d.z); // turn the world, so they turn towards you
        if (shoot(O, Q, &r, &c)) { sum = add(sum, v(fminf(c.x, 2), fminf(c.y, 2), fminf(c.z, 2))); hits++; }
      }
      float *g = image + 4 * ((size_t)(f / across * H + y) * W * across + f % across * W + x); if (hits) sum = mul(sum, 1.f / hits);
      g[0] = sum.x; g[1] = sum.y; g[2] = sum.z; g[3] = (float)hits / samples;
    }
  }
  return 0;
}
int main(int n, char **a) {
  if (n < 5) { fprintf(stderr, "usage: pets cat|dog|person|person-dry|umbrella|lantern night|dusk SAMPLES OUT.pam [FIRST COUNT]\n"); return 1; }
  who = !strcmp(a[1], "cat") ? CAT : !strcmp(a[1], "dog") ? DOG : !strncmp(a[1], "person", 6) ? YOU : !strcmp(a[1], "umbrella") ? UMBRELLA : LANTERN; dry = !strcmp(a[1], "person-dry"); frames = who == LANTERN ? 2 : who == UMBRELLA ? 10 : ALL; samples = atoi(a[3]);
  // Only as much of each as it ever fills.
  static const float shows[5][5] = {{-.832f, -.06f, .656f, 1.076f, 125}, {-.68f, -.06f, .656f, 1.076f, 125}, {-.58f, -.06f, .426667f, 1.46f, 150}, {-.71f, -.06f, .71f, 1.123333f, 169.01408f}, {-1.238f, -.27f, 1.238923f, 1.114615f, 130}};
  const float *w = shows[who]; left = w[0]; low = w[1]; unit = w[4]; W = (int)((w[2] - left) * unit + .5f); H = (int)((w[3] - low) * unit + .5f);
  if (n > 6) { first = (int)clampf(atoi(a[5]), 0, ALL - 1); frames = (int)clampf(atoi(a[6]), 1, ALL - first); }
  int dusk = !strcmp(a[2], "dusk"); moonlight = dusk ? .34f : .20f; ambient = dusk ? .55f : .40f;
  setup(); int across = frames < 8 ? frames : 8, down = (frames + across - 1) / across; image = calloc((size_t)W * H * across * down * 4, 4); if (!image) return 1;
  pthread_t t[8]; for (int i = 0; i < 8; i++) pthread_create(&t[i], 0, work, 0); for (int i = 0; i < 8; i++) pthread_join(t[i], 0);
  FILE *f = fopen(a[4], "wb"); if (!f) { perror(a[4]); return 1; }
  fprintf(f, "P7\nWIDTH %d\nHEIGHT %d\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n", W * across, H * down);
  for (int i = 0; i < W * across * H * down; i++) { for (int c = 0; c < 3; c++) fputc((int)(clampf(curve(image[4 * i + c]), 0, 1) * 254 + .5f), f); fputc((int)(image[4 * i + 3] * 255 + .5f), f); }
  return fclose(f);
}
