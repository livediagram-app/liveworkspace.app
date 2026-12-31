import { describeRoomClient } from '@liveworkspace/api-core/testing/room-client-suite';
import * as client from './room-client';
import { describe, expect, it, vi } from 'vitest';
import type { ShapeElement, TabLedger } from '@liveplanner/project';
import type { Env } from './types';
import { relayItems, relayItemTypes } from './room-client';

// The room's answer: b cast at seq 5.
const ledger: TabLedger = {
  elements: { card: { responses: { b: { value: '4', at: 1, seq: 5 } } } },
};

function envWith(fetch: (url: string, init?: RequestInit) => Promise<Response>) {
  const stubFetch = vi.fn(fetch);
  const env = {
    PLAN_ROOM: {
      idFromName: (name: string) => name,
      get: () => ({ fetch: stubFetch }),
    },
  } as unknown as Env;
  return { env, stubFetch };
}

describeRoomClient({
  item: 'project',
  store: 'plan',
  client: { ...client },
  shape: 'square',
  ledgerHolds: 'answers',
  ledger,
  ledgerId: 'b',
  mergedIds: (tab) => (tab.elements[0] as ShapeElement).responses?.map((r) => r.participantId),
});

// The item store's relays are ordered broadcasts (docs/specs/026-plan/items.md "Live for everyone").
describe('relayItems and relayItemTypes', () => {
  it('post an ordered op to the room', async () => {
    const { env, stubFetch } = envWith(async () => new Response(null, { status: 204 }));
    await relayItems(env, 'd1', { kind: 'items', upserts: [], removed: ['i1'], rev: 3 });
    await relayItemTypes(env, 'd1', { kind: 'item-types', itemTypes: null });
    const bodies = stubFetch.mock.calls.map(
      (c) => JSON.parse((c as unknown as [string, RequestInit])[1].body as string) as unknown,
    );
    expect(bodies).toEqual([
      { op: { kind: 'items', upserts: [], removed: ['i1'], rev: 3 }, ordered: true },
      { op: { kind: 'item-types', itemTypes: null }, ordered: true },
    ]);
  });

  it('log and carry on when the room cannot be reached', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { env } = envWith(async () => {
      throw new Error('room down');
    });
    await relayItems(env, 'd1', { kind: 'items', upserts: [], removed: [], rev: 1 });
    await relayItemTypes(env, 'd1', { kind: 'item-types', itemTypes: null });
    expect(warn.mock.calls.map((c): unknown => c[0])).toEqual([
      '[room-broadcast] items did not reach the room',
      '[room-broadcast] item types did not reach the room',
    ]);
    warn.mockRestore();
  });
});
