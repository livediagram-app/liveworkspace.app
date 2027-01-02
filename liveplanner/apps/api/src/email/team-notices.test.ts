import { describeCommentEmails } from '@liveworkspace/api-core/testing/comment-emails-suite';
import { describeOwnSpaceNotices } from '@liveworkspace/api-core/testing/own-space-notices-suite';
import { describeTeamNotices } from '@liveworkspace/api-core/testing/team-notices-suite';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';
import {
  teamNotices,
  BOB,
  mention,
  OWNER,
  person,
  TEAM,
  type NoticeComment,
} from '@liveworkspace/api-core/testing/team-notices-kit';
import { describe, expect, it, vi } from 'vitest';
vi.mock('../person/profiles', () => import('../test-profiles'));
vi.mock('../index-service', async (original) => {
  const { testIndexFor, testRequestGrant } = await import('../test-sqlite-d1');
  return {
    ...(await original<typeof import('../index-service')>()),
    indexFor: testIndexFor,
    requestGrant: testRequestGrant,
  };
});
vi.mock('./client', async (original) => ({
  ...(await original<typeof import('./client')>()),
  sendEmail: vi.fn(async () => ({ sent: true })),
}));

import type { Comment } from '@liveplanner/project';
import type { ItemResponse } from '@liveplanner/api-schema';
import { clearTestProfiles, setTestProfile } from '../test-profiles';
import { ACCOUNTS_ON, INDEX_ON, stubAccounts, type FakeAccounts } from '../test-accounts';
import { sqliteD1, testShareLink } from '../test-sqlite-d1';
import { makeTestRouteContext } from '../routes/test-route-context';
import { handleProjects } from '../routes/projects';
import { handleInternalItems } from '../routes/internal-items';
import { afterChangeset } from '../changesets/after';
import { sendEmail } from './client';
import { notifyMentions, notifyMilestone } from './notifications';

const fakeEmail = () => ({ send: vi.fn(async () => ({ messageId: 'm' })) }) as unknown as SendEmail;

let fake: FakeAccounts;

const notices = {
  item: 'project',
  store: 'plan',
  app: 'liveplanner',
  noun: 'plan',
  handleItems: handleProjects,
  handleInternalItems,
  makeTestRouteContext,
  startAccounts: () => {
    fake = stubAccounts();
    clearTestProfiles();
    return {
      calls: fake.calls,
      teamPeople: fake.teams,
      made: fake.planCounts,
      email: (person: string, email: string) => fake.emails.set(person, email),
      switches: (
        person: string,
        prefs: { all: Record<string, boolean>; app: Record<string, boolean> },
      ) => fake.settings.set(person, prefs),
      seen: (person: string) => fake.sightings.add(person),
    };
  },
  setProfile: (person: string, name: string) => setTestProfile(person, name),
  startStore: () =>
    sqliteD1({ ...ACCOUNTS_ON, ...INDEX_ON, EMAIL: fakeEmail(), APP_BASE_URL: 'https://app.test' }),
  noticeKey: 'lp-key',
  sendEmail: vi.mocked(sendEmail),
};

// A Sheet cell's: canvas elements take no comment (docs/specs/026-plan/plan-mode.md).
const commented = (comment: NoticeComment) => ({
  id: 'e1',
  type: 'shape',
  shape: 'plan-sheet',
  x: 0,
  y: 0,
  width: 10,
  height: 10,
  cellComments: { 'row001:cola01': { comments: [comment], resolved: false } },
});

describeCommentEmails({ ...notices, afterChangeset, commented });

describeTeamNotices({
  cpu: { cpuBudgetMs, cpuNowMs },
  ...notices,
  joinedKind: 'ProjectJoined',
  joinSwitch: 'notifyProjectJoin',
  notifyMilestone,
  notifyMentions,
  testShareLink,
  commented,
});

describe('an approval request (the index’s approval_requested notice)', () => {
  const { accounts, sent, notice } = teamNotices(notices);
  const asked = {
    type: 'approval_requested',
    approvalId: 'ap_1',
    requesterId: OWNER,
    requesterName: 'Owen',
    approverIds: [BOB, 'guest_x'],
    itemTitle: 'Roadmap',
    note: 'Check the dates',
    due: '2026-11-20',
  };

  it('emails each approver with an account, opening the plan', async () => {
    expect((await notice('d1', asked)).status).toBe(202);
    expect(sent()).toEqual([
      expect.objectContaining({
        to: 'bob@x.test',
        kind: 'ApprovalRequested',
        subject: 'Owen asked you to approve Roadmap',
      }),
    ]);
    expect(sent()[0]!.html).toContain('https://app.test/project/d1');
  });

  it('respects the approver’s Actions Assigned to Me switch', async () => {
    accounts().switches(BOB, { all: { notifyActionAssigned: false }, app: {} });
    expect((await notice('d1', asked)).status).toBe(202);
    expect(sent()).toEqual([]);
  });
});

describe('someone joined my plan, at each level', () => {
  const { db, notice } = teamNotices(notices);
  it('counts each first visit as Project·Joined by the link level', async () => {
    db().env.TELEMETRY_ENABLED = 'true';
    db().env.TELEMETRY_KEY = 'k';
    await notice('d1', { type: 'joined', personId: BOB, level: 'edit' });
    await notice('d1', { type: 'joined', personId: 'guest_x', level: 'participate' });
    expect(fake.telemetry).toEqual([
      { category: 'Project', action: 'Joined', type: 'Edit' },
      { category: 'Project', action: 'Joined', type: 'Participate' },
    ]);
  });
});

describe('a mention in a plan', () => {
  const { db, accounts, sent, route } = teamNotices(notices);
  it('a card thread’s comment emails each teammate it mentions, once, and opens the card on it', async () => {
    const item = (
      await (
        await route('POST', '/api/projects/d1/items', {
          body: { type: 'task', fields: { title: 'A' } },
        })
      ).json<ItemResponse>()
    ).item;
    const res = await route('POST', `/api/projects/d1/items/${item.id}/threads`, {
      body: {
        text: '@bob @inv look',
        mentions: [mention(BOB), mention(null, 'm-inv'), mention('user_stranger'), mention(OWNER)],
      },
    });
    expect(res.status).toBe(201);
    const threadId = (await res.json<{ thread: { id: string } }>()).thread.id;
    expect(
      sent()
        .map((e) => [e.to, e.kind])
        .sort(),
    ).toEqual([
      ['bob@x.test', 'Mentioned'],
      ['inv@x.test', 'Mentioned'],
    ]);
    expect(sent()[0]!.html).toContain(
      `#item=${encodeURIComponent(item.id)}&amp;thread=${threadId}`,
    );
    expect(sent()[0]!.subject).toBe('Owen mentioned you in Roadmap');
  });

  it('a card comment that mentions the plan’s owner sends them the mention alone', async () => {
    const { item } = await (
      await route('POST', '/api/projects/d1/items', {
        body: { type: 'task', fields: { title: 'A' } },
      })
    ).json<ItemResponse>();
    const start = (mentions: unknown[]) =>
      route('POST', `/api/projects/d1/items/${item.id}/threads`, {
        body: { text: 'look', mentions },
        as: BOB,
      });
    expect((await start([mention(OWNER)])).status).toBe(201);
    expect((await start([])).status).toBe(201);
    expect(sent().map((e) => [e.to, e.kind])).toEqual([
      ['owner@x.test', 'Mentioned'],
      ['owner@x.test', 'CommentNotification'],
    ]);
  });

  it('holds a sender to the hourly cap across every plan, each in its own Durable Object', async () => {
    const people = Array.from({ length: 80 }, (_, i) =>
      person(`m-${i}`, null, `p${i}@x.test`, 'invited'),
    );
    accounts().teamPeople.set(TEAM, [person('m-owner', OWNER, 'owner@x.test'), ...people]);
    // A second plan: its own SQLite, the same people's stores.
    const other = sqliteD1({
      ...ACCOUNTS_ON,
      ...INDEX_ON,
      EMAIL: fakeEmail(),
      APP_BASE_URL: 'https://app.test',
    });
    const comment = (id: string, from: number) =>
      ({
        id,
        text: 'all of you',
        createdAt: 1,
        authorName: 'Owen',
        authorColor: '#000',
        mentions: people.slice(from, from + 20).map((p) => mention(null, p.id)),
      }) as Comment;
    await notifyMentions(db().env, {
      plan: { id: 'd1', name: 'Roadmap', teamId: TEAM },
      authorId: OWNER,
      comments: [comment('c0', 0), comment('c1', 20)],
    });
    await notifyMentions(other.env, {
      plan: { id: 'd2', name: 'Launch', teamId: TEAM },
      authorId: OWNER,
      comments: [comment('c2', 40), comment('c3', 60)],
    });
    expect(sent()).toHaveLength(60);
  });
});

describeOwnSpaceNotices({ ...notices, testShareLink, commented });
