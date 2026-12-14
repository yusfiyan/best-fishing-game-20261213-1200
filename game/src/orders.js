// Tide Ledger — harbor orders and the daily market. Every dawn the harbor
// posts three orders: fish the market wants today, each paying a 60% bonus
// on top of the fish's value when it sells. Orders are the day's plan made
// visible — read them, pick the water and bait that answer them, and the
// ledger pays for the thinking. Beside them, the market drifts: every
// species carries a daily price multiplier (0.80x–1.30x), so the same fish
// is worth more on one day than the next and the ledger shows the drift.

import { SPECIES, speciesById } from './species.js';

export const ORDER_BONUS = 0.6; // +60% on a fish that fills an open order

// One order: { speciesId, need, minKg, filled, done }. need > 1 asks for
// that many fish; minKg > 0 asks for one fish at least that heavy.
function makeOrder(rng, speciesId, need, minKg) {
  return { speciesId, need, minKg, filled: 0, done: false };
}

export function orderText(order) {
  const species = speciesById.get(order.speciesId);
  if (order.minKg > 0) return `${species.name} ≥ ${order.minKg.toFixed(1)} kg`;
  return `${order.need} × ${species.name}`;
}

export function orderProgressText(order) {
  if (order.done) return 'DONE';
  if (order.minKg > 0) return 'open';
  return `${order.filled}/${order.need}`;
}

// The day's three orders: a count order from the working water, a weight
// order from the reef, and a stretch order from the trench (or the reef
// while the trench is still locked). Drawn from the world rng at dawn so a
// seed always posts the same board.
export function rollOrders(world) {
  const rng = world.rng;
  const pick = (zone) => {
    const pool = SPECIES.filter((s) => s.zone === zone);
    return pool[rng.int(0, pool.length - 1)];
  };
  const countSpecies = pick(rng.chance(0.5) ? 0 : 1);
  const weightSpecies = pick(1);
  const stretchZone = world.gear.rod >= 1 ? 2 : 1;
  const stretchSpecies = pick(stretchZone);
  const weightKg = Math.round((weightSpecies.kg[0] + (weightSpecies.kg[1] - weightSpecies.kg[0]) * rng.range(0.45, 0.7)) * 10) / 10;
  return [
    makeOrder(rng, countSpecies.id, rng.int(2, 3), 0),
    makeOrder(rng, weightSpecies.id, 1, weightKg),
    makeOrder(rng, stretchSpecies.id, 1, 0),
  ];
}

// Does this fish fill a slot of the order right now?
export function orderMatches(order, fish) {
  if (order.done) return false;
  if (fish.speciesId !== order.speciesId) return false;
  if (order.minKg > 0) return fish.kg >= order.minKg;
  return order.filled < order.need;
}

// The first open order this fish would fill, or null. Used for the catch
// card's ORDER tag and the sell-time bonus.
export function matchingOrder(world, fish) {
  return world.orders.find((order) => orderMatches(order, fish)) || null;
}

// Sell-time bookkeeping: mark the fish against its order, return the bonus
// coins it earns (60% of its sale value, rounded).
export function fillOrder(world, fish, saleValue) {
  const order = matchingOrder(world, fish);
  if (!order) return 0;
  order.filled += 1;
  if (order.minKg > 0 || order.filled >= order.need) {
    order.done = true;
    world.stats.ordersDone += 1;
  }
  return Math.round(saleValue * ORDER_BONUS);
}

// The daily market: one multiplier per species, 0.80x–1.30x in 0.05 steps,
// rerolled at dawn. fullValueOf reads it through marketOf().
export function rollMarket(world) {
  const market = {};
  for (const species of SPECIES) {
    market[species.id] = 0.8 + world.rng.int(0, 10) * 0.05;
  }
  return market;
}

export function marketOf(world, speciesId) {
  return world.market && world.market[speciesId] ? world.market[speciesId] : 1;
}

// "+18%" / "−12%" / "flat" for the ledger and the order board.
export function marketText(world, speciesId) {
  const pct = Math.round((marketOf(world, speciesId) - 1) * 100);
  if (pct > 0) return `+${pct}%`;
  if (pct < 0) return `−${-pct}%`;
  return 'flat';
}
