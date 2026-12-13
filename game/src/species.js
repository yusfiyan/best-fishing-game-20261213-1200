// Tide Ledger — the 12 species: their data (zone, tide windows, weight,
// price, fight strength) and their art. Every species is drawn by its own
// function below, from its own silhouette and markings, so a fish on the
// line reads as itself: the Ember Snapper's burning bars, the Moon Perch's
// crescent, the Glass Gar's needle beak, the Lanternfish's glow lure.
// Draw functions work in local space: origin at the fish's centre, head
// toward +x, body length L and height H in pixels, wiggle drives the tail.

export const SPECIES = [
  { id: 'minnow', name: 'Glass Minnow', zone: 0, tides: ['dawn', 'rising'], kg: [0.05, 0.3], price: 6, strength: 1, rarity: 30, color: '#bfe3ea', belly: '#eef9fb', accent: '#7fb8c9', shape: { len: 30, h: 10 }, blurb: 'barely a mouthful, always biting' },
  { id: 'copperfin', name: 'Copperfin', zone: 0, tides: ['rising', 'high'], kg: [0.3, 1.2], price: 9, strength: 2, rarity: 24, color: '#d98a4b', belly: '#f6d9b8', accent: '#8a4a1e', shape: { len: 42, h: 18 }, blurb: 'copper flank, honest pull' },
  { id: 'mudperch', name: 'Mud Perch', zone: 0, tides: ['dawn', 'falling'], kg: [0.4, 1.5], price: 8, strength: 3, rarity: 20, color: '#8a7a52', belly: '#d8cba4', accent: '#5c4f30', shape: { len: 44, h: 24 }, blurb: 'stubborn for its size' },
  { id: 'moonperch', name: 'Moon Perch', zone: 1, tides: ['dawn', 'high'], kg: [0.8, 2.5], price: 14, strength: 4, rarity: 18, color: '#c9d4e8', belly: '#f2f5fb', accent: '#8fa3c8', shape: { len: 46, h: 28 }, blurb: 'pale as the moon it follows' },
  { id: 'ember', name: 'Ember Snapper', zone: 1, tides: ['rising', 'falling'], kg: [1.0, 3.5], price: 18, strength: 5, rarity: 15, color: '#e0583a', belly: '#ffb59a', accent: '#ffd76a', shape: { len: 56, h: 23 }, blurb: 'fights like it is on fire' },
  { id: 'glassgar', name: 'Glass Gar', zone: 1, tides: ['high'], kg: [0.6, 2.0], price: 16, strength: 4, rarity: 12, color: '#a8d8c8', belly: '#e6f5ee', accent: '#5fae97', shape: { len: 80, h: 10 }, blurb: 'all speed, sudden surges' },
  { id: 'stonebass', name: 'Stone Bass', zone: 1, tides: ['dawn', 'falling'], kg: [2.0, 5.0], price: 15, strength: 6, rarity: 11, color: '#6b7a72', belly: '#b9c4ba', accent: '#3f4a44', shape: { len: 56, h: 27 }, blurb: 'a rock that swims away' },
  { id: 'runner', name: 'Tide Runner', zone: 2, tides: ['rising'], kg: [2.0, 6.0], price: 26, strength: 7, rarity: 9, color: '#3a7bd5', belly: '#bcd9f7', accent: '#d9ecff', shape: { len: 70, h: 19 }, blurb: 'runs with the flood, hard' },
  { id: 'eel', name: 'Lantern Eel', zone: 2, tides: ['falling', 'dawn'], kg: [1.0, 4.0], price: 30, strength: 6, rarity: 8, color: '#7a5fa8', belly: '#cdbcf0', accent: '#ffd76a', shape: { len: 86, h: 11 }, blurb: 'shakes the hook loose' },
  { id: 'ray', name: 'Velvet Ray', zone: 2, tides: ['high'], kg: [3.0, 9.0], price: 34, strength: 8, rarity: 6, color: '#5a4a6b', belly: '#a08bb5', accent: '#cdb8e0', shape: { len: 78, h: 15 }, blurb: 'a slow, heavy wing' },
  { id: 'lanternfish', name: 'Abyss Lanternfish', zone: 2, tides: ['dawn', 'falling'], kg: [0.5, 1.5], price: 60, strength: 5, rarity: 4, color: '#2e4a7a', belly: '#7fb2e8', accent: '#ffe68c', shape: { len: 44, h: 19 }, blurb: 'carries its own light' },
  { id: 'grandfather', name: 'Old Grandfather', zone: 2, tides: ['falling'], kg: [8.0, 20.0], price: 45, strength: 10, rarity: 1.5, color: '#4a5d3a', belly: '#a9bd8f', accent: '#2e3d24', shape: { len: 100, h: 38 }, blurb: 'the trench keeps one legend' },
];

export const speciesById = new Map(SPECIES.map((s) => [s.id, s]));

// How hard a species pulls toward the hook right now: its rarity, whether
// the tide is one of its windows, whether the bait matches its water, the
// weather multiplier for its zone, and the lantern's falling-tide bonus.
export function speciesBiteWeight(species, tideId, weatherMult, baitMatches, lanternLit) {
  let weight = species.rarity;
  weight *= species.tides.includes(tideId) ? 1 : 0.1;
  weight *= baitMatches ? 1.6 : 0.35;
  weight *= weatherMult;
  if (lanternLit && tideId === 'falling') weight *= 1.4;
  return weight;
}

export function speciesBitingNow(species, tideId) {
  return species.tides.includes(tideId);
}

// ---- shared body parts -------------------------------------------------

function bodyGradient(ctx, species, H) {
  const grad = ctx.createLinearGradient(0, -H / 2, 0, H / 2);
  grad.addColorStop(0, species.color);
  grad.addColorStop(1, species.belly);
  return grad;
}

// A classic fish outline: pointed snout, deep mid-body, narrow tail stock.
function fusiformBody(ctx, L, H) {
  ctx.beginPath();
  ctx.moveTo(L * 0.5, 0);
  ctx.quadraticCurveTo(L * 0.2, -H * 0.62, -L * 0.18, -H * 0.42);
  ctx.quadraticCurveTo(-L * 0.46, 0, -L * 0.18, H * 0.42);
  ctx.quadraticCurveTo(L * 0.2, H * 0.62, L * 0.5, 0);
  ctx.closePath();
}

// A tall, deep body for perch-like fish: blunt head, round belly.
function deepBody(ctx, L, H) {
  ctx.beginPath();
  ctx.moveTo(L * 0.46, -H * 0.08);
  ctx.quadraticCurveTo(L * 0.34, -H * 0.52, -L * 0.05, -H * 0.5);
  ctx.quadraticCurveTo(-L * 0.42, -H * 0.3, -L * 0.4, 0);
  ctx.quadraticCurveTo(-L * 0.42, H * 0.3, -L * 0.05, H * 0.5);
  ctx.quadraticCurveTo(L * 0.34, H * 0.52, L * 0.46, H * 0.08);
  ctx.quadraticCurveTo(L * 0.52, 0, L * 0.46, -H * 0.08);
  ctx.closePath();
}

// A chunky body with a heavy blunt head, for bass and the old legend.
function chunkyBody(ctx, L, H) {
  ctx.beginPath();
  ctx.moveTo(L * 0.48, -H * 0.16);
  ctx.quadraticCurveTo(L * 0.4, -H * 0.5, L * 0.05, -H * 0.52);
  ctx.quadraticCurveTo(-L * 0.38, -H * 0.36, -L * 0.42, 0);
  ctx.quadraticCurveTo(-L * 0.38, H * 0.36, L * 0.05, H * 0.52);
  ctx.quadraticCurveTo(L * 0.4, H * 0.5, L * 0.48, H * 0.16);
  ctx.quadraticCurveTo(L * 0.54, 0, L * 0.48, -H * 0.16);
  ctx.closePath();
}

function forkedTail(ctx, L, H, swing, color) {
  ctx.fillStyle = color;
  ctx.save();
  ctx.translate(-L * 0.4, 0);
  ctx.rotate(swing);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-L * 0.32, -H * 0.7);
  ctx.lineTo(-L * 0.22, 0);
  ctx.lineTo(-L * 0.32, H * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function roundedTail(ctx, L, H, swing, color) {
  ctx.fillStyle = color;
  ctx.save();
  ctx.translate(-L * 0.38, 0);
  ctx.rotate(swing);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-L * 0.3, -H * 0.55, -L * 0.3, 0);
  ctx.quadraticCurveTo(-L * 0.3, H * 0.55, 0, 0);
  ctx.fill();
  ctx.restore();
}

function crescentTail(ctx, L, H, swing, color) {
  ctx.fillStyle = color;
  ctx.save();
  ctx.translate(-L * 0.42, 0);
  ctx.rotate(swing);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-L * 0.16, -H * 0.5, -L * 0.3, -H * 0.95);
  ctx.quadraticCurveTo(-L * 0.12, 0, -L * 0.3, H * 0.95);
  ctx.quadraticCurveTo(-L * 0.16, H * 0.5, 0, 0);
  ctx.fill();
  ctx.restore();
}

function dorsalFin(ctx, L, H, color, tall = 0.85) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(L * 0.08, -H * 0.4);
  ctx.lineTo(-L * 0.1, -H * tall);
  ctx.lineTo(-L * 0.26, -H * 0.36);
  ctx.closePath();
  ctx.fill();
}

function spinyDorsal(ctx, L, H, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(L * 0.22, -H * 0.42);
  for (let i = 0; i < 5; i++) {
    const x = L * 0.22 - i * L * 0.09;
    ctx.lineTo(x - L * 0.045, -H * (0.78 - i * 0.05));
    ctx.lineTo(x - L * 0.09, -H * 0.44);
  }
  ctx.closePath();
  ctx.fill();
}

function pectoralFin(ctx, L, H, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(L * 0.16, H * 0.08);
  ctx.quadraticCurveTo(L * 0.02, H * 0.42, -L * 0.08, H * 0.3);
  ctx.quadraticCurveTo(L * 0.04, H * 0.1, L * 0.16, H * 0.08);
  ctx.fill();
}

function fishEye(ctx, x, y, r) {
  ctx.fillStyle = '#12222e';
  ctx.beginPath();
  ctx.arc(x, y, Math.max(1.6, r), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(x + r * 0.3, y - r * 0.3, Math.max(0.7, r * 0.35), 0, Math.PI * 2);
  ctx.fill();
}

function gillCurve(ctx, L, H) {
  ctx.strokeStyle = 'rgba(18,34,46,0.35)';
  ctx.lineWidth = Math.max(1, H * 0.05);
  ctx.beginPath();
  ctx.moveTo(L * 0.24, -H * 0.3);
  ctx.quadraticCurveTo(L * 0.14, 0, L * 0.24, H * 0.3);
  ctx.stroke();
}

// ---- the twelve species, each drawn as itself --------------------------

// Glass Minnow: tiny and translucent, big eye, faint silver lateral line.
export function drawGlassMinnow(ctx, s, L, H, wiggle) {
  const swing = Math.sin(wiggle) * 0.35;
  forkedTail(ctx, L, H, swing, s.accent);
  ctx.globalAlpha *= 0.82;
  ctx.fillStyle = bodyGradient(ctx, s, H);
  fusiformBody(ctx, L, H);
  ctx.fill();
  ctx.globalAlpha /= 0.82;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = Math.max(1, H * 0.09);
  ctx.beginPath();
  ctx.moveTo(-L * 0.3, 0);
  ctx.lineTo(L * 0.36, 0);
  ctx.stroke();
  dorsalFin(ctx, L, H, s.accent, 0.6);
  fishEye(ctx, L * 0.34, -H * 0.1, H * 0.16);
}

// Copperfin: copper flank with three bold dark bars and orange fins.
export function drawCopperfin(ctx, s, L, H, wiggle) {
  const swing = Math.sin(wiggle) * 0.28;
  forkedTail(ctx, L, H, swing, '#e08a3a');
  ctx.fillStyle = bodyGradient(ctx, s, H);
  fusiformBody(ctx, L, H);
  ctx.fill();
  ctx.save();
  fusiformBody(ctx, L, H);
  ctx.clip();
  ctx.fillStyle = s.accent;
  for (const bx of [-0.18, 0.02, 0.2]) ctx.fillRect(bx * L, -H / 2, L * 0.09, H);
  ctx.restore();
  dorsalFin(ctx, L, H, '#e08a3a', 0.8);
  pectoralFin(ctx, L, H, '#e08a3a');
  gillCurve(ctx, L, H);
  fishEye(ctx, L * 0.34, -H * 0.12, H * 0.1);
}

// Mud Perch: deep mottled body, spiny dorsal, blunt mud-brown head.
export function drawMudPerch(ctx, s, L, H, wiggle) {
  const swing = Math.sin(wiggle) * 0.22;
  roundedTail(ctx, L, H, swing, s.accent);
  ctx.fillStyle = bodyGradient(ctx, s, H);
  deepBody(ctx, L, H);
  ctx.fill();
  ctx.save();
  deepBody(ctx, L, H);
  ctx.clip();
  ctx.fillStyle = 'rgba(70,58,32,0.55)';
  const blotches = [[-0.24, -0.2, 0.16], [-0.05, 0.12, 0.2], [0.14, -0.24, 0.14], [0.02, -0.05, 0.12], [-0.16, 0.24, 0.13], [0.26, 0.1, 0.1]];
  for (const [bx, by, br] of blotches) {
    ctx.beginPath();
    ctx.arc(bx * L, by * H, br * H, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  spinyDorsal(ctx, L, H, s.accent);
  pectoralFin(ctx, L, H, s.accent);
  gillCurve(ctx, L, H);
  fishEye(ctx, L * 0.32, -H * 0.14, H * 0.09);
}

// Moon Perch: a silver disc carrying a pale crescent on its flank.
export function drawMoonPerch(ctx, s, L, H, wiggle) {
  const swing = Math.sin(wiggle) * 0.24;
  roundedTail(ctx, L, H, swing, s.accent);
  ctx.fillStyle = bodyGradient(ctx, s, H);
  deepBody(ctx, L, H);
  ctx.fill();
  ctx.save();
  deepBody(ctx, L, H);
  ctx.clip();
  // The crescent: a bright disc with a body-coloured disc bitten out.
  ctx.fillStyle = '#fff6cf';
  ctx.beginPath();
  ctx.arc(-L * 0.04, 0, H * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = s.color;
  ctx.beginPath();
  ctx.arc(L * 0.03, -H * 0.05, H * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(143,163,200,0.5)';
  ctx.fillRect(-L * 0.5, -H * 0.5, L, H * 0.16);
  ctx.restore();
  dorsalFin(ctx, L, H, s.accent, 0.95);
  pectoralFin(ctx, L, H, s.accent);
  gillCurve(ctx, L, H);
  fishEye(ctx, L * 0.33, -H * 0.12, H * 0.09);
}

// Ember Snapper: red-orange with glowing diagonal ember bands.
export function drawEmberSnapper(ctx, s, L, H, wiggle) {
  const swing = Math.sin(wiggle) * 0.3;
  forkedTail(ctx, L, H, swing, '#c23d22');
  ctx.fillStyle = bodyGradient(ctx, s, H);
  fusiformBody(ctx, L, H);
  ctx.fill();
  ctx.save();
  fusiformBody(ctx, L, H);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,140,60,0.85)';
  for (let i = 0; i < 4; i++) {
    const bx = -L * 0.26 + i * L * 0.17;
    ctx.beginPath();
    ctx.moveTo(bx, -H / 2);
    ctx.lineTo(bx + L * 0.08, -H / 2);
    ctx.lineTo(bx + L * 0.02, H / 2);
    ctx.lineTo(bx - L * 0.06, H / 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,215,106,0.9)';
  for (let i = 0; i < 4; i++) ctx.fillRect(-L * 0.22 + i * L * 0.17, -H * 0.06, L * 0.05, H * 0.12);
  ctx.restore();
  spinyDorsal(ctx, L, H, '#c23d22');
  pectoralFin(ctx, L, H, '#ff9a5c');
  gillCurve(ctx, L, H);
  fishEye(ctx, L * 0.35, -H * 0.12, H * 0.1);
}

// Glass Gar: a long translucent needle with a beak full of teeth.
export function drawGlassGar(ctx, s, L, H, wiggle) {
  const swing = Math.sin(wiggle) * 0.2;
  forkedTail(ctx, L, H * 1.6, swing, s.accent);
  ctx.globalAlpha *= 0.85;
  ctx.fillStyle = bodyGradient(ctx, s, H);
  ctx.beginPath();
  ctx.moveTo(L * 0.34, -H * 0.32);
  ctx.quadraticCurveTo(0, -H * 0.55, -L * 0.42, -H * 0.2);
  ctx.quadraticCurveTo(-L * 0.48, 0, -L * 0.42, H * 0.2);
  ctx.quadraticCurveTo(0, H * 0.55, L * 0.34, H * 0.32);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha /= 0.85;
  // The beak: two thin jaws reaching past the body, teeth as ticks.
  ctx.fillStyle = s.accent;
  ctx.beginPath();
  ctx.moveTo(L * 0.32, -H * 0.18);
  ctx.lineTo(L * 0.62, -H * 0.04);
  ctx.lineTo(L * 0.32, H * 0.02);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(L * 0.32, H * 0.2);
  ctx.lineTo(L * 0.6, H * 0.1);
  ctx.lineTo(L * 0.32, H * 0.04);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = Math.max(1, H * 0.08);
  ctx.beginPath();
  ctx.moveTo(-L * 0.36, 0);
  ctx.lineTo(L * 0.3, 0);
  ctx.stroke();
  dorsalFin(ctx, L, H, s.accent, 0.9);
  fishEye(ctx, L * 0.26, -H * 0.14, H * 0.16);
}

// Stone Bass: a chunky grey-green rock, speckled, with a heavy brow.
export function drawStoneBass(ctx, s, L, H, wiggle) {
  const swing = Math.sin(wiggle) * 0.2;
  roundedTail(ctx, L, H, swing, s.accent);
  ctx.fillStyle = bodyGradient(ctx, s, H);
  chunkyBody(ctx, L, H);
  ctx.fill();
  ctx.save();
  chunkyBody(ctx, L, H);
  ctx.clip();
  ctx.fillStyle = 'rgba(40,52,46,0.5)';
  const speckles = [[-0.3, -0.25], [-0.18, 0.05], [-0.08, -0.3], [0.02, 0.22], [0.12, -0.12], [0.2, 0.28], [-0.26, 0.3], [0.08, -0.34], [-0.02, -0.08], [0.24, -0.3]];
  for (const [sx, sy] of speckles) {
    ctx.beginPath();
    ctx.arc(sx * L, sy * H, H * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  for (const [sx, sy] of [[-0.2, -0.1], [0.05, 0.05], [0.18, -0.2]]) {
    ctx.beginPath();
    ctx.arc(sx * L, sy * H, H * 0.05, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  spinyDorsal(ctx, L, H, s.accent);
  pectoralFin(ctx, L, H, s.accent);
  // Heavy brow and a wide mouth: a rock that glares.
  ctx.fillStyle = s.accent;
  ctx.beginPath();
  ctx.moveTo(L * 0.26, -H * 0.3);
  ctx.lineTo(L * 0.44, -H * 0.22);
  ctx.lineTo(L * 0.42, -H * 0.12);
  ctx.lineTo(L * 0.26, -H * 0.16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(18,34,46,0.6)';
  ctx.lineWidth = Math.max(1.2, H * 0.06);
  ctx.beginPath();
  ctx.moveTo(L * 0.5, H * 0.08);
  ctx.quadraticCurveTo(L * 0.36, H * 0.18, L * 0.26, H * 0.12);
  ctx.stroke();
  gillCurve(ctx, L, H);
  fishEye(ctx, L * 0.36, -H * 0.05, H * 0.08);
}

// Tide Runner: streamlined blue sprinter, current-lines along its flank.
export function drawTideRunner(ctx, s, L, H, wiggle) {
  const swing = Math.sin(wiggle) * 0.34;
  crescentTail(ctx, L, H, swing, '#2c5ea8');
  ctx.fillStyle = bodyGradient(ctx, s, H);
  fusiformBody(ctx, L, H);
  ctx.fill();
  ctx.save();
  fusiformBody(ctx, L, H);
  ctx.clip();
  ctx.strokeStyle = 'rgba(217,236,255,0.85)';
  ctx.lineWidth = Math.max(1.4, H * 0.09);
  for (const ly of [-0.18, 0.02, 0.2]) {
    ctx.beginPath();
    ctx.moveTo(-L * 0.38, ly * H);
    ctx.quadraticCurveTo(0, ly * H - H * 0.08, L * 0.4, ly * H);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(20,60,120,0.35)';
  ctx.fillRect(-L * 0.5, -H * 0.5, L, H * 0.22);
  ctx.restore();
  dorsalFin(ctx, L, H, '#2c5ea8', 0.8);
  pectoralFin(ctx, L, H, '#2c5ea8');
  gillCurve(ctx, L, H);
  fishEye(ctx, L * 0.36, -H * 0.12, H * 0.1);
}

// Lantern Eel: a purple sine-wave body strung with glowing lanterns.
export function drawLanternEel(ctx, s, L, H, wiggle) {
  ctx.strokeStyle = s.color;
  ctx.lineWidth = H * 0.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= 14; i++) {
    const px = L * 0.5 - (i / 14) * L;
    const py = Math.sin(wiggle + i * 0.85) * H * 0.42;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.strokeStyle = s.belly;
  ctx.lineWidth = H * 0.3;
  ctx.beginPath();
  for (let i = 0; i <= 14; i++) {
    const px = L * 0.5 - (i / 14) * L;
    const py = Math.sin(wiggle + i * 0.85) * H * 0.42 + H * 0.18;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  // Lanterns: gold lamps glowing along the back.
  for (let i = 1; i <= 5; i++) {
    const px = L * 0.5 - (i / 6) * L;
    const py = Math.sin(wiggle + (i / 6) * 14 * 0.85) * H * 0.42 - H * 0.55;
    const glow = ctx.createRadialGradient(px, py, 0, px, py, H * 0.9);
    glow.addColorStop(0, 'rgba(255,230,140,0.9)');
    glow.addColorStop(1, 'rgba(255,230,140,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(px, py, H * 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = s.accent;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(1.8, H * 0.16), 0, Math.PI * 2);
    ctx.fill();
  }
  fishEye(ctx, L * 0.46, Math.sin(wiggle) * H * 0.42 - H * 0.1, H * 0.14);
}

// Velvet Ray: diamond wings with pale spots and a whip tail.
export function drawVelvetRay(ctx, s, L, H, wiggle) {
  const flap = Math.sin(wiggle) * H * 0.35;
  ctx.fillStyle = bodyGradient(ctx, s, H * 2.4);
  ctx.beginPath();
  ctx.moveTo(L * 0.5, 0);
  ctx.quadraticCurveTo(L * 0.05, -H * 1.7 - flap, -L * 0.48, -H * 0.2);
  ctx.quadraticCurveTo(-L * 0.2, H * 0.5, L * 0.1, H * 0.55);
  ctx.quadraticCurveTo(L * 0.35, H * 0.3, L * 0.5, 0);
  ctx.fill();
  ctx.fillStyle = 'rgba(205,184,224,0.55)';
  const spots = [[0.18, -0.5], [-0.05, -0.75], [-0.22, -0.35], [0.05, -0.15], [-0.12, 0.05], [0.28, -0.2]];
  for (const [sx, sy] of spots) {
    ctx.beginPath();
    ctx.arc(sx * L, sy * H, H * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = s.color;
  ctx.lineWidth = Math.max(1.6, H * 0.14);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-L * 0.44, 0);
  ctx.quadraticCurveTo(-L * 0.8, Math.sin(wiggle) * H * 0.5, -L * 1.05, H * 0.2);
  ctx.stroke();
  fishEye(ctx, L * 0.36, -H * 0.18, H * 0.14);
  fishEye(ctx, L * 0.3, -H * 0.34, H * 0.12);
}

// Abyss Lanternfish: dark body, a glowing lure, photophores along the belly.
export function drawAbyssLanternfish(ctx, s, L, H, wiggle) {
  const swing = Math.sin(wiggle) * 0.26;
  forkedTail(ctx, L, H, swing, s.color);
  ctx.fillStyle = bodyGradient(ctx, s, H);
  fusiformBody(ctx, L, H);
  ctx.fill();
  // Photophores: a row of small lights along the belly line.
  for (let i = 0; i < 6; i++) {
    const px = -L * 0.3 + i * L * 0.12;
    const glow = ctx.createRadialGradient(px, H * 0.3, 0, px, H * 0.3, H * 0.4);
    glow.addColorStop(0, 'rgba(160,220,255,0.85)');
    glow.addColorStop(1, 'rgba(160,220,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(px, H * 0.3, H * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  dorsalFin(ctx, L, H, s.color, 0.7);
  // The lure: a stalk from the brow ending in a bright lamp.
  ctx.strokeStyle = s.belly;
  ctx.lineWidth = Math.max(1.4, H * 0.07);
  ctx.beginPath();
  ctx.moveTo(L * 0.38, -H * 0.28);
  ctx.quadraticCurveTo(L * 0.56, -H * 0.85, L * 0.66, -H * 0.5);
  ctx.stroke();
  const lamp = ctx.createRadialGradient(L * 0.66, -H * 0.5, 0, L * 0.66, -H * 0.5, H * 1.3);
  lamp.addColorStop(0, 'rgba(255,240,170,0.98)');
  lamp.addColorStop(0.3, 'rgba(255,230,140,0.55)');
  lamp.addColorStop(1, 'rgba(255,230,140,0)');
  ctx.fillStyle = lamp;
  ctx.beginPath();
  ctx.arc(L * 0.66, -H * 0.5, H * 1.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = s.accent;
  ctx.beginPath();
  ctx.arc(L * 0.66, -H * 0.5, Math.max(2, H * 0.12), 0, Math.PI * 2);
  ctx.fill();
  // A mouth of needle teeth under the lure.
  ctx.strokeStyle = 'rgba(230,245,255,0.8)';
  ctx.lineWidth = Math.max(1, H * 0.05);
  ctx.beginPath();
  ctx.moveTo(L * 0.5, H * 0.06);
  ctx.lineTo(L * 0.34, H * 0.16);
  ctx.stroke();
  fishEye(ctx, L * 0.34, -H * 0.14, H * 0.11);
}

// Old Grandfather: a huge mossy olive elder with whisker barbels and scars.
export function drawOldGrandfather(ctx, s, L, H, wiggle) {
  const swing = Math.sin(wiggle) * 0.16;
  roundedTail(ctx, L, H, swing, s.accent);
  ctx.fillStyle = bodyGradient(ctx, s, H);
  chunkyBody(ctx, L, H);
  ctx.fill();
  ctx.save();
  chunkyBody(ctx, L, H);
  ctx.clip();
  // Moss along the back, old scars across the flank.
  ctx.fillStyle = 'rgba(90,120,60,0.55)';
  ctx.beginPath();
  ctx.ellipse(-L * 0.05, -H * 0.42, L * 0.3, H * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(230,240,210,0.5)';
  ctx.lineWidth = Math.max(1.2, H * 0.045);
  for (const [sx, sy, len] of [[-0.2, -0.1, 0.16], [0.02, 0.15, 0.12], [-0.32, 0.18, 0.1]]) {
    ctx.beginPath();
    ctx.moveTo(sx * L, sy * H);
    ctx.lineTo((sx + len) * L, (sy + 0.12) * H);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(46,61,36,0.5)';
  for (const [sx, sy] of [[-0.28, -0.2], [-0.08, 0.05], [0.14, -0.25], [0.05, 0.3], [-0.18, 0.28]]) {
    ctx.beginPath();
    ctx.arc(sx * L, sy * H, H * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  dorsalFin(ctx, L, H, s.accent, 0.7);
  pectoralFin(ctx, L, H, s.accent);
  // Whisker barbels drooping from the chin, and heavy lips.
  ctx.strokeStyle = s.accent;
  ctx.lineWidth = Math.max(1.6, H * 0.06);
  ctx.lineCap = 'round';
  for (const drop of [0.5, 0.72]) {
    ctx.beginPath();
    ctx.moveTo(L * 0.44, H * 0.16);
    ctx.quadraticCurveTo(L * 0.5, H * drop * 0.6, L * 0.42, H * drop);
    ctx.stroke();
  }
  ctx.fillStyle = s.belly;
  ctx.beginPath();
  ctx.ellipse(L * 0.47, H * 0.1, L * 0.07, H * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  gillCurve(ctx, L, H);
  fishEye(ctx, L * 0.36, -H * 0.16, H * 0.07);
}

export const SPECIES_ART = {
  minnow: drawGlassMinnow,
  copperfin: drawCopperfin,
  mudperch: drawMudPerch,
  moonperch: drawMoonPerch,
  ember: drawEmberSnapper,
  glassgar: drawGlassGar,
  stonebass: drawStoneBass,
  runner: drawTideRunner,
  eel: drawLanternEel,
  ray: drawVelvetRay,
  lanternfish: drawAbyssLanternfish,
  grandfather: drawOldGrandfather,
};

// Draw any species at (x, y): scale multiplies its body units, dir flips it
// to face left, wiggle animates tail and fins, alpha fades distant fish.
export function drawSpeciesFish(ctx, species, x, y, scale, dir, wiggle, alpha = 1) {
  const L = species.shape.len * scale;
  const H = species.shape.h * scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.globalAlpha = alpha;
  SPECIES_ART[species.id](ctx, species, L, H, wiggle);
  ctx.restore();
}
