// Card View and Details View, the two ways to see files (one-explorer.md "Card View and Details View", Work Tracker
// 2192): cards by default, everywhere files are listed, and for anyone whose browser still holds the List View that went.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExplorerView } from '../views';
import { createFakeIndex, makeItem, type FakeIndex } from '../test/fakeClient';
import { Explorer } from './Explorer';
import { VIEW_MODE_KEY } from './useViewMode';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const NOW = Date.now();
const LEGACY = ['liveplanner:explorer-view', 'livediagram:explorer-view'];

const seeded = () =>
  createFakeIndex({
    items: [
      makeItem(1, { title: 'Mine', lastOpenedAt: 5 }),
      makeItem(2, { title: 'Theirs', teamId: 't1' }),
      makeItem(3, { title: 'Binned', trashedAt: NOW - 2 * DAY, purgeAt: NOW + 5 * DAY + HOUR }),
      makeItem(4, { title: 'Going', trashedAt: NOW - 6 * DAY, purgeAt: NOW + DAY + HOUR }),
      makeItem(5, { title: 'Kept', archivedAt: NOW - 3 * DAY }),
      makeItem(6, { title: 'Older', archivedAt: NOW - 9 * DAY, archivedAlone: true }),
    ],
  });

function page(index: FakeIndex, view: ExplorerView, onViewToggled = vi.fn()) {
  render(
    <Explorer
      app="liveplanner"
      client={index.client}
      view={view}
      onNavigate={vi.fn()}
      itemHref={(i) => `/p/${i.id}`}
      onCreate={vi.fn()}
      viewerId="user_me"
      teams={[{ id: 't1', name: 'Design' }]}
      onViewToggled={onViewToggled}
      heroHidden
    />,
  );
  return onViewToggled;
}

const toggle = () => screen.findByRole('group', { name: 'View mode' });
const pressed = (group: HTMLElement) =>
  within(group)
    .getAllByRole('button')
    .filter((b) => b.getAttribute('aria-pressed') === 'true')
    .map((b) => b.getAttribute('aria-label'));
const card = (n: number) => document.querySelector(`[data-item-card="item-${n}"]`);
const row = (n: number) => document.querySelector<HTMLElement>(`[data-item-row="item-${n}"]`);
const shelfIds = () =>
  [...document.querySelectorAll('[data-item-row]')].map((r) => r.getAttribute('data-item-row'));

// Every place files are listed in a chosen view, and an item it lists.
const PLACES: [string, ExplorerView, number][] = [
  ['their own space', { kind: 'all' }, 1],
  ['Recent', { kind: 'recent' }, 1],
  ['a team', { kind: 'team', id: 't1', tab: 'files' }, 2],
  ['the Trash', { kind: 'trash' }, 3],
  ['an Archive', { kind: 'archived', team: null }, 5],
  ['Archived', { kind: 'archived' }, 5],
];

describe('Card View and Details View', () => {
  beforeEach(() => localStorage.clear());

  it.each(PLACES)('are the two offered in %s, cards first', async (_, view, item) => {
    page(seeded(), view);
    await waitFor(() => expect(card(item)).toBeTruthy());
    const group = await toggle();
    expect(
      within(group)
        .getAllByRole('button')
        .map((b) => b.getAttribute('aria-label')),
    ).toEqual(['Card view', 'Details view']);
    expect(pressed(group)).toEqual(['Card view']);
    fireEvent.click(within(group).getByRole('button', { name: 'Details view' }));
    await waitFor(() => expect(row(item)).toBeTruthy());
    expect(card(item)).toBeNull();
    expect(localStorage.getItem(VIEW_MODE_KEY)).toBe('details');
  });

  it.each(PLACES)('show cards in %s to someone with List View saved', async (_, view, item) => {
    localStorage.setItem(VIEW_MODE_KEY, 'list');
    const onViewToggled = page(seeded(), view);
    await waitFor(() => expect(card(item)).toBeTruthy());
    expect(pressed(await toggle())).toEqual(['Card view']);
    // Nothing is written, and nothing counted, until they choose.
    expect(localStorage.getItem(VIEW_MODE_KEY)).toBe('list');
    expect(onViewToggled).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Card view' }));
    expect(localStorage.getItem(VIEW_MODE_KEY)).toBe('card');
    expect(onViewToggled).not.toHaveBeenCalled();
  });

  it.each(LEGACY)('read a list saved under %s as cards', async (key) => {
    localStorage.setItem(key, 'list');
    page(seeded(), { kind: 'all' });
    await waitFor(() => expect(card(1)).toBeTruthy());
    expect(localStorage.getItem(VIEW_MODE_KEY)).toBeNull();
  });
});

describe('Details View in a space’s Trash and Archive', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(VIEW_MODE_KEY, 'details');
    localStorage.setItem('liveworkspace:explorer-details-sort', 'name:asc');
  });

  it('opens the Trash on what goes soonest, sorts by a header, and keeps that sort nowhere', async () => {
    page(seeded(), { kind: 'trash' });
    await waitFor(() => expect(shelfIds()).toEqual(['item-4', 'item-3']));
    const table = screen.getByRole('table', { name: 'Items in the Trash' });
    const headers = within(table)
      .getAllByRole('columnheader')
      .map((h) => h.textContent);
    expect(headers).toEqual(['Name', 'Type', 'Size', 'Deleted', 'Time Left', 'Actions']);
    expect(row(4)!.querySelector('[data-days-soon]')!.textContent).toBe('Deletes in 1 day');
    fireEvent.click(within(table).getByRole('button', { name: 'Name' }));
    expect(shelfIds()).toEqual(['item-3', 'item-4']);
    fireEvent.click(within(table).getByRole('button', { name: 'Deleted' }));
    expect(shelfIds()).toEqual(['item-3', 'item-4']);
    fireEvent.click(within(table).getByRole('button', { name: 'Deleted' }));
    expect(shelfIds()).toEqual(['item-4', 'item-3']);
    expect(localStorage.getItem('liveworkspace:explorer-details-sort')).toBe('name:asc');
  });

  it('moves the keyboard to the next row when one is restored', async () => {
    page(seeded(), { kind: 'trash' });
    const restore = await screen.findByRole('button', { name: 'Restore Going' });
    restore.focus();
    await act(async () => void fireEvent.click(restore));
    await waitFor(() => expect(shelfIds()).toEqual(['item-3']));
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Restore Binned');
  });

  it('lists the Archive newest first, with Bring Back, its menu and who can see one', async () => {
    const index = seeded();
    page(index, { kind: 'archived', team: null });
    await waitFor(() => expect(shelfIds()).toEqual(['item-5', 'item-6']));
    expect(screen.getByRole('columnheader', { name: 'Archived' })).toBeTruthy();
    expect(row(6)!.textContent).toContain('Only you can see it');
    expect(row(5)!.textContent).not.toContain('Only you can see it');
    fireEvent.click(within(row(5)!).getByRole('button', { name: 'Menu for Kept' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Rename' }));
    expect(await screen.findByRole('textbox', { name: 'Rename Kept' })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Rename Kept' }), { key: 'Escape' });
    fireEvent.click(await screen.findByRole('button', { name: 'Bring Back Kept' }));
    await waitFor(() => expect(shelfIds()).toEqual(['item-6']));
  });
});
