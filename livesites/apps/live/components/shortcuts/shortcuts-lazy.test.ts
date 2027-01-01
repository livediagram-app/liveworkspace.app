// The editor's first load carries the shortcuts' doors and none of their forms, words or rules engine (docs/specs/
// 016-platform/web-performance.md; docs/specs/013-workspace/automations.md "Shortcuts"). A static import of one from a
// panel the editor always loads passes every other test, and this one fails.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const APP = join(__dirname, '..', '..');
const staticImports = (file: string) =>
  [
    ...readFileSync(join(APP, file), 'utf8').matchAll(
      /^(?:import|export)\s+(?!type\b)[^;]*?from\s+'([^']+)'/gms,
    ),
  ].map((m) => m[1]!);

describe('the editor’s first load and the shortcuts', () => {
  it.each([
    ['components/site/SiteDesignPanel.tsx', ['@/components/shortcuts/lazy']],
    ['components/site/connected/ConnectedFrom.tsx', ['@/components/shortcuts/lazy']],
    ['components/site/connected/ConnectContentSheet.tsx', ['@/components/shortcuts/lazy']],
    ['components/site/SiteFrame.tsx', ['@/components/shortcuts/section-tags']],
  ])('%s reaches only the doors', (file, doors) => {
    expect(staticImports(file).filter((s) => s.includes('/shortcuts/'))).toEqual(doors);
  });

  it('the doors bring in nothing of the forms or the engine', () => {
    expect(staticImports('components/shortcuts/lazy.ts')).toEqual(['@liveworkspace/ui/lazy-panel']);
    expect(staticImports('components/shortcuts/section-tags.ts')).toEqual([
      'react',
      '@liveworkspace/automations-ui/AutomationsContext',
      '@liveworkspace/automations-ui/use-automations',
      '@liveworkspace/ui/date-format',
    ]);
  });
});
