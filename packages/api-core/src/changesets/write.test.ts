import { diffToElementOps } from '@liveworkspace/element-model/element-ops';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChangesetFields } from '../changeset-store';
import { agentKeyFor } from './room-op';
import { createChangesetWrite, type ChangesetWrite, type ChangesetWriteBindings } from './write';

type El = { id: string; type: string; label?: string };
type Tab = { name: string; elements: El[] };
type Row = ChangesetFields & { itemId: string; extra?: string };
type Write = ChangesetWrite<Tab, 'item'>;
type Statement = { part: string; data?: string; id?: string };
type Bind = ChangesetWriteBindings<object, El, Tab, Row, 'item', Write>;

const el = (id: string, label = id): El => ({ id, type: 'shape', label });
const tab = (...elements: El[]): Tab => ({ name: 'T', elements });

let batches: Statement[][];
let failures: Error[];
const stale = new Error('stale');
const large = new Error('large');
const other = new Error('other');
const said: unknown[] = [];
const relay = vi.fn<Bind['relay']>(async () => true);
const statement = (s: Statement) => s as unknown as D1PreparedStatement;

const bindings: Bind = {
  noun: 'item',
  linkTable: 'item_tabs',
  db: () =>
    ({
      batch: async (statements: unknown[]) => {
        batches.push(statements as Statement[]);
        const failure = failures.shift();
        if (failure) throw failure;
        return statements;
      },
    }) as unknown as D1Database,
  partMaxBytes: 2000,
  diffToElementOps: (before, after) => diffToElementOps(before, after),
  invertElementOps: (_before, ops) => ops.toReversed(),
  elementFingerprint: (e) => `fp:${e.label}`,
  tabWriteStatements: (_env, itemId, t, orderIndex, { expected }) => [
    statement({ part: 'tab', data: JSON.stringify([itemId, t.name, orderIndex, expected]) }),
  ],
  insertChangesetStatement: (_env, record) => statement({ part: 'record', id: record.id }),
  insertChangesetPartStatement: (_env, id, part, data) => statement({ part, id, data }),
  revFromBatch: (results) => ((results[0] as unknown as Statement).part === 'tab' ? 40 : -1),
  isTabRevStale: (err) => err === stale,
  isTabTooLarge: (err) => err === large,
  relay,
  lockWrite: null,
  stampTab: (next) => next,
  recordFields: () => ({}),
  tabChange: () => null,
  firstStatements: () => [],
  besideTab: null,
  addTab: async (_env, _w, write) => {
    said.push('adding');
    return write();
  },
  tokenWrote: (_env, _w, id, now) => void said.push([id, now]),
  roomFields: () => ({}),
};

const base: Write = {
  itemId: 'I',
  tabId: 't1',
  stored: { tab: tab(el('a'), el('b')), rev: 4, orderIndex: 0 },
  next: tab(el('a', 'new'), el('c')),
  orderIndex: 0,
  author: { id: 'u1', name: 'A', color: '#000' },
  tokenId: null,
  summary: null,
  baseRev: 3,
  rebasedOver: 1,
  prevRev: 2,
  results: [{ line: 1 }],
  textFor: (w) => `wrote ${w.id}`,
  revertOf: null,
};
const write = (over: Partial<Write> = {}, bind: Partial<Bind> = {}) =>
  createChangesetWrite<object, El, Tab, Row, 'item', Write>({ ...bindings, ...bind })(
    {},
    { ...base, ...over },
  );

beforeEach(() => {
  batches = [];
  failures = [];
  said.length = 0;
  relay.mockClear();
});

describe('writeChangeset', () => {
  it('writes the tab, the record and its parts in one batch, then tells the room', async () => {
    const out = await write();
    if (out.kind !== 'written') throw new Error(out.kind);
    expect(batches).toHaveLength(1);
    expect(batches[0]!.map((s) => s.part)).toEqual(['tab', 'record', 'ops', 'inverse', 'results']);
    expect(batches[0]![0]!.data).toBe('["I","T",0,4]');
    expect(out.written).toEqual({
      id: out.record.id,
      tabId: 't1',
      rev: 5,
      previousRev: 4,
      rebasedOver: 1,
    });
    expect(out.text).toBe(`wrote ${out.record.id}`);
    expect(JSON.parse(batches[0]![4]!.data!)).toEqual({ results: [{ line: 1 }], text: out.text });
    expect(out.record).toMatchObject({
      itemId: 'I',
      tabId: 't1',
      rev: 40,
      baseRev: 3,
      authorId: 'u1',
      authorName: 'A',
      authorColor: '#000',
      tokenId: null,
      summary: null,
      counts: { added: 1, changed: 1, removed: 1 },
      fingerprints: {
        before: { a: 'fp:a', b: 'fp:b' },
        after: { a: 'fp:new', c: 'fp:c' },
      },
      createdTab: false,
      revertOf: null,
    });
    const [, itemId, op, more] = relay.mock.calls[0]!;
    expect(itemId).toBe('I');
    expect(op).toMatchObject({ id: out.record.id, rev: 40, prevRev: 2, author: { name: 'A' } });
    expect(op).not.toHaveProperty('agentKey');
    expect(op).not.toHaveProperty('tab');
    expect(more).toEqual({});
    expect(said).toEqual([]);
  });

  it('keeps the order found when the changeset reordered', async () => {
    const out = await write({ next: tab(el('b'), el('a')) });
    expect(out).toMatchObject({
      record: {
        fingerprints: { before: {}, after: {}, beforeOrder: ['a', 'b'] },
        counts: { added: 0, changed: 0, removed: 0 },
      },
    });
  });

  it('writes nothing when nothing changed, unless what else changed on the tab is a write', async () => {
    const same = { next: base.stored!.tab };
    expect(await write(same)).toEqual({ kind: 'unchanged' });
    expect(batches).toEqual([]);
    const afterRelay = vi.fn(async () => expect(relay).toHaveBeenCalledOnce());
    const out = await write(same, {
      tabChange: () => ({ roomFields: { look: 1 }, afterRelay }),
      roomFields: () => ({ own: 2 }),
    });
    expect(out.kind).toBe('written');
    expect(relay.mock.calls[0]![3]).toEqual({ own: 2, look: 1 });
    expect(afterRelay).toHaveBeenCalledWith({}, 'I', 't1');
    await write(same, { tabChange: () => ({ roomFields: {}, afterRelay: null }) });
    expect(relay).toHaveBeenCalledTimes(2);
  });

  it('makes a tab through addTab, its fields on the op, and never asks what else changed', async () => {
    const tabChange = vi.fn(() => null);
    const out = await write({ stored: null, next: tab() }, { tabChange });
    expect(out).toMatchObject({
      written: { rev: 1, previousRev: 0 },
      record: { createdTab: true },
    });
    expect(said).toEqual(['adding']);
    expect(tabChange).not.toHaveBeenCalled();
    expect(relay.mock.calls[0]![2]).toMatchObject({ tab: { name: 'T' } });
    expect(relay.mock.calls[0]![2].tab).not.toHaveProperty('elements');
  });

  it("writes, records and relays the locked tab, and only the store sees the store's stamp", async () => {
    const out = await write(
      {},
      {
        lockWrite: async (_env, w) => ({ ...w.next, elements: [el('a', 'locked')] }),
        stampTab: (next) => ({ ...next, name: `${next.name}!` }),
        recordFields: () => ({ extra: 'x' }),
      },
    );
    expect(out).toMatchObject({
      record: { extra: 'x', fingerprints: { after: { a: 'fp:locked' } } },
    });
    expect(batches[0]![0]!.data).toBe('["I","T!",0,4]');
    expect(relay.mock.calls[0]![2].elementOps).toContainEqual({
      kind: 'update',
      element: el('a', 'locked'),
    });
  });

  it('runs the first statements first and reads the revision past them', async () => {
    const out = await write({}, { firstStatements: () => [statement({ part: 'first' })] });
    expect(batches[0]!.map((s) => s.part).slice(0, 2)).toEqual(['first', 'tab']);
    expect(out).toMatchObject({ record: { rev: 40 } });
  });

  it('runs what the product keeps beside the tab right after it, read once from the tab as stored', async () => {
    const besideTab = vi.fn<NonNullable<Bind['besideTab']>>(async () => [
      statement({ part: 'beside' }),
    ]);
    failures = [new Error('UNIQUE constraint failed: agent_changesets.id')];
    const out = await write(
      {},
      {
        besideTab,
        firstStatements: () => [statement({ part: 'first' })],
        stampTab: (next) => ({ ...next, name: 'Stamped' }),
      },
    );
    for (const batch of batches)
      expect(batch.map((s) => s.part).slice(0, 4)).toEqual(['first', 'tab', 'beside', 'record']);
    expect(out).toMatchObject({ record: { rev: 40 } });
    expect(besideTab).toHaveBeenCalledOnce();
    expect(besideTab.mock.calls[0]![2]).toMatchObject({ name: 'Stamped' });
  });

  it("names a token's write once, by a key the room can group on", async () => {
    const out = await write({ tokenId: 'tok_1' });
    if (out.kind !== 'written') throw new Error(out.kind);
    expect(said).toEqual([[out.record.id, out.record.createdAt]]);
    expect(relay.mock.calls[0]![2].agentKey).toBe(await agentKeyFor('tok_1'));
  });

  it('refuses a part over the cap before writing, and a tab the store finds too large', async () => {
    expect(await write({}, { partMaxBytes: 50 })).toEqual({ kind: 'too_large' });
    expect(batches).toEqual([]);
    failures = [large];
    expect(await write()).toEqual({ kind: 'too_large' });
    expect(relay).not.toHaveBeenCalled();
  });

  it('answers a lost race, a create that lost to a create among them', async () => {
    const race = new Error('D1_ERROR: UNIQUE constraint failed: item_tabs.tab_id');
    failures = [stale];
    expect(await write()).toEqual({ kind: 'stale' });
    for (const lost of [race, new Error('UNIQUE constraint failed: tabs.id')]) {
      failures = [lost];
      expect(await write({ stored: null })).toEqual({ kind: 'stale' });
    }
    failures = [race];
    await expect(write()).rejects.toBe(race);
    failures = [other];
    await expect(write({ stored: null })).rejects.toBe(other);
    expect(relay).not.toHaveBeenCalled();
    expect(said).not.toContainEqual([expect.anything(), expect.anything()]);
  });

  it('mints one more id when the first is taken, and no third', async () => {
    const taken = new Error('UNIQUE constraint failed: agent_changesets.id');
    failures = [taken];
    const out = await write();
    if (out.kind !== 'written') throw new Error(out.kind);
    const ids = batches.map((b) => b[1]!.id);
    expect(ids[0]).not.toBe(ids[1]);
    expect(out.record.id).toBe(ids[1]);
    expect(batches[1]![2]!.id).toBe(ids[1]);
    expect(batches[1]![4]!.data).toContain(ids[1]);
    failures = [taken, taken];
    await expect(write()).rejects.toBe(taken);
  });
});
