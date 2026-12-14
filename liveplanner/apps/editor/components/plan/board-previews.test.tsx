// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { PLAN_BOARD_TILES } from '@/components/palette/palette-plan-tiles';
import { BOARD_PREVIEWS } from './board-previews';
import { BoardPreview } from './PlanBoardPicker';
import { planPalette } from './plan-palette';

// docs/specs/026-plan/plan-mode.md "Starting a board": every board Start Planning offers has a picture of its own,
// the Archive's among them (its put-away cards beside their box).

afterEach(cleanup);

describe('board pictures', () => {
  it('draws every offered board its own picture, unlike any other', () => {
    const palette = planPalette('light');
    const seen = new Set<string>();
    for (const t of PLAN_BOARD_TILES) {
      expect(BOARD_PREVIEWS[t.preset], t.preset).toBeDefined();
      const { container } = render(<BoardPreview preset={t.preset} palette={palette} />);
      const html = container.innerHTML;
      expect(seen.has(html), t.preset).toBe(false);
      seen.add(html);
      cleanup();
    }
  });

  it('draws the Archive as its column of put-away cards with restore arrows, beside the box', () => {
    const { container } = render(<BoardPreview preset="archive" palette={planPalette('dark')} />);
    const root = container.firstElementChild!;
    expect(root.getAttribute('aria-hidden')).toBe('true');
    // Three cards each with a restore arrow, and the box.
    expect(root.querySelectorAll('svg')).toHaveLength(4);
  });
});
