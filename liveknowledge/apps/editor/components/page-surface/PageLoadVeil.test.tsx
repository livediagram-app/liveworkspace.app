// @vitest-environment jsdom
// The page loader (docs/specs/030-knowledgebase/page-surface.md "Switching pages", Work Tracker 1465): it holds the
// page area at once but shows nothing until the wait has lasted PAGE_LOAD_VEIL_DELAY_MS, then the page column's
// skeleton (Work Tracker 2026), never a spinner.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PAGE_LOAD_VEIL_DELAY_MS, PageLoadVeil } from './PageLoadVeil';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('PageLoadVeil', () => {
  it('takes presses at once but shows nothing before the delay', () => {
    vi.useFakeTimers();
    const { container } = render(<PageLoadVeil />);
    const veil = container.querySelector('[data-page-load-veil]')!;
    expect(veil.getAttribute('aria-busy')).toBe('true');
    expect(veil.className).toMatch(/\babsolute inset-0\b/);
    // A screen reader hears it from the first frame; nothing is drawn.
    expect(screen.getByRole('status').textContent).toBe('Loading page…');
    expect(screen.getByRole('status').className).toMatch(/\bsr-only\b/);
    act(() => {
      vi.advanceTimersByTime(PAGE_LOAD_VEIL_DELAY_MS - 1);
    });
    expect(container.querySelector('[data-tab-load-skeleton]')).toBeNull();
  });

  it('shows the page column skeleton once the wait has lasted the delay', () => {
    vi.useFakeTimers();
    const { container } = render(<PageLoadVeil />);
    act(() => {
      vi.advanceTimersByTime(PAGE_LOAD_VEIL_DELAY_MS);
    });
    const skeleton = container.querySelector('[data-tab-load-skeleton]')!;
    expect(skeleton.getAttribute('data-tab-load-skeleton')).toBe('article');
    expect(skeleton.getAttribute('aria-hidden')).toBe('true');
    expect(skeleton.className).toMatch(/\bbg-white\b/);
    expect(container.querySelector('.animate-spin')).toBeNull();
  });
});
