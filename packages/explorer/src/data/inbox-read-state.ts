'use client';

// The Inbox's read and unread (liveworkspace/docs/specs/004-index/inbox-reading.md "Read and unread"): what the index
// answers with the list (`read`: the person's Mark All Read and their rows read since, by key), with this page's own
// marks laid over it at once, so a row reads as read the moment it is opened and the badge drops with it. A mark is
// sent to the index (`PUT /inbox/read`), which keeps it for every app and device; it stays laid over until a read of
// the list that started after it was kept, and that read's answer is then the truth (another app's marks with it).
//
// A person the index keeps no read state for (a guest: the answer has no `read`) still has this page's marks, for
// this visit alone.
//
// Done and Snooze (inbox-reading.md "Done and Snooze, kept by the index") ride the same way: a row done at its time, or
// snoozed until a time, is laid over the index's `done` and `snoozed` at once, and undone or unsnoozed (Undo) as
// quickly. Mark All Read keeps them.

import { useCallback, useMemo, useRef, useState } from 'react';
import type { InboxReadState, IndexClient } from '@liveworkspace/index-client';
import { INBOX_READ_BATCH_MAX } from '@liveworkspace/index-client';

/** One change sent to the index (`PUT /inbox/read`). */
type Change = Parameters<IndexClient['markInbox']>[0];

/** This page's marks: rows read (their time) or marked unread (0) by key, and a Mark All Read's time; rows done (their
 *  time) and snoozed (until when) by key, null for one undone or unsnoozed here. */
type Marks = {
  at: ReadonlyMap<string, number>;
  before: number | null;
  done?: ReadonlyMap<string, number | null>;
  snoozed?: ReadonlyMap<string, number | null>;
};

const NO_MARKS: Marks = { at: new Map(), before: null };
const EMPTY: InboxReadState = { before: 0, at: {} };

// A record with this page's marks over it: a number sets, null takes away. Absent when it ends empty.
function overlay(
  base: Readonly<Record<string, number>> | undefined,
  marks: ReadonlyMap<string, number | null> | undefined,
): Record<string, number> | undefined {
  if (!marks || marks.size === 0) return base ? { ...base } : undefined;
  const out: Record<string, number> = { ...base };
  for (const [key, value] of marks) {
    if (value === null) delete out[key];
    else out[key] = value;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** The index's read state with this page's marks over it. A Mark All Read here sets aside every row the index had
 *  read or marked unread before it. */
export function withMarks(
  read: InboxReadState | undefined,
  marks: Marks,
): InboxReadState | undefined {
  if (marks.at.size === 0 && marks.before === null && !marks.done?.size && !marks.snoozed?.size)
    return read;
  const base = read ?? EMPTY;
  const before = Math.max(base.before, marks.before ?? 0);
  const at: Record<string, number> = marks.before === null ? { ...base.at } : {};
  for (const [key, value] of marks.at) at[key] = value;
  const done = overlay(base.done, marks.done);
  const snoozed = overlay(base.snoozed, marks.snoozed);
  return { before, at, ...(done ? { done } : {}), ...(snoozed ? { snoozed } : {}) };
}

export type InboxReadMarks = {
  /** The rows read, each at its time now. */
  markRead: (rows: readonly { key: string; at: number }[]) => void;
  /** One row back to unread, whatever its time. */
  markUnread: (key: string) => void;
  /** Every row read, as of now. */
  markAllRead: () => void;
  /** Rows done, each at its time: they leave the Inbox until they change. */
  markDone: (rows: readonly { key: string; at: number }[]) => void;
  /** Rows no longer done (Undo). */
  markUndone: (keys: readonly string[]) => void;
  /** Rows snoozed until a time: they leave the Inbox until then. */
  markSnoozed: (rows: readonly { key: string; until: number }[]) => void;
  /** Rows no longer snoozed (Undo). */
  markUnsnoozed: (keys: readonly string[]) => void;
};

// A mark map with these keys set to a value (null: taken away here).
function setEach(
  map: ReadonlyMap<string, number | null> | undefined,
  entries: readonly (readonly [string, number | null])[],
): ReadonlyMap<string, number | null> {
  const next = new Map(map);
  for (const [key, value] of entries) next.set(key, value);
  return next;
}

/**
 * `keeps`: the index keeps read state for this person (its answer had `read`), so marks are sent; else they are this
 * page's alone. `readStarted`: when the read whose answer is on screen started, so marks it already holds are let go.
 */
export function useInboxReadMarks(
  client: IndexClient,
  read: InboxReadState | undefined,
  keeps: boolean,
  readStarted: number,
): { read: InboxReadState | undefined } & InboxReadMarks {
  const [marks, setMarks] = useState<Marks>(NO_MARKS);
  // Marks by when they were made, and when the last of them was kept (or failed): a read that started after every
  // mark was kept holds them all. `held`: a send failed, so its change waits for the next one and its marks stay.
  const [sent, setSent] = useState({ made: 0, settled: 0, inFlight: 0, held: false });
  const [heldFrom, setHeldFrom] = useState(0);
  // The changes whose send failed, oldest first: sent again, in order, ahead of the next change.
  const failed = useRef<Change[]>([]);
  // Each send waits for the one before it: the index keeps the last change it is given (an Undo deletes the row a
  // Done set; a read gives way to nothing older but overrides a held unread), so they must land in the order made.
  // `pending`: sends queued or on their way; with none, the next starts at once.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef(0);
  // A newer read than every kept mark: its answer is the truth, and this page's marks go. A guest's marks are kept by
  // nobody else, so they stay.
  if (
    keeps &&
    sent.inFlight === 0 &&
    !sent.held &&
    sent.made > 0 &&
    readStarted > sent.settled &&
    heldFrom !== readStarted
  ) {
    setHeldFrom(readStarted);
    setMarks(NO_MARKS);
  }

  const send = useCallback(
    (change: Change) => {
      const made = Date.now();
      setSent((was) => ({ ...was, made, inFlight: was.inFlight + (keeps ? 1 : 0) }));
      if (!keeps) return;
      const run = async () => {
        const changes = [...failed.current, change];
        failed.current = [];
        for (let i = 0; i < changes.length; i++) {
          try {
            await client.markInbox(changes[i]!);
          } catch (e: unknown) {
            console.warn('[explorer] inbox-read-failed', e);
            // Kept, in order, for the next change, which is sent after this one settles.
            failed.current = changes.slice(i);
            break;
          }
        }
        const settled = Date.now();
        const held = failed.current.length > 0;
        setSent((was) => ({ ...was, settled, held, inFlight: was.inFlight - 1 }));
        pending.current -= 1;
      };
      const idle = pending.current === 0;
      pending.current += 1;
      queue.current = idle ? run() : queue.current.then(run);
    },
    [client, keeps],
  );

  const markRead = useCallback(
    (rows: readonly { key: string; at: number }[]) => {
      if (rows.length === 0) return;
      setMarks((m) => {
        const at = new Map(m.at);
        for (const r of rows) at.set(r.key, Math.max(r.at, at.get(r.key) ?? 0));
        return { ...m, at };
      });
      for (let i = 0; i < rows.length; i += INBOX_READ_BATCH_MAX) {
        send({
          read: rows.slice(i, i + INBOX_READ_BATCH_MAX).map((r) => ({ key: r.key, at: r.at })),
        });
      }
    },
    [send],
  );
  const markUnread = useCallback(
    (key: string) => {
      setMarks((m) => ({ ...m, at: new Map(m.at).set(key, 0) }));
      send({ unread: [key] });
    },
    [send],
  );
  const markAllRead = useCallback(() => {
    // Done and Snooze stay as they are.
    setMarks((m) => ({ ...m, at: new Map(), before: Date.now() }));
    send({ all: true });
  }, [send]);
  const markDone = useCallback(
    (rows: readonly { key: string; at: number }[]) => {
      if (rows.length === 0) return;
      setMarks((m) => ({
        ...m,
        done: setEach(
          m.done,
          rows.map((r) => [r.key, r.at] as const),
        ),
      }));
      for (let i = 0; i < rows.length; i += INBOX_READ_BATCH_MAX) {
        send({
          done: rows.slice(i, i + INBOX_READ_BATCH_MAX).map((r) => ({ key: r.key, at: r.at })),
        });
      }
    },
    [send],
  );
  const markUndone = useCallback(
    (keys: readonly string[]) => {
      if (keys.length === 0) return;
      setMarks((m) => ({
        ...m,
        done: setEach(
          m.done,
          keys.map((k) => [k, null] as const),
        ),
      }));
      send({ undone: keys.slice(0, INBOX_READ_BATCH_MAX) });
    },
    [send],
  );
  const markSnoozed = useCallback(
    (rows: readonly { key: string; until: number }[]) => {
      if (rows.length === 0) return;
      setMarks((m) => ({
        ...m,
        snoozed: setEach(
          m.snoozed,
          rows.map((r) => [r.key, r.until] as const),
        ),
      }));
      for (let i = 0; i < rows.length; i += INBOX_READ_BATCH_MAX) {
        send({
          snooze: rows
            .slice(i, i + INBOX_READ_BATCH_MAX)
            .map((r) => ({ key: r.key, until: r.until })),
        });
      }
    },
    [send],
  );
  const markUnsnoozed = useCallback(
    (keys: readonly string[]) => {
      if (keys.length === 0) return;
      setMarks((m) => ({
        ...m,
        snoozed: setEach(
          m.snoozed,
          keys.map((k) => [k, null] as const),
        ),
      }));
      send({ unsnooze: keys.slice(0, INBOX_READ_BATCH_MAX) });
    },
    [send],
  );

  const merged = useMemo(() => withMarks(read, marks), [read, marks]);
  return {
    read: merged,
    markRead,
    markUnread,
    markAllRead,
    markDone,
    markUndone,
    markSnoozed,
    markUnsnoozed,
  };
}
