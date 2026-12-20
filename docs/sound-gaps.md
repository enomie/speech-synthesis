# Sound gaps compared with other speech synthesizers

What the voice still lacks, compared to classic formant synths (Klatt, eSpeak NG), diphone/HMM voices (MBROLA, Festival) and neural voices (Piper, Kokoro). Ordered by audible gain per effort. Judge by ear in the playground; each item that gets built needs its own playground section.

## Source (the voice itself)
1. **Nasal antiresonance.** Nasals and nasal vowels only get wider formants (`damping`). Klatt uses a pole/zero pair; without the zero, m/n/ng sound like muffled vowels.
2. **Parallel branch for fricatives and bursts.** Frication is added after the cascade through one or two filters. Klatt/eSpeak run a parallel formant bank with its own amplitude per formant, so s, sh, f, h and voiced fricatives (z, v) get a real spectrum and a buzz underneath.
3. **Voiced fricatives and breathy stops.** Voiced + noise at the same time is only partly modeled; no voice bar in b/d/g closures, no aspiration after p/t/k.
4. **Source variety.** One pulse shape; no creak (vocal fry) at phrase ends, no amplitude shimmer, no diplophony, no pitch-dependent spectral tilt (loud/pressed vs. soft voices), no open-quotient change with intensity.
5. **Formants 4 and 5 are fixed.** Real voices move them a little per speaker and phone; the fixed one sits at one place for the whole phrase. No bandwidth change with pitch or loudness.
6. **No subglottal resonance and no lip radiation shaping** beyond the first-difference emphasis; this is part of why it sounds "clean-synthetic".

## Articulation
7. **Coarticulation is only overlap.** Targets are linear between phones. Other tools use locus equations (consonant formant onsets depend on the next vowel) and formant undershoot at fast tempo.
8. **No consonant-specific transitions in the formants** (F2 locus for b/d/g, F3 for r/l). Bursts exist, the vowel transitions into and out of them are shared.
9. **Fixed durations per phone.** No context rules (vowel before voiced vs. voiceless consonant, phrase-final lengthening beyond the sign, cluster shortening).

## Prosody
10. **Melody is one declination per clause.** Missing: accent peaks on stressed syllables, rising/falling contours per phrase type, stress-timed rhythm, word stress from the spelling. This is the biggest gap against Festival/eSpeak intonation.
11. **No syllable structure.** Stress and timing work on phones, not syllables.

## Output
12. **No oversampling or band limit.** Sharp pulses and noise alias at the output rate; a short low-pass or 2x render would remove a metallic edge.
13. **Reverb is a stock Web Audio setup** (short tails by pitch). A recorded or generated impulse response gives a much more natural room.
14. **Everything is rendered offline per utterance.** Fine for grunts; live control (pitch bend while speaking, interruption mid-word) would need an AudioWorklet.

## What neural voices have that this cannot get with rules
Natural micro-variation per word, speaker identity, emotion, and real fricative/plosive spectra. Not a goal here: the voice is a controllable instrument, not a clone.
