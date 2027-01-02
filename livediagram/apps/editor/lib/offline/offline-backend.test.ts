// @vitest-environment node
import 'fake-indexeddb/auto';
import { describeOfflineBackend } from '@liveworkspace/editor-suites/offline-backend-suite';
import { offlineBackend } from './offline-backend';
import * as kit from './offline-test-utils';

// docs/specs/006-document/offline-mode.md "Where offline documents live", over this editor's own database.
describeOfflineBackend(offlineBackend, kit);
