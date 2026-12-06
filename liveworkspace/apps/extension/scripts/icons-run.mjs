// Draws public/icons/icon-<size>.png from scripts/icons.ts (see there).
import { build } from 'esbuild';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '../dist-icons');
await build({
  entryPoints: [join(here, 'icons.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: join(out, 'icons.mjs'),
  logLevel: 'error',
  jsx: 'automatic',
});
const { ICON_SIZES, workspaceMarkSvg } = await import(pathToFileURL(join(out, 'icons.mjs')).href);
const { chromium } = await import('playwright');
const browser = await chromium.launch();
const page = await browser.newPage();
const svg = workspaceMarkSvg();
await mkdir(join(here, '../public/icons'), { recursive: true });
for (const size of ICON_SIZES) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`,
  );
  const png = await page.screenshot({
    omitBackground: true,
    clip: { x: 0, y: 0, width: size, height: size },
  });
  await writeFile(join(here, `../public/icons/icon-${size}.png`), png);
}
await writeFile(join(here, '../public/icons/mark.svg'), svg);
await browser.close();
console.log('icons written');
