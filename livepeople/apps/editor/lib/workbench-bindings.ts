// The shared editor code, told it is running in livepeople. Every route's root calls it before that code runs.
import { helpPathTelemetryId } from '@livepeople/help-registry/telemetry';
import { configureWorkbench } from '@liveworkspace/workbench/bindings';
import { runningStaleBuild } from '@liveworkspace/workbench/lib/server-release';
import { apiFetch, apiHeaders, currentBearer, expectOk, expectOkVoid } from './api/core';
import { sharedTrack } from './telemetry';
import { readUserPreferences } from './user-preferences';
import {
  APP_RECOVERY_FLAG,
  DEBUG_STORAGE_KEY,
  OPEN_SETTINGS_EVENT,
  RELOAD_GUARD_KEY,
} from './workbench-keys';

export function bindWorkbench(): void {
  configureWorkbench({
    track: sharedTrack,
    debugKey: DEBUG_STORAGE_KEY,
    reloadGuardKey: RELOAD_GUARD_KEY,
    appRecoveryFlag: APP_RECOVERY_FLAG,
    runningStaleBuild,
    readPreferences: readUserPreferences,
    api: { fetch: apiFetch, headers: apiHeaders, expectOk, expectOkVoid, currentBearer },
    openSettingsEvent: OPEN_SETTINGS_EVENT,
    helpPathTelemetryId,
    // What only a canvas or tabs use; a person has neither.
    zoomMax: () => 1,
    formatLogScope: 'person',
    panelLayoutEvent: 'livepeople:panel-layout-changed',
    panelPresenceEvent: 'livepeople:panel-presence',
    startQueryKey: 'livepeople:v2:start-query',
    hideCursorsKey: 'livepeople:v2:hide-cursors',
    splitViewPairPrefix: 'livepeople:v2:split-view-pair:',
    splitViewFractionKey: 'livepeople:v2:split-view-fraction',
    emptyCardDismissedKey: 'livepeople:v2:empty-card-dismissed',
    formatConfigKey: 'livepeople:v2:format-config',
    spotlightConfigKey: 'livepeople:v2:spotlight-config',
    lastPageStorageKey: 'livepeople:v2:last-page',
  });
}
