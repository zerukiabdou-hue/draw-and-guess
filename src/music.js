// A small original tune generated in the browser, so there is no audio file to download.
const BEAT = 0.3;
const CHORDS = [[261.63, 329.63, 392], [220, 261.63, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66]]; // C Am F G
const MELODY = [2, 1, 0, 1, 2, 2, 1, -1, 0, 1, 2, 1, 0, -1, 1, -1]; // note of the chord, -1 = rest
let ctx, out, timer, step = 0, next = 0, wanted = false;

function note(freq, at, length, volume, type) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(volume, at + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  o.connect(g).connect(out); o.start(at); o.stop(at + length + 0.05);
}
function schedule() {
  while (next < ctx.currentTime + 0.5) {
    const beat = step % 8, chord = CHORDS[Math.floor(step / 8) % 4];
    if (beat % 4 === 0) note(chord[0] / 2, next, BEAT * 3.5, 0.5, 'sine'); // bass
    if (beat % 2 === 1) for (const f of chord) note(f, next, BEAT * 0.8, 0.1, 'triangle'); // soft chords
    const m = MELODY[step % MELODY.length];
    if (m >= 0) note(chord[m] * 2, next, BEAT * 1.4, 0.22, 'triangle');
    step++; next += BEAT;
  }
}
function apply() {
  try {
    if (!wanted || document.hidden) { clearInterval(timer); timer = null; ctx?.suspend(); return; }
    if (!ctx) { ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = 0.12; out.connect(ctx.destination); }
    ctx.resume();
    if (!timer) { next = ctx.currentTime + 0.1; schedule(); timer = setInterval(schedule, 150); }
  } catch { /* music is optional */ }
}
export function setMusic(on) {
  wanted = on;
  if (ctx || navigator.userActivation?.hasBeenActive) apply();
}
// browsers only allow sound after the first tap or key press
for (const event of ['pointerdown', 'keydown']) addEventListener(event, () => { if (wanted && !timer) apply(); });
document.addEventListener('visibilitychange', () => { if (ctx) apply(); });
