'use client';

// What the connected files are called, from the index with the reader's own access. A file missing from its answer is one
// they can't open, and nothing here can say more about it than which app it is from.
import type { ConnectedFile } from '@livemanage/people';
import type { Item } from '@liveworkspace/index-client';
import { appItemHref } from '@liveworkspace/sites';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { useEffect, useState } from 'react';

/** Where one opens, in its own app. */
export const fileHref = ({ app, itemId }: Pick<ConnectedFile, 'app' | 'itemId'>) =>
  appItemHref(app, itemId, window.location.host);

type Found = { ids: string; items: ReadonlyMap<string, Item> | null };

/** What to call one of them, and the file itself where the reader can open it. */
type NameFile = (file: ConnectedFile) => { title: string; item: Item | undefined };

export function useConnectedItems(files: readonly ConnectedFile[], signedIn: boolean): NameFile {
  const [found, setFound] = useState<Found | null>(null);
  const ids = files.map((f) => f.itemId).join(' ');
  useEffect(() => {
    if (!ids || !signedIn) return;
    let live = true;
    void indexClient.lookupItems(ids.split(' ')).then(
      ({ items }) =>
        live && setFound({ ids, items: new Map(items.map((item) => [item.id, item])) }),
      // What was already named keeps its name.
      () => live && setFound((was) => ({ ids, items: was?.items ?? null })),
    );
    return () => {
      live = false;
    };
  }, [ids, signedIn]);
  return ({ itemId, app }) => {
    const item = found?.items?.get(itemId);
    if (item) return { item, title: item.title || 'Untitled' };
    const title =
      !signedIn || (found && !found.items)
        ? `A File in ${app}`
        : found?.ids === ids
          ? 'A File You Can’t Open'
          : 'Loading…';
    return { item, title };
  };
}
