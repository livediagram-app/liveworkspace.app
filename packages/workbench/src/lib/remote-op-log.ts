// Undo and redo snapshots that take a peer's ops lazily (docs/specs/012-collaboration/realtime-conflict-resolution.md
// "Locked decisions", Undo is local).
//
// A peer's op belongs in every undo and redo snapshot as well as on screen, so a restored snapshot already holds it
// and undo takes back only the person's own edits. Applying each op to every snapshot when it arrived cost one pass
// over the tab per snapshot (12 ms per op, 6 s for an agent's 500-element changeset, on a 2,000-element tab with 500
// steps) and gave every snapshot a fresh copy of the tab, undoing the sharing between snapshots.
//
// So the history keeps the ops instead: an append-only log, and for each snapshot the log position it was taken at.
// Restoring a snapshot (undo, redo, a cancelled gesture) applies only the ops it is missing, in arrival order, which
// gives exactly what applying them on arrival would have, since an op is a pure function of the state it is given.
// Ops next to each other in one run (a peer's element ops on one tab) are applied together, one pass over the tab
// for the whole run. The log reaches back only to the oldest snapshot still held, and holds at most
// REMOTE_OP_LOG_LIMIT ops: past that, the snapshots behind take the oldest half of it, run by run, and it is dropped.
//
// An op can also say where a snapshot held an edit of the person's own that it replaced (`LeaveAsIs`): undo and redo
// then know that a step could not be taken back, and the editor says so once (liveworkspace/docs/specs/011-workbench/
// undo-with-others.md "Saying why").
//
// Each new state of the tabs, a step's, a tick's or an op's, also tells which row and column of a canvas table is which
// (follow-tables.ts), so an op finds its cells in a snapshot of any age.
//
// Generic over the snapshot (an editor's tab list); each editor's history module builds its transitions on these.

import { HeldPart } from '@liveworkspace/element-model/table-change';
import { sameJsonValue } from '@liveworkspace/model-core/same-json-value';
import { followTables } from './follow-tables';

/** Most ops the log holds (safe range 50 to ~5,000). A restore replays at most this many. Past it, the snapshots
 *  still missing the oldest half take it and it is dropped: about one eager pass over the history every
 *  REMOTE_OP_LOG_LIMIT / 2 ops while every op is in a run, never more than an eager pass per op. */
export const REMOTE_OP_LOG_LIMIT = 500;

/** Told of each part of a snapshot an op replaced though the person had changed it: the op's own change (the same object
 *  each time), which part, and what the snapshot held there. */
export type LeaveAsIs = (change: object, what: string, mine: unknown) => void;

// The parts a snapshot gave up, by the change that took them.
type GivenUp = ReadonlyMap<object, ReadonlyMap<string, unknown>>;

/** Ops that can be applied together: `items` of consecutive ops with the same `key` and the same `applyAll` are
 *  concatenated and applied in one call, which must equal applying them one by one. On a snapshot an op with a run is
 *  always applied through it, so its items can carry less than the op itself: only what it changed. */
export type RemoteOpRun<S> = {
  readonly key: string;
  readonly items: readonly unknown[];
  readonly applyAll: (state: S, key: string, items: readonly unknown[], leave?: LeaveAsIs) => S;
};

/** A peer's op as a pure function of the state: it returns its input when it changes nothing there. With `run`, it
 *  can be applied together with its neighbours in the same run. */
export type RemoteOp<S> = ((state: S) => S) & {
  readonly run?: RemoteOpRun<S>;
  /** The op on a snapshot, where that differs from the present: a re-read puts unsaved edits back over the copy read,
   *  but a snapshot's older values are no edits, so there the copy read wins. */
  readonly onSnapshot?: (state: S, leave: LeaveAsIs) => S;
};

/** The ops some snapshot still lacks, oldest first. `ops[0]` sits at log position `start`, so the head (the position
 *  the present has reached) is `start + ops.length`. */
export type RemoteOpLog<S> = { readonly start: number; readonly ops: readonly RemoteOp<S>[] };

/** A bounded undo / redo history whose snapshots take peer ops lazily. `pastAt` / `futureAt` run beside `past` /
 *  `future`: the log position each snapshot was taken at. Absent (a history built by hand, or one with no peer op
 *  yet) means every snapshot is up to date. */
export type RebasingHistory<S> = {
  past: S[];
  present: S;
  future: S[];
  pastAt?: number[];
  futureAt?: number[];
  remote?: RemoteOpLog<S>;
  /** What the snapshots already stepped to on each side had given up: a part the next one gave up too, holding the
   *  same there, is no edit of that step. */
  met?: { readonly past?: GivenUp; readonly future?: GivenUp };
  /** Set, a new object each time, by an undo or redo that left something as someone else has it; gone at the next. */
  leftAsIs?: object;
};

type Stacks<S> = Pick<RebasingHistory<S>, 'past' | 'future' | 'pastAt' | 'futureAt' | 'remote'>;
type Stepped<S> = Stacks<S> & Pick<RebasingHistory<S>, 'met' | 'leftAsIs'>;

// What a snapshot brought up to date before it is restored (the log's limit) had given up, kept beside it with the
// position it was brought to, so it still says so then. Pushed again later it is a new step, at a later position, that
// gave up nothing yet.
const givenUpBy = new WeakMap<object, { at: number; given: GivenUp }>();

const headOf = <S>(log: RemoteOpLog<S> | undefined): number =>
  log ? log.start + log.ops.length : 0;

// The positions beside a stack, filling in "up to date" for a stack built without them.
function positions(at: number[] | undefined, length: number, head: number): number[] {
  return at !== undefined && at.length === length ? at : new Array<number>(length).fill(head);
}

const sameRun = <S>(a: RemoteOpRun<S>, b: RemoteOpRun<S> | undefined): boolean =>
  b !== undefined && a.key === b.key && a.applyAll === b.applyAll;

// `snapshot`, taken at log position `at`, with the ops from there up to position `to` applied in order: one call per
// run of ops that go together, one per op otherwise. With what it gave up to them.
function caughtUp<S>(
  log: RemoteOpLog<S> | undefined,
  snapshot: S,
  at: number,
  to = headOf(log),
): { state: S; given?: GivenUp } {
  if (!log) return { state: snapshot };
  const { ops } = log;
  const end = to - log.start;
  let state = snapshot;
  const given = new Map<object, Map<string, unknown>>();
  const leave: LeaveAsIs = (change, what, mine) => {
    const parts = given.get(change);
    if (parts) parts.set(what, mine);
    else given.set(change, new Map([[what, mine]]));
  };
  let i = Math.max(0, at - log.start);
  while (i < end) {
    const op = ops[i]!;
    const run = op.run;
    let j = i + 1;
    if (run) {
      while (j < end && sameRun(run, ops[j]!.run)) j++;
      const items = j - i === 1 ? run.items : ops.slice(i, j).flatMap((o) => o.run!.items);
      state = run.applyAll(state, run.key, items, leave);
    } else state = op.onSnapshot ? op.onSnapshot(state, leave) : op(state);
    i = j;
  }
  const before = givenUpBy.get(snapshot as object);
  return { state, given: new Map([...(before?.at === at ? before.given : []), ...given]) };
}

// The same for a snapshot that stays in its stack, what it gave up kept beside it.
function broughtUp<S>(log: RemoteOpLog<S> | undefined, snapshot: S, at: number, to: number): S {
  const { state, given } = caughtUp(log, snapshot, at, to);
  if (given?.size) givenUpBy.set(state as object, { at: to, given });
  return state;
}

const sameHeld = (a: unknown, b: unknown): boolean =>
  a instanceof HeldPart ? a.covers(b) : sameJsonValue(a, b);

// What a step to a snapshot leaves as someone else has it: each part it gave up (`given`), but for those the snapshot stepped to
// before it gave up holding the same, which another step changed. With what to hold the next step against.
function leftBy(
  given: GivenUp | undefined,
  met: GivenUp | undefined,
): { met: GivenUp | undefined; any: boolean } {
  if (!given) return { any: false, met };
  let any = false;
  const next = new Map(met);
  for (const [change, parts] of given) {
    const known = met?.get(change);
    for (const [what, mine] of parts)
      if (!known?.has(what) || !sameHeld(known.get(what), mine)) any = true;
    next.set(change, new Map([...(known ?? []), ...parts]));
  }
  return { any, met: next };
}

// Drop the ops every live snapshot already holds; no snapshot left, no log.
function settled<S>(stacks: Stacks<S>): Stacks<S> {
  const { past, future, remote } = stacks;
  if (past.length === 0 && future.length === 0) {
    return { past, future, pastAt: [], futureAt: [], remote: undefined };
  }
  if (!remote) return stacks;
  let oldest = headOf(remote);
  for (const at of stacks.pastAt!) if (at < oldest) oldest = at;
  for (const at of stacks.futureAt!) if (at < oldest) oldest = at;
  if (oldest <= remote.start) return stacks;
  return { ...stacks, remote: { start: oldest, ops: remote.ops.slice(oldest - remote.start) } };
}

// Bring every snapshot taken before position `to` up to it, then drop the ops before it: what keeps the log within
// its limit.
function retiredTo<S>(stacks: Stacks<S>, to: number): Stacks<S> {
  const remote = stacks.remote!;
  const advance = (snapshots: S[], at: number[]): [S[], number[]] => {
    let outSnapshots = snapshots;
    let outAt = at;
    at.forEach((position, i) => {
      if (position >= to) return;
      if (outSnapshots === snapshots) {
        outSnapshots = snapshots.slice();
        outAt = at.slice();
      }
      outSnapshots[i] = broughtUp(remote, snapshots[i]!, position, to);
      outAt[i] = to;
    });
    return [outSnapshots, outAt];
  };
  const [past, pastAt] = advance(stacks.past, stacks.pastAt!);
  const [future, futureAt] = advance(stacks.future, stacks.futureAt!);
  return settled({
    past,
    pastAt,
    future,
    futureAt,
    remote: { start: to, ops: remote.ops.slice(to - remote.start) },
  });
}

/** A peer's op: applied to the present now and logged for the snapshots, which take it when restored. Returns `h`
 *  itself when the op changes nothing on screen and there is no snapshot to log it for. */
export function withRemoteOp<S, H extends RebasingHistory<S>>(
  h: H & RebasingHistory<S>,
  apply: RemoteOp<S>,
): H {
  const present = apply(h.present);
  followTables(h.present, present);
  if (h.past.length === 0 && h.future.length === 0)
    return present === h.present ? h : { ...h, present };
  const head = headOf(h.remote);
  let stacks: Stacks<S> = {
    past: h.past,
    future: h.future,
    pastAt: positions(h.pastAt, h.past.length, head),
    futureAt: positions(h.futureAt, h.future.length, head),
    remote: { start: h.remote?.start ?? head, ops: [...(h.remote?.ops ?? []), apply] },
  };
  if (stacks.remote!.ops.length > REMOTE_OP_LOG_LIMIT) {
    stacks = retiredTo(stacks, headOf(stacks.remote) - Math.floor(REMOTE_OP_LOG_LIMIT / 2));
  }
  return { ...h, ...stacks, present };
}

/** The stacks after a new step to `next` (the present itself for a checkpoint): the present pushed onto the past (capped
 *  at `limit`), the redo side cleared. */
export function stacksAfterStep<S>(
  h: RebasingHistory<S>,
  limit: number,
  next: S = h.present,
): Stacks<S> {
  followTables(h.present, next);
  const head = headOf(h.remote);
  return settled({
    past: [...h.past, h.present].slice(-limit),
    pastAt: [...positions(h.pastAt, h.past.length, head), head].slice(-limit),
    future: [],
    futureAt: [],
    remote: h.remote,
  });
}

/** The stacks with the redo side cleared and the past kept: a new step that is not a snapshot. */
export function stacksWithoutRedo<S>(h: RebasingHistory<S>): Stacks<S> {
  return settled({
    past: h.past,
    pastAt: positions(h.pastAt, h.past.length, headOf(h.remote)),
    future: [],
    futureAt: [],
    remote: h.remote,
  });
}

/** Step back: the newest past snapshot, brought up to date, and the stacks without it. With `keepPresent` (undo)
 *  the present goes onto the redo side, capped at `limit`; without it (a cancelled gesture) it is discarded. Call only
 *  when the past is not empty. */
export function stepBack<S>(
  h: RebasingHistory<S>,
  limit: number,
  keepPresent: boolean,
): { snapshot: S; stacks: Stepped<S> } {
  const head = headOf(h.remote);
  const pastAt = positions(h.pastAt, h.past.length, head);
  const futureAt = positions(h.futureAt, h.future.length, head);
  const last = h.past.length - 1;
  const { state: snapshot, given } = caughtUp(h.remote, h.past[last]!, pastAt[last]!);
  const left = leftBy(given, h.met?.past);
  return {
    snapshot,
    stacks: {
      ...settled({
        past: h.past.slice(0, -1),
        pastAt: pastAt.slice(0, -1),
        future: keepPresent ? [h.present, ...h.future].slice(0, limit) : h.future,
        futureAt: keepPresent ? [head, ...futureAt].slice(0, limit) : futureAt,
        remote: h.remote,
      }),
      met: { ...h.met, past: left.met },
      leftAsIs: keepPresent && left.any ? {} : undefined,
    },
  };
}

/** Step forward (redo): the next future snapshot, brought up to date, and the stacks with the present pushed onto
 *  the past (capped at `limit`). Call only when the future is not empty. */
export function stepForward<S>(
  h: RebasingHistory<S>,
  limit: number,
): { snapshot: S; stacks: Stepped<S> } {
  const head = headOf(h.remote);
  const futureAt = positions(h.futureAt, h.future.length, head);
  const { state: snapshot, given } = caughtUp(h.remote, h.future[0]!, futureAt[0]!);
  const left = leftBy(given, h.met?.future);
  return {
    snapshot,
    stacks: {
      ...settled({
        past: [...h.past, h.present].slice(-limit),
        pastAt: [...positions(h.pastAt, h.past.length, head), head].slice(-limit),
        future: h.future.slice(1),
        futureAt: futureAt.slice(1),
        remote: h.remote,
      }),
      met: { ...h.met, future: left.met },
      leftAsIs: left.any ? {} : undefined,
    },
  };
}

/** The history with `settle` applied to the present and to every snapshot it changes: what ends a gesture that lived
 *  across several steps (a photo import's draft notes), so undo and redo never bring its unfinished state back. A
 *  snapshot left the same as its neighbour towards the present (`same`) is dropped, so no undo press does nothing.
 *  Walks each side from the present and stops at the first snapshot `settle` leaves alone, so a draft landed three
 *  steps ago costs four snapshots, however deep the history. `h` itself when the present has nothing to settle. */
export function withSettled<S, H extends RebasingHistory<S>>(
  h: H & RebasingHistory<S>,
  settle: (state: S) => S,
  same: (a: S, b: S) => boolean,
): H {
  const present = settle(h.present);
  if (present === h.present) return h;
  const head = headOf(h.remote);
  // `stack` nearest the present first.
  const walk = (stack: S[], at: number[]): { stack: S[]; at: number[] } => {
    const kept: S[] = [];
    const keptAt: number[] = [];
    let next = present;
    let i = 0;
    for (; i < stack.length; i++) {
      const snapshot = broughtUp(h.remote, stack[i]!, at[i]!, head);
      const done = settle(snapshot);
      if (!same(done, next)) {
        kept.push(done);
        keptAt.push(head);
        next = done;
      }
      if (done === snapshot) {
        i++;
        break;
      }
    }
    return { stack: [...kept, ...stack.slice(i)], at: [...keptAt, ...at.slice(i)] };
  };
  const past = walk(h.past.toReversed(), positions(h.pastAt, h.past.length, head).toReversed());
  const future = walk(h.future, positions(h.futureAt, h.future.length, head));
  return {
    ...h,
    ...settled({
      past: past.stack.toReversed(),
      pastAt: past.at.toReversed(),
      future: future.stack,
      futureAt: future.at,
      remote: h.remote,
    }),
    present,
  };
}

/** The history with `present` as its present, or the very same history when `present` is the one it already has.
 *  A tick that changes no tab (an article settling its layout after a keystroke) then hands React the state it had,
 *  so the editor does not re-render for it. */
export function withPresent<H extends { readonly present: unknown }>(
  h: H,
  present: H['present'],
): H {
  if (present === h.present) return h;
  followTables(h.present, present);
  return { ...h, present };
}

/** Empty stacks and no log: a history starting over. */
export function clearedStacks<S>(): Stepped<S> {
  return {
    past: [],
    future: [],
    pastAt: [],
    futureAt: [],
    remote: undefined,
    met: undefined,
    leftAsIs: undefined,
  };
}

/** One snapshot as a restore would see it, every op it is missing applied: for tests and inspection. */
export function rebasedSnapshot<S>(
  h: RebasingHistory<S>,
  side: 'past' | 'future',
  index: number,
): S {
  const head = headOf(h.remote);
  const stack = side === 'past' ? h.past : h.future;
  const at = positions(side === 'past' ? h.pastAt : h.futureAt, stack.length, head);
  return caughtUp(h.remote, stack[index]!, at[index]!).state;
}

/** How many peer ops the history is holding for its snapshots. */
export function remoteOpCount<S>(h: RebasingHistory<S>): number {
  return h.remote?.ops.length ?? 0;
}
