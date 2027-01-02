import { describeOfflineIds } from '@liveworkspace/editor-suites/offline-ids-suite';
import { APP_ITEMS } from '@liveworkspace/sites';
import {
  __setOfflineBackend,
  isOfflineId,
  isOfflineIdSync,
  OfflineSiteMissingError,
  offlineDeleteSite,
  offlinePutRecord,
  offlineSaveSiteMeta,
  offlineSaveTab,
} from './offline-store';
import * as kit from './offline-test-utils';

// docs/specs/006-site/offline-mode.md "Persistence architecture", over this editor's own store.
describeOfflineIds({
  kit,
  channel: APP_ITEMS.livesites.offlineStore.db,
  __setOfflineBackend,
  isOfflineId,
  isOfflineIdSync,
  MissingError: OfflineSiteMissingError,
  offlineDeleteItem: offlineDeleteSite,
  offlinePutRecord,
  offlineSaveItemMeta: offlineSaveSiteMeta,
  offlineSaveTab,
});
