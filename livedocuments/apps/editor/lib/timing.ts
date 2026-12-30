// The editor's timings (docs/specs/017-telemetry/timing-telemetry.md): the editors' one plumbing
// (@liveworkspace/workbench/lib/editor-timing), bound to this product's metrics. TimingTelemetryBoot registers the track.
import { createEditorTiming } from '@liveworkspace/workbench/lib/editor-timing';
import type { EditorTimingMetric } from '@livedocuments/api-schema';
import { startTiming } from '@livedocuments/telemetry-client';

export const {
  setTimingTrack,
  startEditorTiming,
  sampleSaveTiming,
  itemLoadOrigin: documentLoadOrigin,
  noteItemLoadEnded: noteDocumentLoadEnded,
  resetTimingForTests,
} = createEditorTiming<EditorTimingMetric>(startTiming);
