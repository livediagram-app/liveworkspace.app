// A post for the people in its document's space (liveworkspace/docs/specs/007-community/community.md "Who may publish,
// edit and remove", "Keeping in step"): who may do what, by role; that nothing is published while nobody can say; a post
// closed since before the spaces' rule; and that a post's link never outlives the row that closes it. Each app's own
// tests drive the route through its api.
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CommunityOwnPostResponse } from '../post';
import type { CommunityStanding } from '../rights';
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

const INPUT = {
  title: 'Quarterly report',
  description: 'How the quarter went, in four pages.',
  category: 'reports',
  tags: [],
  anonymous: false,
};
type Held = { id: string; shareCode: string; publisher: string; state: string; spaces: boolean };
const HELD: Held = {
  id: 'p1',
  shareCode: 'OLDCODE1',
  publisher: 'user_a',
  state: 'listed',
  spaces: true,
};
const MINE: CommunityStanding = {
  joined: true,
  admin: true,
  space: 'mine',
  spaceName: null,
  organisation: null,
  organisationName: null,
  publishing: true,
  putAway: false,
};
const TEAM: CommunityStanding = {
  ...MINE,
  admin: false,
  space: 'team',
  spaceName: 'Design',
  organisation: 'org_1',
  organisationName: 'Northwind',
};

let db: CommunityPostDb;
let links: string[];
let revokeFails: boolean;
let signIn: boolean;
let syncFails: boolean;
let held: Held | null;
let standing: CommunityStanding | Error;
let doc: { ownerId: string; teamId: string | null };
let knowsSpaces: boolean;
let sent: Record<string, unknown>[];
let removers: [string, string | null][];
let synced: unknown[];

const index: CommunityIndex = {
  communityStanding: async () => {
    if (standing instanceof Error) throw standing;
    return standing;
  },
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

const seenBy = (post: Held, person: string) => ({
  id: post.id,
  shareCode: post.shareCode,
  title: 'A post',
  anonymous: true,
  state: post.state,
  own: post.publisher === person,
  spaces: post.spaces,
});
const service = {
  app: 'livedocuments.app',
  readPost: async (_env: unknown, _id: string, person: string) => ({
    post: held ? seenBy(held, person) : null,
    ...(knowsSpaces ? { spaces: true } : {}),
  }),
  removePost: async (_env: unknown, _id: string, person: string, o: { admin?: boolean } = {}) => {
    if (held?.publisher !== person && !o.admin) return new Response(null, { status: 404 });
    held = null;
    return new Response(null, { status: 204 });
  },
  sync: async (_env: unknown, sync: unknown) => {
    synced.push(sync);
    if (syncFails) return new Response(null, { status: 503 });
    if (held?.state === 'listed') held = null;
    return new Response(null, { status: 204 });
  },
  publishPost: async (_env: unknown, _id: string, publish: Record<string, string>) => {
    sent.push(publish);
    held = {
      ...HELD,
      id: held?.publisher === publish.owner ? held!.id : 'p2',
      publisher: publish.owner!,
      shareCode: publish.shareCode!,
    };
    return Response.json({ post: seenBy(held, publish.owner!) }, { status: 201 });
  },
} as unknown as CommunityAppClient;

const call = (method: 'GET' | 'PUT' | 'DELETE', who = 'user_a', account: string | null = who) =>
  answerCommunityOwner({
    request: new Request('https://app.test/api/documents/d1/community', {
      method,
      ...(method === 'PUT' ? { body: JSON.stringify(INPUT) } : {}),
    }),
    documentId: 'd1',
    env: { COMMUNITY_KEY: 'k' },
    service,
    db,
    doc,
    callerId: who,
    accountUserId: account,
    index,
    indexAs: (person, team) => {
      removers.push([person, team]);
      return index;
    },
    author: async (person) => ({ name: person, color: '#f97316', picture: null }),
    hasSomethingToShow: async () => true,
    responses: {
      json: (body, init) => Response.json(body, init),
      notFound: () => new Response(null, { status: 404 }),
      noContent: () => new Response(null, { status: 204 }),
      conflict: (error) => Response.json({ error }, { status: 409 }),
      signInRequired: () => new Response(null, { status: 401 }),
    },
    now: () => 5_000,
  });
const answer = async (...args: Parameters<typeof call>) => {
  const res = await call(...args);
  return [res.status, ((await res.json().catch(() => null)) as { error?: string } | null)?.error];
};
const read = async (who: string) =>
  (await (await call('GET', who)).json()) as CommunityOwnPostResponse;

const keep = (authorId = 'user_a') =>
  saveCommunityPost(
    db,
    { shareCode: 'OLDCODE1', authorId, postId: 'p1', title: 'A post', anonymous: false },
    1,
  );
const inTeam = (over: Partial<CommunityStanding> = {}) => {
  standing = { ...TEAM, ...over };
  doc = { ownerId: 'user_o', teamId: 'team_1' };
};

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  db = roomDb();
  links = ['OLDCODE1'];
  revokeFails = false;
  signIn = false;
  held = HELD;
  standing = MINE;
  doc = { ownerId: 'user_a', teamId: null };
  knowsSpaces = true;
  sent = [];
  removers = [];
  synced = [];
  syncFails = false;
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
      held = HELD;
      // A post the document has no row for gets one, so its link is still tried again.
      if (kept) await keep();
      expect((await call('DELETE')).status).toBe(204);
      const row = await readCommunityPost(db);
      expect(row).toMatchObject({ shareCode: 'OLDCODE1', sentState: 'withdrawn' });
      expect(openCommunityCode({}, row, doc)).toBeNull();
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
    expect(await answer('PUT')).toEqual([409, 'share_sign_in_set']);
    expect(links).toEqual(['OLDCODE1']);
  });
});

// Its file went to the Trash and came back before the service heard: the index took the link as it was restored.
describe('a listed post whose link has gone', () => {
  beforeEach(async () => {
    await keep();
    links = [];
  });
  const away = [
    {
      documents: [{ document: 'd1', state: 'away', spaces: true, organisation: 'org_1' }],
      gone: [],
    },
  ];

  it('reads as no post, and reading it changes nothing', async () => {
    expect(await read('user_a')).toMatchObject({ post: null, can: { publish: true } });
    expect(synced).toEqual([]);
    expect(held).toEqual(HELD);
  });

  it('published again, by its publisher or another member, is a new post on a new link', async () => {
    for (const who of ['user_a', 'user_b']) {
      inTeam();
      db = roomDb();
      await keep();
      held = HELD;
      links = [];
      sent = [];
      synced = [];
      expect((await call('PUT', who)).status).toBe(201);
      expect(synced).toEqual(away);
      expect(sent[0]).toMatchObject({ shareCode: 'NEWCODE1', create: true, owner: who });
      expect(await readCommunityPost(db)).toMatchObject({ shareCode: 'NEWCODE1', authorId: who });
      expect(links).toEqual(['NEWCODE1']);
    }
  });

  it('stays as it is while the service can’t be told: nothing is published over it', async () => {
    syncFails = true;
    expect(await answer('PUT')).toEqual([502, 'community_unavailable']);
    expect([links, sent]).toEqual([[], []]);
  });

  it('is still its publisher’s to remove, and, hidden after reports, still final', async () => {
    expect((await call('DELETE')).status).toBe(204);
    expect(await readCommunityPost(db)).toBeNull();
    held = { ...HELD, state: 'hidden' };
    expect(await read('user_a')).toMatchObject({ post: { id: 'p1' }, can: { publish: false } });
    expect(await answer('PUT')).toEqual([409, 'post_hidden']);
    expect(synced).toEqual([]);
  });
});

describe('publishing from a shared space', () => {
  it('is any member’s, in their own name, with the space’s organisation', async () => {
    inTeam();
    held = null;
    links = [];
    expect(await read('user_b')).toMatchObject({
      post: null,
      can: { publish: true },
      refusal: null,
      space: { kind: 'team', name: 'Design', organisation: 'Northwind' },
    });
    expect((await call('PUT', 'user_b')).status).toBe(201);
    expect(sent).toEqual([
      expect.objectContaining({
        owner: 'user_b',
        author: expect.objectContaining({ name: 'user_b' }),
        spaces: true,
        organisation: 'org_1',
        create: true,
      }),
    ]);
    const row = await readCommunityPost(db);
    expect(row).toMatchObject({ authorId: 'user_b', sentState: 'listed' });
    expect(openCommunityCode({}, row, doc)).toBe('NEWCODE1');
  });

  it('is a member’s of somebody’s shared My Work too', async () => {
    standing = { ...TEAM, space: 'my_work', organisation: null, organisationName: null };
    held = null;
    links = [];
    expect((await call('PUT', 'user_b')).status).toBe(201);
    expect((await call('DELETE', 'user_b')).status).toBe(204);
    // The link goes as them, in that My Work.
    expect(removers).toEqual([['user_b', 'my_user_a']]);
  });

  it('refuses whoever is not in the space, a guest or token, an organisation that turned it off, and a file put away', async () => {
    held = null;
    links = [];
    inTeam({ joined: false });
    expect(await answer('PUT', 'user_b')).toEqual([403, 'not_in_space']);
    // Runs the organisation, but never joined the team.
    inTeam({ joined: false, admin: true });
    expect(await answer('PUT', 'user_b')).toEqual([403, 'not_in_space']);
    inTeam();
    expect((await call('PUT', 'user_b', null)).status).toBe(401);
    expect((await call('PUT', 'guest_1', null)).status).toBe(401);
    inTeam({ publishing: false });
    expect(await answer('PUT', 'user_b')).toEqual([409, 'organisation_off']);
    expect(await read('user_b')).toMatchObject({
      can: { publish: false },
      refusal: 'organisation_off',
    });
    inTeam({ putAway: true });
    expect(await answer('PUT', 'user_b')).toEqual([409, 'put_away']);
    expect([links, sent]).toEqual([[], []]);
  });

  it('fails closed: nobody can say, or the service would not keep the post', async () => {
    held = null;
    links = [];
    standing = new IndexError(503);
    for (const method of ['GET', 'PUT', 'DELETE'] as const)
      expect(await answer(method)).toEqual([503, 'index_unavailable']);
    standing = new IndexError(403);
    expect((await call('PUT')).status).toBe(404);
    inTeam();
    knowsSpaces = false;
    expect(await answer('PUT', 'user_b')).toEqual([503, 'community_unavailable']);
    expect([links, sent]).toEqual([[], []]);
    // Their own My Work publishes as it always did.
    standing = MINE;
    doc = { ownerId: 'user_a', teamId: null };
    expect((await call('PUT')).status).toBe(201);
  });
});

describe('a post another member published', () => {
  beforeEach(async () => {
    inTeam();
    await keep();
  });

  it('is shown to every member, theirs neither to edit nor publish over', async () => {
    expect(await read('user_b')).toMatchObject({
      post: { id: 'p1' },
      mine: false,
      can: { publish: false, edit: false, remove: false },
    });
    expect(await answer('PUT', 'user_b')).toEqual([409, 'already_published']);
    expect(await answer('DELETE', 'user_b')).toEqual([403, 'not_yours']);
    expect(held).toEqual(HELD);
  });

  it('is an admin’s to remove, even with publishing off, and never to edit', async () => {
    inTeam({ admin: true, publishing: false });
    expect(await read('user_b')).toMatchObject({ can: { edit: false, remove: true } });
    expect((await call('PUT', 'user_b')).status).toBe(409);
    expect((await call('DELETE', 'user_b')).status).toBe(204);
    expect(held).toBeNull();
    expect(links).toEqual([]);
    expect(removers).toEqual([['user_b', 'team_1']]);
  });

  it('is not an API token’s to remove, its publisher’s or an admin’s', async () => {
    expect((await call('DELETE', 'user_a', null)).status).toBe(401);
    inTeam({ admin: true });
    expect((await call('DELETE', 'user_b', null)).status).toBe(401);
    expect(held).toEqual(HELD);
    expect(links).toEqual(['OLDCODE1']);
  });

  it('is its publisher’s to edit and remove', async () => {
    expect(await read('user_a')).toMatchObject({ mine: true, can: { edit: true, remove: true } });
    expect((await call('PUT')).status).toBe(200);
    expect((await call('DELETE')).status).toBe(204);
  });

  it('hidden after reports, is nobody’s', async () => {
    held = { ...HELD, state: 'hidden' };
    inTeam({ admin: true });
    expect(await read('user_a')).toMatchObject({
      can: { publish: false, edit: false, remove: false },
    });
    for (const who of ['user_a', 'user_b'])
      for (const method of ['PUT', 'DELETE'] as const)
        expect(await answer(method, who)).toEqual([409, 'post_hidden']);
  });
});

describe('a post closed since before the spaces’ rule', () => {
  beforeEach(async () => {
    inTeam();
    held = { ...HELD, spaces: false };
    await keep();
    await db.prepare("UPDATE community_post SET sent_state = 'closed'").run();
  });

  it('reads as none, and opens nothing, until it is published again', async () => {
    expect(await read('user_a')).toMatchObject({ post: null, can: { publish: true } });
    expect((await call('DELETE')).status).toBe(404);
    expect(openCommunityCode({}, await readCommunityPost(db), doc)).toBeNull();
  });

  it('published again by its publisher: the same post and link, so its likes stay', async () => {
    expect((await call('PUT')).status).toBe(200);
    expect(sent[0]).toMatchObject({ shareCode: 'OLDCODE1', spaces: true });
    expect(sent[0]).not.toHaveProperty('create');
    expect(openCommunityCode({}, await readCommunityPost(db), doc)).toBe('OLDCODE1');
  });

  it('its link gone since: published again on a new one', async () => {
    links = [];
    expect((await call('PUT')).status).toBe(201);
    expect(sent[0]).toMatchObject({ shareCode: 'NEWCODE1' });
    expect(sent[0]).not.toHaveProperty('create');
    expect(await readCommunityPost(db)).toMatchObject({ shareCode: 'NEWCODE1' });
  });

  it('published by another member: a new post in its place, the old link gone', async () => {
    expect((await call('PUT', 'user_b')).status).toBe(201);
    expect(links).toEqual(['NEWCODE1']);
    expect(await readCommunityPost(db)).toMatchObject({ authorId: 'user_b', postId: 'p2' });
  });
});
