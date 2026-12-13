// Tide Ledger — screenshot scenes behind ?shot=plan|fight|catch|shop. Each
// scene builds a real mid-game state with the game's own rules (a fish on
// the line with real tension, a hold with real freshness, a shop with real
// prices) and steps it forward a few frames, so the frame is what play
// actually looks like and the same seed always gives the same frame.

import { STEP } from './config.js';
import { bobberX, setHeld, step } from './world.js';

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

function stagePlan(world) {
  world.phase = 'plan';
  world.day = 1;
  world.minute = 398; // 06:38, Dawn Slack
  world.zone = 1;
  world.bait = 'shrimp';
  world.coins = 40;
  settle(world, 1.2);
}

function stageFight(world) {
  world.phase = 'plan';
  world.day = 2;
  world.minute = 1002; // 16:42, Falling Tide
  world.zone = 1;
  world.bait = 'shrimp';
  world.coins = 137;
  world.dayCatches = 6;
  world.lineWear = 24;
  world.gear.line = 1;
  giveFish(world, 'moonperch', 1.8, 640);
  giveFish(world, 'copperfin', 0.9, 780);
  giveFish(world, 'stonebass', 3.4, 905);
  world.cast = { dist: 8.6, bobberDip: 0 };
  world.fight = {
    speciesId: 'ember',
    kg: 2.9,
    dist: 8.6,
    tension: 91,
    stamina: 21,
    staminaMax: 60,
    hook: 82,
    mode: 'surge',
    modeT: 0.8,
    snapT: 0,
    leapT: 0.34,
    depth: 0.3,
    pull: 6.2,
  };
  world.phase = 'fight';
  settle(world, 0.12, true);
  // Hold the leap mid-air for the frame, spray included.
  if (world.fight) {
    world.fight.leapT = 0.3;
    const fx = bobberX(world);
    for (let i = 0; i < 12; i++) {
      world.particles.push({
        x: fx + world.rng.range(-16, 16),
        y: 150,
        vx: world.rng.range(-70, 70),
        vy: world.rng.range(-170, -50),
        life: world.rng.range(0.3, 0.7),
        maxLife: 0.8,
        kind: 'drop',
      });
    }
    world.particles.push({ x: fx, y: 152, vx: 0, vy: 0, life: 0.7, maxLife: 0.9, kind: 'ring' });
  }
}

function stageCatch(world) {
  world.phase = 'plan';
  world.day = 3;
  world.minute = 1010; // 16:50, Falling Tide
  world.zone = 2;
  world.bait = 'squid';
  world.coins = 268;
  world.dayCatches = 7;
  world.gear.rod = 1;
  world.gear.lantern = true;
  giveFish(world, 'runner', 4.2, 760);
  giveFish(world, 'eel', 2.6, 880);
  giveFish(world, 'ember', 2.2, 940);
  giveFish(world, 'lanternfish', 1.1, 1006);
  world.card = {
    speciesId: 'lanternfish',
    kg: 1.1,
    value: 63,
    isNew: true,
    isRecord: true,
    kept: true,
  };
  world.phase = 'card';
  settle(world, 0.4);
}

function stageShop(world) {
  world.phase = 'plan';
  world.day = 3;
  world.minute = 1072; // 17:52, market hour
  world.zone = 1;
  world.bait = 'shrimp';
  world.coins = 212;
  world.totalEarned = 486;
  world.dayCatches = 8;
  world.gear.rod = 1;
  world.gear.line = 1;
  world.ledger = [
    { day: 1, catches: 7, earned: 96, scraps: 0 },
    { day: 2, catches: 9, earned: 178, scraps: 12 },
  ];
  giveFish(world, 'stonebass', 4.1, 620);
  giveFish(world, 'moonperch', 2.0, 745);
  giveFish(world, 'ember', 3.1, 860);
  giveFish(world, 'glassgar', 1.4, 950);
  giveFish(world, 'runner', 5.2, 1030);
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
