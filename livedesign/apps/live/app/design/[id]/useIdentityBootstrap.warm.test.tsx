// @vitest-environment jsdom
import { describeWarmOpen } from '@liveworkspace/editor-suites/identity-bootstrap-warm-suite';
import { vi } from 'vitest';

// docs/specs/006-design/offline-mode.md "Warm open of a cloud design".

const { kit, suite } = vi.hoisted(() => ({
  kit: () => import('@liveworkspace/editor-suites/identity-bootstrap-kit'),
  suite: () => import('@liveworkspace/editor-suites/identity-bootstrap-warm-suite'),
}));
vi.mock('@/lib/api-client', async () => (await kit()).apiClientMock('design'));
vi.mock('@/lib/editor-deferred-code', async () => (await suite()).deferredCodeMock());
vi.mock('@/lib/last-seen', async () => (await suite()).lastSeenMock());
vi.mock('@liveworkspace/workbench/lib/warm-open', async (original) =>
  (await suite()).warmOpenMock(original),
);
vi.mock('@/lib/signed-in-hint', async () => (await suite()).signedInHintMock());
vi.mock('@/lib/guest-identity', () => ({ ensureGuestIdentity: async () => ({ id: 'guest-1' }) }));
vi.mock('@/lib/offline/offline-store', async () => (await suite()).offlineStoreMock());
vi.mock('@/lib/api/design-grants', async () => (await suite()).grantsMock('design'));
vi.mock('@liveworkspace/workbench/lib/index-client', async () => (await suite()).indexClientMock());
vi.mock('@/lib/local-identity', async () => (await suite()).localIdentityMock());
vi.mock('@/lib/daily-return', () => ({ trackDailyReturn: () => {} }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@/lib/timing', async (original) => (await suite()).timingMock(original));
vi.mock('./seed-fetched-design', async () => (await suite()).seedFetchedMock('design'));

import { useIdentityBootstrap } from './useIdentityBootstrap';
import { resetLoadProgressForTests } from '@/lib/load-progress';

describeWarmOpen({
  noun: 'design',
  useIdentityBootstrap,
  resetLoadProgressForTests,
  sharedLoadId: ['doc-1'],
  waitsForCode: true,
});
