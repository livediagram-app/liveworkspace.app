// @vitest-environment jsdom
// docs/specs/026-plan/board-layouts.md "What a row shows": a value cut with an ellipsis shows its whole words in the
// shared tooltip on hover (and the Type value's while its row holds focus); one that shows whole shows none, and the
// whole words stay the value's text for a screen reader.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ITEM_TYPES, type Item, type ItemTypeDef } from '@liveplanner/items';
import { planPalette } from '../plan-palette';
import { PlanBoardRow, type RowsBase } from './PlanBoardRow';
import { RowFieldCell, type RowFieldContext } from './RowFieldCell';
import { rowGrid } from './row-grid';

const LONG = 'Customer Feedback Investigation';
const task = ITEM_TYPES.find((t) => t.id === 'task')!;
const types: ItemTypeDef[] = ITEM_TYPES.map((t) => (t.id === 'task' ? { ...t, label: LONG } : t));
const item = {
  id: 'c1',
  key: 7,
  type: task.id,
  rank: 'a',
  fields: { title: 'Read the survey answers', status: 'todo', labels: ['research'] },
} as unknown as Item;
const ctx: RowFieldContext = {
  types,
  palette: planPalette('light'),
  refOf: (c) => `#${c.key}`,
  statusName: (s) => (s === 'todo' ? 'Waiting On Someone Else' : s),
  items: new Map(),
};

// jsdom lays nothing out: a cut value is one whose box is narrower than its text.
function cut(el: Element, cutShort: boolean) {
  Object.defineProperty(el, 'scrollWidth', { configurable: true, value: cutShort ? 180 : 60 });
  Object.defineProperty(el, 'clientWidth', { configurable: true, value: 60 });
}
const hover = (el: Element) => {
  fireEvent.pointerEnter(el, { pointerType: 'mouse' });
  act(() => {
    vi.advanceTimersByTime(1_000);
  });
};
const valueOf = (container: HTMLElement, text: string) =>
  Array.from(container.querySelectorAll<HTMLElement>('span.truncate')).find(
    (s) => s.textContent === text,
  )!;

// jsdom has no focus modality: answer `:focus-visible` as a browser does after a Tab.
const matches = Element.prototype.matches;
beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
    this: Element,
    selector: string,
  ) {
    return selector === ':focus-visible' || matches.call(this, selector);
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a cut value in a Rows row', () => {
  it('shows a cut type name whole in the tooltip on hover, and its whole name stays its text', () => {
    const { container } = render(<RowFieldCell field="type" item={item} done={false} ctx={ctx} />);
    const value = valueOf(container, LONG);
    expect(value.textContent).toBe(LONG);
    cut(value, true);
    hover(value);
    expect(screen.getByRole('tooltip').textContent).toBe(LONG);
  });

  it('shows no tooltip for a type name that fits', () => {
    const { container } = render(<RowFieldCell field="type" item={item} done={false} ctx={ctx} />);
    const value = valueOf(container, LONG);
    cut(value, false);
    hover(value);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('opens the cut type name while its row holds focus', () => {
    const { container, rerender } = render(
      <RowFieldCell field="type" item={item} done={false} ctx={ctx} focused={false} />,
    );
    cut(valueOf(container, LONG), true);
    expect(screen.queryByRole('tooltip')).toBeNull();
    rerender(<RowFieldCell field="type" item={item} done={false} ctx={ctx} focused />);
    expect(screen.getByRole('tooltip').textContent).toBe(LONG);
  });

  it('does the same for a cut status and a cut tag', () => {
    const status = render(<RowFieldCell field="status" item={item} done={false} ctx={ctx} />);
    const words = valueOf(status.container, 'Waiting On Someone Else');
    cut(words, true);
    hover(words);
    expect(screen.getByRole('tooltip').textContent).toBe('Waiting On Someone Else');
    cleanup();
    const labels = render(<RowFieldCell field="labels" item={item} done={false} ctx={ctx} />);
    const tag = valueOf(labels.container, 'research');
    cut(tag, false);
    hover(tag);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });
});

describe('a Rows row holding focus', () => {
  const base = {
    palette: ctx.palette,
    ctx,
    grid: rowGrid(['type'], types, false),
    ticks: false,
    canTick: false,
    touch: 'touch-pan-y',
    interactive: true,
    canMove: true,
    onPress: () => {},
    onOpen: () => {},
    onKey: () => {},
    onMenu: () => {},
    onTick: () => {},
    done: new Set<string>(),
    setup: {},
    selfId: 'me',
    presence: undefined,
    selected: new Set<string>(),
    liftedId: undefined,
    carried: new Set<string>(),
  } as unknown as RowsBase;
  const draw = () =>
    render(<PlanBoardRow item={item} base={base} placeholderBefore={undefined} />).container;

  it('opens its cut type name while its Type place is laid out, and closes it on blur', () => {
    const container = draw();
    const place = container.querySelector<HTMLElement>('[data-row-place="type"]')!;
    place.getClientRects = () => [{}] as unknown as DOMRectList;
    cut(valueOf(place, LONG), true);
    const row = screen.getByRole('listitem');
    act(() => row.focus());
    expect(screen.getByRole('tooltip').textContent).toBe(LONG);
    act(() => row.blur());
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('opens nothing while its Type place is hidden (the phone width)', () => {
    const container = draw();
    cut(valueOf(container.querySelector<HTMLElement>('[data-row-place="type"]')!, LONG), true);
    act(() => screen.getByRole('listitem').focus());
    expect(screen.queryByRole('tooltip')).toBeNull();
  });
});
