// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRef } from 'react';
import { STRIP_SIDE_SPACE_PX } from '../canvas/menu-join';
import {
  barFold,
  quickFold,
  useBarFold,
  useBarFolds,
  type BarFolds,
  type BarMeasure,
  type QuickMeasure,
} from './useBarFold';

// docs/specs/007-editor/toolbar-layout.md "The strip's room": a category bar still wider than its room once its names
// are gone shows its first categories and folds the rest behind More, so the strip never runs under the menu box.

// Ten 36px buttons with 2px between, from 8px in; Search and padding past the last.
const BUTTON = 36;
const ends = Array.from({ length: 10 }, (_, i) => 8 + (i + 1) * BUTTON + i * 2);
const whole: BarMeasure = { ends, trailing: 60, button: BUTTON };
const width = ends.at(-1)! + whole.trailing;

describe('barFold', () => {
  it('shows every category while the whole strip fits its room', () => {
    expect(barFold(whole, width)).toBeNull();
    expect(barFold(whole, 2000)).toBeNull();
  });

  it('folds from the end, leaving room for More', () => {
    const shown = barFold(whole, width - 1)!;
    // A pixel short: More takes the last category's place.
    expect(shown).toBe(9);
    // What shows, More and the trailing part fit the room.
    expect(ends[shown - 1]! + BUTTON + whole.trailing).toBeLessThanOrEqual(width - 1);
  });

  it('never runs past its room, however narrow', () => {
    for (let room = 0; room < width; room += 7) {
      const shown = barFold(whole, room)!;
      expect(shown).toBeGreaterThanOrEqual(0);
      if (shown > 0) expect(ends[shown - 1]! + BUTTON + whole.trailing).toBeLessThanOrEqual(room);
    }
  });

  it('shows nothing to fold with no categories', () => {
    expect(barFold({ ends: [], trailing: 60, button: BUTTON }, 10)).toBeNull();
  });
});

// Work Tracker 2181: five 36px quick tools from 60px in, 6px before the bar, so the bar starts at 246.
const quick: QuickMeasure = { ends: [96, 132, 168, 204, 240], barStart: 246 };
const allFolded = quick.barStart + BUTTON + whole.trailing;

describe('quickFold', () => {
  it('keeps every quick tool while they fit with More and Search', () => {
    expect(quickFold(quick, whole, allFolded)).toBeNull();
    expect(quickFold({ ends: [], barStart: 60 }, whole, 10)).toBeNull();
  });

  it('folds from the last, one for each tool’s width the room is short', () => {
    expect(quickFold(quick, whole, allFolded - 1)).toBe(4);
    expect(quickFold(quick, whole, allFolded - 36)).toBe(4);
    expect(quickFold(quick, whole, allFolded - 37)).toBe(3);
    expect(quickFold(quick, whole, 0)).toBe(0);
  });

  it('never runs past its room while any shows, and comes back in the reverse order', () => {
    let last = 0;
    for (let room = 0; room < allFolded; room += 5) {
      const shown = quickFold(quick, whole, room)!;
      if (shown > 0) expect(quick.ends[shown - 1]! + 6 + BUTTON + 60).toBeLessThanOrEqual(room);
      expect(shown).toBeGreaterThanOrEqual(last);
      last = shown;
    }
  });
});

// The hook, at a 700px window beside a docked Contents: the joined menu box takes the strip's left.
let fire: () => void = () => {};
const MENU_RIGHT = 260;

beforeEach(() => {
  globalThis.ResizeObserver = class {
    constructor(cb: () => void) {
      fire = cb;
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  const menu = document.createElement('div');
  menu.setAttribute('data-toolbar-menu', '');
  menu.setAttribute('data-menu-joined', '');
  vi.spyOn(menu, 'getBoundingClientRect').mockImplementation(
    () => new DOMRect(12, 12, MENU_RIGHT - 12, 44),
  );
  document.body.append(menu);
});

afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

function Strip({
  enabled = true,
  categories = 'a|b',
  scale = 1,
  onShown,
}: {
  enabled?: boolean;
  categories?: string;
  scale?: number;
  onShown: (n: number | null) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const shown = useBarFold(ref, { enabled, categoriesKey: categories, scale });
  onShown(shown);
  const count = shown ?? ends.length;
  return (
    <div
      ref={(el) => {
        ref.current = el;
        if (el) el.getBoundingClientRect = () => new DOMRect(0, 12, width, 50);
      }}
    >
      {ends.slice(0, count).map((end, i) => (
        <button
          key={i}
          data-category-bar-button=""
          ref={(el) => {
            if (el) el.getBoundingClientRect = () => new DOMRect(end - BUTTON, 12, BUTTON, 36);
          }}
        />
      ))}
      {shown === null ? null : <button data-category-bar-button="" data-category-bar-more="" />}
    </div>
  );
}

const at = (w: number) => {
  vi.stubGlobal('innerWidth', w);
  act(() => fire());
};

describe('useBarFold', () => {
  it('keeps every category with room, and folds beside the joined menu', () => {
    vi.stubGlobal('innerWidth', 1440);
    const seen: (number | null)[] = [];
    render(<Strip onShown={(n) => seen.push(n)} />);
    expect(seen.at(-1)).toBeNull();
    at(700);
    const shown = seen.at(-1)!;
    expect(shown).not.toBeNull();
    // The room beside the joined menu box: the window less its right edge and the 8px gap, and a gap on the right.
    const room = 700 - MENU_RIGHT - 8 - 8;
    expect(ends[shown - 1]! + BUTTON + whole.trailing).toBeLessThanOrEqual(room);
    // Room again: every category comes back.
    at(1440);
    expect(seen.at(-1)).toBeNull();
  });

  it('measures afresh for other categories, and is off when disabled', () => {
    vi.stubGlobal('innerWidth', 700);
    const seen: (number | null)[] = [];
    const { rerender } = render(<Strip onShown={(n) => seen.push(n)} />);
    expect(seen.at(-1)).not.toBeNull();
    rerender(<Strip categories="c|d" onShown={(n) => seen.push(n)} />);
    act(() => fire());
    expect(seen.at(-1)).not.toBeNull();
    rerender(<Strip enabled={false} onShown={(n) => seen.push(n)} />);
    expect(seen.at(-1)).toBeNull();
  });
});

// The same strip with five quick tools ahead of the categories, as livediagram's Quick Pick is.
describe('useBarFolds', () => {
  const QUICK_PX = quick.barStart - 8;
  function QuickStrip({ onFolds }: { onFolds: (f: BarFolds) => void }) {
    const ref = useRef<HTMLDivElement>(null);
    const folds = useBarFolds(ref, { enabled: true, categoriesKey: 'a', scale: 1 });
    onFolds(folds);
    const at = (right: number, w: number) => (el: HTMLElement | null) => {
      if (el) el.getBoundingClientRect = () => new DOMRect(right - w, 12, w, 36);
    };
    return (
      <div
        data-strip-between=""
        ref={(el) => {
          ref.current = el;
          if (el) el.getBoundingClientRect = () => new DOMRect(0, 12, QUICK_PX + width, 50);
        }}
      >
        {quick.ends.slice(0, folds.quick ?? 5).map((end) => (
          <span key={end} data-category-bar-quick="" ref={at(end, BUTTON)} />
        ))}
        {ends.slice(0, folds.shown ?? ends.length).map((end) => (
          <button key={end} data-category-bar-button="" ref={at(QUICK_PX + end, BUTTON)} />
        ))}
      </div>
    );
  }

  it('folds the categories first, then the quick tools, and brings them back the other way', () => {
    document.querySelector('[data-toolbar-menu]')!.removeAttribute('data-menu-joined');
    // The gap: the window less the menu box and its space, and the 12px inset on the right.
    const windowFor = (room: number) => room + MENU_RIGHT + STRIP_SIDE_SPACE_PX + 12;
    vi.stubGlobal('innerWidth', windowFor(2000));
    const seen: BarFolds[] = [];
    render(<QuickStrip onFolds={(f) => seen.push(f)} />);
    const answers = () => {
      const all = [2000, allFolded + 40, allFolded, allFolded - 1, allFolded - 80, 60];
      const down = all.map((room) => {
        at(windowFor(room));
        return seen.at(-1)!;
      });
      const up = all.toReversed().map((room) => {
        at(windowFor(room));
        return seen.at(-1)!;
      });
      expect(up.toReversed()).toEqual(down);
      return down;
    };
    expect(answers()).toEqual([
      { shown: null, quick: null },
      { shown: 1, quick: null },
      { shown: 0, quick: null },
      { shown: 0, quick: 4 },
      { shown: 0, quick: 2 },
      { shown: 0, quick: 0 },
    ]);
  });

  it('counts on the mode switch’s name giving way before a quick tool does', () => {
    const menu = document.querySelector<HTMLElement>('[data-toolbar-menu]')!;
    menu.removeAttribute('data-menu-joined');
    vi.stubGlobal('innerWidth', allFolded - 40 + MENU_RIGHT + STRIP_SIDE_SPACE_PX + 12);
    const seen: BarFolds[] = [];
    render(<QuickStrip onFolds={(f) => seen.push(f)} />);
    expect(seen.at(-1)).toEqual({ shown: 0, quick: 3 });
    menu.dataset.menuNameRoom = '40';
    act(() => fire());
    expect(seen.at(-1)).toEqual({ shown: 0, quick: null });
  });
});
