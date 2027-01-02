// The shared telemetry client under livemanage's name and its closed list of words
// (livemanage/docs/specs/017-telemetry/telemetry.md).
import type { TelemetryAction, TelemetryCategory } from '@livemanage/api-schema';
import { timingType } from '@liveworkspace/api-schema/timing-telemetry';
import {
  createSiteTrack,
  createTelemetryEmitter as createEmitter,
  createTiming,
  type TelemetryEmitter as Emitter,
} from '@liveworkspace/telemetry-client';

export const TELEMETRY_APP = 'livemanage.app';
export type TelemetryEmitter = Emitter<TelemetryCategory, TelemetryAction>;

// The editor's own preferences key: an opt-out made there holds on every page, so it never changes.
export const USER_PREFERENCES_STORAGE_KEY = 'livemanage:user-preferences:v1';

export const siteTrack: TelemetryEmitter['track'] = createSiteTrack<
  TelemetryCategory,
  TelemetryAction
>({ app: TELEMETRY_APP, storageKey: USER_PREFERENCES_STORAGE_KEY });

export const createTelemetryEmitter = createEmitter<TelemetryCategory, TelemetryAction>;

export const { reportTiming, startTiming } = createTiming(timingType);
