import type {
  AppEvent,
  CollabPush,
  IndexAppClient,
  ItemSummary,
} from '@liveworkspace/index-client';
import type { Bound, ItemNoun, SqliteD1, TestElement } from './bindings';

// What the outbox's tests run over: an item's store on node:sqlite, and an index that notes what it is pushed.

export const T0 = 1_700_000_000_000;

/** An index that keeps each push it is sent, and fails the kinds `fail` names. */
export function fakeIndex(fail: (kind: string) => Error | null = () => null) {
  const collab: { tab: string; push: CollabPush }[] = [];
  const summaries: { summary: ItemSummary; savedAt: number | undefined }[] = [];
  const events: AppEvent[][] = [];
  const client = {
    pushEvents: async (_id: string, batch: AppEvent[]) => {
      const err = fail('events');
      if (err) throw err;
      events.push(batch);
    },
    pushCollab: async (_id: string, tab: string, push: CollabPush) => {
      const err = fail('collab');
      if (err) throw err;
      collab.push({ tab, push });
    },
    pushSummary: async (_id: string, summary: ItemSummary, savedAt?: number) => {
      const err = fail('summary');
      if (err) throw err;
      summaries.push({ summary, savedAt });
    },
  } as unknown as IndexAppClient;
  return { client, collab, summaries, events };
}

/** The item `P` in a store, elements to put on its tabs, and what its outbox holds. */
export function outboxKit<Store extends SqliteD1>(
  f: ItemNoun & {
    sqliteD1: Bound<[base?: object], Store>;
    /** A shape the product draws. */
    shape: string;
  },
) {
  const store = f.store ?? f.item;

  const box = (id: string, extra: Record<string, unknown> = {}): TestElement => ({
    id,
    type: 'shape',
    shape: f.shape,
    x: 0,
    y: 0,
    width: 10,
    height: 10,
    label: id,
    ...extra,
  });
  const actionOn = (id: string): TestElement =>
    box(id, {
      action: {
        id: `act-${id}`,
        name: 'Do it',
        description: '',
        assignee: { userId: 'owner', name: 'Owner' },
        teamId: null,
        assignerId: 'owner',
        assignerName: 'Owner',
        status: 'open',
        createdAt: T0,
        updatedAt: T0,
      },
    });

  /** Puts an item in the store, as its create writes it. */
  const start = (db: SqliteD1, id: string, owner: string) =>
    db.sql
      .prepare(
        `INSERT INTO test_${store}s (id, owner_id, name, saved_at, created_at) VALUES (?, ?, ?, ?, ?)`,
      )
      .run(id, owner, id, T0, T0);
  /** A store holding the item `P`. */
  function started(): Store {
    const db = f.sqliteD1();
    start(db, 'P', 'owner');
    return db;
  }
  const rows = (db: SqliteD1, query: string) => db.sql.prepare(query).all();
  const keys = (db: SqliteD1) =>
    rows(db, `SELECT kind || ':' || key AS k FROM outbox WHERE ${store}_id = 'P' ORDER BY id`).map(
      (r) => String(r.k),
    );

  return { box, actionOn, start, started, rows, keys };
}
