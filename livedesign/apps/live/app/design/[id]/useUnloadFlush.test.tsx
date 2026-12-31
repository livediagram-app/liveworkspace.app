// @vitest-environment jsdom
import { describeUnloadFlush } from '@liveworkspace/editor-suites/unload-flush-suite';
import { vi } from 'vitest';

// docs/specs/006-design/per-tab-storage.md "Saving".

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/unload-flush-suite'));
vi.mock('@/lib/api-client', async () => (await suite()).apiClientMock('design'));
vi.mock('@/lib/design-tombstones', async () => (await suite()).tombstonesMock('design'));

import { shouldWarnOnLeave, useUnloadFlush } from './useUnloadFlush';

describeUnloadFlush({
  noun: 'design',
  useUnloadFlush,
  shouldWarnOnLeave,
  claimsPictures: true,
});
