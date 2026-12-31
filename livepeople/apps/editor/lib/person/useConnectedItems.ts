'use client';

// What the connected files are called, from the index with the reader's own access. A file missing from its answer is one
// they can't open, and nothing here can say more about it than which app it is from.
import type { ConnectedFile } from '@livepeople/people';
import type { Item } from '@liveworkspace/index-client';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { useEffect, useState } from 'react';

export type ConnectedItems = { loaded: boolean; byId: ReadonlyMap<string, Item> };

const NONE: ConnectedItems = { loaded: false, byId: new Map() };

export function useConnectedItems(
  files: readonly ConnectedFile[],
  signedIn: boolean,
): ConnectedItems {
  const [found, setFound] = useState(NONE);
  const ids = files.map((f) => f.itemId).join(' ');
  useEffect(() => {
    if (!ids || !signedIn) return;
    let live = true;
    void indexClient
      .lookupItems(ids.split(' '))
      .then(({ items }) => {
        if (live) setFound({ loaded: true, byId: new Map(items.map((item) => [item.id, item])) });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [ids, signedIn]);
  return found;
}
