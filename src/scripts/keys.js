import { asset } from '../lib/asset.js';
import { soundWorks } from './sound.js';

// Typing sounds: six recorded presses from an old keyboard, side by side in one file.
const SLOT = 0.2, COUNT = 6;
let ctx, presses, previous = -1;

// Browsers keep sound off until the visitor has touched the page.
export const openKeys = async () => {
  ctx ??= new AudioContext();
  // resume() never settles while sound is blocked, so don't wait on it for long
  await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 120))]);
  if (!presses) {
    try {
      const file = await fetch(asset('sounds/keys.wav'), { signal: AbortSignal.timeout(2500) });
      presses = await ctx?.decodeAudioData(await file.arrayBuffer());
    } catch { /* no sound is fine; the words still type */ }
  }
  if (ctx?.state !== 'running') return false;
  soundWorks();
  return true;
};

export const closeKeys = () => { ctx?.close(); ctx = presses = undefined; };

export const strike = (kind = 'key') => {
  if (ctx?.state !== 'running' || !presses) return;
  let pick = Math.floor(Math.random() * COUNT);
  if (pick === previous) pick = (pick + 1) % COUNT; // the same key twice sounds like a machine
  previous = pick;
  const [level, speed] = { key: [0.75, 1], space: [0.9, 0.84], back: [0.28, 1.05] }[kind];
  const press = new AudioBufferSourceNode(ctx, { buffer: presses, playbackRate: speed * (0.95 + Math.random() * 0.1) });
  press.connect(new GainNode(ctx, { gain: level * (0.7 + Math.random() * 0.3) })).connect(ctx.destination);
  press.start(0, pick * SLOT, SLOT - 0.01);
};
