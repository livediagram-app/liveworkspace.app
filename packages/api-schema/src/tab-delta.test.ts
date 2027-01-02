import { truncateName } from '@liveworkspace/model-core/names';
import { describe, expect, it } from 'vitest';
import {
  TAB_DELTA_MAX_OPS,
  elementsDigest,
  parseTabDelta,
  planTabDelta,
  planTabDeltaSync,
  TAB_BASE_DIGEST_HEADER,
  TAB_BASE_REV_HEADER,
  baseIsAnotherSave,
  saveIsStale,
  tabSaveDigest,
  tabSavedIsWellFormed,
  type TabDeltaOp,
} from './tab-delta';

// The delta save's envelope (livediagram's docs/specs/006-document/blueprints/delta-saves.md).

type El = { id: string; label?: string };
const DIGEST = 'a'.repeat(64);
const good = { baseRev: 3, digest: DIGEST, ops: [], tab: { id: 't1', name: 'Board' } };

// A stand-in for a product's diffToElementOps: updates by id, in order.
const updates = (before: El[], after: El[]): TabDeltaOp<El>[] =>
  after
    .filter((e, i) => JSON.stringify(e) !== JSON.stringify(before[i]))
    .map((element) => ({ kind: 'update', element }));

describe('tabSavedIsWellFormed', () => {
  it('takes a tab id, a whole revision and a digest, and nothing else', () => {
    const op = { kind: 'tab-saved', tabId: 't1', rev: 4, digest: DIGEST };
    expect(tabSavedIsWellFormed(op)).toBe(true);
    // A save too large to relay asks every peer to read the tab again (livedesign delta-saves.md).
    expect(tabSavedIsWellFormed({ ...op, refetch: true })).toBe(true);
    for (const bad of [
      { ...op, tabId: 1 },
      { ...op, rev: -1 },
      { ...op, rev: 1.5 },
      { ...op, digest: 7 },
      { ...op, refetch: false },
      { ...op, refetch: 'yes' },
      { ...op, digest: 'A'.repeat(64) },
    ]) {
      expect(tabSavedIsWellFormed(bad)).toBe(false);
    }
  });
});

describe('parseTabDelta', () => {
  it('reads a body with every op shape, and drops a tab.elements', () => {
    const ops = [
      { kind: 'add', element: { id: 'a', type: 'shape' }, at: 0 },
      { kind: 'update', element: { id: 'b' } },
      { kind: 'remove', id: 'c' },
      { kind: 'reorder', ids: ['b', 'a'] },
    ];
    expect(parseTabDelta({ ...good, ops, tab: { id: 't1', elements: [{ id: 'x' }] } })).toEqual({
      baseRev: 3,
      digest: DIGEST,
      ops,
      tab: { id: 't1' },
    });
  });

  it.each([
    [null, 'expected a JSON object'],
    [[], 'expected a JSON object'],
    [{ ...good, baseRev: -1 }, 'invalid baseRev'],
    [{ ...good, baseRev: 1.5 }, 'invalid baseRev'],
    [{ ...good, baseRev: '3' }, 'invalid baseRev'],
    [{ ...good, digest: 'A'.repeat(64) }, 'invalid digest'],
    [{ ...good, digest: 'a'.repeat(63) }, 'invalid digest'],
    [{ ...good, digest: 7 }, 'invalid digest'],
    [{ ...good, ops: {} }, 'invalid ops'],
    [{ ...good, ops: [null] }, 'invalid ops'],
    [{ ...good, ops: [{ kind: 'move' }] }, 'invalid ops'],
    [{ ...good, ops: [{ kind: 'add', element: { id: 'a' }, at: -1 }] }, 'invalid ops'],
    [{ ...good, ops: [{ kind: 'add', element: { id: 1 }, at: 0 }] }, 'invalid ops'],
    [{ ...good, ops: [{ kind: 'update', element: 'a' }] }, 'invalid ops'],
    [{ ...good, ops: [{ kind: 'remove', id: 1 }] }, 'invalid ops'],
    [{ ...good, ops: [{ kind: 'reorder', ids: 'ab' }] }, 'invalid ops'],
    [{ ...good, ops: [{ kind: 'reorder', ids: ['a', 2] }] }, 'invalid ops'],
    [{ ...good, tab: [] }, 'invalid tab'],
    [{ ...good, tab: null }, 'invalid tab'],
  ])('refuses %j with %s', (body, message) => {
    expect(parseTabDelta(body)).toBe(message);
  });
});

describe('elementsDigest', () => {
  it("is SHA-256, lowercase hex, of the elements' JSON", async () => {
    // sha256 of the UTF-8 bytes of [{"id":"a","label":"é"}], from Python's hashlib.
    expect(await elementsDigest([{ id: 'a', label: 'é' }])).toBe(
      '58724660d4085f4321e033cdd606578e4af4bd765c6d481e2f7a28bb2c169a19',
    );
  });
});

describe('planTabDelta', () => {
  const base = { rev: 4, elements: [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }] };
  const filler = 'x'.repeat(400);
  const big = (n: number): El[] =>
    Array.from({ length: n }, (_, i) => ({ id: `e${i}`, label: filler }));

  it('answers null without a base copy', async () => {
    expect(await planTabDelta({ base: null, tab: { elements: [] }, diff: updates })).toBeNull();
  });

  it('sends a small change as a delta with the digest of the elements as sent whole', async () => {
    const elements = big(20);
    const tab = {
      id: 't1',
      name: 'Board',
      elements: elements.map((e, i) => (i === 3 ? { ...e, label: 'new' } : e)),
    };
    const plan = await planTabDelta({ base: { rev: 4, elements }, tab, diff: updates });
    expect(plan).not.toBeNull();
    expect(plan!.ops).toBe(1);
    expect(plan!.digest).toBe(await elementsDigest(tab.elements));
    expect(JSON.parse(plan!.body)).toEqual({
      baseRev: 4,
      digest: plan!.digest,
      ops: [{ kind: 'update', element: { id: 'e3', label: 'new' } }],
      tab: { id: 't1', name: 'Board' },
    });
    expect(parseTabDelta(JSON.parse(plan!.body))).not.toBeTypeOf('string');
  });

  it('names the elements the delta adds or updates and the ones it removes, not a reorder', async () => {
    const elements = big(20);
    const plan = await planTabDelta({
      base: { rev: 2, elements },
      tab: { elements },
      diff: () => [
        { kind: 'add', element: { id: 'n1', label: 'a' }, at: 0 },
        { kind: 'update', element: { id: 'e2', label: 'b' } },
        { kind: 'remove', id: 'e5' },
        { kind: 'reorder', ids: ['e1', 'e0'] },
      ],
    });
    expect(plan!.changed).toEqual(['n1', 'e2']);
    expect(plan!.removed).toEqual(['e5']);
  });

  it('saves whole past the op cap', async () => {
    const elements = Array.from({ length: TAB_DELTA_MAX_OPS + 1 }, (_, i) => ({ id: `e${i}` }));
    const changed = elements.map((e) => ({ ...e, label: 'x'.repeat(5_000) }));
    // Past the cap whatever the share: the cap is checked first.
    expect(
      await planTabDelta({ base: { rev: 1, elements }, tab: { elements: changed }, diff: updates }),
    ).toBeNull();
  });

  it('saves whole when the delta is over half the elements', async () => {
    const changed = base.elements.map((e, i) => (i < 3 ? { ...e, label: 'changed' } : e));
    expect(await planTabDelta({ base, tab: { elements: changed }, diff: updates })).toBeNull();
  });
});

describe('planTabDeltaSync', () => {
  it('plans the same delta, digest and all, without waiting', async () => {
    const elements = Array.from({ length: 30 }, (_, i) => ({ id: `e${i}`, label: `Step ${i} é` }));
    const tab = {
      id: 't1',
      elements: elements.map((e, i) => (i === 7 ? { ...e, label: 'new' } : e)),
    };
    const args = { base: { rev: 9, elements }, tab, diff: updates };
    const plan = planTabDeltaSync(args);
    expect(plan).toEqual(await planTabDelta(args));
    expect(plan!.digest).toBe(await elementsDigest(tab.elements));
  });

  it('answers null where planTabDelta does', () => {
    expect(planTabDeltaSync({ base: null, tab: { elements: [] }, diff: updates })).toBeNull();
    const base = { rev: 1, elements: [{ id: 'a' }, { id: 'b' }] };
    const changed = base.elements.map((e) => ({ ...e, label: 'changed' }));
    expect(planTabDeltaSync({ base, tab: { elements: changed }, diff: updates })).toBeNull();
  });
});

describe('saveIsStale', () => {
  it('refuses only a save made over an older revision than the one stored', () => {
    expect(saveIsStale('3', 4)).toBe(true);
    expect(saveIsStale('4', 4)).toBe(false);
    expect(saveIsStale('5', 4)).toBe(false);
  });

  it('never refuses without a revision to compare', () => {
    expect(saveIsStale(null, 4)).toBe(false);
    expect(saveIsStale('3', undefined)).toBe(false);
    for (const bad of ['', '-1', '1.5', 'x', '9'.repeat(16)])
      expect(saveIsStale(bad, 4)).toBe(false);
  });
});

describe('tabSaveDigest', () => {
  const sent = {
    id: 't1',
    name: 'Board',
    theme: 'dusk',
    elements: [{ id: 'a', label: 'A', thread: { comments: [{ id: 'c', text: 'hi' }] } }],
  };
  const digest = tabSaveDigest(sent);

  it('is the same for the tab stored from a save: its row, its key order and what the api says of a comment aside', () => {
    expect(digest).toMatch(/^[0-9a-f]{64}$/);
    const comment = { text: 'hi', authorName: 'Ana', authorId: 'user_1', waits: true, id: 'c' };
    const stored = {
      ...{ elements: [{ label: 'A', id: 'a', thread: { comments: [comment] } }], theme: 'dusk' },
      ...{ name: 'Board', id: 't1', documentId: 'd', rev: 6, orderIndex: 2, updatedAt: 9 },
      ...{ folder: undefined, connection: null, knowledge: { owner: 'user_1' } },
    };
    expect(tabSaveDigest(stored)).toBe(digest);
  });

  it('reads the name as the api shortens it', () => {
    const long = `${'word '.repeat(80)}end`;
    const { name: kept } = { name: truncateName(long) };
    expect(tabSaveDigest({ ...sent, name: long })).toBe(tabSaveDigest({ ...sent, name: kept }));
  });

  it('differs for another name, field, element, word or order', () => {
    const [a] = sent.elements;
    for (const other of [
      { ...sent, name: 'Theirs' },
      { ...sent, theme: 'dawn' },
      { ...sent, note: 1 },
      { ...sent, elements: [] },
      { ...sent, elements: [{ ...a, label: 'B' }] },
      { ...sent, elements: [a, { id: 'b' }] },
      { ...sent, elements: [{ id: 'b' }, a] },
      { ...sent, name: undefined },
    ])
      expect(tabSaveDigest(other)).not.toBe(digest);
  });
});

describe('baseIsAnotherSave', () => {
  const sent = { id: 't1', name: 'Board', elements: [{ id: 'a' }, undefined] };
  const named = (rev: string | null, digest: string | null) =>
    new Headers({
      ...(rev === null ? {} : { [TAB_BASE_REV_HEADER]: rev }),
      ...(digest === null ? {} : { [TAB_BASE_DIGEST_HEADER]: digest }),
    });
  const theirs = { ...sent, name: 'Theirs', rev: 6 };

  it('tells the save the page followed from another one at the same revision', async () => {
    const own = tabSaveDigest(sent);
    expect(await baseIsAnotherSave(named('6', own), { ...sent, rev: 6 })).toBe(false);
    expect(await baseIsAnotherSave(named('6', own), theirs)).toBe(true);
  });

  it('never refuses at another revision, for no stored tab, or for a header that is missing or unreadable', async () => {
    const own = tabSaveDigest(sent);
    for (const [headers, stored] of [
      [named('6', own), { ...theirs, rev: 5 }],
      [named('6', own), { ...theirs, rev: 7 }],
      [named('6', own), null],
      [named('6', null), theirs],
      [named('6', 'nonsense'), theirs],
      [named(null, own), theirs],
      [named('x', own), theirs],
    ] as const)
      expect(await baseIsAnotherSave(headers, stored)).toBe(false);
  });
});
