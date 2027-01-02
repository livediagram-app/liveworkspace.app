// Offline → Cloud ("Sync Project", docs/specs/006-project/offline-mode.md "Save to server").
// Creates the cloud copy first, then removes the local one, so a network failure leaves the
// offline project intact. `apiCreateProject` does not dispatch on the offline index, so it
// always writes to the server even while the id is still registered offline.
//
// The cloud copy must hold every card and sheet before the local one goes: a create that
// resolves to an existing row (a retry after a half-finished sync) never re-seeds those stores.
// The order of it, and when it uploads again, is every editor's (@liveworkspace/workbench/lib/offline/sync-to-cloud).

import { storeAsCreates, type ItemCreate } from '@liveplanner/items';
import { threadsOnCard, withoutLegacyThread } from '@liveplanner/project';
import { recordThreads } from './offline-thread-write';
import {
  createFiled,
  createOfflineSync,
  OfflineSyncIncompleteError,
} from '@liveworkspace/workbench/lib/offline/sync-to-cloud';
import { PROJECT_CONVERSION_HEADER } from '@liveplanner/api-schema';
import { apiCreateProject } from '@/lib/api-client';
import { API_BASE, ApiError, apiDelete } from '@/lib/api/core';
import { fetchCloudItems } from '../api/items';
import { fetchCloudSheets, sheetAsCreate } from '../api/sheets';
import {
  offlineDeleteIfUnchanged,
  offlineGetRecord,
  type OfflineProjectRecord,
} from './offline-store';

export { OfflineSyncIncompleteError };

// What the upload carried, as far as a later write would change it: every edit stamps savedAt
// (tabs, name, deck, folder, card types), a card write moves itemsRev, a sheet write its rev, a comment its thread's.
// A star or an open changes neither, and needs no new upload.
export function uploadMark(rec: OfflineProjectRecord): string {
  return JSON.stringify([
    rec.savedAt,
    rec.itemsRev ?? 0,
    (rec.sheets ?? []).map((s) => [s.id, s.rev, s.updatedAt]),
    recordThreads(rec).map((t) => [t.id, t.rev, t.updatedAt]),
    rec.starterRules ?? null,
  ]);
}

// What a finished sync hands back: the (unchanged) project id (docs/specs/006-project/offline-mode.md
// "Syncing in place").
export type OfflineSyncResult = { id: string };

// The cloud copy's delete, declared as a move into this browser (docs/specs/006-project/offline-mode.md).
const deleteCloudCopy = (id: string, ownerId: string) =>
  apiDelete(`${API_BASE}/projects/${id}`, ownerId, {
    action: 'sync take back',
    extra: { [PROJECT_CONVERSION_HEADER]: 'offline' },
  });

// The creates, each carrying the threads its card is on.
function withThreads(creates: ItemCreate[], rec: OfflineProjectRecord): ItemCreate[] {
  const threads = recordThreads(rec);
  if (threads.length === 0) return creates;
  return creates.map((c) => {
    const on = c.id ? threadsOnCard(threads, rec.id, c.id) : [];
    return on.length ? { ...c, threads: on } : c;
  });
}

// Uploads the record.
async function upload(rec: OfflineProjectRecord, ownerId: string): Promise<void> {
  const tabs = rec.tabs;
  // Declare the conversion so the feed says "Synced to the Cloud" rather than
  // reporting a brand-new project (docs/specs/006-project/offline-mode.md + docs/specs/013-workspace/history.md).
  // Everything the record holds besides tabs travels too: the local copy is
  // deleted next, so a deck or placement left behind is gone for good.
  const create = (folderId: string | null) =>
    apiCreateProject(
      ownerId,
      {
        id: rec.id,
        name: rec.name,
        tabs,
        folderId,
        createdAt: rec.createdAt,
        // The item store, in each column's order (docs/specs/026-plan/items.md "Offline projects").
        // Each card with the comment threads it is on (docs/specs/026-plan/items.md "Offline projects"): the first
        // card's create brings a thread up whole, each other's puts its card on it.
        items: withThreads(storeAsCreates((rec.items ?? []).map(withoutLegacyThread)), rec),
        // And its type catalogue (docs/specs/026-plan/item-types.md "Storage and sync").
        itemTypes: rec.itemTypes ?? null,
        // The sheet store, whole (docs/specs/029-sheets/sheet-store.md "Offline projects").
        ...(rec.sheets?.length ? { sheets: rec.sheets.map(sheetAsCreate) } : {}),
        // Its template's starter rules, kept since it was made (docs/specs/026-plan/plan-templates.md "Starter rules").
        ...(rec.starterRules ? { starterRules: rec.starterRules } : {}),
      },
      { conversion: 'sync' },
    );
  await createFiled(create, rec.folderId ?? null, (err) =>
    err instanceof ApiError ? (err.code ?? null) : null,
  );
}

// True when the cloud copy holds as many cards and sheets as the record. Skips the fetch for a
// record with none (the common case: a diagram-only project).
async function cloudHoldsStores(rec: OfflineProjectRecord, ownerId: string): Promise<boolean> {
  const scope = { ownerId, projectId: rec.id, shareCode: null, tabId: null };
  const items = rec.items?.length ?? 0;
  const sheets = rec.sheets?.length ?? 0;
  if (items > 0 && (await fetchCloudItems(scope)).items.length !== items) return false;
  if (sheets > 0 && (await fetchCloudSheets(scope)).length !== sheets) return false;
  return true;
}

const sync = createOfflineSync({
  getRecord: (id) => offlineGetRecord(id),
  noun: 'project',
  deleteIfUnchanged: (id, unchanged) => offlineDeleteIfUnchanged(id, unchanged),
  upload,
  uploadMark,
  cloudHoldsStores,
  deleteCloudCopy,
});

// Callers go through ./offline-convert's saveOfflineToCloud, which refuses a second conversion of the
// same project while one runs.
export async function syncOfflineProject(
  offlineId: string,
  ownerId: string,
): Promise<OfflineSyncResult> {
  const { id } = await sync(offlineId, ownerId);
  return { id };
}
