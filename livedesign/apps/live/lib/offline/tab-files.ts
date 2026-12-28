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

// The pages that hold a picture or a model, with the sides that place what is on the pages after them.
const picturePages = (tab: Tab): string =>
  JSON.stringify(
    (tab.pages ?? [])
      .filter((p) => p.kind === 'photo' || p.kind === 'model')
      .map(({ id, kind, fit }) => [id, kind, fit]),
  );

/** `tab` with its photos and models as the stored copy has them, for one naming pixels this browser never got; null
 *  where the rest of it would not agree with those pictures: a picture's page made, gone or resized, or an element gone
 *  (into a photo's layer, it may be, and then in neither). */
export function withPicturesAsStored(tab: Tab, stored: Tab | undefined): Tab | null {
  if (!stored || picturePages(tab) !== picturePages(stored)) return null;
  const left = new Set(tab.elements.map((el) => el.id));
  if (stored.elements.some((el) => !left.has(el.id))) return null;
  const { photos, models } = stored;
  const next: Tab = { ...tab, photos, models };
  if (!photos) delete next.photos;
  if (!models) delete next.models;
  return next;
}

export const tabFiles = {
  onTheWay: (tab: Tab): boolean => hasFiles(tab) && onTheWay(tab.id),
  /** How `tab` goes in where it names a file neither the stored tab nor this browser has; null when it names none. */
  async missing(tab: Tab, stored: Tab | undefined): Promise<typeof withPicturesAsStored | null> {
    if (!hasFiles(tab)) return null;
    const [{ tabBlobIds }, { offlineBlobsHeld }] = await Promise.all([
      import('./offline-blob-moves'),
      import('../photo-editor/offline-blobs'),
    ]);
    const had = new Set(stored ? tabBlobIds(stored) : []);
    const fresh = tabBlobIds(tab).filter((id) => !had.has(id));
    if (fresh.length === 0 || (await offlineBlobsHeld(fresh)).size === fresh.length) return null;
    return withPicturesAsStored;
  },
};
