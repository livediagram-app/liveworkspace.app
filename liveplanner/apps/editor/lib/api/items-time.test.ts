import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sentJson } from '@liveworkspace/vitest-config/sent-request';
import { writeItem } from './items';

// docs/specs/026-plan/item-types.md "Time Spent": a time write that waited to be sent says how long ago it was made.

const scope = { ownerId: 'owner-me', projectId: 'doc-cloud', shareCode: null, tabId: null };
const by = { id: 'p-me', name: 'Me', color: '#2563eb' };
const NOW = 1_800_000_000_000;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('writeItem time', () => {
  it('sends how long a stop waited, and nothing extra for one sent at once', async () => {
    const fetch = vi.fn(async () => Response.json({ item: { id: 'i1', rev: 2 }, rev: 2 }));
    vi.stubGlobal('fetch', fetch);
    const op = { op: 'stop', timer: 'timer001', entry: 'entry001' } as const;
    const send = (at?: number) =>
      writeItem(scope, { kind: 'time', id: 'i1', field: 'f-time', op, at }, by);
    await send(NOW - 16 * 3_600_000);
    await send(NOW - 200);
    await send();
    const bodies = fetch.mock.calls.map((c) =>
      sentJson((c as unknown as [string, RequestInit])[1]),
    );
    const plain = { field: 'f-time', ...op };
    expect(bodies).toEqual([{ ...plain, ago: 16 * 3_600_000 }, plain, plain]);
  });
});
