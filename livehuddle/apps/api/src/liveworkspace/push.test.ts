import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { people } = vi.hoisted(() => ({
  // Each team's people, as accounts holds them.
  people: new Map<string, import('@liveworkspace/auth-client').TeamPerson[]>(),
}));
vi.mock('./team-people', async (original) => ({
  ...(await original<typeof import('./team-people')>()),
  teamPeople: vi.fn(async (_env: unknown, teamId: string) => people.get(teamId) ?? null),
}));
// The caller's grant on a canvas for the notify-action route, as the index gives it: `d1` is the team's, `solo` the
// owner's own.
vi.mock('../routes/document-grant', () => ({
  resolveDocumentGrant: vi.fn(async (_ctx: unknown, item: string) =>
    item === 'd1' || item === 'solo'
      ? {
          item,
          level: 'edit',
          tab: null,
          sub: 'user_owner',
          team: item === 'd1' ? 'team1' : null,
          owner: 'user_owner',
          exp: 0,
          shareCode: null,
          token: `grant:${item}`,
        }
      : null,
  ),
}));
vi.mock('../index-service', async (original) => ({
  ...(await original<typeof import('../index-service')>()),
  requestGrant: vi.fn(async () => ({ ok: false, status: 404, error: 'not_found' })),
}));

import type { TeamClaim, TeamPerson } from '@liveworkspace/auth-client';
import type { Comment, Element } from '@livehuddle/document';
import { afterChangeset } from '../changesets/after';
import { personTagFor } from '@liveworkspace/api-kit/person-tag';
import { accountsServiceFor, type TestAccountsService } from '../test-accounts-service';
import { sqliteD1, testDocument, type SqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from '../routes/test-route-context';
import { handleDocuments } from '../routes/documents';
import type { Env } from '../types';

// Phone notifications from livehuddle (docs/specs/014-identity/phone-notifications.md): who hears of a comment, a
// reply or an assignment, and where a tap goes. The send itself is accounts' (the stand-in records it).

const OWNER = 'user_owner';
const BOB = 'user_bob';
const TEAM = 'team1';
const TEAM_CLAIM: TeamClaim[] = [{ id: TEAM, name: 'Team', role: 'member' }];
const BASE = 'https://app.test';

const person = (
  id: string,
  userId: string | null,
  status: TeamPerson['status'] = 'joined',
): TeamPerson => ({
  id,
  userId,
  email: `${id}@x.test`,
  name: null,
  role: 'member',
  status,
});

let db: SqliteD1;
let fake: TestAccountsService;
let present: Set<string>;

beforeEach(() => {
  present = new Set();
  const env = { APP_BASE_URL: BASE, ROOM_PEOPLE: () => present } as Partial<Env>;
  fake = accountsServiceFor(env);
  db = sqliteD1(env);
  people.clear();
  people.set(TEAM, [
    person('m-owner', OWNER),
    person('m-bob', BOB),
    person('m-inv', null, 'invited'),
  ]);
  fake.accounts.set(OWNER, { name: 'Owen', email: 'owen@x.test' });
  fake.accounts.set(BOB, { name: 'Bob', email: 'bob@x.test' });
  testDocument(db, 'd1', OWNER, { name: 'Roadmap', teamId: TEAM });
  testDocument(db, 'solo', OWNER, { name: 'Solo' });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

async function route(
  method: string,
  path: string,
  opts: { body?: unknown; as?: string; token?: boolean } = {},
) {
  const pending: Promise<unknown>[] = [];
  const as = opts.as ?? OWNER;
  const res = await handleDocuments(
    makeTestRouteContext(method, path, {
      env: db.env,
      owner: as,
      accountUserId: opts.token ? null : as,
      verifiedUserId: as,
      body: opts.body,
      teams: TEAM_CLAIM,
      token: opts.token ? { id: 'tok_1' } : null,
      waitUntil: (p) => void pending.push(p),
    }),
  );
  await Promise.all(pending);
  return res;
}

const comment = (id: string, authorId: string, extra: Partial<Comment> = {}): Comment => ({
  id,
  text: 'a comment',
  createdAt: 1,
  authorName: authorId === OWNER ? 'Owen' : 'Bob',
  authorColor: '#000',
  authorId,
  ...extra,
});

const box = (comments: Comment[]) =>
  ({
    id: 'e1',
    type: 'shape',
    shape: 'signpost',
    x: 0,
    y: 0,
    width: 10,
    height: 10,
    ...(comments.length ? { commentThread: { comments, resolved: false } } : {}),
  }) as unknown as Element;

const save = (elements: Element[], as = OWNER) =>
  route('PUT', '/api/documents/d1/tabs/t1', {
    body: { id: 't1', name: 'Board', elements },
    as,
  });

// livehuddle has no comments (not-in-livehuddle.md "Nothing is sent about them"): a comment a save or a changeset
// still carries (an older editor, a crafted body) is stored and tells no one.
describe('a comment in a tab save', () => {
  it('tells no one, not the owner, the thread or a mentioned teammate', async () => {
    expect((await save([box([comment('c1', BOB)])], BOB)).status).toBe(200);
    await save([
      box([
        comment('c1', BOB),
        comment('c2', OWNER, { mentions: [{ userId: BOB, name: 'Bob', handle: 'bob' }] }),
      ]),
    ]);
    expect(fake.pushes).toEqual([]);
  });

  it('sends nothing to someone looking at the canvas', async () => {
    present.add(await personTagFor('d1', OWNER));
    await save([box([comment('c1', BOB)])], BOB);
    expect(fake.pushes).toEqual([]);
  });

  it('refuses an API token’s whole-tab save before anything is sent', async () => {
    const res = await route('PUT', '/api/documents/d1/tabs/t1', {
      body: { id: 't1', name: 'Board', elements: [box([comment('c1', BOB)])] },
      as: BOB,
      token: true,
    });
    expect(res.status).toBe(405);
    expect(fake.pushes).toEqual([]);
  });
});

describe('a comment in a changeset', () => {
  const run = (agent: boolean) =>
    afterChangeset.run(db.env, {
      document: {
        id: 'd1',
        name: 'Roadmap',
        ownerId: OWNER,
        teamId: TEAM,
      } as Parameters<typeof afterChangeset.run>[1]['document'],
      author: { id: BOB, name: 'Bob', color: '#000' },
      next: { id: 't1', name: 'Board', elements: [box([comment('c1', BOB)])] },
      stored: null,
      agent,
      frontDoor: 'Api',
      action: 'Applied',
    });

  it('a person’s and an API token’s alike tell no one', async () => {
    await run(true);
    await run(false);
    expect(fake.pushes).toEqual([]);
  });
});

// livehuddle has no comments (not-in-livehuddle.md "Comments, actions, links and notes"): a post over REST answers
// 410 and tells no one.
describe('a comment posted over REST', () => {
  it('is refused, and tells no one', async () => {
    await save([box([comment('c1', BOB)])], BOB);
    fake.pushes.length = 0;
    const add = await route('POST', '/api/documents/d1/tabs/t1/comments', {
      body: { elementId: 'e1', text: 'hello' },
      as: BOB,
    });
    expect(add.status).toBe(410);
    const reply = await route('POST', '/api/documents/d1/tabs/t1/comments/c1/reply', {
      body: { text: 'thanks' },
    });
    expect(reply.status).toBe(410);
    expect(fake.pushes).toEqual([]);
  });
});
