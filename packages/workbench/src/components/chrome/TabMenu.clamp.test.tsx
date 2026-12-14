// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TabMenu, type TabMenuProps } from './TabMenu';

vi.mock('../../hooks/ui/useIsMobileViewport', () => ({ useIsMobileViewport: () => false }));

// The tab menu's viewport clamp against a browser that places a box on a sub-pixel grid at a zoom: Chromium lays it
// out on 1/64 device px and reads the rect back as float32 CSS px, so a box slid to end exactly at the edge reports
// it a few hundred-thousandths of a px off (seen in Chromium at device scale 1.1, 1.25, 1.5 and 1.75). A clamp that
// re-ran on every change of its own answer then crept by that residual on every pass and never settled, until React
// gave up with "Maximum update depth exceeded" (the menu's Render.Menu.Error).

const ZOOM = 1.1;
const WIDTH = 224;
const HEIGHT = 300;
const onGrid = (css: number) => Math.fround(Math.round(css * ZOOM * 64) / 64 / ZOOM);

const noop = () => {};
function props(over: Partial<TabMenuProps> = {}): TabMenuProps {
  return {
    onClose: noop,
    words: { item: 'tab', holder: 'canvas' },
    onRename: noop,
    onDuplicate: noop,
    onClearContent: noop,
    onImport: noop,
    onExport: noop,
    onDelete: noop,
    canDelete: true,
    canClearContent: true,
    ...over,
  };
}

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.dataset.tourId !== 'tab-menu') return new DOMRect(0, 0, 0, 0);
    const left = parseFloat(this.style.left);
    const top = parseFloat(this.style.top);
    const edges = {
      left: onGrid(left),
      right: onGrid(left + WIDTH),
      top: onGrid(top),
      bottom: onGrid(top + HEIGHT),
    };
    return { ...edges, x: edges.left, y: edges.top, width: WIDTH, height: HEIGHT } as DOMRect;
  });
});

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('TabMenu viewport clamp', () => {
  it('settles when a right-click near the corner slides the menu in at a browser zoom', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(noop);
    const point = { x: window.innerWidth - 3, y: window.innerHeight - 2 };
    expect(() => render(<TabMenu {...props({ point })} />)).not.toThrow();
    expect(errors).not.toHaveBeenCalledWith(
      expect.stringContaining('Maximum update depth exceeded'),
      ...([] as unknown[]),
    );
    const box = screen.getByRole('dialog').getBoundingClientRect();
    expect(box.right).toBeCloseTo(window.innerWidth - 8, 1);
    expect(box.bottom).toBeCloseTo(window.innerHeight - 8, 1);
  });
});
