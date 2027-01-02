import { describeOfflineIds } from '@liveworkspace/editor-suites/offline-ids-suite';
import { APP_ITEMS } from '@liveworkspace/sites';
import {
  __setOfflineBackend,
  isOfflineId,
  isOfflineIdSync,
  OfflineProjectMissingError,
  offlineDeleteProject,
  offlinePutRecord,
  offlineSaveProjectMeta,
  offlineSaveTab,
} from './offline-store';
import * as kit from './offline-test-utils';

// docs/specs/006-project/offline-mode.md "Persistence architecture", over this editor's own store.
describeOfflineIds({
  kit,
  channel: APP_ITEMS.liveplanner.offlineStore.db,
  __setOfflineBackend,
  isOfflineId,
  isOfflineIdSync,
  MissingError: OfflineProjectMissingError,
  offlineDeleteItem: offlineDeleteProject,
  offlinePutRecord,
  offlineSaveItemMeta: offlineSaveProjectMeta,
  offlineSaveTab,
});
