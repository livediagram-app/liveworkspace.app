// Writes src/simple-icons.generated.ts from the pinned simple-icons package and simple-icons-manifest.json
// (docs/specs/010-palette/brand-icons.md "Source"). Run: `pnpm --filter @liveworkspace/icons vendor:simple-icons`.
// `--adopt-installed` first moves the manifest's pin to the installed simple-icons, for a version bump.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import {
  SIMPLE_ICONS_FILE,
  simpleIconsModule,
  type SimpleIconData,
  type SimpleIconsManifest,
} from '../src/simple-icons-vendor.ts';

const require = createRequire(import.meta.url);
const manifestUrl = new URL('../simple-icons-manifest.json', import.meta.url);
const manifest = JSON.parse(readFileSync(manifestUrl, 'utf8')) as SimpleIconsManifest;
// The package exports no package.json; its icons.json sits in data/, one below the root.
const dataFile = require.resolve('simple-icons/icons.json');
const installed = (
  JSON.parse(readFileSync(new URL('../package.json', `file://${dataFile}`), 'utf8')) as {
    version: string;
  }
).version;
if (installed !== manifest.version && process.argv.includes('--adopt-installed')) {
  console.log(
    `vendor-simple-icons: moving the manifest pin from ${manifest.version} to ${installed}`,
  );
  manifest.version = installed;
  writeFileSync(manifestUrl, `${JSON.stringify(manifest, null, 2)}\n`);
}
if (installed !== manifest.version) {
  console.error(
    `vendor-simple-icons: manifest pins ${manifest.version} but ${installed} is installed`,
  );
  process.exit(1);
}
const data = JSON.parse(readFileSync(dataFile, 'utf8')) as SimpleIconData[];
const readSvg = (slug: string) =>
  readFileSync(require.resolve(`simple-icons/icons/${slug}.svg`), 'utf8');
writeFileSync(
  new URL(`../src/${SIMPLE_ICONS_FILE}`, import.meta.url),
  simpleIconsModule(manifest, data, readSvg),
);
console.log(
  `vendor-simple-icons: wrote ${manifest.slugs.length} marks from simple-icons@${manifest.version}`,
);
