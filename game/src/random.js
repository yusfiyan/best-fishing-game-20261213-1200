// Tide Ledger — seeded randomness. One mulberry32 stream per world so a seed
// always replays the same day; the screenshot scenes rely on that.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return {
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(min, max) {
      return min + this.next() * (max - min);
    },
    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    },
    chance(p) {
      return this.next() < p;
    },
    pickWeighted(items, weightOf) {
      let total = 0;
      for (const item of items) total += weightOf(item);
      if (total <= 0) return null;
      let roll = this.next() * total;
      for (const item of items) {
        roll -= weightOf(item);
        if (roll <= 0) return item;
      }
      return items[items.length - 1];
    },
  };
}
