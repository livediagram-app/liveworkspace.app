// Offline's own view (ThisBrowserPane.tsx, from its own chunk): what it draws without a host, its back bar's first
// step, Clear Filters on a lens that leaves nothing, and an address that asks no hand-over.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeIndex } from '../test/fakeClient';
import { writeThisBrowserStore, type ThisBrowserItem } from '../this-browser';
import type { ExplorerView } from '../views';
import { Explorer } from './Explorer';
import { useThisBrowserList, type ThisBrowserHost } from './ThisBrowser';

const APP = 'liveplanner' as const;

const local = (n: number, extra: Partial<ThisBrowserItem> = {}): ThisBrowserItem => ({
  id: `item-${n}`,
  title: `Local ${n}`,
  createdAt: 1_000 + n,
  updatedAt: 2_000 + n,
  lastOpenedAt: null,
  trashedAt: null,
  ...extra,
});

type HostBits = Omit<ThisBrowserHost, 'items' | 'itemHref'>;

function Live({
  view,
  onNavigate,
  bits,
}: {
  view: ExplorerView;
  onNavigate: (v: ExplorerView) => void;
  bits: HostBits | null;
}) {
  const items = useThisBrowserList(bits ? APP : null);
  return (
    <Explorer
      app={APP}
      client={createFakeIndex().client}
      view={view}
      onNavigate={onNavigate}
      itemHref={(item) => `/project/${item.id}`}
      onCreate={() => {}}
      viewerId="user_me"
      heroHidden
      thisBrowser={bits ? { items, itemHref: (item) => `/project/${item.id}`, ...bits } : undefined}
    />
  );
}

function page(view: ExplorerView, bits: HostBits | null = {}) {
  const onNavigate = vi.fn();
  render(<Live view={view} onNavigate={onNavigate} bits={bits} />);
  return onNavigate;
}

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('Offline’s view', () => {
  it('without a host says nothing is kept, with no New Folder and no chips', async () => {
    page({ kind: 'offline' }, null);
    expect(await screen.findByRole('heading', { name: 'Nothing kept Offline' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'New Folder' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Filters' })).toBeNull();
  });

  it('opens Change Folder on the archived item its address names, once, and drops the ask', async () => {
    writeThisBrowserStore(APP, { items: [local(1, { archivedAt: 5_000 })], folders: [] });
    window.history.replaceState(null, '', '/explorer/offline?move=item-1');
    page({ kind: 'offline' });
    expect(await screen.findByRole('dialog', { name: 'Move to folder' })).toBeTruthy();
    expect(window.location.search).toBe('');
  });

  it('goes back to its root from the back bar’s first step', async () => {
    writeThisBrowserStore(APP, {
      items: [local(1, { folderId: 'a' })],
      folders: [{ id: 'a', name: 'Trips', parentId: null, createdAt: 1, updatedAt: 1 }],
    });
    const onNavigate = page({ kind: 'offline', folder: 'a' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Trips' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(onNavigate).toHaveBeenCalledWith({ kind: 'offline' }, '/explorer/offline');
  });

  it('clears a lens that leaves nothing from the empty card', async () => {
    writeThisBrowserStore(APP, { items: [local(1)], folders: [] });
    const onNavigate = page({ kind: 'offline', q: 'made-by:ai' });
    fireEvent.click(await screen.findByRole('button', { name: 'Clear Filters' }));
    expect(onNavigate).toHaveBeenCalledWith({ kind: 'offline' }, '/explorer/offline', {
      replace: true,
    });
  });

  it('keeps the keyboard in the list when a row leaves it', async () => {
    writeThisBrowserStore(APP, { items: [local(2), local(1)], folders: [] });
    page({ kind: 'offline' });
    const archive = await screen.findByRole('button', { name: 'Move to Archived: Local 2' });
    archive.focus();
    fireEvent.click(archive);
    await waitFor(() => expect(screen.queryByText('Local 2')).toBeNull());
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Move to Archived: Local 1' }),
    );
  });

  it('hands nothing over when its address asks for nothing', async () => {
    const replace = vi.fn();
    vi.stubGlobal('location', { ...window.location, search: '', replace });
    const handOverHref = vi.fn(() => '/project/x');
    writeThisBrowserStore(APP, { items: [local(1)], folders: [] });
    page({ kind: 'offline' }, { handOverHref });
    expect(await screen.findByText('Local 1')).toBeTruthy();
    expect(handOverHref).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });

  it('makes a livehuddle Meeting Offline in the empty folder from its own row, carrying the variant', async () => {
    writeThisBrowserStore('livehuddle', {
      items: [],
      folders: [{ id: 'a', name: 'Calls', parentId: null, createdAt: 1, updatedAt: 1 }],
    });
    const create = vi.fn();
    function Huddle() {
      const items = useThisBrowserList('livehuddle');
      return (
        <Explorer
          app="livehuddle"
          client={createFakeIndex().client}
          view={{ kind: 'offline', folder: 'a' }}
          onNavigate={() => {}}
          itemHref={(item) => `/document/${item.id}`}
          onCreate={() => {}}
          viewerId="user_me"
          heroHidden
          thisBrowser={{ items, itemHref: (item) => `/document/${item.id}`, create }}
        />
      );
    }
    render(<Huddle />);
    const empty = await screen.findByRole('heading', { name: 'This folder is empty' });
    const card = empty.closest('[data-empty-state]') as HTMLElement;
    fireEvent.click(within(card).getByRole('button', { name: 'New' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Start a Meeting' }));
    expect(create).toHaveBeenCalledWith('a', 'meeting');
  });
});
