import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { appearanceLessThemeReads, argumentCount } from './appearance-reads.js';

const count = (call) => argumentCount(call, call.indexOf('(') + 1);

describe('argumentCount', () => {
  it('counts top-level arguments, not nested ones', () => {
    expect(count('getTheme()')).toBe(0);
    expect(count('getTheme(id)')).toBe(1);
    expect(count('getTheme(pick(a, b))')).toBe(1);
    expect(count('resolveTabBackdrop({ theme, backgroundColor: [a, b] })')).toBe(1);
    expect(count('getTheme(id, appearance)')).toBe(2);
    expect(count('resolveTabBackdrop(\n  { theme },\n  appearance,\n)')).toBe(2);
  });

  it('starts no argument after a trailing comma', () => {
    expect(count('getTheme(\n  activeTab.theme,\n)')).toBe(1);
  });
});

describe('appearanceLessThemeReads', () => {
  const root = mkdtempSync(join(tmpdir(), 'appearance-reads-'));
  afterAll(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'components', 'deep'), { recursive: true });
  mkdirSync(join(root, 'lib'), { recursive: true });
  writeFileSync(
    join(root, 'components', 'A.tsx'),
    [
      'const a = getTheme(themeId);',
      'const b = getTheme(themeId, appearance);',
      '// getTheme(themeId) in a comment',
      'const c = resolveTabBackdrop({ theme: themeId });',
      'const d = x.getTheme(themeId);',
    ].join('\n'),
  );
  writeFileSync(join(root, 'components', 'deep', 'B.ts'), 'export function getTheme(id) {}\n');
  writeFileSync(join(root, 'components', 'A.test.tsx'), 'getTheme(themeId);\n');
  writeFileSync(join(root, 'lib', 'C.ts'), 'getTheme(themeId);\n');

  it('finds one-argument calls by file, in the folders asked, outside tests and declarations', () => {
    expect(appearanceLessThemeReads(root, ['components'])).toEqual({ 'components/A.tsx': 2 });
  });
});
