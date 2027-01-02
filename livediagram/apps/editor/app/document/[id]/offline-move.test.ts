// @vitest-environment jsdom
import { describeOfflineMove } from '@liveworkspace/editor-suites/offline-move-suite';
import { vi } from 'vitest';
import { memBackend, testRecord } from '@/lib/offline/offline-test-utils';

// docs/specs/006-document/offline-mode.md "Edits made while it moves".

vi.mock('@liveworkspace/workbench/lib/api/tab-draft-store', async () =>
  (await import('@liveworkspace/editor-suites/offline-move-suite')).tabDraftStoreMock(),
);

describeOfflineMove({
  items: 'documents',
  noun: 'document',
  open: async () => {
    const tabs = await import('@/lib/api/tabs');
    return {
      tabs,
      close: tabs.flushDocumentSavesBeacon,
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
