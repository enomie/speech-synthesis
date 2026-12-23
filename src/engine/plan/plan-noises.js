// The noises a mouth can make (signs in text/symbols.js), written into the frames.
import { createBurst } from '../synth/frames.js';
import { STOP_PLACE, BURST_LEVEL } from './constants.js';

const FLUTTER_PERIOD = 0.04; // seconds per flap of the lips

const NOISE_PLANS = {
  '*'(p, s, d, { frames, vs }) { // click: one sharp release
    frames.events.push(createBurst(s + d * 0.3, STOP_PLACE.tip.decay, vs.intensity * p.intensity * BURST_LEVEL * 14, 'bandpass', 1500, 3));
  },
  '%'(p, s, d, { frames, track, vs }) { // lip flutter: the lips flap open and shut, the voice buzzes behind them
    const level = vs.intensity * p.intensity;
    track.av.add(s, 0);
    for (let t = s; t < s + d - FLUTTER_PERIOD; t += FLUTTER_PERIOD) {
      frames.events.push(createBurst(t, STOP_PLACE.lips.decay * 2, level * BURST_LEVEL * 5, 'bandpass', STOP_PLACE.lips.freq, STOP_PLACE.lips.q));
      track.av.add(t + FLUTTER_PERIOD * 0.3, level * 0.9); track.av.add(t + FLUTTER_PERIOD * 0.8, level * 0.05);
    }
    track.av.add(s + d, 0);
  },
  '&'(p, s, d, { track, vs }) { // breath in: swells and stops short
    track.ah.add(s, 0); track.ah.add(s + d * 0.8, vs.intensity * p.intensity * 3); track.ah.add(s + d, 0);
  },
};

export function planNoise(p, start, duration, context) { NOISE_PLANS[p.symbol](p, start, duration, context); }
