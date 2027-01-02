import { describeOfflineIds } from '@liveworkspace/editor-suites/offline-ids-suite';
import { APP_ITEMS } from '@liveworkspace/sites';
import {
  __setOfflineBackend,
  isOfflineId,
  isOfflineIdSync,
  OfflineDocumentMissingError,
  offlineDeleteDocument,
  offlinePutRecord,
  offlineSaveDocumentMeta,
  offlineSaveTab,
} from './offline-store';
import * as kit from './offline-test-utils';

// docs/specs/006-document/offline-mode.md "Persistence architecture", over this editor's own store.
describeOfflineIds({
  kit,
  channel: APP_ITEMS.livedocuments.offlineStore.db,
  __setOfflineBackend,
  isOfflineId,
  isOfflineIdSync,
  MissingError: OfflineDocumentMissingError,
  offlineDeleteItem: offlineDeleteDocument,
  offlinePutRecord,
  offlineSaveItemMeta: offlineSaveDocumentMeta,
  offlineSaveTab,
});
