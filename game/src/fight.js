// Tide Ledger — the fight: what happens between the strike and the boat.
// A hooked fish cycles through four modes the player reads off the tension
// meter: it runs (steady pull), rests (reel now), shakes (keep some
// tension on or the hook works loose) and surges (ease off or the line
// snaps — close in, a surge throws the fish clean out of the water).
// Holding reels the fish closer but drives tension up; tension in the red
// wears the line, and past the line's safe limit the line snaps. Storm
// weather makes tension climb 25% faster (see weather.js).

import { FIGHT, LINES, RODS } from './config.js';
import { currentWeather } from './weather.js';

// Where the line meets the water: 489 px is the rod's reach origin, each
// metre of cast distance moves the bobber 17.5 px right.
export function bobberX(world) {
  const dist = world.fight ? world.fight.dist : world.cast ? world.cast.dist : 14;
  return 489 + dist * 17.5;
}

// The tension this line can hold right now: its tier's ceiling, worn down
// by every second spent in the red.
export function safeTension(world) {
  return LINES[world.gear.line].safe - world.lineWear * 0.25;
}

export function fightModeLabel(mode) {
  if (mode === 'surge') return 'SURGE — ease off!';
  if (mode === 'legend') return 'THE OLD GRANDFATHER!';
  if (mode === 'shake') return 'SHAKING — keep tension on!';
  if (mode === 'rest') return 'resting — reel now!';
  return 'running — hold steady';
}

export function startFight(world, species, kg, hooks, perfect = false) {
  const sizeFactor = 0.7 + (kg / species.kg[1]) * 0.6;
  const legend = species.id === 'grandfather';
  world.fight = {
    speciesId: species.id,
    kg,
    dist: world.cast.dist,
    tension: 34,
    stamina: species.strength * 14 * sizeFactor * (perfect ? 0.72 : 1),
    staminaMax: species.strength * 14 * sizeFactor,
    hook: 100,
    mode: 'run',
    modeT: world.rng.range(1.6, 2.6),
    snapT: 0,
    leapT: 0,
    depth: 0.75,
    pull: species.strength * sizeFactor,
    perfect,
    legend,
  };
  world.phase = 'fight';
  hooks.splash(world, bobberX(world), 152, legend ? 22 : 10, 70);
  if (legend) world.shake = 0.35;
  hooks.say(world, legend
    ? 'THE OLD GRANDFATHER! The trench legend is on your line — hold steady!'
    : perfect
      ? `PERFECT STRIKE! ${species.name} on, already tired. Reel it in.`
      : `${species.name} on! Hold to reel — ease off when the meter reddens.`);
}

export function nextFightMode(world, hooks) {
  const fight = world.fight;
  const tired = fight.stamina <= 0;
  const table = [
    ['run', fight.speciesId === 'ray' ? 5 : 4],
    ['rest', tired ? 6 : 2.2],
    ['shake', fight.speciesId === 'eel' ? 4.5 : 2],
    ['surge', fight.legend ? 4.5 : fight.speciesId === 'glassgar' || fight.speciesId === 'runner' ? 4 : 1.6],
  ];
  const mode = world.rng.pickWeighted(table, (entry) => entry[1])[0];
  fight.mode = mode;
  fight.modeT = mode === 'surge' ? world.rng.range(0.6, 0.95)
    : mode === 'shake' ? world.rng.range(0.9, 1.4)
    : world.rng.range(1.4, 2.8);
  if (mode === 'surge') {
    world.shake = Math.max(world.shake, 0.22);
    if (fight.dist < 9 && world.rng.chance(fight.legend ? 0.92 : 0.7)) {
      fight.leapT = FIGHT.leapSec;
      hooks.splash(world, bobberX(world), 152, fight.legend ? 26 : 16, 90);
    }
  }
}

function modePull(mode) {
  if (mode === 'surge') return 1.7;
  if (mode === 'run') return 1.15;
  if (mode === 'shake') return 0.55;
  return 0.3;
}

// One simulation step of the fight. hooks: { splash, say, land, lose } —
// world.js owns what landing and losing mean for the hold and the ledger.
export function stepFight(world, dt, hooks) {
  const fight = world.fight;
  const rod = RODS[world.gear.rod];
  const line = LINES[world.gear.line];
  const tensionRate = currentWeather(world).tensionRate;
  fight.modeT -= dt;
  if (fight.modeT <= 0) nextFightMode(world, hooks);
  if (fight.leapT > 0) fight.leapT -= dt;

  const tired = fight.stamina <= 0;
  if (world.held) {
    fight.tension += (fight.pull * 8.5 * modePull(fight.mode) + 13) * (tired ? 0.4 : 1) * tensionRate * dt;
    const reelRate = FIGHT.reelBase * rod.reel * (tired ? 1.7 : 0.5) * (fight.tension > FIGHT.redFrom ? 0.72 : 1);
    fight.dist -= reelRate * dt;
  } else {
    fight.tension -= 48 * dt;
    if ((fight.mode === 'run' || fight.mode === 'surge') && !tired) {
      fight.dist += (0.9 + fight.pull * 0.22) * dt;
    }
  }
  fight.tension = Math.max(0, Math.min(140, fight.tension));

  if (fight.mode === 'run' || fight.mode === 'surge') {
    fight.stamina -= (fight.mode === 'surge' ? 7.5 : 4.5) * dt;
  }
  if (fight.tension > 60) fight.stamina -= (fight.tension - 60) * 0.07 * dt;
  if (fight.mode === 'rest') fight.stamina += 1.1 * dt;
  fight.stamina = Math.max(0, Math.min(fight.staminaMax, fight.stamina));

  if (fight.mode === 'shake') {
    fight.hook -= (fight.tension < FIGHT.slackDanger ? 30 : 3.5) * dt;
  } else if (fight.tension < 8) {
    fight.hook -= 6 * dt;
  } else {
    fight.hook = Math.min(100, fight.hook + 2.5 * dt);
  }

  if (fight.tension > FIGHT.redFrom) {
    world.lineWear = Math.min(100, world.lineWear + (fight.tension - FIGHT.redFrom) * 0.06 * line.wearRate * dt);
  }
  if (fight.tension > safeTension(world)) {
    fight.snapT += dt;
    if (fight.snapT > 0.35) {
      world.shake = 0.4;
      hooks.lose(world, true);
      return;
    }
  } else {
    fight.snapT = Math.max(0, fight.snapT - dt * 2);
  }

  fight.depth = Math.max(0.12, Math.min(0.95, fight.dist / 34));
  if (fight.hook <= 0) {
    hooks.lose(world, false);
    return;
  }
  if (fight.dist <= 1.2) hooks.land(world);
}
