// @vitest-environment jsdom
import { describeLoadRecovery } from '@liveworkspace/editor-suites/identity-bootstrap-recovery-suite';
import { vi } from 'vitest';

// docs/specs/007-editor/load-recovery.md "The load always ends".

const { kit, suite } = vi.hoisted(() => ({
  kit: () => import('@liveworkspace/editor-suites/identity-bootstrap-kit'),
  suite: () => import('@liveworkspace/editor-suites/identity-bootstrap-recovery-suite'),
}));
vi.mock('@/lib/api-client', async () => (await kit()).apiClientMock('design'));
vi.mock('@/lib/local-identity', async () => (await suite()).localIdentityMock());
vi.mock('@/lib/guest-identity', () => ({
  ensureGuestIdentity: async () => ({ id: 'guest-1' }),
}));
vi.mock('@/lib/daily-return', () => ({ trackDailyReturn: () => {} }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('./seed-fetched-design', async () => (await suite()).seedFetchedMock('design'));
vi.mock('@/lib/timing', async () => (await suite()).timingMock('design'));

import { useIdentityBootstrap } from './useIdentityBootstrap';
import { AUTO_RELOAD_KEY, LOAD_TIMEOUT_MS, resetLoadProgressForTests } from '@/lib/load-progress';
import { track } from '@/lib/telemetry';

describeLoadRecovery({
  noun: 'design',
  useIdentityBootstrap,
  resetLoadProgressForTests,
  AUTO_RELOAD_KEY,
  LOAD_TIMEOUT_MS,
  track: vi.mocked(track),
  timedOutLabel: 'DesignLoad.TimedOut.Design',
});
