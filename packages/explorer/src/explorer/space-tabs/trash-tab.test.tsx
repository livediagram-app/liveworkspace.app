// @vitest-environment jsdom
// A space's Trash tab shows only while its Trash holds something (liveworkspace/docs/specs/004-index/one-explorer.md "A
// space's tabs", Work Tracker 1716), or while it is open (Work Tracker 2193): in My Work, a team and Offline; hidden
// until the count is known; at once when something is trashed; an empty Trash stays open, whether its address was followed
// or its last item just went; and the count comes from reads the page already makes.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ThisBrowserItem } from '../../this-browser';
import { createFakeIndex, makeItem, type FakeIndex } from '../../test/fakeClient';
import type { ExplorerView } from '../../views';
import { Explorer } from '../Explorer';
import { teamChanges } from '../../data/teamChanges';

const TEAM = { id: 't1', name: 'Design' };

function page(
  view: ExplorerView,
  index: FakeIndex,
  extra: Partial<React.ComponentProps<typeof Explorer>> = {},
) {
  const onNavigate = vi.fn();
  const out = render(
    <Explorer
      app="liveplanner"
      client={index.client}
      view={view}
      onNavigate={onNavigate}
      itemHref={(i) => `/p/${i.id}`}
      onCreate={vi.fn()}
      viewerId="user_me"
      heroHidden
      teams={[TEAM]}
      {...extra}
    />,
  );
  return { onNavigate, ...out };
}

const trashEl = () => document.querySelector<HTMLElement>('[data-space-tab="trash"]');
const binned = (n: number, extra: Parameters<typeof makeItem>[1] = {}) =>
  makeItem(n, { title: `Binned ${n}`, trashedAt: Date.now() - 1000, ...extra });

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  teamChanges.reset();
});

describe('the Trash tab (Work Tracker 1716)', () => {
  it('shows on My Work’s Dashboard while its Trash holds something, from the Dashboard’s own read', async () => {
    const index = createFakeIndex({ items: [binned(1), makeItem(2)] });
    page({ kind: 'dashboard' }, index);
    expect(await screen.findByRole('tab', { name: 'Trash' })).toBeTruthy();
    // No read of its own: the Dashboard's answer said it. The one list read is the Files count's.
    expect(index.count('spaceDash')).toBe(1);
    await waitFor(() => expect(index.count('listItems')).toBe(1));
    expect(index.count('listTrash')).toBe(0);
  });

  it('stays hidden, never drawn then taken away, while the count is unknown and when the Trash is empty', async () => {
    const index = createFakeIndex({ items: [makeItem(2)] });
    index.hold.add('spaceDash');
    page({ kind: 'dashboard' }, index);
    await screen.findByRole('tab', { name: 'Dashboard' });
    expect(trashEl()?.hidden).toBe(true);
    act(() => index.release());
    await screen.findByRole('region', { name: 'Recently Changed' });
    await waitFor(() => expect(index.count('spaceDash')).toBe(1));
    expect(trashEl()?.hidden).toBe(true);
    expect(screen.queryByRole('tab', { name: 'Trash' })).toBeNull();
  });

  it('asks for the Dashboard’s answer once, on a page opened straight on Files', async () => {
    const index = createFakeIndex({ items: [binned(1), makeItem(2)] });
    const { rerender } = page({ kind: 'all' }, index);
    expect(await screen.findByRole('tab', { name: 'Trash' })).toBeTruthy();
    expect(index.calls.filter((c) => c.method === 'spaceDash').map((c) => c.args)).toEqual([
      [{ team: null }],
    ]);
    // Opening the Dashboard draws that answer at once; Files again asks nothing more for the Trash.
    rerender(
      <Explorer
        app="liveplanner"
        client={index.client}
        view={{ kind: 'all' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        viewerId="user_me"
        heroHidden
        teams={[TEAM]}
      />,
    );
    expect(index.count('spaceDash')).toBe(1);
  });

  it('shows in a team while its Trash holds something, and keeps a Trash link on an empty one open', async () => {
    const index = createFakeIndex({ items: [binned(1, { teamId: 't1' })] });
    page({ kind: 'team', id: 't1', tab: 'files' }, index);
    const tablist = await screen.findByRole('tablist', { name: 'Design' });
    expect(await within(tablist).findByRole('tab', { name: 'Trash' })).toBeTruthy();
    cleanup();
    const empty = createFakeIndex({ items: [makeItem(2, { teamId: 't1' })] });
    const { onNavigate } = page({ kind: 'trash', team: 't1' }, empty);
    expect(await screen.findByRole('heading', { name: 'Nothing in the Trash' })).toBeTruthy();
    expect(await screen.findByRole('tab', { name: 'Trash', selected: true })).toBeTruthy();
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it('keeps My Work’s Trash link open on an empty Trash, never a blank page', async () => {
    const { onNavigate } = page({ kind: 'trash' }, createFakeIndex({ items: [makeItem(1)] }));
    expect(await screen.findByRole('heading', { name: 'Nothing in the Trash' })).toBeTruthy();
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it('stays while Which Apps narrows the Trash to apps with nothing in it', async () => {
    window.history.replaceState(null, '', '/?apps=livediagram,livedocuments');
    try {
      const index = createFakeIndex({ items: [binned(1)] });
      const { onNavigate } = page({ kind: 'trash' }, index);
      await waitFor(() => expect(index.count('listTrash')).toBe(1));
      await screen.findByRole('tab', { name: 'Trash', selected: true });
      await act(async () => {
        await new Promise((r) => setTimeout(r, 20));
      });
      expect(trashEl()?.hidden).toBe(false);
      expect(onNavigate).not.toHaveBeenCalled();
      // It holds something from another app, so it never says it is empty.
      expect(screen.queryByText('Nothing in the Trash')).toBeNull();
      expect(screen.getByRole('heading', { name: 'Nothing From These Apps' })).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Show All Apps' }));
      expect(await screen.findByRole('button', { name: 'Restore Binned 1' })).toBeTruthy();
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });

  it('says it is empty once the last item is restored, the keyboard on it, and goes on leaving it', async () => {
    const index = createFakeIndex({ items: [binned(1)] });
    const { onNavigate, rerender } = page({ kind: 'trash' }, index);
    expect(await screen.findByRole('tab', { name: 'Trash', selected: true })).toBeTruthy();
    const restore = await screen.findByRole('button', { name: 'Restore Binned 1' });
    restore.focus();
    fireEvent.click(restore);
    await waitFor(() => expect(index.count('restoreItem')).toBe(1));
    expect(await screen.findByRole('heading', { name: 'Nothing in the Trash' })).toBeTruthy();
    expect(document.activeElement?.hasAttribute('data-trash-empty')).toBe(true);
    expect(onNavigate).not.toHaveBeenCalled();
    rerender(
      <Explorer
        app="liveplanner"
        client={index.client}
        view={{ kind: 'all' }}
        onNavigate={onNavigate}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        viewerId="user_me"
        heroHidden
        teams={[TEAM]}
      />,
    );
    await waitFor(() => expect(trashEl()?.hidden).toBe(true));
  });

  it('moves the Files tab’s count with a restore from the Trash, never left at the number before it', async () => {
    const index = createFakeIndex({
      items: [makeItem(1, { title: 'Plan' }), makeItem(2, { title: 'Notes' }), binned(3)],
    });
    const filesTab = () => document.querySelector<HTMLElement>('[data-space-tab="files"]');
    const props = {
      app: 'liveplanner' as const,
      client: index.client,
      onNavigate: vi.fn(),
      itemHref: (i: { id: string }) => `/p/${i.id}`,
      onCreate: vi.fn(),
      viewerId: 'user_me',
      heroHidden: true,
      teams: [TEAM],
    };
    const { rerender } = render(<Explorer {...props} view={{ kind: 'all' }} />);
    await screen.findByText('Notes');
    await waitFor(() => expect(filesTab()?.textContent).toBe('Files2'));
    // The Trash tab draws the count Files last read, and a restore moves it at once.
    rerender(<Explorer {...props} view={{ kind: 'trash' }} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Restore Binned 3' }));
    await waitFor(() => expect(index.count('restoreItem')).toBe(1));
    await waitFor(() => expect(filesTab()?.textContent).toBe('Files3'));
    // And the Dashboard it lands on keeps it.
    rerender(<Explorer {...props} view={{ kind: 'dashboard' }} />);
    expect(await screen.findByRole('region', { name: 'Recently Changed' })).toBeTruthy();
    expect(filesTab()?.textContent).toBe('Files3');
  });

  // Work Tracker 1899: a root longer than one page was never counted, on Files nor on another tab.
  it('counts a My Work root longer than one page on its Files tab, from Files and from the Trash', async () => {
    const index = createFakeIndex({
      items: [...Array.from({ length: 250 }, (_, i) => makeItem(i + 1)), binned(900)],
    });
    const filesTab = () => document.querySelector<HTMLElement>('[data-space-tab="files"]');
    page({ kind: 'trash' }, index);
    expect(await screen.findByRole('tab', { name: 'Trash', selected: true })).toBeTruthy();
    await waitFor(() => expect(filesTab()?.textContent).toBe('Files250'));
    cleanup();
    page(
      { kind: 'all' },
      createFakeIndex({ items: Array.from({ length: 250 }, (_, i) => makeItem(i + 1)) }),
    );
    await waitFor(() => expect(filesTab()?.textContent).toBe('Files250'));
  });

  it('comes back at once when something is deleted, before the index answers, and goes if it refuses', async () => {
    const index = createFakeIndex({ items: [makeItem(1, { title: 'Plan' })] });
    page({ kind: 'all' }, index);
    await waitFor(() => expect(index.count('spaceDash')).toBe(1));
    expect(trashEl()?.hidden).toBe(true);
    index.fail.set('deleteItem', new Error('no') as never);
    index.hold.add('deleteItem');
    fireEvent.click(await screen.findByRole('button', { name: 'Menu for Plan' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete Plan' }));
    // The index has not answered: the tab shows already.
    await waitFor(() => expect(trashEl()?.hidden).toBe(false));
    act(() => index.release());
    await waitFor(() => expect(trashEl()?.hidden).toBe(true));
  });

  it('shows on Offline while this browser’s Trash holds something', async () => {
    const local = (n: number, trashedAt: number | null): ThisBrowserItem => ({
      id: `local-${n}`,
      title: `Local ${n}`,
      createdAt: 1,
      updatedAt: 2,
      lastOpenedAt: null,
      trashedAt,
    });
    const index = createFakeIndex({});
    const host = (items: ThisBrowserItem[]) => ({ items, itemHref: () => '/x' });
    page({ kind: 'offline' }, index, { thisBrowser: host([local(1, null), local(2, 5)]) });
    expect(await screen.findByRole('tab', { name: 'Trash' })).toBeTruthy();
    // Offline's count is this browser's own: no index read for it.
    expect(index.count('spaceDash')).toBe(0);
    cleanup();
    const { onNavigate } = page({ kind: 'trash', offline: true }, index, {
      thisBrowser: host([local(1, null)]),
    });
    expect(await screen.findByRole('heading', { name: 'Nothing in the Trash' })).toBeTruthy();
    expect(onNavigate).not.toHaveBeenCalled();
  });
});
