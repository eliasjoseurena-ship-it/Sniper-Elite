// Rifle sounds made in code, no audio files.
let ctx, noise, master, volume = 1;

// Browsers only allow sound after a tap, click or key press
export function wakeSound() {
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (!master) { master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination); }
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
  src.connect(filter).connect(gain).connect(master);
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
  o.connect(g).connect(master); o.start(t); o.stop(t + .3);
}

export function doorRumble(length) {
  if (!ctx || !noise) return;
  const t = ctx.currentTime;
  for (let i = 0; i < length / .11; i++) burst(t + i * .11, 'bandpass', 420 + (i % 3) * 90, 260, .22, .1); // slats rattling up
  burst(t + length, 'lowpass', 900, 120, .5, .25);
}

// Bears: a rough, fluttering low note plus breath. volume 0 to 1, by distance
export function bearVoice(kind, volume) {
  if (!ctx || !noise) return;
  const t = ctx.currentTime;
  const [pitch, end, length, loud, air] = { huff: [70, 55, .35, .12, .5], growl: [62, 48, 1.5, .4, .25], roar: [120, 58, 1.3, .6, .45], moan: [95, 40, 1.6, .4, .2] }[kind];
  burst(t, 'bandpass', 520, 260, air * volume, length);
  if (kind === 'huff') burst(t + .45, 'bandpass', 480, 260, air * volume * .8, .3);
  const voice = ctx.createOscillator(), rasp = ctx.createOscillator(), depth = ctx.createGain(), body = ctx.createGain(), tone = ctx.createBiquadFilter();
  voice.type = 'sawtooth';
  voice.frequency.setValueAtTime(pitch * .8, t); voice.frequency.linearRampToValueAtTime(pitch, t + length * .2); voice.frequency.exponentialRampToValueAtTime(end, t + length);
  rasp.frequency.value = 27; depth.gain.value = 22; rasp.connect(depth).connect(voice.frequency);
  tone.type = 'lowpass'; tone.frequency.setValueAtTime(420, t); tone.frequency.linearRampToValueAtTime(kind === 'roar' ? 1100 : 600, t + length * .25); tone.frequency.linearRampToValueAtTime(260, t + length);
  body.gain.setValueAtTime(.001, t); body.gain.exponentialRampToValueAtTime(loud * volume, t + length * .15); body.gain.exponentialRampToValueAtTime(.001, t + length);
  voice.connect(tone).connect(body).connect(master);
  voice.start(t); rasp.start(t); voice.stop(t + length); rasp.stop(t + length);
}

export function boltClick(after) {
  if (!ctx || !noise) return;
  const t = ctx.currentTime + after;
  for (const [wait, f] of [[0, 2600], [.09, 1900], [.36, 2100], [.45, 3000]]) burst(t + wait, 'bandpass', f, f * .8, .25, .045);
}

// 0 to 1, for everything
export function setVolume(v) {
  volume = v * v; // so the slider feels even
  if (master) master.gain.value = volume;
}
