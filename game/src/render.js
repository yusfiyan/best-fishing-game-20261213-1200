// Tide Ledger — rendering the scene: sky and boat above the waterline, a
// depth cross-section below it, so the line, the fish on it and the zone
// it came from all read in a single frame. Weather shows in the sky
// (storm rain, faster clouds), the fight HUD is built to read at a
// glance — a big arc tension gauge, a surge banner, thick bars — and the
// interface keeps to the top bar and the left rail so the water stays
// water. The shop and ledger panels draw from shop.js and ledger.js.

import { BAITS, CAMPAIGN_DAYS, COOLERS, FIELD, FIGHT, LICENSE_PRICE, RODS, ZONES } from './config.js';
import { bobberX, fightModeLabel, safeTension } from './fight.js';
import { dayLedgerRows, drawDayLedgerPanel, drawLedgerBook, freshnessOf, holdValue, spoilageLossToday } from './ledger.js';
import { marketText, matchingOrder, orderProgressText, orderText } from './orders.js';
import { drawHarborShop } from './shop.js';
import { drawSpeciesFish, speciesById } from './species.js';
import { TIDES, tideWindowText } from './tides.js';
import { DIM, GOLD, GREEN, INK, RED, addRegion, drawBar, drawPanel, drawText } from './ui.js';
import { currentWeather } from './weather.js';
import { activeSpecies, clockText, tideNow } from './world.js';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mixColor(c1, c2, t) {
  const p = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const a = p(c1);
  const b = p(c2);
  return `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
}

// Sky palettes keyed by hour: dawn gold, morning blue, noon bright, dusk ember.
const SKIES = [
  { at: 360, top: '#2c3e63', mid: '#c97e5a', low: '#f7c873', sun: '#ffd76a' },
  { at: 540, top: '#4a7fb8', mid: '#8fc3e8', low: '#d9edf7', sun: '#fff3b0' },
  { at: 780, top: '#3f83c4', mid: '#7fb8e8', low: '#cfe9f7', sun: '#fff8cc' },
  { at: 960, top: '#46608f', mid: '#d98a5a', low: '#f2a65a', sun: '#ffb35c' },
  { at: 1080, top: '#232c4a', mid: '#8a4a5a', low: '#e07a4a', sun: '#ff9a5c' },
];

function skyAt(minute) {
  for (let i = 0; i < SKIES.length - 1; i++) {
    const a = SKIES[i];
    const b = SKIES[i + 1];
    if (minute >= a.at && minute <= b.at) {
      const t = (minute - a.at) / (b.at - a.at);
      return {
        top: mixColor(a.top, b.top, t),
        mid: mixColor(a.mid, b.mid, t),
        low: mixColor(a.low, b.low, t),
        sun: mixColor(a.sun, b.sun, t),
      };
    }
  }
  return SKIES[SKIES.length - 1];
}

function drawSky(ctx, world) {
  const sky = skyAt(world.minute);
  const weather = currentWeather(world);
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD.surfaceY);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(0.62, sky.mid);
  grad.addColorStop(1, sky.low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.surfaceY);

  // Sun travelling its arc across the day, dimmed under storm cloud.
  const dayFrac = (world.minute - 360) / 720;
  const sunX = 180 + dayFrac * 920;
  const sunY = FIELD.surfaceY - 14 - Math.sin(dayFrac * Math.PI) * 92;
  ctx.globalAlpha = weather.id === 'storm' ? 0.35 : 1;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 90);
  sunGlow.addColorStop(0, sky.sun);
  sunGlow.addColorStop(0.25, 'rgba(255,240,180,0.55)');
  sunGlow.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(sunX - 90, sunY - 90, 180, 180);
  ctx.fillStyle = sky.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Clouds drift with the wind: slow in calm, racing in a storm.
  const cloudSpeed = weather.id === 'storm' ? 26 : weather.id === 'breeze' ? 11 : 4;
  ctx.fillStyle = weather.id === 'storm' ? 'rgba(52,66,84,0.85)' : 'rgba(255,255,255,0.5)';
  const clouds = [[240, 34, 66], [560, 22, 88], [880, 40, 58], [1120, 26, 76], [420, 52, 52]];
  for (const [cx, cy, w] of clouds) {
    const x = ((cx + world.time * cloudSpeed) % 1400) - 60;
    ctx.beginPath();
    ctx.ellipse(x, cy, w, 11, 0, 0, Math.PI * 2);
    ctx.ellipse(x + w * 0.4, cy + 5, w * 0.6, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Storm rain: slanted streaks sweeping the sky.
  if (weather.id === 'storm') {
    ctx.fillStyle = 'rgba(24,36,54,0.3)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.surfaceY);
    ctx.strokeStyle = 'rgba(200,228,248,0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 46; i++) {
      const rx = ((i * 173 + world.time * 420) % 1320) - 20;
      const ry = ((i * 97 + world.time * 560) % 170) - 10;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 5, ry + 13);
    }
    ctx.stroke();
  }

  // Distant headlands.
  ctx.fillStyle = 'rgba(38,58,78,0.75)';
  ctx.beginPath();
  ctx.moveTo(0, FIELD.surfaceY);
  ctx.quadraticCurveTo(180, 96, 420, FIELD.surfaceY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(38,58,78,0.5)';
  ctx.beginPath();
  ctx.moveTo(940, FIELD.surfaceY);
  ctx.quadraticCurveTo(1120, 108, 1280, FIELD.surfaceY);
  ctx.closePath();
  ctx.fill();
}

function drawWater(ctx, world) {
  const weather = currentWeather(world);
  const grad = ctx.createLinearGradient(0, FIELD.surfaceY, 0, FIELD.height);
  grad.addColorStop(0, '#2e7fa8');
  grad.addColorStop(0.35, '#1d5f86');
  grad.addColorStop(0.7, '#123f63');
  grad.addColorStop(1, '#0a2742');
  ctx.fillStyle = grad;
  ctx.fillRect(0, FIELD.surfaceY, FIELD.width, FIELD.height - FIELD.surfaceY);

  // Zone bands with depth labels on the right edge.
  for (const zone of ZONES) {
    const selected = ZONES[world.zone] === zone;
    ctx.fillStyle = selected ? 'rgba(255,215,106,0.08)' : 'rgba(255,255,255,0.02)';
    ctx.fillRect(0, zone.top, FIELD.width, zone.bottom - zone.top);
    ctx.strokeStyle = 'rgba(180,220,245,0.18)';
    ctx.setLineDash([6, 7]);
    ctx.beginPath();
    ctx.moveTo(0, zone.bottom);
    ctx.lineTo(FIELD.width, zone.bottom);
    ctx.stroke();
    ctx.setLineDash([]);
    drawText(ctx, `${zone.name} · ${zone.depth}`, FIELD.width - 14, zone.top + 15, 13, selected ? GOLD : 'rgba(200,228,248,0.6)', 'right', '700');
  }

  // Light rays slanting from the sun side, gone under storm cloud.
  if (weather.id !== 'storm') {
    ctx.fillStyle = 'rgba(255,240,190,0.05)';
    for (let i = 0; i < 4; i++) {
      const x = 420 + i * 210 + Math.sin(world.time * 0.3 + i) * 12;
      ctx.beginPath();
      ctx.moveTo(x, FIELD.surfaceY);
      ctx.lineTo(x + 46, FIELD.surfaceY);
      ctx.lineTo(x + 130, 430);
      ctx.lineTo(x + 40, 430);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Reef: kelp and coral in the middle band.
  ctx.strokeStyle = 'rgba(64,160,110,0.8)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 9; i++) {
    const x = 330 + i * 108;
    const sway = Math.sin(world.time * 1.2 + i * 1.7) * 7;
    const topY = 262 + (i % 3) * 12;
    ctx.beginPath();
    ctx.moveTo(x, 344);
    ctx.quadraticCurveTo(x + sway, 300, x + sway * 1.6, topY);
    ctx.stroke();
    ctx.fillStyle = 'rgba(84,190,128,0.75)';
    for (let leaf = 0; leaf < 3; leaf++) {
      const ly = 330 - leaf * 22;
      const lx = x + sway * (1 - leaf * 0.25) + (leaf % 2 === 0 ? 7 : -7);
      ctx.beginPath();
      ctx.ellipse(lx, ly, 9, 3.6, leaf % 2 === 0 ? 0.5 : -0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(226,110,90,0.85)';
  for (const [x, y, r] of [[520, 336, 12], [760, 340, 9], [1010, 334, 13], [640, 342, 7]]) {
    ctx.beginPath();
    ctx.arc(x, y, r, Math.PI, 0);
    ctx.fill();
  }

  // Trench: dark rocks and glowing plankton so the deep band lives.
  ctx.fillStyle = 'rgba(16,34,52,0.92)';
  for (const [x, w, h] of [[300, 130, 26], [560, 190, 34], [880, 150, 24], [1120, 170, 30]]) {
    ctx.beginPath();
    ctx.moveTo(x, 480);
    ctx.lineTo(x + w * 0.3, 480 - h);
    ctx.lineTo(x + w * 0.7, 480 - h * 0.7);
    ctx.lineTo(x + w, 480);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 30; i++) {
    const px = 330 + ((i * 137) % 920);
    const py = 360 + ((i * 53) % 100);
    const twinkle = 0.35 + 0.3 * Math.sin(world.time * 2 + i * 1.9);
    ctx.fillStyle = `rgba(160,230,255,${twinkle})`;
    ctx.beginPath();
    ctx.arc(px, py, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Surface waves, taller as the weather worsens.
  const amp = weather.id === 'storm' ? 2.2 : weather.id === 'breeze' ? 1.4 : 1;
  ctx.strokeStyle = 'rgba(220,245,255,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= FIELD.width; x += 8) {
    const y = FIELD.surfaceY + (Math.sin(x * 0.045 + world.time * 2.2) * 2.2 + Math.sin(x * 0.013 - world.time * 1.1) * 1.6) * amp;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function fightFishPos(world) {
  const fight = world.fight;
  const zone = ZONES[world.zone];
  const x = bobberX(world);
  let y = FIELD.surfaceY + 18 + fight.depth * (zone.bottom - FIELD.surfaceY - 40);
  let rot = 0;
  if (fight.leapT > 0) {
    const p = 1 - fight.leapT / FIGHT.leapSec;
    y = FIELD.surfaceY - Math.sin(p * Math.PI) * 64;
    rot = -0.55 + p * 1.1;
  }
  return { x, y, rot };
}

function drawBoatAndLine(ctx, world) {
  const weather = currentWeather(world);
  const bobAmp = weather.id === 'storm' ? 4 : 2;
  const bobY = Math.sin(world.time * 1.4) * bobAmp;
  const hullY = FIELD.surfaceY - 6 + bobY;
  const bx = 285; // hull left edge; the plan panel owns the far left
  // Hull.
  ctx.fillStyle = '#7a4a2b';
  ctx.beginPath();
  ctx.moveTo(bx, hullY);
  ctx.lineTo(bx + 204, hullY);
  ctx.lineTo(bx + 180, hullY + 24);
  ctx.lineTo(bx + 26, hullY + 24);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#96603a';
  ctx.fillRect(bx, hullY - 5, 204, 7);
  // Crates and the hold basket.
  ctx.fillStyle = '#b5854d';
  ctx.fillRect(bx + 18, hullY - 20, 30, 16);
  ctx.fillStyle = '#8a6238';
  ctx.fillRect(bx + 18, hullY - 20, 30, 4);
  if (world.gear.lantern) {
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(bx + 200, hullY - 26, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5a4326';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx + 200, hullY - 32);
    ctx.lineTo(bx + 200, hullY - 4);
    ctx.stroke();
  }
  // Fisher, leaning back as tension climbs.
  const tension = world.fight ? world.fight.tension : 0;
  const lean = Math.min(1, tension / 110) * 7;
  const fx = bx + 110 - lean;
  const fy = hullY - 4;
  ctx.strokeStyle = '#2c3e50';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(fx, fy);
  ctx.lineTo(fx + 4 - lean * 0.5, fy - 34);
  ctx.stroke();
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(fx + 5 - lean * 0.5, fy - 42, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9a441';
  ctx.beginPath();
  ctx.ellipse(fx + 5 - lean * 0.5, fy - 48, 15, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(fx - 2 - lean * 0.5, fy - 56, 14, 8);
  // Arm to the rod grip.
  ctx.strokeStyle = '#2c3e50';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(fx + 4 - lean * 0.5, fy - 30);
  ctx.lineTo(fx + 26, fy - 22);
  ctx.stroke();

  // Rod, bending hard with tension.
  const gripX = fx + 26;
  const gripY = fy - 22;
  const bend = Math.min(1, tension / 100);
  const tipX = gripX + 92 - bend * 34;
  const tipY = gripY - 56 + bend * 38;
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(gripX, gripY);
  ctx.quadraticCurveTo(gripX + 54, gripY - 46 + bend * 14, tipX, tipY);
  ctx.stroke();

  // The line: to the bobber while waiting, to the fish in a fight — drawn
  // near-straight and pale red when the tension is in the danger zone.
  let endX = null;
  let endY = null;
  if (world.fight) {
    const pos = fightFishPos(world);
    endX = pos.x;
    endY = pos.y;
  } else if (world.cast) {
    endX = bobberX(world);
    const dip = world.cast.bobberDip || 0;
    endY = FIELD.surfaceY + 2 + Math.sin(world.time * 2.4) * 2 + dip * 7;
  }
  if (endX !== null) {
    const slack = world.fight ? Math.max(0, 1 - world.fight.tension / 60) : 0.55;
    const midX = (tipX + endX) / 2;
    const midY = (tipY + endY) / 2 + slack * 26;
    const danger = world.fight && world.fight.tension > FIGHT.redFrom;
    ctx.strokeStyle = danger ? '#ffb3a0' : 'rgba(240,248,255,0.92)';
    ctx.lineWidth = danger ? 2.2 : 1.3;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo(midX, midY, endX, endY);
    ctx.stroke();
    if (!world.fight) {
      ctx.fillStyle = '#e84a3a';
      ctx.beginPath();
      ctx.arc(endX, endY, 6, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#f4f8fb';
      ctx.beginPath();
      ctx.arc(endX, endY, 6, 0, Math.PI);
      ctx.fill();
    }
  }
}

function drawFightFish(ctx, world) {
  if (!world.fight) return;
  const fight = world.fight;
  const species = speciesById.get(fight.speciesId);
  const pos = fightFishPos(world);
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(pos.rot);
  ctx.translate(-pos.x, -pos.y);
  const scale = (1.35 + (fight.kg / species.kg[1]) * 0.95) * (fight.legend ? 1.25 : 1);
  drawSpeciesFish(ctx, species, pos.x, pos.y, scale, -1, world.time * 9);
  ctx.restore();
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    const frac = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'drop') {
      ctx.fillStyle = `rgba(215,242,255,${frac})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = `rgba(220,245,255,${frac * 0.85})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, (1 - frac) * 38 + 6, ((1 - frac) * 38 + 6) * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawTopBar(ctx, world) {
  drawPanel(ctx, 10, 8, 1260, 40);
  const tide = tideNow(world);
  const weather = currentWeather(world);
  drawText(ctx, 'TIDE LEDGER', 24, 28, 17, GOLD, 'left', '800');
  drawText(ctx, `Day ${world.day}/${CAMPAIGN_DAYS}`, 174, 28, 15, INK, 'left', '700');
  drawText(ctx, clockText(world), 256, 28, 17, INK, 'left', '800');
  drawText(ctx, tide.name, 322, 28, 14, DIM, 'left', '600');
  // Weather chip: a coloured dot and the state, readable at a glance.
  ctx.fillStyle = weather.color;
  ctx.beginPath();
  ctx.arc(452, 28, 6, 0, Math.PI * 2);
  ctx.fill();
  drawText(ctx, weather.name.toUpperCase(), 464, 28, 15, weather.color, 'left', '800');
  drawText(ctx, `${world.coins} coins`, 700, 28, 16, GOLD, 'right', '800');
  drawText(ctx, `caught today ${world.dayCatches}`, 716, 28, 14, INK, 'left', '600');
  drawText(ctx, `hold ${world.hold.length}/${COOLERS[world.gear.cooler].capacity} · ${holdValue(world)}c`, 880, 28, 14, INK, 'left', '600');
  drawText(ctx, `license ${Math.min(world.coins, LICENSE_PRICE)}/${LICENSE_PRICE}`, 1256, 28, 14, DIM, 'right', '700');
  drawBar(ctx, 1080, 38, 176, 5, world.coins / LICENSE_PRICE, GOLD);
}

const TIDE_SHORT = { dawn: 'Dawn', rising: 'Rising', high: 'High', falling: 'Falling' };

function drawPlanPanel(ctx, world) {
  const x = 10;
  const y = 56;
  const w = 304;
  drawPanel(ctx, x, y, w, 412);
  const weather = currentWeather(world);

  drawText(ctx, 'WATER', x + 14, y + 16, 14, GOLD, 'left', '800');
  ZONES.forEach((zone, i) => {
    const ry = y + 24 + i * 30;
    const selected = world.zone === i;
    const locked = world.gear.rod < zone.rodTier;
    ctx.fillStyle = selected ? 'rgba(255,215,106,0.18)' : 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.roundRect(x + 10, ry, w - 20, 27, 6);
    ctx.fill();
    drawText(ctx, `${i + 1}  ${zone.name}`, x + 20, ry + 14, 15, locked ? '#7d93a8' : INK, 'left', '700');
    drawText(ctx, locked ? `needs ${RODS[zone.rodTier].name}` : zone.depth, x + w - 20, ry + 14, 12, DIM, 'right', '600');
    addRegion(world, `zone-${i}`, x + 10, ry, w - 20, 27, () => ({ type: 'zone', index: i }));
  });

  drawText(ctx, 'WEATHER', x + 14, y + 122, 14, GOLD, 'left', '800');
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.beginPath();
  ctx.roundRect(x + 10, y + 130, w - 20, 50, 6);
  ctx.fill();
  ctx.fillStyle = weather.color;
  ctx.beginPath();
  ctx.arc(x + 26, y + 146, 6, 0, Math.PI * 2);
  ctx.fill();
  drawText(ctx, weather.name.toUpperCase(), x + 38, y + 146, 17, weather.color, 'left', '900');
  drawText(ctx, weather.lines[0], x + 20, y + 164, 12.5, INK, 'left', '600');
  drawText(ctx, weather.lines[1], x + 20, y + 178, 12.5, DIM, 'left', '600');

  drawText(ctx, 'TIDE CHART', x + 14, y + 196, 14, GOLD, 'left', '800');
  const tide = tideNow(world);
  TIDES.forEach((t, i) => {
    const tx = x + 10 + i * 72;
    const active = t.id === tide.id;
    ctx.fillStyle = active ? 'rgba(255,215,106,0.22)' : 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.roundRect(tx, y + 204, 68, 34, 5);
    ctx.fill();
    drawText(ctx, TIDE_SHORT[t.id], tx + 34, y + 215, 12, active ? GOLD : DIM, 'center', '700');
    drawText(ctx, tideWindowText(t), tx + 34, y + 229, 11, DIM, 'center', '600');
  });

  drawText(ctx, `BITING NOW — ${ZONES[world.zone].name.toUpperCase()}`, x + 14, y + 252, 13, GOLD, 'left', '800');
  activeSpecies(world).forEach((entry, i) => {
    const ry = y + 260 + i * 22;
    const species = entry.species;
    ctx.fillStyle = entry.biting ? 'rgba(255,215,106,0.1)' : 'rgba(255,255,255,0.02)';
    ctx.beginPath();
    ctx.roundRect(x + 10, ry, w - 20, 20, 4);
    ctx.fill();
    drawSpeciesFish(ctx, species, x + 34, ry + 10, 0.46, 1, 1.3, entry.biting ? 1 : 0.45);
    drawText(ctx, species.name, x + 60, ry + 10, 13.5, entry.biting ? INK : DIM, 'left', '700');
    const drift = marketText(world, species.id);
    const wanted = world.orders.some((o) => !o.done && o.speciesId === species.id);
    const rightText = wanted
      ? (entry.biting ? `ORDER · BITING ${drift}` : `ORDER · ${drift}`)
      : (entry.biting ? `BITING ${drift}` : `bites ${species.tides.map((t) => TIDE_SHORT[t]).join('/')}`);
    drawText(ctx, rightText, x + w - 18, ry + 10, 11.5, wanted ? '#7fe8a8' : entry.biting ? GOLD : DIM, 'right', '800');
  });

  drawText(ctx, 'BAIT  (Q/W/E)', x + 14, y + 378, 13, GOLD, 'left', '800');
  BAITS.forEach((bait, i) => {
    const bx = x + 10 + i * 96;
    const selected = world.bait === bait.id;
    ctx.fillStyle = selected ? 'rgba(255,215,106,0.22)' : 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.roundRect(bx, y + 385, 92, 22, 5);
    ctx.fill();
    drawText(ctx, `${bait.name.split(' ')[1] || bait.name} ×${world.baitStock[bait.id]}`, bx + 46, y + 396, 12, selected ? GOLD : INK, 'center', '700');
    addRegion(world, `bait-${bait.id}`, bx, y + 385, 92, 22, () => ({ type: 'bait', id: bait.id }));
  });
}

// The harbor order board: today's three contracts, each worth +60% on the
// fish that fills it. It hangs over the open water so the plan reads in
// one glance: orders right, water and bait left, fish below.
function drawOrdersPanel(ctx, world) {
  const x = 946;
  const y = 56;
  const w = 324;
  const h = 148;
  drawPanel(ctx, x, y, w, h);
  drawText(ctx, 'HARBOR ORDERS', x + 14, y + 18, 15, GOLD, 'left', '900');
  drawText(ctx, '+60% bonus', x + w - 14, y + 18, 13, '#7fe8a8', 'right', '800');
  world.orders.forEach((order, i) => {
    const ry = y + 28 + i * 36;
    const species = speciesById.get(order.speciesId);
    ctx.fillStyle = order.done ? 'rgba(127,232,168,0.12)' : 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.roundRect(x + 10, ry, w - 20, 32, 6);
    ctx.fill();
    drawSpeciesFish(ctx, species, x + 36, ry + 16, 0.55, 1, 1.3, order.done ? 0.5 : 1);
    drawText(ctx, orderText(order), x + 64, ry + 16, 14.5, order.done ? DIM : INK, 'left', '700');
    drawText(ctx, orderProgressText(order), x + w - 20, ry + 16, 13.5, order.done ? '#7fe8a8' : GOLD, 'right', '900');
  });
  drawText(ctx, 'sell a matching fish to bank the bonus', x + w / 2, y + h - 10, 11.5, DIM, 'center', '600');
}

// The hold strip: every fish aboard with its freshness draining, so the
// spoilage bill is visible while there is still time to sell.
function drawHoldStrip(ctx, world) {
  if (world.hold.length === 0) return;
  const x = 430;
  const y = 404;
  const w = 830;
  drawPanel(ctx, x, y, w, 40);
  drawText(ctx, `HOLD ${holdValue(world)}c`, x + 14, y + 20, 14, GOLD, 'left', '900');
  drawText(ctx, `spoilage −${spoilageLossToday(world)}c`, x + w - 14, y + 20, 13, RED, 'right', '800');
  world.hold.slice(0, 8).forEach((fish, i) => {
    const fx = x + 150 + i * 72;
    const species = speciesById.get(fish.speciesId);
    const fresh = freshnessOf(world, fish);
    drawSpeciesFish(ctx, species, fx, y + 14, 0.5, 1, 1.4, 1);
    if (fish.clean) drawText(ctx, '✦', fx + 16, y + 6, 12, GOLD, 'left', '900');
    drawBar(ctx, fx - 22, y + 22, 44, 5, fresh, fresh > 0.65 ? GREEN : '#ff9a5c');
    if (matchingOrder(world, fish)) drawText(ctx, '+60%', fx, y + 34, 10.5, '#7fe8a8', 'center', '900');
  });
}

function drawCharge(ctx, world) {
  const x = 430;
  const y = 428;
  drawPanel(ctx, x, y, 420, 40);
  drawText(ctx, 'CAST POWER', x + 14, y + 20, 14, GOLD, 'left', '800');
  drawBar(ctx, x + 126, y + 13, 232, 14, world.charge, world.charge > 0.85 ? '#ff8a5c' : GOLD);
  drawText(ctx, `${Math.round((6 + world.charge * 22 * RODS[world.gear.rod].cast) * 10) / 10} m`, x + 406, y + 20, 15, INK, 'right', '800');
}

function drawBitePrompt(ctx, world) {
  const x = bobberX(world);
  const pulse = 1 + Math.sin(world.time * 18) * 0.12;
  // The strike ring drains with the bite window; its gold arc is the
  // PERFECT STRIKE slice — strike while gold remains for a clean catch.
  const windowFrac = world.bite ? Math.max(0, world.bite.window / FIGHT.hookWindowSec) : 0;
  const perfectFrac = FIGHT.perfectWindowSec / FIGHT.hookWindowSec;
  const inPerfect = windowFrac > 1 - perfectFrac;
  ctx.save();
  ctx.translate(x, FIELD.surfaceY - 44);
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = inPerfect ? GOLD : '#e84a3a';
  ctx.beginPath();
  ctx.arc(0, 0, 26, -Math.PI / 2, -Math.PI / 2 + windowFrac * Math.PI * 2);
  ctx.stroke();
  ctx.scale(pulse, pulse);
  ctx.fillStyle = inPerfect ? GOLD : '#e84a3a';
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fill();
  drawText(ctx, '!', 0, 1, 26, '#fff', 'center', '900');
  ctx.restore();
  drawText(ctx, inPerfect ? 'STRIKE NOW — PERFECT!' : 'STRIKE!  SPACE', x, FIELD.surfaceY - 84, 17, inPerfect ? GOLD : '#ffb3a0', 'center', '900');
}

// The arc tension gauge: a semicircular dial, green through amber to red,
// with the line's safe limit ticked and a needle on the live tension.
function drawTensionArc(ctx, cx, cy, radius, tension, safe) {
  const start = Math.PI;
  const sweep = Math.PI;
  const segments = [
    [0, FIGHT.redFrom / 140, GREEN],
    [FIGHT.redFrom / 140, safe / 140, '#ff9a5c'],
    [safe / 140, 1, RED],
  ];
  ctx.lineWidth = 13;
  ctx.lineCap = 'butt';
  for (const [from, to, color] of segments) {
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, start + from * sweep, start + to * sweep);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const frac = Math.min(1, tension / 140);
  const color = tension > safe ? RED : tension > FIGHT.redFrom ? '#ff9a5c' : GREEN;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, start, start + frac * sweep);
  ctx.stroke();
  const angle = start + frac * sweep;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(angle) * (radius - 4), cy + Math.sin(angle) * (radius - 4));
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  const safeAngle = start + (safe / 140) * sweep;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(safeAngle) * (radius - 10), cy + Math.sin(safeAngle) * (radius - 10));
  ctx.lineTo(cx + Math.cos(safeAngle) * (radius + 8), cy + Math.sin(safeAngle) * (radius + 8));
  ctx.stroke();
}

function drawFightHud(ctx, world) {
  const fight = world.fight;
  const species = speciesById.get(fight.speciesId);
  const x = 220;
  const y = 356;
  const w = 840;
  const h = 116;

  // The mode banner rides above the panel, big enough to read shrunk. A
  // PERFECT STRIKE flash or the legend's name takes the banner first.
  const banner = world.perfectFlash > 0 ? 'PERFECT STRIKE!' : fight.legend && fight.mode === 'surge' ? 'THE OLD GRANDFATHER SURGES!' : fightModeLabel(fight.mode);
  const bannerW = 60 + banner.length * 13;
  const bannerColor = world.perfectFlash > 0 ? '#b8860b' : fight.mode === 'surge' ? '#e84a3a' : fight.mode === 'shake' ? '#c97e2c' : 'rgba(20,60,40,0.9)';
  ctx.fillStyle = bannerColor;
  ctx.beginPath();
  ctx.roundRect(FIELD.width / 2 - bannerW / 2, y - 40, bannerW, 36, 18);
  ctx.fill();
  drawText(ctx, banner, FIELD.width / 2, y - 21, 22, '#ffffff', 'center', '900');

  drawPanel(ctx, x, y, w, h);
  drawText(ctx, `${species.name} · ${fight.kg.toFixed(1)} kg${fight.perfect ? ' · clean catch +15%' : ''}`, x + 18, y + 20, 22, fight.legend ? GOLD : INK, 'left', '800');
  drawText(ctx, `${fight.dist.toFixed(1)} m out`, x + 18, y + 44, 16, GOLD, 'left', '700');

  // Thick tension bar with its red zone and safe limit, mirroring the arc.
  const mx = x + 18;
  const my = y + 58;
  const mw = 500;
  const safe = safeTension(world);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.roundRect(mx, my, mw, 20, 10);
  ctx.fill();
  ctx.fillStyle = 'rgba(232,74,58,0.35)';
  ctx.fillRect(mx + mw * (FIGHT.redFrom / 140), my, mw * (1 - FIGHT.redFrom / 140), 20);
  const tColor = fight.tension > safe ? RED : fight.tension > FIGHT.redFrom ? '#ff9a5c' : GREEN;
  drawBar(ctx, mx, my, mw, 20, fight.tension / 140, tColor, 'rgba(0,0,0,0)');
  ctx.fillStyle = '#fff';
  ctx.fillRect(mx + mw * (safe / 140) - 1.5, my - 4, 3, 28);
  drawText(ctx, `line safe to ${Math.round(safe)}`, mx + mw, my + 30, 12, DIM, 'right', '600');

  // Fish stamina, hook hold and line condition, labelled over their bars.
  const subY = y + 100;
  drawText(ctx, 'stamina', x + 18, subY - 8, 12, DIM, 'left', '700');
  drawBar(ctx, x + 18, subY, 150, 9, fight.stamina / fight.staminaMax, '#7fb2e8');
  drawText(ctx, 'hook hold', x + 190, subY - 8, 12, DIM, 'left', '700');
  drawBar(ctx, x + 190, subY, 150, 9, fight.hook / 100, fight.hook < 35 ? RED : '#c9a86a');
  drawText(ctx, `line ${Math.round(100 - world.lineWear)}%`, x + 362, subY - 8, 12, DIM, 'left', '700');
  drawBar(ctx, x + 362, subY, 156, 9, 1 - world.lineWear / 100, world.lineWear > 60 ? RED : '#9fc3e0');

  // The arc gauge and its big number.
  const arcCx = x + w - 120;
  const arcCy = y + 64;
  drawTensionArc(ctx, arcCx, arcCy, 46, fight.tension, safe);
  drawText(ctx, `${Math.round(fight.tension)}`, arcCx, arcCy + 3, 26, tColor, 'center', '900');
  drawText(ctx, 'TENSION', arcCx, arcCy + 24, 12, DIM, 'center', '800');
}

function drawCatchCard(ctx, world) {
  const card = world.card;
  const species = speciesById.get(card.speciesId);
  const x = 410;
  const y = 74;
  const w = 520;
  const h = 248;
  drawPanel(ctx, x, y, w, h);
  const cardTitle = card.legend ? 'LEGEND LANDED!' : card.isNew ? 'NEW SPECIES!' : 'CAUGHT!';
  drawText(ctx, cardTitle, x + w / 2, y + 30, card.legend ? 31 : 27, GOLD, 'center', '900');
  const halo = ctx.createRadialGradient(x + w / 2, y + 106, 0, x + w / 2, y + 106, 150);
  halo.addColorStop(0, card.legend ? 'rgba(255,215,106,0.4)' : 'rgba(127,178,232,0.28)');
  halo.addColorStop(1, 'rgba(127,178,232,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(x + w / 2 - 150, y + 106 - 60, 300, 120);
  drawSpeciesFish(ctx, species, x + w / 2, y + 106, card.legend ? 2.7 : 2.3, 1, world.time * 5);
  drawText(ctx, species.name, x + w / 2, y + 156, 26, INK, 'center', '800');
  const tags = [card.clean ? 'clean catch +15%' : null, card.order ? 'fills an order +60%' : null, card.isRecord ? 'personal best!' : null].filter(Boolean).join(' · ');
  drawText(ctx, `${card.kg.toFixed(1)} kg · worth ${card.value} coins${tags ? ` · ${tags}` : ''}`, x + w / 2, y + 184, 16.5, card.order ? '#7fe8a8' : DIM, 'center', '700');
  drawText(ctx, card.kept ? species.blurb : 'Hold full — released back to the water', x + w / 2, y + 206, 15, DIM, 'center', '600');
  drawText(ctx, `caught today: ${world.dayCatches}   ·   SPACE to cast again`, x + w / 2, y + 230, 15, GOLD, 'center', '700');

  // Today's catch log strip: every fish caught today, sold or still held.
  const lx = 270;
  const ly = 336;
  const lw = 740;
  const lh = 118;
  drawPanel(ctx, lx, ly, lw, lh);
  const rows = dayLedgerRows(world);
  const soldCount = rows.filter((r) => r.sold).length;
  drawText(ctx, `TODAY'S CATCH LOG — ${world.dayCatches} caught · ${soldCount} sold · ${world.hold.length} in hold`, lx + 16, ly + 20, 16, GOLD, 'left', '800');
  rows.slice(0, 8).forEach((row, i) => {
    const sx = lx + 52 + i * 88;
    const rowSpecies = speciesById.get(row.speciesId);
    drawSpeciesFish(ctx, rowSpecies, sx, ly + 56, 0.62, 1, 1.5, row.sold ? 0.45 : 1);
    drawText(ctx, `${row.kg.toFixed(1)} kg`, sx, ly + 82, 12.5, INK, 'center', '700');
    drawText(ctx, row.sold ? `sold ${row.value}c` : `${row.value}c`, sx, ly + 99, 12, row.sold ? DIM : GOLD, 'center', '700');
  });
  if (rows.length === 0) drawText(ctx, 'the log is empty — this fish starts it', lx + 16, ly + 56, 14, DIM, 'left', '600');
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(6,16,28,0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // The Old Grandfather breaches on a slow cycle behind the title — the
  // legend the trench keeps, shown before the first cast.
  const cycle = (world.time % 5) / 5;
  if (cycle < 0.32) {
    const p = cycle / 0.32;
    const gx = 880 + p * 220;
    const gy = FIELD.surfaceY - Math.sin(p * Math.PI) * 78;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(-0.5 + p * 1.0);
    ctx.translate(-gx, -gy);
    drawSpeciesFish(ctx, speciesById.get('grandfather'), gx, gy, 1.9, 1, world.time * 6);
    ctx.restore();
    ctx.strokeStyle = 'rgba(220,245,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(gx - 30, FIELD.surfaceY + 2, 34 + p * 30, 8 + p * 6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawText(ctx, 'TIDE LEDGER', FIELD.width / 2, 118, 64, GOLD, 'center', '900');
  drawText(ctx, '3 depth zones · 12 patterned species · 4 tides × 3 weathers · harbor orders · tension/surge fights', FIELD.width / 2, 160, 17, INK, 'center', '700');
  drawText(ctx, 'Seven days to earn the 600-coin Harbor License. Fill the harbor orders, beat the spoilage, land the legend.', FIELD.width / 2, 188, 15, DIM, 'center', '600');
  drawPanel(ctx, 370, 212, 540, 140);
  const lines = [
    'read the harbor orders (+60%) — then 1/2/3 water, Q/W/E bait',
    'hold SPACE  charge the cast, release to throw',
    'SPACE on the dip  strike fast for a PERFECT STRIKE (+15%)',
    'hold SPACE  reel — ease off in the red, too slack shakes loose',
    'weather turns each tide: storm = deep bites, hard fights',
    'S  shop & ledger      L  ledger book      H  head home',
  ];
  lines.forEach((line, i) => drawText(ctx, line, FIELD.width / 2, 234 + i * 20, 14.5, INK, 'center', '600'));
  const pulse = 0.75 + Math.sin(world.time * 3) * 0.25;
  ctx.globalAlpha = pulse;
  drawText(ctx, 'PRESS SPACE TO FISH', FIELD.width / 2, 392, 22, GOLD, 'center', '900');
  ctx.globalAlpha = 1;
}

function drawVerdict(ctx, world) {
  ctx.fillStyle = 'rgba(6,16,28,0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const v = world.verdict;
  drawText(ctx, v.won ? 'HARBOR LICENSE EARNED' : 'THE SEASON ENDS', FIELD.width / 2, 150, 44, v.won ? GOLD : INK, 'center', '900');
  drawText(ctx, v.won
    ? `Licensed on day ${v.day} with ${v.earned} coins earned. The trench keeps its legend — you kept the ledger.`
    : `Seven days, ${v.earned} coins earned, license unclaimed. The tide will be back tomorrow.`,
  FIELD.width / 2, 196, 16, INK, 'center', '600');
  const found = Object.values(world.collection).filter((r) => r.count > 0).length;
  const best = world.stats.bestSpeciesId ? ` · best ${speciesById.get(world.stats.bestSpeciesId).name} ${world.stats.bestKg.toFixed(1)} kg` : '';
  drawText(ctx, `species found ${found}/12 · orders filled ${world.stats.ordersDone} · perfect strikes ${world.stats.perfects}${best}`, FIELD.width / 2, 228, 15, DIM, 'center', '600');
  drawText(ctx, 'SPACE — keep fishing', FIELD.width / 2, 300, 18, GOLD, 'center', '800');
}

export function draw(ctx, world) {
  world.uiRegions = [];
  // Surge and snap shake: the whole frame judders for a beat.
  ctx.save();
  if (world.shake > 0) {
    const amp = world.shake * 14;
    ctx.translate(Math.sin(world.time * 91) * amp, Math.cos(world.time * 113) * amp * 0.6);
  }
  drawSky(ctx, world);
  drawWater(ctx, world);
  for (const fish of world.ambient) {
    const species = speciesById.get(fish.speciesId);
    drawSpeciesFish(ctx, species, fish.x, fish.y + Math.sin(fish.phase * 0.7) * 3, fish.here ? 0.85 : 0.78, fish.dir, fish.phase * 2.2, fish.here ? 0.9 : 0.5);
  }
  drawBoatAndLine(ctx, world);
  drawFightFish(ctx, world);
  drawParticles(ctx, world);

  if (world.phase === 'title') {
    drawTitle(ctx, world);
    ctx.restore();
    return;
  }
  drawTopBar(ctx, world);
  if (world.phase === 'plan' && !world.shopOpen && !world.logOpen) {
    drawPlanPanel(ctx, world);
    drawOrdersPanel(ctx, world);
    drawHoldStrip(ctx, world);
  }
  if (world.phase === 'charge') drawCharge(ctx, world);
  if (world.phase === 'bite') drawBitePrompt(ctx, world);
  if (world.phase === 'fight') drawFightHud(ctx, world);
  if (world.phase === 'card') drawCatchCard(ctx, world);
  if (world.shopOpen) {
    drawDayLedgerPanel(ctx, world, 10, 56, 392, 398);
    drawHarborShop(ctx, world, 414, 56, 856, 398);
  }
  if (world.logOpen) drawLedgerBook(ctx, world);
  if (world.phase === 'verdict') drawVerdict(ctx, world);

  if (world.messageT > 0 && world.message) {
    const w = Math.min(900, 40 + world.message.length * 7.4);
    // During a fight the message rides under the top bar so it never
    // covers the tension HUD.
    const msgY = world.phase === 'fight' ? 56 : 446;
    drawPanel(ctx, (FIELD.width - w) / 2, msgY, w, 28);
    drawText(ctx, world.message, FIELD.width / 2, msgY + 14, 13.5, INK, 'center', '600');
  }
  if (world.phase === 'plan' && !world.shopOpen && !world.logOpen) {
    drawText(ctx, 'hold SPACE to cast · S shop & ledger · L ledger book', FIELD.width - 14, 464, 13, 'rgba(234,244,255,0.8)', 'right', '600');
  }
  if (world.phase === 'wait') {
    drawText(ctx, 'watch the bobber…', bobberX(world), FIELD.surfaceY - 34, 14, 'rgba(234,244,255,0.85)', 'center', '700');
  }
  ctx.restore();
}
