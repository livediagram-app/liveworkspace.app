import { IndexError } from '@liveworkspace/index-client';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { itemUrl } from '../shared/apps';
import { LINKS_SCRIPT_ID } from '../shared/overlay';
import { readSettings, writeSettings } from '../shared/settings';
import { resetChrome } from '../test/setup';
import type { Api } from './api';
import { ALL_SITES, createLinks, ownSites, syncLinks } from './links';

const mock = (f: unknown) => f as Mock<(...args: unknown[]) => unknown>;
const fire = (e: unknown, ...args: unknown[]) =>
  (e as { fire: (...a: unknown[]) => unknown }).fire(...args);

beforeEach(() => {
  resetChrome();
});

const item = (over: Record<string, unknown> = {}) => ({
  id: 'abc123',
  app: 'livediagram',
  title: 'Checkout Flow',
  teamId: null,
  updatedAt: 1_000,
  summary: { comments: 4 },
  access: 'edit',
  ...over,
});

function fakeApi(over: Record<string, unknown> = {}) {
  const index = {
    listItems: vi.fn(async () => ({
      items: [],
      dash: {
        live: [{ item: item(), editor: { id: 'u2', name: 'Sam Rivera' }, call: null, editedAt: 1 }],
        calls: { zzz999: { people: 2, names: ['A', 'B'], link: 'l' } },
        pins: [],
        layout: null,
      },
    })),
    getItem: vi.fn(async () => ({ item: item() })),
    itemHistory: vi.fn(async () => ({
      events: [{ actorName: 'Sam Rivera', type: 'edited', occurredAt: 500 }],
    })),
    itemCalls: vi.fn(async () => ({ live: null, meetings: [] })),
    requestAccess: vi.fn(async () => ({ requested: true })),
    inbox: vi.fn(async () => ({ actions: [] })),
    ...over,
  };
  return {
    index,
    raw: vi.fn(),
    app: vi.fn(),
    workspace: () => 'https://www.liveworkspace.app',
  } as unknown as Api & { index: typeof index };
}

describe('syncLinks', () => {
  it('registers the links script when Live links is on and every site is allowed', async () => {
    mock(chrome.permissions.contains).mockResolvedValue(true);
    await syncLinks({ liveLinks: true });
    expect(mock(chrome.scripting.registerContentScripts)).toHaveBeenCalledTimes(1);
    const scripts = mock(chrome.scripting.registerContentScripts).mock
      .calls[0]?.[0] as chrome.scripting.RegisteredContentScript[];
    const script = scripts[0];
    expect(script).toMatchObject({
      id: LINKS_SCRIPT_ID,
      matches: [ALL_SITES],
      runAt: 'document_idle',
      allFrames: false,
    });
    expect(script?.excludeMatches).toContain('*://livediagram.app/*');
    expect(script?.excludeMatches).toContain('*://*.liveworkspace.app/*');
  });

  it('registers nothing while the browser hasn’t granted every site', async () => {
    mock(chrome.permissions.contains).mockResolvedValue(false);
    await syncLinks({ liveLinks: true });
    expect(mock(chrome.scripting.registerContentScripts)).not.toHaveBeenCalled();
  });

  it('unregisters when turned off, and leaves a held script alone when nothing changed', async () => {
    mock(chrome.permissions.contains).mockResolvedValue(true);
    mock(chrome.scripting.getRegisteredContentScripts).mockResolvedValue([{ id: LINKS_SCRIPT_ID }]);
    await syncLinks({ liveLinks: true });
    expect(mock(chrome.scripting.registerContentScripts)).not.toHaveBeenCalled();
    await syncLinks({ liveLinks: false });
    expect(mock(chrome.scripting.unregisterContentScripts)).toHaveBeenCalledWith({
      ids: [LINKS_SCRIPT_ID],
    });
  });

  it('excludes the local port blocks in a development build', () => {
    expect(ownSites('development')).toContain('http://localhost:3100/*');
  });
});

describe('the permission', () => {
  it('turns Live links off and unregisters when every site is given back', async () => {
    createLinks(fakeApi());
    await writeSettings({ liveLinks: true });
    mock(chrome.permissions.contains).mockResolvedValue(false);
    mock(chrome.scripting.getRegisteredContentScripts).mockResolvedValue([{ id: LINKS_SCRIPT_ID }]);
    fire(chrome.permissions.onRemoved, { origins: [ALL_SITES] });
    await vi.waitFor(() =>
      expect(mock(chrome.scripting.unregisterContentScripts)).toHaveBeenCalled(),
    );
    expect((await readSettings()).liveLinks).toBe(false);
  });

  it('registers once every site is granted while Live links is on', async () => {
    createLinks(fakeApi());
    await writeSettings({ liveLinks: true });
    mock(chrome.permissions.contains).mockResolvedValue(true);
    fire(chrome.permissions.onAdded, { origins: [ALL_SITES] });
    await vi.waitFor(() =>
      expect(mock(chrome.scripting.registerContentScripts)).toHaveBeenCalled(),
    );
  });

  it('ignores other permissions', async () => {
    createLinks(fakeApi());
    fire(chrome.permissions.onAdded, { permissions: ['tabs'] });
    await Promise.resolve();
    expect(mock(chrome.permissions.contains)).not.toHaveBeenCalled();
  });
});

describe('linkBadges', () => {
  it('marks the asked items someone is in, from one read of Live Now a minute', async () => {
    const api = fakeApi();
    const links = createLinks(api);
    await expect(links.linkBadges({ ids: ['abc123', 'zzz999', 'other'] })).resolves.toEqual({
      abc123: true,
      zzz999: true,
    });
    await links.linkBadges({ ids: ['abc123'] });
    expect(api.index.listItems).toHaveBeenCalledTimes(1);
  });

  it('marks nothing when the read fails (signed out)', async () => {
    const links = createLinks(
      fakeApi({ listItems: vi.fn(async () => Promise.reject(new Error('x'))) }),
    );
    await expect(links.linkBadges({ ids: ['abc123'] })).resolves.toEqual({});
  });
});

describe('linkCard', () => {
  const href = `${itemUrl('livediagram', 'abc123')}#t=tab1`;

  it('reads the item, its latest change, comments and who is in it', async () => {
    const card = await createLinks(fakeApi()).linkCard({ href });
    expect(card).toMatchObject({
      state: 'ok',
      link: { app: 'livediagram', id: 'abc123', tab: 'tab1' },
      access: 'edit',
      comments: 4,
      people: ['Sam Rivera'],
      inCall: false,
      latest: { who: 'Sam Rivera', what: 'edited it', at: 500 },
    });
  });

  it('prefers the item’s live call for who is in it', async () => {
    const api = fakeApi({
      itemCalls: vi.fn(async () => ({
        live: { live: true, people: 2, names: ['Ada', 'Priya'], link: 'x' },
        meetings: [],
      })),
    });
    await expect(createLinks(api).linkCard({ href })).resolves.toMatchObject({
      people: ['Ada', 'Priya'],
      inCall: true,
    });
  });

  it('says denied for an item the person can’t open, and signed out on a 401', async () => {
    const denied = fakeApi({
      getItem: vi.fn(async () => Promise.reject(new IndexError(404, 'not_found'))),
    });
    await expect(createLinks(denied).linkCard({ href })).resolves.toMatchObject({
      state: 'denied',
    });
    const out = fakeApi({
      getItem: vi.fn(async () => Promise.reject(new IndexError(401, 'unauthorized'))),
    });
    await expect(createLinks(out).linkCard({ href })).resolves.toMatchObject({
      state: 'signed_out',
    });
  });

  it('passes other failures on, and answers null for a link that isn’t an item', async () => {
    const broken = fakeApi({
      getItem: vi.fn(async () => Promise.reject(new IndexError(500, 'internal'))),
    });
    await expect(createLinks(broken).linkCard({ href })).rejects.toBeTruthy();
    await expect(
      createLinks(fakeApi()).linkCard({ href: 'https://example.com/x' }),
    ).resolves.toBeNull();
  });

  it('requests access', async () => {
    const api = fakeApi();
    await expect(createLinks(api).linkRequestAccess({ id: 'abc123' })).resolves.toBe(true);
    expect(api.index.requestAccess).toHaveBeenCalledWith('abc123');
  });
});
