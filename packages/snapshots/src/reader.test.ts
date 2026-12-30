// What a reader who is not the item's owner is handed of a snapshot (each product's docs/specs/013-workspace/snapshots.md
// "Whose ids a reader sees"). The roles are each product's test (test/reader-roles.ts).
import { describe, expect, it } from 'vitest';
import { snapshotSummaryFor, snapshotTextFor } from './reader';
import { automationAuthor, type SnapshotSummary } from './wire';

const bo = { id: 'user_bo', ownsItem: false };
const nobody = { id: null, ownsItem: false };
const owner = { id: 'user_ada', ownsItem: true };

describe('snapshotTextFor', () => {
  const file = (comments: unknown) =>
    JSON.stringify({ tabs: [{ elements: [{ t: { comments } }] }] });
  const both = file([
    { id: '1', authorId: 'user_ada', tokenId: 'tok_a', authorName: 'Ada' },
    { id: '2', authorId: 'user_bo', tokenId: 'tok_b', authorName: 'Bo' },
    { id: '3', tokenId: 'tok_c' },
    null,
  ]);

  it('is the stored text for the owner, and for a file naming no author', () => {
    expect(snapshotTextFor(both, owner)).toBe(both);
    const plain = '{ "tabs": [] }';
    expect(snapshotTextFor(plain, bo)).toBe(plain);
  });

  it("drops every id but the reader's own, and nothing else", () => {
    expect(snapshotTextFor(both, bo)).toBe(
      file([
        { id: '1', authorName: 'Ada' },
        { id: '2', authorId: 'user_bo', tokenId: 'tok_b', authorName: 'Bo' },
        { id: '3' },
        null,
      ]),
    );
    expect(snapshotTextFor(both, nobody)).not.toMatch(/user_|tok_/);
    expect(snapshotTextFor(file([{ tokenId: 'tok_c' }]), nobody)).toBe(file([{}]));
  });

  it('never sends a text it could not read', () => {
    expect(snapshotTextFor('{"authorId": ', bo)).toBeNull();
  });
});

describe('snapshotSummaryFor', () => {
  const by = (author: SnapshotSummary['author']): SnapshotSummary => ({
    id: 's1',
    name: null,
    kind: 'manual',
    author,
    createdAt: 1,
    bytes: 1,
  });
  const ada = by({ id: 'user_ada', name: 'Ada', color: '#f00' });

  it("names who took it without their id, unless it is the reader's own, a rule's or nobody's", () => {
    expect(snapshotSummaryFor(ada, bo).author).toEqual({ id: '', name: 'Ada', color: '#f00' });
    expect(snapshotSummaryFor(ada, owner)).toBe(ada);
    expect(snapshotSummaryFor(ada, { id: 'user_ada', ownsItem: false })).toBe(ada);
    for (const kept of [by(automationAuthor('Weekly')), by(null)])
      expect(snapshotSummaryFor(kept, bo)).toBe(kept);
  });
});
