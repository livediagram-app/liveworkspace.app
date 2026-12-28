import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { __setOfflineBackend } from '../offline/offline-store';
import { memBackend } from '../offline/offline-test-utils';
import { ITEM_BUSY_RETRIES, writeItem } from './items';

// docs/specs/026-plan/items.md "Changing items": a write the store answers `item_busy` (nothing written) is sent
// again, so a quick run of new cards keeps every one; any other refusal is not.

const scope = { ownerId: 'owner-me', projectId: 'doc-cloud', shareCode: null, tabId: null };
const by = { id: 'p-me', name: 'Me', color: '#2563eb' };
const create = { kind: 'create' as const, creates: [{ id: 'i1', type: 'task', title: 'A' }] };
const busy = () =>
  Response.json({ error: 'item_busy', message: 'the item kept changing' }, { status: 409 });

beforeEach(() => {
  __setOfflineBackend(memBackend());
  vi.useFakeTimers();
});
afterEach(() => {
  __setOfflineBackend(null);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('writeItem when the store is busy', () => {
  it('sends the write again until it lands', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(busy())
      .mockResolvedValueOnce(busy())
      .mockResolvedValueOnce(
        Response.json({ item: { id: 'i1', key: 7 }, rev: 4 }, { status: 201 }),
      );
    vi.stubGlobal('fetch', fetch);
    const answer = writeItem(scope, create as never, by);
    await vi.runAllTimersAsync();
    expect((await answer).upserts.map((i) => i.id)).toEqual(['i1']);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('gives up after its retries, with the busy refusal', async () => {
    const fetch = vi.fn(async () => busy());
    vi.stubGlobal('fetch', fetch);
    const answer = writeItem(scope, create as never, by).catch((e: unknown) => e);
    await vi.runAllTimersAsync();
    expect((await answer) as { code?: string }).toMatchObject({ code: 'item_busy' });
    expect(fetch).toHaveBeenCalledTimes(ITEM_BUSY_RETRIES + 1);
  });

  it('never repeats any other refusal', async () => {
    const fetch = vi.fn(async () =>
      Response.json({ error: 'item_exists', message: 'taken' }, { status: 409 }),
    );
    vi.stubGlobal('fetch', fetch);
    const answer = writeItem(scope, create as never, by).catch((e: unknown) => e);
    await vi.runAllTimersAsync();
    expect((await answer) as { code?: string }).toMatchObject({ code: 'item_exists' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  // Cards dragged or edited together race as one card does, and a batch may land in part.
  it('sends again only what a busy many-item change did not land, keeping what did', async () => {
    const sent: string[][] = [];
    const answers = [
      busy,
      () => Response.json({ error: 'item_busy', items: [{ id: 'i1' }], rev: 5 }, { status: 409 }),
      () => Response.json({ items: [{ id: 'i2' }], rev: 6 }),
    ];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init: RequestInit) => {
        const body = JSON.parse(init.body as string) as { items: { id: string }[] };
        sent.push(body.items.map((i) => i.id));
        return answers[sent.length - 1]!();
      }),
    );
    const moves = ['i1', 'i2'].map((id) => ({ id, move: { after: null } }));
    const answer = writeItem(scope, { kind: 'moves', moves } as never, by);
    await vi.runAllTimersAsync();
    expect(await answer).toMatchObject({ upserts: [{ id: 'i1' }, { id: 'i2' }], rev: 6 });
    expect(sent).toEqual([['i1', 'i2'], ['i1', 'i2'], ['i2']]);
  });

  it('does not send a merge again once part of it landed', async () => {
    const fetch = vi.fn(async () =>
      Response.json({ error: 'item_busy', items: [{ id: 'i1' }], rev: 5 }, { status: 409 }),
    );
    vi.stubGlobal('fetch', fetch);
    const patches = ['i1', 'i2'].map((id) => ({ id, patch: { set: { title: 'A' } } }));
    const merge = { keep: 'i1', from: 'i2' };
    const answer = writeItem(scope, { kind: 'patches', patches, merge } as never, by).catch(
      (e: unknown) => e,
    );
    await vi.runAllTimersAsync();
    expect(await answer).toMatchObject({ code: 'item_busy', landed: { upserts: [{ id: 'i1' }] } });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
