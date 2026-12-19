// docs/specs/020-import-export/pdf-import.md "Performance": PDF.js is loaded only when a PDF import starts. pdfjs-dist
// is imported by pdfjs.ts and the two worker files alone; pdfjs.ts only by index.ts, dynamically; and the editor
// reaches index.ts only through useTabImport's dynamic import. A static import anywhere on that path would put PDF.js
// (about 500 KB, plus its workers) in the editor's first load.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..', '..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');
const staticImports = (src: string) =>
  [...src.matchAll(/^import\s+(?!type\b)[^;]*?from\s+'([^']+)'/gms)].map((m) => m[1]!);

// Every source file of the app, tests and declarations aside.
function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    // Build output (.next, .next-dev, out) and other hidden folders are not source.
    if (
      entry.name.startsWith('.') ||
      ['node_modules', 'out', 'e2e', 'coverage'].includes(entry.name)
    ) {
      return [];
    }
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return sources(full);
    return /\.tsx?$/.test(entry.name) && !/\.(test|spec)\.tsx?$|\.d\.ts$/.test(entry.name)
      ? [relative(root, full)]
      : [];
  });
}

describe('PDF.js stays out of the first load', () => {
  it('is imported only by the PDF.js wiring and its workers', () => {
    const files = sources(root).filter((f) => read(f).includes('pdfjs-dist'));
    expect(files.sort()).toEqual([
      'lib/pdf-import/pdf-renderer.worker.ts',
      'lib/pdf-import/pdf.worker.ts',
      'lib/pdf-import/pdfjs.ts',
    ]);
    const wiring = read('lib/pdf-import/pdfjs.ts');
    expect(staticImports(wiring).some((p) => p.startsWith('pdfjs-dist'))).toBe(false);
  });

  it('is reached only by dynamic imports', () => {
    expect(staticImports(read('lib/pdf-import/index.ts'))).not.toContain('./pdfjs');
    expect(read('lib/pdf-import/index.ts')).toContain("import('./pdfjs')");
    const hook = read('hooks/persistence/useTabImport.ts');
    expect(staticImports(hook).some((p) => p.startsWith('@/lib/pdf-import'))).toBe(false);
    expect(hook).toContain("import('@/lib/pdf-import')");
  });
});
