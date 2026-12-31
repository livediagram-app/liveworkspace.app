'use client';

// Offline on liveworkspace.app (liveworkspace/docs/specs/004-index/one-explorer.md "Offline on liveworkspace.app"):
// this origin can't read what an app keeps in its own storage, so each app sends the index a short list of pointers
// (an item's id, title and last change, never content) and the Explorer reads them back, this browser's and those of
// the person's other browsers. Read once as the page opens, and again whenever the tab comes back into view, so an
// item made or changed in the app meanwhile shows; a list that couldn't be read says so, with
// the way to ask again, rather than claim nothing is there.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IndexError,
  type IndexClient,
  type ListedOfflinePointer,
} from '@liveworkspace/index-client';

export type OfflinePointers = {
  items: readonly ListedOfflinePointer[];
  // What Offline's Archive holds: none from an index that doesn't say.
  archived: readonly ListedOfflinePointer[];
  // Read once (or refused, or failed): until then a door naming an Offline item waits.
  loaded: boolean;
  // There only while the list couldn't be read and nothing earlier is shown: asks again.
  retry?: () => void;
};

const NONE: readonly ListedOfflinePointer[] = [];
const UNREAD: OfflinePointers = { items: NONE, archived: NONE, loaded: false };

// What was read, and for whom: a read for someone else (signed in, signed out) shows nothing until its own answer.
type Read = Omit<OfflinePointers, 'loaded' | 'retry'> & { who: string; failed: boolean };

/** A refusal is an answer (an older token with no session, an index without the route): nothing is listed for it. Only
 *  a list that couldn't be reached is a failure. */
const refused = (err: unknown) => err instanceof IndexError && [401, 403, 404].includes(err.status);

/** The pointers for `who` (the person here, once known, on liveworkspace.app; null otherwise): read again for
 *  someone else (signed in, signed out). */
export function useOfflinePointers(
  client: Pick<IndexClient, 'listOfflinePointers'>,
  who: string | null,
): OfflinePointers {
  const [state, setState] = useState<Read | null>(null);
  const again = useRef(() => {});
  const retry = useCallback(() => again.current(), []);
  useEffect(() => {
    if (who === null) return;
    let live = true;
    let inFlight = false;
    const read = () => {
      if (inFlight) return;
      inFlight = true;
      client.listOfflinePointers().then(
        (res) => {
          inFlight = false;
          if (live)
            setState({ who, items: res.items, archived: res.archived ?? NONE, failed: false });
        },
        (err: unknown) => {
          inFlight = false;
          if (!live) return;
          // What was read before is kept as it was.
          setState((was) =>
            was?.who === who && !was.failed
              ? was
              : { who, items: NONE, archived: NONE, failed: !refused(err) },
          );
        },
      );
    };
    again.current = read;
    read();
    const onVisible = () => {
      if (document.visibilityState === 'visible') read();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      live = false;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [client, who]);
  return useMemo(() => {
    if (who === null || state?.who !== who) return UNREAD;
    const { items, archived, failed } = state;
    return { items, archived, loaded: true, ...(failed ? { retry } : {}) };
  }, [state, who, retry]);
}
