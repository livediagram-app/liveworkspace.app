// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BoardWidgetId } from '@liveplanner/items';
import { planPalette } from '../plan-palette';
import { BoardWidgetZone } from './BoardWidgetZone';

// Typing in the board's Filter one key at a time (docs/specs/026-plan/board-widgets.md "A press never reshuffles the
// row"). The zone sits in a header sized by its content: its room is the width it asks for, up to the header's cap.
// The first key brings the Filter's Save, so the Filter grows past that room. The zone used to fit at once in the old
// room, moving the Filter to the pin and back, which remounted it: only the first key landed.
afterEach(cleanup);

// The header's cap on the zone, and the widths jsdom has no layout for: each widget 100 px, the Filter 200 (234 with
// its Save), the + and Edit Widgets 28 px each, More 70 px, the compact Filter 30.
let cap = 1000;
let observers: (() => void)[] = [];
beforeEach(() => {
  cap = 1000;
  observers = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: () => void) {
        observers.push(cb);
      }
      observe() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    if (!this.hasAttribute('data-widget-zone')) return 0;
    const asked = parseFloat(this.style.width);
    return Number.isNaN(asked) ? cap : Math.min(cap, asked);
  });
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.dataset['widget'] === 'filter') return this.querySelector('[data-save]') ? 234 : 200;
    if (this.dataset['widget']) return 100;
    if (this.hasAttribute('data-widget-control')) return 28;
    if (this.hasAttribute('data-widget-more-ghost')) return 70;
    if (this.hasAttribute('data-widget-compact-ghost')) return 30;
    return 0;
  });
  return () => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  };
});

// The Filter last, as a board's set-up often has it: pinning it would move it to the zone's start.
const WIDGETS: BoardWidgetId[] = ['progress', 'wip', 'filter'];

function Board() {
  const [text, setText] = useState('');
  return (
    <BoardWidgetZone
      widgets={WIDGETS}
      canEdit
      palette={planPalette('light', {})}
      onChange={() => {}}
      labelOf={(id) => (id === 'filter' ? 'Filter' : id)}
      render={(kind, opts) =>
        kind !== 'filter' ? (
          <span>{kind}</span>
        ) : opts?.compact ? (
          <button type="button">Filter</button>
        ) : (
          <span data-widget-pressed={text ? `“${text}”` : undefined}>
            <input
              aria-label="Filter this board"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            {text ? (
              <button type="button" data-save="">
                Save
              </button>
            ) : null}
          </span>
        )
      }
    />
  );
}

const field = () =>
  screen
    .getAllByRole<HTMLInputElement>('textbox', { name: 'Filter this board' })
    .find((el) => !el.closest('[data-widget-measure]'))!;

// One key: into whatever holds the focus, as a browser types it, then the resize the Filter's growth sets off.
const press = (key: string) => {
  const el = document.activeElement as HTMLInputElement;
  fireEvent.change(el, { target: { value: el.value + key } });
  act(() => observers.forEach((o) => o()));
};

describe('typing in the Filter one key at a time', () => {
  it('keeps the focus and every key while the header gives the zone room for the Save', () => {
    render(<Board />);
    const first = field();
    first.focus();
    for (const key of 'login') press(key);
    expect(field()).toBe(first);
    expect(document.activeElement).toBe(first);
    expect(first.value).toBe('login');
    const zone = document.querySelector<HTMLElement>('[data-widget-zone]')!;
    expect(zone.hasAttribute('data-widget-zone-pinned')).toBe(false);
    // Every widget and the buttons: 100 + 100 + 234 + 56, and four gaps.
    expect(zone.style.width).toBe('514px');
  });

  it('still pins the Filter when the header cannot give the zone that room', () => {
    // Room for the Filter as it was (480) but not with its Save (514).
    cap = 490;
    render(<Board />);
    field().focus();
    press('l');
    const zone = document.querySelector<HTMLElement>('[data-widget-zone]')!;
    expect(zone.hasAttribute('data-widget-zone-pinned')).toBe(true);
    expect(field().value).toBe('l');
  });
});
