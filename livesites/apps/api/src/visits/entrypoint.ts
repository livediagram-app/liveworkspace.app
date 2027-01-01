// Where the host sends its counts (docs/specs/040-publishing/blueprints/site-dashboard.md "Counting, step by step"): a
// named entrypoint, reached only over the host's COUNTS service binding. It has no address, so nothing on the web can
// send a count. Each site's totals go to its own room; one that fails never costs another site its own.

import { WorkerEntrypoint } from 'cloudflare:workers';
import type { SiteCountsRpc, VisitBatch } from '@livesites/api-schema/site-visits';
import { siteRoom } from '../site-client';
import type { Env } from '../types';

const SITE_ID = /^[A-Za-z0-9_-]{1,100}$/;

export async function recordBatches(
  env: Pick<Env, 'SITE_ROOM'>,
  batches: readonly VisitBatch[],
): Promise<void> {
  const sent = await Promise.allSettled(
    batches
      .filter((b) => SITE_ID.test(b.siteId) && Array.isArray(b.pages))
      .map((b) => siteRoom(env, b.siteId).recordVisits(b.pages)),
  );
  const lost = sent.filter((r) => r.status === 'rejected').length;
  if (lost > 0) console.warn('[visits] counts not kept', { sites: lost });
}

export class SiteCounts extends WorkerEntrypoint<Env> implements SiteCountsRpc {
  record(batches: VisitBatch[]): Promise<void> {
    return recordBatches(this.env, batches);
  }
}
