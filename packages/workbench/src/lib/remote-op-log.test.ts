import { describe, expect, it } from 'vitest';
import { seededRandom } from '@liveworkspace/model-core/seeded-random';
import {
  REMOTE_OP_LOG_LIMIT,
  clearedStacks,
  rebasedSnapshot,
  remoteOpCount,
  stacksAfterStep,
  stacksWithoutRedo,
  stepBack,
  stepForward,
  withPresent,
  withRemoteOp,
  withSettled,
  type LeaveAsIs,
  type RebasingHistory,
  type RemoteOp,
} from './remote-op-log';

// docs/specs/012-collaboration/realtime-conflict-resolution.md "Locked decisions": a peer's op lands in every undo
// and redo snapshot. The lazy log must show the person exactly what applying it to every snapshot on arrival did.

type State = Readonly<Record<string, number>>;
type H = RebasingHistory<State>;

// The eager history the log replaced, kept here as the reference.
type Eager = { past: State[]; present: State; future: State[] };
const eager = {
  step: (h: Eager, present: State, limit: number): Eager => ({
    past: [...h.past, h.present].slice(-limit),
    present,
    future: [],
  }),
  undo: (h: Eager, limit: number): Eager => ({
    past: h.past.slice(0, -1),
    present: h.past[h.past.length - 1]!,
    future: [h.present, ...h.future].slice(0, limit),
  }),
  cancel: (h: Eager): Eager => ({
    past: h.past.slice(0, -1),
    present: h.past[h.past.length - 1]!,
    future: h.future,
  }),
  redo: (h: Eager, limit: number): Eager => ({
    past: [...h.past, h.present].slice(-limit),
    present: h.future[0]!,
    future: h.future.slice(1),
  }),
  clearRedo: (h: Eager): Eager => ({ ...h, future: [] }),
  remote: (h: Eager, op: RemoteOp<State>): Eager => ({
    past: h.past.map(op),
    present: op(h.present),
    future: h.future.map(op),
  }),
};

const lazy = {
  step: (h: H, present: State, limit: number): H => ({
    ...h,
    ...stacksAfterStep(h, limit),
    present,
  }),
  undo: (h: H, limit: number): H => {
    const { snapshot, stacks } = stepBack(h, limit, true);
    return { ...h, ...stacks, present: snapshot };
  },
  cancel: (h: H, limit: number): H => {
    const { snapshot, stacks } = stepBack(h, limit, false);
    return { ...h, ...stacks, present: snapshot };
  },
  redo: (h: H, limit: number): H => {
    const { snapshot, stacks } = stepForward(h, limit);
    return { ...h, ...stacks, present: snapshot };
  },
  clearRedo: (h: H): H => ({ ...h, ...stacksWithoutRedo(h) }),
};

// Adds to one key, as a run: consecutive adds to the same key apply in one call (counted in `runCalls`).
let runCalls = 0;
const addAll = (s: State, key: string, items: readonly unknown[]): State => {
  runCalls++;
  return { ...s, [key]: (s[key] ?? 0) + (items as number[]).reduce((a, b) => a + b, 0) };
};
function adding(key: string, value: number): RemoteOp<State> {
  return Object.assign((s: State) => ({ ...s, [key]: (s[key] ?? 0) + value }), {
    run: { key, items: [value], applyAll: addAll },
  });
}

// Ops that do not commute, and some that change nothing: a set, an add (in a run), a delete, a double.
function randomOp(rand: () => number): RemoteOp<State> {
  // Many keys, so an op's mark outlives the ops after it; the runs add to two keys nothing else writes.
  const key = `k${Math.floor(rand() * 30)}`;
  const value = 1 + Math.floor(rand() * 5);
  const kind = Math.floor(rand() * 5);
  if (kind === 0) return (s) => (s[key] === value ? s : { ...s, [key]: value });
  if (kind === 1) return (s) => ({ ...s, [key]: (s[key] ?? 0) + value });
  if (kind === 2) {
    return (s) => {
      if (!(key in s)) return s;
      const { [key]: _gone, ...rest } = s;
      void _gone;
      return rest;
    };
  }
  if (kind === 3) return adding(rand() < 0.7 ? 'sum' : 'total', value);
  return (s) => (key in s ? { ...s, [key]: s[key]! * 2 } : s);
}

function expectSame(lz: H, eg: Eager) {
  expect(lz.present).toEqual(eg.present);
  expect(lz.past).toHaveLength(eg.past.length);
  expect(lz.future).toHaveLength(eg.future.length);
  eg.past.forEach((s, i) => expect(rebasedSnapshot(lz, 'past', i)).toEqual(s));
  eg.future.forEach((s, i) => expect(rebasedSnapshot(lz, 'future', i)).toEqual(s));
}

describe('remote op log, against applying every op to every snapshot', () => {
  for (const [seed, limit, remoteShare, steps] of [
    [1, 6, 0.5, 3000],
    [2, 40, 0.3, 3000],
    [3, 4, 0.9, 4000],
    [4, 600, 0.95, 2500],
    // Snapshots at nearly every log position, with the log past its limit: what retiring must keep right.
    [5, 1000, 0.6, 4000],
  ] as const) {
    it(`matches the eager history (seed ${seed}, ${limit} steps kept)`, () => {
      const rand = seededRandom(seed);
      let lz: H = { past: [], present: {}, future: [] };
      let eg: Eager = { past: [], present: {}, future: [] };
      for (let n = 0; n < steps; n++) {
        const roll = rand();
        if (roll < remoteShare) {
          const op = randomOp(rand);
          lz = withRemoteOp(lz, op);
          eg = eager.remote(eg, op);
        } else {
          const action = Math.floor(rand() * 6);
          if (action === 0 || action === 1) {
            const present = { ...eg.present, mine: n };
            lz = lazy.step(lz, present, limit);
            eg = eager.step(eg, present, limit);
          } else if (action === 2 && eg.past.length > 0) {
            lz = lazy.undo(lz, limit);
            eg = eager.undo(eg, limit);
          } else if (action === 3 && eg.future.length > 0) {
            lz = lazy.redo(lz, limit);
            eg = eager.redo(eg, limit);
          } else if (action === 4 && eg.past.length > 0) {
            lz = lazy.cancel(lz, limit);
            eg = eager.cancel(eg);
          } else if (action === 5) {
            lz = lazy.clearRedo(lz);
            eg = eager.clearRedo(eg);
          }
        }
        expect(lz.present).toEqual(eg.present);
        expect(remoteOpCount(lz)).toBeLessThanOrEqual(REMOTE_OP_LOG_LIMIT);
        if (n % 97 === 0) expectSame(lz, eg);
      }
      expectSame(lz, eg);
      // Unwind every step both ways: each restore must match.
      while (eg.past.length > 0) {
        lz = lazy.undo(lz, limit);
        eg = eager.undo(eg, limit);
        expect(lz.present).toEqual(eg.present);
      }
      while (eg.future.length > 0) {
        lz = lazy.redo(lz, limit);
        eg = eager.redo(eg, limit);
        expect(lz.present).toEqual(eg.present);
      }
    });
  }
  it('keeps every snapshot right when the log passes its limit, a snapshot at every position', () => {
    let lz: H = { past: [], present: {}, future: [] };
    let eg: Eager = { past: [], present: {}, future: [] };
    for (let n = 0; n < 2 * REMOTE_OP_LOG_LIMIT + 20; n++) {
      const present = { ...eg.present, mine: n };
      lz = lazy.step(lz, present, 4 * REMOTE_OP_LOG_LIMIT);
      eg = eager.step(eg, present, 4 * REMOTE_OP_LOG_LIMIT);
      // Every op leaves a mark: a run of adds, or a set no later op overwrites before its next turn.
      const op = n % 3 === 0 ? adding('sum', 1) : (s: State) => ({ ...s, [`k${n % 7}`]: n });
      lz = withRemoteOp(lz, op);
      eg = eager.remote(eg, op);
      expect(remoteOpCount(lz)).toBeLessThanOrEqual(REMOTE_OP_LOG_LIMIT);
    }
    expectSame(lz, eg);
  });
});

describe('remote op log costs', () => {
  const counting = () => {
    const seen: State[] = [];
    const op: RemoteOp<State> = (s) => {
      seen.push(s);
      return { ...s, peer: (s.peer ?? 0) + 1 };
    };
    return { seen, op };
  };
  const deep = (n: number): H => ({
    past: Array.from({ length: n }, (_, i) => ({ mine: i })),
    present: { mine: n },
    future: Array.from({ length: n }, (_, i) => ({ mine: n + 1 + i })),
  });

  it('applies an op to the present alone, however deep the history', () => {
    const { seen, op } = counting();
    let h = deep(500);
    for (let i = 0; i < 20; i++) h = withRemoteOp(h, op);
    expect(seen).toHaveLength(20);
    expect(h.present).toEqual({ mine: 500, peer: 20 });
    expect(remoteOpCount(h)).toBe(20);
  });

  it('gives a restored snapshot only the ops it is missing', () => {
    const { seen, op } = counting();
    let h = deep(3);
    h = withRemoteOp(h, op);
    h = withRemoteOp(h, op);
    h = lazy.step(h, { ...h.present, mine: 9 }, 10);
    h = withRemoteOp(h, op);
    seen.length = 0;
    // The newest snapshot was taken after two ops: undo replays one.
    h = lazy.undo(h, 10);
    expect(seen).toHaveLength(1);
    expect(h.present).toEqual({ mine: 3, peer: 3 });
    // The one below it predates all three.
    seen.length = 0;
    h = lazy.undo(h, 10);
    expect(seen).toHaveLength(3);
    expect(h.present).toEqual({ mine: 2, peer: 3 });
  });

  it('gives a snapshot the op as it says it is there, and the present the op itself', () => {
    const op = Object.assign((s: State) => ({ ...s, peer: 1 }), {
      onSnapshot: (s: State) => ({ ...s, peer: 2 }),
    });
    const h = withRemoteOp(deep(3), op);
    expect(h.present.peer).toBe(1);
    expect(lazy.undo(h, 10).present.peer).toBe(2);
  });

  it('keeps the ops back to the oldest snapshot only, and none without one', () => {
    const { op } = counting();
    let h: H = { past: [], present: {}, future: [] };
    h = withRemoteOp(h, op);
    expect(h.remote).toBeUndefined();
    h = lazy.step(h, { mine: 1 }, 2);
    h = withRemoteOp(h, op);
    h = lazy.step(h, { ...h.present, mine: 2 }, 2);
    h = withRemoteOp(h, op);
    expect(remoteOpCount(h)).toBe(2);
    // The cap drops the oldest snapshot, and the op only it lacked goes with it.
    h = lazy.step(h, { ...h.present, mine: 3 }, 2);
    expect(remoteOpCount(h)).toBe(1);
    h = { ...h, ...clearedStacks<State>() };
    expect(h.remote).toBeUndefined();
  });

  it(`holds at most ${REMOTE_OP_LOG_LIMIT} ops: past that, the snapshots behind take the oldest half`, () => {
    const { seen, op } = counting();
    let h = deep(2);
    for (let i = 0; i < REMOTE_OP_LOG_LIMIT; i++) h = withRemoteOp(h, op);
    expect(seen).toHaveLength(REMOTE_OP_LOG_LIMIT);
    h = withRemoteOp(h, op);
    const half = REMOTE_OP_LOG_LIMIT / 2;
    // The present, then the oldest REMOTE_OP_LOG_LIMIT + 1 - half ops on each of the four snapshots.
    expect(seen).toHaveLength(REMOTE_OP_LOG_LIMIT + 1 + 4 * (REMOTE_OP_LOG_LIMIT + 1 - half));
    expect(remoteOpCount(h)).toBe(half);
    expect(rebasedSnapshot(h, 'past', 0)).toEqual({ mine: 0, peer: REMOTE_OP_LOG_LIMIT + 1 });
  });

  it('applies a run of ops that go together in one call', () => {
    let h = deep(1);
    for (let i = 0; i < 10; i++) h = withRemoteOp(h, adding('k', 1));
    h = withRemoteOp(h, adding('other', 1));
    for (let i = 0; i < 5; i++) h = withRemoteOp(h, adding('k', 2));
    runCalls = 0;
    expect(rebasedSnapshot(h, 'past', 0)).toEqual({ mine: 0, k: 20, other: 1 });
    // Ten adds to k, one to other, then five to k: an op with a run is always applied through it, alone or not.
    expect(runCalls).toBe(3);
  });

  it('keeps the history itself for an op that changes nothing with no snapshot to log it for', () => {
    const h: H = { past: [], present: { a: 1 }, future: [] };
    expect(withRemoteOp(h, (s) => s)).toBe(h);
    expect(withRemoteOp(h, (s) => ({ ...s, a: 2 })).present).toEqual({ a: 2 });
  });

  it('leaves the snapshots themselves untouched, so they keep sharing', () => {
    const h0 = deep(4);
    let h = h0;
    for (let i = 0; i < 20; i++) h = withRemoteOp(h, (s) => ({ ...s, peer: i }));
    h.past.forEach((s, i) => expect(s).toBe(h0.past[i]));
    h.future.forEach((s, i) => expect(s).toBe(h0.future[i]));
  });
});

describe('withPresent', () => {
  it('hands back the very same history when the present is unchanged, so React renders nothing', () => {
    const present: State = { a: 1 };
    const h: RebasingHistory<State> = { past: [{ a: 0 }], present, future: [] };
    expect(withPresent(h, present)).toBe(h);
  });

  it('swaps in a new present and keeps the stacks as they were', () => {
    const h: RebasingHistory<State> = { past: [{ a: 0 }], present: { a: 1 }, future: [{ a: 2 }] };
    const next = withPresent(h, { a: 5 });
    expect(next).not.toBe(h);
    expect(next.present).toEqual({ a: 5 });
    expect(next.past).toBe(h.past);
    expect(next.future).toBe(h.future);
  });
});

describe('withSettled', () => {
  const same = (a: State, b: State) => JSON.stringify(a) === JSON.stringify(b);
  const settle = (s: State): State => {
    if (!('draft' in s)) return s;
    const { draft: _gone, ...rest } = s;
    return rest;
  };

  it('stops at the first snapshot it leaves alone, and keeps what a peer did meanwhile', () => {
    const untouched = { a: 1 };
    let h: H = { past: [untouched, { a: 2 }], present: { a: 2, draft: 1 }, future: [] };
    h = { ...h, ...stacksAfterStep(h, 10), present: { a: 3, draft: 1 } };
    h = withRemoteOp<State, H>(h, (s) => ({ ...s, peer: 1 }));
    const seen: State[] = [];
    const out = withSettled<State, H>(
      h,
      (s) => {
        seen.push(s);
        return settle(s);
      },
      same,
    );
    // The present, the step taken with the draft open, and the landing's own.
    expect(seen).toHaveLength(3);
    expect(out.present).toEqual({ a: 3, peer: 1 });
    expect(out.past).toHaveLength(2);
    expect(out.past[0]).toBe(untouched);
    expect(rebasedSnapshot(out, 'past', 0)).toEqual({ a: 1, peer: 1 });
    expect(rebasedSnapshot(out, 'past', 1)).toEqual({ a: 2, peer: 1 });
  });
});

// liveworkspace/docs/specs/011-workbench/undo-with-others.md "Saying why".
describe('a step that leaves something as someone else has it', () => {
  // A peer sets `key` from `was` to `now`; a snapshot holding anything else there gives its own up.
  const peerSets = (key: string, was: number | undefined, now: number): RemoteOp<State> => {
    const change = {};
    return Object.assign((s: State): State => ({ ...s, [key]: now }), {
      onSnapshot: (s: State, leave: LeaveAsIs): State => {
        if (s[key] === now) return s;
        if (s[key] !== was) leave(change, key, s[key]);
        return { ...s, [key]: now };
      },
    });
  };
  const start = (present: State): H => ({ past: [], present, future: [] });
  const set = (h: H, more: State) => lazy.step(h, { ...h.present, ...more }, 10);
  const told = (h: H) => h.leftAsIs !== undefined;

  it('is told on the step that made the edit, and on no other', () => {
    let h = set(set(set(start({ a: 0, b: 0 }), { b: 1 }), { a: 1 }), { b: 2 });
    h = withRemoteOp(h, peerSets('a', 1, 9));
    h = lazy.undo(h, 10);
    expect([h.present, told(h)]).toEqual([{ a: 9, b: 1 }, false]);
    h = lazy.undo(h, 10);
    expect([h.present, told(h)]).toEqual([{ a: 9, b: 1 }, true]);
    h = lazy.undo(h, 10);
    expect([h.present, told(h)]).toEqual([{ a: 9, b: 0 }, false]);
  });

  it('is told again by each step that changed the same thing, with a new object each time', () => {
    let h = set(set(start({ a: 0 }), { a: 1 }), { a: 2 });
    h = withRemoteOp(h, peerSets('a', 2, 9));
    h = lazy.undo(h, 10);
    const first = h.leftAsIs;
    h = lazy.undo(h, 10);
    expect(first).toBeDefined();
    expect(h.leftAsIs).toBeDefined();
    expect(h.leftAsIs).not.toBe(first);
  });

  it('is told by a redo whose edit they changed since the undo', () => {
    let h = lazy.undo(lazy.undo(set(set(start({ a: 0, b: 0 }), { a: 1 }), { b: 1 }), 10), 10);
    h = withRemoteOp(h, peerSets('a', 0, 9));
    h = lazy.redo(h, 10);
    expect([h.present, told(h)]).toEqual([{ a: 9, b: 0 }, true]);
    h = lazy.redo(h, 10);
    expect([h.present, told(h)]).toEqual([{ a: 9, b: 1 }, false]);
  });

  it('is never told by a cancelled gesture', () => {
    const h = withRemoteOp(set(start({ a: 0 }), { a: 1 }), peerSets('a', 1, 9));
    expect(told(lazy.cancel(h, 10))).toBe(false);
  });

  it('is still told once the full log brought the snapshot up to date', () => {
    let h = withRemoteOp(set(start({ a: 0 }), { a: 1 }), peerSets('a', 1, 9));
    for (let k = 0; k < REMOTE_OP_LOG_LIMIT + 10; k++) h = withRemoteOp(h, peerSets('z', k, k + 1));
    h = withRemoteOp(h, peerSets('a', 9, 10));
    expect(remoteOpCount(h)).toBeLessThan(REMOTE_OP_LOG_LIMIT);
    h = lazy.undo(h, 10);
    expect([h.present.a, told(h)]).toEqual([10, true]);
  });

  it('tells two parts of one change apart', () => {
    const change = {};
    const both = Object.assign((s: State): State => ({ ...s, a: 9, b: 9 }), {
      onSnapshot: (s: State, leave: LeaveAsIs): State => {
        leave(change, 'a', s.a);
        leave(change, 'b', s.b);
        return { ...s, a: 9, b: 9 };
      },
    });
    let h = withRemoteOp(set(set(start({ a: 0, b: 0 }), { a: 1 }), { b: 1 }), both);
    h = lazy.undo(h, 10);
    h = lazy.undo(h, 10);
    expect([h.present, told(h)]).toEqual([{ a: 9, b: 9 }, true]);
  });
});

describe('withSettled', () => {
  it('hands the history back when the present has nothing to settle', () => {
    const h: H = { past: [{ a: 1 }], present: { a: 2 }, future: [] };
    expect(withSettled(h, (s) => s, Object.is)).toBe(h);
  });
});

describe('a snapshot that gave something up, once it is a step again', () => {
  it('says so at its own step and not when a redo comes back to it', () => {
    type S = { mine: string };
    const op: RemoteOp<S> = Object.assign(() => ({ mine: 'theirs' }), {
      onSnapshot: (state: S, leave: LeaveAsIs) => {
        leave(op, 'mine', state.mine);
        return { mine: 'theirs' };
      },
    });
    const step = (h: RebasingHistory<S>, mine: string) => ({
      ...h,
      ...stacksAfterStep(h, 9),
      present: { mine },
    });
    let h: RebasingHistory<S> = { past: [], present: { mine: 'one' }, future: [] };
    h = step(step(h, 'two'), 'three');
    h = withRemoteOp(h, op);
    const back = () => {
      const { snapshot, stacks } = stepBack(h, 9, true);
      h = { ...h, ...stacks, present: snapshot };
    };
    back();
    expect(h.leftAsIs).toBeDefined();
    back();
    const { stacks } = stepForward(h, 9);
    expect(stacks.leftAsIs).toBeUndefined();
  });
});
