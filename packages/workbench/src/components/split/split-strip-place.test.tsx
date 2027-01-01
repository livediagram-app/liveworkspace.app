// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { useEffect, useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EDITOR_VIEWPORT_ATTR } from '../../lib/editor-viewport';
import { writeStoredPair } from '../../lib/split-view';
import { createViewportStore } from '../../lib/viewport-store';
import { useBarFold } from '../palette/useBarFold';
import { useBarLabels } from '../palette/useBarLabels';
import { useStripCrowding } from '../palette/useStripCrowded';
import { createSplitViewFrame } from './SplitViewFrame';

// docs/specs/007-editor/split-view.md "How the editor fits in its pane" (Work Tracker 2180): the palette strip inside the
// real split frame, after a window resize or a step of the divider, answers as it does on a fresh load at that size. The
// frame moves the pane after the strip has heard the resize, and neither the strip's card nor the menu box changes size.

const STRIP_WIDTH = 500;
const MENU_WIDTH = 200;
const CORNER_WIDTH = 100;
const px = (v: string) => parseFloat(v) || 0;
const TABS = [
  { id: 'a', name: 'A' },
  { id: 'b', name: 'B' },
];
const size = { width: window.innerWidth, height: window.innerHeight };
let seen: { clearRight: number; crowded: boolean; labels: boolean; shown: number | null };

// Everything inside the pane stands where the pane's own style puts it.
const paneOf = (el: Element) => {
  const { left, width } = el.closest<HTMLElement>(`[${EDITOR_VIEWPORT_ATTR}]`)!.style;
  return { left: px(left), width: px(width) };
};
const rectOf = function (this: HTMLElement): DOMRect {
  if (this.hasAttribute(EDITOR_VIEWPORT_ATTR))
    return new DOMRect(px(this.style.left), 0, px(this.style.width), 900);
  if (this.hasAttribute('data-toolbar-menu'))
    return new DOMRect(paneOf(this).left + 12, 12, MENU_WIDTH, 46);
  if (this.hasAttribute('data-corner-row'))
    return new DOMRect(window.innerWidth - 12 - CORNER_WIDTH, 12, CORNER_WIDTH, 46);
  if (this.hasAttribute('data-category-bar-button')) {
    const at = Number(this.dataset.categoryBarButton);
    return new DOMRect(8 + at * 120, 12, 110, 36);
  }
  if (this.hasAttribute('data-strip')) return new DOMRect(0, 12, STRIP_WIDTH, 46);
  return new DOMRect(0, 0, 0, 0);
};

function Strip() {
  const ref = useRef<HTMLDivElement>(null);
  const { clearRight, crowded } = useStripCrowding(ref, true);
  const labels = useBarLabels(ref, { enabled: true, categoriesKey: 'k', scale: 1 });
  const shown = useBarFold(ref, { enabled: true, categoriesKey: 'k', scale: 1 });
  useEffect(() => {
    seen = { clearRight, crowded, labels, shown };
  });
  return (
    <div data-strip-between="">
      <div data-toolbar-menu="" />
      <div data-corner-row="" />
      <div ref={ref} data-strip="">
        {[0, 1, 2, 3].map((i) => (
          <button key={i} data-category-bar-button={i} />
        ))}
      </div>
    </div>
  );
}

function open(activeId: string) {
  writeStoredPair('item', { leftId: 'a', rightId: 'b' });
  const editor = {
    tabs: TABS,
    activeId,
    itemId: 'item',
    hydrated: true,
    loadedTabIds: new Set(['a', 'b']),
    loadTabs: async () => [],
    selectTab: () => {},
    suspended: false,
    viewport: createViewportStore(1),
    canvasMainRef: { current: null },
    skipTabFitRef: { current: null },
    fitToScreen: () => {},
  };
  const Frame = createSplitViewFrame<(typeof TABS)[number]>({
    useSplitEditor: () => editor,
    StaticPane: () => null,
    TabPreview: () => null,
  });
  return render(
    <Frame header={null} footer={null}>
      {() => <Strip />}
    </Frame>,
  );
}

const resizeTo = (width: number) => {
  window.innerWidth = width;
  act(() => void window.dispatchEvent(new Event('resize')));
};
const fresh = (activeId: string, width: number) => {
  cleanup();
  window.innerWidth = width;
  open(activeId);
  return seen;
};

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(rectOf);
  window.innerHeight = 900;
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.innerWidth = size.width;
  window.innerHeight = size.height;
});

describe('the palette strip in a split', () => {
  it.each([
    ['right', 'b', 1600, 1900],
    ['right', 'b', 1900, 1500],
    ['left', 'a', 1400, 1900],
    ['left', 'a', 1900, 1400],
  ])('in the %s pane stands as on a fresh load, from %s at %i to %i', (_side, id, from, to) => {
    window.innerWidth = from;
    open(id);
    resizeTo(to);
    const live = seen;
    expect(live).toEqual(fresh(id, to));
  });

  it('keeps clear of the corner card as the window grows', () => {
    window.innerWidth = 1600;
    open('b');
    expect(seen.clearRight).toBe(CORNER_WIDTH + 12 + 16);
    resizeTo(1900);
    expect(seen.clearRight).toBe(CORNER_WIDTH + 12 + 16);
  });

  it('follows the divider, which resizes the pane without the window', () => {
    window.innerWidth = 1600;
    const { getByRole } = open('a');
    expect(seen.crowded).toBe(false);
    act(
      () =>
        void getByRole('separator').dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Home', bubbles: true }),
        ),
    );
    // 640px: 228 to clear the menu box and 12 at the right leave 400 for a 500px strip.
    expect(seen.crowded).toBe(true);
  });
});
