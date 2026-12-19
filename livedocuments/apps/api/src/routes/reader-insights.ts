// Reader Insights over REST (docs/specs/012-collaboration/reader-insights.md; blueprint RI5 to RI12):
//   GET  /api/documents/<id>/reader-views      whether this caller's views are being kept (any grant)
//   POST /api/documents/<id>/reader-views      one open's numbers so far (any grant; kept or dropped, 204 either way)
//   GET  /api/documents/<id>/reader-insights   the panel's numbers (an Editor at the document only; past the last 7
//                                              days only where the owner's plan has the longer history)
//   PUT  /api/documents/<id>/reader-insights   the switch (an Editor at the document only)
// The server is the rule: who is counted, who is named and who may read is decided here from the grant, never from
// the browser's word, and a reader is never told why a write was dropped.

import {
  isReaderRange,
  parseReaderViewWrite,
  readerDefaultRange,
  readerRangeAllowed,
  readerRangeMs,
  type ReaderInsightsResponse,
  type ReaderRange,
  type ReaderRangeRefusal,
} from '@livedocuments/api-schema';
import { limitsFor, subscriptionClientOf } from '@liveworkspace/subscription';
import { getDocumentMeta } from '../db/documents';
import { getParticipants, participantPicture } from '../person/profiles';
import {
  countReaderOpens,
  readReaderNumbers,
  readerKeyOf,
  readerWindow,
  readerSwitchOn,
  recordReaderOpen,
  setReaderSwitch,
  type ReaderKind,
} from '../reader-insights/reader-store';
import { badRequest, forbidden, json, noContent } from '../responses';
import { documentOwnerScope } from '../versions/version-retention';
import { grantOn, missingDocument, readOptionalBody, type DocumentRouteContext } from './context';

type Meta = { id: string; ownerId: string; teamId: string | null };

const doorOf = (segments: readonly string[], method: string) => {
  if (segments[1] !== 'documents' || segments.length !== 4) return null;
  if (segments[3] === 'reader-views')
    return method === 'GET' || method === 'POST' ? segments[3] : null;
  if (segments[3] === 'reader-insights')
    return method === 'GET' || method === 'PUT' ? segments[3] : null;
  return null;
};

// RI10: a reader below Editor, through a grant that is not a Community pass, not a workbench or a token, not the
// owner, on a document not in the Trash.
export function readerCounted(ctx: DocumentRouteContext, document: Meta): boolean {
  const grant = grantOn(ctx, document.id);
  if (!grant || grant.community) return false;
  if (ctx.workbench || ctx.token) return false;
  if (ctx.grant?.trashed) return false;
  if (grant.role === 'edit') return false;
  const caller = ctx.resolveOwner();
  return caller === null || caller !== document.ownerId;
}

// The insights and the switch: an Editor at the whole document (a tab-scoped grant reaches no document-level door).
function insightsAllowed(ctx: DocumentRouteContext, document: Meta): boolean {
  const grant = grantOn(ctx, document.id);
  return !!grant && grant.role === 'edit' && grant.tabScope === null;
}

// Whether the document owner's plan has the longer history (RI11; Work Tracker 1971), the same for the owner and every
// Editor: always with Pro off; a guest's document is Free; and an owner the grant does not name is Free too, so nothing
// past the last 7 days is shown or kept on a guess.
export async function ownerPlan(
  ctx: DocumentRouteContext,
): Promise<{ longer: boolean; owner?: string }> {
  const client = subscriptionClientOf(ctx.env, 'livedocuments.app');
  if (!client.enabled) return { longer: true };
  const owner = documentOwnerScope(ctx);
  if (!owner) return { longer: limitsFor('free').readerInsights };
  const entitlement = await client.entitlement(owner);
  return { longer: (entitlement?.limits ?? limitsFor('free')).readerInsights, owner };
}

// RI12: private on the browser's signal (sent or in the request), named for a signed-in account (through the team or
// a pass the owner gave out: livedocuments shares with people by pass, so a pass opened while signed in is the
// person's own), anonymous for a guest or a visitor with no identity.
export function readerKindOf(ctx: DocumentRouteContext, sentPrivate: boolean): ReaderKind {
  const headers = ctx.request.headers;
  if (sentPrivate || headers.get('Sec-GPC') === '1' || headers.get('DNT') === '1') return 'private';
  return ctx.accountUserId ? 'named' : 'anonymous';
}

// Every plan records (Work Tracker 1971): the owner's plan decides only how long an open is kept.
async function recording(ctx: DocumentRouteContext, document: Meta): Promise<boolean> {
  if (!readerCounted(ctx, document)) return false;
  return readerSwitchOn(ctx.env);
}

/** Null when the path is not a Reader Insights route. */
export async function handleReaderInsightsRoutes(
  ctx: DocumentRouteContext,
): Promise<Response | null> {
  const door = doorOf(ctx.segments, ctx.request.method);
  if (!door) return null;
  const document = await getDocumentMeta(ctx.env, ctx.segments[2]!);
  if (!document) return missingDocument(ctx, ctx.segments[2]!);
  if (!grantOn(ctx, document.id)) return forbidden();
  if (door === 'reader-views') {
    if (ctx.request.method === 'GET') return json({ recording: await recording(ctx, document) });
    return recordView(ctx, document);
  }
  if (!insightsAllowed(ctx, document)) return forbidden();
  if (ctx.request.method === 'PUT') {
    const body = await readOptionalBody(ctx.request);
    if (typeof body.on !== 'boolean') return badRequest('on must be a boolean');
    await setReaderSwitch(ctx.env, body.on);
    console.info('[reader-insights] switched', { on: body.on });
    return json({ on: body.on });
  }
  const asked = ctx.url.searchParams.get('range');
  if (asked !== null && !isReaderRange(asked)) return badRequest('range must be 7d, 30d or all');
  const plan = await ownerPlan(ctx);
  const range = asked ?? readerDefaultRange(plan.longer);
  // The server is the rule: a range past the last 7 days is refused on a plan without the longer history, never
  // answered with fewer or older opens.
  if (!readerRangeAllowed(range, plan.longer)) {
    console.info('[reader-insights] range refused', { range });
    const refusal: ReaderRangeRefusal = {
      error: 'range_needs_pro',
      message: 'Readers from the last 7 days are on every plan. 30 days and all time need Pro.',
      limit: 'readerInsights',
    };
    return json(refusal, { status: 403 });
  }
  return json(await readInsights(ctx, range, plan, ctx.url.searchParams.get('tab')));
}

async function recordView(ctx: DocumentRouteContext, document: Meta): Promise<Response> {
  const write = parseReaderViewWrite(await ctx.request.json().catch(() => null));
  if (!write) return badRequest('invalid reader view');
  if (!readerCounted(ctx, document)) return dropped('not-counted');
  if (!(await readerSwitchOn(ctx.env))) return dropped('off');
  const { longer } = await ownerPlan(ctx);
  const kind = readerKindOf(ctx, write.private === true);
  const subject = ctx.resolveOwner();
  await recordReaderOpen(
    ctx.env,
    {
      view: write.view,
      kind,
      person: kind === 'named' ? ctx.accountUserId : null,
      readerKey: kind === 'anonymous' && subject ? await readerKeyOf(document.id, subject) : null,
      pages: kind === 'private' ? [] : write.pages,
      ended: write.ended,
      longer,
    },
    Date.now(),
  );
  return noContent();
}

function dropped(reason: 'not-counted' | 'off'): Response {
  console.info('[reader-insights] write dropped', { reason });
  return noContent();
}

async function readInsights(
  ctx: DocumentRouteContext,
  range: ReaderRange,
  plan: { longer: boolean; owner?: string },
  tab: string | null,
): Promise<ReaderInsightsResponse> {
  const on = await readerSwitchOn(ctx.env);
  const base = { on, longer: plan.longer, ...(plan.owner ? { owner: plan.owner } : {}), range };
  const now = Date.now();
  const numbers = await readReaderNumbers(
    ctx.env,
    readerWindow(now, readerRangeMs(range)),
    tab && tab.length <= 64 ? tab : null,
  );
  // Every open the plan can see, whatever the range: all that is kept with the longer history, else the last 7 days.
  const widest = plan.longer ? 'all' : '7d';
  const kept =
    range === widest
      ? numbers.totals.opens
      : await countReaderOpens(ctx.env, readerWindow(now, readerRangeMs(widest)));
  const people = await getParticipants(
    ctx.env,
    numbers.people.map((p) => p.person),
  );
  const pictures = await Promise.all(
    numbers.people.map((p) => participantPicture(ctx.env, p.person)),
  );
  console.info('[reader-insights] read', {
    range,
    opens: numbers.totals.opens,
    longer: plan.longer,
  });
  return {
    ...base,
    totals: numbers.totals,
    pages: numbers.pages,
    tabOpens: numbers.tabOpens,
    readers: numbers.people.map((p, i) => {
      const who = people.get(p.person);
      return {
        id: p.person,
        name: who?.name ?? 'Someone',
        color: who?.color ?? '#64748b',
        picture: pictures[i] ?? null,
        lastOpenedAt: p.lastOpenedAt,
        opens: p.opens,
        pages: p.pages,
        ms: p.ms,
      };
    }),
    others: numbers.others,
    kept,
  };
}
