// Cloud → Offline ("Take offline"; each product's docs/specs/006-*/offline-mode.md), the order of it. The whole item is
// downloaded and written to this browser, then the server record is DELETED (and thus any share links). The
// local write happens first so a failed delete leaves a (harmless) duplicate
// rather than nothing. What is downloaded is the product's (its lib/offline/offline-convert.ts).
import { oneConversion } from './one-conversion';
import { steadyCopy } from './steady-copy';

/** What a product binds once, at module scope: each is asked for, so a product that leaves one out does not compile. */
export type TakeOfflineConfig<Rec extends { id: string }> = {
  // The item whole as the record it becomes, and when the server last stored it. Throws rather than answer part of it.
  download: (
    itemId: string,
    ownerId: string,
    shareCode: string | null,
  ) => Promise<{ rec: Rec; savedAt: number | undefined }>;
  savedAtNow: (itemId: string, ownerId: string) => Promise<number | undefined>;
  // Whether a change of the item waits somewhere no copy the server could give holds (liveplanner's card and sheet
  // queue). Null where the editor's own save is the only one.
  changesWait: ((itemId: string, ownerId: string) => boolean) | null;
  // What a download refused for a save still going throws.
  refuse: () => Error;
  putRecord: (rec: Rec) => Promise<void>;
  deleteRecord: (id: string) => Promise<void>;
  // The server's delete itself: the id is now in the offline index, so the product's own delete would target the local
  // store. Declared as a conversion: undeclared, the feed told the owner their item had been deleted.
  deleteCloudCopy: (itemId: string, ownerId: string) => Promise<unknown>;
};

export function createTakeOffline<Rec extends { id: string }>(config: TakeOfflineConfig<Rec>) {
  const move = async (
    itemId: string,
    ownerId: string,
    shareCode: string | null,
    saving: () => boolean,
  ): Promise<void> => {
    const waits = () => config.changesWait?.(itemId, ownerId) === true;
    // Such a change has nowhere to land once the server's copy is gone.
    if (waits()) throw config.refuse();
    // Made again when anything was saved while it was made: the server's copy, deleted below, held it alone.
    const { rec } = await steadyCopy({
      copy: () => config.download(itemId, ownerId, shareCode),
      savedAtNow: () => config.savedAtNow(itemId, ownerId),
      saving: () => saving() || waits(),
      refuse: config.refuse,
    });
    await config.putRecord(rec);
    try {
      await config.deleteCloudCopy(itemId, ownerId);
    } catch (e) {
      // The server copy survived, so ROLL BACK the local copy: leaving both
      // registered under one id would shadow the live cloud item behind a
      // stale offline fork (and duplicate the Explorer row). Data-safe: the
      // server still holds everything.
      await config.deleteRecord(rec.id).catch(() => {});
      throw e;
    }
  };
  // `saving`: whether the editor it is open in still has a save of it on the way.
  return function takeCloudOffline(
    itemId: string,
    ownerId: string,
    shareCode: string | null = null,
    saving: () => boolean = () => false,
  ): Promise<void> {
    return oneConversion(itemId, () => move(itemId, ownerId, shareCode, saving));
  };
}

/** Every tab of an item being taken offline, or nothing. A tab can come back null from two directions, a
 *  thrown request or a 404 turned into a null, and either way filtering the gap away and carrying
 *  on would write an offline record missing that tab, then DELETE the server
 *  copy. That is the one failure here that isn't recoverable:
 *  the tab's elements would exist nowhere, and the person would be told the
 *  conversion worked. Duplicating can drop a tab, since it leaves the source intact; here the source is
 *  destroyed, which inverts the trade. */
export async function everyTab<Tab>(
  tabs: readonly { id: string }[],
  load: (tabId: string) => Promise<Tab | null>,
): Promise<Tab[]> {
  const fetched = (await Promise.all(tabs.map((t) => load(t.id).catch(() => null)))).filter(
    (t): t is NonNullable<typeof t> => t !== null,
  );
  if (fetched.length !== tabs.length) throw new Error('tab load incomplete');
  return fetched;
}
