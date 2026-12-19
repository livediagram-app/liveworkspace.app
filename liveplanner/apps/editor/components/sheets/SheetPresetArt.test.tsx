// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { SheetPresetArt } from './SheetPresetArt';
import { SHEET_PRESET_IDS } from './sheet-presets';

// docs/specs/026-plan/configure.md "Sheet presets": each preset its own drawing, in colour on the hero's tokens.
afterEach(cleanup);

describe('SheetPresetArt', () => {
  it('gives every preset a drawing of its own, decorative and on the hero tokens', () => {
    const seen = new Set<string>();
    for (const id of SHEET_PRESET_IDS) {
      const { container } = render(<SheetPresetArt id={id} className="x" />);
      const svg = container.querySelector('svg')!;
      expect(svg.getAttribute('aria-hidden')).toBe('true');
      expect(svg.getAttribute('data-preset-art')).toBe(id);
      expect(svg.getAttribute('style')).toContain('--hero-paper');
      expect(svg.getAttribute('class')).toContain('dark:[color-scheme:dark]');
      const markup = svg.innerHTML;
      expect(markup).toMatch(/text-[a-z]+-\d+ dark:text-[a-z]+-\d+/);
      expect(markup).not.toMatch(/<image|href=|<foreignObject/);
      expect(seen.has(markup), id).toBe(false);
      seen.add(markup);
      cleanup();
    }
  });
});
