// The editor's one `track`. Its words are a closed list (@livemanage/api-schema): nothing from a person's file is ever one.
import { isValidTelemetryEvent } from '@livemanage/api-schema';
import {
  createTelemetryEmitter,
  startTiming,
  TELEMETRY_APP,
  type TelemetryEmitter,
} from '@livemanage/ui/telemetry';
import {
  telemetryEnabledByBuild,
  telemetryServiceUrl,
  type TelemetryTrack,
} from '@liveworkspace/telemetry-client';
import { createEditorTiming } from '@liveworkspace/workbench/lib/editor-timing';
import { readUserPreferences } from './user-preferences';

let emitter: TelemetryEmitter | null = null;

export const track: TelemetryEmitter['track'] = (category, action, type) => {
  emitter ??= createTelemetryEmitter({
    url: telemetryServiceUrl(),
    app: TELEMETRY_APP,
    enabled: telemetryEnabledByBuild(),
    isOptedIn: () => readUserPreferences().telemetryEnabled !== false,
  });
  emitter.track(category, action, type);
};

/** For the shared code, which also counts what only canvases have: anything outside livemanage's own list is dropped. */
export const sharedTrack: TelemetryTrack = (category, action, type) => {
  const event = { category, action, type: type ?? null };
  if (isValidTelemetryEvent(event)) track(event.category, event.action, type);
};

export const { setTimingTrack, startEditorTiming, itemLoadOrigin, noteItemLoadEnded } =
  createEditorTiming(startTiming);
