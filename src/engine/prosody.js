// Timing, stress and sentence melody of the phones. Pure code.
const SHOUT_FROM = 0.27, SHOUT_FULL = 0.6; // seconds: a vowel before '!' is shouted the more, the longer it is held
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Pitch factor of the sentence melody at progress `u` (0..1) of a clause that lasts `seconds`: a slow fall (declination), shallower in short clauses; a question keeps its pitch. */
export function declination(u, mark, seconds, scale = 1) {
  const depth = (mark === '?' ? 0.03 : 0.1) * scale * Math.max(0, Math.min(1, seconds / 1.5));
  return 1 - depth * Math.max(0, Math.min(1, u));
}

function stressAndSigns(phones) {
  let accent = true;
  phones.forEach((p, i) => {
    if (p.kind === 'pause') {
      accent = true;
      if (p.mark) { // the sign before a pause shapes the word before it, last voiced sound first
        const word = [];
        for (let j = i - 1; j >= 0 && phones[j].kind !== 'pause'; j--) if (phones[j].voiced) word.push(phones[j]);
        if (p.mark === '!') for (const q of word) if (q.kind === 'vowel') q.shout = clamp((q.duration - SHOUT_FROM) / (SHOUT_FULL - SHOUT_FROM), 0, 1);
        word.forEach((q, n) => {
          if (p.mark === '!') { q.intensity *= 1.18; if (n === 0) { q.duration *= 1.2; q.pitchDrop = Math.max(0, q.pitchDrop - 0.03); } } // stress: louder, held, falls less
          else if (p.mark === '?') { q.pitchOffset += 0.05; if (n === 0) { q.duration *= 1.25; q.pitchDrop = -0.22; } } // question: the voice lifts at the end
          else { q.intensity *= 0.92; if (n === 0) { q.duration *= 1.15; q.pitchDrop += 0.07; } } // statement: softer, settles down
        });
      }
      return;
    }
    if (p.voiced && accent) { p.intensity *= 1.12; p.duration *= 1.08; accent = false; }
    if (p.kind === 'vowel' && phones[i + 1] && phones[i + 1].kind === 'pause') p.duration *= 1.08;
    if (p.kind === 'glide' || p.symbol === 'w') p.duration *= 1.05;
  });
  return phones;
}
/** r after a vowel glides in from that vowel and its low third formant sweeps in, so it is heard as a coloring of the vowel; a final r is held longer. */
function colorLiquids(phones) {
  phones.forEach((p, i) => {
    if (p.symbol !== 'r' && p.symbol !== 'rr') return;
    const prev = phones[i - 1];
    if (prev && prev.kind === 'vowel') {
      p.fromVowel = prev.symbol[prev.symbol.length - 1]; // the clear voice starts from that vowel's own table
      p.targetFormants = p.formants; p.targetBrightness = p.brightness;
      p.formants = prev.targetFormants || prev.formants; p.brightness = prev.targetBrightness !== null ? prev.targetBrightness : prev.brightness;
    }
    const next = phones[i + 1];
    if (!next || next.kind === 'pause') p.duration *= 1.3;
  });
  return phones;
}
/** Stress, punctuation and the r coloring, applied once to freshly parsed phones. */
export function applyProsody(phones) { return colorLiquids(stressAndSigns(phones)); }

/** Seconds from the start of a phone to the start of the next one: voiced sounds overlap a little. */
function advance(p, next) {
  if (!next || p.kind === 'pause') return p.duration;
  let ov = 0;
  if (p.voiced && next.voiced) ov = Math.min(0.035, p.duration * 0.18, next.duration * 0.18);
  else if (p.voiced && next.kind === 'aspirate') ov = Math.min(0.015, p.duration * 0.08);
  else if (p.kind === 'aspirate' && next.voiced) ov = Math.min(0.012, next.duration * 0.08);
  return Math.max(0.02, p.duration - ov);
}

/** Start time of every phone, the melody pitch factors ([from, to] per phone) and the length of the utterance. strength: tuning.melody.
 * tempo (> 1 = faster) scales all times after the melody is set; the returned phones carry the scaled durations. */
export function scheduleSpeech(phones, strength, tempo = 1) {
  const starts = [], melody = [];
  let cur = 0;
  for (let i = 0; i < phones.length; i++) { starts.push(cur); cur += advance(phones[i], phones[i + 1] || null); }
  for (let i = 0, from = 0; i < phones.length; i++) { // sentence melody: one slow fall per clause (a clause ends at a longer pause)
    if (phones[i].kind !== 'pause' || phones[i].duration < 0.09) { if (i < phones.length - 1) continue; }
    const to = phones[i].kind === 'pause' ? i : i + 1, t1 = starts[from], t2 = to < phones.length ? starts[to] : cur, len = Math.max(0.01, t2 - t1), mark = phones[i].mark;
    for (let j = from; j < to; j++) melody[j] = [declination((starts[j] - t1) / len, mark, len, strength), declination((starts[j] + phones[j].duration - t1) / len, mark, len, strength)];
    from = i + 1;
  }
  const rate = tempo > 0 ? tempo : 1;
  return { phones: phones.map((p) => ({ ...p, duration: p.duration / rate })), starts: starts.map((s) => s / rate), melody, seconds: cur / rate };
}
