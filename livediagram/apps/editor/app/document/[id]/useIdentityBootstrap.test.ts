// @vitest-environment jsdom
import { describeWorkbenchOpen } from '@liveworkspace/editor-suites/identity-bootstrap-workbench-suite';
import { vi } from 'vitest';

// The editor's load in a workbench (docs/specs/013-workspace/blueprints/workbench-embeds.md "The editor
// in a workbench", I9).

const { kit, suite } = vi.hoisted(() => ({
  kit: () => import('@liveworkspace/editor-suites/identity-bootstrap-kit'),
  suite: () => import('@liveworkspace/editor-suites/identity-bootstrap-workbench-suite'),
}));
vi.mock('@/lib/api-client', async () => (await kit()).apiClientMock('document'));
vi.mock('@/lib/guest-identity', async () => (await suite()).guestIdentityMock());
vi.mock('@/lib/daily-return', () => ({ trackDailyReturn: () => {} }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('./seed-fetched-document', async () => (await suite()).seedFetchedMock('document'));

import { useIdentityBootstrap } from './useIdentityBootstrap';
import { DocumentTrashedError } from '@/lib/document-trashed';
import { resetLoadProgressForTests } from '@/lib/load-progress';

describeWorkbenchOpen({
  noun: 'document',
  useIdentityBootstrap,
  resetLoadProgressForTests,
  ItemTrashedError: DocumentTrashedError,
  sharedLoadId: [],
  unlisted: { community: null },
});
