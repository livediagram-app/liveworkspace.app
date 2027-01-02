// The Trash in the order it goes, and the Dashboard's count of what goes at the next clean-up (one-explorer.md "The
// Trash" and "A space's Dashboard", Work Tracker 2089 and 2090): the index's order kept over every page, the rest of
// the rows left as they stand when one goes, and one number in both places that moves at once.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SpaceDash } from '@liveworkspace/index-client';
import { createFakeIndex, makeItem, type FakeIndex } from '../test/fakeClient';
import type { ExplorerView } from '../views';
import { Explorer } from './Explorer';

const NOW = Date.UTC(2026, 11, 30, 15, 0);
const DAY = 24 * 60 * 60 * 1000;

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('liveworkspace:explorer-view-mode', 'card');
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['Date'] });
  vi.setSystemTime(NOW);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const explorer = (index: FakeIndex, view: ExplorerView) => (
  <Explorer
    app="liveplanner"
    client={index.client}
    view={view}
    onNavigate={vi.fn()}
    itemHref={(i) => `/p/${i.id}`}
    onCreate={vi.fn()}
    viewerId="user_me"
    heroHidden
    teams={[{ id: 't1', name: 'Design' }]}
  />
);
const binned = (n: number, ago: number, days: number, over = {}) =>
  makeItem(n, { trashedAt: NOW - ago * DAY, purgeAt: NOW + (days - ago) * DAY, ...over });
const rowIds = () =>
  [...document.querySelectorAll('[data-trash-row]')].map((r) => r.getAttribute('data-trash-row'));
// A card's Delete Forever is in its menu, and asks first.
const deleteForever = async (card: ParentNode) => {
  fireEvent.click(card.querySelector('button[aria-label^="Menu for"]')!);
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete Forever' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Delete permanently' }));
};
const trashStat = (says: string) =>
  screen.findByRole('link', { name: new RegExp(`^Trash: .*${says}`) });
// 20 due among 101: 13 from Free, 7 trashed on Pro.
const thomas = (over = {}) => [
  ...Array.from({ length: 13 }, (_, i) => binned(i, 8, 7, over)),
  ...Array.from({ length: 7 }, (_, i) => binned(20 + i, 31, 30, over)),
  ...Array.from({ length: 81 }, (_, i) => binned(100 + i, 3, i % 2 ? 7 : 30, over)),
];

describe('the Trash’s order', () => {
  it('lists what goes soonest first, a 7 day item before an older 30 day one, in Card View and Details View', async () => {
    // item-4 goes in exactly a day, which a clock that moves on turns into "Deletes today".
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    const index = createFakeIndex({
      items: [
        binned(1, 10, 30),
        binned(2, 1, 7, { title: 'Beta' }),
        binned(3, 1, 7, { title: 'alpha' }),
        binned(4, 29, 30),
      ],
    });
    render(explorer(index, { kind: 'trash' }));
    await screen.findByRole('heading', { name: 'My Work' });
    const order = ['item-4', 'item-3', 'item-2', 'item-1'];
    // The space's name is there before its rows are read.
    await waitFor(() => expect(rowIds()).toEqual(order));
    const words = (at: string) => [...document.querySelectorAll(at)].map((m) => m.textContent);
    const left = [
      'Deletes in 1 day',
      'Deletes in 6 days',
      'Deletes in 6 days',
      'Deletes in 20 days',
    ];
    expect(words('[data-file-line]')).toEqual(left);
    fireEvent.click(screen.getByRole('button', { name: 'Details view' }));
    const table = await screen.findByRole('table', { name: 'Items in the Trash' });
    expect(
      [...table.querySelectorAll('[data-item-row]')].map((r) => r.getAttribute('data-item-row')),
    ).toEqual(order);
    expect(words('[data-days-left]')).toEqual(left);
  });

  it('keeps the order past the first page, and every other row where it stands when one is restored or deleted', async () => {
    // More than a page (200), the seed's order the due order's opposite.
    const index = createFakeIndex({
      items: Array.from({ length: 203 }, (_, i) =>
        makeItem(i, {
          teamId: 't1',
          trashedAt: NOW - i * 60_000,
          purgeAt: NOW + 7 * DAY - i * 60_000,
        }),
      ),
    });
    render(explorer(index, { kind: 'trash', team: 't1' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Show more' }));
    await waitFor(() => expect(rowIds()).toHaveLength(203));
    const order = Array.from({ length: 203 }, (_, i) => `item-${202 - i}`);
    expect(rowIds()).toEqual(order);
    const reads = index.count('listTrash');
    const stay = document.querySelector('[data-trash-row="item-0"]');
    fireEvent.click(screen.getByRole('button', { name: 'Restore Item 100' }));
    await waitFor(() => expect(rowIds()).toEqual(order.filter((id) => id !== 'item-100')));
    await deleteForever(document.querySelector('[data-trash-row="item-50"]')!);
    const left = order.filter((id) => id !== 'item-100' && id !== 'item-50');
    await waitFor(() => expect(rowIds()).toEqual(left));
    await waitFor(() => expect(index.count('deleteItem')).toBe(1));
    // The rows were never drawn again or read again, so the page keeps its scroll position.
    expect(document.querySelector('[data-trash-row="item-0"]')).toBe(stay);
    expect(index.count('listTrash')).toBe(reads);
  });
});

describe('how many go at the next clean-up', () => {
  it('says 20 of 101 on the Dashboard, as many as the Trash marks', async () => {
    const index = createFakeIndex({ items: thomas() });
    const { rerender } = render(explorer(index, { kind: 'dashboard' }));
    expect((await trashStat('go')).getAttribute('aria-label')).toBe(
      'Trash: 101, 20 go at the next clean-up',
    );
    rerender(explorer(index, { kind: 'trash' }));
    await waitFor(() => expect(rowIds()).toHaveLength(101));
    expect(screen.getAllByText('Removed at the next clean-up')).toHaveLength(20);
  });

  it('gives a due row on the card its words the whole line, with no meter', async () => {
    const index = createFakeIndex({ items: thomas() });
    render(explorer(index, { kind: 'dashboard' }));
    await trashStat('20 go');
    const row = screen.getByRole('region', { name: 'Trash' }).querySelector('[data-trash-row]')!;
    const line = row.querySelector('[data-days-left]')!;
    expect(line.textContent).toBe('Removed at the next clean-up');
    expect(line.querySelector('[aria-hidden]')).toBeNull();
  });

  it('drops at once when the card restores one, before the index answers, and comes back if it refuses', async () => {
    const index = createFakeIndex({ items: thomas() });
    render(explorer(index, { kind: 'dashboard' }));
    await trashStat('20 go');
    const card = screen.getByRole('region', { name: 'Trash' });
    let refuse!: (e: Error) => void;
    index.client.restoreItem = () => new Promise((_, no) => (refuse = no));
    fireEvent.click(within(card).getAllByRole('button', { name: /^Restore / })[0]!);
    expect(await trashStat('19 go')).toBeTruthy();
    await act(async () => refuse(new Error('no')));
    expect(await trashStat('20 go')).toBeTruthy();
  });

  it('drops at once for one deleted for good in the Trash, on the Dashboard’s kept answer', async () => {
    const index = createFakeIndex({ items: thomas() });
    const { rerender } = render(explorer(index, { kind: 'dashboard' }));
    await trashStat('20 go');
    rerender(explorer(index, { kind: 'trash' }));
    await waitFor(() => expect(rowIds()).toHaveLength(101));
    // One the Dashboard's card never showed.
    const last = [...document.querySelectorAll('[data-trash-row]')][19]!;
    await deleteForever(last);
    await waitFor(() => expect(rowIds()).toHaveLength(100));
    // The Dashboard opens on the answer it kept, its new read still out.
    const held = index.client.spaceDash;
    index.client.spaceDash = () => new Promise(() => {});
    rerender(explorer(index, { kind: 'dashboard' }));
    expect(await trashStat('19 go')).toBeTruthy();
    index.client.spaceDash = held;
  });

  it('never states a number an older index did not count', async () => {
    const index = createFakeIndex({ items: thomas() });
    const read = index.client.spaceDash;
    index.client.spaceDash = async (...args: Parameters<typeof read>) => {
      const dash: SpaceDash = await read(...args);
      delete dash.trash!.due;
      return dash;
    };
    render(explorer(index, { kind: 'dashboard' }));
    expect(await trashStat('4 or more go')).toBeTruthy();
  });
});
