// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Item, ItemStoreState, ItemWrite } from '@liveplanner/items';
import type { ItemWriteAnswer } from '@/lib/api/items';
import { forgetPlanQueues } from '@/lib/offline-queue/plan-queue';

// docs/specs/026-plan/blueprints/item-store.md "Optimistic": a read of the store that crosses a write never takes the
// written card away, whether the write is still on its way or was answered while the read was. A card added and
// opened at once (plan-board.md "Open an item") must not blink out, or its panel closes with its address.

const api = vi.hoisted(() => ({
  fetchItems: vi.fn(),
  writeItem: vi.fn(),
}));
vi.mock('@/lib/api/items', () => api);
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

import { usePlanItems } from './usePlanItems';

const PERSON = { id: 'p', name: 'Me', color: '#2563eb' };
const card = (title: string, id: string, key: number): Item => ({
  id,
  type: 'task',
  key,
  rank: 'i',
  fields: { title, status: 'todo' },
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: PERSON,
  updatedBy: PERSON,
});
const FIRST = card('First', 'item-one', 1);
const NEW = card('New task', 'item-two', 2);
const ADD: ItemWrite = {
  kind: 'create',
  creates: [{ id: 'item-two', type: 'task', fields: { title: 'New task', status: 'todo' } }],
};
const store = (items: Item[], rev: number): ItemStoreState => ({ items, rev, nextKey: 3 });

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

function mount() {
  return renderHook(() =>
    usePlanItems({
      projectId: 'doc',
      ready: true,
      ownerId: 'owner-me',
      name: 'Me',
      color: '#2563eb',
      shareCode: null,
      tabScope: null,
      pushUndo: vi.fn(),
      onError: vi.fn(),
      level: 'edit',
    }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  forgetPlanQueues();
  api.fetchItems.mockResolvedValue(store([FIRST], 1));
});

describe('a read of the store that crosses a write', () => {
  it('lays a write still on its way back over the copy it reads', async () => {
    const { result } = mount();
    await waitFor(() => expect(result.current.status).toBe('ready'));
    const answer = deferred<ItemWriteAnswer>();
    api.writeItem.mockReturnValueOnce(answer.promise);
    let written!: Promise<boolean>;
    act(() => {
      written = result.current.write(ADD);
    });
    expect(result.current.items.has('item-two')).toBe(true);
    // The room asks for a read; it comes back without the card, which the api has not stored yet.
    act(() => result.current.refetch());
    await waitFor(() => expect(api.fetchItems).toHaveBeenCalledTimes(2));
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.items.get('item-two')?.fields.title).toBe('New task');
    await act(async () => {
      answer.resolve({ upserts: [NEW], removed: [], rev: 2 });
      await written;
    });
    expect(result.current.items.get('item-two')).toEqual(NEW);
  });

  it('reads again when the write was answered while an older copy was on its way', async () => {
    const { result } = mount();
    await waitFor(() => expect(result.current.status).toBe('ready'));
    const stale = deferred<ItemStoreState>();
    api.fetchItems.mockReturnValueOnce(stale.promise);
    act(() => result.current.refetch());
    await waitFor(() => expect(api.fetchItems).toHaveBeenCalledTimes(2));
    // The read is out; the card is added and answered before it comes back.
    api.writeItem.mockResolvedValueOnce({ upserts: [NEW], removed: [], rev: 2 });
    await act(async () => {
      await result.current.write(ADD);
    });
    api.fetchItems.mockResolvedValueOnce(store([FIRST, NEW], 2));
    await act(async () => {
      stale.resolve(store([FIRST], 1));
      await stale.promise;
    });
    expect(result.current.items.has('item-two')).toBe(true);
    await waitFor(() => expect(api.fetchItems).toHaveBeenCalledTimes(3));
    await waitFor(() => expect(result.current.store.rev).toBe(2));
    expect(result.current.items.get('item-two')).toEqual(NEW);
  });
});

// "Sending them" (docs/specs/007-editor/offline-changes.md): one card's writes go in the order they were made.
describe('two writes to one card', () => {
  const retitle = (title: string): ItemWrite => ({
    kind: 'patch',
    id: 'item-one',
    patch: { set: { title } },
  });
  const sent = () => api.writeItem.mock.calls.map((c) => c[1] as ItemWrite);
  const written = (title: string, rev: number): ItemWriteAnswer => ({
    upserts: [{ ...card(title, 'item-one', 1), rev }],
    removed: [],
    rev,
  });

  it('never lets an older one, sent again after a dropped connection, put back what the newer changed', async () => {
    const { result } = mount();
    await waitFor(() => expect(result.current.status).toBe('ready'));
    let drop!: (e: unknown) => void;
    api.writeItem.mockReturnValueOnce(new Promise((_, reject) => (drop = reject)));
    api.writeItem.mockResolvedValue(written('Plan launch party', 3));
    api.fetchItems.mockResolvedValue(
      store([{ ...card('Plan launch party', 'item-one', 1), rev: 3 }], 3),
    );
    let first!: Promise<boolean>;
    let second!: Promise<boolean>;
    act(() => {
      first = result.current.write(retitle('Plan launch'));
      second = result.current.write(retitle('Plan launch party'));
    });
    await act(async () => {});
    // The second is on screen, and waits for the first's answer before it is sent.
    expect(result.current.items.get('item-one')?.fields.title).toBe('Plan launch party');
    expect(sent()).toEqual([retitle('Plan launch')]);
    await act(async () => {
      drop(new TypeError('Failed to fetch'));
      await Promise.all([first, second]);
    });
    await waitFor(() => expect(result.current.isWriting('item-one')).toBe(false));
    // Whatever went again, the newest title went last.
    const last = sent().at(-1)!;
    const patches = last.kind === 'patches' ? last.patches : last.kind === 'patch' ? [last] : [];
    expect(patches.at(-1)?.patch.set?.title).toBe('Plan launch party');
    await waitFor(() =>
      expect(result.current.items.get('item-one')?.fields.title).toBe('Plan launch party'),
    );
  });

  it('sends the second as soon as the first is answered, and never holds another card’s', async () => {
    const { result } = mount();
    await waitFor(() => expect(result.current.status).toBe('ready'));
    const answer = deferred<ItemWriteAnswer>();
    api.writeItem.mockReturnValueOnce(answer.promise);
    api.writeItem.mockResolvedValue({ upserts: [], removed: [], rev: 3 });
    const both: Promise<boolean>[] = [];
    act(() => {
      both.push(result.current.write(retitle('One')), result.current.write(retitle('Two')));
      both.push(result.current.write(ADD));
    });
    await act(async () => {});
    expect(sent().map((w) => w.kind)).toEqual(['patch', 'create']);
    await act(async () => {
      answer.resolve(written('One', 2));
      await Promise.all(both);
    });
    expect(sent().at(-1)).toEqual(retitle('Two'));
  });
});
