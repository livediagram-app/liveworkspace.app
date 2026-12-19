// @vitest-environment jsdom
// A picture tile's name breaks only between words; a word wider than the tile is set smaller to fit, to 9px at least
// (docs/specs/008-canvas/canvas-and-palette.md "Shapes category", Work Tracker 1956).
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PICTURE_NAME_CLASS, PictureTileName } from './category-flyout-items';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// A tile 66px wide whose name's longest word is `wordPx` wide at 11px, scaling with the font size.
function layout(wordPx: number) {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(66);
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    const px = parseFloat(this.style.fontSize || '11');
    return Math.max(66, Math.ceil((wordPx * px) / 11));
  });
}

describe('PictureTileName', () => {
  it('never breaks inside a word', () => {
    expect(PICTURE_NAME_CLASS).toContain('break-normal');
    expect(PICTURE_NAME_CLASS).not.toContain('break-words');
  });

  it('leaves a name that fits at its size', () => {
    layout(60);
    render(<PictureTileName>Exclusive</PictureTileName>);
    expect(screen.getByText('Exclusive').style.fontSize).toBe('');
  });

  it('sets a name whose word is too wide smaller until it fits', () => {
    layout(72);
    render(<PictureTileName>Intermediate</PictureTileName>);
    expect(screen.getByText('Intermediate').style.fontSize).toBe('10px');
  });

  it('stops at 9px', () => {
    layout(200);
    render(<PictureTileName>Supercalifragilistic</PictureTileName>);
    expect(screen.getByText('Supercalifragilistic').style.fontSize).toBe('9px');
  });
});
