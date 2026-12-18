import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// liveworkspace/docs/specs/006-media/image-viewer.md "Cost": the package entry a host imports holds the lazy panel and
// the contract's types alone, so a page that never opens a picture never loads the viewer's code. A static import of
// the viewer (or of anything but the lazy panel and the types) here would put it in every host's first load.
describe('the image viewer entry', () => {
  it('imports the viewer only through import(), and nothing else at load', () => {
    const source = readFileSync(new URL('./index.ts', import.meta.url), 'utf8');
    // Each import's module: the quoted name after `from` on an import line (every import here is one line).
    const imports = source
      .split('\n')
      .filter((line) => line.startsWith('import '))
      .map((line) => line.slice(line.lastIndexOf(" from '") + 7, line.lastIndexOf("'")));
    expect(imports).toEqual(['../lazy-panel', './types']);
    expect(source).toContain("import('./ImageViewer')");
  });
});
