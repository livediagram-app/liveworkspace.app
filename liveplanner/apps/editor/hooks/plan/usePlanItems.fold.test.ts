// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Item, ItemStoreState, ItemWrite } from '@liveplanner/items';
import { forgetPlanQueues } from '@/lib/offline-queue/plan-queue';

// docs/specs/026-plan/blueprints/item-store.md "Optimistic": a write is applied over everything the store has been
// told, drawn yet or not, so an answer or a teammate's change that lands just before it is never lost.

const api = vi.hoisted(() => ({ fetchItems: vi.fn(), writeItem: vi.fn() }));
vi.mock('@/lib/api/items', () => api);
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

import { BIG_ITEMS_CHANGE, usePlanItems } from './usePlanItems';

const PERSON = { id: 'p', name: 'Me', color: '#2563eb' };
const card = (id: string, title: string, key: number, rev = 1): Item => ({
  id,
  type: 'task',
  key,
  rank: `a${key}`,
  fields: { title, status: 'todo' },
  rev,
  createdAt: 0,
  updatedAt: 0,
  createdBy: PERSON,
  updatedBy: PERSON,
});
const store = (items: Item[], rev: number): ItemStoreState => ({ items, rev, nextKey: 3 });
const retitle = (id: string, title: string): ItemWrite => ({
  kind: 'patch',
  id,
  patch: { set: { title } },
});

async function mount() {
  const hook = renderHook(() =>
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
  await waitFor(() => expect(hook.result.current.status).toBe('ready'));
  return hook.result;
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  forgetPlanQueues();
  api.fetchItems.mockResolvedValue(
    store([card('item-one', 'One', 1), card('item-two', 'Two', 2)], 1),
  );
  api.writeItem.mockReturnValue(new Promise(() => {}));
});

describe('a write made before the last change is drawn', () => {
  it('keeps a teammate’s change that landed just before it', async () => {
    const result = await mount();
    act(() => {
      result.current.receive({
        kind: 'items',
        upserts: [card('item-two', 'Two, by a teammate', 2, 2)],
        removed: [],
        rev: 2,
      });
      void result.current.write(retitle('item-one', 'One, by me'));
    });
    expect(result.current.items.get('item-one')?.fields.title).toBe('One, by me');
    expect(result.current.items.get('item-two')?.fields.title).toBe('Two, by a teammate');
  });

  it('keeps what the api answered the write before it', async () => {
    const result = await mount();
    // The api numbered the new card 7: two people were adding at once.
    api.writeItem.mockResolvedValueOnce({
      upserts: [card('item-new', 'New', 7)],
      removed: [],
      rev: 2,
    });
    await act(async () => {
      await result.current.write({
        kind: 'create',
        creates: [{ id: 'item-new', type: 'task', fields: { title: 'New' } }],
      });
      void result.current.write(retitle('item-one', 'One, by me'));
    });
    expect(result.current.items.get('item-new')?.key).toBe(7);
  });

  it('keeps a big change still being drawn', async () => {
    const result = await mount();
    const many = Array.from({ length: BIG_ITEMS_CHANGE }, (_, i) =>
      card(`item-many-${i}`, `Card ${i}`, i + 10),
    );
    act(() => {
      result.current.receive({ kind: 'items', upserts: many, removed: [], rev: 2 });
      void result.current.write(retitle('item-one', 'One, by me'));
    });
    expect(result.current.items.size).toBe(BIG_ITEMS_CHANGE + 2);
    expect(result.current.items.get('item-one')?.fields.title).toBe('One, by me');
  });
});

describe('two people changing one list at once', () => {
  const step = (text: string, done = false) => ({ text, done });
  const listed = (rev: number, checklist: Item['fields'][string]): Item => {
    const one = card('item-one', 'One', 1, rev);
    return { ...one, fields: { ...one.fields, checklist } };
  };

  it('keeps both ticks when a teammate’s lands just before mine', async () => {
    api.fetchItems.mockResolvedValue(store([listed(1, [step('a'), step('b')])], 1));
    const result = await mount();
    const mine = [step('a', true), step('b')];
    let answer: (v: unknown) => void = () => {};
    api.writeItem.mockReturnValueOnce(new Promise((r) => (answer = r)));
    let sent: Promise<boolean>;
    act(() => {
      sent = result.current.write({
        kind: 'patch',
        id: 'item-one',
        patch: { set: { checklist: mine } },
      });
    });
    await act(async () => {
      const upserts = [listed(2, [step('a'), step('b', true)])];
      result.current.receive({ kind: 'items', upserts, removed: [], rev: 2 });
      answer({ upserts: [listed(3, mine)], removed: [], rev: 3 });
      await sent;
    });
    const both = [step('a', true), step('b', true)];
    expect(result.current.items.get('item-one')?.fields['checklist']).toEqual(both);
    expect(api.writeItem).toHaveBeenCalledTimes(2);
    expect(api.writeItem.mock.calls[1]![1]).toEqual({
      kind: 'patch',
      id: 'item-one',
      patch: { set: { checklist: both } },
    });
  });
});
