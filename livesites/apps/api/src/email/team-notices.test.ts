import { describeCommentEmails } from '@liveworkspace/api-core/testing/comment-emails-suite';
import { describeOwnSpaceNotices } from '@liveworkspace/api-core/testing/own-space-notices-suite';
import { describeTeamNotices } from '@liveworkspace/api-core/testing/team-notices-suite';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';
import {
  teamNotices,
  BOB,
  mention,
  OWNER,
  TEAM,
  type NoticeComment,
} from '@liveworkspace/api-core/testing/team-notices-kit';
import { describe, expect, it, vi } from 'vitest';
vi.mock('../accounts/profiles', async () =>
  (await import('../test-profiles')).fakeProfilesModule(),
);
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

import type { Comment, Element } from '@livesites/design';
import { resetProfiles, seedProfile } from '../test-profiles';
import { ACCOUNTS_ENV, fakeAccounts, INDEX_ENV } from '../test-accounts';
import { sqliteD1, testShareLink } from '../test-sqlite-d1';
import { makeTestRouteContext } from '../routes/test-route-context';
import { handleSites } from '../routes/sites';
import { handleInternalItems } from '../routes/internal-items';
import { afterChangeset } from '../changesets/after';
import { sendEmail } from './client';
import { notifyMentions, notifyMilestone } from './notifications';

const notices = {
  item: 'site',
  app: 'livesites',
  noun: 'site',
  handleItems: handleSites,
  handleInternalItems,
  makeTestRouteContext,
  startAccounts: () => {
    const fake = fakeAccounts();
    vi.stubGlobal('fetch', fake.fetch);
    resetProfiles();
    return {
      calls: fake.calls,
      teamPeople: fake.teamPeople,
      made: fake.siteCounts,
      email: (person: string, email: string) => fake.accounts.set(person, { name: null, email }),
      switches: (
        person: string,
        prefs: { all: Record<string, boolean>; app: Record<string, boolean> },
      ) => fake.settings.set(person, { ...prefs, updatedAt: 1 }),
      seen: (person: string) => fake.sightings.add(person),
    };
  },
  setProfile: (person: string, name: string) => seedProfile(person, name),
  startStore: () =>
    sqliteD1({
      ...ACCOUNTS_ENV,
      ...INDEX_ENV,
      EMAIL: { send: vi.fn(async () => ({ messageId: 'm' })) },
      APP_BASE_URL: 'https://app.test',
    }),
  noticeKey: 'ld-key',
  sendEmail: vi.mocked(sendEmail),
};

const commented = (comment: NoticeComment) => ({
  id: 'e1',
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 10,
  height: 10,
  commentThread: { comments: [comment], resolved: false },
});

describeCommentEmails({ ...notices, afterChangeset, commented });

describeTeamNotices({
  cpu: { cpuBudgetMs, cpuNowMs },
  ...notices,
  joinedKind: 'SiteJoined',
  joinSwitch: 'notifySiteJoin',
  notifyMilestone,
  notifyMentions,
  testShareLink,
  commented,
});

describe('a mention in a section', () => {
  const { db, sent } = teamNotices(notices);
  it("links the email to the comment's thread: a site's section thread opens at its section", async () => {
    const comment = {
      id: 'c9',
      text: 'can you check this hero @bob',
      createdAt: Date.now(),
      authorName: 'Owen',
      authorColor: '#000',
      authorId: OWNER,
      mentions: [mention(BOB)],
    } as Comment;
    const host = {
      id: 'section-thread-hero1',
      type: 'annotation',
      commentThread: { comments: [comment], resolved: false },
    } as unknown as Element;
    await notifyMentions(db().env, {
      site: { id: 'd1', name: 'Roadmap', teamId: TEAM },
      authorId: OWNER,
      comments: [comment],
      at: { tabId: 't1', elements: [host] },
    });
    expect(sent()).toHaveLength(1);
    expect(sent()[0]!.html).toContain(
      'https://app.test/site/d1#t=t1&el=section-thread-hero1&open=comments',
    );
    expect(sent()[0]!.html).toContain('Open the Comment');
  });
});

describeOwnSpaceNotices({ ...notices, testShareLink, commented });
