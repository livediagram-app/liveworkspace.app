// @vitest-environment jsdom
// Switching a space's tabs keeps the page still (liveworkspace/docs/specs/004-index/one-explorer.md "A space's tabs",
// Work Tracker 1719): the pane is held as long as the scroll position needs and the scroll put back, only between
// tabs of one space; the page keeps a scrollbar's room; the incoming tab fades in, and not under reduced motion.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExplorerView } from '../../views';
import {
  heldPaneHeight,
  sameSpacePage,
  SPACE_PANEL_CLASS,
  spaceTabKeyOf,
  useSteadyTabSwitch,
} from './steady';

describe('heldPaneHeight', () => {
  it('holds the pane as tall as keeps the page scrolled where it was', () => {
    // Scrolled 300 in an 800 window: the page must be 1100 tall. It is 900 with a 500 pane: the pane holds 700.
    expect(heldPaneHeight(300, 800, 900, 500)).toBe(700);
    // Already tall enough: the floor is still the height that keeps the scroll, so a later shrink can't pull it up.
    expect(heldPaneHeight(300, 800, 1500, 900)).toBe(500);
    expect(heldPaneHeight(300.4, 800, 900, 500)).toBe(701);
  });

  it('holds nothing at the top of the page, or where no pane height would be needed', () => {
    expect(heldPaneHeight(0, 800, 400, 200)).toBeNull();
    expect(heldPaneHeight(100, 800, 5000, 200)).toBeNull();
  });
});

describe('a space’s tab, as a key', () => {
  it('names the space and the open tab, an Assets kind its own', () => {
    expect(spaceTabKeyOf({ kind: 'dashboard' })).toEqual({
      space: 'my-work',
      tab: 'space-tab-dashboard',
    });
    expect(spaceTabKeyOf({ kind: 'shape-libraries', team: 't1' })).toEqual({
      space: 'team:t1',
      tab: 'space-tab-assets-shape-libraries',
    });
    expect(spaceTabKeyOf({ kind: 'team', id: 't1', tab: 'brand' })).toEqual({
      space: 'team:t1',
      tab: 'space-tab-assets-brand',
    });
    expect(spaceTabKeyOf({ kind: 'folder', id: 'f1' })).toBeNull();
    expect(spaceTabKeyOf({ kind: 'home' })).toBeNull();
  });

  it('says when a move stays on one space’s page', () => {
    expect(sameSpacePage({ kind: 'dashboard' }, { kind: 'all' })).toBe(true);
    expect(sameSpacePage({ kind: 'team', id: 't1' }, { kind: 'trash', team: 't1' })).toBe(true);
    expect(
      sameSpacePage(
        { kind: 'team', id: 't1', tab: 'people' },
        { kind: 'team', id: 't1', tab: 'brand' },
      ),
    ).toBe(true);
    expect(sameSpacePage({ kind: 'all' }, { kind: 'team', id: 't1' })).toBe(false);
    expect(sameSpacePage({ kind: 'home' }, { kind: 'all' })).toBe(false);
    expect(sameSpacePage({ kind: 'all' }, { kind: 'folder', id: 'f1' })).toBe(false);
  });
});

describe('useSteadyTabSwitch', () => {
  let page = 2000;
  let paneHeight = 1500;
  const scrollTo = vi.fn((opts: ScrollToOptions) => {
    setScroll(opts.top ?? 0);
  });
  const setScroll = (y: number) => {
    Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
  };
  const scrollBy = (y: number) => {
    setScroll(y);
    window.dispatchEvent(new Event('scroll'));
  };

  beforeEach(() => {
    page = 2000;
    paneHeight = 1500;
    setScroll(0);
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    Object.defineProperty(document.documentElement, 'scrollHeight', {
      get: () => page,
      configurable: true,
    });
    window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
    scrollTo.mockClear();
  });
  afterEach(cleanup);

  function Pane({ view }: { view: ExplorerView }) {
    const ref = useRef<HTMLElement>(null);
    useSteadyTabSwitch(ref, view);
    return (
      <section
        data-testid="pane"
        ref={(el) => {
          ref.current = el;
          if (el)
            Object.defineProperty(el, 'offsetHeight', {
              get: () => paneHeight,
              configurable: true,
            });
        }}
      />
    );
  }
  const pane = () => document.querySelector<HTMLElement>('[data-testid="pane"]')!;

  it('holds the pane and puts the scroll back when a short tab of the same space opens', () => {
    const { rerender } = render(<Pane view={{ kind: 'dashboard' }} />);
    scrollBy(400);
    // Files is short: the page is 900 tall, and the browser has pulled the scroll up.
    page = 900;
    paneHeight = 400;
    setScroll(100);
    rerender(<Pane view={{ kind: 'all' }} />);
    // 400 + 800 = 1200 needed: the pane holds 400 + 300.
    expect(pane().style.minHeight).toBe('700px');
    expect(scrollTo).toHaveBeenCalledWith({ top: 400, behavior: 'instant' });
  });

  it('puts the scroll back however it moved, though the page is tall enough', () => {
    const { rerender } = render(<Pane view={{ kind: 'team', id: 't1', tab: 'people' }} />);
    scrollBy(100);
    setScroll(0);
    rerender(<Pane view={{ kind: 'team', id: 't1', tab: 'usage' }} />);
    expect(scrollTo).toHaveBeenCalledWith({ top: 100, behavior: 'instant' });
  });

  it('holds nothing and moves nothing at the top of the page', () => {
    const { rerender } = render(<Pane view={{ kind: 'dashboard' }} />);
    page = 600;
    rerender(<Pane view={{ kind: 'all' }} />);
    expect(pane().style.minHeight).toBe('');
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('keeps its hold while the same tab draws again, and lets go on any other move', () => {
    const { rerender } = render(<Pane view={{ kind: 'dashboard' }} />);
    scrollBy(400);
    page = 900;
    paneHeight = 400;
    rerender(<Pane view={{ kind: 'all' }} />);
    expect(pane().style.minHeight).toBe('700px');
    // A lens typed into Files: the same tab.
    rerender(<Pane view={{ kind: 'all', q: 'plan' }} />);
    expect(pane().style.minHeight).toBe('700px');
    // Another space: the page is its own.
    scrollTo.mockClear();
    rerender(<Pane view={{ kind: 'team', id: 't1', tab: 'files' }} />);
    expect(pane().style.minHeight).toBe('');
    expect(scrollTo).not.toHaveBeenCalled();
    // Off every space's tabs.
    rerender(<Pane view={{ kind: 'team', id: 't1' }} />);
    rerender(<Pane view={{ kind: 'home' }} />);
    expect(pane().style.minHeight).toBe('');
  });
});

describe('the page around a space’s tabs', () => {
  it('keeps a scrollbar’s room on every page the Explorer draws', () => {
    const css = readFileSync(join(__dirname, '../../../explorer.css'), 'utf8');
    expect(css).toMatch(/html:has\(\[data-explorer\]\)\s*\{\s*scrollbar-gutter:\s*stable;/);
  });

  it('fades the incoming tab in with the shared token, and only where motion is welcome', () => {
    expect(SPACE_PANEL_CLASS).toBe('motion-safe:animate-fade-in');
  });
});
