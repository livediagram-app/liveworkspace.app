// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { UNSCALED } from '../../lib/ui-scale';
import { UiScaleProvider } from '../providers/ui-scale';
import { TopCenterBanner, TopCenterRow, TopCenterStack } from './TopCenter';

const classesOf = (below?: 'toolbar' | 'tray' | 'dock' | 'dock-pill') => {
  const { container } = render(
    <TopCenterStack below={below}>
      <span />
    </TopCenterStack>,
  );
  return (container.firstElementChild as HTMLElement).className.split(' ');
};

// The top-centre stack never sits under a bar across the top of the canvas
// (docs/specs/007-editor/toolbar-layout.md, and livediagram's docs/specs/023-draw-mode/draw-mode.md "Where the dock
// sits").
describe('TopCenterStack', () => {
  it('starts at the top from sm, below the phone dock on a phone', () => {
    expect(classesOf()).toEqual(expect.arrayContaining(['top-[4.75rem]', 'sm:top-3']));
  });

  it('starts beneath the Toolbar strip', () => {
    const cls = classesOf('toolbar');
    expect(cls).toContain('top-[4.25rem]');
    expect(cls).not.toContain('sm:top-3');
  });

  it("starts beneath the strip's tray when a message sits under the strip", () => {
    const cls = classesOf('tray');
    expect(cls).toContain('top-[6.75rem]');
    // Lower from sm: up, where the strip's card is taller.
    expect(cls).toContain('sm:top-[7.25rem]');
    expect(cls).not.toContain('sm:top-3');
  });

  it('starts beneath a whiteboard dock at the top as beneath the strip, on every viewport', () => {
    const cls = classesOf('dock');
    expect(cls).toContain('top-[4.25rem]');
    expect(cls).not.toContain('sm:top-3');
  });
});

// Each toolbar size, as drawn: 100% draws at 1.15 (docs/specs/007-editor/ui-scale.md).
describe('TopCenterStack at each toolbar size', () => {
  const topAt = (
    toolbar: number,
    below?: 'toolbar' | 'tray' | 'dock' | 'dock-pill',
    cornerButtons = 1,
  ) => {
    const { container } = render(
      <UiScaleProvider value={{ ...UNSCALED, toolbar, cornerButtons }}>
        <TopCenterStack below={below}>x</TopCenterStack>
      </UiScaleProvider>,
    );
    return (container.firstElementChild as HTMLElement).style.top;
  };
  const EVERY = ['toolbar', 'tray', 'dock', 'dock-pill', undefined] as const;

  it.each([
    ['a phone', 1],
    ['80%', 0.92],
    ['100%', 1.15],
  ])('keeps its usual place at %s', (_name, scale) => {
    for (const below of EVERY) expect(topAt(scale, below)).toBe('');
  });

  it.each([
    ['125%', 1.44],
    ['140%', 1.61],
  ])('starts under the toolbar, its tray or the top right buttons at %s', (_name, scale) => {
    const row = 12 + 46 * scale;
    for (const corner of [0.8, 1, 1.2])
      for (const below of EVERY) {
        // The tray hangs 6 px under the strip and is 36 px tall, at any toolbar size.
        // A pill stands 10 px under the dock and is 38 px tall.
        const clear = below === 'tray' ? row + 42 : below === 'dock-pill' ? row + 48 : row;
        expect(parseFloat(topAt(scale, below, corner))).toBeGreaterThan(clear);
      }
  });
});

// The phone layout's centring: a pill across the stack sits between equal insets (card 1219, the offline banner at
// ~450 px sat 24 px from the left and 12 px from the right).
describe('centring on a phone', () => {
  it('insets the stack equally on both sides, and centres it from sm', () => {
    const cls = classesOf();
    const insets = cls.filter((c) => /^(left|right)-/.test(c));
    expect(insets.sort()).toEqual(['left-3', 'right-3']);
    expect(cls).toEqual(
      expect.arrayContaining(['sm:left-1/2', 'sm:right-auto', 'sm:-translate-x-1/2']),
    );
  });

  const rowClasses = (across?: boolean) => {
    const { container } = render(<TopCenterRow across={across}>x</TopCenterRow>);
    return (container.firstElementChild as HTMLElement).className.split(' ');
  };

  it('stretches a row across the stack on a phone, centring its banner, only when asked', () => {
    expect(rowClasses(true)).toEqual(
      expect.arrayContaining(['self-stretch', 'sm:self-auto', 'justify-center']),
    );
    // Other pills keep the phone's top-right anchor.
    expect(rowClasses()).not.toContain('self-stretch');
  });
});

describe('TopCenterBanner', () => {
  const bannerClasses = (shape?: 'pill' | 'card') => {
    const { container } = render(<TopCenterBanner shape={shape}>x</TopCenterBanner>);
    return (container.firstElementChild as HTMLElement).className.split(' ');
  };

  it('is a pill by default, and a card (its lines wrapping inside its corners) when asked', () => {
    expect(bannerClasses()).toContain('rounded-full');
    expect(bannerClasses('card')).toContain('rounded-2xl');
    expect(bannerClasses('card')).not.toContain('rounded-full');
  });

  it('marks the stack, which a covering Plan element starts below', () => {
    const { container } = render(<TopCenterStack>x</TopCenterStack>);
    expect((container.firstElementChild as HTMLElement).hasAttribute('data-top-center-stack')).toBe(
      true,
    );
  });
});
