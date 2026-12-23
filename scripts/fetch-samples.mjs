// Downloads the free reference recordings used to compare spectrograms with the synth: node scripts/fetch-samples.mjs
// The files go to samples/ (git-ignored, never shipped). Each source keeps its own license, listed below.
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../samples/', import.meta.url));
const OGA = 'https://opengameart.org/sites/default/files/';
const COMMONS = 'https://upload.wikimedia.org/wikipedia/commons/';

export const SOURCES = [
  { folder: 'female-grunts', file: 'female_hurt_grunts_groans_1.ogg', url: OGA + 'female_hurt_grunts_groans_1.ogg', license: 'CC0', page: 'https://opengameart.org/content/female-hurt-grunts-groans' },
  { folder: 'male-screams', file: 'slightscreams.7z', url: OGA + 'slightscreams.7z', license: 'CC0', page: 'https://opengameart.org/content/15-vocal-male-strainhurtpainjump-sounds' },
  { folder: 'voiceover-words', file: 'voiceover-pack.zip', url: OGA + 'Voiceover%20Pack.zip', license: 'CC0', page: 'https://opengameart.org/content/voiceover-pack-40-lines' },
  { folder: 'word-mama', file: 'De-Mama.ogg', url: COMMONS + 'a/af/De-Mama.ogg', license: 'CC BY-SA 4.0 (Bleibein)', page: 'https://commons.wikimedia.org/wiki/File:De-Mama.ogg' },
  { folder: 'word-hallo', file: 'De-Hallo.ogg', url: COMMONS + '6/6c/De-Hallo.ogg', license: 'CC BY-SA 4.0 (Jeuwre)', page: 'https://commons.wikimedia.org/wiki/File:De-Hallo.ogg' },
];

for (const source of SOURCES) {
  const folder = join(ROOT, source.folder), target = join(folder, source.file);
  if (existsSync(target)) { console.log('have', source.file); continue; }
  mkdirSync(folder, { recursive: true });
  const response = await fetch(source.url, { headers: { 'User-Agent': 'audio-research/1.0' } });
  if (!response.ok) { console.error('failed', source.file, response.status); process.exitCode = 1; continue; }
  const bytes = Buffer.from(await response.arrayBuffer());
  writeFileSync(target, bytes);
  console.log('got', source.file, bytes.length, 'bytes');
}
