// Tide Ledger — shared constants: the field, the day clock, the 3 depth
// zones, 3 baits, the shop's upgrade ladders, fight tuning and the event
// flags the sound layer listens to. Species live in species.js, tide windows
// in tides.js, weather in weather.js — this file is only numbers every
// other module agrees on.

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

// Event flags step() returns each frame; main.js turns them into sounds.
export const EV_CAST = 1;
export const EV_BITE = 2;
export const EV_HOOK = 4;
export const EV_CATCH = 8;
export const EV_SNAP = 16;
export const EV_ESCAPE = 32;
export const EV_SPLASH = 64;
export const EV_COIN = 128;
export const EV_DAYEND = 256;
export const EV_BUY = 512;
export const EV_PERFECT = 1024;

// A strike inside the first slice of the bite window is a PERFECT STRIKE:
// the fish starts tired and lands as a clean catch worth 15% more.
export const CLEAN_BONUS = 0.15;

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

// Upgrade ladders. Each tier changes the cast, the fight or the hold, so coins
// visibly change what a day can earn.
export const RODS = [
  { name: 'Bamboo Rod', price: 0, cast: 1.0, reel: 1.0, blurb: 'grandfather\'s bamboo' },
  { name: 'Fiberglass Rod', price: 70, cast: 1.3, reel: 1.1, blurb: 'reaches the trench' },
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

// Fight tuning: the tension ceiling, where the meter reddens, how long the
// strike window lasts, and how slack a shaking fish needs to work loose.
export const FIGHT = {
  snapAt: 100,        // tension ceiling before line-tier bonus
  redFrom: 78,        // meter turns red here; wear accrues above it
  hookWindowSec: 0.75,
  perfectWindowSec: 0.25, // strike this fast for a PERFECT STRIKE
  reelBase: 3.4,      // metres per second at full reel, fresh fish resisting
  slackDanger: 22,    // below this tension a shaking fish works the hook loose
  leapSec: 0.6,       // how long a surging fish stays airborne
};
