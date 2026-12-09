/** Suono breve (WebAudio, nessun file). Più toni: `times` ripetizioni a 250 ms. */
export function beep(freq = 880, durationSec = 0.18, times = 2): void {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    for (let i = 0; i < times; i++) {
      const at = i * 0.25;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.2, ctx.currentTime + at);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + at + durationSec);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + at);
      o.stop(ctx.currentTime + at + durationSec + 0.02);
    }
    setTimeout(() => void ctx.close(), 300 + times * 250);
  } catch { /* audio non disponibile */ }
}

export function vibrate(pattern: number | number[]): void {
  try { navigator.vibrate?.(pattern); } catch { /* */ }
}
