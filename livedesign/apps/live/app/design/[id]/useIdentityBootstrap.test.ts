// @vitest-environment jsdom
import { describeWorkbenchOpen } from '@liveworkspace/editor-suites/identity-bootstrap-workbench-suite';
import { vi } from 'vitest';

// The editor's load in a workbench (docs/specs/013-workspace/blueprints/workbench-embeds.md "The editor
// in a workbench", I9).

const { kit, suite } = vi.hoisted(() => ({
  kit: () => import('@liveworkspace/editor-suites/identity-bootstrap-kit'),
  suite: () => import('@liveworkspace/editor-suites/identity-bootstrap-workbench-suite'),
}));
vi.mock('@/lib/api-client', async () => (await kit()).apiClientMock('design'));
vi.mock('@/lib/guest-identity', async () => (await suite()).guestIdentityMock());
vi.mock('@/lib/daily-return', () => ({ trackDailyReturn: () => {} }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('./seed-fetched-design', async () => (await suite()).seedFetchedMock('design'));

import { useIdentityBootstrap } from './useIdentityBootstrap';
import { DesignTrashedError } from '@/lib/design-trashed';
import { resetLoadProgressForTests } from '@/lib/load-progress';

describeWorkbenchOpen({
  noun: 'design',
  useIdentityBootstrap,
  resetLoadProgressForTests,
  ItemTrashedError: DesignTrashedError,
  sharedLoadId: ['doc-1'],
});
