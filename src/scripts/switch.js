// The click of the lamp: a real wall switch, on and then off, side by side in one file.
import { asset } from '../lib/asset.js';

const SLOT = 0.17;
let file, ctx, clicks, closing;

// Fetched when the room comes into view, so the click lands with the light.
export const readySwitch = () => { file ??= fetch(asset('sounds/switch.wav')).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null); };

export const flick = async (on) => {
  readySwitch();
  clearTimeout(closing);
  closing = setTimeout(() => { ctx?.close(); ctx = clicks = undefined; }, 4000);
  const mine = (ctx ??= new AudioContext());
  mine.resume().catch(() => {});
  const bytes = await file;
  if (!bytes || mine !== ctx) return;
  clicks ??= mine.decodeAudioData(bytes.slice(0));
  const source = new AudioBufferSourceNode(mine, { buffer: await clicks });
  source.connect(mine.destination);
  source.start(0, on ? 0 : SLOT, SLOT);
};
