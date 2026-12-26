// Three original tunes generated in the browser, so there are no audio files to download.
export const TRACKS = ['calm', 'jazz', 'rock'];
const hz = midi => 440 * 2 ** ((midi - 69) / 12);
let ctx, out, drive, noiseBuffer, timer, step = 0, next = 0, track = 'calm', wanted = false;

function tone(midi, at, length, volume, type = 'triangle', dest = out, attack = 0.02) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = hz(midi);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(volume, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  o.connect(g).connect(dest); o.start(at); o.stop(at + length + 0.05);
}
// filtered noise: cymbals, hi-hat and snare
function noise(at, length, volume, cutoff, type = 'highpass') {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuffer; f.type = type; f.frequency.value = cutoff;
  g.gain.setValueAtTime(volume, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  s.connect(f).connect(g).connect(out); s.start(at); s.stop(at + length + 0.02);
}
function kick(at, volume) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(140, at); o.frequency.exponentialRampToValueAtTime(45, at + 0.12);
  g.gain.setValueAtTime(volume, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
  o.connect(g).connect(out); o.start(at); o.stop(at + 0.2);
}

// every tune advances in eighth notes, eight to a bar; play() returns how long this one lasts
const SONGS = {
  calm(i, at) {
    const chord = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]][Math.floor(i / 8) % 4];
    const beat = i % 8, m = [2, 1, 0, 1, 2, 2, 1, -1, 0, 1, 2, 1, 0, -1, 1, -1][i % 16];
    if (beat % 4 === 0) tone(chord[0] - 12, at, 1.05, 0.5, 'sine');
    if (beat % 2 === 1) for (const n of chord) tone(n, at, 0.24, 0.1);
    if (m >= 0) tone(chord[m] + 12, at, 0.42, 0.22);
    return 0.3;
  },
  // swing: walking bass, soft piano chords, ride cymbal (Dm7 G7 Cmaj7 A7)
  jazz(i, at) {
    const bar = Math.floor(i / 8) % 4, beat = i % 8;
    const chord = [[53, 57, 60, 64], [53, 57, 59, 64], [52, 55, 59, 62], [55, 58, 61, 64]][bar];
    const walk = [[38, 41, 45, 44], [43, 41, 38, 35], [36, 40, 43, 46], [45, 43, 40, 37]][bar];
    if (beat % 2 === 0) { tone(walk[beat / 2], at, 0.5, 0.55, 'sine'); tone(walk[beat / 2] + 12, at, 0.25, 0.08); }
    if (beat % 2 === 0 || beat === 3 || beat === 7) noise(at, 0.16, beat % 4 === 2 ? 0.11 : 0.06, 7000);
    if (beat === 3 || (beat === 0 && bar % 2 === 0)) for (const n of chord) tone(n, at, 0.55, 0.09);
    const lead = [74, 0, 77, 76, 0, 72, 0, 0, 71, 0, 0, 74, 77, 0, 0, 0, 76, 0, 79, 0, 0, 76, 74, 0, 73, 0, 0, 76, 0, 0, 0, 0][i % 32];
    if (lead) tone(lead, at, 0.45, 0.13, 'triangle', out, 0.05);
    return beat % 2 === 0 ? 0.3 : 0.18; // the swing feel
  },
  // rock: distorted power chords over a straight drum beat (E G A D)
  rock(i, at) {
    const bar = Math.floor(i / 8) % 4, beat = i % 8, root = [40, 43, 45, 38][bar];
    if (beat === 0 || beat === 4 || beat === 5) kick(at, 0.9);
    if (beat === 2 || beat === 6) { noise(at, 0.17, 0.4, 1800, 'bandpass'); tone(52, at, 0.09, 0.2); }
    noise(at, 0.04, 0.07, 8000);
    if (beat !== 3) for (const n of [root, root + 7, root + 12]) tone(n, at, beat === 0 ? 0.4 : 0.15, 0.09, 'sawtooth', drive, 0.01);
    tone(root - 12, at, 0.18, 0.3, 'sine');
    const lead = [0, 0, 0, 0, 64, 0, 67, 0, 71, 0, 69, 67, 0, 0, 64, 0][i % 16];
    if (lead && Math.floor(i / 32) % 2 === 1) tone(lead, at, 0.3, 0.06, 'square');
    return 0.22;
  }
};

function setup() {
  ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = 0.12; out.connect(ctx.destination);
  noiseBuffer = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  // guitar distortion
  drive = ctx.createWaveShaper();
  drive.curve = Float32Array.from({ length: 1024 }, (_, i) => Math.tanh((i / 512 - 1) * 6));
  const soften = ctx.createBiquadFilter(), level = ctx.createGain();
  soften.type = 'lowpass'; soften.frequency.value = 2600; level.gain.value = 0.35;
  drive.connect(soften).connect(level).connect(out);
}
function schedule() {
  while (next < ctx.currentTime + 0.5) next += SONGS[track](step++, next);
}
function stop() { clearInterval(timer); timer = null; }
function apply() {
  try {
    if (!wanted || document.hidden) { stop(); ctx?.suspend(); return; }
    if (!ctx) setup();
    ctx.resume();
    if (!timer) { next = ctx.currentTime + 0.1; schedule(); timer = setInterval(schedule, 150); }
  } catch { /* music is optional */ }
}
export function setMusic(on, name) {
  if (name !== track && SONGS[name]) {
    track = name; step = 0;
    // drop what was already queued for the previous tune
    if (ctx) { stop(); ctx.close(); ctx = null; }
  }
  wanted = on;
  if (ctx || navigator.userActivation?.hasBeenActive) apply();
}
// browsers only allow sound after the first tap or key press
for (const event of ['pointerdown', 'keydown']) addEventListener(event, () => { if (wanted && !timer) apply(); });
document.addEventListener('visibilitychange', () => { if (ctx) apply(); });
