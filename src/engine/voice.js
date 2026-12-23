// Grunt voice, the public API: text -> phones (text/) -> timing (prosody.js) -> parameter frames (plan/) -> samples (synth/) -> Web Audio.
// Ported from the Apokalypto phonetic grunt synth. No sample files.
// Usage: const voice = createVoice(host); voice.say('autsh!', 'female', 1, 1);
// `host` is the audio environment (see audio-host.js): { ctx, bus, vrev, muted, voiceReverb(pitch) }.
// Text -> phonemes (voice.phones) is pure and needs no audio context.
import * as D from './data/index.js';
import { parseText } from './text/parse-text.js';
import { scheduleSpeech } from './prosody.js';
import { planFrames } from './plan/plan-frames.js';
import { renderFrames } from './synth/render-frames.js';
import { createRenderCache } from './render-cache.js';
export { declination } from './prosody.js';

const VOICE_BUS_GAIN = 0.8; // voice level into the master chain; the renders are quiet, so this brings speech to a normal listening level

/** Gains of the three voice reverb tails (short, mid, long) for a voice of `pitch` Hz: high voice ~dry, deep voice a longer tail. */
export function reverbMix(pitch) {
  const t = Math.max(0, Math.min(1, (220 - pitch) / 120)), wet = 0.06 + 0.08 * t;
  const s = Math.max(0, 1 - 2 * t), l = Math.max(0, 2 * t - 1);
  return [wet * s, wet * (1 - s - l), wet * l];
}

/** Factor on all formants for a voice: a gender's vocal tract length, and with `size` (0..1) a deeper voice also has a longer tract (pitchScale < 1 lowers the formants). */
export function formantScale(tract, pitchScale, size) {
  const own = 1 + (tract - 1) * size, link = Math.pow(pitchScale > 0 ? pitchScale : 1, 0.5 * size);
  return Math.max(0.7, Math.min(1.4, own * link));
}

export function createVoice(A) {
  const V = { bus: null, cur: null, busyUntil: 0, lastPhrase: '' };
  /** Live knobs of the playground: 1 = default, 0 = off. */
  V.tuning = { melody: 1, vibrato: 1, jitter: 1, burst: 1, liquid: 1, nasal: 1, band: 1, glottal: 1, breath: 0, size: 1, hiss: 1, presence: 0, shout: 1, clear: 1, saw: 0, grain: 1, lean: 1, tempo: 1, roughness: 0, bodySize: 1, whisper: 0, wobble: 0, drift: 1, onset: 0, release: 0, effort: 0 };
  const BAND_LIMIT = 7000; // Hz: speech carries nothing above this (16 kHz telephone-wideband speech is enough); tuning.band = 0 switches the lowpass off
  const HIGH_BANDS = [[2800, 4, 1.35], [3600, 4, 1.35], [4800, 3, 1.1], [6200, 3, 0.7]]; // [Hz, Q, gain] parallel bands for the highs, scaled with the vocal tract; tuning.presence sets their level
  const JITTER = 0.004; // random pitch wobble of a living voice (relative)
  const MAX_PEAK = 0.95; // highest sample value of a rendered utterance
  const MIN_SPACING = 0.4; // seconds between the starts of two grunts: faster hits are ignored (the splat always speaks)
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const VOICES = D.VOICES;
  const INTENSITY_STEP = 0.1; // impacts are rounded to this, so their renders can be replayed from the cache
  const cache = createRenderCache();

  // ----------------------------------------------------------------- voices + phrases
  /** Pitch (Hz) and the three formants (Hz) a voice has on a vowel: the profile a host or a scream layer can tune to. */
  V.profile = function (gender, vowel) {
    const b = VOICES[gender === 'female' ? 'female' : 'male'], v = D.VOWEL_LIBRARY[vowel || 'a'];
    const k = 0.9 + b.brightness * 0.24 + v.brightness * 0.08;
    return { pitch: b.pitch, formants: v.formants.map((f) => f * k * b.tract) };
  };
  V.reverbMix = reverbMix;
  V.PHRASES = D.PHRASES;
  V.JUMP_GRUNTS = D.JUMP_GRUNTS;
  V.SPLAT_GRUNTS = D.SPLAT_GRUNTS;
  const lastPick = {};
  function pickFrom(list, key) {
    const pool = list.filter((t) => t !== lastPick[key]), t = pool[Math.floor(Math.random() * pool.length)];
    lastPick[key] = t; return t;
  }
  V.jump = function (gender, pitchScale) { return V.say(pickFrom(V.JUMP_GRUNTS, 'jump'), gender, 0.8, pitchScale); };
  V.splat = function (gender, pitchScale) { return V.say(pickFrom(V.SPLAT_GRUNTS, 'splat'), gender, 1.25, pitchScale, true); };

  // ----------------------------------------------------------------- text -> phonemes
  const parsed = new Map();
  /** phrases are a small fixed set: the phoneme list is built once per text and then read-only */
  V.phones = function (text) {
    let phones = parsed.get(text);
    if (!phones) parsed.set(text, (phones = parseText(text)));
    return phones;
  };

  // ----------------------------------------------------------------- audio
  function ensureBus() {
    if (V.bus && V.ctx === A.ctx) return V.bus;
    V.ctx = A.ctx; V.bus = A.ctx.createGain(); V.bus.gain.value = VOICE_BUS_GAIN; V.bus.connect(A.bus); V.bus.connect(A.vrev); // dry + a tiny voice reverb, no canyon echo
    return V.bus;
  }

  /**
   * Renders `text` to samples at `sampleRate`, with no audio context: the whole utterance in one go (also used for tests and WAV files).
   * Returns { samples, seconds, pitch, frames, phones, starts } or null if there is nothing to say. Pass a seeded `random` for repeatable output.
   */
  V.render = function (text, gender, intensity, pitchScale, sampleRate, random) {
    const phones = V.phones(text);
    if (!phones.length) return null;
    const base = VOICES[gender === 'female' ? 'female' : 'male'];
    const body = V.tuning.bodySize > 0 ? V.tuning.bodySize : 1; // a longer tract lowers all formants
    const vs = {
      pitch: base.pitch * (pitchScale || 1), breath: base.breath, brightness: base.brightness, intensity: base.intensity * (intensity || 1),
      formantScale: formantScale(base.tract, pitchScale || 1, V.tuning.size) / body,
      throat: base.throat, spread: base.spread, throatScale: formantScale(1, pitchScale || 1, V.tuning.size) / body, // the singing tables already have the size of their singer
    };
    const { phones: timed, starts, melody, seconds } = scheduleSpeech(phones, V.tuning.melody, V.tuning.tempo);
    const frames = planFrames({ phones: timed, starts, melody, vs, tuning: V.tuning, seconds: seconds + 0.12, intensity: intensity || 1 });
    const samples = renderFrames(frames, sampleRate, {
      softness: V.tuning.glottal, limit: V.tuning.band > 0 ? BAND_LIMIT : 0, jitter: JITTER * V.tuning.jitter, random: random || Math.random,
      bandwidths: D.FORMANT_BANDWIDTHS, upper: [3600 * vs.formantScale, 300],
      clear: V.tuning.clear, saw: V.tuning.saw, lean: V.tuning.lean * base.lean,
      roughness: V.tuning.roughness, drift: V.tuning.drift,
      presence: V.tuning.presence, higher: HIGH_BANDS.map(([freq, q, gain]) => [freq * vs.formantScale, q, gain]),
    });
    let peak = 0;
    for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
    if (peak > MAX_PEAK) for (let i = 0; i < samples.length; i++) samples[i] *= MAX_PEAK / peak; // never clip: a loud utterance is scaled down as a whole
    return { samples, seconds, pitch: vs.pitch, frames, phones: timed, starts };
  };

  /** Like render, but each combination of text, voice, sample rate and knobs is rendered only once. */
  V.renderCached = function (text, gender, intensity, pitchScale, sampleRate) {
    const key = JSON.stringify([text, gender, intensity || 1, pitchScale || 1, sampleRate, V.tuning]);
    return cache.get(key, () => V.render(text, gender, intensity, pitchScale, sampleRate));
  };

  /** Renders a set of texts ahead of time, one per task so the page stays responsive. Needs a started audio context. */
  V.preload = async function (texts, gender, intensity, pitchScale) {
    for (const text of texts) {
      if (!A.ctx) return;
      V.renderCached(text, gender, intensity, pitchScale, A.ctx.sampleRate);
      await new Promise((done) => setTimeout(done, 0));
    }
  };

  /** Speak `text` once. intensity ~0.5..1.3 scales loudness, pitchScale shifts the voice (heavier = lower). `force` (the splat) cuts in over a running phrase. Returns true if started. */
  V.say = function (text, gender, intensity, pitchScale, force) {
    const ctx = A.ctx;
    if (!ctx || ctx.state !== 'running' || A.muted) return false;
    if (!force && ctx.currentTime < V.busyUntil) return false; // rate limit; a grunt that passes cuts the running one
    const rendered = V.renderCached(text, gender, intensity, pitchScale, ctx.sampleRate);
    if (!rendered) return false;
    if (V.cur) { // cut the running grunt: fast fade, then drop it
      const old = V.cur, t = ctx.currentTime;
      try { old.gain.cancelScheduledValues(t); old.gain.setValueAtTime(old.gain.value, t); old.gain.linearRampToValueAtTime(0.0001, t + 0.03); } catch (e) { /* ignore */ }
      setTimeout(() => { try { old.disconnect(); } catch (e) { /* already gone */ } }, 60);
    }
    const buffer = ctx.createBuffer(1, rendered.samples.length, ctx.sampleRate);
    buffer.getChannelData(0).set(rendered.samples);
    const source = ctx.createBufferSource(), out = ctx.createGain();
    source.buffer = buffer; source.connect(out); out.connect(ensureBus()); V.cur = out; A.voiceReverb(rendered.pitch);
    const t0 = ctx.currentTime + 0.015, end = t0 + rendered.seconds;
    out.gain.setValueAtTime(0.0001, ctx.currentTime); out.gain.linearRampToValueAtTime(0.95, t0);
    out.gain.setValueAtTime(0.95, Math.max(t0, end - 0.02)); out.gain.linearRampToValueAtTime(0.0001, end + 0.06);
    source.start(t0);
    V.busyUntil = ctx.currentTime + MIN_SPACING;
    setTimeout(() => { try { out.disconnect(); } catch (e) { /* already gone */ } if (V.cur === out) V.cur = null; }, Math.max(0, (end + 0.2 - ctx.currentTime) * 1000));
    return true;
  };

  /** A hit of strength k (0..1): say one of the 20 phrases that fits, never the same twice in a row. Hits faster than the spacing are ignored; a new grunt cuts the running one. */
  V.impact = function (k, gender, pitchScale) {
    if (!A.ctx) return false;
    const pool = V.PHRASES.filter((p) => k >= p[1] && k <= p[2] && p[0] !== V.lastPhrase);
    if (!pool.length) return false;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (!V.say(pick[0], gender, Math.round((0.62 + 0.62 * clamp(k, 0.12, 1)) / INTENSITY_STEP) * INTENSITY_STEP, pitchScale)) return false;
    V.lastPhrase = pick[0];
    return true;
  };
  return V;
}
