import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { appearanceLessThemeReads } from '@liveworkspace/vitest-config/appearance-reads';

// The editor builds with the React Compiler (next.config.ts), which memoises what a component computes by the values
// it reads. `getTheme(id)` and `resolveTabBackdrop(tab)` read the viewer's appearance from the Appearance store's
// module state when it is not passed, so in a render path they kept the old appearance's colours after a System
// appearance flipped at sunset (Work Tracker 1942, docs/specs/004-interface-design/appearance.md).
//
// A render path passes the PAINTED appearance: `const { appearance } = useAppearance()` is the store's resolved
// light or dark (what the `dark` class on <html> shows) and re-renders on every flip. Never pass the setting
// (`setting`, which stays 'system' across a flip).
const ROOT = fileURLToPath(new URL('.', import.meta.url));

describe('theme reads under the React Compiler', () => {
  it('passes the painted appearance to every theme read', () => {
    expect(appearanceLessThemeReads(ROOT, ['app', 'components', 'hooks'])).toEqual({});
  });
});
