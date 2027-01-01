import { personTagFor } from '@liveworkspace/api-kit/person-tag';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { HeldSelection } from '@liveworkspace/api-kit/changeset-plans';
import type { ChangesetFields } from '../changeset-store';
import { createChangesetRevert, type RevertArgs, type RevertBindings } from './revert';
import type { ChangesetWrite, ChangesetWriteOutcome, StoredTab } from './write';

type El = { id: string; type: string };
type Tab = { name: string; elements: El[] };
type Item = { id: string };
type Args = RevertArgs<object, 'item', Item, ChangesetFields, 'Api'>;
type Outcome = ChangesetWriteOutcome<ChangesetFields>;
type Lint = { lint: string | null };
type Bind = RevertBindings<object, 'item', Item, El, Tab, ChangesetFields, 'Api', Args, Lint>;

const record = {
  id: 'cs_1',
  tabId: 't1',
  tokenId: 'tok_1',
  fingerprints: { before: {}, after: {} },
} as ChangesetFields;
const written = { id: 'cs_2', tabId: 't1', rev: 5, previousRev: 4, rebasedOver: 0 };
const landed: Outcome = { kind: 'written', written, record, text: 'landed' };
const ops = [
  { kind: 'add', element: { id: 'a' }, at: 0 },
  { kind: 'remove', id: 'b' },
  { kind: 'reorder', ids: ['c'] },
];
let parts: Record<'ops' | 'inverse', string | null>;
let stored: StoredTab<Tab> | null;
let selections: HeldSelection[] | null;
let outcomes: Outcome[];
const readSelections = vi.fn(async () => selections);
const write = vi.fn(async (_env: object, _w: ChangesetWrite<Tab, 'item'>): Promise<Outcome> =>
  outcomes.shift()!,
);
const run = vi.fn(async () => {});
const kept = [{ id: 'k', reason: 'changed' }] as never;

const bindings: Bind = {
  noun: 'item',
  getChangesetPart: async (_env, _id, part) => parts[part],
  readStoredTab: async () => stored,
  lastChangesetRev: async () => 3,
  planRevert: () => ({ elements: [{ id: 'b', type: 's' }], reverted: 1, kept }),
  readSelections,
  writeChangeset: write,
  after: { run },
  textFor: (w, itemId, { lint }) => `${w.id} of ${itemId}, ${lint}`,
  confinedRefusal: null,
  lint: (tab) => ({ lint: `lint of ${tab.elements.length}` }),
  noLint: { lint: null },
  writeFields: () => ({ own: 'mine' }),
};
const revert = (over: Partial<Args> = {}, bind: Partial<Bind> = {}) =>
  createChangesetRevert<object, 'item', Item, El, Tab, ChangesetFields, 'Api', Args, Lint>({
    ...bindings,
    ...bind,
  })({
    env: {},
    item: { id: 'I' },
    record,
    author: { id: 'u1', name: 'A', color: '#000' },
    tokenId: null,
    frontDoor: 'Api',
    waitUntil: () => {},
    ...over,
  });
const gone = { status: 404, body: { error: 'not_found' } };

beforeEach(() => {
  parts = { ops: JSON.stringify(ops), inverse: '[]' };
  stored = { tab: { name: 'T', elements: [] }, rev: 4, orderIndex: 2 };
  selections = null;
  outcomes = [landed];
  vi.clearAllMocks();
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('revertChangeset', () => {
  it('writes the plan as a new changeset and counts the reverted one by who made it', async () => {
    expect(await revert()).toEqual({
      status: 200,
      body: { changeset: written, reverted: 1, kept, lint: 'lint of 1' },
    });
    const w = write.mock.calls[0]![1];
    expect(w).toMatchObject({
      itemId: 'I',
      tabId: 't1',
      next: { name: 'T', elements: [{ id: 'b' }] },
      orderIndex: 2,
      tokenName: null,
      own: 'mine',
      summary: null,
      baseRev: 4,
      rebasedOver: 0,
      prevRev: 3,
      results: [],
      revertOf: 'cs_1',
    });
    expect(w.textFor(written)).toBe('cs_2 of I, lint of 1');
    expect(run).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ item: { id: 'I' }, agent: true, action: 'Reverted' }),
    );
    expect(readSelections).not.toHaveBeenCalled();
  });

  it('finds nothing to revert once a part or the tab is gone', async () => {
    parts.ops = null;
    expect(await revert()).toEqual(gone);
    parts = { ops: '[]', inverse: null };
    expect(await revert()).toEqual(gone);
    parts.inverse = '[]';
    stored = null;
    expect(await revert()).toEqual(gone);
    expect(write).not.toHaveBeenCalled();
  });

  it("holds a token's revert off what somebody has selected, before the confined rules", async () => {
    selections = [
      { mine: false, elementIds: ['b'], name: 'B', color: '#111' },
    ] as unknown as HeldSelection[];
    const confinedRefusal = vi.fn(async () => ({ status: 403, body: 'confined' }));
    expect(await revert({ tokenId: 'tok_2' }, { confinedRefusal })).toMatchObject({
      status: 409,
      body: { error: 'elements_held' },
    });
    expect(readSelections).toHaveBeenCalledWith({}, 'I', 't1', await personTagFor('I', 'u1'));
    expect(confinedRefusal).not.toHaveBeenCalled();
    selections = null;
    expect((await revert({ tokenId: 'tok_2', tokenName: 'Bot' })).status).toBe(200);
    expect(write.mock.calls[0]![1].tokenName).toBe('Bot');
  });

  it('writes nothing a confined grant may not leave', async () => {
    const confinedRefusal = vi.fn(
      async (): Promise<{ status: number; body: unknown } | null> => null,
    );
    expect((await revert({}, { confinedRefusal })).status).toBe(200);
    confinedRefusal.mockResolvedValueOnce({ status: 403, body: 'confined' });
    expect(await revert({}, { confinedRefusal })).toEqual({ status: 403, body: 'confined' });
    expect(write).toHaveBeenCalledOnce();
  });

  it('repeats a lost race once, then says the tab is busy', async () => {
    outcomes = [{ kind: 'stale' }, landed];
    expect((await revert({ waitUntil: undefined })).status).toBe(200);
    outcomes = [{ kind: 'stale' }, { kind: 'stale' }];
    expect(await revert()).toEqual({
      status: 409,
      body: { error: 'tab_busy', message: 'the tab kept changing; try again' },
    });
  });

  it('answers a write over the cap, and a revert that changed nothing', async () => {
    outcomes = [{ kind: 'too_large' }, { kind: 'unchanged' }];
    expect(await revert()).toEqual({ status: 413, body: { error: 'too_large' } });
    expect(await revert()).toEqual({
      status: 200,
      body: { changeset: null, reverted: 1, kept, lint: null },
    });
    expect(run).not.toHaveBeenCalled();
  });
});
