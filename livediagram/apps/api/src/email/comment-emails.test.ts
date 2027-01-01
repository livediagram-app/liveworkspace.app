import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../liveworkspace/team-people', async (original) => ({
  ...(await original<typeof import('../liveworkspace/team-people')>()),
  teamPeople: vi.fn(async () => [
    {
      id: 'm-1',
      userId: 'user_owner',
      email: 'o@x.test',
      name: null,
      role: 'member',
      status: 'joined',
    },
  ]),
}));
vi.mock('../liveworkspace/notify', async (original) => ({
  ...(await original<typeof import('../liveworkspace/notify')>()),
  notifyRecipients: vi.fn(),
}));
vi.mock('./client', async (original) => ({
  ...(await original<typeof import('./client')>()),
  sendEmail: vi.fn(),
}));

import type { Comment, Element } from '@livediagram/document';
import { afterChangeset } from '../changesets/after';
import { notifyRecipients } from '../liveworkspace/notify';
import { handleDocuments } from '../routes/documents';
import { makeTestRouteContext } from '../routes/test-route-context';
import { accountsServiceFor } from '../test-accounts-service';
import { sqliteD1, testDocument, type SqliteD1 } from '../test-sqlite-d1';
import type { Env } from '../types';
import { sendEmail } from './client';

// One comment, one email (docs/specs/012-collaboration/comment-mentions.md "The email"), on the three ways a comment
// reaches a canvas: one that @-mentions the owner leaves them the mention email alone, which the editor asks for in a
// request of its own. What the mention route then does is mention-then-owner.test.ts's.

const OWNER = 'user_owner';
const BOB = 'user_bob';
const TEAM = 'team1';
type Mentions = Comment['mentions'];
type Case = { mentions: Mentions[]; agent?: boolean; teamId?: string | null };

let db: SqliteD1;

beforeEach(() => {
  const env = {
    APP_BASE_URL: 'https://app.test',
    EMAIL: { send: vi.fn() },
  } as unknown as Partial<Env>;
  accountsServiceFor(env);
  db = sqliteD1(env);
  vi.mocked(sendEmail).mockResolvedValue({ sent: true });
  takesMentions(true);
});
afterEach(() => vi.clearAllMocks());

function takesMentions(yes: boolean) {
  vi.mocked(notifyRecipients).mockImplementation(
    async (_env, _ids, setting) =>
      new Map(setting === 'notifyMentions' && !yes ? [] : [[OWNER, 'o@x.test']]),
  );
}

const names = (userId: string): Mentions => [{ userId, name: 'X', handle: 'x' }];
const comment = (id: string, authorId: string, mentions?: Mentions): Comment => ({
  id,
  text: 'look',
  createdAt: 1,
  authorName: 'Bob',
  authorColor: '#000',
  authorId,
  ...(mentions ? { mentions } : {}),
});
const box = (id: string, c: Comment) =>
  ({
    id,
    type: 'shape',
    shape: 'square',
    x: 0,
    y: 0,
    width: 10,
    height: 10,
    commentThread: { comments: [c], resolved: false },
  }) as unknown as Element;
const boxes = (mentions: Mentions[]) =>
  mentions.map((m, i) => box(`e${i}`, comment(`c${i}`, BOB, m)));

async function route(method: string, path: string, as: string, body: unknown, token = false) {
  const pending: Promise<unknown>[] = [];
  const res = await handleDocuments(
    makeTestRouteContext(method, path, {
      env: db.env,
      owner: as,
      verifiedUserId: as,
      teams: [{ id: TEAM, name: 'Team', role: 'member' }],
      token: token ? { id: 'tok_1' } : null,
      body,
      waitUntil: (p: Promise<unknown>) => void pending.push(p),
    }),
  );
  await Promise.all(pending);
  return res.status;
}
const save = (elements: Element[], as: string) =>
  route('PUT', '/api/documents/d1/tabs/t1', as, { id: 't1', name: 'Board', elements });

const ways = {
  'the comment routes': async ({ mentions, agent, teamId = TEAM }: Case) => {
    testDocument(db, 'd1', OWNER, { name: 'Roadmap', teamId });
    await save([box('e0', comment('old', OWNER))], OWNER);
    const body = { text: 'look', mentions: mentions[0] };
    const path = '/api/documents/d1/tabs/t1/comments/old/reply';
    expect(await route('POST', path, BOB, body, agent)).toBe(201);
  },
  'a tab save': async ({ mentions, teamId = TEAM }: Case) => {
    testDocument(db, 'd1', OWNER, { name: 'Roadmap', teamId });
    expect(await save(boxes(mentions), BOB)).toBe(200);
  },
  'a changeset': ({ mentions, agent = false, teamId = TEAM }: Case) => {
    testDocument(db, 'd1', OWNER, { name: 'Roadmap', teamId });
    return afterChangeset.run(db.env, {
      document: { id: 'd1', name: 'Roadmap', ownerId: OWNER, teamId } as Parameters<
        typeof afterChangeset.run
      >[1]['document'],
      author: { id: BOB, name: 'Bob', color: '#000' },
      next: { id: 't1', name: 'Board', elements: boxes(mentions) },
      stored: null,
      agent,
      frontDoor: 'Api',
      action: 'Applied',
    });
  },
};
const kinds = () => vi.mocked(sendEmail).mock.calls.map(([, e]) => e.kind);

describe.each(Object.entries(ways))('%s', (_way, post) => {
  it('sends no owner email when the owner is mentioned and takes mention emails', async () => {
    await post({ mentions: [names(OWNER)] });
    expect(kinds()).toEqual([]);
    expect(notifyRecipients).toHaveBeenCalledWith(expect.anything(), [OWNER], 'notifyMentions');
  });

  it('sends it when the owner is not mentioned', async () => {
    await post({ mentions: [names('user_other')] });
    expect(kinds()).toEqual(['CommentNotification']);
  });

  it('sends it when the owner turned mention emails off', async () => {
    takesMentions(false);
    await post({ mentions: [names(OWNER)] });
    expect(kinds()).toEqual(['CommentNotification']);
  });
});

it.each([
  ['the comment routes', ways['the comment routes']],
  ['a changeset', ways['a changeset']],
])('sends it for an agent’s comment on %s: no mention email covers that', async (_way, post) => {
  await post({ mentions: [names(OWNER)], agent: true });
  expect(kinds()).toEqual(['CommentNotification']);
});

it('sends it when only some new comments mention the owner', async () => {
  await ways['a changeset']({ mentions: [names(OWNER), undefined] });
  expect(kinds()).toEqual(['CommentNotification']);
});

it('sends it on a canvas that is no team’s: no mention email goes there', async () => {
  await ways['a changeset']({ mentions: [names(OWNER)], teamId: null });
  expect(kinds()).toEqual(['CommentNotification']);
});
