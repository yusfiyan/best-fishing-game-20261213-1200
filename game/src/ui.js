// Tide Ledger — shared canvas furniture: the ink, gold and panel colours,
// rounded panels, text, bars and the clickable regions panels publish for
// the mouse. render.js, shop.js and ledger.js all draw with these so the
// interface speaks one visual language and stays out of the water.

export const INK = '#eaf4ff';
export const DIM = '#9fc3e0';
export const GOLD = '#ffd76a';
export const GREEN = '#7fd88a';
export const RED = '#ff6a5c';
export const PANEL = 'rgba(8, 22, 36, 0.88)';
export const PANEL_EDGE = 'rgba(127, 178, 232, 0.55)';

export function drawPanel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

export function drawText(ctx, str, x, y, size = 14, color = INK, align = 'left', weight = '600') {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function drawBar(ctx, x, y, w, h, frac, color, back = 'rgba(255,255,255,0.14)') {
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

// A clickable rectangle, rebuilt every frame by the panels that draw it;
// input.js hit-tests these in reverse order, last drawn on top.
export function addRegion(world, id, x, y, w, h, action) {
  world.uiRegions.push({ id, x, y, w, h, action });
}
