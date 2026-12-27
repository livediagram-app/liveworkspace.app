import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHANGESET_MERGE_WINDOW_MS } from '@livehuddle/api-schema';
import { elementFingerprint, type Element, type ElementOp } from '@livehuddle/document';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import type { Env } from '../types';
import type { ChangesetRecord } from '../db/changesets';
import type { ItemGrant } from '../index-service';
import { makeTestRouteContext } from './test-route-context';
import { handleDocuments } from './documents';

// The editor's whole-tab save (docs/specs/024-agents/blueprints/agent-changesets.md "The tab PUT"):
// refused to tokens, merged with the changesets the saver had not seen, written at the revision it
// read.

const OWNER = 'user_owner';
const box = (id: string, label = id): Element => ({
  id,
  type: 'shape',
  shape: 'signpost',
  x: 0,
  y: 0,
  width: 10,
  height: 10,
  label,
});

function call(
  db: SqliteD1,
  method: string,
  path: string,
  opts: { body?: unknown; headers?: Record<string, string>; token?: boolean } = {},
) {
  return handleDocuments(
    makeTestRouteContext(method, path, {
      env: db.env,
      owner: OWNER,
      accountUserId: opts.token ? null : OWNER,
      verifiedUserId: OWNER,
      body: opts.body,
      headers: opts.headers,
      token: opts.token ? { id: 'tok_1' } : null,
    }),
  );
}

async function documentWith(elements: Element[], env: Partial<Env> = {}): Promise<SqliteD1> {
  const db = sqliteD1(env);
  const res = await call(db, 'POST', '/api/documents', {
    body: { id: 'D', name: 'Board', tabs: [{ id: 't1', name: 'Board', elements }] },
  });
  expect(res.status).toBe(201);
  return db;
}

const stored = (db: SqliteD1) =>
  (
    JSON.parse(db.sql.prepare("SELECT data FROM tabs WHERE id = 't1'").get()!.data as string) as {
      elements: Element[];
    }
  ).elements;
const revOf = (db: SqliteD1) => db.sql.prepare("SELECT rev FROM tabs WHERE id = 't1'").get()!.rev;

// A changeset recorded as the pipeline records it: the tab advanced to `rev` with `n` added.
// Straight through SQLite, so a test may run it from inside an intercepted D1 batch.
function recordAdd(db: SqliteD1, n: Element, createdAt = Date.now()): number {
  const rev = Number(revOf(db)) + 1;
  const elements = [...stored(db), n];
  db.sql
    .prepare("UPDATE tabs SET data = ?, rev = ? WHERE id = 't1'")
    .run(JSON.stringify({ elements }), rev);
  const record: ChangesetRecord = {
    id: `cs_${String(rev).padStart(10, '0')}`,
    documentId: 'D',
    tabId: 't1',
    rev,
    baseRev: null,
    authorId: OWNER,
    authorName: 'Webber',
    authorColor: '#0ea5e9',
    tokenId: 'tok_1',
    summary: null,
    fingerprints: { before: {}, after: { [n.id]: elementFingerprint(n) } },
    counts: { added: 1, changed: 0, removed: 0 },
    createdTab: false,
    revertOf: null,
    createdAt,
  };
  const ops: ElementOp[] = [{ kind: 'add', element: n, at: elements.length - 1 }];
  db.sql
    .prepare(
      `INSERT INTO agent_changesets (id, document_id, tab_id, rev, author_id, author_name,
         author_color, token_id, fingerprints, added, changed, removed, created_at)
       VALUES (?, 'D', 't1', ?, ?, 'Webber', '#0ea5e9', 'tok_1', ?, 1, 0, 0, ?)`,
    )
    .run(record.id, rev, OWNER, JSON.stringify(record.fingerprints), createdAt);
  db.sql
    .prepare("INSERT INTO agent_changeset_parts (changeset_id, part, data) VALUES (?, 'ops', ?)")
    .run(record.id, JSON.stringify(ops));
  return rev;
}

const save = (
  db: SqliteD1,
  elements: Element[],
  headers: Record<string, string> = {},
  extra = {},
) =>
  call(db, 'PUT', '/api/documents/D/tabs/t1', {
    body: { id: 't1', name: 'Board', elements, ...extra },
    headers,
  });

afterEach(() => vi.restoreAllMocks());

describe('the tab PUT', () => {
  // A malformed element is refused by the schema gate like any other, never thrown on by the migrations that run
  // before it: a step chip's label a number, not text, threw in settleChips and answered 500.
  it('refuses a malformed chip as an invalid tab, not a server error', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const db = await documentWith([box('a')]);
    const step = { ...box('s'), shape: 'step', label: 5 } as unknown as Element;
    const res = await save(db, [box('a'), step]);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'bad_request', message: 'invalid tab' });
    expect(stored(db).map((e) => e.id)).toEqual(['a']);
  });

  it('refuses an API token with use_changesets, naming the route, before reading anything', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await documentWith([box('a')]);
    const res = await call(db, 'PUT', '/api/documents/D/tabs/t1', {
      body: { id: 't1', name: 'Board', elements: [] },
      token: true,
    });
    expect(res.status).toBe(405);
    expect(await res.json()).toEqual({
      error: 'use_changesets',
      message:
        'Agents and scripts write tabs with changesets: POST /api/documents/D/tabs/t1/changesets',
    });
    expect(stored(db).map((e) => e.id)).toEqual(['a']);
    expect(info).toHaveBeenCalledWith('[changeset] whole-tab-refused', {
      documentId: 'D',
      tabId: 't1',
      tokenId: 'tok_1',
    });
  });

  it('answers the new revision and strips record fields from the body', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await documentWith([box('a')]);
    const res = await save(
      db,
      [box('a', 'b')],
      {},
      { rev: 99, documentId: 'X', orderIndex: 7, updatedAt: 1 },
    );
    expect(res.status).toBe(200);
    const { tab } = await res.json<{
      tab: { rev: number; documentId: string; orderIndex: number };
    }>();
    expect(tab).toMatchObject({ rev: 2, documentId: 'D', orderIndex: 0 });
    const data: unknown = JSON.parse(
      db.sql.prepare("SELECT data FROM tabs WHERE id = 't1'").get()!.data as string,
    );
    expect(data).not.toHaveProperty('rev');
    expect(data).not.toHaveProperty('documentId');
  });

  // livehuddle has no comments (docs/specs/002-project-scope/not-in-livehuddle.md "Nothing is sent about them"): a
  // save that carries a new comment (an older editor, a crafted body) stores it and tells nobody.
  it('stores a comment a save carries, stamped with its writer', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await documentWith([box('a')]);
    const comment = { id: 'c1', text: 'hi @x', createdAt: 1, authorName: 'A', authorColor: '#000' };
    const res = await handleDocuments(
      makeTestRouteContext('PUT', '/api/documents/D/tabs/t1', {
        env: db.env,
        owner: OWNER,
        accountUserId: OWNER,
        verifiedUserId: OWNER,
        body: {
          id: 't1',
          name: 'Board',
          elements: [
            { ...box('a'), commentThread: { resolved: false, comments: [comment] } } as Element,
          ],
        },
        waitUntil: () => {},
      }),
    );
    expect(res.status).toBe(200);
    const stored = JSON.parse(
      db.sql.prepare("SELECT data FROM tabs WHERE id = 't1'").get()!.data as string,
    ) as {
      elements: { commentThread: { comments: unknown[] } }[];
    };
    expect(stored.elements[0]!.commentThread.comments).toEqual([{ ...comment, authorId: OWNER }]);
  });

  it('merges a changeset the saver had not seen, and logs it', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await documentWith([box('a')]);
    const seen = revOf(db);
    recordAdd(db, box('n'));
    const res = await save(db, [box('a', 'edited')], { 'X-Changeset-Seen': String(seen) });
    expect(res.status).toBe(200);
    expect(stored(db).map((e) => [e.id, (e as { label?: string }).label])).toEqual([
      ['a', 'edited'],
      ['n', 'n'],
    ]);
    expect(info).toHaveBeenCalledWith(
      '[changeset] merged-on-save',
      expect.objectContaining({ documentId: 'D', tabId: 't1', elements: 1 }),
    );
  });

  it('merges nothing the saver has already seen', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await documentWith([box('a')]);
    const rev = recordAdd(db, box('n'));
    await save(db, [box('a')], { 'X-Changeset-Seen': String(rev) });
    expect(stored(db).map((e) => e.id)).toEqual(['a']);
  });

  it('without the header (an older editor), merges the last 10 minutes only', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await documentWith([box('a')]);
    recordAdd(db, box('old'), Date.now() - CHANGESET_MERGE_WINDOW_MS - 1000);
    recordAdd(db, box('recent'));
    await save(db, [box('a')]);
    expect(stored(db).map((e) => e.id)).toEqual(['a', 'recent']);
  });

  it('reads an unparsable header as absent, and logs it', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const db = await documentWith([box('a')]);
    recordAdd(db, box('recent'));
    await save(db, [box('a')], { 'X-Changeset-Seen': 'soon' });
    expect(stored(db).map((e) => e.id)).toEqual(['a', 'recent']);
    expect(warn).toHaveBeenCalledWith(
      '[changeset] seen-invalid',
      expect.objectContaining({ length: 4 }),
    );
  });

  it('repeats a lost race once, merging what won, then answers tab_busy', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const db = await documentWith([box('a')]);
    const seen = String(revOf(db));
    // A changeset lands between the save's read and its write, once.
    const batch = db.env.DOCUMENT_DB.batch.bind(db.env.DOCUMENT_DB);
    let interleave = 1;
    db.env.DOCUMENT_DB.batch = async (statements: D1PreparedStatement[]) => {
      // Only a tab write meets the race: the document's reads (its outline, the outbox drain) batch too.
      const writesTab = statements.some((st) =>
        /INSERT INTO tabs\b/.test((st as unknown as { query: string }).query),
      );
      if (writesTab && interleave > 0) {
        interleave -= 1;
        recordAdd(db, box(`raced${interleave}`));
      }
      return batch(statements);
    };
    expect((await save(db, [box('a', 'mine')], { 'X-Changeset-Seen': seen })).status).toBe(200);
    expect(stored(db).map((e) => e.id)).toEqual(['a', 'raced0']);

    interleave = 5;
    expect((await save(db, [box('a')], { 'X-Changeset-Seen': seen })).status).toBe(409);
  });
});

describe('the tab read', () => {
  it('carries the revision in the body and as a weak ETag', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await documentWith([box('a')]);
    await save(db, [box('a', 'b')]);
    const res = await call(db, 'GET', '/api/documents/D/tabs/t1');
    expect(res.headers.get('ETag')).toBe('W/"2"');
    expect((await res.json<{ tab: { rev: number } }>()).tab.rev).toBe(2);
  });
});

// Each document stores its own tabs (its Durable Object), so a tab id is the document's own: a save makes a new tab or
// revises one of this document's.
describe('a tab id', () => {
  it('still saves a brand new tab, and the owner keeps saving their own', async () => {
    const db = await documentWith([box('a')]);
    const fresh = await call(db, 'PUT', '/api/documents/D/tabs/t2', {
      body: { id: 't2', name: 'Second', elements: [box('b')] },
    });
    expect(fresh.status).toBeLessThan(300);
    const again = await call(db, 'PUT', '/api/documents/D/tabs/t1', {
      body: { id: 't1', name: 'Board', elements: [box('a', 'Edited')] },
    });
    expect(again.status).toBeLessThan(300);
  });
});

// docs/specs/013-workspace/tab-scoped-share-links.md "A tab's name is structure": a tab-scoped editor's
// whole-tab save keeps the stored name, whatever name it carries.
describe('a tab-scoped whole-tab save', () => {
  it('saves the content and keeps the stored name', async () => {
    const db = await documentWith([]);
    const scoped: ItemGrant = {
      item: 'D',
      level: 'edit',
      tab: 't1',
      sub: 'link:abc',
      team: null,
      exp: 2_000_000_000,
      shareCode: 'abc',
      token: 'g',
    };
    const res = await handleDocuments(
      makeTestRouteContext('PUT', '/api/documents/D/tabs/t1', {
        env: db.env,
        owner: 'guest_v',
        body: { id: 't1', name: 'Renamed', elements: [box('a')] },
        grant: scoped,
      }),
    );
    expect(res.status).toBe(200);
    expect((await res.json<{ tab: { name: string } }>()).tab.name).toBe('Board');
    expect(db.sql.prepare("SELECT name FROM tabs WHERE id = 't1'").get()).toEqual({
      name: 'Board',
    });
    expect(stored(db).map((e) => e.id)).toEqual(['a']);
  });

  // docs/specs/013-workspace/tab-scoped-share-links.md "The tab must still belong to the canvas": an editor left
  // open on a tab the owner deleted never brings it back with its next autosave.
  it('answers 404 when its tab was deleted, and never recreates it', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await documentWith([box('a')]);
    db.sql.prepare("DELETE FROM tabs WHERE id = 't1'").run();
    const res = await handleDocuments(
      makeTestRouteContext('PUT', '/api/documents/D/tabs/t1', {
        env: db.env,
        owner: 'guest_v',
        body: { id: 't1', name: 'Back again', elements: [box('a')] },
        grant: {
          item: 'D',
          level: 'edit',
          tab: 't1',
          sub: 'link:abc',
          team: null,
          exp: 2_000_000_000,
          shareCode: 'abc',
          token: 'g',
        },
      }),
    );
    expect(res.status).toBe(404);
    expect(db.sql.prepare("SELECT id FROM tabs WHERE id = 't1'").get()).toBeUndefined();
  });
});

// docs/specs/009-elements/images.md "A tab-scoped writer places only its own pictures": an image id only another
// tab places, written into a scoped save, is dropped, so the tab never references it and the byte read never
// serves it to the link. Its tab's own images and the writer's own uploads stay.
describe("a tab-scoped save's images", () => {
  it('drops an image id its tab did not place and the writer did not upload', async () => {
    const MINE = 'a1b2c3d4-0000-4000-8000-00000000000a';
    const THEIRS = 'a1b2c3d4-0000-4000-8000-00000000000b';
    const ON_TAB = 'a1b2c3d4-0000-4000-8000-00000000000c';
    const image = (id: string, imageId: string) =>
      ({ id, type: 'image', x: 0, y: 0, width: 10, height: 10, imageId }) as unknown as Element;
    const db = await documentWith([image('k', ON_TAB)]);
    db.sql
      .prepare('INSERT INTO image_owners (image_id, owner_id) VALUES (?, ?), (?, ?), (?, ?)')
      .run(MINE, 'user_v', THEIRS, OWNER, ON_TAB, OWNER);
    const res = await handleDocuments(
      makeTestRouteContext('PUT', '/api/documents/D/tabs/t1', {
        env: db.env,
        owner: 'user_v',
        accountUserId: 'user_v',
        verifiedUserId: 'user_v',
        body: {
          id: 't1',
          name: 'Board',
          elements: [image('k', ON_TAB), image('m', MINE), image('x', THEIRS)],
        },
        grant: {
          item: 'D',
          level: 'edit',
          tab: 't1',
          sub: 'user_v',
          team: null,
          exp: 2_000_000_000,
          shareCode: 'abc',
          token: 'g',
        },
      }),
    );
    expect(res.status).toBe(200);
    expect(stored(db).map((e) => e.id)).toEqual(['k', 'm']);
    const refs = db.sql
      .prepare("SELECT image_id FROM image_refs WHERE tab_id = 't1' ORDER BY image_id")
      .all()
      .map((r) => r.image_id);
    expect(refs).toEqual([MINE, ON_TAB]);
    // The owner's own save places any image.
    const own = await call(db, 'PUT', '/api/documents/D/tabs/t1', {
      body: { id: 't1', name: 'Board', elements: [image('k', ON_TAB), image('x', THEIRS)] },
    });
    expect(own.status).toBe(200);
    expect(stored(db).map((e) => e.id)).toEqual(['k', 'x']);
  });
});

// docs/specs/006-document/delta-saves.md "A save over a newer copy".
describe('a save that names the copy it was made over', () => {
  it('is refused once someone else has saved since, and nothing is written', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await documentWith([box('a')]);
    const read = String(revOf(db));
    expect((await save(db, [box('a'), box('theirs')])).status).toBe(200);
    const res = await save(db, [box('mine')], { 'X-Tab-Base-Rev': read });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: 'stale_base' });
    expect(stored(db).map((e) => e.id)).toEqual(['a', 'theirs']);
  });

  it('is stored over the copy it names, and with no or an unreadable revision as before', async () => {
    const db = await documentWith([box('a')]);
    const now = { 'X-Tab-Base-Rev': String(revOf(db)) };
    expect((await save(db, [box('b')], now)).status).toBe(200);
    expect((await save(db, [box('c')], { 'X-Tab-Base-Rev': 'x' })).status).toBe(200);
    expect((await save(db, [box('d')])).status).toBe(200);
    expect(stored(db).map((e) => e.id)).toEqual(['d']);
  });
});
