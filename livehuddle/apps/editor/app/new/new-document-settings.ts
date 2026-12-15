import type { SaveLocationId } from '@/lib/save-locations';

// Where a document made from /new goes (docs/specs/007-editor/new-document-route.md "No welcome screen"), decided by
// default at commit: nobody is asked.
export type NewDocumentSettings = {
  // Where the document is stored (docs/specs/006-document/save-locations.md): the api, or this browser only.
  saveLocation: SaveLocationId;
  // Placement (docs/specs/013-workspace/folders.md "Placement on create"): a `/new?folder=` / `?team=` context, sent
  // explicitly. Both absent without one: no choice, where a default folder may answer
  // (docs/specs/013-workspace/default-folders.md "Precedence").
  folderId?: string | null;
  teamId?: string | null;
  // The folder was the person's own choice (a /new context), so a template picked later on the start screen keeps it
  // (docs/specs/013-workspace/default-folders.md "A template picked after creation").
  placementChosen?: boolean;
  // `/new?offline=<folderId|root>` (the Explorer's New in Offline, liveworkspace/docs/specs/004-index/one-explorer.md
  // "New in Offline"): kept in this browser and filed in this local folder of Offline once made; null is Offline's root.
  // Absent for every other create.
  localFolderId?: string | null;
};
