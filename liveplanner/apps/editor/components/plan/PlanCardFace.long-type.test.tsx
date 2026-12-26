// @vitest-environment jsdom
// A long type name on a Detailed card (docs/specs/026-plan/item-types.md "Card display", "A long type name"): the
// number shows whole, the Type chip alone cuts its name with an ellipsis, the whole name stays its text for a screen
// reader, and its tooltip carries the name on hover only while it is cut.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Item } from '@liveplanner/items';
import { ITEM_TYPES } from '@liveplanner/items';
import { PlanCardFace } from './PlanCardFace';
import { planPalette } from './plan-palette';
import { PlanProvider, type PlanContextValue } from './PlanContext';

const LONG = 'Customer Feedback Investigation';
const PERSON = { id: 'p', name: 'Sam Reed', color: '#2563eb' };
const item: Item = {
  id: 'item-1',
  type: 'task',
  key: 1,
  rank: 'i',
  fields: { title: 'Read the survey answers' },
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: PERSON,
  updatedBy: PERSON,
};
const TYPES = ITEM_TYPES.map((t) => (t.id === 'task' ? { ...t, label: LONG } : t));

function draw(size: 'minimal' | 'detailed' = 'detailed') {
  render(
    <PlanProvider value={{ items: new Map(), types: TYPES } as unknown as PlanContextValue}>
      <PlanCardFace
        item={item}
        palette={planPalette('light', {})}
        fields={['key', 'type']}
        size={size}
      />
    </PlanProvider>,
  );
}
const chip = () => document.querySelector<HTMLElement>('[data-type-chip]')!;
const nameSpan = () => chip().querySelector<HTMLElement>('span')!;
// jsdom lays nothing out: a cut name is one whose box is narrower than its text.
function cut(el: HTMLElement, cutShort: boolean) {
  Object.defineProperty(el, 'scrollWidth', { configurable: true, value: cutShort ? 180 : 60 });
  Object.defineProperty(el, 'clientWidth', { configurable: true, value: 60 });
}
const hover = (el: Element) => {
  fireEvent.pointerEnter(el, { pointerType: 'mouse' });
  act(() => {
    vi.advanceTimersByTime(1_000);
  });
};

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('a long type name on a Detailed card', () => {
  it('keeps the number whole and lets only the type chip give way', () => {
    draw();
    // Its prefix comes from the type's name (item-types.md "Card number prefixes").
    const number = screen.getByText('CFI-1');
    // The number never shrinks: it keeps its content width.
    expect(number.className).toContain('shrink-0');
    // The chip shrinks to the room left and cuts its name with an ellipsis, its glyph kept.
    expect(chip().className).toContain('min-w-0');
    expect(chip().className).toContain('max-w-full');
    expect(chip().className).not.toContain('shrink-0');
    expect(nameSpan().className).toContain('truncate');
    expect(chip().querySelector('svg')).toBeTruthy();
  });

  it('keeps the whole name for a screen reader', () => {
    draw();
    expect(nameSpan().textContent).toBe(LONG);
    expect(chip().textContent).toBe(LONG);
  });

  it('shows the whole name on hover while it is cut, and no tooltip while it shows whole', () => {
    draw();
    cut(nameSpan(), true);
    hover(chip());
    expect(screen.getByRole('tooltip').textContent).toBe(LONG);
    cleanup();
    draw();
    cut(nameSpan(), false);
    hover(chip());
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('draws no type chip on a Minimal card, which shows only its number', () => {
    draw('minimal');
    expect(document.querySelector('[data-type-chip]')).toBeNull();
  });
});
