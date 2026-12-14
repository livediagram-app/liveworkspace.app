import { OFFLINE_OWNER_ID } from './offline/offline-store';

// Whether a listed document is saved only in this browser (docs/specs/013-workspace/explorer-structure.md#offline):
// Offline Mode's documents are the reader's own, exactly like one in My Work, and live somewhere else, which the
// Offline pill says.
export function isInThisBrowser(doc: { ownerId: string }): boolean {
  return doc.ownerId === OFFLINE_OWNER_ID;
}
