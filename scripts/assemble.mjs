// Combine the site (dist root) and the tool (dist/app) into one Pages artefact at ./dist.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const out = resolve(root, 'dist');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const site = resolve(root, 'apps/site/dist');
const tool = resolve(root, 'apps/tool/dist');
if (!existsSync(site) || !existsSync(tool)) {
  console.error('Build the site and the tool first.');
  process.exit(1);
}
cpSync(site, out, { recursive: true });
cpSync(tool, resolve(out, 'app'), { recursive: true });
writeFileSync(resolve(out, '.nojekyll'), '');
console.log(`Assembled ${out} (base ${process.env.MARGIN_BASE ?? '/'})`);
