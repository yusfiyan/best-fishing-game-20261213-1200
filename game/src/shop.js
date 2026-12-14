// Tide Ledger — the harbor shop: where the day turns into coins and coins
// turn into reach. Eight rows on the counter: the next rod, line and
// cooler up their ladders, the harbor lantern, three bait packs, and the
// 600-coin Harbor License that wins the season. Selling empties the hold
// at its current freshness and writes each fish into the day ledger with
// the spoilage it carried, so selling early visibly beats selling late.

import { BAITS, COOLERS, EV_BUY, EV_COIN, LANTERN, LICENSE_PRICE, LINES, RODS } from './config.js';
import { freshnessOf, fullValueOf, holdValue, valueOf } from './ledger.js';
import { fillOrder, orderProgressText, orderText } from './orders.js';
import { DIM, GOLD, INK, addRegion, drawPanel, drawText } from './ui.js';

// The 8 counter rows in display (and number-key) order.
export function shopRows(world) {
  const rows = [];
  const ladders = [
    ['rod', RODS], ['line', LINES], ['cooler', COOLERS],
  ];
  for (const [kind, ladder] of ladders) {
    const cur = world.gear[kind];
    const next = ladder[cur + 1];
    rows.push({
      label: next ? `${next.name} — ${next.blurb}` : `${ladder[cur].name} (best owned)`,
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
    label: 'HARBOR LICENSE — win the season',
    price: LICENSE_PRICE,
    action: { type: 'buy', kind: 'license', index: 0 },
  });
  return rows;
}

// Sell the whole hold at current freshness. Each fish is recorded in the
// day ledger with the spoilage loss it carried; a fish that fills an open
// harbor order earns its 60% bonus on top. Returns the message to show.
export function sellHold(world) {
  if (world.hold.length === 0) return 'The hold is empty — nothing to sell.';
  let total = 0;
  let bonusTotal = 0;
  for (const fish of world.hold) {
    const value = valueOf(world, fish);
    const bonus = fillOrder(world, fish, value);
    total += value + bonus;
    bonusTotal += bonus;
    world.daySales.push({
      speciesId: fish.speciesId,
      kg: fish.kg,
      fresh: freshnessOf(world, fish),
      value,
      bonus,
      clean: !!fish.clean,
      loss: fullValueOf(world, fish) - value,
    });
  }
  const count = world.hold.length;
  world.coins += total;
  world.totalEarned += total;
  world.dayEarned += total;
  world.hold = [];
  world.events |= EV_COIN;
  return bonusTotal > 0
    ? `Sold ${count} fish for ${total} coins — ${bonusTotal}c of it harbor-order bonus.`
    : `Sold ${count} fish for ${total} coins. The ledger smiles.`;
}

// Buy one counter row. Returns the message to show; a license purchase
// ends the season in victory.
export function buyItem(world, kind, index) {
  if (kind === 'bait') {
    const bait = BAITS[index];
    if (world.coins < bait.price) return `Not enough coins for ${bait.name}.`;
    world.coins -= bait.price;
    world.baitStock[bait.id] += bait.pack;
    world.events |= EV_BUY;
    return `Bought ${bait.pack} × ${bait.name}.`;
  }
  if (kind === 'lantern') {
    if (world.gear.lantern) return 'The lantern already hangs on the bow.';
    if (world.coins < LANTERN.price) return 'Not enough coins for the lantern.';
    world.coins -= LANTERN.price;
    world.gear.lantern = true;
    world.events |= EV_BUY;
    return 'Harbor Lantern lit — falling-tide fish come closer.';
  }
  if (kind === 'license') {
    if (world.coins < LICENSE_PRICE) return `The Harbor License costs ${LICENSE_PRICE} coins.`;
    world.coins -= LICENSE_PRICE;
    world.verdict = { won: true, day: world.day, earned: world.totalEarned };
    world.shopOpen = false;
    world.phase = 'verdict';
    world.events |= EV_COIN;
    return '';
  }
  const ladders = { rod: RODS, line: LINES, cooler: COOLERS };
  const ladder = ladders[kind];
  const current = world.gear[kind];
  if (index !== current + 1 || index >= ladder.length) return '';
  const item = ladder[index];
  if (world.coins < item.price) return `Not enough coins for the ${item.name}.`;
  world.coins -= item.price;
  world.gear[kind] = index;
  world.events |= EV_BUY;
  return `${item.name} fitted — ${item.blurb}.`;
}

// The shop panel: 8 gear rows with prices, the sell button priced at the
// hold's live value, and the head-home button that closes the day.
export function drawHarborShop(ctx, world, x, y, w, h) {
  drawPanel(ctx, x, y, w, h);
  drawText(ctx, 'HARBOR SHOP', x + 18, y + 24, 22, GOLD, 'left', '900');
  drawText(ctx, `${world.coins} coins`, x + w - 18, y + 24, 19, GOLD, 'right', '800');
  drawText(ctx, 'GEAR — keys 1-8 or click', x + 18, y + 52, 13, DIM, 'left', '800');
  const ordersLine = world.orders.map((o) => `${orderText(o)} (${orderProgressText(o)})`).join('  ·  ');
  drawText(ctx, `ORDERS +60%: ${ordersLine}`, x + w - 18, y + 52, 12.5, GOLD, 'right', '700');

  shopRows(world).forEach((row, i) => {
    const ry = y + 62 + i * 36;
    const afford = row.price !== null && world.coins >= row.price;
    ctx.fillStyle = afford ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)';
    ctx.beginPath();
    ctx.roundRect(x + 14, ry, w - 28, 33, 7);
    ctx.fill();
    drawText(ctx, `${i + 1}. ${row.label}`, x + 26, ry + 17, 16, afford ? INK : DIM, 'left', '700');
    if (row.price !== null) drawText(ctx, `${row.price}c`, x + w - 26, ry + 17, 17, afford ? GOLD : '#7d93a8', 'right', '800');
    if (row.action) addRegion(world, `buy-${i}`, x + 14, ry, w - 28, 33, () => row.action);
  });

  const btnY = y + h - 46;
  ctx.fillStyle = 'rgba(255,215,106,0.2)';
  ctx.beginPath();
  ctx.roundRect(x + 14, btnY, 320, 38, 8);
  ctx.fill();
  drawText(ctx, `SELL ALL (V) — ${holdValue(world)}c`, x + 174, btnY + 19, 16, GOLD, 'center', '800');
  addRegion(world, 'sell', x + 14, btnY, 320, 38, () => ({ type: 'sell' }));

  ctx.fillStyle = 'rgba(127,178,232,0.18)';
  ctx.beginPath();
  ctx.roundRect(x + 348, btnY, 300, 38, 8);
  ctx.fill();
  drawText(ctx, 'HEAD HOME — END DAY (H)', x + 498, btnY + 19, 15, INK, 'center', '800');
  addRegion(world, 'home', x + 348, btnY, 300, 38, () => ({ type: 'endday' }));

  drawText(ctx, 'S closes', x + w - 18, btnY + 19, 13, DIM, 'right', '600');
}
