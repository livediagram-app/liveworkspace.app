// The daily deletion of published files (blueprint publish-api.md "The daily run" 4): the sites unpublished for 30 days,
// oldest first, a fixed number a day, each in its own Durable Object (clear-published.ts). What doesn't fit, or fails,
// goes another day, and one that fails never stops the rest.

import type { Cleared } from './clear-published';
import { FILES_SWEEP_A_DAY, FILES_SWEEP_AT_ONCE } from './constants';
import type { RegistryApi } from './publish-service';

export type FilesSweep = { cleared: number; left: number; failed: number };

export async function sweepPublishedFiles(
  registry: Pick<RegistryApi, 'filesDue' | 'filesLater'>,
  clear: (siteId: string) => Promise<Cleared>,
  limit: number = FILES_SWEEP_A_DAY,
): Promise<FilesSweep> {
  const queue = await registry.filesDue(limit);
  const done: FilesSweep = { cleared: 0, left: 0, failed: 0 };
  const one = async (siteId: string) => {
    try {
      if ((await clear(siteId)) === 'cleared') done.cleared += 1;
      else done.left += 1;
    } catch {
      // Its id only: an error can name a file, and so a page or a picture of the site.
      console.warn('[publish] published files not deleted', { siteId });
      done.failed += 1;
      await registry.filesLater(siteId).catch(() => {});
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(FILES_SWEEP_AT_ONCE, queue.length) }, async () => {
      for (let next = queue.shift(); next !== undefined; next = queue.shift()) await one(next);
    }),
  );
  return done;
}
