// Cloud → Offline ("Take offline"; each product's docs/specs/006-*/offline-mode.md), the order of it. The whole item is
// downloaded and written to this browser, then the server record is DELETED (and thus any share links). The
// local write happens first so a failed delete leaves a (harmless) duplicate
// rather than nothing. What is downloaded is the product's (its lib/offline/offline-convert.ts).
//
// Every save of the item, from any tab of this browser, waits while it runs (./one-conversion, ./item-moves) and then goes
// to the record: an edit that reached the server after the copy was made used to go with the server's copy.
import { noteMoved } from './item-moves';
import { oneConversion } from './one-conversion';
import { steadyCopy } from './steady-copy';

/** Whether the server still has its copy, as it says itself; 'unknown' where it can't be asked. */
export type CloudCopy = 'there' | 'gone' | 'unknown';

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
  // Takes the record back, unless something was written to it since `rec` was put there. Answers whether it went.
  takeBackRecord: (rec: Rec) => Promise<boolean>;
  // The server's delete itself: the id is now in the offline index, so the product's own delete would target the local
  // store. Declared as a conversion: undeclared, the feed told the owner their item had been deleted.
  deleteCloudCopy: (itemId: string, ownerId: string) => Promise<unknown>;
  // The server asked itself, whatever the offline index says, where the delete failed or its answer was lost.
  cloudCopy: (itemId: string, ownerId: string) => Promise<CloudCopy>;
};

/** The item is whole in this browser and the server may still have its copy too: nothing could say, or the copy here
 *  has an edit the other lacks. */
export class BothCopiesError extends Error {
  constructor() {
    super(
      'This browser has a full copy, and your account may still have one too. Nothing is lost: sync this browser’s copy when you’re back online.',
    );
    this.name = 'BothCopiesError';
  }
}

/** What to say of a Take Offline that failed: its own words where both copies are left, else the caller's. */
export const takeOfflineFailure = (err: unknown, stayed: string): string =>
  err instanceof BothCopiesError ? err.message : stayed;

/** Reads `cloudCopy` off the answer of the item's own GET. */
export async function cloudCopyOf(ask: () => Promise<{ status: number }>): Promise<CloudCopy> {
  const { status } = await ask().catch((err: unknown) => ({
    status: Number((err as { status?: unknown } | null)?.status),
  }));
  if (status === 404 || status === 410) return 'gone';
  return status >= 200 && status < 300 ? 'there' : 'unknown';
}

export function createTakeOffline<Rec extends { id: string }>(config: TakeOfflineConfig<Rec>) {
  const move = async (itemId: string, ownerId: string, shareCode: string | null): Promise<void> => {
    // Made again when anything was saved while it was made (from another device): the server's copy, deleted below, held
    // it alone.
    const { rec } = await steadyCopy({
      copy: () => config.download(itemId, ownerId, shareCode),
      savedAtNow: () => config.savedAtNow(itemId, ownerId),
      refuse: config.refuse,
    });
    await config.putRecord(rec);
    noteMoved(itemId, 'here');
    try {
      await config.deleteCloudCopy(itemId, ownerId);
    } catch (e) {
      const cloud = await config.cloudCopy(itemId, ownerId);
      // The answer was lost and the delete was not: this is the only copy now.
      if (cloud === 'gone') return;
      // The server copy survived, so ROLL BACK the local copy: leaving both
      // registered under one id would shadow the live cloud item behind a
      // stale offline fork (and duplicate the Explorer row). Data-safe: the
      // server still holds everything. Not where that can't be told, nor where a tab that closed meanwhile wrote its
      // last edit to the copy here: then both stay.
      if (cloud === 'unknown' || !(await config.takeBackRecord(rec).catch(() => false)))
        throw new BothCopiesError();
      throw e;
    }
  };
  // `saving`: whether the editor it is open in has an edit still to save, or a save of it on the way.
  return async function takeCloudOffline(
    itemId: string,
    ownerId: string,
    shareCode: string | null = null,
    saving: () => boolean = () => false,
  ): Promise<void> {
    const waits = () => config.changesWait?.(itemId, ownerId) === true;
    // Such a change has nowhere to land once the server's copy is gone.
    if (waits()) throw config.refuse();
    await oneConversion(itemId, () => move(itemId, ownerId, shareCode), {
      saving: () => saving() || waits(),
      refuse: config.refuse,
    });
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
