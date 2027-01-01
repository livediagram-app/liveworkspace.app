import { describe, expect, it } from 'vitest';
import {
  mergeById,
  mergeThread,
  mergeThreads,
  mergeTicks,
  mergeVote,
  rebaseSharedFields,
  takeMine,
  takeTheirs,
} from './resync-shared-fields';

// Each product's docs/specs/012-collaboration/resync-without-reload.md "Fault 2": an unsaved edit goes back on the
// fetched element without taking the shared content peers changed meanwhile.
type El = Record<string, unknown>;
const c = (id: string, text = id) => ({ id, text });
const thread = (ids: string[], resolved = false) => ({
  comments: ids.map((i) => c(i)),
  resolved,
});

describe('rebaseSharedFields', () => {
  const rules = { notes: mergeById(4), clock: takeTheirs, tag: takeMine };
  const rebase = (t: El, m: El, b: El) => rebaseSharedFields(t, m, b, rules);

  it('keeps what a peer added to an element moved here', () => {
    const base = { x: 0, notes: [c('a')] };
    expect(rebase({ x: 0, notes: [c('a'), c('b')] }, { ...base, x: 9 }, base)).toEqual({
      x: 9,
      notes: [c('a'), c('b')],
    });
    // Its first note, and its last taken away.
    expect(rebase({ x: 0, notes: [c('b')] }, { x: 9 }, { x: 0 })).toEqual({
      x: 9,
      notes: [c('b')],
    });
    expect(rebase({ x: 0 }, { ...base, x: 9 }, base)).toEqual({ x: 9 });
  });

  it('keeps what was changed here when no peer touched it', () => {
    const base = { notes: [c('a')], tag: 1 };
    expect(rebase(base, { notes: [c('a'), c('mine')], tag: 1 }, base).notes).toEqual([
      c('a'),
      c('mine'),
    ]);
  });

  it('settles a field both changed by its rule', () => {
    const base = { notes: [c('a'), c('gone'), c('edited')], clock: 1, tag: 1 };
    const theirs = { notes: [...base.notes, c('peer')], clock: 2, tag: 2 };
    const mine = { notes: [c('a'), c('edited', 'new'), c('mine')], clock: 3, tag: 3 };
    expect(rebase(theirs, mine, base)).toEqual({
      notes: [c('a'), c('edited', 'new'), c('peer'), c('mine')],
      clock: 2,
      tag: 3,
    });
  });

  it('brings back nothing a peer removed, and adds nothing past the limit', () => {
    const base = { notes: [c('a'), c('b')] };
    expect(rebase({ notes: [c('a')] }, { notes: [c('a'), c('b'), c('m')] }, base).notes).toEqual([
      c('a'),
      c('m'),
    ]);
    const full = { notes: ['a', 'b', 'p', 'q'].map((i) => c(i)) };
    expect(rebase(full, { notes: [c('a'), c('b'), c('m')] }, base)).toEqual(full);
    expect(rebase({ notes: [c('b')] }, { notes: [c('a')] }, base)).toEqual({});
  });

  it('never mixes the answers of two rounds', () => {
    const rounds = { round: 'r', ofRound: ['notes'] };
    const base = { r: 1, notes: [c('a')] };
    const peerAnswered = { r: 1, notes: [c('a'), c('b')] };
    // Started again here, then there.
    expect(rebaseSharedFields<El>(peerAnswered, { r: 2 }, base, rules, rounds)).toEqual({ r: 2 });
    const answered = { x: 1, r: 1, notes: [c('a'), c('m')] };
    expect(
      rebaseSharedFields<El>({ r: 3, notes: [c('n')] }, answered, base, rules, rounds),
    ).toEqual({ x: 1, r: 3, notes: [c('n')] });
  });
});

describe('mergeThread', () => {
  const merge = mergeThread(500);
  it('keeps both sides\u2019 comments, and whichever side resolved it', () => {
    const base = thread(['a']);
    expect(merge(thread(['a', 'p']), thread(['a', 'm'], true), base)).toEqual(
      thread(['a', 'p', 'm'], true),
    );
    expect(merge(thread(['a', 'p'], true), thread(['a', 'm']), base)).toEqual(
      thread(['a', 'p', 'm'], true),
    );
  });
  it('settles a thread that is gone, or new, on one side', () => {
    const base = thread(['a']);
    expect(merge(thread(['a', 'p']), undefined, base)).toEqual(thread(['p']));
    expect(merge(undefined, thread(['a', 'm']), base)).toEqual(thread(['m']));
    expect(merge(undefined, thread(['a'], true), base)).toBeUndefined();
    expect(merge(thread(['p']), thread(['m']), undefined)).toEqual(thread(['p', 'm']));
  });
  it('drops a field cleared here', () => {
    const base = { ...thread(['a']), pinned: true };
    expect(merge({ ...base, comments: [c('a'), c('p')] }, thread(['a']), base)).toEqual(
      thread(['a', 'p']),
    );
  });
});

describe('mergeThreads', () => {
  const merge = mergeThreads(500);
  it('settles each cell on its own', () => {
    const base = { a1: thread(['a']), b1: thread(['b']) };
    expect(
      merge(
        { a1: thread(['a', 'p']), b1: thread(['b']), c1: thread(['c']) },
        { a1: thread(['a', 'm']) },
        base,
      ),
    ).toEqual({ a1: thread(['a', 'p', 'm']), c1: thread(['c']) });
    expect(merge({ a1: thread(['a']) }, { b1: thread(['b']) }, base)).toBeUndefined();
  });
});

describe('mergeTicks', () => {
  const row = (text: string, done = false) => ({ text, done });
  it('keeps the rows here, with the ticks peers made', () => {
    const base = [row('one'), row('two'), row('three')];
    const theirs = [row('one'), row('two', true), row('three')];
    const mine = [row('new'), row('one', true), row('two')];
    expect(mergeTicks(theirs, mine, base)).toEqual([
      row('new'),
      row('one', true),
      row('two', true),
    ]);
    expect(mergeTicks(theirs, undefined, base)).toBeUndefined();
    // Only ticked here: the rows a peer wrote, with the ticks made here.
    const ticked = [row('one', true), row('two'), row('three')];
    expect(mergeTicks([row('new'), row('one')], ticked, base)).toEqual([
      row('new'),
      row('one', true),
    ]);
    expect(mergeTicks(undefined, mine, base)).toEqual(mine);
  });
});

describe('mergeVote', () => {
  type V = Parameters<typeof mergeVote>[0] & { revealed?: boolean; reviewIndex?: number };
  const vote = (votes: Record<string, string[]>, extra: Partial<V> = {}): V => ({
    round: 'r1',
    active: true,
    votes,
    ...extra,
  });

  it('keeps the dots both sides cast, and those both took back', () => {
    const base = vote({ a: ['me', 'pat'], b: ['pat'] });
    const theirs = vote({ a: ['me', 'pat', 'sam'], b: [] });
    const mine = vote({ a: ['pat'], b: ['pat', 'me', 'me'], c: ['me'] });
    expect(mergeVote(theirs, mine, base)?.votes).toEqual({
      a: ['pat', 'sam'],
      b: ['me', 'me'],
      c: ['me'],
    });
  });

  it('counts a dot both sides have seen since the save once', () => {
    const base = vote({});
    const theirs = vote({ a: ['pat', 'me'] });
    const mine = vote({ a: ['pat', 'me', 'me'] });
    expect(mergeVote(theirs, mine, base)?.votes).toEqual({ a: ['pat', 'me', 'me'] });
    // Nothing saved yet: the peer's Start and this screen's copy are one round.
    expect(mergeVote(theirs, mine, undefined)?.votes).toEqual({ a: ['pat', 'me', 'me'] });
  });

  it('takes each other field from the side that changed it', () => {
    const base = vote({ a: ['pat'] }, { reviewIndex: 1 });
    const mine = vote({ a: ['pat'] }, { active: false, revealed: true });
    const theirs = vote({ a: ['pat', 'sam'] }, { reviewIndex: 1 });
    expect(mergeVote(theirs, mine, base)).toEqual(
      vote({ a: ['pat', 'sam'] }, { active: false, revealed: true }),
    );
  });

  it('adds no late dot to a round that ended there', () => {
    const base = vote({ a: ['pat'] });
    const ended = vote({ a: ['pat'] }, { active: false });
    expect(mergeVote(ended, vote({ a: ['pat', 'me'] }), base)).toEqual(ended);
  });

  it('never mixes two rounds, nor brings back one cleared there', () => {
    const base = vote({ a: ['pat'] });
    const mine = vote({ a: ['pat', 'me'] });
    const next = vote({}, { round: 'r2' });
    expect(mergeVote(next, mine, base)).toBe(next);
    expect(mergeVote(undefined, mine, base)).toBeUndefined();
    const started = vote({}, { round: 'r3' });
    expect(mergeVote(mine, started, base)).toBe(started);
    expect(mergeVote(next, started, base)).toBe(started);
    expect(mergeVote(undefined, started, undefined)).toBe(started);
    // Cleared here: the round goes, a new one there stays.
    expect(mergeVote(mine, undefined, base)).toBeUndefined();
    expect(mergeVote(next, undefined, base)).toBe(next);
    expect(mergeVote(mine, base, base)).toBe(mine);
  });

  it('reads an element named like a built-in as its own key', () => {
    const base = vote({});
    const out = mergeVote(vote({ a: ['pat'] }), vote({ constructor: ['me'] }), base);
    expect(out?.votes).toEqual({ a: ['pat'], constructor: ['me'] });
  });
});
