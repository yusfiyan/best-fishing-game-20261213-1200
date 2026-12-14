// Tide Ledger — screenshot scenes behind ?shot=plan|fight|catch|shop. Each
// scene builds a real mid-game state with the game's own rules (a fish on
// the line mid-leap, a storm over the reef, a ledger with real spoilage)
// and steps it forward a few frames, so the frame is what play actually
// looks like and the same seed always gives the same frame. main.js holds
// the staged frame still for the camera.

import { FIGHT, STEP } from './config.js';
import { bobberX } from './fight.js';
import { valueOf } from './ledger.js';
import { setHeld, step } from './world.js';

function settle(world, seconds, held = false) {
  world.ambientT = 99; // force the ambient shoal to match the staged zone/tide
  setHeld(world, held);
  const frames = Math.round(seconds / STEP);
  for (let i = 0; i < frames; i++) step(world, STEP);
  setHeld(world, false);
}

function giveFish(world, speciesId, kg, caughtMin, clean = false) {
  world.hold.push({ speciesId, kg, caughtMin, clean });
  const rec = world.collection[speciesId];
  rec.count += 1;
  rec.bestKg = Math.max(rec.bestKg, kg);
}

function giveSale(world, speciesId, kg, value, loss, fresh, bonus = 0, clean = false) {
  world.daySales.push({ speciesId, kg, value, loss, fresh, bonus, clean });
  const rec = world.collection[speciesId];
  rec.count += 1;
  rec.bestKg = Math.max(rec.bestKg, kg);
}

function setOrder(speciesId, need, minKg, filled, done) {
  return { speciesId, need, minKg, filled, done };
}

// Plan: a storm over the Kelp Reef at High Water — the harbor order board
// asking for Moon Perch, the market hot on them, rain in the sky.
function stagePlan(world) {
  world.phase = 'plan';
  world.day = 2;
  world.minute = 782; // 13:02, High Water
  world.zone = 1;
  world.bait = 'shrimp';
  world.weatherOverride = 'storm';
  world.weather = 'storm';
  world.coins = 140;
  world.dayCatches = 3;
  world.gear.rod = 1;
  world.orders = [
    setOrder('moonperch', 2, 0, 1, false),
    setOrder('ember', 1, 2.2, 0, false),
    setOrder('lanternfish', 1, 0, 0, false),
  ];
  world.market.moonperch = 1.2;
  world.market.ember = 1.1;
  world.market.glassgar = 0.9;
  giveFish(world, 'copperfin', 0.9, 560);
  giveFish(world, 'moonperch', 1.7, 700, true);
  settle(world, 1.2);
}

// Fight (the cover): an Ember Snapper surging clean out of the water off a
// PERFECT STRIKE, line taut, tension deep in the red.
function stageFight(world) {
  world.phase = 'plan';
  world.day = 2;
  world.minute = 1002; // 16:42, Falling Tide
  world.zone = 1;
  world.bait = 'shrimp';
  world.weatherOverride = 'breeze';
  world.weather = 'breeze';
  world.coins = 137;
  world.dayCatches = 6;
  world.lineWear = 24;
  world.gear.line = 1;
  giveFish(world, 'moonperch', 1.8, 640);
  giveFish(world, 'copperfin', 0.9, 780);
  giveFish(world, 'stonebass', 3.4, 905);
  world.orders = [
    setOrder('ember', 1, 2.2, 0, false),
    setOrder('moonperch', 2, 0, 2, true),
    setOrder('runner', 1, 0, 0, false),
  ];
  world.cast = { dist: 7.4, bobberDip: 0, drift: 1.4 };
  world.perfectFlash = 1.2;
  world.fight = {
    speciesId: 'ember',
    kg: 2.9,
    dist: 7.4,
    tension: 96,
    stamina: 21,
    staminaMax: 60,
    hook: 82,
    mode: 'surge',
    modeT: 0.8,
    snapT: 0,
    leapT: FIGHT.leapSec * 0.5,
    depth: 0.3,
    pull: 6.2,
    perfect: true,
    legend: false,
  };
  world.phase = 'fight';
  settle(world, 0.12, true);
  // Hold the leap at its peak for the frame, spray included.
  if (world.fight) {
    world.fight.mode = 'surge';
    world.fight.tension = 96;
    world.fight.leapT = FIGHT.leapSec * 0.5;
    const fx = bobberX(world);
    for (let i = 0; i < 26; i++) {
      world.particles.push({
        x: fx + world.rng.range(-24, 24),
        y: 150,
        vx: world.rng.range(-95, 95),
        vy: world.rng.range(-230, -60),
        life: world.rng.range(0.3, 0.8),
        maxLife: 0.85,
        kind: 'drop',
      });
    }
    world.particles.push({ x: fx, y: 152, vx: 0, vy: 0, life: 0.75, maxLife: 0.9, kind: 'ring' });
    world.particles.push({ x: fx, y: 152, vx: 0, vy: 0, life: 0.45, maxLife: 0.9, kind: 'ring' });
    // Let the spray fly for a third of a second so the frozen frame holds
    // droplets arcing around the fish, not a cluster on the waterline.
    for (let s = 0; s < 6; s++) {
      for (const p of world.particles) {
        if (p.kind === 'drop') {
          p.x += p.vx * 0.05;
          p.y += p.vy * 0.05;
          p.vy += 520 * 0.05;
        }
        p.life -= 0.05;
      }
    }
  }
}

// Catch: the Old Grandfather landed at last — LEGEND LANDED, a clean catch
// off a perfect strike that also fills the day's stretch order.
function stageCatch(world) {
  world.phase = 'plan';
  world.day = 4;
  world.minute = 1010; // 16:50, Falling Tide
  world.zone = 2;
  world.bait = 'squid';
  world.weatherOverride = 'calm';
  world.weather = 'calm';
  world.coins = 268;
  world.dayCatches = 6;
  world.gear.rod = 1;
  world.gear.lantern = true;
  world.orders = [
    setOrder('moonperch', 2, 0, 2, true),
    setOrder('ember', 1, 2.2, 0, false),
    setOrder('grandfather', 1, 0, 0, false),
  ];
  world.market.grandfather = 1.15;
  giveSale(world, 'runner', 4.2, 96, 13, 0.88);
  giveSale(world, 'eel', 2.6, 71, 7, 0.91);
  giveSale(world, 'moonperch', 1.9, 25, 2, 0.9, 15, true);
  giveFish(world, 'ember', 2.2, 940);
  giveFish(world, 'lanternfish', 1.1, 985);
  giveFish(world, 'grandfather', 14.2, 1006, true);
  world.phase = 'card';
  settle(world, 0.4);
  // Price the card from the game's own value rule at the settled minute,
  // so the card and the catch log agree to the coin.
  const legendFish = world.hold[world.hold.length - 1];
  world.card = {
    speciesId: 'grandfather',
    kg: 14.2,
    value: valueOf(world, legendFish),
    isNew: true,
    isRecord: true,
    kept: true,
    clean: true,
    legend: true,
    order: true,
  };
}

// Shop: market hour on day 3 — the DAY LEDGER beside the harbor shop, an
// order bonus banked, market drift on the rows, license progress showing.
function stageShop(world) {
  world.phase = 'plan';
  world.day = 3;
  world.minute = 1072; // 17:52, market hour
  world.zone = 1;
  world.bait = 'shrimp';
  world.weatherOverride = 'breeze';
  world.weather = 'breeze';
  world.coins = 212;
  world.totalEarned = 486;
  world.dayCatches = 7;
  world.gear.rod = 1;
  world.gear.line = 1;
  world.gear.cooler = 1;
  world.ledger = [
    { day: 1, catches: 7, earned: 96, scraps: 0, spoilage: 18 },
    { day: 2, catches: 9, earned: 178, scraps: 12, spoilage: 31 },
  ];
  world.orders = [
    setOrder('stonebass', 2, 0, 2, true),
    setOrder('ember', 1, 2.5, 0, false),
    setOrder('lanternfish', 1, 0, 0, false),
  ];
  world.market.runner = 1.25;
  world.market.ember = 1.15;
  world.market.copperfin = 0.9;
  world.market.stonebass = 1.05;
  giveSale(world, 'stonebass', 4.1, 52, 9, 0.85, 31);
  giveSale(world, 'stonebass', 3.6, 47, 8, 0.86, 28);
  giveSale(world, 'runner', 5.2, 118, 17, 0.87, 0, true);
  world.dayEarned = 276;
  giveFish(world, 'ember', 3.1, 860, true);
  giveFish(world, 'glassgar', 1.4, 950);
  giveFish(world, 'lanternfish', 1.1, 1010);
  giveFish(world, 'copperfin', 1.0, 1040);
  world.shopOpen = true;
  settle(world, 0.3);
}

const SCENES = {
  plan: stagePlan,
  fight: stageFight,
  catch: stageCatch,
  shop: stageShop,
};

export function stageShot(name, world) {
  const scene = SCENES[name] || stagePlan;
  scene(world);
  world.message = '';
  world.messageT = 0;
}
