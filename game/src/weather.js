// Tide Ledger — weather: 3 states (Calm, Breeze, Storm) that turn over
// with each tide phase. Weather is a tradeoff the player reads before
// casting: a storm wakes the Deep Trench (+40% bites) and puts the
// shallows off (−30%), but casts drift off line and tension climbs faster
// in every fight. A breeze is the gentle middle: inshore fish feed, casts
// carry a little farther. The forecast is deterministic per seed, day and
// tide phase, so a replayed day replays its weather.

import { tideIndexAt } from './tides.js';

export const WEATHERS = [
  {
    id: 'calm',
    name: 'Calm',
    color: '#7fd88a',
    biteByZone: [1.0, 1.0, 1.0],
    drift: 0,
    tensionRate: 1.0,
    lines: ['Glass water. Every zone fishes', 'true, casts land where aimed.'],
  },
  {
    id: 'breeze',
    name: 'Breeze',
    color: '#ffd76a',
    biteByZone: [1.15, 1.15, 0.95],
    drift: 1.4,
    tensionRate: 1.06,
    lines: ['Inshore bites +15%. Casts carry', '+1.4 m farther on the wind.'],
  },
  {
    id: 'storm',
    name: 'Storm',
    color: '#ff9a5c',
    biteByZone: [0.7, 1.05, 1.4],
    drift: 2.6,
    tensionRate: 1.25,
    lines: ['Trench bites +40%, shallows −30%.', 'Casts drift · tension climbs fast.'],
  },
];

const weatherById = new Map(WEATHERS.map((w) => [w.id, w]));

// A small integer hash so weather needs no rng stream of its own and never
// disturbs the bite rolls: same seed, day and phase, same sky.
function weatherHash(seed, day, phaseIndex) {
  let h = (seed * 2654435761 + day * 40503 + phaseIndex * 65599) >>> 0;
  h ^= h >> 13;
  h = Math.imul(h, 0x5bd1e995) >>> 0;
  h ^= h >> 15;
  return h / 4294967296;
}

export function weatherForPhase(seed, day, phaseIndex) {
  const roll = weatherHash(seed, day, phaseIndex);
  if (roll < 0.45) return WEATHERS[0];
  if (roll < 0.8) return WEATHERS[1];
  return WEATHERS[2];
}

export function currentWeather(world) {
  if (world.weatherOverride) return weatherById.get(world.weatherOverride);
  return weatherForPhase(world.seed, world.day, tideIndexAt(world.minute));
}

export function weatherEffects(weatherId) {
  return weatherById.get(weatherId) || WEATHERS[0];
}

export function weatherBiteMultiplier(weatherId, zoneIndex) {
  return weatherEffects(weatherId).biteByZone[zoneIndex];
}

// How far the wind moves this cast, in metres: a breeze carries it long, a
// storm shoves it either way.
export function castDrift(world) {
  const weather = currentWeather(world);
  if (weather.id === 'storm') return world.rng.range(-weather.drift, weather.drift);
  return weather.drift;
}

export function weatherSummaryLine(world) {
  const weather = currentWeather(world);
  if (weather.id === 'storm') return 'Storm: trench fish bite +40%, casts drift';
  if (weather.id === 'breeze') return 'Breeze: inshore bites +15%, casts carry';
  return 'Calm: every zone fishes true';
}
