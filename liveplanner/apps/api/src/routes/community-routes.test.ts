import { communityKit, AUTHOR } from '@liveworkspace/api-core/testing/community-kit';
import { describeCommunity } from '@liveworkspace/api-core/testing/community-suite';
import { describe, expect, it, vi } from 'vitest';

import { startThread } from '@liveplanner/project';
import { insertThread } from '../plan-room/card-thread-store';
import { planRoom } from '../plan-client';
import { ACCOUNTS_ON, profileOf, stubAccounts } from '../test-accounts';
import {
  sqliteD1,
  testIndexFor,
  testShareLink,
  TEST_GRANT_HOOK,
  type SqliteD1,
} from '../test-sqlite-d1';
import { communityServiceFor } from '../test-community-service';
import type { Env, PlanEnv } from '../types';

// The drawing is the renderer's; whether the first tab has something to show stays real.
vi.mock('../thumbnail', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../thumbnail')>()),
  drawPlan: vi.fn(async () => '<svg/>'),
}));
vi.mock('../index-service', async (importOriginal) => {
  const { withTestIndex } = await import('@liveworkspace/api-core/testing/community-kit');
  return withTestIndex(
    await importOriginal<typeof import('../index-service')>(),
    () => TEST_GRANT_HOOK,
  );
});

import { checkCommunityPost } from '../plan-room/community-post';
import { readPlanMeta } from '../plan-room/plan-content';
import { drawPlan } from '../thumbnail';
import { makeTestRouteContext } from './test-route-context';
import { handleCommunityOwnerRoutes } from './community-owner-routes';
import { handleCommunity } from './community';
import { handleShare } from './share';
import { handleCapabilities } from './capabilities';
import { handleProjects } from './projects';

const ADA = { id: 'p-ada', name: 'Ada', color: '#f97316' };

// One card, assigned to Ada, voted on and commented on, made by her.
function addCard(planId: string) {
  now.db.sql
    .prepare(
      `INSERT INTO items (plan_id, id, type, item_key, rank, fields, rev, created_at, updated_at, created_by, updated_by)
       VALUES (?, 'i1', 'task', 1, 'a', ?, 1, 1, 1, ?, ?)`,
    )
    .run(
      planId,
      JSON.stringify({
        title: 'Book the venue',
        status: 'todo',
        assignee: ADA,
        votes: ['p-ada'],
        comments: 'thread-1',
      }),
      JSON.stringify(ADA),
      JSON.stringify(ADA),
    );
}

const kit = communityKit({
  item: 'project',
  store: 'plan',
  noun: 'plan',
  open: () => {
    const db = sqliteD1({ ...ACCOUNTS_ON });
    stubAccounts().profiles.set(AUTHOR, profileOf(AUTHOR, 'Ada', '#f97316'));
    return { db, env: db.env };
  },
  service: communityServiceFor,
  testIndexFor,
  makeTestRouteContext,
  handleItems: handleProjects,
  handleCommunity,
  handleCommunityOwnerRoutes,
  handleShare,
  handleCapabilities,
  check: async (env, id) => {
    const store = env as Env & PlanEnv;
    await checkCommunityPost(store, id, await readPlanMeta(store, id), Date.now());
  },
  exportImage: (env, id, query) => planRoom(env, id).exportImage(query as never),
  storeBinding: 'PLAN_DB',

  element: (i) => ({
    id: `e${i}`,
    type: 'sticky',
    x: 0,
    y: 0,
    width: 120,
    height: 120,
    text: `Step ${i + 1}`,
    addedBy: 'participant-adder-key',
  }),
  body: {
    title: 'Launch checklist',
    description: 'Every step of a product launch, on one board.',
    category: 'other',
    tags: ['Launch'],
    anonymous: false,
  },
});
const { body, count, now, publish, share, visitor } = kit;

describeCommunity(kit, {
  app: 'liveplanner',
  strangeCategory: 'logos',
  pages: false,
  readsFirstTab: true,
  sharesWhole: false,
  components: false,
  drawItem: drawPlan,
  tabRender: null,
});

// docs/specs/013-workspace/share-roles.md: publishing is the owner's alone. Someone who holds the plan through a
// share link, at any level, reads no post and publishes or removes none.
describe('share roles', () => {
  for (const level of ['edit', 'participate', 'view'] as const) {
    it(`gives a ${level} link no Community post to read, publish or remove`, async () => {
      testShareLink(now.db as SqliteD1, 'd1', `LINK${level.toUpperCase()}`, level);
      const as = (method: string) =>
        handleProjects(
          makeTestRouteContext(method, '/api/projects/d1/community', {
            env: now.env,
            owner: 'user_friend',
            accountUserId: 'user_friend',
            headers: { 'X-Share-Code': `LINK${level.toUpperCase()}` },
            body: method === 'PUT' ? body : undefined,
          }),
        );
      expect((await as('GET')).status).toBe(404);
      expect((await as('PUT')).status).toBe(404);
      expect((await as('DELETE')).status).toBe(404);
      expect(count('SELECT COUNT(*) AS n FROM community_post')).toBe(0);
    });
  }

  it("never shows a link visitor the owner's post state", async () => {
    await publish();
    testShareLink(now.db as SqliteD1, 'd1', 'LINKVIEW', 'view');
    const res = await handleProjects(
      makeTestRouteContext('GET', '/api/projects/d1', {
        env: now.env,
        owner: 'user_friend',
        accountUserId: 'user_friend',
        headers: { 'X-Share-Code': 'LINKVIEW' },
      }),
    );
    expect(
      (await res.json<{ project: { communityState: unknown } }>()).project.communityState,
    ).toBe(null);
  });
});

describe('keeping in step', () => {
  it('marks the listed plan Public in what it tells the index', async () => {
    await publish();
    const summary = await import('../plan-room/plan-outbox').then((m) =>
      m.itemSummaryOf({ elements: 1, communityListed: true } as never),
    );
    expect(summary).toMatchObject({ public: true });
  });
});

describe('the community link', () => {
  it('reads the plan, its tab and its cards with nobody named, and refuses the live room', async () => {
    addCard('d1');
    const { shareCode } = await publish({ anonymous: true });
    const resolved = await (
      await share(shareCode)
    ).json<{
      community: { author: { name: string } };
    }>();
    expect(resolved.community.author.name).toBe('Anonymous');

    const read = await visitor('GET', '/api/projects/d1', shareCode);
    expect(read.status).toBe(200);
    expect((await read.json<{ project: Record<string, unknown> }>()).project).toMatchObject({
      ownerId: '',
      communityState: null,
      ownerName: null,
      ownerColor: null,
      folderId: null,
      source: null,
    });

    const tab = await visitor('GET', '/api/projects/d1/tabs/tab-d1', shareCode);
    expect(tab.status).toBe(200);
    expect(await tab.text()).not.toContain('participant-adder-key');

    const items = await visitor('GET', '/api/projects/d1/items', shareCode);
    expect(items.status).toBe(200);
    const cards = (await items.json<{ items: { fields: Record<string, unknown> }[] }>()).items;
    expect(cards[0]!.fields).toEqual({ title: 'Book the venue', status: 'todo' });
    expect(JSON.stringify(cards)).not.toContain('Ada');

    const ticket = await visitor('POST', '/api/projects/d1/room-ticket', shareCode);
    expect([ticket.status, await ticket.json()]).toEqual([403, { error: 'community_link' }]);
  });

  // A content-only pass: no conversation, no form link, and nothing it would write.
  it('opens no thread, no form link and no write', async () => {
    addCard('d1');
    const post = await publish();
    for (const [method, path] of [
      ['GET', '/api/projects/d1/threads'],
      ['GET', '/api/projects/d1/tabs/tab-d1/form-link'],
      ['GET', '/api/projects/d1/items/i1/history'],
      ['PATCH', '/api/projects/d1/items/i1'],
      ['PUT', '/api/projects/d1/tabs/tab-d1'],
    ] as const) {
      const res = await visitor(method, path, post.shareCode, method === 'GET' ? {} : { body: {} });
      expect([200, 201, 204], `${method} ${path}`).not.toContain(res.status);
    }
  });

  it('carries no person, vote or comment into a copy taken through it', async () => {
    addCard('d1');
    const post = await publish();
    const source = await planRoom(now.env, 'd1').exportCopy(null, {
      by: 'guest-visitor',
      code: post.shareCode,
    } as never);
    expect(source?.community).toBe(true);
    const wire = JSON.stringify(source?.copy);
    expect(wire).not.toContain('Ada');
    expect(wire).not.toContain('thread-1');
    expect(wire).not.toContain('participant-adder-key');
    // Any other link copies the plan as it is.
    const plain = await planRoom(now.env, 'd1').exportCopy(null, null);
    expect(plain?.community).toBe(false);
  });

  // docs/specs/012-collaboration/comment-mentions.md "Reading a mention".
  it("takes nobody's ids with the comments a copy by anyone but the owner carries", async () => {
    addCard('d1');
    const thread = startThread({
      id: 'thread-2',
      home: 'd1',
      card: { projectId: 'd1', itemId: 'i1', key: 1 },
      comment: {
        id: 'c1',
        text: '@robin',
        createdAt: 1,
        authorName: 'Ada',
        authorColor: '#000000',
        authorId: 'acct-ada',
        mentions: [{ userId: 'acct-robin', memberId: 'mem-1', name: 'Robin', handle: 'robin' }],
      },
      now: 1,
    });
    await insertThread((now.db as SqliteD1).env, thread, () => {});
    const cut = await planRoom(now.env, 'd1').exportCopy(null, {
      by: 'reader',
      code: null,
      ip: null,
    });
    expect(cut?.copy.threads).toHaveLength(1);
    expect(JSON.stringify(cut?.copy)).not.toMatch(/acct-|mem-1/);
    const own = await planRoom(now.env, 'd1').exportCopy(null, {
      by: AUTHOR,
      code: null,
      ip: null,
    });
    expect(JSON.stringify(own?.copy)).toContain('acct-robin');
  });
});
