// The editor's timings (docs/specs/017-telemetry/timing-telemetry.md): the editors' one plumbing
// (@liveworkspace/workbench/lib/editor-timing), bound to this product's metrics. TimingTelemetryBoot registers the track.
import { createEditorTiming } from '@liveworkspace/workbench/lib/editor-timing';
import type { EditorTimingMetric } from '@livedesign/api-schema';
import { startTiming } from '@livedesign/telemetry-client';

export const {
  setTimingTrack,
  startEditorTiming,
  sampleSaveTiming,
  documentLoadOrigin: designLoadOrigin,
  noteDocumentLoadEnded: noteDesignLoadEnded,
  resetTimingForTests,
} = createEditorTiming<EditorTimingMetric>(startTiming);
