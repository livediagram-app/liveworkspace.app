// @vitest-environment jsdom
// The opening frame waits for the site's fonts (docs/specs/004-interface-design/site-editor.md "Opening a site moves
// nothing"), so its words never reflow as the theme's faces arrive.
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FONTS_WAIT_MS, fontsSettle, useFontsSettled } from './site-fonts-settled';

let fontsDone: () => void = () => {};
beforeEach(() => {
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: {
      get ready() {
        return new Promise<void>((done) => (fontsDone = done));
      },
    },
  });
});
afterEach(() => {
  document.head.innerHTML = '';
  vi.useRealTimers();
});

const flush = () => act(async () => void (await new Promise((r) => setTimeout(r, 30))));

describe('the site’s fonts settling', () => {
  it('waits for the font stylesheet, then for the faces it names', async () => {
    const link = document.createElement('link');
    link.dataset.siteFonts = '';
    link.setAttribute('href', 'fonts-a');
    document.head.appendChild(link);
    let settled = false;
    void fontsSettle('fonts-a').then(() => (settled = true));
    await flush();
    expect(settled).toBe(false);
    link.dispatchEvent(new Event('load'));
    await flush();
    expect(settled).toBe(false);
    fontsDone();
    await flush();
    expect(settled).toBe(true);
  });

  it('shows the page however the fonts fare, and stays shown, also for the next frame drawn with them', async () => {
    vi.useFakeTimers();
    const first = renderHook(({ href }) => useFontsSettled(href), {
      initialProps: { href: 'fonts-b' },
    });
    expect(first.result.current).toBe(false);
    act(() => void vi.advanceTimersByTime(FONTS_WAIT_MS));
    expect(first.result.current).toBe(true);
    // Style's Type picks another font: the page is never hidden again.
    first.rerender({ href: 'fonts-c' });
    expect(first.result.current).toBe(true);
    // The canvas drawn again with the settled fonts shows at once.
    const again = renderHook(() => useFontsSettled('fonts-b'));
    expect(again.result.current).toBe(true);
  });

  it('has nothing to wait for without fonts', () => {
    expect(renderHook(() => useFontsSettled('')).result.current).toBe(true);
  });
});
