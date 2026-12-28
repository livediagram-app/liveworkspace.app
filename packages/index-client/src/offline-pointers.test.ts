import { describe, expect, it } from 'vitest';
import { createIndexClient } from './client';
import {
  OFFLINE_POINTERS_MAX,
  OFFLINE_POINTER_TITLE_MAX,
  offlinePointerKey,
  offlinePointerPrefix,
  readOfflinePointerItems,
} from './offline-pointers';

const item = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  title: `T ${id}`,
  updatedAt: 5,
  ...extra,
});

describe('readOfflinePointerItems', () => {
  it('adds the app and its kind to each item', () => {
    expect(readOfflinePointerItems({ items: [item('a')] }, 'livediagram')).toEqual([
      { id: 'a', app: 'livediagram', kind: 'canvas', title: 'T a', updatedAt: 5 },
    ]);
  });

  it('reads an empty list', () => {
    expect(readOfflinePointerItems({ items: [] }, 'liveplanner')).toEqual([]);
  });

  it('cuts a long title and keeps the first of a repeated id', () => {
    const long = 'x'.repeat(OFFLINE_POINTER_TITLE_MAX + 20);
    const read = readOfflinePointerItems(
      { items: [item('a', { title: long }), item('a', { title: 'second' })] },
      'livedocuments',
    );
    expect(read).toHaveLength(1);
    expect(read![0]!.title).toHaveLength(OFFLINE_POINTER_TITLE_MAX);
  });

  it('refuses the whole body for anything that is not an item', () => {
    const refused: unknown[] = [
      null,
      {},
      { items: 'a' },
      { items: Array.from({ length: OFFLINE_POINTERS_MAX + 1 }, (_, i) => item(`i${i}`)) },
      { items: [null] },
      { items: ['a'] },
      { items: [item('')] },
      { items: [item('x'.repeat(201))] },
      { items: [{ id: 5, title: 't', updatedAt: 1 }] },
      { items: [item('a', { title: 7 })] },
      { items: [item('a', { updatedAt: 'now' })] },
      { items: [item('a', { updatedAt: Number.NaN })] },
    ];
    for (const body of refused) expect(readOfflinePointerItems(body, 'livedesign')).toBeNull();
  });

  it('takes exactly the most', () => {
    const items = Array.from({ length: OFFLINE_POINTERS_MAX }, (_, i) => item(`i${i}`));
    expect(readOfflinePointerItems({ items }, 'livehuddle')).toHaveLength(OFFLINE_POINTERS_MAX);
  });
});

describe('keys', () => {
  it('name the owner, the browser and the app', () => {
    expect(offlinePointerKey('guest_1', 'guest_1', 'liveknowledge')).toBe(
      'guest_1:guest_1:liveknowledge',
    );
    expect(offlinePointerPrefix('user_1')).toBe('user_1:');
  });
});

describe('the client', () => {
  it('puts one app’s list and lists every entry', async () => {
    const seen: { url: string; method: string; body: unknown }[] = [];
    const doFetch = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
      seen.push({
        url: String(input),
        method: init.method ?? 'GET',
        body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined,
      });
      return init.method === 'PUT'
        ? new Response(null, { status: 204 })
        : Response.json({ items: [] });
    }) as typeof fetch;
    const client = createIndexClient({ getToken: () => 'tok', fetch: doFetch });
    await client.putOfflinePointers('livediagram', [{ id: 'a', title: 'A', updatedAt: 1 }]);
    await expect(client.listOfflinePointers()).resolves.toEqual({ items: [] });
    expect(seen).toEqual([
      {
        url: '/api/index/offline-pointers/livediagram',
        method: 'PUT',
        body: { items: [{ id: 'a', title: 'A', updatedAt: 1 }] },
      },
      { url: '/api/index/offline-pointers', method: 'GET', body: undefined },
    ]);
  });
});
