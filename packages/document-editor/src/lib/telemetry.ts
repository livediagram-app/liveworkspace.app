// The product's telemetry `track` as this package's code calls it: the one its editor binds to the workbench at
// startup (packages/workbench/README.md "Bindings"), typed on the events the document editors both send.
import { workbench, type WorkbenchTrack } from '@liveworkspace/workbench/bindings';

/** The events this package sends: a subset of each document product's vocabulary, so its own wider `track` fits and
 *  typecheck fails where it is bound (each editor's lib/workbench-bindings.ts) if a vocabulary drops one. */
export type DocumentTelemetryCategory =
  'Element' | 'Facilitator' | 'Folder' | 'Layer' | 'Tab' | 'Team' | 'Trash' | 'UI' | 'Version';
export type DocumentTelemetryAction =
  | 'Added'
  | 'Changed'
  | 'Cleared'
  | 'Closed'
  | 'Created'
  | 'Deleted'
  | 'Moved'
  | 'Opened'
  | 'Removed'
  | 'Renamed'
  | 'Reordered'
  | 'Restored'
  | 'Searched'
  | 'Selected'
  | 'Toggled';
export type DocumentTrack = (
  category: DocumentTelemetryCategory,
  action: DocumentTelemetryAction,
  type?: string,
) => void;

/** A product's `track`, checked against this package's events as it is handed to the workbench. */
export const documentTrack = <T extends DocumentTrack & WorkbenchTrack>(track: T): T => track;

export const track: DocumentTrack = (category, action, type) =>
  (workbench.track as DocumentTrack)(category, action, type);
