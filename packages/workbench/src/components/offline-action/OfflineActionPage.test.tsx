// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  readThisBrowserStore,
  writeThisBrowserStore,
  type ThisBrowserFolder,
  type ThisBrowserItem,
} from '@liveworkspace/explorer/this-browser';
import { FOLDERS_WAIT_MS } from '@liveworkspace/explorer/sync-into-place';
import type { Folder, Item } from '@liveworkspace/index-client';
import { forgetSpaces } from '@liveworkspace/ui/own-space';
import { configureWorkbench, resetWorkbenchForTests, WORKBENCH_DEFAULTS } from '../../bindings';
import { testBindings } from '../../lib/testing/bindings';
import {
  IDENTITY_WAIT_MS,
  OfflineActionPage,
  type OfflineActionPageProps,
} from './OfflineActionPage';

// liveworkspace/docs/specs/004-index/one-explorer.md "Offline on liveworkspace.app": the app's action page, which the
// Explorer on liveworkspace.app sends Sync, Delete, Move and Archive to.

const APP = 'livediagram';
const HOST = 'staging.livediagram.app';
const EXPLORER = 'https://staging.liveworkspace.app';
const RETURN = `${EXPLORER}/explorer/offline?folder=f1`;
const FALLBACK = `${EXPLORER}/explorer/offline`;

const item = (id: string, over: Partial<ThisBrowserItem> = {}): ThisBrowserItem => ({
  id,
  title: `Title ${id}`,
  createdAt: 1,
  updatedAt: 2,
  lastOpenedAt: null,
  trashedAt: null,
  ...over,
});
const folder = (id: string, name: string, parentId: string | null = null): ThisBrowserFolder => ({
  id,
  name,
  parentId,
  createdAt: 1,
  updatedAt: 1,
});

const keep = (items: ThisBrowserItem[], folders: ThisBrowserFolder[] = []) =>
  writeThisBrowserStore(APP, { items, folders });

const search = (params: Record<string, string>) => `?${new URLSearchParams(params)}`;

function mount(params: Record<string, string>, over: Partial<OfflineActionPageProps> = {}) {
  const replace = vi.fn();
  const props: OfflineActionPageProps = {
    app: APP,
    noun: 'canvas',
    identity: { ownerId: 'u1', signedIn: true },
    remove: vi.fn().mockResolvedValue(undefined),
    sync: vi.fn().mockResolvedValue(undefined),
    location: { search: search(params), host: HOST, replace },
    referrer: `${EXPLORER}/explorer/offline`,
    resend: vi.fn().mockResolvedValue('sent'),
    ...over,
  };
  const view = render(<OfflineActionPage {...props} />);
  return { ...view, props, replace };
}

const settle = () => act(async () => {});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
  resetWorkbenchForTests();
  forgetSpaces();
});

describe('the request', () => {
  it('refuses an action that is not one of the five, and a missing id', async () => {
    keep([item('d1')]);
    const { replace } = mount({ do: 'rename', id: 'd1', return: RETURN });
    await settle();
    expect(screen.getByRole('alert').textContent).toBe('There’s nothing to do here.');
    expect(screen.getByRole('link', { name: 'Back to the Explorer' }).getAttribute('href')).toBe(
      RETURN,
    );
    expect(replace).not.toHaveBeenCalled();
    cleanup();
    mount({ do: 'delete', return: RETURN });
    await settle();
    expect(screen.getByRole('alert').textContent).toBe('There’s nothing to do here.');
  });

  it('says so for an item this browser does not keep', async () => {
    const { props } = mount({ do: 'delete', id: 'gone', return: RETURN });
    await settle();
    expect(screen.getByRole('alert').textContent).toBe(
      'Couldn’t find that canvas in this browser.',
    );
    // No item to name: the drawing's dashed outline instead.
    expect(document.querySelector('[data-offline-item]')).toBeNull();
    expect(document.querySelector('[data-sheet]')).toBeNull();
    expect(props.remove).not.toHaveBeenCalled();
    // The Explorer listed it: the list goes again, so a lingering entry for it is replaced.
    expect(props.resend).toHaveBeenCalledWith(APP);
  });

  it('says so all the same when that send fails', async () => {
    mount(
      { do: 'delete', id: 'gone', return: RETURN },
      { resend: vi.fn().mockRejectedValue(new Error('offline')) },
    );
    await settle();
    expect(screen.getByRole('alert').textContent).toBe(
      'Couldn’t find that canvas in this browser.',
    );
  });

  it('goes back to liveworkspace.app’s Offline for a return to anywhere else', async () => {
    keep([item('d1')]);
    const { replace } = mount({ do: 'delete', id: 'd1', return: 'https://evil.example/explorer' });
    await settle();
    expect(replace).toHaveBeenCalledWith(FALLBACK);
  });
});

describe('Delete', () => {
  it('deletes straight away from liveworkspace.app, sends the pointers and goes back', async () => {
    keep([item('d1')]);
    let done = () => {};
    const remove = vi.fn(() => new Promise<void>((resolve) => (done = resolve)));
    const { replace, props } = mount({ do: 'delete', id: 'd1', return: RETURN }, { remove });
    await settle();
    expect(screen.getByRole('status').textContent).toBe('Deleting…');
    // The card names the item and draws the bin at work.
    expect(document.querySelector('[data-offline-item]')!.textContent).toBe('Title d1');
    expect(document.querySelector('svg.ofa')!.getAttribute('data-phase')).toBe('working');
    expect(remove).toHaveBeenCalledWith('d1');
    await act(async () => done());
    expect(props.resend).toHaveBeenCalledWith(APP);
    expect(replace).toHaveBeenCalledWith(RETURN);
  });

  it('shows Deleted, with its tick, as it goes back, and waits for nothing', async () => {
    keep([item('d1')]);
    const seen: (string | null | undefined)[] = [];
    const replace = vi.fn(() => {
      seen.push(screen.getByRole('status').textContent);
      seen.push(document.querySelector('[data-badge]')?.getAttribute('data-badge'));
    });
    mount(
      { do: 'delete', id: 'd1', return: RETURN },
      {
        location: {
          search: search({ do: 'delete', id: 'd1', return: RETURN }),
          host: HOST,
          replace,
        },
      },
    );
    await settle();
    expect(replace).toHaveBeenCalledTimes(1);
    expect(seen).toEqual(['Deleted', 'tick']);
    expect(screen.getByText('Taking you back to the Explorer.')).toBeTruthy();
  });

  it('opens on the app’s prism while it reads the address', async () => {
    keep([item('d1')]);
    const { container } = mount({ do: 'sync', id: 'd1', return: RETURN }, { identity: null });
    await settle();
    expect(screen.getByRole('status').textContent).toBe('One moment…');
    expect(container.querySelector('[data-offline-stage] svg.ofa')).toBeNull();
    expect(container.querySelector('[data-offline-stage] svg')).toBeTruthy();
  });

  it('asks first when the visit came from anywhere else, and Cancel goes back untouched', async () => {
    keep([item('d1')]);
    const { replace, props } = mount(
      { do: 'delete', id: 'd1', return: RETURN },
      { referrer: 'https://evil.example/' },
    );
    await settle();
    expect(screen.getByRole('heading').textContent).toBe('Delete this canvas from this browser?');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(replace).toHaveBeenCalledWith(RETURN);
    expect(props.remove).not.toHaveBeenCalled();
  });

  it('deletes once asked, an untitled one named as such', async () => {
    keep([item('d1', { title: '' })]);
    const { replace, props } = mount({ do: 'delete', id: 'd1', return: RETURN }, { referrer: '' });
    await settle();
    expect(screen.getByText(/Untitled.* is kept only in this browser/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await settle();
    expect(props.remove).toHaveBeenCalledWith('d1');
    expect(replace).toHaveBeenCalledWith(RETURN);
  });

  it('reads the page’s own referrer when none is given, and asks without one from liveworkspace.app', async () => {
    keep([item('d1')]);
    const { props } = mount({ do: 'delete', id: 'd1', return: RETURN }, { referrer: undefined });
    await settle();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeTruthy();
    expect(props.remove).not.toHaveBeenCalled();
  });

  it('stops, the item as it was, when the delete fails', async () => {
    keep([item('d1')]);
    const { replace, props } = mount(
      { do: 'delete', id: 'd1', return: RETURN },
      { remove: vi.fn().mockRejectedValue(new Error('no')) },
    );
    await settle();
    expect(screen.getByRole('alert').textContent).toBe(
      'Couldn’t finish that. The canvas is as it was.',
    );
    // The item, where it was, with the amber mark.
    expect(document.querySelector('[data-offline-item]')!.textContent).toBe('Title d1');
    expect(document.querySelector('[data-sheet="start"]')).toBeTruthy();
    expect(document.querySelector('[data-badge]')!.getAttribute('data-badge')).toBe('mark');
    expect(props.resend).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });

  it('still goes back when the pointers could not be sent', async () => {
    keep([item('d1')]);
    const { replace } = mount(
      { do: 'delete', id: 'd1', return: RETURN },
      { resend: vi.fn().mockRejectedValue(new Error('down')) },
    );
    await settle();
    expect(replace).toHaveBeenCalledWith(RETURN);
  });
});

describe('the pointers', () => {
  it('wait for the person before they go, so an account’s list is sent as the account’s', async () => {
    keep([item('d1')]);
    const { props, rerender, replace } = mount(
      { do: 'archive', id: 'd1', return: RETURN },
      { identity: null },
    );
    await settle();
    expect(readThisBrowserStore(APP).items[0]!.archivedAt).toBeTruthy();
    expect(props.resend).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
    rerender(<OfflineActionPage {...props} identity={{ ownerId: 'u9', signedIn: true }} />);
    await settle();
    expect(props.resend).toHaveBeenCalledWith(APP);
    expect(replace).toHaveBeenCalledWith(RETURN);
  });

  it('go without the person when nobody answers in time, and the page still goes back', async () => {
    vi.useFakeTimers();
    try {
      keep([item('d1')]);
      const { props, replace } = mount(
        { do: 'archive', id: 'd1', return: RETURN },
        { identity: null },
      );
      await act(() => vi.advanceTimersByTimeAsync(IDENTITY_WAIT_MS - 1));
      expect(props.resend).not.toHaveBeenCalled();
      expect(replace).not.toHaveBeenCalled();
      await act(() => vi.advanceTimersByTimeAsync(1));
      expect(props.resend).toHaveBeenCalledWith(APP);
      expect(replace).toHaveBeenCalledWith(RETURN);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('Sync', () => {
  it('waits for the person, then syncs into their account', async () => {
    keep([item('d1')]);
    const { props, rerender, replace } = mount(
      { do: 'sync', id: 'd1', return: RETURN },
      { identity: null },
    );
    await settle();
    expect(screen.getByRole('status').textContent).toBe('One moment…');
    expect(props.sync).not.toHaveBeenCalled();
    rerender(<OfflineActionPage {...props} identity={{ ownerId: 'u9', signedIn: true }} />);
    await settle();
    expect(props.sync).toHaveBeenCalledWith('d1', 'u9');
    expect(replace).toHaveBeenCalledWith(RETURN);
  });

  it('tells a guest to sign in', async () => {
    keep([item('d1')]);
    const { props } = mount(
      { do: 'sync', id: 'd1', return: RETURN },
      { identity: { ownerId: 'guest_1', signedIn: false } },
    );
    await settle();
    expect(screen.getByRole('alert').textContent).toBe(
      'Sign in to sync this canvas to your account.',
    );
    expect(document.querySelector('[data-offline-item]')!.textContent).toBe('Title d1');
    expect(props.sync).not.toHaveBeenCalled();
  });

  it('asks first when the visit came from anywhere else', async () => {
    keep([item('d1')]);
    const { props } = mount({ do: 'sync', id: 'd1', return: RETURN }, { referrer: '' });
    await settle();
    expect(screen.getByRole('heading').textContent).toBe('Sync “Title d1” to Your Account?');
    fireEvent.click(screen.getByRole('button', { name: 'Sync Canvas' }));
    await settle();
    expect(props.sync).toHaveBeenCalledWith('d1', 'u1');
  });
});

// Work Tracker 2176: "Where Sync puts it".
describe('Sync, and where it goes', () => {
  const acct = (id: string, name: string, over: Partial<Folder> = {}): Folder => ({
    id,
    name,
    parentId: null,
    teamId: null,
    ownerId: 'u1',
    createdAt: 1,
    updatedAt: 1,
    ...over,
  });
  const SYNC = { do: 'sync', id: 'd1', return: RETURN };
  const inTrips = (over: Partial<ThisBrowserItem> = {}) =>
    keep([item('d1', { folderId: 'f1', ...over })], [folder('f1', 'Trips')]);

  /** The account: its folders, and the item once `sync` has put it there, at the top unless told otherwise. */
  function account(folders: Folder[], landsIn: { folderId: string | null; teamId: string | null }) {
    const items = new Map<string, Item>();
    const client = {
      listFolders: vi.fn(async () => ({ folders, nextCursor: null })),
      getItem: vi.fn(async (id: string) => {
        const found = items.get(id);
        if (!found) throw new Error('not_found');
        return { item: found };
      }),
      updateItem: vi.fn(async (id: string, input: object) => {
        const next = { ...items.get(id)!, ...input };
        items.set(id, next);
        return { item: next };
      }),
    };
    const sync = vi.fn(async (id: string) => void items.set(id, { id, ...landsIn } as Item));
    return { client, sync, items };
  }
  const TOP = { folderId: null, teamId: null };

  function open(
    folders: Folder[],
    over: Partial<OfflineActionPageProps> = {},
    landsIn: { folderId: string | null; teamId: string | null } = TOP,
  ) {
    const at = account(folders, landsIn);
    const page = mount(SYNC, { client: at.client, sync: at.sync, ...over });
    return { ...page, ...at };
  }
  const place = () => document.querySelector('[data-offline-place]')!;
  const press = () => fireEvent.click(screen.getByRole('button', { name: 'Sync Canvas' }));

  /** Signed in with a token that names the person's own space: a converted person's. */
  const converted = () => {
    const claims = { teams: [{ id: 'my_u1', name: 'Ada’s Space', own: true, role: 'admin' }] };
    const bytes = new TextEncoder().encode(JSON.stringify(claims));
    const token = `h.${btoa(String.fromCharCode(...bytes))}.s`;
    configureWorkbench(
      testBindings({ api: { ...WORKBENCH_DEFAULTS.api, currentBearer: async () => token } }),
    );
  };

  it('offers the account folder of the same name, even from liveworkspace.app, and lands there', async () => {
    inTrips();
    const { client, sync, items, replace, props } = open([
      acct('a1', 'trips'),
      acct('a2', 'Other'),
    ]);
    expect(await screen.findByText('Into trips, in My Work')).toBeTruthy();
    expect(screen.getByRole('heading').textContent).toBe('Sync “Title d1” to Your Account?');
    expect(client.listFolders).toHaveBeenCalledWith(
      expect.objectContaining({ team: 'personal' }),
      expect.anything(),
    );
    expect(sync).not.toHaveBeenCalled();
    let sentWith: string | null | undefined;
    vi.mocked(props.resend!).mockImplementation(async () => {
      sentWith = items.get('d1')?.folderId;
    });
    press();
    await waitFor(() => expect(replace).toHaveBeenCalledWith(RETURN));
    expect(sync).toHaveBeenCalledWith('d1', 'u1');
    expect(client.updateItem).toHaveBeenCalledWith('d1', { folderId: 'a1' });
    // The pointers went, and the page left, only once it was in its folder.
    expect(sentWith).toBe('a1');
  });

  it('says where it is going while it works', async () => {
    inTrips();
    open([acct('a1', 'Trips')], { sync: vi.fn(() => new Promise<void>(() => {})) });
    await screen.findByText('Into Trips, in My Work');
    press();
    expect(await screen.findByText('Into Trips, in My Work.')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('Syncing…');
  });

  it('takes a nested one, and the shallowest of two', async () => {
    inTrips();
    const nested = acct('deep', 'Trips', { parentId: 'p' });
    const first = open([acct('p', 'Work'), nested]);
    await screen.findByText('Into Trips, in My Work');
    press();
    await waitFor(() => expect(first.items.get('d1')?.folderId).toBe('deep'));
    cleanup();
    inTrips();
    const second = open([acct('p', 'Work'), nested, acct('top', 'Trips')]);
    await screen.findByText('Into Trips, in My Work');
    press();
    await waitFor(() => expect(second.items.get('d1')?.folderId).toBe('top'));
  });

  it('says the own space when no folder has the name, and leaves it there', async () => {
    inTrips();
    const { client, items, replace } = open([acct('a2', 'Other')]);
    expect(await screen.findByText('Into My Work')).toBeTruthy();
    expect(screen.getByText('There’s no Trips folder there.')).toBeTruthy();
    press();
    await waitFor(() => expect(replace).toHaveBeenCalledWith(RETURN));
    expect(items.get('d1')?.folderId).toBeNull();
    expect(client.updateItem).not.toHaveBeenCalled();
  });

  it('with no folder of the name, a read back that fails has nothing to say: it is where it said', async () => {
    inTrips();
    const { client, replace } = open([]);
    client.getItem.mockRejectedValue(new Error('down'));
    await screen.findByText('Into My Work');
    press();
    await waitFor(() => expect(replace).toHaveBeenCalledWith(RETURN));
  });

  it('says so when the folders can’t be loaded', async () => {
    inTrips();
    const { client, sync } = open([acct('a1', 'Trips')]);
    cleanup();
    client.listFolders.mockRejectedValue(new Error('down'));
    mount(SYNC, { client, sync });
    expect(await screen.findByText('Your folders couldn’t be loaded just now.')).toBeTruthy();
    expect(screen.getByText('Into My Work')).toBeTruthy();
  });

  it('waits for slow folders, Cancel working, and keeps what it offered when they come late', async () => {
    vi.useFakeTimers();
    try {
      inTrips();
      const { client, sync } = account([acct('a1', 'Trips')], TOP);
      let answer = () => {};
      client.listFolders.mockImplementation(
        () =>
          new Promise((resolve) => {
            answer = () => resolve({ folders: [acct('a1', 'Trips')], nextCursor: null });
          }),
      );
      const { replace } = mount(SYNC, { client, sync });
      await settle();
      expect(place().textContent).toBe('Finding Trips…In My Work');
      const main = screen.getByRole('button', { name: 'Sync Canvas' });
      expect(main.getAttribute('aria-disabled')).toBe('true');
      press();
      await settle();
      expect(sync).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(replace).toHaveBeenCalledWith(RETURN);
      await act(() => vi.advanceTimersByTimeAsync(FOLDERS_WAIT_MS));
      // One live region throughout: the offer is heard once, as it settles.
      const settled = place();
      expect(settled.getAttribute('role')).toBe('status');
      expect(settled.textContent).toContain('Into My Work');
      expect(main.getAttribute('aria-disabled')).toBeNull();
      await act(async () => answer());
      expect(place()).toBe(settled);
      expect(settled.textContent).toContain('Into My Work');
      press();
      await settle();
      expect(sync).toHaveBeenCalledTimes(1);
      expect(client.updateItem).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('syncs one at the top of Offline at once, no folders read, saying its space', async () => {
    keep([item('d1')], [folder('f1', 'Trips')]);
    const { client } = open([acct('a1', 'Trips')], {
      sync: vi.fn(() => new Promise<void>(() => {})),
    });
    expect(await screen.findByText('Into My Work.')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('Syncing…');
    expect(client.listFolders).not.toHaveBeenCalled();
  });

  it('asks about one at the top when reached any other way, naming its space, and reads nothing back', async () => {
    keep([item('d1')]);
    const { client, sync, replace } = open([], { referrer: '' });
    expect(await screen.findByText('Into My Work')).toBeTruthy();
    expect(sync).not.toHaveBeenCalled();
    press();
    await waitFor(() => expect(replace).toHaveBeenCalledWith(RETURN));
    expect(client.listFolders).not.toHaveBeenCalled();
    expect(client.getItem).not.toHaveBeenCalled();
  });

  it('calls a converted person’s space by its name, and takes their folders by its id', async () => {
    converted();
    inTrips();
    const { client, replace } = open(
      [acct('a1', 'Trips', { teamId: 'my_u1' })],
      {},
      { folderId: null, teamId: 'my_u1' },
    );
    expect(await screen.findByText('Into Trips, in Ada’s Space')).toBeTruthy();
    press();
    await waitFor(() => expect(replace).toHaveBeenCalledWith(RETURN));
    // Within their own space: the folder alone, never a move between spaces.
    expect(client.updateItem).toHaveBeenCalledWith('d1', { folderId: 'a1' });
  });

  it('names the space when it comes back under another, and sends both', async () => {
    inTrips();
    const { client, replace } = open([acct('a1', 'Trips')], {}, { folderId: null, teamId: 't9' });
    await screen.findByText('Into Trips, in My Work');
    press();
    await waitFor(() => expect(replace).toHaveBeenCalledWith(RETURN));
    expect(client.updateItem).toHaveBeenCalledWith('d1', { folderId: 'a1', teamId: null });
  });

  it.each([
    ['refuses', () => Promise.reject(new Error('no token'))],
    ['never answers', () => new Promise<string | null>(() => {})],
  ])('goes on as My Work when the token %s', async (_how, currentBearer) => {
    vi.useFakeTimers();
    try {
      configureWorkbench(testBindings({ api: { ...WORKBENCH_DEFAULTS.api, currentBearer } }));
      inTrips();
      open([]);
      await act(() => vi.advanceTimersByTimeAsync(IDENTITY_WAIT_MS));
      expect(place().textContent).toContain('Into My Work');
    } finally {
      vi.useRealTimers();
    }
  });

  it('tells a guest to sign in, asking for no folders', async () => {
    inTrips();
    const { client } = open([], { identity: { ownerId: 'guest_1', signedIn: false } });
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Sign in to sync this canvas to your account.',
    );
    expect(client.listFolders).not.toHaveBeenCalled();
  });

  it('offers an archived one its folder too', async () => {
    inTrips({ archivedAt: 5 });
    const { items } = open([acct('a1', 'Trips')]);
    await screen.findByText('Into Trips, in My Work');
    press();
    await waitFor(() => expect(items.get('d1')?.folderId).toBe('a1'));
  });

  it('says it synced when only the move failed, and Try Again moves it without syncing again', async () => {
    inTrips();
    const { client, sync, items, replace, props } = open([acct('a1', 'Trips')]);
    client.updateItem
      .mockRejectedValueOnce(new Error('down'))
      .mockRejectedValueOnce(new Error('down'));
    await screen.findByText('Into Trips, in My Work');
    press();
    const said = await screen.findByRole('alert');
    expect(said.textContent).toBe(
      'Synced, but not moved into TripsIt’s safe in your account, in My Work.',
    );
    expect(screen.getByRole('link', { name: 'Back to the Explorer' }).getAttribute('href')).toBe(
      RETURN,
    );
    // It has left this browser all the same, so the Explorer is told.
    expect(props.resend).toHaveBeenCalledTimes(1);
    expect(replace).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByText('Into Trips, in My Work.')).toBeTruthy();
    expect(await screen.findByRole('alert')).toBeTruthy();
    const again = screen.getByRole('button', { name: 'Try Again' });
    act(() => {
      again.click();
      again.click();
    });
    await waitFor(() => expect(replace).toHaveBeenCalledWith(RETURN));
    expect(client.updateItem).toHaveBeenCalledTimes(3);
    expect(items.get('d1')?.folderId).toBe('a1');
    expect(sync).toHaveBeenCalledTimes(1);
  });

  it('says the same when the pointers can’t be sent either', async () => {
    inTrips();
    const { client } = open([acct('a1', 'Trips')], {
      resend: vi.fn().mockRejectedValue(new Error('down')),
    });
    client.updateItem.mockRejectedValue(new Error('down'));
    await screen.findByText('Into Trips, in My Work');
    press();
    expect((await screen.findByRole('alert')).textContent).toContain('Synced, but not moved');
  });

  it('asks about one at the top by the page’s own referrer when none is given', async () => {
    keep([item('d1')]);
    const { sync } = open([], { referrer: undefined });
    expect(await screen.findByText('Into My Work')).toBeTruthy();
    expect(sync).not.toHaveBeenCalled();
  });

  it('drops a folder read still going as the page closes', async () => {
    inTrips();
    const { client, sync } = account([], TOP);
    let signal: AbortSignal | undefined;
    let answer = () => {};
    client.listFolders.mockImplementation(((_query: object, options: { signal: AbortSignal }) => {
      signal = options.signal;
      return new Promise((resolve) => {
        answer = () => resolve({ folders: [], nextCursor: null });
      });
    }) as never);
    const page = mount(SYNC, { client, sync });
    await screen.findByText('Finding Trips…');
    page.unmount();
    expect(signal?.aborted).toBe(true);
    await act(async () => answer());
  });

  it('leaves it as it was when the sync fails, moving nothing', async () => {
    inTrips();
    const { client } = open([acct('a1', 'Trips')], {
      sync: vi.fn().mockRejectedValue(new Error('no')),
    });
    await screen.findByText('Into Trips, in My Work');
    press();
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Couldn’t finish that. The canvas is as it was.',
    );
    expect(client.getItem).not.toHaveBeenCalled();
    expect(readThisBrowserStore(APP).items[0]!.folderId).toBe('f1');
  });

  it('syncs once however fast it is pressed', async () => {
    inTrips();
    const { sync, replace } = open([acct('a1', 'Trips')]);
    await screen.findByText('Into Trips, in My Work');
    const main = screen.getByRole('button', { name: 'Sync Canvas' });
    act(() => {
      main.click();
      main.click();
    });
    await waitFor(() => expect(replace).toHaveBeenCalled());
    expect(sync).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledTimes(1);
  });
});

describe('Archive', () => {
  it('moves it to Archived without asking, from anywhere', async () => {
    keep([item('d1')]);
    const { replace } = mount({ do: 'archive', id: 'd1', return: RETURN }, { referrer: '' });
    await settle();
    expect(readThisBrowserStore(APP).items[0]!.archivedAt).toEqual(expect.any(Number));
    expect(replace).toHaveBeenCalledWith(RETURN);
  });

  it('stops when this browser will not keep the mark', async () => {
    keep([item('d1')]);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    const { replace } = mount({ do: 'archive', id: 'd1', return: RETURN });
    await settle();
    expect(screen.getByRole('alert').textContent).toBe(
      'Couldn’t finish that. The canvas is as it was.',
    );
    expect(replace).not.toHaveBeenCalled();
  });
});

// Work Tracker 2080: the way out of Offline's Archive from liveworkspace.app.
describe('Bring Back', () => {
  const kept = () =>
    keep([item('d1', { archivedAt: 5, folderId: 'f1' }), item('d2')], [folder('f1', 'Alpha')]);

  it('brings it back to Offline’s root straight away from liveworkspace.app', async () => {
    kept();
    const { replace, props } = mount({ do: 'unarchive', id: 'd1', return: RETURN });
    await settle();
    const d1 = readThisBrowserStore(APP).items.find((i) => i.id === 'd1')!;
    expect(d1.archivedAt ?? null).toBeNull();
    expect(d1.folderId ?? null).toBeNull();
    // Its last change is its own, and the folder it was in stays.
    expect(d1.updatedAt).toBe(2);
    expect(readThisBrowserStore(APP).folders).toHaveLength(1);
    expect(props.resend).toHaveBeenCalledWith(APP);
    expect(replace).toHaveBeenCalledWith(RETURN);
    expect(screen.getByRole('status').textContent).toBe('Brought Back');
  });

  it('asks first when the visit came from anywhere else', async () => {
    kept();
    const { replace } = mount(
      { do: 'unarchive', id: 'd1', return: 'https://evil.example/explorer' },
      { referrer: 'https://evil.example/' },
    );
    await settle();
    expect(screen.getByRole('heading').textContent).toBe('Bring Back “Title d1”?');
    expect(readThisBrowserStore(APP).items.find((i) => i.id === 'd1')!.archivedAt).toBe(5);
    fireEvent.click(screen.getByRole('button', { name: 'Bring Back' }));
    await settle();
    expect(readThisBrowserStore(APP).items.find((i) => i.id === 'd1')!.archivedAt).toBeUndefined();
    expect(replace).toHaveBeenCalledWith(FALLBACK);
  });

  it('leaves one already brought back where it is, and stops when the browser won’t keep it', async () => {
    keep([item('d1', { folderId: 'f1' })], [folder('f1', 'Alpha')]);
    const { replace } = mount({ do: 'unarchive', id: 'd1', return: RETURN });
    await settle();
    expect(readThisBrowserStore(APP).items[0]!.folderId).toBe('f1');
    expect(replace).toHaveBeenCalledWith(RETURN);
    cleanup();
    kept();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    const refused = mount({ do: 'unarchive', id: 'd1', return: RETURN });
    await settle();
    expect(screen.getByRole('alert').textContent).toBe(
      'Couldn’t finish that. The canvas is as it was.',
    );
    expect(refused.replace).not.toHaveBeenCalled();
  });
});

describe('Move', () => {
  const folders = [folder('f2', 'Beta'), folder('f1', 'Alpha'), folder('f3', 'Inner', 'f1')];

  it('lists Offline and its folders, nested, the item’s own chosen, and moves it', async () => {
    keep([item('d1', { folderId: 'f1' })], folders);
    const { replace } = mount({ do: 'move', id: 'd1', return: RETURN });
    await settle();
    expect(screen.getByRole('heading').textContent).toBe('Move “Title d1” to a Folder');
    const radios = screen.getAllByRole<HTMLInputElement>('radio');
    expect(radios.map((r) => r.parentElement!.textContent)).toEqual([
      'Offline',
      'Alpha',
      'Inner',
      'Beta',
    ]);
    expect(radios.map((r) => r.parentElement!.style.paddingLeft)).toEqual([
      '0.5rem',
      '1.5rem',
      '2.5rem',
      '1.5rem',
    ]);
    expect(radios[1]!.checked).toBe(true);
    expect(radios[1]!.parentElement!.hasAttribute('data-chosen')).toBe(true);
    fireEvent.click(radios[2]!);
    expect(radios[2]!.parentElement!.hasAttribute('data-chosen')).toBe(true);
    expect(radios[1]!.parentElement!.hasAttribute('data-chosen')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Move' }));
    await settle();
    expect(readThisBrowserStore(APP).items[0]!.folderId).toBe('f3');
    expect(replace).toHaveBeenCalledWith(RETURN);
  });

  // Next renders the page in StrictMode, which runs the opening effect twice: the way back read the first time is
  // the one Move goes to, through the browser's own address (no `location` prop).
  it('moves through the browser’s own address in StrictMode, back to the Explorer', async () => {
    keep([item('d1')], folders);
    const replace = vi.fn();
    vi.spyOn(window, 'location', 'get').mockReturnValue({
      search: search({ do: 'move', id: 'd1', return: RETURN }),
      host: HOST,
      replace,
    } as unknown as Location);
    render(
      <StrictMode>
        <OfflineActionPage
          app={APP}
          noun="canvas"
          identity={{ ownerId: 'u1', signedIn: true }}
          remove={vi.fn()}
          sync={vi.fn()}
          referrer={`${EXPLORER}/explorer/offline`}
          resend={vi.fn().mockResolvedValue('sent')}
        />
      </StrictMode>,
    );
    await settle();
    fireEvent.click(screen.getAllByRole<HTMLInputElement>('radio')[1]!);
    fireEvent.click(screen.getByRole('button', { name: 'Move' }));
    await settle();
    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith(RETURN);
  });

  it('moves one to Offline’s root, and Cancel goes back', async () => {
    keep([item('d1', { folderId: 'f2', title: '' })], folders);
    const { replace } = mount({ do: 'move', id: 'd1', return: RETURN });
    await settle();
    expect(screen.getByRole('heading').textContent).toBe('Move “Untitled” to a Folder');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(replace).toHaveBeenCalledWith(RETURN);
    fireEvent.click(screen.getAllByRole('radio')[0]!);
    fireEvent.click(screen.getByRole('button', { name: 'Move' }));
    await settle();
    expect(readThisBrowserStore(APP).items[0]!.folderId ?? null).toBeNull();
  });

  it('takes one out of Archived, even left in its folder', async () => {
    keep([item('d1', { archivedAt: 5 })], folders);
    const { replace } = mount({ do: 'move', id: 'd1', return: RETURN });
    await settle();
    expect(screen.getAllByRole<HTMLInputElement>('radio')[0]!.checked).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Move' }));
    await settle();
    expect(readThisBrowserStore(APP).items[0]!.archivedAt ?? null).toBeNull();
    expect(replace).toHaveBeenCalledWith(RETURN);
  });

  it('says which folder it is moving into while it works', async () => {
    keep([item('d1')], folders);
    let sent = () => {};
    mount(
      { do: 'move', id: 'd1', return: RETURN },
      { resend: vi.fn(() => new Promise<void>((resolve) => (sent = resolve))) },
    );
    await settle();
    fireEvent.click(screen.getAllByRole('radio')[2]!);
    fireEvent.click(screen.getByRole('button', { name: 'Move' }));
    expect(await screen.findByText('Into Inner.')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('Moving…');
    await act(async () => sent());
  });

  it('names a folder gone since as Offline', async () => {
    keep([item('d1', { folderId: 'gone' })], folders);
    mount(
      { do: 'move', id: 'd1', return: RETURN },
      { resend: vi.fn(() => new Promise<void>(() => {})) },
    );
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Move' }));
    expect(await screen.findByText('Into Offline.')).toBeTruthy();
  });

  it('stops when the move is refused', async () => {
    keep([item('d1')], folders);
    const { replace } = mount({ do: 'move', id: 'd1', return: RETURN });
    await settle();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    fireEvent.click(screen.getAllByRole('radio')[1]!);
    fireEvent.click(screen.getByRole('button', { name: 'Move' }));
    await settle();
    expect(screen.getByRole('alert').textContent).toBe(
      'Couldn’t finish that. The canvas is as it was.',
    );
    expect(replace).not.toHaveBeenCalled();
  });

  it('stops when an archived one cannot leave Archived', async () => {
    keep([item('d1', { archivedAt: 5 })], folders);
    mount({ do: 'move', id: 'd1', return: RETURN });
    await settle();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    fireEvent.click(screen.getByRole('button', { name: 'Move' }));
    await settle();
    expect(screen.getByRole('alert').textContent).toBe(
      'Couldn’t finish that. The canvas is as it was.',
    );
  });
});

describe('defaults', () => {
  it('reads the browser’s own address and referrer, and sends the pointers itself', async () => {
    keep([item('d1')]);
    const remove = vi.fn().mockResolvedValue(undefined);
    render(
      <OfflineActionPage app={APP} noun="canvas" identity={null} remove={remove} sync={vi.fn()} />,
    );
    await settle();
    // jsdom's own address asks nothing.
    expect(screen.getByRole('alert').textContent).toBe('There’s nothing to do here.');
  });

  it('sends the pointers itself once done', async () => {
    keep([item('d1')]);
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { replace } = mount({ do: 'delete', id: 'd1', return: RETURN }, { resend: undefined });
    await settle();
    // No one signed in under the default bindings: nothing to send, and the page still goes back.
    expect(fetchMock).not.toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith(RETURN);
  });

  it('asks nothing of a page with no address to read', async () => {
    const page = render(
      <OfflineActionPage app={APP} noun="canvas" identity={null} remove={vi.fn()} sync={vi.fn()} />,
    );
    page.unmount();
    vi.spyOn(window, 'location', 'get').mockReturnValue(undefined as unknown as Location);
    render(
      <OfflineActionPage app={APP} noun="canvas" identity={null} remove={vi.fn()} sync={vi.fn()} />,
    );
    await settle();
    expect(screen.getByRole('alert').textContent).toBe('There’s nothing to do here.');
  });

  it('draws its first line on the server, with no browser to read', () => {
    vi.stubGlobal('window', undefined);
    vi.stubGlobal('document', undefined);
    const html = renderToString(
      <OfflineActionPage app={APP} noun="canvas" identity={null} remove={vi.fn()} sync={vi.fn()} />,
    );
    expect(html).toContain('One moment…');
  });
});
