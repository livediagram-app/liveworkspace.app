import { describeCommentRoutes } from '@liveworkspace/api-core/testing/comment-routes-suite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Comment, Element } from '@livehuddle/document';
import { accountsServiceFor } from '../test-accounts-service';
import { sqliteD1, testShareLink, type SqliteD1 } from '../test-sqlite-d1';
import * as db from '../db';
import { makeTestRouteContext } from './test-route-context';
import { handleDocuments } from './documents';

// The comment endpoints (docs/specs/024-agents/agent-presence.md "Comments", blueprint "REST"): the listing across
// the document with refs and labels, and the writes, which answer 410 comments_gone.

let sql: SqliteD1;
let pending: Promise<unknown>[];

const shape = (id: string, extra: Record<string, unknown> = {}): Element =>
  ({
    id,
    type: 'shape',
    shape: 'signpost',
    x: 0,
    y: 0,
    width: 100,
    height: 60,
    label: id.toUpperCase(),
    ...extra,
  }) as unknown as Element;
const comment = (id: string, extra: Partial<Comment> = {}): Comment => ({
  id,
  text: `text ${id}`,
  createdAt: 1,
  authorName: 'Priya',
  authorColor: '#000',
  authorId: 'priya',
  ...extra,
});

function seed(t1: Element[], t2: Element[] = []) {
  sql.sql
    .prepare('UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = ?')
    .run(JSON.stringify({ elements: t1 }), 't1');
  sql.sql
    .prepare('UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = ?')
    .run(JSON.stringify({ elements: t2 }), 't2');
}

type Call = {
  method?: string;
  path: string;
  body?: unknown;
  owner?: string | null;
  code?: string;
  token?: string;
};

function call({
  method = 'POST',
  path,
  body,
  owner = 'guest_00000000-0000-4000-8000-000000000001',
  code,
  token,
}: Call) {
  return handleDocuments(
    makeTestRouteContext(method, `/api/documents/d1${path}`, {
      env: sql.env,
      owner,
      ...(code ? { headers: { 'X-Share-Code': code } } : {}),
      ...(token ? { token: { id: token } } : {}),
      ...(body === undefined ? {} : { body }),
      waitUntil: (p) => void pending.push(p),
    }),
  );
}

const stored = async (tabId = 't1') => (await db.getTab(sql.env, 'd1', tabId))!;
const threadOf = async (elementId: string, tabId = 't1') =>
  (
    (await stored(tabId)).elements.find((e) => e.id === elementId) as {
      commentThread?: { resolved: boolean; comments: Comment[] };
    }
  ).commentThread;

beforeEach(() => {
  sql = sqliteD1();
  pending = [];
  sql.sql.exec(`
    INSERT INTO test_documents (id, owner_id, name, saved_at, created_at)
      VALUES ('d1', 'guest_00000000-0000-4000-8000-000000000001', 'Payments', 1, 1);
    INSERT INTO tabs (id, name, data, updated_at) VALUES ('t1', 'Main', '{"elements":[]}', 1);
    INSERT INTO tabs (id, name, data, updated_at) VALUES ('t2', 'Detail', '{"elements":[]}', 1);
    INSERT INTO document_tabs (document_id, tab_id, order_index, added_at) VALUES ('d1', 't1', 0, 1);
    INSERT INTO document_tabs (document_id, tab_id, order_index, added_at) VALUES ('d1', 't2', 1, 1);
  `);
  testShareLink(sql, 'd1', 'VIEW', 'participate');
  testShareLink(sql, 'd1', 'TAB2', 'participate', 't2');
  testShareLink(sql, 'd1', 'LOOK', 'view');
  accountsServiceFor(sql.env).profiles.set('guest_00000000-0000-4000-8000-000000000001', {
    name: 'Webber',
    color: '#3b82f6',
    createdAt: 1,
  });
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describeCommentRoutes({
  item: 'document',
  db,
  makeTestRouteContext,
  handleItems: handleDocuments,
  OWNER: 'guest_00000000-0000-4000-8000-000000000001',
  sql: () => sql,
  room: 'DOCUMENT_ROOM',
  gone: { status: 410, code: 'comments_gone' },
});

// livehuddle has no comments (docs/specs/002-project-scope/not-in-livehuddle.md "Comments, actions, links and
// notes"): every write answers 410 comments_gone, for every role and an agent alike, and leaves the stored thread as
// it was.
describe('the writes are gone', () => {
  const held = {
    resolved: false,
    comments: [comment('c1', { authorId: 'guest_00000000-0000-4000-8000-000000000001' })],
  };

  it('answers 410 comments_gone to an add, a reply, a delete, a resolve and a reopen, writing nothing', async () => {
    seed([shape('a', { commentThread: held })]);
    const rev = (await stored()).rev;
    const writes: Call[] = [
      { path: '/tabs/t1/comments', body: { elementId: 'a', text: 'hello' } },
      { path: '/tabs/t1/comments', body: { elementId: 'a', text: 'hello' }, token: 'tok_1' },
      {
        path: '/tabs/t1/comments',
        body: { elementId: 'a', text: 'x' },
        owner: 'guest',
        code: 'VIEW',
      },
      { path: '/tabs/t1/comments/c1/reply', body: { text: 'agreed' } },
      { method: 'DELETE', path: '/tabs/t1/comments/c1' },
      { path: '/tabs/t1/comments/c1/resolve' },
      { path: '/tabs/t1/comments/c1/reopen' },
    ];
    for (const w of writes) {
      const res = await call(w);
      expect(res.status).toBe(410);
      expect(await res.json()).toMatchObject({ error: 'comments_gone' });
    }
    expect((await stored()).rev).toBe(rev);
    expect(await threadOf('a')).toEqual(held);
    expect(pending).toEqual([]);
  });

  it('answers 405 to a thread verb that is not a POST, and nothing for a path that is not a comment route', async () => {
    expect((await call({ method: 'GET', path: '/tabs/t1/comments/c1/resolve' })).status).toBe(405);
    expect((await call({ path: '/tabs/t1/comments/c1/shout' })).status).toBe(404);
  });
});
