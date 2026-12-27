// @vitest-environment jsdom

// The shared display labels (docs/specs/008-canvas/canvas-and-palette.md "Labels wrap at spaces").

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createLabelViews } from './element-label-views';

afterEach(cleanup);

const { FixedSizeLabel, MultilineLabel, ScalingLabel } = createLabelViews({
  labelTextStyleCss: () => ({}),
  renderUnits: () => [],
});

// Run b10: a diamond's "Assign severity (SEV1-4)" broke as "(SEV1-" / "4)".
const LABEL = 'Assign severity (SEV1-4)';
const JOINED = 'Assign severity (SEV1-⁠4)';

describe('label views keep a short hyphenated token on one line', () => {
  it('draws a fixed-size label with a word joiner after the hyphen, the label passed in unchanged', () => {
    const props = {
      text: LABEL,
      px: 14,
      alignX: 'center' as const,
      alignY: 'middle' as const,
      padding: 6,
    };
    const { container } = render(<FixedSizeLabel {...props} />);
    expect(container.textContent).toBe(JOINED);
    expect(props.text).toBe(LABEL);
  });

  it('draws a multi-line label the same way', () => {
    const props = {
      text: LABEL,
      placeholder: '',
      textSize: 'sm' as const,
      alignX: 'left' as const,
      alignY: 'top' as const,
      padding: 6,
    };
    const { container } = render(<MultilineLabel {...props} />);
    expect(container.textContent).toBe(JOINED);
    expect(props.text).toBe(LABEL);
  });
});

// Auto-size text fills its box by the size its words measure at, so whatever changes that size measures again.
describe('auto-size text follows its font', () => {
  // A face's width per character, by the family drawn: jsdom lays nothing out.
  const advance: Record<string, number> = { Narrow: 5, Wide: 12 };
  const proto = SVGElement.prototype as unknown as Record<string, unknown>;
  let landed: (() => void) | null = null;

  beforeEach(() => {
    proto.getBBox = function (this: SVGElement) {
      const px = advance[this.getAttribute('font-family') ?? ''] ?? 8;
      const heavy = this.getAttribute('font-weight') === '700' ? 1 : 0;
      return { x: 0, y: 0, width: (this.textContent ?? '').length * (px + heavy), height: 24 };
    };
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: {
        status: 'loaded',
        addEventListener: (_: string, fn: () => void) => (landed = fn),
        removeEventListener: () => (landed = null),
      },
    });
  });
  afterEach(() => {
    delete proto.getBBox;
    delete (document as unknown as Record<string, unknown>).fonts;
    advance.Wide = 12;
  });

  const label = (style: { fontFamily: string; bold?: boolean }) => (
    <ScalingLabel text="Plan" alignX="center" alignY="middle" padding={4} style={style} />
  );
  const viewBox = (c: HTMLElement) => c.querySelector('svg')!.getAttribute('viewBox');

  it('fits again when the font or its weight changes', () => {
    const { container, rerender } = render(label({ fontFamily: 'Narrow' }));
    expect(viewBox(container)).toBe('0 0 20 24');
    rerender(label({ fontFamily: 'Wide' }));
    expect(viewBox(container)).toBe('0 0 48 24');
    rerender(label({ fontFamily: 'Wide', bold: true }));
    expect(viewBox(container)).toBe('0 0 52 24');
  });

  it('fits again when a webfont arrives after first paint', () => {
    const { container } = render(label({ fontFamily: 'Wide' }));
    advance.Wide = 15;
    act(() => landed?.());
    expect(viewBox(container)).toBe('0 0 60 24');
  });
});
