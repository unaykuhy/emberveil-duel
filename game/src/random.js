// A small seeded random number generator (mulberry32) so a duel can be replayed exactly:
// the screenshot scenes and the balance simulator depend on it. Every shuffle and every
// bot decision draws from one of these, never from Math.random, once a seed is given.

/** A seeded generator: each call returns a float in [0, 1). */
export function makeRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return function rng() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in [0, n). */
export function randInt(rng, n) {
  return Math.floor(rng() * n);
}

/** One element of `list`, or undefined for an empty one. */
export function pick(rng, list) {
  return list.length === 0 ? undefined : list[randInt(rng, list.length)];
}

/** Fisher-Yates, in place, with the given generator. */
export function shuffle(rng, list) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = randInt(rng, i + 1);
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
  return list;
}

/** `list` sorted by a score, best first; ties keep their order. */
export function bestBy(list, score) {
  let best = null;
  let bestScore = -Infinity;
  for (const item of list) {
    const s = score(item);
    if (s > bestScore) {
      bestScore = s;
      best = item;
    }
  }
  return best;
}
