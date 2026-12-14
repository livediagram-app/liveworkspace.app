// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BottomSheet } from './BottomSheet';

// docs/specs/007-editor/editor-app.md "Menus are bottom sheets on a phone": a host closing the sheet from inside (a
// pick made) sets `closing`, and it slides out as a swipe would before onClose.
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('BottomSheet', () => {
  it('slides out once closing turns on, then calls onClose', () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    const sheet = (closing: boolean) => (
      <BottomSheet onClose={onClose} zClassName="z-50" closing={closing} aria-label="Sheet">
        <p>Body</p>
      </BottomSheet>
    );
    const { rerender } = render(sheet(false));
    expect(screen.getByText('Body')).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(onClose).not.toHaveBeenCalled();
    rerender(sheet(true));
    const el = document.querySelector<HTMLElement>('[data-bottom-sheet]')!;
    expect(el.style.transform).toContain('translateY');
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(onClose).toHaveBeenCalledOnce();
  });

  // Work Tracker 1799: a sheet that stands for a whole surface (the tab menu) dims the page as a phone drawer does.
  it('draws no scrim unless asked', () => {
    render(
      <BottomSheet onClose={() => {}} zClassName="z-50">
        <p>Body</p>
      </BottomSheet>,
    );
    expect(document.querySelector('[data-bottom-sheet-scrim]')).toBeNull();
  });

  it('dims the page behind it with a scrim whose tap slides it out and closes it', () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    const under = vi.fn();
    document.addEventListener('pointerdown', under);
    render(
      <BottomSheet onClose={onClose} zClassName="z-50" scrim>
        <p>Body</p>
      </BottomSheet>,
    );
    const scrim = document.querySelector<HTMLElement>('[data-bottom-sheet-scrim]')!;
    expect(scrim.className).toContain('bg-slate-900/30');
    expect(scrim.className).toContain('dark:bg-slate-950/55');
    expect(scrim.className).toContain('z-50');
    fireEvent.pointerDown(scrim);
    expect(under).not.toHaveBeenCalled();
    fireEvent.click(scrim);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(onClose).toHaveBeenCalledOnce();
    document.removeEventListener('pointerdown', under);
  });
});
