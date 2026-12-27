// The pixels a photo or model tab names, stored apart from it (docs/specs/031-photo/photo-store.md "Offline Mode
// designs"), as the last edits of a closing page need to know them (docs/specs/006-design/offline-mode.md "The last
// edits as the page goes"). The store is loaded where no photo is, so the upload queue tells it what is on its way.
import type { Tab } from '@livedesign/design';

let onTheWay: (tabId: string) => boolean = () => false;

/** The upload queue's word on a tab: whether some of its files are not stored yet. */
export function setFilesOnTheWay(ask: (tabId: string) => boolean): void {
  onTheWay = ask;
}

const hasFiles = (tab: Tab): boolean => !!(tab.photos || tab.models);

export const tabFiles = {
  onTheWay: (tab: Tab): boolean => hasFiles(tab) && onTheWay(tab.id),
  /** Whether this browser holds every file `tab` names that the stored tab does not. */
  async held(tab: Tab, stored: Tab | undefined): Promise<boolean> {
    if (!hasFiles(tab)) return true;
    const [{ tabBlobIds }, { offlineBlobsHeld }] = await Promise.all([
      import('./offline-blob-moves'),
      import('../photo-editor/offline-blobs'),
    ]);
    const had = new Set(stored ? tabBlobIds(stored) : []);
    const fresh = tabBlobIds(tab).filter((id) => !had.has(id));
    return fresh.length === 0 || (await offlineBlobsHeld(fresh)).size === fresh.length;
  },
};
