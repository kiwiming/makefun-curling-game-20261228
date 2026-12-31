// A small seeded random generator (mulberry32) so demo games and the
// screenshot scenes play out the same way every time they are loaded.

export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  return {
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(lo, hi) {
      return lo + (hi - lo) * this.next();
    },
    // Bell-curve-ish sample around 0 with the given standard deviation,
    // used for the AI's execution error.
    gauss(sigma) {
      const u = Math.max(this.next(), 1e-9);
      const v = this.next();
      return sigma * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    },
  };
}
