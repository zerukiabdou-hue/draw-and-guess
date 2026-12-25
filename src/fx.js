let ctx, muted = false;
export const setMuted = m => { muted = m; };
export function beep(notes) {
  if (muted) return;
  try {
    ctx ??= new AudioContext(); ctx.resume();
    notes.forEach((freq, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * 0.11;
      o.type = 'triangle'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.22);
    });
  } catch { /* sound is optional */ }
}
