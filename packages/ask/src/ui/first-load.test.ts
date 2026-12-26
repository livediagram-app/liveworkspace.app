// An editor's first load carries the Ask AI row and none of the tool (liveworkspace/docs/specs/020-ask/ask.md "What
// it costs"): the hook an editor calls and the row it publishes load with the editor; the tool, the conversation, the
// client, the popovers and the settings line load when the row is first opened. A static import of any of them from
// what the editor always loads passes every other test, and this one fails.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const UI = __dirname;
const REPO = join(UI, '..', '..', '..', '..');

// A re-export loads its module as surely as an import does; a type-only one loads nothing.
const staticImports = (src: string) =>
  [...src.matchAll(/^(?:import|export)\s+(?!type\b)[^;]*?from\s+'([^']+)'/gms)].map((m) => m[1]!);

function reached(entry: string) {
  const files = new Set<string>();
  const packages = new Set<string>();
  const walk = (file: string) => {
    if (files.has(file)) return;
    files.add(file);
    for (const spec of staticImports(readFileSync(file, 'utf8'))) {
      if (!spec.startsWith('.')) {
        packages.add(spec);
        continue;
      }
      const base = join(dirname(file), spec);
      const found = ['.ts', '.tsx'].map((ext) => base + ext).find((path) => existsSync(path));
      if (!found) throw new Error(`unresolved ${spec} from ${file}`);
      walk(found);
    }
  };
  walk(entry);
  return {
    files: [...files].map((file) => relative(join(UI, '..'), file)).sort(),
    packages: [...packages].sort(),
  };
}

describe("an editor's first load and Ask AI", () => {
  it('loads the hook, the row and the walk, and nothing of the tool', () => {
    const { files, packages } = reached(join(UI, 'use-ask-tool.ts'));
    expect(files).toEqual([
      'limits.ts',
      'ui/ask-tools-item.tsx',
      'ui/tab-passages.ts',
      'ui/use-ask-tool.ts',
    ]);
    // `text-cut` is a leaf of a few lines: the walk cuts a passage's title with it.
    expect(packages).toEqual([
      '@liveworkspace/model-core/text-cut',
      '@liveworkspace/settings-ui/ai-enabled',
      '@liveworkspace/sites',
      '@liveworkspace/ui',
      '@liveworkspace/ui/lazy-panel',
      '@liveworkspace/ui/tool-explainer',
      '@liveworkspace/workbench/components/chrome/tools-door',
      '@liveworkspace/workbench/lib/idle-prefetch',
      'react',
    ]);
  });

  // The No AI flag decides whether the row shows at all, so it loads with the row: a store, a hook and the one event
  // name, nothing of Settings.
  it('takes the No AI flag with nothing behind it but react and its event name', () => {
    const flag = join(REPO, 'packages', 'settings-ui', 'src', 'ai-enabled', 'index.ts');
    const { files, packages } = reached(flag);
    expect(files.map((file) => file.split('settings-ui/src/')[1])).toEqual([
      'ai-enabled/index.ts',
      'ai-source/ai-key-changed.ts',
    ]);
    expect(packages).toEqual(['react']);
  });

  // A lazy panel prefetched once the page is idle (footer-tools-menu.md "Opens at its final size"): still a dynamic
  // import, so the first load carries none of it.
  it('reaches the tool only through a dynamic import', () => {
    const row = readFileSync(join(UI, 'ask-tools-item.tsx'), 'utf8');
    expect(row).toContain("lazyPanel('AskTool', () => import('./AskTool')");
  });

  it.each([
    'livediagram/apps/editor',
    'liveplanner/apps/editor',
    'livedocuments/apps/editor',
    'livedesign/apps/live',
    'livehuddle/apps/editor',
  ])('%s takes the hook alone', (editor) => {
    const specs = staticImports(
      readFileSync(join(REPO, editor, 'components', 'panels', 'useAskAi.ts'), 'utf8'),
    ).filter((spec) => spec.startsWith('@liveworkspace/ask'));
    expect(specs).toEqual(['@liveworkspace/ask/use-ask-tool']);
  });
});
