// The shapes of the voice source: the glottal pulse.
export const PULSE = { open: 0.4, close: 0.16 }; // glottal pulse: opening and closing share of the period
/** Derivative of the glottal flow at phase 0..1 of a period, scaled so the closing peak is 1. */
export function glottalPulse(phase) {
  const { open, close } = PULSE;
  if (phase < open) return (close / open) * Math.sin(Math.PI * phase / open);
  if (phase < open + close) return -Math.sin(Math.PI * (phase - open) / (2 * close));
  return 0;
}
