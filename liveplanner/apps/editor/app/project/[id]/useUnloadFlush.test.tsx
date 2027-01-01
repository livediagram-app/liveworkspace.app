// @vitest-environment jsdom
import { describeUnloadFlush } from '@liveworkspace/editor-suites/unload-flush-suite';
import { vi } from 'vitest';

// docs/specs/006-project/per-tab-storage.md "Saving".

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/unload-flush-suite'));
vi.mock('@/lib/api-client', async () => (await suite()).apiClientMock('project'));
vi.mock('@/lib/project-tombstones', async () => (await suite()).tombstonesMock('project'));

import { shouldWarnOnLeave, useUnloadFlush } from './useUnloadFlush';

describeUnloadFlush({
  noun: 'project',
  useUnloadFlush,
  shouldWarnOnLeave,
  claimsPictures: false,
});
