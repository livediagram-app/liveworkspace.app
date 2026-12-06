// The extension's build (blueprint EXT-S2): the pages and the background with Vite, each content script as one
// self-contained IIFE (a content script can't import), then the manifest for the environment.
// `--mode development` reaches the local port blocks; `--watch` rebuilds on change.
import { build as esbuild } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const args = process.argv.slice(2);
const mode = args.includes('--mode') ? args[args.indexOf('--mode') + 1] : 'production';
const watch = args.includes('--watch');
const environment = mode === 'development' ? 'development' : 'production';
const dist = join(root, 'dist');

export const CONTENT_SCRIPTS = [
  { name: 'overlay', entry: 'src/content/overlay/main.tsx' },
  { name: 'links', entry: 'src/content/links/main.tsx' },
];

async function writeManifest() {
  const out = join(root, 'dist-icons');
  await esbuild({
    entryPoints: [join(root, 'src/manifest.ts')],
    bundle: true,
    platform: 'node',
    format: 'esm',
    outfile: join(out, 'manifest.mjs'),
    logLevel: 'error',
    define: { 'import.meta.env': JSON.stringify({ MODE: mode }) },
  });
  const { buildManifest } = await import(
    `${pathToFileURL(join(out, 'manifest.mjs')).href}?t=${Date.now()}`
  );
  const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
  await writeFile(
    join(dist, 'manifest.json'),
    `${JSON.stringify(buildManifest(environment, version), null, 2)}\n`,
  );
}

// "use client" in the shared packages means nothing outside Next.
const quiet = (warning, warn) => {
  if (warning.code !== 'MODULE_LEVEL_DIRECTIVE') warn(warning);
};

const shared = { configFile: join(root, 'vite.config.ts'), mode, logLevel: 'warn' };
await build({ ...shared, build: { watch: watch ? {} : null } });
for (const script of CONTENT_SCRIPTS) {
  await build({
    ...shared,
    configFile: false,
    root,
    publicDir: false,
    oxc: { jsx: { runtime: 'automatic' } },
    define: { 'process.env.NODE_ENV': JSON.stringify(environment) },
    build: {
      outDir: join(dist, 'content'),
      emptyOutDir: false,
      target: 'chrome123',
      minify: environment === 'production',
      watch: watch ? {} : null,
      lib: {
        entry: join(root, script.entry),
        formats: ['iife'],
        name: `liveworkspace_${script.name}`,
        fileName: () => `${script.name}.js`,
      },
      rollupOptions: { onwarn: quiet },
    },
  });
}
await mkdir(dist, { recursive: true });
await writeManifest();
console.log(`extension built for ${environment} in dist/`);
