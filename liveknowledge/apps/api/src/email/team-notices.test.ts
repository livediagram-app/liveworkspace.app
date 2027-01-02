import { describeCommentEmails } from '@liveworkspace/api-core/testing/comment-emails-suite';
import { describeOwnSpaceNotices } from '@liveworkspace/api-core/testing/own-space-notices-suite';
import { describeTeamNotices } from '@liveworkspace/api-core/testing/team-notices-suite';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';
import {
  teamNotices,
  BOB,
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
  app: 'liveknowledge',
  noun: 'knowledgebase',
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

describe('the due day of an action assigned', () => {
  const { sent, assign } = teamNotices(notices);
  it('names a due day when the action has one, and none when it has none (Work Tracker 1487)', async () => {
    expect((await assign({ assigneeUserId: BOB, due: '2026-12-03' })).status).toBe(202);
    expect(sent()[0]!.html).toContain(
      '<strong>Ship it</strong>, due <strong>3 December 2026</strong>.',
    );
    // An overdue day is still the day it names: the email has no clock of the reader's.
    expect(
      (await assign({ assigneeUserId: BOB, actionName: 'Late', due: '2026-11-20' })).status,
    ).toBe(202);
    expect(sent()[1]!.html).toContain('due <strong>20 November 2026</strong>');
    expect((await assign({ assigneeUserId: BOB, actionName: 'Whenever', due: '' })).status).toBe(
      202,
    );
    expect(sent()[2]!.html).toContain('<strong>Whenever</strong>.');
    expect(sent()[2]!.html).not.toContain(', due');
  });

  it('refuses a due that is no calendar day', async () => {
    expect((await assign({ assigneeUserId: BOB, due: '3 Dec' })).status).toBe(400);
    expect((await assign({ assigneeUserId: BOB, due: 20261203 })).status).toBe(400);
    expect(sent()).toEqual([]);
  });
});

describeOwnSpaceNotices({ ...notices, testShareLink, commented });
