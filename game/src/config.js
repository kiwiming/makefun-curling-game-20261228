// Button & Brush — sheet geometry, physics constants and team colours.
// All distances are in "sheet metres": x runs from the hack (0) toward the
// house, y is sideways from the centre line. The sheet is a touch shorter
// than a real one so the whole playing surface fits a 1280x720 screen with
// the stones still readable, but every line and ring keeps its real meaning.

export const SHEET = {
  width: 5.0,            // side line to side line
  hackX: 0,              // where the stone is released
  nearHogX: 3.6,         // hog line at the delivery end
  farHogX: 5.2,          // a delivered stone must cross this line
  teeX: 11.0,            // centre of the house
  backX: 12.83,          // back line, one house radius behind the tee
  houseR: 1.83,          // 12-foot ring
  ring8R: 1.22,          // 8-foot ring
  ring4R: 0.61,          // 4-foot ring
  buttonR: 0.15,         // the button
  viewMinX: -1.7,        // what the camera shows, boards included
  viewMaxX: 14.1,
  viewHalfY: 3.25,
};

export const STONE_R = 0.16;

export const PHYSICS = {
  friction: 0.36,        // ice deceleration, m/s^2 (draw weight stops on the tee)
  curlK: 0.085,          // lateral accel = curlK * spin / (speed + curlSoft)
  curlSoft: 0.45,
  spinDecay: 1 / 30,     // spin e-folding rate, per second
  deliverySpin: 1.35,    // rad/s the thrower puts on the stone
  restitution: 0.93,     // stone-on-stone bounciness
  tangentGrip: 0.06,     // how much a glancing hit drags sideways
  sweepFriction: 0.80,   // sweeping multiplies friction by this...
  sweepCurl: 0.40,       // ...and curl by this: straighter and farther
  restSpeed: 0.02,       // below this a stone is at rest
  step: 1 / 240,         // fixed physics step, seconds
};

// Delivery speed for the named weights, m/s at release.
export const WEIGHTS = {
  guard: 2.52,           // stops in front of the house
  draw: 2.81,            // stops on the tee
  hack: 3.02,            // stops at the back of the house
  takeout: 3.85,         // removes a stone and stays around
  peel: 4.85,            // removes a stone and leaves with it
  min: 2.05,
  max: 5.3,
};

export const TEAMS = [
  {
    id: 0, name: 'You', short: 'YOU',
    handle: '#c22430', handleDark: '#7e1420', handleLight: '#e5535f',
    jacket: '#8e1b28', skin: '#e8b48c',
  },
  {
    id: 1, name: 'Rival', short: 'RIV',
    handle: '#e8a812', handleDark: '#9a6d05', handleLight: '#ffc93c',
    jacket: '#b57f08', skin: '#c98d5f',
  },
];

export const STONES_PER_END = 8;
export const DEFAULT_ENDS = 8;
