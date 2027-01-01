// Counting visits without getting in their way (docs/specs/040-publishing/site-dashboard.md "How it stays out of the
// way"): a page's view is added to this isolate's totals once its answer is ready, and the totals are sent together
// after a few seconds, over the COUNTS binding. Nothing here can change, hold or fail an answer.

import {
  dayOf,
  type PageCount,
  type SiteCountsRpc,
  type VisitBatch,
} from '@livesites/api-schema/site-visits';
import type { Env } from './env';
import type { Address } from './hostname';
import { visitOf, type Visit } from './visit';

/** How long views gather before they are sent: under the 30 s a Worker may run on after its answer. */
export const FLUSH_MS = 10_000;
/** Different pages gathered at once, over every site: past it a new page's views are dropped, never the visitor's page. */
export const BUFFER_MAX = 2_000;
/** Different websites' names gathered for one page at once; the rest are sent as Other Websites by the api's own cap. */
const NAMES_MAX = 100;

type Ctx = { waitUntil(p: Promise<unknown>): void };

/** By site, then by day and page. */
let gathered = new Map<string, Map<string, PageCount>>();
let entries = 0;
/** When the batch gathering now is due to be sent, or null when none is. */
let due: number | null = null;

function add(siteId: string, day: string, v: Visit): void {
  const key = `${day} ${v.page}`;
  let pages = gathered.get(siteId);
  let count = pages?.get(key);
  if (!count) {
    if (entries >= BUFFER_MAX) return;
    count = { day, page: v.page, views: 0, visits: 0, from: {} };
    if (!pages) gathered.set(siteId, (pages = new Map<string, PageCount>()));
    pages.set(key, count);
    entries += 1;
  }
  count.views += 1;
  if (!v.visit) return;
  count.visits += 1;
  if (v.from === null) return;
  const known = Object.hasOwn(count.from, v.from);
  const name = known || Object.keys(count.from).length < NAMES_MAX ? v.from : '';
  count.from[name] = (count.from[name] ?? 0) + 1;
}

async function send(counts: SiteCountsRpc): Promise<void> {
  const batches: VisitBatch[] = [...gathered].map(([siteId, pages]) => ({
    siteId,
    pages: [...pages.values()],
  }));
  gathered = new Map();
  entries = 0;
  due = null;
  try {
    await counts.record(batches);
  } catch (err) {
    // No site, page or visitor is named: a count is never worth more than a line.
    console.warn('[host] counts not sent', { sites: batches.length, reason: String(err) });
  }
}

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** Counts a page just answered, when it is one to count. Never throws. */
export function countPage(
  env: Env,
  ctx: Ctx,
  served: { siteId: string; request: Request; address: Address; answer: Response },
  now: number = Date.now(),
): void {
  const counts = env.COUNTS;
  if (!counts) return;
  try {
    const visit = visitOf(served.request, served.answer, served.address, env);
    if (!visit) return;
    add(served.siteId, dayOf(now), visit);
    // One send is on its way. Well past due, it was cut short with its request, so this view starts another.
    if (due !== null && now < due + FLUSH_MS) return;
    // The first view of a batch keeps the isolate for the send; those after it only add to the totals.
    ctx.waitUntil(wait(FLUSH_MS).then(() => send(counts)));
    due = now + FLUSH_MS;
  } catch (err) {
    console.warn('[host] page not counted', { reason: String(err) });
  }
}

/** Tests start with nothing gathered. */
export function clearCounts(): void {
  gathered = new Map();
  entries = 0;
  due = null;
}
