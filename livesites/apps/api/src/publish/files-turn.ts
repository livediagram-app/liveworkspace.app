// Who has a site's published files to themselves, apart from a publish (run-publish.ts): the deletion of them
// (clear-published.ts), and the work that copies a picture there without publishing, a rule's checks and a timed
// change's own pictures. The two never run together: a picture is kept once and remembered, so one remembered while
// its file was being deleted would be missing from every publish after.

import type { RegistrySite } from './registry-core';

/** Sites whose published files are being deleted. A publish is never told another is under way for one: it waits. */
export const clearing = new Map<string, Promise<unknown>>();

/** How many copies are under way for each site. */
export const copying = new Map<string, number>();

/** Whether a site's published files were deleted and no publish has put any back: only a publish may then write
 *  under it, as the sweep doesn't come again. Asked inside `whileCopying`, so a deletion just finished is seen. */
export const filesDeleted = (reg: Pick<RegistrySite, 'buildId'> | null): boolean =>
  !!reg && !reg.buildId;

/** `work`, which may copy files to the site's published side, once no deletion is under way and none begun until it
 *  ends. */
export async function whileCopying<T>(siteId: string, work: () => Promise<T>): Promise<T> {
  while (clearing.has(siteId)) await clearing.get(siteId)!.catch(() => {});
  copying.set(siteId, (copying.get(siteId) ?? 0) + 1);
  try {
    return await work();
  } finally {
    const left = copying.get(siteId)! - 1;
    if (left) copying.set(siteId, left);
    else copying.delete(siteId);
  }
}
