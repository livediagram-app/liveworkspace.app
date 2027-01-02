// @vitest-environment jsdom
import { act, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { Profiler, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SheetHandle } from './SheetHandle';
import { SHEET_EXIT_MAX_MS, SHEET_FULL_HEIGHT, useSheetDrag } from './useSheetDrag';

// liveworkspace/docs/specs/004-index/one-explorer.md "The New menu's rows": a sheet that hands its rows to the drag.
const SCREEN = 800;
const REST = 400;
let needs = REST; // how tall the rows would have the sheet be
const onDismiss = vi.fn();
const onRender = vi.fn();

function Sheet({ beforeDismiss }: { beforeDismiss?: () => boolean }) {
  const [rows, setRows] = useState<HTMLElement | null>(null);
  const drag = useSheetDrag(onDismiss, true, beforeDismiss, false, rows);
  return (
    <Profiler id="sheet" onRender={onRender}>
      <div data-testid="sheet" data-exiting={drag.exiting} style={drag.style}>
        <SheetHandle handleProps={drag.handleProps} />
        <div data-testid="rows" ref={setRows}>
          <button type="button">Row</button>
        </div>
      </div>
    </Profiler>
  );
}

const sheet = () => screen.getByTestId('sheet');
const rows = () => screen.getByTestId('rows');
const handle = () => document.querySelector<HTMLElement>('[data-sheet-handle]')!;
const y = () => Number(/translateY\((-?[\d.]+)px\)/.exec(sheet().style.transform)?.[1] ?? 0);
const tall = () => sheet().style.maxHeight === SHEET_FULL_HEIGHT;

// Laid out as a browser would: docked to the foot, as tall as its rows need up to its max height.
function layout(el: HTMLElement): DOMRect {
  const height = el.style.maxHeight === '' ? Math.min(needs, REST) : Math.min(needs, SCREEN - 56);
  const shift = Number(/translateY\((-?[\d.]+)px\)/.exec(el.style.transform)?.[1] ?? 0);
  return { top: SCREEN - height + shift, height } as DOMRect;
}

type Extra = { id?: number; x?: number };
// React reads a time of 0 as none, so the clock starts at 1.
const at = (e: Event, t: number) => Object.defineProperty(e, 'timeStamp', { value: t + 1 });
const pointer = (
  kind: 'pointerDown' | 'pointerMove' | 'pointerUp' | 'pointerCancel',
  clientY: number,
  t: number,
  id = 1,
  el = handle(),
) => fireEvent(el, at(createEvent[kind](el, { clientY, pointerId: id, button: 0 }), t));
const drag = (from: number, to: number, ms: number) => {
  pointer('pointerDown', from, 1000);
  pointer('pointerMove', to, 1000 + ms - 1);
  pointer('pointerUp', to, 1000 + ms);
};
const touch = (
  kind: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel',
  clientY: number,
  t: number,
  { id = 0, x = 100 }: Extra = {},
  others = 0,
  cancelable = true,
) => {
  const el = screen.getByRole('button', { name: 'Row' });
  const point = { identifier: id, clientX: x, clientY, target: el };
  const rest = Array.from({ length: others }, (_, i) => ({ ...point, identifier: 90 + i }));
  const e = at(
    createEvent[kind](el, { changedTouches: [point], touches: [point, ...rest], cancelable }),
    t,
  );
  fireEvent(el, e);
  return e;
};
const scrolled = (top: number, height = 900) => {
  Object.defineProperties(rows(), {
    scrollTop: { value: top, configurable: true, writable: true },
    scrollHeight: { value: height, configurable: true },
    clientHeight: { value: 300, configurable: true },
  });
};
const finishExit = () =>
  act(() => {
    vi.advanceTimersByTime(SHEET_EXIT_MAX_MS + 100);
  });

beforeEach(() => {
  vi.useFakeTimers();
  needs = REST;
  onDismiss.mockReset();
  onRender.mockReset();
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    return layout(this);
  });
});
afterEach(() => {
  document.documentElement.classList.remove('reduce-motion');
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('useSheetDrag with rows: the handle', () => {
  it('follows the finger with no render per move, and a short drag springs back', () => {
    render(<Sheet />);
    onRender.mockReset();
    pointer('pointerDown', 500, 0);
    for (let i = 1; i <= 30; i++) pointer('pointerMove', 500 + i, i * 20);
    expect(y()).toBe(30);
    expect(sheet().style.transition).toBe('none');
    expect(onRender).not.toHaveBeenCalled();
    pointer('pointerUp', 530, 700);
    expect(y()).toBe(0);
    expect(sheet().style.transition).toContain('transform');
    fireEvent.transitionEnd(handle());
    expect(sheet().style.transition).toContain('transform');
    fireEvent.transitionEnd(sheet());
    expect(sheet().style.transition).toBe('');
    expect(sheet().style.transform).toBe('');
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('closes after a long drag, sliding out first, once', () => {
    render(<Sheet />);
    drag(500, 600, 900);
    expect(sheet().dataset.exiting).toBe('true');
    expect(sheet().style.transform).toBe('translateY(calc(100% + 24px))');
    expect(onDismiss).not.toHaveBeenCalled();
    // No finger takes it back on its way out.
    pointer('pointerDown', 600, 2000);
    expect(sheet().style.transform).toBe('translateY(calc(100% + 24px))');
    finishExit();
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('closes on a quick flick', () => {
    render(<Sheet />);
    drag(500, 540, 40);
    finishExit();
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('springs back when the host keeps it open', () => {
    render(<Sheet beforeDismiss={() => false} />);
    drag(500, 700, 900);
    expect(y()).toBe(0);
    finishExit();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('dragged up with more to show, grows as far as its rows need and stays', () => {
    needs = 500;
    render(<Sheet />);
    pointer('pointerDown', 500, 0);
    pointer('pointerMove', 440, 400);
    // Laid out 100 taller and held 40 down: its top is 60 up, where the finger is.
    expect(tall()).toBe(true);
    expect(y()).toBe(40);
    pointer('pointerMove', 300, 600);
    expect(y()).toBeLessThan(0);
    expect(y()).toBeGreaterThan(-16);
    pointer('pointerUp', 300, 900);
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(tall()).toBe(true);
    expect(y()).toBe(0);

    // A little down stays raised, further returns it to rest, never closed.
    drag(300, 320, 500);
    fireEvent.transitionEnd(sheet());
    expect(tall()).toBe(true);
    drag(300, 380, 900);
    expect(y()).toBe(100);
    fireEvent.transitionEnd(sheet());
    expect(tall()).toBe(false);
    expect(sheet().style.transform).toBe('');
    finishExit();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('dragged from its tallest well past rest, closes in one drag', () => {
    needs = 500;
    render(<Sheet />);
    drag(500, 400, 900);
    drag(300, 490, 900);
    finishExit();
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('dragged up with every row in view, gives a little and springs back', () => {
    render(<Sheet />);
    pointer('pointerDown', 500, 0);
    pointer('pointerMove', 200, 400);
    expect(tall()).toBe(false);
    expect(y()).toBeLessThan(0);
    expect(y()).toBeGreaterThanOrEqual(-16);
    pointer('pointerUp', 200, 900);
    fireEvent.transitionEnd(sheet());
    expect(sheet().style.transform).toBe('');
    expect(tall()).toBe(false);
  });

  it('is caught again mid-settle from where it is', () => {
    render(<Sheet />);
    drag(500, 560, 900);
    // The browser has it 25 px from rest when the finger comes back.
    sheet().style.transform = 'translateY(25px)';
    pointer('pointerDown', 500, 3000);
    expect(y()).toBe(25);
    pointer('pointerMove', 510, 3100);
    expect(y()).toBe(35);
  });

  it('keeps to the first finger, and to the main button', () => {
    render(<Sheet />);
    pointer('pointerDown', 500, 0);
    pointer('pointerMove', 520, 100);
    pointer('pointerDown', 300, 200, 2);
    pointer('pointerMove', 700, 300, 2);
    pointer('pointerUp', 700, 400, 2);
    expect(y()).toBe(20);
    pointer('pointerUp', 520, 900);
    fireEvent.transitionEnd(sheet());
    fireEvent(handle(), createEvent.pointerDown(handle(), { clientY: 500, button: 2 }));
    pointer('pointerMove', 560, 1000);
    expect(y()).toBe(0);
    finishExit();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('goes back to where it stood when the touch is taken away', () => {
    render(<Sheet />);
    pointer('pointerDown', 500, 0);
    pointer('pointerMove', 700, 100);
    pointer('pointerCancel', 700, 110);
    expect(y()).toBe(0);
    finishExit();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('under reduced motion follows the finger and settles at once', () => {
    document.documentElement.classList.add('reduce-motion');
    render(<Sheet />);
    pointer('pointerDown', 500, 0);
    pointer('pointerMove', 540, 400);
    expect(y()).toBe(40);
    pointer('pointerUp', 540, 900);
    expect(sheet().style.transition).toBe('');
    expect(sheet().style.transform).toBe('');
  });
});

describe('useSheetDrag with rows: the rows', () => {
  it('pulls the sheet down from the very top, and the press chooses nothing', () => {
    render(<Sheet />);
    scrolled(0);
    touch('touchStart', 500, 0);
    // Under the slop it may still be a tap.
    expect(touch('touchMove', 503, 10).defaultPrevented).toBe(false);
    expect(y()).toBe(0);
    expect(touch('touchMove', 510, 100).defaultPrevented).toBe(true);
    expect(y()).toBe(0);
    touch('touchMove', 620, 800);
    expect(y()).toBe(110);
    expect(touch('touchEnd', 620, 900).defaultPrevented).toBe(true);
    finishExit();
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('springs back from a short pull, and closes on a flick of one move', () => {
    render(<Sheet />);
    scrolled(0);
    touch('touchStart', 500, 0);
    touch('touchMove', 510, 100);
    touch('touchMove', 540, 700);
    touch('touchEnd', 540, 900);
    fireEvent.transitionEnd(sheet());
    expect(sheet().style.transform).toBe('');
    expect(onDismiss).not.toHaveBeenCalled();
    touch('touchStart', 500, 2000);
    touch('touchMove', 560, 2016);
    touch('touchEnd', 560, 2030);
    finishExit();
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it.each([
    ['from the middle of the rows', 40, 600, 100],
    ['moving up from the top', 0, 400, 100],
    ['moving more sideways than down', 0, 520, 160],
  ])('leaves the browser its scroll %s, for as long as the finger is down', (_, top, to, x) => {
    render(<Sheet />);
    scrolled(top);
    touch('touchStart', 500, 0);
    expect(touch('touchMove', to, 100, { x }).defaultPrevented).toBe(false);
    // The rows reach their top and the finger keeps going down: still the same scroll.
    rows().scrollTop = 0;
    expect(touch('touchMove', 700, 300, { x: 100 }).defaultPrevented).toBe(false);
    expect(touch('touchEnd', 700, 400).defaultPrevented).toBe(false);
    expect(sheet().style.transform).toBe('');
  });

  it('leaves a scroll the browser already has', () => {
    render(<Sheet />);
    scrolled(0);
    touch('touchStart', 500, 0);
    touch('touchMove', 600, 100, {}, 0, false);
    expect(sheet().style.transform).toBe('');
  });

  it('keeps the page behind still when every row fits', () => {
    render(<Sheet />);
    scrolled(0, 300);
    touch('touchStart', 500, 0);
    expect(touch('touchMove', 400, 100).defaultPrevented).toBe(true);
    expect(sheet().style.transform).toBe('');
  });

  it('a second finger: a pinch before the drag starts none, one after it changes nothing', () => {
    render(<Sheet />);
    scrolled(0);
    touch('touchStart', 500, 0);
    touch('touchStart', 300, 5, { id: 1 });
    touch('touchMove', 600, 100);
    expect(sheet().style.transform).toBe('');
    touch('touchEnd', 600, 200);

    touch('touchStart', 500, 1000);
    touch('touchMove', 510, 1100);
    touch('touchMove', 530, 1200);
    touch('touchStart', 300, 1300, { id: 1 }, 1);
    touch('touchMove', 700, 1400, { id: 1 }, 1);
    expect(y()).toBe(20);
    touch('touchMove', 535, 1800);
    expect(y()).toBe(25);
  });

  it('goes back when the touch is cancelled, and a finger on the handle has it alone', () => {
    render(<Sheet />);
    scrolled(0);
    touch('touchStart', 500, 0);
    touch('touchMove', 510, 100);
    touch('touchMove', 700, 200);
    touch('touchCancel', 700, 210);
    expect(y()).toBe(0);
    fireEvent.transitionEnd(sheet());
    pointer('pointerDown', 500, 1000);
    touch('touchStart', 500, 1100);
    touch('touchMove', 600, 1200);
    expect(y()).toBe(0);
    finishExit();
    expect(onDismiss).not.toHaveBeenCalled();
  });
});

describe('useSheetDrag without rows', () => {
  it('listens to nothing but the handle', () => {
    const listen = vi.spyOn(HTMLElement.prototype, 'addEventListener');
    function Plain() {
      const drag = useSheetDrag(onDismiss);
      return (
        <div data-testid="sheet" style={drag.style}>
          <SheetHandle handleProps={drag.handleProps} />
          <button type="button">Row</button>
        </div>
      );
    }
    render(<Plain />);
    // React's own, on the root it renders into, aside.
    const own = listen.mock.contexts.filter(
      (el, i) =>
        String(listen.mock.calls[i]![0]).startsWith('touch') && sheet().contains(el as Node),
    );
    expect(own).toEqual([]);
    touch('touchStart', 500, 0);
    touch('touchMove', 700, 100);
    expect(sheet().style.transform).toBe('');
  });
});
