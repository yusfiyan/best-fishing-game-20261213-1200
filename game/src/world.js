// Tide Ledger — the world: one 7-day season of fishing days, 06:00 to
// 18:00, across 3 depth zones, 4 tide windows and 3 weathers. The chain
// the player reads: pick a zone and a bait under the day's weather, cast
// (the wind moves the landing), wait for a bite the tide and weather
// allow, fight the fish on the tension meter (fight.js), land it into a
// hold whose freshness drains by the hour, then sell at the harbor shop
// (shop.js) and read the day in the ledger (ledger.js). Deep fish pay
// best but fight long, wear the line, and spoil if the boat stays out
// too late. This file owns the clock, the cast and the bite; the fight,
// the shop and the ledger keep their own rules.

import {
  BAITS, CAMPAIGN_DAYS, COOLERS, DAY_END_MIN, DAY_START_MIN, EV_BITE, EV_CAST,
  EV_CATCH, EV_DAYEND, EV_ESCAPE, EV_HOOK, EV_PERFECT, EV_SNAP, EV_SPLASH, FIGHT, MIN_PER_SEC,
  RODS, START_COINS, ZONES,
} from './config.js';
import { bobberX, startFight, stepFight } from './fight.js';
import { closeDayLedger, valueOf } from './ledger.js';
import { matchingOrder, rollMarket, rollOrders } from './orders.js';
import { makeRng } from './random.js';
import { buyItem, sellHold } from './shop.js';
import { SPECIES, speciesBiteWeight, speciesBitingNow, speciesById } from './species.js';
import { tideAt } from './tides.js';
import { castDrift, currentWeather, weatherBiteMultiplier } from './weather.js';

export function createWorld(seed = 1) {
  const world = {
    rng: makeRng(seed),
    seed,
    time: 0,
    phase: 'title',
    day: 1,
    minute: DAY_START_MIN,
    coins: START_COINS,
    totalEarned: 0,
    gear: { rod: 0, line: 0, cooler: 0, lantern: false },
    baitStock: { worm: 12, shrimp: 6, squid: 2 },
    zone: 0,
    bait: 'worm',
    weather: 'calm',
    weatherOverride: null,
    hold: [],
    daySales: [],
    lineWear: 0,
    held: false,
    charge: 0,
    cast: null,
    bite: null,
    fight: null,
    card: null,
    shopOpen: false,
    logOpen: false,
    message: '',
    messageT: 0,
    dayCatches: 0,
    dayEarned: 0,
    ledger: [],
    collection: {},
    ambient: [],
    ambientT: 0,
    particles: [],
    verdict: null,
    events: 0,
    uiRegions: [],
    orders: [],
    market: {},
    shake: 0,
    perfectFlash: 0,
    stats: { ordersDone: 0, perfects: 0, bestKg: 0, bestSpeciesId: null },
  };
  for (const s of SPECIES) world.collection[s.id] = { count: 0, bestKg: 0 };
  world.weather = currentWeather(world).id;
  world.orders = rollOrders(world);
  world.market = rollMarket(world);
  refreshAmbient(world, true);
  return world;
}

export function tideNow(world) {
  return tideAt(world.minute);
}

export function clockText(world) {
  const h = Math.floor(world.minute / 60);
  const m = Math.floor(world.minute % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function say(world, text) {
  if (!text) return;
  world.message = text;
  world.messageT = 3.2;
}

function splash(world, x, y, n, spread = 60) {
  for (let i = 0; i < n; i++) {
    world.particles.push({
      x, y,
      vx: world.rng.range(-spread, spread),
      vy: world.rng.range(-210, -60),
      life: world.rng.range(0.35, 0.85),
      maxLife: 0.85,
      kind: 'drop',
    });
  }
  world.particles.push({ x, y, vx: 0, vy: 0, life: 0.9, maxLife: 0.9, kind: 'ring' });
  world.events |= EV_SPLASH;
}

// Ambient fish under the boat: every zone shows its own species, the
// current zone fuller and brighter, so the water itself teaches the chart
// — and the Deep Trench glows with its lanternfish instead of sitting dark.
function refreshAmbient(world, force = false) {
  const tide = tideNow(world).id;
  world.ambient = [];
  let slot = 0;
  for (const species of SPECIES) {
    const active = species.tides.includes(tide);
    const here = species.zone === world.zone;
    const count = here ? (active ? world.rng.int(2, 3) : world.rng.int(0, 1)) : 1;
    for (let i = 0; i < count; i++) {
      const zone = ZONES[species.zone];
      // Spread the shoal across the water in slots so species do not pile
      // onto one another at the right edge.
      const x = 545 + ((slot * 89) % 650) + world.rng.range(-12, 12);
      slot += 1;
      world.ambient.push({
        speciesId: species.id,
        x,
        y: world.rng.range(zone.top + 26, zone.bottom - 18),
        dir: world.rng.chance(0.5) ? 1 : -1,
        speed: world.rng.range(14, 34),
        phase: world.rng.range(0, Math.PI * 2),
        here,
      });
    }
  }
  if (force) world.ambientT = 0;
}

// The current zone's species with their bite weights: rarity × tide window
// × bait match × weather multiplier × lantern bonus.
export function activeSpecies(world) {
  const tide = tideNow(world).id;
  const bait = BAITS.find((b) => b.id === world.bait);
  const weatherMult = weatherBiteMultiplier(world.weather, world.zone);
  return SPECIES.filter((s) => s.zone === world.zone).map((species) => ({
    species,
    weight: speciesBiteWeight(species, tide, weatherMult, bait && bait.zone === world.zone, world.gear.lantern),
    biting: speciesBitingNow(species, tide),
  }));
}

export function setHeld(world, held) {
  world.held = held;
}

export function press(world) {
  if (world.phase === 'title') {
    world.phase = 'plan';
    say(world, 'Dawn on the water. Read the harbor orders, pick your water, hold SPACE to cast.');
    return;
  }
  if (world.phase === 'verdict') {
    world.phase = 'plan';
    say(world, 'The ledger stays open. Fish on, keeper of the tide.');
    return;
  }
  if (world.shopOpen || world.logOpen) return;
  if (world.phase === 'plan') {
    if (world.baitStock[world.bait] <= 0) {
      say(world, `No ${BAITS.find((b) => b.id === world.bait).name} left — buy bait at the shop (S).`);
      return;
    }
    world.phase = 'charge';
    world.charge = 0;
  } else if (world.phase === 'bite') {
    hookFish(world);
  } else if (world.phase === 'card') {
    world.card = null;
    world.phase = 'plan';
  }
}

export function release(world) {
  if (world.phase !== 'charge') return;
  const rod = RODS[world.gear.rod];
  const drift = castDrift(world);
  const dist = Math.max(4, 6 + world.charge * 22 * rod.cast + drift);
  world.baitStock[world.bait] -= 1;
  world.cast = { dist, bobberDip: 0, drift };
  world.phase = 'wait';
  const actives = activeSpecies(world);
  const totalWeight = actives.reduce((sum, a) => sum + a.weight, 0);
  const activity = Math.min(1.6, 0.35 + totalWeight / 60);
  const noBite = world.rng.chance(0.2);
  world.bite = {
    timer: world.rng.range(1.8, 6.5) / activity,
    window: 0,
    noBite,
    speciesId: null,
    kg: 0,
  };
  splash(world, bobberX(world), 152, 7, 40);
  world.events |= EV_CAST;
  if (Math.abs(drift) >= 1) {
    say(world, drift > 0 ? `The wind carried it ${drift.toFixed(1)} m long.` : `The wind pushed it ${Math.abs(drift).toFixed(1)} m short.`);
  }
}

function hookFish(world) {
  const species = speciesById.get(world.bite.speciesId);
  const kg = world.bite.kg;
  // Struck inside the first slice of the window: a PERFECT STRIKE. The
  // fish starts tired and lands as a clean catch worth 15% more.
  const perfect = world.bite.window > FIGHT.hookWindowSec - FIGHT.perfectWindowSec;
  world.bite = null;
  world.events |= EV_HOOK;
  if (perfect) {
    world.events |= EV_PERFECT;
    world.perfectFlash = 1.4;
    world.stats.perfects += 1;
  }
  startFight(world, species, kg, { splash, say }, perfect);
}

function landFish(world) {
  const fight = world.fight;
  const species = speciesById.get(fight.speciesId);
  const fish = { speciesId: species.id, kg: fight.kg, caughtMin: world.minute, clean: !!fight.perfect };
  if (fight.kg > world.stats.bestKg) {
    world.stats.bestKg = fight.kg;
    world.stats.bestSpeciesId = species.id;
  }
  const record = world.collection[species.id];
  const isNew = record.count === 0;
  const isRecord = fight.kg > record.bestKg;
  record.count += 1;
  record.bestKg = Math.max(record.bestKg, fight.kg);
  world.dayCatches += 1;
  const capacity = COOLERS[world.gear.cooler].capacity;
  let kept = true;
  if (world.hold.length >= capacity) {
    kept = false;
  } else {
    world.hold.push(fish);
  }
  world.card = {
    speciesId: species.id,
    kg: fight.kg,
    value: valueOf(world, fish),
    isNew,
    isRecord,
    kept,
    clean: fish.clean,
    legend: species.id === 'grandfather',
    order: kept && matchingOrder(world, fish) ? true : false,
  };
  world.fight = null;
  world.cast = null;
  world.phase = 'card';
  world.events |= EV_CATCH;
  splash(world, 520, 152, 16, 90);
}

function loseFish(world, snapped) {
  const species = speciesById.get(world.fight.speciesId);
  world.fight = null;
  world.cast = null;
  world.phase = 'plan';
  if (snapped) {
    world.events |= EV_SNAP;
    say(world, `The line snapped — the ${species.name} is gone. Ease off in the red.`);
  } else {
    world.events |= EV_ESCAPE;
    say(world, `The ${species.name} shook the hook loose. Keep some tension on a shake.`);
  }
}

const fightHooks = { splash, say, land: landFish, lose: loseFish };

export function chooseZone(world, index) {
  if (world.phase !== 'plan' || world.shopOpen) return;
  if (index === world.zone) return;
  const zone = ZONES[index];
  if (world.gear.rod < zone.rodTier) {
    say(world, `${zone.name} needs a ${RODS[zone.rodTier].name} — the shop (S) sells one.`);
    return;
  }
  world.minute += zone.travelMin;
  world.zone = index;
  refreshAmbient(world);
  say(world, `Rowed to ${zone.name} (${zone.depth}). ${zone.blurb}.`);
}

export function chooseBait(world, baitId) {
  if (world.phase !== 'plan' || world.shopOpen) return;
  world.bait = baitId;
  const bait = BAITS.find((b) => b.id === baitId);
  say(world, `${bait.name} on the hook — ${bait.blurb}.`);
}

export function toggleShop(world) {
  if (world.phase !== 'plan' && !world.shopOpen) return;
  world.shopOpen = !world.shopOpen;
  world.logOpen = false;
}

export function toggleLog(world) {
  if (world.phase === 'title') return;
  world.logOpen = !world.logOpen;
  if (world.logOpen) world.shopOpen = false;
}

export function sellAll(world) {
  say(world, sellHold(world));
}

export function buy(world, kind, index) {
  say(world, buyItem(world, kind, index));
}

export function endDay(world) {
  if (world.phase === 'title' || world.phase === 'verdict') return;
  closeDayLedger(world);
  world.events |= EV_DAYEND;
  world.shopOpen = false;
  world.logOpen = false;
  world.cast = null;
  world.bite = null;
  world.fight = null;
  world.card = null;
  if (world.day >= CAMPAIGN_DAYS && !world.verdict) {
    world.verdict = { won: false, day: world.day, earned: world.totalEarned };
    world.phase = 'verdict';
    return;
  }
  world.day += 1;
  world.minute = DAY_START_MIN;
  world.dayCatches = 0;
  world.dayEarned = 0;
  world.lineWear = 0;
  world.phase = 'plan';
  world.weather = currentWeather(world).id;
  world.orders = rollOrders(world);
  world.market = rollMarket(world);
  refreshAmbient(world);
  say(world, `Day ${world.day} dawns. New orders on the board. ${CAMPAIGN_DAYS - world.day + 1} days to the license.`);
}

export function step(world, dt) {
  world.events = 0;
  world.time += dt;
  if (world.messageT > 0) world.messageT -= dt;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt);
  if (world.perfectFlash > 0) world.perfectFlash = Math.max(0, world.perfectFlash - dt);

  for (const p of world.particles) {
    p.life -= dt;
    if (p.kind === 'drop') {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 520 * dt;
    }
  }
  world.particles = world.particles.filter((p) => p.life > 0);

  for (const fish of world.ambient) {
    fish.x += fish.dir * fish.speed * dt;
    fish.phase += dt * 3;
    if (fish.x > 1260) fish.dir = -1;
    if (fish.x < 510) fish.dir = 1;
  }
  world.ambientT += dt;
  if (world.ambientT > 9) {
    world.ambientT = 0;
    refreshAmbient(world);
  }

  const clockRuns = ['plan', 'charge', 'wait', 'bite', 'fight', 'card'].includes(world.phase) && !world.shopOpen && !world.logOpen;
  if (clockRuns) {
    world.minute += MIN_PER_SEC * dt;
    if (world.minute >= DAY_END_MIN) {
      world.minute = DAY_END_MIN;
      endDay(world);
      return world.events;
    }
  }
  const weatherId = currentWeather(world).id;
  if (weatherId !== world.weather) {
    world.weather = weatherId;
    if (world.phase === 'plan') {
      const weather = currentWeather(world);
      say(world, `The weather turns: ${weather.name}. ${weather.lines[0]}`);
    }
  }

  if (world.phase === 'charge') {
    world.charge = Math.min(1, world.charge + dt / 0.9);
    if (!world.held && world.charge > 0.05) release(world);
  } else if (world.phase === 'wait') {
    world.bite.timer -= dt;
    if (world.cast) world.cast.bobberDip = Math.max(0, world.cast.bobberDip - dt * 2);
    if (world.bite.timer <= 0) {
      if (world.bite.noBite) {
        world.cast = null;
        world.bite = null;
        world.phase = 'plan';
        say(world, 'No bite. The tide owes you nothing — cast again, or change water.');
      } else {
        const picked = world.rng.pickWeighted(activeSpecies(world), (a) => a.weight);
        world.bite.speciesId = picked.species.id;
        world.bite.kg = Math.round(world.rng.range(picked.species.kg[0], picked.species.kg[1]) * 10) / 10;
        world.bite.window = FIGHT.hookWindowSec;
        world.phase = 'bite';
        if (world.cast) world.cast.bobberDip = 1;
        splash(world, bobberX(world), 152, 6, 46);
        world.events |= EV_BITE;
      }
    }
  } else if (world.phase === 'bite') {
    world.bite.window -= dt;
    if (world.bite.window <= 0) {
      const species = speciesById.get(world.bite.speciesId);
      world.bite = null;
      world.cast = null;
      world.phase = 'plan';
      say(world, `Too slow — the ${species.name} spat the bait. Strike on the dip.`);
    }
  } else if (world.phase === 'fight') {
    stepFight(world, dt, fightHooks);
  }
  return world.events;
}
