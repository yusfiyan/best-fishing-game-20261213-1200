// Tide Ledger — entry point. Wires the world, the renderer, input and sound
// into one fixed-step loop. ?seed=N replays a day; ?shot=plan|fight|catch|shop
// stages the screenshot scenes and holds the frame still for the camera.

import {
  EV_BITE, EV_BUY, EV_CAST, EV_CATCH, EV_COIN, EV_DAYEND, EV_ESCAPE, EV_HOOK,
  EV_PERFECT, EV_SNAP, EV_SPLASH, STEP,
} from './config.js';
import { attachInput } from './input.js';
import { draw } from './render.js';
import { stageShot } from './shots.js';
import {
  initSound, playBite, playBuy, playCast, playCatch, playCoin, playDayEnd,
  playEscape, playHook, playPerfect, playSnap, playSplash, setReel,
} from './sound.js';
import { createWorld, step } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 7;
const world = createWorld(seed);
world.muted = false;

const shot = params.get('shot');
if (shot) stageShot(shot, world);

attachInput(canvas, world, () => {
  if (!world.muted) initSound();
});

function playEvents(events) {
  if (world.muted) return;
  if (events & EV_CAST) playCast();
  if (events & EV_BITE) playBite();
  if (events & EV_HOOK) playHook();
  if (events & EV_PERFECT) playPerfect();
  if (events & EV_CATCH) playCatch();
  if (events & EV_SNAP) playSnap();
  if (events & EV_ESCAPE) playEscape();
  if (events & EV_COIN) playCoin();
  if (events & EV_BUY) playBuy();
  if (events & EV_DAYEND) playDayEnd();
  if ((events & EV_SPLASH) && !(events & (EV_CAST | EV_HOOK | EV_CATCH))) playSplash(false);
}

let last = performance.now();
let acc = 0;
let announced = '';

function frame(now) {
  acc += Math.min(0.25, (now - last) / 1000);
  last = now;
  let events = 0;
  // A staged screenshot scene holds its frame: the leap stays mid-air and
  // the spray stays up, exactly as shots.js composed them.
  if (!shot) {
    while (acc >= STEP) {
      events |= step(world, STEP);
      acc -= STEP;
    }
  }
  playEvents(events);
  setReel(!world.muted && world.phase === 'fight' && world.held, world.fight ? world.fight.tension : 0);
  draw(ctx, world);

  // Screen-reader status line: phase changes and catches, announced politely.
  const line = world.phase === 'fight'
    ? `Fighting a fish, ${world.fight.dist.toFixed(1)} metres out, tension ${Math.round(world.fight.tension)}`
    : world.phase === 'card' && world.card
      ? `Caught a ${world.card.kg.toFixed(1)} kilo fish worth ${world.card.value} coins`
      : world.message || '';
  if (line && line !== announced) {
    announced = line;
    status.textContent = line;
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
