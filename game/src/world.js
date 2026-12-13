// Tide Ledger — the rules. A day runs 06:00 to 18:00 across 3 depth zones and
// 4 tide windows. The chain the player reads: pick a zone and a bait, cast,
// wait for a bite the tide allows, fight the fish on a tension meter (too
// tight snaps the line, too slack shakes the hook loose), land it into a hold
// whose freshness — and value — drains by the hour, then sell at the shop and
// buy gear that opens deeper water. Deep fish pay best but fight long, wear
// the line, and spoil if the boat stays out too late.

import {
  BAITS, CAMPAIGN_DAYS, COOLERS, DAY_END_MIN, DAY_START_MIN, FIGHT, LANTERN,
  LICENSE_PRICE, LINES, MIN_PER_SEC, RODS, SPECIES, START_COINS, ZONES, tideAt,
} from './config.js';
import { makeRng } from './random.js';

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

const speciesById = new Map(SPECIES.map((s) => [s.id, s]));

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
    hold: [],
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
  };
  for (const s of SPECIES) world.collection[s.id] = { count: 0, bestKg: 0 };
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

export function freshnessOf(world, fish) {
  const decay = COOLERS[world.gear.cooler].decay;
  const aged = (world.minute - fish.caughtMin) / 540;
  return Math.max(0.3, Math.min(1, 1 - aged * decay));
}

export function valueOf(world, fish) {
  const species = speciesById.get(fish.speciesId);
  return Math.max(1, Math.round(fish.kg * species.price * freshnessOf(world, fish)));
}

export function holdValue(world) {
  return world.hold.reduce((sum, fish) => sum + valueOf(world, fish), 0);
}

export function safeTension(world) {
  return LINES[world.gear.line].safe - world.lineWear * 0.25;
}

function say(world, text) {
  world.message = text;
  world.messageT = 3.2;
}

function splash(world, x, y, n, spread = 60) {
  for (let i = 0; i < n; i++) {
    world.particles.push({
      x, y,
      vx: world.rng.range(-spread, spread),
      vy: world.rng.range(-190, -60),
      life: world.rng.range(0.35, 0.8),
      maxLife: 0.8,
      kind: 'drop',
    });
  }
  world.particles.push({ x, y, vx: 0, vy: 0, life: 0.9, maxLife: 0.9, kind: 'ring' });
  world.events |= EV_SPLASH;
}

// Ambient fish the renderer draws under the boat: the species the current
// zone and tide actually hold, so the water itself teaches the chart.
function refreshAmbient(world, force = false) {
  const tide = tideNow(world).id;
  const pool = SPECIES.filter((s) => s.zone === world.zone);
  world.ambient = [];
  for (const species of pool) {
    const active = species.tides.includes(tide);
    const count = active ? world.rng.int(2, 4) : world.rng.int(0, 1);
    for (let i = 0; i < count; i++) {
      const zone = ZONES[species.zone];
      world.ambient.push({
        speciesId: species.id,
        x: world.rng.range(520, 1220),
        y: world.rng.range(zone.top + 26, zone.bottom - 18),
        dir: world.rng.chance(0.5) ? 1 : -1,
        speed: world.rng.range(14, 34),
        phase: world.rng.range(0, Math.PI * 2),
      });
    }
  }
  if (force) world.ambientT = 0;
}

export function activeSpecies(world) {
  const tide = tideNow(world).id;
  const bait = BAITS.find((b) => b.id === world.bait);
  return SPECIES.filter((s) => s.zone === world.zone).map((species) => {
    let weight = species.rarity;
    weight *= species.tides.includes(tide) ? 1 : 0.1;
    weight *= bait && bait.zone === world.zone ? 1.6 : 0.35;
    if (world.gear.lantern && tide === 'falling') weight *= 1.4;
    return { species, weight, biting: species.tides.includes(tide) };
  });
}

export function setHeld(world, held) {
  world.held = held;
}

export function press(world) {
  if (world.phase === 'title') {
    world.phase = 'plan';
    say(world, 'Dawn on the water. Pick a zone and bait, then hold SPACE to cast.');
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
  const dist = 6 + world.charge * 22 * rod.cast;
  world.baitStock[world.bait] -= 1;
  world.cast = { dist, bobberDip: 0 };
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
}

export function bobberX(world) {
  const dist = world.fight ? world.fight.dist : world.cast ? world.cast.dist : 14;
  return 489 + dist * 17.5;
}

function hookFish(world) {
  const species = speciesById.get(world.bite.speciesId);
  const kg = world.bite.kg;
  const sizeFactor = 0.7 + (kg / species.kg[1]) * 0.6;
  world.fight = {
    speciesId: species.id,
    kg,
    dist: world.cast.dist,
    tension: 34,
    stamina: species.strength * 14 * sizeFactor,
    staminaMax: species.strength * 14 * sizeFactor,
    hook: 100,
    mode: 'run',
    modeT: world.rng.range(1.6, 2.6),
    snapT: 0,
    leapT: 0,
    depth: 0.75,
    pull: species.strength * sizeFactor,
  };
  world.bite = null;
  world.phase = 'fight';
  world.events |= EV_HOOK;
  splash(world, bobberX(world), 152, 10, 70);
  say(world, `${species.name} on! Hold to reel — ease off when the meter reddens.`);
}

function landFish(world) {
  const fight = world.fight;
  const species = speciesById.get(fight.speciesId);
  const fish = { speciesId: species.id, kg: fight.kg, caughtMin: world.minute };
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

function nextFightMode(world) {
  const fight = world.fight;
  const species = speciesById.get(fight.speciesId);
  const tired = fight.stamina <= 0;
  const table = [
    ['run', species.shape.pattern === 'ray' ? 5 : 4],
    ['rest', tired ? 6 : 2.2],
    ['shake', species.shape.pattern === 'eel' ? 4.5 : 2],
    ['surge', species.id === 'glassgar' || species.id === 'runner' ? 4 : 1.6],
  ];
  const mode = world.rng.pickWeighted(table, (entry) => entry[1])[0];
  fight.mode = mode;
  fight.modeT = mode === 'surge' ? world.rng.range(0.6, 0.95)
    : mode === 'shake' ? world.rng.range(0.9, 1.4)
    : world.rng.range(1.4, 2.8);
  if (mode === 'surge' && fight.dist < 9 && world.rng.chance(0.7)) {
    fight.leapT = 0.55;
    splash(world, bobberX(world), 152, 12, 80);
  }
}

function stepFight(world, dt) {
  const fight = world.fight;
  const rod = RODS[world.gear.rod];
  const line = LINES[world.gear.line];
  fight.modeT -= dt;
  if (fight.modeT <= 0) nextFightMode(world);
  if (fight.leapT > 0) fight.leapT -= dt;

  const tired = fight.stamina <= 0;
  const modePull = fight.mode === 'surge' ? 1.7 : fight.mode === 'run' ? 1.15 : fight.mode === 'shake' ? 0.55 : 0.3;
  if (world.held) {
    fight.tension += (fight.pull * 8.5 * modePull + 13) * (tired ? 0.4 : 1) * dt;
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
      loseFish(world, true);
      return;
    }
  } else {
    fight.snapT = Math.max(0, fight.snapT - dt * 2);
  }

  fight.depth = Math.max(0.12, Math.min(0.95, fight.dist / 34));
  if (fight.hook <= 0) {
    loseFish(world, false);
    return;
  }
  if (fight.dist <= 1.2) landFish(world);
}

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
  if (world.hold.length === 0) {
    say(world, 'The hold is empty — nothing to sell.');
    return;
  }
  const total = holdValue(world);
  const count = world.hold.length;
  world.coins += total;
  world.totalEarned += total;
  world.dayEarned += total;
  world.hold = [];
  world.events |= EV_COIN;
  say(world, `Sold ${count} fish for ${total} coins. The ledger smiles.`);
}

export function buy(world, kind, index) {
  if (kind === 'bait') {
    const bait = BAITS[index];
    if (world.coins < bait.price) { say(world, `Not enough coins for ${bait.name}.`); return; }
    world.coins -= bait.price;
    world.baitStock[bait.id] += bait.pack;
    world.events |= EV_BUY;
    say(world, `Bought ${bait.pack} × ${bait.name}.`);
    return;
  }
  if (kind === 'lantern') {
    if (world.gear.lantern) { say(world, 'The lantern already hangs on the bow.'); return; }
    if (world.coins < LANTERN.price) { say(world, 'Not enough coins for the lantern.'); return; }
    world.coins -= LANTERN.price;
    world.gear.lantern = true;
    world.events |= EV_BUY;
    say(world, 'Harbor Lantern lit — falling-tide fish come closer.');
    return;
  }
  if (kind === 'license') {
    if (world.coins < LICENSE_PRICE) { say(world, `The Harbor License costs ${LICENSE_PRICE} coins.`); return; }
    world.coins -= LICENSE_PRICE;
    world.verdict = { won: true, day: world.day, earned: world.totalEarned };
    world.shopOpen = false;
    world.phase = 'verdict';
    world.events |= EV_COIN;
    return;
  }
  const ladders = { rod: RODS, line: LINES, cooler: COOLERS };
  const ladder = ladders[kind];
  const current = world.gear[kind];
  if (index !== current + 1 || index >= ladder.length) return;
  const item = ladder[index];
  if (world.coins < item.price) { say(world, `Not enough coins for the ${item.name}.`); return; }
  world.coins -= item.price;
  world.gear[kind] = index;
  world.events |= EV_BUY;
  say(world, `${item.name} fitted — ${item.blurb}.`);
}

export function endDay(world) {
  if (world.phase === 'title' || world.phase === 'verdict') return;
  let scraps = 0;
  if (world.hold.length > 0) {
    scraps = world.hold.reduce((sum, fish) => {
      const species = speciesById.get(fish.speciesId);
      return sum + Math.max(1, Math.round(fish.kg * species.price * 0.3));
    }, 0);
    world.coins += scraps;
    world.totalEarned += scraps;
    world.dayEarned += scraps;
    world.hold = [];
  }
  world.ledger.push({
    day: world.day,
    catches: world.dayCatches,
    earned: world.dayEarned,
    scraps,
  });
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
  refreshAmbient(world);
  say(world, `Day ${world.day} dawns. Fresh line, fresh tide. ${CAMPAIGN_DAYS - world.day + 1} days to the license.`);
}

export function step(world, dt) {
  world.events = 0;
  world.time += dt;
  if (world.messageT > 0) world.messageT -= dt;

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
    stepFight(world, dt);
  }
  return world.events;
}
