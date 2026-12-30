// A real dog, three barks, side by side in one file. It gives two at a time, and they come up in turn.
import { asset } from '../lib/asset.js';

const SLOT = .5, BARKS = 3, APART = .48; // as long as one bark is drawn (see walk.js)
let file, ctx, sound, playing = [], turn = 0, closing;

// Fetched when the pointer reaches the dog, so the bark lands with the click.
export const readyBark = () => { file ??= fetch(asset('sounds/bark.mp3')).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null); };

export const bark = async () => {
  readyBark();
  clearTimeout(closing);
  closing = setTimeout(() => { ctx?.close(); ctx = sound = undefined; playing = []; }, 5000); // frees the decoded sound
  const mine = (ctx ??= new AudioContext()), first = turn;
  turn = (turn + 2) % BARKS;
  mine.resume().catch(() => {});
  const bytes = await file;
  if (!bytes || mine !== ctx) return;
  sound ??= mine.decodeAudioData(bytes.slice(0)).catch(() => null);
  const buffer = await sound;
  if (!buffer || mine !== ctx) return;
  playing.forEach((one) => one.stop()); // one dog, one mouth
  const loud = new GainNode(mine, { gain: .5 });
  loud.connect(mine.destination);
  playing = [0, 1].map((i) => {
    const one = new AudioBufferSourceNode(mine, { buffer });
    one.connect(loud);
    one.start(mine.currentTime + .09 + i * APART, ((first + i) % BARKS) * SLOT, SLOT);
    return one;
  });
};
