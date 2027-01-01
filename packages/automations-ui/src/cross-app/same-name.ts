'use client';

// Two sites with one name in the target picker (blueprint cross-app.md "Picking the target"): each says the address it
// is live at, in place of when it was opened, or that it isn't published. Asked of the index for those rows alone, so a
// list with no two alike reads nothing more. One that can't be read keeps its ordinary line.
import { useEffect, useState } from 'react';
import type { IndexClient, Item } from '@liveworkspace/index-client';
import { readTarget } from './use-cross-target';

export const NOT_PUBLISHED = 'Not published yet';

/** The sites a person can edit whose name another in the list has too. */
export function sameNameSites(items: readonly Item[]): string[] {
  const nameOf = (i: Item) => i.title.trim().toLocaleLowerCase();
  const sites = items.filter((i) => i.app === 'livesites');
  const times = new Map<string, number>();
  for (const s of sites) times.set(nameOf(s), (times.get(nameOf(s)) ?? 0) + 1);
  return sites.filter((s) => s.access === 'edit' && times.get(nameOf(s))! > 1).map((s) => s.id);
}

const NONE: ReadonlyMap<string, string> = new Map();

/** Each such site's address, by its id, as they land. */
export function useSameNameAddresses(
  client: Pick<IndexClient, 'automationTarget'>,
  items: readonly Item[],
): ReadonlyMap<string, string> {
  const [found, setFound] = useState(NONE);
  const key = sameNameSites(items).join('\n');
  useEffect(() => {
    if (!key) return;
    let live = true;
    for (const id of key.split('\n'))
      readTarget(client, id).then(
        ({ address }) => {
          if (live) setFound((had) => new Map(had).set(id, address ?? NOT_PUBLISHED));
        },
        () => {},
      );
    return () => {
      live = false;
    };
  }, [client, key]);
  return found;
}
