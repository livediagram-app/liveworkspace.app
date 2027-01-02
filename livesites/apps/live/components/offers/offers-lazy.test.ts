// The editor's first load carries the offers' doors and nothing of the templates, their pictures or the rules engine
// (docs/specs/016-platform/web-performance.md; docs/specs/013-workspace/automations.md "Offered where it helps"). A
// static import of one from a panel passes every other test, and this one fails.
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

describe('the offers', () => {
  it.each([
    'components/publish/PublishSheet.tsx',
    'components/enquiries/WhereAnswersGo.tsx',
    'components/site/connected/ConnectContentSheet.tsx',
    'components/site/dashboard/SiteDashboard.tsx',
  ])('%s reaches only their door', (file) => {
    const found = staticImports(file).filter((s) => /\/(offers|guided)\//.test(s));
    expect(found).toHaveLength(1);
    expect(found[0]).toMatch(/\/offers\/lazy$/);
  });

  it('the door brings in nothing else', () => {
    expect(staticImports('components/offers/lazy.ts')).toEqual(['@liveworkspace/ui/lazy-panel']);
  });
});
