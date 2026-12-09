import { describe, expect, it } from 'vitest';
import { articleBlockRevealId, peerRevealItemsOf } from './peer-reveals';

// liveworkspace/docs/specs/011-workbench/peer-activity.md "A peer's edit shows where it lands": which elements a
// person's room op names, and how.
describe('peerRevealItemsOf', () => {
  const el = (id: string) => ({ id, type: 'shape' });

  it('reads an added, changed, patched and removed element', () => {
    expect(
      peerRevealItemsOf({ kind: 'el', tabId: 't', op: { kind: 'add', element: el('a'), at: 0 } }),
    ).toEqual({
      tabId: 't',
      items: [{ id: 'a', kind: 'added' }],
    });
    expect(
      peerRevealItemsOf({ kind: 'el', tabId: 't', op: { kind: 'update', element: el('a') } })
        ?.items,
    ).toEqual([{ id: 'a', kind: 'changed' }]);
    expect(
      peerRevealItemsOf({ kind: 'el', tabId: 't', op: { kind: 'patch', id: 'a', set: {} } })?.items,
    ).toEqual([{ id: 'a', kind: 'changed' }]);
    expect(
      peerRevealItemsOf({ kind: 'el', tabId: 't', op: { kind: 'remove', id: 'a' } })?.items,
    ).toEqual([{ id: 'a', kind: 'removed' }]);
  });

  it("reads one field's delta as a change", () => {
    expect(
      peerRevealItemsOf({ kind: 'el-delta', tabId: 't', elementId: 'a', delta: { kind: 'check' } }),
    ).toEqual({
      tabId: 't',
      items: [{ id: 'a', kind: 'changed' }],
    });
  });

  it('names nothing for a reorder, a vote, a whole tab, metadata, presence or anything malformed', () => {
    for (const op of [
      { kind: 'el', tabId: 't', op: { kind: 'reorder', ids: ['a'] } },
      { kind: 'vote', tabId: 't', elementId: 'a', voter: 'v', delta: 1 },
      { kind: 'tab', tabId: 't', tab: { id: 't', elements: [] } },
      { kind: 'tab-meta', tabId: 't', patch: {} },
      { kind: 'cursor', tabId: 't', x: 1, y: 2 },
      { kind: 'el', tabId: 't', op: { kind: 'add', element: { id: '' } } },
      { kind: 'el', op: { kind: 'remove', id: 'a' } },
      { kind: 'el-delta', tabId: 't' },
      null,
      'el',
    ]) {
      expect(peerRevealItemsOf(op)).toBeNull();
    }
  });
});

describe('peerRevealItemsOf, an article', () => {
  it("marks each block put and each table cell's table as changed, once", () => {
    expect(
      peerRevealItemsOf({
        kind: 'article',
        tabId: 't1',
        flow: 'f',
        ops: [
          { kind: 'put', block: { id: 'b1' } },
          { kind: 'put', block: { id: 'b1' }, after: null },
          { kind: 'cell', block: 'tbl', row: 'r', col: 'c', runs: [] },
        ],
      }),
    ).toEqual({
      tabId: 't1',
      items: [
        { id: articleBlockRevealId('f', 'b1'), kind: 'changed' },
        { id: articleBlockRevealId('f', 'tbl'), kind: 'changed' },
      ],
    });
  });

  it('gives nothing for a removal, a style or a whole article gone', () => {
    expect(
      peerRevealItemsOf({
        kind: 'article',
        tabId: 't',
        flow: 'f',
        ops: [{ kind: 'remove', id: 'b' }],
      }),
    ).toBeNull();
    expect(peerRevealItemsOf({ kind: 'article', tabId: 't', flow: 'f', removed: true })).toBeNull();
  });
});
