// A real cat, recorded as a loop. The file repeats its start for a moment at the end,
// so the join falls inside it. Loaded only when someone reaches for the cat.
import { asset } from '../lib/asset.js';

const LOOP = 8.31263, INSET = 0.2;
let ctx, gain, closing;

const load = async () => {
  const mine = (ctx = new AudioContext());
  gain = new GainNode(mine, { gain: 0 });
  gain.connect(mine.destination);
  try {
    const file = await fetch(asset('sounds/purr.mp3'));
    const buffer = await mine.decodeAudioData(await file.arrayBuffer());
    if (mine !== ctx) return;
    const source = new AudioBufferSourceNode(mine, { buffer, loop: true, loopStart: INSET, loopEnd: INSET + LOOP });
    source.connect(gain);
    source.start(0, INSET);
  } catch { /* a silent cat is still a cat */ }
};

export const purr = () => {
  // Browsers keep sound off until the visitor has clicked or typed somewhere.
  if (navigator.userActivation?.hasBeenActive === false) return;
  clearTimeout(closing);
  if (!ctx) load();
  ctx.resume().catch(() => {});
  gain.gain.setTargetAtTime(0.8, ctx.currentTime, 0.15);
};

export const hush = () => {
  if (!ctx) return;
  gain.gain.cancelScheduledValues(ctx.currentTime);
  gain.gain.setTargetAtTime(0, ctx.currentTime, 0.012); // at once, but without a click
  clearTimeout(closing);
  closing = setTimeout(() => { ctx.close(); ctx = undefined; }, 3000); // frees the decoded sound
};
