// Text serialisation of a Tab: the JSON snapshot, the non-visual export format the editor's Export dialog shares
// with import. It shares nothing with a rasteriser beyond the Tab data model.

import { withCoarsePictures } from '@liveworkspace/model-core/coarse-picture';
import type { Tab } from './index';

// ---------------------------------------------------------------------
// File (JSON)
// ---------------------------------------------------------------------

// Wraps the Tab in a small envelope with a schema-version field so
// the import path (#11) can detect the format and forward-migrate
// across future schema breaks.
//
// `schemaVersion` is intentionally numeric + monotonic — when the
// Tab shape changes incompatibly we bump it; the import path checks
// `<= CURRENT` and either accepts or refuses with a clear error.
// 2: freehand points are packed (docs/specs/006-design/stroke-points.md); a version 1 file
// imports through the stored-tab migration, and an older editor refuses a version 2 file.
export const TAB_SCHEMA_VERSION = 2;

export type ExportedTabEnvelope = {
  schemaVersion: number;
  kind: 'livedesign.tab';
  exportedAt: number;
  tab: Tab;
  // The files the tab's photo and 3D model pages name (docs/specs/020-import-export/README.md "Photo and model
  // files"), in a downloaded file only. Absent from copied text, and from every file written before them.
  files?: ExportedTabFile[];
};

/** One photo tile, source, mask, preview or model mesh: its blob id, type and bytes in base64. */
export type ExportedTabFile = { id: string; type: string; data: string };

/** The envelope's text with `files` added at its end, in pieces, so a tab's photos are never one string (a browser's
 *  longest string is shorter than they can be). Text that is no JSON object is left as it is. */
export function tabTextWithFiles(text: string, files: readonly ExportedTabFile[]): string[] {
  const end = text.lastIndexOf('}');
  if (files.length === 0 || end < 0) return [text];
  const head = text.slice(0, end).trimEnd();
  const parts = [`${head}${head.endsWith('{') ? '' : ','}\n  "files": [\n`];
  files.forEach((f, i) =>
    parts.push(`    ${JSON.stringify(f)}${i < files.length - 1 ? ',' : ''}\n`),
  );
  parts.push(`  ]\n${text.slice(end)}`);
  return parts;
}

// The JSON envelope as a string — shared by the Blob download and the
// export dialog's view/copy panel, which shows the same text
// in an editable box.
export function tabToJsonText(tab: Tab): string {
  const envelope: ExportedTabEnvelope = {
    schemaVersion: TAB_SCHEMA_VERSION,
    kind: 'livedesign.tab',
    exportedAt: Date.now(),
    tab,
  };
  // A tab kept in this browser may hold an embedded file's picture from before: a file carries it coarse at most.
  return withCoarsePictures(JSON.stringify(envelope, null, 2));
}

// ---------------------------------------------------------------------
// Text serialisation of a Tab
// ---------------------------------------------------------------------

// ---------------------------------------------------------------------
// Markdown
// ---------------------------------------------------------------------
