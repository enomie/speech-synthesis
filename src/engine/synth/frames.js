// The parameter frames: what the planner writes and the synth reads.
export const FRAME_SECONDS = 0.005;
/** Filter kinds of the frication noise (stored per frame). */
export const FILTER_TYPES = { none: 0, highpass: 1, lowpass: 2, bandpass: 3 };
/** Resonances of the clear voice. */
export const CLEAR_FORMANTS = 5;

/** All parameters of the voice over time, one value per frame (FRAME_SECONDS apart). */
export function createFrames(count) {
  const array = () => new Float32Array(count);
  return {
    count, f0: array(), av: array(), ah: array(), af: array(), f1: array(), f2: array(), f3: array(), gain3: array().fill(1), damping: array().fill(1),
    clearFreq: Array.from({ length: CLEAR_FORMANTS }, array), clearGain: Array.from({ length: CLEAR_FORMANTS }, array), clearWidth: Array.from({ length: CLEAR_FORMANTS }, array), // the clear voice: formants side by side
    nasalMix: array(), nasalZero: array().fill(1000), nasalPole: array().fill(270), // nasal side branch: how much of it is in the path, and where its zero and pole sit (Hz)
    vibrato: array(), effort: array(), rough: array(), croak: array(), grain: array(), filterFreq: array(), filterQ: array(), filterType: new Uint8Array(count),
    filter2Freq: array(), filter2Q: array(), filter2Type: new Uint8Array(count), // optional second stage of the frication filter (sibilants: a highpass and a lowpass)
    events: [], // bursts: short noise clicks that need finer timing than a frame
  };
}

/** A burst event: noise through one filter that starts at `time` (s) and dies away with time constant `decay` (s) from `level`. */
export function createBurst(time, decay, level, type, freq, q) {
  return { time, decay, level, type: FILTER_TYPES[type], freq, q };
}
