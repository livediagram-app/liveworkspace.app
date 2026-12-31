// @vitest-environment jsdom
// Offline's Archive on liveworkspace.app (liveworkspace/docs/specs/004-index/one-explorer.md "Offline on
// liveworkspace.app", Work Tracker 2080), whose host lists the apps' pointers and can't write their storage: the tab, the
// sidebar's row and Archived while only archived files are kept, each verb the host's own, another browser's shown and
// never acted on, nothing archived anywhere else, and a list still read or never reached never called empty.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import type { ThisBrowserItem } from '../this-browser';
import type { ExplorerView } from '../views';
import { Explorer } from './Explorer';
import type { ThisBrowserHost } from './ThisBrowser';

const kept = (id: string, extra: Partial<ThisBrowserItem> = {}): ThisBrowserItem => ({
  id,
  title: `File ${id}`,
  createdAt: 2_000,
  updatedAt: 2_000,
  lastOpenedAt: null,
  trashedAt: null,
  ...extra,
});
const put = (id: string) => kept(id, { archivedAt: 2_000 });

function page(
  view: ExplorerView,
  host: Partial<ThisBrowserHost>,
  index = createFakeIndex({ items: [] }),
) {
  const onNavigate = vi.fn();
  const thisBrowser: ThisBrowserHost = {
    items: [],
    itemHref: (item) => `https://app.test/project/${item.id}`,
    elsewhere: true,
    appOf: () => 'livediagram',
    unavailable: (item) => (item.id.startsWith('far') ? 'Offline on another browser' : null),
    remove: vi.fn(),
    archive: vi.fn(),
    move: vi.fn(),
    bringBack: vi.fn(),
    ...host,
  };
  render(
    <Explorer
      app="liveplanner"
      client={index.client}
      view={view}
      onNavigate={onNavigate}
      itemHref={(item) => `/project/${item.id}`}
      onCreate={() => {}}
      viewerId="user_me"
      heroHidden
      thisBrowser={thisBrowser}
    />,
  );
  return { onNavigate, thisBrowser };
}

const offlineRow = () =>
  within(screen.getByRole('navigation', { name: 'Sections' })).queryByRole('treeitem', {
    name: /^Offline/,
  });
const tab = () => document.querySelector<HTMLElement>('[data-space-tab="archive"]');
const ARCHIVE = { kind: 'archived', offline: true } as const;

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe('Offline with only archived files', () => {
  it('keeps its row, with no count, and its Archive tab, and says nothing is in Files', async () => {
    page({ kind: 'offline' }, { items: [put('a')] });
    expect(await screen.findByRole('tab', { name: 'Archive' })).toBeTruthy();
    expect(offlineRow()).toBeTruthy();
    expect(offlineRow()!.textContent).not.toMatch(/\d/);
    expect(await screen.findByRole('heading', { name: 'Nothing kept Offline' })).toBeTruthy();
    expect(document.querySelector('[data-this-browser-row]')).toBeNull();
  });

  it('leaves them out of Files and its count, Home and Recent', async () => {
    page({ kind: 'offline' }, { items: [kept('live'), put('a')] });
    const files = await screen.findByRole('tab', { name: /^Files/ });
    await waitFor(() => expect(files.textContent).toContain('1'));
    expect(screen.queryByText('File a')).toBeNull();
    expect(screen.getByText('File live')).toBeTruthy();
    for (const view of [{ kind: 'home' }, { kind: 'recent' }] as const) {
      cleanup();
      page(
        view,
        { items: [put('a')] },
        createFakeIndex({ items: [makeItem(1, { lastOpenedAt: 9_000 })] }),
      );
      await screen.findAllByText('Item 1');
      expect(screen.queryByText('File a')).toBeNull();
    }
  });
});

describe('its verbs', () => {
  it('are the host’s own, from the tab and from Archived, with no Rename', async () => {
    for (const view of [ARCHIVE, { kind: 'archived' }] as const) {
      const { thisBrowser } = page(view, { items: [put('a')] });
      const group = await screen.findByRole('region', { name: 'Offline' });
      fireEvent.click(within(group).getByRole('button', { name: 'Bring Back File a' }));
      expect(thisBrowser.bringBack).toHaveBeenCalledWith(put('a'));
      fireEvent.click(within(group).getByRole('button', { name: 'Change Folder: File a' }));
      expect(thisBrowser.move).toHaveBeenCalledWith(put('a'));
      expect(within(group).queryByRole('button', { name: 'Rename File a' })).toBeNull();
      // Its name says it is archived, in its own app's word, and brings it back too.
      fireEvent.click(within(group).getByRole('button', { name: /^File a/ }));
      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByText(/An archived canvas can.t be opened/)).toBeTruthy();
      fireEvent.click(within(dialog).getByRole('button', { name: 'Bring Back' }));
      expect(thisBrowser.bringBack).toHaveBeenCalledTimes(2);
      fireEvent.click(within(group).getByRole('button', { name: 'Delete File a' }));
      fireEvent.click(
        within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete' }),
      );
      expect(thisBrowser.remove).toHaveBeenCalledWith(put('a'));
      cleanup();
    }
  });

  it('answers an address asking to move one with the archived dialog: its folders are the app’s', async () => {
    window.history.replaceState(null, '', '/explorer/archived?move=a');
    page({ kind: 'archived' }, { items: [put('a')] });
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'Bring Back' })).toBeTruthy();
    expect(window.location.search).toBe('');
  });

  it('are none on another browser’s, which says where it is', async () => {
    page(ARCHIVE, { items: [put('far-1')] });
    const group = await screen.findByRole('region', { name: 'Offline' });
    expect(within(group).getByText('Offline on another browser')).toBeTruthy();
    expect(within(group).queryAllByRole('button')).toEqual([]);
  });
});

describe('a list not read', () => {
  it('waits on the tab’s own address while it is read, and lands on Files once it holds nothing', async () => {
    const { onNavigate } = page(ARCHIVE, { reading: true });
    expect(await screen.findByRole('tab', { name: 'Archive' })).toBeTruthy();
    expect(screen.queryByText('Nothing Archived')).toBeNull();
    expect(onNavigate).not.toHaveBeenCalled();
    cleanup();
    const after = page(ARCHIVE, {});
    await waitFor(() =>
      expect(after.onNavigate).toHaveBeenCalledWith({ kind: 'offline' }, '/explorer/offline', {
        replace: true,
      }),
    );
  });

  it('says it couldn’t be checked, never that it is empty, and asks again', async () => {
    for (const view of [ARCHIVE, { kind: 'archived' }, { kind: 'offline' }] as const) {
      const retry = vi.fn();
      const { onNavigate } = page(view, { retry });
      expect(await screen.findByText('Couldn’t check what’s kept Offline.')).toBeTruthy();
      expect(screen.queryByText(/^Nothing (Archived|kept Offline)$/)).toBeNull();
      expect(offlineRow()).toBeTruthy();
      expect(onNavigate).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
      expect(retry).toHaveBeenCalledTimes(1);
      cleanup();
    }
    // Nothing kept, and read: no row, as before.
    page({ kind: 'all' }, {});
    await screen.findByRole('navigation', { name: 'Sections' });
    expect(offlineRow()).toBeNull();
    expect(tab()?.hidden).toBe(true);
  });
});
