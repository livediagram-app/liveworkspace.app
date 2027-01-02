// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// liveworkspace/docs/specs/006-media/file-viewer.md "Cost": the entry a host imports holds the lazy panel and the types
// alone, and PDF.js is reached only through import(). A static import anywhere on either path would put the viewer, or
// PDF.js (about 500 KB and its worker), in every host's first load.

const root = import.meta.dirname;
const read = (path: string) => readFileSync(join(root, path), 'utf8');
const sources = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter(
  (path) => /\.tsx?$/.test(path) && !/\.test\.tsx?$|\.d\.ts$|^test/.test(path),
);
// Each static import or re-export that brings code, by the module it names.
const staticImports = (source: string) =>
  [...source.matchAll(/^(?:import|export)\s+(?!type\b)(?:[\w*{][^;']*?from\s+)?'([^']+)'/gm)].map(
    (m) => m[1]!,
  );

describe('what a page loads', () => {
  it('imports the viewer only through import(), and nothing but the lazy panel at load', () => {
    const entry = read('index.ts');
    expect(staticImports(entry)).toEqual(['@liveworkspace/ui/lazy-panel']);
    expect(entry).toContain("import('./FileViewer')");
  });

  it('names PDF.js in its own module and its worker alone', () => {
    expect(sources.filter((path) => read(path).includes("'pdfjs-dist")).sort()).toEqual([
      'pdf/pdf.worker.ts',
      'pdf/pdfjs.ts',
    ]);
    expect(staticImports(read('pdf/pdfjs.ts')).filter((m) => m.startsWith('pdfjs-dist'))).toEqual(
      [],
    );
  });

  it('reaches that module only through import()', () => {
    const importers = sources.filter((path) =>
      staticImports(read(path)).some((m) => m.endsWith('/pdfjs')),
    );
    expect(importers).toEqual([]);
    expect(read('pdf/use-pdf.ts')).toContain("import('./pdfjs')");
    expect(read('describe/pdf.ts')).toContain("import('../pdf/pdfjs')");
  });

  it('describes a file with no React', () => {
    for (const path of sources.filter((p) => p.startsWith('describe')))
      expect(staticImports(read(path)).filter((m) => m.startsWith('react'))).toEqual([]);
  });

  it('never draws a file in a frame, and never as markup', () => {
    for (const path of sources)
      expect(read(path), path).not.toMatch(
        /<(iframe|embed|object)\b|dangerouslySetInnerHTML|innerHTML|insertAdjacentHTML/,
      );
  });
});
