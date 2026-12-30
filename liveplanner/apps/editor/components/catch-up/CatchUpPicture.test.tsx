// @vitest-environment jsdom
// docs/specs/026-plan/catch-up.md "The layout": the keys, the chart (one button a day, arrow keys, blocks and their
// cap, hours, a phone's two to a row), the chosen day's cards with Show All, one kind's cards, and a lone change.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  ITEM_TYPES,
  catchUpColumnOrder,
  catchUpOf,
  catchUpSpans,
  type CatchUpEntry,
  type Item,
  type ItemHistoryChange,
  type PlanBoardSetup,
} from '@liveplanner/items';
import { CATCH_UP_ROWS_FIRST } from './CatchUpCards';
import { CatchUpPicture } from './CatchUpPicture';
import { columnLabel, columnName, columnTitle } from './catch-up-words';

const HOUR = 3_600_000;
const at = (day: number, hour = 12) => new Date(2026, 11, day, hour).getTime();
// Thursday 17 December 2026, 15:00 local.
const NOW = at(17, 15);
const SAM = { id: 'p-sam', name: 'Sam', color: '#2563eb' };
const NAMES = new Map([
  ['todo', 'To Do'],
  ['doing', 'Doing'],
  ['done', 'Done'],
]);
const ORDER = catchUpColumnOrder([
  {
    columns: [...NAMES].map(([id, name]) => ({ id, name, status: id, done: id === 'done' })),
  } as unknown as PlanBoardSetup,
]);
let seq = 0;
beforeEach(() => {
  seq = 0;
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
const card = (status: string, fields: Item['fields'] = {}): Item => {
  seq += 1;
  return {
    id: `c${seq}`,
    type: 'task',
    key: seq,
    rank: `r${seq}`,
    fields: { title: `Card ${seq}`, status, ...fields },
    rev: 1,
    createdBy: SAM,
    updatedBy: SAM,
    createdAt: 0,
    updatedAt: 0,
  };
};
const FINISH: ItemHistoryChange = { kind: 'moved', from: 'doing', to: 'done' };
const BACK: ItemHistoryChange = { kind: 'moved', from: 'done', to: 'doing' };
const entry = (it: Item, when: number, change: ItemHistoryChange, name = 'Ali'): CatchUpEntry => ({
  itemId: it.id,
  at: when,
  by: { name, color: '#dc2626' },
  changes: [change],
});

function show(
  items: Item[],
  entries: CatchUpEntry[],
  { comments = [] as { itemId: string; at: number }[], since = at(14, 9), phone = false } = {},
) {
  const map = new Map(items.map((i) => [i.id, i]));
  const onOpen = vi.fn();
  const catchUp = catchUpOf({
    entries,
    comments: comments.map((c) => ({ ...c, by: { name: 'Kim', color: '#16a34a' } })),
    items: map,
    order: ORDER,
    since,
    now: NOW,
  });
  const words = {
    statusNames: NAMES,
    statusPhases: new Map([
      ['todo', 'todo' as const],
      ['doing', 'doing' as const],
      ['done', 'done' as const],
    ]),
    types: ITEM_TYPES,
    type: undefined,
    items: map,
  };
  render(
    <CatchUpPicture
      catchUp={catchUp}
      since={since}
      phone={phone}
      ctx={{ items: map, types: ITEM_TYPES, words, now: NOW, onOpen }}
    />,
  );
  return { onOpen };
}
const columns = () => [...document.querySelectorAll<HTMLButtonElement>('[data-catch-up-column]')];
const rows = () => [...document.querySelectorAll<HTMLButtonElement>('[data-catch-up-row]')];
const blocks = (el: Element) =>
  [...el.querySelectorAll('[data-catch-up-block]')].map((b) =>
    b.getAttribute('data-catch-up-block'),
  );

describe('the chart', () => {
  it('draws a button a day named in full, blocks nearest the line first, and opens on the newest day with changes', () => {
    const fin = card('done');
    const back = card('doing');
    const late = card('todo', { due: '2026-12-15' });
    const made = card('todo');
    show(
      [fin, back, late, made],
      [
        entry(fin, at(16), FINISH),
        entry(made, at(16), { kind: 'created', status: 'todo' }),
        entry(back, at(16), BACK),
      ],
      { comments: [{ itemId: fin.id, at: at(16) }] },
    );
    const [mon, , wed, today] = columns();
    expect(columns()).toHaveLength(4);
    expect(wed!.getAttribute('aria-label')).toMatch(
      /^Wednesday .*16.*: 2 moving along, 2 needing a look, 1 comment$/,
    );
    expect(mon!.getAttribute('aria-label')).toMatch(/: nothing changed$/);
    expect(today!.getAttribute('aria-label')).toMatch(/^Today, Thursday .*17/);
    expect(columns().map((c) => c.getAttribute('aria-pressed'))).toEqual([
      'false',
      'false',
      'true',
      'false',
    ]);
    expect(blocks(wed!)).toEqual(['finished', 'new', 'back', 'overdue']);
    // Under seven columns a block carries its card's number.
    expect(wed!.textContent).toContain('1');
    expect(wed!.textContent).toContain('Wed 16');
    expect(today!.textContent).toContain('Today');
  });

  it('chooses a day by press and by arrow keys, one Tab stop, Home and End to the ends', () => {
    const a = card('done');
    const b = card('done');
    show([a, b], [entry(a, at(14), FINISH), entry(b, at(17), FINISH)]);
    const group = screen.getByRole('group', { name: 'Changes by day' });
    const stops = () => columns().filter((c) => c.tabIndex === 0);
    expect(stops()).toEqual([columns()[3]]);
    fireEvent.click(columns()[0]!);
    expect(columns()[0]!.getAttribute('aria-pressed')).toBe('true');
    expect(rows().map((r) => r.dataset['catchUpRow'])).toEqual([a.id]);
    const step = (key: string, i: number) => {
      fireEvent.keyDown(group, { key });
      expect(document.activeElement).toBe(columns()[i]);
      expect(columns()[i]!.getAttribute('aria-pressed')).toBe('true');
      expect(stops()).toHaveLength(1);
    };
    step('ArrowRight', 1);
    expect(screen.getByText('Nothing changed then.')).toBeTruthy();
    step('End', 3);
    step('ArrowRight', 3);
    step('ArrowLeft', 2);
    step('Home', 0);
    step('ArrowLeft', 0);
    // Other keys, and chords, are left alone.
    fireEvent.keyDown(group, { key: 'a' });
    fireEvent.keyDown(group, { key: 'ArrowRight', metaKey: true });
    expect(columns()[0]!.getAttribute('aria-pressed')).toBe('true');
  });

  it('caps a tall column on both sides with the count of the rest', () => {
    const done = Array.from({ length: 42 }, () => card('done'));
    const back = Array.from({ length: 10 }, () => card('doing'));
    show(
      [...done, ...back],
      [...done.map((c) => entry(c, at(17), FINISH)), ...back.map((c) => entry(c, at(17), BACK))],
    );
    const today = columns()[3]!;
    expect(blocks(today)).toHaveLength(16);
    expect(today.querySelector('[data-catch-up-more="above"]')!.textContent).toBe('+34');
    expect(today.querySelector('[data-catch-up-more="below"]')!.textContent).toBe('+2');
    expect(today.getAttribute('aria-label')).toContain('42 moving along, 10 needing a look');
  });

  it('puts blocks two to a row, icons alone, with seven days, or five on a phone', () => {
    const c = card('done');
    show([c], [entry(c, at(17), FINISH)], { since: at(11, 0) });
    expect(columns()).toHaveLength(7);
    expect(document.querySelector('[data-catch-up-block]')!.textContent).toBe('');
    expect(document.querySelector('[data-catch-up-block]')!.className).toContain('w-[calc(50%');
    cleanup();
    show([c], [entry(c, at(17), FINISH)], { since: at(13, 0), phone: true });
    expect(columns()).toHaveLength(5);
    expect(document.querySelector('[data-catch-up-block]')!.textContent).toBe('');
    cleanup();
    // Four columns on a phone still have room for the card's number.
    show([c], [entry(c, at(17), FINISH)], { phone: true });
    expect(document.querySelector('[data-catch-up-block]')!.textContent).toMatch(/1$/);
    cleanup();
    show([c], [entry(c, at(17), FINISH)]);
    expect(document.querySelector('[data-catch-up-block]')!.textContent).toMatch(/1$/);
  });

  it('leaves out the part under the line when nothing needs a look', () => {
    const c = card('done');
    show([c], [entry(c, at(17), FINISH)]);
    const parts = columns()[3]!.children.length;
    cleanup();
    const back = card('doing');
    show([back], [entry(back, at(17), BACK)]);
    expect(columns()[3]!.children.length).toBe(parts + 1);
  });

  it('draws hours for a range under a day', () => {
    const c = card('done');
    show([c], [entry(c, at(17, 14), FINISH)], { since: at(17, 11) });
    expect(screen.getByRole('group', { name: 'Changes by hour' })).toBeTruthy();
    expect(columns()).toHaveLength(5);
    expect(columns()[4]!.textContent).toBe('Now');
    expect(columns()[4]!.getAttribute('aria-label')).toBe('Now: nothing changed');
    expect(columns()[3]!.getAttribute('aria-label')).toMatch(
      /^(14:00 to 15:00|2\sPM to 3\sPM): 1 moving along$/,
    );
  });

  it('scrolls to its chosen day when the days do not fit', () => {
    const wide = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(44);
    const left = vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return 16 + Number(this.dataset['catchUpColumn'] ?? 0) * 50;
    });
    const room = vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(400);
    const c = card('done');
    show([c], [entry(c, at(17), FINISH)], { since: NOW - 30 * 24 * HOUR });
    const track = screen.getByRole('group', { name: 'Changes by day' });
    expect(columns()).toHaveLength(31);
    expect(track.scrollLeft).toBe(16 + 30 * 50 + 44 + 16 - 400);
    fireEvent.keyDown(track, { key: 'Home' });
    expect(track.scrollLeft).toBe(0);
    for (const spy of [wide, left, room]) spy.mockRestore();
  });
});

describe('the keys', () => {
  it('lists a kind’s cards across every day, and goes back on a second press or a day', () => {
    const a = card('done');
    const b = card('done');
    const back = card('doing');
    show(
      [a, b, back],
      [entry(a, at(14), FINISH), entry(b, at(17), FINISH), entry(back, at(15), BACK)],
      {
        comments: [
          { itemId: a.id, at: at(16) },
          { itemId: a.id, at: at(17) },
        ],
      },
    );
    const above = within(screen.getByRole('group', { name: 'Moving along' }));
    // Only kinds that have something.
    expect(above.getAllByRole('button').map((k) => k.textContent)).toEqual(['2 Finished']);
    const below = within(screen.getByRole('group', { name: /Needing a look/ }));
    expect(below.getAllByRole('button').map((k) => k.textContent)).toEqual([
      '1 Moved Back',
      '2 Comments',
    ]);
    const key = above.getByRole('button', { name: '2 Finished' });
    fireEvent.click(key);
    expect(key.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('heading', { name: 'Finished 2 cards' })).toBeTruthy();
    expect(rows().map((r) => r.dataset['catchUpRow'])).toEqual([b.id, a.id]);
    expect(columns().every((c) => c.getAttribute('aria-pressed') === 'false')).toBe(true);
    fireEvent.click(key);
    expect(screen.getByRole('heading', { name: /^Today 2 cards/ })).toBeTruthy();
    fireEvent.click(below.getByRole('button', { name: '2 Comments' }));
    expect(screen.getByRole('heading', { name: 'Discussed 1 card' })).toBeTruthy();
    fireEvent.click(columns()[1]!);
    expect(screen.getByRole('heading', { name: /^Tuesday .*15.* 1 card$/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: '2 Comments' }).getAttribute('aria-pressed')).toBe(
      'false',
    );
  });
});

describe('the cards', () => {
  it('opens a large day short, and every card is a press away behind Show All', () => {
    const done = Array.from({ length: 17 }, () => card('done'));
    const back = card('doing');
    const { onOpen } = show(
      [...done, back],
      [...done.map((c) => entry(c, at(17), FINISH)), entry(back, at(17, 9), BACK)],
    );
    expect(rows()).toHaveLength(CATCH_UP_ROWS_FIRST);
    // The card that needs a look is not pushed down by the 17.
    expect(rows()[0]!.dataset['catchUpRow']).toBe(back.id);
    fireEvent.click(screen.getByRole('button', { name: 'Show All 18' }));
    expect(rows()).toHaveLength(18);
    expect(screen.queryByRole('button', { name: /Show All/ })).toBeNull();
    expect(document.activeElement).toBe(rows()[CATCH_UP_ROWS_FIRST]);
    fireEvent.click(rows()[17]!);
    expect(onOpen).toHaveBeenCalledWith(rows()[17]!.dataset['catchUpRow']);
  });

  it('shows one card over the first few rather than a button as tall', () => {
    const done = Array.from({ length: CATCH_UP_ROWS_FIRST + 1 }, () => card('done'));
    show(
      done,
      done.map((c) => entry(c, at(17), FINISH)),
    );
    expect(rows()).toHaveLength(CATCH_UP_ROWS_FIRST + 1);
  });

  it('says what happened, when and who: up to three faces, how late, and marks for a flag and for Automation', () => {
    const busy = card('todo', { title: '' });
    const late = card('todo', { due: '2026-12-16', assignee: SAM });
    const flagged = card('todo', { flagged: true });
    show(
      [busy, late, flagged],
      [
        ...['A', 'B', 'C', 'D'].map((n, i) =>
          entry(busy, at(17, 9 + i), { kind: 'moved', from: 'todo', to: 'doing' }, n),
        ),
        { ...entry(flagged, at(17, 13), { kind: 'flagged' }, 'Rule'), tag: 'automation' },
      ],
    );
    const [first, second, third] = rows();
    expect(first!.getAttribute('aria-label')).toMatch(
      /Card 2, Due .*16.*, 1 day late, assigned to Sam$/,
    );
    expect(first!.textContent).toMatch(/1 day late/);
    expect(second!.textContent).toMatch(/ · Flagged · 2h ago/);
    expect(second!.querySelector('[data-automation-disc]')).toBeTruthy();
    expect(third!.getAttribute('aria-label')).toMatch(
      /Untitled card, To Do → Doing, by 4 people, 3h ago/,
    );
    expect(third!.querySelector('[data-catch-up-faces]')!.children).toHaveLength(3);
  });

  it('draws a lone change as one larger card under a band naming it', () => {
    const c = card('done');
    const { onOpen } = show([c], [entry(c, at(17), FINISH)]);
    const lone = document.querySelector<HTMLButtonElement>('[data-catch-up-single]')!;
    expect(lone.textContent).toMatch(/^Finished/);
    expect(columns()).toHaveLength(4);
    fireEvent.click(lone);
    expect(onOpen).toHaveBeenCalledWith(c.id);
    cleanup();
    const flagged = card('todo', { flagged: true });
    show([flagged], [entry(flagged, at(17), { kind: 'flagged' })]);
    expect(document.querySelector('[data-catch-up-single]')!.textContent).toMatch(/^Flagged/);
  });

  it('draws 500 changes on a plan of 2,000 cards quickly, in few elements', () => {
    const items = Array.from({ length: 2_000 }, () => card('done'));
    const entries = items.slice(0, 500).map((c, i) => entry(c, NOW - (i % 70) * HOUR, FINISH));
    const ms = cpuMsOf(() => show(items, entries));
    expect(rows()).toHaveLength(CATCH_UP_ROWS_FIRST);
    expect(document.querySelectorAll('[data-catch-up-block]').length).toBeLessThanOrEqual(32);
    expect(ms).toBeLessThan(cpuBudgetMs(400));
  });
});

describe('a column’s words', () => {
  it('names days and hours short in the band and in full over the list', () => {
    const [first] = catchUpSpans(at(14), NOW);
    expect(columnName(first!)).toBe('Mon 14');
    expect(columnTitle(first!)).toMatch(/^Monday (14 December|December 14)$/);
    const [hour] = catchUpSpans(at(17, 6), at(17, 9));
    expect(columnName(hour!)).toMatch(/^(06:00|6\sAM)$/);
    expect(columnTitle(hour!)).toMatch(/^(06:00 to 07:00|6\sAM to 7\sAM)$/);
    const empty = { above: [], below: [], rows: [], comments: 2 };
    expect(columnLabel({ ...first!, ...empty })).toMatch(/: 2 comments$/);
  });
});
