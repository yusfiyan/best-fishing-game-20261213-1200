// Tide Ledger — rendering. One canvas, side view: sky and boat above the
// waterline, a depth cross-section below it, so the line, the fish on it and
// the zone it came from all read in a single frame. The interface keeps to
// the top bar and the left rail; the water stays water.

import {
  BAITS, CAMPAIGN_DAYS, COOLERS, FIELD, FIGHT, LANTERN, LICENSE_PRICE, LINES,
  RODS, SPECIES, TIDES, ZONES,
} from './config.js';
import { activeSpecies, bobberX, clockText, freshnessOf, holdValue, safeTension, tideNow, valueOf } from './world.js';

const speciesById = new Map(SPECIES.map((s) => [s.id, s]));
const INK = '#eaf4ff';
const DIM = '#9fc3e0';
const GOLD = '#ffd76a';
const PANEL = 'rgba(8, 22, 36, 0.86)';
const PANEL_EDGE = 'rgba(127, 178, 232, 0.55)';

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

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function text(ctx, str, x, y, size = 14, color = INK, align = 'left', weight = '600') {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function bar(ctx, x, y, w, h, frac, color, back = 'rgba(255,255,255,0.14)') {
  ctx.fillStyle = back;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2);
    ctx.fill();
  }
}

// One fish, drawn from its species shape: body, tail, fin, eye, and its
// pattern (stripes, spots, a glow lure, an eel's sine, a ray's wings).
export function drawFish(ctx, species, x, y, scale, dir, wiggle, alpha = 1) {
  const { len, h, pattern } = species.shape;
  const L = len * scale;
  const H = h * scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.globalAlpha = alpha;
  const tailSwing = Math.sin(wiggle) * 0.28;

  if (pattern === 'ray') {
    ctx.fillStyle = species.color;
    ctx.beginPath();
    ctx.moveTo(L * 0.5, 0);
    ctx.quadraticCurveTo(0, -H * 1.5 - Math.sin(wiggle) * 3, -L * 0.5, 0);
    ctx.quadraticCurveTo(0, H * 0.9, L * 0.5, 0);
    ctx.fill();
    ctx.strokeStyle = species.color;
    ctx.lineWidth = 2.4 * scale;
    ctx.beginPath();
    ctx.moveTo(-L * 0.5, 0);
    ctx.quadraticCurveTo(-L * 0.85, Math.sin(wiggle) * 5, -L * 1.05, 2);
    ctx.stroke();
  } else if (pattern === 'eel') {
    ctx.strokeStyle = species.color;
    ctx.lineWidth = H * 0.85;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 10; i++) {
      const px = L * 0.5 - (i / 10) * L;
      const py = Math.sin(wiggle + i * 0.9) * H * 0.4;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(L * 0.52, Math.sin(wiggle) * H * 0.4 - H * 0.7, 2.6 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Tail.
    ctx.fillStyle = species.color;
    ctx.save();
    ctx.translate(-L * 0.42, 0);
    ctx.rotate(tailSwing);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-L * 0.3, -H * 0.62);
    ctx.lineTo(-L * 0.24, 0);
    ctx.lineTo(-L * 0.3, H * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Body.
    const grad = ctx.createLinearGradient(0, -H / 2, 0, H / 2);
    grad.addColorStop(0, species.color);
    grad.addColorStop(1, species.belly);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(L * 0.5, 0);
    ctx.quadraticCurveTo(L * 0.18, -H * 0.62, -L * 0.2, -H * 0.4);
    ctx.quadraticCurveTo(-L * 0.48, 0, -L * 0.2, H * 0.4);
    ctx.quadraticCurveTo(L * 0.18, H * 0.62, L * 0.5, 0);
    ctx.fill();
    ctx.save();
    ctx.clip();
    if (pattern === 'stripes') {
      ctx.fillStyle = 'rgba(20,30,45,0.35)';
      for (let i = 0; i < 4; i++) ctx.fillRect(-L * 0.25 + i * L * 0.16, -H / 2, L * 0.07, H);
    } else if (pattern === 'spots') {
      ctx.fillStyle = 'rgba(20,30,45,0.4)';
      const spots = [[-0.2, -0.15], [0, 0.1], [0.18, -0.2], [0.05, -0.28], [-0.08, 0.22]];
      for (const [sx, sy] of spots) {
        ctx.beginPath();
        ctx.arc(sx * L, sy * H, H * 0.11, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    // Dorsal fin.
    ctx.fillStyle = species.color;
    ctx.beginPath();
    ctx.moveTo(L * 0.05, -H * 0.42);
    ctx.lineTo(-L * 0.12, -H * 0.85);
    ctx.lineTo(-L * 0.28, -H * 0.38);
    ctx.closePath();
    ctx.fill();
    if (pattern === 'glow') {
      ctx.strokeStyle = species.belly;
      ctx.lineWidth = 1.6 * scale;
      ctx.beginPath();
      ctx.moveTo(L * 0.4, -H * 0.3);
      ctx.quadraticCurveTo(L * 0.55, -H * 0.8, L * 0.62, -H * 0.55);
      ctx.stroke();
      const glow = ctx.createRadialGradient(L * 0.62, -H * 0.55, 0, L * 0.62, -H * 0.55, H * 1.1);
      glow.addColorStop(0, 'rgba(255,230,140,0.95)');
      glow.addColorStop(1, 'rgba(255,230,140,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(L * 0.62, -H * 0.55, H * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Eye.
  ctx.fillStyle = '#12222e';
  ctx.beginPath();
  ctx.arc(L * 0.34, -H * 0.12, Math.max(1.6, H * 0.09), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSky(ctx, world) {
  const sky = skyAt(world.minute);
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD.surfaceY);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(0.62, sky.mid);
  grad.addColorStop(1, sky.low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.surfaceY);

  // Sun travelling its arc across the day.
  const dayFrac = (world.minute - 360) / 720;
  const sunX = 180 + dayFrac * 920;
  const sunY = FIELD.surfaceY - 14 - Math.sin(dayFrac * Math.PI) * 92;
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

  // Clouds drifting with the clock.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  const clouds = [[240, 34, 66], [560, 22, 88], [880, 40, 58], [1120, 26, 76]];
  for (const [cx, cy, w] of clouds) {
    const x = ((cx + world.time * 4) % 1400) - 60;
    ctx.beginPath();
    ctx.ellipse(x, cy, w, 11, 0, 0, Math.PI * 2);
    ctx.ellipse(x + w * 0.4, cy + 5, w * 0.6, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant headland.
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
    ctx.fillStyle = selected ? 'rgba(255,215,106,0.07)' : 'rgba(255,255,255,0.02)';
    ctx.fillRect(0, zone.top, FIELD.width, zone.bottom - zone.top);
    ctx.strokeStyle = 'rgba(180,220,245,0.18)';
    ctx.setLineDash([6, 7]);
    ctx.beginPath();
    ctx.moveTo(0, zone.bottom);
    ctx.lineTo(FIELD.width, zone.bottom);
    ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, `${zone.name} · ${zone.depth}`, FIELD.width - 14, zone.top + 14, 12, selected ? GOLD : 'rgba(200,228,248,0.55)', 'right', '700');
  }

  // Light rays slanting from the sun side.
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

  // Reef: kelp and coral in the middle band; trench: dark rocks below.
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
  ctx.fillStyle = 'rgba(16,34,52,0.9)';
  for (const [x, w, h] of [[300, 130, 26], [560, 190, 34], [880, 150, 24], [1120, 170, 30]]) {
    ctx.beginPath();
    ctx.moveTo(x, 480);
    ctx.lineTo(x + w * 0.3, 480 - h);
    ctx.lineTo(x + w * 0.7, 480 - h * 0.7);
    ctx.lineTo(x + w, 480);
    ctx.closePath();
    ctx.fill();
  }

  // Surface waves.
  ctx.strokeStyle = 'rgba(220,245,255,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= FIELD.width; x += 8) {
    const y = FIELD.surfaceY + Math.sin(x * 0.045 + world.time * 2.2) * 2.2 + Math.sin(x * 0.013 - world.time * 1.1) * 1.6;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawBoatAndLine(ctx, world) {
  const bobY = Math.sin(world.time * 1.4) * 2;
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
  // Fisher.
  const fx = bx + 110;
  const fy = hullY - 4;
  ctx.strokeStyle = '#2c3e50';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(fx, fy);
  ctx.lineTo(fx + 4, fy - 34);
  ctx.stroke();
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(fx + 5, fy - 42, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9a441';
  ctx.beginPath();
  ctx.ellipse(fx + 5, fy - 48, 15, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(fx - 2, fy - 56, 14, 8);
  // Arm to the rod grip.
  ctx.strokeStyle = '#2c3e50';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(fx + 4, fy - 30);
  ctx.lineTo(fx + 26, fy - 22);
  ctx.stroke();

  // Rod, bending with tension.
  const gripX = fx + 26;
  const gripY = fy - 22;
  const tension = world.fight ? world.fight.tension : 0;
  const bend = Math.min(1, tension / 110);
  const tipX = gripX + 88 - bend * 26;
  const tipY = gripY - 52 + bend * 30;
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(gripX, gripY);
  ctx.quadraticCurveTo(gripX + 52, gripY - 44 + bend * 12, tipX, tipY);
  ctx.stroke();

  // The line: to the bobber while waiting, to the fish in a fight.
  let endX = null;
  let endY = null;
  if (world.fight) {
    endX = bobberX(world);
    const zone = ZONES[world.zone];
    endY = FIELD.surfaceY + 18 + world.fight.depth * (zone.bottom - FIELD.surfaceY - 40);
    if (world.fight.leapT > 0) {
      const p = 1 - world.fight.leapT / 0.55;
      endY = FIELD.surfaceY - Math.sin(p * Math.PI) * 64;
    }
  } else if (world.cast) {
    endX = bobberX(world);
    const dip = world.cast.bobberDip || 0;
    endY = FIELD.surfaceY + 2 + Math.sin(world.time * 2.4) * 2 + dip * 7;
  }
  if (endX !== null) {
    const slack = world.fight ? Math.max(0, 1 - world.fight.tension / 60) : 0.55;
    const midX = (tipX + endX) / 2;
    const midY = (tipY + endY) / 2 + slack * 26;
    ctx.strokeStyle = world.fight && world.fight.tension > FIGHT.redFrom ? '#ffb3a0' : 'rgba(240,248,255,0.9)';
    ctx.lineWidth = world.fight && world.fight.tension > FIGHT.redFrom ? 2 : 1.3;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo(midX, midY, endX, endY);
    ctx.stroke();
    if (!world.fight) {
      // Bobber: red over white.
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
  return { tipX, tipY };
}

function drawFightFish(ctx, world) {
  if (!world.fight) return;
  const fight = world.fight;
  const species = speciesById.get(fight.speciesId);
  const zone = ZONES[world.zone];
  const x = bobberX(world);
  let y = FIELD.surfaceY + 18 + fight.depth * (zone.bottom - FIELD.surfaceY - 40);
  let rot = 0;
  if (fight.leapT > 0) {
    const p = 1 - fight.leapT / 0.55;
    y = FIELD.surfaceY - Math.sin(p * Math.PI) * 64;
    rot = -0.5 + p * 1.0;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.translate(-x, -y);
  const scale = 0.85 + (fight.kg / species.kg[1]) * 0.7;
  drawFish(ctx, species, x, y, scale, -1, world.time * 9);
  ctx.restore();
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    const frac = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'drop') {
      ctx.fillStyle = `rgba(210,240,255,${frac})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = `rgba(220,245,255,${frac * 0.8})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, (1 - frac) * 34 + 6, ((1 - frac) * 34 + 6) * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawTopBar(ctx, world) {
  panel(ctx, 10, 8, 1260, 40);
  const tide = tideNow(world);
  text(ctx, 'TIDE LEDGER', 24, 28, 17, GOLD, 'left', '800');
  text(ctx, `Day ${world.day}/${CAMPAIGN_DAYS}`, 168, 28, 15, INK, 'left', '700');
  text(ctx, clockText(world), 258, 28, 17, INK, 'left', '800');
  text(ctx, tide.name, 322, 28, 14, DIM, 'left', '600');
  text(ctx, `${world.coins} coins`, 700, 28, 16, GOLD, 'right', '800');
  text(ctx, `caught today ${world.dayCatches}`, 716, 28, 14, INK, 'left', '600');
  text(ctx, `hold ${world.hold.length}/${COOLERS[world.gear.cooler].capacity} · ${holdValue(world)}c`, 880, 28, 14, INK, 'left', '600');
  text(ctx, `license ${Math.min(world.coins, LICENSE_PRICE)}/${LICENSE_PRICE}`, 1256, 28, 14, DIM, 'right', '700');
  bar(ctx, 1080, 38, 176, 5, world.coins / LICENSE_PRICE, GOLD);
}

function region(world, id, x, y, w, h, action) {
  world.uiRegions.push({ id, x, y, w, h, action });
}

function drawPlanPanel(ctx, world) {
  const x = 10;
  const y = 56;
  const w = 268;
  panel(ctx, x, y, w, 270);
  text(ctx, 'WATER', x + 14, y + 20, 13, GOLD, 'left', '800');
  ZONES.forEach((zone, i) => {
    const ry = y + 36 + i * 34;
    const selected = world.zone === i;
    const locked = world.gear.rod < zone.rodTier;
    ctx.fillStyle = selected ? 'rgba(255,215,106,0.16)' : 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.roundRect(x + 10, ry, w - 20, 30, 6);
    ctx.fill();
    text(ctx, `${i + 1}  ${zone.name}`, x + 20, ry + 15, 14, locked ? '#7d93a8' : INK, 'left', '700');
    text(ctx, locked ? `needs ${RODS[zone.rodTier].name}` : zone.depth, x + w - 20, ry + 15, 12, DIM, 'right', '600');
    region(world, `zone-${i}`, x + 10, ry, w - 20, 30, () => ({ type: 'zone', index: i }));
  });

  text(ctx, 'TIDE CHART', x + 14, y + 150, 13, GOLD, 'left', '800');
  const tide = tideNow(world);
  TIDES.forEach((t, i) => {
    const tx = x + 12 + i * 63;
    const active = t.id === tide.id;
    ctx.fillStyle = active ? 'rgba(255,215,106,0.2)' : 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.roundRect(tx, y + 162, 58, 34, 5);
    ctx.fill();
    text(ctx, t.name.split(' ')[0], tx + 29, y + 174, 11, active ? GOLD : DIM, 'center', '700');
    text(ctx, `${String(Math.floor(t.from / 60)).padStart(2, '0')}-${String(Math.floor(t.to / 60)).padStart(2, '0')}`, tx + 29, y + 188, 10, DIM, 'center', '600');
  });
  const biting = activeSpecies(world).filter((a) => a.biting).map((a) => a.species.name);
  const bitingText = biting.length === 0
    ? 'nothing biting this tide'
    : `biting now: ${biting.slice(0, 2).join(', ')}${biting.length > 2 ? ` +${biting.length - 2} more` : ''}`;
  text(ctx, bitingText, x + 14, y + 212, 11.5, DIM, 'left', '600');

  text(ctx, 'BAIT  (Q/W/E)', x + 14, y + 230, 13, GOLD, 'left', '800');
  BAITS.forEach((bait, i) => {
    const bx = x + 12 + i * 84;
    const selected = world.bait === bait.id;
    ctx.fillStyle = selected ? 'rgba(255,215,106,0.2)' : 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.roundRect(bx, y + 240, 80, 24, 5);
    ctx.fill();
    text(ctx, `${bait.name.split(' ')[1] || bait.name} ×${world.baitStock[bait.id]}`, bx + 40, y + 252, 11.5, selected ? GOLD : INK, 'center', '700');
    region(world, `bait-${bait.id}`, bx, y + 240, 80, 24, () => ({ type: 'bait', id: bait.id }));
  });
}

function drawCharge(ctx, world) {
  const x = 430;
  const y = 428;
  panel(ctx, x, y, 420, 40);
  text(ctx, 'CAST POWER', x + 14, y + 20, 13, GOLD, 'left', '800');
  bar(ctx, x + 120, y + 14, 240, 12, world.charge, world.charge > 0.85 ? '#ff8a5c' : GOLD);
  text(ctx, `${Math.round((6 + world.charge * 22 * RODS[world.gear.rod].cast) * 10) / 10} m`, x + 406, y + 20, 14, INK, 'right', '800');
}

function drawBitePrompt(ctx, world) {
  const x = bobberX(world);
  const pulse = 1 + Math.sin(world.time * 18) * 0.12;
  ctx.save();
  ctx.translate(x, FIELD.surfaceY - 44);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#e84a3a';
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, '!', 0, 1, 24, '#fff', 'center', '900');
  ctx.restore();
  text(ctx, 'STRIKE!  SPACE', x, FIELD.surfaceY - 76, 16, GOLD, 'center', '900');
}

function drawFightHud(ctx, world) {
  const fight = world.fight;
  const species = speciesById.get(fight.speciesId);
  const x = 340;
  const y = 378;
  const w = 600;
  panel(ctx, x, y, w, 92);
  text(ctx, `${species.name} · ${fight.kg.toFixed(1)} kg`, x + 16, y + 15, 16, INK, 'left', '800');
  text(ctx, `${fight.dist.toFixed(1)} m`, x + w - 16, y + 15, 16, GOLD, 'right', '800');

  // Tension meter with its red zone and the line's safe limit marked.
  const mx = x + 16;
  const my = y + 27;
  const mw = w - 32;
  const safe = safeTension(world);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.roundRect(mx, my, mw, 14, 7);
  ctx.fill();
  ctx.fillStyle = 'rgba(232,74,58,0.35)';
  ctx.fillRect(mx + mw * (FIGHT.redFrom / 140), my, mw * (1 - FIGHT.redFrom / 140), 14);
  const tColor = fight.tension > safe ? '#ff4a3a' : fight.tension > FIGHT.redFrom ? '#ff9a5c' : '#7fd88a';
  bar(ctx, mx, my, mw, 14, fight.tension / 140, tColor, 'rgba(0,0,0,0)');
  ctx.fillStyle = '#fff';
  ctx.fillRect(mx + mw * (safe / 140) - 1, my - 3, 2, 20);
  text(ctx, 'TENSION', mx, my + 24, 11, DIM, 'left', '700');
  text(ctx, fight.mode === 'shake' ? 'SHAKING — keep tension on!' : fight.mode === 'surge' ? 'SURGE — ease off!' : fight.mode === 'rest' ? 'resting — reel now' : 'running', mx + mw / 2 + 30, my + 24, 12.5, GOLD, 'center', '800');

  // Fish stamina, hook integrity and line condition, labelled under their bars.
  const subY = y + 68;
  bar(ctx, x + 16, subY, 170, 7, fight.stamina / fight.staminaMax, '#7fb2e8');
  text(ctx, 'fish stamina', x + 16, subY + 12, 10, DIM, 'left', '600');
  bar(ctx, x + 210, subY, 170, 7, fight.hook / 100, fight.hook < 35 ? '#ff6a5c' : '#c9a86a');
  text(ctx, 'hook hold', x + 210, subY + 12, 10, DIM, 'left', '600');
  bar(ctx, x + 404, subY, 180, 7, 1 - world.lineWear / 100, world.lineWear > 60 ? '#ff6a5c' : '#9fc3e0');
  text(ctx, `line ${Math.round(100 - world.lineWear)}%`, x + 404, subY + 12, 10, DIM, 'left', '600');
}

function drawCatchCard(ctx, world) {
  const card = world.card;
  const species = speciesById.get(card.speciesId);
  const x = 500;
  const y = 120;
  const w = 400;
  const h = 216;
  panel(ctx, x, y, w, h);
  text(ctx, card.isNew ? 'NEW SPECIES!' : 'CAUGHT!', x + w / 2, y + 26, 20, GOLD, 'center', '900');
  drawFish(ctx, species, x + w / 2, y + 84, 1.9, 1, world.time * 5);
  text(ctx, species.name, x + w / 2, y + 128, 21, INK, 'center', '800');
  text(ctx, `${card.kg.toFixed(1)} kg · worth ${card.value} coins${card.isRecord ? ' · personal best!' : ''}`, x + w / 2, y + 152, 15, DIM, 'center', '600');
  text(ctx, card.kept ? species.blurb : 'Hold full — released back to the water', x + w / 2, y + 174, 13, DIM, 'center', '600');
  text(ctx, `caught today: ${world.dayCatches}   ·   SPACE to cast again`, x + w / 2, y + 198, 13, GOLD, 'center', '700');
}

function drawShop(ctx, world) {
  const x = 510;
  const y = 58;
  const w = 680;
  const h = 392;
  panel(ctx, x, y, w, h);
  text(ctx, 'HARBOR SHOP', x + 20, y + 24, 19, GOLD, 'left', '900');
  text(ctx, `${world.coins} coins`, x + w - 20, y + 24, 17, GOLD, 'right', '800');

  // Left: the hold, freshness draining in plain sight.
  text(ctx, `HOLD — worth ${holdValue(world)} coins`, x + 20, y + 54, 13, INK, 'left', '800');
  if (world.hold.length === 0) {
    text(ctx, 'empty — go catch something', x + 20, y + 78, 13, DIM, 'left', '600');
  }
  world.hold.slice(0, 8).forEach((fish, i) => {
    const fy = y + 78 + i * 24;
    const species = speciesById.get(fish.speciesId);
    text(ctx, `${species.name} ${fish.kg.toFixed(1)}kg`, x + 20, fy, 13, INK, 'left', '600');
    bar(ctx, x + 168, fy - 4, 70, 8, freshnessOf(world, fish), freshnessOf(world, fish) > 0.6 ? '#7fd88a' : '#ff9a5c');
    text(ctx, `${valueOf(world, fish)}c`, x + 252, fy, 13, GOLD, 'left', '700');
  });
  const sellY = y + 78 + Math.min(8, world.hold.length) * 24 + 8;
  ctx.fillStyle = 'rgba(255,215,106,0.18)';
  ctx.beginPath();
  ctx.roundRect(x + 16, sellY, 250, 32, 7);
  ctx.fill();
  text(ctx, `SELL ALL  (V)  ${holdValue(world)}c`, x + 141, sellY + 16, 14, GOLD, 'center', '800');
  region(world, 'sell', x + 16, sellY, 250, 32, () => ({ type: 'sell' }));

  // Right: gear ladders and bait.
  const rx = x + 300;
  text(ctx, 'GEAR', rx, y + 54, 13, INK, 'left', '800');
  const rows = [];
  const ladders = [
    ['rod', RODS], ['line', LINES], ['cooler', COOLERS],
  ];
  for (const [kind, ladder] of ladders) {
    const cur = world.gear[kind];
    const next = ladder[cur + 1];
    rows.push({
      label: next ? `${next.name} — ${next.blurb}` : `${ladder[cur].name} (best)`,
      price: next ? next.price : null,
      action: next ? { type: 'buy', kind, index: cur + 1 } : null,
    });
  }
  rows.push({
    label: world.gear.lantern ? 'Harbor Lantern (lit)' : `${LANTERN.name} — ${LANTERN.blurb}`,
    price: world.gear.lantern ? null : LANTERN.price,
    action: world.gear.lantern ? null : { type: 'buy', kind: 'lantern', index: 0 },
  });
  BAITS.forEach((bait, i) => {
    rows.push({
      label: `${bait.pack} × ${bait.name}  (have ${world.baitStock[bait.id]})`,
      price: bait.price,
      action: { type: 'buy', kind: 'bait', index: i },
    });
  });
  rows.push({
    label: `HARBOR LICENSE — win the season`,
    price: LICENSE_PRICE,
    action: { type: 'buy', kind: 'license', index: 0 },
  });
  rows.forEach((row, i) => {
    const ry = y + 70 + i * 36;
    const afford = row.price !== null && world.coins >= row.price;
    ctx.fillStyle = afford ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.03)';
    ctx.beginPath();
    ctx.roundRect(rx - 6, ry, w - 316, 32, 6);
    ctx.fill();
    text(ctx, `${i + 1}. ${row.label}`, rx + 4, ry + 16, 12.5, afford ? INK : DIM, 'left', '600');
    if (row.price !== null) text(ctx, `${row.price}c`, x + w - 24, ry + 16, 13, afford ? GOLD : '#7d93a8', 'right', '800');
    if (row.action) region(world, `buy-${i}`, rx - 6, ry, w - 316, 32, () => row.action);
  });

  const homeY = y + h - 46;
  ctx.fillStyle = 'rgba(127,178,232,0.16)';
  ctx.beginPath();
  ctx.roundRect(x + 16, homeY, 250, 32, 7);
  ctx.fill();
  text(ctx, 'HEAD HOME — END DAY (H)', x + 141, homeY + 16, 13, INK, 'center', '800');
  region(world, 'home', x + 16, homeY, 250, 32, () => ({ type: 'endday' }));
  text(ctx, 'S closes the shop', x + w - 20, homeY + 16, 12, DIM, 'right', '600');
}

function drawLog(ctx, world) {
  const x = 510;
  const y = 58;
  const w = 680;
  const h = 392;
  panel(ctx, x, y, w, h);
  text(ctx, 'THE TIDE LEDGER', x + 20, y + 24, 19, GOLD, 'left', '900');
  text(ctx, `total earned ${world.totalEarned} coins`, x + w - 20, y + 24, 14, DIM, 'right', '700');

  text(ctx, 'DAYS', x + 20, y + 56, 13, INK, 'left', '800');
  if (world.ledger.length === 0) text(ctx, 'no days closed yet', x + 20, y + 78, 13, DIM, 'left', '600');
  world.ledger.forEach((entry, i) => {
    const ry = y + 78 + i * 22;
    text(ctx, `Day ${entry.day}`, x + 20, ry, 13, INK, 'left', '700');
    text(ctx, `${entry.catches} caught`, x + 110, ry, 13, DIM, 'left', '600');
    text(ctx, `+${entry.earned}c`, x + 220, ry, 13, GOLD, 'left', '700');
    if (entry.scraps > 0) text(ctx, `(incl. ${entry.scraps}c dockside scraps)`, x + 290, ry, 11.5, DIM, 'left', '600');
  });

  text(ctx, 'SPECIES COLLECTION — 12 TO FIND', x + 20, y + 250, 13, INK, 'left', '800');
  SPECIES.forEach((species, i) => {
    const cx = x + 20 + (i % 4) * 164;
    const cy = y + 270 + Math.floor(i / 4) * 40;
    const rec = world.collection[species.id];
    const found = rec.count > 0;
    drawFish(ctx, species, cx + 30, cy + 8, 0.62, 1, 1.2, found ? 1 : 0.22);
    text(ctx, found ? species.name : '???', cx + 62, cy + 2, 11.5, found ? INK : DIM, 'left', '700');
    text(ctx, found ? `×${rec.count} · best ${rec.bestKg.toFixed(1)}kg` : ZONES[species.zone].name, cx + 62, cy + 16, 10.5, DIM, 'left', '600');
  });
  text(ctx, 'L closes the ledger', x + w - 20, y + h - 18, 12, DIM, 'right', '600');
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(6,16,28,0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  text(ctx, 'TIDE LEDGER', FIELD.width / 2, 128, 64, GOLD, 'center', '900');
  text(ctx, '3 depth zones · 12 species · 4 tide windows · tension-meter fights · a hold that spoils by the hour', FIELD.width / 2, 172, 17, INK, 'center', '700');
  text(ctx, 'Seven days to earn the 600-coin Harbor License. Deep fish pay best — if your line survives them.', FIELD.width / 2, 200, 15, DIM, 'center', '600');
  panel(ctx, 390, 226, 500, 128);
  const lines = [
    '1/2/3  choose water        Q/W/E  choose bait',
    'hold SPACE  charge the cast, release to throw',
    'SPACE on the dip  strike    hold SPACE  reel',
    'ease off in the red — too slack shakes the hook',
    'S  shop & sell      L  ledger      H  head home',
  ];
  lines.forEach((line, i) => text(ctx, line, FIELD.width / 2, 248 + i * 21, 14.5, INK, 'center', '600'));
  const pulse = 0.75 + Math.sin(world.time * 3) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, 'PRESS SPACE TO FISH', FIELD.width / 2, 392, 22, GOLD, 'center', '900');
  ctx.globalAlpha = 1;
}

function drawVerdict(ctx, world) {
  ctx.fillStyle = 'rgba(6,16,28,0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const v = world.verdict;
  text(ctx, v.won ? 'HARBOR LICENSE EARNED' : 'THE SEASON ENDS', FIELD.width / 2, 150, 44, v.won ? GOLD : INK, 'center', '900');
  text(ctx, v.won
    ? `Licensed on day ${v.day} with ${v.earned} coins earned. The trench keeps its legend — you kept the ledger.`
    : `Seven days, ${v.earned} coins earned, license unclaimed. The tide will be back tomorrow.`,
  FIELD.width / 2, 196, 16, INK, 'center', '600');
  const found = SPECIES.filter((s) => world.collection[s.id].count > 0).length;
  text(ctx, `species found ${found}/12 · days fished ${world.ledger.length}`, FIELD.width / 2, 228, 15, DIM, 'center', '600');
  text(ctx, 'SPACE — keep fishing', FIELD.width / 2, 300, 18, GOLD, 'center', '800');
}

export function draw(ctx, world) {
  world.uiRegions = [];
  drawSky(ctx, world);
  drawWater(ctx, world);
  for (const fish of world.ambient) {
    const species = speciesById.get(fish.speciesId);
    drawFish(ctx, species, fish.x, fish.y + Math.sin(fish.phase * 0.7) * 3, 0.8, fish.dir, fish.phase * 2.2, 0.75);
  }
  drawBoatAndLine(ctx, world);
  drawFightFish(ctx, world);
  drawParticles(ctx, world);

  if (world.phase === 'title') {
    drawTitle(ctx, world);
    return;
  }
  drawTopBar(ctx, world);
  if (world.phase === 'plan' && !world.shopOpen && !world.logOpen) drawPlanPanel(ctx, world);
  if (world.phase === 'charge') drawCharge(ctx, world);
  if (world.phase === 'bite') drawBitePrompt(ctx, world);
  if (world.phase === 'fight') drawFightHud(ctx, world);
  if (world.phase === 'card') drawCatchCard(ctx, world);
  if (world.shopOpen) drawShop(ctx, world);
  if (world.logOpen) drawLog(ctx, world);
  if (world.phase === 'verdict') drawVerdict(ctx, world);

  if (world.messageT > 0 && world.message) {
    const w = Math.min(900, 40 + world.message.length * 7.4);
    panel(ctx, (FIELD.width - w) / 2, 446, w, 28);
    text(ctx, world.message, FIELD.width / 2, 460, 13.5, INK, 'center', '600');
  }
  if (world.phase === 'plan' && !world.shopOpen && !world.logOpen) {
    text(ctx, 'hold SPACE to cast · S shop · L ledger', FIELD.width - 14, 464, 12.5, 'rgba(234,244,255,0.75)', 'right', '600');
  }
  if (world.phase === 'wait') {
    text(ctx, 'watch the bobber…', bobberX(world), FIELD.surfaceY - 34, 14, 'rgba(234,244,255,0.85)', 'center', '700');
  }
}
