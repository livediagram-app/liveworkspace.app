'use client';

// Offline on liveworkspace.app (liveworkspace/docs/specs/004-index/one-explorer.md "Offline on liveworkspace.app"):
// this origin can't read what an app keeps in its own storage, so each app sends the index a short list of pointers
// (an item's id, title and last change, never content) and the Explorer reads them back, this browser's and those of
// the person's other browsers. Read once as the page opens, and again whenever the tab comes back into view, so an
// item made or changed in the app meanwhile shows; a list that can't be read shows nothing rather than an error.
import { useEffect, useState } from 'react';
import type { IndexClient, ListedOfflinePointer } from '@liveworkspace/index-client';

export type OfflinePointers = {
  items: readonly ListedOfflinePointer[];
  // Read once (or refused): until then a door naming an Offline item waits.
  loaded: boolean;
};

const NONE: readonly ListedOfflinePointer[] = [];
const UNREAD: OfflinePointers = { items: NONE, loaded: false };

// What was read, and for whom: a read for someone else (signed in, signed out) shows nothing until its own answer.
type Read = OfflinePointers & { who: string };

/** The pointers for `who` (the person here, once known, on liveworkspace.app; null otherwise): read again for
 *  someone else (signed in, signed out). */
export function useOfflinePointers(
  client: Pick<IndexClient, 'listOfflinePointers'>,
  who: string | null,
): OfflinePointers {
  const [state, setState] = useState<Read | null>(null);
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
          if (live) setState({ who, items: res.items, loaded: true });
        },
        () => {
          inFlight = false;
          // Kept as it was (nothing, the first time): the list is a convenience, never a reason for an error.
          if (live)
            setState((was) => (was?.who === who ? was : { who, items: NONE, loaded: true }));
        },
      );
    };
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
  return who !== null && state?.who === who ? state : UNREAD;
}
