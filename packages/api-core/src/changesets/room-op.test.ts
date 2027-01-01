import { describe, expect, it } from 'vitest';
import { agentKeyFor, byteLength, changesetRoomOp } from './room-op';

const input = {
  id: 'cs_1',
  tabId: 't1',
  rev: 2,
  prevRev: 1,
  author: { name: 'A', color: '#000' },
  summary: null,
  counts: { added: 1, changed: 1, removed: 1 },
  elementOps: [
    { kind: 'add', element: { id: 'a' }, at: 0 },
    { kind: 'update', element: { id: 'b' } },
    { kind: 'update', element: { id: 'a' } },
    { kind: 'remove', id: 'c' },
    { kind: 'reorder', ids: ['b', 'a'] },
  ],
} as Parameters<typeof changesetRoomOp<{ id: string; type: string }, { name: string }>>[0];

describe('changesetRoomOp', () => {
  it('carries the element ops when they fit, and only what the changeset has', () => {
    const size = byteLength(JSON.stringify(input.elementOps));
    expect(changesetRoomOp(input, size)).toEqual({
      kind: 'changeset',
      id: 'cs_1',
      tabId: 't1',
      rev: 2,
      prevRev: 1,
      author: input.author,
      counts: input.counts,
      elementOps: input.elementOps,
    });
    expect(
      changesetRoomOp(
        { ...input, summary: 'S', agentKey: 'k', tab: { name: 'T' }, revertOf: 'cs_0' },
        size,
      ),
    ).toMatchObject({ summary: 'S', agentKey: 'k', tab: { name: 'T' }, revertOf: 'cs_0' });
  });

  it('names what it touched, once each, when they do not', () => {
    const op = changesetRoomOp(input, byteLength(JSON.stringify(input.elementOps)) - 1);
    expect(op).toMatchObject({ refetch: true, touched: ['a', 'b', 'c'] });
    expect(op).not.toHaveProperty('elementOps');
  });
});

describe('agentKeyFor', () => {
  it('is the first 12 hex characters of the token id hashed, never the id', async () => {
    expect(await agentKeyFor('tok_1')).toMatch(/^[0-9a-f]{12}$/);
    expect(await agentKeyFor('tok_1')).toBe(await agentKeyFor('tok_1'));
    expect(await agentKeyFor('tok_1')).not.toBe(await agentKeyFor('tok_2'));
  });
});
