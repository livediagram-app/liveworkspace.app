// @vitest-environment jsdom

// The page you were on, remembered as the view rests (each paged editor's docs/specs/007-editor/pages-mode.md "Back
// to the page you were on"): recorded once the view settles on a tab that has landed, kept per tab, and flushed on a
// tab switch or a reload. Each editor's usePagesMode.last-page.test.ts drives it through its own pages (Work Tracker
// 1590).
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LAST_PAGE_SETTLE_MS, readLastPage, writeLastPage } from '../../lib/last-page';
import { createViewportStore, type ViewportStore } from '../../lib/viewport-store';
import { useLastPage } from './useLastPage';

// Three 400 x 300 pages in a row on a 400 x 300 canvas: the view's offset puts a page's middle under the canvas's.
const row = ['a', 'b', 'c'].map((id, i) => ({
  id,
  rect: { x: i * 500, y: 0, width: 400, height: 300 },
}));
const onPage = (i: number) => ({ zoom: 1, offset: { x: -i * 500, y: 0 } });

let canvas: HTMLElement;
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  canvas = document.createElement('main');
  Object.defineProperty(canvas, 'offsetWidth', { value: 400 });
  Object.defineProperty(canvas, 'offsetHeight', { value: 300 });
});
afterEach(() => vi.useRealTimers());

type Props = {
  on?: boolean;
  storeKey?: string | undefined;
  pages?: typeof row;
  viewport?: ViewportStore | undefined;
  noCanvas?: boolean;
};
function mount(viewport: ViewportStore | undefined, initial: Props = {}) {
  return renderHook(
    (p: Props) =>
      useLastPage({
        on: p.on ?? true,
        storeKey: 'storeKey' in p ? p.storeKey : 'd:t',
        pages: p.pages ?? row,
        canvasMainRef: { current: p.noCanvas ? null : canvas },
        viewport: 'viewport' in p ? p.viewport : viewport,
      }),
    { initialProps: initial },
  );
}
const settle = () =>
  act(() => {
    vi.advanceTimersByTime(LAST_PAGE_SETTLE_MS);
  });

describe('recording the page', () => {
  it('records where the view rests once armed, once it has settled', () => {
    const viewport = createViewportStore(1);
    const hook = mount(viewport);
    // Before the landing frame the view may still be the last tab's: nothing is recorded.
    act(() => viewport.setView(onPage(1)));
    settle();
    expect(readLastPage('d:t')).toBeUndefined();
    act(() => hook.result.current.arm());
    act(() => viewport.setView(onPage(2)));
    act(() => viewport.setView(onPage(1)));
    act(() => {
      vi.advanceTimersByTime(LAST_PAGE_SETTLE_MS - 1);
    });
    expect(readLastPage('d:t')).toBeUndefined();
    settle();
    expect(readLastPage('d:t')).toBe('b');
  });

  it('flushes a move not yet settled on a reload or a tab switch', () => {
    const viewport = createViewportStore(1);
    const hook = mount(viewport);
    act(() => hook.result.current.arm());
    act(() => viewport.setView(onPage(2)));
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    expect(readLastPage('d:t')).toBe('c');
    // Nothing waits after a flush: another pagehide records nothing new.
    writeLastPage('d:t', 'a');
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    expect(readLastPage('d:t')).toBe('a');
    act(() => viewport.setView(onPage(1)));
    hook.rerender({ storeKey: 'd:u' });
    expect(readLastPage('d:t')).toBe('b');
  });

  it('records nothing without a canvas, or where no page is nearest', () => {
    const viewport = createViewportStore(1);
    const hook = mount(viewport, { noCanvas: true });
    act(() => hook.result.current.arm());
    act(() => viewport.setView(onPage(1)));
    settle();
    expect(readLastPage('d:t')).toBeUndefined();
    hook.rerender({});
    act(() => viewport.setView({ zoom: 1, offset: { x: Number.NaN, y: 0 } }));
    settle();
    expect(readLastPage('d:t')).toBeUndefined();
  });

  it('follows nothing while off, without a key or a viewport, or with one page', () => {
    const viewport = createViewportStore(1);
    for (const props of [
      { on: false },
      { storeKey: undefined },
      { viewport: undefined },
      { pages: row.slice(0, 1) },
    ]) {
      const hook = mount(viewport, props);
      act(() => hook.result.current.arm());
      act(() => viewport.setView(onPage(viewport.get().offset.x === 0 ? 1 : 0)));
      settle();
      hook.unmount();
    }
    expect(localStorage.length).toBe(0);
  });
});

describe('the remembered page', () => {
  it('is the recorded page while it is still one of the pages', () => {
    const viewport = createViewportStore(1);
    writeLastPage('d:t', 'c');
    const hook = mount(viewport);
    expect(hook.result.current.remembered(row)?.id).toBe('c');
    expect(hook.result.current.remembered(row.slice(0, 2))).toBeUndefined();
    hook.rerender({ storeKey: 'd:other' });
    expect(hook.result.current.remembered(row)).toBeUndefined();
    hook.rerender({ storeKey: undefined });
    expect(hook.result.current.remembered(row)).toBeUndefined();
    // Armed with no key: nothing is recorded for any tab.
    act(() => hook.result.current.arm());
  });
});
