import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  FRAME_LAYOUT_ATTR,
  LANDSCAPE_PHONE_MEDIA_QUERY,
  PHONE_MEDIA_QUERY,
  PHONE_SHORT_TOUCH_MEDIA_QUERY,
  PHONE_WIDTH_MEDIA_QUERY,
} from '../lib/responsive';

const css = readFileSync(new URL('./editor-base.css', import.meta.url), 'utf8');

describe('the phone variants match their JS twins, so both flip together', () => {
  const flat = css.replace(/\s+/g, ' ');

  it('phone:, its short touch screen off in a frame laid out by its width', () => {
    expect(PHONE_MEDIA_QUERY).toBe(`${PHONE_WIDTH_MEDIA_QUERY}, ${PHONE_SHORT_TOUCH_MEDIA_QUERY}`);
    expect(flat).toContain(`@custom-variant phone { @media ${PHONE_WIDTH_MEDIA_QUERY} { @slot; }`);
    expect(flat).toContain(
      `@media ${PHONE_SHORT_TOUCH_MEDIA_QUERY} { &:where(:root:not([${FRAME_LAYOUT_ATTR}]) *) { @slot; }`,
    );
  });

  it('landscape-phone:', () => {
    expect(flat).toContain(
      `@custom-variant landscape-phone { @media ${LANDSCAPE_PHONE_MEDIA_QUERY} {`,
    );
  });
});

// A transition of any length on `*` turns every style write into one, and a position measured in the same frame reads
// back old: the tab menu's viewport clamp then looped. Animations keep 0.01ms, so animationend fires.
describe('reduced motion collapse', () => {
  it.each([
    ['the OS setting', '@media (prefers-reduced-motion: reduce) {\n  *,'],
    ['the Reduce motion preference', ':root.reduce-motion *,'],
  ])('leaves no transition and instant animations under %s', (_route, selector) => {
    const at = css.indexOf(selector);
    expect(at).toBeGreaterThan(-1);
    const rule = css.slice(at, css.indexOf('}', at));
    expect(rule).toContain('transition-duration: 0s !important;');
    expect(rule).toContain('animation-duration: 0.01ms !important;');
    expect(rule).toContain('animation-iteration-count: 1 !important;');
  });
});
