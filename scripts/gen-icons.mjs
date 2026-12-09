/**
 * Generate PNG extension icons (16, 32, 48, 128) from assets/icon.svg.
 * Usage: pnpm icons  (or: node scripts/gen-icons.mjs)
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const svg = readFileSync(path.join(root, 'assets/icon.svg'), 'utf-8');
const outDir = path.join(root, 'public/icon');
mkdirSync(outDir, { recursive: true });

for (const size of [16, 32, 48, 128]) {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: size },
  });
  const png = resvg.render().asPng();
  writeFileSync(path.join(outDir, `${size}.png`), png);
  console.log(`Generated public/icon/${size}.png (${png.length} bytes)`);
}
