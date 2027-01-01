// @vitest-environment jsdom
import { describeWorkbenchOpen } from '@liveworkspace/editor-suites/identity-bootstrap-workbench-suite';
import { vi } from 'vitest';

// The editor's load in a workbench (docs/specs/013-workspace/blueprints/workbench-embeds.md "The editor
// in a workbench", I9).

const { kit, suite } = vi.hoisted(() => ({
  kit: () => import('@liveworkspace/editor-suites/identity-bootstrap-kit'),
  suite: () => import('@liveworkspace/editor-suites/identity-bootstrap-workbench-suite'),
}));
vi.mock('@/lib/api-client', async () => (await kit()).apiClientMock('project'));
vi.mock('@/lib/guest-identity', async () => (await suite()).guestIdentityMock());
vi.mock('@/lib/daily-return', () => ({ trackDailyReturn: () => {} }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('./seed-fetched-project', async () => (await suite()).seedFetchedMock('project'));

import { useIdentityBootstrap } from './useIdentityBootstrap';
import { ProjectTrashedError } from '@/lib/project-trashed';
import { resetLoadProgressForTests } from '@/lib/load-progress';

describeWorkbenchOpen({
  noun: 'project',
  useIdentityBootstrap,
  resetLoadProgressForTests,
  ItemTrashedError: ProjectTrashedError,
  sharedLoadId: ['doc-1'],
});
