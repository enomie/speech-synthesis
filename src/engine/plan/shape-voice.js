// Shapes finished frames as a whole: vocal effort, and how a phrase starts and ends. Pure code.
import { FRAME_SECONDS, CLEAR_FORMANTS } from '../synth/frames.js';
import { EFFORT, ONSET, RELEASE } from './constants.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** effort -1 (relaxed) .. 1 (pressed): pitch, brightness, breath. */
export function applyEffort(frames, effort) {
  const e = clamp(effort, -1, 1);
  if (!e) return;
  const pressed = Math.max(0, e), relaxed = Math.max(0, -e);
  for (let j = 0; j < frames.count; j++) {
    frames.f0[j] *= 1 + EFFORT.pitch * e;
    frames.effort[j] = clamp(frames.effort[j] + e, 0, 1); // sharper pulse and stronger highs
    frames.ah[j] += frames.av[j] * EFFORT.softBreath * relaxed;
    frames.rough[j] += EFFORT.strain * pressed;
    for (let n = 1; n < CLEAR_FORMANTS; n++) frames.clearGain[n][j] *= 1 + EFFORT.highs * e;
  }
}

/** First and last voiced frame of [from, to] (seconds), or null. */
function voicedRange(frames, from, to) {
  let first = -1, last = -1;
  for (let j = Math.max(0, Math.floor(from / FRAME_SECONDS)); j < Math.min(frames.count, Math.ceil(to / FRAME_SECONDS) + 1); j++) {
    if (frames.av[j] <= 0.001) continue;
    if (first < 0) first = j;
    last = j;
  }
  return first < 0 ? null : [first, last];
}

/**
 * spans: [from, to] seconds of every phrase (between pauses). onset -1 (soft, breathy) .. 1 (hard); release 0..1 (the voice sinks and runs out into breath).
 */
export function shapeEdges(frames, spans, { onset = 0, release = 0 }) {
  if (!onset && !release) return;
  for (const [from, to] of spans) {
    const range = voicedRange(frames, from, to);
    if (!range) continue;
    const [first, last] = range, length = last - first + 1;
    let loudest = 0;
    for (let j = first; j <= last; j++) loudest = Math.max(loudest, frames.av[j]);
    const attack = Math.min(length >> 1, Math.round((onset < 0 ? ONSET.softSeconds * -onset : ONSET.hardSeconds) / FRAME_SECONDS));
    for (let k = 0; onset && k < attack; k++) {
      const j = first + k, fade = 1 - k / attack; // 1 at the very start, 0 where the sound is its normal self
      if (onset < 0) {
        frames.av[j] *= 1 - fade * -onset;
        frames.ah[j] += loudest * ONSET.breath * -onset * fade;
      } else {
        frames.av[j] += Math.max(0, loudest * (1 + ONSET.punch * fade) - frames.av[j]) * onset * fade;
        frames.f0[j] *= 1 + ONSET.pitch * onset * fade;
        frames.effort[j] = clamp(frames.effort[j] + onset * fade, 0, 1);
      }
    }
    const tail = Math.min(length >> 1, Math.round(RELEASE.seconds / FRAME_SECONDS));
    for (let k = 0; release && k < tail; k++) {
      const j = last - k, fade = 1 - k / tail; // 1 at the very end
      frames.f0[j] *= 1 - RELEASE.pitch * release * fade;
      frames.av[j] *= 1 - RELEASE.voice * release * fade;
      frames.ah[j] += loudest * RELEASE.breath * release * fade;
    }
  }
}
