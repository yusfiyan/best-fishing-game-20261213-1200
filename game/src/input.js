// Tide Ledger — keyboard and mouse. SPACE (or mouse held on the water) is the
// one verb: charge the cast, strike the bite, reel the fight. Panels are
// clickable through the regions render.js publishes each frame.

import {
  buy, chooseBait, chooseZone, endDay, press, release, sellAll, setHeld,
  toggleLog, toggleShop,
} from './world.js';

const BAIT_KEYS = { KeyQ: 'worm', KeyW: 'shrimp', KeyE: 'squid' };

export function attachInput(canvas, world, onFirstGesture) {
  let gestured = false;
  const gesture = () => {
    if (!gestured) {
      gestured = true;
      onFirstGesture();
    }
  };

  function dispatch(action) {
    if (!action) return;
    if (action.type === 'zone') chooseZone(world, action.index);
    else if (action.type === 'bait') chooseBait(world, action.id);
    else if (action.type === 'sell') sellAll(world);
    else if (action.type === 'buy') buy(world, action.kind, action.index);
    else if (action.type === 'endday') endDay(world);
    else if (action.type === 'log') toggleLog(world);
  }

  function regionAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    const regions = world.uiRegions || [];
    for (let i = regions.length - 1; i >= 0; i--) {
      const r = regions[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r;
    }
    return null;
  }

  window.addEventListener('keydown', (event) => {
    gesture();
    if (event.repeat) {
      if (event.code === 'Space') event.preventDefault();
      return;
    }
    if (event.code === 'Space') {
      event.preventDefault();
      setHeld(world, true);
      press(world);
    } else if (event.code === 'Digit1' || event.code === 'Digit2' || event.code === 'Digit3') {
      if (world.shopOpen) buyRow(world, Number(event.code.slice(-1)));
      else chooseZone(world, Number(event.code.slice(-1)) - 1);
    } else if (event.code.startsWith('Digit') && world.shopOpen) {
      buyRow(world, Number(event.code.slice(-1)));
    } else if (BAIT_KEYS[event.code]) {
      chooseBait(world, BAIT_KEYS[event.code]);
    } else if (event.code === 'KeyS') {
      toggleShop(world);
    } else if (event.code === 'KeyL') {
      toggleLog(world);
    } else if (event.code === 'KeyV' && world.shopOpen) {
      sellAll(world);
    } else if (event.code === 'KeyH' && world.shopOpen) {
      endDay(world);
    } else if (event.code === 'KeyM') {
      world.muted = !world.muted;
    } else if (event.code === 'Escape') {
      if (world.shopOpen) toggleShop(world);
      if (world.logOpen) toggleLog(world);
    }
  });

  window.addEventListener('keyup', (event) => {
    if (event.code === 'Space') {
      setHeld(world, false);
      release(world);
    }
  });

  canvas.addEventListener('pointerdown', (event) => {
    gesture();
    const region = regionAt(event.clientX, event.clientY);
    if (region) {
      dispatch(region.action());
      return;
    }
    setHeld(world, true);
    press(world);
  });
  window.addEventListener('pointerup', () => {
    if (world.held) {
      setHeld(world, false);
      release(world);
    }
  });
  canvas.addEventListener('pointermove', (event) => {
    canvas.style.cursor = regionAt(event.clientX, event.clientY) ? 'pointer' : 'default';
  });
}

// Shop rows are numbered 1..8 in render order: rod, line, cooler, lantern,
// three bait packs, license.
function buyRow(world, n) {
  if (n === 1) buy(world, 'rod', world.gear.rod + 1);
  else if (n === 2) buy(world, 'line', world.gear.line + 1);
  else if (n === 3) buy(world, 'cooler', world.gear.cooler + 1);
  else if (n === 4) buy(world, 'lantern', 0);
  else if (n >= 5 && n <= 7) buy(world, 'bait', n - 5);
  else if (n === 8) buy(world, 'license', 0);
}
