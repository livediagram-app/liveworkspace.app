// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { FormPresetArt } from './FormPresetArt';
import { FORM_PRESET_IDS } from './form-presets';

// docs/specs/026-plan/configure.md "Form presets": each preset its own drawing, in colour on the hero's tokens.
afterEach(cleanup);

describe('FormPresetArt', () => {
  it('gives every preset a drawing of its own, decorative and on the hero tokens', () => {
    const seen = new Set<string>();
    for (const id of FORM_PRESET_IDS) {
      const { container } = render(<FormPresetArt id={id} />);
      const svg = container.querySelector('svg')!;
      expect(svg.getAttribute('aria-hidden')).toBe('true');
      expect(svg.getAttribute('data-preset-art')).toBe(id);
      expect(svg.getAttribute('style')).toContain('--hero-paper');
      const markup = svg.innerHTML;
      expect(markup).toMatch(/text-[a-z]+-\d+ dark:text-[a-z]+-\d+/);
      expect(seen.has(markup), id).toBe(false);
      seen.add(markup);
      cleanup();
    }
  });
});
