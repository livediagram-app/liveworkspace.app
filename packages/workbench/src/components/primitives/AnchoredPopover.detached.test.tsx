// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AnchoredPopover } from './AnchoredPopover';

// An anchor its host redrew as another element is out of the page, and its rect reads 0,0: the panel keeps the place
// it had, never the screen's top left corner (tooltips-hover-cards-popovers.md, Work Tracker 1852).
afterEach(cleanup);

function anchorAt(left: number, top: number) {
  const anchor = document.createElement('button');
  // A detached element's rect reads 0,0, as a browser's does.
  anchor.getBoundingClientRect = () =>
    (anchor.isConnected
      ? { left, right: left + 80, top, bottom: top + 28, width: 80, height: 28 }
      : { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 }) as DOMRect;
  return anchor;
}

const panel = () => document.querySelector<HTMLElement>('[data-anchored-popover]')!;

describe('AnchoredPopover, anchor out of the page', () => {
  it('keeps its place as the page scrolls or resizes, then follows a new anchor', () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });
    const first = anchorAt(300, 100);
    document.body.appendChild(first);
    const ui = (anchor: HTMLElement) => (
      <AnchoredPopover anchor={anchor} name="Add a Widget" width={400} onClose={() => {}}>
        <button type="button">Tile</button>
      </AnchoredPopover>
    );
    const view = render(ui(first));
    expect(panel().style.left).toBe('300px');
    expect(panel().style.top).toBe('134px');

    first.remove();
    act(() => {
      window.dispatchEvent(new Event('resize'));
      window.dispatchEvent(new Event('scroll'));
    });
    expect(panel().style.left).toBe('300px');
    expect(panel().style.top).toBe('134px');

    const next = anchorAt(420, 100);
    document.body.appendChild(next);
    view.rerender(ui(next));
    expect(panel().style.left).toBe('420px');
  });

  it('stays off-screen when it opens on an anchor already out of the page', () => {
    render(
      <AnchoredPopover
        anchor={anchorAt(300, 100)}
        name="Add a Widget"
        width={400}
        onClose={() => {}}
      >
        <p>Body</p>
      </AnchoredPopover>,
    );
    expect(panel().style.left).toBe('-9999px');
    expect(panel().style.top).toBe('-9999px');
  });
});
