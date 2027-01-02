import { describeCommentEmails } from '@liveworkspace/api-core/testing/comment-emails-suite';
import type { NoticeComment } from '@liveworkspace/api-core/testing/team-notices-kit';
import { describeOwnSpaceNotices } from '@liveworkspace/api-core/testing/own-space-notices-suite';
import { describeTeamNotices } from '@liveworkspace/api-core/testing/team-notices-suite';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';
import { vi } from 'vitest';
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

import { resetProfiles, seedProfile } from '../test-profiles';
import { ACCOUNTS_ENV, fakeAccounts, INDEX_ENV } from '../test-accounts';
import { sqliteD1, testShareLink } from '../test-sqlite-d1';
import { makeTestRouteContext } from '../routes/test-route-context';
import { handleDesigns } from '../routes/designs';
import { handleInternalItems } from '../routes/internal-items';
import { afterChangeset } from '../changesets/after';
import { sendEmail } from './client';
import { notifyMentions, notifyMilestone } from './notifications';

const notices = {
  item: 'design',
  app: 'livedesign',
  noun: 'design',
  handleItems: handleDesigns,
  handleInternalItems,
  makeTestRouteContext,
  startAccounts: () => {
    const fake = fakeAccounts();
    vi.stubGlobal('fetch', fake.fetch);
    resetProfiles();
    return {
      calls: fake.calls,
      teamPeople: fake.teamPeople,
      made: fake.designCounts,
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
  joinedKind: 'DesignJoined',
  joinSwitch: 'notifyDesignJoin',
  notifyMilestone,
  notifyMentions,
  testShareLink,
  commented,
});

describeOwnSpaceNotices({ ...notices, testShareLink, commented });
