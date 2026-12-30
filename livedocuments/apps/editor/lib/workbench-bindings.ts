// This editor's facts for the workbench code it runs (packages/workbench/README.md "Bindings"), handed
// over once at startup: the root providers and app/global-error.tsx call bindWorkbench at module scope,
// before anything renders.
import { configureWorkbench } from '@liveworkspace/workbench/bindings';
import { documentTrack } from '@liveworkspace/document-editor/lib/telemetry';
import { apiFetch, apiHeaders, currentBearer, expectOk, expectOkVoid } from './api/core';
import { ZOOM_MAX } from '@liveworkspace/workbench/lib/zoom-range';
import { PANEL_LAYOUT_CHANGED_EVENT } from './panel-layout';
import { runningStaleBuild } from '@liveworkspace/workbench/lib/server-release';
import { track } from './telemetry';
import { helpPathTelemetryId } from '@livedocuments/help-registry/telemetry';
import { readUserPreferences } from './user-preferences';
import {
  APP_RECOVERY_FLAG,
  DEBUG_STORAGE_KEY,
  HIDE_CURSORS_KEY,
  EMPTY_CARD_DISMISSED_KEY,
  FORMAT_CONFIG_KEY,
  OPEN_SETTINGS_EVENT,
  PANEL_PRESENCE_EVENT,
  RELOAD_GUARD_KEY,
  SPOTLIGHT_CONFIG_KEY,
  LAST_PAGE_STORAGE_KEY,
  SPLIT_VIEW_FRACTION_KEY,
  SPLIT_VIEW_PAIR_PREFIX,
  START_QUERY_KEY,
} from './workbench-keys';

export function bindWorkbench(): void {
  configureWorkbench({
    // Typed on the document editors' own events too (packages/document-editor/src/lib/telemetry.ts).
    track: documentTrack(track),
    debugKey: DEBUG_STORAGE_KEY,
    reloadGuardKey: RELOAD_GUARD_KEY,
    appRecoveryFlag: APP_RECOVERY_FLAG,
    runningStaleBuild,
    readPreferences: readUserPreferences,
    zoomMax: () => ZOOM_MAX,
    api: { fetch: apiFetch, headers: apiHeaders, expectOk, expectOkVoid, currentBearer },
    formatLogScope: 'document-format',
    panelLayoutEvent: PANEL_LAYOUT_CHANGED_EVENT,
    openSettingsEvent: OPEN_SETTINGS_EVENT,
    panelPresenceEvent: PANEL_PRESENCE_EVENT,
    startQueryKey: START_QUERY_KEY,
    hideCursorsKey: HIDE_CURSORS_KEY,
    splitViewPairPrefix: SPLIT_VIEW_PAIR_PREFIX,
    splitViewFractionKey: SPLIT_VIEW_FRACTION_KEY,
    emptyCardDismissedKey: EMPTY_CARD_DISMISSED_KEY,
    formatConfigKey: FORMAT_CONFIG_KEY,
    spotlightConfigKey: SPOTLIGHT_CONFIG_KEY,
    lastPageStorageKey: LAST_PAGE_STORAGE_KEY,
    // A page picture's Blur is made off the main thread (docs/specs/007-editor/pages-mode.md "Image backgrounds"):
    // the worker's entry sits beside this file, so the bundler builds it from here.
    blurWorker: () =>
      new Worker(new URL('./page-image-blur.worker.ts', import.meta.url), { type: 'module' }),
    helpPathTelemetryId,
  });
}
