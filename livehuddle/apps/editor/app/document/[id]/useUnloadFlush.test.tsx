// @vitest-environment jsdom
import { describeUnloadFlush } from '@liveworkspace/editor-suites/unload-flush-suite';
import { vi } from 'vitest';

// docs/specs/006-document/per-tab-storage.md "Saving".

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/unload-flush-suite'));
vi.mock('@/lib/api-client', async () => (await suite()).apiClientMock('document'));
vi.mock('@liveworkspace/workbench/lib/document-tombstones', async () =>
  (await suite()).tombstonesMock('document'),
);

import { shouldWarnOnLeave, useUnloadFlush } from './useUnloadFlush';

describeUnloadFlush({
  noun: 'document',
  useUnloadFlush,
  shouldWarnOnLeave,
  claimsPictures: false,
});
