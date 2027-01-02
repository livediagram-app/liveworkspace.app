// @vitest-environment jsdom
import { describeOfflineMove } from '@liveworkspace/editor-suites/offline-move-suite';
import { vi } from 'vitest';
import { memBackend, testRecord } from '@/lib/offline/offline-test-utils';

// docs/specs/006-design/offline-mode.md "Edits made while it moves".

vi.mock('@liveworkspace/workbench/lib/api/tab-draft-store', async () =>
  (await import('@liveworkspace/editor-suites/offline-move-suite')).tabDraftStoreMock(),
);

// The photos beside the record live in an IndexedDB of their own, which jsdom has none of.
vi.mock('@/lib/photo-editor/offline-blobs', async (real) => ({
  ...(await real<object>()),
  offlinePutBlobs: async () => {},
}));

describeOfflineMove({
  items: 'designs',
  noun: 'design',
  open: async () => {
    const tabs = await import('@/lib/api/tabs');
    return {
      tabs,
      close: tabs.flushDesignSavesBeacon,
      store: await import('@/lib/offline/offline-store'),
      convert: await import('@/lib/offline/offline-convert'),
      ...(await import('@/lib/api/core')),
      ...(await import('@liveworkspace/workbench/lib/offline/edit-rule')),
      ...(await import('./rebase-local-edits')),
    };
  },
  memBackend,
  testRecord,
});
