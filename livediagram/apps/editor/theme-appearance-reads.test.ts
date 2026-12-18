import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { appearanceLessThemeReads } from '@liveworkspace/vitest-config/appearance-reads';

// The editor builds with the React Compiler (next.config.ts), which memoises what a component computes by the values
// it reads. `getTheme(id)` and `resolveTabBackdrop(tab)` read the viewer's appearance from the Appearance store's
// module state when it is not passed, so in a render path they kept the old appearance's colours after a System
// appearance flipped at sunset (Work Tracker 1942, docs/specs/004-interface-design/appearance.md). A render path passes
// the appearance (`useAppearance()`); a call without it is an event-time read, made once in the appearance of that
// moment, or a value the same in both halves, and is listed here with why.
const ROOT = fileURLToPath(new URL('.', import.meta.url));

const WITHOUT_APPEARANCE: Record<string, number> = {
  // a theme's label and its ThemeSwatch, which halves the theme itself in the viewer's appearance.
  'components/dialogs/tab-style-profile.tsx': 1,
  // a stroke committed on pointer up.
  'hooks/canvas/commit-freehand.ts': 1,
  // an arrow dragged out of a shape, on pointer up.
  'hooks/canvas/useBoxedDragHandlers.ts': 1,
  // Reset to Theme, on click.
  'hooks/canvas/useColorStyleSetters.ts': 1,
  // Next Step, on click.
  'hooks/canvas/useNextStep.ts': 1,
  // a shape drawn, on pointer up.
  'hooks/canvas/useShapeDrawing.ts': 3,
  // Reset Style, on click.
  'hooks/canvas/useShapeStyleSetters.ts': 1,
  // an import, on confirm.
  'hooks/persistence/useInfraImport.ts': 1,
  // a Mermaid or file import, on confirm.
  'hooks/persistence/useTabImport.ts': 2,
};

describe('theme reads under the React Compiler', () => {
  it('passes the appearance to every theme read outside the listed event-time ones', () => {
    expect(appearanceLessThemeReads(ROOT, ['components', 'hooks'])).toEqual(WITHOUT_APPEARANCE);
  });
});
