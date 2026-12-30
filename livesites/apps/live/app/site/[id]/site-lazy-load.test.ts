// What the site page loads on demand (docs/specs/016-platform/web-performance.md; lib/editor-deferred-code.ts).
// Each of these was a static import that put a surface most visits never open in every site's first load. A static
// import of any of them again passes every other test; this one fails.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..', '..', '..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');
const staticImports = (src: string) =>
  [...src.matchAll(/^(?:import|export)\s+(?!type\b)[^;]*?from\s+'([^']+)'/gms)].map((m) => m[1]!);
const importsOf = (path: string) => staticImports(read(path));

describe('the site page’s first load', () => {
  it.each([
    ['app/site/[id]/EditorView.tsx', '@/components/panels/EditorSearchPanel'],
    ['app/site/[id]/editor-page.tsx', '@/components/panels/Explorer'],
    ['components/canvas/useCanvasChromePanels.tsx', '@/components/panels/Explorer'],
    // Start a Site and every site template's words, only on a tab with no site yet.
    ['components/site/SitePanels.tsx', './StartSiteDialog'],
  ])('%s loads %s on demand', (file, module) => {
    expect(importsOf(file)).not.toContain(module);
  });

  // The Explorer opens only from the canvas's menu button (docs/specs/007-editor/toolbar-layout.md): the status
  // screens (deleted, couldn't load, not found) render neither it nor its code.
  it('shows no Explorer panel on the status screens', () => {
    expect(read('app/site/[id]/editor-page.tsx')).not.toMatch(/LazyExplorer|panels\/Explorer\b/);
  });
});
