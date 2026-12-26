// Offline comes along (liveworkspace/docs/specs/004-index/one-explorer.md "Offline comes along", Work Tracker 2018): the
// payload a door carries, each door's rewrite, and liveworkspace.app's copy.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ThisBrowserItem } from './this-browser';
import {
  decodeOfflineCarry,
  encodeOfflineCarry,
  explorerDoorHref,
  OFFLINE_CARRY_MAX,
  OFFLINE_CARRY_PARAM,
  OFFLINE_CARRY_TITLE_MAX,
  offlineCopyKey,
  readOfflineCopy,
  subscribeOfflineCopy,
  takeOfflineCarry,
  writeOfflineCopy,
} from './this-browser-carry';

const item = (id: string, over: Partial<ThisBrowserItem> = {}): ThisBrowserItem => ({
  id,
  title: `Map ${id}`,
  createdAt: 1000,
  updatedAt: 2000,
  lastOpenedAt: 3000,
  trashedAt: null,
  ...over,
});

const b64 = (value: unknown) =>
  btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const HERE = { href: 'https://livediagram.app/document/m1', origin: 'https://livediagram.app' };

afterEach(() => localStorage.clear());

describe('the payload', () => {
  it('carries the live items, newest change first, and reads back as they were', () => {
    const items = [
      item('old', { updatedAt: 10 }),
      item('new', { updatedAt: 20, folderId: 'f1', title: 'Offsite ✨' }),
      item('binned', { trashedAt: 5 }),
      item('kept', { archivedAt: 6 }),
    ];
    const carry = decodeOfflineCarry(encodeOfflineCarry('livediagram', items, 99), 'livediagram');
    expect(carry).toEqual({
      app: 'livediagram',
      at: 99,
      n: 2,
      items: [
        { ...item('new', { updatedAt: 20, title: 'Offsite ✨' }), folderId: 'f1' },
        item('old', { updatedAt: 10 }),
      ],
    });
  });

  it('cuts the list and long titles, and says how many there are', () => {
    const many = Array.from({ length: OFFLINE_CARRY_MAX + 5 }, (_, i) =>
      item(`i${i}`, { updatedAt: i, title: 'x'.repeat(OFFLINE_CARRY_TITLE_MAX + 50) }),
    );
    const carry = decodeOfflineCarry(encodeOfflineCarry('livediagram', many), 'livediagram');
    expect(carry?.items).toHaveLength(OFFLINE_CARRY_MAX);
    expect(carry?.n).toBe(OFFLINE_CARRY_MAX + 5);
    expect(carry?.items[0]?.title).toHaveLength(OFFLINE_CARRY_TITLE_MAX);
    expect(carry?.items[0]?.id).toBe(`i${OFFLINE_CARRY_MAX + 4}`);
  });

  it('carries an empty list too, and one never opened', () => {
    expect(decodeOfflineCarry(encodeOfflineCarry('liveplanner', []), 'liveplanner')?.items).toEqual(
      [],
    );
    const unopened = decodeOfflineCarry(
      encodeOfflineCarry('liveplanner', [item('a', { lastOpenedAt: null })]),
      'liveplanner',
    );
    expect(unopened?.items[0]?.lastOpenedAt).toBeNull();
  });

  it('refuses another app’s, another version, and anything malformed, whole', () => {
    const good = { v: 1, app: 'livediagram', at: 1, n: 1, items: [['a', 'A', 1, 2, null, null]] };
    expect(decodeOfflineCarry(b64(good), 'livediagram')?.items).toHaveLength(1);
    expect(
      decodeOfflineCarry(encodeOfflineCarry('liveplanner', [item('a')]), 'livediagram'),
    ).toBeNull();
    for (const bad of [
      { ...good, v: 2 },
      { ...good, at: 'soon' },
      { ...good, n: null },
      { ...good, items: 'none' },
      { ...good, items: [['', 'A', 1, 2, null, null]] },
      { ...good, items: [['x'.repeat(201), 'A', 1, 2, null, null]] },
      { ...good, items: [['a', 3, 1, 2, null, null]] },
      { ...good, items: [['a', 'A', 'one', 2, null, null]] },
      { ...good, items: [['a', 'A', 1, 2, 'later', null]] },
      { ...good, items: [['a', 'A', 1, 2, null, 7]] },
      { ...good, items: [['a', 'A', 1, 2, null]] },
      { ...good, items: [{ id: 'a' }] },
      { ...good, items: Array.from({ length: OFFLINE_CARRY_MAX + 1 }, () => good.items[0]) },
      null,
    ])
      expect(decodeOfflineCarry(b64(bad), 'livediagram')).toBeNull();
    expect(decodeOfflineCarry('not base64 !!', 'livediagram')).toBeNull();
    expect(decodeOfflineCarry(btoa('{nope'), 'livediagram')).toBeNull();
    // Bytes that are not UTF-8.
    expect(decodeOfflineCarry(btoa(String.fromCharCode(0xff, 0xfe)), 'livediagram')).toBeNull();
  });
});

describe('each door', () => {
  const list = [item('m1'), item('gone', { trashedAt: 1 })];

  it('sends an open item’s door for an Offline item to the app’s own Offline view', () => {
    expect(explorerDoorHref('livediagram', '/explorer?item=m1', HERE, list)).toBe(
      'https://livediagram.app/explorer/offline?item=m1',
    );
    // The platform's door, from the phone's Apps drawer, too.
    expect(
      explorerDoorHref(
        'livediagram',
        'https://liveworkspace.app/explorer?item=m1&from=livediagram',
        HERE,
        list,
      ),
    ).toBe('https://livediagram.app/explorer/offline?item=m1');
  });

  it('carries the list on every other door to the Explorer', () => {
    for (const href of [
      '/explorer',
      '/explorer/inbox',
      '/explorer?item=cloud-item',
      '/explorer?item=gone',
      'https://liveworkspace.app/explorer?from=livediagram',
    ]) {
      const out = new URL(explorerDoorHref('livediagram', href, HERE, list));
      const payload = new URLSearchParams(out.hash.slice(1)).get(OFFLINE_CARRY_PARAM);
      expect(payload, href).not.toBeNull();
      expect(decodeOfflineCarry(payload!, 'livediagram')?.items.map((i) => i.id)).toEqual(['m1']);
    }
  });

  it('keeps a fragment the door already had', () => {
    const out = new URL(explorerDoorHref('livediagram', '/explorer#tab=1', HERE, list));
    const fragment = new URLSearchParams(out.hash.slice(1));
    expect(fragment.get('tab')).toBe('1');
    expect(fragment.get(OFFLINE_CARRY_PARAM)).not.toBeNull();
  });

  it('leaves Offline’s own links, other pages, other sites and other apps’ Explorers alone', () => {
    for (const href of [
      '/explorer/offline',
      '/explorer/offline?folder=f1',
      '/document/m1',
      '/explorers',
      'https://liveworkspace.app/explorer',
      'https://liveworkspace.app/explorer?from=liveplanner',
      'https://example.com/explorer?from=livediagram',
      'mailto:someone@example.com',
      'http://[bad',
    ])
      expect(explorerDoorHref('livediagram', href, HERE, list), href).toBe(href);
  });
});

describe('liveworkspace.app’s copy', () => {
  it('takes the payload out of the fragment, keeping the rest', () => {
    expect(takeOfflineCarry(`#${OFFLINE_CARRY_PARAM}=abc`)).toEqual({ payload: 'abc', rest: '' });
    expect(takeOfflineCarry(`#tab=1&${OFFLINE_CARRY_PARAM}=abc`)).toEqual({
      payload: 'abc',
      rest: '#tab=1',
    });
    expect(takeOfflineCarry('#tab=1')).toEqual({ payload: null, rest: '#tab=1' });
    expect(takeOfflineCarry('')).toEqual({ payload: null, rest: '' });
  });

  it('keeps a carry whole, tells this tab, and an empty one removes it', () => {
    const heard = vi.fn();
    const stop = subscribeOfflineCopy('livediagram', heard);
    const other = vi.fn();
    const stopOther = subscribeOfflineCopy('liveplanner', other);
    expect(writeOfflineCopy({ app: 'livediagram', at: 5, n: 1, items: [item('a')] })).toBe(true);
    expect(readOfflineCopy('livediagram')?.items.map((i) => i.id)).toEqual(['a']);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(other).not.toHaveBeenCalled();
    // Another tab's write.
    window.dispatchEvent(new StorageEvent('storage', { key: offlineCopyKey('livediagram') }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'something-else' }));
    expect(heard).toHaveBeenCalledTimes(2);
    expect(writeOfflineCopy({ app: 'livediagram', at: 6, n: 0, items: [] })).toBe(true);
    expect(localStorage.getItem(offlineCopyKey('livediagram'))).toBeNull();
    expect(readOfflineCopy('livediagram')).toBeNull();
    stop();
    stopOther();
    writeOfflineCopy({ app: 'livediagram', at: 7, n: 1, items: [item('b')] });
    expect(heard).toHaveBeenCalledTimes(3);
  });

  it('says so when this browser won’t keep it, and reads nothing it can’t parse', () => {
    const full = {
      getItem: () => 'garbage',
      setItem: () => {
        throw new Error('full');
      },
      removeItem: () => {},
    } as unknown as Storage;
    expect(writeOfflineCopy({ app: 'livediagram', at: 1, n: 1, items: [item('a')] }, full)).toBe(
      false,
    );
    expect(writeOfflineCopy({ app: 'livediagram', at: 1, n: 1, items: [item('a')] }, null)).toBe(
      false,
    );
    expect(readOfflineCopy('livediagram', full)).toBeNull();
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
    } as unknown as Storage;
    expect(readOfflineCopy('livediagram', broken)).toBeNull();
  });
});
