#!/usr/bin/env node
// Copies the most important project files into a hidden folder:
//   .backups/backup-YYYYMMDD-HHMMSS/
// Usage (from project root): node scripts/backup.mjs

import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// Adjust per project. Missing entries are skipped.
const INCLUDE = [
  'src',
  'index.html',
  'package.json',
  'vite.config.js',
  'locales',
  'README.md',
  'scripts',
];

const pad = (n) => String(n).padStart(2, '0');
const d = new Date();
const stamp =
  `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-` +
  `${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;

const target = join(root, '.backups', `backup-${stamp}`);
mkdirSync(target, { recursive: true });

for (const item of INCLUDE) {
  const from = join(root, item);
  if (existsSync(from)) cpSync(from, join(target, item), { recursive: true });
}

console.log(`Backup created: ${target}`);
