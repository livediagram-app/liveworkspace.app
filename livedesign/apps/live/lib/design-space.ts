import { OFFLINE_OWNER_ID } from './offline/offline-store';

// Whether a listed design is saved only in this browser (Offline Mode,
// docs/specs/013-workspace/explorer-structure.md#offline-designs): the reader's own, exactly like one in
// My Work; it just lives somewhere else, which the Offline pill says.

export function isInThisBrowser(doc: { ownerId: string }): boolean {
  return doc.ownerId === OFFLINE_OWNER_ID;
}
