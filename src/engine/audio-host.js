// Audio environment for the voice: context, master chain, voice bus, tiny voice reverb, noise buffer.
// The browser only allows audio after a user gesture: call host.init() from a click/touchend handler.
import { reverbMix } from './voice.js';

const MASTER_GAIN = 0.8;
const TAIL_SECONDS = [0.25, 0.45, 0.7];

function createNoiseBuffer(ctx, seconds) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function createImpulse(ctx, seconds, decay) {
  const length = Math.floor(ctx.sampleRate * seconds), buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
  }
  return buffer;
}

export function createAudioHost() {
  const host = { ctx: null, muted: false, master: null, bus: null, vrev: null, noise: null, tails: [], reverbPitch: 0 };

  host.init = function () {
    if (host.ctx) {
      if (host.ctx.state !== 'running') { const p = host.ctx.resume(); if (p && p.catch) p.catch(() => {}); }
      return;
    }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    const ctx = (host.ctx = new AC());
    host.master = ctx.createGain();
    host.master.gain.value = host.muted ? 0 : MASTER_GAIN;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.25;
    host.master.connect(comp); comp.connect(ctx.destination);
    host.bus = ctx.createGain(); host.bus.connect(host.master);
    // tiny voice reverb: three short tails, blended by pitch (see reverbMix)
    host.vrev = ctx.createGain();
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 300;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4000;
    host.vrev.connect(hp); hp.connect(lp);
    host.tails = TAIL_SECONDS.map((seconds) => {
      const conv = ctx.createConvolver(); conv.buffer = createImpulse(ctx, seconds, 3);
      const gain = ctx.createGain(); gain.gain.value = 0;
      lp.connect(conv); conv.connect(gain); gain.connect(host.master);
      return gain;
    });
    host.noise = createNoiseBuffer(ctx, 2);
    if (host.reverbPitch) host.voiceReverb(host.reverbPitch);
  };

  host.setMuted = function (muted) {
    host.muted = muted;
    if (host.master) host.master.gain.setTargetAtTime(muted ? 0 : MASTER_GAIN, host.ctx.currentTime, 0.03);
  };

  /** Blends the voice reverb tails for a voice of `pitch` Hz (lower = longer tail, a little more wet). */
  host.voiceReverb = function (pitch) {
    if (pitch) host.reverbPitch = pitch;
    if (!host.tails.length) return;
    const mix = reverbMix(host.reverbPitch);
    for (let i = 0; i < host.tails.length; i++) host.tails[i].gain.setTargetAtTime(mix[i], host.ctx.currentTime, 0.02);
  };

  return host;
}
