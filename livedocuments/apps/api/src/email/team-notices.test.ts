import { describeCommentEmails } from '@liveworkspace/api-core/testing/comment-emails-suite';
import type { NoticeComment } from '@liveworkspace/api-core/testing/team-notices-kit';
import { describeOwnSpaceNotices } from '@liveworkspace/api-core/testing/own-space-notices-suite';
import { describeTeamNotices } from '@liveworkspace/api-core/testing/team-notices-suite';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';
import { vi } from 'vitest';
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

import { clearTestProfiles, setTestProfile } from '../test-profiles';
import { ACCOUNTS_ON, INDEX_ON, stubAccounts } from '../test-accounts';
import { sqliteD1, testShareLink } from '../test-sqlite-d1';
import { makeTestRouteContext } from '../routes/test-route-context';
import { handleDocuments } from '../routes/documents';
import { handleInternalItems } from '../routes/internal-items';
import { afterChangeset } from '../changesets/after';
import { sendEmail } from './client';
import { notifyMentions, notifyMilestone } from './notifications';

const notices = {
  item: 'document',
  app: 'livedocuments',
  noun: 'document',
  handleItems: handleDocuments,
  handleInternalItems,
  makeTestRouteContext,
  startAccounts: () => {
    const fake = stubAccounts();
    clearTestProfiles();
    return {
      calls: fake.calls,
      teamPeople: fake.teams,
      made: fake.documentCounts,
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
    sqliteD1({
      ...ACCOUNTS_ON,
      ...INDEX_ON,
      EMAIL: { send: vi.fn(async () => ({ messageId: 'm' })) } as unknown as SendEmail,
      APP_BASE_URL: 'https://app.test',
    }),
  noticeKey: 'ldoc-key',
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
  joinedKind: 'DocumentJoined',
  joinSwitch: 'notifyDocumentJoin',
  notifyMilestone,
  notifyMentions,
  testShareLink,
  commented,
});

describeOwnSpaceNotices({ ...notices, testShareLink, commented });
