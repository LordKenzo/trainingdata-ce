#!/usr/bin/env node
/**
 * Restyling: converte le classi di colore scritte a mano nei token del sistema visivo
 * (blocco @theme in src/index.css). Va rivisto a mano dopo l'uso: copre i casi
 * comuni (testo, superfici, bordi, stati), non i colori su fondi pieni.
 *
 *   node scripts/migrate-legacy-colors.mjs src/pages/Foo.tsx src/components/Bar.tsx
 *   node scripts/migrate-legacy-colors.mjs --dry src/pages/Foo.tsx   (mostra solo i conteggi)
 */
import { readFileSync, writeFileSync } from 'node:fs';

const p = (prefix) => prefix ?? '';
const RULES = [
  // azioni indaco → primario (prima le varianti con prefisso)
  [/\bhover:bg-indigo-(700|800)\b/g, 'hover:bg-primary-strong'],
  [/(?<![\w:-])bg-indigo-(600|700)\b/g, 'bg-primary'],
  // azioni indaco → primario / link
  [/\b(hover:)?text-indigo-(500|600|700|800)\b/g, (_, h) => (h ? 'hover:text-fg' : 'text-link')],
  [/\b(focus:)?ring-indigo-(400|500)\b/g, (_, f) => `${p(f)}ring-focus`],
  [/\b(focus:)?border-indigo-(400|500)\b/g, (_, f) => `${p(f)}border-focus`],
  [/\baccent-indigo-600\b/g, 'accent-primary'],
  [/\b(hover:)?bg-indigo-(50|100)(\/\d+)?\b/g, (_, h, __, a) => `${p(h)}bg-surface-2${p(a)}`],
  [/\bborder-indigo-(100|200|300)\b/g, 'border-line'],
  [/\btext-indigo-(900|950)\b/g, 'text-fg'],

  // marchio legacy (black, gray-mid, brand)
  [/\b(hover:|group-hover:)?text-black\b/g, (_, h) => `${p(h)}text-fg`],
  [/\b(hover:)?text-gray-mid\b/g, (_, h) => `${p(h)}text-fg-muted`],
  [/\b(hover:)?bg-gray-light\b/g, (_, h) => `${p(h)}bg-surface-2`],
  [/\b(border|divide)-gray-border\b/g, '$1-line'],
  [/\bborder-black\/(5|10)\b/g, 'border-line'],
  [/\b(hover:)?bg-brand-50\b/g, (_, h) => `${p(h)}bg-accent/10`],
  [/\b(hover:)?bg-brand-100\b/g, (_, h) => `${p(h)}bg-accent/20`],
  [/\b(hover:)?border-brand-(100|200|300|400)\b/g, (_, h) => `${p(h)}border-accent/40`],
  [/\btext-brand-(600|700|800|900)\b/g, 'text-link'],

  // testo neutro
  [/\b(hover:|group-hover:)?text-(gray|slate|zinc|neutral|stone)-(950|900|800|700)\b/g, (_, h) => `${p(h)}text-fg`],
  [/\b(hover:|group-hover:)?text-(gray|slate|zinc|neutral|stone)-(600|500|400)\b/g, (_, h) => `${p(h)}text-fg-muted`],
  [/\b(hover:)?text-(gray|slate|zinc|neutral|stone)-(300|200)\b/g, (_, h) => `${p(h)}text-fg-muted/60`],
  [/\bplaceholder:text-(gray|slate)-(300|400|500)\b/g, 'placeholder:text-fg-muted'],

  // superfici
  [/\b(hover:|focus:)?bg-white(\/\d+)?\b/g, (_, h, a) => `${p(h)}bg-surface${p(a)}`],
  [/\b(hover:|focus:|group-hover:)?bg-(gray|slate|zinc|neutral|stone)-(50|100)(\/\d+)?\b/g, (_, h, __, ___, a) => `${p(h)}bg-surface-2${p(a)}`],
  [/\b(hover:)?bg-(gray|slate|zinc|neutral|stone)-(200|300)(\/\d+)?\b/g, (_, h, __, ___, a) => `${p(h)}bg-line${p(a)}`],
  // fondi scuri (tooltip, chip invertiti) → inversione dei token
  [/\bbg-(gray|slate|zinc|neutral|stone)-(700|800|900|950)\b(?!\/)/g, 'bg-fg'],
  [/\bbg-(gray|slate|zinc|neutral|stone)-(800|900|950)\/(\d+)\b/g, 'bg-black/$3'],
  [/\b(hover:)?bg-(gray|slate)-(600|500|400)\b/g, (_, h) => `${p(h)}bg-fg-muted`],

  // bordi, anelli, divisori neutri
  [/\b(hover:|focus:)?(border|divide|ring|outline)-(gray|slate|zinc|neutral|stone)-(50|100|200|300|400)(\/\d+)?\b/g, (_, h, k) => `${p(h)}${k}-line`],
  [/\b(hover:)?(border|ring)-(gray|slate|zinc|neutral|stone)-(500|600|700|800|900)\b/g, (_, h, k) => `${p(h)}${k}-fg`],

  // stati
  [/\b(hover:)?bg-(red|rose)-(50|100)\b/g, (_, h) => `${p(h)}bg-bad-bg`],
  [/\b(hover:|group-hover:)?text-(red|rose)-(500|600|700|800|900)\b/g, (_, h) => `${p(h)}text-bad`],
  [/\bborder-(red|rose)-(100|200|300)\b/g, 'border-bad/30'],
  [/\bbg-(amber|yellow)-(50|100)\b/g, 'bg-warn-bg'],
  [/\btext-(amber|yellow)-(500|600|700|800|900)\b/g, 'text-warn'],
  [/\bborder-(amber|yellow)-(100|200|300)\b/g, 'border-warn/30'],
  [/\b(hover:)?bg-orange-(50|100)\b/g, (_, h) => `${p(h)}bg-warn-bg`],
  [/\btext-orange-(600|700|800|900)\b/g, 'text-warn'],
  [/\bborder-orange-(100|200|300)\b/g, 'border-warn/30'],
  [/\bbg-(emerald|green)-(50|100|200)\b/g, 'bg-good-bg'],
  [/\btext-(emerald|green)-(500|600|700|800|900)\b/g, 'text-good'],
  [/\bborder-(emerald|green)-(100|200|300)\b/g, 'border-good/30'],
  [/\b(hover:)?text-(purple|violet)-(500|600|700|800|900)\b/g, (_, h) => `${p(h)}text-link`],
  [/\bbg-(purple|violet)-(50|100)\b/g, 'bg-accent/10'],
  [/\bborder-(purple|violet)-(100|200|300)\b/g, 'border-accent/40'],
  [/\bbg-(blue|sky)-(50|100)\b/g, 'bg-surface-2'],
  [/\btext-(blue|sky)-(600|700|800|900)\b/g, 'text-link'],
  [/\bborder-(blue|sky)-(100|200|300)\b/g, 'border-line'],
  // testo bianco abbinato nella stessa classe (entro poche classi di distanza)
  [/\b(bg-fg\b[^"'`]{0,40}?)\btext-white\b/g, '$1text-canvas'],
  [/\btext-white(\s[^"'`]{0,40}?\bbg-fg\b)/g, 'text-canvas$1'],
  [/\b(bg-primary\b[^"'`]{0,40}?)\btext-white\b/g, '$1text-on-primary'],
  [/\btext-white(\s[^"'`]{0,40}?\bbg-primary\b)/g, 'text-on-primary$1'],
];

const dry = process.argv.includes('--dry');
for (const file of process.argv.slice(2).filter((a) => !a.startsWith('--'))) {
  const src = readFileSync(file, 'utf8');
  let out = src;
  let changes = 0;
  for (const [re, rep] of RULES) {
    out = out.replace(re, (...m) => {
      changes++;
      return typeof rep === 'function' ? rep(...m) : m[0].replace(new RegExp(re.source), rep);
    });
  }
  if (out !== src && !dry) writeFileSync(file, out);
  console.log(`${changes.toString().padStart(4)}  ${file}${dry ? ' (dry)' : ''}`);
}
