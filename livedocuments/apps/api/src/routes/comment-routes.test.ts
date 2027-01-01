import { describeCommentRoutes } from '@liveworkspace/api-core/testing/comment-routes-suite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../person/profiles', () => import('../test-profiles'));
import { clearTestProfiles, setTestProfile } from '../test-profiles';
import type { Comment, Element } from '@livedocuments/document';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import * as db from '../db';
import { makeTestRouteContext } from './test-route-context';
import { handleDocuments } from './documents';
import { collabKeyFor, reactionPersonFor } from '@liveworkspace/api-kit/collab-key';

// The comment endpoints (docs/specs/024-agents/agent-presence.md "Comments", blueprint "REST"): add, delete-own,
// reply, resolve and reopen through the tab's revision, relayed without author or token ids; the listing across
// the document with refs and labels.

let sql: SqliteD1;
let pending: Promise<unknown>[];

const shape = (id: string, extra: Record<string, unknown> = {}): Element =>
  ({
    id,
    type: 'shape',
    shape: 'square',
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

function call({ method = 'POST', path, body, owner = 'owner', code, token }: Call) {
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
  clearTestProfiles();
  setTestProfile('owner', 'Webber', '#3b82f6');
  sql = sqliteD1();
  pending = [];
  sql.sql.exec(`
    INSERT INTO test_documents (id, owner_id, name, shareable, saved_at, created_at)
      VALUES ('d1', 'owner', 'Payments', 1, 1, 1);
    INSERT INTO tabs (id, name, data, updated_at, element_count) VALUES ('t1', 'Main', '{"elements":[]}', 1, 0);
    INSERT INTO tabs (id, name, data, updated_at, element_count) VALUES ('t2', 'Detail', '{"elements":[]}', 1, 0);
    INSERT INTO document_tabs (document_id, tab_id, order_index, added_at) VALUES ('d1', 't1', 0, 1);
    INSERT INTO document_tabs (document_id, tab_id, order_index, added_at) VALUES ('d1', 't2', 1, 1);
    INSERT INTO test_share_links (code, document_id, role, level, tab_id, created_at) VALUES ('VIEW', 'd1', 'view', 'participate', NULL, 1);
    INSERT INTO test_share_links (code, document_id, role, level, tab_id, created_at) VALUES ('TAB2', 'd1', 'view', 'participate', 't2', 1);
    INSERT INTO test_share_links (code, document_id, role, tab_id, created_at) VALUES ('LOOK', 'd1', 'view', NULL, 1);
  `);
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
});

afterEach(() => vi.restoreAllMocks());

describeCommentRoutes({
  item: 'document',
  db,
  makeTestRouteContext,
  handleItems: handleDocuments,
  OWNER: 'owner',
  sql: () => sql,
  room: 'DOCUMENT_ROOM',
  setProfile: setTestProfile,
});

// A Participant with no profile name (a guest) signs with the name on
// their cursor, never "Anonymous"; a profile name wins, and an agent's sent name is never read.
describe('the name a comment is signed with', () => {
  it("takes the caller's cursor name when it has no profile name, and only then", async () => {
    seed([shape('a'), shape('b'), shape('c')]);
    const post = async (elementId: string, extra: Partial<Call>) =>
      (
        await (
          await call({
            path: '/tabs/t1/comments',
            body: { elementId, text: 'x', name: '  Sam  ' },
            ...extra,
          })
        ).json<{ comment: Comment }>()
      ).comment.authorName;
    expect(await post('a', { owner: 'guest', code: 'VIEW' })).toBe('Sam');
    expect(await post('b', {})).toBe('Webber');
    expect(
      await post('c', { owner: 'guest', code: 'VIEW', body: { elementId: 'c', text: 'x' } }),
    ).toBe('Anonymous');
  });

  it('never reads the name an agent sends, even for a person with none', async () => {
    seed([shape('a')]);
    const agent = await call({
      path: '/tabs/t1/comments',
      body: { elementId: 'a', text: 'x', name: 'Sam' },
      owner: 'guest',
      code: 'VIEW',
      token: 'tok_1',
    });
    expect((await agent.json<{ comment: Comment }>()).comment.authorName).toBe('Anonymous');
  });
});

// docs/specs/012-collaboration/comment-reactions.md: a Participant reacts through the comment endpoints.
describe('react', () => {
  const react = (body: unknown, extra: Partial<Call> = {}) =>
    call({ path: '/tabs/t1/comments/c1/react', body, ...extra });

  // docs/specs/013-workspace/share-roles.md "The collab key": the server's key for the caller, never the body's.
  it("adds and takes back a reaction under the caller's derived key and profile name, relayed once", async () => {
    seed([shape('a', { commentThread: { resolved: false, comments: [comment('c1')] } })]);
    expect((await react({ emoji: 'eyes', on: true, key: 'k-someone-else' })).status).toBe(204);
    expect((await threadOf('a'))!.comments[0]!.reactions).toEqual([
      {
        emoji: 'eyes',
        by: await collabKeyFor('owner'),
        name: 'Webber',
        person: await reactionPersonFor('owner'),
      },
    ]);
    const rev = (await stored()).rev;
    expect((await react({ emoji: 'eyes', on: true, key: 'k-me' })).status).toBe(204);
    expect((await stored()).rev).toBe(rev);
    expect((await react({ emoji: 'eyes', on: false })).status).toBe(204);
    expect((await threadOf('a'))!.comments[0]!.reactions).toBeUndefined();
  });

  it.each(['', '   '])(
    'stores a reaction as Anonymous under a profile name of %j',
    async (name) => {
      setTestProfile('guest', name, '#3b82f6');
      seed([shape('a', { commentThread: { resolved: false, comments: [comment('c1')] } })]);
      const as = { owner: 'guest', code: 'VIEW' };
      expect((await react({ emoji: 'eyes', on: true }, as)).status).toBe(204);
      expect((await threadOf('a'))!.comments[0]!.reactions).toMatchObject([{ name: 'Anonymous' }]);
    },
  );

  it('refuses a bad body, an unknown comment, a GET, an agent and a Viewer', async () => {
    seed([shape('a', { commentThread: { resolved: false, comments: [comment('c1')] } })]);
    expect((await react({ emoji: 'rocket', on: true, key: 'k' })).status).toBe(400);
    expect((await react({ emoji: 'eyes', key: 'k' })).status).toBe(400);
    expect((await react([1])).status).toBe(400);
    expect(
      (
        await call({
          path: '/tabs/t1/comments/nope/react',
          body: { emoji: 'eyes', on: true, key: 'k' },
        })
      ).status,
    ).toBe(404);
    expect((await call({ method: 'GET', path: '/tabs/t1/comments/c1/react' })).status).toBe(405);
    expect((await react({ emoji: 'eyes', on: true, key: 'k' }, { token: 'tok' })).status).toBe(403);
    expect(
      (await react({ emoji: 'eyes', on: true, key: 'k' }, { owner: 'looker', code: 'LOOK' }))
        .status,
    ).toBe(403);
    expect(
      (await react({ emoji: 'eyes', on: true, key: 'k' }, { owner: 'guest', code: 'VIEW' })).status,
    ).toBe(204);
  });
});

// A thread at its cap (COMMENTS_MAX) and a resolved thread's reactions (comment-reactions.md "Reacting").
describe('a full thread and a resolved one', () => {
  it('takes no new reaction on a resolved thread, but lets one be taken back', async () => {
    const me = await collabKeyFor('owner');
    const reacted = comment('c1', { reactions: [{ emoji: 'eyes', by: me, name: 'Webber' }] });
    seed([shape('a', { commentThread: { resolved: true, comments: [reacted] } })]);
    const add = await call({
      path: '/tabs/t1/comments/c1/react',
      body: { emoji: 'hooray', on: true, key: 'k-me' },
    });
    expect(add.status).toBe(409);
    expect(await add.json()).toEqual({ error: 'thread_resolved' });
    const off = await call({
      path: '/tabs/t1/comments/c1/react',
      body: { emoji: 'eyes', on: false, key: 'k-me' },
    });
    expect(off.status).toBe(204);
    expect((await threadOf('a'))!.comments[0]!.reactions).toBeUndefined();
  });
});
