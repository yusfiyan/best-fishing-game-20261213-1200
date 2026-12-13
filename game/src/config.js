// Tide Ledger — static data: the 3 depth zones, the 4 tide windows, 3 baits,
// 12 species and the shop's upgrade ladders. Every number the game balances on
// lives here so world.js can stay about rules, not tables.

export const FIELD = { width: 1280, height: 480, surfaceY: 150 };
export const STEP = 1 / 60;

// One fishing day runs 06:00 -> 18:00. The clock advances 4 game-minutes per
// real second, so a full day is about three minutes of play.
export const DAY_START_MIN = 360;
export const DAY_END_MIN = 1080;
export const MIN_PER_SEC = 4;
export const CAMPAIGN_DAYS = 7;
export const LICENSE_PRICE = 600;
export const START_COINS = 40;

// Four tide windows; each species bites only inside its own windows, so the
// clock is a real choice, not decoration.
export const TIDES = [
  { id: 'dawn', name: 'Dawn Slack', from: 360, to: 540, note: 'calm water, deep fish rise' },
  { id: 'rising', name: 'Rising Tide', from: 540, to: 720, note: 'baitfish push inshore' },
  { id: 'high', name: 'High Water', from: 720, to: 900, note: 'reef fish feed hard' },
  { id: 'falling', name: 'Falling Tide', from: 900, to: 1080, note: 'last light, big fish move' },
];

export function tideAt(minute) {
  for (const tide of TIDES) if (minute >= tide.from && minute < tide.to) return tide;
  return TIDES[TIDES.length - 1];
}

// Three depth zones. Travelling between them costs 20 minutes of daylight;
// the Deep Trench needs a rod of tier 1 or better.
export const ZONES = [
  { id: 'shallows', name: 'The Shallows', depth: '0-6 m', top: 150, bottom: 232, travelMin: 0, rodTier: 0, blurb: 'safe water, small fish, fast bites' },
  { id: 'reef', name: 'Kelp Reef', depth: '6-18 m', top: 232, bottom: 344, travelMin: 20, rodTier: 0, blurb: 'the working water: steady value' },
  { id: 'trench', name: 'Deep Trench', depth: '18-40 m', top: 344, bottom: 480, travelMin: 20, rodTier: 1, blurb: 'rare fish, long fights, worn line' },
];

export const BAITS = [
  { id: 'worm', name: 'Garden Worm', zone: 0, pack: 10, price: 8, blurb: 'shallows staple' },
  { id: 'shrimp', name: 'Reef Shrimp', zone: 1, pack: 8, price: 20, blurb: 'reef fish cannot resist' },
  { id: 'squid', name: 'Glow Squid', zone: 2, pack: 5, price: 45, blurb: 'lights the trench' },
];

// 12 species. price is coins per kilo at full freshness; strength drives the
// fight (pull and stamina); weight scales both. shape feeds the renderer:
// len/height in body units, pattern one of plain|stripes|spots|glow|eel|ray.
export const SPECIES = [
  { id: 'minnow', name: 'Glass Minnow', zone: 0, tides: ['dawn', 'rising'], kg: [0.05, 0.3], price: 6, strength: 1, rarity: 30, color: '#bfe3ea', belly: '#eef9fb', shape: { len: 26, h: 9, pattern: 'plain' }, blurb: 'barely a mouthful, always biting' },
  { id: 'copperfin', name: 'Copperfin', zone: 0, tides: ['rising', 'high'], kg: [0.3, 1.2], price: 9, strength: 2, rarity: 24, color: '#d98a4b', belly: '#f6d9b8', shape: { len: 38, h: 15, pattern: 'stripes' }, blurb: 'copper flank, honest pull' },
  { id: 'mudperch', name: 'Mud Perch', zone: 0, tides: ['dawn', 'falling'], kg: [0.4, 1.5], price: 8, strength: 3, rarity: 20, color: '#8a7a52', belly: '#d8cba4', shape: { len: 40, h: 17, pattern: 'spots' }, blurb: 'stubborn for its size' },
  { id: 'moonperch', name: 'Moon Perch', zone: 1, tides: ['dawn', 'high'], kg: [0.8, 2.5], price: 14, strength: 4, rarity: 18, color: '#c9d4e8', belly: '#f2f5fb', shape: { len: 46, h: 19, pattern: 'plain' }, blurb: 'pale as the moon it follows' },
  { id: 'ember', name: 'Ember Snapper', zone: 1, tides: ['rising', 'falling'], kg: [1.0, 3.5], price: 18, strength: 5, rarity: 15, color: '#e0583a', belly: '#ffb59a', shape: { len: 52, h: 21, pattern: 'stripes' }, blurb: 'fights like it is on fire' },
  { id: 'glassgar', name: 'Glass Gar', zone: 1, tides: ['high'], kg: [0.6, 2.0], price: 16, strength: 4, rarity: 12, color: '#a8d8c8', belly: '#e6f5ee', shape: { len: 62, h: 11, pattern: 'plain' }, blurb: 'all speed, sudden surges' },
  { id: 'stonebass', name: 'Stone Bass', zone: 1, tides: ['dawn', 'falling'], kg: [2.0, 5.0], price: 15, strength: 6, rarity: 11, color: '#6b7a72', belly: '#b9c4ba', shape: { len: 56, h: 24, pattern: 'spots' }, blurb: 'a rock that swims away' },
  { id: 'runner', name: 'Tide Runner', zone: 2, tides: ['rising'], kg: [2.0, 6.0], price: 26, strength: 7, rarity: 9, color: '#3a7bd5', belly: '#bcd9f7', shape: { len: 64, h: 20, pattern: 'stripes' }, blurb: 'runs with the flood, hard' },
  { id: 'eel', name: 'Lantern Eel', zone: 2, tides: ['falling', 'dawn'], kg: [1.0, 4.0], price: 30, strength: 6, rarity: 8, color: '#7a5fa8', belly: '#cdbcf0', shape: { len: 78, h: 10, pattern: 'eel' }, blurb: 'shakes the hook loose' },
  { id: 'ray', name: 'Velvet Ray', zone: 2, tides: ['high'], kg: [3.0, 9.0], price: 34, strength: 8, rarity: 6, color: '#5a4a6b', belly: '#a08bb5', shape: { len: 70, h: 12, pattern: 'ray' }, blurb: 'a slow, heavy wing' },
  { id: 'lanternfish', name: 'Abyss Lanternfish', zone: 2, tides: ['dawn', 'falling'], kg: [0.5, 1.5], price: 60, strength: 5, rarity: 4, color: '#2e4a7a', belly: '#7fb2e8', shape: { len: 40, h: 15, pattern: 'glow' }, blurb: 'carries its own light' },
  { id: 'grandfather', name: 'Old Grandfather', zone: 2, tides: ['falling'], kg: [8.0, 20.0], price: 45, strength: 10, rarity: 1.5, color: '#4a5d3a', belly: '#a9bd8f', shape: { len: 92, h: 34, pattern: 'spots' }, blurb: 'the trench keeps one legend' },
];

// Upgrade ladders. Each tier changes the cast, the fight or the hold, so coins
// visibly change what a day can earn.
export const RODS = [
  { name: 'Bamboo Rod', price: 0, cast: 1.0, reel: 1.0, blurb: 'grandfather\'s bamboo' },
  { name: 'Fiberglass Rod', price: 80, cast: 1.3, reel: 1.1, blurb: 'reaches the trench' },
  { name: 'Carbon Rod', price: 200, cast: 1.6, reel: 1.3, blurb: 'casts far, reels fast' },
];
export const LINES = [
  { name: 'Cotton Line', price: 0, safe: 100, wearRate: 1.0, blurb: 'snaps when bullied' },
  { name: 'Braided Line', price: 60, safe: 115, wearRate: 0.6, blurb: 'holds 15 more tension' },
  { name: 'Steel Leader', price: 150, safe: 130, wearRate: 0.3, blurb: 'trench-proof' },
];
export const COOLERS = [
  { name: 'Wicker Basket', price: 0, capacity: 6, decay: 1.0, blurb: 'fish fade by evening' },
  { name: 'Ice Box', price: 70, capacity: 10, decay: 0.6, blurb: 'keeps the day\'s value' },
  { name: 'Cold Chest', price: 160, capacity: 16, decay: 0.35, blurb: 'fresh till the bell' },
];
export const LANTERN = { name: 'Harbor Lantern', price: 50, blurb: 'falling-tide bites +40%' };

export const FIGHT = {
  snapAt: 100,        // tension ceiling before line-tier bonus
  redFrom: 78,        // meter turns red here; wear accrues above it
  hookWindowSec: 0.75,
  reelBase: 3.4,      // metres per second at full reel, fresh fish resisting
  slackDanger: 22,    // below this tension a shaking fish works the hook loose
};
