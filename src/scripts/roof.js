// Where the umbrella is, so the rain can land on it and it stays dry underneath. walk.js keeps this up to date, rain.js reads it.
export const roof = { x: 0, y: 0, half: 0, slope: 0, dome: 0 }; // the middle of its edge, half its width, how it leans, and how high it bulges

// How far down a drop gets at x before it meets the cloth. Infinity where there is none.
export const cloth = (x) => {
  const k = (x - roof.x) / roof.half;
  return roof.half > 4 && k > -1 && k < 1 ? roof.y + k * roof.half * roof.slope - roof.dome * (1 - k * k) : Infinity;
};
