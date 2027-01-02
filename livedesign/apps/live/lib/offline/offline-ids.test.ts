import { describeOfflineIds } from '@liveworkspace/editor-suites/offline-ids-suite';
import { APP_ITEMS } from '@liveworkspace/sites';
import {
  __setOfflineBackend,
  isOfflineId,
  isOfflineIdSync,
  OfflineDesignMissingError,
  offlineDeleteDesign,
  offlinePutRecord,
  offlineSaveDesignMeta,
  offlineSaveTab,
} from './offline-store';
import * as kit from './offline-test-utils';

// docs/specs/006-design/offline-mode.md "Persistence architecture", over this editor's own store.
describeOfflineIds({
  kit,
  channel: APP_ITEMS.livedesign.offlineStore.db,
  __setOfflineBackend,
  isOfflineId,
  isOfflineIdSync,
  MissingError: OfflineDesignMissingError,
  offlineDeleteItem: offlineDeleteDesign,
  offlinePutRecord,
  offlineSaveItemMeta: offlineSaveDesignMeta,
  offlineSaveTab,
});
