// The pages and the background (blueprint EXT-S2). The content scripts are built by scripts/build.mjs, one IIFE each.
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const src = resolve(import.meta.dirname, 'src');

export default defineConfig(({ mode }) => ({
  root: src,
  base: '',
  publicDir: resolve(import.meta.dirname, 'public'),
  oxc: { jsx: { runtime: 'automatic' } },
  define: {
    'process.env.NODE_ENV': JSON.stringify(mode === 'development' ? 'development' : 'production'),
  },
  build: {
    outDir: resolve(import.meta.dirname, 'dist'),
    emptyOutDir: true,
    target: 'chrome123',
    modulePreload: false,
    sourcemap: mode === 'development',
    minify: mode !== 'development',
    rollupOptions: {
      input: {
        popup: resolve(src, 'popup/index.html'),
        sidepanel: resolve(src, 'sidepanel/index.html'),
        newtab: resolve(src, 'newtab/index.html'),
        options: resolve(src, 'options/index.html'),
        offscreen: resolve(src, 'offscreen/index.html'),
        background: resolve(src, 'background/main.ts'),
      },
      onwarn(warning, warn) {
        // "use client" in the shared packages means nothing outside Next.
        if (warning.code !== 'MODULE_LEVEL_DIRECTIVE') warn(warning);
      },
      output: {
        entryFileNames: (chunk) =>
          chunk.name === 'background' ? 'background.js' : 'assets/[name]-[hash].js',
      },
    },
  },
}));
