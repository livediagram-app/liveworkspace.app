// The owner's side of a post (liveworkspace/docs/specs/007-community/community.md "Keeping in step"): a post's link never
// outlives the row that closes it, whether the post is removed or another takes its place, and a document whose links
// ask people to sign in is not published. Each app's own tests drive the rest of the route.
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CommunityAppClient } from './client';
import { answerCommunityOwner } from './owner-route';
import {
  COMMUNITY_POST_TABLE,
  openCommunityCode,
  readCommunityPost,
  saveCommunityPost,
  type CommunityIndex,
  type CommunityPostDb,
} from './post';

function roomDb(): CommunityPostDb {
  const sql = new DatabaseSync(':memory:');
  sql.exec(COMMUNITY_POST_TABLE);
  const statement = (query: string, values: unknown[] = []) => ({
    bind: (...next: unknown[]) => statement(query, next),
    first: async <T>() =>
      (sql.prepare(query).get(...(values as SQLInputValue[])) as T | undefined) ?? null,
    run: async () => sql.prepare(query).run(...(values as SQLInputValue[])),
  });
  return {
    prepare: (query: string) => statement(query),
    batch: async (statements) => {
      for (const s of statements) await s.run();
    },
  };
}

class IndexError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(`index ${status}`);
    this.status = status;
    this.name = 'IndexError';
  }
}

const DOC = { ownerId: 'user_a', teamId: null };
const POST = {
  id: 'p1',
  shareCode: 'OLDCODE1',
  title: 'A post',
  anonymous: false,
  state: 'listed',
  own: true,
};
const INPUT = {
  title: 'Quarterly report',
  description: 'How the quarter went, in four pages.',
  category: 'reports',
  tags: [],
  anonymous: false,
};

let db: CommunityPostDb;
let links: string[];
let revokeFails: boolean;
let signIn: boolean;
let held: typeof POST | null;

const index: CommunityIndex = {
  getItem: async () => ({ item: { trashedAt: null, ...DOC } }),
  listShareLinks: async () => ({
    links: links.map((code) => ({ code })),
    passwordSet: false,
    signIn: { requireAccount: signIn },
  }),
  createShareLink: async () => {
    links.push('NEWCODE1');
    return { link: { code: 'NEWCODE1' } };
  },
  revokeShareLink: async (code) => {
    if (revokeFails) throw new IndexError(503);
    links = links.filter((c) => c !== code);
  },
};

const service = {
  app: 'livedocuments.app',
  getPost: async () => held,
  removePost: async () => {
    held = null;
    return new Response(null, { status: 204 });
  },
  publishPost: async (_env: unknown, _id: string, publish: { shareCode: string }) => {
    held = { ...POST, id: 'p2', shareCode: publish.shareCode };
    return Response.json({ post: held }, { status: 201 });
  },
} as unknown as CommunityAppClient;

const conflict = (error: string) => Response.json({ error }, { status: 409 });
const call = (method: 'PUT' | 'DELETE') =>
  answerCommunityOwner({
    request: new Request('https://app.test/api/documents/d1/community', {
      method,
      ...(method === 'PUT' ? { body: JSON.stringify(INPUT) } : {}),
    }),
    documentId: 'd1',
    env: { COMMUNITY_KEY: 'k' },
    service,
    db,
    doc: DOC,
    accountUserId: 'user_a',
    index,
    author: async () => ({ name: 'Ada', color: '#f97316', picture: null }),
    hasSomethingToShow: async () => true,
    responses: {
      json: (body, init) => Response.json(body, init),
      notFound: () => new Response(null, { status: 404 }),
      noContent: () => new Response(null, { status: 204 }),
      conflict,
      signInRequired: () => new Response(null, { status: 401 }),
    },
    now: () => 5_000,
  });

const keep = (authorId = 'user_a') =>
  saveCommunityPost(
    db,
    { shareCode: 'OLDCODE1', authorId, postId: 'p1', title: 'A post', anonymous: false },
    1,
  );

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  db = roomDb();
  links = ['OLDCODE1'];
  revokeFails = false;
  signIn = false;
  held = POST;
});

describe('a post and its link', () => {
  it('removed: the link and the row go together', async () => {
    await keep();
    expect((await call('DELETE')).status).toBe(204);
    expect(links).toEqual([]);
    expect(await readCommunityPost(db)).toBeNull();
  });

  it('removed while the index is down: the row stays, opening nothing, until the link goes', async () => {
    revokeFails = true;
    for (const kept of [true, false]) {
      db = roomDb();
      held = POST;
      // A post the document has no row for gets one, so its link is still tried again.
      if (kept) await keep();
      expect((await call('DELETE')).status).toBe(204);
      const row = await readCommunityPost(db);
      expect(row).toMatchObject({ shareCode: 'OLDCODE1', sentState: 'withdrawn' });
      expect(openCommunityCode({}, row, DOC)).toBeNull();
    }
  });

  it('replaced: the post before it gives up its link first, or nothing is published', async () => {
    await keep('user_before');
    held = null;
    revokeFails = true;
    expect((await call('PUT')).status).toBe(503);
    expect(links).toEqual(['OLDCODE1']);
    expect(await readCommunityPost(db)).toMatchObject({ sentState: 'withdrawn' });
    revokeFails = false;
    expect((await call('PUT')).status).toBe(201);
    expect(links).toEqual(['NEWCODE1']);
    expect(await readCommunityPost(db)).toMatchObject({ shareCode: 'NEWCODE1', postId: 'p2' });
  });

  it('is not made while the links ask people to sign in', async () => {
    held = null;
    signIn = true;
    const res = await call('PUT');
    expect([res.status, await res.json()]).toEqual([409, { error: 'share_sign_in_set' }]);
    expect(links).toEqual(['OLDCODE1']);
  });
});
