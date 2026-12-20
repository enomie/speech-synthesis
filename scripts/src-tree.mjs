#!/usr/bin/env node
// Writes the directory tree of ./src into ./src/src-tree.txt
// Usage (from project root): node scripts/src-tree.mjs

import { readdirSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = join(root, 'src');
const outFile = join(srcDir, 'src-tree.txt');
const IGNORE = new Set(['node_modules', '.git', '.DS_Store', 'src-tree.txt']);

function walk(dir, prefix = '') {
  const entries = readdirSync(dir, { withFileTypes: true })
    .filter((e) => !IGNORE.has(e.name))
    .sort((a, b) => Number(b.isDirectory()) - Number(a.isDirectory()) || a.name.localeCompare(b.name));

  return entries.flatMap((entry, i) => {
    const last = i === entries.length - 1;
    const line = `${prefix}${last ? '└── ' : '├── '}${entry.name}${entry.isDirectory() ? '/' : ''}`;
    return entry.isDirectory()
      ? [line, ...walk(join(dir, entry.name), prefix + (last ? '    ' : '│   '))]
      : [line];
  });
}

const tree = ['src/', ...walk(srcDir)].join('\n') + '\n';
writeFileSync(outFile, tree);
console.log(`Wrote ${outFile}`);
