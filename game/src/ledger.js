// Tide Ledger — the ledger: what the day was worth. A caught fish is
// worth its weight at full freshness, and freshness drains by the hour at
// a rate the cooler sets, so the ledger tracks three numbers all day:
// what sold, what the hold is still worth, and what spoilage has eaten.
// The DAY LEDGER panel (drawn beside the shop) lists today's catch fish
// by fish; the ledger book (L) keeps closed days and the 12-species
// collection. The season's goal sits at the foot of both: 600 coins for
// the Harbor License before day 7 ends.

import { CAMPAIGN_DAYS, CLEAN_BONUS, COOLERS, LICENSE_PRICE, ZONES } from './config.js';
import { marketOf, marketText } from './orders.js';
import { SPECIES, drawSpeciesFish, speciesById } from './species.js';
import { DIM, GOLD, GREEN, INK, RED, addRegion, drawBar, drawPanel, drawText } from './ui.js';

// Freshness: 1.0 the moment a fish lands, draining toward a 0.3 floor over
// the day; a better cooler drains slower.
export function freshnessOf(world, fish) {
  const decay = COOLERS[world.gear.cooler].decay;
  const aged = (world.minute - fish.caughtMin) / 540;
  return Math.max(0.3, Math.min(1, 1 - aged * decay));
}

// Full-freshness value: weight × species price × today's market drift,
// plus 15% for a clean catch landed off a PERFECT STRIKE.
export function fullValueOf(world, fish) {
  const species = speciesById.get(fish.speciesId);
  const cleanMult = fish.clean ? 1 + CLEAN_BONUS : 1;
  return Math.max(1, Math.round(fish.kg * species.price * marketOf(world, fish.speciesId) * cleanMult));
}

export function valueOf(world, fish) {
  return Math.max(1, Math.round(fullValueOf(world, fish) * freshnessOf(world, fish)));
}

export function holdValue(world) {
  return world.hold.reduce((sum, fish) => sum + valueOf(world, fish), 0);
}

// Today's catch as ledger rows: fish already sold (with the price they
// fetched) first, then the hold at its current, draining value.
export function dayLedgerRows(world) {
  const sold = world.daySales.map((sale) => ({
    speciesId: sale.speciesId,
    kg: sale.kg,
    fresh: sale.fresh,
    value: sale.value,
    bonus: sale.bonus || 0,
    clean: !!sale.clean,
    sold: true,
  }));
  const held = world.hold.map((fish) => ({
    speciesId: fish.speciesId,
    kg: fish.kg,
    fresh: freshnessOf(world, fish),
    value: valueOf(world, fish),
    bonus: 0,
    clean: !!fish.clean,
    sold: false,
  }));
  return [...sold, ...held];
}

export function soldTodayTotal(world) {
  return world.daySales.reduce((sum, sale) => sum + sale.value + (sale.bonus || 0), 0);
}

// Coins spoilage has cost today: the freshness already lost on sold fish,
// plus the freshness draining off the hold right now.
export function spoilageLossToday(world) {
  const soldLoss = world.daySales.reduce((sum, sale) => sum + sale.loss, 0);
  const holdLoss = world.hold.reduce((sum, fish) => sum + (fullValueOf(world, fish) - valueOf(world, fish)), 0);
  return soldLoss + holdLoss;
}

// Order bonuses banked today, shown as their own ledger line.
export function orderBonusToday(world) {
  return world.daySales.reduce((sum, sale) => sum + (sale.bonus || 0), 0);
}

export function licenseProgress(world) {
  return { held: Math.min(world.coins, LICENSE_PRICE), price: LICENSE_PRICE, frac: Math.min(1, world.coins / LICENSE_PRICE) };
}

export function seasonDaysLeft(world) {
  return Math.max(0, CAMPAIGN_DAYS - world.day);
}

// Close the day in the book: unsold fish fetch dockside scraps (30% of
// full value), the day's line is written, and the counters reset.
export function closeDayLedger(world) {
  let scraps = 0;
  let scrapLoss = 0;
  if (world.hold.length > 0) {
    scraps = world.hold.reduce((sum, fish) => sum + Math.max(1, Math.round(fullValueOf(world, fish) * 0.3)), 0);
    scrapLoss = world.hold.reduce((sum, fish) => sum + fullValueOf(world, fish), 0) - scraps;
    world.coins += scraps;
    world.totalEarned += scraps;
    world.dayEarned += scraps;
    world.hold = [];
  }
  const spoilage = world.daySales.reduce((sum, sale) => sum + sale.loss, 0) + scrapLoss;
  world.ledger.push({
    day: world.day,
    catches: world.dayCatches,
    earned: world.dayEarned,
    scraps,
    spoilage,
  });
  world.daySales = [];
  return scraps;
}

// The DAY LEDGER panel: today's catch table, the day's totals, the
// spoilage bill, and progress toward the 600-coin license.
export function drawDayLedgerPanel(ctx, world, x, y, w, h) {
  drawPanel(ctx, x, y, w, h);
  drawText(ctx, 'DAY LEDGER', x + 16, y + 22, 21, GOLD, 'left', '900');
  drawText(ctx, `Day ${world.day} of ${CAMPAIGN_DAYS}`, x + w - 16, y + 22, 15, DIM, 'right', '700');

  drawText(ctx, 'FISH', x + 16, y + 48, 12, DIM, 'left', '800');
  drawText(ctx, 'MKT', x + w - 172, y + 48, 12, DIM, 'right', '800');
  drawText(ctx, 'KG', x + w - 140, y + 48, 12, DIM, 'right', '800');
  drawText(ctx, 'FRESH', x + w - 92, y + 48, 12, DIM, 'right', '800');
  drawText(ctx, 'VALUE', x + w - 16, y + 48, 12, DIM, 'right', '800');

  const rows = dayLedgerRows(world);
  if (rows.length === 0) {
    drawText(ctx, 'nothing caught yet today', x + 16, y + 76, 15, DIM, 'left', '600');
  }
  rows.slice(0, 7).forEach((row, i) => {
    const ry = y + 72 + i * 28;
    const species = speciesById.get(row.speciesId);
    drawSpeciesFish(ctx, species, x + 36, ry, 0.52, 1, 1.4, row.sold ? 0.45 : 1);
    drawText(ctx, species.name + (row.clean ? ' ✦' : ''), x + 62, ry, 13.5, row.sold ? DIM : INK, 'left', '700');
    const drift = marketText(world, row.speciesId);
    drawText(ctx, drift, x + w - 172, ry, 12.5, drift.startsWith('+') ? GREEN : drift.startsWith('−') ? RED : DIM, 'right', '700');
    drawText(ctx, row.kg.toFixed(1), x + w - 140, ry, 14, INK, 'right', '600');
    const freshPct = Math.round(row.fresh * 100);
    drawText(ctx, `${freshPct}%`, x + w - 92, ry, 14, row.fresh > 0.65 ? GREEN : '#ff9a5c', 'right', '700');
    drawText(ctx, row.sold ? `SOLD ${row.value + row.bonus}c` : `${row.value}c`, x + w - 16, ry, 14, row.sold ? DIM : GOLD, 'right', '800');
  });

  const totalsY = y + h - 140;
  drawText(ctx, `Sold today`, x + 16, totalsY, 16, INK, 'left', '600');
  drawText(ctx, `+${soldTodayTotal(world)}c`, x + w - 16, totalsY, 17, GOLD, 'right', '800');
  drawText(ctx, `Order bonuses`, x + 16, totalsY + 23, 16, INK, 'left', '600');
  drawText(ctx, `+${orderBonusToday(world)}c`, x + w - 16, totalsY + 23, 17, GREEN, 'right', '800');
  drawText(ctx, `In hold now`, x + 16, totalsY + 46, 16, INK, 'left', '600');
  drawText(ctx, `${holdValue(world)}c`, x + w - 16, totalsY + 46, 17, INK, 'right', '800');
  drawText(ctx, `Spoilage loss`, x + 16, totalsY + 69, 16, INK, 'left', '600');
  drawText(ctx, `−${spoilageLossToday(world)}c`, x + w - 16, totalsY + 69, 17, RED, 'right', '800');

  const license = licenseProgress(world);
  drawText(ctx, `LICENSE ${license.held}/${license.price}`, x + 16, totalsY + 94, 14, GOLD, 'left', '800');
  drawBar(ctx, x + 16, totalsY + 105, w - 32, 10, license.frac, GOLD);
  drawText(ctx, `${seasonDaysLeft(world)} days left after today · season earned ${world.totalEarned}c`, x + 16, totalsY + 127, 13, DIM, 'left', '600');
}

// The ledger book (L): closed days and the 12-species collection, each
// found species drawn as itself.
export function drawLedgerBook(ctx, world) {
  const x = 290;
  const y = 56;
  const w = 700;
  const h = 398;
  drawPanel(ctx, x, y, w, h);
  drawText(ctx, 'THE TIDE LEDGER', x + 20, y + 24, 22, GOLD, 'left', '900');
  drawText(ctx, `season earned ${world.totalEarned} coins`, x + w - 20, y + 24, 15, DIM, 'right', '700');

  drawText(ctx, 'DAYS CLOSED', x + 20, y + 56, 14, INK, 'left', '800');
  if (world.ledger.length === 0) drawText(ctx, 'no days closed yet — sell at the shop, then head home (H)', x + 20, y + 80, 14, DIM, 'left', '600');
  world.ledger.forEach((entry, i) => {
    const ry = y + 80 + i * 24;
    drawText(ctx, `Day ${entry.day}`, x + 20, ry, 14, INK, 'left', '700');
    drawText(ctx, `${entry.catches} caught`, x + 110, ry, 14, DIM, 'left', '600');
    drawText(ctx, `+${entry.earned}c`, x + 230, ry, 14, GOLD, 'left', '800');
    if (entry.spoilage > 0) drawText(ctx, `spoilage −${entry.spoilage}c`, x + 310, ry, 13, RED, 'left', '600');
    if (entry.scraps > 0) drawText(ctx, `(incl. ${entry.scraps}c scraps)`, x + 450, ry, 12.5, DIM, 'left', '600');
  });

  const found = SPECIES.filter((s) => world.collection[s.id].count > 0).length;
  drawText(ctx, `SPECIES COLLECTION — ${found}/12 FOUND`, x + 20, y + 252, 14, INK, 'left', '800');
  SPECIES.forEach((species, i) => {
    const cx = x + 20 + (i % 4) * 168;
    const cy = y + 276 + Math.floor(i / 4) * 42;
    const rec = world.collection[species.id];
    const isFound = rec.count > 0;
    drawSpeciesFish(ctx, species, cx + 32, cy + 8, 0.66, 1, 1.2, isFound ? 1 : 0.2);
    drawText(ctx, isFound ? species.name : '???', cx + 66, cy + 2, 13, isFound ? INK : DIM, 'left', '700');
    drawText(ctx, isFound ? `×${rec.count} · best ${rec.bestKg.toFixed(1)}kg` : ZONES[species.zone].name, cx + 66, cy + 18, 11.5, DIM, 'left', '600');
  });
  drawText(ctx, 'L closes the ledger', x + w - 20, y + h - 16, 13, DIM, 'right', '600');
  addRegion(world, 'ledger-close', x + w - 150, y + h - 30, 140, 24, () => ({ type: 'log' }));
}
