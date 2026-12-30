// The same cat as the purr, three different meows, side by side in one file. They come up in turn.
import { asset } from '../lib/asset.js';

const SLOT = 1.4, MEOWS = 3;
let file, ctx, sound, last, turn = 0, closing;

// Fetched when the pointer reaches the cat, so the meow lands with the click.
export const readyMeow = () => { file ??= fetch(asset('sounds/meow.mp3')).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null); };

export const meow = async () => {
  readyMeow();
  clearTimeout(closing);
  closing = setTimeout(() => { ctx?.close(); ctx = sound = last = undefined; }, 5000); // frees the decoded sound
  const mine = (ctx ??= new AudioContext()), which = turn++ % MEOWS;
  mine.resume().catch(() => {});
  const bytes = await file;
  if (!bytes || mine !== ctx) return;
  sound ??= mine.decodeAudioData(bytes.slice(0)).catch(() => null);
  const buffer = await sound;
  if (!buffer || mine !== ctx) return;
  last?.stop(); // one cat, one mouth
  last = new AudioBufferSourceNode(mine, { buffer });
  last.connect(mine.destination);
  last.start(0, which * SLOT, SLOT);
};
