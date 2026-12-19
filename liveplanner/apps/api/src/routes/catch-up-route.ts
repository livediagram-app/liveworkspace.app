// Catch Up's read (docs/specs/026-plan/catch-up.md "What it reads", blueprint catch-up.md C2): GET
// /projects/:id/catch-up?since=<ms> for anyone who may read the plan, answering every kept history entry since then by
// someone other than the caller, newest first, at most CATCH_UP_ENTRIES_MAX. Each author by name and colour, never an
// id; a tab-scoped link only the entries of cards its tab shows. Nothing is written. The summary's POST is
// catch-up-summary-route.ts.

import type { CatchUpResponse } from '@liveplanner/api-schema';
import {
  CATCH_UP_DAYS_MAX,
  CATCH_UP_ENTRIES_MAX,
  DAY_MS,
  itemPersonId,
  type CatchUpEntry,
} from '@liveplanner/items';
import { readHistorySince } from '../db/catch-up-history';
import { json, methodNotAllowed } from '../responses';
import type { PlanRouteContext } from './context';
import { itemCaller } from './item-route-kit';
import { catchUpSummary } from './catch-up-summary-route';

const refused = (error: string, status = 400) => json({ error }, { status });

// `since`, ms digits, within the last CATCH_UP_DAYS_MAX days; null otherwise. One past now is read as now: Mark All
// Seen's `since` is the device's clock, which may run a little ahead of the server's, and nothing is newer than now.
// Read by checking each character, never a regex.
export function catchUpSinceOf(raw: string | null, now: number): number | null {
  if (raw === null || raw.length === 0 || raw.length > 15) return null;
  if (![...raw].every((c) => c >= '0' && c <= '9')) return null;
  const since = Number(raw);
  // A minute's grace for a clock a little behind the server's.
  if (since < now - CATCH_UP_DAYS_MAX * DAY_MS - 60_000) return null;
  return Math.min(since, now);
}

async function readCatchUp(ctx: PlanRouteContext, projectId: string): Promise<Response> {
  const caller = await itemCaller(ctx, projectId, 'read');
  if (caller instanceof Response) return caller;
  const now = Date.now();
  const since = catchUpSinceOf(ctx.url.searchParams.get('since'), now);
  if (since === null) return refused('catch_up_range');
  const stored = await readHistorySince(ctx.env, projectId, since, CATCH_UP_ENTRIES_MAX + 1);
  const truncated = stored.length > CATCH_UP_ENTRIES_MAX;
  const me = caller.owner === null ? null : await itemPersonId(caller.owner);
  const entries: CatchUpEntry[] = [];
  for (const e of stored.slice(0, CATCH_UP_ENTRIES_MAX)) {
    // The reader's own changes are left out, and a tab-scoped link reads only its tab's cards.
    if (me !== null && e.by.id === me) continue;
    if (caller.scope && !caller.scope.has(e.itemId)) continue;
    entries.push({
      itemId: e.itemId,
      at: e.at,
      by: { name: e.by.name, color: e.by.color },
      ...(e.tag ? { tag: e.tag } : {}),
      changes: e.changes,
    });
  }
  console.info('[items] catch-up.read', { projectId, entries: entries.length, truncated });
  const answer: CatchUpResponse = { since, entries, truncated };
  return json(answer);
}

// /api/projects/:id/catch-up (GET) and /catch-up/summary (POST). Null for any other path.
export async function handleCatchUpRoute(ctx: PlanRouteContext): Promise<Response | null> {
  const { segments } = ctx;
  if (segments[3] !== 'catch-up') return null;
  if (segments.length === 4) {
    if (ctx.request.method !== 'GET') return methodNotAllowed();
    return readCatchUp(ctx, segments[2]!);
  }
  if (segments.length === 5 && segments[4] === 'summary') {
    if (ctx.request.method !== 'POST') return methodNotAllowed();
    return catchUpSummary(ctx, segments[2]!);
  }
  return null;
}
