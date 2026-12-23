// The shapes of the voice source: glottal pulse and the anti-aliasing step of the saw.
export const PULSE = { open: 0.4, close: 0.16 }; // glottal pulse: opening and closing share of the period
/** Derivative of the glottal flow at phase 0..1 of a period, scaled so the closing peak is 1. */
export function glottalPulse(phase) {
  const { open, close } = PULSE;
  if (phase < open) return (close / open) * Math.sin(Math.PI * phase / open);
  if (phase < open + close) return -Math.sin(Math.PI * (phase - open) / (2 * close));
  return 0;
}

/** Smooths the jump of a saw (polyBLEP), which would otherwise alias. */
export function sawStep(t, dt) {
  if (t < dt) { const x = t / dt; return x + x - x * x - 1; }
  if (t > 1 - dt) { const x = (t - 1) / dt; return x * x + x + x + 1; }
  return 0;
}
