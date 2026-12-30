// A real violinist: the theme and first variation of Paganini's Caprice No. 24,
// recorded at Queen Mary University of London. Fetched only when someone asks.
import { asset } from '../lib/asset.js';

let player = null, done;

const finish = () => {
  if (!player) return;
  player.pause();
  player.removeAttribute('src'); // lets the browser drop the audio data
  player.load();
  player = null;
  done();
};

// Starts the recording, or stops it if it is already playing. Calls `ended` when it is over.
export const toggleViolin = (ended) => {
  if (player) {
    finish();
    return false;
  }
  done = ended;
  player = new Audio(asset('sounds/violin.mp3'));
  player.addEventListener('ended', finish);
  player.play().catch(finish);
  return true;
};
