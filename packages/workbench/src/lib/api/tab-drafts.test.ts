import { describe, expect, it, vi } from 'vitest';
import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { elementsDigestSync, tabSaveDigest } from '@liveworkspace/api-schema/tab-delta';
import {
  TAB_DRAFT_MAX_CHARS,
  createTabDrafts,
  draftChangesOver,
  judgeTabDraft,
  type TabDraftEvent,
  type TabDraftRecord,
  type TabDraftStore,
} from './tab-drafts';

// Drafts of unsaved changes (livediagram's docs/specs/006-document/delta-saves.md "Drafts of unsaved changes"): what is
// kept, when it goes, and the next load's verdict, over an in-memory store.

type T = {
  id: string;
  name?: string;
  elements: { id: string; label?: string }[];
  writing?: { title: string; body?: string };
  cover?: string;
  knowledge?: { verifiedAt: number };
};

function memoryStore() {
  const map = new Map<string, unknown>();
  const store: TabDraftStore = {
    read: vi.fn(async (key: string) => map.get(key)),
    write: vi.fn((key: string, record: TabDraftRecord) => void map.set(key, record)),
    remove: vi.fn((key: string) => void map.delete(key)),
  };
  return { map, store };
}

const KEY = 'me␟d1␟t1';
const el = (id: string, label = id) => ({ id, label });
const tabJson = (elements: T['elements'], extra: Partial<T> = {}) =>
  JSON.stringify({ id: 't1', name: 'Board', elements, ...extra });

function setup() {
  const { map, store } = memoryStore();
  const drafts = createTabDrafts<T>(store);
  const events: TabDraftEvent[] = [];
  drafts.subscribe((e) => events.push(e));
  // A draft made over revision 4: `b` changed, `c` removed.
  const keep = (over: Partial<Omit<TabDraftRecord, 'v'>> = {}) =>
    drafts.write('me', 'd1', 't1', {
      baseRev: 4,
      tab: tabJson([el('a'), el('b', 'mine')]),
      changed: ['b'],
      removed: ['c'],
      ...over,
    });
  const load = async (rev: number, elements: T['elements']) =>
    drafts.settle('me', 'd1', 't1', await drafts.read('me', 'd1', 't1'), { rev, elements });
  return { map, store, drafts, events, keep, load };
}

describe('keeping a draft', () => {
  it('stores it under the person, item and tab, stamped with its version', () => {
    const { map, keep } = setup();
    keep();
    expect(map.get(KEY)).toEqual({
      v: 1,
      baseRev: 4,
      tab: tabJson([el('a'), el('b', 'mine')]),
      changed: ['b'],
      removed: ['c'],
    });
  });

  it('keeps none past the size bound, and removes an older one', () => {
    const { map, store, keep } = setup();
    keep();
    keep({ tab: 'x'.repeat(TAB_DRAFT_MAX_CHARS + 1) });
    expect(map.has(KEY)).toBe(false);
    expect(store.remove).toHaveBeenCalledWith(KEY);
  });

  it('works on without storage: a throwing store keeps nothing and throws nothing', async () => {
    const boom = () => {
      throw new Error('no storage');
    };
    const drafts = createTabDrafts<T>({
      read: () => Promise.reject(new Error('no storage')),
      write: boom,
      remove: boom,
    });
    expect(() =>
      drafts.write('me', 'd1', 't1', { baseRev: 1, tab: '{}', changed: null, removed: null }),
    ).not.toThrow();
    expect(() => drafts.saveLanded('me', 'd1', 't1', drafts.saveStarted())).not.toThrow();
    expect(await drafts.read('me', 'd1', 't1')).toBeUndefined();
  });
});

describe('a landed save clears it', () => {
  it('clears a draft kept before the save started', () => {
    const { map, drafts, keep } = setup();
    keep();
    const started = drafts.saveStarted();
    drafts.saveLanded('me', 'd1', 't1', started);
    expect(map.has(KEY)).toBe(false);
  });

  it('keeps a draft kept after the save started: the save does not carry it', () => {
    const { map, drafts, keep } = setup();
    const started = drafts.saveStarted();
    keep();
    drafts.saveLanded('me', 'd1', 't1', started);
    expect(map.has(KEY)).toBe(true);
  });

  it('touches nothing for a tab with no draft known', () => {
    const { store, drafts } = setup();
    drafts.saveLanded('me', 'd1', 't1', drafts.saveStarted());
    expect(store.remove).not.toHaveBeenCalled();
  });
});

describe('the next load', () => {
  it('finds nothing when there is no draft', async () => {
    const { load, events } = setup();
    expect(await load(4, [el('a')])).toEqual({ kind: 'none' });
    expect(events).toEqual([]);
  });

  it('puts the draft back while the api still holds its revision, until a later save lands', async () => {
    const { map, keep } = setup();
    keep();
    // A new page: what this one wrote is not known to it.
    const fresh = createTabDrafts<T>({
      read: async (key) => map.get(key),
      write: () => {},
      remove: (key) => void map.delete(key),
    });
    const seen: TabDraftEvent[] = [];
    fresh.subscribe((e) => seen.push(e));
    const verdict = fresh.settle(
      'me',
      'd1',
      't1',
      await fresh.read('me', 'd1', 't1'),
      { rev: 4, elements: [el('a'), el('b'), el('c')] },
      (tab) => ({ ...tab, name: 'normalized' }),
    );
    expect(verdict).toEqual({
      kind: 'replay',
      tab: { id: 't1', name: 'normalized', elements: [el('a'), el('b', 'mine')] },
    });
    expect(seen).toEqual([
      { kind: 'replay', ownerId: 'me', itemId: 'd1', tabId: 't1', name: null },
    ]);
    // Waiting for the editor, once.
    expect(fresh.takeReplay('me', 'd1', 't1')?.name).toBe('normalized');
    expect(fresh.takeReplay('me', 'd1', 't1')).toBeNull();
    // Still stored until a save that started after it lands.
    expect(map.has(KEY)).toBe(true);
    fresh.saveLanded('me', 'd1', 't1', fresh.saveStarted());
    expect(map.has(KEY)).toBe(false);
  });

  it('discards a draft the editor could not put on screen: stored and waiting, both gone', async () => {
    const { map, drafts, keep, load } = setup();
    keep();
    expect((await load(4, [])).kind).toBe('replay');
    drafts.discard('me', 'd1', 't1');
    expect(map.has(KEY)).toBe(false);
    expect(drafts.takeReplay('me', 'd1', 't1')).toBeNull();
  });

  it('puts the draft back as kept when the product normalises nothing', async () => {
    const { keep, load } = setup();
    keep();
    expect(await load(4, [])).toEqual({
      kind: 'replay',
      tab: { id: 't1', name: 'Board', elements: [el('a'), el('b', 'mine')] },
    });
  });

  it('removes a draft whose flush landed after all: the stored elements are the draft’s', async () => {
    const { map, events, keep, load } = setup();
    keep();
    expect(await load(5, [el('a'), el('b', 'mine')])).toEqual({ kind: 'saved' });
    expect(map.has(KEY)).toBe(false);
    expect(events).toEqual([]);
  });

  it('removes a draft whose changes are all stored though somebody saved other elements since', async () => {
    const { map, events, keep, load } = setup();
    keep();
    expect(await load(6, [el('a', 'theirs'), el('b', 'mine')])).toEqual({ kind: 'saved' });
    expect(map.has(KEY)).toBe(false);
    expect(events).toEqual([]);
  });

  it('drops a draft somebody overtook, never putting it back, and says so', async () => {
    const { map, events, keep, load } = setup();
    keep();
    expect(await load(5, [el('a'), el('b', 'theirs')])).toEqual({ kind: 'stale', name: 'Board' });
    expect(map.has(KEY)).toBe(false);
    expect(events).toEqual([
      {
        kind: 'stale',
        ownerId: 'me',
        itemId: 'd1',
        tabId: 't1',
        name: 'Board',
        // The only copy left of it.
        tab: { id: 't1', name: 'Board', elements: [el('a'), el('b', 'mine')] },
      },
    ]);
  });

  it('a removed element still stored, or a changed one gone, is overtaken', async () => {
    const { keep, load } = setup();
    keep();
    expect((await load(5, [el('a'), el('b', 'mine'), el('c')])).kind).toBe('stale');
    keep();
    expect((await load(5, [el('a')])).kind).toBe('stale');
  });

  it('with no delta planned, only the whole elements tell a landed flush', async () => {
    const { keep, load } = setup();
    keep({ changed: null, removed: null });
    expect((await load(5, [el('a', 'theirs'), el('b', 'mine')])).kind).toBe('stale');
  });

  it('removes a draft this build cannot read, silently', async () => {
    const { map, events, load } = setup();
    const bad: unknown[] = [
      'text',
      { v: 2, baseRev: 1, tab: tabJson([]), changed: null, removed: null },
      { v: 1, baseRev: -1, tab: tabJson([]), changed: null, removed: null },
      { v: 1, baseRev: 1.5, tab: tabJson([]), changed: null, removed: null },
      { v: 1, baseRev: 1, tab: 7, changed: null, removed: null },
      { v: 1, baseRev: 1, tab: '{not json', changed: null, removed: null },
      { v: 1, baseRev: 1, tab: 'null', changed: null, removed: null },
      {
        v: 1,
        baseRev: 1,
        tab: JSON.stringify({ id: 'other', elements: [] }),
        changed: null,
        removed: null,
      },
      { v: 1, baseRev: 1, tab: JSON.stringify({ id: 't1' }), changed: null, removed: null },
      { v: 1, baseRev: 1, tab: tabJson([]), changed: [1], removed: null },
      { v: 1, baseRev: 1, tab: tabJson([]), changed: null, removed: 'c' },
      null,
    ];
    for (const raw of bad) {
      map.set(KEY, raw);
      expect(await load(1, [])).toEqual({ kind: 'none' });
      expect(map.has(KEY)).toBe(raw === null);
    }
    expect(events).toEqual([]);
  });

  it('names no tab when the draft has no name', () => {
    const verdict = judgeTabDraft(
      { v: 1, baseRev: 1, tab: { id: 't1', elements: [el('a')] }, changed: null, removed: null },
      { rev: 2, elements: [] },
    );
    expect(verdict).toEqual({ kind: 'stale', name: null });
  });

  it('a listener that throws does not stop the others, and one can stop listening', async () => {
    const { drafts, events, keep, load } = setup();
    drafts.subscribe(() => {
      throw new Error('listener');
    });
    const later: TabDraftEvent[] = [];
    const stop = drafts.subscribe((e) => later.push(e));
    stop();
    keep();
    await load(5, []);
    expect(events).toHaveLength(1);
    expect(later).toEqual([]);
  });
});

// What a draft changed over the save baseline, so a load over a newer copy can tell a revision moved by somebody else's
// change to other parts (a Verify, another element) from one that changed what the draft did.
describe('a draft over a newer copy that left its change alone', () => {
  const baseline: T = {
    id: 't1',
    name: 'Board',
    elements: [el('a'), el('b'), el('c')],
    writing: { title: '' },
    cover: 'sky',
  };
  // Renamed, its writing's Title typed, `b` changed, `c` removed, `d` added after `a`, the cover taken off.
  const mine: T = {
    id: 't1',
    name: 'Runbook',
    elements: [el('a'), el('d'), el('b', 'mine')],
    writing: { title: 'Runbook' },
  };
  const draftOf = (over = draftChangesOver(baseline, mine)) => ({
    v: 1 as const,
    baseRev: 4,
    tab: mine,
    changed: null,
    removed: null,
    over,
  });
  const stored = (rev: number, tab: Partial<T> = {}) => {
    const whole = { ...baseline, ...tab };
    return { rev, elements: whole.elements, tab: whole };
  };

  it('names each field and element changed over the baseline, with the baseline value’s fingerprint', () => {
    const over = draftChangesOver(baseline, mine);
    expect(Object.keys(over.fields).sort()).toEqual(['cover', 'name', 'writing']);
    expect(Object.keys(over.elements).sort()).toEqual(['b', 'c', 'd']);
    // Nothing in the baseline: no fingerprint.
    expect(over.elements.d).toBeNull();
    expect(over.fields.name).toMatch(/^[0-9a-f]{64}$/);
  });

  it('fingerprints the canonical JSON: the same value with its keys in another order is the same', () => {
    const reordered = { ...baseline, writing: { title: '' } };
    const a = draftChangesOver(baseline, { ...baseline, writing: { title: 'x', body: 'y' } });
    const b = draftChangesOver(reordered, { ...baseline, writing: { body: 'y', title: 'x' } });
    expect(a).toEqual(b);
    expect(draftChangesOver(baseline, { ...baseline, writing: { title: '' } })).toEqual({
      fields: {},
      elements: {},
    });
  });

  it('puts the change onto a copy a Verify moved on, keeping what the Verify wrote', () => {
    const verdict = judgeTabDraft<T>(draftOf(), stored(5, { knowledge: { verifiedAt: 1 } }));
    expect(verdict).toEqual({
      kind: 'replay',
      tab: {
        id: 't1',
        name: 'Runbook',
        elements: [el('a'), el('d'), el('b', 'mine')],
        writing: { title: 'Runbook' },
        cover: undefined,
        knowledge: { verifiedAt: 1 },
      },
    });
  });

  it('keeps an element somebody else changed since, beside the draft’s own', () => {
    const verdict = judgeTabDraft<T>(
      draftOf(),
      stored(5, { elements: [el('a', 'theirs'), el('b'), el('c'), el('e')] }),
    );
    expect(verdict.kind).toBe('replay');
    expect(verdict.kind === 'replay' && verdict.tab.elements).toEqual([
      el('a', 'theirs'),
      el('d'),
      el('b', 'mine'),
      el('e'),
    ]);
  });

  it('is landed when the stored copy holds every part of the change', () => {
    const { cover: _cover, ...landed } = { ...baseline, ...mine };
    void _cover;
    expect(
      judgeTabDraft<T>(draftOf(), { rev: 6, elements: mine.elements, tab: { ...landed } }),
    ).toEqual({ kind: 'saved' });
  });

  it('is not landed when the elements are stored but another field the draft changed is not', () => {
    const verdict = judgeTabDraft<T>(
      draftOf(draftChangesOver({ ...baseline, elements: mine.elements }, mine)),
      stored(5, { elements: mine.elements }),
    );
    expect(verdict.kind).toBe('replay');
  });

  it('drops the draft when somebody changed a field it changed too', () => {
    expect(judgeTabDraft<T>(draftOf(), stored(5, { name: 'Theirs' }))).toEqual({
      kind: 'stale',
      name: 'Runbook',
    });
  });

  it('drops the draft when somebody changed or removed an element it changed', () => {
    expect(
      judgeTabDraft<T>(draftOf(), stored(5, { elements: [el('a'), el('b', 'theirs'), el('c')] }))
        .kind,
    ).toBe('stale');
    expect(judgeTabDraft<T>(draftOf(), stored(5, { elements: [el('a'), el('c')] })).kind).toBe(
      'stale',
    );
  });

  it('reads a baseline with no elements (a stray tab’s placeholder) as one with none', () => {
    expect(draftChangesOver({ id: 't1' }, { id: 't1', elements: [el('a')] }).elements).toEqual({
      a: null,
    });
    expect(draftChangesOver({ id: 't1', elements: [el('a')] }, { id: 't1' }).elements).toEqual({
      a: expect.stringMatching(/^[0-9a-f]{64}$/),
    });
  });

  it('puts an added element first when nothing before it is stored, past one somebody removed', () => {
    const was: T = { id: 't1', elements: [el('x'), el('a')] };
    const now: T = { id: 't1', elements: [el('n'), el('x'), el('a', 'mine')] };
    const over = draftChangesOver(was, now);
    // Their copy, elements alone: `x` gone, which the draft left alone.
    const verdict = judgeTabDraft<T>(
      { v: 1, baseRev: 4, tab: now, changed: null, removed: null, over },
      { rev: 5, elements: [el('a')] },
    );
    expect(verdict).toEqual({
      kind: 'replay',
      tab: { id: 't1', elements: [el('n'), el('a', 'mine')] },
    });
  });

  it('puts back a draft over this editor’s own unanswered save, whatever it changed', () => {
    const sent = [el('a'), el('b', 'sent')];
    const verdict = judgeTabDraft<T>(
      { ...draftOf(), own: [elementsDigestSync(sent)] },
      { rev: 5, elements: sent },
    );
    expect(verdict).toEqual({ kind: 'replay', tab: mine });
  });

  describe('over a save of this editor’s own that the api stored with something of somebody’s', () => {
    const baseline: T = { id: 't1', name: 'A', elements: [el('a'), el('b'), el('c')] };
    const own: T = { id: 't1', name: 'Own', elements: [el('a', 'own'), el('b', 'own'), el('n')] };
    // Since: `a` changed again, the name, `b` and `n` taken back; `c` deleted in both.
    const last: T = { id: 't1', name: 'A', elements: [el('a', 'last'), el('b')] };
    const draft = {
      ...{ v: 1 as const, baseRev: 4, tab: last, changed: null, removed: null },
      over: draftChangesOver(baseline, last),
      own: [tabSaveDigest(own)],
      sent: [draftChangesOver(own, last)],
    };
    const judged = (tab: T) => judgeTabDraft<T>(draft, { rev: 5, elements: tab.elements, tab });

    it('puts back every part, keeping theirs', () => {
      expect(judged({ ...own, elements: [...own.elements, el('t')] })).toEqual({
        kind: 'replay',
        tab: { id: 't1', name: 'A', elements: [el('a', 'last'), el('b'), el('t')] },
      });
      expect(judged(own)).toEqual({ kind: 'replay', tab: last });
    });

    it('leaves a part only the save changed to whoever changed it since', () => {
      const theirs = { ...own, name: 'Theirs', elements: [el('a', 'own'), el('b', 'theirs')] };
      expect(judged(theirs)).toEqual({
        kind: 'replay',
        tab: { id: 't1', name: 'Theirs', elements: [el('a', 'last'), el('b', 'theirs')] },
      });
    });

    it('is still dropped when they changed what it changed', () => {
      expect(judged({ ...own, elements: [el('a', 'theirs')] }).kind).toBe('stale');
    });
  });

  it('never takes somebody’s name for the tab for an own save with the same elements', () => {
    const own = { ...baseline, writing: { title: 'own' } };
    const last = { ...baseline, writing: { title: 'last' } };
    const verdict = judgeTabDraft<T>(
      {
        ...{ v: 1, baseRev: 4, tab: last, changed: null, removed: null },
        over: draftChangesOver(baseline, last),
        own: [tabSaveDigest(own)],
        sent: [draftChangesOver(own, last)],
      },
      stored(5, { name: 'Theirs' }),
    );
    expect(verdict).toMatchObject({
      kind: 'replay',
      tab: { name: 'Theirs', writing: { title: 'last' } },
    });
  });

  it('drops a draft whose fingerprints a load cannot read', async () => {
    const { map, load } = setup();
    for (const over of [
      'x',
      null,
      { fields: 'x', elements: {} },
      { fields: {}, elements: { a: 7 } },
    ]) {
      map.set(KEY, { ...draftOf(), tab: JSON.stringify(mine), over });
      expect(await load(5, baseline.elements)).toEqual({ kind: 'none' });
    }
    // One with an own save kept reads it too.
    map.set(KEY, { ...draftOf(), tab: JSON.stringify(mine), own: ['d'] });
    expect((await load(4, baseline.elements)).kind).toBe('replay');
    // One whose own saves' parts cannot be read is judged without them.
    map.set(KEY, { ...draftOf(), tab: JSON.stringify(mine), sent: ['x', 7] });
    expect((await load(4, baseline.elements)).kind).toBe('replay');
  });
});

// The flush runs as the page goes: a large tab's draft is fingerprinted at once. Only what the edit replaced is read
// as JSON; what it left (the same objects) costs nothing.
describe('the cost of fingerprinting a draft', () => {
  it('stays small for a 2,000-element tab with one element and its writing changed', () => {
    const elements = Array.from({ length: 2_000 }, (_, i) => ({
      id: `e${i}`,
      label: `Element ${i} `.repeat(8),
    }));
    const writing = { title: 'Handbook', body: 'A paragraph of the page. '.repeat(2_000) };
    const baseline = { id: 't1', name: 'Board', elements, writing };
    const edited = {
      ...baseline,
      elements: elements.map((e, i) => (i === 7 ? { ...e, label: 'mine' } : e)),
      writing: { ...writing, title: 'Runbook' },
    };
    const ms = cpuLeastMsOf(() => {
      draftChangesOver(baseline, edited);
    });
    expect(ms).toBeLessThan(cpuBudgetMs(25));
  });
});
