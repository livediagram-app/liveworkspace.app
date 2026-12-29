// @vitest-environment jsdom
// The tab loader (each product's docs/specs/006-*/per-tab-storage.md "Loading", Work Tracker 2026): it takes every
// press from the first frame, draws nothing for TAB_LOAD_SKELETON_DELAY_MS so a quick load never flashes, then fades
// in a skeleton shaped like the tab's content, never a spinner. A failed load shows the error card with Retry.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TabLoadOverlay } from './TabLoadOverlay';
import {
  TAB_LOAD_SKELETON_DELAY_MS,
  TabLoadSkeleton,
  type TabSkeletonShape,
} from './TabLoadSkeleton';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('TabLoadOverlay while the tab loads', () => {
  it('holds the canvas at once and says so to a screen reader, but draws nothing before the delay', () => {
    vi.useFakeTimers();
    const { container } = render(<TabLoadOverlay state="loading" onRetry={() => {}} />);
    const overlay = container.querySelector('[data-tab-load-overlay]')!;
    expect(overlay.getAttribute('aria-busy')).toBe('true');
    // Pointer-capturing over the whole canvas, palette included, from the first frame.
    expect(overlay.className).toMatch(/\babsolute inset-0\b/);
    expect(overlay.className).toContain('z-[var(--z-overlay)]');
    expect(overlay.className).not.toMatch(/pointer-events-none/);
    expect(screen.getByRole('status').textContent).toBe('Loading tab…');
    expect(screen.getByRole('status').className).toMatch(/\bsr-only\b/);
    act(() => {
      vi.advanceTimersByTime(TAB_LOAD_SKELETON_DELAY_MS - 1);
    });
    expect(container.querySelector('[data-tab-load-skeleton]')).toBeNull();
  });

  it('fades in the canvas skeleton by default once the wait has lasted the delay, with no spinner', () => {
    vi.useFakeTimers();
    const { container } = render(<TabLoadOverlay state="loading" onRetry={() => {}} />);
    act(() => {
      vi.advanceTimersByTime(TAB_LOAD_SKELETON_DELAY_MS);
    });
    const skeleton = container.querySelector('[data-tab-load-skeleton]')!;
    expect(skeleton.getAttribute('data-tab-load-skeleton')).toBe('canvas');
    expect(skeleton.getAttribute('aria-hidden')).toBe('true');
    // The fade and the breathing are motion-safe only: still under reduced motion.
    expect(skeleton.className).toContain('motion-safe:starting:opacity-0');
    expect(skeleton.className).not.toMatch(/(^|\s)(transition|animate-pulse)/);
    expect(container.querySelector('.animate-spin')).toBeNull();
  });

  it('draws the shape its editor names', () => {
    vi.useFakeTimers();
    const { container } = render(
      <TabLoadOverlay state="loading" skeleton="board" onRetry={() => {}} />,
    );
    act(() => {
      vi.advanceTimersByTime(TAB_LOAD_SKELETON_DELAY_MS);
    });
    expect(
      container.querySelector('[data-tab-load-skeleton]')!.getAttribute('data-tab-load-skeleton'),
    ).toBe('board');
  });

  it('starts its wait again for a new load, not counting the one before', () => {
    vi.useFakeTimers();
    const { container, rerender } = render(<TabLoadOverlay state="loading" onRetry={() => {}} />);
    act(() => {
      vi.advanceTimersByTime(TAB_LOAD_SKELETON_DELAY_MS - 50);
    });
    rerender(<div />);
    rerender(<TabLoadOverlay state="loading" onRetry={() => {}} />);
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(container.querySelector('[data-tab-load-skeleton]')).toBeNull();
  });
});

describe('TabLoadOverlay after a failed load', () => {
  it('shows the error card and its Retry, never the skeleton', () => {
    const onRetry = vi.fn();
    const { container } = render(<TabLoadOverlay state="error" onRetry={onRetry} />);
    expect(screen.getByText('Couldn’t load this tab')).toBeTruthy();
    expect(container.querySelector('[data-tab-load-skeleton]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe('TabLoadSkeleton', () => {
  it.each<[TabSkeletonShape, number]>([
    ['canvas', 9],
    ['board', 4],
    ['page', 1],
    ['article', 1],
  ])('draws the %s shape with its placeholders', (shape, least) => {
    const { container } = render(<TabLoadSkeleton shape={shape} />);
    const skeleton = container.querySelector(`[data-tab-load-skeleton="${shape}"]`)!;
    const face = skeleton.firstElementChild!;
    expect(face).toBeTruthy();
    expect(face.querySelectorAll('div').length).toBeGreaterThanOrEqual(least);
    // Every placeholder has a dark-mode fill as well as a light one.
    expect(skeleton.innerHTML).toContain('bg-slate-200');
    expect(skeleton.innerHTML).toContain('dark:bg-slate-800');
  });

  it('stands a canvas, board or page on the faint dotted canvas, and a page column on the plain page', () => {
    const dotted = (shape: TabSkeletonShape) =>
      render(<TabLoadSkeleton shape={shape} />)
        .container.querySelector('[data-tab-load-skeleton]')!
        .className.includes('radial-gradient');
    expect(dotted('canvas')).toBe(true);
    expect(dotted('board')).toBe(true);
    expect(dotted('page')).toBe(true);
    expect(dotted('article')).toBe(false);
  });
});
