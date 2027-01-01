// What a room client does with the changes made while its socket is down, and with the ones that waited for it in the room
// (liveworkspace/docs/specs/011-workbench/two-people-one-element.md "When only the live connection is down").
//
// They used to be held as they were and sent on the reconnect. Saves can go through while only the socket is down, so by
// then a held element was older than what the others had, and it went over their newer words. Every op about a tab's
// content is made by that tab's save and sent once the save has landed, so none of them needs sending again: the stored
// tab holds it with everyone else's work, and the others are told to read it. What only says what to add (a dot, a
// comment, a poll's answer) is no part of that, and is sent once.
//
// Every editor's room client asks this and decides nothing itself: room-client.ts, and livediagram's, liveplanner's and
// livehuddle's lib/api/room.ts.
import { ZERO_DIGEST, type TabSavedOp } from '@liveworkspace/api-schema/tab-delta';
import { copiedRev, copyMark, forgetTabCopy, tabsCopiedSince } from './api/tab-stamps';
import { duringRoomCatchUp } from './changeset-unseen';
import { debugLog } from './debug-log';

/** Most `once` ops held: a long gap can't grow them without end. Past it the newest are dropped, and the next save still
 *  carries what they changed. Safe range: 100 to 2000. */
export const HELD_ONCE_MAX = 500;

/** How an op is held: `save`, made by a tab's save and in the stored tab once that landed; `list`, the item's name and
 *  tab list, stored by its own save; `once`, what it says to add, which has to arrive, and only once. */
export type HeldAs = 'save' | 'list' | 'once';

const HELD_AS: ReadonlyMap<string, HeldAs> = new Map<string, HeldAs>([
  ...[
    ...['tab', 'tab-meta', 'el', 'tab-saved'],
    ...['article', 'photo', 'model', 'dashboard-delta'],
  ].map((kind) => [kind, 'save'] as const),
  ...['document-meta', 'design-meta', 'project-meta', 'site-meta'].map(
    (kind) => [kind, 'list'] as const,
  ),
  ...['vote', 'el-delta', 'poll-start', 'poll-end', 'poll-answer'].map(
    (kind) => [kind, 'once'] as const,
  ),
]);

/** How an op of `kind` is held, or null for a kind nobody has sorted yet: each product's room test fails on one. It is
 *  held as `once`, so it is not lost. */
export const heldAs = (kind: unknown): HeldAs | null => HELD_AS.get(String(kind)) ?? null;

type Op = { kind: string } & Record<string, unknown>;
type Frame = { kind: string; op?: unknown; ref?: number };
type ListOp = Op & { added?: string[]; removed?: string[]; tabs?: { id: string }[] };

/** An item's name and its tabs as its `*-meta` op lists them, as the save baseline has them. */
export type SavedList = { name: string; tabs: readonly ({ id: string } & object)[] };

/** What the editor behind a room client gives a catch-up. */
export type CatchUpHandlers = {
  // Everything is read again: the room no longer has what was missed.
  onResync?: () => void | Promise<void>;
  // The tabs stored since the copies here are read again, and the item's own list, as at a join.
  onReadAgain?: () => Promise<void>;
  savedList?: () => SavedList;
};

const opOf = (msg: Frame): Op | null =>
  msg.kind === 'op' && typeof msg.op === 'object' && msg.op !== null ? (msg.op as Op) : null;
const tabOf = (op: Op): string | null => (typeof op.tabId === 'string' ? op.tabId : null);

// Two list ops as one: the later list, with the tabs either save added or deleted.
function joinLists(first: ListOp | null, then: ListOp): ListOp {
  if (!first?.added || !first.removed || !then.added || !then.removed) return then;
  const gone = new Set(then.removed);
  return {
    ...then,
    added: [...new Set([...first.added.filter((id) => !gone.has(id)), ...then.added])],
    removed: [...new Set([...first.removed.filter((id) => !then.added!.includes(id)), ...gone])],
  };
}

// The tabs of `here` a peer's list takes away: the ones it says it deleted, or from an older editor the ones it leaves out.
function goneBy(list: ListOp, here: ReadonlySet<string>): string[] {
  if (Array.isArray(list.removed)) return list.removed;
  const named = new Set((list.tabs ?? []).map((t) => t.id));
  return [...here].filter((id) => !named.has(id));
}

// The held list as it is stored now: the name and order are the save baseline's, which has taken in everyone's.
function listNow(held: ListOp, saved: SavedList | undefined): ListOp {
  if (!saved) return held;
  const there = new Set(saved.tabs.map((t) => t.id));
  // Added here by a save the baseline has not moved for yet.
  const coming = (held.tabs ?? []).filter((t) => !there.has(t.id) && held.added?.includes(t.id));
  return {
    ...held,
    name: saved.name,
    tabs: [...saved.tabs, ...coming].map((t, orderIndex) => ({ ...t, orderIndex })),
  };
}

export type HeldChanges<M extends Frame> = {
  /** A message that cannot go: the socket is down. */
  hold: (msg: M) => void;
  /** A message going out now, as it should go. `nextRef` numbers one the room is to answer for. */
  sending: <F extends Frame>(msg: F, nextRef: () => number) => F;
  /** The room answered for the op sent with `ref`: it has it, or refused it. */
  answered: (ref: unknown) => void;
  /** The socket is gone, and with it whatever was not answered for. */
  dropped: () => void;
  /** What to send on a socket that just opened, in order. On a `reconnect` a catch-up follows. */
  opened: (reconnect: boolean) => Frame[];
  /** An op heard, as the editor should take it, or null for one older than the copy of its tab here. */
  heard: <O>(op: O) => O | null;
  /** The room's answer to what was missed: `apply` takes each op, `send` what is said after it. */
  catchUp: <O>(
    frame: { ops: readonly { from: string; op: O; seq: number }[]; resync: boolean },
    handlers: CatchUpHandlers,
    apply: (from: string, op: O, seq: number) => void,
    send: (msg: M) => void,
  ) => void;
  clear: () => void;
};

/** One room connection's held changes, for the item `itemId`. `holds` says which messages mean something late. */
export function createHeldChanges<M extends Frame>(
  itemId: string,
  holds: (msg: M) => boolean,
  max: number = HELD_ONCE_MAX,
): HeldChanges<M> {
  let once: Frame[] = [];
  // Each tab saved here that the others have yet to hear of, with the revision, 0 when it is not known.
  const savedTabs = new Map<string, number>();
  let list: ListOp | null = null;
  // The last op about each tab the room has not answered for, and the lists.
  const unanswered = new Map<string, { ref: number; rev: number }>();
  let unansweredList: { ref: number; op: ListOp } | null = null;
  // Tabs whose next save, sent from here or heard, has the tab read once more: a dot or a comment beside the last read may
  // not have been stored yet.
  const sendAgain = new Set<string>();
  const readAgain = new Set<string>();
  // The copies here as of when the room was last heard, and whether its catch-up is still to come.
  let mark = copyMark();
  let waiting = false;

  const savedTab = (tabId: string, rev: unknown) =>
    savedTabs.set(tabId, Math.max(savedTabs.get(tabId) ?? 0, typeof rev === 'number' ? rev : 0));

  // A save's op whose revision the copy here holds already: read from the api, or stored from here over it.
  const isOlder = (op: Op, tabId: string) =>
    op.kind !== 'tab-saved' &&
    typeof op.savedRev === 'number' &&
    op.savedRev <= copiedRev(itemId, tabId);

  const sendList = (handlers: CatchUpHandlers, send: (msg: M) => void) => {
    if (!list) return;
    const op = listNow(list, handlers.savedList?.());
    list = null;
    // The list op is the editor's own, as it held it.
    send({ kind: 'op', op } as unknown as M);
  };

  return {
    hold: (msg) => {
      const op = opOf(msg);
      if (!op || !holds(msg)) return;
      const as = heldAs(op.kind);
      const tabId = tabOf(op);
      if (as === 'save' && tabId !== null) savedTab(tabId, op.rev);
      else if (as === 'list') list = joinLists(list, op);
      else if (once.length < max) once.push(msg);
    },
    sending: (msg, nextRef) => {
      const op = opOf(msg);
      const as = op && heldAs(op.kind);
      if (!op || (as !== 'save' && as !== 'list')) return msg;
      const ref = msg.ref ?? nextRef();
      if (as === 'list') {
        unansweredList = { ref, op: joinLists(unansweredList?.op ?? null, op) };
        return { ...msg, ref };
      }
      const tabId = tabOf(op);
      if (tabId === null) return msg;
      const rev = Math.max(
        unanswered.get(tabId)?.rev ?? 0,
        typeof op.rev === 'number' ? op.rev : 0,
      );
      unanswered.set(tabId, { ref, rev });
      // Not one that says so itself: it may be of a save from before the dot.
      if (op.kind === 'tab-saved' && op.refetch !== true && sendAgain.delete(tabId))
        return { ...msg, ref, op: { ...op, refetch: true } };
      return { ...msg, ref };
    },
    answered: (ref) => {
      if (typeof ref !== 'number') return;
      // The room had sent everything it had before ours by then.
      if (!waiting) mark = copyMark();
      if (unansweredList?.ref === ref) unansweredList = null;
      for (const [tabId, sent] of unanswered) if (sent.ref === ref) unanswered.delete(tabId);
    },
    dropped: () => {
      for (const [tabId, { rev }] of unanswered) savedTab(tabId, rev);
      unanswered.clear();
      if (unansweredList) list = list ? joinLists(unansweredList.op, list) : unansweredList.op;
      unansweredList = null;
    },
    opened: (reconnect) => {
      const held = once;
      once = [];
      for (const msg of held) {
        const tabId = tabOf(opOf(msg)!);
        if (tabId !== null && savedTabs.has(tabId)) sendAgain.add(tabId);
      }
      const reads = [...savedTabs].map(([tabId, rev]): Frame => {
        const op: TabSavedOp = {
          kind: 'tab-saved',
          tabId,
          rev,
          digest: ZERO_DIGEST,
          refetch: true,
        };
        return { kind: 'op', op };
      });
      savedTabs.clear();
      waiting = reconnect;
      if (reads.length > 0)
        debugLog('[room] saved while away: told to read again', { tabs: reads.length });
      if (reconnect || !list) return [...held, ...reads];
      const op = list;
      list = null;
      return [...held, ...reads, { kind: 'op', op }];
    },
    heard: (op) => {
      if (!waiting) mark = copyMark();
      const heard = op as unknown as Op | null;
      // A tab somebody deleted may come back (their Undo), its revisions starting again.
      if (heard && heldAs(heard.kind) === 'list')
        for (const id of goneBy(heard, tabsCopiedSince(itemId, 0))) forgetTabCopy(itemId, id);
      const tabId = heard && tabOf(heard);
      if (!heard || tabId === null) return op;
      if (isOlder(heard, tabId)) return null;
      if (heard.kind !== 'tab-saved' || !readAgain.delete(tabId)) return op;
      return { ...op, refetch: true };
    },
    catchUp: (frame, handlers, apply, send) => {
      waiting = false;
      const later = (read: void | Promise<void>) =>
        void Promise.resolve(read)
          .catch(() => {})
          .then(() => sendList(handlers, send));
      if (frame.resync) {
        mark = copyMark();
        later(handlers.onResync?.());
        return;
      }
      const copied = handlers.onReadAgain ? tabsCopiedSince(itemId, mark) : new Set<string>();
      const about = (o: { op: unknown }, as: HeldAs) => {
        const op = o.op as Op | null;
        const tabId = op && tabOf(op);
        return tabId && copied.has(tabId) && heldAs(op.kind) === as ? tabId : null;
      };
      // An op that names its save's revision is told by that (`heard`); one from an older editor by the copy's time alone.
      const names = (o: { op: unknown }) => typeof (o.op as Op).savedRev === 'number';
      const older = new Set(frame.ops.flatMap((o) => (names(o) ? [] : (about(o, 'save') ?? []))));
      // Before the rest is applied: it is the read of someone who was away, and keeps what arrives during it.
      const read = older.size > 0 || list ? handlers.onReadAgain?.() : undefined;
      duringRoomCatchUp(() => {
        for (const o of frame.ops) {
          const tab = about(o, 'save');
          if (tab && older.has(tab) && !names(o)) continue;
          const tabId = about(o, 'once');
          if (tabId && older.has(tabId)) readAgain.add(tabId);
          apply(o.from, o.op, o.seq);
        }
      });
      mark = copyMark();
      later(read);
    },
    clear: () => {
      once = [];
      savedTabs.clear();
      list = null;
      unanswered.clear();
      unansweredList = null;
    },
  };
}
