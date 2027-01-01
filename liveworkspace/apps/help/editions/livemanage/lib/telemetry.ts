import {
  errorNameToken,
  errorPageToken,
  errorTypeToken,
  pageViewPath,
  type TelemetryAction,
  type TelemetryCategory,
} from '@livemanage/api-schema';
import { createClientErrorTracking, createSiteTrack } from '@liveworkspace/telemetry-client';
import { USER_PREFERENCES_STORAGE_KEY } from '../site-facts';

// Telemetry for livemanage's help (liveworkspace/docs/specs/017-help/help-centre.md "Telemetry"): one buffer for the
// page, sent as livemanage.app, under the editor's own opt-out. `type` is a fixed word, never anything typed.
export const track = createSiteTrack<TelemetryCategory, TelemetryAction>({
  app: 'livemanage.app',
  storageKey: USER_PREFERENCES_STORAGE_KEY,
});

export const installErrorTracking = createClientErrorTracking({
  pageViewPath,
  errorPageToken,
  errorTypeToken,
  errorNameToken,
});
