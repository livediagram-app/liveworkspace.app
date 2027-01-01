// /api/sites/<id>/enquiries[/…] (docs/specs/040-publishing/enquiries.md "Who can read them"; blueprint enquiries.md
// "Doors"). One gate before every door: a signed-in person, in person, who can edit the whole site. A link to one tab,
// a Participant, a Viewer, a guest and every API token are answered 403 and told nothing, not even how many there are.
import {
  ENQUIRIES_SEND_MAX,
  ENQUIRY_FILTERS,
  ENQUIRY_SEARCH_MAX,
  type EnquiriesError,
  type EnquiriesRefusal,
  type EnquiryFilter,
  type FormsAnswer,
  type SendOnAnswer,
} from '@livesites/api-schema/enquiries';
import { emailOf } from '../accounts/people';
import { getSite } from '../db';
import { methodNotAllowed } from '../responses';
import { authorOf } from '../routes/changesets';
import { gateEdit, missingSite, readOptionalBody, type SiteRouteContext } from '../routes/context';
import { enquiriesCsv } from './enquiry-csv';
import type { Enquiries } from './enquiry-keeper';
import { enquiryOfKept } from './enquiry-store';

const ID = /^[A-Za-z0-9_-]{1,100}$/;
const KEY_MAX = 300;
const NO_STORE = { 'Cache-Control': 'no-store' };

const answer = (body: unknown, status = 200): Response =>
  new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { ...NO_STORE, ...(body === null ? {} : { 'Content-Type': 'application/json' }) },
  });
const refuse = (status: number, error: EnquiriesError, message?: string): Response =>
  answer({ error, ...(message ? { message } : {}) } satisfies EnquiriesRefusal, status);

const NAMED = ['forms', 'csv', 'send'] as const;

/** Signed in, in person, with the whole site to edit. */
const mayRead = async (ctx: SiteRouteContext, id: string): Promise<boolean> =>
  ctx.verifiedUserId !== null && !ctx.token && !ctx.workbench && (await gateEdit(ctx, id));

export async function handleEnquiryRoutes(ctx: SiteRouteContext): Promise<Response | null> {
  const { request, env, segments } = ctx;
  if (segments[3] !== 'enquiries' || segments.length > 6) return null;
  const id = segments[2]!;
  const existing = await getSite(env, id);
  if (!existing) return missingSite(ctx, id);
  if (!(await mayRead(ctx, id))) {
    console.info('[enquiries] refused', {
      token: !!ctx.token,
      signedIn: ctx.verifiedUserId !== null,
    });
    return refuse(403, 'enquiries_need_editor');
  }
  const kept = env.ENQUIRIES;
  if (!kept) return refuse(503, 'enquiries_unavailable');
  const [, , , , door, more] = segments;
  const { method } = request;
  if (door === undefined) return method === 'GET' ? list(ctx, kept) : methodNotAllowed();
  if (door === 'forms' && more === 'seen')
    return method === 'POST' ? seen(ctx, kept) : methodNotAllowed();
  if (more !== undefined) return refuse(404, 'enquiry_not_found');
  if ((NAMED as readonly string[]).includes(door)) {
    if (door === 'send') return method === 'POST' ? send(ctx, kept) : methodNotAllowed();
    if (method !== 'GET') return methodNotAllowed();
    return door === 'forms' ? forms(ctx, kept, existing.ownerId) : download(kept);
  }
  return one(ctx, kept, door);
}

function list(ctx: SiteRouteContext, kept: Enquiries): Response {
  const p = ctx.url.searchParams;
  const filter = p.get('filter') ?? 'all';
  if (!(ENQUIRY_FILTERS as readonly string[]).includes(filter))
    return refuse(400, 'enquiries_invalid', 'filter must be all, unsent or unreplied');
  const form = p.get('form');
  const q = p.get('q')?.trim().slice(0, ENQUIRY_SEARCH_MAX);
  const before = p.get('before');
  return answer(
    kept.store.list(
      {
        filter: filter as EnquiryFilter,
        ...(form && ID.test(form) ? { form } : {}),
        ...(q ? { q } : {}),
        ...(before ? { before } : {}),
      },
      Date.now(),
    ),
  );
}

async function forms(ctx: SiteRouteContext, kept: Enquiries, owner: string): Promise<Response> {
  const asked = ctx.url.searchParams.get('form');
  const states = await kept.forms(asked && ID.test(asked) ? asked : undefined);
  return answer({
    forms: states,
    // The owner's address is the owner's alone to see.
    ownerEmail: ctx.verifiedUserId === owner ? await emailOf(ctx.env, owner) : null,
  } satisfies FormsAnswer);
}

async function seen(ctx: SiteRouteContext, kept: Enquiries): Promise<Response> {
  const { form } = await readOptionalBody(ctx.request);
  if (typeof form !== 'string' || !ID.test(form))
    return refuse(400, 'enquiries_invalid', 'form must name a form');
  kept.store.seen(form);
  return answer(null, 204);
}

function download(kept: Enquiries): Response {
  return new Response(enquiriesCsv(kept.store.all(Date.now())), {
    headers: {
      ...NO_STORE,
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="enquiries.csv"',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

const words = (v: unknown, max: number, test: (s: string) => boolean): string[] | null =>
  Array.isArray(v) &&
  v.length > 0 &&
  v.length <= max &&
  v.every((x) => typeof x === 'string' && test(x))
    ? (v as string[])
    : null;

async function send(ctx: SiteRouteContext, kept: Enquiries): Promise<Response> {
  const body = await readOptionalBody(ctx.request);
  const ids =
    body.ids === undefined ? undefined : words(body.ids, ENQUIRIES_SEND_MAX, (s) => ID.test(s));
  const places =
    body.places === undefined
      ? undefined
      : words(body.places, 50, (s) => s.length > 0 && s.length <= KEY_MAX);
  const form = typeof body.form === 'string' && ID.test(body.form) ? body.form : undefined;
  if (ids === null || places === null)
    return refuse(
      400,
      'enquiries_invalid',
      `Send on 1 to ${ENQUIRIES_SEND_MAX} enquiries, each to a place`,
    );
  const now = Date.now();
  // One more than a request sends, to say whether any is left.
  const todo = ids ?? kept.store.unsentIds(now, form, ENQUIRIES_SEND_MAX);
  const caller = await authorOf(ctx, ctx.verifiedUserId!);
  const out = await kept.sendOn(todo, places ?? null, caller, !ids);
  const failed = new Set(out.failed.map((f) => f.id));
  const left = ids
    ? 0
    : kept.store
        .unsentIds(Date.now(), form, ENQUIRIES_SEND_MAX + failed.size)
        .filter((id) => !failed.has(id)).length;
  return answer({ ...out, left } satisfies SendOnAnswer);
}

async function one(ctx: SiteRouteContext, kept: Enquiries, id: string): Promise<Response> {
  const now = Date.now();
  const held = ID.test(id) ? kept.store.get(id, now) : null;
  const { method } = ctx.request;
  if (method === 'DELETE') {
    // Deleted already by somebody else: gone either way.
    if (held) {
      kept.store.remove(id);
      kept.rearm();
      console.info('[enquiries] deleted', { siteId: ctx.segments[2], count: 1, byHand: true });
    }
    return answer(null, 204);
  }
  if (!held) return refuse(404, 'enquiry_not_found');
  if (method === 'GET') return answer(enquiryOfKept(held));
  if (method !== 'PUT') return methodNotAllowed();
  const { replied } = await readOptionalBody(ctx.request);
  if (typeof replied !== 'boolean')
    return refuse(400, 'enquiries_invalid', 'replied must be true or false');
  kept.store.replied(id, replied ? ctx.verifiedUserId : null, now);
  kept.rearm();
  const after = kept.store.get(id, now);
  return after ? answer(enquiryOfKept(after)) : refuse(404, 'enquiry_not_found');
}
