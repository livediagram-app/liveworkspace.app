// What the picture moves' tests share: a real database and bucket, and stand-ins for the index's and accounts' doors.
// Not a `.test.ts` file, so vitest doesn't collect it.

import type { Env } from '../env';
import { testDb, type TestDb } from '../test-sqlite-d1';

const INDEX_KEY = 'index-media-key';
const ACCOUNTS_KEY = 'accounts-media-key';

type Item = { team: string | null; owner: string };
type LoggedMove = {
  at: number;
  id: string;
  app: string;
  item: string;
  from: { team: string | null; owner: string | null };
};

export type World = TestDb & {
  items: Map<string, Item>;
  moves: LoggedMove[];
  members: Set<string>;
  down: { index: boolean; accounts: boolean };
  calls: { teams: number; moves: number; members: number };
  /** Puts a file in a space without the log knowing. */
  file(item: string, team: string | null, owner?: string): void;
  /** Moves a file, as the index does it: the place now, and the move in its list. */
  move(item: string, team: string | null, owner?: string): void;
  /** A picture with its bytes, placed by these documents (`doc`, or `[app, document]`). */
  picture(owner: string, places: (string | [string, string])[], sha?: string): string;
  owner(id: string): string | undefined;
  /** What a document holds, by the service's references. */
  holds(document: string): string[];
  gallery(owner: string): string[];
};

let seq = 0;

export function world(): World {
  const down = { index: false, accounts: false };
  const calls = { teams: 0, moves: 0, members: 0 };
  const items = new Map<string, Item>();
  const members = new Set<string>();
  const moves: LoggedMove[] = [];

  const keyed = (init: RequestInit, key: string): Record<string, unknown> => {
    if (new Headers(init.headers).get('authorization') !== `Bearer ${key}`)
      throw new Error('wrong key');
    return JSON.parse(String(init.body)) as Record<string, unknown>;
  };
  const index = {
    fetch: async (url: string, init: RequestInit) => {
      const body = keyed(init, INDEX_KEY);
      if (down.index) return new Response('{}', { status: 503 });
      if (url === 'https://index/api/index/internal/item-moves') {
        calls.moves += 1;
        const after = body.after as { at: number; id: string };
        const page = moves
          .filter((m) => m.at > after.at || (m.at === after.at && m.id > after.id))
          .slice(0, 100);
        const last = page.at(-1);
        return Response.json({
          moves: page,
          next: last ? { at: last.at, id: last.id } : after,
          more: page.length === 100,
        });
      }
      if (url !== 'https://index/api/index/internal/item-teams') throw new Error(url);
      calls.teams += 1;
      const asked = body.items as { app: string; id: string }[];
      // As the index does: too many, or one id it could never hold, refuses the whole call.
      if (asked.length > 100 || asked.some((i) => !/^[A-Za-z0-9_-]{1,128}$/.test(i.id)))
        return Response.json({ error: 'invalid_body' }, { status: 400 });
      return Response.json({
        items: asked.flatMap((i) => {
          const held = items.get(i.id);
          return held ? [{ ...i, ...held }] : [];
        }),
      });
    },
  } as unknown as Fetcher;
  const accounts = {
    fetch: async (_url: string, init: RequestInit) => {
      const { pairs } = keyed(init, ACCOUNTS_KEY) as unknown as {
        pairs: { team: string; person: string }[];
      };
      calls.members += 1;
      if (down.accounts) throw new TypeError('fetch failed');
      return Response.json({ members: pairs.filter((p) => members.has(`${p.team}/${p.person}`)) });
    },
  } as unknown as Fetcher;

  const db = testDb({
    INDEX: index,
    ACCOUNTS: accounts,
    INDEX_KEY_MEDIA: INDEX_KEY,
    ACCOUNTS_KEY_MEDIA: ACCOUNTS_KEY,
  } as Partial<Env>);

  const self: World = {
    ...db,
    items,
    moves,
    members,
    down,
    calls,
    file: (item, team, owner = 'user_a') => void items.set(item, { team, owner }),
    move(item, team, owner = 'user_a') {
      const was = items.get(item)!;
      seq += 1;
      moves.push({
        at: Date.now(),
        id: `ev_${String(seq).padStart(6, '0')}`,
        app: 'livediagram',
        item,
        from: { team: was.team, owner: was.owner },
      });
      items.set(item, { team, owner });
    },
    picture(owner, places, sha) {
      seq += 1;
      const id = `img_${String(seq).padStart(6, '0')}`;
      db.sql
        .prepare(
          `INSERT INTO images (id, owner, app, content_type, byte_size, width, height, sha256, created_at)
           VALUES (?, ?, 'livediagram.app', 'image/png', 10, 1, 1, ?, ?)`,
        )
        .run(id, owner, sha ?? `sha_${seq}`, Date.now() - 1_000);
      db.objects.set(id, { bytes: new TextEncoder().encode(id) });
      for (const place of places) {
        const [app, document] = typeof place === 'string' ? ['livediagram.app', place] : place;
        db.sql
          .prepare('INSERT INTO refs (app, document, image_id) VALUES (?, ?, ?)')
          .run(app, document, id);
      }
      return id;
    },
    owner: (id) =>
      (
        db.sql.prepare('SELECT owner FROM images WHERE id = ?').get(id) as
          { owner: string } | undefined
      )?.owner,
    holds: (document) =>
      (
        db.sql
          .prepare('SELECT image_id AS id FROM refs WHERE document = ? ORDER BY image_id')
          .all(document) as { id: string }[]
      ).map((r) => r.id),
    gallery: (owner) =>
      (
        db.sql.prepare('SELECT id FROM images WHERE owner = ? ORDER BY id').all(owner) as {
          id: string;
        }[]
      ).map((r) => r.id),
  };
  return self;
}
