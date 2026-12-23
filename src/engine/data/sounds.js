// The sounds of the voice: formant bandwidths, vowels, glides, consonants and clusters. Pure data.
export const FORMANT_BANDWIDTHS = [80, 110, 170];
export const VOWEL_LIBRARY = {
a: { formants: [800, 1200, 2500], duration: 0.2, pitchDrop: 0.12, brightness: 0.52 },
e: { formants: [530, 1850, 2600], duration: 0.18, pitchDrop: 0.1, brightness: 0.62 },
i: { formants: [300, 2200, 3100], duration: 0.17, pitchDrop: 0.08, brightness: 0.84 },
o: { formants: [450, 900, 2300], duration: 0.21, pitchDrop: 0.1, brightness: 0.44 },
u: { formants: [380, 900, 1800], duration: 0.21, pitchDrop: 0.13, brightness: 0.34 },
ä: { formants: [650, 1700, 2500], duration: 0.18, pitchDrop: 0.1, brightness: 0.58 },
ö: { formants: [400, 1400, 2300], duration: 0.2, pitchDrop: 0.1, brightness: 0.5 },
ü: { formants: [300, 1750, 2300], duration: 0.18, pitchDrop: 0.08, brightness: 0.62 },
ã: { formants: [700, 1150, 2450], duration: 0.2, pitchDrop: 0.12, brightness: 0.5, nasalized: true },
õ: { formants: [420, 850, 2300], duration: 0.21, pitchDrop: 0.1, brightness: 0.42, nasalized: true },
ẽ: { formants: [520, 1650, 2500], duration: 0.18, pitchDrop: 0.1, brightness: 0.56, nasalized: true }
};

export const DIPHTHONG_LIBRARY = {
ae: { from: "a", to: "e", duration: 0.35, intensity: 1 },
ai: { from: "a", to: "i", duration: 0.34, intensity: 1.02 },
au: { from: "a", to: "u", duration: 0.37, intensity: 1.05 },
ea: { from: "e", to: "a", duration: 0.34, intensity: 0.98 },
ee: { from: "e", to: "e", duration: 0.36, intensity: 1.04, hold: true },
ei: { from: "e", to: "i", duration: 0.35, intensity: 1.06 },
eu: { from: "e", to: "u", duration: 0.35, intensity: 1.02 },
ia: { from: "i", to: "a", duration: 0.32, intensity: 0.98 },
ie: { from: "i", to: "e", duration: 0.31, intensity: 1 },
io: { from: "i", to: "o", duration: 0.33, intensity: 0.98 },
iu: { from: "i", to: "u", duration: 0.32, intensity: 0.96 },
oa: { from: "o", to: "a", duration: 0.36, intensity: 1 },
oe: { from: "o", to: "e", duration: 0.34, intensity: 0.98 },
oi: { from: "o", to: "i", duration: 0.34, intensity: 1.02 },
oo: { from: "o", to: "o", duration: 0.4, intensity: 1.08, hold: true },
ou: { from: "o", to: "u", duration: 0.35, intensity: 1.02 },
ue: { from: "u", to: "e", duration: 0.35, intensity: 0.98 },
ui: { from: "u", to: "i", duration: 0.32, intensity: 0.96 },
uu: { from: "u", to: "u", duration: 0.4, intensity: 1.06, hold: true }
};

export const CONSONANT_LIBRARY = {
b: { kind: "stop", voiced: true, duration: 0.07, formants: [420, 1100, 2300], noise: 0.055, brightness: 0.4 },
d: { kind: "stop", voiced: true, duration: 0.07, formants: [450, 1500, 2400], noise: 0.05, brightness: 0.5 },
f: { kind: "fricative-soft", voiced: false, duration: 0.09, formants: [650, 1350, 2400], noise: 0.07, brightness: 0.38 },
g: { kind: "stop", voiced: true, duration: 0.07, formants: [360, 1200, 2100], noise: 0.05, brightness: 0.46 },
ħ: { kind: "fricative", voiced: false, duration: 0.11, formants: [900, 1500, 2400], noise: 0.12, brightness: 0.42 },
h: { kind: "aspirate", voiced: false, duration: 0.08, formants: [500, 1100, 2200], noise: 0.035, brightness: 0.18 },
j: { kind: "glide", voiced: true, duration: 0.1, formants: [300, 1850, 2600], noise: 0.001, brightness: 0.52 },
k: { kind: "stop", voiced: false, duration: 0.085, formants: [300, 1200, 2200], noise: 0.1, brightness: 0.62 },
l: { kind: "liquid", voiced: true, duration: 0.1, formants: [360, 1450, 2500], noise: 0, brightness: 0.44 },
m: { kind: "nasal", voiced: true, duration: 0.11, formants: [260, 1000, 2100], noise: 0, brightness: 0.22 },
n: { kind: "nasal", voiced: true, duration: 0.1, formants: [320, 1650, 2500], noise: 0, brightness: 0.32 },
p: { kind: "stop", voiced: false, duration: 0.085, formants: [420, 1000, 2200], noise: 0.1, brightness: 0.48 },
r: { kind: "liquid", voiced: true, duration: 0.15, formants: [380, 1250, 1750], noise: 0, brightness: 0.5 },
s: { kind: "fricative", voiced: false, duration: 0.09, formants: [1100, 2600, 3600], noise: 0.13, brightness: 0.82 },
t: { kind: "stop", voiced: false, duration: 0.075, formants: [500, 1600, 2800], noise: 0.09, brightness: 0.68 },
v: { kind: "fricative", voiced: true, duration: 0.09, formants: [700, 1600, 2800], noise: 0.055, brightness: 0.56 },
w: { kind: "glide", voiced: true, duration: 0.13, formants: [360, 760, 1700], noise: 0.001, brightness: 0.24 },
z: { kind: "fricative", voiced: true, duration: 0.09, formants: [900, 2200, 3400], noise: 0.065, brightness: 0.76 }
};

export const CLUSTER_LIBRARY = {
ch: { kind: "fricative", voiced: false, duration: 0.1, formants: [840, 1900, 2900], noise: 0.11, brightness: 0.52 },
dz: { kind: "fricative", voiced: true, duration: 0.1, formants: [820, 2100, 3300], noise: 0.075, brightness: 0.72 },
dzh: { kind: "fricative", voiced: true, duration: 0.13, formants: [620, 1850, 2900], noise: 0.075, brightness: 0.62 },
gh: { kind: "fricative", voiced: true, duration: 0.11, formants: [520, 1250, 2200], noise: 0.06, brightness: 0.34 },
kh: { kind: "fricative", voiced: false, duration: 0.11, formants: [620, 1320, 2300], noise: 0.13, brightness: 0.36 },
ks: { kind: "fricative", voiced: false, duration: 0.1, formants: [1000, 2300, 3400], noise: 0.13, brightness: 0.78 },
lj: { kind: "liquid", voiced: true, duration: 0.12, formants: [330, 1750, 2700], noise: 0, brightness: 0.56 },
ng: { kind: "nasal", voiced: true, duration: 0.12, formants: [280, 1750, 2150], noise: 0, brightness: 0.28 },
ny: { kind: "nasal", voiced: true, duration: 0.12, formants: [300, 1750, 2600], noise: 0, brightness: 0.42 },
pf: { kind: "fricative", voiced: false, duration: 0.11, formants: [760, 1600, 2750], noise: 0.12, brightness: 0.62 },
rr: { kind: "liquid", voiced: true, duration: 0.2, formants: [380, 1250, 1750], noise: 0, brightness: 0.54 },
sh: { kind: "fricative", voiced: false, duration: 0.13, formants: [760, 1700, 2700], noise: 0.14, brightness: 0.48 },
th: { kind: "fricative", voiced: false, duration: 0.09, formants: [840, 1850, 2800], noise: 0.1, brightness: 0.62 },
ts: { kind: "fricative", voiced: false, duration: 0.17, formants: [1100, 2400, 3500], noise: 0.13, brightness: 0.76 },
tsh: { kind: "fricative", voiced: false, duration: 0.13, formants: [840, 1850, 2850], noise: 0.14, brightness: 0.54 },
zh: { kind: "fricative", voiced: true, duration: 0.12, formants: [760, 1750, 2800], noise: 0.075, brightness: 0.56 }
};
