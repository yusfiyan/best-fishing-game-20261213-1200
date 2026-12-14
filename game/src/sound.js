// Tide Ledger — tiny WebAudio synth. No audio files: every sound is a few
// oscillators and filtered noise, made on the first user gesture.

let ctx = null;
let master = null;
let reelNodes = null;

export function initSound() {
  if (ctx) return;
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  ctx = new AudioCtor();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
}

function tone(freq, dur, type = 'sine', gain = 0.2, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g);
  g.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, gain = 0.15, freq = 1200, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter);
  filter.connect(g);
  g.connect(master);
  src.start(t0);
}

export function playCast() {
  noise(0.25, 0.1, 900);
  tone(320, 0.18, 'sine', 0.06, 140);
}

export function playSplash(big = false) {
  noise(big ? 0.35 : 0.18, big ? 0.22 : 0.12, 700);
}

export function playBite() {
  tone(880, 0.09, 'square', 0.12);
  tone(1320, 0.12, 'square', 0.1, null, 0.07);
  playSplash(false);
}

export function playHook() {
  tone(220, 0.16, 'sawtooth', 0.14, 440);
  playSplash(true);
}

export function playCatch() {
  [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.16, null, i * 0.07));
  playSplash(true);
}

export function playSnap() {
  noise(0.08, 0.3, 2600);
  tone(180, 0.3, 'sawtooth', 0.16, 60, 0.03);
}

export function playEscape() {
  tone(520, 0.25, 'sine', 0.12, 210);
}

export function playCoin() {
  tone(1568, 0.09, 'square', 0.1);
  tone(2093, 0.14, 'square', 0.09, null, 0.06);
}

export function playBuy() {
  tone(784, 0.1, 'triangle', 0.14);
  tone(1047, 0.14, 'triangle', 0.12, null, 0.07);
}

export function playDayEnd() {
  [392, 523, 659].forEach((f, i) => tone(f, 0.3, 'triangle', 0.12, null, i * 0.12));
}

// A bright two-note chime for a PERFECT STRIKE.
export function playPerfect() {
  tone(1319, 0.1, 'triangle', 0.16);
  tone(1976, 0.18, 'triangle', 0.14, null, 0.07);
}

// A soft ratchet while the player reels; pitch rises with tension.
export function setReel(active, tension = 0) {
  if (!ctx) return;
  if (active && !reelNodes) {
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = 24;
    const g = ctx.createGain();
    g.gain.value = 0.05;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.04;
    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    osc.connect(g);
    g.connect(master);
    osc.start();
    lfo.start();
    reelNodes = { osc, g, lfo };
  }
  if (reelNodes) {
    reelNodes.osc.frequency.value = 22 + tension * 0.25;
    if (!active) {
      const nodes = reelNodes;
      reelNodes = null;
      nodes.g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.08);
      setTimeout(() => {
        try { nodes.osc.stop(); nodes.lfo.stop(); } catch { /* already stopped */ }
      }, 120);
    }
  }
}
