// A parameter over time.
import { FRAME_SECONDS } from '../synth/frames.js';

/** A parameter over time: keys are added in any order, `fill` reads them out linearly at the frame times. */
export function createTrack(before) {
  const keys = [];
  return {
    add(time, value) { keys.push([time, value, keys.length]); },
    fill(array) {
      if (!keys.length) { array.fill(before === undefined ? 0 : before); return; }
      keys.sort((a, b) => a[0] - b[0] || a[2] - b[2]);
      let n = 0;
      for (let j = 0; j < array.length; j++) {
        const t = j * FRAME_SECONDS;
        while (n + 1 < keys.length && keys[n + 1][0] <= t) n++;
        const a = keys[n], b = keys[n + 1];
        if (t <= a[0]) array[j] = n === 0 && before !== undefined ? before : a[1];
        else if (!b) array[j] = a[1];
        else array[j] = a[1] + (b[1] - a[1]) * Math.min(1, (t - a[0]) / Math.max(1e-6, b[0] - a[0]));
      }
    },
  };
}
