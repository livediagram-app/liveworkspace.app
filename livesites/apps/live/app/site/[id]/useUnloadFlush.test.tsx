// @vitest-environment jsdom
import { describeUnloadFlush } from '@liveworkspace/editor-suites/unload-flush-suite';
import { vi } from 'vitest';

// docs/specs/006-site/per-tab-storage.md "Saving".

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/unload-flush-suite'));
vi.mock('@/lib/api-client', async () => (await suite()).apiClientMock('site'));
vi.mock('@/lib/site-tombstones', async () => (await suite()).tombstonesMock('site'));

import { shouldWarnOnLeave, useUnloadFlush } from './useUnloadFlush';

describeUnloadFlush({
  noun: 'site',
  useUnloadFlush,
  shouldWarnOnLeave,
  claimsPictures: true,
});
