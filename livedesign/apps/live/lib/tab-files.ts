// The files a tab's photo and 3D model pages name (tiles, sources, masks, previews, imported meshes), in and out of
// a JSON tab export (docs/specs/020-import-export/README.md "Photo and model files"). An export reads each through
// the tab, as the canvas does; an import stores each for the tab it lands on before anything is replaced, so a page
// never lands naming a file the store does not have.
import { PHOTO_BLOB_TYPES, sniffsAs, type PhotoBlobEntry } from '@livedesign/api-schema';
import type { ExportedTabFile, Tab } from '@livedesign/design';
import { blobIdOf, PHOTO_BLOB_MAX_BYTES, PHOTO_HAS_MAX_IDS } from '@livedesign/photo-engine';
import { blobToDataUrl } from '@liveworkspace/workbench/lib/blob-data-url';
import { tabBlobIds } from './offline/offline-blob-moves';
import { isOfflineId } from './offline/offline-ids';
import {
  adoptBlobs,
  blobsHeld,
  fetchBlob,
  PhotoBlobError,
  uploadBlobs,
  type PhotoBlobScope,
} from './photo-editor/blob-client';
import { batchesOf, photoUploads } from './photo-editor/upload-queue';

/** The most bytes of files one JSON file carries: past it, reading the file back would ask too much of a browser. */
export const TAB_FILES_MAX_BYTES = 200 * 1000 * 1000;
/** The most bytes of a JSON file an import reads: a full TAB_FILES_MAX_BYTES in base64, and the tab beside it. */
export const TAB_IMPORT_MAX_BYTES = 300 * 1000 * 1000;
const READS_AT_ONCE = 6;

const isBlobType = (type: string): type is PhotoBlobEntry['type'] =>
  PHOTO_BLOB_TYPES.some((t) => t === type);

export type TabFilesRead = { files: ExportedTabFile[]; missing: number };

/** Every file the tab names, read for an export; `missing` counts those that could not be read or did not fit. */
export async function readTabFiles(tab: Tab, scope: PhotoBlobScope | null): Promise<TabFilesRead> {
  const ids = tabBlobIds(tab);
  const read = new Map<string, ExportedTabFile>();
  let bytes = 0;
  let next = 0;
  const worker = async () => {
    while (next < ids.length) {
      const id = ids[next++]!;
      // Painted a moment ago and still on its way to the store: the bytes are here.
      const waiting = photoUploads.pendingEntry(tab.id, id);
      const blob = waiting
        ? new Blob([waiting.bytes as Uint8Array<ArrayBuffer>], { type: waiting.type })
        : scope
          ? await fetchBlob(scope, tab.id, id).catch(() => null)
          : null;
      if (!blob || !isBlobType(blob.type) || bytes + blob.size > TAB_FILES_MAX_BYTES) continue;
      bytes += blob.size;
      const url = await blobToDataUrl(blob);
      read.set(id, { id, type: blob.type, data: url.slice(url.indexOf(',') + 1) });
    }
  };
  await Promise.all(Array.from({ length: Math.min(READS_AT_ONCE, ids.length) }, worker));
  // In the tab's own order, whichever read finished first.
  const files = ids.flatMap((id) => read.get(id) ?? []);
  return { files, missing: ids.length - files.length };
}

export const tabFileCount = (tab: Tab): number => tabBlobIds(tab).length;

// One file of an import's list, or null for anything the store would refuse: it is checked here first, so one bad
// entry never refuses the batch it would have been sent in.
async function entryOf(raw: unknown, wanted: ReadonlySet<string>): Promise<PhotoBlobEntry | null> {
  if (!raw || typeof raw !== 'object') return null;
  const { id, type, data } = raw as Partial<Record<keyof ExportedTabFile, unknown>>;
  if (typeof id !== 'string' || typeof type !== 'string' || typeof data !== 'string') return null;
  if (!wanted.has(id) || !isBlobType(type)) return null;
  if (data.length > Math.ceil(PHOTO_BLOB_MAX_BYTES / 3) * 4) return null;
  let bytes: Uint8Array;
  try {
    bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
  if (bytes.length === 0 || !sniffsAs(bytes, type) || (await blobIdOf(bytes)) !== id) return null;
  return { id, type, bytes };
}

const chunks = <T>(list: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) =>
    list.slice(i * size, (i + 1) * size),
  );

type StoredFiles = { ok: true; missing: number } | { ok: false; error: string };

const STORE_FAILED =
  "Couldn't store this tab's photo and model files. Nothing was imported; try again.";

/**
 * An imported tab's files stored for `tabId`, the tab it lands on: those the export carries are uploaded, one it does
 * not carry is taken from the tab it came from when that is a tab of this design. `missing` counts the ones found
 * nowhere. Not ok when the store refuses or cannot be reached: the import then changes nothing.
 */
export async function storeTabFiles(
  tab: Tab,
  files: unknown,
  tabId: string,
  scope: PhotoBlobScope | null,
): Promise<StoredFiles> {
  const wanted = new Set(tabBlobIds(tab));
  if (wanted.size === 0) return { ok: true, missing: 0 };
  const named = wanted.size;
  if (!scope) return { ok: true, missing: named };
  try {
    for (const ids of chunks([...wanted], PHOTO_HAS_MAX_IDS))
      for (const id of await blobsHeld(scope, tabId, ids)) wanted.delete(id);
    const entries: PhotoBlobEntry[] = [];
    for (const raw of Array.isArray(files) ? files : []) {
      const entry = await entryOf(raw, wanted);
      if (!entry) continue;
      wanted.delete(entry.id);
      entries.push(entry);
    }
    for (const batch of batchesOf(entries)) await uploadBlobs(scope, tabId, batch);
    // Copied text carries no files: the tab it was copied from, when it is one of this design's, still holds them.
    // An Offline Mode design's are this browser's, whichever tab named them, so what it holds was counted above.
    if (wanted.size > 0 && tab.id !== tabId && !(await isOfflineId(scope.designId)))
      for (const ids of chunks([...wanted], PHOTO_HAS_MAX_IDS))
        for (const id of await adopted(scope, tabId, tab.id, ids)) wanted.delete(id);
    return { ok: true, missing: wanted.size };
  } catch (err) {
    console.warn('[import] tab files not stored', { tabId, error: String(err) });
    const code = err instanceof PhotoBlobError ? err.code : null;
    // A server with no photo store still takes the rest of the tab.
    if (code === 'photos_unavailable') return { ok: true, missing: named };
    if (code === 'photo_full')
      return {
        ok: false,
        error:
          "This tab's photo and model files are more than one tab can hold here. Nothing was imported.",
      };
    return { ok: false, error: STORE_FAILED };
  }
}

// The ids the source tab gave; none when it is not a tab of this design, or is gone.
async function adopted(
  scope: PhotoBlobScope,
  tabId: string,
  fromTabId: string,
  ids: readonly string[],
): Promise<Iterable<string>> {
  try {
    return await adoptBlobs(scope, tabId, { designId: scope.designId, tabId: fromTabId }, ids);
  } catch (err) {
    if (err instanceof PhotoBlobError && (err.status === 403 || err.status === 404)) return [];
    throw err;
  }
}

/** What an export's or an import's missing files mean for the person, one line. */
export function missingFilesLine(missing: number, side: 'export' | 'import'): string {
  const files = missing === 1 ? '1 file' : `${missing} files`;
  return side === 'export'
    ? `${files} couldn't be added, so parts of the photo and 3D model pages will be blank when this is imported.`
    : `${files} couldn't be found, so parts of these pages are blank.`;
}
