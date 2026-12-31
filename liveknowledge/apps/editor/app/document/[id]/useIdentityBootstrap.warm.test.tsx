// @vitest-environment jsdom
import { describeWarmOpen } from '@liveworkspace/editor-suites/identity-bootstrap-warm-suite';
import { vi } from 'vitest';

// docs/specs/006-document/offline-mode.md "Warm open of a cloud document".

const { kit, suite } = vi.hoisted(() => ({
  kit: () => import('@liveworkspace/editor-suites/identity-bootstrap-kit'),
  suite: () => import('@liveworkspace/editor-suites/identity-bootstrap-warm-suite'),
}));
vi.mock('@/lib/api-client', async () => (await kit()).apiClientMock('document'));
vi.mock('@/lib/editor-deferred-code', async () => (await suite()).deferredCodeMock());
vi.mock('@/lib/last-seen', async () => (await suite()).lastSeenMock());
vi.mock('@liveworkspace/workbench/lib/warm-open', async (original) =>
  (await suite()).warmOpenMock(original),
);
vi.mock('@/lib/signed-in-hint', async () => (await suite()).signedInHintMock());
vi.mock('@/lib/guest-identity', () => ({ ensureGuestIdentity: async () => ({ id: 'guest-1' }) }));
vi.mock('@/lib/offline/offline-store', async () => (await suite()).offlineStoreMock());
vi.mock('@/lib/api/document-grants', async () => (await suite()).grantsMock('document'));
vi.mock('@liveworkspace/workbench/lib/index-client', async () => (await suite()).indexClientMock());
vi.mock('@/lib/local-identity', async () => (await suite()).localIdentityMock());
vi.mock('@/lib/daily-return', () => ({ trackDailyReturn: () => {} }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@/lib/timing', async (original) => (await suite()).timingMock(original));
vi.mock('./seed-fetched-document', async () => (await suite()).seedFetchedMock('document'));

import { useIdentityBootstrap } from './useIdentityBootstrap';
import { resetLoadProgressForTests } from '@/lib/load-progress';

describeWarmOpen({
  noun: 'document',
  useIdentityBootstrap,
  resetLoadProgressForTests,
  sharedLoadId: ['doc-1'],
  waitsForCode: true,
});
