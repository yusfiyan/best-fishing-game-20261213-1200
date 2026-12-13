// Tide Ledger — the 4 tide windows. Each species bites only inside its own
// windows, so the clock is a real choice, not decoration: dawn wakes the
// deep fish, high water feeds the reef, falling light moves the big ones.
// Weather (weather.js) turns over on the same four phases.

export const TIDES = [
  { id: 'dawn', name: 'Dawn Slack', from: 360, to: 540, note: 'calm water, deep fish rise' },
  { id: 'rising', name: 'Rising Tide', from: 540, to: 720, note: 'baitfish push inshore' },
  { id: 'high', name: 'High Water', from: 720, to: 900, note: 'reef fish feed hard' },
  { id: 'falling', name: 'Falling Tide', from: 900, to: 1080, note: 'last light, big fish move' },
];

export function tideAt(minute) {
  for (const tide of TIDES) if (minute >= tide.from && minute < tide.to) return tide;
  return TIDES[TIDES.length - 1];
}

export function tideIndexAt(minute) {
  const index = TIDES.findIndex((tide) => minute >= tide.from && minute < tide.to);
  return index === -1 ? TIDES.length - 1 : index;
}

export function nextTideAfter(minute) {
  const index = tideIndexAt(minute);
  return index + 1 < TIDES.length ? TIDES[index + 1] : null;
}

export function minutesToNextTide(minute) {
  const tide = tideAt(minute);
  return Math.max(0, Math.round(tide.to - minute));
}

export function tideWindowText(tide) {
  const from = String(Math.floor(tide.from / 60)).padStart(2, '0');
  const to = String(Math.floor(tide.to / 60)).padStart(2, '0');
  return `${from}-${to}`;
}
