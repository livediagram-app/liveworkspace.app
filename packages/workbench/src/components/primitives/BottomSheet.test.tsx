// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SHEET_FULL_HEIGHT } from '@liveworkspace/ui';
import { BottomSheet, fullSheetBandStyle } from './BottomSheet';

// docs/specs/007-editor/editor-app.md "Menus are bottom sheets on a phone": a host closing the sheet from inside (a
// pick made) sets `closing`, and it slides out as a swipe would before onClose.
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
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

  // Work Tracker 2020: a whole surface (liveknowledge's Pages sheet) may open at full height; every other sheet keeps
  // a menu's 60%.
  it('keeps a menu’s height by default, and opens full height when asked', () => {
    const sheetEl = () => document.querySelector<HTMLElement>('[data-bottom-sheet]')!;
    const body = () => sheetEl().lastElementChild as HTMLElement;
    const { rerender } = render(
      <BottomSheet onClose={() => {}} zClassName="z-50">
        <p>Body</p>
      </BottomSheet>,
    );
    expect(sheetEl().className).toContain('max-h-[60dvh]');
    expect(sheetEl().style.height).toBe('');
    expect(sheetEl().hasAttribute('data-bottom-sheet-full')).toBe(false);
    expect(body().className).not.toContain('flex-1');
    rerender(
      <BottomSheet onClose={() => {}} zClassName="z-50" full>
        <p>Body</p>
      </BottomSheet>,
    );
    expect(sheetEl().className).not.toContain('max-h-');
    expect(sheetEl().style.height).toBe(SHEET_FULL_HEIGHT);
    expect(sheetEl().style.paddingBottom).toContain('safe-area-inset-bottom');
    expect(sheetEl().hasAttribute('data-bottom-sheet-full')).toBe(true);
    expect(body().className).toContain('flex-1');
  });

  it('fits a full sheet above the on-screen keyboard, keeping the field typed in on screen', () => {
    const scrollIntoView = vi.fn();
    const was = HTMLElement.prototype.scrollIntoView;
    HTMLElement.prototype.scrollIntoView = scrollIntoView;
    vi.stubGlobal('visualViewport', {
      width: window.innerWidth,
      height: 400,
      offsetTop: 0,
      offsetLeft: 0,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    render(
      <BottomSheet onClose={() => {}} zClassName="z-50" full>
        <input aria-label="Page name" autoFocus />
      </BottomSheet>,
    );
    const el = document.querySelector<HTMLElement>('[data-bottom-sheet]')!;
    expect(el.style.height).toContain('400px');
    expect(el.style.paddingBottom).toBe('0px');
    expect(el.style.bottom).toBe(`${window.innerHeight - 400}px`);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
    HTMLElement.prototype.scrollIntoView = was;
  });

  it('places a full sheet on the band’s foot, and leaves it be with the whole window in view', () => {
    expect(fullSheetBandStyle(null, 844)).toBeNull();
    expect(fullSheetBandStyle({ top: 0, left: 0, width: 390, height: 500 }, 844)).toEqual({
      bottom: 344,
      height: 'max(0px, calc(500px - 3.5rem - env(safe-area-inset-top, 0px)))',
      paddingBottom: 0,
    });
    expect(fullSheetBandStyle({ top: 400, left: 0, width: 390, height: 500 }, 844)?.bottom).toBe(0);
  });
});
