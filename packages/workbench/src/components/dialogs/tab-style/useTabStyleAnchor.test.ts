// @vitest-environment jsdom
// Where the Tab Style popover sits (liveworkspace/docs/specs/011-workbench/tab-style.md "Placement").
import { act, renderHook } from '@testing-library/react';
import { useInsertionEffect } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { tabStyleAnchor, useTabStyleAnchor } from './useTabStyleAnchor';

afterEach(() => {
  document.body.innerHTML = '';
});

function box(attr: [string, string], rect: Partial<DOMRect>): HTMLElement {
  const el = document.createElement('button');
  el.setAttribute(...attr);
  el.getBoundingClientRect = () => ({ width: 44, ...rect }) as DOMRect;
  document.body.appendChild(el);
  return el;
}
const brush = (rect: Partial<DOMRect>) => box(['data-tour-id', 'canvas-theme'], rect);
const cluster = (rect: Partial<DOMRect>) => box(['data-zoom-cluster', ''], rect);
const screenOf = (innerWidth: number, innerHeight = 900) =>
  Object.assign(window, { innerWidth, innerHeight });

describe('tabStyleAnchor', () => {
  it('is none on a phone, whatever is on screen', () => {
    screenOf(600);
    brush({ right: 580, top: 800 });
    expect(tabStyleAnchor()).toBeNull();
  });

  it('hangs below the opener, right edges aligned', () => {
    screenOf(1440);
    const opener = box(['data-opener', ''], { right: 1000, bottom: 120 });
    expect(tabStyleAnchor(() => opener)).toMatchObject({ right: 440, top: 128 });
  });

  it('rises from the brush when the opener is gone or hidden', () => {
    screenOf(1440);
    brush({ right: 1404, top: 840 });
    expect(tabStyleAnchor(() => null)).toMatchObject({ right: 36, bottom: 68 });
    const hidden = box(['data-opener', ''], { width: 0, right: 0, bottom: 0 });
    expect(tabStyleAnchor(() => hidden)).toMatchObject({ right: 36, bottom: 68 });
  });

  it("takes the cluster's right edge when it ends further right, never closer than 8 px to the window's", () => {
    screenOf(1440);
    brush({ right: 1404, top: 840 });
    cluster({ right: 1436 });
    expect(tabStyleAnchor()).toMatchObject({ right: 8, bottom: 68 });
  });

  it("keeps the brush's edge beside a hidden cluster", () => {
    screenOf(1440);
    brush({ right: 1404, top: 840 });
    cluster({ width: 0, right: 0 });
    expect(tabStyleAnchor()).toMatchObject({ right: 36, bottom: 68 });
  });

  it('is none without a brush, or a hidden one', () => {
    screenOf(1440);
    expect(tabStyleAnchor()).toBeNull();
    brush({ width: 0 });
    expect(tabStyleAnchor()).toBeNull();
  });

  it('grows no higher than 8 px under the top chrome', () => {
    screenOf(1440, 900);
    brush({ right: 1404, top: 792 });
    box(['data-corner-row', ''], { right: 1428, top: 12, bottom: 65, height: 53 });
    box(['data-region', 'palette'], { right: 1207, top: 12, bottom: 64, height: 52 });
    expect(tabStyleAnchor()).toMatchObject({ bottom: 116, ceiling: 73 });
  });

  it('ignores chrome that is hidden or reaches down the screen (an open flyout)', () => {
    screenOf(1440, 900);
    brush({ right: 1404, top: 792 });
    box(['data-corner-row', ''], { width: 0, bottom: 65, height: 53 });
    box(['data-region', 'palette'], { top: 12, bottom: 520, height: 508 });
    expect(tabStyleAnchor()).toMatchObject({ ceiling: 16 });
  });

  it('keeps 16 px from the top with no chrome, or too little room under it', () => {
    screenOf(1440, 900);
    brush({ right: 1404, top: 792 });
    expect(tabStyleAnchor()).toMatchObject({ ceiling: 16 });
    document.body.innerHTML = '';
    screenOf(1440, 600);
    brush({ right: 1404, top: 492 });
    box(['data-corner-row', ''], { top: 12, bottom: 65, height: 53 });
    expect(tabStyleAnchor()).toMatchObject({ ceiling: 16 });
  });
});

describe('useTabStyleAnchor', () => {
  it('sits where the button comes to rest when the render that opens it also moves the button', async () => {
    screenOf(1440);
    const button = brush({ left: 1040, right: 1084, top: 840 });
    // The cluster moves as the same render commits, after the hook first reads it (livesites' sidebar closing).
    const { result } = await act(async () =>
      renderHook(() => {
        useInsertionEffect(() => {
          button.getBoundingClientRect = () =>
            ({ width: 44, left: 1340, right: 1384, top: 840 }) as DOMRect;
        }, []);
        return useTabStyleAnchor();
      }),
    );
    expect(result.current).toMatchObject({ right: 56, arrow: 22 });
  });
});
