/**
 * Search the shipped source and docs for unfinished work and fabricated-claim patterns
 * (SPEC final review). Exit code 1 on any hit. HTML `placeholder` attributes on inputs are allowed.
 *
 * Run: pnpm scan
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const roots = ['apps', 'packages', 'shared', 'scripts', 'e2e', 'README.md', 'docs'];
const skipDirs = new Set([
  'node_modules',
  'dist',
  '.astro',
  'references',
  'validation',
  'screenshots',
  'test-results',
]);
const exts = /\.(ts|tsx|mjs|js|astro|css|html|md|json|tsv)$/;
const self = 'scripts/scan.mjs';

const patterns = [
  [/\b(TODO|FIXME|XXX|HACK)\b/, 'unfinished-work marker'],
  [/lorem|ipsum/i, 'filler text'],
  [/\bTBD\b|coming soon/i, 'unfinished content'],
  [/placeholder(?!\??\s*[=:,{?])/i, 'placeholder content'],
  [/testimonial|trusted by|used by \d|\d+\s*%\s*of (students|teams|users)/i, 'fabricated claim'],
  [/\b\d[\d,]*\+?\s+(students|teams|users|downloads)\b/i, 'unsourced usage number'],
  [/award[- ]winning|industry[- ]leading|world[- ]class/i, 'marketing claim'],
];

function* walk(p) {
  const st = statSync(p, { throwIfNoEntry: false });
  if (!st) return;
  if (st.isDirectory()) {
    for (const e of readdirSync(p)) if (!skipDirs.has(e)) yield* walk(join(p, e));
  } else if (exts.test(p)) yield p;
}

const hits = [];
for (const r of roots) {
  for (const file of walk(join(root, r))) {
    const rel = relative(root, file);
    if (rel === self) continue;
    readFileSync(file, 'utf8')
      .split('\n')
      .forEach((line, i) => {
        for (const [re, why] of patterns)
          if (re.test(line)) hits.push(`${rel}:${i + 1}  [${why}]  ${line.trim().slice(0, 120)}`);
      });
  }
}

if (hits.length) {
  console.log(hits.join('\n'));
  console.log(`\n${hits.length} hit(s).`);
  process.exit(1);
}
console.log('Scan clean: no unfinished-work markers, filler or fabricated-claim patterns.');
