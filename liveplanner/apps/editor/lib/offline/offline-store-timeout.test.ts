import { describeOfflineOpenTimeout } from '@liveworkspace/editor-suites/offline-open-timeout-suite';
import { setApiWarningReporter } from '../api/error-report';
import {
  __setOfflineBackend,
  isOfflineId,
  OFFLINE_STORE_OPEN_TIMEOUT_MS,
  offlineListProjects,
} from './offline-store';

// docs/specs/007-editor/load-recovery.md "The load always ends", over this editor's own store.
describeOfflineOpenTimeout({
  __setOfflineBackend,
  isOfflineId,
  OFFLINE_STORE_OPEN_TIMEOUT_MS,
  offlineListItems: offlineListProjects,
  setApiWarningReporter,
});
