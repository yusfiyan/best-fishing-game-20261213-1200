// Tide Ledger — screenshot scenes behind ?shot=plan|fight|catch|shop. Each
// scene builds a real mid-game state with the game's own rules (a fish on
// the line mid-leap, a storm over the reef, a ledger with real spoilage)
// and steps it forward a few frames, so the frame is what play actually
// looks like and the same seed always gives the same frame. main.js holds
// the staged frame still for the camera.

import { FIGHT, STEP } from './config.js';
import { bobberX } from './fight.js';
import { setHeld, step } from './world.js';

function settle(world, seconds, held = false) {
  world.ambientT = 99; // force the ambient shoal to match the staged zone/tide
  setHeld(world, held);
  const frames = Math.round(seconds / STEP);
  for (let i = 0; i < frames; i++) step(world, STEP);
  setHeld(world, false);
}

function giveFish(world, speciesId, kg, caughtMin) {
  world.hold.push({ speciesId, kg, caughtMin });
  const rec = world.collection[speciesId];
  rec.count += 1;
  rec.bestKg = Math.max(rec.bestKg, kg);
}

function giveSale(world, speciesId, kg, value, loss, fresh) {
  world.daySales.push({ speciesId, kg, value, loss, fresh });
  const rec = world.collection[speciesId];
  rec.count += 1;
  rec.bestKg = Math.max(rec.bestKg, kg);
}

// Plan: a storm over the Kelp Reef at High Water — Moon Perch and Glass
// Gar biting, the trench tempting at +40%, rain in the sky.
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
  giveFish(world, 'copperfin', 0.9, 560);
  giveFish(world, 'moonperch', 1.7, 700);
  settle(world, 1.2);
}

// Fight (the cover): an Ember Snapper surging clean out of the water on a
// falling tide, line taut, tension deep in the red.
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
  world.cast = { dist: 7.4, bobberDip: 0, drift: 1.4 };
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

// Catch: the Abyss Lanternfish, new to the collection, over a catch log
// strip showing the whole day — three sold, three still in the hold.
function stageCatch(world) {
  world.phase = 'plan';
  world.day = 3;
  world.minute = 1010; // 16:50, Falling Tide
  world.zone = 2;
  world.bait = 'squid';
  world.weatherOverride = 'calm';
  world.weather = 'calm';
  world.coins = 268;
  world.dayCatches = 6;
  world.gear.rod = 1;
  world.gear.lantern = true;
  giveSale(world, 'runner', 4.2, 96, 13, 0.88);
  giveSale(world, 'eel', 2.6, 71, 7, 0.91);
  giveSale(world, 'copperfin', 1.1, 9, 1, 0.9);
  giveFish(world, 'ember', 2.2, 940);
  giveFish(world, 'moonperch', 1.9, 965);
  giveFish(world, 'lanternfish', 1.1, 1006);
  world.card = {
    speciesId: 'lanternfish',
    kg: 1.1,
    value: 65,
    isNew: true,
    isRecord: true,
    kept: true,
  };
  world.phase = 'card';
  settle(world, 0.4);
}

// Shop: market hour on day 3 — the DAY LEDGER beside the harbor shop,
// three fish sold, four draining in the hold, license progress showing.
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
  giveSale(world, 'stonebass', 4.1, 52, 9, 0.85);
  giveSale(world, 'moonperch', 2.0, 24, 4, 0.86);
  giveSale(world, 'runner', 5.2, 118, 17, 0.87);
  world.dayEarned = 194;
  giveFish(world, 'ember', 3.1, 860);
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
