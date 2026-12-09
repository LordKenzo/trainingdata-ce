#!/usr/bin/env node
/**
 * Restyling: impedisce che crescano le classi di colore scritte a mano
 * (gray/slate/indigo/zinc/neutral/stone). Le pagine nuove o migrate usano i token
 * (bg-surface, text-fg, border-line…, vedi il blocco @theme in src/index.css).
 *
 *   node scripts/check-legacy-colors.mjs           → fallisce se il totale supera la soglia
 *   node scripts/check-legacy-colors.mjs --update  → abbassa la soglia al valore attuale
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const BASELINE = join(ROOT, 'scripts/legacy-colors-baseline.json');
const PATTERN = /\b(?:[a-z-]+:)*(?:bg|text|border|ring|divide|placeholder|from|to|via|fill|stroke|outline|decoration|accent|shadow|caret)-(?:gray|slate|indigo|zinc|neutral|stone)-\d{2,3}(?:\/\d+)?\b/g;

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* files(p);
    else if (/\.(tsx?|css)$/.test(name)) yield p;
  }
}

const perFile = {};
let total = 0;
for (const f of files(join(ROOT, 'src'))) {
  const n = (readFileSync(f, 'utf8').match(PATTERN) ?? []).length;
  if (n) { perFile[relative(ROOT, f)] = n; total += n; }
}

const baseline = JSON.parse(readFileSync(BASELINE, 'utf8'));
if (process.argv.includes('--update')) {
  writeFileSync(BASELINE, JSON.stringify({ max: total }, null, 2) + '\n');
  console.log(`Soglia classi colore legacy aggiornata: ${total}`);
} else if (total > baseline.max) {
  console.error(`Classi colore legacy: ${total} (soglia ${baseline.max}). Usa i token (bg-surface, text-fg, border-line…) invece di gray/slate/indigo.`);
  const top = Object.entries(perFile).sort((a, b) => b[1] - a[1]).slice(0, 10);
  for (const [f, n] of top) console.error(`  ${n.toString().padStart(4)}  ${f}`);
  process.exit(1);
} else {
  console.log(`Classi colore legacy: ${total} (soglia ${baseline.max})${total < baseline.max ? ' — puoi abbassarla con --update' : ''}`);
}
