import { describe, expect, it } from 'vitest';
import {
  contrastRatio,
  layOutPages,
  progressTrackColour,
  themedForTab,
  THEMES,
  type Page,
  type ShapeElement,
} from '@livedocuments/document';
import { buildPageLayout } from '@livedocuments/templates';
import { elementAsSeen } from '@/lib/stock-colour-projector';
import { themeViewMap } from '@/lib/themes';
import { PAGE_PAPER_DARK } from '@/components/canvas/layout-render-thumb';

// docs/specs/007-editor/pages-mode.md "Time infographics" (Work Tracker 1746): Project Plan's spans are progress bars on
// the Tinted preset. Placed as a press places them and drawn in each half of every theme, the part still to do stands
// off the page (white, or the dark paper) and the part done stands off the track.
describe('Project Plan spans in every theme', () => {
  const [page] = layOutPages([{ id: 'p', size: 'a4', orientation: 'portrait' } as Page]);
  const built = buildPageLayout('project-plan', page!);

  for (const theme of THEMES) {
    it(`${theme.id}: the track reads on the page, light and dark`, () => {
      for (const appearance of ['light', 'dark'] as const) {
        const map = themeViewMap(theme.id, appearance);
        const bars = themedForTab(built, theme.id, { dark: false })
          .map((el) => elementAsSeen(el, appearance, map))
          .filter((el): el is ShapeElement => el.type === 'shape' && el.shape === 'progress-bar');
        expect(bars).toHaveLength(5);
        const paper = appearance === 'dark' ? PAGE_PAPER_DARK : '#ffffff';
        for (const bar of bars) {
          const track = progressTrackColour(bar, appearance);
          expect(contrastRatio(track, paper), `${appearance} ${track}`).toBeGreaterThanOrEqual(
            appearance === 'dark' ? 2.5 : 1.55,
          );
          if (bar.strokeColor) {
            expect(
              contrastRatio(bar.strokeColor, track),
              `${appearance} fill`,
            ).toBeGreaterThanOrEqual(1.9);
          }
        }
      }
    });
  }
});
