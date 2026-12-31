// Rifle sounds made in code, no audio files.
let ctx, noise;

// Browsers only allow sound after a tap, click or key press
export function wakeSound() {
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    if (!noise) {
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
  } catch { ctx = null; }
}

function burst(at, type, freq, end, volume, length) {
  const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
  src.buffer = noise;
  filter.type = type;
  filter.frequency.setValueAtTime(freq, at);
  filter.frequency.exponentialRampToValueAtTime(end, at + length);
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(.001, at + length);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(at); src.stop(at + length);
}

export function gunshot() {
  if (!ctx || !noise) return;
  const t = ctx.currentTime;
  burst(t, 'lowpass', 7000, 300, .55, .22);        // crack
  for (const [wait, v] of [[.05, .2], [.11, .13], [.2, .08]]) burst(t + wait, 'lowpass', 1600, 160, v, .6); // room echo
  const o = ctx.createOscillator(), g = ctx.createGain(); // thump
  o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(38, t + .2);
  g.gain.setValueAtTime(.6, t); g.gain.exponentialRampToValueAtTime(.001, t + .28);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + .3);
}

export function doorRumble(length) {
  if (!ctx || !noise) return;
  const t = ctx.currentTime;
  for (let i = 0; i < length / .11; i++) burst(t + i * .11, 'bandpass', 420 + (i % 3) * 90, 260, .22, .1); // slats rattling up
  burst(t + length, 'lowpass', 900, 120, .5, .25);
}

export function boltClick(after) {
  if (!ctx || !noise) return;
  const t = ctx.currentTime + after;
  for (const [wait, f] of [[0, 2600], [.09, 1900], [.36, 2100], [.45, 3000]]) burst(t + wait, 'bandpass', f, f * .8, .25, .045);
}
